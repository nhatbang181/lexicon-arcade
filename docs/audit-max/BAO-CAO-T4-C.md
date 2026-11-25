# BÁO CÁO · T4-C Chặng 1 (`C-W`: W1 Essay Lab, W2 Writing Sprints, Portfolio, `_shared`)

- **Nhánh / nền:** `audit-max/T4-C` (từ `master` `caee8a3`) · **Worktree:** `D:\English-wt\T4-C`
- **Phạm vi Chặng 1 (`SR-01`, `SR-92`):** `W1EssayLab`, `W2WritingSprints`, `PortfolioScreen`, `GradingPanel`, `ChartRenderer`, `vocabLoaders`, `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`. Chưa đụng hệ Bùa (`charms`, Chặng 2), `PassageView.tsx`, `e2e/juice.spec.ts`, hay 7 game V1–L2.

---

## 1. Kết quả đo tự động (commit `f6e52a6`, sau Fixer Vòng 1)

| Cổng kiểm tra | Lệnh chạy | Trước (`caee8a3`) | Sau Fixer Vòng 1 (`f6e52a6`) |
|---|---|---|---|
| TypeScript strict | `npx tsc --noEmit -p .` | 0 lỗi | **0 lỗi** |
| Unit & Component | `npm test` | 57 file | **57/57 file · 633/633 PASS** (W1: 18, W2: 20, ChartRenderer: 28, grading: 45) |
| Kiểm tra dữ liệu | `npm run validate:data` | PASS (dev) | **PASS (dev)** — schema, invariant, manifest, asset credits |
| Màu cứng toàn repo | `node scripts/qa/hardcoded-colors.mjs` | 7 chỗ `#0f172a` | **0 chỗ / 0 file (198 file, exit 0)** |
| Tương phản WCAG | `node scripts/qa/contrast.mjs` | 144/144 | **144/144 cặp PASS** (`dark` 48, `light` 48, `exam` 48) |
| Build & Rò fixture | `npx vite build && node scripts/qa/size-budget.mjs --strict-leaks` | Còn rò `v2v3_fixtures` | **0 vượt · 0 rò** (JS `#/`: `214.9 KB` ≤ 250; CSS: `80.46 KB` ≤ 130; chunk lazy: `45 KB` ≤ 120; precache: `1445.33 KiB` ≤ 1500; `dist/assets/*` 0 `v2v3_fixtures` / `TASK2_CLAUDE_RESPONSE`) |
| Audit UI 42 lượt | `audit-ui.mjs --route play/w1,play/w2,portfolio` (7 vp × 2 theme) | Lỗi `D6, D10, M1–M5, J9` | **0 CHẶN · 0 NẶNG · 0 NHẸ** (42/42 lượt; `0` tràn, `0` `<44 px`, `0` `<12 px`; trên `375×667`: W1 `6`, W2 `6`, Portfolio `7` icon màu) |
| Reduced motion | `audit-ui.mjs ... --reduced 1` (6 lượt) | — | **0 CHẶN · `chuyển động = 0`** trên 6/6 lượt (`infiniteAnims = 0`) |
| E2E M4 + Juice Writing | `PW_PORT=5273 PW_PREVIEW_PORT=4203 PW_CHANNEL=chrome npx playwright test e2e/m4.spec.ts e2e/juice-writing.spec.ts` | `m4` (2 test) | **6/6 PASS vòng 1 (53.3 s) · 6/6 PASS vòng 2 (52.3 s) · 0 flake** |
| E2E A11y (`play-w1`) | `npx playwright test e2e/a11y.spec.ts -g "play-w1"` | — | **2/2 PASS** (`dark` & `light`, 24.0 s) |

---

## 2. Hai nợ `HANDOFF.md` đã đóng dứt điểm

1. **Nợ T3-A #1 (`D1`):** Đổi 7 chỗ `var(--color-on-accent, #0f172a)` trong `W1EssayLab.tsx` và `PortfolioScreen.tsx` thành `var(--color-on-accent)` → `hardcoded-colors.mjs` báo `0 chỗ / 0 file (198 file, exit 0)`.
2. **Nợ T2-A #1 (`SR-73`):** Gỡ import tĩnh `v2v3_fixtures` trong `vocabLoaders.ts`, chỉ dynamic `await import` trong nhánh `DEV || test`, ưu tiên `data/vocab/words.core.json` (fallback `words.json`) → `dist/assets/*` còn `0` chuỗi rò.

---

## 3. Thay đổi chính theo màn và module

- **W1 Essay Lab (`W1EssayLab.tsx`, `engine.ts`, `engine.test.ts`):** Sảnh `<LiveCard>` 1 nút `primary` (`D6`), `<Mascot showBubble size={72}>` thoại `≤ 32` ký tự, 6–9 icon Fluent 3D độc nhất, `goals.svg` (`object-contain`), lọc chủ đề `<Sheet>` & tự chấm `role="switch"` (`D10`), thuần Việt 25 chủ đề (`D7`). Vùng viết sạch `0` Lexi / `0` animation lặp (`J3/J7/J10`), chữ `17–18 px`, thanh nộp sticky đáy (`SR-42`), 3 mục tiêu nhỏ → 3 ngôi sao (`01 §6.3`), XP chuẩn `+50/+20` bản 1 (`01 §5`), `W1-10` trượt số Band + confetti mép trên `≥ +0.5`, `<RecapScreen>` Balatro, Exam `0 XP / 0 hạt / 0 SFX / 0 Lexi` (`B7`, `SR-24`).
- **W2 Writing Sprints (`W2WritingSprints.tsx`, `engine.ts`, `engine.test.ts`):** Sảnh `<LiveCard>` 1 nút `primary` (`D6`), `<Mascot size={72}>`, 6–11 icon độc nhất, `placement.svg`. Màn chơi mobile HUD `≤ 22 px`, câu hỏi `top ≤ 80 px`, 4 đáp án gọn trong `375×667`, `0` tràn ngang (`SR-42`, `B5`), `role="switch"` `≥ 44 px`, không lộ đáp án DOM (`SR-23`). Juice `03 §3` & `W2-09` (`correct` tăng pitch + `spark` + `+XP` pop + haptic; mốc `×3/×5/×10` `streak` + `ember` + HUD punch; vỡ chuỗi `6 smoke` 0 SFX phạt; sai lắc riêng thẻ `±6 px` 300 ms + `0` hạt + `"Lần sau để ý:"`). XP `15 × combo` trần `×2.0`, Retry cắt `≤ 5` câu `0 XP / 0 FSRS` (`G4`), `<RecapScreen>` Balatro.
- **Portfolio (`PortfolioScreen.tsx`) & `_shared` (`GradingPanel.tsx`, `ChartRenderer.tsx`):** Hero nền `welcome.svg` (`M1 ≥ 15%`), `<Mascot size={72}>`, 1 nút `primary` (`Viết bài mới`), 4 `<LiveCard>` KPI (`7–10` icon màu), biểu đồ tiến bộ Band ước lượng, thẻ từ/lỗi rút (`w1|w2`), đối chiếu điểm thật thuần Việt + `<Sheet>` chọn band (`D10`). `GradingPanel` dùng `useFxTier`, `"Band ước lượng"` + `≥ 3 nhận xét cụ thể` (`SR-89`), `ChartRenderer` chữ SVG `≥ 12 px` (`D4`).

---

## 4. Fixer Vòng 1 — Đóng 8 nhóm lỗi từ Review A & B (`f6e52a6`)

1. **`[B #1 · NẶNG]` Cột biểu đồ Band `PortfolioScreen.tsx` (`height = 0 px`):** Bọc thanh cột trong khung `h-full` + `flex-1 min-h-[88px] flex items-end justify-center` (`minHeight: 10px`). Đo thực tế trên `390×844` với 2 bài (6.5, 7.0): `portfolio-band-bar-1 = 65 px`, `portfolio-band-bar-2 = 75 px`.
2. **`[B #2 · NẶNG]` Bản đồ Task 1 `MapComparisonView` cắt nhãn khi `compact=true`:** Đổi `ChartRenderer.tsx:1231` sang `compact ? 'grid-cols-1 gap-3' : 'grid-cols-1 md:grid-cols-2 gap-4'` (thêm unit test trong `ChartRenderer.test.tsx`) và mở rộng cột Task 1 `map` trên desktop (`max-w-7xl`, `lg:col-span-6`, rộng `582 px`) → `Biểu đồ 22` hiển thị trọn vẹn `"Railway Siding"`, `"Timber Yard"`, `"Harbour Road"`, `"Car Park"`.
3. **`[B #3 & A #5 · NẶNG]` Confetti & vị trí `Toast`:** Neo pháo giấy `W1-10` ở mép trên (`y = 0.12`, `ticks = 70`, tự `reset()` sau `1200 ms`) kèm tự cuộn lên `w1-band-delta-card`; gọi `clearFxCanvas()` + `canvas-confetti.reset()` khi bật `examMode`, quay lại pha viết/sảnh, đóng Recap, hoặc unmount ở cả W1 & W2 (`0` hạt rò sang Exam/`#/portfolio`). Đổi `Toast` W1 sang `bottom-28 right-4` lúc viết (không đè `w1-word-counter` hay nút nộp) và `bottom-4 right-4` ở Sảnh/Đánh giá.
4. **`[A #1 · NẶNG]` Hụt `15 XP` khi chấm gộp Claude ở W2:** Thêm `resolveLockedCompletionBonusXp` + `sessionCompletionBonusRef` chốt `+20`/`+5`/`0` ngay khi `startSprint()`, dùng cố định cho cả `persistSession` (qua `saveProgress → finalize`) lẫn `handleClaudeGraded` (thêm unit test trong `w2/engine.test.ts`).
5. **`[A #2 · NẶNG]` Nút `←` HUD mobile W2 `w = 42 px < 44 px` (`D3`):** Bọc `<span className="hidden sm:inline-flex">` ngoài `<Button className="min-w-[44px] min-h-[44px]">` → ẩn hoàn toàn trên `< 640 px` (`W2_MOBILE_BACK_VISIBLE: false`), `cardTop ≤ 80 px`.
6. **`[A #3 · NẶNG]` Điều hướng chuyển route (`D8`):** Chuyển toàn bộ điều hướng route chính sang `<Link href="...">` (`min-h-[44px]`) ở `PortfolioScreen.tsx` (`/hub`, `/play/w1`, `/play/w2`, `/play/v1`) và `W1EssayLab.tsx` (`/portfolio`), giữ nguyên mọi `data-testid`.
7. **`[A #4, #8b & B #5]` Thẻ KPI 3, KPI 4 & Hero `PortfolioScreen.tsx`:** KPI 4 hiển thị `${extractedErrorCount} lỗi · ${extractedCollocationCount} cụm từ`; KPI 3 đổi sang `grid-cols-1 sm:grid-cols-2` + `flex justify-between whitespace-nowrap` (hết gãy dòng `TR/TA`); gắn `check.webp` vào chip có nhãn (`Kho bài viết` / `N đã chấm`).
8. **`[A #6, #7, #8a & B #6, #7]`:** Truyền `<ArrowRight />`/`<Plus />`/`<Check />` qua `leftIcon`/`rightIcon` + `whitespace-nowrap` trong W2; bổ sung phím tắt `1–4` (MCQ), `Enter` (qua câu ở `review`), `Ctrl/Cmd+Enter` (`overview`/`idea`/`thesis`); đổi tab/chip lọc đang chọn ở W1 & Portfolio sang nền pha `color-mix(..., 18%)` + viền `2px`; đồng bộ XP thưởng tự chấm (`+10`) & chấm Claude (`+20/+30`) của W1 vào cả `attemptRepo.finalize`; bổ sung icon độc nhất (`band-80.webp`, `streak-7.webp`) để Sảnh W1 & W2 đều đạt `6` icon màu trong màn đầu `375×667`; viết lại `pickClicheSentenceFrame` theo nhóm từ loại + xoá dấu cách trước dấu câu `, .` (thêm unit test trong `w2/engine.test.ts`).

---

## 5. Phạm vi file & minh chứng (`docs/audit-max/anh-sau/T4-C/`)

- **File thay đổi:** `vocabLoaders.ts`, `ChartRenderer.tsx`, `ChartRenderer.test.tsx`, `GradingPanel.tsx`, `w1-essay-lab/{engine.ts,engine.test.ts,W1EssayLab.tsx}`, `w2-writing-sprints/{engine.ts,engine.test.ts,W2WritingSprints.tsx}`, `PortfolioScreen.tsx`, `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`, `KE-HOACH-T4-C.md`, `BAO-CAO-T4-C.md`, `HANDOFF.md`, `anh-sau/T4-C/**`. Toàn bộ 100% chức năng trong `KE-HOACH-T4-C.md` được giữ nguyên.
- **Minh chứng ảnh & video (`docs/audit-max/anh-sau/T4-C/`):** 42 ảnh audit + `BAO-CAO.md` / `report.json` (`0/0/0`), 6 ảnh sau tương tác (`390x844-dark-w1-writing.png`, `390x844-dark-w1-graded.png`, `1280x800-dark-w1-task1-map.png`, `390x844-dark-w2-playing-combo.png`, `390x844-dark-portfolio-seeded.png`, `1280x800-dark-portfolio-seeded.png`) và video `390x844-dark-t4c-demo.webm`.
