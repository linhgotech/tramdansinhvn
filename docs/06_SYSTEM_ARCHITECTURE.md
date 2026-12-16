# 06. SYSTEM ARCHITECTURE & DATABASE DESIGN
**Vai trò:** Agent 6 — Chief Software Architect / Tech Lead  
**Hệ thống:** Trạm Dân Sinh (`tramdansinh.vn`)  
**Quy ước Database bắt buộc:** 100% bảng mang tiếp đầu ngữ `tramds_` để tách biệt hoàn toàn với các dự án khác dùng chung cơ sở dữ liệu Supabase.

---

## 1. Kiến trúc Tổng thể (Zero-Cost Split Read/Write Architecture)

Để triệt tiêu điểm yếu **cold start (ngủ đông sau 15 phút)** và giới hạn RAM 512MB của Render Free, kiến trúc tách đôi **Luồng Đọc (Read-Heavy)** và **Luồng Ghi/Bảo mật (Write & Privileged Operations)**:

```mermaid
flowchart TD
    User["Người dân / Trạm trưởng / Googlebot"] --> CF["Cloudflare DNS & Turnstile"]
    CF --> Vercel["Vercel Edge & Next.js App Router (apps/web)"]

    subgraph ReadPath["Luồng Đọc Tốc Độ Cao (Không qua Render Cold-Start)"]
        Vercel -->|"ISR + Edge Cache (SEO 3.321 Phường)"| SupaRead["Supabase PostGIS RPC (anon key + RLS)"]
        User -->|"Vector Tiles 0 đồng"| OSM["OpenFreeMap / OSM Vector Tiles"]
        User -->|"Nén ảnh WebP < 120KB (Canvas API)"| SupaStorage["Supabase Storage (bucket: tramds-incidents)"]
    end

    subgraph WritePath["Luồng Ghi, Mã hóa & Bảo mật Zero-Trust"]
        Vercel -->|"POST /incidents, /reveal-phone, /reviews"| RenderAPI["Render Free Web Service — Fastify API (apps/api)"]
        IoT["Trạm cảm biến mực nước ESP32"] -->|"HMAC-SHA256 POST /api/v1/iot/ingest"| RenderAPI
        GHA["GitHub Actions Maintenance Cron"] -->|"Keep-Alive & 03:00 TTL Purge"| RenderAPI
        RenderAPI -->|"Supavisor Transaction Pooler (Port 6543)"| SupaAdmin["Supabase PostgreSQL + PostGIS (service_role)"]
        RenderAPI -->|"Xóa ảnh quá 7 ngày"| SupaStorage
    end
```

---

## 2. Thiết kế Cơ sở Dữ liệu PostgreSQL + PostGIS (Tiếp đầu ngữ `tramds_`)

Toàn bộ định nghĩa nằm trong `supabase/migrations/001_initial_schema.sql`, `002_rls_and_rpc.sql`, `003_storage_and_ttl.sql`.

### 2.1. Danh mục 11 Bảng Chính (`tramds_*`)
| Tên bảng | Mục đích | Chỉ mục trọng yếu (Indexes) | Chính sách RLS & Bảo mật |
| :--- | :--- | :--- | :--- |
| `tramds_provinces` | 34 tỉnh/thành phố mới của Việt Nam | `UNIQUE(slug)`, `UNIQUE(code)` | Public `SELECT`; chỉ `service_role` được ghi |
| `tramds_wards` | 3.321 xã/phường, cột `legacy_names TEXT[]` tra cứu tên cũ–mới, tọa độ PostGIS `geom` | `UNIQUE(province_id, slug)`, `GIST(geom)`, `GIN(legacy_names)` | Public `SELECT`; chỉ `service_role` được ghi |
| `tramds_incidents` | Điểm ngập (Mức 1–3), đào đường, kẹt xe, mất điện/nước; điểm tin cậy Time-Decay & nguồn IoT | `GIST(location)`, `BTREE(status, expires_at)`, `BTREE(ward_id)` | Public `SELECT` chỉ với `status = 'active'` & `confidence_score >= 25`; mọi ghi đi qua API/RPC kiểm duyệt |
| `tramds_incident_votes` | Phiếu đồng thuận (`confirm` / `deny` / `resolved`), chống spam 1 thiết bị / 1 sự cố | `UNIQUE(incident_id, device_hash)`, `GIST(voter_location)` | Khóa đọc trực tiếp `anon` (chống lộ `device_hash`); thao tác qua `SECURITY DEFINER` RPC hoặc `service_role` |
| `tramds_iot_stations` | Danh mục trạm cảm biến mực nước ESP32/MQTT Cần Thơ (ngưỡng cảnh báo cm, trạng thái pin) | `UNIQUE(station_code)`, `GIST(location)` | Public `SELECT` **chỉ các cột không nhạy cảm** (khóa `api_key_hash`, `hmac_secret_ref` bằng Column Privilege) |
| `tramds_iot_water_readings` | Chuỗi thời gian mực nước (cm), lượng mưa, RSSI từ cảm biến IoT | `BTREE(station_id, recorded_at DESC)` | Public `SELECT` dữ liệu 7 ngày gần nhất; chỉ `service_role` được `INSERT` qua `/api/v1/iot/ingest` |
| `tramds_service_providers` | Hồ sơ thợ 8 nhóm dịch vụ, tọa độ PostGIS, khung giá minh bạch, `phone_encrypted` (AES-256-GCM) | `GIST(location)`, `BTREE(service_category, is_verified)`, `UNIQUE(slug)` | **Zero-Trust Defense-in-Depth:** RLS bật + **REVOKE SELECT cột `phone_encrypted`** với `anon` & `authenticated`! |
| `tramds_call_sessions` | Nhật ký mở số điện thoại (`reveal-phone`), lưu `review_token_hash` & hạn 72h cho Verified Call-to-Review | `BTREE(provider_id, created_at DESC)`, `BTREE(device_hash, created_at DESC)` | Khóa hoàn toàn `anon`/`authenticated`; chỉ `service_role` đọc/ghi |
| `tramds_provider_reviews` | Đánh giá thợ có xác thực cuộc gọi (`UNIQUE(call_session_id)`), chấm giá minh bạch & đúng giờ | `BTREE(provider_id, created_at DESC)`, `UNIQUE(call_session_id)` | Public `SELECT` chỉ bản ghi `status = 'published'`; `INSERT` chỉ qua Backend sau khi xác minh `tramds_call_sessions` |
| `tramds_utility_schedules` | Lịch cắt điện, cắt nước, giờ đỉnh triều cường theo tỉnh/phường | `BTREE(ward_id, start_time)`, `BTREE(province_id, schedule_type)` | Public `SELECT`; chỉ `service_role` cập nhật |
| `tramds_partner_leads` | Hồ sơ đăng ký thợ đối tác & Trạm trưởng địa bàn kèm điểm Lead Scoring (`hot`/`warm`/`cold`) | `BTREE(lead_tier, created_at DESC)` | Khóa hoàn toàn `anon`/`authenticated`; chỉ `service_role` đọc/ghi |

### 2.2. Hàm SQL RPC Tối ưu PostGIS (`002_rls_and_rpc.sql`)
1. **`get_nearby_incidents(p_lat, p_lng, p_radius_meters, p_category)`:**
   - Sử dụng `ST_DWithin(i.location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography, p_radius_meters)` khai thác trực tiếp chỉ mục `GIST`.
   - Tính toán `live_confidence_score` tức thì theo công thức hàm mũ bán rã `base_confidence * POWER(2, -(elapsed_minutes / half_life))` ngay trong SQL, tự động loại các điểm có điểm sống `< 25` hoặc đã quá `expires_at`.
2. **`get_nearby_providers(p_lat, p_lng, p_radius_meters, p_category, p_verified_only, p_limit)`:**
   - Tìm thợ trong bán kính `p_radius_meters` (mặc định 3000m) có tính `distance_meters = ROUND(ST_Distance(...))`.
   - Chỉ trả về các cột công khai (`phone_masked`, KHÔNG bao giờ trả `phone_encrypted`).
   - Xếp hạng thông minh: Ưu tiên gói `verified_pro` / `hyperlocal_ads` > `verified_basic` > `is_verified` > khoảng cách gần nhất > điểm đánh giá cao nhất.
3. **`confirm_incident_with_decay(p_incident_id, p_device_hash, p_vote_type, p_voter_lat, p_voter_lng)`:**
   - Thực thi nguyên tử (Atomic Transaction) với `FOR UPDATE` chống race-condition: chèn phiếu vào `tramds_incident_votes`, tính trọng số khoảng cách $w_d$, cập nhật `confidence_score`, `base_confidence`, `confirmations_count`/`denials_count`, `last_confirmed_at`, gia hạn hoặc tự đóng sự cố (`resolved`/`expired`).

---

## 3. Chiến lược Kết nối & Tối ưu Hóa Chi phí (Supavisor + Shared Package)

- **Supabase Transaction Pooler (Supavisor — Port `6543`):** `apps/api` kết nối bằng `supabase-js` (HTTPS REST/RPC qua PostgREST của Supabase, không tốn pool TCP khi idle) và hỗ trợ tùy chọn `DATABASE_URL` qua Supavisor Transaction Mode (`?pgbouncer=true`) cho migration/tác vụ batch.
- **Chia sẻ TypeScript & Zod 100% (`packages/shared`):**
  - Mọi Zod schema (`CreateIncidentSchema`, `ConfirmIncidentSchema`, `RevealPhoneSchema`, `CreateReviewSchema`, `IoTIngestSchema`, `CreatePartnerLeadSchema`), hằng số bảng `TRAMDS_TABLES`, danh mục 8 dịch vụ, 34 tỉnh/thành và hàm `calculateDecayedConfidence()` nằm trong `@tram-dan-sinh/shared`, được import trực tiếp ở cả `apps/api` và `apps/web` để tránh lệch hợp đồng dữ liệu.

---

## 4. Kiến trúc Clean Architecture của Backend (`apps/api`)

```text
apps/api/src/
├── config/                 # Env validation bằng Zod, cấu hình CORS/RateLimit/Crypto
├── infrastructure/
│   ├── crypto/             # AES-256-GCM phone cipher, SHA-256 hashing, HMAC-SHA256 IoT verifier
│   ├── security/           # Cloudflare Turnstile verification
│   └── supabase/           # Supabase Admin client (service_role) + Repositories cho bảng tramds_*
├── application/services/   # Business Logic: IncidentService, ProviderService, IoTService, CronPurgeService, PartnerLeadService
└── interfaces/http/
    ├── plugins/            # Helmet, CORS strict, Rate Limit, Error Handler (không lộ stack trace)
    └── routes/v1/          # health, incidents, providers, iot, cron, wards, partners
```
