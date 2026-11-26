# BÁO CÁO KIỂM CỔNG `G4-M` — TOÀN BỘ 14 CHẾ ĐỘ CHẶNG 4 + LỚP `NGƯỢC` + `SAFEREDO`

- **Kiểm cổng độc lập:** `rv-g4m` (`gemini-4-hydrogen-high`) · **Nhánh:** `qa/gate-g4m` (từ `master` @ `6de82a2`) · **Worktree:** `D:\English-wt\L1`
- **File tạo mới:** [`e2e/modes-batch4.spec.ts`](file:///D:/English-wt/L1/e2e/modes-batch4.spec.ts) · [`docs/plan-tong-max/REVIEW-G4M.md`](file:///D:/English-wt/L1/docs/plan-tong-max/REVIEW-G4M.md)
- **Phán quyết Cổng `G4-M`:** **`CẦN VÁ`**

> **Tóm tắt:** `tsc` (`0` lỗi) và `8/9` nhóm E2E mới trên Chromium đạt (14 chế độ mở & tương tác mượt, `0 px` tràn ngang mobile, `INP` bản production dưới `CPU ×4` đạt `24–144 ms <= 200 ms`). Tuy nhiên vẫn còn **2 lỗi CHẶN** làm Test 8 thất bại (`#/play/r1?reverse=1` không mở Ngược; nút Ngược `L1` gây React `console.error`), **1 lỗi NẶNG dữ liệu** (`12/60` bài `n4_input_garden.json` lọt thẻ HTML scrape), **1 race UI NẶNG** (`N4InputGarden.tsx` làm `n4.test.tsx:302` từng fail flaky), **vi phạm trần XP `INV-PED-04`** ở `R3`/`N2`, lọt jargon `FSRS` (`INV-UI-01`), và `LCP`/`precache` trên `dist-e2e`.

---

## 1. Kết quả các lệnh cổng & QA

| Lệnh kiểm tra | Điều kiện | Kết quả quan sát | Kết luận |
| --- | --- | --- | --- |
| `npx tsc --noEmit -p .` | Sau edit cuối `modes-batch4.spec.ts` | `TSC_EXIT=0` (`0` lỗi) | **ĐẠT** |
| `npm test -- --run` | Chạy cuối (độc lập) | `89/89` files, `858/858` tests pass (`TEST_EXIT=0`, `14.83s`) *(lần trước có tải nền fail flaky `n4.test.tsx:302`)* | **ĐẠT** *(flaky race)* |
| `$env:PW_PORT='5410'; $env:PERF_STRICT='1'; $env:PW_CHANNEL='chrome'; npx playwright test e2e/modes-batch4.spec.ts` | Port `5410`, Chrome hệ thống (máy thiếu Chromium headless v1255) | **`8 passed, 1 failed`** / 9 tests (`1.6m`, `PW_EXIT=1`). Tests 1–7 & 9 pass; **Test 8 FAIL** | **CHƯA ĐẠT (CHẶN)** |
| `$env:PW_PORT='5410'; $env:PERF_STRICT='1'; $env:PW_CHANNEL='chrome'; npx playwright test e2e/perf.spec.ts` | Build `dist-e2e`, `CPU ×4`, Fast 4G | `LCP Hôm nay = 2792 ms` (`> 2500 ms`); `INP Hub/V1 <= 200 ms` ĐẠT; precache `sw.js`: `181 entries`, `1845.30 KiB` | **CHƯA ĐẠT LCP/Precache** |
| `node scripts/qa/hardcoded-colors.mjs` | Quét `288` files | `COLORS_EXIT=0` (`0` chỗ / `0` file) | **ĐẠT** |
| `node scripts/qa/internal-jargon.mjs` | Quét `288` files | `JARGON_EXIT=1` (`2` chỗ `FSRS`: `PostMortem.tsx:44`, `ReverseSpeakingFlow.tsx:716`) | **CHƯA ĐẠT** |

---

## 2. Kết quả kiểm tra 14 chế độ Chặng 4, Lớp `Ngược`, `SafeRedo`, Mobile & INP

Tất cả kiểm tra trình duyệt được thực thi trong [`e2e/modes-batch4.spec.ts`](file:///D:/English-wt/L1/e2e/modes-batch4.spec.ts) (`0` mock gian lận điểm số):

| Nhóm / Chế độ | Kịch bản E2E đã xác minh thực tế | `console.error` / `pageerror` | Tràn ngang (`390×844` & `375×667`) | Trạng thái |
| --- | --- | --- | --- | --- |
| **V1** Daily Run | Khởi tạo 15 từ khởi động → vào `v1-node`, tắt âm Ngày 0 | `0` / `0` | `0 px` | **ĐẠT** |
| **V2** Collocation Forge | Chuyển tab Precision Duel (chọn từ + lý do) & Register Slider (xếp 3 chip & nộp) | `0` / `0` | `0 px` | **ĐẠT** |
| **V3** Paraphrase Radar | Daily Puzzle (điền 3 slot + chấm) & mở Pair Pond | `0` / `0` | `0 px` | **ĐẠT** |
| **R1** TFNG Judge (`#/play/r1`) | Chọn không có thông tin → `FALSE/NO` → mở `r1-feedback-panel` & `ExplanationV2` | `0` / `0` | `0 px` | **ĐẠT** |
| **R2** Headline Editor | Tải `r2-headline-editor`, tương tác chọn heading bank | `0` / `0` | `0 px` | **ĐẠT** |
| **R3** Gap Filler | Đoán POS (`r3-pos-noun`) → gõ vượt/đúng giới hạn từ (báo `w-count-error`) → mở `ExplanationV2`, `SafeRedo` & `PostMortem` | `0` / `0` | `0 px` | **ĐẠT** |
| **L1** Trap Detector (`#/play/l1`) | Mở `#/play/l1?reverse=1` (bước 1 Reverse Listening), quay lại làm bài → Debrief → mở `SafeRedo` | **1 `console.error` React** khi bấm `l1-mode-reverse` | — *(test lỗi)* | **CHƯA ĐẠT** |
| **L2** Dictation Ladder | Bắt đầu → gõ câu → `l2-diff-view` → mở tùy chọn Shadowing (`shadow-player`) | `0` / `0` | `0 px` | **ĐẠT** |
| **W1** Essay Lab | `PlanGate` (khoá khi trống → mở khi đủ cấu trúc) → `ConnectorDiet` → gửi Draft 1 → **Cổng Draft 2 mở khoá giai đoạn 2** (`INV-PED-03`) | `0` / `0` | `0 px` | **ĐẠT** |
| **W2** Writing Sprints | Hiện đủ 5 sprint mới (`upgrade5`, `specificity`, `no_linker`, `examiner`, `freewrite`) & chạy `upgrade5` | `0` / `0` | `0 px` | **ĐẠT** |
| **N1** Error Boss | Chẩn đoán đủ 15 câu → vào sảnh Boss → đấu 3 hiệp liên tiếp → kích hoạt Choáng (`INV-PED-05`) | `0` / `0` | `0 px` | **ĐẠT** |
| **N2** Overview Forge | Bước 1 đọc trục → Bước 2 gom nhóm → Bước 3 lọc 3 key features → Bước 4 viết Overview (cảnh báo khi chèn số liệu) → mở Band 8 | `0` / `0` | `0 px` | **ĐẠT** |
| **N3** Xưởng Tái tạo | Đường A (từ khoá gợi ý → dịch → diff → thu hoạch) & Đường B (`n3Queue` dịch ngược từ câu sai) | `0` / `0` | `0 px` | **ĐẠT** |
| **N4** Vườn Input | `Known-Word Meter` → luồng Trôi (4 giấy đọc, WPM, 3 câu hỏi đọc hiểu) → luồng Đào (trần 5 lượt → gặp lần 2 kết tinh thẻ V1) | `0` / `0` | `0 px` | **ĐẠT UI** *(lỗi data JSON)* |
| **Ngược R1** (`#/play/r1?reverse=1`) | Điều hướng trực tiếp `#/play/r1?reverse=1` để mở `reverse-reading-flow` | `0` | — | **THẤT BẠI (CHẶN)** |

### Đo INP dưới `CPU ×4` (`PERF_STRICT=1`, Test 9 trên bản build production `dist-e2e`)

| Điểm chạm tương tác | Ngưỡng cổng (`INV-PERF-01`) | Kết quả đo production (`startPreview`) | Ghi chú dev mode (`vite dev`) |
| --- | --- | --- | --- |
| `v1` (bấm hành động tại `v1-node`) | `<= 200 ms` | **`144 ms`** (ĐẠT) | Trên `vite dev` StrictMode từng đo `240–328 ms` |
| `r3-pos` (bấm chip `r3-pos-noun`) | `<= 200 ms` | **`64 ms`** (ĐẠT) | Trên `vite dev` StrictMode từng đo `408–432 ms` |
| `n1-diag` (chọn từ ở chẩn đoán `N1`) | `<= 200 ms` | **`96 ms`** (ĐẠT) | Trên `vite dev` từng đo `160–264 ms` |
| `n2-step1` (chọn đáp án bước 1 `N2`) | `<= 200 ms` | **`24 ms`** (ĐẠT) | Trên `vite dev` từng đo `144–192 ms` |

---

## 3. Soi chéo theo Bất biến Cổng Đỏ (`03-LUAT-BAY-CONG-DO.md`)

| Mã bất biến | Kiểm tra thực tế trong code & runtime | Kết quả |
| --- | --- | --- |
| `INV-PED-01` (2-tầng chấm không lộ đáp án sớm) | `W1`, `R3`, `N3`, `L1` giữ luồng gợi ý / Draft 1 trước khi mở bản mẫu hoặc Draft 2 | **ĐẠT** |
| `INV-PED-02` (FSRS / tiến độ chỉ cập nhật từ dữ liệu thật) | `N4` kết tinh thẻ khi gặp lần 2 (`recordN4Encounter`); `R1/L1` SafeRedo không cộng lặp FSRS | **ĐẠT** |
| `INV-PED-03` (`W1` Draft 2 mở khoá giai đoạn 2) | `W1EssayLab.tsx` + `PlanGate.tsx` + `ConnectorDiet.tsx` bắt buộc hoàn thành Cổng Draft 2 | **ĐẠT** |
| `INV-PED-04` (XP hàng ngày có trần `400 XP/ngày`, qua `awardMasteryXp`) | **`R3` (`engine.ts:542-548`) gán cứng `masteryXp = 40` không qua `awardMasteryXp`; `N2OverviewForge.tsx:216` truyền cứng `dailyXpEarnedSoFar: 0`** | **VI PHẠM** |
| `INV-PED-05` (`N1` Chẩn đoán 15 câu + Đấu Boss 3 hiệp -> Choáng) | `N1ErrorBoss.tsx` đủ 15 câu chẩn đoán, chiến đấu 3 hiệp và trạng thái Choáng | **ĐẠT** |
| `INV-DATA-01` (Dữ liệu JSON sạch, khớp schema, không lọt HTML/placeholder) | **`public/data/reading/n4_input_garden.json` lọt HTML scrape thô trong `12/60` bài (`28` câu hỏi)** | **VI PHẠM (NẶNG)** |
| `INV-PERF-01` (`INP <= 200 ms` `CPU ×4`, `LCP <= 2,5s`, precache `< 1,5 MB`) | `INP` bản production đạt (`24–144 ms`), nhưng `LCP Hôm nay = 2792 ms` và `sw.js` precache `1845.30 KiB` (`vite.config.ts:68-71`) | **CHƯA ĐẠT ĐỦ** |
| `INV-UI-01` (`0` màu hardcode, `0` jargon nội bộ, `0 px` tràn ngang mobile) | `hardcoded-colors`: `0`; tràn ngang mobile: `0 px`; **lọt từ `FSRS` ở 3 chỗ UI người học** | **VI PHẠM NHẸ** |

---

## 4. Danh sách lỗi phát hiện chi tiết (kèm `file:dòng` & cách tái hiện)

### Nhóm `CHẶN` (Bắt buộc vá trước khi cho qua Cổng)

1. **`#/play/r1?reverse=1` không kích hoạt chế độ Ngược ở `R1`**
   - **Vị trí:** [`src/games/r1-tfng-judge/R1TfngJudge.tsx:501`](file:///D:/English-wt/L1/src/games/r1-tfng-judge/R1TfngJudge.tsx#L501) (so với [`src/games/l1-trap-detector/L1TrapDetector.tsx:268-273`](file:///D:/English-wt/L1/src/games/l1-trap-detector/L1TrapDetector.tsx#L268-L273))
   - **Chi tiết:** `R1TfngJudge` khởi tạo `const [reverseMode, setReverseMode] = useState(false);` cố định, không đọc tham số `?reverse=1` từ `window.location.hash`.
   - **Tái hiện:** Điều hướng trực tiếp tới `/#/play/r1?reverse=1` (hoặc chạy Test 8 trong `e2e/modes-batch4.spec.ts`) → trang mở màn Judge thường thay vì `reverse-reading-flow`.

2. **`L1TrapDetector` gọi `appNavigate` bên trong state updater gây React `console.error`**
   - **Vị trí:** [`src/games/l1-trap-detector/L1TrapDetector.tsx:917-931`](file:///D:/English-wt/L1/src/games/l1-trap-detector/L1TrapDetector.tsx#L917-L931)
   - **Chi tiết:** Khi bấm nút `l1-mode-reverse`, hàm xử lý gọi `appNavigate(...)` ngay bên trong callback của `setReverseToggle((prev) => ...)`, vi phạm rule render thuần của React và làm cập nhật `PlayScreen` khi đang render `L1TrapDetector`.
   - **Tái hiện:** Mở `/#/play/l1?reverse=1` rồi bấm nút chuyển chế độ `l1-mode-reverse` → console báo: `Cannot update a component (PlayScreen) while rendering a different component (L1TrapDetector)` (bắt trực tiếp bởi Test 8 `modes-batch4.spec.ts`).

### Nhóm `NẶNG` (Cần vá trong đợt sửa Chặng 4 / dữ liệu)

3. **`n4_input_garden.json` rò thẻ HTML/DOM scrape thô vào câu hỏi đọc hiểu (`INV-DATA-01`)**
   - **Vị trí:** [`public/data/reading/n4_input_garden.json`](file:///D:/English-wt/L1/public/data/reading/n4_input_garden.json) (ví dụ các bài `garden:054` `g_q1..3`, `garden:034` `g_q1..3`, `garden:037` `g_q1, g_q3`)
   - **Chi tiết:** Qua kiểm tra toàn bộ `60` bài trong file, có **`12/60` bài (`28` câu `comprehensionQuestions[].prompt`)** bị lọt thẻ/thuộc tính HTML từ nguồn scrape (`id="q1-2-3-4-5-6-7-8-anchor">`, `<input name="q3`, `</label`, `TRUE FALSE <`, hoặc câu hướng dẫn bị tách thành `g_q1`).
   - **Tái hiện:** Quét regex `[<>]|id=|anchor` trên `comprehensionQuestions[].prompt` của `public/data/reading/n4_input_garden.json`, hoặc chơi N4 gặp các bài `garden:034`, `garden:037`, `garden:054`.

4. **Race bất đồng bộ ở nút Đào trong `N4InputGarden.tsx` gây flaky test `n4.test.tsx:302`**
   - **Vị trí:** [`src/games/n4-input-garden/N4InputGarden.tsx:408-419`](file:///D:/English-wt/L1/src/games/n4-input-garden/N4InputGarden.tsx#L408-L419)
   - **Chi tiết:** `setDugLemmas(...)` chạy đồng bộ **trước** `await recordN4Encounter(...)` và `setLookupSheet({ open: true })`. Dưới tải CPU cao khi chạy toàn suite Vitest song song, `n4-dig-budget-pill` nhảy sang `3/5` trước khi sheet `"Đã hiểu, đọc tiếp"` kịp mở, dẫn tới lần chạy suite trước fail đơn lẻ tại `src/games/n4-input-garden/n4.test.tsx:302` (`1/89` files), dù chạy lẻ `7/7` pass và lần chạy cuối không có tải nền pass `89/89`.
   - **Tái hiện:** Chạy `npm test -- --run` khi CPU bận, hoặc kiểm tra thứ tự cập nhật state ở `N4InputGarden.tsx:408-419`.

5. **`R3 Gap Filler` thưởng cứng `40 XP` không qua `awardMasteryXp` (`INV-PED-04`)**
   - **Vị trí:** [`src/games/r3-gap-filler/engine.ts:542-548`](file:///D:/English-wt/L1/src/games/r3-gap-filler/engine.ts#L542-L548)
   - **Chi tiết:** Khi hoàn thành lượt luyện `>= 80%`, engine gán trực tiếp `masteryXp = 40` thay vì gọi hàm dùng chung `awardMasteryXp`, bỏ qua trần `400 XP/ngày` và cho phép cộng lặp XP mỗi phiên.
   - **Tái hiện:** Đọc `engine.ts:542-548` hoặc hoàn thành nhiều phiên R3 đạt `>= 80%` trong cùng một ngày.

6. **`LCP Hôm nay = 2792 ms` & `sw.js` precache `1845.30 KiB` vượt ngưỡng `INV-PERF-01`**
   - **Vị trí:** [`vite.config.ts:68-71`](file:///D:/English-wt/L1/vite.config.ts#L68-L71) (`LAZY_CHUNK_GLOBS`) và kết quả `e2e/perf.spec.ts`
   - **Chi tiết:** `LAZY_CHUNK_GLOBS` vẫn chỉ liệt kê 10 mode cũ (`v1..w2, s1`), bỏ sót các chunk Chặng 4 (`r3, s2, n1..n5, SafeRedo...`) làm `dist-e2e/sw.js` precache `181 entries` (`1845.30 KiB > 1500 KiB`) và LCP Hôm nay đạt `2792 ms` (`> 2500 ms`). *(Theo kế hoạch, hạng mục dọn chunk này nằm ở `r-7b` Chặng 7 nhưng cần theo dõi chặt trước cổng phát hành).*

### Nhóm `NHẸ / TRUNG BÌNH`

7. **`N2` truyền cứng `dailyXpEarnedSoFar: 0` khi chốt Bước 4 (`INV-PED-04`)**
   - **Vị trí:** [`src/games/n2-overview-forge/N2OverviewForge.tsx:216`](file:///D:/English-wt/L1/src/games/n2-overview-forge/N2OverviewForge.tsx#L216)
   - **Chi tiết:** Gọi `evaluateStep4Completion` với `dailyXpEarnedSoFar: 0` cứng thay vì đọc tổng XP trong ngày từ `db.kv`.

8. **Click vào giữa bucket đang có chip ở `N2` Bước 2 vô tình gỡ chip thay vì đặt chip mới**
   - **Vị trí:** [`src/games/n2-overview-forge/N2OverviewForge.tsx:633-638`](file:///D:/English-wt/L1/src/games/n2-overview-forge/N2OverviewForge.tsx#L633-L638)
   - **Chi tiết:** Thẻ `<span>` của chip đã đặt bên trong bucket `div[role="button"]` gắn `onClick={(e) => { e.stopPropagation(); removeFromBucket(label); }}`. Khi bucket đã có 1–2 chip chiếm gần hết bề mặt, người dùng chọn chip mới rồi bấm vào vùng giữa bucket sẽ chạm vào chip cũ và gỡ nhầm chip cũ.

9. **Lọt thuật ngữ nội bộ `FSRS` ra giao diện người dùng (`INV-UI-01`)**
   - **Vị trí:** [`src/games/_shared/PostMortem.tsx:44`](file:///D:/English-wt/L1/src/games/_shared/PostMortem.tsx#L44), [`src/games/s1-mock-examiner/ReverseSpeakingFlow.tsx:716`](file:///D:/English-wt/L1/src/games/s1-mock-examiner/ReverseSpeakingFlow.tsx#L716) (bắt bởi `internal-jargon.mjs`), và [`src/games/n4-input-garden/N4InputGarden.tsx:1383`](file:///D:/English-wt/L1/src/games/n4-input-garden/N4InputGarden.tsx#L1383).

10. **Lưu ý tối ưu `R3GapFiller` INP trên Dev / máy yếu**
    - **Vị trí:** [`src/games/r3-gap-filler/R3GapFiller.tsx:697-702`](file:///D:/English-wt/L1/src/games/r3-gap-filler/R3GapFiller.tsx#L697-L702)
    - **Chi tiết:** Trên bản production `dist-e2e`, INP khi bấm `r3-pos-noun` dưới `CPU ×4` đạt **`64 ms`** (ĐẠT), nhưng trên Vite dev server từng đo `408–432 ms` do `setSession(...)` re-render toàn bộ `<PassageView>` chưa memoize kèm `playSfx('tap')` đồng bộ khởi tạo `AudioContext` ở cú chạm đầu. Nên bọc `React.memo` cho `<PassageView>` để dự phòng máy yếu.
