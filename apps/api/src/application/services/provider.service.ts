import type {
  CreateReviewInput,
  NearbyProvidersQuery,
  ProviderPublicRecord,
  ProviderReviewRecord,
  RevealPhoneInput,
  RevealPhoneResponse,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type { TramdsRepository } from '../../domain/repository.js';
import {
  generateSecureToken,
  PhoneCipher,
  sha256Hex,
  timingSafeEqualHex,
} from '../../infrastructure/crypto/phone-cipher.js';
import type { TurnstileVerifier } from '../../infrastructure/security/turnstile.js';

const REVIEW_WINDOW_HOURS = 72;

export class ProviderService {
  constructor(
    private readonly repo: TramdsRepository,
    private readonly phoneCipher: PhoneCipher,
    private readonly turnstile: TurnstileVerifier,
  ) {}

  async listNearby(query: NearbyProvidersQuery): Promise<ProviderPublicRecord[]> {
    return this.repo.getNearbyProviders(query);
  }

  async listReviews(providerId: string): Promise<ProviderReviewRecord[]> {
    return this.repo.getProviderReviews(providerId, 20);
  }

  async revealPhone(
    providerId: string,
    input: RevealPhoneInput,
    remoteIp: string,
  ): Promise<RevealPhoneResponse> {
    const captcha = await this.turnstile.verify(input.turnstileToken, remoteIp);
    if (!captcha.success) {
      throw new AppError(
        403,
        'BOT_VERIFICATION_FAILED',
        'Xác thực chống bot không thành công. Vui lòng thử lại.',
      );
    }

    const provider = await this.repo.getProviderSensitiveById(providerId);
    if (!provider || provider.status !== 'active') {
      throw new AppError(404, 'PROVIDER_NOT_FOUND', 'Không tìm thấy đối tác thợ đang hoạt động.');
    }

    let plainPhone: string;
    try {
      plainPhone = this.phoneCipher.decrypt(provider.phone_encrypted);
    } catch {
      throw new AppError(
        500,
        'PHONE_DECRYPT_ERROR',
        'Không thể giải mã số liên hệ của đối tác. Vui lòng báo quản trị viên.',
      );
    }

    const reviewToken = generateSecureToken(24);
    const reviewTokenHash = sha256Hex(reviewToken);
    const expiresAt = new Date(Date.now() + REVIEW_WINDOW_HOURS * 3_600_000).toISOString();

    const session = await this.repo.createCallSession({
      providerId: provider.id,
      deviceHash: input.deviceHash,
      ipHash: sha256Hex(remoteIp || 'unknown'),
      callerLat: input.callerLat,
      callerLng: input.callerLng,
      turnstileVerified: true,
      reviewTokenHash,
      expiresAt,
    });

    const sanitizedDigits = plainPhone.replace(/[^0-9+]/g, '');
    return {
      providerId: provider.id,
      displayName: provider.display_name,
      phone: plainPhone,
      telUri: `tel:${sanitizedDigits}`,
      zaloUri: provider.zalo_enabled ? `https://zalo.me/${sanitizedDigits}` : null,
      callSessionId: session.id,
      reviewToken,
      reviewExpiresAt: expiresAt,
    };
  }

  async submitVerifiedReview(
    providerId: string,
    input: CreateReviewInput,
  ): Promise<ProviderReviewRecord> {
    const session = await this.repo.getCallSessionById(input.callSessionId);
    if (!session) {
      throw new AppError(
        403,
        'CALL_SESSION_REQUIRED',
        'Chỉ người đã thực hiện mở số gọi thợ hợp lệ mới có thể gửi đánh giá.',
      );
    }

    if (session.provider_id !== providerId) {
      throw new AppError(403, 'CALL_SESSION_MISMATCH', 'Phiên gọi không khớp với đối tác thợ này.');
    }

    if (session.review_submitted) {
      throw new AppError(409, 'REVIEW_ALREADY_SUBMITTED', 'Bạn đã gửi đánh giá cho cuộc gọi này rồi.');
    }

    if (new Date(session.expires_at).getTime() < Date.now()) {
      throw new AppError(403, 'CALL_SESSION_EXPIRED', 'Thời hạn gửi đánh giá sau cuộc gọi (72 giờ) đã hết.');
    }

    const providedHash = sha256Hex(input.reviewToken);
    if (!timingSafeEqualHex(providedHash, session.review_token_hash)) {
      throw new AppError(403, 'INVALID_REVIEW_TOKEN', 'Mã xác thực đánh giá không hợp lệ.');
    }

    return this.repo.createVerifiedReview(providerId, input);
  }
}
