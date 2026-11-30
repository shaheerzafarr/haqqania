"""Environment configuration. The service refuses to start if misconfigured."""

import os
from dataclasses import dataclass

# Identifies the detector + alignment + recogniser combination. Templates are
# only comparable when produced by the same pipeline, so this string MUST change
# whenever a model file or the preprocessing in engine.py changes.
MODEL_VERSION = "yunet-2023mar+sface-2021dec/1"
LIVENESS_MODEL_VERSION = "minifasnet-v2-2.7+v1se-4.0/1"


@dataclass(frozen=True)
class Settings:
    token: str
    model_dir: str
    max_image_bytes: int
    max_image_pixels: int
    workers: int
    max_queue: int


def load_settings() -> Settings:
    token = os.environ.get("FACE_SERVICE_TOKEN", "")
    if len(token) < 32:
        raise RuntimeError(
            "FACE_SERVICE_TOKEN must be set to a random value of at least 32 characters."
        )
    return Settings(
        token=token,
        model_dir=os.environ.get("FACE_MODEL_DIR", "/models"),
        max_image_bytes=int(os.environ.get("FACE_MAX_IMAGE_BYTES", "600000")),
        max_image_pixels=int(os.environ.get("FACE_MAX_IMAGE_PIXELS", "2500000")),
        workers=int(os.environ.get("FACE_WORKERS", "2")),
        max_queue=int(os.environ.get("FACE_MAX_QUEUE", "16")),
    )
