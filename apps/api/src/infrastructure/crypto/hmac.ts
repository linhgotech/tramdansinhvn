import crypto from 'node:crypto';
import { timingSafeEqualStr } from './phone-cipher.js';

const MAX_SKEW_SECONDS = 300; // ±5 min anti-replay

export function signWebhookPayload(
  secret: string,
  timestampSeconds: string,
  rawBody: string,
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestampSeconds}.${rawBody}`, 'utf8')
    .digest('hex');
}

export function verifyWebhookSignature(params: {
  secret: string;
  timestampHeader: string | undefined;
  signatureHeader: string | undefined;
  rawBody: string;
  nowMs?: number;
}): { valid: boolean; reason?: string } {
  if (!params.timestampHeader || !params.signatureHeader) {
    return { valid: false, reason: 'Thiếu chữ ký HMAC hoặc timestamp' };
  }
  const ts = Number.parseInt(params.timestampHeader, 10);
  if (!Number.isFinite(ts)) {
    return { valid: false, reason: 'Timestamp không hợp lệ' };
  }
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  if (Math.abs(nowSec - ts) > MAX_SKEW_SECONDS) {
    return { valid: false, reason: 'Webhook quá hạn chống phát lại (> 5 phút)' };
  }
  const expected = signWebhookPayload(params.secret, params.timestampHeader, params.rawBody);
  const provided = params.signatureHeader.replace(/^sha256=/i, '').trim().toLowerCase();
  if (!timingSafeEqualStr(expected, provided)) {
    return { valid: false, reason: 'Chữ ký HMAC-SHA256 không khớp' };
  }
  return { valid: true };
}
