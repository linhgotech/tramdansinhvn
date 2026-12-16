# 05. DESIGN SYSTEM & ONE-HAND EMERGENCY UX SPECIFICATIONS
**Vai trò:** Agent 5 — Senior UI/UX Designer  
**Sản phẩm:** Trạm Dân Sinh (`tramdansinh.vn`)

---

## 1. Triết lý Thiết kế: "One-Hand Emergency UX"
Người dùng cốt lõi của Trạm Dân Sinh thường mở điện thoại trong **điều kiện bất lợi nhất**: trời mưa lớn, ban đêm thiếu sáng, một tay giữ tay lái hoặc cầm ô, tay còn lại chỉ dùng **ngón cái (Thumb Zone)** để thao tác nhanh trong 5 giây.

### Nguyên tắc Vàng:
1. **100% hành động sống còn nằm ở 35% dưới màn hình:**
   - **Floating Action Bar (Bottom Dock):** Chứa 3 nút chạm lớn (chiều cao tối thiểu `48px–56px` chuẩn WCAG Touch Target):
     - Trái: **Định vị tôi (GPS)** & lọc nhanh.
     - Giữa (Nổi bật nhất): **Báo ngập 5s** (`#DC2626` / `#EA580C`).
     - Phải: **Gọi Thợ SOS 3km** (`#0F766E` / `#0284C7`).
   - **Bottom Sheet kéo mở bằng 1 ngón cái:** Chi tiết điểm ngập, xác nhận đồng thuận ("Vẫn ngập" / "Đã rút") và danh sách thợ 3km mở dạng Bottom Drawer thay vì popup nhỏ xíu ở góc trên màn hình.
2. **Tối ưu đọc ngoài trời mưa & đêm (High-Contrast Glare-Proof):**
   - Tỷ lệ tương phản chữ/nền tối thiểu **>= 4.5:1 (WCAG 2.1 AA)**, nút khẩn cấp đạt **>= 7:1 (AAA)**.
   - Không dùng màu pastel nhạt để biểu thị mức độ nguy hiểm. Dùng kết hợp **Màu sắc + Biểu tượng (Icon) + Nhãn chữ** để hỗ trợ người mù màu và màn hình bị chói nước mưa.
3. **Zero-Friction 5-Second Reporting:**
   - Không bắt đăng nhập tài khoản để báo ngập.
   - Tối đa **3 chạm**: (1) Bấm "Báo ngập 5s" -> (2) Chọn Mức 1 / 2 / 3 (mặc định tự lấy GPS) -> (3) Gửi ngay (chụp ảnh tùy chọn, nén tự động WebP < 120KB).

---

## 2. Hệ thống Design Tokens (Tailwind CSS Configuration)

### 2.1. Bảng màu Ngữ nghĩa Dân Sinh (Semantic Color Palette)
| Token Name | Hex | Vai trò hiển thị | Tương phản với chữ trắng/đen |
| :--- | :---: | :--- | :--- |
| `radar-safe` | `#0F766E` (Teal 700) | An toàn, huy hiệu Xác thực, nút gọi cứu hộ | Chữ `#FFFFFF` (5.4:1 — AA+) |
| `radar-safe-bg` | `#CCFBF1` (Teal 100) | Nền thẻ trạng thái an toàn | Chữ `#115E59` (7.9:1 — AAA) |
| `flood-level-1` | `#CA8A04` (Yellow 600) | **Mức 1 — Ngập nhẹ (<15cm)**, cảnh báo nhẹ | Nền `#FEF08A` + chữ `#713F12` (8.5:1) |
| `flood-level-2` | `#EA580C` (Orange 600) | **Mức 2 — Ngập nửa bánh (15–35cm)**, cẩn trọng | Nền `#EA580C` + chữ `#FFFFFF` (4.6:1 — AA) |
| `flood-level-3` | `#DC2626` (Red 600) | **Mức 3 — Ngập sâu nguy hiểm (>35cm)**, cấm qua / SOS | Nền `#DC2626` + chữ `#FFFFFF` (4.8:1 — AA) |
| `utility-power` | `#7C3AED` (Violet 600) | Sự cố / Lịch cắt điện | Nền `#7C3AED` + chữ `#FFFFFF` (5.7:1 — AA+) |
| `utility-water` | `#0284C7` (Sky 600) | Sự cố / Lịch cắt nước / Cảm biến IoT | Nền `#0284C7` + chữ `#FFFFFF` (4.6:1 — AA) |
| `surface-primary` | `#FFFFFF` | Nền thẻ sáng ban ngày | Chữ chính `#0F172A` (Slate 900 — 18.1:1) |
| `surface-muted` | `#F1F5F9` | Nền phụ, khung skeleton | Chữ phụ `#334155` (Slate 700 — 10.6:1) |
| `surface-night` | `#0B1120` | Header / Bản đồ đêm / Banner khẩn cấp | Chữ `#F8FAFC` (18.4:1 — AAA) |

### 2.2. Typography & Spacing Scale
- **Font family:** `Be Vietnam Pro` (hoặc `Inter` / system-ui fallback không tải chậm) — tối ưu dấu tiếng Việt sắc nét ở kích thước nhỏ `12px–14px`.
- **Thang kích thước:**
  - Tiêu đề màn hình / Phường: `24px–28px`, `font-bold`, `leading-tight`.
  - Tên điểm ngập / Tên thợ: `16px–18px`, `font-semibold`.
  - Nội dung chính / Khung giá: `14px–15px`, `font-medium` (giá dùng `tabular-nums` để căn thẳng hàng).
  - Nhãn badge / Khoảng cách: `12px`, `font-semibold`, `tracking-wide`.
- **Bo góc & Đổ bóng:** `rounded-2xl` (`16px`) cho Bottom Sheet và Card; `rounded-xl` (`12px`) cho nút bấm lớn; `shadow-lg` rõ viền `1px solid #E2E8F0` để phân tách lớp trên bản đồ.

---

## 3. Đặc tả Đầy đủ 4 Trạng thái cho Mọi Màn hình

Mọi component dữ liệu lớn (`RadarMap`, `ProvidersList`, `WardHandbookPage`, `IncidentDetailSheet`) bắt buộc cài đặt đủ 4 trạng thái UI sau:

| Màn hình / Khối | 1. Skeleton Loading State | 2. Empty State | 3. Offline Cached State | 4. Error Fallback State |
| :--- | :--- | :--- | :--- | :--- |
| **Bản đồ Radar & Danh sách Sự cố** | Khung shimmer bản đồ kèm thanh trạng thái *"Đang định vị GPS & tải điểm ngập quanh Cần Thơ..."* + 3 card shimmer | Biểu tượng lá chắn xanh `radar-safe`: *"Quanh bạn hiện không có điểm ngập hay sự cố nào được báo. Đường thông thoáng!"* + CTA *"Báo điểm ngập mới"* | Banner vàng ở đỉnh màn hình: *"Đang ngoại tuyến — Hiển thị dữ liệu Radar lưu gần nhất lúc HH:MM"* + tắt nút gửi báo ngập thời gian thực và gợi ý lưu tạm | Hộp cảnh báo rõ ràng: *"Không thể tải bản đồ hoặc máy chủ tạm bận"* + Nút **"Thử lại ngay"** + tự động chuyển sang chế độ **Danh sách Sự cố Dạng Thẻ** để người dùng vẫn đọc được thông tin ngập |
| **Trạm Gọi Thợ & Cứu Hộ 3km** | 4 thẻ thợ dạng shimmer (avatar tròn, thanh tên, thanh giá, nút gọi) | Biểu tượng cờ lê: *"Chưa có thợ thuộc nhóm này trong bán kính 3km."* + Nút **"Mở rộng 10km"** & nút **"Giới thiệu thợ uy tín"** | Banner xanh dương: *"Chế độ Ngoại tuyến — Đang hiển thị danh bạ cứu hộ Cần Thơ đã lưu trong bộ nhớ máy (PWA Cache)"* kèm số tổng đài cứu hộ khẩn cấp | Thông báo thân thiện: *"Tạm thời không kết nối được máy chủ tra cứu thợ."* + Nút **"Thử lại"** + Hiển thị danh bạ cứu hộ khẩn cấp dự phòng (113, 114, 115, EVNSPC 19001006, Cấp nước Cần Thơ) |
| **Modal Báo ngập 5 giây** | Hiệu ứng nén ảnh *"Đang nén ảnh WebP <120KB..."* & spinner trên nút Gửi | Chưa chọn ảnh hiển thị ô camera nét đứt *"Chụp ảnh hiện trường (Tùy chọn, tự nén <120KB)"* | Cảnh báo *"Bạn đang mất mạng — Vui lòng bật 4G/Wi-Fi để gửi điểm ngập lên Radar"* | Hiển thị lỗi cụ thể bằng tiếng Việt (VD: *"Tọa độ ngoài phạm vi Việt Nam"* hoặc *"Bạn đã báo quá nhanh, vui lòng thử lại sau ít phút"*) mà **không xóa nội dung người dùng đã nhập** |
| **Sổ Tay Phường Số (SEO)** | Next.js `loading.tsx` với khối header phường + lịch tiện ích shimmer | Nếu phường chưa có lịch cắt điện/nước tuần này: *"Tuần này chưa ghi nhận lịch cắt điện/nước dự kiến tại {WardName}."* | Service Worker phục vụ bản HTML đã cache của phường gần nhất từng xem | Trang `not-found.tsx` / `error.tsx` gợi ý thanh tìm kiếm nhanh 34 tỉnh/thành & nút quay về Radar Cần Thơ |
