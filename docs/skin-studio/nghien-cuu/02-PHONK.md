# 02 — PHONK: nghiên cứu làm lại skin

> Mục tiêu: skin **PHONK** tạo cảm giác "nhạc mạnh, có nhịp, bass, web mạnh mẽ" ở mức game AAA mà vẫn **nhẹ trên iPhone Safari** và **không cản việc học**.
> Phạm vi: chỉ nghiên cứu. Không sửa code, không tải file.
> Ký hiệu: **[XM]** = đã xác minh bằng nguồn hoặc truy vấn trực tiếp. **[SL]** = suy luận hoặc quan sát chung của tác giả, cần thử trên máy thật.
> Ngày: 28/11/2026.

---

## 0. TL;DR, 12 quyết định chính

1. **Bỏ hẳn "nền tím + viền neon trên lưới card SaaS".** DNA Phonk gồm: **đen nhựa đường + trắng xương + đỏ đèn hậu**, chữ đậm nén khổng lồ, đường chéo kiểu Persona 5, nhiễu hạt/halftone/VHS, tem chữ Nhật để trang trí. Tím chỉ còn là màu phụ của "đêm".
2. **Một màu thương hiệu, như Persona 5 làm với màu đỏ** (Atlus bỏ hết màu phụ trừ HP/MP để "giữ màu đỏ đặc trưng" [XM]). Ở đây đỏ `#FF2E4D` dành cho năng lượng/combo/thương hiệu. **Sai không dùng đỏ mà dùng hổ phách `#FFB020`.** Đúng dùng chanh axit `#B8FF2C`.
3. **Chữ trắng trên nền đỏ `#FF2E4D` chỉ đạt 3.13:1, trượt AA cho chữ nhỏ** [XM, tự tính]. Nút đỏ phải dùng chữ đen (5.40:1) hoặc đổi sang đỏ đậm `#C8102E` với chữ trắng (5.88:1).
4. **Font tiêu đề: Anton / Big Shoulders Display / Saira Extra Condensed** (đều có subset `vietnamese` [XM]). **Bebas Neue KHÔNG có subset vietnamese trên Google Fonts** [XM, kiểm CSS API]. **Dela Gothic One** vừa có chữ Nhật vừa có tiếng Việt [XM], nên dùng cho tem trang trí. **Grenze Gotisch** là blackletter có tiếng Việt [XM], dùng cho điểm nhấn "gothic".
5. **Beat-sync dùng beat-grid tĩnh** (bpm, offset, key, sections đo offline cho 8 bài `phonk-1..8.m4a`), **không dùng AnalyserNode**. Lý do: trên iOS, `bgmEngine.ts` chủ động cấm `createMediaElementSource` và `decodeAudioData` cho BGM (WebKit 291892) nên không có tín hiệu nào để phân tích [XM, đọc code].
6. **Đồng hồ nhịp lấy từ `audio.currentTime`, làm mượt bằng `performance.now()`.** Nhịp hình ảnh chạy bằng **Web Animations API trên transform/opacity** (compositor) và căn lại mỗi ô nhịp. Không ghi biến CSS `--beat` lên `:root` mỗi frame. Nếu bắt buộc dùng biến, đăng ký `@property --beat { inherits:false }` và chỉ đặt trên vài phần tử nhỏ [XM: web.dev benchmark].
7. **Người học trả lời tự do, không có cửa sổ nhịp nào.** Feedback chia hai lớp. Lớp 1 phản hồi ngay dưới 1 frame. Lớp 2 là "accent" (cowbell, tem chữ, burst): chỉ quantize khi beat-grid gần nhất cách ≤ 1/8 phách (≈ 47–54 ms ở 140–160 BPM), nếu xa hơn thì bắn ngay. Hi-Fi Rush làm đúng kiểu này: input không bị khoá, animation được nội suy để rơi đúng phách [XM].
8. **Bluetooth trễ 150–250 ms** [XM], tức nửa phách ở 150 BPM. Cần cài đặt "Nhịp hình ảnh: Tự động / Lệch (ms) / Tắt", kèm màn hiệu chỉnh tap-test tuỳ chọn kiểu Rhythm Quest [XM].
9. **Pulse theo nhịp không được là "flash".** Vùng lớn chỉ đổi độ sáng < 10%. Mọi flash thật (độ sáng ≥ 10%) bị giới hạn ≤ 3 lần/giây theo WCAG 2.3.1 [XM]. Nên pulse ở **nửa nốt (mỗi 2 phách)**: ở 150 BPM là 1.25 Hz.
10. **Màn đọc dài "vào hầm":** tắt nhịp, tắt grain, giảm nhạc −12 dB (iOS chỉ chỉnh được âm lượng, không lọc được `<audio>`), nền phẳng `#15131A`, chữ `#E6E0D6` (14.0:1), Be Vietnam Pro 17–18px.
11. **Hiệu năng iPhone:** cấm `backdrop-filter`, `mix-blend-mode` và SVG filter trên vùng lớn hoặc vùng cuộn (gây vẽ lại cả trang [XM]). Grain/halftone làm bằng **ảnh PNG tile tĩnh** (sinh sẵn một lần) với `opacity`. RGB split làm bằng `text-shadow` chứ không dùng filter. Low Power Mode khoá rAF và WAAPI ở 30 fps [XM], nên thiết kế sao cho vẫn đẹp ở 30 fps.
12. **Nhạc:** giữ 8 bài hiện có nếu license rõ. Nguồn bổ sung: **Pixabay Music** (không cần ghi công, được nhúng vào app, cấm phân phối file rời [XM]). **FMA "Conceited" – Beat Mekanik** (CC BY 4.0, 120 BPM [XM]). **Cowbell 808 tự tổng hợp bằng WebAudio** (2 sóng vuông 540/800 Hz + bandpass [XM]), không cần license. Hoặc dùng **Freesound CC0 "Phonk Cowbell 1 A"** [XM].

---

## A. DNA thị giác & âm thanh Phonk

### A1. Gốc gác (để hiểu đúng "tinh thần")
- **Phonk** bắt nguồn từ rap Memphis cuối thập niên 80–90. Đặc trưng ban đầu là vocal cắt từ băng cassette Memphis cũ và sample hip hop đầu 90 ([Wikipedia – Phonk](https://Wikipedia.com/wiki/Phonk), [Uppbeat](https://uppbeat.io/blog/music/what-is-phonk-music)) [XM].
- **Drift phonk** là nhánh gắn với văn hoá drift/JDM, trở thành nhạc nền mặc định cho montage xe drift. Hình ảnh đi kèm: phố tối, đèn neon, khói lốp ([Uppbeat](https://uppbeat.io/blog/music/what-is-phonk-music), [Orphiq](https://orphiq.com/resources/what-is-phonk-music)) [XM]. Văn hoá drift Nga góp phần lớn vào làn sóng TikTok ([Esquire India](https://www.esquireindia.co.in/amp/story/culture/books-and-music/how-russian-drift-culture-made-the-soundtrack-for-internet-looksmaxxers)).
- **Anime phonk** đặt nhịp drift phonk lên voice line anime và city pop. Ngữ pháp hình: bảng màu neon, **speedlines**, cảnh nhân vật lặp vòng, chữ **katakana/kanji** để tăng thẩm mỹ ([Melodigging – anime phonk](https://www.melodigging.com/genre/anime-phonk)) [XM].
- Các yếu tố thị giác được nhắc nhiều: **tím** trong playlist và bìa album, **VHS/tape grit**, neon street racing, bảng màu cyberpunk ([Uppbeat](https://uppbeat.io/blog/music/what-is-phonk-music), [Routenote](https://routenote.com/radar/what-is-phonk-music-12-essential-songs-and-genres-explained/)) [XM]. **Đầu lâu** chủ yếu đến từ template edit TikTok/CapCut ("skull edit phonk") chứ không phải gốc văn hoá ([CapCut](https://www.capcut.com/explore/phonk-skull)). App học nên **tránh đầu lâu**, thay bằng biểu tượng xe/đường/đèn hậu [SL].

### A2. Âm thanh đặc trưng
| Yếu tố | Mô tả | Nguồn |
|---|---|---|
| **Cowbell 808** | "Dấu ấn" của thể loại. Âm cowbell TR-808 xuất hiện trong gần như mọi bài phonk, thường bị distort và chơi thành giai điệu | [Melodics](https://melodics.com/blog/producers-guide-to-phonk-music), [LANDR](https://blog.landr.com/what-is-phonk) [XM] |
| **808 bass distorted** | Bass 808 nặng, distort, hay **slide** giữa các nốt | [Orphiq](https://orphiq.com/resources/what-is-phonk-music) [XM] |
| **Tối & bẩn hơn phonk gốc** | Drift phonk tối hơn, distort hơn, vocal haze Memphis mỏng dần, cowbell + 808 gánh bài | [Soundtrap](https://blog.soundtrap.com/?p=976), [Orphiq](https://orphiq.com/resources/what-is-phonk-music) [XM] |
| **BPM** | Nguồn không thống nhất: 140–160 (Melodics, Orphiq), 120–140 (Soundtrap), 90–120 (Native Instruments). Sample pack thương mại 165–177 | [Melodics](https://melodics.com/blog/producers-guide-to-phonk-music), [NI](https://blog.native-instruments.com/phonk-music/), [Loopmasters](https://loopmasters.com/genres/94-Trap/products/20474-Memphis-Drift-Phonk) [XM] |
| **Vocal chop Memphis** | Đặc trưng nhưng **app cấm vocal khi học**, nên chỉ chọn bản instrumental | yêu cầu dự án |

**Kết luận cho app [SL]:** chọn 130–160 BPM. Cảm nhận thường là **half-time** (kick/snare nặng mỗi 2 phách), nên UI pulse theo **nửa nốt** sẽ "đúng cảm giác" hơn pulse mỗi phách, đồng thời dịu mắt hơn.

### A3. Người nghe mô tả thế nào (để viết micro-copy)
Các mô tả lặp lại trên blog và mô tả playlist: "night drive", "street racing", "neon", "aggressive", "dark", "clipped bass", "cowbell drive", "fast-cut momentum" ([Suno – drift phonk](https://suno.com/music-library/genres/drift-phonk), [Buttondown – Offbeat Odyssey](https://buttondown.com/offbeat-odyssey/archive/24-discover-drift-phonk-today)). Ghi chú: không đọc được Reddit trực tiếp, các mô tả này lấy từ nguồn thứ cấp.
→ Micro-copy gợi ý (VN + EN chen): "VÀO SỐ", "NHẢ PHANH", "DRIFT!", "KHÔNG PHANH", "ĐÈN XANH", "QUA CUA", "FULL GA". Nên tránh từ dọa nạt hay bạo lực [SL].

### A4. Bảng màu đề xuất (đã kiểm tương phản WCAG)

Tương phản tính bằng công thức WCAG 2.x (script node cục bộ).

| Token | Hex | Vai trò | Trên `#0B0A0E` | Trên `#17141C` | Trên `#221E29` |
|---|---|---|---|---|---|
| `asphalt` (bg) | `#0B0A0E` | nền đen hơi ấm | — | — | — |
| `surface` | `#17141C` | thẻ/vùng | — | — | — |
| `surface-2` | `#221E29` | nổi, input | — | — | — |
| `bone` (ink) | `#F2EDE4` | chữ chính, trắng xương | **16.93** | 15.62 | 14.01 |
| `muted` | `#A59DAE` | chữ phụ | **7.55** | 6.97 | 6.25 |
| `taillight` (brand) | `#FF2E4D` | đỏ đèn hậu: combo, thương hiệu, đường chéo | 5.40 | 4.99 | 4.47 ⚠ (chỉ cho chữ lớn) |
| `taillight-deep` | `#C8102E` | nền nút đỏ khi cần chữ trắng | (chữ trắng trên nền này: 5.88) | | |
| `acid` (correct) | `#B8FF2C` | đúng / perfect | **16.33** | 15.07 | 13.52 |
| `sodium` (wrong/miss) | `#FFB020` | sai: "MISS" không trừng phạt, màu đèn đường natri | **10.79** | 9.96 | 8.93 |
| `nightviolet` | `#9B6BFF` | màu phụ "đêm", chỉ dùng làm điểm | 5.58 | 5.15 | 4.62 |
| `chrome` | `#C9CCD3` | viền kim loại, icon | 12.28 | 11.33 | 10.16 |
| `read-bg` / `read-ink` | `#15131A` / `#E6E0D6` | **vùng đọc dài** | — | (14.03) | — |

Kiểm thêm: chữ đen trên đỏ `#FF2E4D` = 5.40 ✓. Chữ trắng xương trên đỏ = **3.13 ✗**. Đen trên chanh = 16.33. Đen trên hổ phách = 10.79. Đen trên trắng xương = 16.93 (dùng cho "tem giấy" kiểu ransom note).

**Quy tắc màu [SL, dựa trên Persona 5 – [Siliconera CEDEC 2017](https://www.siliconera.com/?p=668266)]:**
- Tỉ lệ 70% đen / 20% trắng xương / ≤ 10% đỏ. Đỏ là thứ hiếm, nên khi xuất hiện là có sự kiện.
- **Không dùng màu để mang nghĩa một mình.** Đúng = chanh + ✓ + âm thanh lên. Sai = hổ phách + đường gạch chéo + âm thanh xuống.
- Lý do sai = hổ phách chứ không phải đỏ: Beatstar cố tình không báo kết quả lệch theo kiểu tiêu cực, vẫn gọi là "Great" ([Naavik](https://naavik.co/deep-dives/beatstar-west-finds-rhythm/)) [XM]. Đỏ để dành cho cảm giác "hưng phấn".

### A5. Typography
- **Display:** chữ đậm, **nén**, IN HOA, tracking âm nhẹ, nghiêng −6° đến −12° như "vào cua". Số combo và rank dùng numerals khổng lồ.
- **Ransom-note / cắt dán:** Persona 5 lấy cảm hứng từ bìa album Sex Pistols kiểu chữ cắt dán ([The Star](https://www.thestar.com.my/tech/tech-news/2024/10/20/exuberant-video-game-menus-designed-with-da-vinci-in-mind)) [XM]. Hashino nói ban đầu "không đọc nổi" nên phải chỉnh nhiều cho dễ đọc ([PC Gamer](https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design)) [XM]. → **Chỉ dùng cắt dán cho 1–3 từ tiêu đề hoặc tem, không bao giờ cho nội dung học.**
- **Gothic/blackletter:** hợp chất "Memphis/dark", nhưng chỉ dùng cho từ đơn trang trí (rank "S", tên chặng). Grenze Gotisch có tiếng Việt.
- **Chữ Nhật:** chỉ là hoa văn (ドリフト, 全開, 次へ, 完璧, 連続), mờ 8–20%, xoay dọc. **Không bao giờ mang nghĩa nội dung.**

### A6. Hình ảnh / texture
| Motif | Làm bằng gì cho nhẹ [SL] |
|---|---|
| Đường chéo/slash (P5) | `clip-path: polygon()` trên 1–2 lớp màu phẳng |
| Halftone | PNG tile 64–128px (sinh sẵn), `background-repeat`, `opacity` .06–.12. Hoặc `radial-gradient` lặp trên vùng nhỏ |
| Grain | 1 PNG 256px noise tĩnh, đổi `background-position` theo bước (steps) 8–12 fps. **Không dùng `feTurbulence` live** |
| VHS scanline | `repeating-linear-gradient` 2–3px, opacity .04, đặt trên lớp tĩnh |
| Speedlines | Canvas sẵn có (particle engine) vẽ 12–24 đường, chỉ khi combo ≥ 5 |
| Vệt lốp / tire marks | SVG path tĩnh + `stroke-dashoffset` anim 1 lần |
| Đèn hậu | 2 dải đỏ bo tròn, glow bằng `box-shadow` nhỏ, **không dùng blur filter** |
| Xe drift | Silhouette SVG 1 màu (tự vẽ), chỉ ở màn level-up/rank |

---

## B. Game tham khảo + kỹ thuật làm được bằng CSS/canvas

| Game | Điều đáng học | 2–3 kỹ thuật web cụ thể |
|---|---|---|
| **Persona 5 / P5R** | Một màu chủ đạo (đỏ), bỏ màu phụ. "Central lines" kéo mắt. Đổi góc menu và tương phản để tạo ngữ cảnh. Menu là pose 3D render thành 2D ([Siliconera](https://www.siliconera.com/?p=668266)). Chữ cắt dán kiểu ransom note ([The Star](https://www.thestar.com.my/tech/tech-news/2024/10/20/exuberant-video-game-menus-designed-with-da-vinci-in-mind)). All-Out Attack: nhân vật rơi xuống trường phẳng đỏ-đen, kẻ địch bị silhouette, màn hình "nứt", victory screen kiểu truyện tranh có tagline riêng ([New Frame Plus transcript](https://amara.org/videos/wIZbgZ3Jyy5D/en/3103539), [Gfinity](https://www.gfinityesports.com/article/rebellion-by-design-the-genius-of-persona-5-royals-visual-storytelling)) | (1) **Slash transition:** 2 lớp `clip-path: polygon()` đỏ rồi đen quét chéo 280–360 ms, `transform: skewX(-12deg)`. (2) **Menu nghiêng:** mỗi item `rotate(-4..-8deg)`, item active nền trắng chữ đen, viền "răng cưa" bằng clip-path. (3) **Tem cắt dán:** mỗi chữ cái một `<span>` có nền/xoay/cỡ khác nhau, sinh bằng seed cố định để không nhảy layout |
| **Hi-Fi Rush** | Hệ thống chỉnh thời điểm mỗi đòn để khớp phách. Input sớm hay muộn đều được **nội suy để rơi đúng phách** ([Unreal Engine interview](https://www.unrealengine.com/en-US/developer-interviews/hi-fi-rush-was-inspired-by-shaun-of-the-dead-and-futurama), [Gameranx](https://gameranx.com/updates/id/436553/article/hi-fi-rush-is-a-huge-technical-achievement-heres-how-tango-gameworks-pulled-it-off/)). Đánh lệch vẫn ra đòn, chỉ yếu hơn: "carrot hơn stick" ([Vice](https://vice.com/en/article/88qyw5/how-a-designer-known-for-horror-made-the-musical-gaming-triumph-hi-fi-rush), [GamesRadar](https://gamesradar.com/how-hi-fi-rush-came-together-to-deliver-kinectic-action-comedy-inspired-by-edgar-wright-and-shaun-of-the-dead)). GDC 2024 "positive gameplay loop" ([GDC Vault](https://gdcvault.com/play/1034256/Developing-Hi-Fi-RUSH-Backwards)) | (1) **Animation co giãn:** khi user bấm, animation bắt đầu ngay nhưng `duration` được kéo sao cho đỉnh (keyframe 60%) rơi vào phách kế tiếp. (2) **Môi trường lắc theo phách:** 2–4 decor (đèn, tem) dùng WAAPI `iterations: Infinity`, `duration = 60000/bpm`, căn `startTime` theo beat 0. (3) **Không bao giờ khoá input** |
| **Devil May Cry 5** (style meter) | Thang D→C→B→A→S→SS→SSS, mỗi chữ đầy dần như một thanh, tên chữ hài hước (Dismal… Smokin' Sexy Style). Lên hạng nhờ combo đa dạng, tụt khi trúng đòn ([Shacknews](https://shacknews.com/article/110322/stylish-points-and-style-ranks-in-devil-may-cry-5), [HyperX](https://blog.hyperx.com/article/7224/all-style-ranks-in-devil-may-cry-5)) | (1) **Chữ rank có fill dọc:** `background: linear-gradient` + `background-clip:text`, hoặc `clip-path: inset(var(--fill) 0 0 0)` trên lớp màu. (2) **Tên chữ VN dí dỏm** (D "Đang Nổ Máy", C "Chạy Êm", B "Bốc", A "Áp Sát", S "Siêu", SS "Siêu Sạch", SSS "Sấm Sét"). (3) **Rank tụt không có animation phạt**, chỉ fade |
| **Need for Speed Unbound** | "Tags": graffiti sống quanh xe, kích hoạt khi boost. Sinh ra để **báo đổi trạng thái** (ví dụ đạt tốc tối đa). Thế giới thật làm nền, hiệu ứng làm điểm nhấn. **Tắt được hiệu ứng** ([Jalopnik](https://jalopnik.com/heres-how-need-for-speed-unbounds-radical-art-style-cam-1849832310), [PC Gamer](https://pcgamer.com/need-for-speed-unbounds-wild-visual-effects-are-actually-the-best-part), [PC Gamer – tắt được](https://pcgamer.com/if-the-new-need-for-speed-games-visual-effects-are-too-anime-for-you-ea-says-you-can-turn-them-off)) | (1) **Nét graffiti SVG** tự vẽ (cánh, tia, vòng) bật ra quanh nút hoặc combo khi đạt x5/x10: `stroke-dasharray` + scale 0.8→1.1. (2) **Hiệu ứng chỉ phản ứng hành động user**, không chạy nền vô cớ. (3) **Toggle "Hiệu ứng: Đầy / Gọn / Tắt"** |
| **Jet Set Radio** | Graffiti là trái tim game. Cel-shading đầu tiên. Logotype graffiti + chữ stencil phụ vẫn rõ ràng ([Kotaku](https://kotaku.com/jet-set-radio-sure-loved-its-graffiti-5891788), [BFI](https://www.bfi.org.uk/jet-set-radio-grinding-cutting-edge-cool-25-years), [People's GD Archive](https://assets.peoplesgdarchive.org/item/22729/jet-set-radio-future-andnbsp-north-american-xbox-cover-art)) | (1) **Chữ stencil phụ** (Black Ops One có VN) cho nhãn nhỏ. (2) **Viền đen dày 2–3px + bóng cứng lệch** (`box-shadow: 4px 4px 0 #000`) kiểu cel-shade. (3) **Sticker/tag** thu thập được khi đạt mốc |
| **Bomb Rush Cyberfunk** | Kế thừa JSR. Cel-shaded, màu bật. Người phỏng vấn khen UI "nail it" ([TouchArcade](https://toucharcade.com/2023/12/14/bomb-rush-cyberfunk-interview-game-director-dion-koster-career-soundtrack-vinyl-physical-release-switch-iam8bit-skybound/), [PC Gamer](https://pcgamer.com/bomb-rush-cyberfunk-is-an-indie-ode-to-jet-set-radio-with-the-original-composer)) | (1) **Popup điểm "trick"** bật chéo, chữ outline dày. (2) **Bảng màu phẳng 2–3 tông**, không gradient mềm. (3) **Nhãn trick xếp chồng** khi combo |
| **Neon White** | (Không tìm được phân tích UI đáng tin. Chỉ dựa trên quan sát chung) [SL]: thẻ bài nghiêng, chữ trắng trên đen, timer lớn, kết quả hiện huy chương ngay | (1) **Kết quả theo huy chương mốc** (thời gian/accuracy). (2) **Số đếm thời gian monospaced** (JetBrains Mono có VN). (3) **Thẻ nghiêng nhẹ + flip** khi chọn |
| **Ultrakill** | (Không fetch nguồn riêng) [SL]: style meter kiểu DMC + log hành động cuộn | Feed sự kiện nhỏ ở góc ("+ĐÚNG LIỀN", "+NHANH") mờ dần 1.2 s |
| **Sayonara Wild Hearts** | Level được làm khớp với nhạc, gameplay được canh vào các mốc nhạc ([Simogo – Daniel Olsén](https://simogo.com/work/sayonara-wild-hearts/daniel-about-sayonara-wild-hearts/)). Mỗi level "thực ra là một animation" với mặt đường và rất nhiều giá trị gắn vào ([Apple – Behind the Design](https://developer.apple.com/news/?id=33kvkagk)). Điều khiển tối giản ([Game Developer](https://www.gamedeveloper.com/design/paring-down-the-elegant-control-scheme-of-i-sayonara-wild-hearts-i-)) | (1) **Màu nền đổi theo section bài** (intro→build→drop) từ beat-grid tĩnh. (2) **Mọi hoạt cảnh lớn đều đặt trên timeline nhạc.** (3) **Ít điều khiển, nhiều phản hồi** |
| **Crypt of the NecroDancer** | Cố ý chỉ đòi "gần như không cần chính xác nhịp" để công bằng ([Game Developer deep dive](https://gamedeveloper.com/audio/game-design-deep-dive-finding-the-beat-in-i-crypt-of-the-necrodancer-i-)). Thanh beat indicator chỉ cho biết khi phách đã qua, nên nửa cửa sổ bị mất ([itch.io dev comment](https://itch.io/post/12037793)) | (1) **Beat indicator chỉ để trang trí**, không phải để canh bấm. (2) **Tim đập ở đáy màn hình** (1 phần tử, WAAPI). (3) **Rộng lượng tối đa** |
| **Tetris Effect** | Synesthesia. Âm thanh gắn với từng hành động và được "layer" lên nhạc nền, nên nhạc vẫn nghe ra nhạc ([wccftech](https://wccftech.com/interview-tetsuya-mizuguchi-synesthesia-tetris-effect-rez-lumines/), [Edge/PressReader](https://www.pressreader.com/australia/edge/20181206/282132112516020), [PC Gamer](https://www.pcgamer.com/japan-week-mizuguchi-on-the-magic-of-tetris-effect)) | (1) **SFX đúng/combo chơi nốt thuộc âm giai của bài** (metadata `key`), lên dần theo combo. (2) **SFX accent đặt lên lưới 1/16** của nhạc. (3) **Particle phát ra theo nhịp**, không theo frame |
| **"Juice it or lose it"** (GDC 2012) | Lần lượt thêm flash, shake, particle, âm thanh vào Breakout ([GDC Vault](https://gdcvault.com/play/1016789/Juice-It-or-Lose)). Phê bình: juice quá đà làm mất nhập tâm ([AIIDE paper](https://ojs.aaai.org/index.php/AIIDE/article/download/18889/18654/22655)) | Dùng làm checklist "juice" cho từng sự kiện, và **có trần** |

---

## B2. Game nhịp điệu mobile: Amanote & đồng loại ("feel theo nhạc mạnh")

### B2.1 Bối cảnh
- **Amanotes** (VN) là nhà phát hành game nhạc với hơn 1 tỷ lượt tải. Magic Tiles 3 có lối chơi chạm ô theo nhạc, game tăng tốc khi người chơi tiến bộ. Tiles Hop có bóng nảy trên ô theo phách, chạm-giữ-kéo, "feel the music" ([App Store – Magic Tiles 3](https://apps.apple.com/gb/app/magic-tiles-3-piano-game/id1443446174), [App Store – Tiles Hop](https://apps.apple.com/us/app/id1344702806)) [XM]. Amanotes chọn nhạc theo **cảm xúc mà game cần gợi lên** ([Songtradr SyncTalk](https://blog.songtradr.com/?p=86390)). Blog Medium của Amanotes mô tả lõi Tiles Hop là bóng nhảy trên ô "khớp phách, nhảy theo nhạc" ([Medium – Amanotes](https://medium.com/amanotesglobal/3-things-you-can-learn-from-the-1-music-game-tiles-hop-edm-rush-a-creative-perspective-eeefb6b48b61)). Amanotes đang hướng tới game có chiều sâu hơn ([Android Developers Blog](https://android-developers.googleblog.com/2025/07/weareplay-amanotes.html)).
- Hạn chế: Amanotes **không công bố** tài liệu thiết kế judgement hay feedback. Các chi tiết dưới đây ghi rõ [SL] khi là quan sát chung về thể loại.

### B2.2 Bảng kỹ thuật "feel"
| Kỹ thuật | Cách họ làm | Áp vào IceElse (KHÔNG bắt trả lời theo nhịp) |
|---|---|---|
| **Judgement tiers** | osu!mania: PERFECT 16 ms, GREAT = 64 − 3×OD ms ([osu! wiki](https://osu.ppy.sh/wiki/en/Gameplay/Judgement/osu%21mania)). osu!taiko GREAT ±34.5 ms ở OD5 ([osu! wiki taiko](https://osu.ppy.sh/wiki/en/Gameplay/Judgement/osu%21taiko)). Arcaea Pure ~25 ms, Early/Late Pure 50 ms (cộng đồng, chưa chính thức) ([Scrapbox Timing Window](https://scrapbox.io/0b5vr/Timing_Window)). Beatstar: Perfect+ / Perfect / Great / Too early-late ([Naavik](https://naavik.co/deep-dives/beatstar-west-finds-rhythm/)) | **Đổi trục judgement từ thời gian sang chất lượng câu trả lời:** PERFECT = đúng lần đầu, không gợi ý. GREAT = đúng sau 1 gợi ý hoặc sửa. GOOD = đúng lần 2. MISS = sai (hổ phách). Có thể có thêm "FAST" (nhãn phụ khi trả lời nhanh), **chỉ là cosmetic, không cộng điểm** để tránh khuyến khích đoán bừa |
| **Hit feedback** | Nhãn judgement bật lên tại điểm chạm, particle, vạch sáng [SL – quan sát chung]. Beatstar nhấn mạnh xúc giác "mỗi phách dội qua ngón tay" ([App Store – Beatstar](https://apps.apple.com/us/app/id1521483641?l=en-us)) | Tem "PERFECT" slam tại nút vừa bấm: scale 1.4→1, rotate −6°, bóng cứng đỏ, 220 ms. Burst halftone ≤ 24 hạt. **iOS Safari không có `navigator.vibrate`**, nên thay xúc giác bằng âm trầm ngắn [SL] |
| **Combo counter** | Số combo lớn giữa hoặc góc, nảy mỗi hit. Beatstar reset streak khi lệch ([Naavik](https://naavik.co/deep-dives/beatstar-west-finds-rhythm/)) | Combo = chuỗi đúng liên tiếp. Đứt chuỗi = "tape-stop" nhẹ (số co lại, desaturate 300 ms), **không màn phạt** |
| **Nền pulse theo kick** | osu! **kiai time**: đoạn mạnh nhất (thường là điệp khúc) có star fountain, hit object nhấp nháy theo BPM. Hướng dẫn ranking **cảnh báo màu sáng (~220 luminosity) trong kiai tạo pulse khó chịu cho mắt** ([osu! wiki – Kiai](https://osu.ppy.sh/wiki/Kiai)). Geometry Dash dùng Pulse trigger có duration khớp tempo ([Ludo guide](https://www.ludo.guide/guide/geometry-dash/the-ultimate-rhythm-platformer-guide/advanced-level-editor-techniques/syncing-to-music-manual-automatic)) | Beat-grid có `sections[].energy`. Ở `drop` = "kiai": vignette đỏ thở theo nửa nốt (opacity 0→.18), speedlines bật. Ở `break` = tắt. **Biên độ sáng < 10%** |
| **Camera shake theo drop** | Thường dùng ở drop và boss [SL]. Juice talk ([GDC](https://gdcvault.com/play/1016789/Juice-It-or-Lose)) | Chỉ 1 lần duy nhất ở combo x10 hoặc level-up: `translate` ±4px, 200 ms, ease-out. **Tắt khi reduced-motion** |
| **Màu theo đoạn nhạc** | Muse Dash đổi cảnh/nền theo bài và thể loại ([Moegirl](https://zh.moegirl.org.cn/en/Muse_Dash)). Tiles Hop đổi chủ đề màu theo đoạn [SL]. Cytus II có đường judgement đổi tốc theo nhịp ([TVTropes](https://TVTropes.org/pmwiki/pmwiki.php/Main/RhythmGame)) | 3 "mood" theo section: `intro` tím đêm, `build` hổ phách tăng dần, `drop` đỏ đèn hậu. Chuyển bằng `transition: background-color 1 bar` |
| **Màn kết quả** | Beatstar: điểm + sao (tiến trình) + huy chương (Diamond cần < 25 nốt không Perfect+), chia sẻ "brag" ([Naavik](https://naavik.co/deep-dives/beatstar-west-finds-rhythm/)). Magic Tiles 3: sao + vương miện theo vòng tăng tốc [SL – quan sát chung] | **Rank D→SSS + accuracy % + combo dài nhất + 3 "sao mục tiêu"** (hoàn thành / ≥ 80% / không gợi ý). Số đếm lên **mỗi chỉ số rơi đúng 1 phách**, rank slam đúng phách mạnh đầu ô nhịp |
| **SFX khớp key nhạc** | Tetris Effect layer SFX lên nhạc để vẫn nghe ra nhạc ([Edge](https://www.pressreader.com/australia/edge/20181206/282132112516020)). Hit sound ảnh hưởng cảm giác sync ([eve-ning blog](https://eve-ning.github.io/2024/10/04/hitsounds.html)) | Metadata `key` cho mỗi bài. Nốt đúng = bậc 1→3→5→8 của ngũ cung, leo theo combo. Cowbell 808 tổng hợp pitch theo key |
| **Calibrate latency** | Rhythm Quest: tap theo nhịp để đo, rồi kéo offset ([Rhythm Quest devlog 10](https://ddrkirby.com/rhythm-quest/devlog/10.html)). Tách offset âm thanh và hình ([Sonolus wiki](https://wiki.sonolus.com/getting-started/advanced/offsets)). Deemo có màn calibrate riêng ([Deemo wiki](https://wiki.biligame.com/deemo/%E6%A0%A1%E5%87%86)). Purist Beatstar dùng loa ngoài để trễ ít nhất ([Naavik](https://naavik.co/deep-dives/beatstar-west-finds-rhythm/)). Godot mobile ghi nhận trễ 165 ms ([Godot forum](https://forum.godotengine.org/t/rhythm-game-has-a-165-ms-delay-running-on-mobile/133858)) | Settings › "Nhịp hình ảnh": Tự động (dùng `outputLatency` nếu có) / Lệch thủ công −300…+100 ms / Tắt. Kèm tap-test 8 phách (tuỳ chọn) |
| **Tốc độ tăng dần** | Magic Tiles 3 tăng tốc khi người chơi giỏi lên ([Gizmodo download page](https://gizmodo.com/download/magic-tiles-3)) | **Không tăng tốc câu hỏi.** Chỉ tăng "độ phê" hình/âm theo combo |

### B2.3 Rút ra cho app học
1. **"Perfect hit" = chất lượng câu trả lời, không phải thời điểm.** Người học có thời gian nghĩ thoải mái.
2. **Nhịp chỉ làm đẹp feedback** (quantize accent ≤ 1/8 phách). Không chấm điểm theo phách.
3. **Combo, rank và màn kết quả** lấy nguyên ngữ pháp rhythm game (đếm số theo phách, slam rank, sao mục tiêu).
4. **Âm thanh = nhạc cụ:** SFX hoà vào bài (cùng key, cùng lưới), đúng tinh thần Tetris Effect và Beatstar ("thiết bị thành nhạc cụ").
5. **Không có màn "FAIL".** Rank thấp nhất vẫn tích cực, giống Beatstar gọi kết quả lệch là "Great".

---

## C. Website kinetic/brutalist: kỹ thuật + nặng/nhẹ trên mobile

| # | Site | Kỹ thuật nổi bật | Nặng/nhẹ mobile | Học gì |
|---|---|---|---|---|
| 1 | **Igloo Inc** – igloo.inc. Awwwards **Site of the Year 2024** + Developer SOTY ([Awwwards Annual 2024](https://awwwards.com/annual-awards-2024)) | WebGL 3D, cuộn điều khiển scene, chữ HUD sci-fi | **Rất nặng** (WebGL, shader) | Chỉ học chữ HUD nhỏ + số monospaced. Không học kỹ thuật |
| 2 | **basement.studio**. Awwwards SOTD 2025 + Developer Award ([Awwwards](https://www.awwwards.com/sites/basement-studio-3)). Font Basement Grotesque lấy cảm hứng brutalist ([blog](https://basement.studio/blog/building-a-unique-website-for-basement-grotesque)) | Chữ grotesque đen khổng lồ, đen-trắng, marquee, hover mạnh | Trung bình (một phần WebGL) | **Chữ khổng lồ + đen trắng tuyệt đối** |
| 3 | **Cuberto** – cuberto.com. Nguồn cảm hứng của Codrops **Magnetic Buttons** ([Codrops](https://tympanus.net/codrops/2020/08/05/magnetic-buttons), [GitHub MIT](https://gitee.com/mirrors_codrops/MagneticButtons)) | Nút "nam châm" hút theo con trỏ, fill tròn, cursor tuỳ biến | Nhẹ, nhưng **vô nghĩa trên cảm ứng** | Trên iPhone thay bằng "press-squash" + bóng cứng sụp. Magnetic chỉ bật ở desktop `(hover:hover)` |
| 4 | **The Face** – scrolling marquee ([Awwwards inspiration](https://www.awwwards.com/inspiration/scrolling-marquee-text-the-face)) | Marquee chữ khổng lồ chạy theo cuộn | Nhẹ nếu dùng `transform: translateX` + chữ thật | **Marquee "VÀO SỐ — FULL GA —"** ở màn level-up/rank, outline text `-webkit-text-stroke` |
| 5 | **Adult Swim** – brutalist menu ([Awwwards inspiration](https://www.awwwards.com/inspiration/brutalist-menu-adult-swim)) | Menu brutalist, chữ to, khối thô | Nhẹ | Menu skin Phonk: danh sách chữ to nghiêng, không card |
| 6 | **chkchkchk.net** – music page ([Awwwards inspiration](https://www.awwwards.com/inspiration/chkchkchk-music-page)) | Brutalism + cursor + scroll animation cho trang nhạc | Nhẹ–trung bình | Trang danh sách bài nhạc (Atmosphere Drawer) kiểu "tracklist băng cassette" |
| 7 | **Tim Grover** – brutalist typographic ([Awwwards](https://www.awwwards.com/inspiration/tim-grovers-brutalist-typographic-site)) | One-page, chữ là layout | Nhẹ | Chữ làm bố cục, không cần ảnh |
| 8 | **Uncanny Valley Studio** – typography animation ([Awwwards](https://www.awwwards.com/inspiration/uncanny-valley-studio-typography-animation)) | Brutalism + maximalism + chữ chuyển động theo cuộn | Trung bình | Split text từng chữ (≤ 12 ký tự) cho tiêu đề rank |
| 9 | **Jo Iijima portfolio** – joiijima.com. Readymag Websites of the Year 2025 ("bombastic colour assaults… lack of respect for the grid") ([Readymag](https://blog.readymag.com/websites-of-the-year-2025/)) | Neon, chữ biến hình, logo động, phá lưới | Trung bình | **Phá lưới có kiểm soát:** card lệch nhẹ, chồng lên nhau |
| 10 | **Studio Push** – chữ 3D đậm ở nền ([Wix blog](https://www.wix.com/blog/brutalist-websites)) | Chữ 3D khổng lồ làm nền | Trung bình | Số combo lớn mờ 6% làm watermark nền |
| 11 | **Bruno Simon** – bruno-simon.com [SL, không fetch] | Portfolio lái xe 3D (three.js) | **Rất nặng** | Tinh thần "lái xe = điều hướng". Không học kỹ thuật |
| 12 | **Codrops CSS Glitch Effect** ([Codrops](https://tympanus.net/codrops/2017/12/21/css-glitch-effect/)) + RGB split ([alvarotrigo](https://alvarotrigo.com/fullPage/css-glitch-effect/)) | Chồng lớp ảnh, `clip-path` ngẫu nhiên, lệch lát. RGB split bằng feColorMatrix + `mix-blend-mode: screen` | Bản Codrops nhẹ vừa. **Bản feColorMatrix + blend nặng trên iOS** | Glitch chữ bằng 2 `text-shadow` lệch màu (đỏ/xanh) ±2px trong 120 ms. **Không dùng filter/blend** |
| 13 | Roundup tham khảo: [Webflow – 11 brutalist](https://webflow.com/blog/10-brutalist-websites), [Really Good Designs – neo-brutalist](https://reallygooddesigns.com/neo-brutalist-website-examples/), [Digital Silk – kinetic typography](https://www.digitalsilk.com/web-design/web-trends/kinetic-typography/) (cảnh báo kinetic type gây lag và layout shift) | — | — | — |

**Bảng "chi phí" kỹ thuật trên iPhone [SL + XM ở các dòng có nguồn]:**
| Kỹ thuật | Chi phí | Ghi chú |
|---|---|---|
| `transform`/`opacity` anim (CSS/WAAPI) | **Rẻ** (compositor) | Bị khoá 30 fps ở Low Power Mode, 60 fps trên máy 120 Hz ([WebKit 281429](https://www2.webkit.org/show_bug.cgi?id=281429)) |
| `clip-path: polygon()` anim | Rẻ–vừa | Chỉ dùng cho transition ngắn, ≤ 2 lớp |
| Marquee `translateX` chữ thật | Rẻ | `will-change: transform` chỉ khi đang chạy |
| `text-shadow` lệch màu (RGB split) | Rẻ trên chữ ngắn | Không dùng cho đoạn văn |
| `-webkit-text-stroke` outline | Rẻ | Kiểm dấu tiếng Việt khi stroke dày (dấu dễ dính) [SL] |
| Split text (span mỗi chữ) | Vừa | ≤ 20 span. Giữ chữ gốc cho screen reader (`aria-label`) |
| Canvas particle (sẵn có) | Vừa | ≤ 24 hạt/burst, tự dừng khi rảnh |
| `mix-blend-mode` vùng lớn | **Đắt** | Firefox mobile ghi nhận jank do blend ([Bugzilla 1659338](https://bugzilla.mozilla.org/show_bug.cgi?id=1659338)). Blend + layer GPU lỗi trên WebKit ([WebKit 149553](https://bugs.webkit.org/show_bug.cgi?id=149553)) |
| `backdrop-filter` | **Đắt** | Phá picture caching, vẽ lại cả trang mỗi lần cuộn ([Bugzilla 1732817](https://bugzilla.mozilla.org/show_bug.cgi?id=1732817)). iOS bị nặng hơn do lũ sự kiện didScroll ([WebKit 196303](https://bugs.webkit.org/show_bug.cgi?id=196303)) |
| SVG filter live (feTurbulence, feDisplacement) | **Rất đắt** | Thay bằng PNG tĩnh |
| `filter: blur()` lớn | Đắt | Glow bằng `box-shadow` nhỏ hoặc PNG |

---

## D. Beat-sync: kiến trúc đề xuất + bẫy

### D1. Ràng buộc thực tế của codebase [XM, đọc `src/core/audio/bgmEngine.ts`]
- Đường iOS: BGM là **`<audio>` thuần**, **cấm `createMediaElementSource`** (né WebKit 291892), **cấm `decodeAudioData` cho BGM**, stream + prefetch.
- Đường PC: `<audio>` → `createMediaElementSource` → gain trên AudioContext dùng chung.
- SFX và ambientSynth chạy trên **AudioContext dùng chung** (`sfxEngine.getSharedAudioContext()`), đã có `ensureRunning` cho `'interrupted'`.
→ **Hệ quả:** trên iOS không có AnalyserNode cho BGM. Đồng hồ BGM (`audio.currentTime`) và đồng hồ SFX (`ctx.currentTime`) là **hai đồng hồ khác nhau**. Đây đúng là bài toán "A Tale of Two Clocks" ([web.dev](https://web.dev/articles/audio-scheduling)).

### D2. Kiến trúc
```
┌──────────── offline (script, 1 lần) ─────────────┐
│ phonk-N.m4a → đo BPM, offset phách 1, key,       │
│ sections [{fromBeat, energy:intro|build|drop|break}]│
│ → bgm-beatgrid.json (vài trăm byte/bài)           │
└───────────────────────────────────────────────────┘
            │
            ▼
BeatClock (singleton, chỉ "sống" khi skin=phonk)
  nguồn:  activeDeck.audio.currentTime  (giây trong bài)
  mượt:   tAudio = lastAudioT + (perfNow − lastPerf)/1000
          nếu |audio.currentTime − tAudio| > 30 ms → snap; ngược lại slew 10%   [SL]
  trễ ra: tHeard = tAudio − latency
          latency = userOffset ?? (ctx.outputLatency || 0)                         [XM: Safari 18.4+]
  phase:  beat = (tHeard − offset) * bpm/60 ; phase = beat mod 1 ; bar = floor(beat/4)
  API:    now() · nextGrid(division) · section() · onBar(cb)
            │
   ┌────────┼───────────────────────────────┐
   ▼        ▼                               ▼
PulseLayer  FeedbackQuantizer               SfxScheduler
(WAAPI)     (accent ≤ 1/8 phách)            (map grid → ctx.currentTime)
```

**PulseLayer (nhẹ nhất có thể):**
- Tạo **1 animation WAAPI** cho mỗi phần tử pulse (≤ 4 phần tử: vignette, combo, tim đập, decor), `duration = 2 × 60000/bpm` (nửa nốt), `iterations: Infinity`, keyframes **chỉ transform/opacity**.
- Căn pha **mỗi ô nhịp** bằng `anim.currentTime = phaseMs`. Còn lại không có JS chạy mỗi frame.
- Nếu cần biến CSS: `@property --beat { syntax:'<number>'; inherits:false; initial-value:0 }`, **chỉ đặt trên phần tử cần dùng**. Benchmark web.dev cho thấy thuộc tính đăng ký với `inherits:false` nhanh hơn hẳn, vì không phải tính lại style cho cây con ([web.dev @property perf](https://web.dev/blog/at-property-performance), [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Properties_and_Values_API/Registering_properties)) [XM].
- **Điều kiện bật**: `skin==='phonk' && bgm.playing && document.visibilityState==='visible' && !reducedMotion && !readingMode && setting!=='off'`. Nếu sai → `anim.pause()` và huỷ rAF.

**FeedbackQuantizer:**
```
onAnswer(result):
  lớp 1 (ngay, < 16 ms): trạng thái nút, màu, ✓/✗, aria-live
  dt = clock.nextGrid(8) − clock.now()          // tới phách 1/8 kế
  if (clock.active && dt ≤ beatLen/8)  schedule accent at +dt
  else                                  accent now
  // "Hi-Fi Rush mode": animation lớn bắt đầu ngay, duration co giãn
  // để keyframe đỉnh (60%) rơi vào phách kế tiếp nếu phách đó ≤ 1/2 phách; nếu không thì giữ nguyên.
```
Số liệu: 140 BPM → phách 428.6 ms, 1/8 = 53.6 ms. 160 BPM → 375 ms, 1/8 = 46.9 ms. Độ trễ thêm tối đa khoảng 50 ms chỉ áp cho **accent**, lớp 1 luôn tức thì [SL].

**SfxScheduler:** `ctxWhen = ctx.currentTime + (gridTimeHeard − clock.now())`, rồi `osc.start(ctxWhen)`. Lookahead 25–100 ms theo mẫu "Tale of Two Clocks" ([web.dev](https://web.dev/articles/audio-scheduling), [IRCAM tutorial](https://ircam-ismm.github.io/webaudio-tutorials/scheduling/timing-and-scheduling.html)) [XM].

**AnalyserNode: có nên dùng?**
- Chi phí tỉ lệ với `fftSize`. `frequencyBinCount = fftSize/2`. Kích thước lớn hơn thì chi tiết hơn nhưng tốn hơn ([MDN fftSize](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode/fftSize), [MDN getByteFrequencyData](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode/getByteFrequencyData)). Không có benchmark mobile đáng tin.
- **Kết luận: không dùng.** iOS không có tín hiệu để phân tích (D1). Nếu chỉ dùng ở PC thì hai nền tảng lệch trải nghiệm. Energy theo section trong beat-grid tĩnh đã đủ và tốn 0 CPU.

**Hi-Fi Rush, "input không bị khoá":** input sớm hay muộn đều được nội suy để hành động rơi vào phách ([Unreal Engine](https://www.unrealengine.com/en-US/developer-interviews/hi-fi-rush-was-inspired-by-shaun-of-the-dead-and-futurama)). Đánh lệch vẫn ra đòn, chỉ không được thưởng thêm ([Vice](https://vice.com/en/article/88qyw5/how-a-designer-known-for-horror-made-the-musical-gaming-triumph-hi-fi-rush)). Vấn đề "lệch nhịp" trong app học còn nhẹ hơn: **không thưởng nhịp, không phạt nhịp, nhịp chỉ là trang điểm.**

### D3. Bẫy & cách xử lý
| Bẫy | Chi tiết | Xử lý |
|---|---|---|
| **Bluetooth** | Trễ 150–250 ms ([Rhythm Quest](https://ddrkirby.com/rhythm-quest/devlog/10.html), [Voxbooster stats](https://voxbooster.com/blog/rhythm-game-audio-latency-calibration-statistics-2026/)). Đổi tai nghe hoặc kết nối lại là lệch khác | Offset người dùng + tap-test. Mặc định "Tự động" dùng `outputLatency`. Có nút "Tắt nhịp hình ảnh" |
| **`outputLatency`** | Safari iOS chỉ hỗ trợ từ **18.4** ([caniuse](https://caniuse.com/mdn-api_audiocontext_outputlatency), [web.dev](https://web.dev/articles/audio-output-latency)). Đây là ước lượng của **AudioContext**, không phải của `<audio>` | Chỉ coi là gợi ý. Nếu không có thì offset = 0 |
| **Đồng hồ AudioContext chạy sai với BT** | WebKit 232728: clock chạy 1.09 s mỗi giây thật khi có loa BT ([WebKit 232728](https://bugs.webkit.org/show_bug.cgi?id=232728)) | Neo theo `audio.currentTime` (nguồn BGM thật), không neo theo ctx |
| **`getOutputTimestamp` lỗi đơn vị** | Sau iOS 15.1 trả giá trị nhỏ hơn ~10.000 lần ([Apple Forums](https://developer.apple.com/forums/thread/696356)) | Không dùng |
| **`'interrupted'` / resume hỏng** | iOS kẹt `'interrupted'`, resume thất bại khoảng 50% sau cuộc gọi ([WebKit 273511](https://bugs.webkit.org/show_bug.cgi?id=273511), [WebKit 263627](https://bugs.webkit.org/show_bug.cgi?id=263627)). PWA iOS 26 im lặng dù `state==='running'` ([WebKit 291892](https://bugs.webkit.org/show_bug.cgi?id=291892)) | Codebase đã có `ensureRunning`. BeatClock phải **tự tắt khi `audio.paused` hoặc currentTime đứng yên quá 500 ms** |
| **Nút gạt im lặng** | Web Audio trên iOS thuộc loại "ambient" nên bị nút gạt tắt tiếng, còn `<audio>` thì không ([WebKit 237322](https://auto-bugs.webkit.org/show_bug.cgi?id=237322)). `navigator.audioSession.type='playback'` giúp được (iOS 17+) ([WebKit 261554](https://bugs.webkit.org/show_bug.cgi?id=261554), [MDN AudioSession](https://developer.mozilla.org/docs/Web/API/AudioSession/type)) | Có thể xảy ra cảnh nhạc nền vẫn kêu mà accent SFX im. Thiết kế để **accent hình ảnh tự đứng được** khi không có tiếng |
| **Low Power Mode** | rAF, CSS `linear()` và WAAPI bị khoá **30 fps** ([WebKit 215745](https://bugs.webkit.org/show_bug.cgi?id=215745), [WebKit 281429](https://www2.webkit.org/show_bug.cgi?id=281429), [Motion blog](https://motion.dev/magazine/when-browsers-throttle-requestanimationframe)) | Tránh anim cần 60 fps để đẹp (rung nhỏ, chữ chạy nhanh). Ưu tiên "pose-to-pose" kiểu P5 (nhảy khung có chủ ý) vì ở 30 fps vẫn đẹp |
| **Không có `navigator.vibrate` trên iOS Safari** | [SL – đã biết rộng rãi] | Không phụ thuộc haptic |
| **Tab ẩn** | rAF dừng, nhưng WAAPI vẫn giữ trạng thái | `visibilitychange` → pause anim, căn pha lại khi hiện |
| **Đo BPM sai/half-time** | Phonk hay bị đo nhầm ×2 hoặc ÷2 | Script offline xuất BPM + nghe kiểm bằng metronome. Lưu `feel: 'half'` |

---

## E. Asset / font / nhạc: link + license

### E1. Font (đã kiểm subset qua Fontsource API + Google Fonts CSS API, ngày 28/11/2026) [XM]
**Có `vietnamese`, nên dùng:**
| Font | Vai trò | Weights | License |
|---|---|---|---|
| [Anton](https://fonts.google.com/specimen/Anton) | Display chính, số combo | 400 | OFL-1.1 |
| [Big Shoulders Display](https://fonts.google.com/specimen/Big+Shoulders+Display) | Display variable 100–900 (anim độ đậm theo combo) | 100–900 | OFL |
| [Big Shoulders Stencil Display](https://fonts.google.com/specimen/Big+Shoulders+Stencil+Display) | Nhãn stencil | 100–900 | OFL |
| [Saira Extra Condensed](https://fonts.google.com/specimen/Saira+Extra+Condensed) / [Saira Condensed](https://fonts.google.com/specimen/Saira+Condensed) | HUD, nhãn nhỏ nén | 100–900 | OFL |
| [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) | Nhãn, nút | 100–900 | OFL |
| [Oswald](https://fonts.google.com/specimen/Oswald) | Phụ | 200–700 | OFL |
| [League Gothic](https://fonts.google.com/specimen/League+Gothic) | Tiêu đề siêu nén | 400 | OFL |
| [Bungee](https://fonts.google.com/specimen/Bungee) / [Bungee Inline](https://fonts.google.com/specimen/Bungee+Inline) | Biển hiệu đường phố, rank | 400 | OFL |
| [Black Ops One](https://fonts.google.com/specimen/Black+Ops+One) | Stencil kiểu JSR | 400 | OFL |
| [Grenze Gotisch](https://fonts.google.com/specimen/Grenze+Gotisch) | **Blackletter có tiếng Việt**, điểm nhấn "Memphis/dark" | 100–900 | OFL |
| [Dela Gothic One](https://fonts.google.com/specimen/Dela+Gothic+One) | **Vừa chữ Nhật vừa tiếng Việt**: tem trang trí + tiêu đề | 400 | OFL |
| [Potta One](https://fonts.google.com/specimen/Potta+One) | Chữ Nhật cọ + có VN | 400 | OFL |
| [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) / [Bai Jamjuree](https://fonts.google.com/specimen/Bai+Jamjuree) | HUD công nghệ | 300–700 | OFL |
| [Unbounded](https://fonts.google.com/specimen/Unbounded) / [Tilt Warp](https://fonts.google.com/specimen/Tilt+Warp) / [Tektur](https://fonts.google.com/specimen/Tektur) / [Exo 2](https://fonts.google.com/specimen/Exo+2) | Phương án thay thế | — | OFL |
| [Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro) / [Inter](https://fonts.google.com/specimen/Inter) | **Thân bài / vùng đọc** | 100–900 | OFL |
| [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) / [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) | Số đo, timer | — | OFL |

**KHÔNG có `vietnamese` (cấm dùng cho chữ Việt):** **Bebas Neue**, Teko, Archivo Black, Staatliches, Rubik Mono One, Russo One, Zen Dots, Pirata One, UnifrakturCook, UnifrakturMaguntia, New Rocker, Metal Mania, Orbitron, Audiowide, Rajdhani, Six Caps, Antonio, Pathway Gothic One, Passion One, Bowlby One SC, Squada One, Sofia Sans (Extra) Condensed, Sora.

**Font Nhật chỉ để trang trí** (không có VN, chỉ dùng cho kana/kanji): [Reggae One](https://fonts.google.com/specimen/Reggae+One), [Rampart One](https://fonts.google.com/specimen/Rampart+One), [DotGothic16](https://fonts.google.com/specimen/DotGothic16), [RocknRoll One](https://fonts.google.com/specimen/RocknRoll+One), [Train One](https://fonts.google.com/specimen/Train+One), [Zen Antique](https://fonts.google.com/specimen/Zen+Antique), [Yuji Boku](https://fonts.google.com/specimen/Yuji+Boku), [Shippori Antique B1](https://fonts.google.com/specimen/Shippori+Antique+B1), [Darumadrop One](https://fonts.google.com/specimen/Darumadrop+One). Ưu tiên **Dela Gothic One** (một file cho cả hai việc).
**Mẹo:** font Nhật rất nặng. Tham số `&text=ドリフト全開次へ完璧連続` của Google Fonts CSS API chỉ trả về các glyph đó (vài KB). Tải về và **self-host** để PWA chạy offline [SL: tính năng `text=` có trong tài liệu Google Fonts].

**Đề xuất cặp font:** Anton (số, tiêu đề) + Saira Extra Condensed (HUD) + Be Vietnam Pro (thân bài) + Dela Gothic One (tem Nhật) + Grenze Gotisch (chỉ cho chữ rank). Tối đa 4 file khi khởi động. Grenze tải lười (lazy).

### E2. Nhạc instrumental
| Nguồn | License | Ghi chú |
|---|---|---|
| **Pixabay Music – phonk** ([search](https://pixabay.com/music/search/phonk/)): ví dụ "Phonk Aggressive Drift Night" (alex-morgan, 1:42), "Drift Phonk" (Sub_Clair, 2:15), "Phonk Hard Instrumental" (Sub_Clair, 2:07), "Phonk Reel" (Kulakovka, 2:27) | [Pixabay Content License](https://pixabay.com/service/license): dùng thương mại/phi thương mại, **không bắt buộc ghi công**, được nhúng vào app/game. **Cấm phân phối/bán file nhạc rời** ([FAQ](https://pixabay.com/service/faq/), [Terms](https://pixabay.com/service/terms/)) [XM] | Pixabay cảnh báo nội dung có thể chứa sample của bên thứ ba ([License](https://pixabay.com/service/license)), mà phonk hay dùng sample. Nghe kỹ, tránh bài có vocal Memphis. Lưu lại link trang của từng bài |
| **Free Music Archive** – "Conceited", Beat Mekanik ([FMA](https://freemusicarchive.org/music/beat-mekanik/single/conceited)) | **CC BY 4.0**, 120 BPM, 2:59, Hip Hop/EDM/Phonk [XM] | Phải ghi công trong màn "Giới thiệu/Credits" |
| ccMixter / FMA khác | Thường là CC BY hoặc **BY-NC**. Kiểm từng bài | App private, phi thương mại nên BY-NC vẫn hợp lệ, nhưng phải ghi công |
| Epidemic, Artlist, AudioJungle, PremiumBeat | Thương mại, trả phí ([Epidemic](https://www.epidemicsound.com/music/genres/phonk/)) | Không cần |
| 8 bài hiện có `phonk-1..8.m4a` | **Cần ghi lại nguồn và license** vào `docs/` | Thêm `bpm/offset/key/sections` |

### E3. Drum one-shot / SFX
| Nguồn | License |
|---|---|
| **Tự tổng hợp cowbell 808**: 2 sóng vuông 800 Hz + 540 Hz → bandpass ~800 Hz → envelope exponential decay ([Red Blob Games](https://www.redblobgames.com/x/1618-webaudio/), [Hackaday](https://hackaday.com/2022/05/12/how-the-roland-808-cowbell-worked), [Sound On Sound](https://www.soundonsound.com/techniques/synthesizing-cowbells-claves)). Thêm `WaveShaperNode` để có màu "phonk distorted". Kick/808 tổng hợp từ oscillator ([DEV](https://dev.to/sendotltd/sample-free-drum-synthesis-in-web-audio-building-kick-snare-and-hi-hat-from-oscillators-in-60-2c0k), [io-808](https://github.com/vincentriemer/io-808/blob/master/README.md)) | **0 KB, không cần license.** Hợp với `sfx.ts` hiện tại (đã tổng hợp bằng oscillator) |
| Freesound CC0: **"Phonk Cowbell 1 A"** – CAT-FOX_ALEX, CC0, 3.3 s FLAC ([link](https://freesound.org/people/CAT-FOX_ALEX/sounds/849607/)) [XM]. Cùng bộ lọc CC0: "Phonk cowbell 1-B" ([860423](https://freesound.org/people/CAT-FOX_ALEX/sounds/860423/)), "TR08_CowBell01" ([519303](https://freesound.org/people/Karman_Lyne/sounds/519303/)), "FD808A Cowbell" ([455635](https://freesound.org/people/Uberproduktion/sounds/455635/)), "POiZONE 808 COWBELL" ([274246](https://freesound.org/people/DjDZYRE/sounds/274246/)) | Bộ lọc CC0 đã áp ([search](https://freesound.org/search/?q=808+cowbell&f=license%3A%22Creative+Commons+0%22)). **Vẫn mở từng trang kiểm lại license trước khi dùng** (chỉ 849607 đã mở trang xác nhận) |
| Samplefocus | "Standard Licensing – Royalty Free", **không phải CC0** | Tránh, hoặc đọc kỹ điều khoản |

### E4. Texture
- **Ưu tiên tự sinh** (0 license): grain bằng canvas noise xuất PNG 256px. Halftone bằng `radial-gradient`. Scanline bằng `repeating-linear-gradient`. Speedlines bằng canvas.
- CC0 ngoài: [ambientCG](https://docs.ambientcg.com/license/) (CC0, chủ yếu PBR, ít hợp phong cách). Pixabay ảnh/vector cùng license như nhạc.

---

## F. "Phonk grammar": ngữ pháp cho từng sự kiện

Quy ước: **L1** = phản hồi tức thì (< 16 ms, không quantize). **ACC** = accent (quantize ≤ 1/8 phách nếu beat đang chạy). **RM** = bản thay thế khi `prefers-reduced-motion` hoặc "Hiệu ứng: Gọn". Âm lượng tương đối so với BGM.

| Sự kiện | Hình (L1 → ACC) | Âm | Thời lượng | RM |
|---|---|---|---|---|
| **Chuyển màn** | Slash 2 lớp (đỏ `#FF2E4D` rồi `asphalt`) quét chéo −12°. Tem kana 次へ lóe ở giữa 80 ms (opacity .2). Nội dung mới trượt vào từ phải 24px. Đỉnh che phủ (50%) **rơi vào phách** nếu phách kế ≤ 1/2 phách | Whoosh ngược + kick 808 tổng hợp ở điểm phủ kín (−8 dB) | 320 ms (co giãn 280–420) | Crossfade 150 ms, không âm |
| **Tap (bấm nút/chọn)** | L1: `scale(.96)` + bóng cứng `4px 4px 0` sụp còn `1px 1px 0` (cảm giác "đạp phanh") | Tick 808 tắt tiếng ngắn (hi-pass), −14 dB, **không quantize** | 90 ms | Giữ nguyên (đây là phản hồi thiết yếu) |
| **Đúng (PERFECT/GREAT/GOOD)** | L1: viền nút chanh + ✓. ACC: tem "PERFECT"/"NGON"/"ỔN" slam (scale 1.4→1, rotate −6°, bóng đỏ cứng). Burst halftone 12–24 hạt từ nút. Chữ Nhật 完璧 mờ 10% phía sau tem | Cowbell 808 tổng hợp, pitch = bậc ngũ cung theo combo (key bài), lên lưới 1/16. −6 dB | 240 ms | ✓ + màu + tiếng, bỏ hạt và xoay |
| **Sai (MISS)** | L1: viền hổ phách + gạch chéo + **hiện đáp án đúng bình tĩnh**. ACC: glitch chữ 2 nhịp (text-shadow đỏ/xanh ±2px) 120 ms. **Không rung màn, không đỏ toàn màn** | 808 "bwomp" trượt xuống 1 quãng 4, −10 dB (nhỏ hơn tiếng đúng) | 200 ms | Viền + biểu tượng + tiếng nhẹ |
| **Combo x3** | Bộ đếm combo xuất hiện (Anton, nghiêng −8°, `x3`). Bắt đầu thở theo nửa nốt (scale 1→1.04) | Thêm hi-hat tổng hợp vào accent | — | Số tĩnh |
| **Combo x5** | Vệt lốp SVG vẽ ra sau bộ đếm (dashoffset 400 ms). Speedlines canvas 12 đường ở rìa, opacity .15. Nền chuyển sang mood `build` (hổ phách) | Cowbell đổi sang pattern 2 nốt | 400 ms vào | Bỏ speedlines, giữ đổi màu |
| **Combo x10 "DRIFT MODE"** | Một lần duy nhất: dải đỏ chéo quét ngang màn (P5 All-Out), chữ "DRIFT!" + kana ドリフト. Rung 4px 200 ms. Sau đó vignette đỏ thở theo nửa nốt (opacity ≤ .18) chừng nào combo còn giữ | Riser ngắn 1 ô nhịp → kick + cowbell ở phách 1 | 900 ms (cắt theo ô nhịp) | Dải đỏ fade, không rung, không vignette thở |
| **Combo x20, x30…** | Chỉ tem nhỏ "x20" + đổi độ đậm Big Shoulders (variable). **Không leo thêm cường độ** (có trần) | Cowbell octave cao | 300 ms | Số |
| **Đứt combo** | "Tape-stop": số combo co về 0.8 + desaturate + rơi 8px | Tape-stop pitch-down 150 ms, −14 dB | 300 ms | Fade |
| **Kết thúc phiên (rank)** | 1) Màn đen + slash đỏ. 2) Các chỉ số (accuracy %, combo dài nhất, thời gian, XP) đếm lên, **mỗi chỉ số dừng đúng 1 phách**. 3) Chữ rank D/C/B/A/S/SS/SSS (Grenze Gotisch hoặc Anton outline) slam ở **phách 1 của ô nhịp kế**, burst halftone, split đỏ-đen kiểu comic panel + tagline VN. 4) 3 sao mục tiêu bật lần lượt theo phách. **Tap để bỏ qua** ở mọi bước | Mỗi chỉ số = 1 tick. Rank = kick + cowbell + crash ngắn. S trở lên thêm riser | 2.5–4 s (theo BPM) | Hiện tĩnh toàn bộ, 1 tiếng "ding" |
| **Lên level** | Takeover: marquee outline chữ khổng lồ "LÊN SỐ — LEVEL 7 — LÊN SỐ —" chạy ngang (translateX). Số level slam giữa. Silhouette xe drift lướt qua 1 lần. Tem kana 全開. Chạm để đóng | Riser 1 ô nhịp → drop 808 ở phách 1 | 1.6–2.4 s | Thẻ tĩnh "Level 7" + 1 tiếng |
| **Vào màn đọc dài (hạ nhiệt)** | "Vào hầm": nền mờ dần về `read-bg #15131A` phẳng, **tắt grain/halftone/pulse/speedlines**, chỉ còn 1 chấm "tachometer" nhỏ ở góc thở cực chậm (hoặc tĩnh). Chữ `#E6E0D6`, Be Vietnam Pro 17–18px, line-height 1.6, ≤ 68ch | BGM giảm −12 dB trong 1 ô nhịp. PC: thêm lowpass 600 Hz (hiệu ứng "nghe từ trong xe") trên đường WebAudio. iOS: chỉ giảm âm lượng vì không lọc được `<audio>` | 600 ms | Như trên (đây vốn đã là chế độ tĩnh) |
| **Ra khỏi màn đọc** | Ngược lại: "ra khỏi hầm" với slash nhẹ, beat bật lại ở **phách 1 của ô nhịp kế** | BGM về mức cũ | 1 ô nhịp | Fade |

**Quy tắc chung:**
- **Một sự kiện lớn mỗi lần.** Nếu combo x10 trùng câu cuối thì gộp vào màn rank.
- **Không chồng flash.** Tổng mọi hiệu ứng làm đổi độ sáng ≥ 10% trên vùng lớn: ≤ 1 lần mỗi câu trả lời và ≤ 3 lần/giây toàn cục (có bộ đếm toàn cục).
- **Đáp án và câu hỏi không bao giờ bị che, nghiêng hay glitch.** Hiệu ứng chỉ ở vỏ: nền, nút, tem, bộ đếm.
- Chế độ thi/timed: tắt quantize, tắt takeover, chỉ giữ L1.

---

## G. Bẫy + ngưỡng

| Bẫy | Ngưỡng / quy tắc | Nguồn |
|---|---|---|
| **Nhấp nháy (động kinh)** | ≤ 3 flash/giây. Flash = cặp thay đổi độ sáng tương đối ≥ 10% khi phần tối < 0.80. Red flash = chuyển sang/từ đỏ bão hoà (R/(R+G+B) ≥ 0.8) | [W3C WCAG 2.2 SC 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html), [MDN Seizure](https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Seizure_disorders) |
| Áp vào skin | Đỏ `#FF2E4D` có R/(R+G+B) ≈ 0.67 và `#C8102E` ≈ 0.76, **dưới ngưỡng 0.8 nhưng khá gần** [tự tính]. Không được đẩy đỏ thuần hơn (ví dụ `#FF0000` = 1.0 là saturated red). Dải đỏ toàn màn chỉ 1 lần/sự kiện. Pulse nửa nốt ở 160 BPM = 1.33 Hz, đã an toàn về tần số nhưng vẫn giữ biên độ < 10%. **Cấm pulse mỗi phách ở vùng lớn** (160 BPM = 2.67 Hz, sát 3) | — |
| osu! kinh nghiệm | Tránh màu sáng (~220 luminosity) pulse trong đoạn kiai vì gây khó chịu | [osu! wiki – Kiai](https://osu.ppy.sh/wiki/Kiai) |
| **Say chuyển động** | Parallax, zoom, chuyển động đa hướng là thủ phạm chính. Tôn trọng `prefers-reduced-motion` và có **toggle riêng trong app** (vì người dùng ít khi bật cài đặt hệ thống) | [WebKit – Responsive Design for Motion](https://webkit.org/blog/7551/responsive-design-for-motion/), [web.dev – motion](https://web.dev/learn/accessibility/motion), [Colorado DS](https://dcs.colorado.gov/ids/digital-guidelines/design-tokens/motion-interaction) |
| Áp vào skin | Rung màn ≤ 4px, ≤ 200 ms, ≤ 1 lần/phiên ngoài level-up. Không parallax nền khi cuộn. Không zoom toàn màn. Speedlines chỉ ở rìa (≤ 15% chiều rộng mỗi bên) | [SL] |
| **Đọc dài** | P5 từng "không đọc nổi" lúc đầu ([PC Gamer](https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design)). P5 Tactica chuyển sang font dễ đọc hơn ([Inverse](https://www.inverse.com/gaming/persona-5-tactica-user-interface)) | Vùng đọc: 0 animation, 0 texture, chữ thường (không IN HOA, không nén, không nghiêng), tương phản ≥ 12:1, ≤ 68ch |
| **Mệt tai** | WHO-ITU: người lớn 80 dB(A) tối đa 40 giờ/tuần, 90 dB chỉ 4 giờ/tuần | [WHO Safe listening](https://who.int/news-room/questions-and-answers/item/deafness-and-hearing-loss-safe-listening), [ITU standard](https://www.who.int/publications-detail/safe-listening-devices-and-systems-a-who-itu-standard) |
| Áp vào skin | BGM phonk mặc định **−18 dB so với SFX đúng**. SFX đúng là nổi nhất nhưng ngắn. Sau **30 phút** liên tục: gợi ý "đổi số" (giảm BGM 3 dB hoặc chuyển bài chậm hơn, intro/break nhiều hơn). Tránh dải 2–5 kHz chói ở cowbell (lowpass cowbell ~4 kHz) [SL] | — |
| **Hiệu năng iPhone** | Cấm `backdrop-filter` và `mix-blend-mode` trên vùng lớn hoặc vùng cuộn. Cấm SVG filter live. Không `filter: blur` > 8px ngoài ảnh tĩnh. Chỉ anim transform/opacity/clip-path. ≤ 4 animation vô hạn cùng lúc. Canvas particle ≤ 24 hạt/burst, tự ngủ | [Bugzilla 1732817](https://bugzilla.mozilla.org/show_bug.cgi?id=1732817), [WebKit 196303](https://bugs.webkit.org/show_bug.cgi?id=196303), [Bugzilla 1659338](https://bugzilla.mozilla.org/show_bug.cgi?id=1659338) |
| **Low Power / 120 Hz** | 30 fps ở Low Power. WAAPI/linear() 60 fps trên máy 120 Hz | [WebKit 215745](https://bugs.webkit.org/show_bug.cgi?id=215745), [WebKit 281429](https://www2.webkit.org/show_bug.cgi?id=281429) |
| **Biến CSS mỗi frame trên `:root`** | Biến kế thừa ở root làm tính lại style cả cây. Dùng `@property … inherits:false` trên phần tử lá, hoặc WAAPI | [web.dev @property perf](https://web.dev/blog/at-property-performance) |
| **Kinetic type gây lag/CLS** | Marquee và split text phải giữ khung kích thước cố định | [Digital Silk](https://www.digitalsilk.com/web-design/web-trends/kinetic-typography/) |
| **Juice quá đà** | Juice làm game "sống" nhưng có thể làm mất nhập tâm (ở đây là mất tập trung học) | [AIIDE paper](https://ojs.aaai.org/index.php/AIIDE/article/download/18889/18654/22655) |
| **License** | Pixabay: cấm phân phối file nhạc rời, coi chừng sample bên thứ ba. CC BY phải ghi công. Samplefocus không phải CC0 | E2/E3 |

---

## H. Việc tiếp theo đề xuất (cho người thực thi)
1. Script offline đo `bpm/offset/key/sections` cho 8 bài, lưu `bgm-beatgrid.json`. Ghi license của từng bài.
2. Prototype riêng một trang: BeatClock + 1 pulse WAAPI + FeedbackQuantizer. Đo trên iPhone thật (Low Power bật/tắt, AirPods, nút gạt im lặng).
3. Token màu, font và 3 mood section vào `tokens.css` (skin phonk). Bỏ mesh tím radial hiện tại.
4. Dựng 4 sự kiện: tap, đúng, sai, combo x10. Sau đó đến rank và level-up. Màn đọc làm sau cùng.
5. Kiểm flash bằng công cụ PEAT hoặc quay video 60 fps và đếm khung [SL].

---

## Phụ lục: danh sách nguồn chính (≥ 20)
1. Wikipedia – Phonk: https://Wikipedia.com/wiki/Phonk
2. Melodics – Producer's guide to phonk: https://melodics.com/blog/producers-guide-to-phonk-music
3. LANDR – What is Phonk: https://blog.landr.com/what-is-phonk
4. Orphiq – What is phonk: https://orphiq.com/resources/what-is-phonk-music
5. Soundtrap blog: https://blog.soundtrap.com/?p=976
6. Native Instruments – Phonk: https://blog.native-instruments.com/phonk-music/
7. Uppbeat – What is phonk: https://uppbeat.io/blog/music/what-is-phonk-music
8. Melodigging – anime phonk: https://www.melodigging.com/genre/anime-phonk
9. Siliconera – Persona 5 UI CEDEC 2017: https://www.siliconera.com/?p=668266
10. The Star – P5 menus & Sex Pistols: https://www.thestar.com.my/tech/tech-news/2024/10/20/exuberant-video-game-menus-designed-with-da-vinci-in-mind
11. PC Gamer – Hashino on menus: https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design
12. New Frame Plus – P5 All-Out Attacks: https://amara.org/videos/wIZbgZ3Jyy5D/en/3103539
13. Unreal Engine – Hi-Fi Rush interview: https://www.unrealengine.com/en-US/developer-interviews/hi-fi-rush-was-inspired-by-shaun-of-the-dead-and-futurama
14. Vice – Hi-Fi Rush: https://vice.com/en/article/88qyw5/how-a-designer-known-for-horror-made-the-musical-gaming-triumph-hi-fi-rush
15. GDC Vault – Developing Hi-Fi RUSH Backwards: https://gdcvault.com/play/1034256/Developing-Hi-Fi-RUSH-Backwards
16. Gameranx – Hi-Fi Rush tech: https://gameranx.com/updates/id/436553/article/hi-fi-rush-is-a-huge-technical-achievement-heres-how-tango-gameworks-pulled-it-off/
17. Shacknews – DMC5 style ranks: https://shacknews.com/article/110322/stylish-points-and-style-ranks-in-devil-may-cry-5
18. Jalopnik – NFS Unbound art style: https://jalopnik.com/heres-how-need-for-speed-unbounds-radical-art-style-cam-1849832310
19. Kotaku – Jet Set Radio graffiti: https://kotaku.com/jet-set-radio-sure-loved-its-graffiti-5891788
20. Apple – Behind the Design: Sayonara Wild Hearts: https://developer.apple.com/news/?id=33kvkagk
21. Game Developer – NecroDancer deep dive: https://gamedeveloper.com/audio/game-design-deep-dive-finding-the-beat-in-i-crypt-of-the-necrodancer-i-
22. wccftech – Mizuguchi interview: https://wccftech.com/interview-tetsuya-mizuguchi-synesthesia-tetris-effect-rez-lumines/
23. Naavik – Beatstar deep dive: https://naavik.co/deep-dives/beatstar-west-finds-rhythm/
24. osu! wiki – Judgement (mania): https://osu.ppy.sh/wiki/en/Gameplay/Judgement/osu%21mania
25. osu! wiki – Kiai: https://osu.ppy.sh/wiki/Kiai
26. Rhythm Quest devlog 10 – latency calibration: https://ddrkirby.com/rhythm-quest/devlog/10.html
27. web.dev – A tale of two clocks: https://web.dev/articles/audio-scheduling
28. web.dev – Audio output latency: https://web.dev/articles/audio-output-latency
29. caniuse – outputLatency: https://caniuse.com/mdn-api_audiocontext_outputlatency
30. WebKit 232728 (BT clock): https://bugs.webkit.org/show_bug.cgi?id=232728
31. WebKit 215745 (Low Power 30 fps): https://bugs.webkit.org/show_bug.cgi?id=215745
32. web.dev – @property performance: https://web.dev/blog/at-property-performance
33. W3C – WCAG 2.2 SC 2.3.1: https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html
34. WebKit – Responsive Design for Motion: https://webkit.org/blog/7551/responsive-design-for-motion/
35. WHO – Safe listening: https://who.int/news-room/questions-and-answers/item/deafness-and-hearing-loss-safe-listening
36. Pixabay License: https://pixabay.com/service/license · FAQ: https://pixabay.com/service/faq/
37. FMA – Beat Mekanik "Conceited": https://freemusicarchive.org/music/beat-mekanik/single/conceited
38. Freesound – Phonk Cowbell 1 A (CC0): https://freesound.org/people/CAT-FOX_ALEX/sounds/849607/
39. Red Blob Games – WebAudio cowbell: https://www.redblobgames.com/x/1618-webaudio/
40. Awwwards Annual Awards 2024: https://awwwards.com/annual-awards-2024
41. Codrops – Magnetic Buttons: https://tympanus.net/codrops/2020/08/05/magnetic-buttons
42. Codrops – CSS Glitch Effect: https://tympanus.net/codrops/2017/12/21/css-glitch-effect/
43. Readymag – Websites of the year 2025: https://blog.readymag.com/websites-of-the-year-2025/
44. App Store – Magic Tiles 3 / Tiles Hop (Amanotes): https://apps.apple.com/gb/app/magic-tiles-3-piano-game/id1443446174 · https://apps.apple.com/us/app/id1344702806
45. Fontsource API (subset check): https://api.fontsource.org/v1/fonts/anton (và các font khác trong E1)
