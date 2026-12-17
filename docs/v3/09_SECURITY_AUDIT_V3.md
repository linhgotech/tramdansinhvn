# 09. ZERO-TRUST SECURITY, CONCURRENCY & RAM AUDIT (V3.0)
**Agent 9 — QA/QC, Security & Concurrency Specialist**

---

## 1. Bảng Kiểm Toán 9 Bảng `tramds_*` & RLS Zero-Trust

| # | Tên Bảng (`tramds_` Prefix) | RLS Enabled | Quyền Công Khai (`anon`) | Bảo Vệ Dữ Liệu Nhạy Cảm |
| :-: | :--- | :-: | :--- | :--- |
| 1 | `tramds_profiles` | ✅ | Không có | Chỉ chính chủ hoặc `root_admin` đọc. |
| 2 | `tramds_locations` | ✅ | `SELECT` công khai | Dữ liệu địa giới hành chính công khai. |
| 3 | `tramds_providers` | ✅ | `SELECT` cột công khai | **REVOKE `phone_encrypted` & `telegram_chat_id`** khỏi `anon` & `authenticated`. Chỉ giải mã qua API sau khi chốt kèo. |
| 4 | `tramds_price_shields` | ✅ | `SELECT` công khai | Chỉ `local_admin` / `root_admin` được sửa khung giá. |
| 5 | `tramds_dispatches` | ✅ | Chặn đọc toàn bảng | Chỉ tạo/xem phiên hợp lệ qua API hoặc Realtime scoped theo `dispatch_id`. |
| 6 | `tramds_dispatch_bids` | ✅ | `SELECT` theo phiên | Ràng buộc `UNIQUE(dispatch_id, provider_id)`; chỉ ghi qua API xác thực đối tác. |
| 7 | `tramds_reviews` | ✅ | `SELECT` đánh giá | Ràng buộc `UNIQUE(dispatch_id)`; bắt buộc khớp `citizen_device_hash` của phiên đã chốt. |
| 8 | `tramds_demand_gaps` | ✅ | **Chặn tuyệt đối** | Chỉ `local_admin` / `root_admin` đọc & xử lý. |
| 9 | `tramds_security_disputes` | ✅ | **Chặn tuyệt đối** | Chỉ `local_admin` / `root_admin` đọc & xử lý. |

---

## 2. Kiểm Toán Chống Bot, Anti-Race & Render RAM Free
1. **Chống Bot 2 Lớp:** Client-side Web Audio API VAD chặn file im lặng/rỗng trước khi gọi API + Cloudflare Turnstile (Invisible) + `@fastify/rate-limit` theo IP & `device_hash`. Mọi vụ chặn bot đều ghi vào `tramds_security_disputes(type='bot_block')`.
2. **Bảo vệ SĐT (`Reveal Details`):** SĐT lưu dạng `v1:<iv>:<authTag>:<cipherHex>` bằng **AES-256-GCM**; chỉ giải mã và trả về đúng 1 lần sau khi `tramds_accept_bid` chốt kèo thành công.
3. **Chống Race Condition:** `tramds_accept_bid` dùng `FOR UPDATE` row-level lock; kiểm chứng bằng kịch bản `tests/load/atomic-lock-concurrency.js` (100 request đồng thời → chỉ đúng 1 request trả `200`, 99 request còn lại trả `409 Conflict`).
4. **Render Free RAM < 150MB:** `apps/api/package.json` chỉ chứa Fastify + `@supabase/supabase-js` + `zod` + `dotenv`; tuyệt đối **0** Puppeteer / Playwright / Selenium / Sharp.
5. **Zero Secret Leak:** Không bao giờ xuất hiện `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `PHONE_ENCRYPTION_KEY`, `CRON_SECRET` trong `apps/web/src`.
