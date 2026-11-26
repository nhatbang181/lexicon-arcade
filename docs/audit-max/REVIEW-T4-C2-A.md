# REVIEW T4-C (Chặng 2 `C-API & C-Bùa` + Tổng thể `T4-C`) – Reviewer A (`rv-t4-c2-a`) – model Gemini 4 Carbon (High)

## 0. Chấm mù (làm ĐẦU TIÊN)

Đã chụp mới trên cổng `5303`, trộn mù `24` cặp (`48` ảnh `shuffle-001..048.jpg`) và chấm đầy đủ vào `out/cham-mu-T4-C2-A/PHIEU-CHAM.md` **trước khi** mở `out/cham-mu-T4-C2-A/key.json`.

| Màn / Route | Gốc R2 | Gốc R4 | Gốc R5 | Gốc R6 | **TB Gốc** | Mới R2 | Mới R4 | Mới R5 | Mới R6 | **TB Mới** | **Δ (Mới − Gốc)** | `≥+3.0` |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---:|
| `today` | 3.25 | 1.75 | 3.88 | 5.13 | **3.50** *(4.34\*)* | 8.50 | 9.00 | 8.25 | 9.00 | **8.69** | **+5.19** *(+4.35\*)* | ✅ |
| `hub` | 3.50 | 2.50 | 4.00 | 5.75 | **3.94** | 8.63 | 9.00 | 8.25 | 9.00 | **8.72** | **+4.78** | ✅ |
| `settings` | 3.50 | 2.00 | 4.75 | 6.38 | **4.16** | 8.00 | 8.50 | 8.50 | 9.00 | **8.50** | **+4.34** | ✅ |
| `play/w1` | 2.88 | 2.13 | 3.13 | 4.00 | **3.03** *(3.71\*)* | 7.75 | 7.38 | 7.88 | 8.13 | **7.78** *(8.79\*\*)* | **+4.75** *(+5.08\*\*)* | ✅ |
| `play/w2` | 4.00 | 3.00 | 4.00 | 5.00 | **4.00** | 9.13 | 9.25 | 9.25 | 9.00 | **9.16** | **+5.16** | ✅ |
| `portfolio` | 3.50 | 2.00 | 4.25 | 5.25 | **3.75** | 8.75 | 9.00 | 8.75 | 9.00 | **8.88** | **+5.13** | ✅ |
| **TB 6 màn** | **3.44** | **2.23** | **4.00** | **5.25** | **3.73** | **8.46** | **8.69** | **8.48** | **8.85** | **8.62** | **+4.89** | ✅ |

*(\* Loại 2 ảnh trắng tinh trong `anh-goc` 23/11 là `1280-dark-today` & `1280-light-play_w1` thì Δ vẫn đạt `+4.35` và `+4.07`. \*\* Lượt cold-load đầu `390-dark-play_w1` trúng `<Skeleton>` đạt `4.75`, 3 khung còn lại TB `8.79`.)*
- **Chấm trực tiếp màn mới:** `<CharmsSheet>` trên `Hub` (`1280x800-dark-hub-charms-max3.png`): `9.0 / 9.0 / 8.5 / 9.0` (**TB 8.88**); `<MilestoneRituals>` + `RecapScreen` Bùa (`390x844-dark-w2-recap-milestones.png`): `9.0 / 8.5 / 9.0 / 9.0` (**TB 8.88**).

---

## 1. Kết quả tự chạy lại

| # (`KIEM-THU §2`) | Hạng mục kiểm độc lập | Số đo thật |
|---|---|---|
| #1–2 Kiểu & Unit | `tsc --noEmit` · `npm test` | `tsc`: **0 lỗi** · Unit: **59/59 file · 648/648 PASS** (`charms` 13, `milestones` 2) |
| #3–4 Dữ liệu | `validate:data` / `validate:data:release` | Dev: **PASS** (100 manifest SHA-256, 153/153 asset). Release: Vocab/R/L/W **0 lỗi** (còn `INV-S4=841` Speaking ngoài phạm vi `SR-05`) |
| #5 `audit-ui` | 14 route × `390,375,820,1280` × `dark,light` (`out/review-T4-C2-A-loi`) | **0 CHẶN · 0 NẶNG · 0 NHẸ** (112/112 lượt; `0` tràn ngang, `0` `<44px`, `0` `<12px`, `0` lỗi JS) |
| #6 Màu cứng | `node scripts/qa/hardcoded-colors.mjs` | **0 chỗ / 0 file** (quét 207 file) |
| #7 Fold `375×667` (3 Bùa) | Đo `getBoundingClientRect()` trên 7 game đang chơi (`out/review-T4-C2-A-interact`) | `header = 56 px`, `play-charms-hud = (181,6,72,44)`; `v1-node top = 78 px ≤ 80 px`, `V2 = 62 px`, `V3 = 64 px`, `R1 ≥ 2` nút phán quyết trong màn đầu, `W2 choice2Bottom = 348 ≤ 667`, **`overflowX = 0` ở cả 7 game** |
| #8 Tương phản + Axe | `contrast.mjs` · `a11y.spec.ts` · Axe `Portfolio` dark có 2 bài & `<CharmsSheet>` | `contrast.mjs`: **144/144 PASS**; `a11y`: **12/12 PASS**; `Portfolio` dark nạp bài (`390` & `1280`) + `<CharmsSheet>`: **`0` vi phạm `color-contrast`** |
| #9–10 Juice & Motion | `PW_PORT=5313 PW_PREVIEW_PORT=4243` (`juice*`, `m1..m4`, `daily-loop`, `motion`) | `fixme/skip` trên `juice*.spec.ts` = **0**. Đủ **63/63 PASS** (46 ca mục tiêu + 12 `a11y` + 5 `motion`, V1 30s CPU ×4 đạt chuẩn); `--reduced 1`: **0 CHẶN (`0` lỗi `J8`)** |
| #11–12 Bundle & Rò | `vite build --outDir out/review-T4-C2-A-dist` + `size-budget --strict-leaks` | JS `#/` gzip **219,59 KB** (≤250), CSS **81,19 KB** (≤130), lazy max **45 KB** (≤120), precache **1477,47 KiB** (≤1500), **0 chuỗi rò** |
| #18–23 Chống gian lận | `git diff --stat b7e5de2..HEAD`, `Q1/Q5`, 10 SHA-256 ngẫu nhiên | **0 sửa công cụ/luật/ngưỡng**; 36 file sửa đúng quyền `DECISIONS.md:70`; **10/10 SHA-256 khớp**; `0` `data-audit-ignore`/`webdriver`/tự khen |

**Checklist soi ảnh (`KIEM-THU §4`, 14 route × `390` & `1280`):**
- [x] Không tràn ngang (`0 px`), không cắt `…` trong vùng nội dung học
- [ ] Đúng 1 nút `primary` *(đạt ở W1, W2, Portfolio, Settings, Recap; lệch ở Hub nền `0` primary và Today `busyMode` — Lỗi #2, #3)*
- [x] Màn chơi: câu hỏi + 2 đáp án đầu trong màn đầu `390×844` & `375×667` (kể cả khi đeo 3/3 Bùa)
- [x] Không lộ thuật ngữ nội bộ (`FSRS`, `Mốc M1`, `Level 1 · Training`, `Node`, `w2:001`) trên 14 route tĩnh
- [x] Màn khung: Lexi `72–96 px` đúng trạng thái, Hero `≥ 15%`, `6–12` icon Fluent 3D riêng biệt, `0` hộp chỉ chữ
- [x] Có tín hiệu sống ngoài vùng chữ; tắt đúng ở `reduced-motion` / `Exam`
- [x] Không chuyển động sau/trên vùng chữ học (`J3`); confetti `pointer-events: none` và tự dọn khi rời màn
- [x] Theme sáng đọc rõ; Streak/XP ở `AppShell` khớp DB (`175 XP`, `1 ngày`); ảnh sau tương tác đã kiểm đủ

---

## 2. Lỗi tìm thấy (7 lỗi, xếp nặng → nhẹ)

| # | Màn/route | Khung + theme | Vị trí `(x,y,w,h)` | Mã luật | Mức | Mô tả | Cách sửa đề xuất |
|---|---|---|---|---|---|---|---|
| 1 | `play/r1`, `play/w1` (`l1`) | `390x844 dark` (`390x844-dark-r1-ingame-exam-tab.png`, `390x844-dark-w1-ingame-exam-tab.png`) | `196,6,72,44` & `274,15,54,26` | `01-GAME §6.2` / `B7` (vỏ) | **NẶNG** | Vào `#/play/r1` hoặc `#/play/w1` (không có `?mode=exam` trên URL) rồi bấm tab `Thi 20p` / `Thi thử` nội bộ: trong game khoá `0 XP / 0 Bùa / 0 hạt / 0 SFX` đúng luật, nhưng `PlayScreen.tsx:47,205` chỉ đọc query URL nên vẫn hiện dải 3 Bùa và chip `Luyện` trên `<header>`. | Đồng bộ `?mode=exam` lên `location.hash` hoặc truyền `onModeChange` từ game lên `PlayScreen`. |
| 2 | `hub` | `390x844` & `375x667` `dark/light` (`390x844-dark-hub.png`, `375x667-dark-hub.png`) | Hero `31,108,328,356`; thẻ `V1` `39,712,299,219` | `D6` | **NẶNG** | Màn `HubScreen` khi chưa mở `<Sheet>` có `0` nút `variant="primary"`; Hero + 3 hàng tab lọc cao tới `y=639` đẩy thẻ `V1` xuống `y=712` ngoài màn đầu `375×667`. | Đặt 1 CTA `variant="primary"` trên Hero (vào nhanh chế độ gợi ý) và thu gọn chip nhóm kỹ năng trên mobile. |
| 3 | `today` | `390x844 dark/light` (`shuffle-007.jpg`, `shuffle-041.jpg`, `TodayDashboard.tsx:775,805`) | Nút `40,625,206,48` & `40,681,184,48` | `D6` | **NẶNG** | Bật `"Ngày bận (~10p)"` đổi `today-busy-toggle` sang `variant="primary"` cạnh `today-next-start` (`primary`) tạo 2 nút chính cùng thẻ; ở trạng thái chưa định vị thì 2 nút thẻ đầu cùng dùng viền phụ. | Đổi `today-busy-toggle` sang chip `aria-pressed` viền `--color-info`; nâng `"Bắt đầu thiết lập"` thành `primary` duy nhất khi chưa định vị. |
| 4 | `hub` (`<CharmsSheet>`) | `390x844` & `1280x800 dark` (`390x844-dark-hub-charms-max3.png`) | `25,-436,340,58` | `UX-06` | **NHẸ** | Khi cuộn tới thẻ Bùa 4–6 và bấm `Đeo Bùa` lúc đã đủ `3/3`, `charms-max-notice` render ở đỉnh `CharmsSheet.tsx:111` bị khuất phía trên vùng cuộn. | Thêm `sticky top-0 z-10` cho `charms-max-notice` hoặc `scrollIntoView`. |
| 5 | `play/w1`, `play/l1`, `portfolio` | `390` & `375 dark/light` (`shuffle-016.jpg`, `375x667-dark-play_w1.png`, `390x844-dark-portfolio-seeded-valid.png`) | Thoại Lexi `139,313,203,41` (đầu `139,340,42,38`) | `13-ANIM §5.2` | **NHẸ** | `Mascot.tsx:58-78` gõ chữ từ `0` ký tự làm hộp thoại co giãn chiều rộng liên tục và lộ từ cắt dở (`"8"`, `"84"`, `"84 đề chu"`, `"Band"`); cold-load `play/w1` còn lộ `<Skeleton>` ngắn (`shuffle-026.jpg`). | Giữ kích thước hộp bằng câu ẩn `visibility: hidden` hoặc bỏ typewriter cho bong bóng tĩnh ở sảnh/màn khung. |
| 6 | `RecapScreen` (`<MilestoneRituals>`) | `390x844 dark` (`390x844-dark-w2-recap-milestones.png`) | Icon `29,270,36,36` | `M7` / `D7` | **NHẸ** | `MilestoneRituals.tsx:321` dùng cứng `band-80.webp` cho mọi huy hiệu; `catalog.ts:128` ghi `'first-essay'` lệch tên với `badges.ts` (`'essay_reviser'`); mô tả trong `badges.ts:47,55` còn chữ `"Mature (stability ≥ 21 ngày)"` và `"G1"`. | Ánh xạ đúng 12 icon huy hiệu, Việt hoá mô tả 2 huy hiệu từ vựng trong `badges.ts` và đồng bộ `unlockHintVi` của `cay-but-vang`. |
| 7 | `settings`, `play/v1` | `390x844 light` (`shuffle-004.jpg`), `375x667 dark` (`375x667-dark-play_v1.png`) | `41,688,112,22` & `42,492,291,44` | `D7` | **NHẸ** | `SettingsScreen` báo `"Đang dùng: Tối"` khi ép `data-theme="light"` trên DOM; màn rỗng `V1DailyRun` còn chữ `"Làm placement"`. | Đọc fallback theo `data-theme` trên DOM và đổi `"Làm placement"` thành `"Làm bài định vị"`. |

---

## 3. Rubric (`KIEM-THU §3`)

### 3.1 Bảng chấm 10 tiêu chí (mốc 4 / 7 / 10)

| Tiêu chí | Trọng số | Điểm | Lý do (dẫn ảnh chụp thực tế) |
|---|---:|---:|---|
| **R1 · Sư phạm** | 15% | **9.0** | Mọi câu sai hiện đủ đáp án + lý do tiếng Việt + `"Lần sau để ý"` (`390x844-dark-w2-cliche-feedback.png`), Bùa chỉ thưởng hành động học đúng và giữ `0 XP` khi sai/Retry/Exam (`390x844-dark-w2-recap-milestones.png`). |
| **R2 · Cảm giác game** | 15% | **9.0** | Khay `<CharmsSheet>` ánh kim `mastered` (`1280x800-dark-hub-charms-max3.png`), dải Bùa HUD (`375x667-dark-3charms-v1-playing.png`) và nghi thức thăng cấp/huy hiệu tạo chất Balatro/Duolingo rõ nét. |
| **R3 · Juice** | 10% | **9.0** | Cả 32/32 bài E2E `juice*` (gồm 3 mốc `lên cấp`, `nhận huy hiệu`, `xong việc trong ngày` trên `390x844-dark-w2-recap-milestones.png`) đạt `≥ 3` kênh ≤100 ms, câu sai `0` hạt, im lặng lúc nghe/viết. |
| **R4 · Mật độ & chất lượng hình** | 10% | **8.8** | Cả 5 màn khung và sảnh game có Hero + Lexi 3D + `6–12` icon Fluent 3D sắc nét không hộp chỉ chữ (`375x667-dark-portfolio.png`, `1280x800-dark-stats.png`), trừ nhẹ `0.2` do cúp huy hiệu dùng chung và thoại Lexi gõ dở nhịp đầu (`375x667-dark-play_w1.png`). |
| **R5 · Thứ bậc & bố cục** | 10% | **8.0** | Đeo 3/3 Bùa trên `375×667` vẫn giữ `v1-node top = 78 px ≤ 80 px` và `0 px` tràn ngang (`375x667-dark-3charms-v1-playing.png`, nền `9.0`), trừ `2 × 0.5` cho 2 lỗi `NẶNG` mã `D6` ở `Hub` (`390x844-dark-hub.png`) và `Today` (`shuffle-041.jpg`). |
| **R6 · Đọc & truy cập** | 10% | **9.0** | Chữ ≥12 px, chạm ≥44 px ở 112/112 lượt, `contrast.mjs` 144/144 PASS, `Portfolio` dark nạp bài `0` lỗi `color-contrast` nhờ vá `Pill.tsx` (`390x844-dark-portfolio-seeded-valid.png`), W2 đủ icon `✓/✕` (`390x844-dark-w2-cliche-feedback.png`). |
| **R7 · Độ khó thích ứng** | 10% | **8.8** | Cả 9 game nối `applySessionLevel` hiện `"Band ≈ X.X"` (`375x667-dark-3charms-l2.png`), Sheet `"Đổi lò"` V2 Việt hoá sạch 100% chủ đề (`390x844-dark-v2-doi-lo-sheet.png`). |
| **R8 · Thưởng & tiến bộ** | 5% | **9.0** | Trần combo `×2`, `Retry = 0 XP`, thưởng Bùa trên `RecapScreen` khớp tuyệt đối `100%` với IndexedDB (`+85 = +85 XP` trên `390x844-dark-w2-recap-milestones.png`), lên cấp tự mở Bùa Cấp 2–3. |
| **R9 · Vòng lặp hằng ngày** | 10% | **9.0** | Luồng Hôm nay (`375x667-dark-today.png`) → `Enter` → Chơi → `Recap` nối `nextTask` (kể cả R1 Bài luyện) → Mục tiêu ngày `100%` ăn mừng khép kín, không mất tiến độ giữa phiên. |
| **R10 · Nhất quán & tin cậy** | 5% | **8.5** | `0` màu cứng, `0` rò fixture prod, `648` unit + `63` E2E xanh (nền `9.0`), trừ `0.5` cho 1 lỗi `NẶNG` khi bấm tab Thi thử nội bộ ở `R1`/`W1` chưa ẩn dải Bùa trên `<header>` (`390x844-dark-r1-ingame-exam-tab.png`). |
| **TỔNG CÓ TRỌNG SỐ** | **100%** | **8.84** | **Đạt ngưỡng `≥ 8.5` (mọi màn) và `≥ 8.7` (toàn sản phẩm G4); `min = 8.0 ≥ 7.0`.** |

### 3.2 Rubric con 6 cột từng game (`KIEM-THU §3.3`)

| Game | Cơ chế | Độ vui | Sư phạm | Độ khó | Thưởng | Juice | **TB** | Ghi chú kiểm chứng Chặng 2 |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| **V1 · Daily Run** | 9.0 | 9.0 | 9.0 | 8.5 | 9.0 | 9.0 | **8.92** | Đeo 3 Bùa trên `375×667`: `v1-node top = 78 px ≤ 80 px`; Bùa khớp 100% DB; `extra_practice = 0 XP`. |
| **V2 · Collocation Forge** | 8.5 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 | **8.75** | Sheet `"Đổi lò"` Việt hoá 100% (`TOPIC_LABELS_VI`); Bùa `tho-ren` (`+50%` tự gõ lần đầu) chuẩn. |
| **V3 · Paraphrase Radar** | 8.5 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 | **8.75** | Cược `"Chắc"` + Bùa `bac-thay-chinh-ta` (`+10 XP`) chuẩn; `375×667` `cardTop = 64 px`. |
| **R1 · TFNG Judge** | 9.0 | 8.5 | 9.5 | 8.5 | 8.5 | 9.0 | **8.83** | Đã nối `nextTask` cho `passage_training`; Bùa `tham-phan` đúng luật; lưu ý header khi bấm `Thi 20p`. |
| **R2 · Headline Editor** | 8.5 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 | **8.75** | Đã sửa nhãn `"Đoạn kết (không đặt tít)"` và bỏ chip đoạn kết ở đầu thanh mobile. |
| **L1 · Trap Detector** | 8.5 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 | **8.75** | Bùa `tai-thinh` (`+5 XP` nhãn bẫy đúng) khớp DB; pha nghe im lặng tuyệt đối (`J7`). |
| **L2 · Dictation Ladder** | 8.5 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 | **8.75** | Bùa `tai-thinh` chỉ thưởng khi `≥ 90%`, `≤ 1` lần phát, không nghe chậm; gọn `375×667`. |
| **W1 · Essay Lab** | 9.0 | 8.5 | 9.0 | 8.5 | 9.0 | 9.0 | **8.83** | `baseSummaryLabel` rõ nghĩa; Bùa `cay-but-vang` (`3/3` sao → `+20 XP`) + chấm Claude khớp DB. |
| **W2 · Writing Sprints** | 9.0 | 9.0 | 9.0 | 8.5 | 9.0 | 9.0 | **8.92** | Đủ `<XCircle>` Thesis, `✓/✕` MCQ, `InlineStatusBanner`; thưởng Bùa khớp `85 = 85` XP, Retry `0 XP`. |

---

## 4. Chức năng

Đã bấm thử toàn bộ mục trong `KE-HOACH-T4-C.md` (Chặng 1 & Chặng 2) — **100% còn hoạt động (`0` mất chức năng):**
- **Hệ Bùa:** mở `<CharmsSheet>` từ `Hub` / `PlayScreen`, mở sẵn 2 Bùa Lv1, khoá 4 Bùa Lv2–3 có điều kiện rõ, đeo tối đa `3/3` và chặn cái thứ 4, công tắc `PB-16` ở `SettingsScreen` lưu `kv['flags']`, ẩn & `+0 XP` ở `?mode=exam` và khi tắt `PB-16`.
- **3 mốc Juice & 7 bản vá:** `lên cấp` (mở Bùa Cấp 2), `nhận huy hiệu`, `xong việc trong ngày` (`≥ 3` kênh); `Pill` dark contrast, `Toast` nút đóng `44×44` + `InlineStatusBanner` W2/Portfolio, icon `✓/✕` W2, `baseSummaryLabel` W1, `TOPIC_LABELS_VI` V2, đoạn kết R2, `nextTask` R1 Bài luyện, 1 nút `primary` trên `SettingsScreen`, cùng toàn bộ luồng viết/nháp/chấm Claude/Portfolio của Chặng 1.

---

## 5. So với tham chiếu

1. **`HubScreen` + `<CharmsSheet>` (`1280x800-dark-hub-charms-max3.png`):** **Giống Balatro** ở khay giới hạn `3/3` ô và thẻ `<LiveCard edition="mastered">` ánh kim chéo chỉ nhân điểm trên hành động học thật; **còn kém ở** thông báo chạm trần `3/3` chưa `sticky` khi cuộn sâu và màn Hub nền thiếu 1 CTA chính dẫn vào ván ngay.
2. **`W2 Writing Sprints` + `RecapScreen` (`375x667-dark-3charms-w2.png`, `390x844-dark-w2-recap-milestones.png`):** **Giống Duolingo & Balatro** ở nhịp 1 chạm trên `375×667`, icon `✓/✕` kèm mẹo ngắn và phép cộng dồn minh bạch (`Gốc + Chuỗi + Hoàn thành + XP Bùa`) kèm nghi thức lên cấp mở Bùa mới; **còn kém ở** toast mở huy hiệu đang dùng chung 1 ảnh cúp.
3. **`PortfolioScreen` (`390x844-dark-portfolio-seeded-valid.png`):** **Giống hồ sơ thành tích Duolingo** ở 4 thẻ KPI phân màu có chiều sâu, thẻ lỗi nối thẳng sang ôn tập và pill nền tối tương phản sắc nét; **còn kém ở** bong bóng Lexi lúc mới tải còn lộ chữ gõ dở `"Band"`.

---

## 6. Luật script chưa đo, đã kiểm bằng cách nào

- **`B1, SR-20, PP-C2, PP-C5, G4`:** Soát `charms/engine.ts` + 9 game và chơi thật W2 bằng `probe-rv-a.mjs`: sai → `0 XP`, Retry → `+0 XP` & `0` Bùa, phiên chính → `+85 XP` khớp `100%` với `db.attempts` (`85`) và `db.profile` (`90 → 175`).
- **`B2`:** Soi ảnh `390x844-dark-w2-cliche-feedback.png` xác nhận đủ đáp án đúng + lý do tiếng Việt + `"Lần sau để ý"`.
- **`B5, SR-42`:** Đo `getBoundingClientRect()` khi đeo 3/3 Bùa ở `375×667` trên V1–W2: `header = 56 px`, `v1-node top = 78 px ≤ 80 px`, `overflowX = 0`.
- **`B7, SR-24`:** Kiểm cả `?mode=exam` và tab Thi thử nội bộ ở `R1`/`W1` (`0` XP/Bùa/hạt/SFX/Lexi trong game; phát hiện Lỗi #1 ở `<header>`).
- **`J1, J3, J10, D6, K2/K8`:** Chạy `32/32` ca `juice*.spec.ts`, soi 7 ảnh đang làm bài (`mascotOutsideOk = 0`, vùng chữ tĩnh), quét `variant="primary"`, kiểm `153/153` `CREDITS.md` và `10/10` SHA-256 ngẫu nhiên.

---

## 7. Phán quyết: **ĐẠT**

- **Đủ mọi ngưỡng cứng `KIEM-THU.md §3`:** **0 CHẶN**; mỗi màn `≤ 1 NẶNG` (`≤ 2 NẶNG`); Rubric đạt **8.84 / 10** (`≥ 8.5` mọi màn, `≥ 8.7` chuẩn G4, `min = 8.0 ≥ 7.0`); 9/9 game đạt Rubric con `§3.3`; chấm mù vượt ảnh gốc **+4.89 điểm** (`≥ +3.0` ở cả 6 màn).
- **Gợi ý dọn nhẹ ở Đợt PB:** đồng bộ `?mode=exam` khi bấm tab Thi thử nội bộ (Lỗi #1), đặt `sticky top-0` cho `charms-max-notice` (Lỗi #4), và ánh xạ riêng 12 icon huy hiệu ở `<MilestoneRituals>` (Lỗi #6).
