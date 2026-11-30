'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  Modal,
  StatusBadge,
} from '@/components/Ui';
import { apiRequest, formatCurrency, setCurrencySymbol } from '@/lib/api';

export default function FeeConfigurationPage() {
  const [structures, setStructures] = useState<any[]>([]);
  const [feeRules, setFeeRules] = useState({
    currencySymbol: 'Rs.',
    defaultDueDayOfMonth: 10,
    autoMarkOverdueAfterDueDay: true,
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category: 'books_and_charges',
    type: 'charge',
    defaultAmount: 500,
    applyToMonthlyGeneration: false,
    description: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // False until the saved rules are shown, so defaults cannot be saved over them.
  const [ready, setReady] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [sList, settings] = await Promise.all([
        apiRequest<any[]>('/fees/structures'),
        apiRequest<any>('/school-settings'),
      ]);
      setStructures(sList || []);
      setFeeRules(settings.feeRules);
      setReady(true);
    } catch (err: any) {
      setError(err?.message || 'Failed to load fee configuration.');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveFeeRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const saved = await apiRequest('/school-settings', {
        method: 'PATCH',
        body: JSON.stringify({
          feeRules: {
            ...feeRules,
            defaultDueDayOfMonth: Number(feeRules.defaultDueDayOfMonth),
          },
        }),
      });
      setFeeRules(saved.feeRules);
      setCurrencySymbol(saved.feeRules.currencySymbol);
      setSuccess('Global fee billing rules updated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save fee rules.');
    }
  };

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiRequest('/fees/structures', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          defaultAmount: Number(form.defaultAmount),
        }),
      });
      setModalOpen(false);
      setSuccess('Fee category added.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to add fee category.');
    }
  };

  const toggleActive = async (item: any) => {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/fees/structures/${item._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to update the fee category.');
    }
  };

  return (
    <AppShell
      title="Fee Configuration"
      subtitle="Configure monthly fee categories, concessions, and invoice due dates"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Fee Category
        </button>
      }
    >
      <div className="space-y-6">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader title="General Billing Rules" />
          <form
            onSubmit={saveFeeRules}
            className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end text-sm"
          >
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Currency Symbol
              </label>
              <input
                value={feeRules.currencySymbol}
                onChange={(e) =>
                  setFeeRules({ ...feeRules, currencySymbol: e.target.value })
                }
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Monthly Due Day (1-28)
              </label>
              <input
                type="number"
                min={1}
                max={28}
                value={feeRules.defaultDueDayOfMonth}
                onChange={(e) =>
                  setFeeRules({
                    ...feeRules,
                    defaultDueDayOfMonth: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={feeRules.autoMarkOverdueAfterDueDay}
                  onChange={(e) =>
                    setFeeRules({
                      ...feeRules,
                      autoMarkOverdueAfterDueDay: e.target.checked,
                    })
                  }
                />
                Auto-mark overdue
              </label>
              <button
                type="submit"
                disabled={!ready}
                className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold disabled:opacity-40 cursor-pointer"
              >
                Save Rules
              </button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title="Fee Categories & Concessions" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase border-b border-[#EAE3D5]">
                <tr>
                  <th className="text-left px-4 py-3">Name</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Type</th>
                  <th className="text-right px-4 py-3">Default Amount</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE3D5]">
                {structures.map((s) => (
                  <tr key={s._id}>
                    <td className="px-4 py-3 font-medium">
                      {s.name}
                      <div className="text-xs text-[#7A8681]">
                        {s.description}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs capitalize">
                      {s.category.replaceAll('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize">{s.type}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(s.defaultAmount, feeRules.currencySymbol)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.isActive ? 'active' : 'inactive'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => toggleActive(s)}
                        className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                      >
                        {s.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Fee Category"
      >
        <form onSubmit={createCategory} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Category Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Category Type
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg bg-white"
              >
                <option value="monthly_madrasa_fee">Monthly Madrasa Fee</option>
                <option value="admission_fee">Admission Fee</option>
                <option value="books_and_charges">Books & Charges</option>
                <option value="discount_concession">Discount / Concession</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Charge or Discount
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg bg-white"
              >
                <option value="charge">Charge (+)</option>
                <option value="discount">Discount (-)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Default Amount (Rs.) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={form.defaultAmount}
              onChange={(e) =>
                setForm({ ...form, defaultAmount: Number(e.target.value) })
              }
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Description
            </label>
            <input
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={form.applyToMonthlyGeneration}
              onChange={(e) =>
                setForm({
                  ...form,
                  applyToMonthlyGeneration: e.target.checked,
                })
              }
            />
            Apply automatically during monthly fee generation
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-[#DFD7C6] rounded-lg text-[#53615B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold"
            >
              Create Category
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
