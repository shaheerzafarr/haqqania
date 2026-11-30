'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { AlertMessage, Card, CardHeader, StatusBadge } from '@/components/Ui';
import { apiRequest, formatDate, formatTime } from '@/lib/api';

export default function SystemActivityPage() {
  const [tab, setTab] = useState<'audit' | 'emails'>('audit');
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest<{ logs: any[] }>('/audit-logs?limit=50'),
      apiRequest<{ notifications: any[] }>('/email-notifications?limit=50'),
    ])
      .then(([a, e]) => {
        setAuditLogs(a.logs || []);
        setEmailLogs(e.notifications || []);
      })
      .catch((err: any) =>
        setError(err?.message || 'Failed to load system activity.'),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="System Activity"
      subtitle="Audit trail of administrative actions and Resend/SMTP email delivery logs"
    >
      <div className="space-y-4">
        {error && <AlertMessage type="error" message={error} />}

        <div className="inline-flex rounded-lg border border-[#DFD7C6] p-1 bg-white">
          <button
            onClick={() => setTab('audit')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium cursor-pointer ${
              tab === 'audit' ? 'bg-[#0F4C3A] text-white' : 'text-[#53615B]'
            }`}
          >
            Audit Logs ({auditLogs.length})
          </button>
          <button
            onClick={() => setTab('emails')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium cursor-pointer ${
              tab === 'emails' ? 'bg-[#0F4C3A] text-white' : 'text-[#53615B]'
            }`}
          >
            Email Notifications ({emailLogs.length})
          </button>
        </div>

        <Card>
          <CardHeader
            title={
              tab === 'audit'
                ? 'Administrative Audit Trail'
                : 'Transactional Email Delivery Log'
            }
          />
          {loading ? (
            <div className="p-8 text-sm text-[#53615B]">Loading logs...</div>
          ) : tab === 'audit' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-[#53615B] text-xs uppercase border-b border-[#EAE3D5]">
                  <tr>
                    <th className="text-left px-4 py-3">Timestamp</th>
                    <th className="text-left px-4 py-3">Actor</th>
                    <th className="text-left px-4 py-3">Action</th>
                    <th className="text-left px-4 py-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {auditLogs.map((l) => (
                    <tr key={l._id}>
                      <td className="px-4 py-3 text-xs tabular-nums text-[#53615B] whitespace-nowrap">
                        {formatDate(l.createdAt)} {formatTime(l.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{l.actorName}</div>
                        <div className="text-xs text-[#7A8681] capitalize">
                          {l.actorRole}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#0F4C3A]">
                        {l.action}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#26322E]">
                        {l.description}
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
                    <th className="text-left px-4 py-3">Sent At</th>
                    <th className="text-left px-4 py-3">Recipient</th>
                    <th className="text-left px-4 py-3">Subject</th>
                    <th className="text-left px-4 py-3">Provider</th>
                    <th className="text-left px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3D5]">
                  {emailLogs.map((e) => (
                    <tr key={e._id}>
                      <td className="px-4 py-3 text-xs tabular-nums text-[#53615B] whitespace-nowrap">
                        {formatDate(e.sentAt)} {formatTime(e.sentAt)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium">{e.recipientName}</div>
                        <div className="text-[#7A8681]">{e.recipientEmail}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {e.subject}
                        {e.errorMessage && (
                          <div className="text-[11px] text-[#9A2B20]">
                            {e.errorMessage}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs uppercase">
                        {e.provider}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={e.status} />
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
