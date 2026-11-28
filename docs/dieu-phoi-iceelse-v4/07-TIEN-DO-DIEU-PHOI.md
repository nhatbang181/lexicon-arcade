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
| 5 | **Chặng `A1` + Cổng `GA1` (v2.1 Theme Pack Không Wallpaper)** *(ngoài Git)* | `AT-B`: `neon-medium` + Coordinator | ✅ ĐẠT v2.1 (`0` lỗi) | `D:\English-assets\` | Đã gỡ `bg/` wallpaper theo Bang chốt. Gói còn lại (`~24.5 MB`, Disk `D:` trống `87.6+ GB`): 16 icon 3D (`42.5 KB`), 8 VFX sprites (`44.3 KB`), 4 SFX sprites `-22 LUFS` (`122 KB`), 19 BGM `-24 LUFS` (8 Phonk + 7 Lofi + 4 Ocean chill), 4 Ambience `-28 LUFS`, `CREDITS.md` sạch 100%. Sẵn sàng `rclone sync` R2. |
| 6 | **Chặng `V3` + Cổng `GV3`** (Phòng tập 6 chế độ + `Ctrl+K` + Bulk + W1) | `VS-A`: `neon-high` · `rv`: `hydrogen-high` | ✅ ĐẠT & MERGED | `4a70b7f` → `2dae503` (`master`) | `0 CHẶN · 0 NẶNG · 0 NHẸ`. `102/102` files (`940/940` → `942/942` trên master), Precache **`1354.46 KiB`**, JS `#/` **`162 KB gz`**, CSS **`88.98 KB`**, `colors=0`, `jargon=0`, `contrast=0`. |
| 7 | **Chặng `V4` + Cổng `GV4`** (Side Panel + YouTube `?t=` + Highlighter) | `VS-B`: `neon-high` · `rv`: Coordinator | ✅ ĐẠT & MERGED | `d0a7437` → `3b2b665` (`master`) | `0 CHẶN · 0 NẶNG`. `functions/` 13/13, Ext `20/20`, dist **`74.21 KiB < 75 KiB`**, `ext jargon = 0/10`. |
| 8 | **Chặng `V5` + Cổng `GV5`** (Ảnh tùy chọn + E2E + Review độc lập) | `VS-A`: `neon-medium` · `rv`: `hydrogen-high` | ✅ ĐẠT & MERGED | `00e5a38` → `c037288` → `a0b7730` (`master`) | `REVIEW-GV5-B`: **`9.48/10` ĐẠT GV5 (`0 CHẶN · 0 NẶNG · 0 NHẸ`)** sau vá `c037288` (3 NẶNG + 6 NHẸ). `master` verify: **`102/102` files (`947/947` tests)**, Ext **`20/20`** (`typecheck=0`, `dist=74.90 KB < 75 KB`), Precache **`1354.61 KiB`**, `e2e/vocab-studio.spec.ts` `5/5 PASS`. Đã gỡ worktree `VS-A` & `VS-B`. |
| 9 | **Cổng `GA0`** (Khóa hợp đồng Atmosphere v2.1 trên `master`) | Nhạc trưởng | ✅ ĐẠT | `master` (`GA0`) | `tsc=0`, `qa:contrast = 455/455 (0 lỗi 7 bảng + 16% color-mix)`, `qa:colors = 0/314`, `qa:jargon = 0/314`, `vitest = 102/102 (947/947 PASS)`, `docs/10` khớp `160/240/400ms`, đã ghi `D-AT-01..07` vào `DECISIONS.md`. Đã tạo worktree `D:\English-wt\AT-A`. |
| 10 | **Chặng `A2` + Cổng `GA2`** (Audio 2 đường iOS/PC + Synth 0KB + 2-Layer SFX + Ducking) | `AT-A`: `neon-high` · `rv`: `hydrogen-high` | ✅ ĐẠT & MERGED | `90b591e` (`master`) | `0 CHẶN · 0 NẶNG · 1 NHẸ` (`bgmEngine.ts:605` brainwave empty playlist guard → vá trong `A3`). `tsc` app/functions=0, `vitest 106/106 (969/969 PASS)`, `qa:colors=0`, `qa:jargon=0`. |
| 11 | **Chặng `A3` + Cổng `GA3`** (UI 5 Không gian + Icon 3D + VFX Canvas + `theme-boot.js` + `.cv-auto`) | `AT-A`: `neon-high` · `rv`: `hydrogen-high` | ✅ ĐẠT & MERGED | `c143e5d` (`master`) | `0 CHẶN · 0 NẶNG · 0 NHẸ`. `tsc=0`, `vitest 107/107 (976/976)`, `Precache 1390.06/1500 KiB`, `JS #/ 168.66/250 KB`, `CSS 96.07/130 KB`, `0 leaks`, `colors=0`, `contrast=0 (455/455)`, `jargon=0`, `dist/theme-boot.js` trong precache. |
| 12 | **Chặng `A4` + Cổng `GA4`** (E2E + 17 E2E cũ + 4 ca iPhone + Chấm mù) | `AT-A`: `neon-medium` · `rv`: `carbon-high` + `hydrogen-xhigh` | ⬜ Chờ | `feat/atmosphere-a` | 4 ca iPhone thật (Bang) + `REVIEW-GA4-A/B`: `—/10`. |

---

## 2. Bảng Theo Dõi Ngân Sách Hiệu Năng & Chất Lượng Qua Từng Cổng

| Chỉ số | Mốc G7 (Nền `21e0e5a`) | Ngưỡng Trần | Sau `GV3` | Sau `GV5` | Sau `GA3` | Sau `GA4` |
|---|---|---|---|---|---|---|
| **Precache PWA** | `1312.82 KiB` | **`≤ 1500 KiB`** | *(GV3)* `1354.46 KiB` | *(GV5)* `1354.61 KiB` | *(GA3)* `1390.06 KiB` | — |
| **JS `#/` (gzip)** | `160.88 KB` | **`≤ 250 KB`** | *(GV3)* `161.98 KB` | *(GV5)* `162.01 KB` | *(GA3)* `168.66 KB` | — |
| **CSS chính** | `87.80 KB` | **`≤ 130 KB`** | *(GV3)* `88.98 KB` | *(GV5)* `89.02 KB` | *(GA3)* `96.07 KB` | — |
| **Max lazy chunk (gzip)** | `48.76 KB` | **`≤ 120 KB`** | *(GV3)* `48.76 KB` | *(GV5)* `48.76 KB` | *(GA3)* `48.76 KB` | — |
| **Extension bundle** | — | **`< 75 KB`** | *(GV2)* `56.05 KB` | *(GV5)* `74.90 KB` (all 13 files raw) | `74.90 KB` | — |
| **Vitest pass** | `93 file / 893 tests` | **`100%`** | *(GV3)* `102 / 942` | *(GV5)* `102 / 947` (+20 Ext) | *(GA3)* `107 / 976` | — |
| **`qa:contrast` (7 bảng)** | `144/144` (3 bảng) | **`0` lỗi (7 bảng)** | — | — | *(GA3)* `455/455 (0 lỗi)` | — |
| **`qa:colors` / `qa:jargon`** | `0 / 0` | **`0 / 0`** | — | — | *(GA3)* `0 / 0` | — |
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
- **2026-11-28 01:17 · ĐÓNG HOÀN TOÀN ĐỢT 1 VOCAB STUDIO (`GV0 → GV5` ĐẠT `9.48/10`, merge `master` @ `a0b7730`) + Cổng `GA1` Asset Pack (`0` lỗi) & Tạm dừng an toàn theo Luật Quota `< 10%`:**
  - Toàn bộ Đợt 1 (Vocab Studio 6 chế độ Gym + Chrome Extension MV3 đầy đủ + Backend D1/R2/AI + E2E Playwright) đã hoàn tất, kiểm độc lập `0 CHẶN · 0 NẶNG · 0 NHẸ` và gỡ sạch worktree `VS-A`, `VS-B`.
  - Bể Gemini 4 chạm **`7%`** (reset **`05:02` sáng 28/11** giờ VN). Phiên kế tiếp đọc file này + `05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md` chạy thẳng **Đợt 2 (`GA0 → A2 → GA2 → A3 → GA3 → A4 → GA4`)**!
- **2026-11-27 23:43 · Đóng sạch Mốc V-I (`GV1 + GV2` ĐẠT, merge `master` @ `6341c2a`, `100/100` files / `926/926` tests PASS) & Tạm dừng an toàn theo Luật Quota `< 10%`:**
  - Bể **Gemini 4** xuống còn **`7%`** (reset **`02:13 VN`** `28/11/2026`); bể **Claude Antigravity** báo `429` (reset **`~02:35 VN`**); Claude Code CLI weekly còn `~4%` (reset `07:59 VN`).
  - Đã giữ sẵn 2 worktree `D:\English-wt\VS-A` & `D:\English-wt\VS-B` đồng bộ với `master` để phiên kế tiếp sau `02:13 VN` mở ngay **Mốc V-II (`r-v3-gym-eco` ∥ `r-v4-ext-full` + `r-a1-asset-hunt`)**, kèm xử lý luôn 2 ghi chú `NHẸ` của `rv-gv1` trong `r-v3`.
- **Ghi chú Quota:** Không gọi nhánh peer Claude trước `07:59 sáng 28/11` (giờ VN).
