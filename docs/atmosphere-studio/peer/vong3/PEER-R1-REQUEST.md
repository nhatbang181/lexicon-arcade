# [PEER-REVIEW-MODE] Kiểm Chéo Vòng 3 — Atmosphere Studio Theme Packs v2 (Full 6-Layer Redesign)

> **Lưu ý quota:** Bỏ nhánh peer Claude Code CLI do chưa tới khung giờ reset weekly (~07:59 VN 28/11) — thực hiện kiểm chéo đối lập nội bộ bằng dòng model khác (`gemini-4-hydrogen-xhigh`) theo đúng luật fallback `/brainstorm` §B.
> **Luật `[PEER-REVIEW-MODE]`:** Chỉ đọc file, đối chiếu mã nguồn thật tại `D:\English`, KHÔNG chạy terminal, KHÔNG hỏi người dùng, ghi toàn bộ phản biện vào `D:\English\docs\atmosphere-studio\peer\vong3\PEER-R1-REPLY.md` và in nguyên nội dung đó làm câu trả lời cuối.

## 1. Bối cảnh thay đổi (v1 → v2)
Bang đã xem `contact-sheet-4x3.webp` v1 (toàn ảnh tối gradient `11 KB`, 4/4 chủ đề đều nền đen) và yêu cầu `/brainstorm` nâng cấp toàn diện Đợt 2 thành **Full Living Theme Packs v2** nhưng vẫn giữ web siêu mượt, nhẹ, không vỡ ngân sách PWA/INP/FPS:
- Đổi cấu trúc ánh sáng từ 4 nền đen sang **3 Sáng/Ấm** (`Phòng thi` + `Biển nắng #EBF7FC` + `Lofi quán quen #F5ECE0`) + **2 Tối Dịu/Neon** (`Cực quang êm #102027` + `Phonk Tokyo #120B24`).
- Mở rộng mỗi chủ đề thành **6 lớp đồng bộ trên R2 `/vault/atmosphere/*`** (0 byte vào Git/Precache): (1) 24 tranh minh họa WebP sắc nét (`PC ≤ 300 KB`, `Mob ≤ 150 KB`) + scrim nhẹ `18–42%` lộ tranh đẹp, (2) 16 icon 3D (`emblem` + `streak/xp/focus` từ MIT Fluent 3D Emoji & AI, tổng 42 KB), (3) Theme UI Chrome CSS thuần (0 `backdrop-filter`), (4) 8 VFX sprite `.webp` vẽ trên Governor v2 Canvas, (5) 4 Real SFX sprite `.m4a` ~30 KB (`-22 LUFS`) qua Howler + fallback WebAudio 0 KB, (6) 19 BGM (thêm 4 nhạc Biển chill + 3 Phonk trap) + 4 Ambience.

## 2. Tài liệu cần đọc và kiểm chéo với code thật tại `D:\English`
Đọc đủ 4 tài liệu v2 và đối chiếu trực tiếp với code thật (`src/design/tokens.css`, `scripts/qa/contrast.mjs`, `scripts/qa/color-audit.mjs`, `scripts/qa/internal-jargon.mjs`, `vite.config.ts`, `src/core/audio/sfx.ts`, `src/app/App.tsx`):
1. `D:\English\docs\atmosphere-studio\nghien-cuu\04-NGHIEN-CUU-FULL-THEME-PACK-V2.md`
2. `D:\English\docs\dieu-phoi-iceelse-v4\02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md`
3. `D:\English\docs\dieu-phoi-iceelse-v4\03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md`
4. `D:\English\docs\dieu-phoi-iceelse-v4\05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md`

## 3. 7 Góc Phản Biện Bắt Buộc Soi Thật Kỹ
1. **Tương phản WCAG AA & Theme Sáng (`ocean`, `lofi`) vs `tokens.css` + `contrast.mjs` + `color-audit.mjs`:**
   - Khi hạ scrim xuống `18% → 42%` trên tranh sáng/rực (như `ocean-1`, `lofi-3`), chữ nào nằm **ngoài** thẻ `--color-surface` (ví dụ tiêu đề trang, breadcrumb, header, tab, footer) có nguy cơ trượt WCAG `4.5:1` không? Cần quy định cụ thể bề mặt nào bắt buộc có nền đặc / scrim backing?
   - Trong `tokens.css`, Theme UI Chrome dùng `rgba(...)` cho `box-shadow` hay `color-mix(...)` — có dính báo lỗi của `scripts/qa/color-audit.mjs` không? Hãy đọc `scripts/qa/color-audit.mjs` để kiểm chứng thật!
2. **Real Theme SFX Sprites (`.m4a` ~30 KB qua Howler) trên Safari iOS & `audioSession`:**
   - Khi tải `Howl({ src: ['/vault/atmosphere/sfx/ocean.m4a'], sprite })` bằng WebAudio (`html5: false` mặc định của Howler) vs `html5: true`, có xung đột gì với `sfxEngine.getSharedAudioContext()`, `foleyMasterGain`, `syncAudioSession('ambient')` hay `vite.config.ts` CSP / Workbox `rangeRequests` không?
   - Kiểm `src/core/audio/sfx.ts` thật để xem Howler đang cấu hình như thế nào!
3. **VFX Sprite `.webp` (`AmbientCanvas.tsx`) & Rủi ro CORS / Memory / Safari:**
   - Nạp 2 tấm `.webp` `128×128` mỗi chủ đề (`~12 KB`) vẽ bằng `drawImage` ở `30/24 fps` có phát sinh bẫy gì về `createImageBitmap` trên Safari cũ, hoặc giữ bitmap cũ khi đổi theme?
4. **3D Theme Icons (`icons/*.webp`) & CLS / Offline / `e2e/juice.spec.ts` / `e2e/a11y.spec.ts`:**
   - Thay icon Streak/XP bằng `<img src="/vault/atmosphere/icons/...">` khi rời Bản 0 có gây nhấp nháy layout (`CLS`), thiếu `alt=""`, hoặc hỏng selector E2E nào không?
5. **Workbox `lexicon-atmosphere` (`maxEntries: 80`) & dung lượng bộ nhớ cache:**
   - 24 ảnh nền + 16 icon + 8 VFX + 4 SFX + 23 âm thanh = 75+ mục nếu Bang đổi qua cả 4 không gian. `maxEntries: 80` có hợp lý chưa hay cần nâng / tách hoặc nhắc chuyện dung lượng (~30–40 MB nếu nghe hết 19 bài)?
6. **Chuỗi tiếng Việt `tuoi-teen` & `internal-jargon.mjs`:**
   - Kiểm lại 22 chuỗi v2 trong `02-SPEC` §4.3 có chuỗi nào vô tình dính regex trong `scripts/qa/internal-jargon.mjs` không?
7. **Tính đồng bộ giữa `02-SPEC`, `03-LUAT`, `05-PLAYBOOK`:**
   - Còn chỗ nào sót tên/giá trị v1 cũ (`Biển đêm`, `Lofi đêm mưa`, `Tiếng ồn êm`, `#15110E`, `L* ≤ 35`, `≤ 120 KB`, `maxEntries: 40`) gây bối rối cho worker `Neon high` lúc implement không?

## 4. Định dạng bắt buộc cho `PEER-R1-REPLY.md`
Ghi vào `D:\English\docs\atmosphere-studio\peer\vong3\PEER-R1-REPLY.md` gồm:
- Chấm điểm `/10` (mức sẵn sàng triển khai `GA0 → A4`).
- Danh sách phát hiện phân loại rõ **`CHẶN`** / **`NẶNG`** / **`NHẸ`** kèm bằng chứng `file:dòng` thật và câu vá cụ thể.
- Kết luận: `ĐẠT` hay `CẦN VÁ TRƯỚC KHI TRÌNH BANG`.
