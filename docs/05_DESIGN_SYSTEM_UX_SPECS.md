# 05. DESIGN SYSTEM & 1-BUTTON VOICE-FIRST UX SPECIFICATIONS (v2.0)
**Vai trò:** Agent 5 — Senior UI/UX Designer  
**Sản phẩm:** Trạm Dân Sinh v2.0 (`tramdansinh.mapz.vn`)

---

## 1. Triết lý "1-Button Voice-First UX" (Màn hình Công khai `(public)`)
Người dùng gặp sự cố ngoài đường (bể bánh ban đêm, hỏng khóa, cần thuốc gấp) không muốn điền biểu mẫu phức tạp hay bấm qua 5 màn hình lọc.

### Cấu trúc Bố cục Tối giản 3 Lớp:
1. **Thanh Định vị Đỉnh Gọn nhẹ:** Tên nền tảng + Phường/Tọa độ hiện tại (hỗ trợ nút **"Chọn vị trí thủ công"** khi người dùng tắt GPS) + liên kết nhanh `Phường số`, `Đối tác`, `Admin`.
2. **Khu vực Kết quả 2 Tầng + Bản đồ MapLibre:**
   - Trước khi tìm: hiển thị **6 Chip Bấm nhanh Nhu cầu Khẩn cấp** (`Cứu hộ xe`, `Điện nước/Lạnh`, `Thợ khóa/Cống`, `Nhà thuốc đêm`, `Gas & Nước`, `Ăn uống khuya`) để bấm 1 chạm bỏ qua bước AI nếu muốn.
   - Khi đang xác nhận Slot-Filling: hiện **Thẻ Hỏi Nhanh 1–2 câu** có sẵn nút bấm 1 chạm (không bắt gõ dài).
   - Khi có kết quả: toggle mượt giữa **Danh sách Thẻ 2 Tầng** và **Bản đồ MapLibre GL JS** hiển thị ghim Trạm xanh (Tầng 1) & cam (Tầng 2).
3. **Vùng Ngón Cái (Thumb-Zone Bottom Dock):**
   - **Nút Micro "Nhấn giữ để nói" (Push-to-Talk) cỡ lớn `72px × 72px`** nằm chính giữa dưới màn hình, có **sóng âm RMS thời gian thực** (từ Web Audio API VAD) đổi màu khi bắt được giọng nói thật.
   - **Ô nhập văn bản dự phòng** ngay bên cạnh cho môi trường ồn hoặc người không tiện nói.

---

## 2. Phân biệt Trực quan 2 Tầng Trạm (Zero Ambiguity)

| Yếu tố Thiết kế | Tầng 1 — Trạm Neo Xác Thực (`verified_anchor`) | Tầng 2 — Điểm Tham Khảo Công Khai (`community_listed`) |
| :--- | :--- | :--- |
| **Màu viền & Nền nhấn** | Viền `2px solid #0F766E` (`station-verified`), huy hiệu xanh lá đậm | Viền `1px solid #F59E0B` (`station-community`), nền phụ ấm nhẹ `#FFFBEB` |
| **Nhãn Trạng thái** | `Trạm Neo Xác Thực` + Chấm xanh nhấp nháy `Đang trực chiến` (khi `is_on_duty = true`) | `Điểm Tham Khảo Công Khai` + hộp lưu ý *"Vui lòng hỏi rõ giá trước khi sử dụng"* |
| **Hiển thị Điểm Tin cậy** | Thanh Trust Score `0–100` (VD: `92/100`) + Khung giá niêm yết (`tabular-nums`) | Điểm tham khảo + nguồn công khai (OSM/Cộng đồng) |
| **Hành động chính** | Nút xanh **`Hiện số (0907 *** 101) & Gọi ngay`** → Đánh giá 1 chạm sau cuộc gọi | Nút **`Hiện số & Gọi tham khảo`** + Nút phụ **`Tôi là chủ cơ sở này`** (`Claim Station`) |

---

## 3. Đặc tả Giao diện Đối tác `(partner)` & Cổng Quản trị `(admin)`

### 3.1. Cổng Đối tác (`/partner`)
- Thiết kế siêu tối giản cho thợ/chủ tiệm đang bận tay: **1 Công tắc Trực chiến khổng lồ** (`ĐANG TRỰC CHIẾN — Sẵn sàng nhận khách` ↔ `TẠM NGHỈ`) cập nhật tức thì qua `PATCH /api/v1/partner/stations/:id/on-duty`, kèm biểu mẫu **Claim Station** & hướng dẫn kết nối Webhook Zalo/Telegram.

### 3.2. Cổng Admin & Root Admin (`/admin` — 4 Tabs RBAC)
1. **Tab 1 — Hàng đợi Thu thập & Nuôi nguồn:**
   - Ô **Quick-Import AI** (dán đoạn text/link công khai từ Facebook/Google → bấm *Phân tích AI* → tự tách Tên, SĐT, Địa chỉ, Giá, Phản hồi tốt/xấu).
   - Bộ lọc trạng thái: `Chờ duyệt (pending)` | `Theo dõi thêm (watching)` | `Đã liên hệ (contacted)` | `Đã duyệt (approved)` | `Loại bỏ (rejected)`.
   - Nút thao tác nhanh trên từng dòng kèm thanh đếm feedback tích cực / tiêu cực.
2. **Tab 2 — Bản đồ Gắn Neo Trạm (MapLibre Interactive Anchor):**
   - Click hoặc kéo thả ghim tọa độ trực tiếp trên bản đồ TP. Cần Thơ để tinh chỉnh vị trí PostGIS, kéo thanh trượt **Bán kính phục vụ (`1km – 15km`)**, bật/tắt `Mở khuya (is_late_night)`, chọn chế độ Neo (`fixed` / `on_duty_enabled`) và nâng cấp thành Trạm Tầng 1.
3. **Tab 3 — Bản đồ Nhu cầu Trống (`Demand Gap Radar`):**
   - Bảng xếp hạng & điểm nóng bản đồ các phường + nhóm dịch vụ cư dân tìm nhiều nhưng thiếu Trạm Tầng 1 (`unmet_demands`), kèm nút **1 chạm tạo nhiệm vụ tìm nguồn** đổ thẳng vào Tab 1.
4. **Tab 4 — Quản trị Root Admin:**
   - Quản lý danh sách `local_admin` theo tỉnh/phường (`assigned_province_ids`), chỉ số tỷ lệ bot/spam bị chặn (Turnstile + VAD + Rate Limit) và bộ điều chỉnh ngưỡng Trust Score cảnh báo.
