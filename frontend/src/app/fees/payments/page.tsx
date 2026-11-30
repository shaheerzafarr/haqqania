'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Banknote, Printer } from 'lucide-react';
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
  formatCurrency,
  formatDate,
  formatMonthLabel,
} from '@/lib/api';

export default function CashPaymentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [studentInvoices, setStudentInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [receiptModal, setReceiptModal] = useState<any>(null);

  const [form, setForm] = useState({
    studentId: '',
    invoiceId: '',
    amountReceived: 0,
    paymentDate: currentDateKey(),
    receiptNumber: '',
    notes: '',
  });

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, payRes] = await Promise.all([
        apiRequest<{ students: any[] }>('/students?status=active'),
        apiRequest<{ payments: any[] }>('/fees/payments'),
      ]);
      setStudents(stuRes.students || []);
      setPayments(payRes.payments || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load payment data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const loadStudentInvoices = async (studentId: string) => {
    if (!studentId) {
      setStudentInvoices([]);
      return;
    }
    try {
      const res = await apiRequest<{ invoices: any[] }>(
        `/fees/invoices?studentId=${studentId}`,
      );
      const pending = (res.invoices || []).filter(
        (i) => i.remainingBalance > 0,
      );
      setStudentInvoices(pending);
      if (pending[0]) {
        setForm((f) => ({
          ...f,
          studentId,
          invoiceId: pending[0]._id,
          amountReceived: pending[0].remainingBalance,
        }));
      } else {
        setForm((f) => ({
          ...f,
          studentId,
          invoiceId: '',
          amountReceived: 0,
        }));
      }
    } catch {
      setStudentInvoices([]);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const created = await apiRequest<any>('/fees/payments', {
        method: 'POST',
        body: JSON.stringify({
          studentId: form.studentId,
          invoiceId: form.invoiceId,
          amountReceived: Number(form.amountReceived),
          paymentDate: form.paymentDate,
          receiptNumber: form.receiptNumber || undefined,
          notes: form.notes || undefined,
        }),
      });
      setSuccess(
        `Cash payment ${created.receiptNumber} recorded. Guardian confirmation email triggered.`,
      );
      setReceiptModal(created);
      setForm({
        studentId: '',
        invoiceId: '',
        amountReceived: 0,
        paymentDate: currentDateKey(),
        receiptNumber: '',
        notes: '',
      });
      setStudentInvoices([]);
      await loadInitial();
    } catch (err: any) {
      setError(err?.message || 'Failed to record cash payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Cash Fee Payments"
      subtitle="Record cash fee collections (supports partial payments and sends automatic guardian receipts)"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Record Cash Payment Form */}
        <Card className="lg:col-span-1 h-fit">
          <CardHeader
            title="Record Cash Payment"
            subtitle="Cash-only collection ledger"
          />
          <form onSubmit={handleRecordPayment} className="p-5 space-y-4">
            {error && <AlertMessage type="error" message={error} />}
            {success && <AlertMessage type="success" message={success} />}

            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Select Student *
              </label>
              <select
                required
                value={form.studentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setForm({ ...form, studentId: id });
                  loadStudentInvoices(id);
                }}
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg bg-white"
              >
                <option value="">Choose a student...</option>
                {students.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.studentId} — {s.studentName} ({s.guardianName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Invoice Month *
              </label>
              <select
                required
                value={form.invoiceId}
                disabled={!form.studentId || studentInvoices.length === 0}
                onChange={(e) => {
                  const inv = studentInvoices.find(
                    (x) => x._id === e.target.value,
                  );
                  setForm({
                    ...form,
                    invoiceId: e.target.value,
                    amountReceived: inv?.remainingBalance || 0,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg bg-white disabled:bg-[#F7F4ED]"
              >
                {studentInvoices.length === 0 ? (
                  <option value="">
                    {form.studentId
                      ? 'No unpaid/partial invoices'
                      : 'Select a student first'}
                  </option>
                ) : (
                  studentInvoices.map((inv) => (
                    <option key={inv._id} value={inv._id}>
                      {formatMonthLabel(inv.monthKey)} ({inv.invoiceNumber}) —
                      Due {formatCurrency(inv.remainingBalance)}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Amount Received (Rs.) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.amountReceived || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      amountReceived: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.paymentDate}
                  onChange={(e) =>
                    setForm({ ...form, paymentDate: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Receipt Number (optional)
              </label>
              <input
                value={form.receiptNumber}
                onChange={(e) =>
                  setForm({ ...form, receiptNumber: e.target.value })
                }
                placeholder="Auto-generated if blank"
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Notes
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional cash handover note"
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !form.invoiceId}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              <Banknote className="w-4 h-4" />
              {submitting ? 'Recording...' : 'Record Cash Payment'}
            </button>
          </form>
        </Card>

        {/* Right: Payment History */}
        <Card className="lg:col-span-2">
          <CardHeader
            title={`Cash Payment History (${payments.length})`}
            subtitle="All recorded cash receipts"
          />
          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading payments...</div>
          ) : payments.length === 0 ? (
            <EmptyState
              title="No cash payments recorded yet"
              description="Select a student on the left to record a full or partial cash payment."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Receipt #</th>
                    <th className="text-left px-4 py-3">Student</th>
                    <th className="text-left px-4 py-3">Month</th>
                    <th className="text-left px-4 py-3">Date</th>
                    <th className="text-right px-4 py-3">Amount</th>
                    <th className="text-left px-4 py-3">Invoice Status</th>
                    <th className="text-right px-4 py-3">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {payments.map((p) => (
                    <tr key={p._id} className="hover:bg-[#FAF8F4]">
                      <td className="px-4 py-3 font-semibold text-[#0F4C3A] tabular-nums text-xs">
                        {p.receiptNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {p.studentId?.studentName}
                        </div>
                        <div className="text-xs text-[#7A8681]">
                          {p.studentId?.studentId} · By {p.receivedByName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {formatMonthLabel(p.monthKey)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {formatDate(p.paymentDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#0F5132] tabular-nums">
                        {formatCurrency(p.amountReceived)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={p.invoiceId?.status || 'paid'}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setReceiptModal(p)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          View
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
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Official Cash Fee Receipt"
      >
        {receiptModal && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#DFD7C6] space-y-2">
              <div className="flex justify-between">
                <span className="text-[#53615B]">Receipt Number</span>
                <span className="font-semibold tabular-nums">
                  {receiptModal.receiptNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#53615B]">Student</span>
                <span className="font-medium">
                  {receiptModal.studentId?.studentName} (
                  {receiptModal.studentId?.studentId})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#53615B]">Invoice</span>
                <span className="tabular-nums">
                  {receiptModal.invoiceId?.invoiceNumber} (
                  {formatMonthLabel(receiptModal.monthKey)})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#53615B]">Payment Date</span>
                <span>{formatDate(receiptModal.paymentDate)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DFD7C6]">
                <span className="font-semibold">Amount Received (Cash)</span>
                <span className="font-bold text-[#0F4C3A] tabular-nums">
                  {formatCurrency(receiptModal.amountReceived)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#53615B]">Remaining Invoice Balance</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(receiptModal.invoiceId?.remainingBalance)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-[#7A8681] pt-2">
                <span>Received By</span>
                <span>{receiptModal.receivedByName}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-sm font-semibold cursor-pointer"
              >
                Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
