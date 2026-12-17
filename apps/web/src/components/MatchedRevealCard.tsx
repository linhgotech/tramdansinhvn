'use client';

import { useState } from 'react';
import type { AcceptBidRevealResponse, DispatchCategoryId } from '@tram-dan-sinh/shared';
import {
  CheckCircle2,
  Eye,
  Flag,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { postDispatchReview } from '@/lib/api-client';
import { formatVnd, savePreferredProviderMemory } from '@/lib/device';
import { DispatchMap } from './DispatchMap';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { useToast } from '@/components/ui/ToastProvider';

const QUICK_REVIEW_TAGS = ['Đến nhanh', 'Giá chuẩn Khiên Giá', 'Thân thiện', 'Tay nghề cao'];

interface MatchedRevealCardProps {
  matched: AcceptBidRevealResponse;
  category: DispatchCategoryId;
  citizenCoords: { lat: number; lng: number };
  onStartNew: () => void;
}

/**
 * Signature Holographic Virtual Card -> Reveal Details (inspired directly by uxui1.jpg)
 * - Keeps phone masked until citizen taps "Reveal Details"
 * - Shows decrypted phone, 1-tap Call/Zalo, MapLibre live directions, and 1-tap Review + Dispute trigger
 */
export function MatchedRevealCard({
  matched,
  category,
  citizenCoords,
  onStartNew,
}: MatchedRevealCardProps) {
  const { pushToast } = useToast();
  const [revealed, setRevealed] = useState(false);
  const [showMap, setShowMap] = useState(false);

  // 1-tap Post-Job Review & Dispute state
  const [rating, setRating] = useState<number>(5);
  const [isPriceHonest, setIsPriceHonest] = useState<boolean>(true);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Giá chuẩn Khiên Giá']);
  const [disputeNote, setDisputeNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewDone, setReviewDone] = useState<string | null>(null);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 4),
    );
  };

  const handleSubmitReview = async () => {
    setSubmitting(true);
    try {
      const res = await postDispatchReview(matched.dispatchId, {
        rating,
        isPriceHonest,
        quickTags: selectedTags,
        disputeNote: !isPriceHonest ? disputeNote.trim() : undefined,
      });

      // Contextual Memory: remember 5-star honest provider for "Gọi lại anh thợ hôm trước"
      if (rating === 5 && isPriceHonest) {
        savePreferredProviderMemory(category, {
          providerId: matched.provider.id,
          providerName: matched.provider.displayName,
          savedAt: new Date().toISOString(),
        });
      }

      const summary = res.disputeOpened
        ? `Đã gửi khiếu nại sai giá vào Dispute Inbox cho Admin & cập nhật Trust Score (${res.newTrustScore}/100).`
        : `Cảm ơn bạn! Trust Score mới của thợ: ${res.newTrustScore}/100${rating === 5 ? ' • Đã lưu thợ quen cho lần sau!' : ''}`;
      setReviewDone(summary);
      pushToast({
        tone: res.disputeOpened ? 'info' : 'success',
        title: res.disputeOpened ? 'Đã mở hồ sơ bảo vệ Khiên Giá' : 'Đã lưu đánh giá xác thực',
        description: summary,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Chưa gửi được đánh giá',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section data-testid="matched-reveal-card" className="space-y-4">
      {/* Holographic Virtual Card — exact uxui1.jpg centerpiece! */}
      <div className="bento-virtual-card rounded-[26px] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Smart metallic chip motif */}
            <div className="flex h-10 w-12 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-br from-slate-200 via-white to-slate-300 shadow-inner">
              <div className="h-5 w-7 rounded-md border border-slate-400/50 bg-slate-100/70" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> Đã chốt kèo nguyên tử
              </span>
              <h2 className="mt-1 text-lg font-black tracking-tight text-slate-950">
                {matched.provider.displayName}
              </h2>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs font-bold text-slate-500">Giá đã chốt</div>
            <div className="text-xl font-black tabular-nums text-slate-950">
              {formatVnd(matched.quotedPriceVnd)}
            </div>
            <div className="text-[11px] font-bold text-emerald-700">
              Dự kiến {matched.etaMinutes} phút tới
            </div>
          </div>
        </div>

        {/* Masked / Revealed Contact Number Row */}
        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              {revealed ? 'Số điện thoại đã mở khóa bảo mật' : 'Liên hệ bảo mật Zero-Trust'}
            </p>
            <div
              data-testid="revealed-phone-text"
              className="mt-1 font-mono text-2xl font-black tracking-wider tabular-nums text-slate-950 sm:text-3xl"
            >
              {revealed ? matched.provider.revealedPhone : matched.provider.phoneMasked}
            </div>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-fintech-cobalt" />
              {matched.provider.addressText}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!revealed ? (
              <button
                type="button"
                data-testid="reveal-details-btn"
                onClick={() => setRevealed(true)}
                className="btn-cobalt inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-extrabold"
              >
                <Eye className="h-4 w-4" /> Reveal details
              </button>
            ) : (
              <>
                <a
                  href={matched.provider.telUri}
                  className="btn-emerald inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-extrabold"
                >
                  <Phone className="h-4 w-4" /> Gọi ngay
                </a>
                <a
                  href={matched.provider.zaloUri}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-cobalt inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-extrabold"
                >
                  <MessageCircle className="h-4 w-4" /> Zalo
                </a>
                <button
                  type="button"
                  onClick={() => setShowMap((v) => !v)}
                  className="btn-ceramic inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold"
                >
                  <Navigation className="h-3.5 w-3.5 text-fintech-cobalt" />
                  {showMap ? 'Ẩn bản đồ' : 'Xem vị trí thợ'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {showMap && (
        <DispatchMap
          center={citizenCoords}
          providers={[
            {
              id: matched.provider.id,
              display_name: matched.provider.displayName,
              provider_type: matched.provider.providerType,
              categories: [category],
              province_code: 'CT',
              address_text: matched.provider.addressText,
              lat: matched.provider.lat,
              lng: matched.provider.lng,
              service_radius_m: 4000,
              is_on_duty: true,
              is_verified: true,
              cccd_verified_at: null,
              trust_score: matched.provider.trustScore,
              acceptance_rate: 0.92,
              median_eta_min: matched.etaMinutes,
              phone_masked: matched.provider.phoneMasked,
              jobs_completed_nearby: 10,
              last_heartbeat_at: '',
            },
          ]}
          heightClass="h-64"
        />
      )}

      {/* 1-Tap Verified Post-Job Review & Automatic Price Dispute Protection */}
      <div className="bento-card rounded-[24px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h3 className="text-sm font-extrabold text-slate-950">
              Đánh giá 1 chạm sau hoàn thành (Bảo vệ Khiên Giá)
            </h3>
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="btn-ceramic rounded-full px-3.5 py-1.5 text-xs font-bold"
          >
            + Phát sóng mới
          </button>
        </div>

        {reviewDone ? (
          <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900">
            {reviewDone}
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            <CountdownProgressBar
              active={submitting}
              variant="compact"
              estimatedMs={1500}
              label="Đang lưu đánh giá & cập nhật điểm uy tín..."
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} sao`}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                      star <= rating
                        ? 'border-amber-300 bg-amber-50 text-amber-500'
                        : 'border-bento-border bg-white text-slate-300'
                    }`}
                  >
                    <Star className={`h-5 w-5 ${star <= rating ? 'fill-amber-400' : ''}`} />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setIsPriceHonest(true)}
                  className={`rounded-full px-3.5 py-2 transition ${
                    isPriceHonest ? 'btn-emerald' : 'btn-ceramic'
                  }`}
                >
                  Đúng giá đã báo
                </button>
                <button
                  type="button"
                  onClick={() => setIsPriceHonest(false)}
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 transition ${
                    !isPriceHonest ? 'btn-coral' : 'btn-ceramic text-rose-700'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" /> Thu sai giá
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_REVIEW_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    selectedTags.includes(tag) ? 'btn-cobalt' : 'btn-ceramic'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            {!isPriceHonest && (
              <textarea
                rows={2}
                value={disputeNote}
                onChange={(e) => setDisputeNote(e.target.value)}
                placeholder="Ghi ngắn mức chênh lệch để Admin xử lý ngay trong Hộp thư Khiếu nại..."
                className="bento-input w-full rounded-2xl p-3 text-xs font-medium"
              />
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitReview()}
              className="btn-obsidian w-full rounded-full py-3 text-xs font-extrabold sm:text-sm"
            >
              {isPriceHonest
                ? 'Gửi đánh giá & Lưu thợ uy tín'
                : 'Gửi khiếu nại sai giá vào Dispute Inbox'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
