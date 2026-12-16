'use client';

import { useState, type FormEvent } from 'react';
import {
  CATEGORY_BY_ID,
  type RevealPhoneResponse,
  type ReviewReportReason,
  type StationPublicRecord,
} from '@tram-dan-sinh/shared';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  Clock,
  Flag,
  MapPin,
  MessageCircle,
  Moon,
  Phone,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { formatDistanceVi, formatPriceRange } from '@/lib/device';
import {
  postRevealStationPhone,
  postStationClaim,
  postStationReview,
} from '@/lib/api-client';
import { TurnstileChallenge } from './TurnstileChallenge';
import { AppModal } from '@/components/ui/AppModal';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { LuminousRing } from '@/components/ui/LuminousRing';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { useToast } from '@/components/ui/ToastProvider';

const REPORT_REASON_OPTIONS: SelectOption[] = [
  {
    value: 'overcharging',
    label: 'Báo giá chặt chém / Không minh bạch',
    sublabel: 'Thu phí vượt xa khung giá tham khảo đã niêm yết',
  },
  {
    value: 'scam',
    label: 'Dấu hiệu lừa đảo / Không đúng cơ sở',
    sublabel: 'Địa chỉ hoặc dịch vụ sai sự thật',
  },
  {
    value: 'rude',
    label: 'Thái độ kém / Không hỗ trợ',
    sublabel: 'Ứng xử thiếu chuẩn mực với khách hàng',
  },
];

interface StationCardProps {
  station: StationPublicRecord;
  callerCoords?: { lat: number; lng: number };
}

export function StationCard({ station, callerCoords }: StationCardProps) {
  const { pushToast } = useToast();
  const isTier1 = station.tier === 'verified_anchor';
  const catMeta = CATEGORY_BY_ID[station.category];

  const [revealing, setRevealing] = useState(false);
  const [showTurnstile, setShowTurnstile] = useState(false);
  const [revealed, setRevealed] = useState<RevealPhoneResponse | null>(null);
  const [revealError, setRevealError] = useState<string | null>(null);

  // 1-tap Verified Post-Call Review state + Custom Bad Report Modal
  const [reviewSubmitted, setReviewSubmitted] = useState<string | null>(null);
  const [showBadReportModal, setShowBadReportModal] = useState(false);
  const [reportReason, setReportReason] = useState<ReviewReportReason>('overcharging');
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Tier 2 -> Tier 1 Claim Station Custom Modal
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimName, setClaimName] = useState('');
  const [claimPhone, setClaimPhone] = useState('');
  const [claimProof, setClaimProof] = useState('');
  const [claimDoneMsg, setClaimDoneMsg] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  const executeReveal = async (token: string) => {
    setRevealing(true);
    setShowTurnstile(false);
    setRevealError(null);
    try {
      const res = await postRevealStationPhone(station.id, {
        turnstileToken: token,
        callerLat: callerCoords?.lat,
        callerLng: callerCoords?.lng,
      });
      setRevealed(res);
      pushToast({
        tone: 'success',
        title: `Đã mở khóa SĐT ${station.display_name}`,
        description: 'Bạn có thể gọi trực tiếp hoặc nhắn Zalo ngay bây giờ.',
      });
    } catch (err) {
      setRevealError(err instanceof Error ? err.message : 'Không thể mở số lúc này.');
    } finally {
      setRevealing(false);
    }
  };

  const handleRevealClick = () => {
    setRevealError(null);
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()) {
      setShowTurnstile(true);
      return;
    }
    void executeReveal(`dev-turnstile-${Date.now()}`);
  };

  const handleQuickReview = async (
    isHelpful: boolean,
    answered: boolean,
    reason: ReviewReportReason = 'none',
  ) => {
    if (!revealed) return;
    setSubmittingReview(true);
    try {
      const res = await postStationReview(station.id, {
        callSessionId: revealed.callSessionId,
        reviewToken: revealed.reviewToken,
        isHelpful,
        answered,
        rating: isHelpful ? 5 : reason === 'none' ? 3 : 1,
        reportReason: reason,
        comment: comment.trim(),
      });
      const msg = `Đã ghi nhận đánh giá xác thực! Trust Score mới: ${res.newTrustScore}/100.`;
      setReviewSubmitted(msg);
      setShowBadReportModal(false);
      pushToast({
        tone: reason === 'none' ? 'success' : 'info',
        title: 'Cảm ơn đánh giá hậu cuộc gọi',
        description: msg,
      });
    } catch (err) {
      setRevealError(err instanceof Error ? err.message : 'Không thể gửi đánh giá.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    try {
      const res = await postStationClaim(station.id, {
        claimantName: claimName,
        claimantPhone: claimPhone,
        proofNote: claimProof,
      });
      setClaimDoneMsg(res.message);
      setShowClaimModal(false);
      pushToast({
        tone: 'success',
        title: 'Đã gửi yêu cầu xác nhận chủ cơ sở',
        description: res.message,
      });
    } catch (err) {
      setRevealError(err instanceof Error ? err.message : 'Không thể gửi yêu cầu xác nhận chủ.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <article
      data-testid={isTier1 ? 'station-card-tier1' : 'station-card-tier2'}
      className={`glass-card relative flex flex-col justify-between rounded-[24px] p-4 transition duration-200 hover:-translate-y-0.5 ${
        isTier1
          ? 'ring-1 ring-teal-300/80'
          : 'ring-1 ring-amber-300/80'
      }`}
    >
      <div>
        {/* Top Row: Tier Badges + Luminous Trust Ring */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {isTier1 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-1 text-[11px] font-extrabold text-teal-800 ring-1 ring-teal-400/40">
                  <BadgeCheck className="h-3.5 w-3.5 text-teal-600" /> Tầng 1 • Xác thực
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 ring-1 ring-amber-400/45">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" /> Tầng 2 • Tham khảo
                </span>
              )}

              {station.is_on_duty && (
                <span className="btn-luminous-aqua inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  Đang trực chiến
                </span>
              )}

              {station.is_late_night && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-100/90 px-2.5 py-1 text-[10px] font-extrabold text-violet-900">
                  <Moon className="h-3 w-3 text-luminous-violet" /> Mở khuya
                </span>
              )}
            </div>

            <h3 className="text-base font-black leading-snug tracking-tight text-slate-950">
              {station.display_name}
            </h3>

            <div className="space-y-1 text-xs font-medium text-slate-600">
              <p className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-luminous-violet" />
                <span>{station.address_text}</span>
              </p>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-teal-600" />
                  {station.operating_hours?.label ?? '07:00 - 22:00'}
                </span>
                <span>• {catMeta.shortLabel}</span>
                <span>• {station.reviews_count} đánh giá</span>
              </p>
            </div>
          </div>

          {/* Signature Luminous Progress Ring for Trust Score */}
          <div className="flex shrink-0 flex-col items-center">
            <LuminousRing
              value={station.trust_score}
              max={100}
              size={64}
              strokeWidth={5.5}
              centerLabel={String(station.trust_score)}
              subLabel="Trust"
            />
            <span className="mt-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-teal-800 shadow-xs">
              {formatDistanceVi(station.distance_meters)}
            </span>
          </div>
        </div>

        {/* Price Box & Tier 2 Transparency Notice */}
        <div className="glass-row mt-3 rounded-2xl px-3.5 py-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600">Khung giá tham khảo</span>
            <span className="font-black tabular-nums text-slate-950">
              {formatPriceRange(station.price_min, station.price_max)}
            </span>
          </div>
          {station.price_note && (
            <p className="mt-1 text-[11px] font-medium text-slate-600">{station.price_note}</p>
          )}
          {!isTier1 && (
            <p className="mt-1.5 text-[11px] font-bold text-amber-800">
              Lưu ý minh bạch: Điểm tham khảo từ nguồn công khai — vui lòng thỏa thuận giá rõ trước
              khi thực hiện.
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {revealError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs font-bold text-rose-700">
            {revealError}
          </div>
        )}

        <CountdownProgressBar
          active={revealing}
          variant="compact"
          estimatedMs={1600}
          label="Đang giải mã & mở khóa SĐT bảo mật..."
        />

        <CountdownProgressBar
          active={submittingReview}
          variant="compact"
          estimatedMs={1500}
          label="Đang cập nhật Trust Score hậu cuộc gọi..."
        />

        {/* Protected Anti-Scrape Phone Unlock */}
        {!revealed ? (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="reveal-phone-btn"
                disabled={revealing}
                onClick={handleRevealClick}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold sm:text-sm ${
                  isTier1 ? 'btn-luminous-aqua' : 'btn-luminous-amber'
                } disabled:opacity-60`}
              >
                <Phone className="h-4 w-4" />
                {revealing
                  ? 'Đang mở khóa số...'
                  : `Hiện số (${station.phone_masked}) & Gọi`}
              </button>

              {!isTier1 && !claimDoneMsg && (
                <button
                  type="button"
                  data-testid="claim-station-btn"
                  onClick={() => setShowClaimModal(true)}
                  className="btn-luminous-pearl inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold text-amber-900"
                >
                  <Building2 className="h-3.5 w-3.5 text-amber-600" /> Tôi là chủ cơ sở này
                </button>
              )}
            </div>

            {showTurnstile && (
              <TurnstileChallenge
                onToken={(token) => void executeReveal(token)}
                onError={(msg) => {
                  setShowTurnstile(false);
                  setRevealError(msg);
                }}
              />
            )}
          </>
        ) : (
          <div className="banner-iridescent space-y-2.5 rounded-[22px] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-slate-700">
                  Số liên hệ đã mở khóa bảo mật:
                </div>
                <div
                  data-testid="revealed-phone-text"
                  className="text-lg font-black tracking-tight tabular-nums text-slate-950"
                >
                  {revealed.phone}
                </div>
              </div>
              <div className="flex gap-2">
                <a
                  href={revealed.telUri}
                  className="btn-luminous-aqua inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
                >
                  <Phone className="h-3.5 w-3.5" /> Gọi ngay
                </a>
                <a
                  href={revealed.zaloUri}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-luminous-violet inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Zalo
                </a>
              </div>
            </div>

            {/* 1-Tap Verified Call-to-Review */}
            {reviewSubmitted ? (
              <p className="rounded-xl bg-white/80 px-3 py-2 text-xs font-extrabold text-teal-800">
                {reviewSubmitted}
              </p>
            ) : (
              <div className="border-t border-white/75 pt-2.5">
                <p className="text-[11px] font-extrabold text-slate-800">
                  Đánh giá nhanh sau cuộc gọi (nuôi Trust Score thật):
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => void handleQuickReview(true, true, 'none')}
                    className="btn-luminous-aqua inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold"
                  >
                    <ThumbsUp className="h-3 w-3" /> Gọi tốt &amp; Hài lòng
                  </button>
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => void handleQuickReview(false, false, 'unreachable')}
                    className="btn-luminous-pearl inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold text-amber-900"
                  >
                    Thuê bao / Không nghe
                  </button>
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => setShowBadReportModal(true)}
                    className="btn-luminous-rose inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold"
                  >
                    <ThumbsDown className="h-3 w-3" /> Báo chặt chém / Xấu
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {claimDoneMsg && (
          <div className="rounded-2xl border border-teal-200 bg-teal-50/90 px-3 py-2 text-xs font-extrabold text-teal-900">
            {claimDoneMsg}
          </div>
        )}
      </div>

      {/* Synchronized Luminous Frost Popup: Bad Report */}
      <AppModal
        open={showBadReportModal}
        onClose={() => setShowBadReportModal(false)}
        title="Báo cáo chất lượng & Cảnh báo Admin"
        subtitle={station.display_name}
        icon={<Flag className="h-5 w-5 text-pink-600" />}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3.5 text-xs">
          <CountdownProgressBar
            active={submittingReview}
            variant="compact"
            estimatedMs={1600}
            label="Đang gửi báo cáo cảnh báo Admin..."
          />

          <div>
            <label className="mb-1.5 block font-extrabold text-slate-800">
              Chọn lý do phản ánh (hỗ trợ tìm nhanh):
            </label>
            <SearchableSelect
              value={reportReason}
              onChange={(v) => setReportReason(v as ReviewReportReason)}
              options={REPORT_REASON_OPTIONS}
              searchPlaceholder="Tìm nhanh lý do..."
              ariaLabel="Lý do phản ánh"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-extrabold text-slate-800">
              Ghi chú thực tế giúp Admin xác minh:
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="VD: Báo giá cao hơn nhiều so với khung giá, hoặc không đúng địa chỉ..."
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowBadReportModal(false)}
              className="btn-luminous-pearl rounded-full px-4 py-2 text-xs font-extrabold"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={submittingReview}
              onClick={() => void handleQuickReview(false, true, reportReason)}
              className="btn-luminous-rose rounded-full px-5 py-2 text-xs font-extrabold disabled:opacity-60"
            >
              Gửi báo cáo &amp; Cảnh báo Admin
            </button>
          </div>
        </div>
      </AppModal>

      {/* Synchronized Luminous Frost Popup: Claim Station */}
      <AppModal
        open={showClaimModal}
        onClose={() => setShowClaimModal(false)}
        title="Xác nhận chủ cơ sở (Claim Station)"
        subtitle={`Nâng cấp "${station.display_name}" lên Tầng 1 + Nút Trực chiến`}
        icon={<Building2 className="h-5 w-5 text-luminous-violet" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleClaimSubmit(e)} className="space-y-3 text-xs">
          <CountdownProgressBar
            active={claiming}
            variant="compact"
            estimatedMs={2000}
            label="Đang gửi hồ sơ xác minh chủ cơ sở..."
          />

          <div>
            <label className="mb-1 block font-extrabold text-slate-800">Họ tên chủ cơ sở *</label>
            <input
              required
              value={claimName}
              onChange={(e) => setClaimName(e.target.value)}
              placeholder="VD: Nguyễn Văn Minh"
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block font-extrabold text-slate-800">
              Số điện thoại xác minh / Zalo *
            </label>
            <input
              required
              value={claimPhone}
              onChange={(e) => setClaimPhone(e.target.value)}
              placeholder="VD: 0907123456"
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block font-extrabold text-slate-800">
              Ghi chú biển hiệu, khung giá &amp; giờ mở cửa *
            </label>
            <textarea
              required
              minLength={6}
              rows={3}
              value={claimProof}
              onChange={(e) => setClaimProof(e.target.value)}
              placeholder="Mô tả địa chỉ bảng hiệu, mức giá tham khảo và giờ nhận khách..."
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowClaimModal(false)}
              className="btn-luminous-pearl rounded-full px-4 py-2 text-xs font-extrabold"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={claiming}
              className="btn-luminous-violet rounded-full px-5 py-2 text-xs font-extrabold disabled:opacity-60"
            >
              {claiming ? 'Đang gửi...' : 'Gửi yêu cầu Claim Station'}
            </button>
          </div>
        </form>
      </AppModal>
    </article>
  );
}
