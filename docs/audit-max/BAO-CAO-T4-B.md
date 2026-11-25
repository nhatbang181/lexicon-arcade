# Báo cáo T4-B · Juice & "Vui thật" cho L1 Trap Detector & L2 Dictation Ladder

- **Worktree / Nhánh:** `D:\English-wt\T4-B` · `audit-max/T4-B` (đã đồng bộ `master` `06724e6`)
- **Phạm vi file độc quyền (`SR-01`):** chỉ sửa trong danh sách `T4-B` + `e2e/juice-listening.spec.ts` (AD cấp quyền trong `DECISIONS.md`). Không sửa `LUAT.md`, `KIEM-THU.md`, `cong-cu/**`, `DECISIONS.md`, `e2e/juice.spec.ts`.

## 1. Hạng mục đã thực hiện

| Mã / Yêu cầu | File | Thay đổi chính |
|---|---|---|
| **L1-07** Chấm dự đoán loại đáp án | `src/games/l1-trap-detector/engine.ts`, `L1TrapDetector.tsx`, `engine.test.ts` | `inferExpectedPredictionTypes` + `gradePredictions` (`+2 XP`/đúng, `0 XP` ở Exam/Retry); hiện huy hiệu `Dự đoán chuẩn: X/Y (+Z XP)` ở Debrief và ✓/✗ từng câu. |
| **Juice Debrief L1 (`03` §3 #11) & Recap** | `src/games/l1-trap-detector/L1TrapDetector.tsx`, `engine.ts` | Gắn nhãn bẫy đúng (`!audioPlaying && !examMode`): mở vùng 350 ms tách nền `scaleX` khỏi `<p>` (`SR-44/45`) + `correct` + `highlight` lệch 80 ms + 10 `spark` + `+5 XP` bay + haptic. Sai: lắc thẻ `±6 px / 300 ms` (`L-7`) + viền `--color-wrong` + `wrong` + **0 hạt**, không rung `body`. Nối `RecapScreen` Balatro (`baseXp`, `bonusLabel`, `mascotSay` ≤ 12 từ, `nextTask`), bỏ `sessionDone` trùng. |
| **Thang leo tốc độ L2 (`01` §6.3) & XP (`01` §5)** | `src/core/audio/trackPlayer.ts`, `src/games/l2-dictation-ladder/engine.ts`, `L2DictationLadder.tsx`, `engine.test.ts` | 4 tầng tốc độ `0.85×→1.0×→1.15×→1.25×` (`ALLOWED_PLAYBACK_RATES`), đúng 3 câu liền (không dùng `0.75×`, không chỉnh tay, không Exam) mở tầng mới + `levelUp` + 14 `star` + `LÊN TẦNG!` + haptic + banner. XP nền 15 XP sản xuất, combo trần `×2`, câu sai `< 70%` 0 XP (`PP-C2`), Exam 0 XP/0 combo (`B7`). |
| **Phản hồi L2 (`03` §3 #3–8), `FeedbackPanel` & `RecapScreen`** | `src/games/l2-dictation-ladder/L2DictationLadder.tsx`, `engine.ts` | Đúng (`≥ 90%`): hit-stop 55 ms + scale `1→1.06→1` + `correct` (pitch theo combo) + 14 `spark` + `+XP` pop + haptic; mốc x3/x5/x10 thêm HUD punch + `l2-combo-pill` pop + `streak` tăng cao độ + 10/24 `ember`. Gần đúng (`70–89%`): highlight từ 2 nhịp + loé 30 ms/từ + `highlight` 0.9× + 6 `spark`. Sai (`< 70%`): lắc thẻ `±6 px / 300 ms` + `wrong` + **0 hạt** (vỡ chuỗi ≥ 3 thêm 6 `smoke` + pill rơi nhẹ). Chuyển câu: `flip` 0.95–1.05× + trượt thẻ + shimmer tiến độ. Hạt/số bay neo vào `xpBadgeRef` trên HUD (`J3`). Tách `correctBaseXpTotal`/`partialXpTotal` để công thức Balatro khớp 100% `totalXp` (`UX-04`). |
| **Luật im lặng, Sảnh khởi chạy & iPhone (`J3, J7, J9, J10, B5, B7, D5, D6, SR-42`)** | `L1TrapDetector.tsx`, `L2DictationLadder.tsx`, `TrackPlayer.tsx` | Khóa `sfxEngine.setBlocked(trackState.status === 'playing')` + guard trước mọi SFX/hạt/pop/haptic; 0 Lexi ở vùng làm câu/Exam; Sảnh L1 & L2 dùng `<LiveCard>` (tắt `breathing` quanh nút CTA, giữ `tilt` + huy hiệu động), 8–9 icon màu Fluent 3D, `<Mascot state="co-vu" showBubble say>` ≤ 12 từ, đúng **1 nút `primary`**; kiểm 10 `HEAD` audio thật theo phiên ở L2. |
| **Bảo toàn FSRS & Retry (`SR-22, B3, G4`)** | `l1/engine.ts`, `l2/engine.ts`, `L1TrapDetector.tsx`, `L2DictationLadder.tsx` | `buildL1SessionSavePayload` trả `updatedCards: []` (chỉ tạo thẻ mới qua `buildL1UserItems` + `upsertWithCard`, không `bulkPut` đè lịch FSRS cũ). `createL1RetrySession` & `createL2RetrySession` cắt tối đa **5 câu sai**, `0 XP`, `updatedCards: []`, `reviews: []`, `build*UserItems() === []`. |
| **E2E Juice Listening** | `e2e/juice-listening.spec.ts`, `docs/audit-max/KE-HOACH-T4-B.md` | 4 test E2E kiểm L1-07, L1 Debrief đúng/sai/im lặng/Exam/Recap, L2 đúng/lên tầng/gần đúng/sai/Recap, và HUD iPhone `390×844` & `375×667` (`top ≤ 80 px`, `q2Bottom ≤ controlsTop`, `submitBtnBottom ≤ vp.height`, `overflowDebrief ≤ 0`, 0 Lexi). |

## 2. Kết quả cổng kiểm chứng hiện tại (sau Vòng Fixer 2)

| Cổng | Lệnh | Kết quả |
|---|---|---|
| TypeScript | `npx tsc --noEmit -p .` | **0 lỗi** (exit 0) |
| Unit tests | `npm test` | **57/57 file · 623/623 test PASS** (L1: 33, L2: 34) |
| Dữ liệu (dev) | `npm run validate:data` | **PASS** (32 episodes, 700 dictation, 153/153 asset credits) |
| Màu cứng | `node scripts/qa/hardcoded-colors.mjs` | **0 chỗ** trong toàn bộ file của `T4-B` (7 chỗ còn lại thuộc `PortfolioScreen.tsx` & `W1EssayLab.tsx` của `T4-C`) |
| Tương phản | `node scripts/qa/contrast.mjs` | **144/144 cặp PASS** (dark/light/exam, 0 dưới ngưỡng WCAG) |
| E2E M3 + Juice | `PW_PORT=5272 PW_PREVIEW_PORT=4202 PW_CHANNEL=chrome npx playwright test e2e/m3.spec.ts e2e/juice-listening.spec.ts --project=chromium` | **7/7 PASS** (0 console error) |
| Audit UI (7 khung × 2 theme) | `BASE_URL=http://127.0.0.1:5262 node docs/audit-max/cong-cu/audit-ui.mjs --route play/l1,play/l2 --vp 390x844,375x667,430x932,820x1180,1180x820,1280x800,1366x768 --theme dark,light --out docs/audit-max/anh-sau/T4-B` | **0 CHẶN · 0 NẶNG · 0 NHẸ** (28/28 lượt; `colorIcons = 8–9`, `mascots = 1`, `overflowX = 0`) |
| Build & ngân sách | `npx vite build && node scripts/qa/size-budget.mjs` | **0 vượt · 0 rò dev/test** — `#/` `214.93 KB` gzip (≤ 250), CSS `75.89 KB` (≤ 130), L1 `27.89 KB`, L2 `19.41 KB` (≤ 120), precache `1365.21 KiB` (≤ 1500) |

## 3. Bằng chứng ảnh & video (`docs/audit-max/anh-sau/T4-B/`)
- **28 ảnh `audit-ui.mjs`:** `play/l1` & `play/l2` × 7 khung (`390x844`, `375x667`, `430x932`, `820x1180`, `1180x820`, `1280x800`, `1366x768`) × 2 theme (`dark`, `light`).
- **9 ảnh sau tương tác (`390x844` & `375x667`):** `375x667-dark-play_l1-preview.png`, `390x844-dark-play_l1-listening.png`, `390x844-dark-play_l1-debrief.png`, `390x844-dark-play_l1-recap.png`, `375x667-dark-play_l2-playing.png`, `390x844-dark-play_l2-correct-tierup.png`, `390x844-dark-play_l2-partial.png`, `390x844-dark-play_l2-wrong.png`, `390x844-dark-play_l2-recap.png`.
- **1 video tương tác `390x844`:** `390x844-dark-t4b-interaction.webm`. Đã mở kiểm trực tiếp ảnh `375x667`, `390x844` (dark/light), `1280x800` bằng `read_file`.

## 4. Chức năng giữ nguyên (`SR-90`) & Quyết định kỹ thuật
- Giữ 100% 5 pha L1, 381/381 test chấm đáp án Listening, lọc MP3 thật, E2E chéo L1 → V1 (`ltrap_replay`), modal thoát Exam, 10 bậc WPM L2, chấm mức từ, thống kê 5 loại lỗi và toàn bộ `data-testid` của `e2e/m3.spec.ts`.
- **Kiểm `HEAD` audio L2:** kiểm đúng 10 câu ứng viên phiên hiện tại (bù tự động nếu thiếu) để tránh nghẽn kết nối HTTP/1.1 khi tải 700 file mà vẫn đảm bảo 100% câu phát có MP3 thật (`L2-01`).
- **Viền sai `<Card>`:** dùng `ring-2 ring-[var(--color-wrong)]` thay `style.borderColor` để tránh xung đột với `borderLeftColor`.

## 5. Nhật ký sửa lỗi qua các vòng Review

| Vòng | Các lỗi đã đóng |
|---|---|
| **Fixer 1** | (1) `SR-24/B7`: L1 Exam 0 XP toàn bộ kể cả gắn nhãn bẫy. (2) `SR-42/B5`: L1 đưa câu hỏi lên `order-1` + thanh audio đáy `l1-mobile-audio-bar`; L2 thu gọn HUD/play/ladder để nút Nộp trong fold `375×667`. (3) Sảnh L1/L2 có `<LiveCard>` + Fluent 3D + `<Mascot>` + đúng 1 nút `primary`. (4) `SR-45`: tách nền `scaleX` khỏi `<p>` ở L1 Debrief, thêm nhấp nháy gần đúng ở L2, đổi thuật ngữ sang `Luyện tập` & `Band ≈ x.x`. |
| **Fixer 2** | (1) **`SR-22/B3` FSRS:** bỏ `createNewCard()` khỏi `buildL1SessionSavePayload.updatedCards`, mọi thẻ mới đi qua `buildL1UserItems` + `upsertWithCard`. (2) **`G4` Retry:** L1 & L2 Retry cắt ≤ 5 câu sai, `0 XP`, 0 đụng FSRS. (3) **`D5` Tràn ngang Debrief `390×844`:** thêm `min-w-0` & `overflow-x-hidden` trên `TrackPlayer` + Debrief grid (`0 px` overflow). (4) **`SR-42/B5/D6` Fold `375×667`:** L1 Preview dùng dải chip đoán 1 hàng cuộn ngang để Q1+Q2 trọn trên thanh đáy; L2 đẩy `l2-play-card` lên `order-1` (`top ≤ 80 px`), `l2-play-btn` viền phụ (chỉ `Nộp bài` là `primary`), `T1..T4` dạng `grid-cols-4`, hành động sau chấm bám đáy, tắt `breathing` trên `<LiveCard>` bọc nút CTA. (5) **`UX-04` & Juice `#6–8`, J3, J10:** tách `correctBaseXpTotal`/`partialXpTotal` (bỏ `comboMultiplier` trùng, đổi nhãn `Hoàn hảo 100%`); neo hạt/số bay L2 vào `xpBadgeRef` trên HUD, tách tọa độ `+XP` & `LÊN TẦNG!`; bổ sung `#6` HUD punch + combo pop + `streak` pitch + x10 24 `ember`, `#7` 6 `smoke` + pill vỡ chuỗi rơi nhẹ, `#8` `flip` 0.95–1.05× + trượt câu + shimmer; bỏ `sessionDone` trùng ở L1; `<Mascot showBubble say>` ≤ 12 từ, thay `band-70.webp` → `ui/goal.webp`, mở rộng `LadderRail` (`lg:col-span-5`) 0 dấu `...`, tăng tương phản slider L1 sáng, dọn tiếng Anh thừa (`Tự lưu câu khó`, `Dạng rút gọn`, nhãn bẫy thuần Việt). |
