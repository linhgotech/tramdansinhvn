# 02. REVERSE VOICE-DISPATCH PRODUCT & STATE SPECIFICATION (V3.0)
**Agent 2 — Business Analyst**

---

## 1. Máy Trạng Thái Phiên Phát Sóng (`tramds_dispatches`) & Báo Giá (`tramds_dispatch_bids`)

```mermaid
stateDiagram-v2
    [*] --> draft: Người dân bấm Micro / Chọn nhanh
    draft --> broadcasting_wave_1: Gemini Flash + Khiên Giá OK (0-15s, 2km, Top 5)
    broadcasting_wave_1 --> matched: Người dân bấm Chốt (FOR UPDATE lock)
    broadcasting_wave_1 --> broadcasting_wave_2: Sau 15s & chưa đủ 2 báo giá (nới 5km)
    broadcasting_wave_2 --> matched: Người dân bấm Chốt
    broadcasting_wave_2 --> fallback: Sau 30s không có báo giá -> Gợi ý 3 Trạm + Ghi Demand Gap
    matched --> in_progress: Mở Reveal Details & kết nối thợ
    in_progress --> completed: Người dân gửi Đánh giá 1 chạm
    broadcasting_wave_1 --> cancelled: Người dân hủy phiên
    broadcasting_wave_2 --> cancelled: Người dân hủy phiên
    broadcasting_wave_2 --> expired: Cron đóng phiên quá hạn
```

- **Trạng thái `tramds_dispatch_bids`:** `pending` → `accepted` (duy nhất 1 báo giá thắng khóa `FOR UPDATE`) | `rejected` (các báo giá còn lại tự động bị từ chối khi kèo đã chốt) | `expired` (hết hạn 30s/14 ngày).

---

## 2. User Stories Chuẩn Given–When–Then (4 Vai Trò)

1. **Cư dân (kể cả người lớn tuổi) — Phát sóng 5 giây & Chốt trong 30 giây:**
   - **Given** cư dân đang ở TP. Cần Thơ (có GPS hoặc chọn khu vực), **When** giữ nút Micro nói *"Xe tay ga bể bánh gần cầu Đầu Sấu"* (hoặc bấm chip nhanh), **Then** hệ thống lọc khoảng lặng VAD, phân tích Gemini Flash, hiển thị **Thẻ Tín Hiệu + Khiên Giá** (`50.000đ – 120.000đ`), phát sóng Đợt 1 (`2km`) và hiển thị tối đa 3 thẻ báo giá theo thời gian thực với đồng hồ đếm ngược 30 giây.
2. **Trí nhớ Ngữ cảnh ("Gọi lại anh thợ hôm trước"):**
   - **Given** thiết bị đã từng đánh giá 5 sao một thợ trong nhóm dịch vụ tương ứng, **When** cư dân nói *"Gọi lại anh thợ hôm trước"* hoặc chọn nhanh thợ quen, **Then** API gắn `preferred_provider_id` và ưu tiên đẩy sóng thẳng cho thợ đó trước tiên ở Đợt 1.
3. **Trạm cố định & Micro-Pro — Báo giá 1 chạm:**
   - **Given** đối tác đã bật công tắc `is_on_duty = true` trong `/partner`, **When** có phiên phát sóng mới lọt vùng phục vụ, **Then** thẻ kèo xuất hiện tức thì kèm khoảng cách & Khiên Giá; đối tác chọn nhanh mức giá gợi ý + thời gian tới (`5 / 10 / 15 / 20 phút`) chỉ bằng 2 cú chạm mà không cần gõ bàn phím.
4. **Chốt kèo nguyên tử & `Reveal Details`:**
   - **Given** có ít nhất 1 báo giá `pending`, **When** cư dân bấm **Chốt Trạm Này**, **Then** RPC `tramds_accept_bid` khóa hàng `FOR UPDATE`, chốt duy nhất 1 thợ, chuyển các báo giá khác sang `rejected` và bật nút **Reveal Details** giải mã SĐT + mở chỉ đường MapLibre.
5. **Khiên Giá & Hộp thư Tranh chấp (`Dispute Inbox`):**
   - **Given** cư dân đánh giá sau hoàn thành chọn **"Thu sai giá đã báo"** (`is_price_honest = false`), **When** gửi đánh giá, **Then** hệ thống tự động trừ điểm `trust_score`, tính lại chỉ số qua `tramds_recalculate_provider_metrics` và mở hồ sơ `price_dispute` ngay trong `tramds_security_disputes` để Admin xử lý.
6. **Admin Địa bàn & Root Admin:**
   - **Given** Admin đăng nhập Bento Control Center `/admin`, **When** xem bảng KPI (`+WoW`), **Then** có thể giám sát sóng trực tiếp, duyệt Trạm/Micro-Pro (xác thực CCCD + gắn tọa độ MapLibre), cập nhật khung `tramds_price_shields`, xử lý `Dispute Inbox` và xem điểm nóng `tramds_demand_gaps`.
