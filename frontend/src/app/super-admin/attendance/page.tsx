'use client';

import React, { useEffect, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { AlertMessage, Card, CardHeader } from '@/components/Ui';
import { apiRequest } from '@/lib/api';

const WEEK_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export default function AttendanceConfigPage() {
  const [location, setLocation] = useState({
    latitude: 24.9494894,
    longitude: 66.9988765,
    allowedRadiusMeters: 120,
    maxGpsAccuracyMeters: 120,
  });
  const [rules, setRules] = useState({
    expectedCheckInTime: '08:00',
    expectedCheckOutTime: '15:00',
    graceMinutes: 15,
    minHoursFullDay: 5,
    workingDays: [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ],
    requireLocationVerification: true,
  });
  const [testResult, setTestResult] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // False until the saved values are shown, so that the defaults above cannot be
  // saved over them.
  const [ready, setReady] = useState(false);

  const show = (res: any) => {
    if (res.location) setLocation(res.location);
    if (res.attendanceRules) setRules(res.attendanceRules);
    setReady(true);
  };

  useEffect(() => {
    apiRequest<any>('/school-settings')
      .then(show)
      .catch((err: any) =>
        setError(err?.message || 'Failed to load attendance settings.'),
      );
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const saved = await apiRequest('/school-settings', {
        method: 'PATCH',
        body: JSON.stringify({
          location: {
            latitude: Number(location.latitude),
            longitude: Number(location.longitude),
            allowedRadiusMeters: Number(location.allowedRadiusMeters),
            maxGpsAccuracyMeters: Number(location.maxGpsAccuracyMeters),
          },
          attendanceRules: {
            ...rules,
            graceMinutes: Number(rules.graceMinutes),
            minHoursFullDay: Number(rules.minHoursFullDay),
          },
        }),
      });
      show(saved);
      setSuccess('Madrasa geofence and attendance rules saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save attendance configuration.');
    } finally {
      setSaving(false);
    }
  };

  const testCurrentRadius = () => {
    setError('');
    if (!navigator.geolocation) {
      setError('Geolocation not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await apiRequest('/attendance/verify-location', {
            method: 'POST',
            body: JSON.stringify({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracyMeters: Math.round(pos.coords.accuracy),
            }),
          });
          setTestResult(res);
        } catch (err: any) {
          setError(err?.message || 'Location test failed.');
        }
      },
      (err) => setError(`GPS error: ${err.message}`),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  return (
    <AppShell
      title="Attendance & Geofence Configuration"
      subtitle="Configure madrasa entrance coordinates, radius, GPS accuracy, and working schedule"
    >
      <div className="max-w-3xl space-y-6">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader
            title="Madrasa Entrance Coordinates & Radius"
            subtitle="Test the radius from the entrance to the farthest classroom before finalizing"
            right={
              <button
                type="button"
                onClick={testCurrentRadius}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DFD7C6] bg-[#FAF8F4] text-xs font-semibold text-[#0F4C3A] cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Test My Current GPS
              </button>
            }
          />
          {!ready ? (
            <div className="p-6 text-sm text-[#53615B]">
              {error ? 'Reload the page to try again.' : 'Loading...'}
            </div>
          ) : (
          <form onSubmit={handleSave} className="p-5 space-y-5 text-sm">
            {testResult && (
              <div
                className={`p-3 rounded-lg border text-xs ${
                  testResult.accepted
                    ? 'bg-[#E7F3ED] border-[#C5E2D3] text-[#0F5132]'
                    : 'bg-[#FBE9E7] border-[#F0C6C1] text-[#9A2B20]'
                }`}
              >
                Live Test Result: Distance from entrance is{' '}
                <strong>{Math.round(testResult.distanceMeters)}m</strong> (GPS
                accuracy ±{testResult.accuracyMeters}m).{' '}
                {testResult.accepted
                  ? 'Within configured geofence.'
                  : 'Outside configured geofence or accuracy limit.'}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Entrance Latitude
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={location.latitude}
                  onChange={(e) =>
                    setLocation({
                      ...location,
                      latitude: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Entrance Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={location.longitude}
                  onChange={(e) =>
                    setLocation({
                      ...location,
                      longitude: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Allowed Radius (meters)
                </label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  required
                  value={location.allowedRadiusMeters}
                  onChange={(e) =>
                    setLocation({
                      ...location,
                      allowedRadiusMeters: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Max Allowed GPS Accuracy (meters)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  required
                  value={location.maxGpsAccuracyMeters}
                  onChange={(e) =>
                    setLocation({
                      ...location,
                      maxGpsAccuracyMeters: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#EAE3D5] grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Expected Check-In
                </label>
                <input
                  type="time"
                  value={rules.expectedCheckInTime}
                  onChange={(e) =>
                    setRules({ ...rules, expectedCheckInTime: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Expected Checkout
                </label>
                <input
                  type="time"
                  value={rules.expectedCheckOutTime}
                  onChange={(e) =>
                    setRules({ ...rules, expectedCheckOutTime: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Grace (minutes)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rules.graceMinutes}
                  onChange={(e) =>
                    setRules({ ...rules, graceMinutes: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Min Full-Day Hours
                </label>
                <input
                  type="number"
                  min={1}
                  value={rules.minHoursFullDay}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      minHoursFullDay: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#53615B] mb-2">
                Working Days
              </p>
              <div className="flex flex-wrap gap-2">
                {WEEK_DAYS.map((day) => {
                  const active = (rules.workingDays || []).includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setRules((prev) => ({
                          ...prev,
                          workingDays: active
                            ? prev.workingDays.filter((d) => d !== day)
                            : [...prev.workingDays, day],
                        }))
                      }
                      className={`px-3 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                        active
                          ? 'bg-[#0F4C3A] border-[#0F4C3A] text-white'
                          : 'bg-white border-[#DFD7C6] text-[#53615B]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={rules.requireLocationVerification}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    requireLocationVerification: e.target.checked,
                  })
                }
              />
              Require GPS location verification for every check-in & checkout
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Attendance Rules'}
              </button>
            </div>
          </form>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
