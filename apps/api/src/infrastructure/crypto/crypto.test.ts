import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { maskVietnamesePhone, PhoneCipher } from './phone-cipher.js';
import { signWebhookPayload, verifyWebhookSignature } from './hmac.js';

const DEV_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('V3.0 Zero-Trust AES-256-GCM Phone Cipher & HMAC', () => {
  it('encrypts, decrypts, masks, and validates V3.0 seed ciphertext from tramds_can_tho_seed.sql', () => {
    const cipher = new PhoneCipher(DEV_KEY);
    const enc = cipher.encrypt('0907101101');
    assert.ok(enc.startsWith('v1:'));
    assert.equal(cipher.decrypt(enc), '0907101101');
    assert.equal(maskVietnamesePhone('0907101101'), '0907 *** 101');

    // Verify seed row #1 ciphertext decrypts cleanly
    const seedCipher =
      'v1:a1b2c3d4e5f60708090a0b10:1c91f0730668a3da18cbc51adc3de4be:df2fe42b8e79ee9569e4';
    assert.equal(cipher.decrypt(seedCipher), '0907101101');
  });

  it('rejects tampered AES-256-GCM ciphertext', () => {
    const cipher = new PhoneCipher(DEV_KEY);
    const enc = cipher.encrypt('0907999888');
    const tampered = `${enc.slice(0, -2)}00`;
    assert.throws(() => cipher.decrypt(tampered));
  });

  it('verifies HMAC-SHA256 webhook signature and blocks replay attacks', () => {
    const secret = 'test-webhook-secret-123456';
    const ts = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ providerId: 'p1', isOnDuty: true });
    const sig = signWebhookPayload(secret, ts, body);

    assert.equal(
      verifyWebhookSignature({ secret, timestampHeader: ts, signatureHeader: sig, rawBody: body })
        .valid,
      true,
    );
    assert.equal(
      verifyWebhookSignature({
        secret,
        timestampHeader: String(Number(ts) - 999),
        signatureHeader: sig,
        rawBody: body,
      }).valid,
      false,
    );
  });
});
