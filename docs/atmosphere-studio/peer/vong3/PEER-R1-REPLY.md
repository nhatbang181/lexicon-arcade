# [PEER-R1-REPLY] Phản Biện Đối Lập Vòng 3 — Atmosphere Studio Theme Packs v2 (`GA0 → A4`)

> **Reviewer đối lập:** `peer-at-v2` (`gemini-4-hydrogen-xhigh`, fallback hợp lệ theo `/brainstorm` §B do Claude Code CLI chờ khung reset ~07:59 VN 28/11).
> **Phạm vi đối chiếu thật:** Đọc đủ 4 tài liệu v2 (`04-NGHIEN-CUU-FULL-THEME-PACK-V2.md`, `02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md`, `03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md`, `05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md`) + `00-DOC-TRUOC`, `06-CHECKLIST`, `07-TIEN-DO` và kiểm chéo trực tiếp mã nguồn `D:\English` + gói tài nguyên `D:\English-assets\atmosphere\`.

## 1. Chấm điểm sẵn sàng triển khai (`GA0 → A4`)

- **Điểm tổng hợp: `7.4 / 10`**
- **Đánh giá ngắn:** Kiến trúc 2 trục (`data-theme` × `data-atmosphere`), phân cực sáng/ấm + tối dịu, đẩy 100% 6 lớp media ra R2 (`0` byte Precache), giữ `ts-fsrs@6.0.0` và bộ asset thực tế trong `D:\English-assets\atmosphere\` (24 bg, 16 icon 3D, 8 VFX `.webp`, 4 SFX sprite `.m4a`, 19 BGM + 4 Ambience) là rất vững. Tuy nhiên, nếu giữ nguyên 4 tài liệu hiện tại để đưa vào `GA0 → A4`, worker `Neon` sẽ **vấp 3 lỗi `CHẶN` và 5 lỗi `NẶNG`** do lệch hợp đồng với `sfx.ts`, `Pill.tsx`, `HubScreen.tsx`, `SettingsScreen.tsx`, `index.html`, `internal-jargon.mjs` và file nguồn `DECISIONS.md` (`00-DOC-TRUOC`).
- **Kết luận: `CẦN VÁ TRƯỚC KHI TRÌNH BANG`**

---

## 2. Danh sách phát hiện chi tiết (kèm bằng chứng thật & câu vá)

### A. Lỗi `CHẶN` (3 lỗi — Bắt buộc vá trước `GA0`)

#### `CHẶN-01` · Real Theme SFX Sprites chỉ có `5` cue — gãy `7` cue hệ thống & `2` alias trong `sfx.ts`
- **Bằng chứng thật:**
  - `D:\English-assets\atmosphere\sfx\sfx-manifest.json:13-122` và `D:\English-assets\atmosphere\manifest.json:676-727` xác nhận 4 sprite (`phonk`, `lofi`, `brainwave`, `ocean`) **chỉ có đúng 5 cue**: `tap`, `correct`, `wrong`, `streak`, `flip`.
  - Trong `D:\English\src\core\audio\sfx.ts:5-28, 55-76`, `CANONICAL_SFX_CUES` có **12 cue + 8 alias**, còn `sfx.ts:386` chạy `const cueKey = name in this.spriteMap ? name : 'tap';`.
  - `RecapScreen.tsx:135,143` gọi `playSfx('tick')` và `playSfx('sessionDone')`; `TodayDashboard.tsx:579` gọi `playSfx('sessionDone')`; `V1DailyRun.tsx:905,1036` gọi `playSfx('flip')`, `playSfx('streak')`; ngoài ra còn `levelUp`, `countdownEnd`, `highlight`, `recordStart`, `recordStop`, `combo`, `page`.
  - Nếu `setAtmosphereProfile(id)` thay `this.howl` / `this.spriteMap` bằng sprite 5 cue của theme mà không giữ `baseHowl` hoặc map alias, **toàn bộ 7 cue hệ thống (`sessionDone`, `levelUp`, `tick`, `countdownEnd`, `highlight`, `recordStart`, `recordStop`) và `combo`/`page` sẽ bị rơi về tiếng `tap`**!
  - Đồng thời `02-SPEC` §3.3:221 viết `Howl({ src: ['/vault/atmosphere/sfx/<theme>.m4a'], sprite })`: thiếu khóa cứng `html5: false` (nếu dùng `html5: true` trên Safari iOS sẽ gửi `Range`, trễ 150–400 ms và vỡ polyphony 2 giọng) và hardcode dấu `/` đầu thay vì dùng `getBaseUrl()` (`sfx.ts:132`) nên sẽ hỏng nếu đổi `VITE_BASE_PATH`.
- **Câu vá cụ thể:**
  - Sửa `02-SPEC` §3.3 và `05-PLAYBOOK` §3.1: quy định rõ mô hình **2 lớp `Howl` trong `sfx.ts`**:
    1. Giữ nguyên `baseHowl` (`${base}assets/sfx/sfx.webm|mp3`, `DEFAULT_SFX_SPRITE`) cho 7 cue hệ thống (`sessionDone`/`goal`, `levelUp`/`levelup`, `tick`, `countdownEnd`/`timeup`, `highlight`/`reveal`, `recordStart`/`record_start`, `recordStop`/`record_stop`) và làm fallback khi `themeHowl` chưa nạp xong.
    2. Nạp lười `themeHowl` (`html5: false`, `src: [${getBaseUrl()}vault/atmosphere/sfx/${id}.m4a]`, thêm alias `combo: sprite.streak`, `page: sprite.flip`) cho 5 cue tương tác (`tap`, `correct`, `wrong`, `streak`/`combo`, `flip`/`page`).
    3. Định tuyến cả `playFoley()` (`sfx.ts:460,484,500` hiện nối thẳng `ctx.destination`!) lẫn bộ tổng hợp WebAudio 0 KB dự phòng qua `foleyMasterGain` (`gain <= 0.89`, tức `≤ -1 dBFS`).

#### `CHẶN-02` · Chữ nằm ngoài `<Card>` trượt WCAG `4.5:1` dưới scrim `18% → 38%` & sai số dòng `App.tsx`
- **Bằng chứng thật:**
  - `02-SPEC` §2.2:152 ghi *"bỏ `backgroundColor: 'var(--color-bg)'` đặc ở wrapper ngoài `App.tsx:123,149` & `PlayScreen.tsx:206`"*. Trên code thật `D:\English\src\app\App.tsx`: dòng `123` là `navigator.storage.persist()` và dòng `149` là `<Suspense>`; 2 wrapper thật đặt `backgroundColor: 'var(--color-bg)'` nằm ở **`App.tsx:146`** (nhóm `isFullscreenRoute`: `/play/*`, `/legacy`, `/exam`, `/vocab/study`, `/vocab/gym/`) và **`App.tsx:178`** (`ShellLayout`).
  - `02-SPEC` §2.2:155-156 hạ scrim toàn nền xuống `18% → 38%`, nhưng chỉ bảo vệ `header/sidebar` và `Card/Sheet/bài đọc/ô gõ/Drawer` (§2.2:164). Trong mã nguồn thật, **nhiều khối chữ nằm trực tiếp trên `<main>` không có nền `--color-surface`**:
    - `HubScreen.tsx:679-685` (tiêu đề `<h2>` + mô tả `<p>` của 6 Khu) và `HubScreen.tsx:720-727` (tiêu đề `Sắp có`).
    - `VocabGymScreen.tsx:211` (`<h3>` 3 nhóm Phòng tập dùng `--color-text-dim`) và `VocabGymScreen.tsx:266` (`<h3>` `Chưa đủ thẻ để mở` dùng `--color-text-faint`).
    - `SettingsScreen.tsx:1963-1976` (nút phiên bản cuối trang dùng `--color-text-dim`).
    - Màn trong `isFullscreenRoute` (`App.tsx:146`, `PlayScreen.tsx:206,278`) trên Desktop `≥ 1024px` (nơi §2.2:157 không tắt ảnh nền): mọi chữ/nhãn ngoài `<Card>` trong `/play/*`, `/vocab/study`, `/vocab/gym/*` sẽ đè thẳng lên tranh `18%–38%` scrim!
  - **Tính toán tương phản thật:** Với scrim `30%` màu `--color-bg` của `ocean` (`#EBF7FC`, $L = 0.912$) đè lên vùng ảnh tối ($L \approx 0.02$), nền pha có $L_{blend} = 0.288 \implies$ `--color-text-dim` (`#2E4F68`, $L \approx 0.075$) chỉ còn **`2.70:1 < 4.5:1`**. Với `phonk` (`#120B24`, $L = 0.005$) scrim `38%` đè lên đốm neon sáng ($L \approx 0.75$), nền pha có $L_{blend} = 0.467 \implies$ ngay cả `--color-text` (`#F5F0FF`, $L = 0.896$) chỉ còn **`1.83:1 < 4.5:1`**.
- **Câu vá cụ thể:**
  - Sửa `02-SPEC` §2.2:152 & `05-PLAYBOOK` §4.1:114 từ `App.tsx:123,149` thành **`App.tsx:146,178`**.
  - Bổ sung vào `02-SPEC` §2.2 & `INV-AT-02`: (a) Mọi tiêu đề/nhãn/footer đứng ngoài `<Card>` trong `HubScreen.tsx:667-686,720-727`, `VocabGymScreen.tsx:211,266`, `SettingsScreen.tsx:1963` phải bọc khung/dải nền `color-mix(in srgb, var(--color-surface) 92%, transparent)` (hoặc `var(--color-surface)` đặc) để luôn đạt `≥ 4.5:1`; (b) Trên vùng giữa chứa bài luyện (`max-w-[1200px]` ở Desktop hoặc các route `App.tsx:146`: `/play/*`, `/vocab/study`, `/vocab/gym/*`), hoặc giữ nền đặc `--color-bg` khi làm bài, hoặc nâng scrim vùng trung tâm nội dung lên `≥ 86%` `--color-bg` và chỉ giữ `18%–38%` ở 2 lề rộng & khoảng thoáng đầu trang.

#### `CHẶN-03` · `00-DOC-TRUOC-VA-BAN-DO-TONG.md` và `06-CHECKLIST-THAO-TAC-CUA-BANG.md` còn nguyên thông số v1 — sẽ ghi luật sai vào `DECISIONS.md` ở `GA0`
- **Bằng chứng thật:**
  - `05-PLAYBOOK` §2.1 #6 (dòng 51) chỉ đạo ở `GA0`: *"Ghi mục `## G. Quyết định Atmosphere Studio` vào `D:\English\DECISIONS.md` (từ `00-DOC-TRUOC-VA-BAN-DO-TONG.md` §5.2)"* — mà `DECISIONS.md` là file ưu tiên cao nhất khi có mâu thuẫn (`AGENTS.md`).
  - Trong `00-DOC-TRUOC-VA-BAN-DO-TONG.md` hiện tại:
    - Dòng `36`: còn tên v1 `"Tiếng ồn êm"`, `"Biển đêm"`, `"Lofi nâu ấm"`.
    - Dòng `169` (`D-AT-02`): ghi `≤ 120 KB PC / ≤ 65 KB mobile (L* ≤ 35)`, scrim `72→90→100%` & `65→92%` (trái hoàn toàn v2).
    - Dòng `170, 172` (`D-AT-03`, `D-AT-05`): ghi `SFX tổng hợp 0 KB`, thiếu `ocean-music-1..4`, `vfx/*.webp`, `icons/`.
    - Dòng `173` (`D-AT-06`): ghi `maxEntries ≤ 40 / ≤ 25 MB` (trái `maxEntries: 80` của v2).
  - Trong `06-CHECKLIST-THAO-TAC-CUA-BANG.md`:
    - Dòng `67` (Mốc 4): còn bắt Bang duyệt *"tối mịn ở 2/3 dưới"*.
    - Dòng `90, 94, 95` (Mốc 6): còn tên cũ `"Lofi đêm mưa"`, `"Tiếng ồn êm"`.
- **Câu vá cụ thể:**
  - Cập nhật ngay `00-DOC-TRUOC-VA-BAN-DO-TONG.md` (§2.1 #3, §3 cây luồng `A1–A4`, §5.2 `D-AT-01..07`) và `06-CHECKLIST-THAO-TAC-CUA-BANG.md` (Mốc 4, Mốc 6) khớp 100% gói 6 lớp v2 **trước khi** Nhạc trưởng mở cổng `GA0`.

---

### B. Lỗi `NẶNG` (5 lỗi — Cần vá trong spec/playbook trước khi code)

#### `NẶNG-01` · Màu `ocean` (`#047857`, `#9A5B00`) & `lofi` (`#266B3F`) trượt `4.5:1` trong `<Pill>` và chip `color-mix` thực tế (`contrast.mjs` chưa bắt)
- **Bằng chứng thật:**
  - `02-SPEC` §2.1:137,141,143 chọn cho `ocean`: `--color-reading: #047857`, `--color-correct: #047857` ($L = 0.1415$), `--color-partial: #9A5B00` ($L = 0.1435$), `--color-surface: #FFFFFF`, `--color-surface-2: #DCEFF8` ($L = 0.8374$).
  - Trên `<Pill>` (`src/design/components/Pill.tsx:38-53`), các tone `reading`, `correct`, `partial` giữ nguyên màu gốc trên nền `color-mix(in srgb, ${color} 14%, var(--color-surface))`:
    - `ocean` `Pill tone="partial"` (`#9A5B00` trên nền pha `#F1E8DB`, $L=0.8155$): **`4.47:1 < 4.5:1`** (trượt `axe-core`!).
    - `ocean` `Pill tone="reading"` / `tone="correct"` (`#047857` trên nền pha $L=0.8098$): **`4.49:1 < 4.5:1`** (trượt `axe-core`!).
  - Trên `HubScreen.tsx:538-541` (`color: var(--color-correct)` trên `color-mix(in srgb, var(--color-correct) 14%, var(--color-surface-2))`):
    - `ocean`: `#047857` trên nền pha $L=0.6864$ = **`3.85:1 < 4.5:1`**!
    - `lofi`: `#266B3F` ($L=0.1128$) trên `14% #266B3F + 86% #EBDEC9` ($L=0.6079$) = **`4.04:1 < 4.5:1`**!
  - Trên `StatsScreen.tsx:774-779` (`16% correct + 84% surface`): `ocean` chỉ đạt **`4.35:1 < 4.5:1`**.
  - Ngoài ra `05-PLAYBOOK` §2.1 #3:46 giữ cả `['bg', bg, 4.5]` lẫn `['on-accent', bg, 4.5]`, trong khi `Button.tsx:75`, `VocabStudioScreen.tsx:350`, `VocabGymScreen.tsx:197` đều dùng `--color-on-accent` (không dùng `--color-bg`).
- **Câu vá cụ thể:**
  - Trong `02-SPEC` §2.1: hạ độ sáng `ocean` `--color-reading`/`--color-correct` `#047857 → #065F46` ($L=0.095$, vào `Pill` đạt `6.14:1`, `Hub` chip đạt `5.11:1`), `ocean` `--color-partial` `#9A5B00 → #854D0E` (`Pill` đạt `5.86:1`), và `lofi` `--color-reading`/`--color-correct` `#266B3F → #1B5E34` (`Hub` chip đạt `4.85:1`).
  - Trong `05-PLAYBOOK` §2.1 #3 (`contrast.mjs`): thay `['bg', bg, 4.5]` bằng `['on-accent', bg, 4.5]`; bổ sung kiểm các accent trên `'surface-2'` và kiểm giả lập nền pha `16%` (`color-mix`) với `surface` / `surface-2`; nhắc đặt khối `:root[data-atmosphere="<id>"]` chỉ chứa CSS variables (không lồng `{}` của Theme Chrome bên trong) để regex `contrast.mjs:15` không bị gãy.

#### `NẶNG-02` · Rò `ensurePlaybackAudioSession()` trên `touchend` (`sfx.ts` & `trackPlayer.ts`) và nguy cơ đóng nhầm `foleyCtx`
- **Bằng chứng thật:**
  - `src/core/audio/sfx.ts:233,268` gọi cứng `ensurePlaybackAudioSession()`, trong khi `bindLifecycleListeners()` (`sfx.ts:255-264`) kích hoạt `resumeAudioContext()` ở **mọi cú chạm `touchend`** và `visibilitychange`, còn `AudioProvider.tsx:117` tự gọi `sfxEngine.init()` sau 200ms ở tương tác đầu ngay cả tại Bản 0 không có BGM! `trackPlayer.ts:321,326` cũng gọi thẳng `ensurePlaybackAudioSession()`.
  - Nếu `A2` chỉ thêm `syncAudioSession()` mà không thay 2 chỗ gọi cứng ở `sfx.ts:233,268` và `trackPlayer.ts:321,326`, mọi cú chạm màn hình trên iPhone đều ép `audioSession.type = 'playback'`, vi phạm `BA-04` (cắt Spotify/Apple Music dù chỉ phát SFX).
  - Thêm nữa, `sfx.ts:177-179` có `closeStandaloneFoleyCtx()` tự `.close()` `this.foleyCtx` khi thấy `Howler.ctx` xuất hiện — nếu `getSharedAudioContext()` từng trả về `this.foleyCtx` cho `bgmEngine`/`ambientSynth`, toàn bộ node âm thanh nối trên đó sẽ chết cứng khi `init()` chạy sau!
- **Câu vá cụ thể:**
  - Cập nhật `05-PLAYBOOK` §3.1 (`A2`): (1) thay mọi lời gọi `ensurePlaybackAudioSession()` trong `sfx.ts:233,268` và `trackPlayer.ts:321,326` bằng `syncAudioSession(hasLongFormPlayback)` đọc cờ trạng thái từ `bgmEngine`, `ambientSynth`, `trackPlayer`; (2) `getSharedAudioContext()` luôn khởi tạo `Howl`/singleton dùng chung trước khi trả context, không bao giờ đóng `AudioContext` đã cấp cho `bgmEngine`/`ambientSynth`; (3) lưu ý `sfx.test.ts:10-12` đang mock `Howler` chỉ có `ctx`, khi thêm `Howler.autoSuspend = false` cần giữ an toàn cho test.

#### `NẶNG-03` · Hướng dẫn sửa `internal-jargon.mjs` ở `05-PLAYBOOK` §2.1 #5 làm gãy chính `SettingsScreen.tsx:1211,1231`!
- **Bằng chứng thật:**
  - `scripts/qa/internal-jargon.mjs:13-20` tách 2 regex: `JARGON` (quét toàn `src/`) và `STRICT_V4_JARGON` (`\bWebAudio\b|\bLUFS\b|GainNode|Workbox|\bBGM\b|\bSFX\b|\bDPR\b`, chỉ quét `src/features/vocab/`, `src/design/atmosphere/`, `extensions/iceelse-clipper/src/`).
  - Trong code thật `D:\English\src\features\settings\SettingsScreen.tsx:1211,1231` đang có sẵn chuỗi `"Âm thanh & Hiệu ứng (SFX)"` và `aria-label="Âm lượng SFX"`.
  - Nhưng `05-PLAYBOOK` §2.1 #5 (dòng 50) lại ghi: *"Bảo đảm regex `JARGON` bắt trọn jargon Atmosphere: `WebAudio|Binaural|Isochronic|\bGamma\b|\bAlpha\b|\bVFX\b|\bSFX\b|\bBGM\b|\bFPS\b|\bDPR\b|\bLUFS\b|GainNode|Workbox`"* — nếu worker đưa `\bSFX\b` từ `STRICT_V4_JARGON` vào `JARGON` chung, cổng `GA0` (`npm run qa:jargon`) sẽ fail ngay tại `SettingsScreen.tsx`!
  - Đồng thời, `internal-jargon.mjs` hiện **chưa có** `\bGamma\b|\bAlpha\b` ở cả 2 regex, và `isStrictV4Path` (`lines 17-20`) chưa bao gồm `src/app/providers/AtmosphereProvider.tsx`.
  - Về 22 chuỗi `tuoi-teen` trong `02-SPEC` §4.3: **22/22 chuỗi + `"Dùng nút âm lượng máy"` đã sạch 100%**, không đụng cả `JARGON` lẫn `STRICT_V4_JARGON`.
- **Câu vá cụ thể:**
  - Sửa `05-PLAYBOOK` §2.1 #5: giữ nguyên nhóm `\bWebAudio\b|\bSFX\b|\bBGM\b|\bLUFS\b|GainNode|Workbox|\bDPR\b` trong `STRICT_V4_JARGON`, chỉ bổ sung `\bGamma\b|\bAlpha\b` vào `STRICT_V4_JARGON`, và thêm `'src/app/providers/AtmosphereProvider.tsx'` vào `isStrictV4Path`.

#### `NẶNG-04` · Hai thẻ `<meta name="theme-color">` trong `index.html:14-15` làm hụt `theme-boot.js` & xung đột `ThemeProvider.tsx:95-99` với `examLock`
- **Bằng chứng thật:**
  - `D:\English\index.html:14-15` đang khai báo **2 thẻ**: `<meta name="theme-color" content="#0B0F1A" media="(prefers-color-scheme: dark)" />` và `<meta name="theme-color" content="#F7F8FB" media="(prefers-color-scheme: light)" />`. Đoạn `public/theme-boot.js` ở `02-SPEC` §1.1:65 dùng `document.querySelector('meta[name="theme-color"]')` chỉ cập nhật thẻ đầu tiên (thẻ `dark`), khiến Safari iOS ở chế độ Light Mode vẫn ăn `#F7F8FB` từ thẻ thứ hai!
  - `src/app/providers/ThemeProvider.tsx:95-99` tự động gọi `root.removeAttribute('data-mode')` khi `theme !== 'exam'`. Nếu `<ThemeProvider>` bọc ngoài `<AtmosphereProvider>` (`App.tsx:478`), `ThemeProvider` không biết trạng thái `examLock` từ `X1ExamRoom` và có thể vô tình xóa `data-mode="exam"` khi `theme === 'light'`.
- **Câu vá cụ thể:**
  - Trong `05-PLAYBOOK` §4.1 (`A3`): (1) gộp 2 thẻ `<meta name="theme-color" media=...>` trong `index.html:14-15` thành 1 thẻ duy nhất `<meta name="theme-color" content="#F7F8FB" />` (và dùng `querySelectorAll('meta[name="theme-color"]')` cho chắc); (2) đặt `<AtmosphereProvider>` bọc ngoài `<ThemeProvider>` hoặc chuyển trách nhiệm gắn/gỡ `data-mode="exam"` sang `AtmosphereProvider` (đọc `theme` + `examLock`).

#### `NẶNG-05` · `AmbientCanvas.tsx` (rò `ImageBitmap`, `z-index`), `ThemeAccentIcon` (header `360px`/offline) và bẫy `console.error` 404 trong E2E
- **Bằng chứng thật:**
  - `02-SPEC` §2.3:175 cho phép `createImageBitmap` nhưng không quy định `bitmap.close()` khi đổi theme/unmount (dễ rò GPU texture trên Safari và vẽ nhầm bitmap cũ nếu tải bất đồng bộ không có `AbortController`), đồng thời chưa chỉ rõ `z-index` của `AmbientCanvas` (khác `fxCanvas.ts:88` đang dùng `var(--z-fx, 20)` đè lên nội dung).
  - `02-SPEC` §2.2.2:162 yêu cầu thay icon Streak/XP bằng 3D `.webp` (`64×64`) trên Header/Sidebar (`App.tsx:254,267,319,323`). Trên Mobile Header `360px` (`App.tsx:282-327`), nếu không khóa kích thước SVG tương đương (`w-3.5 h-3.5` / `w-4 h-4` `shrink-0`) và không có `onError` đổi sang Lucide SVG dự phòng, icon `<img>` bị lỗi R2 sẽ hiện khung ảnh vỡ và làm tràn `360px`.
  - `05-PLAYBOOK` §5.1:137 yêu cầu test `R2 404 fallback CSS mesh (0 lỗi console đỏ)` trong `e2e/atmosphere.spec.ts`. Thực tế Chromium luôn bắn `console.error` (`Failed to load resource: the server responded with a status of 404`) ở tầng mạng ngay cả khi JS bắt lỗi, tương tự như `e2e/offline.spec.ts:137` từng phải lọc `ERR_INTERNET_DISCONNECTED`.
- **Câu vá cụ thể:**
  - `AmbientCanvas.tsx` dùng `new Image()` + `await img.decode()` (hoặc bắt buộc `bitmap.close()` + token hủy khi đổi theme), đặt `z-index: var(--z-content, 0)` (nằm trên `AtmosphereBackdrop` và dưới `<main>`).
  - `ThemeAccentIcon` khóa `width/height` theo từng slot (`14–16px` trên Header/Sidebar `App.tsx`, `32px` ở `TodayDashboard.tsx:774,807`), `alt=""`, `onError` chuyển về icon Lucide/SVG phẳng (`CLS = 0.00`).
  - Ở `e2e/atmosphere.spec.ts` ca offline/R2 fallback: dùng `page.route('**/vault/atmosphere/**', r => r.abort('failed'))` hoặc kiểm `pageerror` + lọc lỗi resource 404 có chủ đích thay vì khẳng định 0 log mạng 404 của trình duyệt.

---

### C. Lỗi `NHẸ` (4 mục — Đồng bộ tài liệu & rà soát nhỏ)

1. **`NHẸ-01` · Sai tên script & thông số v1/v2 lệch nhau rải rác trong 4 tài liệu + `verify_atmosphere_pack.py`:**
   - `PEER-R1-REQUEST.md` gọi `scripts/qa/color-audit.mjs` — script thật trong `package.json:17` là **`scripts/qa/hardcoded-colors.mjs`** (hiện `SKIP_FILES` ở dòng 10 đã bỏ qua `src/design/tokens.css`, nên `rgba(...)` trong `tokens.css` không bị `qa:colors` báo lỗi; nhưng các file `.ts/.tsx` trong `src/design/atmosphere/**` tuyệt đối không được viết `rgba(digit...)` hay `#hex` vì dính regex `FUNC`/`HEX` dòng 29-30!). Ngoài ra `Sheet.tsx:56` và `Modal.tsx:48` đang dùng `backdrop-blur-xs`, nên `AtmosphereDrawer` phải tự dựng panel riêng thay vì tái dùng `Sheet.tsx` nguyên xi (`02-SPEC` §4.3:268 cũng không phủ tối toàn màn trên Desktop).
   - `04-NGHIEN-CUU:17` và `02-SPEC:28` còn ghi `≤ 240 KB PC / ≤ 120 KB Mob` trong khi `02-SPEC:298`, `03-LUAT:112`, `05-PLAYBOOK:13` và `verify_atmosphere_pack.py:105` đều là **`≤ 300 KB / ≤ 150 KB`** (khớp `manifest.json:217,227`: `phonk-2-pc.webp = 282.7 KB`, `phonk-2-mob.webp = 138.2 KB`).
   - Scrim lệch số: `04-NGHIEN-CUU:49` (`26%→48%`), `02-SPEC:14` (`18%→42%`), `02-SPEC:156` (`18%→38%`); số tranh lúc ghi `12` (`02-SPEC:13,24`), lúc `24` (`02-SPEC:298` — nên ghi rõ `12 cảnh / 24 file PC+Mob`); giới hạn icon lúc ghi `≤ 6 KB / ≤ 3 KB` (`02-SPEC:161-162`), lúc `≤ 18 KB / ≤ 8 KB` (`02-SPEC:299`, `verify_atmosphere_pack.py:255,267`).
   - `verify_atmosphere_pack.py:6-9,59-69` còn docstring `L* <= 35` & `120/65 KB` cũ dù `main()` đã kiểm chuẩn v2; `07-TIEN-DO:16` còn số liệu `GA1` cũ (`17.95 MB`, `6 Phonk + 7 Lofi`).

2. **`NHẸ-02` · Sai dòng `App.tsx:325` & lệch nhẹ giữa `02-SPEC` với code màn hình:**
   - `02-SPEC` §4.2:264 trỏ nút dọn bộ nhớ trong banner quota ở `App.tsx:325` — thực tế nút xóa cache nằm ở **`App.tsx:351-363`** (hiện chỉ xóa `'lexicon-audio'`).
   - `02-SPEC` §2.2.2:162 nhắc *"tiêu đề Góc Tập Trung / Today"* — không có màn tên `"Góc Tập Trung"` trong code; chỗ thật là `TodayDashboard.tsx:774,807,1055` (`Mục tiêu hôm nay`).
   - `02-SPEC` §2.2:157 nói *"Giữ tùy chọn tắt ảnh nền"* ở mobile `/play/*`, còn `05-PLAYBOOK:108` nói tắt thẳng trên mobile `/play/*` (nếu là tùy chọn thì chưa có mục/chuỗi trong 6 khối `AtmosphereDrawer` §4.3 — nên chốt tắt mặc định trên mobile `/play/*` là hợp lý nhất).
   - Khi cập nhật chữ nút dọn cache ở `SettingsScreen.tsx:1423` thành *"Dọn ảnh với nhạc đã tải"* (`02-SPEC:286`), phải giữ nguyên `data-testid="settings-clear-audio-cache"`.

3. **`NHẸ-03` · Tách callback cho `duckingCoordinator.ts` & ghi chú dung lượng `lexicon-atmosphere` (`maxEntries: 80`):**
   - `duckingCoordinator.ts` được `recorder.ts`, `trackPlayer.ts`, `V1DailyRun.tsx`, `N4InputGarden.tsx` gọi trực tiếp, nên **tuyệt đối không import tĩnh** `bgmEngine.ts` hay `ambientSynth.ts` (dùng cơ chế đăng ký listener `registerDuckHandler`), đảm bảo 2 module này chỉ dynamic `import()` trong `AtmosphereProvider.tsx` (`BA-11`).
   - Đối chiếu tổng số file thật trong `manifest.json` + `sfx-manifest.json`: `24 (bg) + 16 (icons) + 8 (vfx) + 4 (sfx) + 1 (sfx-manifest.json) + 19 (bgm) + 4 (ambience) =` **`76` mục** (1 thiết bị thực tải `64` mục nếu không đổi qua lại PC/Mobile), tổng dung lượng toàn bộ kho = **`~29.5 MB`** (1 thiết bị ≈ `~27.0–28.3 MB`). Ngưỡng `maxEntries: 80` vừa khít hiện tại nhưng chỉ dư **4 chỗ**; nếu tương lai thêm BGM dễ đẩy LRU đuổi mất file icon/VFX `4 KB`. Có thể giữ `80` cho v2 (đã có `purgeOnQuotaError: true` + nút dọn cả `lexicon-atmosphere` & `lexicon-audio`), hoặc tách `lexicon-atmosphere-ui` (`bg/icons/vfx/sfx/json`, `maxEntries: 60`) và `lexicon-atmosphere-bgm` (`bgm/*.m4a`, `maxEntries: 30`).

4. **`NHẸ-04` · Đếm số E2E trong `verify-all.mjs` & drift sẵn ở `e2e/screenshots.spec.ts:13`:**
   - `03-LUAT:119` và `05-PLAYBOOK:139` nhắc *"17 bộ E2E gốc"*, trong khi `scripts/qa/verify-all.mjs:122-135` chạy **12** `coreSpecs` (cộng `vocab-studio` và `atmosphere` thành 14 bộ trong cổng tự động). Đồng thời `e2e/screenshots.spec.ts:13` hiện có sẵn bug drift cũ (`expectedHeading: '12 Chế độ luyện IELTS 8.0'` trong khi `HubScreen.tsx:515` là `'Sảnh 6 Khu · 18 Chế độ luyện IELTS 8.0'`), cần ghi chú để `r-a4` không bị bất ngờ nếu chạy riêng `screenshots.spec.ts`.

---

## 3. Tóm tắt kiểm chéo nhanh 7 góc

| # | Góc kiểm tra | Trạng thái | Ghi chú cốt lõi |
|---|---|---|---|
| 1 | WCAG AA (`ocean`, `lofi`) + `tokens.css` + `contrast.mjs` + `qa:colors` | ❌ `CHẶN` + `NẶNG` | Scrim `18–38%` làm trượt tương phản text ngoài `<Card>` (`HubScreen`, `VocabGymHub`, `SettingsScreen`, `App.tsx:146,178`); `ocean`/`lofi` trượt `4.5:1` trong `Pill.tsx` (`4.47:1`), `HubScreen` (`3.85:1`), `StatsScreen` (`4.35:1`). Script thật là `hardcoded-colors.mjs` (đã bỏ qua `tokens.css`). |
| 2 | Real SFX Sprites `.m4a` + Howler + Safari iOS + `audioSession` | ❌ `CHẶN` + `NẶNG` | `sfx-manifest.json` chỉ có 5 cue (làm 7 cue hệ thống trong `sfx.ts` rơi về `tap`); `sfx.ts:233,268` & `trackPlayer.ts:321,326` còn gọi cứng `ensurePlaybackAudioSession()` trên mọi `touchend`; thiếu khóa `html5: false` + `getBaseUrl()` + bảo vệ `foleyCtx`. |
| 3 | VFX Sprite `.webp` (`AmbientCanvas.tsx`) & Safari/Memory/CORS | ⚠️ `NẶNG` | Same-origin `/vault/*` sạch CORS, nhưng thiếu `bitmap.close()` + token hủy khi đổi theme, chưa tách `z-index` khỏi `var(--z-fx, 20)`, và bẫy Chromium `console.error` khi HTTP 404 trong E2E. |
| 4 | 3D Theme Icons + CLS + Offline + `juice` / `a11y` | ⚠️ `NẶNG` | `App.tsx` header mobile `360px` phải khóa kích thước icon (`14–16px`) + `onError` fallback SVG để giữ `CLS=0`; không chạm Bản 0 nên `juice.spec.ts` & `a11y.spec.ts` an toàn. |
| 5 | Workbox `lexicon-atmosphere` (`maxEntries: 80`) & dung lượng | ⚠️ `NHẸ` | Tổng kho đúng `76` file (`~29.5 MB`, 1 thiết bị `64` file ≈ `27–28.3 MB`), `maxEntries: 80` vừa khít (dư 4 slot), cần nhớ `sfx-manifest.json` chiếm 1 slot và sửa dòng dọn cache `App.tsx:351-363`. |
| 6 | Chuỗi `tuoi-teen` & `internal-jargon.mjs` | ⚠️ `NẶNG` | 22/22 chuỗi + `"Dùng nút âm lượng máy"` sạch 100%, nhưng `05-PLAYBOOK:50` xui đưa `\bSFX\b` vào `JARGON` chung sẽ đánh sập `SettingsScreen.tsx:1211,1231`; còn thiếu `\bGamma\b|\bAlpha\b` ở `STRICT_V4_JARGON`. |
| 7 | Đồng bộ giữa 4 tài liệu v2 & bộ điều phối | ❌ `CHẶN` | `00-DOC-TRUOC` (§5.2 `D-AT-01..07`) & `06-CHECKLIST` vẫn còn thông số v1 (`L* ≤ 35`, `≤ 120 KB`, `SFX 0 KB`, `maxEntries: 40`, tên cũ) và sẽ ghi sai vào `DECISIONS.md`; `index.html:14-15` có 2 thẻ `theme-color`; `ThemeProvider:95-99` đụng `examLock`. |
