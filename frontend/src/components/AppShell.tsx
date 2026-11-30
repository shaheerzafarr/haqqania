'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  Banknote,
  BookOpen,
  Building2,
  CalendarCheck,
  Clock,
  CreditCard,
  FileBarChart2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  Receipt,
  ScanFace,
  Settings,
  ShieldCheck,
  Sliders,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { IslamicSeal } from './IslamicSeal';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Teachers', href: '/teachers', icon: UserCheck },
  { label: 'Students', href: '/students', icon: GraduationCap },
  { label: 'Attendance', href: '/attendance', icon: CalendarCheck },
  { label: 'Monthly Fees', href: '/fees/monthly', icon: Receipt },
  { label: 'Cash Payments', href: '/fees/payments', icon: Banknote },
  { label: 'Outstanding Fees', href: '/fees/outstanding', icon: AlertCircle },
  { label: 'Teacher Salaries', href: '/salaries', icon: Wallet },
  { label: 'Announcements', href: '/announcements', icon: Megaphone },
  { label: 'Reports', href: '/reports', icon: FileBarChart2 },
  { label: 'Settings', href: '/settings', icon: Settings },
];

const SUPER_ADMIN_NAV: NavItem[] = [
  { label: 'Admin Management', href: '/super-admin/admins', icon: ShieldCheck },
  { label: 'School Configuration', href: '/super-admin/school', icon: Building2 },
  { label: 'Attendance Configuration', href: '/super-admin/attendance', icon: MapPin },
  { label: 'Fee Configuration', href: '/super-admin/fees', icon: CreditCard },
  { label: 'Salary Configuration', href: '/super-admin/salaries', icon: Sliders },
  { label: 'System Activity', href: '/super-admin/activity', icon: Activity },
];

const TEACHER_NAV: NavItem[] = [
  { label: 'Mark Attendance', href: '/teacher/attendance', icon: MapPin },
  { label: 'Attendance History', href: '/teacher/history', icon: Clock },
  { label: 'Biometric', href: '/teacher/biometric', icon: ScanFace },
  { label: 'My Salaries', href: '/teacher/salaries', icon: Wallet },
  { label: 'Announcements', href: '/announcements', icon: Megaphone },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  // First sign-in: nothing but the face scan until it is done. The server enforces
  // the same rule.
  const enrolling = Boolean(user?.faceEnrollmentRequired);
  const redirecting = enrolling && pathname !== '/teacher/biometric';
  useEffect(() => {
    if (redirecting) router.replace('/teacher/biometric');
  }, [redirecting, router]);

  if (loading || !user || redirecting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F4ED] text-[#0F4C3A]">
        <IslamicSeal className="w-12 h-12 animate-pulse" />
        <p className="mt-3 text-sm font-medium text-[#53615B]">
          Loading Haqqania Portal...
        </p>
      </div>
    );
  }

  const roleName = user.role?.name;
  const isTeacher = roleName === 'teacher';
  const isSuperAdmin = roleName === 'super-admin';

  const teacherNav =
    user.biometricRequired === false
      ? TEACHER_NAV.filter((item) => item.href !== '/teacher/biometric')
      : TEACHER_NAV;
  const primaryNav = enrolling ? [] : isTeacher ? teacherNav : ADMIN_NAV;

  const roleLabel =
    roleName === 'super-admin'
      ? 'Super Admin'
      : roleName === 'admin'
        ? 'Administrator'
        : 'Teacher';

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const renderNavLinks = () => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
      <div>
        <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9BB8AC]">
          {isTeacher ? 'Teacher Portal' : 'Operations'}
        </p>
        <nav className="space-y-1">
          {primaryNav.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#FAF8F4] text-[#0F4C3A] shadow-xs'
                    : 'text-[#DCE7E1] hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#A67C2E]' : 'text-[#A7C2B6]'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {isSuperAdmin && (
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DFC48C]">
            Super Admin
          </p>
          <nav className="space-y-1">
            {SUPER_ADMIN_NAV.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#FAF8F4] text-[#0F4C3A] shadow-xs'
                      : 'text-[#DCE7E1] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#A67C2E]' : 'text-[#DFC48C]'
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F4ED]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-68 bg-[#0F4C3A] text-white border-r border-[#0B3A2C] shrink-0">
        <div className="px-5 py-5 border-b border-white/12 flex items-center gap-3">
          <IslamicSeal className="w-9 h-9 shrink-0" strokeColor="#DFC48C" />
          <div className="min-w-0">
            <div className="font-display text-lg font-semibold leading-tight text-[#FAF8F4] truncate">
              Haqqania Madrasa
            </div>
            <div className="text-[11px] text-[#B7CEC3] tracking-wide truncate">
              Attendance & Finance
            </div>
          </div>
        </div>

        {renderNavLinks()}

        <div className="p-4 border-t border-white/12 bg-[#0B3A2C]/60">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#FAF8F4] truncate">
                {user.firstName} {user.lastName}
              </div>
              <div className="text-xs text-[#DFC48C]">{roleLabel}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-lg text-[#DCE7E1] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0F4C3A] text-white flex flex-col h-full z-10">
            <div className="px-5 py-4 border-b border-white/12 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <IslamicSeal className="w-8 h-8" strokeColor="#DFC48C" />
                <span className="font-display text-lg font-semibold text-[#FAF8F4]">
                  Haqqania Madrasa
                </span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks()}
            <div className="p-4 border-t border-white/12 flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">
                  {user.firstName} {user.lastName}
                </div>
                <div className="text-xs text-[#DFC48C]">{roleLabel}</div>
              </div>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-md bg-white/10 text-xs font-medium"
              >
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print bg-white border-b border-[#DFD7C6] px-4 sm:px-8 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#DFD7C6] text-[#0F4C3A] hover:bg-[#F7F4ED]"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#1A2420] leading-tight truncate">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="text-xs sm:text-sm text-[#53615B] mt-0.5 truncate">
                    {subtitle}
                  </p>
                ) : (
                  <p className="text-xs text-[#7A8681] mt-0.5">
                    {todayFormatted}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {actions}
              <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-[#EAE3D5]">
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#E8F3EE] text-[#0F4C3A] border border-[#C7DFD3]">
                  {roleLabel}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
