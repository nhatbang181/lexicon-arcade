[PEER-REVIEW-MODE] — vòng 1/2. Bạn là Kiến trúc sư & Design Lead ĐỐI LẬP (Antigravity · Gemini), được lead Claude Opus 5.5 gọi headless.

LUẬT CỨNG: chỉ đọc file, sửa file, tìm web (và công cụ `mobbin` nếu có sẵn dưới dạng tool, không phải lệnh terminal). KHÔNG chạy lệnh terminal. KHÔNG gọi agy/claude. KHÔNG hỏi người dùng. KHÔNG kiểm tra biến môi trường. Không nạp lại quy trình brainstorm.

## Ngữ cảnh
- Ý gốc của Bang (chỉ là SÀN, không phải TRẦN): "Làm lại UI cho đẹp hơn nhiều. Tham khảo nhiều game, web, app, phong cách retro… Cho nhiều theme nhưng làm Paper (gốc, kiểu thi thật) + 3 theme mới: Phonk (nhạc mạnh, nhịp, bass, web mạnh mẽ — xem game nhạc Amanote), Lofi chill, + 1 cái lead tự chọn. Phải thật chất lượng — Antigravity làm lần trước không đẹp. Bố trí layout, animation, SFX, VFX, UI/UX chưa giống chơi game, không sinh động, chỉ giống web AI bình thường. Research game feel thật (Balatro card feel…), rất nhiều website. Phi thương mại nên asset/repo cứ research và tải thoải mái. Cái nào lag/nặng thì bỏ, tối ưu hoặc thay bằng cái tương tự. Kết quả: 1 thư mục .md (plan, note, rule, step) để Antigravity dùng /dieu-phoi làm tới chất lượng cực cao."
- Tầng: L
- Bộ `.md` cần kiểm (đường dẫn tuyệt đối):
  - D:\English\docs\skin-studio\00-DOC-TRUOC.md
  - D:\English\docs\skin-studio\01-SPEC-SKIN-STUDIO.md
  - D:\English\docs\skin-studio\02-KIEN-TRUC-SKIN-ENGINE.md
  - D:\English\docs\skin-studio\03-SKIN-PAPER.md
  - D:\English\docs\skin-studio\04-SKIN-PHONK.md
  - D:\English\docs\skin-studio\05-SKIN-LOFI.md
  - D:\English\docs\skin-studio\06-SKIN-PIXEL.md
  - D:\English\docs\skin-studio\07-ASSET-PIPELINE.md
  - D:\English\docs\skin-studio\08-LUAT-BAY-CONG-DO.md
  - D:\English\docs\skin-studio\09-PLAN-DIEU-PHOI.md
  - D:\English\docs\skin-studio\10-TASTE-GATE.md
  - D:\English\docs\skin-studio\11-MO-RONG-SAU.md
  - Research (chỉ đọc khi cần tra): D:\English\docs\skin-studio\nghien-cuu\00..05-*.md
- Code liên quan để đối chiếu: D:\English\src\design\tokens.css · D:\English\src\design\atmosphere\types.ts · D:\English\src\app\providers\AtmosphereProvider.tsx · D:\English\src\core\audio\{sfx,bgmEngine,duckingCoordinator}.ts · D:\English\src\design\fx\{fxTier,emit,fxCanvas}.ts · D:\English\src\design\motion.ts · D:\English\src\design\components\*.tsx · D:\English\src\app\App.tsx · D:\English\src\app\screens\{HubScreen,PlayScreen}.tsx · D:\English\scripts\qa\*.mjs · D:\English\public\theme-boot.js · D:\English\AGENTS.md · D:\English\DECISIONS.md (mục G) · D:\English\docs\atmosphere-studio\ (bản v2.1 bị thay)
- Không có vòng trước.

## Việc
1. Đọc kỹ các `.md` và đối chiếu code thật. Không tin câu chữ của lead nếu code nói khác (đặc biệt: số lời gọi `playSfx/haptic/numberPop` trong `src/games/**`; đường dẫn file trong ranh giới task `09` §3; các test/script còn nhắc `ocean`/`brainwave`; API `bgmEngine`, `sfxEngine.getSharedAudioContext`, `fxTier`).
2. Phản biện THẲNG, ưu tiên 6 câu hỏi:
   a. Kiến trúc 8 lớp + Juice Bus + codemod có khả thi với 18 game 45–165 KB/file không? Ranh giới file `09` §3 có chỗ nào 2 worker đụng cùng file không?
   b. Taste Gate (prototype vanilla → Bang duyệt → tích hợp) có đủ chặn lỗi "đẹp trên prototype, xấu khi vào app" không? Parity có đo được không?
   c. Mỗi skin đã đủ "giống game" chưa, hay còn chỗ nào dễ trượt về "web AI"? Có game/website tham chiếu nào tốt hơn cho Phonk (Amanote) / Lofi / Paper / Pixel?
   d. Ngân sách hiệu năng + cổng `skin-perf` có đo được thật trên Playwright/Chromium không? Ngưỡng có hợp lý cho iPhone không?
   e. Font/asset/license: có font/nguồn nào lead ghi sai (vietnamese subset, license) không?
   f. Plan cho Antigravity (model từng task, 2 làn, điểm dừng hỏi Bang) có chỗ nào khiến worker Neon phải suy diễn không?
   Nếu có hướng tốt hơn hướng lead đã chốt (H2b), đưa ra kèm điểm theo 5 trục (G×3, U×2, K×2, H×1, R×2; 1–5).
3. Tìm web bổ sung cho góc khuất (giới hạn nền tảng, sản phẩm SOTA, lời người dùng thật — kênh MXH đang yếu nhất). Ghi nguồn.
4. Soi theo `frontend-design` (và `mobbin` nếu có): 1 CTA chính, mobile 375/390px, không "AI-slop", chữ UI rõ nghĩa, tiếng Việt tự nhiên.
5. SỬA TRỰC TIẾP các `.md` cho chặt hơn. Giữ tinh thần ý gốc, không xoá phần đúng. Mỗi chỗ sửa thêm dấu `<!-- peer-R1 -->` ở cuối đoạn.
6. Ghi báo cáo vào `D:\English\docs\skin-studio\peer\PEER-R1-REPLY.md` (≤ 40 dòng) rồi in lại nguyên nội dung đó làm câu trả lời cuối:

| Đã sửa trực tiếp (file: mục) | Bất đồng còn lại cần lead quyết | Hướng tốt hơn (nếu có) + điểm | Chất lượng bộ .md /10 |
|---|---|---|---|
