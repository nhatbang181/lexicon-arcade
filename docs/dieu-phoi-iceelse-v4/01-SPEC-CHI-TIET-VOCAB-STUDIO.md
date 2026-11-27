# 01 · ĐẶC TẢ CHI TIẾT CẤP THỰC THI — Vocab Studio & Chrome Clipper (`V1 → V5`)

> **Nguồn sự thật kỹ thuật đầy đủ** cho toàn bộ Đợt 1 (`GV0`, `V1`, `V2`, `GV-ACC`, `V3`, `V4`, `V5`) trên **`D:\English`** (`iceelse.pages.dev`) + **`D:\English\extensions\iceelse-clipper\`**.
> Đã hợp nhất toàn bộ vá `C-VS-01..19`, `<!-- peer-R2 -->`, `vong2/PEER-R1-REPLY.md` (`9.5/10`) và đối chiếu trực tiếp dòng code thật trong `D:\English`.

---

## 1. Hợp Đồng Kiểu Dữ Liệu Cốt Lõi (`src/core/vocab/types.ts` — Khóa tại `GV0`)

> **Quy tắc tuyệt đối:** Mọi file ở `src/core/vocab/`, `src/features/vocab/`, `functions/api/`, và `extensions/iceelse-clipper/` phải khớp 100% hợp đồng JSON này. Khóa định danh thẻ **LUÔN** có khuôn **`pvocab:<lemmaSlug>_<senseHash6>`**.

```ts
export type VocabSenseSource = 'vault' | 'dict' | 'ctx_fallback';
export type VocabRecordStatus = 'inbox' | 'active' | 'snoozed' | 'archived';
export type VocabEnrichStatus = 'pending' | 'ready' | 'partial' | 'failed';
export type VocabCaptureOrigin = 'extension_quick' | 'extension_popup' | 'extension_sidepanel' | 'web_ctrl_k' | 'n4_garden' | 'bulk_import';
export type VocabLookupProvider = 'cache' | 'vault' | 'workers_ai' | 'groq' | 'gemini' | 'google_dict' | 'chrome_translator';
export type VocabGymModeId = 'audio_walk' | 'speed_60s' | 'collocation' | 'contrastive' | 'word_family' | 'story_weaver';

export interface VocabSenseOption {
  /** Nguồn tạo hash xác định: "vault:<id>" | "dict:<lemma>:<pos>:<primaryTerm>" | "ctx:<normSentence>" */
  senseKey: string;
  /** 6 ký tự hex từ FNV-1a 64-bit đồng bộ (`backup.ts:213`) */
  senseHash6: string;
  senseSource: VocabSenseSource;
  pos: 'n' | 'v' | 'adj' | 'adv' | 'phr' | 'idiom' | 'prep' | 'other';
  /** Nghĩa tiếng Việt ngắn gọn <= 8 từ */
  meaningVi: string;
  /** Nhãn ngữ cảnh ngắn (vd "Chính sách / Hậu quả") */
  contextTagVi: string;
  definitionEn: string;
  exampleEn: string;
  exampleVi?: string;
  register?: 'formal' | 'neutral' | 'informal';
  collocations?: string[];
  concreteness: 'concrete' | 'abstract';
}

export interface ContextualLookupRequest {
  term: string;
  /** Tối đa 300 ký tự — 1 câu duy nhất, đã cắt trước khi gửi */
  sourceSentence?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  /** Danh sách nghĩa Pha 1 từ client (Vault/gtx) nếu có để server không cần gọi lại */
  clientSenses?: VocabSenseOption[];
  /** Tùy chọn chỉ dùng trong `npm run qa:vocab-acc` để benchmark riêng từng provider */
  forceProvider?: 'workers_ai' | 'groq' | 'gemini';
}

export interface ContextualLookupResponse {
  term: string;
  lemma: string;
  /** Ưu tiên #1 trên toàn UI (vd "/ˈmɪt̬.ə.ɡeɪt/") */
  ipaUs?: string;
  ipaUk?: string;
  /** Luôn ưu tiên proxy cùng origin `/api/vocab/media/...` hoặc `/vault/...` */
  audioUsUrl?: string;
  audioUkUrl?: string;
  cefr?: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  wordFamily?: Array<{ form: string; pos: string }>;
  etymologyVi?: string;
  synonyms?: string[];
  sourceSentenceVi?: string;
  disambiguation: {
    mode: 'matched_context' | 'ambiguous_multi' | 'no_context';
    confidence: 'high' | 'medium' | 'low';
    /** CẤM LLM bịa nghĩa mới: chỉ trả index trong `senses[]` hoặc `null` */
    matchedSenseIndex: number | null;
    whyInContextVi?: string;
  };
  /** Luôn giữ đầy đủ kho nghĩa từ điển Pha 1 để UI hiển thị song song (C-VS-13) */
  senses: VocabSenseOption[];
  providerUsed: VocabLookupProvider;
}

export interface PersonalVocabRecord {
  /** Khóa chính cố định: `pvocab:<lemmaSlug>_<senseHash6>` */
  id: string;
  term: string;
  lemma: string;
  senseKey: string;
  senseSource: VocabSenseSource;
  pos: string[];
  cefr?: string;
  ipaUs?: string;
  ipaUk?: string;
  meaningVi: string;
  contextTagVi?: string;
  definitionEn?: string;
  whyInContextVi?: string;
  noteVi?: string;
  mnemonicVi?: string;
  etymologyVi?: string;
  confusables?: string[];
  collocations?: string[];
  wordFamily?: Array<{ form: string; pos: string }>;
  synonyms?: string[];
  concreteness?: 'concrete' | 'abstract';
  sourceSentence?: string;
  sourceSentenceVi?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  extraExamples?: Array<{ en: string; vi?: string }>;
  audioUsUrl?: string;
  audioUkUrl?: string;
  imageUrl?: string;
  imageAttribution?: string;
  tags: string[];
  collection?: string;
  priorityOutput?: boolean;
  status: VocabRecordStatus;
  enrichStatus: VocabEnrichStatus;
  enrichSource?: VocabLookupProvider;
  rescueCount: number;
  /** Số lần tiếp xúc thụ động (Audio Walk, Speed 60s — KHÔNG ghi vào FSRS!) */
  exposures: number;
  usedInOutputCount: number;
  /** Số lần gặp lại / tra lại cùng từ — tăng lên sẽ đẩy từ lên đầu Inbox */
  encounterCount: number;
  captureOrigin: VocabCaptureOrigin;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface CapturePayload {
  /** UUID phía client để chống ghi trùng khi retry Offline Queue */
  clientId: string;
  term: string;
  lemma?: string;
  selectedSenses: VocabSenseOption[];
  sourceSentence?: string;
  sourceSentenceVi?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  ipaUs?: string;
  ipaUk?: string;
  audioUsUrl?: string;
  audioUkUrl?: string;
  captureOrigin: VocabCaptureOrigin;
  /** false = vào Inbox (`Lưu lại`); true = vào Active qua van tải (`Học luôn`) */
  learnImmediately?: boolean;
  tags?: string[];
}

export interface VocabSyncRequest {
  sinceSeq: number;
  vocabUpserts: PersonalVocabRecord[];
  cardUpserts: Array<{
    cardId: string;
    itemId: string;
    payload: Record<string, unknown>; // SRSCard chuẩn
    reps: number;
    lastReview?: number | null;
    updatedAt: number;
  }>;
}

export interface VocabSyncResponse {
  latestSeq: number;
  vocabChanges: Array<{ record: PersonalVocabRecord; serverSeq: number }>;
  cardChanges: Array<{ cardId: string; itemId: string; payload: Record<string, unknown>; serverSeq: number }>;
}

export interface VocabGoldenItem {
  id: string;
  term: string;
  lemma: string;
  sourceSentence: string;
  expectedPos: string;
  /** Chuỗi từ khóa nghĩa đúng để chấm tự động + Bang duyệt tay */
  expectedMeaningKeywordsVi: string[];
  expectedSenseTagEn: string;
  /** Trường hợp câu cố tình mơ hồ -> chấp nhận confidence === 'low' */
  allowAmbiguous?: boolean;
}
```

### 1.1 Công Thức Băm `senseHash6` Xác Định 100% (`C-VS-01`)
Tái dùng trực tiếp hàm **`computeChecksum()` (FNV-1a 64-bit đồng bộ, 0-async)** tại `src/core/storage/backup.ts:213-226`:
1. Chuẩn hóa `lemmaSlug`: `lemma.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')`.
2. Xây `senseKey` theo thứ tự ưu tiên cố định (KHÔNG dùng `meaningVi`/`senseSlug` do LLM sinh, KHÔNG dùng chỉ số mảng trần `0, 1, 2`):
   - **Ưu tiên 1 (Vault 16.5k):** `vault:<vaultEntryId>`
   - **Ưu tiên 2 (Từ điển `gtx dt=bd` / Wiktionary / MW):** `dict:<lemmaSlug>:<pos>:<normalizePrimaryTerm(firstBackTranslationOrHeadGloss)>` (chuyển chữ thường, bỏ dấu câu, gộp khoảng trắng)
   - **Ưu tiên 3 (`ctx_fallback` khi không có nghĩa khớp trong kho Pha 1):** `ctx:<normalizeSentence(sourceSentence).slice(0, 160)>`
3. Tính `senseHash6 = computeChecksum(senseKey).slice(0, 6)`.
4. Khóa cuối cùng: **`id = \`pvocab:${lemmaSlug}_${senseHash6}\``**.
- **Bất biến kiểm chứng:** Tra cùng `term + sourceSentence` 3 lần liên tiếp → 100% ra cùng `id`. Lưu 2 nghĩa khác nhau của cùng 1 từ (`sanction` *trừng phạt* vs *phê chuẩn*) → ra 2 `id` khác nhau, tuyệt đối không ghi đè mất nghĩa cũ.

---

## 2. Cơ Sở Dữ Liệu Cục Bộ (Dexie v4) & Đồng Bộ Cloudflare D1 + R2

### 2.1 Nâng Cấp Dexie `version(4)` (`src/core/storage/db.ts`) & Backup v4 (`backup.ts`)
- Thêm bảng `personalVocab!: Table<PersonalVocabRecord, string>;` vào `LexiconV3DB`.
- Khai báo `this.version(4).stores({ ...v3Stores, personalVocab: 'id, lemma, status, enrichStatus, updatedAt, createdAt, *tags' })` giữ nguyên cơ chế chụp `pre_upgrade_snapshots` v3→v4 (`db.ts:325-362`).
- `src/core/storage/backup.ts`:
  - Nâng `BACKUP_SCHEMA_VERSION = 4`.
  - Thêm `personalVocab: z.array(PersonalVocabRowSchema).optional()` vào `BackupPayloadSchema` (đọc ngược 100% file backup v1, v2, v3 mà không lỗi!).
  - Xuất & nhập (`merge` và `replace`) đầy đủ `personalVocab`.
  - **BẮT BUỘC (`INV-VS-08`):** Bổ sung `database.personalVocab` vào mảng `tables` trong **`clearAllUserData()` (`backup.ts:842-866`)** để xóa sạch không để sót dữ liệu mồ côi.
- `src/core/srs/fsrsAdapter.ts:88-100`: Bổ sung `'personal_vocab'` vào union type `CardSource`.

### 2.2 Schema SQL Cloudflare D1 — 6 Bảng (`functions/migrations/0001_vocab_studio.sql`)
```sql
-- 0001_vocab_studio.sql — 6 bảng chuẩn cho IceElse Vocab Studio (D1 SQLite)

CREATE TABLE IF NOT EXISTS personal_vocab (
  id TEXT PRIMARY KEY,
  lemma TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'inbox',
  updated_at INTEGER NOT NULL,
  server_seq INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_personal_vocab_seq ON personal_vocab(server_seq);
CREATE INDEX IF NOT EXISTS idx_personal_vocab_lemma ON personal_vocab(lemma);

CREATE TABLE IF NOT EXISTS srs_cards_sync (
  card_id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  reps INTEGER NOT NULL DEFAULT 0,
  last_review INTEGER,
  updated_at INTEGER NOT NULL,
  server_seq INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_srs_cards_sync_seq ON srs_cards_sync(server_seq);
CREATE INDEX IF NOT EXISTS idx_srs_cards_sync_item ON srs_cards_sync(item_id);

-- CẤM lưu `disambiguation` theo câu trong `dict_cache` (C-VS-02)!
CREATE TABLE IF NOT EXISTS dict_cache (
  lemma TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Bảng riêng cho kết quả phân giải ngữ cảnh theo từng câu (C-VS-02)
CREATE TABLE IF NOT EXISTS context_cache (
  lemma TEXT NOT NULL,
  sentence_hash TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (lemma, sentence_hash)
);

CREATE TABLE IF NOT EXISTS daily_quotas (
  day_key TEXT PRIMARY KEY,
  ai_enrich_count INTEGER NOT NULL DEFAULT 0,
  ai_image_count INTEGER NOT NULL DEFAULT 0
);

-- Bộ đếm đơn điệu chống mất bản ghi do lệch đồng hồ PC ↔ iPhone (BV-15)
CREATE TABLE IF NOT EXISTS sync_seq_counter (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  seq INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO sync_seq_counter (id, seq) VALUES (1, 0);
```

### 2.3 Quy Tắc Hợp Nhất Đồng Bộ 2 Chiều (`syncClient.ts` & `syncSeq.ts`)
- Mọi thao tác ghi vào `personal_vocab` hoặc `srs_cards_sync` trên D1 chạy `UPDATE sync_seq_counter SET seq = seq + 1 WHERE id = 1 RETURNING seq;` (hoặc trong 1 `db.batch`) để lấy `server_seq` mới rồi gán cho bản ghi.
- Client lưu `lastSyncSeq` trong `db.kv['vocab_sync_seq']`. Khi sync: gửi `sinceSeq` + danh sách thay đổi local có `updatedAt > lastPushedAt`.
- Hợp nhất `PersonalVocabRecord`: LWW theo `updatedAt`; tôn trọng xóa mềm `deletedAt` (bản có `deletedAt` mới hơn thắng, không hồi sinh bản đã xóa — `BV-08`).
- Hợp nhất `SRSCard` (`mergeSrsCard(local, remote)`):
  1. Giữ bản có `reps` cao hơn;
  2. Nếu `reps` bằng nhau → giữ bản có `last_review` lớn hơn;
  3. Nếu vẫn bằng nhau → giữ bản có `lapses` cao hơn hoặc `updatedAt` mới hơn. **Tuyệt đối không bao giờ lùi `reps`!**

---

## 3. Phễu Dịch Ngữ Cảnh 2 Pha 0 Đồng & Danh Mục Pages Functions

### 3.1 Quy Tắc Bảo Mật 2 Lớp Cho `/api/ext/*` (`functions/api/_lib/auth.ts`)
1. Đường `/api/ext/*` đi sau Cloudflare Access policy loại **`Service Auth`** (khác policy email web chính — `BV-19`).
2. `verifyExtAuth(request, env)` kiểm đồng thời:
   - Header `X-IceElse-Key`: so sánh **hằng thời gian** (constant-time XOR byte-by-byte) với `env.EXT_API_KEY`.
   - Nếu cấu hình `env.CF_ACCESS_AUD` & `env.CF_ACCESS_TEAM_DOMAIN`: đọc header `Cf-Access-Jwt-Assertion`, kiểm chữ ký RS256 bằng **WebCrypto `crypto.subtle.verify`** với JWKS công khai từ `https://${CF_ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs` (đệm trên bộ nhớ isolate TTL 1 giờ để tốn `< 1 ms` CPU, tránh tràn trần 10 ms Workers Free — `BV-13`), kiểm `aud` và `exp`.
3. Mọi response API luôn gắn `'X-Content-Type-Options': 'nosniff'` và `'Cache-Control': 'no-store'` (trừ `/api/vocab/media/*` dùng `'private, max-age=604800'`).

### 3.2 Phễu Dịch 2 Pha (Tách Hoàn Toàn `dict_cache` vs `context_cache`)

#### Pha 1 — Tức Thì (`< 300 ms`, dựng kho nghĩa cố định `senses[]` & US IPA/Audio)
1. **Client Tầng 0 (`0–20 ms`, CHỈ chạy trên trình duyệt Web — `BV-13`):** Tra `shardLoader` (16.500 từ Vault đã đệm cục bộ) → lấy ngay `ipaUs`, nghĩa học thuật, CEFR, collocation, word family, audio. **Cấm** giải nén `lex-idx.json.gz` trên Cloudflare Pages Function!
2. **Server `dict_cache` D1 (TTL 30 ngày):** Tra `SELECT payload_json FROM dict_cache WHERE lemma = ? AND expires_at > ?`. **Cấm** chứa trường `disambiguation` (`C-VS-02`).
3. **Nguồn từ điển & âm thanh Mỹ (`functions/api/_lib/dictSources.ts`):**
   - **Audio Mỹ & US IPA (theo thứ tự):**
     1. `Vault` (nếu đã có từ client)
     2. **`Merriam-Webster Collegiate` (tùy chọn nếu có `env.MW_API_KEY`, 1.000/ngày phi thương mại):** đứng trước `dictionaryapi.dev` vì ổn định hơn (`C-VS-08`). URL audio bắt buộc qua hàm `resolveMwSubdir(base)` (`BV-21`):
        - Nếu `base.startsWith('bix')` → `'bix'`
        - Else if `base.startsWith('gg')` → `'gg'`
        - Else if `/^[0-9_]/.test(base)` → `'number'`
        - Else → `base[0].toLowerCase()`
        - URL: `https://media.merriam-webster.com/audio/prons/en/us/mp3/${subdir}/${base}.mp3`
     3. **`api.dictionaryapi.dev/api/v2/entries/en/<lemma>`** (timeout cứng **`1500 ms`**, lọc `phonetics` có `-us.mp3` hoặc US IPA) + fallback **`Wiktionary REST API`** (`en.wiktionary.org/api/rest_v1/page/definition/<lemma>` với header `User-Agent: IceElse-Private/1.0`).
     4. **Tự động đệm MP3 Mỹ về R2 (`user-media/audio/<lemmaSlug>-us.mp3`)** ngay lúc `capture`/`enrich` để phát cùng origin `/api/vocab/media/audio/<lemmaSlug>-us.mp3` (sạch CSP, giữ mượt Audio Walk trên iOS — `BV-22`).
     5. Nếu không có MP3 nguồn nào → client dùng giọng máy `speechSynthesis` (`en-US`) có nhãn `"Giọng máy đọc tạm"`, **cấm** dùng cho `listen_spell`.
   - **Collocations & Đồng nghĩa:** `https://api.datamuse.com/words?rel_jjb=<w>&max=8` (và `rel_jja`, `rel_syn`, `rel_trg`). Truyền header/query `env.DATAMUSE_API_KEY` nếu có (chuẩn bị hạn bắt buộc **01/02/2027**).
   - **Dịch đa nghĩa tức thì (`Google Translate gtx`):**
     - Endpoint: `https://translate.googleapis.com/translate_a/single?client=gtx&dj=1&sl=en&tl=vi&dt=t&dt=bd&dt=md&dt=ex&dt=rm&q=<encoded>`
     - **Bắt buộc `dj=1&sl=en`:** trả JSON có tên trường (`sentences[]`, `dict[]`, `definitions[]`, `examples[]`), bỏ hoàn toàn parser dò vị trí mảng; kiểm tra kết quả `trans.trim().toLowerCase() !== q.trim().toLowerCase()` (`C-VS-18`).
     - Trên Chrome Extension: gọi bằng IP máy Bang qua **token bucket `≤ 1 req / 300 ms`** + **circuit breaker 10 phút sau 2 lần liên tiếp gặp `429`** (`BV-16`). Khi `gtx` lỗi hoặc mất mạng → chuyển sang **Chrome Translator API** (`window.Translator`, hỗ trợ `vi` từ Chrome 138+, **CHỈ gọi ở `popup.html` / `sidepanel.html` / `content.ts`, CẤM gọi trong MV3 SW hay Web Worker** — `BV-23`).
     - **BỎ HOÀN TOÀN MyMemory API** (test thực tế dịch `"river bank" → "Sông Bờ"`).

#### Pha 2 — Phân Giải Ngữ Cảnh AI (`< 1.5s`, `functions/api/_lib/contextTranslator.ts`)
1. Chỉ kích hoạt khi có `sourceSentence` (đã cắt `≤ 300` ký tự) HOẶC từ có `≥ 2` nghĩa.
2. Tra trước **`context_cache (lemma, sentence_hash)`** (TTL 30 ngày, `sentence_hash = computeChecksum(normalizeSentence(sourceSentence))`).
3. **Ràng buộc prompt sắt (`C-VS-01`):** Đưa danh sách `senses[]` đánh số `0..N-1` từ Pha 1 vào prompt. Yêu cầu model **CHỈ chọn `matchedSenseIndex`** (`integer | null`), chấm `confidence` (`"high" | "medium" | "low"`), dịch câu nguồn `sourceSentenceVi` (`≤ 25` từ), viết `whyInContextVi` (`≤ 15` từ), **TUYỆT ĐỐI KHÔNG tự bịa nghĩa hay slug mới**.
4. **Chuỗi xoay vòng 3 nhà cung cấp Free Tier (timeout cứng `AbortSignal.timeout(4000)` + Zod `safeParse`):**
   - **Ưu tiên #1 — Cloudflare Workers AI (`env.AI`, 0 key ngoài, trần `800 lượt/ngày` trong `daily_quotas`):**
     - Model chính: **`@cf/qwen/qwen3-30b-a3b-fp8`** (~6.2 neurons/lượt khi tắt thinking).
     - **BẮT BUỘC truyền đúng thông số (`BV-25`):**
       ```ts
       await env.AI.run('@cf/qwen/qwen3-30b-a3b-fp8', {
         messages: [
           { role: 'system', content: SYSTEM_PROMPT },
           { role: 'user', content: userPrompt },
         ],
         chat_template_kwargs: { enable_thinking: false },
         temperature: 0.1,
         max_tokens: 240,
         response_format: {
           type: 'json_schema',
           json_schema: BARE_DISAMBIGUATION_SCHEMA, // schema trần: { type: 'object', properties: ..., required: ... }
         },
       });
       ```
     - **BẮT BUỘC đọc fallback `reasoning_content` (`BV-25`):**
       ```ts
       const raw =
         res?.choices?.[0]?.message?.content ??
         res?.choices?.[0]?.message?.reasoning_content ??
         (typeof res?.response === 'string' ? res.response : JSON.stringify(res?.response ?? ''));
       ```
     - Model dự phòng Workers AI nếu Qwen3 lỗi: `@cf/meta/llama-3.1-8b-instruct-fp8-fast`.
   - **Ưu tiên #2 — Groq Free Tier (`env.GROQ_API_KEY`):**
     - `env.GROQ_MODEL || 'openai/gpt-oss-20b'` (production ổn định), fallback `'qwen/qwen3.8-27b'` (`response_format: { type: 'json_object' }`). **Cấm hard-code `llama-3.3-70b-versatile`** (đã rời Free Plan 08/2026).
   - **Ưu tiên #3 — Google Gemini Free Tier (`env.GEMINI_API_KEY`):**
     - `env.GEMINI_MODEL || 'gemini-3.0-flash-lite'` (không dùng `2.5-flash` sắp ngừng 01/12/2026). Hạ xuống #3 vì Free Tier có thể dùng prompt cải tiến mô hình (`C-VS-05` — phải ghi minh bạch trong Cài đặt).
   - **Fallback cuối 0-AI:** Trả nguyên `senses[]` của Pha 1 với `disambiguation: { mode: 'ambiguous_multi', confidence: 'low', matchedSenseIndex: null }` — không bao giờ throw `500`.

### 3.3 Bảng 9 Pages Functions Endpoints (`functions/api/`)
| Endpoint | Auth | Nhiệm vụ chính |
|---|---|---|
| `POST /api/ext/lookup` | `verifyExtAuth` | Gọi Phễu 2 pha (`ContextualLookupRequest → ContextualLookupResponse`). |
| `POST /api/ext/capture` | `verifyExtAuth` | Nhận `CapturePayload`, idempotent theo `id` (nếu đã có thì tăng `encounterCount` & đẩy lên đầu Inbox!), cấp `server_seq`, đệm MP3 Mỹ về R2. |
| `GET /api/ext/recent` | `verifyExtAuth` | Trả 15 từ gần nhất cho Side Panel (`ORDER BY updated_at DESC LIMIT 15`). |
| `GET /api/ext/lemmas` | `verifyExtAuth` | Trả mảng gọn `{ lemma, id, status, meaningVi, ipaUs }[]` của từ `active` (`stability < 21d`, `< 50 KB`) cho Web Highlighter (`V4`). |
| `POST /api/vocab/lookup` | Web Access | Phễu 2 pha cho `Ctrl+K` và `/vocab` trên web. |
| `POST /api/vocab/enrich` | Web Access | Làm giàu lại các từ bị lưu tạm offline (`enrichStatus === 'pending' | 'partial'`), đệm audio R2. |
| `POST /api/vocab/image` | Web Access | Mốc I: `action: 'upload'` (nhận WebP/JPEG `≤ 150 KB`, kiểm magic bytes `RIFF..WEBP` / `FFD8FF`, lưu R2 `user-media/img/<id>.webp`) & `'delete'`. Mốc III (`V5`): thêm `'search'` (Pexels/Wikimedia), `'select'` (tải thẳng cỡ nhỏ `≤ 150 KB` không dùng `<canvas>` — `BV-14`), `'generate'` (`@cf/black-forest-labs/flux-1-schnell` trần cứng `15/ngày` trong `daily_quotas`). |
| `GET /api/vocab/media/[[path]]` | Web Access | Proxy đọc `user-media/*` từ `env.VAULT_BUCKET`, hỗ trợ **`Range 206`** cho iOS Safari — tái dụng `parseRangeHeader`, `sanitizeVaultKey`, `resolveContentType` từ `functions/vault/[[path]].ts`. |
| `POST /api/vocab/sync` | Web Access | Đồng bộ delta 2 chiều bằng `sinceSeq` (`server_seq`), trả `latestSeq`, `vocabChanges`, `cardChanges`. |

---

## 4. Học & Ôn Hợp Nhất Trên 1 Lõi FSRS-6 (`ts-fsrs@6.0.0`)

### 4.1 Đường Ray 1 Nút Chính (`Ôn ngay`) & Van Tự Co Đồng Bộ `queue.ts` (`queuePersonal.ts`)
1. **Phễu Hộp chờ (`status: 'inbox' | 'snoozed'`):**
   - Lưu từ Web/Extension mặc định vào `status: 'inbox'` (**lưu ≠ học**).
   - Quá **30 ngày** chưa bấm `Học` → `snoozeExpiredInbox()` tự chuyển `status: 'snoozed'` (*Để sau*, không xóa).
   - Khi Bang tra hoặc bấm lưu lại 1 từ đã nằm ở `inbox` hoặc `snoozed` → tăng `encounterCount += 1`, chuyển lại `inbox` và cập nhật `updatedAt` để **tự nhảy lên đầu danh sách**.
2. **Van tự co đồng bộ 100% `src/core/srs/queue.ts` (`C-VS-06`):**
   - Hạn mức cơ bản: khởi đầu **8 thẻ mới/ngày** (Bang chỉnh tối đa **15** trong `db.kv['vocab_new_limit']`).
   - **Tự hạ còn 3/ngày** khi `duePersonal > 40` HOẶC `retention7d < 0.80`.
   - **Tự dừng về 0 ("Chế độ trả nợ")** khi `isRecoveryRoundEligible` trong `queue.ts:114-125` kích hoạt (`dueTotal > 80`, HOẶC `absenceDays >= 3 && dueTotal > 50`, HOẶC `dueTotal > 150`).
   - Luôn hiển thị minh bạch trên đầu Hộp chờ bằng câu: *"Hôm nay nhận thêm N từ nữa"* (hoặc *"Hôm nay đủ 15 từ rồi, mai nhận tiếp nha"*).
3. **Tinkham Guard (`queuePersonal.ts`):** Khi chọn thẻ `State.New` vào hàng đợi, kiểm tra `synonyms[]`/`confusables[]` với các thẻ `State.New` đã mở trong **2 ngày gần nhất**; nếu trùng cặp đồng nghĩa → lùi sang lượt sau (giãn ≥ 2 ngày).
4. **Thẻ lật chủ động & Tiến hóa bậc thẻ (`/vocab/study`):**
   - Bậc tiến hóa theo độ bền: `recog` (`DR = 0.88`) → `recall_cloze` (`stability ≥ 3d`) → `listen_spell` (`≥ 10d`, **CHỈ khi có MP3 thật**, cấm `speechSynthesis` — `BV-06`) → `use` (`≥ 14d`, `DR = 0.91`).
   - **Mặt trước:** Từ/cụm (`--font-display` 36/40 px) + loại từ + nút loa Mỹ (`44×44 px`). **Câu nguồn ẩn sau nút `Xem câu gốc`** (ô chứa giữ sẵn `min-height: 72px` chống nhảy layout). **Cấm click-to-flip trên vùng chữ** để bôi đen copy tự do! Chỉ nút `Hiện đáp án` (`56 px`, vùng ngón cái) hoặc phím `Space` mới mở mặt sau.
   - **Chuyển thẻ:** Trượt trái 14 px + mờ 120 ms → `lexi-card-in` 180 ms (không lật 3D).
   - **4 nút chấm vùng ngón cái (`79×56 px` trên 375 px, dính đáy `safe-area-inset-bottom`):**
     - **`Chưa nhớ`** (viền `--color-wrong`) · **`Hơi khó`** (viền `--color-border`) · **`Nhớ rồi`** (**nút duy nhất có nền đặc `--color-vocab`**, chữ `--color-on-accent`) · **`Dễ ợt`** (viền `--color-border`).
     - Hiện số ngày xem trước (`10 phút / 2 ngày / 5 ngày / 12 ngày`) từ `previewCardRatings()`.
     - Phím: `Space` hiện đáp án · `1 2 3 4` chấm · `A` đọc Mỹ · `Esc` thoát (hỏi xác nhận nếu đã chấm `≥ 1` thẻ).
     - Âm thanh: chỉ phát `flip` khi hiện đáp án và `tap` khi chấm (**KHÔNG** phát `correct`/`wrong`).
     - **KHÔNG** chia sẻ component 4 nút tự chấm này với `V1DailyRun` (V1 là quiz/gõ `autoRate`).
   - **Giải cứu từ cứng đầu (`lapses ≥ 3`, `RescueSheet.tsx`):** Khi chấm `Chưa nhớ` trên thẻ có `lapses ≥ 3`, mở tấm trượt đáy tối đa `60dvh` *"Từ này cứng đầu ghê"* gồm 4 neo (rút gọn nghĩa / viết mẹo nhớ / dán `Ctrl+V` hoặc vẽ ảnh ở Mốc III / tách cặp dễ nhầm) + nút `Để lần sau` không ép buộc; nâng `desiredRetention = 0.92`.

### 4.2 Ngăn `Phòng tập` — 1 Gợi Ý Dữ Liệu Thật + 6 Chế Độ Gom 3 Mục Đích (`/vocab/gym/:mode`)
> **Bỏ hoàn toàn chữ `"10 phương pháp"` và `"Phòng Tập Chuyên Sâu"` khỏi giao diện (`C-VS-12`).** Chế độ chưa đủ thẻ vẫn hiện cuối danh sách (chữ `text-faint`, ghi rõ thiếu bao nhiêu thẻ, **không dùng ổ khóa**).

- **1 Thẻ gợi ý trên cùng (`Hợp với hôm nay`):** Thứ tự ưu tiên cố định & mô tả **bắt buộc dùng TỪ THẬT trong kho của Bang** (vd *"mitigate hay alleviate? Có 4 cặp đang dễ lẫn nè"*):
  1. Có `≥ 3` cặp dễ lẫn đã đạt `stability ≥ 21d` → *Đấu cặp gần nghĩa*
  2. Có `≥ 5` từ chưa dùng trong bài viết (`usedInOutputCount === 0`) và đạt `≥ 2` lần đúng nhận diện → *Ghép từ viết đoạn*
  3. Có `≥ 10` thẻ đến hạn và đang trên thiết bị mobile/iPhone → *Nghe rảnh tay*
  4. Còn lại → *Ghép cụm từ*

| Nhóm mục đích | Tên hiển thị (UI sạch) | Mã | Cổng độ chín (`C-VS-10`) | Ghi FSRS (`C-VS-11`) | Cơ chế cốt lõi |
|---|---|---|---|---|---|
| **Nghe và phản xạ** | **Nghe rảnh tay** | `audio_walk` | Có `≥ 1` thẻ `active` | **KHÔNG** (chỉ tăng `exposures`) | Đọc từ Mỹ → ngưng 3s → đọc ví dụ → đọc nghĩa Việt. iOS phát nền/MediaSession CHỈ bằng `<audio>` thuần cho thẻ có MP3 thật (`BV-22`); thẻ giọng máy nhắc giữ sáng màn (`WakeLock`). |
| **Nghe và phản xạ** | **Phản xạ 60 giây** | `speed_60s` | **`stability ≥ 21 ngày`** *(có công tắc gộp thêm `vocab:* ≥ 21d`)* | **KHÔNG** (chỉ tăng `exposures`) | Nối nghĩa nhanh `< 2s/câu` trong 60s (Nation Fluency Strand). |
| **Dùng cho đúng** | **Ghép cụm từ** | `collocation` | Có collocations | Ghi `exposures` / tùy chọn ôn | Chọn động từ / tính từ đi đúng danh từ (`mitigate + adverse effects`), cảnh báo bẫy dịch Việt–Anh. |
| **Dùng cho đúng** | **Đấu cặp gần nghĩa** | `contrastive` | **`stability ≥ 21 ngày`** | Ghi FSRS bậc sản xuất | Phân biệt cặp từ gần nghĩa/dễ nhầm đã vững trong câu ngữ cảnh IELTS. |
| **Dùng cho đúng** | **Biến hình họ từ** | `word_family` | Có `wordFamily.length ≥ 2` | Ghi FSRS | Điền đúng dạng từ loại trong câu + hiển thị tách gốc Latin/Hy Lạp (`etymologyVi`). |
| **Viết ra** | **Ghép từ viết đoạn** | `story_weaver` | **`≥ 2` lần nhớ đúng** ở bậc nhận diện/cloze | Tăng `usedInOutputCount` + Mastery XP | Chọn 3–5 từ viết đoạn 40–80 từ → chạy `surfaceLint.ts` kiểm tại chỗ + nút chép gói góp ý 0đ dán sang chat AI. |

### 4.3 Cầu Nối Chính Xác Vào 18 Mode IceElse (`V1`, `N4`, `W1`, `App`)
1. **`V1 Daily Run` (`BV-10` — 4 file cần sửa đồng bộ ở `V1`):**
   - `src/games/v1-daily-run/extras.ts:471`: bổ sung nhánh nhận diện `itemId.startsWith('pvocab:')` khi `muted !== true`, tối đa 25% số thẻ của 1 ván.
   - `src/games/v1-daily-run/content.ts` & `engine.ts:981-1029`: truyền map `personalVocabById` riêng (**không** nhét vào `userItems` vì `UserItemKind` không có `'vocab'`); dựng mặt thẻ cho `pvocab:*` ưu tiên **`audioUsUrl`** (không ép `vocab.audio?.uk`); hạ `listen_spell` sang `recall_meaning` nếu không có MP3 thật.
   - **`src/games/v1-daily-run/V1DailyRun.tsx:856`:** Bắt buộc giữ nguyên URL bắt đầu bằng `/api/` hoặc `https?://` (**bỏ qua `resolveAssetUrl()`** vì `loaders.ts:40` cắt dấu `/` đầu rồi ghép `BASE_URL` làm hỏng `/api/vocab/media/*`!).
2. **`N4 Vườn Input` (`src/games/n4-input-garden/engine.ts:126-172`):** Truyền tùy chọn `personalVocab?: ReadonlyMap<string, PersonalVocabRecord>` vào `computeKnownWordCoverage()` → trong `extractCardKnownLemmas()`, khi `card.itemId.startsWith('pvocab:')`, tra `personalVocab.get(card.itemId)?.lemma` thay vì tách chuỗi thô theo dấu `_` (tránh dính `_<senseHash6>`).
3. **`W1 Essay Lab` (`V3`):** Hiện dải chip gợi ý 3–5 từ `priorityOutput` / vừa học từ `personalVocab`; khi người viết dùng đúng từ (khớp lemma) → tăng `usedInOutputCount`, thưởng XP **chỉ gộp vào `attempt.xp` đi qua `claimDailyMasteryXpInDb`** (`PROGRESS.md:17`, không ghi đúp trần `400 XP/ngày`).
4. **Thanh điều hướng & Hồ sơ (`BV-18`):**
   - Tạo `src/app/profileSubtabs.ts` làm nguồn duy nhất cho 4 subtab: `Thống kê (/stats)` · `Sổ từ (/vocab)` · `Thư viện (/library)` · `Hồ sơ Viết (/portfolio)`. Thay thế 3 bản sao ở `PlaceholderScreens.tsx:43`, `StatsScreen.tsx:229`, `PortfolioScreen.tsx:62`.
   - `src/app/App.tsx:118-139`: thêm `location.startsWith('/vocab/study') || location.startsWith('/vocab/gym/')` vào `isFullscreenRoute`; thêm `location.startsWith('/vocab')` vào nhánh `itemPath === '/stats'` của `isNavActive`. **Giữ nguyên 4 tab đáy!**

---

## 5. Đặc Tả Chrome Extension MV3 (`extensions/iceelse-clipper/` — Vite Nhẹ `< 75 KB`)

> **Cô lập 100% khỏi web chính (`BV-11`):** Có `package.json`, `tsconfig.json`, `vite.config.ts`, `manifest.json` riêng (KHÔNG dùng WXT; bundle tổng `< 75 KB`). Root `tsconfig.json` có `"exclude": ["src/legacy", "extensions"]`; `src/design/tokens.css` có `@source not "../../extensions"`.

### 5.1 Cấu Hình `manifest.json` Bắt Buộc
```json
{
  "manifest_version": 3,
  "name": "IceElse Clipper",
  "version": "1.0.0",
  "minimum_chrome_version": "116",
  "permissions": ["contextMenus", "storage", "alarms", "activeTab", "sidePanel"],
  "host_permissions": [
    "https://iceelse.pages.dev/*",
    "https://translate.googleapis.com/*"
  ],
  "background": { "service_worker": "background.js", "type": "module" },
  "action": { "default_title": "IceElse Clipper" },
  "side_panel": { "default_path": "sidepanel.html" },
  "commands": {
    "quick-lookup": { "suggested_key": { "default": "Alt+Q" }, "description": "Dịch nhanh theo câu" },
    "quick-save": { "suggested_key": { "default": "Alt+S" }, "description": "Lưu nhanh vào Hộp chờ" }
  },
  "content_scripts": [{
    "matches": ["http://*/*", "https://*/*"],
    "js": ["content.js"],
    "run_at": "document_idle"
  }],
  "web_accessible_resources": [{
    "resources": ["popup.html", "popup.js", "popup.css"],
    "matches": ["http://*/*", "https://*/*"],
    "use_dynamic_url": true
  }]
}
```

### 5.2 Kiến Trúc Thẻ Tra Popup `360 × 284 px` (`C-VS-17`, `C-VS-19`, `BV-27`)
- **Chống vỡ CSS & Host CSP:** `content.ts` tạo host `<div>` (`all: initial; position: fixed; z-index: 2147483647`), gắn **closed Shadow DOM (`mode: 'closed', delegatesFocus: true`)** chứa `<iframe src="${chrome.runtime.getURL('popup.html')}" credentialless>`. Nếu sau **`150 ms`** iframe chưa gửi tín hiệu `READY` (do trang đặt CSP `frame-src 'self'` hoặc `COEP: require-corp` — `BV-27`), tự động **fallback render UI inline trực tiếp trong closed Shadow DOM** với cùng bộ CSS!
- **Font & Giao diện:** Dùng font hệ thống `"Segoe UI", system-ui, sans-serif` (KHÔNG nạp Be Vietnam Pro vào trang ngoài). Màu nền tự theo `prefers-color-scheme` của máy (`#121829` tối / `#FFFFFF` sáng).
- **Chống nhảy layout (`CLS = 0`):**
  - Rộng cố định **`360 px`** (`calc(100vw - 32px)` nếu `< 392 px`); cao thu gọn cố định **`284 px`** (mở danh sách nghĩa tối đa `440 px`, neo ở mép gần vùng chọn nên đỉnh thẻ không dịch chuyển).
  - Hàng 1 (`28 px`): Từ chính `22 px` + từ loại + nút đóng `✕`.
  - Hàng 2 (`32 px`): `ipaUs` `15 px` + nút `[▶ Mỹ]` (`32×32` hình, `40 px` chạm) + nút chữ `[Anh]`.
  - **Ô NGHĨA cố định `44 px`** (`min-height: 44px`, `-webkit-line-clamp: 2`): Pha 1 hiện nghĩa phổ biến tạm màu `text-dim` + chấm 6 px *"Đang dò theo câu"* ngay góc phải (KHÔNG chèn thanh phụ!). Pha 2 về chỉ đổi tại chỗ trong đúng ô `44 px` + vẽ **vạch trái 3 px `--color-vocab` + `✓ Hợp câu`** (cùng nghĩa: 120 ms; khác nghĩa: mờ ra 80 ms / mờ vào 160 ms).
  - **Ô CÂU DỊCH cố định `36 px`** (`min-height: 36px`, 2 dòng).
  - **Hàng mở rộng `▸ N nghĩa khác` (`36 px`):** Luôn chứa đầy đủ nghĩa từ điển song song (`C-VS-13`), bấm mở cho chọn hoặc sửa nghĩa 1 chạm.
  - **Thanh hành động (`44 px`):** **1 nút chính duy nhất `Lưu lại` (`Alt S`)** (nền `--color-vocab`) + nút chữ phụ **`Học luôn`** + gợi ý `Esc để đóng`.
- **Luồng phím đầy đủ:** `Alt+Q` bật/tắt thẻ · `Alt+S` / `Enter` lưu (nếu Pha 2 chưa về thì lưu lạc quan nghĩa Pha 1 rồi tự cập nhật ngầm nếu Pha 2 về khớp hơn + toast *"Đổi sang nghĩa hợp câu hơn · Hoàn tác"*) · `↑↓` mở/duyệt danh sách nghĩa · `Space` đánh dấu/bỏ đánh dấu · `A` đọc Mỹ (`Shift+A` Anh) · `Tab` quay vòng trong thẻ · `Esc` đóng, trả focus và **giữ nguyên bôi đen để `Ctrl+C`**.
- **Toast lưu nhanh (`Alt+S` ngoài thẻ):** `320×48 px` góc phải dưới cách mép 16 px, vạch trái 3 px `--color-vocab`, chữ *"Lưu rồi nha · \<word\>"* + `Hoàn tác`, tự tắt sau 2s (rê chuột thì giữ).

### 5.3 Quyền Riêng Tư, Stateless MV3, YouTube & Highlighter (`C-VS-05`, `C-VS-14`, `BV-01..03`, `BV-17`, `BV-20`)
- **Rào riêng tư thực thi bằng code (`extractContext.ts`):**
  - Bỏ qua ngay khi `activeElement` hoặc `Selection.anchorNode` nằm trong `input`, `textarea`, `[contenteditable]`, `[type="password"]`, `[autocomplete*="cc-"]`.
  - Blocklist domain mặc định: `mail.google.com`, `*.bank*`, `accounts.*`, `chrome://*`, `chrome-extension://*` + danh sách trang Bang bấm tắt (`disabledHosts` trong `chrome.storage.local`).
  - Tách đúng **1 câu chứa từ** bằng `Intl.Segmenter('en', { granularity: 'sentence' })`, cắt cứng **`≤ 300` ký tự**.
- **Stateless MV3 + Offline Queue (`background.ts`, `offlineQueue.ts`):**
  - Mọi yêu cầu mạng sang `/api/ext/*` đi qua Background SW (`redirect: 'manual'`); bắt `status === 0 | 302 | type === 'opaqueredirect'` hoặc `content-type` không phải JSON → báo lỗi phiên đăng nhập & giữ mục trong `chrome.storage.local` (tối đa 500 mục, kèm `clientId` UUID).
  - Tái tạo `chrome.alarms.create('flush-queue', { periodInMinutes: 1 })` mỗi lần SW khởi động (không giữ state/queue trong RAM SW — `BV-03`).
  - `content.ts` bọc `chrome.runtime.sendMessage` trong `try/catch` phát hiện `Extension context invalidated` để tự gỡ listener cũ & nhắc tải lại nhẹ nhàng.
  - Mở Side Panel (`V4`): gọi **`chrome.sidePanel.open({ tabId })` NGAY DÒNG ĐẦU** của listener không đứng sau bất kỳ `await` nào (`BV-17`).
- **YouTube (`V4`):** Trên `youtube.com/watch*`, đọc text từ `.ytp-caption-segment` và `Math.floor(document.querySelector('video')?.currentTime ?? 0)` tạo URL `https://youtu.be/<videoId>?t=<sec>`.
- **Web Re-encounter Highlighter (`V4`, mặc định TẮT, bật 1 click):**
  - Đồng bộ `GET /api/ext/lemmas` (`< 50 KB`, chỉ từ `active` có `stability < 21d`) về `chrome.storage.local`.
  - Duyệt bằng `TreeWalker(document.body, NodeFilter.SHOW_TEXT)` (`< 8 ms`), bỏ qua `SCRIPT/STYLE/CODE/PRE/INPUT/TEXTAREA/[contenteditable]`.
  - Lemma hóa nhanh (`-s/-es/-ed/-ing` + bảng ~150 động từ bất quy tắc thông dụng).
  - Tô bằng **`CSS.highlights`** (1 `Highlight` mỗi trạng thái), CSS **`text-decoration: underline dotted 1px; opacity: 0.5`** (TUYỆT ĐỐI không tô nền đậm).
  - Debounce `MutationObserver` `250 ms` + lọc sạch `Range` có `!range.startContainer.isConnected`.
  - Hover/click tra nghĩa dùng **`document.caretPositionFromPoint(x, y)`** (fallback `document.caretRangeFromPoint(x, y)` cho Chrome < 128).

---

## 6. Bảng Nguyên Văn 24 Chuỗi Giao Diện `tuoi-teen` & 8 Trạng Thái UI

> **Quy tắc `qa:jargon` (`INV-VS-14`):** CẤM lộ `API`, `D1`, `R2`, `MCP`, `IndexedDB`, `OAuth`, `Leech`, `FSRS`, `Concreteness`, `Service Token`, `Workers AI`, `Shadow DOM`, `sync`, `enrich`, `quota`, `"10 phương pháp"`, `"Phòng Tập Chuyên Sâu"` ra bất kỳ chuỗi hiển thị nào trên Web lẫn Extension! (Giữ **KHÔNG** cấm `"offline"` để không gãy `V1DailyRun.tsx:846` & `e2e/offline.spec.ts:159`.)

| # | Vị trí | Chuỗi tiếng Việt chuẩn bắt buộc |
|---|---|---|
| 1 | Nhãn nghĩa hợp câu | `✓ Hợp câu` (hoặc `Hợp câu này`) |
| 2 | Đang chờ pha 2 (trong ô NGHĨA 44px) | `Đang dò theo câu` |
| 3 | Pha 2 không chắc / hết lượt AI | `Chưa dò được theo câu, chọn giúp nha` |
| 4 | Hàng mở rộng nghĩa từ điển | `N nghĩa khác` |
| 5 | Nút chính thẻ tra | `Lưu lại` |
| 6 | Nút chữ phụ thẻ tra | `Học luôn` |
| 7 | Toast lưu xong (`Alt+S`) | `Lưu rồi nha · <term>` |
| 8 | Từ đã có cùng nghĩa | `Có trong sổ rồi` *(phụ: `Gặp lại lần N`)* |
| 9 | Mất mạng khi tra | `Mất mạng rồi, lưu tạm trước nha` |
| 10 | Hết phiên Access (`302/403`) | `Hết phiên rồi, mở IceElse đăng nhập lại nha` |
| 11 | Sai mã kết nối (`401`) | `Mã kết nối chưa khớp, dán lại nha` |
| 12 | Hàng chờ đầy (`500` mục) | `Từ chờ gửi nhiều quá, mở mạng giúp mình nha` |
| 13 | Tên khu lưu mới | `Hộp chờ` *(và khu `Để sau` cho từ quá 30 ngày)* |
| 14 | Dòng van tải trong ngày | `Hôm nay nhận thêm N từ nữa` |
| 15 | Hết lượt nhận ngày | `Hôm nay đủ 15 từ rồi, mai nhận tiếp nha` |
| 16 | Nút ôn chính `/vocab` | `Ôn ngay · N thẻ` |
| 17 | 4 nút chấm Flashcard | `Chưa nhớ` · `Hơi khó` · `Nhớ rồi` · `Dễ ợt` |
| 18 | Bỏ qua từ đã biết ngày 0 | `Biết rồi, bỏ qua` |
| 19 | Giải cứu từ quên ≥ 3 lần | `Từ này cứng đầu ghê` *(nút: `Thêm mẹo nhớ`)* |
| 20 | Vẽ ảnh gợi nhớ (Mốc III) | `Vẽ ảnh gợi nhớ · còn N lượt` |
| 21 | Hết lượt vẽ ảnh ngày | `Hết lượt vẽ hôm nay rồi, dán ảnh vô cũng được nha` |
| 22 | Giọng máy tổng hợp `en-US` | `Giọng máy đọc tạm` |
| 23 | Hộp chờ trống | `Chưa có từ nào hết trơn. Tra thử một từ nha` |
| 24 | Ôn xong hết phiên | `Xong hết rồi đó ✨` |

### Đủ 8 Trạng Thái UI Bắt Buộc Kiểm E2E
1. **Trống:** Hiện câu #23 + ô tra focus sẵn + 3 bước cài tiện ích đánh số.
2. **Tải lần đầu:** Nạp Dexie `< 30 ms` hiện ngay (không loé `<Skeleton />` nếu `< 150 ms`); Extension giữ khung 284 px 2 nhịp.
3. **Đang dịch 2 pha:** Pha 1 `< 300 ms`, chấm 6 px *"Đang dò theo câu"* trong ô `44 px`, Pha 2 đổi tại chỗ **`CLS = 0.00`**.
4. **Thành công:** Chấm thẻ `< 16 ms`, chỉ `Nhớ rồi` nền đặc `--color-vocab`, Recap cuối phiên + Mastery XP; Extension toast 2s + nút `Lưu rồi ✓`.
5. **Lỗi mạng / 302 / 401 / Hết AI:** Phân biệt đủ 3 dòng lỗi 13 px (#9, #10, #11) + fallback nghĩa từ điển (#3) sửa 1 chạm.
6. **Ngoại tuyến:** Web ôn offline 100% từ Dexie + Vault; Extension `Alt+S` lưu tạm vào `chrome.storage.local`, `Alt+Q` fallback Chrome Translator API on-device.
7. **Đầy bộ nhớ / Hết lượt:** Banner dọn cache chung `App.tsx` khi `≥ 80%`; dòng van #15; hết lượt vẽ ảnh #21; hàng chờ đầy #12.
8. **Mobile `360/375/390px` & Bàn phím iOS:** 4 nút chấm `79×56 px` dính đáy `safe-area-inset-bottom`, `0 px` tràn ngang ở `360/375/390/1280`, Cloze / Story Weaver dùng `100dvh` + `visualViewport`, ô nhập `≥ 16 px` chống auto-zoom iOS.
