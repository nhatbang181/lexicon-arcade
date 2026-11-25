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
- **Tối ưu kiểm `HEAD` audio ở L2:** thay vì bắn 700 yêu cầu `HEAD` đồng thời gây nghẽn kết nối HTTP/1.1, `L2DictationLadder` chọn 10 câu ứng viên cho phiên hiện tại và kiểm `HEAD` thật đúng 10 file MP3 trước (nếu thiếu file tự bù từ các câu cùng bậc và kiểm khi người học chuyển bậc). Mọi câu vào phiên đều qua kiểm `HEAD` thật (`L2-01`, `SR-22`), đồng thời tránh nghẽn tải icon/ảnh.
- **Viền sai trên `<Card>`:** dùng `ring-2 ring-[var(--color-wrong)]` thay cho `style.borderColor` để không xung đột với `borderLeftColor` của `Card` khi rerender (loại bỏ cảnh báo console của React).

## 6. Vòng Fixer 1 (xử lý phản hồi `REVIEW-T4-B-A.md` & `REVIEW-T4-B-B.md`)

| Hạng mục / Mã lỗi | Thay đổi đã thực hiện | Cổng xác nhận |
|---|---|---|
| **CHẶN `SR-24, B7, 01 §5`** L1 Exam thưởng XP | `src/games/l1-trap-detector/engine.ts`: `computeBaseAndBonusXp`, `submitTrapLabel`, `buildL1BonusLabel`, `buildL1ProgressPayload`, `buildL1SessionSavePayload` trả tuyệt đối `0 XP` khi `mode === 'exam'` hoặc `isRetry` (kể cả khi gắn nhãn bẫy đúng ở Exam Debrief). | Unit test mới trong `l1/engine.test.ts` (32/32 PASS) |
| **CHẶN `SR-42, B5`** L1 Preview & Listening mobile `390×844` / `375×667` | `L1TrapDetector.tsx`: đưa nhóm câu hỏi lên đầu (`order-1`, `top ≈ 64 px ≤ 80 px`), chuyển thanh điều khiển + thanh phát audio gọn `≤ 44 px` (`l1-mobile-audio-bar`) neo đáy vùng ngón cái trên `< 768 px` (desktop `md:` giữ sticky top + `<TrackPlayer>`). | E2E `juice-listening.spec.ts` đo trực tiếp `l1-first-question-group` `top ≤ 80 px`, `Q1`/`Q2` trong khung + ảnh `390x844-dark-play_l1-listening.png` |
| **CHẶN `SR-42, B5`** L2 Playing `375×667` iPhone SE | `L2DictationLadder.tsx`: thu gọn `l2-hud` 1 hàng, đặt `l2-play-btn` & `l2-slow-play-btn` gọn, `l2-speed-ladder` 1 hàng ngang phía dưới `l2-play-card` ở mobile để ô gõ + `l2-submit-btn` nằm trọn `bottom ≤ 667 px`. | E2E `juice-listening.spec.ts` assert cứng `submitBtnBottom ≤ vp.height` + ảnh `375x667-dark-play_l2-playing.png` |
| **CHẶN `KIEM-THU §3.2`, R2, R4, `D6`** Sảnh Khởi Chạy L1 & L2 | Nâng cấp `play/l1` Picker và `play/l2` Intro bằng `<LiveCard>` + ≥ 7 icon màu Fluent 3D (`32–48 px`) + minh họa SVG + Lexi `<Mascot state="co-vu" size={72} />` trong `data-mascot-ok="true"` (ẩn 100% khi vào câu hỏi/Exam); L1 chỉ còn đúng **1 nút `primary`** cho bài đang chọn nằm trọn trong màn đầu `375×667` & `390×844` (các thẻ khác dùng `secondary`). | `audit-ui.mjs` 28/28 lượt: **0 CHẶN · 0 NẶNG · 0 NHẸ**, `colorIcons = 7–10`, `mascots = 1` ở mọi khung (kể cả `390` & `375` dark/light) |
| **NẶNG & NHẸ (`SR-45, J3, J1, D7, B6, D6`)** | (a) L1 Debrief: tách lớp nền highlight `scaleX` riêng khỏi `<p>`, tắt animation khi `trackState.status === 'playing'`, chip bẫy dùng `var(--font-body)`. (b) L2 Gần đúng (`70–89%`): thêm nhấp nháy gạch chân 2 lần 400 ms cho từ sai/thiếu + loé 30 ms/từ cho từ đúng + `emit('spark', 6)`. (c) Đổi `Training`/`Level`/`Cấp`/`Bậc` sang `Luyện tập` & `Band ≈ x.x` (`formatBandLabel`). (d) Bỏ `+` thừa trong `bonusLabel`, tô `--color-text-dim` cho `+0 XP` khi sai ở L2, `buildL2SessionSavePayload` truyền `mode: state.examMode ? 'exam' : 'training'`, lời Lexi điểm thấp khích lệ (≤ 12 từ), nút phụ banner lên bậc Recap L2 dùng `secondary`. | `tsc` 0 lỗi · `npm test` **57/57 (621/621 PASS)** · `validate:data` PASS · `hardcoded-colors` 0 (file T4-B) · `contrast` **144/144 PASS** · E2E **7/7 PASS** · `vite build` + `size-budget` OK (entry `214.92 KB` gzip, CSS `72.72 KB`, L1 `27.74 KB`, L2 `18.71 KB`, precache `1362.04 KiB`, 0 rò) |
