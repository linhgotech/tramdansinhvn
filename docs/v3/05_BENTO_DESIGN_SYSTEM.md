# 05. FINTECH NEO-MINIMAL BENTO DESIGN SYSTEM (V3.0 — `uxui1.jpg`)
**Agent 5 — Senior UI/UX Designer**

---

## 1. Phân Tích Giao Diện Mẫu `uxui1.jpg` & Design Tokens

| Thành Phần | Thông Số Chuẩn Từ `uxui1.jpg` | Ứng Dụng V3.0 |
| :--- | :--- | :--- |
| **Nền Studio (Canvas)** | `#F2F4F8` (nhẹ nhàng, trong sáng, sắc nét) | Nền toàn hệ thống (hỗ trợ Light Mode chủ đạo sạch sẽ, độ tương phản WCAG 2.1 AA) |
| **Khung Shell Kính Sứ** | `rgba(255,255,255,0.78)` + `blur(20px)`, viền `1px solid rgba(255,255,255,0.94)`, `rounded-[28px]` | Khung bao Admin Dashboard & Modal Popup |
| **Thẻ Bento (Surface)** | `#FFFFFF`, viền mảnh `1px solid #E6E8EC`, `rounded-[22px]`, bóng đổ mềm | Thẻ KPI, thẻ Biểu đồ, thẻ Báo giá, hộp Dispute Inbox |
| **Màu Nhấn Fintech Cobalt** | `#4F7CF6 → #3B67EB` (bóng phát sáng dịu xanh lam) | Nút `Reveal Details`, tab lọc đang chọn (`Tất cả`), nút hành động trên bảng, trạng thái active Sidebar |
| **CTA Chính Tương Phản Cao** | Đen than `#0F172A` & Ngọc lục bảo `#059669` | Nút Chốt Kèo, Nút Gạt Trực Chiến, Nhãn `+WoW` dương & Đúng Khiên Giá |
| **Thẻ Ảo Holographic** | Nền kính bạc mịn + vệt ánh cầu vồng chéo (Cyan `#BAE6FD` → Lavender `#DDD6FE` → Blush `#FBCFE8`) + nút `Reveal details` xanh Cobalt | Thẻ `MatchedRevealCard` mở khóa SĐT & chỉ đường sau chốt kèo |
| **Chữ Số & Typography** | `Plus Jakarta Sans` / `Inter`, bắt buộc `tabular-nums` | Mọi giá VND, đồng hồ 30 giây, khoảng cách km, KPI & phần trăm `% WoW` |

---

## 2. Thiết Kế 3 Bề Mặt Cốt Lõi & Bộ Thành Phần Chuẩn Hóa

1. **Bề mặt Người dân (`(citizen)` — Đơn giản tuyệt đối cho mọi lứa tuổi):**
   - 1 Thẻ **Voice Radar** cỡ lớn nhất ở vùng ngón cái + đồng hồ đếm ngược 30 giây + 4 chip nhu cầu khẩn cấp + ô nhập chữ dự phòng.
   - Tối đa **3 Thẻ Báo Giá** rõ ràng chữ lớn (Giá tiền + Phút có mặt + Huy hiệu Khiên Giá + Uy tín) kèm 1 nút **Chốt Trạm Này**.
   - **Thẻ Chốt Kèo `Virtual Card → Reveal Details`** đúng ngôn ngữ `uxui1.jpg`: bấm 1 chạm mở khóa SĐT giải mã, xem vị trí trên MapLibre và đánh giá 1 chạm.
2. **Bề mặt Đối tác (`(partner)`):**
   - Công tắc **Trực chiến / Tạm nghỉ** cỡ lớn + cập nhật GPS + hộp nhận sóng Realtime có chuông báo.
   - Gửi báo giá 1 chạm bằng 3 nút gợi ý theo Khiên Giá + 4 nút chọn phút có mặt (`5p / 10p / 15p / 20p`).
3. **Bề mặt Quản trị (`(admin)` — Chuẩn Fintech Bento Control Center `uxui1.jpg`):**
   - Sidebar trái tinh gọn 8 mục (`Tổng quan`, `Sóng trực tiếp`, `Trạm & Micro-Pro`, `Khiên Giá`, `An toàn & Chống bot`, `Hộp thư Khiếu nại`, `Báo cáo Nhu cầu trống`, `Cài đặt`) + Top Global Search Bar + dải 3 thẻ KPI (`+WoW`) + 2 biểu đồ pastel mượt (`Tỷ lệ khớp <30s` & `Đợt 1 / Đợt 2 / Fallback`) + `Dispute inbox` + thanh Tác vụ nhanh + bảng hoạt động có tab lọc viên thuốc.
4. **Chuẩn UI Đồng Bộ Toàn Hệ Thống:**
   - 100% Popup dùng `AppModal` (không dùng `alert`/`confirm`/`prompt`), 100% bộ chọn dùng `SearchableSelect` hỗ trợ tìm nhanh tiếng Việt không dấu, mọi danh sách đều có `PaginationBar` thuần số **`5`, `10`, `20`, `50`**, mọi tiến trình xử lý đều có `CountdownProgressBar`, và tích hợp đầy đủ PWA cài App + tự cập nhật đồng bộ.
