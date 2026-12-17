'use client';

import type { AdminBentoDashboardPayload } from '@tram-dan-sinh/shared';

interface WaveTrendChartProps {
  series: AdminBentoDashboardPayload['trendSeries'];
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

/**
 * Pastel Multi-Line Smooth Bezier Chart (echoing "Payout Trend" in uxui1.jpg)
 */
export function WaveTrendChart({ series }: WaveTrendChartProps) {
  const width = 320;
  const height = 148;
  const padX = 18;
  const padY = 18;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2 - 14;

  const mapY = (pct: number) => padY + usableH - (Math.max(0, Math.min(100, pct)) / 100) * usableH;
  const stepX = series.length > 1 ? usableW / (series.length - 1) : usableW;

  const wave1Pts = series.map((s, i) => ({ x: padX + i * stepX, y: mapY(s.wave1Rate) }));
  const wave2Pts = series.map((s, i) => ({ x: padX + i * stepX, y: mapY(s.wave2Rate) }));
  const honestPts = series.map((s, i) => ({ x: padX + i * stepX, y: mapY(s.shieldHonestRate) }));

  return (
    <div className="bento-card flex flex-col justify-between rounded-[22px] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-slate-900">Tỷ lệ khớp sóng &lt;30s</h3>
        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Khiên Giá
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-orange-300" /> Tổng 30s
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-fintech-cobalt" /> Đợt 1
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="mt-2 h-36 w-full overflow-visible">
        {[25, 50, 75, 100].map((v) => (
          <line
            key={v}
            x1={padX}
            y1={mapY(v)}
            x2={width - padX}
            y2={mapY(v)}
            stroke="#EEF2F6"
            strokeWidth="1"
          />
        ))}

        <path
          d={buildSmoothPath(honestPts)}
          fill="none"
          stroke="#67E8F9"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d={buildSmoothPath(wave2Pts)}
          fill="none"
          stroke="#FDBA74"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d={buildSmoothPath(wave1Pts)}
          fill="none"
          stroke="#60A5FA"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {[honestPts[honestPts.length - 1], wave2Pts[Math.floor(wave2Pts.length / 2)], wave1Pts[wave1Pts.length - 2]]
          .filter(Boolean)
          .map((pt, idx) => (
            <g key={idx}>
              <circle cx={pt!.x} cy={pt!.y} r="6" fill="#FFFFFF" opacity="0.7" />
              <circle
                cx={pt!.x}
                cy={pt!.y}
                r="3.2"
                fill={idx === 0 ? '#06B6D4' : idx === 1 ? '#F97316' : '#4F7CF6'}
              />
            </g>
          ))}

        {series.map((s, i) => (
          <text
            key={s.label}
            x={padX + i * stepX}
            y={height - 2}
            textAnchor="middle"
            className="fill-slate-400 text-[9px] font-semibold"
          >
            {s.label}
          </text>
        ))}
      </svg>
    </div>
  );
}

interface WaveBreakdownBarChartProps {
  data: AdminBentoDashboardPayload['waveBreakdown'];
}

const BAR_COLORS = ['#F5D0FE', '#C7D2FE', '#60A5FA', '#A5F3FC', '#FED7AA'];

/**
 * Pastel Vertical Bar Chart (echoing "Net vs Fees" in uxui1.jpg)
 */
export function WaveBreakdownBarChart({ data }: WaveBreakdownBarChartProps) {
  const maxTotal = Math.max(
    1,
    ...data.map((d) => d.wave1 + d.wave2 + d.fallback),
  );

  return (
    <div className="bento-card flex flex-col justify-between rounded-[22px] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-slate-900">Đợt 1 vs Đợt 2</h3>
        <span className="text-[10px] font-bold text-slate-400">Theo nhóm</span>
      </div>

      <div className="mt-3 flex h-36 items-end justify-between gap-2.5 px-1">
        {data.map((item, idx) => {
          const total = item.wave1 + item.wave2 + item.fallback;
          const totalPct = Math.max(16, Math.round((total / maxTotal) * 100));
          const wave1Ratio = Math.round((item.wave1 / Math.max(1, total)) * 100);
          return (
            <div key={item.label} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="flex h-28 w-full items-end justify-center">
                <div
                  className="relative flex w-full max-w-[34px] flex-col justify-end overflow-hidden rounded-xl border border-white/80 shadow-xs"
                  style={{ height: `${totalPct}%`, backgroundColor: '#F1F5F9' }}
                  title={`${item.label}: Đợt 1 (${item.wave1}), Đợt 2 (${item.wave2}), Fallback (${item.fallback})`}
                >
                  <div
                    className="w-full rounded-t-lg transition-all duration-500"
                    style={{
                      height: `${wave1Ratio}%`,
                      backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                    }}
                  />
                </div>
              </div>
              <span className="text-[10px] font-bold text-slate-500">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
