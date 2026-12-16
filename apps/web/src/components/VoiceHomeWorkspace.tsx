'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  CAN_THO_CENTER,
  CATEGORY_BY_ID,
  STATION_CATEGORIES,
  type StationCategoryId,
  type StationPublicRecord,
  type VoiceResolveResponse,
} from '@tram-dan-sinh/shared';
import {
  BookOpen,
  Crosshair,
  List,
  Map as MapIcon,
  Radio,
  Send,
  Shield,
  Sparkles,
  Store,
} from 'lucide-react';
import { FALLBACK_WARDS } from '@/lib/fallback-data';
import { postVoiceResolve } from '@/lib/api-client';
import { VoiceRecorderButton } from './VoiceRecorderButton';
import { StationsMap } from './StationsMap';
import { StationCard } from './StationCard';

interface VoiceHomeWorkspaceProps {
  initialStations: StationPublicRecord[];
}

function getDefaultTurnstileToken(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()
    ? ''
    : `dev-turnstile-${Date.now()}`;
}

export function VoiceHomeWorkspace({ initialStations }: VoiceHomeWorkspaceProps) {
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: CAN_THO_CENTER.lat,
    lng: CAN_THO_CENTER.lng,
  });
  const [locationLabel, setLocationLabel] = useState<string>(CAN_THO_CENTER.label);
  const [showManualLoc, setShowManualLoc] = useState(false);

  const [textQuery, setTextQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const [resolveResult, setResolveResult] = useState<VoiceResolveResponse | null>(null);
  const [stations, setStations] = useState<StationPublicRecord[]>(initialStations);
  const [pendingSlots, setPendingSlots] = useState<Record<string, string>>({});
  const [callerPhone, setCallerPhone] = useState('');

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setShowManualLoc(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationLabel(
          `Vị trí GPS của bạn (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
        );
        setShowManualLoc(false);
      },
      () => {
        setShowManualLoc(true);
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const runVoiceResolve = async (params: {
    inputMode: 'voice_opus' | 'text' | 'quick_chip';
    audioBase64?: string;
    audioMimeType?: string;
    textQuery?: string;
    quickCategory?: StationCategoryId;
    confirmedSlots?: Record<string, string>;
    skipClarification?: boolean;
  }) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const turnstileToken = getDefaultTurnstileToken();

      const res = await postVoiceResolve({
        inputMode: params.inputMode,
        audioBase64: params.audioBase64,
        audioMimeType: params.audioMimeType ?? 'audio/webm;codecs=opus',
        textQuery: params.textQuery,
        quickCategory: params.quickCategory,
        lat: coords.lat,
        lng: coords.lng,
        maxRadiusMeters: 6000,
        confirmedSlots: params.confirmedSlots ?? {},
        callerPhoneConfirm: callerPhone.trim() || undefined,
        skipClarification: params.skipClarification ?? false,
        turnstileToken,
      });

      setResolveResult(res);
      if (res.status === 'matched') {
        setStations(res.stations);
        setPendingSlots({});
      } else {
        setPendingSlots(res.extractedSlots);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xử lý yêu cầu lúc này.');
    } finally {
      setLoading(false);
    }
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!textQuery.trim()) return;
    void runVoiceResolve({ inputMode: 'text', textQuery: textQuery.trim() });
  };

  const handleConfirmSlotFilling = () => {
    if (!resolveResult) return;
    void runVoiceResolve({
      inputMode: 'text',
      textQuery: resolveResult.transcript,
      quickCategory: resolveResult.category,
      confirmedSlots: pendingSlots,
      skipClarification: true,
    });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-slate-50 pb-44">
      {/* Compact Header */}
      <header className="sticky top-0 z-30 bg-surface-night text-white shadow-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-station-verified">
              <Radio className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-black leading-tight sm:text-base">
                Trạm Dân Sinh <span className="text-teal-300">v2.0</span>
              </h1>
              <p className="text-[11px] text-slate-300">Voice-First • Trạm Neo 2 Tầng TP. Cần Thơ</p>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 text-xs font-bold">
            <Link
              href="/dia-phuong"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700"
            >
              <BookOpen className="h-3.5 w-3.5 text-teal-300" />
              <span className="hidden sm:inline">3.321 Phường</span>
            </Link>
            <Link
              href="/partner"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700"
            >
              <Store className="h-3.5 w-3.5 text-amber-300" />
              <span>Đối tác</span>
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700"
            >
              <Shield className="h-3.5 w-3.5 text-sky-300" />
              <span>Admin</span>
            </Link>
          </nav>
        </div>

        {/* GPS & Manual Ward Bar */}
        <div className="border-t border-slate-800 bg-slate-900/90 px-4 py-2">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-teal-200">{locationLabel}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUseGps}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-white hover:bg-slate-700"
              >
                <Crosshair className="h-3.5 w-3.5 text-teal-300" /> Định vị GPS
              </button>
              <button
                type="button"
                onClick={() => setShowManualLoc((v) => !v)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-800"
              >
                Chọn phường thủ công
              </button>
            </div>
          </div>

          {showManualLoc && (
            <div className="mx-auto mt-2 flex max-w-4xl flex-wrap gap-1.5 pb-1">
              {FALLBACK_WARDS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setCoords({ lat: w.center_lat, lng: w.center_lng });
                    setLocationLabel(`${w.name}, ${w.province_name} (Chọn thủ công)`);
                    setShowManualLoc(false);
                  }}
                  className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-teal-200 hover:bg-station-verified hover:text-white"
                >
                  {w.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 pt-5">
        {/* 6 Quick Emergency Category Chips (Skips LLM -> 0 Gemini Quota!) */}
        <section>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">
            Hoặc bấm nhanh 1 trong 6 nhóm nhu cầu cấp thiết tại Cần Thơ
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STATION_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`quick-chip-${cat.id}`}
                onClick={() =>
                  void runVoiceResolve({
                    inputMode: 'quick_chip',
                    quickCategory: cat.id,
                    textQuery: cat.label,
                    skipClarification: true,
                  })
                }
                className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-left shadow-xs transition hover:border-station-verified hover:bg-teal-50/40"
              >
                <div className="text-xs font-extrabold text-slate-900">{cat.shortLabel}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">{cat.typicalPriceRange}</div>
              </button>
            ))}
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-bold text-red-900">
            {errorMsg}
          </div>
        )}

        {/* Layer-2 Progressive Slot-Filling Card (max 1-2 ultra-short questions) */}
        {resolveResult?.status === 'needs_clarification' && (
          <section
            data-testid="slot-filling-card"
            className="rounded-3xl border-2 border-station-verified bg-white p-5 shadow-md"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold text-station-verified">
              <Sparkles className="h-4 w-4" />
              Đã hiểu: &ldquo;{resolveResult.transcript}&rdquo; (
              {CATEGORY_BY_ID[resolveResult.category].label})
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Chọn nhanh 1–2 ý dưới đây để Trạm Dân Sinh điều phối đúng thợ gần nhất:
            </p>

            <div className="mt-4 space-y-4">
              {resolveResult.clarificationQuestions.map((q) => (
                <div key={q.slotKey}>
                  <p className="text-sm font-bold text-slate-900">{q.question}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setPendingSlots((prev) => ({ ...prev, [q.slotKey]: opt }))
                        }
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          pendingSlots[q.slotKey] === opt
                            ? 'border-station-verified bg-station-verified text-white'
                            : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-station-verified'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div>
                <label className="text-xs font-bold text-slate-700">
                  SĐT xác nhận nhận hỗ trợ (tùy chọn — giúp thợ gọi lại nhanh):
                </label>
                <input
                  type="tel"
                  value={callerPhone}
                  onChange={(e) => setCallerPhone(e.target.value)}
                  placeholder="VD: 0907xxxxxx"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <button
                type="button"
                data-testid="confirm-slot-btn"
                disabled={loading}
                onClick={handleConfirmSlotFilling}
                className="w-full rounded-xl bg-station-verified py-3 text-sm font-extrabold text-white shadow hover:bg-teal-800"
              >
                {loading ? 'Đang khớp Trạm gần nhất...' : 'Xác nhận & Xem Trạm Gần Nhất Ngay'}
              </button>
            </div>
          </section>
        )}

        {/* Matched Results Header + Map/List Toggle */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-950">
                {resolveResult?.status === 'matched'
                  ? `Kết quả: ${CATEGORY_BY_ID[resolveResult.category].label} (${stations.length} Trạm)`
                  : `Trạm Neo Đang Hoạt Động quanh Cần Thơ (${stations.length})`}
              </h2>
              {resolveResult?.unmetDemandLogged && (
                <p className="mt-0.5 text-xs font-bold text-amber-800">
                  Khu vực này chưa có Trạm Tầng 1 — Hệ thống đã ghi vào Bản đồ Nhu cầu Trống để
                  Admin bổ sung nguồn sớm!
                </p>
              )}
            </div>

            <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                  viewMode === 'list' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                <List className="h-3.5 w-3.5" /> Danh sách
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                  viewMode === 'map' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" /> Bản đồ MapLibre
              </button>
            </div>
          </div>

          {viewMode === 'map' && (
            <StationsMap center={coords} stations={stations} heightClass="h-80" />
          )}

          {stations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              Chưa có Trạm phù hợp trong bán kính 6km. Nhu cầu của bạn đã được ghi nhận vào hệ thống
              để Admin Cần Thơ bổ sung đối tác!
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {stations.map((st) => (
                <StationCard key={st.id} station={st} callerCoords={coords} />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* 1-Button Voice-First Thumb-Zone Bottom Dock + Text Fallback */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-4 pb-4 pt-3 shadow-2xl backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-2.5">
          <VoiceRecorderButton
            disabled={loading}
            onRecorded={(rec) =>
              void runVoiceResolve({
                inputMode: 'voice_opus',
                audioBase64: rec.audioBase64,
                audioMimeType: rec.mimeType,
              })
            }
            onError={(msg) => setErrorMsg(msg)}
          />

          <form onSubmit={handleTextSubmit} className="flex w-full items-center gap-2">
            <input
              data-testid="voice-text-fallback-input"
              type="text"
              value={textQuery}
              onChange={(e) => setTextQuery(e.target.value)}
              placeholder="Hoặc gõ tự nhiên: VD 'Xe tay ga bể bánh ở Mậu Thân'..."
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-station-verified focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              data-testid="voice-text-submit-btn"
              disabled={loading || !textQuery.trim()}
              aria-label="Tìm Trạm từ văn bản"
              className="flex h-11 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-extrabold text-white shadow hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" /> Tìm
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
