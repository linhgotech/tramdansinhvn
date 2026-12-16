# 02. PRD, USER STORIES, SLOT-FILLING MATRIX & TRUST SCORE SPEC (v2.0)
**Vai trò:** Agent 2 — Business Analyst (BA)  
**Hệ thống:** Trạm Dân Sinh v2.0 (`tramdansinh.mapz.vn`)

---

## 1. Phân quyền 4 Vai trò Người dùng (RBAC Personas)

1. **Cư dân (`anon` / `authenticated`):** Bấm giữ Micro nói tự nhiên bằng giọng địa phương (VD: *"Alo xe tui bể bánh trước đường Mậu Thân"*, *"Kiếm tiệm thuốc tây còn mở gần Bến Ninh Kiều"*), nhận ngay danh sách Trạm 2 tầng gần nhất, mở khóa SĐT an toàn và đánh giá 1 chạm sau cuộc gọi.
2. **Chủ Trạm Neo (`station_owner`):** Sử dụng cổng `/partner` với 1 nút gạt duy nhất **Đang Trực chiến / Tạm nghỉ** (hoặc gửi lệnh qua Bot Zalo/Telegram) để nổi lên vị trí ưu tiên khi sẵn sàng nhận khách; có thể bấm **"Tôi là chủ cơ sở này"** trên thẻ Tầng 2 để đăng ký xác thực.
3. **Admin Địa bàn (`local_admin`):** Được gán phạm vi `assigned_province_ids` (VD: chỉ TP. Cần Thơ). Quản lý Hàng đợi nguồn (`source_candidates`), dùng công cụ **Quick-Import AI**, kéo thả ghim Neo Trạm trên MapLibre, xem **Bản đồ Nhu cầu Trống (`unmet_demands`)** trong địa bàn mình để chủ động đi liên kết nguồn uy tín.
4. **Root Admin (`root_admin`):** Toàn quyền hệ thống trên cả 34 tỉnh/thành — cấp/thu hồi quyền `local_admin` theo địa bàn, giám sát tỷ lệ spam/bot bị chặn, xem Demand Gap toàn quốc và tinh chỉnh ngưỡng Trust Score.

---

## 2. User Stories Chuẩn Given-When-Then

### US-01: Nói yêu cầu bằng Micro 1 chạm & Client-side VAD
- **Given** cư dân đang ở trang chủ `tramdansinh.mapz.vn` trên điện thoại,
- **When** cư dân nhấn giữ nút Micro và nói *"Xe máy tui chết máy ngập nước gần cầu Bình Thủy"* trong 4 giây rồi thả tay,
- **Then** trình duyệt chạy Web Audio API VAD xác nhận có giọng nói thật (`rmsPeak >= 0.015`, thời lượng >= 600ms), đóng gói `audio/webm;codecs=opus` (< 50KB) gửi 1 lần lên `POST /api/v1/voice/resolve` kèm token Turnstile và tọa độ GPS.
- **And** nếu người dùng bấm nhầm trong im lặng (không có giọng nói), VAD chặn ngay tại trình duyệt và nhắc *"Chưa nghe thấy giọng nói, hãy giữ nút và nói rõ hơn hoặc gõ chữ"* mà không tốn quota Gemini Flash.

### US-02: Progressive Slot-Filling cho Nhu cầu Đặc thù (Tối đa 1–2 câu hỏi)
- **Given** Gemini Flash trích xuất ý định thuộc nhóm cần điều phối tận nơi (`vehicle_rescue`, `electrical_ac`, `lock_drain`) nhưng thiếu thông tin quan trọng (VD: chưa rõ loại xe/tình trạng hoặc chưa xác nhận SĐT gọi lại),
- **When** `POST /api/v1/voice/resolve` xử lý yêu cầu,
- **Then** API trả về `status: "needs_clarification"` kèm tối đa **1–2 câu hỏi cực ngắn có sẵn nút bấm nhanh** (VD: *"Bạn đang đi xe số, xe tay ga hay ô tô?"* + ô xác nhận SĐT liên hệ).
- **And** ngay khi cư dân chạm chọn câu trả lời, hệ thống gọi khớp PostGIS `match_nearby_stations` và trả ngay kết quả 2 tầng; đối với nhu cầu tra cứu đơn giản (`night_pharmacy`, `gas_water_essentials`, `late_night_food_services`) hệ thống trả kết quả NGAY LẬP TỨC không hỏi thêm!

### US-03: Hiển thị 2 Tầng, Mở khóa SĐT chống cào & Đánh giá Hậu cuộc gọi
- **Given** kết quả tìm kiếm trả về danh sách Trạm quanh tọa độ GPS,
- **When** cư dân xem danh sách,
- **Then** **Tầng 1 (`verified_anchor`)** hiển thị trên cùng với viền xanh, huy hiệu Xác thực, trạng thái *Đang trực chiến*, khung giá niêm yết và điểm Trust Score (0–100); **Tầng 2 (`community_listed`)** hiển thị bên dưới với nhãn cảnh báo *"Điểm tham khảo công khai — Vui lòng hỏi rõ giá trước khi làm"* kèm nút **"Tôi là chủ cơ sở này"**.
- **And** SĐT gốc KHÔNG tồn tại trong JSON danh sách; khi bấm **"Hiện số & Gọi ngay"**, `POST /api/v1/stations/:id/reveal-phone` xác thực Turnstile + Rate Limit, giải mã AES-256-GCM, tạo `call_session_id` + `review_token` và bật bảng đánh giá nhanh 1 chạm (*"Gọi có được & hài lòng không?"*).

### US-04: Tự động Ghi nhận Bản đồ Nhu cầu Trống (`Demand Gap Radar`)
- **Given** cư dân gửi yêu cầu tìm `"Thợ khóa"` tại Phường Long Tuyền, TP. Cần Thơ,
- **When** hàm `match_nearby_stations` không tìm thấy bất kỳ Trạm Tầng 1 (`verified_anchor`) nào trong bán kính phục vụ,
- **Then** Backend tự động ghi 1 dòng vào bảng `tramds_unmet_demands` (kèm `category`, `raw_need`, `location`, `ward_id`) và vẫn hiển thị Điểm Tầng 2 (nếu có) để không bỏ rơi người dân.

### US-05: Admin Quick-Import AI, Duyệt Nguồn & Gắn Neo MapLibre
- **Given** Admin Địa bàn đăng nhập `/admin`,
- **When** Admin dán đoạn bài viết/thông tin cơ sở công khai vào ô **Quick-Import** và bấm *"Phân tích bằng AI"*,
- **Then** `POST /api/v1/admin/sources/parse-import` gọi Gemini Flash chuẩn hóa tên cơ sở, danh mục, địa chỉ, khung giá và phân tích sơ bộ phản hồi tốt/xấu vào `tramds_source_candidates`.
- **When** Admin kiểm duyệt xong, chuyển sang Tab **Gắn Neo Trạm**, kéo thả ghim tọa độ chính xác trên MapLibre, chọn bán kính (km), giờ mở khuya và bấm **"Duyệt thành Trạm Neo Tầng 1"**,
- **Then** `POST /api/v1/admin/sources/:id/promote` mã hóa SĐT bằng AES-256-GCM, ghi vào `tramds_stations` với `tier = 'verified_anchor'`, `trust_score = 50` và Trạm xuất hiện ngay trên bản đồ người dùng.

---

## 3. Ma trận Progressive Slot-Filling (Anti-Bot Lớp 2 & UX Mượt)

| Nhóm Nhu cầu (`category`) | Mức hỏi thêm | Câu hỏi Xác nhận (tối đa 1–2 câu) | Hành động sau khi đủ Slot |
| :--- | :---: | :--- | :--- |
| `night_pharmacy` (Nhà thuốc trực đêm) | **0 câu** (Trả ngay) | Không hỏi thêm | Khớp ngay Top nhà thuốc đang mở / trực đêm gần nhất |
| `gas_water_essentials` (Giao gas/nước) | **0 câu** (Trả ngay) | Không hỏi thêm | Khớp ngay đại lý gas/nước gần nhất |
| `late_night_food_services` (Ăn uống/DV khuya) | **0 câu** (Trả ngay) | Không hỏi thêm | Khớp ngay quán/dịch vụ mở khuya gần nhất |
| `vehicle_rescue` (Cứu hộ & Sửa xe) | **1–2 câu** nếu thiếu | 1) *Loại phương tiện?* (`Xe máy số` / `Xe tay ga` / `Ô tô`) <br> 2) *Tình trạng?* (`Bể bánh` / `Chết máy` / `Hết bình`) | Khớp Trạm Tầng 1 trực chiến phù hợp loại xe |
| `electrical_ac` (Điện nước & Điện lạnh) | **1 câu** nếu thiếu | *Sự cố cần xử lý?* (`Chập điện / Nhảy CB` / `Hư ống nước / Máy bơm` / `Máy lạnh / Tủ lạnh`) | Khớp tổ thợ đúng chuyên môn gần nhất |
| `lock_drain` (Thợ khóa & Thông cống) | **1 câu** nếu thiếu | *Hạng mục cụ thể?* (`Mở khóa nhà / cửa cuốn` / `Khóa Smartkey xe` / `Thông cống / Hút hầm cầu`) | Khớp đúng thợ khóa hoặc đội thông cống |

---

## 4. Đặc tả Công thức Điểm Tin Cậy 100 Điểm (`trust_score`) & Phân tầng Theo dõi

Được cài đặt đồng bộ 100% tại `@tram-dan-sinh/shared` (`computeStationTrustScore`) và PostgreSQL RPC `recalculate_station_trust_score(station_id)`:

$$\text{TrustScore} = \text{clamp}_{[0, 100]}\Big(V_{\text{admin}} + R_{\text{reviews}} + A_{\text{pickup}} + M_{\text{age}} - P_{\text{bad}}\Big)$$

1. **Xác thực Admin ($V_{\text{admin}} \in [0, 40]$):**
   - `verified_anchor` (Tầng 1 đã xác thực): **+40 điểm**.
   - `community_listed` (Tầng 2 công khai): **+10 điểm**.
2. **Đánh giá hậu cuộc gọi từ người dùng ($R_{\text{reviews}} \in [0, 30]$ — Làm mịn Bayesian chống gian lận 1 review):**
   - Với $H$ = số lượt `is_helpful = true`, $N$ = tổng số đánh giá xác thực (`call_session_id` thật):
   $$R_{\text{reviews}} = 30 \times \frac{H + 1.5}{N + 3.0}$$
   *(Khi $N = 0$, điểm khởi tạo trung tính = $15$; càng nhiều đánh giá tốt thật sự, điểm tiệm cận $30$; nếu nhiều đánh giá xấu, điểm giảm nhanh về $0$.)*
3. **Tỷ lệ phản hồi / nghe máy ($A_{\text{pickup}} \in [0, 20]$):**
   - Với $C_{\text{ans}}$ = số lượt phản hồi `answered = true`, $N$ = tổng số review có báo trạng thái nghe máy:
   $$A_{\text{pickup}} = 20 \times \frac{C_{\text{ans}} + 2}{N + 3}$$
4. **Tuổi đời nguồn công khai & xác minh gần nhất ($M_{\text{age}} \in [0, 10]$):**
   - Tích lũy $+1$ điểm cho mỗi 15 ngày hoạt động ổn định không vi phạm, tối đa **+10 điểm** (nguồn mới tạo khởi đầu $+2$).
5. **Phạt báo cáo xấu / chặt chém / thuê bao ($P_{\text{bad}} \in [0, 50]$):**
   - Mỗi báo cáo có xác thực cuộc gọi thuộc nhóm `overcharging` (chặt chém), `scam` (lừa đảo): **-25 điểm**; `unreachable` (thuê bao nhiều lần), `rude`: **-12 điểm** (tổng phạt tối đa **-50 điểm**).

### Quy tắc Phân tầng Theo dõi (`monitoring_tier`) & Tự động Cảnh báo
- **`hot` (Quét hàng ngày lúc 02:30 sáng & hiện cờ đỏ cho Admin):** `trust_score < 60` HOẶC có >= 1 báo cáo xấu trong 14 ngày gần nhất HOẶC là Trạm mới kích hoạt dưới 14 ngày.
- **`stable` (Quét mỗi 7 ngày):** `60 <= trust_score < 85` và không có báo cáo xấu gần đây.
- **`cold` (Quét mỗi 30 ngày để tiết kiệm tài nguyên):** `trust_score >= 85`, thuộc Tầng 1 và hoạt động ổn định > 30 ngày.
- **Ngưỡng tự động treo cảnh báo:** Nếu `trust_score < 35`, hệ thống tự chuyển `status = 'monitoring'` (tạm ẩn khỏi nhóm ưu tiên đầu) và đẩy thông báo vào Hàng đợi Admin.
