'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  CAN_THO_CENTER,
  CATEGORY_BY_ID,
  STATION_CATEGORIES,
  type StationCategoryId,
  type StationPublicRecord,
  type VoiceResolveResponse,
} from '@tram-dan-sinh/shared';
import {
  Check,
  Crosshair,
  Flame,
  KeyRound,
  List,
  Map as MapIcon,
  MapPin,
  Pill,
  Radio,
  Search,
  Send,
  Sparkles,
  Utensils,
  Wrench,
  Zap,
} from 'lucide-react';
import { FALLBACK_WARDS } from '@/lib/fallback-data';
import { postVoiceResolve } from '@/lib/api-client';
import { AppHeader } from './AppHeader';
import { AppInstallBanner, useAppInstall } from './AppInstallHub';
import { VoiceRecorderButton } from './VoiceRecorderButton';
import { StationsMap } from './StationsMap';
import { StationCard } from './StationCard';
import { AppModal } from '@/components/ui/AppModal';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { LuminousRing } from '@/components/ui/LuminousRing';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { usePagination } from '@/components/ui/use-pagination';
import { normalizeVi } from '@/components/ui/normalize-vi';
import { useToast } from '@/components/ui/ToastProvider';

interface VoiceHomeWorkspaceProps {
  initialStations: StationPublicRecord[];
}

function getDefaultTurnstileToken(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()
    ? ''
    : `dev-turnstile-${Date.now()}`;
}

const CATEGORY_ICONS: Record<StationCategoryId, typeof Wrench> = {
  vehicle_rescue: Wrench,
  electrical_ac: Zap,
  lock_drain: KeyRound,
  night_pharmacy: Pill,
  gas_water_essentials: Flame,
  late_night_food_services: Utensils,
};

const WARD_SELECT_OPTIONS: SelectOption[] = FALLBACK_WARDS.map((w) => ({
  value: w.id,
  label: `${w.name}, ${w.province_name}`,
  sublabel: `Địa bàn cũ: ${w.legacy_names.slice(0, 3).join(', ')}`,
  searchText: `${w.name} ${w.province_name} ${w.legacy_names.join(' ')}`,
}));

const CATEGORY_FILTER_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Tất cả 6 nhóm dịch vụ', sublabel: 'Hiển thị toàn bộ Trạm quanh đây' },
  ...STATION_CATEGORIES.map((c) => ({
    value: c.id,
    label: c.shortLabel,
    sublabel: c.typicalPriceRange,
    searchText: `${c.label} ${c.description}`,
  })),
];

export function VoiceHomeWorkspace({ initialStations }: VoiceHomeWorkspaceProps) {
  const { pushToast } = useToast();
  const { openInstallModal } = useAppInstall();

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: CAN_THO_CENTER.lat,
    lng: CAN_THO_CENTER.lng,
  });
  const [selectedWardId, setSelectedWardId] = useState<string>(FALLBACK_WARDS[0]?.id ?? '');
  const [locationLabel, setLocationLabel] = useState<string>(CAN_THO_CENTER.label);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  const [textQuery, setTextQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('Gemini Flash đang phân tích nhu cầu...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [listSearch, setListSearch] = useState('');

  const [resolveResult, setResolveResult] = useState<VoiceResolveResponse | null>(null);
  const [stations, setStations] = useState<StationPublicRecord[]>(initialStations);
  const [pendingSlots, setPendingSlots] = useState<Record<string, string>>({});
  const [callerPhone, setCallerPhone] = useState('');

  const filteredStations = useMemo(() => {
    const q = normalizeVi(listSearch);
    return stations.filter((st) => {
      if (categoryFilter !== 'all' && st.category !== categoryFilter) return false;
      if (!q) return true;
      return normalizeVi(
        `${st.display_name} ${st.address_text} ${CATEGORY_BY_ID[st.category].label} ${st.price_note ?? ''}`,
      ).includes(q);
    });
  }, [stations, categoryFilter, listSearch]);

  const pagination = usePagination(filteredStations, 5);

  const tier1Count = useMemo(
    () => stations.filter((s) => s.tier === 'verified_anchor').length,
    [stations],
  );
  const onDutyCount = useMemo(
    () => stations.filter((s) => s.is_on_duty).length,
    [stations],
  );

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setShowLocationModal(true);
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
        setShowLocationModal(false);
        pushToast({
          tone: 'success',
          title: 'Đã định vị tọa độ GPS của bạn',
          description: 'Danh sách Trạm Neo 3km sẽ ưu tiên vị trí gần bạn nhất.',
        });
      },
      () => {
        setLocatingGps(false);
        setShowLocationModal(true);
        pushToast({
          tone: 'info',
          title: 'Chưa lấy được GPS tự động',
          description: 'Vui lòng chọn nhanh phường/xã bên dưới.',
        });
      },
      { enableHighAccuracy: true, timeout: 6500 },
    );
  };

  const handleSelectWard = (wardId: string) => {
    const w = FALLBACK_WARDS.find((item) => item.id === wardId);
    if (!w) return;
    setSelectedWardId(w.id);
    setCoords({ lat: w.center_lat, lng: w.center_lng });
    setLocationLabel(`${w.name}, ${w.province_name}`);
    setShowLocationModal(false);
    pushToast({
      tone: 'success',
      title: `Đã chuyển vùng về ${w.name}`,
      description: `${w.province_name} • Sẵn sàng tìm Trạm gần bạn.`,
    });
  };

  const runVoiceResolve = async (params: {
    inputMode: 'voice_opus' | 'text' | 'quick_chip';
    audioBase64?: string;
    audioMimeType?: string;
    textQuery?: string;
    quickCategory?: StationCategoryId;
    confirmedSlots?: Record<string, string>;
    skipClarification?: boolean;
  }) => {
    setLoading(true);
    setErrorMsg(null);
    setLoadingStage(
      params.inputMode === 'voice_opus'
        ? 'Gemini Flash đang nhận diện giọng nói & khớp Trạm PostGIS...'
        : params.inputMode === 'quick_chip'
          ? 'Đang quét Trạm Neo 2 tầng quanh tọa độ GPS...'
          : 'Đang phân tích nhu cầu & sắp xếp Trạm uy tín gần nhất...',
    );

    try {
      const turnstileToken = getDefaultTurnstileToken();

      const res = await postVoiceResolve({
        inputMode: params.inputMode,
        audioBase64: params.audioBase64,
        audioMimeType: params.audioMimeType ?? 'audio/webm;codecs=opus',
        textQuery: params.textQuery,
        quickCategory: params.quickCategory,
        lat: coords.lat,
        lng: coords.lng,
        maxRadiusMeters: 6000,
        confirmedSlots: params.confirmedSlots ?? {},
        callerPhoneConfirm: callerPhone.trim() || undefined,
        skipClarification: params.skipClarification ?? false,
        turnstileToken,
      });

      setResolveResult(res);
      if (res.status === 'matched') {
        setStations(res.stations);
        setCategoryFilter('all');
        pagination.setPage(1);
        setPendingSlots({});
      } else {
        setPendingSlots(res.extractedSlots);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xử lý yêu cầu lúc này.');
    } finally {
      setLoading(false);
    }
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!textQuery.trim()) return;
    void runVoiceResolve({ inputMode: 'text', textQuery: textQuery.trim() });
  };

  const handleConfirmSlotFilling = () => {
    if (!resolveResult) return;
    void runVoiceResolve({
      inputMode: 'text',
      textQuery: resolveResult.transcript,
      quickCategory: resolveResult.category,
      confirmedSlots: pendingSlots,
      skipClarification: true,
    });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col pb-44 sm:pb-40">
      <AppHeader active="home" subtitle="Voice-First • Trạm Neo 2 Tầng TP. Cần Thơ" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-3 pt-4 sm:px-4 sm:pt-5">
        {/* HERO BENTO PANEL — Directly inspired by Reference Luminous Frost Layout */}
        <section className="glass-panel rounded-[30px] p-5 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-[1.25fr_0.9fr] lg:items-center">
            {/* Left Hero Column: Crisp Title + 3 Signature Luminous Action Pills */}
            <div className="space-y-4">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-[11px] font-extrabold text-luminous-violet shadow-xs ring-1 ring-white">
                  <Radio className="h-3.5 w-3.5 text-teal-600" />
                  <span>{locationLabel}</span>
                </div>
                <h1 className="mt-2.5 text-2xl font-black leading-tight tracking-tight text-slate-950 sm:text-3xl">
                  Cần hỗ trợ dân sinh?
                  <span className="block bg-gradient-to-r from-luminous-violet via-purple-600 to-teal-600 bg-clip-text text-transparent">
                    Chạm Micro nói 1 câu là có Trạm gần nhất
                  </span>
                </h1>
                <p className="mt-1.5 max-w-xl text-xs font-medium leading-relaxed text-slate-600 sm:text-sm">
                  Kết nối tức thì 6 nhóm dịch vụ cấp thiết (cứu hộ xe, điện nước, thợ khóa, nhà
                  thuốc đêm...) với điểm Trust Score minh bạch &amp; khung giá niêm yết.
                </p>
              </div>

              {/* 3 Luminous Action Pills (Violet • Aqua • Frosted Pearl — straight from reference!) */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleUseGps}
                  disabled={locatingGps}
                  className="btn-luminous-violet inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold sm:text-sm"
                >
                  <Crosshair className="h-4 w-4" />
                  {locatingGps ? 'Đang định vị GPS...' : 'Định vị quanh tôi'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowLocationModal(true)}
                  className="btn-luminous-aqua inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold sm:text-sm"
                >
                  <MapPin className="h-4 w-4" /> Chọn phường thủ công
                </button>

                <button
                  type="button"
                  onClick={() => openInstallModal('homepage')}
                  className="btn-luminous-pearl inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold sm:text-sm"
                >
                  <Sparkles className="h-4 w-4 text-luminous-violet" /> Lưu Trang chủ
                </button>
              </div>

              <CountdownProgressBar
                active={locatingGps}
                variant="compact"
                estimatedMs={2500}
                label="Đang xác định tọa độ GPS chính xác..."
              />
            </div>

            {/* Right Bento Column: Signature Gradient Ring Card + Dual-Circle Capsule */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
              <div className="glass-card flex flex-col items-center justify-center rounded-[24px] p-4 text-center">
                <p className="mb-2 text-xs font-extrabold text-slate-800">Độ phủ Trạm Tầng 1</p>
                <LuminousRing
                  value={tier1Count}
                  max={Math.max(1, stations.length)}
                  size={92}
                  strokeWidth={7.5}
                  centerLabel={`${tier1Count} / ${stations.length}`}
                  subLabel="Xác thực"
                />
              </div>

              <div className="flex flex-col justify-between gap-3">
                {/* Dual Glowing Orbs Capsule (exact reference motif!) */}
                <div className="glass-card flex items-center justify-center gap-2 rounded-[24px] px-3 py-4">
                  <div className="flex flex-col items-center">
                    <span className="btn-luminous-violet flex h-11 w-11 items-center justify-center rounded-full text-sm font-black tabular-nums">
                      {onDutyCount}
                    </span>
                    <span className="mt-1 text-[10px] font-bold text-slate-600">Trực chiến</span>
                  </div>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-xs font-black text-slate-900 shadow-xs">
                    +
                  </span>
                  <div className="flex flex-col items-center">
                    <span className="btn-luminous-aqua flex h-11 w-11 items-center justify-center rounded-full text-sm font-black tabular-nums">
                      {stations.length - tier1Count}
                    </span>
                    <span className="mt-1 text-[10px] font-bold text-slate-600">Tham khảo</span>
                  </div>
                </div>

                <div className="glass-row rounded-[20px] px-3.5 py-2.5 text-center">
                  <div className="text-[11px] font-bold text-slate-500">Chống cào SĐT &amp; Bot</div>
                  <div className="mt-0.5 text-xs font-black text-teal-700">
                    VAD + Turnstile + AES-256
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile / Tablet App Install & Homepage Encouragement Banner (Iridescent "Our Goal" card) */}
        <AppInstallBanner />

        {/* Live Countdown Progress Bar for Voice AI / Quick Chip / Slot-Filling */}
        <CountdownProgressBar
          active={loading}
          estimatedMs={3000}
          label={loadingStage}
          sublabel="Hệ thống đang tính khoảng cách PostGIS & xếp hạng Trust Score"
        />

        {errorMsg && (
          <div className="glass-card rounded-[22px] border-rose-200 bg-rose-50/85 px-4 py-3 text-xs font-extrabold text-rose-800">
            {errorMsg}
          </div>
        )}

        {/* Layer-2 Progressive Slot-Filling Card */}
        {resolveResult?.status === 'needs_clarification' && (
          <section
            data-testid="slot-filling-card"
            className="glass-panel rounded-[28px] p-5 ring-2 ring-luminous-violet/40"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold text-luminous-violet">
              <span className="icon-orb-violet flex h-7 w-7 items-center justify-center rounded-full">
                <Sparkles className="h-4 w-4" />
              </span>
              <span>
                Đã hiểu: &ldquo;{resolveResult.transcript}&rdquo; (
                {CATEGORY_BY_ID[resolveResult.category].label})
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-slate-600">
              Chọn nhanh 1–2 ý dưới đây để Trạm Dân Sinh điều phối đúng thợ gần nhất:
            </p>

            <div className="mt-4 space-y-4">
              {resolveResult.clarificationQuestions.map((q) => (
                <div key={q.slotKey}>
                  <p className="text-sm font-extrabold text-slate-950">{q.question}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setPendingSlots((prev) => ({ ...prev, [q.slotKey]: opt }))
                        }
                        className={`rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                          pendingSlots[q.slotKey] === opt
                            ? 'btn-luminous-violet'
                            : 'btn-luminous-pearl'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div>
                <label className="text-xs font-extrabold text-slate-700">
                  SĐT xác nhận nhận hỗ trợ (tùy chọn — giúp thợ gọi lại nhanh):
                </label>
                <input
                  type="tel"
                  value={callerPhone}
                  onChange={(e) => setCallerPhone(e.target.value)}
                  placeholder="VD: 0907xxxxxx"
                  className="glass-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm"
                />
              </div>

              <button
                type="button"
                data-testid="confirm-slot-btn"
                disabled={loading}
                onClick={handleConfirmSlotFilling}
                className="btn-luminous-aqua w-full rounded-full py-3 text-sm font-extrabold disabled:opacity-60"
              >
                {loading ? 'Đang khớp Trạm gần nhất...' : 'Xác nhận & Xem Trạm Gần Nhất Ngay'}
              </button>
            </div>
          </section>
        )}

        {/* 6 Quick Emergency Category Rows (Reference Luminous Horizontal Pill Rows!) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">
              Chọn nhanh 1 trong 6 nhóm nhu cầu cấp thiết
            </h2>
            <span className="text-[11px] font-bold text-luminous-violet">Khớp tức thì 0 độ trễ</span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {STATION_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id];
              const isActive = resolveResult?.category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`quick-chip-${cat.id}`}
                  onClick={() =>
                    void runVoiceResolve({
                      inputMode: 'quick_chip',
                      quickCategory: cat.id,
                      textQuery: cat.label,
                      skipClarification: true,
                    })
                  }
                  className={`glass-row group flex items-center justify-between gap-2.5 rounded-full px-3 py-2.5 text-left transition hover:-translate-y-0.5 ${
                    isActive ? 'ring-2 ring-luminous-violet/60' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="icon-orb-violet flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-900 transition group-hover:scale-105">
                      <Icon className="h-4 w-4 text-luminous-violet" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-slate-950">
                        {cat.shortLabel}
                      </div>
                      <div className="truncate text-[11px] font-semibold text-slate-500">
                        {cat.typicalPriceRange}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition ${
                      isActive
                        ? 'btn-luminous-violet'
                        : 'border border-white/90 bg-white/75 text-slate-400 group-hover:border-violet-300 group-hover:text-luminous-violet'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Matched Results Section + Quick Searchable Filter + View Toggle + Pure-Number Pagination */}
        <section className="space-y-3.5">
          <div className="glass-card flex flex-col gap-3 rounded-[24px] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-black tracking-tight text-slate-950">
                {resolveResult?.status === 'matched'
                  ? `Kết quả: ${CATEGORY_BY_ID[resolveResult.category].label} (${filteredStations.length} Trạm)`
                  : `Trạm Neo Quanh Cần Thơ (${filteredStations.length})`}
              </h2>
              {resolveResult?.unmetDemandLogged && (
                <p className="mt-1 text-xs font-extrabold text-amber-800">
                  Khu vực này chưa có Trạm Tầng 1 — Hệ thống đã ghi nhận vào Bản đồ Nhu cầu Trống!
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[165px] flex-1 sm:w-48 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-luminous-violet" />
                <input
                  type="text"
                  value={listSearch}
                  onChange={(e) => {
                    setListSearch(e.target.value);
                    pagination.setPage(1);
                  }}
                  placeholder="Lọc nhanh tên, đường..."
                  className="glass-input w-full rounded-full py-1.5 pl-8 pr-3 text-xs font-semibold"
                />
              </div>

              <div className="w-44">
                <SearchableSelect
                  value={categoryFilter}
                  onChange={(val) => {
                    setCategoryFilter(val);
                    pagination.setPage(1);
                  }}
                  options={CATEGORY_FILTER_OPTIONS}
                  size="sm"
                  searchPlaceholder="Tìm nhanh dịch vụ..."
                  ariaLabel="Lọc theo nhóm dịch vụ"
                />
              </div>

              <div className="glass-row flex rounded-full p-1 text-xs font-extrabold">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 transition ${
                    viewMode === 'list' ? 'btn-luminous-violet' : 'text-slate-600'
                  }`}
                >
                  <List className="h-3.5 w-3.5" /> Danh sách
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 transition ${
                    viewMode === 'map' ? 'btn-luminous-aqua' : 'text-slate-600'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" /> Bản đồ
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'map' && (
            <StationsMap center={coords} stations={filteredStations} heightClass="h-80 sm:h-96" />
          )}

          {filteredStations.length === 0 ? (
            <div className="glass-card rounded-[24px] p-8 text-center text-sm font-semibold text-slate-600">
              Chưa có Trạm phù hợp với bộ lọc hiện tại. Hãy thử đổi từ khóa hoặc chọn &ldquo;Tất cả
              6 nhóm dịch vụ&rdquo;!
            </div>
          ) : (
            <>
              <div className="grid gap-3.5 md:grid-cols-2">
                {pagination.pageItems.map((st) => (
                  <StationCard key={st.id} station={st} callerCoords={coords} />
                ))}
              </div>

              <PaginationBar
                totalItems={pagination.totalItems}
                page={pagination.page}
                pageSize={pagination.pageSize}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
              />
            </>
          )}
        </section>
      </main>

      {/* Thumb-Zone Floating Crystal Glass Bottom Dock (Voice Push-to-Talk + Text Fallback) */}
      <div className="pb-safe fixed bottom-0 left-0 right-0 z-40 px-3 pt-2 sm:px-4">
        <div className="glass-panel mx-auto flex max-w-4xl flex-col gap-2.5 rounded-[28px] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <VoiceRecorderButton
            disabled={loading}
            onRecorded={(rec) =>
              void runVoiceResolve({
                inputMode: 'voice_opus',
                audioBase64: rec.audioBase64,
                audioMimeType: rec.mimeType,
              })
            }
            onError={(msg) => setErrorMsg(msg)}
          />

          <form
            onSubmit={handleTextSubmit}
            className="flex flex-1 items-center gap-2 sm:max-w-md"
          >
            <input
              data-testid="voice-text-fallback-input"
              type="text"
              value={textQuery}
              onChange={(e) => setTextQuery(e.target.value)}
              placeholder="Hoặc gõ: 'Xe tay ga bể bánh ở Mậu Thân'..."
              className="glass-input flex-1 rounded-full px-4 py-2.5 text-xs font-semibold sm:text-sm"
            />
            <button
              type="submit"
              data-testid="voice-text-submit-btn"
              disabled={loading || !textQuery.trim()}
              aria-label="Tìm Trạm từ văn bản"
              className="btn-luminous-violet flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-extrabold disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> Tìm
            </button>
          </form>
        </div>
      </div>

      {/* Custom Synchronized Modal: Manual Ward / GPS Picker with Quick Search */}
      <AppModal
        open={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        title="Chọn Khu Vực / Phường Tìm Trạm"
        subtitle="Hỗ trợ tìm nhanh theo tên phường mới hoặc tên phường/quận cũ"
        icon={<MapPin className="h-5 w-5 text-luminous-violet" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={handleUseGps}
            disabled={locatingGps}
            className="btn-luminous-aqua flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-extrabold"
          >
            <Crosshair className="h-4 w-4" /> Tự động lấy tọa độ GPS thiết bị
          </button>

          <CountdownProgressBar
            active={locatingGps}
            variant="compact"
            estimatedMs={2500}
            label="Đang xác định tọa độ GPS..."
          />

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-slate-800">
              Chọn phường trọng điểm (có tìm nhanh tiếng Việt không dấu):
            </label>
            <SearchableSelect
              value={selectedWardId}
              onChange={handleSelectWard}
              options={WARD_SELECT_OPTIONS}
              placeholder="Chọn phường/xã..."
              searchPlaceholder="Gõ: ninh kieu, an cu, cai rang..."
              ariaLabel="Chọn phường thủ công"
            />
          </div>
        </div>
      </AppModal>
    </div>
  );
}
