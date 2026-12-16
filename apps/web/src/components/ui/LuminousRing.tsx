'use client';

import { useId } from 'react';

interface LuminousRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  centerLabel: string;
  subLabel?: string;
}

/**
 * Luminous Gradient Progress Ring
 * - Directly echoes the signature "Team Progress" Bento ring widget from the reference UI
 * - Gradient spectrum: Rose Pink -> Luminous Violet -> Crystal Aqua
 */
export function LuminousRing({
  value,
  max = 100,
  size = 86,
  strokeWidth = 7,
  centerLabel,
  subLabel,
}: LuminousRingProps) {
  const gradId = useId();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const dashOffset = circumference * (1 - clamped);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90 drop-shadow-[0_0_8px_rgba(124,58,237,0.34)]">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F472B6" />
            <stop offset="50%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#2DD4BF" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-sm font-black leading-none tabular-nums text-slate-950">
          {centerLabel}
        </span>
        {subLabel && (
          <span className="mt-0.5 text-[9px] font-bold leading-tight text-slate-600">
            {subLabel}
          </span>
        )}
      </div>
    </div>
  );
}
