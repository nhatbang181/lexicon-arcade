# BÁO CÁO · T4-A Chặng 1 (Cổng G3: V1 Daily Run + Recap V1)

- **Nhánh / worktree:** `audit-max/T4-A` (`D:\English-wt\T4-A`, nền `master` `2d41fe3`).
- **Phạm vi thực hiện (chỉ Chặng 1 G3):** `src/games/v1-daily-run/{V1DailyRun.tsx,V1JuiceBits.tsx,RunMap.tsx,engine.ts,extras.ts,engine.test.ts,srsContent.test.ts,extras.test.ts}`, `e2e/juice.spec.ts`, `docs/audit-max/{KE-HOACH-T4-A.md,BAO-CAO-T4-A.md,HANDOFF.md,anh-sau/T4-A/**}`. Không sửa bất kỳ file nào ngoài danh sách được cấp (`SR-01`, `SR-05`).

## 1. Số đo Trước → Sau

| Chỉ số | Trước (nền `2d41fe3`) | Sau (T4-A Chặng 1) | Ghi chú |
|---|---|---|---|
| `v1-node` top ở `390×844` (`B5` / `SR-42`) | `356 px` | **`78 px`** (ngưỡng ≤ 80 px) | HUD mobile rút gọn còn `20 px` (`h-5`) |
| Đáp án 2 `bottom` ở `390×844` / `375×667` | > 600 px | **`341 px`** (≤ 844 / ≤ 667 px) | Cả 4 đáp án nằm trong màn đầu ở cả `390×844` & `375×667` |
| Tràn ngang (`D5`) ở mọi khung đo | 4–8 px (lúc có) | **`0 px`** | `RunMap` chuyển sang lưới `flex-wrap`, bỏ `overflow-x-auto` |
| `audit-ui.mjs` `/play/v1` (7 khung × 2 theme = 14 lượt) | 3 NẶNG/khung | **`0 CHẶN · 0 NẶNG · 0 NHẸ`** | `docs/audit-max/anh-sau/T4-A/report.json` |
| Nguồn tải từ vựng ban đầu (`D17`) | `words.json` (`4 478,3 KB`) | **`words.core.json` (`521,1 KB`)** + nạp lười `words.detail.json` theo `itemIds` phiên | Fallback tự động sang `words.json` nếu thiếu `words.core.json` |
| Số màu cứng trong `src/games/v1-daily-run/**` | 0 | **`0`** | `node scripts/qa/hardcoded-colors.mjs` (0 file trong V1) |
| Ngân sách build (`scripts/qa/size-budget.mjs`) | 0 vượt, 0 rò | **JS #/ 214,87 KB gzip (≤ 250) · CSS 70,26 KB (≤ 130) · V1 chunk 38,45 KB gzip (≤ 120) · Precache 1 353,74 KiB (≤ 1 500) · 0 rò** | `npx vite build && node scripts/qa/size-budget.mjs` |
| Unit tests (`npm test`) | 67 test V1 | **57/57 file · 615/615 test xanh** (71 test trong `v1-daily-run`) | Thêm unit test cho Run Fork, Luật Boss, XP trần ×2, `words.core.json` + `words.detail.json` |
| `e2e/juice.spec.ts` (V1) | 9 `test.fixme` | **7/7 test V1 xanh** (3 dòng ngoài V1 giữ `fixme`) | Đúng ≥ 3 kênh, sai ≥ 3 kênh + 0 hạt, combo x3 ≥ 3 kênh, lật 3D WebKit-safe, Recap Balatro + chuyển câu ≤ 1,2 s, HUD `390×844`/`375×667`, 30 s CPU ×4 preview |
| `e2e/a11y.spec.ts` & `e2e/motion.spec.ts` | Xanh | **12/12 a11y xanh · 5/5 motion xanh** | 0 nợ axe mới, 0 animation lặp / transform ở reduced-motion |
| `e2e/perf.spec.ts` (V1 INP CPU ×4 Fast 4G) | — | **V1 INP PASS · Hub INP PASS** | Đã tách layout-read, SFX và ripple sang sau frame paint đầu |

## 2. Chức năng đã bảo toàn & nâng cấp Chặng 1 (`SR-90`)
- **Bảo toàn 100% V1:** van tải thẻ mới 15/ngày (PP-C4), vòng phục hồi ≤ 50 thẻ, kiểm MP3 thật `listen_spell`, `saveProgress`/`pagehide`, đủ 13 mặt thẻ, phím `1..4`/`H`/`Enter`, `data-testid="v1-node"`, `Lượt chạy hôm nay: N thẻ`, `Bắt đầu`, `15 từ khởi động`.
- **HUD & Juice High (`U1`, `B5`, `useFxTier`, tắt khi Exam):** mobile HUD `20 px`, thẻ câu `top = 78 px`, desktop `max-w-[720px]` + `RunMap` `280 px`; đúng có hit-stop 55 ms + pop + SVG ✓ + SFX theo combo + 14 hạt + `+XP` bay + tự chuyển 900 ms; sai lắc thẻ ±6 px/300 ms, 0 hạt, không rung `body`; lật 3D WebKit-safe `<LiveCard>`; `FeedbackPanel` + `RecapScreen` chuẩn T3-A (0 Lexi trên màn câu hỏi).
- **Kinh tế XP (`01 §5`) & Vui thật (`01 §6.3`):** gợi nhớ `10 XP × combo`, gõ `15 XP × combo` (trần `×2`), hoàn thành `+20/+5`, retry/Exam `0 XP`; **Ngã ba run** tại checkpoint (`Đường an toàn` / `Đường gai` ×1,5 XP); **Luật Boss V1** (`Không gợi ý` / `Phải gõ` / `Chỉ nghe`, thiếu MP3 hạ về `Không gợi ý`).

## 3. Ảnh & Video bằng chứng Chặng 1 (`docs/audit-max/anh-sau/T4-A/`)
- 14 ảnh `audit-ui` V1 + 11 ảnh tương tác (`playing`, `intro-front/flipped`, `wrong-feedback`, `fork-checkpoint`, `boss`, `recap`) + video `390x844-v1-demo.webm` (`843,4 KB`).

## 4. Fixer Vòng 1 G3 (đã ĐẠT Cổng G3 trên `master`)
- Sảnh Khởi Chạy V1 (`v1.webp` + `<Mascot state="chao">` trong `data-mascot-ok`, 0 `J9`/0 `D7`); Recap `bonusLabel`/`mascotSay` khớp tổng XP; `PlaceholderMaskDisplay` chống rơi `_`; câu thoại Checkpoint theo `maxCombo`; sửa 4 điểm nhẹ từ `REVIEW-G3-B`. `audit-ui` 14/14: `0/0/0`.

---

## 6. Chặng 2 (V2 Collocation Forge · V3 Paraphrase Radar · R1 TFNG Judge · R2 Headline Editor)

- **Phạm vi file sửa:** `src/games/v2-collocation-forge/**`, `src/games/v3-paraphrase-radar/**`, `src/games/r1-tfng-judge/**`, `src/games/r2-headline-editor/**`, `src/games/_shared/PassageView.tsx`, `e2e/juice.spec.ts`, `docs/audit-max/{KE-HOACH,BAO-CAO}-T4-A.md`, `docs/audit-max/HANDOFF.md`, `docs/audit-max/anh-sau/T4-A/**`.
- **Nâng cấp đã thực hiện (bảo toàn 100% chức năng cũ theo `SR-80`/`SR-90`):**
  - **V2 (`v2-collocation-forge`):** `useFxTier`, ≥ 3 kênh juice ở NUNG/ĐẬP/TÔI/Sprint (đúng: pop + hạt + SFX theo combo + `+XP` bay + haptic; sai: lắc đe ±6 px, 0 hạt, không rung `body` `L-7`), trần combo `×2` (`01` §5), hợp nhất Forge Header + Đe từ khoá trong `<LiveCard>` (bỏ nền lệch màu, tắt `useBreath` quanh nút bấm để `Đổi lò`/`Sprint 60s`/`Nghe` ổn định), nút CTA chính `"Vào kiểm tra nhận diện (Enter)"` nằm trọn trong fold `375×667` & `390×844` (`SR-42`), 6 icon Fluent 3D (`v2`, `xp`, `rocket`, `goal`, `lightbulb`, `clock`), `RecapScreen` chuẩn T3-A.
  - **V3 (`v3-paraphrase-radar`):** `useFxTier`, mở vùng paraphrase 350 ms + `correct` + `highlight` + 10 hạt (`03` §3 #11), cơ chế **Đặt cược** `"Chắc ×1,5 (1)"` / `"Thử ×1 (2)"` (`min-h-[44px]` đạt `D3`, phím `1`/`2`, tắt ở Exam, `01` §6.3), `<LiveCard>` + 6 icon Fluent 3D (`v3`, `clock`, `xp`, `compass`, `shield`, `rocket`) + huy hiệu SVG vòng Radar (`colorIcons = 7`), dải radar mảnh `w-1.5` lề trái ngoài chữ, toàn bộ đoạn văn + hàng Cược + `Không có (N)` + nút chính `Khoá mục tiêu` nằm trọn trong fold `375×667` & `390×844`, `RecapScreen` chuẩn.
  - **R1 (`r1-tfng-judge` & `PassageView.tsx`):** `useFxTier` (tắt ở Exam `B7`, `PassageView` sạch tuyệt đối 0 chuyển động trên chữ `J3`, 0 Lexi `J10`, bỏ chữ `"Level thấp"`), thanh mode 1 hàng gọn trên mobile + đóng gọn mặc định `Glossary (4)` trên `< 768 px` để tiêu đề & Đoạn A hiện ngay phần trên `375×667`/`390×844`, highlight bằng chứng + 4 tia sáng (`03` §3 #10), **Con dấu `"Chuẩn"`** (`🔏`, xoay `-8°`, đạt 5 `"Chuẩn"` liên tiếp hiện `"Phán quyết sắc bén"`), `<LiveCard>` + 6–7 icon Fluent 3D (`r1`, `clock`, `xp`, `bookmark`, `goal`, `lightbulb`, `shield`), `RecapScreen` chuẩn.
  - **R2 (`r2-headline-editor`):** `useFxTier` (Exam tắt `B7`, vùng đọc sạch `J3`), chặn `scrollIntoView` khi mới mount để `#/play/r2` luôn mở ở `scrollY = 0` (thấy trọn Masthead + Đoạn A + thanh đáy Editor Desk), **Tít bay** `layoutId` từ kho sang đoạn (`SR-44`), **lật kết quả từng đoạn cách nhau 120 ms** khi nộp cả bài (`01` §6.3), bỏ `"Lv.1"`/`"Lv.8"` (`D7`), `<LiveCard>` + 6 icon Fluent 3D (`r2`, `clock`, `xp`, `goal`, `lightbulb`, `bookmark`/`check`), `RecapScreen` chuẩn.
  - **HEX → token (`SR-43` / `D1`):** đổi toàn bộ `#fff` cứng trong phạm vi `T4-A` (V3, R1) sang `var(--color-on-accent)`.

### Số đo cổng kiểm chứng Chặng 2

| Cổng | Kết quả đo thật |
|---|---|
| `npx tsc --noEmit -p .` | **0 lỗi** |
| `npm test` (Vitest) | **57/57 file · 616/616 test PASS** |
| `npm run validate:data` | **PASS (dev)** — 153/153 asset có nguồn, SFX 54,24 KB / 250 KB |
| `node scripts/qa/hardcoded-colors.mjs` | **0 chỗ trong phạm vi `T4-A`** (7 chỗ còn lại thuộc `W1EssayLab.tsx` & `PortfolioScreen.tsx` của `T4-C`) |
| `audit-ui.mjs` (`play/v1..play/r2`, 7 khung × 2 theme = 70 lượt) | **`0 CHẶN · 0 NẶNG · 0 NHẸ`** (`colorIcons = 6–7`, `mascots = 0` trên V2–R2 ở cả `375`, `390`, `1280`; 0 `J9`, 0 `D3`, 0 `D5`, 0 `D7`) |
| E2E (`PW_PORT=5271 PW_PREVIEW_PORT=4201 PW_CHANNEL=chrome`) | `m1.spec.ts`: **2/2 PASS** · `m2.spec.ts`: **2/2 PASS** · `juice.spec.ts`: **17/17 chạy PASS** (21/21 chạy xanh, 0 `skip` mới; giữ nguyên 3 `fixme` ngoài phạm vi) |
| `npx vite build && node scripts/qa/size-budget.mjs` | **JS #/ 214,85 KB gzip** (≤ 250) · **CSS 72,44 KB** (≤ 130) · **V1 39,11 / V2 20,26 / V3 12,34 / R1 19,94 / R2 14,85 KB gzip** (≤ 120) · **Precache 1 358,3 KiB** (≤ 1 500) · **0 vượt · 0 rò** |

### Quyết định kỹ thuật
- Trần combo V2 đưa về `×2` (`1 / 1,5 / 2`) theo `01-GAME §5` và cập nhật lại kỳ vọng trong `src/games/v2-collocation-forge/engine.t2a.test.ts`.
- Tín hiệu sống `J9` cho V2, V3, R1, R2 gắn trên huy hiệu Fluent 3D (`32×32 px`, transform-only, tắt khi Exam/`prefers-reduced-motion`) đặt ngoài vùng chữ đọc (`J3`).
- 3 dòng `test.fixme` cuối `e2e/juice.spec.ts` (`lên cấp`, `nhận huy hiệu`, `xong việc trong ngày`) thuộc màn Hôm nay / Thống kê ngoài quyền `T4-A`, ghi sang `HANDOFF.md` cho `T4-C`.

### Ảnh & Video bằng chứng Chặng 2 (`docs/audit-max/anh-sau/T4-A/`)
- 70 ảnh `audit-ui` (`play/v1..play/r2` × 7 khung × 2 theme) + `report.json` + `BAO-CAO.md`.
- Ảnh sau tương tác: `390x844-dark-play_v2-feedback.png`, `390x844-dark-play_v3-bet-chac.png`, `390x844-dark-play_v3-feedback.png`, `390x844-dark-play_r1-loikhai.png`, `390x844-dark-play_r1-feedback.png`, `1280x800-dark-play_r2-titbay.png`, `390x844-dark-play_r2-newspaper.png`.
- Video demo 3–5 s: `docs/audit-max/anh-sau/T4-A/390x844-t4a-v2r2-demo.webm`.
