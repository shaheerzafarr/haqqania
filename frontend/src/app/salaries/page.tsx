'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Banknote, Calculator, Sliders } from 'lucide-react';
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
  formatMinutes,
  formatMonthLabel,
  previousMonthKey,
} from '@/lib/api';

export default function TeacherSalariesPage() {
  const [monthKey, setMonthKey] = useState(previousMonthKey());
  const [salaries, setSalaries] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [salaryRules, setSalaryRules] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const generationMonthKey = previousMonthKey();
  const canGenerate = monthKey === generationMonthKey;

  // Rules Modal (Admin configurable!)
  const [rulesOpen, setRulesOpen] = useState(false);

  // Adjust Modal
  const [adjustTarget, setAdjustTarget] = useState<any>(null);
  const [adjustForm, setAdjustForm] = useState({
    deductionAmount: 0,
    bonusOrAdjustment: 0,
    adjustmentReason: '',
  });

  // Cash Pay Modal
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payForm, setPayForm] = useState({
    amountPaid: 0,
    paymentDate: currentDateKey(),
    voucherNumber: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [salRes, payRes, settingsRes] = await Promise.all([
        apiRequest<{ salaries: any[] }>(`/salaries?monthKey=${monthKey}`),
        apiRequest<{ payments: any[] }>(
          `/salaries/payments?monthKey=${monthKey}`,
        ),
        apiRequest<any>('/school-settings'),
      ]);
      setSalaries(salRes.salaries || []);
      setPayments(payRes.payments || []);
      setSalaryRules(settingsRes?.salaryRules || {});
    } catch (err: any) {
      setError(err?.message || 'Failed to load salaries.');
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiRequest<any>('/salaries/generate', {
        method: 'POST',
        body: JSON.stringify({ monthKey }),
      });
      setSuccess(
        `Generated ${res.createdCount} salary record(s) for ${res.monthLabel}. Skipped ${res.skippedCount} existing.`,
      );
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate salaries.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const saved = await apiRequest('/school-settings/salary-rules', {
        method: 'PATCH',
        body: JSON.stringify({
          defaultWorkingDaysPerMonth: Number(
            salaryRules.defaultWorkingDaysPerMonth,
          ),
          dailyExpectedHours: Number(salaryRules.dailyExpectedHours),
          halfDayHoursThreshold: Number(
            salaryRules.halfDayHoursThreshold || 5,
          ),
          lateGraceMinutes: Number(salaryRules.lateGraceMinutes ?? 15),
          allowAdminSalaryOverride: Boolean(
            salaryRules.allowAdminSalaryOverride,
          ),
        }),
      });
      setSalaryRules(saved.salaryRules);
      setRulesOpen(false);
      setSuccess('Salary calculation rules updated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to update salary rules.');
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/salaries/${adjustTarget._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          deductionAmount: Number(adjustForm.deductionAmount),
          bonusOrAdjustment: Number(adjustForm.bonusOrAdjustment),
          adjustmentReason: adjustForm.adjustmentReason,
        }),
      });
      setAdjustTarget(null);
      setSuccess('Salary adjustments saved.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to adjust salary.');
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setError('');
    setSuccess('');
    try {
      const payment = await apiRequest<any>('/salaries/payments', {
        method: 'POST',
        body: JSON.stringify({
          teacherSalaryId: payTarget._id,
          amountPaid: Number(payForm.amountPaid),
          paymentDate: payForm.paymentDate,
          voucherNumber: payForm.voucherNumber || undefined,
          notes: payForm.notes || undefined,
        }),
      });
      setPayTarget(null);
      setSuccess(
        `Cash salary payout ${payment.voucherNumber} recorded. Confirmation email sent to teacher.`,
      );
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to record salary payout.');
    }
  };

  return (
    <AppShell
      title="Teacher Salaries"
      subtitle="Attendance-aware monthly salary calculation, Admin rule configuration, and cash payouts"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            max={generationMonthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
          />
          <button
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-[#DFD7C6] bg-white rounded-lg text-[#1A2420] hover:bg-[#FAF8F4] cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-[#A67C2E]" />
            Salary Rules
          </button>
          <button
            onClick={handleGenerate}
            disabled={generating || !canGenerate}
            title={
              canGenerate
                ? 'Generate salary for the previous month'
                : `Salary can only be generated for ${formatMonthLabel(generationMonthKey)}`
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            <Calculator className="w-4 h-4" />
            {generating ? 'Calculating...' : 'Generate Salaries'}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <div className="p-3 rounded-lg bg-[#F3F8F5] border border-[#CFE3D8] text-xs text-[#0F4C3A]">
          Salaries are generated in the month after the work month. Currently
          you can generate <strong>{formatMonthLabel(generationMonthKey)}</strong>{' '}
          salary only. Older or future months are view-only.
        </div>

        <Card>
          <CardHeader
            title={`Salary Register — ${formatMonthLabel(monthKey)}`}
            subtitle="Review attendance summary, adjust deductions/bonuses if needed, and pay in cash"
          />
          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading salaries...</div>
          ) : salaries.length === 0 ? (
            <EmptyState
              title="No salary records generated for this month"
              description='Configure salary rules if needed, then click "Generate Salaries" to calculate teacher payouts from attendance.'
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Teacher</th>
                    <th className="text-left px-4 py-3">Attendance</th>
                    <th className="text-right px-4 py-3">Base</th>
                    <th className="text-right px-4 py-3">Deduction</th>
                    <th className="text-right px-4 py-3">Bonus</th>
                    <th className="text-right px-4 py-3">Net Payable</th>
                    <th className="text-right px-4 py-3">Paid</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {salaries.map((s) => (
                    <tr key={s._id} className="hover:bg-[#FAF8F4]">
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {s.userId?.firstName} {s.userId?.lastName}
                        </div>
                        <div className="text-xs text-[#7A8681]">
                          {s.teacherId?.teacherCode} · {s.teacherId?.designation}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B] tabular-nums">
                        <div>
                          Present: {s.attendanceSummary?.presentDays ?? 0}d ·
                          Absent: {s.attendanceSummary?.absentDays ?? 0}d
                        </div>
                        <div className="text-[#7A8681]">
                          Inside:{' '}
                          {formatMinutes(
                            s.attendanceSummary?.totalInsideMinutes,
                          )}{' '}
                          · Late: {s.attendanceSummary?.lateCount ?? 0}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(s.baseSalary)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#9A2B20]">
                        -{formatCurrency(s.deductionAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#0F5132]">
                        +{formatCurrency(s.bonusOrAdjustment)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatCurrency(s.netSalary)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#0F5132]">
                        {formatCurrency(s.amountPaid)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {s.status !== 'paid' && (
                          <>
                            <button
                              onClick={() => {
                                setAdjustTarget(s);
                                setAdjustForm({
                                  deductionAmount: s.deductionAmount,
                                  bonusOrAdjustment: s.bonusOrAdjustment,
                                  adjustmentReason: s.adjustmentReason || '',
                                });
                              }}
                              className="text-xs font-medium text-[#53615B] hover:underline cursor-pointer"
                            >
                              Adjust
                            </button>
                            <button
                              onClick={() => {
                                setPayTarget(s);
                                setPayForm({
                                  amountPaid: s.remainingBalance,
                                  paymentDate: currentDateKey(),
                                  voucherNumber: '',
                                  notes: '',
                                });
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              Pay Cash
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Cash Salary Payout History" />
          {payments.length === 0 ? (
            <p className="p-5 text-sm text-[#7A8681]">
              No salary cash payouts recorded for {formatMonthLabel(monthKey)}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Voucher #</th>
                    <th className="text-left px-4 py-3">Teacher</th>
                    <th className="text-left px-4 py-3">Payment Date</th>
                    <th className="text-right px-4 py-3">Amount Paid</th>
                    <th className="text-left px-4 py-3">Paid By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td className="px-4 py-3 font-semibold text-[#0F4C3A] tabular-nums text-xs">
                        {p.voucherNumber}
                      </td>
                      <td className="px-4 py-3">
                        {p.teacherId?.userId?.firstName}{' '}
                        {p.teacherId?.userId?.lastName} (
                        {p.teacherId?.teacherCode})
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {formatDate(p.paymentDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#0F5132] tabular-nums">
                        {formatCurrency(p.amountPaid)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {p.paidByName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Configurable Salary Rules Modal */}
      <Modal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title="Configure Salary Deduction Rules"
      >
        {salaryRules && (
          <form onSubmit={handleSaveRules} className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Working Days / Month
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={salaryRules.defaultWorkingDaysPerMonth ?? 26}
                  onChange={(e) =>
                    setSalaryRules({
                      ...salaryRules,
                      defaultWorkingDaysPerMonth: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Expected Daily Hours
                </label>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={salaryRules.dailyExpectedHours ?? 6}
                  onChange={(e) =>
                    setSalaryRules({
                      ...salaryRules,
                      dailyExpectedHours: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#FAF8F4] border border-[#EAE3D5] space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#53615B] mb-1">
                    Half Day Hours Threshold
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={salaryRules.halfDayHoursThreshold ?? 5}
                    onChange={(e) =>
                      setSalaryRules({
                        ...salaryRules,
                        halfDayHoursThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53615B] mb-1">
                    Late Grace (minutes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={salaryRules.lateGraceMinutes ?? 15}
                    onChange={(e) =>
                      setSalaryRules({
                        ...salaryRules,
                        lateGraceMinutes: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#7A8681]">
                A teacher who works more than zero but fewer than the threshold
                hours in a day receives the per-teacher half-day deduction. Absence
                and late deductions are set on each teacher and always apply.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="px-4 py-2 border border-[#DFD7C6] rounded-lg text-[#53615B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold"
              >
                Save Salary Rules
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Adjust Salary Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Review & Adjust Salary"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4 text-sm">
          <div className="bg-[#FAF8F4] p-3 rounded-lg border border-[#EAE3D5]">
            <p className="font-semibold">
              {adjustTarget?.userId?.firstName} {adjustTarget?.userId?.lastName}
            </p>
            <p className="text-xs text-[#53615B]">
              Base Salary: {formatCurrency(adjustTarget?.baseSalary)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Deduction Amount (Rs.)
              </label>
              <input
                type="number"
                min={0}
                value={adjustForm.deductionAmount}
                onChange={(e) =>
                  setAdjustForm({
                    ...adjustForm,
                    deductionAmount: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Bonus / Allowance (Rs.)
              </label>
              <input
                type="number"
                value={adjustForm.bonusOrAdjustment}
                onChange={(e) =>
                  setAdjustForm({
                    ...adjustForm,
                    bonusOrAdjustment: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Adjustment Reason
            </label>
            <input
              value={adjustForm.adjustmentReason}
              onChange={(e) =>
                setAdjustForm({
                  ...adjustForm,
                  adjustmentReason: e.target.value,
                })
              }
              placeholder="e.g. Waived 1 leave day / Extra Hifz revision class"
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="px-4 py-2 border border-[#DFD7C6] rounded-lg text-[#53615B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold"
            >
              Save Adjustment
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Cash Salary Payout Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Record Cash Salary Payment"
      >
        <form onSubmit={handlePaySubmit} className="space-y-4 text-sm">
          <div className="bg-[#FAF8F4] p-3 rounded-lg border border-[#EAE3D5]">
            <p className="font-semibold">
              {payTarget?.userId?.firstName} {payTarget?.userId?.lastName}
            </p>
            <p className="text-xs text-[#53615B]">
              Remaining Payable:{' '}
              <strong>{formatCurrency(payTarget?.remainingBalance)}</strong>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Cash Paid (Rs.) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={payForm.amountPaid}
                onChange={(e) =>
                  setPayForm({ ...payForm, amountPaid: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={payForm.paymentDate}
                onChange={(e) =>
                  setPayForm({ ...payForm, paymentDate: e.target.value })
                }
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Voucher Number (optional)
            </label>
            <input
              value={payForm.voucherNumber}
              onChange={(e) =>
                setPayForm({ ...payForm, voucherNumber: e.target.value })
              }
              placeholder="Auto-generated if blank"
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Notes
            </label>
            <input
              value={payForm.notes}
              onChange={(e) =>
                setPayForm({ ...payForm, notes: e.target.value })
              }
              placeholder="Optional cash voucher notes"
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              className="px-4 py-2 border border-[#DFD7C6] rounded-lg text-[#53615B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold"
            >
              Confirm Cash Payment & Email Teacher
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
