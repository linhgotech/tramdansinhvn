# 04. LEAN SEO & HIGH-CONVERSION LANDING BLUEPRINT (V3.0)
**Agent 4 — Lean SEO & Organic Growth Architect**

---

## 1. Chiến Lược SEO Tinh Gọn (Zero Thin-Content Bloat)
Thay vì sinh hàng nghìn trang phường/xã rỗng gây nặng build và loãng ngân sách crawl, V3.0 tập trung duy nhất vào cấu trúc trang đích chuyển đổi tốc độ cao:
- **URL chuẩn hóa:** `/goi-tho/[category]/[province]`
  - Ví dụ: `/goi-tho/cuu-ho-sua-xe/can-tho`, `/goi-tho/dien-nuoc-dien-lanh/can-tho`, `/goi-tho/tho-khoa-thong-cong/can-tho`.
- **Trải nghiệm chuyển đổi tức thì:** Ngay đầu trang đích hiển thị **Khung Khiên Giá minh bạch** của địa phương + nút mở **Phát Sóng Giọng Nói 30s** dẫn trực tiếp vào màn hình Citizen Radar với danh mục & tỉnh đã chọn sẵn.

## 2. Metadata, ISR & JSON-LD Schema
- **ISR Caching:** `revalidate = 1800` (30 phút) kết hợp `Cache-Control: public, s-maxage=1800, stale-while-revalidate=7200` trên Vercel Edge.
- **Structured Data (`application/ld+json`):** Nhúng đồng bộ `Service`, `LocalBusiness` (tuyệt đối **không** xuất trường `"telephone"` nhằm bảo vệ Zero-Trust chống cào SĐT) và `BreadcrumbList`.
- **`robots.txt` nghiêm ngặt:**
  - `Allow: /`, `Allow: /goi-tho/`
  - `Disallow: /partner`, `Disallow: /admin`, `Disallow: /api/`, `Disallow: /dispatch/`
