'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CAN_THO_CENTER,
  CATEGORY_BY_ID,
  type StationPublicRecord,
} from '@tram-dan-sinh/shared';
import {
  Building2,
  CheckCircle2,
  Power,
  Search,
  Sparkles,
  Webhook,
} from 'lucide-react';
import {
  fetchNearbyStations,
  patchPartnerOnDuty,
  postStationClaim,
} from '@/lib/api-client';
import { FALLBACK_STATIONS } from '@/lib/fallback-data';
import { AppHeader } from '@/components/AppHeader';
import { AppInstallBanner } from '@/components/AppInstallHub';
import { AppModal } from '@/components/ui/AppModal';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { LuminousRing } from '@/components/ui/LuminousRing';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { usePagination } from '@/components/ui/use-pagination';
import { normalizeVi } from '@/components/ui/normalize-vi';
import { useToast } from '@/components/ui/ToastProvider';

export default function PartnerPortalPage() {
  const { pushToast } = useToast();

  const [stations, setStations] = useState<StationPublicRecord[]>(FALLBACK_STATIONS);
  const [syncingList, setSyncingList] = useState(true);
  const [selectedId, setSelectedId] = useState<string>(FALLBACK_STATIONS[0]!.id);
  const [toggling, setToggling] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [stationSearch, setStationSearch] = useState('');

  // Claim Station form
  const [claimStationId, setClaimStationId] = useState<string>(
    FALLBACK_STATIONS.find((s) => s.tier === 'community_listed')?.id ?? FALLBACK_STATIONS[0]!.id,
  );
  const [claimantName, setClaimantName] = useState('');
  const [claimantPhone, setClaimantPhone] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimResult, setClaimResult] = useState<string | null>(null);

  // Webhook setup guide modal
  const [showWebhookModal, setShowWebhookModal] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchNearbyStations({
      lat: CAN_THO_CENTER.lat,
      lng: CAN_THO_CENTER.lng,
      maxRadiusMeters: 15_000,
    })
      .then((list) => {
        if (active && list.length > 0) setStations(list);
      })
      .finally(() => {
        if (active) setSyncingList(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentStation = stations.find((s) => s.id === selectedId) ?? stations[0];
  const tier2Stations = useMemo(
    () => stations.filter((s) => s.tier === 'community_listed'),
    [stations],
  );

  const stationSelectOptions: SelectOption[] = useMemo(
    () =>
      stations.map((s) => ({
        value: s.id,
        label: s.display_name,
        sublabel: `${CATEGORY_BY_ID[s.category].shortLabel} • ${s.is_on_duty ? 'Đang trực chiến' : 'Tạm nghỉ'}`,
        searchText: `${s.display_name} ${s.address_text} ${CATEGORY_BY_ID[s.category].label}`,
      })),
    [stations],
  );

  const claimSelectOptions: SelectOption[] = useMemo(
    () =>
      (tier2Stations.length > 0 ? tier2Stations : stations).map((s) => ({
        value: s.id,
        label: s.display_name,
        sublabel: s.address_text,
        searchText: `${s.display_name} ${s.address_text}`,
      })),
    [tier2Stations, stations],
  );

  const filteredList = useMemo(() => {
    const q = normalizeVi(stationSearch);
    if (!q) return stations;
    return stations.filter((s) =>
      normalizeVi(`${s.display_name} ${s.address_text} ${CATEGORY_BY_ID[s.category].label}`).includes(
        q,
      ),
    );
  }, [stations, stationSearch]);

  const pagination = usePagination(filteredList, 5);

  const handleToggleOnDuty = async () => {
    if (!currentStation) return;
    setToggling(true);
    setStatusMsg(null);
    const nextState = !currentStation.is_on_duty;
    try {
      await patchPartnerOnDuty(currentStation.id, nextState);
      setStations((prev) =>
        prev.map((s) => (s.id === currentStation.id ? { ...s, is_on_duty: nextState } : s)),
      );
      const msg = nextState
        ? 'Đã BẬT Trực chiến! Trạm của bạn đã được đẩy lên vị trí ưu tiên trên Radar.'
        : 'Đã TẮT Trực chiến (Tạm nghỉ). Khách sẽ thấy trạng thái tạm nghỉ của bạn.';
      setStatusMsg(msg);
      pushToast({
        tone: nextState ? 'success' : 'info',
        title: nextState ? 'Đã BẬT Trực chiến' : 'Đã chuyển sang Tạm nghỉ',
        description: currentStation.display_name,
      });
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Không thể đổi trạng thái lúc này.');
    } finally {
      setToggling(false);
    }
  };

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    setClaimResult(null);
    try {
      const res = await postStationClaim(claimStationId, {
        claimantName,
        claimantPhone,
        proofNote,
      });
      setClaimResult(res.message);
      setClaimantName('');
      setClaimantPhone('');
      setProofNote('');
      pushToast({
        tone: 'success',
        title: 'Đã gửi hồ sơ Claim Station',
        description: res.message,
      });
    } catch (err) {
      setClaimResult(err instanceof Error ? err.message : 'Gửi yêu cầu thất bại.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="min-h-[100dvh] pb-16">
      <AppHeader active="partner" subtitle="Cổng Đối Tác Trạm Neo • Trực Chiến 1 Chạm" />

      <main className="mx-auto max-w-5xl space-y-6 px-3 pt-5 sm:px-4">
        <CountdownProgressBar
          active={syncingList}
          estimatedMs={1800}
          label="Đang đồng bộ danh sách Trạm Neo từ hệ thống..."
        />

        <AppInstallBanner />

        {/* Giant 1-Button On-Duty Toggle Bento */}
        {currentStation && (
          <section className="glass-panel rounded-[30px] p-5 sm:p-6">
            <div className="grid gap-5 md:grid-cols-[1fr_180px] md:items-center">
              <div className="space-y-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-[11px] font-extrabold text-teal-800 shadow-xs">
                    <Sparkles className="h-3.5 w-3.5 text-luminous-violet" /> Cổng Đối Tác Trạm Neo
                  </span>
                  <h1 className="mt-2 text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
                    Nút Gạt Trực Chiến Thời Gian Thực
                  </h1>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                    Chọn Trạm của bạn (hỗ trợ tìm nhanh):
                  </label>
                  <SearchableSelect
                    value={currentStation.id}
                    onChange={setSelectedId}
                    options={stationSelectOptions}
                    searchPlaceholder="Gõ tên Trạm hoặc dịch vụ..."
                    ariaLabel="Chọn Trạm của bạn"
                  />
                </div>

                <CountdownProgressBar
                  active={toggling}
                  variant="compact"
                  estimatedMs={1500}
                  label="Đang cập nhật trạng thái Trực chiến lên Radar GPS..."
                />

                <button
                  type="button"
                  data-testid="partner-onduty-toggle"
                  disabled={toggling}
                  onClick={() => void handleToggleOnDuty()}
                  className={`flex min-h-[80px] w-full flex-col items-center justify-center rounded-[24px] px-6 py-4 transition active:scale-[0.99] disabled:opacity-60 ${
                    currentStation.is_on_duty ? 'btn-luminous-aqua' : 'btn-luminous-pearl'
                  }`}
                >
                  <div className="flex items-center gap-2 text-base font-black sm:text-lg">
                    <Power className="h-6 w-6" />
                    {currentStation.is_on_duty
                      ? 'ĐANG TRỰC CHIẾN (ƯU TIÊN TOP)'
                      : 'ĐANG TẠM NGHỈ'}
                  </div>
                  <span className="mt-1 text-xs font-semibold opacity-90">
                    {toggling
                      ? 'Đang đồng bộ trạng thái tức thì...'
                      : 'Chạm 1 lần để đổi trạng thái Trực chiến / Tạm nghỉ'}
                  </span>
                </button>

                {statusMsg && (
                  <div className="glass-row flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-extrabold text-teal-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
                    <span>{statusMsg}</span>
                  </div>
                )}
              </div>

              {/* Right LuminousRing Trust Score Tile */}
              <div className="glass-card flex flex-col items-center justify-center rounded-[24px] p-4 text-center">
                <p className="mb-2 text-xs font-extrabold text-slate-700">Điểm Uy Tín</p>
                <LuminousRing
                  value={currentStation.trust_score}
                  max={100}
                  size={104}
                  strokeWidth={8}
                  centerLabel={`${currentStation.trust_score}`}
                  subLabel="/ 100"
                />
                <button
                  type="button"
                  onClick={() => setShowWebhookModal(true)}
                  className="btn-luminous-pearl mt-3 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold text-luminous-violet"
                >
                  <Webhook className="h-3.5 w-3.5" /> Bot Zalo / TG
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Paginated Managed Stations Quick List (5, 10, 20, 50 pure numbers) */}
        <section className="glass-panel space-y-3.5 rounded-[28px] p-5 sm:p-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-black text-slate-950">
              Danh sách Trạm trong mạng lưới ({filteredList.length})
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-luminous-violet" />
              <input
                type="text"
                value={stationSearch}
                onChange={(e) => {
                  setStationSearch(e.target.value);
                  pagination.setPage(1);
                }}
                placeholder="Tìm nhanh Trạm..."
                className="glass-input w-full rounded-full py-2 pl-10 pr-4 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="space-y-2">
            {pagination.pageItems.map((st) => {
              const isSelected = st.id === currentStation?.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedId(st.id)}
                  className={`glass-row flex w-full items-center justify-between gap-3 rounded-full px-3.5 py-2.5 text-left transition ${
                    isSelected ? 'ring-2 ring-luminous-violet' : 'hover:bg-white/90'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-black tabular-nums ${
                        st.is_on_duty ? 'icon-orb-aqua text-teal-800' : 'icon-orb-violet text-luminous-violet'
                      }`}
                    >
                      {st.trust_score}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-slate-950">
                        {st.display_name}
                      </div>
                      <div className="truncate text-[11px] font-medium text-slate-500">
                        {CATEGORY_BY_ID[st.category].shortLabel} • {st.address_text}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-extrabold ${
                      st.is_on_duty
                        ? 'btn-luminous-aqua'
                        : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {st.is_on_duty ? 'Trực chiến' : 'Tạm nghỉ'}
                  </span>
                </button>
              );
            })}
          </div>

          <PaginationBar
            totalItems={pagination.totalItems}
            page={pagination.page}
            pageSize={pagination.pageSize}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
          />
        </section>

        {/* Claim Station Registration */}
        <section className="glass-panel rounded-[28px] p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-black text-slate-950">
            <span className="icon-orb-amber flex h-8 w-8 items-center justify-center rounded-full">
              <Building2 className="h-4 w-4 text-amber-700" />
            </span>
            Đăng ký &ldquo;Tôi là chủ cơ sở này&rdquo; (Nâng Tầng 2 → Trạm Neo Tầng 1)
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Chủ cơ sở trên danh sách Điểm Tham Khảo Tầng 2 xác nhận sở hữu để nhận huy hiệu Xác thực
            và mở khóa nút gạt Trực chiến.
          </p>

          <form onSubmit={(e) => void handleClaim(e)} className="mt-4 space-y-3.5 text-sm">
            <CountdownProgressBar
              active={claiming}
              variant="compact"
              estimatedMs={2000}
              label="Đang gửi hồ sơ xác nhận chủ cơ sở..."
            />

            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-700">
                Chọn cơ sở cần xác nhận quyền sở hữu (có tìm nhanh):
              </label>
              <SearchableSelect
                value={claimStationId}
                onChange={setClaimStationId}
                options={claimSelectOptions}
                searchPlaceholder="Tìm nhanh tên tiệm, địa chỉ..."
                ariaLabel="Chọn cơ sở Claim Station"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={claimantName}
                onChange={(e) => setClaimantName(e.target.value)}
                placeholder="Họ tên chủ cơ sở"
                className="glass-input rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
              />
              <input
                required
                value={claimantPhone}
                onChange={(e) => setClaimantPhone(e.target.value)}
                placeholder="SĐT / Zalo xác minh (VD: 0907123456)"
                className="glass-input rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
              />
            </div>

            <textarea
              required
              minLength={6}
              rows={2}
              value={proofNote}
              onChange={(e) => setProofNote(e.target.value)}
              placeholder="Mô tả địa chỉ bảng hiệu, khung giá niêm yết & giờ trực đêm..."
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
            />

            {claimResult && (
              <div className="glass-row rounded-2xl px-3.5 py-2.5 text-xs font-extrabold text-teal-900">
                {claimResult}
              </div>
            )}

            <button
              type="submit"
              disabled={claiming}
              className="btn-luminous-violet rounded-full px-6 py-2.5 text-xs font-extrabold disabled:opacity-60"
            >
              {claiming ? 'Đang gửi hồ sơ...' : 'Gửi yêu cầu Xác nhận Chủ cơ sở'}
            </button>
          </form>
        </section>
      </main>

      {/* Custom Luminous Popup: Zalo / Telegram Webhook Guide */}
      <AppModal
        open={showWebhookModal}
        onClose={() => setShowWebhookModal(false)}
        title="Bật/Tắt Trực Chiến Qua Bot Zalo / Telegram"
        subtitle="Bảo mật chữ ký HMAC-SHA256 — thao tác rảnh tay trong 2 giây"
        icon={<Webhook className="h-5 w-5 text-luminous-violet" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3 text-xs leading-relaxed text-slate-700">
          <div className="glass-row rounded-2xl p-3.5">
            <p className="font-extrabold text-slate-950">Cú pháp nhắn tin nhanh:</p>
            <p className="mt-1">
              Nhắn <code className="rounded bg-violet-100 px-1.5 py-0.5 font-bold text-violet-900">/truc</code> để bật
              Trực chiến (ưu tiên lên đầu Radar) hoặc{' '}
              <code className="rounded bg-slate-200 px-1.5 py-0.5 font-bold text-slate-900">/nghi</code> để chuyển sang
              Tạm nghỉ.
            </p>
          </div>
          <div className="glass-row rounded-2xl p-3.5">
            <p className="font-extrabold text-slate-950">Endpoint Webhook bảo mật:</p>
            <p className="mt-1 break-all font-mono text-[11px] text-teal-800">
              POST /api/v1/webhooks/partner-toggle
            </p>
            <p className="mt-1 text-[11px] text-slate-600">
              Bắt buộc kèm header <code className="font-bold">x-webhook-signature</code> ký bằng
              <code className="font-bold"> PARTNER_WEBHOOK_SECRET</code>.
            </p>
          </div>
        </div>
      </AppModal>
    </div>
  );
}
