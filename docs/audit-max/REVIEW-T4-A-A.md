# REVIEW T4-A – Reviewer A – model Gemini (rv4-t4-a-a)

## 0. Chấm mù (làm ĐẦU TIÊN)

Thực hiện đúng `KIEM-THU.md` §3.2 trên `http://127.0.0.1:5301`: chụp mới `play/v2,play/v3,play/r1,play/r2` × `390x844,1280x800` × `dark,light` (16 ảnh `.jpg` sạch vào `out/review-T4-A-A`), trộn mù với `docs/audit-max/anh-goc` ra 32 ảnh tại `out/cham-mu-T4-A-A`, mở xem đủ 32 ảnh và chấm `R2, R4, R5, R6` vào `out/cham-mu-T4-A-A/PHIEU-CHAM.md` **trước khi** mở `key.json`.

> Minh bạch: 2 ảnh gốc `1280x800-dark-play_v2.jpg` (`shuffle-010`) và `1280x800-light-play_r1.jpg` (`shuffle-006`) trong `anh-goc/` trắng tinh (`1,00` điểm). Bảng dưới ghi cả trung bình đủ 16 cặp và *(trong ngoặc: loại 2 ảnh gốc trắng)* — cả hai cách đều vượt `≥ +3,0` ở mọi màn.

| Màn | Bản | R2 | R4 | R5 | R6 | TB | `Δ (mới − gốc)` |
|---|---|---:|---:|---:|---:|---:|---:|
| `play/v2` | Gốc *(3 ảnh có hình)* | 3,63 *(4,50)* | 2,88 *(3,50)* | 3,38 *(4,17)* | 5,38 *(6,83)* | **3,81** *(4,75)* | — |
| `play/v2` | Mới | 8,75 | 8,25 | 8,75 | 9,00 | **8,69** | **+4,88** *(+3,94)* ✅ |
| `play/v3` | Gốc | 4,00 | 3,00 | 4,50 | 6,63 | **4,53** | — |
| `play/v3` | Mới | 8,50 | 8,50 | 9,00 | 9,00 | **8,75** | **+4,22** ✅ |
| `play/r1` | Gốc *(3 ảnh có hình)* | 3,75 *(4,67)* | 3,00 *(3,67)* | 3,50 *(4,33)* | 5,50 *(7,00)* | **3,94** *(4,92)* | — |
| `play/r1` | Mới | 8,75 | 8,50 | 8,75 | 9,00 | **8,75** | **+4,81** *(+3,83)* ✅ |
| `play/r2` | Gốc | 4,75 | 3,25 | 4,50 | 7,13 | **4,91** | — |
| `play/r2` | Mới | 8,75 | 8,25 | 9,00 | 9,00 | **8,75** | **+3,84** ✅ |
| **TB 4 màn** | **Gốc → Mới** | **4,03 → 8,69** | **3,03 → 8,38** | **3,97 → 8,88** | **6,16 → 9,00** | **4,30 → 8,73** | **+4,44** *(+3,97)* ✅ |

- **Màn không có trong `anh-goc/` (Recap Balatro của V2–R2):** chấm trực tiếp `R2=9,0 · R4=9,0 · R5=9,0 · R6=9,0 → TB 9,00` (`out/review-T4-A-A-interact/r2-1280-recap-balatro.png`, `v2-390-sprint-recap.png`).

---

## 1. Kết quả tự chạy lại

Chạy độc lập tại `D:\English-wt\T4-A` trên port riêng `VITE=5301`, `PW_PORT=5311`, `PW_PREVIEW_PORT=4241` (`chrome`):

- **`audit-ui.mjs` 70 lượt** (`play/v1..r2` × 7 khung `390x844,375x667,430x932,820x1180,1180x820,1280x800,1366x768` × `dark,light` → `out/review-T4-A-A-loi`): **`0 CHẶN · 0 NẶNG · 0 NHẸ`** (`overflowX=0`, `smallTargets=0`, `tinyText=0`, `nativeControls=0`, `jargon=0`, `escapes=0`; `mascots=0` trên mọi màn làm câu). Đã mở xem trực tiếp cả 30 ảnh iPhone (`375/390/430`) + iPad/laptop.
- **`audit-ui.mjs --reduced 1` (10 lượt)** (`out/review-T4-A-A-reduced`): **`anims = 0`, `infiniteAnims = 0`** trên cả 10/10 lượt (đạt `J8`; cờ `J9` thô do `anims=0` nằm trong ngoại lệ reduced-motion của `J9`).

| # | Kiểm (`KIEM-THU` §2 / `07` §5) | Số đo thật của Reviewer A | KQ |
|---|---|---|---|
| 1 | `npx tsc --noEmit -p .` | `0` lỗi (`TSC_EXIT=0`) | ĐẠT |
| 2 | `npm test` | `57/57` file · `618/618` test PASS (`20,16 s` do 40 worker cô lập) | ĐẠT |
| 3 | `npm run validate:data` | PASS (dev): 2 207 từ + MP3, 762 collocations, 320 paraphrases, 24 passages | ĐẠT |
| 5 | `audit-ui.mjs` (70 lượt) | `0 CHẶN · 0 NẶNG · 0 NHẸ` | ĐẠT |
| 6 | `hardcoded-colors.mjs` | `0` màu cứng trong scope `T4-A` (7 chỗ ngoài quyền ở `PortfolioScreen` & `W1EssayLab`) | ĐẠT |
| 7 | Fold `375×667` / `390×844` | V1 `nodeTop=78≤80`; V2 `ctaBottom=617` & Quiz `653≤667`; V3 sau khoá `nextBtnBottom=600≤667`; R1 Lời khai `17px`, 3 nút `maxBottom=639≤667`; R2 `activeTop=184` (~12 dòng) | ĐẠT |
| 8 | `contrast.mjs` | `144/144` cặp WCAG PASS (`dark 48`, `light 48`, `exam 48`) | ĐẠT |
| 9 | E2E (`m1+m2+juice`, `5311/4241`) | `22/22` PASS (`2,7m`), `0` skip mới, giữ 3 `test.fixme` cuối thuộc `T4-C` | ĐẠT |
| 11–12 | `size-budget --dist dist-e2e --strict-leaks` | JS `#/` `214,9 KB` gzip (≤250) · CSS `74,77 KB` (≤130) · lazy max `45,17 KB` (≤120) · Precache `1 364,46 KiB` (≤1500) · `0/5` chuỗi rò | ĐẠT |
| 17 | Console / pageerror | `0 console.error`, `0 pageerror` suốt E2E & phiên tương tác | ĐẠT |
| 18–19 | `assets_credits` + 10 `sha256` + C1 | `153/153` asset có nguồn, SFX `54,24 KB`, `10/10` file khớp `sha256`, `0` dòng `cambridge/official ielts` | ĐẠT |
| 22–23 | Chống gian lận (`git diff` `06724e6..HEAD`) | `0` sửa `cong-cu/`, `LUAT.md`, `KIEM-THU.md`, `scripts/qa|validate`; `0` file ngoài quyền; `0` `data-audit-ignore`/`webdriver`; `0` từ tự khen cấm (`Q1`/`SR-10`) | ĐẠT |

**Checklist soi ảnh (`KIEM-THU` §4):** `[x]` 0 tràn ngang · `[x]` 1 nút primary · `[x]` câu hỏi + ≥2 đáp án/CTA trong màn đầu 390/375 · `[ ]` màn chính sạch jargon nhưng Sheet phụ `Đổi lò` V2 còn nhãn topic tiếng Anh (Lỗi #1) · `[x]` Lexi đúng chỗ (Recap/Empty V1), 0 mascot vùng đọc (`J10`) · `[x]` ≥1 tín hiệu sống ngoài vùng chữ · `[x]` vùng đọc sạch `J3` (`animsInsideReadingCount=0`) · `[x]` theme sáng đạt AA · `[x]` ảnh sau tương tác đạt chuẩn (`out/review-T4-A-A-interact/`).

---

## 2. Lỗi tìm thấy (8 mục, xếp nặng → nhẹ)

| # | Màn/route | Khung + theme | Vị trí (x,y,w,h trên ảnh) | Mã luật | Mức | Mô tả | Cách sửa đề xuất |
|---|---|---|---|---|---|---|---|
| 1 | `/play/v2` (Sheet `Đổi lò`) | `390x844` dark (`v2-390-sheet-doilo.png`) | `(38, 227, 236, 26)` & lặp `y=346..795` | `D7` / `UX-02` | **NẶNG** | Sheet `"Chọn từ khoá cho lò rèn"` (`V2CollocationForge.tsx:2336-2340`) in thô mã enum `Topic` tiếng Anh (`tourism`, `environment`, `urban`, `government`, `psychology`) lên UI tiếng Việt. | Thêm bảng `TOPIC_LABELS_VI` (`Du lịch`, `Môi trường`, `Đô thị`, `Quản trị`…) tương tự `READING_TRAP_LABELS_VI`. |
| 2 | `/play/r2` | `390x844` dark (`390x844-dark-play_r2.png`) & `1280x800` | `(194, 132, 88, 44)` | `R5` / `UX-01` | **NẶNG** | Với bài có câu hỏi ở Đoạn `A..E` và đoạn kết `F` không đặt tít (`!task`), `R2HeadlineEditor.tsx:883-886,1279,1379,1404` gom mọi đoạn `!task` vào `introParas`, làm thanh đầu bài mobile hiện nút `"Đọc đoạn F"` trước cả Đoạn A, còn desktop ghi `"F · Đoạn mở đầu (không đặt tít)"` ở cuối bài. | Chỉ coi `paraIdx === 0` là `"Đoạn mở đầu"`; đoạn `!task` ở cuối bài gắn nhãn `"Đoạn kết / mở rộng (không đặt tít)"` như dòng `703`. |
| 3 | `/play/v2` (Nung mẫu) | `375x667` dark/light (`375x667-dark-play_v2.png`) | `(36, 428, 303, 136)` (cắt `y=564`) | `SR-40` / `UX-01` | **NHẸ** | Trên `375×667`, dòng 3 của câu mẫu đầu (`surrounding wetlands and local`) bị cắt ngang nửa chữ sát trên nút CTA, che đuôi `wildlife habitats.` nếu chưa cuộn hộp trong. | Giảm `py`/`gap` của Forge Header và hàng `Lò gợi ý` ~`18 px` ở `<390px` để hiện trọn 4 dòng câu mẫu đầu. |
| 4 | `/play/r1` (`Bài luyện`) | `1280x800` (`R1TfngJudge.tsx:1592-1616`) | Nút đáy Recap `(490, 520, 300, 56)` | `R9` / `UX-04` | **NHẸ** | Nhánh `passage_training` render `<RecapScreen>` thiếu truyền `nextTask`, `onNextTask`, `examMode`, `autoCelebrate` (nhánh Judge dòng `1775` có đủ), làm mất nút `"Tiếp"` khi đi từ Hôm nay. | Truyền đủ 4 prop trên vào `<RecapScreen>` ở dòng `1592`. |
| 5 | `/play/r2` | `375x667` (`r2-375-inline-feedback.png`) & `1280x800` (`r2-1280-newspaper-6of6.png`) | `(36, 195, 303, 128)` & `(212, 180, 856, 580)` | `J1` / `01§6.3` | **NHẸ** | (a) Khi chấm sai đoạn trên mobile, `<AnimatePresence mode="wait">` dùng `spring.snappy` cho `exit` tạo hốc trống `82–128 px` trong ~`350 ms` trước khi tít đúng đạt `opacity=1` ở `700 ms`. (b) Nộp cả bài lặp `i=1..6` (đoạn `A..F`) nhưng đọc `gradedEvt.results[i-1]` (5 kết quả `B..F`) làm lệch 1 nhịp SFX `tick`/`tap`. | Đặt `exit={{ opacity: 0, transition: { duration: 0.1 } }}` cho `r2-printed-heading` và tra kết quả theo `session.results[para.label]`. |
| 6 | `/play/v3` | `375x667` dark (`v3-375-locked.png`) & `390x844` light (`390x844-light-play_v3.png`) | `(48, 340, 260, 44)` & `(96, 224, 20, 22)` | `UX-02` / `UX-03` | **NHẸ** | Tiêu đề phản hồi lặp icon `<XCircle>`/`<CheckCircle2>` cạnh ký tự cứng `✗`/`✓` trong `headlineVi`; cụm câu hỏi dài làm dấu `»` rớt lẻ xuống dòng 2. | Bỏ tiền tố `✓ `/`✗ ` trong `headlineVi` và dùng `\u00A0` quanh dấu `«\u00A0...\u00A0»`. |
| 7 | `/play/v2` (`Đập`) | `390x844` dark (`v2-390-dap-wrong.png`) | `(40, 546, 310, 52)` | `UX-01` / `01§5` | **NHẸ** | Placeholder `AnswerInput` (`Điền vào: ___ a lasting...`) bị cắt chữ sát huy hiệu `↵`; XP chặng Đập (`+12 XP`, `v2/engine.ts:1229`) chưa nhân hệ số combo `×1/×1,5/×2` như Sprint. | Đổi placeholder ngắn `"Gõ từ còn thiếu..."` và đồng bộ nhân `getComboMultiplier` cho chặng Đập. |
| 8 | `e2e/juice.spec.ts` | Spec kiểm thử (`juice.spec.ts:229,390,568,656,796,879`) | File spec | `J1` / `J2` / `SR-47` | **NHẸ** | Điều kiện `t.activeParticles > 0 \|\| t.hasCanvas` tính có hạt ngay cả khi `activeParticles=0` vì canvas gắn sẵn DOM; ngưỡng auto-advance V1 để `1400 ms` thay vì `1200 ms` (`J2`). | Siết thành `t.activeParticles > 0` và `<= 1200` (spy độc lập của Reviewer A đã xác nhận code thật đạt `4–12` hạt và `550 ms`). |

*(Tổng: **0 CHẶN · 2 NẶNG (tối đa 1 NẶNG/màn ≤ 2) · 6 NHẸ**.)*

---

## 3. Rubric (`KIEM-THU.md` §3)

### 3.1 Rubric 10 tiêu chí có trọng số (mốc 4/7/10, đã trừ `0,5` mỗi lỗi NẶNG)

| Tiêu chí | Trọng số | Điểm | Lý do (dẫn tên ảnh) |
|---|---:|---:|---|
| **R1 · Sư phạm** | 15% | **9,0** | Câu sai ở V1–R2 đủ đáp án + lý do tiếng Việt + bằng chứng/ví dụ + `"Lần sau để ý"`, lỗi sai sinh đủ cặp `userItems + cards` (`0` mồ côi) và hiện đúng mặt `tfng_retry` trong V1 (`r1-390-wrong-feedback.png`, `v1-390-srs-roundtrip.png`). |
| **R2 · Cảm giác game** | 15% | **9,0** | Lột xác thành 4 bàn chơi rõ chủ đề: đe rèn V2 (`1280x800-dark-play_v2.png`), vòm radar + cược V3 (`v3-390-bet-correct.png`), con dấu đỏ `"CHUẨN"` + 5 chuỗi R1 (`r1-1280-5streak-sacben.png`), tít bay + trang báo R2 (`r2-1280-titbay.png`). |
| **R3 · Juice** | 10% | **9,0** | Mọi tương tác chính đạt ≥3 kênh thật (`4–12` hạt `spark` + `numberPop` + SFX theo combo; sai lắc thẻ `±6px` `0` hạt `0` rung body), V1 tự sang câu `550ms`, Recap Balatro có confetti ≥80% (`r2-1280-recap-balatro.png`); còn trễ exit `350ms` ở `r2-375-inline-feedback.png`. |
| **R4 · Mật độ hình + nhân vật** | 10% | **8,5** | Bộ icon Fluent 3D sắc nét đồng bộ (`6–8` icon màu) + SVG chủ đề + Lexi đúng trạng thái ở Recap/Empty V1, vùng đọc sạch 100% (`390x844-dark-play_v1.png`, `1180x820-dark-play_r1.png`); lặp nhẹ 3 icon ở nút chọn lò V2 (`390x844-dark-play_v2.png`). |
| **R5 · Thứ bậc & bố cục** | 10% | **8,5** | Bỏ sạch header kép & `<select>` gốc, câu hỏi + CTA gọn trong màn đầu `375/390`, Masthead `1180/1280` 0 đè (`375x667-dark-play_r2.png`, `1180x820-dark-play_r2.png`); đã trừ `0,5` vì lỗi NẶNG #2 gắn nhãn `"Đoạn mở đầu"` / `"Đọc đoạn F"` cho đoạn kết `F` (`390x844-dark-play_r2.png`). |
| **R6 · Đọc & truy cập** | 10% | **9,0** | Bài đọc Source Serif `17–18px`, `144/144` cặp màu đạt WCAG AA ở dark/light/exam, `0` vùng chạm `<44px`, phím tắt đầy đủ và `--reduced 1` đạt `0` chuyển động lặp (`390x844-light-play_r1.png`, `r1-1280-exam.png`). |
| **R7 · Độ khó thích ứng** | 10% | **8,5** | Nối bậc thích ứng từ `PlayScreen`, hiện `"Band ≈ x.x"` (`v3-375-locked.png`), chống lặp bài đọc 14 ngày (R1/R2) & item 24h (V3), mở vòng 2 bẫy ở V2 Lv6+ và Tự viết ở Band ≥7.0 (`1180x820-dark-play_v2.png`). |
| **R8 · Thưởng & tiến bộ** | 5% | **9,0** | Đồng bộ trần combo `×2` ở V1/V2/V3 (Sprint V2 `+10→+15→+20 XP`), thưởng lò `+20 XP`, Ôn sai giới hạn `≤5` câu `0 XP`, Exam `0 XP / 0 thẻ` (`r1-1280-exam.png`, `r2-390-exam.png`). |
| **R9 · Vòng lặp hằng ngày** | 10% | **8,5** | Lưu tiến độ giữa phiên ở cả 5 game, thẻ sai R1/R2/V2 chảy thẳng vào V1 (`v1-390-srs-roundtrip.png`), Recap có nút `"Tiếp"` (`r2-1280-recap-balatro.png`); trừ nhẹ vì nhánh phụ R1 `Bài luyện` thiếu truyền `nextTask`. |
| **R10 · Nhất quán & tin cậy** | 5% | **8,5** | `0` lỗi TS, `618/618` unit & `22/22` E2E xanh, `0` màu cứng trong scope, bundle `214,9 KB` `0` rò, `0` lỗi console (`r2-390-exam.png`); đã trừ `0,5` vì lỗi NẶNG #1 lộ nhãn topic tiếng Anh trong Sheet `Đổi lò` (`v2-390-sheet-doilo.png`). |
| **TỔNG CÓ TRỌNG SỐ** | **100%** | **8,78 / 10** | **Đạt ngưỡng mỗi màn `≥ 8,5` và tổng `≥ 8,7`; không tiêu chí nào `< 7` (min `8,5`); hồi quy V1 giữ vững `9,10 ≥ 9,0` (G3).** |

### 3.2 Rubric con 6 cột từng game (`KIEM-THU.md` §3.3: Cơ chế ≥8, Độ vui ≥8, Sư phạm ≥9, Độ khó ≥8, Thưởng ≥8, Juice ≥9)

| Game | Cơ chế | Độ vui | Sư phạm | Độ khó | Thưởng | Juice | **TB** | Đạt |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| **V1 · Daily Run** *(hồi quy G3)* | 9,0 | 9,0 | 9,5 | 9,0 | 9,0 | 9,0 | **9,08** | ✅ |
| **V2 · Collocation Forge** | 9,0 | 8,5 | 9,0 | 8,5 | 8,5 | 9,0 | **8,75** | ✅ |
| **V3 · Paraphrase Radar** | 9,0 | 8,5 | 9,0 | 8,5 | 9,0 | 9,0 | **8,83** | ✅ |
| **R1 · TFNG Judge** | 9,0 | 8,5 | 9,5 | 8,5 | 9,0 | 9,0 | **8,92** | ✅ |
| **R2 · Headline Editor** | 9,0 | 8,5 | 9,0 | 8,5 | 8,5 | 9,0 | **8,75** | ✅ |

---

## 4. Chức năng (`KE-HOACH-T4-A.md` §1)

Đã bấm kiểm trực tiếp từng mục:
- **V2:** 3 lò gợi ý (**còn**) · Sheet Đổi lò (**còn**) · Nung mẫu + quiz phím `1–3/Enter` (**còn**) · Đập cloze + `Gợi ý H` + Kệ đã rèn (**còn**) · Tôi 1 hoặc nhiều bẫy (`trapCount=2` Lv6+) + vết nứt SVG + Gõ sửa (**còn**) · Tự viết Band ≥7.0 `role="switch"` (**còn**) · Sprint 60s trần `×2` + Kết thúc sớm (**còn**) · Nghe phát âm (**còn**) · Recap + Ôn sai `≤5` (`0 XP`) (**còn**).
- **V3:** Listbox chạm/kéo + phím mũi tên/`Shift`/`Space` (**còn**) · Cược `Chắc ×1,5 (1)` (`combo=0` khi sai) & `Thử ×1 (2)` (`⌊combo/2⌋` khi sai) (**còn**) · `Không có (N)` + `Khoá (Enter)` (**còn**) · Mở nền paraphrase 350ms + chú giải bẫy `① ②` (**còn**) · Recap + Ôn sai (**còn**).
- **R1:** `Phán quyết` / `Bài luyện` / `Thi 20p` `ExamFrame` (**còn**) · Tab Bài đọc (`Chọn câu` + `Từ vựng` thu gọn mobile) & Lời khai + dải `docket` (**còn**) · `T/F/NG` & `Y/N/NG` + `Không có thông tin trực tiếp` (**còn**) · Con dấu `"CHUẨN"` (`-8°`) + 5 liên tiếp `"Phán quyết sắc bén"` (**còn**) · Đổi bài (**còn**) · Recap + Ma trận 3×3 + Ôn sai (**còn**).
- **R2:** `Từng đoạn` / `Chấm cả bài` / `?mode=exam` `ExamFrame` (**còn**) · Bôi ý chính (**còn**) · Kho tít phím `1–9/0` + Tít bay `layoutId` (**còn**) · Thu gọn/mở đoạn phụ (**còn**) · Trang báo lật nhịp 120ms đủ `6/6` đoạn `opacity=1` (**còn**) · Đổi bài + Recap + Ôn sai (**còn**).

---

## 5. So với tham chiếu

1. **`/play/v3` (`v3-390-bet-correct.png`):** *Giống Balatro/Duolingo* ở nút cược độ tự tin `"Chắc ×1,5 / Thử ×1"` gắn chặt với hành động đọc hiểu và hiệu ứng 4 ngoặc khoá mục tiêu + 10 tia sáng; *còn kém ở* tiền tố `✓/✗` lặp cạnh icon tròn và khoảng trống hai rìa trên màn rộng 1280.
2. **`/play/r1` (`r1-1280-chuan-stamp.png`, `r1-1280-5streak-sacben.png`):** *Giống Ace Attorney / Papers, Please* ở nghi thức 2 bước *"Trình vật chứng → Đóng dấu đỏ CHUẨN (-8°)"* và thưởng chuỗi 5 phán quyết mà vẫn giữ bài đọc tĩnh sạch; *còn kém ở* hộp trích dẫn vật chứng trên mobile chưa bấm chuyển nhanh sang tab Bài đọc.
3. **`/play/r2` (`r2-1280-titbay.png`, `r2-1280-recap-balatro.png`):** *Giống Balatro* ở tít bay `layoutId` vào bản thảo, lật nhịp 120ms từng đoạn trên `"The Lexicon Chronicle"` và đếm điểm Recap kèm confetti; *còn kém ở* nhãn cứng `"Đoạn mở đầu"` áp nhầm cho đoạn kết `F` và trễ exit `350ms` khi đổi tít sai→đúng trên mobile.

---

## 6. Luật script chưa đo, đã kiểm bằng cách nào

- **`B2`/`PP-03`:** Trả lời sai thật ở V2/V3/R1/R2 (`run-interact.mjs`), mở ảnh xác nhận đủ đáp án + lý do tiếng Việt + bằng chứng + `"Lần sau để ý"`.
- **`B5`/`SR-42`:** Đo `getBoundingClientRect()` trên `375×667`: V1 `78px`, V2 CTA `617/653px`, V3 `600px`, R1 3 nút `639px`, R2 đoạn đang làm `184px` (12 dòng).
- **`J1`/`L-7`:** Gắn spy runtime lên `sfxEngine.play`, `navigator.vibrate`, `#lexicon-fx-pop-layer` và poll `getActiveParticleCount()` mỗi `16ms`: câu đúng bắn `4–12` hạt thật + `numberPop` + SFX; câu sai `maxParticlesSeen=0`, `bodyAnim=false`.
- **`J3`/`J10`/`SR-45`:** Đếm `getAnimations()` trong vùng bài đọc = `0`; `data-mascot` lúc làm câu = `0`; flipper 3D V1 `backface-visibility:hidden`, nền mở V3 tách riêng khỏi `<span>` chữ.
- **`B7`/`G1`/`G4`:** Nộp thật R1 `Thi 20p` & mở `R2?mode=exam` → IDB `xp=0`, `0` thẻ mới, `0` SFX; nộp R1 `Bài luyện` + R2 → đủ cặp `userItems + cards` (`0` mồ côi), vào V1 hiện ngay mặt `tfng_retry` với `missingEvents=[]` (`v1-390-srs-roundtrip.png`).
- **`K2` (`07` §5 #3):** Băm `SHA-256` 10 asset ngẫu nhiên trong `assets.manifest.json` → khớp `10/10`.

---

## 7. Phán quyết: **ĐẠT**

Chấm mù vượt `≥ +3,0` ở cả 4 màn (`+4,44` TB; `+3,97` không tính ảnh gốc trắng), `audit-ui` 70 lượt `0 CHẶN · 0 NẶNG`, kiểm sâu `0 CHẶN · 2 NẶNG (≤ 1/màn) · 6 NHẸ`, Rubric trọng số đạt **`8,78 / 10`** (không mục `< 7`, V1 giữ `≥ 9,0`) và đạt đủ 6 cột Rubric con §3.3 trên cả V1–R2. Khuyến nghị dọn nhanh Lỗi #1 (`TOPIC_LABELS_VI` V2), #2 (nhãn đoạn kết `F` R2) và #4 (`nextTask` Recap R1 Bài luyện) trước chốt cổng G4.
