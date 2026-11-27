[PEER-REVIEW-MODE] — vòng 2/2 tổng thể (vòng 1: Gemini Hydrogen tự kiểm bộ do Gemini viết; nay Claude Opus 5.5 là lead phản biện, Gemini 4 Hydrogen là peer ĐỐI LẬP chấm lại các vá của Claude). Đây là vòng cuối — không có vòng 3.

LUẬT CỨNG: chỉ đọc file, sửa file, tìm web. KHÔNG chạy lệnh terminal. KHÔNG gọi agy/claude/subagent. KHÔNG hỏi người dùng. KHÔNG kiểm tra biến môi trường. Không nạp lại quy trình brainstorm.

## Ngữ cảnh
- Ý gốc của Bang (SÀN, không phải TRẦN): BGM chill loop + nền chill sinh động + 4 chủ đề (Phonk, Chill Lofi, Sóng não/tiếng ồn trắng, Biển) có theme + BGM loop nhẹ + animation/SFX/VFX theo theme; ưu tiên mượt hơn đẹp; nâng cấp UI/UX/animation/asset/optimize; mặc định Bản 0 giống web thi.
- Tầng: L
- Bộ `.md` cần kiểm (tuyệt đối): mọi file trong `D:\English\docs\atmosphere-studio` (00-DOC-TRUOC, 01-SPEC, 02-LUAT, 03-PLAN, nghien-cuu\*.md) — **đặc biệt** `D:\English\docs\atmosphere-studio\peer\CLAUDE-R1-REVIEW.md` (các vá ràng buộc của Claude) và 3 file research mới `D:\English\docs\atmosphere-studio\nghien-cuu\01-CLAUDE-*.md`, `02-CLAUDE-GITHUB.md`, `03-CLAUDE-DESIGN.md`.
- Code để đối chiếu: D:\English\src\app\providers\ThemeProvider.tsx, D:\English\src\app\App.tsx, D:\English\src\design\tokens.css, D:\English\src\core\audio\sfx.ts, D:\English\src\design\fx\fxTier.ts, D:\English\index.html, D:\English\vite.config.ts

## Việc
1. Chấm từng vá trong `CLAUDE-R1-REVIEW.md`: ĐỒNG Ý / PHẢN ĐỐI (kèm bằng chứng code hoặc nguồn web) / SỬA LẠI. Không đồng ý mù. Đặc biệt soi các vá đảo ngược bộ cũ (Atmosphere: C-AT-05 iOS `<audio>` thuần thay GainNode, C-AT-11 thẻ đặc 100%, C-AT-12 đổi bảng màu; Vocab: C-VS-01 định danh nghĩa, C-VS-04 đổi thứ tự Mốc I, C-VS-10 cổng độ chín, C-VS-16 ghim ts-fsrs).
2. Tìm góc khuất mà CẢ HAI bên còn bỏ sót (nền tảng, dữ liệu, UX 375px, bảo mật). Ghi nguồn.
3. Áp các vá đã ĐỒNG Ý / SỬA LẠI **trực tiếp** vào 01-SPEC, 02-LUAT, 03-PLAN (để /dieu-phoi đọc 1 nguồn sự thật), mỗi chỗ sửa thêm `<!-- peer-R2 -->`. Vá bị PHẢN ĐỐI: không áp, ghi lý do.
4. Ghi báo cáo vào `D:\English\docs\atmosphere-studio\peer\vong2\PEER-R1-REPLY.md` (≤ 40 dòng) rồi in lại nguyên nội dung đó:

| Đã sửa trực tiếp (file: mục) | Bất đồng còn lại cần Bang quyết | Hướng tốt hơn (nếu có) + điểm | Chất lượng bộ .md /10 |
|---|---|---|---|
