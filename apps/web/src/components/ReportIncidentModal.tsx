'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  FLOOD_SEVERITY_META,
  INCIDENT_CATEGORIES,
  INCIDENT_CATEGORY_META,
  type IncidentCategory,
  type IncidentPublicRecord,
  type SeverityLevel,
} from '@tram-dan-sinh/shared';
import { Camera, CheckCircle2, Loader2, MapPin, Send, WifiOff, X } from 'lucide-react';
import { compressImageToWebpUnder120KB, type CompressedImageResult } from '@/lib/image-compressor';
import { uploadIncidentWebpImage } from '@/lib/supabase-browser';
import { postReportIncident } from '@/lib/api-client';
import { getOrCreateDeviceHash } from '@/lib/device';

interface ReportIncidentModalProps {
  open: boolean;
  isOffline: boolean;
  defaultCoords: { lat: number; lng: number };
  onClose: () => void;
  onOptimisticCreated: (incident: IncidentPublicRecord) => void;
}

export function ReportIncidentModal({
  open,
  isOffline,
  defaultCoords,
  onClose,
  onOptimisticCreated,
}: ReportIncidentModalProps) {
  const [category, setCategory] = useState<IncidentCategory>('flood');
  const [severity, setSeverity] = useState<SeverityLevel>(2);
  const [title, setTitle] = useState('');
  const [addressText, setAddressText] = useState('');
  const [description, setDescription] = useState('');
  const [coords, setCoords] = useState(defaultCoords);
  const [locating, setLocating] = useState(false);

  const [compressing, setCompressing] = useState(false);
  const [compressedImage, setCompressedImage] = useState<CompressedImageResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setErrorMsg('Không lấy được GPS — đang dùng tâm bản đồ hiện tại.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressing(true);
    try {
      const result = await compressImageToWebpUnder120KB(file);
      setCompressedImage(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể nén ảnh.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isOffline) {
      setErrorMsg('Bạn đang mất mạng — Vui lòng bật 4G/Wi-Fi để gửi điểm ngập lên Radar.');
      return;
    }

    const finalTitle =
      title.trim() ||
      `${
        category === 'flood'
          ? FLOOD_SEVERITY_META[severity].shortLabel
          : INCIDENT_CATEGORY_META[category].label
      } tại ${addressText.trim() || 'khu vực TP. Cần Thơ'}`;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      let uploaded: { imageUrl: string; imagePath: string } | null = null;
      if (compressedImage) {
        uploaded = await uploadIncidentWebpImage(compressedImage.blob);
      }

      const created = await postReportIncident({
        category,
        severity,
        title: finalTitle,
        description: description.trim(),
        lat: coords.lat,
        lng: coords.lng,
        addressText: addressText.trim() || 'TP. Cần Thơ',
        imageUrl: uploaded?.imageUrl ?? null,
        imagePath: uploaded?.imagePath ?? null,
        deviceHash: getOrCreateDeviceHash(),
      });

      onOptimisticCreated({
        ...created,
        image_url: created.image_url ?? compressedImage?.previewUrl ?? null,
        distance_meters: 0,
      });

      setTitle('');
      setAddressText('');
      setDescription('');
      setCompressedImage(null);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gửi báo tin thất bại, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-testid="report-incident-modal"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Báo Ngập / Sự Cố 5 Giây</h2>
            <p className="text-xs text-slate-600">
              Cộng đồng xác thực theo GPS • Ảnh tự động nén WebP &lt; 120KB
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại báo ngập"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isOffline && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
            Bạn đang ngoại tuyến — Hãy bật kết nối mạng để đẩy điểm báo lên Radar.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Step 1: Incident Category */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
              1. Loại sự cố
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {INCIDENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    category === cat
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {INCIDENT_CATEGORY_META[cat].shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Severity Level */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
              2. Mức độ nghiêm trọng
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {([1, 2, 3] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  data-testid={`severity-btn-${lvl}`}
                  onClick={() => setSeverity(lvl)}
                  className={`rounded-xl border-2 px-2 py-2.5 text-center text-xs font-extrabold transition ${
                    severity === lvl
                      ? lvl === 3
                        ? 'border-red-600 bg-red-600 text-white shadow'
                        : lvl === 2
                          ? 'border-orange-600 bg-orange-600 text-white shadow'
                          : 'border-yellow-500 bg-yellow-400 text-slate-950 shadow'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <div>Mức {lvl}</div>
                  <div className="mt-0.5 text-[10px] font-semibold opacity-90">
                    {lvl === 1 ? 'Nhẹ <15cm' : lvl === 2 ? 'Nửa bánh' : 'Sâu >35cm'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Road / Location + GPS */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="incident-address"
                className="text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                3. Tên đường / Vị trí (Tự bắt GPS)
              </label>
              <button
                type="button"
                onClick={handleUseCurrentGps}
                className="inline-flex items-center gap-1 text-xs font-bold text-radar-safe hover:underline"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <MapPin className="h-3.5 w-3.5" />
                )}
                Lấy GPS hiện tại ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
              </button>
            </div>
            <input
              id="incident-address"
              data-testid="input-incident-address"
              type="text"
              value={addressText}
              onChange={(e) => setAddressText(e.target.value)}
              placeholder="VD: Ngã tư Mậu Thân - Nguyễn Văn Cừ, Ninh Kiều"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-radar-safe focus:outline-none"
            />
            <input
              data-testid="input-incident-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mô tả nhanh (VD: Ngập nửa bánh xe, nước đang lên nhanh)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-radar-safe focus:outline-none"
            />
          </div>

          {/* Step 4: Photo with Client-Side Canvas WebP < 120KB compression */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
              4. Ảnh hiện trường (+15 điểm tin cậy, tự nén WebP &lt; 120KB)
            </label>
            <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs font-semibold text-slate-700 transition hover:border-radar-safe">
              {compressing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-radar-safe" />
                  Đang nén ảnh sang WebP dưới 120KB...
                </>
              ) : compressedImage ? (
                <div className="flex w-full items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={compressedImage.previewUrl}
                    alt="Xem trước ảnh hiện trường đã nén WebP"
                    className="h-14 w-14 rounded-xl object-cover"
                  />
                  <div className="flex-1 text-left">
                    <div className="inline-flex items-center gap-1 font-bold text-radar-safe">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Đã nén WebP {(compressedImage.compressedBytes / 1024).toFixed(1)} KB
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Gốc {(compressedImage.originalBytes / 1024).toFixed(0)} KB → Tiết kiệm 4G •
                      Tự xóa sau 7 ngày
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <Camera className="h-5 w-5 text-slate-500" />
                  Chụp hoặc chọn ảnh thực địa (Tùy chọn)
                </>
              )}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            data-testid="submit-incident-btn"
            disabled={submitting || compressing}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:bg-red-700 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Đang đẩy lên Radar...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" /> Gửi Báo Tin Lên Radar Ngay
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
