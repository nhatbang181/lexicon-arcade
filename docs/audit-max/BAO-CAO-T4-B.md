# Báo cáo T4-B · Juice & "Vui thật" cho L1 Trap Detector & L2 Dictation Ladder

- **Worktree / Nhánh:** `D:\English-wt\T4-B` · `audit-max/T4-B` (đã đồng bộ `master` `06724e6`)
- **Phạm vi file độc quyền:** chỉ sửa trong danh sách `T4-B` + `e2e/juice-listening.spec.ts` (AD cấp quyền trong `DECISIONS.md`). Không sửa `LUAT.md`, `KIEM-THU.md`, `cong-cu/**`, `DECISIONS.md`, `e2e/juice.spec.ts`.

## 1. Hạng mục đã thực hiện

| Mã / Yêu cầu | File | Thay đổi chính |
|---|---|---|
| **L1-07** Chấm dự đoán loại đáp án | `src/games/l1-trap-detector/engine.ts`, `L1TrapDetector.tsx`, `engine.test.ts` | Bổ sung `inferExpectedPredictionTypes` + `gradePredictions` (`+2 XP`/đúng, `0 XP` ở Exam/Retry); hiển thị huy hiệu `Dự đoán chuẩn: X/Y (+Z XP)` ở header Debrief và nhãn ✓/✗ từng câu. |
| **Juice Debrief L1 (`03` §3 #11) & Recap** | `src/games/l1-trap-detector/L1TrapDetector.tsx`, `engine.ts` | Gắn nhãn bẫy đúng (`!audioPlaying && !examMode`): mở vùng 350 ms bằng `transform`/`opacity` (`SR-44`) + `correct` + `highlight` lệch 80 ms + 10 hạt `spark` + `+5 XP` bay + haptic. Sai: lắc thẻ `±6 px / 300 ms` (`L-7`) + viền `--color-wrong` + `wrong` SFX + **0 hạt**, không rung `body`. Nối `RecapScreen` Balatro (`baseXp`, `bonusLabel`, `mascotSay` ≤ 12 từ, `nextTask`). |
| **Thang leo tốc độ L2 (`01` §6.3) & XP (`01` §5)** | `src/core/audio/trackPlayer.ts`, `src/games/l2-dictation-ladder/engine.ts`, `L2DictationLadder.tsx`, `engine.test.ts` | Mở rộng `ALLOWED_PLAYBACK_RATES` (`0.75..1.25×`). 4 tầng tốc độ `0.85×→1.0×→1.15×→1.25×`, đúng 3 câu liền (không dùng `0.75×`, không chỉnh tay, không Exam) tự mở tầng kế tiếp + `levelUp` SFX + 16 hạt `star` + `LÊN TẦNG!` pop + haptic + banner. XP nền 15 XP sản xuất, combo trần `×2`, câu sai `< 70%` 0 XP (`PP-C2`), Exam 0 XP/0 combo (`B7`). |
| **Phản hồi L2 (`03` §3 #3–6), `FeedbackPanel` & `RecapScreen`** | `src/games/l2-dictation-ladder/L2DictationLadder.tsx` | Đúng (`≥ 90%`): hit-stop 55 ms + scale `1→1.06→1` + `correct` (cao độ theo combo) + 14 hạt `spark` + `+XP` pop + haptic (mốc x3/x5/x10 thêm `streak` + 10 `ember`). Gần đúng (`70–89%`): highlight từ + `highlight` 0.9×. Sai (`< 70%`): lắc thẻ `±6 px / 300 ms` + `wrong` + **0 hạt**. Nối `FeedbackPanel` (`nextTipVi`) + `RecapScreen` Balatro (`mascotSay` ≤ 12 từ). |
| **Luật im lặng & iPhone (`J3, J7, J9, J10, B7, SR-42`)** | `L1TrapDetector.tsx`, `L2DictationLadder.tsx` | Khóa `sfxEngine.setBlocked(trackState.status === 'playing')` + guard trước mọi SFX/hạt/pop/haptic; 0 Lexi ở vùng làm câu; tắt juice & pulse ở Exam/reduced-motion; nút tầng tốc độ L2 `≥ 44 px`; tối ưu kiểm `HEAD` audio L2 theo bậc hiện tại trước để màn L2 mở ngay (không kẹt skeleton) mà mọi câu vào phiên vẫn qua `HEAD` thật (`L2-01`/`SR-22`); sửa cảnh báo React `borderColor`/`borderLeftColor` khi đổi viền trên `<Card>`. |
| **E2E Juice Listening** | `e2e/juice-listening.spec.ts`, `docs/audit-max/KE-HOACH-T4-B.md` | Thêm 4 test E2E phủ L1-07, L1 gắn nhãn bẫy đúng/sai/im lặng khi phát audio/Exam/Recap, L2 đúng/gần đúng/sai/3 câu lên tầng/Recap, HUD iPhone `390×844` & `375×667` (`top ≤ 80 px`, 0 tràn ngang, 0 Lexi). |

## 2. Kết quả cổng kiểm chứng (số đo thật)

| Cổng | Lệnh | Kết quả |
|---|---|---|
| TypeScript | `npx tsc --noEmit -p .` | **0 lỗi** (exit 0) |
| Unit tests | `npm test` | **57/57 file · 620/620 test PASS** (13.74 s; L1: 31, L2: 33) |
| Dữ liệu (dev) | `npm run validate:data` | **PASS** (32 episodes, 700 dictation, 153/153 asset credits) |
| Màu cứng | `node scripts/qa/hardcoded-colors.mjs` | **0 chỗ** trong toàn bộ file của `T4-B` (7 chỗ còn lại thuộc `PortfolioScreen.tsx` & `W1EssayLab.tsx` của `T4-C`) |
| E2E M3 + Juice Listening | `PW_PORT=5272 PW_PREVIEW_PORT=4202 PW_CHANNEL=chrome npx playwright test e2e/m3.spec.ts e2e/juice-listening.spec.ts --project=chromium` | **7/7 PASS** (49.7 s, **0 console error**) |
| Audit UI (7 khung × 2 theme) | `BASE_URL=http://127.0.0.1:5262 node docs/audit-max/cong-cu/audit-ui.mjs --route play/l1,play/l2 --vp 390x844,375x667,430x932,820x1180,1180x820,1280x800,1366x768 --theme dark,light --out docs/audit-max/anh-sau/T4-B` | **0 CHẶN · 0 NẶNG · 0 NHẸ** (28/28 lượt) |
| Build & ngân sách | `npx vite build && node scripts/qa/size-budget.mjs` | **0 vượt ngưỡng · 0 rò dev/test** — entry `#/` `214.91 KB` gzip (≤ 250), CSS `71.89 KB` (≤ 130), L1 `25.96 KB` gzip, L2 `17.75 KB` gzip (≤ 120), precache `1361.2 KiB` (≤ 1500) |

## 3. Bằng chứng ảnh & video (`docs/audit-max/anh-sau/T4-B/`)
- **28 ảnh `audit-ui.mjs`:** `play/l1` và `play/l2` × 7 khung (`390x844`, `375x667`, `430x932`, `820x1180`, `1180x820`, `1280x800`, `1366x768`) × 2 theme (`dark`, `light`). Đã mở xem trực tiếp ảnh `390x844` và `375x667` bằng `read_file`.
- **6 ảnh sau tương tác ở `390x844`:** `390x844-dark-play_l1-debrief.png`, `390x844-dark-play_l1-recap.png`, `390x844-dark-play_l2-correct-tierup.png`, `390x844-dark-play_l2-partial.png`, `390x844-dark-play_l2-wrong.png`, `390x844-dark-play_l2-recap.png`.
- **1 video tương tác `390x844`:** `390x844-dark-t4b-interaction.webm`.

## 4. Chức năng giữ nguyên (`SR-90`)
- Giữ 100% danh sách nút, 5 pha L1, 381/381 bài test chấm đáp án Listening, lọc MP3 thật, E2E chéo L1 → V1 (`ltrap_replay`), modal thoát Exam, Retry 0 XP, 10 bậc WPM L2, Levenshtein mức từ, thống kê 5 loại lỗi và toàn bộ `data-testid` của `e2e/m3.spec.ts`.

## 5. Quyết định kỹ thuật
- **Tối ưu kiểm `HEAD` audio ở L2:** thay vì chặn màn hình chờ 700 yêu cầu `HEAD` nối tiếp trước khi hiển thị giao diện mở đầu, `L2DictationLadder` kiểm `HEAD` ngay cho nhóm câu thuộc bậc đang chọn (~50 câu) rồi xác minh phần còn lại ở nền (và kiểm theo nhu cầu khi đổi bậc sớm). Mọi câu đưa vào phiên vẫn qua kiểm `HEAD` thật (`L2-01`, `SR-22`).
- **Viền sai trên `<Card>`:** dùng `ring-2 ring-[var(--color-wrong)]` thay cho `style.borderColor` để không xung đột với `borderLeftColor` của `Card` khi rerender (loại bỏ cảnh báo console của React).
