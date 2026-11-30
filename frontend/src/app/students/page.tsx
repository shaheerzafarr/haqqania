'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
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

type ClassItem = { _id: string; name: string; code: string };

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    classId: '',
    className: '',
    studentName: '',
    guardianName: '',
    guardianPhone: '',
    guardianEmail: '',
    admissionDate: new Date().toISOString().slice(0, 10),
    monthlyFee: 2000,
    defaultDiscount: 0,
    notes: '',
  });

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassCode, setNewClassCode] = useState('');
  const [classError, setClassError] = useState('');
  const [savingClass, setSavingClass] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (statusFilter) qs.set('status', statusFilter);
      const res = await apiRequest<{ students: any[] }>(
        `/students?${qs.toString()}`,
      );
      setStudents(res.students || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const loadClasses = useCallback(async () => {
    try {
      const res = await apiRequest<ClassItem[]>('/classes');
      setClasses(res || []);
    } catch (err: any) {
      setClassError(err?.message || 'Failed to load classes.');
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      classId: classes[0]?._id || '',
      className: classes[0]?.name || '',
      studentName: '',
      guardianName: '',
      guardianPhone: '',
      guardianEmail: '',
      admissionDate: new Date().toISOString().slice(0, 10),
      monthlyFee: 2000,
      defaultDiscount: 0,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (s: any) => {
    setEditing(s);
    setForm({
      classId: s.classId?._id || s.classId || '',
      className: s.className || s.classId?.name || '',
      studentName: s.studentName || '',
      guardianName: s.guardianName || '',
      guardianPhone: s.guardianPhone || '',
      guardianEmail: s.guardianEmail || '',
      admissionDate: s.admissionDate
        ? new Date(s.admissionDate).toISOString().slice(0, 10)
        : '',
      monthlyFee: s.monthlyFee || 0,
      defaultDiscount: s.defaultDiscount || 0,
      notes: s.notes || '',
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
        studentName: form.studentName,
        guardianName: form.guardianName,
        guardianPhone: form.guardianPhone,
        // When editing, an emptied field must be sent or the old value stays.
        guardianEmail: editing
          ? form.guardianEmail.trim()
          : form.guardianEmail || undefined,
        admissionDate: form.admissionDate || undefined,
        monthlyFee: Number(form.monthlyFee),
        defaultDiscount: Number(form.defaultDiscount),
        notes: editing ? form.notes : form.notes || undefined,
      };

      if (editing) {
        await apiRequest(`/students/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setSuccess('Student details updated.');
      } else {
        const created = await apiRequest<any>('/students', {
          method: 'POST',
          body: JSON.stringify({ ...payload, classId: form.classId }),
        });
        setSuccess(`Student added successfully with ID ${created.studentId}.`);
      }
      setModalOpen(false);
      await loadStudents();
    } catch (err: any) {
      setError(err?.message || 'Failed to save student.');
    } finally {
      setSaving(false);
    }
  };

  const addClass = async () => {
    const name = newClassName.trim();
    const code = newClassCode.trim().toUpperCase();
    if (!name || !code) return;
    setSavingClass(true);
    setClassError('');
    try {
      const created = await apiRequest<ClassItem>('/classes', {
        method: 'POST',
        body: JSON.stringify({ name, code }),
      });
      setClasses((prev) =>
        [...prev.filter((c) => c._id !== created._id), created].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
      setForm((prev) => ({ ...prev, classId: created._id, className: created.name }));
      setNewClassName('');
      setNewClassCode('');
    } catch (err: any) {
      setClassError(err?.message || 'Failed to add class.');
    } finally {
      setSavingClass(false);
    }
  };

  const removeClass = async (item: ClassItem) => {
    setClassError('');
    try {
      await apiRequest(`/classes/${item._id}`, { method: 'DELETE' });
      setClasses((prev) => prev.filter((c) => c._id !== item._id));
      setForm((prev) =>
        prev.classId === item._id
          ? { ...prev, classId: '', className: '' }
          : prev,
      );
    } catch (err: any) {
      setClassError(err?.message || 'Failed to delete class.');
    }
  };

  const toggleStatus = async (id: string) => {
    try {
      await apiRequest(`/students/${id}/toggle-status`, { method: 'PATCH' });
      await loadStudents();
    } catch (err: any) {
      setError(err?.message || 'Failed to update status.');
    }
  };

  return (
    <AppShell
      title="Students"
      subtitle="Manage class-based student enrollments, guardian contacts, and monthly fees"
      actions={
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Student
        </button>
      }
    >
      <div className="space-y-4">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader
            title={`Student Registry (${students.length})`}
            right={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg bg-white"
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[#7A8681] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ID, class, student, guardian..."
                    className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#DFD7C6] rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
              </div>
            }
          />

          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading students...</div>
          ) : students.length === 0 ? (
            <EmptyState
              title="No students found"
              description="Create a class, then enroll your first student with guardian and fee details."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase tracking-wider border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Student ID</th>
                    <th className="text-left px-4 py-3 font-semibold">Class</th>
                    <th className="text-left px-4 py-3 font-semibold">Student & Guardian</th>
                    <th className="text-left px-4 py-3 font-semibold">Contact</th>
                    <th className="text-right px-4 py-3 font-semibold">Monthly Fee</th>
                    <th className="text-left px-4 py-3 font-semibold">Admitted</th>
                    <th className="text-left px-4 py-3 font-semibold">Status</th>
                    <th className="text-right px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {students.map((s) => (
                    <tr key={s._id} className="hover:bg-[#FAF8F4]">
                      <td className="px-4 py-3 font-semibold text-[#0F4C3A] tabular-nums">
                        {s.studentId}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        <div className="font-medium text-[#1A2420]">
                          {s.className || s.classId?.name || '—'}
                        </div>
                        <div className="text-[#7A8681]">
                          {s.classCode || s.classId?.code || ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/students/${s._id}`}
                          className="font-medium text-[#1A2420] hover:text-[#0F4C3A] hover:underline"
                        >
                          {s.studentName}
                        </Link>
                        <div className="text-xs text-[#7A8681]">
                          Guardian: {s.guardianName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        <div>{s.guardianPhone}</div>
                        <div className="text-[#7A8681]">
                          {s.guardianEmail || 'No email'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span className="font-semibold">
                          {formatCurrency(s.monthlyFee)}
                        </span>
                        {s.defaultDiscount > 0 && (
                          <div className="text-[11px] text-[#0F5132]">
                            Disc: -{formatCurrency(s.defaultDiscount)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {formatDate(s.admissionDate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <Link
                          href={`/students/${s._id}`}
                          className="text-xs font-semibold text-[#A67C2E] hover:underline"
                        >
                          Ledger
                        </Link>
                        <button
                          onClick={() => openEdit(s)}
                          className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => toggleStatus(s._id)}
                          className="text-xs font-medium text-[#53615B] hover:underline cursor-pointer"
                        >
                          {s.status === 'active' ? 'Deactivate' : 'Activate'}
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
        title={editing ? 'Update Student' : 'Add New Student'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Class *
              </label>
              <div className="flex gap-2">
                <select
                  required
                  disabled={Boolean(editing)}
                  value={form.classId}
                  onChange={(e) => {
                    const selected = classes.find((c) => c._id === e.target.value);
                    setForm({
                      ...form,
                      classId: e.target.value,
                      className: selected?.name || '',
                    });
                  }}
                  className="flex-1 px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg bg-white disabled:bg-[#F3F1EA]"
                >
                  <option value="">Select class</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                  {form.classId &&
                    !classes.some((c) => c._id === form.classId) && (
                      <option value={form.classId}>
                        {form.className || 'Existing class'}
                      </option>
                    )}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setClassError('');
                    setClassModalOpen(true);
                  }}
                  className="px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg text-[#0F4C3A] font-semibold hover:bg-[#FAF8F4] cursor-pointer"
                >
                  Manage
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Student Name *
              </label>
              <input
                required
                value={form.studentName}
                onChange={(e) =>
                  setForm({ ...form, studentName: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Guardian Name *
              </label>
              <input
                required
                value={form.guardianName}
                onChange={(e) =>
                  setForm({ ...form, guardianName: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Guardian Phone *
              </label>
              <input
                required
                value={form.guardianPhone}
                onChange={(e) =>
                  setForm({ ...form, guardianPhone: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Guardian Email (for fee receipts)
              </label>
              <input
                type="email"
                value={form.guardianEmail}
                onChange={(e) =>
                  setForm({ ...form, guardianEmail: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Admission Date
              </label>
              <input
                type="date"
                value={form.admissionDate}
                onChange={(e) =>
                  setForm({ ...form, admissionDate: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Monthly Fee (Rs.) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={form.monthlyFee}
                onChange={(e) =>
                  setForm({ ...form, monthlyFee: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Monthly Discount / Concession (Rs.)
              </label>
              <input
                type="number"
                min={0}
                value={form.defaultDiscount}
                onChange={(e) =>
                  setForm({ ...form, defaultDiscount: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-[#DFD7C6] rounded-lg tabular-nums"
              />
            </div>
          </div>

          {!editing && (
            <div className="p-3 rounded-lg bg-[#F3F8F5] border border-[#CFE3D8] text-xs text-[#0F4C3A]">
              Student ID is generated automatically as{" "}
              <strong>HQ-CLASS-001</strong> and restarts from 001 for each class.
            </div>
          )}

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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={classModalOpen}
        onClose={() => setClassModalOpen(false)}
        title="Manage Classes"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-[1fr_100px_auto] gap-2">
            <input
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="e.g. Hifz 1"
              className="px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
            <input
              value={newClassCode}
              onChange={(e) => setNewClassCode(e.target.value.toUpperCase())}
              placeholder="H1"
              maxLength={10}
              className="px-3 py-2 border border-[#DFD7C6] rounded-lg uppercase"
            />
            <button
              type="button"
              onClick={addClass}
              disabled={savingClass || !newClassName.trim() || !newClassCode.trim()}
              className="px-3 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              Add
            </button>
          </div>

          {classError && <AlertMessage type="error" message={classError} />}

          <div className="max-h-64 overflow-y-auto divide-y divide-[#EAE3D5] border border-[#EAE3D5] rounded-lg">
            {classes.length === 0 ? (
              <p className="p-3 text-xs text-[#7A8681]">
                No classes yet. Add the first class above.
              </p>
            ) : (
              classes.map((c) => (
                <div key={c._id} className="flex items-center justify-between px-3 py-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({
                        ...prev,
                        classId: c._id,
                        className: c.name,
                      }));
                      setClassModalOpen(false);
                    }}
                    className="text-left cursor-pointer"
                  >
                    <span className="font-medium text-[#1A2420] hover:text-[#0F4C3A]">
                      {c.name}
                    </span>
                    <span className="ml-2 text-xs text-[#A67C2E]">{c.code}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeClass(c)}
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
              onClick={() => setClassModalOpen(false)}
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
