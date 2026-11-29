# 00 · ĐỌC TRƯỚC — Skin Remaster v3 · 29.11.2026

> Lead: Claude Opus 5.5 · Tầng brainstorm: **L** · Chủ dự án: Bang.
> Dự án: `D:\English` — Lexicon Arcade V3 "Lộ trình 8.0" (IELTS Academic 6.0 → 8.0).

## Bang đã chốt hôm nay (theo thứ tự)
1. UI/UX, animation, asset, SFX, VFX của các skin "chưa ổn" → brainstorm & lên plan cực chi tiết.
2. Paper phải **giống giấy thật**; các skin khác làm lại cho đẹp; web vẫn **mượt, tối ưu**.
3. **Tải tất cả asset, không lo bản quyền** (app cá nhân) — càng nhiều, càng chất lượng, càng hợp càng tốt.
4. **Bỏ skin Phonk**; giữ Paper, Lofi, Pixel và **nâng lên mức MAX về mọi mặt chất lượng**.
5. Tham khảo thêm tài liệu date-planner; xong thì **kiểm plan cực kỹ** rồi dùng `/dieu-phoi` hoàn thiện toàn bộ.
6. `/brainstorm` lần 2: research **game web khác làm art thế nào (đặc biệt pixel)**, làm giống date-planner cũng được, tận dụng mọi thứ có sẵn; **feel giống Balatro (card)**; research thêm game pixel; UI/UX/animation/VFX/SFX đẹp nhất mà **web vẫn mượt**; tải asset thoải mái (tham khảo cách date-planner tải), càng nhiều càng tốt; gom plan level max vào 1 thư mục (chính thư mục này).
7. Balatro chỉ là ví dụ — **học cái hay của mọi game/web app**, khớp **cách học hiệu quả**; cập nhật plan max.
8. **Thực thi bằng Claude** (kiểu `/dieu-phoi` nhưng không giao Antigravity), làm chất lượng từng task, dần dần; tài nguyên tải thoải mái, không chặn vì bản quyền.

## Thứ tự đọc
| File | Nội dung |
|---|---|
| `01-PHAN-BIEN-VA-HUONG.md` | bảng phản biện ý gốc, 4 hướng chấm điểm, chốt hướng A (giữ engine, thay nguyên liệu) |
| `nghien-cuu/NGHIEN-CUU-4-KENH.md` | soi hiện trạng trên đĩa (H1–H9) + web / GitHub / mạng xã hội / skill thiết kế |
| `03-GO-PHONK.md` | gỡ Phonk: 28 file trên `master`, di trú `phonk → lofi`, Beat Clock chuyển sang Pixel |
| `04-PAPER-V3-GIAY-THAT.md` | 5 dấu hiệu giấy thật, lớp dựng tờ giấy, foley thật, **§6 NÂNG CẤP MAX** |
| `05-LOFI-V3-PHONG-TRO-MUA.md` | phòng trọ Sài Gòn mưa đêm, cảnh tách lớp, **§5 NÂNG CẤP MAX** (giờ thật, thời tiết, 14 đồ, mixer, đầu đĩa) |
| `06-PIXEL-V3-PHIEU-LUU.md` | 1 bộ asset đồng nhất (Ninja Adventure), **§5 NÂNG CẤP MAX** (map động, hero, NPC mẹo IELTS, boss Mock Test) |
| `07-ASSET-V3-NGUON-VA-TAI.md` | **§0 chế độ asset cá nhân**, bảng nguồn tải, thư mục riêng của Bang, tự thu foley, kiểm tự động |
| `08-HIEU-NANG-MUOT.md` | hiệu ứng đắt → cách rẻ, ngân sách tải, cổng đo mới |
| `09-LUAT-BAY-CONG-V3.md` | D-SK-12..18, INV-SK-17..22, BA-SK-26..47, cổng GS-GO / GA-ART / GS1-v3 / TG-v3 (≥ 9.0) / GS7 (≥ 9.3) <!-- peer-R1 --> |
| `10-PLAN-THUC-THI.md` | **plan thực thi** Đợt 0 → 2.5 (`r-v3-core`) → 3 → 4 → 5, ranh giới file, ai làm gì, xong khi nào <!-- peer-R1 --> |
| `11-PROMPT-ART.md` | prompt ảnh Lofi / Pixel / Paper + 5 kiểm slop |
| `12-BO-SUNG-TU-DATE-PLANNER.md` | công cụ đo FPS/anim-audit, âm theo chất liệu, "rửa ảnh" polaroid, bẫy iOS, khổ màn chụp |
| `nghien-cuu/NGHIEN-CUU-2-GAME-WEB-PIXEL-BALATRO.md` | research lần 2: date-planner (D1–D10), game web & pixel (Balatro, CrossCode, PokéRogue, Unpacking, Fields of Mistria, Duolingo), AI pixel, Safari pixel bug, pack miễn phí, GitHub, cộng đồng |
| `13-GAME-FEEL-MAX.md` | **card feel kiểu Balatro cho 3 skin**, luật "HD-pixel", chuỗi tính điểm, bậc thành thạo từ vựng, âm feel, UI đồ chơi, hitstop/shake, port từ date-planner, cổng đo feel |
| `14-PIXEL-ART-PIPELINE.md` | làm art pixel: thứ bậc nguồn (1 thế giới 1 bàn tay), Aseprite → atlas, luật hiển thị Safari, thẻ pixel kiểu Balatro, nền xoáy màn thưởng |
| `15-ASSET-MEGA-LIST.md` | kho tải rộng vs bản ship gọn, schema `SOURCES-v3.json`, lấy ngay từ date-planner (danh sách trắng), P0/P1/P2 từng skin, tải an toàn |
| `16-GIAI-DAP-BUILDER-CHECK.md` | 20 câu hỏi của builder độc lập + lời giải đã sửa vào plan |
| `BANG-VIEC-TAY.md` | 4 việc tay của Bang (~1.5 giờ) + dự phòng nếu chưa làm |
| `nghien-cuu/NGHIEN-CUU-3-HOC-TU-NHIEU-GAME-VA-KHOA-HOC-HOC.md` | 24 game/app mới (Royal Match, Clash Royale, gacha, Vampire Survivors, Tiny Glade, Townscaper, A Little to the Left, Florence, Finch, NYT Games, Epistory, neal.fun, Sea of Stars, Wildfrost, Fields of Mistria, Brilliant, Duolingo, streak 859 mẫu…) + **khoa học học tập** (seductive details, thời điểm phản hồi, retrieval, streak) + 12 ý tưởng xếp hạng |
| **`DIEU-PHOI-CLAUDE.md`** | **cách thực thi đang dùng**: Claude tự điều phối & làm dần từng task (Bang 29/11), phân vai Opus/Sonnet/Haiku/Fable, cây flow |
| `PROMPT-BAN-GIAO-ANTIGRAVITY.md` | (lưu trữ — không dùng, thay bởi `DIEU-PHOI-CLAUDE.md`) |
| `peer/` | phản biện khác hãng (vòng 1–2) + đối chiếu của lead |
| `luu-tru-phonk/` | thiết kế Phonk v3 "Montagem Chrome" + 4 ảnh tham chiếu (lưu trữ, không làm) |

## Thứ tự nguồn sự thật (khi mâu thuẫn)
`DECISIONS.md` (D-SK-01..16) > **thư mục này** > `docs/skin-studio/00..11` > `AGENTS.md` > code hiện có. Trong thư mục này: `peer/LEAD-*-DOI-CHIEU.md` thắng phần ghi `<!-- peer-R* -->`.

## Không đổi
Skin Engine 8 lớp, Juice Bus + Governor, judgement theo chất lượng (không thưởng tốc độ), Calm Zone, `examLock`, 4 tab đáy, hash route, Dexie version, mọi `data-testid`, `qa:fold`, `ielts-vn-copy`, trần precache 1.500 KiB.

## 4 bẫy sống còn (giữ từ bàn giao cũ)
1. Junction `SK-A/B/T\node_modules` → `cmd /c rmdir` **trước** `git worktree remove`.
2. Precache sát trần → mọi asset v3 ở R2, nạp lười.
3. RAM 16 GB → không chạy Playwright ở 2 worktree cùng lúc.
4. Gói ngữ cảnh nguyên văn qua `goi-ngu-canh-skin.mjs`; game/feature không import `src/skins/**`.
