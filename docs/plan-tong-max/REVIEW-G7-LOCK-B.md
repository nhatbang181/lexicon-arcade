# BIÊN BẢN HẬU KIỂM KHÓA CUỐI CỔNG `G7` (LANE B)

- **Worktree / Nhánh kiểm định:** `D:\English-wt\L2` · `qa/gate-g7-lock-b` (nền `a452abe`, kiểm định trực tiếp bản vá `09e94fc`).
- **Môi trường chạy thực tế:** `PW_PORT=5420`, `PW_PREVIEW_PORT=4420`, `PW_CHANNEL=chrome`, `PERF_STRICT=1`, `vite preview` trên build production (`dist/`).
- **Phán quyết Cổng `G7`:** **`ĐẠT CỔNG G7`** — `0 CHẶN`, `0 NẶNG`, `3 NHẸ`; toàn bộ 6 hạng mục vá của `09e94fc` xác minh đạt thực tế; tổng điểm Rubric có trọng số **`9.27 / 10`** (mọi tiêu chí `R1..R10 >= 9.0 >= 8.5`).

---

## 1. Đối chiếu 6 Hạng Mục Vá `09e94fc` & 16 Bất Biến Cứng (`INV-*`)

### 1.1. Bảng đối chiếu 6 hạng mục vá trên 13 file của commit `09e94fc`

| # | Hạng mục vá (`09e94fc`) | Vị trí sửa (`file:line`) | Bằng chứng kiểm định trực tiếp | Kết quả |
|---|---|---|---|---|
| **1** | **Tương phản `R2` Light/Dark & thanh 4 giấy trên mobile** | `R2HeadlineEditor.tsx:1545, 1619-1620, 1667, 1680`; `PassageView.tsx:47-92`; `tokens.css:229-266` | Chỉ gắn `data-paper` khi `activePaperMode !== 'default'`, bỏ `reading-prose` mặc định và `opacity: 0.72` trên đoạn không active, dùng `var(--color-on-accent)` cho huy hiệu đoạn; bổ sung token `--color-surface-2`, `--color-text-dim`, `--color-text-faint`, `--color-reading`, `--color-on-accent` cho các giấy đọc; đổi thanh chọn giấy sang `inline-flex flex-wrap`. Soi ảnh `390x844-light-play_r2.png`, `1280x800-light-play_r2.png`, `390x844-dark-play_r2.png` sắc nét, thanh chọn giấy hiển thị gọn ở `390×844`; `e2e/a11y.spec.ts` + preview `:4420` `axe-core` = `0` lỗi `serious`/`critical`. | **ĐẠT** |
| **2** | **Tương phản `S1` Dark (`s1-style-training`) & đồng bộ shell** | `S1MockExaminer.tsx:1356, 1384, 1760-1762` | Đổi màu chữ nút active `s1-style-*` sang `color-mix(in srgb, var(--color-speaking) 55%, var(--color-text))` và gọi `emitProfileUpdated()` sau `awardS1MasteryXp`. Soi ảnh `390x844-dark-play_s1.png` & `1280x800-dark-play_s1.png` chữ sáng rõ; `e2e/a11y.spec.ts` + preview `:4420` `axe-core` (`play/s1` dark & light) = `0` lỗi `serious`/`critical`. | **ĐẠT** |
| **3** | **Vùng chạm chip từ `>= 44×44 px` ở `N1` (Chẩn đoán & Hiệp 1)** | `N1ErrorBoss.tsx:449, 664` | Thêm `min-w-[44px] min-h-[44px] inline-flex items-center justify-center` cho cả `n1-diag-word-*` và `n1-r1-word-*`. Đo DOM thực tế trên `360×800` (`:4420`): Chẩn đoán 15 câu đạt `minW = 44 px, minH = 44 px, below44 = 0` (chip `"a"` ở câu 1 & câu 8 đo `44×44 px`); Hiệp 1 (`12/12` chip) đạt `minW = 44 px, minH = 44 px, below44 = 0`. | **ĐẠT** |
| **4** | **Khả năng focus bàn phím vùng cuộn `R3`** | `R3GapFiller.tsx:725-726` | Gắn `tabIndex={0}` và `aria-label="Đoạn văn câu hỏi"` trên khung cuộn `max-h-40 overflow-y-auto`. Đo DOM trên `:4420` xác nhận `tabindex="0"` / `tabIndex = 0`; `e2e/a11y.spec.ts` & preview `:4420` `axe-core` (`play/r3` dark & light) = `0` lỗi `serious`/`critical`. | **ĐẠT** |
| **5** | **Tín hiệu sống `J9` ở sảnh chờ `N1, N2, N4`** | `N1ErrorBoss.tsx:1014-1024`; `N2OverviewForge.tsx:297-307`; `N4InputGarden.tsx:741-751` | Thêm biểu trưng có class `lexi-idle-breathe` (`w-8 h-8`, `aria-hidden="true"`) bên cạnh pill tiêu đề. `audit-ui.mjs` trên `:4420` đo `anims = 1`, `J9 = 0` trên cả 12 lượt `N1/N2/N4 × (390×844, 1280×800) × (dark, light)` và hiển thị rõ ở `390x844-dark-play_n1/n2/n4.png`. | **ĐẠT** |
| **6** | **Khóa `L1` `clearedIds`, nhãn `L2/W2` & mở rộng `e2e/a11y.spec.ts`** | `L1TrapDetector.tsx:645-680`; `l1/engine.ts:2017-2031`; `L2DictationLadder.tsx:1293`; `W2WritingSprints.tsx:1120-1125, 1705, 1761`; `e2e/a11y.spec.ts:12-20` | `L1` đọc/ghi `l1_tier3_cleared_ids` trong Dexie `kv` và truyền `alreadyClearedEpisode` vào `computeL1MasteryXpAward` để chặn cày lặp `+50 Mastery XP` trên cùng episode; `L2` rút nhãn thẻ `"Thưởng"` thành `"Điểm ×2"` (vừa vặn trong `390x844-dark-play_l2.png`); `W2` bỏ `+20 XP` / `+{round.xpEarned} XP` khỏi toast & Recap; `e2e/a11y.spec.ts` mở rộng từ 6 lên 10 route (`40/40 PASS`). | **ĐẠT** *(lưu ý nhẹ HUD/test)* |

### 1.2. Đối chiếu 16 Bất biến (`INV-*` hệ thống & bộ bất biến dữ liệu `validate:data:release`)

| # | Mã / Nhóm Bất Biến | Bằng chứng xác minh trên `D:\English-wt\L2` | Trạng thái |
|---|---|---|---|
| 1 | **`INV-PED-01`** | `npx vitest run` pass toàn bộ suite `band` & `x1` (`893/893` test pass). | **ĐẠT** |
| 2 | **`INV-PED-02`** | `gradingV2.test.ts` (8/8) & `postcheck.test.ts` (9/9) pass cơ chế khoảng điểm, trích dẫn nguyên văn và cảnh báo n-gram Speaking. | **ĐẠT** |
| 3 | **`INV-PED-03`** | `W1` Draft 2 gate & `xp` test trong `893/893` vitest pass. | **ĐẠT** |
| 4 | **`INV-PED-04`** | `masteryEconomy.test.ts` (10/10) pass + `09e94fc` bổ sung khóa `l1_tier3_cleared_ids` cho `L1`, `emitProfileUpdated()` cho `S1`, và sửa copy Recap/toast `W2` (`L2` đổi `"Điểm ×2"`). | **ĐẠT** |
| 5 | **`INV-PED-05`** | `boss.test.ts` (7/7) & `s1-v2.test.tsx` (8/8) pass: Boss N1 choáng tại đấu trường, chỉ hạ khi sạch lỗi 3 bài `W1/S1` thật. | **ĐẠT** |
| 6 | **`INV-DATA-01`** | `listeningAnswer.test.ts` (56/56), `listeningAnswer.normalize.test.ts` (32/32), `listeningAnswer.dataset.test.ts` (3/3), `readingAnswer.test.ts` (14/14) pass. | **ĐẠT** |
| 7 | **`INV-DATA-02`** | `npm run validate:data:release` pass: `2207/2207` vocab audio, `841/841` speaking audio, `330` câu Reading `0` orphan `evidenceSpan`, `0` lỗi blind-solve. | **ĐẠT** |
| 8 | **`INV-DISK-01`** | Ngữ cảnh web/PWA giữ `dist/` sạch và `audio` cache theo cơ chế `src/core/audio/` (script vault ngoài worktree L2 không nằm trong scope web). | **ĐẠT** *(scope web)* |
| 9 | **`INV-PERF-01`** | `size-budget.mjs --strict-leaks` đạt: JS `#/` `160.89 KB` gz (`<= 250`), CSS `87.8 KB` (`<= 130`), max lazy `motion` `48.76 KB` gz (`<= 120`), precache `133` file `1312.82 KiB` (`<= 1500`). | **ĐẠT** |
| 10 | **`INV-UI-01`** | `qa:jargon = 0 / 295`, `qa:colors = 0 / 295`, `qa:contrast = 0 / 144`, `audit-ui` `0 px` tràn ngang trên 24 lượt, `e2e/a11y.spec.ts` `40/40` pass sau khi vá `R2/S1`. | **ĐẠT** |
| 11 | **`INV-PRIV-01`** | `size-budget.mjs --strict-leaks` `0` chuỗi rò dev/test vào `dist/assets/*`; `git status` không chứa `.mp3/.m4a/.pdf/.sqlite/.lexpack` cá nhân. | **ĐẠT** |
| 12 | **`INV-PROV` & `INV-AUDIO`** | `npm run validate:data:release` + `assets_credits.mjs`: `176/176` asset có credit, `177/177` SHA-256 khớp, `115` file `manifest.json` hợp lệ. | **ĐẠT** |
| 13 | **`INV-V1..V5`, `INV-C1..C3`** | `validate:data:release`: `2207` words, `762` collocations, `320` paraphrases, `230` error patterns, `150` placement vocab — `0` lỗi schema/INV. | **ĐẠT** |
| 14 | **`INV-P1..P3`, `INV-E1`, `INV-PV1`, `INV-M1`** | `validate:data:release`: `62` tips (`<= 25` từ), `4` chặng roadmap, `115` manifest SHA-256, `0` lỗi. | **ĐẠT** |
| 15 | **`INV-R1..R8`, `INV-L1..L7`** | `validate:data:release`: `24` Reading passages (`330` câu), `32` Listening episodes (`320` câu), `700` dictation items — `0` lỗi blind-solve/schema. | **ĐẠT** |
| 16 | **`INV-W1..W4`, `INV-S1..S4`** | `validate:data:release`: `50` cliches, `60` Task 2, `24` Task 1 visuals, `30` P1 / `40` P2 / `40` P3 / `80` phrases Speaking + `841/841` audio — `0` lỗi. | **ĐẠT** |

---

## 2. Bảng Số Đo Cổng Tự Động & Soi Ảnh Mắt Thật

| Cổng / Lệnh kiểm định | Kết quả đo thực tế trên `D:\English-wt\L2` | Ngưỡng / Trạng thái |
|---|---|---|
| `npx tsc --noEmit -p .` | **Exit 0** (`0` lỗi kiểu) | **ĐẠT** |
| `npx vitest run` | **Exit 0** · **`93` file / `893/893` test PASS** (`16.34s`) | **ĐẠT** |
| `npm run validate:data:release` | **Exit 0** · `2207/2207` vocab audio, `841/841` speaking audio, `176/176` credit, `177/177` SHA-256, `0` lỗi | **ĐẠT** |
| `npm run build` | **Exit 0** · `3053` modules (`20.70s`), PWA `133` entries (`1312.31 KiB`) | **ĐẠT** |
| `node scripts/qa/size-budget.mjs --strict-leaks` | **Exit 0** · JS `#/` **`160.89 KB`** gz (`<= 250`), CSS **`87.8 KB`** (`<= 130`), Max lazy **`48.76 KB`** gz (`motion`, `<= 120`), Precache **`1312.82 KiB`** (`<= 1500`), **`0` rò** dev/test | **ĐẠT** |
| `npm run qa:colors` / `qa:contrast` / `qa:jargon` | **Exit 0** · `colors: 0 / 295` file · `contrast: 0 / 144` cặp (`dark/light/exam`) · `jargon: 0 / 295` file | **ĐẠT** |
| `audit-ui.mjs` (`preview :4420`, 6 route × 2 vp × 2 theme) | **Exit 0** · **`0 CHẶN · 0 NẶNG · 0 NHẸ`** trên **24 lượt** (`play/r2, play/s1, play/l2, play/n1, play/n2, play/n4`; `0` tràn, `0` `<44px`, `0` `<12px`, `anims >= 1` mọi lượt) | **ĐẠT** |
| `npx playwright test e2e/a11y.spec.ts --project=chromium` | **Exit 0** · **`20/20 PASS`** (`1.8m`, 10 route × dark/light, `PW_PORT=5420 PW_CHANNEL=chrome`) | **ĐẠT** |
| `npx playwright test e2e/a11y.spec.ts --project=mobile` | **Exit 0** · **`20/20 PASS`** (`1.7m`, 10 route × dark/light, Pixel 7) | **ĐẠT** |
| Kiểm tra DOM trực tiếp trên `preview :4420` | **`N1` `360×800` Chẩn đoán (15 câu):** `minW=44 px, minH=44 px, below44=0`, chip `"a"` = `44×44 px` · **`N1` `360×800` Hiệp 1 (12 chip):** `minW=44 px, minH=44 px, below44=0` · **`R3` khung cuộn:** `tabindex="0"`, `tabIndex=0`, `aria-label="Đoạn văn câu hỏi"` · **`axe-core` preview (`play/r2, r3, s1` dark/light):** `0` `serious`/`critical` | **ĐẠT** |

### Soi ảnh mắt thật từ `out/lock-g7-b`
- **`390x844-light-play_r2.png` & `1280x800-light-play_r2.png` & `390x844-dark-play_r2.png`:** Đoạn văn `Source Serif 4` đạt tương phản cao rõ ràng ở cả Light lẫn Dark (hết lỗi nền tối/chữ sáng lộn ngược); thanh chọn 4 chế độ giấy hiển thị đầy đủ và bọc gọn ngay trên `390×844`.
- **`390x844-dark-play_s1.png` & `1280x800-dark-play_s1.png`:** 4 thẻ chế độ + icon 3D màu sắc nét, nút active `Training (có gợi ý & lặp câu 1 lần)` trên `1280×800` Dark hiển thị chữ hồng sáng dễ đọc trên nền `surface-2`.
- **`390x844-dark-play_l2.png`:** Thẻ `"Thưởng"` hiển thị `"Điểm ×2"` lọt gọn giữa thẻ, không còn chạm mép phải viền.
- **`390x844-dark-play_n1.png`, `390x844-dark-play_n2.png`, `390x844-dark-play_n4.png`:** Đều có biểu trưng thở nhẹ (`lexi-idle-breathe`) cạnh pill tên game, bố cục mobile gọn, `0` tràn ngang.

---

## 3. Danh sách lỗi `CHẶN / NẶNG / NHẸ`

- **Lỗi `CHẶN`:** **0**
- **Lỗi `NẶNG`:** **0**

| Mã | Mức (`LUAT.md`) | Vị trí (`file:line` / ảnh) | Mô tả chi tiết |
|---|---|---|---|
| **`NHẸ-01`** | `NHẸ` (`R8`) | `src/games/w2-writing-sprints/W2WritingSprints.tsx:1945`; `1280x800-light-play_r2.png` | HUD góc trên trong lúc đang chơi của `W2` (`+{liveSessionXp} XP`) và `R2` (`+0 XP`) vẫn gắn chữ `XP` cho điểm ván trong khi chỉ tiêu diệt/làm chủ mới cộng Mastery XP (DB và Recap ghi `0 XP` chính xác). |
| **`NHẸ-02`** | `NHẸ` (`R8`) | `src/games/l1-trap-detector/engine.ts:2020-2031`; `L1TrapDetector.tsx:645-680` | Cơ chế chống cộng lại XP theo `l1_tier3_cleared_ids` / `alreadyClearedEpisode` đã cài đặt và qua `tsc`/`vitest`, nhưng chưa có unit test riêng cho nhánh `alreadyClearedEpisode === true`. |
| **`NHẸ-03`** | `NHẸ` (`R5`) | `390x844-dark-play_n2.png` | Thẻ đề bài `N2` vẫn hiển thị pill `"Độ khó L1"` (không vi phạm `qa:jargon`, nhưng có thể đổi sang nhãn thân thiện người học ở lần tinh chỉnh sau). |

---

## 4. Bảng Điểm Rubric 10 Tiêu Chí Có Trọng Số (`KIEM-THU.md §3.1`) & Phán Quyết Cuối

| # | Tiêu chí | Trọng số | Điểm | Đóng góp | Lý do ngắn dẫn chứng cứ thực tế |
|---|---|---|---|---|---|
| **R1** | **Sư phạm** | 15% | **9.5** | 1.425 | `validate:data:release` 100% pass (2207 vocab, 841 speaking audio, 0 blind-solve/evidenceSpan), W1 Draft 2 gate, N1 Boss 3 bài thật, `L1` khóa `l1_tier3_cleared_ids`. |
| **R2** | **Cảm giác game** | 15% | **9.0** | 1.350 | Hết sạch `J9` ở `N1/N2/N4` (`390x844-dark-play_n1/n2/n4.png`, `audit-ui` 24/24 lượt `anims >= 1`), `L2` card `"Điểm ×2"` gọn trong `390x844-dark-play_l2.png`. |
| **R3** | **Juice** | 10% | **9.0** | 0.900 | `lexi-idle-breathe` nằm ngoài vùng chữ học (`J3`), `0` lỗi JS, `motion` lazy `48.76 KB gz` giữ vững ngân sách. |
| **R4** | **Mật độ & chất lượng hình + nhân vật** | 10% | **9.5** | 0.950 | `176/176` Fluent 3D & minh họa có credit + `177/177` SHA-256, `0` màu cứng (`qa:colors`), hiển thị sắc nét trên `play_l2`, `play_s1`, `play_n1`. |
| **R5** | **Thứ bậc & bố cục** | 10% | **9.2** | 0.920 | `0 px` tràn ngang trên 24 lượt `audit-ui`, thanh chọn giấy `R2` wrap gọn trên `390x844-light/dark-play_r2.png`, `L2` hết chạm viền; còn `NHẸ-03` nhãn `"Độ khó L1"` ở `N2`. |
| **R6** | **Đọc & truy cập** | 10% | **9.5** | 0.950 | `R2` Light/Dark (`390x844-light-play_r2.png`, `1280x800-light-play_r2.png`, `390x844-dark-play_r2.png`) & `S1` Dark (`1280x800-dark-play_s1.png`) rõ nét, `N1` `360×800` mọi chip `>= 44×44 px` (`"a"` `44×44`), `R3` `tabIndex=0`, `e2e/a11y.spec.ts` **`40/40 PASS`**, `qa:contrast` `0/144`. |
| **R7** | **Độ khó thích ứng** | 10% | **9.0** | 0.900 | Bộ test thích ứng & dữ liệu band 4.0–9.0 (`vitest` `893/893` + `validate:data:release` pass). |
| **R8** | **Thưởng & tiến bộ** | 5% | **9.2** | 0.460 | `L1` chặn farm lặp `l1_tier3_cleared_ids`, `S1` gọi `emitProfileUpdated()`, `W2` Recap bỏ `+20 XP`; trừ nhẹ vì HUD trong ván `R2/W2` vẫn ghi chữ `XP` và `L1 clearedIds` chưa có unit test riêng (`NHẸ-01/02`). |
| **R9** | **Vòng lặp hằng ngày** | 10% | **9.5** | 0.950 | `today/hub/settings` + 7 game trong `e2e/a11y.spec.ts` pass `40/40`, `today.test.ts` & `streak.tz.test.ts` pass, PWA precache `133` entries (`1312.82 KiB`). |
| **R10** | **Nhất quán & độ tin cậy** | 5% | **9.3** | 0.465 | `tsc` 0 lỗi, `vitest` 93/93 (`893/893`), `build` + `size-budget --strict-leaks` `0` rò, `qa:colors/contrast/jargon` `0`, `e2e/a11y.spec.ts` mở rộng đủ 10 route. |
| **TỔNG** | **Điểm có trọng số (`R1..R10`)** | **100%** | — | **`9.27 / 10`** | **ĐẠT NGƯỠNG** (`>= 9.0 / 10`, không tiêu chí nào `< 8.5`, `0 CHẶN`, `0 NẶNG`) |

### Phán quyết cuối cùng Cổng `G7`: **`ĐẠT CỔNG G7`**
- Toàn bộ `2 CHẶN` (`R2` tương phản, `S1` tương phản nút training dark) và `3 NẶNG` (`N1` chip `< 44px`, `R3` `tabIndex=0`, `N1/N2/N4` `J9`) cùng hạng mục `L1 clearedIds` & `e2e/a11y.spec.ts` của vòng trước đã được vá triệt để trên `09e94fc` và kiểm chứng trực tiếp bằng lệnh, DOM thực tế, `axe-core` và ảnh chụp `vite preview :4420`.
- `3 NHẸ` còn lại không ảnh hưởng tính đúng sư phạm, khả năng truy cập hay độ ổn định phát hành; đủ điều kiện mở khóa hợp nhất `G7`.
