'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  StatCard,
  StatusBadge,
} from '@/components/Ui';
import {
  apiRequest,
  formatCurrency,
  formatDate,
  formatMonthLabel,
} from '@/lib/api';

export default function StudentLedgerPage() {
  const params = useParams();
  const studentId = params?.id as string;
  const [ledger, setLedger] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLedger = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    try {
      const res = await apiRequest(`/fees/students/${studentId}/ledger`);
      setLedger(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load student fee ledger.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const student = ledger?.student;

  return (
    <AppShell
      title={
        student
          ? `${student.studentName} (${student.studentId})`
          : 'Student Fee Ledger'
      }
      subtitle={
        student
          ? `Guardian: ${student.guardianName} · ${student.guardianPhone}`
          : 'Complete invoice & cash payment history'
      }
      actions={
        <div className="flex gap-2">
          <Link
            href="/students"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-[#DFD7C6] bg-white rounded-lg text-[#53615B]"
          >
            <ArrowLeft className="w-4 h-4" />
            Students
          </Link>
          <Link
            href="/fees/payments"
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F4C3A] text-white"
          >
            Record Payment
          </Link>
        </div>
      }
    >
      {error && <AlertMessage type="error" message={error} />}

      {loading ? (
        <div className="p-8 text-sm text-[#53615B]">Loading student ledger...</div>
      ) : ledger ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Total Billed"
              value={formatCurrency(ledger.totals?.totalBilled)}
              tone="brass"
            />
            <StatCard
              label="Total Paid"
              value={formatCurrency(ledger.totals?.totalPaid)}
              tone="emerald"
            />
            <StatCard
              label="Total Outstanding"
              value={formatCurrency(ledger.totals?.totalOutstanding)}
              tone="crimson"
            />
          </div>

          <Card>
            <CardHeader
              title="Monthly Invoices"
              subtitle="Historical invoices remain preserved with exact paid & remaining balances"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Month</th>
                    <th className="text-left px-4 py-3">Invoice #</th>
                    <th className="text-right px-4 py-3">Monthly Fee</th>
                    <th className="text-right px-4 py-3">Discount</th>
                    <th className="text-right px-4 py-3">Paid</th>
                    <th className="text-right px-4 py-3">Remaining</th>
                    <th className="text-left px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {(ledger.invoices || []).map((inv: any) => (
                    <tr key={inv._id}>
                      <td className="px-4 py-3 font-medium">
                        {formatMonthLabel(inv.monthKey)}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-[#53615B]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(inv.currentNetAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#53615B]">
                        {formatCurrency(inv.discountAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#0F5132]">
                        {formatCurrency(inv.amountPaid)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">
                        {formatCurrency(inv.remainingBalance)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={inv.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <CardHeader title="Cash Payment Receipts" />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Receipt #</th>
                    <th className="text-left px-4 py-3">Invoice</th>
                    <th className="text-left px-4 py-3">Date</th>
                    <th className="text-right px-4 py-3">Amount</th>
                    <th className="text-left px-4 py-3">Received By</th>
                    <th className="text-left px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {(ledger.payments || []).map((p: any) => (
                    <tr key={p._id}>
                      <td className="px-4 py-3 font-semibold text-[#0F4C3A] tabular-nums">
                        {p.receiptNumber}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {p.invoiceId?.invoiceNumber || p.monthKey}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {formatDate(p.paymentDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#0F5132]">
                        {formatCurrency(p.amountReceived)}
                      </td>
                      <td className="px-4 py-3 text-xs">{p.receivedByName}</td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {p.notes || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}
    </AppShell>
  );
}
