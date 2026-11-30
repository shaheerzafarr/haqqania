'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { AlertMessage, Card, CardHeader } from '@/components/Ui';
import { apiRequest } from '@/lib/api';

export default function SchoolConfigurationPage() {
  const [form, setForm] = useState({
    madrasaName: '',
    tagline: '',
    address: '',
    phone: '',
    email: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // False until the saved values are shown, so blanks cannot be saved over them.
  const [ready, setReady] = useState(false);

  const show = (res: any) => {
    setForm({
      madrasaName: res.madrasaName || '',
      tagline: res.tagline || '',
      address: res.address || '',
      phone: res.phone || '',
      email: res.email || '',
    });
    setReady(true);
  };

  useEffect(() => {
    apiRequest<any>('/school-settings')
      .then(show)
      .catch((err: any) => setError(err?.message || 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      show(
        await apiRequest('/school-settings', {
          method: 'PATCH',
          body: JSON.stringify(form),
        }),
      );
      setSuccess('Madrasa profile configuration saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="School Configuration"
      subtitle="Madrasa identity and official contact details used across emails and receipts"
    >
      <div className="max-w-2xl space-y-4">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader title="Madrasa Information" />
          {!ready ? (
            <div className="p-6 text-sm text-[#53615B]">
              {loading ? 'Loading...' : 'Reload the page to try again.'}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Madrasa Name *
                </label>
                <input
                  required
                  value={form.madrasaName}
                  onChange={(e) =>
                    setForm({ ...form, madrasaName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Tagline / Description
                </label>
                <input
                  value={form.tagline}
                  onChange={(e) =>
                    setForm({ ...form, tagline: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#53615B] mb-1">
                    Phone
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53615B] mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Address
                </label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Madrasa Info'}
                </button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
