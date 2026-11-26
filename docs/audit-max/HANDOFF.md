# HANDOFF · audit-max

> Lịch sử phối hợp giữa các task. Các mục đã được xử lý và kiểm chứng trên `master` được gắn nhãn **ĐÃ XỬ LÝ** (giữ nguyên dòng để tra lịch sử). Chủ file Đợt 4 / Đợt PB chỉ cần làm các mục **CHƯA ĐÓNG**.

## Cần chủ sở hữu file khác (từ T1-B, 23/11/2026)

| # | File | Chủ | Cần làm | Vì sao |
|---|---|---|---|---|
| 1 | `e2e/m1.spec.ts` | điều phối · **ĐÃ XỬ LÝ (T1-C)** | Sau `onboarding-next-2` thêm bước 4 `Thử loa và micro`; đổi `'Chào Bang'` → `'Chào bạn'` | Onboarding 4 bước (F10), tên mặc định "bạn" (F11) |
| 2 | `e2e/screenshots.spec.ts` | điều phối · **ĐÃ XỬ LÝ (T1-C)** | `expectedHeading` của `today`: `'Chào bạn · Hôm nay học gì?'` | F11 |
| 3 | `src/games/registry.ts` | T3-C · **ĐÃ XỬ LÝ (Đợt 3)** | `GameProps` thêm `from`, `nextTask`, `onNextTask`; bỏ chữ "FSRS" khỏi `subtitleVi` của V1 | F5, D7 |
| 4 | `src/design/components/RecapScreen.tsx` | T3-A · **ĐÃ XỬ LÝ (Đợt 3)** | Nhận `nextTask` + `onNextTask` → nút chính "Tiếp: {title} (Enter)" | F5 |
| 5 | Mọi game (V1..W2) | chủ từng game · **ĐÃ XỬ LÝ (Đợt 2)** | Gọi `registerProgressSaver(() => attemptRepo.saveProgress(...))` và huỷ khi unmount | F1 |
| 6 | `src/core/planner/today.ts` | T3-C · **ĐÃ XỬ LÝ (Đợt 3)** | Đổi `getUTCDay()` sang giờ địa phương (`localDayOfWeek`) | F3 |
| 7 | `src/design/components/KeyHint.tsx` | T3-A · **ĐÃ XỬ LÝ (Đợt 3)** | Nâng `text-[11px]` lên `text-xs` (12 px) | D4 |
| 8 | `src/games/v1-daily-run/**` | T1-A / T4-A · **ĐÃ XỬ LÝ (Đợt 1 & G3)** | Sửa vùng chạm 44 px, chữ ≥ 12 px, bỏ "Node 1/30", HUD mobile 78 px | D3, D4, D5, D7, B5 |
| 9 | `src/design/components/Modal.tsx`, `Sheet.tsx` | T3-A · **ĐÃ XỬ LÝ (Đợt 3)** | Gọi `e.preventDefault()` trong `focusTrap.ts` khi đóng bằng Esc | F1 |

## Cần chủ sở hữu file khác (từ T1-A, 24/11/2026)

| # | File (chủ sở hữu) | Cần gì | Vì sao | Trạng thái |
|---|---|---|---|---|
| 1 | `src/features/placement/placementData.ts` | Bỏ `import { V1_FIXTURE_VOCAB } …/v1_fixtures` | Tránh kéo fixture vào bundle entry | **ĐÃ XỬ LÝ (Đợt 1)** |
| 2 | `src/design/tokens.css` | Thêm token `--color-boss-dim` | V1-15 bỏ `#000000` cứng | **ĐÃ XỬ LÝ (T3-A)** |
| 3 | `KeyHint.tsx`, `AnswerInput.tsx`, `FeedbackPanel.tsx` | Chip phím tắt ≥ 12 px | D4 CHẶN | **ĐÃ XỬ LÝ (T2-B & T3-A)** |
| 4 | `src/app/screens/PlayScreen.tsx` | Nút ✕ và âm thanh ≥ 44 px; bỏ "Level 1 · Training" | U2, U4 | **ĐÃ XỬ LÝ (T1-B)** |
| 5 | Producer `l1, l2, w1, w2, v2, r1, r2` | Ghi nội dung thẻ qua `userItemRepo.upsertWithCard` | G1 | **ĐÃ XỬ LÝ (Đợt 2)** |
| 6 | `src/games/v1-daily-run/**` HUD + RunMap | Ở 390×844 thẻ câu hỏi `top ≤ 80 px` | B5 / U1 | **ĐÃ XỬ LÝ (T4-A G3: 78 px)** |
| 7 | `e2e/m1.spec.ts` | Không ghi đè ảnh đã track | Làm sạch working tree | **ĐÃ XỬ LÝ (T1-C & T2-A)** |

## Tranh chấp
(chưa có)

## Cần chủ sở hữu file khác (từ T1-C, 24/11/2026)

| # | File | Chủ | Cần làm | Trạng thái |
|---|---|---|---|---|
| 1 | `src/app/App.tsx` | T3-C | Lắng nghe `lexicon:sw-update`, hiện toast ngoài `/play/*` | **ĐÃ XỬ LÝ (T3-C)** |
| 2 | `src/games/v1-daily-run/V1DailyRun.tsx` | T1-A | Gỡ `v1_fixtures` khỏi chunk prod | **ĐÃ XỬ LÝ (T1-A)** |
| 3 | `r1`, `v2`, `v3` | T2-A | Gỡ `r1_fixtures` và `v2v3_fixtures` khỏi chunk 4 game T2-A | **ĐÃ XỬ LÝ ở 4 game T2-A** (còn `_shared/vocabLoaders.ts` xem mục T2-A bên dưới) |
| 4 | `src/games/*/index.ts` | chủ từng game | Hết cảnh báo Rollup dynamic import | **ĐÃ XỬ LÝ (Đợt 2)** |
| 5 | `src/design/tokens.css` & `e2e/a11y.spec.ts` | T3-A / Đợt PB | Tokens đã đạt 144/144 `contrast.mjs`; **CHƯA ĐÓNG:** gỡ `KNOWN_DEBT` và bật mặc định `A11Y_STRICT=1` / `PERF_STRICT=1` / `MOTION_STRICT=1` trước G4 | **CÒN MỞ (Đợt PB / G4)** |
| 6 | shell, game (`a11y`) | T3-A / T3-C | Vá `label-content-name-mismatch`, `scrollable-region-focusable`, `color-contrast` W1 | **ĐÃ XỬ LÝ (Đợt 2–3)** |
| 7 | `CHOI_GAME_TIENG_ANH.bat`, `run_game.bat`, `LEXICON ARCADE.lnk` | điều phối / **Hỏi Bang** | X15 chuyển vào `scripts/launch/` (chỉ làm khi Bang đồng ý xoá/di chuyển) | **CHỜ BANG QUYẾT (`04` §9)** |
| 8 | `scripts/*.js`, `scripts/*.py` ở gốc `scripts/` | điều phối / **Hỏi Bang** | X16 chuyển vào `scripts/legacy/` | **CHỜ BANG QUYẾT (`04` §9)** |
| 9 | `tsconfig.json` | Đợt PB | **CHƯA ĐÓNG:** X18 bật `noUnusedLocals`, `noUnusedParameters` | **CÒN MỞ (Đợt PB)** |
| 10 | GitHub repo variables (`RELEASE_GATE=1`) | điều phối / Bang | Bật sau khi M5 hoàn tất 841 audio Speaking (`INV-S4`, xem `DECISIONS.md` 25/11) | **CHỜ M5 XONG AUDIO** |

## Từ T2-B (review `REVIEW-T2-B-A.md`, 25/11/2026)

| # | File | Chủ | Cần làm | Trạng thái |
|---|---|---|---|---|
| 1 | `src/core/scoring/listeningAnswer.ts` (dòng 408, 708) | FX-0 | Vá regex số có dấu phẩy hàng nghìn ở cuối chuỗi + `(?:am\|pm)\b` | **ĐÃ XỬ LÝ (`FX-0`, `rv-fx` ĐẠT 381/381)** |

## Từ T2-A (25/11/2026) — **ĐÃ ĐÓNG (T4-C Chặng 1)**

| # | File | Chủ | Cần làm | Vì sao |
|---|---|---|---|---|
| 1 | `src/games/_shared/vocabLoaders.ts` và `src/games/_shared/index.ts` | **T4-C** (`src/games/_shared/**`) | **ĐÃ XỬ LÝ (T4-C Chặng 1):** Bỏ import tĩnh `v2v3_fixtures` trong `vocabLoaders.ts` (chỉ dynamic `await import` trong nhánh `DEV \|\| test`), ưu tiên `data/vocab/words.core.json` (fallback `words.json`); `dist/assets/*` còn 0 chuỗi rò | `PlacementScreen`, `w1`, `w2` không còn kéo `v2v3_fixtures` vào bản production (`size-budget.mjs --strict-leaks` báo 0 rò) |

## Từ T3-B (Chặng 2A, 25/11/2026)

| # | File | Chủ | Cần làm | Trạng thái |
|---|---|---|---|---|
| 1 | `public/audio/speaking/**` | M5 (Đợt 5 Speaking) | Render 841 file audio Speaking để đóng `[INV-S4]` trong `validate:data:release` | **NGOÀI AUDIT-MAX (`SR-05`)** |
| 2 | `src/games/v1-daily-run/V1DailyRun.tsx`, `placementData.ts` | T4-A / Đợt PB | V1 đã chuyển sang `words.core.json` ở G3; kiểm nốt `placementData.ts` ở Đợt PB nếu còn đọc `words.json` đầy đủ | **V1 ĐÃ XỬ LÝ (G3)** |
| 3 | `src/core/content/schemas.ts` (dòng 170) | Đợt PB / điều phối | Mở rộng `CollocationItemSchema.bandTarget` sang `4..9` nếu gộp collocation band 4–6 vào `collocations.json` | **CÒN MỞ (Đợt PB)** |
| 4 | `public/data/speaking/part2.json` + `part3.json` | M5 (trước 01/01/2027) | Bổ sung ≥ 30 cặp thẻ `2027-Q1` kèm audio Speaking | **CHỜ M5** |

## Từ T3-A (25/11/2026) — **ĐÃ ĐÓNG (T4-C Chặng 1)**

| # | File | Chủ | Cần làm | Trạng thái |
|---|---|---|---|---|
| 1 | `src/games/w1-essay-lab/W1EssayLab.tsx`, `src/features/portfolio/PortfolioScreen.tsx` | **T4-C** | Đổi 7 chỗ `var(--color-on-accent, #0f172a)` thành `var(--color-on-accent)` → `hardcoded-colors.mjs` báo 0 lỗi / 198 file toàn repo | **ĐÃ XỬ LÝ (T4-C Chặng 1)** |
| 2 | `src/app/screens/DevComponentsScreen.tsx` (dòng 498) | T3-A | Bỏ chuỗi `#3B82F6` trong text mô tả | **ĐÃ XỬ LÝ (T3-A Chặng 3)** |
| 3 | `vite.config.ts` (`workbox.globIgnores`) + `tokens.css` | điều phối + T3-A | Hạ precache PWA về 1 312 KiB, CSS về 70 KB | **ĐÃ XỬ LÝ (`0bfe9c6`)** |

## Từ T3-C & Review Cổng G2/G3 (25/11/2026)

| # | File | Chủ | Cần làm | Trạng thái |
|---|---|---|---|---|
| 1 | `src/design/components/LiveCard.tsx` | T3-A | Thay lớp bóng sibling bằng `.live-card-depth::before` | **ĐÃ XỬ LÝ (`619a9e7`)** |
| 2 | `Pill.tsx:40`, `Sheet.tsx` (`--z-sheet=50`), `TodayDashboard.tsx` (1 primary), `vite.config.ts` (`server.fs.allow`) | điều phối (G3) | Vá lỗi từ `REVIEW-G3-A` & `REVIEW-T3-C-B` | **ĐÃ XỬ LÝ (`42acf07`, `80ea77f`)** |
| 3 | `src/features/settings/SettingsScreen.tsx` & `AudioProvider.tsx:72` | Đợt PB | `SettingsScreen.tsx` đã thu về 1 nút `primary` (D6, **T4-C Chặng 2**); **CHƯA ĐÓNG:** kiểm `AudioProvider.tsx:72` không ghi đè `sfxVolume=0` khi reload lúc `muted` | **CÒN MỞ (`AudioProvider.tsx`, Đợt PB)** |
| 4 | `scripts/qa/fold.mjs` & `scripts/validate/assets_credits.mjs` | Đợt PB / điều phối | **CHƯA ĐÓNG (từ kiểm định `18-KIEM-DINH-TAI-LIEU.md`):** Tạo `scripts/qa/fold.mjs` (cho `KIEM-THU` §2.2 #7) và nâng cấp `assets_credits.mjs` đọc `assets.manifest.json` + kiểm `sha256` + đồng bộ trần K6 (400 KB SFX, 10 MB tổng) | **CÒN MỞ (Đợt PB)** |

## Từ T4-A Chặng 2 (25/11/2026) — **ĐÃ ĐÓNG (T4-C Chặng 2)**

| # | File | Chủ | Cần làm | Trạng thái |
|---|---|---|---|---|
| 1 | `e2e/juice.spec.ts` (3 dòng `test.fixme`: `lên cấp`, `nhận huy hiệu`, `xong việc trong ngày`) | **T4-C** | Gỡ sạch 3 `test.fixme`, viết 3 bài E2E thật kiểm ≥ 3 kênh (kèm `MilestoneRituals` + `TodayDashboard` dailyGoal + cleanup) và 3 bài E2E Hệ Bùa; `fixme/skip` = 0, `24/24` PASS | **ĐÃ XỬ LÝ (T4-C Chặng 2)** |
