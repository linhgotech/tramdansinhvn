# 01. PROJECT CHARTER, 90-DAY ROADMAP & FREE-TIER QUOTA GUARDRAILS (v2.0)
**Vai trò:** Agent 1 — Project Manager (PM) / Scrum Master  
**Sản phẩm:** Trạm Dân Sinh v2.0 — Voice-First & Hyper-Local Station Engine  
**Tên miền vận hành hiện tại:** `https://tramdansinh.mapz.vn` *(sẵn sàng chuyển sang `https://tramdansinh.vn` qua biến `NEXT_PUBLIC_SITE_URL`)*  
**Tâm điểm Giai đoạn 1:** TP. Cần Thơ (6 nhóm nhu cầu cấp thiết) → **Giai đoạn 2:** 34 tỉnh/thành & 3.321 xã/phường.

---

## 1. Phạm vi Sản phẩm (Scope Definition — v2.0 Lean & High-Impact)

### 1.1. In-Scope (MVP Production TP. Cần Thơ + Nền tảng 34 Tỉnh)
1. **Giao diện Giọng nói 1 Chạm (`Voice-First PWA`):** Nhấn giữ Micro (Push-to-Talk) định dạng `audio/webm;codecs=opus` (~25–45KB/lần), tích hợp **Client-side VAD** chặn file im lặng/bot, xử lý 1-Shot bằng **Gemini Flash** (hiểu giọng Bắc–Trung–Nam, tiếng lóng Miền Tây), kèm ô nhập văn bản dự phòng & 6 chip khẩn cấp.
2. **6 Nhóm Nhu cầu Lõi TP. Cần Thơ:**
   - `(1) Cứu hộ & Sửa xe` (`vehicle_rescue`)
   - `(2) Điện nước & Điện lạnh` (`electrical_ac`)
   - `(3) Thợ khóa & Thông cống` (`lock_drain`)
   - `(4) Nhà thuốc trực đêm & Y tế` (`night_pharmacy`)
   - `(5) Giao gas, nước & Thiết yếu` (`gas_water_essentials`)
   - `(6) Ăn uống & Dịch vụ mở khuya` (`late_night_food_services`)
3. **Hiển thị 2 Tầng Minh bạch & Gắn Neo 2 Chế độ:**
   - **Tầng 1 (`verified_anchor`):** Trạm Neo Xác Thực có huy hiệu xanh, khung giá, điểm tin cậy 0–100 và nút gạt **Trực chiến (`is_on_duty`)** thời gian thực.
   - **Tầng 2 (`community_listed`):** Điểm tham khảo công khai có nhãn cảnh báo thỏa thuận giá & nút **"Tôi là chủ cơ sở này" (`Claim Station`)**.
4. **Cổng Quản trị Admin Địa bàn & Root Admin (RBAC):**
   - Hàng đợi nuôi nguồn (`source_candidates`) + Quick-Import AI (dán văn bản/link công khai)
   - Bản đồ MapLibre kéo thả ghim Neo Trạm & cài đặt bán kính phục vụ
   - **Bản đồ Nhu cầu Trống (`Demand Gap Radar`)** từ mọi truy vấn thiếu Trạm Tầng 1
   - Quản trị phân quyền Admin theo tỉnh/phường & tinh chỉnh ngưỡng Trust Score
5. **Thu thập Nguồn Công khai Hợp pháp ngoài Render:** Script OSM Overpass chạy trên GitHub Actions (0 MB RAM trên Render), đẩy vào `tramds_source_candidates` chờ Admin kiểm duyệt (tuân thủ Nghị định 13/2023/NĐ-CP).
6. **Programmatic SEO 34 Tỉnh & 3.321 Xã/Phường:** Route `/dia-phuong/[province]/[ward]` và `/dich-vu/[category]/[province]/[ward]` chạy ISR Edge trên Vercel.

### 1.2. Out-of-Scope (Loại bỏ triệt để để giữ hệ thống nhẹ, sạch, 0 đồng)
- Không chạy trình duyệt ảo (Puppeteer/Playwright/Selenium) để cào dữ liệu bên trong `apps/api` trên Render.
- Không lưu file ghi âm thô của người dân trên Database/Storage (chỉ lưu intent cấu trúc sau khi AI trích xuất).
- Không dùng Google Maps API trả phí cho bản đồ nền; không giữ các module sự cố/IoT/thời tiết rời rạc của V1.0.

---

## 2. Kế hoạch 6 Sprint (90 Ngày) & Definition of Done (DoD)

| Sprint | Thời gian | Mục tiêu & Deliverable | Definition of Done (DoD) |
| :--- | :--- | :--- | :--- |
| **Sprint 1: Core PostGIS & Voice API** | Ngày 1–14 | Schema 10 bảng `tramds_*`, RLS RBAC, RPC `match_nearby_stations` & `recalculate_station_trust_score`, Fastify API + Gemini Flash 1-Shot + Turnstile + AES-256-GCM | `tsc --noEmit` 0 lỗi, 100% bảng có RLS, 0 Puppeteer trong `apps/api`, unit/API tests 100% pass |
| **Sprint 2: Voice-First PWA & 2-Tier Matching** | Ngày 15–28 | Nút Push-to-Talk + VAD Web Audio API, Progressive Slot-Filling Card, MapLibre kết quả 2 tầng, `reveal-phone` & Verified Call-to-Review | Ghi âm 6s < 45KB WebM/Opus, VAD chặn file rỗng, p95 phản hồi đọc biên < 500ms |
| **Sprint 3: Admin Portal, Partner Toggle & OSM Sync** | Ngày 29–42 | 4 tab Admin/Root Admin (Quick-Import AI, Map Pin Anchor, Demand Gap Radar, RBAC), Partner On-Duty Toggle + Webhook Zalo/Telegram, GitHub Actions OSM Ingestion | Admin duyệt & ghim Neo xong Trạm hiển thị ngay trên bản đồ người dùng trong < 5 giây |
| **Sprint 4: Nuôi 150 Trạm Neo Cần Thơ** | Ngày 43–56 | Chạy OSM ingestion tại Ninh Kiều/Bình Thủy/Cái Răng, Admin kiểm duyệt & liên kết 50 Trạm Tầng 1 + 100 Điểm Tầng 2 phủ đủ 6 nhóm | >= 150 Trạm hoạt động tại Cần Thơ, >= 70% truy vấn tìm thấy Tầng 1 trong 3km |
| **Sprint 5: Claim Station Funnel & Doanh thu** | Ngày 57–70 | Kích hoạt chiến dịch đêm & mưa Cần Thơ, tối ưu luồng Claim Station từ cuộc gọi thật Tầng 2, mở gói Trạm Neo Xác Thực (199k–499k/tháng) | >= 300 cuộc gọi xác thực/tuần, >= 20 Trạm Tầng 1 trả phí ưu tiên, tỷ lệ đánh giá hậu cuộc gọi >= 25% |
| **Sprint 6: Programmatic SEO & Nhân rộng 33 Tỉnh** | Ngày 71–90 | Nạp danh mục 34 tỉnh & 3.321 xã/phường, cấp tài khoản `local_admin` theo tỉnh/phường với cơ chế Revenue Share, mở rộng OSM sync | >= 2.000 trang `/dia-phuong` & `/dich-vu` index Google, >= 10 Admin Địa bàn vận hành độc lập |

---

## 3. Bảng Kiểm soát Hạn mức Free Tier (Quota Guardrails & Auto-Throttle)

| Hạ tầng | Giới hạn Free Tier | Biện pháp Bảo vệ (Guardrails) | Cơ chế Tự cắt tải (Auto-Throttle) | Ngưỡng Nâng cấp (Trigger Point) |
| :--- | :--- | :--- | :--- | :--- |
| **Render Free Web Service** | 512 MB RAM, 750 giờ/tháng, ngủ đông sau 15 phút idle | Không chứa Puppeteer/Chromium; `bodyLimit` 600KB; tách 100% luồng SEO & đọc tĩnh sang Vercel ISR; GitHub Cron ping `/health` khung 06:00–23:30 UTC+7 (~530h/tháng) | Rate limit 60 req/phút theo IP+DeviceHash; Reject audio > 500KB trước khi đọc vào RAM | RAM trung bình > 360MB hoặc MRR >= 8 triệu VNĐ → Render Starter (\$7/tháng) |
| **Supabase Free** | 500 MB Database, 1 GB Storage, 50k MAU | KHÔNG lưu file ghi âm thô; `cron/reputation-sweep` lúc 02:30 sáng tự dọn `tramds_voice_requests` & `tramds_call_sessions` cũ > 90 ngày; dùng Supavisor Pooler cổng `6543` | Giới hạn log lưu tối đa 100.000 dòng voice_requests gần nhất | DB chạm 380 MB hoặc kết nối đồng thời kéo dài → Supabase Pro (\$25/tháng) |
| **Vercel Hobby Free** | 100 GB Fast Data Transfer, 100k Invocations | Next.js ISR (`revalidate = 900–1800s`), `Cache-Control: s-maxage`, không tải bundle MapLibre trên các trang SEO tĩnh | Tăng `revalidate` lên `3600s` nếu traffic bot tăng đột biến | Bandwidth > 75 GB/tháng → Cloudflare CDN + Vercel Pro (\$20/tháng) |
| **Gemini Flash Free Tier** | Giới hạn RPM/RPD theo chính sách Google AI Studio | Client-side **VAD** chặn 100% audio im lặng; 6 chip bấm nhanh bỏ qua bước gọi LLM (khớp trực tiếp PostGIS); chuẩn hóa text đơn giản bằng bộ phân loại cục bộ trước khi gọi Gemini | Nếu Gemini trả HTTP `429` hoặc vượt quota ngày → tự động chuyển mượt sang **Vietnamese Regional NLP Fallback Engine** để hệ thống KHÔNG BAO GIỜ gián đoạn | Voice requests > 1.200 lượt/ngày → bật Pay-as-you-go Gemini Flash (~0.0002 USD/request) |
