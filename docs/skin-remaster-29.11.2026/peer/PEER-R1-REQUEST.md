[PEER-REVIEW-MODE] — vòng 1/2. Bạn là Kiến trúc sư & Design Lead ĐỐI LẬP (Gemini / Antigravity), được Claude Opus 5.5 (lead) gọi headless.

LUẬT CỨNG: chỉ đọc file, sửa file, tìm web. KHÔNG chạy lệnh terminal. KHÔNG gọi agy/claude. KHÔNG hỏi người dùng. KHÔNG kiểm tra biến môi trường. Không nạp lại quy trình brainstorm. **Chỉ đọc/ghi file nằm trong `D:\English\`** (mọi ngữ cảnh ngoài dự án đã được chép sẵn vào `D:\English\docs\skin-remaster-29.11.2026\peer\ctx\`).

## Ngữ cảnh
- Ý gốc của Bang (chỉ là SÀN, không phải TRẦN): UI/UX, animation, asset, SFX, VFX các skin của app IELTS Lexicon "chưa ổn"; Paper phải giống **giấy thật**; web phải mượt, tối ưu; **tải mọi asset, không lo bản quyền** (app cá nhân, càng nhiều càng chất lượng); **bỏ skin Phonk**, giữ Paper / Lofi / Pixel và nâng lên **mức MAX**; research game web khác làm art thế nào (đặc biệt **pixel**), làm giống date-planner cũng được, tận dụng mọi thứ có sẵn; **feel giống Balatro (card)**; plan cực chi tiết để thực thi bằng `/dieu-phoi` (Gemini Neon medium/high làm, reviewer mù khác model).
- Tầng: L
- Bộ `.md` cần kiểm (đọc `00-DOC-TRUOC.md` trước), tất cả trong `D:\English\docs\skin-remaster-29.11.2026\`:
  00-DOC-TRUOC.md · 01-PHAN-BIEN-VA-HUONG.md · 03-GO-PHONK.md · 04-PAPER-V3-GIAY-THAT.md · 05-LOFI-V3-PHONG-TRO-MUA.md · 06-PIXEL-V3-PHIEU-LUU.md · 07-ASSET-V3-NGUON-VA-TAI.md · 08-HIEU-NANG-MUOT.md · 09-LUAT-BAY-CONG-V3.md · 10-PLAN-THUC-THI.md · 11-PROMPT-ART.md · 12-BO-SUNG-TU-DATE-PLANNER.md · 13-GAME-FEEL-MAX.md · 14-PIXEL-ART-PIPELINE.md · 15-ASSET-MEGA-LIST.md · 16-GIAI-DAP-BUILDER-CHECK.md · BANG-VIEC-TAY.md · PROMPT-BAN-GIAO-ANTIGRAVITY.md · nghien-cuu/NGHIEN-CUU-4-KENH.md · nghien-cuu/NGHIEN-CUU-2-GAME-WEB-PIXEL-BALATRO.md
  (Bỏ qua `luu-tru-phonk/`.)
- Ngữ cảnh ngoài dự án (đã chép vào `peer/ctx/`): `ielts-vn-copy-SKILL.md`, `ielts-vn-copy-glossary.md`, `date-planner-01-LUAT-CUNG.md`, `date-planner-04-ASSET.md`, `date-planner-05-UI-UX-ANIMATION.md`, `date-planner-06-HIEU-NANG.md`, `SK-T-standard-skin.css` (Paper đã qua Taste Gate v2), `assets-manifest-v2.json`.
- Tài liệu gốc mà bộ này bổ sung/thay (đọc để đối chiếu, KHÔNG sửa): `D:\English\docs\skin-studio\02-KIEN-TRUC-SKIN-ENGINE.md`, `03-SKIN-PAPER.md`, `05-SKIN-LOFI.md`, `06-SKIN-PIXEL.md`, `07-ASSET-PIPELINE.md`, `08-LUAT-BAY-CONG-DO.md`, `10-TASTE-GATE.md`, `nghien-cuu\05-CARD-FEEL-BALATRO.md`, `D:\English\DECISIONS.md`, `D:\English\AGENTS.md`.
- Code để đối chiếu: `D:\English\src\skins\_contract\types.ts`, `registry.ts`; `D:\English\src\design\atmosphere\types.ts`; `D:\English\src\app\providers\AtmosphereProvider.tsx`; `D:\English\src\design\tokens.css`; `D:\English\src\core\audio\bgmEngine.ts`, `beatClock.ts`, `sfxBank.ts`, `duckingCoordinator.ts`; `D:\English\src\design\shell\SkinPicker.tsx`; `D:\English\src\design\juice\governor.ts`; `D:\English\vite.config.ts`; `D:\English\scripts\qa\size-budget.mjs`; `D:\English\e2e\skin-perf.spec.ts`; `D:\English\src\core\storage\` (kiểm có trường SRS nào đọc được cho "bậc thành thạo" ở `13` §3).
- Không có vòng trước (lần chạy trước lỗi quyền đọc, chưa có phản hồi).

## Việc
1. Đọc kỹ các `.md` và đối chiếu code thật. Không tin câu chữ của lead nếu code nói khác.
2. Phản biện THẲNG: sai, thiếu, mâu thuẫn giữa file (ngân sách, ngưỡng, ranh giới file của làn song song, thứ tự Đợt, Đợt 3.5 lõi dùng chung có đủ chưa), chỗ "MAX" thành quá tay (Tiết chế, Calm Zone, pin/nhiệt iPhone), chỗ worker Neon medium phải đoán. Đặc biệt soi: luật "HD-pixel" (`13` §1) có xung đột test/QA nào hiện có (`qa:pixel-grid`, `e2e/motion.spec.ts`)? Tái dùng date-planner có rủi ro gì?
3. Tìm web bổ sung góc khuất (pack pixel đồng nhất tốt hơn Ninja Adventure/Tiny Swords, nguồn foley giấy/mưa tốt nhất, giới hạn audio đồng thời iOS Safari, bộ nhớ ảnh iOS, WebGL nhỏ trên iPhone Low Power). Ghi nguồn.
4. Soi theo `frontend-design`: 1 CTA chính/màn, mobile 375/390px, không AI-slop, chữ UI rõ nghĩa theo `ielts-vn-copy`.
5. SỬA TRỰC TIẾP các `.md` trong `D:\English\docs\skin-remaster-29.11.2026\` cho chặt hơn. Giữ tinh thần ý gốc, không xoá phần đúng. Mỗi chỗ sửa thêm `<!-- peer-R1 -->` ở cuối đoạn.
6. Ghi báo cáo vào `D:\English\docs\skin-remaster-29.11.2026\peer\PEER-R1-REPLY.md` (≤ 40 dòng) rồi in lại nguyên nội dung đó làm câu trả lời cuối:

| Đã sửa trực tiếp (file: mục) | Bất đồng còn lại cần lead quyết | Hướng tốt hơn (nếu có) + điểm | Chất lượng bộ .md /10 |
|---|---|---|---|
