import {
  evaluatePriceShield,
  WAVE_DISPATCH_CONFIG,
  type AcceptBidRevealResponse,
  type AcceptBidRequest,
  type DispatchBidRecord,
  type DispatchRecord,
  type ExpandWaveRequest,
  type ProviderPublicRecord,
  type SubmitBidRequest,
  type SubmitDispatchReview,
  type VoiceDispatchRequest,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type { TramdsV3Repository } from '../../domain/repository.js';
import type { GeminiVoiceSignalEngine } from '../../infrastructure/ai/gemini-voice.js';
import type { PhoneCipher } from '../../infrastructure/crypto/phone-cipher.js';
import type { TurnstileVerifier } from '../../infrastructure/security/turnstile.js';

export class ReverseDispatchService {
  constructor(
    private readonly repo: TramdsV3Repository,
    private readonly voiceAi: GeminiVoiceSignalEngine,
    private readonly cipher: PhoneCipher,
    private readonly turnstile: TurnstileVerifier,
  ) {}

  async broadcastVoiceDispatch(
    input: VoiceDispatchRequest,
    remoteIp?: string,
  ): Promise<{
    dispatch: DispatchRecord;
    waveProviders: ProviderPublicRecord[];
    recalledPreviousProvider: boolean;
  }> {
    // Invisible Turnstile anti-bot check; log failures to tramds_security_disputes
    const tsCheck = await this.turnstile.verify(input.turnstileToken ?? '', remoteIp, true);
    if (!tsCheck.success) {
      await this.repo.logSecurityDispute({
        type: 'bot_block',
        deviceHash: input.deviceHash,
        details: {
          endpoint: 'POST /api/v3/dispatches/voice',
          errorCodes: tsCheck.errorCodes ?? [],
        },
      });
      throw new AppError(
        403,
        'BOT_BLOCKED',
        'Hệ thống chống bot chưa xác thực được phiên của bạn. Vui lòng thử lại.',
      );
    }

    // 1-Shot Gemini Flash Audio/Text signal extraction
    const signal = await this.voiceAi.analyze({
      inputMode: input.inputMode,
      audioBase64: input.audioBase64,
      audioMimeType: input.audioMimeType,
      textQuery: input.textQuery,
      quickCategory: input.quickCategory,
    });

    // Local Price Shield lookup
    const shield = await this.repo.getPriceShield(input.provinceCode, signal.category);

    // Contextual Memory: if citizen asks for previous provider (or passes preferredProviderId)
    let preferredProviderId: string | null = input.preferredProviderId ?? null;
    let recalledPreviousProvider = Boolean(preferredProviderId);
    if (!preferredProviderId && signal.recallPreviousProvider) {
      preferredProviderId = await this.repo.findLastFiveStarProvider(
        input.deviceHash,
        signal.category,
      );
      recalledPreviousProvider = Boolean(preferredProviderId);
    }

    const dispatch = await this.repo.createDispatch({
      deviceHash: input.deviceHash,
      lat: input.lat,
      lng: input.lng,
      provinceCode: input.provinceCode,
      category: signal.category,
      urgency: signal.urgency,
      cleanSummary: signal.cleanSummary,
      priceShieldMin: shield.min_price_vnd,
      priceShieldMax: shield.max_price_vnd,
      preferredProviderId,
    });

    // Wave 1 (0-15s): PostGIS 2000m Top 5 on-duty verified providers ranked by DispatchScore
    const waveProviders = await this.repo.findWaveProviders({
      lat: input.lat,
      lng: input.lng,
      category: signal.category,
      radiusMeters: WAVE_DISPATCH_CONFIG.WAVE_1_RADIUS_M,
      limit: WAVE_DISPATCH_CONFIG.WAVE_1_LIMIT,
      preferredProviderId,
    });

    return {
      dispatch: {
        ...dispatch,
        wave_notified_count: waveProviders.length,
      },
      waveProviders,
      recalledPreviousProvider,
    };
  }

  async expandWaveOrFallback(
    dispatchId: string,
    input: ExpandWaveRequest,
  ): Promise<{
    dispatch: DispatchRecord;
    notifiedProviders: ProviderPublicRecord[];
    fallbackProviders: ProviderPublicRecord[];
    demandGapLogged: boolean;
  }> {
    const existing = await this.repo.getDispatchById(dispatchId);
    if (!existing) {
      throw new AppError(404, 'DISPATCH_NOT_FOUND', 'Không tìm thấy phiên phát sóng.');
    }
    if (existing.device_hash !== input.deviceHash) {
      throw new AppError(403, 'FORBIDDEN_DEVICE', 'Không đúng thiết bị tạo phiên phát sóng.');
    }
    if (existing.status !== 'broadcasting_wave_1' && existing.status !== 'broadcasting_wave_2') {
      return {
        dispatch: existing,
        notifiedProviders: [],
        fallbackProviders: [],
        demandGapLogged: false,
      };
    }

    const pendingBidsCount = existing.bids.filter((b) => b.status === 'pending').length;

    // Wave 1 -> Wave 2 (5000m) when fewer than 2 bids arrived
    if (!input.forceFallback && existing.current_wave === 1 && pendingBidsCount < WAVE_DISPATCH_CONFIG.MIN_BIDS_BEFORE_WAVE_2) {
      const updated = await this.repo.updateDispatchWave(dispatchId, 2, 'broadcasting_wave_2');
      const wave2Providers = await this.repo.findWaveProviders({
        lat: existing.lat,
        lng: existing.lng,
        category: existing.category,
        radiusMeters: WAVE_DISPATCH_CONFIG.WAVE_2_RADIUS_M,
        limit: WAVE_DISPATCH_CONFIG.WAVE_2_LIMIT,
        excludeIds: existing.bids.map((b) => b.provider_id),
      });
      return {
        dispatch: {
          ...(updated ?? existing),
          wave_notified_count: wave2Providers.length,
        },
        notifiedProviders: wave2Providers,
        fallbackProviders: [],
        demandGapLogged: false,
      };
    }

    // After 30s with 0 bids -> Safe Fallback (Top 3 verified nearby + auto log tramds_demand_gaps)
    if (input.forceFallback && pendingBidsCount === 0) {
      const updated = await this.repo.updateDispatchWave(dispatchId, 3, 'fallback');
      const fallbackProviders = await this.repo.findFallbackProviders({
        lat: existing.lat,
        lng: existing.lng,
        category: existing.category,
        limit: WAVE_DISPATCH_CONFIG.FALLBACK_PROVIDER_LIMIT,
      });
      await this.repo.logDemandGap({
        dispatchId: existing.id,
        lat: existing.lat,
        lng: existing.lng,
        provinceCode: existing.province_code,
        category: existing.category,
        rawNeed: existing.clean_summary,
      });

      return {
        dispatch: {
          ...(updated ?? existing),
          fallback_providers: fallbackProviders,
        },
        notifiedProviders: [],
        fallbackProviders,
        demandGapLogged: true,
      };
    }

    return {
      dispatch: existing,
      notifiedProviders: [],
      fallbackProviders: [],
      demandGapLogged: false,
    };
  }

  async submitProviderBid(
    dispatchId: string,
    input: SubmitBidRequest,
  ): Promise<DispatchBidRecord> {
    const dispatch = await this.repo.getDispatchById(dispatchId);
    if (!dispatch) {
      throw new AppError(404, 'DISPATCH_NOT_FOUND', 'Không tìm thấy phiên phát sóng.');
    }
    const shieldEval = evaluatePriceShield(
      input.quotedPriceVnd,
      dispatch.price_shield_min,
      dispatch.price_shield_max,
    );

    return this.repo.createBid({
      dispatchId,
      providerId: input.providerId,
      quotedPriceVnd: input.quotedPriceVnd,
      etaMinutes: input.etaMinutes,
      note: input.note,
      isWithinShield: shieldEval.isWithinShield,
    });
  }

  async acceptBidAndReveal(
    dispatchId: string,
    input: AcceptBidRequest,
    remoteIp?: string,
  ): Promise<AcceptBidRevealResponse> {
    const tsCheck = await this.turnstile.verify(input.turnstileToken ?? '', remoteIp, true);
    if (!tsCheck.success) {
      await this.repo.logSecurityDispute({
        type: 'bot_block',
        dispatchId,
        deviceHash: input.deviceHash,
        details: { endpoint: 'POST /api/v3/dispatches/:id/accept' },
      });
      throw new AppError(403, 'BOT_BLOCKED', 'Xác thực chống bot thất bại.');
    }

    const lock = await this.repo.acceptBidAtomic({
      dispatchId,
      bidId: input.bidId,
      deviceHash: input.deviceHash,
    });

    if (!lock.ok || !lock.matchedProviderId) {
      if (lock.errorCode === 'DISPATCH_NOT_FOUND') {
        throw new AppError(404, 'DISPATCH_NOT_FOUND', 'Không tìm thấy phiên phát sóng.');
      }
      if (lock.errorCode === 'FORBIDDEN_DEVICE') {
        throw new AppError(403, 'FORBIDDEN_DEVICE', 'Thiết bị không có quyền chốt phiên này.');
      }
      if (lock.errorCode === 'ALREADY_LOCKED') {
        throw new AppError(409, 'ALREADY_LOCKED', 'Phiên phát sóng này đã chốt thợ rồi.');
      }
      throw new AppError(409, lock.errorCode ?? 'BID_LOCK_FAILED', 'Báo giá không còn khả dụng.');
    }

    const secretProvider = await this.repo.getProviderWithSecret(lock.matchedProviderId);
    if (!secretProvider) {
      throw new AppError(404, 'PROVIDER_NOT_FOUND', 'Không tìm thấy thông tin liên hệ của Trạm.');
    }

    const plainPhone = this.cipher.decrypt(secretProvider.phone_encrypted);
    const digitsOnly = plainPhone.replace(/[^0-9]/g, '');

    return {
      dispatchId,
      bidId: input.bidId,
      status: 'matched',
      provider: {
        id: secretProvider.id,
        displayName: secretProvider.display_name,
        providerType: secretProvider.provider_type,
        trustScore: secretProvider.trust_score,
        lat: secretProvider.lat,
        lng: secretProvider.lng,
        addressText: secretProvider.address_text,
        phoneMasked: secretProvider.phone_masked,
        revealedPhone: plainPhone,
        telUri: `tel:${digitsOnly}`,
        zaloUri: `https://zalo.me/${digitsOnly}`,
      },
      quotedPriceVnd: lock.quotedPriceVnd ?? 0,
      etaMinutes: lock.etaMinutes ?? 10,
      isWithinShield: lock.isWithinShield,
    };
  }

  async submitVerifiedReview(
    dispatchId: string,
    input: SubmitDispatchReview,
  ): Promise<{
    newTrustScore: number;
    newAcceptanceRate: number;
    newMedianEta: number;
    disputeOpened: boolean;
  }> {
    const dispatch = await this.repo.getDispatchById(dispatchId);
    if (!dispatch) {
      throw new AppError(404, 'DISPATCH_NOT_FOUND', 'Không tìm thấy phiên phát sóng.');
    }
    if (dispatch.device_hash !== input.deviceHash) {
      throw new AppError(403, 'FORBIDDEN_DEVICE', 'Chỉ thiết bị đã chốt kèo mới được đánh giá.');
    }
    if (!dispatch.matched_provider_id) {
      throw new AppError(409, 'NOT_MATCHED', 'Phiên phát sóng chưa chốt Trạm nào.');
    }

    const metrics = await this.repo.createReviewAndRecalculate({
      dispatchId,
      providerId: dispatch.matched_provider_id,
      deviceHash: input.deviceHash,
      rating: input.rating,
      isPriceHonest: input.isPriceHonest,
      quickTags: input.quickTags,
    });

    let disputeOpened = false;
    if (!input.isPriceHonest) {
      await this.repo.logSecurityDispute({
        type: 'price_dispute',
        dispatchId,
        providerId: dispatch.matched_provider_id,
        deviceHash: input.deviceHash,
        details: {
          rating: input.rating,
          quickTags: input.quickTags,
          note: input.disputeNote || 'Người dân phản ánh thu sai giá đã báo trên hệ thống',
        },
      });
      disputeOpened = true;
    }

    return { ...metrics, disputeOpened };
  }
}
