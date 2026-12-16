-- ============================================================================
-- TRẠM DÂN SINH (tramdansinh.vn) - SEED DATA: 34 TỈNH/THÀNH & MVP TP. CẦN THƠ
-- Chạy sau 001_initial_schema.sql, 002_rls_and_rpc.sql, 003_storage_and_ttl.sql
-- Toàn bộ bảng tuân thủ tiếp đầu ngữ `tramds_`
-- ============================================================================

SET search_path TO public, extensions;

-- 1. Seed 34 tỉnh/thành phố (tổng 3.321 đơn vị hành chính cấp xã/phường)
INSERT INTO public.tramds_provinces (code, slug, name, region, center_lat, center_lng, ward_count, is_phase1_launch)
VALUES
  ('CT',  'can-tho',     'TP. Cần Thơ',     'Mekong Delta',       10.0342, 105.7876, 103, TRUE),
  ('HCM', 'ho-chi-minh', 'TP. Hồ Chí Minh', 'Southeast',          10.7769, 106.7009, 168, FALSE),
  ('HN',  'ha-noi',      'TP. Hà Nội',      'North',              21.0285, 105.8542, 126, FALSE),
  ('HP',  'hai-phong',   'TP. Hải Phòng',   'North',              20.8449, 106.6881, 114, FALSE),
  ('DN',  'da-nang',     'TP. Đà Nẵng',     'Central',            16.0544, 108.2022,  94, FALSE),
  ('HUE', 'hue',         'TP. Huế',         'Central',            16.4637, 107.5909,  40, FALSE),
  ('AG',  'an-giang',    'An Giang',        'Mekong Delta',       10.5216, 105.1259, 102, FALSE),
  ('CM',  'ca-mau',      'Cà Mau',          'Mekong Delta',        9.1768, 105.1524,  64, FALSE),
  ('DT',  'dong-thap',   'Đồng Tháp',       'Mekong Delta',       10.4938, 105.6882, 102, FALSE),
  ('VL',  'vinh-long',   'Vĩnh Long',       'Mekong Delta',       10.2537, 105.9722, 124, FALSE),
  ('TN',  'tay-ninh',    'Tây Ninh',        'Southeast',          11.3352, 106.1099,  96, FALSE),
  ('DNA', 'dong-nai',    'Đồng Nai',        'Southeast',          10.9574, 106.8427,  95, FALSE),
  ('LD',  'lam-dong',    'Lâm Đồng',        'Central Highlands',  11.9404, 108.4583, 124, FALSE),
  ('DL',  'dak-lak',     'Đắk Lắk',         'Central Highlands',  12.6667, 108.0500, 102, FALSE),
  ('KH',  'khanh-hoa',   'Khánh Hòa',       'Central',            12.2388, 109.1967,  65, FALSE),
  ('GL',  'gia-lai',     'Gia Lai',         'Central Highlands',  13.9833, 108.0000, 135, FALSE),
  ('QNG', 'quang-ngai',  'Quảng Ngãi',      'Central',            15.1214, 108.8044,  96, FALSE),
  ('QT',  'quang-tri',   'Quảng Trị',       'Central',            16.7403, 107.1855,  78, FALSE),
  ('HT',  'ha-tinh',     'Hà Tĩnh',         'Central',            18.3559, 105.8877,  69, FALSE),
  ('NA',  'nghe-an',     'Nghệ An',         'Central',            18.6796, 105.6813, 130, FALSE),
  ('TH',  'thanh-hoa',   'Thanh Hóa',       'Central',            19.8067, 105.7852, 166, FALSE),
  ('NB',  'ninh-binh',   'Ninh Bình',       'North',              20.2506, 105.9745, 129, FALSE),
  ('HY',  'hung-yen',    'Hưng Yên',        'North',              20.6464, 106.0511, 104, FALSE),
  ('BN',  'bac-ninh',    'Bắc Ninh',        'North',              21.1861, 106.0763,  99, FALSE),
  ('QNI', 'quang-ninh',  'Quảng Ninh',      'North',              20.9599, 107.0425,  54, FALSE),
  ('PT',  'phu-tho',     'Phú Thọ',         'North',              21.3227, 105.4019, 148, FALSE),
  ('TNG', 'thai-nguyen', 'Thái Nguyên',     'North',              21.5672, 105.8252,  92, FALSE),
  ('LC',  'lao-cai',     'Lào Cai',         'North',              22.4809, 103.9755,  99, FALSE),
  ('TQ',  'tuyen-quang', 'Tuyên Quang',     'North',              21.8236, 105.2142, 124, FALSE),
  ('LS',  'lang-son',    'Lạng Sơn',        'North',              21.8537, 106.7615,  65, FALSE),
  ('CB',  'cao-bang',    'Cao Bằng',        'North',              22.6667, 106.2500,  56, FALSE),
  ('SL',  'son-la',      'Sơn La',          'North',              21.3256, 103.9188,  75, FALSE),
  ('DB',  'dien-bien',   'Điện Biên',       'North',              21.3860, 103.0230,  45, FALSE),
  ('LCH', 'lai-chau',    'Lai Châu',        'North',              22.3964, 103.4582,  38, FALSE)
ON CONFLICT (slug) DO NOTHING;

-- 2. Seed các phường trọng điểm TP. Cần Thơ (kèm tên phường cũ sau sáp nhập `legacy_names`)
WITH ct AS (
  SELECT id FROM public.tramds_provinces WHERE slug = 'can-tho' LIMIT 1
)
INSERT INTO public.tramds_wards (
  province_id, code, slug, name, ward_type, legacy_names, legacy_district,
  merger_note, center_lat, center_lng, geom, flood_risk_level, emergency_contacts
)
SELECT
  ct.id, v.code, v.slug, v.name, v.ward_type, v.legacy_names, v.legacy_district,
  v.merger_note, v.lat, v.lng,
  ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
  v.flood_risk,
  v.contacts::jsonb
FROM ct
CROSS JOIN (VALUES
  (
    'CT-NK-01', 'phuong-ninh-kieu', 'Phường Ninh Kiều', 'Phường',
    ARRAY['Phường Tân An (cũ)', 'Phường Thới Bình', 'Phường Xuân Khánh'],
    'Quận Ninh Kiều (cũ)',
    'Phường trung tâm ven sông Hậu và rạch Cần Thơ, hình thành từ khu vực Bến Ninh Kiều – Tân An – Xuân Khánh – Thới Bình.',
    10.0342, 105.7876, 3,
    '[{"label":"Điện lực Ninh Kiều (EVNSPC)","phone":"19001006"},{"label":"Cấp nước Cần Thơ","phone":"02923821711"},{"label":"Cứu hộ khẩn cấp","phone":"114"}]'
  ),
  (
    'CT-NK-02', 'phuong-tan-an', 'Phường Tân An', 'Phường',
    ARRAY['Phường An Cư', 'Phường An Nghiệp', 'Phường An Hội', 'Phường An Hòa'],
    'Quận Ninh Kiều (cũ)',
    'Quy đổi địa chỉ cũ Phường An Cư, An Nghiệp, An Hội, An Hòa thuộc khu vực trung tâm đường Mậu Thân – Trần Hưng Đạo – Lý Tự Trọng.',
    10.0368, 105.7782, 3,
    '[{"label":"Điện lực Ninh Kiều","phone":"19001006"},{"label":"Cấp nước Cần Thơ","phone":"02923821711"}]'
  ),
  (
    'CT-NK-03', 'phuong-cai-khe', 'Phường Cái Khế', 'Phường',
    ARRAY['Phường Cái Khế (cũ)', 'Phường An Hòa (một phần)'],
    'Quận Ninh Kiều (cũ)',
    'Khu vực Cồn Khương, đường Cách Mạng Tháng 8, Trần Phú — điểm nhạy cảm khi triều cường vượt báo động III.',
    10.0462, 105.7834, 3,
    '[{"label":"Điện lực Ninh Kiều","phone":"19001006"},{"label":"Cấp nước Cần Thơ","phone":"02923821711"}]'
  ),
  (
    'CT-NK-04', 'phuong-an-binh', 'Phường An Bình', 'Phường',
    ARRAY['Phường An Bình (cũ)', 'Phường An Khánh', 'Phường Hưng Lợi'],
    'Quận Ninh Kiều (cũ)',
    'Tuyến Nguyễn Văn Cừ nối dài, đường 3 Tháng 2, chợ nổi Cái Răng bờ Bắc và khu vực Bệnh viện ĐH Y Dược.',
    10.0145, 105.7524, 2,
    '[{"label":"Điện lực Ninh Kiều","phone":"19001006"},{"label":"Cấp nước Cần Thơ","phone":"02923821711"}]'
  ),
  (
    'CT-BT-01', 'phuong-binh-thuy', 'Phường Bình Thủy', 'Phường',
    ARRAY['Phường Bình Thủy (cũ)', 'Phường Bùi Hữu Nghĩa', 'Phường An Thới'],
    'Quận Bình Thủy (cũ)',
    'Trục đường Cách Mạng Tháng 8 và cầu Bình Thủy — khu vực thường ngập sâu 25–45cm trong các đợt đỉnh triều tháng 8–10 Âm lịch.',
    10.0685, 105.7589, 3,
    '[{"label":"Điện lực Bình Thủy","phone":"19001006"},{"label":"Cấp nước Cần Thơ","phone":"02923821711"}]'
  ),
  (
    'CT-BT-02', 'phuong-long-tuyen', 'Phường Long Tuyền', 'Phường',
    ARRAY['Phường Long Tuyền (cũ)', 'Phường Long Hòa'],
    'Quận Bình Thủy (cũ)',
    'Khu vực đường Võ Văn Kiệt hướng Sân bay Quốc tế Cần Thơ, mật độ dân cư mới phát triển nhanh.',
    10.0561, 105.7295, 2,
    '[{"label":"Điện lực Bình Thủy","phone":"19001006"},{"label":"Cấp nước Cần Thơ","phone":"02923821711"}]'
  ),
  (
    'CT-CR-01', 'phuong-cai-rang', 'Phường Cái Răng', 'Phường',
    ARRAY['Phường Lê Bình', 'Phường Thường Thạnh', 'Phường Ba Láng', 'Phường Hưng Thạnh'],
    'Quận Cái Răng (cũ)',
    'Cửa ngõ phía Nam TP. Cần Thơ, Quốc lộ 1A, chợ nổi Cái Răng và nút giao cầu Cần Thơ.',
    10.0018, 105.7592, 2,
    '[{"label":"Điện lực Cái Răng","phone":"19001006"},{"label":"Cấp nước Cần Thơ","phone":"02923821711"}]'
  ),
  (
    'CT-CR-02', 'phuong-hung-phu', 'Phường Hưng Phú', 'Phường',
    ARRAY['Phường Hưng Phú (cũ)', 'Phường Tân Phú', 'Phường Phú Thứ'],
    'Quận Cái Răng (cũ)',
    'Khu đô thị Nam Cần Thơ, đường Võ Nguyên Giáp, cầu Quang Trung và cụm khu dân cư 586 – Nam Long.',
    10.0188, 105.7924, 2,
    '[{"label":"Điện lực Cái Răng","phone":"19001006"},{"label":"Cấp nước Cần Thơ","phone":"02923821711"}]'
  ),
  (
    'CT-OM-01', 'phuong-o-mon', 'Phường Ô Môn', 'Phường',
    ARRAY['Phường Châu Văn Liêm', 'Phường Thới Hòa', 'Phường Thới An'],
    'Quận Ô Môn (cũ)',
    'Trung tâm trục Quốc lộ 91 phía Tây Bắc Cần Thơ, kết nối công nghiệp Trà Nóc – Ô Môn.',
    10.1147, 105.6228, 2,
    '[{"label":"Điện lực Ô Môn","phone":"19001006"}]'
  ),
  (
    'CT-TN-01', 'phuong-thot-not', 'Phường Thốt Nốt', 'Phường',
    ARRAY['Phường Thốt Nốt (cũ)', 'Phường Thới Thuận', 'Phường Thuận An'],
    'Quận Thốt Nốt (cũ)',
    'Cửa ngõ giao thương nối An Giang – Đồng Tháp dọc sông Hậu.',
    10.2683, 105.5342, 1,
    '[{"label":"Điện lực Thốt Nốt","phone":"19001006"}]'
  )
) AS v(code, slug, name, ward_type, legacy_names, legacy_district, merger_note, lat, lng, flood_risk, contacts)
ON CONFLICT (province_id, slug) DO NOTHING;

-- 3. Seed 3 Trạm cảm biến mực nước IoT (Phase 2 Ready) tại TP. Cần Thơ
INSERT INTO public.tramds_iot_stations (
  station_code, name, ward_id, road_name, lat, lng, location,
  warning_threshold_cm, danger_threshold_cm, critical_threshold_cm,
  api_key_hash, hmac_secret_ref, status, battery_mv, last_water_level_cm, last_seen_at
)
VALUES
  (
    'CT-NK-01',
    'Trạm IoT Bến Ninh Kiều — Hai Bà Trưng',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-ninh-kieu' LIMIT 1),
    'Đường Hai Bà Trưng (gần cầu đi bộ Ninh Kiều)',
    10.0329, 105.7885,
    ST_SetSRID(ST_MakePoint(105.7885, 10.0329), 4326)::geography,
    10.0, 20.0, 35.0,
    'cad004353aa75e91c17ad2c9c235caf2445159bd441ad9ac84fd2ad31dcec558',
    'IOT_HMAC_SECRET_DEFAULT',
    'active', 3920, 26.5, NOW() - INTERVAL '4 minutes'
  ),
  (
    'CT-BT-02',
    'Trạm IoT Cách Mạng Tháng 8 — Cầu Bình Thủy',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-binh-thuy' LIMIT 1),
    'Đường Cách Mạng Tháng 8 (đoạn gần cầu Bình Thủy)',
    10.0642, 105.7634,
    ST_SetSRID(ST_MakePoint(105.7634, 10.0642), 4326)::geography,
    10.0, 20.0, 35.0,
    '5a4f2d494c6bc3df8ca257302a4a2ad4a6b14c566d09673d6c56530381b3b0e4',
    'IOT_HMAC_SECRET_DEFAULT',
    'active', 3870, 41.0, NOW() - INTERVAL '3 minutes'
  ),
  (
    'CT-CR-03',
    'Trạm IoT Chợ Cái Răng — Lê Bình',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-cai-rang' LIMIT 1),
    'Đường Võ Tánh (gần Chợ Cái Răng)',
    10.0029, 105.7581,
    ST_SetSRID(ST_MakePoint(105.7581, 10.0029), 4326)::geography,
    10.0, 20.0, 35.0,
    '99905d1c58caeb8bec2a65cf62bd3b2d92b1911611cc0d7d46c5465c54b3fdf3',
    'IOT_HMAC_SECRET_DEFAULT',
    'active', 4010, 14.0, NOW() - INTERVAL '6 minutes'
  )
ON CONFLICT (station_code) DO NOTHING;

-- 4. Seed các điểm ngập & sự cố mẫu thực tế tại TP. Cần Thơ
INSERT INTO public.tramds_incidents (
  category, severity, title, description, lat, lng, location, address_text,
  ward_id, base_confidence, confidence_score, confirmations_count, status,
  source_type, reporter_device_hash, iot_station_id, water_depth_cm,
  last_confirmed_at, expires_at
)
SELECT * FROM (VALUES
  (
    'flood', 3::smallint,
    'Ngập sâu 41cm đường Cách Mạng Tháng 8 đoạn cầu Bình Thủy',
    'Nước triều cường sông Hậu dâng tràn mặt đường dài ~400m, nhiều xe tay ga chết máy. Đã xác thực trực tiếp từ cảm biến IoT CT-BT-02.',
    10.0642, 105.7634,
    ST_SetSRID(ST_MakePoint(105.7634, 10.0642), 4326)::geography,
    'Đường Cách Mạng Tháng 8, Phường Bình Thủy, TP. Cần Thơ',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-binh-thuy' LIMIT 1),
    98.0::numeric, 98.0::numeric, 14, 'active', 'iot_sensor', 'system_iot_ct_bt_02',
    (SELECT id FROM public.tramds_iot_stations WHERE station_code = 'CT-BT-02' LIMIT 1),
    41.0::numeric, NOW() - INTERVAL '3 minutes', NOW() + INTERVAL '4 hours'
  ),
  (
    'flood', 2::smallint,
    'Ngập nửa bánh ngã tư Mậu Thân — Nguyễn Văn Cừ',
    'Nước dâng từ cống thoát nước khoảng 22–28cm, xe máy di chuyển sát dải phân cách giữa vẫn qua chậm được.',
    10.0398, 105.7712,
    ST_SetSRID(ST_MakePoint(105.7712, 10.0398), 4326)::geography,
    'Ngã tư Mậu Thân - Nguyễn Văn Cừ, Phường Tân An, TP. Cần Thơ',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-tan-an' LIMIT 1),
    84.0::numeric, 84.0::numeric, 7, 'active', 'community', 'seed_device_cantho_01',
    NULL::uuid, 25.0::numeric, NOW() - INTERVAL '12 minutes', NOW() + INTERVAL '3 hours'
  ),
  (
    'flood', 2::smallint,
    'Ngập 26cm đường Hai Bà Trưng — Bến Ninh Kiều',
    'Triều cường dâng tràn bờ kè Bến Ninh Kiều đoạn gần công viên, khuyến nghị đi vòng đường Ngô Quyền.',
    10.0329, 105.7885,
    ST_SetSRID(ST_MakePoint(105.7885, 10.0329), 4326)::geography,
    'Đường Hai Bà Trưng, Phường Ninh Kiều, TP. Cần Thơ',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-ninh-kieu' LIMIT 1),
    96.0::numeric, 96.0::numeric, 11, 'active', 'iot_sensor', 'system_iot_ct_nk_01',
    (SELECT id FROM public.tramds_iot_stations WHERE station_code = 'CT-NK-01' LIMIT 1),
    26.5::numeric, NOW() - INTERVAL '4 minutes', NOW() + INTERVAL '3 hours'
  ),
  (
    'flood', 2::smallint,
    'Ngập cục bộ đường 30 Tháng 4 đoạn gần Vincom Xuân Khánh',
    'Làn xe máy ngập khoảng 20cm do mưa lớn kết hợp triều lên, di chuyển chậm.',
    10.0274, 105.7775,
    ST_SetSRID(ST_MakePoint(105.7775, 10.0274), 4326)::geography,
    'Đường 30 Tháng 4, Phường Ninh Kiều, TP. Cần Thơ',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-ninh-kieu' LIMIT 1),
    72.0::numeric, 72.0::numeric, 4, 'active', 'community', 'seed_device_cantho_02',
    NULL::uuid, 20.0::numeric, NOW() - INTERVAL '18 minutes', NOW() + INTERVAL '3 hours'
  ),
  (
    'flood', 1::smallint,
    'Ngập nhẹ 12cm đường Trần Hưng Đạo đoạn công viên Lưu Hữu Phước',
    'Nước mấp mé lề đường, xe máy đi qua bình thường nhưng cần tránh sát vỉa hè.',
    10.0352, 105.7811,
    ST_SetSRID(ST_MakePoint(105.7811, 10.0352), 4326)::geography,
    'Đường Trần Hưng Đạo, Phường Tân An, TP. Cần Thơ',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-tan-an' LIMIT 1),
    65.0::numeric, 65.0::numeric, 3, 'active', 'community', 'seed_device_cantho_03',
    NULL::uuid, 12.0::numeric, NOW() - INTERVAL '20 minutes', NOW() + INTERVAL '2 hours'
  ),
  (
    'flood', 1::smallint,
    'Triều lên nhẹ 14cm khu vực Chợ Cái Răng',
    'Khu vực bến tàu chợ nổi Cái Răng nước bắt đầu mấp mé mặt đường Võ Tánh.',
    10.0029, 105.7581,
    ST_SetSRID(ST_MakePoint(105.7581, 10.0029), 4326)::geography,
    'Đường Võ Tánh, Phường Cái Răng, TP. Cần Thơ',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-cai-rang' LIMIT 1),
    92.0::numeric, 92.0::numeric, 5, 'active', 'iot_sensor', 'system_iot_ct_cr_03',
    (SELECT id FROM public.tramds_iot_stations WHERE station_code = 'CT-CR-03' LIMIT 1),
    14.0::numeric, NOW() - INTERVAL '6 minutes', NOW() + INTERVAL '3 hours'
  ),
  (
    'roadwork', 2::smallint,
    'Rào chắn nâng cấp cống thoát nước đường Trần Việt Châu',
    'Thi công hộp cống chiếm 1/2 mặt đường, giờ cao điểm dễ ùn tắc.',
    10.0445, 105.7768,
    ST_SetSRID(ST_MakePoint(105.7768, 10.0445), 4326)::geography,
    'Đường Trần Việt Châu, Phường Cái Khế, TP. Cần Thơ',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-cai-khe' LIMIT 1),
    88.0::numeric, 88.0::numeric, 6, 'active', 'official', 'seed_official_cantho',
    NULL::uuid, NULL::numeric, NOW() - INTERVAL '45 minutes', NOW() + INTERVAL '24 hours'
  ),
  (
    'power_outage', 2::smallint,
    'Mất điện cục bộ hẻm 51 đường 3 Tháng 2',
    'Nhảy trạm biến áp do mưa giông, tổ Điện lực Ninh Kiều đang xử lý dự kiến có lại sau 60 phút.',
    10.0221, 105.7684,
    ST_SetSRID(ST_MakePoint(105.7684, 10.0221), 4326)::geography,
    'Hẻm 51 Đường 3 Tháng 2, Phường An Bình, TP. Cần Thơ',
    (SELECT id FROM public.tramds_wards WHERE slug = 'phuong-an-binh' LIMIT 1),
    78.0::numeric, 78.0::numeric, 4, 'active', 'community', 'seed_device_cantho_04',
    NULL::uuid, NULL::numeric, NOW() - INTERVAL '15 minutes', NOW() + INTERVAL '3 hours'
  )
) AS v
WHERE NOT EXISTS (SELECT 1 FROM public.tramds_incidents LIMIT 1);

-- 5. Seed 10 Hồ sơ Thợ & Cứu hộ 3km phủ đủ 8 nhóm dịch vụ tại TP. Cần Thơ
-- phone_encrypted sử dụng mã hóa AES-256-GCM thực tế (không có SĐT plain text trong DB)
WITH ct AS (
  SELECT id FROM public.tramds_provinces WHERE slug = 'can-tho' LIMIT 1
)
INSERT INTO public.tramds_service_providers (
  slug, display_name, owner_name, service_category, secondary_categories,
  province_id, ward_id, address_text, lat, lng, location, service_radius_km,
  price_min, price_max, price_unit, price_note, phone_encrypted, phone_masked,
  zalo_enabled, is_24_7, operating_hours, is_verified, verified_at,
  subscription_tier, rating_avg, reviews_count, total_calls, response_time_mins
)
SELECT
  v.slug, v.display_name, v.owner_name, v.cat, v.sec_cats,
  ct.id,
  (SELECT id FROM public.tramds_wards WHERE slug = v.ward_slug LIMIT 1),
  v.addr, v.lat, v.lng,
  ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
  v.radius_km, v.pmin, v.pmax, v.punit, v.pnote, v.phone_enc, v.phone_mask,
  TRUE, v.is_247, v.hours, v.verified,
  CASE WHEN v.verified THEN NOW() - INTERVAL '14 days' ELSE NULL END,
  v.tier, v.rating, v.rev_cnt, v.calls, v.resp_mins
FROM ct
CROSS JOIN (VALUES
  (
    'cuu-ho-xe-ngap-chu-tu-ninh-kieu',
    'Đội Cứu Hộ Xe Ngập Chú Tư — Ninh Kiều 24/7', 'Nguyễn Văn Tư',
    'flood_rescue', ARRAY['locksmith'], 'phuong-ninh-kieu',
    '112 Đường 30 Tháng 4, Phường Ninh Kiều, TP. Cần Thơ',
    10.0312, 105.7815, 5.0, 50000, 180000, 'VNĐ/lượt',
    'Sấy bugi, xả nước pô 50k–80k; thay nhớt chính hãng 120k–180k. Báo giá trước khi làm.',
    'v1:9fc707d547680c39afb2130e:9976b69015853b280191331d66cdd6b4:1efff3a9a8878c2fe6e6',
    '0907 *** 101', TRUE, '24/7 (Trực cả đêm triều cường)', TRUE, 'verified_pro', 4.92, 47, 168, 12
  ),
  (
    'cuu-ho-xe-may-luu-dong-binh-thuy',
    'Cứu Hộ Xe Máy & Vá Vỏ Lưu Động Bình Thủy', 'Trần Minh Khôi',
    'flood_rescue', ARRAY[]::TEXT[], 'phuong-binh-thuy',
    '245 Cách Mạng Tháng 8, Phường Bình Thủy, TP. Cần Thơ',
    10.0615, 105.7642, 4.0, 40000, 150000, 'VNĐ/lượt',
    'Chuyên xử lý xe chết máy đoạn cầu Bình Thủy, vá vỏ ép chín lưu động.',
    'v1:81147d584dd782d3bd95a0c6:4e45dfa035c6b3cbf343647f214287a8:1760f0fafa2258c4fe71',
    '0939 *** 202', TRUE, '24/7', TRUE, 'verified_basic', 4.85, 31, 94, 15
  ),
  (
    'tho-dien-nuoc-anh-hai-tan-an',
    'Tổ Thợ Điện Nước An Toàn Anh Hai', 'Lê Hoàng Hải',
    'plumbing_electrical', ARRAY['home_waterproofing'], 'phuong-tan-an',
    '68 Đường Mậu Thân, Phường Tân An, TP. Cần Thơ',
    10.0381, 105.7749, 5.0, 100000, 350000, 'VNĐ/ca',
    'Khắc phục chập điện mùa ngập, thay CB chống giật, sửa máy bơm tăng áp.',
    'v1:dca9fb77ac549605cb6f1ce5:645b9de2530ed2f42f5a35271e14f635:9fa41e2815f409ad8f80',
    '0918 *** 303', TRUE, '06:00 - 23:30 (Hỗ trợ khẩn cấp 24/7)', TRUE, 'verified_pro', 4.90, 39, 112, 18
  ),
  (
    'dien-lanh-thanh-dat-cai-khe',
    'Điện Lạnh Thành Đạt Cần Thơ', 'Phạm Thành Đạt',
    'ac_repair', ARRAY['plumbing_electrical'], 'phuong-cai-khe',
    '19 Trần Phú, Phường Cái Khế, TP. Cần Thơ',
    10.0448, 105.7852, 6.0, 150000, 450000, 'VNĐ/máy',
    'Vệ sinh máy lạnh 150k/bộ, kiểm tra rò gas miễn phí, bảo hành 6 tháng.',
    'v1:9cc13790b026176e81661dd1:3d404f3c56d013dff69408f8d2bc4f3a:a3dbf531f5006879b0f4',
    '0907 *** 404', FALSE, '07:30 - 20:30', TRUE, 'verified_basic', 4.80, 26, 73, 25
  ),
  (
    'tho-khoa-24h-ninh-kieu-smartkey',
    'Thợ Khóa 24/7 Ninh Kiều — Smartkey & Cửa Cuốn', 'Huỳnh Quốc Bảo',
    'locksmith', ARRAY[]::TEXT[], 'phuong-ninh-kieu',
    '84 Lý Tự Trọng, Phường Tân An, TP. Cần Thơ',
    10.0358, 105.7841, 5.0, 80000, 300000, 'VNĐ/lần',
    'Mở khóa không phá ổ 80k–150k, làm lại Smartkey xe máy tận nơi trong 15 phút.',
    'v1:54c11923b464082245c3ca57:be60b8fcfc8a28b8e9b49b7b746495fe:09bb013e1f77599fa781',
    '0977 *** 505', TRUE, '24/7', TRUE, 'verified_pro', 4.95, 52, 189, 10
  ),
  (
    'thong-cong-sach-tay-do',
    'Dịch Vụ Thông Cống & Hút Hầm Cầu Tây Đô', 'Võ Minh Quân',
    'drain_septic', ARRAY[]::TEXT[], 'phuong-an-binh',
    '156 Đường 3 Tháng 2, Phường An Bình, TP. Cần Thơ',
    10.0192, 105.7641, 8.0, 200000, 750000, 'VNĐ/lượt',
    'Máy lò xo công nghiệp không đục phá, xử lý trào ngược cống triều cường, có hóa đơn.',
    'v1:d24370cf5b3602c666b6453f:618c0056b202aea88be42a5194e3274d:730bab4f0cacad46b09f',
    '0913 *** 606', TRUE, '06:00 - 22:00 (Khẩn cấp 24/7)', TRUE, 'verified_basic', 4.76, 19, 64, 25
  ),
  (
    'dai-ly-gas-nuoc-uong-hung-phu',
    'Đại Lý Gas An Toàn & Nước Tinh Khiết Hưng Phú', 'Nguyễn Thị Hồng',
    'gas_water_delivery', ARRAY[]::TEXT[], 'phuong-hung-phu',
    'KDC Nam Long, Phường Hưng Phú, TP. Cần Thơ',
    10.0195, 105.7901, 4.0, 25000, 440000, 'VNĐ/bình',
    'Giao bình nước 20L (Lavie/Vĩnh Hảo/Bidrico) trong 15 phút; đổi gas chính hãng kiểm tra van dây.',
    'v1:87c1faf430ff9dec5aab38f6:1f61e7101d47421b5f77b3b246b3f2c1:17d45685077a5766d1ef',
    '0909 *** 707', FALSE, '06:30 - 21:00', TRUE, 'hyperlocal_ads', 4.88, 41, 145, 15
  ),
  (
    'chong-dot-nang-nen-can-tho',
    'Đội Sửa Nhà, Chống Dột & Gờ Chắn Triều Miền Tây', 'Đặng Văn Long',
    'home_waterproofing', ARRAY['plumbing_electrical'], 'phuong-cai-rang',
    '92 Quốc lộ 1A, Phường Cái Răng, TP. Cần Thơ',
    10.0056, 105.7621, 10.0, 300000, 2200000, 'VNĐ/hạng mục',
    'Chống dột mái tôn, lắp cửa/gờ chắn nước triều cường tháo lắp nhanh, khảo sát miễn phí.',
    'v1:9867bf5a2770c3fe1cfe1281:c08b659a88a9c3af35d9a7aa30d4800b:7f063f2f7c1de734ae31',
    '0938 *** 808', FALSE, '07:00 - 19:00', TRUE, 'verified_basic', 4.82, 15, 48, 35
  ),
  (
    'nha-thuoc-truc-dem-ninh-kieu',
    'Nhà Thuốc Trực Đêm 24h — Đường Nguyễn Trãi', 'DS. Trần Ngọc Mai',
    'night_pharmacy', ARRAY[]::TEXT[], 'phuong-ninh-kieu',
    '42 Nguyễn Trãi, Phường Ninh Kiều, TP. Cần Thơ',
    10.0338, 105.7862, 5.0, 15000, 500000, 'VNĐ/đơn',
    'Trực dược sĩ 24/7, thuốc sốt/cảm mưa, băng gạc sơ cứu, nước sát trùng khi lội nước ngập.',
    'v1:cab0bcfe7dceb6446d6f077a:2a653586e2c63b7aba91b8fbc1f4c3a8:7d73445da84b0cd85ea6',
    '0949 *** 909', TRUE, 'Mở cửa 24/7', TRUE, 'hyperlocal_ads', 4.94, 63, 210, 10
  ),
  (
    'sua-xe-may-anh-tuan-mau-than',
    'Tiệm Sửa Xe Máy Anh Tuấn — Mậu Thân', 'Bùi Anh Tuấn',
    'flood_rescue', ARRAY[]::TEXT[], 'phuong-tan-an',
    '129 Mậu Thân, Phường Tân An, TP. Cần Thơ',
    10.0391, 105.7728, 3.0, 40000, 160000, 'VNĐ/lượt',
    'Cứu hộ xe ngập gần Đại học Cần Thơ và đường Mậu Thân, giá sinh viên minh bạch.',
    'v1:357f1352b7a90ee6f50433bd:1555ae5cecf356966a64a5fa342fc83d:0274f268451534b45b71',
    '0919 *** 010', FALSE, '06:30 - 22:00', FALSE, 'free', 4.70, 9, 28, 15
  )
) AS v(
  slug, display_name, owner_name, cat, sec_cats, ward_slug, addr, lat, lng,
  radius_km, pmin, pmax, punit, pnote, phone_enc, phone_mask, is_247, hours,
  verified, tier, rating, rev_cnt, calls, resp_mins
)
ON CONFLICT (slug) DO NOTHING;

-- 6. Seed Lịch Đỉnh Triều Cường, Cắt Điện & Cắt Nước TP. Cần Thơ
WITH ct AS (
  SELECT id FROM public.tramds_provinces WHERE slug = 'can-tho' LIMIT 1
)
INSERT INTO public.tramds_utility_schedules (
  province_id, ward_id, schedule_type, title, affected_area,
  start_time, end_time, peak_level_cm, source_name, source_url, notes
)
SELECT
  ct.id,
  (SELECT id FROM public.tramds_wards WHERE slug = v.ward_slug LIMIT 1),
  v.stype, v.title, v.area, v.st, v.et, v.peak_cm, v.src, v.src_url, v.notes
FROM ct
CROSS JOIN (VALUES
  (
    'phuong-ninh-kieu', 'tidal_peak',
    'Cảnh báo Đỉnh Triều Cường Sáng (Vượt Báo động III)',
    'Bến Ninh Kiều, Hai Bà Trưng, 30/4, Cách Mạng Tháng 8, Mậu Thân',
    NOW() + INTERVAL '2 hours', NOW() + INTERVAL '5 hours', 218.0::numeric,
    'Đài KTTV TP. Cần Thơ', 'https://kttvcantho.gov.vn',
    'Mực nước dự báo tại Trạm Cần Thơ (sông Hậu) đạt 2,18m (vượt BĐ III 18cm). Nên di chuyển sớm trước giờ cao điểm.'
  ),
  (
    'phuong-binh-thuy', 'tidal_peak',
    'Cảnh báo Đỉnh Triều Cường Chiều — Ngập sâu cầu Bình Thủy',
    'Đường Cách Mạng Tháng 8, Lê Hồng Phong, khu vực Bùi Hữu Nghĩa',
    NOW() + INTERVAL '14 hours', NOW() + INTERVAL '17 hours', 222.0::numeric,
    'Đài KTTV TP. Cần Thơ', 'https://kttvcantho.gov.vn',
    'Nguy cơ ngập 35–45cm nếu trùng mưa lớn buổi chiều. Tránh đi xe tay ga qua đoạn trũng cầu Bình Thủy.'
  ),
  (
    'phuong-tan-an', 'power_outage',
    'Lịch tạm ngừng cung cấp điện bảo trì trạm biến áp Ninh Kiều',
    'Một phần đường Trần Hưng Đạo, Lý Tự Trọng, hẻm liên tổ 1–4 Phường Tân An',
    NOW() + INTERVAL '1 day' + INTERVAL '2 hours',
    NOW() + INTERVAL '1 day' + INTERVAL '6 hours',
    NULL::numeric,
    'Tổng công ty Điện lực Miền Nam (EVNSPC)', 'https://cskh.evnspc.vn',
    'Bảo trì định kỳ và nâng cao tủ điện chống ngập triều cường.'
  ),
  (
    'phuong-cai-khe', 'water_outage',
    'Giảm áp lực nước sinh hoạt để súc rửa tuyến ống D300',
    'Đường Trần Phú, khu vực Cồn Khương, đường Cách Mạng Tháng 8 (đoạn Cái Khế)',
    NOW() + INTERVAL '2 days', NOW() + INTERVAL '2 days' + INTERVAL '4 hours',
    NULL::numeric,
    'Cấp thoát nước Cần Thơ (CanThoWasaco)', 'https://canthowassco.com.vn',
    'Khuyến nghị hộ dân trữ sẵn nước sinh hoạt trước 22h đêm.'
  ),
  (
    'phuong-cai-rang', 'tidal_peak',
    'Đỉnh triều cường khu vực Chợ Nổi & Quốc lộ 1A Cái Răng',
    'Đường Võ Tánh, Lê Bình, bến tàu Chợ nổi Cái Răng',
    NOW() + INTERVAL '14 hours', NOW() + INTERVAL '17 hours', 216.0::numeric,
    'Đài KTTV TP. Cần Thơ', 'https://kttvcantho.gov.vn',
    'Nước có khả năng tràn mặt đường ven sông từ 17:30 đến 19:30.'
  )
) AS v(ward_slug, stype, title, area, st, et, peak_cm, src, src_url, notes)
WHERE NOT EXISTS (SELECT 1 FROM public.tramds_utility_schedules LIMIT 1);
