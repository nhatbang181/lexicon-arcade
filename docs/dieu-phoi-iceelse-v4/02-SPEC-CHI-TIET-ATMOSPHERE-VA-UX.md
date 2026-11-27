# 02 · ĐẶC TẢ CHI TIẾT CẤP THỰC THI — Atmosphere Studio & Nâng Cấp UI/UX/Optimize (`GA0 + A1 → A4`)

> **Nguồn sự thật kỹ thuật đầy đủ** cho toàn bộ Đợt 2 (`GA0`, `A1`, `A2`, `A3`, `A4`) trên **`D:\English`** + kho tài nguyên ngoài Git **`D:\English-assets\atmosphere\`**.
> Đã hợp nhất toàn bộ vá `C-AT-01..17`, `<!-- peer-R2 -->`, `vong2/PEER-R1-REPLY.md` (`9.6/10`) và 3 quyết định chốt của Bang.

---

## 1. Kiến Trúc 2 Trục (`data-theme` × `data-atmosphere`) & Bản 0 Mặc Định

### 1.1 Bản 0 Chuẩn Phòng Thi (`atmosphere: "standard"` + `theme: "light"`)
- **Mặc định người dùng mở app lần đầu:** `<html lang="vi" data-theme="light" data-atmosphere="standard">`.
- **Diện mạo Bản 0 hằng ngày (`standard` + `light`):**
  - Giấy trắng phẳng sạch kiểu web thi máy tính: thừa kế toàn bộ màu `light` + ghi đè 3 token hình khối: `--radius-lg: 4px; --radius-md: 4px; --shadow-card: none;` (viền `#E2E6EF`, `0` wallpaper, `0` BGM, `0` Ambient VFX, `0%` GPU nhàn rỗi).
  - **GIỮ NGUYÊN màu nhận diện 4 kỹ năng** ở Today/Hub/Stats/Vocab.
  - **GIỮ NGUYÊN linh vật Lexi ở màn khung và phản hồi học E0–E3 + SFX `tap`** khi luyện hàng ngày (**KHÔNG** ẩn Lexi / tắt `tap` ở Bản 0 để bảo toàn `DECISIONS.md:42` và `e2e/juice.spec.ts:291-312` — đã bị `peer-R2` bác bỏ khỏi `03-CLAUDE-DESIGN.md` §2.6!).
  - Bang vẫn có thể đổi `light / dark / exam` tùy ý khi ở `standard`.
- **Khóa Phòng Thi (`X1 Exam Room` & `?mode=exam` — `examLock` tạm thời):**
  - Khi vào `X1` hoặc `?mode=exam`, gọi `setExamLock(true)` trong `AtmosphereProvider` + `acquireAudioPriority('exam')`.
  - `examLock` tạm thời cưỡng chế `<html data-atmosphere="standard" data-mode="exam">` (đơn sắc `#374151`, ẩn Lexi, `Tier 0`, cắt 100% BGM/VFX/SFX trừ `timeup`) mà **TUYỆT ĐỐI KHÔNG ghi đè** `db.kv['atmosphere_prefs']` hay `localStorage['lexicon:atmosphere']`. Thoát `X1` → `setExamLock(false)` tự khôi phục đúng Không gian trước đó của Bang!
- **Lưu lựa chọn & 0 FOUC hợp chuẩn CSP (`BA-10`, `BA-19`):**
  - `ThemeProvider.tsx`: lưu `localStorage['lexicon:theme']`; **CHỈ** gắn `data-mode="exam"` lên `<html>` khi `theme === 'exam' && atmosphere === 'standard'` (hoặc khi `examLock === true`). Giữ nguyên `MutationObserver` trên `data-theme` để tương thích 100% `e2e/a11y.spec.ts`.
  - **File ngoài `D:\English\public\theme-boot.js`** (nạp bằng `<script src="./theme-boot.js"></script>` trong `<head>` của `index.html`, được Workbox precache, hợp lệ 100% với CSP `script-src 'self'` tại `vite.config.ts:48` — **CẤM inline `<script>` trần!**):
    ```js
    (() => {
      try {
        const root = document.documentElement;
        const t = localStorage.getItem('lexicon:theme');
        const a = localStorage.getItem('lexicon:atmosphere');
        const validT = t === 'dark' || t === 'light' || t === 'exam' ? t : 'light';
        const validA = a === 'standard' || a === 'phonk' || a === 'lofi' || a === 'brainwave' || a === 'ocean' ? a : 'standard';
        root.setAttribute('data-theme', validT);
        root.setAttribute('data-atmosphere', validA);
        if (validA === 'standard' && validT === 'exam') root.setAttribute('data-mode', 'exam');
        const bgMap = {
          phonk: '#0B0914',
          lofi: '#15110E',
          brainwave: '#0C0F12',
          ocean: '#07131C',
          standard: validT === 'dark' ? '#0B0F1A' : validT === 'exam' ? '#FFFFFF' : '#F7F8FB',
        };
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', bgMap[validA] || '#F7F8FB');
      } catch (_) {}
    })();
    ```

### 1.2 Hợp Đồng Kiểu Dữ Liệu (`src/design/atmosphere/types.ts` — Khóa tại `GA0`, **0 `#hex`/`rgba`**)
```ts
export type AtmosphereId = 'standard' | 'phonk' | 'lofi' | 'brainwave' | 'ocean';
export type NoiseColor = 'brown' | 'pink' | 'white';
export type BeatMode = 'off' | 'gamma40' | 'alpha10';
export type SleepTimerMinutes = 0 | 25 | 50;

export interface AtmospherePrefs {
  atmosphere: AtmosphereId;
  /** 'none' hoặc chỉ số wallpaper '1' | '2' | '3' */
  wallpaperVariant: '1' | '2' | '3' | 'none';
  bgmEnabled: boolean;
  /** 0..100 (chỉ áp dụng PC; iOS ẩn slider & dùng nút bật/tắt lớp + phím cứng) */
  bgmVolume: number;
  ambienceEnabled: boolean;
  ambienceVolume: number;
  noiseColor: NoiseColor;
  /** Mặc định 'off' theo C-AT-04 / C-AT-16 */
  beatMode: BeatMode;
  wearingHeadphones: boolean;
  /** Công tắc "Qua tab khác vẫn phát" — mặc định FALSE (C-AT-07) */
  playInBackground: boolean;
  /** Công tắc "Siêu mượt" (tắt Ambient Canvas & hạt, giữ màu/ảnh tĩnh/nhạc) */
  ultraSmooth: boolean;
  sleepTimerMin: SleepTimerMinutes;
}

export const DEFAULT_ATMOSPHERE_PREFS: AtmospherePrefs = {
  atmosphere: 'standard',
  wallpaperVariant: '1',
  bgmEnabled: false,
  bgmVolume: 45,
  ambienceEnabled: false,
  ambienceVolume: 35,
  noiseColor: 'brown',
  beatMode: 'off',
  wearingHeadphones: false,
  playInBackground: false,
  ultraSmooth: false,
  sleepTimerMin: 0,
};
```

---

## 2. Bảng 22 Token Màu WCAG AA (4 Họ Sắc `peer-R2`) & Mô Hình Sân Khấu – Trang Giấy

### 2.1 Bảng Token Chính Xác Cho `src/design/tokens.css`
Đặt 4 khối `:root[data-atmosphere="phonk"|"lofi"|"brainwave"|"ocean"]` **SAU** `[data-theme="exam"], [data-mode="exam"]` (specificity `(0,2,0)` thắng `[data-mode="exam"]`). Mọi màu chính giữ **`#hex` tĩnh** để `contrast.mjs` đo chính xác 100%:

| Token | `phonk` (Tím đêm neon) | `lofi` (Nâu ấm hổ phách) | `brainwave` (Than chì cực quang) | `ocean` (Biển đêm sâu) |
|---|---|---|---|---|
| `--color-bg` | `#0B0914` | `#15110E` | `#0C0F12` | `#07131C` |
| `--color-surface` | `#141024` | `#1E1915` | `#14181C` | `#0D1E2C` |
| `--color-surface-2` | `#1E1834` | `#29221C` | `#1D2329` | `#142B3E` |
| `--color-border` | `#746B96` | `#8A7B6C` | `#6F7C86` | `#5E8099` |
| `--color-border-strong` | `#8F85B2` | `#A39483` | `#8A98A2` | `#799DB7` |
| `--color-border-subtle` | `#241D3D` | `#332A22` | `#252C33` | `#1A354C` |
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
| `--color-boss-dim` | `#06050B` | `#0C0A08` | `#07090B` | `#040B11` |
| `--color-backdrop` | `rgba(6, 5, 11, 0.72)` | `rgba(12, 10, 8, 0.72)` | `rgba(7, 9, 11, 0.72)` | `rgba(4, 11, 17, 0.72)` |

*(Lưu ý: Trong `.reading-prose`, chữ dùng `var(--color-text-reading, var(--color-text))` trừ khi người học chọn 1 trong 4 chế độ giấy `.reading-prose[data-paper="cream"|"white"|"sepia"|"night"]` thì giấy đọc vẫn thắng màu không gian!)*

### 2.2 Mô Hình Sân Khấu & Trang Giấy (`C-AT-11`, `BA-17`)
- **Nền gốc chuyển lên `html`:** `html { background-color: var(--color-bg); }`, `#root { isolation: isolate; }`.
- Khi `:root[data-atmosphere]:not([data-atmosphere="standard"])`: đặt `body { background-color: transparent; }`, đồng thời bỏ `backgroundColor: 'var(--color-bg)'` đặc ở wrapper ngoài **`App.tsx:123, 149`** và **`PlayScreen.tsx:206`** (trừ `/exam`, `X1ExamRoom`, `/legacy`) để `<AtmosphereBackdrop>` (`position: fixed; inset: 0; z-index: -2; pointer-events: none`) không bị che đen!
- **Thẻ & mọi bề mặt đọc (`Card`, `Sheet`, bài đọc, ô gõ, Drawer) giữ `--color-surface` ĐẶC 100%** (bỏ hoàn toàn thẻ mờ 94%, cấm `backdrop-filter` trên card/list/canvas động).
- **Scrim tĩnh theo vùng (chỉ dùng `linear-gradient`, 0 `backdrop-filter`, 0 `mix-blend-mode`):**
  - Dải trên màn hình (`0–220 px`): phủ `--color-bg` độ đặc **`72% → 90% → 100%`** (giữ cả `--color-text-dim` đạt `≥ 4.5:1`).
  - Lề 2 bên Desktop (`≥ 1024 px`): phủ `--color-bg` độ đặc **`65% → 92%`** sát cột nội dung.
  - **Màn luyện `/play/*` trên Mobile (`< 1024 px`):** Tắt ảnh nền (hiển thị `--color-bg` đặc 100% của Không gian — mát máy & tập trung tuyệt đối).
- **Fallback CSS Mesh 0 KB:** Mỗi không gian có sẵn lớp `radial-gradient` tĩnh đẹp dùng biến `--color-*` (0 màu hex ngoài `tokens.css`) → hiển thị tức thì `< 16 ms` trước khi ảnh WebP giải mã xong bằng `await img.decode()` rồi cross-fade `opacity 0 → 1` (`320 ms`, `CLS = 0.00`). Nếu R2 chưa có ảnh hoặc mất mạng → giữ CSS mesh sạch, 0 ảnh vỡ!

### 2.3 Tách Lớp Chuyển Động (Vỏ vs Phản Hồi Học) & Đồng Bộ `docs/10` (`C-AT-13`)
- **Phản hồi học BẤT BIẾN ở cả 5 không gian:** đúng `220 ms`, sai rung `±6px × 3 / 300 ms`, lật thẻ `180 ms`, lún nút `60 ms`.
- **Đồng bộ nguồn duy nhất (`GA0`):** Sửa `docs/10-MOTION-AND-SOUND.md` về đúng giá trị trong `tokens.css:95-99` (`160 / 240 / 400 ms` + `cubic-bezier(0.2, 0.8, 0.2, 1)`) và đảm bảo `src/design/motion.ts` xuất đúng bộ số đó.
- **Vỏ app theo Không gian (`--dur-fast/base/slow`, `--ease-out` ghi đè trong `:root[data-atmosphere="..."]`):**

| Thông số | `standard` (Phòng thi) | `phonk` (Phonk) | `lofi` (Lofi đêm mưa) | `brainwave` (Tiếng ồn êm) | `ocean` (Biển đêm) |
|---|---|---|---|---|---|
| `--dur-fast / base / slow` | `100 / 140 / 200 ms` | `120 / 180 / 300 ms` | `180 / 280 / 480 ms` | `200 / 320 / 560 ms` | `180 / 300 / 520 ms` |
| `--ease-out` | `cubic-bezier(0.2,0,0,1)` | `cubic-bezier(0.2,0.9,0.1,1)` | `cubic-bezier(0.3,0.7,0.2,1)` | `cubic-bezier(0.4,0,0.2,1)` | `cubic-bezier(0.25,0.6,0.3,1)` |
| Ambient Canvas (Tier 3 / Tier 2) | `0 / 0` | `12 / 8` vệt ngang 40–90px ở 12% mép trên/dưới (`30/24fps`) | `20 / 12` hạt mưa nghiêng 12° (`30/24fps`) | `0 / 0` (chỉ vòng thở CSS 8s `0.05↔0.12`, tắt khi `reduced-motion`) | `14 / 8` đốm sáng 3–6px ở 15% mép trên (`30/24fps`) |
| Hạt mừng tối đa & Màu (`emit.ts`/`celebrate.ts`) | `0` (E0–E3 vẫn giữ) | `≤ 10` (`info` + `speaking`, 380ms) | `≤ 8` (`info` + `writing`, 600ms) | `≤ 6` (`info`, 700ms) | `≤ 8` (`info` + `listening`, 650ms) |

---

## 3. Kiến Trúc Âm Thanh 2 Đường (PC vs iOS), WebAudio Synth 0 KB & Auto-Ducking

### 3.1 `bgmEngine.ts` — Phát Hiện Feature Test & Tách 2 Đường (`C-AT-05`, `BA-16`)
```ts
export function detectSoftwareVolumeSupport(): boolean {
  if (typeof Audio === 'undefined') return false;
  try {
    const probe = new Audio();
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}
```
- **Đường PC / Android (`canSoftwareVolume === true`):**
  - Tạo cố định tối đa **2 thẻ `<audio>`** (`deckA`, `deckB`), đặt **`crossOrigin = 'anonymous'` TRƯỚC khi gán `src`** (cùng origin `/vault/atmosphere/bgm/...`).
  - Nối `createMediaElementSource` (chỉ gọi **đúng 1 lần trọn đời** mỗi element!) → `deckGain` → `masterBgmGain` trên `sfxEngine.getSharedAudioContext()`.
  - Slider `0..100` ánh xạ gain `0..1.5` (mặc định `45%`); chuyển bài tự động crossfade **`1.2s`**, bấm `⏮⏭` crossfade **`600 ms`**; ducking hạ còn **`12%`** trong `250 ms`, hồi sau `400 ms`; Pomodoro fade-out **`3s`**.
- **Đường iOS / iPadOS (`canSoftwareVolume === false` — CẤM nối `MediaElementAudioSourceNode`!):**
  - Chạy **2 thẻ `<audio>` thuần** (1 thẻ nhạc BGM + 1 thẻ tiếng nền ambience, `0` kết nối WebAudio → tránh tuyệt đối WebKit Bug `291892` và giữ `MediaSession` màn hình khóa bền bỉ).
  - Cân bằng âm lượng đã nướng sẵn lúc encode (**`-24 LUFS`** BGM, **`-28 LUFS`** ambience, fade-in `1.5s` / fade-out `2.5s` sẵn) nên chuyển bài nối mượt không cần JS crossfade.
  - UI trên iOS **ẩn slider âm lượng nhạc** (không tạo dead-UI!), thay bằng công tắc **Bật/Tắt từng lớp + `⏮⏭` + dòng `"Dùng nút âm lượng máy"`**.
- **Quy tắc chung cả 2 đường:**
  - Playlist **6–8 bài × 1.5–3 phút** (`.m4a` AAC-LC 64 kbps), phát xáo trộn không lặp bài liền trước; **chỉ stream bài đang phát + prefetch bài kế khi còn 20s** (**CẤM `decodeAudioData` cho BGM** để tránh ngốn ~21 MB RAM/phút!).
  - Gọi `warmTrackToCache(url)` (`fetch(url)` **không kèm header `Range`**) cho bài đang phát để Workbox lưu bản `200 OK` vào `lexicon-atmosphere` dùng offline (`BA-12`).
  - Chỉ gọi `el.load()` khi người dùng bấm **Dừng hẳn** trên Safari (KHÔNG gọi khi tạm nghỉ / duck — `C-AT-17`).

### 3.2 `ambientSynth.ts` — Tổng Hợp 100% WebAudio 0 KB & Dùng Chung 1 `AudioContext` (`C-AT-17`)
- **Dùng chung `sfxEngine.getSharedAudioContext()`** (`Howler.ctx`). Khi bật BGM hoặc `ambientSynth`, đặt **`Howler.autoSuspend = false`** để Howler không tự suspend sau 30s im lặng.
- **Cấm `ScriptProcessorNode`:** Tạo sẵn **`AudioBuffer` dài 10–20 giây** khi kích hoạt lần đầu, có đoạn crossfade 0.5s ở 2 đầu để loop mượt tuyệt đối không "tạch":
  - **Nâu (Brown — mặc định):** Tích phân nhiễu trắng + lọc thông cao 20 Hz chặn DC offset.
  - **Hồng (Pink):** Bộ lọc Paul Kellet 7 bậc chuẩn.
  - **Trắng (White):** Lọc thông thấp 4 kHz dịu tai.
- **Nhịp rì rì · đang thử (`40 Hz` / `10 Hz` — MẶC ĐỊNH TẮT):**
  - `wearingHeadphones === true` → **Binaural** (`OscillatorNode` 200 Hz → `StereoPannerNode(-1)` + `OscillatorNode` 240/210 Hz → `StereoPannerNode(+1)`).
  - `wearingHeadphones === false` → **Isochronic mềm** (sóng mang 200 Hz điều biên bằng LFO sin `40/10 Hz` có biên độ nhẹ).
  - Mọi thay đổi tần số/gain bắt buộc dùng `setTargetAtTime` / `linearRampToValueAtTime` (`≥ 50 ms`) để không "tách".
- **Sóng Biển & Mưa Dự Phòng 0 KB:** Pink Noise đi qua `BiquadFilterNode('bandpass')` điều biến bằng **2 LFO không đồng bộ (`8.3s` + `13.7s`)** → không bao giờ nghe lặp đều máy móc (`BA-07`).
- **Phục hồi `'interrupted'` & WebKit Bug `291892`:** Dùng chung 1 hàm `ensureRunning(ctx)` xử lý cả `'suspended'` và `'interrupted'`. Khi `visibilitychange → visible`, đợi `500 ms`; nếu đang bật synth mà `ctx.state !== 'running'` (hoặc `currentTime` không tăng), thử `await ctx.suspend(); await ctx.resume();` → vẫn không chạy thì bắn sự kiện hiện chip 1 chạm **`"Chạm để nghe tiếp"`**.

### 3.3 `sfx.ts` — 5 Hồ Sơ SFX Tổng Hợp 0 KB, `foleyMasterGain` & `syncAudioSession()`
- Thêm `private foleyMasterGain: GainNode | null = null` nối vào `ctx.destination` giữ trần **`≤ -1 dBFS`** (`-22 LUFS`).
- **`syncAudioSession(hasLongFormPlayback: boolean)` (`C-AT-09`):**
  - Chỉ phát SFX → `navigator.audioSession.type = 'ambient'` (không cắt Spotify/Apple Music của Bang, tuân cần gạt im lặng iPhone).
  - Có BGM / `ambientSynth` / `trackPlayer` (`L1/L2`) phát → `'playback'`.
  - **CẤM dùng `'transient'`** (bug câm iOS 17–18).
  - **LƯU Ý TEST:** Cập nhật `src/core/audio/sfx.test.ts:83` (`TU-03`) kiểm `audioSession.type === 'ambient'` khi chỉ `sfxEngine.unlock()`, giữ `trackPlayer.test.ts:343` xanh `'playback'`.
- **Bảng thông số tổng hợp 5 hồ sơ SFX (`setAtmosphereProfile(id)`):**

| Cue | `standard` (luyện thường) | `phonk` | `lofi` | `brainwave` | `ocean` |
|---|---|---|---|---|---|
| `tap` | Giữ sprite gốc *(xanh `juice.spec.ts`)* | Sóng vuông `2.2 kHz`, `18 ms`, highpass `1.5 kHz` | Tam giác `660 Hz`, `60 ms`, lowpass `1.8 kHz` | Tắt | Sine `900 Hz`, `40 ms`, nhẹ |
| `correct` | Giữ sprite gốc | 2 nốt lên quãng 5 (`45 ms`/nốt, vuông mềm) | Marimba 2 nốt quãng 3 (`70 ms`/nốt) | Chuông sine `880 Hz` (`120 ms`) | Giọt nước sine `1200→600 Hz` (`90 ms`) |
| `wrong` | Giữ sprite gốc | Trầm `110 Hz`, `80 ms` | Gõ gỗ trầm `220 Hz`, `80 ms` | Sine `330 Hz`, `100 ms` | Sine `300 Hz`, `100 ms` |
| `streak` (`≥ 3`) | Giữ sprite gốc | Thêm sub-bass `55 Hz`, `90 ms`, `-20 LUFS` | Ngũ cung có sẵn | Không thêm | Ngũ cung có sẵn |
| `flip` / `page` | Giữ sprite gốc | Tiếng tách ngắn | `pageTurn` có sẵn | Tắt | `pageTurn` nhỏ hơn `-3 dB` |
| `countdownEnd` | Giữ (`X1` chỉ giữ âm này) | Giữ | Giữ | Giữ | Giữ |

### 3.4 `duckingCoordinator.ts` — Thứ Bậc Ưu Tiên & Luật Nhịp Đọc/Viết
- **Thứ bậc:** `exam` (tắt 100%) > `speaking_mic` (hạ 0% `≤ 80 ms` + `pause()` `<audio>` **trước `getUserMedia`**) > `listening` (PC hạ `≤ 12%`, iOS `pause()`) > `vocab_tts` (PC hạ `≤ 12%` hồi `400 ms`; iOS giữ nguyên nền `-24 LUFS` không ngắt mỗi thẻ 0.8s).
- **Bắt buộc `release()` mọi nhánh thoát** (`try/finally`, `catch`, `stop`, `cancel`, `dispose`, `useEffect` unmount cleanup) ở `recorder.ts`, `trackPlayer.ts`, `V1DailyRun.tsx`, `N4InputGarden.tsx`.
- **Luật nhịp Đọc/Viết (`R1/R2/R3/W1/W2/N4`):**
  - PC: tự hạ trần BGM `≤ 20%` (Bang vẫn kéo lên được trong phiên).
  - iOS: tạm dừng lớp nhạc BGM, giữ lớp tiếng nền (mưa/sóng/tiếng ồn) nếu đang bật.
  - Nếu đang chọn `phonk`: hiện 1 dòng gợi ý nhẹ không chặn 4s (`CLS = 0`): *"Bài đọc dài nè, nhạc nhỏ lại xíu"* (kèm link 1 chạm đổi Lofi).
- **Công tắc `"Qua tab khác vẫn phát"`:** Mặc định **`false`** (`C-AT-07`); khi `document.visibilityState === 'hidden'` mà `playInBackground === false` → tự `pause()` sạch cả BGM & synth.

---

## 4. Performance Governor v2, Ambient Canvas & UI `AtmospherePill` / `AtmosphereDrawer`

### 4.1 Performance Governor v2 (`src/design/fx/fxTier.ts`)
- Bổ sung 4 trường vào `FxTierCapabilities`:
  - `allowAtmosphereWallpaper: boolean` (`false` ở `exam`, `true` ở `low..full`)
  - `allowAmbientCanvas: boolean` (`true` ở `medium`/`full`, `false` ở `exam`/`reduced`/`low`)
  - `ambientFpsCap: number` (`0` ở `exam`/`reduced`/`low`, `24` ở `medium`, `30` ở `full`)
  - `ambientDprCap: number` (`1.0` ở mọi tier!)
- Thêm `pauseForInteraction(ms = 120)` để `pointerdown`/`keydown` nhường 100% main thread cho Frame 1 `< 16 ms` (`BA-14`).
- **5 điều kiện tự đóng băng `AmbientCanvas` (`0%` CPU/GPU):** (1) đang cuộn (`scroll`, mở lại sau `180 ms`), (2) focus trong `input`/`textarea`/`[contenteditable]`, (3) đang đọc đoạn văn dài (`ReadingPassage` / `N4` active reading), (4) `document.hidden === true`, (5) `FPS < 55` hoặc người dùng bật `"Siêu mượt"` hoặc `prefers-reduced-motion`.
- **Cổng `e2e/motion.spec.ts`:** Khi `prefers-reduced-motion: reduce`, tắt 100% Ambient Canvas, `.atmosphere-breathe-ring` và mọi `transform`/animation lặp vô hạn!

### 4.2 Tối Ưu Toàn Cục & Workbox Caching (`vite.config.ts`)
- **`.cv-auto`** (`content-visibility: auto; contain-intrinsic-size: auto 160px`): **CHỈ** gắn cho danh sách bài dài trong `N4InputGarden.tsx` và các khối lịch sử/huy hiệu dưới nếp gấp trong `StatsScreen.tsx`. **CẤM** gắn vào `HubScreen.tsx` (18 thẻ, có E2E kiểm hiển thị cuối trang) hay `ReadingPassage`.
- **Workbox `runtimeCaching` trong `vite.config.ts` (`BA-11`, `BA-17`):**
  - Thêm `AtmosphereDrawer`, `AmbientCanvas`, `bgmEngine`, `ambientSynth` vào `LAZY_CHUNK_GLOBS` & regex `lexicon-chunks` (dòng 147).
  - Đặt rule **`lexicon-atmosphere`** **TRƯỚC** `lexicon-vault-shards` và `lexicon-audio`:
    ```ts
    urlPattern: ({ url }) =>
      url.pathname.includes('/vault/atmosphere/') && /\.(webp|m4a|mp3|json)$/.test(url.pathname),
    handler: 'CacheFirst',
    options: {
      cacheName: 'lexicon-atmosphere',
      expiration: { maxEntries: 40, maxAgeSeconds: 90 * 24 * 60 * 60, purgeOnQuotaError: true },
      cacheableResponse: { statuses: [200] },
      rangeRequests: true,
      plugins: [/* cacheWillUpdate chặn status !== 200, redirected, opaqueredirect, text/html */],
    }
    ```
  - Cập nhật nút dọn bộ nhớ trong banner quota `App.tsx:325` và `SettingsScreen.tsx` gọi `clearAtmosphereCache()` (`src/design/atmosphere/cache.ts`) xóa cả `'lexicon-atmosphere'` lẫn `'lexicon-audio'` (không đụng Dexie). Rút gọn câu banner bộ nhớ ở `App.tsx:314-318` `≤ 70` ký tự giọng `tuoi-teen`.

### 4.3 `AtmospherePill` (`44×44`) & `AtmosphereDrawer` + 22 Chuỗi `tuoi-teen`
- **`AtmospherePill`:**
  - Mobile (`< 1024px`): nút tròn/vuông **`44×44 px` `shrink-0`** ở ngoài cùng bên phải `<header>` (`App.tsx:285-298`), cụm Streak/XP dịch trái `8 px`, giữ `0 px` tràn ngang ở `360×800` & `375×667`.
  - Desktop (`≥ 1024px`): 1 hàng `44 px` ngay trên thẻ chuỗi ngày/điểm ở Sidebar (`[icon] Lofi đêm mưa … [⏸]`).
  - **5 trạng thái hình (icon nét 1.5px lưới 20px):** (1) Bản 0 = hình vuông rỗng · (2) Có không gian chưa phát = icon riêng (Phonk: 2 vạch chéo; Lofi: cửa sổ 4 ô; Tiếng ồn êm: 3 sóng ngang; Biển đêm: nửa trăng + sóng) · (3) Đang phát = 3 vạch đứng `--color-info` `scaleY` lệch pha (reduced-motion: đứng yên) · (4) Autoplay bị chặn / kẹt 291892 = `▶` + chấm `--color-partial` (chạm = phát tiếp ngay) · (5) Đang nhường bài nghe = 3 vạch thấp `4 px` `opacity: 0.5`.
- **`AtmosphereDrawer`:**
  - Mobile: Bottom Sheet `max-h-[78dvh]` (`safe-area-inset-bottom`, tay nắm `36×4`).
  - Desktop: **Tấm trượt bên phải rộng `360 px` KHÔNG có lớp phủ tối toàn màn** (dùng viền trái 1px + `--shadow-lg`) để đổi không gian là thấy nền đổi ngay! `Esc` hoặc bấm ngoài để đóng; **đổi không gian KHÔNG tự đóng drawer**.
  - **Thứ tự 6 khối cố định:** (1) 5 ô không gian `role="radio"` (mỗi ô gắn `data-atmosphere={id}` tự ăn màu, `←→` đổi ngay) → (2) Điều khiển bài `⏮ ▶/⏸ ⏭` (ở Tiếng ồn êm thay bằng 3 chip `Nâu · Hồng · Trắng` + công tắc `Nhịp rì rì · đang thử`) → (3) Thanh trượt `Nhạc` / `Tiếng nền` (iOS thay bằng công tắc bật/tắt lớp + `"Dùng nút âm lượng máy"`) & `Đang đeo tai nghe` (khi bật nhịp rì rì) & `Qua tab khác vẫn phát` → (4) `Hẹn tắt nhạc` (`Không hẹn · 25 phút · 50 phút`) → (5) `Ảnh nền` (`1 · 2 · 3 · Không ảnh`) → (6) `Siêu mượt`.

#### Bảng Nguyên Văn 22 Chuỗi `tuoi-teen` Cho Atmosphere Studio
| # | Vị trí | Chuỗi chuẩn bắt buộc | # | Vị trí | Chuỗi chuẩn bắt buộc |
|---|---|---|---|---|---|
| 1 | Tiêu đề drawer / aria nút 44px | `Không gian học` | 12 | Công tắc tai nghe | `Đang đeo tai nghe` |
| 2 | Tên Bản 0 | `Phòng thi` | 13 | Hẹn giờ | `Hẹn tắt nhạc` · `Không hẹn` · `25 phút` · `50 phút` |
| 3 | Mô tả Bản 0 | `Trắng trơn như thi thật` | 14 | Công tắc hiệu năng | `Siêu mượt` *(phụ: `Tắt hiệu ứng động cho nhẹ máy`)* |
| 4 | Tên Phonk | `Phonk` | 15 | Máy tự hạ bậc `< 55 FPS` | `Máy hơi nóng, mình tắt bớt hiệu ứng nha` |
| 5 | Mô tả Phonk | `Ôn nhanh, bấm lẹ` | 16 | R2 lỗi / chưa tải được nhạc | `Nhạc chưa tải được, nghe mưa đỡ nha` |
| 6 | Tên Lofi | `Lofi đêm mưa` | 17 | Autoplay bị chặn / kẹt 291892 | `Chạm để nghe tiếp` |
| 7 | Tên không gian 3 | `Tiếng ồn êm` | 18 | Nút dọn bộ nhớ đệm | `Dọn ảnh với nhạc đã tải` |
| 8 | Mục beat (tắt mặc định) | `Nhịp rì rì · đang thử` | 19 | Công tắc giữ nhạc ẩn tab | `Qua tab khác vẫn phát` |
| 9 | 3 chip tiếng ồn | `Nâu` · `Hồng` · `Trắng` | 20 | Vào `X1` nhạc tạm nghỉ | `Vô phòng thi rồi, nhạc nghỉ xíu` |
| 10 | Tên Biển | `Biển đêm` | 21 | Phonk gặp bài đọc/viết dài | `Bài đọc dài nè, nhạc nhỏ lại xíu` |
| 11 | 2 lớp âm thanh | `Nhạc` · `Tiếng nền` | 22 | Ô tắt ảnh nền | `Không ảnh` |

---

## 5. Quy Chuẩn Săn & Chuẩn Hóa Asset (`r-a1-asset-hunt` — Ngoài Git Tại `D:\English-assets\atmosphere\`)

- **Nguồn sạch giấy phép (`C-AT-14`):** **CHỈ** dùng **Pixabay Music**, **Freesound CC0**, ảnh tự sinh bằng AI (`image-generator` / Flux / Midjourney theo 1 bảng phong cách chung) hoặc tận dụng `D:\English-assets\ambience_cozy\{rain_library_loop,warm_cafe_noise_loop}.mp3` đã có. **CẤM TUYỆT ĐỐI:** file âm thanh Moodist (`#113`), StreamBeats, YouTube Audio Library, Wallhaven.
- **Quy chuẩn Wallpaper (4 không gian × 2–3 biến thể × 2 cỡ):**
  - Bảng phong cách chung (`C-AT-06`): cùng kiểu tranh minh họa/digital painting đêm dịu, độ sáng trung bình **`L* ≤ 35`**, vùng sáng (đèn, trăng, ánh neon) nằm ở **1/3 trên**, 2/3 dưới tối mịn tiệm cận `--color-bg`, không chữ, không mặt người, không nét mảnh chói.
  - Bắt buộc ghép **`D:\English-assets\atmosphere\contact-sheet-4x3.webp`** cho **Bang duyệt mắt** trước khi chốt nén.
  - Bản PC: `1920×1080` WebP **`≤ 120 KB`** (`bg/<id>-<n>-pc.webp`). Bản Mobile: `900×1600` WebP **`≤ 65 KB`** (`bg/<id>-<n>-mob.webp`).
- **Quy chuẩn Âm thanh (`.m4a` AAC-LC 64 kbps stereo, 44.1/48 kHz):**
  - **Playlist BGM (`phonk-1..8.m4a`, `lofi-1..8.m4a`):** 6–8 bài/không gian × **1.5–3 phút** (`≤ 1.6 MB`/bài), **100% Instrumental (0 lời, 0 vocal chop!)**, cắt khoảng lặng đầu/cuối, nướng sẵn `fade-in 1.5s` / `fade-out 2.5s`, chuẩn hóa **`-24 LUFS` (`TP ≤ -1.5 dBTP`)**:
    ```bash
    ffmpeg -i in.mp3 -af "silenceremove=start_periods=1:start_threshold=-50dB,afade=t=in:st=0:d=1.5,areverse,afade=t=in:st=0:d=2.5,areverse,loudnorm=I=-24:TP=-1.5:LRA=11" -c:a aac -b:a 64k -movflags +faststart out.m4a
    ```
  - **Ambience (`rain_library.m4a`, `warm_cafe.m4a`, `ocean-waves.m4a` [97s], `ocean-wind.m4a` [113s]):** dài `90–120s` (2 lớp Biển lệch chu kỳ nguyên tố!), crossfade đầu–cuối sẵn (`acrossfade=d=3`), chuẩn hóa **`-28 LUFS` (`TP ≤ -1.5 dBTP`)**.
- **Manifest & Credits:** Xuất `D:\English-assets\atmosphere\manifest.json` (liệt kê `bg`, `bgm`, `ambience`, `durationSec`, `lufs`, `sizeBytes`) và `D:\English-assets\atmosphere\CREDITS.md` (đủ nguồn, tác giả, giấy phép từng file). Kiểm cầu chì ổ **`D: ≥ 8.0 GB`** trống.
