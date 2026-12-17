'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  buildQuickPricePresets,
  CAN_THO_CENTER,
  CATEGORY_BY_ID,
  DISPATCH_CATEGORIES,
  PROVINCE_BY_CODE,
  VIETNAM_34_PROVINCES,
  type DispatchCategoryId,
  type DispatchRecord,
  type ProviderPublicRecord,
} from '@tram-dan-sinh/shared';
import {
  BadgeCheck,
  Bell,
  Clock,
  Crosshair,
  Power,
  Radio,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  fetchLiveWaves,
  fetchPartnerProviders,
  patchPartnerDuty,
  postPartnerBid,
  postRegisterMicroPro,
} from '@/lib/api-client';
import { formatVnd } from '@/lib/device';
import { getSupabaseBrowserClient } from '@/lib/supabase-browser';
import { AppHeader } from '@/components/AppHeader';
import { AppInstallBanner } from '@/components/AppInstallHub';
import { AppModal } from '@/components/ui/AppModal';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { usePagination } from '@/components/ui/use-pagination';
import { useToast } from '@/components/ui/ToastProvider';

const ETA_PRESETS = [5, 10, 15, 20] as const;

const PROVINCE_OPTIONS: SelectOption[] = VIETNAM_34_PROVINCES.map((p) => ({
  value: p.code,
  label: p.name,
  searchText: `${p.name} ${p.slug} ${p.code}`,
}));

const TYPE_OPTIONS: SelectOption[] = [
  { value: 'micro_pro', label: 'Micro-Pro (Tay nghề quanh nhà)', sublabel: 'Rảnh giờ nào bật trực chiến giờ đó' },
  { value: 'fixed_anchor', label: 'Trạm Cố Định (Tiệm / Xưởng)', sublabel: 'Có mặt bằng & đội thợ cố định' },
];

function playIncomingWaveChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // Ignore autoplay restriction
  }
}

export default function PartnerBentoHubPage() {
  const { pushToast } = useToast();

  const [providers, setProviders] = useState<ProviderPublicRecord[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [liveWaves, setLiveWaves] = useState<DispatchRecord[]>([]);
  const [busyLabel, setBusyLabel] = useState<string | null>('Đang đồng bộ hộp sóng trực tiếp...');

  // Per-dispatch 1-tap quote selection (zero keyboard typing!)
  const [priceDrafts, setPriceDrafts] = useState<Record<string, number>>({});
  const [etaDrafts, setEtaDrafts] = useState<Record<string, number>>({});
  const [submittingWaveId, setSubmittingWaveId] = useState<string | null>(null);

  // Micro-Pro 2-minute Registration Modal
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [regName, setRegName] = useState('');
  const [regType, setRegType] = useState<'micro_pro' | 'fixed_anchor'>('micro_pro');
  const [regCats, setRegCats] = useState<DispatchCategoryId[]>(['vehicle_rescue']);
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regProvince, setRegProvince] = useState('CT');
  const [regCccd4, setRegCccd4] = useState('');

  const knownWaveIdsRef = useRef<Set<string>>(new Set());

  const loadHub = useCallback(
    async (silent = false) => {
      if (!silent) setBusyLabel('Đang đồng bộ Trạm & Hộp sóng Realtime...');
      try {
        const [provList, waves] = await Promise.all([
          fetchPartnerProviders(),
          fetchLiveWaves(),
        ]);
        setProviders(provList);
        setSelectedProviderId((prev) => prev || provList[0]?.id || '');

        // Play alert chime when brand-new wave arrives
        const hasBrandNew =
          knownWaveIdsRef.current.size > 0 &&
          waves.some((w) => !knownWaveIdsRef.current.has(w.id));
        if (hasBrandNew) {
          playIncomingWaveChime();
          pushToast({
            tone: 'info',
            title: 'Có sóng nhu cầu mới quanh bạn!',
            description: 'Chạm chọn giá gợi ý + phút tới để gửi báo giá 1 chạm.',
          });
        }
        knownWaveIdsRef.current = new Set(waves.map((w) => w.id));
        setLiveWaves(waves);
      } catch (err) {
        if (!silent) {
          pushToast({
            tone: 'error',
            title: 'Không tải được dữ liệu đối tác',
            description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
          });
        }
      } finally {
        setBusyLabel(null);
      }
    },
    [pushToast],
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await loadHub(true);
    };
    void init();
    const sb = getSupabaseBrowserClient();
    const channel = sb
      ? sb
          .channel('tramds-partner-live-waves')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'tramds_dispatches' },
            () => void loadHub(true),
          )
          .subscribe()
      : null;

    const timer = window.setInterval(() => void loadHub(true), 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
      if (sb && channel) void sb.removeChannel(channel);
    };
  }, [loadHub]);

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) ?? providers[0] ?? null,
    [providers, selectedProviderId],
  );

  const providerOptions: SelectOption[] = useMemo(
    () =>
      providers.map((p) => ({
        value: p.id,
        label: p.display_name,
        sublabel: `${p.provider_type === 'micro_pro' ? 'Micro-Pro' : 'Trạm cố định'} • ${p.is_on_duty ? 'Đang trực chiến' : 'Tạm nghỉ'}`,
        searchText: `${p.display_name} ${p.address_text}`,
      })),
    [providers],
  );

  const wavesPage = usePagination(liveWaves, 5);

  const handleToggleDuty = async (withGps = false) => {
    if (!activeProvider) return;
    setBusyLabel(
      withGps
        ? 'Đang cập nhật GPS mới & bật Trực chiến...'
        : 'Đang đồng bộ công tắc Trực chiến...',
    );

    const runUpdate = async (lat?: number, lng?: number) => {
      try {
        const nextDuty = withGps ? true : !activeProvider.is_on_duty;
        const updated = await patchPartnerDuty({
          providerId: activeProvider.id,
          isOnDuty: nextDuty,
          lat,
          lng,
        });
        setProviders((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        pushToast({
          tone: updated.is_on_duty ? 'success' : 'info',
          title: updated.is_on_duty
            ? 'Đã BẬT Trực chiến — Sẵn sàng nhận sóng!'
            : 'Đã chuyển sang Tạm nghỉ',
          description: updated.display_name,
        });
      } catch (err) {
        pushToast({
          tone: 'error',
          title: 'Lỗi cập nhật trạng thái',
          description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
        });
      } finally {
        setBusyLabel(null);
      }
    };

    if (withGps && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => void runUpdate(pos.coords.latitude, pos.coords.longitude),
        () => void runUpdate(),
        { enableHighAccuracy: true, timeout: 5000 },
      );
      return;
    }

    await runUpdate();
  };

  const handleSubmitQuickBid = async (wave: DispatchRecord) => {
    if (!activeProvider) return;
    const presets = buildQuickPricePresets(wave.price_shield_min, wave.price_shield_max);
    const quotedPriceVnd = priceDrafts[wave.id] ?? presets[1] ?? wave.price_shield_min;
    const etaMinutes = etaDrafts[wave.id] ?? 10;

    setSubmittingWaveId(wave.id);
    try {
      await postPartnerBid(wave.id, {
        providerId: activeProvider.id,
        quotedPriceVnd,
        etaMinutes,
        note: `Có mặt sau ${etaMinutes} phút — báo đúng Khiên Giá`,
      });
      pushToast({
        tone: 'success',
        title: `Đã gửi báo giá ${formatVnd(quotedPriceVnd)} (${etaMinutes}p)!`,
        description: 'Báo giá đã hiển thị tức thì trên máy của người dân.',
      });
      await loadHub(true);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Chưa gửi được báo giá',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setSubmittingWaveId(null);
    }
  };

  const handleRegisterMicroPro = async (e: FormEvent) => {
    e.preventDefault();
    setBusyLabel('Đang gửi hồ sơ đăng ký Micro-Pro (xác thực CCCD)...');
    const prov = PROVINCE_BY_CODE[regProvince] ?? PROVINCE_BY_CODE.CT!;
    try {
      const res = await postRegisterMicroPro({
        displayName: regName,
        providerType: regType,
        categories: regCats,
        plainPhone: regPhone,
        addressText: regAddress,
        provinceCode: regProvince,
        lat: prov.centerLat || CAN_THO_CENTER.lat,
        lng: prov.centerLng || CAN_THO_CENTER.lng,
        serviceRadiusMeters: 3500,
        cccdLast4: regCccd4 || undefined,
      });
      setShowRegisterModal(false);
      setRegName('');
      setRegPhone('');
      setRegAddress('');
      setRegCccd4('');
      pushToast({ tone: 'success', title: 'Đăng ký thành công!', description: res.message });
      await loadHub(true);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Đăng ký thất bại',
        description: err instanceof Error ? err.message : 'Kiểm tra lại thông tin.',
      });
    } finally {
      setBusyLabel(null);
    }
  };

  return (
    <div className="min-h-[100dvh] pb-16">
      <AppHeader
        active="partner"
        subtitle="Partner & Micro-Pro Hub • Bật Trực Chiến & Báo Giá 1 Chạm"
      />

      <main className="mx-auto max-w-5xl space-y-5 px-3 pt-4 sm:px-4">
        <CountdownProgressBar
          active={Boolean(busyLabel)}
          estimatedMs={1800}
          label={busyLabel ?? 'Đang xử lý...'}
        />

        {/* Top Partner Control Bento */}
        <section className="bento-shell rounded-[28px] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-black tracking-tight text-slate-950">
                Công Tắc Trực Chiến &amp; Hộp Sóng Nhu Cầu
              </h1>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                Rảnh giờ nào bật Trực chiến giờ đó — nhận sóng bán kính 2–5km và báo giá 1 chạm.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowRegisterModal(true)}
                className="btn-cobalt inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
              >
                <UserPlus className="h-3.5 w-3.5" /> Đăng ký Micro-Pro (2 phút)
              </button>
              <button
                type="button"
                onClick={() => void loadHub(false)}
                className="btn-ceramic inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Làm mới
              </button>
            </div>
          </div>

          {activeProvider && (
            <div className="mt-5 grid gap-4 md:grid-cols-[1fr_280px]">
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Chọn tài khoản Trạm / Micro-Pro (có tìm nhanh):
                  </label>
                  <SearchableSelect
                    value={activeProvider.id}
                    onChange={setSelectedProviderId}
                    options={providerOptions}
                    searchPlaceholder="Tìm nhanh tên Trạm, thợ..."
                    ariaLabel="Chọn hồ sơ đối tác"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="bento-card rounded-2xl p-3">
                    <div className="text-[11px] font-semibold text-slate-500">Điểm Uy tín</div>
                    <div className="mt-0.5 text-xl font-black tabular-nums text-emerald-700">
                      {activeProvider.trust_score}/100
                    </div>
                  </div>
                  <div className="bento-card rounded-2xl p-3">
                    <div className="text-[11px] font-semibold text-slate-500">Tỷ lệ nhận kèo</div>
                    <div className="mt-0.5 text-xl font-black tabular-nums text-fintech-cobalt-deep">
                      {Math.round(activeProvider.acceptance_rate * 100)}%
                    </div>
                  </div>
                  <div className="bento-card rounded-2xl p-3">
                    <div className="text-[11px] font-semibold text-slate-500">Tốc độ trung bình</div>
                    <div className="mt-0.5 text-xl font-black tabular-nums text-slate-950">
                      {activeProvider.median_eta_min}p
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2.5">
                <button
                  type="button"
                  data-testid="partner-onduty-toggle"
                  onClick={() => void handleToggleDuty(false)}
                  className={`flex min-h-[86px] flex-col items-center justify-center rounded-[22px] px-4 py-4 font-black transition ${
                    activeProvider.is_on_duty ? 'btn-emerald' : 'btn-obsidian'
                  }`}
                >
                  <span className="flex items-center gap-2 text-base">
                    <Power className="h-5 w-5" />
                    {activeProvider.is_on_duty ? 'ĐANG TRỰC CHIẾN' : 'ĐANG TẠM NGHỈ'}
                  </span>
                  <span className="mt-1 text-[11px] font-medium opacity-90">
                    Chạm để đổi trạng thái ngay
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleDuty(true)}
                  className="btn-ceramic inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold text-fintech-cobalt-deep"
                >
                  <Crosshair className="h-3.5 w-3.5" /> Cập nhật GPS hiện tại (Micro-Pro)
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Live Incoming Waves Inbox — 1-Tap Bidding (Zero Keyboard!) */}
        <section className="bento-shell space-y-4 rounded-[28px] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-black text-slate-950">
              <Bell className="h-5 w-5 text-fintech-cobalt" />
              Hộp Sóng Đang Phát Quanh Bạn ({liveWaves.length})
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-700">
              <Radio className="h-3 w-3 animate-pulse" /> Realtime Live
            </span>
          </div>

          <CountdownProgressBar
            active={Boolean(submittingWaveId)}
            variant="compact"
            estimatedMs={1400}
            label="Đang bắn báo giá 1 chạm tới màn hình người dân..."
          />

          {liveWaves.length === 0 ? (
            <div className="bento-card rounded-[22px] p-8 text-center text-xs font-semibold text-slate-500">
              Hiện chưa có phiên phát sóng mới. Giữ trạng thái <strong>Đang Trực chiến</strong> để
              nhận chuông báo ngay khi có cư dân cần gấp quanh bạn!
            </div>
          ) : (
            <>
              <div className="space-y-3.5">
                {wavesPage.pageItems.map((wave) => {
                  const presets = buildQuickPricePresets(
                    wave.price_shield_min,
                    wave.price_shield_max,
                  );
                  const chosenPrice = priceDrafts[wave.id] ?? presets[1] ?? wave.price_shield_min;
                  const chosenEta = etaDrafts[wave.id] ?? 10;
                  const alreadyBid = Boolean(
                    activeProvider && wave.bids.some((b) => b.provider_id === activeProvider.id),
                  );

                  return (
                    <article
                      key={wave.id}
                      data-testid="partner-wave-card"
                      className="bento-card space-y-3.5 rounded-[22px] p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-extrabold text-fintech-cobalt-deep">
                              {CATEGORY_BY_ID[wave.category].shortLabel}
                            </span>
                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800">
                              Đợt {wave.current_wave}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-emerald-700">
                              <ShieldCheck className="h-3 w-3" /> Khiên Giá:{' '}
                              {formatVnd(wave.price_shield_min)} – {formatVnd(wave.price_shield_max)}
                            </span>
                          </div>
                          <h3 className="mt-2 text-base font-black text-slate-950">
                            {wave.clean_summary}
                          </h3>
                        </div>
                        <span className="text-xs font-bold text-slate-500">
                          Đã có {wave.bids.length} báo giá
                        </span>
                      </div>

                      {alreadyBid ? (
                        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-800">
                          <BadgeCheck className="h-4 w-4" /> Bạn đã gửi báo giá cho phiên này — đang
                          chờ người dân bấm Chốt!
                        </div>
                      ) : (
                        <div className="bento-subcard space-y-3 rounded-2xl p-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-extrabold text-slate-600">
                              1. Chọn giá chuẩn Khiên Giá:
                            </span>
                            {presets.map((price) => (
                              <button
                                key={price}
                                type="button"
                                onClick={() =>
                                  setPriceDrafts((prev) => ({ ...prev, [wave.id]: price }))
                                }
                                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold tabular-nums transition ${
                                  chosenPrice === price ? 'btn-cobalt' : 'btn-ceramic'
                                }`}
                              >
                                {formatVnd(price)}
                              </button>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-600">
                                <Clock className="h-3.5 w-3.5" /> 2. Phút tới:
                              </span>
                              {ETA_PRESETS.map((eta) => (
                                <button
                                  key={eta}
                                  type="button"
                                  onClick={() =>
                                    setEtaDrafts((prev) => ({ ...prev, [wave.id]: eta }))
                                  }
                                  className={`rounded-full px-3 py-1.5 text-xs font-extrabold tabular-nums transition ${
                                    chosenEta === eta ? 'btn-obsidian' : 'btn-ceramic'
                                  }`}
                                >
                                  {eta} phút
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              data-testid="partner-submit-bid-btn"
                              disabled={Boolean(submittingWaveId)}
                              onClick={() => void handleSubmitQuickBid(wave)}
                              className="btn-emerald rounded-full px-5 py-2.5 text-xs font-extrabold disabled:opacity-50"
                            >
                              Gửi báo giá {formatVnd(chosenPrice)} ({chosenEta}p)
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              <PaginationBar
                totalItems={wavesPage.totalItems}
                page={wavesPage.page}
                pageSize={wavesPage.pageSize}
                onPageChange={wavesPage.setPage}
                onPageSizeChange={wavesPage.setPageSize}
              />
            </>
          )}
        </section>

        <AppInstallBanner />
      </main>

      {/* 2-Minute Micro-Pro Registration Modal */}
      <AppModal
        open={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        title="Đăng Ký Trạm / Micro-Pro Quanh Nhà"
        subtitle="Hoàn tất trong 2 phút • Admin Địa bàn xác thực CCCD và kích hoạt trực chiến"
        icon={<UserPlus className="h-5 w-5 text-fintech-cobalt" />}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleRegisterMicroPro(e)} className="space-y-3 text-xs">
          <input
            required
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            placeholder="Tên thợ / Tên tiệm (VD: Anh Minh Micro-Pro Sửa Xe Ninh Kiều)"
            className="bento-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
          />

          <SearchableSelect
            value={regType}
            onChange={(v) => setRegType(v as 'micro_pro' | 'fixed_anchor')}
            options={TYPE_OPTIONS}
            searchPlaceholder="Tìm loại hình..."
            ariaLabel="Chọn mô hình đối tác"
          />

          <div>
            <p className="mb-1.5 font-bold text-slate-700">Chọn tay nghề phục vụ:</p>
            <div className="flex flex-wrap gap-1.5">
              {DISPATCH_CATEGORIES.map((c) => {
                const active = regCats.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setRegCats((prev) =>
                        prev.includes(c.id)
                          ? prev.length > 1
                            ? prev.filter((x) => x !== c.id)
                            : prev
                          : [...prev, c.id],
                      )
                    }
                    className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${
                      active ? 'btn-cobalt' : 'btn-ceramic'
                    }`}
                  >
                    {c.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              required
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="SĐT (mã hóa AES-256-GCM)"
              className="bento-input rounded-2xl px-3.5 py-2.5 font-semibold"
            />
            <input
              value={regCccd4}
              maxLength={4}
              onChange={(e) => setRegCccd4(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="4 số cuối CCCD (đối chiếu)"
              className="bento-input rounded-2xl px-3.5 py-2.5 font-semibold tabular-nums"
            />
          </div>

          <input
            required
            value={regAddress}
            onChange={(e) => setRegAddress(e.target.value)}
            placeholder="Địa chỉ khu vực hoạt động..."
            className="bento-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
          />

          <SearchableSelect
            value={regProvince}
            onChange={setRegProvince}
            options={PROVINCE_OPTIONS}
            searchPlaceholder="Tìm nhanh 34 tỉnh/thành..."
            ariaLabel="Chọn tỉnh thành hoạt động"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowRegisterModal(false)}
              className="btn-ceramic rounded-full px-4 py-2 font-bold"
            >
              Hủy
            </button>
            <button type="submit" className="btn-cobalt rounded-full px-5 py-2 font-bold">
              Gửi hồ sơ duyệt CCCD
            </button>
          </div>
        </form>
      </AppModal>
    </div>
  );
}
