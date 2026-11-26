# REVIEW T4-C (Chặng 2 & tổng thể) – Reviewer B – model Gemini 4 Hydrogen (High)

## 0. Chấm mù (làm ĐẦU TIÊN)

Chụp trước khi đọc code UI hay `BAO-CAO-T4-C.md`: `BASE_URL=http://127.0.0.1:5333` (`audit-ui.mjs --route hub,today,settings,portfolio,play/w1,play/w2 --vp 390x844,1280x800 --theme dark,light --fmt jpg --no-loi 1 --out out/review-T4-C2-B`), trộn mù với `docs/audit-max/anh-goc` tại `out/cham-mu-T4-C2-B/PHIEU-CHAM.md` (chấm xong 48/48 ảnh mới mở `key.json`).

| Tuyến | Trung bình gốc (R2,R4,R5,R6) | Trung bình mới (R2,R4,R5,R6) | Chênh lệch `Δ` | Ghi chú ảnh gốc/mới |
|---|---|---|---|---|
| `today` | 3.94 | 8.44 | **+4.50** | Gốc `shuffle-038.jpg` trắng trống; mới đủ Lexi + ≥6 icon màu |
| `hub` | 4.50 | 8.69 | **+4.19** | Gốc lặp 9 nút `Mở`; mới thêm chip `Bộ Bùa 2/3` + icon màu |
| `play/w2` | 4.75 | 8.69 | **+3.94** | Gốc 5 nút cam giống hệt; mới thẻ nổi bật + 1 nút chính |
| `portfolio` | 4.69 | 8.63 | **+3.94** | Gốc lộ `Bias Offset`/`docs/07 §6`; mới đủ hero + 4 KPI icon màu |
| `settings` | 4.94 | 8.25 | **+3.31** | Gốc thiếu Lexi/ảnh; mới đủ hero + Lexi + icon màu + 1 primary |
| `play/w1` | 3.75 | 6.94 | **+3.19** | Gốc `shuffle-044.jpg` trắng; mới `shuffle-048.jpg` kẹt skeleton |
| **Tổng 6 tuyến** | **4.43** | **8.27** | **+3.84** | Đạt ngưỡng `Δ ≥ +3.0` ở mọi tuyến |

- **Chấm trực tiếp trạng thái mới (không có trong `anh-goc/`):** `<CharmsSheet>` (`out/review-T4-C2-B-interactive/1280x800-dark-hub-charms-sheet.png` — `R2=9.0, R4=9.0, R5=8.5, R6=8.5`, TB `8.75`: thẻ `LiveCard` ánh kim `mastered`, đủ icon Fluent 3D, điều kiện mở rõ) và `<MilestoneRituals>` (`level-up-ritual`, `badge-unlock-toast` xác minh qua E2E `e2e/juice.spec.ts:660-773` đủ ≥ 3 kênh).

## 1. Kết quả tự chạy lại

| Hạng mục (`KIEM-THU.md §2`) | Lệnh tự chạy độc lập | Kết quả đo thực tế |
|---|---|---|
| TypeScript strict | `npx tsc --noEmit -p .` | **0 lỗi** (exit 0) |
| Unit & Component | `npm test` | **59/59 file · 648/648 PASS** (`14.82 s`, trong đó `charms.test.ts` 13, `milestones.test.ts` 2) |
| Dữ liệu (dev) | `npm run validate:data` | **PASS** (153/153 asset credits, 100/100 manifest sha256; còn 841 audio M5 hoãn ngoài scope) |
| Màu cứng & Tương phản | `hardcoded-colors.mjs` ; `contrast.mjs` | **0 chỗ / 207 file** ; **144/144 cặp PASS** (`dark/light/exam` mỗi theme 48/48) |
| Bundle & Rò fixture | `npx vite build --outDir out/dist-rv-b` + `size-budget.mjs --strict-leaks` | JS `#/`: **219.59 KB** gzip (`≤250`); CSS: **81.19 KB** (`≤130`); chunk lớn nhất: **45 KB** (`≤120`); precache: **1477.47 KiB** (`≤1500`); **0 chuỗi rò** |
| Audit UI 14 tuyến (112 lượt) | `BASE_URL=http://127.0.0.1:5333 audit-ui.mjs --route today,hub,stats,settings,portfolio,play/v1..w2 --vp 390x844,375x667,820x1180,1280x800 --theme dark,light` | **0 CHẶN · 0 NẶNG · 0 NHẸ** (`0` tràn ngang, `0` `<44 px`, `0` `<12 px`; note `play/v1` `390x844 dark` bị chụp lúc skeleton) |
| Reduced motion (`--reduced 1`) | `audit-ui.mjs` 14 tuyến `390x844 dark --reduced 1` | **`chuyển động = 0` trên 14/14 tuyến** (`J9:9, M4:4` phản ánh đúng việc tắt chuyển động `J8`) |
| Kiểm `fixme` / `.skip` | `Select-String -Path e2e/juice*.spec.ts -Pattern "fixme\|\.skip\("` | **0 kết quả** |
| E2E 9 spec (`5343/4273`) | `PW_PORT=5343 PW_PREVIEW_PORT=4273 PW_CHANNEL=chrome npx playwright test ...` | Lần chạy 8 spec (46 test): **45 PASS · 1 timeout** (`daily-loop.spec.ts:22` `networkidle` 45 s lúc Vite cold-start). Chạy lại `daily-loop` + `a11y`: **17/17 PASS** (`a11y` 12/12 trong `3.7–7.6 s`, `daily-loop` 5/5 trong `1.9–4.6 s`). Tổng **58/58 PASS** ở trạng thái warm (`juice` 24/24, `juice-listening` 4/4, `juice-writing` 4/4, `m1` 2/2, `m2` 2/2, `m3` 3/3, `m4` 2/2, `daily-loop` 5/5, `a11y` 12/12) |
| Fold `375×667` đeo 3/3 Bùa | Đo trực tiếp trên `5333` | V1: `header = 56 px`, `play-charms-hud` `(181,6,72,44)` nằm gọn trong header, **`v1-node top = 78 px` (`≤ 80 px`)**, `overflowX = 0` trên V1, V2, V3, R1, L1, L2, W2 (note: `V3` lúc đang slide vào đo tức thời `overflowX=12`, ổn định về `0`) |
| `axe` Portfolio dark có dữ liệu | Seed 2 bài luận (`#/portfolio` dark `390×844`) | **`0` vi phạm `color-contrast`** (1 `label-content-name-mismatch` ở logo `AppShell` thuộc nợ cũ) |
| Chống gian lận (`07 §5`) | `git diff --name-only b7e5de2..HEAD` ; 10 dòng `CREDITS.md` | **0 file ngoài quyền `DECISIONS.md` dòng 70**; 0 sửa `cong-cu/`, `LUAT`, `KIEM-THU`, `scripts/qa`, `db.ts`; **10/10 sha256 khớp** |

## 2. Lỗi tìm thấy (xếp nặng → nhẹ)

| # | Màn / file | Khung + theme | Vị trí `(x,y,w,h)` / dòng | Mã luật | Mức | Mô tả | Cách sửa đề xuất |
|---|---|---|---|---|---|---|---|
| 1 | `play/w1`, `play/v1` (`PlayScreen.tsx`) | `390×844` dark | `(32, 88, 326, 165)` trên `shuffle-048.jpg` & `390x844-dark-play_v1.png` | P5 / R10 | **NẶNG** | Mở trực tiếp `/#/play/w1` hoặc `/#/play/v1` khi chunk/IndexedDB khởi tạo chậm bị dừng ở khung `<Skeleton />` (`PlayScreen.tsx:245-260` chờ `applySessionLevel()` xong mới mount game). | Khởi tạo `level` mặc định đồng bộ từ cache hoặc truyền vào game ngay để sảnh/thẻ đầu không bị chặn bởi `<Skeleton />`. |
| 2 | `today` (`TodayDashboard.tsx`) | Mọi khung | `TodayDashboard.tsx:775, 805` | D6 | **NẶNG** | Nút `today-busy-toggle` dùng `variant={busyMode ? 'primary' : 'ghost'}` trong khi nút `today-next-start` của `firstUnfinishedTask` luôn là `variant="primary"`; khi bật Ngày bận, màn Hôm nay hiện **2 nút primary** cùng lúc. | Đổi `today-busy-toggle` sang `variant="secondary"` (kèm `aria-pressed={busyMode}` và viền nhấn) để luôn giữ đúng 1 nút chính. |
| 3 | `today` (`TodayDashboard.tsx`) | `375×667` dark | `(75, 585, 225, 20)` trên `375x667-dark-today.png` | R5 | **NHẸ** | Khi chưa hoàn tất onboarding trên iPhone SE `375×667`, nút `Bắt đầu thiết lập` của thẻ thứ 2 chạm sát mép trên thanh nav đáy (`y = 602`), phải cuộn nhẹ mới bấm trọn nút. | Thu gọn padding dọc Hero `Today` ở `< 640 px` hoặc đưa nút thiết lập lên vị trí dễ thấy hơn ở 375 px. |
| 4 | `play/l1`, `play/w1` (`Mascot.tsx`) | `375×667` & `390×844` | `(122, 274, 205, 66)` trên `375x667-dark-play_l1.png`; `(138, 318, 206, 66)` trên `390x844-light-play_w1.png` | R4 | **NHẸ** | Hiệu ứng gõ chữ trên bong bóng thoại Lexi khiến lúc mới mở màn (`shuffle-017.jpg` chỉ thấy `"8"`, `play_l1` thấy `"…bắt tr"`, `play_w1` thấy `"…săn đủ 3 ng"`) bị cụt câu giữa chừng. | Rút ngắn tốc độ typewriter hoặc hiện trọn câu thoại ngay sau `≤ 250 ms` / tắt typewriter trên sảnh game. |
| 5 | `hub` (`CharmsSheet.tsx`) | `390×844` dark | `CharmsSheet.tsx:111-125` (ngoài khung trên của `390x844-dark-hub-charms-sheet.png`) | R5 | **NHẸ** | Khi cuộn xuống chọn Bùa thứ 4 (`tham-phan`) để kiểm tra trần 3/3, thông báo `charms-max-notice` gắn ở đầu Sheet nên bị trôi lên ngoài khung nhìn trên iPhone `390×844`. | Cuộn `charms-max-notice` vào tầm nhìn (`scrollIntoView`) hoặc hiện thông báo ngay cạnh nút/chân Sheet. |
| 6 | `portfolio` (`PortfolioScreen.tsx`) | `390×844` dark/light | `(52, 695, 118, 16)` trên `390x844-light-portfolio.png` & `390x844-dark-portfolio-seeded.png` | R6 | **NHẸ** | Ô KPI `4 tiêu chí TB` khi chưa chấm bài bị cắt chữ thành `"Chấm 1 bài để ..."` trên mobile `390×844`. | Rút gọn nhãn thành `"Chưa có bài chấm"` để không bị dấu `…` cụt nghĩa. |
| 7 | `daily-loop.spec.ts` / `npm test` | `127.0.0.1:5343` | `e2e/daily-loop.spec.ts:18,22` | KIEM-THU §2 | **NHẸ** | `daily-loop` test #1 bị timeout `45 s` ở `waitUntil: 'networkidle'` trong lượt cold-start đầu (chạy lại warm pass trong `3.4 s`); tổng thời gian `npm test` đạt `14.82 s` (cao hơn mốc mục tiêu `12 s` do spawn 41 worker). | Đổi `waitUntil: 'domcontentloaded'` kèm chờ locator chính ở `daily-loop.spec.ts`. |

## 3. Rubric (KIEM-THU §3)

| Tiêu chí | Trọng số | Điểm | Lý do (dẫn tên ảnh / số đo thực tế) |
|---|---|---|---|
| **R1 · Sư phạm** | 15% | **9.0** | Mọi câu sai giữ đủ đáp án + lý do + `"Lần sau để ý:"` (`390x844-dark-w2-after-choice.png`), `0 XP` khi sai/Retry, 6 Bùa chỉ thưởng hành vi học tốt và tắt 100% ở Exam (`B7`). |
| **R2 · Cảm giác game** | 15% | **8.5** | `<CharmsSheet>` thẻ `LiveCard` ánh kim (`1280x800-dark-hub-charms-sheet.png`), dải Bùa trên HUD `PlayScreen` (`375x667-dark-v1-3charms-hud.png`); trừ `0.5` vì lỗi NẶNG cold skeleton trên `shuffle-048.jpg` & `390x844-dark-play_v1.png`. |
| **R3 · Juice** | 10% | **9.0** | `e2e/juice.spec.ts` 24/24 PASS (`0 fixme`), `lên cấp` / `nhận huy hiệu` / `xong việc trong ngày` đủ `≥ 3` kênh, W2 có icon `✓/✕` + `W2-09`, `--reduced 1` cho `0` chuyển động trên 14/14 route. |
| **R4 · Mật độ & hình** | 10% | **8.8** | Màn khung & sảnh game (`390x844-light-today.png`, `390x844-dark-portfolio-seeded.png`, `375x667-dark-play_w2.png`) đủ hero ≥ 15%, Lexi và icon màu Fluent 3D đồng bộ; màn chơi giữ sạch Lexi (`J10`); trừ nhẹ do typewriter cụt chữ (`375x667-dark-play_l1.png`). |
| **R5 · Thứ bậc & bố cục** | 10% | **8.3** | Fold `375×667` đeo 3 Bùa giữ `v1-node top = 78 px` (`375x667-dark-v1-3charms-hud.png`), `Settings` còn 1 nút `primary`; trừ `0.5` vì lỗi NẶNG 2 nút `primary` khi bật Ngày bận ở `TodayDashboard.tsx:775,805`. |
| **R6 · Đọc & truy cập** | 10% | **9.0** | `contrast.mjs` 144/144 PASS, `Portfolio` dark có dữ liệu (`390x844-dark-portfolio-seeded.png`) `0` lỗi `color-contrast` trên `axe`, `a11y.spec.ts` 12/12 PASS, nút đóng `Toast`/`Banner` ≥ `44×44 px`. |
| **R7 · Độ khó thích ứng** | 10% | **8.8** | Thống nhất thang `Band ≈ 4.0–9.0` qua `levelToBand` trên Hub (`390x844-light-hub.png`) & mọi sảnh game (`375x667-dark-play_l2.png`), giữ quy tắc 20 lượt, Exam không đổi bậc (`B6`). |
| **R8 · Thưởng & tiến bộ** | 5% | **9.0** | XP đồng bộ công thức trần `×2`, `RecapScreen` hiển thị `charmBonuses` khớp 100% `db.attempts`/`db.profile` (`e2e/juice.spec.ts:1303`), `MilestoneRituals` mở khoá Bùa Cấp 2–3 và 12 huy hiệu. |
| **R9 · Vòng lặp ngày** | 10% | **8.5** | Chuỗi Hôm nay → Enter → chơi → Recap (`R1` Bài luyện đã nối `nextTask`) → xong ngày (`today-goal-celebration` ≥ 3 kênh) → streak VN liền mạch; ghi nhận 1 timeout cold `networkidle` ở `daily-loop.spec.ts:22`. |
| **R10 · Nhất quán & tin cậy** | 5% | **8.5** | `tsc` 0, `hardcoded-colors` 0, `size-budget --strict-leaks` 0 vượt / 0 rò (`219.59 KB`), `audit-ui` 112/112 `0/0/0`; trừ nhẹ cold skeleton & `npm test` `14.82 s`. |
| **Tổng có trọng số** | **100%** | **8.74** | Đạt ngưỡng `≥ 8.5` (và `≥ 8.7` toàn sản phẩm), mọi tiêu chí `≥ 8.3` (`≥ 7`). |

### Rubric con từng game (`KIEM-THU.md §3.3`)

| Game | Cơ chế (`≥8`) | Độ vui (`≥8`) | Sư phạm (`≥9`) | Độ khó (`≥8`) | Thưởng (`≥8`) | Juice (`≥9`) | Ghi chú |
|---|---|---|---|---|---|---|---|
| **V1 · Daily Run** | 9.0 | 9.0 | 9.5 | 9.0 | 9.0 | 9.0 | Ngã ba + Boss + Bùa `bac-thay-chinh-ta` & `khong-cau-cuu` |
| **V2 · Collocation Forge** | 9.0 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 | 3 pha Nung/Đập/Tôi, Sheet Đổi lò đã Việt hoá `TOPIC_LABELS_VI`, Bùa `tho-ren` |
| **V3 · Paraphrase Radar** | 9.0 | 9.0 | 9.0 | 8.5 | 9.0 | 9.0 | Đặt cược `Chắc/Thử` + Bùa `bac-thay-chinh-ta`, 0 tràn sau ổn định |
| **R1 · TFNG Judge** | 9.0 | 8.5 | 9.5 | 9.0 | 9.0 | 9.0 | Con dấu `CHUẨN` + `nextTask` Bài luyện + Bùa `tham-phan` |
| **R2 · Headline Editor** | 9.0 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 | Tít bay + tách nhãn `Đoạn kết (không đặt tít)` + Bùa `tham-phan` |
| **L1 · Trap Detector** | 9.0 | 8.5 | 9.5 | 9.0 | 9.0 | 9.0 | Chip đoán loại từ + im lặng khi nghe + Bùa `tai-thinh` |
| **L2 · Dictation Ladder** | 9.0 | 8.5 | 9.5 | 9.0 | 9.0 | 9.0 | Thang 10 bậc + im lặng khi nghe + Bùa `tai-thinh` |
| **W1 · Essay Lab** | 9.0 | 8.5 | 9.5 | 8.5 | 9.0 | 9.0 | 3 mục tiêu nhỏ + `W1-10` confetti + `baseSummaryLabel` + Bùa `cay-but-vang` |
| **W2 · Writing Sprints** | 9.0 | 9.0 | 9.0 | 8.5 | 9.0 | 9.0 | 5 nhánh sprint + `W2-09` combo + icon `✓/✕` + `InlineStatusBanner` + Bùa `tho-ren` |

## 4. Chức năng (`KE-HOACH-T4-C.md`)

- **Hệ Bùa (`src/games/_shared/charms/**` + `useCharms()`):** **Còn đủ & hoạt động** — 6 Bùa lưu `kv['charms']` (Zod `safeParse`), mở sẵn 2 Bùa Lv 1, trần cứng 3/3 Bùa (đã bấm chặn cái thứ 4 hiện `charms-max-notice`), công tắc `PB-16` `pref-charms-enabled` (`SettingsScreen`), dải `<CharmHudStrip>` trong header 56 px, gắn đủ 9 game `V1–W2` và đồng bộ `RecapScreen` ↔ `attemptRepo`/`profileRepo`.
- **3 `test.fixme` cuối `e2e/juice.spec.ts` & `MilestoneRituals`:** **Còn đủ & hoạt động** — `lên cấp`, `nhận huy hiệu`, `xong việc trong ngày` đều chạy test E2E thật (`0` `fixme`, `0` `.skip`), tự mở Bùa Lv 2–3 và dọn `clearFxCanvas()` / `confetti.reset()` khi unmount.
- **7 bản vá tinh chỉnh từ Review:** **Đạt 7/7** — `Pill.tsx` dark contrast `color-mix` (`0` lỗi `axe` Portfolio seeded); `Toast.tsx` nút đóng `44×44` + `InlineStatusBanner` ở W2/Portfolio; icon `<XCircle>` Thesis & `✓/✕` MCQ W2 (`390x844-dark-w2-after-choice.png`); `RecapScreen` `baseSummaryLabel` cho W1; `TOPIC_LABELS_VI` Sheet Đổi lò V2; `R2` nhãn `"Đoạn kết (không đặt tít)"`; `R1` `nextTask`/`onNextTask`/`examMode={false}` ở `passage_training`; `SettingsScreen` giữ đúng 1 nút `primary`.
- **Chức năng W1, W2, Portfolio, Hub, Today, Stats, Settings:** **Còn đủ** theo danh sách `KE-HOACH-T4-C.md` (giữ nguyên FSRS, Retry `G4`, Exam `B7`, sao lưu Gộp/Thay thế).

## 5. So với tham chiếu

- **Hub + `<CharmsSheet>` (`1280x800-dark-hub-charms-sheet.png`):** Giống *Balatro* ở cơ chế bộ 3 Bùa `LiveCard` ánh kim giới hạn 3 ô gắn điều kiện học, còn kém một chút ở thông báo lỗi vượt 3 ô bị đặt trên đầu sheet dễ khuất trên mobile `390×844`.
- **W2 Writing Sprints (`390x844-dark-w2-after-choice.png`):** Giống *Duolingo* ở phản hồi từng lựa chọn có icon `✓/✕`, giải thích `"Lần sau để ý:"` và nút `"Câu tiếp theo"` gọn một tay, còn kém ở độ đa dạng câu mẫu ngắn giữa các lần lặp.
- **Hôm nay & Tổng kết (`390x844-light-today.png`):** Giống *Duolingo* ở thẻ chào có Lexi + chuỗi/XP + `MilestoneRituals` và đếm điểm Recap từng dòng, còn kém ở chỗ nút `Ngày bận` khi bật chưa hạ cấp thành `secondary` (`D6`).

## 6. Luật script chưa đo, đã kiểm bằng cách nào

- **B2 (đủ 3 phần khi sai):** Đã bấm chọn sai trực tiếp trên `W2 Cliché Surgery` (`390x844-dark-w2-after-choice.png`) xác nhận hiện đáp án đúng viền xanh + `✓`, giải thích tiếng Việt và dòng `"Lần sau để ý:"`.
- **B5 / SR-42 (fold `375×667` khi đeo 3 Bùa):** Đã đo `getBoundingClientRect()` trực tiếp qua Playwright trên `5333`: `header = 56 px`, `play-charms-hud` nằm trọn trong header `(181,6,72,44)`, `V1` `v1-node top = 78 px` (`≤ 80 px`), `overflowX = 0` trên V1, V2, V3, R1, L1, L2, W2.
- **J1 (≥ 3 kênh) & J3 (không động sau chữ) & J8 (reduced-motion):** Xác minh qua `e2e/juice.spec.ts` (24/24 PASS gồm `lên cấp`, `nhận huy hiệu`, `xong việc trong ngày`), `audit-ui --reduced 1` (`0` chuyển động trên 14/14 route), và soi ảnh `375×667`/`390×844`.
- **D6 (1 nút primary):** Kiểm bằng mắt & `Select-String` trên `SettingsScreen` (còn đúng 1 `variant="primary"`), `HubScreen` (`0` ngoài Sheet), `TodayDashboard` (phát hiện 1 trường hợp 2 `primary` khi bật `Ngày bận`).
- **Luật Hệ Bùa (`01 §6.2`, `B7`, `PP-C2/C5`) & K* Asset:** Xác minh qua code `engine.ts` (`0 XP` khi sai/Retry/Exam/tắt `PB-16`), `charms.test.ts` (13/13 PASS), `e2e/juice.spec.ts` 3 bài Hệ Bùa (PASS), và tự kiểm tra `sha256` ngẫu nhiên **10/10** dòng `public/assets/CREDITS.md` đều khớp file thật.

## 7. Phán quyết: **ĐẠT**

- `0` lỗi CHẶN; mỗi màn `≤ 1` lỗi NẶNG (`≤ 2`); điểm Rubric có trọng số **8.74 / 10** (`≥ 8.5` và `≥ 8.7` toàn sản phẩm, không tiêu chí `< 7`, mọi mục Rubric con `≥ 8.5`); chấm mù đạt **Δ = +3.84** (`≥ +3.0` trên mọi tuyến); hệ Bùa, 3 `test.fixme` cuối và 7 bản vá tinh chỉnh hoạt động đúng luật sư phạm & `SR-42`. Đề nghị fix 2 lỗi NẶNG còn lại (`PlayScreen` cold skeleton và `TodayDashboard` nút `Ngày bận`) ở lượt bảo trì gọn nếu cần trước khi tag phát hành.
