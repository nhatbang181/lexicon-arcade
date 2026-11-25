# BÁO CÁO · T4-C Chặng 1 (`C-W`: W1 Essay Lab, W2 Writing Sprints, Portfolio, `_shared`)

- **Nhánh / nền:** `audit-max/T4-C` (từ `master` `caee8a3`)
- **Worktree:** `D:\English-wt\T4-C`
- **Phạm vi Chặng 1 (`SR-01`, `SR-92`):** `W1EssayLab`, `W2WritingSprints`, `PortfolioScreen`, `GradingPanel`, `ChartRenderer`, `vocabLoaders`, `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`. Chưa đụng hệ Bùa (`charms`, để Chặng 2), `PassageView.tsx`, `e2e/juice.spec.ts`, hay 7 game V1–L2.

---

## 1. Kết quả đo tự động (số thật trên commit `254ff7b`)

| Cổng kiểm tra | Lệnh chạy | Kết quả trước (`caee8a3`) | Kết quả sau (`254ff7b`) |
|---|---|---|---|
| TypeScript strict | `npx tsc --noEmit -p .` | 0 lỗi | **0 lỗi** |
| Unit & Component tests | `npm test` | 57 file | **57/57 file · 630/630 test PASS** (W1: 18, W2: 18, ChartRenderer: 27, grading: 45) |
| Kiểm tra dữ liệu | `npm run validate:data` | PASS (dev) | **PASS (dev)** — schema, invariant, manifest, asset credits |
| Màu cứng toàn repo | `node scripts/qa/hardcoded-colors.mjs` | 7 chỗ `#0f172a` (2 file W1 & Portfolio) | **0 chỗ / 0 file (198 file quét, exit 0)** |
| Độ tương phản WCAG | `node scripts/qa/contrast.mjs` | 144/144 | **144/144 cặp PASS** (`dark` 48, `light` 48, `exam` 48) |
| Build + Ngân sách + Rò fixture | `npx vite build && node scripts/qa/size-budget.mjs --strict-leaks` | Còn rò `v2v3_fixtures` qua `vocabLoaders.ts` | **0 chỉ số vượt · 0 chuỗi rò** (JS đầu `#/`: `214.88 KB` ≤ 250; CSS: `80.38 KB` ≤ 130; chunk lazy lớn nhất: `45 KB` ≤ 120; precache PWA: `1445.23 KiB` ≤ 1500; `Select-String dist/assets/*` cho `v2v3_fixtures` / `TASK2_CLAUDE_RESPONSE`: **0 kết quả**) |
| Audit UI 42 lượt (`play/w1`, `play/w2`, `portfolio` × 7 viewport × 2 theme) | `BASE_URL=http://127.0.0.1:5263 node docs/audit-max/cong-cu/audit-ui.mjs --route play/w1,play/w2,portfolio --vp 390x844,375x667,430x932,820x1180,1180x820,1280x800,1366x768 --theme dark,light --out docs/audit-max/anh-sau/T4-C` | Còn lỗi `D6`, `D10`, `M1–M5`, `J9` | **0 CHẶN · 0 NẶNG · 0 NHẸ** trên 42/42 lượt (`0` tràn ngang, `0` nút `< 44 px`, `0` chữ `< 12 px`) |
| Reduced motion (`--reduced 1`) | `audit-ui.mjs --route play/w1,play/w2,portfolio --vp 390x844,1280x800 --theme dark --reduced 1` | — | **0 CHẶN · `chuyển động = 0`** trên 6/6 lượt (`infiniteAnims = 0`) |
| E2E M4 + Juice Writing (2 vòng liên tiếp) | `PW_PORT=5273 PW_PREVIEW_PORT=4203 PW_CHANNEL=chrome npx playwright test e2e/m4.spec.ts e2e/juice-writing.spec.ts --project=chromium` | `m4.spec.ts` (2 test), chưa có `juice-writing.spec.ts` | **6/6 PASS vòng 1 · 6/6 PASS vòng 2 (0 flake)** + **6/6 PASS xác nhận trên commit cuối** |
| E2E A11y (`play-w1`) | `npx playwright test e2e/a11y.spec.ts -g "play-w1" --project=chromium` | — | **2/2 PASS** (`dark` & `light`, 0 lỗi nghiêm trọng/chặn) |

---

## 2. Hai nợ `HANDOFF.md` đã đóng dứt điểm

1. **Nợ T3-A #1 (`D1` màu cứng):** Đổi 7 chỗ `var(--color-on-accent, #0f172a)` trong `src/games/w1-essay-lab/W1EssayLab.tsx` và `src/features/portfolio/PortfolioScreen.tsx` thành `var(--color-on-accent)`. Kết quả `node scripts/qa/hardcoded-colors.mjs`: `0 chỗ / 0 file (quét 198 file)` (exit `0`).
2. **Nợ T2-A #1 (`SR-73` rò fixture vào bundle production):** Gỡ import tĩnh `../../test/fixtures/v2v3_fixtures` trong `src/games/_shared/vocabLoaders.ts`; chuyển sang `await import('../../test/fixtures/v2v3_fixtures')` bên trong nhánh `if (import.meta.env.DEV || import.meta.env.MODE === 'test')`. Đồng thời cho `loadVocabItems` nạp `data/vocab/words.core.json` trước (fallback `data/vocab/words.json`). Kiểm tra `dist/assets/*` còn `0` chuỗi `v2v3_fixtures` và `0` chuỗi `TASK2_CLAUDE_RESPONSE`.

*(Mục `T4-A` về 3 dòng `test.fixme` trong `e2e/juice.spec.ts` giữ nguyên theo giới hạn phạm vi file Chặng 1.)*

---

## 3. Các thay đổi chính theo màn và module

### 3.1. `src/games/w1-essay-lab/` (`W1EssayLab.tsx`, `engine.ts`, `engine.test.ts`)
- **Sảnh `play/w1`:** Thay khung chọn đề bằng `<LiveCard>` Hero, biểu tượng `w1.webp` có chuyển động CSS `transform`-only `.w1-lobby-emblem` (tắt ở `reduced-motion` / Exam), 7–8 icon màu Fluent 3D độc nhất trên khung nhìn đầu, minh hoạ `goals.svg` (`object-contain`), `<Mascot showBubble size={76}>` thoại `≤ 32` ký tự trong vùng `data-mascot-ok="true"`. Giữ đúng **1 nút `variant="primary"`** (`w1-start-selected-btn`, `D6`); thẻ đề phụ dùng `role="button" tabIndex={0} aria-pressed` và tự cuộn về Hero trên mobile khi `scrollY > 240`.
- **Thuần Việt & điều khiển tùy biến (`D7`, `D10`):** Việt hoá 25 nhãn chủ đề (`TOPIC_LABELS_VI`), dạng bài luận, loại biểu đồ, nhóm sáo rỗng, nhãn ý; thay `<select>` lọc chủ đề bằng `<Sheet side="bottom">`; thay `<input type="checkbox">` tự chấm bằng `role="switch"` `≥ 44×44 px`.
- **Vùng viết sạch (`J3`, `J7`, `J10`, `SR-42`):** Gỡ hoàn toàn `<Mascot>` và mọi chuyển động lặp khi ở pha viết/sửa/Exam; cỡ chữ đề bài và ô nhập `17 px` trên iPhone (`18 px` desktop); đưa thanh nộp bài bám đáy toàn màn viết (`sticky bottom-0`) và đặt `Toast` ở `top-16 right-4` (tự ẩn sau 3,5 s) để không che nút nộp bài trên `375×667` và `390×844`.
- **3 mục tiêu nhỏ & 3 ngôi sao (`01` §6.3):** Hàm thuần `evaluateWritingMiniGoals` chấm 3 mục tiêu: (1) `0 cụm sáo rỗng`, (2) `≥ 3 cụm từ học thuật đã rèn`, (3) `Đủ 250 từ trước 35 phút` (Task 2) / `Đủ 150 từ trước 15 phút` (Task 1). Hiển thị thanh 3 mục tiêu tĩnh ngoài ô nhập và dải 3 sao sáng dần ở màn đánh giá.
- **Tăng Band động `W1-10` & Kinh tế XP (`01` §5, `SR-89`):** `computeEssayXp` tính `+50 XP` nộp đúng giờ không dán, `+20 XP` chấm Claude bản 1 (bản sửa không cộng lặp `+20 XP` chấm), `0 XP` ở Exam/retry/dán đoạn dài. Khi có chênh band, số mới trượt `x: -12 → 0` kèm mũi tên xanh; khi `delta ≥ +0.5` (Training, không reduced-motion) chạy `playSfx('levelUp')` + `celebrate('bandUp')` + `emit('confetti')` + `numberPop` + `haptic`. Nối `<RecapScreen>` Balatro (`w1-recap-screen`, `nextTask`/`onNextTask`).
- **Chế độ Exam (`B7`, `SR-24`):** Bật `data-theme="exam"` và `sfxEngine.setExamMode(true)`; ẩn sạch Lexi, thanh 3 mục tiêu, sao thưởng, XP, hạt và SFX (trừ `countdownEnd` khi hết giờ tự nộp).

### 3.2. `src/games/w2-writing-sprints/` (`W2WritingSprints.tsx`, `engine.ts`, `engine.test.ts`)
- **Sảnh `play/w2`:** Hero `<LiveCard>` với `w2.webp` chuyển động `transform`-only (tắt khi `reduced-motion`), `<Mascot showBubble size={76}>`, minh hoạ `placement.svg`, **1 nút `variant="primary"`** (`w2-start-selected-btn`, `D6`), 3 thẻ tóm tắt và 5 thẻ chọn kỹ năng (`w2-select-*`, `role="button" aria-pressed`) dùng 10 icon màu độc nhất. Việt hoá hoàn toàn tiêu đề/mô tả 5 bài luyện (`D7`).
- **Fold mobile `375×667` & `390×844` (`SR-42`, `B5`):** HUD mobile thu gọn `≤ 22 px`, thẻ câu hỏi bắt đầu ở `top ≤ 80 px`, cả 4 lựa chọn nằm trong màn đầu `375×667`, `0 px` tràn ngang (`overflow-x-clip`), `0` Lexi trong lúc làm bài. Tự chấm dùng `role="switch"` `≥ 44×44 px` (không dùng `<input type="checkbox">`). Không lộ đáp án qua thuộc tính DOM trước khi nộp (`SR-23`).
- **Juice (`03` §3, `W2-09`, `L-7`, `B2`):** Dùng `useFxTier()`. Lượt đạt: hit-stop nhẹ + nảy thẻ + `playSfx('correct', { rate: 1.00..1.26 })` + `14 spark` + `+XP` pop tại HUD trên + `haptic`. Mốc chuỗi `×3 / ×5 / ×10`: số combo bật `scale 1.3→1` + rung HUD + `playSfx('streak', { rate: 1.0 / 1.12 / 1.25 })` + hạt `ember` + `Chuỗi ×N!` pop + `haptic`. Vỡ chuỗi từ `> 0`: số chuỗi rơi mờ `y:+12` + `6 smoke`, không thêm SFX phạt. Lượt sai từ chuỗi `0`: lắc riêng thẻ câu hỏi `±6 px` trong `300 ms` (không rung `body`) + viền `--color-wrong` + `playSfx('wrong')` + `0` hạt + giải thích và dòng `"Lần sau để ý:"`.
- **Kinh tế XP & Ôn lại câu sai (`01` §5, `G4`):** `15 XP` gốc × hệ số chuỗi tuyến tính trần `×2.0` (`×1.0` → `×1.5` ở chuỗi 5 → `×2.0` ở chuỗi 10); nối `<RecapScreen>` Balatro; nút `Ôn ngay N câu sai` cắt tối đa `5` câu (`sliceRetryMistakes`), chạy ở `isRetry: true` (`0 XP`, `0 FSRS`).

### 3.3. `src/features/portfolio/PortfolioScreen.tsx` & `src/games/_shared/`
- **`PortfolioScreen.tsx`:** Hero nền `welcome.svg` (`M1 ≥ 15%` khung nhìn), biểu tượng `w1.webp` chuyển động `transform`-only (`M4`), `<Mascot showBubble size={72}>` (`M3`), 1 nút `variant="primary"` (`Viết bài mới`, `D6`), 4 thẻ KPI `<LiveCard>` dùng 4 icon màu độc nhất (`7` icon màu nhìn thấy ngay trên `375×667`, `M2 = 0`, `M7 = 0`), mục **Thẻ từ & lỗi đã rút từ bài viết** đọc `db.userItems` (`source: 'w1' | 'w2'`), biểu đồ tiến bộ Band ước lượng, bảng đối chiếu điểm thật thuần Việt (bỏ chú thích kỹ thuật nội bộ), và chọn điểm thật bằng `<Sheet side="bottom">` thay `<select>` (`D10`).
- **`GradingPanel.tsx` & `ChartRenderer.tsx`:** Dùng `useFxTier`, Việt hoá tiêu chí/mức độ/nhãn lỗi, giữ nhãn `"Band ước lượng"` + đếm `≥ 3 nhận xét cụ thể` (`SR-89`), thêm số Band trượt `x: -12 → 0` khi có mốc nền, xử lý triệt để cảnh báo React trộn `borderColor`/`borderLeftColor`, nâng cỡ chữ SVG/nhãn trong `ChartRenderer` lên `≥ 12 px` (`D4`).

---

## 4. Danh sách file thay đổi (đối chiếu `KE-HOACH-T4-C.md`)

- `src/games/_shared/vocabLoaders.ts`, `ChartRenderer.tsx`, `GradingPanel.tsx`
- `src/games/w1-essay-lab/engine.ts`, `engine.test.ts`, `W1EssayLab.tsx`
- `src/games/w2-writing-sprints/engine.ts`, `engine.test.ts`, `W2WritingSprints.tsx`
- `src/features/portfolio/PortfolioScreen.tsx`
- `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`
- `docs/audit-max/KE-HOACH-T4-C.md`, `docs/audit-max/BAO-CAO-T4-C.md`, `docs/audit-max/HANDOFF.md`, `docs/audit-max/anh-sau/T4-C/**`

Toàn bộ chức năng đã liệt kê trong `KE-HOACH-T4-C.md` (100% nút và luồng hiện có của W1, W2, Portfolio, GradingPanel) đều được giữ nguyên và đã kiểm qua unit test + E2E.

---

## 5. Minh chứng hình ảnh & video (`docs/audit-max/anh-sau/T4-C/`)

- 42 ảnh chụp toàn bộ 3 route × 7 viewport × 2 theme + `BAO-CAO.md` / `report.json` (`0 CHẶN · 0 NẶNG · 0 NHẸ`).
- 4 ảnh trạng thái sau tương tác trên `390×844` (dark):
  - `390x844-dark-w1-writing.png` (vùng viết W1 sạch, 3 mục tiêu, nút nộp bám đáy)
  - `390x844-dark-w1-graded.png` (W1 sau dán kết quả chấm: confetti `W1-10`, Band ước lượng 6.5, `+20 XP`)
  - `390x844-dark-w2-playing-combo.png` (W2 Sửa Cụm Sáo Rỗng: HUD gọn `×3 +55 XP`, 4 lựa chọn trong fold, `"Lần sau để ý:"`)
  - `390x844-dark-portfolio-seeded.png` (Kho bài viết có dữ liệu: 4 KPI, thẻ từ rút, biểu đồ tiến bộ Band)
- 1 video `390x844-dark-t4c-demo.webm` ghi luồng tương tác W2 chuỗi ×3 + vỡ combo trên khung `390×844`.
