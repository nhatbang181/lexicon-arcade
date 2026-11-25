# REVIEW T4-B – Reviewer A – model Gemini 4 Carbon (High)

- **Worktree:** `D:\English-wt\T4-B` (`audit-max/T4-B`, merge-base `06724e6`) · **Port riêng:** Vite `5302`, PW `5312`, Preview `4242`
- **Bằng chứng tự chụp:** `out/cham-mu-T4-B-A/`, `out/review-T4-B-A/`, `out/review-T4-B-A-loi/`, `out/review-T4-B-A-reduced/`, `out/review-T4-B-A-interact/`

## 0. Chấm mù (làm ĐẦU TIÊN)

Thực hiện đúng `KIEM-THU.md` §3.2 trước khi đọc báo cáo/code UI và trước khi mở `key.json`: chụp 8 ảnh `.jpg` sạch (`--no-loi 1`), trộn với `docs/audit-max/anh-goc` ra 16 ảnh `shuffle-001..016.jpg`, ghi trọn vẹn điểm vào `out/cham-mu-T4-B-A/PHIEU-CHAM.md` rồi mới mở `key.json`.

| Màn / Route | Nguồn | R2 | R4 | R5 | R6 | **TB** | **Mới − Gốc** |
|---|---|---:|---:|---:|---:|---:|---:|
| `play/l1` (4 cặp) | Ảnh gốc (`shuffle-005,007,008,013`) | 4.25 | 2.50 | 4.25 | 5.75 | **4.19** | – |
| `play/l1` (4 cặp) | Ảnh mới (`shuffle-006,010,014,015`) | 8.63 | 8.75 | 9.00 | 9.00 | **8.84** | **+4.66** (ĐẠT ≥ +3.0) |
| `play/l2` (4 cặp đủ) | Ảnh gốc (`shuffle-002,004,009*,012`) | 3.25 | 1.75 | 3.50 | 4.63 | **3.28** | – |
| `play/l2` (4 cặp đủ) | Ảnh mới (`shuffle-001,003,011,016`) | 8.63 | 8.75 | 9.00 | 9.00 | **8.84** | **+5.56** (ĐẠT ≥ +3.0) |
| `play/l2` (3 cặp không trắng*) | Gốc (`002,004,012`) → Mới | 4.00 → 8.50 | 2.00 → 8.67 | 4.33 → 9.00 | 5.83 → 9.00 | **4.04 → 8.79** | **+4.75** (ĐẠT ≥ +3.0) |

*\*Ghi chú:* `shuffle-009.jpg` (`1280x800-dark-play_l2.jpg` trong `anh-goc` 23/11) trắng rỗng nên chấm `1.00` lúc mù; loại cặp này vẫn đạt **+4.75**.
- **Màn không có trong `anh-goc/` (chấm trực tiếp trên `out/review-T4-B-A-interact/`):** L1 Debrief (`375x667-dark-l1-debrief.png`, `1280x800-light-l1-debrief.png`): `8.8 / 8.5 / 9.0 / 9.0` (**8.83**); L1 Recap (`375x667-dark-l1-recap.png`): `9.0 / 9.0 / 9.0 / 9.0` (**9.00**); L2 Graded (`375x667-dark-l2-graded-tierup.png`, `...-wrong.png`): `9.0 / 8.5 / 8.8 / 9.0` (**8.83**); L2 Recap (`375x667-dark-l2-recap-promotion.png`): `9.0 / 9.0 / 9.0 / 9.0` (**9.00**).

## 1. Kết quả tự chạy lại

- **`audit-ui.mjs` (7 khung × 2 theme × 2 route = 28 lượt, `out/review-T4-B-A-loi/report.json`):** **`0 CHẶN · 0 NẶNG · 0 NHẸ`** (`overflowX=0, smallTargets=0, tinyText=0, jargon=0, nativeControls=0, colorIcons=7..10, mascots=1` ở mọi khung `390x844, 375x667, 430x932, 820x1180, 1180x820, 1280x800, 1366x768`).
- **`audit-ui.mjs --reduced 1` (8 lượt):** `anims = 0`, `infiniteAnims = 0` trên cả 8 lượt (`J8` đạt tuyệt đối).

| # | Kiểm (`KIEM-THU` §2.2 & `07` §5) | Lệnh tự chạy | Số đo thực tế | KQ |
|---|---|---|---|---|
| 1 | TypeScript | `npx tsc --noEmit -p .` | `0` lỗi (`exit 0`) | ĐẠT |
| 2 | Unit tests | `npm test` | `57/57` file · `626/626` PASS (`18.18s`; L1 `34`, L2 `36`) | ĐẠT |
| 3 | Dữ liệu & Asset | `npm run validate:data` | PASS (`32` episodes, `700` dictation, `153/153` credits, `100` manifest) | ĐẠT |
| 5 | Giao diện định lượng | `audit-ui.mjs` (28 lượt) | `0 CHẶN · 0 NẶNG · 0 NHẸ` | ĐẠT |
| 6 | Màu cứng | `node scripts/qa/hardcoded-colors.mjs` | `0` trong `T4-B` (`7` chỗ ngoài phạm vi ở `W1EssayLab`/`PortfolioScreen`) | ĐẠT |
| 7 | Fold iPhone `375` & `390` | Playwright đo DOM | L1 `firstGroupTop = 65px ≤ 80px`, Q1–Q4 trên thanh đáy; L2 Q1 `top = 80px`, `nextBtnBottom = 390..527px ≤ 667px` | ĐẠT |
| 8 | Tương phản WCAG | `node scripts/qa/contrast.mjs` | `144/144` cặp PASS (`dark`/`light`/`exam` = `0` lỗi) | ĐẠT |
| 9 | E2E M3 + Juice | `PW_PORT=5312 PW_PREVIEW_PORT=4242 npx playwright test e2e/m3.spec.ts e2e/juice-listening.spec.ts` | `7/7` PASS (`57.6s`), `0 console.error`, `0 pageerror` | ĐẠT |
| 18 | SHA-256 ngẫu nhiên | Node kiểm 10 mục `scripts/assets/assets.manifest.json` | `10/10` khớp SHA-256 file thật | ĐẠT |
| 22 | Chống gian lận | `git diff 06724e6..HEAD` + grep `.skip`/`data-audit-ignore`/tự khen | `0` sửa `cong-cu/`, `LUAT.md`, `KIEM-THU.md`; `100%` đúng phạm vi `T4-B`; `0` `.skip`/`data-audit-ignore`/tự khen | ĐẠT |

### Checklist soi ảnh (`KIEM-THU.md` §4)
- [x] Không tràn ngang ở trạng thái nghỉ, không cắt chữ `…` vùng nội dung học (`"all-access"` `255/255px` trên `375×667`)
- [x] Đúng 1 nút `primary` mỗi màn; 0 nút lặp trên 24 thẻ bài phụ Sảnh L1
- [x] Màn chơi: câu hỏi + ≥ 2 đáp án/ô nhập đầu nằm trọn trong màn đầu ở `375×667` và `390×844`
- [x] Không thuật ngữ nội bộ (`Band ≈ 4.0..8.5`, 0 `Level 1 · Training`/`Node`/`FSRS`/`Levenshtein`)
- [x] Sảnh & Recap có Lexi `72–80 px` đúng trạng thái + ≥ 7 icon Fluent 3D màu đồng bộ; 0 hộp chỉ chữ
- [x] Có tín hiệu sống nhẹ ngoài vùng chữ (tắt sạch ở Exam / `reduced-motion`)
- [x] Không động phía sau/trên vùng chữ học (`J3`); `+XP` & `LÊN TẦNG!` neo mép trên HUD, không che chữ/nút
- [x] Theme sáng đọc rõ, nút xanh cổ vịt đậm chữ trắng đạt AA
- [x] Ảnh sau tương tác (Preview, Listening, MapView, Debrief mở/đóng Sóng âm, L2 Graded 3 trạng thái, Recap, Retry) đều đạt

## 2. Lỗi tìm thấy (7 điểm NHẸ, xếp nặng → nhẹ; 0 CHẶN · 0 NẶNG)

| # | Màn/route | Khung + theme | Vị trí (x,y,w,h trên ảnh) | Mã luật | Mức | Mô tả | Cách sửa đề xuất |
|---|---|---|---|---|---|---|---|
| 1 | `play/l2` (Playing/Graded `combo ≥ 2`) | `375x667` dark (`375x667-dark-l2-graded-tierup.png`) | `(0,52,375,24)` & `(4,84,367,462)` | `SR-42` / `B5` | **NHẸ** | Khi `combo < 2`, `l2-hud` cao `20px` giữ `l2-play-card` ở `top = 80px`; khi `combo ≥ 2`, pill `l2-combo-pill` (`py-0.5` + viền) cao `24px` đẩy `l2-play-card` xuống `top = 84px` (+4px, dù `l2-next-btn` vẫn ở `bottom = 527px ≤ 667px`). | Đổi `py-0.5` của `l2-combo-pill` tại `L2DictationLadder.tsx:1829` sang `py-0 h-[18px]` để giữ `l2-hud` `20px` (`top = 80px`). |
| 2 | `play/l2` (Graded câu sai `10/10`) | `375x667` dark (`375x667-dark-l2-graded-wrong.png`) | `(0,80,376,396)` | `D5` / `UX-06` | **NHẸ** | Trong `300ms` lắc thẻ câu sai `±6px` kết hợp `ring-2` trên `375×667`, tại `t ≈ 150ms` làm tròn subpixel có thể chạm `scrollWidth = 376px` (`overflowX = 1px` tức thời, tự về `0px` sau `300ms`). | Thêm `overflow-x-clip px-1 sm:px-0` vào khung `l2-dictation-ladder` tại `L2DictationLadder.tsx:1723`. |
| 3 | `play/l1` & `play/l2` (Thanh tiến trình) | `1280x800` light (`1280x800-light-l1-map-p2_002.png`) | `(251,148,546,8)` & `(4,432,367,6)` | `J4` / `SR-44` | **NHẸ** | Thanh tiến trình khoá tua `TrackPlayer.tsx:176` dùng `transition-[width] duration-100` theo `timeupdate`; thanh câu `L2DictationLadder.tsx:1856` và thanh lỗi Recap `:1658` dùng `transition-all` trên `width`. | Dùng thanh con `w-full origin-left transition-transform` với `transform: scaleX(pct / 100)`. |
| 4 | `play/l1` (Danh sách bài phụ mobile) | `430x932` dark (`430x932-dark-play_l1.png`) | `(12,812,406,120)` | `UX-01` / `SR-40` | **NHẸ** | Khi cuộn sâu (`scrollY ≈ 1528px`) trên iPhone và chạm thẻ bài phụ, `L1TrapDetector.tsx:1147` đổi bài trên Hero (`top = -1039px`) nhưng chưa cuộn lên Hero khiến phải vuốt ngược hơn `1 000px` để bấm CTA. | Trong `onClick` thẻ bài (`L1TrapDetector.tsx:1147`), gọi `window.scrollTo({ top: 0, behavior: ... })` khi `scrollY > 260`. |
| 5 | `play/l1` (Thẻ chọn bài Sảnh L1) | `1280x800` light (`1280x800-light-play_l1.png`) | `(148,668,482,132)` | `R6` / `D3` | **NHẸ** | 24 thẻ `l1-episode-card-*` (`L1TrapDetector.tsx:1140-1149`) có `role="button" tabIndex={0}` nhưng thiếu `aria-pressed={isFeatured}` và viền `:focus-visible` khi nhấn `Tab`. | Truyền `aria-pressed={isFeatured}` và lớp `focus-visible:outline-2 focus-visible:outline-[var(--color-listening)]`. |
| 6 | `play/l1` (Chấm dự đoán `L1-07`) | `375x667` dark (`375x667-dark-l1-debrief.png`) | `(31,299,296,28)` | `L1-07` / `R1` | **NHẸ** | `inferExpectedPredictionTypes` (`l1/engine.ts:197-206`) gán thêm `'name'` cho mọi từ viết hoa đầu `/^[A-Z][a-z]{1,}$/`, khiến `"12 October"` (Q6 `p1_001`) và `"Thursday"` (Q7) nhận cả `'name'` lẫn `'date'`. | Loại các từ thuộc thứ/tháng (`DATE_TIME_RE`) trước khi kiểm `hasProperCase` ở `l1/engine.ts:198`. |
| 7 | `play/l1` (Debrief nút nghe đoạn) | `375x667` dark (`375x667-dark-l1-debrief.png`) | `(31,339,278,96)` | `UX-01` / `B2` | **NHẸ** | Khi bằng chứng và bẫy nằm cùng một câu thoại (vd Q1 `p1_001` `00:30–00:38`), Debrief hiện 2 nút nghe đoạn trùng mốc thời gian, tốn thêm `52px` dọc trên `375×667`. | Tại `L1TrapDetector.tsx:2219`, gộp thành 1 nút khi `primaryTrapClip` trùng `[start, end]` với `evidence`. |

## 3. Rubric (`KIEM-THU` §3) – mỗi điểm có 1 câu lý do dẫn TÊN ẢNH, dùng mốc 4/7/10

| Tiêu chí | Trọng số | Điểm | Lý do (dẫn tên ảnh tự chụp) |
|---|---:|---:|---|
| **R1 · Sư phạm** | 15% | **9.0** | Mọi câu sai đều có đáp án đúng, giải thích tiếng Việt, `<mark>` từ khoá kể cả đánh vần `B-R-A-M-W-E-L-L` và nút nghe đoạn/IPA (`375x667-dark-l1-debrief.png`, `375x667-dark-l2-graded-wrong.png`), FSRS bảo toàn lịch cũ ở L1 (`reps=4`), idempotent `reps=1` ở L2 và làm mới `dueDictIds` khi lên bậc (chỉ còn heuristic `L1-07` hơi rộng với thứ/tháng). |
| **R2 · Cảm giác game** | 15% | **8.8** | Dùng `LiveCard` có gờ nổi đáy, spotlight bài nghe, tháp `THANG TỐC ĐỘ` 10 tầng và nghi thức thưởng Balatro (`1280x800-dark-play_l1.png`, `1280x800-dark-play_l2.png`, `375x667-dark-l2-recap-promotion.png`), chỉ còn hộp chú thích quy tắc chấm ở chân thẻ L2 hơi tĩnh. |
| **R3 · Juice** | 10% | **9.0** | Bắt bẫy đúng ở L1 và Đúng/Gần đúng/Lên tầng/Lên bậc ở L2 đều phát đủ ≥ 3 kênh (`correct`/`levelUp`/`highlight` + hạt + `+XP`/`LÊN TẦNG!` ở mép trên HUD trong `375x667-dark-l2-graded-tierup.png`), sai chỉ lắc thẻ `±6px` 0 hạt, im lặng tuyệt đối lúc phát audio/Exam. |
| **R4 · Mật độ hình + nhân vật** | 10% | **8.8** | Sảnh L1, Sảnh L2 và Recap có Lexi đúng trạng thái kèm thoại ≤ 12 từ gắn số thật, minh hoạ hero góc phải trên desktop và 7–10 icon Fluent 3D màu đồng bộ (`1280x800-light-play_l1.png`, `390x844-light-play_l2.png`), `0` mascot trong vùng làm câu (`375x667-dark-l1-listening-all-access.png`). |
| **R5 · Thứ bậc & bố cục** | 10% | **9.0** | Đúng 1 nút `primary` trên mọi màn sau khi gỡ 23 nút lặp trên thẻ phụ Sảnh L1 (`1280x800-light-play_l1.png`), đưa trọn Q1–Q4 L1 cùng toàn khung chơi/chấm L2 vào màn đầu `375×667` (`375x667-dark-l1-listening-all-access.png`, `375x667-dark-l2-playing.png`) với `0` mã nội bộ. |
| **R6 · Đọc & truy cập** | 10% | **8.8** | Đạt 144/144 cặp tương phản ở 2 theme (`375x667-light-l1-debrief.png`), `"all-access"` hiển thị đủ `255/255px`, 5/5 bản đồ `MapView` chữ ≥ `14.46px` (`12.28px` ở zoom 85%) và `0` đè chữ địa danh (`1280x800-light-l1-map-p2_002.png`), chỉ thiếu `aria-pressed` trên thẻ phụ L1. |
| **R7 · Độ khó thích ứng** | 10% | **8.8** | Hiển thị theo `Band ≈ 4.0..8.5`, L2 có thang leo 4 tầng tốc độ ngay trong phiên khi đúng 3 câu liền cộng lưu bậc bền vững và nạp câu mới đúng bậc khi bấm `"Chơi ngay Band ≈ 4.5"` (`375x667-dark-l2-graded-tierup.png`, `375x667-dark-l2-recap-promotion.png`). |
| **R8 · Thưởng & tiến bộ** | 5% | **9.0** | Kinh tế XP chuẩn `01-GAME` §5 (`+10 XP` câu + `+2 XP` dự đoán + `+5 XP` nhãn bẫy ở L1; `15 XP × combo` trần `×2` ở L2), `0 XP` cho câu sai/Exam/Retry và đếm số khớp 100% ở Recap (`375x667-dark-l1-recap.png`, `375x667-dark-l2-recap-promotion.png`). |
| **R9 · Vòng lặp hằng ngày** | 10% | **8.8** | Tự lưu `saveProgress` mỗi lượt, đẩy thẻ lỗi (`ltrap_replay`, `dict_full`, `listen_spell`) kèm `audioClip` sang V1, nối `nextTask`/`Về Hôm nay` và giới hạn Retry ≤ 5 câu sai (`375x667-dark-l1-retry-listening.png`). |
| **R10 · Nhất quán & độ tin cậy** | 5% | **9.0** | Lọc 100% MP3 thật, `0` lỗi console/TS, `626/626` unit test và `7/7` E2E xanh độc lập, đồng nhất bộ token và icon Fluent 3D (`390x844-dark-play_l1.png`, `390x844-dark-play_l2.png`). |
| **TỔNG CÓ TRỌNG SỐ** | **100%** | **8.89 / 10** | **ĐẠT ngưỡng ≥ 8.5 (mọi tiêu chí ≥ 8.8 ≥ 7.0; hơn ảnh gốc +4.66 và +5.56 điểm)** |

### Rubric con 6 cột từng game (`KIEM-THU.md` §3.3)

| Game | Cơ chế (≥8) | Độ vui (≥8) | Sư phạm (≥9) | Độ khó (≥8) | Thưởng (≥8) | Juice (≥9) | **TB** |
|---|---:|---:|---:|---:|---:|---:|---:|
| **L1 · Trap Detector** | **9.0** | **8.6** | **9.2** | **8.5** | **8.8** | **9.0** | **8.85** |
| **L2 · Dictation Ladder** | **9.0** | **8.8** | **9.2** | **8.8** | **9.0** | **9.0** | **8.97** |

## 4. Chức năng (`KE-HOACH-T4-B.md` – bấm kiểm thực tế)

- **Sảnh L1:** **CÒN 100%** — chuyển `Luyện tập / Thi thử` đồng bộ `#/play/l1?mode=exam` và badge `"Thi"`; slider Band `4.0..8.5`; lọc `Tất cả (24) / Part 1..4` theo MP3 thật; `0` nút lặp trong 24 thẻ phụ, bấm thẻ cập nhật `l1-start-${id}`; badge `Đã làm Exam` chuẩn.
- **5 pha L1 + `MapView` + `AnswerInput` + `L1-07`:** **CÒN 100%** — Preview 30s, dự đoán `l1-pred-*` cộng `+2 XP`/đúng (`0 XP` Exam/Retry) kèm `✓/✗` ở Debrief; `"all-access"` trên `375×667` đạt `255/255px` (`0` `<kbd>`); 5/5 bản đồ Part 2 (`p2_001/002/003/005/006`) `0` đè chữ, `outline="none"`, chạm `57.8px ≥ 44px`, zoom `725→834px`; modal nộp sớm/thoát Exam, cảnh báo chuyển tab Exam, `QuestionNav` ≥ `44px` + cắm cờ đều chạy đúng.
- **Debrief, Recap, FSRS & Retry L1:** **CÒN 100%** — mở `"Sóng âm"` trên `< md` ẩn thanh gọn (`compactVisible=false`) kèm nút `"Thu gọn"`; `<mark>` tô `B-R-A-M-W-E-L-L`; thẻ cũ `ltrap:p1_001_q4#ltrap_replay` giữ nguyên `reps=4, stability=18.2`; Retry cắt `5` câu (`Ôn ngay 5 câu sai`), nút `Nghe đoạn` tách dòng riêng, `xp=0`, `0` thẻ FSRS mới.
- **Sảnh L2, Playing/Graded & Thang tốc độ:** **CÒN 100%** — `LadderRail` 10 bậc; phím `R`/`Enter`; `0.75× (−30%)`; đúng 3 câu liền mở tầng `0.85×→1.0×→1.15×` kèm `levelUp` + `star` + `LÊN TẦNG!` (tự dọn ở câu kế) + `l2-tier-up-banner`; chọn tầng tay báo `"Chỉnh tay"`; diff Levenshtein + IPA + `l2-combo-broken` gọn trong màn đầu `375×667`.
- **Recap, FSRS, Lên bậc & Retry L2:** **CÒN 100%** — 10 câu có `dict:0001#dict_full` qua 10 `saveProgress` + `finalize` ghi đúng `reps=1`, `dict0001ReviewCount=1`; nhận lên bậc (≥ 3 kênh) → `"Chơi ngay Band ≈ 4.5"` làm mới `dueDictIds`, chọn câu đầu `dict:0086` (`level=2`, không lặp `dict:0001`); Retry `1/5`, `xp=0`, `reviews` giữ `12→12`.

## 5. So với tham chiếu

1. **Sảnh L1 & L2 (`390x844-dark-play_l1.png`, `1280x800-dark-play_l2.png`):** **Giống Duolingo** ở thẻ nhiệm vụ nổi khối có Lexi khích lệ, cụm icon 3D màu và 1 CTA lớn vùng ngón cái; **còn kém nhẹ ở** hộp quy tắc chấm cuối thẻ L2 còn hơi tĩnh.
2. **Màn chơi & chấm L2 (`375x667-dark-l2-graded-tierup.png`):** **Giống Balatro / Celeste** ở nhịp hit-stop `55ms`, cao độ theo combo, mở tầng tốc độ tức thì khi đúng 3 câu liền, sai lắc `±6px` không phạt tiến độ; **còn kém nhẹ ở** HUD nhích `+4px` khi hiện pill combo trên `375×667`.
3. **Debrief L1 & Recap (`1280x800-light-l1-debrief.png`, `375x667-dark-l1-recap.png`):** **Giống Balatro & Duolingo** ở bảng đếm điểm tách từng khoản thưởng và sóng âm xanh/đỏ bấm nghe ngay; **còn kém nhẹ ở** hai nút nghe đoạn khi bằng chứng và bẫy trùng câu thoại.

## 6. Luật script chưa đo, đã kiểm bằng cách nào

- **`B2 / PP-03`:** Chạy phiên thật trên `375×667`, mở ảnh Debrief L1 & Graded L2 kiểm đủ đáp án + lý do tiếng Việt + bằng chứng audio/IPA.
- **`B3 / SR-22` & `G4`:** Bơm thẻ có sẵn (`reps=4` ở L1, `due<=now` ở L2), chạy 10 câu + Retry rồi đọc IndexedDB (`db.cards`, `db.reviews`, `attemptRepo`).
- **`B5 / SR-42` & `SR-40`:** Đo `getBoundingClientRect()` fold `375×667`/`390×844`, quét hình học 5/5 bản đồ Part 2 (`overlaps=[]`) và đo `"all-access"` (`255/255px`).
- **`B7 / J3 / J7 / J10` & `D6`:** Kiểm qua spy runtime `e2e/juice-listening.spec.ts` (`__sfxBlocked`, `peakParticles=0`, `0` mascot màn câu hỏi) và đếm DOM `nestedBtnsInCards=0`, `primaryBtns=1`.

## 7. Phán quyết: **ĐẠT**

- `audit-ui.mjs` (28/28 lượt): **`0 CHẶN · 0 NẶNG · 0 NHẸ`**; kiểm tương tác độc lập: **`0 CHẶN · 0 NẶNG · 7 NHẸ`**.
- Rubric có trọng số: **`8.89 / 10`** (≥ `8.5`, thấp nhất `8.8 ≥ 7.0`); chấm mù vượt ảnh gốc **`+4.66`** (`play/l1`) và **`+5.56`** / **`+4.75`** (`play/l2`, ≥ `+3.0`); Rubric con L1 (`8.85`) và L2 (`8.97`) đạt toàn bộ ngưỡng Đợt 4.
