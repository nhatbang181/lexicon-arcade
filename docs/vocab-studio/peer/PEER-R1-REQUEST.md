[PEER-REVIEW-MODE] — vòng 1/2 (bỏ nhánh Claude: peer-claude.ps1 thoát QUOTA-UNKNOWN snapshot cũ 357p + weekly=6%; Claude Opus 5.5 Antigravity gặp 429 RESOURCE_EXHAUSTED sau khi kịp góp ý 7 lỗi BV-13..19 ở 00-DOC-TRUOC & 00-NGHIEN-CUU → đã tích hợp + nâng cấp v2 theo yêu cầu mới của Bang; chạy kiểm chéo đối lập bằng Gemini 4 Hydrogen XHigh).

LUẬT CỨNG: chỉ đọc file, sửa file, tìm web. KHÔNG chạy lệnh terminal. KHÔNG gọi swarm/subagent/agy/claude. KHÔNG hỏi người dùng. KHÔNG kiểm tra biến môi trường. Không nạp lại quy trình brainstorm.

## Ngữ cảnh
- Ý gốc của Bang (SÀN, không phải TRẦN): Tự viết hệ thống lưu – dịch ngay miễn phí trực tiếp theo đúng context (hoặc nhiều context/đa nghĩa nếu không lọc chắc được) – phiên âm Mỹ (US IPA + giọng Mỹ) – ví dụ – hình ảnh (nếu được) – học từ vựng đa phương pháp tốt nhất hợp nhất lại & các tính năng xoay quanh vocab ngay trên web `https://iceelse.pages.dev` (`D:\English`, IceElse V3 đã chốt G7 `9.35/10`) + viết 1 Chrome Extension riêng siêu nhẹ, **bỏ Read Frog**, 0 đồng, ra trọn bộ `.md` chuẩn để implement bằng `/dieu-phoi`.
- Tầng: L
- Bộ `.md` cần kiểm (đường dẫn tuyệt đối):
  - `D:\English\docs\vocab-studio\00-DOC-TRUOC.md`
  - `D:\English\docs\vocab-studio\nghien-cuu\00-NGHIEN-CUU-4-KENH.md`
  - `D:\English\docs\vocab-studio\01-SPEC-VOCAB-STUDIO.md`
  - `D:\English\docs\vocab-studio\02-LUAT-BAY-VA-CONG-DO.md`
  - `D:\English\docs\vocab-studio\03-PLAN-DIEU-PHOI.md`
- Code liên quan để đối chiếu (đường dẫn tuyệt đối):
  - `D:\English\AGENTS.md`, `D:\English\DECISIONS.md`, `D:\English\wrangler.toml`, `D:\English\vite.config.ts`, `D:\English\tsconfig.json`, `D:\English\package.json`
  - `D:\English\src\app\App.tsx`, `D:\English\src\app\routes.tsx`, `D:\English\src\app\screens\PlaceholderScreens.tsx`, `D:\English\src\app\screens\HubScreen.tsx`, `D:\English\src\features\stats\StatsScreen.tsx`, `D:\English\src\features\portfolio\PortfolioScreen.tsx`, `D:\English\src\features\today\TodayDashboard.tsx`
  - `D:\English\src\core\storage\db.ts`, `D:\English\src\core\storage\backup.ts`, `D:\English\src\core\storage\shardLoader.ts`, `D:\English\src\core\srs\fsrsAdapter.ts`, `D:\English\src\core\srs\faces.ts`, `D:\English\src\core\srs\queue.ts`
  - `D:\English\src\games\v1-daily-run\content.ts`, `D:\English\src\games\v1-daily-run\extras.ts`, `D:\English\src\games\w1-essay-lab\W1EssayLab.tsx`, `D:\English\src\games\n4-input-garden\N4InputGarden.tsx`
  - `D:\English\functions\vault\[[path]].ts`, `D:\English\scripts\qa\internal-jargon.mjs`, `D:\English\scripts\qa\size-budget.mjs`

## Việc
1. Đọc kỹ toàn bộ 5 file `.md` và đối chiếu code thật của `D:\English`. Không tin câu chữ của lead nếu code hoặc giới hạn nền tảng thật nói khác.
2. Soi sâu đặc biệt các góc khuất của bản v2:
   - Phễu dịch 5 nguồn miễn phí (Google `client=gtx`, `dictionaryapi.dev`, Wiktionary, Merriam-Webster, Datamuse, Gemini Free, Groq Free, Workers AI `@cf/qwen/qwen3-30b-a3b-fp8`, MyMemory): có sai model ID, giới hạn payload/timeout, hay lỗ hổng CORS/manifest `host_permissions` nào trên Chrome Extension không?
   - Multi-Sense (`pvocab:<lemma>_<senseHash6>`) khi ghép vào `V1DailyRun`, `db.cards`, `backup.ts`, `N4` `Known-Word Meter`, và `W1` `usedInOutputCount`: có đứt gãy hợp đồng type/ID nào không?
   - Phòng Học 10 Phương Pháp (đặc biệt Hands-Free Audio Walk trên iOS Safari autoplay/lockscreen, Story Weaver, Contrastive Duel, Speed 60s) và Web Highlighter `CSS.highlights`: có bẫy Safari iOS / Chrome MV3 / `vite.config.ts` precache nào bị sót không?
   - Ranh giới file giữa các worker trong `03-PLAN-DIEU-PHOI.md` (`r-v1..r-v5`) và các đường dẫn thật trong `D:\English`.
3. Tìm web bổ sung nếu cần kiểm chứng giới hạn nền tảng/API. Ghi nguồn.
4. SỬA TRỰC TIẾP các `.md` cho chặt hơn. Giữ tinh thần ý gốc, không xoá phần đúng. Mỗi chỗ sửa thêm dấu `<!-- peer-R1 -->` ở cuối đoạn.
5. Ghi báo cáo bảng vào `D:\English\docs\vocab-studio\peer\PEER-R1-REPLY.md` (≤ 40 dòng) rồi nhắn lại trên board cho `@coordinator` nguyên nội dung đó:

| Đã sửa trực tiếp (file: mục) | Bất đồng còn lại cần lead quyết | Hướng tốt hơn (nếu có) + điểm | Chất lượng bộ .md /10 |
|---|---|---|---|
