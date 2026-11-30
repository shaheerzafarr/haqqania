import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import { AuthProvider } from '@/context/AuthContext';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700'],
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Haqqania Madrasa — Attendance & Financial Management',
  description:
    'Daily operations portal for Haqqania Holy Quran Madrasa: GPS teacher attendance, cash fee ledger, teacher salaries, and announcements.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${cormorant.variable}`}>
      <body className="min-h-screen antialiased selection:bg-[#0F4C3A]/15 selection:text-[#0F4C3A]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
