# Kế hoạch T4-B — Juice & "Vui thật" cho L1 Trap Detector & L2 Dictation Ladder

- **Worktree / Nhánh / Port:** `D:\English-wt\T4-B` (`audit-max/T4-B`) · `vite 5262`, `PW_PORT=5272`, `PW_PREVIEW_PORT=4202`
- **Ưu tiên thiết bị:** iPhone `390×844` & `375×667` ưu tiên 1; `430×932`, `820×1180`, `1180×820`, `1280×800`, `1366×768`.

## 1. Danh sách chức năng & nút giữ nguyên 100% (`SR-80`, `SR-90`)
- **L1 (`#/play/l1`):**
  - Picker: nút Quay lại, chọn Training/Exam (`l1-mode-training`, `l1-mode-exam`), slider cấp độ 1–10, lọc Part `Tất cả/1/2/3/4`, thẻ bài lọc theo MP3 thật (`L1-01`), badge `Đã làm Exam` (`L1-09`), nút Bắt đầu (`l1-start-*`).
  - 5 pha `preview → listening → review (Exam 30s) → debrief → recap`: Timer đếm ngược, nút Đổi bài (kèm modal xác nhận thoát Exam), Bắt đầu nghe, Nộp bài (kèm modal xác nhận nộp sớm Training), TrackPlayer, Waveform, QuestionNav + gắn cờ, MapView + AnswerInput + ChoiceButton, chip dự đoán (`l1-pred-*`), cảnh báo chuyển tab Exam, cấm transcript Exam (`SR-23`), lưu giữa phiên (`saveProgress`) + xuất thẻ chéo `ltrap:*#ltrap_replay`, `vocab:*#listen_spell`.
  - Debrief & Recap: lọc `Chỉ câu sai / Tất cả`, nút `Nghe đoạn đáp án / Nghe đoạn bẫy`, transcript highlight bấm tua từng câu, chip gắn nhãn bẫy (`debrief-trap-chip-*`), nút `Hoàn tất & xem Recap`, Retry chỉ ôn câu sai (`0 XP`, `L1-08`), toàn bộ `data-testid` của `e2e/m3.spec.ts`.
- **L2 (`#/play/l2`):**
  - Intro: nút Thoát, chọn bậc 1–10 trên `LadderRail` (`l2-level-rung-*`), nút `Bắt đầu phiên` (`l2-start-btn`), lọc MP3 thật (`L2-01`) + tránh lặp 7 ngày + ưu tiên thẻ đến hạn (`L2-02`).
  - Playing & Graded: HUD tiến độ (`l2-progress-counter`), chấm lượt phát (`l2-play-dots`), `+XP`, chuỗi combo, thanh tầng tốc độ `T1..T4` (`l2-speed-tier-*`), nút Phát `R` (`l2-play-btn`), Phát chậm `0.75×` (`l2-slow-play-btn`), ô gõ `Enter` (`l2-answer-input`), nút Nộp (`l2-submit-btn`), diff màu Levenshtein mức từ (`l2-diff-view`), `Điểm nghe khó` (`l2-focus-tips`), `FeedbackPanel`, nút `0.75× đoạn này` (`l2-replay-slow-btn`), nút `Câu tiếp theo` (`l2-next-btn`), lưu `dict:*#dict_full` & `vocab:*#listen_spell`.
  - Recap: banner lên bậc (`l2-promotion-banner`, `l2-accept-promotion-btn`), `RecapScreen`, thống kê 5 loại lỗi (`l2-error-stats`), Retry câu sai (`0 XP`, `L2-12`).

## 2. Nâng cấp T4-B & Luật cứng
- **Im lặng khi nghe (`J3`, `J7`, `J10`) & Exam (`B7`):** khi `trackState.status === 'playing'` khóa `sfxEngine.setBlocked(true)`, 0 SFX/hạt/Lexi/motion vùng chữ học; Exam 0 XP/combo/hạt/SFX (chỉ timer + `countdownEnd`).
- **L1-07:** chấm dự đoán loại đáp án (`+2 XP`/đúng, 0 XP ở Exam/Retry), hiện ✓/✗ từng câu + huy hiệu `Dự đoán chuẩn` ở Debrief.
- **Juice L1 (`03` §3 #11) & Recap:** gắn nhãn bẫy đúng mở vùng 350ms (`transform/opacity`, `SR-44`) + `correct` + `highlight` lệch 80ms + 10 hạt + `+5 XP` bay + haptic; sai lắc thẻ ±6px/300ms + viền đỏ + `wrong`, 0 hạt (`L-7`); `RecapScreen` Balatro + `mascotSay` ≤ 12 từ + `nextTask`.
- **L2 thang leo tốc độ (`01` §6.3), XP (`01` §5) & Juice (`03` §3 #3–6):** 4 tầng `0.85×→1.0×→1.15×→1.25×`, đúng 3 câu liền tự mở tầng + `levelUp` + 16 hạt + `LÊN TẦNG!`; nền 15 XP sản xuất, combo trần `×2`, câu sai < 70% 0 XP (`PP-C2`); Đúng/Gần đúng/Sai ≥ 3 kênh (sai lắc ±6px, 0 hạt) + `FeedbackPanel` + `RecapScreen` động.
- **Lệnh kiểm chứng:**
  - `npx tsc --noEmit -p .` · `npm test` · `npm run validate:data` · `node scripts/qa/hardcoded-colors.mjs`
  - `$env:PW_PORT="5272"; $env:PW_PREVIEW_PORT="4202"; $env:PW_CHANNEL="chrome"; npx playwright test e2e/m3.spec.ts e2e/juice-listening.spec.ts --project=chromium`
  - `$env:BASE_URL="http://127.0.0.1:5262"; node docs/audit-max/cong-cu/audit-ui.mjs --route play/l1,play/l2 --vp 390x844,375x667,430x932,820x1180,1180x820,1280x800,1366x768 --theme dark,light --out docs/audit-max/anh-sau/T4-B`
  - `npx vite build && node scripts/qa/size-budget.mjs`
