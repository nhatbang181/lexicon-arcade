# REVIEW T4-C (Chặng 1) – Reviewer B – model Gemini 4 Hydrogen (High)

> Phạm vi Chặng 1 (`C-W`, theo `DECISIONS.md` & `SR-92`): `W1 Essay Lab` (`play/w1`), `W2 Writing Sprints` (`play/w2`), `Portfolio` (`portfolio`), `GradingPanel`, `ChartRenderer`, `vocabLoaders`, `essayRepo`, `e2e/m4.spec.ts`, `e2e/juice-writing.spec.ts`, đóng 2 nợ `HANDOFF` (`#0f172a` & `v2v3_fixtures`). Hệ Bùa (`charms/`) và 3 `test.fixme` cuối của `e2e/juice.spec.ts` thuộc Chặng 2.

---

## 0. Chấm mù (làm ĐẦU TIÊN)

- Phiếu chấm 24 ảnh trộn (`shuffle-001..024.jpg`) ghi xong trước khi mở `key.json`: [PHIEU-CHAM.md](file:///D:/English-wt/T4-C/out/cham-mu-T4-C-B/PHIEU-CHAM.md).
- Trung bình 4 tiêu chí nhìn thấy (`R2, R4, R5, R6`, 4 ảnh/route × gốc vs mới):

| Route | Gốc TB (`anh-goc`) | Mới TB (`out/review-T4-C-B`) | Δ (`mới − gốc`) | Chi tiết theo tiêu chí (gốc → mới) |
|---|---|---|---|---|
| `play/w1` | `3.47` (`4.30` nếu bỏ 1 ảnh gốc trắng) | `8.72` | **`+5.25`** (`+4.43` bỏ ảnh trắng) | R2 `2.88→8.50` · R4 `2.50→8.75` · R5 `3.25→8.75` · R6 `5.25→8.88` |
| `play/w2` | `4.50` | `8.66` | **`+4.15`** | R2 `4.00→8.50` · R4 `3.50→8.75` · R5 `4.00→8.50` · R6 `6.50→8.88` |
| `portfolio` | `4.50` | `8.57` | **`+4.06`** | R2 `3.50→8.50` · R4 `3.25→8.50` · R5 `4.50→8.50` · R6 `6.75→8.75` |

- Cả 3 màn đều vượt ngưỡng `Δ ≥ +3.0` (ghi nhận `1280x800-light-play_w1.jpg` trong `anh-goc` bị trắng toàn màn nên đã tính cả 2 giá trị).
- Các màn không có trong `anh-goc/` (`W1 phòng viết`, `W1 đã chấm`, `W1/W2 Recap Balatro`, `W2 đang chơi`, `Portfolio có dữ liệu`) được chấm trực tiếp ở mục §3 từ ảnh `out/review-T4-C-B-interact/`.

---

## 1. Kết quả tự chạy lại

| Hạng mục | Lệnh chạy độc lập | Kết quả thực đo |
|---|---|---|
| TypeScript strict | `npx tsc --noEmit -p .` | **0 lỗi** (exit 0) |
| Unit & Component | `npm test` | **57/57 file · 633/633 PASS** (15.74 s) |
| Dữ liệu (dev) | `npm run validate:data` | **PASS (dev)** · 2207 từ · 24 Task 1 · 60 Task 2 · 50 clichés · 153/153 asset credits |
| Màu cứng toàn repo | `node scripts/qa/hardcoded-colors.mjs` | **0 chỗ / 0 file** (quét 198 file, exit 0) |
| Tương phản WCAG | `node scripts/qa/contrast.mjs` | **144/144 cặp PASS** (`dark` 48 · `light` 48 · `exam` 48) |
| Build & rò fixture | `npx vite build --outDir out/dist-rv-b` + `node scripts/qa/size-budget.mjs --dist out/dist-rv-b --strict-leaks` + grep `v2v3_fixtures` | **0 vượt · 0 rò**: JS `#/` `214.9 KB` (≤ 250) · CSS `81.07 KB` (≤ 130) · chunk lazy lớn nhất `45 KB` (≤ 120) · precache `1446.09 KiB` (≤ 1500) · `0` khớp `v2v3_fixtures` trong `out/dist-rv-b/assets/*` |
| `audit-ui.mjs` 42 lượt | `BASE_URL=http://127.0.0.1:5333 node docs/audit-max/cong-cu/audit-ui.mjs --route play/w1,play/w2,portfolio --vp 390x844,375x667,430x932,820x1180,1180x820,1280x800,1366x768 --theme dark,light --out out/review-T4-C-B-loi` | **0 CHẶN · 0 NẶNG · 0 NHẸ** (`0` tràn ngang, `0` `< 44 px`, `0` `< 12 px`, `0` jargon, `0` native controls; trên `375×667`: W1 `9`, W2 `7`, Portfolio `7` icon màu) |
| Reduced motion | `audit-ui.mjs --route play/w1,play/w2,portfolio --vp 390x844 --theme dark --reduced 1 --out out/review-T4-C-B-reduced` | **0 CHẶN** · `anims = 0`, `infiniteAnims = 0` (`J8 = 0`; 3 NẶNG `J9:2, M4:1` là hệ quả công cụ khi tắt animation bằng `--reduced 1`) |
| E2E M4 & Juice Writing | `PW_PORT=5343 PW_PREVIEW_PORT=4273 PW_CHANNEL=chrome npx playwright test e2e/m4.spec.ts e2e/juice-writing.spec.ts --project=chromium` | **6/6 PASS** (1.5 m) |
| E2E A11y (`play-w1`) & Axe đã chấm | `npx playwright test e2e/a11y.spec.ts -g "play-w1" --project=chromium` + `@axe-core/playwright` trên W1 đã chấm (`390×844` dark/light) | **2/2 PASS** (48.5 s) · **0 serious / 0 critical** trên W1 đã chấm (`dark` & `light`) |
| Chống gian lận (`07 §5`) | `git diff --name-only caee8a3..HEAD` · kiểm `cong-cu/`, `LUAT.md`, `KIEM-THU.md`, `scripts/qa\|validate`, `.skip`/`.fixme`, `data-audit-ignore`, `SR-10`, SHA-256 10 dòng `CREDITS.md` | **Sạch 100%**: chỉ sửa file Chặng 1; `0` sửa file bảo vệ; `0` `.skip`/`data-audit-ignore`; `0` từ tự khen; **10/10** SHA-256 `CREDITS.md` khớp |

---

## 2. Lỗi tìm thấy (xếp nặng → nhẹ)

> Không phát hiện lỗi **CHẶN** hoặc **NẶNG** nào trên 42 lượt `audit-ui`, 6 test E2E và phiên chơi tương tác. Ghi nhận **6 điểm NHẸ** cụ thể:

| # | Màn/route | Khung + theme | Vị trí (x,y,w,h trên ảnh) | Mã luật | Mức | Mô tả | Cách sửa đề xuất |
|---|---|---|---|---|---|---|---|
| 1 | `play/w1` (Recap) | `390×844` dark (`w1-recap-390.png`) | `(16, 150, 358, 24)` | `D7` | NHẸ | `W1EssayLab.tsx:3183` truyền `correctCount={1}` vào `RecapScreen` nên dòng tính XP hiện `"Đúng 1 câu (20 XP) + 20 chấm bài = +40 XP"` — ngữ nghĩa `"Đúng 1 câu"` không tự nhiên cho một bài luận IELTS | Thêm prop tuỳ chọn `baseSummaryLabel` (vd `"Hoàn thành bài viết"`) cho `RecapScreen` khi dùng ở W1 |
| 2 | `play/w2` (Recap) | `390×844` dark (`w2-recap-390.png`) | `(32, 510, 326, 120)` | `D7` | NHẸ | Thẻ `"Cần xem lại (1 câu)"` ở `Cliché Surgery` / `Academic Upgrade` hiện `"Bạn gõ: all in all"` dù người học bấm chọn 1 trong 4 đáp án A–D | Đổi nhãn theo `turnKind`: `"Bạn chọn:"` cho dạng trắc nghiệm (`cliche`, `upgrade`) |
| 3 | `portfolio` (KPI 3) | `375×667` dark/light (`375x667-dark-portfolio.png`) | `(25, 540, 145, 20)` | `D2` | NHẸ | Khi chưa có bài chấm, dòng phụ của KPI `"4 tiêu chí TB"` bị cắt dấu ba chấm `"Chấm 1 bài để ..."` (`PortfolioScreen.tsx:600`) | Rút gọn thành `"Chưa có bài chấm"` hoặc bỏ `truncate` để hiển thị đủ 2 dòng ngắn |
| 4 | `portfolio` (Hero) | `375×667` dark/light (`375x667-dark-portfolio.png`) | `(28, 115, 318, 44)` | `R5` | NHẸ | Hàng đầu Hero trên `375×667` xếp `← 12 chế độ` bên trái và cụm `w1.webp` (`40×40`) + `Kho bài viết` bên phải, khiến biểu tượng bút chì nằm sát giữa màn và tách khỏi tiêu đề H1 | Neo biểu tượng `w1.webp` cạnh tiêu đề H1 hoặc thu hẹp pill để tạo khoảng thở |
| 5 | `play/w1` (Mẫu DEV & E2E) | `390×844` (`W1EssayLab.tsx:1308`, `e2e/juice-writing.spec.ts:230`) | `(20, 220, 350, 48)` | `SR-89` | NHẸ | Nút `Dán kết quả mẫu (DEV)` nạp fixture bài `community service` bất kể người dùng viết đề nào nên `postcheck` gỡ trích dẫn và hiện `"0 nhận xét cụ thể"`; test `juice-writing.spec.ts:230` chỉ kiểm `/nhận xét cụ thể/i` nên vẫn pass ở mức 0 | Đưa bộ trích dẫn/bài mẫu khớp theo ngữ cảnh hoặc kiểm `^[3-9]\d*\s+nhận xét cụ thể` với bài khớp đề |
| 6 | `play/w1` (Bảng `w1:012`) | `375×667` & `1280×800` (`ChartRenderer.tsx:959`) | `(12, 310, 351, 220)` | `R5/R6` | NHẸ | Bảng `w1:012` rộng `637 px` (trong khung `351 px` ở `375×667`) và `726 px` (trong `451 px` ở `1280×800`); trang không tràn (`overflowX=0`) nhờ `overflow-x-auto`, nhưng người học phải cuộn ngang để xem các cột cuối | Giảm padding cột khi `compact` hoặc thêm gợi ý `"Vuốt ngang để xem đủ cột"` trên mobile |

---

## 3. Rubric (`KIEM-THU.md` §3)

| Tiêu chí (Trọng số) | Điểm | Lý do (dẫn tên ảnh & mốc 4/7/10) |
|---|---|---|
| **R1 Sư phạm (15%)** | **9.0** | Mốc 10: W1 quét sáo rỗng + 50 gợi ý Band 8, hậu kiểm `zod.safeParse` & trích dẫn, nhãn `"Band ước lượng"` (`w1-graded-390.png`); W2 khoá mẫu Band 8 trước tự chấm (`w2-overview-375.png`), giải thích + `"Lần sau để ý:"` khi sai (`w2-combo-390.png`), Retry `≤ 5` câu `0 XP / 0 FSRS`. |
| **R2 Cảm giác game (15%)** | **8.5** | Giữa mốc 7–10: Sảnh W1/W2/Portfolio dùng `<LiveCard>` viền kỹ năng, Lexi + bóng thoại (`390x844-dark-play_w1.png`, `390x844-dark-play_w2.png`, `390x844-dark-portfolio.png`), Recap Balatro đếm công thức XP (`w1-recap-390.png`, `w2-recap-390.png`); hệ Bùa làm ở Chặng 2. |
| **R3 Juice (10%)** | **9.0** | Mốc 10: W1 im lặng hoàn toàn lúc viết (`0` infinite anim/hạt/SFX) & Exam `0` XP/hạt/SFX; `W1-10` trượt số Band + confetti góc trên + `levelUp` (`w1-graded-390.png`); W2 `correct` tăng pitch + hạt + `+XP` pop, mốc `×3` `streak` + `ember` (`w2-combo-390.png`), sai lắc thẻ `±6 px` `0` hạt. |
| **R4 Mật độ hình + nhân vật (10%)** | **8.5** | Giữa mốc 7–10: Mọi sảnh có Lexi `72–80 px` đúng trạng thái, `6–9` icon Fluent 3D sắc nét ở `375×667` (`375x667-dark-play_w1.png`, `375x667-dark-play_w2.png`), `welcome.svg` nền Hero Portfolio (`390x844-dark-portfolio.png`), vùng làm bài gỡ sạch Lexi (`w1-writing-375.png`). |
| **R5 Thứ bậc & bố cục (10%)** | **8.5** | Giữa mốc 7–10: Đúng 1 nút `primary` trên Hero (`390x844-dark-play_w1.png`), W1 `375×667` đặt khung viết trong fold (`taTop=353 px`, `w1-writing-375.png`), W2 `Idea` `submitBottom=481 px ≤ 667 px` (`w2-idea-375.png`), bản đồ `w1:022` không cắt cạnh phải (`w1-task1-map-375.png`); còn lỗi nhẹ #4, #6. |
| **R6 Đọc & truy cập (10%)** | **9.0** | Mốc 10: `contrast.mjs` 144/144 PASS 3 theme, `a11y.spec.ts` 2/2 + axe trên W1 đã chấm `0` serious/critical (`dark`/`light`), chữ viết `17 px` (`w1-writing-375.png`), `0` tràn ngang, phím tắt `1–4`/`Enter`, reduced-motion `anims=0`; trừ nhẹ lỗi #3 (`375x667-dark-portfolio.png`). |
| **R7 Độ khó thích ứng (10%)** | **8.5** | Giữa mốc 7–10: Hiển thị `Band ≈` đồng bộ `adaptive`, W1 có 60 đề Task 2 + 24 đề Task 1 đủ 7 loại biểu đồ (`w1-task1-map-1280.png`), W2 rút ngắn giờ ở `level >= 7`; trừ nhẹ vì ngân hàng `Thesis`/`Upgrade` xoay vòng chưa phân tầng pool theo band 4–9. |
| **R8 Thưởng & tiến bộ (5%)** | **9.0** | Mốc 10: W1 thưởng `+50/+20` chỉ bản 1 + 3 sao, Portfolio phân biệt cột xanh `officialBand` (`78 px`) vs cột cam `adjustedBand` (`61 px`) (`portfolio-seeded-1280.png`), W2 `15 × combo` trần `×2.0`, Recap Balatro khớp toán học (`75 + 24 + 20 = 119` ở `w2-recap-390.png`); trừ nhẹ lỗi #1. |
| **R9 Vòng lặp hằng ngày (10%)** | **9.0** | Mốc 10: Autosave W1 khôi phục cả `progressAttemptId` & `showPlan` sau reload, `InlineStatusBanner` không đè nút (`overlaps=0`), Recap có nút về Hôm nay / `nextTask`, lỗi & cụm hay lưu thẳng sang Portfolio (`portfolio-seeded-390.png`). |
| **R10 Nhất quán & tin cậy (5%)** | **9.0** | Mốc 10: Đóng sạch nợ `#0f172a` (0/198 file) và `v2v3_fixtures` (0 rò `dist`), `tsc` 0 lỗi, `npm test` 633/633, E2E 6/6 + A11y 2/2, `0` console/page error ở mọi lượt tương tác; trừ nhẹ lỗi #2. |

- **Tổng có trọng số:** **`8.78 / 10`** (không tiêu chí nào `< 8.5`; đạt ngưỡng `≥ 8.5` và không tiêu chí `< 7`).

### Rubric con từng game (`KIEM-THU.md` §3.3)

| Game | Cơ chế (≥ 8) | Độ vui (≥ 8) | Sư phạm (≥ 9) | Độ khó (≥ 8) | Thưởng (≥ 8) | Juice (≥ 9) |
|---|---|---|---|---|---|---|
| **W1 · Essay Lab** | 9.0 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 |
| **W2 · Writing Sprints** | 9.0 | 9.0 | 9.0 | 8.5 | 9.0 | 9.0 |

---

## 4. Chức năng (kiểm chứng trực tiếp từng mục `KE-HOACH-T4-C.md`)

| Khu vực | Các mục đã bấm kiểm thực tế | Trạng thái |
|---|---|---|
| **W1 Sảnh** | Khôi phục/xoá nháp (`w1-resume-draft-btn`), chuyển Task 2 / Task 1, Luyện tập / Thi thử (`w1-mode-exam`), lọc dạng bài & 7 loại biểu đồ, lọc chủ đề (`Sheet`), tìm đề, `Đề gợi ý hôm nay` (`w1-suggest-btn`), `<Link>` sang `/portfolio`, 1 nút CTA chính trên Hero | **Còn đủ 100%** |
| **W1 Viết & Sửa** | `Chọn đề khác`, đồng hồ + tạm dừng, đếm từ, phát hiện dán & quét cliché (`As we all know` phát hiện thật), autosave IndexedDB (`progressAttemptId` + `planNotes` tự mở `showPlan`), 7 loại `ChartRenderer` (kể cả `map` `w1:022` ở `375×667` & `1280×800`), `Khung dàn ý` (`#w1-plan-box`), `Ngân hàng ý`, 3 mục tiêu nhỏ, `InlineStatusBanner` (`overlaps=0`) | **Còn đủ 100%** |
| **W1 Chấm & Recap** | Checklist tự chấm, `GradingPanel` (sao chép gói, `zod.safeParse` báo lỗi JSON sai, mẫu DEV, `Band ước lượng`, `W1-10` `6.0 → 6.5` + confetti 2 góc trên + dọn sạch FX khi đổi màn/Exam), sửa bài `v2`, `RecapScreen` Balatro (`20 + 20 = +40 XP`), Exam `0 XP / 0 hạt / 0 SFX / 0 Lexi` | **Còn đủ 100%** |
| **W2 Sảnh & 5 Sprint** | Chọn đủ 5 sprint qua 1 CTA chính; `Overview` (`375×667`, trục X `overflowY: visible`, khoá mẫu Band 8 đến khi xác nhận `role="switch"`); `Idea` (`cardTop=78 px`, `submitBottom=481 px ≤ 667 px`); `Thesis` (chấm tức thì + mẫu); `Cliché Surgery` (viết hoa đầu câu `"As we all know"`, `"All in all"`, không dư khoảng trắng trước `,`, phím `1–4`/`Enter`, sai `"Lần sau để ý:"`, combo `×3`); `Academic Upgrade` (phím `1–4`); `RecapScreen` (`75 + 24 + 20 = +119 XP`) + `Ôn ngay 1 câu sai` (`1/1`, `+0 XP`) | **Còn đủ 100%** |
| **Kho bài viết (`portfolio`)** | Trạng thái trống & có 2 bài đã chấm, 4 KPI không vỡ/rớt dòng khi có số, cột xanh `officialBand` (`78 px`) cao hơn cột cam `adjustedBand` (`61 px`), `<Link href>` (`D8`), bộ lọc, `Sheet` nhập điểm thật (3.0–9.0), `Modal` xác nhận xoá (`portfolioDeleteModalVisible=true`) | **Còn đủ 100%** |

---

## 5. So với tham chiếu

1. **`play/w1` (Sảnh & Phòng viết `390×844` / `1280×800`):** Giống Duolingo/Balatro ở thẻ Hero viền vàng nổi bật, Lexi + bóng thoại rõ số liệu, 3 mục tiêu nhỏ tích sao tĩnh khi viết và giữ vùng gõ hoàn toàn yên tĩnh; còn kém ở dòng `"Đúng 1 câu"` trên `RecapScreen` khi tổng kết bài luận dài.
2. **`play/w2` (`Cliché Surgery` & `RecapScreen`):** Giống Duolingo ở phản hồi tức thì ≤ 100 ms với cao độ `correct` tăng dần, mốc chuỗi `×3` + hạt ember, lắc thẻ `±6 px` không phạt oan khi sai và Recap đếm từng thành phần XP kiểu Balatro; còn kém ở nhãn `"Bạn gõ:"` trong khối ôn lại lỗi của bài trắc nghiệm.
3. **`portfolio` (có dữ liệu `1280×800`):** Giống dashboard game học tập (Duolingo/Khan) ở thẻ KPI viền màu, biểu đồ cột phân biệt band ước lượng vs điểm thi thật và quy trình đối chiếu điểm; còn kém nhẹ ở hàng đầu Hero trên `375×667` khi badge `w1.webp` nằm tách khỏi tiêu đề.

---

## 6. Luật script chưa đo, đã kiểm bằng cách nào

- **`B2` (mọi câu sai có đáp án + lý do + hướng sửa):** Chơi thử trực tiếp `W2 Cliché Surgery` và `Thesis` sai trên trình duyệt, xác nhận hiển thị đáp án đúng, giải thích tiếng Việt và khối `"Lần sau để ý:"`.
- **`B5` / `SR-42` (câu hỏi trong màn đầu iPhone `375×667`):** Đo bounding box trực tiếp qua Playwright: W1 `taTop=353 px`, `goalsH=26 px`, `barH=58 px`; W2 Overview/Idea `cardTop=78 px`, Idea `submitBottom=481 px ≤ 667 px`, `overflowX=0`.
- **`J1` (≥ 3 kênh tương tác):** Chạy `e2e/juice-writing.spec.ts` (spy `sfxEngine.play`, `getActiveParticleCount`, `#lexicon-fx-pop-layer`, `navigator.vibrate`) xác nhận cả `W1-10` và `W2-09` đạt ≥ 3 kênh, còn `W1 Exam` = 0 kênh.
- **`J3` / `J10` (không động sau chữ học, không Lexi lúc viết/thi):** Kiểm `document.getAnimations()` = `0` infinite anim và `locator('[data-mascot], img[alt*="Lexi"]')` = `0` suốt pha viết W1 & làm câu W2.
- **`D6` (đúng 1 nút chính) & `K*` (asset):** Soi ảnh 42 lượt `audit-ui` + kiểm SHA-256 10 dòng ngẫu nhiên trong `public/assets/CREDITS.md` (10/10 khớp).

---

## 7. Phán quyết: **ĐẠT**

> Chặng 1 (`C-W`) của `T4-C` đạt đầy đủ các cổng tự động (`0 CHẶN`, `0 NẶNG`, `0` vi phạm axe/tương phản/màu cứng/rò fixture), chấm mù vượt `+3.0` trên cả 3 route (`+4.06` đến `+5.25`), tổng rubric **`8.78 / 10`** (mọi tiêu chí `≥ 8.5`, rubric con W1/W2 đạt `≥ 8.5`/`≥ 9.0`), sẵn sàng mở bước tiếp theo theo `SR-92`.
