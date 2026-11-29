# 06 · PIXEL v3 — "Hành trình Pixel" trên 1 bộ asset đồng nhất

> **Cập nhật /brainstorm lần 2:** chuyển động theo luật **"HD-pixel" kiểu Balatro** (`13-GAME-FEEL-MAX` §1) — **thay** luật DNA số 4 của v2 ("mọi chuyển động theo bậc"): thẻ/panel/số bay mượt, chỉ thứ sống trong thế giới pixel mới theo bậc. Quy trình làm art & luật hiển thị Safari: `14-PIXEL-ART-PIPELINE.md`. Nguồn tải: `15-ASSET-MEGA-LIST.md` (gồm tái dùng bộ pixel của date-planner).
>
> Id `pixel`. Tên "Hành trình Pixel". File này **bổ sung** `docs/skin-studio/06-SKIN-PIXEL.md`: giữ 7 luật DNA §4 (trừ luật 4 như trên), chữ §3 (Ark Pixel 12px đã qua GS1), bố cục §5, ngữ pháp sự kiện §6, typewriter NFC, giọng chữ §10, Calm §11. **Thay** §2 bảng màu nguồn sprite và §9 nguồn asset.

## 1. Vấn đề của v2 cần sửa
v2 ghép **nhiều nguồn** (Kenney Tiny Town + Kenney 1-Bit + Ninja Adventure + OpenGameArt 496 icons) rồi ép về Sweetie 16 → rủi ro lớn nhất của pixel art là **lẫn phong cách** (tỷ lệ đầu/thân, độ dày viền, cách đổ bóng khác nhau) → reviewer sẽ bắt mục slop "ảnh nhiều phong cách lẫn lộn".

## 2. Chốt: 1 bộ chính + 1 bộ phụ cùng họ
| Vai trò | Nguồn | License | Vì sao |
|---|---|---|---|
| **Chính**: nhân vật, NPC, tile 6 vùng, rương, coin, tim, emote, UI | **Ninja Adventure Asset Pack** (pixel-boy & AAA, itch.io) | CC0 **[worker mở trang xác nhận]** | 1 tay vẽ, 16×16, đủ nhân vật + quái + tile + UI + **nhạc + SFX** cùng chất |
| Phụ: icon 5 kỹ năng (vẽ lại thành SVG `<rect>` `crispEdges`) | Kenney 1-Bit Pack | CC0 | icon đơn sắc, đổi màu theo token |
| Jingle | Kenney Music Jingles (8-bit) hoặc **ZzFXM** tự soạn | CC0 / MIT | |
| Nền banner 6 vùng | AI-gen → pixelate 1/6 → quantize về **palette của Ninja Adventure** → sửa tay | project-owned | để banner cùng palette với tile |

**Palette:** sprite/tile dùng **đúng palette gốc của Ninja Adventure** (trích bằng script `extract_palette.py`, ghi vào `pixel/PALETTE.md`); token chữ/nút giữ bộ AA đã kiểm ở v2 §2 (Sweetie-derived, đạt `contrast.mjs`). Nếu palette Ninja Adventure lệch tông với khung UI → chỉnh **token UI** cho hài hoà, **không** recolor sprite từng cái. Sub-palette Game Boy / Kẹo bông giữ như v2 (chỉ đổi token).

## 3. Bản đồ thế giới 6 vùng (điểm nhớ) — dựng từ tile thật
| Vùng (tên UI giữ v2) | Kỹ năng | Tile chủ đạo | NPC đứng ở node |
|---|---|---|---|
| Rừng Tiếng Vọng | Listening | rừng, suối | thợ săn đeo tai nghe vỏ ốc |
| Thư Viện Cổ | Reading | đền đá, kệ sách | thủ thư già |
| Tháp Bút Lông | Writing | tháp, núi | ẩn sĩ cầm bút |
| Quán Trọ Lắm Lời | Speaking | làng, quán | chủ quán (NPC màn Hôm nay) |
| Hầm Ngục Từ Vựng | Vocab | hang, đuốc | bộ xương bán từ điển (dễ thương, không đáng sợ) |
| Đấu Trường | Mock Test | đấu trường đá | trọng tài |

- Map = 1 ảnh atlas tile ghép offline (`build_worldmap.py` từ file Tiled `.tmj`) ≤ 64 KB PNG-8, hiển thị 3× (`--px = 3px`), `image-rendering: pixelated` chỉ trên `[data-pixel-art]` (BA-SK-21).
- Semantic `<ol>` + nút "Xem dạng danh sách" giữ v2; bấm node mở `ModeIntro` ≤ 150 ms.

## 4. Âm thanh v3
- SFX: **Ninja Adventure SFX** (cùng bộ) cho coin/hurt/select/powerup thay ZzFX ở cue chính → nghe "đúng game"; ZzFX giữ cho blip hộp thoại & combo nửa cung (cần đổi pitch liên tục, 0 KB).
- BGM: **Ninja Adventure music** (map/quán/hầm) + SubspaceAudio 4 Chiptunes (đã có) — chọn 4–6 bài cùng chất; tắt khi Listening.
- Mức âm lượng giữ thang v2 §7.

## 5. NÂNG CẤP MAX (Bang 29/11)

### 5.1 Thế giới sống
| Hạng mục | Max làm gì | Kỹ thuật |
|---|---|---|
| Map động | nước, đuốc, cờ, lá cây chuyển động 2–4 khung (tile animation của Ninja Adventure) | **1 canvas map** độ phân giải gốc (×1), vẽ lại tile động 6 fps chỉ khi map trong viewport; map "ngủ" khi không có thao tác 4 s → **giữ nguyên ngưỡng `skin-perf` Hub rảnh 10 s: 0 rAF trong 5 s cuối**; có thao tác lại thì thức |
| Ngày/đêm | palette swap theo giờ thật: ngày / hoàng hôn / đêm (đèn trong nhà sáng) — **quantize lại palette offline thành 3 atlas**, không lọc màu lúc chạy | 3 PNG-8 |
| Nhân vật chính | **chọn hero** trong 8 nhân vật Ninja Adventure (pref `pixelHero`, lưu kv sẵn có); hero đi trên map theo đường node (bước `steps`, 120 ms/ô, chạy song song — mở `ModeIntro` vẫn ≤ 150 ms) | sprite 4 hướng × 4 khung |
| NPC có lời | mỗi vùng 1 NPC nói **mẹo IELTS thật** của kỹ năng đó (ví dụ Thư Viện Cổ: "Đọc câu hỏi trước, gạch từ khóa rồi mới Scanning nhé") — 8–12 câu/NPC, xoay vòng, tiếng blip riêng từng NPC (pitch khác nhau) | ZzFX blip; copy qua `ielts-vn-copy` (dùng "từ khóa" + giữ thuật ngữ Rổ 1 `Scanning`) <!-- peer-R1 --> |
| Trận boss (`N1` / Mốc Band / Đấu Trường) | (a) **Trận boss sống** (thanh HP quái, mỗi câu đúng quái mất máu + hit flash 1 khung + nhạc boss) gắn cho **`N1 Error Boss`**, **4 Mốc Band**, và phiên bật **`Ngược`**; (b) Riêng **`X1 Mock Test` ("Đấu Trường")** bật `examLock` (`AtmosphereProvider.tsx:205,346` + `PlayStage.tsx:35` + `INV-SK-13`: **0 phản hồi đúng/sai, 0 flash, 0 BGM trong lúc thi**) → chỉ hiện cảnh khiêu chiến Boss ở `ModeIntro` trước khi vào phòng thi, giữ giao diện `examLock` tĩnh tuyệt đối trong bài, và diễn hoạt **hạ Boss + mở rương ở `ResultView` sau khi nộp bài** <!-- peer-R1 --> | sprite quái Ninja Adventure; bảo toàn 100% `exam-and-planner.spec.ts` & `INV-SK-13` <!-- peer-R1 --> |
| Túi đồ | **Bùa hỗ trợ** hiện như túi đồ RPG (ô 16×16 có icon, mô tả trong hộp thoại; nhãn chuẩn `ielts-vn-copy` thay Title Case "Bộ Bùa Học Tập") <!-- peer-R1 --> | DOM + atlas |
| Rương & mở khoá | rương 3 khung + vật phẩm bay lên + hộp thoại "Bạn nhận được: …" + đường map mở từng chấm có tick | giữ v2 |
| Thời tiết map | mưa pixel / lá rơi theo mùa thật (≤ 30 hạt, canvas map dùng chung) — **ngủ cùng map** sau 4 s (đứng thành khung tĩnh) để giữ 0 rAF khi rảnh | |

### 5.2 Âm thanh "đúng game"
- SFX Ninja Adventure + Kenney + ZzFX blip; **mỗi vùng 1 bài nhạc riêng** (Ninja Adventure music: rừng / thư viện / tháp / làng / hầm / đấu trường ở sảnh & `ModeIntro`) + **nhạc boss cho `N1 Error Boss` / Mốc Band** (`X1 Mock Test` trong `examLock` giữ **0 BGM** theo `INV-SK-13`) + jingle thắng / lên cấp / mở rương. <!-- peer-R1 -->
- **Beat Clock (chuyển từ Phonk)**: tick coin của combo và tick đếm điểm cuối màn rơi đúng nhịp chiptune đang phát (quantize như quy ước ACC cũ; L1 vẫn `0 ms`).
- Chuyển vùng: nhạc crossfade 1 ô nhịp; vào Calm Zone (cuộn giấy đọc) nhạc −12 dB.

### 5.3 Hình chi tiết
- Khung hộp thoại 9-slice vẽ tay theo style Ninja Adventure (CSS box-shadow 0 KB như v2, màu theo palette mới).
- Font số VT323 thay bằng **digit sprite** của bộ Ninja Adventure nếu có (khớp phong cách), giữ VT323 dự phòng.
- Chuyển cảnh `iris-pixel` thêm biến thể "mở cửa hầm" khi vào Hầm Ngục Từ Vựng.

## 6. Kiểm slop riêng (bổ sung v2 §12)
- [ ] Mọi sprite/tile trên 1 màn đến từ **cùng 1 bộ** (reviewer ghi nguồn nếu thấy lẫn).
- [ ] Banner AI đã quantize đúng palette (script `check_palette.py` = 0 màu ngoài palette).
- [ ] iPhone DPR 3: không nhoè (ảnh chụp thật ở GS7).
