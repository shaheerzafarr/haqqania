'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { IslamicSeal } from '@/components/IslamicSeal';
import { useAuth } from '@/context/AuthContext';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
    } else if (user.role?.name === 'teacher') {
      router.replace('/teacher/attendance');
    } else {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F4ED] text-[#0F4C3A]">
      <IslamicSeal className="w-12 h-12 animate-pulse" />
      <p className="mt-3 text-sm text-[#53615B]">Opening Haqqania Portal...</p>
    </div>
  );
}
