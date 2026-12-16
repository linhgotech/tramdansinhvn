import crypto from 'node:crypto';
import { timingSafeEqualHex } from './phone-cipher.js';

const MAX_CLOCK_SKEW_SECONDS = 300; // ±5 minutes anti-replay window

export function signIoTPayload(
  secret: string,
  timestampSeconds: string,
  rawBody: string,
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestampSeconds}.${rawBody}`, 'utf8')
    .digest('hex');
}

export function verifyIoTHmacSignature(params: {
  secret: string;
  timestampHeader: string | undefined;
  signatureHeader: string | undefined;
  rawBody: string;
  nowMs?: number;
}): { valid: boolean; reason?: string } {
  const { secret, timestampHeader, signatureHeader, rawBody } = params;
  if (!timestampHeader || !signatureHeader) {
    return { valid: false, reason: 'Thiếu header chữ ký HMAC hoặc timestamp' };
  }

  const tsSec = Number.parseInt(timestampHeader, 10);
  if (!Number.isFinite(tsSec)) {
    return { valid: false, reason: 'Timestamp không hợp lệ' };
  }

  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  if (Math.abs(nowSec - tsSec) > MAX_CLOCK_SKEW_SECONDS) {
    return { valid: false, reason: 'Bản tin IoT quá hạn anti-replay (> 5 phút)' };
  }

  const expected = signIoTPayload(secret, timestampHeader, rawBody);
  const normalizedSig = signatureHeader.replace(/^sha256=/i, '').trim().toLowerCase();

  if (!timingSafeEqualHex(expected, normalizedSig)) {
    return { valid: false, reason: 'Chữ ký HMAC-SHA256 không khớp' };
  }

  return { valid: true };
}
