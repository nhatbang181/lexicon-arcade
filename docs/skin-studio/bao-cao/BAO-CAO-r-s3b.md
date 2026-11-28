# BÁO CÁO `r-s3b-codemod` (Chặng 3 · Codemod di trú phản hồi về Juice Bus)

- **Đã làm:** Tạo codemod AST (`typescript`) `scripts/codemod/juice-migrate.mjs` (`--dry` / `--apply`), gom toàn bộ lời gọi phản hồi trực tiếp (`playSfx`, `playFoley`, `sfxEngine.play`, `emit`, `clearFxCanvas`, `haptic`, `numberPop`, `screenPunch`, `celebrate`) trong `src/games/**` + `src/features/**` về `juice(...)`, tự dọn import & biến toạ độ/tỷ lệ thừa, bảo toàn 100% allowlist hệ thống (`BA-SK-20`: 6 lời gọi `countdownEnd`), giữ nguyên logic game & JSX.
- **File tạo/sửa:** `scripts/codemod/juice-migrate.mjs`, `docs/skin-studio/bao-cao/CODEMOD-TODO.md` (71 mục `file:dòng` cho Chặng 4 nối `reportAnswer()` & tinh chỉnh), 21 file trong `src/games/**` & `src/features/**`, và cập nhật mock `juice` tối thiểu trong `src/features/vocab/vocabStudio.test.tsx`.
- **Cổng đo:**
  - `npm run qa:juice`: **0** lời gọi trực tiếp vi phạm (giảm từ 295 → **0**; bảo toàn **6** lời gọi allowlist; quét 167 file) · chạy lại `--dry` idempotent = **0** thay đổi.
  - `npx tsc --noEmit -p .`: **0 lỗi** · `npm test -- --run`: **117/117 files, 1034/1034 tests PASS**.
  - `npm run qa:colors`: **0** · `npm run qa:jargon`: **0** · `npm run qa:skin-contract`: **0 lỗi, 0 cảnh báo**.
- **Lưu ý cho Chặng 4 / `r-s3a`:** Toàn bộ 61 điểm chấm đúng/sai cần nâng cấp lên `reportAnswer({ attempt, hintUsed, partial })`, 6 điểm helper tách rời/tinh chỉnh (`V2CollocationForge`, `R2`, `W1`, `W2`) và 4 chỗ gỡ `clearFxCanvas()` đã ghi rõ `file:dòng` trong `docs/skin-studio/bao-cao/CODEMOD-TODO.md`.
