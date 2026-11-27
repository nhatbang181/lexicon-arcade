# 03 · KẾ HOẠCH ĐIỀU PHỐI (`/dieu-phoi` — 3 Mốc · 5 Chặng `V1 → V5`)

> Bám sát tuyệt đối luật `/dieu-phoi` và phân vai model của Bang:
> - **Nhạc trưởng & Khóa hợp đồng / Kiểm cổng:** `Gemini 4 Carbon (High)` (`gemini-4-carbon-high`) + Reviewer độc lập khác model (`Gemini 4 Hydrogen High/XHigh`, hoặc `Claude Opus/Sonnet` khi có quota).
> - **Builder & Fixer (`r-v*`):** **`Gemini 4 Neon` mức `medium` hoặc `high`** (`gemini-4-neon-medium` / `gemini-4-neon-high` — **cấm `xhigh`**, **cấm `low`** cho code nhiều file).
> - **Tác vụ cơ học / kiểm nhanh:** `gemini-3.8-flash-medium`.
> - **Tối đa 2 làn song song** (RAM 16 GB), worktree cố định trên `D:\English-wt\`, `swarm` luôn để `workspace: "inherit"`, **không bao giờ để 2 worker chạm chung 1 file**.

---

## 1. Bảng Cấp Phát Worktree & Cổng Mạng Cô Lập

| Làn | Đường dẫn worktree tuyệt đối | Nhánh Git | Vite Dev Port | Preview / PW Port | Task phụ trách |
|---|---|---|---:|---:|---|
| **Lane V-A** | `D:\English-wt\VS-A` | `feat/vocab-studio-a` | `5430` | `4430` | `r-v1-core-slice`, `r-v3-gym-eco`, `r-v5-e2e-polish` | <!-- peer-R2 -->
| **Lane V-B** | `D:\English-wt\VS-B` | `feat/vocab-studio-b` | `5440` | `4440` | `r-v2-api-ext-mvp`, `r-v4-ext-full` | <!-- peer-R2 -->

---

## 2. Cây Luồng Điều Phối Toàn Cục (3 Mốc · Lát Dọc Dùng Ngay Từ Mốc I · 5 Chặng `V1 → V5`) <!-- peer-R2 -->

> **Luật phối hợp liên phân hệ (`C-VS-09`):** Chạy trọn bộ Vocab `V1 → V5` trước; trong lúc chạy Vocab, phía `atmosphere-studio` chỉ được chạy `r-a1-asset-hunt` (ngoài Git, không sửa chung `App.tsx`, `vite.config.ts`, `tokens.css`, `DECISIONS.md`). Xong `GV5` mới mở `GA0` rebase trên `master` sạch. <!-- peer-R2 -->

```text
Nhạc trưởng: gemini-4-carbon-high – khóa hợp đồng GV0, tạo Gói Ngữ Cảnh, giữ cổng GV1..GV5 + GV-ACC, gộp nhánh

═══ MỐC I: LÁT DỌC DÙNG ĐƯỢC NGAY — ĐỌC WEB DỊCH NGAY + LƯU 1 CHẠM + HỘP CHỜ + ÔN FLASHCARD FSRS (Chặng V1 ∥ V2) ═══

[Tiền bước GV0 — Nhạc trưởng chốt trên master sạch trước khi tách 2 worktree]
  • Ghim cứng `"ts-fsrs": "6.0.0"` trong `package.json` (`C-VS-16`, `BV-24`)
  • Thêm `'functions/**/*.test.ts'` vào `vitest.config.ts` (`core-node`) + tạo `tsconfig.functions.json` (`BV-26`)
  • Khóa hợp đồng `src/core/vocab/types.ts` (`PersonalVocabRecord` có `senseSource`/`exposures`, `ContextualLookupResponse` chỉ chọn `matchedSenseIndex`, `VocabSyncRequest/Response`, `CapturePayload`, `VocabGoldenItem`) + thêm `'personal_vocab'` vào `CardSource` (`fsrsAdapter.ts`)
  • Tách hằng dùng chung `src/app/profileSubtabs.ts` (đủ 4 subtab, chuẩn bị nối ở `V1` — `BV-18`)
  • Mở rộng `scripts/qa/internal-jargon.mjs` (thêm `API|D1|R2|MCP|IndexedDB|OAuth|Leech|Concreteness|Service Token|Workers AI|Shadow DOM|sync|enrich|quota|Binaural|Isochronic|VFX|FPS` + cờ `--dir`; KHÔNG cấm `offline` vì `V1DailyRun.tsx:846` đang dùng — `BV-12`)
  • Cập nhật `wrangler.toml`, `tsconfig.json` (`exclude: ["src/legacy", "extensions"]`), `tokens.css` (`@source not "../../extensions"`), `package.json` (thêm `"qa:vocab-acc"`, `"build:ext"`, `"test:ext"`), `scripts/qa/size-budget.mjs`
  • Chốt quy ước `V1`: `userItems` chỉ cho lỗi/câu cũ, mọi thẻ `pvocab:*` đọc từ `personalVocab` (`BV-10`); `n4` `computeKnownWordCoverage` nhận `personalVocab`; `W1` mọi thưởng XP đi qua `attempt.xp` → `claimDailyMasteryXpInDb` (`PROGRESS.md:17`).
  • Ghi `D-VS-01..07` vào `DECISIONS.md` sau khi Bang duyệt · Xác nhận Cổng `GV0` xanh (`tsc` cả `src` & `functions` + 893/893 vitest + `qa:jargon`)

Chặng V1 (Lane V-A · Lõi + Màn `/vocab` Hộp chờ & `/vocab/study` Flashcard 4 nút) ∥ Chặng V2 (Lane V-B · D1 6 bảng + Phễu AI + Extension MVP `Alt+Q`/`Alt+S`) — CHẠY SONG SONG KHÔNG ĐỤNG FILE:
  r-v1-core-slice   Dexie v4 (`personalVocab`) + `backup.ts` v4 (kèm `clearAllUserData` xóa `personalVocab`) +
                    `personalVocabRepo` (`senseHash6` FNV-1a xác định, `snoozed` sau 30 ngày, encounter bump) +
                    `queuePersonal` (van 8/15 tự co khớp `queue.ts`, Tinkham Guard ≥ 2 ngày) + `syncClient` (`server_seq`) +
                    `imageCompress` (`Ctrl+V` WebP ≤ 80 KB) + cầu nối `V1` (`pvocab:*`, bỏ ghép `BASE_URL` cho `/api/*`) & `N4` +
                    Màn MVP `/vocab` (1 CTA `Ôn ngay`, ô tra nhanh, Hộp chờ có cái van + Học/Để sau, danh sách Để sau) +
                    Màn MVP `/vocab/study` (Flashcard 4 nút *"Chưa nhớ · Hơi khó · Nhớ rồi · Dễ ợt"*, ẩn câu gốc, copy tự do,
                    Rescue cơ bản) + nối `App.tsx`, `routes.tsx`, 3 màn Hồ sơ, `vite.config.ts`      → gemini-4-neon-high
  r-v2-api-ext-mvp  SQL D1 6 bảng (`personal_vocab`, `srs_cards_sync`, `dict_cache`, `context_cache`, `daily_quotas`,
                    `sync_seq_counter`) + Pages Functions: `auth.ts` (WebCrypto JWKS cache + `X-IceElse-Key`),
                    `dictSources.ts` (`gtx dj=1&sl=en`, `MW` tùy chọn nếu có key, `dictionaryapi.dev` 1.5s / Wiktionary,
                    Datamuse kèm `DATAMUSE_API_KEY`, bỏ MyMemory, cache MP3 Mỹ vào R2), `contextTranslator.ts`
                    (Workers AI `qwen3-30b-a3b-fp8` thinking off + bare `json_schema` + `reasoning_content` fallback,
                    trần `800/ngày` → `Groq gpt-oss-20b / qwen3.8-27b` → `Gemini`), `imageProviders.ts` (upload `Ctrl+V`),
                    `syncSeq.ts`, `/api/ext/{lookup,capture,recent}` & `/api/vocab/{lookup,enrich,image,sync,media/[[path]]}`,
                    `data-src/vocab-golden.json` (60 câu `GV-ACC`) + `scripts/qa/vocab-acc.mjs`;
                    VÀ **Chrome Extension MVP `extensions/iceelse-clipper/`** (Vite multi-entry `< 75 KB`, không dùng WXT):
                    stateless SW + `chrome.alarms` + Offline Queue `chrome.storage.local` + token bucket & circuit breaker
                    `gtx` + privacy blocklist & skip input/password + popup `<iframe>` closed Shadow DOM 284px (+ fallback
                    inline Shadow DOM, `web_accessible_resources` `use_dynamic_url`) + `Alt+Q` / `Alt+S` +
                    `Chrome Translator API` dự phòng (chỉ gọi trong popup/content)                → gemini-4-neon-high
  rv-GV1            Kiểm Cổng GV1 (unit test lõi, migrate v3→v4, hash 3× trùng ID, V1/N4, `/vocab` & `/vocab/study`) → gemini-4-hydrogen-high
  rv-GV2 + GV-ACC   Kiểm Cổng GV2 (test `functions/` + Extension MVP) & chạy `npm run qa:vocab-acc` (60 câu `≥ 90%`) → gemini-4-carbon-high
  [Nhạc trưởng merge cả V1 & V2 về master sạch → Bang dùng đọc web + dịch ngay + lưu 1 chạm + ôn ngay từ đây!]

═══ MỐC II: PHÒNG TẬP 6 CHẾ ĐỘ & CHROME EXTENSION ĐẦY ĐỦ (Chặng V3 ∥ V4) ═══

Chặng V3 (Lane V-A) ∥ Chặng V4 (Lane V-B) — CHẠY SONG SONG KHÔNG ĐỤNG FILE:
  r-v3-gym-eco      `gymEngines.ts` (6 chế độ có Cổng độ chín `stability ≥ 21d` / `≥ 2` đúng nhận diện; Audio Walk `<audio>`
                    & Speed không ghi FSRS) + `bulkCodec.ts` (CSV/Anki TSV/JSON) + `VocabGymScreen.tsx` (1 gợi ý + 6 hàng
                    gom 3 nhóm, không dùng chữ "10 phương pháp") + `VocabDetailPanel.tsx` (Hồ sơ Đa nghĩa + Word Network
                    SVG/list nhẹ) + `QuickLookupModal.tsx` (`Ctrl+K`) + `RescueSheet.tsx` + `BulkImportModal.tsx` +
                    Thống kê từ vựng + cầu nối `HubScreen`, `TodayDashboard`, `W1EssayLab` (`attempt.xp`) + `vite.config.ts` → gemini-4-neon-high
  r-v4-ext-full     Hoàn thiện `extensions/iceelse-clipper/`: Side Panel 360px (`sidePanel.open` đồng bộ đầu listener) +
                    YouTube subtitle & timestamp `?t=` + Web Re-encounter Highlighter (`CSS.highlights` gạch chấm 1 px
                    `opacity 0.5`, lemma hóa, `caretPositionFromPoint` + fallback `caretRangeFromPoint`, debounce `MutationObserver`)
                    + `functions/api/ext/lemmas.ts`                                                → gemini-4-neon-high
  rv-GV3            Kiểm Cổng GV3 (tsc, vitest, build, size-budget ≤1500KiB, qa:colors/jargon/contrast) → gemini-4-hydrogen-high
  rv-GV4            Kiểm Cổng GV4 (Extension typecheck, test, build <75KB, qa:jargon, kiểm MV3)     → gemini-3.8-flash-medium
  [Nhạc trưởng merge cả V3 & V4 về master sạch]

═══ MỐC III: ẢNH TÙY CHỌN, KIỂM ĐỊNH E2E, HIỆU NĂNG, A11Y & BÀN GIAO (Chặng V5) ═══

Chặng V5 (Lane V-A):
  r-v5-e2e-polish   Bổ sung tùy chọn ảnh Pexels/Wikimedia & `@cf/black-forest-labs/flux-1-schnell` (15/ngày) ở
                    `functions/api/_lib/imageProviders.ts` & `ImagePickerSheet.tsx`; viết `e2e/vocab-studio.spec.ts`
                    (Desktop+Mobile 360/375/390+Offline+A11y+INP+CLS=0 thẻ tra); viết
                    `docs/vocab-studio/HUONG-DAN-CAI-DAT-D1-VA-EXTENSION.md` (cập nhật `Service Auth` trong
                    `HUONG-DAN-CLOUDFLARE-PRIVATE.md` §4); vá mọi lỗi nhỏ                              → gemini-4-neon-medium
  rv-GV5-A & B      2 Reviewer độc lập chấm mù toàn bộ màn mới + hồi quy 18 mode (Carbon + Hydrogen) → carbon-high + hydrogen-high

Song song tối đa: 2 làn | Token ước lượng: Vừa–Khá (Mốc I chạy được lát dọc trọn vẹn ngay, 0 file chồng chéo giữa 2 làn)
```

---

## 3. Đặc Tả Chi Tiết & Ranh Giới File Tuyệt Đối Từng Task <!-- peer-R2 -->

### Mốc I · Task `r-v1-core-slice` (Chặng V1 · Lane V-A · `gemini-4-neon-high`)
- **Mục tiêu:** Dựng lõi dữ liệu Local-First đa nghĩa (Dexie v4 + Backup v4 + xóa sạch `clearAllUserData`), khóa ID FNV-1a xác định, van tự co 8/15 đồng bộ `queue.ts`, đồng bộ `server_seq`, nén ảnh `Ctrl+V`, cầu nối `V1`/`N4`, VÀ màn MVP `/vocab` (Hộp chờ) + `/vocab/study` (Flashcard 4 nút) dùng được ngay cuối Mốc I.
- **File được phép sửa/tạo:**
  - `src/core/storage/db.ts` (Dexie `version(4)` thêm `personalVocab` + `pre_upgrade_snapshots` v3→v4)
  - `src/core/storage/backup.ts` (`BACKUP_SCHEMA_VERSION = 4`, thêm `personalVocab` vào export/import/verify và **`clearAllUserData()`**)
  - `src/core/storage/repos/personalVocabRepo.ts` *(mới)* — `computeSenseHash6` (FNV-1a 64-bit từ `vault:<id>` / `dict:<lemma>:<pos>:<primaryTerm>` / `ctx:<sentence>`), `makePersonalVocabId`, `upsertSenses`, `approveInbox`, `snoozeExpiredInbox` (quá 30 ngày → `'snoozed'`), `bumpEncounter` (gặp lại đẩy lên đầu), `archiveItem`, `softDelete`, `listByStatus`, `getByLemma`, `applyRemoteDelta`
  - `src/core/vocab/queuePersonal.ts` *(mới)* — bọc trên `buildReviewQueue` (`queue.ts`), van tự co khởi đầu 8/trần 15 khớp ngưỡng recovery `queue.ts` (`duePersonal > 40` / `retention7d < 80%` → 3; `dueTotal > 80` hoặc vắng `≥ 3d & due > 50` hoặc `> 150` → 0), **Tinkham Guard** (giãn từ mới đồng nghĩa ≥ 2 ngày), lọc `needsRescue` (`lapses ≥ 3`)
  - `src/core/vocab/syncClient.ts` *(mới)* — delta sync 2 chiều bằng `sinceSeq` (`server_seq`), `mergeSrsCard` (không lùi `reps`), tra Tầng 0 Vault 16.5k client-side (`shardLoader`) trước khi gọi `/api/vocab/lookup`
  - `src/core/vocab/imageCompress.ts` *(mới)* — nén ảnh `Blob/File` ở trình duyệt bằng `<canvas>` (`≤ 640px`, WebP `0.78` `≤ 80 KB`, fallback JPEG)
  - `src/games/v1-daily-run/content.ts`, `src/games/v1-daily-run/extras.ts`, `src/games/v1-daily-run/engine.ts`, `src/games/v1-daily-run/V1DailyRun.tsx` — đọc & dựng thẻ `pvocab:*` từ `personalVocab` (`BV-10`, ưu tiên `audioUsUrl`, không qua `userItems`, không ép `audio.uk`, và `V1DailyRun.tsx:856` giữ nguyên URL `/api/*` hoặc `https://` không qua `resolveAssetUrl`)
  - `src/games/n4-input-garden/engine.ts` — truyền `personalVocab` vào `computeKnownWordCoverage` (`extractCardKnownLemmas`)
  - Màn MVP UI: `src/features/vocab/VocabStudioScreen.tsx`, `src/features/vocab/FlashcardStudyScreen.tsx`, `src/features/vocab/index.ts` (1 nút chính `Ôn ngay`, ô tra nhanh, Hộp chờ có cái van + nút `Học`/`Để sau`, danh sách *Để sau*, Flashcard 4 nút *"Chưa nhớ · Hơi khó · Nhớ rồi · Dễ ợt"*, ẩn câu gốc, copy tự do, Rescue cơ bản)
  - Gắn lối vào: `src/app/App.tsx` (thêm `/vocab` vào `isNavActive` nhánh `/stats` & `/vocab/study`, `/vocab/gym/` vào `isFullscreenRoute`), `src/app/routes.tsx`, `src/app/screens/PlaceholderScreens.tsx`, `src/features/stats/StatsScreen.tsx`, `src/features/portfolio/PortfolioScreen.tsx` (dùng chung `src/app/profileSubtabs.ts`), `vite.config.ts` (khai báo chunk Vocab MVP vào `LAZY_CHUNK_GLOBS`, regex `lexicon-chunks` dòng 147 và `runtimeCaching` `lexicon-vocab-media`)
  - Unit tests: `src/core/vocab/*.test.ts`, `src/core/storage/personalVocab.test.ts`, `src/games/v1-daily-run/srsContent.test.ts`, `src/features/vocab/vocabStudio.test.tsx`
- **File CẤM sửa:** `functions/**`, `extensions/**`, `data-src/**`.
- **TDD bắt buộc:** Viết test trước cho: migrate v3→v4, backup v3→v4, `clearAllUserData` xóa `personalVocab`, tra cùng từ+câu 3 lần ra cùng `id`, lưu 2 nghĩa khác không đè, tự xuống `'snoozed'` sau 30 ngày & bump khi gặp lại, Tinkham Guard giãn ≥ 2 ngày, van tự co khớp `queue.ts`, `mergeSrsCard`, `V1` dựng `pvocab:*`.

---

### Mốc I · Task `r-v2-api-and-ext-mvp` (Chặng V2 · Lane V-B · `gemini-4-neon-high`)
- **Mục tiêu:** Dựng backend 0 đồng trên Cloudflare Pages Functions (6 bảng D1, Phễu dịch Workers AI → Groq → Gemini, audio Mỹ R2, upload `Ctrl+V`, `GV-ACC` 60 câu) **VÀ Chrome Extension MVP** (`Alt+Q` dịch thẻ 284px + `Alt+S` lưu 1 chạm + Offline Queue) để Bang dùng được ngay cuối Mốc I.
- **File được phép sửa/tạo:**
  - `functions/migrations/0001_vocab_studio.sql` *(mới)* — **6 bảng** (`personal_vocab`, `srs_cards_sync`, `dict_cache`, **`context_cache (lemma, sentence_hash, payload_json, expires_at)`**, `daily_quotas`, `sync_seq_counter`)
  - `functions/api/_lib/auth.ts` *(mới)* — kiểm `X-IceElse-Key` (constant-time compare) + verify JWT `Cf-Access-Jwt-Assertion` bằng **WebCrypto `crypto.subtle.verify` + cache JWKS certs** (khi cấu hình `CF_ACCESS_AUD`/`CF_ACCESS_TEAM_DOMAIN`) + `nosniff`
  - `functions/api/_lib/dictSources.ts` *(mới)* — `MW_API_KEY` (tùy chọn nếu có key, đứng trước `dictionaryapi.dev` cho audio Mỹ + `resolveMwSubdir()`) → `dictionaryapi.dev` (timeout `1.5s`, US IPA + `-us.mp3`) + `Wiktionary REST` + `Datamuse` (dùng `DATAMUSE_API_KEY` chuẩn bị mốc 02/2027) + `Google Translate dj=1&sl=en&tl=vi&dt=t&dt=bd&dt=md&dt=ex&dt=rm` (kiểm `trans !== q`, bỏ hoàn toàn `MyMemory`), đệm **`dict_cache` D1 (30 ngày)** (cấm chứa `disambiguation`), tải & cache MP3 Mỹ vào R2 `user-media/audio/`
  - `functions/api/_lib/contextTranslator.ts` *(mới)* — đọc/ghi `context_cache (lemma, sentence_hash)`; xoay vòng LLM **chỉ chọn `matchedSenseIndex`** trong danh sách nghĩa Pha 1: (1) **Workers AI (`env.AI` — #1)** `@cf/qwen/qwen3-30b-a3b-fp8` (`chat_template_kwargs: { enable_thinking: false }`, bare `json_schema`, fallback `reasoning_content`, trần `800 lượt/ngày`) → fallback `@cf/meta/llama-3.1-8b-instruct-fp8-fast`, (2) **Groq (`GROQ_API_KEY`)** `GROQ_MODEL` mặc định `openai/gpt-oss-20b` → `qwen/qwen3.8-27b`, (3) **Gemini (`GEMINI_API_KEY`)** `GEMINI_MODEL`, timeout `4s`, Zod `safeParse`; hết tất cả rơi về Pha 1 (`confidence: 'low'`, `matchedSenseIndex: null`)
  - `functions/api/_lib/imageProviders.ts` *(mới)* — Mốc I: `upload` nhận WebP/JPEG `≤ 150 KB` + magic bytes lưu R2; `delete` (Pexels/FLUX dời Mốc III)
  - `functions/api/_lib/syncSeq.ts` *(mới)* — cấp `server_seq` đơn điệu trong transaction/batch D1 (`BV-15`)
  - `functions/api/ext/lookup.ts`, `functions/api/ext/capture.ts`, `functions/api/ext/recent.ts` *(mới)*
  - `functions/api/vocab/lookup.ts`, `functions/api/vocab/enrich.ts`, `functions/api/vocab/image.ts`, `functions/api/vocab/sync.ts`, `functions/api/vocab/media/[[path]].ts` *(mới — media proxy `Range 206` tái sử dụng `parseRangeHeader` & `sanitizeVaultKey` từ `functions/vault/[[path]].ts`)*
  - `data-src/vocab-golden.json` *(mới — 60 câu = 30 từ đa nghĩa × 2 ngữ cảnh)* + `scripts/qa/vocab-acc.mjs` *(mới — chạy cổng `GV-ACC`)*
  - `functions/api/vocab.test.ts` *(mới)*
  - **Chrome Extension MVP (`extensions/iceelse-clipper/` — Vite multi-entry + `@types/chrome`, bundle `< 75 KB`, KHÔNG dùng WXT):**
    - `extensions/iceelse-clipper/{package.json,tsconfig.json,vite.config.ts,manifest.json}` (`minimum_chrome_version: "116"`, `commands`: `Alt+Q`, `Alt+S`, `host_permissions` gồm `iceelse.pages.dev/*` + `translate.googleapis.com/*`, `web_accessible_resources` chứa `popup.html` với `use_dynamic_url: true`)
    - `extensions/iceelse-clipper/src/extractContext.ts` (cắt 1 câu `≤ 300` ký tự bằng `Intl.Segmenter`, bỏ qua `input/textarea/[contenteditable]/[type=password]`, blocklist domain mặc định `mail.google.com`, `*.bank*`, `accounts.*`, `chrome://*`)
    - `extensions/iceelse-clipper/src/instantTranslate.ts` (`gtx dj=1&sl=en` + kiểm `trans !== q` + token bucket `≤ 1 req/300ms` + circuit breaker 10 phút sau `2×429`, fallback `Chrome Translator API` `window.Translator` gọi ở `popup.html` / `content.ts`)
    - `extensions/iceelse-clipper/src/offlineQueue.ts` (`chrome.storage.local` + UUID `clientId` + `redirect: 'manual'` phân biệt `302/401/offline`)
    - `extensions/iceelse-clipper/src/background.ts` (stateless MV3 SW, `contextMenus`, `commands`, tái tạo `chrome.alarms` mỗi lần khởi động)
    - `extensions/iceelse-clipper/src/popup.html`, `popup.ts`, `popup.css`, `content.ts` (popup = `<iframe>` `popup.html` trong closed Shadow DOM `delegatesFocus: true` + fallback inline Shadow DOM nếu host CSP `frame-src`/`COEP` chặn sau 150 ms; cao cố định 284 px, ô nghĩa 44 px, vạch tím 3 px + `Hợp câu`, luôn hiện song song nghĩa từ điển + sửa 1 chạm, nút chính `Lưu lại` + `Học luôn`, phím `↑↓ Space Enter A Esc`, tự phục hồi `Extension context invalidated`, Toast `Alt+S`, trang Options/Popup tối giản dán `Service Token` & `X-IceElse-Key` kèm thông báo minh bạch Gemini Free)
    - `extensions/iceelse-clipper/src/*.test.ts`
- **File CẤM sửa:** `src/**`, `vite.config.ts`.

---

### Mốc II · Task `r-v3-gym-eco` (Chặng V3 · Lane V-A · `gemini-4-neon-high`)
- **Mục tiêu:** Bổ sung Phòng tập 6 chế độ (có cổng độ chín & `Audio Walk`/`Speed` không ghi FSRS), `Ctrl+K`, Hồ sơ Đa Nghĩa + Word Network nhẹ, Nhập/Xuất hàng loạt CSV/Anki TSV, Thống kê từ vựng và nối `Hub`/`Today`/`W1`.
- **File được phép sửa/tạo:**
  - `src/core/vocab/gymEngines.ts` *(mới)* — logic thuần 6 chế độ: (1) `buildCollocationDrill`, (2) `buildContrastiveDuel` (**khóa `stability ≥ 21 ngày`**, tùy chọn gộp `vocab:*` ≥ 21d), (3) `buildWordFamilyDrill`, (4) `evaluateMicroOutput` & `evaluateStoryWeaver` (**khóa `≥ 2` lần nhớ đúng nhận diện/cloze**, kiểm lemma + `surfaceLint.ts` + gói góp ý Claude/Gemini 0đ), (5) `buildSpeedFluencyPool` (**khóa `stability ≥ 21 ngày`**, không ghi FSRS), (6) `buildAudioWalkPlaylist` (không ghi FSRS)
  - `src/core/vocab/bulkCodec.ts` *(mới)* — nhập/xuất CSV, Anki TSV, JSON, danh sách dán tay (≤ 30 từ/lô)
  - `src/features/vocab/{QuickLookupModal,VocabDetailPanel,VocabGymScreen,RescueSheet,BulkImportModal}.tsx` *(mới)* + cập nhật `VocabStudioScreen.tsx`, `FlashcardStudyScreen.tsx`, `index.ts` (1 gợi ý theo dữ liệu thật + 6 hàng gom 3 mục đích, chế độ chưa mở hiện điều kiện ở cuối, không ổ khóa, không dùng chữ "10 phương pháp" / "Phòng Tập Chuyên Sâu")
  - `src/app/routes.tsx` (thêm `/vocab/gym/:mode`), `src/app/screens/HubScreen.tsx`, `src/features/today/TodayDashboard.tsx`, `src/games/w1-essay-lab/W1EssayLab.tsx` (`attempt.xp` only), `vite.config.ts` (bổ sung chunk mới của `src/features/vocab/**` vào `LAZY_CHUNK_GLOBS` & regex `lexicon-chunks`)
  - Unit tests: `src/core/vocab/gymEngines.test.ts`, `src/core/vocab/bulkCodec.test.ts`, mở rộng `src/features/vocab/vocabStudio.test.tsx`
- **File CẤM sửa:** `extensions/**`, `functions/**`, `src/core/storage/db.ts`.

---

### Mốc II · Task `r-v4-ext-full` (Chặng V4 · Lane V-B · `gemini-4-neon-high`)
- **Mục tiêu:** Nâng cấp Extension với Side Panel 360px, YouTube subtitle + timestamp `?t=`, và Web Re-encounter Highlighter mảnh (`CSS.highlights`).
- **File được phép tạo/sửa:**
  - `functions/api/ext/lemmas.ts` *(mới)* — trả danh sách lemma gọn (`< 50 KB`) của từ `active` (`stability < 21 ngày`)
  - `extensions/iceelse-clipper/src/sidepanel.{html,ts,css}` *(mới)* — gọi `chrome.sidePanel.open` đồng bộ đầu listener (`BV-17`), hỗ trợ `Chrome Translator API` khi ngoại tuyến
  - `extensions/iceelse-clipper/src/extractContext.ts` (bổ sung YouTube `.ytp-caption-segment` + `video.currentTime`), `background.ts` (đồng bộ `lemmas`), `content.ts` (Highlighter `CSS.highlights` gạch chấm 1 px `opacity 0.5`, lemma hóa `-s/-es/-ed/-ing` + bất quy tắc, `caretPositionFromPoint` + fallback `caretRangeFromPoint`, debounce `MutationObserver` 250 ms & lọc detached range, nút tắt 1 chạm theo trang), `manifest.json` (thêm `side_panel`), tests
- **File CẤM sửa:** `src/**`, `vite.config.ts`.

---

### Mốc III · Task `r-v5-e2e-polish` (Chặng V5 · Lane V-A · `gemini-4-neon-medium`)
- **Mục tiêu:** Tùy chọn ảnh Pexels/Wikimedia + `@cf/black-forest-labs/flux-1-schnell` (15/ngày) ở Mốc III & Giải cứu, E2E Playwright toàn diện, Hướng dẫn cài đặt 5 phút, và nghiệm thu chấm mù 2 Reviewer.
- **File được phép tạo/sửa:**
  - `functions/api/_lib/imageProviders.ts` (bổ sung action `search`, `select`, `generate` `flux-1-schnell` trần `15/ngày`) & `src/features/vocab/ImagePickerSheet.tsx` *(mới)* + nối vào `VocabDetailPanel` / `RescueSheet`
  - `e2e/vocab-studio.spec.ts` *(mới)* — kiểm đủ 8 trạng thái UI, `Ctrl+K` đa nghĩa, US IPA, Flashcard `Space/1–4`, bôi đen copy KHÔNG lật thẻ, Rescue Mode, Audio Walk, Story Weaver, Speed 60s, Offline, `INP ≤ 200 ms`, `CLS = 0` thẻ tra & `≤ 0.02` toàn trang, `axe-core` a11y, `0 px` tràn ngang ở `360/375/390/1280` × light/dark
  - `docs/vocab-studio/HUONG-DAN-CAI-DAT-D1-VA-EXTENSION.md` *(mới)* + cập nhật `docs/plan-tong-max/HUONG-DAN-CLOUDFLARE-PRIVATE.md` §4 (`Service Auth` `/api/ext/*`)
  - Vá mọi lỗi nhỏ từ `rv-GV5-A & B`
- **File CẤM sửa:** `extensions/**` (trừ vá lỗi thực tế phát sinh ở GV5), `src/core/storage/db.ts`.

---

## 4. Nghiệm Thu & Đóng Mốc Cuối

1. Chạy `npm run verify:all`, `PERF_STRICT=1 npx playwright test e2e/vocab-studio.spec.ts`, và `npm --prefix extensions/iceelse-clipper test && npm --prefix extensions/iceelse-clipper run build`.
2. Hai Reviewer độc lập (`Gemini 4 Carbon High` + `Gemini 4 Hydrogen High`) chấm mù ảnh chụp 4 độ rộng × 2 theme + đối chiếu 14 bất biến `INV-VS-01..14` (ghi `REVIEW-GV5-A.md` & `REVIEW-GV5-B.md`, không đăng điểm lên board `swarm`).
3. Cập nhật `DECISIONS.md` (`D-VS-01..07`) & `PROGRESS.md`, merge `master`, kiểm `git status` sạch bí mật (`INV-PRIV-01`).
