'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Megaphone, Plus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  AlertMessage,
  Card,
  CardHeader,
  EmptyState,
  Modal,
} from '@/components/Ui';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, formatDate } from '@/lib/api';

const CATEGORIES = [
  { value: 'holiday', label: 'Holiday' },
  { value: 'quran_completion', label: 'Quran Completion Ceremony' },
  { value: 'parent_meeting', label: 'Parent Meeting' },
  { value: 'madrasa_event', label: 'Important Madrasa Event' },
  { value: 'schedule_change', label: 'Schedule Change' },
];

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const canCreate =
    user?.role?.name === 'super-admin' || user?.role?.name === 'admin';

  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    title: '',
    category: 'madrasa_event',
    audience: 'all',
    eventDate: '',
    message: '',
    sendEmail: true,
  });

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ announcements: any[] }>('/announcements');
      setAnnouncements(res.announcements || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const created = await apiRequest<any>('/announcements', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          eventDate: form.eventDate || undefined,
        }),
      });
      setModalOpen(false);
      setForm({
        title: '',
        category: 'madrasa_event',
        audience: 'all',
        eventDate: '',
        message: '',
        sendEmail: true,
      });
      setSuccess(
        `Announcement published${created.sendEmail ? ` (${created.emailSentCount} email notification(s) processed)` : ''}.`,
      );
      await loadAnnouncements();
    } catch (err: any) {
      setError(err?.message || 'Failed to publish announcement.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Announcements"
      subtitle="Important madrasa events, Quran completion ceremonies, holidays, and schedule notices"
      actions={
        canCreate ? (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Announcement
          </button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader title="Notice Board" />
          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">
              Loading announcements...
            </div>
          ) : announcements.length === 0 ? (
            <EmptyState
              title="No announcements yet"
              description="Important madrasa notices and ceremony invitations will appear here."
            />
          ) : (
            <div className="divide-y divide-[#EAE3D5]">
              {announcements.map((a) => (
                <div key={a._id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-[#A67C2E]" />
                      <h3 className="font-display text-lg font-semibold text-[#1A2420]">
                        {a.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F8F0DF] text-[#855A10] border border-[#EAD6A4] capitalize">
                        {a.category.replaceAll('_', ' ')}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E8F3EE] text-[#0F4C3A] border border-[#C5E2D3] capitalize">
                        Audience: {a.audience}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-[#26322E] whitespace-pre-line leading-relaxed">
                    {a.message}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#7A8681]">
                    <span>
                      Posted by {a.createdByName} on {formatDate(a.createdAt)}
                      {a.eventDate
                        ? ` · Event Date: ${formatDate(a.eventDate)}`
                        : ''}
                    </span>
                    {a.sendEmail && (
                      <span className="inline-flex items-center gap-1 text-[#0F4C3A]">
                        <Mail className="w-3.5 h-3.5" />
                        {a.emailSentCount} email(s) dispatched
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Publish Madrasa Announcement"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Title *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Takmeel-e-Quran & Dua Ceremony"
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Category *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53615B] mb-1">
                Audience *
              </label>
              <select
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}
                className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg bg-white"
              >
                <option value="all">All (Teachers, Guardians & Admins)</option>
                <option value="teachers">Teachers Only</option>
                <option value="guardians">Student Guardians Only</option>
                <option value="admins">Admins Only</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Event Date (optional)
            </label>
            <input
              type="date"
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53615B] mb-1">
              Message *
            </label>
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Write the official notice details..."
              className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.sendEmail}
              onChange={(e) =>
                setForm({ ...form, sendEmail: e.target.checked })
              }
            />
            Send email notification to selected audience
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-[#DFD7C6] rounded-lg text-[#53615B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold"
            >
              {saving ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
