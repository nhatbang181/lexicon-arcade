# Nghiên cứu 4 kênh — Skin Remaster (29.11.2026)

> **Cuối ngày 29/11 Bang gỡ Phonk** (`../03-GO-PHONK.md`). Phần nghiên cứu Phonk (H3, H4, H7, §1.3, §3 ngôn ngữ thị giác montagem) giữ làm lịch sử; phần áp dụng cho Paper/Lofi/Pixel vẫn hiệu lực. Bổ sung bài học date-planner ở `../12-BO-SUNG-TU-DATE-PLANNER.md`.

> Lead: Claude Opus 5.5. Ngày tra: 29/11/2026. Mọi phát hiện có nguồn; chỗ chưa xác minh được ghi rõ **[CHƯA XÁC MINH]** — worker phải mở trang gốc kiểm license trước khi tải.

## 0. Soi hiện trạng trên đĩa (bằng chứng thật, không phải ý kiến)

| # | Phát hiện | Bằng chứng | Hệ quả |
|---|---|---|---|
| H1 | **Toàn bộ SFX của 4 skin là âm tổng hợp DSP**, không có tiếng thật nào | `D:\English-assets\skins\CREDITS.md`: mọi `*-sfx.m4a` ghi "Lexicon Skin Studio (DSP foley synthesizer)", sinh bởi `_scripts/build_sfx.py`; Paper 17 cue chỉ 43 KB, Phonk 6 cue 31 KB, Pixel 15 KB | Đúng cảm nhận của Bang "sfx chưa ổn": tiếng bút chì/tẩy/dấu là noise lọc, không phải foley |
| H2 | **Chưa có một ảnh minh hoạ (key art) nào** ở cả 4 skin | `phonk/PROMPTS.md` dòng cuối: *"chưa sinh ảnh AI — hiện dùng procedural grain/halftone + SVG silhouette"*; thư mục `textures/` chỉ có grain/halftone/dither sinh bằng script | Skin "trông như CSS mockup", không có chất game/nhạc |
| H3 | **Phonk hiện tại đi hướng "đua xe đêm / Persona 5 / JDM"** — khác hẳn ảnh mẫu Bang gửi | `04-SKIN-PHONK.md` §1 "đường cao tốc ướt, đèn hậu đỏ"; ảnh `bao-cao/taste/phonk/frame-1-1280.png` = nền đen + chữ nén + nút đỏ + vạch xanh chanh | Ảnh mẫu của Bang (thư mục `../tham-chieu/`) là **anime + chữ chrome lỏng + glow 1 màu + lấp lánh** — hướng cũ trượt mục tiêu |
| H4 | Bảng màu Phonk cũ = đúng mẫu "AI slop #2" của `frontend-design` | `frontend-design` SKILL: *"Generic near-black + single acid-green/vermilion neon accent with no domain tie"*; Phonk cũ `#0B0A0E` + `#B8FF2C` chanh axit + `#FF2E4D` | Reviewer mù vẫn chấm 9.40 vì rubric không so với ảnh tham chiếu của Bang → rubric phải sửa |
| H5 | Paper hiện tại = màu phẳng `#F7F4EC` + grain procedural 12 KB | `standard/textures/paper-grain.png` (procedural); ảnh `frame-6-1280.png`: tờ giấy phẳng, bóng CSS, không thớ giấy, không ánh sáng | "Giấy thật" cần thớ giấy scan thật + ánh sáng + bóng tiếp xúc thật |
| H6 | Lofi/Pixel gần như chưa làm | `SK-T/src/skins/lofi/skin.css` 502 B, `pixel/skin.css` 606 B, sandbox 2.5 KB | Làm lại từ đầu không mất công cũ |
| H7 | Nhạc Phonk = 8 vòng lặp Freesound CC0 ngẫu nhiên (Doctor_Dreamchip, SouljaUnit…) | `CREDITS.md` dòng `phonk/bgm/phonk-1..8` | Không phải chất montagem / jumpstyle / funk Brazil của ảnh mẫu |
| H8 | Còn tài sản cũ v2.1 dùng lại được | `D:\English-assets\sfx_foley\` (page turn, stamp, keycap — mp3 nhỏ), `ambience_cozy\rain_library_loop.mp3` 144 KB | Chất lượng thấp, chỉ làm dự phòng |
| H9 | Trần precache còn ~53 KiB | `PROMPT-BAN-GIAO-CLAUDE.md` §4: `1446.65 / 1500 KiB` | Mọi ảnh/âm mới **bắt buộc** ở R2 `/vault/skins/**`, nạp lười |

## 1. Kênh Web — nguồn asset & giới hạn nền tảng

### 1.1 Texture giấy thật (CC0)
- OpenGameArt — *CC0 PBR Paper Textures* (tác giả plaggy), License CC0 — https://opengameart.org/content/cc0-pbr-paper-textures
- itch.io — *Paper Textures* (Screwy Lightbulb): "CC0, use however you like, no attribution necessary" — https://screwylightbulb.itch.io/paper-textures
- ambientCG (trước là CC0Textures) — kho PBR CC0 lớn; trang Paper cụ thể **[CHƯA XÁC MINH]**, worker tìm "Paper" trên https://ambientcg.com và đọc license từng asset (ambientCG công bố CC0 toàn site).
- TextureCan, Poliigon: có giấy đẹp nhưng **không CC0 / trả phí** → loại.

### 1.2 SFX thật
- Kenney *Interface Sounds* — CC0, 100 file OGG (click, snap, confirm) — https://kenney.nl/assets/interface-sounds
- Kenney *UI Audio* — CC0, 50 file — https://www.kenney.nl/assets/ui-audio
- Sonniss *GDC 2026 Game Audio Bundle* — 347+ file, 7.47 GB WAV, royalty-free, miễn phí — https://bedroomproducersblog.com/2026/03/16/sonniss-gdc-2026-bundle/ · license ở https://sonniss.com/gdc-bundle-license (**[CHƯA XÁC MINH]** bản 2026; các bản trước: dùng trong dự án không giới hạn, không cần ghi công, cấm phân phối file rời).
- **Adobe Audition Free Sound Effects** — 26 gói `.zip` WAV không nén tải trực tiếp từ Adobe (không cần đăng nhập / không cần Creative Cloud), royalty-free thương mại & cá nhân; riêng `Foley.zip` (~121 MB) + `Weather.zip` (~396 MB mưa thật nhiều tầng) + `Ambience.zip` giải quyết ngay nguồn tải tự động `tai: "tu"` — https://www.adobe.com/products/audition/offers/adobeauditiondlcsfx.html · https://helpx.adobe.com/audition/using/download-sound-effects.html <!-- peer-R1 -->
- **BBC Sound Effects Archive** — 33.000+ file WAV/MP3 thu âm chuẩn đài BBC (giấy sột soạt, room tone phòng thi/thư viện, mưa nhiệt đới), **RemArc License miễn phí 100% cho mục đích cá nhân / học tập / nghiên cứu** (khớp chế độ cá nhân `07` §0) — https://sound-effects.bbcrewind.co.uk/ · bổ sung mưa chất lượng cao: **99Sounds Rain And Thunder** (64 WAV thu thật mưa Belgrade, royalty-free) — https://99sounds.org/rain-and-thunder/ <!-- peer-R1 -->
- Freesound — phải đăng nhập mới tải; lọc license **CC0** ở trang tìm kiếm; một số file pencil (vd. #130462, #398271) **chưa thấy license trong snippet** → mở từng trang.
- Phonk one-shot: Bvker *Lunatic Phonk* (free kit: tuned 808, cowbell, FX) **[CHƯA XÁC MINH còn tải được]** — https://www.kvraudio.com/news/bvker-releases-phonk-kit-sample-pack-50771 ; Looperman loop phonk "royalty free" (user upload, đọc điều khoản từng trang) — https://www.looperman.com/loops/genres/free-phonk-loops-samples-sounds-wavs-download ; **Samplefocus bị cấm** (đã có trong `07` §1).

### 1.3 Nhạc
- Pixabay có tác giả **OutOfTown** đăng nhiều bài phonk có chữ **"MONTAGEM"** (vd. "MONTAGEM BANDIDO", "MONTAGEM PASSION") — https://pixabay.com/users/outoftown-51765577/ (license Pixabay: dùng trong app được, cấm phân phối file rời; **nghe kiểm sample lậu** — BA-SK-13).
- Thể loại mục tiêu: Brazilian phonk = phonk + nhịp funk Brazil, hay gắn *Mandelão / montagem*; bản phát hành thường có biến thể *slowed + reverb* và *sped up / nightcore* — https://suno.com/music-library/genres/brazilian-phonk ; *HEAVENLY JUMPSTYLE* (TWXNY, Sxilwix, Innxcence) có đủ bản gốc / Slowed / Nightcore / Edit — https://music.apple.com/song/1804346757 → bài có bản quyền, **chỉ dùng qua thư mục nhạc riêng của Bang** (xem `07-ASSET-V3` §4).

### 1.4 Giới hạn nền tảng
- Animated AVIF có nền trong suốt **vẫn lỗi trên Safari** (nền đen, phát chậm) — WebKit bug 2026 + Apple forum https://developer.apple.com/forums/thread/794196 → **cấm animated AVIF**; ảnh tĩnh AVIF dùng được (iOS 16+), luôn kèm WebP dự phòng.
- Chữ gradient `background-clip: text`: cần tiền tố `-webkit-`, khai báo `background` trước `background-clip`, phải có `color` dự phòng; **animate `background-position` gây repaint** — https://web.dev/articles/speedy-css-tip-animated-gradient-text ; SVG gradient text chậm trên WebKit (bug 236358) → chữ chrome lớn phải **nướng sẵn thành ảnh**.
- Rive runtime web ≈ 78 KB WASM (nên nạp lười); file .riv nhỏ hơn Lottie 5–15 lần theo số liệu của chính Rive (thiên vị nhà bán) — https://dev.to/alex_barashkov/optimization-techniques-for-rive-animations-in-react-apps-1a8p , https://rive.app/blog/rive-as-a-lottie-alternative → không dùng ở đợt này (xem `01` §2 hướng D).

## 2. Kênh GitHub (lead tự chạy `gh search`, 29/11/2026)
- `gh search repos "zzfx"` → **KilledByAPixel/ZzFX** (cập nhật 27/11/2026), **keithclark/ZzFXM** (nhạc chip siêu nhỏ), **thejustinwalsh/zzfx-studio** (tracker chiptune thuật toán) → Pixel giữ ZzFX, có thể soạn jingle bằng ZzFXM (0 rủi ro license).
- `gh search repos "liquid chrome text"`, `"paper texture css realistic"`, `"web audio sprite game sfx"`, `"spritesheet animation webp canvas performance"` → **không ra repo đáng kể** (0 kết quả). Kết luận: không có thư viện "chrome lỏng" sẵn đáng tin → tự nướng offline bằng Python (numpy + Pillow), đúng tinh thần "script hơn LLM cho việc cơ học".
- Dự án đã có sẵn đường ống: `_scripts/build_textures.py`, `build_sfx.py`, `build_bgm_and_beatgrid.py`, `verify_skins_pack.py` → mở rộng, không viết lại.

## 3. Kênh mạng xã hội / thị trường
- App học có anime + nhạc đang tồn tại và được tải: *Animarc: Focus Timer RPG* ("anime-inspired RPG", lofi), *Miss Focus – Lofi Anime Girl* (Pomodoro + anime + mixer âm), *StudyPet*, *Studii* (2 chế độ: "Brainrot Mode" nhanh dồn dập vs "Study Mode" yên tĩnh) — https://apps.apple.com/us/app/-/id6756499324 , https://apps.apple.com/us/app/-/id6757970347 , https://apps.apple.com/ca/app/studii-doomscroll-learn/id6755154363 → xác nhận mô hình "skin năng lượng cao + vùng đọc yên tĩnh" (đúng Calm Zone hiện có).
- r/LearnJapanese: người học bỏ Anki sang jpdb vì động lực; có người chê app gamify "cần kích thích liên tục" — https://reddit.rtrace.io/r/LearnJapanese/comments/1biyipl/ → giữ luật Tiết chế (rubric 1.0 điểm) và Calm Zone.
- Ngôn ngữ thị giác của cộng đồng phonk montagem (đọc trực tiếp 4 ảnh Bang gửi, lưu ở `../tham-chieu/`):
  1. **Bìa vuông 1:1** có 1 nhân vật anime nửa người, nhìn thẳng / nháy mắt / cười.
  2. **Chữ tiêu đề kim loại lỏng (liquid chrome)**: méo như chảy, viền sáng, phản chiếu, đặt dọc hoặc chéo, đè lên nhân vật.
  3. **Một màu chủ đạo mỗi bìa** (xanh băng, đỏ máu, hồng neon, trắng-đen) + glow cùng màu + lấp lánh ✦ 4 cánh + bong bóng + chấm sáng.
  4. **Bố cục "bản slowed"**: bìa vuông ở giữa + chính bìa đó phóng to, mờ, tối phía sau làm nền (ảnh 2, 3).
  5. **Collage playlist**: lưới bìa sát nhau 5×2, dải trắng chữ đen đậm chạy ngang giữa (ảnh 1, 4) — đây là "bìa album" của thể loại, không phải lưới card SaaS.
  6. Texture: nhiễu, halftone, xước, RGB lệch nhẹ, đôi khi chữ Nhật/katakana trang trí.

## 4. Kênh skill thiết kế
- `frontend-design`: chốt 2 lượt (token/layout → phản biện với mặc định AI) + luật Chanel; cảnh báo đúng 4 cụm slop — Phonk cũ dính cụm #2 (H4).
- `ielts-vn-copy`: tên skin / tiêu đề / CTA đã khoá ở bảng "Giọng riêng cho 4 Skin" → remaster **không đổi chữ chức năng**, chỉ đổi hình, âm, chuyển động. Chữ trang trí chrome chỉ dùng chữ Anh cố định (PERFECT, COMBO, S/A/B/C, READING…) — đúng Rổ 1.
- `tuoi-teen` (Antigravity): chỉ áp cho câu khen ngắn 1–2 từ của Phonk/Lofi, không áp cho nhãn IELTS.

## 5. Kết luận research → đầu vào cho thiết kế
1. Thứ làm skin "rẻ" hiện tại **không phải code** mà là **thiếu nguyên liệu thật**: ảnh minh hoạ, tiếng thật, nhạc đúng thể loại, chữ hiệu ứng nướng sẵn.
2. Chất lượng "mượt" giữ được nếu **mọi hiệu ứng đắt (glow, chrome, blur, thớ giấy, ánh sáng) được nướng sẵn offline thành ảnh tĩnh**, còn lúc chạy chỉ `transform` + `opacity`.
3. Nhạc nổi tiếng (Heavenly Jumpstyle, Luz Roja…) có bản quyền → **thư mục nhạc riêng của Bang** + nguồn CC0/Pixabay làm mặc định.
