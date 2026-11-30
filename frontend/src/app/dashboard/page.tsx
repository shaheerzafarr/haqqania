'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  EmptyState,
  StatCard,
  StatusBadge,
} from '@/components/Ui';
import {
  apiRequest,
  currentMonthKey,
  formatCurrency,
  formatMinutes,
  formatMonthLabel,
  formatTime,
} from '@/lib/api';

export default function DashboardPage() {
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feeTab, setFeeTab] = useState<'unpaid' | 'partial' | 'paid'>('unpaid');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/reports/dashboard?monthKey=${monthKey}`);
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const cur = data?.currencySymbol || 'Rs.';
  const activeFeeList =
    feeTab === 'paid'
      ? data?.fees?.paidStudents || []
      : feeTab === 'partial'
        ? data?.fees?.partialStudents || []
        : data?.fees?.unpaidStudents || [];

  return (
    <AppShell
      title="Madrasa Operations Dashboard"
      subtitle={`Overview for ${formatMonthLabel(monthKey)}`}
      actions={
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-[#DFD7C6] rounded-lg focus:outline-none focus:border-[#0F4C3A]"
          />
          <Link
            href="/fees/payments"
            className="px-3.5 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs sm:text-sm font-semibold"
          >
            Record Cash Payment
          </Link>
        </div>
      }
    >
      {error && (
        <div className="mb-4">
          <AlertMessage type="error" message={error} />
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white border border-[#DFD7C6] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Primary Financial & Operational Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total Students"
              value={data?.students?.total ?? 0}
              hint={`${data?.students?.active ?? 0} active · ${data?.students?.inactive ?? 0} inactive`}
              tone="emerald"
            />
            <StatCard
              label="Monthly Fees Generated"
              value={formatCurrency(data?.fees?.totalMonthlyFeesGenerated, cur)}
              hint={`${data?.fees?.paidCount ?? 0} paid · ${(data?.fees?.unpaidCount ?? 0) + (data?.fees?.partialCount ?? 0)} pending`}
              tone="brass"
            />
            <StatCard
              label="Cash Collected (Month)"
              value={formatCurrency(data?.fees?.totalCashCollected, cur)}
              hint={`Month billing collection`}
              tone="emerald"
            />
            <StatCard
              label="Total Outstanding Fees"
              value={formatCurrency(data?.fees?.totalOutstandingFees, cur)}
              hint={`Prev. months due: ${formatCurrency(data?.fees?.previousMonthOutstandingDues, cur)}`}
              tone="crimson"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Fee Collection Status Breakdown */}
            <Card className="lg:col-span-2">
              <CardHeader
                title={`Student Fee Status — ${formatMonthLabel(monthKey)}`}
                subtitle="Filter between unpaid, partial, and paid student invoices"
                right={
                  <div className="inline-flex rounded-lg border border-[#DFD7C6] p-0.5 bg-[#F7F4ED]">
                    {(
                      [
                        { key: 'unpaid', label: `Unpaid (${data?.fees?.unpaidCount ?? 0})` },
                        { key: 'partial', label: `Partial (${data?.fees?.partialCount ?? 0})` },
                        { key: 'paid', label: `Paid (${data?.fees?.paidCount ?? 0})` },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.key}
                        onClick={() => setFeeTab(t.key)}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          feeTab === t.key
                            ? 'bg-[#0F4C3A] text-white'
                            : 'text-[#53615B] hover:text-[#1A2420]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                }
              />
              {activeFeeList.length === 0 ? (
                <EmptyState
                  title="No invoices in this category"
                  description="Generate monthly fees or switch status tabs to inspect other students."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                      <tr>
                        <th className="text-left px-4 py-3 font-semibold">Student</th>
                        <th className="text-left px-4 py-3 font-semibold">Invoice</th>
                        <th className="text-right px-4 py-3 font-semibold">Net Fee</th>
                        <th className="text-right px-4 py-3 font-semibold">Paid</th>
                        <th className="text-right px-4 py-3 font-semibold">Remaining</th>
                        <th className="text-left px-4 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE3D5]">
                      {activeFeeList.slice(0, 10).map((inv: any) => (
                        <tr key={inv._id} className="hover:bg-[#FAF8F4]">
                          <td className="px-4 py-3">
                            <Link
                              href={`/students/${inv.studentId?._id}`}
                              className="font-medium text-[#0F4C3A] hover:underline"
                            >
                              {inv.studentId?.studentName || 'Student'}
                            </Link>
                            <div className="text-xs text-[#7A8681]">
                              {inv.studentId?.studentId} · {inv.studentId?.guardianName}
                            </div>
                          </td>
                          <td className="px-4 py-3 tabular-nums text-xs text-[#53615B]">
                            {inv.invoiceNumber}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatCurrency(inv.currentNetAmount, cur)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-[#0F5132]">
                            {formatCurrency(inv.amountPaid, cur)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold">
                            {formatCurrency(inv.remainingBalance, cur)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={inv.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* Today's Teacher Attendance & Salaries Summary */}
            <div className="space-y-6">
              <Card>
                <CardHeader
                  title="Today's Teacher Attendance"
                  subtitle={`${data?.teachers?.active ?? 0} active teachers`}
                  right={
                    <Link
                      href="/attendance"
                      className="text-xs font-semibold text-[#0F4C3A] hover:underline"
                    >
                      View All
                    </Link>
                  }
                />
                <div className="p-4 grid grid-cols-2 gap-3 border-b border-[#EAE3D5] bg-[#FAF8F4]">
                  <div>
                    <p className="text-xs text-[#53615B]">Checked In</p>
                    <p className="text-xl font-semibold text-[#0F5132] tabular-nums">
                      {data?.teachers?.checkedInToday ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#53615B]">Temp Out</p>
                    <p className="text-xl font-semibold text-[#855A10] tabular-nums">
                      {data?.teachers?.tempOutToday ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#53615B]">Completed</p>
                    <p className="text-xl font-semibold text-[#1A2420] tabular-nums">
                      {data?.teachers?.completedToday ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#53615B]">Not Marked</p>
                    <p className="text-xl font-semibold text-[#9A2B20] tabular-nums">
                      {data?.teachers?.notMarkedToday ?? 0}
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-[#EAE3D5]">
                  {(data?.teachers?.todayRecords || []).length === 0 ? (
                    <p className="p-4 text-xs text-[#7A8681]">
                      No teacher check-ins recorded yet today.
                    </p>
                  ) : (
                    (data?.teachers?.todayRecords || [])
                      .slice(0, 6)
                      .map((rec: any) => (
                        <div
                          key={rec._id}
                          className="px-4 py-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#1A2420] truncate">
                              {rec.userId?.firstName} {rec.userId?.lastName}
                            </p>
                            <p className="text-xs text-[#7A8681] tabular-nums">
                              In: {formatTime(rec.firstCheckInAt)} · Inside:{' '}
                              {formatMinutes(rec.totalInsideMinutes)}
                            </p>
                          </div>
                          <StatusBadge status={rec.currentState} />
                        </div>
                      ))
                  )}
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Monthly Teacher Salaries"
                  subtitle={formatMonthLabel(monthKey)}
                  right={
                    <Link
                      href="/salaries"
                      className="text-xs font-semibold text-[#0F4C3A] hover:underline"
                    >
                      Manage
                    </Link>
                  }
                />
                <div className="p-5 space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#53615B]">Net Payable</span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(data?.salaries?.totalNetSalary, cur)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#53615B]">Paid in Cash</span>
                    <span className="font-semibold text-[#0F5132] tabular-nums">
                      {formatCurrency(data?.salaries?.totalPaid, cur)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#EAE3D5]">
                    <span className="text-[#53615B]">Remaining Balance</span>
                    <span className="font-semibold text-[#9A2B20] tabular-nums">
                      {formatCurrency(data?.salaries?.totalRemaining, cur)}
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
