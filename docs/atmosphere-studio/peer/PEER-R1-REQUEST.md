[PEER-REVIEW-MODE] — vòng 1/2 (bỏ nhánh Claude: snapshot Claude CLI cũ > 90p & weekly=6%, Claude Opus 5.5 Antigravity gặp 429; dùng kiểm chéo đối lập khác dòng model bằng Gemini 4 Hydrogen XHigh).

LUẬT CỨNG: chỉ đọc file, sửa file, tìm web. KHÔNG chạy lệnh terminal. KHÔNG gọi swarm/subagent/agy/claude. KHÔNG hỏi người dùng. KHÔNG kiểm tra biến môi trường. Không nạp lại quy trình brainstorm.

## Ngữ cảnh
- Ý gốc của Bang (SÀN, không phải TRẦN): Thêm BGM chill loop + nền cực kỳ chill sinh động + đổi BGM + 4 chủ đề (1. Phonk, 2. Chill Lofi, 3. Sóng não / Tiếng ồn trắng, 4. Biển) + Bản 0 mặc định giống web thi sạch tinh; có theme web + BGM loop + animation/UI-UX/SFX/VFX cho từng theme (đẹp nhưng **tối ưu mượt mà ưu tiên hơn**), đồng thời nâng cấp luôn UI/UX, animation, asset, optimize, VFX, SFX cho toàn web `D:\English` (`iceelse.pages.dev`, đã chốt G7 `9.35/10`), private nên lấy nguồn asset miễn phí thoải mái.
- Tầng: L
- Bộ `.md` cần kiểm (đường dẫn tuyệt đối):
  - `D:\English\docs\atmosphere-studio\00-DOC-TRUOC.md`
  - `D:\English\docs\atmosphere-studio\nghien-cuu\00-NGHIEN-CUU-4-KENH.md`
  - `D:\English\docs\atmosphere-studio\01-SPEC-ATMOSPHERE-STUDIO.md`
  - `D:\English\docs\atmosphere-studio\02-LUAT-BAY-VA-CONG-DO.md`
  - `D:\English\docs\atmosphere-studio\03-PLAN-DIEU-PHOI.md`
- Code liên quan để đối chiếu (đường dẫn tuyệt đối):
  - `D:\English\index.html`, `D:\English\vite.config.ts`, `D:\English\src\main.tsx`
  - `D:\English\src\app\App.tsx`, `D:\English\src\app\providers\ThemeProvider.tsx`, `D:\English\src\app\providers\AudioProvider.tsx`
  - `D:\English\src\design\tokens.css`, `D:\English\src\design\fx\fxTier.ts`, `D:\English\src\design\fx\fxCanvas.ts`
  - `D:\English\src\core\audio\sfx.ts`, `D:\English\src\core\audio\trackPlayer.ts`, `D:\English\src\core\speech\recorder.ts`
  - `D:\English\src\games\x1-exam-room\X1ExamRoom.tsx`, `D:\English\src\app\screens\PlayScreen.tsx`
  - `D:\English\functions\vault\[[path]].ts`, `D:\English\scripts\qa\contrast.mjs`, `D:\English\scripts\qa\hardcoded-colors.mjs`, `D:\English\scripts\qa\internal-jargon.mjs`, `D:\English\scripts\qa\size-budget.mjs`
  - `D:\English\e2e\a11y.spec.ts`, `D:\English\e2e\exam-and-planner.spec.ts`, `D:\English\e2e\perf.spec.ts`

## Việc
1. Đọc kỹ toàn bộ 5 file `.md` và đối chiếu trực tiếp với code thật của `D:\English`! Không tin câu chữ của lead nếu code nói khác.
2. Soi đặc biệt kỹ 6 góc khuất dễ nổ lỗi:
   - **Tương phản WCAG AA của 4 bảng màu mới** trong `01-SPEC-ATMOSPHERE-STUDIO.md` §4.1 khi chạy qua công thức thật của `scripts/qa/contrast.mjs` (đặc biệt: cặp `bg` trên `ACCENTS` cho primary button, `text-faint` trên `surface-2`, `border` trên `surface-2`, và cách `contrast.mjs` parse selector `[data-atmosphere="..."]`!).
   - **Bản 0 mặc định (`data-theme="exam"` vs `"dark"`)** khi đối chiếu với `index.html:2`, `ThemeProvider.tsx`, `e2e/a11y.spec.ts`, `e2e/screenshots.spec.ts`, `e2e/perf.spec.ts`, và `e2e/exam-and-planner.spec.ts` — có làm gãy bất kỳ E2E nào đang xanh không?
   - **Safari iOS HTML5 `<audio>` volume control (`bgmEngine.ts`):** TRÊN iOS SAFARI, `HTMLAudioElement.volume` là **READ-ONLY** (luôn bằng `1.0`, chỉ chỉnh bằng nút cứng điện thoại — không crossfade bằng `audio.volume` được nếu không đi qua `MediaElementAudioSourceNode` + `GainNode` hoặc `AudioBufferSourceNode`!!). Kiểm chứng ngay và đề xuất giải pháp thực chiến chuẩn iOS!
   - **R2 `/vault/atmosphere/*` + Service Worker `vite.config.ts:228-236`:** Đã có rule `lexicon-audio` khớp `url.pathname.includes('/vault/') && /\.(mp3|m4a|...)$/` → thêm rule `lexicon-atmosphere` thứ tự nào để không bị nuốt nhau? Còn ảnh `.webp` trên `/vault/atmosphere/bg/` chưa có rule nào!
   - **Trần `precache ≤ 1.500 KiB`** (`1312.82 KiB` hiện tại) & `content-visibility: auto` (có gây nhảy thanh cuộn/CLS hay làm lệch `tap-targets.mjs`/`fold.mjs` không?).
   - **Độ chính xác đường dẫn & ranh giới file** trong `03-PLAN-DIEU-PHOI.md`.
3. Tìm web bổ sung nếu cần kiểm chứng giới hạn Safari iOS Audio / WebAudio / CSS. Ghi nguồn.
4. SỬA TRỰC TIẾP các `.md` cho chặt hơn. Giữ tinh thần ý gốc, không xoá phần đúng. Mỗi chỗ sửa thêm dấu `<!-- peer-R1 -->` ở cuối đoạn.
5. Ghi báo cáo bảng vào `D:\English\docs\atmosphere-studio\peer\PEER-R1-REPLY.md` (≤ 40 dòng) rồi nhắn lại trên board cho `@coordinator` nguyên nội dung đó:

| Đã sửa trực tiếp (file: mục) | Bất đồng còn lại cần lead quyết | Hướng tốt hơn (nếu có) + điểm | Chất lượng bộ .md /10 |
|---|---|---|---|
