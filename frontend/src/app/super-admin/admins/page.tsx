'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  StatusBadge,
} from '@/components/Ui';
import { apiRequest, formatDate } from '@/lib/api';

export default function AdminManagementPage() {
  const [admins, setAdmins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  });

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ users: any[] }>('/admins');
      setAdmins(res.users || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load admin accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (editing) {
        await apiRequest(`/admins/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            firstName: form.firstName,
            lastName: form.lastName,
            email: form.email,
            phone: form.phone,
          }),
        });
        setSuccess('Admin account updated.');
      } else {
        await apiRequest('/admins', {
          method: 'POST',
          body: JSON.stringify({
            firstName: form.firstName,
            lastName: form.lastName,
            email: form.email,
            phone: form.phone,
          }),
        });
        setSuccess('Admin account created. Credentials have been emailed.');
      }
      setModalOpen(false);
      await loadAdmins();
    } catch (err: any) {
      setError(err?.message || 'Failed to save admin.');
    }
  };

  const toggleStatus = async (id: string) => {
    try {
      await apiRequest(`/admins/${id}/toggle-status`, { method: 'PATCH' });
      await loadAdmins();
    } catch (err: any) {
      setError(err?.message || 'Failed to update status.');
    }
  };

  return (
    <AppShell
      title="Admin Management"
      subtitle="Create and manage madrasa Administrator accounts (Super Admin only)"
      actions={
        <button
          onClick={() => {
            setEditing(null);
            setForm({
              firstName: '',
              lastName: '',
              email: '',
              phone: '',
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Admin
        </button>
      }
    >
      <div className="space-y-4">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader title={`Madrasa Administrators (${admins.length})`} />
          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading admins...</div>
          ) : admins.length === 0 ? (
            <EmptyState
              title="No Admin accounts yet"
              description="Create an Admin account to delegate daily fee, student, and salary operations."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Name</th>
                    <th className="text-left px-4 py-3">Email</th>
                    <th className="text-left px-4 py-3">Phone</th>
                    <th className="text-left px-4 py-3">Created</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {admins.map((a) => (
                    <tr key={a._id}>
                      <td className="px-4 py-3 font-medium">
                        {a.firstName} {a.lastName}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {a.email}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {a.phone || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#53615B]">
                        {formatDate(a.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          onClick={() => {
                            setEditing(a);
                            setForm({
                              firstName: a.firstName,
                              lastName: a.lastName,
                              email: a.email,
                              phone: a.phone || '',
                            });
                            setModalOpen(true);
                          }}
                          className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => toggleStatus(a._id)}
                          className="text-xs font-medium text-[#53615B] hover:underline cursor-pointer"
                        >
                          {a.status === 'active' ? 'Deactivate' : 'Activate'}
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
        title={editing ? 'Update Admin Account' : 'Create Admin Account'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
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
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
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
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
              />
            </div>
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
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Phone
            </label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          {!editing && (
            <div className="p-3 rounded-lg bg-[#F3F8F5] border border-[#CFE3D8] text-xs text-[#0F4C3A]">
              The default password <strong>Haqqania123</strong> is assigned
              automatically and emailed to the new admin.
            </div>
          )}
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
              {editing ? 'Save Changes' : 'Create Admin'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
