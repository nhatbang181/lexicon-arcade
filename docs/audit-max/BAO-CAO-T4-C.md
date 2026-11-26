# BÁO CÁO · T4-C Chặng 1 (`C-W`: W1 Essay Lab, W2 Writing Sprints, Portfolio, `_shared`)

- **Nhánh / nền:** `audit-max/T4-C` (từ `master` `caee8a3`) · **Worktree:** `D:\English-wt\T4-C`
- **Phạm vi Chặng 1 (`SR-01`, `SR-92`):** `W1EssayLab`, `W2WritingSprints`, `PortfolioScreen`, `GradingPanel`, `ChartRenderer`, `vocabLoaders`, `essayRepo`, `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`. Chưa đụng hệ Bùa (`charms`, Chặng 2), `PassageView.tsx`, `e2e/juice.spec.ts`, hay 7 game V1–L2.

---

## 1. Kết quả đo tự động (commit `475805c`, sau Fixer Vòng 2)

| Cổng kiểm tra | Lệnh chạy | Trước (`caee8a3`) | Sau Fixer Vòng 2 (`475805c`) |
|---|---|---|---|
| TypeScript strict | `npx tsc --noEmit -p .` | 0 lỗi | **0 lỗi** |
| Unit & Component | `npm test` | 57 file | **57/57 file · 633/633 PASS** (W1: 18, W2: 20, ChartRenderer: 28, grading: 45) |
| Kiểm tra dữ liệu | `npm run validate:data` | PASS (dev) | **PASS (dev)** — schema, invariant, manifest, asset credits |
| Màu cứng toàn repo | `node scripts/qa/hardcoded-colors.mjs` | 7 chỗ `#0f172a` | **0 chỗ / 0 file (198 file, exit 0)** |
| Tương phản WCAG | `node scripts/qa/contrast.mjs` | 144/144 | **144/144 cặp PASS** (`dark` 48, `light` 48, `exam` 48) |
| Build & Rò fixture | `npx vite build && node scripts/qa/size-budget.mjs --strict-leaks` | Còn rò `v2v3_fixtures` | **0 vượt · 0 rò** (JS `#/`: `214.89 KB` ≤ 250; CSS: `81.07 KB` ≤ 130; chunk lazy: `45 KB` ≤ 120; precache: `1446.09 KiB` ≤ 1500; `dist/assets/*` 0 `v2v3_fixtures` / `TASK2_CLAUDE_RESPONSE`) |
| Audit UI 42 lượt | `audit-ui.mjs --route play/w1,play/w2,portfolio` (7 vp × 2 theme) | Lỗi `D6, D10, M1–M5, J9` | **0 CHẶN · 0 NẶNG · 0 NHẸ** (42/42 lượt; `0` tràn, `0` `<44 px`, `0` `<12 px`; trên `375×667`: W1 `6`, W2 `6`, Portfolio `6` icon màu `≥ 36 px`) |
| Reduced motion | `audit-ui.mjs ... --reduced 1` | — | **0 CHẶN · `anims = 0` · `infiniteAnims = 0` · `J8 = 0`** |
| E2E M4 + Juice Writing | `PW_PORT=5273 PW_PREVIEW_PORT=4203 PW_CHANNEL=chrome npx playwright test e2e/m4.spec.ts e2e/juice-writing.spec.ts` | `m4` (2 test) | **6/6 PASS vòng 1 (53.1 s) · 6/6 PASS vòng 2 (53.0 s) · 0 flake** |
| E2E A11y (`play-w1`) | `npx playwright test e2e/a11y.spec.ts -g "play-w1"` | — | **2/2 PASS** (`dark` & `light`, 24.6 s) |
| Axe trên W1 sau chấm | `@axe-core/playwright` trên `#/play/w1` trạng thái đã chấm (`390×844`, dark & light) | — | **0 serious · 0 critical** (`0 aria-prohibited-attr`, `0 color-contrast`) |

---

## 2. Hai nợ `HANDOFF.md` đã đóng

1. **Nợ T3-A #1 (`D1`):** Đổi 7 chỗ `var(--color-on-accent, #0f172a)` trong `W1EssayLab.tsx` và `PortfolioScreen.tsx` thành `var(--color-on-accent)` → `hardcoded-colors.mjs` báo `0 chỗ / 0 file (198 file, exit 0)`.
2. **Nợ T2-A #1 (`SR-73`):** Gỡ import tĩnh `v2v3_fixtures` trong `vocabLoaders.ts`, chỉ dynamic `await import` trong nhánh `DEV || test`, ưu tiên `data/vocab/words.core.json` (fallback `words.json`) → `dist/assets/*` còn `0` chuỗi rò.

---

## 3. Thay đổi chính theo module

- **W1 Essay Lab (`W1EssayLab.tsx`, `engine.ts`, `essayRepo.ts`):** Sảnh `<LiveCard>` 1 nút `primary` (`D6`), `<Mascot showBubble size={72}>` thoại ngắn, 6–9 icon Fluent 3D độc nhất, `goals.svg` (`object-contain`), lọc chủ đề `<Sheet>` & tự chấm `role="switch"` (`D10`), thuần Việt 25 chủ đề (`D7`). Vùng viết sạch `0` Lexi / `0` animation lặp (`J3/J7/J10`), chữ `17–18 px`, thanh nộp sticky 1 hàng đáy (`SR-42`), 3 mục tiêu nhỏ → 3 ngôi sao (`01 §6.3`), XP `+50/+20` bản 1 (`01 §5`), `W1-10` trượt số Band + confetti góc trên `≥ +0.5`, `<RecapScreen>` Balatro, Exam `0 XP / 0 hạt / 0 SFX / 0 Lexi` (`B7`, `SR-24`).
- **W2 Writing Sprints (`W2WritingSprints.tsx`, `engine.ts`):** Sảnh `<LiveCard>` 1 nút `primary` (`D6`), `<Mascot size={72}>`, 6–11 icon độc nhất, `placement.svg`. Màn chơi mobile HUD `≤ 22 px`, câu hỏi `top ≤ 80 px`, 4 đáp án gọn trong `375×667`, `0` tràn ngang (`SR-42`, `B5`), `role="switch"` `≥ 44 px`, không lộ đáp án DOM (`SR-23`). Juice `03 §3` & `W2-09` (`correct` tăng pitch + `spark` + `+XP` pop + haptic; mốc `×3/×5/×10` `streak` + `ember` + HUD punch; vỡ chuỗi `6 smoke` 0 SFX phạt; sai lắc thẻ `±6 px` 300 ms + `0` hạt + `"Lần sau để ý:"`). XP `15 × combo` trần `×2.0`, Retry cắt `≤ 5` câu `0 XP / 0 FSRS` (`G4`), `<RecapScreen>` Balatro.
- **Portfolio (`PortfolioScreen.tsx`) & `_shared` (`GradingPanel.tsx`, `ChartRenderer.tsx`):** Hero nền `welcome.svg` (`M1 ≥ 15%`), `<Mascot size={72}>`, 1 nút `primary` (`Viết bài mới`), 4 `<LiveCard>` KPI, biểu đồ tiến bộ Band, thẻ từ/lỗi rút (`w1|w2`), đối chiếu điểm thật thuần Việt + `<Sheet>` chọn band (`D10`). `GradingPanel` dùng `useFxTier`, `"Band ước lượng"` + `≥ 3 nhận xét cụ thể` (`SR-89`).

---

## 4. Fixer Vòng 1 (`f6e52a6`) — 8 mục đã đóng

- `PortfolioScreen`: chiều cao cột Band dương (`minHeight: 10px`), tách đếm lỗi/cụm KPI 4, sửa gãy dòng `TR/TA` KPI 3, gắn `check.webp` vào chip có nhãn.
- `ChartRenderer` & `W1`: `MapComparisonView` xếp 1 cột khi `compact=true`, mở rộng cột map (`max-w-7xl`, `lg:col-span-6`); dọn hạt `clearFxCanvas()` + `canvas-confetti.reset()` khi bật Exam / đổi màn / unmount; đồng bộ XP tự chấm & chấm Claude vào `attemptRepo.finalize`.
- `W2` & điều hướng: chốt thưởng `+20/+5/0` từ lúc `startSprint()` (`resolveLockedCompletionBonusXp`), ẩn nút `←` mobile HUD (`hidden sm:inline-flex`), chuyển điều hướng route chính sang `<Link href>` (`D8`), phím tắt `1–4`/`Enter`/`Ctrl+Enter`, viết lại `pickClicheSentenceFrame` không dư dấu cách trước `, .`.

---

## 5. Fixer Vòng 2 (`475805c`) — Đóng đủ 9 mục từ Review A & B vòng 2

1. **`[B2 #1 · NẶNG]` Bản đồ Task 1 (`w1:022`..`024`) cắt cạnh phải ở `1280×800` & `375×667`:** Thay `<MapView>` (cứng `minWidth = 725 px`) trong `ChartRenderer.tsx` bằng `StaticTask1MapCard` SVG tĩnh (`viewBox="0 0 800 560"`, `className="w-full h-auto block"`, giữ `data-testid="map-view"`), tự tính cỡ chữ & xuống dòng theo hộp, xoay dọc `-90°` cho sông dọc (`River Willow`), 0 mã màu cứng. Đo thực tế `w1:022`: `1280×800` (`scrollW 584 ≤ clientW 584`, `svgRightClip -9`), `375×667` (`scrollW 327 ≤ clientW 327`, `svgRightClip -9`); thêm kiểm tra vào `ChartRenderer.test.tsx`.
2. **`[B2 #2 · NẶNG]` Confetti `W1-10` đè chữ `w1-band-delta-card` & danh mục tự chấm:** Đổi `W1EssayLab.tsx` sang 2 cụm bắn hướng lên ở góc trên (`x = 0.04` góc `55°`, `x = 0.96` góc `125°`, `y = 0.07`, `ticks = 42`, `reset()` sau `850 ms`), neo `numberPop` ở `y = 34` và `scroll-mt-16` trên `bandCardRef` → vùng chữ thẻ tiến bộ Band & khung tự chấm không bị che.
3. **`[B2 #3 & A2 #3b · NẶNG]` `Toast` cố định đè nút `Ẩn dàn ý` / `1. Sao chép`:** Gỡ toàn bộ 3 khối `fixed <Toast>` trong `W1EssayLab.tsx`, thay bằng `InlineStatusBanner` (`role="status"`) trong luồng tài liệu bình thường → đo `W1_BANNER_OVERLAP: overlaps = 0`.
4. **`[B2 #5 & A2 #3a · NẶNG]` Không gian viết W1 trên `375×667` bị đẩy xuống dưới fold:** Gộp thanh trên thành 1 hàng gọn, thu 3 mục tiêu nhỏ trên `< sm` thành 1 hàng 3 cột (`○ 0 sáo` | `○ 0/3 cụm` | `○ 0/250 từ`, không cắt `...`), thu thanh sticky đáy thành 1 hàng (`height = 58 px`), hiện `"Đã lưu nháp lúc"` duy nhất trên dòng tiêu đề đề bài → đo `375×667`: `taTop = 353 px < 460 px`, `goalsH = 26 px`, `barH = 58 px`, `overflowX = 0`.
5. **`[B2 #4 & A2 #4 · NẶNG]` W2 Overview / Idea / Cliché:**
   - Overview (`W2WritingSprints.tsx`, `ChartRenderer.tsx`): gỡ `max-h-[220px] overflow-y-auto` quanh `<ChartRenderer>` và thu chiều cao `compact` của Bar/Line (`255/250`) → không cắt trục X (`parentHasOverflowY = visible`, `overflowX = 0`).
   - Idea (`W2WritingSprints.tsx`): thu gọn `rows={1}` + khoảng cách trên `< sm` → đo `375×667`: `cardTop = 78 px`, `submitBottom = 497 px ≤ 667 px`.
   - Cliché (`W2WritingSprints.tsx`, `e2e/juice-writing.spec.ts`): tự viết hoa chữ cái đầu của cụm tô đỏ và 4 lựa chọn A–D khi đứng đầu câu (`sentenceBefore === ''` hoặc mở ngoặc kép), dùng `pl-1 pr-0` trên `<mark>` trước dấu câu `, . ; : ! ?`.
6. **`[A2 #1 & #6 · NẶNG/NHẸ]` Toán học XP Balatro & trùng dấu `+` ở `RecapScreen`:**
   - W2 (`engine.ts`, `engine.test.ts`, `W2WritingSprints.tsx`): thêm `rawBaseXp` & `comboBonusXp` vào `computeSessionSummary`, bỏ truyền `comboMultiplier` bị nhân kép và bỏ dấu `+` thừa đầu `bonusLabel` → hiển thị `Đúng 5 câu (75 XP) + 15 thưởng chuỗi + 20 hoàn thành = +110 XP` (`75 + 15 + 20 = 110`).
   - W1 (`W1EssayLab.tsx`): truyền `correctCount={1}`, bỏ `accuracyPercent` giả theo sao, bỏ dấu `+` đầu `bonusLabel` → hiển thị `Đúng 1 câu (20 XP) + 20 chấm bài = +40 XP`.
7. **`[A2 #2 · NẶNG]` Lỗi axe `aria-prohibited-attr` & tương phản `GradingPanel` / `W1EssayLab`:** Gắn `role="img"` / `role="group"` cho toàn bộ 5 hộp `aria-label` không có vai trò (`W1EssayLab.tsx` sao & 3 mục tiêu, `GradingPanel.tsx` tiến trình 3 bước & sao Sprint, `W2WritingSprints.tsx` `StarReveal`). Đổi chữ điểm/mã tiêu chí & nút `"Xem trích dẫn"` trong `GradingPanel.tsx` và `detailEn` checklist trong `W1EssayLab.tsx` sang `var(--color-text)` → axe trên W1 đã chấm báo **0 serious / 0 critical** ở cả `dark` và `light`.
8. **`[A2 #5, #8 & B2 #6]` `PortfolioScreen` & nút `Kho bài viết`:**
   - Biểu đồ Band (`PortfolioScreen.tsx`): lấy `barBand = pt.officialBand ?? pt.adjustedBand` cho chiều cao (khung cố định `h-[104px]` + tiêu đề `min-h-[32px]`) và nhãn màu xanh, kèm chú thích `ước X.X` khi khác nhau → đo `390×844`: bài `6.5` cao `61 px`, bài `officialBand = 7.0` (ước `6.0`) cao `69 px`.
   - Hero `PortfolioScreen`: chuyển `← 12 chế độ` lên góc trên-trái, thu `check.webp` xuống `16×16`, tăng 5 icon Fluent Hero/KPI lên `36×36` để không dính làm tròn sub-pixel dưới `32 px` (`colorIcons = 6` ổn định trên `375×667` cả dark/light).
   - Nút `Kho bài viết` (`W1EssayLab.tsx`): gộp thành 1 `<span>` duy nhất, không hở gap `8 px`.
9. **`[A2 #7 & #9 · NHẸ]` Khôi phục nháp W1 & `turnKind` W2:** Lưu và khôi phục `progressAttemptId` trong `EssayDraftRecord` (`essayRepo.ts`, `W1EssayLab.tsx`), tự bật `showPlan` khi nháp có `planNotes`. Truyền tường minh `turnKind: 'recognition'` cho W2 `cliche`/`upgrade` và `'production'` cho `overview`/`idea`/`thesis` trong `buildAttemptPayload`.

---

## 6. Phạm vi file & minh chứng (`docs/audit-max/anh-sau/T4-C/`)

- **File thay đổi (trong phạm vi Chặng 1):** `vocabLoaders.ts`, `essayRepo.ts`, `ChartRenderer.tsx`, `ChartRenderer.test.tsx`, `GradingPanel.tsx`, `w1-essay-lab/{engine.ts,engine.test.ts,W1EssayLab.tsx}`, `w2-writing-sprints/{engine.ts,engine.test.ts,W2WritingSprints.tsx}`, `PortfolioScreen.tsx`, `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`, `KE-HOACH-T4-C.md`, `BAO-CAO-T4-C.md`, `HANDOFF.md`, `anh-sau/T4-C/**`.
- **Minh chứng (`docs/audit-max/anh-sau/T4-C/`):** 42 ảnh audit + `BAO-CAO.md` / `report.json` (`0/0/0`), 10 ảnh trạng thái sau tương tác (`375x667-dark-w1-writing.png`, `390x844-dark-w1-writing.png`, `390x844-dark-w1-graded.png`, `1280x800-dark-w1-task1-map.png`, `375x667-dark-w1-task1-map.png`, `375x667-dark-w2-overview.png`, `375x667-dark-w2-idea.png`, `390x844-dark-w2-playing-combo.png`, `390x844-dark-portfolio-seeded.png`, `1280x800-dark-portfolio-seeded.png`) và video `390x844-dark-t4c-demo.webm`.
