'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  CAN_THO_CENTER,
  type DemandGapHotspotRecord,
  type StationPublicRecord,
} from '@tram-dan-sinh/shared';
import { MapPin } from 'lucide-react';

interface StationsMapProps {
  center: { lat: number; lng: number };
  stations: StationPublicRecord[];
  demandGaps?: DemandGapHotspotRecord[];
  anchorPickMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  onSelectStation?: (station: StationPublicRecord) => void;
  heightClass?: string;
}

const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

export function StationsMap({
  center,
  stations,
  demandGaps = [],
  anchorPickMode = false,
  pickedCoords = null,
  onPickCoords,
  onSelectStation,
  heightClass = 'h-72',
}: StationsMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);

  const stationsRef = useRef(stations);
  const onPickRef = useRef(onPickCoords);
  const onSelectRef = useRef(onSelectStation);

  useEffect(() => {
    stationsRef.current = stations;
    onPickRef.current = onPickCoords;
    onSelectRef.current = onSelectStation;
  }, [stations, onPickCoords, onSelectStation]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: OPENFREEMAP_STYLE,
        center: [center.lng || CAN_THO_CENTER.lng, center.lat || CAN_THO_CENTER.lat],
        zoom: 13.2,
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
      map.addSource('tramds-v2-stations', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'station-pins',
        type: 'circle',
        source: 'tramds-v2-stations',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'tier'], 'verified_anchor'], 11, 8],
          'circle-color': [
            'case',
            ['==', ['get', 'tier'], 'verified_anchor'],
            '#0D9488',
            '#F59E0B',
          ],
          'circle-stroke-width': 3,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      map.addSource('tramds-v2-gaps', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'demand-gap-pins',
        type: 'circle',
        source: 'tramds-v2-gaps',
        paint: {
          'circle-radius': ['+', 10, ['min', 14, ['*', ['get', 'demand_count'], 3]]],
          'circle-color': '#EC4899',
          'circle-opacity': 0.62,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      map.on('click', 'station-pins', (e) => {
        const id = e.features?.[0]?.properties?.id as string | undefined;
        const found = stationsRef.current.find((s) => s.id === id);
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

    const stSrc = map.getSource('tramds-v2-stations') as maplibregl.GeoJSONSource | undefined;
    stSrc?.setData({
      type: 'FeatureCollection',
      features: stations.map((s) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
        properties: { id: s.id, tier: s.tier, is_on_duty: s.is_on_duty ? 1 : 0 },
      })),
    });

    const gapSrc = map.getSource('tramds-v2-gaps') as maplibregl.GeoJSONSource | undefined;
    gapSrc?.setData({
      type: 'FeatureCollection',
      features: demandGaps.map((g) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [g.center_lng, g.center_lat] },
        properties: { id: g.id, demand_count: g.demand_count },
      })),
    });
  }, [stations, demandGaps, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.easeTo({ center: [center.lng, center.lat], duration: 500 });
  }, [center.lat, center.lng, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !anchorPickMode) return;
    const coords = pickedCoords ?? center;
    if (!markerRef.current) {
      const m = new maplibregl.Marker({ color: '#7C3AED', draggable: true })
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
        data-testid="map-fallback-box"
        className={`glass-card flex ${heightClass} flex-col items-center justify-center rounded-[24px] p-4 text-center text-xs font-semibold text-slate-600`}
      >
        <div className="icon-orb-aqua mb-2 flex h-10 w-10 items-center justify-center rounded-full">
          <MapPin className="h-5 w-5 text-teal-700" />
        </div>
        Đang hiển thị danh sách Trạm tại ({center.lat.toFixed(4)}, {center.lng.toFixed(4)}) —{' '}
        {stations.length} Trạm.
      </div>
    );
  }

  return (
    <div className={`glass-panel relative overflow-hidden rounded-[26px] p-1.5 ${heightClass}`}>
      <div
        ref={containerRef}
        data-testid="stations-map-canvas"
        className="h-full w-full overflow-hidden rounded-[20px]"
      />
      <div className="glass-row pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2 rounded-full px-3 py-1.5 text-[11px] font-extrabold">
        <span className="inline-flex items-center gap-1.5 text-teal-800">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-500 shadow-[0_0_8px_#14B8A6]" /> Tầng 1
          Xác thực
        </span>
        <span className="inline-flex items-center gap-1.5 text-amber-800">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_#F59E0B]" /> Tầng 2
          Tham khảo
        </span>
        {demandGaps.length > 0 && (
          <span className="inline-flex items-center gap-1.5 text-pink-700">
            <span className="h-2.5 w-2.5 rounded-full bg-pink-500 shadow-[0_0_8px_#EC4899]" /> Nhu
            cầu trống
          </span>
        )}
      </div>
    </div>
  );
}
