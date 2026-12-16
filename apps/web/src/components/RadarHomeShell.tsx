'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CAN_THO_CENTER,
  type IncidentPublicRecord,
  type ProviderPublicRecord,
  type ServiceCategoryId,
} from '@tram-dan-sinh/shared';
import {
  BookOpen,
  Crosshair,
  PlusCircle,
  Radio,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { fetchNearbyIncidents, fetchNearbyProviders } from '@/lib/api-client';
import { RadarMap } from './RadarMap';
import { IncidentDetailSheet } from './IncidentDetailSheet';
import { ReportIncidentModal } from './ReportIncidentModal';
import { ProvidersDrawer } from './ProvidersDrawer';
import { SupportChatWidget } from './SupportChatWidget';

interface RadarHomeShellProps {
  initialIncidents: IncidentPublicRecord[];
  initialProviders: ProviderPublicRecord[];
}

export function RadarHomeShell({
  initialIncidents,
  initialProviders,
}: RadarHomeShellProps) {
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: CAN_THO_CENTER.lat,
    lng: CAN_THO_CENTER.lng,
  });
  const [incidents, setIncidents] = useState<IncidentPublicRecord[]>(initialIncidents);
  const [providers, setProviders] = useState<ProviderPublicRecord[]>(initialProviders);
  const [providersLoading, setProvidersLoading] = useState(false);
  const [providersError, setProvidersError] = useState<string | null>(null);
  const [providersSource, setProvidersSource] = useState<
    'supabase' | 'api' | 'offline_cache' | 'fallback'
  >('fallback');
  const [providersCachedAt, setProvidersCachedAt] = useState<string | undefined>();

  const [selectedIncident, setSelectedIncident] = useState<IncidentPublicRecord | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [providersOpen, setProvidersOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategoryId | 'all'>('all');
  const [providerRadius, setProviderRadius] = useState(5_000);
  const [showProvidersOnMap, setShowProvidersOnMap] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const syncNetwork = () => setIsOffline(!navigator.onLine);
    syncNetwork();
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);
    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
    };
  }, []);

  const loadIncidents = useCallback(async (lat: number, lng: number) => {
    const res = await fetchNearbyIncidents({ lat, lng, radiusMeters: 15_000 });
    if (res.data.length > 0) setIncidents(res.data);
  }, []);

  const loadProviders = useCallback(
    async (
      lat: number,
      lng: number,
      category: ServiceCategoryId | 'all',
      radiusMeters: number,
    ) => {
      setProvidersLoading(true);
      setProvidersError(null);
      try {
        const res = await fetchNearbyProviders({
          lat,
          lng,
          radiusMeters,
          category: category === 'all' ? undefined : category,
        });
        setProviders(res.data);
        setProvidersSource(res.source);
        setProvidersCachedAt(res.cachedAt);
      } catch (err) {
        setProvidersError(
          err instanceof Error ? err.message : 'Không tải được danh sách thợ gần bạn.',
        );
      } finally {
        setProvidersLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadIncidents(coords.lat, coords.lng);
    void loadProviders(coords.lat, coords.lng, selectedCategory, providerRadius);
  }, [coords.lat, coords.lng, selectedCategory, providerRadius, loadIncidents, loadProviders]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        // Fallback smoothly to Can Tho center if user declines GPS
        setCoords({ lat: CAN_THO_CENTER.lat, lng: CAN_THO_CENTER.lng });
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleIncidentUpdated = (
    incidentId: string,
    newScore: number,
    newStatus: string,
    confirmations: number,
  ) => {
    setIncidents((prev) =>
      prev
        .map((item) =>
          item.id === incidentId
            ? {
                ...item,
                confidence_score: newScore,
                live_confidence_score: newScore,
                confirmations_count: confirmations,
                status: newStatus as IncidentPublicRecord['status'],
              }
            : item,
        )
        .filter((item) => item.status === 'active' && item.live_confidence_score >= 25),
    );
    setSelectedIncident((prev) =>
      prev && prev.id === incidentId
        ? {
            ...prev,
            confidence_score: newScore,
            live_confidence_score: newScore,
            confirmations_count: confirmations,
            status: newStatus as IncidentPublicRecord['status'],
          }
        : prev,
    );
  };

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-100">
      {/* Compact High-Contrast Header */}
      <header className="z-20 flex items-center justify-between bg-surface-night px-4 py-2.5 text-white shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-radar-safe">
            <Radio className="h-4 w-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold leading-tight tracking-tight">
              Trạm Dân Sinh <span className="text-teal-300">• Cần Thơ</span>
            </h1>
            <p className="text-[11px] text-slate-300">
              Radar Ngập ({incidents.length} điểm) &amp; Gọi Thợ 3km
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowProvidersOnMap((v) => !v)}
            className={`hidden rounded-xl border px-2.5 py-1.5 text-xs font-bold sm:inline-flex ${
              showProvidersOnMap
                ? 'border-teal-400/60 bg-teal-900/60 text-teal-200'
                : 'border-slate-700 text-slate-300'
            }`}
          >
            {showProvidersOnMap ? 'Đang hiện Thợ 3km' : 'Hiện Thợ trên Map'}
          </button>
          <Link
            href="/dia-phuong"
            className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-700"
          >
            <BookOpen className="h-3.5 w-3.5 text-teal-300" />
            <span>Phường số</span>
          </Link>
        </nav>
      </header>

      {/* Offline Banner */}
      {isOffline && (
        <div className="z-20 flex items-center justify-center gap-2 bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950">
          <WifiOff className="h-3.5 w-3.5" />
          Đang ngoại tuyến — Hiển thị dữ liệu Radar &amp; Danh bạ cứu hộ đã lưu (PWA)
        </div>
      )}

      {/* Main MapLibre GL JS Fullscreen Viewport */}
      <main className="relative flex-1">
        <RadarMap
          center={coords}
          incidents={incidents}
          providers={providers}
          showProvidersOnMap={showProvidersOnMap}
          onSelectIncident={(inc) => setSelectedIncident(inc)}
          onSelectProvider={() => setProvidersOpen(true)}
        />
      </main>

      {/* Agent 5: One-Hand Emergency UX Thumb-Zone Bottom Dock */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 p-3 pb-4">
        <div className="pointer-events-auto mx-auto grid max-w-lg grid-cols-[auto_1fr_1fr] items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-2xl backdrop-blur">
          <button
            type="button"
            onClick={handleLocateMe}
            aria-label="Định vị GPS của tôi"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 active:scale-95"
          >
            <Crosshair className="h-5 w-5" />
          </button>

          <button
            type="button"
            data-testid="open-report-btn"
            onClick={() => setReportOpen(true)}
            className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 text-sm font-extrabold text-white shadow-md transition hover:bg-red-700 active:scale-95"
          >
            <PlusCircle className="h-4 w-4 shrink-0" />
            <span>Báo ngập 5s</span>
          </button>

          <button
            type="button"
            data-testid="open-providers-btn"
            onClick={() => setProvidersOpen(true)}
            className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-radar-safe px-3 text-sm font-extrabold text-white shadow-md transition hover:bg-teal-800 active:scale-95"
          >
            <Wrench className="h-4 w-4 shrink-0" />
            <span>Gọi Thợ 3km</span>
          </button>
        </div>
      </div>

      {/* Drawers & Modals */}
      <IncidentDetailSheet
        incident={selectedIncident}
        userCoords={coords}
        onClose={() => setSelectedIncident(null)}
        onUpdated={handleIncidentUpdated}
        onOpenFloodRescue={() => {
          setSelectedCategory('flood_rescue');
          setProvidersOpen(true);
        }}
      />

      <ReportIncidentModal
        open={reportOpen}
        isOffline={isOffline}
        defaultCoords={coords}
        onClose={() => setReportOpen(false)}
        onOptimisticCreated={(created) => {
          setIncidents((prev) => [created, ...prev]);
          setSelectedIncident(created);
        }}
      />

      <ProvidersDrawer
        open={providersOpen}
        loading={providersLoading}
        error={providersError}
        dataSource={providersSource}
        cachedAt={providersCachedAt}
        providers={providers}
        selectedCategory={selectedCategory}
        radiusMeters={providerRadius}
        userCoords={coords}
        onClose={() => setProvidersOpen(false)}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
        onExpandRadius={(nextM) => setProviderRadius(nextM)}
        onRetry={() => void loadProviders(coords.lat, coords.lng, selectedCategory, providerRadius)}
      />

      <SupportChatWidget
        onSelectServiceCategory={(cat) => {
          setSelectedCategory(cat);
          setProvidersOpen(true);
        }}
      />
    </div>
  );
}
