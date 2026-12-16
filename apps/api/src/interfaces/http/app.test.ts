import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import type { AppEnv } from '../../config/env.js';
import { signIoTPayload } from '../../infrastructure/crypto/hmac.js';

const TEST_ENV: AppEnv = {
  NODE_ENV: 'test',
  PORT: 0,
  HOST: '127.0.0.1',
  LOG_LEVEL: 'silent',
  CORS_ALLOWED_ORIGINS: 'http://localhost:3000',
  SUPABASE_URL: '',
  SUPABASE_SERVICE_ROLE_KEY: '',
  DATABASE_URL: '',
  DEMO_MODE: true,
  PHONE_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  TURNSTILE_SECRET_KEY: '',
  CRON_SECRET: 'test-cron-secret-1234567890',
  IOT_HMAC_SECRET_DEFAULT: 'test-iot-hmac-secret-1234567890',
  allowedOriginsList: ['http://localhost:3000'],
  useDemoRepository: true,
};

describe('Trạm Dân Sinh Fastify API v1 Integration', () => {
  let app: FastifyInstance;

  before(async () => {
    app = await buildApp(TEST_ENV);
  });

  after(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns healthy status', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database.ok, true);
  });

  it('supports reporting a flood incident and confirming it with GPS decay consensus', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/incidents',
      payload: {
        category: 'flood',
        severity: 2,
        title: 'Ngập nửa bánh đường Nguyễn Văn Cừ gần ĐH Kỹ Thuật',
        description: 'Nước đang dâng theo triều cường chiều',
        lat: 10.0468,
        lng: 105.7689,
        addressText: 'Đường Nguyễn Văn Cừ, Ninh Kiều, Cần Thơ',
        deviceHash: 'device_reporter_0001_cantho',
      },
    });
    assert.equal(createRes.statusCode, 201);
    const incident = createRes.json().data;
    assert.equal(incident.confidence_score, 50);

    const confirmRes = await app.inject({
      method: 'POST',
      url: `/api/v1/incidents/${incident.id}/confirm`,
      payload: {
        voteType: 'confirm',
        deviceHash: 'device_voter_0002_cantho',
        voterLat: 10.0469,
        voterLng: 105.769,
      },
    });
    assert.equal(confirmRes.statusCode, 200);
    const confirmBody = confirmRes.json().data;
    assert.equal(confirmBody.applied_weight, 1);
    assert.ok(confirmBody.new_confidence_score >= 67);

    // Duplicate vote from same device must be blocked with 409
    const dupRes = await app.inject({
      method: 'POST',
      url: `/api/v1/incidents/${incident.id}/confirm`,
      payload: {
        voteType: 'confirm',
        deviceHash: 'device_voter_0002_cantho',
        voterLat: 10.0469,
        voterLng: 105.769,
      },
    });
    assert.equal(dupRes.statusCode, 409);
  });

  it('protects provider phone numbers and enforces Verified Call-to-Review', async () => {
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/v1/providers/nearby?lat=10.0342&lng=105.7876&radiusMeters=5000&category=flood_rescue',
    });
    assert.equal(listRes.statusCode, 200);
    const providers = listRes.json().data;
    assert.ok(providers.length >= 1);
    assert.equal('phone_encrypted' in providers[0], false);
    assert.equal('phone' in providers[0], false);
    assert.ok(providers[0].phone_masked.includes('***'));

    const providerId = providers[0].id as string;

    // Review without a real call session must be rejected (403)
    const fakeReviewRes = await app.inject({
      method: 'POST',
      url: `/api/v1/providers/${providerId}/reviews`,
      payload: {
        callSessionId: '99999999-9999-4999-8999-999999999999',
        reviewToken: 'fake-token-not-real-123456',
        deviceHash: 'device_caller_0001_cantho',
        rating: 5,
        priceFairness: true,
        arrivedOnTime: true,
        comment: 'Fake review attempt',
      },
    });
    assert.equal(fakeReviewRes.statusCode, 403);

    // Reveal phone with Turnstile token returns decrypted phone + valid callSessionId/reviewToken
    const revealRes = await app.inject({
      method: 'POST',
      url: `/api/v1/providers/${providerId}/reveal-phone`,
      payload: {
        deviceHash: 'device_caller_0001_cantho',
        turnstileToken: 'dev-turnstile-verified-token',
        callerLat: 10.0342,
        callerLng: 105.7876,
      },
    });
    assert.equal(revealRes.statusCode, 200);
    const revealed = revealRes.json().data;
    assert.equal(revealed.phone, '0907100101');
    assert.ok(revealed.callSessionId);
    assert.ok(revealed.reviewToken);

    // Submit verified review succeeds (201)
    const okReviewRes = await app.inject({
      method: 'POST',
      url: `/api/v1/providers/${providerId}/reviews`,
      payload: {
        callSessionId: revealed.callSessionId,
        reviewToken: revealed.reviewToken,
        deviceHash: 'device_caller_0001_cantho',
        rating: 5,
        priceFairness: true,
        arrivedOnTime: true,
        actualPricePaid: 80000,
        comment: 'Chú Tư tới sau 10 phút, sấy bugi chạy ngon, giá đúng 80k.',
      },
    });
    assert.equal(okReviewRes.statusCode, 201);
  });

  it('authenticates IoT water ingest via HMAC-SHA256 and secures Cron TTL purge', async () => {
    const rawBody = JSON.stringify({
      stationCode: 'CT-NK-01',
      waterLevelCm: 38.5,
      rainfallMmH: 12.4,
      batteryMv: 3910,
    });
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = signIoTPayload(TEST_ENV.IOT_HMAC_SECRET_DEFAULT, ts, rawBody);

    const iotRes = await app.inject({
      method: 'POST',
      url: '/api/v1/iot/ingest',
      headers: {
        'content-type': 'application/json',
        'x-tramds-station-code': 'CT-NK-01',
        'x-tramds-api-key': 'dev-iot-key-CT-NK-01',
        'x-tramds-timestamp': ts,
        'x-tramds-signature': sig,
      },
      payload: rawBody,
    });
    assert.equal(iotRes.statusCode, 202);
    assert.equal(iotRes.json().data.computedSeverity, 3);

    const badCron = await app.inject({
      method: 'POST',
      url: '/api/v1/cron/purge-expired',
      headers: { 'x-cron-secret': 'wrong-secret' },
    });
    assert.equal(badCron.statusCode, 401);

    const okCron = await app.inject({
      method: 'POST',
      url: '/api/v1/cron/purge-expired',
      headers: { 'x-cron-secret': TEST_ENV.CRON_SECRET },
    });
    assert.equal(okCron.statusCode, 200);
  });
});
