'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  CheckCircle2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { FaceCapture, SessionView } from '@/components/FaceCapture';
import { AlertMessage, Card, Modal } from '@/components/Ui';
import { apiRequest, formatDate, formatTime } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { openCamera, stopCamera } from '@/lib/device';

const MOVEMENTS = [
  { label: 'Right', icon: ArrowRight },
  { label: 'Left', icon: ArrowLeft },
  { label: 'Up', icon: ArrowUp },
  { label: 'Down', icon: ArrowDown },
];

/** The first face scan, and later the teacher's own place to manage it. */
export default function BiometricPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<any>(null);
  const [capture, setCapture] = useState<{
    stream: MediaStream;
    session: SessionView;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const next = await apiRequest('/biometrics/me');
      if (!next.faceVerificationRequired) {
        // Nothing to manage: this teacher uses location only.
        await refreshUser();
        router.replace('/teacher/attendance');
        return;
      }
      setStatus(next);
    } catch (err: any) {
      setError(err?.message || 'This page could not be loaded. Please try again.');
    }
  }, [refreshUser, router]);

  useEffect(() => {
    load();
  }, [load]);

  const registered = Boolean(status) && status.enrollmentStatus !== 'none';
  const firstTime = Boolean(status?.enrollmentRequired);

  const start = async () => {
    setBusy(true);
    setError('');
    setSuccess('');
    let stream: MediaStream | null = null;
    try {
      stream = await openCamera();
      const session = await apiRequest<SessionView>('/biometrics/me/enrollment', {
        method: 'POST',
        body: JSON.stringify({
          noticeVersion: status.notice.version,
          replace: registered,
        }),
      });
      setCapture({ stream, session });
    } catch (err: any) {
      stopCamera(stream);
      setError(err?.message || 'The camera could not be started. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const finished = async (view: SessionView) => {
    setCapture(null);
    if (view.state !== 'passed') {
      setError(view.message || 'Please try again.');
      return;
    }
    if (firstTime) {
      await refreshUser();
      router.replace('/teacher/attendance?registered=1');
      return;
    }
    setSuccess('Your face is registered. You can mark attendance.');
    await load();
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest('/biometrics/me', { method: 'DELETE' });
      setSuccess('Your face was deleted. Scan it again to mark attendance.');
    } catch (err: any) {
      setError(err?.message || 'Your face could not be deleted.');
    } finally {
      setConfirmDelete(false);
      setBusy(false);
      await load();
    }
  };

  const scanButton = (
    <button
      onClick={start}
      disabled={busy || !status}
      className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-[#0F4C3A] text-white font-semibold disabled:opacity-40 cursor-pointer"
    >
      {registered ? <RefreshCw className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
      {busy && !confirmDelete
        ? 'Please wait…'
        : registered
          ? 'Reset Face (Scan Again)'
          : 'Start Face Scan'}
    </button>
  );

  return (
    <AppShell
      title={firstTime ? 'Scan Your Face' : 'Biometric'}
      subtitle={
        firstTime ? 'Needed once, before you continue' : 'Your face for marking attendance'
      }
    >
      <div className="max-w-md mx-auto space-y-4">
        <div aria-live="assertive" className="space-y-3 empty:hidden">
          {error && <AlertMessage type="error" message={error} />}
          {success && <AlertMessage type="success" message={success} />}
        </div>

        {capture ? (
          <Card className="p-5">
            <FaceCapture
              stream={capture.stream}
              initial={capture.session}
              basePath="/biometrics/enrollment"
              onFinished={finished}
              onAborted={(message) => {
                setCapture(null);
                setError(message);
              }}
            />
          </Card>
        ) : registered ? (
          <Card className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 shrink-0 text-[#0F5132]" />
              <div className="text-sm">
                <p className="font-semibold text-[#1A2420]">Your face is registered</p>
                <p className="mt-1 text-[#53615B]">
                  Registered on {formatDate(status.enrolledAt)}
                  {status.lastVerifiedAt &&
                    ` · last used ${formatDate(status.lastVerifiedAt)} at ${formatTime(status.lastVerifiedAt)}`}
                </p>
              </div>
            </div>
            {scanButton}
            <p className="text-xs text-[#7A8681]">
              Your current face keeps working until the new scan is complete.
            </p>
            <button
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-[#F0C6C1] text-[#9A2B20] font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Delete My Face
            </button>
          </Card>
        ) : (
          <Card className="p-6 space-y-5 text-center">
            <p className="text-[#1A2420]">Look at the camera, then turn your head:</p>
            <ul className="grid grid-cols-4 gap-2">
              {MOVEMENTS.map(({ label, icon: Icon }) => (
                <li
                  key={label}
                  className="rounded-lg border border-[#DFD7C6] bg-[#FAF8F4] py-3 text-sm font-medium text-[#0F4C3A]"
                >
                  <Icon className="w-6 h-6 mx-auto mb-1" />
                  {label}
                </li>
              ))}
            </ul>
            {scanButton}
            {status && (
              <p className="text-xs leading-relaxed text-[#7A8681]">
                {status.notice.text}
              </p>
            )}
          </Card>
        )}
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete your face?"
      >
        <div className="space-y-4 text-sm">
          <p>
            You will not be able to mark attendance until you scan your face again.
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2 rounded-lg border border-[#DFD7C6] cursor-pointer"
            >
              Keep
            </button>
            <button
              onClick={remove}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#9A2B20] text-white font-semibold disabled:opacity-40 cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
