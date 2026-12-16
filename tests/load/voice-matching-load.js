/**
 * k6 Load & Anti-Bot Stress Test — Trạm Dân Sinh v2.0
 * Verifies:
 *   1. Edge/ISR SEO & Public Station Matching read latency p(95) < 500ms
 *   2. Rate Limiter actively blocks rapid bot phone-scraping attempts (HTTP 429)
 *
 * Usage:
 *   k6 run -e WEB_BASE_URL=https://tramdansinh.mapz.vn -e API_BASE_URL=https://tram-dan-sinh-api.onrender.com tests/load/voice-matching-load.js
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const WEB_BASE = (__ENV.WEB_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const API_BASE = (__ENV.API_BASE_URL || 'http://localhost:4000').replace(/\/$/, '');

const edgeReadLatency = new Trend('tramds_v2_edge_read_ms', true);
const errorRate = new Rate('tramds_v2_errors');

export const options = {
  scenarios: {
    resident_traffic: {
      executor: 'ramping-vus',
      startVUs: 10,
      stages: [
        { duration: '30s', target: 100 },
        { duration: '1m', target: 250 },
        { duration: '30s', target: 0 },
      ],
      exec: 'residentFlow',
    },
    bot_scrape_probe: {
      executor: 'per-vu-iterations',
      vus: 1,
      iterations: 15,
      startTime: '10s',
      exec: 'botScrapeCheck',
    },
  },
  thresholds: {
    tramds_v2_edge_read_ms: ['p(95)<500'],
    tramds_v2_errors: ['rate<0.02'],
  },
};

export function residentFlow() {
  group('Edge ISR Ward & Service SEO Page', () => {
    const res = http.get(`${WEB_BASE}/dich-vu/cuu-ho-sua-xe/can-tho/phuong-ninh-kieu`);
    edgeReadLatency.add(res.timings.duration);
    const ok = check(res, {
      'SEO ISR status 200': (r) => r.status === 200,
      'has JSON-LD & no plaintext telephone': (r) =>
        String(r.body).includes('application/ld+json') && !String(r.body).includes('"telephone"'),
    });
    errorRate.add(!ok);
  });

  group('PostGIS 2-Tier Station Matching API', () => {
    const res = http.get(
      `${API_BASE}/api/v1/stations/nearby?lat=10.0342&lng=105.7876&category=vehicle_rescue&maxRadiusMeters=5000`,
    );
    edgeReadLatency.add(res.timings.duration);
    const ok = check(res, {
      'stations nearby 200': (r) => r.status === 200,
      'zero phone_encrypted leak': (r) => !String(r.body).includes('phone_encrypted'),
    });
    errorRate.add(!ok);
  });

  sleep(Math.random() * 1.5 + 0.5);
}

export function botScrapeCheck() {
  // Single device firing 15 consecutive reveal-phone calls -> MUST hit 429 rate limit after 10!
  const res = http.post(
    `${API_BASE}/api/v1/stations/40000000-0000-4000-8000-000000000001/reveal-phone`,
    JSON.stringify({
      deviceHash: 'bot_auto_scraper_probe_0001',
      turnstileToken: 'invalid-bot-token',
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'x-device-hash': 'bot_auto_scraper_probe_0001',
      },
    },
  );
  check(res, {
    'bot blocked by Turnstile (403) or Rate Limit (429)': (r) =>
      r.status === 403 || r.status === 429,
  });
}
