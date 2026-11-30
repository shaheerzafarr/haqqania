'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { AlertMessage, Card, CardHeader, StatusBadge } from '@/components/Ui';
import {
  apiRequest,
  currentMonthKey,
  formatCurrency,
  formatMonthLabel,
} from '@/lib/api';

export default function ReportsPage() {
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [tab, setTab] = useState<'attendance' | 'fees' | 'salaries'>(
    'attendance',
  );
  const [attReport, setAttReport] = useState<any>(null);
  const [feeReport, setFeeReport] = useState<any>(null);
  const [salReport, setSalReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const [a, f, s] = await Promise.all([
        apiRequest(`/reports/attendance?monthKey=${monthKey}`),
        apiRequest(`/reports/fees?monthKey=${monthKey}`),
        apiRequest(`/reports/salaries?monthKey=${monthKey}`),
      ]);
      setAttReport(a);
      setFeeReport(f);
      setSalReport(s);
    } catch (err: any) {
      setError(err?.message || 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const exportCsv = () => {
    let headers: string[] = [];
    let rows: string[][] = [];

    if (tab === 'attendance') {
      headers = [
        'Teacher Code',
        'Name',
        'Designation',
        'Present Days',
        'Absent Days',
        'Late Days',
        'Total Hours',
      ];
      rows = (attReport?.rows || []).map((r: any) => [
        r.teacherCode,
        r.name,
        r.designation,
        String(r.presentDays),
        String(r.absentDays),
        String(r.lateDays),
        String(r.totalHours),
      ]);
    } else if (tab === 'fees') {
      headers = [
        'Invoice #',
        'Student ID',
        'Student Name',
        'Month Net',
        'Paid',
        'Remaining',
        'Status',
      ];
      rows = (feeReport?.invoices || []).map((i: any) => [
        i.invoiceNumber,
        i.studentId?.studentId || '',
        i.studentId?.studentName || '',
        String(i.currentNetAmount),
        String(i.amountPaid),
        String(i.remainingBalance),
        i.status,
      ]);
    } else {
      headers = [
        'Teacher Code',
        'Teacher Name',
        'Base Salary',
        'Deductions',
        'Bonus',
        'Net Salary',
        'Paid',
        'Status',
      ];
      rows = (salReport?.salaries || []).map((s: any) => [
        s.teacherId?.teacherCode || '',
        `${s.userId?.firstName || ''} ${s.userId?.lastName || ''}`.trim(),
        String(s.baseSalary),
        String(s.deductionAmount),
        String(s.bonusOrAdjustment),
        String(s.netSalary),
        String(s.amountPaid),
        s.status,
      ]);
    }

    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `haqqania-${tab}-report-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Reports"
      subtitle={`Monthly operational ledgers for ${formatMonthLabel(monthKey)}`}
      actions={
        <div className="no-print flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
          />
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-[#DFD7C6] bg-white rounded-lg text-[#1A2420] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F4C3A] text-white cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {error && <AlertMessage type="error" message={error} />}

        <div className="no-print inline-flex rounded-lg border border-[#DFD7C6] p-1 bg-white">
          {(
            [
              { key: 'attendance', label: 'Teacher Attendance' },
              { key: 'fees', label: 'Student Fee Collection' },
              { key: 'salaries', label: 'Teacher Salaries' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium cursor-pointer ${
                tab === t.key
                  ? 'bg-[#0F4C3A] text-white'
                  : 'text-[#53615B] hover:text-[#1A2420]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Card>
          <CardHeader
            title={`${tab === 'attendance' ? 'Teacher Attendance' : tab === 'fees' ? 'Fee Collection' : 'Teacher Salary'} Report — ${formatMonthLabel(monthKey)}`}
          />

          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Generating report...</div>
          ) : tab === 'attendance' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Code</th>
                    <th className="text-left px-4 py-3">Teacher</th>
                    <th className="text-right px-4 py-3">Present Days</th>
                    <th className="text-right px-4 py-3">Absent Days</th>
                    <th className="text-right px-4 py-3">Late Days</th>
                    <th className="text-right px-4 py-3">Total Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {(attReport?.rows || []).map((r: any) => (
                    <tr key={r.teacherId}>
                      <td className="px-4 py-3 font-semibold text-[#0F4C3A] tabular-nums">
                        {r.teacherCode}
                      </td>
                      <td className="px-4 py-3">{r.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {r.presentDays}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {r.absentDays}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {r.lateDays}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {r.totalHours} hrs
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === 'fees' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Invoice #</th>
                    <th className="text-left px-4 py-3">Student</th>
                    <th className="text-right px-4 py-3">Billed</th>
                    <th className="text-right px-4 py-3">Collected</th>
                    <th className="text-right px-4 py-3">Remaining</th>
                    <th className="text-left px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {(feeReport?.invoices || []).map((i: any) => (
                    <tr key={i._id}>
                      <td className="px-4 py-3 tabular-nums text-xs">
                        {i.invoiceNumber}
                      </td>
                      <td className="px-4 py-3">
                        {i.studentId?.studentName} ({i.studentId?.studentId})
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(i.currentNetAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#0F5132]">
                        {formatCurrency(i.amountPaid)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">
                        {formatCurrency(i.remainingBalance)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={i.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Teacher</th>
                    <th className="text-right px-4 py-3">Base</th>
                    <th className="text-right px-4 py-3">Deduction</th>
                    <th className="text-right px-4 py-3">Bonus</th>
                    <th className="text-right px-4 py-3">Net</th>
                    <th className="text-right px-4 py-3">Paid</th>
                    <th className="text-left px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {(salReport?.salaries || []).map((s: any) => (
                    <tr key={s._id}>
                      <td className="px-4 py-3">
                        {s.userId?.firstName} {s.userId?.lastName} (
                        {s.teacherId?.teacherCode})
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(s.baseSalary)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(s.deductionAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(s.bonusOrAdjustment)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">
                        {formatCurrency(s.netSalary)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#0F5132]">
                        {formatCurrency(s.amountPaid)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.status} />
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
