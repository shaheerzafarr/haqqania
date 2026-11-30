'use client';

import React, { useEffect, useState } from 'react';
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
import { apiRequest, formatCurrency, formatMonthLabel } from '@/lib/api';

export default function OutstandingFeesPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/fees/outstanding')
      .then(setData)
      .catch((err: any) =>
        setError(err?.message || 'Failed to load outstanding dues.'),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Outstanding Fees"
      subtitle="Students with unpaid or previous-month carried-forward dues"
      actions={
        <Link
          href="/fees/payments"
          className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-sm font-semibold"
        >
          Record Cash Payment
        </Link>
      }
    >
      <div className="space-y-6">
        {error && <AlertMessage type="error" message={error} />}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <StatCard
            label="Total Outstanding Balance"
            value={formatCurrency(data?.totalOutstanding)}
            tone="crimson"
          />
          <StatCard
            label="Students With Pending Dues"
            value={data?.studentsCount ?? 0}
            tone="brass"
          />
        </div>

        <Card>
          <CardHeader
            title="Student Outstanding Breakdown"
            subtitle="Historical monthly invoices are preserved intact with exact remaining balances"
          />
          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading dues...</div>
          ) : (data?.studentsWithDues || []).length === 0 ? (
            <EmptyState
              title="All student fees are settled"
              description="There are currently no unpaid or partial fee invoices."
            />
          ) : (
            <div className="divide-y divide-[#EAE3D5]">
              {(data?.studentsWithDues || []).map((entry: any) => (
                <div key={entry.student._id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/students/${entry.student._id}`}
                        className="font-semibold text-base text-[#0F4C3A] hover:underline"
                      >
                        {entry.student.studentName} ({entry.student.studentId})
                      </Link>
                      <p className="text-xs text-[#53615B]">
                        Guardian: {entry.student.guardianName} ·{' '}
                        {entry.student.guardianPhone}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-[#7A8681] block">
                        Total Outstanding ({entry.unpaidMonthsCount} month
                        {entry.unpaidMonthsCount > 1 ? 's' : ''})
                      </span>
                      <span className="text-lg font-bold text-[#9A2B20] tabular-nums">
                        {formatCurrency(entry.totalOutstanding)}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-[#EAE3D5] rounded-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-[#FAF8F4] text-[#53615B] uppercase">
                        <tr>
                          <th className="text-left px-3 py-2">Month</th>
                          <th className="text-left px-3 py-2">Invoice #</th>
                          <th className="text-right px-3 py-2">Fee</th>
                          <th className="text-right px-3 py-2">Paid</th>
                          <th className="text-right px-3 py-2">Remaining</th>
                          <th className="text-left px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE3D5]">
                        {entry.invoices.map((inv: any) => (
                          <tr key={inv._id}>
                            <td className="px-3 py-2 font-medium">
                              {formatMonthLabel(inv.monthKey)}
                            </td>
                            <td className="px-3 py-2 tabular-nums">
                              {inv.invoiceNumber}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {formatCurrency(inv.currentNetAmount)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums text-[#0F5132]">
                              {formatCurrency(inv.amountPaid)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums font-semibold">
                              {formatCurrency(inv.remainingBalance)}
                            </td>
                            <td className="px-3 py-2">
                              <StatusBadge status={inv.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
