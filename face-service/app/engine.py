"""Face measurement pipeline: detect -> align -> embed, pose, quality, anti-spoof.

This module measures and never decides. Every accept/reject rule lives in the
NestJS backend. Images exist only in memory for the duration of one call.
"""

import base64
import os
import struct
from typing import Any

import cv2
import numpy as np
import onnxruntime as ort

from .config import LIVENESS_MODEL_VERSION, MODEL_VERSION

# Frames are normalised to this size so that enrolment and verification see the
# same scale regardless of the device camera.
WORK_MAX_SIDE = 640
DETECT_SCORE = 0.7
# A second face only counts when it is at least this fraction of the main face's
# width. People standing well behind the teacher are ignored.
SECOND_FACE_RATIO = 0.35

IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], np.float32)


class InvalidImage(Exception):
    """The payload is not an acceptable JPEG."""


def jpeg_dimensions(data: bytes) -> tuple[int, int]:
    """Read width/height from JPEG headers without decoding any pixels."""
    if data[:3] != b"\xff\xd8\xff":
        raise InvalidImage("not a JPEG")
    i = 2
    while i + 9 < len(data):
        if data[i] != 0xFF:
            raise InvalidImage("corrupt JPEG header")
        marker = data[i + 1]
        if marker == 0xFF:
            i += 1
            continue
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        length = struct.unpack(">H", data[i + 2 : i + 4])[0]
        if length < 2:
            raise InvalidImage("corrupt JPEG header")
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            height, width = struct.unpack(">HH", data[i + 5 : i + 9])
            return width, height
        i += 2 + length
    raise InvalidImage("JPEG has no frame header")


def decode(data: bytes, max_pixels: int) -> np.ndarray:
    width, height = jpeg_dimensions(data)
    if width < 160 or height < 160 or width * height > max_pixels:
        raise InvalidImage("image dimensions out of range")
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise InvalidImage("image could not be decoded")
    h, w = image.shape[:2]
    scale = WORK_MAX_SIDE / max(h, w)
    if scale < 1:
        image = cv2.resize(
            image, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA
        )
    return image


def head_pose(landmarks: np.ndarray) -> dict[str, float]:
    """Yaw and roll indicators from the five landmarks.

    yaw  > 0 when the person turns towards THEIR left (nose moves image-right).
    roll > 0 when the person tilts their head towards THEIR left shoulder.

    Yaw is measured along the face's own axes, so it is invariant to an affine
    transform. Tilting or swinging a flat photograph is (to first order) affine,
    and therefore does not register as a head turn. Roll has no such property
    and only adds unpredictability against replayed video.

    Pitch is deliberately absent: five points cannot separate up from down. It
    comes from the head pose model instead.
    """
    right_eye, left_eye, nose, right_mouth, left_mouth = landmarks
    eye_mid = (right_eye + left_eye) / 2
    mouth_mid = (right_mouth + left_mouth) / 2
    x_axis = left_eye - right_eye
    basis = np.array([x_axis, mouth_mid - eye_mid]).T
    roll = float(np.degrees(np.arctan2(x_axis[1], x_axis[0])))
    if abs(np.linalg.det(basis)) < 1e-3:
        return {"yaw": 0.0, "roll": roll}
    yaw, _ = np.linalg.solve(basis, nose - eye_mid)
    return {"yaw": float(yaw), "roll": roll}


class FaceEngine:
    """One instance per worker thread: OpenCV's DNN objects are not thread safe."""

    def __init__(self, model_dir: str) -> None:
        def path(name: str) -> str:
            full = os.path.join(model_dir, name)
            if not os.path.isfile(full):
                raise RuntimeError(f"Missing model file: {full}")
            return full

        self.detector = cv2.FaceDetectorYN.create(
            path("yunet.onnx"), "", (320, 320), DETECT_SCORE, 0.3, 50
        )
        self.recognizer = cv2.FaceRecognizerSF.create(path("sface.onnx"), "")
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 1
        opts.inter_op_num_threads = 1
        self.spoof_models = [
            (
                ort.InferenceSession(
                    path(name), opts, providers=["CPUExecutionProvider"]
                ),
                scale,
            )
            for name, scale in (("MiniFASNetV2.onnx", 2.7), ("MiniFASNetV1SE.onnx", 4.0))
        ]
        self.pose_model = ort.InferenceSession(
            path("headpose.onnx"), opts, providers=["CPUExecutionProvider"]
        )

    def detect(self, image: np.ndarray) -> list[np.ndarray]:
        h, w = image.shape[:2]
        self.detector.setInputSize((w, h))
        _, found = self.detector.detect(image)
        if found is None:
            return []
        faces = sorted(found, key=lambda f: float(f[2] * f[3]), reverse=True)
        main_width = float(faces[0][2])
        return [f for f in faces if float(f[2]) >= main_width * SECOND_FACE_RATIO]

    def embed(self, image: np.ndarray, face: np.ndarray) -> np.ndarray:
        aligned = self.recognizer.alignCrop(image, face)
        vec = self.recognizer.feature(aligned).astype(np.float32).reshape(-1)
        return vec / max(float(np.linalg.norm(vec)), 1e-9)

    @staticmethod
    def _spoof_crop(image: np.ndarray, box: np.ndarray, scale: float) -> np.ndarray:
        # Same crop rule the models were trained with: enlarge the box around its
        # centre and slide it back inside the frame instead of clipping it.
        src_h, src_w = image.shape[:2]
        x, y, bw, bh = (float(v) for v in box[:4])
        scale = min((src_h - 1) / bh, (src_w - 1) / bw, scale)
        nw, nh = bw * scale, bh * scale
        cx, cy = x + bw / 2, y + bh / 2
        left, top, right, bottom = cx - nw / 2, cy - nh / 2, cx + nw / 2, cy + nh / 2
        if left < 0:
            right, left = right - left, 0.0
        if top < 0:
            bottom, top = bottom - top, 0.0
        if right > src_w - 1:
            left, right = left - (right - src_w + 1), src_w - 1
        if bottom > src_h - 1:
            top, bottom = top - (bottom - src_h + 1), src_h - 1
        x0, y0 = max(0, int(left)), max(0, int(top))
        return cv2.resize(image[y0 : int(bottom) + 1, x0 : int(right) + 1], (80, 80))

    def liveness(self, image: np.ndarray, face: np.ndarray) -> float:
        """Mean probability of the 'live' class over both anti-spoof models."""
        total = 0.0
        for session, scale in self.spoof_models:
            crop = self._spoof_crop(image, face, scale).astype(np.float32)
            tensor = crop.transpose(2, 0, 1)[None]
            logits = session.run(None, {session.get_inputs()[0].name: tensor})[0][0]
            exp = np.exp(logits - logits.max())
            total += float((exp / exp.sum())[1])
        return total / len(self.spoof_models)

    def head_angles(self, image: np.ndarray, face: np.ndarray) -> dict[str, float]:
        """Head rotation in degrees. Meaningful relative to the person's own neutral.

        pitch   > 0 when the person looks up.
        headYaw > 0 when the person turns towards THEIR left.
        """
        x, y, bw, bh = (float(v) for v in face[:4])
        x0, y0 = int(x - 0.2 * bh), int(y - 0.2 * bw)
        x1, y1 = int(x + bw + 0.2 * bh), int(y + bh + 0.2 * bw)
        h, w = image.shape[:2]
        # Pad instead of clipping, so the crop keeps its geometry at the edges.
        pad_x, pad_y = max(0, -x0), max(0, -y0)
        padded = cv2.copyMakeBorder(
            image, pad_y, max(0, y1 - h), pad_x, max(0, x1 - w), cv2.BORDER_REPLICATE
        )
        crop = padded[y0 + pad_y : y1 + pad_y, x0 + pad_x : x1 + pad_x]
        spec = self.pose_model.get_inputs()[0]
        size = spec.shape[2]
        rgb = cv2.cvtColor(cv2.resize(crop, (size, size)), cv2.COLOR_BGR2RGB)
        tensor = (rgb.astype(np.float32) / 255 - IMAGENET_MEAN) / IMAGENET_STD
        r = self.pose_model.run(None, {spec.name: tensor.transpose(2, 0, 1)[None]})[0][0]
        yaw = np.arctan2(-r[2, 0], np.hypot(r[0, 0], r[1, 0]))
        return {
            "pitch": float(np.degrees(np.arctan2(r[2, 1], r[2, 2]))),
            "headYaw": float(-np.degrees(yaw)),
        }

    @staticmethod
    def quality(image: np.ndarray, face: np.ndarray) -> dict[str, float]:
        h, w = image.shape[:2]
        x, y, bw, bh = (int(v) for v in face[:4])
        crop = image[max(0, y) : min(h, y + bh), max(0, x) : min(w, x + bw)]
        if crop.size == 0:
            return {"brightness": 0.0, "contrast": 0.0, "sharpness": 0.0}
        gray = cv2.resize(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), (128, 128))
        return {
            "brightness": float(gray.mean()),
            "contrast": float(gray.std()),
            "sharpness": float(cv2.Laplacian(gray, cv2.CV_64F).var()),
        }

    def analyze(self, data: bytes, max_pixels: int) -> dict[str, Any]:
        image = decode(data, max_pixels)
        h, w = image.shape[:2]
        result: dict[str, Any] = {
            "modelVersion": MODEL_VERSION,
            "livenessModelVersion": LIVENESS_MODEL_VERSION,
        }
        faces = self.detect(image)
        result["faceCount"] = len(faces)
        if len(faces) != 1:
            result["status"] = "no_face" if not faces else "multiple_faces"
            return result

        face = faces[0]
        x, y, bw, bh = (float(v) for v in face[:4])
        embedding = self.embed(image, face)
        result.update(
            status="ok",
            face={
                "score": float(face[14]),
                "widthRatio": bw / w,
                "heightRatio": bh / h,
                "widthPx": bw,
                "centerX": (x + bw / 2) / w,
                "centerY": (y + bh / 2) / h,
                "cutOff": bool(x < 0 or y < 0 or x + bw > w or y + bh > h),
            },
            pose=head_pose(face[4:14].reshape(5, 2).astype(np.float64))
            | self.head_angles(image, face),
            quality=self.quality(image, face),
            livenessScore=self.liveness(image, face),
            embedding=base64.b64encode(embedding.tobytes()).decode("ascii"),
        )
        return result
