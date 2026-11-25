# BÁO CÁO · T4-A (Chặng 1 G3 ĐẠT · Chặng 2 + Fixer Vòng 1–3: V1, V2, V3, R1, R2)

- **Nhánh / worktree:** `audit-max/T4-A` (`D:\English-wt\T4-A`, nền `master` `06724e6`).
- **Phạm vi file độc quyền đã sửa:** `src/games/v1-daily-run/**`, `src/games/v2-collocation-forge/**`, `src/games/v3-paraphrase-radar/**`, `src/games/r1-tfng-judge/**`, `src/games/r2-headline-editor/**`, `src/games/_shared/PassageView.tsx`, `src/design/components/Highlighter.tsx`, `e2e/juice.spec.ts`, `docs/audit-max/{KE-HOACH,BAO-CAO}-T4-A.md`, `docs/audit-max/HANDOFF.md`, `docs/audit-max/anh-sau/T4-A/**`. Không sửa file ngoài quyền (`SR-01`, `SR-05`).

## 1. Tóm tắt Chặng 1 (Cổng G3 · V1 Daily Run + Recap V1 — ĐÃ ĐẠT trên `master`)
- `v1-node` top ở `390×844`: `356 px → 78 px` (HUD mobile `20 px`, đáp án 2 bottom `341 px ≤ 667 px`, `0 px` tràn ngang); nạp `words.core.json` (`521,1 KB`) + nạp lười `words.detail.json`; Ngã ba run, Luật Boss V1, trần combo `×2`, lật 3D WebKit-safe `<LiveCard>`, `RecapScreen` Balatro, 7/7 test E2E V1 xanh.

## 2. Chặng 2 & Fixer Vòng 1–2 (Tóm lược)
- **V2 (`v2-collocation-forge`):** `useFxTier` E0→E3, ≥ 3 kênh ở Nung/Đập/Tôi/Sprint (sai lắc ±6 px / 300 ms, 0 hạt `L-7`), trần combo `×2`, thưởng lò `20 XP`, nạp nhanh `words.core.json`, dải **3 Lò gợi ý**, `J9` CSS `@keyframes` trên `v2.webp`.
- **V3 (`v3-paraphrase-radar`):** `useFxTier` E0→E3, mở nền paraphrase 350 ms tách chữ (`SR-45`) + `highlight` lệch 80 ms + 10 hạt, Đặt cược `"Chắc ×1,5 (1)"` / `"Thử ×1 (2)"` (tắt Exam), trần combo `×2`, `"Lần sau để ý:"` (`PP-03`).
- **R1 (`r1-tfng-judge`, `PassageView.tsx`, `Highlighter.tsx`):** `isExam` tính cả `passage_exam` (`B7/SR-24`), `PassageView` sạch `J3`/`J10`, Con dấu đỏ `"CHUẨN"` (`-8°`, 5 liên tiếp `"Phán quyết sắc bén"`), `caretPositionFromPoint` mobile, tab `Lời khai` 3 nút phán quyết gọn trong `375×667`.
- **R2 (`r2-headline-editor`):** Bọc `<ExamFrame>` cho `?mode=exam`, lật nhịp 120 ms đủ 6/6 đoạn (`opacity = 1`), feedback mobile nội tuyến trong đoạn đang làm, thu gọn đoạn mở đầu, thuần Việt `HEADING_DISTRACTOR_LABELS_VI`.
- **HEX → token (`SR-43`):** đổi toàn bộ màu cứng trong phạm vi `T4-A` sang CSS variable trong `tokens.css`.
- **Fixer Vòng 2:** đóng các lỗi `D3` nút `×` (`≥ 44 px`), `D7` bỏ chữ `FSRS`/nhãn tiếng Anh thô, `overflow-hidden` `PassageView`, `expect.poll` SFX E2E, `comboMultiplier` Recap.

## 3. Vòng Fixer 3 (Đóng toàn bộ CHẶN / NẶNG / NHẸ từ Reviewer A & B)

| Hạng mục | Phạm vi | Thay đổi đã thực hiện & kết quả đo |
|---|---|---|
| **V1 auto-advance** | `v1-daily-run/engine.ts`, `V1DailyRun.tsx` | Hạ `autoAdvanceMs` đáp án đúng `800 → 550 ms` (fallback `850 ms`) để chuyển câu dưới `1,2 s` (`J2`) ổn định cả khi chạy song song |
| **R1 Exam & SRS không thẻ mồ côi** | `r1-tfng-judge/engine.ts`, `R1TfngJudge.tsx`, `engine.test.ts` | `submitPassageSession` đặt `xp = 0`, `0 retryCards`, `0 producedItems` ở Exam & Retry; Passage Training sinh đủ cặp `producedItems + retryCards` → `upsertWithCard` trước `saveSession` (`0` thẻ mồ côi IDB); nối `createPassageRetrySession` (`≤ 5` câu sai, `0 XP`) vào Recap |
| **R1 Juice nhánh `lucky`, Mobile, D3/D4/D7** | `R1TfngJudge.tsx`, `Highlighter.tsx`, `PassageView.tsx` | Bật `sfxEngine.setExamMode(isExam)` + `{ examMode }` mọi `playSfx`; bổ sung `haptic` + `numberPop` + viền `--color-partial` cho nhánh `lucky`; dải `r1-mobile-docket-strip` trên tab Bài đọc (`390×844`); chữ lời khai `text-[17px] sm:text-xl` (`D4`) + `line-clamp-2` không xung đột `block`; đổi checkbox sang `role="switch"` (`min-h-[44px]`); nâng 5 nút `Highlighter` Exam & chip `Q1..Q14` / `+ Ôn tập` lên `≥ 44×44 px`, input `16 px`; Việt hoá đủ 15 `READING_QTYPE_LABELS_VI` & `READING_TRAP_LABELS_VI`, bỏ `<code>{itemId}</code>`/`PASSAGE TRAINING`/`Chuột phải`; `useFxTier` cho `Highlighter`; `"Phán quyết sắc bén"` đặt nội tuyến trong `statementCardRef` |
| **R2 Mobile `375×667`, Desktop `1180/1280`, Exam & hộp đen** | `R2HeadlineEditor.tsx` | `sfxEngine.setExamMode(isExam)`; chia Masthead 2 hàng gọn (`0` đè Pill/Mode ở `1180×820` & `1280×800`, CTA bottom `796 ≤ 800`); ẩn đoạn mở đầu mặc định `< 640 px` kèm nút `"Đọc đoạn A"` → đoạn đang làm `top = 184 px ≤ 190 px`, `11` dòng đọc trên `375×667`; chuyển `r2-mobile-inline-feedback` lên đầu đoạn và tắt `layoutId` khi đã có `res` (xoá hộp trống `95 px`, `printedOpacity ≥ 0,91`); Exam bỏ thanh `fixed bottom-0` đè `ExamFrame`, thêm nút `Kho tít` trên toolbar, thay `check.webp` bằng `bookmark.webp`; tương phản cao cho nút disabled; `mascotSay` khớp số thật |
| **V3 Đặt cược, `375×667` & thẩm mỹ Radar** | `v3-paraphrase-radar/engine.ts`, `V3ParaphraseRadar.tsx`, `engine.test.ts` | `sfxEngine.setExamMode(isExam)`; `submitV3Round` phân biệt `"Chắc ×1,5"` sai → `combo = 0` vs `"Thử ×1"` sai → giữ `Math.floor(combo / 2)`; bỏ `keyword_echo`/`IoU`/`Bậc {n}` → `"bẫy lặp từ khoá"`/`"khớp"`/`Band ≈ x.x`; chữ đoạn đọc `17 px`; phản hồi sau khoá cuộn gọn + `"Lượt tiếp"` `bottom = 580–600 px ≤ 655 px`; nâng cấp thanh tiến trình 12 chấm + vòm Radar `116×58` không cắt mép |
| **V2 `375×667` / `1280×800`, Nung Quiz juice & D3/D4/D7** | `V2CollocationForge.tsx` | `sfxEngine.setExamMode(isExam)`; thay `Level 7+`/`+40 XP` cứng bằng `Band ≥ 7.0`/`V2_XP.FORGE_COMPLETE_BONUS` (`+20`); bỏ lặp chữ `Combo` Recap; thêm `"Lần sau để ý:"` ở Nung/Đập/Tôi/Sprint; thay 3 `<input type="checkbox">` Tự viết bằng `role="switch"`; lưới `lg:grid-cols-3` đưa CTA desktop về `bottom = 684 px ≤ 800 px`; 3 nút `Lò gợi ý` có icon 3D nằm gọn 1 hàng (`12 px`, `≥ 44 px`, CTA `375×667` trong fold); Nung Quiz có header gọn `40 px` + `v2-forge-float` + `nungQuizCardRef`/`nungQuizControls` lắc & tia sáng trên phần tử hiển thị (`≥ 3` kênh, chữ `17 px`, CTA `bottom = 653 px ≤ 655 px`) |

## 4. Số đo cổng kiểm chứng (bản chốt sau Fixer Vòng 3)

| Cổng | Kết quả đo thật |
|---|---|
| `npx tsc --noEmit -p .` | **0 lỗi** |
| `npm test` (Vitest) | **57/57 file · 618/618 test PASS** (+2 test mới R1 Exam/Retry & V3 phân biệt cược Chắc/Thử) |
| `npm run validate:data` | **PASS (dev)** — 153/153 asset có nguồn, SFX `54,24 KB / 250 KB` |
| `node scripts/qa/hardcoded-colors.mjs` | **0 màu cứng trong phạm vi `T4-A`** (7 chỗ ngoài quyền ở `PortfolioScreen.tsx` & `W1EssayLab.tsx`) |
| `node scripts/qa/contrast.mjs` | **144/144 cặp WCAG PASS** (dark 48, light 48, exam 48) |
| Kiểm tra DOM/IDB thực (`verify-t4a-v3.mjs`, 16 hạng mục) | **16/16 PASS · 0 FAIL** (R1 Exam `xp=0` & `0` thẻ; R1 Passage Training `0` thẻ mồ côi `6/6`; R1 `375×667` `fontSize=17`, 3 nút `maxBottom=639`; R2 `375×667` `activeTop=184`, `11` dòng, `printedOpacity=0,91`; R2 `1180/1280` `overlap=false`, `ctaBottom=816/796`; V2 `1280` `684`, `375` Nung Quiz `btnBottom=653` `17px`; V3 `375` `lockBottom=544`, post-lock `600`, `0` jargon) |
| `audit-ui.mjs` (`play/v1..play/r2`, 7 khung × 2 theme = 70 lượt) | **`0 CHẶN · 0 NẶNG · 0 NHẸ`** (0 `D4`, 0 `D3`, 0 `J9`, 0 `overflowX`) |
| E2E (`PW_PORT=5271 PW_PREVIEW_PORT=4201 PW_CHANNEL=chrome`, `m1` + `m2` + `juice`) | **22/22 PASS × 2 lượt liên tiếp** (`3,1 phút` & `2,5 phút`; `m1`: 2/2, `m2`: 2/2, `juice`: 18/18; 0 `skip` mới, giữ 3 `fixme` T4-C) |
| `npx vite build && node scripts/qa/size-budget.mjs` | **JS #/ `214,9 KB` gzip** (≤ 250) · **CSS `74,77 KB`** (≤ 130) · **V1 `39,11` / V2 `22,00` / V3 `13,63` / R1 `21,01` / R2 `16,94` KB gzip** · **Precache `1 364,46 KiB`** (≤ 1 500) · **0 vượt · 0 rò** |

## 5. Quyết định kỹ thuật
- Trần combo V2 & V3 đồng bộ `×2` (`1 / 1,5 / 2`) theo `01-GAME §5`; V2 nạp `words.core.json` cục bộ trong `v2-collocation-forge/loader.ts`.
- Tín hiệu sống `J9` cho V2–R2 dùng CSS `@keyframes` trên huy hiệu game (`transform`-only, ngoài vùng chữ `J3`, tắt khi Exam/`reduced`).
- 3 `test.fixme` cuối `e2e/juice.spec.ts` (`lên cấp`, `nhận huy hiệu`, `xong việc trong ngày`) thuộc màn Hôm nay / Thống kê ngoài quyền `T4-A`, ghi sang `HANDOFF.md` cho `T4-C`.

## 6. Bằng chứng ảnh & video (`docs/audit-max/anh-sau/T4-A/`)
- 70 ảnh `audit-ui` (`play/v1..play/r2` × 7 khung × 2 theme) + `report.json` + `BAO-CAO.md`.
- 12 ảnh xác minh tương tác Fixer Vòng 3: `fix3-r1-{390-initial,375-loikhai,375-feedback}.png`, `fix3-r2-{375-dark,375-inline-fb,390-exam,1180-dark,1280-dark}.png`, `fix3-v2-{1280-preview,375-nung-quiz}.png`, `fix3-v3-{1280-dark,375-locked}.png`.
- Ảnh Fixer Vòng 1 (`fix1-*.png`) & video demo: `390x844-v1-demo.webm`, `390x844-t4a-v2r2-demo.webm`.
