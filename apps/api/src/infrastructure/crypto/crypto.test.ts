import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { maskVietnamesePhone, PhoneCipher } from './phone-cipher.js';
import { signIoTPayload, verifyIoTHmacSignature } from './hmac.js';

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Zero-Trust Phone AES-256-GCM Cipher', () => {
  it('encrypts and decrypts Vietnamese phone numbers without exposing plaintext', () => {
    const cipher = new PhoneCipher(TEST_KEY);
    const encrypted = cipher.encrypt('0907100101');
    assert.ok(encrypted.startsWith('v1:'));
    assert.equal(encrypted.includes('0907100101'), false);
    assert.equal(cipher.decrypt(encrypted), '0907100101');
  });

  it('decrypts seed ciphertext from can_tho_seed.sql cleanly', () => {
    const cipher = new PhoneCipher(TEST_KEY);
    const seedCipher =
      'v1:9fc707d547680c39afb2130e:9976b69015853b280191331d66cdd6b4:1efff3a9a8878c2fe6e6';
    assert.equal(cipher.decrypt(seedCipher), '0907100101');
  });

  it('rejects tampered ciphertext via GCM auth tag', () => {
    const cipher = new PhoneCipher(TEST_KEY);
    const encrypted = cipher.encrypt('0907100101');
    const tampered = encrypted.slice(0, -2) + (encrypted.endsWith('aa') ? 'bb' : 'aa');
    assert.throws(() => cipher.decrypt(tampered));
  });

  it('masks Vietnamese phone numbers properly', () => {
    assert.equal(maskVietnamesePhone('0907100101'), '0907 *** 101');
  });
});

describe('IoT HMAC-SHA256 Ingest Verification', () => {
  it('accepts valid timestamped HMAC signature and rejects tampered payload or stale timestamp', () => {
    const secret = 'super-secret-iot-hmac-key-can-tho';
    const rawBody = JSON.stringify({ stationCode: 'CT-NK-01', waterLevelCm: 28.5 });
    const nowMs = 1_760_000_000_000;
    const ts = String(Math.floor(nowMs / 1000));
    const sig = signIoTPayload(secret, ts, rawBody);

    const ok = verifyIoTHmacSignature({
      secret,
      timestampHeader: ts,
      signatureHeader: sig,
      rawBody,
      nowMs,
    });
    assert.equal(ok.valid, true);

    const tampered = verifyIoTHmacSignature({
      secret,
      timestampHeader: ts,
      signatureHeader: sig,
      rawBody: rawBody.replace('28.5', '99.9'),
      nowMs,
    });
    assert.equal(tampered.valid, false);

    const stale = verifyIoTHmacSignature({
      secret,
      timestampHeader: String(Math.floor(nowMs / 1000) - 600),
      signatureHeader: sig,
      rawBody,
      nowMs,
    });
    assert.equal(stale.valid, false);
  });
});
