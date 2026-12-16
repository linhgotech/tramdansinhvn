'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  CAN_THO_CENTER,
  FLOOD_SEVERITY_META,
  INCIDENT_CATEGORY_META,
  type IncidentPublicRecord,
  type ProviderPublicRecord,
} from '@tram-dan-sinh/shared';
import { AlertTriangle, MapPin, Radio, ShieldCheck, Wrench } from 'lucide-react';
import { formatDistanceVi, formatRelativeTimeVi } from '@/lib/device';

interface RadarMapProps {
  center: { lat: number; lng: number };
  incidents: IncidentPublicRecord[];
  providers: ProviderPublicRecord[];
  showProvidersOnMap: boolean;
  onSelectIncident: (incident: IncidentPublicRecord) => void;
  onSelectProvider: (provider: ProviderPublicRecord) => void;
}

const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

function incidentsToGeoJSON(incidents: IncidentPublicRecord[]) {
  return {
    type: 'FeatureCollection' as const,
    features: incidents.map((inc) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [inc.lng, inc.lat],
      },
      properties: {
        id: inc.id,
        category: inc.category,
        severity: inc.severity,
        title: inc.title,
        confidence: inc.live_confidence_score,
        source_type: inc.source_type,
      },
    })),
  };
}

function providersToGeoJSON(providers: ProviderPublicRecord[]) {
  return {
    type: 'FeatureCollection' as const,
    features: providers.map((p) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [p.lng, p.lat],
      },
      properties: {
        id: p.id,
        display_name: p.display_name,
        service_category: p.service_category,
        is_verified: p.is_verified ? 1 : 0,
      },
    })),
  };
}

export function RadarMap({
  center,
  incidents,
  providers,
  showProvidersOnMap,
  onSelectIncident,
  onSelectProvider,
}: RadarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const incidentsRef = useRef(incidents);
  const providersRef = useRef(providers);
  const [mapReady, setMapReady] = useState(false);
  const [mapFallbackMode, setMapFallbackMode] = useState(false);

  incidentsRef.current = incidents;
  providersRef.current = providers;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: OPENFREEMAP_STYLE_URL,
        center: [center.lng || CAN_THO_CENTER.lng, center.lat || CAN_THO_CENTER.lat],
        zoom: CAN_THO_CENTER.defaultZoom,
        maxZoom: 18,
        minZoom: 5,
        attributionControl: { compact: true },
      });
    } catch {
      setMapFallbackMode(true);
      return;
    }

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('error', () => {
      // Do not break the map on transient tile errors; fallback only if style never loads
    });

    map.on('load', () => {
      // 1. Incidents GeoJSON source with native clustering
      map.addSource('tramds-incidents', {
        type: 'geojson',
        data: incidentsToGeoJSON(incidentsRef.current),
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 48,
      });

      map.addLayer({
        id: 'incident-clusters',
        type: 'circle',
        source: 'tramds-incidents',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            '#EA580C',
            4,
            '#DC2626',
          ],
          'circle-radius': ['step', ['get', 'point_count'], 20, 5, 26, 15, 32],
          'circle-stroke-width': 3,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      map.addLayer({
        id: 'incident-cluster-count',
        type: 'symbol',
        source: 'tramds-incidents',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-size': 13,
        },
        paint: {
          'text-color': '#FFFFFF',
        },
      });

      map.addLayer({
        id: 'incident-unclustered',
        type: 'circle',
        source: 'tramds-incidents',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': [
            'match',
            ['get', 'severity'],
            3,
            13,
            2,
            11,
            9,
          ],
          'circle-color': [
            'case',
            ['==', ['get', 'category'], 'power_outage'],
            '#7C3AED',
            ['==', ['get', 'category'], 'water_outage'],
            '#0284C7',
            ['==', ['get', 'severity'], 3],
            '#DC2626',
            ['==', ['get', 'severity'], 2],
            '#EA580C',
            '#CA8A04',
          ],
          'circle-stroke-width': 3,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      // 2. Service Providers 3km layer
      map.addSource('tramds-providers', {
        type: 'geojson',
        data: providersToGeoJSON(providersRef.current),
      });

      map.addLayer({
        id: 'provider-points',
        type: 'circle',
        source: 'tramds-providers',
        layout: {
          visibility: showProvidersOnMap ? 'visible' : 'none',
        },
        paint: {
          'circle-radius': 9,
          'circle-color': '#0F766E',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#CCFBF1',
        },
      });

      // Cluster click -> smooth zoom
      map.on('click', 'incident-clusters', async (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ['incident-clusters'] });
        const clusterId = features[0]?.properties?.cluster_id as number | undefined;
        const source = map.getSource('tramds-incidents') as maplibregl.GeoJSONSource | undefined;
        if (!source || clusterId === undefined || !features[0]) return;
        const zoom = await source.getClusterExpansionZoom(clusterId);
        const coords = (features[0].geometry as GeoJSON.Point).coordinates as [number, number];
        map.easeTo({ center: coords, zoom });
      });

      // Incident click -> Open One-Hand Bottom Sheet
      map.on('click', 'incident-unclustered', (e) => {
        const id = e.features?.[0]?.properties?.id as string | undefined;
        const found = incidentsRef.current.find((item) => item.id === id);
        if (found) onSelectIncident(found);
      });

      // Provider click
      map.on('click', 'provider-points', (e) => {
        const id = e.features?.[0]?.properties?.id as string | undefined;
        const found = providersRef.current.find((item) => item.id === id);
        if (found) onSelectProvider(found);
      });

      for (const layerId of ['incident-clusters', 'incident-unclustered', 'provider-points']) {
        map.on('mouseenter', layerId, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = '';
        });
      }

      setMapReady(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly to updated GPS center
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.easeTo({ center: [center.lng, center.lat], duration: 700 });
  }, [center.lat, center.lng, mapReady]);

  // Sync GeoJSON sources when incidents/providers change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const incSrc = map.getSource('tramds-incidents') as maplibregl.GeoJSONSource | undefined;
    incSrc?.setData(incidentsToGeoJSON(incidents));

    const provSrc = map.getSource('tramds-providers') as maplibregl.GeoJSONSource | undefined;
    provSrc?.setData(providersToGeoJSON(providers));
  }, [incidents, providers, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer('provider-points')) return;
    map.setLayoutProperty(
      'provider-points',
      'visibility',
      showProvidersOnMap ? 'visible' : 'none',
    );
  }, [showProvidersOnMap, mapReady]);

  if (mapFallbackMode) {
    return (
      <div
        data-testid="radar-fallback-list"
        className="h-full w-full overflow-y-auto bg-slate-100 p-4 pb-36"
      >
        <div className="mx-auto max-w-2xl space-y-3">
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Đang hiển thị Chế độ Danh sách Dự phòng (Thiết bị không hỗ trợ WebGL hoặc mất mạng)
            </div>
            <p className="mt-1 text-xs text-amber-800">
              Toàn bộ điểm ngập và sự cố quanh khu vực TP. Cần Thơ vẫn hiển thị đầy đủ bên dưới.
            </p>
          </div>

          {incidents.map((inc) => (
            <button
              key={inc.id}
              type="button"
              onClick={() => onSelectIncident(inc)}
              className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-orange-400"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    FLOOD_SEVERITY_META[inc.severity].bgClass
                  }`}
                >
                  {inc.source_type === 'iot_sensor' ? (
                    <Radio className="h-3 w-3" />
                  ) : (
                    <MapPin className="h-3 w-3" />
                  )}
                  {inc.category === 'flood'
                    ? FLOOD_SEVERITY_META[inc.severity].shortLabel
                    : INCIDENT_CATEGORY_META[inc.category].shortLabel}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {formatDistanceVi(inc.distance_meters)} • {formatRelativeTimeVi(inc.last_confirmed_at)}
                </span>
              </div>
              <h3 className="mt-2 font-semibold text-slate-900">{inc.title}</h3>
              <p className="mt-1 text-xs text-slate-600">{inc.address_text}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        data-testid="radar-map-canvas"
        className="h-full w-full"
        aria-label="Bản đồ Radar Dân Sinh TP. Cần Thơ"
      />

      {/* Quick Legend Pill (Top-Left, glare-proof high contrast) */}
      <div className="pointer-events-auto absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur">
        <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
          <span className="h-2.5 w-2.5 rounded-full bg-flood-3" /> Mức 3 (&gt;35cm)
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
          <span className="h-2.5 w-2.5 rounded-full bg-flood-2" /> Mức 2
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
          <span className="h-2.5 w-2.5 rounded-full bg-flood-1" /> Mức 1
        </span>
        {showProvidersOnMap && (
          <span className="inline-flex items-center gap-1 font-semibold text-radar-safe">
            <Wrench className="h-3 w-3" /> Thợ 3km
          </span>
        )}
      </div>

      {/* Live Incidents Quick Scroller above bottom thumb bar */}
      {incidents.length > 0 && (
        <div className="pointer-events-none absolute bottom-24 left-0 right-0 z-10 px-3">
          <div className="pointer-events-auto mx-auto flex max-w-3xl gap-2 overflow-x-auto pb-1">
            {incidents.slice(0, 5).map((inc) => (
              <button
                key={inc.id}
                type="button"
                data-testid="incident-quick-card"
                onClick={() => onSelectIncident(inc)}
                className="min-w-[230px] max-w-[260px] shrink-0 rounded-2xl border border-slate-200 bg-white/95 p-3 text-left shadow-lg backdrop-blur transition hover:border-orange-500 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                      FLOOD_SEVERITY_META[inc.severity].bgClass
                    }`}
                  >
                    {inc.source_type === 'iot_sensor' ? (
                      <>
                        <Radio className="h-3 w-3" /> IoT {inc.water_depth_cm ?? ''}cm
                      </>
                    ) : (
                      FLOOD_SEVERITY_META[inc.severity].shortLabel
                    )}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-radar-safe">
                    <ShieldCheck className="h-3 w-3" /> {Math.round(inc.live_confidence_score)}%
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-1 text-xs font-bold text-slate-900">{inc.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {formatDistanceVi(inc.distance_meters)} • {formatRelativeTimeVi(inc.last_confirmed_at)}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
