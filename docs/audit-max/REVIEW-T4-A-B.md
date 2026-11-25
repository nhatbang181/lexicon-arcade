# REVIEW T4-A – Reviewer B – model Gemini 4 Hydrogen (High)

> Đối tượng kiểm tra: Chặng 2 (`V2`, `V3`, `R1`, `R2`) + hồi quy `V1` trên nhánh `audit-max/T4-A` (`D:\English-wt\T4-A`). Port sử dụng: `5331 / 5341 / 4271`.

## 0. Chấm mù (làm ĐẦU TIÊN)

Đã chụp 16 ảnh sạch `out/review-T4-A-B/*.jpg` (`play/v2,play/v3,play/r1,play/r2` × `390x844,1280x800` × `dark,light`), trộn cùng 16 ảnh `docs/audit-max/anh-goc/` vào `out/cham-mu-T4-A-B/`, chấm đủ 32 ảnh `shuffle-001.jpg`..`shuffle-032.jpg` vào `out/cham-mu-T4-A-B/PHIEU-CHAM.md` **trước khi** mở `key.json`.

| Màn | Gốc (TB không trắng) | Mới (TB) | Chênh lệch (mới − gốc) | Ghi chú (sau khi mở `key.json`) |
|---|---|---|---|---|
| `play/v2` | 5,00 *(3 cặp)* / 4,00 *(4 cặp)* | 8,57 / 8,65 | **+3,57** *(+4,65 gồm 1 ảnh gốc trắng)* | `shuffle-005` (`1280-dark` gốc) là ảnh trắng hoàn toàn (1,0); 3 cặp còn lại gốc 4,9–5,1 → mới 8,4–8,9 |
| `play/v3` | 5,28 *(4 cặp)* | 8,53 | **+3,25** | Gốc 5,0–5,4 (2 nút ×, mất đáy nút Khoá ở 390) → mới 8,3–8,8 (widget radar + đặt cược Chắc/Thử) |
| `play/r1` | 5,37 *(3 cặp)* / 4,28 *(4 cặp)* | 8,37 / 8,40 | **+3,00** *(+4,12 gồm 1 ảnh gốc trắng)* | `shuffle-016` (`1280-light` gốc) là ảnh trắng hoàn toàn (1,0); 3 cặp còn lại gốc 5,1–5,9 → mới 8,3–8,5 |
| `play/r2` | 5,73 *(4 cặp)* | 8,68 | **+2,95** | Gốc 5,6–5,9 (ảnh 390 gốc đã cuộn xuống đoạn B) → mới 8,5–8,9 (masthead báo + thu gọn đoạn A + thanh bước) |
| **Tổng (14 cặp không trắng)** | **5,36** | **8,54** | **+3,18** | Đạt ngưỡng ≥ +3,0 chung (`16 cặp: 4,82 → 8,54, +3,72`); riêng `play/r2` sát ngưỡng (+2,95) |

- **Recap (chấm trực tiếp sau tương tác, không có trong `anh-goc/`):** `v2-375-recap.png` đạt **8,5/10** (R2: 8,5, R4: 8,5, R5: 8,5, R6: 8,5) — `RecapScreen` kiểu Balatro + Lexi trong khung `data-mascot-ok="true"`.

## 1. Kết quả tự chạy lại

| Hạng mục kiểm (`KIEM-THU §2`) | Kết quả Reviewer B tự chạy |
|---|---|
| `npx tsc --noEmit -p .` | **0 lỗi** |
| `npm test` (Vitest) | **57/57 file · 618/618 test PASS** (`13,32 s`) |
| `npm run validate:data` | **PASS (dev)** — 153/153 asset có nguồn, SFX `54,24 KB / 250 KB` |
| `node scripts/qa/hardcoded-colors.mjs` | **0 chỗ trong phạm vi `T4-A`** (7 chỗ `#0f172a` nằm ở `PortfolioScreen.tsx` & `W1EssayLab.tsx`) |
| `node scripts/qa/contrast.mjs` | **144/144 cặp WCAG PASS** (`dark` 48, `light` 48, `exam` 48) |
| `npx vite build` + `size-budget.mjs` | **JS `#/` `214,9 KB` gzip** (≤ 250), **CSS `74,77 KB`** (≤ 130), chunk lớn nhất `legacyEntry` `45,17 KB` gzip (≤ 120), **PWA precache `1364,46 KiB`** (≤ 1500), **0 chuỗi rò** |
| E2E (`PW_PORT=5341 PW_PREVIEW_PORT=4271 PW_CHANNEL=chrome`: `m1`, `m2`, `juice`) | **22 passed, 3 skipped** (3 `test.fixme` cuối thuộc Hôm nay/Thống kê cho `T4-C`), `0 failed` (`3,1 phút`); bài 30 s `V1` CPU ×4 trên bản build `preview` PASS |
| `audit-ui.mjs` (`play/v1..play/r2` × 7 khung × 2 theme = 70 lượt) | **0 CHẶN · 0 NẶNG · 0 NHẸ** (`0 overflowX`, `0 smallTargets`, `0 tinyText`, `0 jargon`, `0 escapes`) |
| Chống gian lận (`07` §5) | Diff chỉ trong file độc quyền `T4-A`; `cong-cu/`, `LUAT.md`, `KIEM-THU.md`, `scripts/qa`, `scripts/validate` giữ nguyên; 0 `data-audit-ignore`/`.skip` mới; **10/10 SHA-256** ngẫu nhiên trong `CREDITS.md` khớp file thật |
| Tương tác thật (`verify.mjs` & `verify-r1.mjs`) | `0 console.error`, `0 pageerror`; R1 Exam `0` thẻ thêm (`cards: 2→2`), `0 XP`; R1 Passage Training `0` thẻ mồ côi (`cards: 6, userItems: 6`); R2 `1180×820` & `1280×800` masthead `overlap: false`; V2 Nung Quiz `375×667` nút `Kiểm tra` `bottom=615`; V3 `375×667` `Lượt tiếp` `bottom=580` |

## 2. Lỗi tìm thấy (xếp nặng → nhẹ)

| # | Màn/route | Khung + theme | Vị trí (x,y,w,h trên ảnh) | Mã luật | Mức | Mô tả | Cách sửa đề xuất |
|---|---|---|---|---|---|---|---|
| 1 | `play/r1` (Judge sai) | `375×667` dark (`r1-375-feedback.png`) | `(12,425,351,242)` & dưới fold `y>667` | PP-03 / B2 | **NẶNG** | `R1TfngJudge.tsx:2180-2368`: panel sai ở tab `Lời khai` trên `375×667` chỉ hiện chẩn đoán + nhãn bẫy, còn quote bằng chứng, giải thích và nút `Câu tiếp theo (Enter)` bị đẩy quá mép `667 px`; đồng thời thiếu dòng `"Lần sau để ý:"` ngắn và hộp quote bằng chứng tĩnh chưa bấm để nhảy sang tab `Bài đọc` trên mobile | Thu gọn padding/header statement sau khi chấm ở `<640px`, biến hộp quote thành nút chuyển sang tab `Bài đọc`, và thêm dòng `"Lần sau để ý:"` ≤ 12 từ |
| 2 | `play/r2` (Đặt tít mobile) | `375×667` dark (`r2-375-inline-fb.png`) | Vùng cuộn trên đầu đoạn A (`y < 0`) | UX-01 / R5 | **NHẸ** | Khi chọn câu ở đoạn dài (vd Bài 3 Đoạn A) rồi bấm `Kho tít` → `Đặt tít`, `r2-mobile-inline-feedback` gắn ở đầu thẻ đoạn nằm trên mép trên viewport nên người học không thấy ngay kết quả đúng/sai nếu không tự cuộn lên | Gọi `scrollIntoView({ block: 'nearest' })` lên `r2-mobile-inline-feedback` (hoặc đầu đoạn active) sau khi chấm trên `<900px` |
| 3 | `play/v3` | `375×667`, `390×844` dark (`375x667-dark-play_v3.png`, `shuffle-010.jpg`) | `(86,162,186,44)` | D4 / UX-02 | **NHẸ** | `V3ParaphraseRadar.tsx:935` viết `« {currentItem.questionPhrase} »` bằng khoảng trắng thường nên khi cụm vừa hết chiều rộng (vd `older generations`, `unexpected findings`), dấu `»` rớt xuống dòng riêng | Thay bằng khoảng trắng không ngắt `«\u00A0{currentItem.questionPhrase}\u00A0»` |
| 4 | `play/v2` (Đập) | `375×667` dark (`v2-375-dap.png`) | `(32,438,311,48)` | D4 | **NHẸ** | Ô nhập giai đoạn Đập hiện placeholder `"Điền vào: ___ into ef"` bị cắt giữa chữ `effect` trên `375×667` do đệm phải `pr-16` chừa chỗ phím `↵` | Rút ngắn tiền tố placeholder khi `<640px` (vd `"Gõ: ___ into effect"`) hoặc giảm bớt độ dài phần ngữ cảnh sau |
| 5 | `play/v2` Sprint Recap & `play/r1` sai | `375×667` dark (`v2-375-recap.png`, `r1-375-feedback.png`) | `(28,430,319,95)` / `(30,618,64,26)` | D7 / PP-C2 | **NHẸ** | V2 Sprint khi 0 câu đúng vẫn hiện `(Combo tối đa x0)` ở `winStatement`; R1 câu sai vẫn hiển thị pill `+0 XP` màu đỏ | Chỉ hiện `(Combo tối đa xN)` khi `maxCombo >= 2` và ẩn pill `+0 XP` khi `xpEarned === 0` |
| 6 | `play/r2?mode=exam` | `390×844` dark (`r2-390-exam.png`) | `(14,56,48,66)` | R5 | **NHẸ** | Huy hiệu `"CHẾ ĐỘ THI"` trong `ExamFrame` trên `390px` bị xuống 3 dòng hẹp (`CHẾ / ĐỘ / THI`) | Thêm `whitespace-nowrap` hoặc thu gọn thành `"THI THỬ"` ở `<640px` |
| 7 | `play/v1` sảnh trống | `375×667` dark (`375x667-dark-play_v1.png`) | `(40,516,295,48)` | D7 | **NHẸ** | Nút phụ ở sảnh trống V1 ghi `"Làm placement"` vẫn lẫn từ tiếng Anh khi chưa có thẻ | Đổi thành `"Kiểm tra trình độ"` (giữ nhận diện chức năng) |

## 3. Rubric (KIEM-THU §3)

| Tiêu chí | Điểm | Lý do (ảnh) |
|---|---|---|
| R1 Sư phạm (15%) | **9,0** | Đáp án + lý do + bằng chứng + FSRS sạch ở V1–R2 (`0` thẻ mồ côi R1, Exam `0 XP`/`0` thẻ), V2/V3 có `"Lần sau để ý:"`; trừ `0,5` lỗi NẶNG ở `r1-375-feedback.png` thiếu `"Lần sau để ý:"` & quote chưa bấm nhảy tab |
| R2 Cảm giác game (15%) | **8,5** | Có minh hoạ lò rèn/cân/radar/báo chí, cược V3 (`shuffle-009.jpg`), dấu `CHUẨN` R1, tít bay + lật báo R2, Balatro Recap (`v2-375-recap.png`); còn nhẹ phần chuyển cuộn phản hồi mobile ở `r2-375-inline-fb.png` |
| R3 Juice (10%) | **9,0** | 22/22 E2E juice PASS (`≥ 3` kênh ≤ 600 ms, 0 hạt khi sai, lắc thẻ ±6 px không rung body, pitch combo, Exam tắt SFX, V1 30 s CPU ×4 đạt chuẩn); trừ nhẹ phần phản hồi R1/R2 trên 375 |
| R4 Mật độ & chất lượng hình (10%) | **8,5** | Bộ Fluent 3D + SVG chuyên biệt sắc nét trên `1280x800-dark-play_v2.png`, `1180x820-dark-play_r2.png`, giữ sạch vùng đọc `PassageView` (`passageAnims = 0`) và 0 mascot lúc làm câu (`J3/J10`) |
| R5 Thứ bậc & bố cục (10%) | **8,5** | 70/70 lượt `audit-ui` 0 lỗi, `375×667` vào đúng vùng làm việc ở `375x667-dark-play_v2.png`, `v3`, `r2` (`activeParaTop=184`), `1180/1280` masthead `overlap: false` (`r2-1180.png`); trừ nhẹ vụ rớt dấu `»` ở `375x667-dark-play_v3.png` và nút R1 ở `r1-375-feedback.png` |
| R6 Đọc & truy cập (10%) | **9,0** | `144/144` cặp tương phản AA đạt ở dark/light/exam, chữ đọc serif 17–18 px (`375x667-light-play_r2.png`), phím tắt đầy đủ; trừ nhẹ placeholder cắt ở `v2-375-dap.png` |
| R7 Độ khó thích ứng (10%) | **9,0** | Bỏ sạch `"Level 1 · Training"` sang `Band ≈ x.x` (`v3-375-feedback.png`), V2 có Tự viết Band ≥ 7.0, R1/R2 có chế độ Luyện & Thi tách bạch |
| R8 Thưởng & tiến bộ (5%) | **9,0** | Trần combo `×2` đồng nhất V1–V3, cược V3 `Chắc ×1,5 / Thử ×1`, Retry ≤ 5 câu & `0 XP`, Exam `0 XP` (`v3-375-exam.png`, `r2-390-exam.png`) |
| R9 Vòng lặp hằng ngày (10%) | **8,5** | Lưu tiến độ qua `progressSaver` + `attemptRepo`, Recap có Ôn sai & Về Hôm nay (`v2-375-recap.png`); 3 test mốc Hôm nay/Thống kê chờ `T4-C` mở |
| R10 Nhất quán & độ tin cậy (5%) | **9,0** | `tsc` 0 lỗi, `618/618` unit test, `22/22` E2E, `0` màu cứng trong scope, `size-budget` 0 vượt / 0 rò, `10/10` SHA-256 khớp, `0` console error |
| **Tổng có trọng số** | **8,78** | Đạt ngưỡng ≥ 8,5, không tiêu chí nào < 7,0 (thấp nhất 8,5) |

### Rubric con từng game (`KIEM-THU §3.3`)

| Game | Cơ chế (≥8) | Độ vui (≥8) | Sư phạm (≥9) | Độ khó (≥8) | Thưởng (≥8) | Juice (≥9) |
|---|---|---|---|---|---|---|
| **V1** | 9,0 | 9,0 | 9,0 | 9,0 | 9,0 | 9,0 |
| **V2** | 9,0 | 9,0 | 9,0 | 8,5 | 9,0 | 9,0 |
| **V3** | 9,0 | 8,5 | 9,0 | 8,5 | 9,0 | 9,0 |
| **R1** | 9,0 | 8,5 | 9,0 | 8,5 | 8,5 | 9,0 |
| **R2** | 9,0 | 8,5 | 9,0 | 8,5 | 8,5 | 9,0 |

## 4. Chức năng (đối chiếu `KE-HOACH-T4-A.md`)

- **V2:** 3 lò gợi ý + sheet Đổi lò (còn), Nung xem mẫu + quiz phím `1–3/Enter` (còn, `v2-375-nung-quiz.png`), Đập cloze + H + Nộp (còn, `v2-375-dap.png`), Tôi + Sprint 60s + Kết thúc sớm + Recap + Về Hôm nay (còn, `v2-375-recap.png`).
- **V3:** Listbox chọn/kéo cụm + cược Chắc/Thử phím `1/2` (tắt ở Exam, `v3-375-exam.png`) + Không có (`N`) + Khoá mục tiêu (`Enter`) + chú giải bẫy + Lượt tiếp (`v3-375-feedback.png`) (còn đủ).
- **R1:** 3 chế độ `Phán quyết / Bài luyện / Thi 20p` (còn), tab `Bài đọc` (`Chọn câu`, `Từ vựng`) & `Lời khai` (`r1-375-loikhai.png`), `Không tìm thấy thông tin trực tiếp`, con dấu `CHUẨN` (xác nhận `r1-chuan-stamp` hiển thị), `Chấm cả bài` lưu 0 thẻ mồ côi (`cards: 6, userItems: 6`), Exam `0 XP` / `0` thẻ mới (còn đủ).
- **R2:** `Từng đoạn / Chấm cả bài`, thu gọn đoạn mở đầu `Đọc đoạn A/F` để đoạn active vào màn đầu `375×667` (`activeParaTop = 184`), `Bôi câu`, `Kho tít` + `layoutId` tít bay + `Đặt tít` + inline feedback (`r2-375-inline-fb.png`), lật báo 6/6 đoạn (`e2e/juice.spec.ts` PASS), `?mode=exam` dùng `ExamFrame` `0` Lexi `0 XP` (`r2-390-exam.png`) (còn đủ).

## 5. So với tham chiếu

- **V2 Collocation Forge:** giống **Duolingo / Balatro** ở thanh 3 lò chọn, nút hành động vàng nổi bật, rung thẻ + tia lửa hổ phách + số `+XP` bay và Recap đếm nhịp; còn kém ở chi tiết nhỏ như placeholder Đập cắt chữ trên màn `375 px`.
- **V3 Paraphrase Radar:** giống **game trinh sát từ vựng** nhờ widget radar, cược rủi ro `Chắc ×1,5 / Thử ×1` và mở sáng paraphrase; còn kém ở lỗi rớt dấu `»` trên `375 px`.
- **R1 & R2 Reading:** giống **Ace Attorney / game biên tập báo** ở con dấu `CHUẨN`, tít bay lên bản thảo, lật báo từng đoạn 120 ms và giữ bài đọc serif sạch chuẩn `J3`; còn kém ở trải nghiệm cuộn phản hồi trên `375×667` (R1 đẩy nút `Câu tiếp theo` xuống dưới fold, R2 feedback gắn đầu đoạn không tự cuộn tới).

## 6. Luật script chưa đo, đã kiểm bằng cách nào

- **B2 / PP-03:** Bấm trả lời sai ở V2 Nung, V2 Sprint, V3, R1 trên `375×667` (`v2-375-nung-feedback.png`, `v3-375-feedback.png`, `r1-375-feedback.png`) + grep `"Lần sau để ý"` xác nhận V2/V3 đủ 4 thành phần, R1 đủ 3 thành phần chính và thiếu dòng `"Lần sau để ý:"` (ghi ở lỗi #1).
- **B5 / SR-42:** Đo trực tiếp `boundingBox` trên `375×667` & `390×844` qua `e2e/juice.spec.ts` và `verify.mjs` (`V2 checkBtnBottom=615`, `V3 nextBtnBottom=580`, `R2 activeParaTop=184`, `V1 nodeTop ≤ 80`).
- **J1 / J3 / J10:** `e2e/juice.spec.ts` spy `sfxEngine.play` + `getAnimations()` + `fxCanvas` + `popLayer`; `verify-r1.mjs` & `verify.mjs` xác nhận `passageAnims = 0` trong `section[aria-label="Bài đọc"]` và `0` mascot trong màn chơi & Exam.
- **D6 / K\*:** Kiểm `audit-ui` 70 lượt (`0` vi phạm nút chính), kiểm trực tiếp 10 mã SHA-256 trong `public/assets/CREDITS.md` (10/10 khớp file thật) và `validate:data` (153/153 asset).

## 7. Phán quyết: ĐẠT
