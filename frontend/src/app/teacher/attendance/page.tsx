'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Loader2,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  PauseCircle,
  PlayCircle,
  ScanFace,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { FaceCapture, SessionView } from '@/components/FaceCapture';
import { AlertMessage, Card, CardHeader, StatusBadge } from '@/components/Ui';
import { apiRequest, formatMinutes, formatTime } from '@/lib/api';
import { openCamera, readGps, stopCamera } from '@/lib/device';

type EventType =
  | 'first_check_in'
  | 'temp_check_out'
  | 'return_check_in'
  | 'final_check_out';

const SUCCESS: Record<EventType, string> = {
  first_check_in: 'Attendance marked. You are checked in.',
  temp_check_out: 'Temporary checkout marked.',
  return_check_in: 'Return check-in marked.',
  final_check_out: 'Checkout marked for today.',
};

const ACTIONS: {
  type: EventType;
  label: string;
  from: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}[] = [
  {
    type: 'first_check_in',
    label: 'Check In',
    from: 'not_checked_in',
    icon: LogIn,
    color: 'bg-[#0F4C3A] hover:bg-[#0B3A2C]',
  },
  {
    type: 'return_check_in',
    label: 'Return Check-In',
    from: 'temp_out',
    icon: PlayCircle,
    color: 'bg-[#0F4C3A] hover:bg-[#0B3A2C]',
  },
  {
    type: 'temp_check_out',
    label: 'Temporary Checkout',
    from: 'checked_in',
    icon: PauseCircle,
    color: 'bg-[#A67C2E] hover:bg-[#8E6822]',
  },
  {
    type: 'final_check_out',
    label: 'Checkout (End of Day)',
    from: 'checked_in',
    icon: LogOut,
    color: 'bg-[#1A2420] hover:bg-black',
  },
];

/** Why a reading was not accepted, or null when it was. */
function zoneProblem(location: any): string | null {
  if (!location || location.accepted) return null;
  return location.accuracyOk
    ? `You are outside the madrasa zone: ${Math.round(location.distanceMeters)}m from the entrance (allowed ${location.allowedRadiusMeters}m).`
    : `Your location is not accurate enough (±${Math.round(location.accuracyMeters)}m, allowed ${location.maxGpsAccuracyMeters}m). Move outdoors or near a window and refresh.`;
}

export default function TeacherAttendancePage() {
  const [today, setToday] = useState<any>(null);
  const [biometric, setBiometric] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [location, setLocation] = useState<any>(null);
  const [gpsError, setGpsError] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);

  const [pending, setPending] = useState<EventType | null>(null);
  const [capture, setCapture] = useState<{
    stream: MediaStream;
    session: SessionView;
  } | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const mounted = useRef(true);

  const loadStatus = useCallback(async () => {
    try {
      const [t, b] = await Promise.all([
        apiRequest('/attendance/me/today'),
        apiRequest('/biometrics/me'),
      ]);
      setToday(t);
      setBiometric(b);
    } catch (err: any) {
      setError(err?.message || 'Failed to load attendance status.');
    } finally {
      setLoading(false);
    }
  }, []);

  /** Reads GPS and has the server judge it. Throws with a displayable message. */
  const locate = useCallback(async () => {
    setGpsBusy(true);
    setGpsError('');
    setLocation(null);
    try {
      const reading = await readGps();
      const result = await apiRequest('/attendance/verify-location', {
        method: 'POST',
        body: JSON.stringify(reading),
      });
      setLocation(result);
      return { reading, result };
    } catch (err: any) {
      setGpsError(err?.message || 'Unable to retrieve your current location.');
      throw err;
    } finally {
      setGpsBusy(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    loadStatus();
    locate().catch(() => undefined);
    if (new URLSearchParams(window.location.search).has('registered')) {
      setSuccess('Your face is registered. You can now mark attendance.');
      window.history.replaceState(null, '', window.location.pathname);
    }
    return () => {
      mounted.current = false;
    };
  }, [loadStatus, locate]);

  const begin = async (type: EventType) => {
    setError('');
    setSuccess('');
    setPending(type);
    let stream: MediaStream | null = null;
    try {
      const { reading, result } = await locate();
      const problem = zoneProblem(result);
      if (problem) throw new Error(problem);
      const body = JSON.stringify({ eventType: type, ...reading });

      if (!biometric?.faceVerificationRequired) {
        await apiRequest('/attendance/mark', { method: 'POST', body });
        setSuccess(SUCCESS[type]);
        await loadStatus();
        setPending(null);
        return;
      }

      stream = await openCamera();
      const session = mounted.current
        ? await apiRequest<SessionView>('/attendance/verification', {
            method: 'POST',
            body,
          })
        : null;
      if (!session || !mounted.current) {
        stopCamera(stream);
        return;
      }
      setCapture({ stream, session });
    } catch (err: any) {
      stopCamera(stream);
      setPending(null);
      setError(err?.message || 'Attendance could not be marked.');
    }
  };

  const finish = async (result: SessionView) => {
    setCapture(null);
    if (result.state === 'passed' && pending) setSuccess(SUCCESS[pending]);
    else setError(`${result.message || 'Please try again.'} Attendance was not marked.`);
    setPending(null);
    await loadStatus();
  };

  const abort = async (message: string) => {
    setCapture(null);
    setPending(null);
    setError(`${message} Attendance was not marked.`);
    await loadStatus();
  };

  const state = today?.currentState || 'not_checked_in';
  const attendance = today?.attendance;
  const faceRequired = Boolean(biometric?.faceVerificationRequired);
  const blocked = faceRequired && biometric?.enrollmentStatus !== 'active';
  const problem = gpsError || zoneProblem(location);
  const inZone = Boolean(location?.accepted);
  const available = ACTIONS.filter((a) => a.from === state);

  return (
    <AppShell
      title="Mark Attendance"
      subtitle="Available when you are in the zone"
    >
      <div className="space-y-5 max-w-2xl mx-auto">
        <div aria-live="assertive" className="space-y-3 empty:hidden">
          {error && <AlertMessage type="error" message={error} />}
          {success && <AlertMessage type="success" message={success} />}
        </div>

        {capture ? (
          <Card className="p-5 max-w-md mx-auto">
            <FaceCapture
              stream={capture.stream}
              initial={capture.session}
              basePath="/attendance/verification"
              onFinished={finish}
              onAborted={abort}
            />
          </Card>
        ) : (
          <Card className="p-5 space-y-5">
            <div
              role="status"
              className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm ${
                gpsBusy || (!inZone && !problem)
                  ? 'border-[#DFD7C6] bg-[#FAF8F4] text-[#53615B]'
                  : inZone
                    ? 'border-[#C5E2D3] bg-[#E7F3ED] text-[#0F5132]'
                    : 'border-[#F0C6C1] bg-[#FBE9E7] text-[#9A2B20]'
              }`}
            >
              {gpsBusy ? (
                <Loader2 className="w-5 h-5 shrink-0 animate-spin" />
              ) : (
                <MapPin className="w-5 h-5 shrink-0" />
              )}
              <span className="flex-1 min-w-0">
                {gpsBusy
                  ? 'Checking your location…'
                  : inZone
                    ? location.required
                      ? `You are in the zone (${Math.round(location.distanceMeters)}m from the entrance).`
                      : 'Location is not required today.'
                    : problem || 'Your location has not been checked yet.'}
              </span>
              <button
                onClick={() => locate().catch(() => undefined)}
                disabled={gpsBusy || Boolean(pending)}
                className="inline-flex items-center gap-1.5 shrink-0 font-semibold underline disabled:opacity-50 cursor-pointer"
              >
                <LocateFixed className="w-4 h-4" />
                Refresh
              </button>
            </div>

            {loading ? (
              <p className="text-sm text-[#53615B]">Loading…</p>
            ) : blocked ? (
              <div className="space-y-3">
                <p className="text-sm text-[#53615B]">
                  Register your face first. You cannot mark attendance without it.
                </p>
                <Link
                  href="/teacher/biometric"
                  className="flex items-center justify-center gap-2.5 py-5 px-4 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white font-semibold"
                >
                  <ScanFace className="w-5 h-5" />
                  Register My Face
                </Link>
              </div>
            ) : state === 'checked_out' ? (
              <p className="flex items-center gap-2 text-sm text-[#0F5132]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Attendance completed for today.
              </p>
            ) : (
              <div className="grid gap-3">
                {available.map(({ type, label, icon: Icon, color }) => (
                  <button
                    key={type}
                    onClick={() => begin(type)}
                    disabled={
                      Boolean(pending) || gpsBusy || Boolean(zoneProblem(location))
                    }
                    className={`flex items-center justify-center gap-2.5 py-5 px-4 rounded-xl text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors ${color}`}
                  >
                    {pending === type ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Icon className="w-5 h-5" />
                    )}
                    {pending === type ? 'Please wait…' : label}
                  </button>
                ))}
              </div>
            )}

            {faceRequired && !blocked && state !== 'checked_out' && (
              <p className="text-xs text-[#7A8681]">
                If the camera or location does not work, ask the administration to
                record your attendance.
              </p>
            )}
          </Card>
        )}

        <Card>
          <CardHeader
            title="Today"
            subtitle={
              attendance
                ? `Total time inside: ${formatMinutes(attendance.totalInsideMinutes)}`
                : 'You have not checked in yet'
            }
            right={<StatusBadge status={state} />}
          />
          {(attendance?.events || []).length > 0 && (
            <div className="divide-y divide-[#EAE3D5]">
              {attendance.events.map((evt: any, idx: number) => (
                <div
                  key={idx}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <span className="flex items-center gap-2 font-medium capitalize">
                    <Clock className="w-4 h-4 text-[#A67C2E]" />
                    {evt.type.replaceAll('_', ' ')}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatTime(evt.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
