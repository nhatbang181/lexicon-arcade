# Nghiên Cứu 4 Kênh — Không Gian Học Chill, BGM Loop, Khoa Học Âm Thanh & Tối Ưu 60 FPS

> Thực hiện theo `/brainstorm` §5 (Tầng L — đủ 4 kênh: Web SOTA + Khoa học âm thanh + Hiệu năng Safari/Chrome, GitHub `gh` + kho `D:\English-assets` hiện có, Cộng đồng Reddit/Webdev, và Skill Design WCAG AA).

---

## Kênh 1 — Web: Ứng Dụng SOTA, Khoa Học Âm Thanh Học Tập & Giới Hạn Hiệu Năng Trình Duyệt

### 1.1 Đối Chiếu Các Nền Tảng Không Gian Học Nổi Tiếng (SOTA Benchmark)

| Sản phẩm | Điểm xuất sắc đáng học | Điểm yếu / Bẫy cần tránh | Áp dụng vào IceElse |
|---|---|---|---|
| **Lofi.co / LifeAt.io / Flocus** | Bầu không khí cực kỳ "chill", đổi cảnh 1 chạm (đêm mưa, quán cà phê, bờ biển), kết hợp nhạc nền + lớp tiếng mưa/gió + bộ hẹn giờ Pomodoro. | Dùng video nền MP4/WebM lặp liên tục → ngốn **15–35% CPU**, nóng laptop, tụt pin điện thoại nhanh; quá nhiều widget trang trí dễ biến thành "trì hoãn có vẻ chăm chỉ". | Học bố cục chuyển cảnh 1 chạm + bộ trộn âm thanh nền; **bỏ hoàn toàn video nền**, thay bằng **Ảnh tĩnh nghệ thuật WebP `≤ 120 KB` (PC) / `≤ 65 KB` (Mobile) + Ambient VFX nhẹ tự đóng băng khi đọc/gõ/cuộn**. <!-- peer-R1 --> |
| **Moodist** *(open-source, 3.972★)* | Bộ trộn nhiều lớp âm thanh môi trường độc lập (mưa, sóng biển, ồn nâu, ồn hồng, quán cà phê) cực nhẹ, giao diện sạch, khởi phát nhanh. | Chỉ là app âm thanh rời, không gắn với bài luyện học thuật hay Auto-Ducking khi làm Listening/Speaking. | Tích hợp trực tiếp **Mini-Mixer 2–3 thanh trượt** (BGM + Môi trường/Sóng não) + **Auto-Ducking** khi phát audio học IELTS. |
| **Brain.fm / Endel** | Âm thanh chức năng thiết kế tối ưu cho trạng thái dòng chảy (*deep work*), không có gợi ý thuật toán gây xao nhãng như YouTube/Spotify, ít tải đồ họa. | Thu phí gói tháng đắt; không đổi được giao diện/chủ đề theo tâm trạng. | Tích hợp **Bộ Tổng Hợp WebAudio 0 KB** (Brown/Pink/White Noise + 40 Hz Gamma / 10 Hz Alpha) miễn phí trọn đời ngay trong IceElse. |
| **Monkeytype** *(open-source, 21.098★)* | Hệ thống theme siêu sắc nét, đổi theme tức thì bằng CSS variables (`0 ms`), phản hồi phím cơ & âm thanh xúc giác tinh tế nhưng không bao giờ làm chậm gõ chữ (`INP` cực thấp). | Không có chế độ nền nghệ thuật/ambient BGM. | Học kiến trúc **CSS token thuần đổi tức thì không re-render nặng** + **SFX xúc giác cực gọn theo từng chủ đề** + **Bản 0 sạch tinh làm mặc định**. |

### 1.2 Khoa Học Âm Thanh Học Tập (Cognitive Acoustics Cho 4 Kỹ Năng IELTS)

Tổng hợp từ các nghiên cứu tâm lý học nhận thức (Irrelevant Speech Effect, Yerkes–Dodson Law, Neural Entrainment 2024–2026):
1. **Nhạc có lời (Lyrics) vs Nhạc không lời (Instrumental):**
   - Nhạc có lời **làm giảm đáng kể** điểm Đọc hiểu (Reading) và Viết luận (Writing) do xung đột trực tiếp với *Phonological Loop* trong trí nhớ làm việc.
   - **Luật chốt:** 100% BGM trong IceElse (kể cả **Phonk** và **Chill Lofi**) bắt buộc là **Instrumental không lời**.
2. **Phonk Instrumental vs Chill Lofi:**
   - **Chill Lofi (60–90 BPM):** Nhịp đều, dự đoán được, giảm lo âu và che tiếng ồn đột ngột → hợp nhất cho **Reading, Writing, ôn từ vựng lâu**.
   - **Phonk Instrumental:** Năng lượng cao hơn, kích thích hưng phấn (*arousal*) tốt cho **ôn từ vựng nhanh, Collocation Sprint, bắt đầu phiên lúc buồn ngủ**; nhưng theo luật *Yerkes–Dodson*, Phonk quá gắt/nhanh làm quá tải khi viết luận sâu → chọn dòng **Chill / Atmospheric Drift Phonk** (bass ấm, tempo vừa 95–118 BPM, không chói tai) và đặt âm lượng mặc định êm (`28%`).
3. **Brown Noise, Pink Noise & Sóng Não 40 Hz Gamma / 10 Hz Alpha:**
   - **Brown Noise (ồn nâu trầm):** Lớp chăn âm thanh chặn tạp âm giật mình tốt nhất cho tập trung dài.
   - **Pink Noise (ồn hồng):** Phân bố năng lượng tự nhiên giống mưa đều, êm tai hơn White Noise.
   - **40 Hz Gamma Binaural Beats** (trái 200 Hz / phải 240 Hz): Nhiều nghiên cứu mới trên sinh viên cho thấy giúp duy trì sự tỉnh táo và đồng bộ chú ý khi làm bài nặng nhận thức; **10 Hz Alpha** giúp thư giãn nhẹ khi đọc mở rộng. **Lưu ý vật lý:** Binaural chỉ có tác dụng khi đeo tai nghe stereo → khi dùng loa ngoài cung cấp chế độ **Isochronic Pulse mềm** (biến điệu biên độ nhẹ trên cùng sóng mang êm) trộn dưới nền Brown/Pink Noise!
4. **Sóng biển & Thiên nhiên (Ocean):** Âm sóng vỗ nhịp chậm 0,1 Hz giúp hạ nhịp tim và giảm mệt mỏi thị giác khi đọc lâu; kết hợp chu kỳ bất đối xứng 8–12 giây bằng WebAudio giúp tai không phát hiện vòng lặp nhàm chán.

### 1.3 Giới Hạn Kỹ Thuật Nền Tảng Đã Kiểm Chứng (Safari iOS & Chrome Desktop)

1. **Gapless Audio Loop — `.m4a` vs `.ogg` vs `.mp3` & Bẫy `HTMLAudioElement.volume` Read-Only trên iOS Safari:**
   - File `.mp3` luôn có encoder padding ~26 ms → `<audio loop>` bị khựng "tạch" ở điểm nối.
   - **Safari iOS KHÔNG hỗ trợ `.ogg` (Vorbis/Opus)** ổn định trong `<audio>`/`decodeAudioData`.
   - **Bẫy WebKit chí mạng đã kiểm chứng (MDN / WebKit / StackOverflow):** Trên **iOS Safari**, thuộc tính **`HTMLAudioElement.volume` là READ-ONLY** (luôn trả về `1.0`, chỉ chỉnh được bằng nút cứng iPhone) → gán `audio.volume = 0.28`, `0.12` hay ramp volume trực tiếp trên `<audio>` hoàn toàn **vô tác dụng** trên iPhone! Bắt buộc đấu 2 thẻ `<audio>` cố định (tái dùng trọn đời vì `createMediaElementSource` chỉ gọi được 1 lần/element) vào **`MediaElementAudioSourceNode` → `GainNode`** trên cùng `AudioContext` với `sfxEngine`!
   - **Bẫy im tiếng CORS/Range `206` & Workbox Cache trên Safari:** Đặt `crossOrigin = 'anonymous'` trước `src` cùng origin `/vault/atmosphere/bgm/*.m4a`, và gọi `fetch(url)` chuẩn **không kèm `Range`** (`warmTrackToCache`) để SW lưu bản `200 OK` vào `lexicon-atmosphere` (vì `<audio>` Safari gửi `Range: bytes=0-1` nhận `206` sẽ không được Workbox `statuses: [200]` cache!). Ngoài ra trong `vite.config.ts:228-236`, `lexicon-audio` khớp mọi `/vault/*.m4a` nên rule `lexicon-atmosphere` bắt buộc đặt **TRƯỚC** `lexicon-audio` và `lexicon-vault-shards`. <!-- peer-R1 -->
2. **Bẫy GPU chết người: CSS `backdrop-filter: blur()` trên Canvas động (Safari iOS):**
   - `backdrop-filter` buộc GPU lấy mẫu & làm mờ lại toàn bộ lớp phía sau ở **mỗi khung hình** của Canvas đang chạy → trên Safari iPhone gây tụt xuống < 25 FPS và nóng máy tức thì.
   - **Thuốc giải cứng:**
     - **CẤM** dùng `backdrop-filter` trên thẻ nội dung, danh sách cuộn, hay bất kỳ khối nào nằm trên Canvas động ở Mobile & Tier 0–2! Dùng nền mờ bán trong suốt kiểm soát độ đục (`90–95%` opacity solid/color-mix) vừa có cảm giác xuyên nền tinh tế vừa giữ **60 FPS tuyệt đối + WCAG AA ≥ 4.5:1**.
     - Nếu bật `backdrop-filter: blur(8px)` cho thanh Mini-Player tĩnh ở **Tier 3 PC**, phải đặt `will-change: backdrop-filter; transform: translateZ(0)` và tắt ngay khi `fxTier < 3`.
     - Canvas nền ambient chỉ chạy **DPR `1.0`** và **khóa `24–30 FPS`** (mắt người hoàn toàn thấy mưa/bọt sáng mượt ở 24–30 FPS trong khi tải GPU giảm **4× đến 8×** so với 60 FPS Retina DPR 3!).
3. **Nguồn Asset Miễn Phí Chất Lượng Cao Cho Bản Private (`D-MAX-01` & `DECISIONS.md` 23/11):**
   - **BGM Loop miễn phí:** Pixabay Audio (lofi instrumental, chill phonk instrumental, ambient ocean), Freesound.org (CC0 ocean waves, rain on window), OpenGameArt.org (CC0/CC-BY ambient loops) + **tận dụng ngay 2 file có sẵn** trong `D:\English-assets\ambience_cozy\` (`rain_library_loop.mp3`, `warm_cafe_noise_loop.mp3`) chuyển mã `.m4a`.
   - **Wallpaper nghệ thuật miễn phí:** Pixabay Illustrations (anime night rain window, neon Tokyo night, moonlit ocean), Unsplash & Pexels (nhiếp ảnh đêm Tokyo tối giản, đại dương hoàng hôn, bầu trời cực quang) → script chuẩn hóa nén `1920×1080` (PC) và `900×1600` (Mobile) sang **WebP quality 75–80 (`≤ 120 KB`/ảnh)** lưu vào `D:\English-assets\atmosphere\bg\` và đẩy lên **R2 `/vault/atmosphere/`** (ghi nguồn đầy đủ vào `D:\English-assets\atmosphere\CREDITS.md`).

---

## Kênh 2 — GitHub (`gh search`) & Kho Nội Bộ `D:\English-assets`

- **`remvze/moodist` (3.972★):** Kiến trúc mixer âm thanh tập trung gọn nhẹ (nhiều lớp âm thanh độc lập bật/tắt 1 chạm, nút trộn/tắt tổng, hẹn giờ Pomodoro).
- **`monkeytypegame/monkeytype` (21.098★):** Hệ thống theme thuần CSS variables đổi 0 ms, tách biệt hoàn toàn giao diện sạch khỏi cấu hình thẩm mỹ, âm thanh bấm phím nhiều profile.
- **Kho nội bộ `D:\English-assets\` (đã có sẵn trên máy):**
  - `ambience_cozy/rain_library_loop.mp3` (144 KB) & `warm_cafe_noise_loop.mp3` (144 KB).
  - `sfx_foley/sfx-atelier-sprite.mp3` (84 KB) kèm đủ `keycap_soft_1..3`, `paper_page_turn_1..2`, `combo_pentatonic_1..5`, `stamp_chuan`, `gem_crack_soft`.
  - `src/design/fx/fxTier.ts` đã có sẵn bộ đo `reportFrameSample` tự hạ bậc khi FPS `< 50` hoặc 3 frame `> 28 ms`!
  - `src/core/audio/sfx.ts` đã có sẵn `private getWebAudioContext()` dùng chung 1 `Howler.ctx` và `ensurePlaybackAudioSession()` (cần export `getSharedAudioContext()` có kiểm tra `typeof createGain === 'function'` để không làm gãy mock unit test trong `sfx.test.ts`!). <!-- peer-R1 -->

---

## Kênh 3 — Mạng Xã Hội (Reddit `r/productivity`, `r/studying`, `r/webdev`)

4 nỗi đau thực tế người học phàn nàn nhiều nhất ở các app học chill (*Lofi.co, LifeAt, Flocus*):
1. **Nóng máy & quạt laptop kêu ù ù / tụt pin điện thoại** vì video nền 1080p chạy liên tục → **Thuốc giải:** 0 video, chỉ ảnh WebP `≤ 120 KB` + Canvas 24fps DPR 1.0 tự đóng băng khi cuộn/gõ/đọc/ẩn tab + nút *"Siêu mượt (Tắt VFX)"*.
2. **Nền đẹp nhưng chữ khó đọc / chói mắt** → **Thuốc giải:** Lớp scrim tối ưu + mọi khung chữ/card đều đạt cứng **WCAG AA ≥ 4.5:1** kiểm tự động bởi `contrast.mjs` trên cả 5 Không Gian.
3. **Nhạc nền đè lên bài nghe hoặc gây xao nhãng khi làm bài thi nghiêm túc** → **Thuốc giải:** **Auto-Ducking** tự hạ/tắt BGM khi phát audio IELTS hoặc thu mic Speaking + **Bản 0 Chuẩn Phòng Thi** làm mặc định và tự động kích hoạt khi vào `X1 Exam Room`.
4. **"Tự kỷ chỉnh theme mất 20 phút thay vì học"** (*productive procrastination*) → **Thuốc giải:** Đóng gói sẵn đúng **5 Preset hoàn hảo** (chạm 1 lần đổi đồng bộ Màu + Nền + BGM + SFX/VFX), ẩn tùy chỉnh sâu (đổi ảnh phụ, trộn tiếng môi trường, hẹn giờ) gọn trong Drawer chỉ mở khi cần.

---

## Kênh 4 — Skill Design (`frontend-design` + Kiểm Tương Phản WCAG AA `tokens.css`)

- **Chống AI-Slop & Giữ Bản Sắc Riêng Cho Từng Không Gian:**
  - **Không** dùng 1 màu tối đen + 1 accent neon vô hồn cho mọi theme. Mỗi Không Gian có **nhiệt độ màu, chất liệu bề mặt, tính cách chuyển động và âm sắc SFX riêng biệt** gắn đúng cảm giác học:
    - **Bản 0 · Chuẩn Thi (`standard`):** Trắng/xám giấy thi máy tính IDP/BC (`exam`) hoặc Đêm trung tính sạch (`dark`), `0` hiệu ứng thừa, sắc nét như đề thi thật.
    - **1 · Phonk Focus (`phonk`):** Tím đen midnight sâu (`#0C0A18`) + đỏ thẫm rực (`#FB7185` / `#F43F5E`) + viền lạnh cyber cyan (`#38BDF8`), cảm giác tập trung cao độ giữa đêm Tokyo.
    - **2 · Chill Lofi (`lofi`):** Chàm đêm ấm (`#13111C` / `#1C1826`) + đèn bàn vàng hổ phách (`#FBBF24`) + xanh xô thơm dịu (`#6EE7B7`), cảm giác ấm áp như góc bàn cửa sổ ngày mưa.
    - **3 · Sóng Não (`brainwave`):** Xanh đá sâu tối giản (`#0B1218` / `#111C24`) + lam băng dịu (`#5EEAD4` / `#7DD3FC`), tối giản tuyệt đối không chi tiết thừa.
    - **4 · Biển & Gió (`ocean`):** Lam đại dương đêm sâu (`#07141E` / `#0D2030`) + ánh cát ấm & ngọc bích (`#38BDF8` / `#FCD34D`), khoáng đạt, dịu mắt khi đọc lâu.
- **1 CTA & Bố Cục Không Phá 4 Tab Đáy:**
  - Nút **Atmosphere Pill** (`44×44px`) đặt trên góc phải Header Mobile và phần trên Sidebar Desktop (1 nút gọn, không thêm tab đáy).
  - Drawer mở từ bên phải (Desktop `360px`) hoặc Bottom Sheet (Mobile `≤ 78dvh`), mọi nút chạm `≥ 44px`, `0` thuật ngữ dev (`qa:jargon = 0`).
