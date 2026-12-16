# 01. PROJECT CHARTER & 90-DAY DELIVERY ROADMAP
**Vai trò:** Agent 1 — Project Manager (PM) / Scrum Master  
**Dự án:** Trạm Dân Sinh (`tramdansinh.vn`)  
**Tâm điểm Giai đoạn 1:** TP. Cần Thơ (Ninh Kiều, Bình Thủy, Cái Răng, Ô Môn, Thốt Nốt)  
**Lộ trình nhân rộng:** 34 tỉnh/thành & 3.321 đơn vị hành chính cấp xã/phường toàn quốc

---

## 1. Tuyên bố Sứ mệnh & Giá trị Cốt lõi
**Trạm Dân Sinh** là nền tảng Radar Dân Sinh & Mạng Lưới Tiện Ích Cấp Phường/Xã theo tọa độ GPS. Hệ thống giải quyết trực diện các nỗi đau lặp đi lặp lại trong sinh hoạt đô thị Việt Nam:
1. **Nỗi đau ngập lụt & hạ tầng tức thời:** Triều cường dâng cao tại TP. Cần Thơ (mực nước sông Hậu vượt báo động III > 2,0m) làm ngập sâu các trục đường huyết mạch (Cách Mạng Tháng 8, Mậu Thân, Trần Hưng Đạo, 30/4, Nguyễn Văn Cừ), gây chết máy xe hàng loạt nhưng người dân không biết trước điểm ngập đang rút hay đang dâng.
2. **Nỗi đau gọi thợ khẩn cấp thiếu minh bạch:** Khi xe chết máy giữa nước ngập, mất điện cục bộ, kẹt khóa hay nghẹt cống lúc nửa đêm, người dân buộc phải gọi số dán cột điện hoặc tìm kiếm tràn lan trên mạng xã hội — dễ bị "chặt chém", không rõ khoảng cách thực và không có đánh giá xác thực.
3. **Nỗi đau thiếu cổng thông tin cấp phường/xã chuẩn hóa:** Sau khi sắp xếp, sáp nhập đơn vị hành chính còn 34 tỉnh/thành và 3.321 xã/phường, nhu cầu tra cứu địa chỉ cũ – mới, lịch cắt điện/nước, giờ đỉnh triều và dịch vụ quanh nhà tăng vọt.

---

## 2. Phân định Phạm vi (Scope Matrix)

### 2.1. In-Scope (MVP Production — TP. Cần Thơ & Nền tảng 34 tỉnh)
| Tầng tính năng | Hạng mục cụ thể | Tiêu chuẩn Production |
| :--- | :--- | :--- |
| **Radar Nhịp Sống (Free 100%)** | Bản đồ MapLibre GL JS (OSM/OpenFreeMap), phân cụm điểm ngập 3 mức độ, đào đường, kẹt xe, mất điện/nước | Tải dưới 2s trên 4G, 0 đồng phí Map API |
| **Báo ngập 5 giây + Đồng thuận** | Tự bắt GPS, nén ảnh WebP <120KB tại trình duyệt, thuật toán Spatial-Temporal Decay Confidence Score | Chống spam đa thiết bị, tự hết hạn TTL |
| **Sẵn sàng IoT Giai đoạn 2** | Bảng `tramds_iot_stations`, `tramds_iot_water_readings`, Webhook `POST /api/v1/iot/ingest` bảo vệ HMAC-SHA256 | Cắm cảm biến ESP32/MQTT là chạy ngay |
| **Trạm Gọi Thợ & Cứu hộ 3km** | 8 nhóm dịch vụ thiết yếu, tính khoảng cách PostGIS `ST_DWithin`, khung giá minh bạch, `reveal-phone` chống scrape + Turnstile | Chỉ người đã gọi mới được đánh giá (`Verified Call-to-Review`) |
| **Sổ Tay Phường Số & Programmatic SEO** | Route `/dia-phuong/[province]/[ward]` & `/tho-uy-tin/[service]/[province]/[ward]`, tra cứu địa chỉ cũ–mới, lịch điện/nước/triều cường, JSON-LD + Sitemap phân mảnh | Next.js ISR trên Vercel Edge, không phụ thuộc Render cold-start |
| **PWA & Trợ lý AI 24/7** | Manifest + Service Worker cache danh bạ cứu hộ offline; Chat Widget hỗ trợ tìm thợ & đăng ký đối tác | Hoạt động ổn định khi sóng yếu mùa mưa bão |
| **Hạ tầng 0 đồng & DevOps** | GitHub Actions CI/CD, Keep-Alive Cron, TTL Auto-Purge Cron dọn ảnh >7 ngày, 100% bảng tiền tố `tramds_` có RLS | Tự động hóa, Zero-Trust, không lộ secret |

### 2.2. Out-of-Scope (Không đưa vào MVP để bảo vệ tốc độ & ngân sách 0 đồng)
- Ví điện tử tích hợp thanh toán trực tuyến trong ứng dụng / trung gian giữ tiền (Escrow) — Giai đoạn 1 cư dân thanh toán trực tiếp cho thợ theo khung giá niêm yết; gói Thợ Xác Thực thu phí qua VietQR/chuyển khoản tự động đối soát.
- Ứng dụng Native iOS/Android trên App Store/CH Play — Thay bằng **PWA cài đặt 1 chạm** để tiết kiệm chi phí duy trì tài khoản developer và thời gian duyệt app.
- Bản đồ dẫn đường Turn-by-Turn bằng giọng nói — Tích hợp deep-link mở hướng dẫn đường hoặc tránh điểm ngập trực quan trên bản đồ.
- Chạy mô hình LLM tự host tốn GPU — Sử dụng RAG Knowledge Base có cấu trúc + kịch bản hội thoại Hybrid tối ưu chi phí.
- Mạng xã hội tự do / bình luận không kiểm soát — Giới hạn vào xác nhận đồng thuận điểm sự cố và đánh giá sau cuộc gọi có xác thực.

---

## 3. Kế hoạch Triển khai 6 Sprint (90 Ngày)

| Sprint | Thời gian | Trọng tâm & Sản phẩm bàn giao (Deliverables) | Mục tiêu KPI (Exit Criteria) |
| :--- | :--- | :--- | :--- |
| **Sprint 1: Khởi dựng Nền tảng & DB** | Ngày 1–14 | Monorepo `packages/shared`, PostGIS schema (`tramds_*`), RLS, RPC, Seed TP. Cần Thơ, Fastify API cốt lõi, CI/CD trên GitHub/Render | `tsc --noEmit` 0 lỗi, 100% bảng bật RLS, API `/health` ổn định |
| **Sprint 2: Radar Bản đồ & Báo ngập 5s** | Ngày 15–28 | MapLibre GL JS clustering, nén WebP <120KB trên Canvas, thuật toán Time-Decay, PWA offline cache, trang Sổ tay Phường Cần Thơ | Thời gian báo ngập thực tế < 5 giây, ảnh upload < 120KB |
| **Sprint 3: Trạm Thợ 3km & Onboarding Cần Thơ** | Ngày 29–42 | Luồng `reveal-phone` + Turnstile, Verified Call-to-Review, khảo sát & xác thực 50 tổ thợ đầu tiên (Ninh Kiều, Bình Thủy, Cái Răng) | >= 50 hồ sơ thợ xác thực phủ đủ 8 nhóm dịch vụ tại Cần Thơ |
| **Sprint 4: Kích nổ Kỳ Triều Cường #1** | Ngày 43–56 | Phát động chiến dịch cộng đồng Cần Thơ trước kỳ triều cường đầu tiên, kiểm tải k6 500 VU, tinh chỉnh độ chính xác cảnh báo & Keep-Alive | >= 3.000 người dùng hoạt động/tuần, >= 150 báo ngập xác thực, >= 200 lượt gọi cứu hộ |
| **Sprint 5: Doanh thu Gói Thợ & Kỳ Triều Cường #2** | Ngày 57–70 | Mở bán Gói Thợ Xác Thực (199k–499k/tháng) & Quảng cáo Siêu định vị 2km; lắp thử nghiệm 2–3 trạm cảm biến IoT ESP32 đầu tiên gửi vào `/api/v1/iot/ingest` | >= 25 thợ trả phí (~6–10 triệu VNĐ MRR), p95 read latency < 500ms |
| **Sprint 6: Programmatic SEO & Nhân rộng 33 Tỉnh** | Ngày 71–90 | Nạp đầy đủ bộ dữ liệu 34 tỉnh/thành & 3.321 xã/phường (`legacy_names`), mở cổng tuyển "Trạm trưởng Địa bàn" chia sẻ doanh thu 30–40% | Index Google >= 1.500 trang xã/phường, tuyển >= 15 Trạm trưởng tỉnh/huyện trọng điểm |

---

## 4. Ma trận Kiểm soát Hạn mức Free Tier & Ngưỡng Cảnh báo Nâng cấp (Trigger Points)

Hệ thống được thiết kế để vận hành **0 VNĐ/tháng** trong suốt giai đoạn xác thực sản phẩm tại Cần Thơ và chỉ nâng cấp hạ tầng khi **doanh thu đã vượt chi phí hạ tầng ít nhất 3 lần**.

| Hạ tầng | Giới hạn Free Tier | Biện pháp kỹ thuật bảo vệ (Zero-Cost Resilience) | Ngưỡng Cảnh báo Vàng (70%) | Ngưỡng Nâng cấp Bắt buộc (Trigger Point) | Phương án & Chi phí nâng cấp |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Supabase Database** | 500 MB dung lượng PostgreSQL, pause sau 7 ngày không hoạt động | Tất cả bảng gọn nhẹ có tiền tố `tramds_`; chỉ lưu metadata & tọa độ; Keep-Alive Cron ping hàng ngày; dọn `tramds_call_sessions` & `tramds_iot_water_readings` cũ > 90 ngày | DB đạt **350 MB** | DB đạt **420 MB** hoặc cần > 60 kết nối đồng thời kéo dài (khi MRR >= 10 triệu VNĐ) | Supabase Pro (\$25/tháng — 8GB DB, 100GB Storage, không pause) |
| **Supabase Storage** | 1 GB tổng dung lượng, 2 GB egress/tháng | Nén ảnh **WebP < 120KB** tại Client (Canvas API) => 1GB chứa được ~8.500 ảnh; Cron 03:00 sáng hàng ngày xóa tự động ảnh sự cố quá **7 ngày** (`TTL Auto-Purge`) | Storage đạt **700 MB** hoặc Egress **1,4 GB/tháng** | Storage đạt **850 MB** dù đã chạy TTL 7 ngày (tương đương >7.000 ảnh mới/tuần) | Chuyển lưu trữ ảnh sang Cloudflare R2 (10GB Free, 0 đồng Egress) trước khi lên Supabase Pro |
| **Render Free Web Service** | 750 giờ/tháng, RAM 512MB, ngủ đông sau 15 phút không request | Tách 90% lưu lượng Đọc sang Vercel ISR + Supabase PostGIS RPC; GitHub Actions ping `/api/v1/health` mỗi 14 phút khung 05:00–23:00 UTC+7 (~558h/tháng < 750h); Fastify nhẹ RAM (~60–110MB) | RAM chạm **380 MB** hoặc giờ chạy vượt **650h/tháng** | Lưu lượng ghi > 50 req/giây liên tục vào giờ cao điểm triều cường hoặc cần WebSocket/IoT 24/7 không cold-start | Render Starter (\$7/tháng — Always-on, không sleep) |
| **Vercel Free (Hobby)** | 100 GB Fast Data Transfer, 100k Function Invocations, Edge Cache | Tối ưu ISR (`revalidate = 300–86400s`), Cache-Control `s-maxage`, nén ảnh WebP, không nạp bundle Map lớn ở các trang SEO tĩnh | Bandwidth đạt **70 GB/tháng** | Bandwidth đạt **85 GB/tháng** hoặc traffic SEO vượt 200k lượt xem/tháng (đủ điều kiện thương mại) | Đặt Cloudflare CDN trước domain + nâng cấp Vercel Pro (\$20/tháng) khi mở rộng 34 tỉnh |
| **MapLibre + OpenFreeMap** | Miễn phí hoàn toàn (OpenStreetMap vector tiles) | Cache tile qua Service Worker + giới hạn maxZoom 18 | Tile latency > 1.5s | > 100.000 DAU bản đồ | Self-host PMTiles tĩnh trên Cloudflare R2 (< \$2/tháng) |

---

## 5. Quản trị Rủi ro Cốt lõi (Risk Register)
1. **Rủi ro dữ liệu rác / Báo ngập giả phá hoại:** Khắc phục bằng thuật toán **Spatial-Temporal Decay** (báo đơn lẻ khởi tạo điểm thấp hơn báo có nhiều GPS độc lập gần đó), Rate Limit theo IP + Device Hash, xác thực khoảng cách GPS khi bỏ phiếu xác nhận.
2. **Rủi ro lộ SĐT thợ bị đối thủ cào dữ liệu (Scraping):** Khắc phục tuyệt đối bằng kiến trúc cột `phone_encrypted` mã hóa AES-256-GCM, khóa quyền SELECT mức cột ở PostgreSQL, bắt buộc qua `POST /api/v1/providers/:id/reveal-phone` có Cloudflare Turnstile + Rate Limit.
3. **Rủi ro xung đột bảng với dự án cũ trên cùng Supabase:** Khắc phục tuyệt đối bằng quy ước bắt buộc toàn bộ bảng mang tiền tố `tramds_`, index `idx_tramds_*`, bucket `tramds-incidents`.
4. **Rủi ro nghẽn Render Free khi triều cường Cần Thơ bùng phát:** Luồng bản đồ & SEO đọc trực tiếp qua Vercel ISR + Supabase PostGIS (không đụng Render); chỉ hành động Ghi/Gọi thợ đi qua Render kèm Keep-Alive chủ động.
