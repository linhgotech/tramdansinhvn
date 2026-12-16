# 10. HƯỚNG DẪN CẤU HÌNH CHI TIẾT TỪNG NỀN TẢNG & TỰ ĐỘNG ĐỒNG BỘ
**Repository GitHub:** `https://github.com/linhgotech/tramdansinhvn.git`  
**Kiến trúc 0 Đồng:** GitHub → Supabase (PostGIS `tramds_*`) → Cloudflare Turnstile → Render (Fastify API) → Vercel (Next.js PWA + SEO)

---

## TỔNG QUAN THỨ TỰ THỰC HIỆN (CHỈ 5 BƯỚC — KHOẢNG 12 PHÚT)

Thực hiện đúng thứ tự sau để các khóa (keys/URLs) nối khớp nhau ngay từ lần đầu:

1. **Bước 0 (30 giây):** Sinh bộ khóa bảo mật Production duy nhất trên máy bạn (`npm run setup:prod`).
2. **Bước 1 — Supabase:** Tạo bảng `tramds_*`, RLS, RPC, Storage bucket `tramds-incidents` và lấy 4 thông tin kết nối.
3. **Bước 2 — Cloudflare Turnstile:** Tạo widget chống cào SĐT thợ (miễn phí 100%) và lấy Site Key + Secret Key.
4. **Bước 3 — Render (Backend API):** Kết nối `render.yaml` từ repo `linhgotech/tramdansinhvn`, nhập biến môi trường, lấy `RENDER_API_URL` & Deploy Hook.
5. **Bước 4 — Vercel (Frontend PWA/SEO):** Import repo `linhgotech/tramdansinhvn`, đặt Root Directory = `apps/web`, nhập biến `NEXT_PUBLIC_*`, lấy Deploy Hook.
6. **Bước 5 — GitHub Actions Secrets (Kích hoạt Tự động Đồng bộ 100%):** Nhập 8 Secrets vào GitHub Repo -> từ đây mọi lần `git push` lên `main` (hoặc bấm 1 nút **Run workflow**) sẽ **TỰ ĐỘNG** migrate DB `tramds_*` lên Supabase → đồng bộ Render → đồng bộ Vercel → kiểm toán Zero-Trust → giữ ấm & tự dọn ảnh quá 7 ngày!

---

## BƯỚC 0: SINH BỘ KHÓA BẢO MẬT PRODUCTION (TRÊN MÁY CỦA BẠN)

Mở terminal tại thư mục dự án và chạy:
```bash
npm run setup:prod
```
Lệnh này **chạy hoàn toàn trên máy bạn** (không lưu lên Git) và in ra sẵn:
- `PHONE_ENCRYPTION_KEY` (64 ký tự hex chuẩn AES-256-GCM dùng mã hóa SĐT thợ)
- `CRON_SECRET` (khóa bảo vệ Cron dọn ảnh 7 ngày)
- `IOT_HMAC_SECRET_DEFAULT` (khóa ký HMAC-SHA256 cho trạm cảm biến mực nước IoT)
- **Đoạn SQL `UPDATE public.tramds_service_providers ...`** đã mã hóa lại 10 SĐT mẫu Cần Thơ khớp với `PHONE_ENCRYPTION_KEY` mới của bạn!

> Hãy copy kết quả ra Notepad tạm để dán vào các bước dưới, sau đó lưu vào Password Manager (Bitwarden / 1Password) và xóa file tạm.

---

## BƯỚC 1: CẤU HÌNH SUPABASE (DATABASE POSTGIS `tramds_*` & STORAGE)

### 1.1. Lấy 4 thông tin kết nối Supabase
Truy cập [https://supabase.com/dashboard](https://supabase.com/dashboard) → chọn Project của bạn (có thể dùng chung project cũ, **an toàn 100%** vì mọi bảng của Trạm Dân Sinh đều có tiền tố `tramds_`):

1. Vào **Project Settings → API**:
   - Copy **Project URL** → lưu làm `SUPABASE_URL` (dạng `https://xxxx.supabase.co`)
   - Copy **anon / public** key → lưu làm `SUPABASE_ANON_KEY`
   - Copy **service_role / secret** key → lưu làm `SUPABASE_SERVICE_ROLE_KEY` *(CHỈ đặt trên Render, TUYỆT ĐỐI KHÔNG đặt trên Vercel!)*
2. Vào **Connect** (nút xanh trên thanh top bar) → tab **Transaction pooler (Port 6543)**:
   - Copy chuỗi **URI** dạng `postgresql://postgres.<REF>:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`
   - Thay `[YOUR-PASSWORD]` bằng mật khẩu Database thật của bạn → lưu làm `DATABASE_URL` (và dùng làm `SUPABASE_DB_URL` trên GitHub để auto-migrate!).
   - *Lưu ý:* Nếu mật khẩu DB có ký tự đặc biệt (`@`, `#`, `$`, `%`, `/`), hãy URL-encode trước khi dán (VD `@` → `%40`).

### 1.2. Chạy Migration SQL & Dữ liệu mẫu Cần Thơ
Vào **SQL Editor → New Query**, dán và bấm **Run** lần lượt 4 file sau *(hoặc bỏ qua bước này nếu bạn để GitHub Actions Bước 5 tự chạy giúp)*:
1. `supabase/migrations/001_initial_schema.sql` (PostGIS + 11 bảng `tramds_*`)
2. `supabase/migrations/002_rls_and_rpc.sql` (RLS + khóa cột `phone_encrypted` + 3 RPC PostGIS)
3. `supabase/migrations/003_storage_and_ttl.sql` (Bucket `tramds-incidents` 128KB WebP + RPC TTL)
4. `supabase/seed/can_tho_seed.sql` (34 tỉnh/thành + phường Cần Thơ + 10 thợ + điểm ngập + lịch triều cường)
5. **Quan trọng:** Chạy tiếp đoạn SQL `UPDATE public.tramds_service_providers ...` sinh ra từ **Bước 0** (`npm run setup:prod`) để 10 SĐT mẫu giải mã khớp với `PHONE_ENCRYPTION_KEY` Production của bạn!

### 1.3. Kiểm tra nhanh trên Supabase
- Vào **Table Editor**: xác nhận xuất hiện đủ 11 bảng bắt đầu bằng `tramds_`, tất cả đều có biểu tượng ổ khóa **RLS Enabled**.
- Vào **Storage**: xác nhận xuất hiện bucket **`tramds-incidents`** ở chế độ Public read, upload giới hạn `128 KB`, chỉ nhận `.webp`.

---

## BƯỚC 2: CẤU HÌNH CLOUDFLARE TURNSTILE (CHỐNG CÀO SĐT THỢ — MIỄN PHÍ 100%)

1. Truy cập [https://dash.cloudflare.com](https://dash.cloudflare.com) → chọn menu **Turnstile** → bấm **Add widget**.
2. Điền thông tin:
   - **Widget Name:** `Tram Dan Sinh - Reveal Phone`
   - **Hostnames (bấm Add Hostnames):** thêm đầy đủ các domain sau:
     - `tramdansinh.vn`
     - `www.tramdansinh.vn`
     - `tramdansinhvn.vercel.app` *(hoặc subdomain `.vercel.app` thực tế của bạn ở Bước 4)*
     - `localhost` *(để test cục bộ)*
   - **Widget Mode:** chọn **Managed** (tự xác thực ngầm trong ~0.4 giây, không làm phiền người dân).
3. Bấm **Create** → copy 2 khóa:
   - **Site Key** → đặt vào Vercel (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`)
   - **Secret Key** → đặt vào Render (`TURNSTILE_SECRET_KEY`)

---

## BƯỚC 3: CẤU HÌNH RENDER FREE WEB SERVICE (BACKEND FASTIFY API)

1. Truy cập [https://dashboard.render.com](https://dashboard.render.com) → bấm **New +** → chọn **Blueprint**.
2. Chọn repository GitHub: **`linhgotech/tramdansinhvn`** (Render sẽ tự động đọc file `render.yaml` ở thư mục gốc).
3. Đặt **Blueprint Name:** `tram-dan-sinh-prod` và điền các biến môi trường đang chờ (`sync: false`):

| Tên biến (Key) | Giá trị cần nhập | Ghi chú |
| :--- | :--- | :--- |
| `SUPABASE_URL` | `https://xxxx.supabase.co` | Lấy ở Bước 1.1 |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbGci...` (service_role) | Lấy ở Bước 1.1 — Tuyệt đối bảo mật |
| `DATABASE_URL` | `postgresql://postgres.xxx:...@...:6543/postgres?pgbouncer=true` | Transaction Pooler Port 6543 |
| `PHONE_ENCRYPTION_KEY` | `<64 ký tự hex từ Bước 0>` | Bắt buộc khác key mẫu dev |
| `TURNSTILE_SECRET_KEY` | `<Secret Key từ Bước 2>` | Xác thực chống bot `/reveal-phone` |
| `CRON_SECRET` | `<CRON_SECRET từ Bước 0>` | Ghi đè trùng khớp với GitHub Secret |
| `IOT_HMAC_SECRET_DEFAULT` | `<IOT_HMAC_SECRET từ Bước 0>` | Ký HMAC-SHA256 cảm biến IoT |
| `CORS_ALLOWED_ORIGINS` | `https://tramdansinh.vn,https://www.tramdansinh.vn,https://tramdansinhvn.vercel.app,https://tramdansinhvn-*.vercel.app` | Cập nhật thêm domain Vercel thực tế nếu tên khác |

4. Bấm **Apply / Deploy** và chờ khoảng 2–3 phút đến khi trạng thái chuyển **Live** (xanh lá).
5. Copy **2 URL quan trọng trên Render**:
   - **Service URL** (VD: `https://tram-dan-sinh-api.onrender.com`) → lưu làm `RENDER_API_URL`. Mở thử `https://tram-dan-sinh-api.onrender.com/api/v1/health` thấy `{"status":"ok","database":{"ok":true,"mode":"supabase"}}` là THÀNH CÔNG!
   - Vào **Settings → Deploy Hook** → copy URL → lưu làm `RENDER_DEPLOY_HOOK_URL` (để GitHub Actions tự đồng bộ).

---

## BƯỚC 4: CẤU HÌNH VERCEL FREE (FRONTEND NEXT.JS PWA + SEO)

1. Truy cập [https://vercel.com/new](https://vercel.com/new) → bấm **Import** repository **`linhgotech/tramdansinhvn`**.
2. Cấu hình Project Settings:
   - **Framework Preset:** `Next.js`
   - **Root Directory:** bấm **Edit** → chọn **`apps/web`** *(rất quan trọng! Vercel sẽ tự động đọc `apps/web/vercel.json`)*.
3. Mở mục **Environment Variables** và nhập đúng **5 biến công khai (`NEXT_PUBLIC_*`)** sau *(TUYỆT ĐỐI KHÔNG nhập `SUPABASE_SERVICE_ROLE_KEY` ở đây!)*:

| Tên biến (Key) | Giá trị cần nhập |
| :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | `https://tramdansinh.vn` *(hoặc URL `.vercel.app` tạm thời trước khi trỏ tên miền)* |
| `NEXT_PUBLIC_API_URL` | `https://tram-dan-sinh-api.onrender.com` *(chính là `RENDER_API_URL` ở Bước 3)* |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGci...` *(CHỈ dùng **anon public key**)* |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | `<Site Key từ Bước 2>` |

4. Bấm **Deploy** và chờ ~1–2 phút.
5. Sau khi deploy xong:
   - Copy URL trang web (VD: `https://tramdansinhvn.vercel.app`) → lưu làm `VERCEL_WEB_URL`.
   - Nếu tên miền Vercel khác `tramdansinhvn.vercel.app`, quay lại Render → **Environment** cập nhật `CORS_ALLOWED_ORIGINS` & Cloudflare Turnstile thêm hostname đó.
   - Vào Vercel Project → **Settings → Git → Deploy Hooks** → tạo 1 hook tên `github-auto-sync` cho branch `main` → copy URL lưu làm `VERCEL_DEPLOY_HOOK_URL`.
   - *(Khi gắn tên miền chính thức `tramdansinh.vn`):* Vào Vercel → **Settings → Domains** → thêm `tramdansinh.vn` và `www.tramdansinh.vn`, sau đó trỏ DNS trên Cloudflare (`A @ -> 76.76.21.21`, `CNAME www -> cname.vercel-dns.com`).

---

## BƯỚC 5: CẤU HÌNH GITHUB SECRETS ĐỂ KÍCH HOẠT TỰ ĐỘNG ĐẨY & ĐỒNG BỘ 100%

Truy cập `https://github.com/linhgotech/tramdansinhvn/settings/secrets/actions` → bấm **New repository secret** và thêm **8 Secrets** sau:

| GitHub Secret Name | Giá trị | Tác dụng tự động |
| :--- | :--- | :--- |
| `SUPABASE_DB_URL` | Chuỗi `DATABASE_URL` Transaction Pooler (Bước 1.1) | Tự động chạy SQL migrations `tramds_*` lên Supabase mỗi khi có thay đổi |
| `SUPABASE_URL` | `https://xxxx.supabase.co` | Kiểm toán RLS tự động sau deploy |
| `SUPABASE_ANON_KEY` | Supabase `anon public key` | Kiểm toán Zero-Trust chặn `phone_encrypted` tự động |
| `RENDER_API_URL` | `https://tram-dan-sinh-api.onrender.com` | Keep-Alive 05:00–23:00, TTL Purge 03:00 sáng & Smoke Check |
| `RENDER_DEPLOY_HOOK_URL` | Render Deploy Hook URL (Bước 3) | Tự động kích hoạt deploy Render đồng bộ sau khi DB migrate xong |
| `VERCEL_WEB_URL` | `https://tramdansinh.vn` (hoặc URL Vercel) | Tự động kiểm tra SSR/SEO/JSON-LD/Sitemap sau deploy |
| `VERCEL_DEPLOY_HOOK_URL` | Vercel Deploy Hook URL (Bước 4) | Tự động kích hoạt deploy Vercel đồng bộ |
| `CRON_SECRET` | `<CRON_SECRET từ Bước 0>` (khớp với Render) | Gọi `POST /api/v1/cron/purge-expired` dọn ảnh quá 7 ngày lúc 03:00 sáng |

---

## KÍCH HOẠT ĐỒNG BỘ 1-CLICK & XÁC MINH TOÀN HỆ THỐNG

Ngay sau khi bạn nhập xong các mục trên:

### Cách 1: Tự động trên GitHub Actions (Khuyên dùng)
1. Vào tab **Actions** trên repo `https://github.com/linhgotech/tramdansinhvn/actions`.
2. Chọn workflow **"Auto-Sync & Deploy (Supabase + Render + Vercel + Zero-Trust Audit)"** → bấm **Run workflow** (tick chọn `run_can_tho_seed = true` nếu bạn chưa chạy seed thủ công ở Bước 1.2).
3. Hệ thống sẽ tự động tuần tự:
   - Đồng bộ toàn bộ schema `tramds_*` lên Supabase →
   - Kích hoạt & chờ Render API khỏe mạnh (`status: ok`) →
   - Kích hoạt đồng bộ Vercel Frontend →
   - Chạy kiểm toán Zero-Trust xác nhận **không lộ `phone_encrypted`**, JSON-LD SEO đầy đủ, `robots.txt`/`sitemap.xml`/`manifest.json` đạt chuẩn!

### Cách 2: Kiểm tra trực tiếp từ máy của bạn (5 giây)
```powershell
$env:SUPABASE_URL="https://xxxx.supabase.co"
$env:SUPABASE_ANON_KEY="your-anon-key"
$env:RENDER_API_URL="https://tram-dan-sinh-api.onrender.com"
$env:VERCEL_WEB_URL="https://tramdansinhvn.vercel.app"
npm run verify:live
```
Khi thấy dòng **`100% HỆ THỐNG ĐỒNG BỘ & ĐẠT CHUẨN PRODUCTION ZERO-TRUST!`**, nền tảng **Trạm Dân Sinh** đã chính thức vận hành Production hoàn chỉnh!
