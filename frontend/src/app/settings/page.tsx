'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { AlertMessage, Card, CardHeader } from '@/components/Ui';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();

  const [profile, setProfile] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    phone: user?.phone || '',
  });
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // After a page refresh the user arrives later than the first render.
  const { firstName, lastName, phone } = user || {};
  useEffect(() => {
    setProfile({
      firstName: firstName || '',
      lastName: lastName || '',
      phone: phone || '',
    });
  }, [firstName, lastName, phone]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiRequest('/users/update-me', {
        method: 'PATCH',
        body: JSON.stringify(profile),
      });
      await refreshUser();
      setSuccess('Profile details updated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to update profile.');
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiRequest('/auth/update-password', {
        method: 'PATCH',
        body: JSON.stringify(passwords),
      });
      setPasswords({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setSuccess('Password changed successfully.');
    } catch (err: any) {
      setError(err?.message || 'Failed to change password.');
    }
  };

  return (
    <AppShell
      title="Account Settings"
      subtitle="Update your profile details and password"
    >
      <div className="space-y-6 max-w-3xl">
        {error && <AlertMessage type="error" message={error} />}
        {success && <AlertMessage type="success" message={success} />}

        <Card>
          <CardHeader title="Profile Information" />
          <form onSubmit={handleProfileSave} className="p-5 space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  First Name
                </label>
                <input
                  required
                  value={profile.firstName}
                  onChange={(e) =>
                    setProfile({ ...profile, firstName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Last Name
                </label>
                <input
                  required
                  value={profile.lastName}
                  onChange={(e) =>
                    setProfile({ ...profile, lastName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Phone Number
                </label>
                <input
                  value={profile.phone}
                  onChange={(e) =>
                    setProfile({ ...profile, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Email (Read Only)
                </label>
                <input
                  disabled
                  value={user?.email || ''}
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg bg-[#FAF8F4] text-[#7A8681]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
              >
                Save Profile
              </button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title="Change Password" />
          <form onSubmit={handlePasswordSave} className="p-5 space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={passwords.currentPassword}
                  onChange={(e) =>
                    setPasswords({
                      ...passwords,
                      currentPassword: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwords.newPassword}
                  onChange={(e) =>
                    setPasswords({ ...passwords, newPassword: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53615B] mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwords.confirmPassword}
                  onChange={(e) =>
                    setPasswords({
                      ...passwords,
                      confirmPassword: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#DFD7C6] rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
              >
                Update Password
              </button>
            </div>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
