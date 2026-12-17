# 03. MICRO-PRO ECONOMICS & GROWTH PLAYBOOK (V3.0)
**Agent 3 — Business Growth & Micro-Pro Economics**

---

## 1. Mô Hình Micro-Pro (Cộng Tác Viên Tay Nghề Quanh Nhà)
- **Định nghĩa:** Cá nhân có tay nghề thật (thợ sửa xe, điện lạnh, khóa, sửa vặt, giao vật tư) đăng ký trong 2 phút, tải thông tin để **Admin Địa bàn xác thực CCCD (`cccd_verified_at`)**.
- **Vận hành linh hoạt:** Không cần thuê mặt bằng; rảnh khung giờ nào chỉ cần bật nút **Trực chiến (`is_on_duty`)** trên `/partner` để cập nhật GPS hiện tại và nhận sóng kèo trong bán kính `2–5km` quanh nhà.

## 2. Kiến Trúc Doanh Thu Bền Vững
1. **Người dân miễn phí 100% trọn đời:** Không thu phí phát sóng, không thu phí xem Khiên Giá hay chốt kèo — tối đa hóa mật độ nhu cầu thực.
2. **Gói Đối tác (Trạm Cố Định & Micro-Pro):**
   - *Trải nghiệm khởi đầu:* Miễn phí 10 kèo đầu tiên để thợ thấy rõ dòng khách thật.
   - *Gói Trực Chiến Ưu Tiên:* `199.000đ – 399.000đ/tháng` hoặc nạp ví tín dụng nhận kèo chất lượng (chỉ trừ khi người dân bấm Chốt kèo).
3. **Chia sẻ doanh thu Admin Địa bàn (34 tỉnh/thành):**
   - Admin Địa bàn (`local_admin`) quản lý xác thực CCCD, cập nhật Khiên Giá địa phương và xử lý tranh chấp theo `assigned_province_codes`, hưởng `25%–35%` doanh thu gói Trực chiến phát sinh tại địa bàn phụ trách.

## 3. Vòng Lặp Nuôi Uy Tín Tự Động (1-Tap Post-Job Loop)
- Ngay khi người dân bấm `Reveal Details`, thẻ đánh giá 1 chạm xuất hiện sẵn: chọn số sao (`1–5`), xác nhận **Đúng giá đã báo (`is_price_honest`)** và tag nhanh (*Đến nhanh*, *Giá chuẩn Khiên Giá*, *Nhiệt tình*).
- Đánh giá 5 sao tự động lưu **Trí nhớ Ngữ cảnh** vào thiết bị người dân để lần sau nói *"Gọi lại anh thợ hôm trước"* là kết nối thẳng trong 5 giây.
