# Trạm Dân Sinh V3.0 — Mạng Lưới Phát Sóng Nhu Cầu Ngược (Reverse Voice-Dispatch)

Nền tảng phát sóng giọng nói dân sinh 30 giây theo tọa độ GPS, thiết kế theo phong cách **Fintech Neo-Minimal Bento-Grid (`uxui1.jpg`)** trên hạ tầng 0 đồng: **GitHub + Supabase (PostGIS + Realtime) + Render Free + Vercel Free**.

- **Tên miền đang hoạt động:** `https://tramdansinh.mapz.vn` (chuyển sang `tramdansinh.vn` qua `NEXT_PUBLIC_SITE_URL`)
- **Quy chuẩn Database:** 100% 9 bảng và 4 hàm RPC bắt đầu bằng tiền tố `tramds_` và bật Row-Level Security (RLS).

---

## 1. Cấu Trúc Monorepo Tinh Gọn V3.0
```text
tram-dan-sinh/
├── docs/v3/                  # Tài liệu kiến trúc chuẩn 10 Agent
├── packages/shared/          # TS Types, Zod schemas, 9 bảng tramds_*, DispatchScore & Khiên Giá
├── supabase/
│   ├── migrations/           # 000_cleanup -> 001_core -> 002_rls -> 003_dispatch_rpc
│   └── seed/                 # tramds_can_tho_seed.sql (Khiên Giá & 10 Trạm/Micro-Pro Cần Thơ)
├── apps/
│   ├── api/                  # Fastify + TypeScript (<150MB RAM) -> Render Free
│   └── web/                  # Next.js 16 + Tailwind Bento UI + MapLibre + Realtime + PWA -> Vercel Free
├── tests/                    # Playwright E2E + k6 Atomic Bid Lock Concurrency Test
└── .github/workflows/        # v3-ci-cd.yml & v3-keepalive-cleanup.yml
```

---

## 2. Khởi Chạy Cục Bộ (< 3 Phút)
```bash
npm install
npm run build:shared
# Terminal 1 — Fastify API V3.0 (Demo mode chạy ngay không cần cấu hình DB)
npm run dev:api
# Terminal 2 — Next.js Bento Web App
npm run dev:web
```
Mở `http://localhost:3000`:
- `/` — Giao diện Người dân (**1-Thumb Voice Radar + 30s Wave + Live Bids + Reveal Details**)
- `/partner` — Cổng Đối tác & **Micro-Pro** (**Trực chiến 1 chạm + Hộp sóng Realtime + Báo giá 1 chạm**)
- `/admin` — **Fintech Bento Control Center** (KPI `+WoW`, Biểu đồ pastel, `Dispute inbox`, Duyệt CCCD, Khiên Giá, Bản đồ Nhu cầu Trống)
- `/goi-tho/cuu-ho-sua-xe/can-tho` — Trang đích Lean SEO chuyển đổi tức thì

---

## 3. Triển Khai Production 0 Đồng (< 15 Phút)

### Bước 1 — Supabase (PostgreSQL + PostGIS + Realtime)
1. Mở **SQL Editor** trong Supabase và chạy tuần tự 5 file:
   - `supabase/migrations/000_v3_cleanup_legacy.sql`
   - `supabase/migrations/001_tramds_core_schema.sql`
   - `supabase/migrations/002_tramds_rls_policies.sql`
   - `supabase/migrations/003_tramds_dispatch_rpc.sql`
   - `supabase/seed/tramds_can_tho_seed.sql`
2. Lấy chuỗi kết nối **Supavisor Transaction Pooler (cổng `6543`)**, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, và `SUPABASE_SERVICE_ROLE_KEY`.

### Bước 2 — Render Free (`apps/api`)
Tạo **New + → Web Service** (chọn Plan **Free \$0**):
- **Build Command:** `npm ci --include=dev && npm run build:shared && npm run build:api`
- **Start Command:** `npm run start --workspace=@tram-dan-sinh/api`
- **Health Check Path:** `/api/v3/health`
- Nhập các biến môi trường theo `apps/api/.env.example` (đặt `DEMO_MODE=false`, tạo `PHONE_ENCRYPTION_KEY` 64 ký tự hex riêng cho production).

### Bước 3 — Vercel Free (`apps/web`)
- **Root Directory:** `apps/web` (`vercel.json` đã cấu hình sẵn `installCommand`, `buildCommand`, CSP hỗ trợ `wss://*.supabase.co` Realtime và Edge Cache).
- Nhập 5 biến môi trường theo `apps/web/.env.example`.

### Bước 4 — GitHub Actions Secrets
Thêm 2 secrets trong **GitHub → Settings → Secrets and variables → Actions**:
- `API_BASE_URL` = URL Render của bạn (VD: `https://tram-dan-sinh-api.onrender.com`)
- `CRON_SECRET` = khớp với biến `CRON_SECRET` trên Render.
