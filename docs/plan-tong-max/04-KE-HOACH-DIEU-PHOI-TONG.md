# 04 · KẾ HOẠCH ĐIỀU PHỐI TỔNG (`/dieu-phoi` — Chặng 0 → Chặng 7)

> Thiết kế theo đúng luật `/dieu-phoi` và luật phân vai model cứng của Bang:
> - **Nhạc trưởng & Kiểm cổng / Thiết kế `.md`:** `Gemini 4 Carbon (High)` (`gemini-4-carbon-high`) + `Gemini 4 Hydrogen (XHigh / High)` (`gemini-4-hydrogen-xhigh` / `gemini-4-hydrogen-high`) + cầu nối `claude -p` (`Opus`) riêng cho tầng `.md` khi có quota.
> - **Thực thi code & Fixer (`r-*`):** Chạy 100% trong Antigravity bằng **`Gemini 4 Neon` ở `medium` hoặc `high`** (`gemini-4-neon-medium` / `gemini-4-neon-high` — **cấm `xhigh`** tránh suy diễn thừa, **cấm `low`** cho code nhiều file).
> - **Tác vụ cơ học / quét kiểm số liệu / chạy script nhẹ:** `gemini-3.8-flash-medium` / `low`.
> - **Giới hạn phần cứng 16 GB RAM & 36,4 GB trống trên `D:`:** Tối đa **2 làn nặng (Vite/Playwright) + 1 làn nhẹ (Python data/asset script)** chạy song song; **không bao giờ để 2 worker đang chạy chạm chung 1 file**.

---

## 1. Bảng Cấp Phát Cổng Mạng (Port Isolation) & Worktree Cố Định

Mọi worker trên `swarm` dùng `workspace: "inherit"` và làm việc đúng trong đường dẫn worktree tuyệt đối + port riêng dưới đây:

| Làn (Lane) | Thư mục làm việc tuyệt đối | Vite Dev Port | Vite Preview Port | Dùng cho các task |
|---|---|---:|---:|---|
| **Lane PB** | `D:\English-wt\PB` | `5264` | `4264` | `r-0a-fix-pb`, `rv-0a-pb-1`, `rv-0a-pb-2` |
| **Lane M5-Audio** | `D:\English-wt\M5-audio` | *(Không mở server)* | *(Không mở server)* | `r-0c-audio-m5` *(tách khỏi Vault để commit audio M5 sạch về nhánh M5)* |
| **Lane A (Code 1)** | `D:\English-wt\L1` | `5410` | `4410` | `r-0b-merge-m5`, `r-3a-core-srs-storage`, `r-4a-vocab`, `r-4c-listen`, `r-4e-n3-n4`, `r-5a-s2-n5`, `r-6a-x1`, `r-7a-fx-assets` |
| **Lane B (Code 2)** | `D:\English-wt\L2` | `5420` | `4420` | `r-3b-core-grading-band`, `r-4b-read-r3`, `r-4d-write-n1-n2`, `r-5b-s1-stories`, `r-6b-today-byod`, `r-7b-cloudflare-qa` |
| **Lane V (Vault/Asset)** | `D:\English-vault` & `D:\English-assets` | *(Không mở server)* | *(Không mở server)* | `r-1a-vault-pull`, `r-1b-asset-hunt`, `r-2a-lex-para`, `r-2b-lr-data`, `r-2c-ws-audio-shard` | <!-- peer-R1 -->

---

## 2. Cây Luồng Điều Phối Toàn Cục (3 Mốc Sản Phẩm · 8 Chặng `0 → 7`)

```text
Nhạc trưởng: gemini-4-carbon-high – thiết kế .md, giữ cổng G0..G7, gộp nhánh, quản lý registry trung tâm

═══ MỐC I: ĐÓNG SẠCH NỢ CŨ & DỰNG KHO DỮ LIỆU + TÀI NGUYÊN MỨC MAX (Chặng 0 → 2) ═══

Chặng 0: Đóng Đợt PB, Cổng G4 cũ & Cứu trọn 2 nhánh M5 Speaking về master
  r-0a-fix-pb        Sửa 2 lỗi CHẶN + 1 NẶNG + 4 NHẸ ở D:\English-wt\PB          → gemini-4-neon-high
  r-0c-audio-m5      [Song song nhẹ] Render 841 file audio Speaking ở WT M5-audio → gemini-4-neon-medium
  rv-0a-pb-1 & 2     2 Reviewer chấm mù độc lập hậu kiểm PB (Carbon + Hydrogen)    → carbon-high + hydrogen-high
  r-0b-merge-m5      Gộp PB vào master → rebase & hợp nhất speech + s1 từ nhánh M5 → gemini-4-neon-high
  rv-G0              Kiểm Cổng G0 (tsc, vitest, validate:data:release=0, size-budget, INP≤200) → gemini-4-hydrogen-high

Chặng 1: Khởi tạo D:\English-vault, Tải Tự Động Toàn Bộ Kho Mở & Săn Asset Khu Chờ
  r-1a-vault-pull    Dựng D:\English-vault + .venv + tải toàn bộ repo/corpus mở     → gemini-4-neon-medium
  r-1b-asset-hunt    [Song song] Săn & chuẩn hóa Asset/SFX/Foley vào English-assets→ gemini-4-neon-medium
  rv-G1              Kiểm Cổng G1 (cầu chì đĩa >= 8GB, đủ nguồn, soundboard sống)  → gemini-3.8-flash-medium

Chặng 2: Tinh chế Dữ liệu 4 Kỹ năng Mức Max & Xuất Shards v2
  r-2a-lex-para      Xây Lexicon >=15k từ (ECDICT+WordAtlas+Hefengxian+Kaikki) + 2k Paraphrase → gemini-4-neon-high
  r-2b-lr-data       Parser Cambridge BYOD + lọc mù Reading P3 + Giải thích 4 phần + Cú pháp  → gemini-4-neon-high
  r-2c-ws-audio      Kho đề W1/W2/N2/N3 + 60 neo điểm IELTS + Speaking 460 câu/15 khung Stories → gemini-4-neon-high
  rv-G2              Kiểm Cổng G2 (validate_vault_release.py + kiểm mẫu ngẫu nhiên 50 item)   → gemini-4-hydrogen-high

═══ MỐC II: LÕI V3 THẾ HỆ MỚI & ĐỦ 18 CHẾ ĐỘ 4 KỸ NĂNG (Chặng 3 → 5) ═══

Chặng 3: Nâng cấp Lõi FSRS-6, Chấm w-2.0/s-2.0 2 Giai đoạn & Sharded Storage
  [Nhạc trưởng khóa trước 18 GameId + registry.ts + profileRepo/attemptRepo/sessionLevel + hợp đồng Dexie v3]
  r-3a-core-srs      Queue R-giảm dần, Day-0 Mute, MinorTypo, Dexie v3/Backup v3, Shards + Python FSRS opt → gemini-4-neon-high
  r-3b-core-grade    Gói chấm w-2.0 / s-2.0, 40+ mã lỗi Boss, Mastery XP/Badges/Streak, Band, surfaceLint TS  → gemini-4-neon-high
  rv-G3              Kiểm Cổng G3 (100% unit test core, MAE tập neo IELTS <= 0.45, load idx < 30ms)   → gemini-4-hydrogen-high <!-- peer-R1 -->

Chặng 4: Nâng cấp 9 Game hiện có + Xây mới R3, N1, N2, N3, N4 + Lớp "Ngược" & Safe Redo
  Đợt 4.1 (Song song Lane A + Lane B):
    r-4a-vocab       Nâng cấp V1 (4 bậc, ngã ba, Mute), V2 (Precision Duel, Register), V3 (Ao cặp, Câu đố) + Thu hoạch → gemini-4-neon-high
    r-4b-read-r3     Nâng cấp R1, R2 + Xây mới R3 Gap Filler + Lớp Ngược-R + PostMortem + SafeRedo + Giấy đọc 4 chế độ  → gemini-4-neon-high
  Đợt 4.2 (Song song Lane A + Lane B):
    r-4c-listen      Nâng cấp L1 (dự đoán paraphrase, bẫy mới), L2 (Shadow/Chép, snap, độ đều) + Ngược-L + warmAudio    → gemini-4-neon-high
    r-4d-write-boss  Nâng cấp W1 (Mở khóa 2 giai đoạn Draft 2, PlanGate), W2 (5 sprint mới) + Xây mới N1 Boss & N2      → gemini-4-neon-high
  Đợt 4.3 (Lane A):
    r-4e-n3-n4       Xây mới N3 Xưởng Tái Tạo (2 đường) & N4 Vườn Input (Trôi/Đào, gặp lần 2 thành thẻ)                  → gemini-4-neon-medium
  rv-G4M             Kiểm Cổng G4-M (14 mode chạy E2E xanh, INP <= 200ms, 0 tràn ngang mobile)                           → gemini-4-hydrogen-high

Chặng 5: Cụm Speaking Zero-AI Hoàn Chỉnh (S2, S1 v2, N5 Prosody Lab, 15 Master Stories)
  r-5a-s2-n5         Xây mới S2 3-Second Rule (3 vòng) & N5 Prosody Lab (4 đường âm cuối/nhại sóng âm 2 lớp)            → gemini-4-neon-high
  r-5b-s1-stories    Nâng cấp S1 (Cổng 30s tự chép, Xuất .m4a 2 chạm iOS, Take 2 HUD, Ngược-S, 15 Master Stories)        → gemini-4-neon-high
  rv-G5              Kiểm Cổng G5 (E2E Speaking giả lập mic, kiểm user-gesture Share, 0 rò AudioContext)                → gemini-4-carbon-high

═══ MỐC III: PHÒNG THI X1, ĐƯỜNG RAY HÔM NAY V2, ASSET 4 MỨC & PRIVATE CLOUDFLARE (Chặng 6 → 7) ═══

Chặng 6: Phòng Thi Máy X1, Trang Hôm Nay v2 (Trọng tâm → Cộng thêm) & Nhập Kho Đề Cá Nhân
  r-6a-x1            Xây mới X1 Exam Room chuẩn máy thi IDP/BC (Tier 0, khóa Ctrl+F, tính Band Gate, Mổ đề bắt buộc)    → gemini-4-neon-high
  r-6b-today-byod    Hôm nay v2 (1 CTA Chuyến hôm nay, Gói 10', Mastery XP, Streak êm), Thống kê & Trình nhập .lexpack  → gemini-4-neon-high
  rv-G6              Kiểm Cổng G6 (Full luồng thi thử -> Band Gate -> sinh nhiệm vụ tuần mới + nhập gói BYOD)            → gemini-4-hydrogen-high

Chặng 7: Tích hợp Asset qua Cổng Veto 4 Mức Hiệu Năng, Chấm Mù Toàn Sản Phẩm & Cấu hình Private Cloudflare
  r-7a-fx-assets     Nâng cấp src/design/fx/fxTier.ts (Tier 0..3), 4 Giấy đọc tokens.css, gắn asset đạt Veto → gemini-4-neon-high
  r-7b-cf-polish     vite.config.ts (base '/', 18 lazy chunks, .m4a), proxy R2 /vault/*, verify:all, rà tiếng Việt → gemini-4-neon-medium
  rv-G7-A & B        2 Reviewer chấm mù độc lập toàn bộ 18 mode & 8 trạng thái (Carbon + Hydrogen)                       → carbon-high + hydrogen-xhigh <!-- peer-R1 -->

Song song tối đa: 2 làn nặng + 1 làn nhẹ | Token ước lượng: Nhiều (được kiểm soát chặt nhờ Gói Ngữ Cảnh & Neon cho code)
```

---

## 3. Đặc Tả Chi Tiết & Ranh Giới File Tuyệt Đối Từng Chặng (0 Đụng Độ)

### Chặng 0 — Đóng Nợ Plan Cũ (`PB` + `G4`) & Hợp Nhất Nhánh `M5` Speaking
1. **`r-0a-fix-pb`** (Worktree `D:\English-wt\PB`, port `5264/4264`, model `gemini-4-neon-high`):
   - **File được phép sửa:** `src/games/v1-daily-run/V1DailyRun.tsx`, `src/app/ErrorBoundary.tsx`, `vite.config.ts`, `index.html`, `src/app/routes.tsx` (chỉ thêm idle preload cho `SettingsScreen`/`CreditsScreen`), `src/features/portfolio/PortfolioScreen.tsx`, `src/features/onboarding/OnboardingScreen.tsx`, `src/games/w2-writing-sprints/W2WritingSprints.tsx`, `e2e/perf.spec.ts`.
   - **Việc chính xác phải làm (từ `REVIEW-PB-B.md`):**
     1. **[CHẶN 1]** Tại `V1DailyRun.tsx`: áp dụng **Luật Khung Hình Đầu `< 16 ms`** — Dexie vốn đã debounce 1,5s ở `line 523`, nguyên nhân thật của `INP = 648–680 ms` là gọi đồng bộ `submitNodeAnswer` + `setRunState(next)` (dựng `V1FeedbackSection`) và `playSfx('tap')` (`line 1094`) ngay tick click/keydown đầu; hãy giữ `selectedChoiceIdx` cục bộ để vẽ phản hồi tức thì `< 16 ms` ở Frame 1, đẩy `submitNodeAnswer`, `setRunState(next)`, `playSfx` và hiệu ứng sang `requestAnimationFrame` → `setTimeout(..., 0)` sau paint; sửa ngưỡng mặc định trong `e2e/perf.spec.ts:148` từ `600` về đúng **`200` ms** và xác nhận `PERF_STRICT=1 npx playwright test e2e/perf.spec.ts` đạt `INP ≤ 200 ms` ổn định 3 lần liên tiếp!
     2. **[CHẶN 2]** Tại `ErrorBoundary.tsx:60-70`: thêm `max-w-full overflow-x-auto break-all whitespace-pre-wrap` để URL lỗi dài có `scrollWidth <= 390` trên mobile `390×844`.
     3. **[NẶNG]** Tại `vite.config.ts`: thêm `server.watch.ignored: ['**/out/**', '**/test-results/**', '**/dist-e2e/**']` và xóa mục `favicon.ico` bị khai báo trùng trong `includeAssets`; sửa `index.html:6` `apple-touch-icon` đúng chuẩn (180 px hoặc gắn icon tương thích); preload nhẹ chunk `SettingsScreen` & `CreditsScreen` trong `requestIdleCallback` để không chụp dính `<Skeleton />`.
     4. **[NHẸ]** Bỏ `truncate` cắt mất chữ `"Chưa có bài chấm"` ở `src/features/portfolio/PortfolioScreen.tsx:632`; Việt hóa chữ `"Placement"` ở `src/features/onboarding/OnboardingScreen.tsx:882` thành `"Làm bài định vị từ vựng (3 phút)"`; kiểm `data-mascot-ok` đúng luật `J10` ở `V1DailyRun.tsx:1161` và thêm `examMode` cho `<Mascot>` ở `W2WritingSprints.tsx:1341`.
2. **`r-0c-audio-m5`** (Worktree `D:\English-wt\M5-audio` tách từ nhánh `swarm-r-audio-speaking-4accd102`, chạy nền song song nhẹ, model `gemini-4-neon-medium`):
   - Sao chép sạch script `scripts/audio/render_speaking.py` và dữ liệu Speaking từ `swarm-r-game-s1-816489fc`; chạy render đủ 841 file audio câu hỏi giám khảo & cụm mẫu để xóa sạch cảnh báo `INV-S4` trước khi `r-0b-merge-m5` hợp nhất vào `master`. <!-- peer-R1 -->
3. **`rv-0a-pb-1` (`carbon-high`) & `rv-0a-pb-2` (`hydrogen-high`):** Hậu kiểm mù độc lập trên `D:\English-wt\PB` (tuân thủ luật bảo mật `swarm`: chỉ ghi vào `REVIEW-PB-R2-A.md` & `REVIEW-PB-R2-B.md`, không đăng điểm lên board).
4. **`r-0b-merge-m5`** (`gemini-4-neon-high`): Sau khi `PB` qua cổng, Nhạc trưởng gộp `audit-max/PB` vào `master`; tạo worktree `D:\English-wt\L1` từ `master` mới, cherry-pick / hợp nhất sạch `src/core/speech/**`, `public/data/speaking*.json`, audio vừa render và `src/games/s1-mock-examiner/**`, nâng cấp cho tương thích TypeScript strict (`noUnusedLocals/Parameters`) của `PB`, rồi khóa **Cổng `G0`**.

---

### Chặng 1 & Chặng 2 — Dựng `D:\English-vault\`, Tải Tự Động Toàn Bộ Kho Mở & Săn Asset
- **`r-1a-vault-pull` (`gemini-4-neon-medium`):** Tạo cây thư mục `D:\English-vault\`, cài `.venv` nhẹ, viết `check_disk_guard.py` (`free >= 8.0 GB`) và chạy `pull_open_goldmines.py` tải tự động toàn bộ các kho mở đã xác thực (`ECDICT`, `designfuchen/word-atlas`, `hefengxian/my-ielts`, `sallowayma-git/IELTS-practice`, `Qwerty-Learner` dicts, `NGSL/NAWL/CEFR-J/Octanove/OEWN`, `kaikki` EN+VI stream-filtered, `LuchoBazz`, `irfanhossainsust`, `chillies/IELTS-writing-task-2-evaluation`, `chillies/IELTS_essay_human_feedback`, Kaggle *IELTS Writing Scored Essays*, `ELLIPSE` cho kiểm mật độ lỗi, `Boringcodebase`, `OWID`, `CMUdict/ipa-dict`, `VOA/eLife/PLOS/The Conversation` mẫu mở) + nối đường dẫn đọc tự động thư mục `D:\DownLoad\road to IELTS reading - academic` sẵn có trên máy Bang.
- **`r-1b-asset-hunt` (`gemini-4-neon-medium`, chạy song song):** Dựng `D:\English-assets\` (Nhóm A–L), kéo bộ minh họa CC BY 4.0 từ `word-atlas`, bộ icon 3D mềm / đất sét / thẻ bài / huy hiệu (Kenney, Fluent 3D MIT, Quaternius, SVG tùy biến sạch), tổng hợp & chuẩn hóa `-20 LUFS` bộ âm thanh Foley giấy/bút/phím tactile/ngọc, sinh `soundboard.html` + `preview-cards.html`.
- **`r-2a-lex-para`, `r-2b-lr-data`, `r-2c-ws-audio` (`gemini-4-neon-high`):** Thực thi trọn bộ pipeline chuẩn hóa Schema v2 ở `01-KIEN-TRUC-VAULT-DATA-MAX.md`, chạy kiểm tra giải mù loại bỏ câu nhiễu vào `99_quarantine/`, render audio đa giọng nén `48 kbps M4A AAC-LC` (tương thích phần cứng iOS Safari) + `wordTimings` và xuất các gói shard + chỉ mục cột `lex-idx.json.gz`. Khóa **Cổng `G2`**. <!-- peer-R1 -->

---

### Chặng 3 — Nâng Cấp Lõi V3 (`src/core/**`)
> **Bước khóa trước của Nhạc trưởng (tránh 100% xung đột type & merge ở Chặng 3–6):** Trước khi mở `r-3a` và `r-3b`, Nhạc trưởng cập nhật một lần duy nhất danh sách đủ **18 mã `GameId`** và khung giữ chỗ đồng bộ tại: `src/core/planner/today.ts`, `src/games/registry.ts` (placeholder an toàn cho `r3, s1, s2, x1, n1..n5`), `src/core/storage/repos/profileRepo.ts` (`createDefaultProfile` đủ 18 key `skillLevels`), `src/core/storage/repos/attemptRepo.ts` (`inferTurnKind` đủ 18 key), và `src/core/adaptive/sessionLevel.ts` (`GAME_BAND_SKILL` đủ 18 key), đồng thời chốt hợp đồng bảng Dexie `version(3)` (chứa sẵn schema cho `errorBosses`, `bandGates`, `n3Queue`, `n4Encounters` để Chặng 4–6 không ai sửa lại `db.ts`).

- **`r-3a-core-srs` (Lane A `D:\English-wt\L1`, `gemini-4-neon-high`):**
  - **Chỉ chạm:** `src/core/srs/**`, `src/core/text/answerMatch.ts`, `src/core/scoring/{readingAnswer,listeningAnswer}.ts`, `src/core/storage/**` (gồm `db.ts` **Dexie `version(3)`** + `backup.ts` **Zod v3** + `userItemRepo.ts` hỗ trợ `kind: 'paraphrase' | 'boss'`), `src/workers/fsrsOptimizer.worker.ts`.
  - Thực hiện: Sửa `queue.ts` xếp `retrievability` giảm dần khi phục hồi + ép `newCardsAllowance = 0` trong Recovery Mode + ngắt thẻ mới khi `dueTotal > 150`; thêm cờ `muted` (Ngày 0 *"Đã thuộc · Bỏ qua"*); hàm tính 5 cấp Sổ tay Độ bền; nối `detectEndingError` (`align.ts`) vào `answerMatch.ts` để `isMinorTypo` tha lỗi `d=1` nhưng loại trừ `-s/-es/-ed/-ing`; bộ đọc chỉ mục cột `lex-idx.json.gz` + nạp lười shard 250 mục vào IndexedDB; nâng cấp `db.ts` lên `version(3)` (giữ snapshot pre-upgrade `LUAT P8`) + cập nhật `backup.ts` v3; Worker tối ưu FSRS dùng **`fsrs-browser`** (hoặc fallback offline script — không dùng `@open-spaced-repetition/binding` trong trình duyệt); bộ chấm `readingAnswer/listeningAnswer` đạt chuẩn `INV-DATA-01`.
- **`r-3b-core-grade` (Lane B `D:\English-wt\L2`, `gemini-4-neon-high`):**
  - **Chỉ chạm:** `src/core/grading/**`, `docs/grading/{WRITING,SPEAKING}.md`, `src/core/band/**`, `src/core/adaptive/**`, `src/core/boss/**`, `src/core/gamification/**` (`xp.ts`, `badges.ts`, `streak.ts`), `src/workers/harper.worker.ts`.
  - Thực hiện: Gói chấm `docs/grading/{WRITING,SPEAKING}.md` + `GRADING_SCHEMA_REGISTRY` v2 (`w-2.0` / `s-2.0`, giữ nguyên v1 cho bài cũ): bơm `groundTruthTable`, Top 3 Boss, tách `grammar_error` vs `awkward_phrasing`, bài mẫu giữ nguyên ý + trạng thái khóa Giai đoạn 1/2, nới `pronunciationConfidence` sang `low | medium | high` ở `s-2.0`; hệ 40+ mã lỗi & máy trạng thái sinh/choáng/hạ Boss `N1` qua `bossRepo`; chuyển `xp.ts` sang **Kinh tế Mastery XP** (`D-MAX-06`, trần 400/ngày, combo không nhân XP), cập nhật `badges.ts` theo sự kiện mastery & `streak.ts` cho 2 ngày nghỉ có kế hoạch/tuần; quy đổi khoảng Band hiệu chỉnh & `BandGate`; đánh giá `harper.js` `WorkerLinter` (chỉ giữ nếu chunk lazy ≤ 3 MB gz, RAM Worker < 80 MB và thêm `'wasm-unsafe-eval'` CSP). <!-- peer-R1 -->

---

### Chặng 4, 5, 6, 7 — Thực Thi 18 Chế Độ, Đường Ray Hôm Nay v2 & Đóng Sản Phẩm

| Mã Task | Làn | Thư mục / File độc quyền được chạm | Nội dung bàn giao cốt lõi |
|---|---|---|---|
| **`r-4a-vocab`** | Lane A | `src/games/v1-daily-run/**`, `src/games/v2-collocation-forge/**`, `src/games/v3-paraphrase-radar/**`, `src/games/_shared/HarvestSheet.tsx` | V1 4 bậc + đường nhánh + nút Bỏ qua Ngày 0 + tha lỗi trượt phím + Sổ tay 5 cấp + nối `bossRepo` cho pha Boss; V2 Precision Duel + Register Slider; V3 Câu đố hôm nay chấm cục bộ + Ao cặp (qua `userItemRepo` của `r-3a`); Sheet Thu hoạch ≤ 5 cụm. |
| **`r-4b-read-r3`** | Lane B | `src/games/r1-tfng-judge/**`, `src/games/r2-headline-editor/**`, `src/games/r3-gap-filler/**`, `src/games/_shared/{PassageView,PostMortem,SafeRedo,reverse}/**` | Giải thích 4 phần + Thẻ cú pháp 3 lớp + 4 chế độ Giấy Đọc; xây mới hoàn chỉnh **R3 Gap Filler** (7 dạng điền từ + đoán loại từ + đếm giới hạn từ); công tắc **Đọc ngược** (đẩy cặp paraphrase qua `userItemRepo`, không chạm `HarvestSheet.tsx` của `r-4a`); `Safe Redo` & `PostMortem` dùng chung. |
| **`r-4c-listen`** | Lane A | `src/games/l1-trap-detector/**`, `src/games/l2-dictation-ladder/**`, `src/games/_shared/shadow/**`, `src/core/audio/warmAudio.ts` | L1 dự đoán paraphrase + bẫy đồng thuận 2 người/thời gian + tua đúng câu bẫy + **Nghe ngược** (adapter trong `l1-trap-detector/`, import read-only `PostMortem`/`SafeRedo` của `r-4b`); L2 chữ tự khớp + chọn **Shadowing** thay chép phạt + chỉ số độ đều; `warmAudio` chuẩn `200 OK` cho Safari offline. | <!-- peer-R1 -->
| **`r-4d-write-boss`** | Lane B | `src/games/w1-essay-lab/**`, `src/games/w2-writing-sprints/**`, `src/games/n1-error-boss/**`, `src/games/n2-overview-forge/**`, `src/games/_shared/{PlanGate,ConnectorDiet,ChartRenderer}/**` | W1 Mở khóa phản hồi 2 giai đoạn qua **Cổng Draft 2**; W2 thêm 5 sprint mới (*Nâng câu, Specificity, Nối không từ nối, Giám khảo, Viết trôi*); xây mới **N1 Error Boss** (3 hiệp + Boss mồi 15 câu, dùng `bossRepo` của `r-3b`) và **N2 Overview Forge** (kéo gom nhóm biểu đồ OWID). |
| **`r-4e-n3-n4`** | Lane A | `src/games/n3-back-translation/**`, `src/games/n4-input-garden/**` | Xây mới **N3 Xưởng Tái Tạo** (Đường A tái tạo từ khóa + Đường B dịch ngược hẹn lịch 24–72h) và **N4 Vườn Input** (Trôi/Đào có đo % từ đã biết, gặp lần 2 mới sinh thẻ qua `userItemRepo`/`cardRepo`). |
| **`r-5a-s2-n5`** | Lane A | `src/games/s2-3-second-rule/**`, `src/games/n5-prosody-lab/**` | Xây mới **S2 3-Second Rule** (Liền mạch 30/60/90s, 4/3/2 Replay, Commute rảnh tay) và **N5 Prosody Lab** (4 đường: bắn tỉa âm cuối đa giọng, trọng âm học thuật, nhại theo vạch ngắt cụm sóng âm 2 lớp dùng `_shared/shadow`, kiểm tra phát âm từ lẻ). |
| **`r-5b-s1-stories`** | Lane B | `src/games/s1-mock-examiner/**`, `src/core/speech/**` | Nâng cấp **S1** lên luồng Zero-AI 4 bước: Cổng 30s tự chép đoạn vấp + Xuất `.m4a`/`.webm` đúng MIME + tách 2 nút Copy/Share chuẩn user-gesture sang Gemini/Claude + **Take 2 Cue Card HUD** + lớp **Học từ mẫu (Ngược-S)** + Kho **15 Master Stories** cá nhân hóa có cảnh báo học thuộc ≥ 60% n-gram + đẩy lỗi vào `bossRepo`. | <!-- peer-R1 -->
| **`r-6a-x1`** | Lane A | `src/games/x1-exam-room/**` | Xây mới **X1 Exam Room** chuẩn máy thi IDP/BC: tự ép Tier 0, khóa `Ctrl+F`, lưu đáp án liên tục từng ô, highlight + ghi chú bài đọc, quy đổi khoảng Band từ đề Chuẩn Vàng, xét mở **Band Gate** và bắt buộc qua bước Mổ đề sinh nhiệm vụ tuần. |
| **`r-6b-today-byod`** | Lane B | `src/core/planner/**`, `src/app/App.tsx`, `src/app/routes.tsx`, `src/app/screens/{TodayScreen,HubScreen}.tsx`, `src/features/today/**`, `src/features/stats/StatsScreen.tsx`, `src/features/portfolio/PortfolioScreen.tsx`, `src/features/settings/{SettingsScreen,CreditsScreen}.tsx`, `src/features/byod/**` | Trang **Hôm nay v2** chuẩn 1 CTA chính (*Chuyến hôm nay: Trọng tâm → Cộng thêm + Gói bận 10'*), Sảnh Arcade 6 Khu (đổi nav `"12 Chế độ"` → 4 mục đáy `Hôm nay · Sảnh 6 Khu · Hồ sơ & Boss · Kho & Cài đặt` và giữ route alias cũ), Vòng tròn cân bằng 4 mạch, và **Trình quản lý nhập gói `.lexpack` cá nhân (BYOD + đồng bộ R2 `/vault/*`)**. | <!-- peer-R1 -->
| **`r-7a-fx-assets`** | Lane A | `src/design/fx/**`, `src/design/tokens.css`, `src/design/components/**`, `src/core/audio/sfx*`, `public/assets/**` | Nâng cấp `useFxTier` sẵn có trong `src/design/fx/fxTier.ts` (ánh xạ Tier 0–3 + `reportFrameSample` tự hạ bậc khi tụt frame), bổ sung 4 Giấy đọc vào `tokens.css` (giữ vỏ Dark/Light/Exam), tích hợp chọn lọc tinh hoa từ `D:\English-assets\` đạt chuẩn **Cổng Veto Hiệu Năng**. | <!-- peer-R1 -->
| **`r-7b-cf-polish`** | Lane B | `vite.config.ts`, `package.json`, `functions/vault/[[path]].ts`, `public/_headers`, `wrangler.toml`, `docs/plan-tong-max/HUONG-DAN-CLOUDFLARE-PRIVATE.md` | Cập nhật `vite.config.ts` (`base: '/'`, `LAZY_CHUNK_GLOBS` đủ 18 game, regex audio `\.(mp3|m4a|webm|ogg|opus)$`, bỏ status `0` + `cacheWillUpdate` chống cache 302/HTML), dựng `functions/vault/[[path]].ts` proxy R2 cùng origin, thêm `verify:all` vào `package.json`, rà sạch 100% chữ tiếng Việt, khóa **Cổng cuối `G7`**. | <!-- peer-R1 -->

---

## 4. Quy Trình Gói Ngữ Cảnh Cho Từng Worker (`goi-ngu-canh`)

Để mọi worker `Neon medium/high` làm thẳng một mạch đạt chuẩn cao nhất mà không loãng chú ý:
1. Nhạc trưởng truyền cho mỗi worker đúng **1 Gói Ngữ Cảnh nguyên văn** trích từ:
   - Mục tương ứng của mode/hệ thống trong `00-SPEC-TONG-LEVEL-MAX.md`, `01-KIEN-TRUC-VAULT-DATA-MAX.md`, `02-CO-CHE-HOC-CHAM-UI-ASSET-MAX.md` (kèm chi tiết bảng mode trong `docs/nang-cap-max/20-DANH-MUC-GAME.md` khi làm game ở Chặng 4–6);
   - Các mã bất biến `INV-*` và bẫy `B1..B11` liên quan trực tiếp trong `03-LUAT-BAY-CONG-DO.md`; <!-- peer-R1 -->
   - Lệnh kiểm cổng chính xác và danh sách file được phép chạm / cấm chạm từ Mục 3 ở trên.
2. Mọi trạng thái hoàn thành chặng, commit hash, số đo cổng và việc kế tiếp đều được Nhạc trưởng cập nhật liên tục vào `D:\English\PROGRESS.md` để bất kỳ thời điểm nào đọc vào cũng nắm trọn bức tranh thực thi.
