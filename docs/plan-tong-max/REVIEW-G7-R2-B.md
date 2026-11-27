# Đánh giá độc lập Cổng cuối `G7` — Lexicon Arcade V3 · Level Max (`qa/gate-g7-r2-b`)

- **Đối tượng kiểm định:** Worktree `D:\English-wt\L2` (nhánh `qa/gate-g7-r2-b`, commit gốc `e58f394`).
- **Môi trường chạy thực tế:** Production build `vite build` + `vite preview` trên cổng cô lập `4420` (`PW_PORT=5420`, `PW_PREVIEW_PORT=4420`, `PW_CHANNEL=chrome`, `PERF_STRICT=1`).
- **Tóm tắt phán quyết:** Điểm chấm mù giao diện **`+4.03`** (`9.11` mới vs `5.09` gốc), tổng Rubric có trọng số **`9.03 / 10`**, **`0 CHẶN`**, nhưng còn **`2 NẶNG`** (vi phạm `INV-PED-04` ở 8 game nền V3 và lệch hạch toán sổ trần `400 XP/ngày` + `profile.xp` ở `N2/R3/S2/N3/N4`) làm **`R8 = 7.5 < 8.5`** → **CHƯA ĐẠT CỔNG `G7`** cho tới khi vá 2 lỗi `NẶNG` này.

---

## 0. Kết quả Chấm Mù Ảnh Đối Đầu (`KIEM-THU.md §3.2`)

Quy trình: Chụp 80 ảnh `.jpg` trên production `vite preview :4420` (`20 route × {390x844, 1280x800} × {dark, light}`, `--no-loi 1`), trộn cùng 80 ảnh `docs/audit-max/anh-goc` thành 160 ảnh `shuffle-001..160.jpg`, chấm xong toàn bộ `PHIEU-CHAM.md` rồi mới giải mã `key.json`.

| Chỉ số chấm mù (`N = 80 cặp / 160 ảnh`) | Gốc (`anh-goc`) | Mới (`L2 preview :4420`) | Chênh lệch (`Δ = Mới − Gốc`) | Ngưỡng `G7` |
|---|---|---|---|---|
| **R2 · Cảm giác game** | `4.38` | `8.96` | **`+4.58`** | — |
| **R4 · Mật độ & chất lượng hình** | `3.53` | `9.03` | **`+5.49`** | — |
| **R5 · Thứ bậc & bố cục** | `5.48` | `9.03` | **`+3.55`** | — |
| **R6 · Đọc & truy cập** | `6.96` | `9.44` | **`+2.49`** | — |
| **Trung bình chung (4 tiêu chí)** | **`5.09`** | **`9.11`** | **`+4.03`** | **`>= +3.00` (ĐẠT)** |

### So sánh chi tiết theo từng route (4 ảnh/bên)

| Route | Gốc | Mới | `Δ` | Quan sát mù nổi bật |
|---|---:|---:|---:|---|
| `today` | `4.19` | `9.31` | `+5.13` | Gốc có 1 ảnh trắng hoàn toàn (`shuffle-026`, `6.76 KB`) + jargon `FSRS/Placement`; Mới có Hero, Lexi, icon màu Fluent, 4 tab điều hướng. |
| `onboarding` | `5.88` | `9.31` | `+3.44` | Mới thay icon đơn sắc + jargon `SRS/FSRS` bằng Lexi + 6 thẻ icon màu + thanh bên 4 tab. |
| `placement` | `5.91` | `8.88` | `+2.97` | Mới cải thiện rõ độ tương phản nút & Lexi; trên `390×844` lựa chọn A–D tụt dưới fold, trên `1280×800` nút `Câu tiếp theo` sát/hơi chạm mép dưới `800px`. |
| `hub` | `4.81` | `9.13` | `+4.31` | Gốc lặp `12 Chế độ` / `Mốc M1` / nút `Mở`; Mới đủ 6 Khu + 4 Cổng Band + Lexi (hơi mờ khung nền quanh Lexi ở `390 dark`). |
| `stats` | `5.50` | `9.44` | `+3.94` | Mới loại bỏ chữ `FSRS`, thay 4 thẻ Cổng Band + icon màu sắc nét. |
| `library` | `5.31` | `9.31` | `+4.00` | Mới có Sổ Độ Bền 5 tầng + đấu trường Boss N1 + Fluent 3D icon. |
| `portfolio` | `5.34` | `9.16` | `+3.81` | Gốc lộ `docs/07 §6`; Mới sạch jargon, phân cấp 4 thẻ chỉ số + 1 CTA. |
| `settings` | `5.03` | `9.25` | `+4.22` | Gốc dùng select/range mặc định trình duyệt và nhãn `DARK` lệch ở nền sáng; Mới đồng bộ token hoàn chỉnh. |
| `play_v1` | `5.94` | `7.88` | `+1.94` | 3 ảnh Mới đẹp (`8.88–9.00`); `1280x800-light-play_v1` (`shuffle-114`, `4.75`) bị chụp trúng trạng thái loading `"Đang chuẩn bị kho thẻ hôm nay..."` (đo live trên preview tải xong trong `571–1065 ms`). |
| `play_v2` | `4.38` | `9.31` | `+4.94` | Gốc có 1 ảnh trắng (`shuffle-063`) + double `X`; Mới có animation lò rèn + 3 cột gọn. |
| `play_v3` | `5.53` | `9.50` | `+3.97` | Mới thiết kế radar 3 tab + nút cược rõ nét, 0 lỗi tương phản. |
| `play_r1` | `4.56` | `9.25` | `+4.69` | Gốc có 1 ảnh trắng (`shuffle-080`); Mới dùng `Source Serif 4`, thanh cân công lý, nút `Đọc ngược`. |
| `play_r2` | `5.75` | `9.13` | `+3.38` | Gốc double `X` + select mặc định; Mới chia 2 cột biên tập báo, thanh đáy dính. |
| `play_l1` | `5.56` | `9.25` | `+3.69` | Gốc lặp `Bắt đầu`; Mới lưới 2 cột + thanh kéo tuỳ biến + Lexi (lộ nhãn `+2 XP / đúng`, `+5 XP / bẫy`). |
| `play_l2` | `4.25` | `9.50` | `+5.25` | Gốc có 1 ảnh trắng (`shuffle-129`); Mới có thang 10 bậc rõ nét (lộ nhãn `15 XP ×2 · Chuỗi combo trần ×2`). |
| `play_w1` | `4.16` | `9.31` | `+5.16` | Gốc có 1 ảnh trắng (`shuffle-062`) + jargon `Δ band`; Mới gọn 1 CTA (lộ nhãn `+50 XP bài · +20 XP chấm`). |
| `play_w2` | `5.00` | `9.25` | `+4.25` | Gốc lặp 5 nút chính; Mới 1 CTA + hero SVG + charm strip. |
| `play_s1` | `4.88` | `8.50` | `+3.63` | Gốc là màn placeholder `M5`; Mới có micro 3D + 4 mode (nút bắt đầu sát mép dưới `800px`). |
| `play_s2` | `4.88` | `8.69` | `+3.81` | Gốc placeholder `M5`; Mới gọn 3 vòng + pill cược, nhưng trên `390px` pill `"Speaking Fluency · 0 AI nặng"` bị cắt mép phải trong card (`shuffle-012`, `051`). |
| `exam` | `4.88` | `8.94` | `+4.06` | Gốc placeholder `M6`; Mới khóa Tier 0 nền trắng thi máy sạch, đúng đặc tả dù theme hệ thống là `dark`. |

> **Lưu ý kiểm tra chéo:** Toàn bộ `5` ảnh trắng hoàn toàn trong bộ chấm mù (`shuffle-026, 062, 063, 080, 129`, đều `6.76 KB`) thuộc về `docs/audit-max/anh-goc`; bản mới `L2` không có bất kỳ màn trắng nào (`0/80`).

---

## 1. Xác minh tự động, 16 Bất biến (`INV-*`), 18 Chế độ & Hạ tầng

### 1.1. Bảng kết quả các cổng tự động (chạy trực tiếp trên `D:\English-wt\L2`)

| Hạng mục kiểm định | Lệnh / Môi trường | Kết quả đo thực tế | Trạng thái |
|---|---|---|---|
| TypeScript strict | `npx tsc --noEmit -p .` | Exit `0`, `0` lỗi kiểu | ĐẠT |
| Unit & Component tests | `npx vitest run` | `93` file, `890/890` test PASS (`25.84s`) | ĐẠT |
| Dữ liệu & Blind-solve release | `npm run validate:data:release` | `2207/2207` audio từ vựng, `841/841` audio speaking, `177/177` SHA-256, `0` lỗi schema/`INV`/orphan `evidenceSpan` | ĐẠT |
| Asset & Credits | `node scripts/validate/assets_credits.mjs` | `176/176` credited, non-audio `482.74/2048 KB`, non-legacy `523.79/10240 KB`, SFX `54.24/400 KB` | ĐẠT |
| Size budget & Production leaks | `node scripts/qa/size-budget.mjs --strict-leaks` | JS `#/` `160.82 KB` gz (<=250), CSS raw `87.58 KB` (<=130), max lazy `motion` `48.76 KB` gz (<=120), precache `133` file `1312.37 KiB` (<=1500), `0` chuỗi rò dev/test | ĐẠT |
| Màu cứng & Tương phản & Jargon | `qa:colors`, `qa:contrast`, `qa:jargon` | `0` màu cứng (`295` file), `0/144` cặp dưới WCAG (`dark/light/exam`), `0/295` jargon | ĐẠT |
| Đầu màn hình (Fold) | `fold.mjs` (`preview :4420`) | `12/12 PASS` (`390×844` & `375×667` trên `V1, V2, V3, R1, L2, W2`, `0px overflowX`) | ĐẠT |
| Vùng chạm `>= 44px` | `tap-targets.mjs` (`preview :4420`) | `0` phần tử `< 44px` trên `23` route ở cả `360×800` và `1280×800` | ĐẠT |
| Audit UI tự động (`80` lượt) | `audit-ui.mjs` (`preview :4420`, `--no-loi 1`) | `0 CHẶN · 4 NẶNG (J9 ở 4 lượt /exam) · 0 NHẸ` — `J9` trên `/exam` là false positive do công cụ cố định đòi animation cho route game trong khi đặc tả ép `X1` Tier 0 bất động tuyệt đối | ĐẠT (theo spec) |
| CLS thực tế tại `#/` | Playwright `PerformanceObserver` (`preview :4420`) | Desktop `1280×800`: **`0.00099`**; Mobile `390×844`: **`0.00999`** (đều `<= 0.02`) | ĐẠT |
| 17 bộ Playwright E2E | `PW_PORT=5420 PW_CHANNEL=chrome PERF_STRICT=1` | **`125 passed (15.5m)`** (`a11y` Chrome+Mobile, `daily-loop`, `exam-and-planner`, `juice*`, `m1..m4`, `modes-batch4`, `motion`, `offline`, `perf`, `shell-flow`, `speaking-suite`, `v1-srs`); `[G4M-INP]` CPU ×4: `v1=80ms`, `r3-pos=48ms`, `n1-diag=80ms`, `n2-step1=64ms` (`<=200ms`) | ĐẠT |

### 1.2. Đối chiếu 16 Bất biến cứng (`INV-*`) & Kiến trúc toàn sản phẩm

| Nhóm | Trạng thái | Bằng chứng xác minh & lỗ hổng phát hiện |
|---|---|---|
| **`INV-PED-01`** | ĐẠT | `X1` (`x1.test.tsx`, `exam-and-planner.spec.ts`) chỉ ghi Band & xét BandGate cho `GOLD_CAMBRIDGE` lần đầu chưa xem đáp án; `StatsScreen.tsx:324-325` bật `strictGoldFirstAttempt: true, allowPlacementFallback: false`. |
| **`INV-PED-02`** | ĐẠT | `postcheck.ts:687-703` chặn `allowBandEvidence` nếu `< 3` trích dẫn xác minh hoặc `> 50%` trích dẫn sai; `postcheck.ts:125-177` bắt `>= 60%` trùng n-gram Speaking; `bandGate.ts:489-545` lấy `lowerBound` vào BandGate. |
| **`INV-PED-03`** | ĐẠT | `W1EssayLab.tsx:1430-1474` & `GradingPanel.tsx:1477-1561` khóa Giai đoạn 2 tới khi nộp Draft 2 (`writing_rewrite_delta`) hoặc mở vội `0 XP`. |
| **`INV-PED-04`** | **KHÔNG ĐẠT (2 NẶNG)** | Xem chi tiết Mục 2: (1) 8 game nền V3 (`V1, V2, V3, R1, R2, L1, L2, W2`) vẫn lưu XP câu/combo/phiên/bùa vào `profile.xp` qua `attemptRepo`; (2) `N2` không cộng `profile.xp`, còn `R3/S2/N3/N4` ghi KV trước khi qua `attemptRepo` gây trừ 2 lần hạn mức `400 XP/ngày`. |
| **`INV-PED-05`** | ĐẠT | `core/boss/engine.ts:259-384` + `N1ErrorBoss.tsx:958-984`: đánh hết máu ở N1 chỉ `stunned`; chỉ `defeated (+150 XP)` sau 3 bài `W1/S1` thật sạch lỗi liên tiếp (`W1EssayLab.tsx:1592`, `S1MockExaminer.tsx:1339`). |
| **`INV-DATA-01/02`** | ĐẠT | `validate:data:release` 100% blind-solve, 0 câu câm, 0 `evidenceSpan` mồ côi; `listeningAnswer` (88 test) & `readingAnswer` (14 test) PASS. |
| **`INV-PERF-01`** | ĐẠT | JS `160.82 KB gz`, CSS `87.58 KB`, lazy max `48.76 KB gz`, precache `1312.37 KiB`, `CLS <= 0.01`, `INP 48–80 ms` (`CPU ×4`), `DelayedFallback delayMs={150}` (`routes.tsx:147`), `fxCanvas.ts:116` báo `reportFrameSample` tự hạ Tier 0–3, `surfaceLint.ts` pure TS 0 WASM. |
| **`INV-UI-01`** | ĐẠT (1 NHẸ) | `qa:jargon = 0`, `qa:colors = 0`, `qa:contrast = 0`, `fold 12/12`, `tap-targets 0/23`, `ErrorBoundary.tsx:61` chống tràn bằng `break-all`. Chỉ có `NHẸ` ở `S2ThreeSecondRule.tsx:560` cắt mép phải pill trên `390px`. |
| **`INV-PRIV-01`** | ĐẠT | `git status` sạch file cá nhân; `vite.config.ts` (`base: '/'`, CSP `'self'` không `'wasm-unsafe-eval'`, Workbox chặn `302/opaqueredirect/text/html`, `.m4a` `rangeRequests: true`), `functions/vault/[[path]].ts` (chặn `..`/`\`/`\0`, `Range 206`, `X-Robots-Tag: noindex, nofollow, noarchive`), `wrangler.toml` (`VAULT_BUCKET`), `public/_headers`, `HUONG-DAN-CLOUDFLARE-PRIVATE.md` khớp thiết kế. |
| **18 chế độ × 6 Khu & Shell** | ĐẠT | Đủ `v1..v3, l1..l2, r1..r3, w1..w2, s1..s2, x1, n1..n5` (`ready`), `Today v2` (`Busy Day`, `Deep Fork`, `Paraphrase Puzzle`, `icsReminder`), 4 tab nav (`Hôm nay`, `Sảnh 6 Khu`, `Hồ sơ`, `Cài đặt` + 3 subtab `Stats/Library/Portfolio`), BYOD `.lexpack` (`shardLoader` + `lexpackImporter`), 4 Giấy đọc (`PassageView.tsx` cho R1/R3/X1/Placement/Ngược & `N4InputGarden.tsx` — riêng `R2` chưa có nút đổi 4 giấy), 8 trạng thái UI (`ErrorBoundary` + `ScreenErrorState` + `DelayedFallback` + `EmptyState` + `audio_missing` + `offlinePack` + `backupReminder` + `Exam Tier 0`). |

---

## 2. Danh sách Lỗi & Bằng chứng Mã nguồn (`file:line`)

| Mã | Mức | Vị trí (`file:line`) | Mô tả bằng chứng & tác động |
|---|---|---|---|
| `L-01` | **`NẶNG`** | `src/core/storage/repos/attemptRepo.ts:265-272, 530-541`; `src/games/l1-trap-detector/L1TrapDetector.tsx:636-644` (`l1/engine.ts:1907`); `src/games/l2-dictation-ladder/L2DictationLadder.tsx:1093-1111` (`l2/engine.ts:1872`); `src/games/v1-daily-run/V1DailyRun.tsx:376` (`v1/engine.ts:3771`); `src/games/v2-collocation-forge/V2CollocationForge.tsx:311` (`v2/engine.ts:1993`); `src/games/v3-paraphrase-radar/V3ParaphraseRadar.tsx:259` (`v3/engine.ts:1027`); `src/games/r1-tfng-judge/R1TfngJudge.tsx:879`; `src/games/r2-headline-editor/R2HeadlineEditor.tsx:913`; `src/games/w2-writing-sprints/W2WritingSprints.tsx:855` | **8/18 game nền V3 vi phạm `INV-PED-04`:** Toàn bộ đều gán `attempt.xp` bằng điểm từng câu + hệ số combo (`15 × combo` ở L2/W2, `×1.5` ở V3) + thưởng hoàn thành phiên (`+20/+40/+50 XP`) + XP Bùa rồi truyền vào `attemptRepo.saveSession`/`finalize`, khiến `profile.xp` vẫn nhận XP cày thường xuyên ngày thay vì `0 XP`. Đáng chú ý `computeL1MasteryXpAward` (`l1/engine.ts:2017`) và `computeL2MasteryXpAward` (`l2/engine.ts:1503`) đã viết và qua test `phase4c.test.ts` nhưng chưa hề được gọi trong `.tsx` thật. |
| `L-02` | **`NẶNG`** | `src/games/n2-overview-forge/N2OverviewForge.tsx:218-241`; `src/games/r3-gap-filler/R3GapFiller.tsx:217-230` (`r3/engine.ts:33`); `src/games/s2-3-second-rule/S2ThreeSecondRule.tsx:287-295` (`s2/engine.ts:513-520`); `src/games/n3-back-translation/N3BackTranslation.tsx:348-381` (`n3/engine.ts:567,605`); `src/games/n4-input-garden/N4InputGarden.tsx:463-487` (`n4/engine.ts:533,569`); `src/games/l1-trap-detector/L1TrapDetector.tsx:777,782`; `src/games/l2-dictation-ladder/L2DictationLadder.tsx:1273-1274`; `src/games/w1-essay-lab/W1EssayLab.tsx:701,1819` | **Lệch sổ trần `400 XP/ngày` & đồng bộ `profile.xp` + copy mâu thuẫn:** (a) `N2` ghi KV `mastery_xp_daily_*` nhưng không gọi `attemptRepo` hay `profileRepo.update` → mất hẳn `+30 XP` khỏi `profile.xp`; (b) `R3, S2, N3, N4` ghi KV trước rồi mới gọi `attemptRepo.saveSession({ xp })`, khiến `claimDailyMasteryXpInDb` đọc lại số đã cộng → trừ **2 lần** hạn mức ngày và trả `0 XP` vào `profile.xp` nếu chạm trần `400`; (c) `N2/N3/N4/R3` chỉ đọc `mastery_xp_daily_*` còn `S1` (`s1/engine.ts:2080-2087`) chỉ ghi `daily_mastery_xp_v1`; (d) `W1:1819` vẫn ghi `+50 XP bài · +20 XP chấm`, `L1` ghi `+2/+5 XP`, `L2` ghi `15 XP ×2` dù Mastery XP quy định khác (`W1:701` có nhánh fallback cộng thẳng ngoài `claimDailyMasteryXpInDb` dù hiện không được gọi). |
| `L-03` | `NHẸ` | `src/games/s2-3-second-rule/S2ThreeSecondRule.tsx:555-574` | Ở `390×844`, hàng `<div className="flex items-center gap-2.5">` (dòng 560) thiếu `flex-wrap` và `min-w-0`, làm pill `"Speaking Fluency · 0 AI nặng"` bị cắt nhẹ mép phải bên trong card (`overflow-x-hidden` che mất nên script tự động không bắt). |
| `L-04` | `NHẸ` | `src/features/placement/PlacementScreen.tsx` & ảnh `shuffle-027/075/095/158` | Trên `390×844`, khối hero + lưới 6 thẻ đẩy 4 lựa chọn A–D xuống dưới fold; trên `1280×800`, nút `Câu tiếp theo` ở mép dưới `800px`. |
| `L-05` | `NHẸ` | `src/games/r2-headline-editor/R2HeadlineEditor.tsx` | Đọc đoạn văn qua `Highlighter` riêng nên chưa có thanh chọn **4 Chế độ Giấy đọc** như `R1/R3/X1/Placement` (`PassageView.tsx`) và `N4`. |
| `L-06` | `NHẸ` | `src/games/v1-daily-run/V1DailyRun.tsx` & `src/app/App.tsx` | (a) `V1` tải kho thẻ/empty state mất ~`571–1065 ms` trên bản build nên `audit-ui` có 1 lượt (`1280 light`) chụp trúng thẻ loading; (b) Shell chưa có pill trạng thái mạng offline toàn cục khi đang mở app mà mất mạng (chỉ có SW cache + `offlinePack` ở Cài đặt). |

---

## 3. Chấm điểm Rubric 10 Tiêu Chí Có Trọng Số (`KIEM-THU.md §3.1`)

| Tiêu chí | Trọng số | Điểm | Ghi chú trừ điểm / bằng chứng |
|---|---:|---:|---|
| **R1 · Sư phạm IELTS 8.0** | 15% | **9.0** | Mạnh ở `INV-PED-01,02,03,05`, `INV-DATA-01,02`, 18 mode đủ 4 kỹ năng; trừ **`-0.5` (`NẶNG #1`)** vì 8 game nền V3 còn thưởng XP theo câu/combo. |
| **R2 · Cảm giác game** | 15% | **8.9** | Điểm mù R2 `8.96` (`+4.58`), cơ chế chơi rõ nét, hotkeys, Bùa, Balatro tally; trừ nhẹ V1 cold load. |
| **R3 · Juice & phản hồi** | 10% | **9.5** | `juice*` & `motion` PASS 100%, `>= 3` kênh `< 600ms`, `0` rung sai, `0` FX ở Exam Tier 0, Frame-1 `INP 48–80ms` (`CPU ×4`), `fxCanvas` tự hạ Tier. |
| **R4 · Mật độ hình & Lexi** | 10% | **9.0** | Điểm mù R4 `9.03` (`+5.49`), `176/176` asset có credit, `0` màu cứng, Lexi tách khỏi vùng đọc/viết tập trung. |
| **R5 · Thứ bậc & bố cục** | 10% | **8.8** | Điểm mù R5 `9.03` (`+3.55`), `fold 12/12`, `CLS <= 0.01`; trừ nhẹ `S2` clip `390px` & Placement fold. |
| **R6 · Đọc & truy cập** | 10% | **9.5** | Điểm mù R6 `9.44`, `tap-targets 0/23` (`360` & `1280`), `qa:contrast 0/144`, `a11y` Chrome+Mobile PASS, `reduced-motion` `0` anim lặp, 4 Giấy đọc `oklch()`. |
| **R7 · Độ khó thích ứng** | 10% | **9.3** | FSRS-6 + recovery/typo, `sessionLevel`, thang 10 bậc L2, Known-Word Meter N4, trọng số 21 chủ đề + ngày nghỉ. |
| **R8 · Thưởng & tiến bộ** | 5% | **7.5** | BandGate + Boss N1 + Charms + Badges đủ luồng, nhưng trừ **`-1.0` (`NẶNG #1` & `NẶNG #2`)** vì 8 game V3 còn cộng XP thường, `N2` không cộng `profile.xp`, và `R3/S2/N3/N4` trừ 2 lần trần `400 XP/ngày`. |
| **R9 · Vòng lặp hằng ngày** | 10% | **9.3** | `Today v2` đầy đủ (`Hero CTA`, `Enter`, `Busy Day`, `Deep Fork`, `Paraphrase Puzzle`, `4 Strands`, `Boss Banner`, `.ics`, `04:00` reset). |
| **R10 · Nhất quán & tin cậy** | 5% | **8.5** | `0` jargon, `0` leak, `offline` 6/6 PASS, Cloudflare Vault/Range/Headers chuẩn; trừ **`-0.5` (`NẶNG #2`)** vì lệch sổ KV giữa các game & copy XP lobby sai với thực tế. |
| **TỔNG CÓ TRỌNG SỐ** | **100%** | **`9.03`** | **CHƯA ĐẠT CỔNG `G7`** (cần `0 NẶNG` & mọi tiêu chí `>= 8.5`; hiện còn **`2 NẶNG`** & **`R8 = 7.5`**). |

### Hướng khắc phục tối thiểu để qua Gate `G7`
1. **Nối `awardMasteryXp` & thống nhất 1 sổ trần `claimDailyMasteryXpInDb` cho cả 18 chế độ:** Chuyển `attempt.xp` của `V1, V2, V3, R1, R2, L1, L2, W2` sang Mastery XP (dùng `computeL1MasteryXpAward` / `computeL2MasteryXpAward` hoặc `0 XP` cho phiên thường); gỡ bước ghi KV trước ở `R3, S2, N3, N4` để không bị `attemptRepo` trừ 2 lần; nối `N2` qua `claimDailyMasteryXpInDb` + `profileRepo.update`; đồng bộ `N2/N3/N4/R3/S1` cùng đọc `readDailyMasteryXpEarnedInDb`; cập nhật lại copy XP ở lobby `L1, L2, W1, W2` (và bỏ fallback `W1:701`).
2. **Sửa nhanh `NHẸ` UI (`S2`):** Thêm `flex-wrap min-w-0` ở `S2ThreeSecondRule.tsx:560` để pill không bị cắt trên `390px`.
