# 01. UPGRADE CHARTER & V2 → V3 CLEANUP PLAN (TRẠM DÂN SINH V3.0)
**Agent 1 — Project Manager / Scrum Master**  
**Mô hình cốt lõi:** Mạng lưới Phát Sóng Nhu Cầu Ngược (*Reverse Voice-Dispatch*)  
**Tên miền hoạt động:** `tramdansinh.mapz.vn` (sẵn sàng chuyển `tramdansinh.vn` qua `NEXT_PUBLIC_SITE_URL`)

---

## 1. Bảng Kiểm Kê Dọn Sạch Tàn Dư V1/V2 (Phase 0 — Zero Bloat)

| Nhóm Tài Nguyên Cũ | Đã Xóa Sạch | Lý Do Loại Bỏ Trong V3.0 |
| :--- | :--- | :--- |
| **Thu thập/Cào dữ liệu** | `scripts/ingestion/sync_public_places.ts`, `scripts/setup-production.mjs`, `.github/workflows/public-ingestion.yml` | Không còn thu thập nguồn thụ động cồng kềnh; chuyển sang mạng lưới Trạm & Micro-Pro chủ động nhận sóng. |
| **Backend API V1/V2** | `apps/api/src/interfaces/http/routes/v1/*`, `apps/api/src/application/services/{admin,station,voice}.service.ts` | Thay hoàn toàn bằng `/api/v3/*` tinh gọn cho Wave Dispatch & Atomic Bid Lock. |
| **Frontend V2 cồng kềnh** | `apps/web/src/app/(public)/*`, `StationCard`, `StationsMap`, `VoiceHomeWorkspace`, `WardSearchBox`, `PaginatedProvincesGrid`, `PaginatedStationsSection`, `fallback-data`, `server-data` | Thay bằng 3 bề mặt tập trung: `(citizen)`, `(partner)`, `(admin)` chuẩn Fintech Bento `uxui1.jpg` + Lean SEO `/goi-tho/[category]/[province]`. |
| **Database & Migration V1/V2** | `supabase/migrations/001..003` cũ, `supabase/seed/can_tho_seed.sql` | Thay bằng `000_v3_cleanup_legacy.sql` + 9 bảng chuẩn `tramds_*` + seed Cần Thơ V3.0. |
| **Tài liệu & Test V2** | `docs/01..10` cũ, `tests/e2e/core-flows.spec.ts`, `tests/load/voice-matching-load.js` | Thay bằng `/docs/v3/*` và bộ test concurrency `reverse-dispatch.spec.ts` + `atomic-lock-concurrency.js`. |

---

## 2. Lộ Trình 4 Sprint Thần Tốc (Cần Thơ → 34 Tỉnh/Thành)

- **Sprint 1 (Tuần 1–2 — Core Engine & DB):** Khởi chạy 9 bảng `tramds_*` PostGIS + RLS, API `/api/v3` (Voice Gemini Flash, Wave 1/2, Atomic Bid Lock `FOR UPDATE`, Price Shield), Seed TP. Cần Thơ (6 nhóm dịch vụ: *Sửa & Cứu hộ xe, Điện nước & Điện lạnh, Thợ khóa & Thông cống, Y tế & Nhà thuốc đêm, Giao gas/nước/vật tư gấp, Sửa vặt & Tay nghề quanh nhà*).
- **Sprint 2 (Tuần 3–4 — Fintech Bento UI & Realtime):** Triển khai giao diện 1-Thumb Voice Radar cho Người dân, Partner Hub báo giá 1 chạm (Trạm cố định + Micro-Pro), và Admin Bento Control Center chuẩn `uxui1.jpg` tích hợp Supabase Realtime.
- **Sprint 3 (Tuần 5–6 — Kích Nổ Cần Thơ):** Tuyển 50 Trạm cố định + 100 Micro-Pro xác thực CCCD tại Ninh Kiều, Bình Thủy, Cái Răng; đo KPI thời gian khớp `< 30 giây`, tỷ lệ báo đúng Khiên Giá `>= 90%`.
- **Sprint 4 (Tuần 7–8 — Nhân Bản 33 Tỉnh Còn Lại):** Mở phân quyền `local_admin` theo `assigned_province_codes`, kích hoạt trang đích Lean SEO `/goi-tho/[category]/[province]` cho toàn quốc.

---

## 3. Ngưỡng An Toàn Hạ Tầng 0 Đồng (Free-Tier Guardrails)

| Tài Nguyên | Giới Hạn Free Tier | Mục Tiêu V3.0 | Cơ Chế Bảo Vệ Tự Động |
| :--- | :--- | :--- | :--- |
| **Render Free API** | 512 MB RAM, ngủ sau 15p | **< 150 MB RAM** | Không cài Puppeteer/Playwright; giao tiếp Realtime chạy thẳng qua Supabase Realtime; Keep-Alive Cron 06:00–23:30 UTC+7. |
| **Supabase Free DB** | 500 MB DB, kết nối giới hạn | **< 250 MB** | Bắt buộc dùng Supavisor Transaction Pooler (`:6543`); không lưu file âm thanh thô; Cron `02:30` tự dọn phiên phát sóng & log cũ quá **14 ngày**. |
| **Vercel Free Web** | Bandwidth & Edge ISR | Mở trang **< 1.5s** | Codebase tinh gọn, trang SEO dùng ISR (`revalidate = 1800`), MapLibre vector tiles OpenFreeMap (0đ). |
| **Gemini Flash API** | Hạn mức RPM/RPD | 1-shot audio < 45KB | 4 nút nhu cầu nhanh bỏ qua LLM; Client VAD chặn âm rỗng; fallback parser cục bộ nếu vượt quota. |
