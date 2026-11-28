# 08 · LUẬT · BẪY · CỔNG ĐO — Skin Studio

> Mọi worker đọc qua GÓI NGỮ CẢNH (chép nguyên văn mã cần dùng). Mã: `INV-SK-*` bất biến cứng · `AP-*` anti-pattern · `BA-SK-*` bẫy · `GS*` cổng. Luật `AGENTS.md` §2–§8 vẫn áp dụng.

## 1. Bất biến cứng (vi phạm = CHẶN)

| Mã | Bất biến | Cách kiểm |
|---|---|---|
| INV-SK-01 | Game (`src/games/**`, `src/features/**`) **không import** `src/skins/**`; chỉ dùng `useSkin()`, `juice()`, `reportAnswer()`, primitive `src/design/**` | `qa:skin-contract` grep import |
| INV-SK-02 | `src/skins/*/` (trừ `slots/`), `src/design/juice/resolve.ts`, `governor.ts`, `src/core/gamification/{judgement,sessionScore,rank}.ts`, `src/core/audio/{beatClock,sfxBank}.ts` **thuần**: không React, không DOM, có Vitest | `qa:skin-contract` + coverage ≥ 90% dòng cho các file này |
| INV-SK-03 | Mọi skin khai báo đủ token bắt buộc (`02` §2.1–2.2) và đủ 30 `JuiceEvent` (thiếu → rơi `DEFAULT_JUICE`, nhưng `skin-contract` cảnh báo nếu skin thiếu > 5 event "lõi": `ui.tap, card.select, answer.perfect, answer.miss, combo.milestone, session.rank, route.enter`) | `qa:skin-contract` |
| INV-SK-04 | 0 hex/rgba trong TS/TSX (giữ `qa:colors = 0`); màu chỉ ở `tokens.css` + `src/skins/*/skin.css` (cho phép `skin.css` khai báo màu **chỉ** qua token đã định nghĩa trong tokens.css) | `qa:colors` (mở rộng quét `skin.css`) |
| INV-SK-05 | Điểm phiên / judgement / rank **không** ghi vào SRS/FSRS, band, XP, Dexie bảng học | unit test + grep `sessionScore` chỉ được import ở shell/recap |
| INV-SK-06 | Không có thời gian/nhịp nào ảnh hưởng điểm hay judgement | unit test `judgement.ts` (bảng `02` §5.4) |
| INV-SK-07 | Calm zone (`[data-ui="passage"]`, ô viết, transcript, `examLock`): 0 animation vô hạn, 0 hạt chồng lên vùng chữ, 0 nhịp, 0 tilt | `qa:calm-zone` (e2e: đếm `getAnimations()` trong vùng = 0; canvas hạt không giao bbox vùng) |
| INV-SK-08 | Không animation nào chặn input (cấm `pointer-events:none` trên vùng chơi khi juice; cấm `await animation.finished` trước khi nhận tap) | grep + e2e "tap giữa juice vẫn nhận" |
| INV-SK-09 | Flash ≤ 3/giây, ≤ 15% diện tích, không đỏ bão hoà R/(R+G+B) ≥ 0.8; shake ≤ 4 px ≤ 250 ms, không bao giờ khi miss | unit test governor + `qa:colors` kiểm token đỏ |
| INV-SK-10 | Mọi vai trò font có chữ Việt dùng font trong `07` §3, qua kiểm khai báo ở GS0 (`qa:font-glyph`) và kiểm bảng `cmap` woff2 thật ở GS1 (`verify_skins_pack.py`) <!-- peer-R1 --> | `qa:font-glyph` + `verify_skins_pack.py` |
| INV-SK-11 | Không đổi 4 tab đáy, hash route, ID dữ liệu, `version` Dexie, và bảo toàn đầy đủ các `data-testid` / heading ngữ nghĩa của shell, Hub, Today, Play, Recap mà 17 bộ E2E + `fold.mjs` đang kiểm <!-- peer-R1 --> | e2e cũ xanh + `qa:fold` |
| INV-SK-12 | Không `backdrop-filter`, `mix-blend-mode` (trừ phần tử ≤ 200×200 px không fixed/sticky), SVG filter live, `filter: blur` > 8px, video/GIF nền | `qa:skin-contract` grep CSS |
| INV-SK-13 | `X1`/`?mode=exam` → `examLock`: 0 phản hồi đúng/sai trước khi nộp, 0 BGM | e2e `exam-and-planner.spec.ts` + mới |
| INV-SK-14 | Audio học đang phát / mic mở → SFX juice = 0, BGM theo ducking | unit test bus + `duckingCoordinator` |
| INV-SK-15 | Mỗi asset dùng trong app có dòng CREDITS + license trong allowlist `07` §1 | `verify_skins_pack.py` + `qa:licenses` |
| INV-SK-16 | Prototype skin chưa có dòng "Bang DUYỆT" trong `bao-cao/TASTE-GATE-<skin>.md` → **cấm** merge code tích hợp skin đó | nhạc trưởng kiểm trước merge |

## 2. Anti-pattern (reviewer ghi NẶNG nếu thấy)
- **AP-01** Skin chỉ khác màu: Hub/Today/Result giống skin khác về bố cục.
- **AP-02** Lưới card bo góc đều + bóng xám mờ + gradient wash (dấu hiệu AI #3 của `frontend-design`).
- **AP-03** Eyebrow IN HOA tracking rộng trên mọi heading; `→` gắn mọi nút; chuỗi "A · B · C" trang trí.
- **AP-04** Juice "đều đều": mọi sự kiện cùng cường độ (vi phạm magnitude scaling) hoặc hiệu ứng to hơn khoảnh khắc "đã" của skin.
- **AP-05** Chữ "CORRECT!" to giữa màn thay cho phản hồi tại chỗ.
- **AP-06** Âm buzzer khi sai; flash đỏ toàn màn; rung màn khi sai.
- **AP-07** Typewriter cho đoạn văn IELTS; font pixel/nén/viết tay cho đoạn > 3 dòng.
- **AP-08** Ảnh AI chưa qua 5 kiểm slop; mỗi ảnh một phong cách.
- **AP-09** Thư viện mới nặng (> 10 KB gzip) không có dòng DECISIONS + đo bundle.
- **AP-10** Animate `box-shadow`, `filter`, `background-position`, biến CSS gắn transform, `width/height/top/left`.
- **AP-11** Ghi biến CSS lên `:root` mỗi frame.
- **AP-12** `will-change` để thường trực.
- **AP-13** Jargon nội bộ trên UI (Juice, VFX, SFX, BGM, BPM, FPS, LUFS, latency, hitstop…) — mở rộng `isStrictV4Path` trong `scripts/qa/internal-jargon.mjs` phủ thêm `src/skins/`, `src/design/{shell,card,juice}/` và thêm `\bBPM\b|\blatency\b|\bJuice\b|\bhitstop\b`. Phonk hiển thị tốc độ bài là "nhịp 140", không phải "140 BPM". <!-- peer-R1 -->

## 3. Bẫy kỹ thuật đã biết (BA-SK)
| Mã | Bẫy | Cách tránh | Nguồn |
|---|---|---|---|
| BA-SK-01 | iOS: `HTMLAudioElement.volume` read-only; `createMediaElementSource` gây im (WebKit 291892) | giữ 2 đường `bgmEngine`; beat-grid tĩnh | D-AT-03, [R2 D1] |
| BA-SK-02 | iOS Web Audio bị nút gạt im lặng tắt; `<audio>` thì không → nhạc kêu mà SFX im | phản hồi hình tự đứng được; cân nhắc `navigator.audioSession.type` theo D-AT-05 | [R2 D3] |
| BA-SK-03 | Low Power Mode: rAF/WAAPI 30 fps | thiết kế pose-to-pose | [R2 D3] |
| BA-SK-04 | `outputLatency` chỉ Safari 18.4+, là ước lượng của AudioContext | chỉ gợi ý; offset người dùng | [R2 D3] |
| BA-SK-05 | AudioContext clock chạy sai với Bluetooth (WebKit 232728); quantize tiếng chạm gây cảm giác trễ tay 200+ ms | neo `audio.currentTime`; tiếng chạm L1 phát tức thì `0 ms`, tắt quantize âm thanh khi `outputLatency > 80 ms` | [R2 D3], Reddit `r/MagicTiles3` |
| BA-SK-06 | Lật thẻ 3D: `opacity<1`/`filter`/`overflow`/`mix-blend-mode` trên `preserve-3d` làm phẳng; `backdrop-filter` trên mặt thẻ phá backface (WebKit 249952) | tách lớp Card Kit | [R5 §3.3] |
| BA-SK-07 | `mix-blend-mode` trên fixed/sticky mất blend ở viewport rộng (WebKit) | không dùng | [R3 F] |
| BA-SK-08 | `feTurbulence` động làm giật/crash tab iOS | PNG tĩnh | [R3 §0] |
| BA-SK-09 | Typewriter tiếng Việt NFD → dấu rơi sau chữ | `normalize('NFC')` + `Intl.Segmenter` | [R4 C.2] |
| BA-SK-10 | Font pixel cỡ không nguyên → nét lệch; iOS luôn khử răng cưa | cỡ = bội số gốc; `font-synthesis:none`; `text-size-adjust:100%` | [R4 D.3] |
| BA-SK-11 | Scanline moiré ở DPR lẻ | tắt khi `devicePixelRatio % 1 !== 0` | [R4 H] |
| BA-SK-12 | ZzFX tự tạo AudioContext khi import (iOS suspended, rò context) | gán context dùng chung | [R4 F.4] |
| BA-SK-13 | Pixabay nhạc có thể chứa sample bên thứ ba; FMA "ND" cấm cắt loop | nghe kiểm; chỉ CC0/CC-BY | [R2 E2, R3 D.3] |
| BA-SK-14 | Ark Pixel 12px có đủ Latin Ext Additional (256/256) nhưng Latin Ext-B chỉ 127/208 → có thể thiếu Ơ ơ Ư ư; Fontsource chưa cập nhật subset VI của Tiny5 | kiểm `cmap` U+01A0/01A1/01AF/01B0 bằng `fontTools` ở GS1, thiếu → Handjet; Tiny5 lấy v2.0+ kiểm bằng `TTFont` (đính chính peer-R1 ghi nhầm "1/256") | lead-R1 |
| BA-SK-15 | View Transitions: Safari < 18 không có; iOS standalone PWA dễ chớp trắng nếu cross-fade cả `<html>` hoặc đụng vuốt cạnh | luôn có fallback motion; chỉ gắn `view-transition-name` vào vùng `<main>` (không chụp cả `html`), tắt khi iOS standalone chớp | [R1 D], peer-R1 |
| BA-SK-16 | Low Power Mode chặn autoplay video (WebKit 216887) | không video | [R3 A.3] |
| BA-SK-17 | Đổi skin giữa phiên chơi làm vỡ trạng thái animation | đổi skin chỉ ở SkinPicker ngoài `/play/*`; trong play → hỏi "Đổi sau khi xong phiên?" | lead |
| BA-SK-18 | Prefetch skin khi hover trên mobile không có hover | prefetch khi nhấn giữ thẻ ≥ 150 ms hoặc khi thẻ vào viewport SkinPicker | lead |
| BA-SK-19 | `AmbientCanvas`, `AtmosphereBackdrop`, `AtmosphereDrawer`, `AtmosphereProvider`, `sfx.ts`, `bgmEngine.ts`, `emit.ts`, `contrast.mjs`, `theme-boot.js` còn giữ kiểu/nhánh `ocean`/`brainwave` | di trú đồng bộ `02` §9 ngay trong GS0 để `tsc --noEmit` xanh | lead + peer-R1 |
| BA-SK-20 | Codemod đổi `playSfx` nhầm trong Speaking (`record_start/stop`) hoặc bỏ sót `emit(` / `playFoley(` | allowlist hệ thống + quét đủ `emit/playFoley/sfxEngine.play` | lead + peer-R1 |
| BA-SK-21 | `size-budget.mjs` cấm chuỗi `'pixelated'` trong `entry-css` và `screenshots.spec.ts` X4 kiểm `body` `imageRendering !== 'pixelated'` | nạp lười `pixel/skin.css` ngoài `entryCss`; chỉ gắn `pixelated` vào phần tử con `[data-pixel]`/`canvas`, cấm gắn lên `body` | peer-R1 |
| BA-SK-22 | `e2e/motion.spec.ts` kiểm mọi phần tử hiển thị có `getComputedStyle(el).transform === 'none'` khi `prefers-reduced-motion: reduce` | thêm rule `[data-reduced-motion="true"] [data-skin-tilt], … { transform: none !important }` và chặn WAAPI `transform` khi reduced-motion | peer-R1 |
| BA-SK-23 | `scripts/qa/fold.mjs` kiểm `cardTop ≤ 80px` và ≥ 2 đáp án trong màn `375×667` | cấm chèn dải cảnh > 56px phía trên thẻ câu hỏi ở mobile `/play/*` (cảnh Lofi lồng vào nền HUD 56px) | peer-R1 |
| BA-SK-24 | `vite.config.ts` tự đưa mọi `**/*.{js,css,woff2}` vào precache (trần 1.500 KiB, hiện 1.312,82 KiB) và chưa có `runtimeCaching` cho `/vault/skins/` | thêm chunk skin vào `LAZY_CHUNK_GLOBS` + `lexicon-chunks`, đặt font trên R2 `/vault/skins/<id>/fonts/`, thêm cache `lexicon-skin-assets` + `lexicon-skin-fonts` | peer-R1 |
| BA-SK-25 | Playwright `recordVideo` chỉ xuất `.webm` **câm** (0 âm thanh), không xuất `.mp4` có tiếng | thu luồng âm bằng `AudioContext.createMediaStreamDestination()` + `MediaRecorder` trong trang rồi ghép với video bằng `ffmpeg` ra `.mp4` (H.264 + AAC) | peer-R1 | <!-- peer-R1 -->

## 4. Cổng đo (mọi cổng có lệnh + ngưỡng)

Lệnh nền (mọi cổng code): `npx tsc --noEmit -p .` = 0 lỗi · `npm test -- --run` 100% pass · `npm run build` ok · `node scripts/qa/size-budget.mjs --strict-leaks` precache ≤ 1.500 KiB.

| Cổng | Khi | Thêm lệnh / ngưỡng |
|---|---|---|
| **GS0** Khoá hợp đồng | sau `r-s0a` + `r-s0b` | `npm run qa:contrast` 0 lỗi trên `dark,light,exam,standard,phonk,lofi,pixel` (+ reading ≥ 12:1, 4 judgement ≥ 4.5:1 trên surface, Lofi `*-on-scene` trên `scene-bg/scene-1`) · `npm run qa:colors` = 0 · `npm run qa:skin-contract` 0 lỗi · `npm run qa:font-glyph` (kiểm khai báo allowlist + woff2 sẵn có = 0 lỗi) · Vitest các file thuần (`judgement, sessionScore, rank, resolve, governor, beatClock, sfxBank, migrate`) ≥ 90% dòng · test di trú pref `ocean/brainwave → lofi` xanh <!-- peer-R1 --> |
| **GS1** Asset | sau `r-s1-asset` | `python D:\English-assets\skins\_scripts\verify_skins_pack.py` exit 0 (ngân sách `07` §7, CREDITS 100%, license allowlist, **kiểm bảng `cmap` mọi `.woff2` bằng `fontTools.ttLib.TTFont` = 0 thiếu glyph tiếng Việt**, LUFS ±1, beat-grid đủ mọi bài Phonk + file `METRONOME-CHECK.md` ghi từng bài đã nghe kiểm) · contact sheet mỗi skin (`contact-<skin>.webp`) <!-- peer-R1 --> |
| **TG-<skin>** Taste Gate | sau prototype | rubric `10-TASTE-GATE` §3: **2 reviewer khác model ≥ 8.5/10**, 0 mục "slop" · video 15 s (`.mp4` đã ghép tiếng thật qua `ffmpeg`) + ảnh 390/375/1280 · **dòng "Bang DUYỆT <ngày>"** trong `bao-cao/TASTE-GATE-<skin>.md` <!-- peer-R1 --> |
| **GS3** Engine & Shell | sau `r-s3a`, `r-s3b` | `npx playwright test --project=chromium` toàn bộ spec cũ xanh · spec mới `e2e/juice-bus.spec.ts` (tap → class `data-pressed` trong ≤ 1 frame (≤ 20 ms); tổng juice 1 câu ≤ 600 ms; tap giữa juice được nhận) · `e2e/skin-perf.spec.ts` (§5) trên skin `standard` · `npx playwright test e2e/a11y.spec.ts e2e/motion.spec.ts` 0 vi phạm |
| **GS4** Di trú game | sau `r-s4-*` | `npm run qa:juice` = 0 lời gọi trực tiếp (`playSfx/playFoley/sfxEngine.play/emit/clearFxCanvas/haptic/numberPop/screenPunch/celebrate`, trừ allowlist hệ thống) · mỗi game có ≥ 1 bề mặt nóng dùng `ChoiceCard`/`GameCard` (`qa:skin-contract` đếm) · e2e m1–m4, juice*, daily-loop, shell-flow, speaking-suite, exam-and-planner xanh <!-- peer-R1 --> |
| **GS5** Skin sóng 1 (Paper, Phonk) | sau `r-s5-*` | ảnh `npm run shots` 4 khổ (390, 375, 820, 1280) × 7 màn (today, hub, mode-intro, play V1, play R1 calm, result, skinpicker) × 2 skin · `qa:skin-parity` khớp computed-style prototype + reviewer parity ≥ 8.5 · `skin-perf` từng skin · `qa:fold` · `qa:taps` · Phonk: `e2e/beat-sync.spec.ts` (với audio giả có beat-grid: tem PERFECT nằm trong ±20 ms quanh lưới 1/8 khi phách kế ≤ beatLen/8; ngược lại bắn ≤ 16 ms) <!-- peer-R1 --> |
| **GS6** Skin sóng 2 (Lofi, Pixel) | sau `r-s6-*` | như GS5 cho Lofi/Pixel + Lofi: canvas mưa ≤ 30 fps, dừng khi `document.hidden` · Pixel: `qa:pixel-grid` (20 phần tử ngẫu nhiên: kích thước/viền là bội `--px`) + typewriter NFC test |
| **GS7** Hoàn thiện | cuối | 2 reviewer chấm mù khác hãng ≥ **9.0/10** mỗi skin (rubric `10` §3 + hồi quy G7) · Bang chạy checklist iPhone thật `10` §5 · `npm run verify:all` xanh |

## 5. `e2e/skin-perf.spec.ts` — định nghĩa đo
- Chromium, CPU throttle ×4 (CDP `Emulation.setCPUThrottlingRate`), viewport 390×844, DPR 3.
- Kịch bản: mở Hub → vào V1 → trả lời 20 câu (12 đúng, 5 sai, 3 combo milestone) → Result → về Hub.
- Ngưỡng:
  - Long task (PerformanceObserver `longtask`): **0** task > 150 ms và **≤ 1** task 100–150 ms trong lúc trả lời (tránh nhiễu GC/IndexedDB của máy dùng chung ở `CPU ×4`); ≤ 2 lúc chuyển route.
  - Khung > 33 ms (rAF sampling trong lúc chơi): ≤ **5%** trong cửa sổ 1 s sau mỗi câu.
  - INP (event timing, `durationThreshold: 16`): p98 ≤ **200 ms**.
  - Rảnh 10 s ở Hub: đếm bằng **spy `window.requestAnimationFrame`** (không tự chạy vòng rAF đo đạc trong 5 s này!) → số lệnh gọi `rAF` trong 5 s cuối = **0** (Paper/Pixel/Phonk không nhạc, xác nhận ticker thẻ đã ngủ hẳn) · ≤ **160** (Lofi mưa 30 fps) · ≤ **20** (Phonk có nhạc: Beat Clock dùng WAAPI + timer ô nhịp, không quay rAF).
  - Heap tăng sau 20 câu ≤ **5 MB**: sau khi V1 + `words.core.json` đã nạp ấm, gọi CDP `HeapProfiler.collectGarbage` + `Runtime.getHeapUsage().usedSize` trước câu 1 và gọi lại `collectGarbage` sau khi về Hub để đo đúng rò bộ nhớ thật (không nhiễu rác tạm chưa gom của V8). <!-- peer-R1 -->
