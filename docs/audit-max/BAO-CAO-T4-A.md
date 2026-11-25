# BÁO CÁO · T4-A (Chặng 1 G3 ĐẠT · Chặng 2 + Fixer Vòng 1: V2, V3, R1, R2)

- **Nhánh / worktree:** `audit-max/T4-A` (`D:\English-wt\T4-A`, nền `master` `06724e6`).
- **Phạm vi file độc quyền đã sửa:** `src/games/v1-daily-run/**` (Chặng 1), `src/games/v2-collocation-forge/**`, `src/games/v3-paraphrase-radar/**`, `src/games/r1-tfng-judge/**`, `src/games/r2-headline-editor/**`, `src/games/_shared/PassageView.tsx`, `src/design/components/Highlighter.tsx`, `e2e/juice.spec.ts`, `docs/audit-max/{KE-HOACH,BAO-CAO}-T4-A.md`, `docs/audit-max/HANDOFF.md`, `docs/audit-max/anh-sau/T4-A/**`. Không sửa file ngoài quyền (`SR-01`, `SR-05`).

## 1. Tóm tắt Chặng 1 (Cổng G3 · V1 Daily Run + Recap V1 — ĐÃ ĐẠT trên `master`)
- `v1-node` top ở `390×844`: `356 px → 78 px` (HUD mobile `20 px`, đáp án 2 bottom `341 px ≤ 667 px`, `0 px` tràn ngang); tải ban đầu chuyển từ `words.json` (`4 478,3 KB`) sang `words.core.json` (`521,1 KB`) + nạp lười `words.detail.json`; thêm Ngã ba run, Luật Boss V1, trần combo `×2`, lật 3D WebKit-safe `<LiveCard>`, `RecapScreen` Balatro, 7/7 test E2E V1 xanh (`e2e/juice.spec.ts`).

## 2. Chặng 2 + Fixer Vòng 1 (V2 · V3 · R1 · R2)

### Bảo toàn 100% chức năng cũ (`SR-80`/`SR-90`) & nâng cấp đã thực hiện
- **V2 (`v2-collocation-forge`):**
  - Juice `useFxTier` E0→E3, ≥ 3 kênh ở Nung/Đập/Tôi/Sprint (đúng: hạt + SFX theo combo + `numberPop` `+XP` + haptic; sai: lắc thẻ ±6 px / 300 ms, 0 hạt, không rung `body` `L-7`).
  - Kinh tế XP (`01 §5`): trần combo `×2` (`1 / 1,5 / 2`), `FORGE_COMPLETE_BONUS = 20`, Recap đọc `state.maxCombo` và `examMode={isExam}`, nhãn Sprint `+10 × combo (tối đa ×2)`.
  - Tải nhanh `data/vocab/words.core.json` (`521 KB`) cục bộ trong `v2-collocation-forge/loader.ts` (dự phòng `words.json`) → 0 lần chụp `<Skeleton>` ở `audit-ui`; tín hiệu sống `J9` bằng CSS `@keyframes` trên huy hiệu `v2.webp` (0 flake ở `430×932`/`820×1180`, không làm rung nút bấm).
  - Bố cục mobile `375/390`: bỏ padding kép trong `<LiveCard>`, bỏ `truncate` cắt nghĩa, wrap nút `Về Lò rèn` (`overflowX = 0`), bổ sung dải **Lò gợi ý** 3 chủ đề (`IMPACT / EFFECT / INFLUENCE`) + CTA chính `"Vào kiểm tra nhận diện (Enter)"` nằm tại `bottom = 720 px ≤ 844 px` (và `≤ 667 px` ở `375×667`).
- **V3 (`v3-paraphrase-radar`):**
  - Juice `useFxTier` E0→E3, mở nền vùng paraphrase 350 ms tách khỏi chữ (`SR-45`) + `highlight` SFX và `+XP` lệch 80 ms + 10 hạt (`03 §3 #11`), sai lắc thẻ ±6 px + dịu sáng 150 ms (`L-7`, 0 hạt).
  - Đặt cược `"Chắc ×1,5 (1)"` / `"Thử ×1 (2)"` (`min-h-[44px]`, phím `1`/`2`, tắt Exam, `01 §6.3`); trần combo `×2`; bỏ `(L4)`/`(Decoys)`, bổ sung dòng `"Lần sau để ý:"` (`PP-03`); đoạn văn sau khoá cuộn gọn để phản hồi + nút `"Lượt tiếp (Enter)"` nằm tại `bottom = 687 px ≤ 844 px`.
- **R1 (`r1-tfng-judge`, `PassageView.tsx`, `Highlighter.tsx`):**
  - `isExam` tính theo cả `activeMode === 'passage_exam'` (`B7/SR-24`, truyền `examMode={isExam}` vào `RecapScreen`); `PassageView` sạch 0 chuyển động trên chữ (`J3`, 0 Lexi `J10`), đổi `"Glossary"` → `"Từ vựng"` và nhãn bẫy dùng thuần Việt `READING_TRAP_LABELS_VI`.
  - Con dấu đỏ `"CHUẨN"` (`data-testid="r1-chuan-stamp"`, xoay `-8°`, đếm cả `NOT GIVEN` chuẩn; đạt 5 liên tiếp hiện `"Phán quyết sắc bén"`), neo 4 tia sáng + `highlight` 80 ms + `+XP` vào `statementCardRef` luôn mount, sai lắc thẻ ±6 px + dịu sáng 150 ms.
  - `Highlighter.tsx` dùng `caretPositionFromPoint` / `caretRangeFromPoint` cho chạm mobile chế độ Chọn câu.
  - Tab `Lời khai` mobile (`375×667` & `390×844`): nhãn mode gọn (`Phán quyết`, `Bài luyện`, `Thi 20p`), ẩn bộ chọn bài khi ở tab `Lời khai`, bỏ padding kép → cả 3 nút `TRUE / FALSE / NOT GIVEN` nằm tại `bottom = 601 px ≤ 667 px`.
- **R2 (`r2-headline-editor`):**
  - **Fix CHẶN Newspaper:** `handleSubmitAllPassage` tăng `revealedParaCount` theo tổng `passage.paragraphs.length` (cách nhau 120 ms + tick tăng cao độ) và đoạn không có câu hỏi luôn `opacity: 1` → 6/6 đoạn đạt `[1, 1, 1, 1, 1, 1]`.
  - **Fix CHẶN Exam (`?mode=exam`):** bọc `<ExamFrame>` (`20:00`, nav 1..N, nút nộp bài), ẩn `+XP`, 0 Lexi, truyền `examMode={isExam}` vào `RecapScreen`.
  - **Fix CHẶN mobile inline feedback:** đưa `data-testid="r2-mobile-inline-feedback"` vào ngay dưới `<Highlighter>` trong đoạn đang làm (`y = 347 px`, `h = 150 px`), bỏ banner cuối trang.
  - Thu gọn mặc định đoạn mở đầu (`line-clamp-2` + nút mở), thuần Việt `HEADING_DISTRACTOR_LABELS_VI` (`Quá rộng so với đoạn`, `Ý chính của đoạn khác`…), `numberPop` khi nộp đoạn, chống trùng `layoutId` desktop/sheet, nút đáy trang báo `variant="secondary"` truyền đủ thống kê vào `onExit`, `mascotSay` khớp số thật.
- **HEX → token (`SR-43`):** đổi toàn bộ màu cứng trong phạm vi `T4-A` sang CSS variable trong `tokens.css`.

## 3. Số đo cổng kiểm chứng (sau Fixer Vòng 1)

| Cổng | Kết quả đo thật |
|---|---|
| `npx tsc --noEmit -p .` | **0 lỗi** |
| `npm test` (Vitest) | **57/57 file · 616/616 test PASS** |
| `npm run validate:data` | **PASS (dev)** — 153/153 asset có nguồn, SFX 54,24 KB / 250 KB |
| `node scripts/qa/hardcoded-colors.mjs` | **0 màu cứng trong phạm vi `T4-A`** (7 chỗ còn lại ở `W1EssayLab.tsx` & `PortfolioScreen.tsx` ngoài `T4-A`) |
| `node scripts/qa/contrast.mjs` | **144/144 cặp tương phản WCAG PASS** (dark 48, light 48, exam 48) |
| `audit-ui.mjs` (`play/v1..play/r2`, 7 khung × 2 theme = 70 lượt) | **`0 CHẶN · 0 NẶNG · 0 NHẸ`** (`colorIcons = 5–7`, `mascots = 0` trên V2–R2 ở mọi khung `375..1366`) |
| E2E (`PW_PORT=5271 PW_PREVIEW_PORT=4201 PW_CHANNEL=chrome`) | **22/22 chạy PASS** (`m1`: 2/2 · `m2`: 2/2 · `juice`: 18/18; kiểm `boundingBox` V2/V3/R1, 6 đoạn R2 `opacity = 1`, R2 `?mode=exam`; 0 `skip` mới, giữ 3 `fixme` ngoài quyền) |
| `npx vite build && node scripts/qa/size-budget.mjs` | **JS #/ 214,9 KB gzip** (≤ 250) · **CSS 73,37 KB** (≤ 130) · **V1 39,11 / V2 20,49 / V3 12,82 / R1 19,55 / R2 15,77 KB gzip** · **Precache 1 363,06 KiB** (≤ 1 500) · **0 vượt · 0 rò** |

## 4. Quyết định kỹ thuật
- Trần combo V2 & V3 đồng bộ `×2` (`1 / 1,5 / 2`) theo `01-GAME §5`; cập nhật unit test `v2/engine.t2a.test.ts` & `v3/engine.t2a.test.ts`.
- V2 nạp `words.core.json` ngay trong `v2-collocation-forge/loader.ts` (không đụng `_shared/vocabLoaders.ts` của `T4-C`).
- Tín hiệu sống `J9` cho V2, V3, R1, R2 dùng CSS `@keyframes` trên huy hiệu game Fluent 3D (`32×32 px`, transform-only, ngoài vùng chữ `J3`, tắt khi Exam/`reduced`).
- 3 dòng `test.fixme` cuối `e2e/juice.spec.ts` (`lên cấp`, `nhận huy hiệu`, `xong việc trong ngày`) thuộc màn Hôm nay / Thống kê ngoài quyền `T4-A`, ghi sang `HANDOFF.md` cho `T4-C`.

## 5. Vòng Fixer 2 (Reviewer A + B → đóng thêm 5 CHẶN, 4 NẶNG)

| Lỗi | Mã | Mức | Hành động |
|---|---|---|---|
| R2 `375×667` Đoạn B ngoài fold | REVIEW-B #1 | CHẶN | `hidden sm:block` trên đoạn mở đầu mobile |
| V3 `375×667` nút "Lượt tiếp" ngoài fold | REVIEW-B #2 | CHẶN | Flex-col + `shrink-0` trên nút |
| V2 `375×667` nút "Kiểm tra" ngoài fold | REVIEW-B #3 | CHẶN | Flex-col + `max-h-[42vh] overflow-y-auto` trên choices |
| D3 `×` Bỏ chọn tít R2 `< 44 px` | REVIEW-B #5 | CHẶN | `min-w-[44px] min-h-[44px]` |
| D3 `×` Xoá vật chứng R1 `< 44 px` | REVIEW-B #4 | CHẶN | `min-w-[44px] min-h-[44px]` |
| D7 R2 thuật ngữ `FSRS` | REVIEW-B #6 | NẶNG | Đổi thành "Đã lưu câu này vào lịch ôn tập hằng ngày." |
| D7 R1 loại câu hỏi tiếng Anh thô | REVIEW-B #7 | NẶNG | Ánh xạ `tfng`/`ynng`/… → nhãn thuần Việt |
| Bo góc `overflow-hidden` PassageView | REVIEW-B #9 | NẶNG | `overflow-hidden` ở `<section>` PassageView |
| `onExit` R1 XP truyền khi Exam | REVIEW-B NHẸ | NẶNG→NHẸ | `xp: isExam ? 0 : judgeState.totalXp` |
| E2E `juice.spec.ts:423` SFX flake | REVIEW-A #1 | NẶNG | `expect.poll` 3 000 ms |
| `comboMultiplier` thiếu ở V2/V3 Recap | REVIEW-B NHẸ | NHẸ | Thêm `comboMultiplier` vào RecapScreen call |
| `whitespace-nowrap` nhãn cược V3 | REVIEW-A #5 | NHẸ | `<span className="whitespace-nowrap">` |

**Số đo cổng kiểm chứng (Fixer Vòng 2):**

| Cổng | Kết quả |
|---|---|
| `npx tsc --noEmit -p .` | **0 lỗi** |
| `npm test` | **57/57 file · 616/616 PASS** |
| `validate:data` | **PASS (dev)** |
| `hardcoded-colors.mjs` | **0 màu cứng trong phạm vi T4-A** |
| `audit-ui.mjs` (70 lượt, `--force`) | **0 CHẶN · 0 NẶNG · 0 NHẸ** |
| E2E (`PW_PORT=5271 PW_PREVIEW_PORT=4201`) | **22/22 PASS** · 3 fixme giữ nguyên |
| `vite build && size-budget.mjs` | **JS 214,91 KB gzip · CSS 73,51 KB · Precache 1 363,2 KiB · 0 vượt · 0 rò** |

## 6. Bằng chứng ảnh & video (`docs/audit-max/anh-sau/T4-A/`)
- 70 ảnh `audit-ui` (`play/v1..play/r2` × 7 khung × 2 theme) + `report.json` + `BAO-CAO.md`.
- Ảnh xác minh Fixer Vòng 1: `fix1-v2-390-{nung,sprint}.png`, `fix1-v3-390-locked.png`, `fix1-r1-375-loikhai.png`, `fix1-r1-390-feedback.png`, `fix1-r2-390-{initial,inline-fb}.png`, `fix1-r2-1280-{newspaper,exam}.png`.
- Ảnh & video demo Chặng 1–2: `390x844-v1-demo.webm`, `390x844-t4a-v2r2-demo.webm`.
