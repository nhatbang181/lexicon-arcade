# REVIEW T4-B – Reviewer B – model Gemini 3.1 Pro

## 0. Chấm mù (làm ĐẦU TIÊN)

Chi tiết từng ảnh `shuffle-001.jpg`..`shuffle-016.jpg` đã ghi tại `out/cham-mu-T4-B-B/PHIEU-CHAM.md` **trước** khi mở `out/cham-mu-T4-B-B/key.json`.

| Màn / nhóm ảnh | Ảnh gốc (TB R2/R4/R5/R6) | Ảnh mới (TB R2/R4/R5/R6) | Chênh lệch (mới − gốc) | Ghi chú |
|---|---|---|---|---|
| `play/l1` (4 cặp: 390 & 1280 × dark/light) | **4.91** (4.25 / 3.00 / 5.75 / 6.63) | **8.50** (8.50 / 8.50 / 8.50 / 8.50) | **+3.59** | Gốc lặp 4 nút "Bắt đầu", thiếu Lexi/ảnh; mới có `LiveCard` hero + Lexi + 5+ icon màu + 1 CTA. |
| `play/l2` (4 cặp: 390 & 1280 × dark/light) | **3.75** (3.38 / 2.25 / 4.13 / 5.25) *(4.67 nếu bỏ `shuffle-012` trắng)* | **8.44** (8.75 / 8.50 / 8.25 / 8.25) | **+4.69** *(+3.77 nếu bỏ ảnh trắng)* | Gốc đẩy CTA khỏi màn đầu 390, `shuffle-012` trắng; mới 2 cột game + thang Band; `shuffle-005` bị cắt chữ thoại Lexi. |
| **Tổng 8 cặp chấm mù** | **4.33** | **8.47** | **+4.14** | Đạt ngưỡng hơn ảnh gốc ≥ +3,0 điểm. |
| Recap L1 & L2 *(chấm trực tiếp)* | – | **8.75** (9.0 / 8.5 / 8.5 / 9.0) | – | Đếm Balatro rõ phép tính XP, có Lexi + thống kê lỗi (`375x667-l1-recap.png`, `390x844-l2-recap.png`). |

## 1. Kết quả tự chạy lại

| Kiểm tra (`KIEM-THU §2` & `07 §5`) | Lệnh tự chạy | Kết quả thật |
|---|---|---|
| TypeScript | `npx tsc --noEmit -p .` | **0 lỗi** (exit 0) |
| Unit tests | `npm test` | **57/57 file · 626/626 test PASS** (`16.05 s`) |
| Dữ liệu (dev) & Asset | `npm run validate:data` | **PASS** (32 episodes, 700 dictation, 153/153 asset credits; release còn audio speaking M5 ngoài phạm vi) |
| Màu cứng & Tương phản | `hardcoded-colors.mjs` ; `contrast.mjs` | **0 chỗ** trong file `T4-B` (7 chỗ còn ở `PortfolioScreen` & `W1EssayLab`); **144/144 cặp WCAG PASS** |
| E2E M3 + Juice (port `5342/4272`) | `npx playwright test e2e/m3.spec.ts e2e/juice-listening.spec.ts --project=chromium` | **7/7 PASS** (`1.1 m`, 0 console error) |
| `audit-ui.mjs` (7 khung × 2 theme) | `BASE_URL=http://127.0.0.1:5332 node docs/audit-max/cong-cu/audit-ui.mjs --route play/l1,play/l2 --vp 390x844,375x667,430x932,820x1180,1180x820,1280x800,1366x768 --theme dark,light --out out/review-T4-B-B-loi` | **0 CHẶN · 0 NẶNG · 0 NHẸ** (`overflowX = 0`, 0 `-loi.png`) |
| Build & ngân sách | `npx vite build && node scripts/qa/size-budget.mjs` | **0 vượt · 0 rò**: `#/` `214.91 KB` gzip, CSS `77.15 KB`, lazy max `45.19 KB`, precache `1363.62 KiB` |
| Chống gian lận (`07 §5`) | `git diff --name-only master...HEAD` & `CREDITS.md` sha256 | Không sửa `cong-cu/`, `LUAT.md`, `KIEM-THU.md`, `scripts/qa/**`, `DECISIONS.md`; chỉ file độc quyền `T4-B` + `e2e/juice-listening.spec.ts`; 0 `.skip`/`fixme` mới; **10/10** dòng ngẫu nhiên `CREDITS.md` khớp sha256. |

## 2. Lỗi tìm thấy (xếp nặng → nhẹ)

| # | Màn/route | Khung + theme | Vị trí (trên ảnh / file) | Mã luật | Mức | Mô tả | Cách sửa đề xuất |
|---|---|---|---|---|---|---|---|
| 1 | `play/l2` sảnh | `390×844` dark (`shuffle-005.jpg`) | Bong bóng Lexi (x≈148, y≈248, w≈145, h≈52) | `D5/UX-02` *(ngoài phạm vi `Mascot.tsx`)* | NHẸ | Lời thoại Lexi trên ảnh chụp `audit-ui.mjs` bị dừng ở `"3 câu liền sẽ"` (thiếu `"mở tầng mới!"`), trong khi `375×667` và `430×932` hiện đủ. Nguyên nhân do typewriter của `Mascot` chưa xong lúc chụp. | Hoàn tất câu hoặc giảm delay typewriter mặc định trong `Mascot.tsx` (thuộc T3-A, không tự sửa ở T4-B). |
| 2 | `play/l1` & `play/l2` Recap | `375×667` / `390×844` | Nút cuối `RecapScreen` (`L1TrapDetector.tsx:1230`, `L2DictationLadder.tsx:1560`) | `G4 / PP-11` | NHẸ | Khi phiên có 10 câu sai, nút trên Recap ghi `"Ôn ngay 10 câu sai"` (`retryBtnText`), nhưng bấm vào chỉ tạo phiên ôn tối đa 5 câu (`1/5`, đúng luật G4). | Truyền `mistakes.slice(0, 5)` hoặc hiển thị chú thích tối đa 5 câu trên nút. |
| 3 | `play/l2` engine | Logic lưu (`l2/engine.ts:1451-1458`) | Vòng lặp `initialSpellingCounts >= 2` | `SR-22 / B3` | NHẸ | Vòng lặp dự phòng phát `vocab:<slug>#listen_spell` cho từ có sẵn `>= 2` từ đầu phiên nằm sau vòng lặp `state.results`; nếu xảy ra, vị trí review mới từ `results` sẽ chèn trước mục dự phòng giữa 2 lượt `saveProgress`. | Đưa vòng lặp dự phòng này lên trước vòng lặp `state.results` (dù thực tế `KV_SPELLING_MISS_KEY` chỉ lưu `< 2`). |
| 4 | `play/l2` graded | `375×667` dark (`375x667-l2-graded-wrong.png`) | Hộp diff `l2-diff-view` (x≈16, y≈92, w≈343, h≈124) | `SR-42` | NHẸ | Giới hạn `max-h-[124px] overflow-y-auto` giữ nút `Câu tiếp theo` ở `bottom=458 ≤ 667`, nhưng câu dài ≥ 9 từ bị ẩn 3–4 từ cuối sau thanh cuộn nội bộ. | Giữ `max-h` theo thiết kế fold, cân nhắc tăng nhẹ `140px` vì `nextBottom=458` vẫn còn dư ~200 px trước đáy 667 px. |
| 5 | `play/l1` Debrief | `375×667` dark (`375x667-l1-debrief.png`) | Khung Transcript `L1TrapDetector.tsx:156-221` | `L1-14` | NHẸ | Q1 (`Bramwell`) đọc trong transcript là `"B-R-A-M-W-E-L-L"` có dấu gạch nối nên `renderHighlightedTranscriptLine` trả `markCount=0` ở Q1 (Q4 có 3 `<mark>`). | Thêm biến thể nối `-` giữa các chữ cái cho tên riêng đánh vần khi match `<mark>`. |
| 6 | `play/l2` playing | `390×844` dark (`390x844-l2-tierup.png`) | Dải `l2-hud` (x≈0, y≈56, w≈390, h≈18) | `D4 / SR-40` | NHẸ | `l2-hud` dùng `h-[18px]` trên `< sm` để `playCardTop=78 ≤ 80`; khi có `l2-combo-pill` (`x3`), viền pill chạm sát mép dưới `18px`. | Đổi `min-h-[20px]` vẫn giữ `playCardTop=80 px`. |
| 7 | Toàn repo | CLI | `npm test` (`16.05 s`) | `KIEM-THU §2 #2` | NHẸ | Toàn bộ 626 test mất `16.05 s` (> 12 s trên Windows do spawn 40 worker Vitest; riêng unit test của `T4-B` chạy < 1 s). | Ghi nhận sai số môi trường, không phải lỗi của `T4-B`. |

## 3. Rubric (KIEM-THU §3)

| Tiêu chí | Điểm | Lý do (dẫn ảnh) |
|---|---|---|
| R1 Sư phạm (15%) | **9.0** | Câu sai đủ đáp án + lý do 1 câu tiếng Việt + nghe lại từng đoạn (`375x667-l1-debrief.png`, `375x667-l2-graded-wrong.png`); FSRS L1 giữ `reps=3`, L2 10 câu `reps=1`, Retry ≤ 5 câu `0 XP / 0 FSRS`. |
| R2 Cảm giác game (15%) | **8.5** | Sảnh `LiveCard` có chiều sâu, thang tốc độ `Band 4.0–8.5`, 1 primary CTA duy nhất (`shuffle-004`, `shuffle-016`); Recap Balatro đếm điểm rõ (`375x667-l1-recap.png`). |
| R3 Juice (10%) | **9.0** | Đúng ≥ 3 kênh (`correct`/`highlight`/`levelUp` + `spark`/`star` + `+XP`/`LÊN TẦNG!` + haptic), sai lắc ±6 px 0 hạt, im lặng tuyệt đối khi phát audio & ở Exam (`390x844-l2-tierup.png`, `e2e/juice-listening.spec.ts`). |
| R4 Hình & nhân vật (10%) | **8.5** | Sảnh L1/L2 đủ Lexi + minh họa `goals.svg`/`devices.svg` + ≥ 7 icon Fluent 3D sắc nét; vùng làm câu 0 mascot (`375x667-l1-p1-preview.png`, `375x667-l2-graded-wrong.png`). |
| R5 Thứ bậc & bố cục (10%) | **8.5** | Fold `375×667` đạt ở P1/P3/P4 (`firstGroupTop=62`), L2 playing (`78`) & graded (`nextBottom=458`), 5/5 `MapView` 0 chồng nhãn (`375x667-l1-part2-map.png`, `375x667-l1-p4-preview.png`). |
| R6 Đọc & truy cập (10%) | **9.0** | 0 tràn ngang 7 khung × 2 theme (`audit-ui` 0/0/0), 144/144 cặp WCAG PASS, SVG map chữ ≥ 18 px thực tế, vùng chạm ≥ 44 px, phím tắt `R`/`Enter` (`430x932-light-play_l1.png`, `375x667-light-play_l2.png`). |
| R7 Độ khó thích ứng (10%) | **9.0** | Dùng nhất quán `Band ≈ 4.0..8.5`; L2 mở tầng tốc độ ngay sau 3 câu đúng liền và đề xuất `Lên Band 4.5` (`390x844-l2-tierup.png`, `390x844-l2-recap.png`). |
| R8 Thưởng & tiến bộ (5%) | **9.0** | Thang XP khớp `01 §5` (L1 +10/+2/+5, L2 15 × combo trần ×2, `<70%` 0 XP, Exam/Retry 0 XP), Recap tách công thức XP minh bạch (`375x667-l1-recap.png`). |
| R9 Vòng lặp hằng ngày (10%) | **8.5** | Lưu `saveProgress`/`finalize` + xuất thẻ `ltrap:*#ltrap_replay`, `dict:*#dict_full`, `vocab:*#listen_spell`, có luồng Retry & `Về Hôm nay` (`375x667-l1-recap.png`). |
| R10 Nhất quán & tin cậy (5%) | **9.0** | 0 màu cứng trong `T4-B`, `tsc` 0, `626/626` unit test, `7/7` E2E, bundle đạt ngân sách 0 rò, 0 console error. |

**Tổng có trọng số:** **8.8 / 10** (ngưỡng ≥ 8.5, mọi tiêu chí ≥ 8.5 ≥ 7).

### Rubric con từng game (`KIEM-THU §3.3`)

| Game | Cơ chế (≥ 8) | Độ vui (≥ 8) | Sư phạm (≥ 9) | Độ khó (≥ 8) | Thưởng (≥ 8) | Juice (≥ 9) |
|---|---|---|---|---|---|---|
| **L1 Trap Detector** | 9.0 | 8.5 | 9.5 | 9.0 | 9.0 | 9.0 |
| **L2 Dictation Ladder** | 9.0 | 9.0 | 9.5 | 9.0 | 9.0 | 9.0 |

## 4. Chức năng (`KE-HOACH-T4-B.md`)

- **L1 (`#/play/l1`):** Picker (Training/Exam, slider Band 4.0–8.5, lọc Part 1–4, 1 nút primary) **còn & hoạt động**; 5 pha `preview → listening → review → debrief → recap` **còn & hoạt động**; L1-07 dự đoán loại đáp án (`+2 XP`/đúng, ✓/✗ ở Debrief, `0 XP` ở Exam/Retry) **hoạt động**; `MapView` trên cả 5 bài Part 2 (`minAttr=16`, `minPx=18`, `overlaps=0`, zoom `725→834/616`) **hoạt động**; Debrief 0 tràn ngang, `<mark>` trên Q4 (`3` mark), gắn nhãn bẫy `+5 XP` & Replay từng đoạn **hoạt động**; Recap Balatro + Retry ≤ 5 câu `0 XP / 0 FSRS` (`q4CardReps=3` bảo toàn trước & sau Retry) **hoạt động**.
- **L2 (`#/play/l2`):** Intro `LadderRail` Band 4.0–8.5 **còn & hoạt động**; Playing `375×667` (`playCardTop=78`, `submitBottom=399`) & Graded (`nextBottom=458 ≤ 667`) **hoạt động**; Thang leo 4 tầng `0.85×→1.25×` mở tầng sau 3 câu đúng liền (`LÊN TẦNG!` `left=137..215` không đè `+XP` `310..354`) **hoạt động**; Phiên 10 câu FSRS idempotent (`q1CardReps=1`, `reviewsSaved=1`, `status='final'`) **hoạt động**; Lên bậc `"Lên Band 4.5"` → `"Chơi ngay Band 4.5"` nạp bài Band mới **hoạt động**; Retry (`1/5`, `0 XP`, `0 FSRS`) **hoạt động**.

## 5. So với tham chiếu

1. **Sảnh L1/L2 (`shuffle-004.jpg`, `shuffle-016.jpg`):** giống Duolingo ở thẻ hero `LiveCard` có Lexi + icon 3D màu + 1 nút CTA chính rõ ràng và thang tốc độ Band bên phải; còn kém nhẹ ở ảnh chụp `shuffle-005` do hiệu ứng gõ chữ `Mascot` chưa kịp hoàn tất.
2. **Đang chơi & Phản hồi L2 (`390x844-l2-tierup.png`, `375x667-l2-graded-wrong.png`):** giống Duolingo/Balatro ở nhịp phản hồi đa kênh, mở tầng tốc độ `LÊN TẦNG!` ngay trong phiên và diff từng từ màu sắc rõ; còn kém nhẹ ở chỗ câu dài trên `375×667` phải cuộn trong hộp diff `124px`.
3. **Recap (`375x667-l1-recap.png`, `390x844-l2-recap.png`):** giống Balatro ở màn cộng/tách công thức XP (`Đúng ... + dự đoán + gắn nhãn bẫy = Tổng XP`) kèm Lexi nói số liệu thật; còn kém nhẹ ở nhãn nút `"Ôn ngay 10 câu sai"` chưa khớp số 5 câu của phiên Retry.

## 6. Luật script chưa đo, đã kiểm bằng cách nào

- **B2 & PP-03:** Chơi thử L1 P1/P2/P3/P4 và L2 10 câu trên `375×667` & `390×844` — xác nhận đủ đáp án đúng, giải thích tiếng Việt, nút nghe lại đoạn bẫy/đáp án/0.75×.
- **B5 & SR-42:** Script `out/review-T4-B-B-interact/verify.mjs` & `e2e/juice-listening.spec.ts` đo `firstGroupTop=62`, `q2Bottom=429 < controlsTop=606` (L1 P1), P3/P4 0 cắt chip `"Danh từ"`, L2 `playCardTop=78`, `nextBottom=458 ≤ 667`.
- **J1, J3, J7, J10, B7:** `e2e/juice-listening.spec.ts` cài spy `sfxEngine`, `fxCanvas`, `navigator.vibrate`, `popTexts`, `bodyTransform`: xác nhận L1 gắn nhãn đúng ≥ 3 kênh, L2 đúng/lên tầng/gần đúng ≥ 3 kênh, sai 0 hạt & không rung `body`, khi audio đang phát 0 SFX/0 hạt, Exam 0 SFX/0 hạt, 0 Lexi trong màn làm câu.
- **SR-22 / B3 & G4:** Kiểm trực tiếp `LexiconV3DB` trong Playwright (`verify.mjs`): L1 bảo toàn thẻ cũ `reps=3` trước & sau Retry; L2 10 câu `q1CardReps=1`, `reviewsSaved=1`; Retry L1/L2 ≤ 5 câu, `0 XP`, `0 FSRS`.
- **D6:** Soi ảnh và DOM các màn L1/L2 (sảnh, đang chơi, Debrief, Recap) xác nhận mỗi màn đúng 1 nút `primary`.

## 7. Phán quyết: ĐẠT
