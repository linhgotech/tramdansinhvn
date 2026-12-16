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
  Loader2,
  MapPin,
  MessageCircle,
  Moon,
  Phone,
  ShieldCheck,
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

interface StationCardProps {
  station: StationPublicRecord;
  callerCoords?: { lat: number; lng: number };
}

export function StationCard({ station, callerCoords }: StationCardProps) {
  const isTier1 = station.tier === 'verified_anchor';
  const catMeta = CATEGORY_BY_ID[station.category];

  const [revealing, setRevealing] = useState(false);
  const [showTurnstile, setShowTurnstile] = useState(false);
  const [revealed, setRevealed] = useState<RevealPhoneResponse | null>(null);
  const [revealError, setRevealError] = useState<string | null>(null);

  // 1-tap Verified Post-Call Review state
  const [reviewSubmitted, setReviewSubmitted] = useState<string | null>(null);
  const [showBadReportForm, setShowBadReportForm] = useState(false);
  const [reportReason, setReportReason] = useState<ReviewReportReason>('overcharging');
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Tier 2 -> Tier 1 Claim Station modal state
  const [showClaimForm, setShowClaimForm] = useState(false);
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
      setReviewSubmitted(
        `Đã ghi nhận đánh giá xác thực! Trust Score mới: ${res.newTrustScore}/100.`,
      );
      setShowBadReportForm(false);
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
      setShowClaimForm(false);
    } catch (err) {
      setRevealError(err instanceof Error ? err.message : 'Không thể gửi yêu cầu xác nhận chủ.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <article
      data-testid={isTier1 ? 'station-card-tier1' : 'station-card-tier2'}
      className={`rounded-2xl p-4 shadow-sm transition ${
        isTier1
          ? 'border-2 border-station-verified bg-white'
          : 'border border-amber-300 bg-amber-50/40'
      }`}
    >
      {/* Top Tier & Trust Badges */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {isTier1 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-station-verified-bg px-2.5 py-0.5 text-[11px] font-extrabold text-station-verified">
              <BadgeCheck className="h-3.5 w-3.5" /> Tầng 1 • Trạm Neo Xác Thực
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5" /> Tầng 2 • Điểm Tham Khảo
            </span>
          )}

          {station.is_on_duty && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              Đang trực chiến
            </span>
          )}

          {station.is_late_night && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-amber-300">
              <Moon className="h-3 w-3" /> Mở khuya
            </span>
          )}
        </div>

        <div className="shrink-0 text-right">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-extrabold tabular-nums text-teal-300">
            <ShieldCheck className="h-3.5 w-3.5" /> {station.trust_score}/100
          </div>
          <div className="mt-0.5 text-[11px] font-bold text-station-verified">
            {formatDistanceVi(station.distance_meters)}
          </div>
        </div>
      </div>

      <h3 className="mt-2 text-base font-extrabold text-slate-950">{station.display_name}</h3>

      <div className="mt-1.5 space-y-1 text-xs text-slate-600">
        <p className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>{station.address_text}</span>
        </p>
        <p className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {station.operating_hours?.label ?? '07:00 - 22:00'}
          </span>
          <span>• {catMeta.shortLabel}</span>
          <span>• {station.reviews_count} đánh giá xác thực</span>
        </p>
      </div>

      {/* Price Box / Tier 2 Transparent Warning */}
      <div className="mt-3 rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-600">Khung giá tham khảo:</span>
          <span className="font-extrabold tabular-nums text-slate-950">
            {formatPriceRange(station.price_min, station.price_max)}
          </span>
        </div>
        {station.price_note && <p className="mt-1 text-[11px] text-slate-600">{station.price_note}</p>}
        {!isTier1 && (
          <p className="mt-1.5 font-semibold text-amber-800">
            Lưu ý minh bạch: Điểm tham khảo từ nguồn công khai — vui lòng thỏa thuận giá rõ trước khi
            thực hiện.
          </p>
        )}
      </div>

      {revealError && <p className="mt-2 text-xs font-semibold text-red-600">{revealError}</p>}

      {/* Protected Anti-Scrape Phone Unlock */}
      {!revealed ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="reveal-phone-btn"
              disabled={revealing}
              onClick={handleRevealClick}
              className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white shadow transition disabled:opacity-60 ${
                isTier1
                  ? 'bg-station-verified hover:bg-teal-800'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {revealing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Đang mở số...
                </>
              ) : (
                <>
                  <Phone className="h-4 w-4" /> Hiện số ({station.phone_masked}) &amp; Gọi
                </>
              )}
            </button>

            {!isTier1 && !claimDoneMsg && (
              <button
                type="button"
                data-testid="claim-station-btn"
                onClick={() => setShowClaimForm((v) => !v)}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-amber-400 bg-white px-3 py-2 text-xs font-extrabold text-amber-900 hover:bg-amber-50"
              >
                <Building2 className="h-4 w-4" /> Tôi là chủ cơ sở này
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
        <div className="mt-3 space-y-2.5 rounded-xl border border-teal-200 bg-teal-50/80 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-teal-800">Số liên hệ đã mở khóa bảo mật:</div>
              <div data-testid="revealed-phone-text" className="text-lg font-black text-slate-950">
                {revealed.phone}
              </div>
            </div>
            <div className="flex gap-2">
              <a
                href={revealed.telUri}
                className="inline-flex items-center gap-1 rounded-xl bg-station-verified px-3.5 py-2 text-xs font-extrabold text-white shadow"
              >
                <Phone className="h-3.5 w-3.5" /> Gọi ngay
              </a>
              <a
                href={revealed.zaloUri}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-2 text-xs font-extrabold text-white shadow"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Zalo
              </a>
            </div>
          </div>

          {/* 1-Tap Verified Call-to-Review */}
          {reviewSubmitted ? (
            <p className="text-xs font-bold text-emerald-900">{reviewSubmitted}</p>
          ) : (
            <div className="border-t border-teal-200 pt-2">
              <p className="text-[11px] font-bold text-slate-800">
                Đánh giá nhanh sau cuộc gọi (nuôi Trust Score thật):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => void handleQuickReview(true, true, 'none')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                >
                  <ThumbsUp className="h-3 w-3" /> Gọi tốt &amp; Hài lòng
                </button>
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => void handleQuickReview(false, false, 'unreachable')}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                >
                  Thuê bao / Không nghe máy
                </button>
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => setShowBadReportForm((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                >
                  <ThumbsDown className="h-3 w-3" /> Báo chặt chém / Xấu
                </button>
              </div>

              {showBadReportForm && (
                <div className="mt-2 space-y-2 rounded-lg bg-white p-2.5 text-xs">
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value as ReviewReportReason)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  >
                    <option value="overcharging">Báo giá chặt chém / Không minh bạch</option>
                    <option value="scam">Dấu hiệu lừa đảo / Không đúng cơ sở</option>
                    <option value="rude">Thái độ kém / Không hỗ trợ</option>
                  </select>
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Ghi chú ngắn giúp Admin xác minh..."
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => void handleQuickReview(false, true, reportReason)}
                    className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white"
                  >
                    Gửi báo cáo &amp; Cảnh báo Admin
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tier 2 Claim Station Inline Form */}
      {claimDoneMsg && (
        <div className="mt-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-bold text-emerald-900">
          {claimDoneMsg}
        </div>
      )}

      {showClaimForm && (
        <form
          onSubmit={(e) => void handleClaimSubmit(e)}
          className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-white p-3 text-xs"
        >
          <p className="font-extrabold text-slate-900">
            Đăng ký xác nhận chủ cơ sở (Nâng cấp Tầng 1 + Nút Trực chiến)
          </p>
          <input
            required
            value={claimName}
            onChange={(e) => setClaimName(e.target.value)}
            placeholder="Họ tên chủ cơ sở"
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            required
            value={claimPhone}
            onChange={(e) => setClaimPhone(e.target.value)}
            placeholder="Số điện thoại xác minh / Zalo (VD: 0907123456)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            required
            minLength={6}
            value={claimProof}
            onChange={(e) => setClaimProof(e.target.value)}
            placeholder="Ghi chú biển hiệu, khung giá & giờ mở cửa..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <button
            type="submit"
            disabled={claiming}
            className="rounded-lg bg-station-verified px-3.5 py-2 font-extrabold text-white"
          >
            {claiming ? 'Đang gửi...' : 'Gửi yêu cầu Claim Station'}
          </button>
        </form>
      )}
    </article>
  );
}
