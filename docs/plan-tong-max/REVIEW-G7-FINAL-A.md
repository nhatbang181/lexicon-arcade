# REVIEW HẬU KIỂM ĐỘC LẬP CUỐI CÙNG — CỔNG `G7` (LANE A)

- **Reviewer:** `rv-g7-final-a` (kiểm định độc lập mù chéo, không đọc bài/file của Lane B)
- **Worktree & Nhánh:** `D:\English-wt\L1` · `qa/gate-g7-final-a` (gốc `71c6392`, kiểm chứng bản vá `3ff9dcf` / merge `7c781f7`)
- **Cổng mạng cô lập:** `PW_PORT=5410` · `PW_PREVIEW_PORT=4410` · `PW_CHANNEL=chrome` · `PERF_STRICT=1`
- **Tóm tắt điều hành:** Bản vá `3ff9dcf` đã **khép kín hoàn toàn sổ cái Mastery XP (`INV-PED-04`) trên cả 18/18 chế độ** (đồng bộ `1×` hai khóa `daily_mastery_xp_v1` & `mastery_xp_daily_${dateKey}`, sát trần `380/400` cộng đúng `+20 XP` dừng ở `400/400`, xóa sạch lỗi ghi đúp `2×`), đồng thời vượt qua **100% cổng tự động & E2E** (`tsc = 0`, `vitest = 93/93 files · 893/893 tests`, `validate:data:release = PASS`, `size-budget = PASS`, `fold = 12/12`, `tap-targets 360 & 1280 = 0 lỗi / 23 route`, `audit-ui = 0 CHẶN · 0 NẶNG · 0 NHẸ`, Playwright E2E = `43/43 PASS`). Tuy nhiên, bước **soi ảnh chụp thực tế bằng mắt thật** trên `/play/r2` ở **Theme Sáng (`light`)** phát hiện **01 lỗi hồi quy mức `CHẶN` (`[A-FINAL:CHẶN-01]`, vi phạm `LUAT.md D2` & `KIEM-THU.md §4`)** do đoạn văn đang biên tập trong `R2HeadlineEditor` bị chữ kem nhạt `#E6E2DA` trên nền trắng xám `#F1F3F8` (tương phản **`1.16 : 1` < `4.5 : 1`**). Do còn `1 CHẶN` (và `R6 = 7.5 < 8.5`), phán quyết trung thực tại Cổng `G7` là **`KHÔNG ĐẠT`** (chỉ cần sửa gọn 3 dòng CSS/JSX ở `R2HeadlineEditor.tsx` là đóng dứt điểm).

---

## 1. Bảng Xác Minh Hạng Mục Vá (`3ff9dcf`) & 16 Bất Biến Hệ Thống (`INV-*`)

### 1.1 Xác minh chi tiết bản vá `3ff9dcf` (Sổ cái Mastery XP 18/18 mode & Chỉnh sửa UI)

| # | Hạng mục kiểm chứng | Tọa độ mã nguồn & Test xác nhận | Kết quả | Bằng chứng kỹ thuật |
|---|---|---|---|---|
| 1 | **`N2OverviewForge` đồng bộ sổ cái `1×`** | `src/games/n2-overview-forge/N2OverviewForge.tsx:218,232-261`<br>`src/core/gamification/masteryEconomy.test.ts:211-266` | **ĐẠT** | Đọc `readDailyMasteryXpEarnedInDb(db)`, bỏ tự ghi khóa ngày vào `db.kv` trước, gọi `attemptRepo.saveSession` + `emitProfileUpdated()` ghi nguyên tử `attempts` + `profile.xp` + `streak` + 2 khóa KV đúng `1×` (`+30 XP` dạng biểu đồ mới). |
| 2 | **Xóa lỗi ghi đúp `2×` ở `N3, N4, S2, R3, S1, W1` & kiểm sát trần `380/400`** | `N3BackTranslation.tsx:350-384` · `n3/engine.ts:552-603`<br>`N4InputGarden.tsx:464-493` · `n4/engine.ts:503-566`<br>`S2ThreeSecondRule.tsx:258-309` · `s2/engine.ts:424-510`<br>`R3GapFiller.tsx:197-229` · `s1/engine.ts:2040-2090`<br>`W1EssayLab.tsx:682-714,1457-1477`<br>`masteryEconomy.test.ts:268-378` | **ĐẠT** | Luồng `.tsx` của `N3/N4/S2` truyền `persistDailyLedger: false` để `attemptRepo.saveSession` độc quyền chốt sổ KV; `R3` bỏ `kv.bulkPut` khóa ngày lẻ; `S1` & fallback `W1` đi qua `claimDailyMasteryXpInDb` đồng bộ cả `daily_mastery_xp_v1` lẫn `mastery_xp_daily_${dateKey}`. Unit test tại mốc `380/400 XP` xác nhận cả `N3 (+60 thô)`, `N4 (+50 thô)`, `S2 (+30 thô)` đều cộng đúng **`+20 XP`** vào `profile.xp` và dừng đúng **`400/400`**. |
| 3 | **8 game nền V3 (`V1, V2, V3, R1, R2, L1, L2, W2`) + `N1, N5, X1`: XP lưu DB & `RecapScreen` thuần Mastery XP + nhãn sảnh khớp thực tế** | `V1DailyRun.tsx:385-404,1970-2009` · `v1/engine.ts:3779-3862`<br>`V2CollocationForge.tsx:289-290,932-946`<br>`V3ParaphraseRadar.tsx:259-260,731-748` · `V3SubmodesPanel.tsx:194-223`<br>`R1TfngJudge.tsx:620-662,922-970,1830-1846,1998-2058`<br>`R2HeadlineEditor.tsx:257-305,740-784`<br>`L1TrapDetector.tsx:434,645-661,798-804,1378-1393`<br>`L2DictationLadder.tsx:758,1058,1105-1124,1293-1294,1685-1697`<br>`W2WritingSprints.tsx:855-856,1264,1604-1620` | **ĐẠT** *(kèm 3 ghi chú `NHẸ`)* | `0` nhân combo vào XP, `0 XP` cho `session_complete` / `isRetry` / `SafeRedo` / `examMode`. `V1` chỉ cộng `card_mastered_first (+10)`, `card_stage4_sentence (+5)`, `card_face_unlocked (+5)`; `V2` & `W2` & `N5` = `0 XP` phiên thường; `V3` = `+10 XP` khi Câu đố ngày đạt `3/3` lần đầu/ngày; `R1/R2/L1` = `+50 XP` (`lr_section_tier3_budget`); `L2` = `+40 XP` (`lr_time_tier_unlock`). Nhãn sảnh `L1, L2, W1, W2` đã khớp cơ chế thật (xem thêm `NHẸ-01..03`). |
| 4 | **Chỉnh sửa UI: `S2` pill `flex-wrap min-w-0`, icon 3D & đệm sảnh `S1/S2`** | `S2ThreeSecondRule.tsx:565-650`<br>`S1MockExaminer.tsx:1685-1725` | **ĐẠT** | Dải pill đầu sảnh `S2` bọc `flex-wrap items-center gap-2 min-w-0`, `0px` tràn ngang trên `390×844`. Sảnh `S1` (4 thẻ mode) và `S2` (3 thẻ vòng luyện) đều gắn icon màu Fluent 3D `32×32 px` sắc nét, thu gọn padding vừa vặn màn đầu. |
| 5 | **9 vị trí `text-[11px]` → `text-xs` (`>= 12px`) & vùng chạm `>= 44px` ở `N1`, `N2`** | `ConnectorDiet.tsx:204`, `ExplanationV2Card.tsx:311`, `GradingPanel.tsx:424,1331`, `PlanGate.tsx:391`, `N2OverviewForge.tsx:683`, `R3GapFiller.tsx:767`, `S1MockExaminer.tsx:2755`, `V2SprintRunner.tsx:371`<br>`N1ErrorBoss.tsx:449` · `N2OverviewForge.tsx:664-679` | **ĐẠT** | Đủ 9/9 vị trí nâng lên `text-xs` (`12px`), `audit-ui.mjs` đo `tinyText = 0` trên toàn bộ 28 lượt. Chip từ chẩn đoán `N1` đạt `min-h-[44px]` và nút chip gỡ nhóm Bước 2 `N2` gộp thành `<button>` `min-h-[44px] min-w-[44px]`. |
| 6 | **Nhãn `"Kho Kim Cương"` trên `/library` (`1280×800`) & nhãn TTS dự phòng ở `N4`** | `src/app/screens/PlaceholderScreens.tsx:364-396`<br>`src/games/n4-input-garden/N4InputGarden.tsx:562` | **ĐẠT** | Tách hàng số + icon `32×32 px` ở trên và nhãn cấp độ bền ở dưới (bỏ `truncate`), hiển thị trọn vẹn chữ `"Kho Kim Cương"` không cắt `…` trên cả Dark & Light `1280×800`. Nút TTS `N4` ghi rõ `"Nghe giọng trình duyệt (dự phòng)"` / `"Dừng giọng trình duyệt"`. |
| 7 | **Thanh chọn 4 Chế độ Giấy đọc trên `R2HeadlineEditor`** | `src/games/r2-headline-editor/R2HeadlineEditor.tsx:1542-1583,1617-1626,1661-1663`<br>`src/games/_shared/PassageView.tsx:87-99`<br>`src/design/tokens.css:224,249-254` | **KHÔNG ĐẠT (`CHẶN`)** | Thanh chọn 4 giấy đọc hoạt động tốt trên Desktop Dark Theme (`1280x800-dark-play_r2.png`), **nhưng** ở **Theme Sáng (`light`)** với chế độ mặc định `"Mặc định"`, thẻ `<div className="reading-prose ..." data-paper="night">` kích hoạt `.reading-prose[data-paper="night"]` (`--color-text: #E6E2DA`) trong khi `[data-theme="light"]` giữ `--color-surface-2: #F1F3F8`, làm đoạn văn đang biên tập (`isActive`) bị chữ kem nhạt trên nền trắng xám (**tương phản `1.16 : 1`**, xem `[A-FINAL:CHẶN-01]`). |

### 1.2 Bảng xác minh 16 Bất biến cứng (`INV-*`)

| # | Mã bất biến | Nội dung cốt lõi | Trạng thái | Bằng chứng kiểm định |
|---|---|---|---|---|
| 1 | `INV-PED-01` | Độc quyền tính Band thật L/R & mở `BandGate` từ `X1` đề `GOLD_CAMBRIDGE` lần đầu chưa xem đáp án | **ĐẠT** | `x1-exam-room/engine.ts:881-962`; `L1/R1/R2/R3` xuất `bandEvidence: []`; `x1.test.tsx` (6/6) & `bandGate.test.ts` (8/8) PASS. |
| 2 | `INV-PED-02` | W1/S1 luôn hiện khoảng Band hiệu chỉnh (`"7.0 – 7.5 · ước lượng"`) + `>= 3` trích dẫn; `BandGate` lấy cận dưới | **ĐẠT** | `W1EssayLab.tsx:1532-1567` & `S1MockExaminer.tsx:1307-1321` truyền `lowerBound/upperBound` vào `bandRepo.addProductiveWithGate`; `gradingV2.test.ts` & `postcheck.test.ts` PASS. |
| 3 | `INV-PED-03` | W1 khóa bài mẫu nâng cấp tới khi nộp Draft 2 (bấm thoát ngày bận = `0 XP` Rewrite) | **ĐẠT** | `W1EssayLab.tsx:1439-1483`, `w1-v2.test.tsx` (6/6) & `e2e/modes-batch4.spec.ts` #31 PASS. |
| 4 | `INV-PED-04` | Phiên thường / `SafeRedo` / combo / ngồi lâu = `0 XP`; trần `400 XP/ngày` đồng bộ trên 18 mode | **ĐẠT** | `xp.ts:317-537`, `attemptRepo.ts:236-272,499-542`, `masteryEconomy.test.ts` (10/10) PASS. |
| 5 | `INV-PED-05` | Boss `N1` hết máu chỉ *"Choáng"*; chỉ *"Đã hạ"* sau 3 bài `W1/S1` thật liên tiếp vắng lỗi | **ĐẠT** | `N1ErrorBoss.tsx:343-348`, `boss.test.ts` (7/7) & `e2e/modes-batch4.spec.ts` #32 PASS. |
| 6 | `INV-DATA-01` | Chấp nhận đồng thời Anh–Anh/Anh–Mỹ, số/chữ, ngoặc tùy chọn Cambridge & kiểm `word_limit` | **ĐẠT** | `listeningAnswer.test.ts` (56/56), `listeningAnswer.normalize.test.ts` (32/32), `readingAnswer.test.ts` (14/14) PASS. |
| 7 | `INV-DATA-02` | `0` câu câm Listening/N5 (`> 0.4s`), `0` câu Reading mồ côi `evidenceSpan` | **ĐẠT** | `validate:data:release` PASS (`2207/2207` vocab audio, `841/841` speaking audio, `32` ep, `24` passages, blind-solve 100%). |
| 8 | `INV-DISK-01` | Cầu chì ổ cứng `D: >= 8.0 GB`, trần cache audio `<= 400 MB` & giữ tối đa 300 bản thu | **ĐẠT** | `recordingRepo.ts:4,12-14,82-111`, `App.tsx:73-95` (cảnh báo `>= 80%` quota), `s1-v2.test.tsx` PASS. |
| 9 | `INV-PERF-01` | Frame 1 `< 16ms`, `INP <= 200ms` (`CPU ×4`), `CLS = 0`, `JS #/ <= 250 KB gz`, `Precache <= 1500 KiB` | **ĐẠT** | `JS #/ = 160.9 KB gz`, `CSS = 87.53 KB`, `Max lazy = 48.76 KB gz`, `Precache = 1312.55 KiB`; `INP` (`CPU ×4`): `V1 64ms`, `R3 72ms`, `N1 128ms`, `N2 24ms`. |
| 10 | `INV-PERF-VETO` | Hệ 4 mức `fxTier` (`Tier 0–3`), tự hạ bậc khi rớt frame & `0` rò `AudioContext` | **ĐẠT** | `fxTier.test.ts` (5/5), `s2.test.tsx` #6, `n5.test.tsx` #6 & `e2e/speaking-suite.spec.ts` #43 (10 chu kỳ vào/ra `0` rò `AudioContext`). |
| 11 | `INV-UI-01` | Tiếng Việt sạch (`0` thuật ngữ nội bộ) & `0px` tràn ngang mobile `375×667`, `390×844`, `1280×800` | **ĐẠT** *(phần tràn & jargon)* | `qa:jargon = 0`, `qa:colors = 0`, `fold.mjs` (`390` & `375`) `0px` tràn ngang, `audit-ui` 28 lượt `overflowX = 0` (riêng lỗi tương phản `D2` trên `R2` Light ghi nhận tại `[A-FINAL:CHẶN-01]`). |
| 12 | `INV-PRIV-01` | Cách ly Git + Cloudflare Pages (`base: '/'`) + R2 Proxy `/vault/*` (`Range 206`) + SW chặn cache login HTML | **ĐẠT** | `vite.config.ts:75,144-225`, `functions/vault/[[path]].ts:1-226`, `wrangler.toml`, `public/_headers`, `vaultProxy.test.ts` (5/5) PASS. |
| 13 | `INV-S4` | Đủ 100% file âm thanh Speaking (`841/841`) không rỗng, khớp manifest | **ĐẠT** | `npm run validate:data:release` xác nhận `Speaking audio files verified: 841/841 non-empty`. |
| 14 | `INV-PROV` | Toàn bộ dữ liệu phát hành có nguồn gốc (`provenance`) & `review.verdict == "pass"` hợp lệ, `0` ký tự CJK | **ĐẠT** | `scripts/validate/run_all.mjs --require-audio --require-blind` (`0` lỗi trên toàn bộ kho dữ liệu). |
| 15 | `INV-V1..V5` & `INV-C1..C3` | Chuẩn schema & bất biến từ vựng (`2207` mục, `0` trùng headword) + collocation (`762` mục / `127` headwords) | **ĐẠT** | `validate:data:release` xác nhận `vocab/words.json: 2207 items (0 schema/INV errors)` & `collocations.json: 762 items`. |
| 16 | `INV-P1..P3` & `INV-E1/PV1/M1` | Bất biến paraphrase (`320` cặp 4 bậc), error patterns (`230` mục / 11 nhãn), placement (`150` mục) & SHA-256 manifest | **ĐẠT** | `validate:data:release` (`manifest.json: 115/115 SHA-256`) + `assets_credits.mjs` (`177/177 SHA-256`, `176/176` credited) PASS. |

---

## 2. Bảng Số Đo Cổng Tự Động & Soi Ảnh Thực Tế

### 2.1 Kết quả chạy cổng kỹ thuật thực tế trên `D:\English-wt\L1`

| # | Cổng kiểm định | Lệnh thực thi | Kết quả đo thực tế | Ngưỡng Cổng `G7` | Đánh giá |
|---|---|---|---|---|---|
| 1 | Kiểu TypeScript | `npx tsc --noEmit -p .` | **`0` lỗi** (`exit 0`) | `0` lỗi | **PASS** |
| 2 | Unit & Integration | `npx vitest run` | **`93/93` files · `893/893` tests PASS** (`13.41s`) *(lượt đầu chạy song song tải nặng CPU có 1 nháy timeout ở `x1.test.tsx`, chạy lại đơn lẻ & toàn bộ `93/93` đều xanh 100%)* | 100% pass | **PASS** |
| 3 | Dữ liệu phát hành | `npm run validate:data:release` | **`0` lỗi** (`2207/2207` vocab audio, `841/841` speaking audio, `115/115` manifest SHA-256) | `0` lỗi | **PASS** |
| 4 | Nguồn & SHA-256 Asset | `node scripts/validate/assets_credits.mjs` | **`176/176` file credited · `177/177` SHA-256 · `3/3` PWA icons** (`482.74 / 2048 KB`, SFX `54.24 / 400 KB`) | 100% khớp | **PASS** |
| 5 | Màu cứng (`D1`) | `npm run qa:colors` | **`0` chỗ / `0` file** (quét `295` file) | `0` | **PASS** |
| 6 | Tương phản biến tĩnh | `npm run qa:contrast` | **`144/144` cặp đạt WCAG** (`dark: 48`, `light: 48`, `exam: 48`, `0` dưới ngưỡng) | `144/144` | **PASS** |
| 7 | Thuật ngữ nội bộ (`D7`) | `npm run qa:jargon` | **`0` chỗ** (quét `295` file) | `0` | **PASS** |
| 8 | Build & Ngân sách gói | `npm run build` + `node scripts/qa/size-budget.mjs --strict-leaks` | JS `#/`: **`160.90 KB gz`** (`<= 250`) · CSS: **`87.53 KB`** (`<= 130`) · Max lazy: **`48.76 KB gz`** (`<= 120`) · Precache: **`1312.55 KiB`** (`133` entries, `<= 1500`) · Rò dev/test: **`0/5`** | Đạt đủ 5 trần | **PASS** |
| 9 | Đầu màn hình (`B5`) | `node scripts/qa/fold.mjs --url http://127.0.0.1:4410 --vp 390x844,375x667` | **`12/12 PASS` (`0 FAIL`)** — `375×667`: `V1 462/667`, `V2 500/667`, `V3 113/667`, `R1 621/667`, `L2 205/667`, `W2 397/667`; `overflowX = 0px` | `12/12 PASS` | **PASS** |
| 10 | Vùng chạm `< 44px` (`D3`) | `BASE_URL=http://127.0.0.1:4410 node scripts/qa/tap-targets.mjs` (`--vp 360x800` & `--vp 1280x800`) | **`0` phần tử `< 44px` trên cả `23/23` route** ở cả `360×800` lẫn `1280×800` | `0` lỗi / 23 route | **PASS** |
| 11 | Đo định lượng UI | `audit-ui.mjs --route library,play/r2,play/l1,play/l2,play/w1,play/s1,play/s2 --vp 390x844,1280x800 --theme dark,light` | **`0 CHẶN · 0 NẶNG · 0 NHẸ`** trên `28` lượt (`overflowX = 0`, `smallTargets = 0`, `tinyText = 0`, `anims >= 1`) | `0 CHẶN`, `0 NẶNG` | **PASS** *(công cụ)* |
| 12 | Playwright E2E trọng tâm (`PERF_STRICT=1`) | `npx playwright test e2e/juice.spec.ts e2e/juice-listening.spec.ts e2e/modes-batch4.spec.ts e2e/speaking-suite.spec.ts` (`5410/4410`) | **`43/43` tests PASS (`6.0m`)** — `INP` dưới `CPU ×4`: `V1 = 64 ms`, `R3 = 72 ms`, `N1 = 128 ms`, `N2 = 24 ms` (`<= 200 ms`); `0` rò `AudioContext` | 100% pass, `INP <= 200 ms` | **PASS** |

### 2.2 Bảng soi trực tiếp 28 ảnh chụp thực tế (`390×844` & `1280×800` × `dark,light`)

| Route | Dark (`390×844` & `1280×800`) | Light (`390×844` & `1280×800`) | Kết luận mắt thật |
|---|---|---|---|
| `/library` | 4 mục điều hướng + 3 sub-tab rõ ràng; Mascot `co-vu` không đè chữ; 5 thẻ Sổ tay Độ bền có đủ 5 icon 3D, chữ **`"Kho Kim Cương"`** hiển thị trọn vẹn không cắt `…` (`12 icon màu` ở `1280`, `7` ở `390`). | Nền sáng sạch, tương phản AA sắc nét trên toàn bộ thẻ, chip và nút chính cam đất; chữ `"Kho Kim Cương"` hiển thị đầy đủ 100%. | **ĐẠT 100%** |
| `/play/r2` | Thanh chọn **4 Chế độ Giấy đọc** (`Mặc định`, `Kem ấm`, `Sepia`, `Thi máy`) hiển thị gọn cạnh nút `Chạm câu để bôi ý chính` trên `1280`; đoạn văn đọc rõ trên nền tối (`68ch` hơi hẹp hơn khung cha trên `1280`). | **LỖI `CHẶN` (`D2`):** Ở chế độ giấy `"Mặc định"`, khung ngoài `.reading-prose[data-paper="night"]` đen `#17191E` nhưng thẻ đoạn văn đang biên tập (`Đoạn B`) có nền trắng xám `#F1F3F8` (`--color-surface-2`) và chữ kem nhạt `#E6E2DA` (`--color-text`) → **tương phản `1.16 : 1`, mờ gần như không đọc được** trên cả `390` lẫn `1280`; trên `390` thanh đổi giấy bị `hidden sm:inline-flex`. | **KHÔNG ĐẠT (`[A-FINAL:CHẶN-01]`)** |
| `/play/l1` | 1 nút chính `Bắt đầu nghe ngay`, Mascot `co-vu`, 3 ô thông tin gắn icon 3D với nhãn mới `"Điểm phán đoán phiên"` & `"+50 Mastery XP chuẩn nấc 3"`, `0px` tràn. | Tương phản cao, bố cục & icon 3D đồng nhất ở cả `390` và `1280`. | **ĐẠT 100%** |
| `/play/l2` | Sảnh rõ ràng, nhãn `"Thưởng: Điểm phiên ×2 · +40 Mastery XP mở tầng mới"` khớp cơ chế thật (`1280` thoáng đẹp; trên `390` chữ `Điểm phiên ×2` sát mép viền phải ô thứ 3 — ghi nhận `NHẸ-02`). | Tương phản tốt, chữ đọc rõ ở cả 2 khung; cùng chi tiết `Điểm phiên ×2` sát viền phải trên `390`. | **ĐẠT** *(1 `NHẸ`)* |
| `/play/w1` | Sảnh học thuật sắc nét, 1 CTA chính `Bắt đầu viết ngay`, ô thứ 3 hiển thị đúng `"+60 Mastery XP sửa Draft 2 · +150 XP hạ Boss"`, `0` cắt chữ. | Tương phản chuẩn AA, thẻ đề & bộ lọc rõ ràng ở cả `390` và `1280`. | **ĐẠT 100%** |
| `/play/s1` | Sạch 100% backtick & thuật ngữ nội bộ (`"Chấm ngoại tuyến 4 bước"`, `"tệp ghi âm (.m4a hoặc .webm)"`, `"Phiếu chấm chi tiết"`); 4 thẻ chế độ có đủ 4 icon 3D màu + pill `0 XP phiên`; 3 `<select>` bọc custom `>= 44px`. | Tương phản sắc nét, 0 tràn ngang, 0 lỗi vùng chạm ở cả `390` và `1280`. | **ĐẠT 100%** |
| `/play/s2` | Dải pill đầu màn `flex-wrap min-w-0` không tràn trên `390×844`; 3 thẻ vòng luyện gắn đủ 3 icon 3D (`rocket`, `clock`, `compass`), đệm gọn nên khung `CƯỢC MỐC LIỀN MẠCH MẶC ĐỊNH` lọt ngay trong màn đầu `390×844`. | Tương phản rất rõ trên nền sáng ở cả `390×844` và `1280×800`, 0 cắt chữ. | **ĐẠT 100%** |

---

## 3. Danh Sách Lỗi Phát Hiện (`CHẶN` / `NẶNG` / `NHẸ`)

### 3.1 Lỗi `CHẶN` (`1` lỗi)

| Mã lỗi | Luật vi phạm | Tọa độ chính xác | Mô tả bằng chứng & Nguyên nhân gốc | Cách vá dứt điểm (3 dòng) |
|---|---|---|---|---|
| **`[A-FINAL:CHẶN-01]`** | `LUAT.md D2` (`CHẶN`: tương phản `< 4.5:1`) & `KIEM-THU.md §4` (*"Theme sáng đọc được"*) | `src/games/r2-headline-editor/R2HeadlineEditor.tsx:1545,1618-1625,1661-1663`<br>`src/games/_shared/PassageView.tsx:87-99`<br>`src/design/tokens.css:224,249-254` | Khi bật **Theme Sáng (`data-theme="light"`)** ở chế độ giấy mặc định (`activePaperMode === 'default'`), `toCanonicalDataPaper('default')` trả về `'night'`. Bản vá `3ff9dcf` gắn đồng thời `data-paper="night"` và `className="reading-prose ..."` lên cùng thẻ `<div>` danh sách đoạn văn (`R2HeadlineEditor.tsx:1618-1620`), kích hoạt `.reading-prose[data-paper="night"]` (`--color-surface: #17191E; --color-text: #E6E2DA`) nhưng **không** ghi đè `--color-surface-2`. Hệ quả: thẻ đoạn văn đang biên tập (`isActive === true`, `backgroundColor: 'var(--color-surface-2)'`) lấy nền trắng xám `#F1F3F8` của Theme Sáng kết hợp chữ kem nhạt `#E6E2DA` → **tương phản chỉ đạt `1.16 : 1` (mờ trắng gần như không đọc được trên cả `390x844-light-play_r2.png` lẫn `1280x800-light-play_r2.png`)**. Ngoài ra trên mobile `< 640px`, `r2-paper-mode-group` đang để `hidden sm:inline-flex` khiến người học trên iPhone không thể đổi sang giấy khác, và `.reading-prose` đặt ở khung bọc áp `max-width: 68ch` tạo dải trống lệch phải trên `1280×800`. | (1) Bỏ `reading-prose` khỏi `<div data-paper=...>` ngoài ở `R2HeadlineEditor.tsx:1620` (chỉ đặt font đọc ở phần văn bản đoạn bên trong, giống hệt `PassageView.tsx:481-484` để vừa không dính `.reading-prose[data-paper="night"]` khi `default`, vừa hết hụt `68ch`);<br>(2) Hoặc trong `tokens.css:249-254` bổ sung `--color-surface-2: #232730; --color-text-dim: #A6B0C3;` VÀ khi `activePaperMode === 'default'` trên `data-theme="light"` thì map `data-paper` sang `'white'` thay vì `'night'`;<br>(3) Bỏ `hidden sm:inline-flex` (đổi sang `inline-flex`) ở `R2HeadlineEditor.tsx:1545` để mobile `390×844` cũng chọn được 4 giấy đọc. |

### 3.2 Lỗi `NẶNG` (`0` lỗi)

- **`0` lỗi `NẶNG`.** Toàn bộ các lỗi `NẶNG` của các vòng trước (`2×` sổ cái KV, `CLS` trên `#/`, điều hướng 4 mục, vùng chạm `< 44px` trên `1280×800`, `<select>` gốc trên `S1`, `J9` đứng yên ở `S1/S2`, `M2/M4/M5` trên `/library`, `/stats`, `/hub`, `/placement`, cảnh báo `80%` quota và tỉa `300` bản ghi âm) đều đã được xác minh đóng sạch 100%.

### 3.3 Lỗi `NHẸ` (`3` ghi chú hoàn thiện nhỏ)

| Mã lỗi | Tọa độ | Mô tả ngắn & Gợi ý |
|---|---|---|
| **`[A-FINAL:NHẸ-01]`** | `src/games/w2-writing-sprints/W2WritingSprints.tsx:1121`<br>`src/games/r2-headline-editor/R2HeadlineEditor.tsx:1727` | Dữ liệu `attempt.xp` lưu xuống IndexedDB và `RecapScreen` của `W2` & `R2` đã chuẩn Mastery XP (`0 XP` cho phiên thường), nhưng chuỗi toast khi dán chấm gộp ở `W2` vẫn ghi `"+20 XP"` (`CLAUDE_SPRINT_BONUS_XP`) và pill từng đoạn ở `R2` vẫn in `"+${res.totalXp} XP"` thay vì `"điểm"`. Nên đổi chữ sang điểm phiên hoặc `0 Mastery XP` cho đồng nhất tuyệt đối. |
| **`[A-FINAL:NHẸ-02]`** | `src/games/l2-dictation-ladder/L2DictationLadder.tsx:1293,1469` | Chuỗi `value: 'Điểm phiên ×2'` đặt trong ô lưới 3 cột (`grid-cols-3`) với `font-mono text-xs whitespace-nowrap` làm ký tự `'2'` chạm sát viền phải của ô thống kê thứ 3 trên khung hẹp `390×844` (`overflowX` toàn trang vẫn `= 0px`). Đổi thành `'Điểm ×2'` hoặc bỏ `whitespace-nowrap` sẽ thoáng đẹp hơn trên mobile. |
| **`[A-FINAL:NHẸ-03]`** | `src/games/l1-trap-detector/engine.ts:2017-2035` | `computeL1MasteryXpAward` trao `+50 XP` (`lr_section_tier3_budget`, vẫn chịu khóa cứng trần `400 XP/ngày` và `isRetry = 0 XP`) khi đạt `level >= 7 && totalQuestions >= 10 && wrongCount <= 5` nhưng chưa lưu danh sách `episode.id` đã qua sạch nấc 3 vào `db.kv` như `R1/R2/R3`. |

---

## 4. Bảng Điểm Rubric 10 Tiêu Chí Có Trọng Số (`R1..R10`) & Phán Quyết Cổng `G7`

> Theo `KIEM-THU.md §3.1`, khi còn lỗi `CHẶN` thì cổng tự động dừng chưa công nhận `ĐẠT`; bảng điểm dưới đây ghi nhận trung thực chất lượng thực tế từng tiêu chí của bản `71c6392` (đã trừ trực tiếp tác động của `[A-FINAL:CHẶN-01]` vào `R6`).

| Mã | Tiêu chí (`KIEM-THU.md §3.1`) | Trọng số | Điểm (/10) | Điểm có trọng số | Căn cứ & Dẫn chứng ảnh / mã nguồn |
|---|---|---:|---:|---:|---|
| **R1** | **Sư phạm** | 15% | **9.5** | **1.425** | Đủ 18 mode + Lớp Ngược (`L1, R1, R2, R3, S1, N3`), Giải thích 4 phần, Thẻ cú pháp 3 lớp, `SafeRedo` 0 XP, `PostMortem` bắt buộc ở `X1`, Mở khóa 2 giai đoạn qua `Draft 2` ở `W1`, `VerbatimGate` 30s + Take 2 HUD ở `S1`, Boss `N1` chỉ hạ sau 3 bài thật liên tiếp. |
| **R2** | **Cảm giác game** | 15% | **9.3** | **1.395** | `LiveCard` có chiều sâu, hệ Bùa Học Tập khớp DB, sảnh `L1, L2, W1, S1, S2` (`1280x800-dark-play_*.png`) có phù hiệu thở & bộ icon Fluent 3D đồng bộ, đấu trường Boss `N1` 3 hiệp, `RecapScreen` đếm nhịp kiểu Balatro. |
| **R3** | **Juice** | 10% | **9.4** | **0.940** | `e2e/juice.spec.ts` & `e2e/juice-listening.spec.ts` đạt `28/28 PASS`: `>= 3` kênh trong `600 ms`, `numberPop` `forceMilestone` (`'LÊN TẦNG!'` ở `L2`), im lặng tuyệt đối khi phát/thu âm và ở Exam mode. |
| **R4** | **Mật độ & chất lượng hình + nhân vật (màn khung)** | 10% | **9.4** | **0.940** | `1280x800-dark-library.png` & `390x844-dark-library.png` đạt `M1..M7 = 0`: Hero minh họa, Mascot `co-vu` đúng cỡ không đè chữ, `12` icon màu Fluent 3D sắc nét, chữ `"Kho Kim Cương"` hiển thị trọn vẹn. |
| **R5** | **Thứ bậc & bố cục** | 10% | **9.2** | **0.920** | Điều hướng 4 mục + 3 sub-tab Hồ sơ gọn rõ, 1 nút chính mỗi màn, `fold.mjs` đạt `12/12 PASS` ở cả `390×844` và `375×667`, `0px` tràn ngang (trừ nhẹ chi tiết `max-width: 68ch` ở khung ngoài `R2` trên `1280` và chữ `Điểm phiên ×2` sát viền ở `L2` `390`). |
| **R6** | **Đọc & truy cập** | 10% | **7.5** | **0.750** | Chữ `>= 12px` (`D4 = 0`), vùng chạm `>= 44px` đạt `0` lỗi trên cả 23 route (`360` & `1280`), bàn phím & `reduced-motion` đầy đủ; **bị kéo xuống `< 8.5` do `[A-FINAL:CHẶN-01]`** (`390x844-light-play_r2.png` & `1280x800-light-play_r2.png` bị chữ kem `#E6E2DA` trên nền trắng xám `#F1F3F8`, tương phản `1.16 : 1` không đọc được ở Theme Sáng). |
| **R7** | **Độ khó thích ứng** | 10% | **9.3** | **0.930** | Thích ứng bậc theo cửa sổ 20 lượt, `subskillElo` cập nhật theo dạng câu, `Known-Word Meter` phân luồng Trôi/Đào ở `N4`, FSRS-6 phục hồi xếp `R` giảm dần + `newAllowance = 0`, hiển thị chuẩn `Band ≈ 4.0–8.5`. |
| **R8** | **Thưởng & tiến bộ** | 5% | **9.5** | **0.475** | Sổ cái Mastery XP `INV-PED-04` trên 18/18 mode đã thống nhất hoàn toàn `1×` qua `claimDailyMasteryXpInDb` + `attemptRepo` (sát trần `380/400` cộng đúng `+20 XP` dừng ở `400/400`, nối chuẩn `BandGate` `W/S` theo cận dưới). |
| **R9** | **Vòng lặp hằng ngày** | 10% | **9.4** | **0.940** | `Hôm nay v2` 1 CTA chính + Gói 10 phút, `DelayedFallback 150ms` + preload lúc rảnh, lưu tiến độ giữa phiên, streak giờ VN + ngày nghỉ kế hoạch, cập nhật tức thì XP/streak trên shell qua `emitProfileUpdated()`. |
| **R10** | **Nhất quán & độ tin cậy** | 5% | **9.5** | **0.475** | `tsc = 0`, `vitest 893/893`, `validate:data:release = PASS`, `Precache = 1312.55 KiB`, `43/43` E2E pass dưới `PERF_STRICT=1`, cảnh báo `>= 80%` quota + tỉa `300` bản thu, Cloudflare Pages + R2 Proxy `/vault/*` chuẩn xác 100%. |
| **TỔNG** | **Điểm tổng có trọng số** | **100%** | — | **`9.19 / 10`** | *(Chưa qua ngưỡng tiêu chí đơn lẻ do `R6 = 7.5 < 8.5` và còn `1 CHẶN`)* |

### Phán quyết cuối cùng Cổng `G7` (Lane A)

- **Số lỗi:** **`1 CHẶN` · `0 NẶNG` · `3 NHẸ`**
- **Điểm tiêu chí thấp nhất:** **`R6 = 7.5 / 10`** (ngưỡng yêu cầu `>= 8.5`)
- **Tổng điểm có trọng số:** **`9.19 / 10`** (ngưỡng yêu cầu `>= 9.0 / 10`, nhưng bị chặn bởi quy tắc `0 CHẶN` và mọi tiêu chí `>= 8.5`)
- **PHÁN QUYẾT CUỐI CÙNG:** **`KHÔNG ĐẠT`** *(Chỉ còn duy nhất 1 lỗi hồi quy `CHẶN` `[A-FINAL:CHẶN-01]` ở `R2HeadlineEditor.tsx:1618-1625` trên Theme Sáng; toàn bộ sổ cái Mastery XP `INV-PED-04` trên 18/18 mode và mọi cổng kỹ thuật/hiệu năng/E2E khác đã đạt chuẩn xuất sắc — sau khi vá 3 dòng tại `R2HeadlineEditor.tsx` sẽ nâng `R6` lên `9.4` và tổng điểm lên `9.38 / 10` để đóng Cổng `G7` trọn vẹn).*
