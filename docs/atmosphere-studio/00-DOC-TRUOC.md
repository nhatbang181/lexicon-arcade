# 00 · ĐỌC TRƯỚC — IceElse Atmosphere Studio (5 Không Gian Học · BGM Loop · VFX/SFX · Nâng Cấp UI/UX & Tối Ưu)

> `Tầng: L — vì thiết kế hệ thống Không Gian Học & Âm Nhạc toàn cục (Bản 0 Chuẩn Thi mặc định + 4 Không Gian Phonk / Chill Lofi / Sóng Não & Tiếng Ồn Trắng / Biển & Gió), xây BGM Gapless Engine + Bộ Tổng Hợp WebAudio 0 KB + Auto-Ducking Coordinator + Ambient Canvas Governor v2 + Nâng cấp UI/UX, Animation, Asset, VFX/SFX và Tối ưu hiệu năng toàn app D:\English (iceelse.pages.dev); > 20 file, chạm ThemeProvider, AudioProvider, tokens.css, fxTier.ts, sfx.ts, App.tsx, contrast.mjs và R2 /vault/atmosphere/*.`
>
> **Phạm vi & Vị trí:** Phân hệ nâng cấp trực tiếp cho **`D:\English` (IceElse · `iceelse.pages.dev`)** sau Cổng `G7` (`9.35/10`), **chạy song song hoặc kế tiếp độc lập** với `docs/vocab-studio/`. Kho tài nguyên nặng (wallpaper nén & BGM `.m4a`) nằm ngoài Git tại `D:\English-assets\atmosphere\` và phục vụ riêng tư từ Cloudflare R2 `/vault/atmosphere/*` (0 đồng, không làm phình PWA precache `≤ 1.500 KiB`).
>
> **⚠ Nguồn sự thật (27/11/2026, sau vòng peer cuối):** `01-SPEC`, `02-LUAT`, `03-PLAN` đã được áp các vá `C-AT-01..17` của Claude (Gemini Hydrogen sửa lại vài vá, đánh dấu `<!-- peer-R2 -->`) — **3 file này là đủ để code**. Lý do từng vá: [`peer/CLAUDE-R1-REVIEW.md`](peer/CLAUDE-R1-REVIEW.md) + [`peer/vong2/PEER-R1-REPLY.md`](peer/vong2/PEER-R1-REPLY.md); 2 file lý do lệch nhau thì bản `vong2` thắng. **Không chạy song song với `docs/vocab-studio/`** (chỉ `r-a1-asset-hunt` ngoài Git được chạy song song). Bản 0 = `standard` + `light` (chờ Bang xác nhận).

---

## 1. Bản Đồ Bộ Tài Liệu (Thứ Tự Đọc Cho `/dieu-phoi`)

| # | File | Vai trò | Ai đọc |
|---|---|---|---|
| 1 | [`nghien-cuu/00-NGHIEN-CUU-4-KENH.md`](nghien-cuu/00-NGHIEN-CUU-4-KENH.md) | Research 4 kênh: benchmark SOTA (*Lofi.co, LifeAt, Flocus, Moodist, Brain.fm, Monkeytype*), khoa học âm thanh học tập (*Instrumental vs Lyrics, Brown/Pink/White Noise, 40 Hz Gamma & 10 Hz Alpha*), kỹ thuật gapless `.m4a` Safari iOS, bẫy GPU `backdrop-filter` + Canvas, nguồn asset miễn phí, nỗi đau thật trên Reddit và chuẩn Design WCAG AA cho 5 Không Gian. | Nhạc trưởng, Reviewer, khi đối chiếu lý do thiết kế. |
| 2 | [`01-SPEC-ATMOSPHERE-STUDIO.md`](01-SPEC-ATMOSPHERE-STUDIO.md) | **Nguồn sự thật sản phẩm & kỹ thuật:** Bảng phản biện §2, Bảng chấm đa hướng §3, đặc tả **5 Không Gian** (bảng màu hex WCAG AA, wallpaper, BGM loop / WebAudio synth, VFX, SFX), **Audio Ducking Coordinator**, **Performance Governor v2**, nâng cấp UI/UX/Animation/Optimize toàn cục và đủ **8 trạng thái UI**. | Mọi vai (`builder`, `reviewer`, `fixer`). |
| 3 | [`02-LUAT-BAY-VA-CONG-DO.md`](02-LUAT-BAY-VA-CONG-DO.md) | **12 Bất biến cứng (`INV-AT-01..12`)**, Anti-patterns, **15 Bẫy kỹ thuật thực chiến (`BA-01..15`)**, ranh giới riêng tư/bản quyền Private và **5 cổng đo được (`GA0 → GA4`)**. | Mọi vai (đặc biệt khi dựng Gói Ngữ Cảnh và chấm cổng). |
| 4 | [`03-PLAN-DIEU-PHOI.md`](03-PLAN-DIEU-PHOI.md) | **Kế hoạch `/dieu-phoi` 3 Mốc · 4 Chặng (`A1 → A4`)**: cây luồng, 2 làn worktree cô lập (`AT-A`/`AT-B`), port riêng, ranh giới file 0 đụng độ, TDD trước, phân vai model (`Neon medium/high` implement, `Carbon/Hydrogen` kiểm cổng). | Nhạc trưởng & Worker thực thi. |
| 5 | [`peer/`](peer/) | Hồ sơ kiểm chéo đối lập (`PEER-R1-REQUEST.md`, `PEER-R1-REPLY.md`). | Nhạc trưởng trước khi trình Bang duyệt. |

---

## 2. Tóm Tắt 7 Quyết Định Cốt Lõi Sẽ Ghi Vào `DECISIONS.md` (`D-AT-01..07`) Sau Khi Bang Duyệt

1. **`D-AT-01` (Bản 0 Chuẩn Phòng Thi Làm Mặc Định — Kiến Trúc 2 Trục `data-theme` × `data-atmosphere`):**
   - Giữ nguyên trục `data-theme = 'exam' | 'light' | 'dark'` để tương thích 100% với `e2e/a11y.spec.ts` và `X1 Exam Room`, đồng thời mở trục **`data-atmosphere = 'standard' | 'phonk' | 'lofi' | 'brainwave' | 'ocean'`**.
   - **Mặc định khi người dùng mới vào app = Bản 0 (`atmosphere: 'standard'` + `data-theme="light"`, giao diện giấy trắng phẳng sạch chuẩn web thi máy tính — `0` wallpaper, `0` BGM, `0` VFX ambient, `0%` GPU nhàn rỗi, tốc độ phản hồi tối đa — nhưng vẫn giữ màu nhận diện 4 kỹ năng ở `Today/Hub/Stats`; riêng `X1 Exam Room` & `?mode=exam` mới ép đơn sắc `data-theme="exam"` `#374151`; Bang vẫn đổi được `light / dark / exam` tùy ý ở Bản 0).** Do `ThemeProvider.tsx` hiện chưa lưu `localStorage` và đang tự gắn `data-mode="exam"` khi `theme === 'exam'`, cần lưu `localStorage['lexicon:theme']`, chỉ gắn `data-mode="exam"` lên `<html>` khi `atmosphere === 'standard'` và `theme === 'exam'`, đồng thời dùng selector specificity cao hơn (`:root[data-atmosphere="..."]`) trong `tokens.css` để 4 Không Gian mới không bị `[data-mode="exam"]` đè màu trắng/xám. Chạm 1 nút trên thanh công cụ để chuyển mượt sang 1 trong 4 Không Gian sống động bất cứ lúc nào. <!-- peer-R1 + lead-lock -->
2. **`D-AT-02` (Tối Ưu Ưu Tiên Hơn Hiệu Ứng — Performance Governor v2 & Cổng Veto 60 FPS):**
   - **Cấm tuyệt đối video MP4/GIF nền** (gây nóng máy, tốn 20–40 MB & tụt pin). Dùng **kiến trúc nền 3 lớp siêu nhẹ**: Ảnh nghệ thuật **WebP** nén sâu (`≤ 120 KB` PC / `≤ 65 KB` mobile, tải lười từ R2 — dùng `.webp` thay `.avif` vì `functions/vault/[[path]].ts:52-68` đã map `image/webp` và chưa map `.avif`, fallback CSS mesh 0 KB) + Lớp phủ đọc chuẩn WCAG AA + Lớp Ambient VFX tự đóng băng (`pause`) ngay khi đang cuộn, đang gõ phím, đang đọc đoạn văn dài, khi ẩn tab (`document.hidden`), hoặc khi FPS `< 55`!
   - **Cấm `backdrop-filter: blur()` trên danh sách cuộn hay card đè lên Canvas động** (chống tụt khung hình chết người trên Safari iOS); tối đa `blur(8px)` trên thanh mini-player tĩnh ở Tier 3 PC. Ngoài ra, wrapper ngoài ở `App.tsx:123,149` & `PlayScreen.tsx:206` phải bỏ `backgroundColor: 'var(--color-bg)'` đặc (chuyển nền gốc lên `html`) để không che mất lớp nền `z-index: -2` khi bật Không Gian. <!-- peer-R1 -->
3. **`D-AT-03` (100% Instrumental Không Lời & Gapless `.m4a` R2 + WebAudio Synth 0 KB):**
   - Mọi bản BGM Phonk & Chill Lofi bắt buộc là **Instrumental (không có giọng hát)** để không phá *Phonological Loop* khi luyện Reading/Writing IELTS.
   - Đóng gói loop bằng **`.m4a` (AAC-LC 64 kbps stereo, 45–60s ≈ 360–480 KB/track, cắt sạch encoder padding + crossfade A/B 1,2 giây)** phục vụ từ R2 `/vault/atmosphere/bgm/` (tương thích 100% cả Chrome PC lẫn Safari iOS, **0 KB vào PWA precache**, trần cache LRU riêng **`≤ 25 MB` / `≤ 40` mục**). **Quan trọng cho iOS Safari:** vì `HTMLAudioElement.volume` trên iOS là **read-only (`1.0`)**, `bgmEngine.ts` bắt buộc đi qua `MediaElementAudioSourceNode` + `GainNode` trên `AudioContext` dùng chung (đặt `crossOrigin="anonymous"` trước `src`, tái dùng 2 `<audio>` cố định, làm ấm cache `200 OK` không kèm `Range` để SW cache được cho offline).
   - Toàn bộ **Không gian Sóng Não & Tiếng Ồn Trắng** (Brown / Pink / White Noise + 40 Hz Gamma / 10 Hz Alpha Binaural cho tai nghe / Isochronic mềm cho loa ngoài) + lớp **Mưa & Sóng biển hữu cơ** tổng hợp **100% bằng WebAudio (`0 KB` tải, 0 mối nối loop, vô hạn biến thiên!)** dùng **chung duy nhất 1 `AudioContext` của Howler/sfxEngine** (`0` rò `AudioContext`). <!-- peer-R1 -->
4. **`D-AT-04` (Audio Ducking Coordinator & Khóa Cứng Phòng Thi `X1`):**
   - Vào **`X1 Exam Room`** (hoặc bất kỳ chế độ `?mode=exam`) → tự động ép về Bản 0 (`0` BGM, `0` wallpaper, `0` VFX).
   - Khi `trackPlayer` phát bài Nghe (`L1/L2`), bài Nói (`S1/S2/N5`), phát âm từ vựng (`V1DailyRun.tsx:857` / `N4InputGarden.tsx:347` / `Vocab`), hoặc **mic đang thu âm (`recorder.ts`)** → tự động **Auto-Duck**: hạ `0–12%` khi phát audio học trong `250 ms` và hồi mượt sau `400 ms`; khi thu mic (`speaking_mic`), vừa đưa gain về `0%` trong `≤ 80 ms` vừa **`pause()` `<audio>` BGM** trước `getUserMedia` để không lọt nhạc vào `.m4a` và không xung đột `navigator.audioSession` trên iOS. <!-- peer-R1 -->
5. **`D-AT-05` (Theme-Aware VFX & SFX Nhẹ Nhưng Có Dấu Ấn):**
   - Nâng cấp `src/design/fx/emit.ts` & `celebrate.ts` (nơi thật sự đọc token màu cho `fxCanvas.ts`) và `sfx.ts`: mỗi Không Gian đọc bảng màu hạt từ CSS variables (`--color-vocab`, `--color-listening`, `--color-speaking`, `--color-writing`) và profile âm sắc SFX tổng hợp **0 KB WebAudio** qua `sfxEngine.setAtmosphereProfile(id)` kết hợp sprite sẵn có (`assets/sfx/sfx.webm|mp3`, không cần tải thêm file sprite mới từ R2), tự tắt 100% ở Bản 0 và `prefers-reduced-motion`. <!-- peer-R1 -->
6. **`D-AT-06` (Nâng Cấp UI/UX, Animation & Optimize Toàn Cục):**
   - Nâng độ mượt cảm nhận toàn app: `content-visibility: auto; contain-intrinsic-size: auto 160px` cho danh sách bài/mục dài (`N4InputGarden`, khối dưới nếp gấp `StatsScreen`; không gắn vào `HubScreen` chỉ có 18 thẻ để tránh lệch đo E2E hay nhảy thanh cuộn), `img.decode()` ngoài luồng trước khi cross-fade nền (`CLS = 0`), micro-interaction tactile đồng nhất, và **Atmosphere Studio Drawer** 1 chạm (đổi không gian, trộn BGM + tiếng môi trường, đổi wallpaper 1–3 hoặc tắt ảnh, nút *"Siêu mượt · Tắt VFX"*, hẹn giờ tắt nhạc Pomodoro 25/50p). <!-- peer-R1 -->
7. **`D-AT-07` (Kiểm Cứng Tương Phản WCAG AA Trên Tất Cả 7 Bảng Màu):**
   - Mở rộng `scripts/qa/contrast.mjs` (đổi danh sách mặc định từ `dark,light,exam` sang đủ **7 bảng màu** `dark,light,exam,phonk,lofi,brainwave,ocean`, fail-fast nếu selector khớp `< 15` token và kiểm thêm `--color-on-accent`) — bắt buộc `0` cặp dưới ngưỡng `4.5:1` (chữ) và `3.0:1` (viền/icon). <!-- peer-R1 -->

---

## 3. Tương Thích Với `D:\English` Hiện Hành & `docs/vocab-studio/`

- **Không chạm 4 tab đáy** của `App.tsx:25-50`; nút mở **Atmosphere Studio** đặt gọn 1 chạm trên thanh Sidebar Desktop & Header Mobile (chỉ 1 icon tròn `44×44px` có sóng nhạc nhỏ khi đang phát).
- **Không chạm bảng Dexie** (`version` giữ nguyên!): cấu hình Atmosphere/BGM lưu gọn trong `db.kv['atmosphere_prefs']` + đồng bộ `localStorage['lexicon:atmosphere']` để vẽ đúng màu nền tức thì từ millisecond 0 trước khi React hydrate (chống chớp FOUC!).
- **Tích hợp mượt với `docs/vocab-studio/`:** Nếu triển khai cả 2 phân hệ, màn `/vocab` & `/vocab/study` tự động kế thừa 100% hệ `data-atmosphere`, wallpaper, BGM & Auto-Ducking khi bấm loa phát âm từ vựng Mỹ mà không cần viết thêm dòng code nối nào!
