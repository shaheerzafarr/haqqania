'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  StatusBadge,
} from '@/components/Ui';
import { apiRequest, formatCurrency, formatDate } from '@/lib/api';

type Designation = { _id: string; name: string };

const toAmount = (value: string): number => Math.max(0, Number(value) || 0);
const normalizeAmountInput = (value: string): string =>
  value === '' ? '0' : value;

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const [designations, setDesignations] = useState<Designation[]>([]);
  const [designationModalOpen, setDesignationModalOpen] = useState(false);
  const [newDesignation, setNewDesignation] = useState('');
  const [designationError, setDesignationError] = useState('');
  const [savingDesignation, setSavingDesignation] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    designation: '',
    qualification: '',
    monthlySalary: '20000',
    absenceDeductionAmount: '0',
    lateDeductionAmount: '0',
    halfDayDeductionAmount: '0',
    biometricRequired: true,
    notes: '',
  });

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ teachers: any[] }>(
        `/teachers?search=${encodeURIComponent(search)}`,
      );
      setTeachers(res.teachers || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load teachers.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  const loadDesignations = useCallback(async () => {
    try {
      const res = await apiRequest<Designation[]>('/designations');
      setDesignations(res || []);
    } catch (err: any) {
      setDesignationError(err?.message || 'Failed to load designations.');
    }
  }, []);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  useEffect(() => {
    loadDesignations();
  }, [loadDesignations]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      designation: designations[0]?.name || '',
      qualification: '',
      monthlySalary: '20000',
      absenceDeductionAmount: '0',
      lateDeductionAmount: '0',
      halfDayDeductionAmount: '0',
      biometricRequired: true,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: any) => {
    setEditing(t);
    setForm({
      firstName: t.userId?.firstName || '',
      lastName: t.userId?.lastName || '',
      email: t.userId?.email || '',
      phone: t.userId?.phone || '',
      designation: t.designation || '',
      qualification: t.qualification || '',
      monthlySalary: String(t.monthlySalary ?? 0),
      absenceDeductionAmount: String(t.absenceDeductionAmount ?? 0),
      lateDeductionAmount: String(t.lateDeductionAmount ?? 0),
      halfDayDeductionAmount: String(t.halfDayDeductionAmount ?? 0),
      biometricRequired: t.userId?.biometricRequired !== false,
      notes: t.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        designation: form.designation,
        qualification: form.qualification,
        monthlySalary: toAmount(form.monthlySalary),
        absenceDeductionAmount: toAmount(form.absenceDeductionAmount),
        lateDeductionAmount: toAmount(form.lateDeductionAmount),
        halfDayDeductionAmount: toAmount(form.halfDayDeductionAmount),
        biometricRequired: form.biometricRequired,
        notes: form.notes,
      };

      if (editing) {
        await apiRequest(`/teachers/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setSuccess('Teacher profile updated.');
      } else {
        await apiRequest('/teachers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccess(
          'Teacher account created. The sign-in details have been emailed.',
        );
      }
      setModalOpen(false);
      await loadTeachers();
    } catch (err: any) {
      setError(err?.message || 'Failed to save teacher.');
    } finally {
      setSaving(false);
    }
  };

  const addDesignation = async () => {
    const name = newDesignation.trim();
    if (!name) return;
    setSavingDesignation(true);
    setDesignationError('');
    try {
      const created = await apiRequest<Designation>('/designations', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      setDesignations((prev) =>
        [...prev.filter((d) => d._id !== created._id), created].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
      setForm((prev) => ({ ...prev, designation: created.name }));
      setNewDesignation('');
    } catch (err: any) {
      setDesignationError(err?.message || 'Failed to add designation.');
    } finally {
      setSavingDesignation(false);
    }
  };

  const removeDesignation = async (designation: Designation) => {
    setDesignationError('');
    try {
      await apiRequest(`/designations/${designation._id}`, { method: 'DELETE' });
      setDesignations((prev) => prev.filter((d) => d._id !== designation._id));
      setForm((prev) =>
        prev.designation === designation.name
          ? { ...prev, designation: '' }
          : prev,
      );
    } catch (err: any) {
      setDesignationError(err?.message || 'Failed to delete designation.');
    }
  };

  const toggleStatus = async (id: string) => {
    try {
      await apiRequest(`/teachers/${id}/toggle-status`, { method: 'PATCH' });
      await loadTeachers();
    } catch (err: any) {
      setError(err?.message || 'Failed to update status.');
    }
  };

  return (
    <AppShell
      title="Teachers"
      subtitle="Manage faculty accounts, designation-based roles, and per-teacher salary deductions"
      actions={
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Teacher
        </button>
      }
    >
      <div className="space-y-4">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader
            title={`Faculty Directory (${teachers.length})`}
            right={
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#7A8681] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, code, email..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                />
              </div>
            }
          />

          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading teachers...</div>
          ) : teachers.length === 0 ? (
            <EmptyState
              title="No teachers added yet"
              description="Add your madrasa teachers so they can mark GPS attendance and receive monthly salary records."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Code</th>
                    <th className="text-left px-4 py-3 font-semibold">Teacher</th>
                    <th className="text-left px-4 py-3 font-semibold">Designation</th>
                    <th className="text-right px-4 py-3 font-semibold">Absent</th>
                    <th className="text-right px-4 py-3 font-semibold">Late</th>
                    <th className="text-right px-4 py-3 font-semibold">Half Day</th>
                    <th className="text-right px-4 py-3 font-semibold">Monthly Salary</th>
                    <th className="text-left px-4 py-3 font-semibold">Joined</th>
                    <th className="text-left px-4 py-3 font-semibold">Status</th>
                    <th className="text-right px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {teachers.map((t) => (
                    <tr key={t._id} className="hover:bg-[#FAF8F4]">
                      <td className="px-4 py-3 font-semibold tabular-nums text-[#0F4C3A]">
                        {t.teacherCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#1A2420]">
                          {t.userId?.firstName} {t.userId?.lastName}
                        </div>
                        <div className="text-xs text-[#7A8681]">
                          {t.userId?.email} · {t.userId?.phone || 'No phone'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#53615B]">{t.designation}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#53615B]">
                        {formatCurrency(t.absenceDeductionAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#53615B]">
                        {formatCurrency(t.lateDeductionAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#53615B]">
                        {formatCurrency(t.halfDayDeductionAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatCurrency(t.monthlySalary)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {formatDate(t.joiningDate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={t.status} />
                        {t.userId?.biometricRequired === false && (
                          <div className="mt-1 text-[11px] text-[#7A8681]">
                            Location only
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          onClick={() => openEdit(t)}
                          className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => toggleStatus(t._id)}
                          className="text-xs font-medium text-[#53615B] hover:underline cursor-pointer"
                        >
                          {t.status === 'active' ? 'Deactivate' : 'Activate'}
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
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Update Teacher' : 'Add New Teacher'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                First Name *
              </label>
              <input
                required
                value={form.firstName}
                onChange={(e) =>
                  setForm({ ...form, firstName: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Last Name *
              </label>
              <input
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Email *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Phone
              </label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Designation *
              </label>
              <div className="flex gap-2">
                <select
                  required
                  value={form.designation}
                  onChange={(e) =>
                    setForm({ ...form, designation: e.target.value })
                  }
                  className="flex-1 px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg bg-white"
                >
                  <option value="">Select designation</option>
                  {designations.map((d) => (
                    <option key={d._id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                  {form.designation &&
                    !designations.some((d) => d.name === form.designation) && (
                      <option value={form.designation}>{form.designation}</option>
                    )}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setDesignationError('');
                    setDesignationModalOpen(true);
                  }}
                  className="px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg text-[#0F4C3A] font-semibold hover:bg-[#FAF8F4] cursor-pointer"
                >
                  Manage
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Monthly Salary (Rs.) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={form.monthlySalary}
                onChange={(e) =>
                  setForm({ ...form, monthlySalary: e.target.value })
                }
                onFocus={(e) => e.target.select()}
                onBlur={() =>
                  setForm((prev) => ({
                    ...prev,
                    monthlySalary: normalizeAmountInput(prev.monthlySalary),
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Qualification
              </label>
              <input
                value={form.qualification}
                onChange={(e) =>
                  setForm({ ...form, qualification: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#EAE3D5] space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#53615B]">
              Salary deductions (applied automatically)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#53615B] mb-1">
                  Absent Deduction (Rs.)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.absenceDeductionAmount}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      absenceDeductionAmount: e.target.value,
                    })
                  }
                  onFocus={(e) => e.target.select()}
                  onBlur={() =>
                    setForm((prev) => ({
                      ...prev,
                      absenceDeductionAmount: normalizeAmountInput(
                        prev.absenceDeductionAmount,
                      ),
                    }))
                  }
                  className="w-full px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#53615B] mb-1">
                  Late Deduction (Rs.)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.lateDeductionAmount}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lateDeductionAmount: e.target.value,
                    })
                  }
                  onFocus={(e) => e.target.select()}
                  onBlur={() =>
                    setForm((prev) => ({
                      ...prev,
                      lateDeductionAmount: normalizeAmountInput(
                        prev.lateDeductionAmount,
                      ),
                    }))
                  }
                  className="w-full px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#53615B] mb-1">
                  Half Day Deduction (Rs.)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.halfDayDeductionAmount}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      halfDayDeductionAmount: e.target.value,
                    })
                  }
                  onFocus={(e) => e.target.select()}
                  onBlur={() =>
                    setForm((prev) => ({
                      ...prev,
                      halfDayDeductionAmount: normalizeAmountInput(
                        prev.halfDayDeductionAmount,
                      ),
                    }))
                  }
                  className="w-full px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white tabular-nums"
                />
              </div>
            </div>
            <p className="text-[11px] text-[#7A8681]">
              A day with worked hours below the half-day threshold set in Salary
              Settings is counted as a half day.
            </p>
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FAF8F4] border border-[#EAE3D5] cursor-pointer">
            <input
              type="checkbox"
              checked={form.biometricRequired}
              onChange={(e) =>
                setForm({ ...form, biometricRequired: e.target.checked })
              }
              className="mt-0.5"
            />
            <span className="text-sm">
              <span className="font-semibold text-[#1A2420]">Requires biometric</span>
              <span className="block text-xs text-[#53615B]">
                {form.biometricRequired
                  ? 'The teacher registers their face at first sign-in and needs it for every check-in and checkout.'
                  : `Attendance is marked with location only.${
                      editing && editing.userId?.biometricRequired !== false
                        ? ' If this teacher has registered their face, it is deleted when you save.'
                        : ''
                    }`}
              </span>
            </span>
          </label>

          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm border border-[#DFD7C6] rounded-lg text-[#53615B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F4C3A] text-white"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Teacher'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={designationModalOpen}
        onClose={() => setDesignationModalOpen(false)}
        title="Manage Designations"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-sm">
          <div className="flex gap-2">
            <input
              value={newDesignation}
              onChange={(e) => setNewDesignation(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addDesignation();
                }
              }}
              placeholder="e.g. Hifz Teacher"
              className="flex-1 px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
            <button
              type="button"
              onClick={addDesignation}
              disabled={savingDesignation || !newDesignation.trim()}
              className="px-3 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              Add
            </button>
          </div>

          {designationError && (
            <AlertMessage type="error" message={designationError} />
          )}

          <div className="max-h-64 overflow-y-auto divide-y divide-[#EAE3D5] border border-[#EAE3D5] rounded-lg">
            {designations.length === 0 ? (
              <p className="p-3 text-xs text-[#7A8681]">
                No designations yet. Add the first one above.
              </p>
            ) : (
              designations.map((d) => (
                <div
                  key={d._id}
                  className="flex items-center justify-between px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, designation: d.name }));
                      setDesignationModalOpen(false);
                    }}
                    className="text-left font-medium text-[#1A2420] hover:text-[#0F4C3A] cursor-pointer"
                  >
                    {d.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeDesignation(d)}
                    className="text-xs text-[#A33A3A] hover:underline cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setDesignationModalOpen(false)}
              className="px-4 py-2 border border-[#DFD7C6] rounded-lg text-[#53615B]"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
