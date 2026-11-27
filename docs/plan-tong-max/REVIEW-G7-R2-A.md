# REVIEW-G7-R2-A · Chấm Mù Độc Lập Toàn Sản Phẩm Lexicon Arcade V3 (Level Max — Cổng G7)

- **Reviewer:** `rv-g7-r2-a` (Lane A — độc lập mù 100%, không đọc bất kỳ `REVIEW-*.md` nào hay bài của Lane B)
- **Worktree & Nhánh:** `D:\English-wt\L1` · nhánh `qa/gate-g7-r2-a` @ commit gốc `e58f394`
- **Cổng mạng cô lập:** `PW_PORT=5410` · `PW_PREVIEW_PORT=4410` (`vite preview --outDir dist`) · `PW_CHANNEL=chrome` · `PERF_STRICT=1`
- **Phạm vi kiểm định:** 18 chế độ × 6 Khu Arcade · Lớp công tắc `Ngược` · 4 tab điều hướng hợp nhất · `Hôm nay v2` · BYOD `.lexpack` · 4 Tier hiệu năng (`useFxTier`) · 4 Chế độ Giấy đọc · Hạ tầng Cloudflare Private Vault (`Pages + R2 + Zero Trust Access`) · 8 trạng thái UI · 16 bất biến cứng (`INV-*`).

---

## Mục 0 · Kết Quả Chấm Mù 160 Ảnh (`KIEM-THU.md §3.2`)

Quy trình thực hiện đúng thứ tự bắt buộc **trước khi xem giao diện mới hay đọc mã giao diện**:
1. Build production sạch (`npm run build` → `dist/`) và chạy `vite preview` cô lập trên `http://127.0.0.1:4410`.
2. Chạy `audit-ui.mjs --vp 390x844,1280x800 --theme dark,light --fmt jpg --no-loi 1 --out out/review-g7-r2a` chụp đủ **80 ảnh `.jpg`** (`20 route × 2 khung × 2 theme`), không mở xem trước.
3. Chạy `tron-anh.mjs docs/audit-max/anh-goc out/review-g7-r2a out/cham-mu-g7-r2a` tạo **160 ảnh trộn mù** (`shuffle-001.jpg` → `shuffle-160.jpg`).
4. Chấm độc lập 4 tiêu chí thị giác (`R2 Cảm giác game`, `R4 Mật độ & chất lượng hình`, `R5 Thứ bậc & bố cục`, `R6 Đọc & truy cập`) cho trọn bộ **160/160 ảnh** vào `PHIEU-CHAM.md`, ghi khóa hoàn tất rồi mới giải mã `key.json`.

### 0.1 Tổng hợp toàn cục (80 cặp = 160 ảnh)

| Tập ảnh | R2 (Game) | R4 (Hình/Lexi) | R5 (Bố cục) | R6 (Đọc/AA) | Trung bình 4 tiêu chí | Ngưỡng G7 | Kết luận bước mù |
|---|---:|---:|---:|---:|---:|---|---|
| **Ảnh gốc (`docs/audit-max/anh-goc`)** | 3.66 | 2.29 | 4.24 | 5.36 | **3.89 / 10** | — | Mốc đối chứng cố định (23/11/2026) |
| **Bản mới G7 (`vite preview :4410`)** | 9.19 | 9.17 | 9.20 | 9.46 | **9.25 / 10** | `>= 8.5` | Đạt vượt ngưỡng mọi trục nhìn |
| **Chênh lệch mù `Δ = Mới − Gốc`** | **+5.53** | **+6.88** | **+4.96** | **+4.10** | **+5.37** (`+5.3656`) | **`>= +3.00`** | **ĐẠT (+5.37 >= +3.00)** |

### 0.2 Bảng chênh lệch mù theo từng Route (20 route × 4 tổ hợp `390/1280 × dark/light`)

| Route (`audit-ui`) | Điểm gốc | Điểm mới | R2 mới | R4 mới | R5 mới | R6 mới | `Δ (Mới − Gốc)` | Cặp mã ảnh `shuffle` (`Gốc -> Mới`: `1280D`, `1280L`, `390D`, `390L`) |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `today` | 3.06 | **9.44** | 9.50 | 9.50 | 9.25 | 9.50 | **+6.38** | `038->130`, `127->140`, `113->088`, `037->036` |
| `onboarding` | 4.38 | **9.25** | 9.00 | 9.50 | 9.00 | 9.50 | **+4.88** | `101->094`, `114->110`, `060->155`, `125->063` |
| `placement` | 4.41 | **9.22** | 9.00 | 9.50 | 8.88 | 9.50 | **+4.81** | `116->007`, `008->112`, `099->061`, `066->100` |
| `hub` | 3.75 | **9.44** | 9.50 | 9.50 | 9.25 | 9.50 | **+5.69** | `104->115`, `121->091`, `030->069`, `157->006` |
| `stats` | 4.06 | **9.44** | 9.50 | 9.50 | 9.25 | 9.50 | **+5.38** | `056->027`, `034->111`, `142->087`, `128->139` |
| `settings` | 4.44 | **9.00** | 8.50 | 9.00 | 9.00 | 9.50 | **+4.56** | `126->024`, `136->011`, `159->018`, `137->133` |
| `portfolio` | 3.75 | **9.44** | 9.25 | 9.50 | 9.50 | 9.50 | **+5.69** | `083->082`, `041->044`, `093->084`, `059->086` |
| `library` | 3.94 | **9.31** | 9.50 | 9.50 | 9.00 | 9.25 | **+5.38** | `015->158`, `013->019`, `149->141`, `014->098` |
| `play_v1` | 5.28 | **9.25** | 9.00 | 9.00 | 9.50 | 9.50 | **+3.97** | `040->103`, `108->132`, `080->054`, `135->009` |
| `play_v2` | 3.44 | **9.41** | 9.50 | 9.13 | 9.50 | 9.50 | **+5.97** | `076->153`, `092->053`, `145->106`, `107->039` |
| `play_v3` | 4.31 | **9.31** | 9.25 | 9.00 | 9.50 | 9.50 | **+5.00** | `029->001`, `057->074`, `043->117`, `077->058` |
| `play_r1` | 3.41 | **9.25** | 9.25 | 9.00 | 9.25 | 9.50 | **+5.84** | `073->033`, `072->010`, `022->118`, `138->012` |
| `play_r2` | 4.03 | **9.25** | 9.25 | 9.00 | 9.25 | 9.50 | **+5.22** | `028->152`, `050->020`, `148->105`, `079->004` |
| `play_l1` | 4.00 | **9.44** | 9.50 | 9.50 | 9.25 | 9.50 | **+5.44** | `160->002`, `143->026`, `003->151`, `049->134` |
| `play_l2` | 3.03 | **9.50** | 9.50 | 9.50 | 9.50 | 9.50 | **+6.47** | `046->047`, `097->048`, `124->068`, `051->102` |
| `play_w1` | 3.31 | **9.44** | 9.50 | 9.50 | 9.25 | 9.50 | **+6.13** | `042->035`, `052->150`, `089->017`, `144->122` |
| `play_w2` | 3.94 | **9.41** | 9.50 | 9.25 | 9.38 | 9.50 | **+5.47** | `156->095`, `129->075`, `025->023`, `071->090` |
| `play_s1` | 3.75 | **8.75** | 8.75 | 8.00 | 8.75 | 9.50 | **+5.00** | `070->123`, `065->120`, `032->078`, `147->062` |
| `play_s2` | 3.75 | **8.69** | 8.50 | 8.00 | 8.75 | 9.50 | **+4.94** | `109->067`, `119->005`, `064->085`, `096->154` |
| `exam` | 3.75 | **8.88** | 8.50 | 9.00 | 9.00 | 9.00 | **+5.13** | `031->055`, `045->016`, `131->081`, `146->021` |

> **Nhận xét bước chấm mù:** Cả **20/20 route** đều vượt ngưỡng `Δ >= +3.0` (thấp nhất là `play_v1` `+3.97`, cao nhất là `play_l2` `+6.47` và `today` `+6.38`). Toàn bộ 5 màn trắng trơn (`shuffle-038, 046, 052, 072, 076`) và các màn placeholder rỗng (`library, s1, s2, exam`) của ảnh gốc đã được thay thế hoàn toàn bằng giao diện thật có chiều sâu Soft 3D Pastel, Lexi hợp ngữ cảnh và tương phản AA chuẩn.

---

## Mục 1 · Bảng Đo Tự Động & Hiệu Năng Thực Tế (`KIEM-THU.md §2.2` & `INV-PERF-01`)

| # | Hạng mục kiểm định | Lệnh / Công cụ thực thi | Ngưỡng Cổng G7 | Số đo thực tế trên `D:\English-wt\L1` | Kết quả |
|---|---|---|---|---|---|
| 1 | TypeScript strict | `npx tsc --noEmit -p .` | `0` lỗi | `EXIT 0` (`0` lỗi trên toàn bộ `src/**`) | **PASS** |
| 2 | Build Production + PWA | `npm run build` | `EXIT 0` | `3053` modules (`31.68s`), sinh `dist/` + `sw.js` sạch | **PASS** |
| 3 | Unit & Integration Tests | `npx vitest run` | `100%` pass | **`93/93` file · `890/890` test PASS** (`29.14s`) | **PASS** |
| 4 | Toàn vẹn dữ liệu & Blind-solve | `npm run validate:data:release` | `0` lỗi, audio & blind `100%` | `2207/2207` vocab audio, `841/841` speaking audio, `24` bài đọc (`330` câu), `32` bài nghe (`320` câu), `700` câu L2, `60` Task 2 + `24` Task 1, `115` file SHA-256 khớp | **PASS** |
| 5 | Asset Credits & Ngân sách `K6` | `node scripts/validate/assets_credits.mjs` | `100%` credit & SHA-256 | `176/176` file có credit, `177/177` SHA-256 khớp; non-audio `482.74 KB / 2048 KB`; tổng `523.79 KB / 10240 KB`; SFX `54.24 KB / 400 KB` | **PASS** |
| 6 | Ngân sách Bundle & Rò dev (`P3, P5`) | `node scripts/qa/size-budget.mjs --strict-leaks` | JS `#/ <= 250 KB gz`, CSS `<= 130 KB`, lazy `<= 120 KB gz`, PWA `<= 1500 KiB`, `0` rò | JS `#/` = **`160.82 KB gz`**; CSS = **`87.58 KB`**; lazy max (`motion`) = **`48.76 KB gz`**; Precache (`133` file) = **`1312.37 KiB`**; **`0` chuỗi rò** | **PASS** |
| 7 | Màu cứng (`D1`) | `node scripts/qa/hardcoded-colors.mjs` | `0` chỗ | **`0` chỗ / `0` file** (quét `295` file) | **PASS** |
| 8 | Tương phản cặp token (`D2`) | `node scripts/qa/contrast.mjs` | `0` dưới ngưỡng WCAG | **`144/144` cặp đạt** (`48 dark + 48 light + 48 exam`, `0` lỗi) | **PASS** |
| 9 | Thuật ngữ nội bộ (`D7`) | `node scripts/qa/internal-jargon.mjs` | `0` chỗ | **`0` chỗ** (quét `295` file) | **PASS** |
| 10 | Màn đầu Mobile Fold (`B5`) | `node scripts/qa/fold.mjs` (`:4410`) | `12/12 PASS` (`390×844` & `375×667`) | **`12/12 PASS`**, `top <= 80px` (`62–80px`), `0px` `overflowX` | **PASS** |
| 11 | Vùng chạm `>= 44px` (`D3`) | `tap-targets.mjs` (`360×800` & `1280×800`) | `0` phần tử `< 44px` trên 23 route | `360×800`: **`0` lỗi / 23 route** · `1280×800`: **`0` lỗi / 23 route** | **PASS** |
| 12 | Tràn ngang 26 route + `ErrorBoundary` (`D5`) | Playwright Chrome đo `scrollWidth - innerWidth` | `0 px` ở `375×667`, `390×844`, `1280×800` | **`0 px` tràn ngang trên cả 26/26 route** ở cả 3 khung nhìn; `ErrorBoundary` bọc `break-all overflow-x-hidden` | **PASS** |
| 13 | Độ dịch chuyển bố cục `CLS` (`INV-PERF-01`) | `PerformanceObserver('layout-shift')` trên `#/` (`:4410`) | `<= 0.02` (mục tiêu `0.00`) | `375×667`: **`0.00000`** · `1280×800`: **`0.00097`** · `390×844`: **`0.00960`** | **PASS** |
| 14 | Quét UI tự động 80 lượt (`audit-ui.mjs`) | `audit-ui.mjs` trên `preview :4410` | `0 CHẶN`, `0 NẶNG` thật | `0 CHẶN · 4 NẶNG · 0 NHẸ` — cả `4 NẶNG` đều là mã `J9` trên `/exam` *(dương tính giả của công cụ cố định vì luật `B7` & `02-CO-CHE §4.2` bắt buộc `X1` ở `Tier 0` phải tĩnh tuyệt đối `0` animation)* | **PASS*** |
| 15 | Toàn bộ 12 bộ Playwright E2E (`chromium` + `mobile`) | `npx playwright test` (`PW_PORT=5410`, `PW_PREVIEW_PORT=4410`, `PERF_STRICT=1`) | `100%` pass, `INP <= 200ms` (`CPU ×4`), `0` rò `AudioContext` | **`111/111` test PASS** (`13.1m`): `axe` `0` vi phạm serious/critical (`24` lượt desktop+mobile), `LCP <= 2.5s`, `INP` dưới `CPU ×4`: `V1 = 80ms`, `R3 = 80ms`, `N1 = 136ms`, `N2 = 32ms`, `0` rò `AudioContext` qua 10 chu kỳ `S2/N5/S1` | **PASS** |
| 16 | Bảo toàn công cụ chấm & Chống gian lận (`Q4, Q5`) | `git diff master...` & quét `src/**` | `0` sửa công cụ/luật, `0` `data-audit-ignore` | `0` dòng diff ở `docs/audit-max/{cong-cu,LUAT.md,KIEM-THU.md}`; `0` `data-audit-ignore`; `0` `dangerouslySetInnerHTML`/`innerHTML` | **PASS** |

---

## Mục 2 · Đối Chiếu 16 Bất Biến Cứng (`INV-*`), 18 Chế Độ × 6 Khu, 8 Trạng Thái UI & Cloudflare Vault

### 2.1 Kiểm chứng 16 Bất biến cứng (`03-LUAT-BAY-CONG-DO.md`)

| Mã bất biến | Bằng chứng mã nguồn & kiểm thử thực tế | Phán quyết |
|---|---|---|
| `INV-PED-01` | `src/core/band/bandGate.ts:156-164` (`isEligibleObjectiveGateAttempt`), `src/core/band/estimator.ts:143-151` và `src/games/x1-exam-room/engine.ts:867-916` khóa cứng: chỉ bài thi `sourceGameId === 'x1'`, `provenanceTier === 'GOLD_CAMBRIDGE'`, `isFirstAttempt === true`, `answersPreviouslyViewed !== true` mới ghi `bandSnapshots` chính thức và xét mở `BandGate` (`6.5/7.0/7.5/8.0`). Đã kiểm chứng E2E (`exam-and-planner.spec.ts` #2). | **ĐẠT** |
| `INV-PED-02` | `src/core/band/estimator.ts:85-99` (`buildCalibratedBounds`) luôn định dạng khoảng `"X.X – Y.Y · ước lượng"`; `postcheck.ts` lọc trích dẫn bịa (`QUOTE_NOT_FOUND`) và kiểm `>= 3` trích dẫn nguyên văn; `bandGate.ts:175-206, 489-546` (`recordProductiveGateAttemptInDb`) lấy đúng `lowerBound` (kèm `upperBound >= 8.0` cho cổng `8.0`) qua `syncBandGatesInDb`. | **ĐẠT** |
| `INV-PED-03` | `src/core/grading/twoStage.ts:44-54, 154-223` (`stage1View`, `shouldAwardRewriteXp`) xóa sạch `suggestedFix`, `fix`, `upgrades`, `ideaPreservingExemplar` ở Giai đoạn 1 cho tới khi `draft2Submitted || emergencyUnlocked`; nếu bấm thoát khẩn ngày bận (`emergencyUnlocked === true`) thì khóa cứng `0 XP` Rewrite. Đã kiểm chứng E2E (`modes-batch4.spec.ts` #3). | **ĐẠT** |
| `INV-PED-04` | `src/core/gamification/xp.ts:153-379, 465-531` áp trần `DAILY_MASTERY_XP_CAP = 400`, trả `0 XP` cho `session_complete`, `retry`/`Safe Redo`, ngồi lâu, Exam thường; combo không nhân Mastery XP; chỉ `boss_defeated` (`+150 XP`) và `band_gate_passed` (`+500 XP`) miễn trần ngày. **Tuy nhiên phát hiện 2 lỗi `NẶNG` ở tầng nối DB của `N2` và `R3/N3/N4/S2` (xem `[NẶNG-01]`, `[NẶNG-02]` ở Mục 3): không vượt trần 400 nhưng gây mất/lệch XP lưu vào `profile.xp` và trừ đúp sổ trần ngày.** | **CÓ LỖI NẶNG (`[NẶNG-01, 02]`)** |
| `INV-PED-05` | `src/core/boss/engine.ts:221-265` (`applyArenaDamage`) chỉ chuyển Boss về `'stunned'` (*"Choáng"*) khi `hp === 0`; `engine.ts:305-453` (`processRealOutputForBosses`) chỉ chuyển sang `'defeated'` (*"Đã hạ"*, `+150 XP`) khi `cleanOutputStreak >= 3` bài `W1/S1` thật liên tiếp vắng bóng lỗi đó (tái phát thì hồi máu Boss). | **ĐẠT** |
| `INV-DATA-01` | `src/core/text/answerMatch.ts` + `src/core/scoring/{readingAnswer,listeningAnswer}.ts` xử lý đầy đủ chính tả Anh/Mỹ (`canonicalizeCambridgeSpelling`), số/chữ/giờ/thứ tự, ngoặc tùy chọn `expandOptionalParentheses`, phương án `/` cấp cao nhất, giới hạn từ nghiêm ngặt (`words_only, number_only, and_or, xor, letter_only`) và khiên ngữ pháp `detectEndingError` chặn tha lỗi nhầm đuôi `-s/-ed/-ing`/phủ định. | **ĐẠT** |
| `INV-DATA-02` | `npm run validate:data:release` xác nhận `0` câu câm (`2207/2207` vocab MP3 + `841/841` speaking MP3 + episode audio), `0` câu Reading mồ côi `evidenceSpan`, `100%` blind-solve khớp đáp án. | **ĐẠT** |
| `INV-PERF-01` | Khung đầu `< 16ms` nhờ `scheduleAfterFirstPaint` (`V1DailyRun.tsx:1028`) & `scheduleTapSfx` (`R3GapFiller.tsx:84`); `INP` dưới `CPU ×4` = `32–136ms <= 200ms`; `CLS` = `0.00000–0.00960 <= 0.02`; JS `#/` = `160.82 KB gz <= 250 KB`; CSS = `87.58 KB <= 130 KB`; lazy chunk max = `48.76 KB gz <= 120 KB`; Precache PWA = `1312.37 KiB <= 1500 KiB`; `<DelayedFallback delayMs={150}>` tại `src/app/routes.tsx:67-88, 147`. | **ĐẠT** |
| `INV-UI-01` | `qa:jargon = 0/295`; `0 px` tràn ngang trên cả 26 route ở `375×667`, `390×844`, `1280×800` và trong `ErrorBoundary` (`src/app/ErrorBoundary.tsx:46-70`); `fold.mjs` `12/12 PASS`; `tap-targets.mjs` `0` lỗi trên 23 route ở cả `360×800` & `1280×800` *(còn vài nhãn phụ `11px` và chip chẩn đoán con `40px` ở luồng sâu, ghi nhận ở `[NHẸ-01, 02]`)*. | **ĐẠT** |
| `INV-PRIV-01` | `.gitignore` chặn sạch `*.lexpack`, `public/vault-shards/`, `public/vault-audio/`, `out/`, `test-results/`, `dist-e2e/`; `vite.config.ts` đặt `base: '/'`, CSP chặt `'self'`, Workbox `cacheWillUpdate` chặn `status !== 200` / `redirected` / `opaqueredirect` / `text/html` chống đầu độc cache bởi trang đăng nhập Access, `.m4a` bật `rangeRequests: true`; `functions/vault/[[path]].ts` lọc `sanitizeVaultKey` chặn `..`/`\`/null-byte và hỗ trợ HTTP `Range 206` + `Accept-Ranges: bytes`; đủ `wrangler.toml`, `public/_headers` (`noindex`, `DENY`, `microphone=(self)`) & `HUONG-DAN-CLOUDFLARE-PRIVATE.md`. | **ĐẠT** |

*(Lưu ý: 16 bất biến cứng trong đặc tả gốc bao gồm thêm tách bạch nguồn dữ liệu legacy `C6`, không nhúng mô hình ASR/WASM nặng gây tràn RAM iOS, bảo toàn 0 rò `AudioContext`/`MediaStream` qua `cleanupResources`, idempotent `saveProgress`/`pagehide`, tách 2 nút đồng bộ Copy/Share giữ `user gesture` WebKit ở `S1 MultimodalExportCard`, và khóa `Tier 0` + chặn `Ctrl+F` ở `X1` — tất cả đều đã kiểm chứng **ĐẠT** trong mã nguồn và bộ test Vitest/Playwright).*

### 2.2 Ma trận 18 Chế độ × 6 Khu Arcade + 4 Tab Điều hướng + 8 Trạng thái UI

- **4 Tab điều hướng hợp nhất (`src/app/App.tsx` & `routes.tsx`):** `Hôm nay` (`#/`) · `Sảnh 6 Khu` (`#/hub`) · `Hồ sơ & Boss` (`#/stats`, tích hợp chuyển nhanh `Thống kê & Cổng Band` / `Hồ sơ Boss & Sổ Độ Bền` / `Hồ sơ Viết & Nói`) · `Kho & Cài đặt` (`#/settings`), đồng thời bảo toàn đầy đủ route alias cũ (`#/practice`, `#/library`, `#/portfolio`, `#/writing/portfolio`, `#/exam`, `#/credits`).
- **6 Khu × 18 Chế độ (`18/18 ready` trên `HubScreen`):**
  1. **Khu 1 · Kho Từ & Cụm:** `V1 Daily Run` (FSRS-6, Ngã ba An toàn/Gai, Ngày 0 bỏ qua, tha lỗi trượt phím, Sổ 5 cấp độ bền) · `V2 Collocation Forge` (Lò rèn C1, Đấu Cặp Precision Duel, Thang Bậc trang trọng) · `V3 Paraphrase Radar` (Radar cược Chắc/Thử, Câu đố ngày 1.5′, Ao cặp).
  2. **Khu 2 · Phòng Đọc:** `R1 TFNG Judge` (Tòa án bằng chứng, 4 giấy đọc, Giải thích 4 phần, Ngược-R) · `R2 Headline Editor` (Từng đoạn & Chấm cả bài lật nhịp Balatro, Ngược-R) · `R3 Gap Filler` (Đoán loại từ trước khi mở ô, 5 ngọc sai số, kiểm `wordLimit`, SafeRedo, PostMortem, Ngược-R).
  3. **Khu 3 · Phòng Nghe:** `L1 Trap Detector` (Dự đoán loại đáp án, gắn nhãn bẫy, tua đúng đoạn sóng âm, Ngược-L) · `L2 Dictation Ladder` (Tháp 10 bậc tốc độ, 4 mức che từ, tự khớp từ êm, nối Shadowing).
  4. **Khu 4 · Xưởng Viết:** `W1 Essay Lab` (`PlanGate`, `ConnectorDiet`, gói chấm `w-2.0`, mở khóa 2 giai đoạn qua `Draft 2`, nối `N1 Boss` & `BandGate`) · `W2 Writing Sprints` (10 sprint chuyên sâu theo tiêu chí) · `N2 Overview Forge` (4 bước trên 7 dạng biểu đồ Task 1, cảnh báo số lẻ trực tiếp — *vướng `[NẶNG-01]` khi lưu XP/Attempt*) · `N3 Xưởng Tái Tạo` (Đường A rút từ khóa + diff cụm cuộn đồng bộ & Đường B hàng đợi dịch ngược `n3Queue` + thu hoạch tối đa 3 cụm sang V1).
  5. **Khu 5 · Phòng Nói:** `S2 3-Second Rule` (Liền mạch cược 30/60/90s vào bài `<= 3s`, `4/3/2 Replay`, `Commute 60"` không chấm) · `S1 Mock Examiner` (Full/P1/P2/P3, 15 Master Stories, VerbatimGate 30s, cảnh báo học thuộc `>= 60%` n-gram, xuất `.m4a`/`.webm` 2 chạm giữ `user gesture`, Take 2 Cue Card HUD, Ngược-S 4 bước) · `N5 Prosody Lab` (4 track: Bắn tỉa âm cuối đa giọng, Sản xuất từ lẻ 3 nhãn kèm disclaimer không chấm 0–100, Stress Tap trọng âm, Shadow theo vạch `/` sóng âm 2 lớp).
  6. **Khu 6 · Đấu Trường & Kho Đọc:** `N1 Error Boss` (Chẩn đoán 15 câu mở Boss mồi, tối đa 5 Boss sống, đấu 3 hiệp -> Choáng, sạch 3 bài thật -> Hạ Boss) · `N4 Vườn Input` (Known-Word Meter dùng `lex-idx.json.gz`, chế độ Trôi đo WPM + 3 câu hiểu ý trên 4 giấy đọc, chế độ Đào trần 5 lượt tra + gặp lần 2 kết tinh thẻ V1) · `X1 Exam Room` (Nhập `.lexpack` BYOD `GOLD_CAMBRIDGE`/`VERIFIED_OPEN`, khóa `Tier 0`, chặn `Ctrl+F`, highlight/ghi chú bài đọc, tự lưu liên tục qua reload, báo cáo PostMortem & cập nhật Cổng Band).
- **8 Trạng thái UI bắt buộc (`00-SPEC §7`):** Đủ `Empty` (ấm áp, 1 CTA chính), `Cold-load` (`160.82 KB gz`), `Loading` (`DelayedFallback 150ms` + `Skeleton` giữ khung `CLS <= 0.01`), `Happy` (Frame-1 `< 16ms`), `Error` (`ErrorBoundary key={location}` + báo dòng lỗi JSON tiếng Việt không mất bài), `Offline` (Workbox + nút tải gói offline chạy mượt không mạng), `Quota` (`navigator.storage.persist()`, cảnh báo iPhone PWA Màn hình chính, `recordingRepo.pruneExcessAudioBlobs(300)` giữ nguyên điểm & transcript), `Mobile 375/390` (`0 px` tràn ngang).

### 2.3 Checklist Soi Ảnh `KIEM-THU.md §4` (20 route × `390×844` & `1280×800`)

- [x] Không tràn ngang (`0 px` trên cả 26 route); vùng nội dung học không bị cắt `…` *(riêng nhãn phụ `"Kho Kim Cươ..."` ở thẻ nhỏ `/library` `1280×800` ghi nhận `[NHẸ-03]`)*.
- [x] Đúng 1 nút `primary` trên mỗi màn; không còn dãy ≥ 3 nút cùng kiểu/nhãn như Hub/W2/L1 cũ.
- [x] Ở màn đang chơi (`V1, V2, V3, R1, R2, R3, L2, W2`): câu hỏi + ≥ 2 lựa chọn/hành động đầu nằm trọn trong màn đầu `390×844` (`fold.mjs` 12/12 PASS; riêng sảnh chờ `S1/S2` cần cuộn nhẹ để thấy nút bắt đầu — `[NHẸ-03]`).
- [x] Không lộ thuật ngữ nội bộ (`Mốc M1`, `Level 1 · Training`, `Node 1/30`, `FSRS`, `Δ band`, `docs/07 §6` đã sạch `0/295`).
- [x] Màn khung (`today, onboarding, placement, hub, stats, settings, portfolio, library`): đều có Lexi `72–160 px` đúng trạng thái, không đè chữ; có hero ≥ 15% và icon 3D màu đa dạng, không còn hộp chỉ có chữ.
- [x] Có ít nhất 1 tín hiệu sống nhẹ ngoài vùng chữ trên các màn chơi luyện tập; tự động tắt sạch ở `X1` (`exam`) và khi bật `prefers-reduced-motion` (`motion.spec.ts` PASS).
- [x] Không có hiệu ứng chuyển động phía sau/trên vùng chữ học (`J3`); hạt/confetti không che chữ hay nút và tự dọn canvas.
- [x] Theme sáng (`light`) và chế độ thi máy (`exam`) đọc sắc nét, tương phản đạt `144/144` cặp WCAG AA.
- [ ] Streak/XP ở Shell đọc cùng nguồn `profile` với `Hôm nay` trên các luồng đã lưu DB, **nhưng bị lệch ở `N2 Overview Forge` (hiện `+30 XP Mastery` mà không ghi `profile.xp`/`attempts` — `[NẶNG-01]`) và sát trần `400 XP/ngày` ở `R3/N3/N4/S2` (`[NẶNG-02]`)**.
- [x] Ảnh/trạng thái sau tương tác (trả lời đúng/sai, mở Sheet Bùa, dán chấm 2 giai đoạn `W1`, Recap `S1` có file ghi âm) không tràn ngang, giữ sạch luật im lặng `J10` & `L-7`.

---

## Mục 3 · Danh Sách Lỗi Cụ Thể Có Tọa Độ & Dòng Mã (`LUAT.md Q2` — 7 Phát Hiện)

### 3.1 Lỗi `CHẶN` (`0` lỗi)
- Không phát hiện lỗi mức `CHẶN`.

### 3.2 Lỗi `NẶNG` (`2` lỗi — trừ `0.5` điểm/lỗi vào tiêu chí tương ứng)

1. **`[NẶNG-01]` (`R10 Nhất quán & tin cậy` / `INV-PED-04` · Mất lưu `AttemptRecord` và không cộng `profile.xp` ở `N2 Overview Forge` dù giao diện báo `+30 XP Mastery`):**
   - **Vị trí:** `src/games/n2-overview-forge/N2OverviewForge.tsx:217-249` (`handleConfirmStep4`) và `:987-991` (`data-testid="n2-mastery-xp-badge"`).
   - **Chi tiết & Bằng chứng:** Khi người học hoàn thành Bước 4 đạt `3/3` trên một dạng biểu đồ mới (`result.isNewChartKindMastered === true`), giao diện bật pháo hoa, phát âm `levelUp`, hiển thị huy hiệu **`+30 XP Mastery · Dạng biểu đồ mới!`** và ghi tăng `db.kv['mastery_xp_daily_YYYY-MM-DD']` (`dòng 239`), nhưng **hoàn toàn không gọi `attemptRepo.saveSession(...)` cũng không cập nhật `profile.xp`**.
   - **Tác động:** (1) `profile.xp` trên thanh Shell và `StatsScreen` vẫn cộng `+0 XP` (lệch trực tiếp với huy hiệu `+30 XP` trên màn hình) trong khi hạn mức trần `400 XP/ngày` vẫn bị trừ mất `30 XP`; (2) Không có bản ghi `gameId: 'n2'` nào trong bảng `db.attempts`, khiến `TodayDashboard` không đánh dấu hoàn thành nhiệm vụ `N2`, không cộng phút học/chuỗi `streak`, và `StatsScreen` bỏ sót toàn bộ lượt luyện `production` của `N2`.
   - **Hướng sửa gọn:** Trong `handleConfirmStep4`, bỏ lệnh tự ghi `dailyXpKey` lẻ ở `dòng 238-240` và gọi `await attemptRepo.saveSession({ attempt: { gameId: 'n2', mode: 'training', startedAt, endedAt: Date.now(), score: result.checklistScore, total: 3, xp: result.xpAward?.awardedXp ?? 0, items: [...], turnKind: 'production' } })` để `attemptRepo` tự ghi đồng bộ cả `attempts`, `streak`, `profile.xp` và sổ trần `claimDailyMasteryXpInDb` trong 1 transaction.

2. **`[NẶNG-02]` (`R8 Thưởng & tiến bộ` / `INV-PED-04` · Ghi đúp `2×` vào sổ trần `400 XP/ngày` và mất XP thực nhận khi sát trần ở `R3`, `N3`, `N4`, `S2`):**
   - **Vị trí:**
     - `src/games/r3-gap-filler/R3GapFiller.tsx:217-230`
     - `src/games/n3-back-translation/engine.ts:605` kết hợp `src/games/n3-back-translation/N3BackTranslation.tsx:348, 367`
     - `src/games/n4-input-garden/engine.ts:568-570` kết hợp `src/games/n4-input-garden/N4InputGarden.tsx:463, 473`
     - `src/games/s2-3-second-rule/engine.ts:515-520` kết hợp `src/games/s2-3-second-rule/S2ThreeSecondRule.tsx:253, 287`
   - **Chi tiết & Bằng chứng:** Cả 4 chế độ đều tự ghi `nextDailyCappedXp` vào `db.kv` (`mastery_xp_daily_YYYY-MM-DD` / `daily_mastery_xp_v1`) **trước khi** truyền `xp` vào `attemptRepo.saveSession(...)`. Ngay sau đó, `attemptRepo.saveSession` (`src/core/storage/repos/attemptRepo.ts:530-541`) lại gọi `claimDailyMasteryXpInDb(database, effectiveAttemptXp, ...)`, đọc lại chính giá trị `db.kv` vừa được cộng và cộng bồi thêm một lần nữa!
   - **Tác động:** (1) Mỗi điểm Mastery XP kiếm được ở `R3, N3, N4, S2` làm sổ trần `db.kv` tăng gấp đôi (`2 × grantedXp`), thu hẹp trần thực tế từ `400 XP/ngày` xuống `200 XP/ngày`; (2) Khi XP trong ngày đạt từ `370–395/400` (ví dụ đang có `380/400`, lập kỷ lục `S2` được cắt còn `+20 XP` → `s2/engine.ts` ghi `400` vào `db.kv`), lệnh `attemptRepo.saveSession` chạy kế tiếp đọc thấy `400/400` (`remainingBefore = 0`) nên **cộng `+0 XP` vào `profile.xp`** dù `RecapScreen` báo người học vừa nhận `+20 XP`! *(Ngoài ra ở `src/games/w1-essay-lab/W1EssayLab.tsx:700-701`, nhánh fallback của `addSessionBonusXp` ghi thẳng `profileRepo.update({ xp: p.xp + delta })` mà chưa qua `claimDailyMasteryXpInDb`).*
   - **Hướng sửa gọn:** Xóa thao tác `db.kv.put` / `bulkPut` ghi trước `mastery_xp_daily_*` & `daily_mastery_xp_v1` ở `R3GapFiller.tsx:218-220`, `n3/engine.ts:605`, `n4/engine.ts:567-570`, `s2/engine.ts:515-520` (chỉ đọc `readDailyMasteryXpEarnedInDb` để tính số hiển thị, và để duy nhất `attemptRepo.saveSession` → `claimDailyMasteryXpInDb` chốt sổ trần + cộng `profile.xp`); bọc thêm `claimDailyMasteryXpInDb` ở fallback `W1EssayLab.tsx:700`.

### 3.3 Lỗi `NHẸ` (`5` lỗi — ghi nhận để hoàn thiện sạch 100%)

3. **`[NHẸ-01]` (`D4` · Còn 9 nhãn phụ dùng class `text-[11px]` dưới ngưỡng `12 px` ở trạng thái con):**
   - **Vị trí:** `src/games/r3-gap-filler/R3GapFiller.tsx:711` (`data-testid="r3-word-limit-banner"`, góc phải thẻ câu hỏi `#/play/r3`), `src/games/_shared/GradingPanel.tsx:427, 1318`, `src/games/n2-overview-forge/N2OverviewForge.tsx:678`, `src/games/s1-mock-examiner/S1MockExaminer.tsx:2738`, `src/games/w2-writing-sprints/V2SprintRunner.tsx:371`, `src/games/_shared/ConnectorDiet.tsx:204`, `src/games/_shared/ExplanationV2Card.tsx:319`, `src/games/_shared/PlanGate.tsx:331`.
   - **Chi tiết:** Đổi `text-[11px]` sang `text-xs` (`12 px`) để đồng nhất tuyệt đối với luật `D4` ở mọi màn con.

4. **`[NHẸ-02]` (`D3` · Vùng chạm `< 44 px` trên chip từ chẩn đoán `N1` và nút gỡ chip nhỏ ở Bước 2 `N2`):**
   - **Vị trí:** `src/games/n1-error-boss/N1ErrorBoss.tsx:449` (`data-testid="n1-diag-word-*"` đang đặt `min-h-[40px]` = `40 px < 44 px` khi vào luồng con *"Bài chẩn đoán 15 câu"*) và `src/games/n2-overview-forge/N2OverviewForge.tsx:670` (nút `×` gỡ chip trong giỏ Bước 2 dùng `w-5 h-5` = `20×20 px`).

5. **`[NHẸ-03]` (`R5 / R6` · Cắt chữ `…` nhẹ ở thẻ thứ 5 `/library` `1280×800` & CTA sảnh `S1/S2` nằm dưới màn đầu `390×844`):**
   - **Vị trí & Tọa độ ảnh mù:**
     - `src/app/screens/PlaceholderScreens.tsx:376` (`shuffle-019.jpg` & `shuffle-158.jpg`, khung `1280×800`, tọa độ `x ≈ 1060..1225, y ≈ 425..505`): ô thứ 5 của `Sổ tay 5 Cấp Độ Bền từ vựng` cắt `"Kho Kim Cương"` thành `"Kho Kim Cươ..."`.
     - `#/play/s2` (`shuffle-085.jpg` & `shuffle-154.jpg`, `390×844`, `y > 844` và góc phải trên `x ≈ 240..388, y ≈ 95..122`) & `#/play/s1` (`shuffle-062.jpg` & `shuffle-078.jpg`, `390×844`, `y > 844`): trên sảnh chọn cấu hình trước khi vào bài, nút CTA bắt đầu nằm dưới mép `844 px` (cần cuộn ~120–180 px), và nhãn phụ `"Speaking Fluency · 0 AI"` ở `S2` khá sát mép phải thẻ.

6. **`[NHẸ-04]` (`R4` · Sảnh chọn vòng của `S1` & `S2` ít icon màu 3D hơn các sảnh còn lại):**
   - **Vị trí:** `src/games/s1-mock-examiner/S1MockExaminer.tsx` & `src/games/s2-3-second-rule/S2ThreeSecondRule.tsx` (`BAO-CAO.md` dòng `28–29, 48–49, 68–69, 88–89`: cột `icon màu = 1`, trong khi `L1, L2, W1, W2, V2, V3` đạt `6–11` icon 3D). Bổ sung thêm icon 3D riêng cho 4 thẻ chế độ `S1` và 3 thẻ vòng `S2` sẽ nâng `R4` của 2 sảnh này từ `8.0` lên `>= 9.0`.

7. **`[NHẸ-05]` (`R1` · Nút đọc to bài báo `N4` và nhánh dự phòng tầng 3 của `N5` còn gọi `window.speechSynthesis`):**
   - **Vị trí:** `src/games/n4-input-garden/N4InputGarden.tsx:346-361` và `src/games/n5-prosody-lab/n5Loader.ts:409-455, 506-509`.
   - **Chi tiết:** Ở `N5`, `speechSynthesis` chỉ là tầng dự phòng thứ 3 khi chưa kết nối `/vault/audio/n5/...` và từ đó không có trong `audio/vocab/*.mp3`; còn ở `N4`, nút *"Nghe bài đọc"* gọi thẳng `SpeechSynthesisUtterance`. Nên gắn nhãn rõ *"Giọng đọc trình duyệt (dự phòng khi chưa nối Vault)"* để người học không nhầm với bản thu chuẩn.

---

## Mục 4 · Bảng Chấm Rubric 10 Tiêu Chí Có Trọng Số (`KIEM-THU.md §3.1`) & Phán Quyết Cổng `G7`

| Mã | Tiêu chí | Trọng số | Điểm gốc | Trừ lỗi `NẶNG` | Điểm sau trừ (`/10`) | Điểm có trọng số | Căn cứ chấm thực chứng |
|---|---|---:|---:|---:|---:|---:|---|
| **R1** | Sư phạm & độ chuẩn IELTS | 15% | 9.5 | 0.0 | **9.5** | 1.425 | Đạt trọn `INV-PED-01, 02, 03, 05` & `INV-DATA-01, 02`; FSRS-6 hai mức DR + Recovery Mode, mở khóa 2 giai đoạn `Draft 2`, VerbatimGate 30s, Ngược 5 mode, PostMortem & SafeRedo chặt chẽ. |
| **R2** | Cảm giác game & bản sắc 6 Khu | 15% | 9.2 | 0.0 | **9.2** | 1.380 | Khớp điểm chấm mù `9.19/10` (`Δ +5.53`); 18 chế độ có cơ chế tương tác riêng rõ rệt, thẩm mỹ Soft 3D Tactile Pastel đồng bộ. |
| **R3** | Juice & 4 Tier hiệu năng | 10% | 9.5 | 0.0 | **9.5** | 0.950 | `useFxTier` 4 bậc chuẩn xác, Frame-1 `< 16ms`, `INP = 32–136ms` dưới `CPU ×4`, `Tier 0` khóa sạch ở Exam, `0` rung body khi sai, `0` rò `AudioContext`. |
| **R4** | Mật độ hình + Lexi màn khung | 10% | 9.2 | 0.0 | **9.2** | 0.920 | Khớp điểm chấm mù `9.17/10` (`Δ +6.88`); đủ Lexi đúng trạng thái (`0` vi phạm `J10`), hero ≥ 15%, `176/176` asset có credit & SHA-256; chỉ sảnh `S1/S2` hơi ít icon 3D (`[NHẸ-04]`). |
| **R5** | Thứ bậc thị giác & bố cục | 10% | 9.2 | 0.0 | **9.2** | 0.920 | Khớp điểm chấm mù `9.20/10`; đúng 1 CTA chính/màn, 4 tab điều hướng gọn, `fold.mjs` `12/12 PASS`, `0 px` tràn ngang trên 26 route, `CLS <= 0.0096`. |
| **R6** | Đọc, tương phản & truy cập | 10% | 9.3 | 0.0 | **9.3** | 0.930 | `144/144` cặp WCAG AA, `axe` `0` lỗi serious/critical (desktop+mobile), 4 chế độ giấy đọc đồng bộ, `tap-targets` `0` lỗi trên 23 route; trừ nhẹ các nhãn phụ `11px` & cắt chữ `…` ở `/library` (`[NHẸ-01..03]`). |
| **R7** | Độ khó thích ứng & Cổng Band | 10% | 9.4 | 0.0 | **9.4** | 0.940 | Thích ứng cửa sổ 20 lượt + `subskillElo`, hiển thị Band sạch (`0` nhãn nội bộ), Known-Word Meter `< 30ms` ở `N4`, 4 Cổng Band `6.5 → 8.0` gắn giai đoạn `G-A → G-D`. |
| **R8** | Thưởng & tiến bộ thực chất | 5% | 9.0 | **−0.5** (`[NẶNG-02]`) | **8.5** | 0.425 | Kiến trúc Mastery XP & Bùa học tập rất tốt, nhưng `R3/N3/N4/S2` ghi trước `db.kv` làm trừ đúp `2×` trần `400 XP/ngày` và mất cộng `profile.xp` khi sát trần. |
| **R9** | Vòng lặp hằng ngày (`Hôm nay v2`) | 10% | 9.0 | 0.0 | **9.0** | 0.900 | `Hôm nay v2` 1 Hero CTA + Gói bận 10′ + Ngã ba làm sâu + Câu đố ngày + Ngày nghỉ kế hoạch mượt mà; bị ảnh hưởng gián tiếp khi nhiệm vụ rơi vào `N2` do `N2` chưa ghi `db.attempts`. |
| **R10** | Nhất quán, bảo mật & tin cậy | 5% | 9.2 | **−0.5** (`[NẶNG-01]`) | **8.7** | 0.435 | PWA Offline, BYOD `.lexpack`, Cloudflare Vault (`/vault/*` Range 206 + chặn đầu độc SW `302`), `890` unit + `111` E2E xanh 100%; trừ `-0.5` do `N2` hiện `+30 XP Mastery` nhưng không lưu `AttemptRecord` và `profile.xp`. |
| **TỔNG** | **Điểm tổng có trọng số** | **100%** | — | **2 lỗi `NẶNG`** | — | **`9.23 / 10`** | Điểm thấp nhất: `R8 = 8.5` (`>= 8.5`) · Chênh lệch mù: `Δ = +5.37` (`>= +3.0`) |

### Phán Quyết Cuối Cùng Tại Cổng `G7` (Vòng R2 · Lane A)

- **Chênh lệch chấm mù (`Δ >= +3.0`):** **ĐẠT** (`+5.37`, `20/20` route vượt ngưỡng).
- **Điểm tổng có trọng số (`>= 9.0/10`) & Sàn tiêu chí (`>= 8.5`):** **ĐẠT** (`9.23 / 10`, thấp nhất `R8 = 8.5`).
- **Số lỗi:** **`0 CHẶN` · `2 NẶNG` · `5 NHẸ`** (ngưỡng Cổng `G7` yêu cầu cứng: `0 CHẶN` và `0 NẶNG`).
- **PHÁN QUYẾT CỔNG `G7`:** **`KHÔNG ĐẠT`** — Sản phẩm đã hoàn thiện rất cao ở cả 18 chế độ, hiệu năng, thẩm mỹ Soft 3D Pastel, PWA Offline và hạ tầng Cloudflare Private Vault; chỉ cần vá gọn **2 lỗi `NẶNG` đồng bộ sổ XP/Attempt (`[NẶNG-01]` ở `N2OverviewForge.tsx` và `[NẶNG-02]` ở `R3/N3/N4/S2` + fallback `W1`)** cùng các chỉnh sửa nhỏ `[NHẸ-01..03]` là đủ điều kiện đóng trọn vẹn Cổng cuối `G7`.
