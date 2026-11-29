# GÓI NGỮ CẢNH SKIN STUDIO · r-s4-b · builder

> Tạo bởi `docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs` từ commit `c301f5c` + **3 file tài liệu chưa commit** lúc 2026-11-28T05:57:30.435Z. **Đừng sửa tay**: chạy lại script.
> Mọi đoạn dưới đây chép nguyên văn từ tài liệu nguồn (ưu tiên `<!-- lead-R1 -->` thắng `<!-- peer-R1 -->`).

## Phạm vi của task

### r-s4-a / r-s4-b — đường dẫn tuyệt đối tách biệt 100% (0 chồng file):
- **`r-s4-a` (SK-A):** `src/games/{v1-daily-run,v2-collocation-forge,v3-paraphrase-radar,r1-tfng-judge,r2-headline-editor,r3-gap-filler,n4-input-garden}/**`, `src/games/_shared/charms/**`, `src/app/screens/{TodayScreen.tsx,HubScreen.tsx}`, `src/features/{today,stats,vocab}/**`.
- **`r-s4-b` (SK-B):** `src/games/{l1-trap-detector,l2-dictation-ladder,w1-essay-lab,w2-writing-sprints,s1-mock-examiner,s2-3-second-rule,n1-error-boss,n2-overview-forge,n3-back-translation,n5-prosody-lab,x1-exam-room}/**`, `src/games/_shared/{index.ts,vocabLoaders.ts,PassageView.tsx,ExamFrame.tsx,GradingPanel.tsx,ChartRenderer.tsx,ExplanationV2Card.tsx,HarvestSheet.tsx,PostMortem.tsx,SafeRedo.tsx,SyntacticCardList.tsx,reverse/**}`, `src/features/portfolio/**`.
- Mỗi game: thay thẻ đáp án/nút nộp/khung câu hỏi/thanh tiến độ bằng primitive (giữ nguyên `data-testid` + chiều cao fold `cardTop ≤ 80px` trên `375×667`); gắn `data-ui="passage"` cho vùng đọc dài (`PassageView` giữ 4 chế độ giấy đọc khi người học chọn tay); đồng bộ `ExamFrame` với `examLock`; xử lý hết `CODEMOD-TODO` của phạm vi mình. <!-- peer-R1 -->

**Dòng cây luồng (§2):**
- | SK-B (code) | `D:\English-wt\SK-B` | `feat/skin-b` | 5470 | 4470 | r-s0b, r-s3b, r-s4-b, r-s5-phonk, r-s6-pixel |
- r-s4-b           L1 L2 W1 W2 S1 S2 N1 N2 N3 N5 X1 + PassageView/GradingPanel → gemini-4-neon-medium
- - **`r-s4-b` (SK-B):** `src/games/{l1-trap-detector,l2-dictation-ladder,w1-essay-lab,w2-writing-sprints,s1-mock-examiner,s2-3-second-rule,n1-error-boss,n2-overview-forge,n3-back-translation,n5-prosody-lab,x1-exam-room}/**`, `src/games/_shared/{index.ts,vocabLoaders.ts,PassageView.tsx,ExamFrame.tsx,GradingPanel.tsx,ChartRenderer.tsx,ExplanationV2Card.tsx,HarvestSheet.tsx,PostMortem.tsx,SafeRedo.tsx,SyntacticCardList.tsx,reverse/**}`, `src/features/portfolio/**`.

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
## Nguồn đã dùng

- `docs/skin-studio/09-PLAN-DIEU-PHOI.md`
- `docs/skin-studio/peer/LEAD-R1-DOI-CHIEU.md`
- `docs/skin-studio/08-LUAT-BAY-CONG-DO.md`
- `docs/skin-studio/09-PLAN-DIEU-PHOI.md`

Mã đã lấy: (không)
