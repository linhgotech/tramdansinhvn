# Trạm Dân Sinh (`tramdansinh.vn`)

> **Nền tảng Radar Dân Sinh & Mạng Lưới Tiện Ích Cấp Phường/Xã theo tọa độ GPS**  
> Triển khai Giai đoạn 1 tại **TP. Cần Thơ** (ngập triều cường, lịch điện/nước, cứu hộ xe ngập & gọi thợ uy tín 3km) — kiến trúc Programmatic SEO sẵn sàng phủ **34 tỉnh/thành & 3.321 xã/phường** toàn quốc với **chi phí hạ tầng 0 đồng**.

---

## 1. Kiến trúc & Điểm nhấn Sản xuất (Production-Ready)
- **Cô lập cơ sở dữ liệu (`tramds_`):** 100% 11 bảng PostgreSQL/PostGIS trong Supabase mang tiếp đầu ngữ `tramds_` (`tramds_provinces`, `tramds_wards`, `tramds_incidents`, `tramds_incident_votes`, `tramds_iot_stations`, `tramds_iot_water_readings`, `tramds_service_providers`, `tramds_call_sessions`, `tramds_provider_reviews`, `tramds_utility_schedules`, `tramds_partner_leads`) và Storage bucket `tramds-incidents`.
- **Hạ tầng 0 đồng (Zero-Cost Resilience):**
  - Bản đồ **MapLibre GL JS + OpenFreeMap/OSM Vector Tiles** (không dùng Google Maps API trả phí).
  - Tách luồng Đọc (`Vercel ISR + Supabase PostGIS RPC`) khỏi luồng Ghi (`Render Free Fastify API`) để tránh cold-start.
  - Tự nén ảnh sang **WebP < 120KB** bằng HTML5 Canvas API tại trình duyệt + GitHub Actions Cron tự dọn ảnh quá 7 ngày (`POST /api/v1/cron/purge-expired`).
- **Bảo mật Zero-Trust:**
  - 100% bảng bật **RLS** + khóa quyền SELECT mức cột cho `phone_encrypted`, `api_key_hash`, `hmac_secret_ref`.
  - Số điện thoại thợ mã hóa **AES-256-GCM**, chỉ giải mã qua `POST /api/v1/providers/:id/reveal-phone` có Cloudflare Turnstile + Rate Limit theo IP/Device Hash, tạo phiên gọi làm điều kiện bắt buộc cho **Verified Call-to-Review**.
  - Webhook cảm biến mực nước IoT (`POST /api/v1/iot/ingest`) xác thực **HMAC-SHA256** + anti-replay ±5 phút.

---

## 2. Cấu trúc Monorepo
```text
TRAM_DAN_SINH/
├── docs/                        # Tài liệu đầy đủ của Hội đồng 10 Chuyên gia
├── packages/shared/             # @tram-dan-sinh/shared: Zod schemas, Types, Time-Decay, 34 tỉnh & 8 dịch vụ
├── supabase/
│   ├── migrations/              # 001_initial_schema.sql, 002_rls_and_rpc.sql, 003_storage_and_ttl.sql
│   └── seed/can_tho_seed.sql    # 34 tỉnh + Phường Cần Thơ (legacy_names) + Điểm ngập + 10 Thợ + IoT + Lịch triều cường
├── apps/
│   ├── api/                     # Fastify + TypeScript Clean Architecture (Deploy Render Free)
│   └── web/                     # Next.js App Router + Tailwind + MapLibre GL JS + PWA (Deploy Vercel Free)
├── tests/                       # Playwright E2E + k6 500 VU Tidal Surge Load Test
├── .github/workflows/           # CI/CD + Keep-Alive & Daily TTL Auto-Purge Cron
└── render.yaml                  # Blueprint deploy tự động lên Render
```

---

## 3. Chạy nhanh trên máy cá nhân (< 3 phút)

```bash
# 1. Cài đặt dependencies toàn monorepo
npm install

# 2. Build gói dùng chung
npm run build:shared

# 3. Tạo file môi trường local (DEMO_MODE=true chạy ngay không cần kết nối DB)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 4. Chạy song song Backend API (cổng 4000) và Frontend Web (cổng 3000)
npm run dev:api
npm run dev:web
```

Kiểm tra chất lượng & unit test:
```bash
npm run typecheck
npm run test:unit
npm run build
```

---

## 4. Hướng dẫn Triển khai Production 0 Đồng (< 15 Phút)

### Bước 1: Đẩy mã nguồn lên GitHub (2 phút)
```bash
git init
git add .
git commit -m "feat: initial production release of Tram Dan Sinh"
git remote add origin https://github.com/<YOUR_USER>/tram-dan-sinh.git
git push -u origin main
```

### Bước 2: Khởi tạo Database PostGIS trên Supabase Free (4 phút)
1. Mở [Supabase Dashboard](https://supabase.com/dashboard) → tạo hoặc chọn dự án sẵn có (an toàn tuyệt đối nhờ tiền tố `tramds_`).
2. Vào **SQL Editor**, chạy lần lượt 4 file sau:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_rpc.sql`
   - `supabase/migrations/003_storage_and_ttl.sql`
   - `supabase/seed/can_tho_seed.sql` *(tuỳ chọn nạp dữ liệu khởi động TP. Cần Thơ)*
3. Vào **Project Settings → API** lấy:
   - `Project URL` (`SUPABASE_URL`)
   - `anon public key` (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `service_role secret key` (`SUPABASE_SERVICE_ROLE_KEY` — **chỉ đặt trên Render, tuyệt đối không đặt trên Vercel!**)
4. Vào **Database → Connection string → Transaction Pooler (Port 6543)** để lấy `DATABASE_URL`.

### Bước 3: Triển khai Backend API lên Render Free (4 phút)
1. Mở [Render Dashboard](https://dashboard.render.com) → **New → Blueprint** → kết nối repo GitHub chứa `render.yaml`.
2. Nhập các biến môi trường bí mật:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`
   - `PHONE_ENCRYPTION_KEY`: sinh mới bằng lệnh `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `TURNSTILE_SECRET_KEY`: lấy từ [Cloudflare Turnstile](https://dash.cloudflare.com/)
   - `CORS_ALLOWED_ORIGINS`: domain Vercel/chính thức của bạn (VD: `https://tramdansinh.vn,https://tram-dan-sinh.vercel.app`)
3. Chờ deploy xanh → kiểm tra `https://<your-render-url>/api/v1/health` trả về `{"status":"ok"}`.

> **Lưu ý mã hóa SĐT thật khi lên Production:** Nếu bạn thay `PHONE_ENCRYPTION_KEY` mới, hãy dùng tiện ích đi kèm để mã hóa SĐT đối tác trước khi cập nhật cột `phone_encrypted`:
> ```bash
> PHONE_ENCRYPTION_KEY=<64-hex-prod-key> npm run encrypt-phone --workspace=@tram-dan-sinh/api -- 0907123456
> ```

### Bước 4: Triển khai Frontend PWA + SEO lên Vercel Free (3 phút)
1. Mở [Vercel Dashboard](https://vercel.com/new) → Import repo GitHub.
2. Đặt **Root Directory** = `apps/web` (Vercel tự đọc `apps/web/vercel.json`).
3. Thêm Environment Variables (CHỈ biến `NEXT_PUBLIC_*`):
   - `NEXT_PUBLIC_SITE_URL` = `https://tramdansinh.vn`
   - `NEXT_PUBLIC_API_URL` = `https://<your-render-url>`
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://<YOUR_PROJECT_REF>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `<supabase-anon-key>`
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = `<cloudflare-turnstile-site-key>`
4. Bấm **Deploy**!

### Bước 5: Kích hoạt Cron Keep-Alive & TTL Auto-Purge trên GitHub Actions (2 phút)
Vào GitHub Repo → **Settings → Secrets and variables → Actions**, thêm 2 Repository Secrets:
- `RENDER_API_URL` = `https://<your-render-url>`
- `CRON_SECRET` = giá trị `CRON_SECRET` đã tạo trên Render.

Từ thời điểm này, `.github/workflows/maintenance-cron.yml` sẽ tự động:
- Ping `/api/v1/health` mỗi 14 phút khung 05:00–23:00 giờ Việt Nam (giữ ấm Render & Supabase).
- Dọn tự động toàn bộ ảnh sự cố quá 7 ngày vào 03:00 sáng hàng ngày.

---

## 5. Kiểm thử Tải & Bảo mật
- **Playwright E2E:** `npx playwright test --config=tests/playwright.config.ts`
- **k6 Load Test (500 VU đỉnh triều Cần Thơ):** `k6 run -e WEB_BASE_URL=https://tramdansinh.vn -e API_BASE_URL=https://<your-render-url> tests/load/can-tho-tidal-surge.js`
- **Báo cáo kiểm toán bảo mật:** xem chi tiết tại [`docs/09_SECURITY_AUDIT_CHECKLIST.md`](docs/09_SECURITY_AUDIT_CHECKLIST.md).
# tramdansinhvn
