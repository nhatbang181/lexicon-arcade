# BÁO CÁO · T4-C (Chặng 1 `C-W` & Chặng 2 `C-API & C-Bùa`)

- **Nhánh / Worktree:** `audit-max/T4-C` · `D:\English-wt\T4-C` (đồng bộ từ `master` `a818121`)
- **Phạm vi Chặng 1 (`caee8a3` → `475805c`):** `W1EssayLab`, `W2WritingSprints`, `PortfolioScreen`, `GradingPanel`, `ChartRenderer`, `vocabLoaders`, `essayRepo`, `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`.
- **Phạm vi Chặng 2 (`SR-01`, `SR-92`):** `src/games/_shared/charms/**`, `src/games/_shared/index.ts`, 9 game (`V1–W2`), `src/app/screens/{HubScreen,PlayScreen}.tsx`, `src/features/{today,stats,settings,portfolio}/**`, `src/core/gamification/**`, `src/design/components/{RecapScreen,Pill,Toast}.tsx`, `e2e/juice.spec.ts`, `e2e/juice-writing.spec.ts`, `docs/audit-max/{KE-HOACH,BAO-CAO}-T4-C.md`, `HANDOFF.md`, `anh-sau/T4-C/**`. Không sửa `db.ts` (không tăng version Dexie) và không thêm asset ngoài 153 file trong `public/assets/CREDITS.md`.

---

## 1. Kết quả đo tự động Chặng 2 (sau chỉnh sửa cuối)

| Cổng kiểm tra | Lệnh chạy | Kết quả đo thực tế |
|---|---|---|
| TypeScript strict | `npx tsc --noEmit -p .` | **0 lỗi** |
| Unit & Component | `npm test` | **59/59 file · 648/648 PASS** (`charms.test.ts`: 13, `milestones.test.ts`: 2) |
| Kiểm tra dữ liệu | `npm run validate:data` | **PASS (dev)** — schema, invariant, manifest, 153/153 asset credits |
| Màu cứng toàn repo | `node scripts/qa/hardcoded-colors.mjs` | **0 chỗ / 0 file (207 file, exit 0)** |
| Tương phản WCAG | `node scripts/qa/contrast.mjs` | **144/144 cặp PASS** (`dark` 48, `light` 48, `exam` 48) |
| Build & Rò fixture | `npx vite build ; node scripts/qa/size-budget.mjs --strict-leaks` | **0 vượt · 0 rò** (JS `#/` gzip: **219,59 KB** ≤ 250; CSS raw: **81,19 KB** ≤ 130; chunk lazy lớn nhất: **45 KB** ≤ 120; precache: **1477,47 KiB** ≤ 1500) |
| Audit UI 112 lượt | `audit-ui.mjs --route today,hub,stats,settings,portfolio,play/v1..w2 --vp 390x844,375x667,820x1180,1280x800 --theme dark,light` | **0 CHẶN · 0 NẶNG · 0 NHẸ** (112/112 lượt; `0` tràn ngang, `0` `<44 px`, `0` `<12 px`) |
| Fold `375×667` đeo 3 Bùa | Đo trực tiếp trên `5263` khi đeo 3/3 Bùa | `header = 56 px`, `play-charms-hud` hiển thị `≥ 44 px`, `v1-node` `top = 78 px` (`≤ 80 px`), `overflowX = 0` trên V1, V2, V3, R1, L1, L2, W2 |
| Axe Portfolio dark có dữ liệu | `@axe-core/playwright` (`wcag2a/2aa/21a/21aa`) trên `#/portfolio` dark đã nạp 2 bài | **`0` vi phạm `color-contrast`** (chỉ còn 1 `label-content-name-mismatch` ở link logo `AppShell` thuộc `KNOWN_DEBT`) |
| Kiểm `fixme` / `.skip` | `Select-String -Path e2e/juice*.spec.ts -Pattern "fixme\|\.skip\("` | **0 kết quả** |
| E2E tổng (9 spec) | `PW_PORT=5273 PW_PREVIEW_PORT=4203 PW_CHANNEL=chrome npx playwright test e2e/juice.spec.ts e2e/juice-listening.spec.ts e2e/juice-writing.spec.ts e2e/m1.spec.ts e2e/m2.spec.ts e2e/m3.spec.ts e2e/m4.spec.ts e2e/daily-loop.spec.ts e2e/a11y.spec.ts --project=chromium` | **58/58 PASS** (`6,4 phút`, `0` fail: `a11y` 12/12, `daily-loop` 5/5, `juice-listening` 4/4, `juice-writing` 4/4, `juice` 24/24, `m1` 2/2, `m2` 2/2, `m3` 3/3, `m4` 2/2) |

---

## 2. Chi tiết thực hiện Chặng 2

### 2.1. Hệ Bùa Học Tập (`src/games/_shared/charms/**` + `useCharms()`) & Tích hợp 9 game (`01-GAME §6.2`, `PB-16`, `SR-92`)
- **Lưu trữ qua `db.kv` (không đổi schema `db.ts`):** `kv['charms']` (`{ equippedIds, unlockedIds }`, trần cứng `MAX_EQUIPPED_CHARMS = 3`, kiểm bằng Zod `safeParse`) và `kv['flags']` (`{ charmsEnabled }`, mặc định `true`, công tắc `role="switch"` `min-h-[44px]` `data-testid="pref-charms-enabled"` trong `SettingsScreen.tsx`).
- **6 Bùa sư phạm (`catalog.ts`, `engine.ts`):** dùng `<LiveCard>` và 6 icon Fluent 3D có sẵn (`games/v2.webp`, `ui/shield.webp`, `games/l1.webp`, `games/r1.webp`, `badges/cards-1000.webp`, `games/w1.webp`):
  1. `tho-ren` (*Thợ Rèn Học Thuật*, mở sẵn Lv 1): V2 / W2 sản xuất đúng ngay lần đầu không gợi ý → `+50%` XP lượt đó (`×1,5`).
  2. `khong-cau-cuu` (*Tự Lực Cánh Sinh*, mở sẵn Lv 1): hoàn thành phiên bất kỳ (9 game) không gợi ý / bỏ qua → `+20%` XP tổng kết phiên (`×1,2`, làm tròn).
  3. `tai-thinh` (*Tai Thính Nhạy Bẫy*, Lv 2 / huy hiệu Listening): L1 gắn nhãn bẫy đúng hoặc L2 chép đúng lượt phát đầu → `+5 XP`.
  4. `tham-phan` (*Thẩm Phán Sắc Bén*, Lv 2 / huy hiệu Reading): R1 đóng dấu `"CHUẨN"` 3 lần liên tiếp hoặc R2 ghép đúng `≥ 80%` đoạn → `+15 XP`.
  5. `bac-thay-chinh-ta` (*Bậc Thầy Từ Vựng*, Lv 3 / chuỗi 5 V1–V3): V1 `listen_spell` 5 đúng liên tiếp hoặc V3 cược `"Chắc"` đúng → `+10 XP`.
  6. `cay-but-vang` (*Cây Bút Vững Vàng*, Lv 3 / `first_essay`): W1 đạt `3/3` ngôi sao mục tiêu nhỏ → `+20 XP`.
- **Luật sư phạm cứng (`SR-20`, `SR-24`, `B7`, `PP-C2`, `PP-C5`):** chỉ cộng XP cho hành động học đúng; `0 XP` ở câu sai, `0 XP` ở `isRetry`, tắt và ẩn `100%` ở Exam mode (`mode === 'exam'`) và khi `charmsEnabled === false`.
- **Giao diện & Fold (`SR-42`, `D3`, `D6`):** nút mở Sheet `data-testid="open-charms-sheet-btn"` (`variant="secondary"`, icon Fluent 3D `xp.webp` 32 px) trên `HubScreen.tsx` mở `<CharmsSheet>`; dải trạng thái `<CharmHudStrip>` đặt ngang ngay trong `<header>` 56 px của `PlayScreen.tsx` (dùng văn bản `sr-only` để khớp `label-content-name-mismatch` của axe), không chèn hàng dọc phía trên câu hỏi.
- **Tích hợp 9 game (`V1`, `V2`, `V3`, `R1`, `R2`, `L1`, `L2`, `W1`, `W2`) & `RecapScreen.tsx`:** đồng bộ `charmBonusXp` vào `attemptRepo` + `profileRepo` và hiển thị chi tiết `"+X XP Bùa ..."` trên `RecapScreen` (`data-testid="recap-charms-bonus"`). `MilestoneRituals` được tách `React.lazy` khỏi entry `#/` để giữ JS khởi động ở `219,59 KB` gzip.

### 2.2. Đóng sạch 3 `test.fixme` cuối trong `e2e/juice.spec.ts` & Bổ sung 3 bài E2E Hệ Bùa
- **`src/core/gamification/milestones.ts` + `MilestoneRituals.tsx` + `TodayDashboard.tsx`:** theo dõi chuyển tiếp cấp độ và huy hiệu qua `db.kv['gamification.milestones']` (Zod `safeParse`), phát `≥ 3` kênh (`motion` + `SFX` `levelUp`/`sessionDone` + `emit`/`celebrate` + `numberPop` + `haptic` có kiểm `userActivation`), tự động mở khoá Bùa Cấp 2–3 và dọn `clearFxCanvas()` / `confetti.reset()` khi unmount.
- **`e2e/juice.spec.ts`:** gỡ bỏ toàn bộ 3 `test.fixme` (`lên cấp`, `nhận huy hiệu`, `xong việc trong ngày`), viết 3 test E2E thật kiểm `≥ 3` kênh + 3 test Hệ Bùa (`a` trần 3/3 + fold `375×667`; `b` Training thưởng Bùa khớp `100%` IndexedDB; `c` Exam & tắt cờ `PB-16` ẩn và `+0 XP Bùa`).

### 2.3. Dọn 7 góp ý Review từ `T4-A` & `T4-C`
1. `Pill.tsx`: pha `color-mix(in srgb, <fg> 72%, var(--color-text))` cho `info`, `wrong`, `speaking` → `contrast.mjs` giữ `144/144` PASS, axe `Portfolio` dark có dữ liệu đạt `0` vi phạm `color-contrast`.
2. `Toast.tsx`, `W2WritingSprints.tsx`, `PortfolioScreen.tsx`: nút đóng `✕` đạt `min-h-[44px] min-w-[44px]` (`D3`); thay `Toast` cố định bằng `InlineStatusBanner` trong luồng (`w2-status-banner`, `portfolio-status-banner`).
3. `W2WritingSprints.tsx`: `Thesis Sprint` dùng `<XCircle>` khi `!chk.ok`; `Cliché`/`Upgrade` hiện icon `✓` cho đáp án đúng và `✕` cho lựa chọn sai (`UX-03`).
4. `RecapScreen.tsx` & `W1EssayLab.tsx`: thêm prop `baseSummaryLabel`, W1 hiển thị `"Hoàn thành bài viết (X XP)"` thay `"Đúng 1 câu"`.
5. `V2CollocationForge.tsx`: Việt hoá toàn bộ nhãn chủ đề (`TOPIC_LABELS_VI`) trong Sheet `"Đổi lò"`.
6. `R2HeadlineEditor.tsx`: chỉ gọi `"Đoạn mở đầu"` khi `paraIdx === 0`; đoạn kết không đặt tít gắn nhãn `"Đoạn kết (không đặt tít)"` và không đưa vào chip `"Đọc đoạn ..."` trên thanh mobile.
7. `R1TfngJudge.tsx`: truyền `nextTask`, `onNextTask`, `examMode={false}` cho `<RecapScreen>` ở nhánh `passage_training`.
8. `SettingsScreen.tsx` (đóng phần `D6` ở `HANDOFF.md`): chuyển các nút số phút mục tiêu sang `aria-pressed` để `SettingsScreen` giữ đúng 1 nút `primary`.

---

## 3. Tóm tắt Chặng 1 (`C-W`, đã hoàn tất trước đó tại `475805c`)
- Hoàn thiện W1 Essay Lab (`StaticTask1MapCard` SVG không cắt cạnh, vùng viết `0` Lexi / `0` infinite anim, 3 mục tiêu nhỏ, `W1-10` confetti góc trên không đè chữ, `InlineStatusBanner`, lưu/khôi phục `progressAttemptId`), W2 Writing Sprints (5 nhánh, HUD mobile `≤ 80 px`, juice `W2-09`, `rawBaseXp` khớp `RecapScreen`), PortfolioScreen (biểu đồ Band lấy `officialBand ?? adjustedBand`, 6 icon màu `≥ 36 px` trên `375×667`).
- Đóng 2 nợ `HANDOFF.md`: T3-A #1 (`0` mã màu cứng `#0f172a`) và T2-A #1 (`0` rò `v2v3_fixtures` trong `dist/assets/*`).

---

## 4. Minh chứng (`docs/audit-max/anh-sau/T4-C/`)
- **112 ảnh `audit-ui`** + `BAO-CAO.md` / `report.json` (`0 CHẶN · 0 NẶNG · 0 NHẸ` trên 14 tuyến × 4 khung × 2 theme).
- **Ảnh trạng thái Chặng 2:** `390x844-dark-hub-charms-sheet.png`, `1280x800-dark-hub-charms-sheet.png`, `375x667-dark-v1-3charms-hud.png`, `390x844-dark-recap-charms-bonus.png`, `390x844-dark-portfolio-seeded.png` (và giữ nguyên bộ ảnh trạng thái Chặng 1 + `390x844-dark-t4c-demo.webm`).
