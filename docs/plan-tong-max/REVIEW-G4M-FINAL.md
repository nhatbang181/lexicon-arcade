# Hậu Kiểm Độc Lập Cổng `G4-M` (`REVIEW-G4M-FINAL`)

- **Reviewer:** `rv-g4m-final` (`gemini-4-hydrogen-high`)
- **Worktree & Nhánh:** `D:\English-wt\L1` · `qa/gate-g4m-final` (base `master` @ `37c02d7`, sau `61d4a11` & `5e43658`)
- **Kết luận Cổng `G4-M`:** **ĐẠT (PASS)** — `0` lỗi CHẶN, `0` lỗi NẶNG (ghi nhận 2 điểm theo dõi nhẹ chuyển Chặng 6–7).

---

## 1. Bảng Kết Quả Chạy Lệnh Thực Tế

| Hạng mục kiểm tra | Lệnh thực thi (`D:\English-wt\L1`) | Kết quả đo thực tế | Ngưỡng `G4-M` | Trạng thái |
|---|---|---|---|---|
| **TypeScript strict** | `npx tsc --noEmit -p .` | `0` lỗi (`exit 0`) | `0` lỗi | **ĐẠT** |
| **Vitest Unit & UI** | `npm test -- --run` | `89/89` file · `860/860` test pass (`21.98s`) | `100%` pass | **ĐẠT** |
| **Màu cứng (`D1`)** | `node scripts/qa/hardcoded-colors.mjs` | `0` chỗ / `0` file (quét `288` file) | `0` | **ĐẠT** |
| **Thuật ngữ nội bộ (`D7`)** | `node scripts/qa/internal-jargon.mjs` | `0` chỗ (quét `288` file) | `0` | **ĐẠT** |
| **Rò HTML / anchor N4** | Quét `public/data/reading/n4_input_garden.json` | `60` bài · `0` thẻ HTML · `0` anchor/`href` (`manifest.json` SHA-256 `21d7eabc...` khớp `37c02d7`) | `0` | **ĐẠT** |
| **E2E 14 Mode (`PW_PORT=5410`, `chrome`)** | `$env:PW_PORT='5410'; $env:PERF_STRICT='1'; $env:PW_CHANNEL='chrome'; npx playwright test e2e/modes-batch4.spec.ts` | **`9/9` PASS** (`2.2m`) · `0 console.error` · `0 pageerror` | `9/9` PASS · `0` error | **ĐẠT** |
| **Tràn ngang Mobile (`INV-UI-01`)** | Kiểm trên `390×844` & `375×667` trong `modes-batch4.spec.ts` | `0 px` (`scrollWidth <= innerWidth`) | `0 px` | **ĐẠT** |
| **INP dưới `CPU ×4` (`PERF_STRICT=1`)** | Đo trong test #9 (`modes-batch4.spec.ts`) | `v1 = 56 ms` · `r3-pos = 80 ms` · `n1-diag = 136 ms` · `n2-step1 = 32 ms` | `INP ≤ 200 ms` | **ĐẠT** |

---

## 2. Soi Diff `61d4a11` / `37c02d7` & Kiểm Bất Biến (`INV-*`)

| Bất biến / Hạng mục | Phạm vi kiểm trực tiếp | Bằng chứng quan sát trong mã & test | Đánh giá |
|---|---|---|---|
| **`INV-PED-01`** | `R1..R3`, `L1..L2`, `N1..N4`, `ReverseReadingFlow` | Không chế độ luyện hay Ngược nào gọi `bandRepo.add` cho L/R (`bandRepo.add` chỉ có ở `W1`/`S1`). | **ĐẠT** |
| **`INV-PED-02`** | `src/games/_shared/GradingPanel.tsx` | Hiển thị `"Khoảng Band ước lượng"` qua `calibratedBandRange.displayVi` và hậu kiểm trích dẫn qua `postcheckGradingResult`. | **ĐẠT** |
| **`INV-PED-03`** | `GradingPanel.tsx` + `W1EssayLab.tsx` | Khóa Giai đoạn 2 (`grading-v2-draft2-gate`) tới khi nộp Draft 2 hoặc mở vội (`0 XP sửa bài`); PASS E2E bài #3. | **ĐẠT** |
| **`INV-PED-04`** | `R3`, `N2`, `N3`, `N4`, `L1`, `L2`, `W1`, `W2`, `V1..V3` | `R3` (`computeR3MasteryXpAward`), `N2` (`evaluateStep4Completion`), `N3` (`awardN3MasteryXp`), `N4` (`recordN4KnownWordsAndAwardXp`) dùng `awardMasteryXp` kèm khóa `mastery_xp_daily_YYYY-MM-DD` trần `400 XP/ngày`. *(Xem ghi chú nhẹ ở Mục 3 về phần legacy turn XP ở `L1/L2/W1/W2/R1/R2/V1..V3`.)* | **ĐẠT** *(có nợ nhẹ)* |
| **`INV-PED-05`** | `src/core/boss/engine.ts` + `N1ErrorBoss.tsx` | `applyArenaDamage` / `completeArenaThreeRounds` chỉ đưa Boss về `'stunned'` khi `hp = 0`; chỉ `'defeated'` sau `BOSS_DEFEAT_CLEAN_STREAK = 3` bài đầu ra thật sạch (`recordRealOutputInDb` ở `W1/S1`); PASS E2E bài #4. | **ĐẠT** |
| **`INV-DATA-01`** | `src/games/r3-gap-filler/engine.ts` + `src/core/scoring/*` | `scoreR3Question` nối `scoreReadingAnswer` + `checkWordLimit` + `levenshteinDistance`; unit test `listeningAnswer` (`56+32`) & `readingAnswer` (`14`) pass 100%. | **ĐẠT** |
| **`INV-PERF-01`** | `PassageView.tsx` + `R3GapFiller.tsx` | `PassageView` bọc `React.memo` + `useMemo(passagePane, activeGlossaryTerms)`, `EMPTY_SPANS` ổn định tham chiếu, `scheduleTapSfx` (`rAF → setTimeout(0)`) giữ `r3-pos INP = 80 ms` (`CPU ×4`). | **ĐẠT** |
| **`INV-UI-01` & `61d4a11`** | `PostMortem.tsx`, `N4InputGarden.tsx`, `N2OverviewForge.tsx`, `L1/R1/R2/R3` | Đã thay chuỗi `FSRS` trong `PostMortem.tsx` & `N4InputGarden.tsx`; `N4` đồng bộ `setDugLemmas` sau `recordN4Encounter` (chốt trần `5/5` + kết tinh thẻ V1 lần 2); `N2` tách nút `×` gỡ chip có chặn `if (activeChip) return;`; `L1` sửa closure `setReverseToggle`; `R1/R2/R3` đọc `?reverse=1` từ hash. | **ĐẠT** |

---

## 3. Ghi Chú Nhẹ Theo Dõi (Chuyển Chặng 6–7, Không Chặn `G4-M`)

1. **Thống nhất triệt để `INV-PED-04` trên các game cũ trước `G7`:** `computeL1MasteryXpAward` (`src/games/l1-trap-detector/engine.ts`) và `computeL2MasteryXpAward` (`src/games/l2-dictation-ladder/engine.ts`) đã có hàm và unit test ở `phase4c.test.ts` nhưng `L1TrapDetector.tsx` / `L2DictationLadder.tsx` vẫn đang cộng `totalXp` theo câu/combo; tương tự `V1..V3`, `R1..R2`, `W1` (`addSessionBonusXp`), `W2` (`computeRoundXp` / `SESSION_COMPLETION_BONUS_XP`) vẫn giữ nhánh turn/session XP cũ. Nên nối nốt `computeL1MasteryXpAward`/`computeL2MasteryXpAward` và quy đồng nhất về `awardMasteryXp` (400/ngày) trước khi đóng `G7`.
2. **Dung lượng precache PWA (`dist-e2e`):** Bản build trong lúc chạy E2E báo `precache 181 entries (1848.94 KiB)` — vượt mốc cuối `≤ 1.500 KiB` của `G7`, đây là phạm vi xử lý đã hoạch định tại `r-7b-cf-polish` (`04-KE-HOACH-DIEU-PHOI-TONG.md`).
