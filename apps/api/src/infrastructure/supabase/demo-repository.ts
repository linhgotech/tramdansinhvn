import crypto from 'node:crypto';
import {
  calculateDistanceMeters,
  computeStationMatchRank,
  computeStationTrustScore,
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

interface InternalStation extends StationPublicRecord {
  phone_encrypted: string;
  owner_user_id: string | null;
  created_at: string;
  total_calls: number;
}

/**
 * Local Dev / CI In-Memory V2.0 Repository mirroring `supabase/seed/can_tho_seed.sql` 1:1.
 * Strictly disabled when NODE_ENV === 'production'.
 */
export class DemoTramdsV2Repository implements TramdsV2Repository {
  private readonly stations = new Map<string, InternalStation>();
  private readonly candidates = new Map<string, SourceCandidateRecord>();
  private readonly callSessions = new Map<string, CallSessionRecord>();
  private readonly reviews = new Map<string, StationReviewRecord[]>();
  private readonly claims: Array<{ id: string; station_id: string; status: string }> = [];
  private readonly unmetDemands: Array<{
    id: string;
    category: StationCategoryId;
    raw_need: string;
    ward_name: string;
    province_slug: string;
    lat: number;
    lng: number;
    created_at: string;
  }> = [];
  private readonly admins = new Map<string, AdminProfileRecord>();

  constructor() {
    this.seedCanTho();
  }

  private seedCanTho(): void {
    const nowIso = new Date().toISOString();
    const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

    const seedStations: InternalStation[] = [
      {
        id: '40000000-0000-4000-8000-000000000001',
        slug: 'tram-cuu-ho-xe-chu-tu-ninh-kieu',
        display_name: 'Trạm Cứu Hộ Xe Chú Tư — Ninh Kiều 24/7',
        category: 'vehicle_rescue',
        tier: 'verified_anchor',
        status: 'active',
        trust_score: 94,
        monitoring_tier: 'cold',
        anchor_mode: 'on_duty_enabled',
        is_on_duty: true,
        lat: 10.0312,
        lng: 105.7815,
        address_text: '112 Đường 30 Tháng 4, Phường Ninh Kiều, TP. Cần Thơ',
        service_radius_m: 5000,
        operating_hours: { label: '24/7 (Trực chiến cả đêm)', open: '00:00', close: '23:59' },
        is_late_night: true,
        price_min: 50000,
        price_max: 180000,
        price_note: 'Vá vỏ lưu động 50k; sấy bugi ngập nước 80k; thay nhớt 120k–180k.',
        phone_encrypted:
          'v1:219a02fc896ce72a76e86c91:6b1613c7460638d644e405c20205fccf:7393ce53c8e83f4a5e95',
        phone_masked: '0907 *** 101',
        source_origin: 'admin_verified',
        owner_user_id: '00000000-0000-4000-8000-000000000101',
        reviews_count: 42,
        helpful_rate: 97.6,
        total_calls: 155,
        last_verified_at: daysAgo(5),
        created_at: daysAgo(120),
      },
      {
        id: '40000000-0000-4000-8000-000000000002',
        slug: 'tiem-sua-xe-anh-tuan-mau-than',
        display_name: 'Tiệm Sửa Xe Anh Tuấn — Ngã Tư Mậu Thân',
        category: 'vehicle_rescue',
        tier: 'community_listed',
        status: 'active',
        trust_score: 48,
        monitoring_tier: 'hot',
        anchor_mode: 'fixed',
        is_on_duty: false,
        lat: 10.0391,
        lng: 105.7728,
        address_text: '129 Mậu Thân, Phường Tân An, TP. Cần Thơ',
        service_radius_m: 3000,
        operating_hours: { label: '06:30 - 21:30' },
        is_late_night: false,
        price_min: 40000,
        price_max: 150000,
        price_note: 'Điểm tham khảo công khai OSM — hỏi rõ giá trước khi làm.',
        phone_encrypted:
          'v1:ff34a63128e8f3dbb662ec01:9aef92930e2220bc49cef30ad9d83cd7:7da56a626a54f8235351',
        phone_masked: '0939 *** 202',
        source_origin: 'osm_overpass',
        owner_user_id: null,
        reviews_count: 4,
        helpful_rate: 85,
        total_calls: 19,
        last_verified_at: null,
        created_at: daysAgo(20),
      },
      {
        id: '40000000-0000-4000-8000-000000000003',
        slug: 'tram-dien-nuoc-anh-hai-tan-an',
        display_name: 'Tổ Thợ Điện Nước & Điện Lạnh Anh Hai',
        category: 'electrical_ac',
        tier: 'verified_anchor',
        status: 'active',
        trust_score: 91,
        monitoring_tier: 'cold',
        anchor_mode: 'on_duty_enabled',
        is_on_duty: true,
        lat: 10.0381,
        lng: 105.7749,
        address_text: '68 Đường Mậu Thân, Phường Tân An, TP. Cần Thơ',
        service_radius_m: 6000,
        operating_hours: { label: '06:00 - 23:30 (Hỗ trợ khẩn cấp 24/7)' },
        is_late_night: true,
        price_min: 100000,
        price_max: 380000,
        price_note: 'Xử lý chập điện nhảy CB 100k–200k; vệ sinh máy lạnh 150k/bộ.',
        phone_encrypted:
          'v1:6160e7a9bd23a1d9ae4d69db:89ed7d8781df5e150e963125c805b1ec:4b38b9579317ec3e4356',
        phone_masked: '0918 *** 303',
        source_origin: 'admin_verified',
        owner_user_id: null,
        reviews_count: 36,
        helpful_rate: 94.4,
        total_calls: 118,
        last_verified_at: daysAgo(4),
        created_at: daysAgo(90),
      },
      {
        id: '40000000-0000-4000-8000-000000000004',
        slug: 'tram-tho-khoa-smartkey-ninh-kieu',
        display_name: 'Trạm Thợ Khóa 24/7 Ninh Kiều — Smartkey & Cửa Cuốn',
        category: 'lock_drain',
        tier: 'verified_anchor',
        status: 'active',
        trust_score: 95,
        monitoring_tier: 'cold',
        anchor_mode: 'on_duty_enabled',
        is_on_duty: true,
        lat: 10.0358,
        lng: 105.7841,
        address_text: '84 Lý Tự Trọng, Phường Tân An, TP. Cần Thơ',
        service_radius_m: 6000,
        operating_hours: { label: '24/7 — Có mặt sau 15 phút' },
        is_late_night: true,
        price_min: 80000,
        price_max: 300000,
        price_note: 'Mở khóa không phá ổ 80k–150k; làm lại Smartkey tận nơi.',
        phone_encrypted:
          'v1:e4dd94823d13d4d4d73ad3d9:2784ab8acd57e950d4ce75286e1624cd:47c9bcba2cd922a7f601',
        phone_masked: '0977 *** 505',
        source_origin: 'admin_verified',
        owner_user_id: null,
        reviews_count: 49,
        helpful_rate: 98,
        total_calls: 174,
        last_verified_at: daysAgo(3),
        created_at: daysAgo(110),
      },
      {
        id: '40000000-0000-4000-8000-000000000005',
        slug: 'nha-thuoc-truc-dem-nguyen-trai',
        display_name: 'Nhà Thuốc Trực Đêm 24h — Nguyễn Trãi Ninh Kiều',
        category: 'night_pharmacy',
        tier: 'verified_anchor',
        status: 'active',
        trust_score: 96,
        monitoring_tier: 'cold',
        anchor_mode: 'on_duty_enabled',
        is_on_duty: true,
        lat: 10.0338,
        lng: 105.7862,
        address_text: '42 Nguyễn Trãi, Phường Ninh Kiều, TP. Cần Thơ',
        service_radius_m: 5000,
        operating_hours: { label: 'Mở cửa 24/7 — Có dược sĩ trực đêm' },
        is_late_night: true,
        price_min: 15000,
        price_max: 300000,
        price_note: 'Thuốc hạ sốt, cảm cúm, sát trùng & sơ cứu niêm yết giá hộp.',
        phone_encrypted:
          'v1:4396e253f87db97e27a10ec8:daf9145168b2737ae6d2ce1a7ba6f22c:a430a3e16419e7874ac4',
        phone_masked: '0949 *** 707',
        source_origin: 'admin_verified',
        owner_user_id: null,
        reviews_count: 58,
        helpful_rate: 98.3,
        total_calls: 224,
        last_verified_at: daysAgo(2),
        created_at: daysAgo(140),
      },
      {
        id: '40000000-0000-4000-8000-000000000006',
        slug: 'tram-gas-nuoc-hung-phu-nam-long',
        display_name: 'Đại Lý Gas An Toàn & Nước 20L Hưng Phú',
        category: 'gas_water_essentials',
        tier: 'verified_anchor',
        status: 'active',
        trust_score: 89,
        monitoring_tier: 'cold',
        anchor_mode: 'on_duty_enabled',
        is_on_duty: true,
        lat: 10.0195,
        lng: 105.7901,
        address_text: 'KDC Nam Long, Phường Hưng Phú, TP. Cần Thơ',
        service_radius_m: 5000,
        operating_hours: { label: '06:30 - 21:30 — Giao trong 15 phút' },
        is_late_night: false,
        price_min: 25000,
        price_max: 440000,
        price_note: 'Nước bình 20L chính hãng 25k–65k; đổi gas kiểm tra rò van.',
        phone_encrypted:
          'v1:4777b0cbbf7d58dc5d3fb046:a44d88d1c5e69941a849c0f4827e93ce:a4eb1682c2e6d7b97d00',
        phone_masked: '0909 *** 909',
        source_origin: 'admin_verified',
        owner_user_id: null,
        reviews_count: 33,
        helpful_rate: 93.9,
        total_calls: 132,
        last_verified_at: daysAgo(7),
        created_at: daysAgo(100),
      },
      {
        id: '40000000-0000-4000-8000-000000000007',
        slug: 'chao-nong-hu-tieu-dem-ninh-kieu',
        display_name: 'Quán Hủ Tiếu & Cháo Nóng Mở Khuya — Đề Thám',
        category: 'late_night_food_services',
        tier: 'verified_anchor',
        status: 'active',
        trust_score: 88,
        monitoring_tier: 'stable',
        anchor_mode: 'on_duty_enabled',
        is_on_duty: true,
        lat: 10.0321,
        lng: 105.7854,
        address_text: '55 Đề Thám, Phường Ninh Kiều, TP. Cần Thơ',
        service_radius_m: 4000,
        operating_hours: { label: '18:00 - 03:30 sáng' },
        is_late_night: true,
        price_min: 30000,
        price_max: 65000,
        price_note: 'Phục vụ ăn đêm, cháo nóng người bệnh & giao quanh Ninh Kiều.',
        phone_encrypted:
          'v1:8a4adfb9431acc4564c192d9:05a8821fdd3f419fc7a7d89f08d36b5f:889d74e70edbeff5eb52',
        phone_masked: '0919 *** 111',
        source_origin: 'admin_verified',
        owner_user_id: null,
        reviews_count: 27,
        helpful_rate: 92.6,
        total_calls: 89,
        last_verified_at: daysAgo(8),
        created_at: daysAgo(85),
      },
    ];
    for (const s of seedStations) this.stations.set(s.id, s);

    const seedCandidates: SourceCandidateRecord[] = [
      {
        id: '60000000-0000-4000-8000-000000000001',
        display_name: 'Cứu Hộ Ô Tô & Vá Vỏ Lưu Động Võ Văn Kiệt',
        category: 'vehicle_rescue',
        province_slug: 'can-tho',
        address_text: 'Đường Võ Văn Kiệt gần sân bay Cần Thơ',
        lat: 10.0582,
        lng: 105.7341,
        phone_masked: '0907 *** 881',
        source_type: 'admin_quick_import',
        source_url: 'https://openstreetmap.org',
        raw_excerpt: 'Bà con nhóm Cần Thơ khen anh thợ vá vỏ đêm đường Võ Văn Kiệt làm nhanh, không hét giá.',
        feedback_positive_count: 14,
        feedback_negative_count: 0,
        ai_feedback_summary: 'Phản hồi rất tích cực (14 khen, 0 chê) — đề xuất ưu tiên liên hệ lên Tầng 1.',
        status: 'pending',
        admin_notes: 'Khu vực Long Tuyền đang thiếu Trạm Tầng 1 cứu hộ xe.',
        created_at: nowIso,
      },
      {
        id: '60000000-0000-4000-8000-000000000002',
        display_name: 'Nhà Thuốc Gia Đình An Khánh 24h',
        category: 'night_pharmacy',
        province_slug: 'can-tho',
        address_text: 'Đường Nguyễn Văn Cừ gần BV ĐH Y Dược',
        lat: 10.0161,
        lng: 105.7542,
        phone_masked: 'Chưa xác minh',
        source_type: 'osm_overpass',
        source_url: 'https://www.openstreetmap.org',
        raw_excerpt: 'amenity=pharmacy, opening_hours=24/7',
        feedback_positive_count: 6,
        feedback_negative_count: 0,
        ai_feedback_summary: 'Nguồn công khai OSM hợp lệ, cần Admin gọi xác nhận giờ trực đêm.',
        status: 'watching',
        admin_notes: 'Chờ xác minh dược sĩ trực sau 23h.',
        created_at: nowIso,
      },
    ];
    for (const c of seedCandidates) this.candidates.set(c.id, c);

    this.unmetDemands.push(
      {
        id: '70000000-0000-4000-8000-000000000001',
        category: 'vehicle_rescue',
        raw_need: 'Xe tay ga bể bánh đoạn Võ Văn Kiệt gần sân bay Cần Thơ lúc 22h',
        ward_name: 'Phường Long Tuyền',
        province_slug: 'can-tho',
        lat: 10.0569,
        lng: 105.7312,
        created_at: nowIso,
      },
      {
        id: '70000000-0000-4000-8000-000000000002',
        category: 'lock_drain',
        raw_need: 'Quên chìa khóa cửa nhà ở khu Bình Thủy tối muộn',
        ward_name: 'Phường Bình Thủy',
        province_slug: 'can-tho',
        lat: 10.0692,
        lng: 105.7574,
        created_at: nowIso,
      },
    );

    this.admins.set('00000000-0000-4000-8000-000000000099', {
      user_id: '00000000-0000-4000-8000-000000000099',
      email: 'root@tramdansinh.vn',
      full_name: 'Root Admin Trạm Dân Sinh',
      role: 'root_admin',
      assigned_province_slugs: ['*'],
      is_active: true,
    });
    this.admins.set('00000000-0000-4000-8000-000000000098', {
      user_id: '00000000-0000-4000-8000-000000000098',
      email: 'admin.cantho@tramdansinh.vn',
      full_name: 'Admin Địa bàn TP. Cần Thơ',
      role: 'local_admin',
      assigned_province_slugs: ['can-tho'],
      is_active: true,
    });
  }

  async pingHealth(): Promise<{ ok: boolean; latencyMs: number; mode: 'demo' }> {
    return { ok: true, latencyMs: 1, mode: 'demo' };
  }

  async matchNearbyStations(query: MatchStationsQuery): Promise<StationPublicRecord[]> {
    const vnHour = (new Date().getUTCHours() + 7) % 24;
    const isNightHour = vnHour >= 21 || vnHour < 6;
    const results: StationPublicRecord[] = [];

    for (const s of this.stations.values()) {
      if (s.status !== 'active') continue;
      if (query.category && s.category !== query.category) continue;
      const dist = calculateDistanceMeters(query.lat, query.lng, s.lat, s.lng);
      if (dist > query.maxRadiusMeters) continue;

      const rank = computeStationMatchRank({
        tier: s.tier,
        isOnDuty: s.is_on_duty,
        isLateNight: s.is_late_night,
        trustScore: s.trust_score,
        distanceMeters: dist,
        serviceRadiusMeters: s.service_radius_m,
        urgency: query.urgency,
        isNightHour,
      });

      const { phone_encrypted: _p, owner_user_id: _o, created_at: _c, total_calls: _tc, ...pub } = s;
      results.push({ ...pub, distance_meters: dist, match_rank_score: rank });
    }

    return results
      .sort(
        (a, b) =>
          (b.match_rank_score ?? 0) - (a.match_rank_score ?? 0) ||
          (a.distance_meters ?? 0) - (b.distance_meters ?? 0),
      )
      .slice(0, query.limit);
  }

  async logVoiceRequest(): Promise<void> {
    // No-op in memory demo
  }

  async logUnmetDemand(params: {
    category: StationCategoryId;
    rawNeed: string;
    lat: number;
    lng: number;
    urgency: UrgencyLevel;
    deviceHash: string;
  }): Promise<{ id: string }> {
    const id = crypto.randomUUID();
    this.unmetDemands.unshift({
      id,
      category: params.category,
      raw_need: params.rawNeed,
      ward_name: 'TP. Cần Thơ (GPS mới)',
      province_slug: 'can-tho',
      lat: params.lat,
      lng: params.lng,
      created_at: new Date().toISOString(),
    });
    return { id };
  }

  async getStationSensitiveById(stationId: string): Promise<StationSensitiveRecord | null> {
    const s = this.stations.get(stationId);
    if (!s) return null;
    return {
      id: s.id,
      display_name: s.display_name,
      phone_encrypted: s.phone_encrypted,
      status: s.status,
      owner_user_id: s.owner_user_id,
    };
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
    const id = crypto.randomUUID();
    this.callSessions.set(id, {
      id,
      station_id: params.stationId,
      device_hash: params.deviceHash,
      review_token_hash: params.reviewTokenHash,
      review_submitted: false,
      expires_at: params.expiresAt,
    });
    const st = this.stations.get(params.stationId);
    if (st) st.total_calls += 1;
    return { id };
  }

  async getCallSessionById(sessionId: string): Promise<CallSessionRecord | null> {
    return this.callSessions.get(sessionId) ?? null;
  }

  async createVerifiedReview(
    stationId: string,
    input: CreateStationReviewInput,
  ): Promise<{
    review: StationReviewRecord;
    newTrustScore: number;
    newMonitoringTier: 'hot' | 'stable' | 'cold';
  }> {
    const session = this.callSessions.get(input.callSessionId);
    if (session) session.review_submitted = true;

    const review: StationReviewRecord = {
      id: crypto.randomUUID(),
      station_id: stationId,
      is_helpful: input.isHelpful,
      answered: input.answered,
      rating: input.rating,
      report_reason: input.reportReason,
      comment: input.comment ?? '',
      created_at: new Date().toISOString(),
    };
    const list = this.reviews.get(stationId) ?? [];
    list.unshift(review);
    this.reviews.set(stationId, list);

    const st = this.stations.get(stationId);
    if (!st) throw new AppError(404, 'STATION_NOT_FOUND', 'Không tìm thấy Trạm.');

    const severe = list.filter((r) => r.report_reason === 'overcharging' || r.report_reason === 'scam').length;
    const minor = list.filter((r) => r.report_reason === 'unreachable' || r.report_reason === 'rude').length;
    const helpful = list.filter((r) => r.is_helpful).length;
    const answered = list.filter((r) => r.answered).length;
    const ageDays = Math.floor((Date.now() - new Date(st.created_at).getTime()) / 86_400_000);

    const breakdown = computeStationTrustScore({
      tier: st.tier,
      helpfulReviewsCount: helpful,
      totalReviewsCount: list.length,
      answeredCount: answered,
      severeReportsCount: severe,
      minorReportsCount: minor,
      recentBadReports14d: severe + minor,
      ageDays,
    });

    st.trust_score = breakdown.trustScore;
    st.monitoring_tier = breakdown.monitoringTier;
    st.status = breakdown.recommendedStatus;
    st.reviews_count = list.length;
    st.helpful_rate = Math.round((helpful / list.length) * 10000) / 100;

    return {
      review,
      newTrustScore: st.trust_score,
      newMonitoringTier: st.monitoring_tier,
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
    const id = crypto.randomUUID();
    this.claims.push({ id, station_id: params.stationId, status: 'pending' });
    return { id };
  }

  async toggleStationOnDuty(
    stationId: string,
    isOnDuty: boolean,
  ): Promise<{ stationId: string; isOnDuty: boolean; updatedAt: string }> {
    const st = this.stations.get(stationId);
    if (!st) throw new AppError(404, 'STATION_NOT_FOUND', 'Không tìm thấy Trạm.');
    st.is_on_duty = isOnDuty;
    return { stationId: st.id, isOnDuty: st.is_on_duty, updatedAt: new Date().toISOString() };
  }

  async getAdminProfileByUserId(userId: string): Promise<AdminProfileRecord | null> {
    return this.admins.get(userId) ?? null;
  }

  async listSourceCandidates(filters: {
    status?: string;
    provinceSlug?: string;
  }): Promise<SourceCandidateRecord[]> {
    return Array.from(this.candidates.values()).filter((c) => {
      if (filters.status && filters.status !== 'all' && c.status !== filters.status) return false;
      if (filters.provinceSlug && filters.provinceSlug !== '*' && c.province_slug !== filters.provinceSlug) {
        return false;
      }
      return true;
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
    const rec: SourceCandidateRecord = {
      id: crypto.randomUUID(),
      display_name: params.displayName,
      category: params.category,
      province_slug: params.provinceSlug,
      address_text: params.addressText,
      lat: params.lat,
      lng: params.lng,
      phone_masked: params.phoneMasked,
      source_type: params.sourceType,
      source_url: params.sourceUrl,
      raw_excerpt: params.rawExcerpt,
      feedback_positive_count: params.feedbackPositiveCount,
      feedback_negative_count: params.feedbackNegativeCount,
      ai_feedback_summary: params.aiFeedbackSummary,
      status: 'pending',
      admin_notes: params.adminNotes ?? '',
      created_at: new Date().toISOString(),
    };
    this.candidates.set(rec.id, rec);
    return rec;
  }

  async updateSourceCandidate(
    candidateId: string,
    input: AdminUpdateCandidateInput,
  ): Promise<SourceCandidateRecord> {
    const c = this.candidates.get(candidateId);
    if (!c) throw new AppError(404, 'CANDIDATE_NOT_FOUND', 'Không tìm thấy nguồn.');
    c.status = input.status;
    if (input.adminNotes !== undefined) c.admin_notes = input.adminNotes;
    if (input.feedbackPositiveCount !== undefined) c.feedback_positive_count = input.feedbackPositiveCount;
    if (input.feedbackNegativeCount !== undefined) c.feedback_negative_count = input.feedbackNegativeCount;
    return c;
  }

  async promoteCandidateToStation(
    candidateId: string,
    input: AdminPromoteCandidateInput & { phoneEncrypted: string; phoneMasked: string },
  ): Promise<StationPublicRecord> {
    const c = this.candidates.get(candidateId);
    if (c) c.status = 'approved';

    const id = crypto.randomUUID();
    const st: InternalStation = {
      id,
      slug: `tram-${Date.now().toString(36)}`,
      display_name: input.displayName,
      category: input.category,
      tier: input.tier,
      status: 'active',
      trust_score: input.tier === 'verified_anchor' ? 72 : 42,
      monitoring_tier: 'hot',
      anchor_mode: input.anchorMode,
      is_on_duty: input.isOnDuty,
      lat: input.lat,
      lng: input.lng,
      address_text: input.addressText,
      service_radius_m: input.serviceRadiusMeters,
      operating_hours: { label: input.operatingHoursLabel ?? '07:00 - 22:00' },
      is_late_night: input.isLateNight,
      price_min: input.priceMin,
      price_max: input.priceMax,
      price_note: input.priceNote || null,
      phone_encrypted: input.phoneEncrypted,
      phone_masked: input.phoneMasked,
      source_origin: c?.source_type ?? 'admin_verified',
      owner_user_id: null,
      reviews_count: 0,
      helpful_rate: 100,
      total_calls: 0,
      last_verified_at: input.tier === 'verified_anchor' ? new Date().toISOString() : null,
      created_at: new Date().toISOString(),
    };
    this.stations.set(id, st);
    const { phone_encrypted: _p, owner_user_id: _o, created_at: _cr, total_calls: _tc, ...pub } = st;
    return pub;
  }

  async listAllStationsForAdmin(): Promise<StationPublicRecord[]> {
    return Array.from(this.stations.values()).map((s) => {
      const { phone_encrypted: _p, owner_user_id: _o, created_at: _c, total_calls: _tc, ...pub } = s;
      return pub;
    });
  }

  async updateStationAnchor(
    stationId: string,
    input: AdminUpdateStationAnchorInput,
  ): Promise<StationPublicRecord> {
    const st = this.stations.get(stationId);
    if (!st) throw new AppError(404, 'STATION_NOT_FOUND', 'Không tìm thấy Trạm.');
    if (input.lat !== undefined) st.lat = input.lat;
    if (input.lng !== undefined) st.lng = input.lng;
    if (input.serviceRadiusMeters !== undefined) st.service_radius_m = input.serviceRadiusMeters;
    if (input.tier !== undefined) {
      st.tier = input.tier;
      if (input.tier === 'verified_anchor') {
        st.trust_score = Math.max(st.trust_score, 72);
        st.last_verified_at = new Date().toISOString();
      }
    }
    if (input.status !== undefined) st.status = input.status;
    if (input.anchorMode !== undefined) st.anchor_mode = input.anchorMode;
    if (input.isLateNight !== undefined) st.is_late_night = input.isLateNight;
    if (input.isOnDuty !== undefined) st.is_on_duty = input.isOnDuty;
    if (input.priceMin !== undefined) st.price_min = input.priceMin;
    if (input.priceMax !== undefined) st.price_max = input.priceMax;
    if (input.operatingHoursLabel !== undefined) {
      st.operating_hours = { label: input.operatingHoursLabel };
    }
    const { phone_encrypted: _p, owner_user_id: _o, created_at: _c, total_calls: _tc, ...pub } = st;
    return pub;
  }

  async getDemandGapHotspots(): Promise<DemandGapHotspotRecord[]> {
    const groups = new Map<string, DemandGapHotspotRecord>();
    for (const d of this.unmetDemands) {
      const key = `${d.ward_name}:${d.category}`;
      const existing = groups.get(key);
      if (existing) {
        existing.demand_count += 1;
      } else {
        groups.set(key, {
          id: d.id,
          province_slug: d.province_slug,
          ward_name: d.ward_name,
          category: d.category,
          demand_count: 1,
          latest_need: d.raw_need,
          center_lat: d.lat,
          center_lng: d.lng,
          last_seen_at: d.created_at,
        });
      }
    }
    return Array.from(groups.values()).sort((a, b) => b.demand_count - a.demand_count);
  }

  async listAdminProfiles(): Promise<AdminProfileRecord[]> {
    return Array.from(this.admins.values());
  }

  async upsertAdminProfile(input: RootAdminUpsertProfileInput): Promise<AdminProfileRecord> {
    const existing = Array.from(this.admins.values()).find((a) => a.email === input.email);
    const rec: AdminProfileRecord = {
      user_id: existing?.user_id ?? crypto.randomUUID(),
      email: input.email,
      full_name: input.fullName,
      role: input.role,
      assigned_province_slugs: input.assignedProvinceSlugs,
      is_active: input.isActive,
    };
    this.admins.set(rec.user_id, rec);
    return rec;
  }

  async getSystemTelemetry(): Promise<SystemTelemetryStats> {
    const list = Array.from(this.stations.values());
    const tier1 = list.filter((s) => s.tier === 'verified_anchor').length;
    return {
      totalStations: list.length,
      tier1Stations: tier1,
      tier2Stations: list.length - tier1,
      hotMonitoringCount: list.filter((s) => s.monitoring_tier === 'hot').length,
      pendingCandidatesCount: Array.from(this.candidates.values()).filter((c) => c.status === 'pending').length,
      openUnmetDemandsCount: this.unmetDemands.length,
      pendingClaimsCount: this.claims.filter((c) => c.status === 'pending').length,
    };
  }

  async runReputationSweep(): Promise<ReputationSweepResult> {
    const hot = Array.from(this.stations.values()).filter((s) => s.monitoring_tier === 'hot').length;
    return {
      hotStationsFlagged: hot,
      staleStationsEscalated: 0,
      prunedVoiceLogs: 0,
      prunedCallSessions: 0,
    };
  }
}
