# 03 · LUẬT CỨNG, 47 BẪY THỰC CHIẾN & 13 CỔNG ĐO ĐƯỢC (`Bước 0 → GV5 → GA4`)

> **Sổ tay bất biến & kiểm định duy nhất** cho toàn bộ đợt triển khai IceElse V4.
> Mọi worker (`builder`, `fixer`, `reviewer`) bắt buộc tuân song song luật nền `D:\English\AGENTS.md` + `docs/plan-tong-max/03-LUAT-BAY-CONG-DO.md` VÀ toàn bộ các mục trong file này. **Tiêu chí không có lệnh kiểm & ngưỡng số đo = không tính là cổng.**

---

## 1. Hai Mươi Sáu Bất Biến Cứng (`INV-VS-01..14` + `INV-AT-01..12`)

### 1.1 Bất Biến Vocab Studio (`INV-VS-01` → `INV-VS-14`)
- **`INV-VS-01` (1 Lõi `ts-fsrs@6.0.0` Ghim Cứng & Lịch Client):** Thẻ cá nhân dùng tiền tố `pvocab:*` trong chính `db.cards` qua `fsrsAdapter.ts`. `package.json` ghim chính xác `"ts-fsrs": "6.0.0"` (cấm `^6.0.0` / FSRS-7). Tính lịch 100% ở client theo giờ địa phương. **`Audio Walk` & `Speed 60s` cấm ghi rating vào `db.cards`/`db.reviews`**, chỉ tăng `exposures`.
- **`INV-VS-02` (Phễu Hộp Chờ & Van Tự Co Đồng Bộ `queue.ts`):** Extension lưu mặc định vào `status: 'inbox'`. Van khởi đầu **8**/trần **15** thẻ mới/ngày; hạ **3** khi `duePersonal > 40 || retention7d < 80%`; dừng **0** khi `queue.ts` bật Recovery (`dueTotal > 80 || (absence ≥ 3 && dueTotal > 50) || dueTotal > 150`). Inbox > 30 ngày tự xuống `'snoozed'`; tra/lưu lại đẩy lên đầu Inbox + tăng `encounterCount`.
- **`INV-VS-03` (Đa Nghĩa Xác Định FNV-1a & Lưới An Toàn Từ Điển):** `id = pvocab:<lemmaSlug>_<senseHash6>` băm FNV-1a 64-bit (`backup.ts:213`) từ `vault:<id>` → `dict:<lemma>:<pos>:<primaryTerm>` → `ctx:<sentence>` (cấm băm slug/nghĩa LLM hay chỉ số mảng trần). LLM chỉ trả `matchedSenseIndex` trong `senses[]` Pha 1. Luôn hiện song song nghĩa từ điển + sửa 1 chạm.
- **`INV-VS-04` (Ưu Tiên US IPA & Giọng Mỹ):** Hiển thị `ipaUs` và phát audio `en-US` làm chính (`Vault → MW [nếu có key] → dictionaryapi.dev 1.5s / Wiktionary → giọng máy en-US` gắn nhãn *"Giọng máy đọc tạm"*). Cache MP3 Mỹ vào R2. **Cấm tuyệt đối** giọng máy ở `listen_spell`. iOS Audio Walk phát nền chỉ bằng `<audio>` thuần cho thẻ có MP3 thật.
- **`INV-VS-05` (Chống Học Vẹt, Chống Lật Nhầm, Tinkham Guard & Cổng Độ Chín):** Mặt trước Flashcard ẩn câu nguồn sau `Xem câu gốc`; vùng chữ cấm click-to-flip; Tinkham Guard giãn từ mới đồng nghĩa `≥ 2 ngày`; `Contrastive` & `Speed` khóa **`stability ≥ 21 ngày`**; `Story Weaver` khóa **`≥ 2` lần nhớ đúng nhận diện/cloze**.
- **`INV-VS-06` (Ảnh Mặc Định Tắt & Trần 15 Ảnh/Ngày):** Mốc I chỉ giữ dán `Ctrl+V` (nén client WebP `≤ 80 KB`). Pexels/Wikimedia (`≤ 150 KB`) & `flux-1-schnell` (chủ động bấm, trần `≤ 15/ngày` trong `daily_quotas`) dời Mốc III & Giải cứu (`lapses ≥ 3`).
- **`INV-VS-07` (Delta Sync Bằng `server_seq` & Không Lùi `reps`):** Kéo delta bằng `sinceSeq` đơn điệu từ D1; tôn trọng xóa mềm `deletedAt`; hợp nhất thẻ bằng `mergeSrsCard` không bao giờ lùi `reps` hay `last_review`.
- **`INV-VS-08` (An Toàn Dexie v4, Backup v4 & Xóa Sạch):** Giữ `pre_upgrade_snapshots` v3→v4; `backup.ts` `schemaVersion = 4` đọc ngược v1–v3 100%; `clearAllUserData()` (`backup.ts:842`) bắt buộc xóa sạch `database.personalVocab`.
- **`INV-VS-09` (Bảo Toàn Ngân Sách G7 & Trần CPU Workers 10 ms):** 100% `src/features/vocab/**` lazy-load & khai báo đủ `LAZY_CHUNK_GLOBS` + regex `lexicon-chunks`. Giữ `JS #/ ≤ 250 KB gz`, `CSS ≤ 130 KB`, `Max lazy ≤ 120 KB gz`, **`Precache ≤ 1.500 KiB`**, `INP ≤ 200 ms`, `CLS = 0.00` thẻ tra & `≤ 0.02` toàn trang. Tầng 0 Vault chỉ chạy client. Thẻ đọc giữ nền đặc 100%.
- **`INV-VS-10` (Fallback 0-AI / Offline 100%, Bỏ MyMemory):** Thiếu mọi API key/binding vẫn chạy 100% không crash. Cấm MyMemory. Cấm dùng chung 4 nút tự chấm cho `V1DailyRun`.
- **`INV-VS-11` (CSP Cứng `connect-src 'self'` & Tách `dict_cache` vs `context_cache`):** Web chỉ gọi cùng origin (`/api/vocab/*`); `dict_cache (lemma)` cấm chứa `disambiguation`; kết quả theo câu lưu riêng ở `context_cache (lemma, sentence_hash)`.
- **`INV-VS-12` (Khóa 2 Lớp `/api/ext/*` & Quyền Riêng Tư Extension):** Policy Zero Trust `Service Auth` + WebCrypto JWKS verify `Cf-Access-Jwt-Assertion` + constant-time `X-IceElse-Key`. Extension bỏ qua `input/textarea/[contenteditable]/[type=password]`, áp blocklist domain mặc định, cắt câu `≤ 300` ký tự, khai báo minh bạch Gemini Free.
- **`INV-VS-13` (MV3 Stateless, Iframe Closed Shadow DOM & Highlighter Mảnh):** Không state trong RAM SW; tái tạo `chrome.alarms`; phục hồi `Extension context invalidated`; `minimum_chrome_version: "116"`; `sidePanel.open()` đồng bộ đầu listener. Popup = `<iframe>` closed Shadow DOM (`use_dynamic_url: true`, fallback inline sau 150 ms), font hệ thống. Highlighter mặc định tắt; gạch chấm `1px opacity 0.5`, lemma hóa, `TreeWalker < 8ms`, debounce `MutationObserver` 250ms, `caretPositionFromPoint` + fallback.
- **`INV-VS-14` (Tiếng Việt `tuoi-teen` Sạch & A11y):** Mở rộng `internal-jargon.mjs` (+ `--dir`, **KHÔNG cấm `"offline"`**); bỏ `"10 phương pháp"` & `"Phòng Tập Chuyên Sâu"`; giữ 4 tab đáy; `qa:colors = 0`, `qa:contrast = 100%`, `qa:taps = 0`, `0 px` tràn ngang `360/375/390/1280`.

### 1.2 Bất Biến Atmosphere Studio (`INV-AT-01` → `INV-AT-12`)
- **`INV-AT-01` (Bản 0 = `standard` + `light` & `examLock` Cho `X1`):** Mặc định phẳng `4px`, giữ màu 4 kỹ năng, Lexi khung & E0–E3 juice + `tap` sprite. Vào `X1`/`?mode=exam` bật cờ `examLock` tạm thời ép đơn sắc `#374151` + `Tier 0` + tắt âm (trừ `timeup`) mà không ghi đè `db.kv['atmosphere_prefs']`.
- **`INV-AT-02` (WCAG AA 7 Bảng Màu Sáng+Tối, Nền CSS Mesh 0 KB & Thẻ Đặc 100%):** Đủ 22 token `#hex` tĩnh cho 4 họ sắc v2.1 (2 Sáng/Ấm `ocean #EBF7FC` & `lofi #F5ECE0` + 2 Tối Dịu/Neon `brainwave #102027` & `phonk #120B24`) + `--color-text-reading` (`≥ 12:1`), `--color-on-accent`; `contrast.mjs` đọc `@theme + :root + :root[data-atmosphere]`, mặc định 7 bảng + mô phỏng chip `16% color-mix`, đạt `0` lỗi. Không dùng ảnh wallpaper; nền dùng CSS Ambient Mesh 0 KB dịu (`10–18%`) + thẻ đặc 100% có Theme UI Chrome CSS thuần (0 `backdrop-filter`).
- **`INV-AT-03` (Gói Âm Thanh 6 Lớp Sạch Giấy Phép & Tách 2 Đường PC/iOS):** Playlist BGM `.m4a` AAC-LC 64 kbps (`phonk` 8 bài, `lofi` 7 bài, `ocean-music` 4 bài, `-24 LUFS`, 0 vocal/vocal chop, fade nướng sẵn), ambience `90–120s` (`-28 LUFS`), real SFX sprite `.m4a` (`≤ 60 KB`/chủ đề, `-22 LUFS`, fallback WebAudio 0 KB tức thì), chỉ nguồn Freesound CC0 / Pixabay / MIT Fluent 3D / AI sạch. Chỉ stream + prefetch BGM (cấm `decodeAudioData` BGM). Feature test `el.volume = 0.5`: iOS `<audio>` thuần, PC `MediaElementAudioSourceNode + GainNode`.
- **`INV-AT-04` (Auto-Ducking Tuyệt Đối & Luật Nhịp Đọc/Viết):** `recorder.ts` gọi `acquireAudioPriority('speaking_mic')` trước `getUserMedia` → Gain `0% ≤ 80ms` + `pause()`, luôn `release()` mọi nhánh. `listening`: PC `≤ 12%`, iOS `pause()`. `vocab_tts`: PC `≤ 12%` hồi `400ms`, iOS không ngắt từng thẻ. `R*/W*/N4`: PC trần `≤ 20%`, iOS tắt lớp nhạc giữ tiếng nền + gợi ý 1 lần khi Phonk.
- **`INV-AT-05` (Cấm Video/GIF Nền & `backdrop-filter` Trên Vùng Cuộn/Canvas):** Tuyệt đối không `<video>`/GIF nền và không `backdrop-filter` đè lên Canvas động hay danh sách cuộn.
- **`INV-AT-06` (Ambient VFX Sprite Canvas Governor Cứng):** Vẽ sprite `.webp` trong suốt (`≤ 15 KB`/sprite, fallback shape vector khi offline) ở DPR `= 1.0`, FPS `≤ 30` (`24` mobile/medium), `≤ 20` hạt, `0` hex cứng, tự đóng băng `0%` CPU khi cuộn / focus input / đọc bài dài / ẩn tab / `reduced-motion` / `FPS < 55` / `"Siêu mượt"`, `pauseForInteraction(120ms)` khi bấm đáp án. Phản hồi học bất biến ở cả 5 không gian.
- **`INV-AT-07` (1 `AudioContext` Duy Nhất & Audio Session Đúng Ngữ Cảnh):** Dùng chung `sfxEngine.getSharedAudioContext()`, `Howler.autoSuspend = false`, AudioBuffer dựng sẵn (0 `ScriptProcessorNode`), `ensureRunning()` phục hồi `'interrupted'` & Bug 291892, `foleyMasterGain ≤ -1 dBFS`, `syncAudioSession()` (`'ambient'` SFX-only vs `'playback'` BGM/noise/track, cấm `'transient'`), `0` rò `AudioContext` (`running <= 1`).
- **`INV-AT-08` (0 Byte Media Vào Git/Precache & CSP `script-src 'self'`):** Toàn bộ 4 nhóm file media (icons, vfx, sfx, bgm/ambience — 0 wallpaper) ở `D:\English-assets\atmosphere\` → R2 `/vault/atmosphere/*`; tách 2 cache **`lexicon-atmosphere-ui`** (`≤ 40` mục) & **`lexicon-atmosphere-bgm`** (`≤ 30` mục, `purgeOnQuotaError`) đặt **TRƯỚC** `lexicon-vault-shards` & `lexicon-audio`; `AtmosphereProvider` dynamic `import()` `bgmEngine`/`ambientSynth`; FOUC boot dùng file ngoài `public/theme-boot.js` (0 lỗi CSP).
- **`INV-AT-09` (Tự Đủ 100% Khi Chưa Có R2 / Offline):** Thiếu ảnh/nhạc R2 rơi ngay về CSS mesh 0 KB + mưa/sóng WebAudio 0 KB, `0` lỗi console đỏ.
- **`INV-AT-10` (Không Phá 17 E2E Cũ & 4 Tab Đáy):** Giữ 4 tab đáy; tương thích ngược `e2e/a11y`, `motion`, `speaking-suite`, `juice`, `offline`, `exam-and-planner`.
- **`INV-AT-11` (Lưu Nhanh 0 FOUC, Tắt Mặc Định Khi Ẩn Tab & Không Đụng Dexie Schema):** Lưu `db.kv['atmosphere_prefs']` (`playInBackground: false`) + gương `localStorage['lexicon:atmosphere']` & `localStorage['lexicon:theme']`, không nâng Dexie version thêm.
- **`INV-AT-12` (Tiếng Việt Sạch, 0 Màu Cứng & A11y):** `qa:colors = 0`, `qa:jargon = 0` (22 chuỗi `tuoi-teen`, không cấm `'offline'`), `qa:taps = 0`, `0 px` tràn ngang `360/375/390/1280`, `e2e/motion.spec.ts` `0` infinite / `0` transform.

---

## 2. Sổ Tay 47 Bẫy Kỹ Thuật Thực Chiến (Gắn Thẻ Task)

### 2.1 Hai Mươi Bảy Bẫy Vocab Studio (`BV-01` → `BV-27`)
| Mã | Task | Bẫy & Cách Chặn Bắt Buộc |
|---|---|---|
| **BV-01** | `V2, V4` | Extension gặp `302` Cloudflare Access → bắt buộc `redirect: 'manual'`, kiểm `status === 0/302/opaqueredirect` & `content-type` JSON, giữ trong Offline Queue. |
| **BV-02** | `V2, V4` | Content script gọi mạng trực tiếp dính CORS → cấm gọi mạng ở `content.ts`, luôn gửi message về Background SW. |
| **BV-03** | `V2, V4` | MV3 SW tắt sau 30s mất state/queue → ghi ngay `chrome.storage.local` + UUID `clientId`, tái tạo `chrome.alarms` mỗi lần SW khởi động, bắt `Extension context invalidated`. |
| **BV-04** | `V1, V3` | Precache vỡ `1500 KiB` (hiện `1312.82 KiB`) → mọi chunk Vocab lazy-load & khai báo đủ `LAZY_CHUNK_GLOBS` + inline regex `lexicon-chunks` (`vite.config.ts:147`). |
| **BV-05** | `V1, V2` | Ảnh dán `Ctrl+V` nặng 3–6 MB → nén ngay client `<canvas>` (`≤ 640px`, WebP `0.78` `≤ 80 KB`); server chặn `> 150 KB` & kiểm magic bytes. |
| **BV-06** | `V1, V3` | Giọng máy `speechSynthesis` lọt vào `listen_spell` → chỉ mở `listen_spell` khi `audioUsUrl` trỏ MP3/M4A thật; giọng máy luôn gắn nhãn `"Giọng máy đọc tạm"`. |
| **BV-07** | `V2` | Cắt câu dính cả đoạn 500 từ / ô mật khẩu → skip `input/textarea/[contenteditable]/[type=password]`, áp blocklist domain, dùng `Intl.Segmenter` cắt cứng `≤ 300` ký tự. |
| **BV-08** | `V1, V2` | Sync 2 máy làm hồi sinh từ đã xóa hoặc lùi `reps` → dùng xóa mềm `deletedAt` + `mergeSrsCard` (ưu tiên `reps` cao hơn → `last_review` mới hơn). |
| **BV-09** | `V2` | LLM trả markdown / timeout / `content: null` → `AbortSignal.timeout(4000)`, bare `json_schema`, đọc `content ?? reasoning_content ?? response`, Zod `safeParse`, lỗi rơi sang provider kế hoặc Pha 1. |
| **BV-10** | `V1` | `V1DailyRun` lỗi `missing_item`, ép `audio.uk`, `resolveAssetUrl` cắt `/` làm hỏng `/api/vocab/media/*`, `n4/engine.ts` tách lemma sai → cập nhật đồng bộ `extras.ts`, `content.ts`, `engine.ts`, `V1DailyRun.tsx:856` (bypass `/api/*` & `https://`), `n4/engine.ts:160`. |
| **BV-11** | `GV0, V2` | Extension bị `tsc`/Tailwind web chính quét nhầm → cô lập `extensions/iceelse-clipper/`, thêm `"extensions"` vào `tsconfig.json` `exclude` & `@source not "../../extensions"` ở `tokens.css`. |
| **BV-12** | `GV0, V1..V5` | Lộ chữ kỹ thuật ra UI → mở rộng `internal-jargon.mjs` ở `GV0` (KHÔNG cấm `"offline"`), kiểm cả `src/` & `extensions/iceelse-clipper/src`. |
| **BV-13** | `V1, V2` | Workers Free trần `10 ms CPU` nổ `1102` → Tầng 0 Vault 16.5k chỉ chạy ở client; verify JWT Access bằng WebCrypto `crypto.subtle.verify` + cache JWKS certs. |
| **BV-14** | `V2, V5` | Workers/Pages Function KHÔNG có `<canvas>` → `Ctrl+V` nén ở client; ảnh Pexels/Wikimedia Mốc III lưu thẳng bản cỡ nhỏ (`≤ 150 KB`) lên R2. |
| **BV-15** | `V1, V2` | Lệch đồng hồ PC↔iPhone làm mất từ khi delta sync → dùng `server_seq` đơn điệu từ `sync_seq_counter` D1, chỉ dùng `updatedAt` làm tie-breaker LWW. |
| **BV-16** | `V2` | Shared egress IP Cloudflare dính `429` từ `gtx`/DictAPI → đệm `dict_cache` D1 (30 ngày); Extension gọi `gtx` bằng IP nhà Bang với token bucket `≤ 1 req/300ms` + circuit breaker 10p sau `2×429`. |
| **BV-17** | `V4` | `chrome.sidePanel.open()` thất bại nếu đứng sau `await` → gọi đồng bộ ngay dòng đầu listener; đặt `minimum_chrome_version: "116"`. |
| **BV-18** | `GV0, V1` | Tab Hồ sơ không sáng ở `/vocab` & `PROFILE_SUBTABS` lặp ở 3 file → thêm `/vocab` vào `App.tsx:132-139` + tách 1 `src/app/profileSubtabs.ts`. |
| **BV-19** | `V2, V4` | Access policy `Allow email` chặn Service Token → tạo policy **`Service Auth`** riêng cho `/api/ext/*` + verify WebCrypto JWT + `X-IceElse-Key`. |
| **BV-20** | `V4` | Highlighter lag DOM, sót từ biến tố hoặc lỗi detached Range → `TreeWalker < 8ms`, `CSS.highlights` 1px `0.5`, lemma hóa, debounce `MutationObserver` 250ms, lọc `!isConnected`, `caretPositionFromPoint` + fallback. |
| **BV-21** | `V2` | URL audio Merriam-Webster sai `<subdir>` & lỗi CORS → cài `resolveMwSubdir(base)` (`bix`/`gg`/`number`/chữ đầu) phía server & đệm MP3 về R2. |
| **BV-22** | `V1, V3` | iOS khóa màn ngắt `speechSynthesis` & `AudioContext` ở Audio Walk → phát nền + `MediaSession` CHỈ bằng `<audio>` thuần cho thẻ có MP3 thật; thẻ giọng máy giữ sáng màn. |
| **BV-23** | `V2, V4` | `gtx` lỗi CORS hoặc `window.Translator` lỗi trong SW → khai báo `https://translate.googleapis.com/*` ở `host_permissions`; CHỈ gọi `window.Translator` trong `popup.html` / `sidepanel.html` / `content.ts`. |
| **BV-24** | `GV0` | `"ts-fsrs": "^6.0.0"` tự lên `6.0.1+` đổi mặc định sang FSRS-7 & đòi Node ≥ 24 → ghim cứng `"ts-fsrs": "6.0.0"` trong `package.json` ở `GV0`. |
| **BV-25** | `V2` | Workers AI Qwen3 bật thinking tốn 5× neurons & trả `content: null` → bắt buộc `chat_template_kwargs: { enable_thinking: false }`, bare `json_schema`, fallback `reasoning_content`. |
| **BV-26** | `GV0, V2` | `vitest run functions/` chạy `0` file vẫn xanh giả → thêm `'functions/**/*.test.ts'` vào `vitest.config.ts:26` & tạo `tsconfig.functions.json` tại `GV0`. |
| **BV-27** | `V2` | Host CSP `frame-src`/`COEP` chặn `<iframe>` popup Extension → `web_accessible_resources` + `use_dynamic_url: true` + `credentialless` + fallback inline closed Shadow DOM sau `150 ms`. |

### 2.2 Hai Mươi Bẫy Atmosphere Studio (`BA-01` → `BA-20`)
| Mã | Task | Bẫy & Cách Chặn Bắt Buộc |
|---|---|---|
| **BA-01** | `A3` | Safari iOS tụt `< 25 FPS` khi `backdrop-filter` đè Canvas động → cấm `backdrop-filter` trên card/list/canvas; thẻ đặc 100%. |
| **BA-02** | `A1, A2` | `.mp3` loop bị tạch & 1 bài 50s nghe lặp → playlist 6–8 bài × 1.5–3p `.m4a` AAC-LC 64 kbps (`-24 LUFS`, fade nướng sẵn), stream + prefetch, không `decodeAudioData` BGM. |
| **BA-03** | `A2` | BGM lọt vào mic Speaking & đụng `audioSession` → `recorder.ts` gọi `acquireAudioPriority('speaking_mic')` trước `getUserMedia`, hạ 0% ≤ 80ms + `pause()`, luôn `release()`. |
| **BA-04** | `A2, A3` | `audioSession='playback'` cho SFX cắt Spotify; WebKit 291892 làm kẹt `AudioContext` → `syncAudioSession()` (`'ambient'` vs `'playback'`, cấm `'transient'`); `Howler.autoSuspend=false`; phát hiện kẹt 500ms hiện chip `"Chạm để nghe tiếp"`. |
| **BA-05** | `A2` | Mở `AudioContext` thứ 2 rò tài nguyên / `ScriptProcessorNode` rè UI → dùng chung `sfxEngine.getSharedAudioContext()`; dùng AudioBuffer dựng sẵn 10–20s. |
| **BA-06** | `A2, A3` | Binaural 40 Hz vô tác dụng loa ngoài & bằng chứng yếu → đổi tên **"Tiếng ồn êm"** (mặc định Brown Noise), mục `Nhịp rì rì · đang thử` mặc định TẮT + công tắc `Đang đeo tai nghe`. |
| **BA-07** | `A1, A2` | Sóng biển lặp đều nghe giả → 2 LFO bất đối xứng (`8.3s` + `13.7s`) + 2 file ambience lệch chu kỳ nguyên tố (`97s` + `113s`). |
| **BA-08** | `A3` | Vào `X1` còn nhạc hoặc ghi đè lựa chọn đã lưu → dùng cờ `examLock` tạm thời trong `AtmosphereProvider`, không ghi đè `db.kv`/`localStorage`. |
| **BA-09** | `A3, A4` | Đổi mặc định `dark → light` gãy `a11y`/`juice` hoặc rò `data-mode="exam"` → giữ Lexi & E0–E3 + `tap` ở Bản 0; chỉ gắn `data-mode="exam"` khi `theme==='exam' && atmosphere==='standard'`; `:root[data-atmosphere]` đặt sau `[data-theme="exam"]`. |
| **BA-10** | `A3` | Chớp màu FOUC khi tải lại trang → đọc đồng bộ `localStorage` trước paint đầu bằng `public/theme-boot.js`. |
| **BA-11** | `A3` | Precache vượt `1500 KiB` do import tĩnh `bgmEngine`/`ambientSynth` → `AtmosphereProvider` dynamic `import()` chỉ khi rời Bản 0; đăng ký đủ 4 chunk vào `LAZY_CHUNK_GLOBS` & `lexicon-chunks`. |
| **BA-12** | `A2, A3` | Cache nhầm `302 HTML` hoặc Safari `206` không cache offline → plugin `cacheWillUpdate` kiểm `200 && !redirected && !html`; gọi `warmTrackToCache()` không `Range`. |
| **BA-13** | `GA0` | `tokens.css` phình vượt `130 KB` → chỉ viết token CSS variables + CSS mesh thuần (~3 KB raw). |
| **BA-14** | `A2, A3` | `rAF` Ambient Canvas làm tăng `INP` khi bấm đáp án → `pauseForInteraction(120ms)` trên `pointerdown`/`keydown`. |
| **BA-15** | `A3` | Nút Không gian đẩy tràn Header Mobile `360px` → `44×44px shrink-0`, `min-w-0` bên logo, kiểm `0 px` tràn ở `360/375/390`. |
| **BA-16** | `A1, A2, A3` | iOS `el.volume` read-only & `createMediaElementSource` dính Bug 291892 → tách đường bằng `el.volume = 0.5`: iOS `<audio>` thuần (ẩn slider), BGM encode `-24 LUFS`, PC dùng `GainNode`. |
| **BA-17** | `A3` | `lexicon-audio` nuốt BGM `.m4a` & `App.tsx:123,149`/`PlayScreen.tsx:206` che kín nền → đặt `lexicon-atmosphere` TRƯỚC `lexicon-vault-shards`/`lexicon-audio`; nền `var(--color-bg)` lên `html`, `#root { isolation: isolate; }`, bỏ nền đặc ở wrapper khi bật Không gian. |
| **BA-18** | `GA0, A3` | `contrast.mjs:20` chỉ đọc `@theme` (bỏ sót `:root` `--color-on-accent`) & `.cv-auto` lệch E2E Hub → `contrast.mjs` đọc `@theme + :root + :root[data-atmosphere]`, fail-fast `< 15` token; `.cv-auto` chỉ gắn `N4` & cuối `StatsScreen`. |
| **BA-19** | `A3, A4` | CSP `script-src 'self'` (`vite.config.ts:48`) chặn inline FOUC `<script>` → bắt buộc file ngoài `public/theme-boot.js` nạp qua `<script src="./theme-boot.js"></script>`. |
| **BA-20** | `GA0` | Thêm `'offline'` vào `internal-jargon.mjs` gãy `e2e/offline.spec.ts:159`; `docs/10` lệch `tokens.css` → KHÔNG cấm `'offline'`; đồng bộ `docs/10` về `160/240/400 ms`. |

---

## 3. Hệ Thống 13 Cổng Đo Được (`Bước 0 → GV5 → GA4`)

> **Luật cứng:** Mọi cổng đều phải **chạy lệnh thật và xem đầu ra nguyên văn** (theo skill `verification-before-completion`). **Dừng ở MỌI cổng `GVn` / `GAn` báo Bang.**

| Cổng | Giai đoạn | Lệnh kiểm tra bắt buộc (PowerShell tại worktree/master tương ứng) | Ngưỡng ĐẠT tuyệt đối |
|---|---|---|---|
| **Bước 0** | Trước tách worktree | `git -C D:\English status --short; git -C D:\English log -1 --oneline` | `0` untracked docs trong `docs/`; toàn bộ bộ `.md` đã có trên `master`. |
| **`GV0`** | Khóa Hợp Đồng Vocab | `npx tsc --noEmit -p .; npx tsc --noEmit -p tsconfig.functions.json; npm test -- --run; npm run qa:jargon` | `0` lỗi TS (`src` + `functions`); `"ts-fsrs": "6.0.0"` ghim cứng; `893/893` vitest pass; `qa:jargon = 0`. |
| **`GV1`** | Sau Chặng `V1` | `npx tsc --noEmit -p .; npx vitest run src/core/ src/features/vocab/ src/games/v1-daily-run/ src/games/n4-input-garden/` | `100%` pass: migrate v3→v4 + snapshot; backup v4 & đọc v3 & `clearAllUserData`; hash 3× trùng ID; 2 nghĩa không đè; van 8/15 + snooze 30d + bump; `mergeSrsCard`; `V1` `pvocab:*` + `/api/*`; `/vocab` & `/vocab/study` hoạt động thật. |
| **`GV2`** | Sau Chặng `V2` | `npx tsc --noEmit -p tsconfig.functions.json; npx vitest run functions/; npm --prefix extensions/iceelse-clipper run typecheck; npm --prefix extensions/iceelse-clipper test; npm --prefix extensions/iceelse-clipper run build; node scripts/qa/internal-jargon.mjs --dir extensions/iceelse-clipper/src` | `100%` pass: 6 bảng D1; auth JWKS + `X-IceElse-Key`; Qwen3 `enable_thinking: false` + bare `json_schema` + `reasoning_content`; `gtx dj=1` + bucket + breaker + Translator fallback; Ext skip input/blocklist; iframe closed Shadow DOM 284px (+ fallback); bundle **`< 75 KB`**; `0` jargon. |
| **`GV-ACC`** | Ngay sau `GV2` | `npm run qa:vocab-acc` *(trên `data-src/vocab-golden.json` 60 câu — Bang duyệt đáp án)* | **`matched_context` đúng `≥ 90%`** (≥ 54/60 câu); ca sai có **`confidence === 'low' ≥ 50%`**; có bảng đo riêng từng provider. |
| **`GA1`** | Sau Chặng `A1` *(gói v2.1 không wallpaper)* | `python D:\English-assets\00_scripts\verify_atmosphere_pack.py; git -C D:\English status --short` | Ổ `D:` trống `≥ 8.0 GB`; 16 icon 3D `≤ 18 KB` (`42.5 KB`); 8 VFX sprites `≤ 15 KB` (`44.3 KB`); 4 SFX sprites `≤ 60 KB` `-22 LUFS` + `sfx-manifest.json`; 19 BGM `-24 LUFS` + 4 Ambience `-28 LUFS`; `CREDITS.md` sạch; `0` media lọt Git. |
| **`GV3`** | Sau Chặng `V3` | `npx tsc --noEmit -p .; npm test -- --run; npm run build; node scripts/qa/size-budget.mjs --strict-leaks; npm run qa:colors; npm run qa:jargon; npm run qa:contrast` | `tsc = 0`; `vitest 100%` (khóa độ chín `≥ 21d` / `≥ 2` đúng; Audio Walk & Speed 0 FSRS); `JS #/ ≤ 250 KB gz`; `CSS ≤ 130 KB`; `Max lazy ≤ 120 KB gz`; **`Precache ≤ 1500 KiB`**; `colors=0`; `jargon=0`; `contrast=0`; `0` rò prod. |
| **`GV4`** | Sau Chặng `V4` | `npm --prefix extensions/iceelse-clipper run typecheck; npm --prefix extensions/iceelse-clipper test; npm --prefix extensions/iceelse-clipper run build; node scripts/qa/internal-jargon.mjs --dir extensions/iceelse-clipper/src` | `0` TS; `100%` test (Side Panel đồng bộ, YouTube `?t=`, Highlighter 1px `0.5` + lemma + `caretPositionFromPoint` + debounce); bundle **`< 75 KB`**; `minimum_chrome_version: "116"`; `0` jargon. |
| **`GV5`** | Đóng Đợt 1 Vocab | `npm run verify:all; $env:PERF_STRICT='1'; npx playwright test e2e/vocab-studio.spec.ts; node scripts/qa/tap-targets.mjs --routes vocab,vocab/study` | 17 E2E cũ + `e2e/vocab-studio.spec.ts` **100% PASS**; `tap-targets = 0`; `INP ≤ 200 ms` (`CPU ×4`); `CLS = 0` thẻ tra & `≤ 0.02` trang; `0` axe; `0 px` tràn 4 khổ × 2 theme; **2 Reviewer chấm mù `≥ 9.0/10` (`0 CHẶN, 0 NẶNG`)**. |
| **`GA0`** | Khóa Hợp Đồng Atmosphere *(sau `GV5`)* | `npx tsc --noEmit -p .; npm run qa:contrast; npm run qa:jargon; npm test -- --run` | `tsc = 0`; `contrast.mjs` kiểm đủ **7 bảng màu** + `on-accent` (fail-fast `< 15` token) đạt **`0` cặp lỗi**; `docs/10` khớp `160/240/400ms`; `qa:jargon = 0`; toàn bộ vitest xanh. |
| **`GA2`** | Sau Chặng `A2` | `npx tsc --noEmit -p .; npx tsc --noEmit -p tsconfig.functions.json; npm test -- --run` | `100%` vitest pass (gồm `bgmEngine`, `ambientSynth`, `duckingCoordinator`, `sfx.test.ts:83` cập nhật, `fxTier` v2, `functions/vault/vault.test.ts`); `0` rò `AudioContext`. |
| **`GA3`** | Sau Chặng `A3` | `npx tsc --noEmit -p .; npm test -- --run; npm run build; node scripts/qa/size-budget.mjs --strict-leaks; npm run qa:colors; npm run qa:contrast; npm run qa:jargon` | `tsc = 0`; `vitest 100%`; `Precache ≤ 1500 KiB`; `JS #/ ≤ 250 KB gz`; `CSS ≤ 130 KB`; `colors=0`; `contrast=0` (7 bảng); `jargon=0`; `theme-boot.js` `0` lỗi CSP; thẻ đọc `alpha = 1`. |
| **`GA4`** | Đóng Toàn Dự Án V4 | `npm run verify:all; $env:PERF_STRICT='1'; npx playwright test e2e/atmosphere.spec.ts` + **4 ca kiểm tay iPhone thật** | Toàn bộ 18+ bộ E2E (gồm 17 bộ cũ sau đổi `light` + `vocab-studio` + `atmosphere`) **100% PASS**; 10× FOUC `CLS=0` & `0` lỗi CSP; `INP ≤ 200 ms`; `axe = 0` 5 Không Gian; `0 px` tràn 4 khổ; **4 ca iPhone thật ghi `PROGRESS.md`**; **2 Reviewer chấm mù `≥ 9.0/10` (`0 CHẶN, 0 NẶNG`)**. |

---

## 4. Rubric Chấm Mù 2 Reviewer Độc Lập (`GV5` & `GA4`)

- **Bắt buộc khác dòng model với Builder (`Neon`):** `Reviewer A = gemini-4-carbon-high` (port Preview `+40`), `Reviewer B = gemini-4-hydrogen-xhigh` (port Preview `+70`).
- **Quy tắc chống rò trên `swarm` board:** Tuyệt đối **KHÔNG** đăng điểm số, lỗi hay kết luận lên bảng tin `swarm`! Chỉ ghi toàn bộ kết quả vào `D:\English\docs\dieu-phoi-iceelse-v4\REVIEW-<CONG>-A.md` / `REVIEW-<CONG>-B.md`, rồi đăng đúng 1 dòng lên board: `"Đã ghi xong file REVIEW-<CONG>-A.md"`. Cấm đọc file của reviewer còn lại.
- **6 tiêu chí chấm (thang 10, ngưỡng ĐẠT: tổng có trọng số `≥ 9.0/10`, không tiêu chí nào `< 8.5`, `0 CHẶN`, `0 NẶNG`):**
  1. Đúng Spec & Bất biến cứng (`×3`) — kiểm chéo từng `INV-*` & `BV-*`/`BA-*`
  2. Chất lượng trải nghiệm & thẩm mỹ ảnh chụp (`360/375/390/1280` × 2 theme / 5 Không Gian) (`×2`)
  3. Độ bền dữ liệu, đồng bộ, offline & an toàn bảo mật (`×2`)
  4. Hiệu năng thực tế (`INP`, `CLS`, `FPS`, `Precache`, `0` rò `AudioContext`) (`×1.5`)
  5. Ngôn ngữ `tuoi-teen`, A11y & không phá 17 E2E gốc (`×1.5`)
