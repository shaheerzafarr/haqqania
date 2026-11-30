/** Camera and GPS access with messages a teacher can act on. */

export interface GpsReading {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

export class DeviceError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const GOOD_ACCURACY_METERS = 25;

/**
 * Watches the position for a few seconds and returns the most accurate reading,
 * because a phone's first fix is often much worse than the next ones.
 */
export function readGps(maxWaitMs = 10000): Promise<GpsReading> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(
        new DeviceError(
          'GPS_UNSUPPORTED',
          'This browser cannot provide your location.',
        ),
      );
      return;
    }
    if (!window.isSecureContext) {
      reject(
        new DeviceError(
          'INSECURE_CONTEXT',
          'Location is only available over a secure (HTTPS) connection.',
        ),
      );
      return;
    }

    let best: GpsReading | null = null;
    let settled = false;
    let watchId = 0;

    const finish = (error?: DeviceError) => {
      if (settled) return;
      settled = true;
      navigator.geolocation.clearWatch(watchId);
      clearTimeout(softTimer);
      clearTimeout(hardTimer);
      if (best) resolve(best);
      else {
        reject(
          error ||
            new DeviceError(
              'GPS_UNAVAILABLE',
              'Unable to retrieve your current location. Turn on location services, move near a window or outdoors, and try again.',
            ),
        );
      }
    };
    const softTimer = setTimeout(() => best && finish(), maxWaitMs);
    const hardTimer = setTimeout(() => finish(), maxWaitMs + 10000);

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        if (!best || accuracy < best.accuracyMeters) {
          best = {
            latitude,
            longitude,
            // Never rounds down to 0, which the server treats as invalid.
            accuracyMeters: Math.max(1, Math.ceil(accuracy)),
          };
        }
        if (best.accuracyMeters <= GOOD_ACCURACY_METERS) finish();
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          best = null;
          finish(
            new DeviceError(
              'GPS_DENIED',
              'Location permission was denied. Allow location for this site in your browser settings, then try again.',
            ),
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          finish();
        }
      },
      { enableHighAccuracy: true, timeout: maxWaitMs + 8000, maximumAge: 0 },
    );
  });
}

/** Opens the front camera. The caller must stop the stream. */
export async function openCamera(): Promise<MediaStream> {
  if (!window.isSecureContext) {
    throw new DeviceError(
      'INSECURE_CONTEXT',
      'The camera is only available over a secure (HTTPS) connection.',
    );
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new DeviceError(
      'CAMERA_UNSUPPORTED',
      'This browser cannot use the camera. Please use an up-to-date Chrome, Edge, Firefox or Safari.',
    );
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
    });
  } catch (err: any) {
    switch (err?.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        throw new DeviceError(
          'CAMERA_DENIED',
          'Camera permission was denied. Allow the camera for this site in your browser settings, then try again.',
        );
      case 'NotFoundError':
      case 'OverconstrainedError':
        throw new DeviceError(
          'CAMERA_MISSING',
          'No camera was found on this device.',
        );
      case 'NotReadableError':
      case 'AbortError':
        throw new DeviceError(
          'CAMERA_BUSY',
          'The camera is being used by another app. Close it and try again.',
        );
      default:
        throw new DeviceError(
          'CAMERA_ERROR',
          'The camera could not be started. Please try again.',
        );
    }
  }
}

export function stopCamera(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((track) => track.stop());
}

const MAX_SIDE = 640;
// A stopped or stalled camera can report a 2x2 blank picture.
const MIN_SIDE = 64;

/** Current video frame as a small JPEG, unmirrored. Null until video is ready. */
export function captureFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): Promise<Blob | null> {
  const { videoWidth: w, videoHeight: h } = video;
  if (w < MIN_SIDE || h < MIN_SIDE || video.readyState < 2) {
    return Promise.resolve(null);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
}
