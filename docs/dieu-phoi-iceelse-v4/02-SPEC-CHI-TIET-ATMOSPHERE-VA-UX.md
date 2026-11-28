# 02 · ĐẶC TẢ CHI TIẾT CẤP THỰC THI (v2.1 — PURE THEME PACKS, KHÔNG WALLPAPER) — Atmosphere Studio & Nâng Cấp UI/UX/Optimize (`GA0 + A1 → A4`)

> **Nguồn sự thật kỹ thuật đầy đủ (bản v2.1 sau khi Bang chốt: bỏ hoàn toàn wallpaper ảnh nền, tập trung làm 5 Theme trọn bộ siêu nhẹ & mượt)** cho toàn bộ Đợt 2 (`GA0`, `A1`, `A2`, `A3`, `A4`) trên **`D:\English`** + kho tài nguyên ngoài Git **`D:\English-assets\atmosphere\`**.
> **5 lớp Theme Pack đồng bộ (0 wallpaper · 0 scrim rối · ~48 KB hình/VFX/SFX mỗi theme · 0 byte Precache):**
> 1. **Bảng màu 22 token WCAG AA (`0/0` lỗi kể cả chip `16% color-mix`) + Nền CSS Ambient Mesh 0 KB** (**3 Sáng/Ấm**: `Phòng thi`, `Biển nắng #EBF7FC`, `Lofi quán quen #F5ECE0` + **2 Tối Dịu/Neon**: `Cực quang êm #102027`, `Phonk Tokyo #120B24`).
> 2. **16 Icon 3D (`icons/**/*.webp`, `42.5 KB` tổng):** 4 huy hiệu 3D chủ đề + 12 icon 3D MIT Fluent UI cho `Streak · XP · Focus` (fallback SVG phẳng).
> 3. **Theme UI Chrome CSS thuần (`0 KB` JS, `0` `backdrop-filter`):** bo góc, bóng đổ, viền điểm nhấn, thanh tiến độ & micro-motion riêng cho từng thế giới.
> 4. **8 VFX Particle Sprites (`.webp` RGBA, `44.3 KB` tổng):** vẽ trên `AmbientCanvas` Governor v2 (`DPR 1.0`, `24–30 fps`, `≤ 20` hạt, 5 điều kiện tự đóng băng `0%` CPU).
> 5. **Real Theme SFX Sprites (`.m4a`, `122 KB` tổng, `-22 LUFS`, 2 lớp `Howl` + fallback WebAudio 0 KB) + 19 BGM (`-24 LUFS`) & 4 Ambience (`-28 LUFS`) + WebAudio Synth 0 KB** (tách 2 đường PC `GainNode` vs iOS `<audio>` thuần).

---

## 0. Phản Biện & Lựa Chọn Kiến Trúc (`/brainstorm` §3 & §4 — Bắt Buộc)

### 0.1 Bảng Phản Biện Ý Gốc (§3)
| Điểm trong ý gốc / Bản v1 | Vấn đề (bẫy UX / kỹ thuật / thẩm mỹ / hiệu năng) | Bằng chứng (file / số đo) | Hậu quả nếu làm nguyên văn | Đề xuất (chốt v2) |
|---|---|---|---|---|
| Bản v1 ép cả 4 không gian đều tối (`L* ≤ 35`) + ảnh procedural `11 KB` | Toàn bộ app bị **đen thui**, thiếu hẳn theme sáng/ấm dễ nhìn ban ngày; ảnh `11 KB` không có chiều sâu nghệ thuật | `contact-sheet-4x3.webp` v1 (`11–13 KB`/ảnh); 4 nền `#0B0914`, `#15110E`, `#0C0F12`, `#07131C` | Người dùng chê "toàn nền đen, chưa đủ đẹp", mở ban ngày mỏi mắt cận/loạn thị | Chuyển sang **3 Sáng/Ấm** (`Phòng thi` + `Biển nắng #EBF7FC` + `Lofi quán quen #F5ECE0`) + **2 Tối Dịu/Neon** (`Cực quang êm #102027` + `Phonk Tokyo #120B24`) kèm 12 tranh minh họa độ phân giải cao. |
| Scrim v1 phủ `72% → 100%` che kín nền | Dù thay tranh đẹp, scrim quá đặc vẫn nuốt mất 80% tranh nền; ngược lại nếu hạ scrim quá mỏng trên vùng có chữ trần ngoài `<Card>` thì chữ sẽ trượt WCAG `4.5:1` | `02-SPEC` v1 §2.2; `HubScreen.tsx:679-685`, `VocabGymScreen.tsx:211,266`, `SettingsScreen.tsx:1963` | Hoặc nền vẫn đen mù, hoặc tiêu đề ngoài `<Card>` trượt tương phản `1.83–2.70:1` | Áp dụng **Sân Khấu 2 Vùng**: giữ scrim thoáng **`20% → 36%`** ở 2 lề rộng & đầu trang để tranh rực rỡ; **mọi thẻ đọc (`Card`/`Sheet`) đặc 100%**, mọi tiêu đề/nhãn ngoài `<Card>` bọc nền dải `color-mix(in srgb, var(--color-surface) 92%, transparent)` (hoặc `--color-surface` đặc), còn cột giữa bài luyện Desktop (`App.tsx:146`) giữ scrim `≥ 86%` `--color-bg` (Mobile `/play/*` tắt ảnh nền)! |
| Lấy thoải mái ảnh + icon + VFX + SFX + BGM nếu không khóa ngân sách | Rất dễ rơi bẫy: (a) chép media vào `public/` làm vỡ `Precache 1500 KiB`, (b) dùng `<video>`/`GIF`/`backdrop-filter` làm giật `< 25 FPS` trên Safari iPhone, (c) SFX sprite tải lặp tốn RAM | `size-budget`: Precache hiện `1354.61/1500 KiB` (chỉ dư `145 KiB`); WebKit `backdrop-filter` + canvas lag | Gãy cổng G7/PWA, lag gõ bài Writing, nóng máy & tụt pin iPhone | Đẩy **100% 6 lớp media lên Private R2 `/vault/atmosphere/*`** (`0 byte` Git / `0 byte` Precache), nạp lười chỉ đúng 1 chủ đề đang bật (~`280 KB` tổng hình+icon+VFX+SFX), dùng **VFX `.webp` sprite trên Governor v2 Canvas** + **SFX `.m4a` sprite ~30 KB** (2 lớp `Howl` `html5: false`, fallback WebAudio 0 KB), cấm video/GIF/`backdrop-filter` cuộn. |
| Dùng theme sáng (`Biển nắng`, `Lofi quán quen`) với `contrast.mjs` & chip `color-mix` 14–16% | Trong `Pill.tsx:38-53`, `HubScreen.tsx:538-541`, `StatsScreen.tsx:774-779`, chip pha `14–16%` accent vào `surface`/`surface-2`; nếu accent sáng quá `L > 0.11` thì chip sẽ trượt `4.5:1` (`3.85–4.49:1`) | `scripts/qa/contrast.mjs`, `Pill.tsx:38-53`, `HubScreen.tsx:538-541` | `axe-core` và `contrast.mjs` báo lỗi tương phản trên theme sáng | Khóa accent sáng đậm sâu (`ocean` `#065F46`/`#854D0E`, `lofi` `#1B5E34`) — đã đo toán học đạt **`0/0` lỗi** trên cả `bg`, `surface`, `surface-2`, `on-accent` lẫn **mô phỏng nền pha `16% color-mix`**! |

### 0.2 So Sánh Đa Hướng & Chốt Kiến Trúc (§4)
Trục điểm `1–5` (`5` = tốt nhất): **G** giá trị thẩm mỹ & học tập `×3` · **U** UI/UX & mobile 375/390px `×2` · **K** kiến trúc gọn & sạch `×2` · **H** hiệu năng/offline/pin `×1` · **R** ít rủi ro lỗi/vỡ cổng `×2`.

| Hướng | Mô tả 1 câu | G (×3) | U (×2) | K (×2) | H (×1) | R (×2) | Tổng có trọng số |
|---|---|---:|---:|---:|---:|---:|---:|
| **H1 · V1 cũ (4 nền tối + CSS/WebAudio thuần)** | Chỉ đổi biến màu tối, ảnh gradient 11 KB, vẽ hạt bằng hình khối, 0 icon 3D, SFX tổng hợp thuần. | 2 | 3 | 5 | 5 | 5 | **37 / 50** |
| **H2 · Full Theme Packs v2 trên R2 (CHỐT)** | 2 Sáng/Ấm + 2 Tối Dịu/Neon + Bản 0; 6 lớp đồng bộ trên R2 (12 tranh minh họa sắc nét + 16 icon 3D MIT/AI + Theme UI Chrome CSS + 8 sprite VFX `.webp` Governor v2 + 4 SFX sprite `.m4a` fallback WebAudio + 19 BGM/4 Ambience); 0 byte Precache, 0 video, 0 blur cuộn. | 5 | 5 | 5 | 5 | 4 | **48 / 50** |
| **H3 · Nặng tối đa (Video nền MP4 + Glassmorphism Blur + Lottie/tsParticles)** | Chạy video loop 1080p, thẻ kính mờ `backdrop-filter: blur(20px)`, thư viện Lottie/tsParticles. | 4 | 3 | 2 | 1 | 2 | **27 / 50** |

- **Chốt (cập nhật v2.1 theo Bang):** **Pure 5-Layer Theme Packs (BỎ HOÀN TOÀN WALLPAPER)** — giữ trọn 3 Sáng/Ấm + 2 Tối Dịu/Neon, 16 icon 3D, Theme UI Chrome CSS thuần, 8 VFX sprite `.webp`, 4 Real SFX sprite `.m4a` và 19 BGM/4 Ambience. Bỏ wallpaper giúp giảm ~`3.6 MB` ảnh, loại bỏ 100% rủi ro scrim/đọc chữ ngoài `<Card>`, `CLS = 0.00` tuyệt đối, và mỗi chủ đề chỉ tải thêm **`~48 KB`** (icon + VFX + SFX) ngoài nhạc BGM!
- **Điều làm tôi đổi ý:** Nếu kiểm tra thực tế trên iPhone cho thấy ảnh WebP `200 KB` giải mã gây tụt frame lúc chuyển cảnh dù đã `await img.decode()`, ta hạ riêng bản Mobile từ `900×1600` (`≤ 120 KB`) xuống `720×1280` (`≤ 75 KB`) mà không cần đổi kiến trúc 6 lớp.

---

## 1. Kiến Trúc 2 Trục (`data-theme` × `data-atmosphere`) & Bản 0 Mặc Định

### 1.1 Bản 0 Chuẩn Phòng Thi (`atmosphere: "standard"` + `theme: "light"`)
- **Mặc định người dùng mở app lần đầu:** `<html lang="vi" data-theme="light" data-atmosphere="standard">`.
- **Diện mạo Bản 0 hằng ngày (`standard` + `light`):**
  - Giấy trắng phẳng sạch kiểu web thi máy tính: thừa kế toàn bộ màu `light` + ghi đè 3 token hình khối: `--radius-lg: 4px; --radius-md: 4px; --shadow-card: none;` (viền `#E2E6EF`, `0` wallpaper, `0` BGM, `0` Ambient VFX, `0%` GPU nhàn rỗi).
  - **GIỮ NGUYÊN màu nhận diện 4 kỹ năng** ở Today/Hub/Stats/Vocab.
  - **GIỮ NGUYÊN linh vật Lexi ở màn khung và phản hồi học E0–E3 + SFX `tap`** khi luyện hàng ngày (**KHÔNG** ẩn Lexi / tắt `tap` ở Bản 0 để bảo toàn `DECISIONS.md:42` và `e2e/juice.spec.ts:291-312`!).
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
          ocean: '#EBF7FC',
          lofi: '#F5ECE0',
          brainwave: '#102027',
          phonk: '#120B24',
          standard: validT === 'dark' ? '#0B0F1A' : validT === 'exam' ? '#FFFFFF' : '#F7F8FB',
        };
        const metas = document.querySelectorAll('meta[name="theme-color"]');
        metas.forEach((m) => m.setAttribute('content', bgMap[validA] || '#F7F8FB'));
      } catch (_) {}
    })();
    ```
    *(Lưu ý `index.html:14-15`: gộp 2 thẻ `<meta name="theme-color" media=...>` thành 1 thẻ duy nhất `<meta name="theme-color" content="#F7F8FB" />` để Safari iOS Light Mode không bị kẹt màu thẻ thứ 2!)*

### 1.2 Hợp Đồng Kiểu Dữ Liệu (`src/design/atmosphere/types.ts` — Khóa tại `GA0`, **0 `#hex`/`rgba`**)
```ts
export type AtmosphereId = 'standard' | 'phonk' | 'lofi' | 'brainwave' | 'ocean';
export type NoiseColor = 'brown' | 'pink' | 'white';
export type BeatMode = 'off' | 'gamma40' | 'alpha10';
export type SleepTimerMinutes = 0 | 25 | 50;
export type AtmosphereTone = 'light' | 'dark';

export interface AtmospherePrefs {
  atmosphere: AtmosphereId;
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
  /** Công tắc "Siêu mượt" (tắt Ambient Canvas & hạt, giữ màu/nhạc/icon) */
  ultraSmooth: boolean;
  sleepTimerMin: SleepTimerMinutes;
}

export interface AtmospherePresetMeta {
  id: AtmosphereId;
  name: string;
  tagline: string;
  tone: AtmosphereTone;
  hasBgmPlaylist: boolean;
  hasAmbience: boolean;
  hasSynthNoise: boolean;
  /** Đường dẫn tương đối dưới /vault/atmosphere/ cho 3D Emblem & 3 UI Accent Icons */
  emblemPath: string | null;
  uiIcons: { streak: string; xp: string; focus: string } | null;
  vfxSprites: [string, string] | null;
  sfxSpritePath: string | null;
}
```

---

## 2. Bảng 22 Token Màu WCAG AA (2 Sáng/Ấm + 2 Tối Dịu/Neon) & 6 Lớp Theme Pack

### 2.1 Bảng Token Chính Xác Cho `src/design/tokens.css` (Đã kiểm toán `0/0` lỗi WCAG AA!)
Đặt 4 khối `:root[data-atmosphere="ocean"|"lofi"|"brainwave"|"phonk"]` **SAU** `[data-theme="exam"], [data-mode="exam"]` (specificity `(0,2,0)` thắng `[data-mode="exam"]`). Mọi màu chính giữ **`#hex` tĩnh** để `contrast.mjs` đo chính xác 100%:

| Token | `ocean` (**Biển nắng — Sáng**) | `lofi` (**Lofi quán quen — Sáng ấm**) | `brainwave` (**Cực quang êm — Tối dịu**) | `phonk` (**Phonk Tokyo — Đêm neon**) |
|---|---|---|---|---|
| `--color-bg` | `#EBF7FC` | `#F5ECE0` | `#102027` | `#120B24` |
| `--color-surface` | `#FFFFFF` | `#FFFDF9` | `#172B34` | `#1B1235` |
| `--color-surface-2` | `#DCEFF8` | `#EBDEC9` | `#203843` | `#261A47` |
| `--color-border` | `#537E99` | `#7B6754` | `#6B8F9E` | `#7D6EA8` |
| `--color-border-strong` | `#36627D` | `#5D4B3B` | `#89ADBC` | `#9C8CC9` |
| `--color-border-subtle` | `#CBE4F2` | `#DFCDBA` | `#284450` | `#33245C` |
| `--color-text` | `#0B253A` | `#2B1D12` | `#ECF6F8` | `#F5F0FF` |
| `--color-text-reading` | `#112D42` *(14.21:1)* | `#352518` *(14.46:1)* | `#DFEEF1` *(12.32:1)* | `#E7E0F7` *(13.85:1)* |
| `--color-text-dim` | `#2E4F68` | `#56402F` | `#B2CBD3` | `#BEB2DB` |
| `--color-text-faint` | `#43647D` | `#68513F` | `#99B6C0` | `#A597C8` |
| `--color-vocab` | `#5B21B6` | `#5B21B6` | `#C4B5FD` | `#D896FF` |
| `--color-listening` | `#075985` | `#0C535C` | `#5CE1E6` | `#38BDF8` |
| `--color-reading` | `#065F46` | `#16532D` | `#6EE7B7` | `#4ADE80` |
| `--color-writing` | `#854000` | `#7D3604` | `#F6D58A` | `#FBBF24` |
| `--color-speaking` | `#9D174D` | `#941B3F` | `#F5A9BC` | `#FF82D1` |
| `--color-info` | `#075985` | `#7D3604` | `#5EEAD4` | `#67E8F9` |
| `--color-correct` | `#065F46` | `#16532D` | `#6EE7B7` | `#4ADE80` |
| `--color-wrong` | `#991B1B` | `#961B22` | `#FCA5A5` | `#FF758F` |
| `--color-partial` | `#784208` | `#734200` | `#FDE047` | `#FACC15` |
| `--color-on-accent` | `#FFFFFF` | `#FFFDF9` | `#0C181D` | `#120B24` |
| `--color-boss-dim` | `#082032` | `#24170E` | `#081217` | `#080412` |
| `--color-backdrop` | `rgba(8, 32, 50, 0.45)` | `rgba(43, 29, 18, 0.48)` | `rgba(8, 18, 23, 0.68)` | `rgba(8, 4, 18, 0.72)` |

*(Lưu ý: Trong `.reading-prose`, chữ dùng `var(--color-text-reading, var(--color-text))` trừ khi người học chọn 1 trong 4 chế độ giấy `.reading-prose[data-paper="cream"|"white"|"sepia"|"night"]` thì giấy đọc vẫn thắng màu không gian!)*

### 2.2 Nền CSS Ambient Mesh 0 KB (Không Wallpaper), Icon 3D & Theme UI Chrome
1. **Lớp 1 — Nền CSS Ambient Mesh 0 KB (`AtmosphereBackdrop.tsx`, KHÔNG tải ảnh nền!):**
   - Nền gốc đặt trên `html { background-color: var(--color-bg); }`, `#root { isolation: isolate; }`. Khi rời Bản 0: `body { background-color: transparent; }`, bỏ `backgroundColor: 'var(--color-bg)'` đặc ở 2 wrapper ngoài **`App.tsx:146,178`** và **`PlayScreen.tsx:206`** (trừ `/exam`, `X1ExamRoom`, `/legacy`) để lớp `<AtmosphereBackdrop>` (`position: fixed; inset: 0; z-index: -2; pointer-events: none`) hiển thị dải ánh sáng CSS `radial-gradient` tinh tế, siêu mượt (`< 1 ms`, `0 byte` mạng, `CLS = 0.00`, 100% tương phản WCAG AA trên mọi màn kể cả tiêu đề ngoài `<Card>`!).
   - **Chất nền ánh sáng riêng cho 4 theme (dùng `color-mix` trên biến CSS của chính theme, độ mờ cực dịu `10–18%` để không bao giờ ảnh hưởng chữ):**
     - `ocean`: ánh nắng xanh ngọc góc trên phải + dải bọt biển nhạt cạnh dưới.
     - `lofi`: quầng đèn bàn mật ong ấm góc trên trái + vệt giấy kem dịu.
     - `brainwave`: vầng cực quang xanh ngọc mềm trải ngang 1/3 trên.
     - `phonk`: 2 quầng neon tím-cyan đối xứng ở 2 góc trên/dưới.
2. **Lớp 2 — Bộ Huy Hiệu & Icon 3D Theo Chủ Đề (`icons/*.webp`, 16 file — tổng `42.5 KB`!):**
   - Mỗi không gian (ngoài Bản 0) có:
     - **1 Huy hiệu 3D (`icons/emblem-<id>.webp`, `128×128`, `≤ 18 KB`, thực tế `3.6–5.0 KB`):** Hiện trong thẻ chọn Không gian của `AtmosphereDrawer` (`36×36`) và badge trong `AtmospherePill` Desktop (`20×20`), `loading="lazy"`, `decoding="async"`, `alt=""`, `width/height` cố định `CLS = 0`, `onError` rơi về icon SVG nét `1.5px`.
     - **3 Icon 3D UI Accent (`icons/<id>/{streak,xp,focus}.webp`, `64×64`, `≤ 8 KB`, thực tế `1.4–2.8 KB`):** Component `<ThemeAccentIcon>` khóa kích thước theo từng slot (`14–16 px` `shrink-0` trên Header Mobile `360px` & Sidebar `App.tsx:254,267,319,323`; `32 px` ở thẻ `TodayDashboard.tsx:774,807`), `alt=""`, `onError` tự chuyển sang Lucide/SVG phẳng gốc → `CLS = 0.00`, 0 vỡ layout `360px`! *(Bản 0 `standard` giữ nguyên 100% icon phẳng gốc — không ảnh hưởng `e2e/juice` hay `a11y`!)*
3. **Lớp 3 — Theme UI Chrome & Elements (100% CSS thuần trong `tokens.css`, `0 KB` JS, `0` `backdrop-filter`):**
   - *(Lưu ý kỹ thuật cho `contrast.mjs`: các khối `:root[data-atmosphere="<id>"]` CHỈ chứa CSS variables `--color-*` / `--radius-*` / `--dur-*` / `--shadow-*` phẳng; các rule selector con Theme Chrome đặt thành khối CSS riêng bên dưới để regex của `contrast.mjs` đọc sạch 100%.)*
   - **Mọi thẻ đọc (`Card`, `Sheet`, bài đọc, ô gõ, Drawer) giữ `--color-surface` ĐẶC 100%**, nhưng mang hình khối & chi tiết riêng biệt cho từng thế giới:
     - **`standard` (Phòng thi):** `--radius-lg: 4px; --radius-md: 4px; --shadow-card: none;` — phẳng tuyệt đối kiểu phòng thi.
     - **`ocean` (Biển nắng):** `--radius-lg: 18px; --radius-md: 12px;` · bóng đổ xanh biển trong nhẹ `0 6px 20px -6px rgba(3, 105, 161, 0.14)` · viền trên thẻ nổi bật màu sóng biển `var(--color-info)` mảnh `2px` trên hero card & thanh tiến độ bo tròn bóng nước.
     - **`lofi` (Lofi quán quen):** `--radius-lg: 14px; --radius-md: 10px;` · bóng giấy ấm `0 4px 16px -4px rgba(93, 75, 59, 0.12)` · đường chỉ kép viền giấy sổ tay (`--color-border-subtle`) + điểm nhấn màu gỗ hổ phách `var(--color-info)`.
     - **`brainwave` (Cực quang êm):** `--radius-lg: 16px; --radius-md: 12px;` · viền lụa xanh ngọc mềm + ánh sáng cực quang rất nhẹ ở cạnh trên hero card (`box-shadow: inset 0 1px 0 color-mix(in srgb, var(--color-info) 38%, transparent)`) · thanh cuộn tối dịu.
     - **`phonk` (Phonk Tokyo):** `--radius-lg: 8px; --radius-md: 6px;` (góc sắc tốc độ) · viền neon tím-cyan sắc nét `box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-vocab) 35%, transparent), 0 8px 24px -8px rgba(103, 232, 249, 0.18)` · nút primary có hiệu ứng nhấn gọn `120 ms`.

### 2.3 Lớp 4 — VFX Sprite Canvas (`vfx/*.webp`) & Tách Lớp Chuyển Động
- **Phản hồi học BẤT BIẾN ở cả 5 không gian:** đúng `220 ms`, sai rung `±6px × 3 / 300 ms`, lật thẻ `180 ms`, lún nút `60 ms`.
- **Đồng bộ `docs/10-MOTION-AND-SOUND.md` (`GA0`):** Khớp `tokens.css:95-99` (`160 / 240 / 400 ms` + `cubic-bezier(0.2, 0.8, 0.2, 1)`).
- **VFX Sprite Canvas thật (không còn chỉ vẽ gạch đơn điệu!):**
  - `AmbientCanvas.tsx` (đặt `position: fixed; inset: 0; z-index: -1; pointer-events: none` — nằm trên `AtmosphereBackdrop` `-2` và dưới `<main>`, tách biệt khỏi `fxCanvas` `var(--z-fx, 20)`) nạp lười cặp **sprite `128×128` RGBA `.webp` (`1.7–6.8 KB`/tấm)** qua `new Image()` + `await img.decode()` kèm **token hủy** khi đổi theme/unmount (nếu dùng `createImageBitmap` bắt buộc gọi `bitmap.close()` khi đổi theme/unmount để 0 rò GPU texture Safari; tự rơi về shape vector nhẹ khi offline chưa cache!).

| Thông số | `standard` (Phòng thi) | `ocean` (Biển nắng) | `lofi` (Lofi quán quen) | `brainwave` (Cực quang êm) | `phonk` (Phonk Tokyo) |
|---|---|---|---|---|---|
| `--dur-fast / base / slow` | `100 / 140 / 200 ms` | `180 / 280 / 480 ms` | `180 / 280 / 460 ms` | `200 / 320 / 540 ms` | `110 / 170 / 280 ms` |
| `--ease-out` | `cubic-bezier(0.2,0,0,1)` | `cubic-bezier(0.25,0.6,0.3,1)` | `cubic-bezier(0.3,0.7,0.2,1)` | `cubic-bezier(0.4,0,0.2,1)` | `cubic-bezier(0.2,0.9,0.1,1)` |
| **VFX Sprites (`.webp`, `≤ 7 KB`)** | `—` (`0` hạt) | `ocean-sparkle` + `ocean-bubble` | `lofi-rain` + `lofi-bokeh` | `brainwave-aurora` + `brainwave-orb` | `phonk-streak` + `phonk-spark` |
| **Ambient Canvas (Tier 3 / Tier 2)** | `0 / 0` | `16 / 10` ánh nắng & bọt biển trôi nhẹ vùng rìa (`30/24fps`) | `20 / 12` hạt mưa nghiêng 12° + đốm bokeh đèn ấm (`30/24fps`) | `10 / 6` hạt lân tinh xanh ngọc cực chậm + vòng thở CSS 8s (`24/20fps`) | `14 / 8` vệt neon ngang & tia lửa điện vùng biên (`30/24fps`) |
| **Hạt mừng (`emit.ts`/`celebrate.ts`)** | `0` (giữ E0–E3) | `≤ 10` (`info` + `reading` + `writing`, 600ms) | `≤ 8` (`info` + `writing`, 580ms) | `≤ 8` (`info` + `listening`, 680ms) | `≤ 12` (`vocab` + `info` + `speaking`, 380ms) |

- **Governor v2 bất di bất dịch:** DPR `= 1.0`, `≤ 20` hạt, `pauseForInteraction(120ms)` khi bấm phím/chạm, **tự đóng băng `0%` CPU** ở 5 tình huống (cuộn, gõ input, đọc bài dài, ẩn tab, `FPS < 55` / `"Siêu mượt"` / `prefers-reduced-motion`).

---

## 3. Lớp 5 & 6 — Kiến Trúc Âm Thanh 2 Đường (BGM + Ambience) & Real Theme SFX Sprites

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
- **Đường PC / Android (`canSoftwareVolume === true`):** 2 thẻ `<audio>` cố định (`crossOrigin = 'anonymous'` đặt **trước** `src`) → `createMediaElementSource` (1× trọn đời) → `deckGain` → `masterBgmGain` trên `sfxEngine.getSharedAudioContext()`. Slider `0..100`, crossfade `1.2s` / `600ms`, ducking `12%`, Pomodoro fade-out `3s`.
- **Đường iOS / iPadOS (`canSoftwareVolume === false` — CẤM `MediaElementAudioSourceNode`!):** 2 thẻ `<audio>` thuần (nhạc BGM + tiếng nền ambience), `0` nối WebAudio (tránh WebKit Bug `291892`, giữ `MediaSession` màn khóa bền bỉ). Âm lượng cân bằng sẵn lúc encode (`-24 LUFS` BGM, `-28 LUFS` ambience). UI ẩn slider nhạc, thay bằng công tắc bật/tắt lớp + `⏮⏭` + `"Dùng nút âm lượng máy"`.
- **Kho Playlist nâng cấp v2 (`.m4a` AAC-LC 64 kbps, 100% Instrumental, stream + prefetch 20s cuối, cấm `decodeAudioData` BGM):**
  - **`phonk`:** **8 bài** (`phonk-1..8.m4a`, gồm 3 bản dark trap/drift mới tuyển chọn, `-24 LUFS`).
  - **`lofi`:** **7 bài** (`lofi-1..7.m4a`, `-24 LUFS`) + lớp tiếng nền `rain_library.m4a` & `warm_cafe.m4a` (`-28 LUFS`).
  - **`ocean`:** **4 bài nhạc Biển chill mới (`ocean-music-1..4.m4a`, `-24 LUFS`)** + 2 lớp tiếng sóng/gió lệch chu kỳ nguyên tố `ocean-waves.m4a` (`97s`) & `ocean-wind.m4a` (`113s`, `-28 LUFS`)!
  - **`brainwave`:** WebAudio `ambientSynth` 0 KB (Brown/Pink/White + `Nhịp rì rì · đang thử` mặc định TẮT) + tùy chọn mưa nền `rain_library.m4a`.
- Gọi `warmTrackToCache(url)` (`fetch(url)` không header `Range`) cho bài đang phát để Workbox lưu `200 OK` dùng offline (`BA-12`). Chỉ gọi `el.load()` khi dừng hẳn trên Safari (`C-AT-17`).

### 3.2 `ambientSynth.ts` — Tổng Hợp 100% WebAudio 0 KB & Dùng Chung 1 `AudioContext`
- Dùng chung `sfxEngine.getSharedAudioContext()` (`Howler.ctx`), bật `Howler.autoSuspend = false` khi có BGM/synth.
- Cấm `ScriptProcessorNode`; dựng sẵn `AudioBuffer` 10–20s crossfade mối nối (Brown mặc định, Pink Paul Kellet 7 bậc, White lowpass 4 kHz; `Nhịp rì rì · đang thử` 40/10 Hz Binaural ↔ Isochronic mặc định TẮT; Sóng Biển & Mưa dự phòng 0 KB với 2 LFO `8.3s` + `13.7s`).
- `ensureRunning(ctx)` xử lý cả `'suspended'` & `'interrupted'`; khi `visibilitychange → visible` đợi `500 ms`, nếu kẹt WebKit `291892` hiện chip `"Chạm để nghe tiếp"`.

### 3.3 `sfx.ts` — Mô Hình 2 Lớp `Howl` (Real Theme SFX Sprites `.m4a` + Giữ 7 Cue Hệ Thống) & `syncAudioSession()`
- **Kiến trúc 2 lớp `Howl` + dự phòng WebAudio 0 KB (`CHẶN-01`, `NẶNG-02`):**
  1. **Giữ nguyên `baseHowl` (`${getBaseUrl()}assets/sfx/sfx.webm|mp3`, `DEFAULT_SFX_SPRITE`):** Luôn phục vụ **7 cue hệ thống** (`sessionDone`/`goal`, `levelUp`/`levelup`, `tick`, `countdownEnd`/`timeup`, `highlight`/`reveal`, `recordStart`/`record_start`, `recordStop`/`record_stop`) ở cả 5 không gian (TUYỆT ĐỐI không thay đè `this.spriteMap` bằng sprite 5 cue làm 7 cue này rơi về `tap`!), đồng thời làm bản gốc cho Bản 0 (`standard`, bảo toàn 100% `e2e/juice.spec.ts`).
  2. **Tầng chủ đề — `themeHowl` nạp lười (`html5: false` BẮT BUỘC, dùng `${getBaseUrl()}vault/atmosphere/sfx/${id}.m4a` + `sfx-manifest.json`):**
     - Khi chuyển sang `ocean | lofi | brainwave | phonk`, nạp lười đúng 1 sprite `~29–33 KB` (`-22 LUFS`, AAC-LC 64 kbps) với `html5: false` (dùng chung WebAudio `Howler.ctx`, tránh trễ 150–400 ms & vỡ polyphony trên Safari iOS), chỉ ghi đè **5 cue tương tác** + 2 alias (`tap`, `correct`, `wrong`, `streak` & `combo`, `flip` & `page`).
  3. **Tầng dự phòng tức thì & `foleyMasterGain ≤ -1 dBFS`:** Trước khi `themeHowl` tải xong hoặc khi offline chưa cache, tự phát đúng hồ sơ tổng hợp WebAudio 0 KB tương ứng; định tuyến **cả `playFoley()` lẫn bộ tổng hợp dự phòng** qua `foleyMasterGain` (`gain ≤ 0.89`, tức `≤ -1 dBFS`).
  4. **1 `AudioContext` duy nhất & `syncAudioSession(hasLongFormPlayback)` (`C-AT-09`, `NẶNG-02`):**
     - `getSharedAudioContext()` trả về 1 context bền vững không bao giờ bị `closeStandaloneFoleyCtx()` đóng giữa chừng khi đang cấp cho `bgmEngine`/`ambientSynth`.
     - **Thay thế toàn bộ các lệnh gọi cứng `ensurePlaybackAudioSession()` tại `sfx.ts:233,268` và `trackPlayer.ts:321,326`** bằng `syncAudioSession(hasLongFormPlayback)` đọc trạng thái sống từ `bgmEngine`/`ambientSynth`/`trackPlayer`: chỉ SFX → `'ambient'` (không cắt Spotify trên `touchend`!), có BGM/synth/`trackPlayer` → `'playback'`; **CẤM `'transient'`**. Cập nhật `src/core/audio/sfx.test.ts:83` (`TU-03`) kiểm `'ambient'`.

### 3.4 `duckingCoordinator.ts` — Thứ Bậc Ưu Tiên & Luật Nhịp Đọc/Viết
- **Thứ bậc:** `exam` (tắt 100%) > `speaking_mic` (hạ 0% `≤ 80 ms` + `pause()` **trước `getUserMedia`**) > `listening` (PC `≤ 12%`, iOS `pause()`) > `vocab_tts` (PC `≤ 12%` hồi `400 ms`; iOS giữ nguyên `-24 LUFS`).
- Luôn `release()` ở mọi nhánh thoát (`recorder.ts`, `trackPlayer.ts`, `V1DailyRun.tsx`, `N4InputGarden.tsx`).
- **Luật nhịp Đọc/Viết (`R1/R2/R3/W1/W2/N4`):** PC hạ trần BGM `≤ 20%`; iOS tạm dừng lớp nhạc giữ tiếng nền; nếu đang chọn `phonk` hiện gợi ý nhẹ 4s (`CLS = 0`): *"Bài đọc dài nè, nhạc nhỏ lại xíu"* + link 1 chạm sang Lofi.
- Công tắc `"Qua tab khác vẫn phát"` mặc định **`false`** (`C-AT-07`).

---

## 4. Performance Governor v2, Workbox Caching & UI `AtmospherePill` / `AtmosphereDrawer`

### 4.1 Performance Governor v2 (`src/design/fx/fxTier.ts`)
- Bổ sung 3 trường vào `FxTierCapabilities`: `allowAmbientCanvas`, `ambientFpsCap` (`0 / 24 / 30`), `ambientDprCap` (`1.0`).
- Thêm `pauseForInteraction(ms = 120)` trên `pointerdown`/`keydown` giữ Frame 1 `< 16 ms`.
- **5 điều kiện tự đóng băng `AmbientCanvas` (`0%` CPU/GPU):** cuộn (`180 ms`), focus input/textarea/contenteditable, đọc đoạn văn dài, `document.hidden`, `FPS < 55` / `"Siêu mượt"` / `prefers-reduced-motion`.

### 4.2 Tối Ưu Toàn Cục & Workbox Caching (`vite.config.ts`)
- `.cv-auto` (`content-visibility: auto; contain-intrinsic-size: auto 160px`): **CHỈ** gắn cho danh sách dài `N4InputGarden.tsx` và cuối `StatsScreen.tsx` (CẤM gắn vào `HubScreen.tsx` hay `ReadingPassage`).
- **Workbox `runtimeCaching` (`BA-11`, `BA-17`):**
  - Thêm `AtmosphereDrawer`, `AmbientCanvas`, `bgmEngine`, `ambientSynth` vào `LAZY_CHUNK_GLOBS` & regex `lexicon-chunks:147`.
  - Tách 2 cache nhỏ gọn đặt **TRƯỚC** `lexicon-vault-shards` & `lexicon-audio` (tránh BGM 19 bài đuổi mất icon/VFX 4 KB!):
    1. **`lexicon-atmosphere-ui`** (`/vault/atmosphere/(icons|vfx|sfx)/.*\.(webp|m4a|json)$`): `CacheFirst`, `maxEntries: 40`, `maxAgeSeconds: 90d`, `purgeOnQuotaError: true`, `statuses: [200]` + plugin chặn `302/redirected/text/html`.
    2. **`lexicon-atmosphere-bgm`** (`/vault/atmosphere/bgm/.*\.(m4a|mp3)$`): `CacheFirst`, `maxEntries: 30`, `maxAgeSeconds: 90d`, `purgeOnQuotaError: true`, `rangeRequests: true`, `statuses: [200]` + plugin chặn `302/redirected/text/html`.
  - Nút dọn bộ nhớ trong banner quota **`App.tsx:351-363`** & `SettingsScreen.tsx:1423` (giữ nguyên `data-testid="settings-clear-audio-cache"`) gọi `clearAtmosphereCache()` xóa sạch `'lexicon-atmosphere-ui'`, `'lexicon-atmosphere-bgm'` và `'lexicon-audio'` (không đụng Dexie).
  - *(Ghi chú `AtmosphereDrawer`: tự dựng panel riêng dùng `--color-surface` đặc, KHÔNG dùng lại `Sheet.tsx` vì `Sheet.tsx:56` có `backdrop-blur-xs` và lớp phủ tối toàn màn!)*

### 4.3 `AtmospherePill` (`44×44`), `AtmosphereDrawer` & 21 Chuỗi `tuoi-teen` (Bản v2.1 — Không Wallpaper)
- **`AtmospherePill`:** Mobile `44×44 shrink-0` ngoài cùng phải `<header>` (`0 px` tràn ở `360/375/390`), Desktop `44 px` trên thẻ streak/XP Sidebar (hiện kèm huy hiệu 3D thu nhỏ `20×20` của chủ đề đang bật, fallback icon nét `1.5px`).
- **`AtmosphereDrawer`:** Mobile Bottom Sheet `max-h-[78dvh]`; Desktop tấm trượt phải `360 px` **không phủ tối toàn màn** để đổi chủ đề là thấy toàn bộ bảng màu + khung Chrome + icon 3D + hạt VFX đổi trực tiếp ngay!
  - **Thứ tự 5 khối gọn gàng (đã bỏ khối Ảnh nền):**
    1. **5 ô không gian `role="radio"`** (mỗi ô gắn `data-atmosphere={id}` + huy hiệu 3D `36×36` + mô tả ngắn, phím `←→` đổi ngay, **không tự đóng drawer**).
    2. **Điều khiển nhạc `⏮ ▶/⏸ ⏭`** (ở `Cực quang êm` thay bằng 3 chip `Nâu · Hồng · Trắng` + công tắc `Nhịp rì rì · đang thử`; ở `Biển nắng` có cả nhạc biển chill + lớp sóng/gió!).
    3. **Lớp âm thanh `Nhạc` / `Tiếng nền`** (iOS ẩn slider thay bằng công tắc bật/tắt + `"Dùng nút âm lượng máy"`) & `Đang đeo tai nghe` & `Qua tab khác vẫn phát`.
    4. **`Hẹn tắt nhạc`** (`Không hẹn · 25 phút · 50 phút`).
    5. **`Siêu mượt`** (`Tắt hiệu ứng động cho nhẹ máy`).

#### Bảng Nguyên Văn 21 Chuỗi `tuoi-teen` (Bản v2.1)
| # | Vị trí | Chuỗi chuẩn bắt buộc | # | Vị trí | Chuỗi chuẩn bắt buộc |
|---|---|---|---|---|---|
| 1 | Tiêu đề drawer / aria nút 44px | `Không gian học` | 12 | Công tắc tai nghe | `Đang đeo tai nghe` |
| 2 | Tên Bản 0 | `Phòng thi` | 13 | Hẹn giờ | `Hẹn tắt nhạc` · `Không hẹn` · `25 phút` · `50 phút` |
| 3 | Mô tả Bản 0 | `Trắng trơn như thi thật` | 14 | Công tắc hiệu năng | `Siêu mượt` *(phụ: `Tắt hiệu ứng động cho nhẹ máy`)* |
| 4 | Tên Phonk | `Phonk Tokyo` | 15 | Máy tự hạ bậc `< 55 FPS` | `Máy hơi nóng, mình tắt bớt hiệu ứng nha` |
| 5 | Mô tả Phonk | `Ôn nhanh, đèn neon cuốn` | 16 | R2 lỗi / chưa tải được nhạc | `Nhạc chưa tải được, nghe tiếng nền đỡ nha` |
| 6 | Tên Lofi | `Lofi quán quen` | 17 | Autoplay bị chặn / kẹt 291892 | `Chạm để nghe tiếp` |
| 7 | Tên không gian 3 | `Cực quang êm` | 18 | Nút dọn bộ nhớ đệm | `Dọn nhạc và hiệu ứng đã tải` |
| 8 | Mục beat (tắt mặc định) | `Nhịp rì rì · đang thử` | 19 | Công tắc giữ nhạc ẩn tab | `Qua tab khác vẫn phát` |
| 9 | 3 chip tiếng ồn | `Nâu` · `Hồng` · `Trắng` | 20 | Vào `X1` nhạc tạm nghỉ | `Vô phòng thi rồi, nhạc nghỉ xíu` |
| 10 | Tên Biển | `Biển nắng` | 21 | Phonk gặp bài đọc/viết dài | `Bài đọc dài nè, nhạc nhỏ lại xíu` |
| 11 | 2 lớp âm thanh | `Nhạc` · `Tiếng nền` | — | — | — |

---

## 5. Quy Chuẩn Gói Asset 5 Lớp Không Wallpaper (`D:\English-assets\atmosphere\` — Ngoài Git)

- **Nguồn sạch giấy phép (`C-AT-14`):** Icon 3D MIT `microsoft/fluentui-emoji` + 2 huy hiệu AI sạch, nhạc & SFX Freesound CC0 / Pixabay Music / `ambience_cozy/`. **CẤM TUYỆT ĐỐI:** Moodist (`#113`), StreamBeats, YouTube Audio Library, Wallhaven.
- **5 nhóm tệp chuẩn hóa trong `D:\English-assets\atmosphere\` (KHÔNG có `bg/` wallpaper):**
  1. **`icons/emblem-{ocean,lofi,brainwave,phonk}.webp` (4 file `128×128 ≤ 18 KB`) + `icons/{ocean,lofi,brainwave,phonk}/{streak,xp,focus}.webp` (12 file `64×64 ≤ 8 KB`):** Tổng chỉ **`42.5 KB`**!
  2. **`vfx/{phonk-streak,phonk-spark,lofi-rain,lofi-bokeh,brainwave-orb,brainwave-aurora,ocean-sparkle,ocean-bubble}.webp` (8 file `128×128` RGBA `≤ 15 KB`):** Tổng chỉ **`44.3 KB`**!
  3. **`sfx/{phonk,lofi,brainwave,ocean}.m4a` (4 file `≤ 60 KB`, `-22 LUFS`, AAC-LC 64 kbps) + `sfx/sfx-manifest.json`:** 5 cue/chủ đề (`tap`, `correct`, `wrong`, `streak`, `flip`), tổng chỉ **`122 KB`**!
  4. **`bgm/` (19 BGM + 4 Ambience `.m4a` AAC-LC 64 kbps):** `phonk-1..8.m4a` (8 bài), `lofi-1..7.m4a` (7 bài), `ocean-music-1..4.m4a` (4 bài chill biển) ở `-24 LUFS` (`≤ 1.6 MB`/bài, 0 lời/vocal chop, fade nướng sẵn) + `rain_library.m4a`, `warm_cafe.m4a`, `ocean-waves.m4a` (`97s`), `ocean-wind.m4a` (`113s`) ở `-28 LUFS`.
  5. **`manifest.json` & `CREDITS.md`:** Liệt kê đầy đủ `icons`, `vfx`, `sfx`, `bgm`, `ambience` + nguồn/tác giả/giấy phép + kiểm cầu chì ổ `D: ≥ 8.0 GB`.
