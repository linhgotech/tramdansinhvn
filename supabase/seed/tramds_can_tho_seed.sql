-- ============================================================================
-- TRẠM DÂN SINH V3.0 — SEED DATA TP. CẦN THƠ (NINH KIỀU • BÌNH THỦY • CÁI RĂNG)
-- All 10 provider phones are AES-256-GCM encrypted using the default dev key
-- (replace via Admin/Partner portal in production with your own PHONE_ENCRYPTION_KEY).
-- ============================================================================

-- 1. Seed key locations (TP. Cần Thơ wards + major Vietnam provinces)
INSERT INTO public.tramds_locations (province_code, province_slug, province_name, ward_slug, ward_name, location, is_phase1_launch)
VALUES
  ('CT', 'can-tho', 'TP. Cần Thơ', 'phuong-ninh-kieu', 'Phường Ninh Kiều', ST_SetSRID(ST_MakePoint(105.7876, 10.0342), 4326)::GEOGRAPHY, TRUE),
  ('CT', 'can-tho', 'TP. Cần Thơ', 'phuong-cai-khe', 'Phường Cái Khế', ST_SetSRID(ST_MakePoint(105.7892, 10.0458), 4326)::GEOGRAPHY, TRUE),
  ('CT', 'can-tho', 'TP. Cần Thơ', 'phuong-tan-an', 'Phường Tân An', ST_SetSRID(ST_MakePoint(105.7815, 10.0308), 4326)::GEOGRAPHY, TRUE),
  ('CT', 'can-tho', 'TP. Cần Thơ', 'phuong-hung-loi', 'Phường Hưng Lợi', ST_SetSRID(ST_MakePoint(105.7689, 10.0172), 4326)::GEOGRAPHY, TRUE),
  ('CT', 'can-tho', 'TP. Cần Thơ', 'phuong-binh-thuy', 'Phường Bình Thủy', ST_SetSRID(ST_MakePoint(105.7554, 10.0642), 4326)::GEOGRAPHY, TRUE),
  ('CT', 'can-tho', 'TP. Cần Thơ', 'phuong-cai-rang', 'Phường Cái Răng', ST_SetSRID(ST_MakePoint(105.7745, 9.9994), 4326)::GEOGRAPHY, TRUE),
  ('HCM', 'ho-chi-minh', 'TP. Hồ Chí Minh', 'trung-tam', 'Trung tâm TP.HCM', ST_SetSRID(ST_MakePoint(106.7009, 10.7769), 4326)::GEOGRAPHY, FALSE),
  ('HN', 'ha-noi', 'TP. Hà Nội', 'trung-tam', 'Trung tâm Hà Nội', ST_SetSRID(ST_MakePoint(105.8542, 21.0285), 4326)::GEOGRAPHY, FALSE),
  ('DN', 'da-nang', 'TP. Đà Nẵng', 'trung-tam', 'Trung tâm Đà Nẵng', ST_SetSRID(ST_MakePoint(108.2022, 16.0544), 4326)::GEOGRAPHY, FALSE)
ON CONFLICT (province_code, ward_slug) DO NOTHING;

-- 2. Seed 6 Transparent Price Shields for TP. Cần Thơ
INSERT INTO public.tramds_price_shields (id, province_code, category, service_label, min_price_vnd, max_price_vnd, unit_label)
VALUES
  ('31000000-0000-4000-8000-000000000001', 'CT', 'vehicle_rescue', 'Vá vỏ lưu động / Kích bình / Cứu hộ xe ngập', 50000, 180000, 'VNĐ / lượt nội ô Cần Thơ'),
  ('31000000-0000-4000-8000-000000000002', 'CT', 'electrical_ac', 'Kiểm tra chập điện, ống nước & sửa máy lạnh', 100000, 350000, 'VNĐ / công sửa cơ bản'),
  ('31000000-0000-4000-8000-000000000003', 'CT', 'lock_drain', 'Mở khóa cửa / Smartkey / Thông cống cơ bản', 80000, 300000, 'VNĐ / lần xử lý'),
  ('31000000-0000-4000-8000-000000000004', 'CT', 'night_medical', 'Giao thuốc đêm / Hỗ trợ y tế cơ bản tại nhà', 30000, 250000, 'VNĐ / đơn hoặc lượt'),
  ('31000000-0000-4000-8000-000000000005', 'CT', 'gas_water_urgent', 'Đổi bình gas 12kg / Giao nước bình 20L gấp', 40000, 420000, 'VNĐ / bình giao tận nơi'),
  ('31000000-0000-4000-8000-000000000006', 'CT', 'home_handyman', 'Sửa vặt, khoan treo, chống dột từ Micro-Pro', 70000, 250000, 'VNĐ / công tại nhà')
ON CONFLICT (province_code, category) DO UPDATE SET
  min_price_vnd = EXCLUDED.min_price_vnd,
  max_price_vnd = EXCLUDED.max_price_vnd,
  service_label = EXCLUDED.service_label,
  updated_at = NOW();

-- 3. Seed 10 Providers in TP. Cần Thơ (Fixed Anchors + Micro-Pros across Ninh Kiều, Bình Thủy, Cái Răng)
INSERT INTO public.tramds_providers (
  id, display_name, provider_type, categories, province_code, address_text, location,
  service_radius_m, is_on_duty, is_verified, cccd_verified_at,
  trust_score, acceptance_rate, median_eta_min, jobs_completed_nearby,
  phone_masked, phone_encrypted
) VALUES
  (
    '32000000-0000-4000-8000-000000000001',
    'Trạm Cứu Hộ Xe Tây Đô 24/7',
    'fixed_anchor',
    ARRAY['vehicle_rescue'],
    'CT',
    '118 Đường 30 Tháng 4, Ninh Kiều, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7832, 10.0315), 4326)::GEOGRAPHY,
    5000, TRUE, TRUE, NOW() - INTERVAL '45 days',
    95, 0.940, 8, 42,
    '0907 *** 101',
    'v1:a1b2c3d4e5f60708090a0b10:1c91f0730668a3da18cbc51adc3de4be:df2fe42b8e79ee9569e4'
  ),
  (
    '32000000-0000-4000-8000-000000000002',
    'Anh Hùng Micro-Pro Vá Vỏ Mậu Thân',
    'micro_pro',
    ARRAY['vehicle_rescue', 'home_handyman'],
    'CT',
    'Hẻm 51 Mậu Thân, Ninh Kiều, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7765, 10.0378), 4326)::GEOGRAPHY,
    4000, TRUE, TRUE, NOW() - INTERVAL '20 days',
    91, 0.910, 7, 29,
    '0907 *** 202',
    'v1:a1b2c3d4e5f60708090a0b11:efdd76c1766bf00d0e0c24e8774c64ee:feb041efb03172a38930'
  ),
  (
    '32000000-0000-4000-8000-000000000003',
    'Tổ Cứu Hộ Cầu Đầu Sấu — Cái Răng',
    'fixed_anchor',
    ARRAY['vehicle_rescue'],
    'CT',
    'Quốc lộ 1A gần Cầu Đầu Sấu, Cái Răng, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7720, 10.0048), 4326)::GEOGRAPHY,
    6000, TRUE, TRUE, NOW() - INTERVAL '60 days',
    89, 0.880, 11, 34,
    '0907 *** 303',
    'v1:a1b2c3d4e5f60708090a0b12:462c2c0c5e96bee885a9eed933f887ea:36df7b5ff9fab36436a7'
  ),
  (
    '32000000-0000-4000-8000-000000000004',
    'Điện Nước & Điện Lạnh Minh Khôi',
    'fixed_anchor',
    ARRAY['electrical_ac', 'home_handyman'],
    'CT',
    '42 Nguyễn Văn Cừ, Ninh Kiều, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7748, 10.0369), 4326)::GEOGRAPHY,
    5000, TRUE, TRUE, NOW() - INTERVAL '50 days',
    93, 0.920, 12, 38,
    '0907 *** 404',
    'v1:a1b2c3d4e5f60708090a0b13:ec3deade3014a766da936e8bd262d362:4dfd053e0c141b6e432c'
  ),
  (
    '32000000-0000-4000-8000-000000000005',
    'Chú Ba Điện Lạnh Bình Thủy (Micro-Pro)',
    'micro_pro',
    ARRAY['electrical_ac'],
    'CT',
    '210 Cách Mạng Tháng 8, Bình Thủy, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7640, 10.0562), 4326)::GEOGRAPHY,
    5500, TRUE, TRUE, NOW() - INTERVAL '18 days',
    88, 0.870, 14, 19,
    '0907 *** 505',
    'v1:a1b2c3d4e5f60708090a0b14:06e49cc6a7bcae56176f35097bef4210:7d934ea8891531f27445'
  ),
  (
    '32000000-0000-4000-8000-000000000006',
    'Khóa Smartkey & Thông Cống Tấn Phát',
    'fixed_anchor',
    ARRAY['lock_drain'],
    'CT',
    '85 Trần Hưng Đạo, Ninh Kiều, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7819, 10.0361), 4326)::GEOGRAPHY,
    5000, TRUE, TRUE, NOW() - INTERVAL '38 days',
    92, 0.900, 9, 27,
    '0907 *** 606',
    'v1:a1b2c3d4e5f60708090a0b15:cb7121f3cee5a242c2730fdc6fd2aa1b:18cfc239e05b4eb7082c'
  ),
  (
    '32000000-0000-4000-8000-000000000007',
    'Nhà Thuốc Trực Đêm Hòa Bình 24H',
    'fixed_anchor',
    ARRAY['night_medical'],
    'CT',
    '64 Đại Lộ Hòa Bình, Ninh Kiều, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7864, 10.0338), 4326)::GEOGRAPHY,
    5000, TRUE, TRUE, NOW() - INTERVAL '90 days',
    96, 0.960, 10, 54,
    '0907 *** 707',
    'v1:a1b2c3d4e5f60708090a0b16:3b04d5dc5589fdff294c4ade0c9053e5:d2db28a4d7367707482e'
  ),
  (
    '32000000-0000-4000-8000-000000000008',
    'Đại Lý Gas & Nước Suối An Tâm Cái Khế',
    'fixed_anchor',
    ARRAY['gas_water_urgent'],
    'CT',
    '19 Trần Phú, Cái Khế, Ninh Kiều, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7895, 10.0442), 4326)::GEOGRAPHY,
    4500, TRUE, TRUE, NOW() - INTERVAL '40 days',
    90, 0.930, 9, 46,
    '0907 *** 808',
    'v1:a1b2c3d4e5f60708090a0b17:55d01501233de25187cc4a6985b4d65d:f4c091d0e8aa19014794'
  ),
  (
    '32000000-0000-4000-8000-000000000009',
    'Anh Tuấn Micro-Pro Sửa Vặt Hưng Lợi',
    'micro_pro',
    ARRAY['home_handyman', 'electrical_ac', 'lock_drain'],
    'CT',
    'Đường 3 Tháng 2, Hưng Lợi, Ninh Kiều, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7705, 10.0228), 4326)::GEOGRAPHY,
    4500, TRUE, TRUE, NOW() - INTERVAL '14 days',
    87, 0.890, 11, 16,
    '0907 *** 909',
    'v1:a1b2c3d4e5f60708090a0b18:d5e1991e9d47d523caaebae89c34a6c1:9755e5ed1028da5ce607'
  ),
  (
    '32000000-0000-4000-8000-000000000010',
    'Tiệm Sửa Khóa Chú Tư (Chờ duyệt CCCD)',
    'micro_pro',
    ARRAY['lock_drain', 'home_handyman'],
    'CT',
    'KDC 586, Phú Thứ, Cái Răng, TP. Cần Thơ',
    ST_SetSRID(ST_MakePoint(105.7922, 9.9982), 4326)::GEOGRAPHY,
    4000, FALSE, FALSE, NULL,
    72, 0.850, 15, 0,
    '0939 *** 233',
    'v1:a1b2c3d4e5f60708090a0b19:15729fcd569f7016487ecd5571a41e5c:35aec9b5eead29240c51'
  )
ON CONFLICT (id) DO NOTHING;

-- 4. Seed sample Demand Gaps & Security Disputes for Bento Admin Dashboard
INSERT INTO public.tramds_demand_gaps (id, location, province_code, category, raw_need, resolved)
VALUES
  ('34000000-0000-4000-8000-000000000001', ST_SetSRID(ST_MakePoint(105.7521, 10.0688), 4326)::GEOGRAPHY, 'CT', 'night_medical', 'Cần mua thuốc hạ sốt cho bé sau 23h khu vực Bình Thủy', FALSE),
  ('34000000-0000-4000-8000-000000000002', ST_SetSRID(ST_MakePoint(105.7885, 9.9945), 4326)::GEOGRAPHY, 'CT', 'vehicle_rescue', 'Xe chết máy ngập nước KDC Nam Long Cái Răng lúc 21h', FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tramds_security_disputes (id, type, provider_id, device_hash, details, status)
VALUES
  (
    '35000000-0000-4000-8000-000000000001',
    'price_dispute',
    '32000000-0000-4000-8000-000000000003',
    'demo-citizen-01',
    '{"reported_extra_vnd": 60000, "note": "Thu phụ phí đêm chưa thống nhất trước khi tới"}',
    'open'
  ),
  (
    '35000000-0000-4000-8000-000000000002',
    'bot_block',
    NULL,
    'auto-scan-bot-99',
    '{"reason": "Cloudflare Turnstile failed + empty VAD audio burst", "ip_hash": "b81f90c2"}',
    'resolved'
  )
ON CONFLICT (id) DO NOTHING;
