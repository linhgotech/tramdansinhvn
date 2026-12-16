'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  CAN_THO_CENTER,
  CATEGORY_BY_ID,
  type StationPublicRecord,
} from '@tram-dan-sinh/shared';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Power,
  Webhook,
} from 'lucide-react';
import {
  fetchNearbyStations,
  patchPartnerOnDuty,
  postStationClaim,
} from '@/lib/api-client';
import { FALLBACK_STATIONS } from '@/lib/fallback-data';

export default function PartnerPortalPage() {
  const [stations, setStations] = useState<StationPublicRecord[]>(FALLBACK_STATIONS);
  const [selectedId, setSelectedId] = useState<string>(FALLBACK_STATIONS[0]!.id);
  const [toggling, setToggling] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Claim Station form
  const [claimStationId, setClaimStationId] = useState<string>(
    FALLBACK_STATIONS.find((s) => s.tier === 'community_listed')?.id ?? FALLBACK_STATIONS[0]!.id,
  );
  const [claimantName, setClaimantName] = useState('');
  const [claimantPhone, setClaimantPhone] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [claimResult, setClaimResult] = useState<string | null>(null);

  useEffect(() => {
    void fetchNearbyStations({
      lat: CAN_THO_CENTER.lat,
      lng: CAN_THO_CENTER.lng,
      maxRadiusMeters: 15_000,
    }).then((list) => {
      if (list.length > 0) setStations(list);
    });
  }, []);

  const currentStation = stations.find((s) => s.id === selectedId) ?? stations[0];
  const tier2Stations = stations.filter((s) => s.tier === 'community_listed');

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
      setStatusMsg(
        nextState
          ? 'Đã BẬT Trực chiến! Trạm của bạn đã được đẩy lên vị trí ưu tiên trên Radar.'
          : 'Đã TẮT Trực chiến (Tạm nghỉ). Khách sẽ thấy trạng thái nghỉ của bạn.',
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Không thể đổi trạng thái lúc này.');
    } finally {
      setToggling(false);
    }
  };

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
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
    } catch (err) {
      setClaimResult(err instanceof Error ? err.message : 'Gửi yêu cầu thất bại.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="bg-surface-night text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-teal-300">
            <ArrowLeft className="h-4 w-4" /> Về Trang Cư Dân
          </Link>
          <span className="text-xs font-extrabold text-amber-300">CỔNG ĐỐI TÁC TRẠM NEO</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-6">
        {/* Giant 1-Button On-Duty Toggle */}
        {currentStation && (
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-lg font-black text-slate-950">Nút Gạt Trực Chiến Thời Gian Thực</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-station-verified-bg px-2.5 py-1 text-xs font-bold text-station-verified">
                <BadgeCheck className="h-3.5 w-3.5" /> Trust {currentStation.trust_score}/100
              </span>
            </div>

            <div className="mt-3">
              <label className="text-xs font-bold text-slate-600">Chọn Trạm của bạn:</label>
              <select
                value={currentStation.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-bold text-slate-900"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name} ({CATEGORY_BY_ID[s.category].shortLabel})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              data-testid="partner-onduty-toggle"
              disabled={toggling}
              onClick={() => void handleToggleOnDuty()}
              className={`mt-5 flex min-h-[84px] w-full flex-col items-center justify-center rounded-2xl px-6 py-4 text-white shadow-lg transition active:scale-[0.99] disabled:opacity-60 ${
                currentStation.is_on_duty
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-slate-700 hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-2 text-lg font-black">
                <Power className="h-6 w-6" />
                {currentStation.is_on_duty ? 'ĐANG TRỰC CHIẾN (ƯU TIÊN TOP)' : 'ĐANG TẠM NGHỈ'}
              </div>
              <span className="mt-1 text-xs font-medium opacity-90">
                {toggling
                  ? 'Đang đồng bộ trạng thái tức thì...'
                  : 'Chạm 1 lần để đổi trạng thái Trực chiến / Tạm nghỉ'}
              </span>
            </button>

            {statusMsg && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-teal-50 px-3.5 py-2.5 text-xs font-bold text-teal-900">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}
          </section>
        )}

        {/* Claim Station Registration */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
            <Building2 className="h-5 w-5 text-amber-600" />
            Đăng ký &ldquo;Tôi là chủ cơ sở này&rdquo; (Nâng Tầng 2 → Trạm Neo Tầng 1)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Chủ cơ sở trên danh sách Điểm Tham Khảo Tầng 2 xác nhận sở hữu để nhận huy hiệu Xác thực
            và mở khóa nút gạt Trực chiến.
          </p>

          <form onSubmit={(e) => void handleClaim(e)} className="mt-4 space-y-3 text-sm">
            <select
              value={claimStationId}
              onChange={(e) => setClaimStationId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
            >
              {(tier2Stations.length > 0 ? tier2Stations : stations).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.display_name} — {s.address_text}
                </option>
              ))}
            </select>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={claimantName}
                onChange={(e) => setClaimantName(e.target.value)}
                placeholder="Họ tên chủ cơ sở"
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs"
              />
              <input
                required
                value={claimantPhone}
                onChange={(e) => setClaimantPhone(e.target.value)}
                placeholder="SĐT / Zalo xác minh (VD: 0907123456)"
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs"
              />
            </div>

            <textarea
              required
              minLength={6}
              rows={2}
              value={proofNote}
              onChange={(e) => setProofNote(e.target.value)}
              placeholder="Mô tả địa chỉ bảng hiệu, khung giá niêm yết & giờ trực đêm..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs"
            />

            {claimResult && (
              <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                {claimResult}
              </div>
            )}

            <button
              type="submit"
              className="rounded-xl bg-station-verified px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-teal-800"
            >
              Gửi yêu cầu Xác nhận Chủ cơ sở
            </button>
          </form>
        </section>

        {/* Zalo / Telegram Webhook Integration Card */}
        <section className="rounded-3xl border border-slate-200 bg-slate-900 p-5 text-xs text-slate-200">
          <h3 className="flex items-center gap-2 font-extrabold text-teal-300">
            <Webhook className="h-4 w-4" /> Bật/Tắt Trực chiến nhanh qua Bot Zalo / Telegram (HMAC-SHA256)
          </h3>
          <p className="mt-1.5 leading-relaxed text-slate-300">
            Chủ Trạm Neo có thể nhắn cú pháp <code className="text-white">/truc</code> hoặc{' '}
            <code className="text-white">/nghi</code> cho Bot Zalo OA / Telegram của Trạm Dân Sinh.
            Bot gọi <code className="text-teal-300">POST /api/v1/webhooks/partner-toggle</code> có ký
            chữ ký bảo mật <code className="text-teal-300">x-webhook-signature</code>.
          </p>
        </section>
      </main>
    </div>
  );
}
