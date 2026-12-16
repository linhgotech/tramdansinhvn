'use client';

import { useState, type FormEvent } from 'react';
import {
  SERVICE_BY_ID,
  SERVICE_CATEGORIES,
  type ProviderPublicRecord,
  type RevealPhoneResponse,
  type ServiceCategoryId,
} from '@tram-dan-sinh/shared';
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  WifiOff,
  X,
} from 'lucide-react';
import { formatDistanceVi, formatPriceRange } from '@/lib/device';
import { postProviderReview, postRevealPhone } from '@/lib/api-client';
import { EMERGENCY_HOTLINES_CAN_THO } from '@/lib/fallback-data';
import { TurnstileChallenge } from './TurnstileChallenge';

interface ProvidersDrawerProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  dataSource: 'supabase' | 'api' | 'offline_cache' | 'fallback';
  cachedAt?: string;
  providers: ProviderPublicRecord[];
  selectedCategory: ServiceCategoryId | 'all';
  radiusMeters: number;
  userCoords: { lat: number; lng: number };
  onClose: () => void;
  onSelectCategory: (category: ServiceCategoryId | 'all') => void;
  onExpandRadius: (nextMeters: number) => void;
  onRetry: () => void;
}

export function ProvidersDrawer({
  open,
  loading,
  error,
  dataSource,
  cachedAt,
  providers,
  selectedCategory,
  radiusMeters,
  userCoords,
  onClose,
  onSelectCategory,
  onExpandRadius,
  onRetry,
}: ProvidersDrawerProps) {
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [challengeProviderId, setChallengeProviderId] = useState<string | null>(null);
  const [revealedMap, setRevealedMap] = useState<Record<string, RevealPhoneResponse>>({});
  const [revealError, setRevealError] = useState<Record<string, string>>({});

  // Verified Call-to-Review inline state
  const [reviewingProviderId, setReviewingProviderId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [priceFairness, setPriceFairness] = useState(true);
  const [arrivedOnTime, setArrivedOnTime] = useState(true);
  const [actualPrice, setActualPrice] = useState('');
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessId, setReviewSuccessId] = useState<Record<string, boolean>>({});
  const [reviewError, setReviewError] = useState<string | null>(null);

  if (!open) return null;

  const executeRevealPhone = async (providerId: string, turnstileToken: string) => {
    setRevealingId(providerId);
    setChallengeProviderId(null);
    setRevealError((prev) => ({ ...prev, [providerId]: '' }));
    try {
      const result = await postRevealPhone(providerId, {
        turnstileToken,
        callerLat: userCoords.lat,
        callerLng: userCoords.lng,
      });

      setRevealedMap((prev) => ({ ...prev, [providerId]: result }));
    } catch (err) {
      setRevealError((prev) => ({
        ...prev,
        [providerId]:
          err instanceof Error ? err.message : 'Không thể mở số lúc này, vui lòng thử lại.',
      }));
    } finally {
      setRevealingId(null);
    }
  };

  const handleRevealPhone = (providerId: string) => {
    setRevealError((prev) => ({ ...prev, [providerId]: '' }));
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()) {
      setChallengeProviderId(providerId);
      return;
    }
    void executeRevealPhone(providerId, `dev-turnstile-${Date.now()}`);
  };

  const handleSubmitReview = async (e: FormEvent, providerId: string) => {
    e.preventDefault();
    const session = revealedMap[providerId];
    if (!session) return;
    setSubmittingReview(true);
    setReviewError(null);
    try {
      await postProviderReview(providerId, {
        callSessionId: session.callSessionId,
        reviewToken: session.reviewToken,
        rating,
        priceFairness,
        arrivedOnTime,
        actualPricePaid: actualPrice ? Number.parseInt(actualPrice, 10) : null,
        comment: comment.trim(),
      });
      setReviewSuccessId((prev) => ({ ...prev, [providerId]: true }));
      setReviewingProviderId(null);
      setComment('');
      setActualPrice('');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Gửi đánh giá thất bại.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        data-testid="providers-drawer"
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-slate-200 px-5 pb-3 pt-4">
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Trạm Gọi Thợ &amp; Cứu Hộ {(radiusMeters / 1000).toFixed(0)}km
              </h2>
              <p className="text-xs text-slate-600">
                Khung giá niêm yết minh bạch • Đánh giá xác thực sau cuộc gọi
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng danh bạ thợ"
              className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 8 Essential Service Category Filters */}
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              data-testid="filter-cat-all"
              onClick={() => onSelectCategory('all')}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                selectedCategory === 'all'
                  ? 'border-radar-safe bg-radar-safe text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              Tất cả (8 nhóm)
            </button>
            {SERVICE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`filter-cat-${cat.id}`}
                onClick={() => onSelectCategory(cat.id)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  selectedCategory === cat.id
                    ? 'border-radar-safe bg-radar-safe text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat.shortLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Body with Agent 5's 4 mandatory states */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 pb-8">
          {/* State 3: Offline Cached State Banner */}
          {dataSource === 'offline_cache' && (
            <div className="rounded-2xl border border-sky-300 bg-sky-50 p-3 text-xs text-sky-950">
              <div className="flex items-center gap-1.5 font-bold">
                <WifiOff className="h-4 w-4 text-sky-700" />
                Chế độ Ngoại tuyến — Đang hiển thị danh bạ cứu hộ đã lưu (PWA Cache)
              </div>
              {cachedAt && (
                <p className="mt-0.5 text-[11px] text-sky-800">
                  Cập nhật gần nhất: {new Date(cachedAt).toLocaleTimeString('vi-VN')}
                </p>
              )}
            </div>
          )}

          {/* State 1: Skeleton Loading */}
          {loading && (
            <div className="space-y-3" aria-busy="true">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="h-4 w-2/3 rounded bg-slate-200" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-slate-200" />
                  <div className="mt-4 h-11 w-full rounded-xl bg-slate-200" />
                </div>
              ))}
            </div>
          )}

          {/* State 4: Error Fallback */}
          {!loading && error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                Tạm thời không kết nối được máy chủ tra cứu thợ
              </div>
              <p className="mt-1 text-xs text-red-800">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Thử lại ngay
              </button>
            </div>
          )}

          {/* State 2: Empty State */}
          {!loading && !error && providers.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
              <p className="text-sm font-bold text-slate-900">
                Chưa có thợ thuộc nhóm này trong bán kính {(radiusMeters / 1000).toFixed(0)}km.
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Bạn có thể mở rộng bán kính tìm kiếm ra 10km quanh TP. Cần Thơ.
              </p>
              <button
                type="button"
                onClick={() => onExpandRadius(10_000)}
                className="mt-4 rounded-xl bg-radar-safe px-4 py-2.5 text-xs font-bold text-white shadow"
              >
                Mở rộng bán kính 10km
              </button>
            </div>
          )}

          {/* Provider Cards */}
          {!loading &&
            providers.map((provider) => {
              const revealed = revealedMap[provider.id];
              const isRevealing = revealingId === provider.id;
              const catMeta = SERVICE_BY_ID[provider.service_category];

              return (
                <article
                  key={provider.id}
                  data-testid="provider-card"
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                          {catMeta.shortLabel}
                        </span>
                        {provider.is_verified && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-radar-safe-bg px-2 py-0.5 text-[11px] font-bold text-radar-safe">
                            <BadgeCheck className="h-3.5 w-3.5" /> Đã xác thực
                          </span>
                        )}
                        {provider.is_24_7 && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                            Trực 24/7
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900">
                        {provider.display_name}
                      </h3>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="inline-flex items-center gap-0.5 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {provider.rating_avg.toFixed(1)}
                      </span>
                      <div className="mt-1 text-[11px] font-semibold text-radar-safe">
                        {formatDistanceVi(provider.distance_meters)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{provider.address_text}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" /> Có mặt ~
                        {provider.response_time_mins} phút
                      </span>
                      <span>• {provider.reviews_count} đánh giá xác thực</span>
                    </div>
                  </div>

                  {/* Transparent Price Range */}
                  <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-600">Khung giá niêm yết:</span>
                      <span className="font-extrabold tabular-nums text-slate-900">
                        {formatPriceRange(
                          provider.price_min,
                          provider.price_max,
                          provider.price_unit,
                        )}
                      </span>
                    </div>
                    {provider.price_note && (
                      <p className="mt-1 text-[11px] text-slate-600">{provider.price_note}</p>
                    )}
                  </div>

                  {revealError[provider.id] && (
                    <p className="mt-2 text-xs font-semibold text-red-600">
                      {revealError[provider.id]}
                    </p>
                  )}

                  {/* Protected Reveal-Phone Action */}
                  {!revealed ? (
                    <>
                      <button
                        type="button"
                        data-testid="reveal-phone-btn"
                        disabled={isRevealing}
                        onClick={() => handleRevealPhone(provider.id)}
                        className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-radar-safe px-4 py-2.5 text-sm font-extrabold text-white shadow transition hover:bg-teal-800 disabled:opacity-60"
                      >
                        {isRevealing ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" /> Đang xác thực &amp; mở số...
                          </>
                        ) : (
                          <>
                            <Phone className="h-4 w-4" /> Hiện số ({provider.phone_masked}) &amp; Gọi
                            ngay
                          </>
                        )}
                      </button>
                      {challengeProviderId === provider.id && (
                        <TurnstileChallenge
                          onToken={(token) => void executeRevealPhone(provider.id, token)}
                          onError={(msg) => {
                            setChallengeProviderId(null);
                            setRevealError((prev) => ({ ...prev, [provider.id]: msg }));
                          }}
                        />
                      )}
                    </>
                  ) : (
                    <div className="mt-3 space-y-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-teal-800">
                            Số điện thoại đã mở khóa bảo mật:
                          </div>
                          <div
                            data-testid="revealed-phone-number"
                            className="text-lg font-black tracking-wide text-slate-950"
                          >
                            {revealed.phone}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <a
                            href={revealed.telUri}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-radar-safe px-3.5 py-2 text-xs font-extrabold text-white shadow"
                          >
                            <Phone className="h-3.5 w-3.5" /> Gọi ngay
                          </a>
                          {revealed.zaloUri && (
                            <a
                              href={revealed.zaloUri}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-extrabold text-white shadow"
                            >
                              <MessageCircle className="h-3.5 w-3.5" /> Zalo
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Verified Call-to-Review Trigger */}
                      {reviewSuccessId[provider.id] ? (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                          <ShieldCheck className="h-4 w-4" />
                          Cảm ơn bạn đã gửi đánh giá có xác thực cuộc gọi!
                        </div>
                      ) : reviewingProviderId === provider.id ? (
                        <form
                          onSubmit={(e) => void handleSubmitReview(e, provider.id)}
                          className="mt-2 space-y-2 border-t border-teal-200 pt-2.5"
                        >
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setRating(star)}
                                className="p-1"
                                aria-label={`Chấm ${star} sao`}
                              >
                                <Star
                                  className={`h-5 w-5 ${
                                    star <= rating
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-slate-300'
                                  }`}
                                />
                              </button>
                            ))}
                            <span className="ml-1 text-xs font-bold text-slate-700">
                              {rating}/5 sao
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-800">
                            <label className="inline-flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={priceFairness}
                                onChange={(e) => setPriceFairness(e.target.checked)}
                              />
                              Đúng khung giá niêm yết
                            </label>
                            <label className="inline-flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={arrivedOnTime}
                                onChange={(e) => setArrivedOnTime(e.target.checked)}
                              />
                              Đến đúng hẹn
                            </label>
                          </div>

                          <input
                            type="number"
                            value={actualPrice}
                            onChange={(e) => setActualPrice(e.target.value)}
                            placeholder="Chi phí thực tế đã trả (VNĐ, tùy chọn)"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                          <textarea
                            required
                            minLength={4}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="Nhận xét thực tế về tay nghề và thái độ của thợ..."
                            rows={2}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />

                          {reviewError && (
                            <p className="text-xs font-semibold text-red-600">{reviewError}</p>
                          )}

                          <div className="flex gap-2">
                            <button
                              type="submit"
                              disabled={submittingReview}
                              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
                            >
                              {submittingReview ? 'Đang gửi...' : 'Gửi Đánh Giá Xác Thực'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewingProviderId(null)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                            >
                              Để sau
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReviewingProviderId(provider.id)}
                          className="text-xs font-bold text-teal-900 underline"
                        >
                          Đã gọi xong? Đánh giá chất lượng thợ (Verified Call-to-Review)
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}

          {/* Offline Emergency Backup Hotlines */}
          <div className="rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white">
            <h4 className="text-xs font-bold uppercase tracking-wider text-teal-300">
              Tổng đài Cứu hộ Khẩn cấp TP. Cần Thơ (Hoạt động cả khi mất mạng)
            </h4>
            <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {EMERGENCY_HOTLINES_CAN_THO.map((item) => (
                <a
                  key={item.phone}
                  href={`tel:${item.phone}`}
                  className="flex items-center justify-between rounded-xl bg-slate-800 px-3 py-2 text-xs hover:bg-slate-700"
                >
                  <span className="text-slate-200">{item.label}</span>
                  <span className="font-extrabold text-teal-300">{item.phone}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
