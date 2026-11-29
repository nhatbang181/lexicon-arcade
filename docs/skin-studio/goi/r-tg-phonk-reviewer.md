# GÓI NGỮ CẢNH SKIN STUDIO · r-tg-phonk · reviewer

> Tạo bởi `docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs` từ commit `599741a` + **5 file tài liệu chưa commit** lúc 2026-11-28T06:59:38.406Z. **Đừng sửa tay**: chạy lại script.
> Reviewer: gói không chứa điểm hay báo cáo của lượt review trước (chấm mù theo 09 §4).

## Phạm vi của task

### r-tg-<skin> (SK-T) — chỉ `src/skins/<id>/skin.css`, `src/skins/<id>/sandbox/**` (DEV-only), `scripts/taste/record-sandbox.mjs` (Playwright + MediaRecorder + ffmpeg; tạo ở r-tg-paper, các skin sau dùng lại không sửa), `docs/skin-studio/bao-cao/TASTE-GATE-<skin>.md` + thư mục ảnh/video `docs/skin-studio/bao-cao/taste/<skin>/` (video có thể để ngoài Git ở `D:\English-assets\skins\taste\<skin>\` nếu > 5 MB). Chuyển động demo bằng WAAPI theo tham số `02` §4/§6; xuất `parity-spec.json` + video `.mp4` có tiếng (`10-TASTE-GATE` §2). **Cấm** sửa `tokens.css` (xin nhạc trưởng nếu cần đổi hex), `src/design/**`, `src/app/**`. <!-- lead-R1 -->

**Dòng cây luồng (§2):**
- | SK-T (Taste Gate) | `D:\English-wt\SK-T` | `feat/skin-taste` | 5480 | 4480 (quay video sandbox) | r-tg-paper, r-tg-phonk, r-tg-lofi, r-tg-pixel (tuần tự, mỗi lúc 1 skin) | <!-- lead-R1 -->
- r-tg-phonk       sandbox DEV Phonk (7 khung, có nhạc + beat-grid thật)       → gemini-4-carbon-high (thiết kế)

---
<!-- nguồn: docs/skin-studio/peer/LEAD-R1-DOI-CHIEU.md §1 · lý do: đối chiếu chuẩn lead-R1 -->
## 1. Khẳng định của peer — kiểm chứng
| Khẳng định | Kiểm bằng | Kết quả |
|---|---|---|
| Đổi `AtmosphereId` gãy `tsc` (Record ở bgmEngine/types…) | `grep "Record<AtmosphereId"` → `bgmEngine.ts:78,108`, `types.ts:62` | **Đúng** → nhận `s0-pre` + mở quyền file |
| `vite.config.ts` precache `**/*.{js,css,…,woff2}` | `vite.config.ts:118` | **Đúng** → nhận runtime cache `lexicon-skin-*`, font trên R2 |
| `size-budget.mjs` cấm `'pixelated'` trong entry CSS | `size-budget.mjs:66` | **Đúng** → nhận lazy `pixel/skin.css` |
| `fold.mjs` `cardTop ≤ 80px` | `fold.mjs:19` | **Đúng** → nhận Lofi lồng cảnh vào HUD 56px |
| `motion.spec.ts` bắt mọi `transform ≠ none` khi reduced-motion | `e2e/motion.spec.ts:46` | **Đúng** → nhận reset transform tĩnh |
| `contrast.mjs` kiểm viền ≥ 3.0 trên mọi surface | `contrast.mjs:69` | **Đúng** → nhận tách `--color-border-subtle` |
| Game còn gọi `emit(`, `clearFxCanvas(` | grep: 30 + 4 lời gọi | **Đúng** → nhận mở rộng `qa:juice` (`playFoley/sfxEngine.play` trong game = 0, giữ trong regex cho an toàn) |
| `e2e/juice.spec.ts` spy `sfxEngine.play` | `juice.spec.ts:127-131` | **Đúng** → nhận "execute đi qua sfxEngine" |
| Playwright `recordVideo` không có tiếng | tài liệu Playwright | **Đúng** → nhận MediaRecorder + ffmpeg |
| **Ark/Fusion Pixel 12px chỉ 1/256 glyph Việt** | lead đọc `raw.githubusercontent.com/TakWolf/{ark,fusion}-pixel-font/master/docs/info-12px-proportional.md` (2026.11.10) | **SAI** — *Latin Extended Additional 256/256 (100%)*. Rủi ro thật: *Latin Ext-B 127/208* (Ơ/Ư) → kiểm `cmap` ở GS1. Đã khôi phục Ark Pixel làm font dialog chính, Handjet dự phòng |
| Pixel `--color-wrong #ff7788` ≥ 5.0:1 trên `surface-2` | lead tính WCAG | **SAI** — 4.45:1 (trượt) → đổi `#ff95a3` (5.44) |
| Paper `--color-text-faint #62666D` ≥ 5.1:1 trên bàn | lead tính WCAG | **Lệch** — 4.51:1 (sát ngưỡng) → đổi `#5A5E65` (5.09) |
| Các cặp còn lại (Phonk border 3.47, Lofi text/s2 9.58, Pixel faint 5.00, Pixel speaking 4.84…) | lead tính WCAG | Đạt ≥ ngưỡng (số peer ghi hơi cao hơn thực tế; `qa:contrast` ở GS0 là trọng tài cuối, gồm cả chip `mix16`) |

---
<!-- nguồn: docs/skin-studio/08-LUAT-BAY-CONG-DO.md §1 · lý do: bất biến cứng INV-SK -->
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

---
<!-- nguồn: docs/skin-studio/08-LUAT-BAY-CONG-DO.md §4 · lý do: cổng đo GS* -->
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

---
<!-- nguồn: docs/skin-studio/08-LUAT-BAY-CONG-DO.md §2 · lý do: anti-pattern reviewer -->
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

---
<!-- nguồn: docs/skin-studio/10-TASTE-GATE.md §3 · lý do: rubric reviewer -->
## 3. Rubric (10 điểm; đạt ≥ 8.5 với cả 2 reviewer, và 0 mục "slop")

| Trục | Điểm | Câu hỏi chấm (có/không + bằng chứng khung #) |
|---|---:|---|
| Bản sắc | 2.0 | Che logo đi vẫn đoán đúng skin? Hub khác hẳn 3 skin kia? Có đúng **1 điểm nhớ** (§1 mỗi skin) và nó mạnh nhất? |
| Game feel | 2.5 | Tap có phản hồi khung đầu? Perfect/miss khác rõ về cường độ? Combo leo thang có trần? Kết quả có khoảnh khắc "đã"? Nghe âm thấy "nhạc cụ" chứ không "beep"? |
| Card feel | 1.5 | Thẻ có idle/tilt/select/deal/fly-out đúng tham số? Không giật, không nhoè (Pixel), lật không lộ mặt sau? |
| Đọc được | 1.5 | Khung 5 tĩnh hoàn toàn? Chữ Việt đúng font, không dấu "rơi"? Tương phản đạt? |
| Chống slop | 1.5 | 0 dấu hiệu AI theo `frontend-design` (card grid đều, eyebrow in hoa, gradient wash, `→` mọi nút) + 5 kiểm slop ảnh `07` §5 |
| Tiết chế | 1.0 | Không quá tay (Kao 2020): sự kiện lặp ≤ 3 kênh; không flash > 3/s; không đỏ bão hoà; có thể học 45 phút? |

**Mục "slop" (bất kỳ 1 cái → trượt dù điểm cao):** chữ giả trong ảnh; skin trông như skin khác đổi màu; lưới card bo đều ở Hub; ảnh nhiều phong cách lẫn lộn; font rơi sang font hệ thống.

**So sánh cạnh tham chiếu (bắt buộc):** reviewer đặt ảnh khung 4/6 cạnh 2 ảnh tham chiếu của skin (Paper: phiếu IELTS + Papers, Please; Phonk: Persona 5 + Magic Tiles 3; Lofi: Lofi Girl + Coffee Talk; Pixel: Pokémon Gen 3 + Stardew) và ghi 1 câu "kém hơn tham chiếu ở đâu".

---
<!-- nguồn: docs/skin-studio/04-SKIN-PHONK.md (cả file) · lý do: tài liệu skin r-tg-phonk -->
# 04 · SKIN PHONK — "Phonk" (làm lại hoàn toàn)

> Nguồn: `nghien-cuu/02-PHONK.md` (gọi tắt [K]), mục B2 Amanote/rhythm game; `05-CARD-FEEL-BALATRO.md` §5.7; `01-GAME-FEEL` F2.
> Id: `phonk`. Bỏ hẳn "nền tím + viền neon trên lưới card SaaS" của v2.1.

## 1. Câu định vị & điểm nhớ

*"Đêm, đường cao tốc ướt, đèn hậu đỏ. Bass 808 dội, cowbell gõ. Mỗi câu đúng là một cú vào cua — tem PERFECT đập xuống đúng phách."*

- **Điểm nhớ duy nhất:** **mọi thứ khớp nhịp** — tem judgement, bộ đếm combo, màn rank đều rơi đúng phách của bài đang phát (như Hi-Fi Rush / game nhịp **Amanotes**), nhưng **người học không bao giờ bị bắt trả lời theo nhịp**.
- Tham chiếu: Persona 5 (một màu thương hiệu, đường chéo, chữ cắt dán, All-Out Attack), Hi-Fi Rush (animation nội suy rơi đúng phách, không khoá input), Devil May Cry 5 (rank D→SSS leo trên HUD), Need for Speed Unbound (graffiti chỉ bật khi đổi trạng thái), Jet Set Radio (stencil, bóng cứng cel), **Amanotes (*Magic Tiles 3* / *Tiles Hop*: sóng xung kích toả từ điểm chạm, vạch lane phát sáng), *UNBEATABLE [white label]*, *Muse Dash*, *Vivid/Stasis*, *Neon White*, Beatstar, osu! kiai, Tetris Effect** (judgement, combo, pulse theo đoạn drop, SFX cùng key bài) [K §B, B2]. <!-- peer-R1 -->

## 2. Bảng màu (khối `:root[data-atmosphere="phonk"]`) [K A4]

| Token | Hex | Vai trò | Tương phản |
|---|---|---|---|
| `--color-bg` | `#0B0A0E` | đen nhựa đường | — |
| `--color-surface` | `#17141C` | thẻ | — |
| `--color-surface-2` | `#221E29` | nổi, input | — |
| `--color-text` | `#F2EDE4` | trắng xương | 16.93 / 15.62 / 14.01 |
| `--color-text-dim` | `#A59DAE` | chữ phụ | 7.55 |
| `--color-text-faint` | `#92899C` | chú thích phụ (≥ 4.5:1 trên `surface-2`) | ≥ 5.2 |
| `--color-border` | `#787086` | viền tương tác (`contrast.mjs` ≥ 3.0:1 trên cả 3 nền) | ≥ 3.3 |
| `--color-border-strong` = `--color-chrome` | `#C9CCD3` | viền kim loại, icon | 12.28 |
| `--color-border-subtle` | `#312B3B` | đường chia chìm | trang trí |
| `--color-brand` | `#FF2E4D` | đỏ đèn hậu: combo, đường chéo, thương hiệu | 5.40 trên bg (chữ lớn); **chữ trên nền đỏ phải là đen** (5.16) |
| `--color-brand-deep` | `#C8102E` | mảng trang trí đỏ sâu (không dùng làm `--btn-accent` chung vì `on-accent` là đen) | — |
| `--color-on-accent` | `#0B0A0E` | chữ đen nhựa đường trên mọi nút/nhãn màu sáng | ≥ 5.1 |
| `--color-judge-perfect` = `--color-correct` | `#B8FF2C` | chanh axit | 16.33 |
| `--color-judge-miss` = `--color-wrong` | `#FFB020` | hổ phách đèn natri (sai **không** đỏ) | 10.79 |
| `--color-partial` | `#FFD166` | gần đúng (`SUÝT`) | ≥ 12.0 |
| `--color-info` / `-listening` | `#4CE0FF` / `#38BDF8` | thông tin, vòng focus, Listening | ≥ 9.0 |
| `--color-vocab` / `-reading` / `-writing` / `-speaking` / `-exam` | `#C49BFF` / `#7DFF6B` / `#FFB020` / `#FF5C77` / `#C9CCD3` | 6 kỹ năng (đạt ≥ 4.5:1 trên `surface-2`, `mix16`, và với `on-accent` `#0B0A0E`) | ≥ 5.1 |
| `--color-accent-2` | `#9B6BFF` | tím đêm — chỉ điểm | 5.58 |
| `--color-reading-bg` / `-ink` | `#15131A` / `#E6E0D6` | "vào hầm" | 14.03 | <!-- peer-R1 -->

Luật màu: **70% đen / 20% trắng xương / ≤ 10% đỏ** — đỏ hiếm nên khi xuất hiện là có sự kiện (Persona 5). Không dùng màu một mình: đúng = chanh + ✓ + âm lên; sai = hổ phách + gạch chéo + âm xuống. Không bao giờ đẩy đỏ về `#FF0000` (đỏ bão hoà = rủi ro động kinh WCAG 2.3.1).

## 3. Chữ [K E1]
| Vai trò | Font (có `vietnamese`) |
|---|---|
| `--font-display` (số combo, tiêu đề, rank) | **Anton** (+ Big Shoulders Display variable để animate độ đậm theo combo) |
| `--font-ui` (HUD, nhãn nén) | **Saira Extra Condensed** / Barlow Condensed |
| `--font-body` (đọc dài, câu hỏi) | **Be Vietnam Pro** 17–18px, chữ thường, không nghiêng |
| `--font-deco` (tem chữ Nhật, rank gothic) | **Dela Gothic One** (chỉ subset `text=ドリフト全開次へ完璧連続` ~3 KB cho tem chữ Nhật `--font-jp-stamp`; **không** gán subset này cho chữ Việt) · **Grenze Gotisch** (chỉ chữ rank, nạp lười) <!-- peer-R1 --> |
| **Cấm** | Bebas Neue, Teko, Archivo Black, Staatliches, Orbitron, Russo One (không có tiếng Việt) |

Chữ Nhật (ドリフト, 全開, 次へ, 完璧, 連続) **chỉ trang trí**, mờ 8–20%, không mang nghĩa nội dung. Cắt dán ransom-note chỉ cho 1–3 từ tiêu đề/tem.

## 4. Vật liệu, hình khối, chuyển động
- Góc 0; khối vát bằng `clip-path: polygon()`; viền 2px; **bóng cứng** `4px 4px 0` (ấn → `1px 1px 0`, cảm giác "đạp phanh"). Khi `[data-reduced-motion="true"]`, mọi độ nghiêng tĩnh (`skew`/`rotate` −8°) trả về `transform: none` để qua `e2e/motion.spec.ts`. <!-- peer-R1 -->
- Texture: grain PNG 256px tĩnh (đổi `background-position` theo `steps` 8–12 fps **chỉ** ở Hub/kết quả bằng `transform: translate3d()` trên lớp phủ dư viền — không animate trực tiếp `background-position` theo AP-10), halftone PNG tile 64–128px opacity .06–.12, scanline `repeating-linear-gradient` .04. **Cấm** `feTurbulence`, `backdrop-filter`, `mix-blend-mode` vùng lớn. <!-- peer-R1 -->
- `MotionGrammar`: `punch {1100,16}`, `tiltMax 13°` (Hub 16°), idle ±4° chu kỳ 4 s (bám BPM khi có nhạc), flip 300 ms + 2 bản sao mờ (motion blur giả), deal-in lao từ ngoài vào có skid, `routeStyle: 'slash'`, `motion-scale 0.85`, shake ≤ 4 px (Governor G5).
- Thiết kế **pose-to-pose** (nhảy khung có chủ ý như P5) để vẫn đẹp ở 30 fps Low Power Mode.

## 5. Bố cục theo màn
| Màn | Phonk làm gì |
|---|---|
| HUD | Tachometer nghiêng: level + vòng XP như kim đồng hồ tốc độ; chuỗi ngày; nút nhạc hiện tên bài + "nhịp 140" nhỏ |
| Hôm nay | **"SETLIST TỐI NAY"**: nhiệm vụ chính là hàng chữ khổng lồ nghiêng −8° có duy nhất 1 CTA chính "VÀO SỐ"; nhiệm vụ phụ là track nhỏ bên dưới |
| Sảnh | **Track select kiểu rhythm game**: danh sách hàng chữ Anton lớn nghiêng, mỗi chế độ = 1 "track" (tên, độ khó ★, thời lượng, nhãn `REMIX/NGƯỢC` cho L1/R1–R3/S1); hàng đang chọn nền trắng chữ đen, viền răng cưa clip-path, vạch sóng nhạc nhỏ bên mép nhún theo nửa nốt khi nhạc chạy (1 CTA chính `VÀO SỐ`); thanh trên "GARAGE" chứa **4 Cổng Band Gate**, ngăn **Độ xe (Bộ Bùa)** và **Kho từ**. **Không card.** <!-- peer-R1 --> |
| Chọn chế độ | Slash vào, 2 thẻ chế độ (Luyện / Tốc độ) nghiêng như bìa đĩa, nút "VÀO SỐ" |
| Màn chơi | Sân khấu tối; đường chéo đỏ trang trí ở rìa (≤ 15% mỗi bên); khung câu hỏi phẳng `--color-surface` **không nghiêng** (`cardTop ≤ 80px` trên `375×667`); bộ đếm combo lớn góc phải trên; thanh tiến độ dạng vạch đường |
| Kết quả | **Màn rank rhythm game**: màn đen + slash đỏ → các chỉ số (độ chính xác %, combo dài nhất, thời gian, XP) đếm lên, mỗi chỉ số dừng đúng 1 phách → chữ rank slam ở phách 1 ô nhịp kế → 3 sao mục tiêu bật theo phách. Chạm để bỏ qua mọi bước |
| Lên level | Takeover: marquee outline "LÊN SỐ — LEVEL 7 — LÊN SỐ —" (`translateX`), số level slam, silhouette xe drift lướt 1 lần, tem 全開 |
| Preview (SkinPicker) | 3 giây: slash, tem PERFECT, cowbell 2 nốt |

## 6. Ngữ pháp sự kiện [K §F]
Quy ước: **L1** = phản hồi tức thì (< 16 ms, không quantize). **ACC** = accent, dời vào lưới 1/8 phách nếu Beat Clock đang chạy và phách kế ≤ `beatLen/8`. **RM** = bản `juiceLevel: light`.

| Sự kiện | Hình (L1 → ACC) | Âm | Thời lượng | RM |
|---|---|---|---|---|
| `route.*` | slash 2 lớp (đỏ → đen) chéo −12°; tem 次へ lóe 80 ms (.2); nội dung mới trượt 24px; điểm phủ kín rơi vào phách nếu kịp | whoosh ngược + kick 808 tổng hợp ở điểm phủ (−8 dB) | 320 ms (co 280–420) | crossfade 150 ms, im |
| `ui.tap` | `scale .96` + bóng `4px→1px` + tia vạch sáng ngắn toả từ toạ độ chạm (`pointerdown` kiểu *Magic Tiles 3*) | tick 808 hi-pass −14 dB, `0 ms` không quantize | 90 ms | giữ nguyên (bỏ tia) |
| `answer.perfect/great/good` | L1: viền chanh + ✓ + vạch xung kích ngang qua thẻ đáp án. ACC: tem "PERFECT"/"NGON"/"ỔN" slam (scale 1.4→1, rotate −6°, bóng đỏ cứng); burst halftone 12–24 hạt; 完璧 mờ 10% sau tem | L1 (`0 ms`): tiếng snap cơ học tức thì; ACC: cowbell 808 tổng hợp, pitch = bậc ngũ cung theo combo **theo key bài**, chỉ quantize lên lưới 1/16 khi `effectiveLatency ≤ 80 ms` (tránh trễ tay trên Bluetooth); −6 dB <!-- peer-R1 --> | 240 ms | ✓ + màu + âm, không hạt/xoay |
| `answer.near` | viền hổ phách nhạt + tem "SUÝT" nhỏ | cowbell nốt lơ lửng | 220 ms | màu |
| `answer.miss` | L1: viền hổ phách + gạch chéo + **đáp án đúng hiện bình tĩnh**. ACC: glitch chữ tem 2 nhịp (`text-shadow` đỏ/xanh ±2px) 120 ms. **Không rung màn, không đỏ toàn màn** | 808 "bwomp" trượt xuống quãng 4, −10 dB | 200 ms | viền + ký hiệu + âm nhẹ |
| `combo.milestone` 3 | bộ đếm `x3` xuất hiện (Anton, −8°), thở theo nửa nốt (scale 1→1.04) | + hi-hat tổng hợp | — | số tĩnh |
| `combo.milestone` 5 | vệt lốp SVG sau bộ đếm (dashoffset 400 ms); speedlines canvas 12 đường ở rìa (.15); nền sang mood `build` (hổ phách) | cowbell 2 nốt | 400 ms | bỏ speedlines |
| `combo.milestone` 10 "DRIFT MODE" | **1 lần**: dải đỏ chéo quét ngang (All-Out), "DRIFT!" + ドリフト; rung 4px 200 ms; sau đó vignette đỏ thở theo nửa nốt (opacity ≤ .18) khi combo còn giữ | riser 1 ô nhịp → kick + cowbell phách 1 | 900 ms | fade, không rung/vignette |
| `combo.milestone` 20+ | chỉ tem nhỏ + tăng `font-weight` Big Shoulders — **không leo cường độ** | cowbell octave cao | 300 ms | số |
| `combo.break` | "tape-stop": số combo co .8, desaturate, rơi 8px | tape-stop pitch-down 150 ms −14 dB | 300 ms | fade |
| `session.end/rank` | như §5 Kết quả; rank S+ thêm burst + split đỏ-đen kiểu comic panel + tagline | mỗi chỉ số 1 tick; rank = kick + cowbell + crash; S+ thêm riser | 2.5–4 s theo BPM | hiện tĩnh, 1 tiếng |
| `level.up` | như §5 | riser → drop 808 | 1.6–2.4 s | thẻ tĩnh |
| `calm.enter` ("vào hầm") | nền mờ về `--color-reading-bg`, tắt grain/halftone/pulse/speedlines, chỉ 1 chấm tachometer tĩnh ở góc | BGM −12 dB trong 1 ô nhịp (PC thêm lowpass 600 Hz "nghe từ trong xe"; iOS chỉ âm lượng) | 600 ms | đã tĩnh |
| `calm.exit` | slash nhẹ, nhịp bật lại ở phách 1 ô nhịp kế | BGM về mức cũ | 1 ô nhịp | fade |

Luật riêng: một sự kiện lớn mỗi lần (x10 trùng câu cuối → gộp vào màn rank); đáp án và câu hỏi **không bao giờ** bị che/nghiêng/glitch — hiệu ứng chỉ ở vỏ.

## 7. Âm thanh & nhạc
- **SFX tổng hợp 0 KB** trong `synthRecipes`: cowbell 808 (2 sóng vuông 800 + 540 Hz → bandpass ~800 Hz → envelope + WaveShaper nhẹ), kick/808 từ oscillator, hi-hat noise, tape-stop. Lowpass cowbell ~4 kHz (bớt chói 2–5 kHz).
- Sprite bổ sung (≤ 300 KB): whoosh, riser 1 ô nhịp, crash ngắn, scratch — Freesound CC0 (mở từng trang kiểm license; "Phonk Cowbell 1 A" #849607 đã xác nhận CC0) hoặc Sonniss.
- **BGM:** 8 bài `phonk-1..8.m4a` hiện có — **bắt buộc ghi lại nguồn + license** trước khi dùng (GS1). Bổ sung từ Pixabay Music (không cần ghi công, cấm phân phối file rời, coi chừng sample bên thứ ba) và FMA "Conceited" – Beat Mekanik (CC BY 4.0, ghi công). 0 vocal/vocal chop. 130–160 BPM, cảm giác half-time.
- **Beat-grid** mỗi bài (offline, `02-KIEN-TRUC` §7.1): `bpm, offsetSec, feel, key, sections[]`. Nghe kiểm lại bằng metronome (phonk hay bị đo nhầm ×2/÷2).
- Mức: BGM thấp hơn SFX đúng ~18 dB; sau 30 phút gợi ý "đổi số" (hạ 3 dB hoặc bài chậm hơn).

## 8. VFX
| Motif | Làm bằng |
|---|---|
| Đường chéo/slash | `clip-path: polygon()` 1–2 lớp phẳng |
| Halftone burst | canvas hiện có, sprite chấm tròn, 12–24 hạt |
| Speedlines | canvas, 12–24 đường ở rìa, chỉ khi combo ≥ 5 |
| Vệt lốp | SVG path + `stroke-dashoffset` 1 lần |
| RGB split | 2 `text-shadow` lệch ±2px, chỉ trên tem ngắn |
| Đèn hậu | 2 dải đỏ bo tròn, glow bằng `box-shadow` nhỏ tĩnh |
| Xe drift | silhouette SVG 1 màu tự vẽ, chỉ level-up/rank |
| Pulse | ≤ 4 phần tử WAAPI theo **nửa nốt**, biên độ sáng < 10% |
| **Không** dùng | đầu lâu (template TikTok, không phải gốc văn hoá), video, GIF, blur filter, blend vùng lớn |

## 9. Asset cần làm
| Asset | Spec | Cách có |
|---|---|---|
| grain + halftone + scanline | PNG tile tĩnh ≤ 15 KB mỗi cái | tự sinh (script canvas → PNG) |
| tem chữ (PERFECT/NGON/ỔN/SUÝT/MISS/DRIFT!) | render bằng font + CSS (không ảnh) | 0 KB |
| silhouette xe drift, vệt lốp, đèn hậu | SVG ≤ 6 KB | tự vẽ |
| font Nhật subset | `text=ドリフト全開次へ完璧連続` từ Google Fonts → self-host | vài KB |
| beatgrid.json | ≤ 1 KB/bài | script offline |

## 10. Giọng chữ
- Ngắn, gắt vừa phải, chen chữ xe/đường: "VÀO SỐ", "NHẢ PHANH", "DRIFT!", "FULL GA", "QUA CUA". **Không** dọa nạt, không bạo lực, không IN HOA cả câu dài (chỉ tem 1–2 từ).
- Judgement: PERFECT / NGON / ỔN / SUÝT / MISS.
- Rank (DMC kiểu Việt): D "Đang Nổ Máy", C "Chạy Êm", B "Bốc", A "Áp Sát", S "Siêu", SS "Siêu Sạch", SSS "Sấm Sét".

## 11. Calm zone & thi
- Reading/Writing: "vào hầm" (§6). Listening/Speaking: BGM dừng (ducking sẵn có), SFX = 0 khi audio học/mic.
- `examLock`/timed: tắt quantize, tắt takeover, chỉ giữ L1.
- Cài đặt riêng: "Nhịp hình ảnh: Tự động / Lệch (ms) / Tắt" + tap-test 8 phách; nhắc Bluetooth trễ 150–250 ms.

## 12. Kiểm "AI slop" riêng cho Phonk
- [ ] Không còn nền tím + viền neon + card bo góc ở bất kỳ màn nào.
- [ ] Đỏ chiếm ≤ 10% diện tích khi rảnh (đo bằng ảnh chụp, đếm pixel).
- [ ] Sảnh là danh sách chữ khổng lồ, không phải lưới card.
- [ ] Bật nhạc: tem PERFECT và rank rơi đúng phách (quay video 60 fps, lệch ≤ 1 khung so với kick khi `latency` đã chỉnh).
- [ ] Tắt nhạc: skin vẫn "mạnh" nhờ hình (không phụ thuộc âm).

---
<!-- nguồn: docs/skin-studio/10-TASTE-GATE.md (cả file) · lý do: taste gate r-tg-phonk -->
# 10 · TASTE GATE — Prototype trước, Bang duyệt, rồi mới tích hợp

> Lý do tồn tại: Atmosphere v2.1 qua hết cổng kỹ thuật GA0–GA3 nhưng Bang vẫn chê "quá AI, không giống game". Cổng kỹ thuật không đo thẩm mỹ. File này là cổng thẩm mỹ.

## 1. Prototype gồm gì (mỗi skin)
**Sandbox trong repo, chỉ có ở DEV** (lead chốt sau peer-R1, hướng H2c — chống lệch "đẹp trên prototype, xấu khi vào app"): route `#/dev/skin-sandbox/:skin` đăng ký theo đúng mẫu X6 ở `src/app/routes.tsx:63-71` (`import.meta.env.DEV ? lazy(...) : null`, bản build không chứa). Sandbox dùng **chính** `src/design/tokens.css` + `src/skins/<id>/skin.css` + font/asset thật; chuyển động demo viết bằng WAAPI thuần trong `src/skins/<id>/sandbox/**` (không phụ thuộc Juice Bus/Card Kit chưa xây). **Cấu trúc DOM + `data-ui` của sandbox là hợp đồng**: slot React ở Chặng 5/6 phải giữ đúng cây này. Một trang, chuyển giữa **7 khung** bằng phím 1–7 hoặc thanh nhỏ dưới đáy (ẩn khi quay video): <!-- lead-R1 -->

| # | Khung | Phải thấy |
|---|---|---|
| 1 | Hôm nay | 1 nhiệm vụ chính (1 CTA) + 2 phụ, HUD skin |
| 2 | Sảnh | bố cục riêng của skin (mục lục / tracklist / kệ sách / world map) với 6 khu, đủ 18 chế độ tên thật từ `src/games/registry` + vị trí bản địa cho **4 Cổng Band Gate**, **Bộ Bùa Học Tập**, **Sổ từ** và nhãn **Ngược** (giữ đúng 1 CTA chính) <!-- peer-R1 --> |
| 3 | Chọn chế độ | ModeIntro của skin |
| 4 | Câu hỏi trắc nghiệm & nhập từ (V1/R1) | thanh HUD 56px trên đầu (`cardTop ≤ 80px` ở `375×667`) + 4 thẻ đáp án (có ít nhất 1 câu đáp án dài 3 dòng ~160 ký tự + trạng thái `AnswerInput` để kiểm không vỡ bố cục thật): idle → hover/touch-tilt → select → **perfect** → câu kế → **miss** + reveal → combo 3 → combo 5 → combo 10 (tự chạy kịch bản khi bấm phím `P`) <!-- peer-R1 --> |
| 5 | Đọc dài (R1) | calm zone: đoạn ~350 từ, highlight, không chuyển động |
| 6 | Kết quả | toàn bộ trình tự kết quả + rank S (và nút xem rank C) |
| 7 | SkinPicker | 4 thẻ skin (3 thẻ kia để xám "đang làm") |

- Dùng **font thật, màu thật (hex `03..06` §2), âm thật** (SFX + BGM nếu skin có), tham số chuyển động `02` §4 + skin §4/§6.
- Không cần dữ liệu thật; khung sandbox là 1 component React mỏng chỉ render DOM tĩnh + gọi script demo WAAPI. Cấm thư viện ngoài (trừ ZzFX cho Pixel). File `skin.css` viết ở đây **là file thật** sẽ ship. <!-- lead-R1 -->
- Mỗi khung 3 kích thước kiểm (**390×844**, **375×667** cho fold, và **1280×800**). <!-- peer-R1 -->

## 2. Đầu ra nộp cổng
- `video-390.mp4` + `video-1280.mp4`, mỗi cái ≤ 15 s, **có tiếng thật** — lưu ý Playwright `recordVideo` chỉ xuất `.webm` câm (0 audio), nên script quay phải thu luồng âm WebAudio/BGM trong trang qua `AudioContext.createMediaStreamDestination()` + `MediaRecorder` thành `.webm` âm thanh rồi ghép với video của Playwright bằng `ffmpeg -c:v libx264 -c:a aac -movflags +faststart` (port 4480) — đi lần lượt khung 2 → 4 (kịch bản P) → 6 → 7. <!-- peer-R1 -->
- 14 ảnh PNG (7 khung × 2 khổ 390 & 1280) + 1 ảnh `fold-375x667.png` ở khung 4, kèm `parity-spec.json` ghi computed style của 5 móc `[data-ui]` (`hud, hub-item, choice, btn-primary, result`). <!-- peer-R1 -->
- `bao-cao/TASTE-GATE-<skin>.md`: bảng rubric §3 của 2 reviewer (mỗi người 1 file riêng `REVIEW-TG-<skin>-<A|B>.md`), danh sách đã sửa, **dòng cuối do Bang ghi**: `Bang DUYỆT <ngày>` hoặc `Bang GÓP Ý: …`.
- Tối đa **2 vòng góp ý**; vòng 3 vẫn chưa duyệt → nhạc trưởng trình Bang 2 phương án khác hẳn (không sửa vụn).

## 3. Rubric (10 điểm; đạt ≥ 8.5 với cả 2 reviewer, và 0 mục "slop")

| Trục | Điểm | Câu hỏi chấm (có/không + bằng chứng khung #) |
|---|---:|---|
| Bản sắc | 2.0 | Che logo đi vẫn đoán đúng skin? Hub khác hẳn 3 skin kia? Có đúng **1 điểm nhớ** (§1 mỗi skin) và nó mạnh nhất? |
| Game feel | 2.5 | Tap có phản hồi khung đầu? Perfect/miss khác rõ về cường độ? Combo leo thang có trần? Kết quả có khoảnh khắc "đã"? Nghe âm thấy "nhạc cụ" chứ không "beep"? |
| Card feel | 1.5 | Thẻ có idle/tilt/select/deal/fly-out đúng tham số? Không giật, không nhoè (Pixel), lật không lộ mặt sau? |
| Đọc được | 1.5 | Khung 5 tĩnh hoàn toàn? Chữ Việt đúng font, không dấu "rơi"? Tương phản đạt? |
| Chống slop | 1.5 | 0 dấu hiệu AI theo `frontend-design` (card grid đều, eyebrow in hoa, gradient wash, `→` mọi nút) + 5 kiểm slop ảnh `07` §5 |
| Tiết chế | 1.0 | Không quá tay (Kao 2020): sự kiện lặp ≤ 3 kênh; không flash > 3/s; không đỏ bão hoà; có thể học 45 phút? |

**Mục "slop" (bất kỳ 1 cái → trượt dù điểm cao):** chữ giả trong ảnh; skin trông như skin khác đổi màu; lưới card bo đều ở Hub; ảnh nhiều phong cách lẫn lộn; font rơi sang font hệ thống.

**So sánh cạnh tham chiếu (bắt buộc):** reviewer đặt ảnh khung 4/6 cạnh 2 ảnh tham chiếu của skin (Paper: phiếu IELTS + Papers, Please; Phonk: Persona 5 + Magic Tiles 3; Lofi: Lofi Girl + Coffee Talk; Pixel: Pokémon Gen 3 + Stardew) và ghi 1 câu "kém hơn tham chiếu ở đâu".

## 4. Parity sau tích hợp (GS5/GS6)
1. **Cổng đo tự động `npm run qa:skin-parity`:** mở app thật ở 390×844 & 375×667, đo computed style trên 5 móc `[data-ui]` (`hud, hub-item, choice, btn-primary, result`) so với `parity-spec.json` của prototype đã duyệt (`fontFamily`, `borderRadius`, `borderWidth`, `boxShadow`, `backgroundColor`, `color`, `cardTop ≤ 80px`) → lệch token hoặc vỡ fold = FAIL ngay trước khi gọi reviewer.
2. **Reviewer thẩm mỹ:** so ảnh app thật (`npm run shots`) với ảnh prototype đã duyệt, cùng khung/khổ. Chấm lại rubric; **giảm > 1 điểm ở bất kỳ trục nào** → CHẶN, fixer sửa tới khi khớp. <!-- peer-R1 -->

## 5. Checklist iPhone thật (Bang làm ở GS7, ~15 phút)
1. Mở PWA, đổi lần lượt 4 skin trong SkinPicker — có giật khi đổi không?
2. Mỗi skin: làm 10 câu V1 (cố tình sai 3, combo ≥ 5) — tap có "ăn" ngay? âm có trễ rõ không?
3. Mỗi skin: mở 1 bài R1 dài, cuộn — có gì nhúc nhích làm khó đọc không?
4. Phonk với tai nghe Bluetooth: tem có lệch nhịp khó chịu không? chỉnh "Nhịp hình ảnh" có sửa được không?
5. Lofi để yên 5 phút trên Hub: máy có ấm lên rõ không?
6. Bật Low Power Mode: còn đẹp không?
7. Bật Giảm chuyển động (iOS): app tự sang "Nhẹ"?
8. Gạt nút im lặng: vẫn hiểu đúng/sai bằng hình?
Ghi kết quả vào `bao-cao/IPHONE-CHECK.md` (Có/Không + 1 dòng).

---
<!-- nguồn: docs/skin-studio/02-KIEN-TRUC-SKIN-ENGINE.md §4 · lý do: được trích trong r-tg-phonk -->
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

---
## Nguồn đã dùng

- `docs/skin-studio/09-PLAN-DIEU-PHOI.md`
- `docs/skin-studio/peer/LEAD-R1-DOI-CHIEU.md`
- `docs/skin-studio/08-LUAT-BAY-CONG-DO.md`
- `docs/skin-studio/10-TASTE-GATE.md`
- `docs/skin-studio/04-SKIN-PHONK.md`
- `docs/skin-studio/02-KIEN-TRUC-SKIN-ENGINE.md`

Mã đã lấy: (không)
