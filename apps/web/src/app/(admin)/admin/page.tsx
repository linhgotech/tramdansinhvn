'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  CAN_THO_CENTER,
  CATEGORY_BY_ID,
  DISPATCH_CATEGORIES,
  VIETNAM_34_PROVINCES,
  type AdminBentoDashboardPayload,
  type DispatchCategoryId,
  type DispatchRecord,
  type ProviderPublicRecord,
} from '@tram-dan-sinh/shared';
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Bell,
  CheckCircle2,
  Eye,
  Flame,
  Inbox,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  adminResolveDemandGap,
  adminUpdateDispute,
  adminUpsertPriceShield,
  adminVerifyProvider,
  fetchAdminBentoDashboard,
} from '@/lib/api-client';
import { formatVnd } from '@/lib/device';
import { DispatchMap } from '@/components/DispatchMap';
import { WaveBreakdownBarChart, WaveTrendChart } from '@/components/BentoCharts';
import { AppModal } from '@/components/ui/AppModal';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { usePagination } from '@/components/ui/use-pagination';
import { normalizeVi } from '@/components/ui/normalize-vi';
import { useToast } from '@/components/ui/ToastProvider';

type AdminSection =
  | 'overview'
  | 'live_waves'
  | 'providers'
  | 'price_shields'
  | 'security'
  | 'disputes'
  | 'demand_gaps'
  | 'settings';

const SIDEBAR_ITEMS: Array<{
  key: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { key: 'live_waves', label: 'Sóng trực tiếp', icon: Activity },
  { key: 'providers', label: 'Trạm & Micro-Pro', icon: Users },
  { key: 'price_shields', label: 'Khiên Giá', icon: ShieldCheck },
  { key: 'security', label: 'An toàn & Chống bot', icon: ShieldAlert },
  { key: 'disputes', label: 'Hộp thư Khiếu nại', icon: Inbox },
  { key: 'demand_gaps', label: 'Nhu cầu trống', icon: Flame },
  { key: 'settings', label: 'Cài đặt', icon: Settings },
];

const CATEGORY_OPTIONS: SelectOption[] = DISPATCH_CATEGORIES.map((c) => ({
  value: c.id,
  label: c.label,
  sublabel: c.unitLabel,
}));

const PROVINCE_OPTIONS: SelectOption[] = VIETNAM_34_PROVINCES.map((p) => ({
  value: p.code,
  label: p.name,
  searchText: `${p.name} ${p.slug} ${p.code}`,
}));

const ACTIVITY_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'broadcasting', label: 'Đang phát sóng' },
  { key: 'matched', label: 'Đã chốt' },
  { key: 'fallback', label: 'Nhu cầu trống' },
] as const;

/**
 * TRẠM DÂN SINH V3.0 — FINTECH NEO-MINIMAL BENTO CONTROL CENTER
 * Directly follows the uxui1.jpg visual blueprint:
 * - Outer frosted ceramic shell + slim left navigation rail + top global search bar
 * - Holographic Virtual Security Card with Cobalt "Reveal details" button
 * - 3 KPI cards with tabular-nums & % WoW deltas + 2 smooth pastel charts
 * - Dispute Inbox card + Quick Action pill bar + Pill-filtered Activity Table with pure numeric pagination (5/10/20/50)
 */
export default function AdminBentoControlCenterPage() {
  const { pushToast } = useToast();

  const [adminToken, setAdminToken] = useState('demo-root-admin');
  const [tokenDraft, setTokenDraft] = useState('demo-root-admin');
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [section, setSection] = useState<AdminSection>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<'all' | 'broadcasting' | 'matched' | 'fallback'>('all');

  const [actorEmail, setActorEmail] = useState('root@tramdansinh.vn');
  const [actorRole, setActorRole] = useState('root_admin');
  const [dashboard, setDashboard] = useState<AdminBentoDashboardPayload | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>('Đang đồng bộ Fintech Bento Control Center...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals: Inspect Dispatch, Quick Update Price Shield, Verify/Anchor Provider
  const [inspectDispatch, setInspectDispatch] = useState<DispatchRecord | null>(null);
  const [showShieldModal, setShowShieldModal] = useState(false);
  const [shieldProv, setShieldProv] = useState('CT');
  const [shieldCat, setShieldCat] = useState<DispatchCategoryId>('vehicle_rescue');
  const [shieldLabel, setShieldLabel] = useState('Vá vỏ lưu động / Cứu hộ xe nội ô');
  const [shieldMin, setShieldMin] = useState(50_000);
  const [shieldMax, setShieldMax] = useState(180_000);
  const [shieldUnit, setShieldUnit] = useState('VNĐ / lượt');

  const [editingProvider, setEditingProvider] = useState<ProviderPublicRecord | null>(null);
  const [anchorCoords, setAnchorCoords] = useState<{ lat: number; lng: number }>({
    lat: CAN_THO_CENTER.lat,
    lng: CAN_THO_CENTER.lng,
  });
  const [anchorRadiusKm, setAnchorRadiusKm] = useState(4);

  const loadDashboard = useCallback(
    async (showBanner = true) => {
      if (showBanner) {
        setBusyLabel('Đang đồng bộ KPI (+WoW), Sóng trực tiếp & Hộp thư Khiếu nại...');
      }
      try {
        const res = await fetchAdminBentoDashboard(adminToken);
        setActorEmail(res.actor.email);
        setActorRole(res.actor.role);
        setDashboard(res.dashboard);
        setErrorMsg(null);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Không tải được dữ liệu Quản trị.');
      } finally {
        setBusyLabel(null);
      }
    },
    [adminToken],
  );

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await loadDashboard(false);
    };
    void run();
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  // Filtered datasets + Pure-Numeric Pagination (5 / 10 / 20 / 50)
  const filteredDispatches = useMemo(() => {
    const rows = dashboard?.recentDispatches ?? [];
    const q = normalizeVi(globalSearch);
    return rows.filter((d) => {
      if (
        activityFilter === 'broadcasting' &&
        d.status !== 'broadcasting_wave_1' &&
        d.status !== 'broadcasting_wave_2'
      ) {
        return false;
      }
      if (
        activityFilter === 'matched' &&
        d.status !== 'matched' &&
        d.status !== 'in_progress' &&
        d.status !== 'completed'
      ) {
        return false;
      }
      if (activityFilter === 'fallback' && d.status !== 'fallback') return false;
      if (!q) return true;
      return normalizeVi(
        `${d.clean_summary} ${d.id} ${CATEGORY_BY_ID[d.category].label} ${d.status}`,
      ).includes(q);
    });
  }, [dashboard, globalSearch, activityFilter]);
  const dispatchesPage = usePagination(filteredDispatches, 5);

  const filteredProviders = useMemo(() => {
    const rows = dashboard?.providers ?? [];
    const q = normalizeVi(globalSearch);
    if (!q) return rows;
    return rows.filter((p) =>
      normalizeVi(`${p.display_name} ${p.address_text} ${p.provider_type}`).includes(q),
    );
  }, [dashboard, globalSearch]);
  const providersPage = usePagination(filteredProviders, 5);

  const filteredDisputes = useMemo(() => {
    const rows = dashboard?.disputes ?? [];
    const q = normalizeVi(globalSearch);
    if (!q) return rows;
    return rows.filter((d) =>
      normalizeVi(`${d.type} ${d.provider_name ?? ''} ${JSON.stringify(d.details)}`).includes(q),
    );
  }, [dashboard, globalSearch]);
  const disputesPage = usePagination(filteredDisputes, 5);

  const filteredGaps = useMemo(() => {
    const rows = dashboard?.demandGaps ?? [];
    const q = normalizeVi(globalSearch);
    if (!q) return rows;
    return rows.filter((g) =>
      normalizeVi(`${g.raw_need} ${CATEGORY_BY_ID[g.category].label} ${g.province_code}`).includes(q),
    );
  }, [dashboard, globalSearch]);
  const gapsPage = usePagination(filteredGaps, 5);

  const filteredShields = useMemo(() => {
    const rows = dashboard?.priceShields ?? [];
    const q = normalizeVi(globalSearch);
    if (!q) return rows;
    return rows.filter((s) =>
      normalizeVi(`${s.service_label} ${s.province_code} ${CATEGORY_BY_ID[s.category].label}`).includes(q),
    );
  }, [dashboard, globalSearch]);
  const shieldsPage = usePagination(filteredShields, 5);

  const handleVerifyProvider = async (prov: ProviderPublicRecord, isVerified: boolean) => {
    setBusyLabel(`Đang ${isVerified ? 'duyệt CCCD & kích hoạt' : 'tạm ngưng'} ${prov.display_name}...`);
    try {
      await adminVerifyProvider(adminToken, prov.id, {
        isVerified,
        verifyCccd: isVerified,
        lat: editingProvider?.id === prov.id ? anchorCoords.lat : undefined,
        lng: editingProvider?.id === prov.id ? anchorCoords.lng : undefined,
        serviceRadiusMeters: editingProvider?.id === prov.id ? anchorRadiusKm * 1000 : undefined,
      });
      setEditingProvider(null);
      pushToast({
        tone: 'success',
        title: isVerified ? 'Đã duyệt CCCD & kích hoạt Trạm!' : 'Đã cập nhật trạng thái Trạm',
        description: prov.display_name,
      });
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể duyệt đối tác.');
      setBusyLabel(null);
    }
  };

  const handleSavePriceShield = async (e: FormEvent) => {
    e.preventDefault();
    setBusyLabel('Đang cập nhật khung Khiên Giá địa phương...');
    try {
      await adminUpsertPriceShield(adminToken, {
        provinceCode: shieldProv,
        category: shieldCat,
        serviceLabel: shieldLabel,
        minPriceVnd: shieldMin,
        maxPriceVnd: shieldMax,
        unitLabel: shieldUnit,
      });
      setShowShieldModal(false);
      pushToast({ tone: 'success', title: 'Đã lưu Khiên Giá mới!' });
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lưu Khiên Giá thất bại.');
      setBusyLabel(null);
    }
  };

  const handleResolveDispute = async (id: string) => {
    setBusyLabel('Đang đánh dấu đã xử lý hồ sơ tranh chấp...');
    try {
      await adminUpdateDispute(adminToken, id, {
        status: 'resolved',
        resolutionNote: 'Admin đã xác minh và xử lý theo quy chuẩn Khiên Giá.',
      });
      pushToast({ tone: 'success', title: 'Đã đóng hồ sơ tranh chấp!' });
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không cập nhật được tranh chấp.');
      setBusyLabel(null);
    }
  };

  const handleResolveGap = async (id: string) => {
    setBusyLabel('Đang đánh dấu đã phủ thợ điểm nóng Nhu cầu Trống...');
    try {
      await adminResolveDemandGap(adminToken, id);
      pushToast({ tone: 'success', title: 'Đã đánh dấu hoàn tất điểm nóng!' });
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không cập nhật được điểm nóng.');
      setBusyLabel(null);
    }
  };

  const kpis = dashboard?.kpis;

  return (
    <div className="min-h-[100dvh] px-2.5 py-3 sm:px-4 sm:py-5">
      {/* OUTER FROSTED CERAMIC WINDOW SHELL (exact uxui1.jpg frame!) */}
      <div className="bento-shell mx-auto flex min-h-[calc(100dvh-2.5rem)] max-w-[1380px] flex-col overflow-hidden rounded-[28px] lg:flex-row">
        {/* LEFT FIXED SLIM SIDEBAR RAIL (exact uxui1.jpg architecture!) */}
        <aside className="flex shrink-0 flex-col border-b border-bento-border/80 bg-white/50 p-4 lg:w-[232px] lg:border-b-0 lg:border-r">
          <Link href="/" className="mb-5 flex items-center gap-2.5 px-2">
            <div className="btn-cobalt flex h-9 w-9 items-center justify-center rounded-xl">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black tracking-tight text-slate-950">Trạm Dân Sinh</div>
              <div className="text-[10px] font-bold text-slate-400">V3.0 Control Center</div>
            </div>
          </Link>

          <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  data-testid={`admin-nav-${item.key}`}
                  onClick={() => setSection(item.key)}
                  className={`relative flex shrink-0 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                    active
                      ? 'bg-white text-fintech-cobalt-deep shadow-bento-card ring-1 ring-bento-border'
                      : 'text-slate-600 hover:bg-white/60 hover:text-slate-950'
                  }`}
                >
                  {active && (
                    <span className="hidden h-5 w-1 rounded-full bg-fintech-cobalt lg:absolute lg:left-0 lg:block" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-fintech-cobalt' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                  {item.key === 'disputes' && (kpis?.openDisputes ?? 0) > 0 && (
                    <span className="ml-auto rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-black tabular-nums text-rose-700">
                      {kpis?.openDisputes}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto hidden pt-6 lg:block">
            <Link
              href="/"
              className="btn-ceramic flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-bold"
            >
              ← Giao diện Người dân
            </Link>
          </div>
        </aside>

        {/* RIGHT MAIN CONTENT WORKSPACE */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* TOP GLOBAL SEARCH BAR & STATUS HEADER (exact uxui1.jpg top bar!) */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-bento-border/70 bg-white/40 px-4 py-3.5 sm:px-6">
            <div className="relative min-w-[220px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  dispatchesPage.setPage(1);
                  providersPage.setPage(1);
                  disputesPage.setPage(1);
                  gapsPage.setPage(1);
                }}
                placeholder="Tìm nhanh phiên phát sóng, thợ, Khiên Giá hoặc tranh chấp..."
                className="bento-input w-full rounded-full py-2.5 pl-10 pr-10 text-xs font-medium"
              />
              <Sparkles className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fintech-cobalt" />
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSection('disputes')}
                aria-label="Hộp thư Khiếu nại"
                className="bento-circle-btn relative flex h-9 w-9 items-center justify-center rounded-full"
              >
                <Bell className="h-4 w-4 text-amber-500" />
                {(kpis?.openDisputes ?? 0) > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white">
                    {kpis?.openDisputes}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="bento-card hidden items-center gap-2 rounded-full px-3.5 py-1.5 text-left sm:flex"
              >
                <div className="text-right">
                  <div className="text-[11px] font-extrabold text-slate-950">{actorRole}</div>
                  <div className="text-[10px] font-medium text-slate-500">{actorEmail}</div>
                </div>
                <span className="btn-cobalt flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-black">
                  AD
                </span>
              </button>

              <button
                type="button"
                onClick={() => void loadDashboard()}
                aria-label="Đồng bộ dữ liệu"
                className="bento-circle-btn flex h-9 w-9 items-center justify-center rounded-full"
              >
                <RefreshCw className={`h-4 w-4 ${busyLabel ? 'animate-spin text-fintech-cobalt' : ''}`} />
              </button>
            </div>
          </header>

          {/* WORKSPACE BODY */}
          <main className="flex-1 space-y-5 p-4 sm:p-6">
            <CountdownProgressBar
              active={Boolean(busyLabel)}
              estimatedMs={1900}
              label={busyLabel ?? 'Đang xử lý...'}
            />

            {errorMsg && (
              <div className="bento-card flex items-center gap-2 rounded-2xl border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0" /> {errorMsg}
              </div>
            )}

            {/* ================= 1. OVERVIEW FINTECH BENTO-GRID (EXACT uxui1.jpg!) ================= */}
            {section === 'overview' && dashboard && kpis && (
              <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
                {/* LEFT COLUMN: Holographic Virtual Status Card + 4 Category Mini-Cards + Dispute Inbox */}
                <div className="space-y-4">
                  {/* Signature Holographic Virtual Card -> Reveal Details */}
                  <div className="bento-virtual-card rounded-[24px] p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-700">
                        Zero-Trust Radar Shield
                      </span>
                      <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                        9/9 RLS Active
                      </span>
                    </div>

                    <div className="mt-5 flex items-center gap-3">
                      <div className="flex h-9 w-11 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-slate-200 via-white to-slate-300 shadow-inner">
                        <div className="h-4 w-6 rounded border border-slate-400/40" />
                      </div>
                      <div className="font-mono text-xl font-black tracking-wider tabular-nums text-slate-900">
                        TRAMDS •••• {kpis.verifiedProviders}
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-slate-500">
                          Sẵn sàng phát sóng 30s
                        </div>
                        <div className="text-xs font-extrabold text-slate-900">
                          Đã chặn {kpis.botBlocks24h} bot / 24h
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="admin-reveal-security-btn"
                        onClick={() => setSection('security')}
                        className="btn-cobalt inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
                      >
                        <Eye className="h-3.5 w-3.5" /> Reveal details
                      </button>
                    </div>
                  </div>

                  {/* 4 Compact Category Mini-Tiles (mirroring the 4 mini-cards under Virtual Card in uxui1.jpg) */}
                  <div className="grid grid-cols-4 gap-2">
                    {DISPATCH_CATEGORIES.slice(0, 4).map((cat, idx) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSection('price_shields')}
                        className="bento-card flex flex-col items-start justify-between rounded-2xl p-2.5 text-left transition hover:-translate-y-0.5"
                        style={{
                          background:
                            idx === 0
                              ? 'linear-gradient(145deg,#ffffff,#eff6ff)'
                              : idx === 1
                                ? 'linear-gradient(145deg,#ffffff,#ecfdf5)'
                                : idx === 2
                                  ? 'linear-gradient(145deg,#ffffff,#faf5ff)'
                                  : 'linear-gradient(145deg,#ffffff,#fff1f2)',
                        }}
                      >
                        <span className="text-[10px] font-black text-slate-900 line-clamp-1">
                          {cat.shortLabel}
                        </span>
                        <span className="mt-2 text-[10px] font-extrabold tabular-nums text-fintech-cobalt-deep">
                          {Math.round(cat.defaultShieldMinVnd / 1000)}k+
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Dispute Inbox Card (exact bottom-left widget from uxui1.jpg!) */}
                  <div className="bento-card rounded-[24px] p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-slate-950">Dispute inbox</h3>
                      <button
                        type="button"
                        onClick={() => setSection('disputes')}
                        className="text-[11px] font-bold text-fintech-cobalt-deep hover:underline"
                      >
                        Xem tất cả
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-slate-500">
                      Tự động mở khi người dân báo thu sai giá hoặc hệ thống chặn bot.
                    </p>

                    <div className="mt-3 space-y-2">
                      {dashboard.disputes.slice(0, 3).map((d) => (
                        <div
                          key={d.id}
                          className="bento-subcard flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-extrabold text-slate-900">
                              {d.type === 'price_dispute'
                                ? d.provider_name || 'Khiếu nại sai giá'
                                : 'Chặn Bot Turnstile/VAD'}
                            </div>
                            <div className="truncate text-[10px] font-medium text-slate-500">
                              {String(d.details.note ?? d.details.reason ?? 'Cần kiểm tra')}
                            </div>
                          </div>
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                              d.status === 'resolved' ? 'bg-emerald-500' : 'bg-fintech-cobalt'
                            }`}
                          />
                        </div>
                      ))}
                    </div>

                    {/* 2 Bottom Frosted Shortcut Pills (exact bottom-left pair in uxui1.jpg) */}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSection('security')}
                        className="btn-ceramic flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-[11px] font-bold"
                      >
                        <Shield className="h-3.5 w-3.5 text-emerald-600" /> Chống bot
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection('demand_gaps')}
                        className="btn-ceramic flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-[11px] font-bold"
                      >
                        <Flame className="h-3.5 w-3.5 text-fintech-cobalt" /> Nhu cầu trống (
                        {kpis.openDemandGaps})
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: 3 KPI Cards (+WoW) + 2 Pastel Charts + Quick Actions + Pill-Filtered Activity Table */}
                <div className="space-y-4">
                  {/* 3 KPI Cards Strip */}
                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <div className="bento-card rounded-[22px] p-4">
                      <div className="text-xs font-semibold text-slate-500">Phiên hôm nay</div>
                      <div className="mt-1.5 text-2xl font-black tracking-tight tabular-nums text-slate-950">
                        {kpis.dispatchesToday}
                      </div>
                      <div className="mt-1 text-xs font-bold tabular-nums text-emerald-600">
                        +{kpis.dispatchesWoWPercent}% WoW
                      </div>
                    </div>

                    <div className="bento-card rounded-[22px] p-4">
                      <div className="text-xs font-semibold text-slate-500">Khớp &lt; 30 giây</div>
                      <div className="mt-1.5 text-2xl font-black tracking-tight tabular-nums text-slate-950">
                        {kpis.matchedUnder30sRate}%
                      </div>
                      <div className="mt-1 text-xs font-bold tabular-nums text-emerald-600">
                        +{kpis.matchedUnder30sWoWPercent}% WoW
                      </div>
                    </div>

                    <div className="bento-card flex items-center justify-between rounded-[22px] p-4">
                      <div>
                        <div className="text-xs font-semibold text-slate-500">Thợ trực chiến</div>
                        <div className="mt-1.5 text-2xl font-black tracking-tight tabular-nums text-slate-950">
                          {kpis.providersOnDuty} / {kpis.providersTotal}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-500">
                          {kpis.verifiedProviders} đã xác thực CCCD
                        </div>
                      </div>
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-sm font-black tabular-nums text-fintech-cobalt-deep">
                        {kpis.openDemandGaps}
                      </span>
                    </div>
                  </div>

                  {/* 2 Side-by-Side Pastel Charts */}
                  <div className="grid gap-4 md:grid-cols-2">
                    <WaveTrendChart series={dashboard.trendSeries} />
                    <WaveBreakdownBarChart data={dashboard.waveBreakdown} />
                  </div>

                  {/* Quick Actions Pill Bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSection('providers')}
                      className="btn-ceramic inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-fintech-cobalt-deep"
                    >
                      <BadgeCheck className="h-3.5 w-3.5" /> Duyệt thợ mới
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowShieldModal(true)}
                      className="btn-ceramic inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Cập nhật Khiên Giá
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('live_waves')}
                      className="btn-ceramic inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
                    >
                      <Activity className="h-3.5 w-3.5 text-slate-600" /> Mở Sóng trực tiếp
                    </button>
                  </div>

                  {/* Pill-Filtered Activity Table (exact bottom-right table from uxui1.jpg!) */}
                  <div className="bento-card space-y-3 rounded-[24px] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {ACTIVITY_TABS.map((t) => (
                          <button
                            key={t.key}
                            type="button"
                            onClick={() => {
                              setActivityFilter(t.key);
                              dispatchesPage.setPage(1);
                            }}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                              activityFilter === t.key
                                ? 'btn-cobalt'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                      <span className="text-[11px] font-bold text-slate-400">
                        {filteredDispatches.length} phiên phát sóng
                      </span>
                    </div>

                    <div className="space-y-2">
                      {dispatchesPage.pageItems.map((d) => (
                        <div
                          key={d.id}
                          data-testid="admin-dispatch-row"
                          className="bento-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${
                                  d.status === 'matched' || d.status === 'completed'
                                    ? 'bg-emerald-500'
                                    : d.status === 'fallback'
                                      ? 'bg-rose-500'
                                      : 'bg-fintech-cobalt'
                                }`}
                              />
                              <span className="truncate font-extrabold text-slate-950">
                                {d.clean_summary}
                              </span>
                            </div>
                            <div className="mt-0.5 pl-4 text-[11px] font-medium text-slate-500">
                              {CATEGORY_BY_ID[d.category].shortLabel} • Đợt {d.current_wave} •{' '}
                              {d.bids.length} báo giá
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <div className="font-extrabold tabular-nums text-slate-900">
                                {formatVnd(d.price_shield_min)} – {formatVnd(d.price_shield_max)}
                              </div>
                              <div className="text-[10px] font-bold uppercase text-slate-400">
                                {d.status}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setInspectDispatch(d)}
                              className="btn-cobalt rounded-full px-3.5 py-1.5 text-[11px] font-bold"
                            >
                              Chi tiết
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <PaginationBar
                      totalItems={dispatchesPage.totalItems}
                      page={dispatchesPage.page}
                      pageSize={dispatchesPage.pageSize}
                      onPageChange={dispatchesPage.setPage}
                      onPageSizeChange={dispatchesPage.setPageSize}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ================= 2. LIVE WAVES VIEW ================= */}
            {section === 'live_waves' && (
              <section className="bento-card space-y-4 rounded-[24px] p-5">
                <h2 className="text-base font-black text-slate-950">
                  Sóng Phát Trực Tiếp &amp; Lịch Sử Phiên ({filteredDispatches.length})
                </h2>
                <div className="space-y-2.5">
                  {dispatchesPage.pageItems.map((d) => (
                    <div
                      key={d.id}
                      className="bento-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5 text-xs"
                    >
                      <div>
                        <div className="font-extrabold text-slate-950">{d.clean_summary}</div>
                        <div className="mt-0.5 text-slate-500">
                          {CATEGORY_BY_ID[d.category].label} • Trạng thái: <strong>{d.status}</strong>{' '}
                          • {d.bids.length} báo giá
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectDispatch(d)}
                        className="btn-cobalt rounded-full px-4 py-1.5 font-bold"
                      >
                        Xem phiên
                      </button>
                    </div>
                  ))}
                </div>
                <PaginationBar
                  totalItems={dispatchesPage.totalItems}
                  page={dispatchesPage.page}
                  pageSize={dispatchesPage.pageSize}
                  onPageChange={dispatchesPage.setPage}
                  onPageSizeChange={dispatchesPage.setPageSize}
                />
              </section>
            )}

            {/* ================= 3. PROVIDERS & MICRO-PRO VERIFICATION + MAP ANCHOR ================= */}
            {section === 'providers' && (
              <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
                <div className="bento-card space-y-3.5 rounded-[24px] p-5">
                  <h2 className="text-base font-black text-slate-950">
                    Quản Lý Trạm Cố Định &amp; Micro-Pro ({filteredProviders.length})
                  </h2>
                  <div className="space-y-2.5">
                    {providersPage.pageItems.map((p) => (
                      <div
                        key={p.id}
                        className="bento-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-slate-950">{p.display_name}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                p.is_verified
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {p.is_verified ? 'Đã duyệt CCCD' : 'Chờ duyệt CCCD'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {p.address_text} • Uy tín <strong>{p.trust_score}/100</strong> •{' '}
                            {p.is_on_duty ? 'Đang trực chiến' : 'Tạm nghỉ'}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProvider(p);
                              setAnchorCoords({ lat: p.lat, lng: p.lng });
                              setAnchorRadiusKm(Math.max(1, Math.round(p.service_radius_m / 1000)));
                            }}
                            className="btn-ceramic rounded-full px-3 py-1.5 text-[11px] font-bold"
                          >
                            Gắn Neo Map
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleVerifyProvider(p, !p.is_verified)}
                            className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold ${
                              p.is_verified ? 'btn-ceramic text-rose-600' : 'btn-emerald'
                            }`}
                          >
                            {p.is_verified ? 'Tạm khóa' : 'Duyệt CCCD'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    totalItems={providersPage.totalItems}
                    page={providersPage.page}
                    pageSize={providersPage.pageSize}
                    onPageChange={providersPage.setPage}
                    onPageSizeChange={providersPage.setPageSize}
                  />
                </div>

                <div className="space-y-3">
                  <DispatchMap
                    center={anchorCoords}
                    providers={dashboard?.providers ?? []}
                    anchorPickMode={Boolean(editingProvider)}
                    pickedCoords={anchorCoords}
                    onPickCoords={setAnchorCoords}
                    onSelectProvider={(p) => {
                      setEditingProvider(p);
                      setAnchorCoords({ lat: p.lat, lng: p.lng });
                    }}
                    heightClass="h-[360px]"
                  />

                  {editingProvider && (
                    <div className="bento-card space-y-3 rounded-[22px] p-4 text-xs">
                      <div className="flex items-center gap-2 font-black text-slate-950">
                        <MapPin className="h-4 w-4 text-fintech-cobalt" />
                        Chỉnh Neo: {editingProvider.display_name}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Tọa độ ghim: ({anchorCoords.lat.toFixed(5)}, {anchorCoords.lng.toFixed(5)}) •
                        Bán kính phục vụ: <strong>{anchorRadiusKm} km</strong>
                      </p>
                      <input
                        type="range"
                        min={1}
                        max={15}
                        value={anchorRadiusKm}
                        onChange={(e) => setAnchorRadiusKm(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => void handleVerifyProvider(editingProvider, true)}
                        className="btn-cobalt w-full rounded-full py-2.5 font-extrabold"
                      >
                        Lưu tọa độ Neo &amp; Xác thực CCCD
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ================= 4. PRICE SHIELDS MANAGER ================= */}
            {section === 'price_shields' && (
              <section className="bento-card space-y-4 rounded-[24px] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-black text-slate-950">
                    Quản Lý Khung Khiên Giá Địa Phương ({filteredShields.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowShieldModal(true)}
                    className="btn-cobalt rounded-full px-4 py-2 text-xs font-bold"
                  >
                    + Cập nhật Khiên Giá
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {shieldsPage.pageItems.map((ps) => (
                    <div key={ps.id} className="bento-subcard rounded-2xl p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-extrabold text-fintech-cobalt-deep">
                          {ps.province_code} • {CATEGORY_BY_ID[ps.category].shortLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShieldProv(ps.province_code);
                            setShieldCat(ps.category);
                            setShieldLabel(ps.service_label);
                            setShieldMin(ps.min_price_vnd);
                            setShieldMax(ps.max_price_vnd);
                            setShieldUnit(ps.unit_label);
                            setShowShieldModal(true);
                          }}
                          className="font-bold text-fintech-cobalt-deep hover:underline"
                        >
                          Sửa khung giá
                        </button>
                      </div>
                      <h3 className="mt-2 text-sm font-black text-slate-950">{ps.service_label}</h3>
                      <div className="mt-1.5 text-lg font-black tabular-nums text-emerald-700">
                        {formatVnd(ps.min_price_vnd)} – {formatVnd(ps.max_price_vnd)}
                      </div>
                      <div className="text-[11px] text-slate-500">{ps.unit_label}</div>
                    </div>
                  ))}
                </div>

                <PaginationBar
                  totalItems={shieldsPage.totalItems}
                  page={shieldsPage.page}
                  pageSize={shieldsPage.pageSize}
                  onPageChange={shieldsPage.setPage}
                  onPageSizeChange={shieldsPage.setPageSize}
                />
              </section>
            )}

            {/* ================= 5 & 6. SECURITY / DISPUTE INBOX ================= */}
            {(section === 'security' || section === 'disputes') && (
              <section className="bento-card space-y-4 rounded-[24px] p-5">
                <h2 className="text-base font-black text-slate-950">
                  {section === 'security'
                    ? 'An Toàn Hệ Thống, Chống Bot & RLS Zero-Trust'
                    : `Hộp Thư Khiếu Nại & Tranh Chấp Khiên Giá (${filteredDisputes.length})`}
                </h2>

                <div className="space-y-2.5">
                  {disputesPage.pageItems.map((d) => (
                    <div
                      key={d.id}
                      className="bento-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              d.type === 'price_dispute'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-blue-50 text-fintech-cobalt-deep'
                            }`}
                          >
                            {d.type}
                          </span>
                          <span className="font-extrabold text-slate-950">
                            {d.provider_name ?? 'Chặn bot tự động (Turnstile/VAD)'}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-600">
                          {String(d.details.note ?? d.details.reason ?? JSON.stringify(d.details))}
                        </p>
                      </div>

                      {d.status === 'resolved' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Đã xử lý
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleResolveDispute(d.id)}
                          className="btn-cobalt rounded-full px-4 py-1.5 font-bold"
                        >
                          Đánh dấu Đã xử lý
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <PaginationBar
                  totalItems={disputesPage.totalItems}
                  page={disputesPage.page}
                  pageSize={disputesPage.pageSize}
                  onPageChange={disputesPage.setPage}
                  onPageSizeChange={disputesPage.setPageSize}
                />
              </section>
            )}

            {/* ================= 7. DEMAND GAPS RADAR ================= */}
            {section === 'demand_gaps' && (
              <div className="space-y-4">
                <DispatchMap
                  center={CAN_THO_CENTER}
                  providers={dashboard?.providers ?? []}
                  demandGaps={filteredGaps}
                  heightClass="h-80"
                />

                <section className="bento-card space-y-3.5 rounded-[24px] p-5">
                  <h2 className="text-base font-black text-slate-950">
                    Bản Đồ Nhu Cầu Trống — Tự Ghi Nhận Khi Fallback ({filteredGaps.length})
                  </h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {gapsPage.pageItems.map((g) => (
                      <div key={g.id} className="bento-subcard rounded-2xl p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                            {g.province_code} • {CATEGORY_BY_ID[g.category].shortLabel}
                          </span>
                          {g.resolved ? (
                            <span className="font-bold text-emerald-700">Đã phủ thợ</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleResolveGap(g.id)}
                              className="btn-cobalt rounded-full px-3 py-1 text-[11px] font-bold"
                            >
                              Đánh dấu đã phủ
                            </button>
                          )}
                        </div>
                        <p className="mt-2 font-bold text-slate-900">&ldquo;{g.raw_need}&rdquo;</p>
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
                </section>
              </div>
            )}

            {/* ================= 8. SETTINGS ================= */}
            {section === 'settings' && (
              <section className="bento-card max-w-xl space-y-4 rounded-[24px] p-5 text-xs">
                <h2 className="text-base font-black text-slate-950">
                  Cài Đặt Phiên RBAC &amp; Bảo Trì Free Tier
                </h2>
                <p className="text-slate-600">
                  Phiên hiện tại: <strong>{actorEmail}</strong> ({actorRole}). Toàn bộ 9 bảng{' '}
                  <code>tramds_*</code> đang bật RLS và tự dọn rác phiên quá hạn sau 14 ngày qua
                  GitHub Actions Cron.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="btn-cobalt inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-bold"
                >
                  <KeyRound className="h-4 w-4" /> Đổi Token / Khóa phiên RBAC
                </button>
              </section>
            )}
          </main>
        </div>
      </div>

      {/* Custom Synchronized Modals */}
      <AppModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        title="Kết Nối Phiên Quản Trị RBAC"
        subtitle="Nhập Supabase Access Token (JWT) hoặc apikey:<ADMIN_BOOTSTRAP_TOKEN>"
        icon={<KeyRound className="h-5 w-5 text-fintech-cobalt" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3 text-xs">
          <input
            type="password"
            value={tokenDraft}
            onChange={(e) => setTokenDraft(e.target.value)}
            className="bento-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              className="btn-ceramic rounded-full px-4 py-2 font-bold"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminToken(tokenDraft.trim());
                setShowAuthModal(false);
              }}
              className="btn-cobalt rounded-full px-5 py-2 font-bold"
            >
              Kết nối &amp; Tải lại
            </button>
          </div>
        </div>
      </AppModal>

      <AppModal
        open={Boolean(inspectDispatch)}
        onClose={() => setInspectDispatch(null)}
        title="Chi Tiết Phiên Phát Sóng Ngược"
        subtitle={inspectDispatch?.id}
        icon={<Radio className="h-5 w-5 text-fintech-cobalt" />}
        maxWidthClass="max-w-lg"
      >
        {inspectDispatch && (
          <div className="space-y-3 text-xs">
            <div className="bento-subcard rounded-2xl p-3.5">
              <div className="font-extrabold text-slate-950">{inspectDispatch.clean_summary}</div>
              <div className="mt-1 text-slate-600">
                Nhóm: {CATEGORY_BY_ID[inspectDispatch.category].label} • Đợt{' '}
                {inspectDispatch.current_wave} • Trạng thái: <strong>{inspectDispatch.status}</strong>
              </div>
              <div className="mt-1 font-bold text-emerald-700">
                Khiên Giá: {formatVnd(inspectDispatch.price_shield_min)} –{' '}
                {formatVnd(inspectDispatch.price_shield_max)}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-extrabold text-slate-900">
                Báo giá đã nhận ({inspectDispatch.bids.length}):
              </div>
              {inspectDispatch.bids.length === 0 ? (
                <p className="text-slate-500">Chưa có báo giá nào.</p>
              ) : (
                inspectDispatch.bids.map((b) => (
                  <div
                    key={b.id}
                    className="bento-card flex items-center justify-between rounded-2xl p-3"
                  >
                    <div>
                      <div className="font-extrabold text-slate-950">{b.provider_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {b.eta_minutes} phút • {b.status}
                      </div>
                    </div>
                    <div className="text-right font-black tabular-nums text-slate-950">
                      {formatVnd(b.quoted_price_vnd)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </AppModal>

      <AppModal
        open={showShieldModal}
        onClose={() => setShowShieldModal(false)}
        title="Cập Nhật Khung Khiên Giá"
        subtitle="Thiết lập trần/sàn giá minh bạch theo tỉnh & nhóm dịch vụ"
        icon={<ShieldCheck className="h-5 w-5 text-emerald-600" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSavePriceShield(e)} className="space-y-3 text-xs">
          <SearchableSelect
            value={shieldProv}
            onChange={setShieldProv}
            options={PROVINCE_OPTIONS}
            searchPlaceholder="Tìm nhanh tỉnh/thành..."
            ariaLabel="Chọn tỉnh"
          />
          <SearchableSelect
            value={shieldCat}
            onChange={(v) => setShieldCat(v as DispatchCategoryId)}
            options={CATEGORY_OPTIONS}
            searchPlaceholder="Tìm nhanh danh mục..."
            ariaLabel="Chọn nhóm dịch vụ"
          />
          <input
            required
            value={shieldLabel}
            onChange={(e) => setShieldLabel(e.target.value)}
            placeholder="Mô tả gói dịch vụ"
            className="bento-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              required
              value={shieldMin}
              onChange={(e) => setShieldMin(Number(e.target.value))}
              placeholder="Giá sàn (VNĐ)"
              className="bento-input rounded-2xl px-3.5 py-2.5 font-semibold tabular-nums"
            />
            <input
              type="number"
              required
              value={shieldMax}
              onChange={(e) => setShieldMax(Number(e.target.value))}
              placeholder="Giá trần (VNĐ)"
              className="bento-input rounded-2xl px-3.5 py-2.5 font-semibold tabular-nums"
            />
          </div>
          <input
            required
            value={shieldUnit}
            onChange={(e) => setShieldUnit(e.target.value)}
            placeholder="Đơn vị tính (VD: VNĐ / lượt)"
            className="bento-input w-full rounded-2xl px-3.5 py-2.5 font-semibold"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowShieldModal(false)}
              className="btn-ceramic rounded-full px-4 py-2 font-bold"
            >
              Hủy
            </button>
            <button type="submit" className="btn-cobalt rounded-full px-5 py-2 font-bold">
              Lưu Khiên Giá
            </button>
          </div>
        </form>
      </AppModal>
    </div>
  );
}
