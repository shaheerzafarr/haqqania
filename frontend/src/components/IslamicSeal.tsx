import React from 'react';

export function IslamicSeal({
  className = 'w-9 h-9',
  strokeColor = '#B48A3E',
}: {
  className?: string;
  strokeColor?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* 8-pointed Rub el Hizb geometric frame */}
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        rx="2"
        stroke={strokeColor}
        strokeWidth="2.2"
      />
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        rx="2"
        transform="rotate(45 32 32)"
        stroke={strokeColor}
        strokeWidth="2.2"
      />
      <circle cx="32" cy="32" r="10" stroke={strokeColor} strokeWidth="1.8" />
      <circle cx="32" cy="32" r="3" fill={strokeColor} />
    </svg>
  );
}

export function SectionDivider() {
  return (
    <div className="flex items-center gap-3 my-1" aria-hidden="true">
      <div className="h-px flex-1 bg-[#DFD7C6]" />
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"
          stroke="#A67C2E"
          strokeWidth="1.5"
        />
      </svg>
      <div className="h-px flex-1 bg-[#DFD7C6]" />
    </div>
  );
}
