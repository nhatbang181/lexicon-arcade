# 15 · ASSET MEGA LIST — tải càng nhiều càng tốt, ship càng gọn càng mượt

> Nguyên tắc 2 tầng (trả lời "càng nhiều càng tốt nhưng phải mượt"):
> - **Kho tải** `D:\English-assets\skins\_downloads-v3\` — tải **rộng**, không giới hạn dung lượng (chỉ trên ổ, ngoài git, ngoài R2).
> - **Bản ship** `D:\English-assets\skins\<skin>\v3\` — **chọn lọc** đúng ngân sách `08-HIEU-NANG` §2, mới được `rclone sync` lên R2.
> Bổ sung (không thay) bảng nguồn `07-ASSET-V3` §2; chế độ license theo `07` §0 (mọi license miễn phí được dùng).

## 0. Sổ nguồn chuẩn (chép schema date-planner `v4-pixel/SOURCES.json`)
`D:\English-assets\skins\SOURCES-v3.json` — mỗi file **ship** 1 dòng:
```json
{ "file": "pixel/v3/atlas/world.png", "skin": "pixel", "url_trang": "https://pixel-boy.itch.io/ninja-adventure-asset-pack",
  "url_tai": "<link tải trực tiếp hoặc null nếu Bang tải tay>", "tac_gia": "pixel-boy & AAA", "giay_phep": "CC0",
  "ngay_tai": "2026-11-30", "sha256": "<của file gốc>", "chinh_sua": "ghép atlas, quantize palette", "self_made_reason": null,
  "firstLoad": true, "personal": false }
```
- `verify_skins_pack.py --v3` đọc file này (thay vì CREDITS rời); `CREDITS.md` của kho skin sinh tự động từ nó.
- **Allowlist license** sửa duy nhất trong `D:\English-assets\skins\_scripts\verify_skins_pack.py` theo `07` §0 ở task **T1.7** (100% ngoài git — **không đụng `scripts/qa/licenses.mjs`** vì file đó chỉ quét `dependencies` của `package.json`, không quét asset skin; tránh va chạm repo với Đợt 0). <!-- peer-R1 -->

## 1. Lấy ngay từ đĩa (0 tải mới) — date-planner `D:\Booking\date-planner\app\assets\`
| Thư mục | Lấy | Không lấy | Cho skin |
|---|---|---|---|
| `v4-pixel/ui` (Kenney UI Pack Pixel Adventure, Pixel UI Pack) | khung nút/panel/thanh làm **tham chiếu & recolor** | — | Pixel |
| `v4-pixel/icons` (pixelarticons MIT) | 26 icon (lấy thêm từ repo gốc nếu thiếu) | — | Pixel |
| `v4-pixel/fx` (Kenney Particle Pack: sparkle, smoke, rays, confetti, firework) | toàn bộ | `heart-fx` (chất hẹn hò) | Pixel, Lofi (bụi sáng) |
| `v4-pixel/cards` | chỉ lấy `card-frame-{day,night,gold}.png`, `card-back-{gold,purple}.png` | **`card-frame-pink.png`, `card-back-pink.png`** (chất Kitty/hẹn hò) <!-- peer-R1 --> | Pixel |
| `v4-pixel/audio` (Kenney Interface/Impact/UI Audio, `.m4a`) | `card-flip/lift/place`, `click`, `tick`, `page`, `stamp`, `blip`, `fanfare`, `start` | `heart`, `gift`, `bgm-birthday` | Pixel (+ `page`/`stamp` dự phòng Paper) |
| `v4-pixel/fonts` | `vt323-vietnamese` | Pixelify Sans, Silkscreen (không dấu Việt) | Pixel |
| `v4-pixel/rooms` (Kenney Roguelike Indoors, Tiny Town) | **không** (lẫn phong cách với Ninja Adventure) | toàn bộ | — |
| `v5/sfx` (21 âm UI + vật liệu — **lưu ý đang là `.ogg`**) | chỉ chép vào `_downloads-v3/` làm đầu vào thô cho `build_sfx_v3.py` chuyển sang `.m4a` AAC-LC (`-22 LUFS`) | **cấm chép thẳng `.ogg` sang bản ship** (iPhone câm) <!-- peer-R1 --> | Lofi/Paper |
| `kitty/`, `kitty-pick/`, `v5/sanrio`, `em/`, `photos/`, `bday/` | **cấm** (riêng tư / Sanrio / ảnh người thật) | — | — |
- Script `lay_tu_date_planner.py --src D:\Booking\date-planner\app\assets --dst D:\English-assets\skins\_downloads-v3\date-planner` chép theo **danh sách trắng từng tên file cụ thể** trên + chuyển siêu dữ liệu từ `SOURCES.json` sang `SOURCES-v3.json` (**tự xoá sạch mọi đường dẫn nội bộ `D:\Booking\...` và ghi chú cá nhân** để không rò thông tin riêng tư vào `CREDITS.md` — `BA-SK-44`). <!-- peer-R1 -->

## 2. Tải rộng — theo skin (ưu tiên P0 bắt buộc · P1 nên có · P2 thêm cho kho)
### 2.1 Paper
| P | Nguồn | Lấy | Tải |
|---|---|---|---|
| P0 | OpenGameArt CC0 PBR Paper (plaggy) · itch.io Paper Textures (Screwy Lightbulb) · ambientCG Paper*/Wood*/Plastic* | thớ giấy, mặt bàn 3 loại | Tự / Bang |
| P0 | Sonniss GDC 2015→2026 (thư mục Foley/Paper/Office/Stationery/Room Tone) · **Adobe Audition Free SFX (`Foley.zip` ~121 MB WAV, link trực tiếp không cần đăng nhập)** · **BBC Sound Effects Archive** (`sound-effects.bbcrewind.co.uk`, RemArc cá nhân/học tập) | bút chì, tẩy, lật trang, dấu, kẹp, room tone phòng thi | Tự (Adobe) / Bang <!-- peer-R1 --> |
| P0 | Freesound (mọi license, ≥ 4 sao): `pencil scribble`, `graphite`, `eraser rubber`, `page turn`, `paper riffle`, `rubber stamp`, `binder clip`, `desk bell`, `wall clock tick`, `exam room tone`, `ballpoint click`, `marker on paper`, `envelope open`, `wax seal` | foley | Bang |
| P1 | Kenney Interface Sounds / UI Audio / Impact Sounds (đã có 1 phần ở date-planner) | click, gỗ | Tự |
| P1 | Pixabay SFX / Mixkit / Zapsplat free: các từ khoá trên | biến thể | Bang |
| P2 | Poly Haven (CC0) textures gỗ/giấy | bàn dự phòng | Tự |

### 2.2 Lofi
| P | Nguồn | Lấy | Tải |
|---|---|---|---|
| P0 | Nhạc: HoliznaCC0 · Chillhop free · Lofi Girl free downloads · Uppbeat · Chosic · Pixabay lofi · FMA lofi | 3 playlist × 6–10 bài (tải 2× số cần để chọn) | Bang / Tự |
| P0 | Sonniss: Rain (mái tôn, kính, hiên), City Night/Ambience, Fan, Cat · **Adobe Audition Free SFX (`Weather.zip` ~396 MB, `Ambience.zip`)** · **99Sounds Rain And Thunder** (`99sounds.org/rain-and-thunder`, 64 WAV mưa thật) | 5 lớp ambience | Tự (Adobe) / Bang <!-- peer-R1 --> |
| P0 | Freesound: `rain on tin roof`, `rain window`, `vietnam street night`, `motorbike distant`, `ceiling fan`, `cat purr`, `kalimba note`, `vinyl crackle`, `cassette`, `phin coffee drip`, `ceramic cup`, `wind chime`, `paper tear` | ambience + SFX | Bang |
| P1 | OpenGameArt animated lofi pixel bg 320×180 (CC0) | tham chiếu chuyển động | Tự |
| P1 | Kenney Particle Pack (đã có) | bụi sáng | — |

### 2.3 Pixel
| P | Nguồn | Lấy | Tải |
|---|---|---|---|
| P0 | **Ninja Adventure** (pixel-boy, CC0) | toàn bộ gói 48 MB | Bang |
| P0 | date-planner §1 | UI/icon/fx/audio | 0 tải |
| P0 | pixelarticons (MIT) repo | icon còn thiếu | Tự (git clone, chỉ lấy `svg/`) |
| P1 | **Tiny Swords** (Pixel Frog, free) | **phương án dự phòng cả bộ** (không trộn) | Bang |
| P1 | Kenney Fantasy UI Borders · Pixel UI Pack · 1-Bit · Music Jingles · RPG Audio | khung 9-slice, jingle | Tự |
| P1 | SubspaceAudio chiptunes (đã có), OpenGameArt chiptune, Ninja Adventure music | nhạc 6 vùng + boss | đã có / Bang |
| P1 | jfredd pixel cards (CC0) · Cazwolf fantasy cards | tham chiếu tỉ lệ thẻ | Bang |
| P2 | balatroShader.js (MIT) — tham khảo · flame shader port (CC0) | lửa điểm | Tự |
| P2 | PixelLab / Retro Diffusion (cần tài khoản — Bang) | NPC/banner bổ sung | Bang |

### 2.4 Chung 3 skin
| P | Nguồn | Lấy |
|---|---|---|
| P1 | Microsoft Fluent Emoji (MIT) — Lexicon v2.1 đã có | **không dùng trong 3 skin v3** (lẫn phong cách); giữ cho màn ngoài skin |
| P1 | Sonniss UI/Interface bundle | biến thể tap/toggle |

## 3. Tải an toàn (bắt buộc — trả lời builder-check #20)
1. Mỗi gói vào **thư mục mới, trống** `_downloads-v3/<id>/` (date-planner `04-ASSET` §2).
2. Giải nén bằng script tự viết (`zipfile` Python, `-I`) **chặn zip-slip**: bỏ mọi entry có `..`, đường dẫn tuyệt đối, hoặc symlink; chỉ giữ đuôi media `.png .webp .svg .gif(chỉ để xem) .aseprite .tmj .tsx .json(meta) .wav .ogg .mp3 .m4a .flac .ttf .otf .woff2 .txt .md`.
3. **Không chạy** bất kỳ `.exe .bat .cmd .ps1 .sh .msi .app .jar .py .js` trong gói.
4. Ghi `sha256` gói gốc vào `SOURCES-v3.json`.

## 4. Từ kho → bản ship (giữ mượt)
| Bước | Công cụ | Ngưỡng |
|---|---|---|
| Nghe/xem chọn lọc | `contact-<skin>-v3.webp` + `soundboard-v3.html` (tái dùng ý `D:\English-assets\soundboard.html`) | lead chọn, ghi lý do |
| Âm | `build_sfx_v3.py` | −22 LUFS, mono 96 kbps, sprite; tổng theo `08` §2 |
| Ảnh | `make_image_variants.py` | AVIF + WebP, đúng khổ hiển thị (≤ 2× chỗ hiện — BA-SK-41) |
| Pixel | atlas PNG-8 | ≤ 64 KB/atlas |
| Kiểm | `verify_skins_pack.py --v3` | exit 0 |
