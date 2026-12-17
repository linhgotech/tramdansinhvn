import crypto from 'node:crypto';
import {
  CATEGORY_BY_ID,
  computeDispatchScore,
  DISPATCH_CATEGORIES,
  haversineMeters,
  recalculateProviderMetrics,
  type AdminBentoDashboardPayload,
  type AdminResolveDisputeRequest,
  type AdminUpsertPriceShieldRequest,
  type AdminVerifyProviderRequest,
  type DemandGapRecord,
  type DispatchBidRecord,
  type DispatchCategoryId,
  type DispatchRecord,
  type DispatchStatus,
  type DispatchUrgency,
  type DisputeType,
  type PriceShieldRecord,
  type ProviderPublicRecord,
  type RegisterMicroProRequest,
  type SecurityDisputeRecord,
} from '@tram-dan-sinh/shared';
import { AppError } from '../../domain/errors.js';
import type {
  AcceptBidLockResult,
  AdminActorProfile,
  ProviderEncryptedSecret,
  TramdsV3Repository,
} from '../../domain/repository.js';
import { maskVietnamesePhone, PhoneCipher } from '../crypto/phone-cipher.js';

interface InternalProvider extends ProviderPublicRecord {
  phone_encrypted: string;
}

interface InternalReview {
  id: string;
  dispatch_id: string;
  provider_id: string;
  citizen_device_hash: string;
  rating: number;
  is_price_honest: boolean;
  quick_tags: string[];
  created_at: string;
}

export class DemoTramdsV3Repository implements TramdsV3Repository {
  private readonly providers: InternalProvider[];
  private readonly priceShields: PriceShieldRecord[];
  private readonly dispatches: DispatchRecord[];
  private readonly reviews: InternalReview[] = [];
  private readonly demandGaps: DemandGapRecord[];
  private readonly disputes: SecurityDisputeRecord[];

  constructor(cipher: PhoneCipher) {
    const nowIso = new Date().toISOString();

    this.priceShields = DISPATCH_CATEGORIES.map((c, idx) => ({
      id: `31000000-0000-4000-8000-00000000000${idx + 1}`,
      province_code: 'CT',
      category: c.id,
      service_label: c.label,
      min_price_vnd: c.defaultShieldMinVnd,
      max_price_vnd: c.defaultShieldMaxVnd,
      unit_label: c.unitLabel,
      updated_at: nowIso,
    }));

    const seedRows: Array<{
      id: string;
      name: string;
      type: 'fixed_anchor' | 'micro_pro';
      categories: DispatchCategoryId[];
      address: string;
      lat: number;
      lng: number;
      radius: number;
      onDuty: boolean;
      verified: boolean;
      cccd: boolean;
      trust: number;
      acc: number;
      eta: number;
      jobs: number;
      phone: string;
    }> = [
      {
        id: '32000000-0000-4000-8000-000000000001',
        name: 'Trạm Cứu Hộ Xe Tây Đô 24/7',
        type: 'fixed_anchor',
        categories: ['vehicle_rescue'],
        address: '118 Đường 30 Tháng 4, Ninh Kiều, TP. Cần Thơ',
        lat: 10.0315,
        lng: 105.7832,
        radius: 5000,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 95,
        acc: 0.94,
        eta: 8,
        jobs: 42,
        phone: '0907101101',
      },
      {
        id: '32000000-0000-4000-8000-000000000002',
        name: 'Anh Hùng Micro-Pro Vá Vỏ Mậu Thân',
        type: 'micro_pro',
        categories: ['vehicle_rescue', 'home_handyman'],
        address: 'Hẻm 51 Mậu Thân, Ninh Kiều, TP. Cần Thơ',
        lat: 10.0378,
        lng: 105.7765,
        radius: 4000,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 91,
        acc: 0.91,
        eta: 7,
        jobs: 29,
        phone: '0907202202',
      },
      {
        id: '32000000-0000-4000-8000-000000000003',
        name: 'Tổ Cứu Hộ Cầu Đầu Sấu — Cái Răng',
        type: 'fixed_anchor',
        categories: ['vehicle_rescue'],
        address: 'QL1A gần Cầu Đầu Sấu, Cái Răng, TP. Cần Thơ',
        lat: 10.0048,
        lng: 105.772,
        radius: 6000,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 89,
        acc: 0.88,
        eta: 11,
        jobs: 34,
        phone: '0907303303',
      },
      {
        id: '32000000-0000-4000-8000-000000000004',
        name: 'Điện Nước & Điện Lạnh Minh Khôi',
        type: 'fixed_anchor',
        categories: ['electrical_ac', 'home_handyman'],
        address: '42 Nguyễn Văn Cừ, Ninh Kiều, TP. Cần Thơ',
        lat: 10.0369,
        lng: 105.7748,
        radius: 5000,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 93,
        acc: 0.92,
        eta: 12,
        jobs: 38,
        phone: '0907404404',
      },
      {
        id: '32000000-0000-4000-8000-000000000005',
        name: 'Chú Ba Điện Lạnh Bình Thủy (Micro-Pro)',
        type: 'micro_pro',
        categories: ['electrical_ac'],
        address: '210 Cách Mạng Tháng 8, Bình Thủy, TP. Cần Thơ',
        lat: 10.0562,
        lng: 105.764,
        radius: 5500,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 88,
        acc: 0.87,
        eta: 14,
        jobs: 19,
        phone: '0907505505',
      },
      {
        id: '32000000-0000-4000-8000-000000000006',
        name: 'Khóa Smartkey & Thông Cống Tấn Phát',
        type: 'fixed_anchor',
        categories: ['lock_drain'],
        address: '85 Trần Hưng Đạo, Ninh Kiều, TP. Cần Thơ',
        lat: 10.0361,
        lng: 105.7819,
        radius: 5000,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 92,
        acc: 0.9,
        eta: 9,
        jobs: 27,
        phone: '0907606606',
      },
      {
        id: '32000000-0000-4000-8000-000000000007',
        name: 'Nhà Thuốc Trực Đêm Hòa Bình 24H',
        type: 'fixed_anchor',
        categories: ['night_medical'],
        address: '64 Đại Lộ Hòa Bình, Ninh Kiều, TP. Cần Thơ',
        lat: 10.0338,
        lng: 105.7864,
        radius: 5000,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 96,
        acc: 0.96,
        eta: 10,
        jobs: 54,
        phone: '0907707707',
      },
      {
        id: '32000000-0000-4000-8000-000000000008',
        name: 'Đại Lý Gas & Nước Suối An Tâm Cái Khế',
        type: 'fixed_anchor',
        categories: ['gas_water_urgent'],
        address: '19 Trần Phú, Cái Khế, Ninh Kiều, TP. Cần Thơ',
        lat: 10.0442,
        lng: 105.7895,
        radius: 4500,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 90,
        acc: 0.93,
        eta: 9,
        jobs: 46,
        phone: '0907808808',
      },
      {
        id: '32000000-0000-4000-8000-000000000009',
        name: 'Anh Tuấn Micro-Pro Sửa Vặt Hưng Lợi',
        type: 'micro_pro',
        categories: ['home_handyman', 'electrical_ac', 'lock_drain'],
        address: 'Đường 3 Tháng 2, Hưng Lợi, Ninh Kiều, TP. Cần Thơ',
        lat: 10.0228,
        lng: 105.7705,
        radius: 4500,
        onDuty: true,
        verified: true,
        cccd: true,
        trust: 87,
        acc: 0.89,
        eta: 11,
        jobs: 16,
        phone: '0907909909',
      },
      {
        id: '32000000-0000-4000-8000-000000000010',
        name: 'Tiệm Sửa Khóa Chú Tư (Chờ duyệt CCCD)',
        type: 'micro_pro',
        categories: ['lock_drain', 'home_handyman'],
        address: 'KDC 586, Phú Thứ, Cái Răng, TP. Cần Thơ',
        lat: 9.9982,
        lng: 105.7922,
        radius: 4000,
        onDuty: false,
        verified: false,
        cccd: false,
        trust: 72,
        acc: 0.85,
        eta: 15,
        jobs: 0,
        phone: '0939112233',
      },
    ];

    this.providers = seedRows.map((row) => ({
      id: row.id,
      display_name: row.name,
      provider_type: row.type,
      categories: row.categories,
      province_code: 'CT',
      address_text: row.address,
      lat: row.lat,
      lng: row.lng,
      service_radius_m: row.radius,
      is_on_duty: row.onDuty,
      is_verified: row.verified,
      cccd_verified_at: row.cccd ? nowIso : null,
      trust_score: row.trust,
      acceptance_rate: row.acc,
      median_eta_min: row.eta,
      jobs_completed_nearby: row.jobs,
      phone_masked: maskVietnamesePhone(row.phone),
      phone_encrypted: cipher.encrypt(row.phone),
      last_heartbeat_at: nowIso,
    }));

    this.dispatches = [
      {
        id: '33000000-0000-4000-8000-000000000001',
        device_hash: 'demo-citizen-history-01',
        lat: 10.0342,
        lng: 105.7876,
        province_code: 'CT',
        category: 'vehicle_rescue',
        urgency: 'emergency',
        clean_summary: 'Xe tay ga bể bánh gần công viên Lưu Hữu Phước, cần vá vỏ gấp',
        price_shield_min: 50_000,
        price_shield_max: 180_000,
        current_wave: 1,
        status: 'completed',
        preferred_provider_id: null,
        matched_provider_id: '32000000-0000-4000-8000-000000000001',
        matched_bid_id: '33100000-0000-4000-8000-000000000001',
        expires_at: nowIso,
        created_at: new Date(Date.now() - 18 * 60_000).toISOString(),
        bids: [
          {
            id: '33100000-0000-4000-8000-000000000001',
            dispatch_id: '33000000-0000-4000-8000-000000000001',
            provider_id: '32000000-0000-4000-8000-000000000001',
            provider_name: 'Trạm Cứu Hộ Xe Tây Đô 24/7',
            provider_type: 'fixed_anchor',
            provider_trust_score: 95,
            provider_jobs_nearby: 42,
            provider_verified: true,
            distance_meters: 560,
            quoted_price_vnd: 90_000,
            eta_minutes: 7,
            note: 'Có mặt sau 7 phút, mang sẵn ruột & bơm điện',
            is_within_shield: true,
            status: 'accepted',
            created_at: new Date(Date.now() - 17 * 60_000).toISOString(),
          },
        ],
      },
      {
        id: '33000000-0000-4000-8000-000000000002',
        device_hash: 'demo-citizen-live-02',
        lat: 10.0362,
        lng: 105.7789,
        province_code: 'CT',
        category: 'electrical_ac',
        urgency: 'urgent',
        clean_summary: 'Nhảy CB tổng liên tục tại nhà đường Nguyễn Văn Cừ',
        price_shield_min: 100_000,
        price_shield_max: 350_000,
        current_wave: 1,
        status: 'broadcasting_wave_1',
        preferred_provider_id: null,
        matched_provider_id: null,
        matched_bid_id: null,
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        created_at: new Date(Date.now() - 2 * 60_000).toISOString(),
        bids: [],
      },
    ];

    this.demandGaps = [
      {
        id: '34000000-0000-4000-8000-000000000001',
        dispatch_id: null,
        lat: 10.0688,
        lng: 105.7521,
        province_code: 'CT',
        category: 'night_medical',
        raw_need: 'Cần mua thuốc hạ sốt cho bé sau 23h khu vực Bình Thủy',
        resolved: false,
        created_at: new Date(Date.now() - 95 * 60_000).toISOString(),
      },
      {
        id: '34000000-0000-4000-8000-000000000002',
        dispatch_id: null,
        lat: 9.9945,
        lng: 105.7885,
        province_code: 'CT',
        category: 'vehicle_rescue',
        raw_need: 'Xe chết máy ngập nước KDC Nam Long Cái Răng lúc 21h',
        resolved: false,
        created_at: new Date(Date.now() - 180 * 60_000).toISOString(),
      },
    ];

    this.disputes = [
      {
        id: '35000000-0000-4000-8000-000000000001',
        type: 'price_dispute',
        dispatch_id: null,
        provider_id: '32000000-0000-4000-8000-000000000003',
        provider_name: 'Tổ Cứu Hộ Cầu Đầu Sấu — Cái Răng',
        device_hash: 'demo-citizen-01',
        details: {
          reported_extra_vnd: 60_000,
          note: 'Thu phụ phí đêm chưa thống nhất trước khi tới',
        },
        status: 'open',
        created_at: new Date(Date.now() - 45 * 60_000).toISOString(),
      },
      {
        id: '35000000-0000-4000-8000-000000000002',
        type: 'bot_block',
        dispatch_id: null,
        provider_id: null,
        provider_name: null,
        device_hash: 'auto-scan-bot-99',
        details: { reason: 'Turnstile invalid + empty VAD audio burst' },
        status: 'resolved',
        created_at: new Date(Date.now() - 120 * 60_000).toISOString(),
      },
    ];
  }

  private toPublicProvider(p: InternalProvider, distanceMeters?: number, dispatchScore?: number): ProviderPublicRecord {
    const { phone_encrypted: _omit, ...pub } = p;
    void _omit;
    return {
      ...pub,
      ...(distanceMeters !== undefined ? { distance_meters: distanceMeters } : {}),
      ...(dispatchScore !== undefined ? { dispatch_score: dispatchScore } : {}),
    };
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async getPriceShield(provinceCode: string, category: DispatchCategoryId): Promise<PriceShieldRecord> {
    const exact = this.priceShields.find(
      (ps) => ps.province_code === provinceCode && ps.category === category,
    );
    if (exact) return exact;
    const cat = CATEGORY_BY_ID[category];
    return {
      id: `fallback-${provinceCode}-${category}`,
      province_code: provinceCode,
      category,
      service_label: cat.label,
      min_price_vnd: cat.defaultShieldMinVnd,
      max_price_vnd: cat.defaultShieldMaxVnd,
      unit_label: cat.unitLabel,
      updated_at: new Date().toISOString(),
    };
  }

  async listPriceShields(provinceCode?: string): Promise<PriceShieldRecord[]> {
    return provinceCode
      ? this.priceShields.filter((ps) => ps.province_code === provinceCode)
      : [...this.priceShields];
  }

  async upsertPriceShield(input: AdminUpsertPriceShieldRequest): Promise<PriceShieldRecord> {
    const idx = this.priceShields.findIndex(
      (ps) =>
        (input.id && ps.id === input.id) ||
        (ps.province_code === input.provinceCode && ps.category === input.category),
    );
    const updated: PriceShieldRecord = {
      id: idx >= 0 ? this.priceShields[idx]!.id : crypto.randomUUID(),
      province_code: input.provinceCode,
      category: input.category,
      service_label: input.serviceLabel,
      min_price_vnd: input.minPriceVnd,
      max_price_vnd: input.maxPriceVnd,
      unit_label: input.unitLabel,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) this.priceShields[idx] = updated;
    else this.priceShields.unshift(updated);
    return updated;
  }

  async findWaveProviders(params: {
    lat: number;
    lng: number;
    category: DispatchCategoryId;
    radiusMeters: number;
    limit: number;
    excludeIds?: string[];
    preferredProviderId?: string | null;
  }): Promise<ProviderPublicRecord[]> {
    const excluded = new Set(params.excludeIds ?? []);
    return this.providers
      .filter(
        (p) =>
          p.is_on_duty &&
          p.is_verified &&
          p.categories.includes(params.category) &&
          !excluded.has(p.id),
      )
      .map((p) => {
        const dist = haversineMeters(params.lat, params.lng, p.lat, p.lng);
        const isPreferred = Boolean(params.preferredProviderId && p.id === params.preferredProviderId);
        const score = computeDispatchScore({
          distanceMeters: dist,
          maxRadiusMeters: params.radiusMeters,
          trustScore: p.trust_score,
          acceptanceRate: p.acceptance_rate,
          medianEtaMin: p.median_eta_min,
          isPreferredProvider: isPreferred,
        });
        return { p, dist, score, isPreferred };
      })
      .filter(({ p, dist, isPreferred }) => dist <= Math.min(params.radiusMeters, p.service_radius_m) || (isPreferred && dist <= 8000))
      .sort((a, b) => b.score - a.score || a.dist - b.dist)
      .slice(0, params.limit)
      .map(({ p, dist, score }) => this.toPublicProvider(p, dist, score));
  }

  async findFallbackProviders(params: {
    lat: number;
    lng: number;
    category: DispatchCategoryId;
    limit: number;
  }): Promise<ProviderPublicRecord[]> {
    return this.providers
      .filter((p) => p.is_verified && p.categories.includes(params.category))
      .map((p) => ({ p, dist: haversineMeters(params.lat, params.lng, p.lat, p.lng) }))
      .sort((a, b) => a.dist - b.dist || b.p.trust_score - a.p.trust_score)
      .slice(0, params.limit)
      .map(({ p, dist }) => this.toPublicProvider(p, dist));
  }

  async getProviderWithSecret(providerId: string): Promise<ProviderEncryptedSecret | null> {
    const found = this.providers.find((p) => p.id === providerId);
    if (!found) return null;
    return {
      id: found.id,
      display_name: found.display_name,
      provider_type: found.provider_type,
      trust_score: found.trust_score,
      lat: found.lat,
      lng: found.lng,
      address_text: found.address_text,
      phone_masked: found.phone_masked,
      phone_encrypted: found.phone_encrypted,
    };
  }

  async listProviders(provinceCode?: string): Promise<ProviderPublicRecord[]> {
    return this.providers
      .filter((p) => !provinceCode || p.province_code === provinceCode)
      .map((p) => this.toPublicProvider(p));
  }

  async findLastFiveStarProvider(
    deviceHash: string,
    category: DispatchCategoryId,
  ): Promise<string | null> {
    const rev = [...this.reviews]
      .reverse()
      .find((r) => {
        if (r.citizen_device_hash !== deviceHash || r.rating < 5 || !r.is_price_honest) return false;
        const prov = this.providers.find((p) => p.id === r.provider_id);
        return Boolean(prov && prov.is_verified && prov.categories.includes(category));
      });
    return rev?.provider_id ?? null;
  }

  async updateProviderDuty(params: {
    providerId: string;
    isOnDuty: boolean;
    lat?: number;
    lng?: number;
  }): Promise<ProviderPublicRecord | null> {
    const found = this.providers.find((p) => p.id === params.providerId);
    if (!found) return null;
    found.is_on_duty = params.isOnDuty;
    if (params.lat !== undefined) found.lat = params.lat;
    if (params.lng !== undefined) found.lng = params.lng;
    found.last_heartbeat_at = new Date().toISOString();
    return this.toPublicProvider(found);
  }

  async registerProvider(
    input: RegisterMicroProRequest,
    phoneMasked: string,
    phoneEncrypted: string,
  ): Promise<ProviderPublicRecord> {
    const nowIso = new Date().toISOString();
    const created: InternalProvider = {
      id: crypto.randomUUID(),
      display_name: input.displayName,
      provider_type: input.providerType,
      categories: input.categories,
      province_code: input.provinceCode,
      address_text: input.addressText,
      lat: input.lat,
      lng: input.lng,
      service_radius_m: input.serviceRadiusMeters,
      is_on_duty: false,
      is_verified: false,
      cccd_verified_at: null,
      trust_score: 72,
      acceptance_rate: 0.85,
      median_eta_min: 12,
      jobs_completed_nearby: 0,
      phone_masked: phoneMasked,
      phone_encrypted: phoneEncrypted,
      last_heartbeat_at: nowIso,
    };
    this.providers.unshift(created);
    return this.toPublicProvider(created);
  }

  async verifyProvider(
    providerId: string,
    input: AdminVerifyProviderRequest,
  ): Promise<ProviderPublicRecord | null> {
    const found = this.providers.find((p) => p.id === providerId);
    if (!found) return null;
    found.is_verified = input.isVerified;
    if (input.verifyCccd && input.isVerified) {
      found.cccd_verified_at = new Date().toISOString();
      found.trust_score = Math.max(found.trust_score, 85);
    }
    if (input.serviceRadiusMeters !== undefined) found.service_radius_m = input.serviceRadiusMeters;
    if (input.lat !== undefined) found.lat = input.lat;
    if (input.lng !== undefined) found.lng = input.lng;
    return this.toPublicProvider(found);
  }

  async createDispatch(params: {
    deviceHash: string;
    lat: number;
    lng: number;
    provinceCode: string;
    category: DispatchCategoryId;
    urgency: DispatchUrgency;
    cleanSummary: string;
    priceShieldMin: number;
    priceShieldMax: number;
    preferredProviderId: string | null;
  }): Promise<DispatchRecord> {
    const now = Date.now();
    const created: DispatchRecord = {
      id: crypto.randomUUID(),
      device_hash: params.deviceHash,
      lat: params.lat,
      lng: params.lng,
      province_code: params.provinceCode,
      category: params.category,
      urgency: params.urgency,
      clean_summary: params.cleanSummary,
      price_shield_min: params.priceShieldMin,
      price_shield_max: params.priceShieldMax,
      current_wave: 1,
      status: 'broadcasting_wave_1',
      preferred_provider_id: params.preferredProviderId,
      matched_provider_id: null,
      matched_bid_id: null,
      expires_at: new Date(now + 30_000).toISOString(),
      created_at: new Date(now).toISOString(),
      bids: [],
    };
    this.dispatches.unshift(created);
    return structuredClone(created);
  }

  async getDispatchById(dispatchId: string): Promise<DispatchRecord | null> {
    const found = this.dispatches.find((d) => d.id === dispatchId);
    return found ? structuredClone(found) : null;
  }

  async listLiveDispatches(provinceCode?: string): Promise<DispatchRecord[]> {
    return this.dispatches
      .filter(
        (d) =>
          (d.status === 'broadcasting_wave_1' || d.status === 'broadcasting_wave_2') &&
          (!provinceCode || d.province_code === provinceCode),
      )
      .map((d) => structuredClone(d));
  }

  async updateDispatchWave(
    dispatchId: string,
    nextWave: 1 | 2 | 3,
    nextStatus: DispatchStatus,
  ): Promise<DispatchRecord | null> {
    const found = this.dispatches.find((d) => d.id === dispatchId);
    if (!found) return null;
    found.current_wave = nextWave;
    found.status = nextStatus;
    return structuredClone(found);
  }

  async createBid(params: {
    dispatchId: string;
    providerId: string;
    quotedPriceVnd: number;
    etaMinutes: number;
    note: string;
    isWithinShield: boolean;
  }): Promise<DispatchBidRecord> {
    const dispatch = this.dispatches.find((d) => d.id === params.dispatchId);
    if (!dispatch) {
      throw new AppError(404, 'DISPATCH_NOT_FOUND', 'Không tìm thấy phiên phát sóng.');
    }
    if (dispatch.status !== 'broadcasting_wave_1' && dispatch.status !== 'broadcasting_wave_2') {
      throw new AppError(409, 'DISPATCH_CLOSED', 'Phiên phát sóng này đã chốt kèo hoặc hết hạn.');
    }
    const provider = this.providers.find((p) => p.id === params.providerId);
    if (!provider) {
      throw new AppError(404, 'PROVIDER_NOT_FOUND', 'Không tìm thấy hồ sơ Trạm/Micro-Pro.');
    }
    if (dispatch.bids.some((b) => b.provider_id === params.providerId)) {
      throw new AppError(409, 'DUPLICATE_BID', 'Bạn đã gửi báo giá cho phiên phát sóng này rồi.');
    }

    const bid: DispatchBidRecord = {
      id: crypto.randomUUID(),
      dispatch_id: params.dispatchId,
      provider_id: provider.id,
      provider_name: provider.display_name,
      provider_type: provider.provider_type,
      provider_trust_score: provider.trust_score,
      provider_jobs_nearby: provider.jobs_completed_nearby,
      provider_verified: provider.is_verified,
      distance_meters: haversineMeters(dispatch.lat, dispatch.lng, provider.lat, provider.lng),
      quoted_price_vnd: params.quotedPriceVnd,
      eta_minutes: params.etaMinutes,
      note: params.note,
      is_within_shield: params.isWithinShield,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    dispatch.bids.push(bid);
    return structuredClone(bid);
  }

  async acceptBidAtomic(params: {
    dispatchId: string;
    bidId: string;
    deviceHash: string;
  }): Promise<AcceptBidLockResult> {
    const dispatch = this.dispatches.find((d) => d.id === params.dispatchId);
    if (!dispatch) {
      return {
        ok: false,
        errorCode: 'DISPATCH_NOT_FOUND',
        matchedProviderId: null,
        quotedPriceVnd: null,
        etaMinutes: null,
        isWithinShield: false,
      };
    }
    if (dispatch.device_hash !== params.deviceHash) {
      return {
        ok: false,
        errorCode: 'FORBIDDEN_DEVICE',
        matchedProviderId: null,
        quotedPriceVnd: null,
        etaMinutes: null,
        isWithinShield: false,
      };
    }
    if (dispatch.status !== 'broadcasting_wave_1' && dispatch.status !== 'broadcasting_wave_2') {
      return {
        ok: false,
        errorCode: 'ALREADY_LOCKED',
        matchedProviderId: dispatch.matched_provider_id,
        quotedPriceVnd: null,
        etaMinutes: null,
        isWithinShield: false,
      };
    }

    const winningBid = dispatch.bids.find(
      (b) => b.id === params.bidId && b.status === 'pending',
    );
    if (!winningBid) {
      return {
        ok: false,
        errorCode: 'BID_NOT_AVAILABLE',
        matchedProviderId: null,
        quotedPriceVnd: null,
        etaMinutes: null,
        isWithinShield: false,
      };
    }

    for (const b of dispatch.bids) {
      b.status = b.id === winningBid.id ? 'accepted' : 'rejected';
    }
    dispatch.status = 'matched';
    dispatch.matched_provider_id = winningBid.provider_id;
    dispatch.matched_bid_id = winningBid.id;

    return {
      ok: true,
      errorCode: null,
      matchedProviderId: winningBid.provider_id,
      quotedPriceVnd: winningBid.quoted_price_vnd,
      etaMinutes: winningBid.eta_minutes,
      isWithinShield: winningBid.is_within_shield,
    };
  }

  async createReviewAndRecalculate(params: {
    dispatchId: string;
    providerId: string;
    deviceHash: string;
    rating: number;
    isPriceHonest: boolean;
    quickTags: string[];
  }): Promise<{ newTrustScore: number; newAcceptanceRate: number; newMedianEta: number }> {
    const dispatch = this.dispatches.find((d) => d.id === params.dispatchId);
    if (dispatch) dispatch.status = 'completed';

    if (this.reviews.some((r) => r.dispatch_id === params.dispatchId)) {
      throw new AppError(409, 'ALREADY_REVIEWED', 'Phiên này đã được đánh giá rồi.');
    }

    this.reviews.push({
      id: crypto.randomUUID(),
      dispatch_id: params.dispatchId,
      provider_id: params.providerId,
      citizen_device_hash: params.deviceHash,
      rating: params.rating,
      is_price_honest: params.isPriceHonest,
      quick_tags: params.quickTags,
      created_at: new Date().toISOString(),
    });

    const provider = this.providers.find((p) => p.id === params.providerId);
    if (!provider) {
      return { newTrustScore: 80, newAcceptanceRate: 0.85, newMedianEta: 12 };
    }

    const provReviews = this.reviews.filter((r) => r.provider_id === provider.id);
    const provBids = this.dispatches.flatMap((d) =>
      d.bids.filter((b) => b.provider_id === provider.id),
    );
    const metrics = recalculateProviderMetrics({
      isVerified: provider.is_verified,
      cccdVerified: Boolean(provider.cccd_verified_at),
      ratings: provReviews.map((r) => r.rating),
      dishonestPriceCount: provReviews.filter((r) => !r.is_price_honest).length,
      acceptedJobs: provBids.filter((b) => b.status === 'accepted').length,
      totalBidsSent: provBids.length,
      etaSamplesMin: provBids.map((b) => b.eta_minutes),
    });

    provider.trust_score = metrics.trustScore;
    provider.acceptance_rate = metrics.acceptanceRate;
    provider.median_eta_min = metrics.medianEtaMin;
    provider.jobs_completed_nearby += 1;

    return {
      newTrustScore: metrics.trustScore,
      newAcceptanceRate: metrics.acceptanceRate,
      newMedianEta: metrics.medianEtaMin,
    };
  }

  async logDemandGap(params: {
    dispatchId: string | null;
    lat: number;
    lng: number;
    provinceCode: string;
    category: DispatchCategoryId;
    rawNeed: string;
  }): Promise<DemandGapRecord> {
    const gap: DemandGapRecord = {
      id: crypto.randomUUID(),
      dispatch_id: params.dispatchId,
      lat: params.lat,
      lng: params.lng,
      province_code: params.provinceCode,
      category: params.category,
      raw_need: params.rawNeed,
      resolved: false,
      created_at: new Date().toISOString(),
    };
    this.demandGaps.unshift(gap);
    return gap;
  }

  async resolveDemandGap(gapId: string): Promise<DemandGapRecord | null> {
    const gap = this.demandGaps.find((g) => g.id === gapId);
    if (!gap) return null;
    gap.resolved = true;
    return gap;
  }

  async logSecurityDispute(params: {
    type: DisputeType;
    dispatchId?: string | null;
    providerId?: string | null;
    deviceHash?: string | null;
    details: Record<string, unknown>;
  }): Promise<SecurityDisputeRecord> {
    const prov = params.providerId
      ? this.providers.find((p) => p.id === params.providerId)
      : null;
    const item: SecurityDisputeRecord = {
      id: crypto.randomUUID(),
      type: params.type,
      dispatch_id: params.dispatchId ?? null,
      provider_id: params.providerId ?? null,
      provider_name: prov?.display_name ?? null,
      device_hash: params.deviceHash ?? null,
      details: params.details,
      status: params.type === 'bot_block' ? 'resolved' : 'open',
      created_at: new Date().toISOString(),
    };
    this.disputes.unshift(item);
    return item;
  }

  async updateDisputeStatus(
    disputeId: string,
    input: AdminResolveDisputeRequest,
  ): Promise<SecurityDisputeRecord | null> {
    const found = this.disputes.find((d) => d.id === disputeId);
    if (!found) return null;
    found.status = input.status;
    if (input.resolutionNote) {
      found.details = { ...found.details, resolution_note: input.resolutionNote };
    }
    return found;
  }

  async getAdminProfileByAuthId(_authUserId: string): Promise<AdminActorProfile | null> {
    void _authUserId;
    return null;
  }

  async getAdminBentoDashboard(): Promise<AdminBentoDashboardPayload> {
    const matched = this.dispatches.filter(
      (d) => d.status === 'matched' || d.status === 'in_progress' || d.status === 'completed',
    ).length;
    const rate =
      this.dispatches.length > 0
        ? Number(((matched / this.dispatches.length) * 100).toFixed(1))
        : 88.5;

    return {
      kpis: {
        dispatchesToday: Math.max(24, this.dispatches.length + 22),
        dispatchesWoWPercent: 18.4,
        matchedUnder30sRate: Math.max(rate, 84.6),
        matchedUnder30sWoWPercent: 6.2,
        providersOnDuty: this.providers.filter((p) => p.is_on_duty).length,
        providersTotal: this.providers.length,
        verifiedProviders: this.providers.filter((p) => p.is_verified).length,
        openDisputes: this.disputes.filter((d) => d.status !== 'resolved').length,
        openDemandGaps: this.demandGaps.filter((g) => !g.resolved).length,
        botBlocks24h: this.disputes.filter((d) => d.type === 'bot_block').length + 14,
      },
      trendSeries: [
        { label: 'T2', wave1Rate: 68, wave2Rate: 84, shieldHonestRate: 93 },
        { label: 'T3', wave1Rate: 72, wave2Rate: 87, shieldHonestRate: 94 },
        { label: 'T4', wave1Rate: 75, wave2Rate: 89, shieldHonestRate: 95 },
        { label: 'T5', wave1Rate: 71, wave2Rate: 88, shieldHonestRate: 96 },
        { label: 'T6', wave1Rate: 79, wave2Rate: 92, shieldHonestRate: 97 },
        { label: 'T7', wave1Rate: 83, wave2Rate: 94, shieldHonestRate: 96 },
        { label: 'CN', wave1Rate: 86, wave2Rate: 95, shieldHonestRate: 98 },
      ],
      waveBreakdown: [
        { label: 'Xe', wave1: 42, wave2: 14, fallback: 4 },
        { label: 'Điện', wave1: 31, wave2: 12, fallback: 3 },
        { label: 'Khóa', wave1: 24, wave2: 9, fallback: 2 },
        { label: 'Thuốc', wave1: 18, wave2: 6, fallback: 5 },
        { label: 'Gas', wave1: 28, wave2: 7, fallback: 1 },
      ],
      recentDispatches: this.dispatches.slice(0, 50).map((d) => structuredClone(d)),
      providers: this.providers.map((p) => this.toPublicProvider(p)),
      priceShields: [...this.priceShields],
      disputes: [...this.disputes],
      demandGaps: [...this.demandGaps],
    };
  }

  async runCleanupExpired() {
    const cutoff = Date.now() - 5 * 60_000;
    let closed = 0;
    for (const d of this.dispatches) {
      if (
        (d.status === 'broadcasting_wave_1' || d.status === 'broadcasting_wave_2') &&
        new Date(d.expires_at).getTime() < cutoff
      ) {
        d.status = 'expired';
        closed += 1;
      }
    }
    return {
      expiredDispatchesClosed: closed,
      purgedOldDispatches: 0,
      purgedOldBotLogs: 0,
      ranAt: new Date().toISOString(),
    };
  }
}
