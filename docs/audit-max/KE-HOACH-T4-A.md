# KẾ HOẠCH · T4-A (Chặng 1 ĐÃ XONG G3 · Chặng 2: V2 → V3 → R1 → R2)

- **Nhánh / worktree:** `audit-max/T4-A` (`D:\English-wt\T4-A`), cổng riêng `vite 5261`, `PW_PORT 5271`, `preview 4201`.
- **Chặng 1 (G3 ĐẠT):** V1 Daily Run + Recap V1 — 616/616 test, 0 CHẶN/NẶNG audit-ui, 7/7 juice.spec.ts V1 xanh.

## 1. Chức năng hiện có phải bảo toàn 100% (SR-80/SR-90)

### V2 Collocation Forge (`/play/v2`)
- Lò Nung (nung): xem 3 mẫu, chọn đúng/sai, chọn nhiều cụm sai (tôi).
- Đặt (dap): điền cloze có gợi ý, nút Gợi ý (H), Nộp (Enter), phím 1–4 nếu có.
- Phát hiện (toi): highlight từ sai trong câu, nút Xác nhận, Sửa.
- Tự viết (write): gõ câu ví dụ, checklist.
- Sprint (sprint): 60 s điền nhanh, nút Kết thúc sớm, kỷ lục cá nhân.
- Recap: xem thống kê, Ôn lại sai (≤ 5), Về Hôm nay.
- Chọn Headword Sheet: danh sách lò với chủ đề, chọn trước phiên.

### V3 Paraphrase Radar (`/play/v3`)
- Vùng bài đọc + câu hỏi paraphrase nhiều lựa chọn (chunk từ).
- Chọn từng từ trong câu (highlight chunk), nút Khoá đáp án.
- Phím mũi tên + Enter điều hướng từ.
- Recap: thống kê, Ôn lại sai, Về Hôm nay.

### R1 TFNG Judge (`/play/r1`)
- Tab bài đọc (PassageView) / tab câu hỏi; chuyển tab bằng phím.
- Nút TRUE / FALSE / NOT GIVEN (phím 1/2/3 / T/F/N).
- Highlight bằng chứng trên bài đọc; sau submit hiện giải thích.
- Chọn passage (select), nút Tiếp (Enter), Ôn lại sai. Recap chuẩn.

### R2 Headline Editor (`/play/r2`)
- Kho tít + các đoạn bài; click/kéo gán tít cho đoạn.
- Nút Nộp bài, hiện kết quả từng đoạn.
- Chọn passage, Ôn lại sai, Recap chuẩn.

## 2. Hạng mục nâng cấp Chặng 2

| Game | Hạng mục | Mã |
|---|---|---|
| V2 | `useFxTier` juice E0→E3; đúng spark+SFX, sai lắc±6px 0 hạt; XP trần ×2 (không ×3); J9 LiveCard; HUD mobile; Recap nextTask/bonusLabel/mascotSay | J1,J9,L-7,SR-42 |
| V3 | `useFxTier` juice E0→E3; vùng paraphrase mở 350ms+10hạt; Đặt cược Chắc/Thử phím 1/2 (tắt Exam); J9; HUD; Recap | J1,J9,03§3#11 |
| R1 | `useFxTier` juice E0→E3 (Exam tắt B7); PassageView sạch J3,J10; highlight quét vàng 400ms+4lấp lánh; Con dấu "Chuẩn" rotate-8° + badge "Phán quyết sắc bén" ở 5 liên tiếp; J9 vùng nút; tab iPhone top≤80px ≥2 nút; Recap | B7,J3,J10,SR-42 |
| R2 | `useFxTier` E0→E3 (Exam tắt); Tít bay layoutId transform-only; lật nhịp 120ms+tick; 0px tràn 360/375/390; Recap | SR-44,SR-43 |
| HEX | đổi màu cứng → token trong file T4-A | SR-43 |
| E2E | mở rộng juice.spec.ts V2-R2 | KIEM-THU §2 #9 |

## 3. Lệnh kiểm (port T4-A)
```
npx tsc --noEmit -p .
npm test
$env:PW_PORT="5271"; $env:PW_PREVIEW_PORT="4201"; $env:PW_CHANNEL="chrome"; npx playwright test e2e/juice.spec.ts e2e/m1.spec.ts e2e/m2.spec.ts --project=chromium
node scripts/qa/hardcoded-colors.mjs
npx vite build && node scripts/qa/size-budget.mjs
```
