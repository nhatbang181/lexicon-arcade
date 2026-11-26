# REVIEW T4-C (Chặng 1 · C-W) – Reviewer A (`rv3-t4-c-a3`) – model Gemini 4 Carbon (High)

> Phạm vi Chặng 1 (`DECISIONS.md` · `SR-92`): `play/w1`, `play/w2`, `portfolio`, `GradingPanel`, `ChartRenderer`, `vocabLoaders`, `essayRepo`, `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`, đóng 2 nợ `HANDOFF` (`#0f172a` & `v2v3_fixtures`). Hệ Bùa & 3 `test.fixme` cuối `e2e/juice.spec.ts` thuộc **Chặng 2**. Merge-base `caee8a3` → `HEAD` `d342d15`.

## 0. Chấm mù (làm ĐẦU TIÊN)

Làm trước khi đọc code UI hay `BAO-CAO-T4-C.md`: chụp 12 ảnh `.jpg` (`--no-loi 1`) vào `out/review-T4-C-A`, trộn với `docs/audit-max/anh-goc` ra `shuffle-001..024.jpg`, chấm trọn vẹn vào [PHIEU-CHAM.md](file:///D:/English-wt/T4-C/out/cham-mu-T4-C-A/PHIEU-CHAM.md) rồi mới mở [key.json](file:///D:/English-wt/T4-C/out/cham-mu-T4-C-A/key.json).

| Màn (`route`) | Gốc: R2 / R4 / R5 / R6 | **TB gốc** | Mới: R2 / R4 / R5 / R6 | **TB mới** | **Δ (mới − gốc)** | Ngưỡng `≥ +3,0` |
|---|---|---:|---|---:|---:|---|
| `play/w1` (sảnh W1) | 2,50 / 1,75 / 3,25 / 4,75 *(trừ `shuffle-012` trắng: 3,00 / 2,00 / 4,00 / 6,00)* | **3,06** *(3,75)* | 8,63 / 8,25 / 8,88 / 9,00 (`shuffle-007,013,019,021`) | **8,69** | **+5,63** *(+4,94)* | ĐẠT |
| `play/w2` (sảnh W2) | 4,00 / 3,00 / 4,00 / 5,00 (`shuffle-004,017,018,023`) | **4,00** | 8,75 / 8,25 / 8,88 / 9,00 (`shuffle-010,014,015,022`) | **8,72** | **+4,72** | ĐẠT |
| `portfolio` (Kho bài viết) | 3,00 / 2,00 / 4,00 / 6,00 (`shuffle-001,002,006,016`) | **3,75** | 8,50 / 8,50 / 8,75 / 8,75 (`shuffle-008,011,020,024`) | **8,63** | **+4,88** | ĐẠT |

- **Chấm trực tiếp màn sau tương tác (`out/review-T4-C-A-inter/`):** W1 đang viết (`375x667-dark-w1-task2-writing.png`, `375x667-dark-w1-map-w1022.png`) `TB 8,83` · W1 đã chấm (`390x844-dark-w1-graded.png`) `TB 8,83` · Recap W1/W2 (`390x844-dark-w1-recap.png`, `375x667-dark-w2-recap.png`) `TB 8,75` · W2 đang chơi (`375x667-dark-w2-overview.png`, `375x667-dark-w2-idea.png`) `TB 8,33` · Portfolio có ≥ 5 bài (`390x844-dark-portfolio-toast-nav.png`, `1280x800-light-portfolio-seeded.png`) `TB 8,38`.

---

## 1. Kết quả tự chạy lại

- **`audit-ui.mjs` 42 lượt** (port `5303`, `play/w1,play/w2,portfolio` × 7 khung × `dark,light` → [BAO-CAO.md](file:///D:/English-wt/T4-C/out/review-T4-C-A-loi/BAO-CAO.md)): **`0 CHẶN · 0 NẶNG · 0 NHẸ`** (`0` tràn ngang, `0` nút `< 44 px`, `0` chữ `< 12 px`, `0` lỗi JS; `375×667`: `6/6/6` icon màu, `390×844`: `9/7/7` icon màu, `1` Lexi). Đã soi đủ 18 ảnh iPhone (`375, 390, 430`).
- **`audit-ui.mjs --reduced 1` (12 lượt)** ([BAO-CAO.md](file:///D:/English-wt/T4-C/out/review-T4-C-A-reduced/BAO-CAO.md)): **`0 CHẶN`**, `chuyển động = 0` cả 12 lượt (`J8 = 0`; cờ `J9:8 M4:4` do tắt chuyển động được `LUAT.md` J9 miễn).

| # | Kiểm (`KIEM-THU` §2) | Lệnh chạy độc lập | Số đo thật | Kết luận |
|---|---|---|---|---|
| 1 | Kiểu TS | `npx tsc --noEmit -p .` | `0` lỗi (`exit 0`) | ĐẠT |
| 2 | Unit | `npm test` | `57/57` file · **`633/633` PASS** (`W1:18, W2:20, Chart:28, grading:45`), `26,47 s` toàn repo (40 worker) | ĐẠT |
| 3 | Dữ liệu | `npm run validate:data` | `PASS` (`153/153` credits, `100/100` sha256, `377,48/2048 KB` hình, `54,24/250 KB` SFX, `50` cliché, `60` Task 2, `24` Task 1) | ĐẠT |
| 6 | Màu & tương phản | `hardcoded-colors.mjs` + `contrast.mjs` | **`0` chỗ / `198` file** (đóng `#0f172a`); **`144/144` cặp đạt** (`dark/light/exam` × 48) | ĐẠT |
| 7 | Fold `375×667` | Đo DOM thật 5 dạng W2 + Task 2 W1 | W2 `cardTop = 78 px ≤ 80 px`, `Idea submitBottom = 497 ≤ 667`, `Upgrade choice3Bottom = 573 ≤ 667`; W1 `taTop = 353 px`, `17 px` | ĐẠT |
| 8 | A11y (`axe`) | `PW_PORT=5313 PW_PREVIEW_PORT=4243 npx playwright test e2e/a11y.spec.ts -g "play-w1"` + sau tương tác | `play-w1` sảnh & W1 đã chấm (`dark`/`light`): **`2/2 PASS`, `0` serious/critical**; Portfolio `dark` có dữ liệu vướng `Pill` `4,02:1` (lỗi `#3`) | 1 NẶNG (`#3`) |
| 9 | Juice & E2E M4 | `PW_PORT=5313 PW_PREVIEW_PORT=4243 npx playwright test e2e/m4.spec.ts e2e/juice-writing.spec.ts` | **`6/6 PASS`** (`1,4 m`): `W1-10` Δ band + confetti + dọn hạt; `W2-09` combo `×3/×5` ≥ 3 kênh & sai lắc `±6 px` `0` hạt | ĐẠT |
| 11–12 | Bundle & rò prod | `vite build --outDir out/dist-rv-a` + `size-budget.mjs --strict-leaks` | `#/` **`214,9 KB` gzip**, CSS **`81,07 KB`**, chunk max `45 KB` (`W1 19,99`, `W2 24,56`, `Chart 21,56`, `Port 8,32`), precache **`1446,09 KiB`**, **`0` rò** `v2v3_fixtures` / `TASK2_CLAUDE_RESPONSE` | ĐẠT |
| 16–17 | Lưu phiên & JS | IndexedDB + listener `console.error`/`pageerror` | W1 autosave `1,2 s` giữ `text`, `planText`, `showPlan`, `progressAttemptId`; **`0` lỗi console/pageerror** | ĐẠT |
| 22–23 | Chống gian lận | `git diff --name-only caee8a3..d342d15` + `sha256` 10 asset | `18` file đúng quyền Chặng 1; `0` sửa `cong-cu/`, `LUAT`, `KIEM-THU`, `scripts/qa|validate`; `0` `.skip`/`data-audit-ignore`/`SR-10`; **`10/10` sha256 khớp** | ĐẠT |

- **Checklist `KIEM-THU` §4 (`390` & `1280`):** `[x]` 0 tràn ngang · `[x]` 1 nút primary (`hidePrimaryVariant`) · `[x]` câu hỏi + đáp án trong màn đầu `375/390` · `[x]` sạch mã nội bộ (`Band ≈ 4.0–9.0`) · `[x]` Lexi `72 px` + hero + `6–11` icon màu · `[x]` ≥ 1 tín hiệu sống ở sảnh · `[x]` 0 động vùng chữ (`J3`) · `[x]` theme sáng rõ · `[x]` XP/streak khớp · `[~]` sau tương tác còn lỗi `#1, #2, #3`.

---

## 2. Lỗi tìm thấy (6 lỗi cụ thể, xếp nặng → nhẹ)

| # | Màn/route | Khung + theme | Vị trí `(x,y,w,h)` trên ảnh | Mã luật | Mức | Mô tả | Cách sửa đề xuất |
|---|---|---|---|---|---|---|---|
| 1 | `play/w2`, `portfolio` | `375×667` `dark`/`light` (`375x667-dark-w2-toast-overlap.png`), `390×844` `dark` (`390x844-dark-portfolio-toast-nav.png`) | W2 Toast `(0,577,359,74)` đè `w2-next-btn` `(172,592,176,44)`; nút `✕` `(318,594,24,24)`; Port Toast `(12,754,366,74)` đè nav `(0,785,390,59)` | `SR-42`, `D3`, `J3` | **NẶNG** | Bấm lưu cụm từ ở `W2WritingSprints.tsx:1745,2954` bật `<Toast>` `fixed bottom-4 right-4` đè trực tiếp lên nút chính `"Câu tiếp theo"` trong 3,5 s; nút đóng ở `Toast.tsx:72` chỉ `24×24 px` (`< 44 px`). Ở `PortfolioScreen.tsx:1233`, lưu band thật cũng bật Toast đè thanh điều hướng dưới. | Đổi sang `InlineStatusBanner` trong luồng tại `W2WritingSprints.tsx` và `PortfolioScreen.tsx` (như `W1EssayLab.tsx`), và đặt `min-h-[44px] min-w-[44px]` cho nút đóng `Toast.tsx`. |
| 2 | `play/w2` | `375×667`, `1280×800` `dark`/`light` (`375x667-dark-w2-thesis-wrong-icon.png`, `375x667-dark-w2-upgrade-wrong.png`) | Thesis 4 ô trượt `(29,426,157,34)`..`(194,468,156,34)`; Upgrade nút A `(27,269,321,101)` & B `(27,378,321,63)` | `UX-03` | **NẶNG** | Ở `Thesis Sprint` (`W2WritingSprints.tsx:2589`), tiêu chí **sai** (`!chk.ok`) vẫn vẽ icon dấu tích `<CheckCircle2>` tô đỏ, gây nhiễu cho người mù màu. Ở `Cliché`/`Upgrade` (`:2730, :2880`), 4 nút đáp án sau khi chọn chỉ đổi màu nền/viền, thiếu icon `✓`/`✕`. | Dùng `<XCircle>` khi `!chk.ok` ở Thesis; thêm icon `✓` cho đáp án đúng và `✕` cho đáp án chọn sai ở Cliché/Upgrade. |
| 3 | `portfolio` (có bài chấm) | `390×844` `dark` (`390x844-dark-portfolio-toast-nav.png`) | Pill `"Band ước lượng: 6.5"` `(198,725,147,22)` & Pill `"Lỗi cần tránh"` (`PortfolioScreen.tsx:771,980`) | `D2`, `UX-03` | **NẶNG** | `axe-core` báo `7` điểm `color-contrast` (`serious`) ở theme tối: `<Pill tone="info">` chữ `#3b82f6` trên `#182746` đạt **`4,02:1 < 4,5:1`** (`12 px`), `<Pill tone="wrong">` `#ef4444` trên `#311e2d` đạt **`4,12:1 < 4,5:1`**. | Pha sáng chữ `Pill.tsx` ở dark theme (`color-mix(in srgb, ${fg} 75%, var(--color-text))`) để đạt `≥ 4,8:1` trên `surface-2`. |
| 4 | `play/w2` | `375×667` `dark` (`375x667-dark-w2-recap.png`) | Bảng điểm & thẻ câu sai `(12,560,351,107)` (`w2/engine.ts:140`, `W2WritingSprints.tsx:785`) | `01-GAME` §5, `PP-11` | **NHẸ** | Trắc nghiệm 4 lựa chọn (`Cliché`/`Upgrade`) đang tính `15 XP` gốc (thay vì `10 XP` nhận diện) và nhân `×1,1` ngay câu đúng đầu tiên (`17 XP`); đồng thời câu MCQ làm sai chưa tự ghi vào `db.cards` nếu người học không bấm tay `"Lưu cụm vào sổ ôn"`. | Tách `RECOGNITION_BASE_XP = 10`, giữ `×1,0` ở `streak = 1`, và tự `upsertWithCard` tối đa 3 câu MCQ sai ở phiên chính (`!isRetry`). |
| 5 | `portfolio`, `play/w1` | `375×667`, `390×844` `dark`/`light` (`shuffle-008.jpg`, `375x667-dark-w1-lobby-task1.png`) | Port KPI 3 dòng phụ `(61,628,99,16)`; W1 Hero Task 1 `(60,420,257,78)` | `KIEM-THU` §4, `SR-41` | **NHẸ** | Trên `Portfolio` trống mobile, dòng phụ KPI 3 (`PortfolioScreen.tsx:599`) bị `truncate` thành `"Chấm 1 bài để ..."` (`109 > 99 px`). Trên Hero `W1` tab Task 1 (`W1EssayLab.tsx:1969`), đề bị nối cứng `promptPreview + '...'`. | Đổi nhãn phụ KPI 3 thành `"Chưa có bài chấm"` và hiện trọn câu đề ngắn trên Hero Task 1. |
| 6 | `play/w1` | `375×667`, `390×844` `dark`/`light` (`375x667-dark-w1-task1-bar.png`, `390x844-dark-w1-recap.png`) | SVG `w1:001` `(25,290,325,130)`; dòng 1 W1 Recap `(37,211,316,40)` | `D4`, `UX-04` | **NHẸ** | `ChartRenderer.tsx` co `viewBox="0 0 640 255"` xuống rộng `305 px` trên `375×667` (`0,48×`), làm chữ `fontSize={12}` trong SVG còn cao `~7–8 px` (dù có nút mở `"Bảng số liệu"` HTML chữ `≥ 12 px`). Trên W1 Recap, dòng đầu ghi `"Đúng 1 câu"` cho bài luận. | Tăng `fontSize` SVG khi màn hẹp (hoặc `viewBox` ngang `420`) và thêm prop `baseLabel="Hoàn thành bài viết"` ở `RecapScreen`. |

> **Theo màn:** `play/w1`: **0 CHẶN · 0 NẶNG · 2 NHẸ** (`#5b,#6`) · `play/w2`: **0 CHẶN · 2 NẶNG** (`#1,#2`) · **1 NHẸ** (`#4`) · `portfolio`: **0 CHẶN · 1 NẶNG** (`#3`, cộng Toast `#1`) · **1 NHẸ** (`#5a`). Đạt `0 CHẶN` và `≤ 2 NẶNG/màn`.

---

## 3. Rubric (`KIEM-THU.md` §3)

### 3.1 Bảng 10 tiêu chí có trọng số (`W1 / W2 / Portfolio`)

| # | Tiêu chí (Trọng số) | Chung | `W1 / W2 / Port` | Lý do theo mốc 4/7/10 + tên ảnh |
|---|---|:---:|:---:|---|
| R1 | **Sư phạm** (`15%`) | **9,0** | `9,5 / 8,5 / 9,0` | Tiệm cận 10: W1 100% sản xuất có tự chấm 4 tiêu chí, trích dẫn câu gốc (`quoteVerified`), mẫu Band 8 gắn 7 chú thích bấm xem và sửa bài v2 (`390x844-dark-w1-graded.png`); W2 đạt 60% lượt viết câu thật (`3/5` dạng), khoá bài mẫu sau tự chấm + `"Lần sau để ý:"` (`375x667-dark-w2-upgrade-wrong.png`), trừ `0,5` ở W2 vì câu MCQ sai chưa tự đẩy vào FSRS (`#4`). |
| R2 | **Cảm giác game** (`15%`) | **8,5** | `8,5 / 8,5 / 8,5` | Trên mốc 7 rõ rệt: thẻ `LiveCard` gờ 3D, Lexi dẫn dắt, 3 sao mục tiêu nhỏ ở W1 và cộng điểm kiểu Balatro ở Recap (`shuffle-010.jpg`, `shuffle-013.jpg`, `375x667-dark-w2-recap.png`); danh sách đề/bài cũ bên dưới còn dáng thẻ mục lục học thuật. |
| R3 | **Juice** (`10%`) | **9,0** | `9,0 / 9,0 / 8,5` | Đạt chuẩn mốc 10 ở luồng chính: W1 `W1-10` trượt Δ band + `levelUp` + confetti góc trên (`390x844-dark-w1-graded.png`) và tắt sạch động lúc viết (`375x667-dark-w1-task2-writing.png`); W2 `W2-09` đủ ≥ 3 kênh ở `×3/×5`, sai lắc `±6 px` `0` hạt (`390x844-dark-t4c-demo.webm`). |
| R4 | **Mật độ & chất lượng hình + nhân vật** (`10%`) | **8,5** | `8,5 / 8,5 / 8,5` | Mỗi màn khung có Lexi `72 px` + tranh hero `object-contain` + `6–11` icon màu Fluent 3D (`shuffle-007.jpg`, `shuffle-014.jpg`, `shuffle-020.jpg`); trừ nhẹ vì tranh vector phẳng unDraw lệch chất liệu 3D bóng của Lexi. |
| R5 | **Thứ bậc & bố cục** (`10%`) | **8,5** | `9,0 / 8,5 / 8,5` | Đúng 1 nút primary, sạch mã nội bộ, cả 5 dạng W2 có `cardTop = 78 px ≤ 80 px` vừa `375×667` (`375x667-dark-w2-idea.png`) và bản đồ `w1:022` không cắt chữ (`375x667-dark-w1-map-w1022.png`); trừ `0,5` cho lỗi NẶNG `#1` (`375x667-dark-w2-toast-overlap.png`). |
| R6 | **Đọc & truy cập** (`10%`) | **8,0** | `8,5 / 8,0 / 8,0` | Chữ viết/câu hỏi `17–18 px` (`375x667-dark-w1-task2-writing.png`), phím `1–4`/`Ctrl+Enter`/`Enter` đầy đủ, `reduced-motion` tắt sạch động (`390x844-light-play_w1-loi.png`); đã trừ `2 × 0,5` cho lỗi NẶNG `#2` (`375x667-dark-w2-thesis-wrong-icon.png`) và `#3` (`390x844-dark-portfolio-toast-nav.png`). |
| R7 | **Độ khó thích ứng** (`10%`) | **8,5** | `8,5 / 8,5 / 8,5` | Nhãn thống nhất `Band ≈ 4.0–9.0` (`shuffle-013.jpg`), W1 gợi ý đề theo bậc trên 60 đề/25 chủ đề Việt, W2 chọn đề theo level + khử trùng 14 ngày (`375x667-dark-w2-overview.png`); 2 nhiễu khẩu ngữ ở `Cliché` hơi dễ ở band cao. |
| R8 | **Thưởng & tiến bộ** (`5%`) | **8,5** | `9,0 / 8,5 / 9,0` | W1 thưởng `50/20+10+20+30 XP` chỉ lần đầu, `0 XP` khi paste/Exam (`390x844-dark-w1-recap.png`); W2 trần combo `×2,0`, retry `0 XP`, cột xanh band thật nổi rõ (`1280x800-light-portfolio-seeded.png`); trừ `0,5` ở W2 vì lỗi `#4`. |
| R9 | **Vòng lặp hằng ngày** (`10%`) | **9,0** | `9,0 / 9,0 / 9,0` | Khép kín sảnh → học → Recap Balatro có `nextTask` → Kho bài viết hiệu chuẩn sau 5 bài (`390x844-dark-w1-recap.png`, `1280x800-light-portfolio-seeded.png`); autosave `1,2 s` giữ nguyên dàn ý & `progressAttemptId`. |
| R10 | **Nhất quán & độ tin cậy** (`5%`) | **9,0** | `9,0 / 9,0 / 9,0` | Đồng bộ 1 hệ token trên cả 3 màn (`390x844-light-portfolio-loi.png`), sạch `#0f172a` & `v2v3_fixtures`, `633/633` unit + `8/8` E2E xanh, `0` lỗi console. |
| **Tổng** | **Có trọng số (`≥ 8,5`, min `≥ 7,0`)** | **`8,65`** | **`8,88 / 8,58 / 8,63`** | **ĐẠT cả tổng chung (`8,65`) lẫn từng màn riêng lẻ (`≥ 8,58`), không tiêu chí nào `< 8,0`.** |

### 3.2 Rubric con 6 cột (`KIEM-THU.md` §3.3)

| Game | Cơ chế (`≥ 8`) | Độ vui (`≥ 8`) | Sư phạm (`≥ 9`) | Độ khó (`≥ 8`) | Thưởng (`≥ 8`) | Juice (`≥ 9`) | Kết luận |
|---|:---:|:---:|:---:|:---:|:---:|:---:|---|
| **W1 Essay Lab** (`play/w1`) | **9,0** | **8,5** | **9,5** | **8,5** | **9,0** | **9,0** | **ĐẠT 6/6 cột** |
| **W2 Writing Sprints** (`play/w2`) | **8,5** | **8,5** | **9,0** | **8,0** | **8,5** | **9,0** | **ĐẠT 6/6 cột** |

---

## 4. Chức năng (`KE-HOACH-T4-C.md`)

| Nhóm | Kết quả tự bấm kiểm trên `375×667`, `390×844`, `1280×800` | Trạng thái |
|---|---|---|
| **1. W1 Essay Lab** | Sảnh Task 1/2, lọc chủ đề Việt, đủ **7/7 dạng biểu đồ Task 1** (`bar, line, pie, table, mixed, process, map w1:022`) + `"Bảng số liệu"`, dàn ý, ngân hàng ý, quét cliché trực tiếp, 3 sao mục tiêu nhỏ, chặn XP paste `> 100` ký tự, tạm dừng, modal rời bài, autosave `progressAttemptId`/`showPlan`, Exam (`0 XP/hạt/SFX/mascot` + tự nộp), tự chấm `+10 XP`, mẫu Band 8 (7 chú thích), viết lại v2 (`+30 XP`), Recap Balatro | **Còn 100%** |
| **2. GradingPanel** | Chép prompt kèm `attemptId`, `zod.safeParse` bắt JSON hỏng + prompt sửa, cổng xác nhận lệch `attemptId`, nút DEV dán mẫu (gỡ sạch ở prod), `"Band ước lượng"` + `≥ 3` nhận xét có trích dẫn (`SR-89`), trích lỗi/cụm từ sang SRS, `W1-10` Δ band + confetti 2 góc trên + tự dọn khi đổi route/Exam, `InlineStatusBanner` không đè nút | **Còn 100%** |
| **3. W2 Writing Sprints** | Sảnh gợi ý dạng yếu + 5 dạng ở `375×667` (`Overview` không cắt trục X, `Thesis`, `Idea` `submitBottom=497`, `Cliché` viết hoa đầu câu & 0 dư cách trước dấu câu, `Upgrade`), phím `1–4`/`Ctrl+Enter`/`Enter`, khoá tự kiểm trước mẫu Band 8 (`Model 1/2/3`), sai lắc `±6 px` `0` hạt + `"Lần sau để ý:"`, combo `W2-09` `×3/×5` trần `×2,0`, chấm gộp Claude (`+20 XP`), Recap Balatro, Retry `≤ 5` câu `0 XP / 0 FSRS` (`G4`) | **Còn 100%** |
| **4–6. Portfolio, HANDOFF, E2E** | Trống & có `≥ 5` bài: cột xanh `officialBand` đúng tỉ lệ (`7.0→69 px, 6.5→61 px`), KPI 3/4, `<Link>` (`D8`), chấm nội tuyến 1 nút primary, `Sheet` band thật `3.0–9.0` + hiệu chuẩn 5 mẫu, `Xem`/`Xoá bài`; đóng nợ `#0f172a` & `v2v3_fixtures`; `m4` + `juice-writing` `6/6 PASS` *(Bùa & 3 `fixme` `juice.spec.ts` thuộc Chặng 2 `SR-92`)* | **Còn 100%** |

---

## 5. So với tham chiếu

1. **`W1 Essay Lab`:** *Giống Duolingo / Notion Coach ở* thẻ nhiệm vụ 3D có Lexi dẫn dắt, bàn viết tĩnh lặng tuyệt đối và nghi thức trượt Δ band + bài mẫu Band 8 bấm xem 7 chú thích; *còn kém ở* tranh laptop vector phẳng lệch chất liệu Lexi và chữ trong SVG Task 1 thu nhỏ còn `~7–8 px` trên màn `375 px` (`#6`).
2. **`W2 Writing Sprints`:** *Giống Duolingo / Balatro ở* câu hỏi vào thẳng `y = 78 px` trên iPhone SE, chuỗi `×3/×5` nảy tia lửa cam, câu sai chỉ lắc thẻ `±6 px` và Recap cộng từng dòng khớp toán học; *còn kém ở* `Toast` lưu cụm từ còn đè nút Tiếp (`#1`) và icon tiêu chí trượt ở Thesis còn dùng dấu tích tô đỏ (`#2`).
3. **`Portfolio`:** *Giống hồ sơ thành tích Duolingo ở* 4 thẻ KPI nhấn viền màu, biểu đồ đối sánh cột xanh band thi thật và hiệu chuẩn sau 5 bài; *còn kém ở* tương phản `Pill` tối `4,02:1` (`#3`) và dòng phụ KPI 3 cắt `"..."` trên mobile (`#5`).

---

## 6. Luật script chưa đo, đã kiểm bằng cách nào

| Mã luật | Cách kiểm chứng | Kết quả |
|---|---|---|
| `B2` | Làm sai ở W2 & nộp bài ở W1 trên `375/390`, kiểm ảnh phản hồi | **ĐẠT** — đủ đáp án, giải thích Việt, `"Lần sau để ý:"`, trích dẫn `quoteVerified` & 7 chú thích mẫu |
| `B5` / `SR-42` | Đo `getBoundingClientRect` thẻ câu, đáp án, nút Nộp & Toast trên `375×667` | **ĐẠT fold** (`top=78 px`, `bottom ≤ 573 px`), vướng 1 lỗi NẶNG `#1` khi bật Toast cố định |
| `D6`, `D8` | Đếm nút primary mọi trạng thái (`hidePrimaryVariant`); soi DOM `<Link>` ở Portfolio | **ĐẠT** — đúng `1` nút primary/màn; điều hướng `<Link to="/play/w1">` chuẩn |
| `J1`, `UX-06` | Chạy `juice-writing.spec.ts` gắn spy `sfx` + `fx` + `getAnimations()` & xem video `.webm` | **ĐẠT** — `W1-10` & `W2-09` đủ ≥ 3 kênh; sai chỉ lắc thẻ (`bodyShake=0, fx=0`) |
| `J3, J7, J10, B7` | Soi DOM/style lúc đang viết W1, làm W2 và trong W1 Exam mode | **ĐẠT** — `0` mascot/animation vùng học; Exam `0 XP / 0 hạt / 0 SFX / 0 mascot` |
| `SR-23, 34, 89, G4` | Kiểm khoá `selfChecks`, dán JSON hỏng/lệch ID, đếm `db.attempts`/`reviews` sau Retry | **ĐẠT** — khoá chặt mẫu trước tự chấm; `safeParse` êm; `"Band ước lượng"` rõ; Retry `0 XP / 0 FSRS` |
| `K*, SR-46, SR-60` | So `SHA-256` 10 asset; đo `object-contain` & kiểm `StaticTask1MapCard` `w1:022` | **ĐẠT** — `10/10` sha256 khớp, không méo ảnh, bản đồ `w1:022` `0` cắt chữ |

---

## 7. Phán quyết: **ĐẠT**

- **Đạt đủ cổng `KIEM-THU.md` §3 cho Chặng 1 (`C-W`):** `audit-ui` 42 lượt `0/0/0`; kiểm sau tương tác `0 CHẶN`, mỗi màn `≤ 2 NẶNG` (`W1: 0, W2: 2, Port: 1`); chấm mù `Δ = +5,63 / +4,72 / +4,88 ≥ +3,0`; Rubric trọng số **`8,65 / 10`** (`8,88 / 8,58 / 8,63 ≥ 8,5`, min `8,0 ≥ 7,0`); Rubric con W1 & W2 đạt 6/6 cột; còn **100%** chức năng và đóng sạch 2 nợ `HANDOFF`.
- **Dọn tiếp ở Chặng 2 / Đợt PB:** xử lý `#1` (`InlineStatusBanner` thay Toast cố định + nút đóng `44 px`), `#2` (`<XCircle>` ở Thesis + icon `✓/✕` đáp án MCQ) và `#3` (tương phản `Pill` dark `≥ 4,5:1`).
