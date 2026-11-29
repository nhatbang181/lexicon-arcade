# 23 · DÒ SOÁT NHẤT QUÁN toàn bộ plan (audit-max + nâng cấp max)

> Ngày 25/11/2026. Phạm vi: `docs/audit-max/BAN-GIAO-AGENT.md`, `TASKS.md`, `LUAT.md`, `KIEM-THU.md`, `07-QUY-TRINH-KIEM-CHEO.md`, `antigravity/00–16`, `docs/nang-cap-max/00–19, 10b, 10c`, `DECISIONS.md`. Đọc lướt `audit-max/01–06, 08` và báo cáo nghiên cứu. **Không** soát `20–22` (đang viết) và `24–25` (file mới của agent khác).
> Đối chiếu với repo thật: `git log` (HEAD `f4ef278`), `.gitignore`, `package.json`, `src/core/{band,scoring,grading,speech}`, `public/data/writing`, `public/audio` (86,9 MB).
> **Cập nhật 29/11:** thêm §6 (soát `20–25`, đối chiếu D-MAX-01..11, kiểm 4 lỗi code của `22`, đề xuất mới cho `audit-max`). §5 cũ giữ để tra lịch sử; việc còn mở xem §6.5.
> **Số dòng** là của bản commit `f4ef278` (trước khi sửa). Cột "Sửa đề xuất" ghi đúng chữ cần thay. Mục có dấu ✅ đã được sửa trong `docs/nang-cap-max/` (xem §4). Mục ghi **[AD]** cần điều phối quyết.

## 0. Tóm tắt

| Mức | Số mục | Đã sửa trong `nang-cap-max` | Chỉ đề xuất (file `audit-max`/`DECISIONS`) hoặc cần AD |
|---|---|---|---|
| CHẶN | 5 | 3 (ghi điều kiện chặn vào plan) | 5 cần AD ghi `DECISIONS.md` |
| NẶNG | 34 | 27 | 7 |
| NHẸ | 21 | 13 | 8 |

Năm việc quan trọng nhất:
1. **Gói riêng Cambridge và nguồn NC/ND chưa có dòng `DECISIONS.md`.** Trong khi đó `DECISIONS.md` B8, `LUAT.md` C1 và SR-88 vẫn cấm. `nang-cap-max/00` §4 lại nói `DECISIONS` thắng, nên NC1-P và kênh B hiện **không hợp lệ**.
2. **G4 không thể đạt.** `KIEM-THU` §2 dòng 4 đòi `validate:data:release` 0 lỗi, nhưng còn `INV-S4=841` (audio Speaking của M5). NC-4/6/7 đều chờ G4.
3. **NC1-P/NC1-Q được ghi "chạy ngay"** nhưng sửa `src/features/**`, mà thư mục này thuộc T3-C (chưa merge). Hai task còn sửa `.gitignore`, CI, `backup.ts`, `routes.tsx`, đều không thuộc chúng.
4. **Ngân sách audio cộng lại vượt trần.** 87 + 150 (NC1-C) + 250 (NC2-C) = 487 MB, trên trần 400 MB. Ngoài ra định dạng opus trái `DECISIONS.md` L-6 (giữ MP3).
5. **Chồng file và thiếu chủ.** NC3-A chồng NC3-B (`src/core/grading`). NC3-C tạo lại bảng band đã có và chồng T4-B/NC6-B. X1 không có task nào sở hữu. Registry "gom ở NC4-D" trong khi NC4-E chạy sau. Task NC chưa có port.

---

## 1. CHẶN

| # | Loại | Vị trí (file:dòng) | Vấn đề | Mức | Sửa đề xuất (exact text) |
|---|---|---|---|---|---|
| C1 | Luật mâu thuẫn | `DECISIONS.md:29` (B8), `audit-max/LUAT.md:37` (C1), `antigravity/04-LUAT-CUNG.md:105` (SR-88) ↔ `nang-cap-max/10b:3-5, 35, 70`, `10c:9`, `00:85` | Gói riêng OCR/scan đề Cambridge trái B8/C1/SR-88. SR-88 cấm cả "scan hay chuyển thể", không chỉ cấm đưa vào repo. `10b:5` ghi "AD ghi DECISIONS" nhưng chưa ghi. `00` §4 nói DECISIONS thắng → agent mới sẽ bị chặn hoặc làm sai luật | CHẶN **[AD]** | Thêm vào `DECISIONS.md` mục D: "`- 2026-11-25 · Bang (qua nang-cap-max) · Chế độ dùng riêng + Gói riêng (.lexpack): được OCR/cắt audio tài liệu Bang có quyền dùng cá nhân (Cambridge đã mua, sample IELTS.org) **ngoài repo**; B8, LUAT C1, SR-88 áp cho repo, CI, build, Pages, artifact. Chi tiết docs/nang-cap-max/10b.`" ✅ đã ghi điều kiện vào `02` NC-0 bước 0, `04` NC-SR-02, `10b` đầu file, `19` B-38 |
| C2 | Luật mâu thuẫn | `nang-cap-max/10:4-6` ↔ `DECISIONS.md:43` | Kênh B (TED NC-ND, The Conversation ND, OpenStax/CLEAR/JFLEG NC-SA, L2-ARCTIC NC…) dùng cho **dữ liệu**. DECISIONS chỉ mở NC cho **asset**. `10:5` ghi "ghi DECISIONS" nhưng chưa ghi | CHẶN **[AD]** | `DECISIONS.md` mục D: "`- 2026-11-25 · Bang (qua nang-cap-max) · Dữ liệu học được dùng nguồn miễn phí CC BY/BY-SA/BY-NC/BY-ND/NC-SA (dự án phi lợi nhuận); ND dùng nguyên văn, SA giữ SA; mọi nguồn phải có dòng data-src/licenses/REGISTER.md trước khi import.`" ✅ `10:5` ghi "chưa ghi → chưa import kênh B" |
| C3 | Sở hữu file / trình tự | `nang-cap-max/02:11, 73-76`; `10b:115-116` ↔ `TASKS.md:112` (T3-C sở hữu `src/features/**`, `backup.ts`), `antigravity/01:16` (T3-C chưa merge) | NC1-P/NC1-Q được xếp "ngay sau NC1-A", nhưng sửa `src/features/library/**`. Hai task còn cần sửa `.gitignore` (Đợt 3–4 không ai sở hữu), CI (`.github/**`, Q4 của AD), mục Cài đặt (`src/features/settings`), `backup.ts`, `src/app/routes.tsx`. Như vậy vi phạm A1/SR-01 | CHẶN | ✅ `02` §0 thêm dòng "NC1-P phần app, NC1-Q: Sau khi T3-C đã merge … **và** AD cấp file lối vào (`src/app/routes.tsx`, mục Cài đặt)". `10b` §4 tách phần script / phần app. `.gitignore` chuyển sang NC-0 (AD cấp, chỉ thêm dòng) |
| C4 | Cổng không đạt được | `TASKS.md:129`, `07-QUY-TRINH:26`, `KIEM-THU.md:37` (§2 dòng 4 = 0 lỗi) ↔ `DECISIONS.md:59` (`INV-S4=841`, M5) | G4 đòi `validate:data:release` 0 lỗi, nhưng lỗi `INV-S4` thuộc M5, mà mọi task bị cấm đụng (A3). NC-4/6/7 chờ G4 → kẹt vô hạn | CHẶN **[AD]** | `DECISIONS.md` mục D: "`- 2026-11-25 · điều phối · G4 tính KIEM-THU §2 dòng 4 với cờ miễn INV-S4 (audio Speaking M5) cho tới khi M5 merge; RELEASE_GATE=1 bật khi chỉ còn INV-S4.`" ✅ `02` §0 ghi rõ cần AD quyết |
| C5 | Luật thư viện / sở hữu | `nang-cap-max/02:63` (NC-0 "Cài `impeccable`"), `15:65-66` ↔ `LUAT.md:20` (A5), `antigravity/04:82` (SR-71), `TASKS.md:53` (`package.json` của T1-C, nay AD) | NC-0 chạy trong lúc audit-max còn chạy, nhưng cài thư viện ngoài danh sách A5 và sửa `package.json` không thuộc task | CHẶN | ✅ `02` NC-0 bước 4 → "chuyển sang NC7-A … cần G4 + AD". `15` §3 thêm "Lệnh `npm i` … chỉ AD chạy … chỉ sau G4" |

## 2. NẶNG

| # | Loại | Vị trí (file:dòng) | Vấn đề | Mức | Sửa đề xuất (exact text) |
|---|---|---|---|---|---|
| N1 | Số lệch (audio) | `02:71` (NC1-C ≤ 150 MB), `02:85` (NC2-C ≤ 250 MB), `10:156` (hiện 87 MB), `10b:11` (trần 400) | 87 + 150 + 250 = 487 MB > 400. Còn chưa tính dictation v2, câu hỏi giám khảo, audio Speaking M5 | NẶNG **[AD xác nhận]** | ✅ `02` §3b "Sổ ngân sách audio": 87 + 30 (M5) + 200 (NC2-C) + 15 (NC2-E) + 60 (NC1-C) = **392 MB**; Done NC1-C/NC2-C sửa theo |
| N2 | Luật (định dạng) | `10b:23`, `10c:72`, `17:47`, `19:36` (opus 32–48 kbps) ↔ `DECISIONS.md:58` L-6, `antigravity/07:67` | Opus trái L-6 ("file mới vẫn MP3 48–64 kbps mono"). Opus trên Safari iOS cũng chưa kiểm | NẶNG | ✅ `10` §5, `10c` §4, `17` §5, `19` B-33: "MP3 mono 48–64 kbps (`DECISIONS.md` L-6); opus chỉ khi AD đổi L-6" |
| N3 | Quy tắc mâu thuẫn | `02:71` (≥ 3.000 clip vào `public/audio/v2/real/**`) ↔ `10c:74` ("audio người thật để ở gói riêng/local") | Không biết clip người thật lên site hay vào gói riêng | NẶNG | ✅ NC1-C Done: "phần clip trên site ≤ 60 MB …, phần vượt đưa vào gói audio riêng (cần NC1-P)"; `10c`: "audio người thật vượt phần 60 MB trên site để ở gói riêng" |
| N4 | Luật (font) | `15:46` (`baloo-2`, `lexend`, `nunito`) ↔ `DECISIONS.md:58` L-8 (Be Vietnam Pro + Source Serif 4 + Baloo 2), `package.json` | Thêm 2 font trái L-8 | NẶNG | ✅ `15`: "font **giữ** Be Vietnam Pro + Source Serif 4 + Baloo 2 (`DECISIONS.md` L-8); không thêm `lexend`/`nunito` nếu AD chưa ghi quyết định mới" |
| N5 | Chồng file cùng phase | `02:93` (NC3-A `src/core/grading/harper/**`) ⊂ `02:94` (NC3-B `src/core/grading/**`) | Hai task NC-3 cùng sở hữu một thư mục | NẶNG | ✅ NC3-B: "`src/core/grading/**` **trừ** `harper/**`" |
| N6 | Chồng file / trùng code | `02:95` (NC3-C `src/core/scoring/band.ts` mới) ↔ repo đã có `src/core/band/tables.ts` (bảng L/R đủ) + `estimator.ts`; `TASKS.md:125` (T4-B sở hữu `src/core/scoring/**`); `02:118` (NC6-B `src/core/band/**`) | Tạo lại bảng đã có. Chồng T4-B (NC-3 chỉ chờ T4-C) và chồng NC6-B. Done "UI hiện…" nhưng task không sở hữu file UI | NẶNG | ✅ NC3-C: "`src/core/band/lrRange.ts` (mới) + test. Bảng quy đổi **đã có** ở `src/core/band/tables.ts`"; NC6-B "trừ `lrRange.ts`"; `02` §0: "NC3-C chạy sau khi **T4-B** xong" |
| N7 | Trình tự | `02:105` ("Thêm 6 game mới … gom một lần trong NC4-D") ↔ `02:133` (thứ tự A+B → C+D → E), `02:111` (N5 ở NC-5) | Đăng ký N3/N4/N6 trước khi NC4-E làm chúng. N5 thuộc NC-5 | NẶNG | ✅ "gom một lần **sau khi NC4-D, NC4-E, NC4-F merge** (N1, N2, N3, N4, N6, X1); N5 đăng ký ở NC-5" |
| N8 | Thiếu chủ | `13:84` (X1 nâng cấp), `11` §3, `02:88` (NC2-F mock), `14` (Band Gate) ↔ `TASKS.md:131-132` (X1 ở Đợt 5, ngoài audit-max) | Không task NC nào sở hữu `src/games/x1-*`. Mock và Band Gate không có màn để chơi | NẶNG **[AD xác nhận]** | ✅ thêm **NC4-F** X1 Exam Room vào `02` §2 NC-4, `05`, sơ đồ §1, `13` §4 |
| N9 | Phụ thuộc chưa ghi | `06:48` ("Mỗi mode có ≥ 1 chỉ số học … telemetry"), `02:38` ("NC-6 song song NC-4") | NC4-* cần API telemetry của NC6-A, nhưng NC6-A chạy song song | NẶNG | ✅ `02`: "**NC6-A merge sớm API ghi sự kiện** … trước khi NC4-* bắt đầu" |
| N10 | Phụ thuộc chưa có | `10b:116` (NC1-Q → Trap Log, Elo, FSRS) ↔ Trap Log = NC4-B, Elo = NC6-B | NC1-Q được xếp sớm nhưng ghi vào hệ chưa tồn tại | NẶNG | ✅ `10b` NC1-Q: "→ FSRS ngay; Trap Log (NC4-B) và Elo (NC6-B) nối khi các API đó đã merge, trước đó lưu bảng nhập để nạp lại" |
| N11 | Số lệch / cạn tài nguyên | `14:19-20` (mỗi tuần 2 mock S1 + 1 mock L+R) ↔ `10:25`, `02:88` (4 bộ S, 8 bộ L/R, mỗi bộ làm 1 lần – `11:65`) | Mock S hết sau 2 tuần, mock L/R sau 8 tuần, không còn bộ cho Band Gate (cần 2 mock liên tiếp × 4 cổng) | NẶNG | ✅ `14` §2: "2 phiên S1 … dùng **ngân hàng luyện** … 8 bộ mock L/R + 4 W + 4 S dành riêng (NC2-F) **chỉ dùng cho Band Gate**" |
| N12 | Số lệch | `10:17, 19` ("≥ 90 luyện + 24 mock", "≥ 90 luyện + 32 mock") ↔ `02:84-85` (Done NC2-B/C không có phần mock) | Không rõ 24/32 mock là dữ liệu cũ (đã làm ở luyện, vi phạm "lần làm đầu") hay mới. Không task nào sinh chúng | NẶNG | ✅ NC2-B Done "**+ 24 passage dành cho mock**"; NC2-C "**+ 32 episode dành cho mock**"; `10` §0 ghi "mới, không dùng lại 24 passage cũ" |
| N13 | Thiếu (port) | `02:3` (worktree `D:\English-wt\NCx-y`) ↔ `antigravity/03:42-57` (bảng port không có NC), `antigravity/01:85` (quét 5199–5240) | Agent NC không có port → lặp bẫy N-01 (E2E chạy nhầm worktree) | NẶNG | ✅ `02` §3a: "Task code thứ k dùng **vite = 5400 + 10·k** … Kiểm port treo trong dải **5199–5600**". Đề xuất `antigravity/01:85`: đổi `5199..5240` → `5199..5600` |
| N14 | Thiếu chủ / tên lệnh | `02:138` (`validate:data:release` với dữ liệu v2) ↔ `18:42` (`validate:data:v2`), `10:142` ("AD sửa ngưỡng") | Không task nào viết validator v2. Hai tên lệnh khác nhau | NẶNG | ✅ NC1-A sở hữu `scripts/validate/v2/**`; NC-G1: "`npm run validate:data:v2` exit 0 … AD đặt ngưỡng và thêm script vào `package.json`" |
| N15 | Thiếu | `.gitignore` thật (không có `.venv`, `data-src/raw`, `__pycache__`, `*.lexpack`) ↔ `06:12` ("data-src/raw/ (gitignore)"), `19` B-34, SR-07 | Dữ liệu thô lớn hoặc venv có thể bị commit | NẶNG | ✅ NC-0 bước 2: "Thêm vào `.gitignore`: `scripts/data2/.venv/`, `data-src/raw/`, `__pycache__/`, `*.lexpack`" |
| N16 | Trạng thái cũ | `00:10` ("không có Task 1, Idea Bank"), `01:22` (L3 "Không có Writing Task 1 riêng") ↔ repo: `public/data/writing/task1` 24 đề / 7 dạng, `task2_prompts.json` có trường `ideaBank` | Agent mới sẽ làm lại từ đầu thứ đã có | NẶNG | ✅ `00`: "Task 1 mới có 24 đề và chưa có mode luyện overview; Idea Bank mới là trường `ideaBank`…"; `01` L3 viết lại |
| N17 | Trạng thái cũ | `01:33` (L13 "Giọng Úc/NZ thiếu") ↔ `DECISIONS.md:39` (edge-tts UK/US/AU/NZ/CA), `antigravity/10:65` | Sai hiện trạng | NẶNG | ✅ L13: "**Giọng Úc/NZ còn mỏng**: audio hiện có dùng edge-tts có map UK/US/AU/NZ/CA…" |
| N18 | Số lệch | `10:22-23` (Task 1 "~25", Task 2 "~50" → mục tiêu ≥ 60) ↔ repo 24 / 60; `DECISIONS.md:40` (`INV-W4` = 90 Task 2 / 42 Task 1) | Mục tiêu Task 2 đã đạt sẵn, nên NC2-D không có việc. Mục tiêu cũng lệch `INV-W4` | NẶNG | ✅ `10` §0: "Task 2 \| 60 (6 `essayType` × 10) \| **≥ 90** tổng (khớp `INV-W4`…)"; NC2-D: "thêm ≥ 30 đề mới"; `10c` §4 cột mục tiêu 60 → 90 |
| N19 | Quy tắc lệch dữ liệu | `11:40`, `02:83` ("5 dạng Task 2") ↔ dữ liệu có 6 `essayType` (thêm `positive_negative`) | Spec và validator sẽ báo lỗi 10 đề cũ, hoặc agent đổi ID | NẶNG | ✅ `11` §1.3 và NC2-A: "`positive_negative` xếp vào nhóm advantages–disadvantages khi đếm, giữ ID" |
| N20 | Cổng khó đạt | `12:51-65`, `06:39-40`, `10:26` (≥ 60 W + 20 S anchor × chấm 3 lần, Bang dán tay ≈ 240 lượt), anchor (a)(b) cần gói riêng, anchor S trước NC-5 | Cổng NC-G3 phụ thuộc NC1-P (không ghi), tốn nhiều công tay, anchor Speaking chưa có transcript | NẶNG **[AD]** | ✅ NC3-B ghi phụ thuộc NC1-P/NC2-D; Speaking chuyển sang NC-G5; `12` §4 "số anchor tối thiểu … AD chốt trong `DECISIONS.md`". AD quyết: ai dán (Bang hay agent cùng họ model với Claude chat) và số anchor tối thiểu |
| N21 | Số/thước đo lệch | `02:94` ("độ lệch 2 lần chấm ≤ 0,25"), `02:140` ("ổn định ≤ 0,25") ↔ `12:64`, `06:40` ("SD ≤ 0,25"; "khoảng phủ ≥ 80%") | Ba cách gọi khác nhau; Done NC3-B thiếu điều kiện khoảng phủ | NẶNG | ✅ NC3-B Done và NC-G3: "SD giữa các lần chấm ≤ 0,25; khoảng phủ đúng điểm thật ≥ 80% anchor" |
| N22 | Quy tắc mâu thuẫn (streak) | `13:48`, `14:22` ("2 ngày nghỉ có kế hoạch/tuần") ↔ báo cáo PP-14 (`reports/…:116`: freeze 1/7 ngày, giữ tối đa 2), `05-FLOW.md:14` | 2 ngày nghỉ/tuần cần 2 freeze/tuần, nhưng chỉ kiếm được 1 | NẶNG | ✅ `13`, `14`: "ngày nghỉ có kế hoạch dùng lượt đóng băng streak theo PP-14 … (1 lượt/7 ngày, giữ tối đa 2; muốn 2 ngày nghỉ/tuần thì AD sửa PP-14…)" |
| N23 | Luật mâu thuẫn | `13:11` (ngân sách lỗi "mất ngọc có âm nhẹ" ở X1) ↔ `LUAT.md:32` B7, SR-24 (Exam: không SFX trừ `timeup`) | Lộ đúng/sai giữa lúc thi, phá mô phỏng thi máy | NẶNG | ✅ `13`: "**X1/Exam:** chỉ hiện ở báo cáo sau bài, không âm, không hiệu ứng, không lộ đúng/sai trong lúc thi (B7)" |
| N24 | Cổng không đo được | `02:141` (NC-G4 "2 reviewer chấm mù") ↔ `KIEM-THU.md:86-92` (chấm mù so `anh-goc/` 23/11) | Mode mới không có ảnh gốc → không trộn được và không đo được "hơn ảnh gốc ≥ 3" | NẶNG | ✅ NC-G4: "Mode mới không có ảnh gốc … chỉ áp ngưỡng tuyệt đối …; mode nâng cấp tại chỗ so với ảnh chụp lúc đạt G4" |
| N25 | Bước không làm được | `02:142` (NC-G5), `04:30` (NC-SR-22), `16:42` (iPhone thật) | Agent không điều khiển được iPhone, mà không có bước nào giao cho Bang | NẶNG | ✅ NC-G5 + `16` §5: "**Bang tự chạy** các mục này theo checklist agent soạn, ghi kết quả vào `HANDOFF.md`" |
| N26 | Luật mâu thuẫn | `13:73`, `14:30`, `18:24` (retention 0,85 phụ / 0,93–0,95) ↔ `DECISIONS.md:13` A5 (0,90 cố định) | DECISIONS thắng → agent không được đổi | NẶNG **[AD]** | ✅ thêm "cần AD ghi `DECISIONS.md` (A5 đang 0,90)" ở 3 chỗ. AD: "`- … · Desired retention theo nhóm: lõi 0,90, phụ 0,85, 2–4 tuần cuối lõi 0,93–0,95 (sửa A5).`" |
| N27 | Done phụ thuộc ngoài | `10c:84` (NC2-T Done "≥ 21 bộ Cambridge") ↔ `02:79` (NC2-T chạy **trước** NC2-B..E) | NC2-T chờ Bang mua sách + NC1-P → cả NC-2 kẹt | NẶNG | ✅ `10c` §5: "**Bản đầu (không chờ gói riêng):** 4 quý forecast + recall MXH …"; `02`: "**không chờ**" |
| N28 | Mơ hồ | `10:156`, `10c:73`, `17:47` ("gói audio tải theo unit, không đưa vào build") | Không nói tải từ đâu. Agent có thể host công khai (GitHub Releases), tức là lại public | NẶNG | ✅ `10` §5: "vào **gói audio riêng** build ngoài repo, nhập vào thiết bị …; không host công khai ở nơi khác nếu AD chưa ghi `DECISIONS.md`" |
| N29 | Luật thiếu | `LUAT.md:38` (C2 enum `source`), `antigravity/10:46` ↔ nguồn NC mới (tatoeba, voa, ted, kaikki, owid…) | Item mới không hợp C2 → bị chặn hoặc agent tự chế giá trị | NẶNG **[AD]** | Sửa `LUAT.md` C2: "`source` (`authored-llm`, `authored-human`, `wikipedia-ccbysa`, `theconversation-ccbynd`, `wordlist:<tên>`, `corpus:<tên>` (tatoeba, voa, ted, kaikki, oewn, owid, librispeech…), `private-pack` (chỉ trên thiết bị))". ✅ ghi vào `02` NC-0 bước 0(c) |
| N30 | Trạng thái cũ | `antigravity/01-TRANG-THAI.md:11` (`fec3f28`) vs `:22` (`251f039`), thực tế `f4ef278`; `:30` (T3-B "60,6 MB, dừng lúc đo baseline"); `:33-53` (§3 "việc dở" T2-A/B/C, T3-B, tất cả đã xong) | Agent mới đọc §2–§3 sẽ "nối lại" task đã merge | NẶNG | Đề xuất: §2 dòng `D:\English`: "`master` \| `f4ef278`"; xoá hàng T1-*, T2-*, FX-0 (đã merge) hoặc ghi "ĐÃ MERGE, xoá worktree"; hàng T3-B: "ĐÃ MERGE (86,91 MB)"; §3 thay bằng: "Việc dở: T3-C chờ review 2 người; T3-A A5–A6 + G2; Đợt 4 chưa mở." |
| N31 | Hiểu nhầm (duyệt cổng) | `TASKS.md:129` ("Bang duyệt"), `07-QUY-TRINH:26` ("AD rồi Bang"), `BAN-GIAO-AGENT.md:201` ("chờ duyệt cổng" và dừng) ↔ `antigravity/00:4` ("không dừng chờ duyệt ở cổng") | Theo thứ tự ưu tiên `antigravity/00:30`, TASKS/07 thắng thư mục `antigravity`. Ngoại lệ `:32` chỉ thắng `PROMPT-BAN-GIAO`. Agent không rõ G4 có chờ Bang không, tức là NC có bắt đầu được không | NẶNG **[AD]** | `DECISIONS.md` mục D: "`- 2026-11-25 · Bang · Cổng G0–G4 do AD duyệt theo số đo, không chờ Bang bấm; Bang chỉ nhận báo cáo (thay "Bang duyệt" ở TASKS.md Đợt 4, 07 §2, BAN-GIAO §14).`" |
| N32 | Mâu thuẫn trong plan cũ (Bùa) | `TASKS.md:126` ("merge API trước ngày đầu tiên", "làn A, B chỉ gọi API") ↔ `antigravity/02:85`, `05:93-94` (API merge **sau** khi 9 game đạt E0–E1; "C-Bùa gắn vào 9 game") | Thời điểm merge ngược nhau. T4-C lại sửa file game của T4-A/T4-B (A1) | NẶNG | Đề xuất `antigravity/05:94`: "C-Bùa \| T4-C gắn Bùa cho W1/W2; T4-A/T4-B tự gọi `useCharms()` trong game của mình sau khi API merge". `TASKS.md:126`: thay "merge API trước ngày đầu tiên" bằng "merge API sau khi 9 game đạt E0–E1 (SR-92)" |
| N33 | Thiếu (lối vào/sao lưu) | `10b:55` ("Cài đặt → Nhập gói riêng"), `10b:104` (sao lưu mang cả gói riêng) ↔ `src/features/settings/**`, `backup.ts` thuộc T3-C | NC1-P không sở hữu lối vào và file sao lưu | NẶNG | ✅ `02` §0 (AD cấp lối vào); `10b` §3.7: "Sửa `backup.ts` cần AD cấp sau khi T3-C merge"; file sao lưu chỉ để trên thiết bị/iCloud |
| N34 | Số/hiện trạng | `00:15-16`, `02:11-14` ↔ `antigravity/01:16` | Không ghi plan cũ còn bao xa G4, nên agent dễ chạy NC-3/NC-4 quá sớm | NẶNG | ✅ `00`: "Trạng thái thật của plan cũ (25/11): xong Đợt 1, 2, T3-B, T3-A A1–A4 + G1; còn T3-C (chờ review), T3-A A5–A6 + G2, cả Đợt 4 → G4 còn xa." |

## 3. NHẸ

| # | Loại | Vị trí (file:dòng) | Vấn đề | Mức | Sửa đề xuất (exact text) |
|---|---|---|---|---|---|
| L1 | Tham chiếu sai | `10:76` ("`antigravity/07` §1") | `07` §1 là "Kết luận nghiên cứu", không phải quy trình 8 bước | NHẸ | ✅ "Quy trình 8 bước (`11` §2; nền ở `antigravity/10` §6)" |
| L2 | Tham chiếu sai | `00:16` ("`02-KE-HOACH.md` §1") | Điều kiện bắt đầu nằm ở §0 | NHẸ | ✅ "(xem `02-KE-HOACH.md` §0)" |
| L3 | Số đếm | `01:3` ("`antigravity/` 15 file") | Có 16 file (00–07, 09–16) | NHẸ | ✅ "16 file" |
| L4 | Số mơ hồ | `01:20` ("Writing 10 đề mỗi dạng") | Không nói Task 1 hay Task 2 | NHẸ | ✅ "Task 2 60 đề (6 `essayType` × 10), Task 1 24 đề (7 dạng)" |
| L5 | Số lệch | `02:143` (NC-G6 "25/25") ↔ `18:41` (thêm dòng vào KIEM-THU §2) | Sau khi thêm dòng thì không còn là 25 | NHẸ | ✅ "25 dòng cũ + dòng mới AD thêm theo `18` §5"; `18` §5 "thành dòng 26+" |
| L6 | Số lệch | `02:118` (≥ 1.000 review) ↔ `18:24` (1.000–2.000), `10b:101` (~1.000) | Ngưỡng FSRS optimizer có 3 cách ghi | NHẸ | ✅ `18`: "khi ≥ 1.000 review (khớp `02` NC6-B)" |
| L7 | Số lệch | `12:61` (drift mỗi 6–8 tuần) ↔ `18:37` (kiểm grader mỗi tháng) | Tần suất khác nhau | NHẸ | ✅ `12`: "**mỗi tháng** … (khớp `18` §4 mục 4)" |
| L8 | Mơ hồ | `13:11` ("5 viên ngọc mỗi đề/section") | Section 10 câu mà 5 ngọc thì sai tỷ lệ 35/40 | NHẸ | ✅ "5 viên ngọc mỗi đề 40 câu (bài ngắn hơn: 1 ngọc/8 câu)" |
| L9 | Thứ tự | `19:37-40` (B-36, B-37 đứng trước B-34, B-35) | Đánh số lộn | NHẸ | ✅ xếp lại B-33 → B-38 |
| L10 | Mã trùng nghĩa | `13:48` ("D14 +3,3%") | Trùng mã dữ liệu D14 (ExamTest) | NHẸ | ✅ "(Duolingo +3,3%)" |
| L11 | Danh sách thiếu | `00:57` (`nghien-cuu/R1…R6`) ↔ thư mục có thêm `R7-GITHUB-REPO-TIENG-ANH.md` (chưa commit) | Bảng file chưa cập nhật | NHẸ | Đề xuất (bảng `00` đang được agent khác sửa): "`nghien-cuu/R1…R7`" |
| L12 | Hai nơi ghi công | `LUAT.md:39` (C3 `public/data/ATTRIBUTION.md`, file chưa tồn tại) ↔ `10:141`, `19:9` (`public/data/v2/LICENSES.md`) | Agent không biết ghi ở đâu | NHẸ **[AD]** | Sửa `LUAT.md` C3: "… trong `public/data/ATTRIBUTION.md` (dữ liệu v1) hoặc `public/data/v2/LICENSES.md` (dữ liệu v2); màn Credits đọc cả hai" |
| L13 | File không tồn tại | `KIEM-THU.md:116`, `BAN-GIAO-AGENT.md:202`, `antigravity/02:135`, `antigravity/03:170` (`docs/audit-max/BAO-CAO.md`) | File được nhắc nhưng chưa có | NHẸ | AD tạo `docs/audit-max/BAO-CAO.md` theo mẫu `KIEM-THU.md` §6, mục Đợt 1–2 lấy từ nhật ký `antigravity/01` §6 |
| L14 | Số lệch (plan cũ) | `TASKS.md:50` (onboarding "≤ 90 s") ↔ `DECISIONS.md:58` L-4 ("≤ 60 s tới câu đầu") | Hai ngưỡng | NHẸ | `TASKS.md:50`: "onboarding 4 bước, tới câu hỏi đầu ≤ 60 s chỉ bằng Enter (L-4)" |
| L15 | Trạng thái cũ | `BAN-GIAO-AGENT.md:12` ("production … 49 commit chưa push", 3,7/10) | Số ngày 23/11, nay đã push, CI xanh | NHẸ | Thêm cuối dòng 12: "(số đo ngày 23/11; trạng thái hiện tại: `antigravity/01-TRANG-THAI.md`)" |
| L16 | Lập luận lệch | `10:65-66`, `10:113`, `19:6-7` | TED (ND) được "cắt đoạn nguyên văn", còn The Conversation (ND) "cắt = sửa" | NHẸ **[AD]** | AD kiểm lại chính sách TED; ghi `REGISTER.md` câu trích chính sách cho phép trích đoạn. Không có thì áp quy tắc của The Conversation |
| L17 | Luật lệch | `04:28` (NC-SR-20, Web Speech khi Bang chọn) ↔ `antigravity/04:83` (SR-72 "không gửi dữ liệu học ra ngoài") | Thiếu ngoại lệ trong luật cũ | NHẸ **[AD]** | `DECISIONS.md` D: "`- … · Cho phép Web Speech API khi người dùng tự bật, có cảnh báo gửi âm thanh tới dịch vụ trình duyệt (ngoại lệ SR-72).`" |
| L18 | Model không hợp | `05:13` (NC-0 builder "Rẻ") | `DESIGN.md` là nguồn thiết kế chung, model rẻ dễ viết sai | NHẸ | ✅ "Rẻ + AD (DESIGN.md: Vừa)" |
| L19 | Phụ thuộc công cụ | `17:27` ("Theo skill `dataviz`") | Skill của Claude Code, Antigravity có thể không có | NHẸ | Đề xuất: "Theo skill `dataviz` nếu agent có; không có thì: màu theo token, nhãn số, AA" |
| L20 | Số lệch (plan cũ) | `antigravity/09:49` (PP-15 "giữ chuỗi chỉ cần 5 phút") ↔ báo cáo PP-14 (`:116`, "≥ 1 chặng ~90 s; ngày tối thiểu ≤ 2 phút") | Ngưỡng giữ streak khác nhau | NHẸ **[AD]** | Chọn 1 số, ghi `DECISIONS.md`. Đề xuất giữ "5 phút" (đã làm ở T3-C F14) |
| L21 | Thiếu | `12` §2 ↔ `DECISIONS.md:21` (B3 `PROMPT_VERSION`) | Gói chấm mới không nhắc tăng version, nên hiệu chỉnh trộn các bản prompt | NHẸ | ✅ `12` §2: "mỗi lần đổi checklist/schema thì tăng `PROMPT_VERSION`…"; `10c` §1 thêm ghi chú giữ grep SR-30 = 0 cho `weights.json` |

## 4. Đã sửa (trong `docs/nang-cap-max/`, chưa commit)

| File | Sửa |
|---|---|
| `00-DOC-DAU-TIEN.md` | Dòng "Lớn nhất là": Task 1 / Idea Bank theo hiện trạng (N16). Mục "Chạy khi nào": §1 → §0, loại phần app NC1-P/Q, thêm trạng thái thật plan cũ (L2, N34). **Không** đụng bảng §2 (agent khác đang sửa) |
| `01-DANH-GIA-PLAN-CU.md` | 15 → 16 file (L3); L1 số Writing (L4); L3 Task 1 (N16); L13 giọng Úc/NZ (N17) |
| `02-KE-HOACH.md` | §0: tách NC1-P app/NC1-Q, điều kiện DECISIONS, NC3-C chờ T4-B, ghi chú G4/`INV-S4` (C1–C4, N6). NC-0: bước 0 (4 dòng DECISIONS), `.gitignore`, chuyển impeccable sang NC7-A, Done mới (C5, N15). NC1-A thêm `scripts/validate/v2/**` (N14). NC1-C ngân sách (N1, N3). NC1-P/Q thứ tự (C3). NC2-T không chờ Cambridge (N27). NC2-A map `positive_negative` (N19). NC2-B/C phần mock + dictation + ngân sách (N1, N12). NC2-D tổng ≥ 56 / ≥ 90, thêm ≥ 30 đề Task 2 (N18). NC2-E audio giám khảo (N1). NC3-A/B tách thư mục, phụ thuộc, Done thống nhất (N5, N20, N21). NC3-C `src/core/band/lrRange.ts` (N6). NC4-F X1, registry, telemetry trước (N7–N9). NC6-B trừ `lrRange.ts`. NC7-A cài impeccable. §3: NC-4 6 task, §3a port, §3b sổ ngân sách audio (N1, N13). §4 cổng G1/G3/G4/G5/G6 (N14, N21, N24, N25, L5). Sơ đồ §1 thêm NC4-F |
| `04-LUAT-CUNG.md` | NC-SR-02: gói riêng chỉ sau khi AD ghi DECISIONS (C1) |
| `05-DO-KHO-TASK.md` | Thêm NC4-F; NC-0 DESIGN.md dùng model Vừa (L18) |
| `10-DATA-PIPELINE.md` | Đầu file: kênh B "chưa ghi DECISIONS" (C2). §0 Reading/Listening mock, Task 1/2 (N12, N18). §2 kênh C tham chiếu (L1). §5 ngân sách + định dạng MP3 + gói audio riêng (N1, N2, N28) |
| `10b-GOI-RIENG-LOCAL.md` | Đầu file "chưa ghi DECISIONS" (C1). §3.7 sao lưu (N33). §4 NC1-P tách script/app, NC1-Q phụ thuộc (C3, N10) |
| `10c-XU-HUONG-DE.md` | §1 grep SR-30 (L21). §4 audio: opus có điều kiện, gói riêng, clip người thật; mục tiêu Task 2 = 90 (N2, N3, N18, N28). §5 NC2-T Done (N27) |
| `11-DE-THI-NOI-DUNG.md` | §1.3 `positive_negative` (N19) |
| `12-CHAM-DIEM-HIEU-CHINH.md` | §2 `PROMPT_VERSION` (L21). §4 drift mỗi tháng (L7), anchor tối thiểu do AD chốt, Speaking ở NC-G5 (N20) |
| `13-THIET-KE-GAME-BAND8.md` | Tầng 1 ngân sách lỗi + X1 theo B7 (L8, N23). Tầng 3 Duolingo/streak PP-14 (N22, L10). V1 retention cần DECISIONS (N26). X1 gắn NC4-F (N8) |
| `14-LO-TRINH-HOC.md` | §2 mock chỉ cho Band Gate, S1 dùng ngân hàng luyện, ngày nghỉ = freeze (N11, N22). §3 retention cần DECISIONS (N26) |
| `15-REPO-CONG-CU.md` | Font theo L-8 (N4). `npm i` chỉ AD, sau G4 (C5) |
| `16-SPEAKING.md` | §5 Bang tự chạy checklist iPhone (N25) |
| `17-UI-ASSET-TOI-UU.md` | §5 dòng Audio v2: MP3, sổ ngân sách, gói riêng (N2, N28) |
| `18-DO-LUONG.md` | §2 ngưỡng optimizer, retention cần DECISIONS (L6, N26). §5 dòng 26+ (L5) |
| `19-BAY-GHI-CHU.md` | B-33 MP3 + sổ ngân sách (N2). Xếp lại B-34…B-37 (L9). Thêm B-38 (DECISIONS chưa ghi) |

## 5. Việc AD phải quyết (gom từ các mục **[AD]**)

1. Ghi `DECISIONS.md` mục D, bằng các câu đã soạn ở C1, C2, C4, N26, N31, L17. Sửa `LUAT.md` C2 (N29) và C3 (L12).
2. Xác nhận sổ ngân sách audio `02` §3b (N1) và có đổi L-6 sang opus không (N2).
3. Xác nhận NC4-F tiếp quản X1 hay chờ M6 (N8).
4. Chốt số anchor tối thiểu có điểm thật và ai dán gói chấm lúc hiệu chỉnh (N20).
5. Chốt PP-14/PP-15: ngưỡng giữ streak và số ngày nghỉ/tuần (N22, L20).
6. Sửa các file `docs/audit-max/` theo đề xuất: N30 (`antigravity/01`), N13 (dải port `antigravity/01:85`), N32 (`TASKS.md:126`, `antigravity/05:94`), L13 (tạo `BAO-CAO.md`), L14 (`TASKS.md:50`), L15 (`BAN-GIAO-AGENT.md:12`).

---

## 6. Soát bổ sung 29/11/2026 (sau commit `9098ca8` + `DECISIONS.md` mục E `D-MAX-01..11`)

> Phạm vi lượt này: `20`, `21`, `22`, `24`, `25` (lượt 25/11 chưa soát), đối chiếu toàn bộ `00–25` với **`docs/plan-tong-max/` + `DECISIONS.md` mục E** (nay là nguồn thẩm quyền cao nhất theo `docs/00-MUC-LUC-TONG.md:4`), và với code thật ở HEAD `b6e01d7`.
> Quy tắc xử lý: **không viết lại** các file chuyên đề. Mỗi file bị ảnh hưởng có thêm 1 dòng "Cập nhật 29/11" ở đầu, trỏ về đúng mục D-MAX và về bảng này. Chỗ nào bảng này nói khác file chuyên đề thì bảng này thắng.

### 6.1 Mục [AD] cũ đã được D-MAX giải quyết

| Mục cũ | Trạng thái | Căn cứ |
|---|---|---|
| C1 (gói riêng Cambridge chưa có dòng DECISIONS) | **Đóng.** App riêng tư 100%, Cambridge là hạng `GOLD_CAMBRIDGE` | D-MAX-01, D-MAX-02 |
| C2 (kênh B NC/ND chưa ghi DECISIONS) | **Đóng.** Bỏ rào NC/ND và cả repo Trung Quốc | D-MAX-01 |
| C4 (G4 kẹt vì `INV-S4=841`) | **Đóng.** M5 hợp nhất, render đủ 841 audio | D-MAX-09 |
| N1, N2, N3, N28 (sổ 400 MB, opus, clip người thật, gói audio host ở đâu) | **Đóng.** Bỏ trần 400 MB; `.mp3` 48 kbps cho lõi trong repo, `.m4a` AAC-LC cho vault qua proxy `/vault/*` cùng origin | D-MAX-01, D-MAX-11 |
| N20, N21 (chấm 2–3 lần, SD ≤ 0,25) | **Thay.** Chấm 1 lượt chuẩn `w-2.0/s-2.0` + mở khoá 2 giai đoạn qua Draft 2 | D-MAX-04 |
| N8 (X1 không có chủ) | **Đóng.** X1 Exam Room nằm trong 18 mode | D-MAX-05 |
| N26 (retention theo nhóm) | **Một phần.** D-MAX-07 sửa thứ tự cứu thẻ theo R giảm dần; **retention vẫn 0,90 (A5)**, chưa có dòng đổi nhóm 0,85/0,93 | D-MAX-07, A5 |
| N22, L20 (streak/freeze) | **Còn mở**, D-MAX không nhắc | — |
| N31 (G0–G4 do AD duyệt) | **Đóng trên thực tế.** Bang chốt "cứ làm all xong rồi chấm sau" (DECISIONS 29/11) | DECISIONS 29/11 |
| L17 (Web Speech ngoại lệ SR-72) | **Thay.** Speaking Zero-AI 4 bước, không ASR trong trình duyệt | D-MAX-03 |
| N29, L12 (enum `source`, nơi ghi công) | **Còn mở** cho `LUAT.md`; vault ghi nguồn trong metadata riêng (`plan-tong-max/01`) | — |

### 6.2 Mâu thuẫn mới giữa `nang-cap-max` và D-MAX (đã gắn dòng cập nhật ở đầu file)

| # | Vị trí | Nội dung cũ | D-MAX thắng | Xử lý |
|---|---|---|---|---|
| M1 | `00` §1 dòng "Dữ liệu phải hợp pháp…", `10` đầu file + "Không dùng", `10b` §0, `04` NC-SR-02 | Site công khai, cấm đề Cambridge/đề bản quyền trong app | D-MAX-01/02: app riêng tư sau Cloudflare Access; mọi nguồn được dùng ở tầng vault ngoài Git | ✅ `00` §1 viết lại; dòng cập nhật ở `04`, `10`, `10b` |
| M2 | `04:41`, `10b:11,23`, `10c`, `17` §5, `19` B-33, `22` §0/§5, `02` §3b | Trần audio site 400 MB, sổ ngân sách 392 MB | D-MAX-01 bỏ trần; ràng buộc mới là cầu chì đĩa `D: ≥ 8 GB` (`plan-tong-max/01`) | ✅ dòng cập nhật; `02` §3b ghi "đã bỏ" |
| M3 | `22` toàn file, `10b:4-19` | Host GitHub Pages (chỉ gzip, ≤ 1 GB, không COOP/COEP) | Cloudflare Pages + R2 + Zero Trust (`plan-tong-max/HUONG-DAN-CLOUDFLARE-PRIVATE.md`) | ✅ dòng cập nhật `22`, `10b`. Số liệu nén/shard của `22` §2 vẫn dùng được |
| M4 | `16` §1 ASR, `17` §5 (model ≤ 150/250 MB), `20:553`, `22` §6, `12:47`, `15` §2 "Trình duyệt" | Moonshine/Whisper ONNX, wav2vec2 trong trình duyệt | D-MAX-03: không nhúng; VAD RMS < 15 KB + chia sẻ `.m4a` sang Gemini/Claude | ✅ dòng cập nhật `16`, `17` §5 viết lại, `15` §2 ghi chú |
| M5 | `12:99`, `20:486`, `21:388-402, 593`, `22` §6.2, `15` §2–3, `02` NC3-A | Harper WASM trong trình duyệt + mở `'wasm-unsafe-eval'` | D-MAX-10: Zero WASM, CSP `script-src 'self'` giữ nguyên; thay bằng `src/core/text/surfaceLint.ts` | ✅ dòng cập nhật `12`, `20`, `21`, `22`; `17` §5 viết lại. Harper/ERRANT vẫn dùng **offline trong pipeline Python/Node** |
| M6 | `12:12`, `19` B-20, `20` (3 chỗ) | "Luôn chấm 2 lần" | D-MAX-04: 1 lượt chuẩn | ✅ dòng cập nhật `12`, `19`, `20` |
| M7 | `21:729,733,785`, `24:60,69,103`, `10b:44`, `16:9` | SFX/nhạc/gói riêng xuất opus/webm | D-MAX-11: `.mp3` (lõi) / `.m4a` AAC-LC (vault); Safari iOS không cần webm | ✅ dòng cập nhật `21`, `24`, `10b`, `16` |
| M8 | `13`, `20` §0 (12 mode + 6 mới + N6) | 18 mode, N6 tách | D-MAX-05: 18 mode trong 6 Khu Arcade; N6 = công tắc "Ngược" (khớp `20` §3.19) | Khớp, không sửa |
| M9 | `20` §4.4 XP | XP chỉ từ mastery | D-MAX-06 thêm trần 400 XP/ngày | ✅ dòng cập nhật `20` |
| M10 | `25` (Soft 3D Pastel một phong cách) | 1 art style toàn app | `DECISIONS.md` D-SK-01..11 (28–29/11): 4 skin `standard/phonk/lofi/pixel`, Skin Engine 8 lớp | ✅ dòng cập nhật `25`: Soft 3D Pastel = bộ icon/asset nền cho skin `standard`; màu/khối theo skin |
| M11 | `21` §4.3, `24:75` (Rive) | Rive chỉ khi cần nhép miệng | `00-TONG-HOP` hàng 18: không thêm runtime Rive | Khớp (21 đã nói "không cần Rive"); `24` chỉ là nguồn tham khảo |

### 6.3 Bốn lỗi code nêu ở `22` (kiểm trên HEAD `b6e01d7`, 29/11)

| Lỗi trong `22` | Hiện trạng code | Kết luận |
|---|---|---|
| Cache audio chỉ nhận 200, `<audio>` stream chỉ lấy 206 nên không bao giờ có file đầy đủ (`22` §0 mục 5, §5.4) | `src/core/audio/warmAudio.ts` tải nguyên file 200 không kèm `Range` vào `lexicon-audio`, có test (`warmAudio.test.ts:91`); `vite.config.ts:451-478` giữ `rangeRequests: true` + chặn 302/HTML | **Đã sửa** |
| `maxEntries` 200 đẩy shard dữ liệu khỏi cache | Tách cache: `lexicon-data` 250, `lexicon-vault-shards` 300, `lexicon-audio` 1 500, `lexicon-vocab-media` 500 (`vite.config.ts:249-431`) | **Đã sửa.** Còn lại: audio vault và audio lõi chung cache `lexicon-audio` → đề xuất OPT-5 ở `02` §5 |
| Chưa gọi `navigator.storage.persist()` | `src/app/App.tsx:131-140` (khi standalone), `src/core/storage/backup.ts:314` (nút ở Cài đặt) | **Đã sửa** |
| CSP chặn WASM và chặn tải model | CSP vẫn `script-src 'self'`, `connect-src 'self'` (`vite.config.ts:45-56`) | **Không còn là lỗi**: D-MAX-03 + D-MAX-10 bỏ WASM và model trong trình duyệt. Mọi đề xuất nới CSP ở `22` §6.2 **huỷ** |

### 6.4 Đề xuất sửa `docs/audit-max/` (gom lại, thay §5 mục 6)
> ✅ **Đã áp 29/11** (commit kế tiếp): tất cả các dòng dưới, trừ N32. N32 hoá ra đã được sửa từ trước (`TASKS.md:127` và `antigravity/05:101` đều ghi C-Bùa "chỉ mở sau khi 9 game đạt E0–E1", không còn câu "merge API trước ngày đầu tiên"). `BAO-CAO.md` không tạo; 6 chỗ nhắc file này đã trỏ sang `plan-tong-max/REVIEW-G7-LOCK-A.md`.

| File | Sửa đề xuất (exact text) | Vì sao |
|---|---|---|
| `audit-max/antigravity/01-TRANG-THAI.md` §2–§3 | Thêm đầu file: "`> Lưu trữ 29/11: plan audit-max đã đóng (G4 qua theo D-MAX-09). Trạng thái hiện tại: docs/00-MUC-LUC-TONG.md.`" | N30: tránh agent "nối lại" task đã merge |
| `audit-max/LUAT.md` C1 | Thêm cuối: "`Đã thay bằng DECISIONS D-MAX-01/02 (app riêng tư; tài liệu bản quyền chỉ ở vault ngoài Git).`" | M1 |
| `audit-max/LUAT.md` C2 | Thêm giá trị `source`: `corpus:<tên>`, `vault:<hạng>` (`GOLD_CAMBRIDGE`, `OPEN_FILTERED`), `private-pack` | N29 |
| `audit-max/LUAT.md` C3 | "… `public/data/ATTRIBUTION.md` (v1), `public/data/v2/LICENSES.md` (v2), metadata nguồn của vault (`plan-tong-max/01`); màn Credits đọc cả ba" | L12 |
| `audit-max/antigravity/04-LUAT-CUNG.md` SR-72, SR-88 | Thêm: "`Thay một phần bởi D-MAX-01 (SR-88 chỉ còn áp cho Git/build/artifact) và D-MAX-03 (Speaking chia sẻ .m4a do người dùng tự bấm)`" | M1, L17 |
| `audit-max/antigravity/14-TOI-UU-WEB.md` | Thêm đầu file: "`> 29/11: host đổi sang Cloudflare Pages + R2 (D-MAX-01); CSP giữ 'self' (D-MAX-10); audio .mp3/.m4a (D-MAX-11).`" | M3 |
| `audit-max/TASKS.md:50` | "onboarding 4 bước, tới câu hỏi đầu ≤ 60 s chỉ bằng Enter (L-4)" | L14 (vẫn mở) |
| `audit-max/TASKS.md:126`, `antigravity/05:94` | Như N32 | N32 (vẫn mở, chỉ còn giá trị lịch sử) |
| `audit-max/BAN-GIAO-AGENT.md:12` | Như L15 | L15 |
| `audit-max/BAO-CAO.md` | Không cần tạo nữa: báo cáo cuối đã ở `plan-tong-max/REVIEW-G7-*` → sửa 4 chỗ nhắc file này thành "`docs/plan-tong-max/REVIEW-G7-LOCK-A.md`" | L13 |

### 6.5 Việc còn mở cho AD (thay §5)
1. Streak/freeze: chốt PP-14/PP-15 (N22, L20).
2. Retention theo nhóm 0,85/0,93 có ghi `DECISIONS.md` hay giữ 0,90 cố định (N26).
3. ~~Áp các dòng ở §6.4 vào `docs/audit-max/`~~ ✅ đã áp 29/11.
4. OPT-1…OPT-8 ở `02` §5 (gộp từ `22`).
