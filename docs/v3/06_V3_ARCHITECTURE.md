# 06. REVERSE VOICE-DISPATCH SYSTEM ARCHITECTURE (V3.0)
**Agent 6 — Chief Software Architect / Tech Lead**

---

## 1. Sơ Đồ Kiến Trúc Luồng Reverse Voice-Dispatch

```mermaid
flowchart LR
    U[Người dân PWA\nVAD + Turnstile + GPS] -->|Opus <45KB / Text| API[Render Free\nFastify API /api/v3]
    API -->|1-Shot Audio JSON| GEM[Gemini 2.5 Flash\nStructured Output]
    API -->|Supavisor :6543\nPostGIS GIST| DB[(Supabase PostgreSQL\n9 bảng tramds_* + RLS)]
    DB -->|Wave 1: 2km Top 5\nWave 2: 5km| RT[Supabase Realtime\nPostgres Changes]
    RT -->|Sóng kèo tức thì| P[Partner / Micro-Pro Hub\nBáo giá 1 chạm]
    P -->|POST /bids| API
    RT -->|Live Bids <= 30s| U
    U -->|POST /accept\nFOR UPDATE Lock| API
    API -->|Decrypt AES-256-GCM\nReveal Details| U
    DB -->|KPI +WoW / Dispute Inbox| ADM[Admin Fintech Bento\nControl Center]
```

---

## 2. Thiết Kế 9 Bảng Chuẩn Tiền Tố `tramds_` (100% RLS + PostGIS)

1. `tramds_profiles`: Vai trò RBAC (`citizen | provider | local_admin | root_admin`), `assigned_province_codes`.
2. `tramds_locations`: 34 tỉnh/thành & phường trọng điểm kèm `GEOGRAPHY(POINT, 4326)` + `GIST`.
3. `tramds_providers`: Trạm cố định (`fixed_anchor`) & CTV quanh nhà (`micro_pro`), `location GEOGRAPHY(POINT, 4326)`, `is_on_duty`, `cccd_verified_at`, `trust_score`, `acceptance_rate`, `median_eta_min`, `phone_encrypted`.
4. `tramds_price_shields`: Khung Khiên Giá chuẩn theo tỉnh & 6 nhóm dịch vụ.
5. `tramds_dispatches`: Phiên phát sóng (tọa độ, ý định sạch, Khiên Giá, đợt `1|2|3`, trạng thái, `preferred_provider_id`, `matched_provider_id`, `matched_bid_id`, TTL `expires_at`).
6. `tramds_dispatch_bids`: Báo giá 1 chạm của thợ (`UNIQUE(dispatch_id, provider_id)`, `is_within_shield`).
7. `tramds_reviews`: Đánh giá hậu hoàn thành (`UNIQUE(dispatch_id)`, cờ `is_price_honest`).
8. `tramds_demand_gaps`: Điểm nóng nhu cầu trống tự động ghi nhận khi phiên rơi vào `fallback`.
9. `tramds_security_disputes`: Nhật ký chặn bot (`bot_block`), khiếu nại sai giá (`price_dispute`) & báo cáo spam (`spam_report`).

---

## 3. Công Thức Xếp Hạng Sóng & Khóa Nguyên Tử

- **DispatchScore (Wave 1: 2000m, Wave 2: 5000m):**
  $$\text{DispatchScore} = 0.40 \times \text{DistanceScore} + 0.30 \times \frac{\text{trust\_score}}{100} + 0.20 \times \text{acceptance\_rate} + 0.10 \times \text{SpeedScore}$$
  Trong đó `DistanceScore = clamp(1 - dist_m / max_radius_m, 0, 1)` và `SpeedScore = clamp(1 - (median_eta_min - 5) / 25, 0, 1)`. Nếu có `preferred_provider_id` (Trí nhớ Ngữ cảnh), thợ quen được cộng ưu tiên tuyệt đối ở đầu Đợt 1.
- **Khóa Kèo Nguyên Tử (`tramds_accept_bid`):** Dùng `SELECT ... FROM tramds_dispatches WHERE id = p_dispatch_id FOR UPDATE` trong transaction PostgreSQL để đảm bảo tuyệt đối **không bao giờ chốt trùng 2 thợ** dù có 100 request gửi cùng 1 mili-giây.
