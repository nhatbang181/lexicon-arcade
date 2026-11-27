[PEER-REVIEW-MODE] — vòng 2/2 tổng thể (vòng 1: Gemini Hydrogen tự kiểm bộ do Gemini viết; nay Claude Opus 5.5 là lead phản biện, Gemini 4 Hydrogen là peer ĐỐI LẬP chấm lại các vá của Claude). Đây là vòng cuối — không có vòng 3.

LUẬT CỨNG: chỉ đọc file, sửa file, tìm web. KHÔNG chạy lệnh terminal. KHÔNG gọi agy/claude/subagent. KHÔNG hỏi người dùng. KHÔNG kiểm tra biến môi trường. Không nạp lại quy trình brainstorm.

## Ngữ cảnh
- Ý gốc của Bang (SÀN, không phải TRẦN): Dịch ngay miễn phí đúng ngữ cảnh (đa nghĩa nếu không lọc được) + phiên âm/giọng Mỹ + ví dụ + ảnh (nếu được) → lưu vocab → ôn đa phương pháp + tính năng quanh vocab, trên IceElse (D:\English) + Chrome Extension riêng, 0 đồng.
- Tầng: L
- Bộ `.md` cần kiểm (tuyệt đối): mọi file trong `D:\English\docs\vocab-studio` (00-DOC-TRUOC, 01-SPEC, 02-LUAT, 03-PLAN, nghien-cuu\*.md) — **đặc biệt** `D:\English\docs\vocab-studio\peer\CLAUDE-R1-REVIEW.md` (các vá ràng buộc của Claude) và 3 file research mới `D:\English\docs\vocab-studio\nghien-cuu\01-CLAUDE-*.md`, `02-CLAUDE-GITHUB.md`, `03-CLAUDE-DESIGN.md`.
- Code để đối chiếu: D:\English\package.json, D:\English\src\core\storage\db.ts, D:\English\src\core\srs\fsrsAdapter.ts, D:\English\src\core\srs\queue.ts, D:\English\vite.config.ts, D:\English\functions\vault\[[path]].ts

## Việc
1. Chấm từng vá trong `CLAUDE-R1-REVIEW.md`: ĐỒNG Ý / PHẢN ĐỐI (kèm bằng chứng code hoặc nguồn web) / SỬA LẠI. Không đồng ý mù. Đặc biệt soi các vá đảo ngược bộ cũ (Atmosphere: C-AT-05 iOS `<audio>` thuần thay GainNode, C-AT-11 thẻ đặc 100%, C-AT-12 đổi bảng màu; Vocab: C-VS-01 định danh nghĩa, C-VS-04 đổi thứ tự Mốc I, C-VS-10 cổng độ chín, C-VS-16 ghim ts-fsrs).
2. Tìm góc khuất mà CẢ HAI bên còn bỏ sót (nền tảng, dữ liệu, UX 375px, bảo mật). Ghi nguồn.
3. Áp các vá đã ĐỒNG Ý / SỬA LẠI **trực tiếp** vào 01-SPEC, 02-LUAT, 03-PLAN (để /dieu-phoi đọc 1 nguồn sự thật), mỗi chỗ sửa thêm `<!-- peer-R2 -->`. Vá bị PHẢN ĐỐI: không áp, ghi lý do.
4. Ghi báo cáo vào `D:\English\docs\vocab-studio\peer\vong2\PEER-R1-REPLY.md` (≤ 40 dòng) rồi in lại nguyên nội dung đó:

| Đã sửa trực tiếp (file: mục) | Bất đồng còn lại cần Bang quyết | Hướng tốt hơn (nếu có) + điểm | Chất lượng bộ .md /10 |
|---|---|---|---|
