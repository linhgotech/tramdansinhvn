'use client';

import { useState } from 'react';
import {
  SERVICE_BY_ID,
  type ProviderPublicRecord,
  type RevealPhoneResponse,
} from '@tram-dan-sinh/shared';
import { BadgeCheck, Clock, Loader2, MapPin, MessageCircle, Phone, Star } from 'lucide-react';
import { formatDistanceVi, formatPriceRange } from '@/lib/device';
import { postRevealPhone } from '@/lib/api-client';
import { TurnstileChallenge } from './TurnstileChallenge';

interface SeoProviderRevealCardProps {
  provider: ProviderPublicRecord;
}

export function SeoProviderRevealCard({ provider }: SeoProviderRevealCardProps) {
  const [loading, setLoading] = useState(false);
  const [showChallenge, setShowChallenge] = useState(false);
  const [revealed, setRevealed] = useState<RevealPhoneResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const executeReveal = async (token: string) => {
    setLoading(true);
    setShowChallenge(false);
    setError(null);
    try {
      const res = await postRevealPhone(provider.id, { turnstileToken: token });
      setRevealed(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể mở số lúc này.');
    } finally {
      setLoading(false);
    }
  };

  const handleReveal = () => {
    setError(null);
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()) {
      setShowChallenge(true);
      return;
    }
    void executeReveal(`dev-turnstile-${Date.now()}`);
  };

  const cat = SERVICE_BY_ID[provider.service_category];

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
              {cat.shortLabel}
            </span>
            {provider.is_verified && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-radar-safe-bg px-2 py-0.5 text-[11px] font-bold text-radar-safe">
                <BadgeCheck className="h-3.5 w-3.5" /> Đã xác thực
              </span>
            )}
            {provider.is_24_7 && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                24/7
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-base font-bold text-slate-900">{provider.display_name}</h3>
        </div>
        <div className="shrink-0 text-right">
          <span className="inline-flex items-center gap-0.5 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-800">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            {provider.rating_avg.toFixed(1)}
          </span>
          <div className="mt-1 text-[11px] font-semibold text-radar-safe">
            {formatDistanceVi(provider.distance_meters)}
          </div>
        </div>
      </div>

      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        {provider.address_text}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
        <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        Có mặt ~{provider.response_time_mins} phút • Giá niêm yết:{' '}
        <strong className="text-slate-900">
          {formatPriceRange(provider.price_min, provider.price_max, provider.price_unit)}
        </strong>
      </p>

      {error && <p className="mt-2 text-xs font-semibold text-red-600">{error}</p>}

      {!revealed ? (
        <>
          <button
            type="button"
            onClick={handleReveal}
            disabled={loading}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-radar-safe px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-teal-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang mở số bảo mật...
              </>
            ) : (
              <>
                <Phone className="h-3.5 w-3.5" /> Hiện số ({provider.phone_masked}) &amp; Gọi ngay
              </>
            )}
          </button>
          {showChallenge && (
            <TurnstileChallenge
              onToken={(token) => void executeReveal(token)}
              onError={(msg) => {
                setShowChallenge(false);
                setError(msg);
              }}
            />
          )}
        </>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2">
          <span className="text-base font-black text-slate-950">{revealed.phone}</span>
          <div className="flex gap-2">
            <a
              href={revealed.telUri}
              className="inline-flex items-center gap-1 rounded-lg bg-radar-safe px-3 py-1.5 text-xs font-bold text-white"
            >
              <Phone className="h-3.5 w-3.5" /> Gọi
            </a>
            {revealed.zaloUri && (
              <a
                href={revealed.zaloUri}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Zalo
              </a>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
