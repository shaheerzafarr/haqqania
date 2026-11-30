"""Internal face measurement API. Must never be reachable from the internet."""

import asyncio
import hmac
import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager

import cv2
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from .config import LIVENESS_MODEL_VERSION, MODEL_VERSION, load_settings
from .engine import FaceEngine, InvalidImage

log = logging.getLogger("face-service")
settings = load_settings()
cv2.setNumThreads(1)

_local = threading.local()
_pool = ThreadPoolExecutor(max_workers=settings.workers)
_in_flight = 0


def _engine() -> FaceEngine:
    if not hasattr(_local, "engine"):
        _local.engine = FaceEngine(settings.model_dir)
    return _local.engine


def _analyze(data: bytes) -> dict:
    return _engine().analyze(data, settings.max_image_pixels)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Fail at boot rather than on the first teacher if a model file is bad.
    await asyncio.get_running_loop().run_in_executor(_pool, _engine)
    yield


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)


def _error(status: int, code: str) -> JSONResponse:
    return JSONResponse({"code": code}, status_code=status)


def _authorized(request: Request) -> bool:
    supplied = request.headers.get("authorization", "")
    return hmac.compare_digest(
        supplied.encode("utf-8"), f"Bearer {settings.token}".encode("utf-8")
    )


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/v1/info")
async def info(request: Request):
    if not _authorized(request):
        return _error(401, "unauthorized")
    return {
        "modelVersion": MODEL_VERSION,
        "livenessModelVersion": LIVENESS_MODEL_VERSION,
    }


@app.post("/v1/analyze")
async def analyze(request: Request):
    global _in_flight
    if not _authorized(request):
        return _error(401, "unauthorized")
    if request.headers.get("content-type") != "image/jpeg":
        return _error(415, "unsupported_media_type")

    body = bytearray()
    async for chunk in request.stream():
        body += chunk
        if len(body) > settings.max_image_bytes:
            return _error(413, "image_too_large")

    if _in_flight >= settings.max_queue:
        return _error(503, "busy")
    _in_flight += 1
    try:
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(_pool, _analyze, bytes(body))
    except InvalidImage:
        return _error(422, "invalid_image")
    except cv2.error:
        log.warning("OpenCV rejected a frame")
        return _error(422, "invalid_image")
    finally:
        _in_flight -= 1
