'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  CAN_THO_CENTER,
  type DemandGapRecord,
  type ProviderPublicRecord,
} from '@tram-dan-sinh/shared';
import { MapPin } from 'lucide-react';

interface DispatchMapProps {
  center: { lat: number; lng: number };
  providers?: ProviderPublicRecord[];
  demandGaps?: DemandGapRecord[];
  anchorPickMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  onSelectProvider?: (provider: ProviderPublicRecord) => void;
  heightClass?: string;
}

const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

export function DispatchMap({
  center,
  providers = [],
  demandGaps = [],
  anchorPickMode = false,
  pickedCoords = null,
  onPickCoords,
  onSelectProvider,
  heightClass = 'h-72',
}: DispatchMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);

  const providersRef = useRef(providers);
  const onPickRef = useRef(onPickCoords);
  const onSelectRef = useRef(onSelectProvider);

  useEffect(() => {
    providersRef.current = providers;
    onPickRef.current = onPickCoords;
    onSelectRef.current = onSelectProvider;
  }, [providers, onPickCoords, onSelectProvider]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: OPENFREEMAP_STYLE,
        center: [center.lng || CAN_THO_CENTER.lng, center.lat || CAN_THO_CENTER.lat],
        zoom: 13.3,
        maxZoom: 18,
        attributionControl: { compact: true },
      });
    } catch {
      queueMicrotask(() => setFallback(true));
      return;
    }

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      map.addSource('tramds-v3-providers', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'provider-pins',
        type: 'circle',
        source: 'tramds-v3-providers',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'is_on_duty'], 1], 10, 7],
          'circle-color': [
            'case',
            ['==', ['get', 'is_on_duty'], 1],
            '#059669',
            '#64748B',
          ],
          'circle-stroke-width': 3,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      map.addSource('tramds-v3-gaps', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'gap-pins',
        type: 'circle',
        source: 'tramds-v3-gaps',
        paint: {
          'circle-radius': 13,
          'circle-color': '#E11D48',
          'circle-opacity': 0.52,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      map.on('click', 'provider-pins', (e) => {
        const id = e.features?.[0]?.properties?.id as string | undefined;
        const found = providersRef.current.find((p) => p.id === id);
        if (found) onSelectRef.current?.(found);
      });

      map.on('click', (e) => {
        if (anchorPickMode && onPickRef.current) {
          onPickRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        }
      });

      setReady(true);
    });

    return () => {
      markerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const pSrc = map.getSource('tramds-v3-providers') as maplibregl.GeoJSONSource | undefined;
    pSrc?.setData({
      type: 'FeatureCollection',
      features: providers.map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: { id: p.id, is_on_duty: p.is_on_duty ? 1 : 0 },
      })),
    });

    const gSrc = map.getSource('tramds-v3-gaps') as maplibregl.GeoJSONSource | undefined;
    gSrc?.setData({
      type: 'FeatureCollection',
      features: demandGaps.map((g) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [g.lng, g.lat] },
        properties: { id: g.id },
      })),
    });
  }, [providers, demandGaps, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.easeTo({ center: [center.lng, center.lat], duration: 450 });
  }, [center.lat, center.lng, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !anchorPickMode) return;
    const coords = pickedCoords ?? center;
    if (!markerRef.current) {
      const m = new maplibregl.Marker({ color: '#4F7CF6', draggable: true })
        .setLngLat([coords.lng, coords.lat])
        .addTo(map);
      m.on('dragend', () => {
        const ll = m.getLngLat();
        onPickRef.current?.({ lat: ll.lat, lng: ll.lng });
      });
      markerRef.current = m;
    } else {
      markerRef.current.setLngLat([coords.lng, coords.lat]);
    }
  }, [anchorPickMode, pickedCoords, center, ready]);

  if (fallback) {
    return (
      <div
        className={`bento-card flex ${heightClass} flex-col items-center justify-center rounded-[22px] p-4 text-center text-xs font-semibold text-slate-500`}
      >
        <MapPin className="mb-1.5 h-5 w-5 text-fintech-cobalt" />
        Tọa độ trung tâm ({center.lat.toFixed(4)}, {center.lng.toFixed(4)}) • {providers.length} Trạm
      </div>
    );
  }

  return (
    <div className={`bento-card relative overflow-hidden rounded-[22px] p-1.5 ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full overflow-hidden rounded-[16px]" />
      <div className="bento-shell pointer-events-none absolute left-3.5 top-3.5 flex flex-wrap gap-2 rounded-full px-3 py-1 text-[11px] font-bold">
        <span className="inline-flex items-center gap-1.5 text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Đang trực chiến
        </span>
        <span className="inline-flex items-center gap-1.5 text-slate-600">
          <span className="h-2 w-2 rounded-full bg-slate-400" /> Tạm nghỉ
        </span>
        {demandGaps.length > 0 && (
          <span className="inline-flex items-center gap-1.5 text-rose-600">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Nhu cầu trống
          </span>
        )}
      </div>
    </div>
  );
}
