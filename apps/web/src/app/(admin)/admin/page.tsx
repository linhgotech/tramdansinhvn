'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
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
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  Flame,
  KeyRound,
  MapPin,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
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
import { StationsMap } from '@/components/StationsMap';

type AdminTab = 'sources' | 'anchor' | 'gaps' | 'root';

export default function AdminPortalPage() {
  const [adminToken, setAdminToken] = useState<string>('demo-root-admin');
  const [tokenInput, setTokenInput] = useState<string>('demo-root-admin');
  const [activeTab, setActiveTab] = useState<AdminTab>('sources');
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Tab 1: Source Candidates & Quick-Import AI
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [candidates, setCandidates] = useState<SourceCandidateRecord[]>([]);
  const [importText, setImportText] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [importCat, setImportCat] = useState<StationCategoryId | ''>('');
  const [importing, setImporting] = useState(false);

  // Tab 2: Map Pin Anchor Editor (supports editing existing station OR promoting a candidate)
  const [stations, setStations] = useState<StationPublicRecord[]>([]);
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
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminProvince, setNewAdminProvince] = useState('can-tho');
  const [newAdminRole, setNewAdminRole] = useState<'local_admin' | 'root_admin'>('local_admin');

  const notify = (msg: string) => {
    setToast(msg);
    setErrorMsg(null);
  };

  const refreshAll = useCallback(async () => {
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

  const handleQuickImport = async (e: FormEvent) => {
    e.preventDefault();
    setImporting(true);
    setErrorMsg(null);
    try {
      const created = await adminParseQuickImport(adminToken, {
        rawText: importText,
        sourceUrl: importUrl,
        provinceSlug: 'can-tho',
        hintCategory: importCat || undefined,
      });
      setCandidates((prev) => [created, ...prev]);
      setImportText('');
      setImportUrl('');
      notify(`Đã bóc tách AI nguồn "${created.display_name}" vào hàng đợi kiểm duyệt.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi bóc tách Quick-Import.');
    } finally {
      setImporting(false);
    }
  };

  const handleCandidateAction = async (
    id: string,
    status: 'watching' | 'contacted' | 'rejected',
  ) => {
    try {
      await adminUpdateSourceStatus(adminToken, id, { status });
      notify(`Đã chuyển trạng thái nguồn sang "${status}".`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cập nhật thất bại.');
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
    }
  };

  const handleCreateGapTask = async (gap: DemandGapHotspotRecord) => {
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
    }
  };

  const handleUpsertAdmin = async (e: FormEvent) => {
    e.preventDefault();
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
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="bg-surface-night text-white shadow">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link href="/" className="inline-flex items-center gap-1 text-xs font-bold text-teal-300">
              <ArrowLeft className="h-4 w-4" /> Trang chủ
            </Link>
            <h1 className="flex items-center gap-1.5 text-sm font-black sm:text-base">
              <Shield className="h-4 w-4 text-sky-400" />
              Cổng Admin &amp; Root Admin (RBAC)
            </h1>
          </div>

          {/* RBAC Auth Switcher / Token Input */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 rounded-xl bg-slate-800 px-2.5 py-1">
              <KeyRound className="h-3.5 w-3.5 text-amber-300" />
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Supabase JWT hoặc apikey:..."
                className="w-40 bg-transparent text-xs text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setAdminToken(tokenInput.trim())}
                className="rounded-lg bg-station-verified px-2 py-1 font-bold text-white"
              >
                Kết nối
              </button>
            </div>
            <button
              type="button"
              onClick={() => void refreshAll()}
              aria-label="Làm mới dữ liệu"
              className="rounded-xl bg-slate-800 p-2 text-teal-300 hover:bg-slate-700"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4 Required Admin Portal Tabs */}
        <div className="border-t border-slate-800">
          <div className="mx-auto flex max-w-6xl overflow-x-auto px-4 text-xs font-extrabold">
            {(
              [
                ['sources', '1. Hàng đợi & Quick-Import AI'],
                ['anchor', '2. Bản đồ Gắn Neo Trạm'],
                ['gaps', '3. Bản đồ Nhu cầu Trống (Gap Radar)'],
                ['root', '4. Quản trị Root Admin'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                data-testid={`admin-tab-${key}`}
                onClick={() => setActiveTab(key)}
                className={`shrink-0 border-b-2 px-4 py-3 transition ${
                  activeTab === key
                    ? 'border-teal-400 text-teal-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5">
        {toast && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {toast}
          </div>
        )}
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-900">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {errorMsg}
          </div>
        )}

        {/* TAB 1: SOURCE CANDIDATES QUEUE & QUICK-IMPORT AI */}
        {activeTab === 'sources' && (
          <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
            <form
              onSubmit={(e) => void handleQuickImport(e)}
              className="h-fit space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
                <ClipboardPaste className="h-4 w-4 text-station-verified" />
                Admin Quick-Import AI (Nghị định 13)
              </h2>
              <p className="text-[11px] text-slate-600">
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
                className="w-full rounded-xl border border-slate-300 p-3 text-xs"
              />
              <input
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
                placeholder="Link nguồn tham khảo (tùy chọn)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={importCat}
                onChange={(e) => setImportCat(e.target.value as StationCategoryId | '')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">Tự động phân loại bằng AI</option>
                {STATION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                data-testid="quick-import-submit"
                disabled={importing}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-station-verified py-2.5 text-xs font-extrabold text-white shadow hover:bg-teal-800"
              >
                <Sparkles className="h-4 w-4" />
                {importing ? 'Gemini Flash đang bóc tách...' : 'Bóc tách AI & Thêm vào Hàng đợi'}
              </button>
            </form>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'pending', 'watching', 'contacted', 'approved', 'rejected'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-full border px-3 py-1 text-xs font-bold ${
                        statusFilter === st
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {st === 'all'
                        ? 'Tất cả'
                        : st === 'pending'
                          ? 'Chờ duyệt'
                          : st === 'watching'
                            ? 'Theo dõi thêm'
                            : st === 'contacted'
                              ? 'Đã liên hệ'
                              : st === 'approved'
                                ? 'Đã duyệt'
                                : 'Loại bỏ'}
                    </button>
                  ),
                )}
              </div>

              {candidates.map((c) => (
                <article
                  key={c.id}
                  data-testid="source-candidate-card"
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-800">
                          {CATEGORY_BY_ID[c.category].shortLabel}
                        </span>
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-900">
                          {c.source_type}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">
                          {c.status}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-extrabold text-slate-950">
                        {c.display_name}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {c.address_text} • SĐT: {c.phone_masked}
                      </p>
                    </div>
                    <div className="text-right text-xs font-bold">
                      <span className="text-emerald-700">+{c.feedback_positive_count} khen</span> /{' '}
                      <span className="text-red-600">-{c.feedback_negative_count} chê</span>
                    </div>
                  </div>

                  <p className="mt-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700">
                    <strong>AI tóm tắt:</strong> {c.ai_feedback_summary}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                    <button
                      type="button"
                      data-testid="promote-candidate-btn"
                      onClick={() => startPromoteOnMap(c)}
                      className="rounded-xl bg-station-verified px-3 py-1.5 text-white"
                    >
                      Duyệt &amp; Gắn Neo trên Map →
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCandidateAction(c.id, 'watching')}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-slate-700"
                    >
                      Theo dõi thêm
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCandidateAction(c.id, 'contacted')}
                      className="rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 text-sky-900"
                    >
                      Đã liên hệ liên kết
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCandidateAction(c.id, 'rejected')}
                      className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-red-700"
                    >
                      Loại bỏ
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: INTERACTIVE MAPLIBRE ANCHOR PIN EDITOR */}
        {activeTab === 'anchor' && (
          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <div className="space-y-3">
              <div className="rounded-2xl border border-teal-200 bg-teal-50 p-3 text-xs font-bold text-teal-900">
                Click trực tiếp lên bản đồ hoặc kéo thả ghim đỏ để gắn tọa độ Neo PostGIS chính xác
                ({anchorCoords.lat.toFixed(5)}, {anchorCoords.lng.toFixed(5)}).
              </div>
              <StationsMap
                center={anchorCoords}
                stations={stations}
                anchorPickMode
                pickedCoords={anchorCoords}
                onPickCoords={(c) => setAnchorCoords(c)}
                onSelectStation={(st) => startEditStationAnchor(st)}
                heightClass="h-[420px]"
              />

              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <p className="mb-2 text-xs font-extrabold text-slate-700">
                  Chọn nhanh Trạm hiện có để tinh chỉnh Neo ({stations.length}):
                </p>
                <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                  {stations.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => startEditStationAnchor(s)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        selectedStation?.id === s.id
                          ? 'border-station-verified bg-station-verified text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-800'
                      }`}
                    >
                      {s.display_name} ({s.trust_score})
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleSaveAnchor(e)}
              className="h-fit space-y-3 rounded-3xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
            >
              <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
                <MapPin className="h-4 w-4 text-red-600" />
                {promotingCandidate
                  ? `Duyệt & Gắn Neo từ nguồn: ${promotingCandidate.display_name}`
                  : selectedStation
                    ? `Cập nhật Neo: ${selectedStation.display_name}`
                    : 'Chọn 1 nguồn ở Tab 1 hoặc 1 Trạm bên trái'}
              </h2>

              <input
                required
                value={anchorName}
                onChange={(e) => setAnchorName(e.target.value)}
                placeholder="Tên hiển thị của Trạm"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
              <select
                value={anchorCategory}
                onChange={(e) => setAnchorCategory(e.target.value as StationCategoryId)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                {STATION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                required
                value={anchorAddress}
                onChange={(e) => setAnchorAddress(e.target.value)}
                placeholder="Địa chỉ thực tế"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />

              {promotingCandidate && (
                <input
                  required
                  value={anchorPhone}
                  onChange={(e) => setAnchorPhone(e.target.value)}
                  placeholder="SĐT Trạm (sẽ mã hóa AES-256-GCM)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              )}

              <div>
                <label className="font-bold text-slate-700">
                  Bán kính phục vụ Neo: {anchorRadiusKm} km
                </label>
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={anchorRadiusKm}
                  onChange={(e) => setAnchorRadiusKm(Number(e.target.value))}
                  className="mt-1 w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={anchorPriceMin}
                  onChange={(e) => setAnchorPriceMin(Number(e.target.value))}
                  placeholder="Giá thấp nhất"
                  className="rounded-xl border border-slate-300 px-3 py-2"
                />
                <input
                  type="number"
                  value={anchorPriceMax}
                  onChange={(e) => setAnchorPriceMax(Number(e.target.value))}
                  placeholder="Giá cao nhất"
                  className="rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <input
                value={anchorHours}
                onChange={(e) => setAnchorHours(e.target.value)}
                placeholder="Giờ hoạt động (VD: 24/7 hoặc 07:00 - 22:00)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />

              <div className="flex flex-wrap gap-3 pt-1 font-bold text-slate-800">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={anchorTier === 'verified_anchor'}
                    onChange={(e) =>
                      setAnchorTier(e.target.checked ? 'verified_anchor' : 'community_listed')
                    }
                  />
                  Tầng 1 (Xác thực)
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={anchorLateNight}
                    onChange={(e) => setAnchorLateNight(e.target.checked)}
                  />
                  Mở khuya
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={anchorOnDuty}
                    onChange={(e) => setAnchorOnDuty(e.target.checked)}
                  />
                  Bật Trực chiến
                </label>
              </div>

              <button
                type="submit"
                data-testid="save-anchor-btn"
                disabled={!promotingCandidate && !selectedStation}
                className="w-full rounded-xl bg-station-verified py-3 font-extrabold text-white shadow hover:bg-teal-800 disabled:opacity-50"
              >
                {promotingCandidate ? 'Duyệt & Xuất Bản Trạm Ngay' : 'Lưu Cập Nhật Neo Trạm'}
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: DEMAND GAP RADAR */}
        {activeTab === 'gaps' && (
          <div className="space-y-4">
            <StationsMap
              center={{ lat: CAN_THO_CENTER.lat, lng: CAN_THO_CENTER.lng }}
              stations={stations}
              demandGaps={demandGaps}
              heightClass="h-80"
            />

            <div className="grid gap-3 md:grid-cols-2">
              {demandGaps.map((gap) => (
                <div
                  key={gap.id}
                  data-testid="demand-gap-card"
                  className="rounded-2xl border border-red-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-extrabold text-red-800">
                        <Flame className="h-3.5 w-3.5" /> {gap.demand_count} lượt thiếu Tầng 1
                      </span>
                      <h3 className="mt-1.5 text-sm font-extrabold text-slate-950">
                        {CATEGORY_BY_ID[gap.category].label} — {gap.ward_name}
                      </h3>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    <strong>Yêu cầu mới nhất:</strong> &ldquo;{gap.latest_need}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCreateGapTask(gap)}
                    className="mt-3 inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tạo nhiệm vụ tìm nguồn (đẩy về Tab 1)
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: ROOT ADMIN GOVERNANCE & TELEMETRY */}
        {activeTab === 'root' && (
          <div className="space-y-5">
            {telemetry && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Trạm Tầng 1 (Xác thực)', telemetry.tier1Stations, 'text-station-verified'],
                  ['Điểm Tầng 2 (Tham khảo)', telemetry.tier2Stations, 'text-amber-600'],
                  ['Cảnh báo Theo dõi Hot', telemetry.hotMonitoringCount, 'text-red-600'],
                  ['Điểm Nhu cầu Trống', telemetry.openUnmetDemandsCount, 'text-rose-700'],
                ].map(([label, val, color]) => (
                  <div
                    key={String(label)}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div className="text-[11px] font-bold text-slate-500">{label}</div>
                    <div className={`mt-1 text-2xl font-black tabular-nums ${color}`}>{val}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
              <form
                onSubmit={(e) => void handleUpsertAdmin(e)}
                className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
              >
                <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <Users className="h-4 w-4 text-station-verified" />
                  Cấp quyền Admin Địa bàn (Root Only)
                </h2>
                <input
                  required
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="Email tài khoản Supabase Auth"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Họ tên Admin Địa bàn"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as 'local_admin' | 'root_admin')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                >
                  <option value="local_admin">Admin Địa bàn (theo tỉnh)</option>
                  <option value="root_admin">Root Admin (34 tỉnh toàn quốc)</option>
                </select>
                {newAdminRole === 'local_admin' && (
                  <select
                    value={newAdminProvince}
                    onChange={(e) => setNewAdminProvince(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  >
                    {VIETNAM_34_PROVINCES.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="submit"
                  className="w-full rounded-xl bg-slate-900 py-2.5 font-extrabold text-white"
                >
                  Lưu phân quyền RBAC
                </button>
              </form>

              <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="text-sm font-black text-slate-950">
                  Danh sách Quản trị viên ({adminProfiles.length})
                </h3>
                {adminProfiles.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    Cần đăng nhập bằng quyền Root Admin để xem &amp; quản trị danh sách tài khoản.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {adminProfiles.map((a) => (
                      <div
                        key={a.user_id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-extrabold text-slate-900">{a.full_name}</div>
                          <div className="text-slate-600">{a.email}</div>
                        </div>
                        <div className="text-right">
                          <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-teal-300">
                            {a.role}
                          </span>
                          <div className="mt-1 text-[11px] text-slate-600">
                            Phạm vi: {a.assigned_province_slugs.join(', ')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
