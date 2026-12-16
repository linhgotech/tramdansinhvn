# 06. SYSTEM ARCHITECTURE & POSTGIS DATABASE DESIGN (v2.0)
**Vai trò:** Agent 6 — Chief Software Architect / Tech Lead  
**Hệ thống:** Trạm Dân Sinh v2.0 — Voice-First & Hyper-Local Station Engine  
**Tên miền vận hành:** `https://tramdansinh.mapz.vn` *(sẵn sàng đổi sang `tramdansinh.vn`)*  
**Quy ước Database:** 100% 10 bảng V2.0 mang tiền tố `tramds_` để cô lập hoàn toàn với các dự án khác trên cùng Supabase DB; các bảng V1.0 lỗi thời được dọn sạch trong migration `001`.

---

## 1. Sơ đồ Kiến trúc Tổng thể (Zero-Cost Split Read/Write + Voice AI + External Ingestion)

```mermaid
flowchart TD
    User["Cư dân / Chủ Trạm / Admin"] --> CF["Cloudflare DNS & Turnstile (Invisible/Managed)"]
    CF --> Vercel["Vercel Edge & Next.js App Router (apps/web)"]

    subgraph ClientPWA["Client PWA (tramdansinh.mapz.vn)"]
        VAD["MediaRecorder WebM/Opus + Client VAD (Web Audio RMS)"]
        MapUI["MapLibre GL JS + OpenFreeMap Vector Tiles (0 đồng)"]
    end

    User --> ClientPWA

    subgraph EdgeRead["Luồng Đọc Biên & SEO (Không qua Render Cold-Start)"]
        Vercel -->|"ISR 15-30m (/dia-phuong, /dich-vu)"| SupaAnon["Supabase PostGIS RPC (anon + RLS)"]
    end

    subgraph RenderCore["Render Free Web Service 512MB RAM (apps/api - Fastify)"]
        VoiceAPI["POST /api/v1/voice/resolve (1-Shot Multimodal)"]
        StationAPI["POST /stations/:id/reveal-phone & /reviews"]
        AdminAPI["Admin RBAC + Quick-Import AI + Promote + Partner Toggle"]
        CronAPI["POST /api/v1/cron/reputation-sweep (02:30)"]
    end

    ClientPWA -->|"Audio <50KB / Text + Turnstile"| VoiceAPI
    VoiceAPI -->|"Structured JSON (Chống Prompt Injection)"| Gemini["Gemini 2.5 Flash Multimodal API"]
    RenderCore -->|"Supavisor Transaction Pooler (Port 6543)"| SupaAdmin["Supabase PostgreSQL + PostGIS (10 bảng tramds_*)"]

    subgraph GitHubOffload["GitHub Actions (Ngoài Render — 0 MB RAM Render)"]
        OSMSync["scripts/ingestion/sync_public_places.ts (OSM Overpass)"] -->|"Đẩy nguồn chờ duyệt"| SupaAdmin
        KeepAlive["Maintenance Cron: Keep-Alive 06:00-23:30 & Sweep 02:30"] --> RenderCore
    end
```

---

## 2. Thiết kế 10 Bảng PostGIS V2.0 (`tramds_*`)

| Bảng (`public.tramds_*`) | Các cột trọng yếu | Chỉ mục (Indexes) | Chính sách RLS (Zero-Trust RBAC) |
| :--- | :--- | :--- | :--- |
| `tramds_provinces` | `id`, `code`, `slug`, `name`, `region`, `center_lat`, `center_lng`, `ward_count` (34 tỉnh) | `UNIQUE(slug)` | Public `SELECT`; Root Admin / `service_role` ghi |
| `tramds_wards` | `id`, `province_id`, `slug`, `name`, `legacy_names TEXT[]`, `geom GEOGRAPHY(POINT,4326)` (3.321 xã/phường) | `GIST(geom)`, `GIN(legacy_names)`, `UNIQUE(province_id, slug)` | Public `SELECT`; Admin / `service_role` ghi |
| `tramds_admin_profiles` | `user_id` (PK), `email`, `full_name`, `role` (`root_admin` \| `local_admin`), `assigned_province_ids UUID[]`, `is_active` | `BTREE(role, is_active)` | User xem hồ sơ của mình; `root_admin` toàn quyền |
| `tramds_stations` | `location GEOGRAPHY(POINT,4326)`, `category` (6 nhóm), `tier` (`verified_anchor` \| `community_listed`), `status` (`active` \| `monitoring` \| `suspended`), `trust_score` (0–100), `monitoring_tier` (`hot` \| `stable` \| `cold`), `anchor_mode` (`fixed` \| `on_duty_enabled`), `is_on_duty`, `service_radius_m`, `operating_hours JSONB`, `is_late_night`, `price_min`, `price_max`, `phone_encrypted` (AES-256-GCM), `phone_masked`, `source_origin`, `owner_user_id`, `last_verified_at` | `GIST(location)`, `BTREE(category, tier, status, is_on_duty DESC, trust_score DESC)`, `BTREE(monitoring_tier, last_verified_at)` | **Column Isolation:** `REVOKE` toàn bộ + chỉ `GRANT SELECT` các cột công khai (chặn tuyệt đối `phone_encrypted` với `anon`/`authenticated`); Owner tự đổi `is_on_duty`; Local Admin quản lý tỉnh được giao |
| `tramds_source_candidates` | `display_name`, `category`, `province_id`, `ward_id`, `address_text`, `lat`, `lng`, `phone_encrypted`, `phone_masked`, `source_type` (`osm_overpass` \| `admin_quick_import` \| `demand_gap_task`), `source_url`, `raw_excerpt`, `feedback_positive_count`, `feedback_negative_count`, `ai_feedback_summary`, `status` (`pending` \| `watching` \| `contacted` \| `approved` \| `rejected`), `admin_notes` | `GIST(location)`, `BTREE(status, province_id, created_at DESC)` | Khóa hoàn toàn `anon`/`authenticated`; chỉ `local_admin` (theo tỉnh) & `root_admin` |
| `tramds_station_claims` | `station_id`, `claimant_name`, `claimant_phone_encrypted`, `claimant_phone_masked`, `proof_note`, `status` (`pending` \| `verified` \| `rejected`) | `BTREE(status, created_at DESC)` | Khóa `anon`/`authenticated`; chỉ Admin & `service_role` |
| `tramds_voice_requests` | `input_mode` (`voice_opus` \| `text` \| `quick_chip`), `intent_category`, `urgency`, `extracted_slots JSONB`, `needs_clarification`, `matched_count`, `tier1_matched_count`, `location`, `device_hash` *(KHÔNG lưu file audio thô)* | `BTREE(created_at DESC)`, `BTREE(intent_category)` | Khóa `anon`/`authenticated`; chỉ Admin & `service_role` |
| `tramds_unmet_demands` | `category`, `raw_need`, `province_id`, `ward_id`, `location`, `lat`, `lng`, `urgency`, `device_hash`, `resolved_station_id`, `created_at` | `GIST(location)`, `BTREE(province_id, category, created_at DESC)` | Khóa `anon`/`authenticated`; chỉ Admin & `service_role` |
| `tramds_call_sessions` | `station_id`, `device_hash`, `ip_hash`, `caller_lat`, `caller_lng`, `turnstile_verified`, `review_token_hash`, `review_submitted`, `expires_at` | `BTREE(station_id, created_at DESC)`, `BTREE(device_hash, created_at DESC)` | Khóa tuyệt đối `anon`/`authenticated`; chỉ `service_role` |
| `tramds_station_reviews` | `station_id`, `call_session_id` (`UNIQUE`), `is_helpful`, `answered`, `rating`, `report_reason` (`none` \| `overcharging` \| `unreachable` \| `scam` \| `rude`), `comment`, `status` | `BTREE(station_id, status, created_at DESC)` | Public đọc `status = 'published'`; chỉ ghi qua Backend xác minh `call_session_id` |

---

## 3. Hàm SQL RPC Trọng yếu (`003_matching_and_trust_rpc.sql`)
1. **`match_nearby_stations(p_lat, p_lng, p_category, p_urgency, p_max_radius_m, p_limit)`:**
   - Truy vấn `ST_DWithin` dùng chỉ mục `GIST`, tính điểm tổng hợp `match_rank_score`:
     - Tầng 1 (`verified_anchor`): `+500`
     - Đang trực chiến (`is_on_duty = true`): `+220`; mở khuya (`is_late_night = true`) khi đang ban đêm hoặc `urgency = 'emergency'`: `+90`
     - `trust_score * 2.5` (tối đa `+250`)
     - Điểm gần khoảng cách: `GREATEST(0, 150 - (distance_meters / 40))`
     - Nằm trong bán kính phục vụ của trạm (`distance_meters <= service_radius_m`): `+60`
   - KHÔNG BAO GIỜ trả về cột `phone_encrypted`.
2. **`recalculate_station_trust_score(p_station_id)`:**
   - Tính nguyên tử công thức Trust Score 0–100 (`+40 Admin + 30 Bayesian Reviews + 20 Pickup + 10 Maturity - 50 Bad Penalties`), tự động phân tầng `monitoring_tier` (`hot` / `stable` / `cold`) và hạ `status = 'monitoring'` nếu điểm < 35.
3. **`get_demand_gap_hotspots(p_province_id, p_days)`:**
   - Tổng hợp `tramds_unmet_demands` chưa có `resolved_station_id` theo phường & nhóm dịch vụ kèm tọa độ trung tâm và số lượt thiếu Tầng 1 để vẽ **Demand Gap Radar** trên `/admin`.
