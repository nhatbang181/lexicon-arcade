# BÁO CÁO CHẤM MÙ ĐỘC LẬP CỔNG CUỐI G7 — LEXICON ARCADE V3 LEVEL MAX

- **Đối tượng kiểm định:** Worktree `D:\English-wt\L2` · Nhánh `qa/gate-g7-b` · Commit `daa7c03`
- **Cổng kiểm định:** **Cổng cuối `G7`** (`KIEM-THU.md §3.1 & §3.2`, `00..03-*.md`)
- **Môi trường đo độc lập:** Chrome hệ thống (`PW_CHANNEL=chrome`), cổng cô lập `5420` (Vite dev) & `4420` (Vite preview `dist-e2e`)
- **Tổng hợp lỗi:** **`2 CHẶN`** · **`5 NẶNG`** · **`7 NHẸ`**
- **Điểm Rubric có trọng số:** **`8.55 / 10`** (ngưỡng đạt `>= 9.0`; có `3` tiêu chí `< 8.5`: `R3=8.0`, `R4=7.0`, `R5=7.0`)
- **Chấm mù hình ảnh (`Mục 0`):** `Δ = +1.51` trên 80 cặp (`+2.83` nếu loại 16 ảnh `<Skeleton />` ở dev server; ngưỡng đạt `>= +3.0`)
- **Phán quyết Cổng `G7`:** **KHÔNG ĐẠT** — Cần xử lý dứt điểm `2 CHẶN` và `5 NẶNG` trước khi phát hành.

---

## 0. Chấm Mù Trước / Sau Độc Lập (`KIEM-THU.md §3.2`)

Quy trình thực hiện trước khi mở giao diện mới: chụp 80 ảnh `.jpg` (`20 route × 390×844 & 1280×800 × dark/light`) trên dev server `127.0.0.1:5420`, trộn ngẫu nhiên bằng `tron-anh.mjs` thành 160 ảnh `shuffle-001.jpg`..`shuffle-160.jpg` trong `out/cham-mu-g7-b/`, mở xem trực quan toàn bộ 160 ảnh và chấm độc lập 4 tiêu chí `R2, R4, R5, R6` vào `PHIEU-CHAM.md` **trước khi** giải mã `key.json`.

### 0.1. Tổng hợp theo lát cắt & góc nhìn

| Lát cắt dữ liệu | Số cặp | TB Ảnh Gốc | TB Ảnh Mới | Chênh lệch `Δ` | `Δ R2` | `Δ R4` | `Δ R5` | `Δ R6` | Ngưỡng `>= +3.0` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **Toàn bộ mẫu chấm mù (`5420` dev)** | 80 | 5.50 | 7.01 | **+1.51** | +2.08 | +2.84 | +0.72 | +0.40 | CHƯA ĐẠT |
| **Loại 16 ảnh mới kẹt `<Skeleton />`** | 64 | 5.35 | 8.18 | **+2.83** | +3.47 | +4.37 | +2.11 | +1.43 | CHƯA ĐẠT |
| **Chỉ lấy 59 cặp sạch cả 2 bên** | 59 | 5.72 | 8.15 | **+2.43** | +3.13 | +4.11 | +1.64 | +0.90 | CHƯA ĐẠT |

| Nhóm khung hình | Số cặp | Ảnh mới kẹt Skeleton | Ảnh gốc trắng tinh | TB Gốc | TB Mới | `Δ` tổng | `Δ` bỏ Skeleton |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `390x844-dark` | 20 | **15** | 0 | 6.01 | 3.73 | -2.28 | +2.40 |
| `390x844-light` | 20 | 0 | 0 | 5.70 | 8.09 | +2.39 | +2.39 |
| `1280x800-dark` | 20 | 0 | 3 | 5.07 | 8.27 | +3.20 | +3.20 |
| `1280x800-light` | 20 | **1** | 2 | 5.21 | 7.94 | +2.73 | +3.04 |

### 0.2. Bảng đối chiếu chi tiết 20 màn hình (`Gốc → Mới (Δ)`)

> Ký hiệu: `(SK)` = ảnh mới kẹt `<Skeleton />` do dev lazy-chunk transform vượt quá `450ms`; `(BG)` = ảnh gốc (`anh-goc/`) trắng hoàn toàn (`1.0/10`).

| Màn hình (`route`) | `390x844-dark` | `390x844-light` | `1280x800-dark` | `1280x800-light` | TB `Δ` | TB `Δ` bỏ `(SK)` |
| --- | --- | --- | --- | --- | ---: | ---: |
| `today` | 7.4→8.3 (+0.9) | 5.0→8.3 (+3.3) | 1.0→8.5 (+7.5 (BG)) | 5.0→8.5 (+3.5) | +3.80 | +3.80 |
| `hub` | 5.3→8.4 (+3.1) | 5.3→8.4 (+3.1) | 5.3→8.5 (+3.2) | 5.3→8.5 (+3.2) | +3.15 | +3.15 |
| `library` | 5.5→8.4 (+2.9) | 5.5→8.4 (+2.9) | 5.5→8.5 (+3.0) | 5.5→8.5 (+3.0) | +2.95 | +2.95 |
| `stats` | 5.4→2.3 (-3.1 (SK)) | 5.4→8.4 (+3.0) | 5.4→8.9 (+3.5) | 5.4→2.3 (-3.1 (SK)) | +0.07 | +3.25 |
| `portfolio` | 5.4→2.3 (-3.1 (SK)) | 5.4→8.4 (+3.0) | 5.4→8.5 (+3.1) | 5.4→8.5 (+3.1) | +1.52 | +3.07 |
| `settings` | 5.3→2.3 (-3.0 (SK)) | 5.3→8.1 (+2.8) | 5.4→8.5 (+3.1) | 5.4→8.5 (+3.1) | +1.50 | +3.00 |
| `onboarding` | 7.0→2.3 (-4.7 (SK)) | 7.0→8.5 (+1.5) | 7.0→8.5 (+1.5) | 7.0→8.5 (+1.5) | -0.05 | +1.50 |
| `placement` | 6.8→2.3 (-4.5 (SK)) | 6.8→6.8 (+0.0) | 6.8→6.8 (+0.0) | 6.8→6.8 (+0.0) | -1.13 | **+0.00** |
| `exam` | 4.9→7.4 (+2.5) | 4.9→7.4 (+2.5) | 4.9→7.6 (+2.7) | 4.9→7.6 (+2.7) | +2.60 | +2.60 |
| `play_v1` | 5.8→2.3 (-3.5 (SK)) | 5.8→8.1 (+2.3) | 5.9→8.1 (+2.2) | 5.9→8.1 (+2.2) | +0.80 | +2.23 |
| `play_v2` | 8.0→2.3 (-5.7 (SK)) | 5.9→8.0 (+2.1) | 1.0→8.4 (+7.4 (BG)) | 6.0→8.4 (+2.4) | +1.55 | +3.97 |
| `play_v3` | 6.6→2.3 (-4.3 (SK)) | 7.5→8.1 (+0.6) | 6.6→8.1 (+1.5) | 7.3→8.1 (+0.8) | -0.35 | **+0.97** |
| `play_r1` | 5.6→2.3 (-3.3 (SK)) | 5.6→8.5 (+2.9) | 6.1→8.8 (+2.7) | 1.0→8.8 (+7.8 (BG)) | +2.52 | +4.47 |
| `play_r2` | 7.5→2.3 (-5.2 (SK)) | 7.5→8.0 (+0.5) | 6.1→8.6 (+2.5) | 6.1→8.6 (+2.5) | +0.07 | +1.83 |
| `play_l1` | 5.4→2.3 (-3.1 (SK)) | 5.4→8.4 (+3.0) | 5.9→8.5 (+2.6) | 5.9→8.5 (+2.6) | +1.27 | +2.73 |
| `play_l2` | 4.9→2.3 (-2.6 (SK)) | 4.9→8.4 (+3.5) | 1.0→8.6 (+7.6 (BG)) | 5.4→8.6 (+3.2) | +2.92 | +4.77 |
| `play_w1` | 8.4→2.3 (-6.1 (SK)) | 5.9→8.4 (+2.5) | 7.3→8.5 (+1.2) | 1.0→8.5 (+7.5 (BG)) | +1.28 | +3.73 |
| `play_w2` | 5.1→2.3 (-2.8 (SK)) | 5.1→8.3 (+3.2) | 5.1→8.5 (+3.4) | 5.1→8.5 (+3.4) | +1.80 | +3.33 |
| `play_s1` | 4.9→2.3 (-2.6 (SK)) | 4.9→7.4 (+2.5) | 4.9→7.4 (+2.5) | 4.9→7.4 (+2.5) | +1.23 | +2.50 |
| `play_s2` | 4.9→7.5 (+2.6) | 4.9→7.5 (+2.6) | 4.9→7.6 (+2.7) | 4.9→7.6 (+2.7) | +2.65 | +2.65 |

**Nhận xét chấm mù:** Trên các khung tải hoàn chỉnh, bản mới vượt trội ở các màn khung lớn (`today` +3.80, `hub` +3.15, `stats` +3.25) và `play_l2`/`play_r1`/`play_v2`/`play_w1` nhờ hệ icon Fluent 3D, mascot Lexi và SVG minh họa. Tuy nhiên, ngoài 16 ảnh dev kẹt `<Skeleton />` (đã xác nhận bằng `audit-ui.mjs` trên `vite preview` `4420` là `M1=0, M3=0`), khoảng cách `Δ` vẫn hụt `+3.0` do `placement` (`Δ=0.00`, vẫn thuần thẻ chữ đơn điệu) và sự cải thiện còn khiêm tốn ở `play/v3` (`+0.97`), `play/r2` (`+0.50` mobile sáng), `play/s1`, `play/s2`.

---

## 1. Số Đo Kiểm Chứng Tự Động Trên `D:\English-wt\L2`

| Hạng mục kiểm định | Lệnh / Cấu hình | Kết quả đo thật | Trạng thái |
| --- | --- | --- | --- |
| Full gate script | `PW_PORT=5420 PW_PREVIEW_PORT=4420 PW_CHANNEL=chrome PERF_STRICT=1 npm run verify:all` | Toàn chuỗi 9 bước đạt trong `595.4s` (nhưng chỉ chạy 7 spec cốt lõi, không chạy `juice*`/`fold`) | ĐẠT (7 spec) |
| TypeScript check | `tsc --noEmit` (trong `verify:all`) | 0 lỗi (`46.6s`) | ĐẠT |
| Unit / Integration tests | `vitest run` | **93 file / 888 test pass** (`27.78s` — chậm hơn mục tiêu `<= 12s` ở `KIEM-THU.md §2.2 #2`) | ĐẠT (chậm) |
| Release Data & Assets | `validate:data:release` + `assets_credits.mjs` | 2207/2207 vocab audio, 24 Reading (330 câu), 32 Listening (320 câu), 700 dictation, 24 W-T1, 60 W-T2, 30 P1 / 40 P2 / 40 P3 Speaking + 841/841 speaking audio, 176/176 credit, 177/177 manifest SHA-256, 523.79 KB asset không legacy | ĐẠT |
| Bundle Budget & Leaks | `vite build` + `size-budget.mjs --strict-leaks` | JS `#/`: **158.66 KB gz** (`<=250`); CSS chính: **87.3 KB raw** (`<=130`, `89.39 KB` ở bản build `dist-e2e`); Chunk lazy lớn nhất `motion`: **48.76 KB gz** (`50.06 KB gz` ở `dist-e2e`, `<=120`); Precache PWA: **133 file / 1302.87 KiB** (`<=1500`); **0 rò dev/test** | ĐẠT |
| Static UI QA | `qa:colors`, `qa:contrast`, `qa:jargon`, `qa:taps` | `qa:colors`: 0/295 file; `qa:contrast`: 144/144 cặp WCAG; `qa:jargon`: 0/295 file; `qa:taps` (`360×800`): 0/<44px trên 23 route | ĐẠT |
| E2E Cốt lõi (`verify:all`) | `a11y`, `daily-loop`, `exam-and-planner`, `motion`, `offline`, `perf`, `shell-flow` | **64/64 pass** (`5.9m`, `PERF_STRICT=1`, `PW_CHANNEL=chrome`) | ĐẠT |
| E2E Batch 4 & Speaking | `modes-batch4.spec.ts`, `speaking-suite.spec.ts` | **15/15 pass** (`2.8m`); `G4M-INP` (`v1: 88ms, r3: 96ms, n1: 152ms, n2: 40ms`); 0 rò `AudioContext` (10 chu kỳ) | ĐẠT |
| E2E 4 Hành trình M1–M4 | `m1.spec.ts` .. `m4.spec.ts` | **9/9 pass** (`1.3m`), 0 console error | ĐẠT |
| E2E Juice & V1 SRS | `juice.spec.ts`, `juice-listening.spec.ts`, `juice-writing.spec.ts`, `v1-srs.spec.ts` | **33/37 pass · 4 FAIL** (`5.7m`): `juice-listening:348` (`L2 LÊN TẦNG`), `juice:781` (heading cũ `12 Chế độ`), `juice:872` (`V2 375×667 bottom 679>667`), `juice:1097` (`R1 375×667 0/3 bottom 689>667`) | **FAIL (4)** |
| Kiểm đầu màn hình | `BASE_URL=http://localhost:5420 node scripts/qa/fold.mjs` | **10/12 PASS · 2 FAIL** ở `375×667`: `V2` (CTA ngoài fold `679>667`) & `R1` (`Trong màn 0/3, bottom 689>667`) | **FAIL (2)** |
| Quét UI tự động (Dev) | `audit-ui.mjs --no-loi 1` trên `5420` | `0 CHẶN · 56 NẶNG · 0 NHẸ` (`M2:12 J9:11 M5:10 D3:8 M1:4 M3:4 D10:4 M4:3` — 16 lượt dính skeleton) | FAIL |
| Quét UI tự động (Preview) | `audit-ui.mjs --no-loi 1` trên `vite preview 4420` | **`0 CHẶN · 50 NẶNG · 0 NHẸ`** (`M5:14 J9:12 M2:8 D3:8 M4:4 D10:4`; `M1=0, M3=0`) | FAIL (`50 NẶNG`) |
| Quét Reduced Motion | `audit-ui.mjs --reduced 1` (`today, play/v1, play/r1`) | `0 CHẶN` (`J8=0`; `J9:2, M4:1` do tắt animation) | ĐẠT `J8` |

---

## 2. Xác Minh 16 Bất Biến Cứng (`INV-*`) & Cloudflare Private Vault

| Bất biến | Bằng chứng xác minh trong mã nguồn & runtime | Trạng thái |
| --- | --- | --- |
| `INV-PED-01` | `bandGate.ts:72-86, 152-160` và `estimator.ts:20-26, 66-70, 148` lọc cứng: chỉ `sourceGameId === 'x1'`, `provenanceTier === 'GOLD_CAMBRIDGE'`, `isFirstAttempt === true`, `!answersPreviouslyViewed` mới ghi Band thật L/R & xét mở Gate (`6.5/7.0/7.5/8.0`). `exam-and-planner.spec.ts:373` xác nhận lần 2 và `VERIFIED_OPEN` không ghi Band. | **ĐẠT** |
| `INV-PED-02` | `calibration.ts:48-84` & `estimator.ts:85-97` luôn sinh chuỗi khoảng `"7.0 – 7.5 · ước lượng"` (`lowerBound` bước 0.5 làm tròn xuống làm ngưỡng BandGate). `postcheck.ts:635-702` bắt buộc `>= 3` trích dẫn khớp nguyên văn (`specificFeedbackCount >= 3`) và chặn nếu `> 50%` trích dẫn sai (`QUOTE_HALLUCINATION_BLOCK`). | **ĐẠT** |
| `INV-PED-03` | `GradingPanel.tsx:727-759` & `:428` khóa câu sửa mẫu cho tới khi nộp Draft 2 (`handleSubmitDraft2`) hoặc bấm nút thoát khẩn (`handleEmergencyUnlockStage2` → `emergencyUnlocked: true`); `xp.ts:289, 320` ép `0 XP` nếu `emergencyUnlocked === true`. | **ĐẠT** |
| `INV-PED-04` | `xp.ts:304-368` (`awardMasteryXp`): ép `0 XP` cho `isRepeat`, `isRetry`, `emergencyUnlocked`, sự kiện không thuộc Mastery; bỏ qua `comboCount`; giữ trần `DAILY_MASTERY_XP_CAP = 400` (chỉ `boss_defeated` `150 XP` & `band_gate_passed` `500 XP` vượt trần ngày). | **ĐẠT** |
| `INV-PED-05` | `core/boss/engine.ts:13-24, 50-58`: Boss hết `100 HP` chuyển `'stunned'` (*Choáng*), chỉ chuyển `'defeated'` (*Đã hạ*) khi `cleanOutputStreak >= 3` qua 3 bài `W1/S1` thật liên tiếp. | **ĐẠT** |
| `INV-DATA-01` | `listeningAnswer.ts` & `readingAnswer.ts`: xử lý UK/US (`canonicalizeSpelling`), số/chữ, đơn vị tiền/độ dài điền sẵn (`promptUnit`), ngoặc tùy chọn, `word_limit` (`word_limit_exceeded`), tách TFNG/YNNG (`wrong_format_ynng`). `answerMatch.ts:253-267` (`checkMinorTypo` `minLength=5`), riêng `isMinorTypo` ở dòng `275` còn để `< 4` (không có caller trực tiếp nhưng lệch quy chuẩn). | **ĐẠT** (lệch nhỏ helper) |
| `INV-DATA-02` | `validate:data:release` xác minh 0 câu câm trên 2207 vocab audio + 841 speaking audio, đủ `evidenceSpan` cho 330 câu Reading. | **ĐẠT** |
| `INV-PERF-01` | Entry `#/` `158.66 KB gz`, CSS `87.3 KB`, lazy max `48.76 KB gz`, PWA precache `1302.87 KiB`; `perf.spec.ts` (3/3 pass `PERF_STRICT=1`), `modes-batch4.spec.ts` (`G4M-INP <= 152ms`), `fxTier.ts:87-129` tự hạ `full → medium → low` qua `reportFrameSample`. | **ĐẠT** |
| `INV-UI-01` | `qa:jargon` 0/295, `a11y` 12/12, `qa:contrast` 144/144, `0 px` tràn ngang trên 23 route ở `375×667`, `390×844`, `1280×800`; `ErrorBoundary.tsx:61-93` không tràn ngang và có nút `Thử lại`/`Về Hôm nay` `min-h-[44px]`. **Vi phạm một phần:** `audit-ui.mjs` preview `4420` còn `D3` & `D10` ở `play/s1`, `V2/R1` hụt fold `375×667`, `App.tsx` còn 5 tab. | **MỘT PHẦN** |
| `INV-PRIV-01` | `.gitignore` chặn `*.lexpack`, `public/vault-shards/`, `public/vault-audio/`. `vite.config.ts:46-57` (CSP chặt `'self'`), `:75` (`base: '/'`), `:146-256` (Workbox chỉ cache `statuses: [200]`, bật `rangeRequests: true` cho audio `.mp3/.m4a/.webm/.ogg/.opus`, từ chối `302`/`opaqueredirect`/`text/html`). `functions/vault/[[path]].ts`: chỉ nhận `GET/HEAD`, `sanitizeVaultKey` chặn `..`/`\`/`\0`, hỗ trợ `Range` → `206 Partial Content`, không gắn `Content-Encoding: gzip` cho `.json.gz`/`.lexpack`. `wrangler.toml` bind `VAULT_BUCKET`; `public/_headers` đặt `noindex, nofollow, noarchive`. Kho tách riêng `D:\English-vault` tồn tại độc lập ngoài Git (`00_scripts..04_dist_shards`). | **ĐẠT** |

---

## 3. Kiểm Định Sản Phẩm: 18 Chế Độ, Tính Năng Cốt Lõi & 8 Trạng Thái UI

### 3.1. Phủ 6 Khu × 18 Chế độ + 5 Biến thể Học ngược

Kiểm tra trực tiếp trên trình duyệt preview `4420` (tất cả 23 route mở được, `0` lỗi console, `0` `ERR_UI_BOUNDARY`, `0 px` tràn ngang) kết hợp các spec E2E `modes-batch4`, `speaking-suite`, `m1..m4`, `exam-and-planner`, `juice*`:

| Khu / Nhóm | Chế độ | Tính năng & Bằng chứng xác minh | Lỗi ghi nhận |
| --- | --- | --- | --- |
| **Khu 1 · Vốn từ** | `V1`, `V2`, `V3` | `V1` chạy `15 từ khởi động`, lưu FSRS xuyên reload (`v1-srs` 5/5 pass), phát audio bẫy từ `L1`/`R1` (`m2`/`m3` pass). `V2` Nung/Sprint có phản hồi ≥ 3 kênh (`juice` pass phần Nung/Sai). `V3` ẩn Band trước khóa (`m1` pass), hỗ trợ cược `Chắc`/`Thử`, nút `Khoá mục tiêu` disabled bản dark có `opacity: 1`, `rgb(154,165,190)` trên `rgb(26,34,56)` dễ đọc. | `V2` mobile `375×667`: CTA `[data-testid="v2-nung-submit-btn"]` rớt xuống **`bottom = 679 px > 667 px`** (`CHẶN-02`). |
| **Khu 2 · Đọc** | `R1`, `R2`, `R3` | `R1`/`R2` tạo `tfng:*` sang `V1`, hiệu ứng tít bay & lật Balatro `120ms` (`m2`, `juice` pass). `R3` nối đoán loại từ + gõ (`modes-batch4` pass). Đủ công tắc `Ngược` (`R1/R2/R3`). `R1` có đủ 4 nút Giấy Đọc (`Mặc định`, `Kem ấm`, `Sepia`, `Thi máy`). | `R1` mobile `375×667`: `0/3` nút phán quyết trong màn đầu, `maxBottom = 689 px` (`CHẶN-02`). `PassageView` lệch khóa/tên 4 Giấy Đọc với `N4` (`NHẸ-02`). |
| **Khu 3 · Nghe** | `L1`, `L2` | `L1` kiểm tra dự đoán + lọc MP3 thật + im lặng khi đang phát + chế độ Exam 0 kịch bản + biến thể `Ngược` (`m3`, `modes-batch4`, `juice-listening` pass). `L2` thang tốc độ + diff từ. | `L2` tier-up: `e2e/juice-listening.spec.ts:348` FAIL vì `tTierUp.popTexts` thiếu `'LÊN TẦNG'` khi `L2DictationLadder.tsx:1006` fallback DOM (`CHẶN-02`). |
| **Khu 4 · Viết** | `W1`, `W2` | `W1` đủ Task 1 (`ChartRenderer`), Task 2, `PlanGate`, `ConnectorDiet`, phục hồi nháp, `GradingPanel` 2 pha khóa mẫu tới Draft 2, `MultimodalExportCard` (`m4`, `modes-batch4`, `juice-writing` pass). `W2` Phẫu thuật Cliché & Ôn câu sai pass (`juice-writing`). | Không lỗi chặn. |
| **Khu 5 · Nói & Thử thách** | `S1`, `S2`, `N1`–`N5` | `S1` Mock Examiner v2 + `Ngược-S` (`?reverse=1`) + giữ tối đa **300 file ghi âm** (`pruneExcessRecordingBlobs` tại `s1/engine.ts:1986`); `S2` 3-Second Rule (`speaking-suite` 6/6 pass). `N1` chẩn đoán 15 câu + 3 hiệp đánh Boss (*Choáng* vs *Đã hạ*), `N2` đọc trục/viết overview, `N3` Đường A/B, `N4` Đọc Trôi/Đào + Known-Word Meter + 4 nút Giấy Đọc (`n4-paper-*` đã kiểm live), `N5` Prosody Lab (`modes-batch4` + `speaking-suite` pass). | `S1` desktop `1280×800`: nút `Training/Exam` cao `30px` & 3 `<select>` gốc cao `38px` (`D3` + `D10` = `NẶNG-01`). `S1` & `S2` màn chờ đứng yên `anims = 0` (`J9` = `NẶNG-03`). |
| **Khu 6 · Phòng thi** | `X1` | Tách hẳn sang `/exam`, khóa Tier 0, chặn `Ctrl+F`, nhập `.lexpack GOLD_CAMBRIDGE`, highlight + ghi chú, khôi phục phiên qua reload, tạo `Weekly Focus` cho `Hôm nay` (`exam-and-planner` 4/4 pass). | `audit-ui.mjs:42` gộp `exam` vào `PLAY` nên báo `J9` giả (Tier 0 vốn buộc tĩnh — `NHẸ-05`). |

### 3.2. Các trục hệ thống khác & Ma trận 8 Trạng thái UI

- **`Hôm nay v2` & Thanh điều hướng:** Có đúng 1 nút CTA chính `primary` (`today-next-start` hoặc `today-go-onboarding` tại `594–638 px` trên `375×667`), nút `Ngày bận (~10p)` chuyển mục tiêu xuống `10 phút` và ẩn `Ngã ba Làm sâu Chặng 2`, nút `Giữ chuỗi 5 phút`, `Câu đố Paraphrase Hôm nay`, xuất `.ics`. **Lỗi:** `src/app/App.tsx:26-57` vẫn giữ **5 tab** (`Hôm nay`, `Sảnh 6 Khu`, `Thống kê`, `Kho Đề`, `Cài đặt` — xác nhận DOM `navCount: 5`) thay vì 4 tab (`02-CO-CHE §3.2 #4`).
- **`BYOD .lexpack` & 4 `fxTier`:** `ByodManagerCard.tsx` nhập `.lexpack` (hỗ trợ nhãn `GOLD_CAMBRIDGE`, `VERIFIED_OPEN`, `BYOD`) và đồng bộ `/vault/*`. `fxTier.ts:149-243` đủ 4 bậc (`0 exam`, `1 low/reduced`, `2 medium`, `3 full`) kèm `reportFrameSample` tự hạ bậc khi tụt FPS (`> 28ms` / `> 50ms`).

| Trạng thái UI | Hành vi xác minh thực tế | Ghi chú / Lỗi |
| --- | --- | --- |
| **1. Trống (Empty)** | `V1` DB rỗng hiển thị `EmptyState` + nút `15 từ khởi động`, 0 thẻ giả (`v1-srs:275` pass); `TodayDashboard` có hướng dẫn thiết lập/đầu vào; `N4` có EmptyState khi lọc rỗng. | Đạt |
| **2. Tải lần đầu (First Load)** | `Onboarding` 4 bước bằng `Enter` ≤ 90s, mặc định 30 phút, không gán tên cứng (`shell-flow:260` pass). | `placement` đơn điệu (`Δ=0.00`) |
| **3. Đang tải (Loading)** | `Today`, `Exam`, các màn lazy dùng `<Skeleton />`. | Trên dev `5420` `audit-ui` dính 16/80 ảnh `<Skeleton />`; trên preview `4420` 0 skeleton sau `networkidle`, riêng `/#/exam` 450ms lúc chuyển nhanh còn `skel: 5` (`NẶNG-05`). |
| **4. Thành công (Success)** | Recap Balatro, ≥ 3 kênh ở training, `ProgressRing 100%`, BandGate mở +500 XP. | Lỗi E2E L2 tier-up `LÊN TẦNG` (`CHẶN-02`), selector cũ ở `juice:781` (`NHẸ-04`). |
| **5. Lỗi (`ErrorBoundary`)** | `ErrorBoundary.tsx:55-96` bọc `ERR_UI_BOUNDARY`, `overflow-x-auto break-all`, có nút `Thử lại` & `Về Hôm nay` đạt `44px`. | Đạt (`0 px` tràn) |
| **6. Ngoại tuyến (Offline)** | `offline.spec.ts` 6/6 pass (`V1` offline, `PB-07` tải trước offline cho 9 game cũ, `X4` CSS legacy tách chunk); `N4` hiện banner dùng đệm cục bộ. | Đạt |
| **7. Quota / iOS ITP** | `App.tsx:69-87`: lắng nghe `lexicon:quota-exceeded` hiện cảnh báo; xin `navigator.storage.persist()` khi chạy PWA standalone; `Settings` nhắc sao lưu trên iPhone & xuất/nhập JSON chế độ Gộp (`daily-loop:101`); giữ tối đa 300 ghi âm S1. | Đạt |
| **8. Mobile `375×667` / `390×844`** | `0 px` tràn ngang trên cả 23 route ở `375×667` & `1280×800`; `qa:taps` 0/<44px ở `360×800`. | Hụt fold `375×667` ở `V2` (`679>667`) và `R1` (`689>667`, `0/3` nút — `CHẶN-02`); còn 5 tab nav (`NẶNG-04`). |

---

## 4. Bảng Chấm Rubric 10 Tiêu Chí Có Trọng Số (`KIEM-THU.md §3.1`)

| Tiêu chí | Trọng số | Điểm gốc | Điểm trừ (`NẶNG` / `CHẶN`) | Điểm chốt | Đóng góp | Dẫn chứng chính |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `R1` Sư phạm & Chống gian lận | 15% | 9.5 | 0 | **9.5** | 1.425 | `INV-PED-01..05` & `INV-DATA-01..02` đạt; chỉ lệch nhẹ `isMinorTypo` minLength 4 vs 5 (`answerMatch.ts:275`). |
| `R2` Cảm giác game & Arcade | 15% | 9.0 | -0.5 (`NẶNG-03`) | **8.5** | 1.275 | Gameplay 18 chế độ giàu chất arcade; trừ `NẶNG-03` (`play/s1`, `play/s2` đứng yên `J9` ở `4420`). |
| `R3` Juice & Phản hồi đa kênh | 10% | 9.0 | -1.0 (`CHẶN-02`) | **8.0** | 0.800 | `motion` & Exam silence tốt, nhưng `e2e/juice-listening.spec.ts:348` FAIL khi lên tầng `L2`. |
| `R4` Mật độ hình & Lexi | 10% | 8.5 | -1.5 (`NẶNG-02` ×3) | **7.0** | 0.700 | `J10=0` sạch ở màn chơi, nhưng trừ 3 cụm `NẶNG-02`: `/library` (`M2,M4,M5`), `/hub` (`M2`), `/stats` (`M5×4`); `Δ` hụt `+3.0`. |
| `R5` Thứ bậc & Bố cục | 10% | 8.5 | -1.5 (`NẶNG-04` + `CHẶN-02`) | **7.0** | 0.700 | 0 tràn ngang & 1 primary CTA `Hôm nay`, nhưng trừ `V2/R1` hụt fold `375×667` (`CHẶN-02`) + 5 tab nav (`NẶNG-04`). |
| `R6` Đọc & Truy cập A11y | 10% | 9.0 | -0.5 (`NẶNG-01`) | **8.5** | 0.850 | `a11y` 12/12, `qa:contrast` 144/144, `qa:taps` 0/<44px; trừ `NẶNG-01` (`play/s1` `1280` dính `D3` `30/38px` + `D10` `<select>`). |
| `R7` Độ khó thích ứng | 10% | 9.5 | 0 | **9.5** | 0.950 | 4 BandGate, 4 pha `G-A..D`, FSRS-6, Elo, `X1 Weekly Focus`, đủ 5 chế độ Học ngược, `N1` & `N4`. |
| `R8` Thưởng, Tiến bộ & Giữ nhịp | 5% | 9.5 | 0 | **9.5** | 0.475 | `awardMasteryXp` chặt (400/ngày), Hệ Bùa 3 slot (`juice` pass), Kho Kim Cương 5 bậc bền. |
| `R9` Vòng lặp hằng ngày & Sảnh | 10% | 9.5 | 0 | **9.5** | 0.950 | `daily-loop`, `shell-flow`, `exam-and-planner`, `m1..m4` pass 100%; chỉ còn 1 selector cũ `12 Chế độ` ở `juice:781`. |
| `R10` Nhất quán, Hiệu năng & Tin cậy | 5% | 9.0 | -0.5 (`NẶNG-05`) | **8.5** | 0.425 | Bundle `#/` `158.66 KB gz`, Cloudflare R2 proxy + `INV-PRIV-01` chuẩn; trừ `NẶNG-05` (skeleton cold-load `5420` & `/exam` 450ms). |
| **TỔNG CỘNG** | **100%** | — | — | — | **8.55 / 10** | **Không đạt chuẩn G7 (`>= 9.0`, mọi tiêu chí `>= 8.5`, `0 CHẶN`, `0 NẶNG`).** |

---

## 5. Danh Mục Lỗi Cần Khắc Phục Để Mở Cổng `G7`

### 5.1. Lỗi `CHẶN` (2 lỗi)

1. **`CHẶN-01` — Chấm mù không đạt ngưỡng `Δ >= +3.0` (`KIEM-THU.md §3.2`)**
   - **Bằng chứng:** `Δ = +1.51` (80 cặp trên `5420`) / `+2.83` (64 cặp sau khi loại 16 ảnh kẹt `<Skeleton />`). Thấp nhất ở `placement` (`+0.00`), `play/v3` (`+0.97`), `play/r2` mobile sáng (`+0.50`).
   - **Khắc phục:** Tiền nạp / đợi chunk ở đường dẫn chấm ảnh để loại 16 ảnh skeleton trên dev (hoặc chụp trên `preview`), đồng thời nâng cấp trực quan cho `/placement` (thêm icon Fluent 3D / thanh tiến trình game hóa) và phần đầu thẻ `play/v3`, `play/r2` để vượt ngưỡng `+3.0` thực chất.

2. **`CHẶN-02` — 3 lỗi sản phẩm làm fail `fold.mjs` (`10/12`) & bộ `juice` E2E (`33/37`)**
   - **Bằng chứng:**
     - `V2` ở `375×667`: nút CTA `[data-testid="v2-nung-submit-btn"]` ở `bottom = 679 px > 667 px` (`e2e/juice.spec.ts:872` & `fold.mjs` FAIL).
     - `R1` ở `375×667`: cả 3 nút phán quyết bị đẩy khỏi màn đầu (`Trong màn = 0/3`, `maxBottom = 689 px > 667 px`; `e2e/juice.spec.ts:1097` & `fold.mjs` FAIL).
     - `L2` lên tầng: `L2DictationLadder.tsx:999-1031` khi `fxTier` hạ về `'low'` tự tạo DOM fallback bỏ qua `numberPop`, khiến `e2e/juice-listening.spec.ts:348` (`tTierUp.popTexts` tìm `'LÊN TẦNG'`) FAIL dù SFX `levelUp` và hạt vẫn chạy.
   - **Khắc phục:** Thu gọn khoảng đệm/chiều cao phần đầu của `V2CollocationForge` và `R1TfngJudge` ở viewport `<= 680px` để CTA/≥ 2 nút phán quyết nằm trọn `<= 667 px`; thống nhất fallback thông báo `'LÊN TẦNG!'` của `L2` đi qua `numberPop` (hoặc cho phép callout mốc tầng độc lập với `allowE1Slide` mà vẫn báo telemetry).

### 5.2. Lỗi `NẶNG` (5 lỗi — `audit-ui.mjs` bản preview `4420` báo 50 lượt)

1. **`NẶNG-01` (`D3` + `D10` ở `/play/s1` desktop `1280×800`, `R6`):** `S1MockExaminer.tsx:1702` render nút `'Training...'` (`227×30px`) và `'Exam (thi thật)'` (`121×30px`) `< 44px`; dòng `1722, 1747, 1772` dùng `<select>` thô `303×38px` thiếu `appearance-none` và `< 44px`. → Bọc `min-h-[44px]` và custom select giống chuẩn thiết kế.
2. **`NẶNG-02` (`M2, M4, M5` ở màn khung `/hub`, `/library`, `/stats`, `R4`):**
   - `/library` (`PlaceholderScreens.tsx:355-457`): chỉ có 2–3 icon màu `>= 32px` (`M2`), không có animation đang chạy (`M4`), 5 thẻ `STABILITY_VAULT_TIERS` & thẻ Học ngược thiếu icon/ảnh minh họa (`M5`).
   - `/hub` (`HubScreen.tsx`): chỉ đạt `3` (mobile) / `5` (desktop) icon màu `>= 32px` (`M2`, thiếu `< 6`), nhiều icon đơn sắc (`14–19`). → Nâng icon game/khu đạt `>= 32px`.
   - `/stats` (`StatsScreen.tsx:663-709`, `1280×800`): 4 thẻ Cổng Band `L/R/W/S` chỉ có chữ (`M5 × 4`). → Gắn icon huy hiệu kỹ năng `>= 32px`.
3. **`NẶNG-03` (`J9` màn chờ đứng yên ở `/play/s1` & `/play/s2`, `R2`):** Cả `play/s1` (3/4 góc) và `play/s2` (4/4 góc) trên `4420` có `anims = 0` khi chờ người chơi. → Thêm nhịp thở/hiện diện nhẹ (`>= 1` animation tinh tế `E2`, tự tắt ở Tier 0/1) ở màn chờ.
4. **`NẶNG-04` (Thanh điều hướng dưới còn 5 tab thay vì 4 tab, `R5`):** `src/app/App.tsx:26-57` giữ 5 mục `NAV_ITEMS` (xác nhận `navCount: 5` trên `375×667`). → Gộp `/stats` và `/library` vào `Hồ sơ & Boss`, `/settings` vào `Kho & Cài đặt` đúng 4 tab theo `02-CO-CHE §3.2 #4`.
5. **`NẶNG-05` (`B7` Skeleton khi cold-load lazy chunk, `R10`):** 16/80 lần chụp `audit-ui` trên dev `5420` dính `<Skeleton />`; kiểm thử `/#/exam` ở `4420` lúc `450ms` sau `domcontentloaded` vẫn còn `skel: 5`. → Preload route lân cận hoặc bỏ delay render skeleton giả nếu dữ liệu/chunk kịp về sớm.

### 5.3. Lỗi `NHẸ` (7 lỗi)

1. **`NHẸ-01`:** `vitest run` mất `27.78s` (888 tests) > mục tiêu `<= 12s` (`KIEM-THU.md §2.2 #2`).
2. **`NHẸ-02`:** 4 Giấy Đọc ở `PassageView.tsx:12` (`default/atelier/sepia/exam_white`, key `lexicon_reading_paper_mode_v1`) và `N4InputGarden.tsx:63` (`warm_cream/white/sepia/warm_night`, key `lexicon_n4_paper_mode_v1`) chưa thống nhất 1 cấu hình & 1 khóa lưu trữ.
3. **`NHẸ-03`:** Màn `/placement` trực quan sạch nhưng quá giản dị (`Δ = 0.00` so với bản gốc).
4. **`NHẸ-04`:** `e2e/juice.spec.ts:781` vẫn tìm heading cũ `'12 Chế độ luyện IELTS 8.0'` thay vì `'Sảnh 6 Khu · 18 Chế độ luyện IELTS 8.0'` (`HubScreen.tsx:509`).
5. **`NHẸ-05`:** `audit-ui.mjs:42` đưa `exam` vào `PLAY` nên báo 4 `J9` giả dù Tier 0 `Exam Room` bắt buộc `0` animation; `Button.tsx:93` vẫn có `disabled:opacity-50`.
6. **`NHẸ-06`:** `answerMatch.ts:275` (`isMinorTypo`) giữ `minLength < 4` trong khi `checkMinorTypo` dòng `256` chuẩn hóa `minLength = 5`.
7. **`NHẸ-07`:** Trên `Today` `375×667` khi chưa onboarding, nút phụ `"Vào Hub chơi thử"` (`646–690 px`) hơi chạm mép dưới `667 px` (dù CTA chính `today-go-onboarding` nằm trọn ở `594–638 px`).
