'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  StatusBadge,
} from '@/components/Ui';
import {
  apiRequest,
  currentDateKey,
  currentMonthKey,
  formatMinutes,
  formatTime,
} from '@/lib/api';

export default function AdminAttendancePage() {
  const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');
  const [dateKey, setDateKey] = useState(currentDateKey());
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [teacherId, setTeacherId] = useState('');
  const [teachers, setTeachers] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Correction modal
  const [correctModal, setCorrectModal] = useState<any>(null);
  const [correctForm, setCorrectForm] = useState({
    totalInsideMinutes: 0,
    status: 'corrected',
    reason: '',
  });

  // Manual entry modal
  const [manualModal, setManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    teacherId: '',
    dateKey: currentDateKey(),
    status: 'present',
    totalInsideMinutes: 360,
    reason: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (viewMode === 'daily') qs.set('dateKey', dateKey);
      else qs.set('month', monthKey);
      if (teacherId) qs.set('teacherId', teacherId);

      const [attRes, teachRes] = await Promise.all([
        apiRequest<{ records: any[] }>(`/attendance?${qs.toString()}`),
        apiRequest<{ teachers: any[] }>('/teachers'),
      ]);
      setRecords(attRes.records || []);
      setTeachers(teachRes.teachers || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [viewMode, dateKey, monthKey, teacherId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCorrect = (rec: any) => {
    setCorrectModal(rec);
    setCorrectForm({
      totalInsideMinutes: rec.totalInsideMinutes || 0,
      status: 'corrected',
      reason: '',
    });
  };

  const handleCorrectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctModal) return;
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/attendance/${correctModal._id}/correct`, {
        method: 'PATCH',
        body: JSON.stringify({
          totalInsideMinutes: Number(correctForm.totalInsideMinutes),
          status: correctForm.status,
          reason: correctForm.reason,
        }),
      });
      setCorrectModal(null);
      setSuccess('Attendance record corrected and logged to audit trail.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to correct attendance.');
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiRequest('/attendance/manual', {
        method: 'POST',
        body: JSON.stringify({
          ...manualForm,
          totalInsideMinutes: Number(manualForm.totalInsideMinutes),
        }),
      });
      setManualModal(false);
      setSuccess('Manual attendance record saved.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save manual attendance.');
    }
  };

  return (
    <AppShell
      title="Teacher Attendance"
      subtitle="View daily and monthly GPS-verified check-ins, temporary exits, and corrections"
      actions={
        <button
          onClick={() => {
            setManualForm({
              teacherId: teachers[0]?._id || '',
              dateKey,
              status: 'present',
              totalInsideMinutes: 360,
              reason: '',
            });
            setManualModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Manual Entry / Absent
        </button>
      }
    >
      <div className="space-y-4">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader
            title="Attendance Register"
            right={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-[#DFD7C6] p-0.5 bg-[#F7F4ED]">
                  <button
                    onClick={() => setViewMode('daily')}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      viewMode === 'daily'
                        ? 'bg-[#0F4C3A] text-white'
                        : 'text-[#53615B]'
                    }`}
                  >
                    Daily
                  </button>
                  <button
                    onClick={() => setViewMode('monthly')}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      viewMode === 'monthly'
                        ? 'bg-[#0F4C3A] text-white'
                        : 'text-[#53615B]'
                    }`}
                  >
                    Monthly
                  </button>
                </div>

                {viewMode === 'daily' ? (
                  <input
                    type="date"
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
                  />
                ) : (
                  <input
                    type="month"
                    value={monthKey}
                    onChange={(e) => setMonthKey(e.target.value)}
                    className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
                  />
                )}

                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
                >
                  <option value="">All Teachers</option>
                  {teachers.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.userId?.firstName} {t.userId?.lastName} ({t.teacherCode})
                    </option>
                  ))}
                </select>
              </div>
            }
          />

          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading attendance...</div>
          ) : records.length === 0 ? (
            <EmptyState
              title="No attendance records for this filter"
              description="Teachers mark their attendance from their mobile portal when inside the madrasa radius."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Date</th>
                    <th className="text-left px-4 py-3">Teacher</th>
                    <th className="text-left px-4 py-3">First In</th>
                    <th className="text-left px-4 py-3">Final Out</th>
                    <th className="text-left px-4 py-3">Events</th>
                    <th className="text-right px-4 py-3">Inside Time</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {records.map((rec) => (
                    <tr key={rec._id} className="hover:bg-[#FAF8F4]">
                      <td className="px-4 py-3 tabular-nums text-xs font-medium">
                        {rec.dateKey}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {rec.userId?.firstName} {rec.userId?.lastName}
                        </div>
                        <div className="text-xs text-[#7A8681]">
                          {rec.teacherId?.teacherCode}
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-xs">
                        {formatTime(rec.firstCheckInAt)}
                        {rec.lateMinutes > 0 && (
                          <span className="block text-[11px] text-[#9A2B20]">
                            +{rec.lateMinutes}m late
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-xs">
                        {formatTime(rec.lastCheckOutAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {(rec.events || []).length} punch(es)
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatMinutes(rec.totalInsideMinutes)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={rec.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => openCorrect(rec)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Correct
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(correctModal)}
        onClose={() => setCorrectModal(null)}
        title="Correct Attendance Record"
      >
        <form onSubmit={handleCorrectSubmit} className="space-y-4">
          <div className="text-xs text-[#53615B] bg-[#FAF8F4] p-3 rounded-lg border border-[#EAE3D5]">
            Teacher:{' '}
            <strong>
              {correctModal?.userId?.firstName} {correctModal?.userId?.lastName}
            </strong>{' '}
            · Date: <strong>{correctModal?.dateKey}</strong>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Total Inside Minutes
            </label>
            <input
              type="number"
              min={0}
              required
              value={correctForm.totalInsideMinutes}
              onChange={(e) =>
                setCorrectForm({
                  ...correctForm,
                  totalInsideMinutes: Number(e.target.value),
                })
              }
              className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Status
            </label>
            <select
              value={correctForm.status}
              onChange={(e) =>
                setCorrectForm({ ...correctForm, status: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg bg-white"
            >
              <option value="corrected">Corrected</option>
              <option value="completed">Completed</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Correction Reason *
            </label>
            <textarea
              required
              rows={2}
              value={correctForm.reason}
              onChange={(e) =>
                setCorrectForm({ ...correctForm, reason: e.target.value })
              }
              placeholder="Explain why this attendance record is being adjusted"
              className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCorrectModal(null)}
              className="px-4 py-2 text-sm border border-[#DFD7C6] rounded-lg text-[#53615B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F4C3A] text-white"
            >
              Save Correction
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={manualModal}
        onClose={() => setManualModal(false)}
        title="Manual Attendance Entry"
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Teacher *
            </label>
            <select
              required
              value={manualForm.teacherId}
              onChange={(e) =>
                setManualForm({ ...manualForm, teacherId: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg bg-white"
            >
              {teachers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.userId?.firstName} {t.userId?.lastName} ({t.teacherCode})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={manualForm.dateKey}
                onChange={(e) =>
                  setManualForm({ ...manualForm, dateKey: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Status *
              </label>
              <select
                value={manualForm.status}
                onChange={(e) =>
                  setManualForm({ ...manualForm, status: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg bg-white"
              >
                <option value="present">Present</option>
                <option value="completed">Completed</option>
                <option value="absent">Absent</option>
                <option value="corrected">Corrected</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Total Inside Minutes
            </label>
            <input
              type="number"
              min={0}
              value={manualForm.totalInsideMinutes}
              onChange={(e) =>
                setManualForm({
                  ...manualForm,
                  totalInsideMinutes: Number(e.target.value),
                })
              }
              className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Reason *
            </label>
            <input
              required
              value={manualForm.reason}
              onChange={(e) =>
                setManualForm({ ...manualForm, reason: e.target.value })
              }
              placeholder="e.g. Phone battery died / approved leave"
              className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setManualModal(false)}
              className="px-4 py-2 text-sm border border-[#DFD7C6] rounded-lg text-[#53615B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F4C3A] text-white"
            >
              Save Record
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
