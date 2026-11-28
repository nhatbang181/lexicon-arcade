# 05 · SỔ TAY TRIỂN KHAI CHI TIẾT ĐỢT 2 — Atmosphere Studio & UI/UX/Optimize (`GA0 + A1 → A4`)

> **Tài liệu điều phối trực tiếp cho Nhạc trưởng (`gemini-4-carbon-high`)** khi triển khai toàn bộ Atmosphere Studio & Nâng cấp UI/UX/Optimize.
> **Quy tắc thứ tự sắt (`C-AT-08`):** Trong lúc Đợt 1 Vocab Studio chạy `V1→V5`, **CHỈ `r-a1-asset-hunt` (ngoài Git tại `D:\English-assets\`)** được phép chạy song song. Mọi bước chạm code Git (`GA0`, `A2`, `A3`, `A4`) **CHỈ MỞ SAU KHI Vocab `V5` ĐÃ QUA `GV5` VÀ MERGE SẠCH VÀO `master`**!

---

## 1. Chặng `A1` (Chạy Song Song Ngoài Git Từ Mốc V-I) — Task `r-a1-asset-hunt`

- **Làn / Thư mục / Model:** `Lane AT-B` · **`D:\English-assets\` (ngoài hoàn toàn Git `D:\English`)** · `gemini-4-neon-medium`
- **File ĐƯỢC PHÉP tạo/sửa (CHỈ trong `D:\English-assets\`):**
  - `D:\English-assets\00_scripts\{build_theme_visuals_v2,build_theme_vfx_sfx_bgm,verify_atmosphere_pack}.py`
  - `D:\English-assets\atmosphere\icons\emblem-{ocean,lofi,brainwave,phonk}.webp` (`128×128 ≤ 18 KB`) + `icons/{ocean,lofi,brainwave,phonk}/{streak,xp,focus}.webp` (`64×64 ≤ 8 KB`, MIT `microsoft/fluentui-emoji`)
  - `D:\English-assets\atmosphere\vfx\{phonk-streak,phonk-spark,lofi-rain,lofi-bokeh,brainwave-orb,brainwave-aurora,ocean-sparkle,ocean-bubble}.webp` (8 sprite RGBA `128×128 ≤ 15 KB`)
  - `D:\English-assets\atmosphere\sfx\{phonk,lofi,brainwave,ocean}.m4a` (4 audio sprite `≤ 60 KB`, `-22 LUFS`, 5 cue) + `sfx/sfx-manifest.json`
  - `D:\English-assets\atmosphere\bgm\{phonk-1..8,lofi-1..7,ocean-music-1..4}.m4a` (`-24 LUFS`) + `{ocean-waves,ocean-wind,rain_library,warm_cafe}.m4a` (`-28 LUFS`)
  - `D:\English-assets\atmosphere\manifest.json` & `D:\English-assets\atmosphere\CREDITS.md`
- **File CẤM SỬA:** Mọi file trong `D:\English`!
- **Nguồn hợp lệ (`C-AT-14`):** MIT `microsoft/fluentui-emoji`, 2 huy hiệu AI sạch, Freesound CC0, Pixabay Music, `ambience_cozy/` có sẵn. **CẤM:** file âm thanh Moodist (`#113`), StreamBeats, YouTube Audio Library, Wallhaven.
- **Quy trình bắt buộc:** Đã hoàn tất 100% gói Theme Pack v2.1 (không wallpaper) tại `D:\English-assets\atmosphere\` và chạy `verify_atmosphere_pack.py` xanh 100% sẵn sàng cho `rclone sync` lên Private R2.
- **Kiểm Cổng `GA1` (`rv-GA1`, `gemini-3.8-flash-medium`):** Xác nhận output `verify_atmosphere_pack.py` exit `0`, đủ `CREDITS.md` sạch giấy phép, `git -C D:\English status` = `0` media lọt Git → nhắc Bang chạy `rclone sync` lên Private R2 (xem [`06-CHECKLIST-THAO-TAC-CUA-BANG.md`](06-CHECKLIST-THAO-TAC-CUA-BANG.md) Mốc 4). **DỪNG BÁO BANG!**

---

## 2. Tiền Bước `GA0` — Khóa Hợp Đồng & Contrast 7 Bảng Màu Trên `master` Sạch (Nhạc Trưởng Tự Làm)

> **Điều kiện mở:** Vocab Studio `V5` đã merge sạch lên `master`! Thực hiện trực tiếp trên `D:\English` (`master`), commit 1 commit sạch `chore(atmosphere): lock GA0 tokens, 7-theme contrast gate and motion sync`, rồi mới tạo worktree `D:\English-wt\AT-A`.

### 2.1 Checklist 6 Hạng Mục Chính Xác Của `GA0`
1. **`D:\English\src\design\atmosphere\types.ts` *(tạo mới)*:**
   - Định nghĩa `AtmosphereId`, `NoiseColor`, `BeatMode`, `SleepTimerMinutes`, `AtmospherePrefs`, `DEFAULT_ATMOSPHERE_PREFS`, `ATMOSPHERE_PRESETS` (metadata tên `tuoi-teen`, mô tả, cờ có BGM/ambience/synth/wallpaper). **TUYỆT ĐỐI 0 mã `#hex` / `rgb()` / `rgba()`** trong file `.ts` này (`qa:colors = 0`).
2. **`D:\English\src\design\tokens.css` (`BA-13`, `BA-17`, `BA-18`):**
   - Chuyển nền gốc lên `html { background-color: var(--color-bg); }`; thêm `#root { isolation: isolate; }`.
   - Thêm `:root[data-atmosphere="standard"]:not([data-theme="dark"]):not([data-theme="exam"])` ghi đè phẳng sạch: `--radius-lg: 4px; --radius-md: 4px; --shadow-card: none; --dur-fast: 100ms; --dur-base: 140ms; --dur-slow: 200ms; --ease-out: cubic-bezier(0.2, 0, 0, 1);`.
   - Thêm **4 khối `:root[data-atmosphere="ocean"|"lofi"|"brainwave"|"phonk"]`** đặt **SAU** `[data-theme="exam"], [data-mode="exam"]`, khai báo đầy đủ **22 token `#hex`** (2 Sáng/Ấm `ocean #EBF7FC` + `lofi #F5ECE0` và 2 Tối Dịu/Neon `brainwave #102027` + `phonk #120B24`) + `--dur-fast/base/slow` + `--ease-out` + **Theme UI Chrome CSS thuần** (bo góc, bóng đổ, viền điểm nhấn đặc trưng từng không gian, 0 `backdrop-filter`) theo đúng bảng [`02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md`](02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md) §2.1–2.3.
   - Thêm rule `html[data-atmosphere]:not([data-atmosphere="standard"]) body { background-color: transparent; }`.
   - Thêm `.reading-prose { color: var(--color-text-reading, var(--color-text)); }` (giữ `.reading-prose[data-paper="..."]` đặt sau để giấy đọc vẫn thắng màu không gian).
   - Thêm `.cv-auto { content-visibility: auto; contain-intrinsic-size: auto 160px; }`.
   - Thêm lớp CSS mesh fallback 0 KB (`.atmosphere-mesh-phonk`, `-lofi`, `-brainwave`, `-ocean` dùng biến CSS `var(--color-*)`, không lộ màu hex rời rạc ngoài block theme) và `.atmosphere-breathe-ring` (chu kỳ 8s `opacity 0.05↔0.12`, **bắt buộc tắt hoàn toàn trong `@media (prefers-reduced-motion: reduce)` & `[data-reduced-motion="true"]`**).
3. **`D:\English\scripts\qa\contrast.mjs` (`BA-18` — CỔNG CHỐT TƯƠNG PHẢN 7 BẢNG MÀU!):**
   - Sửa `base` dòng 20: đọc gộp cả `@theme` **VÀ** `:root` (`const base = { ...blockVars('@theme'), ...blockVars(':root') };`) để không bỏ sót `--color-on-accent` (`tokens.css:42`)!
   - Mở rộng `THEMES` đủ **7 bảng**: `dark`, `light`, `exam`, `phonk`, `lofi`, `brainwave`, `ocean` (đọc `:root\\[data-atmosphere="<id>"\\]`).
   - Thêm **fail-fast**: với mỗi trong 4 bảng không gian mới, kiểm đếm số token đọc được từ block riêng phải **`>= 15`**; nếu `< 15` thì `process.exit(1)` báo lỗi selector ngay!
   - Đổi danh sách mặc định dòng 49: `const want = (args.theme ?? 'dark,light,exam,phonk,lofi,brainwave,ocean').split(',');`.
   - Mở rộng `pairs`: thay `['bg', bg, 4.5]` bằng **`['on-accent', bg, 4.5, 'chữ trên nút màu (on-accent)']`** (khớp `Button.tsx:75`), bổ sung kiểm **`['text-reading', 'surface', 4.5, 'chữ bài đọc']`**, **`['info', 'surface-2', 3.0, 'vòng focus-visible']`**, kiểm các accent trên `'surface-2'` **VÀ** kiểm giả lập nền pha `16% color-mix` trên `surface`/`surface-2` (khớp `Pill.tsx` / `HubScreen` / `StatsScreen`). Đặt các khối `:root[data-atmosphere="<id>"]` chỉ chứa CSS variables phẳng (để Theme Chrome vào block riêng bên dưới tránh gãy regex `contrast.mjs`).
4. **`D:\English\docs\10-MOTION-AND-SOUND.md` & `src/design/motion.ts` (`C-AT-13`, `BA-20`):**
   - Đồng bộ `docs/10-MOTION-AND-SOUND.md` về đúng `160 / 240 / 400 ms` và `cubic-bezier(0.2, 0.8, 0.2, 1)` khớp `tokens.css:95-99`; kiểm `src/design/motion.ts` không còn `[0.16, 1, 0.3, 1]`.
5. **`D:\English\scripts\qa\internal-jargon.mjs` (`BA-20`, `NẶNG-03`):**
   - **GIỮ NGUYÊN** nhóm `\bWebAudio\b|\bSFX\b|\bBGM\b|\bLUFS\b|GainNode|Workbox|\bDPR\b` trong **`STRICT_V4_JARGON`** (TUYỆT ĐỐI không đưa `\bSFX\b` vào `JARGON` chung vì sẽ làm fail `SettingsScreen.tsx:1211,1231`!), bổ sung `\bGamma\b|\bAlpha\b` vào `STRICT_V4_JARGON`, và thêm `'src/app/providers/AtmosphereProvider.tsx'` vào `isStrictV4Path`. **KHÔNG THÊM `"offline"`!**
6. **`D:\English\DECISIONS.md`:** Ghi mục `## G. Quyết định Atmosphere Studio & Nâng cấp UI/UX/Optimize (D-AT-01..07)` (từ [`00-DOC-TRUOC-VA-BAN-DO-TONG.md`](00-DOC-TRUOC-VA-BAN-DO-TONG.md) §5.2).

### 2.2 Lệnh Kiểm Cổng `GA0` & Tạo Worktree `AT-A`
```powershell
cd D:\English
npx tsc --noEmit -p .
npm run qa:contrast
npm run qa:jargon
npm test -- --run
```
- **DỪNG BÁO BANG TẠI CỔNG `GA0`!** (Trình bảng kết quả `contrast.mjs` 7/7 bảng màu = `0` lỗi).
- Sau khi Bang xác nhận, tạo worktree `AT-A`:
```powershell
git -C D:\English worktree add D:\English-wt\AT-A -b feat/atmosphere-a
```

---

## 3. Mốc A-I — Lõi Âm Thanh 2 Đường (PC/iOS), WebAudio Synth 0 KB, Ducking & Governor v2 (`A2`)

### 3.1 Task `r-a2-audio-fx-core` (`Lane AT-A` · `D:\English-wt\AT-A` · `gemini-4-neon-high`)
- **Worktree / Nhánh / Port:** `D:\English-wt\AT-A` · `feat/atmosphere-a` · Dev `5450` · Preview `4450`
- **File ĐƯỢC PHÉP sửa/tạo:**
  - `src/core/audio/duckingCoordinator.ts` *(mới)* — `acquireAudioPriority('exam' | 'speaking_mic' | 'listening' | 'vocab_tts')` trả `release()`, dùng cơ chế đăng ký callback **`registerDuckHandler`** (KHÔNG import tĩnh `bgmEngine`/`ambientSynth` để giữ lazy chunk `BA-11`!), quản lý trần `≤ 20%` cho `R*/W*/N4`.
  - `src/core/audio/bgmEngine.ts` *(mới)* — `detectSoftwareVolumeSupport()` (`el.volume = 0.5` readback):
    - Đường PC (`true`): 2 `<audio>` cố định (`crossOrigin='anonymous'` đặt trước `src`) → `MediaElementAudioSourceNode` (1× trọn đời) → `GainNode` → `masterBgmGain`, crossfade `1.2s` / `600ms`, ducking `12%`, Pomodoro fade-out `3s`.
    - Đường iOS (`false`): **2 `<audio>` thuần (KHÔNG nối `MediaElementAudioSourceNode`!)**, bật/tắt lớp, `pause()` ở `listening`/`speaking_mic`/`exam`, giữ nguyên nền `-24 LUFS` ở `vocab_tts`, `.load()` chỉ khi dừng hẳn.
    - Chung: playlist `phonk` (8 bài), `lofi` (7 bài), `ocean` (4 bài `ocean-music-1..4.m4a` + 2 lớp sóng/gió!) xáo trộn không lặp liền kề, chỉ stream + prefetch bài kế khi còn `20s` (cấm `decodeAudioData` BGM!), `warmTrackToCache(url)` không `Range`, Media Session API.
  - `src/core/audio/ambientSynth.ts` *(mới)* — WebAudio 0 KB dùng chung `sfxEngine.getSharedAudioContext()`, `Howler.autoSuspend = false`, AudioBuffer 10–20s dựng sẵn crossfade mối nối (0 `ScriptProcessorNode`): Brown (mặc định), Pink (Paul Kellet 7 bậc), White (lowpass 4 kHz); `Nhịp rì rì · đang thử` (40/10 Hz Binaural ↔ Isochronic ramp mượt) mặc định TẮT; Ocean Waves (`8.3s` + `13.7s` LFO) + Rain dự phòng; `ensureRunning()` phục hồi `'interrupted'` & phát hiện kẹt WebKit 291892 sau 500 ms.
  - `src/core/audio/sfx.ts` & `src/core/audio/sfx.test.ts` — export `getSharedAudioContext()` (bảo vệ không để `closeStandaloneFoleyCtx()` đóng context đã chia sẻ!), đặt `Howler.autoSuspend = false` an toàn với mock test khi có BGM/noise, nối cả `playFoley()` & fallback WebAudio qua `foleyMasterGain ≤ -1 dBFS`, **mô hình 2 lớp `Howl` (`CHẶN-01`)**: giữ nguyên `baseHowl` cho 7 cue hệ thống (`sessionDone`, `levelUp`, `tick`, `countdownEnd`, `highlight`, `recordStart`, `recordStop`) và nạp lười `themeHowl` (`html5: false`, `${getBaseUrl()}vault/atmosphere/sfx/${id}.m4a` + `sfx-manifest.json`, map thêm `combo`/`page`) cho 5 cue tương tác + fallback WebAudio 0 KB; **thay mọi lời gọi cứng `ensurePlaybackAudioSession()` (`sfx.ts:233,268`, `trackPlayer.ts:321,326`)** bằng `syncAudioSession(hasLongFormPlayback)` (`'ambient'` SFX-only vs `'playback'` BGM/noise/track, cấm `'transient'`); cập nhật `sfx.test.ts:83` (`TU-03`) kiểm `'ambient'`.
  - `src/core/audio/trackPlayer.ts`, `src/core/speech/recorder.ts`, `src/games/v1-daily-run/V1DailyRun.tsx` — nối `acquireAudioPriority` / `release` (`recorder.ts` gọi trước `getUserMediaFn` và luôn `release` ở `catch`/`stop`/`cancel`/`dispose`; `V1DailyRun.tsx` luôn `release` khi audio kết thúc hoặc unmount).
  - `src/design/fx/{fxTier.ts,emit.ts,celebrate.ts}` — bổ sung 4 capability ambient + `pauseForInteraction(ms)`, thêm `--color-listening` vào `emit.ts` và cho `celebrate.ts` dùng cùng bảng màu động theo Không gian.
  - Tests: `src/core/audio/{bgmEngine,ambientSynth,duckingCoordinator}.test.ts`, mở rộng `src/design/fx/fxTier.test.ts`, và **`functions/vault/vault.test.ts`** *(mới — kiểm header `.webp` `image/webp`, `.m4a` `audio/mp4`, `Range 206`, chặn `..`)*.
- **File CẤM SỬA:** `D:\English-assets/**`, `functions/vault/[[path]].ts`, `src/app/App.tsx`, `src/games/n4-input-garden/**`, `vite.config.ts`.
- **TDD bắt buộc viết test trước:**
  1. `bgmEngine`: giả lập `el.volume` read-only (iOS) → KHÔNG gọi `createMediaElementSource`, dùng `<audio>` thuần; giả lập `el.volume` writable (PC) → nối `GainNode`, crossfade & ducking; `warmTrackToCache` gọi `fetch` không header `Range`.
  2. `ambientSynth`: khởi tạo Brown/Pink/White/Ocean/Binaural/Isochronic dùng đúng `getSharedAudioContext()` (0 `new AudioContext()` mới), 0 `ScriptProcessorNode`, mặc định `beatMode === 'off'`, phục hồi `'interrupted'`.
  3. `duckingCoordinator`: ưu tiên `exam > speaking_mic > listening > vocab_tts`; gọi `release()` đúng mọi nhánh thoát (kể cả khi `getUserMedia` reject!).
  4. `sfx.ts`: `TU-03` (`sfx.test.ts:83`) `unlock()` đặt `'ambient'`; `syncAudioSession(true)` đặt `'playback'`; `foleyMasterGain` giới hạn trần `≤ -1 dBFS`; `setAtmosphereProfile` chạy đủ 5 không gian.
  5. `emit.ts` / `celebrate.ts`: đổi `data-atmosphere` trên `documentElement` → bảng màu hạt thay đổi theo token không gian.
  6. `functions/vault/vault.test.ts`: `.webp`, `.m4a`, `Range 206`, `400` cho `../secret`.
- **Mẫu `brief` chuẩn (`r-a2`, `gemini-4-neon-high`, `workspace="inherit"`):**
  > Làm việc DUY NHẤT trong worktree `D:\English-wt\AT-A` (nhánh `feat/atmosphere-a`, Dev `5450`, Preview `4450`). Cấm sửa `D:\English` chính, `D:\English-assets/**`, `functions/vault/[[path]].ts`, `App.tsx`, `vite.config.ts`.
  > Mục tiêu: Triển khai trọn gói Task `r-a2-audio-fx-core` theo `D:\English\docs\dieu-phoi-iceelse-v4\02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md` (§3, §4.1) và `05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md` §3.1.
  > Tuân thủ nguyên văn `INV-AT-03`, `INV-AT-04`, `INV-AT-06`, `INV-AT-07`, `BA-02..07`, `BA-12`, `BA-14`, `BA-16` trong `03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md`. Đặc biệt: iOS dùng `<audio>` thuần (KHÔNG `GainNode` — WebKit bug 291892!).
  > Viết test TDD trước, chạy xanh Cổng `GA2`: `npx tsc --noEmit -p . && npx tsc --noEmit -p tsconfig.functions.json && npm test -- --run`. Commit lên `feat/atmosphere-a`. Báo lại ≤ 10 dòng.

- **Kiểm Cổng `GA2` (`rv-GA2`, `gemini-4-hydrogen-high`):** Chạy toàn bộ `npm test -- --run`, kiểm `0` rò `AudioContext`, kiểm `functions/vault/vault.test.ts`. Merge `A2` về `master`, rebase `AT-A` → **DỪNG BÁO BANG!**

---

## 4. Mốc A-II — Giao Diện 5 Không Gian, Sân Khấu & Trang Giấy, 0 FOUC CSP-Safe & Tối Ưu Toàn Cục (`A3`)

### 4.1 Task `r-a3-ui-optimize` (`Lane AT-A` · `D:\English-wt\AT-A` · `gemini-4-neon-high`)
- **File ĐƯỢC PHÉP sửa/tạo:**
  - `src/app/providers/AtmosphereProvider.tsx` *(mới)* — quản lý `AtmospherePrefs` (`db.kv['atmosphere_prefs']` + `localStorage['lexicon:atmosphere']`, `playInBackground: false` mặc định), **dynamic `import()`** `bgmEngine` & `ambientSynth` CHỈ khi `atmosphere !== 'standard'` (`BA-11`), cờ `examLock` tạm thời không ghi đè `db.kv`, nhắc 1 lần khi Phonk gặp `R*/W*/N4`, chip `"Chạm để nghe tiếp"` khi bị chặn autoplay hoặc kẹt WebKit 291892 sau 500 ms.
  - `src/design/atmosphere/{AtmosphereBackdrop.tsx,AmbientCanvas.tsx,AtmospherePill.tsx,AtmosphereDrawer.tsx,cache.ts,index.ts}` *(mới — `AmbientCanvas` & `AtmosphereDrawer` lazy-load!)*:
    - `AtmosphereBackdrop`: thuần CSS Ambient Mesh `0 KB` (`position: fixed; inset: 0; z-index: -2; pointer-events: none`, KHÔNG tải ảnh nền, `CLS=0`), thẻ đọc đặc 100%.
    - `AmbientCanvas`: đặt `z-index: -1` (trên Backdrop `-2`, dưới `<main>`), nạp lười cặp VFX sprite `.webp` bằng `new Image()` + `decode()` kèm token hủy khi đổi theme (nếu dùng `createImageBitmap` bắt buộc `bitmap.close()`, fallback vector shape khi offline), DPR `1.0`, `30/24 fps`, `≤ 20` hạt, 5 điều kiện tự đóng băng `0%` CPU + `pauseForInteraction(120ms)`, 0 hex cứng.
    - `AtmospherePill` (`44×44 shrink-0`, 5 trạng thái hình + huy hiệu 3D thu nhỏ / fallback SVG), `ThemeAccentIcon` (khóa kích thước `14–16px` Header/Sidebar & `32px` `TodayDashboard`, `alt=""`, `onError` → Lucide SVG phẳng, `CLS=0`) & `AtmosphereDrawer` (tự dựng panel riêng không dùng `Sheet.tsx` vốn có `backdrop-blur-xs`; desktop tấm phải `360px` không phủ tối / mobile bottom sheet `78dvh`, 5 ô chọn kèm huy hiệu 3D `36×36`, thứ tự **5 khối gọn gàng không có khối Ảnh nền**, iOS ẩn slider BGM + `"Dùng nút âm lượng máy"`, 21 chuỗi `tuoi-teen` v2.1, đổi không gian không đóng drawer).
    - `cache.ts`: hàm `clearAtmosphereCache()` xóa `'lexicon-atmosphere-ui'`, `'lexicon-atmosphere-bgm'` và `'lexicon-audio'`.
  - **`public/theme-boot.js` *(mới — 0 FOUC hợp CSP `script-src 'self'`, dùng `querySelectorAll('meta[name="theme-color"]')`)***, `index.html` (đổi `data-theme="light" data-atmosphere="standard"`, **gộp 2 thẻ `<meta name="theme-color" media=...>` tại dòng `14-15` thành 1 thẻ duy nhất `<meta name="theme-color" content="#F7F8FB" />`**, thêm `<script src="./theme-boot.js"></script>` đầu `<head>`), `src/main.tsx`.
  - `src/app/providers/{ThemeProvider.tsx,index.ts}` — lưu `localStorage['lexicon:theme']`, giữ `MutationObserver`; chuyển quyền gắn/gỡ `data-mode="exam"` (đọc `theme` + `examLock`) về `AtmosphereProvider` (hoặc đặt `<AtmosphereProvider>` bọc ngoài `<ThemeProvider>`) tránh `ThemeProvider:95-99` xóa nhầm `data-mode="exam"` khi `examLock === true`.
  - `src/app/App.tsx` — bọc `<AtmosphereProvider>`, gắn `<AtmosphereBackdrop />` và `<AtmospherePill />` trên Sidebar Desktop & Header Mobile (`BA-15`), giữ 4 tab đáy, bỏ `backgroundColor: 'var(--color-bg)'` đặc ở **`App.tsx:146,178`** khi bật Không gian (`BA-17`), thêm chuyển màn vỏ `160 ms` (`opacity` + `translateY(8px)`, tắt ở `/play/*`, `/exam`, `reduced-motion`), rút gọn câu banner bộ nhớ `≤ 70` ký tự và nút dọn tại **`App.tsx:351-363`** gọi `clearAtmosphereCache()`.
  - `src/games/x1-exam-room/X1ExamRoom.tsx` & `src/app/screens/PlayScreen.tsx` — nối `setExamLock(true/false)` khi vào/thoát `X1` hoặc `?mode=exam`; bỏ nền đặc ở `PlayScreen.tsx:206` khi bật Không gian & không thi; báo route đọc/viết (`R*/W*/N4`) cho luật nhịp Phonk.
  - `src/features/stats/StatsScreen.tsx` & `src/games/n4-input-garden/N4InputGarden.tsx` — gắn `.cv-auto` cho danh sách dài `N4` & khối cuối `StatsScreen`; nối `acquireAudioPriority('vocab_tts')` + cleanup `release()` khi dừng/unmount trong `N4InputGarden.tsx`.
  - `src/features/settings/SettingsScreen.tsx` — lối tắt mở Không gian học & nút *"Dọn nhạc và hiệu ứng đã tải"* (giữ nguyên **`data-testid="settings-clear-audio-cache"`**!) gọi `cache.ts` (không sửa `offlinePack.ts`).
  - `vite.config.ts` — cập nhật PWA `manifest.theme_color`/`background_color` hợp Bản 0 `light` (`#F7F8FB`); thêm `AtmosphereDrawer`, `AmbientCanvas`, `bgmEngine`, `ambientSynth` vào `LAZY_CHUNK_GLOBS` & inline regex `lexicon-chunks:147`; đặt 2 rule **`lexicon-atmosphere-ui`** (`maxEntries: 40`) & **`lexicon-atmosphere-bgm`** (`maxEntries: 30`) **TRƯỚC** `lexicon-vault-shards` và `lexicon-audio` (`BA-17`).
  - Tests: `src/design/atmosphere/atmosphere.test.tsx` *(mới)*.
- **File CẤM SỬA:** `D:\English-assets/**`, `functions/**`, `src/core/storage/db.ts`, `src/games/v1-daily-run/**`, `src/app/screens/HubScreen.tsx`, `src/features/settings/offlinePack.ts`.
- **Mẫu `brief` chuẩn (`r-a3`, `gemini-4-neon-high`, `workspace="inherit"`):** Trỏ `D:\English-wt\AT-A`, trích nguyên văn `INV-AT-01..02`, `INV-AT-05..06`, `INV-AT-08..12`, `BA-01`, `BA-08..11`, `BA-14..15`, `BA-17..19` + `02-SPEC` §1, §2.2, §4. Qua sạch Cổng `GA3` (`tsc`, `vitest`, `build`, `size-budget --strict-leaks` `Precache ≤ 1500 KiB`, `qa:colors=0`, `qa:contrast=0` đủ 7 bảng, `qa:jargon=0`).

- **Kiểm Cổng `GA3` (`rv-GA3`, `gemini-4-hydrogen-high`):** Kiểm toàn bộ Cổng `GA3`, xác nhận `dist/theme-boot.js` có mặt trong precache và 0 inline script vi phạm CSP, thẻ đọc `alpha = 1`. Merge `A3` về `master`, rebase `AT-A` → **DỪNG BÁO BANG!**

---

## 5. Mốc A-III — E2E 5 Không Gian, Hồi Quy 17 E2E, Kiểm Tay iPhone Thật & Chấm Mù Đóng V4 (`A4`)

### 5.1 Task `r-a4-e2e-polish` (`Lane AT-A` · `D:\English-wt\AT-A` · `gemini-4-neon-medium`)
- **File ĐƯỢC PHÉP sửa/tạo:**
  - `e2e/atmosphere.spec.ts` *(mới)* — kiểm đủ:
    1. Bản 0 `standard + light` mặc định (0 wallpaper, 0 Ambient Canvas, 0 BGM, vẫn giữ Lexi khung & juice).
    2. **FOUC reload 10 lần liên tiếp** với `atmosphere=lofi`: màu nền ngay lúc `DOMContentLoaded` = `#F5ECE0` (và kiểm thêm `ocean` = `#EBF7FC`) 10/10, `CLS = 0`, **`0` lỗi console CSP (`script-src 'self'`)**.
    3. Đi phím `Tab` & `←→` qua `AtmosphereDrawer` & 5 Không gian, đổi không gian không đóng drawer, thẻ đọc có `getComputedStyle(card).backgroundColor` `alpha = 1`.
    4. Vào `X1` (`examLock`) → ép Bản 0 đơn sắc + tắt nhạc; thoát `X1` → tự khôi phục đúng Không gian đã chọn trước đó (`db.kv` không bị ghi đè).
    5. Auto-Ducking + gợi ý nhẹ khi Phonk gặp `R*/W*/N4` + nút dọn `lexicon-atmosphere` tách khỏi `lexicon-audio`.
    6. Offline / R2 fallback CSS mesh 0 KB (dùng `page.route('**/vault/atmosphere/**', r => r.abort('failed'))`, kiểm `0` `pageerror`, `0` ảnh `<img>` vỡ, icon 3D tự rơi về SVG sạch).
    7. `INP ≤ 200 ms` (`CPU ×4`), `axe-core` = `0` lỗi trên cả **5 Không gian**, `e2e/motion.spec.ts` `0` infinite / `0` transform, `0 px` tràn ngang ở `360/375/390/1280`, `AudioContext running <= 1`.
  - Chạy và kiểm tra toàn bộ **12 `coreSpecs` trong `verify:all`** (gồm `a11y`, `motion`, `speaking-suite`, `juice`, `offline`, `exam-and-planner` + `vocab-studio` + `atmosphere`) sau khi mặc định đổi từ `dark` sang `light`; chỉ sửa tối thiểu nếu test cũ giả định cứng mặc định là `dark` mà không set `data-theme="dark"`. *(Ghi chú `NHẸ-04`: `e2e/screenshots.spec.ts:13` có sẵn drift tiêu đề cũ không thuộc `verify:all`.)*
  - `docs/plan-tong-max/HUONG-DAN-CLOUDFLARE-PRIVATE.md` — bổ sung lệnh `rclone sync "D:\English-assets\atmosphere" "cf-r2:lexicon-vault-private/atmosphere"`.
  - Vá mọi lỗi từ `rv-GA4-A & B`.

### 5.2 Mốc Kiểm Tay iPhone Thật (Bang Thực Hiện) & Chấm Mù 2 Reviewer (`GA4`)
1. **Nhắc Bang kiểm tay 4 ca trên iPhone thật** (`C-AT-05`, xem [`06-CHECKLIST-THAO-TAC-CUA-BANG.md`](06-CHECKLIST-THAO-TAC-CUA-BANG.md) Mốc 6) và ghi kết quả vào `D:\English\PROGRESS.md`:
   - (1) Công tắc bật/tắt lớp + nút âm lượng cứng iPhone hoạt động đúng (không có dead slider).
   - (2) Chuyển bài tự động & bấm `⏮⏭` mượt, không "tạch".
   - (3) Khóa màn hình `60 giây` rồi mở lại — nhạc phát tiếp hoặc dừng sạch (cấm kẹt câm không phát lại được; synth WebAudio hiện chip *"Chạm để nghe tiếp"* nếu bị WebKit 291892).
   - (4) Vào Speaking `S1/S2` bấm ghi âm rồi nghe lại file `.m4a` — **0% nhạc nền lọt vào file thu**.
2. **Chạy 2 Reviewer độc lập chấm mù song song (`swarm`, cấm đăng điểm lên board):**
   - `rv-GA4-A` (`gemini-4-carbon-high`, PW port `4490`) → `D:\English\docs\dieu-phoi-iceelse-v4\REVIEW-GA4-A.md`
   - `rv-GA4-B` (`gemini-4-hydrogen-xhigh`, PW port `4520`) → `D:\English\docs\dieu-phoi-iceelse-v4\REVIEW-GA4-B.md`
   - Ngưỡng ĐẠT: cả 2 **`≥ 9.0/10`**, `0 CHẶN`, `0 NẶNG`, toàn bộ E2E + `verify:all` PASS 100%, 4 ca iPhone thật ĐẠT.
3. **Đóng sóng V4:** Nhạc trưởng merge `feat/atmosphere-a` về `master`, dọn worktree `D:\English-wt\AT-A`, kiểm `git status` sạch bí mật (`0` `.dev.vars`, `0` media R2), cập nhật `PROGRESS.md` & `07-TIEN-DO-DIEU-PHOI.md` → **Báo cáo tổng kết cho Bang!**
