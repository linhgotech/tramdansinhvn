# Trạm Dân Sinh v2.0 — Voice-First & Hyper-Local Station Engine

> **Tên miền vận hành hiện tại:** `https://tramdansinh.mapz.vn` *(sẵn sàng chuyển sang `https://tramdansinh.vn` qua 1 biến `NEXT_PUBLIC_SITE_URL`)*  
> **Hạ tầng 0 đồng:** GitHub + Supabase Free PostGIS (`10 bảng tramds_*`) + Render Free (`512MB RAM`, 0 Puppeteer) + Vercel Free + Gemini 2.5 Flash + Cloudflare Turnstile.

---

## 1. Kiến trúc Tinh gọn & Giải thuật Lõi v2.0
1. **Voice-First 1-Shot Multimodal AI (`POST /api/v1/voice/resolve`):**
   - Ghi âm trên trình duyệt bằng `MediaRecorder` (`audio/webm;codecs=opus`, 5–8 giây chỉ ~25–45KB) tích hợp **Client-side VAD** (Web Audio API RMS) lọc bỏ im lặng/bot trước khi gọi API.
   - Gửi 1 lần tới **Gemini 2.5 Flash** (Structured JSON Output, chống Prompt Injection, hiểu giọng Bắc–Trung–Nam & tiếng lóng Miền Tây) kèm bộ phân loại tiếng Việt dự phòng khi hết quota.
2. **Chống Bot 2 Lớp & Progressive Slot-Filling:**
   - Lớp 1 (chạy ngầm): Cloudflare Turnstile + Device Hash + Rate Limit + Client VAD.
   - Lớp 2: Nhu cầu tra cứu trả kết quả ngay lập tức; nhu cầu điều phối đặc thù (`vehicle_rescue`, `electrical_ac`, `lock_drain`) hỏi tối đa 1–2 câu nút bấm nhanh.
3. **Hiển thị 2 Tầng Minh bạch & Trust Score 0–100:**
   - **Tầng 1 (`verified_anchor`):** Huy hiệu xanh, nút gạt **Trực chiến (`is_on_duty`)** thời gian thực (Web & Webhook Zalo/Telegram HMAC-SHA256), khung giá minh bạch.
   - **Tầng 2 (`community_listed`):** Nhãn lưu ý thỏa thuận giá + nút **"Tôi là chủ cơ sở này" (`Claim Station`)**.
   - **Trust Score 0–100:** `Admin (+40) + Reviews Bayesian (+30) + Pickup (+20) + Maturity (+10) - Bad Reports (-50)` tự động đẩy `monitoring_tier = 'hot'` & hạ trạng thái cảnh báo.
4. **Cổng 3 Route Groups (`apps/web`):**
   - `(public)`: Giao diện Micro 1 chạm, Kết quả 2 tầng + MapLibre GL JS (OpenFreeMap 0 đồng), Trang SEO `/dia-phuong/[province]/[ward]` & `/dich-vu/[category]/[province]/[ward]` phủ 34 tỉnh & 3.321 xã/phường.
   - `(partner)`: `/partner` — Công tắc Trực chiến khổng lồ & Claim Station.
   - `(admin)`: `/admin` — RBAC (`local_admin` theo tỉnh & `root_admin`) gồm 4 tab: Hàng đợi nguồn + Quick-Import AI, Bản đồ Gắn Neo kéo thả, Bản đồ Nhu cầu Trống (`Demand Gap Radar`), và Quản trị Root Admin.
5. **Tuân thủ Nghị định 13/2023/NĐ-CP & Bảo vệ RAM 512MB Render:**
   - Không lưu file âm thanh thô; không có Puppeteer/Playwright trong `apps/api`; thu thập địa điểm công khai OSM Overpass chạy tách biệt trên GitHub Actions (`scripts/ingestion/sync_public_places.ts`).

---

## 2. Chạy Local & Kiểm thử
```bash
npm install
npm run build:shared
npm run typecheck
npm run test:unit
npm run build:web
```

Xem hướng dẫn cấu hình chi tiết từng nền tảng (Supabase, Gemini Flash, Cloudflare Turnstile, Render Free Web Service, Vercel `tramdansinh.mapz.vn`, GitHub Actions) tại [`docs/10_PLATFORM_DEPLOYMENT_GUIDE.md`](docs/10_PLATFORM_DEPLOYMENT_GUIDE.md).
