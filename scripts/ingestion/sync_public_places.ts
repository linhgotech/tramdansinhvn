/**
 * Trạm Dân Sinh v2.0 — Legal Public Places Ingestion (OpenStreetMap Overpass API)
 * Runs ONLY on GitHub Actions (0 MB RAM on Render Free; zero Puppeteer/headless browser!).
 * Inserts deduplicated public places into `tramds_source_candidates` (status='pending')
 * for human Admin review — 100% compliant with Decree 13/2023/NĐ-CP.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/ingestion/sync_public_places.ts
 */
import { createClient } from '@supabase/supabase-js';
import {
  calculateDistanceMeters,
  TRAMDS_TABLES,
  type StationCategoryId,
} from '@tram-dan-sinh/shared';

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const CAN_THO_BBOX = '9.98,105.71,10.09,105.82'; // Ninh Kiều, Bình Thủy, Cái Răng core
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

function mapOsmTagsToCategory(tags: Record<string, string>): StationCategoryId | null {
  if (tags.amenity === 'pharmacy' || tags.healthcare === 'pharmacy') return 'night_pharmacy';
  if (tags.shop === 'car_repair' || tags.shop === 'motorcycle_repair' || tags.shop === 'tyres') {
    return 'vehicle_rescue';
  }
  if (tags.craft === 'electrician' || tags.craft === 'plumber' || tags.craft === 'hvac') {
    return 'electrical_ac';
  }
  if (tags.craft === 'locksmith' || tags.shop === 'locksmith') return 'lock_drain';
  if (tags.shop === 'gas' || tags.shop === 'water') return 'gas_water_essentials';
  if (tags.amenity === 'fast_food' || tags.shop === 'convenience') {
    return 'late_night_food_services';
  }
  return null;
}

async function fetchOsmCanThoPlaces(): Promise<OverpassElement[]> {
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="pharmacy"](${CAN_THO_BBOX});
      node["shop"~"car_repair|motorcycle_repair|tyres|gas|convenience"](${CAN_THO_BBOX});
      node["craft"~"electrician|plumber|locksmith|hvac"](${CAN_THO_BBOX});
    );
    out center 150;
  `;

  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    throw new Error(`Overpass API returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as { elements?: OverpassElement[] };
  return json.elements ?? [];
}

async function main(): Promise<void> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    console.log('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing; running dry-run OSM fetch.');
  }

  const elements = await fetchOsmCanThoPlaces();
  console.log(`Fetched ${elements.length} public OSM elements in Can Tho bbox.`);

  // Coordinate deduplication (skip duplicates within 50 meters of same category)
  const deduped: Array<{
    externalRef: string;
    name: string;
    category: StationCategoryId;
    lat: number;
    lng: number;
    address: string;
    sourceUrl: string;
    excerpt: string;
  }> = [];

  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = tags.name?.trim();
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const category = mapOsmTagsToCategory(tags);
    if (!name || !lat || !lng || !category) continue;

    const isNearDuplicate = deduped.some(
      (prev) =>
        prev.category === category && calculateDistanceMeters(prev.lat, prev.lng, lat, lng) < 50,
    );
    if (isNearDuplicate) continue;

    const addrParts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'], 'TP. Cần Thơ']
      .filter(Boolean)
      .join(', ');

    deduped.push({
      externalRef: `osm-${el.type}-${el.id}`,
      name: name.slice(0, 160),
      category,
      lat,
      lng,
      address: addrParts || 'TP. Cần Thơ (OSM)',
      sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      excerpt: `OSM public tags: ${Object.entries(tags)
        .filter(([k]) => !k.includes('phone') && !k.includes('email')) // Decree 13: do not scrape unverified personal contacts
        .map(([k, v]) => `${k}=${v}`)
        .join(', ')
        .slice(0, 300)}`,
    });
  }

  console.log(`Deduplicated to ${deduped.length} clean public candidates.`);
  if (!supabaseUrl || !serviceKey || deduped.length === 0) return;

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: ctProv, error: provErr } = await supabase
    .from(TRAMDS_TABLES.PROVINCES)
    .select('id')
    .eq('slug', 'can-tho')
    .single();

  if (provErr || !ctProv) {
    throw new Error('Could not resolve can-tho province in tramds_provinces.');
  }

  const rows = deduped.map((d) => ({
    display_name: d.name,
    category: d.category,
    province_id: ctProv.id,
    address_text: d.address,
    lat: d.lat,
    lng: d.lng,
    phone_masked: 'Chưa xác minh',
    source_type: 'osm_overpass',
    external_ref: d.externalRef,
    source_url: d.sourceUrl,
    raw_excerpt: d.excerpt,
    ai_feedback_summary: 'Nguồn công khai OpenStreetMap — chờ Admin xác minh SĐT & khung giá.',
    status: 'pending',
  }));

  const { error } = await supabase
    .from(TRAMDS_TABLES.SOURCE_CANDIDATES)
    .upsert(rows, { onConflict: 'source_type,external_ref', ignoreDuplicates: true });

  if (error) {
    throw new Error(`Supabase upsert failed: ${error.message}`);
  }
  console.log(`Synced ${rows.length} OSM candidates into ${TRAMDS_TABLES.SOURCE_CANDIDATES}.`);
}

main().catch((err) => {
  console.error('OSM public ingestion error:', err);
  process.exit(1);
});
