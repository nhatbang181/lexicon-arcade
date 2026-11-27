# 01 · SPEC & KIẾN TRÚC — IceElse Atmosphere Studio (5 Không Gian · BGM Loop · VFX/SFX · Nâng Cấp UI/UX & Tối Ưu)

> **Nguồn sự thật sản phẩm & kỹ thuật** cho phân hệ Không Gian Học, BGM Loop, WebAudio Synth, VFX/SFX theo chủ đề và Nâng cấp UI/UX/Optimize toàn app **`D:\English` (IceElse · `iceelse.pages.dev`)**.

---

## 1. Mục Tiêu, Không Làm & Phản-Mục-Tiêu

### 1.1 Mục tiêu & Nguyên tắc tối thượng
- **Nguyên tắc số 1 (Bang chốt):** **"Đẹp, chill, sinh động — nhưng TỐI ƯU & MƯỢT MÀ ưu tiên hơn."** Mọi hiệu ứng hình ảnh/âm thanh đều phải vượt **Cổng Veto 60 FPS & `INP ≤ 200 ms`**; nếu máy yếu hoặc tụt frame thì tự hạ bậc êm mà không khựng.
- **Mặc định = Bản 0 Chuẩn Phòng Thi (`standard` + `light`):** Mở lần đầu sạch tinh trên nền giấy trắng phẳng kiểu web thi máy tính (`light` + bo góc 4 px + không bóng đổ, giữ màu nhận diện 4 kỹ năng, linh vật Lexi màn khung và phản hồi học E0–E3); riêng `X1` / `?mode=exam` mới ép đơn sắc `#374151`, ẩn Lexi và cắt SFX. Khi muốn đổi cảm hứng học hàng ngày thì **1 chạm** chuyển sang 1 trong **4 Không Gian sống động**: **Phonk · Lofi đêm mưa · Tiếng ồn êm · Biển đêm**. <!-- peer-R2 -->
- **Riêng tư 100% & 0 đồng:** Toàn bộ ảnh nền nén & BGM `.m4a` lưu ngoài Git (`D:\English-assets\atmosphere\`) và phục vụ cùng origin từ **Cloudflare R2 Private `/vault/atmosphere/*`** có sẵn; bộ tiếng ồn/sóng tổng hợp **100% WebAudio (`0 KB`)**. <!-- peer-R2 -->

### 1.2 Không làm (Non-Goals)
- **Không** dùng video nền `.mp4`/`.webm` hay GIF nặng chạy vòng lặp sau UI.
- **Không** dùng nhạc có lời (vocals) làm BGM học tập (gây xung đột Reading/Writing).
- **Không** nhúng trình phát YouTube/Spotify iframe (vỡ CSP, nặng RAM, quảng cáo, không Auto-Duck được với bài nghe IELTS).
- **Không** cho phép BGM hay Wallpaper lọt vào Phòng Thi Thử **`X1 Exam Room`**.

### 1.3 Phản-Mục-Tiêu (Anti-Goals — Code chạy vẫn coi là HỎNG nếu…)
1. **HỎNG** nếu bật bất kỳ Không Gian nào (Phonk / Lofi / Sóng Não / Biển) làm `INP > 200 ms` (`CPU ×4`), `FPS < 55` trên màn luyện, `CLS > 0.02`, hay làm nóng máy khi đứng yên ở Reading/Writing.
2. **HỎNG** nếu có bất kỳ cặp màu chữ/viền nào ở 1 trong 5 Không Gian rớt dưới chuẩn **WCAG AA** (`4.5:1` chữ, `3.0:1` viền) hoặc ảnh nền làm chữ bị chói/khó đọc.
3. **HỎNG** nếu BGM vẫn phát đè lên bài Nghe `L1/L2`, phát âm từ vựng `V1/Vocab`, hay **lọt vào file ghi âm mic `S1/S2/N5`**, hoặc không tự tắt khi vào `X1 Exam Room`.
4. **HỎNG** nếu vòng lặp BGM bị khựng/nổ tiếng "tạch" ở điểm nối trên Safari iOS hoặc Chrome Desktop, hoặc tạo ra `> 1` `AudioContext` chạy song song gây rò rỉ.
5. **HỎNG** nếu file ảnh nền / BGM làm phình PWA precache vượt `1.500 KiB` (hiện `1312.82 KiB`) hoặc bị commit lọt vào repo Git (`INV-PRIV-01`).

---

## 2. Phản Biện Ý Gốc (`/brainstorm` §3 — Bắt Buộc)

| Điểm trong ý gốc của Bang | Vấn đề (bẫy hiệu năng / UX / âm học / tương thích) | Bằng chứng (file:dòng, số đo, nguồn) | Hậu quả nếu làm nguyên văn | Giải pháp nâng cấp trong Spec |
|---|---|---|---|---|
| **1. "Nền cực kì chill, nhiều cái sinh động (tham khảo Lofi.co / LifeAt / wallpaper đẹp)"** | Video nền hoặc Canvas 60fps toàn màn hình kết hợp `backdrop-filter: blur()` trên Safari iOS khiến GPU re-blur mỗi khung hình → tụt còn 20 FPS, nóng máy, tốn pin; ảnh nền sáng/nhiều chi tiết làm hỏng độ tương phản chữ; thẻ đục 94% trên scrim 78% chỉ lọt ~1,3% ảnh nên vừa vô ích thẩm mỹ vừa tốn compositing khi cuộn; ngoài ra `App.tsx:123,149` & `PlayScreen.tsx:206` đang tô `backgroundColor: 'var(--color-bg)'` đặc che mất lớp `z-index: -2`! | Kênh 1 §1.3 (Safari `backdrop-filter` + Canvas), `03-CLAUDE-DESIGN.md` §2.3, `App.tsx:123,149`, `PlayScreen.tsx:206`, `functions/vault/[[path]].ts:63`. | Web nhìn đẹp trên ảnh chụp nhưng giật khi cuộn/gõ, mỏi mắt sau 10 phút học, hoặc lớp wallpaper bị `ShellLayout` che đen hoàn toàn. | **Kiến trúc sân khấu & trang giấy 3 lớp siêu nhẹ:** (1) Ảnh tĩnh **WebP** thống nhất 1 bảng phong cách (`L* ≤ 35`, điểm sáng ở 1/3 trên, duyệt 4×3 contact sheet trước khi nén, `≤ 120 KB` PC / `≤ 65 KB` mobile từ R2, fallback CSS mesh 0 KB) + (2) **Thẻ & vùng đọc đặc 100%** (`--color-surface`); ảnh nền chỉ lộ ở dải trên (scrim `72% → 90% → 100%`) và lề desktop ≥ 1024 px (`65% → 92%`), **màn luyện `/play/*` trên mobile tắt ảnh nền** (0 `backdrop-filter`; chuyển nền gốc lên `html`, bỏ nền đặc `App.tsx:123,149` & `PlayScreen.tsx:206` khi bật Không Gian) + (3) Ambient Canvas **24–30 FPS, DPR `1.0`**, tự **đóng băng (`pause`)** ngay khi cuộn, gõ phím, đọc Reading dài, ẩn tab hoặc FPS `< 55`. <!-- peer-R2 --> |
| **2. "Chủ đề 1: Phonk + BGM loop cho mọi theme"** | (a) Nhạc có lời/vocal chop hoặc Phonk 130–160 BPM quá to làm giảm đọc hiểu (`R*`/`W*`/`N4`); (b) Loop đơn 45–60s bị nghe lặp rõ sau ~5 phút và `<audio loop>` AAC trên Safari có khe hở; (c) **`HTMLAudioElement.volume` trên iOS là READ-ONLY (`= 1.0`)**, còn nối `MediaElementAudioSourceNode` trên iOS PWA lại dính lỗi WebKit 291892 (câm/treo `resume()` sau khi về từ nền); (d) BGM quên tắt sẽ đè bài nghe `L1/L2` và lọt vào mic Speaking `S1`! | `01-CLAUDE-...-IOS.md` §B1–B2, §C1–C7, WebKit 291892, `trackPlayer.ts`, `recorder.ts`. | Mất tập trung khi đọc, nghe lặp nhàm tai, treo tiếng sau khi khóa màn iPhone hoặc hỏng file ghi âm Speaking `.m4a`. | **100% Instrumental (0 lời/vocal chop)**, mỗi không gian nhạc dùng **playlist 6–8 bài × 1,5–3 phút** (`~15–20 phút`, AAC-LC 64 kbps, chỉ stream bài đang phát + prefetch bài kế, **không** `decodeAudioData` BGM, chuẩn hóa **`-24 LUFS`** có fade đầu/cuối sẵn để không đè `-16 LUFS` Vocab!). **Tách 2 đường âm thanh:** iOS/iPadOS (`el.volume` read-only) chạy 2 `<audio>` thuần + nút bật/tắt lớp (dùng phím cứng chỉnh máy, `pause()` khi `L1/L2/S1/X1`); PC chạy `MediaElementAudioSourceNode + GainNode` crossfade 1,2s & ducking 12%. Vào `R*/W*/N4` hạ trần BGM `≤ 20%` (hoặc tắt lớp nhạc trên iOS, chỉ giữ tiếng nền) và gợi ý đổi Lofi nếu đang bật Phonk! <!-- peer-R2 --> |
| **3. "Chủ đề 3: Nhạc sóng não hay tiếng ồn trắng + Chủ đề 4: Biển"** | Nếu lưu nhiều file dài sẽ tốn băng thông; bằng chứng Binaural 40 Hz/10 Hz ở người khỏe & làm tại nhà còn yếu/mâu thuẫn (Klichowski 2023, Garcia-Argibay 2019), noise chỉ hỗ trợ che tạp âm (Nigg 2024: hại nhẹ ở nhóm không ADHD nếu hứa quá đà). | `01-CLAUDE-...-IOS.md` §B7–B11, `02-CLAUDE-GITHUB.md` §F4–F5. | Tốn cache iPhone, quảng cáo sai khoa học ("tăng tập trung sâu"), hoặc kẹt `ScriptProcessorNode`. | Đổi tên thành **"Tiếng ồn êm"** (định vị *che tiếng ồn xung quanh*): tổng hợp **100% WebAudio (`0 KB`)** dùng chung 1 `AudioContext` (`Howler.autoSuspend = false`, buffer dựng sẵn crossfade thay `ScriptProcessorNode`), mặc định chỉ **Brown Noise** êm; mục **Nhịp rì rì · đang thử** (40 Hz / 10 Hz Binaural ↔ Isochronic ramp mượt) mặc định **TẮT**; Biển dùng 2 file ambience CC0 lệch chu kỳ `90–120s` (vd `97s` + `113s`) + lớp sóng WebAudio! <!-- peer-R2 --> |
| **4. "Default sẽ là Bản 0, y hệt các web thi, không gì độc đáo lắm"** | `index.html:2` hiện đặt `data-theme="dark"`, `ThemeProvider.tsx:58-62` mặc định `'dark'` và chưa lưu `localStorage`; đồng thời CSP build ở `vite.config.ts:48` là `script-src 'self'` (sẽ **chặn inline `<script>`** chống FOUC nếu không tách file hoặc hash!). Ngoài ra, không được để Bản 0 tắt Lexi hay feedback học làm gãy `DECISIONS.md` và `e2e/juice.spec.ts`! | `index.html:2`, `vite.config.ts:48`, `ThemeProvider.tsx:4-100`, `DECISIONS.md:42`, `e2e/juice.spec.ts:291-312`. | Inline FOUC script bị CSP chặn, mất lựa chọn sau F5, hoặc gãy E2E juice & mất màu 4 kỹ năng. | **Chốt Bản 0 = `atmosphere="standard"` + `data-theme="light"`** (giấy trắng phẳng `4px` bo góc, không bóng đổ, 0 ảnh nền/BGM/VFX nền, vẫn giữ màu 4 kỹ năng, Lexi ở màn khung và phản hồi học + `tap` sprite cho `juice.spec.ts`); `exam` đơn sắc chỉ ép trong `X1` / `?mode=exam` qua cờ `examLock` tạm thời (không ghi đè lựa chọn không gian của Bang). Đổi `index.html:2` sang `light` + tải đồng bộ script chống FOUC hợp chuẩn CSP (`public/theme-boot.js` hoặc hash sha256 trong `vite.config.ts`). <!-- peer-R2 --> |
| **5. "Nâng cấp luôn UI/UX, animation, asset, optimize, VFX, SFX cho từng theme"** | Precache PWA hiện `1312.82 / 1500 KiB` (chỉ còn dư **`187 KiB`**!). Nếu import tĩnh `bgmEngine`/`ambientSynth` ở `AtmosphereProvider` (nằm trong vỏ `App.tsx`) hay nhét media vào `public/` sẽ nổ tung ngân sách precache; đồng thời `vite.config.ts:228` `lexicon-audio` đang nuốt mọi `/vault/*.m4a`! | `PROGRESS.md:10`, `vite.config.ts:69-149,228-236`, `INV-PRIV-01`. | Trượt `size-budget.mjs`, làm phình repo Git, hoặc cache `.m4a` BGM lọt vào `lexicon-audio` thay vì `lexicon-atmosphere`. | Wallpaper `.webp` & BGM `.m4a` nằm ngoài Git tại `D:\English-assets\atmosphere\` → đẩy lên **R2 `/vault/atmosphere/*`**; rule `lexicon-atmosphere` đặt **TRƯỚC** `lexicon-vault-shards` và `lexicon-audio` trong `vite.config.ts` (`≤ 40` mục / `≤ 25 MB` LRU, **0 byte vào precache**); `AtmosphereProvider` bắt buộc **dynamic `import()`** `bgmEngine`/`ambientSynth` chỉ khi `atmosphere !== 'standard'` và đăng ký đủ `AtmosphereDrawer`, `AmbientCanvas`, `bgmEngine`, `ambientSynth` vào `LAZY_CHUNK_GLOBS` + `lexicon-chunks`; Theme SFX tổng hợp **0 KB WebAudio** trên `sfx.ts`! <!-- peer-R1 --> |
| **6. Thêm 4 theme mới vào `tokens.css`** | `scripts/qa/contrast.mjs:21-25,49` mặc định chỉ kiểm `dark,light,exam`, **chỉ đọc mã `#hex`** (không hiểu `color-mix`), và kiểm `'bg'` thay cho `--color-on-accent` (còn `Button.tsx:75` dùng `--color-on-accent`). Ngoài ra thiếu 4 token mở rộng (`border-strong`, `border-subtle`, `boss-dim`, `backdrop`) sẽ làm rò màu sáng từ `exam`/`light`! | `scripts/qa/contrast.mjs:13-58`, `Button.tsx:74-75`, `tokens.css:38-44,153-183`. | `contrast.mjs` bỏ qua hoặc fallback về `@theme` không phát hiện lỗi thật; hoặc nút primary chữ trắng `#FFFFFF` nằm trên nền vàng `#FDE047` (1.28:1)! | Khai báo đủ 18+ token `#hex` tĩnh (gồm cả `--color-on-accent`, `--color-border-strong`, `--color-border-subtle`, `--color-boss-dim`, `--color-backdrop`) dưới `:root[data-atmosphere="..."]` trong `tokens.css`; đổi `contrast.mjs` mặc định quét đủ **7 bảng màu**, fail-fast khi khối khớp `< 15` token và kiểm thêm `--color-on-accent`! <!-- peer-R1 --> |

---

## 3. Đa Hướng Thiết Kế → Chấm Đa Chiều → Chốt (`/brainstorm` §4 — Bắt Buộc)

Trục chấm (1–5, 5 = tốt): **G** giá trị tăng hứng thú & duy trì tập trung học IELTS lâu dài (×3) · **U** thẩm mỹ, độ chill, mượt mà 60 FPS trên iPhone `390×844` & PC (×2) · **K** kiến trúc theme/audio/ducking sạch & tương thích IceElse G7 (×2) · **H** tối ưu CPU/pin/precache/offline & dễ bảo trì (×1) · **R** ít rủi ro tụt FPS, rò AudioContext, vỡ contrast hay phá E2E (×2).

| Hướng | Mô tả 1 câu | G (×3) | U (×2) | K (×2) | H (×1) | R (×2) | Tổng (/50) |
|---|---|---:|---:|---:|---:|---:|---:|
| **Hướng 1 — Tối Giản CSS + WebAudio Thuần (0 Wallpaper, 0 File BGM)** | Chỉ đổi bảng màu CSS cho 4 chủ đề + tổng hợp toàn bộ nhạc/tiếng ồn bằng WebAudio synth 0 KB, không dùng ảnh nền hay nhạc Lofi/Phonk thu thật. | 3 | 3 | 4 | **5** | **5** | **38 / 50** |
| **Hướng 2 — Video Nền + Glassmorphism Toàn Màn Hình (Kiểu Lofi.co/LifeAt)** | Chạy video nền MP4/WebM 1080p lặp cho 4 chủ đề + `backdrop-filter: blur(16px)` cho mọi thẻ UI + phát nhạc dài từ R2. | 4 | 4 | 3 | 1 | 1 | **29 / 50** |
| **Hướng 3 — Sân Khấu & Trang Giấy + Playlist R2 `.m4a` (2 Đường PC/iOS) + Synth 0 KB + Governor v2 *(Chốt)*** | Bản 0 `standard + light` phẳng mặc định; 4 Không Gian dùng **thẻ đặc 100%**, **WebP `≤ 120 KB`** chỉ ở dải trên & lề desktop (mobile `/play/*` tắt ảnh nền) + **Ambient VFX 24–30fps tự đóng băng** + **Playlist 6–8 bài `.m4a` `-24 LUFS`** (tách đường iOS `<audio>` thuần vs PC `GainNode`) + **WebAudio Synth 0 KB** (Tiếng ồn êm / Nhịp rì rì tắt mặc định / Sóng biển) + **Auto-Ducking & Luật nhịp** + **Theme SFX** dưới Cổng Veto cứng. | **5** | **5** | **5** | **5** | 4 | **48 / 50** | <!-- peer-R2 -->

- **Chốt:** **Hướng 3 (`48/50`)** — kết hợp được độ "đã mắt, đã tai" của ảnh nghệ thuật & nhạc Lofi/Phonk/Biển thật (điều Hướng 1 không làm được) với độ mượt 60 FPS mát máy, pin trâu, 0 byte vào precache và `0` vỡ tương phản (khắc phục hoàn toàn điểm chết của Hướng 2).
- **Điều làm tôi đổi ý:** Nếu Bang **không muốn tải bất kỳ file wallpaper hay BGM `.m4a` nào lên Cloudflare R2** (muốn 100% chỉ nằm trong code Git duy nhất không bước `rclone sync`) — khi đó **Hướng 1** (CSS mesh + WebAudio synth 0 KB) chạy ngay không cần R2.

---

## 4. Đặc Tả Chi Tiết 5 Không Gian, Âm Thanh, VFX/SFX & Tối Ưu Toàn App

### 4.1 Ma Trận 5 Không Gian Học (`AtmosphereId`)

| Mã | Tên hiển thị (UI sạch) | Cảm hứng thẩm mỹ & Wallpaper (`R2 /vault/atmosphere/bg/` · `≤ 120 KB` WebP + CSS fallback) | Âm thanh (BGM `.m4a` 64kbps R2 `-24 LUFS` + WebAudio 0 KB) | Ambient VFX (chỉ Tier 2–3, tự pause khi đọc/gõ/cuộn) & Easing Vỏ | Profile SFX (dùng chung 1 `AudioContext`, `foleyMasterGain ≤ -1 dBFS`) |
|---|---|---|---|---|---|
| **`standard`** *(Mặc định — Bản 0)* | **Phòng thi** | Phẳng tuyệt đối (`light` mặc định, bo góc 4 px, `shadow-card: none`, viền `#E2E6EF`, giữ màu kỹ năng; `X1`/`?mode=exam` ép đơn sắc `#374151`); **0 ảnh nền**. | **Tắt hoàn toàn** (0 tải mạng, 0 CPU). | **Tắt hoàn toàn (`0` hạt ambient, `0` blur).** Vỏ `100/140/200 ms`, `cubic-bezier(0.2,0,0,1)`. Giữ Lexi & E0–E3 juice khi luyện hàng ngày (`X1` tắt sạch). | Giữ sprite cơ bản (`tap`/`correct`/`wrong`) ở luyện hàng ngày; tắt Foley trang trí; trong `X1` chỉ giữ `timeup`. |
| **`phonk`** *(Chủ đề 1)* | **Phonk** | Đêm Tokyo cao tốc ánh tím–đỏ sậm (`phonk-1..3.webp`, `L* ≤ 35`, thống nhất style); CSS fallback lưới đêm sâu + vầng sáng crimson mờ. | **Playlist 6–8 track Drift Phonk Instrumental (0 lời, 0 vocal chop)** × 1,5–2 phút (`-24 LUFS`, fade đầu/cuối sẵn). Hợp ôn nhanh (`V1/V2`); vào `R*/W*/N4` tự giảm `≤ 20%` (iOS: tắt lớp nhạc) + gợi ý Lofi. | Vỏ `120/180/300 ms`, `cubic-bezier(0.2,0.9,0.1,1)`. **12 / 8** vệt sáng ngang ở 12% mép trên/dưới (`30/24 fps`); hạt mừng `info` + `speaking` (`≤ 10`). | Click tách `2,2 kHz` (18 ms) + đúng quãng 5 + sub-bass `55 Hz` 90 ms khi combo ≥ 3 (`-20 LUFS`). |
| **`lofi`** *(Chủ đề 2)* | **Lofi đêm mưa** | Cửa sổ đêm mưa đèn bàn gỗ ấm (`lofi-1..3.webp`, nâu hổ phách); CSS fallback gỗ tối ấm + ánh đèn vàng. | **Playlist 6–8 track Lofi Instrumental (65–85 BPM, 0 lời)** trộn độc lập với **Tiếng nền mưa/quán** (`rain_library.m4a`, `warm_cafe.m4a` pre-crossfade `90–120s`, `-28 LUFS` + mưa WebAudio). | Vỏ `180/280/480 ms`, `cubic-bezier(0.3,0.7,0.2,1)`. **20 / 12** hạt mưa nghiêng 12° (`30/24 fps`); hạt mừng `info` + `writing` (`≤ 8`). | Gõ gỗ tam giác `660 Hz` (60 ms) + marimba quãng 3 + giấy `pageTurn` + combo ngũ cung. |
| **`brainwave`** *(Chủ đề 3)* | **Tiếng ồn êm** | Bầu trời đêm tối giản than chì (`brainwave-1..2.webp`); CSS fallback than chì dịu. *(Định vị: che tiếng ồn xung quanh.)* | **100% WebAudio Synth (`0 KB` tải, buffer crossfade sẵn — 0 `ScriptProcessorNode`!):** mặc định chỉ **Brown Noise**; chọn **Nâu · Hồng · Trắng**; mục **Nhịp rì rì · đang thử** (40 Hz / 10 Hz Binaural ↔ Isochronic) **mặc định TẮT** + công tắc **"Đang đeo tai nghe"**. | Vỏ `200/320/560 ms`, `cubic-bezier(0.4,0,0.2,1)`. `0` Canvas loop — chỉ vòng thở CSS thuần 8s (`opacity 0.05↔0.12`, tắt 100% khi `reduced-motion`); hạt mừng `info` (`≤ 6`). | Tắt âm chạm trang trí; đúng = chuông sine `880 Hz` (120 ms), sai = sine `330 Hz` (100 ms). |
| **`ocean`** *(Chủ đề 4)* | **Biển đêm** | Biển đêm ánh trăng khoáng đạt (`ocean-1..3.webp`); CSS fallback lam đại dương sâu + ánh trăng. | **2 lớp ambience CC0 lệch chu kỳ** (`97s` + `113s`, `-28 LUFS`, crossfade sẵn) + lớp **Sóng biển WebAudio LFO `8,3s` & `13,7s`** + tùy chọn lớp nhạc biển nhẹ (`-24 LUFS`). | Vỏ `180/300/520 ms`, `cubic-bezier(0.25,0.6,0.3,1)`. **14 / 8** đốm sáng nhấp nháy ở 15% mép trên (`30/24 fps`); hạt mừng `info` + `listening` (`≤ 8`). | Sine nhẹ `900 Hz` (40 ms) + giọt nước `1200→600 Hz` + giấy nhẹ `-3 dB` + combo ngũ cung. |

*(Nguyên tắc tách lớp chuyển động: **Phản hồi học** — đúng 220 ms, sai rung 300 ms, lật thẻ 180 ms, lún nút 60 ms — giữ **giống hệt nhau ở cả 5 không gian**; `--dur-*` & `--ease-out` theo không gian chỉ áp cho vỏ app: drawer, chuyển nền, hover.)*

#### Bảng Token Màu Định Hướng Chuẩn WCAG AA (`tokens.css` — 4 Họ Sắc Riêng Biệt · Kiểm Cứng Qua `scripts/qa/contrast.mjs`)
*(Ghi chú: đã tách 4 họ sắc riêng biệt theo `03-CLAUDE-DESIGN.md` §2.4 + thêm `--color-text-reading` đạt `13,4–14,3:1` trên `surface` cho bài đọc 900 chữ; mọi màu nhấn đạt `≥ 6,2:1` trên cả `bg`, `surface`, `surface-2`, chữ `on-accent` đạt `≥ 7,2:1`, viền `border` đạt `≥ 3,47:1` trên `surface-2`.)* <!-- peer-R2 -->

| Token | `phonk` (Tím đêm neon) | `lofi` (Nâu ấm hổ phách) | `brainwave` (Than chì cực quang) | `ocean` (Biển đêm sâu) |
|---|---|---|---|---|
| `--color-bg` | `#0B0914` | `#15110E` | `#0C0F12` | `#07131C` |
| `--color-surface` | `#141024` | `#1E1915` | `#14181C` | `#0D1E2C` |
| `--color-surface-2` | `#1E1834` | `#29221C` | `#1D2329` | `#142B3E` |
| `--color-border` | `#746B96` | `#8A7B6C` | `#6F7C86` | `#5E8099` |
| `--color-text` | `#F3EFFA` | `#F5EFE6` | `#E6ECEF` | `#EAF4F8` |
| `--color-text-reading` | `#E4DFEE` | `#E9E2D6` | `#D9E0E4` | `#DCE8EE` |
| `--color-text-dim` | `#B7AECB` | `#C2B6A8` | `#A9B4BB` | `#A1BECE` |
| `--color-text-faint` | `#9E93B8` | `#A89C8E` | `#929EA6` | `#8BAAC0` |
| `--color-vocab` | `#C084FC` | `#C9B8F5` | `#B4B9E8` | `#C4B5FD` |
| `--color-listening` | `#38BDF8` | `#8FD3C8` | `#8CCFDA` | `#38BDF8` |
| `--color-reading` | `#4ADE80` | `#9AD9A0` | `#9AD4B4` | `#5EEAD4` |
| `--color-writing` | `#FBBF24` | `#FCD34D` | `#E3D38A` | `#F6D58A` |
| `--color-speaking` | `#FF8AD1` | `#F2A0A8` | `#E5A9B4` | `#FFA9A0` |
| `--color-info` | `#6FE3FF` | `#F0A868` | `#8FE3C0` | `#5FD4E0` |
| `--color-correct` | `#4ADE80` | `#7BD88F` | `#7BD88F` | `#4ADE80` |
| `--color-wrong` | `#FF6B81` | `#F59B8E` | `#F0A0A0` | `#FCA5A5` |
| `--color-partial` | `#FACC15` | `#FCD34D` | `#FDE047` | `#FCD34D` |
| `--color-on-accent` | `#0B0914` | `#15110E` | `#0C0F12` | `#07131C` |
| `--color-border-strong` | `#8F85B2` | `#A39483` | `#8A98A2` | `#799DB7` |
| `--color-border-subtle` | `#241D3D` | `#332A22` | `#252C33` | `#1A354C` |
| `--color-boss-dim` | `#06050B` | `#0C0A08` | `#07090B` | `#040B11` |
| `--color-backdrop` | `rgba(6, 5, 11, 0.72)` | `rgba(12, 10, 8, 0.72)` | `rgba(7, 9, 11, 0.72)` | `rgba(4, 11, 17, 0.72)` |

*(Kỹ thuật sân khấu & trang giấy + tương phản cứng AA:
1. Trong `tokens.css`, `:root[data-atmosphere="standard"]` giữ `light` phẳng (`--radius-lg: 4px`, `--radius-md: 4px`, `--shadow-card: none` khi không phải dark/exam), còn 4 khối `:root[data-atmosphere="phonk"|"lofi"|"brainwave"|"ocean"]` đặt sau `[data-theme="exam"]` (specificity `(0,2,0)`), mọi màu token chính giữ nguyên **`#hex` tĩnh** và khai báo đủ cả `--color-text-reading`, 4 token mở rộng + `--shadow-*` + `--dur-*`/`--ease-out` vỏ. Bốn chế độ giấy đọc `.reading-prose[data-paper]` vẫn thắng màu không gian trong phạm vi bài đọc.
2. Nền `var(--color-bg)` đặt trên `html`, còn `body` (khi `[data-atmosphere]:not([data-atmosphere="standard"])`) và wrapper ngoài ở `App.tsx:123,149` & `PlayScreen.tsx:206` phải bỏ `backgroundColor: 'var(--color-bg)'` đặc (trừ `X1ExamRoom` & `/legacy`), với `#root { isolation: isolate; }`. **Thẻ & mọi bề mặt đọc (`--color-surface`) giữ đặc 100%** (bỏ thẻ đục 94%); lớp `<AtmosphereBackdrop>` (`position: fixed; z-index: -2`) chỉ lộ ảnh qua scrim theo vùng: dải trên `0–220 px` (`72% → 90% → 100%` để giữ cả `text-dim` ≥ 4.5:1) và lề desktop `≥ 1024 px` (`65% → 92%`); màn `/play/*` trên mobile tắt ảnh nền (chỉ dùng `--color-bg` đặc).)* <!-- peer-R2 -->

---

### 4.2 Kiến Trúc Âm Thanh Không Khựng & Auto-Ducking (`src/core/audio/`)

1. **`bgmEngine.ts` (2-Deck Playlist `.m4a` — Tách 2 Đường PC vs iOS Safari):**
   - **Phát hiện khả năng điều chỉnh âm lượng phần mềm bằng feature test** (`const a = new Audio(); a.volume = 0.5; canSoftwareVolume = a.volume === 0.5` — không dò User-Agent!):
     - **Đường PC / Android (`canSoftwareVolume === true`):** Giữ **2 thẻ `<audio>` cố định** (`crossOrigin = 'anonymous'` đặt trước `src` cùng origin `/vault/atmosphere/`) đấu **`MediaElementAudioSourceNode` → `GainNode` → `masterBgmGain`** trên `sfxEngine.getSharedAudioContext()` (tạo `createMediaElementSource` đúng 1 lần trọn đời/element). Thanh trượt 0–100% ánh xạ `0..1,5` gain (mặc định `45%`), crossfade `1,2s` (khi tự chuyển bài) / `600 ms` (khi bấm ⏮⏭), ducking `12%` & Pomodoro fade-out `3s`.
     - **Đường iOS / iPadOS (`canSoftwareVolume === false`):** Phát BGM & file ambience bằng **2 thẻ `<audio>` thuần (KHÔNG nối `MediaElementAudioSourceNode`)** để tránh lỗi WebKit 291892 câm/treo `AudioContext` khi về từ nền và giữ Media Session màn hình khóa ổn định. Toàn bộ BGM encode ở **`-24 LUFS`** (`≤ -1,5 dBTP`, nướng sẵn `1,5s` fade-in / `2,5s` fade-out), file ambience ở **`-28 LUFS`** (90–120s crossfade đầu–cuối sẵn); người dùng chỉnh âm lượng bằng nút cứng iPhone, UI trên iOS ẩn thanh trượt âm lượng nhạc và thay bằng công tắc **Bật/Tắt từng lớp + ⏮⏭ + câu `"Dùng nút âm lượng máy"`**.
   - **Playlist & Buffer:** Mỗi không gian nhạc có 6–8 bài (`1,5–3 phút`, AAC-LC 64 kbps), phát xáo trộn không lặp liền kề; **chỉ stream bài đang phát + prefetch bài kế khi còn 20s** (tuyệt đối không `decodeAudioData` BGM để tránh ~21 MB RAM/phút stereo). Dùng `warmTrackToCache(url)` (`fetch` không `Range`) cho bài đang phát để SW lưu `200 OK` offline. Gắn **1 thẻ `<audio>` chủ / Media Session API** (gọi `.load()` chỉ khi người dùng bấm Dừng hẳn trên Safari, không gọi khi tạm nghỉ/duck).
   - **Audio Session (`C-AT-09`):** Chỉ SFX đang bật → `navigator.audioSession.type = 'ambient'` (trộn với Spotify, tuân cần gạt im lặng); có BGM, `ambientSynth` hoặc `trackPlayer` (`L1/L2`) phát → `'playback'`; tuyệt đối không dùng `'transient'`. Đặt `Howler.autoSuspend = false` khi BGM/noise đang chạy (`C-AT-17`). <!-- peer-R2 -->
2. **`ambientSynth.ts` (Bộ Tổng Hợp WebAudio 0 KB — Dùng Chung 1 `AudioContext`):**
   - Dùng chung **`sfxEngine.getSharedAudioContext()`** qua 1 hàm `ensureRunning()` chung xử lý cả `'suspended'` và `'interrupted'` (`C-AT-17`). Nếu trên iOS `visibilitychange → visible` mà sau 500 ms `ctx.state !== 'running'` (hoặc `currentTime` đứng im do WebKit 291892), thử `suspend() → resume()`, vẫn không chạy thì hiện chip 1 chạm **"Chạm để nghe tiếp"**.
   - Sinh trực tiếp không dùng `ScriptProcessorNode` (dùng **AudioBuffer 10–20s dựng sẵn có crossfade mối nối** để triệt tiêu bước nhảy bộ lọc):
     - **Nâu (Brown)** · **Hồng (Pink, hệ số Paul Kellet 7 bậc)** · **Trắng (White, lọc cao tần 4 kHz)**. Mặc định chỉ bật **Nâu**.
     - **Nhịp rì rì · đang thử (`40 Hz` / `10 Hz`) — MẶC ĐỊNH TẮT:** Công tắc *"Đang đeo tai nghe"* chuyển giữa Binaural (`StereoPannerNode(-1/+1)` 200 & 240/210 Hz) và Isochronic mềm, mọi đổi tần số/gain dùng `setTargetAtTime`/ramp để không "tách" (`0` hứa hẹn tăng tập trung).
     - **Lớp Sóng Biển Hữu Cơ & Mưa Dự Phòng:** Pink Noise qua `BiquadFilter(bandpass)` điều biến bởi 2 LFO `8,3s` + `13,7s`. <!-- peer-R2 -->
3. **`duckingCoordinator.ts` (Điều Phối Giảm Âm Tự Động & Luật Nhịp Đọc/Viết):**
   - Xuất API `acquireAudioPriority(reason: 'listening' | 'speaking_mic' | 'vocab_tts' | 'exam')` trả về `release()`.
   - Gắn vào: `trackPlayer.ts` (`listening`), `recorder.ts` (`speaking_mic`: gọi **trước** `getUserMedia` → đưa Gain về `0%` ≤ 80 ms + `pause()` `<audio>` BGM; luôn `release()` trong `catch`/`stop`/`cancel`/`dispose`), `X1ExamRoom` & `PlayScreen` (`exam`: bật **cờ `examLock` tạm thời** trong `AtmosphereProvider` để ép Bản 0 mà **không ghi đè** lựa chọn không gian đã lưu của Bang!), `V1DailyRun.tsx:857` & `N4InputGarden.tsx:347` (`vocab_tts`: trên PC hạ BGM còn `12%` và hồi sau `400 ms`; trên iOS không `pause()` cắt ngang mỗi thẻ 0,8s vì BGM `-24 LUFS` đã thấp hơn `-16 LUFS` 8 dB — hoặc `el.muted` ngắn; luôn `release()` khi unmount/dừng).
   - **Luật nhịp ở `R1/R2/R3/W1/W2/N4` (`C-AT-02` + `C-AT-15`):** tự hạ trần BGM `≤ 20%` trên PC (trên iOS: tạm dừng lớp nhạc, giữ lớp tiếng nền nếu đang bật); nếu đang chọn Phonk, hiện 1 dòng gợi ý nhẹ không chặn *"Bài đọc dài nè — đổi sang Lofi êm hơn?"* (`CLS = 0`).
   - Công tắc **"Qua tab khác vẫn phát"** mặc định **TẮT** (`C-AT-07`); khi ẩn tab mà công tắc tắt thì tự `pause()` sạch. <!-- peer-R2 -->

---

### 4.3 Hệ Thống Nâng Cấp UI/UX, Animation, Asset, VFX, SFX & Optimize Toàn Cục

1. **Performance Governor v2 (`src/design/fx/fxTier.ts` mở rộng):**
   - Bổ sung 4 trường vào `FxTierCapabilities`:
     - `allowAtmosphereWallpaper: boolean` (`false` ở `exam`, `true` ở `low..full`)
     - `allowAmbientCanvas: boolean` (`true` ở `medium`/`full`, `false` ở `exam`/`reduced`/`low`)
     - `ambientFpsCap: number` (`0` ở `exam`/`reduced`/`low`, `24` ở `medium`, `30` ở `full`)
     - `ambientDprCap: number` (`1.0` ở mọi tier — tiết kiệm 4–9× diện tích vẽ pixel cho nền ambient!)
   - **Bộ Tự Đóng Băng Thông Minh (`AmbientPauseController`):** Tự động tạm dừng vòng `requestAnimationFrame` của Ambient Canvas (giữ khung hình tĩnh hiện tại, **0% CPU/GPU**) trong 5 tình huống:
     1. Người dùng đang cuộn trang (`scroll`, mở lại sau `180 ms` dừng cuộn).
     2. Đang focus trong `<input>` / `<textarea>` / `[contenteditable]` (khi gõ bài luận `W1`, điền từ `L2/R3`, gõ flashcard).
     3. Đang ở chế độ đọc đoạn văn dài (`ReadingPassage` / `N4` active reading).
     4. Tab trình duyệt ẩn (`document.visibilityState === 'hidden'`).
     5. `reportFrameSample` ghi nhận tụt khung hình (`FPS < 55`) hoặc người dùng bật công tắc **"Chế độ Siêu Mượt (Tắt VFX)"**.
2. **Tối Ưu Toàn Cục (`Optimize`):**
   - Áp dụng CSS `.cv-auto` (`content-visibility: auto; contain-intrinsic-size: auto 160px`) **có chọn lọc** cho danh sách thẻ bài đọc dài ở `N4InputGarden` (`60–320` bài) và các khối lịch sử/huy hiệu dưới nếp gấp ở `StatsScreen` (chưa chạm `VocabStudioScreen` vì chưa có trong repo, và **không** gắn vào `HubScreen` vốn chỉ có 18 thẻ & đang được `exam-and-planner.spec.ts` kiểm hiển thị trực tiếp badge ở cuối trang, cấm gắn vào `ReadingPassage`) → giảm thời gian layout/paint mà không làm nhảy thanh cuộn!
   - Ảnh nền wallpaper **`.webp`** (`wallpaper-pc.webp` `1920×1080` `≤ 120 KB`, `wallpaper-mobile.webp` `900×1600` `≤ 65 KB`) luôn giải mã trước bằng `await img.decode()` rồi mới cross-fade `opacity 0 → 1` (`320 ms`, `CLS = 0.00`).
   - Đệm riêng CacheStorage **`lexicon-atmosphere`** trong `vite.config.ts`: **bắt buộc đặt rule TRƯỚC `lexicon-vault-shards` và `lexicon-audio`** (vì `lexicon-audio` tại dòng 228-230 đang khớp `/vault/*.m4a`), khớp `url.pathname.includes('/vault/atmosphere/') && /\.(webp|m4a|mp3|json)$/.test(url.pathname)` (`CacheFirst`, `statuses: [200]`, chặn `text/html`, `rangeRequests: true`, `maxEntries: 40`, `purgeOnQuotaError: true` ≈ trần `≤ 25 MB`), **0 byte vào precache PWA**! <!-- peer-R1 -->
3. **Nâng Cấp UI/UX & Theme-Aware Animation/VFX/SFX:**
   - **Nút Không gian `44×44` (`AtmospherePill`) & `AtmosphereDrawer`:** Không phá 4 tab đáy `App.tsx`; mobile đặt 1 nút icon `44×44` ở ngoài cùng bên phải Header (5 trạng thái hình: vuông rỗng Bản 0 / icon riêng không gian / 3 vạch sóng `--color-info` khi phát / ▶+chấm khi bị chặn / 3 vạch thấp 4 px opacity 0,5 khi đang nhường tiếng); desktop là hàng 44 px trên thẻ chuỗi ngày/điểm. Drawer: mobile = tấm đáy `max-h-[78dvh]` cuộn mượt; **desktop = tấm phải 360 px không lớp phủ tối** để đổi không gian là thấy nền đổi ngay (`Esc`/bấm ngoài để đóng; đổi không gian **không đóng drawer**). Thứ tự khối cố định: chọn 5 không gian (`role="radio"`, `data-atmosphere={id}`) → điều khiển bài (hoặc 3 chip `Nâu · Hồng · Trắng` ở Tiếng ồn êm) → thanh trượt Nhạc/Tiếng nền (iOS: công tắc bật/tắt lớp + câu `"Dùng nút âm lượng máy"`) & *"Đang đeo tai nghe"* → Hẹn tắt nhạc (`Không hẹn · 25 phút · 50 phút`) → Ảnh nền (`1..3` + `Không ảnh`) → *"Siêu mượt"*.
   - **Nâng cấp VFX (`src/design/fx/emit.ts` & `celebrate.ts`):** Bổ sung `--color-listening` vào bảng màu đọc động từ CSS variables của Không Gian đang chọn (`celebrate.ts` tự lấy palette từ `emit.ts` khi không truyền `colors`). Tôn trọng tuyệt đối `prefers-reduced-motion` (`e2e/motion.spec.ts`: `0` animation lặp vô hạn & `0` `transform`, kể cả `.atmosphere-breathe-ring`!) và tắt ambient hạt ở Bản 0 (vẫn giữ E0–E3 juice khi luyện hàng ngày).
   - **Nâng cấp SFX (`sfx.ts`):** Bổ sung `foleyMasterGain` (`≤ -1 dBFS`, `-22 LUFS`) + `setAtmosphereProfile(id)` tổng hợp **0 KB trên WebAudio** (thông số tần số/thời lượng theo bảng §4.1) kết hợp sprite sẵn có (`assets/sfx/sfx.webm|mp3`), tách rõ `syncAudioSession()` (`'ambient'` vs `'playback'`), giữ nguyên `0` rò file R2 mới và `0` chạm precache!
   - **Cải thiện độ bóng bẩy UI & Đồng bộ thông số chuyển động (`03-CLAUDE-DESIGN.md` §3):** Thống nhất `docs/10-MOTION-AND-SOUND.md` về đúng nguồn `tokens.css`/`motion.ts` (`160/240/400 ms`, `cubic-bezier(0.2, 0.8, 0.2, 1)`), chuyển màn ở vỏ `App.tsx` mượt `160 ms` (`opacity` + `translateY(8px)`, tắt ở `/play/*` & `/exam` & `reduced-motion`), dùng chữ tiếng Việt sạch theo `tuoi-teen` (kể cả viết gọn banner bộ nhớ ở `App.tsx` ≤ 70 ký tự). <!-- peer-R2 -->

---

## 5. Ma Trận Đầy Đủ 8 Trạng Thái Giao Diện (`/brainstorm` §6)

| Trạng thái | Hành vi & Hiển thị bắt buộc |
|---|---|
| **1. Mặc định / Trống (Bản 0 — Lần đầu mở app)** | `data-atmosphere="standard"` + `data-theme="light"` phẳng sạch (`4px` radius, không bóng đổ, 0 wallpaper, 0 BGM, 0 ambient VFX); nút Không gian là hình vuông rỗng nét 1,5 px. |
| **2. Tải lần đầu (Hydration 0 FOUC)** | Nạp đồng bộ script khởi tạo hợp chuẩn CSP `script-src 'self'` (file `public/theme-boot.js` đặt trong `<head>` hoặc hash sha256 trong `vite.config.ts`, **không** viết inline script thô bị CSP chặn!) đọc `localStorage['lexicon:atmosphere']` & `localStorage['lexicon:theme']` để gắn thuộc tính & `theme-color` trước paint đầu tiên (`CLS = 0`). |
| **3. Đang chuyển không gian / Đang tải BGM & Wallpaper từ R2** | Bảng màu CSS & lớp CSS mesh fallback đổi tức thì trong **`< 16 ms`**; ảnh nền WebP giải mã ngầm (`img.decode()`) rồi cross-fade `320 ms` (`CLS = 0`); nút Play hiện spinner nhỏ trong lúc stream bài đầu (`< 1s`), còn WebAudio Tiếng ồn êm phát **ngay lập tức `0 ms`**! |
| **4. Thành công (Đang phát & Tương tác)** | 3 vạch sóng `--color-info` trên nút Không gian báo đang phát; khi đang nhường bài nghe chuyển thành 3 vạch thấp 4 px opacity 0,5; tự tắt sạch khi thu mic hoặc vào `X1` (qua `examLock` tạm thời, không xóa lựa chọn đã lưu). |
| **5. Lỗi tải R2 / Chặn Autoplay Safari iOS** | (a) R2 chưa upload hoặc mất kết nối: giữ lớp CSS mesh (không ảnh vỡ!), BGM báo nhẹ *"Nhạc chưa tải được, nghe mưa đỡ nha"* và chuyển sang mưa WebAudio 0 KB; (b) Bị chặn autoplay sau reload hoặc kẹt WebKit 291892 sau 500 ms: hiện chip 1 chạm *"Chạm để nghe tiếp"* (chạm = phát tiếp, không mở drawer). |
| **6. Ngoại tuyến (Offline)** | Mọi ảnh + track đã phát/làm ấm nằm trong `lexicon-atmosphere` CacheStorage → chạy offline 100%; Tiếng ồn êm & Mưa/Sóng WebAudio chạy offline **ngay cả khi chưa từng có mạng!** |
| **7. Máy yếu / Pin yếu / Tụt FPS (`< 55 FPS`)** | `fxTier.ts` tự hạ xuống `low` (`allowAmbientCanvas = false`), giữ màu + ảnh tĩnh + BGM mượt, hiện dòng nhẹ trong Drawer *"Máy hơi nóng, mình tắt bớt hiệu ứng nha"*. Nếu bộ nhớ trình duyệt `≥ 80%` → cả banner ở `App.tsx` lẫn Drawer/Cài đặt đều cho bấm *"Dọn ảnh với nhạc đã tải"* (xóa `lexicon-atmosphere`, không đụng dữ liệu học!). |
| **8. Mobile `360/375/390px`, Màn gập & `prefers-reduced-motion`** | Drawer mở dạng Bottom Sheet (`max-h-[78dvh]`, `safe-area-inset-bottom`, `0 px` tràn ngang, mọi nút & thanh trượt `≥ 44px`); màn luyện `/play/*` trên mobile tắt ảnh nền; nếu bật `prefers-reduced-motion`, tắt 100% Ambient Canvas, vòng thở & animation dịch/scale (`e2e/motion.spec.ts` `0` infinite / `0` transform). | <!-- peer-R2 -->
