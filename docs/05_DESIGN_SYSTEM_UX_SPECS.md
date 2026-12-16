# 05. DESIGN SYSTEM, LUMINOUS FROST UX & MOBILE PWA SPECS (v2.1)
**Vai trò:** Agent 5 — Senior UI/UX Designer & Design Systems Architect  
**Sản phẩm:** Trạm Dân Sinh v2.1 (`tramdansinh.mapz.vn`)  
**Tham chiếu phong cách:** Luminous Frost Glassmorphism (Hiện đại • Sang trọng • Trong sáng • Rõ nét)

---

## 1. Phân Tích Chuyên Sâu Giao Diện Mẫu & Tiêu Chí Thiết Kế Đồng Bộ

Qua phân tích hình ảnh tham chiếu (`TidyTacts` Luminous Frost UI), Hội đồng Thiết kế xác định **6 trụ cột thẩm mỹ cốt lõi** được chuẩn hóa cho toàn bộ Trạm Dân Sinh trên Mobile, Tablet và PC/Laptop:

| Trụ cột Thiết kế | Phân tích từ Giao diện Mẫu | Ứng dụng Đồng bộ trên Trạm Dân Sinh |
| :--- | :--- | :--- |
| **1. Nền Studio Trong Sáng (Iridescent Canvas)** | Nền pastel chuyển sắc mịn từ hồng phấn ngọc (`#F7EDF2`) sang trắng sương (`#F1F4FB`) và lam ngọc dịu (`#E2F1F8`), tạo cảm giác nhẹ nhàng, hiện đại và sạch sẽ. | Toàn bộ `(public)`, `(partner)`, `(admin)` và các trang SEO dùng chung nền `luminous-canvas` nhiều tầng ánh sáng dịu, không nền đen nặng nề. |
| **2. Bề Mặt Kính Mờ Pha Lê (Crystal Glassmorphism)** | Các khối chính phủ kính mờ `rgba(255,255,255,0.68–0.86)` + `backdrop-filter: blur(22px)`, viền sáng `1px solid rgba(255,255,255,0.88)` cùng ánh hắt trắng góc trên-trái và bóng đổ mềm. | Tất cả panel, thẻ Trạm, thanh điều hướng, popup modal, dropdown tìm nhanh và hộp phân trang dùng chung chuẩn `.glass-panel` / `.glass-card` bo tròn hữu cơ (`20px–30px`). |
| **3. Bộ 3 Sắc Độ Phát Sáng Chủ Đạo** | **Tím Luminous (`#9333EA → #6D28D9`)** cho hành động chính; **Ngọc Lam Aqua (`#2DD4BF → #0D9488`)** cho trạng thái xác thực/hoạt động; **Ngọc Trai Sáng (Pearl White)** cho nút phụ. | Nút Micro Voice AI, nút chính & trang đang chọn dùng **Luminous Violet**; Trạm Neo Tầng 1, Trực chiến & Gọi ngay dùng **Crystal Aqua-Teal**; nút phụ dùng **Frosted Pearl**. |
| **4. Độ Tương Phản Chữ Rõ Nét (WCAG 2.1 AA/AAA)** | Chữ tiêu đề và nhãn dùng mực đen sâu (`#0F172A`) sắc nét trên nền kính trắng sáng; chữ trên nút màu dùng trắng tinh (`#FFFFFF`), dễ đọc ngay cả ngoài trời nắng/mưa. | Tiêu đề đậm sắc nét (`#0F172A`), văn bản phụ (`#334155`), số giá/điểm dùng `tabular-nums`, kích thước chạm tối thiểu `44px × 44px`. |
| **5. Khối Bento & Vòng Tiến Độ Phát Sáng** | Ô Bento vuông bo tròn chứa vòng tròn gradient (`Hồng → Tím → Xanh ngọc`), viên thuốc đôi trạng thái, dòng danh sách kính ngang có **vòng tròn icon phát sáng bên trái**, và băng rôn cầu vồng nhẹ phía dưới. | Ứng dụng cho **Vòng Trust Score / Tỷ lệ phủ Trạm**, **Thẻ Trạm 2 tầng**, **Banner khuyến khích cài App**, và **Thanh Progress Bar đếm ngược**. |
| **6. Nút Đóng Tròn Tối Giản & Popup Đồng Bộ** | Biểu tượng tròn kính mờ góc phải (`×`) thanh lịch, tuyệt đối không dùng popup/dropdown thô của trình duyệt. | 100% popup (`AppModal`), dropdown tìm nhanh (`SearchableSelect`), phân trang (`PaginationBar`) và thông báo nổi (`Toast`) thiết kế theo cùng ngôn ngữ Crystal Glass. |

---

## 2. Hệ Thống Design Tokens (`tailwind.config.ts` & `globals.css`)

- **Màu Chủ Đạo (Luminous Spectrum):**
  - `luminous-violet`: `#7C3AED` (gradient `#9333EA → #6D28D9`, glow `rgba(124, 58, 237, 0.42)`)
  - `luminous-aqua`: `#0D9488` (gradient `#2DD4BF → #0D9488`, glow `rgba(20, 184, 166, 0.38)`)
  - `luminous-rose`: `#EC4899` / `#F472B6` (điểm nhấn vòng tiến độ, cảnh báo khẩn, nút ghi âm VAD)
  - `luminous-amber`: `#D97706` (phân biệt Tầng 2 Điểm Tham Khảo & lưu ý thỏa thuận giá)
  - `ink-primary`: `#0F172A` | `ink-secondary`: `#334155` | `ink-muted`: `#64748B`
- **Bán Kính Bo Tròn (Organic Geometry):**
  - Khối chính / Modal: `28px` (`rounded-[28px]`)
  - Thẻ Bento / Thẻ Trạm: `22px` (`rounded-[22px]`)
  - Nút hành động / Chip / Badge: `9999px` (`rounded-full`)
- **Typography:** Font hình học sạch hỗ trợ đầy đủ dấu tiếng Việt (`'Be Vietnam Pro', 'Plus Jakarta Sans', 'SF Pro Display', 'Segoe UI Variable', system-ui, sans-serif`) với `tabular-nums` cho giá, khoảng cách, Trust Score và bộ đếm ngược.

---

## 3. Tiêu Chuẩn 4 Bộ Thành Phần UI Dùng Chung Bắt Buộc

1. **Popup Đồng Bộ (`AppModal` & `ToastProvider`):**
   - Nền mờ kính `backdrop-blur-md`, khung pha lê bo `28px`, nút đóng tròn góc phải, hỗ trợ phím `ESC` và bottom-sheet trên màn hình nhỏ.
   - Thay thế 100% `alert()`, `confirm()`, `prompt()` và biểu mẫu bật ra thô của trình duyệt.
2. **Bộ Chọn Tùy Chọn Có Tìm Nhanh (`SearchableSelect`):**
   - Mọi dropdown chọn phường/xã, danh mục, trạng thái, trạm, vai trò, tỉnh/thành đều có thanh **Tìm nhanh tiếng Việt không phân biệt dấu** (chuẩn hóa Unicode NFD + `đ → d`).
   - Loại bỏ hoàn toàn `<select>` mặc định của trình duyệt.
3. **Phân Trang Thống Nhất (`PaginationBar`):**
   - Áp dụng cho **tất cả danh sách** trên Public, SEO 3.321 phường/34 tỉnh, Partner và 4 Tab của Admin.
   - Tùy chọn số dòng hiển thị gồm đúng 4 giá trị **`5`, `10`, `20`, `50`** — **chỉ hiển thị con số thuần túy, tuyệt đối không kèm text** bên trong tùy chọn.
4. **Thanh Tiến Trình Đếm Ngược Chuyên Nghiệp (`CountdownProgressBar`):**
   - Thanh progress gradient 3 sắc (`Hồng → Tím → Ngọc lam`) kèm hiệu ứng ánh sáng chạy mượt, hiển thị phần trăm và đồng hồ đếm ngược thời gian thực (`còn X.Xs`) cho mọi tác vụ xử lý: Giọng nói AI, Định vị GPS, Mở khóa SĐT, Đánh giá, Claim Station, Đổi Trực chiến, Quick-Import AI, Gắn Neo, Đồng bộ phiên bản App.

---

## 4. Trải Nghiệm App Mobile / Tablet PWA & Tự Động Cập Nhật Ngầm

- **Đa Thiết Bị Mượt Mà:**
  - **Mobile & Tablet:** Hỗ trợ cài đặt thành ứng dụng độc lập (`display: standalone`, biểu tượng PNG chuẩn 192px/512px & Apple Touch Icon 180px, bố cục `safe-area-inset` mượt ở cả dọc lẫn ngang).
  - **PC & Laptop:** Hiển thị bố cục đa cột thoáng đãng trên mọi trình duyệt (Chrome, Edge, Safari, Cốc Cốc).
- **Khuyến Khích Cài App & Lưu Trang Chủ (`AppInstallHub`):**
  - Tự động lắng nghe `beforeinstallprompt` (Android/Chrome/Edge) để hiện nút **Cài App 1 chạm**; trên iOS/iPadOS Safari mở Popup hướng dẫn trực quan từng bước *"Chia sẻ → Thêm vào Màn hình chính"*.
  - Tích hợp Popup hướng dẫn **Đặt làm Trang chủ / Lưu dấu trang nhanh** kèm nút sao chép 1 chạm địa chỉ `https://tramdansinh.mapz.vn`.
- **Cập Nhật Tự Động Đồng Bộ Như Webapp (`sw.js` + `/api/app-version` + `ServiceWorkerRegistrar`):**
  - Chiến lược **Network-First** cho điều hướng trang + kiểm tra `/api/app-version` (`no-store`) mỗi khi mở lại App (`visibilitychange`) hoặc có mạng trở lại.
  - Khi Vercel xuất bản bản nâng cấp mới, Service Worker tự động tải ngầm, hiển thị thanh đếm ngược đồng bộ mượt mà (`2.0s`), xóa cache cũ và làm mới ứng dụng tự động mà không bắt người dùng gỡ/cài lại App.
