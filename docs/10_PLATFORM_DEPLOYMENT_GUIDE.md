# 10. HƯỚNG DẪN CẤU HÌNH CHI TIẾT TỪNG NỀN TẢNG — TRẠM DÂN SINH v2.0
**Tên miền phụ hiện tại:** `https://tramdansinh.mapz.vn` *(khi đổi sang tên miền chính thức `tramdansinh.vn` chỉ cần đổi 1 biến `NEXT_PUBLIC_SITE_URL` trên Vercel và thêm domain vào Cloudflare Turnstile)*  
**GitHub Repository:** `https://github.com/linhgotech/tramdansinhvn.git`

---

## BƯỚC 0: SINH BỘ KHÓA BẢO MẬT V2.0 TRÊN MÁY CÁ NHÂN (30 GIÂY)
Chạy tại thư mục gốc dự án:
```powershell
npm run setup:prod
```
Copy lại 4 khóa sinh cục bộ (`PHONE_ENCRYPTION_KEY`, `CRON_SECRET`, `PARTNER_WEBHOOK_SECRET`, `ADMIN_BOOTSTRAP_TOKEN`) và 12 dòng SQL `UPDATE public.tramds_stations ...`.

---

## BƯỚC 1: SUPABASE (DỌN BẢNG V1 + NẠP 10 BẢNG POSTGIS V2.0 `tramds_*`)
1. Vào [supabase.com/dashboard](https://supabase.com/dashboard) → mở Project của bạn.
2. Vào **Project Settings → API**, lấy:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY` *(CHỈ dùng trên Vercel)*
   - `SUPABASE_SERVICE_ROLE_KEY` *(CHỈ dùng trên Render & GitHub Actions OSM Ingestion)*
3. Bấm **Connect → Transaction Pooler (Port `6543`, IPv4)** để lấy `DATABASE_URL`:
   `postgresql://postgres.<REF>:<MAT_KHAU_DB>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require`
4. Vào **SQL Editor → New Query**, chạy lần lượt 5 đoạn sau *(Migration `001` tự động dọn sạch các bảng V1.0 lỗi thời và giữ nguyên mọi bảng không có tiền tố `tramds_`)*:
   1. `supabase/migrations/001_core_postgis_schema.sql`
   2. `supabase/migrations/002_rls_policies.sql`
   3. `supabase/migrations/003_matching_and_trust_rpc.sql`
   4. `supabase/seed/can_tho_seed.sql`
   5. **12 dòng SQL `UPDATE public.tramds_stations ...`** từ **Bước 0**.
5. *(Tùy chọn tạo Root Admin qua Supabase Auth)*: Vào **Authentication → Users** tạo user email quản trị của bạn → lấy `User UID` → chạy lệnh SQL:
   ```sql
   INSERT INTO public.tramds_admin_profiles (user_id, email, full_name, role, assigned_province_ids)
   VALUES ('<USER_UID>', 'email-cua-ban@gmail.com', 'Root Admin', 'root_admin', ARRAY[]::UUID[]);
   ```

---

## BƯỚC 2: GOOGLE AI STUDIO (GEMINI FLASH API KEY — MIỄN PHÍ)
1. Truy cập [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) → **Create API key**.
2. Copy key để đặt vào biến `GEMINI_API_KEY` trên **Render** *(TUYỆT ĐỐI KHÔNG đặt trên Vercel)*.

---

## BƯỚC 3: CLOUDFLARE TURNSTILE & DNS (`tramdansinh.mapz.vn`)
1. Vào [dash.cloudflare.com](https://dash.cloudflare.com) → **Turnstile → Add widget**:
   - **Hostnames:** `tramdansinh.mapz.vn`, `tramdansinh.vn`, `www.tramdansinh.vn`, `tramdansinhvn.vercel.app`, `localhost`
   - **Mode:** `Managed`
   - Copy **Site Key** (cho Vercel) và **Secret Key** (cho Render).
2. Trên DNS của tên miền `mapz.vn`, thêm bản ghi trỏ tên miền phụ về Vercel:
   - `CNAME` | Name: `tramdansinh` | Target: `cname.vercel-dns.com` *(Proxy status: DNS only khi mới verify SSL trên Vercel)*.

---

## BƯỚC 4: RENDER (`New + → Web Service`, GÓI FREE \$0 — 512MB RAM)
1. Truy cập [dashboard.render.com](https://dashboard.render.com) → **New + → Web Service** → kết nối **`linhgotech/tramdansinhvn`**.
2. Điền cấu hình:
   - **Name:** `tram-dan-sinh-api` | **Language:** `Node` | **Branch:** `main` | **Region:** `Singapore`
   - **Root Directory:** *(ĐỂ TRỐNG)*
   - **Build Command:** `npm ci --include=dev && npm run build:shared && npm run build:api`
   - **Start Command:** `npm run start --workspace=@tram-dan-sinh/api`
   - **Instance Type:** **`Free`** (\$0/month)
3. Nhập **15 Environment Variables**:
   - `NODE_ENV` = `production`
   - `PORT` = `10000`
   - `HOST` = `0.0.0.0`
   - `LOG_LEVEL` = `info`
   - `DEMO_MODE` = `false`
   - `GEMINI_MODEL` = `gemini-2.5-flash`
   - `CORS_ALLOWED_ORIGINS` = `https://tramdansinh.mapz.vn,https://tramdansinh.vn,https://www.tramdansinh.vn,https://tramdansinhvn.vercel.app,https://tramdansinhvn-*.vercel.app`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` *(Bước 1)*
   - `GEMINI_API_KEY` *(Bước 2)*
   - `TURNSTILE_SECRET_KEY` *(Bước 3)*
   - `PHONE_ENCRYPTION_KEY`, `CRON_SECRET`, `PARTNER_WEBHOOK_SECRET`, `ADMIN_BOOTSTRAP_TOKEN` *(Bước 0)*
4. **Advanced → Health Check Path:** `/api/v1/health` → **Deploy Web Service**.
5. Mở `https://<service>.onrender.com/api/v1/health` kiểm tra `{"status":"ok","database":{"ok":true,"mode":"supabase"}}`.

---

## BƯỚC 5: VERCEL FREE (`tramdansinh.mapz.vn`)
1. Truy cập [vercel.com/new](https://vercel.com/new) → Import **`linhgotech/tramdansinhvn`**.
2. **Root Directory:** chọn **`apps/web`** *(tự động dùng `apps/web/vercel.json`)*.
3. Nhập **CHỈ 5 biến `NEXT_PUBLIC_*`**:
   - `NEXT_PUBLIC_SITE_URL` = `https://tramdansinh.mapz.vn`
   - `NEXT_PUBLIC_API_URL` = `https://<service>.onrender.com` *(KHÔNG có `/` ở cuối)*
   - `NEXT_PUBLIC_SUPABASE_URL` = `SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `SUPABASE_ANON_KEY` *(chỉ anon key!)*
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = Site Key từ Bước 3
4. Bấm **Deploy** → vào **Settings → Domains** → bấm **Add** nhập **`tramdansinh.mapz.vn`** để Vercel cấp SSL tự động.

---

## BƯỚC 6: GITHUB SECRETS (TỰ ĐỘNG KEEP-ALIVE, REPUTATION SWEEP & OSM INGESTION)
Vào `https://github.com/linhgotech/tramdansinhvn/settings/secrets/actions` thêm **4 Secrets**:
- `RENDER_API_URL` = `https://<service>.onrender.com`
- `CRON_SECRET` = *(trùng Render)*
- `SUPABASE_URL` = *(để chạy OSM Overpass Ingestion ngoài Render)*
- `SUPABASE_SERVICE_ROLE_KEY` = *(để chạy OSM Overpass Ingestion vào `tramds_source_candidates`)*

Sau khi thêm xong, bạn có thể vào tab **GitHub Actions** bấm chạy thử workflow **Public Places Ingestion** (nạp điểm công khai Cần Thơ vào hàng đợi Admin) và **Maintenance & Reputation Monitoring**!
