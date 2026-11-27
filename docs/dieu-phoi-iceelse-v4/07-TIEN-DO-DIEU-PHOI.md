# 07 · TIẾN ĐỘ ĐIỀU PHỐI SỐNG — IceElse V4 (Vocab Studio + Atmosphere Studio)

> **File bám trạng thái qua nhiều phiên (Session-Resumable Tracker):** Nhạc trưởng cập nhật file này ngay sau mỗi cổng `GVn` / `GAn` hoặc khi phải tạm dừng do quota `< 10%`. Phiên mới chỉ cần đọc file này + [`00-DOC-TRUOC-VA-BAN-DO-TONG.md`](00-DOC-TRUOC-VA-BAN-DO-TONG.md) là nối tiếp ngay lập tức.

---

## 1. Bảng Trạng Thái 13 Mốc Điều Phối

| # | Mốc / Cổng | Làn & Model | Trạng thái | Commit / Nhánh | Ghi chú & Số đo chính |
|---|---|---|---|---|---|
| 0 | **Bước 0** (Commit bộ `.md` lên `master`) | Nhạc trưởng | ✅ ĐẠT | `b11ec82` (`master`) | Đã commit đủ 39 file (`BAN-GIAO`, `vocab-studio`, `atmosphere-studio`, `dieu-phoi-iceelse-v4`). Quota Gemini 4: `39%` (reset `02:13 VN`). |
| 1 | **Cổng `GV0`** (Khóa hợp đồng Vocab trên `master`) | Nhạc trưởng | ✅ ĐẠT | `6ab74bb` (`master`) | `tsc src = 0`, `tsc functions = 0`, `vitest 93/93 (893/893 PASS)`, `qa:jargon = 0/297`; ghim `"ts-fsrs": "6.0.0"`; `vitest` include `functions/**/*.test.ts`; thêm `types.ts`, `profileSubtabs.ts`, `D-VS-01..07`. |
| 2 | **Chặng `V1` + Cổng `GV1`** (Dexie v4 + Core + `/vocab` + `/vocab/study`) | `VS-A`: `neon-high` · `rv`: `hydrogen-high` | ✅ ĐẠT & MERGED | `98bbefa` → `0650f7b` (`master`) | `0 CHẶN · 0 NẶNG · 2 NHẸ` (ghi cho `V3`: truyền `retention7d`/`absenceDays` vào `buildPersonalStudyQueue` & nạp `personalVocab` ở `N4InputGarden.tsx:299`). `tsc=0`, `481/481` test mục tiêu, Precache `1346.69 KiB`, JS `#/` `161.23 KB gz`, CSS `88.36 KB`, `jargon=0`, `colors=0`. |
| 3 | **Chặng `V2` + Cổng `GV2`** (D1 6 bảng + Functions + Ext MVP `Alt+Q/S`) | `VS-B`: `neon-high` · `rv`: Coordinator | ✅ ĐẠT & MERGED | `56d4f96` → `6341c2a` (`master`) | `0 CHẶN · 0 NẶNG`. `tsc functions=0`, `vitest functions/ 11/11 PASS`, `ext typecheck=0`, `ext test 8/8 PASS`, `ext build = 56.05 KB < 75 KB`, `ext jargon = 0/7`, `vocab-golden.json` `60/60` hợp lệ. Full `master` verify: **`100/100` files (`926/926` tests PASS)**! |
| 4 | **Cổng `GV-ACC`** (60 câu `vocab-golden.json` `≥ 90%`) | Nhạc trưởng + Bang duyệt đáp án | ⏸ Chờ Bang Mốc 1–2 + 5 | — | Chờ Bang chạy Mốc 1–2 (D1 + AI + Service Auth) & duyệt 60 câu `data-src/vocab-golden.json` để đo benchmark sống `npm run qa:vocab-acc`. |
| 5 | **Chặng `A1` + Cổng `GA1`** *(chạy song song ngoài Git)* | `AT-B`: `neon-medium` · `rv`: `flash-medium` | ⬜ Chờ | `D:\English-assets\` | Bang duyệt `contact-sheet-4x3.webp` + chạy `rclone sync` R2. |
| 6 | **Chặng `V3` + Cổng `GV3`** (Phòng tập 6 chế độ + `Ctrl+K` + Bulk + W1) | `VS-A`: `neon-high` · `rv`: `hydrogen-high` | ⬜ Chờ | `feat/vocab-studio-a` | Đo `Precache ≤ 1500 KiB`, `JS #/ ≤ 250 KB gz`. |
| 7 | **Chặng `V4` + Cổng `GV4`** (Side Panel + YouTube `?t=` + Highlighter) | `VS-B`: `neon-high` · `rv`: `flash-medium` | ⬜ Chờ | `feat/vocab-studio-b` | Bundle Ext `< 75 KB`, `0` jargon. |
| 8 | **Chặng `V5` + Cổng `GV5`** (Ảnh tùy chọn + E2E + Chấm mù 2 Reviewer) | `VS-A`: `neon-medium` · `rv`: `carbon-high` + `hydrogen-xhigh` | ⬜ Chờ | `feat/vocab-studio-a` | `REVIEW-GV5-A`: `—/10` · `REVIEW-GV5-B`: `—/10`. |
| 9 | **Cổng `GA0`** *(CHỈ MỞ SAU KHI `GV5` MERGE `master`)* | Nhạc trưởng (`carbon-high`) | ⬜ Chờ | `master` | `contrast.mjs` 7/7 bảng màu = `0` lỗi, đồng bộ `docs/10`. |
| 10 | **Chặng `A2` + Cổng `GA2`** (Audio 2 đường iOS/PC + Synth 0KB + Ducking) | `AT-A`: `neon-high` · `rv`: `hydrogen-high` | ⬜ Chờ | `feat/atmosphere-a` | `sfx.test.ts:83` cập nhật `'ambient'`, `vault.test.ts` xanh. |
| 11 | **Chặng `A3` + Cổng `GA3`** (UI 5 Không gian + `theme-boot.js` + `.cv-auto`) | `AT-A`: `neon-high` · `rv`: `hydrogen-high` | ⬜ Chờ | `feat/atmosphere-a` | `Precache ≤ 1500 KiB`, `0` CSP error, thẻ đọc `alpha=1`. |
| 12 | **Chặng `A4` + Cổng `GA4`** (E2E + 17 E2E cũ + 4 ca iPhone + Chấm mù) | `AT-A`: `neon-medium` · `rv`: `carbon-high` + `hydrogen-xhigh` | ⬜ Chờ | `feat/atmosphere-a` | 4 ca iPhone thật (Bang) + `REVIEW-GA4-A/B`: `—/10`. |

---

## 2. Bảng Theo Dõi Ngân Sách Hiệu Năng & Chất Lượng Qua Từng Cổng

| Chỉ số | Mốc G7 (Nền `21e0e5a`) | Ngưỡng Trần | Sau `GV3` | Sau `GV5` | Sau `GA3` | Sau `GA4` |
|---|---|---|---|---|---|---|
| **Precache PWA** | `1312.82 KiB` | **`≤ 1500 KiB`** | *(GV1)* `1346.69 KiB` | — | — | — |
| **JS `#/` (gzip)** | `160.88 KB` | **`≤ 250 KB`** | *(GV1)* `161.23 KB` | — | — | — |
| **CSS chính** | `87.80 KB` | **`≤ 130 KB`** | *(GV1)* `88.36 KB` | — | — | — |
| **Max lazy chunk (gzip)** | `48.76 KB` | **`≤ 120 KB`** | *(GV1)* `48.76 KB` | — | — | — |
| **Extension bundle** | — | **`< 75 KB`** | *(GV2)* `56.05 KB` | *(GV4)* — | — | — |
| **Vitest pass** | `93 file / 893 tests` | **`100%`** | *(Mốc V-I)* `100 / 926` | — | — | — |
| **`qa:contrast` (7 bảng)** | `144/144` (3 bảng) | **`0` lỗi (7 bảng)** | — | — | — | — |
| **`qa:colors` / `qa:jargon`** | `0 / 0` | **`0 / 0`** | — | — | — | — |
| **`INP` (`CPU ×4`) / `CLS`** | `24–136 ms / 0.0099` | **`≤ 200 ms / ≤ 0.02`** | — | — | — | — |
| **Ổ đĩa `D:` trống** | `~87.9 GiB` | **`≥ 8.0 GB`** | — | — | — | — |

---

## 3. Trạng Thái 6 Mốc Thao Tác Của Bang (`06-CHECKLIST-THAO-TAC-CUA-BANG.md`)
- [ ] **Mốc 1 (Trước V2):** `wrangler d1 create iceelse-vocab-db` + gắn `VOCAB_DB` & `AI` binding trên Pages.
- [ ] **Mốc 2 (Trước V2/V4):** Tạo Access Service Token + policy **`Service Auth`** cho `/api/ext/*` + đặt secrets `EXT_API_KEY`, `CF_ACCESS_AUD`, `CF_ACCESS_TEAM_DOMAIN`.
- [ ] **Mốc 3 (Tùy chọn):** Dán `GROQ_API_KEY` / `GEMINI_API_KEY` / `MW_API_KEY` / `PEXELS_API_KEY` (nhớ hạn `DATAMUSE_API_KEY` trước `01/02/2027`).
- [ ] **Mốc 4 (`r-a1` / `GA1`):** Duyệt mắt `contact-sheet-4x3.webp` + chạy `rclone sync` lên R2.
- [ ] **Mốc 5 (`GV-ACC`):** Duyệt đáp án `data-src/vocab-golden.json` (60 câu, `≥ 90%`).
- [ ] **Mốc 6 (`GA4`):** Kiểm tay đủ 4 ca trên iPhone thật (`C-AT-05`) & xác nhận ghi vào `PROGRESS.md`.

---

## 4. Nhật Ký Phiên & Kiểm Soát Quota
- **2026-11-27 · Khởi tạo bộ tài liệu điều phối hợp nhất (`docs/dieu-phoi-iceelse-v4/`):** Hợp nhất trọn bộ `BAN-GIAO-ANTIGRAVITY.md` + `vocab-studio` (`peer-R2`, `9.5/10`) + `atmosphere-studio` (`peer-R2`, `9.6/10`) + đối chiếu trực tiếp dòng code thực trên `D:\English` (`21e0e5a`). Sẵn sàng chờ Bang bấm nút bắt đầu từ `Bước 0` → `GV0`.
- **2026-11-27 23:43 · Đóng sạch Mốc V-I (`GV1 + GV2` ĐẠT, merge `master` @ `6341c2a`, `100/100` files / `926/926` tests PASS) & Tạm dừng an toàn theo Luật Quota `< 10%`:**
  - Bể **Gemini 4** xuống còn **`7%`** (reset **`02:13 VN`** `28/11/2026`); bể **Claude Antigravity** báo `429` (reset **`~02:35 VN`**); Claude Code CLI weekly còn `~4%` (reset `07:59 VN`).
  - Đã giữ sẵn 2 worktree `D:\English-wt\VS-A` & `D:\English-wt\VS-B` đồng bộ với `master` để phiên kế tiếp sau `02:13 VN` mở ngay **Mốc V-II (`r-v3-gym-eco` ∥ `r-v4-ext-full` + `r-a1-asset-hunt`)**, kèm xử lý luôn 2 ghi chú `NHẸ` của `rv-gv1` trong `r-v3`.
- **Ghi chú Quota:** Không gọi nhánh peer Claude trước `07:59 sáng 28/11` (giờ VN).
