# 09. SECURITY AUDIT CHECKLIST (OWASP TOP 10 & SUPABASE RLS)
**Vai trò:** Agent 9 — QA/QC, Security & Load Testing Specialist  
**Hệ thống:** Trạm Dân Sinh (`tramdansinh.vn`)  
**Phạm vi kiểm toán:** Supabase PostgreSQL (`tramds_*`), Fastify API (`apps/api`), Next.js PWA (`apps/web`), CI/CD Workflows.

---

## 1. Kiểm toán Cách ly Cơ sở Dữ liệu & Supabase RLS (`tramds_*`)

| # | Hạng mục kiểm toán | Cơ chế kỹ thuật đã triển khai | Trạng thái |
| :-: | :--- | :--- | :---: |
| DB-01 | **100% bảng mang tiếp đầu ngữ `tramds_`** | Kiểm chứng qua `TRAMDS_TABLES` (`packages/shared`) & `001_initial_schema.sql`: đủ 11 bảng `tramds_provinces`, `tramds_wards`, `tramds_incidents`, `tramds_incident_votes`, `tramds_iot_stations`, `tramds_iot_water_readings`, `tramds_service_providers`, `tramds_call_sessions`, `tramds_provider_reviews`, `tramds_utility_schedules`, `tramds_partner_leads`. Không ảnh hưởng bảng dự án trước đó. | PASS |
| DB-02 | **100% bảng bật Row-Level Security (RLS)** | `ALTER TABLE public.tramds_* ENABLE ROW LEVEL SECURITY;` bật cho cả 11 bảng trong `002_rls_and_rpc.sql`. | PASS |
| DB-03 | **Chặn tuyệt đối lộ `phone_encrypted` qua `anon` key** | `REVOKE ALL ON public.tramds_service_providers FROM anon, authenticated;` kèm `GRANT SELECT (id, ..., phone_masked)` mức cột — loại trừ hoàn toàn cột `phone_encrypted`. | PASS |
| DB-04 | **Chặn đọc bảng nội bộ từ Client** | `REVOKE ALL` + Policy `USING (FALSE)` cho `tramds_call_sessions`, `tramds_incident_votes`, `tramds_partner_leads` và loại bỏ `api_key_hash`, `hmac_secret_ref`, `reporter_device_hash` khỏi quyền SELECT của `anon`. | PASS |
| DB-05 | **Chặn lộ `SUPABASE_SERVICE_ROLE_KEY` ở Frontend** | Toàn bộ thư mục `apps/web/src` chỉ dùng `NEXT_PUBLIC_SUPABASE_ANON_KEY`; kiểm tra tự động trong CI pipeline. | PASS |
| DB-06 | **Ràng buộc chống bỏ phiếu trùng & đánh giá ảo** | `UNIQUE(incident_id, device_hash)` trên `tramds_incident_votes`; `UNIQUE(call_session_id)` + FK tới `tramds_call_sessions` trên `tramds_provider_reviews`. | PASS |

---

## 2. Kiểm toán OWASP Top 10 (API & Web App)

| OWASP ID | Nguy cơ | Biện pháp phòng thủ đã triển khai | Kiểm chứng |
| :--- | :--- | :--- | :---: |
| **A01: Broken Access Control** | Cào SĐT thợ, giả mạo đánh giá, gọi nhầm Cron TTL Purge | `reveal-phone` yêu cầu Turnstile + Rate Limit 10/giờ; `reviews` yêu cầu `callSessionId` + `SHA-256(reviewToken)` so sánh `timingSafeEqual` trong hạn 72h; `cron/purge-expired` bắt buộc `CRON_SECRET` timing-safe. | `app.test.ts` |
| **A02: Cryptographic Failures** | Rò rỉ SĐT thợ/đối tác nếu lộ backup DB | Mã hóa **AES-256-GCM** (random 96-bit IV + 128-bit auth tag) trong `PhoneCipher`; `env.ts` chặn khởi động Production nếu còn dùng key mặc định. | `crypto.test.ts` |
| **A03: Injection (SQLi / XSS)** | SQL Injection qua tham số lọc, XSS trong mô tả sự cố & JSON-LD | 100% truy vấn tham số hóa qua Supabase PostgREST/RPC; validate đầu vào bằng **Zod** (`@tram-dan-sinh/shared`); JSON-LD escape ký tự `<` thành `\u003c` (`safeJsonLdString`). | `schemas/index.ts`, `seo-jsonld.ts` |
| **A04: Insecure Design** | Spam tọa độ giả ngoài VN, spam báo ngập phá hoại, bom ảnh tràn 1GB Storage | Ràng buộc tọa độ lãnh thổ VN ở cả Zod và SQL `CHECK`; nén WebP <120KB ở Client + giới hạn `file_size_limit = 131072` (128KB) tại bucket `tramds-incidents`; kiểm tra origin URL ảnh trong `IncidentService`. | `003_storage_and_ttl.sql`, `incident.service.ts` |
| **A05: Security Misconfiguration** | CORS mở rộng `*`, lộ stack trace, thiếu security headers | `@fastify/helmet`, `@fastify/cors` whitelist domain cụ thể, Global Error Handler ẩn stack trace, Next.js headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`). | `app.ts`, `next.config.ts` |
| **A07: Auth & IoT Spoofing** | Giả mạo trạm cảm biến IoT đẩy cảnh báo ngập giả | `POST /api/v1/iot/ingest` xác thực raw JSON bytes bằng **HMAC-SHA256**, kiểm tra `api_key_hash` và cửa sổ anti-replay ±300 giây. | `hmac.ts`, `app.test.ts` |
| **A09: Logging & Redaction** | Lộ secret/token trong log Render | Fastify Pino logger bật `redact` cho `authorization`, `x-cron-secret`, `x-tramds-api-key`, `x-tramds-signature`. | `app.ts` |
| **A10: DoS / Free Tier Exhaustion** | Tràn RAM 512MB Render hoặc hết dung lượng Supabase | `bodyLimit: 256KB` trên Fastify, composite Rate Limit (IP + `x-device-hash`), tách 90% lưu lượng Đọc sang Vercel ISR + Supabase, TTL Auto-Purge 7 ngày. | `app.ts`, `maintenance-cron.yml` |

---

## 3. Quy trình Kiểm tra Trước khi Release Production (Pre-Flight Gate)
1. Xác nhận `NODE_ENV=production`, `DEMO_MODE=false`, và đã sinh `PHONE_ENCRYPTION_KEY` mới bằng `crypto.randomBytes(32).toString('hex')`.
2. Đã cấu hình `TURNSTILE_SECRET_KEY` thật từ Cloudflare Dashboard trên Render và `NEXT_PUBLIC_TURNSTILE_SITE_KEY` trên Vercel.
3. Chạy thử truy vấn bằng `SUPABASE_ANON_KEY`:
   - `GET /rest/v1/tramds_service_providers?select=phone_encrypted` -> PHẢI trả về HTTP `403` / permission denied.
   - `GET /rest/v1/tramds_call_sessions?select=*` -> PHẢI trả về `403` hoặc mảng rỗng.
4. Chạy `npm run typecheck && npm run test:unit && npm run build` đạt 100% xanh.
5. Chạy k6 `tests/load/can-tho-tidal-surge.js` xác nhận `p(95) < 500ms` và không rò rỉ `phone_encrypted`.
