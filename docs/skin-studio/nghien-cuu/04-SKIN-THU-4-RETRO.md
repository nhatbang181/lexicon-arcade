# 04 — Skin thứ 4 "Retro": chọn ứng viên, DNA thị giác, font Việt, asset, SFX, grammar sự kiện

> Dự án: IceElse (React 19 · Tailwind 4 · motion/react · howler · canvas particle tự viết · PWA · iPhone Safari).
> Bối cảnh: đã có 3 skin Paper (thi thật), Phonk, Lofi. Cần chốt skin thứ 4 "retro hay gì đó".
> Chủ dự án thích cảm giác "chơi game thật": date planner của họ dùng pixel art, hộp thoại kiểu visual novel, nút pixel, font **Handjet + Tiny5 + Fusion Pixel 12px** (đã kiểm trong `D:\Booking\date-planner`).
> Ngày nghiên cứu: 28/11/2026. Không tải file, không sửa code, không chạy npm. Mọi kích thước file đo bằng HTTP header hoặc metadata registry, không tải vào dự án.

**Ký hiệu độ tin cậy** (giống file 01):
- **[P]** nguồn chính: tài liệu chính thức, API của Google Fonts, registry npm, trang của tác giả, mã nguồn.
- **[S]** nguồn thứ cấp: blog, wiki, bài tổng hợp.
- **[Đ]** đề xuất của researcher, **chưa đo trên IceElse**. Phải chỉnh khi làm prototype.

Số `[n]` trỏ tới danh sách nguồn ở cuối file.

---

## 0. Tóm tắt 12 dòng

1. **Khuyến nghị: (a) Pixel RPG 16-bit**, tên gợi ý **"Pixel Quest"**. Được 4,60/5, cao nhất trong 6 ứng viên. Có hai chế độ phụ gần như miễn phí: **CRT** (scanline tĩnh, bật/tắt) và **bảng màu Game Boy 4 màu** (đổi token).
2. Khung UI nên làm bằng **CSS (box-shadow/clip-path) theo token màu**, không dùng PNG. Lợi ích: 0 KB, sắc nét ở mọi DPR, đổi palette không tốn gì. Chỉ sprite/icon mới dùng PNG hoặc SVG `crispEdges`.
3. Palette chính: **Sweetie 16** (Lospec, 16 màu). Mọi cặp chữ/nền đề xuất đều ≥ 5,18:1 (đã tính theo WCAG).
4. **Đoạn IELTS dài KHÔNG dùng font pixel.** Đặt chữ trong "cuộn giấy" có viền pixel, nhưng chữ là **Source Serif 4 / Be Vietnam Pro** (đều có sẵn trong dự án, đều có subset Việt) cỡ 18px.
5. Font pixel có tiếng Việt, đã xác minh qua Google Fonts CSS API (subset `vietnamese` = U+1EA0–1EF9 + ăđĩũơư): **VT323, Tiny5, Handjet** [P].
6. Font pixel có tiếng Việt, xác minh qua bảng phủ glyph của tác giả: **Ark Pixel / Fusion Pixel 10px và 12px** có Latin Extended Additional 256/256. Bản **8px thì KHÔNG có** [P]. File gốc rất nặng (Fusion 12px ≈ 602 KB woff2), nên phải subset.
7. **KHÔNG có tiếng Việt**: Pixelify Sans, Silkscreen, Press Start 2P, Jersey 10/15/20/25, Micro 5, Workbench, DotGothic16, Geist Pixel. Zpix không công bố có, và license cấm subset [P]. ⚠️ Dự án hiện đang khai báo Press Start 2P và Silkscreen trong CSS, nên chỉ được dùng hai font này cho chuỗi tiếng Anh cố định.
8. SFX dùng **ZzFX** (MIT, bản Micro 1,2 KB, gzip 0,86 KB) hoặc **jsfxr** (Unlicense, 8,7 KB gzip, có sẵn preset `blipSelect`, `pickupCoin`, `powerUp`, `hitHurt`). Âm được **tạo lúc chạy nên 0 KB asset** [P].
9. Asset CC0 đáng dùng nhất: **Kenney Pixel UI Pack (750)**, **Fantasy UI Borders (140)**, **1-Bit Pack (1078)**, **Emotes Pack (480)**, **Music Jingles (85)**, **Ninja Adventure** (pixel-boy: nhân vật + UI + nhạc + SFX + font, toàn bộ CC0) [P].
10. BGM CC0: SubspaceAudio (Juhani Junkala) "4 Chiptunes (Adventure)", "5 Chiptunes (Action)", "512 Sound Effects (8-bit style)". Thêm cynicmusic "Town Theme RPG", sketchylogic "NES Shooter Music" và Tallbeard "Music Loop Bundle" [P].
11. Bẫy số 1 trên iPhone: **scale không nguyên** (pixel art bị nhoè, vỡ). Bẫy số 2: **font pixel < 2× cỡ gốc** với chữ có dấu. Bẫy số 3: **CRT scanline gây moiré** khi DPR lẻ (2,625; 2,75…). Phải tắt CRT trên màn Reading/Writing.
12. Hiệu năng: canvas particle nên vẽ ở **độ phân giải thấp** (1/3) rồi phóng bằng `image-rendering: pixelated`. Vừa nhanh hơn, vừa "đúng chất" hơn [Đ].

---

## (A) Bảng chấm 6 ứng viên + khuyến nghị

### A.1 Tiêu chí và trọng số [Đ]

| Tiêu chí | Trọng số | Ý nghĩa điểm 5 |
|---|---|---|
| Khác biệt với Paper / Phonk / Lofi | 20% | Không trùng "mood" hay màu với 3 skin kia |
| Game feel | 25% | Người chơi nhìn vào là thấy "đang chơi game" (đúng khẩu vị chủ dự án) |
| Dễ đọc bài Reading/Writing dài | 20% | Đọc 700–900 từ tiếng Anh, 20 phút không mỏi |
| Chi phí asset (5 = rẻ) | 10% | Có sẵn đồ CC0, hoặc làm bằng CSS được |
| Hiệu năng mobile | 15% | Không cần blur, shader hay gradient động; iPhone 60 fps |
| Hỗ trợ tiếng Việt có dấu | 10% | Có font đúng phong cách, đủ ắ ặ ỡ ự |

### A.2 Bảng điểm

| Ứng viên | Khác biệt | Game feel | Đọc dài | Asset | Hiệu năng | Tiếng Việt | **Tổng** |
|---|---|---|---|---|---|---|---|
| **(a) Pixel RPG 16-bit** (Pokémon, Undertale, Stardew, EarthBound, Chrono Trigger) | 5 | 5 | 4¹ | 4 | 5 | 4 | **4,60** |
| (f) Game Boy 4 màu | 5 | 4 | 2 | 4 | 5 | 3 | 3,85 |
| (e) Retro OS (Win98 / Mac OS 9) | 4 | 2 | 4 | 5 | 5 | 4 | 3,75 |
| (b) Arcade 8-bit / CRT | 4 | 4 | 2 | 4 | 4 | 3 | 3,50 |
| (d) Y2K / Frutiger Aero | 4 | 2 | 4 | 2 | 3 | 5 | 3,25 |
| (c) Synthwave / Outrun | 2 | 3 | 2 | 3 | 3 | 4 | 2,70 |

¹ Điểm 4 chỉ đạt **khi** phần đọc dài dùng font thường trong panel viền pixel (xem E.4). Nếu ép font pixel cho cả đoạn văn thì điểm này còn 1.

### A.3 Lý do từng ứng viên

- **(a) Pixel RPG**: là phong cách duy nhất mà **mỗi sự kiện học đều có sẵn một ẩn dụ game**: câu hỏi là trận đấu, đúng là sát thương hoặc coin, sai là mất tim, phiên học là quest, kỹ năng là vùng đất trên bản đồ. Không trùng với Phonk (tối, gắt, đỏ/tím) hay Lofi (mờ, chậm, pastel). Chủ dự án đã quen với pixel, VN dialog và nút pixel từ date planner. Các khung bằng CSS gần như không tốn KB.
- **(f) Game Boy**: rất khác biệt nhưng 4 sắc xanh làm đọc lâu thì mỏi (#081820 trên #88c070 đạt 8,45:1, đủ tương phản nhưng đơn sắc). Màu đúng/sai **không thể phân biệt bằng hue**. → Chỉ nên làm **palette phụ** của (a).
- **(e) Retro OS**: rẻ nhất (98.css chỉ 4,4 KB gzip), đọc tốt vì cửa sổ như Notepad. Nhưng cảm giác giống "dùng máy tính" hơn là "chơi game", và hơi gần Paper (đều nghiêm túc).
- **(b) Arcade/CRT**: hợp với vòng luyện từ vựng tốc độ (high score, insert coin). Nhưng dễ trùng năng lượng neon của Phonk, nền đen chữ sáng đọc dài mệt, CRT dễ bị lạm dụng. → Lấy **bảng high score** và **chế độ CRT** làm phần phụ.
- **(d) Y2K/Aero**: cần bitmap bóng loáng, bong bóng, kính mờ (backdrop-filter rất nặng trên iPhone cũ). Asset khó tìm dạng CC0. Ít "game".
- **(c) Synthwave**: trùng Phonk (neon, đêm) và Lofi (hoàng hôn). Lưới chuyển động và glow tốn GPU. Chữ trên gradient đọc kém.

### A.4 Khuyến nghị chốt: **"Pixel Quest" = (a) + 2 chế độ phụ**

| Thành phần | Mặc định | Tuỳ chọn |
|---|---|---|
| Phong cách | Pixel RPG 16-bit, palette Sweetie 16 | — |
| CRT | **Tắt** | Bật: scanline tĩnh + vignette, **tự tắt** trên Reading/Writing |
| Palette | Sweetie 16 | "Game Boy" (4 màu bgb) cho người hoài cổ; "Kẹo bông" pastel (Cotton Candy) nếu chủ dự án muốn hồng như date planner |
| Bảng điểm | Quest log + XP | Màn **High Score** kiểu arcade cho vòng Vocab tốc độ (lấy từ ứng viên b) |

Tên gọi tiếng Việt gợi ý: "Phiêu lưu Pixel". Đặt tên vùng theo kỹ năng: **Rừng Tiếng Vọng** (Listening), **Thư Viện Cổ** (Reading), **Tháp Bút Lông** (Writing), **Quán Trọ Lắm Lời** (Speaking), **Hầm Ngục Từ Vựng** (Vocab) [Đ].

---

## (B) DNA thị giác + bảng màu

### B.1 Bảy luật DNA [Đ]

1. **Một "art pixel" = `--px`**, mặc định **3px CSS** (trên iPhone DPR 3 thì 1 art pixel = 9 pixel thiết bị, đều nhau). Mọi viền, bóng, khoảng cách và kích thước sprite đều là **bội số nguyên của `--px`**. Tile 16×16 × 3 = 48px CSS, vừa tap target ≥ 44px của Apple HIG.
2. **Không bo góc mềm.** Góc thì "khuyết bậc" (notched) bằng box-shadow, hoặc cắt bậc bằng `clip-path: polygon(...)`.
3. **Bóng cứng, không blur:** `box-shadow: 0 var(--px) 0 var(--ink)`. Cấm `filter: blur`, `backdrop-filter`, `text-shadow` có blur.
4. **Chuyển động theo bậc:** easing `steps(n)` hoặc hàm bậc (motion chấp nhận hàm easing tuỳ ý: `ease: t => Math.floor(t*6)/6`). Vị trí luôn làm tròn về bội số `--px`. Cấm spring cho sprite pixel (spring tạo vị trí lẻ nên bị nhoè).
5. **Palette giới hạn**: 16 màu Sweetie 16 cho mọi thứ "game". Ngoại lệ duy nhất là **mặt đọc** (reading surface), được phép có 1 màu giấy riêng nếu cần.
6. **Bố cục RPG:** HUD ở trên (tim, XP, coin), **hộp thoại ở dưới** (NPC hoặc mascot nói, hai đến ba dòng, mũi tên ▼ nhấp nháy), menu lệnh có **con trỏ ▶**.
7. **Chữ:** pixel cho nhãn, số, nút, tiêu đề. **Font thường cho đoạn văn** (xem E.4).

### B.2 Palette chính: **Sweetie 16** (Lospec, 16 màu; thường ghi công GrafxKid) [P: hex lấy từ `lospec.com/palette-list/sweetie-16.json`]

| # | Hex | Vai trò đề xuất (token) |
|---|---|---|
| 1 | `#1a1c2c` | `--ink`: viền, chữ trên nền sáng, nền đêm |
| 2 | `#5d275d` | `--rare`: mở khoá, vật phẩm hiếm, Speaking |
| 3 | `#b13e53` | `--danger`: sai, HP thấp (chữ trắng 5,18:1) |
| 4 | `#ef7d57` | `--warn`: HP trung bình, lửa combo, Writing |
| 5 | `#ffcd75` | `--gold`: coin, XP sáng, Vocab (trên ink 11,43:1) |
| 6 | `#a7f070` | `--xp`: thanh XP, "level up" |
| 7 | `#38b764` | `--ok`: đúng, HP cao, Reading |
| 8 | `#257179` | `--teal`: nền vùng, phụ |
| 9 | `#29366f` | `--window`: **nền hộp thoại** kiểu FF/DQ (chữ #f4f4f4 đạt 10,31:1) |
| 10 | `#3b5dc9` | `--primary`: nút chính (chữ trắng 5,31:1) |
| 11 | `#41a6f6` | `--info`: Listening |
| 12 | `#73eff7` | `--cursor`: con trỏ ▶, highlight, MP |
| 13 | `#f4f4f4` | `--paper`: chữ trên nền tối, mặt đọc |
| 14 | `#94b0c2` | `--muted`: disabled |
| 15 | `#566c86` | `--shade`: bóng/bevel |
| 16 | `#333c57` | `--panel`: panel tối |

**Tương phản đã tính (WCAG 2.x)** [P: công thức WCAG, tính tay bằng script]:

| Cặp chữ / nền | Tỉ lệ | Đạt |
|---|---|---|
| `#f4f4f4` / `#1a1c2c` | 15,32 | AAA |
| `#f4f4f4` / `#29366f` (hộp thoại) | 10,31 | AAA |
| `#f4f4f4` / `#333c57` | 9,92 | AAA |
| `#73eff7` / `#1a1c2c` | 12,37 | AAA |
| `#a7f070` / `#1a1c2c` | 12,31 | AAA |
| `#ffcd75` / `#1a1c2c` | 11,43 | AAA |
| `#94b0c2` / `#1a1c2c` | 7,42 | AAA |
| `#38b764` / `#1a1c2c` | 6,52 | AA |
| `#41a6f6` / `#1a1c2c` | 6,43 | AA |
| `#ef7d57` / `#1a1c2c` | 6,21 | AA |
| `#f4f4f4` / `#3b5dc9` | 5,31 | AA |
| `#b13e53` / `#f4f4f4` | 5,18 | AA |

**Màu thanh HP kiểu Pokémon**: > 50% dùng `--ok`, 20–50% dùng `--gold`, < 20% dùng `--danger`. Lớp trễ (ghost) dùng `--paper` hoặc `--warn` [S: 8].

### B.3 Palette phụ

| Tên (Lospec) | Hex | Dùng khi |
|---|---|---|
| **Nintendo Gameboy (bgb)** | `#081820 #346856 #88c070 #e0f8d0` | Chế độ "Game Boy". `#e0f8d0` trên `#081820` đạt 15,93:1. Đúng/sai **phải thêm icon** (✓/✗) vì không phân biệt được bằng màu |
| Kirokaze Gameboy | `#332c50 #46878f #94e344 #e2f3e4` | GB biến thể tím-xanh (11,24:1) |
| Ice Cream GB | `#7c3f58 #eb6b6f #f9a875 #fff6d3` | GB "kem dâu", hợp khẩu vị pastel (7,15:1) |
| **Cotton Candy** (dots!) | `#032165 #00608c #00d6ba #fffad6 #ffc0cf #ff73c1 #cc1c58 #7b5cab #4f2d84 #000000` | Palette "Kẹo bông" thay Sweetie 16 nếu muốn hồng kiểu Hello Kitty |
| PICO-8 | `#000000 #1D2B53 #7E2553 #008751 #AB5236 #5F574F #C2C3C7 #FFF1E8 #FF004D #FFA300 #FFEC27 #00E436 #29ADFF #83769C #FF77A8 #FFCCAA` | Tham khảo. Nổi tiếng nhưng gắt hơn Sweetie |
| Endesga 32 | 32 màu, xem Lospec | Nếu cần nhiều sắc cho nền cảnh |

### B.4 Mẫu CSS nền tảng [Đ] (minh hoạ, chưa phải code dự án)

```css
:root[data-skin="pixel"] {
  --px: 3px;
  --ink:#1a1c2c; --window:#29366f; --paper:#f4f4f4; --shade:#566c86;
  --ok:#38b764; --danger:#b13e53; --gold:#ffcd75; --cursor:#73eff7;
}
/* Khung pixel 0 KB: góc khuyết, đổi màu theo token, sắc ở mọi DPR (kỹ thuật kiểu NES.css / pixel-borders) */
.px-frame {
  background: var(--window); color: var(--paper);
  margin: var(--px);
  box-shadow:
    0 calc(-1*var(--px)) 0 var(--ink),  0 var(--px) 0 var(--ink),
    calc(-1*var(--px)) 0 0 var(--ink),  var(--px) 0 0 var(--ink),
    inset 0 calc(-1*var(--px)) 0 var(--shade);           /* bevel đáy */
}
/* Nút ấn: lún đúng 1 art pixel, không scale */
.px-btn { box-shadow: 0 var(--px) 0 var(--ink); transition: none; }
.px-btn:active { transform: translateY(var(--px)); box-shadow: none; }
/* Sprite/ảnh */
.px-img, canvas.px { image-rendering: pixelated; }
/* Font pixel: tắt in đậm/nghiêng giả */
.px-font { font-synthesis: none; font-variant-ligatures: none; letter-spacing: 0; }
```

---

## (C) Game tham khảo + kỹ thuật UI cụ thể

### C.1 Bảng game (14 game)

| Game (năm, nền) | Kỹ thuật đáng học | Áp vào IceElse |
|---|---|---|
| **Pokémon** Gen 3 (FR/LG, Emerald; GBA 2002–04) | Hộp thoại 2 dòng có ▼; HP bar đổi màu xanh/vàng/đỏ, tụt mượt; battle transition kiểu wipe/xoáy; jingle "nhận vật phẩm"; hộp chỉ số +N sau khi lên level [S] | Câu trắc nghiệm là một "trận". Lên level thì hiện hộp "Reading +1, Vocab +2" |
| **Undertale / Deltarune** (2015 / 2018) | Mỗi nhân vật có **giọng blip riêng** theo từng ký tự; ngắt nhịp ở dấu câu; chữ rung khi căng thẳng [S] | Mascot và NPC mỗi người một pitch blip. Câu sai thì chữ phản hồi rung 2 nhịp |
| **EarthBound** (SNES 1994) | **HP "đồng hồ cuộn"** (odometer): HP tụt dần theo thời gian, kịp hồi trước khi về 0; nền trận đấu ảo giác; cho chọn "flavor" khung cửa sổ [S] | Bộ đếm giờ dạng odometer. Khung hộp thoại cho chọn vài flavor |
| **Chrono Trigger** (SNES 1995) | Trận đấu ngay trên map, không cắt cảnh; "Dual/Triple Tech" ghép kỹ năng; ATB [S] | Bài kết hợp 2 kỹ năng (Listening + Vocab) gọi là "Dual Tech" |
| **Final Fantasy VI** (SNES 1994) | Cửa sổ gradient xanh, người chơi tự chỉnh màu cửa sổ; thanh ATB đầy dần; nhạc thắng trận [S] | Thanh thời gian của câu hỏi giống ATB. Màu `--window` chỉnh được |
| **Dragon Quest** (NES/SNES) | Menu lệnh với con trỏ ▶; cửa sổ đen viền trắng; **chỉnh tốc độ chữ**; fanfare lên level [S] | Thêm cài đặt "tốc độ chữ: chậm / vừa / nhanh / tức thì" |
| **Stardew Valley** (2016) | **Màn tổng kết cuối ngày**: từng dòng vật phẩm có icon và số cộng dồn; bảng nhiệm vụ; lịch [S] | Màn kết thúc phiên dạng tally đếm từng dòng. Bảng "Quest hôm nay" |
| **Super Mario World** (SNES 1990) | Bản đồ thế giới có node; đường mở ra **từng chấm**; lối bí mật [S] | Bản đồ chọn kỹ năng / Unit. Mở khoá bằng cách vẽ đường từng chấm |
| **Paper Mario** (N64 2000 / TTYD 2004) | "Action command": nhãn **Nice! / Great! / Excellent!** theo độ chính xác thời điểm [S] | Nhãn theo tốc độ trả lời đúng: "Ổn!", "Giỏi!", "XUẤT SẮC!" |
| **Fire Emblem** GBA (2003–04) | HP tụt **từng nấc kèm tiếng tick**; màn hình dự báo trận [S] | XP và điểm đếm lên từng nấc có tick (giới hạn tốc độ) |
| **Street Fighter IV/V** | Thanh máu có **lớp trễ màu đỏ** ("red life") đi sau thanh chính [S] | Lớp trễ trên HP / XP bar |
| **Animal Crossing** | "Animalese": giọng tổng hợp theo chữ cái [S] | Blip có thể đổi pitch theo nguyên âm (a/e/i/o/u) |
| **Shovel Knight** (2014) | Giữ kỷ luật palette NES (chỉ phá lệ vài màu); cảm giác 8-bit hiện đại [S] | Luật "16 màu, không ngoại lệ" |
| **Celeste** (2018) | Pixel nét ở scale nguyên; Assist Mode; có tuỳ chọn tắt rung màn hình [S] | Tuỳ chọn "Giảm hiệu ứng": tắt shake, tắt flash, tắt CRT |

### C.2 Công thức kỹ thuật (số đo là [Đ], tinh chỉnh khi prototype)

**1. Hộp thoại typewriter + blip**
- Tốc độ 30–40 ký tự/giây (chậm 20, nhanh 60, tức thì ∞). Blip **mỗi 2 ký tự**, khoảng cách tối thiểu **45 ms**, pitch ngẫu nhiên ±5%. Dấu cách không phát blip.
- Ngắt nhịp: `,` 120 ms, `. ! ?` 250 ms, `…` 400 ms.
- **Riêng tiếng Việt:** chuẩn hoá `text.normalize('NFC')` rồi tách bằng `Intl.Segmenter` (grapheme; Safari 14.1+). Nếu tách theo code unit trên chuỗi NFD, chữ cái sẽ hiện trước rồi dấu thanh mới "rơi" xuống sau.
- **Chống nhảy dòng:** render sẵn cả câu, phần chưa hiện để `visibility:hidden` hoặc `color:transparent`. Nhờ vậy chữ không đang ở cuối dòng thì bị nhảy xuống dòng dưới.
- Tap lần 1 hiện hết câu, tap lần 2 sang câu tiếp. ▼ nhấp nháy 2 Hz bằng `steps(1)` (dưới ngưỡng 3 flash/giây).
- A11y: `aria-live="polite"` đọc **cả câu một lần**, không đọc từng ký tự.
- **Không bao giờ typewriter cho đoạn văn IELTS**, chỉ cho câu NPC ≤ 140 ký tự.

**2. Menu con trỏ tam giác ▶**
- Con trỏ **nhảy** sang mục mới (không trượt), phát tick 1320 Hz 15 ms. Đứng yên thì nhún ±1 `--px` ở 2 Hz bằng `steps(2)`.
- Dùng glyph ▶ của font thường hoặc sprite 5×7. Lưu ý: nhiều font pixel không có U+25B6, khi thiếu sẽ rơi về font khác (xem H).

**3. Khung 9-slice**
- **Cách A (khuyến nghị): CSS box-shadow** như B.4. 0 KB, đổi màu theo token.
- **Cách B: `border-image`** với PNG 9-slice từ Kenney: `border-image: url(frame.png) 8 fill / calc(8*var(--px)) round; image-rendering: pixelated;`. Slice tính theo pixel nguồn, độ dày viền là bội số `--px`. Phải **kiểm thử trên iPhone Safari** xem `image-rendering` có áp cho border-image hay không. Nếu bị nhoè thì quay về cách A [Đ].
- Góc cắt bậc: `clip-path: polygon(0 var(--px), var(--px) var(--px), var(--px) 0, …)`.

**4. HP/XP bar có lớp trễ**
- Hai lớp: thanh chính nhảy tới giá trị mới ngay (≤ 80 ms, `steps(4)`). Lớp ghost (`--paper` hoặc `--warn`) **chờ 300 ms rồi trượt 400 ms** về giá trị mới.
- Lượng tử hoá chiều rộng theo `--px` để mép không lẻ: `width: round(down, calc(var(--hp) * 100%), var(--px))`. Hàm `round()` của CSS cần Safari 15.4+; nếu không có thì tính ở JS.
- Đổi màu theo ngưỡng 50% / 20%.

**5. Số sát thương / "+10 XP" bay lên**
- Dùng pool 8 node DOM (hoặc vẽ trên canvas). Bay lên 8 `--px` trong 600 ms bằng `steps(6)`, mờ dần ở 2 bậc cuối. Thêm bóng cứng 1 `--px`.
- Trả lời đúng nhanh hơn 3 giây thì hiện nhãn "CRIT!" màu `--gold`.

**6. Level up jingle**: arpeggio sóng vuông C5–E5–G5–C6, mỗi nốt 90 ms, nốt cuối giữ 250 ms (ZzFX ở F.4). Có thể thay bằng jingle 8-bit của Kenney Music Jingles.

**7. Bản đồ thế giới chọn màn**
- Lưới tile 16×16 (Kenney Tiny Town hoặc 1-Bit Pack). Node là "lâu đài kỹ năng". Nhân vật đi **từng tile**, 120 ms/tile, nhịp bước 2 frame.
- Đường mới mở hiện **từng chấm**, mỗi chấm 60 ms kèm tick.
- Render bằng DOM + CSS grid (ít node) hoặc một canvas độ phân giải thấp.

**8. Battle transition**
- Phủ một canvas **độ phân giải thấp** (ví dụ 40×87 ô) lên màn hình. Vẽ checkerboard dissolve hoặc "rèm" 8 bậc trong **320–400 ms** ở 12 fps. Sau đó đổi route, rồi chạy ngược lại.
- Cách thay thế bằng CSS: `clip-path: inset()` với `steps(8)`.
- Có `prefers-reduced-motion` thì cắt cảnh thẳng hoặc crossfade 150 ms.

**9. Particle pixel**: dùng canvas nhỏ (kích thước CSS / 3), `ctx.imageSmoothingEnabled = false`, chỉ `fillRect` ở toạ độ nguyên, không dùng `shadowBlur`. Tối đa 24–40 hạt mỗi sự kiện, màu lấy từ palette.

---

## (D) Website + thư viện

### D.1 Website pixel/retro đáng học (12)

| Site | Học được gì |
|---|---|
| **Habitica** — habitica.com | **Gần IceElse nhất**: app to-do biến thành RPG pixel với thanh HP/XP/MP, quest, pet, vật phẩm. Mẫu "học = cày level" trên web thật |
| **8bitcn** — 8bitcn.com | Registry shadcn/ui phong cách 8-bit cho **React + Tailwind**, MIT, ~2,1k sao, cập nhật 11/2026. Có sẵn **Health Bar, Mana Bar, XP Bar, Enemy Health Display, Dialog** [P]. Chép mã về sửa được (mô hình shadcn), nhưng phải đổi font sang font có tiếng Việt |
| **NES.css demo** — nostalgic-css.github.io/NES.css | Kỹ thuật viền pixel bằng box-shadow, hộp thoại "balloon", icon CSS |
| **RPGUI demo** — ronenness.github.io/RPGUI | Khung RPG bằng PNG 9-slice, thanh progress, checkbox kiểu fantasy |
| **98.css demo** — jdan.github.io/98.css | Bevel 3D bằng box-shadow inset, cửa sổ, tiêu đề |
| **poolsuite.net** | Mac OS cổ điển làm thương hiệu: cửa sổ, radio, toàn bộ trải nghiệm theo một "OS" |
| **windows93.net** | Retro OS hài hước, nhiều "easter egg". Bài học: chi tiết nhỏ tạo niềm vui |
| **Lospec** — lospec.com | Thư viện palette (JSON có hex), pixel editor trên web, hướng dẫn |
| **Pokémon Showdown** — play.pokemonshowdown.com | UI trận đấu trên web: HP bar, log trận, sprite |
| **Gather** — gather.town | App làm việc thật nhưng thế giới pixel. Chứng minh pixel dùng được cho công việc nghiêm túc |
| **PICO-8** — lexaloffle.com/pico-8.php | Kỷ luật "fantasy console": 16 màu, 128×128. Nguồn cảm hứng cho giới hạn |
| **sfxr.me / BeepBox (beepbox.co) / ZzFX designer** | Công cụ tạo SFX và nhạc chiptune ngay trên trình duyệt (xem F) |

### D.2 Thư viện CSS/React (đo ngày 28/11/2026) [P: registry npm, jsDelivr, GitHub API]

| Thư viện | Bản | License | File chính: thô / gzip | Ghi chú |
|---|---|---|---|---|
| **NES.css** | 2.3.0 | MIT | `nes.min.css` 288,5 KB / **34,1 KB** | 21,9k sao. Commit cuối 01/2024 (gần như ngừng). Font mặc định là **Press Start 2P, không có tiếng Việt**. Nặng vì nhúng icon |
| **RPGUI** | 1.0.3 | zlib (npm); GitHub ghi NOASSERTION | `rpgui.min.css` 16 KB / **2,9 KB** + JS + **hơn 40 PNG, mỗi cái ~18 KB** | PNG chưa tối ưu palette. Commit cuối 10/2023 |
| **98.css** | 0.1.21 | MIT | 26,8 KB / **4,4 KB** | 11,6k sao, cập nhật 09/2025 |
| **7.css** | 0.21.1 | MIT | 80,8 KB / **19,4 KB** | Phong cách Windows 7 Aero, cập nhật 09/2026 |
| **XP.css** | 0.2.6 | MIT | 256 KB / **38,9 KB** | Windows XP |
| **8bitcn-ui** | (registry) | MIT | Chép từng component | React + Tailwind, có HP/MP/XP bar và Dialog |
| **pixel-retroui** | 2.1.0 | BSD-3-Clause | gói 193 KB unpacked | React 17–19, component "retro" |
| **pixel-borders** | 2.0.0 | MIT | mixin SCSS | Viền pixel bằng box-shadow/border-image |
| nes-react | 1.0.2 | MIT | — | Chỉ React 15/16, **bỏ** |
| augmented-ui | 2.0.0 | BSD-2 | — | Phong cách sci-fi clip-path, không phải pixel |

**Khuyến nghị [Đ]:** **không import nguyên thư viện nào.** Chép **kỹ thuật** (box-shadow pixel border, bevel kiểu 98.css) thành utility Tailwind 4 / CSS var trong skin, khoảng 1–2 KB. Lấy 8bitcn làm **mẫu tham khảo** cho HP/XP bar và dialog (cùng stack, MIT), nhưng thay font.

### D.3 Kỹ thuật pixel-perfect trên web (iPhone Safari)

| Vấn đề | Cách làm |
|---|---|
| Ảnh pixel bị làm mịn | `image-rendering: pixelated` cho `<img>`, background, canvas (Safari hỗ trợ từ lâu). Trên canvas thêm `ctx.imageSmoothingEnabled = false` |
| Scale không nguyên | Sprite gốc 16px chỉ hiển thị ở 32 / 48 / 64px CSS. Không dùng `%`, `vw` hay `transform: scale(1.15)` cho sprite. Hiệu ứng "pop" thì đổi frame sprite, hoặc scale cấp nguyên (1 → 2) |
| DPR | iPhone thường DPR 3 (một số máy 2). `--px: 3px` cho ra số nguyên pixel thiết bị ở cả hai mức. Android DPR lẻ (2,625; 2,75) thì sprite vẫn ổn nếu kích thước CSS nguyên, nhưng **scanline sẽ moiré** (xem H) |
| Canvas | Backing store = CSS × DPR (nguyên), vẽ toạ độ nguyên. **Hoặc** vẽ ở độ phân giải thấp rồi phóng bằng CSS pixelated, vừa rẻ vừa đúng chất |
| Font pixel bị nhoè | Font pixel chỉ nét khi `font-size` = **bội số nguyên của cỡ gốc** (Ark/Fusion 12px: 12/24/36; Press Start 2P: 8/16/24; Zpix: 12/24). iOS luôn khử răng cưa chữ, `-webkit-font-smoothing` không có tác dụng trên iOS. Đặt `text-size-adjust: 100%` để Safari không tự phóng chữ |
| Đặt vị trí lẻ | Không dùng `top: 50%` + `translate(-50%)` cho sprite có kích thước lẻ. Căn giữa bằng grid và kích thước chẵn |
| Motion/react | Với node pixel, dùng `ease` dạng hàm bậc và làm tròn giá trị: `x: Math.round(v / px) * px`. Không dùng spring |

### D.4 CRT nhẹ (tĩnh, không shader) [Đ]

```css
.crt::after {                     /* phủ lên khung app, không chặn tap */
  content:""; position:fixed; inset:0; pointer-events:none; z-index:50;
  background:
    repeating-linear-gradient(to bottom, rgb(0 0 0 / .12) 0 1px, transparent 1px 3px),
    radial-gradient(ellipse at center, transparent 60%, rgb(0 0 0 / .22) 100%);
}
```
- **Tĩnh hoàn toàn**: không flicker, không roll bar, không chromatic aberration động.
- Chu kỳ scanline ≥ 3px CSS, opacity 0,10–0,15.
- **Tự tắt** khi: đang ở Reading/Writing, `prefers-reduced-motion`, hoặc `devicePixelRatio % 1 !== 0` (chống moiré).
- Không dùng `backdrop-filter`, không dùng `filter` trên toàn trang. Lớp phủ là một layer GPU duy nhất.

---

## (E) Font pixel tiếng Việt: đã xác minh

### E.1 Cách xác minh

1. **Google Fonts**: gọi `fonts.googleapis.com/css2?family=…` với UA Chrome rồi đọc chú thích subset. Subset `/* vietnamese */` có `unicode-range: U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB`. **Khối U+1EA0–1EF9 chứa toàn bộ ạ ả ấ ầ ẩ ẫ ậ ắ ằ ẳ ẵ ặ … ự ỳ ỵ ỷ ỹ.** Font chỉ có `latin-ext` thì có thể có ă đ ơ ư nhưng **thiếu ắ ặ ỡ ự** [P].
2. **Font ngoài Google**: đọc bảng phủ glyph do tác giả công bố (Ark/Fusion có file `docs/info-*.md` liệt kê từng khối Unicode), README hoặc trang tác giả [P].
3. **Chưa test glyph trực tiếp trên file font** vì quy định "không tải file". Phải test khi tích hợp, dùng chuỗi:
   `Ắ Ặ Ỡ Ự ắ ặ ỡ ự ẫ ậ ể ệ ổ ợ ữ ỳ ỹ Đ đ Ư ư Ơ ơ — Người ướt sũng trượt ngã ở đường.`

### E.2 Bảng kết quả

| Font | License | Tiếng Việt | Bằng chứng | Kích thước woff2 (Google) | Dùng cho |
|---|---|---|---|---|---|
| **VT323** | OFL | ✅ **Đủ** | Google CSS có subset `vietnamese` | vn 7,9 KB + latin 17,9 KB | HUD số, timer, combo, nhãn ngắn |
| **Tiny5** | OFL | ✅ **Đủ** | Google CSS có subset `vietnamese` (Fontsource API **chưa cập nhật**, chỉ ghi cyrillic/greek/latin: nên lấy từ Google hoặc repo google/fonts) | vn 2,7 KB + latin 4,2 KB | Logo, tiêu đề lớn (≥ 32px), badge |
| **Handjet** | OFL (variable) | ✅ **Đủ** | Google CSS có subset `vietnamese` | vn 3,2 KB + latin 7,3 KB | Tiêu đề, nút, dialog ngắn. **Chủ dự án đã dùng trong date planner** |
| **Ark Pixel 10px / 12px** (TakWolf) | OFL-1.1 (font), MIT (mã build) | ✅ **Đủ** | `docs/info-12px-proportional.md`: Latin Extended Additional **256/256**, Latin Ext-A 128/128 | Zip release 12px proportional ≈ 4 MB (nhiều flavor, có CJK). **Phải subset** Latin + Việt (ước tính vài chục KB) [Đ] | **Font dialog chính** ở 24px (2×). Có flavor `latin` |
| **Fusion Pixel 10px / 12px** (TakWolf) | OFL-1.1 | ✅ **Đủ** | `docs/info-12px-proportional.md`: Latin Ext Additional 256/256 | Fontsource woff2: 12px-sc ≈ **602 KB**, 10px-sc ≈ **414 KB**. **Phải subset** | Như Ark Pixel (Fusion = Ark + font khác). Chủ dự án đã dùng |
| Fusion Pixel 8px | OFL-1.1 | ❌ | Bảng phủ **không có** khối 1E00–1EFF | — | Không dùng cho tiếng Việt |
| **Unifont** (GNU) | OFL-1.1 / GPL-2+ có ngoại lệ font | ✅ Đủ (phủ toàn BMP) | Mục tiêu dự án là phủ toàn bộ BMP | Fontsource ≈ **1,6 MB**. Phải subset | Dự phòng. Nét "terminal 16px", không đẹp cho tiêu đề |
| Pixelify Sans | OFL | ❌ | Google CSS chỉ có cyrillic, latin, latin-ext | — | Chỉ chuỗi tiếng Anh |
| Silkscreen | OFL | ❌ | chỉ latin, latin-ext | — | Chỉ chuỗi tiếng Anh viết hoa ("LEVEL UP!") |
| Press Start 2P | OFL | ❌ | cyrillic(-ext), greek, latin(-ext) | — | Chỉ chuỗi tiếng Anh (font mặc định của NES.css) |
| Jersey 10 / 15 / 20 / 25 | OFL | ❌ | chỉ latin, latin-ext | — | Chỉ tiếng Anh |
| Micro 5 | OFL | ❌ | latin, latin-ext, math, symbols | — | Chỉ tiếng Anh |
| Workbench | OFL | ❌ (thiếu cả ă đ) | latin, math, symbols (không có latin-ext) | — | Không dùng |
| DotGothic16 · Geist Pixel · Coral Pixels · Bytesized · Jacquard 12 · Sixtyfour · Doto · Rubik Pixels | OFL | ❌ | Google CSS không có subset vietnamese | — | Chỉ tiếng Anh |
| Pixel Operator (Jayvee Enaguas) | CC0 | ⚠️ coi như ❌ | Không nguồn nào ghi có Việt. Changelog chỉ nói thêm ký tự Esperanto | — | Chưa dùng được cho đến khi test glyph |
| Zpix (SolidZORO) | Miễn phí cho cá nhân / giáo dục; **cấm sửa, chuyển đổi, chia nhỏ** | ❌ không công bố | README: "English / Traditional Chinese / Simplified Chinese / Japanese", 22.237 ký tự | — | **Loại**: không subset được, không có Việt |
| Galmuri (Quiple) | OFL-1.1 | ⚠️ chưa xác minh | README liệt kê Hangul/Kana/Kanji, không nhắc Latin Extended Additional | — | Không dùng nếu chưa test |
| Silver (Poppy Works) | CC BY 4.0 | ❌/⚠️ | Danh sách khối Unicode của tác giả không có Latin Extended Additional | — | Không dùng |
| Departure Mono | OFL | ⚠️ chưa xác minh | Release notes chỉ ghi Latin-1, Latin Ext-A | — | Không dùng nếu chưa test |
| Tonemark Pixel | Thương mại | (rao bán là đủ 134 chữ Việt) | Trang bán hàng, chưa kiểm | — | Chỉ để tham khảo |

### E.3 Font thường (cặp đôi) có tiếng Việt: kiểm qua Google CSS [P]

✅ có `vietnamese`: **Be Vietnam Pro**, **Source Serif 4**, **JetBrains Mono** (cả ba đã có trong `package.json` qua @fontsource), **Chakra Petch** (dự án đang dùng), Nunito, Nunito Sans, M PLUS Rounded 1c, Quicksand, Lexend, Space Mono, Space Grotesk, IBM Plex Mono, Geist Mono, Sono, Literata, Lora, Merriweather, Inter, Noto Serif, Bai Jamjuree, Mali, Itim, Bungee, Cherry Bomb One, Coiny.
❌ **không có** `vietnamese`: **Atkinson Hyperlegible (cả bản Next)**, Courier Prime, Martian Mono, Fira Code, Darumadrop One. Cẩn thận: Atkinson hay được gợi ý là font "dễ đọc" nhưng không hiện được chữ Việt.

### E.4 Đề xuất cặp font cho skin Pixel Quest [Đ]

| Token | Font | Cỡ trên iPhone | Ghi chú |
|---|---|---|---|
| `--font-display` | **Handjet** (wght 600–700), fallback **Tiny5** | 28–48px | Logo, tên màn, "LÊN CẤP!" |
| `--font-hud` | **VT323** | 20 / 24 / 32px | Số XP, coin, timer, combo. Thử cả ba cỡ trên máy thật rồi chọn cỡ nét đều nhất |
| `--font-dialog` | **Ark Pixel 12px (subset Latin + Việt)**, fallback Handjet | **24px (2×)**, **không bao giờ 12px** | Lời mascot/NPC tối đa 2–3 dòng, nhãn nút có dấu |
| `--font-ui` | **Be Vietnam Pro** | 16–17px | Hướng dẫn, mô tả, cài đặt |
| `--font-reading` | **Source Serif 4** (đoạn văn IELTS) / Be Vietnam Pro (câu hỏi) | **18px**, line-height 1,6–1,7, rộng tối đa 68ch | Trong panel "cuộn giấy" `--paper` viền pixel. **Không dùng font pixel** |
| `--font-writing` | Be Vietnam Pro (hoặc JetBrains Mono nếu muốn cảm giác máy chữ) | 17–18px | Ô soạn Task 1/2 |
| Chữ tiếng Anh cố định | Silkscreen / Press Start 2P (đã có trong dự án) | 16 / 24px (bội số 8) | **Chỉ** dùng cho chuỗi tiếng Anh như "COMBO", "HIGH SCORE" |

Gợi ý tải: preload woff2 của subset `vietnamese` + `latin` (VT323 ≈ 26 KB, Tiny5 ≈ 7 KB, Handjet ≈ 10 KB). Ark Pixel tự host sau khi chạy `pyftsubset` với `--unicodes="U+0000-00FF,U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0309,U+0323,U+1EA0-1EF9,U+2000-206F,U+20AB,U+25B6,U+25BC"`. Giữ cả ▶ (25B6) và ▼ (25BC) cho con trỏ.

---

## (F) Asset + SFX + BGM (link + license)

> Tất cả đã kiểm license trên trang gốc ngày 28/11/2026 [P]. App private, phi thương mại, nhưng **ưu tiên CC0** để khỏi lo ghi công.

### F.1 Kenney (đều CC0) — kenney.nl/assets/…

| Pack | Số asset | Dùng làm |
|---|---|---|
| [Pixel UI Pack](https://kenney.nl/assets/pixel-ui-pack) | 750 | **Khung 9-slice**, nút, thanh, checkbox |
| [UI Pack — Pixel Adventure](https://kenney.nl/assets/ui-pack-pixel-adventure) | 500 | Panel và nút phong cách phiêu lưu |
| [Fantasy UI Borders](https://kenney.nl/assets/fantasy-ui-borders) | 140 | Viền hộp thoại, "cuộn giấy" cho mặt đọc |
| [1-Bit Pack](https://kenney.nl/assets/1-bit-pack) | 1078 | **Icon kỹ năng** và vật phẩm (sách, cuộn giấy, bút…). Đơn sắc nên **đổi màu theo token** được |
| [Tiny Town](https://kenney.nl/assets/tiny-town) / [Tiny Dungeon](https://kenney.nl/assets/tiny-dungeon) | 130 / 130 | Tile cho **bản đồ thế giới**, nhân vật nhỏ |
| [Micro Roguelike](https://kenney.nl/assets/micro-roguelike) | 320 | Sprite 8×8 cực nhẹ |
| [Monochrome RPG](https://kenney.nl/assets/monochrome-rpg) | 130 | Hợp chế độ Game Boy |
| [Emotes Pack](https://kenney.nl/assets/emotes-pack) | 480 | Bong bóng cảm xúc cho mascot (!, ?, tim, mồ hôi) |
| [Cursor Pixel Pack](https://kenney.nl/assets/cursor-pixel-pack) | 180 | Con trỏ ▶, tay chỉ |
| [Music Jingles](https://kenney.nl/assets/music-jingles) | 85 | **Jingle 8-bit**: thắng, thua, lên level |
| [Interface Sounds](https://kenney.nl/assets/interface-sounds) / [Digital Audio](https://kenney.nl/assets/digital-audio) / [UI Audio](https://kenney.nl/assets/ui-audio) | 100 / 60 / — | SFX menu dự phòng nếu không dùng ZzFX |
| [Kenney Fonts](https://kenney.nl/assets/kenney-fonts) | — | Font pixel (Latin; chưa kiểm tiếng Việt, đừng dùng cho chữ Việt) |

### F.2 itch.io

| Pack | License | Ghi chú |
|---|---|---|
| [Ninja Adventure — pixel-boy](https://pixel-boy.itch.io/ninja-adventure-asset-pack) | **CC0** ("released under the Creative Commons Zero (CC0) license"; tác giả xác nhận font kèm theo cũng CC0) | Trọn bộ: nhân vật, quái, tileset, **UI, nhạc, SFX**. Hợp làm **mascot và NPC** |
| [Pixel Adventure 1 — Pixel Frog](https://pixelfrog-assets.itch.io/pixel-adventure-1) | **CC0** | Nhân vật platformer dễ thương, vật phẩm, trái cây |
| [Tiny Swords — Pixel Frog](https://pixelfrog-assets.itch.io/tiny-swords) | ⚠️ **chỉ file "TS_old version_CC0 Licensed" là CC0**. Bản mới phải đọc điều khoản riêng | Lính và lâu đài kiểu RTS |
| [Music Loop Bundle — Tallbeard Studios](https://tallbeard.itch.io/music-loop-bundle) | **CC0** | Loop nhạc game nhiều thể loại |
| [ChipTone — SFB Games](https://sfbgames.itch.io/chiptone) | Âm tạo ra **CC0** ("FREE to use for any purpose… under the CC0 licence") | Công cụ tạo SFX trên trình duyệt |
| [Complete UI Essential Pack — Crusenho](https://crusenho.itch.io/complete-ui-essential-pack) | CC BY 4.0 (**phải ghi công**) | Bộ UI pixel đẹp, nhiều thanh và khung |
| [Sprout Lands — Cup Nooble](https://cupnooble.itch.io/sprout-lands-asset-pack) | Free **phi thương mại** (không phải CC0) | Phong cách cozy pastel, hợp khẩu vị. App private thì dùng được, nhưng không tái phân phối |

### F.3 OpenGameArt

| Pack | Tác giả | License |
|---|---|---|
| [512 Sound Effects (8-bit style)](https://opengameart.org/content/512-sound-effects-8-bit-style) | subspaceaudio (Juhani Junkala) | **CC0** |
| [4 Chiptunes (Adventure)](https://opengameart.org/content/4-chiptunes-adventure) | subspaceaudio | **CC0** |
| [5 Chiptunes (Action)](https://opengameart.org/content/5-chiptunes-action) | subspaceaudio | **CC0** |
| [Town Theme RPG](https://opengameart.org/content/town-theme-rpg) | cynicmusic | **CC0** |
| [NES Shooter Music (5 tracks, 3 jingles)](https://opengameart.org/content/nes-shooter-music-5-tracks-3-jingles) | sketchylogic | **CC0** |
| [Happy Adventure (Loop)](https://opengameart.org/content/happy-adventure-loop) | — | **CC0** |
| [Win sound effect](https://opengameart.org/content/win-sound-effect) · [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | — | **CC0** |
| [Golden UI](https://opengameart.org/content/golden-ui) | — | **CC0** (khung UI vàng) |
| [496 pixel art icons for medieval/fantasy RPG](https://opengameart.org/content/496-pixel-art-icons-for-medievalfantasy-rpg) | — | **CC0** (icon vật phẩm, phần thưởng) |
| [Dungeon Crawl 32x32 tiles](https://opengameart.org/content/dungeon-crawl-32x32-tiles) | — | **CC0** (nền "Hầm Ngục Từ Vựng") |
| [64 16x16 food sprites](https://opengameart.org/content/64-16x16-food-sprites) | — | **CC0** (phần thưởng hằng ngày) |
| [8-bit Music Pack (Loopable)](https://opengameart.org/content/8-bit-music-pack-loopable) | codemanu | CC-BY 3.0 (ghi công) |
| [RPG GUI construction kit v1.0](https://opengameart.org/content/rpg-gui-construction-kit-v10) · [700+ RPG Icons](https://opengameart.org/content/700-rpg-icons) · [Fantasy Icon Pack by Ravenmore](https://opengameart.org/content/fantasy-icon-pack-by-ravenmore-0) | — | CC-BY 3.0 (ghi công) |
| [LPC Base Assets](https://opengameart.org/content/liberated-pixel-cup-lpc-base-assets-sprites-map-tiles) / [LPC Character Bases](https://opengameart.org/content/lpc-character-bases) | nhiều tác giả | **CC-BY-SA 3.0 / GPL 3.0**: share-alike, ghi công phức tạp. **Không khuyến nghị** |
| Bộ sưu tập [CC0 - Retro Music](https://opengameart.org/content/cc0-retro-music) | — | Collection, lọc thêm |

Freesound: lọc License = "Creative Commons 0", từ khoá "chiptune loop", "8-bit jingle".

### F.4 SFX tạo lúc chạy (0 KB asset)

| Công cụ | License | Kích thước | Cách dùng |
|---|---|---|---|
| **ZzFX** 1.4.0 | MIT | `ZzFXMicro.min.js` 1,2 KB (gzip **0,86 KB**); `ZzFX.js` 10,3 KB (gzip 3,6 KB) | `zzfx(...params)`. Có sóng 5 = **square có duty** (`shapeCurve` = duty) đúng chất NES. Designer: killedbyapixel.github.io/ZzFX |
| **jsfxr** 1.4.1 | Unlicense | `sfxr.js` 35,9 KB (gzip **8,7 KB**) + riffwave 5,4 KB | `sfxr.generate("pickupCoin")`. Preset: `pickupCoin, laserShoot, explosion, powerUp, hitHurt, jump, blipSelect, synth, tone, click, random`. `sfxr.toWave(s).dataURI` thì đưa thẳng vào Howler được. Mỗi lần `generate` ra âm **ngẫu nhiên khác nhau**, nên tạo một lần, serialize (b58) rồi lưu lại |
| sfxr (DrPetter) / Bfxr / ChipTone | — / — / CC0 output | công cụ, không phải thư viện | Thiết kế âm rồi xuất JSON/WAV |

**Thứ tự tham số ZzFX 1.4** (đọc từ mã nguồn): `volume, randomness, frequency, attack, sustain, release, shape(0 sin · 1 tam giác · 2 saw · 3 tan · 4 noise · 5 square-duty), shapeCurve, slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation, bitCrush, delay, sustainVolume, decay, tremolo, filter` [P].

**Preset khởi đầu [Đ]** (phải tinh chỉnh trên designer):

```js
const SFX = {
  blip:    [.12,.05,660,0,.01,.02,5,.5],              // typewriter, duty 25%
  cursor:  [.10,0,1320,0,.005,.015,5,.25],            // di con trỏ ▶
  select:  [.20,0,880,0,.02,.03,5,.5],                // tap / xác nhận
  coin:    [.30,0,988,0,.05,.20,5,.5,0,0,331,.06],    // đúng: B5 → E6
  hurt:    [.35,.1,220,0,.05,.20,2,1,-10,0,0,0,0,.8], // sai: saw tụt + nhiễu
  powerup: [.30,0,300,.01,.30,.20,5,.5,15,0,0,0,.06], // mở khoá: bậc thang đi lên
  whoosh:  [.20,0,1000,.02,.10,.15,4,1,-20,0,0,0,0,1],// chuyển màn
};
// Level up: 4 nốt C5 E5 G5 C6 (523, 659, 784, 1047 Hz), mỗi nốt [.25,0,f,0,.07,.08,5,.5], cách 90 ms
// Combo n: coin với frequency * 2 ** (min(n,12)/12), tức lên một nửa cung mỗi bậc, trần 1 quãng tám
```

**Mẹo hiệu năng/iOS [Đ]:**
- `ZZFX.buildSamples(...p)` **một lần** lúc khởi động, cache Float32Array, rồi `ZZFX.playSamples([buf])`. Không build lại mỗi blip.
- ZzFX tạo `new AudioContext` ngay khi import. Trên iOS context đó ở trạng thái suspended, nên **gán `ZZFX.audioContext = Howler.ctx`** (đã được unlock) hoặc `resume()` ở lần chạm đầu.
- Đặt `navigator.audioSession.type` như file 01 khuyến nghị.
- iOS Safari **không có `navigator.vibrate`**.

### F.5 BGM 8-bit

| Nguồn | License | Gợi ý dùng |
|---|---|---|
| SubspaceAudio "4 Chiptunes (Adventure)" | CC0 | Bản đồ thế giới |
| SubspaceAudio "5 Chiptunes (Action)" | CC0 | Vòng Vocab tốc độ / boss |
| cynicmusic "Town Theme RPG" | CC0 | Màn chính / quán trọ |
| Tallbeard "Music Loop Bundle" | CC0 | Nhiều mood |
| Ninja Adventure (nhạc trong pack) | CC0 | Cùng bộ với mascot |
| Kenney Music Jingles (8-bit) | CC0 | Jingle thắng / thua / level |
| **BeepBox** (beepbox.co) / JummBox | Công cụ mã nguồn mở | **Tự sáng tác** loop 30–60 giây, 0 rủi ro license. Xuất WAV rồi chuyển sang AAC/MP3 |

Định dạng: **AAC (.m4a) hoặc MP3** 96–128 kbps, loop 60–90 giây (≈ 0,7–1,2 MB/bài), **lazy-load khi chọn skin**. **BGM luôn tắt trong lúc phát audio Listening** (luật chung của file 01).

### F.6 Icon 5 kỹ năng: gợi ý [Đ]

| Kỹ năng | Màu | Icon 16×16 | Nguồn |
|---|---|---|---|
| Listening | `--info` #41a6f6 | Tai nghe / loa | 1-Bit Pack; nếu thiếu thì tự vẽ |
| Reading | `--ok` #38b764 | Sách mở | 1-Bit Pack / 496 icons |
| Writing | `--warn` #ef7d57 | Bút lông / cuộn giấy | 1-Bit Pack / 496 icons |
| Speaking | `--rare` #5d275d | Bong bóng thoại | Emotes Pack |
| Vocab | `--gold` #ffcd75 | Rương / chìa khoá | 496 icons / Golden UI |

Cách render đổi màu được: chuyển sprite 1-bit 16×16 thành **SVG `<rect>` gộp path** với `shape-rendering="crispEdges"` và `fill="currentColor"`. Mỗi icon < 1 KB, nét ở mọi scale nguyên, đổi palette (kể cả Game Boy) không cần vẽ lại. Có thể thay bằng `mask-image` nhưng phải test độ nét trên Safari. Công cụ tự vẽ: Lospec Pixel Editor, Piskel (piskelapp.com).

---

## (G) "Grammar" từng sự kiện của app [Đ]

Quy ước: `--px` = 3px. "bậc" = khung của `steps()`. SFX lấy ở F.4. Tất cả **không chặn input**. Khi `prefers-reduced-motion` hoặc bật "Giảm hiệu ứng": bỏ shake, bỏ flash, chuyển cảnh thành cắt thẳng, giữ âm và chữ.

| Sự kiện | Hình | Chuyển động | Âm | Lời (gợi ý) |
|---|---|---|---|---|
| **Chuyển màn** | Battle transition checkerboard / rèm phủ màn | 8 bậc trong 320 ms, đổi route, 8 bậc ngược 240 ms | `whoosh` | Tên màn hiện trong khung giữa màn 600 ms: "~ Thư Viện Cổ ~" |
| **Tap / chọn** | Nút lún 1 `--px`, mất bóng. Con trỏ ▶ nhảy tới | Lún 0 ms, nhả 60 ms `steps(1)` | `select`; di menu thì `cursor` | — |
| **Đúng** | Viền ô đáp án đổi `--ok` (một lần, không flash toàn màn). "+10 XP" bay lên. Coin xoay 4 frame. XP bar tăng, có lớp trễ | Số bay 600 ms `steps(6)`; XP chính 80 ms, ghost chờ 300 ms rồi trượt 400 ms | `coin` | "Chuẩn!" · nhanh < 3 giây thì "CRIT!" · rất nhanh thì "XUẤT SẮC!" (kiểu Paper Mario) |
| **Sai** | Một tim nứt (sprite 3 frame). Ô đáp án rung. HP có ghost đỏ. Mascot nói đáp án đúng trong hộp thoại (typewriter **nhanh**) | Rung ±1 `--px` × 3 lần trong 180 ms; tim nứt 3 bậc trong 200 ms | `hurt` (âm lượng thấp hơn `coin` khoảng 20%) | "Trượt rồi! Đáp án là **B** vì…". Giọng nhẹ nhàng, không chê |
| **Combo** | Nhãn "COMBO ×n" (Silkscreen, tiếng Anh). Lửa nhỏ cạnh nhãn (2 frame). Từ ×5 viền HUD đổi `--gold` | Nhãn nảy bằng **đổi frame** (không scale lẻ); mốc ×5 / ×10 có particle 24 hạt | `coin` cao lên nửa cung mỗi bậc (trần +12). Mốc ×5/×10: arpeggio ngắn | "Chuỗi ×5! Đang cháy!" |
| **Kết thúc phiên** | Màn **tổng kết kiểu Stardew**: từng dòng (Đúng, XP, Coin, Từ mới, Thời gian) có icon. Con dấu hạng **S/A/B/C**. Ô "Lưu tiến trình" như save slot | Mỗi dòng 250 ms, số đếm lên với tick bị chặn ≥ 45 ms; con dấu "đập" 2 bậc + rung 1 `--px` | Tick theo số; jingle thắng (Kenney Music Jingles 8-bit hoặc arpeggio) | "Hôm nay bạn đã thu thập 23 từ mới!" |
| **Lên level** | Banner "LÊN CẤP!" (Handjet) trượt vào. Hộp chỉ số kiểu Pokémon: "Reading +1 · Vocab +2". Particle pixel màu `--xp`/`--gold` | Banner 6 bậc, 300 ms; mỗi dòng chỉ số 150 ms | Arpeggio C-E-G-C (90 ms/nốt) | "Lv 7! Bạn mở được bộ đề Cambridge 15!" |
| **Mở khoá** | Rương mở (3 frame). Hộp thoại **"Bạn nhận được: [Bộ từ Unit 5]!"**. Trên bản đồ, đường mới hiện từng chấm, node mới nhấp sáng 2 lần | Rương 3 bậc 240 ms; mỗi chấm 60 ms; node sáng 2 lần × 250 ms (< 3 Hz) | `powerup`, rồi tick theo chấm | "Con đường tới Tháp Bút Lông đã mở!" |
| Phụ: **Sắp hết giờ** | Timer dạng odometer (EarthBound) chuyển `--warn` rồi `--danger` | Không nhấp nháy nhanh; chỉ đổi màu | BGM tăng tempo (nếu có stem); không beep liên tục | "Còn 30 giây!" |
| Phụ: **Mascot gợi ý** | Bong bóng Emotes "?" trên đầu mascot. Hộp thoại typewriter | Bong bóng nảy 2 bậc | `blip` theo giọng mascot | "Để ý từ *however* ở đoạn 3 nhé…" |

**Luật âm lượng tương đối [Đ]:** cursor 0,10 < blip 0,12 < select 0,20 < whoosh 0,20 < hurt 0,28 < coin 0,30 = powerup 0,30 < jingle level-up. Hạn chế đồng thời **tối đa 4 voice SFX**.

---

## (H) Bẫy + ngưỡng

| Bẫy | Triệu chứng | Ngưỡng / cách tránh |
|---|---|---|
| **Font pixel nhỏ trên mobile** | Chữ có dấu ở 12–14px thành đốm, dấu dính vào chữ, ắ và ặ khó phân biệt | Font pixel cho **chữ Việt ≥ 2× cỡ gốc** (Ark 12px thì ≥ 24px). Pixel cho tiếng Anh ≥ 16px. **Không bao giờ** font pixel cho đoạn > 3 dòng |
| **Font thiếu glyph rơi về font khác** | Từ "trượt" có chữ "ượ" hiện bằng font hệ thống, trông như chữ ráp | Chỉ dùng font ở bảng E.2 có ✅. Chạy chuỗi test ở E.1. **Audit**: dự án đang khai báo Press Start 2P và Silkscreen, cần đảm bảo chỉ chứa chuỗi tiếng Anh |
| **Scale không nguyên** | Pixel to nhỏ không đều, viền 1px chỗ dày chỗ mỏng, sprite nhoè | Kích thước sprite = bội nguyên của gốc. Không `transform: scale(1.1)`, không `%`/`vw` cho sprite. Toạ độ làm tròn về `--px`. Không dùng spring cho node pixel |
| **Font pixel cỡ lẻ** | Nét dọc 1 pixel chỗ đậm chỗ nhạt | `font-size` = bội số cỡ gốc. `font-synthesis: none`. Không đổi `letter-spacing` |
| **CRT scanline gây moiré** | Vân sóng khi DPR lẻ hoặc khi pinch-zoom; chữ nhạt đi | Chu kỳ ≥ 3px CSS, opacity ≤ 0,15. Tắt khi `devicePixelRatio % 1 !== 0`, khi ở Reading/Writing, khi reduced-motion. **Mặc định TẮT** |
| **Nhấp nháy / photosensitive** | Flash đỏ toàn màn khi sai; ▼ nhấp quá nhanh | WCAG 2.3.1: **≤ 3 flash/giây**. Không flash đỏ toàn màn hình; sai thì rung nhỏ và đổi viền. ▼ nhấp 2 Hz. Node mở khoá sáng 2 lần × 250 ms |
| **Quá nhiều sprite** | Bundle phình, tải chậm khi đổi skin | Gộp atlas PNG-8 có index palette (16 màu thì file rất nhỏ), ≤ 64 KB mỗi màn. **Toàn bộ asset skin ≤ 300 KB** (không tính BGM). Lazy-load cả skin (dynamic import CSS + asset). Icon dùng SVG `crispEdges`. Khung dùng CSS, không dùng PNG |
| **PNG chưa tối ưu** | RPGUI: mỗi PNG ~18 KB dù hình đơn giản | Chuyển sang PNG-8 indexed hoặc SVG. Đừng copy nguyên thư mục ảnh của thư viện |
| **Typewriter cho văn bản dài** | Người học phải chờ; blip gây ồn | Chỉ áp cho câu NPC ≤ 140 ký tự. Tap là hiện hết. Cài đặt tốc độ có "tức thì" |
| **Blip spam / chồng âm** | Rè, méo khi chữ chạy nhanh | Blip mỗi 2 ký tự, cách nhau ≥ 45 ms, tối đa 4 voice. Không phát blip khi đang có audio Listening |
| **Tách dấu tiếng Việt khi typewriter** | Chữ hiện "a" rồi mới hiện dấu "́" | `normalize('NFC')` + `Intl.Segmenter` grapheme |
| **Canvas particle nặng** | Tụt fps trên iPhone cũ | Canvas độ phân giải thấp (1/3) + pixelated. ≤ 40 hạt mỗi sự kiện, không `shadowBlur`, dừng khi tab ẩn |
| **border-image nhoè trên Safari** | Khung 9-slice PNG mờ | Test sớm. Nếu nhoè thì dùng khung box-shadow |
| **Thư viện CSS kéo font không Việt** | NES.css, 8bitcn mặc định Press Start 2P | Ghi đè `font-family` ở cấp skin |
| **Chế độ Game Boy mất phân biệt đúng/sai** | Người mù màu, hoặc 4 sắc xanh giống nhau | Luôn kèm icon ✓/✗ và chữ. Không chỉ dựa vào màu |
| **License share-alike** | LPC (CC-BY-SA/GPL) lẫn vào dự án | Chỉ dùng CC0. Nếu dùng CC-BY thì ghi công trong màn "Credits" |
| **Zpix** | License cấm chuyển đổi và chia nhỏ | Loại, không subset |
| **Đọc dài trên nền tối** | Mỏi mắt sau 10 phút | Mặt đọc là `--paper` #f4f4f4 với chữ `--ink` (15,32:1). Không đặt đoạn văn trên `--window` xanh |

---

## Nguồn

1. Google Fonts CSS2 API — `https://fonts.googleapis.com/css2?family=<Font>` (đọc subset và unicode-range ngày 28/11/2026) [P]
2. Fontsource API — `https://api.fontsource.org/v1/fonts` (metadata, kích thước woff2 qua jsDelivr header) [P]
3. TakWolf, Fusion Pixel Font — github.com/TakWolf/fusion-pixel-font, `docs/info-{8,10,12}px-proportional.md`; release 2026.11.10 [P]
4. TakWolf, Ark Pixel Font — github.com/TakWolf/ark-pixel-font (README, `docs/info-12px-proportional.md`, flavor `latin`, OFL-1.1 / MIT) [P]
5. SolidZORO, Zpix — github.com/SolidZORO/zpix-pixel-font (README: ngôn ngữ, giá, điều khoản cấm sửa đổi) [P]
6. Quiple, Galmuri — github.com/quiple/galmuri; `cdn.jsdelivr.net/npm/galmuri/dist/galmuri.css` [P]
7. Poppy Works, Silver — poppyworks.itch.io/silver; itch.io/t/488011 (danh sách khối Unicode) [P]
8. Bulbapedia / tài liệu cộng đồng về HP bar Pokémon, EarthBound rolling HP, Paper Mario action command (kiến thức phổ biến) [S]
9. Lospec palette JSON — `lospec.com/palette-list/{sweetie-16, pico-8, endesga-32, nintendo-gameboy-bgb, kirokaze-gameboy, ice-cream-gb, cotton-candy}.json` [P]
10. npm registry + jsDelivr: nes.css 2.3.0, 98.css 0.1.21, 7.css 0.21.1, xp.css 0.2.6, rpgui 1.0.3, pixel-retroui 2.1.0, pixel-borders 2.0.0, zzfx 1.4.0, jsfxr 1.4.1 (version, license, kích thước thô và gzip) [P]
11. GitHub API: nostalgic-css/NES.css, RonenNess/RPGUI, jdan/98.css, khang-nd/7.css, botoxparty/XP.css, TheOrcDev/8bitcn-ui (license, số sao, lần push cuối) [P]
12. 8bitcn docs — 8bitcn.com/docs (danh sách component) [P]
13. ZzFX — github.com/KilledByAPixel/ZzFX, `ZzFX.js` 1.4.0 (thứ tự tham số, shape 5 square-duty, audioContext) [P]
14. jsfxr — github.com/chr15m/jsfxr README (preset, toWave, b58) [P]
15. Kenney — kenney.nl/assets/* (số asset, CC0) [P]
16. OpenGameArt — các trang nêu ở F.3 (trường "License(s)") [P]
17. itch.io — pixel-boy (Ninja Adventure), pixelfrog-assets, tallbeard, sfbgames (ChipTone), crusenho, cupnooble [P]
18. WCAG 2.2 — tiêu chí 1.4.3 (tương phản), 2.3.1 (ba lần nhấp nháy) [P]
19. `D:\Booking\date-planner` — các biến `--px-font`, `--font-display`, `--font-body` cho thấy chủ dự án đã dùng Handjet / Tiny5 / Fusion Pixel 12px [P, nội bộ]
20. `D:\English\package.json` + `src/**/*.css` — font hiện có: Be Vietnam Pro, Source Serif 4, JetBrains Mono, Chakra Petch, Press Start 2P, Silkscreen [P, nội bộ]
