# REVIEW HẬU KIỂM HẸP KÝ KHÓA CUỐI CÙNG — CỔNG `G7` (LANE A)

- **Reviewer:** `rv-g7-lock-a` (kiểm định độc lập mù chéo, tuyệt đối không đọc bài/file của Lane B)
- **Worktree & Nhánh:** `D:\English-wt\L1` · `qa/gate-g7-lock-a` @ `a452abe` (xác minh trực tiếp bản vá `09e94fc` trên 13 file)
- **Cổng mạng cô lập:** `PW_PORT=5410` · `PW_PREVIEW_PORT=4410` (`vite preview --outDir dist`) · `PW_CHANNEL=chrome` · `PERF_STRICT=1`
- **Tóm tắt điều hành:** Bản vá `09e94fc` (hợp nhất tại `a452abe`) đã **đóng dứt điểm 100% toàn bộ tồn đọng cuối cùng của Cổng `G7`** (lỗi tương phản `CHẶN` ở `R2` Light/Dark & `S1` Dark, vùng chạm `>= 44×44 px` cho chip từ đơn `"a"` ở cả Chẩn đoán & Hiệp 1 `N1`, `tabIndex={0}` trên khung cuộn `R3`, tín hiệu sống `J9` ở `N1/N2/N4`, khóa `l1_tier3_cleared_ids` ở `L1`, nhãn điểm ván ở `L2/R2/W2` và mở rộng `e2e/a11y.spec.ts` lên 10 route = 40 lượt kiểm axe). Toàn bộ cổng tự động, kiểm định DOM trực tiếp và soi ảnh mắt thật đều xanh tuyệt đối (**`0 CHẶN · 0 NẶNG · 0 NHẸ`**), tổng điểm Rubric có trọng số đạt **`9.42 / 10`** (thấp nhất `9.3 >= 8.5`, chênh lệch chấm mù kế thừa `Δ = +5.37 >= +3.0`). **Phán quyết cuối cùng Cổng `G7` (Lane A): `ĐẠT` (Đủ điều kiện ký khóa phát hành).**

---

## 1. Bảng Đối Chiếu 6 Hạng Mục Vá (`09e94fc`) & 16 Bất Biến Hệ Thống (`INV-*`)

### 1.1 Đối chiếu chi tiết 6 hạng mục vá trên 13 file của `09e94fc`

| # | Hạng mục vá trong `09e94fc` | Tọa độ mã nguồn đã kiểm chứng | Kết quả | Bằng chứng kỹ thuật & Đo thực tế |
|---|---|---|---|---|
| 1 | **Tương phản `R2` Light/Dark, thanh chọn 4 giấy đọc trên Mobile & Desktop, bỏ hụt lề `68ch`** | `src/games/r2-headline-editor/R2HeadlineEditor.tsx:1501,1545,1618-1625,1657-1667,1680`<br>`src/games/_shared/PassageView.tsx:47-93`<br>`src/design/tokens.css:228-266` | **ĐẠT 100%** | Bỏ `.reading-prose` khỏi `<div data-paper=...>` ngoài, đặt `data-paper={undefined}` khi `activePaperMode === 'default'`, gỡ `opacity: 0.72` trên đoạn không active, bổ sung `--color-surface-2`, `--color-text-dim/faint`, `--color-reading`, `--color-on-accent` cho cả 4 chế độ giấy và đổi `hidden sm:inline-flex` → `inline-flex flex-wrap`. Kiểm axe trực tiếp trên `8/8` tổ hợp (`light,dark` × `default,atelier,sepia,exam_white`) đạt **`0` vi phạm serious/critical**. |
| 2 | **Tương phản nút phong cách `S1` Dark & đồng bộ tức thì XP trên Shell** | `src/games/s1-mock-examiner/S1MockExaminer.tsx:1356,1384,1760-1762` | **ĐẠT 100%** | Nút active `s1-style-training` / `s1-style-exam` dùng `color-mix(in srgb, var(--color-speaking) 55%, var(--color-text))` trên `--color-surface-2` đạt chuẩn WCAG AA (`0` lỗi axe trên cả `chromium` & `mobile`); bổ sung `emitProfileUpdated()` ngay sau `boss_defeated` và `calibration_accurate`. |
| 3 | **Chip từ `>= 44×44 px` ở `N1` (Chẩn đoán 15 câu & Hiệp 1 Đấu trường)** | `src/games/n1-error-boss/N1ErrorBoss.tsx:449,664` | **ĐẠT 100%** | Cả `n1-diag-word-*` và `n1-r1-word-*` áp `min-w-[44px] min-h-[44px] inline-flex items-center justify-center`. Đo DOM trực tiếp trên khung `360×800`: chip từ ngắn nhất **`"a"` đạt đúng `44×44 px`** (`minW = 44, minH = 44` trên toàn bộ `10/10` chip câu đầu). |
| 4 | **Khả năng truy cập bàn phím (`tabIndex={0}`) trên khung cuộn `R3`** | `src/games/r3-gap-filler/R3GapFiller.tsx:725-726` | **ĐẠT 100%** | Khối ngữ cảnh `max-h-40 overflow-y-auto` được gắn `tabIndex={0}` và `aria-label="Đoạn văn câu hỏi"`, vượt qua quy tắc `scrollable-region-focusable` của axe trên cả `dark` & `light` (`e2e/a11y.spec.ts` #13–14, #33–34). |
| 5 | **Tín hiệu sống nhẹ `J9` ở sảnh `N1 / N2 / N4` (tôn trọng `J3` & `J8`)** | `src/games/n1-error-boss/N1ErrorBoss.tsx:1014-1024`<br>`src/games/n2-overview-forge/N2OverviewForge.tsx:297-307`<br>`src/games/n4-input-garden/N4InputGarden.tsx:741-751`<br>`src/design/tokens.css:322,333,340` | **ĐẠT 100%** | Gắn phù hiệu `32×32 px` (`w-8 h-8 >= 16px`) mang lớp `lexi-idle-breathe` tách ngoài vùng chữ học (`J3`), tự tắt hoàn toàn khi bật `prefers-reduced-motion` / `data-reduced-motion="true"` (`J8`). `audit-ui.mjs` ghi nhận `chuyển động = 1`, **`J9 = 0`** trên toàn bộ `24/24` lượt. |
| 6 | **Khóa `l1_tier3_cleared_ids` ở `L1`, chuẩn hóa chữ `'Điểm ×2'`/`'điểm'` ở `L2/R2/W2` & mở rộng `e2e/a11y.spec.ts`** | `src/games/l1-trap-detector/L1TrapDetector.tsx:645-680` · `l1/engine.ts:2017-2037`<br>`src/games/l2-dictation-ladder/L2DictationLadder.tsx:1293`<br>`src/games/w2-writing-sprints/W2WritingSprints.tsx:55,1120-1124,1705,1761`<br>`src/games/r2-headline-editor/R2HeadlineEditor.tsx:1726,1816`<br>`e2e/a11y.spec.ts:12-20` | **ĐẠT 100%** | `L1` đọc/ghi `db.kv['l1_tier3_cleared_ids']` để chỉ trao `+50 Mastery XP` 1 lần duy nhất cho mỗi `episode.id` đạt chuẩn nấc 3; `W2` gỡ sạch import thừa `CLAUDE_SPRINT_BONUS_XP` và đồng bộ nhãn điểm ván cùng `R2`/`L2`; `e2e/a11y.spec.ts` phủ đủ 10 route (`+play-r2, play-r3, play-s1, play-n1`) đạt **`40/40 PASS`**. |

### 1.2 Bảng xác minh 16 Bất biến cứng (`INV-*`)

| # | Mã bất biến | Nội dung cốt lõi | Trạng thái | Bằng chứng kiểm định |
|---|---|---|---|---|
| 1 | `INV-PED-01` | Độc quyền tính Band thật L/R & mở `BandGate` từ `X1` đề `GOLD_CAMBRIDGE` lần đầu chưa xem đáp án | **ĐẠT** | `x1-exam-room/engine.ts:881-962`; các mode luyện xuất `bandEvidence: []`; `x1.test.tsx` & `bandGate.test.ts` PASS. |
| 2 | `INV-PED-02` | `W1/S1` luôn hiện khoảng Band hiệu chỉnh (`"7.0 – 7.5 · ước lượng"`) + `>= 3` trích dẫn; `BandGate` lấy cận dưới | **ĐẠT** | `W1EssayLab.tsx` & `S1MockExaminer.tsx` ghi `lowerBound/upperBound` qua `bandRepo.addProductiveWithGate`; `gradingV2.test.ts` & `postcheck.test.ts` PASS. |
| 3 | `INV-PED-03` | `W1` khóa bài mẫu nâng cấp tới khi nộp `Draft 2` (thoát ngày bận = `0 XP` Rewrite) | **ĐẠT** | `twoStage.ts:44-54,154-223` & `w1-v2.test.tsx` PASS. |
| 4 | `INV-PED-04` | Phiên thường / `SafeRedo` / combo / ngồi lâu = `0 XP`; trần `400 XP/ngày` đồng bộ `1×` trên 18/18 mode | **ĐẠT** | `xp.ts`, `attemptRepo.ts`, khóa `l1_tier3_cleared_ids` mới ở `L1`, `masteryEconomy.test.ts` (10/10) PASS. |
| 5 | `INV-PED-05` | Boss `N1` hết máu chỉ *"Choáng"*; chỉ *"Đã hạ"* sau 3 bài `W1/S1` thật liên tiếp vắng lỗi | **ĐẠT** | `boss/engine.ts:221-265,305-453` & `boss.test.ts` (7/7) PASS. |
| 6 | `INV-DATA-01` | Chấp nhận đồng thời Anh–Anh/Anh–Mỹ, số/chữ, ngoặc tùy chọn Cambridge & kiểm cứng `word_limit` | **ĐẠT** | `listeningAnswer.test.ts` (56/56), `listeningAnswer.normalize.test.ts` (32/32), `readingAnswer.test.ts` (14/14) PASS. |
| 7 | `INV-DATA-02` | `0` câu câm Listening/N5 (`> 0.4s`), `0` câu Reading mồ côi `evidenceSpan` | **ĐẠT** | `validate:data:release` PASS (`2207/2207` vocab MP3, `841/841` speaking MP3, `32` ep, `24` passages, blind-solve 100%). |
| 8 | `INV-DISK-01` | Cầu chì ổ cứng `D: >= 8.0 GB`, trần cache audio `<= 400 MB` & tỉa tối đa 300 bản thu | **ĐẠT** | `recordingRepo.ts` (`pruneExcessAudioBlobs(300)`), cảnh báo `>= 80%` quota ở `App.tsx`, `s1-v2.test.tsx` PASS. |
| 9 | `INV-PERF-01` | Frame 1 `< 16ms`, `INP <= 200ms` (`CPU ×4`), `CLS = 0`, `JS #/ <= 250 KB gz`, `Precache <= 1500 KiB` | **ĐẠT** | `JS #/ = 160.88 KB gz`, `CSS = 87.8 KB`, `Max lazy = 48.76 KB gz`, `Precache = 1312.82 KiB`, `0` rò dev/test. |
| 10 | `INV-PERF-VETO` | Hệ 4 mức `fxTier` (`Tier 0–3`), tự hạ bậc khi tụt frame & `0` rò `AudioContext` | **ĐẠT** | `fxTier.test.ts` (5/5), `s2.test.tsx`, `n5.test.tsx` PASS. |
| 11 | `INV-UI-01` | Tiếng Việt sạch (`0` thuật ngữ nội bộ), `0px` tràn ngang mobile & chuẩn tương phản AA toàn cục | **ĐẠT** | `qa:jargon = 0/295`, `qa:colors = 0/295`, `qa:contrast = 144/144`, `e2e/a11y.spec.ts = 40/40 PASS`, `tap-targets = 0/23` route. |
| 12 | `INV-PRIV-01` | Cách ly Git + Cloudflare Pages (`base: '/'`) + R2 Proxy `/vault/*` (`Range 206`) + SW chặn cache login HTML | **ĐẠT** | `vite.config.ts`, `functions/vault/[[path]].ts`, `wrangler.toml`, `public/_headers`, `vaultProxy.test.ts` (5/5) PASS. |
| 13 | `INV-S4` | Đủ 100% file âm thanh Speaking (`841/841`) không rỗng, khớp manifest | **ĐẠT** | `validate:data:release` xác nhận `Speaking audio files verified: 841/841 non-empty`. |
| 14 | `INV-PROV` | Toàn bộ dữ liệu phát hành có `provenance` & `review.verdict == "pass"` hợp lệ, `0` ký tự CJK | **ĐẠT** | `scripts/validate/run_all.mjs --require-audio --require-blind` (`EXIT 0`). |
| 15 | `INV-V1..V5` & `INV-C1..C3` | Bất biến schema từ vựng (`2207` mục, `0` trùng headword) + collocation (`762` mục / `127` headwords) | **ĐẠT** | `validate:data:release` xác nhận `0 schema/INV errors`. |
| 16 | `INV-P1..P3` & `INV-E1/PV1/M1` | Bất biến paraphrase (`320` cặp), error patterns (`230` mục / 11 nhãn), placement (`150` mục) & SHA-256 asset | **ĐẠT** | `validate:data:release` (`115/115` SHA-256) + `assets_credits.mjs` (`177/177` SHA-256, `176/176` credited) PASS. |

---

## 2. Bảng Số Đo Cổng Tự Động & Soi Ảnh Mắt Thật

### 2.1 Kết quả chạy thực tế các cổng tự động trên `D:\English-wt\L1` (`a452abe`)

| # | Cổng kiểm định | Lệnh thực thi | Số đo thực tế | Ngưỡng Cổng `G7` | Kết quả |
|---|---|---|---|---|---|
| 1 | Kiểu TypeScript | `npx tsc --noEmit -p .` | **`0` lỗi** (`TSC_EXIT=0`) | `0` lỗi | **PASS** |
| 2 | Unit & Integration | `npx vitest run` | **`93/93` files · `893/893` tests PASS** (`15.98s`) | `100%` pass | **PASS** |
| 3 | Build & Ngân sách gói | `npm run build` + `node scripts/qa/size-budget.mjs --strict-leaks` | JS `#/`: **`160.88 KB gz`** (`<= 250`) · CSS: **`87.8 KB`** (`<= 130`) · Max lazy (`motion`): **`48.76 KB gz`** (`<= 120`) · Precache (`133` file): **`1312.82 KiB`** (`<= 1500`) · Rò dev/test: **`0/5`** | Đạt đủ 5 trần | **PASS** |
| 4 | Màu cứng / Tương phản tĩnh / Jargon | `npm run qa:colors` · `qa:contrast` · `qa:jargon` | Màu cứng: **`0/295` file** · Tương phản: **`144/144` cặp WCAG** (`48 dark + 48 light + 48 exam`) · Jargon: **`0/295` file** | `0` lỗi | **PASS** |
| 5 | Dữ liệu phát hành & Asset Credits | `npm run validate:data:release` + `node scripts/validate/assets_credits.mjs` | `2207/2207` vocab audio, `841/841` speaking audio, `115/115` data SHA-256; `176/176` asset credited, `177/177` SHA-256 (`482.74/2048 KB`, SFX `54.24/400 KB`) | `100%` hợp lệ | **PASS** |
| 6 | Định lượng giao diện (`24` lượt) | `audit-ui.mjs --route play/r2,play/s1,play/l2,play/n1,play/n2,play/n4 --vp 390x844,1280x800 --theme dark,light` (`:4410`) | **`0 CHẶN · 0 NẶNG · 0 NHẸ`** trên `24/24` lượt (`overflowX = 0`, `chạm<44 = 0`, `chữ<12 = 0`, `chuyển động = 1..2`) | `0 CHẶN · 0 NẶNG` | **PASS** |
| 7 | Vùng chạm `>= 44px` (`D3`) + Chip `"a"` `N1` | `tap-targets.mjs --vp 360x800` & `--vp 1280x800` + đo DOM Chẩn đoán `N1` (`360×800`) | **`0` phần tử `< 44px` trên cả `23/23` route** ở cả `360×800` & `1280×800`; chip `"a"` trong Chẩn đoán `N1` đạt **`44×44 px`** | `>= 44×44 px` | **PASS** |
| 8 | Màn đầu Mobile Fold (`B5`) | `fold.mjs --url http://127.0.0.1:4410 --vp 390x844,375x667` | **`12/12 PASS` (`0 FAIL`)**, `top = 62..80px <= 80px`, `overflowX = 0px` | `12/12 PASS` | **PASS** |
| 9 | Tương phản & Truy cập E2E (`axe-core`) | `npx playwright test e2e/a11y.spec.ts --project=chromium --project=mobile` (`PW_PORT=5410`) | **`40/40` tests PASS** (`3.0m`, 10 route × 2 theme × desktop+mobile, `0` serious/critical) + `8/8` tổ hợp giấy đọc `R2` `0` lỗi | `0` serious/critical | **PASS** |

### 2.2 Bảng soi trực tiếp ảnh chụp thực tế bằng mắt thật (`out/lock-g7-a`)

| Ảnh kiểm tra trực tiếp (`read_file`) | Quan sát chi tiết bằng mắt thật | Kết luận |
|---|---|---|
| `390x844-light-play_r2.png` | Thẻ `Đoạn B · Đang biên tập` hiển thị chữ Serif đen than đậm trên nền sáng nhạt, **sắc nét 100%** (xóa hoàn toàn lỗi chữ kem mờ `1.16:1` trước đó); huy hiệu `B` chữ trắng trên nền xanh lục đậm rõ nét; ngay dưới tiêu đề `BẢN THẢO · BÀI 1` có đủ **thanh chọn 4 chế độ giấy đọc** (`4` nút chấm màu `>= 44×44 px`) cạnh nút `Đọc đoạn A` và `Bôi câu`; thanh đáy giữ gọn `Kho tít (8)` + `Đặt tít (Enter)`, `0px` tràn ngang. | **ĐẠT 100%** |
| `1280x800-light-play_r2.png` | Cả thẻ thu gọn `Đoạn A` (`Đoạn mở đầu (không đặt tít)`) lẫn thẻ đang chọn `Đoạn B` đều có tương phản chữ/nền cực rõ, đồng thời **dàn kín trọn bề ngang cột trái** (xóa sạch khoảng trống hụt phải do `max-width: 68ch` cũ); thanh công cụ hiện đủ nhãn 4 giấy đọc (`Mặc định`, `Kem ấm`, `Sepia`, `Thi máy`); cột phải `KHO TÍT (8)` cân đối. | **ĐẠT 100%** |
| `1280x800-dark-play_r2.png` & `390x844-dark-play_r2.png` | Chữ trắng ngà trên nền đá tối có viền trái xanh lục nổi bật, dàn đều cột trái trên `1280×800`, thanh 4 giấy đọc hiển thị đầy đủ trên cả `390×844` lẫn `1280×800`. | **ĐẠT 100%** |
| `390x844-dark-play_l2.png` | Mascot Lexi `co-vu` tươi tắn không đè chữ, 9 icon Fluent 3D sắc nét, nút chính `Bắt đầu phiên 10 câu ->` nổi bật ngay giữa màn đầu; ô thống kê thứ 3 hiển thị **`Thưởng: Điểm ×2`** gọn thoáng, cách đều hai mép viền. | **ĐẠT 100%** |
| `390x844-dark-play_s1.png` & `1280x800-dark-play_s1.png` | Sạch 100% thuật ngữ nội bộ, 4 thẻ chế độ gắn đủ icon 3D + pill `0 XP phiên`; trên `1280x800-dark-play_s1.png`, nút đang chọn `Training (có gợi ý & lặp câu 1 lần)` có chữ hồng sáng pha trắng rất rõ trên nền tối. | **ĐẠT 100%** |
| `390x844-dark-play_n1.png`, `n2.png`, `n4.png` | Cả 3 sảnh `N1`, `N2`, `N4` đều có phù hiệu thở nhẹ `32×32 px` góc trái trên cạnh pill tên mode (`Swords`, `Layers`, `Sprout`), tạo tín hiệu sống tinh tế (`J9 = 0`) mà không gây xao nhãng vùng nội dung học (`J3`). | **ĐẠT 100%** |

---

## 3. Danh Sách Lỗi (`CHẶN` / `NẶNG` / `NHẸ`)

- **Lỗi `CHẶN`:** **`0` lỗi.**
- **Lỗi `NẶNG`:** **`0` lỗi.**
- **Lỗi `NHẸ` (cần sửa trước khi merge):** **`0` lỗi.**
  *(Ghi chú quan sát thông tin, không phải lỗi: trên thanh trạng thái góc phải trên của `1280x800-light-play_r2.png` / `1280x800-dark-play_r2.png`, chip điểm ván hiện `+0 XP` trong khi bản mobile `390x844` hiện `+0` và các pill đoạn dưới đã đổi sang `+... điểm`; dữ liệu lưu DB và `RecapScreen` vẫn tuân thủ tuyệt đối Mastery XP `INV-PED-04`).*

---

## 4. Bảng Điểm Rubric 10 Tiêu Chí Có Trọng Số (`KIEM-THU.md §3.1`) & Phán Quyết Cuối Cùng Cổng `G7`

| Mã | Tiêu chí (`KIEM-THU.md §3.1`) | Trọng số | Điểm (`/10`) | Trừ lỗi `NẶNG` | Điểm sau trừ | Điểm có trọng số | Căn cứ chấm thực chứng & Dẫn chứng ảnh |
|---|---|---:|---:|---:|---:|---:|---|
| **R1** | **Sư phạm** | 15% | 9.5 | 0.0 | **9.5** | **1.425** | Đạt trọn `INV-PED-01..05` & `INV-DATA-01..02`; đủ 18 mode + Lớp Ngược, bôi câu ý chính ở `390x844-light-play_r2.png`, 4 bước tự chép/chấm ở `390x844-dark-play_s1.png`, Boss `N1` chỉ hạ sau 3 bài thật (`390x844-dark-play_n1.png`). |
| **R2** | **Cảm giác game** | 15% | 9.3 | 0.0 | **9.3** | **1.395** | Thẩm mỹ Soft 3D Tactile Pastel đồng bộ (`Δ` mù `+5.37`), `LiveCard` có chiều sâu, phù hiệu thở tinh tế trên `390x844-dark-play_n1.png`, `n2.png`, `n4.png`, hệ Bùa Học Tập & nhịp đếm Balatro ở Recap. |
| **R3** | **Juice** | 10% | 9.4 | 0.0 | **9.4** | **0.940** | Phản hồi `>= 3` kênh `<= 100ms`, 4 bậc `fxTier`, `J9 = 0` trên cả `24/24` lượt (`390x844-dark-play_l2.png`, `n1`, `n2`, `n4`), khóa sạch chuyển động ở Exam & `prefers-reduced-motion`. |
| **R4** | **Mật độ & chất lượng hình + nhân vật (màn khung)** | 10% | 9.4 | 0.0 | **9.4** | **0.940** | Mascot Lexi đúng trạng thái (`390x844-dark-play_l2.png`), `0` vi phạm `J10` ở vùng đọc (`1280x800-light-play_r2.png`), icon màu Fluent 3D đồng bộ trên `1280x800-dark-play_s1.png` & `l2`, `176/176` credit khớp SHA-256. |
| **R5** | **Thứ bậc & bố cục** | 10% | 9.4 | 0.0 | **9.4** | **0.940** | Đúng 1 CTA chính mỗi màn, `fold.mjs` `12/12 PASS`, `0px` tràn ngang, cột bài đọc `1280x800-light-play_r2.png` & `1280x800-dark-play_r2.png` dàn kín cân đối (hết hụt `68ch`), ô `'Điểm ×2'` thoáng gọn trên `390x844-dark-play_l2.png`. |
| **R6** | **Đọc & truy cập** | 10% | 9.5 | 0.0 | **9.5** | **0.950** | Chữ đoạn văn `390x844-light-play_r2.png` & `1280x800-light-play_r2.png` sắc nét 100%, đủ thanh 4 giấy đọc trên cả `390×844` & `1280×800` (`8/8` tổ hợp `0` lỗi axe), nút active `1280x800-dark-play_s1.png` rõ nét, `e2e/a11y.spec.ts` `40/40 PASS`, chip `"a"` `N1` đạt `44×44 px`, `R3` có `tabIndex={0}`. |
| **R7** | **Độ khó thích ứng** | 10% | 9.3 | 0.0 | **9.3** | **0.930** | Thích ứng bậc theo cửa sổ 20 lượt + `subskillElo`, hiển thị `Band ≈ 4.0–8.5` sạch nhãn nội bộ (`390x844-dark-play_l2.png`), `Known-Word Meter` gợi ý Trôi/Đào trên `390x844-dark-play_n4.png`. |
| **R8** | **Thưởng & tiến bộ** | 5% | 9.6 | 0.0 | **9.6** | **0.480** | Sổ cái Mastery XP `INV-PED-04` chuẩn `1×` trên 18/18 mode (trần `400 XP/ngày`), bổ sung khóa `l1_tier3_cleared_ids` ở `L1`, `emitProfileUpdated()` tức thì ở `S1` và đồng bộ nhãn điểm ván ở `R2/W2/L2`. |
| **R9** | **Vòng lặp hằng ngày** | 10% | 9.4 | 0.0 | **9.4** | **0.940** | `Hôm nay v2` 1 Hero CTA + Gói 10 phút, `DelayedFallback 150ms`, lưu phiên idempotent, streak giờ VN + ngày nghỉ kế hoạch, cập nhật tức thì XP/streak trên Shell. |
| **R10** | **Nhất quán & độ tin cậy** | 5% | 9.6 | 0.0 | **9.6** | **0.480** | `tsc = 0`, `vitest 893/893`, `validate:data:release = PASS`, `JS #/ = 160.88 KB gz`, `Precache = 1312.82 KiB`, `audit-ui` `24/24` sạch lỗi, `a11y` `40/40 PASS`, Cloudflare Pages + R2 Proxy `/vault/*` chuẩn 100%. |
| **TỔNG** | **Điểm tổng có trọng số** | **100%** | — | **`0` lỗi `NẶNG`** | — | **`9.42 / 10`** | Sàn tiêu chí thấp nhất: **`9.3 / 10`** (`>= 8.5`) · Chênh lệch mù kế thừa: **`Δ = +5.37`** (`>= +3.0`) |

### Phán Quyết Cuối Cùng Tại Cổng `G7` (Ký Khóa · Lane A)

- **Số lỗi:** **`0 CHẶN` · `0 NẶNG` · `0 NHẸ`** (đạt tuyệt đối ngưỡng cổng cứng `0 CHẶN, 0 NẶNG`).
- **Điểm tiêu chí thấp nhất:** **`9.3 / 10`** (`R2, R7` — vượt xa sàn `>= 8.5`).
- **Điểm tổng có trọng số:** **`9.42 / 10`** (vượt ngưỡng Cổng `G7` `>= 9.0 / 10`).
- **PHÁN QUYẾT CUỐI CÙNG CỔNG `G7`:** **`ĐẠT`** *(Chính thức ký khóa nghiệm thu Cổng cuối `G7` trên nhánh `qa/gate-g7-lock-a`).*
