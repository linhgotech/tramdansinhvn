'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CAN_THO_CENTER,
  CATEGORY_BY_ID,
  STATION_CATEGORIES,
  VIETNAM_34_PROVINCES,
  type AdminProfileRecord,
  type DemandGapHotspotRecord,
  type SourceCandidateRecord,
  type StationCategoryId,
  type StationPublicRecord,
} from '@tram-dan-sinh/shared';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Eye,
  Flame,
  KeyRound,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  adminCreateDemandGapTask,
  adminFetchDemandGaps,
  adminFetchSources,
  adminFetchStations,
  adminFetchTelemetry,
  adminParseQuickImport,
  adminPromoteSource,
  adminUpdateSourceStatus,
  adminUpdateStationAnchor,
  rootFetchAdminProfiles,
  rootUpsertAdminProfile,
} from '@/lib/api-client';
import { AppHeader } from '@/components/AppHeader';
import { StationsMap } from '@/components/StationsMap';
import { AppModal } from '@/components/ui/AppModal';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { LuminousRing } from '@/components/ui/LuminousRing';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { usePagination } from '@/components/ui/use-pagination';
import { normalizeVi } from '@/components/ui/normalize-vi';
import { useToast } from '@/components/ui/ToastProvider';

type AdminTab = 'sources' | 'anchor' | 'gaps' | 'root';

const QUICK_IMPORT_CATEGORY_OPTIONS: SelectOption[] = [
  { value: '', label: 'Tự động phân loại bằng AI', sublabel: 'Gemini Flash nhận diện danh mục' },
  ...STATION_CATEGORIES.map((c) => ({
    value: c.id,
    label: c.label,
    sublabel: c.typicalPriceRange,
  })),
];

const ANCHOR_CATEGORY_OPTIONS: SelectOption[] = STATION_CATEGORIES.map((c) => ({
  value: c.id,
  label: c.label,
  sublabel: c.typicalPriceRange,
}));

const STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'watching', label: 'Theo dõi thêm' },
  { value: 'contacted', label: 'Đã liên hệ liên kết' },
  { value: 'approved', label: 'Đã duyệt thành Trạm' },
  { value: 'rejected', label: 'Loại bỏ' },
];

const ROLE_OPTIONS: SelectOption[] = [
  { value: 'local_admin', label: 'Admin Địa bàn (theo tỉnh/phường)', sublabel: 'Quản trị nguồn & Neo khu vực' },
  { value: 'root_admin', label: 'Root Admin (34 tỉnh toàn quốc)', sublabel: 'Toàn quyền quản trị RBAC' },
];

const PROVINCE_OPTIONS: SelectOption[] = VIETNAM_34_PROVINCES.map((p) => ({
  value: p.slug,
  label: p.name,
  sublabel: `${p.wardCount} xã/phường`,
  searchText: `${p.name} ${p.slug} ${p.code}`,
}));

export default function AdminPortalPage() {
  const { pushToast } = useToast();

  const [adminToken, setAdminToken] = useState<string>('demo-root-admin');
  const [tokenInput, setTokenInput] = useState<string>('demo-root-admin');
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('sources');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Unified countdown progress bar state for ALL admin operations
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [busyEstimateMs, setBusyEstimateMs] = useState<number>(2200);

  // Tab 1: Source Candidates & Quick-Import AI
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidates, setCandidates] = useState<SourceCandidateRecord[]>([]);
  const [importText, setImportText] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [importCat, setImportCat] = useState<StationCategoryId | ''>('');
  const [inspectCandidate, setInspectCandidate] = useState<SourceCandidateRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SourceCandidateRecord | null>(null);

  // Tab 2: Map Pin Anchor Editor
  const [stations, setStations] = useState<StationPublicRecord[]>([]);
  const [stationSearch, setStationSearch] = useState('');
  const [promotingCandidate, setPromotingCandidate] = useState<SourceCandidateRecord | null>(null);
  const [selectedStation, setSelectedStation] = useState<StationPublicRecord | null>(null);
  const [anchorName, setAnchorName] = useState('');
  const [anchorCategory, setAnchorCategory] = useState<StationCategoryId>('vehicle_rescue');
  const [anchorAddress, setAnchorAddress] = useState('');
  const [anchorPhone, setAnchorPhone] = useState('0907888999');
  const [anchorCoords, setAnchorCoords] = useState<{ lat: number; lng: number }>({
    lat: CAN_THO_CENTER.lat,
    lng: CAN_THO_CENTER.lng,
  });
  const [anchorRadiusKm, setAnchorRadiusKm] = useState(4);
  const [anchorTier, setAnchorTier] = useState<'verified_anchor' | 'community_listed'>(
    'verified_anchor',
  );
  const [anchorLateNight, setAnchorLateNight] = useState(true);
  const [anchorOnDuty, setAnchorOnDuty] = useState(true);
  const [anchorPriceMin, setAnchorPriceMin] = useState(50000);
  const [anchorPriceMax, setAnchorPriceMax] = useState(250000);
  const [anchorHours, setAnchorHours] = useState('24/7 (Trực chiến)');

  // Tab 3: Demand Gap Radar
  const [demandGaps, setDemandGaps] = useState<DemandGapHotspotRecord[]>([]);
  const [gapSearch, setGapSearch] = useState('');

  // Tab 4: Root Admin RBAC & Telemetry
  const [telemetry, setTelemetry] = useState<{
    totalStations: number;
    tier1Stations: number;
    tier2Stations: number;
    hotMonitoringCount: number;
    pendingCandidatesCount: number;
    openUnmetDemandsCount: number;
    pendingClaimsCount: number;
  } | null>(null);
  const [adminProfiles, setAdminProfiles] = useState<AdminProfileRecord[]>([]);
  const [adminSearch, setAdminSearch] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminProvince, setNewAdminProvince] = useState('can-tho');
  const [newAdminRole, setNewAdminRole] = useState<'local_admin' | 'root_admin'>('local_admin');

  const notify = useCallback(
    (msg: string) => {
      setToastMsg(msg);
      setErrorMsg(null);
      pushToast({ tone: 'success', title: msg });
    },
    [pushToast],
  );

  const refreshAll = useCallback(async () => {
    setBusyEstimateMs(1900);
    setBusyLabel('Đang đồng bộ dữ liệu Quản trị RBAC & Bản đồ...');
    try {
      const [src, st, gaps, tel] = await Promise.all([
        adminFetchSources(adminToken, statusFilter),
        adminFetchStations(adminToken),
        adminFetchDemandGaps(adminToken),
        adminFetchTelemetry(adminToken),
      ]);
      setErrorMsg(null);
      setCandidates(src);
      setStations(st);
      setDemandGaps(gaps);
      setTelemetry(tel);

      try {
        const profiles = await rootFetchAdminProfiles(adminToken);
        setAdminProfiles(profiles);
      } catch {
        setAdminProfiles([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải dữ liệu Admin.');
    } finally {
      setBusyLabel(null);
    }
  }, [adminToken, statusFilter]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await refreshAll();
    };
    void run();
    return () => {
      active = false;
    };
  }, [refreshAll]);

  // Filtered + Paginated lists (EVERY list uses PaginationBar 5 / 10 / 20 / 50 pure numbers!)
  const filteredCandidates = useMemo(() => {
    const q = normalizeVi(candidateSearch);
    if (!q) return candidates;
    return candidates.filter((c) =>
      normalizeVi(
        `${c.display_name} ${c.address_text} ${c.ai_feedback_summary} ${CATEGORY_BY_ID[c.category].label}`,
      ).includes(q),
    );
  }, [candidates, candidateSearch]);
  const candidatesPage = usePagination(filteredCandidates, 5);

  const filteredStations = useMemo(() => {
    const q = normalizeVi(stationSearch);
    if (!q) return stations;
    return stations.filter((s) =>
      normalizeVi(`${s.display_name} ${s.address_text} ${CATEGORY_BY_ID[s.category].label}`).includes(
        q,
      ),
    );
  }, [stations, stationSearch]);
  const stationsPage = usePagination(filteredStations, 5);

  const stationQuickOptions: SelectOption[] = useMemo(
    () =>
      stations.map((s) => ({
        value: s.id,
        label: s.display_name,
        sublabel: `Trust ${s.trust_score}/100 • ${CATEGORY_BY_ID[s.category].shortLabel}`,
        searchText: `${s.display_name} ${s.address_text}`,
      })),
    [stations],
  );

  const filteredGaps = useMemo(() => {
    const q = normalizeVi(gapSearch);
    if (!q) return demandGaps;
    return demandGaps.filter((g) =>
      normalizeVi(`${g.ward_name} ${g.latest_need} ${CATEGORY_BY_ID[g.category].label}`).includes(q),
    );
  }, [demandGaps, gapSearch]);
  const gapsPage = usePagination(filteredGaps, 5);

  const filteredAdmins = useMemo(() => {
    const q = normalizeVi(adminSearch);
    if (!q) return adminProfiles;
    return adminProfiles.filter((a) =>
      normalizeVi(`${a.full_name} ${a.email} ${a.role} ${a.assigned_province_slugs.join(' ')}`).includes(
        q,
      ),
    );
  }, [adminProfiles, adminSearch]);
  const adminsPage = usePagination(filteredAdmins, 5);

  const handleQuickImport = async (e: FormEvent) => {
    e.preventDefault();
    setBusyEstimateMs(2800);
    setBusyLabel('Gemini Flash đang bóc tách nguồn & đánh giá phản hồi tốt/xấu...');
    setErrorMsg(null);
    try {
      const created = await adminParseQuickImport(adminToken, {
        rawText: importText,
        sourceUrl: importUrl,
        provinceSlug: 'can-tho',
        hintCategory: importCat || undefined,
      });
      setCandidates((prev) => [created, ...prev]);
      candidatesPage.setPage(1);
      setImportText('');
      setImportUrl('');
      notify(`Đã bóc tách AI nguồn "${created.display_name}" vào hàng đợi kiểm duyệt.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi bóc tách Quick-Import.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleCandidateAction = async (
    id: string,
    status: 'watching' | 'contacted' | 'rejected',
  ) => {
    setBusyEstimateMs(1500);
    setBusyLabel('Đang cập nhật trạng thái nguồn kiểm duyệt...');
    try {
      await adminUpdateSourceStatus(adminToken, id, { status });
      setRejectTarget(null);
      notify(`Đã chuyển trạng thái nguồn sang "${status}".`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cập nhật thất bại.');
      setBusyLabel(null);
    }
  };

  const startPromoteOnMap = (c: SourceCandidateRecord) => {
    setPromotingCandidate(c);
    setSelectedStation(null);
    setAnchorName(c.display_name);
    setAnchorCategory(c.category);
    setAnchorAddress(c.address_text || 'TP. Cần Thơ');
    setAnchorCoords({ lat: c.lat, lng: c.lng });
    setAnchorTier('verified_anchor');
    setAnchorRadiusKm(4);
    setActiveTab('anchor');
  };

  const startEditStationAnchor = (s: StationPublicRecord) => {
    setPromotingCandidate(null);
    setSelectedStation(s);
    setAnchorName(s.display_name);
    setAnchorCategory(s.category);
    setAnchorAddress(s.address_text);
    setAnchorCoords({ lat: s.lat, lng: s.lng });
    setAnchorRadiusKm(Math.max(1, Math.round(s.service_radius_m / 1000)));
    setAnchorTier(s.tier);
    setAnchorLateNight(s.is_late_night);
    setAnchorOnDuty(s.is_on_duty);
    setAnchorPriceMin(s.price_min);
    setAnchorPriceMax(s.price_max);
    setAnchorHours(s.operating_hours?.label ?? '07:00 - 22:00');
  };

  const handleSaveAnchor = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusyEstimateMs(2200);
    setBusyLabel(
      promotingCandidate
        ? 'Đang mã hóa SĐT AES-256 & gắn Neo Trạm lên bản đồ...'
        : 'Đang lưu cập nhật tọa độ Neo PostGIS...',
    );
    try {
      if (promotingCandidate) {
        const promoted = await adminPromoteSource(adminToken, promotingCandidate.id, {
          displayName: anchorName,
          category: anchorCategory,
          tier: anchorTier,
          anchorMode: anchorOnDuty ? 'on_duty_enabled' : 'fixed',
          lat: anchorCoords.lat,
          lng: anchorCoords.lng,
          addressText: anchorAddress,
          serviceRadiusMeters: anchorRadiusKm * 1000,
          isLateNight: anchorLateNight,
          isOnDuty: anchorOnDuty,
          priceMin: anchorPriceMin,
          priceMax: anchorPriceMax,
          priceNote: '',
          plainPhone: anchorPhone,
          operatingHoursLabel: anchorHours,
        });
        setPromotingCandidate(null);
        notify(`Đã duyệt & gắn Neo Trạm "${promoted.display_name}" lên bản đồ người dùng!`);
      } else if (selectedStation) {
        const updated = await adminUpdateStationAnchor(adminToken, selectedStation.id, {
          lat: anchorCoords.lat,
          lng: anchorCoords.lng,
          serviceRadiusMeters: anchorRadiusKm * 1000,
          tier: anchorTier,
          anchorMode: anchorOnDuty ? 'on_duty_enabled' : 'fixed',
          isLateNight: anchorLateNight,
          isOnDuty: anchorOnDuty,
          priceMin: anchorPriceMin,
          priceMax: anchorPriceMax,
          operatingHoursLabel: anchorHours,
        });
        notify(`Đã cập nhật Neo Trạm "${updated.display_name}" (${anchorRadiusKm}km).`);
      }
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lưu tọa độ Neo thất bại.');
      setBusyLabel(null);
    }
  };

  const handleCreateGapTask = async (gap: DemandGapHotspotRecord) => {
    setBusyEstimateMs(1600);
    setBusyLabel(`Đang tạo nhiệm vụ tìm nguồn tại ${gap.ward_name}...`);
    try {
      await adminCreateDemandGapTask(adminToken, {
        category: gap.category,
        provinceSlug: gap.province_slug,
        wardName: gap.ward_name,
        lat: gap.center_lat,
        lng: gap.center_lng,
        note: `Thiếu Trạm Tầng 1 (${gap.demand_count} lượt tìm). Nhu cầu gần nhất: ${gap.latest_need}`,
      });
      notify(`Đã tạo nhiệm vụ tìm nguồn tại ${gap.ward_name} vào Tab 1!`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo nhiệm vụ.');
      setBusyLabel(null);
    }
  };

  const handleUpsertAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setBusyEstimateMs(1800);
    setBusyLabel('Đang lưu phân quyền RBAC trên Supabase...');
    try {
      await rootUpsertAdminProfile(adminToken, {
        email: newAdminEmail,
        fullName: newAdminName,
        role: newAdminRole,
        assignedProvinceSlugs: newAdminRole === 'root_admin' ? ['*'] : [newAdminProvince],
        isActive: true,
      });
      setNewAdminEmail('');
      setNewAdminName('');
      notify('Đã cấp quyền Admin Địa bàn thành công.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chỉ Root Admin mới được cấp quyền.');
      setBusyLabel(null);
    }
  };

  return (
    <div className="min-h-[100dvh] pb-16">
      <AppHeader active="admin" subtitle="Cổng Quản Trị Admin & Root Admin (RBAC)" />

      <main className="mx-auto max-w-6xl space-y-5 px-3 pt-4 sm:px-4">
        {/* Admin Sub-Bar: RBAC Auth Button + Refresh + 4 Luminous Pill Tabs */}
        <section className="glass-panel space-y-3 rounded-[28px] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="icon-orb-violet flex h-9 w-9 items-center justify-center rounded-full">
                <Shield className="h-4 w-4 text-luminous-violet" />
              </span>
              <div>
                <h1 className="text-base font-black tracking-tight text-slate-950">
                  Trung Tâm Điều Phối &amp; Nuôi Nguồn Trạm
                </h1>
                <p className="text-[11px] font-semibold text-slate-500">
                  Phân quyền RBAC • Nghị định 13/2023/NĐ-CP • PostGIS Anchor
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="btn-luminous-pearl inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold"
              >
                <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                Phiên RBAC ({adminToken ? 'Đã kết nối' : 'Chưa nhập'})
              </button>
              <button
                type="button"
                onClick={() => void refreshAll()}
                aria-label="Làm mới dữ liệu"
                className="btn-luminous-aqua inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyLabel ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Đồng bộ</span>
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-0.5 text-xs font-extrabold">
            {(
              [
                ['sources', '1. Hàng đợi & Quick-Import AI'],
                ['anchor', '2. Bản đồ Gắn Neo Trạm'],
                ['gaps', '3. Nhu cầu Trống (Gap Radar)'],
                ['root', '4. Quản trị Root Admin'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                data-testid={`admin-tab-${key}`}
                onClick={() => setActiveTab(key)}
                className={`shrink-0 rounded-full px-4 py-2 transition ${
                  activeTab === key ? 'btn-luminous-violet' : 'btn-luminous-pearl'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Global Countdown Progress Bar for ALL Admin Operations */}
        <CountdownProgressBar
          active={Boolean(busyLabel)}
          estimatedMs={busyEstimateMs}
          label={busyLabel ?? 'Đang xử lý...'}
          sublabel="Hệ thống đang đồng bộ dữ liệu bảo mật qua Fastify API & Supabase PostGIS"
        />

        {toastMsg && (
          <div className="glass-row flex items-center gap-2 rounded-2xl border-teal-200 bg-teal-50/85 px-4 py-3 text-xs font-extrabold text-teal-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" /> {toastMsg}
          </div>
        )}
        {errorMsg && (
          <div className="glass-row flex items-center gap-2 rounded-2xl border-rose-200 bg-rose-50/90 px-4 py-3 text-xs font-extrabold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" /> {errorMsg}
          </div>
        )}

        {/* TAB 1: SOURCE CANDIDATES QUEUE & QUICK-IMPORT AI */}
        {activeTab === 'sources' && (
          <div className="grid gap-5 lg:grid-cols-[370px_1fr]">
            <form
              onSubmit={(e) => void handleQuickImport(e)}
              className="glass-panel h-fit space-y-3 rounded-[28px] p-5"
            >
              <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
                <span className="icon-orb-violet flex h-8 w-8 items-center justify-center rounded-full">
                  <ClipboardPaste className="h-4 w-4 text-luminous-violet" />
                </span>
                Admin Quick-Import AI (Nghị định 13)
              </h2>
              <p className="text-[11px] font-medium leading-relaxed text-slate-600">
                Dán nội dung bài đăng/đánh giá công khai từ Facebook/Google — Gemini Flash tự bóc
                tách tên tiệm, danh mục và tóm tắt phản hồi tốt/xấu vào hàng đợi kiểm duyệt.
              </p>
              <textarea
                required
                minLength={10}
                rows={4}
                data-testid="quick-import-textarea"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Dán nội dung nguồn công khai (VD: Tiệm sửa xe Minh Tuấn 0907555666 đường 3/2 Cần Thơ, mọi người khen làm nhanh đúng giá)..."
                className="glass-input w-full rounded-2xl p-3 text-xs font-medium"
              />
              <input
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
                placeholder="Link nguồn tham khảo (tùy chọn)"
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs font-medium"
              />
              <SearchableSelect
                value={importCat}
                onChange={(v) => setImportCat(v as StationCategoryId | '')}
                options={QUICK_IMPORT_CATEGORY_OPTIONS}
                searchPlaceholder="Tìm nhanh danh mục..."
                ariaLabel="Chọn danh mục gợi ý"
              />
              <button
                type="submit"
                data-testid="quick-import-submit"
                disabled={Boolean(busyLabel)}
                className="btn-luminous-violet flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                Bóc tách AI &amp; Thêm vào Hàng đợi
              </button>
            </form>

            <div className="space-y-3.5">
              {/* Filter Bar: Quick Search + Searchable Status Selector */}
              <div className="glass-card flex flex-col gap-2.5 rounded-[22px] p-3.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-luminous-violet" />
                  <input
                    type="text"
                    value={candidateSearch}
                    onChange={(e) => {
                      setCandidateSearch(e.target.value);
                      candidatesPage.setPage(1);
                    }}
                    placeholder="Tìm nhanh nguồn theo tên, địa chỉ, tóm tắt AI..."
                    className="glass-input w-full rounded-full py-2 pl-10 pr-4 text-xs font-semibold"
                  />
                </div>
                <div className="w-full sm:w-52">
                  <SearchableSelect
                    value={statusFilter}
                    onChange={(val) => {
                      setStatusFilter(val);
                      candidatesPage.setPage(1);
                    }}
                    options={STATUS_FILTER_OPTIONS}
                    size="sm"
                    searchPlaceholder="Tìm trạng thái..."
                    ariaLabel="Lọc trạng thái hàng đợi"
                  />
                </div>
              </div>

              {filteredCandidates.length === 0 ? (
                <div className="glass-card rounded-[24px] p-6 text-center text-xs font-bold text-slate-600">
                  Không có nguồn nào khớp bộ lọc hiện tại.
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {candidatesPage.pageItems.map((c) => (
                      <article
                        key={c.id}
                        data-testid="source-candidate-card"
                        className="glass-card rounded-[24px] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                              <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-violet-900">
                                {CATEGORY_BY_ID[c.category].shortLabel}
                              </span>
                              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-teal-900">
                                {c.source_type}
                              </span>
                              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
                                {c.status}
                              </span>
                            </div>
                            <h3 className="mt-1.5 text-sm font-black text-slate-950">
                              {c.display_name}
                            </h3>
                            <p className="text-xs font-medium text-slate-600">
                              {c.address_text} • SĐT: {c.phone_masked}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-extrabold">
                            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-teal-700">
                              +{c.feedback_positive_count} khen
                            </span>
                            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">
                              -{c.feedback_negative_count} chê
                            </span>
                          </div>
                        </div>

                        <p className="glass-row mt-2.5 rounded-2xl p-3 text-xs text-slate-700">
                          <strong className="text-slate-950">AI tóm tắt:</strong>{' '}
                          {c.ai_feedback_summary}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2 text-xs font-extrabold">
                          <button
                            type="button"
                            data-testid="promote-candidate-btn"
                            onClick={() => startPromoteOnMap(c)}
                            className="btn-luminous-aqua rounded-full px-3.5 py-1.5"
                          >
                            Duyệt &amp; Gắn Neo trên Map →
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCandidateAction(c.id, 'watching')}
                            className="btn-luminous-pearl rounded-full px-3.5 py-1.5"
                          >
                            Theo dõi thêm
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCandidateAction(c.id, 'contacted')}
                            className="btn-luminous-pearl rounded-full px-3.5 py-1.5 text-luminous-violet"
                          >
                            Đã liên hệ liên kết
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectCandidate(c)}
                            className="btn-luminous-pearl inline-flex items-center gap-1 rounded-full px-3 py-1.5"
                          >
                            <Eye className="h-3.5 w-3.5" /> Chi tiết
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectTarget(c)}
                            className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50/90 px-3 py-1.5 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Loại bỏ
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>

                  <PaginationBar
                    totalItems={candidatesPage.totalItems}
                    page={candidatesPage.page}
                    pageSize={candidatesPage.pageSize}
                    onPageChange={candidatesPage.setPage}
                    onPageSizeChange={candidatesPage.setPageSize}
                  />
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: INTERACTIVE MAPLIBRE ANCHOR PIN EDITOR */}
        {activeTab === 'anchor' && (
          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <div className="space-y-3.5">
              <div className="banner-iridescent rounded-[22px] px-4 py-3 text-xs font-extrabold text-slate-900">
                Click trực tiếp lên bản đồ hoặc kéo thả ghim tím để gắn tọa độ Neo PostGIS chính xác
                ({anchorCoords.lat.toFixed(5)}, {anchorCoords.lng.toFixed(5)}).
              </div>

              <StationsMap
                center={anchorCoords}
                stations={stations}
                anchorPickMode
                pickedCoords={anchorCoords}
                onPickCoords={(c) => setAnchorCoords(c)}
                onSelectStation={(st) => startEditStationAnchor(st)}
                heightClass="h-[380px]"
              />

              {/* Paginated Station Selector List (5 / 10 / 20 / 50 pure numbers) */}
              <div className="glass-panel space-y-3 rounded-[24px] p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-black text-slate-900">
                    Chọn nhanh Trạm hiện có để tinh chỉnh Neo ({filteredStations.length}):
                  </p>
                  <div className="w-full sm:w-56">
                    <SearchableSelect
                      value={selectedStation?.id ?? ''}
                      onChange={(id) => {
                        const found = stations.find((s) => s.id === id);
                        if (found) startEditStationAnchor(found);
                      }}
                      options={stationQuickOptions}
                      placeholder="Chọn nhanh Trạm..."
                      searchPlaceholder="Gõ tên Trạm..."
                      size="sm"
                      ariaLabel="Chọn nhanh Trạm để gắn Neo"
                    />
                  </div>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-luminous-violet" />
                  <input
                    type="text"
                    value={stationSearch}
                    onChange={(e) => {
                      setStationSearch(e.target.value);
                      stationsPage.setPage(1);
                    }}
                    placeholder="Lọc danh sách Trạm theo tên, địa chỉ..."
                    className="glass-input w-full rounded-full py-1.5 pl-9 pr-3 text-xs font-semibold"
                  />
                </div>

                <div className="space-y-1.5">
                  {stationsPage.pageItems.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => startEditStationAnchor(s)}
                      className={`glass-row flex w-full items-center justify-between gap-2 rounded-full px-3.5 py-2 text-left text-xs transition ${
                        selectedStation?.id === s.id
                          ? 'ring-2 ring-luminous-violet'
                          : 'hover:bg-white/95'
                      }`}
                    >
                      <span className="truncate font-extrabold text-slate-950">
                        {s.display_name}
                      </span>
                      <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-black tabular-nums text-teal-800">
                        Trust {s.trust_score}
                      </span>
                    </button>
                  ))}
                </div>

                <PaginationBar
                  totalItems={stationsPage.totalItems}
                  page={stationsPage.page}
                  pageSize={stationsPage.pageSize}
                  onPageChange={stationsPage.setPage}
                  onPageSizeChange={stationsPage.setPageSize}
                />
              </div>
            </div>

            <form
              onSubmit={(e) => void handleSaveAnchor(e)}
              className="glass-panel h-fit space-y-3 rounded-[28px] p-5 text-xs"
            >
              <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
                <span className="icon-orb-violet flex h-8 w-8 items-center justify-center rounded-full">
                  <MapPin className="h-4 w-4 text-luminous-violet" />
                </span>
                {promotingCandidate
                  ? `Duyệt & Gắn Neo: ${promotingCandidate.display_name}`
                  : selectedStation
                    ? `Cập nhật Neo: ${selectedStation.display_name}`
                    : 'Chọn 1 nguồn ở Tab 1 hoặc 1 Trạm bên trái'}
              </h2>

              <input
                required
                value={anchorName}
                onChange={(e) => setAnchorName(e.target.value)}
                placeholder="Tên hiển thị của Trạm"
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
              />

              <SearchableSelect
                value={anchorCategory}
                onChange={(v) => setAnchorCategory(v as StationCategoryId)}
                options={ANCHOR_CATEGORY_OPTIONS}
                searchPlaceholder="Tìm nhanh nhóm dịch vụ..."
                ariaLabel="Chọn nhóm dịch vụ của Trạm"
              />

              <input
                required
                value={anchorAddress}
                onChange={(e) => setAnchorAddress(e.target.value)}
                placeholder="Địa chỉ thực tế"
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
              />

              {promotingCandidate && (
                <input
                  required
                  value={anchorPhone}
                  onChange={(e) => setAnchorPhone(e.target.value)}
                  placeholder="SĐT Trạm (sẽ mã hóa AES-256-GCM)"
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
                />
              )}

              <div className="glass-row rounded-2xl p-3">
                <label className="font-extrabold text-slate-800">
                  Bán kính phục vụ Neo: <span className="text-luminous-violet">{anchorRadiusKm} km</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={anchorRadiusKm}
                  onChange={(e) => setAnchorRadiusKm(Number(e.target.value))}
                  className="mt-1.5 w-full accent-violet-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  value={anchorPriceMin}
                  onChange={(e) => setAnchorPriceMin(Number(e.target.value))}
                  placeholder="Giá thấp nhất"
                  className="glass-input rounded-2xl px-3.5 py-2.5 font-semibold tabular-nums"
                />
                <input
                  type="number"
                  value={anchorPriceMax}
                  onChange={(e) => setAnchorPriceMax(Number(e.target.value))}
                  placeholder="Giá cao nhất"
                  className="glass-input rounded-2xl px-3.5 py-2.5 font-semibold tabular-nums"
                />
              </div>

              <input
                value={anchorHours}
                onChange={(e) => setAnchorHours(e.target.value)}
                placeholder="Giờ hoạt động (VD: 24/7 hoặc 07:00 - 22:00)"
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
              />

              <div className="flex flex-wrap gap-3 pt-1 font-extrabold text-slate-800">
                <label className="glass-row inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5">
                  <input
                    type="checkbox"
                    checked={anchorTier === 'verified_anchor'}
                    onChange={(e) =>
                      setAnchorTier(e.target.checked ? 'verified_anchor' : 'community_listed')
                    }
                    className="accent-teal-600"
                  />
                  Tầng 1 (Xác thực)
                </label>
                <label className="glass-row inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5">
                  <input
                    type="checkbox"
                    checked={anchorLateNight}
                    onChange={(e) => setAnchorLateNight(e.target.checked)}
                    className="accent-violet-600"
                  />
                  Mở khuya
                </label>
                <label className="glass-row inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5">
                  <input
                    type="checkbox"
                    checked={anchorOnDuty}
                    onChange={(e) => setAnchorOnDuty(e.target.checked)}
                    className="accent-teal-600"
                  />
                  Bật Trực chiến
                </label>
              </div>

              <button
                type="submit"
                data-testid="save-anchor-btn"
                disabled={(!promotingCandidate && !selectedStation) || Boolean(busyLabel)}
                className="btn-luminous-aqua w-full rounded-full py-3 font-extrabold disabled:opacity-50"
              >
                {promotingCandidate ? 'Duyệt & Xuất Bản Trạm Ngay' : 'Lưu Cập Nhật Neo Trạm'}
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: DEMAND GAP RADAR (Paginated 5/10/20/50 pure numbers) */}
        {activeTab === 'gaps' && (
          <div className="space-y-4">
            <StationsMap
              center={{ lat: CAN_THO_CENTER.lat, lng: CAN_THO_CENTER.lng }}
              stations={stations}
              demandGaps={demandGaps}
              heightClass="h-80"
            />

            <div className="glass-card flex flex-col gap-2.5 rounded-[22px] p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-black text-slate-950">
                Điểm nóng Nhu cầu Trống ({filteredGaps.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-luminous-violet" />
                <input
                  type="text"
                  value={gapSearch}
                  onChange={(e) => {
                    setGapSearch(e.target.value);
                    gapsPage.setPage(1);
                  }}
                  placeholder="Tìm nhanh phường, nhu cầu..."
                  className="glass-input w-full rounded-full py-1.5 pl-10 pr-4 text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid gap-3.5 md:grid-cols-2">
              {gapsPage.pageItems.map((gap) => (
                <div
                  key={gap.id}
                  data-testid="demand-gap-card"
                  className="glass-card rounded-[24px] p-4 ring-1 ring-pink-300/70"
                >
                  <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-3 py-1 text-[11px] font-extrabold text-pink-800">
                    <Flame className="h-3.5 w-3.5" /> {gap.demand_count} lượt thiếu Tầng 1
                  </span>
                  <h3 className="mt-2 text-sm font-black text-slate-950">
                    {CATEGORY_BY_ID[gap.category].label} — {gap.ward_name}
                  </h3>
                  <p className="mt-1.5 text-xs font-medium text-slate-600">
                    <strong className="text-slate-900">Yêu cầu mới nhất:</strong> &ldquo;
                    {gap.latest_need}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCreateGapTask(gap)}
                    className="btn-luminous-violet mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tạo nhiệm vụ tìm nguồn (Tab 1)
                  </button>
                </div>
              ))}
            </div>

            <PaginationBar
              totalItems={gapsPage.totalItems}
              page={gapsPage.page}
              pageSize={gapsPage.pageSize}
              onPageChange={gapsPage.setPage}
              onPageSizeChange={gapsPage.setPageSize}
            />
          </div>
        )}

        {/* TAB 4: ROOT ADMIN GOVERNANCE & TELEMETRY */}
        {activeTab === 'root' && (
          <div className="space-y-5">
            {telemetry && (
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                <div className="glass-card flex flex-col items-center justify-center rounded-[24px] p-4 text-center">
                  <LuminousRing
                    value={telemetry.tier1Stations}
                    max={Math.max(1, telemetry.totalStations)}
                    size={76}
                    strokeWidth={6.5}
                    centerLabel={`${telemetry.tier1Stations}/${telemetry.totalStations}`}
                    subLabel="Tầng 1"
                  />
                  <div className="mt-2 text-[11px] font-extrabold text-teal-800">
                    Trạm Xác Thực
                  </div>
                </div>

                {[
                  ['Điểm Tầng 2 (Tham khảo)', telemetry.tier2Stations, 'text-amber-600'],
                  ['Cảnh báo Theo dõi Hot', telemetry.hotMonitoringCount, 'text-pink-600'],
                  ['Điểm Nhu cầu Trống', telemetry.openUnmetDemandsCount, 'text-luminous-violet'],
                ].map(([label, val, color]) => (
                  <div
                    key={String(label)}
                    className="glass-card flex flex-col justify-center rounded-[24px] p-4"
                  >
                    <div className="text-[11px] font-extrabold text-slate-500">{label}</div>
                    <div className={`mt-1.5 text-3xl font-black tabular-nums ${color}`}>{val}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-[370px_1fr]">
              <form
                onSubmit={(e) => void handleUpsertAdmin(e)}
                className="glass-panel h-fit space-y-3 rounded-[28px] p-5 text-xs"
              >
                <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <span className="icon-orb-aqua flex h-8 w-8 items-center justify-center rounded-full">
                    <Users className="h-4 w-4 text-teal-700" />
                  </span>
                  Cấp quyền Admin Địa bàn (Root Only)
                </h2>
                <input
                  required
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="Email tài khoản Supabase Auth"
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
                />
                <input
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Họ tên Admin Địa bàn"
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
                />
                <SearchableSelect
                  value={newAdminRole}
                  onChange={(v) => setNewAdminRole(v as 'local_admin' | 'root_admin')}
                  options={ROLE_OPTIONS}
                  searchPlaceholder="Tìm nhanh vai trò..."
                  ariaLabel="Chọn vai trò RBAC"
                />
                {newAdminRole === 'local_admin' && (
                  <SearchableSelect
                    value={newAdminProvince}
                    onChange={setNewAdminProvince}
                    options={PROVINCE_OPTIONS}
                    searchPlaceholder="Tìm nhanh 34 tỉnh/thành..."
                    ariaLabel="Chọn tỉnh/thành phụ trách"
                  />
                )}
                <button
                  type="submit"
                  disabled={Boolean(busyLabel)}
                  className="btn-luminous-violet w-full rounded-full py-2.5 font-extrabold disabled:opacity-60"
                >
                  Lưu phân quyền RBAC
                </button>
              </form>

              <div className="glass-panel space-y-3.5 rounded-[28px] p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-sm font-black text-slate-950">
                    Danh sách Quản trị viên ({filteredAdmins.length})
                  </h3>
                  <div className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-luminous-violet" />
                    <input
                      type="text"
                      value={adminSearch}
                      onChange={(e) => {
                        setAdminSearch(e.target.value);
                        adminsPage.setPage(1);
                      }}
                      placeholder="Tìm nhanh Admin..."
                      className="glass-input w-full rounded-full py-1.5 pl-9 pr-3 text-xs font-semibold"
                    />
                  </div>
                </div>

                {filteredAdmins.length === 0 ? (
                  <p className="text-xs font-semibold text-slate-600">
                    Cần đăng nhập bằng quyền Root Admin để xem &amp; quản trị danh sách tài khoản.
                  </p>
                ) : (
                  <>
                    <div className="space-y-2">
                      {adminsPage.pageItems.map((a) => (
                        <div
                          key={a.user_id}
                          className="glass-row flex flex-wrap items-center justify-between gap-2 rounded-[20px] px-4 py-3 text-xs"
                        >
                          <div>
                            <div className="font-black text-slate-950">{a.full_name}</div>
                            <div className="font-medium text-slate-600">{a.email}</div>
                          </div>
                          <div className="text-right">
                            <span className="btn-luminous-violet inline-block rounded-full px-3 py-0.5 text-[10px] font-extrabold">
                              {a.role}
                            </span>
                            <div className="mt-1 text-[11px] font-semibold text-slate-600">
                              Phạm vi: {a.assigned_province_slugs.join(', ')}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <PaginationBar
                      totalItems={adminsPage.totalItems}
                      page={adminsPage.page}
                      pageSize={adminsPage.pageSize}
                      onPageChange={adminsPage.setPage}
                      onPageSizeChange={adminsPage.setPageSize}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Custom Synchronized Popup 1: RBAC Auth Token Configuration */}
      <AppModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        title="Kết Nối Phiên Quản Trị RBAC"
        subtitle="Nhập Supabase Access Token (JWT) hoặc khóa phiên Admin"
        icon={<KeyRound className="h-5 w-5 text-luminous-violet" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3 text-xs">
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Supabase JWT hoặc apikey:..."
            className="glass-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              className="btn-luminous-pearl rounded-full px-4 py-2 font-extrabold"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminToken(tokenInput.trim());
                setShowAuthModal(false);
              }}
              className="btn-luminous-violet rounded-full px-5 py-2 font-extrabold"
            >
              Kết nối &amp; Đồng bộ
            </button>
          </div>
        </div>
      </AppModal>

      {/* Custom Synchronized Popup 2: Candidate Details Inspection */}
      <AppModal
        open={Boolean(inspectCandidate)}
        onClose={() => setInspectCandidate(null)}
        title={inspectCandidate?.display_name ?? 'Chi tiết nguồn'}
        subtitle={
          inspectCandidate
            ? `${CATEGORY_BY_ID[inspectCandidate.category].label} • ${inspectCandidate.source_type}`
            : undefined
        }
        icon={<Eye className="h-5 w-5 text-teal-700" />}
        maxWidthClass="max-w-lg"
      >
        {inspectCandidate && (
          <div className="space-y-3 text-xs">
            <div className="glass-row rounded-2xl p-3.5">
              <p className="font-extrabold text-slate-900">Địa chỉ &amp; SĐT che bảo mật:</p>
              <p className="mt-1 text-slate-700">
                {inspectCandidate.address_text} • {inspectCandidate.phone_masked}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-slate-500">
                Tọa độ: ({inspectCandidate.lat.toFixed(5)}, {inspectCandidate.lng.toFixed(5)})
              </p>
            </div>
            <div className="glass-row rounded-2xl p-3.5">
              <p className="font-extrabold text-slate-900">Phân tích phản hồi từ Gemini Flash:</p>
              <p className="mt-1 text-slate-700">{inspectCandidate.ai_feedback_summary}</p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectCandidate(null)}
                className="btn-luminous-pearl rounded-full px-4 py-2 font-extrabold"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = inspectCandidate;
                  setInspectCandidate(null);
                  startPromoteOnMap(target);
                }}
                className="btn-luminous-aqua rounded-full px-4 py-2 font-extrabold"
              >
                Duyệt &amp; Gắn Neo →
              </button>
            </div>
          </div>
        )}
      </AppModal>

      {/* Custom Synchronized Popup 3: Confirm Candidate Rejection (zero native confirm()) */}
      <AppModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Xác nhận loại bỏ nguồn"
        subtitle={rejectTarget?.display_name}
        icon={<Trash2 className="h-5 w-5 text-rose-600" />}
        maxWidthClass="max-w-md"
      >
        {rejectTarget && (
          <div className="space-y-4 text-xs">
            <p className="font-medium leading-relaxed text-slate-700">
              Bạn chắc chắn muốn chuyển nguồn{' '}
              <strong className="text-slate-950">{rejectTarget.display_name}</strong> sang trạng thái{' '}
              <strong>Loại bỏ (rejected)</strong>? Nguồn này sẽ không được xuất bản lên bản đồ người
              dân.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="btn-luminous-pearl rounded-full px-4 py-2 font-extrabold"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleCandidateAction(rejectTarget.id, 'rejected')}
                className="btn-luminous-rose rounded-full px-5 py-2 font-extrabold"
              >
                Xác nhận Loại bỏ
              </button>
            </div>
          </div>
        )}
      </AppModal>
    </div>
  );
}
