-- ============================================================================
-- TRẠM DÂN SINH v2.0 - SEED DATA: 34 TỈNH/THÀNH & MVP TP. CẦN THƠ
-- Bao gồm: 34 tỉnh, 8 phường Cần Thơ (legacy_names), 12 Trạm mẫu (Tầng 1 & Tầng 2
-- phủ đủ 6 nhóm dịch vụ), 4 Hàng đợi Nguồn mẫu và 5 Điểm Nhu cầu Trống mẫu.
-- ============================================================================

SET search_path TO public, extensions;

-- 1. Seed 34 tỉnh/thành phố (tổng 3.321 xã/phường toàn quốc)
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

-- 2. Seed 8 Phường trọng điểm TP. Cần Thơ (kèm tên phường cũ `legacy_names`)
WITH ct AS (SELECT id FROM public.tramds_provinces WHERE slug = 'can-tho' LIMIT 1)
INSERT INTO public.tramds_wards (
  province_id, code, slug, name, ward_type, legacy_names, legacy_district,
  merger_note, center_lat, center_lng, geom
)
SELECT
  ct.id, v.code, v.slug, v.name, 'Phường', v.legacy, v.dist, v.note, v.lat, v.lng,
  ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography
FROM ct
CROSS JOIN (VALUES
  ('CT-NK-01', 'phuong-ninh-kieu', 'Phường Ninh Kiều', ARRAY['Phường Tân An (cũ)', 'Phường Thới Bình', 'Phường Xuân Khánh'], 'Quận Ninh Kiều (cũ)', 'Trung tâm Bến Ninh Kiều, Hai Bà Trưng, 30/4 và khu dân cư sầm uất nhất Cần Thơ.', 10.0342, 105.7876),
  ('CT-NK-02', 'phuong-tan-an', 'Phường Tân An', ARRAY['Phường An Cư', 'Phường An Nghiệp', 'Phường An Hội', 'Phường An Hòa'], 'Quận Ninh Kiều (cũ)', 'Trục Mậu Thân – Trần Hưng Đạo – Lý Tự Trọng – Đại học Cần Thơ.', 10.0368, 105.7782),
  ('CT-NK-03', 'phuong-cai-khe', 'Phường Cái Khế', ARRAY['Phường Cái Khế (cũ)', 'Phường An Hòa (một phần)'], 'Quận Ninh Kiều (cũ)', 'Khu vực Cồn Khương, Cách Mạng Tháng 8, Trần Phú, bến phà cũ.', 10.0462, 105.7834),
  ('CT-NK-04', 'phuong-an-binh', 'Phường An Bình', ARRAY['Phường An Bình (cũ)', 'Phường An Khánh', 'Phường Hưng Lợi'], 'Quận Ninh Kiều (cũ)', 'Tuyến Nguyễn Văn Cừ nối dài, 3 Tháng 2, BV Đại học Y Dược Cần Thơ.', 10.0145, 105.7524),
  ('CT-BT-01', 'phuong-binh-thuy', 'Phường Bình Thủy', ARRAY['Phường Bình Thủy (cũ)', 'Phường Bùi Hữu Nghĩa', 'Phường An Thới'], 'Quận Bình Thủy (cũ)', 'Trục Cách Mạng Tháng 8, cầu Bình Thủy, chợ Bình Thủy.', 10.0685, 105.7589),
  ('CT-BT-02', 'phuong-long-tuyen', 'Phường Long Tuyền', ARRAY['Phường Long Tuyền (cũ)', 'Phường Long Hòa'], 'Quận Bình Thủy (cũ)', 'Tuyến Võ Văn Kiệt hướng Sân bay Quốc tế Cần Thơ.', 10.0561, 105.7295),
  ('CT-CR-01', 'phuong-cai-rang', 'Phường Cái Răng', ARRAY['Phường Lê Bình', 'Phường Thường Thạnh', 'Phường Ba Láng', 'Phường Hưng Thạnh'], 'Quận Cái Răng (cũ)', 'Cửa ngõ phía Nam, Quốc lộ 1A, chợ nổi Cái Răng.', 10.0018, 105.7592),
  ('CT-CR-02', 'phuong-hung-phu', 'Phường Hưng Phú', ARRAY['Phường Hưng Phú (cũ)', 'Phường Tân Phú', 'Phường Phú Thứ'], 'Quận Cái Răng (cũ)', 'Khu đô thị Nam Cần Thơ, đường Võ Nguyên Giáp, KDC 586 – Nam Long.', 10.0188, 105.7924)
) AS v(code, slug, name, legacy, dist, note, lat, lng)
ON CONFLICT (province_id, slug) DO NOTHING;

-- 3. Seed 12 Trạm mẫu TP. Cần Thơ (Phủ đủ 6 nhóm: Tầng 1 verified_anchor & Tầng 2 community_listed)
-- Mọi phone_encrypted đều là ciphertext AES-256-GCM thực tế (KHÔNG lưu SĐT thô!)
WITH ct AS (SELECT id FROM public.tramds_provinces WHERE slug = 'can-tho' LIMIT 1)
INSERT INTO public.tramds_stations (
  slug, display_name, category, tier, status, trust_score, monitoring_tier,
  anchor_mode, is_on_duty, province_id, ward_id, address_text, lat, lng, location,
  service_radius_m, operating_hours, is_late_night, price_min, price_max, price_note,
  phone_encrypted, phone_masked, source_origin, reviews_count, helpful_rate, total_calls, last_verified_at
)
SELECT
  v.slug, v.name, v.cat, v.tier, 'active', v.trust, v.mon_tier,
  v.amode, v.onduty, ct.id,
  (SELECT id FROM public.tramds_wards WHERE slug = v.wslug LIMIT 1),
  v.addr, v.lat, v.lng, ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
  v.rad, v.hours::jsonb, v.latenight, v.pmin, v.pmax, v.pnote,
  v.penc, v.pmask, v.src, v.revs, v.hrate, v.calls,
  CASE WHEN v.tier = 'verified_anchor' THEN NOW() - INTERVAL '5 days' ELSE NULL END
FROM ct
CROSS JOIN (VALUES
  -- (1) vehicle_rescue: 1 Tier 1 + 1 Tier 2
  ('tram-cuu-ho-xe-chu-tu-ninh-kieu', 'Trạm Cứu Hộ Xe Chú Tư — Ninh Kiều 24/7', 'vehicle_rescue', 'verified_anchor', 94, 'cold', 'on_duty_enabled', TRUE, 'phuong-ninh-kieu', '112 Đường 30 Tháng 4, Phường Ninh Kiều, TP. Cần Thơ', 10.0312, 105.7815, 5000, '{"label":"24/7 (Trực chiến cả đêm)","open":"00:00","close":"23:59"}', TRUE, 50000, 180000, 'Vá vỏ lưu động 50k; sấy bugi ngập nước 80k; thay nhớt 120k–180k.', 'v1:219a02fc896ce72a76e86c91:6b1613c7460638d644e405c20205fccf:7393ce53c8e83f4a5e95', '0907 *** 101', 'admin_verified', 42, 97.6, 155),
  ('tiem-sua-xe-anh-tuan-mau-than', 'Tiệm Sửa Xe Anh Tuấn — Ngã Tư Mậu Thân', 'vehicle_rescue', 'community_listed', 48, 'hot', 'fixed', FALSE, 'phuong-tan-an', '129 Mậu Thân, Phường Tân An, TP. Cần Thơ', 10.0391, 105.7728, 3000, '{"label":"06:30 - 21:30","open":"06:30","close":"21:30"}', FALSE, 40000, 150000, 'Nguồn công khai OSM — hỏi rõ giá vá vỏ/thay ruột trước khi làm.', 'v1:ff34a63128e8f3dbb662ec01:9aef92930e2220bc49cef30ad9d83cd7:7da56a626a54f8235351', '0939 *** 202', 'osm_overpass', 4, 85.0, 19),

  -- (2) electrical_ac: 1 Tier 1 + 1 Tier 2
  ('tram-dien-nuoc-anh-hai-tan-an', 'Tổ Thợ Điện Nước & Điện Lạnh Anh Hai', 'electrical_ac', 'verified_anchor', 91, 'cold', 'on_duty_enabled', TRUE, 'phuong-tan-an', '68 Đường Mậu Thân, Phường Tân An, TP. Cần Thơ', 10.0381, 105.7749, 6000, '{"label":"06:00 - 23:30 (Hỗ trợ khẩn cấp 24/7)","open":"06:00","close":"23:30"}', TRUE, 100000, 380000, 'Xử lý chập điện nhảy CB 100k–200k; vệ sinh máy lạnh 150k/bộ.', 'v1:6160e7a9bd23a1d9ae4d69db:89ed7d8781df5e150e963125c805b1ec:4b38b9579317ec3e4356', '0918 *** 303', 'admin_verified', 36, 94.4, 118),
  ('dien-lanh-thanh-dat-cai-khe', 'Cơ Sở Điện Lạnh Thành Đạt Cái Khế', 'electrical_ac', 'community_listed', 52, 'hot', 'fixed', FALSE, 'phuong-cai-khe', '19 Trần Phú, Phường Cái Khế, TP. Cần Thơ', 10.0448, 105.7852, 4000, '{"label":"07:30 - 20:00","open":"07:30","close":"20:00"}', FALSE, 150000, 450000, 'Điểm tham khảo công khai — xác nhận giá nạp gas trước khi làm.', 'v1:3051c7aa5fdae5d3f5ddfeea:e20125b63cdc23a25719655181bef811:7e4f3a3b924b6233bce3', '0907 *** 404', 'admin_quick_import', 5, 80.0, 22),

  -- (3) lock_drain: 2 Tier 1 (1 khóa + 1 cống)
  ('tram-tho-khoa-smartkey-ninh-kieu', 'Trạm Thợ Khóa 24/7 Ninh Kiều — Smartkey & Cửa Cuốn', 'lock_drain', 'verified_anchor', 95, 'cold', 'on_duty_enabled', TRUE, 'phuong-ninh-kieu', '84 Lý Tự Trọng, Phường Tân An, TP. Cần Thơ', 10.0358, 105.7841, 6000, '{"label":"24/7 — Có mặt sau 15 phút","open":"00:00","close":"23:59"}', TRUE, 80000, 300000, 'Mở khóa không phá ổ 80k–150k; chép/làm lại Smartkey tận nơi.', 'v1:e4dd94823d13d4d4d73ad3d9:2784ab8acd57e950d4ce75286e1624cd:47c9bcba2cd922a7f601', '0977 *** 505', 'admin_verified', 49, 98.0, 174),
  ('doi-thong-cong-tay-do-an-binh', 'Đội Thông Cống Máy Lò Xo & Hút Hầm Cầu Tây Đô', 'lock_drain', 'verified_anchor', 86, 'stable', 'on_duty_enabled', TRUE, 'phuong-an-binh', '156 Đường 3 Tháng 2, Phường An Bình, TP. Cần Thơ', 10.0192, 105.7641, 8000, '{"label":"06:00 - 23:00 (Trực sự cố đêm)","open":"06:00","close":"23:00"}', TRUE, 200000, 650000, 'Thông nghẹt bằng máy lò xo không đục phá, báo giá theo mét trước.', 'v1:a6bb9c4a4212bc5f2ef0eef7:d4799dc7d839daeb530dd5ceea30d1ca:3ea7e5e8bb1f5b625c49', '0913 *** 606', 'admin_verified', 21, 90.5, 67),

  -- (4) night_pharmacy: 1 Tier 1 + 1 Tier 2
  ('nha-thuoc-truc-dem-nguyen-trai', 'Nhà Thuốc Trực Đêm 24h — Nguyễn Trãi Ninh Kiều', 'night_pharmacy', 'verified_anchor', 96, 'cold', 'on_duty_enabled', TRUE, 'phuong-ninh-kieu', '42 Nguyễn Trãi, Phường Ninh Kiều, TP. Cần Thơ', 10.0338, 105.7862, 5000, '{"label":"Mở cửa 24/7 — Có dược sĩ trực đêm","open":"00:00","close":"23:59"}', TRUE, 15000, 300000, 'Thuốc hạ sốt, cảm cúm, sát trùng & sơ cứu niêm yết giá hộp.', 'v1:4396e253f87db97e27a10ec8:daf9145168b2737ae6d2ce1a7ba6f22c:a430a3e16419e7874ac4', '0949 *** 707', 'admin_verified', 58, 98.3, 224),
  ('nha-thuoc-binh-thuy-cmtt8', 'Nhà Thuốc Tây Bình Thủy — Đường CMT8', 'night_pharmacy', 'community_listed', 54, 'stable', 'fixed', FALSE, 'phuong-binh-thuy', '218 Cách Mạng Tháng 8, Phường Bình Thủy, TP. Cần Thơ', 10.0649, 105.7621, 4000, '{"label":"06:30 - 23:00","open":"06:30","close":"23:00"}', TRUE, 15000, 250000, 'Nguồn công khai OSM — kiểm tra giờ mở cửa thực tế khi gọi khuya.', 'v1:94f0ad1a73ebaedd7759ddd7:1b01c03f122f110a40808f6fb2b4d923:4b650fbb32dff602747e', '0908 *** 808', 'osm_overpass', 6, 83.3, 29),

  -- (5) gas_water_essentials: 1 Tier 1 + 1 Tier 2
  ('tram-gas-nuoc-hung-phu-nam-long', 'Đại Lý Gas An Toàn & Nước 20L Hưng Phú', 'gas_water_essentials', 'verified_anchor', 89, 'cold', 'on_duty_enabled', TRUE, 'phuong-hung-phu', 'KDC Nam Long, Phường Hưng Phú, TP. Cần Thơ', 10.0195, 105.7901, 5000, '{"label":"06:30 - 21:30 — Giao trong 15 phút","open":"06:30","close":"21:30"}', FALSE, 25000, 440000, 'Nước bình 20L chính hãng 25k–65k; đổi gas kiểm tra rò van miễn phí.', 'v1:4777b0cbbf7d58dc5d3fb046:a44d88d1c5e69941a849c0f4827e93ce:a4eb1682c2e6d7b97d00', '0909 *** 909', 'admin_verified', 33, 93.9, 132),
  ('dai-ly-nuoc-suoi-cai-rang', 'Điểm Giao Nước Uống & Đá Sạch Chợ Cái Răng', 'gas_water_essentials', 'community_listed', 46, 'hot', 'fixed', FALSE, 'phuong-cai-rang', '88 Võ Tánh, Phường Cái Răng, TP. Cần Thơ', 10.0031, 105.7586, 3500, '{"label":"06:00 - 20:30","open":"06:00","close":"20:30"}', FALSE, 20000, 420000, 'Điểm tham khảo công khai — thỏa thuận phí giao nếu vào hẻm xa.', 'v1:68358a90b714729b023ef286:d74b89ca3893f8b77e2bfe742c7086fd:f01ef6b8b87052dd47db', '0938 *** 010', 'osm_overpass', 2, 100.0, 11),

  -- (6) late_night_food_services: 1 Tier 1 + 1 Tier 2
  ('chao-nong-hu-tieu-dem-ninh-kieu', 'Quán Hủ Tiếu & Cháo Nóng Mở Khuya — Đề Thám', 'late_night_food_services', 'verified_anchor', 88, 'stable', 'on_duty_enabled', TRUE, 'phuong-ninh-kieu', '55 Đề Thám, Phường Ninh Kiều, TP. Cần Thơ', 10.0321, 105.7854, 4000, '{"label":"18:00 - 03:30 sáng","open":"18:00","close":"03:30"}', TRUE, 30000, 65000, 'Phục vụ ăn đêm, cháo nóng người bệnh & mang về tận nơi quanh Ninh Kiều.', 'v1:8a4adfb9431acc4564c192d9:05a8821fdd3f419fc7a7d89f08d36b5f:889d74e70edbeff5eb52', '0919 *** 111', 'admin_verified', 27, 92.6, 89),
  ('tap-hoa-24h-nguyen-van-cu', 'Cửa Hàng Tiện Ích Mở Khuya — Nguyễn Văn Cừ', 'late_night_food_services', 'community_listed', 51, 'stable', 'fixed', FALSE, 'phuong-an-binh', '310 Nguyễn Văn Cừ nối dài, Phường An Bình, TP. Cần Thơ', 10.0178, 105.7556, 3000, '{"label":"Mở cửa 24/7","open":"00:00","close":"23:59"}', TRUE, 15000, 150000, 'Tạp hóa, sữa, nước nóng, đồ dùng y tế cơ bản gần BV ĐH Y Dược.', 'v1:b7e5d009e3a893efa18f7bbe:802eb5e334f4c38af3d53bd5623f339f:bf3639f89591e55644e5', '0988 *** 212', 'osm_overpass', 3, 100.0, 14)
) AS v(
  slug, name, cat, tier, trust, mon_tier, amode, onduty, wslug, addr, lat, lng,
  rad, hours, latenight, pmin, pmax, pnote, penc, pmask, src, revs, hrate, calls
)
ON CONFLICT (slug) DO NOTHING;

-- 4. Seed 4 Hàng đợi Nguồn Mẫu (Admin Portal Tab 1)
WITH ct AS (SELECT id FROM public.tramds_provinces WHERE slug = 'can-tho' LIMIT 1)
INSERT INTO public.tramds_source_candidates (
  display_name, category, province_id, ward_id, address_text, lat, lng, location,
  phone_masked, source_type, external_ref, source_url, raw_excerpt,
  feedback_positive_count, feedback_negative_count, ai_feedback_summary, status, admin_notes
)
SELECT
  v.name, v.cat, ct.id,
  (SELECT id FROM public.tramds_wards WHERE slug = v.wslug LIMIT 1),
  v.addr, v.lat, v.lng, ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
  v.pmask, v.stype, v.extref, v.url, v.excerpt,
  v.pos, v.neg, v.aisum, v.st, v.notes
FROM ct
CROSS JOIN (VALUES
  ('Cứu Hộ Ô Tô & Vá Vỏ Lưu Động Võ Văn Kiệt', 'vehicle_rescue', 'phuong-long-tuyen', 'Đường Võ Văn Kiệt gần sân bay Cần Thơ', 10.0582, 105.7341, '0907 *** 881', 'admin_quick_import', 'seed-qi-01', 'https://openstreetmap.org', 'Bà con nhóm Cần Thơ khen anh thợ vá vỏ đêm đường Võ Văn Kiệt làm nhanh, không hét giá.', 14, 0, 'Phản hồi rất tích cực (14 khen, 0 chê) — đề xuất ưu tiên liên hệ lên Tầng 1.', 'pending', 'Khu vực Long Tuyền đang thiếu Trạm Tầng 1 cứu hộ xe.'),
  ('Nhà Thuốc Gia Đình An Khánh 24h', 'night_pharmacy', 'phuong-an-binh', 'Đường Nguyễn Văn Cừ gần BV ĐH Y Dược', 10.0161, 105.7542, 'Chưa xác minh', 'osm_overpass', 'osm-node-990101', 'https://www.openstreetmap.org', 'amenity=pharmacy, opening_hours=24/7', 6, 0, 'Nguồn công khai OSM hợp lệ, cần Admin gọi xác nhận giờ trực đêm.', 'watching', 'Chờ xác minh dược sĩ trực sau 23h.'),
  ('Tổ Thợ Khóa Lưu Động Bình Thủy', 'lock_drain', 'phuong-binh-thuy', 'Gần Chợ Bình Thủy, đường CMT8', 10.0674, 105.7595, '0939 *** 442', 'admin_quick_import', 'seed-qi-02', NULL, 'Làm chìa xe máy & mở khóa cửa tận nhà khu Bình Thủy, đã liên hệ trao đổi khung giá.', 9, 1, '9 phản hồi tốt, 1 góp ý chờ hơi lâu giờ mưa — phù hợp liên kết.', 'contacted', 'Đã gửi bảng giá mẫu qua Zalo, hẹn xác minh biển hiệu chiều nay.'),
  ('Nhiệm vụ tìm nguồn: Thợ điện nước Cái Răng trực đêm', 'electrical_ac', 'phuong-cai-rang', 'Quốc lộ 1A — Chợ Cái Răng', 10.0025, 105.7604, 'Chưa có', 'demand_gap_task', 'seed-gap-01', NULL, 'Sinh tự động từ Demand Gap Radar: 6 lượt tìm thợ điện nước khuya chưa có Tầng 1.', 0, 0, 'Nhu cầu trống cao vào khung 20h–23h.', 'pending', 'Ưu tiên tìm 2 tổ thợ uy tín tại Cái Răng.')
) AS v(name, cat, wslug, addr, lat, lng, pmask, stype, extref, url, excerpt, pos, neg, aisum, st, notes)
ON CONFLICT (source_type, external_ref) DO NOTHING;

-- 5. Seed 5 Điểm Nhu Cầu Trống Mẫu (`tramds_unmet_demands` — Demand Gap Radar Tab 3)
WITH ct AS (SELECT id FROM public.tramds_provinces WHERE slug = 'can-tho' LIMIT 1)
INSERT INTO public.tramds_unmet_demands (
  category, raw_need, province_id, ward_id, lat, lng, location, urgency, device_hash
)
SELECT
  v.cat, v.need, ct.id,
  (SELECT id FROM public.tramds_wards WHERE slug = v.wslug LIMIT 1),
  v.lat, v.lng, ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
  v.urg, v.dhash
FROM ct
CROSS JOIN (VALUES
  ('vehicle_rescue', 'Xe tay ga bể bánh đoạn Võ Văn Kiệt gần sân bay Cần Thơ lúc 22h', 'phuong-long-tuyen', 10.0569, 105.7312, 'emergency', 'seed_gap_dev_01'),
  ('vehicle_rescue', 'Chết máy xe máy gần cầu Bình Thủy cần cứu hộ gấp', 'phuong-binh-thuy', 10.0661, 105.7611, 'emergency', 'seed_gap_dev_02'),
  ('lock_drain', 'Quên chìa khóa cửa nhà ở khu Bình Thủy tối muộn', 'phuong-binh-thuy', 10.0692, 105.7574, 'urgent', 'seed_gap_dev_03'),
  ('electrical_ac', 'Nhảy CB mất điện cục bộ gần Chợ Cái Răng cần thợ', 'phuong-cai-rang', 10.0021, 105.7598, 'urgent', 'seed_gap_dev_04'),
  ('night_pharmacy', 'Tìm nhà thuốc trực đêm gần KDC Nam Long Hưng Phú', 'phuong-hung-phu', 10.0176, 105.7931, 'urgent', 'seed_gap_dev_05')
) AS v(cat, need, wslug, lat, lng, urg, dhash)
WHERE NOT EXISTS (SELECT 1 FROM public.tramds_unmet_demands LIMIT 1);
