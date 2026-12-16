import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  TRAMDS_RPCS,
  TRAMDS_STORAGE,
  TRAMDS_TABLES,
  type ConfirmIncidentInput,
  type CreateIncidentInput,
  type CreatePartnerLeadInput,
  type CreateReviewInput,
  type IncidentPublicRecord,
  type IoTIngestInput,
  type NearbyIncidentsQuery,
  type NearbyProvidersQuery,
  type ProviderPublicRecord,
  type ProviderReviewRecord,
  type WardRecord,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type {
  CallSessionRecord,
  ConfirmIncidentResult,
  IoTStationAuthRecord,
  ProviderSensitiveRecord,
  PurgeExpiredResult,
  TramdsRepository,
} from '../../domain/repository.js';

export class SupabaseTramdsRepository implements TramdsRepository {
  private readonly client: SupabaseClient;

  constructor(supabaseUrl: string, serviceRoleKey: string) {
    this.client = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async pingHealth(): Promise<{ ok: boolean; latencyMs: number; mode: 'supabase' }> {
    const start = Date.now();
    const { error } = await this.client
      .from(TRAMDS_TABLES.PROVINCES)
      .select('id')
      .limit(1);
    const latencyMs = Date.now() - start;
    return { ok: !error, latencyMs, mode: 'supabase' };
  }

  async getNearbyIncidents(query: NearbyIncidentsQuery): Promise<IncidentPublicRecord[]> {
    const { data, error } = await this.client.rpc(TRAMDS_RPCS.GET_NEARBY_INCIDENTS, {
      p_lat: query.lat,
      p_lng: query.lng,
      p_radius_meters: query.radiusMeters,
      p_category: query.category ?? null,
    });
    if (error) {
      throw new AppError(500, 'DB_QUERY_FAILED', 'Không thể tải danh sách sự cố gần bạn.');
    }
    return (data ?? []) as IncidentPublicRecord[];
  }

  async createIncident(
    input: CreateIncidentInput & {
      baseConfidence: number;
      expiresAt: string;
      sourceType?: 'community' | 'iot_sensor' | 'official';
      iotStationId?: string | null;
      waterDepthCm?: number | null;
    },
  ): Promise<IncidentPublicRecord> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.INCIDENTS)
      .insert({
        category: input.category,
        severity: input.severity,
        title: input.title,
        description: input.description ?? '',
        lat: input.lat,
        lng: input.lng,
        address_text: input.addressText ?? '',
        ward_id: input.wardId ?? null,
        image_url: input.imageUrl ?? null,
        image_path: input.imagePath ?? null,
        base_confidence: input.baseConfidence,
        confidence_score: input.baseConfidence,
        confirmations_count: 1,
        denials_count: 0,
        status: 'active',
        source_type: input.sourceType ?? 'community',
        reporter_device_hash: input.deviceHash,
        iot_station_id: input.iotStationId ?? null,
        water_depth_cm: input.waterDepthCm ?? null,
        last_confirmed_at: new Date().toISOString(),
        expires_at: input.expiresAt,
      })
      .select(
        'id, category, severity, title, description, lat, lng, address_text, ward_id, image_url, confidence_score, confirmations_count, denials_count, status, source_type, water_depth_cm, last_confirmed_at, expires_at, created_at',
      )
      .single();

    if (error || !data) {
      throw new AppError(500, 'INCIDENT_CREATE_FAILED', 'Không thể tạo điểm báo sự cố lúc này.');
    }

    return {
      ...(data as Omit<IncidentPublicRecord, 'live_confidence_score'>),
      live_confidence_score: Number(data.confidence_score),
    };
  }

  async confirmIncident(
    incidentId: string,
    input: ConfirmIncidentInput,
  ): Promise<ConfirmIncidentResult> {
    const { data, error } = await this.client.rpc(TRAMDS_RPCS.CONFIRM_INCIDENT_WITH_DECAY, {
      p_incident_id: incidentId,
      p_device_hash: input.deviceHash,
      p_vote_type: input.voteType,
      p_voter_lat: input.voterLat ?? null,
      p_voter_lng: input.voterLng ?? null,
    });

    if (error) {
      if (error.code === '23505') {
        throw new AppError(409, 'ALREADY_VOTED', 'Thiết bị của bạn đã xác nhận điểm sự cố này rồi.');
      }
      if (error.code === 'P0002' || error.message.includes('INCIDENT_NOT_FOUND')) {
        throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Không tìm thấy điểm sự cố.');
      }
      if (error.message.includes('INCIDENT_NOT_ACTIVE')) {
        throw new AppError(400, 'INCIDENT_NOT_ACTIVE', 'Điểm sự cố này đã kết thúc hoặc đã rút nước.');
      }
      throw new AppError(500, 'CONFIRM_FAILED', 'Không thể cập nhật xác nhận điểm sự cố.');
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw new AppError(500, 'CONFIRM_EMPTY', 'Không nhận được kết quả xác nhận.');
    }
    return row as ConfirmIncidentResult;
  }

  async getNearbyProviders(query: NearbyProvidersQuery): Promise<ProviderPublicRecord[]> {
    const { data, error } = await this.client.rpc(TRAMDS_RPCS.GET_NEARBY_PROVIDERS, {
      p_lat: query.lat,
      p_lng: query.lng,
      p_radius_meters: query.radiusMeters,
      p_category: query.category ?? null,
      p_verified_only: query.verifiedOnly,
      p_limit: query.limit,
    });

    if (error) {
      throw new AppError(500, 'PROVIDER_QUERY_FAILED', 'Không thể tải danh sách thợ gần bạn.');
    }
    return (data ?? []) as ProviderPublicRecord[];
  }

  async getProviderSensitiveById(providerId: string): Promise<ProviderSensitiveRecord | null> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.SERVICE_PROVIDERS)
      .select('id, display_name, phone_encrypted, zalo_enabled, status')
      .eq('id', providerId)
      .maybeSingle();

    if (error) {
      throw new AppError(500, 'PROVIDER_LOOKUP_FAILED', 'Không thể tra cứu thông tin đối tác.');
    }
    return (data as ProviderSensitiveRecord | null) ?? null;
  }

  async createCallSession(params: {
    providerId: string;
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
        provider_id: params.providerId,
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
      throw new AppError(500, 'CALL_SESSION_FAILED', 'Không thể khởi tạo phiên gọi an toàn.');
    }

    // Best-effort increment total_calls counter
    const { data: prov } = await this.client
      .from(TRAMDS_TABLES.SERVICE_PROVIDERS)
      .select('total_calls')
      .eq('id', params.providerId)
      .maybeSingle();

    if (prov && typeof prov.total_calls === 'number') {
      await this.client
        .from(TRAMDS_TABLES.SERVICE_PROVIDERS)
        .update({ total_calls: prov.total_calls + 1 })
        .eq('id', params.providerId);
    }

    return { id: String(data.id) };
  }

  async getCallSessionById(sessionId: string): Promise<CallSessionRecord | null> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.CALL_SESSIONS)
      .select('id, provider_id, device_hash, review_token_hash, review_submitted, expires_at')
      .eq('id', sessionId)
      .maybeSingle();

    if (error) {
      throw new AppError(500, 'CALL_SESSION_LOOKUP_FAILED', 'Không thể kiểm tra phiên gọi.');
    }
    return (data as CallSessionRecord | null) ?? null;
  }

  async createVerifiedReview(
    providerId: string,
    input: CreateReviewInput,
  ): Promise<ProviderReviewRecord> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.PROVIDER_REVIEWS)
      .insert({
        provider_id: providerId,
        call_session_id: input.callSessionId,
        device_hash: input.deviceHash,
        rating: input.rating,
        price_fairness: input.priceFairness,
        arrived_on_time: input.arrivedOnTime,
        actual_price_paid: input.actualPricePaid ?? null,
        comment: input.comment,
        is_verified_call: true,
        status: 'published',
      })
      .select(
        'id, provider_id, rating, price_fairness, arrived_on_time, actual_price_paid, comment, is_verified_call, created_at',
      )
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new AppError(409, 'REVIEW_ALREADY_SUBMITTED', 'Phiên gọi này đã được đánh giá trước đó.');
      }
      throw new AppError(500, 'REVIEW_INSERT_FAILED', 'Không thể lưu đánh giá lúc này.');
    }

    await this.client
      .from(TRAMDS_TABLES.CALL_SESSIONS)
      .update({ review_submitted: true })
      .eq('id', input.callSessionId);

    return data as ProviderReviewRecord;
  }

  async getProviderReviews(providerId: string, limit = 15): Promise<ProviderReviewRecord[]> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.PROVIDER_REVIEWS)
      .select(
        'id, provider_id, rating, price_fairness, arrived_on_time, actual_price_paid, comment, is_verified_call, created_at',
      )
      .eq('provider_id', providerId)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      throw new AppError(500, 'REVIEWS_QUERY_FAILED', 'Không thể tải danh sách đánh giá.');
    }
    return (data ?? []) as ProviderReviewRecord[];
  }

  async getIoTStationByCode(stationCode: string): Promise<IoTStationAuthRecord | null> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.IOT_STATIONS)
      .select(
        'id, station_code, name, ward_id, road_name, lat, lng, warning_threshold_cm, danger_threshold_cm, critical_threshold_cm, api_key_hash, hmac_secret_ref, status',
      )
      .eq('station_code', stationCode)
      .maybeSingle();

    if (error) {
      throw new AppError(500, 'IOT_STATION_LOOKUP_FAILED', 'Lỗi tra cứu trạm cảm biến IoT.');
    }
    return (data as IoTStationAuthRecord | null) ?? null;
  }

  async recordIoTReadingAndSyncIncident(params: {
    station: IoTStationAuthRecord;
    payload: IoTIngestInput;
    computedSeverity: 0 | 1 | 2 | 3;
  }): Promise<{ readingRecorded: boolean; incidentId: string | null }> {
    const nowIso = new Date().toISOString();
    const recordedAt = params.payload.recordedAt ?? nowIso;

    const { error: readErr } = await this.client
      .from(TRAMDS_TABLES.IOT_WATER_READINGS)
      .insert({
        station_id: params.station.id,
        water_level_cm: params.payload.waterLevelCm,
        rainfall_mm_h: params.payload.rainfallMmH ?? 0,
        battery_mv: params.payload.batteryMv ?? null,
        signal_rssi: params.payload.signalRssi ?? null,
        computed_severity: params.computedSeverity,
        raw_payload: params.payload,
        recorded_at: recordedAt,
      });

    if (readErr) {
      throw new AppError(500, 'IOT_READING_INSERT_FAILED', 'Không thể lưu chỉ số mực nước IoT.');
    }

    await this.client
      .from(TRAMDS_TABLES.IOT_STATIONS)
      .update({
        last_water_level_cm: params.payload.waterLevelCm,
        battery_mv: params.payload.batteryMv ?? undefined,
        last_seen_at: recordedAt,
      })
      .eq('id', params.station.id);

    const { data: existingIncident } = await this.client
      .from(TRAMDS_TABLES.INCIDENTS)
      .select('id')
      .eq('iot_station_id', params.station.id)
      .eq('status', 'active')
      .maybeSingle();

    if (params.computedSeverity === 0) {
      if (existingIncident?.id) {
        await this.client
          .from(TRAMDS_TABLES.INCIDENTS)
          .update({
            status: 'resolved',
            water_depth_cm: params.payload.waterLevelCm,
            confidence_score: 0,
            base_confidence: 0,
          })
          .eq('id', existingIncident.id);
      }
      return { readingRecorded: true, incidentId: null };
    }

    const severityLabel =
      params.computedSeverity === 3
        ? 'Ngập sâu nguy hiểm'
        : params.computedSeverity === 2
          ? 'Ngập nửa bánh'
          : 'Ngập nhẹ';
    const title = `${severityLabel} ${params.payload.waterLevelCm}cm tại ${params.station.road_name}`;
    const expiresAt = new Date(Date.now() + 60 * 60_000).toISOString();

    if (existingIncident?.id) {
      await this.client
        .from(TRAMDS_TABLES.INCIDENTS)
        .update({
          severity: params.computedSeverity,
          title,
          water_depth_cm: params.payload.waterLevelCm,
          base_confidence: 98,
          confidence_score: 98,
          last_confirmed_at: nowIso,
          expires_at: expiresAt,
        })
        .eq('id', existingIncident.id);
      return { readingRecorded: true, incidentId: String(existingIncident.id) };
    }

    const created = await this.createIncident({
      category: 'flood',
      severity: params.computedSeverity,
      title,
      description: `Cập nhật tự động từ trạm cảm biến mực nước ${params.station.name} (${params.station.station_code}).`,
      lat: params.station.lat,
      lng: params.station.lng,
      addressText: params.station.road_name,
      wardId: params.station.ward_id ?? undefined,
      deviceHash: `iot_station_${params.station.station_code}`,
      baseConfidence: 98,
      expiresAt,
      sourceType: 'iot_sensor',
      iotStationId: params.station.id,
      waterDepthCm: params.payload.waterLevelCm,
    });

    return { readingRecorded: true, incidentId: created.id };
  }

  async purgeExpiredIncidentImages(ttlDays: number): Promise<PurgeExpiredResult> {
    const { data, error } = await this.client.rpc(TRAMDS_RPCS.GET_EXPIRED_INCIDENT_IMAGES, {
      p_ttl_days: ttlDays,
      p_limit: 200,
    });

    if (error) {
      throw new AppError(500, 'TTL_QUERY_FAILED', 'Không thể truy vấn danh sách ảnh sự cố hết hạn.');
    }

    const candidates = (data ?? []) as Array<{ incident_id: string; image_path: string }>;
    let purgedImagesCount = 0;
    let failedDeletions = 0;

    if (candidates.length > 0) {
      const paths = candidates.map((c) => c.image_path).filter(Boolean);
      const { error: rmError } = await this.client.storage
        .from(TRAMDS_STORAGE.INCIDENTS_BUCKET)
        .remove(paths);

      if (rmError) {
        failedDeletions = paths.length;
      } else {
        const ids = candidates.map((c) => c.incident_id);
        await this.client
          .from(TRAMDS_TABLES.INCIDENTS)
          .update({
            image_url: null,
            image_purged_at: new Date().toISOString(),
          })
          .in('id', ids);
        purgedImagesCount = ids.length;
      }
    }

    const { data: expiredCount } = await this.client.rpc('tramds_housekeeping_expire_incidents');

    return {
      purgedImagesCount,
      expiredIncidentsMarked: typeof expiredCount === 'number' ? expiredCount : 0,
      failedDeletions,
    };
  }

  async createPartnerLead(params: {
    input: CreatePartnerLeadInput;
    phoneEncrypted: string;
    phoneMasked: string;
    leadScore: number;
    leadTier: 'hot' | 'warm' | 'cold';
  }): Promise<{ id: string; leadScore: number; leadTier: 'hot' | 'warm' | 'cold' }> {
    const { data, error } = await this.client
      .from(TRAMDS_TABLES.PARTNER_LEADS)
      .insert({
        lead_type: params.input.leadType,
        full_name: params.input.fullName,
        phone_encrypted: params.phoneEncrypted,
        phone_masked: params.phoneMasked,
        province_slug: params.input.provinceSlug,
        ward_slug: params.input.wardSlug ?? '',
        service_category: params.input.serviceCategory ?? null,
        has_physical_shop: params.input.hasPhysicalShop,
        years_experience: params.input.yearsExperience,
        response_speed_mins: params.input.responseSpeedMins ?? null,
        lead_score: params.leadScore,
        lead_tier: params.leadTier,
        notes: params.input.notes ?? '',
        status: params.leadTier === 'cold' ? 'waitlisted' : 'new',
      })
      .select('id')
      .single();

    if (error || !data) {
      throw new AppError(500, 'LEAD_INSERT_FAILED', 'Không thể gửi đăng ký đối tác lúc này.');
    }
    return { id: String(data.id), leadScore: params.leadScore, leadTier: params.leadTier };
  }

  async searchWards(
    query: string,
    provinceSlug?: string,
  ): Promise<Array<WardRecord & { province_slug: string; province_name: string }>> {
    const cleaned = query.trim().toLowerCase();
    let req = this.client
      .from(TRAMDS_TABLES.WARDS)
      .select(
        `id, province_id, code, slug, name, ward_type, legacy_names, legacy_district, merger_note, center_lat, center_lng, flood_risk_level, emergency_contacts, ${TRAMDS_TABLES.PROVINCES}!inner(slug, name)`,
      )
      .limit(25);

    if (provinceSlug) {
      req = req.eq(`${TRAMDS_TABLES.PROVINCES}.slug`, provinceSlug);
    }

    const { data, error } = await req;
    if (error) {
      throw new AppError(500, 'WARD_SEARCH_FAILED', 'Không thể tra cứu phường/xã lúc này.');
    }

    type JoinedWard = WardRecord & {
      tramds_provinces: { slug: string; name: string } | Array<{ slug: string; name: string }>;
    };

    const rows = ((data ?? []) as unknown as JoinedWard[]).map((row) => {
      const prov = Array.isArray(row.tramds_provinces)
        ? row.tramds_provinces[0]
        : row.tramds_provinces;
      return {
        ...row,
        province_slug: prov?.slug ?? 'can-tho',
        province_name: prov?.name ?? 'TP. Cần Thơ',
      };
    });

    if (!cleaned) return rows;
    return rows.filter((w) => {
      const hay = [
        w.name,
        w.slug,
        w.legacy_district ?? '',
        ...(w.legacy_names ?? []),
        w.merger_note ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(cleaned);
    });
  }
}
