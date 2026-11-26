# HẬU KIỂM HẸP CHỐT SỐ VÒNG 2B — Reviewer B (`rv-pb-final-b`)

- **Nhánh / commit kiểm:** `audit-max/PB` tại `D:\English-wt\PB`, HEAD = `67c3ce9` (đối chiếu 2 mục còn mở ở cuối `docs/audit-max/REVIEW-PB-R2-B.md`: đua phím `Enter` trong `V1DailyRun.tsx`, `LCP Hôm nay` trong `e2e/perf.spec.ts`, kèm tốc độ `npm test`).
- **Cổng & thư mục cô lập Reviewer B:** `PW_PORT=5344`, `PW_PREVIEW_PORT=6344`, `PW_CHANNEL=chrome`, `--output out/pw-rvb` (đã dọn sạch sau kiểm). Không đọc file của `rv-pb-final-a`.

---

## §1. Đối chiếu trực tiếp 2 mục vá ở `67c3ce9`

| # | Mục tồn đọng từ `REVIEW-PB-R2-B.md` | Thay đổi trong `67c3ce9` | Kết quả hậu kiểm thực tế | Trạng thái |
|---|---|---|---|---|
| 1 | **`[CHẶN · #13]`** Đua phím `Enter` ở `V1DailyRun.tsx` giữa Frame 1 (`pendingSubmitRef`) và `useEffect` cập nhật `latestRunRef` | `V1DailyRun.tsx:847,912,959-976`: cập nhật đồng bộ `latestRunRef.current` ngay khi tạo `nextAdv`/`nextIntro`/`next` trước khi hạ `pendingSubmitRef.current = false`; nếu `queuedAdvanceRef.current && next.feedback` thì gọi `advanceAfterFeedback(next)` ngay | `e2e/perf.spec.ts` test #3 (`INP khi chọn đáp án V1 ≤ 200 ms`) **PASS 4/4 lượt** (`11,4s / 11,4s / 11,7s`, lượt 4 ghi annotation **`152 ms`** ≤ `200 ms`, `slow-frames-v1>32ms = 15`). `e2e/v1-srs.spec.ts` **5/5 PASS** | **ĐÃ ĐÓNG** |
| 2 | **`[CHẶN · #13]`** `LCP Hôm nay = 0` trong `e2e/perf.spec.ts` + preload hero | `index.html:8` preload `lexi-co-vu.webp`; `vite.config.ts:68-90` (`preloadHeroFonts`) chèn 4 link preload `.woff2` `be-vietnam-pro` (400/700, vietnamese/latin); `e2e/perf.spec.ts:89-118` chờ `#root h1, #root h2` + `400 ms` rồi bấm `Shift` và gọi `__flushLcp()` (`obs.takeRecords()` trong `rAF`) | **CHƯA ỔN ĐỊNH**: `LCP Hôm nay` PASS 2/4 lượt (`3,9s`, `4,0s`) nhưng **FAIL 2/4 lượt** với `lcp-ms = 0` (`Expected: > 0, Received: 0` tại `perf.spec.ts:120`). Ngoài ra test #2 (`INP khi bấm tab Hub ≤ 200 ms`) cũng **FAIL 2/4 lượt** (`296 ms`, `376 ms`; 2 lượt sau PASS, lượt 4 đạt `88 ms`) | **CHƯA ĐÓNG (CÒN CHẶN)** |
| 3 | **`[NHẸ · #2]`** Thời gian `npm test -- --run` (`16,69 s > 12 s`) | `vitest.config.ts:25` thêm `pool: 'vmThreads'` cho `core-node` | `63/63` file · `654/654` test **PASS**, Vitest báo **`15.15s`** (wall-clock `17.61 s`) — giảm ~1,5 s so với `0aa18e2` nhưng vẫn `> 12 s` | **GIẢM NHẸ (CÒN > 12 s)** |

---

## §2. Kiểm `Q5`, vùng cấm & CSP trên `67c3ce9`

- **Vùng cấm (`Q1`/`Q4`):** `git diff --stat 8206ddf..67c3ce9 -- docs/audit-max/cong-cu docs/audit-max/LUAT.md docs/audit-max/KIEM-THU.md src/legacy` = **rỗng (0 file)**.
- **`Q5` (không lách kiểm):**
  - Quét 5 file sửa (`e2e/perf.spec.ts`, `V1DailyRun.tsx`, `vite.config.ts`, `vitest.config.ts`, `index.html`): **`0`** `navigator.webdriver`, **`0`** `test.skip`, **`0`** `data-audit-ignore`.
  - Ngưỡng `e2e/perf.spec.ts` giữ nguyên hoàn toàn: `expect(lcp).toBeLessThanOrEqual(2500)` (dòng `121`) và `V1_INP_LIMIT_MS = 200` (dòng `164`); `throttle(page)` (CPU ×4, Fast 4G, `serviceWorkers: 'block'`) chạy trước `page.goto`.
  - `latestRunRef.current` trong `V1DailyRun.tsx` chỉ đồng bộ hóa ref với state thật đã chấm bởi `submitNodeAnswer`/`submitIntroAction`/`advanceAfterFeedback`, không bỏ qua nhịp FSRS hay giả mạo kết quả (`v1-srs.spec.ts` **5/5 PASS**).
- **`preloadHeroFonts` & CSP:** Kiểm trực tiếp `dist-e2e/index.html` vừa build: 4 thẻ `<link rel="preload" as="font" type="font/woff2" crossorigin="" href="./assets/be-vietnam-pro-...">` và ảnh `lexi-co-vu.webp` đều dùng đường dẫn tương đối cùng nguồn (`'self'`), không có inline script; khớp sạch `Content-Security-Policy` (`default-src 'self'; script-src 'self'; font-src 'self' data:; img-src 'self' data: blob:`).

---

## §3. Số đo chạy kiểm chứng trên `67c3ce9` (port `5344 / 6344`)

| # | Lệnh / Bài kiểm | Kết quả thực tế | Trạng thái |
|---|---|---|---|
| 1 | `npm test -- --run` | `63/63` file · `654/654` test pass · Vitest `Duration 15.15s` (wall `17.61 s`) | PASS (`> 12 s`) |
| 2 | `e2e/v1-srs.spec.ts` (`PERF_STRICT=1 PW_PORT=5344 PW_CHANNEL=chrome`) | **5/5 PASS** (5 thẻ reload, 20 thẻ checkpoint, thoát giữa phiên, DB rỗng không fixture, intro → recog `prevState: New`) | **PASS** |
| 3 | `e2e/perf.spec.ts` Lượt 1 (chạy chung với `v1-srs.spec.ts`) | `LCP Hôm nay`: PASS (`3,9s`) · `INP tab Hub`: **FAIL `296 ms`** · `INP V1`: PASS (`11,4s`) | **FAIL (1/3)** |
| 4 | `e2e/perf.spec.ts` Lượt 2 | `LCP Hôm nay`: PASS (`4,0s`) · `INP tab Hub`: **FAIL `376 ms`** · `INP V1`: PASS (`11,4s`) | **FAIL (1/3)** |
| 5 | `e2e/perf.spec.ts` Lượt 3 | `LCP Hôm nay`: **FAIL `0 ms`** · `INP tab Hub`: PASS (`8,2s`) · `INP V1`: PASS (`11,7s`) | **FAIL (1/3)** |
| 6 | `e2e/perf.spec.ts` Lượt 4 (`--reporter=json`) | `LCP Hôm nay`: **FAIL `0 ms`** · `INP tab Hub`: PASS (`88 ms`, `23` slow frames) · `INP V1`: PASS (**`152 ms`**, `15` slow frames) | **FAIL (1/3)** |

### Chẩn đoán 2 điểm khiến `e2e/perf.spec.ts` còn FAIL không ổn định
1. **`LCP Hôm nay = 0 ms` (2/4 lượt):** Sau khi `#root h1, #root h2` hiện, `perf.spec.ts:107-109` chỉ `waitForTimeout(400)` rồi bấm `Shift` ngay. Trên CPU ×4 + Fast 4G, nếu font `Be Vietnam Pro` hoặc hero SVG/WebP chưa paint xong trong 400 ms đó, phím `Shift` sẽ chốt dừng `PerformanceObserver` trước khi trình duyệt kịp phát sinh entry LCP đầu tiên → `__lcp` kẹt ở `0`.
2. **`INP tab Hub` `296 / 376 ms` (2/4 lượt đầu, 2 lượt sau `88 ms`):** Có thể do dao động CPU khi chạy giả lập CPU ×4 hoặc chuyển tab Hub ngay sau `networkidle` với khoảng nghỉ `150 ms` giữa các tab.

---

## §4. Rubric 10 tiêu chí (`KIEM-THU.md` §3 — cập nhật từ `REVIEW-PB-R2-B.md`)

> Theo `KIEM-THU.md` §2.2 & §3.1: còn dòng cổng cứng chưa đạt ổn định (`#13 e2e/perf.spec.ts`) thì chưa duyệt đóng cổng G4; bảng dưới cập nhật mức tham khảo sau bản vá `67c3ce9`.

| # | Tiêu chí | Trọng số | Điểm R2-B | Điểm R2-C | Ghi chú đối chiếu trên `67c3ce9` |
|---|---|---|---|---|---|
| R1 | Sư phạm | 15% | 9.0 | **9.0** | `v1-srs.spec.ts` `5/5 PASS`; `latestRunRef` đồng bộ giữ nguyên toàn vẹn FSRS |
| R2 | Cảm giác game | 15% | 8.8 | **8.8** | Giữ nguyên từ R2-B (`juice.spec.ts` không đổi hành vi) |
| R3 | Juice | 10% | 8.7 | **9.0** | Đã đóng lỗi đua phím `Enter` trong `V1DailyRun.tsx`; `INP V1` PASS **4/4** lượt (`152 ms ≤ 200 ms`) |
| R4 | Mật độ & chất lượng hình | 10% | 9.0 | **9.0** | Giữ nguyên; preload `lexi-co-vu.webp` và 4 font hero sạch CSP |
| R5 | Thứ bậc & bố cục | 10% | 9.0 | **9.0** | Giữ nguyên từ R2-B |
| R6 | Đọc & truy cập | 10% | 9.0 | **9.0** | Giữ nguyên từ R2-B |
| R7 | Độ khó thích ứng | 10% | 9.0 | **9.0** | Giữ nguyên từ R2-B |
| R8 | Thưởng & tiến bộ | 5% | 9.0 | **9.0** | Giữ nguyên từ R2-B |
| R9 | Vòng lặp hằng ngày | 10% | 9.0 | **9.0** | Giữ nguyên từ R2-B |
| R10 | Nhất quán & độ tin cậy | 5% | 7.8 | **8.0** | `Q5 = 0`, CSP sạch, `Enter` V1 hết kẹt và `npm test` giảm còn `15,15 s`; vẫn trừ điểm vì `perf.spec.ts` FAIL **4/4 lượt** (2 lượt `INP tab Hub`, 2 lượt `LCP = 0`) và `npm test > 12 s` |
| **Tổng trọng số (tham khảo)** | | **100%** | **8.88** | **8.94** | **Chưa duyệt cổng G4 vì cổng #13 (`e2e/perf.spec.ts`) vẫn FAIL 4/4 lượt.** |

---

## §5. Phán quyết chốt sổ Vòng 2B: **CHƯA ĐẠT**

- **Đã đóng triệt để ở `67c3ce9`:** Lỗi đua phím `Enter` trong `V1DailyRun.tsx` (`INP V1` **4/4 PASS**, `152 ms`), `v1-srs.spec.ts` **5/5 PASS**, `preloadHeroFonts` hợp chuẩn CSP, `Q5 = 0`.
- **Còn chặn cổng #13 (`e2e/perf.spec.ts` FAIL 4/4 lượt trên `5344`):**
  1. **`[CHẶN · #13 / e2e/perf.spec.ts]`** `LCP Hôm nay` vẫn trả `0 ms` ở 2/4 lượt vì bấm `Shift` chỉ sau `waitForTimeout(400)` trước khi LCP entry đầu tiên kịp phát sinh (cần chờ `document.fonts.ready` / `expect.poll` nhận được entry LCP `> 0` trước khi bấm `Shift` chốt kết thúc, vẫn giữ nguyên ngưỡng `≤ 2500 ms`).
  2. **`[CHẶN · #13 / Hub INP]`** `INP khi bấm tab Hub` đạt `296 ms` và `376 ms` ở 2/4 lượt đầu (2 lượt sau PASS, lượt 4 đạt `88 ms`) — cần kiểm tra/ổn định thêm để `perf.spec.ts` đạt **3/3 PASS** liên tiếp.
  3. **`[NHẸ · #2]`** `npm test -- --run` đạt `15,15 s` (`654/654` pass), còn cao hơn mốc `≤ 12 s`.
