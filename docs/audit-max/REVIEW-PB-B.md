# REVIEW ĐỢT PB — Reviewer B (`rv-pb-b`)

- **Nhánh / commit kiểm:** `audit-max/PB` tại `D:\English-wt\PB`, HEAD = `03b8cf9` (base `8206ddf`).
- **Cổng riêng Reviewer B:** Vite dev `5334`, Playwright `PW_PORT=5344` (`offline`/`perf` preview `6344`), build test riêng `out/dist-rv-pb-b`, kết quả PW `--output out/pw-pb-b`.
- **Tài liệu đối chiếu:** `15-PRODUCTION-BO-SUNG.md`, `KIEM-THU.md`, `LUAT.md`, `KE-HOACH-PB.md`. Không đọc `REVIEW-PB-A.md` hay `out/*-A*`; chỉ đọc `BAO-CAO-PB.md` sau khi hoàn tất §0 Chấm mù.

---

## §0. Chấm mù (làm đầu tiên trước khi đọc `BAO-CAO-PB.md`)

- **Bộ ảnh trộn:** 12 cặp từ `docs/audit-max/anh-goc` + `out/review-PB-B` → 24 ảnh `shuffle-001.jpg`..`shuffle-024.jpg` tại `out/cham-mu-PB-B/PHIEU-CHAM.md` (ghi điểm R2, R4, R5, R6 xong mới mở `out/cham-mu-PB-B/key.json`).
- **Ghi chú kỹ thuật:** Tham số đề bài `--route today,hub,settings,play-v1` dùng dấu `-` nên `#/play-v1` không khớp route `/play/v1` (rơi về `/` `today`); ở Bước 1 đã chạy lại đúng `play/v1`.

### Bảng đối chiếu `Mới − Gốc` theo từng màn (ngưỡng `≥ +3,0`)

| Màn | Khung · Theme | Ảnh Mới (điểm R2/R4/R5/R6 → TB) | Ảnh Gốc (điểm → TB) | Δ (Mới − Gốc) |
|---|---|---|---|---|
| `today` | `390x844 · dark` | `shuffle-005` (8.5/9.0/9.0/9.0 → **8.88**) | `shuffle-015` (4.5/3.0/5.5/7.5 → **5.13**) | **+3.75** |
| `today` | `390x844 · light` | `shuffle-013` (8.5/9.0/9.0/9.0 → **8.88**) | `shuffle-022` (4.5/3.0/5.5/7.5 → **5.13**) | **+3.75** |
| `today` | `1280x800 · dark` | `shuffle-001` (8.5/9.0/9.0/9.0 → **8.88**) | `shuffle-017` (1.0/1.0/1.0/1.0 → **1.00**, ảnh trắng) | **+7.88** |
| `today` | `1280x800 · light` | `shuffle-003` (8.5/9.0/9.0/9.0 → **8.88**) | `shuffle-006` (4.5/3.0/5.0/7.5 → **5.00**) | **+3.88** |
| **TB `today`** | | **8.88** | **4.07** (bỏ ảnh trắng `017`: **5.09**) | **+4.81** (**+3.79** bỏ `017`) |
| `hub` | `390x844 · dark` | `shuffle-024` (8.5/9.0/8.5/9.0 → **8.75**) | `shuffle-023` (4.5/3.0/4.5/7.5 → **4.88**) | **+3.88** |
| `hub` | `390x844 · light` | `shuffle-014` (8.5/9.0/8.5/9.0 → **8.75**) | `shuffle-019` (4.5/3.0/4.5/7.0 → **4.75**) | **+4.00** |
| `hub` | `1280x800 · dark` | `shuffle-004` (9.0/9.0/9.0/9.0 → **9.00**) | `shuffle-007` (4.5/3.0/4.5/7.5 → **4.88**) | **+4.13** |
| `hub` | `1280x800 · light` | `shuffle-012` (9.0/9.0/9.0/9.0 → **9.00**) | `shuffle-008` (4.5/3.0/4.5/7.5 → **4.88**) | **+4.13** |
| **TB `hub`** | | **8.88** | **4.85** | **+4.03** |
| `settings` | `390x844 · dark` | `shuffle-010` (2.0/1.0/2.0/2.0 → **1.75**, dính `<Skeleton />`) | `shuffle-009` (4.0/3.0/6.5/7.5 → **5.25**) | **−3.50** (lỗi chụp cold-chunk) |
| `settings` | `390x844 · light` | `shuffle-018` (8.0/8.5/9.0/8.5 → **8.50**) | `shuffle-020` (4.0/3.0/6.5/7.0 → **5.13**) | **+3.38** |
| `settings` | `1280x800 · dark` | `shuffle-021` (8.0/8.5/9.0/9.0 → **8.63**) | `shuffle-016` (4.0/3.0/6.5/7.5 → **5.25**) | **+3.38** |
| `settings` | `1280x800 · light` | `shuffle-002` (8.0/8.5/9.0/9.0 → **8.63**) | `shuffle-011` (4.0/3.0/6.5/7.0 → **5.13**) | **+3.50** |
| **TB `settings`** | | **6.88** (khi warm recheck: **8.57**) | **5.19** | **+1.69** (warm: **+3.38**) |

- **Chấm trực tiếp `#/credits` (`390x844` & `1280x800`, `dark` & `light`):**
  - Ảnh xem trực tiếp: `out/review-PB-B-loi/390x844-dark-credits.png`, `1280x800-dark-credits.png`, `1280x800-light-credits.png` và `out/review-PB-B-recheck/390x844-light-credits.png` (lượt đầu `390x844-light-credits.png` trong `review-PB-B-loi` chụp trúng skeleton khi chunk đang biên dịch; lượt recheck dựng đầy đủ).
  - Điểm trực tiếp `#/credits`: **R2 = 8.0 · R4 = 8.5 · R5 = 9.0 · R6 = 9.0** (TB **8.63**). Có hero minh hoạ `goals.svg`, Lexi `chao` + thoại, 1 nút primary (`Quay lại học ngay`), khối Cam kết quyền riêng tư và đủ 5 nhóm (Asset, Âm thanh, Dữ liệu, Phông chữ, 19 gói runtime).

---

## §1. Kết quả tự chạy lại (số đo thực tế trên `03b8cf9`)

| # | Cổng kiểm | Lệnh đã chạy | Kết quả đo thực tế | Trạng thái |
|---|---|---|---|---|
| 1 | Kiểu TS strict | `npx tsc --noEmit -p .` | `0` lỗi (`tsconfig.json` bật `noUnusedLocals: true`, `noUnusedParameters: true`, `exclude: ["src/legacy"]`) | PASS |
| 2 | Unit & Component | `npm test` | `63/63` file · `654/654` test pass trong `12.32 s` (ngưỡng `≤ 12 s` ở `KIEM-THU` §2.2 #2: vượt nhẹ `0.32 s`) | PASS (sát ngưỡng thời gian) |
| 3 | Dữ liệu (dev) | `npm run validate:data` | `2207/2207` audio từ vựng · `100/100` SHA-256 `manifest.json` · `[INV-S4]` 841 audio Speaking chờ M5 | PASS (dev) |
| 4 | Asset & Credits | `node scripts/validate/assets_credits.mjs` | `153/153` SHA-256 · `3/3` PWA icon (`192/512/maskable`) · `418.53 / 10240.00 KB` · SFX `54.24 / 400.00 KB` | PASS |
| 5 | Thư viện runtime | `node scripts/qa/licenses.mjs` | Sinh `runtimeLicenses.json` gồm `19` gói runtime | PASS |
| 6 | Màu cứng (`D1`) | `node scripts/qa/hardcoded-colors.mjs` | `0` chỗ / `215` file | PASS |
| 7 | Tương phản tĩnh | `node scripts/qa/contrast.mjs` | `144/144` cặp WCAG (`dark` 48 · `light` 48 · `exam` 48) | PASS |
| 8 | Build & Ngân sách | `npx vite build --outDir out/dist-rv-pb-b` + `size-budget.mjs --dist out/dist-rv-pb-b --strict-leaks` | JS `#/` `147.58 KB` gz (≤250) · CSS `83.77 KB` (≤130) · Lazy max `motion-CU2tdcZq.js` `48.74 KB` gz (≤120) · Precache `1363.99 KiB` (137 file, ≤1500) · `0` rò | PASS |
| 9 | SW & CSP (`N-07`) | Soi `out/dist-rv-pb-b/sw.js` & `index.html` | `registerRoute` dùng regex inline (0 biến ngoài), phủ đủ 27 chunk lazy + 75 precache JS/CSS; có `RangeRequestsPlugin` trên `/audio/`; CSP có `worker-src 'self' blob:` | PASS |
| 10 | Đầu màn hình (`B5`) | `BASE_URL=http://127.0.0.1:5334 node scripts/qa/fold.mjs` | `12/12 PASS` (`V1 78`, `V2 62`, `V3 64`, `R1 65`, `L2 80`, `W2 78 px`, `overflowX = 0px`) | PASS |
| 11 | `audit-ui.mjs` (full) | `--route today,hub,settings,credits,portfolio,play/v1,play/r1,play/w1,play/w2 --vp 390x844,375x667,820x1180,1280x800` → `out/review-PB-B-loi` | **`3 CHẶN · 0 NẶNG · 0 NHẸ`** tại `390x844 light settings` (`ERR_NETWORK_CHANGED` / failed dynamic import `SettingsScreen.tsx` → `ErrorBoundary` tràn ngang **`D5` 134 px** + `2 JS`). Chạy lại `settings,credits` ở `390x844` (`out/review-PB-B-recheck`): `0 CHẶN · 0 NẶNG · 0 NHẸ` | **FAIL (1 lượt dính `D5` ở `ErrorBoundary`)** |
| 12 | `audit-ui.mjs` (`--reduced 1`) | `--route today,play/v1,play/r1 --vp 390x844,1280x800 --reduced 1` → `out/review-PB-B-reduced` | `0 CHẶN · 11 NẶNG · 0 NHẸ` (`J9: 8`, `M4: 3` do script chưa miễn `J9`/`M4` ở cờ `--reduced 1`; `infiniteAnims = 0`, `J8 = 0`) | PASS `J8` |
| 13 | E2E `a11y` + `motion` | `PW_PORT=5344 PW_CHANNEL=chrome npx playwright test e2e/a11y.spec.ts e2e/motion.spec.ts` | Lần 1: `33/34` pass (`chromium a11y today · dark` timeout `45.1s` `networkidle`); chạy lại `today · dark` pass (`4.7s`). Code đã xoá `KNOWN_DEBT` và strict `0` mặc định | PASS (có flake cold-start `networkidle`) |
| 14 | E2E `offline` (`PB-07`) | `PW_PORT=5344 PW_CHANNEL=chrome npx playwright test e2e/offline.spec.ts --project=chromium` | **6/6 PASS** (đủ `V1/R1` offline, `PB-07` tải gói offline → tắt mạng → mở lần đầu cả 9 game `v1..w2`, manifest `vi`, CSS legacy X4) | PASS |
| 15 | E2E `perf` (`PERF_STRICT=1`) | `PW_PORT=5344 PW_CHANNEL=chrome PERF_STRICT=1 npx playwright test e2e/perf.spec.ts --project=chromium` | **FAIL cả 2 lần**: `INP khi chọn đáp án V1` = **`648 ms`** (lần 1) và **`680 ms`** (lần 2) so với ngưỡng `≤ 200 ms` (click #1 `648/680 ms`, keydown `256/376 ms`, click #2 `208/240 ms`). Lần 2 `LCP Hôm nay` ghi `0` (lần 1 pass `4.2s`) | **FAIL (`P5` / `#13`)** |
| 16 | E2E `daily-loop` (`PB-05`) | `PW_PORT=5344 PW_CHANNEL=chrome npx playwright test e2e/daily-loop.spec.ts --project=chromium --output out/pw-pb-b` | Lần 1: 4/6 pass (test #1 timeout `45.1s`, test #6 sập Vite do `EBUSY` xem `.crdownload` trong `out/pw-pb-b`); lần 2: test 1–5 pass, test #6 sập Vite tương tự. Khi tách `--output` ra ngoài `D:\English-wt\PB` test #6 (`PB-05`) **PASS (`7.9s`)** | **FAIL khi `--output out/...` (lỗi `vite.config.ts`)** |
| 17 | Vùng cấm & `Q5` | `git diff --stat 8206ddf..HEAD -- src/legacy ...` + grep `Q5` | Vùng cấm = **rỗng (0 thay đổi)**; `0` dấu hiệu `data-audit-ignore`, `navigator.webdriver`, `test.skip` | PASS |

### Checklist soi ảnh (`KIEM-THU.md` §4)
- [ ] **Không tràn ngang, không cắt `…` trong vùng nội dung:** `390x844-light-settings-loi.png` tràn ngang **`134 px`** (`D5` tại `ErrorBoundary`); `390x844-dark-portfolio.png` KPI 3 bị cắt `"Chưa có bài ch..."` (`truncate`). Các màn khung `today`, `hub`, `settings`, `credits` bình thường không tràn.
- [x] **Đúng 1 nút primary; không dãy ≥ 3 nút giống hệt:** `TodayDashboard` có 1 primary (`Bắt đầu thiết lập` khi chưa định vị / `Bắt đầu ngay` khi có kế hoạch; `today-busy-toggle` là `secondary`), `HubScreen` có 1 primary (`Vào nhanh · V1 Daily Run`), `CreditsScreen` có 1 primary (`Quay lại học ngay`).
- [x] **Màn chơi: câu hỏi + 2 đáp án đầu trong màn đầu (390):** `fold.mjs` `12/12 PASS` ở `390×844` và `375×667`.
- [ ] **Không thuật ngữ nội bộ:** `TodayDashboard`, `HubScreen`, `badges.ts`, `V1DailyRun` đã sạch `FSRS`/`Mốc M1`/`Mature`/`G1`; **còn sót** `"Làm Placement từ vựng (3 phút)"` tại `src/features/onboarding/OnboardingScreen.tsx:882`.
- [x] **Màn khung có Lexi 72–160 px, không đè chữ, ≥ 6 icon màu, hero ≥ 15%:** Đạt ở `today`, `hub`, `portfolio`, `settings`, `credits` (ở `credits` `390x844` màn đầu thấy 3 icon màu vì các nhóm dưới nằm dưới fold, đủ 19 gói & 5 nhóm).
- [x] **Có ≥ 1 thứ đang sống ngoài vùng chữ (trừ exam/reduced-motion):** Đạt ở `today`, `hub`, `portfolio`, `play/v1..w2` (lưu ý `settings`/`credits` hero không có infinite anim nên `anims=0` là chủ đích tránh làm rối form).
- [x] **Không có hiệu ứng chuyển động sau/trên vùng chữ học (`J3`):** Đạt (vùng bài đọc `R1`, `W1`, `W2` đứng yên).
- [x] **Theme sáng đọc được:** Đạt ở `today`, `hub`, `settings`, `credits`, `portfolio`.
- [x] **Streak/XP ở shell khớp Hôm nay:** Đạt (`0 ngày · 0 XP` đồng bộ cả sidebar/mobile header và hero `today`).
- [x] **Tương tác & sau tương tác:** Đã bấm trực tiếp `#/settings` (bấm 5 lần phiên bản mở chẩn đoán, xuất JSON 0 gửi mạng), `#/credits`, và bật chế độ Thi thử nội bộ ở `R1`/`W1`.

---

## §2. Lỗi tìm thấy (cụ thể, có tọa độ / file / bằng chứng)

1. **`[CHẶN · LUAT P5 / KIEM-THU §2.2 #13]` INP khi chọn đáp án V1 vượt ngưỡng `200 ms` khi chạy `PERF_STRICT=1` (`e2e/perf.spec.ts:146-226`)**
   - **Bằng chứng:** Chạy `PERF_STRICT=1` trên bản build `dist-e2e` (`vite preview` CPU ×4, Fast 4G) thất bại **2/2 lần**:
     - Lần 1: `maxEvent = 648 ms` (click #1 `648 ms`, keydown `256 ms`, click #2 `208 ms`, click #3 `192 ms`).
     - Lần 2: `maxEvent = 680 ms` (click #1 `680 ms`, keydown `376 ms`, click #2 `240 ms`, keydown `280 ms`, click #3 `184 ms`).
   - Mã nguồn `e2e/perf.spec.ts:148` vẫn giữ ngưỡng nới lỏng mặc định `600 ms` khi không bật `PERF_STRICT=1`, che khuất việc `INP V1` chưa đạt chuẩn `≤ 200 ms`.

2. **`[CHẶN · LUAT D5]` `ErrorBoundary` tràn ngang `134 px` tại `390×844` khi thông báo lỗi chứa URL dài (`src/app/ErrorBoundary.tsx:60-70`)**
   - **Bằng chứng:** `out/review-PB-B-loi/390x844-light-settings-loi.png` và `out/review-PB-B-loi/report.json` (`D5 tràn ngang 134px`, hộp `[382, 0, 8, 844]`). Thẻ `<p className="text-xs px-3 py-2 rounded border">` thiếu `break-all` / `overflow-x-auto` / `max-w-full`, khiến chuỗi `ERR_UI_BOUNDARY: Failed to fetch dynamically imported module: http://127.0.0.1:5334/src/features/settings/SettingsScreen.tsx` đâm ngang ra ngoài thẻ và khung hình 390px.

3. **`[NẶNG · LUAT X3 / Hạ tầng E2E]` `vite.config.ts` thiếu `server.watch.ignored` cho `out/**`, làm sập Vite dev server khi chạy `daily-loop.spec.ts` (`PB-05`) với `--output out/pw-pb-b`**
   - **Bằng chứng:** Khi Playwright chạy `e2e/daily-loop.spec.ts` test #6 (tải tệp JSON sao lưu) với `--output out/pw-pb-b` đúng hướng dẫn, Chromium tạo tệp tạm `.crdownload` trong `D:\English-wt\PB\out\pw-pb-b\.playwright-artifacts-*\` và Vite watcher trên cả `5334` lẫn `5344` đồng loạt văng `Error: EBUSY: resource busy or locked, watch '...\a8760eb9-ee0c-4d66-9b82-db881b72ad64.crdownload'`, khiến `daily-loop.spec.ts:352` lỗi `net::ERR_CONNECTION_REFUSED`.

4. **`[NHẸ · KIEM-THU §4 #1]` Chữ `"Chưa có bài chấm"` bị cắt dấu `…` ở `390×844` trên Kho bài viết (`src/features/portfolio/PortfolioScreen.tsx:632-634`)**
   - **Bằng chứng:** Ảnh `out/review-PB-B-loi/390x844-dark-portfolio.png` tại KPI 3 (`4 tiêu chí TB`, vùng `y ≈ 470..560`) hiện `"Chưa có bài ch..."` do `className="text-xs truncate"` ép cắt dòng trong lưới 2 cột ở màn 390 px.

5. **`[NHẸ · LUAT D7 / REVIEW-T4-C2]` Còn sót thuật ngữ `"Placement"` ở `OnboardingScreen.tsx` (`src/features/onboarding/OnboardingScreen.tsx:882`)**
   - **Bằng chứng:** `V1DailyRun.tsx:1277` đã đổi sang `"Làm bài định vị"`, nhưng `OnboardingScreen.tsx:882` vẫn hiển thị `"Làm Placement từ vựng (3 phút)"`.

6. **`[NHẸ · LUAT J10]` `V1DailyRun` và `W2WritingSprints` gắn `data-mascot-ok="true"` và hiện `Mascot` trên màn chờ đầu trong route `/play/*` (`src/games/v1-daily-run/V1DailyRun.tsx:1161,1217`; `src/games/w2-writing-sprints/W2WritingSprints.tsx:1272,1341`)**
   - **Bằng chứng:** Ảnh `out/review-PB-B-loi/390x844-dark-play_v1.png` và `390x844-dark-play_w2.png`. Tuy không nằm trong lúc trả lời câu hỏi hay Exam, việc đặt `data-mascot-ok` trên màn lobby/empty-state trong `/play/*` mở rộng hơn văn bản `LUAT.md` J10 (chỉ cho phép Recap và interstitial ≤ 1,5s). Ngoài ra `<Mascot>` ở `W2WritingSprints.tsx:1341` không truyền prop `examMode`.

7. **`[NHẸ · PB-09 & SW]` `index.html:6` gắn `pwa-192.png` cho `apple-touch-icon` và `sw.js` precache trùng `favicon.ico`**
   - **Bằng chứng:** `index.html:6` dùng `./pwa-192.png` (192 px, `PB-09` nêu `180 px`); `out/dist-rv-pb-b/sw.js` liệt kê `favicon.ico` 2 lần trong `precacheAndRoute` do vừa nằm trong `includeAssets` vừa khớp `globPatterns`. Ngoài ra `npm test` chạy hết `12.32 s` (vượt nhẹ mục tiêu `≤ 12 s`).

---

## §3. Rubric 10 tiêu chí (tham khảo — có lỗi CHẶN nên chưa cộng thành tích cổng G4)

> Quy ước `KIEM-THU.md` §3.1: mỗi lỗi NẶNG chưa sửa trừ `0,5` vào tiêu chí tương ứng; còn lỗi CHẶN thì trả về chưa duyệt cổng.

| # | Tiêu chí | Trọng số | Điểm | Lý do (dẫn tên ảnh & bằng chứng) |
|---|---|---|---|---|
| R1 | Sư phạm | 15% | **9.0** | `2207/2207` audio từ vựng, `0` lỗi schema/INV; giữ B2/B3/B4/B6, bổ sung `PB-18`/`PB-19` kiểm toàn vẹn & xuất báo lỗi; còn 841 audio Speaking chờ M5 (`out/review-PB-B-loi/390x844-dark-play_r1.png`). |
| R2 | Cảm giác game | 15% | **8.8** | Hero Hub & Hôm nay đậm chất arcade, tách rời phong cách dashboard cũ (`out/review-PB-B/1280x800-dark-hub.jpg`, `390x844-dark-today.jpg`, `out/review-PB-B-loi/390x844-dark-play_w1.png`). |
| R3 | Juice | 10% | **8.5** | `MilestoneRituals` đủ ≥ 3 kênh, `R1`/`W1` ẩn Bùa khi vào Thi thử; tuy nhiên `INP V1` chọn đáp án còn `648–680 ms` trên CPU ×4 (`PERF_STRICT=1`). |
| R4 | Mật độ & chất lượng hình | 10% | **8.8** | `153/153` asset SHA-256 hợp lệ, 12 huy hiệu map đủ 12 icon Fluent 3D riêng biệt, `#/credits` & `#/settings` đồng bộ (`out/review-PB-B-recheck/390x844-light-credits.png`, `390x844-light-settings.png`). |
| R5 | Thứ bậc & bố cục | 10% | **8.3** | `TodayDashboard` & `HubScreen` giữ đúng 1 nút primary, `fold` 12/12 PASS; trừ lỗi `D5` tràn ngang 134 px tại `ErrorBoundary` (`out/review-PB-B-loi/390x844-light-settings-loi.png`) và cắt chữ `"Chưa có bài ch..."` (`390x844-dark-portfolio.png`). |
| R6 | Đọc & truy cập | 10% | **8.8** | `contrast.mjs` `144/144`, `hardcoded-colors` `0`, gỡ bỏ `KNOWN_DEBT` (`a11y` 24/24 và `motion` 10/10 sau khi qua cold-start), đọc tốt 2 theme (`out/review-PB-B/1280x800-light-hub.jpg`). |
| R7 | Độ khó thích ứng | 10% | **9.0** | `PlayScreen` khởi tạo `level` đồng bộ từ đầu không kẹt `<Skeleton />`, đồng bộ `onExamModeChange` lên chip `Thi` và ẩn Bùa trên `R1`/`W1`/`L1`. |
| R8 | Thưởng & tiến bộ | 5% | **9.0** | 12 huy hiệu Việt hoá (bỏ `"Mature"`, `"G1"`), `MilestoneRituals` kích hoạt chuẩn theo tiến độ (`out/review-PB-B/390x844-dark-today.jpg`). |
| R9 | Vòng lặp hằng ngày | 10% | **8.5** | `PB-05` xuất→xoá 2 bước→nhập khớp 100% + nút khôi phục trước nâng cấp và `PB-07` offline 9/9 game hoạt động; trừ `0.5` vì lỗi `vite.config.ts` làm crash `5334/5344` khi chạy `daily-loop` với `--output out/...`. |
| R10 | Nhất quán & độ tin cậy | 5% | **8.0** | Đầy đủ `PB-01,03,04,08,09,12,13,17,18,19,20,21,23`, CI chặt, SW `N-07` chuẩn; trừ điểm do `PERF_STRICT=1` INP V1 chưa đạt ≤ 200 ms và `ErrorBoundary` tràn ngang khi chunk fail. |
| **Tổng trọng số** | | **100%** | **8.71** | **Không đạt cổng vì còn 2 lỗi CHẶN (`P5` INP V1 và `D5` ErrorBoundary).** |

---

## §4. Chức năng (`KE-HOACH-PB.md` §2 `SR-80` — đã kiểm trực tiếp)

- **`AppShell` (`App.tsx`):** Đủ 5 mục nav, streak/XP khớp Hôm nay, banner `QuotaExceededError` (`PB-17`) và toast SW ngoài `/play/*`.
- **`TodayDashboard`:** Banner onboarding `"Bắt đầu thiết lập"` là `primary` duy nhất khi chưa định vị; `today-busy-toggle` là `secondary` có `aria-pressed`; đủ `Giữ chuỗi 5 phút`, `Đổi bài`, `.ics`, 4 mạch học.
- **`HubScreen` & `CharmsSheet`:** Có `hub-quick-start-btn` `primary`, 7 tab lọc, 12 thẻ game (Sắp có viền nét đứt), `CharmsSheet` có `sticky top-0 z-10` cho `charms-max-notice` và nút bật lại Bùa.
- **`PlayScreen` & `R1`/`W1`:** Kiểm trực tiếp trên trình duyệt `5334`:
  - Vào `#/play/r1` ban đầu chip `Luyện`, `play-charms-hud` = `1`; bấm tab `Thi 20p` (`r1-mode-passage-exam`) → chip đổi sang `Thi`, `play-charms-hud` = `0`.
  - Vào `#/play/w1` ban đầu chip `Luyện`, `play-charms-hud` = `1`; bấm nút `Thi thử` → chip đổi sang `Thi`, `play-charms-hud` = `0`.
- **`SettingsScreen` & `#/credits`:** Kiểm trực tiếp trên `5334`:
  - Dòng cuối hiện `Phiên bản 3.4.0 (03b8cf9 · 26/11/2026)`; bấm 5 lần mở và cuộn tới `settings-diagnostics-panel`.
  - Nút `"Tải để học offline"` (`PB-07`) & `"Xoá bộ nhớ đệm âm thanh"` hoạt động, có E2E tắt mạng mở đủ 9/9 game lần đầu.
  - Bấm `"Xuất chẩn đoán"` (`lexicon-diagnostics-2026-11-26.json`) và `"Xuất danh sách báo lỗi câu hỏi"` (`lexicon-flagged-items-2026-11-26.json`) đều tải tệp cục bộ với **`0` request mạng** (`SR-72`).
  - `#/credits` hiển thị đủ khối Quyền riêng tư + 5 nhóm + `19` gói runtime.
- **`PortfolioScreen` & `V1DailyRun`:** Giữ đủ 4 KPI, biểu đồ, lọc/chấm/xoá; V1 có `"Làm bài định vị"`.

---

## §5. So với tham chiếu (`15-PRODUCTION-BO-SUNG.md` & `KE-HOACH-PB.md`)

- **Đã đạt trong Đợt PB:** Triển khai thực chất và có test đơn vị/E2E cho `PB-01`, `PB-03` (cron `0 1 * * *` chỉ chạy `smoke`, kiểm 200 + Range 206 MP3), `PB-04`/`PB-19`/`PB-23` (`log.ts` 200 lỗi + 20 mẫu LCP/INP + báo lỗi 0 gửi mạng), `PB-05`/`PB-06` (`db-v1.json`, `migrateV1.test.ts`, snapshot + nút khôi phục trước nâng cấp, xuất→xoá 2 bước→nhập khớp 100%), `PB-07`/`PB-17` (`offlinePack.ts` nạp 9 game + JSON con + audio 7 ngày, bắt `QuotaExceededError`), `PB-08` (`no-referrer`, `npm audit`), `PB-09` (meta iOS PWA + hướng dẫn), `PB-12`/`PB-13`/`PB-21` (`#/credits` 5 nhóm + 19 gói, `README.md`, `docs/ARCHITECTURE.md`), `PB-18` (`integrity.ts` gắn `suspended` không xoá), `PB-20` (CI concurrency + cache PW), `X18` (`tsconfig` strict unused), gỡ `KNOWN_DEBT` khỏi `a11y`/`motion`, và đủ 7 tinh chỉnh `REVIEW-T4-C2`.
- **Chưa đạt cổng G4 (`KIEM-THU.md` §2):** Cổng #13 (`INP V1 ≤ 200 ms` với `PERF_STRICT=1`) còn vượt `648–680 ms`; `ErrorBoundary` còn lỗi `D5` tràn ngang `134 px`; `vite.config.ts` chưa bỏ qua `out/**` trong watcher. (`PB-02` tag G4, `PB-10` WebKit, `PB-22` và `INV-S4` M5 chờ theo phạm vi riêng).

---

## §6. Luật script chưa đo (`LUAT.md` §Z cách kiểm `M` và `S`)

- **B2 (đáp án + lý do tiếng Việt + bằng chứng):** Giữ nguyên trên `V1..W2`.
- **B5, B7:** `fold.mjs` `12/12 PASS`; chế độ Thi thử nội bộ `R1`/`W1` ẩn Bùa + đổi chip `Thi`.
- **D1, D6, D11:** `0` màu cứng; `1` nút primary mỗi màn khung; icon màu Fluent 3D thống nhất, `lucide` chỉ cho glyph hệ thống.
- **J3, J4, J10:** Không hiệu ứng trên vùng đọc/gõ; không animate `width/height/top/left`; Lexi không xuất hiện lúc làm câu/Exam (chỉ lưu ý mục #6 ở §2 về màn chờ đầu `V1`/`W2`).
- **K3, K5, K8, S:** `153/153` SHA-256 khớp `CREDITS.md` và `assets.manifest.json`, đúng bộ Fluent 3D + unDraw + Kenney, dưới trần dung lượng `K6`.
- **Q1–Q7, SR-72:** Không sửa vùng cấm, không `Q5`, `BAO-CAO-PB.md` không tự chấm điểm thẩm mỹ, chẩn đoán/báo lỗi `0` gửi mạng.

---

## §7. Phán quyết: **CHƯA ĐẠT**

Đề nghị trả về sửa dứt điểm **2 lỗi CHẶN** và **1 lỗi NẶNG** (cùng các lỗi nhẹ nêu tại §2) trước khi đóng cổng G4:
1. **`[CHẶN · P5]`** Tối ưu lượt chọn đáp án đầu tiên trong `V1DailyRun` (và/hoặc bỏ lazy/hydrate nặng khi bấm đáp án đầu) để `PERF_STRICT=1 npx playwright test e2e/perf.spec.ts` đạt **INP ≤ 200 ms** ổn định.
2. **`[CHẶN · D5]`** Thêm `break-all` / `overflow-x-auto` cho khối lỗi trong `src/app/ErrorBoundary.tsx:60-70` để chuỗi lỗi có URL dài không gây tràn ngang ở `390×844`.
3. **`[NẶNG · X3]`** Thêm `server: { watch: { ignored: ['**/out/**', '**/test-results/**'] } }` vào `vite.config.ts` để Playwright chạy với `--output out/...` không làm crash `vite` (`EBUSY` trên `.crdownload`).
4. **`[NHẸ]`** Bỏ `truncate` trên `"Chưa có bài chấm"` ở `src/features/portfolio/PortfolioScreen.tsx:632` và đổi `"Làm Placement từ vựng (3 phút)"` ở `src/features/onboarding/OnboardingScreen.tsx:882`.
