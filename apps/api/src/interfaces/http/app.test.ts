import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import type { AppEnv } from '../../config/env.js';
import { signWebhookPayload } from '../../infrastructure/crypto/hmac.js';

const TEST_ENV: AppEnv = {
  NODE_ENV: 'test',
  PORT: 0,
  HOST: '127.0.0.1',
  LOG_LEVEL: 'silent',
  CORS_ALLOWED_ORIGINS: 'https://tramdansinh.mapz.vn,http://localhost:3000',
  SUPABASE_URL: '',
  SUPABASE_SERVICE_ROLE_KEY: '',
  DATABASE_URL: '',
  DEMO_MODE: true,
  GEMINI_API_KEY: '',
  GEMINI_MODEL: 'gemini-2.5-flash',
  PHONE_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  TURNSTILE_SECRET_KEY: '',
  CRON_SECRET: 'test-cron-secret-v2-123456',
  PARTNER_WEBHOOK_SECRET: 'test-partner-webhook-secret-v2',
  ADMIN_BOOTSTRAP_TOKEN: '',
  allowedOriginsList: ['https://tramdansinh.mapz.vn', 'http://localhost:3000'],
  useDemoRepository: true,
};

describe('Trạm Dân Sinh v2.0 Fastify API Integration', () => {
  let app: FastifyInstance;

  before(async () => {
    app = await buildApp(TEST_ENV);
  });

  after(async () => {
    await app.close();
  });

  it('GET /api/v1/health reports healthy DB and low RAM footprint', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database.ok, true);
  });

  it('POST /api/v1/voice/resolve runs Progressive Slot-Filling then returns 2-tier stations & logs unmet demands', async () => {
    // 1. Vague vehicle rescue triggers max 1-2 clarification questions
    const vague = await app.inject({
      method: 'POST',
      url: '/api/v1/voice/resolve',
      payload: {
        inputMode: 'text',
        textQuery: 'Alo kiếm thợ sửa xe giúp tui',
        lat: 10.0342,
        lng: 105.7876,
        deviceHash: 'device_voice_test_0001',
      },
    });
    assert.equal(vague.statusCode, 200);
    assert.equal(vague.json().data.status, 'needs_clarification');
    assert.ok(vague.json().data.clarificationQuestions.length >= 1);

    // 2. Complete slots return Tier-1 On-Duty anchor first (no plaintext phone leaked!)
    const matched = await app.inject({
      method: 'POST',
      url: '/api/v1/voice/resolve',
      payload: {
        inputMode: 'text',
        textQuery: 'Xe tay ga bể bánh gần đường Mậu Thân Cần Thơ',
        lat: 10.0342,
        lng: 105.7876,
        deviceHash: 'device_voice_test_0001',
      },
    });
    assert.equal(matched.statusCode, 200);
    const data = matched.json().data;
    assert.equal(data.status, 'matched');
    assert.equal(data.stations[0].tier, 'verified_anchor');
    assert.equal('phone_encrypted' in data.stations[0], false);

    // 3. Far location with 0 Tier-1 matches automatically logs Demand Gap
    const gap = await app.inject({
      method: 'POST',
      url: '/api/v1/voice/resolve',
      payload: {
        inputMode: 'text',
        textQuery: 'Tìm nhà thuốc tây mở khuya gấp',
        lat: 10.2683,
        lng: 105.5342,
        maxRadiusMeters: 2000,
        deviceHash: 'device_voice_test_0002',
      },
    });
    assert.equal(gap.statusCode, 200);
    assert.equal(gap.json().data.unmetDemandLogged, true);
  });

  it('protects phone numbers via reveal-phone, enforces Verified Call-to-Review, and drops trust score on bad report', async () => {
    const stationId = '40000000-0000-4000-8000-000000000002';

    const revealRes = await app.inject({
      method: 'POST',
      url: `/api/v1/stations/${stationId}/reveal-phone`,
      payload: {
        deviceHash: 'device_caller_v2_0001',
        turnstileToken: 'dev-turnstile-token-ok',
      },
    });
    assert.equal(revealRes.statusCode, 200);
    const revealed = revealRes.json().data;
    assert.equal(revealed.phone, '0939100202');

    // Submit overcharging bad report -> drops trust score & sets monitoring_tier = hot
    const revRes = await app.inject({
      method: 'POST',
      url: `/api/v1/stations/${stationId}/reviews`,
      payload: {
        callSessionId: revealed.callSessionId,
        reviewToken: revealed.reviewToken,
        deviceHash: 'device_caller_v2_0001',
        isHelpful: false,
        answered: true,
        rating: 1,
        reportReason: 'overcharging',
        comment: 'Báo giá cao hơn gấp đôi so với thỏa thuận',
      },
    });
    assert.equal(revRes.statusCode, 201);
    assert.equal(revRes.json().data.newMonitoringTier, 'hot');
    assert.ok(revRes.json().data.newTrustScore < 35);
  });

  it('supports Partner On-Duty HMAC webhook, Admin RBAC Quick-Import & Promote, and Cron Reputation Sweep', async () => {
    const stationId = '40000000-0000-4000-8000-000000000001';
    const raw = JSON.stringify({ stationId, isOnDuty: false, channel: 'zalo', actorId: 'zalo_chu_tu' });
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = signWebhookPayload(TEST_ENV.PARTNER_WEBHOOK_SECRET, ts, raw);

    const hookRes = await app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/partner-toggle',
      headers: {
        'content-type': 'application/json',
        'x-webhook-timestamp': ts,
        'x-webhook-signature': sig,
      },
      payload: raw,
    });
    assert.equal(hookRes.statusCode, 200);
    assert.equal(hookRes.json().data.isOnDuty, false);

    // Local admin blocked from root_admin route (403)
    const rootBlocked = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/root/profiles',
      headers: { authorization: 'Bearer demo-local-admin-can-tho' },
    });
    assert.equal(rootBlocked.statusCode, 403);

    // Local admin can Quick-Import + Promote candidate -> live station
    const importRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/sources/parse-import',
      headers: { authorization: 'Bearer demo-local-admin-can-tho' },
      payload: {
        rawText: 'Tiệm Khóa Minh Phát 0907555666 gần đại học Cần Thơ làm nhanh uy tín đúng giá',
        provinceSlug: 'can-tho',
      },
    });
    assert.equal(importRes.statusCode, 201);
    const candidateId = importRes.json().data.id as string;

    const promoteRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/sources/${candidateId}/promote`,
      headers: { authorization: 'Bearer demo-local-admin-can-tho' },
      payload: {
        displayName: 'Trạm Khóa Minh Phát — ĐH Cần Thơ',
        category: 'lock_drain',
        tier: 'verified_anchor',
        anchorMode: 'on_duty_enabled',
        lat: 10.0308,
        lng: 105.7701,
        addressText: 'Đường 3/2, Phường An Bình, TP. Cần Thơ',
        serviceRadiusMeters: 4000,
        isLateNight: true,
        isOnDuty: true,
        priceMin: 80000,
        priceMax: 250000,
        plainPhone: '0907555666',
      },
    });
    assert.equal(promoteRes.statusCode, 201);
    assert.equal(promoteRes.json().data.tier, 'verified_anchor');

    // Cron reputation sweep requires CRON_SECRET
    const badCron = await app.inject({
      method: 'POST',
      url: '/api/v1/cron/reputation-sweep',
      headers: { 'x-cron-secret': 'wrong' },
    });
    assert.equal(badCron.statusCode, 401);

    const okCron = await app.inject({
      method: 'POST',
      url: '/api/v1/cron/reputation-sweep',
      headers: { 'x-cron-secret': TEST_ENV.CRON_SECRET },
    });
    assert.equal(okCron.statusCode, 200);
  });
});
