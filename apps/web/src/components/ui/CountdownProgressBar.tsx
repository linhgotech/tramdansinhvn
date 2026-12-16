'use client';

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

interface CountdownProgressBarProps {
  active: boolean;
  label: string;
  sublabel?: string;
  /** Estimated duration in milliseconds for the live countdown display */
  estimatedMs?: number;
  variant?: 'card' | 'compact';
  className?: string;
}

/**
 * Professional Luminous Frost Countdown Progress Bar
 * - Synchronized Pink -> Violet -> Aqua gradient track with specular shimmer
 * - Smooth live countdown timer (0.1s resolution) & percentage indicator
 */
export function CountdownProgressBar({
  active,
  label,
  sublabel,
  estimatedMs = 2800,
  variant = 'card',
  className = '',
}: CountdownProgressBarProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!active) return;

    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 80);

    return () => {
      window.clearInterval(intervalId);
      setElapsedMs(0);
    };
  }, [active, estimatedMs, label]);

  if (!active) return null;

  const safeEstimate = Math.max(800, estimatedMs);
  const ratio = elapsedMs / safeEstimate;
  // Asymptotic curve approaching 96% cleanly so bar never stalls awkwardly if network takes longer
  const percent =
    ratio < 0.85
      ? Math.min(86, Math.round(10 + ratio * 89))
      : Math.min(97, Math.round(86 + (1 - Math.exp(-(ratio - 0.85) * 1.4)) * 11));

  const remainingMs = Math.max(100, safeEstimate - elapsedMs);
  const countdownText =
    elapsedMs < safeEstimate
      ? `Còn ${(remainingMs / 1000).toFixed(1)}s`
      : `Hoàn tất ${(elapsedMs / 1000).toFixed(1)}s...`;

  const isCompact = variant === 'compact';

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label}
      data-testid="countdown-progress-bar"
      className={`glass-card overflow-hidden ${
        isCompact ? 'rounded-2xl px-3.5 py-2.5' : 'rounded-[22px] px-4 py-3.5'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="icon-orb-violet flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
            <Sparkles className="h-3.5 w-3.5 animate-pulse text-luminous-violet" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-slate-900">{label}</p>
            {sublabel && !isCompact && (
              <p className="truncate text-[11px] font-medium text-slate-500">{sublabel}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-violet-100/90 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-violet-800">
            {countdownText}
          </span>
          <span className="text-[11px] font-black tabular-nums text-teal-700">{percent}%</span>
        </div>
      </div>

      {/* Luminous 3-Tone Gradient Track + Shimmer Wave */}
      <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/80 p-[1px] shadow-inner ring-1 ring-white/90">
        <div
          className="relative h-full overflow-hidden rounded-full transition-[width] duration-150 ease-out"
          style={{
            width: `${percent}%`,
            background:
              'linear-gradient(90deg, #F472B6 0%, #9333EA 46%, #7C3AED 62%, #2DD4BF 100%)',
            boxShadow: '0 0 12px rgba(124, 58, 237, 0.45)',
          }}
        >
          <span className="animate-shimmer-slide pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
        </div>
      </div>
    </div>
  );
}
