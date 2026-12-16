import {
  CATEGORY_BY_ID,
  evaluateProgressiveSlotFilling,
  VOICE_AUDIO_LIMITS,
  type StationCategoryId,
  type UrgencyLevel,
  type VoiceResolveInput,
  type VoiceResolveResponse,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type { TramdsV2Repository } from '../../domain/repository.js';
import type { GeminiVoiceResolver } from '../../infrastructure/ai/gemini-voice.js';
import type { TurnstileVerifier } from '../../infrastructure/security/turnstile.js';

export class VoiceMatchingService {
  constructor(
    private readonly repo: TramdsV2Repository,
    private readonly gemini: GeminiVoiceResolver,
    private readonly turnstile: TurnstileVerifier,
  ) {}

  async resolveVoiceRequest(
    input: VoiceResolveInput,
    remoteIp: string,
  ): Promise<VoiceResolveResponse> {
    // Layer-1 Anti-Bot: Verify Turnstile when token provided or in production voice requests
    if (input.turnstileToken || input.inputMode === 'voice_opus') {
      const captcha = await this.turnstile.verify(input.turnstileToken, remoteIp, true);
      if (!captcha.success) {
        throw new AppError(
          403,
          'BOT_VERIFICATION_FAILED',
          'Không thể xác thực trình duyệt chống bot. Vui lòng thử lại.',
        );
      }
    }

    // Strict Render 512MB RAM protection: reject audio payloads > 500KB decoded
    if (input.audioBase64) {
      const approxBytes = Math.ceil((input.audioBase64.length * 3) / 4);
      if (approxBytes > VOICE_AUDIO_LIMITS.MAX_AUDIO_BYTES) {
        throw new AppError(
          413,
          'AUDIO_TOO_LARGE',
          'Đoạn ghi âm vượt quá giới hạn 500KB. Vui lòng nói ngắn gọn 5–8 giây.',
        );
      }
    }

    let aiEngine: 'gemini_flash' | 'regional_nlp_fallback' | 'quick_chip' = 'quick_chip';
    let category: StationCategoryId;
    let urgency: UrgencyLevel = 'normal';
    let transcript = '';
    let summaryNeed = '';
    let mergedSlots: Record<string, string> = { ...input.confirmedSlots };

    // Fast path: 6 quick chips skip LLM completely to save Gemini Flash Free quota!
    if (input.inputMode === 'quick_chip' && input.quickCategory) {
      category = input.quickCategory;
      const meta = CATEGORY_BY_ID[category];
      transcript = input.textQuery || meta.label;
      summaryNeed = meta.label;
      urgency = meta.requiresDispatchSlotCheck ? 'urgent' : 'normal';
    } else {
      const extracted = await this.gemini.extractIntent({
        audioBase64: input.audioBase64,
        audioMimeType: input.audioMimeType,
        textQuery: input.textQuery,
      });
      aiEngine = extracted.engine;
      category = input.quickCategory ?? extracted.result.category;
      urgency = extracted.result.urgency;
      transcript = extracted.result.transcript;
      summaryNeed = extracted.result.summaryNeed;
      mergedSlots = { ...extracted.result.extractedSlots, ...input.confirmedSlots };
    }

    // Layer-2 Anti-Bot + UX Progressive Slot-Filling check
    const slotEval = evaluateProgressiveSlotFilling({
      category,
      slots: mergedSlots,
      skipClarification: input.skipClarification,
    });

    if (slotEval.needsClarification) {
      await this.repo.logVoiceRequest({
        inputMode: input.inputMode,
        intentCategory: category,
        urgency,
        extractedSlots: mergedSlots,
        needsClarification: true,
        matchedCount: 0,
        tier1MatchedCount: 0,
        lat: input.lat,
        lng: input.lng,
        deviceHash: input.deviceHash,
      });

      return {
        status: 'needs_clarification',
        aiEngine,
        transcript,
        category,
        urgency,
        summaryNeed,
        extractedSlots: mergedSlots,
        clarificationQuestions: slotEval.questions,
        stations: [],
        tier1Count: 0,
        tier2Count: 0,
        unmetDemandLogged: false,
      };
    }

    // Smart PostGIS Matching (Tier 1 + On-Duty/Late-Night -> Trust Score -> Distance)
    const stations = await this.repo.matchNearbyStations({
      lat: input.lat,
      lng: input.lng,
      category,
      urgency,
      maxRadiusMeters: input.maxRadiusMeters,
      limit: 12,
    });

    const tier1Count = stations.filter((s) => s.tier === 'verified_anchor').length;
    const tier2Count = stations.length - tier1Count;

    let unmetDemandLogged = false;
    if (tier1Count === 0) {
      await this.repo.logUnmetDemand({
        category,
        rawNeed: summaryNeed || transcript,
        lat: input.lat,
        lng: input.lng,
        urgency,
        deviceHash: input.deviceHash,
      });
      unmetDemandLogged = true;
    }

    await this.repo.logVoiceRequest({
      inputMode: input.inputMode,
      intentCategory: category,
      urgency,
      extractedSlots: mergedSlots,
      needsClarification: false,
      matchedCount: stations.length,
      tier1MatchedCount: tier1Count,
      lat: input.lat,
      lng: input.lng,
      deviceHash: input.deviceHash,
    });

    return {
      status: 'matched',
      aiEngine,
      transcript,
      category,
      urgency,
      summaryNeed,
      extractedSlots: mergedSlots,
      clarificationQuestions: [],
      stations,
      tier1Count,
      tier2Count,
      unmetDemandLogged,
    };
  }
}
