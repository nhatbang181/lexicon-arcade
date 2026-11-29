# 07 · ASSET v3 — Nguồn, danh sách tải, thư mục riêng của Bang, script nướng

> Mở rộng `docs/skin-studio/07-ASSET-PIPELINE.md` (giữ §3 bảng font, §4 spec âm thanh, §5 chống slop ảnh). **§0 dưới đây thay §1 "Allowlist/Cấm" cũ** theo chỉ thị Bang 29/11/2026.

## 0. Chế độ cá nhân (Bang chốt 29/11/2026: *"không lo ngại gì, cứ tải all, càng nhiều càng chất lượng, hợp càng tốt"*)
App private, chỉ Bang dùng, phi thương mại → **mở rộng tối đa nguồn tải**. Tiêu chí chọn chỉ còn: **chất lượng + hợp vibe + nhẹ**.

**Được tải & dùng (mới mở thêm so với v2):**
- Mọi license miễn phí kể cả có điều kiện: CC0, CC-BY, **CC-BY-NC**, **CC-BY-SA**, **CC-BY-NC-SA** (phi thương mại cá nhân = hợp lệ), "free for personal use", "royalty-free".
- Kho trước đây bị loại vì điều khoản "cho creator video / cấm nhúng app": **Samplefocus, Mixkit, Uppbeat free, Chosic, Lofi Girl/Chillhop free downloads, StreamBeats, YouTube Audio Library (tải qua trang chính thức của YouTube Studio), FMA mọi license, Looperman, Bandcamp "name your price"**, gói free trên itch.io / Gumroad / Payhip / Splice free.
- **Mọi bản Sonniss GDC (2015 → 2026)** — tổng ~200+ GB, chỉ trích phần cần.
- Ảnh/UI/VFX: Kenney toàn bộ, OpenGameArt mọi license, itch.io free packs (UI, particle, VFX sprite sheet), CraftPix free, LPC (nay được dùng — vẫn coi chừng lẫn phong cách), shader/hiệu ứng Balatro (CC BY-NC-SA, chỉ đọc/port ý tưởng), pokemon-cards-css (đọc học).
- Font: OFL + font "free for personal use" (DaFont, Fontesk…) **nếu** qua kiểm `cmap` đủ dấu Việt (luật kỹ thuật, không phải bản quyền).
- CREDITS vẫn ghi (để biết nguồn khi cần thay), nhưng **không còn là lý do loại file**.

**Vẫn không làm — lý do KHÔNG phải sợ bản quyền:**
| Không làm | Lý do thật |
|---|---|
| Ảnh/GIF/video nền, animated AVIF | Giật/tốn pin iOS, Low Power Mode chặn (BA-SK-16), Safari lỗi nền trong suốt |
| Pack nặng nguyên gói vào app (vd. 34 KB NES.css + font không dấu Việt) | Trần precache 1.500 KiB còn ~53 KiB, font thiếu dấu Việt làm vỡ chữ |
| Ghép asset từ nhiều tay vẽ trên cùng 1 màn | Lẫn phong cách = mục slop trượt Taste Gate |
| Chạy file `.exe`/installer/script trong gói tải về | An toàn máy (gói tải về có thể chứa mã độc) |

**Còn 2 thứ tôi (Claude) không tự làm, Bang tự làm được:**
1. **Rip nhạc/video từ YouTube, Spotify, TikTok** (bài lofi/chiptune nổi tiếng): tôi không viết công cụ tải/bẻ khoá cho các nền tảng này. Bang có file thì thả vào `bgm-rieng\` (§4) — app dùng ngay, script tự đo beat-grid.
2. **Lấy fan-art nhân vật anime có sẵn** từ Pinterest/X: tôi sinh **nhân vật gốc** cùng phong cách (Lofi); ảnh riêng của Bang thả vào `art-rieng\` (§4).

## 1. Thư mục (giữ gốc cũ, thêm nhánh v3)
```
D:\English-assets\skins\
  _downloads-v3\<nguon>\          gói gốc tải về (zip/wav/png) — KHÔNG chạy exe, không mở script bên trong
  _scripts\                       script build/verify (chạy TỪ ĐÂY, truyền đường dẫn làm tham số; python -I)
     nguon-v3.json                bảng nguồn (§2) — dữ liệu cho tai_asset_v3.py
     tai_asset_v3.py              tải nguồn có download_url trực tiếp + in checklist "Bang tải tay"
     bake_sprites.py              ghép khung sprite (nhân vật, mèo, phin) → atlas WebP + JSON
     make_image_variants.py       ảnh master → các khổ AVIF+WebP (+ bản 24² mờ khi cần)
     bake_fx_atlas.py             atlas bụi sáng/vụn tẩy/hạt pixel (Kenney Particle Pack)
     bake_paper.py                tile thớ giấy nướng màu + bóng 9-slice + kiểm đường nối
     build_sfx_v3.py              cắt/chuẩn hoá/ghép sprite từ wav thật (thay DSP)
     build_worldmap.py            Tiled .tmj → atlas PNG-8 (Pixel)
     extract_palette.py / check_palette.py
     build_bgm_and_beatgrid.py    (có sẵn) + cờ --rieng
     verify_skins_pack.py         (có sẵn) + kiểm v3 (§6)
  standard\ lofi\ pixel\          file đã tối ưu (tên đúng manifest)
  _luu-tru\phonk\                 asset Phonk cũ (đã gỡ, không đồng bộ app)
     <skin>\v3\                   asset v3 (giữ v2 song song tới khi GS5/GS6 xanh rồi mới xoá)
     <skin>\bgm-rieng\            NHẠC RIÊNG CỦA BANG (không CREDITS, không commit)
     <skin>\art-rieng\            ẢNH RIÊNG CỦA BANG (tuỳ chọn, ghi đè bìa/cảnh)
  manifest.json  CREDITS.md
```
Đồng bộ R2 (bucket private, chỉ Bang qua Zero Trust): `rclone sync "D:\English-assets\skins" "cf-r2:lexicon-vault-private/skins" --exclude "_downloads*/**" --exclude "_scripts/**" --progress`.

## 2. Bảng nguồn tải (`nguon-v3.json`) — worker mở từng trang xác nhận license trước khi tải
Cột "Tải": **Tự** = script tải được (có link trực tiếp sau khi worker xác nhận) · **Bang** = cần đăng nhập/nhấn nút → vào checklist `BANG-TAI-TAY.md`.

### 2.1 Paper
| Nguồn | Trang | License | Lấy gì | Tải |
|---|---|---|---|---|
| OpenGameArt — CC0 PBR Paper Textures (plaggy) | https://opengameart.org/content/cc0-pbr-paper-textures | CC0 | albedo + normal giấy → `bake_paper.py` | Tự |
| itch.io — Paper Textures (Screwy Lightbulb) | https://screwylightbulb.itch.io/paper-textures | CC0 (trang ghi) | giấy trắng/ngà | Bang (nút itch) |
| ambientCG — Paper*, Wood* (sồi sáng, óc chó), Plastic/laminate | https://ambientcg.com | CC0 | thớ giấy dự phòng, mặt bàn | Tự |
| Freesound — lọc **CC0**: `pencil scribble`, `pencil writing`, `eraser`, `page turn`, `paper slide`, `rubber stamp`, `binder clip`, `desk bell`, `clock tick`, `room tone` | https://freesound.org | CC0 từng file | foley dự phòng nếu tự thu không kịp | **Bang** (cần đăng nhập) |
| Sonniss GDC 2026 Bundle | https://sonniss.com (bài giới thiệu: bedroomproducersblog 16/03/2026) | royalty-free Sonniss | paper/office foley, impact gỗ, room tone, mưa | **Bang** (7.47 GB, tải 1 lần) |
| Kenney Interface Sounds / UI Audio | https://kenney.nl/assets/interface-sounds · https://www.kenney.nl/assets/ui-audio | CC0 | click, clip, tick | Tự |

### 2.2 Nguồn dùng chung 3 skin (MAX — tải càng nhiều càng tốt, lọc theo chất lượng)
| Nguồn | Trang | Lấy gì | Tải |
|---|---|---|---|
| **Adobe Audition Free Sound Effects** (26 gói ZIP WAV không nén, không cần đăng nhập/CC) | https://www.adobe.com/products/audition/offers/adobeauditiondlcsfx.html (`helpx.adobe.com/audition/using/download-sound-effects.html`) | `Foley.zip` (~121 MB giấy/văn phòng/đồ vật), `Weather.zip` (~396 MB mưa thật nhiều tầng), `Ambience.zip` — royalty-free chính chủ Adobe | **Tự** (link `.zip` trực tiếp!) <!-- peer-R1 --> |
| **BBC Sound Effects Archive** (33.000+ bản thu phòng thu/hiện trường BBC, RemArc License miễn phí dùng cá nhân/học tập) | https://sound-effects.bbcrewind.co.uk/ | room tone phòng thi/thư viện Anh, sột soạt giấy cổ, mưa nhiệt đới/đường phố đêm WAV | Tự / Bang <!-- peer-R1 --> |
| **99Sounds — Rain And Thunder** (64 WAV thu thật cơn mưa xuân Belgrade, royalty-free) | https://99sounds.org/rain-and-thunder/ | lớp mưa kính/hiên + sấm xa chất lượng phòng thu cho Lofi | Tự / Bang <!-- peer-R1 --> |
| **Sonniss GDC mọi năm 2015 → 2026** | sonniss.com/gameaudiogdc | foley giấy/văn phòng, mưa, đô thị đêm, room tone, UI, impact gỗ | Bang (rất lớn — chỉ trích thư mục cần, ghi đường dẫn vào `nguon-v3.json`) |
| **Kenney toàn bộ** (Interface Sounds, UI Audio, Impact Sounds, RPG Audio, Music Jingles, Particle Pack, 1-Bit Pack, Pixel UI) | https://kenney.nl/assets | âm UI, hạt sáng/bụi (Lofi), jingle, icon | Tự |
| Freesound (mọi license, lọc ≥ 4 sao, ≥ 44.1 kHz) | https://freesound.org | foley giấy, mưa, mèo, phin, quạt, kalimba, crackle | Bang |
| Samplefocus · Mixkit SFX · Pixabay SFX · Zapsplat free | trang chính thức | bổ sung biến thể foley | Bang |
| OpenGameArt (mọi license) | https://opengameart.org | page flips, ambience, chiptune | Tự |
| itch.io free packs: "paper", "lofi room", "cozy UI", "pixel UI", "pixel particles", "16x16 RPG" | itch.io | texture, UI, hạt, sprite (**chỉ dùng nếu cùng phong cách bộ chính**) | Bang |

### 2.3 Lofi
| Nguồn | Trang | License | Lấy gì | Tải |
|---|---|---|---|---|
| HoliznaCC0 | FMA / Bandcamp / OpenGameArt (tác giả Holizna) | CC0 | 6–8 bài lofi | Tự (OGA) / Bang (Bandcamp) |
| Pixabay Music lofi | https://pixabay.com/music/ | Pixabay | bổ sung | Bang |
| Sonniss GDC | như trên | royalty-free | mưa mái tôn/kính, đêm thành phố, quạt | Bang |
| Freesound CC0 | v2 §8 đã liệt kê ID crackle (#531438, #398817, #532159, #266786) và kalimba (#536550, #691805, #441143, #537519, #177480) | CC0 (mở trang kiểm lại) | crackle, kalimba, mèo gừ | Bang |
| Kenney Interface Sounds | như trên | CC0 | thock dự phòng | Tự |

### 2.4 Pixel
| Nguồn | Trang | License | Lấy gì | Tải |
|---|---|---|---|---|
| Ninja Adventure Asset Pack | itch.io (pixel-boy) | CC0 **[xác nhận]** | sprite, tile, UI, SFX, nhạc | Bang (nút itch) |
| Kenney 1-Bit Pack | https://kenney.nl/assets/1-bit-pack | CC0 | icon 5 kỹ năng | Tự |
| Kenney Music Jingles | https://kenney.nl/assets/music-jingles | CC0 | jingle | Tự |
| SubspaceAudio 4 Chiptunes (Adventure) | đã có ở `_downloads\bgm\` | CC0 | BGM | đã có |
| ZzFX / ZzFXM | https://github.com/KilledByAPixel/ZzFX · https://github.com/keithclark/ZzFXM | MIT | blip, jingle soạn | vendored |

## 3. Ảnh minh hoạ AI (Lofi cảnh + nhân vật, Pixel banner, Paper đồ vật trên bàn)
- Công cụ: image tool của Antigravity (Gemini) — hoặc Bang tự sinh; prompt cố định ở `11-PROMPT-ART.md`; log seed/ảnh tham chiếu vào `<skin>\v3\PROMPTS-LOG.md`.
- **Quy trình nhân vật nhất quán (Lofi: cô gái quay lưng 3/4 + mèo mướp):** (1) sinh **model sheet** (sau lưng, 3/4 sau, nghiêng, tay cầm bút/lật sách) → lead chọn ở `GA-ART`; (2) mọi khung sprite/tư thế sinh với model sheet làm tham chiếu; (3) hậu kỳ: xoá chữ giả, chỉnh tay/ngón, ép về tông màu, thêm grain chung; (4) 5 kiểm slop.
- **Không** đưa tên nhân vật/series có bản quyền vào prompt; reviewer kiểm "không giống nhân vật có sẵn".

## 4. Thư mục riêng của Bang (cá nhân)
- `lofi\bgm-rieng\{dem-mua,ca-phe-sang,chong-ngu-gat}\` · `pixel\bgm-rieng\` · `standard\ambience-rieng\` — Bang thả nhạc mình có quyền nghe (mua, tải hợp lệ). Script: `python -I _scripts\build_bgm_and_beatgrid.py --rieng D:\English-assets\skins` → m4a 64 kbps, −24 LUFS, beat-grid + key (Lofi/Pixel), ghi manifest `personal: true`.
- `lofi\art-rieng\` — ảnh riêng treo trong phòng Lofi (poster, "Khung ảnh" mở khoá); `make_image_variants.py --rieng` tạo AVIF/WebP; app ưu tiên ảnh riêng nếu có trong manifest.
- Luật: file `personal: true` **không** vào `CREDITS.md`, **không** commit vào git, **không** dùng trong video Taste Gate gửi reviewer (reviewer chấm trên asset mặc định để công bằng).

## 5. Tự thu foley (Paper — khuyên mạnh, ~30 phút)
1. Điện thoại, phòng đóng cửa, tắt quạt/điều hoà, mic cách giấy 15–20 cm, ghi WAV 48 kHz (app ghi âm chế độ "không nén").
2. Thu mỗi tiếng 10–12 lần: tô ô chì 2B (ô cỡ 5 mm), tẩy, lật trang A4, xào xấp giấy, quẹt bút dạ đỏ (tick, gạch chéo, khoanh), đặt xấp giấy xuống bàn, kẹp bướm, dấu gỗ đập lên xấp giấy (lót 5 tờ), bấm bút bi, chuông bàn nếu có.
3. Bỏ file vào `D:\English-assets\skins\_downloads-v3\tu-thu\` — `build_sfx_v3.py` tự cắt theo ngưỡng im lặng, chọn 8 bản tốt nhất (độ dài/độ to gần trung vị), fade 5 ms, khử ồn nhẹ, −22 LUFS.
4. Chụp ảnh scan: 1 ô OMR tô chì kín, 6 dấu tick đỏ, 1 dấu cao su (bất kỳ) trên giấy trắng, ánh sáng ban ngày gần cửa sổ, chụp thẳng → `_downloads-v3\tu-chup\` → `bake_paper.py --masks`.

## 6. Kiểm tự động (`verify_skins_pack.py` v3 — cổng `GS1-v3`)
- Như v2 (CREDITS 100% với file công khai, license allowlist, cmap font, LUFS ±1, beat-grid đủ) **cộng**:
  - Ảnh: đủ cặp AVIF + WebP cho mọi ảnh ≥ 20 KB; kích thước đúng spec; **0 ảnh animated AVIF**; ảnh alpha có viền trong suốt ≥ 2px (tránh glow bị cắt).
  - Ngân sách first-load từng skin (bảng `08-HIEU-NANG` §2) tính từ `manifest.json` cờ `firstLoad: true`.
  - Tile giấy: script đo độ lệch sáng ≤ 6% và lỗi đường nối (so mép trái/phải, trên/dưới) ≤ ngưỡng.
  - Pixel: `check_palette.py` 0 màu ngoài palette.
  - File `personal: true` chỉ kiểm định dạng/LUFS, bỏ qua license.
- Contact sheet v3 mỗi skin `contact-<skin>-v3.webp` để Bang lướt 1 ảnh.
