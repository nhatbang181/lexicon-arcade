# REVIEW CỔNG G5 (FINAL) · Hậu Kiểm Độc Lập Cụm Speaking Zero-AI (`S2 · S1 v2 · Ngược-S · N5`)

- **Reviewer:** `rv-g5-final` (`gemini-4-carbon-high` — độc lập họ model với fixer `Neon`, chấm mù không đọc `REVIEW-G5.md` cũ)
- **Nhánh & Cây làm việc:** `qa/gate-g5-final` tại `D:\English-wt\L2` (sau merge `769a2c3` / commit fix `5401474`)
- **Ngày kiểm:** `2026-11-27`
- **Phán quyết Cổng `G5`:** **ĐẠT (`PASS` — ĐÓNG CỔNG `G5`, `0` CHẶN · `0` NẶNG)** · Điểm chất lượng độc lập: **`9.5 / 10`**

---

## 1. Bảng Kết Quả Chạy Lệnh Thực Tế (Thực Thi Trực Tiếp Tại `D:\English-wt\L2`)

| # | Lệnh kiểm tra | Kết quả đo thực tế | Mã thoát | Đánh giá |
|---|---|---|---|---|
| 1 | `npx tsc --noEmit -p .` | `0` lỗi kiểu tĩnh trên toàn dự án | `0` | **PASS** |
| 2 | `npx vitest run src/core/speech/ src/games/s1-mock-examiner/ src/games/s2-3-second-rule/ src/games/n5-prosody-lab/ src/games/_shared/shadow/` | **`9/9` test files · `72/72` tests PASS** (`7.73s`): `recorder` (4), `asr` (6), `metrics` (10), `vad` (8), `shadow` (6), `s1 engine` (17), `s1-v2` (8), `s2` (6), `n5` (7) | `0` | **PASS** |
| 3 | `node scripts/qa/hardcoded-colors.mjs` | **`0` chỗ / `0` file** (quét `288` file `src/**`, dùng đúng CSS design tokens) | `0` | **PASS** |
| 4 | `$env:PW_PORT='5420'; $env:PW_CHANNEL='chrome'; npx playwright test e2e/speaking-suite.spec.ts` | **`6/6` E2E tests PASS** (`1.6m`), `0 console.error`, `0 pageerror`, `0 px` tràn ngang ở `375×667` & `390×844`, `0` rò rỉ `AudioContext` sau 10 chu kỳ (`totalCreated ≥ 30`, `closed ≥ 30`, `running ≤ 1`) | `0` | **PASS** |

---

## 2. Đối Chiếu Chi Tiết Theo Luật Cứng & Đặc Tả (`03-LUAT-BAY-CONG-DO.md`)

| Mã luật / Hạng mục | Bằng chứng mã nguồn & Kiểm chứng E2E | Trạng thái |
|---|---|---|
| **`D-MAX-03`** *(Zero-AI nặng trong trình duyệt)* | Không nhúng Moonshine/Whisper/wav2vec2 hay gọi API AI ngầm. `src/core/speech/{vad,metrics,recorder}.ts` và `_shared/shadow/ShadowEngine.ts` chạy thuần WebAudio DSP nhẹ (`computeRms`, `VadProcessor`, `MicVadMonitor`, `classifyPauseMarkers`, `findHighestHesitationWindow` 25–35s, `extractRmsEnvelope`, `computeRhythmMatch` bù trễ ±2 khung). | **PASS** |
| **`B3`** *(Giữ nguyên `user gesture` iOS Safari & đúng cặp MIME + đuôi file)* | `recorder.ts:19-24,163-213` ưu tiên `audio/mp4` → `.m4a`, fallback `audio/webm` → `.webm` (tuyệt đối không gắn `.m4a` vào luồng WebM). `MultimodalExportCard.tsx:111-163` đóng gói sẵn `readyFile` + prompt vào `useRef` trước khi chạm và tách 2 nút độc lập gọi đồng bộ ngay dòng 1 click (`triggerSyncCopyPrompt` & `triggerSyncShareOrDownloadAudio`). Probe `__b3Probe` trong E2E #2 xác nhận cả 2 nút đều đạt `syncInClick === true` và `userActiveAtEntry === true`. | **PASS** |
| **`INV-PED-02`** *(Chấm khoảng hiệu chỉnh + ≥ 3 trích dẫn bằng chứng + cận dưới xét Gate)* | `GradingPanel.tsx:692-721,1136-1175` tính `computeCalibratedBandRange` và hiển thị `"Khoảng Band ước lượng"` dạng `"7.0 – 7.5 · ước lượng"` thay vì số đơn trơ trọi; `postcheck.ts:687-703` khóa `allowBandEvidence` nếu `< 3` nhận xét cụ thể khớp văn bản gốc. `S1MockExaminer.tsx:1275-1308,2819-2859` hiện thẻ khoảng Band hiệu chỉnh kèm danh sách câu trích dẫn minh chứng và ghi `band: evaluation.range.lowerBound` vào `bandRepo`. `S2` & `N5` không ghi Band (`INV-PED-01`). | **PASS** |
| **`INV-PED-04` / `D-MAX-06`** *(Mastery XP · 0 XP phiên thường · trần 400 XP/ngày)* | `S1` (`engine.ts:86-91,1070-1088`, `S1MockExaminer.tsx:1160,1346-1377`): hoàn thành phiên = `0 XP`; thưởng `calibration_accurate` (`+20 XP`) bắt buộc tự dự đoán Band trước khi chấm lệch `≤ 0.5` tối đa 1 lần/bài; đồng bộ trần `400 XP/ngày` giữa `daily_mastery_xp_v1` và `s2_daily_mastery_xp_*`. `S2` (`engine.ts:422-506`): phiên thường & `Commute` = `0 XP` (E2E #1 kiểm IndexedDB `score=0, total=0, xp=0`); kỷ lục mới `≥ 30s` thưởng `+30 XP` tối đa 1 lần/tuần. `N5` (`N5ProsodyLab.tsx:348-351`): hoàn thành phiên thường = `0 XP`; Track 2 khóa chuẩn làm chủ tới khi Track 1 đạt `≥ 85%`. | **PASS** |
| **`INV-PED-05`** *(Boss N1 kết nối 2 chiều với đầu ra thật S1)* | `S1MockExaminer.tsx:497-501,1214-1219` bơm Top 3 Boss đang sống vào gói chấm `s-2.0`; khi dán JSON chấm (`1310-1344`), `extractBossErrorsFromSpeakingResult` đẩy qua `recordRealOutputInDb({ kind: 'speaking' })` — tái phát hồi `+50%` máu, sạch lỗi 3 bài đầu ra thật liên tiếp mới chính thức hạ Boss (`+150 Mastery XP` miễn trần ngày). | **PASS** |
| **`INV-UI-01`** *(Tiếng Việt sạch, 0 tràn ngang `375×667` & `390×844`, vùng chạm ≥ 44px)* | `0` thuật ngữ nội bộ trong toàn bộ file cụm `G5` (kiểm bằng `internal-jargon.mjs`). `MultimodalExportCard.tsx:166-188,230-259` bọc `max-w-full min-w-0 break-all whitespace-normal` cho huy hiệu và nút gửi file dài. E2E #1–#5 xác nhận `scrollWidth <= innerWidth` (`0 px` tràn ngang) trên `390×844` ở mọi màn S2/S1/Ngược-S/N5 và trên `375×667` ở màn Recap S1 có file ghi âm; ô âm tiết N5 Stress Tap cao `≥ 56px` (`≥ 44px`). | **PASS** |
| **`NC-SR-12`** *(Phát âm cục bộ là proxy, nhãn 3 mức, cấm điểm 0–100)* | `N5` Track 2 (`engine.ts:192-317`, `N5ProsodyLab.tsx:1275-1338`) chỉ xuất nhãn 3 mức `Đúng / Gần / Chưa` (E2E #5 kiểm regex không có `x/100` hay `điểm x`) và luôn hiển thị `PRONUNCIATION_PROXY_DISCLAIMER_VI`. `GradingPanel.tsx:134` & `S1MockExaminer.tsx:2526,2694` ghi rõ phát âm ước tính gián tiếp khi không đính kèm audio. | **PASS** |
| **`NC-SR-20` & Quản lý bộ nhớ Audio** *(0 ASR ngầm · Cảnh báo riêng tư · Trần 300 bản ghi · 0 rò Blob/AudioContext)* | `S1` không gọi Web Speech API ngầm trong lúc thi; Track 1 & Track 3 `N5` không mở micro (`__gumCalls === 0`); nút bật ASR tùy chọn ở Track 2 `N5` tắt mặc định và có hộp cảnh báo quyền riêng tư rõ ràng (`n5-asr-privacy-warning`). `pruneExcessRecordingBlobs` giữ tối đa `300` file âm thanh gần nhất trong IndexedDB (xóa blob cũ, giữ nguyên transcript & điểm), cảnh báo khi vượt `300 MB`, và thu hồi `URL.revokeObjectURL` đầy đủ khi đổi lượt/unmount. | **PASS** |
| **Đủ tính năng Cổng `G5`** | **S2**: Liền mạch 30/60/90s vào bài `≤ 3s` ⚡ + tính mốc thành phần khi trượt 90s, `4/3/2 Replay` (`2' → 1'30" → 1'`) 3 cột đối chiếu, `Commute 60"` rảnh tay kèm khung PEEL + 4 trục lái.<br>**S1 v2 & Ngược-S**: Kho `15 Master Stories` lưu cá nhân hóa bền trong `db.kv` + gợi ý bẻ góc 4 bước, Cổng 30s tự chép đoạn vấp (`VerbatimGate`), cảnh báo học thuộc `≥ 60%` 3-gram, xuất `s-2.0` + `Take 2 Cue Card HUD` (5 từ khóa · 3 cụm C1 · 2 lời nhắc), và luồng `Ngược-S` 4 bước + `Phrase Harvest` lưu vào `V1`.<br>**N5**: Đủ 4 track (`Sniper` đa giọng UK/US/AU, `Word Production` 3 mức, `Stress Tap`, `Shadow` vạch `/` + sóng âm 2 lớp + heatmap cụm). | **PASS** |

---

## 3. Ghi Chú Nhẹ Không Chặn Cổng (`NHẸ` · Tham Khảo Cho Chặng 6–7)

1. **`[NHẸ]` Đồng bộ khóa KV trần 400 XP/ngày chiều vào `S2` (`src/games/s2-3-second-rule/engine.ts:428-442`):** `awardS1MasteryXp` của `S1` đã đồng bộ hai chiều giữa `daily_mastery_xp_v1` và `s2_daily_mastery_xp_*`, nhưng nếu trong ngày người học chạm trần `400 XP` từ các game Chặng 4 trước rồi vào thẳng `S2` lập kỷ lục tuần (`+30 XP`, tối đa 1 lần/tuần) mà chưa mở `S1`, `S2` mới chỉ đọc `s2_daily_mastery_xp_*`. Có thể gom chung về 1 helper đọc `daily_mastery_xp_v1` ở Chặng 6/7.
2. **`[NHẸ]` Fallback `PW_CHANNEL='chrome'` cho `scripts/qa/tap-targets.mjs:25`:** Giống `e2e/speaking-suite.spec.ts:7-16`, ở Chặng 7 (`r-7b` khi ghép `npm run verify:all`), nên thêm fallback `channel: process.env.PW_CHANNEL || 'chrome'` cho `tap-targets.mjs` để chạy mượt trên máy Windows chỉ cài Chrome hệ thống mà không tốn ổ đĩa tải `chromium_headless_shell`.
