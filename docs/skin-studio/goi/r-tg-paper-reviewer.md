# GÓI NGỮ CẢNH SKIN STUDIO · r-tg-paper · reviewer

> Tạo bởi `docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs` từ commit `c301f5c` lúc 2026-11-28T05:57:29.288Z. **Đừng sửa tay**: chạy lại script.
> Reviewer: gói không chứa điểm hay báo cáo của lượt review trước (chấm mù theo 09 §4).

## Phạm vi của task

### r-tg-<skin> (SK-T) — chỉ `src/skins/<id>/skin.css`, `src/skins/<id>/sandbox/**` (DEV-only), `scripts/taste/record-sandbox.mjs` (Playwright + MediaRecorder + ffmpeg; tạo ở r-tg-paper, các skin sau dùng lại không sửa), `docs/skin-studio/bao-cao/TASTE-GATE-<skin>.md` + thư mục ảnh/video `docs/skin-studio/bao-cao/taste/<skin>/` (video có thể để ngoài Git ở `D:\English-assets\skins\taste\<skin>\` nếu > 5 MB). Chuyển động demo bằng WAAPI theo tham số `02` §4/§6; xuất `parity-spec.json` + video `.mp4` có tiếng (`10-TASTE-GATE` §2). **Cấm** sửa `tokens.css` (xin nhạc trưởng nếu cần đổi hex), `src/design/**`, `src/app/**`. <!-- lead-R1 -->

**Dòng cây luồng (§2):**
- | SK-T (Taste Gate) | `D:\English-wt\SK-T` | `feat/skin-taste` | 5480 | 4480 (quay video sandbox) | r-tg-paper, r-tg-phonk, r-tg-lofi, r-tg-pixel (tuần tự, mỗi lúc 1 skin) | <!-- lead-R1 -->
- r-tg-paper       sandbox DEV Paper (7 khung, skin.css thật) + video 15 s có tiếng + ảnh + parity-spec → claude-opus-4-6-thinking (thiết kế)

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
<!-- nguồn: docs/skin-studio/03-SKIN-PAPER.md (cả file) · lý do: tài liệu skin r-tg-paper -->
# 03 · SKIN PAPER — "Phòng thi" (làm lại hoàn toàn)

> Nguồn: `nghien-cuu/03-PAPER-VA-LOFI.md` Phần I (gọi tắt [P]), `nghien-cuu/05-CARD-FEEL-BALATRO.md` §5.7, `nghien-cuu/01-GAME-FEEL-VA-GAME-UI.md` F2.
> Id kỹ thuật: `standard`. Mặc định cho người mới. `X1 Exam Room` và `?mode=exam` dùng biến thể `examLock` của chính skin này.

## 1. Câu định vị & điểm nhớ

*"8:30 sáng, phòng thi. Trước mặt là tờ đề in serif, phiếu tô ô elip, cây bút chì 2B. Khi nộp bài, bút đỏ chấm từng dòng, rồi con dấu đập xuống: THUNK."*

- **Điểm nhớ duy nhất (luật Chanel):** **con dấu band** ở cuối phiên. Mọi thứ khác phục vụ khoảnh khắc đó: suốt phiên chỉ có mực (chì, bút đỏ), không pháo hoa.
- **Game feel kiểu Paper = "juice bằng mực"**: mỗi chạm là một hành động vật lý có tiếng (tô chì, tẩy, tick đỏ, khoanh tròn, lật trang). Khác bản cũ "trắng trơn".
- Tham chiếu: phiếu trả lời IELTS L/R thật (ô số câu 1–40, cột ✓/✗ của giám khảo), mark sheet OMR Nhật, văn hoá chấm Nhật 〇/◎/hanamaru, Papers, Please (dấu "thunk"), Inscryption (chỉ số thành vật thể), Ace Attorney (khoảnh khắc đập bàn), **Lorelei and the Laser Eyes** (chữ in biên tập sắc sảo + menu tờ rời), **Return of the Obra Dinn / Strange Horticulture** (sổ hồ sơ và ghi chú lề), **NYT Games / Knotwords** (trò chơi chữ trên giấy sạch) [P §B]. <!-- peer-R1 -->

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

## 3. Chữ
| Vai trò | Font (đã xác minh có `vietnamese`) | Ghi chú |
|---|---|---|
| `--font-body` (đề, đoạn đọc) | **Source Serif 4** (đã có) hoặc Literata | 17–18px, line-height 1.6, ≤ 72ch |
| `--font-ui` (nhãn "SECTION 2 · QUESTIONS 11–20") | Be Vietnam Pro 600, in hoa nhỏ | chỉ cho nhãn cấu trúc thật, không làm eyebrow trang trí |
| `--font-num` (SBD, mã đề, đồng hồ) | **Cousine** hoặc IBM Plex Mono | thay Courier Prime (không có VI) |
| `--font-hand` (bút đỏ giám khảo) | **Patrick Hand** hoặc Itim | thay Caveat (không có VI) |
| `--font-deco` (con dấu) | **Black Ops One** hoặc Saira Stencil One | chỉ trong dấu |

## 4. Vật liệu, hình khối, chuyển động
- Góc 0–2px. **Không có card bo 16px.** Bóng giấy thấp và lệch: `0 1px 0 #0000000F, 0 6px 14px -8px #3A2E1A40` (khai báo trong tokens.css).
- Mỗi tờ xoay ngẫu nhiên −0.6°…+0.6° (seed theo id, ổn định); con dấu −8°…+4°; **riêng khi `[data-reduced-motion="true"]` thì bắt buộc `transform: none`** để qua `e2e/motion.spec.ts`. <!-- peer-R1 -->
- Texture: 1 PNG grain giấy 256px ≤ 20 KB, opacity 0.04–0.07, **tĩnh** (cấm feTurbulence động).
- `MotionGrammar`: `snap` damping cao (ζ≈0.9 — giấy không nảy), `tiltMax 2°`, idle = chỉ "thở" opacity bóng ±0.03, flip = **lật trang** `rotateY` quanh mép trái 520 ms + dải tối chạy qua mép, `routeStyle: 'page-turn'` (rotateY −12° + trượt 30%, 260 ms — không page-curl thật trên iPhone), `motion-scale 0.9`, shake **0** trong bài (chỉ 3px ở con dấu cuối phiên).

## 5. Bố cục theo màn
| Màn | Paper làm gì |
|---|---|
| HUD | Đầu tờ đề: mã đề (`IELTS-AC-xxx` = id phiên), "Số báo danh" (tên/biệt danh), đồng hồ giám thị (kim giây `steps(60)`) + đếm ngược số nhỏ |
| Hôm nay | **Phiếu giao bài**: danh sách nhiệm vụ có ô tô chì; nhiệm vụ chính in đậm có khung 2 nét; nút duy nhất nổi bật "Vào phòng thi" (1 CTA chính) |
| Sảnh | **Mục lục đề thi**: `Section 1 — Kho Từ & Cụm ........ trang 3 · 8–12 phút`, đánh số thật, mỗi chế độ là 1 dòng có thời lượng/số câu + nhãn nhỏ `[Ngược]` ở lề phải cho L1/R1–R3/S1; đầu tờ mục lục có khung dấu kiểm **4 Cổng Band Gate** + ghim phụ lục **"Bộ Bùa Học Tập"** & **"Sổ từ"** (chỉ 1 CTA chính "Vào nhanh" đóng khung đôi); hover = dòng được gạch chân chì <!-- peer-R1 --> |
| Chọn chế độ | Bìa đề: ô "Thời gian", "Số câu", "Hướng dẫn cho thí sinh" (3 gạch đầu dòng), 2 nút "Luyện" / "Tốc độ" |
| Màn chơi | Desktop ≥ 1024px: **tờ đề trái + phiếu trả lời phải**. Mobile (`375×667`, giữ `cardTop ≤ 80px` cho `qa:fold`): câu hỏi ở trên, các lựa chọn câu dài là từng dòng phiếu rộng hết ngang có ô elip `[A]..[D]` bên trái (chỉ thu thành dải OMR dính đáy khi đáp án là ký hiệu ngắn A/B/C/D hoặc T/F/NG) <!-- peer-R1 --> |
| Kết quả | "BÚT XUỐNG" → phiếu được thu → bút đỏ chấm từng dòng (stagger 60 ms, ≤ 2 s, chạm để bỏ qua) → tổng điểm khoanh tròn → **CON DẤU BAND** |
| Lên level | Giấy chứng nhận viền guilloche (`repeating-radial-gradient`), dấu nổi, rút từ phong bì 500 ms; lưu vào "Tập hồ sơ" |
| SkinPicker preview | Tờ đề bay vào, 1 ô được tô, 1 tick đỏ, 1 dấu nhỏ |

## 6. Ngữ pháp sự kiện (JuiceRecipe của skin) [P §E]
| Sự kiện | Hình | Âm (pool, xem §7) | Thời lượng |
|---|---|---|---|
| `session.start` | tờ đề trượt lên từ xấp giấy, kẹp góc trái; dòng "Bắt đầu làm bài" | đặt giấy + kẹp "tách" | 320 ms |
| `route.*` / câu kế | lật trang / rút tờ kế | lật trang (5 biến thể) | 260 ms |
| `session.section` | riffle 3 tờ stagger 40 ms | riffle | 200 ms |
| `card.select` | ô elip được tô chì trái→phải `scaleX 0→1 steps(4)` + 2–3 hạt bụi chì | bút chì ngắn (8 biến thể, rate 0.92–1.08) | 140 ms |
| `card.deselect` (đổi đáp án) | tẩy: ô cũ còn "vết tẩy ma" 12–15% suốt phiên | tẩy cao su | 180 ms |
| `answer.perfect/great/good` | tick đỏ hoặc khoanh số câu ở cột ✓/✗, nét vượt 3px (`stroke-dashoffset`) | quẹt bút + "chít" | 220 ms |
| `answer.near` | gạch dưới phần sai + ghi chú tay "gần đúng" | 1 nét bút ngắn | 260 ms |
| `answer.miss` | gạch chéo ✗ + **viết tay đáp án đúng** bên lề (`--font-hand`, typewriter 400 ms); tờ giấy "giật" 2px | 2 nét bút + sột soạt giấy (không buzzer) | ≤ 560 ms |
| `combo.milestone` 3 | ◎ (2 vòng stagger 80 ms) | tick + chuông bàn nhỏ | 250 ms |
| `combo.milestone` 5 | **hanamaru** (vòng xoáy + 5 cánh, path 380 ms) | "ting" cao | 380 ms |
| `combo.milestone` 10 | dấu nhỏ "★ XUẤT SẮC" bên lề (cường độ 50% dấu cuối) | dấu nhẹ | 300 ms |
| `timer.warn` | kim giây đỏ; còn 5 phút: bảng "CÒN 5 PHÚT" trượt xuống, đung đưa 2 nhịp | tíc tắc to dần 3 s cuối | — |
| `session.end` + `session.rank` | thu phiếu → chấm dòng → khoanh tổng → **con dấu**: nhấc (scale 1.6, bóng 0→.6) 120 ms → đập (0.96) 80 ms → 1.0 60 ms; **flash trắng 60 ms + rung 3px 120 ms** (1 lần/phiên); 6–10 hạt mực văng | chuỗi tick tăng tốc (rate 1.0→1.15) → im 250 ms → **THUNK** 2 lớp | ≤ 3 s, chạm để bỏ qua |
| `level.up` | giấy chứng nhận | phong bì + giấy + dấu | 1.5 s |
| `examLock` | **chỉ** tô chì + tẩy; không tick/khoanh tới khi nộp | chỉ âm chì | — |

## 7. Âm thanh (khô, gần, không reverb) [P §D.2]
- Nguồn ưu tiên: Freesound CC0 (ID cụ thể trong [P §D.2]), Kenney Interface Sounds (CC0), OpenGameArt "10 book page flips" (CC0), Sonniss GDC (dùng trong app được, không phân phối rời, không train AI).
- Bank: `pencil×8`, `eraser×3`, `pageTurn×5`, `riffle×2`, `redTick×4`, `redCross×2`, `circle×2`, `deskBell×1`, `stampLight×2`, `stampThunk×2 lớp`, `paperDown×2`, `clip×2`, `clockTick×1`. Tổng ≤ **400 KB** (m4a/ogg 64–96 kbps mono, `-22 LUFS`).
- **Tự thu âm** (khuyên): bút chì/tẩy/dấu thật bằng điện thoại trong phòng yên → sạch license, đúng chất. Quy trình ở `07-ASSET-PIPELINE` §4.
- Không BGM. Tuỳ chọn "Tiếng phòng thi" (room tone rất nhỏ + đồng hồ) và "Tiếng ồn tập trung" (brown noise 0 KB).

## 8. VFX
- Hạt: bụi chì (xám, 2–3 hạt khi tô), hạt mực (6–10 khi đóng dấu). Không confetti.
- SVG nét vẽ: tick, khoanh, gạch chéo, ◎, hanamaru — vẽ 2 path chồng lệch 0.6px để có độ dày thay đổi như tay thật.
- Con dấu: `mask-image` PNG grunge (mực không đều, lem viền, thiếu góc).

## 9. Asset cần làm (chi tiết spec ở `07-ASSET-PIPELINE`)
| Asset | Spec | Cách có |
|---|---|---|
| grain giấy | PNG 256px tile, alpha, ≤ 20 KB | tự scan/chụp giấy ngà hoặc sinh noise |
| mask vân chì | PNG 128×32 alpha | tự chụp nét tô chì |
| mask dấu grunge | PNG 512px alpha ≤ 40 KB | tự chụp dấu cao su hoặc vẽ |
| kẹp giấy, ghim | SVG | tự vẽ |
| tick/khoanh/✗/◎/hanamaru | SVG path | tự vẽ (bút đỏ, 2 lớp) |
| mặt bàn | màu `--color-bg` + grain (không ảnh) | — |
| guilloche chứng nhận | CSS `repeating-radial-gradient` | 0 KB |

## 10. Giọng chữ
- Giám khảo trung tính, ngắn: "Bắt đầu làm bài", "Còn 5 phút", "Bút xuống", "Đã nộp". Khen bằng ký hiệu chấm (◎, hanamaru), không bằng chữ ồn ào.
- Judgement: `PERFECT ◎ · GREAT ○ · GOOD △ · NEAR "gần đúng" · MISS ✗`.
- Rank hiện trong con dấu: "BAND-LIKE S" không — dùng chữ rank chung (S/A/B…) + dòng nhận xét cụ thể ("Collocation tốt hơn hôm qua 20%").

## 11. Calm zone & thi thật
- Đoạn Reading dài: luôn calm (0 idle/tilt/hạt; chỉ tô chì & tick ở phiếu bên cạnh, không trên chữ).
- Highlight bằng bút dạ vàng: `linear-gradient(transparent 55%, var(--color-highlight) 55%)`, mép răng cưa nhẹ; ghi chú = giấy nhớ dán lệch 1.5°.
- Nhắc thật: phiếu IELTS thật từ 01/05/2025 dùng **bút bi đen** (IDP) → Cài đặt có tuỳ chọn "Bút bi" (âm bấm bút, nét mực đen thay chì) [P §0.3]; và chú thích "cột ✓/✗ là của giám khảo, khi thi thật đừng viết vào".

## 12. Kiểm "AI slop" riêng cho Paper (reviewer phải tick)
- [ ] Không còn card bo góc đều + bóng xám mờ ở bất kỳ màn nào của skin.
- [ ] Ít nhất 1 vật thể vật lý có tiếng trên mỗi màn (tờ, phiếu, bút, dấu, kẹp).
- [ ] Không gì thẳng tuyệt đối trừ chữ (tờ/dấu có góc lệch seed).
- [ ] Không eyebrow in hoa trang trí; nhãn in hoa chỉ khi là cấu trúc đề thật (SECTION/QUESTIONS).
- [ ] Con dấu cuối phiên là khoảnh khắc mạnh nhất phiên (không có hiệu ứng nào khác to bằng).

---
<!-- nguồn: docs/skin-studio/10-TASTE-GATE.md (cả file) · lý do: taste gate r-tg-paper -->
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
<!-- nguồn: docs/skin-studio/02-KIEN-TRUC-SKIN-ENGINE.md §4 · lý do: được trích trong r-tg-paper -->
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
- `docs/skin-studio/03-SKIN-PAPER.md`
- `docs/skin-studio/02-KIEN-TRUC-SKIN-ENGINE.md`

Mã đã lấy: (không)
