# 02 · KIẾN TRÚC SKIN ENGINE — Skin Contract · Juice Bus · Card Feel Kit · Beat Clock · Game Shell

> Đọc sau `01-SPEC`. File này là **hợp đồng kỹ thuật**: Nhạc trưởng khoá nó ở Cổng `GS0` trước khi mở bất kỳ làn code nào.
> Từ khoá: **skin** = 1 "sân chơi" hoàn chỉnh (màu + vật liệu + chữ + chuyển động + âm + VFX + bố cục + giọng chữ). Không còn dùng chữ "theme" cho thứ chỉ đổi màu.
> Mọi số liệu có nguồn nằm trong `nghien-cuu/01..05`. Ký hiệu nguồn: `[R1 A7]` = file `nghien-cuu/01-…` mục A7.

---

## 0. Vì sao phải đổi kiến trúc (bằng chứng đo trên code ngày 28/11/2026)

| Đo | Kết quả | Hệ quả |
|---|---|---|
| Atmosphere v2.1 đổi gì giữa các không gian | Chỉ khối `:root[data-atmosphere=…]` trong `src/design/tokens.css:191-340` (màu) + mesh nền + 3 icon | Mọi skin dùng **cùng** lưới card SaaS, cùng nút, cùng chuyển động → "đổi màu", không "đổi thế giới" |
| Lời gọi phản hồi rải rác trong game | `playSfx(` ~133 chỗ, `haptic(` 67, `numberPop(` 17, `screenPunch(` 8, `celebrate(` 3 (`src/games/**`, `src/features/**`) | Không skin nào điều khiển được "đúng/sai/combo" trông và nghe ra sao → phải gom về **1 bus sự kiện** |
| Nút tự viết trong game | 302 `<button>` thô + 519 `<Button>` + chỉ 26 `<ChoiceButton>` | Bề mặt chơi chính (thẻ đáp án) không đi qua component chung → skin không chạm tới được → phải **di trú bề mặt nóng** sang primitive chung |
| Token đang dùng nhiều nhất trong game | `var(--color-text)` 1076, `--color-border` 880, `--radius-md` 448 | Token màu/góc đã phủ rộng → **giữ** cơ chế token, thêm token vật liệu/hình khối |
| Asset hiện có | icon 16 KB, 8 hạt VFX tự sinh (blob), SFX 5 tiếng/không gian (Phonk `tap` = `typewriter.wav`) | Asset quá mỏng, không có "đồ vật" → skin mới cần bộ asset thật theo `07-ASSET-PIPELINE` |
| BGM có sẵn | 23 bài `.m4a` (`phonk-1..8`, `lofi-1..7`, `ocean-*`, ambience) tại `D:\English-assets\atmosphere\bgm\` | **Tái dùng** sau khi kiểm license + đo beat-grid |
| Hạ tầng tái dùng được | `bgmEngine.ts` 2 đường iOS/PC, `duckingCoordinator.ts`, `ambientSynth.ts`, `fxTier.ts` Governor, `fxCanvas.ts`, `theme-boot.js`, R2 `/vault/*` | **Giữ nguyên**, chỉ mở rộng |

---

## 1. Mô hình 8 lớp của một skin (Skin Contract)

```
SKIN = ① Color tokens       (CSS, nạp sẵn — chống FOUC)
     + ② Material & shape   (CSS: góc, viền, bóng, texture, khung qua [data-ui])
     + ③ Type roles          (font display/ui/body/num/hand/deco — nạp lười theo skin)
     + ④ Motion grammar      (TS: spring, duration, easing, steps, tilt — dùng bởi Card Feel Kit + Transition)
     + ⑤ Juice map           (TS: sự kiện → công thức motion/sfx/vfx/haptic/copy/screen)
     + ⑥ Sound kit           (SFX bank/synth recipe, BGM playlist + beat-grid, ambience)
     + ⑦ Scene & layout slots(React lazy: Backdrop, HubLayout, HudSkin, StageFrame, ResultView, LevelUpView, Transition, SkinPreview)
     + ⑧ Voice               (TS: nhãn judgement, tên rank, câu khen/chê, tagline — tiếng Việt, 0 jargon)
```

**Luật lớp:** ①② là CSS thuần (không JS). ④⑤⑥⑧ là dữ liệu thuần (không React, test được bằng Vitest). Chỉ ⑦ là React và **phải lazy**. Game **không bao giờ** import thẳng từ `src/skins/<id>/**`; chỉ dùng `useSkin()`, `juice()`, primitive `src/design/**`.

### 1.1 Danh sách skin (khoá ở GS0)

| `AtmosphereId` (giữ tên trục cũ để tương thích) | Tên hiện cho người dùng | Tone | Ghi chú |
|---|---|---|---|
| `standard` | **Phòng thi** (Paper) | sáng | Làm lại hoàn toàn. Mặc định cho người mới. `X1`/`?mode=exam` dùng biến thể `examLock` của skin này |
| `phonk` | **Phonk** | tối | Làm lại hoàn toàn |
| `lofi` | **Lofi** | tối ấm (đêm) + biến thể ngày | Làm lại hoàn toàn |
| `pixel` | **Pixel** (skin thứ 4, xem `06-SKIN-PIXEL.md`) | sáng/tối theo palette | Mới |
| ~~`ocean`~~, ~~`brainwave`~~ | — | — | **Gỡ**. Pref cũ di trú: `ocean → lofi`, `brainwave → lofi` + bật `focusNoise` (xem §9) |

### 1.2 Hợp đồng TypeScript (`src/skins/_contract/types.ts` — mới)

```ts
export type SkinId = 'standard' | 'phonk' | 'lofi' | 'pixel';

export type JuiceEvent =
  | 'ui.tap' | 'ui.toggle' | 'ui.nav'                 // chạm nút, bật tắt, đổi tab
  | 'card.hover' | 'card.select' | 'card.deselect' | 'card.flip' | 'card.deal' | 'card.discard'
  | 'answer.perfect' | 'answer.great' | 'answer.good' | 'answer.near' | 'answer.miss'
  | 'answer.reveal'                                   // hiện đáp án đúng sau khi sai
  | 'combo.step' | 'combo.milestone' | 'combo.break'  // milestone: 3/5/10/20…
  | 'score.tick' | 'score.mult' | 'score.total'
  | 'session.start' | 'session.section' | 'session.end' | 'session.rank'
  | 'timer.warn' | 'timer.end'
  | 'level.up' | 'unlock' | 'streak.day' | 'boss.enter' | 'boss.hit' | 'boss.defeat'
  | 'calm.enter' | 'calm.exit'                        // vào/ra vùng đọc dài
  | 'route.enter' | 'route.exit';

export interface JuiceContext {
  anchor?: Element | DOMRect | null;  // nơi phát hạt/tem; null = giữa stage
  combo?: number;                     // chuỗi hiện tại (đã cộng câu này)
  skill?: 'vocab' | 'listening' | 'reading' | 'writing' | 'speaking';
  magnitude?: number;                 // 0..1, ví dụ % vượt mục tiêu
  label?: string;                     // chữ tuỳ biến (ví dụ "x10")
  rank?: Rank;                        // cho session.rank
}

export interface SkinModule {
  id: SkinId;
  voice: SkinVoice;                         // ⑧
  motion: MotionGrammar;                    // ④
  juice: Partial<Record<JuiceEvent, JuiceRecipe>>; // ⑤ — thiếu event nào thì rơi về DEFAULT_JUICE
  sound: SoundKit;                          // ⑥
  fonts: SkinFonts;                         // ③ (chỉ khai báo; nạp bằng loadSkinFonts)
  slots: SkinSlots;                         // ⑦ (React.lazy)
  assets: SkinAssetManifest;                // đường dẫn R2 /vault/skins/<id>/…
}
```

`JuiceRecipe`, `MotionGrammar`, `SoundKit`, `SkinVoice`, `SkinSlots` định nghĩa đầy đủ ở §3–§7. **Không có hex/rgba trong TS** (giữ `qa:colors = 0`): VFX đọc màu từ CSS variable lúc chạy, như `emit.ts` đang làm.

### 1.3 Cây thư mục

```
src/skins/
  _contract/      types.ts · defaults.ts (DEFAULT_JUICE, DEFAULT_MOTION) · registry.ts (lazy import map) · validate.ts (+test)
  standard/       index.ts · voice.ts · motion.ts · juice.ts · sound.ts · skin.css · slots/*.tsx · sandbox/** (chỉ DEV, Taste Gate) · *.test.ts
  phonk/          … (cùng cấu trúc) + beatgrid.ts (đọc JSON)
  lofi/           … + scene/RainWindow.tsx (canvas cắt theo khung cửa sổ)
  pixel/          … + zzfx/presets.ts
src/design/juice/  bus.ts · resolve.ts (thuần, test) · governor.ts (thuần, test) · execute.ts (DOM/WAAPI/sfx) · calm.ts · index.ts
src/design/card/   CardSlot.tsx · CardMotion.tsx · CardTilt.tsx · CardShadow.tsx · ticker.ts · feel.ts (token) · *.test.ts
src/design/shell/  GameHud.tsx · PlayStage.tsx · RouteTransition.tsx · SkinPicker.tsx (thay AtmosphereDrawer phần chọn skin)
src/core/gamification/ judgement.ts · sessionScore.ts · rank.ts (+test)   ← thuần
src/core/audio/    beatClock.ts (+test) · sfxBank.ts (+test)
scripts/qa/        skin-contract.mjs · juice-coverage.mjs · calm-zone.mjs · skin-perf (e2e)
scripts/assets/    beatgrid/ (python offline, ngoài bundle) · fonts-subset.mjs
```

**Ranh giới file theo làn** (để 2 worker không đụng nhau) nằm ở `09-PLAN-DIEU-PHOI.md` §3.

---

## 2. Lớp ①② — Token màu, vật liệu, hình khối

### 2.1 Màu
- Giữ đúng cơ chế hiện có: khối `:root[data-atmosphere="<id>"]` trong `src/design/tokens.css`, đủ ≥ 15 token đang được `contrast.mjs` kiểm (`--color-bg/surface/surface-2/text/text-dim/text-faint/border/border-strong/correct/wrong/partial/info/on-accent/vocab/listening/reading/writing/speaking`…).
- **Thêm token ngữ nghĩa mới** (mọi skin phải khai báo, `skin-contract.mjs` kiểm):
  - `--color-brand` (màu "sự kiện" của skin: Phonk đỏ đèn hậu, Paper bút đỏ, Lofi đèn bàn, Pixel theo palette)
  - `--color-reading-bg` / `--color-reading-ink` (vùng đọc dài — calm zone)
  - `--color-judge-perfect` / `--color-judge-great` / `--color-judge-good` / `--color-judge-miss`
  - `--color-scene-bg` + `--color-scene-1..3` + `--color-text-on-scene` (lớp cảnh nền tối riêng cho Lofi đêm: giữ `--color-bg/surface/surface-2` cùng cực sáng ấm để `contrast.mjs` không đụng mâu thuẫn toán học giữa tường tối `#2A2238` và sổ kem `#F6EBDD`, đồng thời các màn ngoài sổ như `Stats`/`Settings` không bị chữ nâu tối trên nền tím tối) <!-- peer-R1 -->
- Màu nằm **chỉ** ở tokens.css (luật `qa:colors` cũ). Bảng hex từng skin: `03..06-SKIN-*.md` §2. Đồng bộ `src/games/_shared/ExamFrame.tsx` (hiện gắn cứng `data-theme="exam" data-mode="exam"` trên `div` con làm thắng `:root` theo CSS cascade) sang biến thể `examLock` của Paper; và trong `src/games/_shared/PassageView.tsx`, khi `paperMode === 'default'` vùng đọc ăn `--color-reading-bg` / `--color-reading-ink` của skin, còn khi người học chủ động chọn `atelier / sepia / exam_white` thì lựa chọn giấy đọc của người học thắng. <!-- peer-R1 -->

### 2.2 Vật liệu & hình khối (token mới, mọi skin khai báo)

| Token | Ý nghĩa | Paper | Phonk | Lofi | Pixel |
|---|---|---|---|---|---|
| `--radius-sm/md/lg` | góc | 0/2/2px | 0/0/0 (+ clip-path vát) | 8/10/14px | 0 (góc bậc thang bằng box-shadow) |
| `--border-w` | độ dày viền | 1px | 2px | 1px | 2px (×scale nguyên) |
| `--shadow-card` | bóng thẻ | thấp, lệch, ấm | cứng `4px 4px 0` | mềm ấm | cứng 1 bậc pixel |
| `--shadow-press` | bóng khi ấn | gần 0 | `1px 1px 0` | co lại | lún 2px |
| `--texture-surface` | `url()` PNG tile tĩnh hoặc `none` | grain giấy | grain + halftone | grain ấm | `none` (hoặc dither 2×2) |
| `--tilt-max` | độ nghiêng thẻ tối đa | 2deg | 13deg | 6deg | 8deg (lượng tử 4°) |
| `--motion-scale` | hệ số thời lượng | 0.9 | 0.85 | 1.3 | 1.0 (`steps`) |

### 2.3 Móc giao diện `[data-ui]` (UI hooks)
Primitive chung tự gắn `data-ui`; `skin.css` trang trí theo móc, **không** theo class nội bộ của game:

`stage` · `hud` · `panel` · `card` · `choice` · `btn-primary` · `btn-secondary` · `btn-ghost` · `chip` · `progress` · `input` · `toast` · `sheet` · `modal` · `timer` · `mascot` · `result` · `passage` (= calm zone) · `nav` · `hub-item`.

Ví dụ: Paper `[data-ui="choice"]` thành dòng phiếu trả lời có ô elip; Phonk `[data-ui="btn-primary"]` thành nút chéo `clip-path` + bóng cứng; Pixel `[data-ui="panel"]` thành khung 9-slice bằng `border-image`.

**Giới hạn có chủ ý:** phần tử thô trong game không có `data-ui` vẫn ăn màu/góc qua token nhưng không có "đồ trang trí". Vì vậy Chặng S4 di trú các **bề mặt nóng** (thẻ đáp án, nút nộp, khung câu hỏi, thanh tiến độ) của từng game sang primitive — xem `09-PLAN` S4.

---

## 3. Lớp ③ — Font theo skin

- Mỗi skin tối đa **4 họ font**, tổng woff2 ≤ **160 KB** (chỉ subset `latin` + `latin-ext` + `vietnamese`, 1–2 weight). Font Nhật trang trí của Phonk chỉ lấy glyph cần dùng (tham số `text=` của Google Fonts) rồi self-host [R2 E1].
- **Không** đưa font skin vào precache PWA. Nạp bằng `FontFace` API khi người dùng chọn skin (và prefetch khi hover/nhấn giữ thẻ skin ở SkinPicker); cache runtime `lexicon-skin-fonts` (Workbox, `maxEntries: 24`).
- `font-display: swap` + fallback metric gần nhất (`size-adjust`) để không nhảy layout (CLS = 0).
- Vai trò bắt buộc: `--font-display`, `--font-ui`, `--font-body` (đọc dài — **luôn** là font dễ đọc, không pixel/không nén/không viết tay), `--font-num` (số tabular), tuỳ chọn `--font-hand`, `--font-deco`.
- Danh sách đã xác minh có tiếng Việt và danh sách **cấm** (Bebas Neue, Courier Prime, Caveat, Press Start 2P…): `07-ASSET-PIPELINE.md` §3.

---

## 4. Lớp ④ — Motion grammar

```ts
export interface MotionGrammar {
  spring: { snap: Spring; punch: Spring; follow: Spring; soft: Spring };   // {stiffness, damping, mass}
  dur: { press: number; hover: number; flip: number; deal: number; dealStagger: number;
         flyOut: number; wrongShake: number; route: number };              // ms
  easing: { out: string; in: string; inOut: string };                       // CSS easing (cho WAAPI)
  steps?: number;                 // Pixel: số khung lượng tử hoá (4); khác: undefined
  quantizePx?: number;            // Pixel: làm tròn vị trí (2px)
  quantizeDeg?: number;           // Pixel: làm tròn góc (4°)
  card: { tiltMax: number; tiltMaxHero: number; idleAmp: number; idlePeriod: number;
          followK: number; tiltK: number; perspective: number };
  shake: { maxPx: number; maxMs: number };   // trần cứng, governor còn chặn thêm
  routeStyle: 'page-turn' | 'slash' | 'dissolve' | 'iris-pixel';
}
```

- Giá trị mặc định lấy từ `mixandjam/Balatro-Feel` (đã quy đổi sang web) [R5 §1.2, §5.2]: `followK 30`, `tiltK 20`, `perspective 800`, `punch {900,18}`, `snap {600,30}`, `follow {400,40}`, `soft {180,22}`, `flip 450ms`, `deal 320ms / stagger 60ms`, `flyOut 260ms`, `wrongShake 280ms`.
- Mỗi skin ghi đè theo bảng `[R5 §5.7]` và `03..06-SKIN-*` §4.
- **Chỉ animate `transform` + `opacity`** (thêm `clip-path` cho transition ngắn ≤ 2 lớp). Không animate `box-shadow`, `filter`, `background-position`, biến CSS gắn vào transform [R5 §5.6].
- Low Power Mode khoá 30 fps [R2 D3] → thiết kế "pose-to-pose" vẫn đẹp ở 30 fps; không có hiệu ứng nào **cần** 60 fps mới đọc được.

---

## 5. Lớp ⑤ — Juice Bus (trái tim của game feel)

### 5.1 API

```ts
// src/design/juice/index.ts
export function juice(event: JuiceEvent, ctx?: JuiceContext): void;      // gọi từ game/shell
export function useJuice(): typeof juice;                                  // tiện cho component
export function setJuiceLevel(level: 'full' | 'light' | 'off'): void;      // Cài đặt › Hiệu ứng
```

Luồng: `juice()` → `resolveJuice(event, ctx, env)` **(thuần, test)** → `governor.admit(plan, now)` **(thuần, test)** → `execute(plan)` (WAAPI/CSS class, `sfxEngine`, `fxCanvas.emit`, `haptic`, aria-live).

`env` = `{ skin, juiceLevel, reducedMotion, examLock, calm, fxTier, bgmPlaying, beatClock?, comboDecay }`.

### 5.2 JuiceRecipe

```ts
export interface JuiceRecipe {
  motion?: { target: 'anchor' | 'stage' | 'hud' | 'combo'; keyframes: Keyframe[]; durationMs: number;
             easing?: string; spring?: keyof MotionGrammar['spring'] };
  sound?:  { cue: string; pitch?: 'combo-pentatonic' | 'random-small' | 'fixed'; gainDb?: number;
             quantize?: 'eighth' | 'none' };           // quantize chỉ có tác dụng khi beatClock active
  vfx?:    { preset: string; count: [min: number, max: number]; from: 'anchor' | 'stage' };
  screen?: { shakePx?: number; shakeMs?: number; flashMs?: number; hitstopMs?: number };
  haptic?: number | number[];                            // Android; iOS bỏ qua
  copy?:   { pool: string[]; aria?: boolean };           // chữ judgement/khen, aria-live polite
  stamp?:  { slot: 'anchor' | 'stage'; component: string }; // tem/dấu/nhãn lớn do slot skin vẽ
}
```

### 5.3 Governor — luật cứng (đơn vị đo được, test bằng Vitest)

| # | Luật | Giá trị | Nguồn |
|---|---|---|---|
| G1 | Phản hồi hình của `ui.tap`/`card.select` | trong khung hình đầu (`pointerdown` + `:active`), không chờ React | [R1 A1] |
| G2 | Âm thanh theo hình | trễ ≤ 50 ms (mục tiêu), không bao giờ sớm hơn hình > 45 ms; âm transient lớp 1 (`ui.tap`, đầu câu trả lời) phát tức thì `0 ms`, **cấm quantize** (nhất là khi Bluetooth `outputLatency > 80 ms`); chỉ âm đuôi nhạc cụ/tem phụ mới được quantize <!-- peer-R1 --> | [R1 A2] |
| G3 | Tổng thời lượng phản hồi 1 câu (đúng/sai) | ≤ 600 ms; nút "Tiếp" nhận input ≤ 150 ms | [R1 E1] |
| G4 | Không chặn input | cấm `pointer-events:none` trên vùng chơi khi đang juice; tap giữa chừng → tua animation về trạng thái cuối ≤ 80 ms | [R1 E3] |
| G5 | Screen shake | chỉ `combo.milestone ≥ 10`, `session.rank ≥ S`, `level.up`, `boss.*`; ≤ 4 px, ≤ 250 ms; cooldown toàn cục 20 s; **không bao giờ** khi `answer.miss` | [R1 E1, R5 §4.4, R2 G] |
| G6 | Flash | ≤ 120 ms, ≤ 15% diện tích, ≤ 1 lần/giây, ≤ 1 flash toàn khung/phiên (chỉ màn kết quả); cấm đỏ bão hoà R/(R+G+B) ≥ 0.8 | WCAG 2.3.1 [R1 E2, R2 G] |
| G7 | Hitstop | `answer.perfect` 50–70 ms; `combo.milestone` 100–130 ms; `session.rank S+` 150–200 ms; **0** cho miss | [R1 A7] |
| G8 | Hạt | ≤ 24/burst thường, ≤ 60 ở màn kết quả; ≤ 150 hạt sống; hạt sống ≤ 900 ms; pool, không cấp phát mỗi frame | [R1 E1, R5 §5.6] |
| G9 | Kênh đồng thời | sự kiện lặp: ≤ 3 kênh (motion + sound + 1 trong vfx/copy); sự kiện hiếm: ≤ 5 kênh | [R1 A12] |
| G10 | Giảm dần do quen | sau 20 câu đúng liên tiếp: punch/hạt của `answer.*` còn 70%; reset ở milestone mới | [R5 §4.4] |
| G11 | Ăn mừng lớn (takeover, lửa, slam toàn màn) | ≤ 1 lần / 5 phút, ngoài các mốc 5/10/20/50 | [R5 §4.4] |
| G12 | Âm thông tin (`answer.*`, `combo.*`) | **không** random pitch (pitch mang thông tin chuỗi, thang ngũ cung `[0,2,4,7,9,12]`, trần +12) | [R5 §4.3] |
| G13 | Âm nền tương tác (`ui.tap`, `card.deal/hover`) | 3–4 biến thể round-robin không lặp liền kề, pitch ±3%, gain ±15% | [R1 E4, R5 §4.4] |
| G14 | Âm `answer.miss` | 1 âm duy nhất, mềm, ≤ 250 ms, gain ≈ 70% âm đúng, không buzzer | [R1 E4] |
| G15 | Calm zone | trong `[data-ui="passage"]`, ô viết, transcript: chỉ giữ đổi màu/viền + âm; 0 idle, 0 tilt, 0 hạt chồng lên chữ, 0 nhịp | [R5 §5.5, R2 F] |
| G16 | `examLock` | chỉ giữ `ui.tap` (hình) + `timer.*`; mọi `answer.*` hoãn tới `session.end` | [R1 E5] |
| G17 | Audio học đang phát / mic mở | `sound` của mọi juice = 0 (đi qua `duckingCoordinator` hiện có) | [R1 E5] + D-AT-04 |
| G18 | `juiceLevel` | `full` = công thức; `light` = bỏ shake/hitstop/flash, hạt ×0.5, bỏ tilt/idle; `off` = chỉ đổi màu/ký hiệu tức thì + âm (âm có toggle riêng) | [R1 F3, R5 §5.4] |
| G19 | `prefers-reduced-motion` | mặc định `juiceLevel = light` (người dùng hạ tiếp được về `off`); riêng khi `prefers-reduced-motion: reduce` đang bật (`[data-reduced-motion="true"]`), **tắt mọi WAAPI `transform` / `iterations: Infinity` và reset mọi `transform` tĩnh trang trí về `none`** để giữ xanh tuyệt đối `e2e/motion.spec.ts` (`state.transformed === 0`) <!-- peer-R1 --> | WCAG 2.3.3 |
| G20 | Tab ẩn / ngoài viewport | mọi loop (idle, beat pulse, canvas) dừng; IntersectionObserver cho thẻ idle | [R5 §5.1] |

### 5.4 Judgement — "perfect hit" theo chất lượng câu trả lời (không theo thời điểm)

Game chỉ báo **sự thật**: `reportAnswer({ correct, attempt, hintUsed, partial })`. `src/core/gamification/judgement.ts` (thuần) đổi thành judgement [R2 B2]:

| Điều kiện | Judgement | Event |
|---|---|---|
| đúng, lần 1, không gợi ý | **PERFECT** | `answer.perfect` |
| đúng sau 1 gợi ý/sửa | **GREAT** | `answer.great` |
| đúng ở lần 2+ | **GOOD** | `answer.good` |
| sai nhưng gần (game báo `partial ≥ 0.5`, ví dụ sai 1 chữ chính tả) | **NEAR** | `answer.near` |
| sai | **MISS** | `answer.miss` |

- **Không có cửa sổ thời gian**, không thưởng/phạt tốc độ (tránh khuyến khích đoán bừa). Nhãn "NHANH" chỉ là trang trí.
- Mỗi skin đặt tên riêng cho 5 judgement (`voice.judgement`) — ví dụ Paper "◎ / ○ / △ / gần / ✗", Phonk "PERFECT / NGON / ỔN / SUÝT / MISS", Lofi "Tuyệt / Ổn áp / Được nè / Gần rồi / Chưa đúng", Pixel "CRITICAL! / HIT / OK / GRAZE / MISS".

### 5.5 Điểm phiên kiểu Balatro (chip × mult) — **chỉ là điểm trình diễn**

`src/core/gamification/sessionScore.ts` (thuần) [R5 §4.1]:
- `chip` = base theo độ khó item (Band ≤5: 10, 6: 15, ≥7: 20) × hệ số judgement (P 1.0, G 0.8, Good 0.6, Near 0.3, Miss 0).
- `mult` = 1.0 + 0.25 × combo, trần 3.0; miss → 1.0.
- `sessionTarget` = số câu × 15 × 1.5 (mặc định); vượt lần đầu → `combo.milestone` đặc biệt "vượt mục tiêu".
- **Bất biến:** điểm này **không** ghi vào SRS/FSRS, Band ước lượng hay XP hiện có. XP vẫn tính như cũ (`src/core/gamification/xp.ts`). Điểm phiên chỉ lưu trong recap (`db.kv` lịch sử phiên, nếu cần) để so "kỷ lục".

### 5.6 Rank cuối phiên (`rank.ts`, thuần)

`acc` = trung bình trọng số judgement (P 1, G .85, Good .7, Near .35, Miss 0).

| Rank | Điều kiện | Ghi chú |
|---|---|---|
| SSS | acc ≥ 0.98, 0 MISS, ≥ 10 câu | hiếm, 1 lần takeover |
| SS | acc ≥ 0.95 | |
| S | acc ≥ 0.90 | shake được phép |
| A | ≥ 0.80 | |
| B | ≥ 0.65 | |
| C | ≥ 0.50 | |
| D | còn lại | **vẫn tích cực**: không có màn "FAIL" [R2 B2.3] |

Phiên < 5 câu: không hiện rank (chỉ hiện "Xong!").

---

## 6. Lớp ⑤b — Card Feel Kit (`src/design/card/`)

Áp dụng nguyên kiến trúc & 15 hành vi của `nghien-cuu/05-CARD-FEEL-BALATRO.md` §5. Tóm tắt bắt buộc:

1. **Tách lớp**: `CardSlot` (logic, focus, aria) › `CardMotion` (x/y/rotZ/scale đuổi theo slot) › `CardTilt` (rotX/rotY) › `CardIdle` (CSS keyframes) › `CardFace` (front/back, holo, glow chỉ opacity) + `CardShadow` riêng. **Mỗi lớp chỉ 1 transform.**
2. **Một ticker rAF chung** cho tilt/follow của thẻ "đang thức"; thẻ yên tự ngủ (ra khỏi ticker). `will-change` chỉ bật khi tương tác và gỡ sau ~300 ms.
3. **Mobile**: không hover → idle sway + touch-tilt khi giữ ngón (≤ 6°); cử chỉ dọc nhường cuộn (`touch-action: pan-y`). Gyroscope **tắt mặc định** (opt-in trong Cài đặt, xin quyền iOS trong 1 cú chạm).
4. Ngân sách: ≤ 1 thẻ holo, ≤ 6 thẻ idle cùng lúc, ≤ 1 flame canvas.
5. Bẫy Safari lật 3D: không đặt `opacity<1`/`filter`/`overflow`/`mix-blend-mode` lên phần tử `preserve-3d`; không `backdrop-filter` trên mặt thẻ (WebKit 249952) [R5 §3.3].
6. Primitive mới dùng kit: `GameCard` (thẻ chung), `ChoiceCard` (thẻ đáp án — thay `ChoiceButton` + 302 nút thô ở bề mặt nóng), `FlashCard` (lật/vuốt), `HubCard` (thẻ chế độ ở Hub, xếp quạt), `ResultCard`.

---

## 7. Lớp ⑥ — Sound kit

```ts
export interface SoundKit {
  bank: Record<string, { src: 'sprite' | 'synth'; ids?: string[]; synth?: string; gainDb: number }>;
  sprite?: string;               // vault/skins/<id>/sfx.m4a (+ .json map) — howler sprite, html5:false
  synthRecipes?: Record<string, SynthRecipe>; // WebAudio 0 KB (Phonk cowbell/808, Pixel ZzFX)
  bgm?: { playlist: string[]; beatgrid?: string; defaultOn: boolean; gainDbVsSfx: number };
  ambience?: { layers: { id: string; src: string; loopA: number; loopB: number }[] };
  scaleKey?: string;             // giọng ngũ cung của SFX (khớp key bài nếu có beat-grid)
}
```

- `src/core/audio/sfxBank.ts` (mới, thuần + test): round-robin không lặp liền kề, chọn biến thể, tính `rate` theo thang ngũ cung. Phát qua `sfxEngine` hiện có (chung `AudioContext`), **không** tạo AudioContext mới.
- SFX cũ 7 cue hệ thống (`record_start/stop`, `timeup`…) giữ `baseHowl` như D-AT-05.
- BGM dùng `bgmEngine.ts` hiện có; thêm `currentTrackMeta()` để Beat Clock đọc. Mặc định BGM **tắt** ở Listening/Speaking (ducking sẵn có), "vào hầm" −12 dB ở Reading/Writing (PC có thể thêm lowpass; iOS chỉ chỉnh âm lượng) [R2 F].
- BGM thấp hơn SFX đúng ~18 dB; sau 30 phút liên tục gợi ý hạ nhạc [R2 G].

### 7.1 Beat Clock (`src/core/audio/beatClock.ts`) — chỉ sống khi skin dùng (Phonk; Pixel tuỳ chọn)

Nguyên văn kiến trúc `[R2 D2]`, tóm tắt:
- Beat-grid tĩnh đo offline (`scripts/assets/beatgrid/`, Python `librosa`/`aubio`, chạy ngoài repo app) → `vault/skins/phonk/beatgrid.json` `{ track, bpm, offsetSec, feel: 'half'|'full', key, sections:[{fromBeat, energy:'intro'|'build'|'drop'|'break'}] }`.
- Đồng hồ: `audio.currentTime` (nguồn BGM thật) làm mượt bằng `performance.now()`; lệch > 30 ms → snap; trừ `latency = userOffset ?? ctx.outputLatency ?? 0`.
- **Không** AnalyserNode (iOS không có tín hiệu vì `bgmEngine` cấm `createMediaElementSource` trên iOS).
- PulseLayer: ≤ 4 phần tử, WAAPI `iterations: Infinity`, `duration = 2 × 60000/bpm` (nửa nốt), căn pha mỗi ô nhịp bằng `setTimeout` / sự kiện `timeupdate` (**cấm** chạy vòng `requestAnimationFrame` liên tục để qua ngưỡng `skin-perf` Hub rảnh ≤ 20 rAF/5s); **không** ghi `--beat` lên `:root` mỗi frame. <!-- peer-R1 -->
- FeedbackQuantizer: lớp 1 (hình + tiếng chạm transient) tức thì `0 ms`; chỉ âm đuôi nhạc cụ + tem hình ảnh accent mới dời vào lưới khi phách 1/8 kế tiếp cách ≤ `beatLen/8` (~47–54 ms ở 140–160 BPM) **và** `effectiveLatency ≤ 80 ms` (nếu tai nghe Bluetooth trễ cao → bỏ quantize âm thanh, chỉ quantize tem hình ảnh theo offset). <!-- peer-R1 -->
- Điều kiện chạy: `skin===phonk && bgm.playing && visible && juiceLevel!=='off' && !reducedMotion && !calm && setting!=='off'`; tự tắt khi `audio.paused` hoặc `currentTime` đứng yên > 500 ms.
- Cài đặt "Nhịp hình ảnh: Tự động / Lệch (−300…+100 ms) / Tắt" + tap-test 8 phách tuỳ chọn.

---

## 8. Lớp ⑦ — Game Shell & bố cục theo skin (cái làm nên "giống game")

Dữ liệu và a11y dùng chung; **hình dạng màn khác nhau theo skin** qua slot lazy.

| Màn | Khung chung (`src/design/shell/`) | Slot skin | Paper | Phonk | Lofi | Pixel |
|---|---|---|---|---|---|---|
| Vỏ app | `GameHud` thay sidebar thống kê: level + thanh XP, chuỗi ngày, điểm/rank phiên gần nhất, nút skin, nút âm | `HudSkin` | đầu tờ đề (mã đề, SBD, đồng hồ giám thị) | thanh tốc độ/tachometer nghiêng | kệ gỗ nhỏ: đồng hồ, cốc, cây | thanh HP/EXP 16-bit |
| Hôm nay | "Nhiệm vụ hôm nay": **1** nhiệm vụ chính to (1 CTA) + ≤ 3 nhiệm vụ phụ | `TodayLayout` | phiếu giao bài có checkbox tô chì | "SETLIST TỐI NAY" | sổ tay to-do trên bàn | bảng quest trong quán trọ |
| Sảnh (18 chế độ / 6 khu) | danh sách có thứ tự (semantic `<ol>`), lọc khu | `HubLayout` | **Mục lục đề thi** (Section 1–6, số trang, thời lượng) | **Track select** kiểu rhythm game (hàng chữ khổng lồ nghiêng, độ khó, thời lượng, preview pulse) | **Bàn học / kệ sách** (mỗi khu là một ngăn, thẻ là sách/sticky) | **World map** 6 vùng, đường nối, nút màn |
| Chọn chế độ | Sheet → thay bằng **thẻ lật/màn "chuẩn bị"** | `ModeIntro` | bìa đề với ô "Thời gian / Số câu" | "VÀO SỐ" + 2 thẻ chế độ | lá thư mở | hộp thoại NPC + 2 lựa chọn ▶ |
| Màn chơi | `PlayStage`: HUD trên (tiến độ, combo, đồng hồ), khung câu hỏi giữa, vùng đáp án, nền cảnh | `StageFrame` + `Backdrop` | tờ đề + phiếu trả lời cạnh nhau (desktop) / xếp chồng (mobile) | sân khấu tối, đường chéo, bộ đếm combo lớn | cửa sổ mưa + sổ tay | khung RPG, hộp thoại dưới |
| Kết quả | `ResultView` (dữ liệu từ `RecapScreen` hiện có) | `ResultView` | chấm bút đỏ từng dòng → **CON DẤU BAND** | màn rank rhythm game (đếm theo phách, slam rank) | polaroid kẹp dây đèn, mưa tạnh | "VICTORY" + EXP tally + level-up jingle |
| Lên level / mở khoá | overlay toàn màn ≤ 2.5 s, chạm để bỏ qua | `LevelUpView` | giấy chứng nhận rút khỏi phong bì | marquee "LÊN SỐ" | mở khoá đồ vật trong phòng | "LEVEL UP!" + hộp báu |
| Đổi skin | **SkinPicker toàn màn** kiểu chọn deck Balatro: 4 thẻ lớn tilt, xem trước 3 giây (âm + chuyển động), "Chọn sân này" | `SkinPreview` | — | — | — | — |
| Chuyển màn | `RouteTransition` (View Transitions API khi có — Safari 18+, fallback motion) | `routeStyle` | lật trang | slash chéo | dissolve mềm | iris/dither pixel |

Ràng buộc: 4 tab đáy mobile và hash route **giữ nguyên** (không vỡ e2e). Desktop sidebar có thể thành rail mảnh + `GameHud` trên đầu. Tap target ≥ 44 px (`qa:taps`). Mọi slot (`HubLayout`, `TodayLayout`, `ModeIntro`, `HudSkin`, `ResultView`) **phải bảo toàn các `data-testid` và heading ngữ nghĩa** mà 17 bộ E2E + `fold.mjs` đang kiểm (`hub-card-<id>`, `hub-mode-sheet`, `hub-launch-<id>-<mode>`, `hub-reverse-<id>`, `open-charms-sheet-btn`, `hub-open-vocab-studio`, `hub-band-gates`, `today-next-action`, `today-next-start`, `today-busy-toggle`, `today-keep-streak`, `today-four-strands`, `play-exit`, `play-level-chip`, `recap-xp-counter`), đồng thời đặt 4 thành phần thật của Hub (**Bộ Bùa Học Tập**, **Sổ từ & Phòng tập**, **4 Cổng Band Gate**, **nút Ngược**) vào đúng vật thể bản địa của từng skin (giữ **đúng 1 CTA chính** trên màn). <!-- peer-R1 -->

---

## 9. Di trú từ Atmosphere v2.1

1. `types.ts`: `AtmosphereId = 'standard' | 'phonk' | 'lofi' | 'pixel'`; bỏ `ocean`, `brainwave` khỏi `ATMOSPHERE_IDS`/`ATMOSPHERE_PRESETS`. Cập nhật đồng bộ mọi `Record<AtmosphereId, …>` và nhánh điều kiện trong `AmbientCanvas.tsx`, `AtmosphereBackdrop.tsx`, `AtmosphereDrawer.tsx`, `AtmospherePill.tsx`, `ThemeAccentIcon.tsx`, `AtmosphereProvider.tsx`, `sfx.ts` (`THEME_SYNTH_PROFILES`), `bgmEngine.ts` (`BGM_PLAYLISTS`, `AMBIENCE_TRACKS`), `emit.ts` (`ATMOSPHERE_PALETTE_TOKENS`), `SettingsScreen.tsx` ngay ở GS0 để `tsc --noEmit` đạt 0 lỗi. <!-- peer-R1 -->
2. Đọc pref cũ (`db.kv['atmosphere_prefs']`, `localStorage['lexicon:atmosphere']`): `ocean|brainwave → lofi`; `brainwave` → bật `focusNoise = true`. Viết test di trú.
3. `ambientSynth` (brown/pink/white noise) giữ lại thành tuỳ chọn **"Tiếng ồn tập trung"** dùng được ở mọi skin (0 KB). `beatMode` binaural giữ nhưng ẩn sau "Nâng cao".
4. `public/theme-boot.js`: danh sách id mới + `bgMap` mới.
5. `scripts/qa/contrast.mjs`: danh sách mặc định `dark,light,exam,standard,phonk,lofi,pixel` (+ kiểm cặp `--color-reading-ink` trên `--color-reading-bg` ≥ 12:1, 4 màu judgement trên surface ≥ 4.5:1, và riêng Lofi kiểm thêm `--color-text-on-scene` / `--color-judge-*-on-scene` trên `--color-scene-bg` & `--color-scene-1`). <!-- peer-R1 -->
6. Xoá CSS `.atmosphere-mesh-ocean/brainwave`, asset `ocean*`/`brainwave*` khỏi manifest (giữ file trên ổ, không xoá).
7. Unit test & E2E: sửa các test còn nhắc `ocean`/`brainwave` (`src/design/atmosphere/atmosphere.test.tsx`, `fxTier.test.ts`, `sfx.test.ts`, `bgmEngine.test.ts`, `ambientSynth.test.ts`).
8. `AtmosphereDrawer` còn giữ phần nhạc/âm/hẹn giờ; phần chọn không gian chuyển sang `SkinPicker`.
9. `vite.config.ts` & `src/design/atmosphere/cache.ts`: thêm chunk `src/skins/<id>/**`, `SkinPicker`, `RainWindow` vào `LAZY_CHUNK_GLOBS` + regex `lexicon-chunks`; thêm 2 Workbox runtime cache `lexicon-skin-assets` (`/vault/skins/.*\.(webp|png|svg|json|m4a)$`) và `lexicon-skin-fonts` (`/vault/skins/.*/fonts/.*\.woff2$` — nếu đặt font ở `public/fonts/skins/` thì bắt buộc thêm `'fonts/skins/**'` vào `globIgnores`); cập nhật `clearAtmosphereCache()` xoá được cache của các skin không đang chọn khi đầy quota. <!-- peer-R1 -->

---

## 10. Di trú lời gọi phản hồi trong game (codemod)

`scripts/codemod/juice-migrate.mjs` (Node, chạy 1 lần, có `--dry` in diff):

| Lời gọi cũ | Thay bằng |
|---|---|
| `playSfx('tap')` / `playFoley('keycap')` | `juice('ui.tap', { anchor })` (nếu không có anchor thì bỏ ctx) |
| `playSfx('correct')` (+ `emit(...)`, `haptic('correct')`, `numberPop(...)` cùng khối) | `reportAnswer(...)` nếu game có đủ dữ liệu attempt/hint; tối thiểu `juice('answer.perfect', { anchor, combo })` |
| `playSfx('wrong')` (+ `haptic('wrong')`, `screenPunch(el, {mode:'wrong-card'})`) | `juice('answer.miss', { anchor })` |
| `playSfx('flip'|'page')` / `playFoley('pageTurn')` | `juice('card.flip')` |
| `playSfx('streak'|'combo')` (+ `emit(...)`) | `juice('combo.milestone', { combo })` |
| `playSfx('highlight'|'reveal')` | `juice('answer.reveal', { anchor })` |
| `playSfx('tick')` | `juice('timer.warn')` |
| `screenPunch(el, {mode:'boss'})` | `juice('boss.hit', { anchor: el })` |
| `celebrate(...)` | `juice('session.end' \| 'level.up', …)` theo ngữ cảnh |

- Codemod chỉ đổi lời gọi rõ ràng; chỗ mơ hồ ghi vào `docs/skin-studio/bao-cao/CODEMOD-TODO.md` để worker xử lý tay. Lưu ý giữ tương thích spy của `e2e/juice.spec.ts` (`execute.ts` phát SFX qua `sfxEngine` — kể cả synth/ZzFX đi qua hook của `sfxEngine` — và hạt qua `fxCanvas` để các bài E2E juice hiện có đọc được kênh phản hồi). <!-- peer-R1 -->
- Cổng `qa:juice` (mới): đếm `playSfx(|playFoley(|sfxEngine\.play(|emit(|clearFxCanvas(|haptic(|numberPop(|screenPunch(|celebrate(` trong `src/games/**` + `src/features/**` → **0** (trừ allowlist hệ thống: `record_start/stop`/`recordStart/Stop`, `countdownEnd/timeup` trong Speaking/Exam). <!-- peer-R1 -->

---

## 11. Hiệu năng — kiến trúc tải

| Thứ | Nạp lúc nào | Ngân sách |
|---|---|---|
| Token màu/hình khối phẳng 4 skin + `standard/skin.css` | bundle chính (CSS) | ≤ **6 KB gzip** (còn `phonk/lofi/pixel/skin.css` nạp lười cùng `src/skins/<id>/index.ts`, tổng cả 4 `skin.css` ≤ **14 KB gzip** — tránh rò chuỗi `'pixelated'` vào `entryCss` của `size-budget.mjs`) <!-- peer-R1 --> |
| `src/skins/<id>/index.ts` + slots | `import()` khi skin được chọn (prefetch khi hover thẻ ở SkinPicker) | mỗi skin ≤ **30 KB gzip** JS |
| Juice Bus + Card Feel Kit + judgement/score/rank | bundle chính | ≤ **12 KB gzip** tổng |
| Font skin | `FontFace` khi chọn skin, cache runtime | ≤ 160 KB / skin |
| Ảnh cảnh/texture/sprite | R2 `/vault/skins/<id>/…`, lazy, `img.decode()` trước khi hiện | ≤ **450 KB** first-load / skin (không tính BGM) |
| SFX sprite | R2, lazy khi chọn skin; synth 0 KB làm fallback | ≤ 400 KB (Paper) / 600 KB (Lofi) / 300 KB (Phonk, có synth) / 50 KB (Pixel, ZzFX) |
| BGM | stream từ R2 qua `bgmEngine` | như D-AT-03 |
| PWA precache | **không đổi trần** | ≤ 1.500 KiB (hiện 1.354,61 KiB) |

Vòng lặp chạy liên tục tối đa khi rảnh: 1 canvas cảnh (Lofi mưa ≤ 30 fps, cắt theo khung cửa sổ) + ≤ 4 animation CSS/WAAPI vô hạn. Mọi loop dừng khi `document.hidden`, ngoài viewport, `juiceLevel` ≠ `full`, hoặc Governor `fxTier` hạ cấp.
