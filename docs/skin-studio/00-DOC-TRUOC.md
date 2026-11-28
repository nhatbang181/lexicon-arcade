# 00 · ĐỌC TRƯỚC — IceElse Skin Studio (Paper làm lại + Phonk + Lofi + Pixel)

> `Tầng: L — vì redesign toàn bộ UI/UX/motion/âm/VFX + bố cục 4 skin, > 40 file, khó đảo ngược về thẩm mỹ.`
> Lead: Claude Opus 5.5 (28/11/2026) · Research: 5 nhánh + GitHub + design skill, ~250 nguồn · Peer: Antigravity (xem `peer/`).
> **Thay thế** phần "5 không gian" của `docs/atmosphere-studio/` (chặng A4 của v2.1 huỷ). Hạ tầng âm thanh/Governor/R2 của v2.1 **giữ**.
> **Trạng thái:** chờ Bang duyệt bộ `.md` → ghi `D-SK-01..10` vào `DECISIONS.md` → `/dieu-phoi` chạy `09-PLAN`.

## Một đoạn cho người vội

Bản cũ hỏng vì "theme" chỉ là đổi bảng màu trên cùng một lưới card SaaS, và phản hồi đúng/sai nằm rải rác ở hơn 230 lời gọi trong game nên không skin nào điều khiển được cảm giác chơi. Bản mới làm **4 skin, mỗi skin là một thế giới**: bố cục riêng cho Hub/Today/Play/Result, chữ riêng, vật liệu riêng, chuyển động riêng, âm riêng, giọng chữ riêng.

| Skin | Thế giới | Khoảnh khắc nhớ nhất |
|---|---|---|
| **Phòng thi (Paper)** | tờ đề, phiếu tô ô elip, bút chì, bút đỏ chấm, đồng hồ giám thị | con dấu band đập xuống cuối phiên |
| **Phonk** | đêm, đèn hậu đỏ, chữ khổng lồ nghiêng, 808 + cowbell | mọi tem/rank rơi đúng phách nhạc (kiểu Amanote/Hi-Fi Rush), không bắt trả lời theo nhịp |
| **Lofi** | phòng đêm mưa, đèn bàn, đĩa than, mèo, sổ tay | căn phòng phản ứng và lớn lên theo việc học |
| **Pixel** (lead chọn, 4,60/5) | RPG 16-bit, world map 6 vùng, hộp thoại blip | đường trên bản đồ mở ra từng chấm |

Dưới 4 skin là một **Skin Engine** dùng chung, gồm:
- **Juice Bus + Governor**: một kênh phản hồi duy nhất cho cả app, có 20 luật cứng đo được.
- **Card Feel Kit**: tham số lấy từ mã nguồn `mixandjam/Balatro-Feel`.
- **Judgement theo chất lượng câu trả lời**: PERFECT, GREAT, GOOD, NEAR, MISS, kèm combo, rank D→SSS và màn kết quả kiểu rhythm game.
- **Beat Clock**: dùng lưới nhịp đo sẵn, chạy được cả trên iOS.

Thứ gì nặng đều đã bị bỏ hoặc thay thế: video, WebGL, Rive, Lottie, `backdrop-filter`. Danh sách đầy đủ ở `01` §7.

Quan trọng nhất là có thêm **Taste Gate**: mỗi skin phải dựng một sandbox chỉ chạy ở bản dev (`#/dev/skin-sandbox/:skin`). Sandbox dùng chính `skin.css` thật sẽ ship, kèm video 15 giây có tiếng, và phải được Bang duyệt trước khi code tích hợp.

**Trạng thái peer:** Antigravity R1 xong. Peer chấm bộ tài liệu 7.4/10 trước khi sửa và 9.2/10 sau khi sửa. Lead đã đối chiếu code thật và đính chính 3 chỗ peer sai: Ark Pixel thực tế có đủ 256/256 chữ Việt; màu sai của Pixel và màu chữ mờ của Paper trượt hoặc sát ngưỡng tương phản. Lead cũng chốt cả 3 bất đồng (xem `peer/LEAD-R1-DOI-CHIEU.md`). Không cần vòng 2.

## Thứ tự đọc

| # | File | Vai trò | Ai đọc |
|---|---|---|---|
| 1 | `nghien-cuu/00-TONG-HOP-VA-KIEM-CHAT-LUONG.md` | kiểm chất lượng 5 file research, 12 mâu thuẫn + cách chốt, lỗ hổng còn mở | nhạc trưởng, reviewer |
| 2 | `01-SPEC-SKIN-STUDIO.md` | mục tiêu, phạm vi, phản-mục-tiêu, **bảng phản biện**, **chấm đa hướng 2 vòng**, 12 đòn bẩy game feel, bảng "lag → bỏ/thay", 8 trạng thái UI, quyết định `D-SK-01..10` | mọi vai |
| 3 | `02-KIEN-TRUC-SKIN-ENGINE.md` | hợp đồng kỹ thuật: 8 lớp skin, TS contract, Juice Bus + Governor G1–G20, judgement/score/rank, Card Feel Kit, Beat Clock, Game Shell theo màn, di trú, codemod, ngân sách tải | builder, reviewer |
| 4–7 | `03-SKIN-PAPER.md` · `04-SKIN-PHONK.md` · `05-SKIN-LOFI.md` · `06-SKIN-PIXEL.md` | "kinh thánh" từng skin: bảng màu hex đã kiểm tương phản, font đã xác minh tiếng Việt, vật liệu/chuyển động, bố cục từng màn, ngữ pháp sự kiện, âm, VFX, asset, giọng chữ, calm zone, checklist chống slop | worker skin đó |
| 8 | `07-ASSET-PIPELINE.md` | allowlist + cấm, thư mục, bảng font chuẩn, spec âm thanh, beat-grid, **art direction chống AI slop**, ngân sách | r-s1-asset, r-tg-* |
| 9 | `08-LUAT-BAY-CONG-DO.md` | `INV-SK-01..16`, `AP-01..13`, `BA-SK-01..20`, cổng `GS0..GS7` + Taste Gate có lệnh & ngưỡng, định nghĩa `skin-perf` | mọi vai (qua gói ngữ cảnh) |
| 10 | `09-PLAN-DIEU-PHOI.md` | cây luồng 8 chặng, 2 làn + 1 làn ngoài Git, ranh giới file, model từng task, khi nào dừng hỏi Bang | nhạc trưởng |
| 11 | `10-TASTE-GATE.md` | prototype 7 khung, rubric 10 điểm, mục slop, parity, checklist iPhone thật | r-tg-*, reviewer, Bang |
| 12 | `11-MO-RONG-SAU.md` | ý hay nhưng hoãn | — |
| — | `nghien-cuu/01..05` | research gốc (game feel · Phonk/Amanote · Paper+Lofi · skin thứ 4 · Balatro card feel) | tra khi cần lý do |

## Bang cần quyết (tự chốt mặc định, sửa nếu không đồng ý)
1. Skin thứ 4 = **Pixel RPG 16-bit**. Các ứng viên khác: Game Boy 3,85, Retro OS 3,75.
2. Gỡ **Biển nắng** và **Cực quang êm**. Tiếng ồn tập trung (brown noise) vẫn giữ, dùng được ở mọi skin.
3. Paper có "juice bằng mực" khi luyện. Phòng thi X1 im lặng tới lúc nộp bài.
4. Không thưởng điểm theo tốc độ ở bất kỳ skin nào.
5. Gyroscope tắt mặc định. Nền xoáy chỉ làm bằng CSS nhẹ ở Hub.
6. Ảnh minh hoạ ưu tiên tự vẽ. Nếu dùng AI thì theo quy trình `07` §5 và Bang duyệt ở Taste Gate.
