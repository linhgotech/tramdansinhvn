import type {
  CreateStationClaimInput,
  CreateStationReviewInput,
  MatchStationsQuery,
  RevealPhoneInput,
  RevealPhoneResponse,
  StationPublicRecord,
  StationReviewRecord,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type { TramdsV2Repository } from '../../domain/repository.js';
import {
  generateSecureToken,
  maskVietnamesePhone,
  PhoneCipher,
  sha256Hex,
  timingSafeEqualStr,
} from '../../infrastructure/crypto/phone-cipher.js';
import type { TurnstileVerifier } from '../../infrastructure/security/turnstile.js';

const REVIEW_WINDOW_HOURS = 72;

export class StationService {
  constructor(
    private readonly repo: TramdsV2Repository,
    private readonly phoneCipher: PhoneCipher,
    private readonly turnstile: TurnstileVerifier,
  ) {}

  async matchNearby(query: MatchStationsQuery): Promise<StationPublicRecord[]> {
    return this.repo.matchNearbyStations(query);
  }

  async revealPhone(
    stationId: string,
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

    const station = await this.repo.getStationSensitiveById(stationId);
    if (!station || station.status === 'suspended') {
      throw new AppError(404, 'STATION_NOT_FOUND', 'Không tìm thấy Trạm đang hoạt động.');
    }

    let plainPhone: string;
    try {
      plainPhone = this.phoneCipher.decrypt(station.phone_encrypted);
    } catch {
      throw new AppError(
        500,
        'PHONE_DECRYPT_ERROR',
        'Không thể giải mã số liên hệ của Trạm. Vui lòng báo Quản trị viên.',
      );
    }

    const reviewToken = generateSecureToken(24);
    const reviewTokenHash = sha256Hex(reviewToken);
    const expiresAt = new Date(Date.now() + REVIEW_WINDOW_HOURS * 3_600_000).toISOString();

    const session = await this.repo.createCallSession({
      stationId: station.id,
      deviceHash: input.deviceHash,
      ipHash: sha256Hex(remoteIp || 'unknown'),
      callerLat: input.callerLat,
      callerLng: input.callerLng,
      turnstileVerified: true,
      reviewTokenHash,
      expiresAt,
    });

    const digits = plainPhone.replace(/[^0-9+]/g, '');
    return {
      stationId: station.id,
      displayName: station.display_name,
      phone: plainPhone,
      telUri: `tel:${digits}`,
      zaloUri: `https://zalo.me/${digits}`,
      callSessionId: session.id,
      reviewToken,
      reviewExpiresAt: expiresAt,
    };
  }

  async submitVerifiedReview(
    stationId: string,
    input: CreateStationReviewInput,
  ): Promise<{
    review: StationReviewRecord;
    newTrustScore: number;
    newMonitoringTier: 'hot' | 'stable' | 'cold';
  }> {
    const session = await this.repo.getCallSessionById(input.callSessionId);
    if (!session) {
      throw new AppError(
        403,
        'CALL_SESSION_REQUIRED',
        'Chỉ người đã mở số gọi Trạm hợp lệ mới có thể gửi đánh giá.',
      );
    }
    if (session.station_id !== stationId) {
      throw new AppError(403, 'CALL_SESSION_MISMATCH', 'Phiên gọi không khớp với Trạm này.');
    }
    if (session.review_submitted) {
      throw new AppError(409, 'REVIEW_ALREADY_SUBMITTED', 'Bạn đã đánh giá cuộc gọi này rồi.');
    }
    if (new Date(session.expires_at).getTime() < Date.now()) {
      throw new AppError(403, 'CALL_SESSION_EXPIRED', 'Thời hạn gửi đánh giá (72 giờ) đã hết.');
    }

    const providedHash = sha256Hex(input.reviewToken);
    if (!timingSafeEqualStr(providedHash, session.review_token_hash)) {
      throw new AppError(403, 'INVALID_REVIEW_TOKEN', 'Mã xác thực đánh giá không hợp lệ.');
    }

    return this.repo.createVerifiedReview(stationId, input);
  }

  async submitStationClaim(
    stationId: string,
    input: CreateStationClaimInput,
  ): Promise<{ id: string; message: string }> {
    const station = await this.repo.getStationSensitiveById(stationId);
    if (!station) {
      throw new AppError(404, 'STATION_NOT_FOUND', 'Không tìm thấy cơ sở cần xác nhận chủ sở hữu.');
    }

    const created = await this.repo.createStationClaim({
      stationId,
      claimantName: input.claimantName,
      claimantPhoneEncrypted: this.phoneCipher.encrypt(input.claimantPhone),
      claimantPhoneMasked: maskVietnamesePhone(input.claimantPhone),
      proofNote: input.proofNote,
      deviceHash: input.deviceHash,
    });

    return {
      id: created.id,
      message:
        'Đã tiếp nhận yêu cầu Claim Station! Admin Địa bàn sẽ gọi xác minh và nâng cấp lên Trạm Neo Tầng 1 trong 24 giờ.',
    };
  }

  async toggleOnDuty(
    stationId: string,
    isOnDuty: boolean,
  ): Promise<{ stationId: string; isOnDuty: boolean; updatedAt: string }> {
    return this.repo.toggleStationOnDuty(stationId, isOnDuty);
  }
}
