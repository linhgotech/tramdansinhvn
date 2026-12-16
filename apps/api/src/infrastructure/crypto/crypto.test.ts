import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { maskVietnamesePhone, PhoneCipher } from './phone-cipher.js';
import { signWebhookPayload, verifyWebhookSignature } from './hmac.js';

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('V2.0 Zero-Trust AES-256-GCM Phone Cipher', () => {
  it('encrypts, decrypts, masks, and validates seed ciphertext from can_tho_seed.sql', () => {
    const cipher = new PhoneCipher(TEST_KEY);
    const enc = cipher.encrypt('0907100101');
    assert.ok(enc.startsWith('v1:'));
    assert.equal(cipher.decrypt(enc), '0907100101');
    assert.equal(
      cipher.decrypt(
        'v1:219a02fc896ce72a76e86c91:6b1613c7460638d644e405c20205fccf:7393ce53c8e83f4a5e95',
      ),
      '0907100101',
    );
    assert.equal(maskVietnamesePhone('0907100101'), '0907 *** 101');
  });

  it('rejects tampered ciphertext via GCM authentication tag', () => {
    const cipher = new PhoneCipher(TEST_KEY);
    const enc = cipher.encrypt('0907100101');
    const tampered = enc.slice(0, -2) + (enc.endsWith('aa') ? 'bb' : 'aa');
    assert.throws(() => cipher.decrypt(tampered));
  });
});

describe('V2.0 Partner On-Duty HMAC Webhook Verification', () => {
  it('verifies valid signature and rejects tampered body or replay timestamp', () => {
    const secret = 'partner-webhook-secret-can-tho-v2';
    const raw = JSON.stringify({ stationId: '40000000-0000-4000-8000-000000000001', isOnDuty: true });
    const nowMs = 1_760_000_000_000;
    const ts = String(Math.floor(nowMs / 1000));
    const sig = signWebhookPayload(secret, ts, raw);

    assert.equal(
      verifyWebhookSignature({ secret, timestampHeader: ts, signatureHeader: sig, rawBody: raw, nowMs })
        .valid,
      true,
    );
    assert.equal(
      verifyWebhookSignature({
        secret,
        timestampHeader: ts,
        signatureHeader: sig,
        rawBody: raw.replace('true', 'false'),
        nowMs,
      }).valid,
      false,
    );
    assert.equal(
      verifyWebhookSignature({
        secret,
        timestampHeader: String(Math.floor(nowMs / 1000) - 900),
        signatureHeader: sig,
        rawBody: raw,
        nowMs,
      }).valid,
      false,
    );
  });
});
