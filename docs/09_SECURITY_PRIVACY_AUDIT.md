# 09. SECURITY, ANTI-BOT & DECREE 13/2023/NĐ-CP PRIVACY AUDIT (v2.0)
**Vai trò:** Agent 9 — QA/QC, Security & Load Testing Specialist  
**Hệ thống:** Trạm Dân Sinh v2.0 (`tramdansinh.mapz.vn`)

---

## 1. Kiểm toán Tuân thủ Nghị định 13/2023/NĐ-CP (Bảo vệ Dữ liệu Cá nhân)
| # | Quy định & Nguyên tắc | Thiết kế Triển khai Thực tế trong V2.0 | Trạng thái |
| :-: | :--- | :--- | :---: |
| PD-01 | **Tối thiểu hóa dữ liệu (Data Minimization) với giọng nói** | File ghi âm `WebM/Opus` chỉ nằm trên RAM trong < 2 giây để gửi sang Gemini Flash trích xuất ý định, **TUYỆT ĐỐI KHÔNG lưu file âm thanh thô** vào Database hay Storage. `tramds_voice_requests` chỉ lưu JSON ý định đã chuẩn hóa. | PASS |
| PD-02 | **Không công khai SĐT cá nhân trái phép từ mạng xã hội** | Luồng thu thập tự động (`sync_public_places.ts`) chỉ lấy điểm công khai hợp pháp từ OpenStreetMap Overpass và đưa vào hàng đợi `tramds_source_candidates` chờ Admin duyệt; dữ liệu từ Facebook/hội nhóm phải qua Admin Quick-Import kiểm duyệt thủ công. | PASS |
| PD-03 | **Bảo vệ SĐT Trạm bằng Mã hóa & Quyền mở khóa có kiểm soát** | Mọi SĐT lưu dưới dạng ciphertext **AES-256-GCM** (`phone_encrypted`), khóa quyền `SELECT` ở mức cột PostgreSQL đối với `anon`/`authenticated`; chỉ giải mã qua `POST /api/v1/stations/:id/reveal-phone` có Cloudflare Turnstile + Rate Limit. | PASS |
| PD-04 | **Quyền đính chính / Claim / Xóa của Chủ cơ sở** | Điểm tham khảo Tầng 2 luôn có nút **"Tôi là chủ cơ sở này"** (`tramds_station_claims`) để chủ cơ sở xác minh, cập nhật hoặc yêu cầu ẩn/xóa thông tin. | PASS |
| PD-05 | **Lưu trữ có thời hạn (Retention TTL)** | `POST /api/v1/cron/reputation-sweep` định kỳ 02:30 sáng tự động xóa `tramds_voice_requests` và `tramds_call_sessions` cũ quá 90 ngày (bảo vệ quyền riêng tư + hạn mức 500MB DB). | PASS |

---

## 2. Kiểm toán Bảo mật OWASP Top 10, Chống Bot 2 Lớp & Chống Prompt Injection
| Hạng mục | Cơ chế Phòng thủ | Vị trí Mã nguồn |
| :--- | :--- | :--- |
| **A01 — Broken Access Control & RBAC** | 10/10 bảng `tramds_*` bật RLS (`002_rls_policies.sql`); `local_admin` bị giới hạn theo `assigned_province_ids`; `root_admin` quản trị toàn quốc; xác thực JWT Supabase ở `auth-rbac.ts` (kèm khóa riêng khi test/dev). | `002_rls_policies.sql`, `auth-rbac.ts` |
| **A02 — Cryptographic Failures** | Mã hóa SĐT bằng AES-256-GCM (IV ngẫu nhiên 96-bit + auth tag 128-bit); Webhook đối tác xác thực HMAC-SHA256; `CRON_SECRET` so sánh timing-safe; chặn khởi động Production nếu còn dùng key mặc định. | `phone-cipher.ts`, `hmac.ts`, `env.ts` |
| **A03 — SQL Injection, XSS & Prompt Injection** | 100% truy vấn tham số hóa qua Supabase RPC/PostgREST + Zod validation; JSON-LD escape `<` thành `\u003c`; **Gemini Flash System Prompt hardening**: tách biệt chỉ thị hệ thống khỏi dữ liệu người dùng, ép **Structured JSON Output Schema**, xác thực lại đầu ra LLM bằng Zod trước khi gọi PostGIS. | `gemini-voice.ts`, `seo-jsonld.ts`, `schemas/index.ts` |
| **Anti-Bot Lớp 1 (Chạy ngầm)** | Cloudflare Turnstile (Managed/Invisible) + Composite Rate Limit (`IP + x-device-hash`) + Client-side **VAD** (Web Audio API RMS lọc file âm thanh rỗng/bot auto-scan trước khi gửi). | `VoiceRecorderButton.tsx`, `turnstile.ts`, `app.ts` |
| **Anti-Bot Lớp 2 (Slot-Filling)** | Nhu cầu điều phối đặc thù thiếu thông tin bị yêu cầu trả lời 1–2 câu ngắn + xác nhận SĐT trước khi cho phép mở khóa danh sách thợ tận nơi; chống cào hàng loạt qua `/reveal-phone` (tối đa 10 lượt/giờ/thiết bị). | `voice.service.ts`, `stations.routes.ts` |
| **A05 / A10 — Render 512MB RAM Guard** | **0 Puppeteer / 0 Playwright / 0 Selenium** trong `apps/api/package.json`; `bodyLimit = 600KB`; audio limit <= 500KB; Pino logger redact toàn bộ `authorization`, `x-cron-secret`, `x-admin-api-key`, `x-webhook-signature`. | `apps/api/package.json`, `app.ts` |

---

## 3. Checklist Xác minh Trước khi Go-Live (`tramdansinh.mapz.vn`)
1. Xác nhận `apps/api/package.json` KHÔNG chứa `puppeteer`, `playwright`, `selenium-webdriver`.
2. Xác nhận `apps/web/src` KHÔNG chứa `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `PHONE_ENCRYPTION_KEY`.
3. Xác nhận `GET /rest/v1/tramds_stations?select=phone_encrypted` bằng `SUPABASE_ANON_KEY` trả về HTTP `403` (bị khóa mức cột).
4. Xác nhận `GET /robots.txt` trên `https://tramdansinh.mapz.vn/robots.txt` chứa `Disallow: /admin` và `Disallow: /partner`.
5. Chạy `npm run typecheck`, `npm run test:unit`, `npm run build:web` đạt 100% xanh.
