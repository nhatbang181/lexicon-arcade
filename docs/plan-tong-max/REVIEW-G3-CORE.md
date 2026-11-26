# Biên Bản Kiểm Định Độc Lập Cổng `G3` — Lõi Chặng 3 (`src/core/**` & `docs/grading/*.md`)

- **Người kiểm định:** `rv-g3` (độc lập, chỉ đọc & chạy kiểm tra trên `D:\English`, `HEAD d486e3f`)
- **Ngày kiểm định:** `2026-11-26`
- **Căn cứ đối chiếu:** [03-LUAT-BAY-CONG-DO.md](file:///D:/English/docs/plan-tong-max/03-LUAT-BAY-CONG-DO.md) §1 (`INV-PED-01..05`, `INV-DATA-01`) & §3 (`Cổng G3`).

---

## 1. Phán Quyết Cổng `G3`

> **PHÁN QUYẾT: CHƯA ĐẠT (G3-BLOCKED bởi flakiness benchmark khi chạy `npx vitest run src/core/` mặc định; 100% logic bất biến lõi đã đạt khi soi mã & chạy tuần tự `40/40` file / `355/355` test).**

- `npx tsc --noEmit -p .`: **ĐẠT** (`0` lỗi).
- `npx vitest run src/core/` (lệnh bắt buộc Cổng `G3`, chạy song song mặc định `pool: 'vmThreads'`): **CHƯA ĐẠT** (mã thoát `1` ở cả 2 lần chạy):
  - Lần 1: `38/40` file pass, `353/355` test pass (`7.56s`). Rớt 2 assertion đo thời gian do tranh chấp CPU giữa 40 worker:
    - [shardLoader.test.ts#L130](file:///D:/English/src/core/storage/shardLoader.test.ts#L130): `39.28 ms` (ngưỡng `< 30 ms`).
    - [surfaceLint.test.ts#L95](file:///D:/English/src/core/text/surfaceLint.test.ts#L95): `2.58 ms` (ngưỡng `< 2 ms`).
  - Lần 2: `39/40` file pass, `354/355` test pass (`7.37s`). Rớt 1 assertion:
    - [shardLoader.test.ts#L130](file:///D:/English/src/core/storage/shardLoader.test.ts#L130): `76.11 ms` (ngưỡng `< 30 ms`); `surfaceLint.test.ts` pass.
- Đối chứng cô lập & tuần tự:
  - `npx vitest run src/core/storage/shardLoader.test.ts src/core/text/surfaceLint.test.ts`: **PASS** `2/2` file, `12/12` test (`1.04s`: `51ms` + `312ms`).
  - `npx vitest run src/core/ --no-file-parallelism`: **PASS** `40/40` file (`39 core-node` + `1 ui-jsdom`), `355/355` test (`17.08s`).
  - `npx vitest run scripts/validate/audio_meta.test.mjs`: **PASS** `1/1` file, `7/7` test (`46ms`).

Theo §3 [03-LUAT-BAY-CONG-DO.md](file:///D:/English/docs/plan-tong-max/03-LUAT-BAY-CONG-DO.md), cổng chỉ ĐẠT khi lệnh `npx tsc --noEmit -p . && npx vitest run src/core/` trả mã thoát `0` ổn định. Cần xử lý 2 test benchmark nhạy CPU contention trước khi đóng G3.

---

## 2. Kết Quả Soi Mã Nguồn Trực Tiếp & Đo Thực Tế

| Hạng mục / Bất biến | File đối chiếu | Kết quả soi mã & đo thực tế | Trạng thái |
|---|---|---|---|
| **Recovery Mode, `muted`, `newCardsAllowance=0`** | [queue.ts](file:///D:/English/src/core/srs/queue.ts#L290-L433), [cardRepo.ts](file:///D:/English/src/core/storage/repos/cardRepo.ts#L20-L52) | `eligible` loại sạch `muted === true`, `suspended === true`, `intro`, `!unlocked`, retired (`L290-297`). Khi `recoveryMode` (`absenceDays >= 3 && due > 50` hoặc `due > 80`), giữ `Learning/Relearning` lên đầu rồi xếp `b.retrievability - a.retrievability` **giảm dần** (`L344-354`), ép `effectiveNewCardsLimit = 0` & `remainingNewAllowance = 0` (`L379, L399`), trần phiên `50` (`L420-433`). | ĐẠT |
| **Khiên Typo (`-s/-es/-ed/-ing` & `un-/in-/dis-`)** | [answerMatch.ts](file:///D:/English/src/core/text/answerMatch.ts#L149-L280), [align.ts](file:///D:/English/src/core/text/align.ts#L41-L74) | `checkMinorTypo` (dài `>= 5`, `d === 1`) & `isMinorTypo` gọi `hasGrammaticalShieldBlock`: chặn `detectEndingError` (`-s/-es/'s/-ies/-ed/-ied/-ing`), `IRREGULAR_MORPHOLOGY_PAIRS` (man/men, analysis/analyses, wrote/write...), và `isNegationPrefixDifference` (`un-/in-/im-/il-/ir-/dis-/non-/mis-/de-/a-`, cả cặp đổi tiền tố cùng gốc như `inaccurate/unaccurate`) kể cả từng từ trong cụm nhiều từ (`L200-213`). | ĐẠT |
| **Cổng Draft 2 (`INV-PED-03`)** | [twoStage.ts](file:///D:/English/src/core/grading/twoStage.ts#L44-L223) | `stage1View` mặc định `locked = true`: che `suggestedFix: null`, `fix: null`, `ideaPreservingExemplar: null`, `upgrades: []`, `comparisonRows: []`; chỉ giữ `symbol` (`! ~ ↔ ?`) & `metalinguisticHintVi`. `shouldAwardRewriteXp` chỉ `true` khi `draft2Submitted && !emergencyUnlocked` (`L52-54`). | ĐẠT |
| **N1 Error Boss (`INV-PED-05`)** | [engine.ts](file:///D:/English/src/core/boss/engine.ts#L221-L453), [taxonomy.ts](file:///D:/English/src/core/boss/taxonomy.ts#L59) | 48 mã lỗi / 5 họ mascot (`boss.test.ts` khớp 100% `error_boss_taxonomy_45.json`). `applyArenaDamage` / `completeArenaThreeRounds` hạ HP về `0` chỉ chuyển `'stunned'`, không bao giờ `'defeated'` (`L237-243`). `processRealOutputForBosses` chỉ chuyển `'defeated'` (+`150` XP) sau `cleanOutputStreak >= 3` bài `W1/S1` sạch lỗi liên tiếp; tái xuất hồi `+50%` HP về `'active'` & reset streak `0` (`L348-383`). | ĐẠT (xem mục 3) |
| **Band Gate & Độc quyền X1 (`INV-PED-01/02`)** | [bandGate.ts](file:///D:/English/src/core/band/bandGate.ts#L154-L429), [estimator.ts](file:///D:/English/src/core/band/estimator.ts#L143-L400) | `isEligibleObjectiveGateAttempt` ép `sourceGameId === 'x1'`, `provenanceTier === 'GOLD_CAMBRIDGE'`, `isFirstAttempt === true`, `answersPreviouslyViewed !== true`. W/S dùng `lowerBound >= wsMinLowerBound` (`8.0` thêm `upperBound >= 8.0`), `7.0 W` kiểm `errorFreeSentenceRate >= 0.4`, `7.5 S` kiểm giảm khựng `>= 30%`, yêu cầu `2` phiên liên tiếp. | ĐẠT (xem mục 3) |
| **Mastery XP (`INV-PED-04`)** | [xp.ts](file:///D:/English/src/core/gamification/xp.ts#L152-L378) | `DAILY_MASTERY_XP_CAP = 400`. `boss_defeated` (`150`) & `band_gate_passed` (`500`) đặt `bypassesDailyCap: true`. `retry`, `safe_redo`, `session_complete`, `regular_question`, `time_spent` trả `0 XP`. `comboCount` không nhân XP trong `awardMasteryXp`; `calculateSessionComboMultiplier` tách riêng cho điểm phiên. | ĐẠT |
| **Prompt `w-2.0` / `s-2.0` & MAE Neo** | [WRITING.md](file:///D:/English/docs/grading/WRITING.md), [SPEAKING.md](file:///D:/English/docs/grading/SPEAKING.md), [schemas.ts](file:///D:/English/src/core/grading/schemas.ts), [calibration.ts](file:///D:/English/src/core/grading/calibration.ts) | `WRITING.md` (`w-2.0`) & `SPEAKING.md` (`s-2.0`) khớp schema v2 (`pronunciationConfidence` `low/medium/high`, `cueCardUpgradeHud`, `ideaPreservingExemplar`, tương thích ngược v1 qua `GRADING_SCHEMA_REGISTRY`). Đo trên `70` neo `writing_calibration_anchors_60.json`: `MAE = 0.0571` (`<= 0.45`), `intervalCoverageRate = 1.0`. | ĐẠT |
| **Surface Linter 0 WASM (`D-MAX-10`)** | [surfaceLint.ts](file:///D:/English/src/core/text/surfaceLint.ts), [package.json](file:///D:/English/package.json) | 0 phụ thuộc WASM. Đo `surfaceLint.ts` = `7,501 B` gzip (`< 8 KB`). Chạy riêng 350 từ `< 2 ms`, nhưng rớt 1/2 lần khi chạy song song 40 worker (`2.58 ms`). | CẦN SỬA TEST |
| **ShardLoader `< 30 ms` & Dexie v3** | [shardLoader.ts](file:///D:/English/src/core/storage/shardLoader.ts), [db.ts](file:///D:/English/src/core/storage/db.ts), [backup.ts](file:///D:/English/src/core/storage/backup.ts) | `lex-idx.json.gz` (`140,500 B`, `16,500` từ) đo độc lập bằng `DecompressionStream`: warm `14.72–23.33 ms` (`< 30 ms`), heap delta `+3.31 MB` (`< 25 MB`). Nhưng dưới `npx vitest run src/core/` song song lên `39.28–76.11 ms` gây FAIL G3. Dexie `version(3)` + `backup.ts` v3 roundtrip & backward-compat v1/v2 pass `100%`. | CẦN SỬA TEST |

---

## 3. Điểm Cần Xử Lý Ngay & Lưu Ý Cho Chặng 4–6

1. **[CHẶN `G3` · Cần sửa trước khi chuyển Chặng 4] Làm ổn định 2 test benchmark trong `npx vitest run src/core/`:**
   - Khi chạy 40 file test song song (`pool: 'vmThreads'`), tranh chấp CPU/luồng Web Streams khiến `shardLoader.test.ts:130` (`39.28–76.11 ms > 30 ms`) và `surfaceLint.test.ts:95` (`2.58 ms > 2 ms`) rớt thất thường.
   - Đề xuất: cấu hình `fileParallelism: false` cho nhóm benchmark hoặc tách kiểm tra ngưỡng thời gian thực tế (`< 30 ms`, `< 2 ms`) ra script benchmark riêng (`scripts/qa/bench-core.mjs`) chạy đơn luồng, còn unit test `vitest` chỉ giữ ngưỡng an toàn hoặc kiểm chức năng/kích thước.
2. **[LƯU Ý · Chặng 6 `X1` & Thống kê (`band/estimator.ts`)]** `estimateAllBands` đang để mặc định `strictGoldFirstAttempt = false` ([estimator.ts#L399](file:///D:/English/src/core/band/estimator.ts#L399)). Khi nối vào thống kê Band & `X1` ở Chặng 6 bắt buộc truyền `strictGoldFirstAttempt: true` (hoặc đổi mặc định thành `true`) để bảo toàn `INV-PED-01`.
3. **[LƯU Ý · Chặng 4 `N1` (`boss/engine.ts`)]** Trong [engine.ts#L363-L376](file:///D:/English/src/core/boss/engine.ts#L363-L376), `processRealOutputForBosses` tăng `cleanOutputStreak` cho cả Boss `'active'` lẫn `'stunned'` (nếu 3 bài `W1/S1` liên tiếp sạch lỗi dù chưa vào đấu trường N1 vẫn chuyển `'defeated'`). Nếu Chặng 4 muốn bắt buộc phải hạ gục trong N1 (`'stunned'`) rồi mới đếm 3 bài sạch, cần siết điều kiện `boss.status === 'stunned'` trước khi tăng streak/defeat.
4. **[LƯU Ý · Chặng 4–6 (`gamification/xp.ts`)]** Hàm cũ `calculateTurnXp` (còn `comboMult` & `rareMult`) vẫn tồn tại để tương thích game cũ; mọi game nâng cấp ở Chặng 4–6 bắt buộc gọi `awardMasteryXp` để không lọt XP lạm phát qua `INV-PED-04`.
5. **[LƯU Ý · Chặng 4–7 (`vite.config.ts`)]** `LAZY_CHUNK_GLOBS` và rule `runtimeCaching` audio (`.mp3|webm|ogg`, `statuses: [0, 200]`) ở [vite.config.ts](file:///D:/English/vite.config.ts#L68-L169) sẽ cần cập nhật thêm `r3, n1..n5`, `.m4a` và bỏ status `0` theo Bẫy `B2`/`B5` ở Chặng 4–7.
