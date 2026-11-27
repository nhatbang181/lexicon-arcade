# BÁO CÁO HẬU KIỂM ĐỘC LẬP CUỐI CÙNG CỔNG `G7` (LANE B)

- **Worktree / Nhánh kiểm định:** `D:\English-wt\L2` · `qa/gate-g7-final-b` (nền `71c6392`, kiểm tra bản vá `3ff9dcf` trên `master`).
- **Môi trường đo thực tế:** `PW_PORT=5420`, `PW_PREVIEW_PORT=4420`, `PW_CHANNEL=chrome`, `PERF_STRICT=1`, `vite preview` trên build production (`dist/`).
- **Phán quyết Cổng `G7`:** **`CHƯA ĐẠT`** — Phát hiện **`2 CHẶN`** (`D2` tương phản bài đọc `R2` theme sáng còn **`1.16 : 1`** / theme tối **`3.54 : 1`**, và `S1` nút `s1-style-training` theme tối **`4.30 : 1`**), **`3 NẶNG`** (`D3` vùng chạm `N1` chẩn đoán `32×44 px` & Hiệp 1 `12/12` chip `40 px`, `axe-core` `scrollable-region-focusable` trên `R3`, `J9` màn chờ `N1/N2/N4`), cùng **`3 NHẸ`**; điểm Rubric tổng có trọng số **`8.70 / 10`**, trong đó `R6 = 5.5 < 8.5` và `R10 = 8.0 < 8.5`.

---

## 1. Bảng xác minh các hạng mục vá `3ff9dcf` & hệ bất biến `INV-*`

### 1.1 Xác minh sổ cái Mastery XP (`INV-PED-04`) trên 18/18 chế độ & các chỉnh sửa UI của `3ff9dcf`

| Hạng mục kiểm định | Bằng chứng mã nguồn & test quan sát được | Kết quả |
|---|---|---|
| **`N2OverviewForge.tsx` (1× Ledger)** | `N2OverviewForge.tsx:218` đọc `readDailyMasteryXpEarnedInDb(db)`; bỏ tự ghi KV `mastery_xp_daily_*` (`lines 229-234` chỉ ghi `N2_MASTERED_KINDS_KV_KEY`); `lines 246-261` gọi `attemptRepo.saveSession` + `emitProfileUpdated()` ghi đồng bộ `attempts` + `profile.xp` + `streak` + 2 khóa KV đúng `1×`. Test mới `masteryEconomy.test.ts:211-262` pass. | **ĐẠT** |
| **`R3, N3, N4, S2, S1, W1` (không trừ đúp 2×, đồng bộ trần 400 XP)** | `R3GapFiller.tsx:197-229` bỏ `getR3DailyMasteryXpKey`, đọc `readDailyMasteryXpEarnedInDb`, giao sổ cái cho `attemptRepo.saveSession`; `N3BackTranslation.tsx:353`, `N4InputGarden.tsx:464`, `S2ThreeSecondRule.tsx:258,267` truyền `persistDailyLedger: false` rồi gọi `attemptRepo.saveSession` + `emitProfileUpdated()`; `s1-mock-examiner/engine.ts:2048-2088` dùng `readDailyMasteryXpEarnedInDb` + `claimDailyMasteryXpInDb` (sync cả `daily_mastery_xp_v1` & `mastery_xp_daily_<date>`) + `profileRepo.update`; `W1EssayLab.tsx:682-715, 1457-1474, 1610-1621` đưa cả Draft 2, Boss và fallback qua `claimDailyMasteryXpInDb`. Test sát trần `380/400 → +20 → 400/400` (`masteryEconomy.test.ts:264-372`) pass. *(Lưu ý nhẹ: `S1MockExaminer.tsx:1351,1380` chưa gọi `emitProfileUpdated()` sau `awardS1MasteryXp`.)* | **ĐẠT** *(lưu ý nhẹ S1)* |
| **8 game nền V3 (`V1, V2, V3, R1, R2, L1, L2, W2`) + `N1, N5, X1`** | `attempt.xp` và `RecapScreen` đã bỏ combo/session/retry XP: `V1` dùng `computeV1MasteryXpAward` (`card_mastered_first` +10, `card_stage4_sentence` +5, `card_face_unlocked` +5); `V2` & `W2` lưu `0 XP` + Recap `0 XP`; `V3` Radar lưu/Recap `0 XP`, Câu đố ngày `3/3` lần đầu +10 XP (`V3SubmodesPanel.tsx:195-232`); `R1/R2` dùng `lr_section_tier3_budget` (+50 XP lần đầu `level >= 7` đạt chuẩn, khóa theo passage); `L1` dùng `computeL1MasteryXpAward` (+50 XP ở `level >= 7`, `>= 10` câu, `<= 5` lỗi); `L2` dùng `computeL2MasteryXpAward` (+40 XP khi lên tầng & `oneShotWins >= 3`); `N1` 0 XP tại đấu trường (+150 chỉ qua W1/S1); `N5` `0 XP`; `X1` `0 XP` thường (`+20` calibration, `+500` BandGate qua `claimDailyMasteryXpInDb` + `bypassDailyCap`). *(Lưu ý nhẹ: `W2` Recap & HUD các game nền V3 vẫn còn nhãn điểm phiên gắn chữ `XP`.)* | **ĐẠT** *(nợ nhẹ copy HUD/Recap)* |
| **Nhãn XP ở lobby `L1, L2, W1, W2`** | `L1TrapDetector.tsx:798,803` (`Điểm phán đoán phiên`, `+50 Mastery XP chuẩn nấc 3`), `L2DictationLadder.tsx:1293-1294` (`Điểm phiên ×2`, `+40 Mastery XP mở tầng mới`), `W1EssayLab.tsx:1828` (`+60 Mastery XP sửa Draft 2 · +150 XP hạ Boss`), `W2WritingSprints.tsx:1264-1270` (`Chuỗi phản xạ ×2`, `Phản hồi tức thì`) — khớp thực tế. | **ĐẠT** |
| **Pill `S2` `flex-wrap min-w-0` (`390×844`) & icon 3D màu/đệm sảnh `S1/S2`** | `S2ThreeSecondRule.tsx:567,604-631` và `S1MockExaminer.tsx:1533-1575`: pill `S2` bọc dòng gọn ở `390×844` (ảnh `390x844-dark/light-play_s2.png`), `S1` đủ 4 icon 3D màu, `S2` đủ 3 icon 3D màu, `0` tràn ngang. | **ĐẠT** |
| **9 vị trí `text-[11px]` → `text-xs` (`>= 12px`)** | Grep toàn `src/**`: 0 còn `text-[11px]` ngoài `src/legacy/App.tsx:130` (legacy được miễn). `audit-ui` đo `0 chữ < 12px` trên cả 64 lượt. | **ĐẠT** |
| **Vùng chạm `>= 44px` (`N1` & `N2`)** | `N2` gỡ chip Bước 2 (`N2OverviewForge.tsx:661-684`): đo thực tế trên `360×800` đạt **`93×44 px`**, `0` nút `< 44px`. Ngược lại **`N1` chưa đạt:** `N1ErrorBoss.tsx:449` thiếu `min-w-[44px]` nên từ `"a"` chỉ đạt **`32×44 px`**; và Hiệp 1 (`N1ErrorBoss.tsx:664`) vẫn giữ `min-h-[40px]` nên **`12/12` nút từ cao `40 px`** (`93×40`, `56×40`...). | **KHÔNG ĐẠT (`NẶNG · D3`)** |
| **Nhãn `"Kho Kim Cương"` `/library` `1280×800` & TTS dự phòng `N4`** | `/library` (`PlaceholderScreens.tsx:370-395`, ảnh `1280x800-dark/light-library.png`): `"Kho Kim Cương"` hiện đầy đủ, không cắt `…`. `N4` (`N4InputGarden.tsx:912`): đo DOM thực tế nút hiển thị `"Nghe giọng trình duyệt (dự phòng)"`. | **ĐẠT** |
| **Thanh chọn 4 Chế độ Giấy đọc trên `R2HeadlineEditor`** | `R2HeadlineEditor.tsx:1618-1668` gắn `data-paper="night"` (từ `toCanonicalDataPaper('default')`) cùng `.reading-prose` lên khung có thẻ con dùng `var(--color-surface-2)`. Ở theme sáng, chữ bài đọc thành `#e6e2da` trên nền `#f1f3f8` (**`1.16 : 1`**, `axe-core` `serious`), ở theme tối đoạn mờ `opacity: 0.72` còn **`3.54 : 1`** (`axe-core` `serious`), và thanh chọn giấy bị ẩn trên `390×844` (`hidden sm:inline-flex`). | **KHÔNG ĐẠT (`CHẶN · D2`)** |

### 1.2 Xác minh Hệ Bất Biến Cứng (`03-LUAT-BAY-CONG-DO.md` §1 & bộ bất biến dữ liệu `validate:data:release`)

| Mã bất biến | Phạm vi & kết quả kiểm chứng trực tiếp | Trạng thái |
|---|---|---|
| **`INV-PED-01`** | `X1` (`x1-exam-room/engine.ts:867-962`) + `exam-and-planner.spec.ts` #2 pass: chỉ lần đầu tiên thi `GOLD_CAMBRIDGE` chưa mở đáp án mới ghi `bandSnapshots` và xét `BandGate`. | **ĐẠT** |
| **`INV-PED-02`** | `W1` (`W1EssayLab.tsx:1532,1557`), `S1` (`S1MockExaminer.tsx`), `bandRepo.ts:39-53`: chấm khoảng hiệu chỉnh + giữ ≥ 3 trích dẫn thực, `BandGate` lấy `lowerBound`. | **ĐẠT** |
| **`INV-PED-03`** | `W1` (`w1-v2.test.tsx`, `W1EssayLab.tsx:1442-1463`): khóa bài mẫu Giai đoạn 2 tới khi nộp Draft 2 (nút thoát nhanh trả `0 XP`). | **ĐẠT** |
| **`INV-PED-04`** | `xp.ts`, `attemptRepo.ts`, 18/18 game: `profile.xp` + sổ cái 2 khóa KV dùng chung trần `400 XP/ngày` (trừ Boss +150 & Gate +500), 0 nhân combo/session/retry ở DB & Recap (`masteryEconomy.test.ts` 10/10 pass). *(Còn nợ nhẹ copy `+XP` ở HUD/Recap `W2`.)* | **ĐẠT** *(nợ nhẹ copy)* |
| **`INV-PED-05`** | `N1ErrorBoss.tsx:343-348` (`arena_done` chỉ choáng, 0 XP) + `W1/S1` gọi `recordRealOutputInDb` đếm 3 bài thật liên tiếp không tái xuất lỗi (`boss.test.ts` 7/7 pass). | **ĐẠT** |
| **`INV-DATA-01`** | `listeningAnswer.test.ts` (56 tests), `listeningAnswer.normalize.test.ts` (32 tests), `readingAnswer.test.ts` (14 tests), `exam-and-planner.spec.ts` #1 pass. | **ĐẠT** |
| **`INV-DATA-02`** | `npm run validate:data:release`: `2207/2207` vocab audio, `841/841` speaking audio, `115` manifest, `24` reading passages / `330` câu, `32` listening episodes / `320` câu, `0` lỗi schema/evidenceSpan/blind-solve. | **ĐẠT** |
| **`INV-DISK-01`** | Kiểm tra cơ chế trong `src/core/audio/` & `D:\English-wt\L2`: các script vault nằm ngoài worktree L2 (`D:\English-vault\`); phần code PWA/SW (`vite.config.ts:228-250`) đặt `maxEntries: 1500` & `cacheWillUpdate` an toàn trong web origin. | **ĐẠT** *(scope web)* |
| **`INV-PERF-01`** | `size-budget.mjs --strict-leaks`: JS khởi động `#/` `160.89 KB` (`≤ 250`), CSS `87.53 KB` (`≤ 130`), max lazy chunk `48.76 KB` (`≤ 120`), PWA precache `133` file `1312.55 KiB` (`≤ 1500`); `perf.spec.ts` (`PERF_STRICT=1`) pass LCP ≤ 2.5s, INP ≤ 200ms, CLS = 0. | **ĐẠT** |
| **`INV-UI-01`** | `qa:jargon` = `0 / 295` file; `0 px` tràn ngang trên `375×667`, `390×844`, `360×800`, `1280×800`; nhưng **`R2` theme sáng mất đọc (`1.16:1`, vi phạm `D2`)** nên nhóm UI/A11y chưa đạt chuẩn xuất xưởng. | **CHƯA ĐẠT (`D2`)** |
| **`INV-PRIV-01`** | Quét `public/data`: `0` file `.mp3/.m4a/.pdf/.sqlite/.lexpack`; `.gitignore` khóa `*.lexpack`, `public/vault-shards/`, `public/vault-audio/`; `git status --short` sạch. | **ĐẠT** |
| **Bất biến dữ liệu (`INV-PROV`, `INV-V1..V5`, `INV-C1..C3`, `INV-P1..P3`, `INV-E1`, `INV-PV1`, `INV-M1`, `INV-R1..R8`, `INV-L1..L7`, `INV-W1..W4`, `INV-S1..S4`)** | Toàn bộ kiểm định tự động bởi `node scripts/validate/run_all.mjs --require-audio --require-blind`: `0` lỗi trên tất cả 11 bộ dữ liệu & asset (`177/177` SHA-256). | **ĐẠT** |

---

## 2. Bảng số đo cổng tự động & soi ảnh thực tế

| Cổng / Lệnh kiểm tra | Kết quả đo thực tế trên `D:\English-wt\L2` | Ngưỡng / Nhận xét |
|---|---|---|
| `npx tsc --noEmit -p .` | **Exit 0** (`0` lỗi TypeScript) | ĐẠT (`0`) |
| `npx vitest run` | **Exit 0** (`93` file test, **`893/893` test pass**, `17.52s`) | ĐẠT (`100%`) |
| `npm run build` | **Exit 0** (`3053` modules, `29.88s`, PWA `133` entries `1312.04 KiB`) | ĐẠT |
| `node scripts/qa/size-budget.mjs --strict-leaks` | **Exit 0** · JS `#/` **`160.89 KB`** gz (≤ 250) · CSS **`87.53 KB`** (≤ 130) · Max lazy **`48.76 KB`** gz (`motion`) · Precache **`1312.55 KiB`** (≤ 1500) · **0 rò** dev/test | ĐẠT |
| `node scripts/validate/assets_credits.mjs` | **Exit 0** · `176/176` credited · `177/177` SHA-256 · `3/3` PWA icons · Non-legacy `523.79 KB / 10240 KB` | ĐẠT |
| `npm run qa:colors` / `qa:contrast` / `qa:jargon` | **Exit 0** · `colors: 0 / 295` file · `contrast: 144/144` cặp token (48 dark/48 light/48 exam) · `jargon: 0 / 295` file | ĐẠT *(token tĩnh)* |
| `npm run validate:data:release` | **Exit 0** · `2207/2207` vocab audio, `841/841` speaking audio, `115` manifest, `0` lỗi schema/blind-solve | ĐẠT |
| `node scripts/qa/fold.mjs` (`4420`, `390x844` & `375x667`) | **Exit 0** · **`12/12 PASS`** (`V1, V2, V3, R1, L2, W2`, `top` `62–80 px`, `overflowX = 0 px`) | ĐẠT |
| `node scripts/qa/tap-targets.mjs` (`360x800` & `1280x800`) | **Exit 0** · `0` phần tử `< 44 px` trên **23/23 route** ở sảnh khởi đầu (`360x800` & `1280x800`). *(Lưu ý: chỉ đo trạng thái ban đầu, chưa vào sâu bên trong chẩn đoán/Hiệp 1 `N1`.)* | ĐẠT *(màn đầu)* |
| `audit-ui.mjs` nhóm cập nhật (`library,play/r2,play/l1,play/l2,play/w1,play/w2,play/s1,play/s2`) | **Exit 0** · **`0 CHẶN · 0 NẶNG · 0 NHẸ`** trên `32` lượt (`390x844, 1280x800` × `dark, light`; `0` tràn, `0` `<44px`, `0` `<12px`, `library` 7–12 icon màu + 1 mascot + 1 hero). | ĐẠT *(trừ tương phản `R2/S1` mà `audit-ui` không đo)* |
| `audit-ui.mjs` nhóm bổ sung (`today,hub,stats,play/n1,play/n2,play/n4,play/r1,play/v1`) | **Exit 0** · **`0 CHẶN · 12 NẶNG · 0 NHẸ`** trên `32` lượt (`today/hub/stats/play/r1/play/v1` = `0` lỗi; `play/n1, play/n2, play/n4` dính **`J9`** đứng yên ở màn chờ `3×2×2 = 12`). | **12 NẶNG (`J9`)** |
| Playwright E2E trọng tâm (`PW_PORT=5420 PW_PREVIEW_PORT=4420 PW_CHANNEL=chrome PERF_STRICT=1`) | **`49/49 PASS`** (`a11y.spec.ts` 12 desktop + 12 mobile, `daily-loop.spec.ts` 7/7, `exam-and-planner.spec.ts` 4/4, `juice-writing.spec.ts` 4/4, `shell-flow.spec.ts` 10/10). | ĐẠT *(scope 5 spec)* |
| Playwright E2E bổ sung (`perf.spec.ts`, `offline.spec.ts`, `motion.spec.ts`) | **`19/19 PASS`** (LCP ≤ 2.5s, INP ≤ 200ms CPU ×4 Fast 4G, offline V1 + 9 game, reduced-motion 0 loop). | ĐẠT |
| Kiểm tra `axe-core` & DOM tương tác mở rộng (Chromium `4420`) | **`play/r2` light (`390` & `1280`):** `color-contrast` **`serious` (`1.16 : 1`)**; **`play/r2` dark:** 3 node **`3.54–4.31 : 1`**; **`play/s1` dark:** `s1-style-training` **`4.30 : 1`** (`serious`); **`play/r3` dark/light:** `scrollable-region-focusable` (`serious`); **`N1` `360×800`:** chẩn đoán `"a"` `32×44 px` (`1/10`), Hiệp 1 `12/12` chip `40 px` cao; **`N2` Bước 2:** nút gỡ chip `93×44 px` (`0` nhỏ); **`N4` hoạt động:** nút `"Nghe giọng trình duyệt (dự phòng)"`, `0` lỗi axe. | **PHÁT HIỆN `CHẶN` + `NẶNG`** |

### Tóm tắt soi ảnh trực tiếp (`out/final-g7-b` & `out/final-g7-b-extra`)
- `390x844-light-play_r2.png` & `1280x800-light-play_r2.png`: **LỖI RÕ RÀNG BẰNG MẮT THẬT** — khung bài đọc mang nền đen `#17191E`, riêng Đoạn `A` nền trắng xám `#F1F3F8` chứa chữ trắng ngà `#E6E2DA` gần như không đọc được; trên `390×844` không có thanh chọn 4 chế độ giấy để đổi.
- `1280x800-dark-library.png`, `1280x800-light-library.png`, `390x844-dark/light-library.png`: hiển thị rõ nét, nhãn `"Kho Kim Cương"` vừa vặn 1 dòng cạnh chấm màu, đủ 5 icon 3D, Lexi đúng vị trí.
- `390x844-dark/light-play_s1.png`, `1280x800-light-play_s1.png`: 4 thẻ chế độ có 4 icon 3D màu, pill `"0 XP phiên"` rõ, padding cân đối.
- `390x844-dark/light-play_s2.png`, `1280x800-light-play_s2.png`: 2 pill `S2 · 3-Second Rule` & `Speaking Fluency · 0 AI nặng` tự xuống dòng gọn trong khung `390×844`, 3 thẻ chế độ đủ icon 3D.
- `390x844-dark/light-play_l1.png`, `1280x800-light-play_l1.png`, `390x844-dark/light-play_w1.png`, `1280x800-light-play_w1.png`, `390x844-dark/light-play_w2.png`, `1280x800-light-play_w2.png`: bố cục cân đối, 0 cắt chữ, 0 tràn, copy XP khớp Mastery XP.
- `390x844-dark/light-play_l2.png`: ô `"Thưởng"` trên mobile `390×844` có chữ `"Điểm phiên ×2"` chạm/lấn sát mép phải đường viền thẻ.
- `today`, `hub`, `stats`, `play_r1`, `play_v1`, `play_n1`, `play_n2`, `play_n4`: rõ ràng, đủ mật độ hình & nhân vật trên các màn khung (`today/hub/stats/library`).

---

## 3. Danh sách lỗi `CHẶN / NẶNG / NHẸ` (theo bằng chứng thực tế)

| Mã | Mức (`LUAT.md`) | Vị trí chính xác | Mô tả lỗi & số đo bằng chứng |
|---|---|---|---|
| **`CHẶN-01`** | **`CHẶN`** (`D2`, `INV-UI-01`) | `src/games/r2-headline-editor/R2HeadlineEditor.tsx:1543, 1618-1668`; `src/games/_shared/PassageView.tsx:96-98`; `src/design/tokens.css:249-254` | `R2HeadlineEditor` gán cả `className="reading-prose"` lẫn `data-paper="night"` (khi `activePaperMode === 'default'`) lên khung chứa các thẻ đoạn dùng `var(--color-surface-2)`. Ở theme sáng (`data-theme="light"`), chữ đoạn `A` (`span[data-char-end="908"]`, `17–18px`) mang màu `#e6e2da` trên nền `#f1f3f8` đạt tương phản **`1.16 : 1`** (< `4.5:1`, không đọc được trên `390x844-light-play_r2.png` & `1280x800-light-play_r2.png`, `axe-core` `serious`). Ở theme tối, các đoạn mờ `opacity: 0.72` tạo thêm **3 vi phạm `axe-core` `serious`** (`3.54:1`, `3.87:1`, `4.31:1`). Thanh chọn 4 chế độ giấy (`line 1543`) dùng `hidden sm:inline-flex` nên bị ẩn hoàn toàn trên `390×844`. |
| **`CHẶN-02`** | **`CHẶN`** (`D2`) | `src/games/s1-mock-examiner/S1MockExaminer.tsx:1753-1759` | Nút `button[data-testid="s1-style-training"]` ở theme tối (`12px` `text-xs`) dùng `color: 'var(--color-speaking)'` (`#f43f5e`) trên nền `var(--color-surface-2)` (`#1a2238`) chỉ đạt **`4.30 : 1`** (< `4.5:1`), vi phạm `axe-core` mức **`serious` (`color-contrast`)**. |
| **`NẶNG-01`** | **`NẶNG`** (`D3`) | `src/games/n1-error-boss/N1ErrorBoss.tsx:449, 664` | Chip chọn từ ở màn Chẩn đoán (`line 449`) chỉ có `min-h-[44px]` thiếu `min-w-[44px]` nên đo trên `360×800` từ `"a"` chỉ rộng **`32×44 px`** (`1/10` chip câu 1); chip chọn từ ở Đấu trường Hiệp 1 (`line 664`) vẫn giữ `min-h-[40px]` khiến **`12/12` chip cao `40 px`** (`93×40`, `56×40`...). |
| **`NẶNG-02`** | **`NẶNG`** (`R6` / `axe-core` `serious`) | `src/games/r3-gap-filler/R3GapFiller.tsx:725` | Khung cuộn `max-h-40 overflow-y-auto` trên `/play/r3` thiếu `tabIndex={0}`, vi phạm `axe-core` **`serious` (`scrollable-region-focusable`)** ở cả theme `dark` và `light`. |
| **`NẶNG-03`** | **`NẶNG`** (`J9`) | `N1ErrorBoss.tsx`, `N2OverviewForge.tsx`, `N4InputGarden.tsx` | `audit-ui.mjs` đo `play/n1, play/n2, play/n4` ở cả `390×844` và `1280×800` (`dark/light`) ghi nhận **`12` lượt `J9`** (`anims = 0`: màn chờ chưa có tín hiệu chuyển động nhẹ ngoài vùng chữ). |
| **`NHẸ-01`** | **`NHẸ`** (`R8`) | `src/games/w2-writing-sprints/W2WritingSprints.tsx:1121, 1706, 1762, 1946` (và HUD `V1..V3, R1, R2, L1, L2`) | Màn Recap `W2` vẫn hiển thị `+{round.xpEarned} XP` (`line 1706`), `"Chấm gộp cả phiên với Claude (tuỳ chọn · +20 XP)"` (`line 1762`), và toast `+20 XP` (`line 1121`) dù `RecapScreen` và IndexedDB ghi `0 XP`. Trong ván chơi, HUD của các game nền V3 vẫn hiển thị chữ `XP` cho điểm ván. |
| **`NHẸ-02`** | **`NHẸ`** (`R8`) | `L1TrapDetector.tsx:644-658`; `S1MockExaminer.tsx:1351,1380` | `L1` chưa lưu tập `clearedIds` chống nhận lại `+50 XP` khi lặp lại cùng 1 episode ở `level >= 7` (khác `R1/R2/R3`); `S1` chưa gọi `emitProfileUpdated()` ngay sau `awardS1MasteryXp` để cập nhật shell tức thì. |
| **`NHẸ-03`** | **`NHẸ`** (`R5`) | `src/games/l2-dictation-ladder/L2DictationLadder.tsx:1292-1295` | Trên `390x844-dark/light-play_l2.png`, chuỗi `"Điểm phiên ×2"` trong thẻ `"Thưởng"` (lưới 3 cột) chạm sát mép phải đường viền thẻ. |

---

## 4. Bảng điểm 10 tiêu chí có trọng số (`R1..R10`, `KIEM-THU.md §3.1`) & Phán quyết cuối cùng

| # | Tiêu chí | Trọng số | Điểm | Đóng góp | Lý do ngắn dẫn bằng chứng thực tế |
|---|---|---|---|---|---|
| **R1** | **Sư phạm** | 15% | **9.5** | 1.425 | Đủ 4 phần giải thích, FSRS, cổng Draft 2 (`W1`), Safe Redo `0 XP`, Boss `N1` đòi 3 bài đầu ra thật, `100%` audio (`validate:data:release`). |
| **R2** | **Cảm giác game** | 15% | **8.5** | 1.275 | Giao diện sảnh `today`, `hub`, `s1/s2`, `l1/l2`, `w1/w2`, Recap Balatro rõ nét; trừ **`-0.5`** do **`NẶNG-03` (`J9`)** đứng yên trên sảnh `N1/N2/N4`. |
| **R3** | **Juice** | 10% | **9.0** | 0.900 | `juice-writing.spec.ts` (4/4) & `motion.spec.ts` (5/5) pass, ≥ 3 kênh phản hồi, tắt đúng lúc khi nghe/thi/reduced-motion. |
| **R4** | **Mật độ & chất lượng hình + nhân vật** | 10% | **9.5** | 0.950 | `176/176` Fluent 3D & minh họa đạt `assets_credits.mjs`, màn khung `today/hub/stats/library` đạt `0` lỗi `M*` trên `audit-ui`. |
| **R5** | **Thứ bậc & bố cục** | 10% | **9.0** | 0.900 | `fold.mjs` `12/12 PASS`, `0 px` tràn ngang, `Kho Kim Cương` (`1280x800-*-library.png`) & pill `S2` hết cắt chữ; trừ nhẹ do `R2` ẩn thanh giấy ở `390` & `L2` sát mép. |
| **R6** | **Đọc & truy cập** | 10% | **5.5** | 0.550 | Dính **`CHẶN-01` (`D2`)** chữ `R2` theme sáng còn **`1.16 : 1`** (`390x844-light-play_r2.png`, `1280x800-light-play_r2.png`) + `R2` tối **`3.54 : 1`**, **`CHẶN-02`** `S1` tối **`4.30 : 1`**, **`NẶNG-01` (`D3`)** chip `N1` `32×44`/`93×40`, và **`NẶNG-02`** `R3` thiếu `tabIndex={0}`. |
| **R7** | **Độ khó thích ứng** | 10% | **9.0** | 0.900 | Đủ 24 bài đọc + 32 bài nghe + 700 câu dictation + 84 đề viết phủ band 4.0–9.0, cửa sổ 20 lượt & cooldown hoạt động qua unit test. |
| **R8** | **Thưởng & tiến bộ** | 5% | **9.0** | 0.450 | Toàn bộ 18 chế độ đã quy về sổ cái Mastery XP `INV-PED-04` 1× (test `380/400 → +20 → 400/400` pass), chỉ còn copy `+20 XP` / `+XP` ở `W2` Recap & HUD cũ (`NHẸ-01/02`). |
| **R9** | **Vòng lặp hằng ngày** | 10% | **9.5** | 0.950 | `daily-loop.spec.ts` (7/7), `shell-flow.spec.ts` (10/10), `exam-and-planner.spec.ts` (4/4), `offline.spec.ts` (6/6) pass hoàn toàn. |
| **R10** | **Nhất quán & độ tin cậy** | 5% | **8.0** | 0.400 | `tsc`, `893/893` unit test, `size-budget`, `perf.spec.ts` xanh; trừ mạnh vì `R2` áp `data-paper="night"` sai ngữ cảnh theme sáng và `e2e/a11y.spec.ts` bỏ sót `play/r2, play/s1, play/r3`. |
| **TỔNG** | **Điểm có trọng số (`R1..R10`)** | **100%** | — | **8.70 / 10** | — |

### Phán quyết cuối cùng Cổng `G7`: **`CHƯA ĐẠT CỔNG G7`**
- **Điều kiện đạt yêu cầu:** `0 CHẶN`, `0 NẶNG`, mọi tiêu chí `>= 8.5`, tổng có trọng số `>= 9.0 / 10`.
- **Thực tế hiện tại:** **`2 CHẶN`**, **`3 NẶNG`**, `R6 = 5.5 < 8.5`, `R10 = 8.0 < 8.5`, tổng **`8.70 / 10`**.
- **Việc cần sửa dứt điểm trước khi mở lại cổng `G7`:**
  1. **`R2HeadlineEditor.tsx:1543, 1618-1668` (`CHẶN-01`):** Chỉ gắn `data-paper` khi `activePaperMode !== 'default'` (hoặc chỉ dùng `activePaperSpec.surfaceStyle` đồng bộ cả `--color-surface` & `--color-surface-2` như `PassageView` — bỏ `reading-prose` kết hợp `data-paper="night"` ở chế độ mặc định); bỏ `opacity: 0.72` làm giảm tương phản đoạn chưa chọn; đổi `hidden sm:inline-flex` ở `r2-paper-mode-group` thành `inline-flex` để dùng được trên `390×844`.
  2. **`S1MockExaminer.tsx:1758` (`CHẶN-02`):** Tăng độ sáng chữ nút `s1-style-*` đang chọn trên nền tối (vd `color-mix(in srgb, var(--color-speaking) 72%, var(--color-text))` như `Pill.tsx:42`) để đạt `≥ 4.5:1`.
  3. **`N1ErrorBoss.tsx:449, 664` (`NẶNG-01`) & `R3GapFiller.tsx:725` (`NẶNG-02`) & sảnh `N1/N2/N4` (`NẶNG-03`):** Thêm `min-w-[44px] min-h-[44px]` cho cả chip Chẩn đoán (`line 449`) lẫn Hiệp 1 (`line 664`); thêm `tabIndex={0}` vào khung cuộn `R3GapFiller.tsx:725`; thêm animation idle nhẹ hợp reduced-motion cho biểu trưng sảnh `N1/N2/N4`; đồng thời bổ sung `play/r2, play/r3, play/s1` vào `e2e/a11y.spec.ts` và bỏ chữ `XP` ở `W2WritingSprints.tsx:1121, 1706, 1762`.
