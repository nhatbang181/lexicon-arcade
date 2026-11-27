# 04 · SỔ TAY TRIỂN KHAI CHI TIẾT ĐỢT 1 — Vocab Studio (`Bước 0 → GV0 → V1 → V5`)

> **Tài liệu điều phối trực tiếp cho Nhạc trưởng (`gemini-4-carbon-high`)** khi triển khai toàn bộ Vocab Studio & Chrome Clipper.
> Mọi mẫu `brief` bên dưới đã tích hợp đủ **đường dẫn worktree tuyệt đối**, **port cô lập**, **ranh giới file 0 chồng chéo**, **danh sách mã luật/bẫy cần chép nguyên văn**, **TDD viết test trước**, và **lệnh cổng đo được**. Luôn gọi `swarm(action="add", ..., workspace="inherit")`!

---

## 0. Bước 0 (Bắt Buộc Trước Khi Tạo Bất Kỳ Worktree Nào)

> **Lý do (`BAN-GIAO-ANTIGRAVITY.md` #1):** `docs/vocab-studio/`, `docs/atmosphere-studio/`, `docs/BAN-GIAO-ANTIGRAVITY.md` và `docs/dieu-phoi-iceelse-v4/` hiện đang **untracked** trên `master`. Git worktree chỉ thấy các file đã commit!

```powershell
# Chạy trên D:\English (master)
git -C D:\English status --short
git -C D:\English add docs/BAN-GIAO-ANTIGRAVITY.md docs/vocab-studio docs/atmosphere-studio docs/dieu-phoi-iceelse-v4
git -C D:\English commit -m "docs(v4): lock peer-R2 specs and unified orchestration suite for Vocab & Atmosphere"
git -C D:\English status --short
```
- **Kiểm quota đầu phiên:** Gọi `swarm(action="models", all=true)` kiểm % quota thật của `gemini-4-carbon-high`, `gemini-4-hydrogen-high/xhigh`, `gemini-4-neon-medium/high`, `gemini-3.8-flash-medium`. Không gọi nhánh peer Claude trước `07:59 sáng 28/11`.

---

## 1. Tiền Bước `GV0` — Khóa Hợp Đồng Trên `master` Sạch (Nhạc Trưởng Tự Làm)

> Thực hiện trực tiếp trên `D:\English` (`master`), commit 1 commit sạch `chore(vocab): lock GV0 contracts, ts-fsrs 6.0.0 and functions vitest`, kiểm qua Cổng `GV0` rồi mới tạo 2 worktree `VS-A` & `VS-B`!

### 1.1 Checklist 10 Hạng Mục Chỉnh Sửa Chính Xác Của `GV0`
1. **`D:\English\package.json`:**
   - Dòng 41: đổi `"ts-fsrs": "^6.0.0"` → **`"ts-fsrs": "6.0.0"`** (`BV-24`, cấm lên FSRS-7!).
   - Thêm scripts:
     - `"qa:vocab-acc": "node scripts/qa/vocab-acc.mjs"`
     - `"build:ext": "npm --prefix extensions/iceelse-clipper run build"`
     - `"test:ext": "npm --prefix extensions/iceelse-clipper test"`
2. **`D:\English\vitest.config.ts` (`BV-26`):**
   - Dòng 26 (dự án `core-node`): đổi `include: ['src/core/**/*.test.ts', 'scripts/validate/**/*.test.{ts,mjs}']` → **`include: ['src/core/**/*.test.ts', 'scripts/validate/**/*.test.{ts,mjs}', 'functions/**/*.test.ts']`**.
3. **`D:\English\tsconfig.json` & `D:\English\tsconfig.functions.json` (`BV-11`, `BV-26`):**
   - `tsconfig.json:20`: đổi `"exclude": ["src/legacy"]` → **`"exclude": ["src/legacy", "extensions"]`** (giữ nguyên `"src/legacy"`!).
   - Tạo mới `D:\English\tsconfig.functions.json`:
     ```json
     {
       "compilerOptions": {
         "target": "ES2022",
         "lib": ["ES2022", "WebWorker"],
         "module": "ESNext",
         "moduleResolution": "bundler",
         "strict": true,
         "noEmit": true,
         "skipLibCheck": true,
         "noUnusedLocals": true,
         "noUnusedParameters": true,
         "types": ["@types/node"]
       },
       "include": ["functions/**/*.ts"]
     }
     ```
4. **`D:\English\src\design\tokens.css` (`BV-11`):**
   - Ngay sau dòng 4 (`@source not "../../scripts";`), thêm `@source not "../../extensions";`.
5. **`D:\English\wrangler.toml`:**
   - Bổ sung block khai báo binding (để `database_id` dạng placeholder rõ hoặc điền ngay nếu Bang đã chạy `wrangler d1 create`):
     ```toml
     [[d1_databases]]
     binding = "VOCAB_DB"
     database_name = "iceelse-vocab-db"
     database_id = "REPLACE_WITH_BANG_D1_ID"
     migrations_dir = "functions/migrations"

     [ai]
     binding = "AI"
     ```
6. **`D:\English\src\core\srs\fsrsAdapter.ts`:**
   - Dòng 88-100 (`CardSource`): thêm `| 'personal_vocab'`.
7. **`D:\English\src\core\vocab\types.ts` *(tạo mới)*:**
   - Ghi đầy đủ toàn bộ interfaces chuẩn từ [`01-SPEC-CHI-TIET-VOCAB-STUDIO.md`](01-SPEC-CHI-TIET-VOCAB-STUDIO.md) §1 (`VocabSenseOption`, `ContextualLookupRequest`, `ContextualLookupResponse`, `PersonalVocabRecord`, `CapturePayload`, `VocabSyncRequest`, `VocabSyncResponse`, `VocabGoldenItem`, `VocabGymModeId`).
8. **`D:\English\src\app\profileSubtabs.ts` *(tạo mới — `BV-18`)*:**
   - Khai báo hằng dùng chung `PROFILE_SUBTABS` gồm 4 mục (`Thống kê /stats`, `Sổ từ /vocab`, `Thư viện /library`, `Hồ sơ Viết /portfolio`) để `V1` thay thế 3 bản lặp ở `PlaceholderScreens.tsx:43`, `StatsScreen.tsx:229`, `PortfolioScreen.tsx:62`.
9. **`D:\English\scripts\qa\internal-jargon.mjs` (`BV-12` — CẨN THẬN KHÔNG CẤM `"offline"`!):**
   - Hỗ trợ tham số `--dir <path>` (mặc định `'src'`).
   - Mở rộng regex `JARGON` thêm: `\bAPI\b|\bD1\b|\bR2\b|\bMCP\b|\bIndexedDB\b|\bOAuth\b|\bLeech\b|\bConcreteness\b|Service Token|Workers AI|Shadow DOM|\bsync\b|\benrich\b|\bquota\b|\bBinaural\b|\bIsochronic\b|\bVFX\b|\bFPS\b|10 phương pháp|Phòng Tập Chuyên Sâu`.
   - **CẤM thêm từ `"offline"`** (gãy `V1DailyRun.tsx:846` & `e2e/offline.spec.ts:159`!).
   - Chạy `npm run qa:jargon` ngay để bảo đảm repo hiện hành = `0` hit (nếu regex mới lỡ bắt nhầm chuỗi nội bộ hoặc chuỗi hợp lệ đã tồn tại trước V4 thì tinh chỉnh boundary regex ngay trong `GV0`).
10. **`D:\English\DECISIONS.md`:** Ghi mục `## F. Quyết định Vocab Studio & Chrome Clipper (D-VS-01..07)` (từ [`00-DOC-TRUOC-VA-BAN-DO-TONG.md`](00-DOC-TRUOC-VA-BAN-DO-TONG.md) §5.1).

### 1.2 Lệnh Kiểm Cổng `GV0` & Tạo 2 Worktree Cô Lập
```powershell
cd D:\English
npx tsc --noEmit -p .
npx tsc --noEmit -p tsconfig.functions.json
npm test -- --run
npm run qa:jargon
```
- **DỪNG BÁO BANG TẠI CỔNG `GV0`!** Đồng thời nhắc Bang thực hiện **Mốc 1 & Mốc 2** trong [`06-CHECKLIST-THAO-TAC-CUA-BANG.md`](06-CHECKLIST-THAO-TAC-CUA-BANG.md) (`wrangler d1 create`, bật binding `AI`, tạo Access Service Token + policy `Service Auth` cho `/api/ext/*`).
- Sau khi Bang xác nhận đi tiếp, tạo 2 worktree sạch từ `master`:
```powershell
git -C D:\English worktree add D:\English-wt\VS-A -b feat/vocab-studio-a
git -C D:\English-wt\VS-B -b feat/vocab-studio-b
```
*(Ghi chú: cùng lúc đó được phép khởi chạy `r-a1-asset-hunt` tại `D:\English-assets\` ngoài Git theo [`05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md`](05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md) §2!)*

---

## 2. Mốc V-I — Lát Dọc Dùng Được Ngay (`V1 ∥ V2` Song Song 0 Trùng File)

### 2.1 Task `r-v1-core-slice` (`Lane VS-A` · `D:\English-wt\VS-A` · `gemini-4-neon-high`)
- **Worktree / Nhánh / Port:** `D:\English-wt\VS-A` · `feat/vocab-studio-a` · Dev `5430` · Preview `4430`
- **File ĐƯỢC PHÉP sửa/tạo:**
  - `src/core/storage/db.ts` (Dexie `version(4)` thêm `personalVocab` + `pre_upgrade_snapshots` v3→v4)
  - `src/core/storage/backup.ts` (`BACKUP_SCHEMA_VERSION = 4`, export/import/verify v1–v4, **`clearAllUserData()` xóa cả `personalVocab`**)
  - `src/core/storage/repos/personalVocabRepo.ts` *(mới)* — `computeSenseHash6` (tái dùng `computeChecksum` FNV-1a tại `backup.ts:213`), `makePersonalVocabId`, `upsertSenses`, `approveInbox`, `snoozeExpiredInbox` (30 ngày → `'snoozed'`), `bumpEncounter`, `archiveItem`, `softDelete`, `listByStatus`, `getByLemma`, `applyRemoteDelta`
  - `src/core/vocab/queuePersonal.ts` *(mới)* — van tự co 8/15 đồng bộ `queue.ts`, Tinkham Guard ≥ 2 ngày, lọc `needsRescue` (`lapses ≥ 3`)
  - `src/core/vocab/syncClient.ts` *(mới)* — delta sync `sinceSeq`, `mergeSrsCard` (không lùi `reps`), tra Vault 16.5k client (`shardLoader`) trước khi gọi `/api/vocab/lookup`
  - `src/core/vocab/imageCompress.ts` *(mới)* — nén ảnh `Blob/File` ở client `<canvas>` (`≤ 640px`, WebP `0.78` `≤ 80 KB`, fallback JPEG)
  - `src/games/v1-daily-run/{content,extras,engine}.ts` & `src/games/v1-daily-run/V1DailyRun.tsx` (đọc `pvocab:*` từ `personalVocab`, ưu tiên `audioUsUrl`, dòng 856 bỏ qua `resolveAssetUrl` cho `/api/*` và `https?://`)
  - `src/games/n4-input-garden/engine.ts` (nhận `personalVocab` map trong `computeKnownWordCoverage`)
  - `src/features/vocab/{VocabStudioScreen.tsx,FlashcardStudyScreen.tsx,index.ts}` *(mới)* — MVP `/vocab` (1 CTA `Ôn ngay · N thẻ`, ô tra nhanh, Hộp chờ hiện dòng van *"Hôm nay nhận thêm N từ nữa"*, hàng `72px`, vạch trái 3px `--color-vocab`, nút `Học` / `Để sau`, hàng `Để sau`) + MVP `/vocab/study` (mặt trước `--font-display` 36px, loa Mỹ, `Xem câu gốc` giữ chỗ `min-height: 72px`, cấm click-to-flip trên vùng chữ, 4 nút `79×56px` *"Chưa nhớ · Hơi khó · Nhớ rồi [đặc] · Dễ ợt"*, chỉ `flip`/`tap`, Rescue cơ bản)
  - `src/app/{App.tsx,routes.tsx}`, `src/app/screens/PlaceholderScreens.tsx`, `src/features/stats/StatsScreen.tsx`, `src/features/portfolio/PortfolioScreen.tsx`, `vite.config.ts` (khai báo chunk Vocab MVP vào `LAZY_CHUNK_GLOBS`, regex `lexicon-chunks:147`, và `runtimeCaching` `lexicon-vocab-media`)
  - Tests: `src/core/vocab/*.test.ts`, `src/core/storage/personalVocab.test.ts`, `src/games/v1-daily-run/srsContent.test.ts`, `src/features/vocab/vocabStudio.test.tsx`
- **File CẤM SỬA:** `functions/**`, `extensions/**`, `data-src/**`, `scripts/**`, `DECISIONS.md`.
- **TDD bắt buộc viết test trước:**
  1. Migrate Dexie `v3 → v4` giữ sạch dữ liệu cũ + ghi `pre_upgrade_snapshots`.
  2. Backup v4 roundtrip + đọc file backup v3 cũ 100% + `clearAllUserData()` xóa rỗng `personalVocab`.
  3. `computeSenseHash6`: tra cùng từ + cùng câu 3 lần ra cùng 1 `id`; 2 nghĩa khác cùng `lemma` tạo 2 `id` riêng không đè nhau.
  4. `snoozeExpiredInbox`: bản ghi `inbox` quá 30 ngày → `'snoozed'`; `bumpEncounter` đẩy lại lên đầu `'inbox'`.
  5. `queuePersonal`: van khởi đầu 8/15, hạ 3 khi `duePersonal > 40 || retention7d < 0.80`, dừng 0 khi `queue.ts` bật Recovery; Tinkham Guard giãn từ mới đồng nghĩa `≥ 2 ngày`.
  6. `mergeSrsCard`: không bao giờ lùi `reps` hoặc `last_review`; xóa mềm `deletedAt` không hồi sinh.
  7. `V1DailyRun`: dựng thẻ `pvocab:*` với `audioUsUrl` (hạ `listen_spell` nếu không có MP3 thật) & không ghép `BASE_URL` cho `/api/vocab/media/*`.
  8. `N4`: `computeKnownWordCoverage` nhận diện `lemma` từ `pvocab:*` qua map `personalVocab`.
  9. UI `FlashcardStudyScreen`: bấm vùng chữ KHÔNG lật thẻ; chỉ nút `Hiện đáp án` / `Space` lật; nút `Nhớ rồi` nền `--color-vocab`.
- **Mẫu `brief` chuẩn gọi `swarm(action="add", name="r-v1", model="gemini-4-neon-high", workspace="inherit")`:**
  > Làm việc DUY NHẤT trong worktree `D:\English-wt\VS-A` (nhánh `feat/vocab-studio-a`, Dev port `5430`, Preview `4430`). Không sửa file trong `D:\English` chính, `functions/**`, `extensions/**`.
  > Mục tiêu: Triển khai trọn gói Task `r-v1-core-slice` theo `D:\English\docs\dieu-phoi-iceelse-v4\01-SPEC-CHI-TIET-VOCAB-STUDIO.md` (§1, §2.1, §2.3, §4.1, §4.3, §6) và `04-PLAYBOOK-TASK-VOCAB-V0-DEN-V5.md` §2.1.
  > Bắt buộc đọc & tuân thủ nguyên văn các mã: `INV-VS-01..06`, `INV-VS-08..10`, `INV-VS-14`, `BV-04`, `BV-05`, `BV-06`, `BV-08`, `BV-10`, `BV-12`, `BV-13`, `BV-15`, `BV-18`, `BV-22` trong `03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md`.
  > Viết unit test TDD trước, chạy xanh cổng `GV1`: `npx tsc --noEmit -p . && npx vitest run src/core/ src/features/vocab/ src/games/v1-daily-run/ src/games/n4-input-garden/ && npm run qa:jargon && npm run qa:colors`. Commit gọn lên `feat/vocab-studio-a`. Báo lại ≤ 10 dòng: commit hash, danh sách file, kết quả lệnh test, chỗ chưa chắc.

---

### 2.2 Task `r-v2-api-ext-mvp` (`Lane VS-B` · `D:\English-wt\VS-B` · `gemini-4-neon-high`)
- **Worktree / Nhánh / Port:** `D:\English-wt\VS-B` · `feat/vocab-studio-b` · Dev `5440` · Preview `4440`
- **File ĐƯỢC PHÉP sửa/tạo:**
  - `functions/migrations/0001_vocab_studio.sql` *(mới — 6 bảng chuẩn SQL từ `01-SPEC` §2.2)*
  - `functions/api/_lib/{auth.ts,dictSources.ts,contextTranslator.ts,imageProviders.ts,syncSeq.ts}` *(mới)*
  - `functions/api/ext/{lookup.ts,capture.ts,recent.ts}` *(mới)*
  - `functions/api/vocab/{lookup.ts,enrich.ts,image.ts,sync.ts,media/[[path]].ts}` *(mới — tái dùng `parseRangeHeader`, `sanitizeVaultKey`, `resolveContentType` từ `functions/vault/[[path]].ts`)*
  - `functions/api/vocab.test.ts` *(mới)*
  - `data-src/vocab-golden.json` *(mới — 60 câu = 30 từ đa nghĩa IELTS × 2 ngữ cảnh khác nhau, chuẩn `VocabGoldenItem`)* + `scripts/qa/vocab-acc.mjs` *(mới — đo `GV-ACC` hỗ trợ `--provider workers_ai|groq|gemini`)*
  - Toàn bộ Chrome Extension MVP trong `extensions/iceelse-clipper/`:
    - `{package.json,tsconfig.json,vite.config.ts,manifest.json}` (Vite multi-entry + `@types/chrome`, KHÔNG WXT, bundle `< 75 KB`)
    - `src/{extractContext.ts,instantTranslate.ts,offlineQueue.ts,background.ts,content.ts,popup.html,popup.ts,popup.css,options.html,options.ts}` + `src/*.test.ts`
- **File CẤM SỬA:** `src/**`, `vite.config.ts`, `package.json` gốc, `DECISIONS.md`.
- **TDD bắt buộc viết test trước:**
  1. `auth.ts`: từ chối sai `X-IceElse-Key` (`401`), kiểm constant-time, verify JWT RS256 qua WebCrypto + cache JWKS (mock keypair).
  2. `dictSources.ts`: `resolveMwSubdir` đúng cả 4 nhánh (`bix`, `gg`, số/`_`, chữ cái đầu); parser `gtx dj=1&sl=en` kiểm `trans !== q`; **không** gọi MyMemory; `dict_cache` không chứa `disambiguation`.
  3. `contextTranslator.ts`: kiểm tra payload gửi Workers AI Qwen3 có `chat_template_kwargs: { enable_thinking: false }` + bare `json_schema`; đọc fallback `reasoning_content` khi `content === null`; LLM chỉ chọn `matchedSenseIndex` hợp lệ; tách `context_cache (lemma, sentence_hash)` (2 câu khác nhau cùng `lemma` không rò cache); xoay vòng `Workers AI → Groq → Gemini → Pha 1`.
  4. `sync.ts`: cấp `server_seq` đơn điệu, tôn trọng `deletedAt`, `mergeSrsCard` không lùi `reps`.
  5. `media/[[path]].ts`: trả `206 Partial Content` với `Range: bytes=0-1023`, chặn `..` path traversal (`400`).
  6. `image.ts`: chặn payload `> 150 KB` (`413`) và chặn file sai magic bytes (`415`).
  7. Extension: `extractContext` skip `input/textarea/[contenteditable]/[type=password]` + blocklist `mail.google.com`/`*.bank*` + cắt câu `≤ 300` ký tự; `instantTranslate` token bucket `≤ 1/300ms` + circuit breaker 10p sau `2×429` + fallback `window.Translator` ở popup/content; `offlineQueue` `redirect: 'manual'` phân biệt `302/401/offline` + tái tạo `chrome.alarms`; popup `iframe` closed Shadow DOM fallback inline sau 150 ms.
- **Mẫu `brief` chuẩn gọi `swarm(action="add", name="r-v2", model="gemini-4-neon-high", workspace="inherit")`:**
  > Làm việc DUY NHẤT trong worktree `D:\English-wt\VS-B` (nhánh `feat/vocab-studio-b`). Cấm sửa `src/**`, `vite.config.ts` gốc, `D:\English` chính.
  > Mục tiêu: Triển khai trọn gói Task `r-v2-api-ext-mvp` theo `D:\English\docs\dieu-phoi-iceelse-v4\01-SPEC-CHI-TIET-VOCAB-STUDIO.md` (§1, §2.2–2.3, §3, §5.1–5.3, §6) và `04-PLAYBOOK-TASK-VOCAB-V0-DEN-V5.md` §2.2.
  > Tuân thủ nguyên văn `INV-VS-03`, `INV-VS-04`, `INV-VS-07`, `INV-VS-10..14`, `BV-01..03`, `BV-05`, `BV-07..09`, `BV-11..16`, `BV-19`, `BV-21`, `BV-23`, `BV-25..27` trong `03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md`. Cấm chép mã từ repo GPL (Yomitan, Read Frog).
  > Viết test TDD trước, chạy xanh toàn bộ lệnh Cổng `GV2`: `npx tsc --noEmit -p tsconfig.functions.json && npx vitest run functions/ && npm --prefix extensions/iceelse-clipper run typecheck && npm --prefix extensions/iceelse-clipper test && npm --prefix extensions/iceelse-clipper run build && node scripts/qa/internal-jargon.mjs --dir extensions/iceelse-clipper/src` (bundle `< 75 KB`). Commit lên `feat/vocab-studio-b`. Báo lại ≤ 10 dòng.

### 2.3 Kiểm Cổng `GV1`, `GV2`, `GV-ACC` & Merge Mốc V-I
- **`rv-GV1` (`gemini-4-hydrogen-high`):** Kiểm diff `VS-A`, chạy lệnh Cổng `GV1`, xác nhận 9 tiêu chí TDD + mở thử `/vocab` & `/vocab/study`.
- **`rv-GV2` (`gemini-4-carbon-high`):** Kiểm diff `VS-B`, chạy lệnh Cổng `GV2`, xác nhận bundle `< 75 KB` & 0 jargon & 0 mã chép GPL.
- **`GV-ACC`:** Nhắc **Bang duyệt đáp án 60 câu** `data-src/vocab-golden.json`, sau đó chạy `npm run qa:vocab-acc` đo độ chính xác thực từng provider (ngưỡng **`≥ 90%`**, ca sai `confidence === 'low' ≥ 50%`).
- Nhạc trưởng merge `feat/vocab-studio-a` và `feat/vocab-studio-b` về `master` (nhanh, 0 xung đột file!), rồi rebase/reset 2 worktree lên `master` mới cho Mốc V-II. **DỪNG BÁO BANG!**

---

## 3. Mốc V-II — Phòng Tập 6 Chế Độ & Extension Đầy Đủ (`V3 ∥ V4` Song Song)

### 3.1 Task `r-v3-gym-eco` (`Lane VS-A` · `D:\English-wt\VS-A` · `gemini-4-neon-high`)
- **File ĐƯỢC PHÉP sửa/tạo:**
  - `src/core/vocab/gymEngines.ts` *(mới)* — 6 engine thuần: `buildAudioWalkPlaylist` (không ghi FSRS), `buildSpeedFluencyPool` (**`stability ≥ 21d`**, tùy chọn gộp `vocab:* ≥ 21d`, không ghi FSRS), `buildCollocationDrill`, `buildContrastiveDuel` (**`stability ≥ 21d`**), `buildWordFamilyDrill`, `evaluateMicroOutput` & `evaluateStoryWeaver` (**`≥ 2` lần nhớ đúng nhận diện/cloze**, tích hợp `surfaceLint.ts` + tạo gói góp ý 0đ) + `pickDailyGymSuggestion()` (dùng TỪ THẬT trong kho theo 4 bậc ưu tiên `01-SPEC` §4.2).
  - `src/core/vocab/bulkCodec.ts` *(mới)* — import/export CSV, Anki TSV, JSON, dán danh sách `≤ 30` từ/lô.
  - `src/features/vocab/{QuickLookupModal,VocabDetailPanel,VocabGymScreen,RescueSheet,BulkImportModal,VocabStatsPanel}.tsx` *(mới)* + cập nhật `VocabStudioScreen.tsx`, `FlashcardStudyScreen.tsx`, `index.ts` (gắn phím tắt toàn cục `Ctrl+K`, Hồ sơ Đa Nghĩa + Word Network SVG/list nhẹ, dán ảnh `Ctrl+V` 16:10, 1 gợi ý + 6 hàng Phòng tập 3 nhóm không ổ khóa).
  - `src/app/routes.tsx` (thêm `/vocab/gym/:mode`), `src/app/screens/HubScreen.tsx`, `src/features/today/TodayDashboard.tsx`, `src/games/w1-essay-lab/W1EssayLab.tsx` (chip gợi ý từ mới + thưởng XP **chỉ đi qua `attempt.xp` → `claimDailyMasteryXpInDb`**), `vite.config.ts` (đăng ký toàn bộ chunk mới vào `LAZY_CHUNK_GLOBS` & inline regex `lexicon-chunks:147`).
  - Tests: `src/core/vocab/{gymEngines,bulkCodec}.test.ts`, mở rộng `src/features/vocab/vocabStudio.test.tsx`.
- **File CẤM SỬA:** `extensions/**`, `functions/**`, `src/core/storage/db.ts`.
- **TDD bắt buộc:** Cổng độ chín (`stability = 20.9d` bị loại khỏi Contrastive/Speed, `21.0d` đạt; `reps < 2` bị loại khỏi Story Weaver); Audio Walk & Speed chỉ tăng `exposures`, `db.cards` & `db.reviews` KHÔNG đổi; bulk CSV/Anki TSV roundtrip (gồm dấu phẩy, ngoặc kép, tiếng Việt có dấu); `W1` không trừ đúp trần `400 XP/ngày`.
- **Mẫu `brief` chuẩn (`r-v3`, `gemini-4-neon-high`, `workspace="inherit"`):** Trỏ `D:\English-wt\VS-A`, trích nguyên văn `INV-VS-01`, `INV-VS-04..06`, `INV-VS-09`, `INV-VS-14`, `BV-04`, `BV-06`, `BV-12`, `BV-22` + `01-SPEC` §4.2, §4.3, §6. Yêu cầu qua sạch Cổng `GV3` (`tsc`, `vitest`, `build`, `size-budget --strict-leaks` `Precache ≤ 1500 KiB`, `qa:colors`, `qa:jargon`, `qa:contrast`).

### 3.2 Task `r-v4-ext-full` (`Lane VS-B` · `D:\English-wt\VS-B` · `gemini-4-neon-high`)
- **File ĐƯỢC PHÉP sửa/tạo:**
  - `functions/api/ext/lemmas.ts` *(mới)* — trả JSON `< 50 KB` các từ `status === 'active'` & `stability < 21d`.
  - `extensions/iceelse-clipper/src/sidepanel.{html,ts,css}` *(mới)* — Side Panel 360px dùng chung CSS popup, xem 15 từ gần nhất, sửa nghĩa 1 chạm, hỗ trợ `window.Translator` khi offline.
  - `extensions/iceelse-clipper/src/{extractContext.ts,background.ts,content.ts,highlighter.ts,lemmaNormalizer.ts}`, `manifest.json`, và `src/*.test.ts`:
    - `chrome.sidePanel.open({ tabId })` gọi đồng bộ **ngay dòng đầu listener** (`BV-17`).
    - YouTube `.ytp-caption-segment` + `Math.floor(video.currentTime)` → `https://youtu.be/<id>?t=<sec>`.
    - Highlighter mặc định TẮT; `CSS.highlights` gạch chân chấm `1px opacity 0.5`; `TreeWalker < 8ms`; lemma hóa `-s/-es/-ed/-ing` + bảng bất quy tắc; debounce `MutationObserver` `250ms` + lọc `!isConnected`; hover/click dùng `document.caretPositionFromPoint` (fallback `caretRangeFromPoint`); nút tắt theo trang 1 chạm.
- **File CẤM SỬA:** `src/**`, `vite.config.ts`.
- **Mẫu `brief` chuẩn (`r-v4`, `gemini-4-neon-high`, `workspace="inherit"`):** Trỏ `D:\English-wt\VS-B`, trích nguyên văn `INV-VS-12..14`, `BV-01..03`, `BV-17`, `BV-20`, `BV-23` + `01-SPEC` §5.3, §6. Qua sạch Cổng `GV4` (`typecheck`, `test`, `build < 75 KB`, `qa:jargon --dir extensions/iceelse-clipper/src`).

### 3.3 Kiểm Cổng `GV3`, `GV4` & Merge Mốc V-II
- `rv-GV3` (`gemini-4-hydrogen-high`) kiểm `VS-A` + `size-budget.mjs --strict-leaks` (`Precache ≤ 1500 KiB`!).
- `rv-GV4` (`gemini-3.8-flash-medium`) kiểm `VS-B` (bundle `< 75 KB`, MV3, 0 jargon).
- Merge cả `V3` & `V4` về `master` → **DỪNG BÁO BANG!**

---

## 4. Mốc V-III — Ảnh Tùy Chọn, E2E Playwright & Chấm Mù Đóng Vocab (`V5`)

### 4.1 Task `r-v5-e2e-polish` (`Lane VS-A` · `D:\English-wt\VS-A` · `gemini-4-neon-medium`)
- **File ĐƯỢC PHÉP sửa/tạo:**
  - `functions/api/_lib/imageProviders.ts` (thêm action `'search'` Pexels/Wikimedia, `'select'` lưu thẳng cỡ nhỏ `≤ 150 KB` không `<canvas>`, `'generate'` `@cf/black-forest-labs/flux-1-schnell` trần cứng `15/ngày` trong `daily_quotas`) + mở rộng `functions/api/vocab.test.ts`
  - `src/features/vocab/ImagePickerSheet.tsx` *(mới — lazy-load, đăng ký `vite.config.ts`)* + nối vào `VocabDetailPanel.tsx` & `RescueSheet.tsx`
  - `e2e/vocab-studio.spec.ts` *(mới)* — kiểm đủ **8 trạng thái UI**, `Ctrl+K` đa nghĩa + `CLS = 0` khung 284px, US IPA, Flashcard `Space/1-4`, **bôi đen copy KHÔNG lật thẻ**, Rescue Sheet, Audio Walk, Story Weaver, Speed 60s, Offline, `INP ≤ 200ms` (`CPU ×4`), `CLS ≤ 0.02`, `axe-core` = 0, `0 px` tràn ngang tại `360×800`, `375×667`, `390×844`, `1280×800` × light/dark, xuất ảnh vào `test-results/vocab-studio/`
  - `docs/vocab-studio/HUONG-DAN-CAI-DAT-D1-VA-EXTENSION.md` *(mới)* + cập nhật `docs/plan-tong-max/HUONG-DAN-CLOUDFLARE-PRIVATE.md` §4 (`Service Auth` `/api/ext/*`)
  - Vá mọi lỗi từ `rv-GV5-A & B`
- **File CẤM SỬA:** `src/core/storage/db.ts`, `extensions/**` (trừ vá lỗi thực tế phát sinh ở GV5).

### 4.2 Chấm Mù 2 Reviewer Độc Lập (`rv-GV5-A` ∥ `rv-GV5-B`) & Đóng Đợt 1
- `rv-GV5-A` (`gemini-4-carbon-high`, PW port `4470`) → ghi `D:\English\docs\dieu-phoi-iceelse-v4\REVIEW-GV5-A.md`
- `rv-GV5-B` (`gemini-4-hydrogen-xhigh`, PW port `4500`) → ghi `D:\English\docs\dieu-phoi-iceelse-v4\REVIEW-GV5-B.md`
- **Cấm** đăng điểm/lỗi lên bảng tin `swarm`! Ngưỡng ĐẠT: cả 2 `≥ 9.0/10`, `0 CHẶN`, `0 NẶNG`, toàn bộ 17 E2E cũ + `e2e/vocab-studio.spec.ts` 100% PASS, `Precache ≤ 1500 KiB`.
- Nhạc trưởng merge `V5` về `master`, cập nhật `PROGRESS.md` & `07-TIEN-DO-DIEU-PHOI.md`, gỡ 2 worktree `VS-A` & `VS-B`:
  ```powershell
  git -C D:\English worktree remove D:\English-wt\VS-A
  git -C D:\English worktree remove D:\English-wt\VS-B
  ```
- **DỪNG BÁO BANG ĐÓNG ĐỢT 1 VOCAB STUDIO!** Chỉ sau khi Bang xác nhận mới sang [`05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md`](05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md) mở `GA0`.
