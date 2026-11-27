# REVIEW CỔNG G6 (FINAL) — Hậu Kiểm Độc Lập Chặng 6

- **Reviewer:** `rv-g6-final` (`gemini-4-carbon-high`, hậu kiểm độc lập — không đọc `REVIEW-G6.md`)
- **Worktree & Commit kiểm tra:** `D:\English-wt\L1` · nhánh `qa/gate-g6-final` @ `92fb373` (`PW_PORT=5410`, `PW_CHANNEL=chrome`)
- **Kết luận Cổng `G6`:** **CHƯA ĐẠT (`8.4 / 10` — `1 CHẶN` ở E2E assertion làm `playwright` thoát mã `1` [`3/4 PASS`], `2 NẶNG` đồng bộ đường Band sang `TodayDashboard`/`StatsScreen`, `1 NHẸ` chuyển giao Chặng 7)**

---

## 1. Bảng Kết Quả Chạy Lệnh Thực Tế

| # | Lệnh kiểm tra thực tế | Kết quả | Chi tiết đo được |
|---|---|---|---|
| 1 | `npx tsc --noEmit -p .` | **PASS (`0`)** | `0` lỗi TypeScript strict toàn dự án. |
| 2 | `npx vitest run src/games/x1-exam-room/ src/core/planner/ src/features/byod/` | **PASS (`0`)** | `3/3` file pass · **`20/20` tests pass** (`today.test.ts`: 9, `byod.test.ts`: 5, `x1.test.tsx`: 6). |
| 3a | `node scripts/qa/hardcoded-colors.mjs` | **PASS (`0`)** | Màu cứng: **`0 chỗ / 0 file`** (quét 295 file). |
| 3b | `node scripts/qa/internal-jargon.mjs` | **PASS (`0`)** | Thuật ngữ nội bộ lộ ra UI: **`0 chỗ`** (quét 295 file; `#/settings` 0 chữ `"FSRS"`). |
| 4 | `$env:PW_PORT='5410'; $env:PW_CHANNEL='chrome'; npx playwright test e2e/exam-and-planner.spec.ts --project=chromium` | **FAIL (`1`) · `3/4 PASS`** | Test 1 (`14.8s`), Test 3 (`3.9s`), Test 4 (`8.2s`) **PASS** (`0 console.error`, `0 px` tràn ngang). **Test 2 FAIL** tại `e2e/exam-and-planner.spec.ts:500` (xem `G6-B1`). |

---

## 2. Đối Chiếu Mã Nguồn Chặng 6 & Bản Vá `92fb373` Với `03-LUAT-BAY-CONG-DO.md`

| Mã luật / Hạng mục | Trạng thái | Bằng chứng mã nguồn & Hành vi thực tế |
|---|---|---|
| **Diff `92fb373`** | **ĐẠT** | `engine.ts:888-889` & `db.ts:161-162` đã gắn `provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true` vào `bandSnapshots`; `today.ts:541-631` & `TodayDashboard.tsx:301-306` đã nối thông hợp đồng `X1 -> Today v2 weeklyFocus` (xác nhận E2E Test 1 `4/4` bước con xanh). |
| **`INV-PED-01`** *(Độc quyền Band thật)* | **ĐẠT lõi / Vướng `G6-B1, S1`** | `x1-exam-room/engine.ts:857-912,1003` chặn tuyệt đối `VERIFIED_OPEN`, `BYOD` và lần thi thứ 2 trên `GOLD_CAMBRIDGE` khỏi `bandSnapshots` & `BandGate`. `StatsScreen.tsx:292-297` bật `strictGoldFirstAttempt: true, allowPlacementFallback: false` và đã lên đúng `Reading (R) 6.5` (`6.0 – 7.0 · ước lượng`). |
| **`INV-PED-02`** *(Khoảng Band + cận dưới Gate)* | **ĐẠT** | `engine.ts:626-640` & `X1ExamRoom.tsx:1948-1950` luôn hiển thị khoảng hiệu chỉnh (`rangeDisplayVi`); `bandGate.ts:178-181` xét cổng W/S bằng `lowerBound`, cổng L/R bằng 2 đề `GOLD_CAMBRIDGE` liên tiếp (`27/30/33/35` trên 40). |
| **`INV-PED-03`** *(Cổng Draft 2 W1)* | **ĐẠT** | Không hồi quy; `xp.ts:315-320` khóa `emergencyUnlocked: true -> 0 XP`. |
| **`INV-PED-04`** *(Mastery XP, trần 400/ngày)* | **ĐẠT** | `x1-exam-room/engine.ts:949-978` trả `0 XP` cho `session_complete`, `+20 XP` hiệu chuẩn (chỉ lần đầu lệch `≤ 0.5`, nằm trong trần 400/ngày) và `+500 XP` vượt `Band Gate` ngoài trần ngày (E2E Test 2 xác nhận `+500 Mastery XP`). |
| **`INV-PED-05`** *(Boss N1 xuyên Today/Hub/Library)* | **ĐẠT** | `today.ts:877-884,1078-1083` cộng trọng số `boss (0.15)` và ưu tiên hiệp N1 ở Gói bận 10p; `HubScreen.tsx:377-385` hiện `hub-n1-boss-badge`; `PlaceholderScreens.tsx:290-354` hiển thị `Choáng · Chờ kiểm chứng` & `Chuỗi bài sạch: x/3`. |
| **`INV-DATA-01`** *(Chấm đáp án chuẩn Cambridge)* | **ĐẠT** | `x1-exam-room/engine.ts:453-457,538-542` dùng chung `scoreListeningAnswer`/`scoreReadingAnswer`: nhận Anh–Mỹ (`color` ↔ `colour`), ngoặc tùy chọn (`(the) 19th century`), và bác bỏ vượt `wordLimit` (`surface heat` > `ONE WORD ONLY`) — xác nhận ở E2E Test 1. |
| **`INV-PERF-01`** *(Tier 0 X1 & `#/` 0 rò `zod`)* | **ĐẠT** | `X1ExamRoom.tsx:178-184` khóa cứng Tier 0 (`data-theme="exam"`, `0` Mascot, `0` Bùa, khóa `Ctrl+F`, lưu liên tục từng ô vào `x1_active_session`). `TodayDashboard.tsx:139-146,185-190` nhường Frame 1 trước khi mở Dexie và nạp lười `bossRepo`/`bandGate` (`0` chunk `zod/schemas` ở `#/` trong E2E Test 3). |
| **`INV-UI-01`** *(Tiếng Việt sạch & 0 tràn mobile)* | **ĐẠT** | `0` jargon nội bộ, `0` màu cứng; `375×667` & `390×844` đạt `scrollWidth <= innerWidth` (`0 px` tràn ngang) trên cả 6 route `#/`, `#/hub`, `#/library`, `#/stats`, `#/settings`, `#/exam` (E2E Test 4). |
| **`D-MAX-11`** *(5 mục nav & `/vault/*` cùng origin)* | **ĐẠT** | `App.tsx:26-57` giữ chuẩn 5 mục điều hướng (`Hôm nay · Sảnh 6 Khu · Thống kê · Hồ sơ & Kho Đề · Cài đặt`); `lexpackImporter.ts:13,328-433` đồng bộ cùng origin `/vault/shard-manifest.json` (bắt gọn fallback HTML/404 không bắn `console.error`) và giải nén `.lexpack` gzip mượt vào `db.shardCache`. |

---

## 3. Danh Mục Lỗi Cần Đóng Trước Khi Qua Cổng `G6`

| Mã | Mức | Vị trí (`file:line`) | Mô tả lỗi & Nguyên nhân gốc | Hướng sửa tối thiểu đề xuất |
|---|---|---|---|---|
| **`G6-B1`** | **CHẶN** | `e2e/exam-and-planner.spec.ts:498-500` & `src/features/stats/StatsScreen.tsx:656` | Test 2 chỉ thi `reading_only` (chưa thi Listening), nên trên `#/stats` ô `Reading (R)` đã lên đúng `6.5` (`6.0 – 7.0 · ước lượng`), còn ô `Listening (L)` hợp lệ giữ chữ `"Cần thi X1 Chuẩn Vàng lần đầu"` theo `INV-PED-01`. Tuy nhiên dòng `500` lại gọi `expect(bandGatesCard).not.toContainText('Cần thi X1 Chuẩn Vàng lần đầu')` trên thẻ cha bọc cả 4 kỹ năng nên fail 100% (`PW_EXIT=1`); đồng thời dòng `498` (`'Reading (R)\n—'`) không khớp `textContent`. | Gắn `data-testid={`stats-band-gate-${sk.id}`}` cho từng ô kỹ năng ở `StatsScreen.tsx:656`; sửa `exam-and-planner.spec.ts:496-500` kiểm riêng `stats-band-gate-R` chứa `'6.5'` + `'6.0 – 7.0 · ước lượng'` và không chứa `'Cần thi X1 Chuẩn Vàng lần đầu'`, còn `stats-band-gate-L` vẫn giữ thông báo trên. |
| **`G6-S1`** | **NẶNG** | `src/games/x1-exam-room/engine.ts:926-931` & `src/features/today/TodayDashboard.tsx:284,504` | `finalizeX1ExamSession` đã tính `officialBandEstimate` từ các lần thi `X1 GOLD_CAMBRIDGE` đầu tiên nhưng chưa cập nhật ngược các kỹ năng có điểm mới vào `profile.estimatedBands` (và `TodayDashboard` chỉ đọc `profile.estimatedBands` tĩnh từ Placement). Hệ quả: `BandMeter` trên trang `#/` và độ lệch `crit`/`weakestSkill` của `buildTodayPlan` không tự cập nhật sau khi thi `X1` Chuẩn Vàng. | Khi `officialBandEstimate` khác `null` tại `x1-exam-room/engine.ts:930`, cập nhật các trường `L`/`R` (và `overall`, `confidence`) có giá trị vào `database.profile` (`profile.estimatedBands`) trước khi trả báo cáo. |
| **`G6-S2`** | **NẶNG** | `src/features/stats/StatsScreen.tsx:273-290` *(đối chiếu `estimator.ts:289-294` & `W1EssayLab.tsx:1494`, `S1MockExaminer.tsx:1303`, `PortfolioScreen.tsx:222,301`)* | `estimateProductiveSkill` (`estimator.ts:292`) chỉ nhận `mode === 'claude' \|\| mode === 'official'`, nhưng `W1`, `S1` và `Portfolio` đang ghi `bandSnapshots` với `mode: 'exam' \| 'training'`. Do đó trên `StatsScreen`, ô `Writing (W)`, `Speaking (S)` và `Overall chuẩn` sẽ luôn hiển thị `—` dù người học đã chấm bài thật. | Tại bước ánh xạ `bandSnapshots -> BandEvidence` ở `StatsScreen.tsx:278-289`, chuẩn hóa snapshot `W`/`S` có `typeof snap.band === 'number'` (`sourceGameId === 'w1' \| 's1'`) sang `mode: 'claude'` (hoặc đồng bộ ở `estimator.ts`). |
| **`G6-M1`** | **NHẸ** *(Chặng 7)* | `src/app/screens/PlayScreen.tsx:158-161`, `src/features/settings/SettingsScreen.tsx:1363` | Chuỗi cũ `"bảng 12 chế độ"` / `"Tải sẵn 9 trò chơi"` chưa cập nhật lên `18 chế độ` (thuộc phạm vi `r-7b-cf-polish` khi nâng `LAZY_CHUNK_GLOBS` đủ 18 mode ở Chặng 7). | Đưa vào checklist dọn chữ Việt & offline pack của `r-7b-cf-polish` ở Chặng 7. |
