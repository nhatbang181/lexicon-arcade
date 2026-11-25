# Kế hoạch T4-B — Juice + "Vui thật" cho L1 Trap Detector & L2 Dictation Ladder

- **Worktree / Nhánh:** `D:\English-wt\T4-B` (`audit-max/T4-B` từ `master` `88bc15a`)
- **Cổng riêng:** `vite 5262`, `PW_PORT=5272`, `preview 4202`
- **Ưu tiên thiết bị:** iPhone (`390×844`, `375×667`, `430×932`), tablet & desktop (`820×1180`, `1180×820`, `1280×800`, `1366×768`).

---

## 1. Danh sách chức năng giữ nguyên 100%

### L1 · Trap Detector
- Lọc bài theo file MP3 thật (`L1-01`), chặn thiếu audio (`audio_missing`), kiểm tra `hasRealScriptTimings`.
- Toàn bộ 381/381 đáp án Listening (`SR-90`), `scoreListeningAnswer`, `scoreMCQ`, phân loại lỗi (`no_answer`, `word_limit`, `spelling`, `plural`, `trap:<type>`, `wrong_content`).
- 5 pha `preview` → `listening` → `review` (Exam 30s) → `debrief` → `recap`, cấm transcript ở Exam (`SR-23`), cảnh báo chuyển tab Exam, khóa tua/pause ở Exam & Training lv ≥ 7 (`L1-13`), không tính Band khi làm lại Exam (`L1-09`) hoặc Retry (`L1-08`).
- Lưu tiến độ giữa phiên (`attemptRepo.saveProgress`, `registerProgressSaver`) và xuất thẻ chéo L1 → V1 (`ltrap:*#ltrap_replay`, `vocab:*#listen_spell`, `userItemRepo.upsertWithCard`).
- Toàn bộ `data-testid` hiện có phục vụ `e2e/m3.spec.ts`.

### L2 · Dictation Ladder
- Lọc pool theo MP3 thật (`L2-01`), chọn câu theo seed + ưu tiên thẻ đến hạn + tránh lặp 7 ngày (`L2-02`).
- Chuẩn hóa Levenshtein mức từ (`L2-04`: số chữ/số, viết tắt, gạch nối, UK/US, giờ a.m./p.m.), phân loại 5 loại lỗi (`final_consonant`, `weak_form`, `spelling`, `number`, `wrong_word`), gợi ý điểm nghe khó (`focusTips`).
- Thang 10 bậc WPM, giới hạn số lượt phát K theo level (`3/2/1`), 1 lượt chậm `0.75×` (−30%), tích lũy lỗi chính tả qua phiên (`L2-08`), phiên retry 0 XP (`L2-12`), lưu tiến độ `saveProgress` và tạo thẻ `dict:*#dict_full` + `vocab:*#listen_spell`.
- Toàn bộ `data-testid` hiện có phục vụ `e2e/m3.spec.ts`.

---

## 2. Luật cứng Im lặng khi đang nghe (`J3`, `J7`, `B7`, `J10`)
- Khi `trackState.status === 'playing'` (L1 đang phát track hoặc L2 đang phát câu):
  - `sfxEngine.setBlocked(true)` + guard tường minh trước mọi lệnh `playSfx`, `emit`, `numberPop`, `haptic`, `screenPunch`.
  - **0 SFX, 0 hạt bay, 0 chuyển động trên vùng câu hỏi, 0 Lexi (`J10`)**.
- Dùng `useFxTier({ examMode })`: ở `mode === 'exam'` tắt toàn bộ hiệu ứng cảm xúc/hạt/pop/shake, chỉ giữ đổi màu Timer + `countdownEnd`.

---

## 3. Nâng cấp L1 · Trap Detector
1. **L1-07 Chấm thật dự đoán loại đáp án (`01-GAME.md` §6.3):**
   - Bổ sung `inferExpectedPredictionTypes` + `evaluatePrediction` trong `src/games/l1-trap-detector/engine.ts`.
   - Khi chấm (`submitAndGrade`), đối chiếu từng dự đoán ở pha Preview với đáp án thật: mỗi dự đoán khớp cộng **`+2 XP`** (0 XP ở Exam hoặc Retry).
   - Lưu `predictionResults`, `predictionMatchedCount`, `predictionTotalCount`, `predictionXp` vào `L1SessionState` và cộng vào `totalXp`.
   - Hiển thị huy hiệu **`Dự đoán chuẩn: X/Y (+Z XP)`** ở header Debrief và trạng thái khớp trên từng thẻ câu.
2. **Juice Debrief & Tìm thấy bẫy (`03` §3 dòng 11):**
   - Gắn nhãn bẫy đúng (`!audioPlaying`): mở vùng bẫy 350ms + `playSfx('correct')` + `playSfx('highlight')` lệch 80ms + `emit('spark', 10)` + `numberPop('+5 XP')` + `haptic('correct')`.
   - Gắn nhãn bẫy sai (`L-7`): `screenPunch` `wrong-card` ±6px/300ms chỉ trên thẻ + viền `--color-wrong` + `playSfx('wrong')` + `haptic('wrong')` + **0 hạt**.
3. **Recap L1 động chuẩn T3-A:**
   - Truyền `correctCount`, `baseXp`, `bonusLabel` (tách thưởng Exam / dự đoán L1-07 / gắn nhãn bẫy), `mascotSay` dùng số liệu thật, `nextTask`/`onNextTask`, `examMode`, confetti tự động khi ≥ 80%.

---

## 4. Nâng cấp L2 · Dictation Ladder
1. **Thang leo tốc độ thật trong phiên (`01-GAME.md` §6.3):**
   - Mở rộng `ALLOWED_PLAYBACK_RATES` trong `src/core/audio/trackPlayer.ts` hỗ trợ `[0.75, 0.85, 0.9, 1, 1.15, 1.25]` (giữ nguyên tương thích cũ).
   - 4 tầng tốc độ trong phiên: Tầng 1 `0.85×` → Tầng 2 `1.0×` → Tầng 3 `1.15×` → Tầng 4 `1.25×` (hiển thị rõ tầng hiện tại + thanh tiến độ `0/3 → 3/3` câu đúng liền; tôn trọng chỉnh tay nếu người học tự đổi, không bật ở Exam).
   - Khi đúng **3 câu liền** (`effectiveScore >= 0.9 && !slowPlayUsed`) ở tốc độ hiện tại: tự động mở tầng tốc độ kế tiếp ngay trong phiên + banner ăn mừng ngắn + `playSfx('levelUp')` + `emit('star', 16)` + `numberPop('LÊN TẦNG!')` + `haptic('levelUp')`.
2. **Kinh tế XP & Combo thống nhất (`01-GAME.md` §5):**
   - Chuỗi combo câu đúng (`>= 90%`), hệ số combo `1.0× → 1.2× → 1.4× → 1.6× → 1.8× → 2.0×` (trần **`×2`**), nền 15 XP cho câu hoàn hảo.
   - Mốc combo x3/x5/x10 phát `playSfx('streak')` + `emit('ember', 10)`; vỡ combo (khi đang ≥ 3) báo nhẹ nhàng.
3. **Phản hồi Đúng / Gần đúng / Sai (`03` §3 dòng 3–6):**
   - **Đúng:** hit-stop 55ms (Full) + `scale 1→1.06→1` + `playSfx('correct', { rate: computeComboRate(combo) })` + `emit('spark', 14)` + `numberPop('+XX XP')` + `haptic('correct')`.
   - **Gần đúng (70–89%):** ký tự/từ sai gạch chân nổi rõ + loé nhẹ từng từ đúng + `playSfx('highlight', { rate: 0.9 })`.
   - **Sai (< 70%, `L-7`):** `screenPunch` `wrong-card` ±6px/300ms chỉ trên thẻ câu + viền `--color-wrong` + `playSfx('wrong')` + `haptic('wrong')` + **0 hạt**.
   - Tích hợp `FeedbackPanel` truyền `nextTipVi` từ `focusTips[0]` và nối `RecapScreen` chuẩn T3-A (`correctCount`, `baseXp`, `comboMultiplier`, `bonusLabel`, `mascotSay` thật, `nextTask`/`onNextTask`, confetti ≥ 80%).

---

## 5. Kiểm chứng
- Unit test mới trong `l1-trap-detector/engine.test.ts` (L1-07 +2 XP, 0 XP ở Exam/Retry) và `l2-dictation-ladder/engine.test.ts` (thang leo 3 câu đúng liền lên tầng + XP combo trần ×2).
- `npx tsc --noEmit -p .`, `npm test`, `PW_PORT=5272 PW_CHANNEL=chrome npx playwright test e2e/m3.spec.ts --project=chromium`.
- `audit-ui.mjs` trên cổng `5262` qua 7 viewport × 2 theme + chụp ảnh tương tác + mở xem bằng `read_file`.
- `node scripts/qa/hardcoded-colors.mjs`, `npx vite build && node scripts/qa/size-budget.mjs`.
