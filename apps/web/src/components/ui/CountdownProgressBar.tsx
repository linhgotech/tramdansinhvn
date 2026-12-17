'use client';

import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';

interface CountdownProgressBarProps {
  active: boolean;
  label: string;
  sublabel?: string;
  estimatedMs?: number;
  variant?: 'card' | 'compact';
  className?: string;
}

export function CountdownProgressBar({
  active,
  label,
  sublabel,
  estimatedMs = 2500,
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
  const percent =
    ratio < 0.86
      ? Math.min(88, Math.round(10 + ratio * 90))
      : Math.min(97, Math.round(88 + (1 - Math.exp(-(ratio - 0.86) * 1.4)) * 9));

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
      className={`bento-card overflow-hidden ${
        isCompact ? 'rounded-2xl px-3.5 py-2.5' : 'rounded-[22px] px-4 py-3.5'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-fintech-cobalt">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-slate-900">{label}</p>
            {sublabel && !isCompact && (
              <p className="truncate text-[11px] font-medium text-slate-500">{sublabel}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-fintech-cobalt-deep">
            {countdownText}
          </span>
          <span className="text-[11px] font-extrabold tabular-nums text-emerald-700">
            {percent}%
          </span>
        </div>
      </div>

      <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="relative h-full overflow-hidden rounded-full transition-[width] duration-150 ease-out"
          style={{
            width: `${percent}%`,
            background: 'linear-gradient(90deg, #4F7CF6 0%, #38BDF8 55%, #10B981 100%)',
          }}
        >
          <span className="animate-shimmer-slide pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
        </div>
      </div>
    </div>
  );
}
