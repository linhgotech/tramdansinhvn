import crypto from 'node:crypto';
import {
  applyConsensusVote,
  calculateDecayedConfidence,
  calculateDistanceMeters,
  CONFIDENCE_THRESHOLDS,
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
import { sha256Hex } from '../crypto/phone-cipher.js';

interface InternalIncident extends IncidentPublicRecord {
  base_confidence: number;
  image_path: string | null;
  image_purged_at: string | null;
  iot_station_id: string | null;
  reporter_device_hash: string;
}

interface InternalProvider extends ProviderPublicRecord {
  phone_encrypted: string;
  status: string;
}

/**
 * Local Development / CI In-Memory Repository pre-seeded with the exact
 * TP. Cần Thơ dataset and AES-256-GCM encrypted phones (mirrors `can_tho_seed.sql`).
 * Strictly forbidden when NODE_ENV === 'production'.
 */
export class DemoTramdsRepository implements TramdsRepository {
  private readonly incidents = new Map<string, InternalIncident>();
  private readonly votes = new Set<string>();
  private readonly providers = new Map<string, InternalProvider>();
  private readonly callSessions = new Map<string, CallSessionRecord>();
  private readonly reviews = new Map<string, ProviderReviewRecord[]>();
  private readonly iotStations = new Map<string, IoTStationAuthRecord>();
  private readonly wards: Array<WardRecord & { province_slug: string; province_name: string }> = [];

  constructor() {
    this.seedCanTho();
  }

  private seedCanTho(): void {
    const now = Date.now();
    const iso = (offsetMins: number) => new Date(now + offsetMins * 60_000).toISOString();

    const seedStations: IoTStationAuthRecord[] = [
      {
        id: '10000000-0000-4000-8000-000000000001',
        station_code: 'CT-NK-01',
        name: 'Trạm IoT Bến Ninh Kiều — Hai Bà Trưng',
        ward_id: '20000000-0000-4000-8000-000000000001',
        road_name: 'Đường Hai Bà Trưng (gần cầu đi bộ Ninh Kiều)',
        lat: 10.0329,
        lng: 105.7885,
        warning_threshold_cm: 10,
        danger_threshold_cm: 20,
        critical_threshold_cm: 35,
        api_key_hash: sha256Hex('dev-iot-key-CT-NK-01'),
        hmac_secret_ref: 'IOT_HMAC_SECRET_DEFAULT',
        status: 'active',
      },
      {
        id: '10000000-0000-4000-8000-000000000002',
        station_code: 'CT-BT-02',
        name: 'Trạm IoT Cách Mạng Tháng 8 — Cầu Bình Thủy',
        ward_id: '20000000-0000-4000-8000-000000000005',
        road_name: 'Đường Cách Mạng Tháng 8 (đoạn gần cầu Bình Thủy)',
        lat: 10.0642,
        lng: 105.7634,
        warning_threshold_cm: 10,
        danger_threshold_cm: 20,
        critical_threshold_cm: 35,
        api_key_hash: sha256Hex('dev-iot-key-CT-BT-02'),
        hmac_secret_ref: 'IOT_HMAC_SECRET_DEFAULT',
        status: 'active',
      },
    ];
    for (const s of seedStations) this.iotStations.set(s.station_code, s);

    const seedIncidents: InternalIncident[] = [
      {
        id: '30000000-0000-4000-8000-000000000001',
        category: 'flood',
        severity: 3,
        title: 'Ngập sâu 41cm đường Cách Mạng Tháng 8 đoạn cầu Bình Thủy',
        description:
          'Nước triều cường sông Hậu dâng tràn mặt đường dài ~400m, nhiều xe tay ga chết máy. Xác thực từ cảm biến IoT CT-BT-02.',
        lat: 10.0642,
        lng: 105.7634,
        address_text: 'Đường Cách Mạng Tháng 8, Phường Bình Thủy, TP. Cần Thơ',
        ward_id: '20000000-0000-4000-8000-000000000005',
        image_url: null,
        image_path: null,
        image_purged_at: null,
        base_confidence: 98,
        confidence_score: 98,
        live_confidence_score: 98,
        confirmations_count: 14,
        denials_count: 0,
        status: 'active',
        source_type: 'iot_sensor',
        iot_station_id: '10000000-0000-4000-8000-000000000002',
        reporter_device_hash: 'system_iot_ct_bt_02',
        water_depth_cm: 41,
        last_confirmed_at: iso(-3),
        expires_at: iso(240),
        created_at: iso(-25),
      },
      {
        id: '30000000-0000-4000-8000-000000000002',
        category: 'flood',
        severity: 2,
        title: 'Ngập nửa bánh ngã tư Mậu Thân — Nguyễn Văn Cừ',
        description:
          'Nước dâng từ cống thoát nước khoảng 22–28cm, xe máy di chuyển sát dải phân cách giữa vẫn qua chậm được.',
        lat: 10.0398,
        lng: 105.7712,
        address_text: 'Ngã tư Mậu Thân - Nguyễn Văn Cừ, Phường Tân An, TP. Cần Thơ',
        ward_id: '20000000-0000-4000-8000-000000000002',
        image_url: null,
        image_path: null,
        image_purged_at: null,
        base_confidence: 84,
        confidence_score: 84,
        live_confidence_score: 84,
        confirmations_count: 7,
        denials_count: 0,
        status: 'active',
        source_type: 'community',
        iot_station_id: null,
        reporter_device_hash: 'seed_device_cantho_01',
        water_depth_cm: 25,
        last_confirmed_at: iso(-12),
        expires_at: iso(180),
        created_at: iso(-30),
      },
      {
        id: '30000000-0000-4000-8000-000000000003',
        category: 'flood',
        severity: 2,
        title: 'Ngập 26cm đường Hai Bà Trưng — Bến Ninh Kiều',
        description: 'Triều cường dâng tràn bờ kè Bến Ninh Kiều, nên đi vòng đường Ngô Quyền.',
        lat: 10.0329,
        lng: 105.7885,
        address_text: 'Đường Hai Bà Trưng, Phường Ninh Kiều, TP. Cần Thơ',
        ward_id: '20000000-0000-4000-8000-000000000001',
        image_url: null,
        image_path: null,
        image_purged_at: null,
        base_confidence: 96,
        confidence_score: 96,
        live_confidence_score: 96,
        confirmations_count: 11,
        denials_count: 0,
        status: 'active',
        source_type: 'iot_sensor',
        iot_station_id: '10000000-0000-4000-8000-000000000001',
        reporter_device_hash: 'system_iot_ct_nk_01',
        water_depth_cm: 26.5,
        last_confirmed_at: iso(-4),
        expires_at: iso(180),
        created_at: iso(-20),
      },
      {
        id: '30000000-0000-4000-8000-000000000004',
        category: 'flood',
        severity: 1,
        title: 'Ngập nhẹ 12cm đường Trần Hưng Đạo — Công viên Lưu Hữu Phước',
        description: 'Nước mấp mé lề đường, xe máy đi chậm qua bình thường.',
        lat: 10.0352,
        lng: 105.7811,
        address_text: 'Đường Trần Hưng Đạo, Phường Tân An, TP. Cần Thơ',
        ward_id: '20000000-0000-4000-8000-000000000002',
        image_url: null,
        image_path: null,
        image_purged_at: null,
        base_confidence: 65,
        confidence_score: 65,
        live_confidence_score: 65,
        confirmations_count: 3,
        denials_count: 0,
        status: 'active',
        source_type: 'community',
        iot_station_id: null,
        reporter_device_hash: 'seed_device_cantho_03',
        water_depth_cm: 12,
        last_confirmed_at: iso(-18),
        expires_at: iso(150),
        created_at: iso(-32),
      },
      {
        id: '30000000-0000-4000-8000-000000000005',
        category: 'roadwork',
        severity: 2,
        title: 'Rào chắn nâng cấp cống thoát nước đường Trần Việt Châu',
        description: 'Thi công hộp cống chiếm 1/2 mặt đường, giờ cao điểm dễ ùn tắc.',
        lat: 10.0445,
        lng: 105.7768,
        address_text: 'Đường Trần Việt Châu, Phường Cái Khế, TP. Cần Thơ',
        ward_id: '20000000-0000-4000-8000-000000000003',
        image_url: null,
        image_path: null,
        image_purged_at: null,
        base_confidence: 88,
        confidence_score: 88,
        live_confidence_score: 88,
        confirmations_count: 6,
        denials_count: 0,
        status: 'active',
        source_type: 'official',
        iot_station_id: null,
        reporter_device_hash: 'seed_official_cantho',
        water_depth_cm: null,
        last_confirmed_at: iso(-40),
        expires_at: iso(1440),
        created_at: iso(-120),
      },
    ];
    for (const inc of seedIncidents) this.incidents.set(inc.id, inc);

    const seedProviders: InternalProvider[] = [
      {
        id: '40000000-0000-4000-8000-000000000001',
        slug: 'cuu-ho-xe-ngap-chu-tu-ninh-kieu',
        display_name: 'Đội Cứu Hộ Xe Ngập Chú Tư — Ninh Kiều 24/7',
        owner_name: 'Nguyễn Văn Tư',
        service_category: 'flood_rescue',
        secondary_categories: ['locksmith'],
        address_text: '112 Đường 30 Tháng 4, Phường Ninh Kiều, TP. Cần Thơ',
        lat: 10.0312,
        lng: 105.7815,
        service_radius_km: 5,
        price_min: 50000,
        price_max: 180000,
        price_unit: 'VNĐ/lượt',
        price_note: 'Sấy bugi, xả nước pô 50k–80k; thay nhớt chính hãng 120k–180k.',
        phone_encrypted:
          'v1:9fc707d547680c39afb2130e:9976b69015853b280191331d66cdd6b4:1efff3a9a8878c2fe6e6',
        phone_masked: '0907 *** 101',
        zalo_enabled: true,
        is_24_7: true,
        operating_hours: '24/7 (Trực cả đêm triều cường)',
        is_verified: true,
        subscription_tier: 'verified_pro',
        rating_avg: 4.92,
        reviews_count: 47,
        total_calls: 168,
        response_time_mins: 12,
        status: 'active',
      },
      {
        id: '40000000-0000-4000-8000-000000000002',
        slug: 'tho-dien-nuoc-anh-hai-tan-an',
        display_name: 'Tổ Thợ Điện Nước An Toàn Anh Hai',
        owner_name: 'Lê Hoàng Hải',
        service_category: 'plumbing_electrical',
        secondary_categories: ['home_waterproofing'],
        address_text: '68 Đường Mậu Thân, Phường Tân An, TP. Cần Thơ',
        lat: 10.0381,
        lng: 105.7749,
        service_radius_km: 5,
        price_min: 100000,
        price_max: 350000,
        price_unit: 'VNĐ/ca',
        price_note: 'Khắc phục chập điện mùa ngập, thay CB chống giật, sửa máy bơm.',
        phone_encrypted:
          'v1:dca9fb77ac549605cb6f1ce5:645b9de2530ed2f42f5a35271e14f635:9fa41e2815f409ad8f80',
        phone_masked: '0918 *** 303',
        zalo_enabled: true,
        is_24_7: true,
        operating_hours: '06:00 - 23:30 (Hỗ trợ khẩn cấp 24/7)',
        is_verified: true,
        subscription_tier: 'verified_pro',
        rating_avg: 4.9,
        reviews_count: 39,
        total_calls: 112,
        response_time_mins: 18,
        status: 'active',
      },
      {
        id: '40000000-0000-4000-8000-000000000003',
        slug: 'tho-khoa-24h-ninh-kieu-smartkey',
        display_name: 'Thợ Khóa 24/7 Ninh Kiều — Smartkey & Cửa Cuốn',
        owner_name: 'Huỳnh Quốc Bảo',
        service_category: 'locksmith',
        secondary_categories: [],
        address_text: '84 Lý Tự Trọng, Phường Tân An, TP. Cần Thơ',
        lat: 10.0358,
        lng: 105.7841,
        service_radius_km: 5,
        price_min: 80000,
        price_max: 300000,
        price_unit: 'VNĐ/lần',
        price_note: 'Mở khóa không phá ổ 80k–150k, làm lại Smartkey xe máy trong 15 phút.',
        phone_encrypted:
          'v1:54c11923b464082245c3ca57:be60b8fcfc8a28b8e9b49b7b746495fe:09bb013e1f77599fa781',
        phone_masked: '0977 *** 505',
        zalo_enabled: true,
        is_24_7: true,
        operating_hours: '24/7',
        is_verified: true,
        subscription_tier: 'verified_pro',
        rating_avg: 4.95,
        reviews_count: 52,
        total_calls: 189,
        response_time_mins: 10,
        status: 'active',
      },
      {
        id: '40000000-0000-4000-8000-000000000004',
        slug: 'nha-thuoc-truc-dem-ninh-kieu',
        display_name: 'Nhà Thuốc Trực Đêm 24h — Đường Nguyễn Trãi',
        owner_name: 'DS. Trần Ngọc Mai',
        service_category: 'night_pharmacy',
        secondary_categories: [],
        address_text: '42 Nguyễn Trãi, Phường Ninh Kiều, TP. Cần Thơ',
        lat: 10.0338,
        lng: 105.7862,
        service_radius_km: 5,
        price_min: 15000,
        price_max: 500000,
        price_unit: 'VNĐ/đơn',
        price_note: 'Trực dược sĩ 24/7, thuốc cảm mưa, sơ cứu & sát trùng lội nước.',
        phone_encrypted:
          'v1:cab0bcfe7dceb6446d6f077a:2a653586e2c63b7aba91b8fbc1f4c3a8:7d73445da84b0cd85ea6',
        phone_masked: '0949 *** 909',
        zalo_enabled: true,
        is_24_7: true,
        operating_hours: 'Mở cửa 24/7',
        is_verified: true,
        subscription_tier: 'hyperlocal_ads',
        rating_avg: 4.94,
        reviews_count: 63,
        total_calls: 210,
        response_time_mins: 10,
        status: 'active',
      },
      {
        id: '40000000-0000-4000-8000-000000000005',
        slug: 'dien-lanh-thanh-dat-cai-khe',
        display_name: 'Điện Lạnh Thành Đạt Cần Thơ',
        owner_name: 'Phạm Thành Đạt',
        service_category: 'ac_repair',
        secondary_categories: ['plumbing_electrical'],
        address_text: '19 Trần Phú, Phường Cái Khế, TP. Cần Thơ',
        lat: 10.0448,
        lng: 105.7852,
        service_radius_km: 6,
        price_min: 150000,
        price_max: 450000,
        price_unit: 'VNĐ/máy',
        price_note: 'Vệ sinh máy lạnh 150k/bộ, kiểm tra rò gas miễn phí, bảo hành 6 tháng.',
        phone_encrypted:
          'v1:9cc13790b026176e81661dd1:3d404f3c56d013dff69408f8d2bc4f3a:a3dbf531f5006879b0f4',
        phone_masked: '0907 *** 404',
        zalo_enabled: true,
        is_24_7: false,
        operating_hours: '07:30 - 20:30',
        is_verified: true,
        subscription_tier: 'verified_basic',
        rating_avg: 4.8,
        reviews_count: 26,
        total_calls: 73,
        response_time_mins: 25,
        status: 'active',
      },
      {
        id: '40000000-0000-4000-8000-000000000006',
        slug: 'thong-cong-sach-tay-do',
        display_name: 'Dịch Vụ Thông Cống & Hút Hầm Cầu Tây Đô',
        owner_name: 'Võ Minh Quân',
        service_category: 'drain_septic',
        secondary_categories: [],
        address_text: '156 Đường 3 Tháng 2, Phường An Bình, TP. Cần Thơ',
        lat: 10.0192,
        lng: 105.7641,
        service_radius_km: 8,
        price_min: 200000,
        price_max: 750000,
        price_unit: 'VNĐ/lượt',
        price_note: 'Máy lò xo không đục phá, xử lý trào ngược cống triều cường.',
        phone_encrypted:
          'v1:d24370cf5b3602c666b6453f:618c0056b202aea88be42a5194e3274d:730bab4f0cacad46b09f',
        phone_masked: '0913 *** 606',
        zalo_enabled: true,
        is_24_7: true,
        operating_hours: '06:00 - 22:00 (Khẩn cấp 24/7)',
        is_verified: true,
        subscription_tier: 'verified_basic',
        rating_avg: 4.76,
        reviews_count: 19,
        total_calls: 64,
        response_time_mins: 25,
        status: 'active',
      },
      {
        id: '40000000-0000-4000-8000-000000000007',
        slug: 'dai-ly-gas-nuoc-uong-hung-phu',
        display_name: 'Đại Lý Gas An Toàn & Nước Tinh Khiết Hưng Phú',
        owner_name: 'Nguyễn Thị Hồng',
        service_category: 'gas_water_delivery',
        secondary_categories: [],
        address_text: 'KDC Nam Long, Phường Hưng Phú, TP. Cần Thơ',
        lat: 10.0195,
        lng: 105.7901,
        service_radius_km: 4,
        price_min: 25000,
        price_max: 440000,
        price_unit: 'VNĐ/bình',
        price_note: 'Giao nước 20L trong 15 phút; đổi gas chính hãng kiểm tra van dây.',
        phone_encrypted:
          'v1:87c1faf430ff9dec5aab38f6:1f61e7101d47421b5f77b3b246b3f2c1:17d45685077a5766d1ef',
        phone_masked: '0909 *** 707',
        zalo_enabled: true,
        is_24_7: false,
        operating_hours: '06:30 - 21:00',
        is_verified: true,
        subscription_tier: 'hyperlocal_ads',
        rating_avg: 4.88,
        reviews_count: 41,
        total_calls: 145,
        response_time_mins: 15,
        status: 'active',
      },
      {
        id: '40000000-0000-4000-8000-000000000008',
        slug: 'chong-dot-nang-nen-can-tho',
        display_name: 'Đội Sửa Nhà, Chống Dột & Gờ Chắn Triều Miền Tây',
        owner_name: 'Đặng Văn Long',
        service_category: 'home_waterproofing',
        secondary_categories: ['plumbing_electrical'],
        address_text: '92 Quốc lộ 1A, Phường Cái Răng, TP. Cần Thơ',
        lat: 10.0056,
        lng: 105.7621,
        service_radius_km: 10,
        price_min: 300000,
        price_max: 2200000,
        price_unit: 'VNĐ/hạng mục',
        price_note: 'Chống dột mái tôn, lắp cửa chắn triều cường tháo lắp nhanh.',
        phone_encrypted:
          'v1:9867bf5a2770c3fe1cfe1281:c08b659a88a9c3af35d9a7aa30d4800b:7f063f2f7c1de734ae31',
        phone_masked: '0938 *** 808',
        zalo_enabled: true,
        is_24_7: false,
        operating_hours: '07:00 - 19:00',
        is_verified: true,
        subscription_tier: 'verified_basic',
        rating_avg: 4.82,
        reviews_count: 15,
        total_calls: 48,
        response_time_mins: 35,
        status: 'active',
      },
    ];
    for (const p of seedProviders) this.providers.set(p.id, p);

    this.wards.push(
      {
        id: '20000000-0000-4000-8000-000000000001',
        province_id: '00000000-0000-4000-8000-000000000001',
        province_slug: 'can-tho',
        province_name: 'TP. Cần Thơ',
        code: 'CT-NK-01',
        slug: 'phuong-ninh-kieu',
        name: 'Phường Ninh Kiều',
        ward_type: 'Phường',
        legacy_names: ['Phường Tân An (cũ)', 'Phường Thới Bình', 'Phường Xuân Khánh'],
        legacy_district: 'Quận Ninh Kiều (cũ)',
        merger_note: 'Trung tâm Bến Ninh Kiều – Tân An – Xuân Khánh – Thới Bình.',
        center_lat: 10.0342,
        center_lng: 105.7876,
        flood_risk_level: 3,
        emergency_contacts: [
          { label: 'Điện lực Ninh Kiều (EVNSPC)', phone: '19001006' },
          { label: 'Cấp nước Cần Thơ', phone: '02923821711' },
        ],
      },
      {
        id: '20000000-0000-4000-8000-000000000002',
        province_id: '00000000-0000-4000-8000-000000000001',
        province_slug: 'can-tho',
        province_name: 'TP. Cần Thơ',
        code: 'CT-NK-02',
        slug: 'phuong-tan-an',
        name: 'Phường Tân An',
        ward_type: 'Phường',
        legacy_names: ['Phường An Cư', 'Phường An Nghiệp', 'Phường An Hội', 'Phường An Hòa'],
        legacy_district: 'Quận Ninh Kiều (cũ)',
        merger_note: 'Quy đổi từ Phường An Cư, An Nghiệp, An Hội, An Hòa (Mậu Thân – Trần Hưng Đạo).',
        center_lat: 10.0368,
        center_lng: 105.7782,
        flood_risk_level: 3,
        emergency_contacts: [{ label: 'Điện lực Ninh Kiều', phone: '19001006' }],
      },
      {
        id: '20000000-0000-4000-8000-000000000005',
        province_id: '00000000-0000-4000-8000-000000000001',
        province_slug: 'can-tho',
        province_name: 'TP. Cần Thơ',
        code: 'CT-BT-01',
        slug: 'phuong-binh-thuy',
        name: 'Phường Bình Thủy',
        ward_type: 'Phường',
        legacy_names: ['Phường Bình Thủy (cũ)', 'Phường Bùi Hữu Nghĩa', 'Phường An Thới'],
        legacy_district: 'Quận Bình Thủy (cũ)',
        merger_note: 'Trục Cách Mạng Tháng 8 — cầu Bình Thủy thường ngập khi triều vượt BĐ III.',
        center_lat: 10.0685,
        center_lng: 105.7589,
        flood_risk_level: 3,
        emergency_contacts: [{ label: 'Điện lực Bình Thủy', phone: '19001006' }],
      },
    );
  }

  async pingHealth(): Promise<{ ok: boolean; latencyMs: number; mode: 'demo' }> {
    return { ok: true, latencyMs: 1, mode: 'demo' };
  }

  async getNearbyIncidents(query: NearbyIncidentsQuery): Promise<IncidentPublicRecord[]> {
    const now = new Date();
    const results: IncidentPublicRecord[] = [];

    for (const item of this.incidents.values()) {
      if (item.status !== 'active') continue;
      if (new Date(item.expires_at).getTime() <= now.getTime()) continue;
      if (query.category && item.category !== query.category) continue;

      const dist = calculateDistanceMeters(query.lat, query.lng, item.lat, item.lng);
      if (dist > query.radiusMeters) continue;

      const liveScore = calculateDecayedConfidence({
        baseConfidence: item.base_confidence,
        lastConfirmedAt: item.last_confirmed_at,
        now,
        category: item.category,
        severity: item.severity,
      });

      if (liveScore < CONFIDENCE_THRESHOLDS.MIN_VISIBLE) continue;

      results.push({
        id: item.id,
        category: item.category,
        severity: item.severity,
        title: item.title,
        description: item.description,
        lat: item.lat,
        lng: item.lng,
        address_text: item.address_text,
        ward_id: item.ward_id,
        image_url: item.image_url,
        confidence_score: item.confidence_score,
        live_confidence_score: liveScore,
        confirmations_count: item.confirmations_count,
        denials_count: item.denials_count,
        status: item.status,
        source_type: item.source_type,
        water_depth_cm: item.water_depth_cm,
        distance_meters: dist,
        last_confirmed_at: item.last_confirmed_at,
        expires_at: item.expires_at,
        created_at: item.created_at,
      });
    }

    return results.sort(
      (a, b) =>
        b.severity - a.severity ||
        b.live_confidence_score - a.live_confidence_score ||
        (a.distance_meters ?? 0) - (b.distance_meters ?? 0),
    );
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
    const nowIso = new Date().toISOString();
    const id = crypto.randomUUID();
    const created: InternalIncident = {
      id,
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
      image_purged_at: null,
      base_confidence: input.baseConfidence,
      confidence_score: input.baseConfidence,
      live_confidence_score: input.baseConfidence,
      confirmations_count: 1,
      denials_count: 0,
      status: 'active',
      source_type: input.sourceType ?? 'community',
      iot_station_id: input.iotStationId ?? null,
      reporter_device_hash: input.deviceHash,
      water_depth_cm: input.waterDepthCm ?? null,
      last_confirmed_at: nowIso,
      expires_at: input.expiresAt,
      created_at: nowIso,
    };
    this.incidents.set(id, created);
    return created;
  }

  async confirmIncident(
    incidentId: string,
    input: ConfirmIncidentInput,
  ): Promise<ConfirmIncidentResult> {
    const inc = this.incidents.get(incidentId);
    if (!inc) {
      throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Không tìm thấy điểm sự cố.');
    }
    if (inc.status !== 'active') {
      throw new AppError(400, 'INCIDENT_NOT_ACTIVE', 'Điểm sự cố này đã kết thúc hoặc đã rút nước.');
    }

    const voteKey = `${incidentId}:${input.deviceHash}`;
    if (this.votes.has(voteKey)) {
      throw new AppError(409, 'ALREADY_VOTED', 'Thiết bị của bạn đã xác nhận điểm sự cố này rồi.');
    }

    const dist =
      input.voterLat !== undefined && input.voterLng !== undefined
        ? calculateDistanceMeters(inc.lat, inc.lng, input.voterLat, input.voterLng)
        : null;

    const prev = inc.confidence_score;
    const outcome = applyConsensusVote({
      baseConfidence: inc.base_confidence,
      lastConfirmedAt: inc.last_confirmed_at,
      category: inc.category,
      severity: inc.severity,
      voteType: input.voteType,
      distanceMeters: dist,
    });

    this.votes.add(voteKey);
    inc.base_confidence = outcome.newConfidence;
    inc.confidence_score = outcome.newConfidence;
    inc.live_confidence_score = outcome.newConfidence;
    inc.status = outcome.nextStatus;
    if (input.voteType === 'confirm') {
      inc.confirmations_count += 1;
      inc.last_confirmed_at = new Date().toISOString();
      if (outcome.shouldExtendExpiry) {
        const minExpiry = Date.now() + 60 * 60_000;
        inc.expires_at = new Date(
          Math.max(new Date(inc.expires_at).getTime(), minExpiry),
        ).toISOString();
      }
    } else {
      inc.denials_count += 1;
    }

    return {
      incident_id: inc.id,
      previous_score: prev,
      new_confidence_score: inc.confidence_score,
      new_status: inc.status,
      confirmations_count: inc.confirmations_count,
      denials_count: inc.denials_count,
      applied_weight: outcome.weight,
      distance_meters: dist,
    };
  }

  async getNearbyProviders(query: NearbyProvidersQuery): Promise<ProviderPublicRecord[]> {
    const tierOrder: Record<ProviderPublicRecord['subscription_tier'], number> = {
      hyperlocal_ads: 1,
      verified_pro: 2,
      verified_basic: 3,
      free: 4,
    };

    const items: ProviderPublicRecord[] = [];
    for (const p of this.providers.values()) {
      if (p.status !== 'active') continue;
      if (query.verifiedOnly && !p.is_verified) continue;
      if (
        query.category &&
        p.service_category !== query.category &&
        !p.secondary_categories.includes(query.category)
      ) {
        continue;
      }
      const dist = calculateDistanceMeters(query.lat, query.lng, p.lat, p.lng);
      if (dist > query.radiusMeters) continue;

      const { phone_encrypted: _secret, status: _st, ...safeProvider } = p;
      items.push({ ...safeProvider, distance_meters: dist });
    }

    return items
      .sort(
        (a, b) =>
          tierOrder[a.subscription_tier] - tierOrder[b.subscription_tier] ||
          Number(b.is_verified) - Number(a.is_verified) ||
          (a.distance_meters ?? 0) - (b.distance_meters ?? 0),
      )
      .slice(0, query.limit);
  }

  async getProviderSensitiveById(providerId: string): Promise<ProviderSensitiveRecord | null> {
    const p = this.providers.get(providerId);
    if (!p) return null;
    return {
      id: p.id,
      display_name: p.display_name,
      phone_encrypted: p.phone_encrypted,
      zalo_enabled: p.zalo_enabled,
      status: p.status,
    };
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
    const id = crypto.randomUUID();
    this.callSessions.set(id, {
      id,
      provider_id: params.providerId,
      device_hash: params.deviceHash,
      review_token_hash: params.reviewTokenHash,
      review_submitted: false,
      expires_at: params.expiresAt,
    });
    const p = this.providers.get(params.providerId);
    if (p) p.total_calls += 1;
    return { id };
  }

  async getCallSessionById(sessionId: string): Promise<CallSessionRecord | null> {
    return this.callSessions.get(sessionId) ?? null;
  }

  async createVerifiedReview(
    providerId: string,
    input: CreateReviewInput,
  ): Promise<ProviderReviewRecord> {
    const session = this.callSessions.get(input.callSessionId);
    if (session) session.review_submitted = true;

    const record: ProviderReviewRecord = {
      id: crypto.randomUUID(),
      provider_id: providerId,
      rating: input.rating,
      price_fairness: input.priceFairness,
      arrived_on_time: input.arrivedOnTime,
      actual_price_paid: input.actualPricePaid ?? null,
      comment: input.comment,
      is_verified_call: true,
      created_at: new Date().toISOString(),
    };

    const existing = this.reviews.get(providerId) ?? [];
    existing.unshift(record);
    this.reviews.set(providerId, existing);

    const provider = this.providers.get(providerId);
    if (provider) {
      const totalScore = provider.rating_avg * provider.reviews_count + input.rating;
      provider.reviews_count += 1;
      provider.rating_avg = Math.round((totalScore / provider.reviews_count) * 100) / 100;
    }

    return record;
  }

  async getProviderReviews(providerId: string, limit = 15): Promise<ProviderReviewRecord[]> {
    return (this.reviews.get(providerId) ?? []).slice(0, limit);
  }

  async getIoTStationByCode(stationCode: string): Promise<IoTStationAuthRecord | null> {
    return this.iotStations.get(stationCode) ?? null;
  }

  async recordIoTReadingAndSyncIncident(params: {
    station: IoTStationAuthRecord;
    payload: IoTIngestInput;
    computedSeverity: 0 | 1 | 2 | 3;
  }): Promise<{ readingRecorded: boolean; incidentId: string | null }> {
    const existing = Array.from(this.incidents.values()).find(
      (i) => i.iot_station_id === params.station.id && i.status === 'active',
    );
    if (params.computedSeverity === 0) {
      if (existing) existing.status = 'resolved';
      return { readingRecorded: true, incidentId: null };
    }

    if (existing) {
      existing.severity = params.computedSeverity;
      existing.water_depth_cm = params.payload.waterLevelCm;
      existing.base_confidence = 98;
      existing.confidence_score = 98;
      existing.last_confirmed_at = new Date().toISOString();
      return { readingRecorded: true, incidentId: existing.id };
    }

    const created = await this.createIncident({
      category: 'flood',
      severity: params.computedSeverity,
      title: `Cảm biến đo ngập ${params.payload.waterLevelCm}cm tại ${params.station.road_name}`,
      description: `Trạm IoT ${params.station.station_code}`,
      lat: params.station.lat,
      lng: params.station.lng,
      addressText: params.station.road_name,
      deviceHash: `iot_station_${params.station.station_code}`,
      baseConfidence: 98,
      expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
      sourceType: 'iot_sensor',
      iotStationId: params.station.id,
      waterDepthCm: params.payload.waterLevelCm,
    });
    return { readingRecorded: true, incidentId: created.id };
  }

  async purgeExpiredIncidentImages(ttlDays: number): Promise<PurgeExpiredResult> {
    const cutoff = Date.now() - ttlDays * 86_400_000;
    let purgedImagesCount = 0;
    let expiredIncidentsMarked = 0;
    const now = Date.now();

    for (const inc of this.incidents.values()) {
      if (inc.image_path && !inc.image_purged_at && new Date(inc.created_at).getTime() < cutoff) {
        inc.image_url = null;
        inc.image_purged_at = new Date().toISOString();
        purgedImagesCount += 1;
      }
      if (inc.status === 'active' && new Date(inc.expires_at).getTime() < now) {
        inc.status = 'expired';
        expiredIncidentsMarked += 1;
      }
    }

    return { purgedImagesCount, expiredIncidentsMarked, failedDeletions: 0 };
  }

  async createPartnerLead(params: {
    input: CreatePartnerLeadInput;
    phoneEncrypted: string;
    phoneMasked: string;
    leadScore: number;
    leadTier: 'hot' | 'warm' | 'cold';
  }): Promise<{ id: string; leadScore: number; leadTier: 'hot' | 'warm' | 'cold' }> {
    return {
      id: crypto.randomUUID(),
      leadScore: params.leadScore,
      leadTier: params.leadTier,
    };
  }

  async searchWards(
    query: string,
    provinceSlug?: string,
  ): Promise<Array<WardRecord & { province_slug: string; province_name: string }>> {
    const q = query.trim().toLowerCase();
    return this.wards.filter((w) => {
      if (provinceSlug && w.province_slug !== provinceSlug) return false;
      if (!q) return true;
      return [w.name, w.slug, w.legacy_district ?? '', ...w.legacy_names, w.merger_note ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }
}
