"""API and geometry tests. Set FACE_TEST_POSE_DIR to a Pointing'04 checkout to also
run the real-image tests (they are skipped otherwise)."""

import base64
import glob
import os

import cv2
import numpy as np
import pytest

os.environ.setdefault("FACE_SERVICE_TOKEN", "t" * 40)

from fastapi.testclient import TestClient  # noqa: E402

from app import main  # noqa: E402
from app.config import load_settings  # noqa: E402
from app.engine import InvalidImage, decode, head_pose, jpeg_dimensions  # noqa: E402

AUTH = {"authorization": f"Bearer {main.settings.token}", "content-type": "image/jpeg"}
POSE_DIR = os.environ.get("FACE_TEST_POSE_DIR", "")
needs_faces = pytest.mark.skipif(not POSE_DIR, reason="FACE_TEST_POSE_DIR not set")


def jpeg(img) -> bytes:
    return cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 92])[1].tobytes()


def blank(h=480, w=640) -> bytes:
    return jpeg(np.full((h, w, 3), 128, np.uint8))


@pytest.fixture(scope="module")
def client():
    with TestClient(main.app) as c:
        yield c


def test_refuses_to_start_with_weak_token(monkeypatch):
    monkeypatch.setenv("FACE_SERVICE_TOKEN", "short")
    with pytest.raises(RuntimeError):
        load_settings()


@pytest.mark.parametrize("header", [None, "", "Bearer wrong", "Bearer é"])
def test_rejects_unauthenticated_calls(client, header):
    headers = {"content-type": "image/jpeg"}
    if header is not None:
        headers["authorization"] = header.encode("utf-8")
    assert client.post("/v1/analyze", content=blank(), headers=headers).status_code == 401
    assert client.get("/v1/info", headers=headers).status_code == 401


def test_no_face(client):
    body = client.post("/v1/analyze", content=blank(), headers=AUTH).json()
    assert body["status"] == "no_face"
    assert "embedding" not in body


def test_rejects_wrong_media_type(client):
    res = client.post(
        "/v1/analyze", content=blank(), headers={**AUTH, "content-type": "image/png"}
    )
    assert res.status_code == 415


def test_rejects_oversized_body(client):
    big = b"\xff\xd8\xff" + b"0" * (main.settings.max_image_bytes + 1)
    assert client.post("/v1/analyze", content=big, headers=AUTH).status_code == 413


@pytest.mark.parametrize("payload", [b"", b"hello", b"\x89PNG\r\n", b"\xff\xd8\xff", blank()[:200]])
def test_rejects_malformed_images(client, payload):
    assert client.post("/v1/analyze", content=payload, headers=AUTH).status_code == 422


def test_rejects_decompression_bomb_before_decoding():
    header = bytearray(blank())
    sof = header.index(b"\xff\xc0")
    header[sof + 5 : sof + 9] = b"\xff\xff\xff\xff"  # claims 65535 x 65535
    assert jpeg_dimensions(bytes(header)) == (65535, 65535)
    with pytest.raises(InvalidImage):
        decode(bytes(header), 2_500_000)


def test_rejects_tiny_image():
    with pytest.raises(InvalidImage):
        decode(blank(100, 100), 2_500_000)


# right eye, left eye, nose, right mouth, left mouth
FACE = np.array([[100, 100], [160, 100], [130, 135], [108, 165], [152, 165]], float)


def test_pose_is_neutral_for_symmetric_face():
    pose = head_pose(FACE)
    assert abs(pose["yaw"]) < 1e-9 and abs(pose["roll"]) < 1e-9


def test_yaw_sign_follows_the_subjects_left():
    turned = FACE.copy()
    turned[2, 0] += 18
    assert head_pose(turned)["yaw"] > 0.25


@pytest.mark.parametrize("angle", [0, 20, 45, 70])
@pytest.mark.parametrize("roll", [-30, 0, 30])
def test_swinging_a_flat_photo_does_not_look_like_a_head_turn(angle, roll):
    r = np.radians(roll)
    rot = np.array([[np.cos(r), -np.sin(r)], [np.sin(r), np.cos(r)]])
    squeeze = np.diag([np.cos(np.radians(angle)), 1.0])
    assert abs(head_pose((FACE - 130) @ squeeze.T @ rot.T + 130)["yaw"]) < 1e-9


def test_roll_sign_follows_the_subjects_left():
    r = np.radians(20)
    rot = np.array([[np.cos(r), -np.sin(r)], [np.sin(r), np.cos(r)]])
    assert head_pose(FACE @ rot.T)["roll"] == pytest.approx(20)


# ---- real photographs -------------------------------------------------------


def pose_image(person: int, pan: str, serie: int = 1, tilt: str = "+0"):
    path = glob.glob(f"{POSE_DIR}/Person{person:02d}/person{person:02d}{serie}??{tilt}{pan}.jpg")[0]
    return cv2.imread(path)


def post(client, img):
    res = client.post("/v1/analyze", content=jpeg(img), headers=AUTH)
    assert res.status_code == 200
    return res.json()


def vec(body):
    return np.frombuffer(base64.b64decode(body["embedding"]), np.float32)


@needs_faces
def test_same_person_matches_and_others_do_not(client):
    a = vec(post(client, pose_image(1, "+0", 1)))
    b = vec(post(client, pose_image(1, "+0", 2)))
    c = vec(post(client, pose_image(2, "+0", 1)))
    assert np.linalg.norm(a) == pytest.approx(1, abs=1e-5)
    assert a @ b > 0.6
    assert a @ c < 0.4


@needs_faces
def test_yaw_direction_on_real_head_turns(client):
    front = post(client, pose_image(1, "+0"))["pose"]["yaw"]
    left = post(client, pose_image(1, "-45"))["pose"]["yaw"]
    right = post(client, pose_image(1, "+45"))["pose"]["yaw"]
    assert right < -0.25 < -0.15 < front < 0.15 < 0.25 < left


@needs_faces
@pytest.mark.parametrize("person", [1, 5, 9, 13])
def test_up_and_down_on_real_faces(client, person):
    front = post(client, pose_image(person, "+0"))["pose"]["pitch"]
    up = post(client, pose_image(person, "+0", tilt="+60"))["pose"]["pitch"]
    down = post(client, pose_image(person, "+0", tilt="-60"))["pose"]["pitch"]
    assert up - front > 8 and down - front < -8


@needs_faces
@pytest.mark.parametrize("person", [1, 5, 9, 13])
def test_head_yaw_agrees_with_the_landmarks(client, person):
    front = post(client, pose_image(person, "+0"))["pose"]
    for pan, sign in (("-45", 1), ("+45", -1)):
        turned = post(client, pose_image(person, pan))["pose"]
        assert sign * (turned["headYaw"] - front["headYaw"]) > 20
        assert sign * (turned["yaw"] - front["yaw"]) > 0.25


@needs_faces
@pytest.mark.parametrize("person", [1, 5, 9, 13])
@pytest.mark.parametrize("angle", [20, 40, 55])
@pytest.mark.parametrize("side", [1, -1])
def test_swinging_a_print_never_counts_as_a_head_turn(client, person, angle, side):
    img = pose_image(person, "+0")
    h, w = img.shape[:2]
    a, f = np.radians(side * angle), 1.2 * w
    x = np.array([-w / 2, w / 2, w / 2, -w / 2])
    y = np.array([-h / 2, -h / 2, h / 2, h / 2])
    z = f + x * np.sin(a)
    dst = np.stack([x * np.cos(a) * f / z + w / 2, y * f / z + h / 2], 1)
    src = np.stack([x + w / 2, y + h / 2], 1)
    m = cv2.getPerspectiveTransform(src.astype(np.float32), dst.astype(np.float32))
    swung = cv2.warpPerspective(img, m, (w, h), borderMode=cv2.BORDER_REPLICATE)
    front = post(client, img)["pose"]
    body = post(client, swung)
    if body["status"] != "ok":
        return
    # Both measurements must agree before the backend accepts a turn.
    assert (
        abs(body["pose"]["headYaw"] - front["headYaw"]) < 12
        or abs(body["pose"]["yaw"] - front["yaw"]) < 0.25
    )


@needs_faces
def test_two_people_in_frame(client):
    pair = np.hstack([pose_image(1, "+0"), pose_image(2, "+0")])
    body = post(client, pair)
    assert body["status"] == "multiple_faces" and body["faceCount"] == 2
    assert "embedding" not in body


@needs_faces
def test_in_plane_rotation_measured_on_a_real_face(client):
    img = pose_image(1, "+0")
    h, w = img.shape[:2]
    # Negative OpenCV angle is clockwise, i.e. towards the subject's left shoulder.
    # The detector under-reports roll (about 13 for a true 20, see calibrate.py).
    m = cv2.getRotationMatrix2D((w / 2, h / 2), -25, 1.0)
    body = post(client, cv2.warpAffine(img, m, (w, h), borderMode=cv2.BORDER_REPLICATE))
    assert 9 < body["pose"]["roll"] < 28
    assert abs(body["pose"]["yaw"]) < 0.25
