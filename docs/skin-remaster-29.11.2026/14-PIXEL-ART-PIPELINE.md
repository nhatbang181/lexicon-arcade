# 14 · PIXEL ART PIPELINE — làm art pixel thế nào cho "giống game thật" mà web vẫn mượt

> Áp cho skin `pixel`. Bổ sung `06-PIXEL-V3-PHIEU-LUU.md` và `docs/skin-studio/06-SKIN-PIXEL.md` (7 luật DNA, font Việt đã kiểm). Nguồn research: `nghien-cuu/NGHIEN-CUU-2-GAME-WEB-PIXEL-BALATRO.md` (W1–W16, D1–D10).

## 1. Thứ bậc nguồn (một thế giới — một bàn tay)
| Lớp | Nguồn chính | Vì sao | Dự phòng |
|---|---|---|---|
| **Thế giới** (tile 6 vùng, nhân vật, NPC, quái, vật phẩm, VFX, font số) | **Ninja Adventure** (CC0, 1 tay vẽ, có art + animation + SFX + nhạc, có boss rồng & VFX từ update #7) | đồng nhất phong cách — tránh mục slop "lẫn phong cách" | **Tiny Swords** (Pixel Frog, free) hoặc **Anokolisa Free 16×16 Top-Down/Dungeon** (`anokolisa.itch.io`) / **Mystic Woods** (`game-endeavor.itch.io/mystic-woods`) / **Analog Studios** (`analogstudios.itch.io`) cho **cả** thế giới nếu đổi — **không trộn 2 bộ thế giới trên 1 màn** (`INV-SK-20`); tham khảo UI cozy **Sprout Lands Basic** (`cupnooble.itch.io`) <!-- peer-R1 --> |
| **Khung UI** (panel, nút, thanh, hộp thoại, viền thẻ) | vẽ bằng **CSS box-shadow 0 KB** theo palette (v2 cách A — sắc 100% trên Safari, co giãn tốt cho đáp án IELTS dài 3 dòng) + sprite góc 16×16 `<canvas>`/`<img data-pixel>` theo mẫu date-planner `cards/` **vẽ lại theo palette Ninja Adventure** <!-- peer-R1 --> | UI là lớp khác thế giới, nhưng phải cùng palette và cùng độ dày nét (1 art-px) | Kenney Pixel UI Pack / Fantasy UI Borders (9-slice) **recolor** bằng `check_palette.py --fix` (chỉ dùng cho thẻ kích thước cố định) |
| **Icon** | **pixelarticons** (MIT, SVG, 480+) — date-planner đã dùng | SVG `crispEdges`, `currentColor` → đổi màu theo token, < 1 KB | Kenney 1-Bit |
| **Thẻ** (đáp án kiểu Balatro) | khung thẻ tự vẽ 9-slice (mẫu date-planner `card-frame-*`, `card-back-*`) | | jfredd pixel cards (CC0) làm tham chiếu tỉ lệ |
| **Hạt** | sprite trong Ninja Adventure VFX + Kenney Particle Pack (đã có trong date-planner `fx/`) | | ZzFX-style vẽ `fillRect` |
| **Banner vùng / nền màn thưởng** | AI qua **PixelLab hoặc Retro Diffusion** (lưới pixel thật) → quantize về palette | AI ảnh thường không ra pixel sạch | AI ảnh thường → thu 1/6 nearest → quantize → sửa tay |
| **NPC/quái còn thiếu** (thợ săn tai nghe vỏ ốc, ẩn sĩ cầm bút, trọng tài, bộ xương bán từ điển) | **sửa từ sprite Ninja Adventure gần nhất** trong Aseprite (đổi màu/phụ kiện 2–4 px) | giữ đúng tay vẽ | PixelLab tạo 4 hướng với ảnh tham chiếu là sprite Ninja Adventure, rồi sửa tay; không đạt → bỏ phụ kiện, dùng NPC gốc |

## 2. Quy trình Aseprite → web (lặp lại được bằng script)
1. **Nguồn gốc** `.png`/`.aseprite` để ở `D:\English-assets\skins\pixel\src\` (ngoài repo). Mỗi file có dòng trong `SOURCES-v3.json` (schema date-planner D2).
2. **Chuẩn hoá palette**: `extract_palette.py <NinjaAdventure>` → `pixel/PALETTE.json` (≤ 48 màu); `check_palette.py --fix` cho mọi file ngoài bộ.
3. **Gộp atlas**: Aseprite CLI `aseprite -b <files> --sheet atlas.png --data atlas.json --format json-array --list-tags --sheet-type packed --trim` (kiểm cờ theo bản Aseprite đang có) → `trim_aseprite_json.py` gọn JSON chỉ còn `frames{x,y,w,h}`, `tags{from,to,dir}`, `duration` (JSON mặc định nặng — W13).
4. **Xuất**: PNG-8 (indexed) ≤ 64 KB/atlas, **không** WebP lossy (làm bẩn cạnh pixel); WebP lossless chỉ khi nhỏ hơn PNG-8.
5. **Kiểm**: `check_palette.py` 0 màu ngoài palette · cạnh alpha nhị phân (0 hoặc 255) · kích thước khung bội 16.
6. Tool Aseprite: Bang có thì dùng; không có → **LibreSprite** (bản miễn phí, cùng định dạng) hoặc Piskel (web).

## 3. Luật hiển thị trên web (Safari là trọng tài)
| Luật | Lý do |
|---|---|
| Pixel art là `<img data-pixel>` hoặc `<canvas>`; **cấm** đặt sprite pixel làm `background-image` của div | WebKit làm nhoè `pixelated` trên background-image / `background-repeat` (W11) |
| Không đặt phần tử `pixelated` dưới cha `position: fixed` | Safari phá `pixelated` (W11) — HUD fixed chỉ chứa chữ/CSS, sprite trong HUD dùng `<canvas>` hoặc vị trí `sticky` |
| Kích thước hiển thị = kích thước gốc × số nguyên (`--px = 3`, tile 16 → 48 CSS px) | MDN: chỉ bội nguyên mới sắc |
| `image-rendering: pixelated` **chỉ** gắn trên `[data-atmosphere="pixel"] [data-pixel], … canvas` trong `pixel/skin.css` (nạp lười) | BA-SK-21 (`size-budget` cấm `'pixelated'` trong entry CSS) |
| Canvas: kích thước nội tại = khung × `--px` / DPR làm tròn; `imageSmoothingEnabled = false`; vẽ toạ độ nguyên | |
| Chữ pixel (Ark Pixel 12px) chỉ ở cỡ 24px (2×); câu hỏi/đoạn đọc dùng font thường | cộng đồng: font pixel khó đọc ở đoạn dài (§4 research) |
| CRT/scanline: tĩnh, tắt khi DPR lẻ, Reading/Writing, reduced-motion | BA-SK-11 |

## 4. "HD-pixel" — chuyển động (xem `13` §1)
- **Mượt** (không lượng tử): thẻ, panel, số bay, chuyển màn kiểu Balatro.
- **Theo bậc** (`steps`/toạ độ nguyên): nhân vật/NPC đi trên map (ô 16px, 120 ms/ô), animation sprite theo khung (duration từ JSON Aseprite), hạt pixel, con trỏ ▶ nhảy, ▼ nhấp 2 Hz.
- Map canvas: tile động 6 fps (nước/đuốc/cờ), **ngủ sau 4 s không thao tác** (0 rAF khi rảnh — BA-SK-36).

## 5. Thẻ đáp án pixel kiểu Balatro (cấu trúc DOM — giữ `data-ui="choice"`)
```
[data-ui="choice"] (CardSlot — layout, focus, aria)
  └ CardMotion (transform mượt: follow/tilt/punch — Card Feel Kit)
      ├ <img data-pixel class="frame"> 9-slice? → KHÔNG: khung thẻ vẽ bằng CSS box-shadow bậc (0 KB, sắc trên Safari)
      ├ <canvas data-pixel> góc trang trí 16×16 (sprite góc, icon kỹ năng) — tuỳ chọn
      ├ chữ đáp án: font thường (Be Vietnam Pro / Source Serif) — đọc được
      └ CardShadow (lớp riêng, chỉ transform/opacity)
```
- Mặt sau (khi deal/flip): `<img data-pixel src="card-back-<vùng>.png">`.
- Khung theo bậc thành thạo (`13` §3): gỗ → bạc → vàng → vàng+holo dải cứng (đổi class, không đổi DOM).

## 6. Nền màn thưởng (port từ date-planner `v4Stage`)
- Canvas WebGL 1 quad, độ phân giải thấp (1/4 màn), xoáy 4 màu **đọc động từ CSS variable của vùng vừa chơi** (`getComputedStyle` — **0 mã `#hex`/`rgba()` cứng trong `.ts/.tsx` để qua `qa:colors`**), lượng tử 6 bậc, 0.04 vòng/s, 30 fps; + 2 lớp sao thị sai (canvas 2D chung).
- Chỉ sống ở: Kết quả, Lên cấp, SkinPicker preview. Ngủ (vẽ 1 khung tĩnh) sau 4 s; **tự rơi về ảnh tĩnh PNG 6 bậc chụp sẵn** khi `fxTier !== 'full'`, Low Power Mode, `prefers-reduced-motion`, tab ẩn, hoặc mất WebGL.
- **Vòng đời WebGL bắt buộc trên iOS Safari (`BA-SK-45`, giới hạn 8–16 context toàn hệ thống):** khởi tạo với `{ powerPreference: 'low-power', antialias: false, depth: false }`, lắng nghe `webglcontextlost` (`e.preventDefault()`, dừng rAF, hiện PNG tĩnh) + `webglcontextrestored`, và **bắt buộc gọi `gl.getExtension('WEBGL_lose_context')?.loseContext()` + `canvas.width = 0; canvas.height = 0` trong cleanup `useEffect`** (đặc biệt khi đóng/mở SkinPicker nhiều lần). <!-- peer-R1 -->
- Ngân sách: shader < 2 KB, JS port < 4 KB gzip, nằm trong chunk lazy của Pixel.

## 7. Checklist chất lượng pixel (reviewer tick, bổ sung `06-PIXEL-V3` §6)
- [ ] Ảnh iPhone DPR 3: 0 nhoè ở map, khung thẻ, icon, hộp thoại.
- [ ] 1 màn = 1 bộ thế giới (Ninja Adventure hoặc Tiny Swords), UI cùng palette.
- [ ] Không chỗ nào dùng `background-image` cho sprite pixel (grep `skin.css`).
- [ ] Thẻ chuyển động mượt (không giật bậc) nhưng cạnh khung luôn sắc.
- [ ] Chữ câu hỏi đọc thoải mái (font thường ≥ 17px), chữ pixel chỉ ở nhãn/số/hộp thoại.
- [ ] Đặt cạnh Stardew / Sea of Stars / Balatro: người lạ đánh giá "cùng đẳng cấp hoàn thiện" (câu bắt buộc TG-v3).
