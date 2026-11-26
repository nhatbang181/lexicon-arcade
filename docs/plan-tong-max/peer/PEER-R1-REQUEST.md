[PEER-REVIEW-MODE] — vòng 1/2. Bạn là Kiến trúc sư & Design Lead ĐỐI LẬP (Reviewer Kiến trúc & Sư phạm Độc lập), được Gemini 4 Carbon (High) gọi headless.

LUẬT CỨNG: chỉ đọc file, sửa file, tìm web. KHÔNG chạy lệnh terminal. KHÔNG gọi agy/claude. KHÔNG hỏi người dùng. KHÔNG kiểm tra biến môi trường. Không nạp lại quy trình brainstorm.

## Ngữ cảnh
- Ý gốc của Bang (chỉ là SÀN, không phải TRẦN): Tổng hợp toàn bộ plan cũ (`docs/00..13`, `docs/audit-max/`, 2 nhánh `M5`), plan mới (`docs/nang-cap-max/`), 2 file blueprint (`R8` Data, `R9` Asset/UI/SFX/VFX) và toàn bộ báo cáo research 26 nền tảng IELTS thành 1 Master Plan tổng xịn nhất cho Lexicon Arcade V3 (IELTS Academic 6.0 -> 8.0+, dùng cá nhân 1 mình Private nên thoải mái khai thác mọi nguồn dữ liệu/asset chất lượng cao, dùng đề Cambridge chuẩn làm gốc kết hợp kho data lớn nhất có thể, giữ tối đa tính năng giá trị kinh điển nhưng lọc bỏ cái dở/cực tốn công không được gì hoặc gây tụt hiệu năng), khóa bộ `.md` cực chuẩn rồi chạy thực thi `/dieu-phoi` hoàn thiện sản phẩm Level Max. (Lưu ý phần cứng thực tế đã đo: RAM 16 GB, ổ `D:` còn 36,4 GB trống, `C:` còn 33,0 GB trống; đang dở nhánh `D:\English-wt\PB` có 2 lỗi CHẶN `V1 INP 680ms` + `ErrorBoundary overflow` và 2 nhánh M5 Speaking chưa gộp).
- Tầng: L
- Bộ `.md` cần kiểm (đường dẫn tuyệt đối):
  - `D:\English\docs\plan-tong-max\nghien-cuu\00-NGHIEN-CUU-4-KENH-TONG-HOP.md`
  - `D:\English\docs\plan-tong-max\00-SPEC-TONG-LEVEL-MAX.md`
  - `D:\English\docs\plan-tong-max\01-KIEN-TRUC-VAULT-DATA-MAX.md`
  - `D:\English\docs\plan-tong-max\02-CO-CHE-HOC-CHAM-UI-ASSET-MAX.md`
  - `D:\English\docs\plan-tong-max\03-LUAT-BAY-CONG-DO.md`
  - `D:\English\docs\plan-tong-max\04-KE-HOACH-DIEU-PHOI-TONG.md`
  - `D:\English\DECISIONS.md`
- Code liên quan để đối chiếu (nếu có):
  - `D:\English\src\core\srs\queue.ts`
  - `D:\English\src\core\grading\packet.ts`
  - `D:\English\src\core\grading\schemas.ts`
  - `D:\English\src\core\planner\today.ts`
  - `D:\English\src\core\text\answerMatch.ts`
  - `D:\English-wt\PB\docs\audit-max\REVIEW-PB-B.md`
- Đây là vòng 1/2: hãy soi thật gắt mọi kẽ hở về ranh giới file giữa các worker trong `04-KE-HOACH-DIEU-PHOI-TONG.md`, tính nhất quán schema giữa Vault (`01`) và Core (`02`, `03`), các bẫy Safari iOS / Cloudflare Access / Dexie schema migration, và tính thực thi của từng Cổng `G0..G7`.

## Việc
1. Đọc kỹ các `.md` và đối chiếu code thật. Không tin câu chữ của lead nếu code nói khác.
2. Phản biện THẲNG: tìm chỗ sai, thiếu, hướng chưa tối ưu. Nếu có hướng tốt hơn hướng lead đã chốt, đưa ra kèm điểm theo 5 trục (G×3, U×2, K×2, H×1, R×2; 1–5).
3. Tìm web bổ sung cho góc khuất (giới hạn nền tảng, sản phẩm SOTA, lời người dùng thật). Ghi nguồn.
4. Soi theo `frontend-design` nếu có giao diện: 1 CTA chính, mobile 375/390px, không "AI-slop", chữ UI rõ nghĩa.
5. SỬA TRỰC TIẾP các `.md` cho chặt hơn. Giữ tinh thần ý gốc, không xoá phần đúng. Mỗi chỗ sửa thêm dấu `<!-- peer-R1 -->` ở cuối đoạn.
6. Ghi báo cáo vào `D:\English\docs\plan-tong-max\peer\PEER-R1-REPLY.md` (≤ 40 dòng) rồi in lại nguyên nội dung đó làm câu trả lời cuối:

| Đã sửa trực tiếp (file: mục) | Bất đồng còn lại cần lead quyết | Hướng tốt hơn (nếu có) + điểm | Chất lượng bộ .md /10 |
|---|---|---|---|
