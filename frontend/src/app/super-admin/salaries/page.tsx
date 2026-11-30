'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { AlertMessage, Card, CardHeader } from '@/components/Ui';
import { apiRequest } from '@/lib/api';

export default function SalaryConfigurationPage() {
  const [rules, setRules] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    apiRequest<any>('/school-settings')
      .then((res) => setRules(res.salaryRules || {}))
      .catch((err: any) =>
        setError(err?.message || 'Failed to load salary rules.'),
      );
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const saved = await apiRequest('/school-settings/salary-rules', {
        method: 'PATCH',
        body: JSON.stringify({
          defaultWorkingDaysPerMonth: Number(rules.defaultWorkingDaysPerMonth),
          dailyExpectedHours: Number(rules.dailyExpectedHours),
          halfDayHoursThreshold: Number(rules.halfDayHoursThreshold || 5),
          lateGraceMinutes: Number(rules.lateGraceMinutes ?? 15),
          allowAdminSalaryOverride: Boolean(rules.allowAdminSalaryOverride),
        }),
      });
      setRules(saved.salaryRules);
      setSuccess('Global teacher salary rules updated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save salary rules.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Salary Configuration"
      subtitle="Default attendance-based salary calculation and Admin override permissions"
    >
      <div className="max-w-2xl space-y-4">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader title="Global Teacher Salary Settings" />
          {!rules ? (
            <div className="p-6 text-sm text-[#53615B]">Loading...</div>
          ) : (
            <form onSubmit={handleSave} className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#53615B] mb-1">
                    Working Days / Month
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={rules.defaultWorkingDaysPerMonth}
                    onChange={(e) =>
                      setRules({
                        ...rules,
                        defaultWorkingDaysPerMonth: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53615B] mb-1">
                    Expected Duty Hours / Day
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={rules.dailyExpectedHours}
                    onChange={(e) =>
                      setRules({
                        ...rules,
                        dailyExpectedHours: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#EAE3D5] space-y-2.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#53615B] mb-1">
                      Half Day Hours Threshold
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={rules.halfDayHoursThreshold ?? 5}
                      onChange={(e) =>
                        setRules({
                          ...rules,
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
                      value={rules.lateGraceMinutes ?? 15}
                      onChange={(e) =>
                        setRules({
                          ...rules,
                          lateGraceMinutes: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#7A8681]">
                  A day with worked hours above zero but below the threshold is
                  a half day. Absence, late, and half-day amounts are set on each
                  teacher and apply automatically.
                </p>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(rules.allowAdminSalaryOverride)}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      allowAdminSalaryOverride: e.target.checked,
                    })
                  }
                />
                Allow Admins to review & override salary deductions/bonuses
                before cash payout
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Salary Settings'}
                </button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
