# 04. PROGRAMMATIC SEO & ORGANIC GROWTH BLUEPRINT
**Vai trò:** Agent 4 — Agentic SEO & Organic Growth Architect  
**Mục tiêu:** Phủ sóng tự nhiên **34 tỉnh/thành** & **3.321 đơn vị hành chính cấp xã/phường** với độ trễ Edge < 150ms trên Vercel ISR mà không cần tốn chi phí quảng cáo.

---

## 1. Cấu trúc URL Programmatic SEO (Chuẩn Semantic & Không trùng lặp)

| Mẫu URL | Quy mô trang đích | Ý định tìm kiếm (Search Intent) | Chiến lược Render (Next.js App Router) |
| :--- | :---: | :--- | :--- |
| `/` | 1 trang | Bản đồ ngập Cần Thơ, radar dân sinh trực tiếp | Dynamic Shell + Client MapLibre + Edge Data |
| `/dia-phuong` | 1 trang | Tra cứu 34 tỉnh/thành & quy đổi địa chỉ xã/phường mới | ISR `revalidate = 3600` |
| `/dia-phuong/[province-slug]/[ward-slug]` | **3.321 trang** | `"lịch cắt điện phường Tân An Cần Thơ"`, `"ngập nước Ninh Kiều hôm nay"`, `"phường An Cư sáp nhập thành phường nào"`, `"đỉnh triều cường Cần Thơ"` | **On-Demand ISR (`revalidate = 900`)** + Pre-build Top Phường Cần Thơ |
| `/tho-uy-tin/[service-slug]/[province-slug]/[ward-slug]` | **26.568 trang** (8 ngành × 3.321 xã/phường) | `"cứu hộ xe ngập phường Ninh Kiều"`, `"thợ điện nước uy tín Cái Răng"`, `"thợ khóa 24/7 Bình Thủy"` | **On-Demand ISR (`revalidate = 1800`)**, tự thêm `noindex` chỉ khi dữ liệu quá mỏng nếu chưa có thợ & giữ `index` cho trang địa phương có nội dung tiện ích chuẩn |

### Quy tắc Slug hóa Tiếng Việt chuẩn SEO
- Bỏ dấu tiếng Việt, chuyển thường, thay khoảng trắng bằng `-`, giữ rõ loại hình hành chính để tránh trùng lặp tên giữa Phường và Xã:
  - Tỉnh/Thành: `can-tho`, `ho-chi-minh`, `ha-noi`, `an-giang`, `vinh-long`...
  - Phường/Xã: `phuong-ninh-kieu`, `phuong-tan-an`, `phuong-cai-khe`, `phuong-binh-thuy`, `phuong-cai-rang`, `phuong-hung-phu`...
  - 8 Nhóm dịch vụ (`service-slug`):
    1. `cuu-ho-xe-ngap` (`flood_rescue`)
    2. `tho-dien-nuoc` (`plumbing_electrical`)
    3. `sua-dien-lanh` (`ac_repair`)
    4. `tho-khoa-24h` (`locksmith`)
    5. `thong-cong-hut-ham-cau` (`drain_septic`)
    6. `giao-gas-nuoc-uong` (`gas_water_delivery`)
    7. `sua-nha-chong-dot` (`home_waterproofing`)
    8. `nha-thuoc-truc-dem` (`night_pharmacy`)

---

## 2. Đặc tả Metadata động, Canonical & OpenGraph

Mỗi trang động triển khai `generateMetadata()` trong Next.js App Router:

### 2.1. Trang Sổ Tay Phường (`/dia-phuong/[province]/[ward]`)
- **Title (<= 60 ký tự):**  
  `{WardName}, {ProvinceName}: Điểm Ngập, Lịch Điện Nước & Địa Chỉ Mới | Trạm Dân Sinh`
- **Description (145–155 ký tự):**  
  `Cập nhật trực tiếp điểm ngập triều cường, lịch cắt điện/nước, tra cứu sáp nhập ({LegacyNames}) và thợ cứu hộ 3km tại {WardName}, {ProvinceName}.`
- **Canonical URL:**  
  `https://tramdansinh.vn/dia-phuong/{provinceSlug}/{wardSlug}`
- **OpenGraph (`og:type = website`):**  
  `og:title`, `og:description`, `og:url`, `og:site_name = "Trạm Dân Sinh"`, `og:locale = "vi_VN"`.

### 2.2. Trang Danh Bạ Thợ (`/tho-uy-tin/[service]/[province]/[ward]`)
- **Title:**  
  `Top {ServiceLabel} Uy Tín tại {WardName}, {ProvinceName} (Giá Minh Bạch) | Trạm Dân Sinh`
- **Description:**  
  `Tìm {ServiceLabel} gần {WardName}, {ProvinceName} trong bán kính 3km. Công khai khung giá niêm yết, khoảng cách thực GPS và đánh giá xác thực sau cuộc gọi.`
- **Canonical URL:**  
  `https://tramdansinh.vn/tho-uy-tin/{serviceSlug}/{provinceSlug}/{wardSlug}`

---

## 3. Đặc tả 4 Schema JSON-LD Bắt buộc (Rich Results Ready)

Mọi trang Programmatic SEO tự động nhúng mảng `@graph` hoặc các thẻ `<script type="application/ld+json">` chuẩn Schema.org (được serialize an toàn, chống XSS bằng replace `<` thành `\u003c`):

1. **`BreadcrumbList`:**  
   `Trang chủ` -> `Địa phương` -> `{ProvinceName}` -> `{WardName}` (hoặc `Thợ uy tín` -> `{ServiceLabel}` -> `{WardName}`).
2. **`SpecialAnnouncement` (cho cảnh báo triều cường / lịch cắt điện nước / điểm ngập đang hoạt động):**  
   Khai báo `category: "https://www.wikidata.org/wiki/Q8068"` (Flood) hoặc cảnh báo tiện ích, `datePosted`, `expires`, `spatialCoverage` (`AdministrativeArea` = `{WardName}, {ProvinceName}`).
3. **`LocalBusiness` (hoặc `ItemList` chứa các `HomeAndConstructionBusiness` / `AutoRepair` / `Pharmacy`):**  
   Hiển thị tên tổ thợ, `priceRange` (`50.000₫ - 150.000₫`), `geo` (`latitude`, `longitude`), `areaServed`, `aggregateRating` (khi có đánh giá thật). **Tuyệt đối không xuất trường `telephone` dạng plain text trong JSON-LD** để tuân thủ bảo mật chống scrape (chỉ gắn URL trang gọi bảo mật).
4. **`FAQPage`:**  
   Sinh tự động 4 câu hỏi tìm kiếm thực tế theo phường:
   - *"{WardName} được sáp nhập từ những phường/xã cũ nào?"* (trả lời từ cột `legacy_names` và `merger_note`).
   - *"Hôm nay {WardName}, {ProvinceName} có ngập triều cường không?"*
   - *"Lịch cắt điện, cắt nước tại {WardName} xem ở đâu chính xác?"*
   - *"Giá gọi thợ sửa chữa/cứu hộ 3km tại {WardName} khoảng bao nhiêu?"*

---

## 4. Kiến trúc `robots.txt` & Sitemap Phân mảnh Tự động (Sharded Sitemaps)

- **`/robots.txt` (`apps/web/src/app/robots.ts`):**
  - Cho phép crawl `/`, `/dia-phuong/*`, `/tho-uy-tin/*`.
  - Chặn `Disallow: /api/`, `/_next/data/` và các query parameter lọc trùng lặp để tiết kiệm Crawl Budget của Googlebot.
  - Khai báo `Sitemap: https://tramdansinh.vn/sitemap.xml`.
- **Chiến lược Sitemap Phân mảnh (`generateSitemaps` trong `apps/web/src/app/sitemap.ts`):**
  - Tổng lượng URL tiềm năng lên tới ~30.000 trang (3.321 phường + 26.568 trang ngành × phường).
  - Chia tự động thành từng shard theo từng cụm tỉnh hoặc nhóm 5.000 URL/shard (`sitemap/0.xml` = Trang cốt lõi & Sổ tay 3.321 phường; `sitemap/1.xml`..`sitemap/N.xml` = Danh bạ 8 ngành theo tỉnh đã kích hoạt).
  - Tự động đọc danh sách `tramds_provinces` & `tramds_wards` từ Supabase (với fallback dữ liệu tĩnh TP. Cần Thơ & 34 tỉnh khi build offline) để bảo đảm build Vercel không bao giờ lỗi.

---

## 5. Chiến lược Chống Nội dung Mỏng (Anti-Thin Content & Internal Linking)
- Mỗi trang `/dia-phuong/[province]/[ward]` luôn có ít nhất **5 khối dữ liệu hữu ích khác biệt theo địa bàn**:
  1. Bảng quy đổi đơn vị hành chính cũ – mới (`legacy_names`, `merger_note`).
  2. Radar sự cố trực tiếp trong bán kính 5km quanh tâm phường.
  3. Lịch đỉnh triều cường, cắt điện, cắt nước sắp tới (`tramds_utility_schedules`).
  4. Top thợ uy tín 3km gần tâm phường + khung giá tham khảo theo 8 nhóm dịch vụ.
  5. Cụm liên kết nội bộ tới **các phường lân cận trong cùng tỉnh** và **8 trang dịch vụ `/tho-uy-tin/[service]/[province]/[ward]`** tạo mạng nhện liên kết chặt chẽ.
