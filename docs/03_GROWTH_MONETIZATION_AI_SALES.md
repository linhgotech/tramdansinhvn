# 03. BUSINESS GROWTH, MONETIZATION & AI SALES AUTOMATION
**Vai trò:** Agent 3 — Business Growth & Sales Automation Agent  
**Sản phẩm:** Trạm Dân Sinh (`tramdansinh.vn`)

---

## 1. Kiến trúc 3 Dòng Doanh Thu Bền Vững (Zero-Friction Monetization)

Radar Nhịp Sống (bản đồ ngập, lịch điện/nước, sổ tay phường) **miễn phí 100% trọn đời** cho người dân nhằm tạo tần suất quay lại tự nhiên (organic retention) vào mỗi mùa mưa, triều cường và cúp điện. Dòng tiền đến từ **Tầng B2B Địa phương (Hyperlocal Services)**.

### 1.1. Gói 1: Gói Thợ Xác Thực (`Verified Provider Subscription`)
| Quyền lợi | Gói Miễn phí (`free` — 0đ) | Gói Thợ Xác Thực (`verified_basic` — **199.000đ/tháng**) | Gói Tổ Thợ Chuyên Nghiệp (`verified_pro` — **499.000đ/tháng**) |
| :--- | :---: | :---: | :---: |
| Hiển thị trong bán kính 3km | Có (sau nhóm xác thực) | Ưu tiên Top 5 trong 3km | Ưu tiên Top 2 + nổi bật bán kính 5km |
| Huy hiệu "Đã Xác Thực Địa Bàn" | Không | Có (Tích xanh Trạm Dân Sinh) | Có + Nhãn "Phản hồi nhanh <15 phút" |
| Che SĐT chống cào + Bảo vệ đánh giá thật | Có | Có | Có + Thống kê lượt gọi theo tuần |
| Số nhóm dịch vụ đăng ký | 1 nhóm | Tối đa 2 nhóm | Tối đa 4 nhóm (VD: Cứu hộ + Điện nước + Khóa) |
| Trực đêm 24/7 (Badge SOS Đêm) | Không | Có | Có + Ghim trên thẻ SOS khi ngập mức 3 |
| Trang hồ sơ SEO riêng theo Phường | Cơ bản | Chuẩn JSON-LD LocalBusiness | Chuẩn JSON-LD + Gắn nút Zalo OA trực tiếp |

### 1.2. Gói 2: Quảng cáo Siêu Định Vị Bán Kính 2km (`Hyperlocal Geo-Ads`)
- **Định vị sản phẩm:** Chỉ hiển thị cho người dùng có tọa độ GPS nằm trong bán kính **2km** quanh điểm bán hoặc đang xem trang Sổ Tay Phường đó.
- **Ngành hàng mục tiêu:** Nhà thuốc trực đêm, Tiệm rửa xe/thay nhớt sau triều cường, Cửa hàng điện nước/vật liệu chống dột, Quán ăn/cửa hàng tiện lợi 24h, Gara ô tô cứu hộ ngập thủy kích.
- **Đơn giá dự kiến:**
  - Gói Tuần Triều Cường (7 ngày bám sát điểm nóng ngập): **299.000đ/tuần**.
  - Gói Tháng Phường Trọng Điểm (Ninh Kiều, Bình Thủy, Cái Răng): **790.000đ/tháng** (tối đa 2 suất/phường để không làm rác trải nghiệm).

### 1.3. Gói 3: Mô hình Trạm trưởng Địa bàn & Chia sẻ Doanh thu (Revenue Share 33 Tỉnh/Thành)
Để nhân rộng từ TP. Cần Thơ ra **33 tỉnh/thành còn lại** với chi phí đội ngũ cố định = 0:
- **Vai trò Trạm trưởng Địa bàn:** Mỗi cụm 3–5 phường/xã tuyển 1 Trạm trưởng (ưu tiên chủ nhóm cộng đồng địa phương, shipper trưởng, nhân viên kỹ thuật địa bàn).
- **Nhiệm vụ:**
  1. Đi thực địa xác minh 1 lần (ảnh biển hiệu, CCCD/giấy phép, xác nhận khung giá niêm yết) cho các tổ thợ đăng ký.
  2. Cập nhật lịch cắt điện/nước/ngập đột xuất tại địa bàn khi chưa có API nguồn chính thức.
  3. Chăm sóc tái tục cho các tổ thợ đang sử dụng gói trả phí.
- **Cơ chế Revenue Share minh bạch:**
  - **40% doanh thu tháng đầu** khi chốt mới 1 Gói Thợ Xác Thực hoặc Quảng cáo 2km.
  - **25% doanh thu tái tục trọn đời (Recurring Commission)** hàng tháng miễn là tỷ lệ khiếu nại chặt chém của thợ dưới 2%.
  - **Thưởng KPI Mở địa bàn:** Đạt 20 thợ xác thực hoạt động tại địa bàn -> mở khóa danh hiệu **Trạm trưởng Cấp Tỉnh** hưởng thêm 5% doanh thu đội nhóm.

---

## 2. Hệ thống Chấm điểm Lead Tự động (Automated Lead Scoring)

Khi thợ hoặc ứng viên Trạm trưởng điền form đăng ký (qua Web hoặc Chat Widget -> `POST /api/v1/partners/leads`), Backend tự động chấm điểm thang **0 – 100** và phân loại:

### 2.1. Công thức chấm điểm Lead Thợ Đối tác
| Tiêu chí | Điểm cộng | Ý nghĩa nghiệp vụ |
| :--- | :---: | :--- |
| Nhóm dịch vụ nhu cầu khẩn cấp cao (`flood_rescue`, `plumbing_electrical`, `locksmith`, `drain_septic`) | +25 | Tỷ lệ chuyển đổi cuộc gọi cực cao vào mùa mưa/đêm |
| Thuộc khu vực ưu tiên Giai đoạn 1 (TP. Cần Thơ: Ninh Kiều, Bình Thủy, Cái Răng) | +20 | Đang có sẵn traffic triều cường, chốt nóng được ngay |
| Có cửa hàng / xưởng vật lý xác minh được địa chỉ (`has_physical_shop = true`) | +20 | Độ uy tín cao, giảm rủi ro lừa đảo |
| Kinh nghiệm nghề >= 3 năm (`years_experience >= 3`) | +15 | Tay nghề ổn định, dễ giữ đánh giá 4.5+ sao |
| Cam kết thời gian có mặt <= 20 phút (`response_speed_mins <= 20`) | +15 | Đáp ứng đúng chuẩn SOS 3km |
| Có ghi chú rõ khung giá dịch vụ minh bạch | +5 | Sẵn sàng niêm yết giá ngay |

### 2.2. Phân tầng xử lý (SLA)
- **HOT Lead (`>= 75 điểm`):** Tự động gắn cờ ưu tiên cao trong `tramds_partner_leads`, gửi thông báo cho Trạm trưởng địa bàn gọi xác minh trong **2 giờ** và tặng 14 ngày dùng thử Gói Thợ Xác Thực.
- **WARM Lead (`45 – 74 điểm`):** Trợ lý Chat tự động hướng dẫn gửi bổ sung ảnh tiệm & bảng giá qua Zalo OA, Trạm trưởng duyệt trong **24 giờ**.
- **COLD Lead (`< 45 điểm`):** Đưa vào hàng chờ mở địa bàn (Waitlist theo tỉnh/phường); tự động kích hoạt tin nhắn mời khi khu vực đó đạt ngưỡng traffic SEO.

---

## 3. Bộ Kịch bản Hội thoại Tự động 24/7 (Zalo / Web Chat Widget) & Cấu trúc RAG Knowledge Base

### 3.1. Luồng hội thoại A — Hỗ trợ Cư dân tìm thợ khẩn cấp (<= 3 bước)
1. **Nhận diện ý định (Intent Detection):**
   - Từ khóa: `"ngập"`, `"chết máy"`, `"bể bánh"`, `"mất điện"`, `"hư khóa"`, `"nghẹt cống"`, `"đổi gas"`, `"nhà thuốc"`, `"cứu hộ"`.
2. **Phản hồi tức thời (< 1 giây):**
   - *Bot:* "Chào anh/chị! Em thấy anh/chị đang cần **Cứu hộ xe ngập / bể bánh** khẩn cấp. Anh/chị bấm **Lấy vị trí hiện tại** hoặc gõ tên đường/phường (VD: *Mậu Thân, Ninh Kiều*) để em tìm ngay 3 thợ gần nhất dưới 3km có giá niêm yết nhé!"
3. **Trả kết quả có hành động trực tiếp:**
   - Gọi `get_nearby_providers` trả về Top 3 thợ kèm khoảng cách, khung giá (`50.000đ – 150.000đ`), số sao và nút bấm thẳng **"Xem số & Gọi ngay"**.
   - Nếu đang ở điểm ngập Mức 3: tự động đính kèm cảnh báo an toàn *"Tuyệt đối không cố đề máy xe ngập quá pô để tránh thủy kích, hãy dắt lên chỗ cao trước khi gọi thợ"*.

### 3.2. Luồng hội thoại B — Tư vấn & Đăng ký Đối tác Thợ 24/7
1. **Trigger:** `"đăng ký thợ"`, `"làm đối tác"`, `"quảng cáo"`, `"trạm trưởng"`.
2. **Thu thập 4 thông tin ngắn gọn:**
   - Bước 1: Tên tiệm/thợ & số điện thoại Zalo.
   - Bước 2: Khu vực hoạt động (Tỉnh/Phường) & nhóm nghề chính trong 8 nhóm.
   - Bước 3: Có tiệm cố định không? Thời gian đến nơi trung bình (phút)?
   - Bước 4: Gửi trực tiếp lên `POST /api/v1/partners/leads`, trả về mã hồ sơ + điểm ưu tiên + báo lịch xác minh.

### 3.3. Cấu trúc Knowledge Base (RAG-Ready JSON Schema)
Được triển khai sẵn trong `apps/web/src/lib/chat-knowledge.ts` để Chat Widget hoạt động 0 đồng bằng tìm kiếm từ khóa + trọng số ngữ nghĩa ở MVP và nâng cấp thẳng lên Vector Search (`pgvector`) ở Giai đoạn 2:
```json
{
  "doc_id": "kb-flood-safety-cantho-01",
  "category": "emergency_sop | service_pricing | ward_merger | partner_onboarding",
  "province_scope": "can-tho | national",
  "keywords": ["chết máy", "ngập nước", "thủy kích", "triều cường", "cần thơ"],
  "answer_template": "Hướng dẫn xử lý an toàn & gợi ý hành động",
  "action_cta": { "type": "filter_providers", "serviceCategory": "flood_rescue" }
}
```
