# 01 · SPEC & KIẾN TRÚC — IceElse Vocab Studio & Chrome Clipper (Bản Toàn Diện v2)

> **Nguồn sự thật sản phẩm & kiến trúc** cho phân hệ Dịch Tức Thì – Lưu Đa Ngữ Cảnh – Làm Giàu 0 Đồng – Học Từ Vựng Đa Phương Pháp (`Ôn ngay` + `Phòng tập` 6 chế độ) trên **`D:\English` (IceElse · `iceelse.pages.dev`)**. <!-- peer-R2 -->
> Khi có xung đột với `D:\EnglishVaultWeb` (Vocabloom thử nghiệm cũ), tài liệu này và `DECISIONS.md` (`D-VS-01..07`) của `D:\English` thắng tuyệt đối.

---

## 1. Mục Tiêu, Không Làm & Phản-Mục-Tiêu

### 1.1 Mục tiêu & Luồng trải nghiệm cốt lõi
- **Người dùng duy nhất:** **Bang** (IELTS Academic 6.0 → 8.0+, chạy riêng tư sau Cloudflare Pages + D1 + R2 + Zero Trust Access, **0 đồng**, không phụ thuộc Read Frog).
- **Trải nghiệm khép kín 4 nhịp:**
  1. **Gặp từ & Dịch ngay (Chrome PC / Web `Ctrl+K`):** Bôi đen từ/cụm đang đọc trên báo/YouTube → hiện thẻ gọn cố định 284 px trong `< 300 ms`: **nghĩa từ điển song song + nghĩa đúng trong câu ngữ cảnh đó** (hoặc **nhiều nghĩa phân theo ngữ cảnh** nếu không lọc chắc được / tra từ đơn) + **phiên âm Mỹ (`/ˈmɪt̬.ə.ɡeɪt/`)** + **audio giọng Mỹ** + **ví dụ** + **sửa 1 chạm** (`C-VS-13`, `C-VS-19`). <!-- peer-R2 -->
  2. **Lưu 1 chạm không đứt mạch:** Bấm **`Lưu lại`** (hoặc `Alt+S`) lưu trong `< 300 ms` vào **Hộp chờ** kèm câu nguồn + URL/timestamp YouTube, không đè mất nghĩa cũ nếu từ có nhiều nghĩa (`C-VS-01`, `C-VS-19`). <!-- peer-R2 -->
  3. **Học & Ôn hợp nhất trên 1 lõi FSRS-6 (`ts-fsrs@6.0.0` ghim cứng):** Duyệt nhanh Hộp chờ (có cái van lộ mặt chữ + tự đẩy từ quá 30 ngày xuống *Để sau*) → **1 nút chính `Ôn ngay`** tự điều phối bậc thẻ theo độ chín + **Phòng tập 6 chế độ gom 3 mục đích** (Audio Walk, Phản xạ 60s, Ghép cụm từ, Đấu cặp gần nghĩa, Biến hình họ từ, Ghép từ viết đoạn) + Giải cứu *"Từ này cứng đầu ghê"*. <!-- peer-R2 -->
  4. **Áp dụng vào đầu ra thật:** Từ vừa học tự xuất hiện gợi ý trong `W1 Essay Lab`, trộn tùy chọn vào `V1 Daily Run`, nâng `Known-Word Meter` của `N4 Vườn Input` và gạch chân chấm mảnh khi Bang gặp lại từ đang học lúc lướt web bằng Chrome! <!-- peer-R2 -->

### 1.2 Không làm (Non-Goals)
- **Không** tích hợp Read Frog MCP, AnkiConnect hay dịch vụ trả phí/đòi thẻ tín dụng; **không** dùng MyMemory (`"river bank" → "Sông Bờ"`). <!-- peer-R2 -->
- **Không** dịch song ngữ toàn bộ bài báo dài hàng nghìn chữ trong Extension (giữ Extension siêu gọn, chỉ gửi **1 câu ≤ 300 ký tự** chứa từ). <!-- peer-R2 -->
- **Không** tự sinh/gắn ảnh tràn lan cho từ lúc lưu (ảnh mặc định tắt, Mốc I giữ dán `Ctrl+V`; Pexels/FLUX.1 dời xuống Mốc III tùy chọn & Giải cứu — `C-VS-07`, `C-VS-15`). <!-- peer-R2 -->
- **Không** tạo hệ SRS hay hệ XP thứ hai tách khỏi IceElse (`ts-fsrs@6.0.0`, `db.cards`, Mastery XP), và **không** nâng ngầm lên FSRS-7 (`DefaultScheduler`) qua `^6.0.0` (`C-VS-16`). <!-- peer-R2 -->

### 1.3 Phản-Mục-Tiêu (Anti-Goals — Code chạy vẫn coi là HỎNG nếu…)
1. **HỎNG** nếu dịch 1 từ đa nghĩa trong câu (vd *sanction* trong *"impose economic sanctions"* vs *"the council sanctioned the plan"*) mà trả nghĩa sai ngữ cảnh, không đạt `GV-ACC ≥ 90%`, không hiện song song nghĩa từ điển, hoặc ghi đè mất nghĩa trước đó Bang đã lưu. <!-- peer-R2 -->
2. **HỎNG** nếu bấm lưu trên Extension bị lỗi câm `302` Cloudflare Access, mất từ khi mất mạng, mất từ khi Chrome tắt Service Worker sau 30 giây, hoặc gửi nhầm nội dung trong `<input>` / trang email / ngân hàng (`C-VS-05`). <!-- peer-R2 -->
3. **HỎNG** nếu từ lưu trên Chrome PC không tự hiện trên iPhone PWA, hoặc đồng bộ 2 máy làm mất bản ghi vì lệch đồng hồ (`BV-15`) hay lùi tiến độ ôn FSRS (`reps`).
4. **HỎNG** nếu mặt thẻ Flashcard bị lật nhầm khi bôi đen copy chữ, phô sẵn câu ngữ cảnh ở mặt trước gây thuộc vẹt, hoặc thẻ tra nhảy bố cục (`CLS > 0`) khi Pha 2 trả kết quả. <!-- peer-R2 -->
5. **HỎNG** nếu làm vỡ bất kỳ cổng G7 nào đang xanh của IceElse (`Precache > 1500 KiB`, `JS #/ > 250 KB gz`, `INP > 200 ms`, `qa:jargon > 0`, `qa:colors > 0`, tràn ngang mobile `> 0 px`, hoặc hỏng 17 bộ E2E hiện có).

---

## 2. Phản Biện Ý Gốc (`/brainstorm` §3 — Bắt Buộc)

| Điểm trong ý gốc của Bang | Vấn đề (bẫy UX / kỹ thuật / dữ liệu / sư phạm) | Bằng chứng (file:dòng, số đo, nguồn) | Hậu quả nếu làm nguyên văn | Đề xuất nâng cấp |
|---|---|---|---|---|
| **1. "Dịch miễn phí trực tiếp ngay lập tức theo đúng context (hoặc nhiều context nếu không lọc được)"** | (a) Dịch từ điển cổ điển (`dictionaryapi.dev`) không lọc được nghĩa theo câu; (b) `gtx` từ Pages Function chung egress IP dễ `429` (`BV-16`), và dùng chung `dict_cache (lemma)` cho kết quả ngữ cảnh sẽ rò nghĩa câu 1 sang câu 2 (`C-VS-02`); (c) LLM tự đặt `senseSlug` làm trùng thẻ (`C-VS-01`). | `01-SPEC`, `02-CLAUDE-GITHUB.md`, kiểm chứng Workers AI (`4.6k in / 30.5k out` neurons/1M token), Groq, Gemini, Chrome Translator API. | Quay vòng chờ lâu, `429`, dịch sai ngữ cảnh hoặc sinh 2 thẻ trùng nghĩa phá FSRS. | **Phễu 2 Pha Tách Cache:** Pha 1 (`Vault 16.5k` → `Google gtx dj=1&sl=en` có token bucket + circuit breaker → `Chrome Translator API` trên popup/sidepanel/content) dựng sẵn kho nghĩa cố định; Pha 2 (`Workers AI qwen3-30b-a3b-fp8` thinking off → `Groq gpt-oss-20b / qwen3.8-27b` → `Gemini Flash-Lite`) **chỉ chọn `matchedSenseIndex`**, cache riêng vào `context_cache (lemma, sentence_hash)` và luôn hiện song song nghĩa từ điển (`C-VS-01..03`, `C-VS-13`, `C-VS-18`). <!-- peer-R2 --> |
| **2. "Phiên âm Mỹ, ví dụ, hình ảnh lúc lưu từ thì chọn như nào?"** | (a) Kho core cũ ưu tiên `ipa.uk`; (b) Pages Function không có `<canvas>` (`BV-14`); (c) Meta-analysis cho thấy ảnh trên thẻ chỉ lợi ngắn hạn và gần như mất ở bài kiểm trễ, còn gloss L1 đơn kênh thắng đa kênh (`01-CLAUDE-...` §C1). | `src/core/content/schemas.ts:115`, `Zhang et al. 2025`, `Mahdi et al. 2024`, `BV-14`, `C-VS-07`, `C-VS-15`. | Hiển thị nhầm IPA Anh, vỡ server khi resize ảnh, tốn quota/UI chọn ảnh ít hiệu quả cho từ C1 trừu tượng. | **Ưu tiên `ipaUs` + audio Mỹ** (`Vault` → `MW_API_KEY` tùy chọn nếu có key → `dictionaryapi.dev` timeout `1.5s` / `Wiktionary` → giọng máy `en-US` có nhãn; giữ UK phụ). **Ảnh mặc định tắt:** Mốc I giữ dán `Ctrl+V` (nén client WebP `≤ 80 KB`, giá trị nhớ sự kiện cao nhất); Pexels/Wikimedia & `flux-1-schnell` dời xuống Mốc III tùy chọn & Giải cứu từ cứng đầu (`C-VS-07`, `C-VS-15`). <!-- peer-R2 --> |
| **3. "Học nhiều phương pháp từ vựng tốt nhất hợp nhất lại"** | Nhồi 10 nút chế độ lên màn gây rối kiểu LingQ/eJOY; đưa `Contrastive Duel` / `Story Weaver` / `Speed 60s` cho từ mới là **phản tác dụng** (Tinkham 1997, Barcroft 2004, Nation 2007); cho Audio Walk/Speed ghi điểm FSRS làm hỏng lịch ôn (`C-VS-10..12`). | `db.ts:235`, `queue.ts`, `01-CLAUDE-DOI-THU-MXH-KHOA-HOC.md` §C1–C3, `C-VS-10..12`. | Ngợp chế độ, nhiễu từ đồng nghĩa mới, ức chế nhớ dạng từ, hỏng lịch FSRS. | **1 Lõi FSRS-6 (`ts-fsrs@6.0.0` ghim cứng) + 1 nút chính `Ôn ngay` + `Phòng tập` 6 chế độ gom 3 mục đích** (bỏ chữ "10 phương pháp"). Siết **cổng độ chín**: `Contrastive` & `Speed` chỉ lấy `stability ≥ 21 ngày`; `Story Weaver` chỉ lấy thẻ đúng nhận diện `≥ 2` lần; `Audio Walk` & `Speed` chỉ ghi `exposures` không ghi FSRS (`C-VS-10..12`, `C-VS-16`). <!-- peer-R2 --> |
| **4. "Viết Chrome Extension riêng lưu từ vào web mình"** | `iceelse.pages.dev` khóa sau Zero Trust (`BV-19`); MV3 SW chết sau 30s (`Yomitan #922`); CSS trang lạ phá popup & host CSP chặn `fetch`; `sidePanel.open()` mất gesture nếu có `await` (`BV-17`); thiếu rào riêng tư form/email/ngân hàng (`C-VS-05`). | `wrangler.toml`, `02-CLAUDE-GITHUB.md`, `BV-01..03`, `BV-15`, `BV-17`, `BV-19`, `C-VS-05`, `C-VS-17`. | Extension lỗi câm 302, chết context, vỡ giao diện trang báo hoặc rò dữ liệu nhạy cảm. | **D1 (`server_seq`) + `Service Auth` + Extension MV3 stateless (Vite nhẹ):** popup là `<iframe>` trong **closed Shadow DOM** (font hệ thống, cao cố định 284 px, fallback inline Shadow DOM nếu host CSP chặn), tự phục hồi `Extension context invalidated`, `chrome.storage.local` + tái tạo `chrome.alarms`, bỏ qua input/password & blocklist domain mặc định (`C-VS-05`, `C-VS-17`, `C-VS-19`). <!-- peer-R2 --> |
| **5. "Lưu từ dễ dàng khi đọc web"** | Lưu 1 click quá dễ gây *Collector's Fallacy* & núi backlog làm người học bỏ app (#1 trên HN/Anki/WaniKani); lưu 30 từ/ngày, học 15 → Inbox phình vô hạn (`C-VS-06`). | `01-CLAUDE-DOI-THU-MXH-KHOA-HOC.md` §B, `queue.ts:8-125`, `C-VS-06`. | Đẻ núi nợ đỏ → bỏ học, hoặc mất nghĩa cũ của từ đa nghĩa. | **Lưu ≠ học:** Hộp chờ duyệt nhanh (`Học / Để sau / Bỏ`), quá 30 ngày tự xếp xuống *Để sau*, tra lại tự nhảy lên đầu; **Van tự co** khởi đầu `8`/trần `15` thẻ/ngày (lộ bằng chữ + đồng bộ `queue.ts`); **Khóa xác định `pvocab:<lemmaSlug>_<senseHash6>`** (`C-VS-01`, `C-VS-06`). <!-- peer-R2 --> |
| **6. Thêm phân hệ lớn vào IceElse đã chốt G7 (`9.35/10`)** | Precache PWA đã đạt `1312.82 / 1500 KiB` (chỉ dư `187 KiB`), `App.tsx` khóa 4 tab đáy, `PROFILE_SUBTABS` lặp ở 3 file, regex `qa:jargon` bỏ sót chữ kỹ thuật mới, **`V1DailyRun` (`engine.ts:988` & `extras.ts:478`) khóa cứng `vocab:` + `audio.uk`**, và `vitest.config.ts` chưa quét `functions/`. | `PROGRESS.md:10`, `vite.config.ts:69-149`, `App.tsx:132`, `vitest.config.ts:26`, `v1-daily-run/engine.ts:981-1029`, `V1DailyRun.tsx:856`. | Nổ `size-budget`, vỡ E2E 4 tab, tab Hồ sơ không sáng ở `/vocab`, thẻ `pvocab:*` rơi `missing_item`, test `functions/` bị bỏ qua. | Lazy-load 100% `/vocab`, giữ 4 tab đáy, tách 1 `PROFILE_SUBTABS`, mở rộng `internal-jargon.mjs` ở `GV0` (giữ không cấm `offline`), thêm `functions/**/*.test.ts` vào `vitest.config.ts`, nối `V1` (`pvocab:*`, bypass `resolveAssetUrl` cho `/api/*`) & `N4`, và **chạy Vocab xong trước Atmosphere (`C-VS-09`)**. <!-- peer-R2 --> |

---

## 3. Đa Hướng Thiết Kế → Chấm Đa Chiều → Chốt (`/brainstorm` §4 — Bắt Buộc)

Trục chấm (1–5, 5 = tốt): **G** hiệu quả học từ vựng thực chất cho IELTS 6.0→8.0+ (×3) · **U** UI/UX đọc web dịch tức thì & ôn 1 tay iPhone 375/390px (×2) · **K** kiến trúc dữ liệu đa nghĩa, đồng bộ PC↔iPhone & độ bền schema (×2) · **H** hiệu năng, offline PWA, 0 đồng & bảo trì (×1) · **R** ít rủi ro lỗi/quota/đụng độ IceElse (×2).

| Hướng | Mô tả 1 câu | G (×3) | U (×2) | K (×2) | H (×1) | R (×2) | Tổng (/50) |
|---|---|---:|---:|---:|---:|---:|---:|
| **Hướng A — Local-Only Bridge (Không D1, Chỉ PC + Export JSON)** | Extension dịch trực tiếp bằng Google `client=gtx` + DictionaryAPI, lưu `chrome.storage.local` rồi đẩy vào IndexedDB IceElse qua `window.postMessage` khi mở web trên PC; đồng bộ iPhone bằng file backup tay. | 3 | 3 | 2 | **5** | **5** | **34 / 50** |
| **Hướng B — Kiến Trúc Hợp Nhất D1 + R2 + Phễu Dịch 2 Pha 0 Đồng + `Ôn ngay` & `Phòng tập` 6 Chế Độ *(Chốt)*** | Extension MV3 dịch ngữ cảnh tức thì (iframe trong closed Shadow DOM + Side Panel + YouTube + Highlighter mảnh) lưu 1 chạm qua `/api/ext/*` (Service Auth) vào D1 `server_seq` → Phễu miễn phí (`Vault` + `gtx dj=1` / `Translator API` + `Dict/MW US` + `Datamuse` + xoay vòng `WorkersAI Qwen / Groq / Gemini`) → Đồng bộ 2 chiều xuống Dexie v4 trên PC & iPhone PWA → Lõi `ts-fsrs@6.0.0` ghim cứng & nối thẳng `V1/W1/N4`. <!-- peer-R2 --> | **5** | **5** | **5** | 4 | 4 | **47 / 50** |
| **Hướng C — Web Độc Lập Thứ 2 (Tách Khỏi `D:\English`)** | Dựng 1 repo & domain Cloudflare Pages mới riêng cho Vocab Studio + Extension, hoàn toàn không chạm IceElse để tránh đụng ngân sách PWA. | 3 | 4 | 4 | 4 | **5** | **39 / 50** |
| **Hướng D — Extension Tự Gọi Trực Tiếp AI Key Ở Trình Duyệt (Không Server Proxy)** | Nhét thẳng Gemini/Groq/Pexels API key vào Extension & Web client, mở rộng CSP `connect-src *`, không xây Pages Functions. | 4 | 4 | 3 | 3 | 1 | **31 / 50** |

- **Chốt:** **Hướng B (`47/50`)** — vì đạt `5/5` ở cả 3 trục cốt lõi: **G** (dịch đúng context + đa nghĩa + khoa học độ chín FSRS-6 nối vào Writing/Speaking IELTS), **U** (dịch ngay `< 300 ms` khi đọc báo + ôn 1 tay mượt trên iPhone), **K** (D1 `server_seq` đồng bộ đa máy ACID không mất dữ liệu, giữ CSP sạch tuyệt đối), mà vẫn **0 đồng 100%**. <!-- peer-R2 -->
- **Điều làm tôi đổi ý:** Nếu Bang **chỉ học trên đúng 1 máy tính Windows** và không muốn chạy 1 lệnh `wrangler d1 create` — khi đó **Hướng A** giảm hoàn toàn phần server D1/Access Service Auth.

---

## 4. Đặc Tả Chi Tiết 5 Trụ Cột Sản Phẩm

### 4.1 Trụ Cột 1 — Phễu Dịch Ngữ Cảnh 2 Pha (0 Đồng) & Xử Lý Đa Nghĩa (Multi-Sense) <!-- peer-R2 -->

#### A. Luồng 2 Pha: "Dịch Tức Thì (`< 300 ms`) → Tinh Chỉnh Theo Ngữ Cảnh (`< 1.5s`)"
Để người dùng **không bao giờ phải nhìn vòng xoay chờ** và không nhảy bố cục khi đọc báo:
1. **Pha Nhanh (`0–300 ms`, hiện khung kết quả ngay — dựng kho nghĩa cố định):**
   - **Tầng 0 (Client / Cache `0–20 ms`):** Trên Web: tra trước `shardLoader` (16.500 từ Vault đã đệm trên máy) để lấy ngay `ipaUs`, nghĩa Việt học thuật, CEFR, collocation, họ từ, audio. Trên Server: tra bảng `dict_cache` trên D1 (`WHERE lemma = ? AND expires_at > now`) — **cấm** lưu `disambiguation` trong `dict_cache` (`C-VS-02`). <!-- peer-R2 -->
   - **Tầng 1 (`150–300 ms`, chạy song song 0 key):**
     - **Từ điển & Audio Mỹ:** `Vault` → `Merriam-Webster` *(tùy chọn nếu Bang gắn `MW_API_KEY`, 1.000/ngày phi thương mại, đứng trước để ổn định hơn; dùng `resolveMwSubdir()` — `BV-21`, `C-VS-08`)* → `api.dictionaryapi.dev` (timeout `1.5s`, lọc `phonetics` `-us.mp3` / US IPA) + `Wiktionary REST API` → giọng máy `en-US` có nhãn; **luôn tải/cache MP3 Mỹ về R2** ngay lúc `capture`/`enrich`. <!-- peer-R2 -->
     - **Collocations & Đồng nghĩa:** `api.datamuse.com` (`rel_jja`, `rel_jjb`, `rel_syn`, `rel_trg` — 100k/ngày, thêm biến `DATAMUSE_API_KEY` chuẩn bị mốc 01/02/2027). <!-- peer-R2 -->
     - **Dịch đa nghĩa tức thì:** `translate.googleapis.com/translate_a/single?client=gtx&dj=1&sl=en&tl=vi&dt=t&dt=bd&dt=md&dt=ex&dt=rm` (`dj=1` trả JSON có tên trường `sentences[]`, `dict[]` bỏ hoàn toàn parser mảng vị trí; cố định `sl=en`; kiểm `trans.trim().toLowerCase() !== q.trim().toLowerCase()` — `C-VS-18`). Ở Extension, gọi qua **token bucket `≤ 1 req/300ms` + circuit breaker 10 phút sau `2×429`** (`BV-16`). Khi `gtx` lỗi hoặc mất mạng: fallback **Chrome Translator API** (`window.Translator`, hỗ trợ `vi` từ Chrome 138+, gọi ở **`popup.html` / Side Panel / Content Script** — **không** gọi trong SW hay Web Worker — `BV-23`). **Bỏ hoàn toàn MyMemory API.** <!-- peer-R2 -->
2. **Pha Tinh Chỉnh Ngữ Cảnh (`300–1500 ms`, cập nhật tại chỗ trong ô 44 px, không thêm thanh phụ):**
   - Kiểm tra trước bảng **`context_cache (lemma, sentence_hash)`** trên D1 (`C-VS-02`). Chỉ kích hoạt khi có câu nguồn (`sourceSentence`, cắt `≤ 300` ký tự) HOẶC từ có ≥ 2 nghĩa.
   - **Quy tắc chống bịa `senseHash6` (`C-VS-01`):** LLM **chỉ được chọn `matchedSenseIndex`** trong danh sách `senses[]` cố định đã dựng ở Pha 1 (không tự bịa `senseSlug`); nếu không có nghĩa khớp, đánh dấu `matchedSenseIndex = null` + `senseSource = 'ctx_fallback'` (cho phép lưu gợi ý kèm nhãn sửa 1 chạm). Khóa `senseHash6` tính tất định bằng **FNV-1a 64-bit (`backup.ts:213`)** từ `vault:<vaultId>` → `dict:<lemma>:<pos>:<normalizedPrimaryTerm>` → `ctx:<normalizedSentence>`. <!-- peer-R2 -->
   - **Chuỗi xoay vòng 3 nhà cung cấp LLM Free Tier (`POST /api/vocab/lookup` hoặc `/api/ext/lookup`):**
     1. **Ưu tiên #1 (0 key ngoài — `env.AI`):** Cloudflare Workers AI **`@cf/qwen/qwen3-30b-a3b-fp8`** bắt buộc tắt thinking (`chat_template_kwargs: { enable_thinking: false }`, ~6,2 neurons/lượt → **~1.600 lượt/ngày**), truyền bare `json_schema` trong `response_format`, đọc fallback `choices?.[0]?.message?.content ?? choices?.[0]?.message?.reasoning_content ?? response` (`BV-25`), trần **`800 lượt/ngày`** trong `daily_quotas` (chừa neurons cho ảnh Mốc III); fallback `@cf/meta/llama-3.1-8b-instruct-fp8-fast`. <!-- peer-R2 -->
     2. **Ưu tiên #2 (`GROQ_API_KEY`):** `GROQ_MODEL` mặc định **`openai/gpt-oss-20b`** (production ổn định) → fallback `qwen/qwen3.8-27b` (`1k RPD / 200k TPD`). <!-- peer-R2 -->
     3. **Ưu tiên #3 (`GEMINI_API_KEY`):** `GEMINI_MODEL` (dòng Flash-Lite/Flash hiện hành, **không** dùng `2.5-flash` đã ngừng; hạ #3 vì Free Tier dùng prompt cải tiến mô hình — `C-VS-05`). <!-- peer-R2 -->
     4. **Fallback cuối 0-AI:** Rơi về danh sách đa nghĩa Pha 1 với nhãn *"Chưa dò được theo câu, chọn giúp nha"* (`C-VS-19`). <!-- peer-R2 -->

#### B. Hợp Đồng Dữ Liệu Đa Nghĩa & Lọc Ngữ Cảnh (`ContextualLookupResponse`)
```ts
export interface VocabSenseOption {
  senseKey: string;            // Nguồn hash xác định: "vault:..." | "dict:v:mitigate" | "ctx:..."
  senseHash6: string;          // 6 ký tự FNV-1a ổn định tạo id pvocab:<lemmaSlug>_<senseHash6>
  senseSource: 'vault' | 'dict' | 'ctx_fallback';
  pos: string;                 // 'n' | 'v' | 'adj' | 'adv' | 'phr' | 'idiom'
  meaningVi: string;           // Ngắn gọn <= 8 từ (vd "Làm dịu bớt, giảm nhẹ")
  contextTagVi: string;        // Nhãn ngữ cảnh ngắn (vd "Chính sách / Hậu quả")
  definitionEn: string;        // Định nghĩa Anh–Anh chuẩn
  exampleEn: string;           // 1 câu ví dụ rõ ngữ cảnh
  exampleVi?: string;
  register?: 'formal' | 'neutral' | 'informal';
  collocations?: string[];
  concreteness: 'concrete' | 'abstract';
}

export interface ContextualLookupResponse {
  term: string;
  lemma: string;
  ipaUs?: string;              // Ưu tiên #1 (vd "/ˈmɪt̬.ə.ɡeɪt/")
  ipaUk?: string;
  audioUsUrl?: string;         // Proxy nội bộ /api/vocab/media/... hoặc /vault/...
  audioUkUrl?: string;
  cefr?: string;
  wordFamily?: Array<{ form: string; pos: string }>;
  etymologyVi?: string;
  synonyms?: string[];
  sourceSentenceVi?: string;
  disambiguation: {
    mode: 'matched_context' | 'ambiguous_multi' | 'no_context';
    confidence: 'high' | 'medium' | 'low';
    matchedSenseIndex: number | null; // LLM chỉ chọn index trong senses[] Pha 1!
    whyInContextVi?: string;
  };
  senses: VocabSenseOption[];  // Luôn giữ nguyên danh sách từ điển để hiện song song (C-VS-13)
  providerUsed: 'cache' | 'vault' | 'workers_ai' | 'groq' | 'gemini' | 'google_dict' | 'chrome_translator';
}
```
- **Hành vi UI thông minh (`C-VS-13`, `C-VS-19`):** <!-- peer-R2 -->
  - **Không nhảy layout:** Thẻ tra thu gọn cao cố định **284 px**; ô NGHĨA cố định **44 px** (2 dòng), ô CÂU DỊCH cố định **36 px** (2 dòng). Pha 1 hiện nghĩa phổ biến tạm kèm chấm 6 px *"Đang dò theo câu"* ngay trong ô NGHĨA; Pha 2 xác nhận hoặc đổi chữ tại chỗ.
  - **`matched_context`:** Hiện **vạch tím trái 3 px `--color-vocab` + nhãn ngắn `✓ Hợp câu`**, bên dưới là hàng thu gọn `▸ N nghĩa khác` luôn chứa **song song nghĩa từ điển** và cho phép **sửa / chọn 1 chạm** trước khi bấm **`Lưu lại`**.
  - **`ambiguous_multi` / `no_context`:** Mở sẵn danh sách nghĩa (`max-height: 440 px`), đánh dấu sẵn hàng đầu để `Alt+S` luôn lưu được, hiện *"Chưa dò được theo câu, chọn giúp nha"*.

#### C. Quy Tắc Phiên Âm Mỹ, Audio Mỹ & Hình Ảnh (`C-VS-07`, `C-VS-08`, `C-VS-15`) <!-- peer-R2 -->
- **Phiên âm & Phát âm Mỹ:** `ipaUs` cỡ 15 px ngay dưới từ chính + nút loa Mỹ 32 px (vùng chạm 40 px trên thẻ Extension, 44 px trên web); nút nhỏ `Anh` bên cạnh. Thứ tự audio: `Vault → MW (nếu có MW_API_KEY) → dictionaryapi.dev (timeout 1.5s) / Wiktionary → speechSynthesis en-US` gắn nhãn *"Giọng máy đọc tạm"* (11 px dưới loa, cấm dùng ở `listen_spell`).
- **Hình ảnh mặc định TẮT (`C-VS-07`, `C-VS-15`):**
  1. **Mốc I — Dán ảnh chụp màn hình (`Ctrl+V`):** Nén ngay ở client (`<canvas>`, `≤ 640px`, WebP `0.78` `≤ 80 KB`) đẩy lên R2 `user-media/<id>.webp` — không có khung ảnh trống trên thẻ ôn nếu từ không có ảnh.
  2. **Mốc III (Tùy chọn) & Giải cứu từ cứng đầu:** Gợi ý 3 ảnh thật Pexels/Wikimedia (`≤ 150 KB`) hoặc nút *"Vẽ ảnh gợi nhớ · còn N lượt"* (`flux-1-schnell`, trần 15/ngày) chỉ mở ở hồ sơ từ / khi từ vào Giải cứu (`lapses ≥ 3`).

---

### 4.2 Trụ Cột 2 — Học & Ôn Thống Nhất Trên 1 Lõi FSRS-6 (`ts-fsrs@6.0.0`) <!-- peer-R2 -->

Toàn bộ hoạt động ôn dùng **1 nguồn sự thật duy nhất** (`db.personalVocab` + `db.cards` chạy `ts-fsrs@6.0.0` ghim cứng, tính lịch **100% ở client theo giờ địa phương** — `C-VS-16`), tách sạch thành **1 nút chính `Ôn ngay` + 1 ngăn `Phòng tập`** (bỏ chữ *"10 phương pháp"* và *"Phòng Tập Chuyên Sâu"* khỏi giao diện — `C-VS-12`):

#### Lớp 1 — Đường Ray Tự Động 1 Nút Bấm (`Ôn ngay · N thẻ` — `/vocab/study`)
1. **Phễu Hộp chờ (`Hộp chờ` + `Để sau` — `C-VS-06`):**
   - Lưu từ Web/Extension mặc định vào `status: 'inbox'` (**lưu ≠ học**), duyệt nhanh 1 chạm: `Học` / `Để sau` (vuốt phụ trợ).
   - **Van tự co đồng bộ `queue.ts`:** Khởi đầu **8 thẻ mới/ngày** (tối đa **15**), luôn hiện bằng chữ: *"Hôm nay nhận thêm N từ nữa"*. Tự hạ còn **3/ngày** khi `duePersonal > 40` hoặc `retention7d < 80%`; tự dừng về **0 ("Chế độ trả nợ")** khi kích hoạt Recovery của `queue.ts` (`dueTotal > 80` hoặc vắng `≥ 3` ngày & `dueTotal > 50` hoặc `dueTotal > 150`).
   - Từ ở Hộp chờ quá **30 ngày** chưa học tự xếp xuống `status: 'snoozed'` (*Để sau*, không xóa); khi Bang tra/lưu lại 1 từ đang ở Inbox hoặc *Để sau*, từ đó tăng `encounterCount` và **tự đẩy lên đầu Hộp chờ**!
2. **Nạp Sâu Ngày 0 (`Encounter`):** Từ + `ipaUs` + loa Mỹ + nghĩa đúng context + collocations + nút **`Biết rồi, bỏ qua`** (`muteCardDayZero`).
3. **Thẻ Lật & Tiến Hóa Chủ Động (`recog` `DR = 0.88` → `recall_cloze` `≥ 3d` → `listen_spell` `≥ 10d` → `use` `≥ 14d`, `DR = 0.91`):**
   - Mặt trước chỉ hiện **Từ/cụm (`--font-display` 36 px) + loại từ + loa Mỹ**; **câu nguồn ẩn sau nút `Xem câu gốc`** (giữ chỗ `min-height: 72px` chống nhảy chữ); cấm click-to-flip trên vùng chữ để bôi đen copy tự do.
   - Chuyển thẻ mượt `120 ms` dịch trái + `lexi-card-in` `180 ms` (không lật 3D).
   - **4 nút chấm vùng ngón cái (`79×56 px` trên 375 px):** **`Chưa nhớ · Hơi khó · Nhớ rồi · Dễ ợt`** kèm số ngày `previewCardRatings()`. **Chỉ nút `Nhớ rồi` có nền đặc `--color-vocab`**, `Chưa nhớ` viền `--color-wrong`, 2 nút còn lại viền `--color-border`; chỉ phát âm `flip`/`tap`, **không** phát `correct`/`wrong` (`03-CLAUDE-DESIGN.md`). *(Lưu ý: `V1DailyRun` dùng quiz/gõ `autoRate` nên KHÔNG dùng chung 4 nút tự chấm này.)*
4. **Giải cứu từ cứng đầu (`lapses ≥ 3` — *"Từ này cứng đầu ghê"*):** Mở tấm trượt tối đa `60dvh` chọn 1 neo (rút gọn nghĩa / mẹo nhớ / dán hoặc vẽ ảnh / tách cặp dễ nhầm), kèm nút `Để lần sau` không ép buộc; tăng `desiredRetention = 0.92`.
5. **Tinkham Guard (`queuePersonal.ts`):** Giãn từ mới (`State.New`) đồng nghĩa cách nhau **≥ 2 ngày**.

#### Lớp 2 — `Phòng tập` (`/vocab/gym/:mode` — 1 Gợi Ý Dữ Liệu Thật + 6 Chế Độ Gom 3 Mục Đích) <!-- peer-R2 -->
Chế độ chưa đủ thẻ vẫn hiện cuối danh sách kèm điều kiện thiếu (không ổ khóa):
- **Mục đích 1 · Nghe và phản xạ:**
  1. **Nghe rảnh tay (`Audio Walk`):** Đọc từ → ngưng 3s tự nhớ/đọc to → ví dụ → nghĩa Việt. **Không ghi rating vào FSRS** (chỉ ghi `exposures` — `C-VS-11`). Trên iOS chỉ phát nền & Lock-Screen `MediaSession` bằng **`<audio>`/`new Audio()` thuần** (`BV-22`, khớp `C-AT-05`) cho thẻ có MP3 thật; thẻ giọng máy nhắc giữ màn sáng.
  2. **Phản xạ 60 giây (`Speed Fluency 60s`):** **Cổng độ chín `stability ≥ 21 ngày`** (có công tắc tùy chọn gộp thêm từ `vocab:*` `≥ 21d`), nối nhanh `< 2s/câu`. **Không ghi rating vào FSRS** (`C-VS-11`).
- **Mục đích 2 · Dùng cho đúng:**
  3. **Ghép cụm từ (`Collocation Builder`):** Luyện động/tính từ + danh từ (`mitigate + adverse effects`) kèm đối chiếu bẫy dịch Việt–Anh.
  4. **Đấu cặp gần nghĩa (`Contrastive Duel`):** **Cổng độ chín `stability ≥ 21 ngày`** (`C-VS-10`), đấu các cặp đồng nghĩa/dễ nhầm đã vững.
  5. **Biến hình họ từ (`Word Family Lab`):** Điền đúng dạng từ loại + tách gốc Latin/Hy Lạp.
- **Mục đích 3 · Viết ra:**
  6. **Ghép từ viết đoạn (`Story Weaver`):** **Cổng độ chín `≥ 2` lần nhớ đúng ở bậc nhận diện/cloze** (`C-VS-10`, tránh ức chế dạng từ Barcroft 2004). Viết đoạn 40–80 từ ghép 3–5 từ → kiểm `surfaceLint.ts` + nút chép gói góp ý 0đ.

---

### 4.3 Trụ Cột 3 — Hệ Sinh Thái Tính Năng Xoay Quanh Kho Từ (`/vocab`)

1. **Thanh Dịch & Tra Nhanh Toàn Cục (`Ctrl+K` trên Web):** Gõ từ hoặc dán câu → hiện ngay Pha 1 + Pha 2 không nhảy layout + song song nghĩa từ điển → 1 chạm lưu Hộp chờ hoặc Học luôn. <!-- peer-R2 -->
2. **Hồ Sơ Đa Nghĩa (`VocabDetailPanel`):** Gom thẻ cùng `lemma` thành nhiều tab nghĩa, giữ câu nguồn + link/giây YouTube, lịch sử ôn, cấp độ bền, dán ảnh `Ctrl+V` (nén client) và số lần dùng trong bài viết.
3. **Bộ Sưu Tập, Nhãn & Lọc Thông Minh:** Lọc theo *Hộp chờ / Cần ôn / Để sau / Từ cứng đầu / Chưa dùng khi viết*, theo 5 cấp độ bền, nguồn, nhãn.
4. **Sơ Đồ Liên Kết Từ (`Word Network` nhẹ SVG/list):** Nối 1 chạm sang Họ từ · Collocations · Từ dễ nhầm · Các bài đọc/video cùng nguồn.
5. **Nhập / Xuất Hàng Loạt (Bulk Import & Export):** Nhập danh sách ≤ 30 từ / CSV / Anki TSV / JSON; xuất **CSV / Anki TSV** và nằm trọn trong **Backup JSON v4** (đảm bảo `clearAllUserData()` xóa sạch cả `personalVocab`). <!-- peer-R2 -->
6. **Thống Kê Từ Vựng Chuyên Sâu:** Tỷ lệ nhớ 7/30 ngày, dự báo 7 ngày tới, phân bố 5 cấp độ bền, *Active Transfer Rate*.
7. **Liên Thông 18 Mode IceElse:**
   - **`V1 Daily Run`:** Tối đa 25% thẻ/ván lấy từ `pvocab:*` đến hạn (`BV-10`, giữ nguyên đường dẫn `/api/vocab/media/*` không qua `resolveAssetUrl` ghép `BASE_URL`). <!-- peer-R2 -->
   - **`W1 Essay Lab`:** Chip gợi ý dùng từ mới lưu; thưởng XP gộp vào `attempt.xp` → `claimDailyMasteryXpInDb` (`PROGRESS.md:17`).
   - **`N4 Vườn Input`:** Truyền `personalVocab` vào `computeKnownWordCoverage` (`n4/engine.ts:160`); Đào từ lưu thẳng vào `personalVocab`.

---

### 4.4 Trụ Cột 4 — Chrome Extension Riêng (`extensions/iceelse-clipper/` — MV3, Vite Thuần `< 75 KB`) <!-- peer-R2 -->

1. **Dịch Ngay (`Alt+Q`) + Lưu 1 Chạm (`Alt+S`) + Side Panel 360 px:**
   - **Kiến trúc Popup (`C-VS-17`, `BV-27`):** **`<iframe>` trỏ `chrome.runtime.getURL('/popup.html')` đặt trong closed Shadow DOM** (`delegatesFocus: true`, khai báo `web_accessible_resources` kèm `use_dynamic_url: true`, thuộc tính `credentialless`), **fallback render inline trong closed Shadow DOM** nếu host page CSP `frame-src`/`COEP` chặn iframe sau `150 ms`; dùng **font hệ thống** (`"Segoe UI", system-ui, sans-serif`, không nạp Be Vietnam Pro); rộng `360 px` (mở thu gọn cao cố định **`284 px`**, mở nghĩa tối đa `440 px`). <!-- peer-R2 -->
   - **Tương tác thẻ (`C-VS-19`):** 1 nút chính **`Lưu lại` (`Alt S`)** + nút chữ **`Học luôn`**; `↑↓` mở/chọn nghĩa khác, `Space` tick chọn, `Enter` lưu, `A` đọc Mỹ (`Shift+A` Anh), `Esc` đóng trả focus giữ nguyên bôi đen để `Ctrl+C`. `Alt+Q` lần nữa để tắt. Bấm `Alt+S` khi Pha 2 chưa về → lưu nghĩa Pha 1 rồi tự nâng cấp nếu Pha 2 về khớp hơn. <!-- peer-R2 -->
   - **Side Panel 360px (`minimum_chrome_version: "116"`, gọi `sidePanel.open` đồng bộ đầu listener — `BV-17`):** Dùng chung CSS với thẻ popup, xem 15 từ vừa lưu, sửa nghĩa 1 chạm, cài đặt mã kết nối.
2. **Trích Xuất Ngữ Cảnh, Quyền Riêng Tư (`C-VS-05`) & YouTube Timestamp:**
   - **Cấm** tự chạy trong `input`, `textarea`, `[contenteditable]`, `[type=password]`, `[autocomplete*="cc-"]`; áp **blocklist domain mặc định** (`mail.google.com`, `*.bank*`, `accounts.*`, `chrome://*`) + nút tắt theo trang; chỉ gửi **1 câu `≤ 300` ký tự** (`Intl.Segmenter` — `BV-07`). <!-- peer-R2 -->
   - Trên `youtube.com/watch*`: lấy phụ đề `.ytp-caption-segment` + `Math.floor(video.currentTime)` tạo `https://youtu.be/<id>?t=<sec>`.
3. **Web Re-encounter Highlighter (Tùy chọn, mặc định TẮT, bật 1 click — `C-VS-14`):**
   - Đồng bộ `lemma` của từ đang học (`status === 'active'`, `stability < 21d`, `< 50 KB`) về `chrome.storage.local`.
   - Tô bằng **`CSS.highlights`** (1 `Highlight` mỗi trạng thái FSRS), chỉ dùng **gạch chân chấm `1 px`, `opacity: 0.5`** (tuyệt đối không tô màu nền loè loẹt), bỏ qua vùng nhập liệu/code, bước **lemma hóa** (`-s/-es/-ed/-ing` + bảng bất quy tắc), debounce `MutationObserver` `250 ms` + lọc Range `!isConnected`, dò hover/click bằng **`document.caretPositionFromPoint`** (fallback `caretRangeFromPoint` cho Chrome < 128), tắt theo trang 1 chạm. <!-- peer-R2 -->
4. **Stateless MV3 + Offline Queue + Zero Trust Service Auth:**
   - Mọi queue lưu ở `chrome.storage.local` kèm `clientId` UUID; **tái tạo `chrome.alarms` mỗi lần SW khởi động**; content script tự phục hồi khi gặp `Extension context invalidated` (`C-VS-17`).
   - SW gọi `/api/ext/*` (`redirect: 'manual'` — `BV-01`, `BV-02`) kèm `CF-Access-Client-Id`, `CF-Access-Client-Secret` (`Service Auth`) & `X-IceElse-Key`; giữ `"https://translate.googleapis.com/*"` trong `host_permissions`.

---

### 4.5 Trụ Cột 5 — Schema Dữ Liệu Dexie v4 ↔ Cloudflare D1 (`server_seq`) + R2

#### A. Dexie `version(4)` (`src/core/storage/db.ts`)
Thêm bảng `personalVocab` (chụp `pre_upgrade_snapshots` v3→v4, nâng `backup.ts` `schemaVersion = 4` tương thích ngược v1–v3, và bổ sung `personalVocab` vào `clearAllUserData()`): <!-- peer-R2 -->
- Khóa chính **`id = pvocab:<lemmaSlug>_<senseHash6>`** (`senseHash6` tính tất định FNV-1a — `C-VS-01`).
- Trường cốt lõi: `id`, `term`, `lemma`, `senseKey`, `senseSource`, `pos[]`, `cefr?`, **`ipaUs?`** *(ưu tiên)*, `ipaUk?`, `meaningVi`, `contextTagVi?`, `definitionEn?`, `whyInContextVi?`, `noteVi?`, `mnemonicVi?`, `etymologyVi?`, `confusables?`, `collocations?`, `wordFamily?`, `synonyms?`, `concreteness?`, `sourceSentence?`, `sourceSentenceVi?`, `sourceUrl?`, `sourceTitle?`, `extraExamples?`, `audioUsUrl?`, `audioUkUrl?`, `imageUrl?`, `imageAttribution?`, `tags[]`, `collection?`, `priorityOutput?`, `status: 'inbox' | 'active' | 'snoozed' | 'archived'`, `enrichStatus: 'pending' | 'ready' | 'partial' | 'failed'`, `enrichSource?`, `rescueCount`, `exposures`, `usedInOutputCount`, `encounterCount`, `captureOrigin`, `createdAt`, `updatedAt`, `deletedAt?`. <!-- peer-R2 -->
- Index Dexie v4: `personalVocab: 'id, lemma, status, enrichStatus, updatedAt, createdAt, *tags'`.

#### B. Cloudflare D1 (`VOCAB_DB`) — 6 Bảng SQL (`functions/migrations/0001_vocab_studio.sql`) <!-- peer-R2 -->
1. `personal_vocab (id TEXT PRIMARY KEY, lemma TEXT NOT NULL, payload_json TEXT NOT NULL, status TEXT NOT NULL, updated_at INTEGER NOT NULL, server_seq INTEGER NOT NULL, deleted_at INTEGER)` + index `(server_seq)` và `(lemma)`.
2. `srs_cards_sync (card_id TEXT PRIMARY KEY, item_id TEXT NOT NULL, payload_json TEXT NOT NULL, reps INTEGER NOT NULL, last_review INTEGER, updated_at INTEGER NOT NULL, server_seq INTEGER NOT NULL)` + index `(server_seq)`.
3. `dict_cache (lemma TEXT PRIMARY KEY, payload_json TEXT NOT NULL, expires_at INTEGER NOT NULL)` — **cấm** chứa `disambiguation`.
4. `context_cache (lemma TEXT NOT NULL, sentence_hash TEXT NOT NULL, payload_json TEXT NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY (lemma, sentence_hash))` — đệm kết quả lọc ngữ cảnh (`C-VS-02`). <!-- peer-R2 -->
5. `daily_quotas (day_key TEXT PRIMARY KEY, ai_enrich_count INTEGER DEFAULT 0, ai_image_count INTEGER DEFAULT 0)`.
6. `sync_seq_counter (id INTEGER PRIMARY KEY CHECK(id = 1), seq INTEGER NOT NULL DEFAULT 0)` cấp `server_seq` đơn điệu (`BV-15`).

#### C. Danh Mục Pages Functions (`D:\English\functions\api\`)
- `POST /api/ext/lookup`, `POST /api/ext/capture`, `GET /api/ext/recent`, `GET /api/ext/lemmas` *(Service Auth WebCrypto JWKS + `X-IceElse-Key`)*.
- `POST /api/vocab/lookup`, `POST /api/vocab/enrich`, `POST /api/vocab/image` *(Mốc I: `upload` / `delete`; Mốc III: thêm `search` / `select` / `generate`)*, `GET /api/vocab/media/[[path]]` *(`Range 206` iOS)*, `POST /api/vocab/sync` *(`sinceSeq` `server_seq`)*.

---

## 5. Ma Trận Đầy Đủ 8 Trạng Thái Giao Diện (`tuoi-teen` 24 Chuỗi Chuẩn) <!-- peer-R2 -->

| Trạng thái | Web Sổ Từ & Phòng Tập (`/vocab`, `/vocab/study`) | Chrome Extension (`Popup Dịch 284px` & `Side Panel`) |
|---|---|---|
| **1. Trống (Empty)** | Chưa có từ nào: *"Chưa có từ nào hết trơn. Tra thử một từ nha"* + ô tra focus sẵn + 3 bước cài tiện ích. Ôn xong: *"Xong hết rồi đó ✨"* + gợi ý *Ghép từ viết đoạn*. | Trống: *"Bôi đen từ bất kỳ trên trang web → bấm Alt+Q để dịch ngay hoặc Alt+S để lưu"*. |
| **2. Tải lần đầu** | Nạp Dexie `< 30 ms` hiện ngay, đồng bộ ngầm D1; không loé `<Skeleton />` nếu `< 150 ms` (`B7`). | Khung giữ chỗ 2 nhịp cố định (hàng 1–2 + ô 44 px + ô 36 px); chưa dán mã kết nối thì mở màn cài đặt 1 chạm. |
| **3. Đang dịch / Đang tải** | Pha 1 hiện nghĩa & IPA Mỹ trong `< 300 ms`, chấm 6 px *"Đang dò theo câu"* trong ô NGHĨA (bỏ thanh phụ), Pha 2 đổi tại chỗ **`CLS = 0`**. | Popup cao cố định `284 px`, Pha 2 chỉ xác nhận hoặc thay chữ trong ô `44 px`; nút **`Lưu lại`** lưu ngay Pha 1 và nâng cấp ngầm nếu Pha 2 khớp hơn. |
| **4. Thành công** | Chấm thẻ `< 16 ms`, chỉ `Nhớ rồi` nền đặc `--color-vocab`, Recap cuối phiên + Mastery XP. | Toast góc phải dưới 2s *"Lưu rồi nha · mitigate"* kèm `Hoàn tác`; nút chuyển sang `Lưu rồi ✓` (hoặc `Có trong sổ rồi · Gặp lại lần N`). |
| **5. Lỗi mạng / 302 Access / Hết AI** | Hết phiên Access → *"Hết phiên rồi, mở IceElse đăng nhập lại nha"*; hết lượt AI → *"Chưa dò được theo câu, chọn giúp nha"* + hiện danh sách nghĩa từ điển sửa 1 chạm. | Phân biệt 3 lỗi 13 px trên thanh hành động: Mất mạng (*"Mất mạng rồi, lưu tạm trước nha"*) · `302/403` (*"Hết phiên rồi, mở IceElse đăng nhập lại nha"*) · `401` (*"Mã kết nối chưa khớp, dán lại nha"*). |
| **6. Ngoại tuyến (Offline)** | Học offline 100% từ Dexie + Vault 16.5k + CacheStorage; từ mới xếp hàng tự gửi khi có mạng lại. | `Alt+S` vẫn lưu an toàn `chrome.storage.local` + nút `Lưu tạm`; `Alt+Q` dùng **Chrome Translator API** on-device (nếu đã tải model) hoặc báo *"Mất mạng rồi, lưu tạm trước nha"*. |
| **7. Đầy bộ nhớ / Hết lượt** | Bộ nhớ trình duyệt `≥ 80%` → banner dọn cache chung (`App.tsx:303`); hết van ngày → *"Hôm nay đủ 15 từ rồi, mai nhận tiếp nha"*; hết 15 ảnh → *"Hết lượt vẽ hôm nay rồi, dán ảnh vô cũng được nha"*. | Hàng chờ offline đầy 500 mục → *"Từ chờ gửi nhiều quá, mở mạng giúp mình nha"*. |
| **8. Mobile 360/375/390px, Màn gập & Bàn phím iOS** | 4 nút chấm `79×56 px` dính đáy (`safe-area-inset-bottom`), `0 px` tràn ngang `360/375/390/1280`; Cloze / Story Weaver dùng `100dvh` + `visualViewport`, ô nhập `≥ 16px`. | Popup `360 px` (`calc(100vw - 32px)` nếu `< 392 px`) neo cạnh vùng chọn không dịch đỉnh thẻ; Side Panel `320–480 px`, vùng chạm `≥ 40–44 px`. |
