import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  TRAMDS_RPCS,
  TRAMDS_TABLES,
  type AdminProfileRecord,
  type AdminPromoteCandidateInput,
  type AdminUpdateCandidateInput,
  type AdminUpdateStationAnchorInput,
  type CreateStationReviewInput,
  type DemandGapHotspotRecord,
  type MatchStationsQuery,
  type RootAdminUpsertProfileInput,
  type SourceCandidateRecord,
  type StationCategoryId,
  type StationPublicRecord,
  type StationReviewRecord,
  type UrgencyLevel,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type {
  CallSessionRecord,
  ReputationSweepResult,
  StationSensitiveRecord,
  SystemTelemetryStats,
  TramdsV2Repository,
} from '../../domain/repository.js';

function slugifyVi(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110);
}

export class SupabaseTramdsV2Repository implements TramdsV2Repository {
  private readonly client: SupabaseClient;

  constructor(supabaseUrl: string, serviceRoleKey: string) {
    this.client = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private async getProvinceIdBySlug(slug: string): Promise<string> {
    const { data } = await this.client
      .from(TRAMDS_TABLES.PROVINCES)
      .select('id')
      .eq('slug', slug)
      .maybeSingle();
    if (data?.id) return String(data.id);

    const { data: fallback } = await this.client
      .from(TRAMDS_TABLES.PROVINCES)
      .select('id')
      .eq('slug', 'can-tho')
      .single();
    if (!fallback?.id) throw new AppError(500, 'PROVINCE_MISSING', 'Chưa nạp dữ liệu tỉnh/thành.');
    return String(fallback.id);
  }

  async pingHealth(): Promise<{ ok: boolean; latencyMs: number; mode: 'supabase' }> {
    const start = Date.now();
    const { error } = await this.client.from(TRAMDS_TABLES.PROVINCES).select('id').limit(1);
    return { ok: !error, latencyMs: Date.now() - start, mode: 'supabase' };
  }

  async matchNearbyStations(query: MatchStationsQuery): Promise<StationPublicRecord[]> {
    const { data, error } = await this.client.rpc(TRAMDS_RPCS.MATCH_NEARBY_STATIONS, {
      p_lat: query.lat,
      p_lng: query.lng,
      p_category: query.category ?? null,
      p_urgency: query.urgency,
      p_max_radius_m: query.maxRadiusMeters,
      p_limit: query.limit,
    });
    if (error) {
      throw new AppError(500, 'MATCH_STATIONS_FAILED', 'Không thể tìm Trạm phù hợp lúc này.');
    }
    return (data ?? []) as StationPublicRecord[];
  }

  async logVoiceRequest(params: {
    inputMode: 'voice_opus' | 'text' | 'quick_chip';
    intentCategory: StationCategoryId;
    urgency: UrgencyLevel;
    extractedSlots: Record<string, string>;
    needsClarification: boolean;
    matchedCount: number;
    tier1MatchedCount: number;
    lat: number;
    lng: number;
    deviceHash: string;
  }): Promise<void> {
    await this.client.from(TRAMDS_TABLES.VOICE_REQUESTS).insert({
      input_mode: params.inputMode,
      intent_category: params.intentCategory,
      urgency: params.urgency,
      extracted_slots: params.extractedSlots,
      needs_clarification: params.needsClarification,
      matched_count: params.matchedCount,
      tier1_matched_count: params.tier1MatchedCount,
      lat: params.lat,
      lng: params.lng,
      device_hash: params.deviceHash,
    });
  }

  async logUnmetDemand(params: {
    category: StationCategoryId;
    rawNeed: string;
    lat: number;
    lng: number;
    urgency: UrgencyLevel;
    deviceHash: string;
  }): Promise<{ id: string }> {
    const provinceId = await this.getProvinceIdBySlug('can-tho');
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.UNMET_DEMANDS)
      .insert({
        category: params.category,
        raw_need: params.rawNeed.slice(0, 240),
        province_id: provinceId,
        lat: params.lat,
        lng: params.lng,
        urgency: params.urgency,
        device_hash: params.deviceHash,
      })
      .select('id')
      .single();

    if (error || !data) {
      return { id: 'unmet-log-skipped' };
    }
    return { id: String(data.id) };
  }

  async getStationSensitiveById(stationId: string): Promise<StationSensitiveRecord | null> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.STATIONS)
      .select('id, display_name, phone_encrypted, status, owner_user_id')
      .eq('id', stationId)
      .maybeSingle();
    if (error) throw new AppError(500, 'STATION_LOOKUP_FAILED', 'Lỗi tra cứu Trạm.');
    return (data as StationSensitiveRecord | null) ?? null;
  }

  async createCallSession(params: {
    stationId: string;
    deviceHash: string;
    ipHash: string;
    callerLat?: number;
    callerLng?: number;
    turnstileVerified: boolean;
    reviewTokenHash: string;
    expiresAt: string;
  }): Promise<{ id: string }> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.CALL_SESSIONS)
      .insert({
        station_id: params.stationId,
        device_hash: params.deviceHash,
        ip_hash: params.ipHash,
        caller_lat: params.callerLat ?? null,
        caller_lng: params.callerLng ?? null,
        turnstile_verified: params.turnstileVerified,
        review_token_hash: params.reviewTokenHash,
        review_submitted: false,
        expires_at: params.expiresAt,
      })
      .select('id')
      .single();

    if (error || !data) {
      throw new AppError(500, 'CALL_SESSION_FAILED', 'Không thể tạo phiên gọi bảo mật.');
    }

    const { data: st } = await this.client
      .from(TRAMDS_TABLES.STATIONS)
      .select('total_calls')
      .eq('id', params.stationId)
      .maybeSingle();
    if (st && typeof st.total_calls === 'number') {
      await this.client
        .from(TRAMDS_TABLES.STATIONS)
        .update({ total_calls: st.total_calls + 1 })
        .eq('id', params.stationId);
    }

    return { id: String(data.id) };
  }

  async getCallSessionById(sessionId: string): Promise<CallSessionRecord | null> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.CALL_SESSIONS)
      .select('id, station_id, device_hash, review_token_hash, review_submitted, expires_at')
      .eq('id', sessionId)
      .maybeSingle();
    if (error) throw new AppError(500, 'CALL_SESSION_LOOKUP_FAILED', 'Không thể xác minh phiên gọi.');
    return (data as CallSessionRecord | null) ?? null;
  }

  async createVerifiedReview(
    stationId: string,
    input: CreateStationReviewInput,
  ): Promise<{
    review: StationReviewRecord;
    newTrustScore: number;
    newMonitoringTier: 'hot' | 'stable' | 'cold';
  }> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.STATION_REVIEWS)
      .insert({
        station_id: stationId,
        call_session_id: input.callSessionId,
        device_hash: input.deviceHash,
        is_helpful: input.isHelpful,
        answered: input.answered,
        rating: input.rating,
        report_reason: input.reportReason,
        comment: input.comment ?? '',
        status: 'published',
      })
      .select('id, station_id, is_helpful, answered, rating, report_reason, comment, created_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new AppError(409, 'REVIEW_ALREADY_SUBMITTED', 'Phiên gọi này đã được đánh giá rồi.');
      }
      throw new AppError(500, 'REVIEW_CREATE_FAILED', 'Không thể lưu đánh giá hậu cuộc gọi.');
    }

    await this.client
      .from(TRAMDS_TABLES.CALL_SESSIONS)
      .update({ review_submitted: true })
      .eq('id', input.callSessionId);

    const { data: recalc } = await this.client.rpc(TRAMDS_RPCS.RECALCULATE_STATION_TRUST_SCORE, {
      p_station_id: stationId,
    });
    const row = (Array.isArray(recalc) ? recalc[0] : recalc) as
      | { new_trust_score?: number; new_monitoring_tier?: 'hot' | 'stable' | 'cold' }
      | undefined;

    return {
      review: data as StationReviewRecord,
      newTrustScore: Number(row?.new_trust_score ?? 50),
      newMonitoringTier: row?.new_monitoring_tier ?? 'hot',
    };
  }

  async createStationClaim(params: {
    stationId: string;
    claimantName: string;
    claimantPhoneEncrypted: string;
    claimantPhoneMasked: string;
    proofNote: string;
    deviceHash: string;
  }): Promise<{ id: string }> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.STATION_CLAIMS)
      .insert({
        station_id: params.stationId,
        claimant_name: params.claimantName,
        claimant_phone_encrypted: params.claimantPhoneEncrypted,
        claimant_phone_masked: params.claimantPhoneMasked,
        proof_note: params.proofNote,
        device_hash: params.deviceHash,
        status: 'pending',
      })
      .select('id')
      .single();

    if (error || !data) {
      throw new AppError(500, 'CLAIM_FAILED', 'Không thể gửi yêu cầu xác nhận chủ cơ sở.');
    }
    return { id: String(data.id) };
  }

  async toggleStationOnDuty(
    stationId: string,
    isOnDuty: boolean,
  ): Promise<{ stationId: string; isOnDuty: boolean; updatedAt: string }> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.STATIONS)
      .update({ is_on_duty: isOnDuty })
      .eq('id', stationId)
      .select('id, is_on_duty, updated_at')
      .single();
    if (error || !data) {
      throw new AppError(404, 'STATION_NOT_FOUND', 'Không tìm thấy Trạm để cập nhật trực chiến.');
    }
    return {
      stationId: String(data.id),
      isOnDuty: Boolean(data.is_on_duty),
      updatedAt: String(data.updated_at),
    };
  }

  async getAdminProfileByUserId(userId: string): Promise<AdminProfileRecord | null> {
    const { data } = await this.client
      .from(TRAMDS_TABLES.ADMIN_PROFILES)
      .select('user_id, email, full_name, role, assigned_province_ids, is_active')
      .eq('user_id', userId)
      .maybeSingle();
    if (!data) return null;
    return {
      user_id: String(data.user_id),
      email: String(data.email),
      full_name: String(data.full_name),
      role: data.role as 'root_admin' | 'local_admin',
      assigned_province_slugs: data.role === 'root_admin' ? ['*'] : ['can-tho'],
      is_active: Boolean(data.is_active),
    };
  }

  async listSourceCandidates(filters: {
    status?: string;
    provinceSlug?: string;
  }): Promise<SourceCandidateRecord[]> {
    let q = this.client
      .from(TRAMDS_TABLES.SOURCE_CANDIDATES)
      .select(
        `id, display_name, category, address_text, lat, lng, phone_masked, source_type, source_url, raw_excerpt, feedback_positive_count, feedback_negative_count, ai_feedback_summary, status, admin_notes, created_at, ${TRAMDS_TABLES.PROVINCES}!inner(slug)`,
      )
      .order('created_at', { ascending: false })
      .limit(80);

    if (filters.status && filters.status !== 'all') q = q.eq('status', filters.status);
    if (filters.provinceSlug && filters.provinceSlug !== '*') {
      q = q.eq(`${TRAMDS_TABLES.PROVINCES}.slug`, filters.provinceSlug);
    }

    const { data, error } = await q;
    if (error) throw new AppError(500, 'SOURCES_LIST_FAILED', 'Không thể tải hàng đợi nguồn.');

    type JoinedRow = Omit<SourceCandidateRecord, 'province_slug'> & {
      tramds_provinces: { slug: string } | Array<{ slug: string }>;
    };
    return ((data ?? []) as unknown as JoinedRow[]).map((r) => {
      const p = Array.isArray(r.tramds_provinces) ? r.tramds_provinces[0] : r.tramds_provinces;
      return { ...r, province_slug: p?.slug ?? 'can-tho' };
    });
  }

  async createSourceCandidate(params: {
    displayName: string;
    category: StationCategoryId;
    provinceSlug: string;
    addressText: string;
    lat: number;
    lng: number;
    phoneEncrypted: string | null;
    phoneMasked: string;
    sourceType: 'osm_overpass' | 'admin_quick_import' | 'demand_gap_task';
    sourceUrl: string | null;
    rawExcerpt: string;
    feedbackPositiveCount: number;
    feedbackNegativeCount: number;
    aiFeedbackSummary: string;
    adminNotes?: string;
  }): Promise<SourceCandidateRecord> {
    const provinceId = await this.getProvinceIdBySlug(params.provinceSlug);
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.SOURCE_CANDIDATES)
      .insert({
        display_name: params.displayName,
        category: params.category,
        province_id: provinceId,
        address_text: params.addressText,
        lat: params.lat,
        lng: params.lng,
        phone_encrypted: params.phoneEncrypted,
        phone_masked: params.phoneMasked,
        source_type: params.sourceType,
        external_ref: `${params.sourceType}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        source_url: params.sourceUrl,
        raw_excerpt: params.rawExcerpt,
        feedback_positive_count: params.feedbackPositiveCount,
        feedback_negative_count: params.feedbackNegativeCount,
        ai_feedback_summary: params.aiFeedbackSummary,
        status: 'pending',
        admin_notes: params.adminNotes ?? '',
      })
      .select(
        'id, display_name, category, address_text, lat, lng, phone_masked, source_type, source_url, raw_excerpt, feedback_positive_count, feedback_negative_count, ai_feedback_summary, status, admin_notes, created_at',
      )
      .single();

    if (error || !data) {
      throw new AppError(500, 'SOURCE_INSERT_FAILED', 'Không thể thêm ứng viên nguồn vào hàng đợi.');
    }
    return { ...(data as Omit<SourceCandidateRecord, 'province_slug'>), province_slug: params.provinceSlug };
  }

  async updateSourceCandidate(
    candidateId: string,
    input: AdminUpdateCandidateInput,
  ): Promise<SourceCandidateRecord> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.SOURCE_CANDIDATES)
      .update({
        status: input.status,
        admin_notes: input.adminNotes,
        feedback_positive_count: input.feedbackPositiveCount,
        feedback_negative_count: input.feedbackNegativeCount,
      })
      .eq('id', candidateId)
      .select(
        'id, display_name, category, address_text, lat, lng, phone_masked, source_type, source_url, raw_excerpt, feedback_positive_count, feedback_negative_count, ai_feedback_summary, status, admin_notes, created_at',
      )
      .single();

    if (error || !data) {
      throw new AppError(404, 'CANDIDATE_NOT_FOUND', 'Không tìm thấy nguồn cần cập nhật.');
    }
    return { ...(data as Omit<SourceCandidateRecord, 'province_slug'>), province_slug: 'can-tho' };
  }

  async promoteCandidateToStation(
    candidateId: string,
    input: AdminPromoteCandidateInput & { phoneEncrypted: string; phoneMasked: string },
  ): Promise<StationPublicRecord> {
    const { data: cand } = await this.client
      .from(TRAMDS_TABLES.SOURCE_CANDIDATES)
      .select('id, province_id, ward_id, source_type')
      .eq('id', candidateId)
      .maybeSingle();

    const provinceId = cand?.province_id
      ? String(cand.province_id)
      : await this.getProvinceIdBySlug('can-tho');
    const slug = `${slugifyVi(input.displayName)}-${Date.now().toString(36).slice(-4)}`;
    const initialTrust = input.tier === 'verified_anchor' ? 72 : 42;

    const { data: station, error } = await this.client
      .from(TRAMDS_TABLES.STATIONS)
      .insert({
        slug,
        display_name: input.displayName,
        category: input.category,
        tier: input.tier,
        status: 'active',
        trust_score: initialTrust,
        monitoring_tier: 'hot',
        anchor_mode: input.anchorMode,
        is_on_duty: input.isOnDuty,
        province_id: provinceId,
        ward_id: cand?.ward_id ?? null,
        address_text: input.addressText,
        lat: input.lat,
        lng: input.lng,
        service_radius_m: input.serviceRadiusMeters,
        operating_hours: { label: input.operatingHoursLabel ?? '07:00 - 22:00' },
        is_late_night: input.isLateNight,
        price_min: input.priceMin,
        price_max: input.priceMax,
        price_note: input.priceNote || null,
        phone_encrypted: input.phoneEncrypted,
        phone_masked: input.phoneMasked,
        source_origin: cand?.source_type ?? 'admin_verified',
        last_verified_at: input.tier === 'verified_anchor' ? new Date().toISOString() : null,
      })
      .select(
        'id, slug, display_name, category, tier, status, trust_score, monitoring_tier, anchor_mode, is_on_duty, lat, lng, address_text, service_radius_m, operating_hours, is_late_night, price_min, price_max, price_note, phone_masked, source_origin, reviews_count, helpful_rate, last_verified_at',
      )
      .single();

    if (error || !station) {
      throw new AppError(500, 'PROMOTE_FAILED', 'Không thể tạo Trạm mới từ ứng viên nguồn.');
    }

    if (cand?.id) {
      await this.client
        .from(TRAMDS_TABLES.SOURCE_CANDIDATES)
        .update({ status: 'approved', promoted_station_id: station.id })
        .eq('id', cand.id);
    }

    return station as StationPublicRecord;
  }

  async listAllStationsForAdmin(provinceSlug?: string): Promise<StationPublicRecord[]> {
    let q = this.client
      .from(TRAMDS_TABLES.STATIONS)
      .select(
        'id, slug, display_name, category, tier, status, trust_score, monitoring_tier, anchor_mode, is_on_duty, lat, lng, address_text, service_radius_m, operating_hours, is_late_night, price_min, price_max, price_note, phone_masked, source_origin, reviews_count, helpful_rate, last_verified_at',
      )
      .order('tier', { ascending: false })
      .order('trust_score', { ascending: false })
      .limit(100);

    if (provinceSlug && provinceSlug !== '*') {
      const pid = await this.getProvinceIdBySlug(provinceSlug);
      q = q.eq('province_id', pid);
    }

    const { data, error } = await q;
    if (error) throw new AppError(500, 'STATIONS_ADMIN_LIST_FAILED', 'Không thể tải danh sách Trạm.');
    return (data ?? []) as StationPublicRecord[];
  }

  async updateStationAnchor(
    stationId: string,
    input: AdminUpdateStationAnchorInput,
  ): Promise<StationPublicRecord> {
    const patch: Record<string, unknown> = {};
    if (input.lat !== undefined) patch.lat = input.lat;
    if (input.lng !== undefined) patch.lng = input.lng;
    if (input.serviceRadiusMeters !== undefined) patch.service_radius_m = input.serviceRadiusMeters;
    if (input.tier !== undefined) {
      patch.tier = input.tier;
      if (input.tier === 'verified_anchor') patch.last_verified_at = new Date().toISOString();
    }
    if (input.status !== undefined) patch.status = input.status;
    if (input.anchorMode !== undefined) patch.anchor_mode = input.anchorMode;
    if (input.isLateNight !== undefined) patch.is_late_night = input.isLateNight;
    if (input.isOnDuty !== undefined) patch.is_on_duty = input.isOnDuty;
    if (input.priceMin !== undefined) patch.price_min = input.priceMin;
    if (input.priceMax !== undefined) patch.price_max = input.priceMax;
    if (input.operatingHoursLabel !== undefined) {
      patch.operating_hours = { label: input.operatingHoursLabel };
    }

    const { data, error } = await this.client
      .from(TRAMDS_TABLES.STATIONS)
      .update(patch)
      .eq('id', stationId)
      .select(
        'id, slug, display_name, category, tier, status, trust_score, monitoring_tier, anchor_mode, is_on_duty, lat, lng, address_text, service_radius_m, operating_hours, is_late_night, price_min, price_max, price_note, phone_masked, source_origin, reviews_count, helpful_rate, last_verified_at',
      )
      .single();

    if (error || !data) {
      throw new AppError(404, 'STATION_NOT_FOUND', 'Không tìm thấy Trạm cần gắn Neo.');
    }

    if (input.tier !== undefined) {
      await this.client.rpc(TRAMDS_RPCS.RECALCULATE_STATION_TRUST_SCORE, { p_station_id: stationId });
    }

    return data as StationPublicRecord;
  }

  async getDemandGapHotspots(
    provinceSlug?: string,
    days = 30,
  ): Promise<DemandGapHotspotRecord[]> {
    const provinceId =
      provinceSlug && provinceSlug !== '*' ? await this.getProvinceIdBySlug(provinceSlug) : null;
    const { data, error } = await this.client.rpc(TRAMDS_RPCS.GET_DEMAND_GAP_HOTSPOTS, {
      p_province_id: provinceId,
      p_days: days,
    });
    if (error) {
      throw new AppError(500, 'DEMAND_GAP_QUERY_FAILED', 'Không thể tải Bản đồ Nhu cầu Trống.');
    }
    return ((data ?? []) as Array<Omit<DemandGapHotspotRecord, 'id'>>).map((row, idx) => ({
      ...row,
      id: `gap-${idx}-${row.category}`,
    }));
  }

  async listAdminProfiles(): Promise<AdminProfileRecord[]> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.ADMIN_PROFILES)
      .select('user_id, email, full_name, role, is_active')
      .order('created_at', { ascending: false });
    if (error) throw new AppError(500, 'ADMIN_LIST_FAILED', 'Không thể tải danh sách Admin.');
    return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
      user_id: String(r.user_id),
      email: String(r.email),
      full_name: String(r.full_name),
      role: r.role as 'root_admin' | 'local_admin',
      assigned_province_slugs: r.role === 'root_admin' ? ['*'] : ['can-tho'],
      is_active: Boolean(r.is_active),
    }));
  }

  async upsertAdminProfile(input: RootAdminUpsertProfileInput): Promise<AdminProfileRecord> {
    const provinceIds: string[] = [];
    for (const slug of input.assignedProvinceSlugs) {
      if (slug !== '*') provinceIds.push(await this.getProvinceIdBySlug(slug));
    }

    const { data, error } = await this.client
      .from(TRAMDS_TABLES.ADMIN_PROFILES)
      .upsert(
        {
          user_id: crypto.randomUUID(),
          email: input.email,
          full_name: input.fullName,
          role: input.role,
          assigned_province_ids: provinceIds,
          is_active: input.isActive,
        },
        { onConflict: 'email' },
      )
      .select('user_id, email, full_name, role, is_active')
      .single();

    if (error || !data) {
      throw new AppError(500, 'ADMIN_UPSERT_FAILED', 'Không thể cập nhật tài khoản Admin.');
    }
    return {
      user_id: String(data.user_id),
      email: String(data.email),
      full_name: String(data.full_name),
      role: data.role as 'root_admin' | 'local_admin',
      assigned_province_slugs: input.assignedProvinceSlugs,
      is_active: Boolean(data.is_active),
    };
  }

  async getSystemTelemetry(): Promise<SystemTelemetryStats> {
    const [allSt, t1St, hotSt, pendCand, openGap, pendClaims] = await Promise.all([
      this.client.from(TRAMDS_TABLES.STATIONS).select('id', { count: 'exact', head: true }),
      this.client
        .from(TRAMDS_TABLES.STATIONS)
        .select('id', { count: 'exact', head: true })
        .eq('tier', 'verified_anchor'),
      this.client
        .from(TRAMDS_TABLES.STATIONS)
        .select('id', { count: 'exact', head: true })
        .eq('monitoring_tier', 'hot'),
      this.client
        .from(TRAMDS_TABLES.SOURCE_CANDIDATES)
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),
      this.client
        .from(TRAMDS_TABLES.UNMET_DEMANDS)
        .select('id', { count: 'exact', head: true })
        .is('resolved_station_id', null),
      this.client
        .from(TRAMDS_TABLES.STATION_CLAIMS)
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),
    ]);

    const total = allSt.count ?? 0;
    const tier1 = t1St.count ?? 0;
    return {
      totalStations: total,
      tier1Stations: tier1,
      tier2Stations: Math.max(0, total - tier1),
      hotMonitoringCount: hotSt.count ?? 0,
      pendingCandidatesCount: pendCand.count ?? 0,
      openUnmetDemandsCount: openGap.count ?? 0,
      pendingClaimsCount: pendClaims.count ?? 0,
    };
  }

  async runReputationSweep(): Promise<ReputationSweepResult> {
    const { data, error } = await this.client.rpc(TRAMDS_RPCS.RUN_REPUTATION_SWEEP);
    if (error) throw new AppError(500, 'SWEEP_FAILED', 'Lỗi khi chạy quét uy tín phân tầng.');
    const row = (Array.isArray(data) ? data[0] : data) as Record<string, number> | undefined;
    return {
      hotStationsFlagged: row?.hot_stations_flagged ?? 0,
      staleStationsEscalated: row?.stale_stations_escalated ?? 0,
      prunedVoiceLogs: row?.pruned_voice_logs ?? 0,
      prunedCallSessions: row?.pruned_call_sessions ?? 0,
    };
  }
}
