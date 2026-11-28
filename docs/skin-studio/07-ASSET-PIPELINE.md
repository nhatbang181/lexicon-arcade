# 07 · ASSET PIPELINE — Nguồn, license, spec, art direction, CREDITS

> App private (Cloudflare Access, chỉ Bang), **phi thương mại** → được tải và dùng thoải mái các nguồn miễn phí, **nhưng**: (1) vẫn ghi CREDITS từng file, (2) không dùng nguồn cấm nhúng vào app / share-alike / cấm subset, (3) không chạy file thực thi tải về. Quyết định này **mở rộng** `docs/11-ASSETS.md` §1 cho riêng Skin Studio (ghi `D-SK-09`).

## 1. Allowlist (bổ sung cho `docs/11-ASSETS.md`)

| Loại | Nguồn | License | Ghi chú |
|---|---|---|---|
| Font | fonts.google.com (CSS2 API) · `@fontsource/*` · github.com/TakWolf (Ark Pixel) · `Gissio/font_tiny5` · GNU Unifont (dự phòng cuối) | OFL-1.1 | **Chỉ font trong bảng §3**; subset `latin`+`latin-ext`+`vietnamese` <!-- lead-R1 --> |
| SFX | freesound.org (**chỉ CC0**, mở trang từng file xác nhận) · kenney.nl · opengameart.org (CC0, CC-BY ghi công) · sonniss.com GDC bundle (dùng trong app, không phân phối rời, không train AI) · pixabay.com/sound-effects | CC0 / CC-BY / Sonniss v2 / Pixabay | |
| SFX tổng hợp | ZzFX (MIT) · jsfxr (Unlicense) · ChipTone (output CC0) · WebAudio tự viết | — | ưu tiên 0 KB |
| Nhạc | pixabay.com/music (ghép vào app, không phân phối file rời; **kiểm trang tác giả + ngày đăng để loại bản phonk cắt sample lậu**) · freemusicarchive.org (**chỉ CC0/CC-BY**, cấm ND nếu cắt loop) · HoliznaCC0 (FMA/Bandcamp/OGA) · opengameart.org (CC0) · Kenney Music Jingles · BeepBox/JummBox (tự sáng tác) | như cột | **0 vocal / 0 vocal chop** <!-- peer-R1 --> |
| Sprite/tile/UI pixel | kenney.nl · itch.io (chỉ pack ghi rõ CC0 hoặc "free, có thể dùng trong app"; ghi lại trang license) · opengameart.org · lospec.com (palette) | CC0 / ghi rõ | |
| Icon 3D | github.com/microsoft/fluentui-emoji | MIT | đã dùng ở v2.1 |
| Texture | tự sinh (script) · ambientCG (CC0) · tự chụp/scan | — | grain/halftone/giấy/dấu |
| Art minh hoạ | **tự vẽ** (ưu tiên) · AI-gen theo §5 (Antigravity image tool hoặc Bang gen) | project-owned | phải qua 5 kiểm slop |

**Cấm:** Chillhop (license cho creator video), Lofi Girl/Lofi Records, StreamBeats, YouTube Audio Library, Moodist, Wallhaven, Epidemic/Artlist (trả phí), LPC (CC-BY-SA/GPL), Zpix (cấm subset), pokemon-cards-css (GPL-3.0 — chỉ đọc học), port shader Balatro (CC BY-NC-SA), Samplefocus (không CC0), mọi asset có logo/giao diện IELTS/British Council/IDP/Cambridge, ảnh người thật.

## 2. Thư mục & quy trình
```
D:\English-assets\skins\              (ngoài Git, như v2.1)
  _downloads\<pack>\                  (gói gốc, không chạy exe)
  _scripts\                           (build/verify/subset/beatgrid — Python/Node, chạy từ đây, KHÔNG từ thư mục tải về)
  standard\ phonk\ lofi\ pixel\       (file đã tối ưu, đúng tên ở manifest)
  taste\<skin>\                       (video/ảnh Taste Gate lớn; sandbox nằm trong repo: src/skins/<id>/sandbox/, xem 10-TASTE-GATE) <!-- lead-R1 -->
  manifest.json  CREDITS.md
→ đồng bộ lên R2 /vault/skins/<id>/… bằng rclone (như HUONG-DAN-CLOUDFLARE-PRIVATE.md)
```
- Mỗi file trong `manifest.json`: `{ id, skin, kind, path, bytes, sha256, source_url, license, author, modified: bool }`. Script `verify_skins_pack.py` fail nếu: thiếu CREDITS, license ngoài allowlist, vượt ngân sách §7, ảnh sai kích thước, audio sai LUFS.
- Font đặt cố định trên **R2 `/vault/skins/<id>/fonts/*.woff2`**, nạp qua `FontFace` và lưu bằng Workbox runtime cache `lexicon-skin-fonts` (0 byte trong `dist/`, 0 nguy cơ bị `globPatterns: ['**/*.woff2']` của `vite.config.ts` hút nhầm vào precache 1.500 KiB; riêng `Baloo 2` tái dùng file sẵn có ở `public/assets/fonts/`). <!-- peer-R1 -->

## 3. Font — chỉ dùng bảng này (đã xác minh `vietnamese` ngày 28/11/2026)

| Skin | Display | UI | Body (đọc) | Num | Hand/Deco |
|---|---|---|---|---|---|
| Paper | Source Serif 4 (đậm) | Be Vietnam Pro | Source Serif 4 / Literata | **Cousine** / IBM Plex Mono | **Patrick Hand** / Itim · **Black Ops One** / Saira Stencil One (dấu) |
| Phonk | **Anton** · Big Shoulders Display | **Saira Extra Condensed** / Barlow Condensed | Be Vietnam Pro | Anton / JetBrains Mono | **Dela Gothic One** (subset `text=ドリフト全開次へ完璧連続` ~3 KB **chỉ cho tem chữ Nhật**, không gắn chữ Việt) · Grenze Gotisch (rank, lazy) |
| Lofi | **Baloo 2** (tái dùng file sẵn có) | Be Vietnam Pro / Quicksand | **Nunito** / Lexend | Baloo 2 | **Pangolin** / Mali / Itim |
| Pixel | **Handjet** (fallback **Tiny5** v2.0+ đã kiểm glyph) | Be Vietnam Pro | Source Serif 4 / Be Vietnam Pro | **VT323** | **Ark Pixel 12px** subset (dialog 24px) → dự phòng **Handjet 400–500** (20–22px) → dự phòng cuối GNU Unifont subset · Silkscreen/Press Start 2P **chỉ chữ Anh** <!-- lead-R1 --> |

**KHÔNG có tiếng Việt (cấm cho chữ Việt):** Ark/Fusion Pixel **8px** (bản 10/12px có đủ Latin Extended Additional 256/256 theo `TakWolf/*/docs/info-12px-proportional.md` bản 2026.11.10 — lead đã đọc trực tiếp, đính chính peer-R1; riêng Ơ/Ư ở Latin Ext-B 127/208 phải kiểm `cmap`), Bebas Neue, <!-- lead-R1 --> Teko, Archivo Black, Staatliches, Rubik Mono One, Russo One, Orbitron, Audiowide, Rajdhani, Antonio, Passion One, Squada One, Sora, Courier Prime, Caveat, Special Elite, Kalam, Indie Flower, Permanent Marker, Architects Daughter, Fredoka, Sniglet, Zen Maru Gothic, Comic Neue, Pixelify Sans, Silkscreen, Press Start 2P, Jersey 10/15/20/25, Micro 5, Workbench, DotGothic16, Geist Pixel, Atkinson Hyperlegible (cả Next), Zpix. <!-- peer-R1 -->

**Kiểm glyph thật (bắt buộc):** chuỗi `Ắ Ặ Ỡ Ự ắ ặ ỡ ự ẫ ậ ể ệ ổ ợ ữ ỳ ỹ Đ đ Ư ư Ơ ơ — Người ướt sũng trượt ngã ở đường.` — ở **GS0**, `scripts/qa/font-glyph.mjs` kiểm khai báo font trong TS/CSS khớp allowlist §3 + các woff2 sẵn có trong `public/assets/fonts/`; ở **GS1** (sau khi `r-s1-asset` tải & subset), `verify_skins_pack.py` dùng **Python `fontTools.ttLib.TTFont` + `brotli`** đọc trực tiếp bảng `cmap` của mọi file `.woff2` (lưu ý `opentype.js` không giải nén được bảng `glyf` biến đổi của WOFF2) và xuất `glyph-report.json`, fail nếu thiếu bất kỳ code point nào của chuỗi trong font khai báo cho vai trò có chữ Việt. <!-- peer-R1 -->

**Subset Ark Pixel (dialog Pixel, phương án chính):** `pyftsubset ark-pixel-12px-proportional-latin.otf --unicodes="U+0000-00FF,U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0309,U+0323,U+1EA0-1EF9,U+2000-206F,U+20AB,U+25B6,U+25BC" --flavor=woff2` rồi kiểm `cmap` (đặc biệt U+01A0, U+01A1, U+01AF, U+01B0). <!-- lead-R1 -->

**Subset Unifont (dự phòng cuối nếu cả Ark lẫn Handjet thiếu glyph):** `pyftsubset unifont.otf --unicodes="U+0000-00FF,U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0309,U+0323,U+1EA0-1EF9,U+2000-206F,U+20AB,U+25B6,U+25BC" --flavor=woff2`. <!-- peer-R1 -->

## 4. Âm thanh — spec chung
| Thuộc tính | Giá trị |
|---|---|
| SFX định dạng | m4a AAC-LC (iOS) — sprite howler `html5:false` + JSON map; 64–96 kbps mono; khoảng lặng 140 ms giữa cue (tránh tràn frame AAC) |
| SFX mức | −22 LUFS sprite; peak ≤ −1 dBTP; âm `answer.*` −12 dBFS, âm nền tương tác −22…−18 dBFS |
| Biến thể | âm nền tương tác 3–8 biến thể / cue; âm thông tin 1 bản (pitch tính lúc chạy) |
| BGM | m4a AAC-LC 64 kbps stereo (như D-AT-03), −24 LUFS, fade sẵn, 0 vocal; loop 60–180 s |
| Ambience | −28 LUFS, 2 lớp lặp độ dài lệch (ví dụ 47 s + 61 s) |
| Tự thu âm (Paper) | điện thoại, phòng yên, 48 kHz; tách từng tiếng; khử ồn nhẹ; chuẩn hoá −22 LUFS |
| Beat-grid (Phonk, Pixel tuỳ chọn) | `librosa.beat.beat_track` + `librosa.key` (hoặc aubio) → JSON `{bpm, offsetSec, feel, key, sections[]}`; **nghe kiểm với metronome** (sai ×2/÷2 thì sửa tay); sections chia theo năng lượng RMS 4 mức |
| **Audit BGM cũ** | `phonk-1..8`, `lofi-1..7`: tìm nguồn gốc (manifest v2.1, CREDITS cũ, lịch sử tải); **không xác minh được license → loại** |

## 5. Art direction — chống "AI slop" (bắt buộc cho mọi ảnh minh hoạ)

1. **Mood board 1 trang mỗi skin** (6–9 ảnh tham chiếu game/website ở `nghien-cuu/`, chỉ để định hướng, không dùng làm asset) + **palette khoá** (hex từ `03..06-SKIN` §2, ≤ 8 màu chủ đạo cho ảnh).
2. **Một ảnh mẹ (key art)** mỗi skin cần cảnh (Lofi phòng; Pixel map/nền vùng; Phonk silhouette/đường phố tối nếu dùng). Mọi biến thể (ngày/đêm, đồ vật mở khoá, mùa) = **inpaint trên ảnh mẹ**, không sinh mới.
3. **Prompt sheet cố định** (ghi trong `D:\English-assets\skins\<id>\PROMPTS.md`): style, ống kính/góc nhìn, nguồn sáng duy nhất, palette hex, "no text, no letters, no logos", seed/ảnh tham chiếu. Log seed mọi lần sinh.
4. **Hậu kỳ bắt buộc:** giảm màu về palette khoá (indexed/gradient map), xoá chữ giả trên sách/poster, sửa phối cảnh, thêm grain chung, **tách lớp thủ công** (cửa sổ, đèn, cốc, mèo, đĩa…) thành PNG riêng để animate.
5. **5 kiểm slop trước khi nhận** (reviewer tick từng ảnh): (a) vật vô nghĩa/biến dạng (tay, chân bàn, dây điện), (b) nguồn sáng mâu thuẫn, (c) chữ giả, (d) chi tiết đều tăm tắp không có vùng nghỉ mắt, (e) bóng loáng "plastic".
6. Pixel art: **không AI-gen** sprite nhỏ (AI không ra pixel sạch); dùng Kenney/Ninja Adventure hoặc tự vẽ Piskel. Ảnh nền vùng có thể AI rồi pixelate + quantize về Sweetie 16 + sửa tay.
7. Bang duyệt key art ở Taste Gate (không duyệt từng sprite).

## 6. Danh sách asset theo skin (tóm tắt — chi tiết ở `03..06-SKIN` §9)
| Skin | Ảnh/texture | Sprite/SVG | SFX | BGM | Font |
|---|---|---|---|---|---|
| Paper | grain giấy, mask chì, mask dấu grunge | kẹp, ghim, tick/khoanh/✗/◎/hanamaru, đồng hồ | ~28 file foley (tự thu ưu tiên) | — (room tone tuỳ chọn) | 5 |
| Phonk | grain, halftone, scanline (tự sinh) | xe drift, vệt lốp, đèn hậu, tem | synth 0 KB + whoosh/riser/crash/scratch | 6–8 bài + beat-grid | 5 (+ Nhật subset) |
| Lofi | key art phòng tách 7 lớp, ngoài cửa sổ ngày/đêm, hơi nước, ≥ 8 đồ vật mở khoá | mèo 4×3 frame, polaroid, washi | thock, kalimba ×5, crackle, mưa 2 lớp, chuông gió, vinyl stop | 6–8 bài (HoliznaCC0/Pixabay) | 4 |
| Pixel | tile map, nền 6 vùng | icon 5 kỹ năng (SVG crispEdges), mascot/NPC, emotes, rương, coin, tim | ZzFX 0 KB + jingles Kenney | 4–6 chiptune CC0 | 4 (+ Ark subset) |
| Chung | — | `SkinPicker` thẻ bìa 4 skin (render từ chính skin, không ảnh riêng) | — | — | — |

## 7. Ngân sách (cổng GS1 — script fail nếu vượt)
| Skin | Ảnh + sprite first-load | SFX | Font | JS skin (gzip) |
|---|---:|---:|---:|---:|
| Paper | ≤ 150 KB | ≤ 400 KB | ≤ 160 KB | ≤ 30 KB |
| Phonk | ≤ 120 KB | ≤ 300 KB | ≤ 160 KB | ≤ 30 KB |
| Lofi | ≤ 400 KB (mobile ≤ 260 KB) | ≤ 600 KB | ≤ 160 KB | ≤ 30 KB |
| Pixel | ≤ 300 KB (gồm tile + sprite) | ≤ 50 KB (jingle) | ≤ 160 KB | ≤ 30 KB |
Tổng "first-load trước khi tương tác được" mỗi skin ≤ 450 KB (ảnh cảnh + font cần ngay); phần còn lại tải sau `requestIdleCallback`.
