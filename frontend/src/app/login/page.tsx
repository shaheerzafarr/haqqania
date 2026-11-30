'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { IslamicSeal, SectionDivider } from '@/components/IslamicSeal';
import { AlertMessage } from '@/components/Ui';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot-password panel
  const [resetMode, setResetMode] = useState<'none' | 'request' | 'verify'>(
    'none',
  );
  const [resetEmail, setResetEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  useEffect(() => {
    if (user) {
      router.replace(
        user.role?.name === 'teacher' ? '/teacher/attendance' : '/dashboard',
      );
    }
  }, [user, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      router.replace(
        loggedIn.role?.name === 'teacher'
          ? '/teacher/attendance'
          : '/dashboard',
      );
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetMessage('');
    setSubmitting(true);
    try {
      await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail, type: 'email' }),
      });
      setResetMode('verify');
      setResetMessage('A 6-digit verification code has been sent to your email.');
    } catch (err: any) {
      setError(err?.message || 'Could not send reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetMessage('');
    setSubmitting(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'PATCH',
        body: JSON.stringify({
          email: resetEmail,
          type: 'email',
          code: otpCode,
          password: newPassword,
          confirmPassword,
        }),
      });
      setResetMode('none');
      setResetMessage('Password updated. You may now sign in.');
      setEmail(resetEmail);
    } catch (err: any) {
      setError(err?.message || 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F4ED]">
      {/* Left Institutional Banner */}
      <div className="lg:w-[44%] islamic-lattice-bg text-[#FAF8F4] p-8 sm:p-12 flex flex-col justify-between border-b-4 lg:border-b-0 lg:border-r-4 border-[#A67C2E]">
        <div className="flex items-center gap-3">
          <IslamicSeal className="w-11 h-11" strokeColor="#DFC48C" />
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#DFC48C]">
              Bismillahir Rahmanir Rahim
            </p>
            <h1 className="font-display text-2xl font-semibold">
              Haqqania Holy Quran Madrasa
            </h1>
          </div>
        </div>

        <div className="my-10 lg:my-0 max-w-md">
          <p className="text-xs uppercase tracking-[0.16em] text-[#DFC48C] mb-3">
            Administration & Faculty Portal
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-white">
            Orderly stewardship of attendance, student fees, and faculty care.
          </h2>
          <p className="mt-4 text-sm text-[#D1E0D9] leading-relaxed">
            Built for daily madrasa operations: GPS-verified teacher check-in
            and checkout, transparent cash fee ledgers with carried-forward
            dues, configurable teacher salaries, and guardian notices.
          </p>
        </div>

        <div className="text-xs text-[#B7CEC3] flex items-center justify-between pt-4 border-t border-white/15">
          <span>Authorized Madrasa Personnel Only</span>
          <span>Super Admin · Admin · Teacher</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-[#DFD7C6] rounded-xl p-7 sm:p-9">
          <div className="text-center mb-6">
            <h2 className="font-display text-2xl font-semibold text-[#1A2420]">
              {resetMode === 'none'
                ? 'Sign In to Your Account'
                : 'Reset Account Password'}
            </h2>
            <p className="text-xs text-[#53615B] mt-1">
              {resetMode === 'none'
                ? 'Enter your registered madrasa email and password'
                : 'Verify your email with a one-time code'}
            </p>
          </div>

          <SectionDivider />

          <div className="mt-5 space-y-4">
            {error && <AlertMessage type="error" message={error} />}
            {resetMessage && (
              <AlertMessage type="success" message={resetMessage} />
            )}

            {resetMode === 'none' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#53615B] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#7A8681] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@haqqania.edu.pk"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-[#DFD7C6] rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#53615B] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#7A8681] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-10 py-2.5 text-sm border border-[#DFD7C6] rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A8681] hover:text-[#1A2420]"
                    >
                      {showPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode('request');
                      setResetEmail(email);
                      setError('');
                    }}
                    className="text-xs font-medium text-[#0F4C3A] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Signing In...' : 'Sign In'}
                </button>
              </form>
            )}

            {resetMode === 'request' && (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#53615B] mb-1.5">
                    Registered Email
                  </label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="name@haqqania.edu.pk"
                    className="w-full px-3 py-2.5 text-sm border border-[#DFD7C6] rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResetMode('none')}
                    className="flex-1 py-2.5 border border-[#DFD7C6] rounded-lg text-sm font-medium text-[#53615B]"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 bg-[#0F4C3A] text-white rounded-lg text-sm font-semibold"
                  >
                    {submitting ? 'Sending...' : 'Send Code'}
                  </button>
                </div>
              </form>
            )}

            {resetMode === 'verify' && (
              <form onSubmit={handleResetPassword} className="space-y-3">
                <input
                  type="text"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit OTP code"
                  className="w-full px-3 py-2.5 text-sm border border-[#DFD7C6] rounded-lg"
                />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="w-full px-3 py-2.5 text-sm border border-[#DFD7C6] rounded-lg"
                />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full px-3 py-2.5 text-sm border border-[#DFD7C6] rounded-lg"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResetMode('none')}
                    className="flex-1 py-2.5 border border-[#DFD7C6] rounded-lg text-sm font-medium text-[#53615B]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 bg-[#0F4C3A] text-white rounded-lg text-sm font-semibold"
                  >
                    {submitting ? 'Updating...' : 'Reset Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
