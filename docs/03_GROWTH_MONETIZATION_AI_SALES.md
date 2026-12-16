# 03. GROWTH FUNNEL, MONETIZATION & PARTNER CONVERSION PLAYBOOK (v2.0)
**Vai trò:** Agent 3 — Business Growth & Sales Automation Agent  
**Hệ thống:** Trạm Dân Sinh v2.0 (`tramdansinh.mapz.vn`)

---

## 1. Phễu Chuyển đổi Tự nhiên "Từ Cuộc Gọi Thật đến Trạm Neo Trả Phí"

Thay vì đi bán hàng "lạnh" (cold-call) khi chưa có người dùng, Trạm Dân Sinh v2.0 vận hành phễu **Inbound Proof-First** 4 bước:

1. **Bước 1 — Phủ Điểm Tham Khảo Tầng 2 (`community_listed`):** Script GitHub Actions (OSM Overpass) + Admin Quick-Import phủ nhanh 100+ điểm dịch vụ công khai uy tín tại TP. Cần Thơ (Ninh Kiều, Bình Thủy, Cái Răng).
2. **Bước 2 — Phát sinh Cuộc gọi Thật từ Nút Micro 1 chạm:** Cư dân gặp sự cố (bể bánh ban đêm, mất điện, cần nhà thuốc khuya) nói vào Micro → gọi trực tiếp cho cơ sở Tầng 2 (ghi nhận trong `tramds_call_sessions`).
3. **Bước 3 — Kích hoạt "Tôi là chủ cơ sở này" (`Claim Station`):** Chủ tiệm thấy khách từ *Trạm Dân Sinh* gọi tới, vào trang cơ sở bấm **Claim Station** (lưu vào `tramds_station_claims`) hoặc Admin chủ động gọi điện kèm bằng chứng *"Tuần qua có 9 khách quanh Ninh Kiều tìm tiệm anh trên Trạm Dân Sinh"*.
4. **Bước 4 — Chuyển đổi thành Trạm Neo Tầng 1 (`verified_anchor`):** Sau khi Admin xác minh bảng hiệu & khung giá, cơ sở nhận huy hiệu xanh, mở khóa nút gạt **Trực chiến (`is_on_duty`)** lên Top đầu kết quả và nâng cấp lên gói Trạm Neo trả phí.

---

## 2. Cấu trúc Gói Doanh Thu (Monetization Tiers)

### 2.1. Gói Đối tác Trạm Neo (B2B Hyper-Local)
| Quyền lợi | Tầng 2 — Điểm Tham Khảo (0đ) | Tầng 1 — Trạm Neo Chuẩn (**199.000đ/tháng**) | Tầng 1 — Trạm Neo Trực Chiến Pro (**499.000đ/tháng**) | Tùy chọn Ví Kết nối (Pay-Per-Qualified-Call) |
| :--- | :---: | :---: | :---: | :---: |
| Huy hiệu Xác thực & Xếp trên Tầng 2 | Không | Có (+40 điểm Trust Score) | Có + Ghim ưu tiên bán kính 5km | Có |
| Nút gạt **Trực chiến (`is_on_duty`)** Web & Zalo/Telegram | Không | Có | Có + Tự động đẩy Top khi bật đêm | Có |
| Bảo vệ SĐT chống cào + Verified Reviews | Có | Có | Có + Báo cáo cuộc gọi theo tuần | Có |
| Số nhóm dịch vụ neo | 1 | Tối đa 2 | Tối đa 3 | Không giới hạn |
| Phí duy trì | Miễn phí | 199k/tháng | 499k/tháng | Nạp ví tối thiểu 200k (10k–25k/cuộc gọi hợp lệ > 30s) |

### 2.2. Cơ chế Chia sẻ Doanh thu (Revenue Share) cho Admin Địa bàn (33 Tỉnh/Thành)
Nhân rộng từ TP. Cần Thơ ra toàn quốc thông qua mạng lưới **Admin Địa bàn (`local_admin`)** quản lý theo tỉnh/phường độc lập:
- **40% doanh thu tháng đầu** trên mỗi Trạm Neo Tầng 1 mới được Admin Địa bàn kiểm duyệt & liên kết thành công.
- **25% doanh thu tái tục trọn đời (Recurring Revenue Share)** miễn là địa bàn duy trì tỷ lệ báo cáo xấu (`overcharging`/`scam`) dưới 2%.
- **Ưu tiên bằng Bản đồ Nhu cầu Trống (`Demand Gap Radar`):** Admin nhìn thẳng vào các điểm đỏ trong `tramds_unmet_demands` — biết chính xác phường nào đang thiếu thợ khóa hay cứu hộ xe để đi ký liên kết với tỷ lệ chốt > 60%.

---

## 3. Bộ Kịch bản Chăm sóc & Nuôi Trust Score Tự động

### 3.1. Kịch bản Admin Chủ động Liên hệ Liên kết (Dựa trên Nguồn Uy tín & Demand Gap)
> **Zalo / Điện thoại (30 giây):**  
> *"Dạ chào anh/chị chủ [Tên cơ sở], em là [Tên Admin] phụ trách địa bàn [Phường/Quận] của nền tảng **Trạm Dân Sinh** (`tramdansinh.mapz.vn`). Tuần vừa rồi có **[X] cư dân quanh bán kính 3km** tìm dịch vụ [Nhóm dịch vụ] vào khung giờ [Sáng/Đêm] nhưng khu vực mình chưa có Trạm xác thực trực chiến. Tiệm anh/chị được cộng đồng đánh giá rất tốt nên bên em muốn mời anh/chị kích hoạt miễn phí **14 ngày Trạm Neo Xác Thực Tầng 1** — có nút gạt 'Đang rảnh/Trực chiến' ngay trên điện thoại để khách gần gọi thẳng, không qua trung gian. Anh/chị xác nhận giúp em khung giá tham khảo nhé!"*

### 3.2. Kịch bản Nhắc Đánh giá Nhẹ sau 30 Phút Gọi (Nuôi Trust Score tự động)
Sau khi cư dân mở khóa SĐT (`POST /api/v1/stations/:id/reveal-phone`), giao diện lưu tạm `callSessionId` & `reviewToken` trong máy và hiển thị thanh nhắc nhẹ nhàng 1 chạm ngay khi người dùng quay lại app (hoặc sau 30 phút):
- **Câu hỏi 1 chạm (3 giây):** *"Vừa rồi bạn gọi **[Tên Trạm]** có nghe máy & hỗ trợ ổn không?"*
  - Nút xanh: **Có, rất ổn (+Trust Score)**
  - Nút cam: **Không nghe máy / Bận**
  - Nút đỏ: **Báo giá quá cao / Có vấn đề** *(chọn lý do → tự hạ Trust Score & chuyển Trạm sang `monitoring_tier = 'hot'` để Admin xác minh ngay)*
