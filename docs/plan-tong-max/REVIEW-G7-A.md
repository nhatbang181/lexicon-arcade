# REVIEW CỔNG CUỐI `G7` (BẢN A) — Lexicon Arcade V3 · Level Max

- **Reviewer:** `rv-g7-a` (kiểm định mù độc lập, 0 đọc `REVIEW-*.md` khác) · **Worktree:** `D:\English-wt\L1` (`qa/gate-g7-a` @ `daa7c03`)
- **Cổng mạng riêng:** `PW_PORT=5410`, `PW_PREVIEW_PORT=4410`, `PW_CHANNEL=chrome`
- **Phán quyết Cổng `G7`:** **`KHÔNG ĐẠT` (CHẶN MỞ CỔNG)** — **`3 CHẶN` · `8 NẶNG` gốc (`49` lượt NẶNG `audit-ui.mjs`) · `5 NHẸ`** · Điểm Rubric có trọng số: **`8.10 / 10.00`** (5 tiêu chí `< 8.5`; ngưỡng `G7`: `0 CHẶN`, `0 NẶNG`, mọi tiêu chí `≥ 8.5`, tổng `≥ 9.00`). Ngưỡng chấm mù hình ảnh **ĐẠT** (`Δ = +3.86 ≥ +3.0`).

---

## Mục 0 — Kết Quả Chấm Mù Trước–Sau (`KIEM-THU.md §3.2`)

Chụp 80 ảnh `.jpg` (`20 route × {390x844, 1280x800} × {dark, light}`, `--no-loi 1`) trên `http://127.0.0.1:5410` → trộn với `docs/audit-max/anh-goc` bằng `tron-anh.mjs` (`shuffle-001..160.jpg`) → chấm mù 160 ảnh (`R2, R4, R5, R6`) vào `PHIEU-CHAM.md` **trước khi** mở `key.json`.
- **TB Gốc (`anh-goc`):** **`4.05`** *(gồm 5 ảnh trắng tinh đều thuộc bộ gốc: `1280-dark-today`, `1280-light-play_r1`, `1280-dark-play_v2`, `1280-dark-play_l2`, `1280-light-play_w1`)*.
- **TB Mới (`L1`):** **`7.92`** trên đủ 80 ảnh *(riêng 69 ảnh đã giải mã xong chunk đạt **`8.71`**; 11 ảnh `390x844-dark` chụp lạnh đầu tiên trên Vite dev dính `<Skeleton />` do thiếu trễ `150ms` `B7`)*.
- **Chênh lệch TB 80 cặp:** **`Δ = +3.86`** (**ĐẠT** `≥ +3.0`).

| Route | TB Gốc | TB Mới (4 ảnh) | TB Mới (đã dựng) | `Δ` | Ghi chú chấm mù (`390×844` & `1280×800`, `dark/light`) |
|---|---:|---:|---:|---:|---|
| `today` | 3.25 | 8.88 | 8.88 | **+5.63** | Lexi cổ vũ + bộ icon 3D đồng bộ + 1 CTA chính; gốc 1 ảnh trắng |
| `play_r1` | 3.35 | 8.82 | 8.82 | **+5.47** | Tách cột bài đọc/câu hỏi + dấu TFNG rõ; gốc lộ `Level 1`, 1 ảnh trắng |
| `play_v2` | 3.60 | 8.94 | 8.94 | **+5.34** | Thẻ Nung/Rèn icon 3D + 1 CTA xanh; gốc 1 ảnh trắng |
| `hub` | 3.63 | 8.94 | 8.94 | **+5.31** | Sảnh 6 Khu × 18 icon 3D riêng + Bùa + Boss N1; gốc lặp nút phẳng |
| `stats` | 3.84 | 8.88 | 8.88 | **+5.04** | Lexi + 4 Cổng Band + 5 cấp bền; gốc lộ `FSRS / SRS / Mature+` |
| `portfolio` | 3.81 | 8.75 | 8.75 | **+4.94** | Hero Lexi + 4 KPI icon 3D; sót nhãn `← 12 chế độ` |
| `library` | 4.00 | 8.82 | 8.82 | **+4.82** | Hồ sơ Boss N1 + `.lexpack` + 5 cấp bền; thiếu chuyển động `M4` |
| `play_l2` | 3.22 | 7.50 | 9.00 | **+4.28** | Lexi + tai nghe 3D ở 3 ảnh; `390-dark` dính `<Skeleton />` (`B7`) |
| `play_v3` | 4.69 | 8.88 | 8.88 | **+4.19** | Radar paraphrase + cược Chắc/Thử + icon 3D sạch ở cả 4 ảnh |
| `play_w1` | 3.25 | 7.44 | 8.92 | **+4.19** | Sảnh chọn đề 1 CTA + săn 3 sao; `390-dark` dính `<Skeleton />` |
| `play_l1` | 3.94 | 7.47 | 8.96 | **+3.53** | Tab Ngược + chọn Part 1–4 gọn; `390-dark` dính `<Skeleton />` |
| `exam` (`x1`) | 3.50 | 6.88 | 8.17 | **+3.38** | Khung thi máy chuẩn; `390-dark` `<Skeleton />`, `1280-light` hiện `0 bộ đề sẵn có` |
| `play_s2` | 3.50 | 6.88 | 8.17 | **+3.38** | Sảnh 3 chế độ 3 giây rõ; `390-dark` `<Skeleton />`, đứng yên `J9` |
| `play_w2` | 4.00 | 7.38 | 8.83 | **+3.38** | Sảnh Sprint ấm, 1 CTA; còn chữ `Chuỗi nhân ×2 XP`, `390-dark` `<Skeleton />` |
| `play_s1` | 3.50 | 6.66 | 7.88 | **+3.16** | Có Master Stories + Ngược-S; lộ `<select>` gốc (`D10`), `Zero-AI s-2.0` |
| `settings` | 4.06 | 7.13 | 8.58 | **+3.07** | Lexi + iPhone PWA + 2 ngày nghỉ; `390-dark` dính `<Skeleton />` |
| `play_v1` | 4.31 | 7.22 | 8.63 | **+2.91** | 3 ảnh dựng đạt `8.63`; bị kéo tụt do `390-dark` `<Skeleton />` (`3.00`) |
| `onboarding` | 4.56 | 7.38 | 8.92 | **+2.82** | 3 ảnh dựng đạt `8.92`; `390-dark` `<Skeleton />` (`2.75`) |
| `play_r2` | 6.00 | 7.28 | 8.71 | **+1.28** | 3 ảnh dựng đạt `8.71`; `390-dark` `<Skeleton />` (`3.00` vs gốc `7.38`) |
| `placement` | 7.06 | 8.25 | 8.25 | **+1.19** | Gốc đã gọn (`7.06`); bản mới thiếu icon màu & sót chữ `Placement` |

---

## Mục 1 — Cổng Kỹ Thuật Tự Động & Số Đo Thực Tế

| Cổng / Lệnh chạy trên `D:\English-wt\L1` | Kết quả | Số đo thực tế | Đánh giá |
|---|---|---|---|
| `npx tsc --noEmit -p .` | Exit `0` | `0` lỗi kiểu | **ĐẠT** |
| `npx vitest run` | Exit `0` (`22.03s`) | `93/93` file · `888/888` test pass | **ĐẠT** |
| `npm run validate:data:release` | Exit `0` | `0` lỗi; `2.207` vocab MP3, `841` speaking MP3, `700` dictation MP3, `32` episode L, `24` bài R, `60` T2 + `24` T1, `115/115` SHA-256 `manifest.json` | **ĐẠT** |
| `assets_credits.mjs` + `qa:licenses` | Exit `0` | `176/176` asset có CREDITS, `177/177` khớp SHA-256 (`523.79 / 10.240 KB`); `19` gói runtime hợp lệ | **ĐẠT** |
| `npm run build` + `size-budget.mjs --strict-leaks` | Exit `0` | JS `#/` = **`158.68 KB gz`** (`≤ 220 KB`); CSS = **`87.30 KB`** (`≤ 130 KB`); max lazy = `48.76 KB gz`, max game = `v1` **`43.63 KB gz`** (`≤ 120 KB`); Precache = **`1.302,87 KiB`** (`133` mục `≤ 1.500 KiB`); `0` leak | **ĐẠT** |
| `bench-core.mjs` | Exit `0` | `lex-idx` 16.500 mục = **`17.29 ms`** (`< 30 ms`), RAM = **`+12.89 MB`** (`< 25 MB`), `surfaceLint` = **`7.501 B gz`** | **ĐẠT** |
| `qa:colors` / `qa:contrast` / `qa:jargon` | Exit `0` | `0` màu cứng (`295` file); `144/144` cặp WCAG AA (`dark/light/exam`); `qa:jargon` báo `0` nhưng **xanh giả** (bỏ lọt `kho FSRS` & `thẻ SRS`) | **LỌT `NẶNG-01`** |
| `tap-targets.mjs` (23 route) | `360×800`: Exit `0`<br>`1280×800`: **Exit `1`** | `360×800`: `0` lỗi. `1280×800`: **`8` phần tử `< 44px`** (`/play/r3`: `4` nút `40×40`, `132×38`; `/play/s1`: `4` control `227×30`, `121×30`, `303×38`) | **TRƯỢT (`NẶNG-03`)** |
| `fold.mjs` (`390×844` & `375×667`) | `390`: `6/6`<br>`375`: **Exit `1` (`4/6`)** | Ở `375×667`: **`V2` trượt** (`anyCtaInFold=false`, CTA `679px > 667px`) và **`R1` trượt** (`inFoldChoices=0/3`, `bottom=689px > 667px`) | **TRƯỢT (`NẶNG-02`)** |
| `audit-ui.mjs` (80 lượt `390/1280 × dark/light`) | `0 CHẶN · 49 NẶNG` | `M5:14, M2:9, J9:8, D3:8, M4:4, D10:4, M1:1, M3:1`; vượt ngưỡng `/play/s1` (`7 NẶNG`), `/stats` (`4 NẶNG`), `/library` (`3–4 NẶNG`) | **TRƯỢT (`NẶNG-03..06`)** |
| Playwright E2E đợt 1 (`perf, offline, a11y, motion, exam-and-planner, modes-batch4, speaking-suite` · `PERF_STRICT=1`) | Exit `0` (`62/62`) | **LCP `#/`** (`CPU ×4`, Fast 4G, preview) = **`2.340 ms`**; **INP Hub** = **`80 ms`**; **INP V1** = **`192 ms`**; INP G4-M: `v1=88ms, r3=88ms, n1=128ms, n2=40ms`; `0` rò `AudioContext`; `24/24` axe `0` serious/critical | **ĐẠT** |
| Playwright E2E đợt 2 (`daily-loop, shell-flow, juice`) | **Exit `1`** (`38/41`, **`3` fail**) | `daily-loop` `7/7`, `shell-flow` `10/10`; **`juice.spec.ts` đỏ 3 bài**: `#775` heading cũ `12 Chế độ`, `#836` `V2` `679px > 667px`, `#1060` `R1` `689px > 667px` | **TRƯỢT (`CHẶN-03`)** |
| Quét 32 route trên `vite preview` + Ổ đĩa & Git | `0px` tràn · **CLS > 0** | Tràn ngang = **`0 px`** (cả 32 route × 3 khung); `skeletonsAt1s = 0`; **`maxCLS = 0.5428`** (`#/`, `390×844`), `0.1187` (`l1?reverse=1`); `0` file vault rò Git; ổ `D:` trống **`30,77 GiB`** | **CLS TRƯỢT (`NẶNG-07`)** |

---

## Mục 2 — Kiểm Chứng 16 Bất Biến, 18 Chế Độ × 6 Khu, Cloudflare & 8 Trạng Thái UI

| Nhóm kiểm tra | Kết quả | Bằng chứng xác minh |
|---|---|---|
| `INV-PED-01` (Band thật L/R) | **ĐẠT CÓ LƯU Ý** | `bandGate.ts:154` & `estimator.ts:143` chỉ tính lần đầu `X1` đề `GOLD_CAMBRIDGE` chưa mở đáp án (`exam-and-planner.spec.ts` #2 pass). *Lưu ý:* `L1:1907`, `R1:887`, `R2:1153` vẫn ghi bản ghi phụ vào `bandSnapshots`. |
| `INV-PED-02` (Khoảng W/S & Gate) | **VI PHẠM (`CHẶN-02`)** | `GradingPanel:1174` & `S1` hiện đúng `"X.X – Y.Y · ước lượng"` + `≥ 3` trích dẫn; **nhưng không nơi nào gọi `syncBandGatesInDb` cho `W/S`**, làm `BandGate` `W/S` liệt vĩnh viễn và khóa `studyPhase = 'G-A'`. |
| `INV-PED-03` (Cổng Draft 2 `W1`) | **ĐẠT (lõi `w-2.0`)** | `GradingPanel:727-759, 1478-1640` khóa câu sửa & `ideaPreservingExemplar` tới khi nộp Draft 2 hoặc bấm nút vội (`0 XP` Rewrite). *Lưu ý `NHẸ-04`:* nút bài mẫu tĩnh đề ở `W1EssayLab:3456` mở trước Draft 2. |
| `INV-PED-04` (Kinh tế Mastery XP) | **VI PHẠM (`CHẶN-01`)** | `R3, S1, S2, X1, N1–N5` dùng `awardMasteryXp` chuẩn (`400 XP/ngày`), **nhưng `V1–V3, R1–R2, L1–L2, W1–W2` vẫn cộng thẳng XP lượt/combo/phiên vào `profile.xp` không trần ngày**. |
| `INV-PED-05` (Vòng đời Boss `N1`) | **ĐẠT (sót XP ở `W1`)** | Đấu trường `N1` chỉ gây `'stunned'`; cần 3 bài `W1/S1` thật sạch liên tiếp mới `'defeated'`. Riêng `W1EssayLab:1530` hiện toast `+150 XP` nhưng quên cộng vào `profile.xp`. |
| `INV-DATA-01` & `INV-DATA-02` | **ĐẠT** | Chấp nhận UK/US, số/chữ, ngoặc tùy chọn `(the)`, kiểm cứng `word_limit` (`listeningAnswer.ts:554-805`); `0` MP3 câm, `0` `evidenceSpan` mồ côi, `n5_prosody_bank` đủ `120/560/320` mục + fallback 3 tầng. |
| `INV-DISK-01` & `INV-PRIV-01` | **ĐẠT** | Ổ `D:` trống `30,77 GiB`; `0` file cá nhân rò Git; `vite.config.ts` (`base: '/'`, CSP `'self'`, Workbox chặn `302/opaqueredirect/text/html`, `RangeRequestsPlugin` `.m4a`) + `functions/vault/[[path]].ts` (chặn `..`, hỗ trợ `Range 206/416`) + `wrangler.toml` + `public/_headers` + `HUONG-DAN-CLOUDFLARE-PRIVATE.md` chuẩn xác. |
| `INV-PERF-01` & `INV-UI-01` | **VI PHẠM (`NẶNG-01,07`)** | Bundle & INP đạt sâu, `0px` tràn ngang cả 32 route + `ErrorBoundary`; nhưng `CLS = 0.5428` trên `#/` (`> 0.00`) và còn lọt `kho FSRS`, `thẻ SRS`, `Zero-AI s-2.0`, `word_form`. |
| **18 Chế độ × 6 Khu + `Ngược` + `Hôm nay v2` + `BYOD` + `fxTier` + Giấy đọc** | **ĐẠT CHỨC NĂNG** | `HubScreen` đủ 6 Khu × 18 game `ready`; 5 công tắc `?reverse=1` (`L1, R1, R2, R3, S1`) chạy mượt; `Hôm nay v2` đủ 1 CTA + Gói 10' + Ngã ba Làm sâu + Câu đố 1,5'; `ByodManagerCard` nhập `.lexpack` mở thi ngay ở `X1`; `fxTier` đủ `Tier 0..3` tự hạ bậc; `N4` đủ 4 giấy `cream/white/sepia/night`. |
| **Ma trận 8 trạng thái UI (`00-SPEC §7`) & Checklist §4** | **ĐẠT 5/8 · LỖI 3/8** | Đạt: Trống, Thành công/Sau tương tác (`J3` sạch), `ErrorBoundary` (`B8`), Offline PWA (`6/6`), Theme sáng AA. Lỗi: Mở lần đầu nhảy `CLS = 0.5428` (`#2`), `<Suspense>` thiếu trễ `150ms` `B7` (`#3`), thiếu cảnh báo `80%` quota & tự tỉa `300` bản thu (`#7`), tràn dọc màn đầu `375×667` ở `V2/R1` (`#8`). |

---

## Mục 3 — Danh Sách Phát Hiện Phân Loại `CHẶN` / `NẶNG` / `NHẸ`

### 3.1 Mức `CHẶN` (3 phát hiện)

1. **`[CHẶN-01]` (`INV-PED-04` / `D-MAX-06`) — 9/18 chế độ vẫn ghi XP theo lượt, nhân combo và thưởng hoàn thành phiên trực tiếp vào `profile.xp` không qua trần `400 XP/ngày`:**
   - `src/core/storage/repos/attemptRepo.ts:244-245, 493` cộng thẳng `attempt.xp` vào `profile.xp`.
   - `L1TrapDetector` (`engine.ts:1926, 2035`) & `L2DictationLadder` (`engine.ts:1500, 1872`): hàm `computeL1MasteryXpAward` / `computeL2MasteryXpAward` chỉ gọi trong test `phase4c.test.ts`, runtime vẫn ghi `state.totalXp` (turn XP + combo `×2` + Bùa).
   - `W2WritingSprints` (`engine.ts:154-158, 246`, `W2WritingSprints.tsx:858`): cộng `SESSION_COMPLETION_BONUS_XP = 20`, lặp `5 XP`, nhân combo `×2.0`.
   - `W1EssayLab` (`W1EssayLab.tsx:1214-1255, 1344, 1529-1532, 1547, 3750-3762`): cộng `+50 XP` nộp Draft 1, `+10 XP` checklist, `+20 XP` dán Claude; quên truyền `onTwoStageUnlocked` cho `<GradingPanel />` (liệt `+60 XP` `writing_rewrite_delta`); tại `line 1530` hiện toast `+150 XP Mastery` khi hạ Boss nhưng không cộng vào `profile.xp`.
   - `V1` (`engine.ts:3771`), `V2` (`V2CollocationForge.tsx:983`), `V3` (`V3ParaphraseRadar.tsx:805`), `R1` (`R1TfngJudge.tsx:879, 1995`), `R2` (`R2HeadlineEditor.tsx:736, 917`): đều ghi `totalXp` theo lượt/Bùa không trần ngày.
   - *Hướng sửa:* Đổi toàn bộ XP lưu DB của 9 chế độ sang `awardMasteryXp` chung sổ trần `400 XP/ngày`, giữ điểm/combo làm `sessionScore` nội bộ; nối `onTwoStageUnlocked` & cộng `boss_defeated` ở `W1`.

2. **`[CHẶN-02]` (`INV-PED-02`) — `BandGate` của Writing (`W`) & Speaking (`S`) không bao giờ được gọi, khóa cứng `studyPhase = 'G-A'`:**
   - `syncBandGatesInDb` (`src/core/band/bandGate.ts:456`) chỉ được gọi ở `src/games/x1-exam-room/engine.ts:675` cho `L/R`. Không nơi nào trong `W1EssayLab.tsx:1492`, `PortfolioScreen.tsx:299`, `S1MockExaminer.tsx:1301` ghi `ProductiveGateAttempt` hay gọi `syncBandGatesInDb` (và `W1/Portfolio` lưu `overallBand` thay vì `calibratedBandRange.lowerBound`).
   - Do `TodayDashboard.tsx:211-218` & `StatsScreen.tsx:310-315` lấy giai đoạn thấp nhất của 4 kỹ năng khi `anyUnlocked === true`, `W/S` luôn rỗng `[]` làm `studyPhase` kẹt cứng ở `'G-A'`.
   - *Hướng sửa:* Lưu `ProductiveGateAttempt` (lấy `lowerBound/upperBound`, `errorFreeSentenceRate`, `midClausePausesPerMin`) và gọi `syncBandGatesInDb` ngay khi chấm `W1/Portfolio/S1`; bỏ ghi `bandSnapshots` `L/R` ở `L1/R1/R2`.

3. **`[CHẶN-03]` (`KIEM-THU §2.2 #9`) — Đỏ `3` test trong `e2e/juice.spec.ts` (`exit 1`) và `verify-all.mjs` bỏ sót cổng:**
   - `e2e/juice.spec.ts:781` tìm heading cũ `'12 Chế độ luyện IELTS 8.0'`; `juice.spec.ts:872` đỏ vì CTA `V2` ở `375×667` tụt xuống `679px > 667px`; `juice.spec.ts:1097` đỏ vì 3 nút `R1` ở `375×667` tụt xuống `689px > 667px` (`inViewportCount = 0`). `scripts/qa/verify-all.mjs:111` bỏ sót `juice.spec.ts`, `modes-batch4.spec.ts`, `speaking-suite.spec.ts`, `fold.mjs` và `tap-targets --vp 1280x800`.

### 3.2 Mức `NẶNG` (8 lỗi gốc — trừ `0.5` điểm/lỗi vào tiêu chí tương ứng)

1. **`[NẶNG-01]` (`D7` / `INV-UI-01` → `R5`):** Lộ thuật ngữ nội bộ & backtick thô: `PlacementScreen.tsx:1001` (`"vào kho FSRS"`), `OnboardingScreen.tsx:486` (`"thẻ SRS"`), `S1MockExaminer.tsx:1577,1587,1630,2773,2787,2814` & `MultimodalExportCard.tsx:171,239` & `VerbatimGate.tsx:254` (`Zero-AI s-2.0`, `Prompt s-2.0`, `` `.m4a`/`.webm` ``), `N5ProsodyLab.tsx:117,119` (`` `/` ``), `GradingPanel.tsx:1622` (`Idea-Preserving Exemplar`), `R3GapFiller.tsx:979` (`(word_form)`). Cập nhật luôn regex `scripts/qa/internal-jargon.mjs:11,22`.
2. **`[NẶNG-02]` (`B5` / `SR-42` → `R5`):** Tràn dọc màn đầu `375×667` trên `V2` (`679px > 667px`) và `R1` (`689px > 667px`) khi chạy `fold.mjs` & `juice.spec.ts`.
3. **`[NẶNG-03]` (`D3` → `R6`):** Vùng chạm `< 44×44 px`: `QuestionNav.tsx:78,127` (`40×40px`, cờ `132×38px`), `S1MockExaminer.tsx:1702,1725,1750,1775` (2 nút style `30px`, 3 `<select>` `38px`), `GradingPanel.tsx:1552` (`min-h-[36px]`).
4. **`[NẶNG-04]` (`D10` → `R2`):** Lộ 3 thẻ `<select>` gốc chưa bọc `appearance: none` + chevron ở `S1MockExaminer.tsx:1722,1747,1772`.
5. **`[NẶNG-05]` (`M2/M4/M5` → `R4`, trừ `3 × 0.5 = 1.5` cho 3 màn khung):** `/library` (`PlaceholderScreens.tsx:156-475`: `2–3 < 6` icon màu `≥32px`, `0` animation, hộp chỉ chữ), `/stats` (`StatsScreen.tsx:663-711`: 4 hộp Cổng Band chỉ chữ ở `1280×800`), `/hub` (`HubScreen.tsx:520`: icon khu `28px < 32px`, thiếu ngưỡng `≥6` icon màu màn đầu).
6. **`[NẶNG-06]` (`J9` → `R3`):** Màn chờ chế độ luyện `/play/s1` và `/play/s2` đứng yên hoàn toàn (`0` animation).
7. **`[NẶNG-07]` (`INV-PERF-01` & `B7` → `R10`):** `CLS = 0.5428` trên `#/` (`390×844`, do `TodayDashboard.tsx:139,789` chèn trễ `today-onboarding-banner`), `0.1187` trên `#/play/l1?reverse=1`, `0.0930` trên `#/play/r1`; `routes.tsx:66` & `PlayScreen.tsx:259` thiếu trễ `150ms` cho `<Skeleton />`.
8. **`[NẶNG-08]` (`00-SPEC §7 #7` → `R10`):** Thiếu cảnh báo ở ngưỡng `80%` quota trình duyệt và chưa gọi tự tỉa giữ trần `300` bản thu gần nhất (`recordingRepo.ts:48` chưa bao giờ được gọi ở runtime).

### 3.3 Mức `NHẸ` (5 phát hiện)

1. **`[NHẸ-01]`** Sót nhãn `"12 chế độ"` tại `PortfolioScreen.tsx:408` và `CreditsScreen.tsx:180`.
2. **`[NHẸ-02]`** Sót tiếng Anh `"Placement Từ vựng"` tại `PlacementScreen.tsx:1095`.
3. **`[NHẸ-03]`** `X1ExamRoom.tsx:850` hiện `"0 bộ đề sẵn có"` khi `loadingSets === true` (`1280x800-light-exam.jpg`) và cắt chữ `Mô phỏn...` trên `390×844` (`390x844-light-exam.jpg`).
4. **`[NHẸ-04]`** `W1EssayLab.tsx:3456` mở nút xem bài mẫu tĩnh của đề ngay sau Draft 1 trước khi nộp Draft 2.
5. **`[NHẸ-05]`** `SettingsScreen` hiện `"Đang dùng: Tối"` lệch khi đổi trực tiếp `data-theme="light"` trên DOM (`390x844-light-settings.jpg`).

---

## Mục 4 — Bảng Chấm Rubric 10 Tiêu Chí Có Trọng Số (`KIEM-THU.md §3.1`)

| Mã | Tiêu chí | Trọng số | Điểm nền | Trừ `NẶNG` | Điểm chốt | Có trọng số | Bằng chứng mốc mô tả & tên ảnh |
|---|---|---:|---:|---:|---:|---:|---|
| **R1** | **Sư phạm** | 15% | 8.5 | 0.0 | **8.5** | 1.275 | Giải thích 4 phần + bằng chứng bấm được (`1280x800-light-play_r1.jpg`), FSRS-6 phục hồi, 5 lớp Ngược, cổng Draft 2 & tự chép 30s; kìm ở `8.5` do `CHẶN-02` liệt `BandGate` `W/S`. |
| **R2** | **Cảm giác game** | 15% | 9.0 | −0.5 (`NẶNG-04`) | **8.5** | 1.275 | Sảnh 6 Khu (`1280x800-dark-hub.jpg`), Boss N1, Bùa & Recap đếm số nổi khối (`Δ +5.31`); trừ `0.5` do `<select>` gốc ở `1280x800-dark-play_s1.jpg`. |
| **R3** | **Juice** | 10% | 9.0 | −0.5 (`NẶNG-06`) | **8.5** | 0.850 | ≥ 3 kênh ≤ 600ms, lật 3D WebKit-safe, 0 rò `AudioContext`, tắt sạch ở Exam; trừ `0.5` vì sảnh chờ `S1/S2` đứng yên (`390x844-light-play_s2.jpg`). |
| **R4** | **Mật độ hình + Lexi màn khung** | 10% | 8.5 | −1.5 (`NẶNG-05` ×3) | **7.0** | 0.700 | `today` & `portfolio` tốt, nhưng `/library`, `/stats`, `/hub` vi phạm `M2/M4/M5` (`390x844-dark-library.jpg`, `1280x800-dark-stats.jpg`, `390x844-dark-hub.jpg`). |
| **R5** | **Thứ bậc & bố cục** | 10% | 8.5 | −1.0 (`NẶNG-01,02`) | **7.5** | 0.750 | 1 CTA chính, `0px` tràn ngang 32 route; trừ `0.5` do lộ `kho FSRS / thẻ SRS / s-2.0` và `0.5` do tràn đáy `375×667` ở `V2` & `R1`. |
| **R6** | **Đọc & truy cập** | 10% | 9.0 | −0.5 (`NẶNG-03`) | **8.5** | 0.850 | AA `144/144` (`390x844-light-today.jpg`), `24/24` axe sạch, 4 Giấy đọc `N4`, reduced-motion chuẩn; trừ `0.5` do `QuestionNav` `40×40px` & control `S1` `< 44px`. |
| **R7** | **Độ khó thích ứng** | 10% | 8.0 | 0.0 | **8.0** | 0.800 | Cửa sổ 20 lượt + `subskillElo` + `Known-Word Meter` chuẩn, nhưng `studyPhase` bị khóa ở `G-A` do `BandGate` `W/S` chưa nối (`CHẶN-02`). |
| **R8** | **Thưởng & tiến bộ** | 5% | 6.5 | 0.0 | **6.5** | 0.325 | 9/18 chế độ vẫn cộng XP lượt/combo/hoàn thành phiên không trần `400 XP/ngày` (`CHẶN-01`, `390x844-light-play_w2.jpg`). |
| **R9** | **Vòng lặp hằng ngày** | 10% | 9.0 | 0.0 | **9.0** | 0.900 | `Hôm nay v2` (`1280x800-dark-today.jpg`) liền mạch `Enter` → học → lưu giữa phiên → Recap → Ngã ba Làm sâu / Gói 10' + 2 ngày nghỉ. |
| **R10** | **Nhất quán & độ tin cậy** | 5% | 8.5 | −1.0 (`NẶNG-07,08`) | **7.5** | 0.375 | Cloudflare R2 Proxy + offline SW + bundle rất gọn; trừ `0.5` do `CLS = 0.5428` trên `#/` + `<Skeleton />` (`390x844-dark-play_v1.jpg`) và `0.5` do thiếu `80%` quota / tỉa `300` bản thu. |
| **TỔNG** | **Điểm có trọng số** | **100%** | | | | **`8.10 / 10.00`** | **5 tiêu chí `< 8.5` (`R4=7.0, R5=7.5, R7=8.0, R8=6.5, R10=7.5`) · Còn `3 CHẶN` + `8 NẶNG` → `KHÔNG ĐẠT` Cổng `G7`.** |
