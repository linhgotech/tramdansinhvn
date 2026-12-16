import {
  CAN_THO_CENTER,
  type AdminParseImportInput,
  type AdminProfileRecord,
  type AdminPromoteCandidateInput,
  type AdminUpdateCandidateInput,
  type AdminUpdateStationAnchorInput,
  type DemandGapHotspotRecord,
  type RootAdminUpsertProfileInput,
  type SourceCandidateRecord,
  type StationCategoryId,
  type StationPublicRecord,
} from '@tram-dan-sinh/shared';
import type { SystemTelemetryStats, TramdsV2Repository } from '../../domain/repository.js';
import type { GeminiVoiceResolver } from '../../infrastructure/ai/gemini-voice.js';
import { maskVietnamesePhone, PhoneCipher } from '../../infrastructure/crypto/phone-cipher.js';

export class AdminPortalService {
  constructor(
    private readonly repo: TramdsV2Repository,
    private readonly gemini: GeminiVoiceResolver,
    private readonly phoneCipher: PhoneCipher,
  ) {}

  async listCandidates(status?: string, provinceSlug?: string): Promise<SourceCandidateRecord[]> {
    return this.repo.listSourceCandidates({ status, provinceSlug });
  }

  async parseAndImportSource(input: AdminParseImportInput): Promise<SourceCandidateRecord> {
    const parsed = await this.gemini.parseQuickImport({
      rawText: input.rawText,
      hintCategory: input.hintCategory,
    });

    const phoneEncrypted = parsed.extractedPhone
      ? this.phoneCipher.encrypt(parsed.extractedPhone)
      : null;
    const phoneMasked = parsed.extractedPhone
      ? maskVietnamesePhone(parsed.extractedPhone)
      : 'Chưa xác minh';

    return this.repo.createSourceCandidate({
      displayName: parsed.displayName,
      category: parsed.category,
      provinceSlug: input.provinceSlug,
      addressText: parsed.addressText,
      lat: CAN_THO_CENTER.lat,
      lng: CAN_THO_CENTER.lng,
      phoneEncrypted,
      phoneMasked,
      sourceType: 'admin_quick_import',
      sourceUrl: input.sourceUrl || null,
      rawExcerpt: input.rawText.slice(0, 600),
      feedbackPositiveCount: parsed.feedbackPositiveCount,
      feedbackNegativeCount: parsed.feedbackNegativeCount,
      aiFeedbackSummary: parsed.aiFeedbackSummary,
    });
  }

  async updateCandidate(
    candidateId: string,
    input: AdminUpdateCandidateInput,
  ): Promise<SourceCandidateRecord> {
    return this.repo.updateSourceCandidate(candidateId, input);
  }

  async promoteCandidate(
    candidateId: string,
    input: AdminPromoteCandidateInput,
  ): Promise<StationPublicRecord> {
    const plain = input.plainPhone ?? '0907000999';
    return this.repo.promoteCandidateToStation(candidateId, {
      ...input,
      phoneEncrypted: this.phoneCipher.encrypt(plain),
      phoneMasked: maskVietnamesePhone(plain),
    });
  }

  async listStations(provinceSlug?: string): Promise<StationPublicRecord[]> {
    return this.repo.listAllStationsForAdmin(provinceSlug);
  }

  async updateStationAnchor(
    stationId: string,
    input: AdminUpdateStationAnchorInput,
  ): Promise<StationPublicRecord> {
    return this.repo.updateStationAnchor(stationId, input);
  }

  async getDemandGapHotspots(provinceSlug?: string, days = 30): Promise<DemandGapHotspotRecord[]> {
    return this.repo.getDemandGapHotspots(provinceSlug, days);
  }

  async createDemandGapTask(params: {
    category: StationCategoryId;
    provinceSlug: string;
    wardName: string;
    lat: number;
    lng: number;
    note: string;
  }): Promise<SourceCandidateRecord> {
    return this.repo.createSourceCandidate({
      displayName: `Nhiệm vụ tìm nguồn (${params.wardName})`,
      category: params.category,
      provinceSlug: params.provinceSlug,
      addressText: params.wardName,
      lat: params.lat,
      lng: params.lng,
      phoneEncrypted: null,
      phoneMasked: 'Chưa có',
      sourceType: 'demand_gap_task',
      sourceUrl: null,
      rawExcerpt: params.note,
      feedbackPositiveCount: 0,
      feedbackNegativeCount: 0,
      aiFeedbackSummary: `Tạo từ Demand Gap Radar tại ${params.wardName}.`,
      adminNotes: params.note,
    });
  }

  async listAdminProfiles(): Promise<AdminProfileRecord[]> {
    return this.repo.listAdminProfiles();
  }

  async upsertAdminProfile(input: RootAdminUpsertProfileInput): Promise<AdminProfileRecord> {
    return this.repo.upsertAdminProfile(input);
  }

  async getTelemetry(): Promise<SystemTelemetryStats> {
    return this.repo.getSystemTelemetry();
  }
}
