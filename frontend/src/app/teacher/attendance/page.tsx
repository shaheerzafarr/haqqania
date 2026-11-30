'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  StatusBadge,
} from '@/components/Ui';
import { apiRequest, formatMinutes, formatTime } from '@/lib/api';

interface GpsReading {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

export default function TeacherAttendancePage() {
  const [todayData, setTodayData] = useState<any>(null);
  const [gps, setGps] = useState<GpsReading | null>(null);
  const [verification, setVerification] = useState<any>(null);
  const [gpsStatus, setGpsStatus] = useState<string>(
    'Acquiring GPS coordinates...',
  );
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadToday = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/attendance/me/today');
      setTodayData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load attendance status.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Geolocation is not supported on this device/browser.');
      return;
    }

    setGpsStatus('Locking high-accuracy GPS...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const reading: GpsReading = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
        };
        setGps(reading);
        setGpsStatus('GPS coordinates locked.');
        try {
          const v = await apiRequest('/attendance/verify-location', {
            method: 'POST',
            body: JSON.stringify(reading),
          });
          setVerification(v);
        } catch {
          setVerification(null);
        }
      },
      (err) => {
        setGpsStatus(
          `Unable to read GPS (${err.message}). Please allow location permissions.`,
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, []);

  useEffect(() => {
    loadToday();
    refreshLocation();
  }, [loadToday, refreshLocation]);

  const handleMark = async (
    eventType:
      | 'first_check_in'
      | 'temp_check_out'
      | 'return_check_in'
      | 'final_check_out',
  ) => {
    setError('');
    setSuccess('');

    if (!gps) {
      setError(
        'Waiting for GPS coordinates. Tap "Refresh GPS" and enable location access.',
      );
      return;
    }

    setMarking(true);
    try {
      await apiRequest('/attendance/mark', {
        method: 'POST',
        body: JSON.stringify({
          eventType,
          latitude: gps.latitude,
          longitude: gps.longitude,
          accuracyMeters: gps.accuracyMeters,
        }),
      });
      const labels: Record<string, string> = {
        first_check_in: 'Arrival check-in recorded.',
        temp_check_out: 'Temporary checkout recorded.',
        return_check_in: 'Return check-in recorded.',
        final_check_out: 'Final checkout recorded for today.',
      };
      setSuccess(labels[eventType]);
      await loadToday();
    } catch (err: any) {
      setError(err?.message || 'Attendance event rejected.');
    } finally {
      setMarking(false);
    }
  };

  const state = todayData?.currentState || 'not_checked_in';
  const attendance = todayData?.attendance;

  return (
    <AppShell
      title="Mark Attendance"
      subtitle="GPS-verified daily check-in and checkout"
      actions={
        <button
          onClick={refreshLocation}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DFD7C6] bg-white text-sm font-medium text-[#0F4C3A] cursor-pointer"
        >
          <LocateFixed className="w-4 h-4" />
          Refresh GPS
        </button>
      }
    >
      <div className="space-y-6 max-w-3xl mx-auto">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        {/* Location Verification Status Card */}
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1A2420]">
                <MapPin className="w-4 h-4 text-[#A67C2E]" />
                <span>Madrasa Geofence Verification</span>
              </div>
              <p className="text-xs text-[#53615B]">{gpsStatus}</p>
              {gps && (
                <p className="text-xs text-[#7A8681] tabular-nums">
                  Your GPS: {gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)}{' '}
                  (±{gps.accuracyMeters}m)
                </p>
              )}
            </div>

            {verification && (
              <div
                className={`px-3.5 py-2 rounded-lg border text-xs font-semibold tabular-nums ${
                  verification.accepted
                    ? 'bg-[#E7F3ED] border-[#C5E2D3] text-[#0F5132]'
                    : 'bg-[#FBE9E7] border-[#F0C6C1] text-[#9A2B20]'
                }`}
              >
                {verification.accepted
                  ? `Inside Radius (${Math.round(verification.distanceMeters)}m / ${verification.allowedRadiusMeters}m)`
                  : `Outside Radius (${Math.round(verification.distanceMeters)}m / ${verification.allowedRadiusMeters}m)`}
              </div>
            )}
          </div>
        </Card>

        {/* Action Console */}
        <Card>
          <CardHeader
            title={`Today's Status (${todayData?.dateKey || ''})`}
            subtitle={
              attendance
                ? `Total time inside today: ${formatMinutes(attendance.totalInsideMinutes)}`
                : 'You have not checked in yet today'
            }
            right={<StatusBadge status={state} />}
          />

          {loading ? (
            <div className="p-6 text-sm text-[#53615B]">Loading status...</div>
          ) : (
            <div className="p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => handleMark('first_check_in')}
                  disabled={marking || state !== 'not_checked_in'}
                  className="flex items-center justify-center gap-2.5 py-4 px-4 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white font-semibold text-sm disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <LogIn className="w-5 h-5" />
                  First Check-In (Arrival)
                </button>

                <button
                  onClick={() => handleMark('temp_check_out')}
                  disabled={marking || state !== 'checked_in'}
                  className="flex items-center justify-center gap-2.5 py-4 px-4 rounded-xl bg-[#A67C2E] hover:bg-[#8E6822] text-white font-semibold text-sm disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <PauseCircle className="w-5 h-5" />
                  Temporary Checkout
                </button>

                <button
                  onClick={() => handleMark('return_check_in')}
                  disabled={marking || state !== 'temp_out'}
                  className="flex items-center justify-center gap-2.5 py-4 px-4 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white font-semibold text-sm disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <PlayCircle className="w-5 h-5" />
                  Return Check-In
                </button>

                <button
                  onClick={() => handleMark('final_check_out')}
                  disabled={marking || state !== 'checked_in'}
                  className="flex items-center justify-center gap-2.5 py-4 px-4 rounded-xl bg-[#1A2420] hover:bg-black text-white font-semibold text-sm disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                  Final Checkout (End of Day)
                </button>
              </div>

              {state === 'checked_out' && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-[#E7F3ED] border border-[#C5E2D3] text-sm text-[#0F5132]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Attendance completed for today. Total time inside:{' '}
                    <strong>
                      {formatMinutes(attendance?.totalInsideMinutes)}
                    </strong>
                    .
                  </span>
                </div>
              )}

              {/* Today's Event Timeline */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#53615B] mb-2">
                  Today&apos;s Check-In / Checkout Timeline
                </h3>
                {(attendance?.events || []).length === 0 ? (
                  <p className="text-xs text-[#7A8681]">
                    No punches recorded yet today.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EAE3D5] border border-[#EAE3D5] rounded-lg">
                    {(attendance?.events || []).map((evt: any, idx: number) => (
                      <div
                        key={idx}
                        className="px-4 py-2.5 flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#A67C2E]" />
                          <span className="font-medium capitalize">
                            {evt.type.replaceAll('_', ' ')}
                          </span>
                        </div>
                        <div className="text-right tabular-nums text-xs text-[#53615B]">
                          <span className="font-semibold text-[#1A2420]">
                            {formatTime(evt.timestamp)}
                          </span>{' '}
                          · {Math.round(evt.distanceMeters)}m from gate
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
