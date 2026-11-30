'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FilePlus2, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  StatCard,
  StatusBadge,
} from '@/components/Ui';
import {
  apiRequest,
  currentMonthKey,
  formatCurrency,
  formatMonthLabel,
} from '@/lib/api';

export default function MonthlyFeesPage() {
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [structures, setStructures] = useState<any[]>([]);
  const [selectedStructureIds, setSelectedStructureIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailInvoice, setDetailInvoice] = useState<any>(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (monthKey) qs.set('monthKey', monthKey);
      if (statusFilter) qs.set('status', statusFilter);
      if (search) qs.set('search', search);

      const [invRes, structRes] = await Promise.all([
        apiRequest<{ invoices: any[]; summary: any }>(
          `/fees/invoices?${qs.toString()}`,
        ),
        apiRequest<any[]>('/fees/structures'),
      ]);
      setInvoices(invRes.invoices || []);
      setSummary(invRes.summary);
      setStructures((structRes || []).filter((s) => s.isActive));
    } catch (err: any) {
      setError(err?.message || 'Failed to load monthly invoices.');
    } finally {
      setLoading(false);
    }
  }, [monthKey, statusFilter, search]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiRequest<any>('/fees/invoices/generate', {
        method: 'POST',
        body: JSON.stringify({
          monthKey,
          feeStructureIds:
            selectedStructureIds.length > 0 ? selectedStructureIds : undefined,
        }),
      });
      setSuccess(
        `Generated ${res.createdCount} invoice(s) for ${res.monthLabel}. Skipped ${res.skippedCount} existing invoice(s) to prevent duplicates.`,
      );
      await loadInvoices();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate monthly fees.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <AppShell
      title="Monthly Fees"
      subtitle="Generate monthly fee invoices for active students without duplicates"
      actions={
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
          />
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            {generating ? 'Generating...' : 'Generate Monthly Fees'}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label={`Billed (${formatMonthLabel(monthKey)})`}
            value={formatCurrency(summary?.totalInvoiced)}
            tone="brass"
          />
          <StatCard
            label="Cash Collected"
            value={formatCurrency(summary?.totalCollected)}
            tone="emerald"
          />
          <StatCard
            label="Remaining Balance"
            value={formatCurrency(summary?.totalRemaining)}
            tone="crimson"
          />
        </div>

        {structures.length > 0 && (
          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#53615B] mb-2">
              Optional Extra Fee / Discount Categories to Apply on Generation
            </p>
            <div className="flex flex-wrap gap-2">
              {structures.map((s) => {
                const checked = selectedStructureIds.includes(s._id);
                return (
                  <label
                    key={s._id}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      checked
                        ? 'bg-[#E8F3EE] border-[#0F4C3A] text-[#0F4C3A] font-semibold'
                        : 'bg-[#FAF8F4] border-[#DFD7C6] text-[#53615B]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedStructureIds((prev) =>
                          e.target.checked
                            ? [...prev, s._id]
                            : prev.filter((x) => x !== s._id),
                        )
                      }
                    />
                    {s.name} ({s.type === 'discount' ? '-' : '+'}
                    {formatCurrency(s.defaultAmount)})
                  </label>
                );
              })}
            </div>
          </Card>
        )}

        <Card>
          <CardHeader
            title={`Invoices — ${formatMonthLabel(monthKey)}`}
            right={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
                >
                  <option value="">All Statuses</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
                <div className="relative w-56">
                  <Search className="w-4 h-4 text-[#7A8681] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student or invoice..."
                    className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg"
                  />
                </div>
              </div>
            }
          />

          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading invoices...</div>
          ) : invoices.length === 0 ? (
            <EmptyState
              title="No invoices generated for this month"
              description='Click "Generate Monthly Fees" above to issue one invoice per active student.'
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Invoice #</th>
                    <th className="text-left px-4 py-3">Student</th>
                    <th className="text-right px-4 py-3">Month Net</th>
                    <th className="text-right px-4 py-3">Prev. Dues</th>
                    <th className="text-right px-4 py-3">Paid</th>
                    <th className="text-right px-4 py-3">Month Remaining</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {invoices.map((inv) => (
                    <tr key={inv._id} className="hover:bg-[#FAF8F4]">
                      <td className="px-4 py-3 font-medium tabular-nums text-xs">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/students/${inv.studentId?._id}`}
                          className="font-medium text-[#0F4C3A] hover:underline"
                        >
                          {inv.studentId?.studentName}
                        </Link>
                        <div className="text-xs text-[#7A8681]">
                          {inv.studentId?.studentId}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(inv.currentNetAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#855A10]">
                        {formatCurrency(inv.previousOutstandingSnapshot)}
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
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          onClick={() => setDetailInvoice(inv)}
                          className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                        >
                          Breakdown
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
        open={Boolean(detailInvoice)}
        onClose={() => setDetailInvoice(null)}
        title={`Invoice ${detailInvoice?.invoiceNumber || ''}`}
      >
        {detailInvoice && (
          <div className="space-y-4 text-sm">
            <div className="bg-[#FAF8F4] p-3 rounded-lg border border-[#EAE3D5]">
              <p className="font-semibold text-[#1A2420]">
                {detailInvoice.studentId?.studentName} (
                {detailInvoice.studentId?.studentId})
              </p>
              <p className="text-xs text-[#53615B]">
                Month: {formatMonthLabel(detailInvoice.monthKey)}
              </p>
            </div>
            <div className="divide-y divide-[#EAE3D5] border border-[#EAE3D5] rounded-lg">
              {(detailInvoice.lineItems || []).map((item: any, idx: number) => (
                <div key={idx} className="px-3 py-2 flex justify-between">
                  <span className="text-[#53615B]">{item.description}</span>
                  <span className="font-medium tabular-nums">
                    {item.type === 'discount' ? '-' : ''}
                    {formatCurrency(item.amount)}
                  </span>
                </div>
              ))}
              <div className="px-3 py-2.5 flex justify-between bg-[#FAF8F4] font-semibold">
                <span>Total Payable (incl. Prev. Dues)</span>
                <span className="tabular-nums">
                  {formatCurrency(detailInvoice.totalPayableWithArrears)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
