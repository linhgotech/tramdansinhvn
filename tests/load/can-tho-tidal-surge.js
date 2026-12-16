/**
 * k6 Load Test Script — TP. Cần Thơ Tidal Surge Peak Simulation (500 Concurrent VUs)
 * Agent 9: QA/QC, Security & Load Testing Specialist
 *
 * Usage:
 *   k6 run -e WEB_BASE_URL=https://tramdansinh.vn -e API_BASE_URL=https://tram-dan-sinh-api.onrender.com tests/load/can-tho-tidal-surge.js
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const WEB_BASE = (__ENV.WEB_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const API_BASE = (__ENV.API_BASE_URL || 'http://localhost:4000').replace(/\/$/, '');

const readErrorRate = new Rate('tramds_read_errors');
const radarReadLatency = new Trend('tramds_radar_read_ms', true);
const seoPageLatency = new Trend('tramds_seo_isr_ms', true);

export const options = {
  stages: [
    { duration: '30s', target: 100 }, // Đỉnh triều bắt đầu dâng (17:00)
    { duration: '1m', target: 300 },  // Tan tầm Ninh Kiều - Bình Thủy (17:30)
    { duration: '2m', target: 500 },  // Cao điểm 500 người dùng đồng thời
    { duration: '30s', target: 0 },   // Nước rút dần
  ],
  thresholds: {
    // Hard SLA: Read-path p95 < 500ms even at 500 VUs (Vercel ISR + PostGIS)
    tramds_radar_read_ms: ['p(95)<500'],
    tramds_seo_isr_ms: ['p(95)<500'],
    tramds_read_errors: ['rate<0.01'],
    http_req_failed: ['rate<0.02'],
  },
};

const CAN_THO_HOTSPOTS = [
  { lat: 10.0342, lng: 105.7876, ward: 'phuong-ninh-kieu' },
  { lat: 10.0368, lng: 105.7782, ward: 'phuong-tan-an' },
  { lat: 10.0685, lng: 105.7589, ward: 'phuong-binh-thuy' },
  { lat: 10.0018, lng: 105.7592, ward: 'phuong-cai-rang' },
];

export default function () {
  const spot = CAN_THO_HOTSPOTS[Math.floor(Math.random() * CAN_THO_HOTSPOTS.length)];

  group('1. Read Radar Flood Hotspots (PostGIS / Edge)', () => {
    const res = http.get(
      `${API_BASE}/api/v1/incidents/nearby?lat=${spot.lat}&lng=${spot.lng}&radiusMeters=10000`,
      { tags: { name: 'GET /api/v1/incidents/nearby' } },
    );
    radarReadLatency.add(res.timings.duration);
    const ok = check(res, {
      'incidents status is 200': (r) => r.status === 200,
      'incidents payload has data array': (r) => {
        try {
          const body = r.json();
          return Array.isArray(body && body.data);
        } catch {
          return false;
        }
      },
    });
    readErrorRate.add(!ok);
  });

  group('2. Read 3km Flood Rescue Providers (Masked Phone Security)', () => {
    const res = http.get(
      `${API_BASE}/api/v1/providers/nearby?lat=${spot.lat}&lng=${spot.lng}&radiusMeters=5000&category=flood_rescue`,
      { tags: { name: 'GET /api/v1/providers/nearby' } },
    );
    radarReadLatency.add(res.timings.duration);
    const ok = check(res, {
      'providers status is 200': (r) => r.status === 200,
      'no phone_encrypted leaked in response': (r) => !String(r.body).includes('phone_encrypted'),
    });
    readErrorRate.add(!ok);
  });

  group('3. Programmatic SEO Ward Handbook (Vercel ISR)', () => {
    const res = http.get(`${WEB_BASE}/dia-phuong/can-tho/${spot.ward}`, {
      tags: { name: 'GET /dia-phuong/can-tho/[ward]' },
    });
    seoPageLatency.add(res.timings.duration);
    const ok = check(res, {
      'ward ISR status is 200': (r) => r.status === 200,
      'contains JSON-LD schema': (r) => String(r.body).includes('application/ld+json'),
    });
    readErrorRate.add(!ok);
  });

  sleep(Math.random() * 2 + 0.5);
}
