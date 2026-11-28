# GÓI NGỮ CẢNH SKIN STUDIO · r-s0a-contract · builder

> Tạo bởi `docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs` từ commit `2bdeb38` + **1 file tài liệu chưa commit** lúc 2026-11-28T04:37:42.187Z. **Đừng sửa tay**: chạy lại script.
> Mọi đoạn dưới đây chép nguyên văn từ tài liệu nguồn (ưu tiên `<!-- lead-R1 -->` thắng `<!-- peer-R1 -->`).

## Phạm vi của task

### r-s0a-contract (SK-A)
- **Được sửa/tạo:** `src/skins/_contract/{registry,validate}.ts` (+test); `src/design/atmosphere/{types.ts,index.ts,cache.ts,AtmosphereBackdrop.tsx,AmbientCanvas.tsx,AtmosphereDrawer.tsx,AtmospherePill.tsx,ThemeAccentIcon.tsx,atmosphere.test.tsx}` (gỡ `ocean`/`brainwave`, thêm khung `pixel` để `tsc` xanh), `src/app/providers/AtmosphereProvider.tsx` (di trú pref `ocean/brainwave → lofi` + dọn các nhánh điều kiện `ocean`/`brainwave`), `src/design/fx/{emit.ts,fxTier.test.ts}`, `src/features/settings/SettingsScreen.tsx` (chỉ dọn tham chiếu `ocean`/`brainwave` nếu có), `src/design/tokens.css` (4 khối màu + token vật liệu `02` §2 — Paper/Phonk/Lofi/Pixel lấy đúng bảng hex AA ở `03..06` §2 + rule `[data-reduced-motion="true"]` reset transform tĩnh), `public/theme-boot.js`, `index.html` (meta theme-color), `vite.config.ts` (thêm `LAZY_CHUNK_GLOBS`, regex `lexicon-chunks`, Workbox runtime cache `lexicon-skin-assets` + `lexicon-skin-fonts`), `scripts/qa/{contrast,hardcoded-colors,internal-jargon,size-budget}.mjs` (mở rộng), `scripts/qa/{skin-contract,font-glyph,juice-coverage,calm-zone,skin-parity}.mjs` (mới), `package.json` (scripts `qa:skin-contract`, `qa:font-glyph`, `qa:juice`, `qa:calm-zone`, `qa:skin-parity`), `docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs` (chép từ `docs/audit-max/cong-cu/goi-ngu-canh.mjs`, đổi nguồn mã sang `08-LUAT` + `02` + `03..06`, mở `GAME_IDS` đủ 18 game `V1..N5,X1`). <!-- peer-R1 --> Thêm: `src/app/routes.tsx` **chỉ** đăng ký route DEV `#/dev/skin-sandbox/:skin` theo mẫu X6 (lazy `src/skins/<id>/sandbox/index.tsx`, có stub rỗng cho 4 skin) và `src/skins/<id>/skin.css` rỗng có header. <!-- lead-R1 -->
- **Cấm:** `src/skins/_contract/defaults.ts`, `src/core/**`, `src/design/juice/**`, `src/games/**`.

**Dòng cây luồng (§2):**
- r-s0a-contract   tokens 4 skin/di trú toàn bộ UI+provider+vite.config khỏi ocean+brainwave/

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
<!-- nguồn: docs/skin-studio/09-PLAN-DIEU-PHOI.md §4 · lý do: quy trình builder -->
## 4. Mỗi task: bước kiểm trước (TDD) và báo cáo
1. Đọc gói `docs/skin-studio/goi/<TASK>-<vai>.md` (do `goi-ngu-canh-skin.mjs` tạo; thiếu mã → sửa nguồn, không giao gói thiếu).
2. Viết test trước cho phần thuần (r-s0b, logic juice execute, primitive) rồi mới code.
3. Chạy đúng lệnh cổng của task ở `08` §4 trước khi báo xong.
4. Báo cáo ≤ 10 dòng (đã làm gì · file · cổng + số liệu · chỗ chưa chắc) vào `docs/skin-studio/bao-cao/BAO-CAO-<TASK>.md`; cập nhật `PROGRESS.md`.
5. Reviewer ghi `REVIEW-<TASK>-<A|B>.md` (≤ 20 KB, bảng), **không** đăng điểm lên board `swarm`, không đọc review kia.

---
<!-- nguồn: docs/skin-studio/03-SKIN-PAPER.md §2 · lý do: được trích trong r-s0a-contract -->
## 2. Bảng màu (khối `:root[data-atmosphere="standard"]`) [P §A.2]

| Token dự án | Hex | Vai trò | Tương phản |
|---|---|---|---|
| `--color-bg` | `#E9E3D5` | mặt bàn | — |
| `--color-surface` | `#F7F4EC` | tờ đề | — |
| `--color-surface-2` | `#FCFBF7` | phiếu trả lời | — |
| `--color-text` | `#1F2328` | mực in | 14.37:1 trên giấy |
| `--color-text-dim` | `#4A4F57` | hướng dẫn | 7.5:1 |
| `--color-text-faint` | `#5A5E65` | số trang, chú thích (≥ 14px) | 5.09 trên mặt bàn `#E9E3D5` / 5.93 trên giấy (lead tính lại: `#62666D` của peer chỉ 4.51 trên bàn — sát ngưỡng) <!-- lead-R1 --> |
| `--color-border` | `#767B82` | viền thành phần tương tác (`contrast.mjs` yêu cầu ≥ 3.0:1 trên cả 3 nền) | 4.19:1 trên phiếu / 3.48:1 trên bàn |
| `--color-border-subtle` (`--color-rule-line`) | `#C9D3E0` | dòng kẻ xanh nhạt trang trí của giấy | trang trí |
| `--color-border-strong` | `#1F2328` | khung ô, header 2 nét | — |
| `--color-brand` | `#C8102E` | bút đỏ (chữ ≥ 16px) | 5.35:1 |
| `--color-brand-deep` = `--color-wrong` | `#A11D2B` | chữ đỏ nhỏ, điểm khoanh, nhãn sai | ≥ 6.0:1 trên cả 3 nền |
| `--color-stamp` | `#B3261E` | dấu son | 5.95:1 |
| `--color-stamp-blue` = `--color-info` | `#23428A` | dấu "ĐÃ NỘP", vòng focus, thông tin | ≥ 6.5:1 |
| `--color-partial` | `#7A4608` | gần đúng / chú thích ấm | ≥ 5.5:1 |
| `--color-on-accent` | `#FCFBF7` | chữ sáng trên nền nút mực đậm | ≥ 5.2:1 trên mọi màu nhấn |
| `--color-vocab` / `-listening` / `-reading` / `-writing` / `-speaking` / `-exam` | `#53249E` / `#13556C` / `#185C37` / `#7C3B08` / `#961938` / `#3B3D40` | mực in 6 kỹ năng (đủ ≥ 4.5:1 trên cả 3 nền, `mix16`, và với `on-accent`) | ≥ 5.2:1 |
| `--color-graphite` | `#3B3D40` | ô tô chì | 10.52:1 |
| `--color-dropout` | `#E9A3A8` | khung phiếu OMR (không chứa chữ) | trang trí |
| `--color-highlight` | `rgba(255, 228, 92, 0.6)` | bút dạ vàng | mực trên vàng ~13.8:1 |
| `--color-correct` | `#185C37` | **chỉ** nhãn chữ trợ năng "Đúng" | ≥ 5.9:1 |
| `--color-reading-bg` / `-ink` | `#F7F4EC` / `#1F2328` | vùng đọc | 14.37:1 |

*Lưu ý `qa:contrast`:* giữ `#C9D3E0` ở `--color-border-subtle` (vì `--color-border` bị `contrast.mjs` chặn ở ngưỡng ≥ 3.0:1; `#C9D3E0` trên `#FCFBF7` chỉ 1.38:1), và đủ ≥ 15 biến hex phẳng để không vướng fail-fast. Đồng bộ `ExamFrame.tsx` bỏ ép `data-theme="exam"` con để `examLock` ăn đúng giấy/mực của Paper. <!-- peer-R1 -->

**Ngữ nghĩa đúng/sai giống giám khảo thật:** cả đúng lẫn sai đều mực **đỏ**, phân biệt bằng **hình** (tick/khoanh vs gạch chéo) + chữ + âm. Tốt cho người mù màu. Màu kỹ năng (vocab/listening/…) chỉ còn ở nhãn mục lục dạng chữ in nhỏ màu, không tô mảng.

Biến thể `examLock` (X1): giữ nguyên giấy/mực, **tắt** bút đỏ trong lúc làm bài, chỉ chấm ở cuối. Không còn ép đơn sắc `#374151` (bản cũ) — giấy thật đã đủ "thi thật".

---
<!-- nguồn: docs/skin-studio/04-SKIN-PHONK.md §2 · lý do: được trích trong r-s0a-contract -->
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

---
<!-- nguồn: docs/skin-studio/05-SKIN-LOFI.md §2 · lý do: được trích trong r-s0a-contract -->
## 2. Bảng màu — 2 chế độ (khối `:root[data-atmosphere="lofi"]`, biến thể `[data-lofi-time="day"]`) [L §A.2]

**Đêm mưa (mặc định sau 17h)** — cảnh tường đêm nằm ở `--color-scene-*` (`[data-on-scene]`), còn **bộ biến nền UI (`--color-bg/surface/surface-2`) giữ cùng cực giấy/mặt bàn ấm** (tránh mâu thuẫn toán học `contrast.mjs` khi kiểm `text`/accent trên cả `bg` lẫn `surface`, và giữ các màn ngoài sổ như `Stats`/`Settings` đọc rõ > 10:1):

| Token | Hex | Vai trò | Tương phản |
|---|---|---|---|
| `--color-scene-bg` | `#2A2238` | tường phòng tím than ấm (chỉ trong `Backdrop` / dải cửa sổ `[data-on-scene]`) | — |
| `--color-scene-1` | `#3A2F45` | đồ vật tối, khung cửa sổ | chữ kem 10.46 |
| `--color-scene-2` | `#4B5D7A` | kính cửa sổ đêm | trang trí |
| `--color-scene-lamp` | `#FFC777` | ánh đèn bàn trên cảnh tối | 9.89 trên `scene-bg` |
| `--color-text-on-scene` | `#F3E9DC` | chữ trên cảnh tối | 12.64 |
| `--color-text-dim-on-scene` | `#C9BBD0` | chữ phụ trên cảnh tối | 8.31 |
| `--color-bg` | `#EFE2D0` | mặt bàn gỗ/lót bàn ấm (nền chung cho mọi màn) | — |
| `--color-surface` | `#F6EBDD` | giấy sổ tay (nơi học) | — |
| `--color-surface-2` | `#E6D6C1` | thẻ phụ, gáy tab sổ | — |
| `--color-text` | `#3B2A22` | chữ mực nâu trên bàn/sổ | ≥ 10.2 trên cả 3 nền |
| `--color-text-dim` | `#5D4538` | chữ phụ trên bàn/sổ | ≥ 5.8 |
| `--color-text-faint` | `#6B5142` | chú thích (≥ 4.5:1 trên `surface-2`) | ≥ 4.7 |
| `--color-border` | `#7A6352` | viền thành phần (`contrast.mjs` ≥ 3.0:1 trên cả 3 nền) | ≥ 3.4 |
| `--color-border-strong` | `#564134` | gáy sổ, viền đậm | ≥ 6.4 |
| `--color-border-subtle` | `#DAC8B2` | đường kẻ chấm trong sổ | trang trí |
| `--color-brand` = `--color-writing` | `#8A3B16` | mực cam đất đậm (chữ/nút AA) | ≥ 5.5 |
| `--color-on-accent` | `#FFFDF9` | chữ kem sáng trên nút màu | ≥ 5.1 |
| `--color-correct` = `--color-reading` | `#245E43` | đúng (trên sổ/bàn) | ≥ 5.6 |
| `--color-wrong` = `--color-speaking` | `#992931` | sai mềm (trên sổ/bàn) | ≥ 5.5 |
| `--color-partial` | `#754300` | gần đúng | ≥ 5.5 |
| `--color-info` / `-listening` / `-vocab` / `-exam` | `#1D566E` / `#165864` / `#5B289E` / `#564134` | các màu kỹ năng AA trên giấy ấm & với `on-accent` | ≥ 5.3 |
| `--color-reading-bg` / `-ink` | `#F6EBDD` / `#2E2019` | vùng đọc dài (≥ 12:1) | 12.68:1 |
| `--color-judge-*-on-scene` | sage `#9DB49A` / rose `#E7A9A0` | đúng/sai khi hiện trên cảnh tối | 6.81 / 7.64 | <!-- peer-R1 -->

**Ngày (trước 17h, chống buồn ngủ):** `--color-scene-bg` chuyển sang `#D8E2DC` (cửa sổ mưa ban ngày, đèn tắt), giữ sổ ấm `#FFFDF9` / `#F5ECE0`. Người dùng ép được "Luôn đêm / Luôn ngày / Theo giờ".

---
<!-- nguồn: docs/skin-studio/06-SKIN-PIXEL.md §2 · lý do: được trích trong r-s0a-contract -->
## 2. Bảng màu — Sweetie 16 (Lospec, ghi công GrafxKid) + mở rộng chữ UI AA [X §B.2]

| Token | Hex | Vai trò |
|---|---|---|
| `--px-ink` → `--color-border-strong` / `--color-on-accent` | `#1a1c2c` | viền ngoài, chữ trên nút màu sáng, nền đêm |
| `--color-bg` | `#1a1c2c` | nền map / sân tối |
| `--color-surface` | `#242b42` | panel tối (đậm hơn `#333c57` để mọi màu nhấn đạt ≥ 4.5:1) |
| `--color-surface-2` = `--color-window` | `#29366f` | **nền hộp thoại / thẻ nổi** (chữ `#f4f4f4` 10.31:1) |
| `--color-border` | `#94b0c2` | viền khung pixel (`contrast.mjs` ≥ 3.0:1 trên cả 3 nền: ≥ 5.5:1) |
| `--color-border-subtle` | `#333c57` | vạch chia chìm trong panel |
| `--color-text` | `#f4f4f4` | chữ trên tối (15.32 trên ink) |
| `--color-text-dim` | `#b8cedc` | chữ phụ (≥ 7.2 trên `surface-2`) |
| `--color-text-faint` | `#94b0c2` | chú thích (≥ 5.5 trên `surface-2`) |
| `--color-brand` = `--color-info` = `--color-listening` | `#73eff7` | con trỏ ▶, highlight, vòng focus, Listening (≥ 9.5:1 trên nền tối & 13.09:1 với `on-accent` `#1a1c2c`) |
| `--color-correct` = `--color-reading` | `#5de68a` | chữ/chip đúng, Reading (≥ 7.4:1 trên `surface-2` & ≥ 10.5:1 với `on-accent`; mảng sprite gốc giữ `#38b764`) |
| `--color-wrong` | `#ff95a3` | chữ/chip sai AA — lead tính lại: `#ff7788` của peer chỉ **4.45:1** trên `#29366f` (trượt); `#ff95a3` = 5.44 trên `surface-2`, 6.72 trên `surface`, 8.09 với `on-accent`; mảng tim/sprite gốc giữ `#b13e53` <!-- lead-R1 --> |
| `--color-partial` = `--color-gold` = `--color-vocab` | `#ffcd75` | coin, gần đúng, Vocab (≥ 8.0:1) |
| `--color-writing` = `--color-warn` | `#ff9e6d` | lửa combo, Writing (≥ 6.0:1; sprite lửa giữ `#ef7d57`) |
| `--color-speaking` = `--color-rare` | `#d38cff` | mở khoá hiếm, Speaking (≥ 5.3:1; sprite nền hiếm giữ `#5d275d` vì `#5d275d` trên panel tối chỉ 1.09:1) |
| `--color-exam` | `#c7d5e0` | Đấu trường / Thi thử (≥ 8.0:1) |
| `--color-xp` | `#a7f070` | thanh EXP (12.31) |
| `--color-px-red` / `--px-blue` / `--px-purple` / `--px-green` / `--px-slate` | `#b13e53` / `#3b5dc9` / `#5d275d` / `#38b764` / `#566c86` | màu gốc Sweetie 16 cho sprite/tile/bevel (không dùng làm chữ nhỏ trên nền tối) |
| `--color-reading-bg` / `-ink` | `#f4f4f4` / `#1a1c2c` | **cuộn giấy đọc** (15.32) |

- Luật: **sprite/tile/cảnh giữ đúng 16 màu Sweetie 16**; riêng các token chữ/nút/chip kiểm bởi `contrast.mjs` dùng sắc sáng cùng tông (`L ≥ 0.40`) để đạt 100% WCAG AA ≥ 4.5:1 trên cả `surface-2`, `mix16` và `--color-on-accent: #1a1c2c`. <!-- peer-R1 -->
- Palette phụ (chỉ đổi token, 0 asset): **Game Boy** `#081820 #346856 #88c070 #e0f8d0` (bắt buộc kèm ✓/✗ vì 4 sắc xanh) và **Kẹo bông** (Cotton Candy) cho ai thích hồng kiểu date planner. Chọn trong SkinPicker › tuỳ chọn.

---
<!-- nguồn: docs/skin-studio/02-KIEN-TRUC-SKIN-ENGINE.md §2 · lý do: được trích trong r-s0a-contract -->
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

---
## Nguồn đã dùng

- `docs/skin-studio/09-PLAN-DIEU-PHOI.md`
- `docs/skin-studio/peer/LEAD-R1-DOI-CHIEU.md`
- `docs/skin-studio/08-LUAT-BAY-CONG-DO.md`
- `docs/skin-studio/09-PLAN-DIEU-PHOI.md`
- `docs/skin-studio/03-SKIN-PAPER.md`
- `docs/skin-studio/04-SKIN-PHONK.md`
- `docs/skin-studio/05-SKIN-LOFI.md`
- `docs/skin-studio/06-SKIN-PIXEL.md`
- `docs/skin-studio/02-KIEN-TRUC-SKIN-ENGINE.md`

Mã đã lấy: (không)
