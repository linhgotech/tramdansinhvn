# 02. PRODUCT REQUIREMENTS DOCUMENT (PRD) & USER STORIES
**Vai trò:** Agent 2 — Business Analyst (BA)  
**Sản phẩm:** Trạm Dân Sinh (`tramdansinh.vn`)

---

## 1. Chân dung 4 Nhóm Người dùng (User Personas)

### 1.1. Cư dân đi làm / đi học (Anh Minh — 31 tuổi, Ninh Kiều, Cần Thơ)
- **Bối cảnh:** Chạy xe tay ga đi làm qua đường Cách Mạng Tháng 8 và Mậu Thân lúc 07:00 và 17:30 đúng khung giờ triều cường sông Hậu dâng.
- **Nỗi đau:** Không biết đoạn phía trước ngập nửa bánh hay ngập lút pô; lỡ chạy vào chết máy giữa trời mưa tối thì hoảng loạn không biết tiệm sửa xe nào gần nhất, giá bao nhiêu.
- **Kỳ vọng:** Mở web trên điện thoại 1 tay, thấy ngay bản đồ điểm ngập quanh mình trong 2 giây; bấm báo ngập trong 5 giây giúp người đi sau; lỡ hỏng xe thì gọi được cứu hộ trong bán kính 3km có giá minh bạch.

### 1.2. Tổ thợ / Tiệm cứu hộ địa phương (Chú Tư — 44 tuổi, Chủ tiệm sửa xe & cứu hộ lưu động Cái Răng)
- **Bối cảnh:** Có tay nghề tốt, làm thật ăn thật, nhưng không rành chạy quảng cáo Facebook/Google; khách cũ biết nhưng người đi đường gặp sự cố không tìm thấy số.
- **Nỗi đau:** Cạnh tranh không lành mạnh với đội thợ dán tờ rơi hét giá gấp 3 lần; sợ lộ số điện thoại bị spam hoặc bị đối thủ phá đánh giá 1 sao ảo.
- **Kỳ vọng:** Xuất hiện đúng lúc khách cần trong bán kính 3km, công khai khung giá rõ ràng để tạo niềm tin, nhận cuộc gọi thật và tích lũy đánh giá thật từ người đã gọi.

### 1.3. Trạm trưởng Địa bàn (Chị Lan — 29 tuổi, Cộng tác viên địa phương / Quản trị cộng đồng quận/huyện)
- **Bối cảnh:** Am hiểu địa bàn từng phường/xã, có quan hệ với các đội thợ uy tín và nắm nhanh lịch cắt điện/nước/ngập địa phương.
- **Nỗi đau:** Muốn có thêm thu nhập bền vững từ công việc gắn kết địa phương nhưng thiếu công cụ số hóa và mô hình minh bạch.
- **Kỳ vọng:** Xác minh hồ sơ thợ tại địa bàn, cập nhật lịch tiện ích phường, nhận hoa hồng chia sẻ doanh thu (Revenue Share) minh bạch từ các gói Thợ Xác Thực & Quảng cáo tại địa bàn mình phụ trách.

### 1.4. Quản trị viên Hệ thống (Admin / Tech Ops)
- **Bối cảnh:** Vận hành nền tảng toàn quốc với đội ngũ tinh gọn.
- **Nỗi đau:** Phải chống spam tọa độ giả, theo dõi trạng thái trạm cảm biến IoT, kiểm soát dung lượng Free Tier và ngăn chặn đánh giá ảo.
- **Kỳ vọng:** Hệ thống tự động điều tiết điểm tin cậy (Time-Decay), tự dọn ảnh hết hạn 7 ngày, cảnh báo khi IoT bất thường và audit đầy đủ nhật ký cuộc gọi/đánh giá.

---

## 2. Epics & User Stories (Tiêu chí nghiệm thu Given-When-Then)

### EPIC 1: Radar Nhịp Sống & Báo ngập 5 giây
#### US-1.1: Xem điểm ngập & sự cố thời gian thực quanh tôi
- **As a** Cư dân, **I want to** mở bản đồ Radar tự động định vị GPS quanh tôi (hoặc trung tâm TP. Cần Thơ nếu từ chối GPS), **so that** tôi tránh được các đoạn đường ngập sâu, đào đường, mất điện/nước.
- **Acceptance Criteria:**
  - **Given** người dùng truy cập trang chủ `tramdansinh.vn` trên điện thoại,
  - **When** bản đồ MapLibre GL JS khởi tải xong,
  - **Then** hệ thống hiển thị các điểm sự cố có `status = 'active'` và `confidence_score >= 25` trong bán kính mặc định 10km, phân cụm tự động (clustering) và phân màu theo 3 mức độ (Vàng: Ngập nhẹ <15cm, Cam: Ngập nửa bánh 15–35cm, Đỏ: Ngập sâu nguy hiểm >35cm).
  - **And** trong lúc tải dữ liệu phải hiển thị Skeleton UI; khi mất mạng phải fallback dữ liệu đã cache trên PWA.

#### US-1.2: Báo điểm ngập / sự cố trong 5 giây kèm ảnh thực địa < 120KB
- **As a** Cư dân đang di chuyển ngoài đường, **I want to** bấm nút "Báo ngập ngay" ở vùng ngón cái dưới màn hình, chọn mức độ và chụp ảnh nhanh, **so that** thông tin lên bản đồ ngay lập tức mà không tốn 4G.
- **Acceptance Criteria:**
  - **Given** người dùng bấm nút FAB "Báo ngập 5s" ở thanh dưới cùng,
  - **When** người dùng chọn loại sự cố (Ngập lụt / Đào đường / Kẹt xe / Mất điện / Mất nước), chọn mức độ (1, 2, 3), đính kèm ảnh chụp thực tế (kích thước gốc có thể 3MB–8MB) và nhấn "Gửi ngay",
  - **Then** trình duyệt tự động nén ảnh sang định dạng `image/webp` có kích thước **nhỏ hơn 120KB** bằng HTML5 Canvas API trước khi tải lên Supabase Storage bucket `tramds-incidents`.
  - **And** hệ thống gửi `POST /api/v1/incidents` kèm tọa độ GPS hợp lệ (trong lãnh thổ Việt Nam: Lat `8.18..23.40`, Lng `102.14..109.50`), hiển thị ngay marker lên bản đồ theo cơ chế **Optimistic UI** và khởi tạo điểm tin cậy ban đầu theo công thức chuẩn.
  - **And** nếu thiết bị gửi quá 5 báo cáo trong 15 phút, API trả về HTTP `429 Too Many Requests` với thông báo thân thiện.

### EPIC 2: Xác nhận đồng thuận & Tích hợp Cảm biến IoT
#### US-2.1: Xác nhận / Phản bác điểm ngập bằng nhiều GPS độc lập
- **As a** Cư dân đi ngang qua điểm ngập đã được báo, **I want to** bấm "Vẫn đang ngập" hoặc "Đã rút nước" chỉ với 1 chạm, **so that** điểm tin cậy trên bản đồ phản ánh chính xác thực tế.
- **Acceptance Criteria:**
  - **Given** người dùng chạm vào một điểm sự cố đang mở trên bản đồ,
  - **When** người dùng bấm nút "Xác nhận còn ngập" (`confirm`) hoặc "Đã rút / Hết sự cố" (`resolved`) kèm vị trí GPS của thiết bị,
  - **Then** hệ thống kiểm tra bảng `tramds_incident_votes` theo khóa duy nhất `(incident_id, device_hash)` để đảm bảo 1 thiết bị chỉ bỏ phiếu 1 lần cho mỗi sự cố.
  - **And** hàm SQL `confirm_incident_with_decay` tính khoảng cách GPS người xác nhận tới tâm sự cố để gán trọng số khoảng cách, cập nhật lại `confidence_score` và gia hạn `expires_at` nếu xác nhận còn ngập; nếu số phiếu `resolved`/`deny` kéo điểm xuống dưới ngưỡng ẩn (`< 25`), sự cố tự chuyển `status = 'resolved'`.

#### US-2.2: Tự động tiếp nhận mực nước từ Trạm cảm biến IoT
- **As a** Hệ thống Trạm Dân Sinh, **I want to** tiếp nhận bản tin HTTP Webhook từ cảm biến mực nước ESP32 có ký `HMAC-SHA256`, **so that** các điểm ngập nặng tại Cần Thơ được cập nhật tự động từng centimet không cần chờ người báo.
- **Acceptance Criteria:**
  - **Given** trạm cảm biến hợp lệ trong `tramds_iot_stations` gửi `POST /api/v1/iot/ingest` với header `x-tramds-station-code`, `x-tramds-timestamp`, `x-tramds-signature`,
  - **When** chữ ký HMAC khớp và timestamp lệch không quá ±300 giây,
  - **Then** hệ thống ghi bản ghi vào `tramds_iot_water_readings`, và nếu `water_level_cm >= warning_threshold_cm`, tự động tạo/cập nhật sự cố trong `tramds_incidents` với `source_type = 'iot_sensor'` và `confidence_score = 98`.

### EPIC 3: Trạm Gọi Thợ & Cứu Hộ 3km + Verified Call-to-Review
#### US-3.1: Tìm thợ uy tín bán kính 3km theo 8 nhóm dịch vụ
- **As a** Cư dân gặp sự cố (xe chết máy ngập nước, hỏng điện, kẹt khóa...), **I want to** lọc nhanh theo 8 nhóm dịch vụ thiết yếu và xem danh sách thợ gần nhất trong 3km kèm khung giá niêm yết, **so that** tôi chọn đúng thợ gần và không lo bị hét giá.
- **Acceptance Criteria:**
  - **Given** người dùng mở tab "Gọi Thợ 3km",
  - **When** người dùng chọn 1 trong 8 nhóm dịch vụ (`flood_rescue`, `plumbing_electrical`, `ac_repair`, `locksmith`, `drain_septic`, `gas_water_delivery`, `home_waterproofing`, `night_pharmacy`),
  - **Then** hệ thống gọi PostGIS `get_nearby_providers` trả về danh sách sắp xếp ưu tiên theo huy hiệu xác thực + khoảng cách thực (mét/km), hiển thị rõ `price_min` – `price_max`, `rating_avg`, `is_verified`, và **tuyệt đối chỉ hiển thị SĐT đã che** (`phone_masked`, VD: `0907 *** 812`).

#### US-3.2: Hiện số điện thoại bảo mật chống Scrape & Tạo phiên gọi
- **As a** Hệ thống bảo vệ dữ liệu đối tác, **I want to** chỉ trả về số điện thoại đầy đủ khi người dùng thực hiện hành động bấm "Hiện số & Gọi ngay" qua API có kiểm tra chống bot, **so that** đối thủ không thể cào danh bạ thợ.
- **Acceptance Criteria:**
  - **Given** người dùng bấm "Hiện số & Gọi ngay" trên thẻ thợ,
  - **When** Frontend gửi `POST /api/v1/providers/:id/reveal-phone` kèm `turnstileToken` và `deviceHash`,
  - **Then** Backend xác thực Turnstile + kiểm tra Rate Limit (tối đa 10 lượt/giờ/thiết bị), giải mã AES-256-GCM cột `phone_encrypted`, ghi 1 bản ghi vào `tramds_call_sessions` có `review_token` (hiệu lực 72 giờ), và trả về `{ phone, telUri, callSessionId, reviewToken }`.

#### US-3.3: Đánh giá sau cuộc gọi có xác thực (Verified Call-to-Review)
- **As a** Cư dân vừa sử dụng dịch vụ thợ, **I want to** chấm sao (1–5), xác nhận giá đúng niêm yết và thời gian đến, **so that** cộng đồng biết thợ có uy tín hay không.
- **Acceptance Criteria:**
  - **Given** người dùng đã thực hiện `reveal-phone` và nhận được `callSessionId` + `reviewToken`,
  - **When** người dùng gửi `POST /api/v1/providers/:id/reviews` trong thời hạn 72 giờ,
  - **Then** Backend xác minh `call_session_id` thuộc đúng `provider_id`, khớp `review_token_hash` và chưa từng đánh giá (`review_submitted = false`); nếu hợp lệ thì lưu vào `tramds_provider_reviews`, cập nhật `rating_avg` & `reviews_count` trên `tramds_service_providers`.
  - **And** mọi yêu cầu đánh giá không có phiên gọi hợp lệ hoặc gửi trùng lặp đều bị từ chối với HTTP `403 Forbidden` hoặc `409 Conflict`.

### EPIC 4: Sổ Tay Phường Số & Tra cứu Sáp nhập 3.321 Xã/Phường
#### US-4.1: Tra cứu phường/xã mới từ tên phường/xã cũ & xem lịch tiện ích
- **As a** Cư dân tìm kiếm trên Google hoặc trong ứng dụng, **I want to** gõ tên phường cũ (ví dụ "Phường An Cư", "Phường An Nghiệp") hoặc mở URL `/dia-phuong/can-tho/phuong-tan-an`, **so that** tôi xem ngay thông tin quy đổi địa chỉ mới, giờ đỉnh triều hôm nay, lịch cắt điện/nước và danh sách thợ gần nhất.
- **Acceptance Criteria:**
  - **Given** người dùng nhập từ khóa phường cũ hoặc truy cập URL địa phương,
  - **When** trang Next.js ISR render từ dữ liệu `tramds_wards` (`legacy_names`) và `tramds_utility_schedules`,
  - **Then** trang hiển thị đầy đủ thông tin quy đổi địa chỉ cũ–mới, bảng lịch triều cường/cắt điện/cắt nước sắp tới, các điểm ngập đang hoạt động trong phường, danh sách thợ uy tín gần đó, kèm đầy đủ thẻ SEO Meta & JSON-LD Schema.

---

## 3. Đặc tả Công thức Spatial-Temporal Decay Confidence Score

Thuật toán được cài đặt đồng bộ 100% tại `@tram-dan-sinh/shared` (TypeScript) và hàm PostgreSQL `confirm_incident_with_decay` (SQL) để đảm bảo kết quả nhất quán giữa hiển thị Client, xử lý API và truy vấn Database.

### 3.1. Điểm khởi tạo ($C_0$)
| Nguồn báo (`source_type`) | Điều kiện kèm theo | Điểm khởi tạo $C_0$ | Thời gian sống mặc định (TTL) |
| :--- | :--- | :---: | :---: |
| `community` | Báo nhanh không kèm ảnh | **50** | 90 phút |
| `community` | Báo kèm ảnh thực địa WebP | **65** | 120 phút |
| `official` | Ban chỉ huy PCTT / Điện lực / Cấp nước | **95** | 360 phút |
| `iot_sensor` | Trạm cảm biến mực nước xác thực HMAC | **98** | 60 phút (tự làm mới mỗi chu kỳ gửi 5 phút) |

### 3.2. Chu kỳ bán rã theo thời gian ($T_{1/2}$ — Half-Life)
Mỗi loại sự cố và mức độ có tốc độ rút/khắc phục thực tế khác nhau:
- **Ngập lụt Mức 1 (Ngập nhẹ < 15cm):** $T_{1/2} = 45$ phút
- **Ngập lụt Mức 2 (Ngập nửa bánh 15–35cm):** $T_{1/2} = 90$ phút
- **Ngập lụt Mức 3 (Ngập sâu nguy hiểm > 35cm):** $T_{1/2} = 150$ phút
- **Kẹt xe (`traffic_jam`):** $T_{1/2} = 35$ phút
- **Đào đường (`roadwork`):** $T_{1/2} = 720$ phút (12 giờ)
- **Mất điện / Mất nước (`power_outage`, `water_outage`):** $T_{1/2} = 180$ phút

### 3.3. Công thức suy giảm hàm mũ & Trọng số không gian GPS
Tại thời điểm $t$, với $\Delta t$ là số phút trôi qua kể từ lần xác nhận gần nhất (`last_confirmed_at`):

$$S_{\text{decayed}}(t) = S_{\text{base}} \times 2^{-\frac{\Delta t}{T_{1/2}}}$$

Khi có một thiết bị độc lập (chưa bỏ phiếu trong `tramds_incident_votes`) gửi phiếu xác nhận ở khoảng cách $d$ (mét) so với tọa độ sự cố:
- **Trọng số không gian GPS ($w_d$):**
  - $d \le 150\text{m}$ (đang có mặt tại hiện trường): $w_d = 1.0$
  - $150\text{m} < d \le 500\text{m}$ (gần hiện trường): $w_d = 0.7$
  - $500\text{m} < d \le 2000\text{m}$ (cùng tuyến/phường): $w_d = 0.35$
  - $d > 2000\text{m}$ hoặc không gửi GPS: $w_d = 0.15$ (chặn phá hoại từ xa)

- **Cập nhật điểm cơ sở mới ($S_{\text{new}}$):**
  - Nếu phiếu là **`confirm`** (Xác nhận còn sự cố):
    $$S_{\text{new}} = \min\left(100,\; S_{\text{decayed}}(t) + 18 \times w_d\right)$$
    Đồng thời đặt lại `last_confirmed_at = NOW()` và gia hạn `expires_at = GREATEST(expires_at, NOW() + interval '60 minutes')`.
  - Nếu phiếu là **`resolved`** (Đã rút nước / đã thông đường):
    $$S_{\text{new}} = \max\left(0,\; S_{\text{decayed}}(t) - 28 \times w_d\right)$$
  - Nếu phiếu là **`deny`** (Báo sai sự thật):
    $$S_{\text{new}} = \max\left(0,\; S_{\text{decayed}}(t) - 24 \times w_d\right)$$

### 3.4. Ngưỡng phân loại hiển thị & Tự ẩn
- **$S(t) \ge 75$:** Huy hiệu **"Xác thực cao"** (Xanh/Đỏ đậm, ưu tiên hiển thị trên cùng).
- **$40 \le S(t) < 75$:** Trạng thái **"Đang ghi nhận"** (Hiển thị chuẩn trên Radar).
- **$25 \le S(t) < 40$:** Trạng thái **"Cần xác nhận thêm / Có thể đang rút"** (Hiển thị mờ 60% trên bản đồ).
- **$S(t) < 25$:** **Tự động ẩn khỏi Radar công khai** (nếu bị hạ bởi phiếu `resolved` thì chuyển `status = 'resolved'`, ngược lại chuyển `status = 'expired'`).
