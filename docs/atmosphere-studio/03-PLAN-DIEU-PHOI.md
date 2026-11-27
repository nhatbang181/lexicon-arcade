# 03 · KẾ HOẠCH ĐIỀU PHỐI (`/dieu-phoi` — 3 Mốc · 4 Chặng `A1 → A4`)

> Bám sát luật `/dieu-phoi` & phân vai model của Bang:
> - **Nhạc trưởng & Kiểm cổng / Khóa hợp đồng:** `Gemini 4 Carbon (High)` + Reviewer độc lập khác model (`Gemini 4 Hydrogen High/XHigh` hoặc `Claude Opus/Sonnet` khi có quota).
> - **Builder & Fixer (`r-a*`):** **`Gemini 4 Neon` mức `medium` hoặc `high`** (**cấm `xhigh`**, **cấm `low`** cho code nhiều file).
> - **Kiểm cơ học / script kiểm asset:** `gemini-3.8-flash-medium`.
> - **Tối đa 2 làn song song**, worktree cố định trên `D:\English-wt\`, `swarm` luôn dùng `workspace: "inherit"`, **0 chạm chung file**.

---

## 1. Bảng Cấp Phát Worktree & Cổng Mạng Cô Lập

| Làn | Đường dẫn làm việc tuyệt đối | Nhánh Git | Vite Dev Port | Preview / PW Port | Task phụ trách |
|---|---|---|---:|---:|---|
| **Lane AT-A** | `D:\English-wt\AT-A` | `feat/atmosphere-a` | `5450` | `4450` | `r-a2-audio-fx-core`, `r-a3-ui-optimize`, `r-a4-e2e-polish` |
| **Lane AT-B (Asset)** | `D:\English-assets` *(ngoài Git)* | *(Không dùng Git repo)* | *(Không mở server)* | *(Không mở server)* | `r-a1-asset-hunt` |

*(**Thứ tự liên phân hệ `C-AT-08`:** Không chạy code song song với `docs/vocab-studio/`. Trong lúc Vocab chạy `V1→V5`, chỉ **`r-a1-asset-hunt` (Lane AT-B ngoài Git)** được chạy trước. Xong Vocab `V5` mới rebase `master` sạch và mở `GA0` → `A2 → A3 → A4`!)* <!-- peer-R2 -->

---

## 2. Cây Luồng Điều Phối Toàn Cục (3 Mốc · 4 Chặng `A1 → A4`)

```text
Nhạc trưởng: gemini-4-carbon-high – khóa hợp đồng GA0, tạo Gói Ngữ Cảnh, giữ cổng GA1..GA4, gộp nhánh

═══ MỐC I: KHÓA BẢNG MÀU AA & DỰNG SONG SONG KHO ASSET + LÕI ÂM THANH/FX (Chặng A1 ∥ A2) ═══

[Tiền bước GA0 — Nhạc trưởng chốt trên master sạch SAU khi Vocab V5 đã gộp master, trước khi mở worktree code]
  • Khóa type `AtmosphereId`, `AtmospherePrefs`, `AtmospherePreset` trong `src/design/atmosphere/types.ts` (0 hex/rgba trong TS)
  • Cập nhật `src/design/tokens.css`: `:root[data-atmosphere="standard"]` phẳng (4px radius, 0 shadow-card), 4 khối `:root[data-atmosphere="phonk"|"lofi"|"brainwave"|"ocean"]` theo bảng màu 4 họ sắc `01-SPEC` §4.1 (đủ `#hex`, `--color-text-reading`, `--dur-*`/`--ease-out` vỏ, `.atmosphere-breathe-ring` tắt khi reduced-motion), CSS mesh fallback + `.cv-auto`
  • Mở rộng `scripts/qa/contrast.mjs` (đọc gộp `@theme` + `:root` + `:root[data-atmosphere]`, đổi danh sách mặc định thành 7 bảng `dark,light,exam,phonk,lofi,brainwave,ocean`, kiểm `--color-on-accent` & fail-fast `< 15` token/bảng)
  • Đồng bộ `docs/10-MOTION-AND-SOUND.md` về `160/240/400 ms` + `[0.2, 0.8, 0.2, 1]` khớp `tokens.css`; mở rộng `scripts/qa/internal-jargon.mjs` chặn jargon Atmosphere (`WebAudio, Binaural, Isochronic, Gamma, Alpha, VFX, SFX, BGM, FPS, DPR, LUFS, GainNode, Workbox` — không thêm `'offline'` để giữ xanh `e2e/offline.spec.ts:159`)
  • Ghi `D-AT-01..07` vào `DECISIONS.md` sau khi Bang duyệt · Xác nhận Cổng `GA0` xanh (`tsc` + `contrast 0 lỗi` + `jargon 0` + `vitest`) <!-- peer-R2 -->

Chặng A1 (Lane AT-B · ngoài Git · chạy song song từ lúc Vocab) ∥ Chặng A2 (Lane AT-A · code sau GA0):
  r-a1-asset-hunt     Săn & chuẩn hóa Wallpaper WebP (PC≤120KB, Mobile≤65KB, L*≤35, duyệt 4×3 contact sheet
                      thống nhất phong cách) + Playlist 6–8 bài × 1,5–3 phút `.m4a` 64kbps (`-24 LUFS`,
                      fade đầu/cuối sẵn, 0 vocal/vocal chop) cho Phonk & Lofi + 2 lớp ambience 90–120s
                      (`-28 LUFS`, `rain_library`, `warm_cafe`, `ocean-*` nguồn Pixabay/Freesound CC0)
                      vào `D:\English-assets\atmosphere\` + `manifest.json`, `CREDITS.md`, `verify`   → gemini-4-neon-medium
  r-a2-audio-fx-core  `bgmEngine.ts` (tách 2 đường bằng `el.volume=0.5`: iOS `<audio>` thuần, PC `GainNode`,
                      1 `<audio>` chủ Media Session, `warmTrackToCache`, không `decodeAudioData` BGM),
                      `ambientSynth.ts` (WebAudio 0 KB: buffer dựng sẵn 0 `ScriptProcessorNode`, mặc định
                      chỉ Brown Noise, Nhịp rì rì tắt mặc định, `Howler.autoSuspend=false`, xử lý
                      `'interrupted'`/291892), `duckingCoordinator.ts` (`trackPlayer`, `recorder`, `V1`,
                      luật nhịp `R*/W*/N4`), `sfx.ts` (`foleyMasterGain ≤ -1 dBFS`, `syncAudioSession`
                      `'ambient'`/`'playback'`, sửa `sfx.test.ts:83`), test header `functions/vault/[[path]].ts`,
                      `fxTier.ts` v2 + `emit.ts`/`celebrate.ts` (theme-aware palette)                  → gemini-4-neon-high
  rv-GA1              Kiểm Cổng GA1 (dung lượng, 4×3 style sheet, `-24 LUFS`, 0 vocal, CREDITS sạch)     → gemini-3.8-flash-medium
  rv-GA2              Kiểm Cổng GA2 (toàn bộ `npm test -- --run`, 0 rò AudioContext, header R2 test)     → gemini-4-hydrogen-high
  [Nhạc trưởng merge A2 về master sạch]

═══ MỐC II: GIAO DIỆN 5 KHÔNG GIAN, AMBIENT CANVAS & TỐI ƯU TOÀN CỤC (Chặng A3) ═══

Chặng A3 (Lane AT-A):
  r-a3-ui-optimize    `AtmosphereProvider.tsx` (dynamic `import()` `bgmEngine`/`ambientSynth` khi rời Bản 0,
                      cờ `examLock` tạm thời, mặc định tắt nhạc khi ẩn tab, lưu `db.kv` + `localStorage`),
                      `AtmosphereBackdrop.tsx` (thẻ đặc 100%, scrim dải trên `72→90→100%` + lề desktop
                      `65→92%`, mobile `/play/*` tắt ảnh nền, `img.decode`), `AmbientCanvas.tsx` (lazy,
                      24–30fps, DPR 1.0, tự pause), `AtmospherePill.tsx` + `AtmosphereDrawer.tsx` (tấm phải
                      360px PC / bottom sheet 78dvh mobile, iOS ẩn slider nhạc, copy `tuoi-teen`) + `cache.ts`,
                      khóa `X1ExamRoom`/`PlayScreen` qua `examLock`, `.cv-auto` (`N4InputGarden` & `StatsScreen`)
                      + `N4` speech cleanup, `index.html` (`light` mặc định) + `public/theme-boot.js` (0 FOUC
                      hợp CSP `script-src 'self'`), `App.tsx` (44px Pill, xóa `var(--color-bg)` che nền,
                      nút dọn `lexicon-atmosphere` trên banner quota, chuyển tab 160ms, rút gọn banner),
                      `ThemeProvider.tsx`, `SettingsScreen.tsx`, `vite.config.ts` (`lexicon-atmosphere`
                      TRƯỚC `lexicon-audio`)                                                           → gemini-4-neon-high
  rv-GA3              Kiểm Cổng GA3 (tsc, vitest, build, size-budget ≤1500KiB, contrast 7 theme,
                      qa:colors=0, qa:jargon=0, 0 vi phạm CSP)                                         → gemini-4-hydrogen-high
  [Nhạc trưởng merge A3 về master sạch]

═══ MỐC III: KIỂM ĐỊNH E2E 60 FPS, AUTO-DUCKING, A11Y, IPHONE THẬT & CHẤM MÙ (Chặng A4) ═══

Chặng A4 (Lane AT-A):
  r-a4-e2e-polish     Viết `e2e/atmosphere.spec.ts` (Bản 0 `light` mặc định, FOUC reload 10× `CLS=0` + 0 CSP,
                      Tab qua Drawer & 5 Không Gian, `X1` `examLock` giữ nguyên lựa chọn khi thoát,
                      Auto-Ducking, Phonk `R*/W*/N4`, Offline fallback, `lexicon-atmosphere` tách khỏi
                      `lexicon-audio`, `INP ≤ 200ms CPU×4`, axe 5 Không Gian, `360/375/390/1280` 0 tràn)
                      + kiểm lại toàn bộ E2E cũ sau đổi mặc định `light` + ghi 4 ca test iPhone thật vào
                      `PROGRESS.md`, cập nhật `rclone sync` trong `HUONG-DAN-CLOUDFLARE-PRIVATE.md`      → gemini-4-neon-medium <!-- peer-R2 -->
  rv-GA4-A & B        2 Reviewer độc lập chấm mù ảnh chụp 5 Không Gian × 2 khổ + hồi quy G7     → carbon-high + hydrogen-high

Song song tối đa: 2 làn | Token ước lượng: Vừa (tái sử dụng 100% fxTier, Howler AudioContext, R2 /vault/* proxy sẵn có)
```

---

## 3. Đặc Tả Chi Tiết & Ranh Giới File Từng Task

### Tiền bước `GA0` — Khóa Hợp Đồng (Nhạc trưởng · chạy sau khi Vocab `V1→V5` đã merge `master`)
- **File tạo/sửa:**
  - `src/design/atmosphere/types.ts` *(mới)* — `AtmosphereId = 'standard' | 'phonk' | 'lofi' | 'brainwave' | 'ocean'`, `AtmospherePrefs`, `ATMOSPHERE_PRESETS` (tuyệt đối **0** `#hex`/`rgba` trong TS để giữ `qa:colors = 0`).
  - `src/design/tokens.css` — `:root[data-atmosphere="standard"]` phẳng (`--radius-lg: 4px`, `--radius-md: 4px`, `--shadow-card: none`), thêm 4 khối `:root[data-atmosphere="phonk"|"lofi"|"brainwave"|"ocean"]` (đặt sau `[data-theme="exam"]`, dùng đủ 4 họ sắc từ `01-SPEC` §4.1 gồm `--color-text-reading`, `--color-on-accent`, `--color-border-strong/subtle`, `--color-boss-dim`, `--color-backdrop`, `--shadow-*`, `--dur-*`/`--ease-out` vỏ) + CSS mesh fallback + `.cv-auto` (`content-visibility: auto; contain-intrinsic-size: auto 160px`) + nền `var(--color-bg)` trên `html` + tắt animation/transform (gồm `.atmosphere-breathe-ring`) khi `prefers-reduced-motion`.
  - `scripts/qa/contrast.mjs` — đọc gộp `@theme` + `:root` + `:root[data-atmosphere]`, đổi `want` mặc định sang `'dark,light,exam,phonk,lofi,brainwave,ocean'`, fail-fast nếu `< 15` token/bảng và kiểm thêm `['on-accent', bg, 4.5]`.
  - `docs/10-MOTION-AND-SOUND.md` & `scripts/qa/internal-jargon.mjs` — đồng bộ `docs/10` về `160/240/400 ms` + `[0.2, 0.8, 0.2, 1]` khớp `tokens.css`; thêm từ jargon Atmosphere (`WebAudio, Binaural, Isochronic, Gamma, Alpha, VFX, SFX, BGM, FPS, DPR, LUFS, GainNode, Workbox`) mà **không** chặn `'offline'` để không làm gãy `e2e/offline.spec.ts:159`.
- **Cổng `GA0`:** `npx tsc --noEmit -p . && npm run qa:contrast && npm run qa:jargon && npm test -- --run` (`0` lỗi). <!-- peer-R2 -->

---

### Task `r-a1-asset-hunt` (Chặng A1 · Lane AT-B · `D:\English-assets\atmosphere\` · `gemini-4-neon-medium`)
- **Mục tiêu:** Thu thập, lọc và chuẩn hóa bộ Wallpaper & Playlist BGM miễn phí sạch giấy phép (**Pixabay Music / Freesound CC0 / ảnh tự sinh AI**, cấm lấy file âm thanh Moodist, StreamBeats, YouTube Audio Library, Wallhaven) cho 4 Không Gian (ngoài hoàn toàn Git `D:\English`).
- **File tạo/sửa (CHỈ trong `D:\English-assets\`):**
  - `D:\English-assets\00_scripts\build_atmosphere_pack.py` & `verify_atmosphere_pack.py` *(mới)* — kiểm cầu chì ổ `D: ≥ 8 GB`; nén ảnh WebP PC (`1920×1080`, `≤ 120 KB`) & Mobile (`900×1600`, `≤ 65 KB`), kiểm độ sáng `L* ≤ 35` + xuất ảnh ghép `4×3` duyệt đồng phong cách trước khi chốt; chuyển mã playlist BGM `.m4a` AAC-LC 64 kbps stereo (`1,5–3 phút`, ≤ `1,6 MB`/bài, cắt câm đầu/cuối, nướng sẵn fade-in `1,5s` / fade-out `2,5s`, chuẩn hóa **`-24 LUFS`** `≤ -1,5 dBTP`, 0 vocal / 0 vocal chop) + ambience `90–120s` pre-crossfade đầu–cuối ở **`-28 LUFS`**.
  - `D:\English-assets\atmosphere\bg\{phonk,lofi,brainwave,ocean}-{1..3}-{pc,mob}.webp` + `contact-sheet-4x3.webp`
  - `D:\English-assets\atmosphere\bgm\{phonk,lofi}-{1..8}.m4a` + `ocean-{waves,wind}.m4a` (`97s` + `113s`) + `rain_library.m4a`, `warm_cafe.m4a` từ `ambience_cozy/` sẵn có
  - `D:\English-assets\atmosphere\manifest.json` & `CREDITS.md`
- **File CẤM sửa:** Mọi file trong `D:\English`. <!-- peer-R2 -->

---

### Task `r-a2-audio-fx-core` (Chặng A2 · Lane AT-A · `gemini-4-neon-high`)
- **Mục tiêu:** Dựng lõi âm thanh 2 đường (iOS `<audio>` thuần vs PC `GainNode`), bộ tổng hợp WebAudio 0 KB không `ScriptProcessorNode`, Auto-Ducking + luật nhịp đọc/viết, Theme VFX/SFX (`foleyMasterGain`), test header `/vault/*` và Governor v2 — 100% có unit test.
- **File được phép sửa/tạo:**
  - `src/core/audio/duckingCoordinator.ts` *(mới)* — `acquireAudioPriority('listening' | 'speaking_mic' | 'vocab_tts' | 'exam')`, hỗ trợ giảm trần `≤ 20%` khi ở màn đọc/viết `R*/W*/N4`
  - `src/core/audio/bgmEngine.ts` *(mới)* — phát hiện `el.volume = 0.5` readback: iOS dùng 2 `<audio>` thuần (chỉ bật/tắt lớp, đổi bài không crossfade JS, `pause()` ở `listening`/`speaking_mic`/`exam`, giữ nguyên hoặc `muted` ngắn ở `vocab_tts`); PC nối `MediaElementAudioSourceNode + GainNode` (`0..1,5` gain, crossfade `1,2s` / `600 ms`, ducking `12%`); 1 `<audio>` chủ giữ Media Session (`.load()` chỉ khi dừng hẳn), playlist xáo trộn + prefetch bài kế khi còn `20s` (không `decodeAudioData` BGM), `warmTrackToCache()` cho bài đang phát, Pomodoro fade-out `3s`
  - `src/core/audio/ambientSynth.ts` *(mới)* — WebAudio 0 KB dùng chung `sfxEngine.getSharedAudioContext()`: Brown/Pink (Kellet)/White Noise bằng **AudioBuffer 10–20s dựng sẵn crossfade mối nối** (0 `ScriptProcessorNode`), mặc định chỉ Brown Noise; mục Nhịp rì rì (`40/10 Hz` Binaural/Isochronic dùng ramp mượt) mặc định tắt; Ocean Waves (`8,3s + 13,7s`) + Rain dự phòng; hàm `ensureRunning()` xử lý `'interrupted'` & phục hồi Bug 291892
  - `src/core/audio/sfx.ts` & `src/core/audio/sfx.test.ts` — export `getSharedAudioContext()`, đặt `Howler.autoSuspend = false` khi có BGM/noise, thêm `foleyMasterGain` (`≤ -1 dBFS`) + `setAtmosphereProfile(id)` + `syncAudioSession()` (`'ambient'` khi chỉ SFX, `'playback'` khi có BGM/noise/track); cập nhật `sfx.test.ts:83` (`TU-03`)
  - `src/core/audio/trackPlayer.ts`, `src/core/speech/recorder.ts` & `src/games/v1-daily-run/V1DailyRun.tsx` — nối `acquireAudioPriority` / `release` (`recorder.ts` gọi trước `getUserMediaFn` và luôn `release` ở `catch`/`stop`/`cancel`/`dispose`; `V1DailyRun.tsx` luôn `release` khi audio kết thúc hoặc unmount)
  - `src/design/fx/fxTier.ts`, `src/design/fx/emit.ts` & `src/design/fx/celebrate.ts` — thêm capability ambient + `pauseForInteraction(ms)`, đọc bảng màu hạt & confetti theo token Không Gian (`emit.ts` + `celebrate.ts`)
  - Unit tests: `bgmEngine.test.ts`, `ambientSynth.test.ts`, `duckingCoordinator.test.ts`, bổ sung `fxTier.test.ts`, và thêm test header `.webp`/`.m4a`/`206` cho `functions/vault/[[path]].ts` (vd `functions/vault/vault.test.ts`)
- **File CẤM sửa:** `D:\English-assets/**`, `functions/vault/[[path]].ts`, `src/app/App.tsx`, `src/games/n4-input-garden/**`, `vite.config.ts`. <!-- peer-R2 -->

---

### Task `r-a3-ui-optimize` (Chặng A3 · Lane AT-A · `gemini-4-neon-high`)
- **Mục tiêu:** Dựng UI chọn & điều khiển 5 Không Gian (`AtmosphereDrawer` + `AtmospherePill`), lớp nền sân khấu & trang giấy (thẻ đặc 100%, không nền `/play/*` mobile), khởi động 0 FOUC hợp chuẩn CSP `script-src 'self'`, tối ưu `.cv-auto` và giữ ngân sách PWA `≤ 1.500 KiB`.
- **File được phép sửa/tạo:**
  - `src/app/providers/AtmosphereProvider.tsx` *(mới)* — quản lý `AtmospherePrefs` (mặc định tắt phát khi ẩn tab), **dynamic `import()`** `bgmEngine` & `ambientSynth` chỉ khi rời Bản 0, cờ `examLock` tạm thời cho `X1` (không ghi đè `db.kv`), lưu `db.kv['atmosphere_prefs']` + `localStorage['lexicon:atmosphere']`, nhắc 1 lần khi Phonk gặp `R*/W*/N4`, chip *"Chạm để nghe tiếp"* nếu `ctx` kẹt sau 500 ms
  - `src/design/atmosphere/AtmosphereBackdrop.tsx`, `AmbientCanvas.tsx` *(lazy)*, `AtmospherePill.tsx`, `AtmosphereDrawer.tsx` *(lazy)*, `cache.ts`, `index.ts` *(mới)* — thẻ đặc 100%; scrim dải trên `72→90→100%` + lề desktop `65→92%`; mobile `/play/*` tắt ảnh nền; Pill `44×44` 5 trạng thái hình; Drawer: tấm phải `360px` desktop (không backdrop tối) / bottom sheet `78dvh` mobile, thứ tự khối & bảng 22 chuỗi `tuoi-teen` chuẩn `03-CLAUDE-DESIGN.md` §4 (iOS ẩn slider BGM, hiện nút bật/tắt lớp + `"Dùng nút âm lượng máy"`)
  - `public/theme-boot.js` *(mới)*, `index.html` & `src/main.tsx` — đổi `index.html:2` sang `data-theme="light"` (cập nhật `theme-color`), tải đồng bộ `./theme-boot.js` (hợp CSP `script-src 'self'`, precache cùng vỏ!) đọc `localStorage['lexicon:atmosphere']` & `localStorage['lexicon:theme']` trước paint đầu
  - `src/app/providers/ThemeProvider.tsx` & `src/app/providers/index.ts` — lưu `localStorage['lexicon:theme']`, chỉ gắn `data-mode="exam"` khi `theme === 'exam' && atmosphere === 'standard'`, giữ `MutationObserver` tương thích `e2e/a11y.spec.ts`
  - `src/app/App.tsx` — bọc `<AtmosphereProvider>`, gắn `<AtmosphereBackdrop />` và `<AtmospherePill />` gọn trên Sidebar & Header Mobile (`BA-15`), giữ nguyên 4 tab đáy, đặt `isolation: isolate`, bỏ nền đặc `var(--color-bg)` khi bật Không Gian (`BA-17`), thêm chuyển màn vỏ `160 ms` (`opacity`/`transform`), rút gọn banner bộ nhớ & cho nút dọn cả `lexicon-atmosphere` (`cache.ts`)
  - `src/games/x1-exam-room/X1ExamRoom.tsx` & `src/app/screens/PlayScreen.tsx` — nối `examLock` tạm thời khi vào chế độ thi; bỏ nền đặc ở `PlayScreen.tsx:206` khi bật Không Gian và không thi; truyền ngữ cảnh `R*/W*/N4` cho luật nhịp Phonk
  - `src/features/stats/StatsScreen.tsx` & `src/games/n4-input-garden/N4InputGarden.tsx` — gắn `.cv-auto` (`content-visibility: auto`) cho `N4InputGarden` & cuối `StatsScreen` + nối `acquireAudioPriority('vocab_tts')` & cleanup `release()` khi dừng/unmount trong `N4InputGarden.tsx`
  - `src/features/settings/SettingsScreen.tsx` — lối tắt mở Không gian học & nút dọn cache `lexicon-atmosphere` (gọi `cache.ts`, không sửa `offlinePack.ts`)
  - `vite.config.ts` — cập nhật PWA `manifest.background_color` / `theme_color` hợp Bản 0 `light`; thêm `AtmosphereDrawer`, `AmbientCanvas`, `bgmEngine`, `ambientSynth` vào `LAZY_CHUNK_GLOBS` + `lexicon-chunks`; đặt rule `lexicon-atmosphere` **TRƯỚC** `lexicon-vault-shards` và `lexicon-audio`
  - Component tests: `src/design/atmosphere/atmosphere.test.tsx` *(mới)*
- **File CẤM sửa:** `D:\English-assets/**`, `functions/**`, `src/core/storage/db.ts`, `src/games/v1-daily-run/**`, `src/app/screens/HubScreen.tsx`, `src/features/settings/offlinePack.ts`. <!-- peer-R2 -->

---

### Task `r-a4-e2e-polish` (Chặng A4 · Lane AT-A · `gemini-4-neon-medium`)
- **Mục tiêu:** Kiểm định E2E toàn diện 5 Không Gian + hồi quy toàn bộ 17 E2E cũ sau khi đổi mặc định `dark → light` + đo `INP/FPS/CLS` + kiểm tay iPhone thật 4 ca `C-AT-05` + cập nhật hướng dẫn R2 + vá lỗi review cuối.
- **File được phép tạo/sửa:**
  - `e2e/atmosphere.spec.ts` *(mới)* — Bản 0 `light` mặc định (0 wallpaper, 0 ambient canvas, 0 BGM, vẫn giữ Lexi & juice), FOUC reload 10× (`CLS = 0`, 0 lỗi CSP `script-src 'self'`), đi `Tab` bàn phím qua Drawer & 5 Không Gian, `X1` `examLock` ép Bản 0 & khôi phục lại lựa chọn cũ khi thoát, Auto-Ducking, Phonk gợi ý nhẹ ở `R*/W*/N4`, Offline fallback CSS mesh, `lexicon-atmosphere` tách khỏi `lexicon-audio`, `INP ≤ 200 ms` (`CPU ×4`), `axe-core` a11y 0 lỗi 5 Không Gian, `e2e/motion.spec.ts`, `0 px` tràn ngang ở `360/375/390/1280`
  - `docs/plan-tong-max/HUONG-DAN-CLOUDFLARE-PRIVATE.md` — bổ sung 1 lệnh `rclone sync "D:\English-assets\atmosphere" "cf-r2:lexicon-vault-private/atmosphere"`
  - `PROGRESS.md` — ghi đủ kết quả kiểm tay 4 ca trên iPhone thật (`C-AT-05`)
  - Vá mọi lỗi nhỏ từ `rv-GA4-A & B` <!-- peer-R2 -->
