# syntax=docker/dockerfile:1.7
FROM python:3.12-slim AS base
WORKDIR /srv
# Created first: ADD --chmod would otherwise make the directory itself 644.
RUN mkdir /models
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 FACE_MODEL_DIR=/models

# Model weights are pinned by checksum: the build fails if any file changes.
#   YuNet (MIT), SFace (Apache-2.0), MiniFASNet (Apache-2.0), head pose (MIT)
ADD --chmod=644 --checksum=sha256:8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4 \
  https://github.com/opencv/opencv_zoo/raw/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet/face_detection_yunet_2023mar.onnx /models/yunet.onnx
ADD --chmod=644 --checksum=sha256:0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79 \
  https://github.com/opencv/opencv_zoo/raw/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/face_recognition_sface_2021dec.onnx /models/sface.onnx
ADD --chmod=644 --checksum=sha256:b32929adc2d9c34b9486f8c4c7bc97c1b69bc0ea9befefc380e4faae4e463907 \
  https://github.com/yakhyo/face-anti-spoofing/releases/download/weights/MiniFASNetV2.onnx /models/MiniFASNetV2.onnx
ADD --chmod=644 --checksum=sha256:ebab7f90c7833fbccd46d3a555410e78d969db5438e169b6524be444862b3676 \
  https://github.com/yakhyo/face-anti-spoofing/releases/download/weights/MiniFASNetV1SE.onnx /models/MiniFASNetV1SE.onnx
ADD --chmod=644 --checksum=sha256:1e902872868e483bd0e4f8f4a8ff2a4d61c2ccbca9dadf748e5479b5cc86a9e9 \
  https://github.com/yakhyo/head-pose-estimation/releases/download/v0.0.1/mobilenetv2.onnx /models/headpose.onnx

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app

FROM base AS test
COPY requirements-dev.txt .
RUN pip install --no-cache-dir -r requirements-dev.txt
COPY tests ./tests
COPY calibration ./calibration
CMD ["python", "-m", "pytest", "-q"]

FROM base AS runtime
RUN chmod -R a+rX /srv && useradd --system --no-create-home --uid 10001 face
USER face
# Fails the build if the unprivileged user cannot load every model.
RUN python -c "from app.engine import FaceEngine; FaceEngine('/models')"
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s --retries=3 \
  CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health', timeout=3)"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
