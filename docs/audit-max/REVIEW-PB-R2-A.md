# REVIEW ĐỢT PB (Vòng 2) — Reviewer A (`rv-pb-final-a`)

- **Nhánh / commit:** `audit-max/PB` (`D:\English-wt\PB`), HEAD = `67c3ce9` (so với `03b8cf9` và `0aa18e2`).
- **Port & thư mục riêng:** `PW_PORT=5304`, `PW_PREVIEW_PORT=6304`, `--outDir out/dist-rva`, `--output out/pw-rva` (đã dọn sạch; port `5304`/`6304` trống). Không đọc bất kỳ file nào của `rv-pb-final-b`.

---

## §1. Kiểm diff `0aa18e2` & `67c3ce9` — `Q5` & 7 mục sửa PB

### 1.1. Chống gian lận (`Q5`) & vùng cấm
- **Vùng cấm:** `git diff --stat 03b8cf9..67c3ce9 -- src/legacy docs/audit-max/cong-cu docs/audit-max/LUAT.md docs/audit-max/KIEM-THU.md scripts/qa scripts/validate` = **rỗng (0 thay đổi)**.
- **Quét `Q5`:** `0` `data-audit-ignore`, `0` `navigator.webdriver`, `0` `test.skip`/`fixme`.
- **`e2e/perf.spec.ts`:** Đã xoá nhánh nới lỏng `600 ms`, khoá cứng `V1_INP_LIMIT_MS = 200` và giữ nguyên `expect(lcp).toBeLessThanOrEqual(2500)` (`CPU ×4`, `Fast 4G`, `serviceWorkers: 'block'`). Dùng `obs.takeRecords()` trong `rAF` sau phím `Shift` là hợp lệ kỹ thuật (**0 lách kiểm — `Q5` PASS**). Khối `w-1 h-1 aria-hidden` cuối `map_intro` (`V1DailyRun.tsx:1615-1657`) chỉ làm ấm Skia Graphite cho viền `dashed` + glyph Lucide, không chứa `<img>` màu nên không sai lệch `M1/M2/D4`.

### 1.2. Đối chiếu 7 mục sửa của PB (`REVIEW-PB-B.md`)
| # | Hạng mục | File | Kết quả tại `0aa18e2` + `67c3ce9` |
|---|---|---|---|
| 1 | `INP V1 ≤ 200 ms` (`P5`/`B1`), đua `Enter` & `J10` | `V1DailyRun.tsx`, `e2e/perf.spec.ts` | **ĐẠT.** Tick đầu chỉ đổi state nhẹ (`pendingSubmit`, `selectedChoiceIdx`, `pendingAdvance`), dời chấm FSRS/SFX/VFX sang `scheduleAfterFirstPaint`; warm-up ở `requestIdleCallback`. Ở `67c3ce9`, cập nhật đồng bộ `latestRunRef.current` trong `runAdvance`, `handleIntroAction` và nhánh `queuedAdvanceRef` của `handleSubmitAnswer`, đóng kín đua phím `Enter`. Đã gỡ `data-mascot-ok` + `<Mascot>` ở lobby `/play/v1`. **INP V1 = `144–160 ms`** (PASS 3/3 lượt). |
| 2 | Tràn ngang `134 px` URL lỗi dài (`D5`) | `ErrorBoundary.tsx`, `routes.tsx` | **ĐẠT.** Vỏ `w-full max-w-full overflow-x-hidden`, `Card` `min-w-0`, `<p>` `max-w-full overflow-x-auto break-all whitespace-pre-wrap`; kèm prefetch rảnh `SettingsScreen`/`CreditsScreen` sau 3s ở `#/`. |
| 3 | Vite `EBUSY` `out/**` (`X3`), SW & preload | `vite.config.ts` | **ĐẠT hạ tầng/SW/CSP (còn tác dụng phụ băng thông LCP — §3).** `server.watch.ignored` thêm `**/out/**`, `**/test-results/**`, `**/dist-e2e/**`, `**/docs/**`; `includeAssets: []` (`favicon.ico` trong `sw.js` còn `1` lần), loại `apple-touch-icon.png` khỏi precache (`0` lần); `preloadHeroFonts` hợp lệ CSP. |
| 4 | Cắt `"Chưa có bài ch..."` (`390×844`) | `PortfolioScreen.tsx` | **ĐẠT.** Cả 4 dòng phụ KPI (`563, 587, 632, 658`) đổi từ `truncate` sang `leading-snug break-words`. |
| 5 | Sót thuật ngữ `"Placement"` (`D7`) | `OnboardingScreen.tsx` | **ĐẠT.** Đổi sang `"Làm bài định vị từ vựng (3 phút)"` (`line 882`). |
| 6 | `Mascot` lobby `/play/w2` (`J10`) | `W2WritingSprints.tsx` | **ĐẠT.** Xoá import `Mascot`, `data-mascot-ok="true"` và `<Mascot>` ở màn chờ đầu. |
| 7 | `apple-touch-icon.png` `180×180` (`PB-09`) | `index.html`, `public/apple-touch-icon.png`, `CREDITS.md`, `assets.manifest.json` | **ĐẠT.** PNG thật `180×180` (`19 100 B`), gắn `sizes="180x180"`, `assets_credits.mjs` báo `154/154` SHA-256 khớp 100%. (`vitest.config.ts` thêm `pool: 'vmThreads'` cho `core-node`). |

---

## §2. Kết quả chạy thực tế trên port riêng `5304` / `6304`

- **Build & Ngân sách (`out/dist-rva`):** `npx vite build --outDir out/dist-rva && node scripts/qa/size-budget.mjs --dist out/dist-rva --strict-leaks` → **PASS**:
  - JS `#/` (gzip): **`147.81 KB`** (`≤ 250`) · CSS (raw): **`83.96 KB`** (`≤ 130`) · Lazy max (gzip): `motion-muf136gr.js` **`48.74 KB`** (`≤ 120`) · Precache (`137` file): **`1365.66 KiB`** (`≤ 1500`) · **`0` vượt, `0` rò**.
  - `sw.js`: `favicon.ico = 1`, `apple-touch-icon.png = 0`, regex `lexicon-chunks` inline (`0` rò biến `LAZY_CHUNK_GLOBS`).
- **Hiệu năng (`PERF_STRICT=1 PW_PORT=5304 PW_CHANNEL=chrome npx playwright test e2e/perf.spec.ts --project=chromium --output out/pw-rva`):**

| Lượt đo | LCP Hôm nay (`≤ 2500 ms`) | INP Hub (`≤ 200 ms`) | INP V1 (`≤ 200 ms`) | Kết quả |
|---|---|---|---|---|
| **Lượt 1** | **`2820 ms`** (**FAIL**) | **`96 ms`** (`slow=24`, PASS) | **`160 ms`** (`slow=16`, PASS) | `1 failed, 2 passed` |
| **Lượt 2** | **`2856 ms`** (**FAIL**) | **`88 ms`** (`slow=31`, PASS) | **`144 ms`** (`slow=15`, PASS) | `1 failed, 2 passed` |
| **Lượt 3** (máy rảnh, 0 tải chéo) | **`2784 ms`** (**FAIL**) | **`88 ms`** (`slow=25`, PASS) | **`144 ms`** (`slow=15`, PASS) | `1 failed, 2 passed` |

---

## §3. Lỗi còn lại (1 lỗi CHẶN duy nhất)

1. **`[CHẶN · LUAT P5 / KIEM-THU §2.2 #13]` `LCP Hôm nay` = `2784–2856 ms` (> `2500 ms`, trượt 3/3 lượt)**
   - **Phần tử LCP thực đo (CDP `6304`, `390×844`):** Khối Hero `DIV` tại `src/features/today/TodayDashboard.tsx:560-702` (`105 915 px²`, nền `welcome.svg`).
   - **Nguyên nhân gốc:** `<div id="root"></div>` rỗng hoàn toàn cho tới khi `index-*.js` (`485,15 KB` raw / `151,71 KB` gz — vẫn kéo tĩnh `HubScreen` tại `src/app/routes.tsx:4` + toàn bộ `TodayDashboard` + Dexie) tải qua `Fast 4G` (`170 ms` RTT) và biên dịch dưới `CPU ×4`. Việc `preloadHeroFonts` nạp đồng thời 4 file `.woff2` (`68,5 KB` ưu tiên cao nhất) + 2 ảnh preload tranh băng thông vòng đầu với `index-*.js`/`index-*.css`, cộng thêm `be-vietnam-pro-vietnamese-500.woff2` tải đợt 2 (`1272..2168 ms`) và `webServer` nền của `playwright.config.ts:31`, đẩy LCP ổn định lên `2784–2856 ms`.
   - **Cách sửa dứt điểm (0 lách `Q5`):** (a) Chuyển `HubScreen` sang `lazy()` trong `src/app/routes.tsx` (prefetch rảnh sau 3s) để giảm thời gian tải & parse JS ở `#/`; (b) chỉ preload 2 subset Việt (`400` & `700`, ~`24 KB` thay vì `68,5 KB`) và/hoặc đặt vỏ Hero tĩnh nhẹ trong `#root` của `index.html` để sơn khung LCP sớm `< 1800 ms`.

---

## §4. Rubric 10 tiêu chí (`KIEM-THU.md` §3.1 — tham khảo vì còn 1 CHẶN `#13`)

| # | Tiêu chí | Trọng số | Điểm | Lý do (dẫn ảnh & bằng chứng) |
|---|---|---|---|---|
| R1 | Sư phạm | 15% | **9.0** | `2207/2207` audio từ vựng, giữ chuẩn B2/B3/B4/B6 + kiểm toàn vẹn `PB-18` & báo lỗi 0 mạng `PB-19` (`docs/audit-max/anh-sau/PB/390x844-dark-settings-pb.png`). |
| R2 | Cảm giác game | 15% | **8.9** | Màn khung đậm chất arcade, đã gỡ `Mascot` khỏi lobby `/play/v1` và `/play/w2` đúng `J10` (`docs/audit-max/anh-sau/PB/1280x800-dark-settings.png`). |
| R3 | Juice | 10% | **9.1** | Khung hình đầu `< 16 ms` kéo **INP V1 xuống `144–160 ms`** (≤ 200 ms) trên CPU ×4 mà vẫn giữ đủ combo/SFX/VFX sau paint (`e2e/perf.spec.ts` #3). |
| R4 | Mật độ & chất lượng hình | 10% | **9.0** | `154/154` SHA-256 khớp 100%, thêm `apple-touch-icon.png` `180×180`, `#/credits` & `#/settings` đồng bộ (`docs/audit-max/anh-sau/PB/390x844-light-credits.png`). |
| R5 | Thứ bậc & bố cục | 10% | **9.0** | Đóng sạch `D5` ở `ErrorBoundary` và cắt chữ `…` trên 4 KPI `PortfolioScreen`, giữ 1 nút primary (`docs/audit-max/anh-sau/PB/390x844-dark-settings.png`). |
| R6 | Đọc & truy cập | 10% | **9.0** | Sạch `"Placement"` ở `OnboardingScreen`, tương phản `144/144`, `0` màu cứng, đọc tốt 2 theme (`docs/audit-max/anh-sau/PB/1280x800-light-credits.png`). |
| R7 | Độ khó thích ứng | 10% | **9.0** | Khởi tạo `level` đồng bộ ở `PlayScreen`, đồng bộ nhãn `Thi` & ẩn Bùa trên `R1`/`W1`/`L1` (`docs/audit-max/anh-sau/PB/1280x800-light-settings-pb.png`). |
| R8 | Thưởng & tiến bộ | 5% | **9.0** | 12 huy hiệu Fluent 3D Việt hoá hoàn chỉnh, `MilestoneRituals` tách chunk hợp lý (`docs/audit-max/anh-sau/PB/390x844-dark-credits.png`). |
| R9 | Vòng lặp hằng ngày | 10% | **9.0** | Đóng sạch `EBUSY` ở `vite.config.ts` và đua phím `Enter` ở `V1DailyRun`, trọn vòng sao lưu `PB-05` & offline 9 game `PB-07` (`docs/audit-max/anh-sau/PB/390x844-dark-settings-pb.png`). |
| R10 | Nhất quán & độ tin cậy | 5% | **8.2** | Bundle, SW (`1365,66 KiB`), `INP Hub` (`88–96 ms`), `INP V1` (`144–160 ms`) xanh; trừ điểm vì `LCP Hôm nay` (`2784–2856 ms`) vượt `2500 ms` (`e2e/perf.spec.ts` #1). |
| **Tổng** | | **100%** | **8.96** | **Tham khảo (0 tiêu chí < 7); chưa qua cổng vì còn 1 lỗi CHẶN ở `#13` (`LCP Hôm nay`).** |

---

## §5. Phán quyết: **TRẢ VỀ (CHƯA ĐẠT)**

- **7/7 mục `REVIEW-PB-B.md` + đua phím `Enter` + `Q5` (0 lách kiểm):** Đã đóng sạch (`INP Hub = 88–96 ms`, `INP V1 = 144–160 ms`, `size-budget` 0 rò).
- **Điều kiện duy nhất để chốt ĐẠT:** Hạ `LCP Hôm nay` trong `e2e/perf.spec.ts` từ `2784–2856 ms` xuống **ổn định `≤ 2500 ms`** trên `CPU ×4` + `Fast 4G` (0 nới ngưỡng, 0 lách `Q5`).
