# HẬU KIỂM VÒNG 2 ĐỢT PB — Reviewer B (`rv-0a-pb-2`)

- **Nhánh / commit kiểm:** `audit-max/PB` tại `D:\English-wt\PB`, HEAD = `0aa18e2` (fix cho `03b8cf9` theo `docs/audit-max/REVIEW-PB-B.md`).
- **Cổng & thư mục cô lập Reviewer B:** `PW_PORT=5334`, `PW_PREVIEW_PORT=6334`, build `out/dist-rv2-b`, Playwright `--output out/pw-rv2-b` (đã dọn sau kiểm). Không đọc tài liệu/thư mục của `rv-0a-pb-1`.

---

## §1. Đối chiếu trực tiếp từng mục `REVIEW-PB-B.md` §2 trên commit `0aa18e2`

| # | Hạng mục lỗi R1 (`REVIEW-PB-B.md` §2) | Thay đổi trong `0aa18e2` | Kết quả hậu kiểm R2 | Trạng thái |
|---|---|---|---|---|
| 1 | **`[CHẶN · P5 / #13]`** INP V1 `648–680 ms` & `perf.spec.ts` mặc định `600 ms` | `e2e/perf.spec.ts:147` đặt `V1_INP_LIMIT_MS = 200`; `V1DailyRun.tsx` tách `scheduleAfterFirstPaint` (rAF + `setTimeout(0)`), đẩy warmup vào `requestIdleCallback`, memo `feedbackSection`/`desktopRunMap`, thêm warmup Skia ẩn ở `map_intro` | Tín hiệu INP thực của click chọn đáp án giảm xuống **`96 ms`** (`80/96/72 ms` và `80/88/96 ms`), **nhưng `e2e/perf.spec.ts` FAIL 2/2 lần** trên `0aa18e2`: (a) Test #3 timeout `10.000 ms` kẹt tại `vocab:compulsory` do `Enter` ở `t=200 ms` bị nuốt trong kẽ hở `pendingSubmitRef.current = false` → `useEffect` cập nhật `latestRunRef`; (b) Test #1 `LCP Hôm nay` trả `lcp = 0` cả 2 lần | **CHƯA ĐÓNG (CÒN CHẶN)** |
| 2 | **`[CHẶN · D5]`** `ErrorBoundary` tràn ngang `134 px` tại `390×844` | `src/app/ErrorBoundary.tsx:46-61` thêm `w-full max-w-full overflow-x-hidden`, `min-w-0` trên `Card`, và `max-w-full overflow-x-auto break-all whitespace-pre-wrap` trên `<p>` | Chặn tải `SettingsScreen.tsx` trên `5334`: `390×844` `overflowPx = 0` (`scrollWidth = 390`, `p.width = 276`, `p.scrollWidth = 274`); `375×667` `overflowPx = 0` (`scrollWidth = 375`, `p.width = 261`, `p.scrollWidth = 259`) | **ĐÃ ĐÓNG** |
| 3 | **`[NẶNG · X3]`** `vite.config.ts` sập `EBUSY` trên `.crdownload` khi `--output out/...` | `vite.config.ts:168-170` thêm `server.watch.ignored: ['**/out/**', '**/test-results/**', '**/dist-e2e/**', '**/docs/**']` | Chạy `e2e/daily-loop.spec.ts` trên `PW_PORT=5334 --output out/pw-rv2-b`: **6/6 PASS** (test #6 `PB-05` tải JSON sao lưu chạy hết `4,9 s`, không sập Vite) | **ĐÃ ĐÓNG** |
| 4 | **`[NHẸ · §4 #1]`** `"Chưa có bài chấm"` bị cắt `…` ở `390×844` | `src/features/portfolio/PortfolioScreen.tsx:563,587,632,658` thay `text-xs truncate` bằng `text-xs leading-snug break-words` | Kiểm trực tiếp `#/portfolio` tại `390×844`: `textOverflow = "clip"`, `overflow = "visible"`, `whiteSpace = "normal"`, `elScrollW = 99 === elClientW = 99`, `overflowPx = 0` | **ĐÃ ĐÓNG** |
| 5 | **`[NHẸ · D7]`** Sót `"Placement"` ở `OnboardingScreen.tsx:882` | `OnboardingScreen.tsx:882` đổi sang `"Làm bài định vị từ vựng (3 phút)"` | Đã đổi sạch ở `OnboardingScreen.tsx:882` (lưu ý `internal-jargon.mjs` vẫn báo 1 dòng metadata ở `src/games/v1-daily-run/index.ts:15` nhưng không render ra DOM của Hub/Today) | **ĐÃ ĐÓNG** |
| 6 | **`[NHẸ · J10]`** `data-mascot-ok` & `<Mascot>` ở màn chờ `V1`/`W2` | Xoá `data-mascot-ok` và `<Mascot>` khỏi empty-state `V1DailyRun.tsx` và lobby `W2WritingSprints.tsx` | Đã gỡ sạch; `audit-ui.mjs` trên `play/v1` và `play/w2` ghi `J10 = 0`; `data-mascot-ok="true"` chỉ còn ở `RecapScreen`, checkpoint/interstitial | **ĐÃ ĐÓNG** |
| 7 | **`[NHẸ · PB-09 & SW]`** `apple-touch-icon` 192 px & `sw.js` trùng `favicon.ico` | Thêm `public/apple-touch-icon.png` (180×180 RGBA), cập nhật `index.html:6`, `CREDITS.md:164`, `assets.manifest.json`, đặt `includeAssets: []` & `globIgnores` ở `vite.config.ts` | `apple-touch-icon.png` đúng `180×180 PNG RGBA`, `assets_credits.mjs` `154/154` SHA-256; `out/dist-rv2-b/sw.js` chỉ còn **1** mục `favicon.ico` (`137` entries, `1365.07 KiB`). Tuy nhiên `npm test -- --run` vẫn mất `16,69 s` (`> 12 s`) | **ĐÃ ĐÓNG** (`npm test` còn > 12 s) |

---

## §2. Kiểm `Q5`, vùng cấm & hành vi `V1DailyRun`

- **Vùng cấm (`Q1`/`Q4`):** `git diff --stat 8206ddf..HEAD -- docs/audit-max/cong-cu docs/audit-max/LUAT.md docs/audit-max/KIEM-THU.md src/legacy` = **rỗng (0 file)**.
- **`Q5` (chống lách kiểm):**
  - Quét toàn bộ `src/`, `e2e/`, `scripts/`: **`0`** `navigator.webdriver`, **`0`** `test.skip`, **`0`** `data-audit-ignore`.
  - `e2e/perf.spec.ts:147`: `V1_INP_LIMIT_MS = 200` (không nới lỏng).
  - Về kỹ thuật `scheduleAfterFirstPaint` trong `V1DailyRun.tsx:789-812,941-955`: khi bấm chọn đáp án, Frame 1 vẫn sơn ngay trạng thái `selectedChoiceIdx` và khoá nút (`pendingSubmit`), sau đó mới chạy `submitNodeAnswer` + `setRunState(next)` ở frame kế — đây là tách nhịp Frame 1 / Frame 2 hợp lệ để hạ INP, không giả mạo kết quả; tuy nhiên nó gây ra lỗi đua phím `Enter` bên dưới.
- **Toàn vẹn chấm điểm / combo / FSRS của `V1DailyRun`:**
  - `e2e/v1-srs.spec.ts` (**5/5 PASS**) xác nhận giữ nguyên: 5 thẻ & 20 thẻ checkpoint qua reload vẫn đủ review và đổi lịch FSRS, thoát giữa phiên vẫn lưu, từ mới `intro → recog` ghi đúng `prevState: New`.
  - `e2e/juice.spec.ts` (**24/24 PASS**) xác nhận giữ nguyên: đúng/sai/combo ≥ 3 kênh, Bùa học tập & Recap khớp IndexedDB, Exam mode ẩn sạch Bùa và +0 XP.

---

## §3. Số đo chạy kiểm chứng độc lập (port `5334 / 6334`)

| # | Cổng kiểm | Lệnh đã chạy | Kết quả đo thực tế trên `0aa18e2` | Trạng thái |
|---|---|---|---|---|
| 1 | Kiểu TS strict | `npx tsc --noEmit -p .` | `0` lỗi | PASS |
| 2 | Unit & Component | `npm test -- --run` | `63/63` file · `654/654` test pass trong **`16,69 s`** (vượt mốc `≤ 12 s` ở `KIEM-THU.md` §2.2 #2) | PASS (chậm hơn 12 s) |
| 3 | Dữ liệu & Asset | `npm run validate:data` + `assets_credits.mjs` | `2207/2207` audio từ vựng · `100/100` `manifest.json` · `154/154` SHA-256 asset (`153/153` `public/assets/**` + `3/3` root PWA icons) · `418,53 / 10240 KB` · SFX `54,24 / 400 KB` | PASS (dev) |
| 4 | Màu cứng & Tương phản | `hardcoded-colors.mjs` + `contrast.mjs` | `0` màu cứng / `215` file · `144/144` cặp WCAG (`dark/light/exam` mỗi bên 48) | PASS |
| 5 | Build & Ngân sách | `npx vite build --outDir out/dist-rv2-b` + `size-budget.mjs --dist out/dist-rv2-b --strict-leaks` | JS `#/` `147,81 KB` gz (`≤ 250`) · CSS `83,96 KB` (`≤ 130`) · Lazy max `motion` `48,74 KB` gz (`≤ 120`) · Precache `137` file `1365,07 KiB` (`≤ 1500`) · `0` rò | PASS |
| 6 | `audit-ui.mjs` (48 lượt) | `--route today,hub,onboarding,portfolio,settings,credits,play/v1,play/w2 --vp 390x844,375x667,1280x800` | **`0 CHẶN · 6 NẶNG · 0 NHẸ`** (6 NẶNG đều ở 2 lượt cold-chunk `390×844 dark` `onboarding`/`portfolio` đang compile lần đầu; 46/48 lượt còn lại `0 CHẶN · 0 NẶNG`; `D5 = 0`, `J10 = 0`, `Q5 = 0`) | PASS |
| 7 | `ErrorBoundary` tràn ngang | Abort `SettingsScreen.tsx` trên `5334` tại `390×844` & `375×667` | `390×844`: `overflowPx = 0` (`390/390`) · `375×667`: `overflowPx = 0` (`375/375`) | PASS |
| 8 | E2E `offline.spec.ts` | `PW_PORT=5334 PW_PREVIEW_PORT=6334 PW_CHANNEL=chrome` | **6/6 PASS** (`V1/R1` offline, `PB-07` tải gói → tắt mạng mở 9/9 game, manifest `vi`, CSS legacy X4) | PASS |
| 9 | E2E `m1.spec.ts` | `PW_PORT=5334 PW_CHANNEL=chrome --output out/pw-rv2-b` | **2/2 PASS** (`15,4 s` + `2,2 s`, `0` console error) | PASS |
| 10 | E2E `daily-loop.spec.ts` | `PW_PORT=5334 PW_CHANNEL=chrome --output out/pw-rv2-b` | **6/6 PASS** (test #6 `PB-05` `4,9 s` không còn crash Vite) | PASS |
| 11 | E2E `v1-srs` + `juice` | `PW_PORT=5334 PW_PREVIEW_PORT=6334 PW_CHANNEL=chrome` | **29/29 PASS** (`juice` 24/24 + `v1-srs` 5/5) | PASS |
| 12 | E2E `perf.spec.ts` (`PERF_STRICT=1`, **2 lần**) | `PERF_STRICT=1 PW_PORT=5334 PW_PREVIEW_PORT=6334 PW_CHANNEL=chrome npx playwright test e2e/perf.spec.ts --project=chromium --output out/pw-rv2-b` | **FAIL cả 2 lần** (mỗi lần `1 pass / 2 fail`):<br>- `LCP Hôm nay`: **`0 ms`** cả 2 lần (`Expected: > 0, Received: 0` tại `perf.spec.ts:103`)<br>- `INP tab Hub`: **PASS** (`8,9 s` và `10,8 s`)<br>- `INP V1`: **FAIL timeout `10.000 ms`** cả 2 lần tại `perf.spec.ts:207` (`Expected: not "vocab:compulsory"` — snapshot hiện vẫn mở `FeedbackPanel` và 4 nút đáp án bị `disabled`) | **FAIL (2/2 lần)** |
| 13 | Đo chẩn đoán INP V1 & LCP thật (probe đọc-only) | Chờ `FeedbackPanel` hiện rồi mới nhấn `Enter` trên `6334` (CPU ×4, Fast 4G, 2 lượt) | - Thời gian từ click đến khi hiện `FeedbackPanel`: Lần 1 **`481 / 472 / 420 ms`**; Lần 2 **`538 / 372 / 400 ms`**<br>- **`INP` đo theo `PerformanceEventTiming`**: **`96 ms`** ở cả 2 lần (Lần 1: click `80 / 96 / 72 ms`, keydown `88 / 40 ms`; Lần 2: click `80 / 88 / 96 ms`, keydown `56 / 40 ms`)<br>- LCP `Today` khi để tải xong (`probe`): **`1816 ms`** (`≤ 2500 ms`) | Đạt INP raw `96 ms`, nhưng lỗi đồng bộ `Enter` làm gãy `perf.spec.ts` |

### Chi tiết nguyên nhân lỗi mới trên `0aa18e2` ở `perf.spec.ts`
1. **Lỗi đua phím `Enter` trong `src/games/v1-daily-run/V1DailyRun.tsx:944-966, 1233-1246`:**
   - Vì `FeedbackPanel` trên CPU ×4 mất **`372–538 ms`** mới hiện sau cú click, lệnh `await page.waitForTimeout(200); await page.keyboard.press('Enter');` ở `e2e/perf.spec.ts:202-203` bắn `Enter` vào đúng quanh mốc `200 ms`.
   - Trong `V1DailyRun.tsx:945-955`, callback `scheduleAfterFirstPaint` đặt `pendingSubmitRef.current = false` **trước** khi `setRunState(next)` commit và chạy `useEffect` cập nhật `latestRunRef.current` (dòng `568`). Khi `Enter` rơi vào khoảng trống đó (hoặc khi `onKeyDown` đọc `latestRunRef.current` vẫn mang `feedback: null`), `currentRun.feedback` là `null` và `pendingSubmitRef.current` là `false` → **phím `Enter` bị nuốt hoàn toàn**, màn hình kẹt lại trên `FeedbackPanel` của `vocab:compulsory`.
2. **Lỗi đo `LCP Hôm nay = 0` trong `e2e/perf.spec.ts:97-103`:**
   - `page.goto(..., { waitUntil: 'load' })` + `waitForTimeout(2500)` + `keyboard.press('Shift')` khi chạy đầu tiên lúc preview vừa khởi động ở CPU ×4 + Fast 4G bị chốt `Shift` trước khi phần tử LCP của `#/` phát sinh entry, dẫn đến `__lcp = 0` cả **2/2 lần** (trong khi probe chờ đủ chu kỳ ghi nhận LCP thật = `1816 ms`).

---

## §4. Rubric 10 tiêu chí (`KIEM-THU.md` §3 — tham khảo, chưa duyệt cổng G4)

> Theo `KIEM-THU.md` §2 & §3.1: một dòng trong §2.2 chưa đạt = task chưa Done; còn lỗi CHẶN thì chưa duyệt đóng cổng G4.

| # | Tiêu chí | Trọng số | Điểm | Lý do (dẫn số đo & bằng chứng) |
|---|---|---|---|---|
| R1 | Sư phạm | 15% | **9.0** | `2207/2207` audio từ vựng, `0` lỗi schema, `v1-srs.spec.ts` `5/5 PASS`; còn 841 audio Speaking chờ M5 |
| R2 | Cảm giác game | 15% | **8.8** | `juice.spec.ts` `24/24 PASS`, `audit-ui` `play/v1` & `play/w2` `0` lỗi, giữ nguyên không khí arcade |
| R3 | Juice | 10% | **8.7** | `juice.spec.ts` `24/24 PASS`, INP cú bấm V1 đo thực tế `96 ms` (`≤ 200 ms`), nhưng mất `Enter` ở ~200 ms khi chuyển Frame 1→2 |
| R4 | Mật độ & chất lượng hình | 10% | **9.0** | `154/154` SHA-256 (đã bổ sung `apple-touch-icon.png` 180×180), `audit-ui` `M1/M2/M3 = 0` trên mọi lượt ấm |
| R5 | Thứ bậc & bố cục | 10% | **9.0** | `ErrorBoundary` `390×844` & `375×667` hết tràn ngang (`0 px`), `PortfolioScreen` hết cắt `"Chưa có bài ch..."`, `D5 = 0` |
| R6 | Đọc & truy cập | 10% | **9.0** | `contrast.mjs` `144/144`, `hardcoded-colors` `0`, `D3 = 0`, `D4 = 0` |
| R7 | Độ khó thích ứng | 10% | **9.0** | Giữ nguyên ngưỡng & thang band, `v1-srs.spec.ts` `5/5 PASS` |
| R8 | Thưởng & tiến bộ | 5% | **9.0** | Bùa, combo, XP, Recap khớp 100% IndexedDB (`juice.spec.ts` #22–24 PASS) |
| R9 | Vòng lặp hằng ngày | 10% | **9.0** | `daily-loop.spec.ts` `6/6 PASS` với `--output out/pw-rv2-b`, `offline.spec.ts` `6/6 PASS`, `m1.spec.ts` `2/2 PASS` |
| R10 | Nhất quán & độ tin cậy | 5% | **7.8** | `sw.js` hết trùng `favicon.ico`, `Q5 = 0`, `tsc` `0` lỗi; trừ điểm nặng vì cổng #13 `e2e/perf.spec.ts` FAIL **2/2 lần** và `npm test` `16,69 s > 12 s` |
| **Tổng trọng số (tham khảo)** | | **100%** | **8.88** | **Chưa duyệt cổng G4 vì cổng cứng #13 (`e2e/perf.spec.ts`) vẫn FAIL 2/2 lần.** |

---

## §5. Phán quyết Vòng 2: **CHƯA ĐẠT**

6/7 đầu việc của `REVIEW-PB-B.md` §2 (`#2` ErrorBoundary, `#3` vite watcher, `#4` Portfolio truncate, `#5` Onboarding `"Placement"`, `#6` Mascot lobby `V1`/`W2`, `#7` `apple-touch-icon` 180×180 + `sw.js` hết trùng `favicon.ico`) đã được **đóng thực chất**, và INP raw của cú click V1 đã đạt **`96 ms`**. Tuy nhiên bản vá `0aa18e2` chưa thể qua cổng vì **cổng cứng #13 (`e2e/perf.spec.ts`) thất bại 2/2 lần**:

1. **`[CHẶN · Cổng #13 / V1DailyRun.tsx]`** Đóng kẽ hở mất phím `Enter` khi người chơi / E2E nhấn `Enter` lúc đang ở giữa Frame 1 (`pendingSubmitRef`) và commit `FeedbackPanel` (`latestRunRef` chỉ mới cập nhật ở `useEffect` sau render): cập nhật `latestRunRef.current = next` ngay lúc gọi `setRunState(next)` (hoặc giữ `pendingSubmitRef.current = true` cho tới khi `useEffect` commit `feedback` xong và kiểm tra `queuedAdvanceRef` sau khi commit) để không bao giờ nuốt `Enter` sau `200 ms`.
2. **`[CHẶN · Cổng #13 / e2e/perf.spec.ts]`** Sửa lỗi `LCP Hôm nay = 0` trong `e2e/perf.spec.ts:97-103` (chờ phần tử nội dung `#/` render hoặc tăng nhịp chờ trước khi bấm `Shift` chốt LCP) và chạy lại `PERF_STRICT=1 npx playwright test e2e/perf.spec.ts --project=chromium` đạt **3/3 PASS** ổn định 2/2 lần.
3. **`[NHẸ · #2]`** Theo dõi thời gian `npm test -- --run` (`16,69 s` so với mục tiêu `≤ 12 s`).
