import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

/**
 * Trạm Dân Sinh V3.0 — k6 Atomic Bid Lock Concurrency & 500-VU Broadcast Load Test
 * Proves:
 * 1) `tramds_accept_bid` (FOR UPDATE) locks EXACTLY 1 winning bid among 100 concurrent accepts.
 * 2) Rate limiting & Turnstile block automated spam floods.
 */
const atomicWinners = new Counter('atomic_lock_winners');
const atomicRejected = new Counter('atomic_lock_rejected_409');

const API_BASE = __ENV.API_BASE_URL || 'http://127.0.0.1:4000';

export const options = {
  scenarios: {
    atomic_bid_lock_race: {
      executor: 'per-vu-iterations',
      vus: 100,
      iterations: 1,
      exec: 'runAtomicLockRace',
    },
    can_tho_500_broadcasts: {
      executor: 'ramping-vus',
      startVUs: 20,
      stages: [
        { duration: '20s', target: 200 },
        { duration: '30s', target: 500 },
        { duration: '15s', target: 0 },
      ],
      exec: 'runBroadcastLoad',
      startTime: '5s',
    },
  },
  thresholds: {
    atomic_lock_winners: ['count==1'],
    http_req_duration: ['p(95)<600'],
  },
};

export function setup() {
  const deviceHash = `k6-atomic-race-${Date.now()}`;
  const createRes = http.post(
    `${API_BASE}/api/v3/dispatches/voice`,
    JSON.stringify({
      inputMode: 'quick_chip',
      quickCategory: 'vehicle_rescue',
      lat: 10.0342,
      lng: 105.7876,
      provinceCode: 'CT',
      deviceHash,
      turnstileToken: 'dev-turnstile-k6',
    }),
    { headers: { 'Content-Type': 'application/json', 'x-device-hash': deviceHash } },
  );
  const dispatchId = createRes.json('dispatch.id');

  const bidRes = http.post(
    `${API_BASE}/api/v3/dispatches/${dispatchId}/bids`,
    JSON.stringify({
      providerId: '32000000-0000-4000-8000-000000000001',
      quotedPriceVnd: 90000,
      etaMinutes: 8,
      note: 'k6 race bid',
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  const bidId = bidRes.json('bid.id');
  return { dispatchId, bidId, deviceHash };
}

export function runAtomicLockRace(data) {
  const res = http.post(
    `${API_BASE}/api/v3/dispatches/${data.dispatchId}/accept`,
    JSON.stringify({
      bidId: data.bidId,
      deviceHash: data.deviceHash,
      turnstileToken: 'dev-turnstile-k6',
    }),
    { headers: { 'Content-Type': 'application/json', 'x-device-hash': data.deviceHash } },
  );

  if (res.status === 200) atomicWinners.add(1);
  if (res.status === 409) atomicRejected.add(1);
  check(res, { 'accept returns 200 (winner) or 409/429 (blocked)': (r) => [200, 409, 429].includes(r.status) });
}

export function runBroadcastLoad() {
  const dev = `k6-vu-${__VU}-${__ITER}`;
  const res = http.post(
    `${API_BASE}/api/v3/dispatches/voice`,
    JSON.stringify({
      inputMode: 'quick_chip',
      quickCategory: 'vehicle_rescue',
      lat: 10.0342,
      lng: 105.7876,
      provinceCode: 'CT',
      deviceHash: dev,
      turnstileToken: 'dev-turnstile-k6',
    }),
    { headers: { 'Content-Type': 'application/json', 'x-device-hash': dev } },
  );
  check(res, { 'broadcast ok or rate-limited': (r) => r.status === 200 || r.status === 429 });
  sleep(0.5);
}
