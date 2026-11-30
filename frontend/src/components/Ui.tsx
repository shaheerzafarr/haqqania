import React from 'react';
import { X } from 'lucide-react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white border border-[#DFD7C6] rounded-xl ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="px-5 py-4 border-b border-[#EAE3D5] flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="font-display text-lg font-semibold text-[#1A2420]">
          {title}
        </h2>
        {subtitle && <p className="text-xs text-[#53615B] mt-0.5">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'neutral' | 'emerald' | 'brass' | 'crimson';
}) {
  const accent =
    tone === 'emerald'
      ? 'border-l-4 border-l-[#0F4C3A]'
      : tone === 'brass'
        ? 'border-l-4 border-l-[#A67C2E]'
        : tone === 'crimson'
          ? 'border-l-4 border-l-[#9A2B20]'
          : '';

  return (
    <div
      className={`bg-white border border-[#DFD7C6] rounded-xl p-4 sm:p-5 ${accent}`}
    >
      <p className="text-xs font-medium uppercase tracking-wider text-[#53615B]">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-[#1A2420] tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-[#7A8681]">{hint}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = (status || '').toLowerCase();
  let classes = 'bg-[#EFEAE0] text-[#53615B] border-[#DFD7C6]';

  if (
    ['paid', 'active', 'present', 'completed', 'checked_in', 'sent'].includes(s)
  ) {
    classes = 'bg-[#E7F3ED] text-[#0F5132] border-[#C5E2D3]';
  } else if (['partial', 'temp_out', 'corrected', 'skipped', 'disabled'].includes(s)) {
    classes = 'bg-[#FBF3DC] text-[#855A10] border-[#EAD6A4]';
  } else if (
    ['unpaid', 'overdue', 'inactive', 'absent', 'failed'].includes(s)
  ) {
    classes = 'bg-[#FBE9E7] text-[#9A2B20] border-[#F0C6C1]';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${classes}`}
    >
      {status.replaceAll('_', ' ')}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
      <div
        className={`bg-white border border-[#DFD7C6] rounded-xl w-full ${maxWidth} max-h-[90vh] overflow-y-auto shadow-lg`}
      >
        <div className="px-5 py-4 border-b border-[#EAE3D5] flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 className="font-display text-xl font-semibold text-[#1A2420]">
            {title}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#53615B] hover:bg-[#F7F4ED] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function AlertMessage({
  type,
  message,
}: {
  type: 'error' | 'success';
  message: string;
}) {
  if (!message) return null;
  return (
    <div
      className={`px-4 py-3 rounded-lg border text-sm ${
        type === 'error'
          ? 'bg-[#FBE9E7] border-[#F0C6C1] text-[#9A2B20]'
          : 'bg-[#E7F3ED] border-[#C5E2D3] text-[#0F5132]'
      }`}
    >
      {message}
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="py-12 px-4 text-center">
      <p className="font-display text-lg font-semibold text-[#1A2420]">
        {title}
      </p>
      <p className="text-sm text-[#53615B] mt-1 max-w-md mx-auto">
        {description}
      </p>
    </div>
  );
}
