# KẾ HOẠCH · T4-A (Chặng 1 G3 ĐẠT · Chặng 2: V2 → V3 → R1 → R2)

- **Worktree / cổng:** `D:\English-wt\T4-A` (`audit-max/T4-A`) · `vite 5261`, `PW_PORT 5271`, `preview 4201`.
- **Chặng 1 (G3 ĐẠT):** V1 Daily Run + Recap V1 — 616/616 unit test, 0 CHẶN/NẶNG, 7/7 E2E V1 xanh.

## 1. Chức năng hiện có phải bảo toàn 100% (SR-80/SR-90)
- **V2 (`/play/v2`):** Chọn lò (3 lò gợi ý + Sheet Đổi lò) · Nung (3 mẫu + chọn 2 câu đúng, phím 1–3/Enter) · Đập (cloze + Gợi ý H + Nộp Enter + Kệ đã rèn) · Tôi (chọn 1 hoặc nhiều cụm bẫy 1–4 + Xác nhận + Gõ sửa) · Tự viết Lv7+ (checklist) · Sprint 60s (Kết thúc sớm, kỷ lục) · Nghe phát âm · Recap + Ôn lại sai (≤ 5) + Về Hôm nay.
- **V3 (`/play/v3`):** Đoạn văn listbox (chạm/kéo chọn cụm, phím mũi tên/Shift+mũi tên/Space) · Cược Chắc/Thử (phím 1/2, tắt Exam) · Không có trong đoạn (N) · Khoá mục tiêu (Enter) · Giải thích + chú giải bẫy · Recap + Ôn sai + Về Hôm nay.
- **R1 (`/play/r1`):** 3 chế độ (Phán quyết / Bài luyện / Thi 20p ExamFrame) · Tab Bài đọc (PassageView + Highlighter Chọn câu/Từ vựng) & Lời khai · TRUE/FALSE/NOT GIVEN (1/2/3, T/F/N) · Không tìm thấy thông tin trực tiếp · Con dấu CHUẨN + Phán quyết sắc bén · Chọn bài đọc · Recap + Ôn sai.
- **R2 (`/play/r2`):** Chấm từng đoạn / Chấm cả bài / Thi 20p (`ExamFrame`) · Bôi ý chính (`Highlighter`) · Kho tít + gắn/kéo/phím 1–9/0 · Thu gọn/mở đoạn mở đầu · Nộp đoạn / Nộp cả bài + Trang báo hoàn chỉnh (lật nhịp 120ms) · Chọn bài · Recap + Ôn sai.

## 2. Hạng mục Chặng 2 & Fixer Vòng 1
| Game | Hạng mục chính | Mã |
|---|---|---|
| V2 | `useFxTier` E0→E3, spark+SFX+`numberPop` mọi chặng, sai lắc ±6px 0 hạt; trần combo ×2, thưởng lò 20 XP, `maxCombo` Recap; nạp nhanh `words.core.json`; 3 lò gợi ý; HUD không cắt chữ/wrap Sprint; `J9` CSS keyframes | J1,J9,L-7,SR-42 |
| V3 | `useFxTier` E0→E3, mở nền paraphrase 350ms + `highlight` lệch 80ms + 10 hạt; sai lắc thẻ ±6px; cược Chắc/Thử phím 1/2 (tắt Exam); trần combo ×2; feedback + nút Lượt tiếp gọn trong 667/844; `Lần sau để ý` | J1,J9,PP-03 |
| R1 | `useFxTier` E0→E3 (tắt Exam kể cả `passage_exam`); PassageView sạch (`J3/J10`), `Từ vựng`; con dấu đỏ `CHUẨN` (`-8°`) + 5 liên tiếp; 4 tia + `highlight` 80ms + sai lắc thẻ; `caretPositionFromPoint`; 3 nút phán quyết trọn trong `375/390` | B7,J3,SR-42 |
| R2 | `ExamFrame` cho `mode=exam` (0 XP/0 Lexi); lật nhịp 120ms đủ 100% đoạn (`opacity:1`); banner feedback mobile nội tuyến dưới đoạn đang làm; thu gọn đoạn mở đầu để đoạn B vào màn đầu; thuần Việt nhãn bẫy | B7,D7,SR-42 |
| QA | 0 HEX cứng trong scope T4-A (`SR-43`); mở rộng `e2e/juice.spec.ts` kiểm `boundingBox`, Exam, `opacity:1` | SR-43,KIEM-THU |

## 3. Lệnh kiểm chứng
```powershell
npx tsc --noEmit -p .
npm test
npm run validate:data
node scripts/qa/hardcoded-colors.mjs
$env:PW_PORT="5271"; $env:PW_PREVIEW_PORT="4201"; $env:PW_CHANNEL="chrome"; npx playwright test e2e/m1.spec.ts e2e/m2.spec.ts e2e/juice.spec.ts --project=chromium
npx vite build && node scripts/qa/size-budget.mjs
```
