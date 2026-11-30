'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  EmptyState,
  StatusBadge,
} from '@/components/Ui';
import {
  apiRequest,
  currentMonthKey,
  formatMinutes,
  formatMonthLabel,
  formatTime,
} from '@/lib/api';

export default function TeacherHistoryPage() {
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ records: any[] }>(
        `/attendance/me?month=${monthKey}`,
      );
      setRecords(res.records || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load attendance history.');
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <AppShell
      title="My Attendance History"
      subtitle={`Records for ${formatMonthLabel(monthKey)}`}
      actions={
        <input
          type="month"
          value={monthKey}
          onChange={(e) => setMonthKey(e.target.value)}
          className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
        />
      }
    >
      <div className="space-y-4">
        {error && <AlertMessage type="error" message={error} />}
        <Card>
          <CardHeader title={`Daily Logs — ${formatMonthLabel(monthKey)}`} />
          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading history...</div>
          ) : records.length === 0 ? (
            <EmptyState
              title="No attendance records for this month"
              description="Your check-ins and checkouts will appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Date</th>
                    <th className="text-left px-4 py-3">First Check-In</th>
                    <th className="text-left px-4 py-3">Final Checkout</th>
                    <th className="text-right px-4 py-3">Total Inside</th>
                    <th className="text-left px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {records.map((r) => (
                    <tr key={r._id}>
                      <td className="px-4 py-3 font-medium tabular-nums">
                        {r.dateKey}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatTime(r.firstCheckInAt)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatTime(r.lastCheckOutAt)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatMinutes(r.totalInsideMinutes)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
