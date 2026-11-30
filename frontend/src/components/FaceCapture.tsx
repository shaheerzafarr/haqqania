'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ScanFace,
  X,
} from 'lucide-react';
import { ApiError, apiRequest } from '@/lib/api';
import { captureFrame, stopCamera } from '@/lib/device';

export interface SessionView {
  sessionId: string;
  state: 'in_progress' | 'passed' | 'failed';
  step: { number: number; total: number; action: string | null };
  guidance?: string;
  faceDetected?: boolean;
  faceMatched?: boolean;
  livenessPassed?: boolean;
  failureCode?: string;
  message?: string;
  attendance?: any;
}

const INSTRUCTIONS: Record<
  string,
  { text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  center: { text: 'Look straight at the camera', icon: ScanFace },
  // The preview is mirrored, so "right" is the right of the screen for the teacher.
  turn_right: { text: 'Turn your head right', icon: ArrowRight },
  turn_left: { text: 'Turn your head left', icon: ArrowLeft },
  look_up: { text: 'Move your head up', icon: ArrowUp },
  look_down: { text: 'Move your head down', icon: ArrowDown },
};

const GUIDANCE: Record<string, string> = {
  OK: 'Good, hold still',
  NO_FACE: 'Place your face inside the outline',
  MULTIPLE_FACES: 'Only you should be in view',
  FACE_UNCLEAR: 'Your face is not clear. Remove anything covering it',
  FACE_CUT_OFF: 'Move so that your whole face is visible',
  MOVE_CLOSER: 'Move closer to the camera',
  MOVE_BACK: 'Move a little further away',
  TOO_DARK: 'Too dark. Face a light or a window',
  TOO_BRIGHT: 'Too bright. Move out of direct light',
  LOW_CONTRAST: 'Poor lighting. Find more even light',
  BLURRY: 'Blurred. Hold the phone steady and clean the lens',
  LOOK_STRAIGHT: 'Look straight at the camera',
  KEEP_GOING: 'A little further',
  WRONG_DIRECTION: 'The other way, follow the arrow',
  DUPLICATE_FRAME: 'The camera image is frozen. Please wait',
};

const FRAME_INTERVAL_MS = 250;
const MAX_NETWORK_ERRORS = 4;
const NO_PICTURE_TIMEOUT_MS = 10000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Shows the camera and relays frames to the server, which decides everything.
 * The camera is stopped when this component unmounts, for whatever reason.
 */
export function FaceCapture({
  stream,
  initial,
  basePath,
  onFinished,
  onAborted,
  onProgress,
}: {
  stream: MediaStream;
  initial: SessionView;
  /** e.g. /attendance/verification */
  basePath: string;
  onFinished: (view: SessionView) => void;
  /** No decision was reached: cancelled, offline, or service unavailable. */
  onAborted: (message: string) => void;
  onProgress?: (view: SessionView) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(initial);
  const cancelRef = useRef<(message: string) => void>(() => undefined);
  // Latest callbacks, so that parent re-renders do not restart the loop.
  const callbacks = useRef({ onFinished, onAborted, onProgress });
  // Release of the camera and session, waiting to see if this is a real unmount.
  const pendingRelease = useRef<{
    stream: MediaStream;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  callbacks.current = { onFinished, onAborted, onProgress };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // React Strict Mode unmounts and remounts at once in development. Keep the
    // camera and the session: a stopped stream cannot be started again.
    if (pendingRelease.current?.stream === stream) {
      clearTimeout(pendingRelease.current.timer);
      pendingRelease.current = null;
    }
    const canvas = document.createElement('canvas');
    const request = new AbortController();
    let active = true;
    let decided = false;

    const halt = () => {
      active = false;
      request.abort();
      video.srcObject = null;
    };
    const stop = () => {
      halt();
      stopCamera(stream);
    };
    const cancelOnServer = () => {
      if (decided) return;
      decided = true;
      apiRequest(`${basePath}/${initial.sessionId}`, {
        method: 'DELETE',
        keepalive: true,
      }).catch(() => undefined);
    };
    const abort = (message: string) => {
      if (!active) return;
      stop();
      cancelOnServer();
      callbacks.current.onAborted(message);
    };
    cancelRef.current = abort;

    const onHidden = () => {
      if (document.visibilityState === 'hidden') {
        abort('Verification was stopped because you left the screen.');
      }
    };
    const onEnded = () => abort('The camera was disconnected.');
    document.addEventListener('visibilitychange', onHidden);
    stream.getVideoTracks().forEach((t) => t.addEventListener('ended', onEnded));

    const run = async () => {
      video.srcObject = stream;
      // Not awaited: it never settles if the camera sends nothing.
      video.play().catch(() => undefined);

      let networkErrors = 0;
      let lastPictureAt = Date.now();
      while (active) {
        const blob = await captureFrame(video, canvas);
        if (!active) return;
        if (!blob) {
          if (Date.now() - lastPictureAt > NO_PICTURE_TIMEOUT_MS) {
            abort(
              'The camera is not sending a picture. Close other apps that use it, check its privacy cover, and try again.',
            );
            return;
          }
          await sleep(100);
          continue;
        }
        lastPictureAt = Date.now();
        const form = new FormData();
        form.append('frame', blob, 'frame.jpg');
        const sentAt = Date.now();
        try {
          const next = await apiRequest<SessionView>(
            `${basePath}/${initial.sessionId}/frame`,
            { method: 'POST', body: form, signal: request.signal },
          );
          if (!active) return;
          networkErrors = 0;
          setView(next);
          callbacks.current.onProgress?.(next);
          if (next.state !== 'in_progress') {
            decided = true;
            stop();
            callbacks.current.onFinished(next);
            return;
          }
        } catch (err: any) {
          if (!active) return;
          const status = err instanceof ApiError ? err.statusCode : 0;
          const transient =
            status === 0 || status === 409 || status === 429 || status === 502;
          networkErrors += 1;
          if (!transient || networkErrors > MAX_NETWORK_ERRORS) {
            abort(
              status === 0
                ? 'The connection was lost, so verification could not be completed. Check your status before trying again.'
                : err.message,
            );
            return;
          }
          await sleep(status === 429 ? 2500 : 700);
        }
        await sleep(Math.max(0, FRAME_INTERVAL_MS - (Date.now() - sentAt)));
      }
    };
    run();

    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      stream
        .getVideoTracks()
        .forEach((t) => t.removeEventListener('ended', onEnded));
      if (!active) return;
      halt();
      pendingRelease.current = {
        stream,
        timer: setTimeout(() => {
          stopCamera(stream);
          cancelOnServer();
        }, 0),
      };
    };
  }, [stream, basePath, initial.sessionId]);

  // On a phone the camera would otherwise open below the fold.
  useEffect(() => {
    topRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  const instruction = INSTRUCTIONS[view.step.action || 'center'];
  const Icon = instruction.icon;
  const guidance = view.guidance ? GUIDANCE[view.guidance] : 'Starting camera';
  const good = view.guidance === 'OK';
  const percent = Math.round(((view.step.number - 1) / view.step.total) * 100);

  return (
    <div className="space-y-4">
      <div
        ref={topRef}
        className="flex items-center gap-3 rounded-xl bg-[#0F4C3A] px-4 py-3 text-white"
      >
        <Icon className="w-10 h-10 shrink-0" />
        <p
          className="text-xl font-semibold leading-tight"
          role="status"
          aria-live="assertive"
          data-testid="instruction"
          data-action={view.step.action || ''}
        >
          {instruction.text}
        </p>
      </div>

      <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-xl bg-[#1A2420] aspect-[3/4]">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover -scale-x-100"
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute left-1/2 top-[46%] h-[62%] w-[64%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-4 ${
            good ? 'border-[#7BD3A8]' : 'border-white/70'
          }`}
        />
        <div className="absolute inset-x-0 bottom-0 bg-black/60 px-4 py-2.5 text-center text-sm font-medium text-white">
          <span role="status" aria-live="polite" data-testid="guidance">
            {guidance}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div
          role="progressbar"
          aria-label="Verification progress"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 overflow-hidden rounded-full bg-[#EAE3D5]"
        >
          <div
            className="h-full bg-[#A67C2E] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-[#53615B] tabular-nums">
          <span />
          <button
            type="button"
            onClick={() => cancelRef.current('Verification was cancelled.')}
            className="inline-flex items-center gap-1 px-2 py-1 font-semibold text-[#9A2B20] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
