# REVIEW GS3 (hậu kiểm) + GS4 — master (587e24d / gộp f6e76c0)
- **Phán quyết:** **CHẶN GS3 + GS4**

| Hạng mục | Kết quả | Số đo thật |
|---|---|---|
| Tĩnh & Unit | PASS | `tsc` 0 lỗi · `vitest` 120/120 file, 1048/1048 PASS |
| QA (7 script + fold) | PASS | `contrast` 503/0 · `colors` 0/0 · `jargon` 0 · `skin-contract` 0/0 · `font-glyph` 0 · `juice` 0 (6 allow) · `calm-zone` 0 · `qa:fold` 12/12 (`top<=80px`) |
| Build & Budget | PASS | `vite build` 145 entries · precache `1446.65 KiB` (<=1500) · JS `182.21 KB` · CSS `99.42 KB` · lazy max `48.74 KB` · 0 leaks |
| Soi mã 80/20 | ĐẠT | `ExamFrame` đồng bộ `examLock`, 0 `data-theme="exam"` cứng · `PassageView` có `data-ui="passage"`, 4 giấy inline thắng · `V1DailyRun` giữ `<Flame />`, 0 `lexi-idle-breathe` |
| E2E Xanh | 114/121 | `a11y` 40/40 · `juice-bus` 2/2 · `motion` 10/10 · `juice` 24/24 · `daily-loop` 7/7 · `shell-flow` 10/10 · `speaking-suite` 6/6 · `m1..m4` 9/9 · `exam-and-planner` 3/4 · `juice-listening` 2/4 · `juice-writing` 1/4 · `skin-perf` 0/1 |

- **[CHẶN GS3] `e2e/skin-perf.spec.ts:108`:** chạy gộp `over33Pct = 6.21%` (> `5%`); chạy lẻ `answerLong100To150 = 2` (> `1`).
- **[CHẶN GS4] `e2e/exam-and-planner.spec.ts:580`:** `#/settings` ở `375×667` tràn ngang `14px` (> `0`).
- **[CHẶN GS4] `e2e/juice-listening.spec.ts:153,278`:** L1 thiếu `popTexts` `+5 XP` & `highlight` SFX; L2 thiếu `popTexts` `XP` (`81ecef3` gỡ `numberPop` sang `reportAnswer`, `execute.ts` chưa bắn pop/highlight).
- **[CHẶN GS4] `e2e/juice-writing.spec.ts:181,257,306`:** W1 Training & W2 `peakParticles = 0` (`PlayScreen.tsx:300` gắn `calm={isReadingRoute}` lên toàn `<main data-ui="stage">`, `execute.ts:491` chặn hạt); W1 Exam `w1-writing-workspace` mất `data-theme="exam"` (`PlayStage.tsx:35-44` đổi `SlotHost`↔`defaultStage` làm remount `W1EssayLab`, reset `essayMode`).
