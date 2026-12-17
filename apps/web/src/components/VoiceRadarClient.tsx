'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CAN_THO_CENTER,
  CATEGORY_BY_ID,
  evaluatePriceShield,
  PROVINCE_BY_CODE,
  QUICK_EMERGENCY_CATEGORIES,
  VIETNAM_34_PROVINCES,
  WAVE_DISPATCH_CONFIG,
  type AcceptBidRevealResponse,
  type DispatchCategoryId,
  type DispatchRecord,
  type ProviderPublicRecord,
} from '@tram-dan-sinh/shared';
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Crosshair,
  History,
  KeyRound,
  MapPin,
  Pill,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  getDispatchSession,
  postAcceptBid,
  postExpandWave,
  postVoiceDispatch,
} from '@/lib/api-client';
import {
  formatDistanceVi,
  formatVnd,
  getPreferredProviderMemory,
  type PreferredProviderMemory,
} from '@/lib/device';
import { getSupabaseBrowserClient } from '@/lib/supabase-browser';
import { AppHeader } from './AppHeader';
import { AppInstallBanner } from './AppInstallHub';
import { VoiceRecorderButton } from './VoiceRecorderButton';
import { MatchedRevealCard } from './MatchedRevealCard';
import { AppModal } from '@/components/ui/AppModal';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { useToast } from '@/components/ui/ToastProvider';

const QUICK_ICONS: Record<string, typeof Wrench> = {
  vehicle_rescue: Wrench,
  electrical_ac: Zap,
  lock_drain: KeyRound,
  night_medical: Pill,
};

const PROVINCE_SELECT_OPTIONS: SelectOption[] = VIETNAM_34_PROVINCES.map((p) => ({
  value: p.code,
  label: p.name,
  sublabel: p.isPhase1Launch ? 'Tâm điểm V3.0 LIVE' : `${p.wardCount} xã/phường`,
  searchText: `${p.name} ${p.slug} ${p.code}`,
}));

function getDevTurnstileToken(): string | undefined {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()
    ? undefined
    : `dev-turnstile-${Date.now()}`;
}

interface VoiceRadarClientProps {
  initialCategory?: DispatchCategoryId;
  initialProvinceCode?: string;
}

export function VoiceRadarClient({
  initialCategory,
  initialProvinceCode = CAN_THO_CENTER.provinceCode,
}: VoiceRadarClientProps) {
  const { pushToast } = useToast();
  const initialProv = PROVINCE_BY_CODE[initialProvinceCode] ?? PROVINCE_BY_CODE.CT!;

  const [provinceCode, setProvinceCode] = useState(initialProv.code);
  const [coords, setCoords] = useState({ lat: initialProv.centerLat, lng: initialProv.centerLng });
  const [locationLabel, setLocationLabel] = useState(
    initialProv.code === 'CT' ? CAN_THO_CENTER.label : `Trung tâm ${initialProv.name}`,
  );
  const [showLocModal, setShowLocModal] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  const [textQuery, setTextQuery] = useState(
    initialCategory ? CATEGORY_BY_ID[initialCategory].quickPromptSample : '',
  );
  const [broadcasting, setBroadcasting] = useState(false);
  const [acceptingBidId, setAcceptingBidId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeDispatch, setActiveDispatch] = useState<DispatchRecord | null>(null);
  const [recalledPrev, setRecalledPrev] = useState(false);
  const [fallbackProviders, setFallbackProviders] = useState<ProviderPublicRecord[]>([]);
  const [matchedReveal, setMatchedReveal] = useState<AcceptBidRevealResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(WAVE_DISPATCH_CONFIG.TOTAL_TIMEOUT_SEC);
  const [savedFav, setSavedFav] = useState<PreferredProviderMemory | null>(null);

  const wave2FiredRef = useRef(false);
  const fallbackFiredRef = useRef(false);

  useEffect(() => {
    const fav = getPreferredProviderMemory(initialCategory ?? 'vehicle_rescue');
    if (fav) queueMicrotask(() => setSavedFav(fav));
  }, [initialCategory]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setShowLocModal(true);
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationLabel(
          `GPS hiện tại (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
        );
        setLocatingGps(false);
        setShowLocModal(false);
        pushToast({ tone: 'success', title: 'Đã khóa tọa độ GPS của bạn' });
      },
      () => {
        setLocatingGps(false);
        setShowLocModal(true);
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleSelectProvince = (code: string) => {
    const prov = PROVINCE_BY_CODE[code];
    if (!prov) return;
    setProvinceCode(prov.code);
    setCoords({ lat: prov.centerLat, lng: prov.centerLng });
    setLocationLabel(prov.code === 'CT' ? CAN_THO_CENTER.label : `Trung tâm ${prov.name}`);
    setShowLocModal(false);
  };

  const startBroadcast = async (params: {
    inputMode: 'voice_opus' | 'text' | 'quick_chip';
    audioBase64?: string;
    audioMimeType?: string;
    textQuery?: string;
    quickCategory?: DispatchCategoryId;
    preferredProviderId?: string;
  }) => {
    setBroadcasting(true);
    setErrorMsg(null);
    setMatchedReveal(null);
    setFallbackProviders([]);
    wave2FiredRef.current = false;
    fallbackFiredRef.current = false;

    try {
      const res = await postVoiceDispatch({
        ...params,
        lat: coords.lat,
        lng: coords.lng,
        provinceCode,
        turnstileToken: getDevTurnstileToken(),
      });
      setActiveDispatch(res.dispatch);
      setRecalledPrev(res.recalledPreviousProvider);
      setSecondsLeft(WAVE_DISPATCH_CONFIG.TOTAL_TIMEOUT_SEC);
      pushToast({
        tone: 'success',
        title: `Đã phát sóng Đợt 1 tới ${res.waveProviders.length} Trạm gần bạn`,
        description: 'Báo giá sẽ tự động xuất hiện trong 30 giây tới.',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể phát sóng lúc này.');
    } finally {
      setBroadcasting(false);
    }
  };

  const activeId = activeDispatch?.id ?? null;
  const isWaveOpen =
    activeDispatch?.status === 'broadcasting_wave_1' ||
    activeDispatch?.status === 'broadcasting_wave_2';

  const refreshActiveDispatch = useCallback(async (id: string) => {
    try {
      const fresh = await getDispatchSession(id);
      setActiveDispatch(fresh);
    } catch {
      // Transient poll ignore
    }
  }, []);

  // Supabase Realtime + Polling + 30s Wave 1 -> Wave 2 (15s) -> Fallback (30s) Engine
  useEffect(() => {
    if (!activeId || !isWaveOpen) return;

    const sb = getSupabaseBrowserClient();
    const channel = sb
      ? sb
          .channel(`tramds-dispatch-${activeId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'tramds_dispatch_bids',
              filter: `dispatch_id=eq.${activeId}`,
            },
            () => void refreshActiveDispatch(activeId),
          )
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'tramds_dispatches',
              filter: `id=eq.${activeId}`,
            },
            () => void refreshActiveDispatch(activeId),
          )
          .subscribe()
      : null;

    const pollTimer = window.setInterval(() => {
      void refreshActiveDispatch(activeId);
    }, 2500);

    const startedAt = Date.now();
    const tickTimer = window.setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - startedAt) / 1000);
      const remaining = Math.max(0, WAVE_DISPATCH_CONFIG.TOTAL_TIMEOUT_SEC - elapsedSec);
      setSecondsLeft(remaining);

      // 15s -> Wave 2 expansion to 5km
      if (elapsedSec >= WAVE_DISPATCH_CONFIG.WAVE_1_DURATION_SEC && !wave2FiredRef.current) {
        wave2FiredRef.current = true;
        void postExpandWave(activeId, false)
          .then((res) => setActiveDispatch(res.dispatch))
          .catch(() => undefined);
      }

      // 30s -> Safe Fallback + Demand Gap auto-log if 0 bids arrived
      if (elapsedSec >= WAVE_DISPATCH_CONFIG.TOTAL_TIMEOUT_SEC && !fallbackFiredRef.current) {
        fallbackFiredRef.current = true;
        void postExpandWave(activeId, true)
          .then((res) => {
            setActiveDispatch(res.dispatch);
            if (res.fallbackProviders.length > 0) setFallbackProviders(res.fallbackProviders);
          })
          .catch(() => undefined);
      }
    }, 500);

    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(tickTimer);
      if (sb && channel) void sb.removeChannel(channel);
    };
  }, [activeId, isWaveOpen, refreshActiveDispatch]);

  const topVisibleBids = useMemo(() => {
    if (!activeDispatch) return [];
    return activeDispatch.bids
      .filter((b) => b.status === 'pending' || b.status === 'accepted')
      .sort(
        (a, b) =>
          Number(b.is_within_shield) - Number(a.is_within_shield) ||
          a.quoted_price_vnd - b.quoted_price_vnd ||
          a.eta_minutes - b.eta_minutes,
      )
      .slice(0, WAVE_DISPATCH_CONFIG.MAX_VISIBLE_BIDS);
  }, [activeDispatch]);

  const handleAcceptBid = async (bidId: string) => {
    if (!activeDispatch) return;
    setAcceptingBidId(bidId);
    setErrorMsg(null);
    try {
      const res = await postAcceptBid(
        activeDispatch.id,
        bidId,
        getDevTurnstileToken(),
      );
      setMatchedReveal(res);
      setActiveDispatch((prev) => (prev ? { ...prev, status: 'matched' } : prev));
      pushToast({
        tone: 'success',
        title: `Đã chốt ${res.provider.displayName}!`,
        description: 'Bấm "Reveal details" để mở SĐT và gọi ngay.',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chốt kèo thất bại.');
    } finally {
      setAcceptingBidId(null);
    }
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!textQuery.trim()) return;
    void startBroadcast({ inputMode: 'text', textQuery: textQuery.trim() });
  };

  return (
    <div className="min-h-[100dvh] pb-16">
      <AppHeader
        active="citizen"
        subtitle="Phát Sóng Nhu Cầu Ngược • 30 Giây Có Thợ Báo Giá"
      />

      <main className="mx-auto max-w-4xl space-y-5 px-3 pt-4 sm:px-4 sm:pt-5">
        {/* Location Strip */}
        <div className="bento-card flex flex-wrap items-center justify-between gap-2 rounded-[22px] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <MapPin className="h-4 w-4 text-fintech-cobalt" />
            <span>{locationLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUseGps}
              disabled={locatingGps}
              className="btn-cobalt inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold"
            >
              <Crosshair className="h-3.5 w-3.5" /> Định vị GPS
            </button>
            <button
              type="button"
              onClick={() => setShowLocModal(true)}
              className="btn-ceramic rounded-full px-3.5 py-1.5 text-xs font-bold"
            >
              Đổi tỉnh/khu vực
            </button>
          </div>
        </div>

        <CountdownProgressBar
          active={locatingGps}
          variant="compact"
          estimatedMs={2200}
          label="Đang định vị tọa độ GPS chính xác..."
        />

        {errorMsg && (
          <div className="bento-card flex items-center gap-2 rounded-2xl border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STATE C: MATCHED VIRTUAL CARD -> REVEAL DETAILS */}
        {matchedReveal && activeDispatch ? (
          <MatchedRevealCard
            matched={matchedReveal}
            category={activeDispatch.category}
            citizenCoords={coords}
            onStartNew={() => {
              setMatchedReveal(null);
              setActiveDispatch(null);
              setFallbackProviders([]);
              setTextQuery('');
            }}
          />
        ) : activeDispatch ? (
          /* STATE B: LIVE WAVE BROADCAST & REALTIME BIDS (0-30s) */
          <section data-testid="live-dispatch-panel" className="space-y-4">
            <div className="bento-shell rounded-[26px] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                        activeDispatch.status === 'fallback'
                          ? 'bg-amber-100 text-amber-900'
                          : activeDispatch.current_wave === 2
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-blue-50 text-fintech-cobalt-deep'
                      }`}
                    >
                      <Radio className="h-3.5 w-3.5 animate-pulse" />
                      {activeDispatch.status === 'fallback'
                        ? 'Hạ cánh an toàn • Đã ghi điểm nóng'
                        : activeDispatch.current_wave === 2
                          ? 'Đợt 2 • Mở rộng bán kính 5km'
                          : 'Đợt 1 • Phát sóng bán kính 2km'}
                    </span>

                    {recalledPrev && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700">
                        <History className="h-3.5 w-3.5" /> Ưu tiên thợ quen 5★
                      </span>
                    )}
                  </div>

                  <h2 className="mt-2.5 text-lg font-black tracking-tight text-slate-950">
                    {activeDispatch.clean_summary}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-slate-600">
                    Nhóm: <strong>{CATEGORY_BY_ID[activeDispatch.category].label}</strong> • Khiên
                    Giá chuẩn:{' '}
                    <span className="font-extrabold tabular-nums text-emerald-700">
                      {formatVnd(activeDispatch.price_shield_min)} –{' '}
                      {formatVnd(activeDispatch.price_shield_max)}
                    </span>
                  </p>
                </div>

                <div className="bento-card flex flex-col items-center rounded-2xl px-4 py-2.5 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Đếm ngược
                  </span>
                  <span
                    data-testid="wave-countdown-seconds"
                    className="text-2xl font-black tabular-nums text-fintech-cobalt-deep"
                  >
                    {secondsLeft}s
                  </span>
                </div>
              </div>

              {isWaveOpen && (
                <div className="mt-4">
                  <CountdownProgressBar
                    active
                    variant="compact"
                    estimatedMs={WAVE_DISPATCH_CONFIG.TOTAL_TIMEOUT_SEC * 1000}
                    label={
                      activeDispatch.current_wave === 1
                        ? 'Đang chờ thợ quanh 2km bấm báo giá 1 chạm (Supabase Realtime)...'
                        : 'Đang nới sóng Đợt 2 ra 5km tìm thêm báo giá tốt nhất...'
                    }
                  />
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-500">
                  Mã phiên: <code className="font-mono font-bold">{activeDispatch.id.slice(0, 8)}</code>
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void refreshActiveDispatch(activeDispatch.id)}
                    className="btn-ceramic rounded-full px-3.5 py-1.5 font-bold"
                  >
                    Cập nhật báo giá
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDispatch(null);
                      setFallbackProviders([]);
                    }}
                    className="btn-ceramic rounded-full px-3.5 py-1.5 font-bold text-rose-600"
                  >
                    Hủy phiên
                  </button>
                </div>
              </div>
            </div>

            <CountdownProgressBar
              active={Boolean(acceptingBidId)}
              variant="compact"
              estimatedMs={1500}
              label="Đang thực thi khóa kèo nguyên tử (FOR UPDATE) & mở thẻ Reveal Details..."
            />

            {/* LIVE BIDS STACK — Max 3 ultra-readable Quote Cards for all ages */}
            {topVisibleBids.length > 0 ? (
              <div className="space-y-3">
                <h3 className="px-1 text-sm font-black text-slate-950">
                  Báo giá vừa về ({topVisibleBids.length}/3 tốt nhất) — Bấm 1 nút để chốt:
                </h3>
                <div className="grid gap-3.5">
                  {topVisibleBids.map((bid) => {
                    const shield = evaluatePriceShield(
                      bid.quoted_price_vnd,
                      activeDispatch.price_shield_min,
                      activeDispatch.price_shield_max,
                    );
                    return (
                      <article
                        key={bid.id}
                        data-testid="live-bid-card"
                        className="bento-card flex flex-col gap-4 rounded-[24px] p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-extrabold ${
                                shield.isWithinShield
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              {shield.badgeLabel}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                              {bid.provider_type === 'micro_pro' ? 'Micro-Pro quanh nhà' : 'Trạm cố định'}
                            </span>
                            {bid.provider_verified && (
                              <span className="inline-flex items-center gap-0.5 text-xs font-bold text-fintech-cobalt-deep">
                                <BadgeCheck className="h-3.5 w-3.5" /> Uy tín {bid.provider_trust_score}/100
                              </span>
                            )}
                          </div>

                          <h4 className="text-lg font-black text-slate-950">{bid.provider_name}</h4>
                          <p className="text-xs font-semibold text-slate-600">
                            Cách bạn <strong>{formatDistanceVi(bid.distance_meters)}</strong> • Đã phục vụ{' '}
                            <strong>{bid.provider_jobs_nearby} nhà quanh đây</strong>
                            {bid.note ? ` • “${bid.note}”` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-bento-border pt-3 sm:border-t-0 sm:pt-0">
                          <div className="text-left sm:text-right">
                            <div className="text-2xl font-black tabular-nums text-slate-950">
                              {formatVnd(bid.quoted_price_vnd)}
                            </div>
                            <div className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                              <Clock className="h-3.5 w-3.5" /> {bid.eta_minutes} phút có mặt
                            </div>
                          </div>

                          <button
                            type="button"
                            data-testid="accept-bid-btn"
                            disabled={Boolean(acceptingBidId)}
                            onClick={() => void handleAcceptBid(bid.id)}
                            className="btn-obsidian min-h-[48px] rounded-full px-6 py-3 text-sm font-extrabold disabled:opacity-55"
                          >
                            Chốt Trạm Này
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : activeDispatch.status === 'fallback' ? (
              /* SAFE FALLBACK AFTER 30s WITH 0 BIDS */
              <div className="bento-card space-y-3 rounded-[24px] p-5">
                <h3 className="text-base font-black text-slate-950">
                  Chưa có báo giá trong 30 giây — Gợi ý 3 Trạm xác thực gần nhất:
                </h3>
                <p className="text-xs font-medium text-slate-600">
                  Hệ thống đã tự động ghi nhận khu vực này vào <strong>Bản đồ Nhu cầu Trống</strong>{' '}
                  để Admin Cần Thơ bổ sung thêm Micro-Pro trực chiến!
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {fallbackProviders.map((prov) => (
                    <div key={prov.id} className="bento-subcard rounded-2xl p-3.5 text-xs">
                      <div className="font-extrabold text-slate-950">{prov.display_name}</div>
                      <div className="mt-1 text-slate-600">{prov.address_text}</div>
                      <div className="mt-2 flex items-center justify-between font-bold text-emerald-700">
                        <span>{formatDistanceVi(prov.distance_meters)}</span>
                        <span>Uy tín {prov.trust_score}/100</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bento-card rounded-[24px] p-6 text-center text-xs font-semibold text-slate-600">
                Đang phát tín hiệu tới các Trạm &amp; Micro-Pro đang bật Trực chiến quanh bạn...
                <br />
                <span className="mt-1 inline-block text-[11px] text-slate-400">
                  (Mẹo thử nghiệm: mở thêm tab <code className="font-bold">/partner</code> để bấm gửi
                  báo giá 1 chạm và xem thẻ báo giá xuất hiện ngay tại đây!)
                </span>
              </div>
            )}
          </section>
        ) : (
          /* STATE A: ULTRA-SIMPLE 1-THUMB VOICE RADAR HERO */
          <section className="bento-shell space-y-6 rounded-[30px] p-6 sm:p-8">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3.5 py-1 text-xs font-extrabold text-fintech-cobalt-deep">
                <Sparkles className="h-3.5 w-3.5" /> Mạng lưới Phát Sóng Nhu Cầu Ngược
              </span>
              <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-4xl">
                Chạm Micro nói 1 câu — Thợ quanh bạn tự báo giá trong 30 giây
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-sm font-medium text-slate-600">
                Không cần gọi dò từng số điện thoại. Đối chiếu ngay <strong>Khiên Giá</strong>, xem
                phút tới và bấm 1 nút <strong>Chốt</strong>.
              </p>
            </div>

            <CountdownProgressBar
              active={broadcasting}
              estimatedMs={2400}
              label="Gemini Flash đang phân tích giọng nói & kích hoạt sóng Đợt 1 (2km)..."
              sublabel="Đang tra cứu Khiên Giá địa phương & gọi Top 5 Trạm trực chiến"
            />

            {/* Giant Thumb-Zone Voice Orb */}
            <div className="flex flex-col items-center py-2">
              <VoiceRecorderButton
                size="hero"
                disabled={broadcasting}
                onRecorded={(rec) =>
                  void startBroadcast({
                    inputMode: 'voice_opus',
                    audioBase64: rec.audioBase64,
                    audioMimeType: rec.mimeType,
                  })
                }
                onError={(msg) => setErrorMsg(msg)}
              />
            </div>

            {/* Contextual Memory Quick Recall Pill */}
            {savedFav && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    void startBroadcast({
                      inputMode: 'text',
                      textQuery: `Gọi lại anh thợ hôm trước (${savedFav.providerName})`,
                      preferredProviderId: savedFav.providerId,
                    })
                  }
                  className="btn-ceramic inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold text-emerald-700"
                >
                  <History className="h-4 w-4" />
                  Gọi lại thợ quen 5★: {savedFav.providerName}
                </button>
              </div>
            )}

            {/* 4 Big Quick Emergency Chips (Zero LLM latency!) */}
            <div className="space-y-2.5">
              <p className="text-center text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Hoặc chạm nhanh 1 trong 4 nhu cầu khẩn cấp
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {QUICK_EMERGENCY_CATEGORIES.map((cat) => {
                  const Icon = QUICK_ICONS[cat.id] ?? Wrench;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`quick-chip-${cat.id}`}
                      disabled={broadcasting}
                      onClick={() =>
                        void startBroadcast({
                          inputMode: 'quick_chip',
                          quickCategory: cat.id,
                          textQuery: cat.quickPromptSample,
                        })
                      }
                      className="bento-card group flex flex-col items-start rounded-[22px] p-4 text-left transition hover:-translate-y-0.5 hover:border-fintech-cobalt"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-fintech-cobalt transition group-hover:bg-fintech-cobalt group-hover:text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="mt-3 text-sm font-extrabold text-slate-950">
                        {cat.shortLabel}
                      </span>
                      <span className="mt-0.5 text-[11px] font-semibold tabular-nums text-emerald-700">
                        {formatVnd(cat.defaultShieldMinVnd)} – {formatVnd(cat.defaultShieldMaxVnd)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Text Input Fallback for noisy environments */}
            <form onSubmit={handleTextSubmit} className="flex flex-col gap-2 sm:flex-row">
              <input
                data-testid="voice-text-fallback-input"
                type="text"
                value={textQuery}
                onChange={(e) => setTextQuery(e.target.value)}
                placeholder="Chỗ ồn không tiện nói? Gõ ngắn: 'Xe bể bánh đường 30/4 Cần Thơ'..."
                className="bento-input flex-1 rounded-full px-5 py-3 text-sm font-medium"
              />
              <button
                type="submit"
                data-testid="voice-text-submit-btn"
                disabled={broadcasting || !textQuery.trim()}
                className="btn-obsidian inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> Phát sóng ngay
              </button>
            </form>
          </section>
        )}

        <AppInstallBanner />
      </main>

      {/* Custom Synchronized Modal: Province / Area Selector with Quick Search */}
      <AppModal
        open={showLocModal}
        onClose={() => setShowLocModal(false)}
        title="Chọn Khu Vực Phát Sóng"
        subtitle="Hỗ trợ định vị GPS hoặc tìm nhanh 34 tỉnh/thành không cần dấu"
        icon={<MapPin className="h-5 w-5 text-fintech-cobalt" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={handleUseGps}
            className="btn-cobalt flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-extrabold"
          >
            <Crosshair className="h-4 w-4" /> Lấy tọa độ GPS thiết bị ngay
          </button>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
              Chọn Tỉnh / Thành phố:
            </label>
            <SearchableSelect
              value={provinceCode}
              onChange={handleSelectProvince}
              options={PROVINCE_SELECT_OPTIONS}
              searchPlaceholder="Gõ: can tho, ho chi minh, ha noi..."
              ariaLabel="Chọn tỉnh thành phát sóng"
            />
          </div>
        </div>
      </AppModal>
    </div>
  );
}
