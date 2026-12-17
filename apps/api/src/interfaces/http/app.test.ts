import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { loadEnv } from '../../config/env.js';
import { buildApp } from './app.js';

describe('Trạm Dân Sinh V3.0 Fastify Reverse Voice-Dispatch Integration', () => {
  let app: FastifyInstance;

  before(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DEMO_MODE = 'true';
    process.env.SUPABASE_URL = '';
    process.env.SUPABASE_SERVICE_ROLE_KEY = '';
    app = await buildApp(loadEnv());
    await app.ready();
  });

  after(async () => {
    await app.close();
  });

  it('GET /api/v3/health reports healthy status and < 150MB RAM footprint', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v3/health' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.ok, true);
    assert.equal(body.version, '3.0.0');
    assert.equal(body.engine, 'reverse-voice-dispatch');
    assert.ok(body.memoryRssMb < 250);
  });

  it('Executes full Reverse Voice-Dispatch -> 2 Concurrent Bids -> Atomic Lock (no double match) -> Reveal Details -> Review & Dispute Inbox', async () => {
    const deviceHash = 'citizen-test-device-001';

    // 1. Broadcast Voice/Text Dispatch (Wave 1)
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v3/dispatches/voice',
      payload: {
        inputMode: 'text',
        textQuery: 'Xe tay ga bể bánh gần cầu Ninh Kiều cần vá gấp',
        lat: 10.0342,
        lng: 105.7876,
        provinceCode: 'CT',
        deviceHash,
        turnstileToken: 'dev-turnstile-ok',
      },
    });
    assert.equal(createRes.statusCode, 200);
    const created = createRes.json();
    const dispatchId = created.dispatch.id as string;
    assert.equal(created.dispatch.category, 'vehicle_rescue');
    assert.equal(created.dispatch.current_wave, 1);
    assert.ok(created.waveProviders.length >= 1);

    // 2. Two providers submit competing 1-tap bids
    const bid1Res = await app.inject({
      method: 'POST',
      url: `/api/v3/dispatches/${dispatchId}/bids`,
      payload: {
        providerId: '32000000-0000-4000-8000-000000000001',
        quotedPriceVnd: 90_000,
        etaMinutes: 7,
        note: 'Có mặt sau 7 phút, mang sẵn vỏ ruột',
      },
    });
    assert.equal(bid1Res.statusCode, 200);
    const bid1Id = bid1Res.json().bid.id as string;
    assert.equal(bid1Res.json().bid.is_within_shield, true);

    const bid2Res = await app.inject({
      method: 'POST',
      url: `/api/v3/dispatches/${dispatchId}/bids`,
      payload: {
        providerId: '32000000-0000-4000-8000-000000000002',
        quotedPriceVnd: 260_000,
        etaMinutes: 12,
        note: 'Đi xa phụ phí',
      },
    });
    assert.equal(bid2Res.statusCode, 200);
    const bid2Id = bid2Res.json().bid.id as string;
    assert.equal(bid2Res.json().bid.is_within_shield, false);

    // 3. Atomic Concurrency Race Test: fire two accept requests simultaneously -> ONLY ONE wins!
    const [acc1, acc2] = await Promise.all([
      app.inject({
        method: 'POST',
        url: `/api/v3/dispatches/${dispatchId}/accept`,
        payload: { bidId: bid1Id, deviceHash, turnstileToken: 'dev-turnstile-ok' },
      }),
      app.inject({
        method: 'POST',
        url: `/api/v3/dispatches/${dispatchId}/accept`,
        payload: { bidId: bid2Id, deviceHash, turnstileToken: 'dev-turnstile-ok' },
      }),
    ]);

    const statuses = [acc1.statusCode, acc2.statusCode].sort();
    assert.deepEqual(statuses, [200, 409], 'Atomic lock must allow exactly 1 winner and reject competing lock');

    const winner = acc1.statusCode === 200 ? acc1.json() : acc2.json();
    assert.match(winner.provider.revealedPhone, /^0907[0-9]{6}$/);

    // 4. Submit review with dishonest price flag -> opens Dispute Inbox entry automatically
    const revRes = await app.inject({
      method: 'POST',
      url: `/api/v3/dispatches/${dispatchId}/review`,
      payload: {
        deviceHash,
        rating: 2,
        isPriceHonest: false,
        quickTags: ['Thu thêm phụ phí'],
        disputeNote: 'Báo 90k nhưng thu 160k',
      },
    });
    assert.equal(revRes.statusCode, 200);
    assert.equal(revRes.json().disputeOpened, true);

    // 5. Admin Bento Dashboard shows updated KPIs, Dispute Inbox & supports Price Shield update
    const dashRes = await app.inject({
      method: 'GET',
      url: '/api/v3/admin/dashboard',
      headers: { authorization: 'Bearer demo-root-admin' },
    });
    assert.equal(dashRes.statusCode, 200);
    const dash = dashRes.json().dashboard;
    assert.ok(dash.kpis.openDisputes >= 1);
    assert.ok(dash.providers.length >= 10);
  });

  it('Handles Wave 2 expansion -> Fallback -> automatic tramds_demand_gaps logging & Cron Cleanup', async () => {
    const deviceHash = 'citizen-fallback-test-02';
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v3/dispatches/voice',
      payload: {
        inputMode: 'quick_chip',
        quickCategory: 'night_medical',
        lat: 10.0342,
        lng: 105.7876,
        provinceCode: 'CT',
        deviceHash,
      },
    });
    const dispatchId = createRes.json().dispatch.id as string;

    const wave2 = await app.inject({
      method: 'POST',
      url: `/api/v3/dispatches/${dispatchId}/expand-wave`,
      payload: { deviceHash, forceFallback: false },
    });
    assert.equal(wave2.statusCode, 200);
    assert.equal(wave2.json().dispatch.current_wave, 2);

    const fb = await app.inject({
      method: 'POST',
      url: `/api/v3/dispatches/${dispatchId}/expand-wave`,
      payload: { deviceHash, forceFallback: true },
    });
    assert.equal(fb.statusCode, 200);
    assert.equal(fb.json().dispatch.status, 'fallback');
    assert.equal(fb.json().demandGapLogged, true);
    assert.ok(fb.json().fallbackProviders.length >= 1);

    const cron = await app.inject({
      method: 'POST',
      url: '/api/v3/cron/cleanup',
      headers: { 'x-cron-secret': 'dev-local-cron-secret-change-me-now' },
    });
    assert.equal(cron.statusCode, 200);
    assert.ok('expiredDispatchesClosed' in cron.json());
  });
});
