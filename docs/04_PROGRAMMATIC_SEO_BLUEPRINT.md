# 04. PROGRAMMATIC SEO BLUEPRINT (34 TỈNH & 3.321 XÃ/PHƯỜNG — v2.0)
**Vai trò:** Agent 4 — Agentic SEO & Organic Growth Architect  
**Tên miền hiện tại:** `https://tramdansinh.mapz.vn` *(cấu hình động qua `NEXT_PUBLIC_SITE_URL`, sẵn sàng chuyển sang `https://tramdansinh.vn`)*

---

## 1. Cấu trúc URL Programmatic SEO Tối giản & Chuẩn Ngữ nghĩa

| Mẫu URL | Số lượng trang mục tiêu | Mục đích & Từ khóa mục tiêu | Chiến lược Render (Vercel Edge) |
| :--- | :---: | :--- | :--- |
| `/` | 1 | Trợ lý giọng nói dân sinh, tìm thợ/cứu hộ 3km Cần Thơ | Dynamic App Shell + Client Voice PWA |
| `/dia-phuong` | 1 | Tra cứu 34 tỉnh/thành & quy đổi địa chỉ cũ–mới 3.321 xã/phường | ISR `revalidate = 3600` |
| `/dia-phuong/[province-slug]/[ward-slug]` | **3.321 trang** | `"phường Tân An Cần Thơ sáp nhập từ phường nào"`, `"dịch vụ thiết yếu gần phường Ninh Kiều"`, `"cứu hộ 24/7 Bình Thủy"` | On-Demand ISR (`revalidate = 900`) + Pre-build Cần Thơ |
| `/dich-vu/[category-slug]/[province-slug]/[ward-slug]` | **19.926 trang** (6 nhóm × 3.321 xã/phường) | `"cứu hộ sửa xe phường Ninh Kiều Cần Thơ"`, `"nhà thuốc trực đêm phường Tân An"`, `"thợ khóa thông cống Cái Răng"` | On-Demand ISR (`revalidate = 1800`) |

### 6 Slug Nhóm Dịch vụ Chuẩn SEO
1. `cuu-ho-sua-xe` (`vehicle_rescue` — Cứu hộ & Sửa xe)
2. `dien-nuoc-dien-lanh` (`electrical_ac` — Điện nước & Điện lạnh)
3. `tho-khoa-thong-cong` (`lock_drain` — Thợ khóa & Thông cống)
4. `nha-thuoc-truc-dem` (`night_pharmacy` — Nhà thuốc trực đêm & Y tế)
5. `giao-gas-nuoc-thiet-yeu` (`gas_water_essentials` — Giao gas, nước & Thiết yếu)
6. `an-uong-dich-vu-mo-khuya` (`late_night_food_services` — Ăn uống & Dịch vụ mở khuya)

---

## 2. Chính sách `robots.txt` & Sitemap Phân mảnh Tự động

- **`/robots.txt` (`apps/web/src/app/robots.ts`):**
  - `Allow`: `/`, `/dia-phuong/`, `/dich-vu/`
  - **CHẶN TUYỆT ĐỐI (`Disallow`):** `/admin`, `/admin/`, `/partner`, `/partner/`, `/api/`, `/_next/`
  - Khai báo `Sitemap: ${NEXT_PUBLIC_SITE_URL}/sitemap.xml`
- **`/sitemap.xml` (`apps/web/src/app/sitemap.ts`):**
  - Tự động sinh URL cho trang chủ, `/dia-phuong`, toàn bộ phường TP. Cần Thơ, toàn bộ tổ hợp 6 danh mục × phường Cần Thơ và 33 tỉnh mở rộng; dễ dàng mở sang `generateSitemaps()` nhiều shard (< 5.000 URL/file) khi nạp đủ 3.321 xã/phường.

---

## 3. Metadata Động, Canonical & 4 Schema JSON-LD Bắt buộc

Mọi trang `/dia-phuong/...` và `/dich-vu/...` triển khai `generateMetadata()` + JSON-LD an toàn (escape `<` thành `\u003c` chống XSS) với 4 Schema chuẩn Schema.org:
1. **`BreadcrumbList`:** Đường dẫn phân cấp `Trang chủ → Địa phương / Dịch vụ → Tỉnh → Phường`.
2. **`Service`:** Mô tả dịch vụ dân sinh tại `{WardName}, {ProvinceName}` kèm `areaServed` và `serviceType`.
3. **`LocalBusiness` (trong `ItemList`):** Hiển thị các Trạm Neo Tầng 1 & Tầng 2 kèm `priceRange`, `geo`, `aggregateRating` (khi có đánh giá thật). **TUYỆT ĐỐI KHÔNG xuất `telephone` dạng văn bản thô trong JSON-LD** để tuân thủ chống cào SĐT & Nghị định 13/2023/NĐ-CP.
4. **`FAQPage`:** Trả lời trực tiếp 3–4 câu hỏi tìm kiếm thực tế tại địa phương (quy đổi tên phường cũ–mới từ `legacy_names`, khung giá minh bạch, cách gọi trạm trực chiến ban đêm).
