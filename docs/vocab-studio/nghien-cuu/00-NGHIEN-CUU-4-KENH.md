# Nghiên Cứu 4 Kênh — Phương Pháp Học Từ Vựng, API Dịch Miễn Phí Theo Ngữ Cảnh, Chuẩn Mỹ & Chrome Extension MV3

> Thực hiện theo `/brainstorm` §5 (Tầng L — đủ 4 kênh: Web & Khoa học SLA + API miễn phí 2026, GitHub `gh`, Mạng xã hội/Người học thật, và Skill Design IceElse). Tích hợp cả các phát hiện đối chiếu nền tảng Cloudflare từ `Claude Opus 5.5` (`peer-R1`).

---

## Kênh 1 — Web: Khoa Học Ghi Nhớ Từ Vựng (14 Phương Pháp) & Khảo Sát API Dịch Miễn Phí 2026

### 1.1 Đánh Giá & Chọn Lọc 14 Phương Pháp Học Từ Vựng Cho IELTS Academic 6.0 → 8.0+

Đối chiếu trên **Technique Feature Analysis (TFA)** (Nation & Webb 2011), **Four Strands** (Nation), **Involvement Load Hypothesis (ILH)** (Laufer & Hulstijn 2001), **Dunlosky et al. (2013)**, **Dual Coding & Concreteness Effect** (Paivio), **Production Effect** (MacLeod 2010), **Semantic Interference** (Tinkham 1993) và **Episodic Integration**:

| # | Phương pháp | Cơ chế khoa học & Bằng chứng | Điểm mạnh | Điểm yếu / Bẫy nếu dùng đơn lẻ | Quyết định hợp nhất trong IceElse |
|---|---|---|---|---|---|
| 1 | **Spaced Repetition (FSRS-6)** | Lặp lại ngay sát ngưỡng quên (`ts-fsrs` giảm 20–30% lượt ôn so với SM-2; Dunlosky hạng High). | Tối ưu lịch nhớ dài hạn. | Bỏ vài ngày dễ thành núi nợ đỏ; không tự dạy cách dùng trong ngữ cảnh. | **LÕI** — Dùng chung `ts-fsrs@6.0.0` + Recovery `R` giảm dần (`D-MAX-07`) + DR phân tầng `0.88 / 0.91`. |
| 2 | **Active Recall / Testing Effect** | Tự truy xuất từ trí nhớ tạo đường mòn thần kinh mạnh gấp nhiều lần đọc lại (Roediger & Karpicke). | Đòn bẩy nhớ sâu #1. | Chỉ nhận diện 1 chiều Anh→Việt sẽ tịt ngòi khi viết/nói. | **LÕI** — Flashcard 4 nút chuẩn + thang 4 bậc tiến hóa sang chủ động sản xuất. |
| 3 | **Sentence Mining (`i+1`) + Multi-Sense** | Học từ gắn câu thật gặp lúc đọc/xem video (Refold, Nation Meaning-focused Input). | Nắm đúng ngữ pháp, giới từ, sắc thái trang trọng (register) và phân biệt từ đa nghĩa. | **Bẫy Context Clue:** nhìn quen câu đoán mò nghĩa; câu quá dài gây loãng. | **LÕI + VÁ BẪY** — Bắt đúng 1 câu (`≤ 280` ký tự) + timestamp YouTube; ẩn câu nguồn sau 1 chạm ở mặt trước Flashcard; lưu **nhiều thẻ nghĩa (Multi-Sense)** cho 1 từ đa nghĩa. |
| 4 | **Lexical Chunks / Collocations** | Stuart Webb & Michael Lewis: người bản xứ lưu trữ & truy xuất theo cụm từ. | Diệt lỗi dịch word-by-word Việt→Anh; ăn thẳng điểm Lexical Resource Band 7.5–8.5. | Người mới hay chỉ bôi đen 1 từ đơn. | **LÕI** — Hỗ trợ lưu cả cụm 2–5 từ; từ đơn tự kèm 2–4 collocations từ Vault/`Datamuse` + chế độ **Collocation Builder**. |
| 5 | **Involvement Load Hypothesis (Micro-Output)** | Laufer & Hulstijn (2001): tác vụ đòi *Need + Search + Evaluation* (tự đặt câu gốc) cho độ bền trí nhớ cao nhất. | Biến vốn từ thụ động thành từ chủ động viết/nói được. | Bắt đặt câu mọi từ ngay Ngày 0 gây kiệt sức. | **HỢP NHẤT BẬC 4** — Bật **Micro-Output** (viết 1 câu 8–25 từ + `surfaceLint.ts`) khi `stability ≥ 14 ngày` hoặc gắn sao *"Ưu tiên Viết/Nói"*. |
| 6 | **Story / Mini-Paragraph Weaving (Episodic Integration)** | Ghép 3–5 từ mới học vào 1 đoạn văn ngắn có mạch ý (40–80 từ) kích hoạt liên kết ngữ nghĩa sâu và trí nhớ cốt truyện. | Nhớ chùm từ theo mạch câu chuyện + luyện trực tiếp diễn đạt IELTS Writing/Speaking. | Chỉ làm được khi đã hiểu sơ nghĩa từng từ lẻ. | **HỢP NHẤT CHẾ ĐỘ LUYỆN** — Chế độ **Story Weaver**: chọn 3–5 từ `young/learning` viết 1 đoạn 40–80 từ → kiểm tức thì `surfaceLint.ts` + nút 1 chạm xuất gói chấm tự nhiên sang Claude/Gemini chat (0 đồng theo `B.3`). |
| 7 | **Dual Coding & Concreteness Gate** | Paivio: kênh ngôn ngữ + thị giác nhân đôi dấu vết nhớ; nhưng *Concreteness Effect* khiến ảnh stock cho từ trừu tượng C1 phản tác dụng. | Tăng mạnh tốc độ gợi nhớ cho danh từ/động từ trực quan & ký ức ngữ cảnh bài đọc. | Tự động sinh ảnh cho mọi từ trừu tượng gây nhiễu, chậm và tốn quota. | **HỢP NHẤT CÓ CỔNG** — `concrete` → chọn 1/3 ảnh thật (Pexels/Wikimedia); `abstract` → không ép ảnh lúc lưu, mở nút *"Vẽ ảnh liên tưởng"* (FLUX.1 Schnell) khi cần/Leech; luôn cho dán `Ctrl+V` ảnh ngữ cảnh. |
| 8 | **Production Effect & Phonological Loop (Giọng Mỹ)** | MacLeod et al. (2010) + Baddeley: nghe chuẩn + đọc to thành tiếng tạo dấu vết vận động khớp miệng bền hơn đọc thầm. | Vừa nhớ từ lâu vừa sửa phát âm Mỹ (`en-US`) và phản xạ nghe. | Không phải lúc nào cũng tiện nói to. | **HỢP NHẤT + AUDIO WALK** — Ưu tiên **US IPA + Audio Mỹ** tự phát khi lật thẻ (có nút tắt tiếng) + chế độ **Hands-Free Audio Walk** (đọc từ → ngưng 3s tự nhớ/đọc to → đọc nghĩa & ví dụ). |
| 9 | **Semantic Interference Guard + Contrastive Duel** | Tinkham (1993): học nhiều từ đồng nghĩa mới cùng ngày gây nhiễu ngược; chỉ nên đối chiếu sắc thái **sau khi** mỗi từ đã có chỗ đứng riêng. | Chặn lẫn lộn từ gần nghĩa (*mitigate / alleviate / aggravate*), rèn chọn từ chuẩn xác Band 8. | Học 5 từ đồng nghĩa chung 1 buổi đầu sẽ rối mù. | **HỢP NHẤT 2 PHA** — Pha `New`: tự giãn từ đồng nghĩa cách ≥ 2 ngày; Pha `stability ≥ 7 ngày`: mở chế độ **Contrastive Duel** phân biệt sắc thái 2–3 từ gần nghĩa. |
| 10 | **Morphology / Etymology & Word Family Lab** | Nắm họ từ (`mitigate → mitigation → mitigating`) và gốc Latin/Hy Lạp nhân 1 từ thành 3–5 dạng từ dùng linh hoạt cho Paraphrase. | Tăng tốc đọc đoán nghĩa từ mới + làm chủ Word Form. | Nhồi nhét lên mặt thẻ gây rối mobile. | **HỢP NHẤT** — Chip Họ từ ở mặt sau + chế độ **Word Family Lab** (điền đúng dạng danh/động/tính/trạng từ vào câu). |
| 11 | **Fluency Development (Speed Recall 60s)** | Nation's 4th Strand: luyện tốc độ truy hồi dưới áp lực thời gian nhẹ **chỉ trên từ đã biết** giúp tự động hóa truy cập từ vựng. | Bật ra từ `< 2 giây` khi nói Speaking / đọc gấp Reading. | Dùng cho từ chưa thuộc sẽ gây đoán bừa. | **HỢP NHẤT CHẾ ĐỘ LUYỆN** — **Speed Fluency 60s** chỉ rút từ nhóm `young / mature / mastered`, chấm phản xạ `< 2s/từ`. |
| 12 | **Spaced Incidental Re-encounter (Web Highlighter)** | Nation & Webb: gặp lại từ đã lưu 6–10 lần trong ngữ cảnh tự nhiên ngoài đời thực củng cố trí nhớ mạnh hơn chỉ gặp trong app. | Biến mọi trang báo Chrome thành môi trường ôn thụ động không tốn sức. | Nếu tô màu loè loẹt sẽ gây khó chịu khi đọc. | **HỢP NHẤT TÙY CHỌN** — Gạch chân mờ tinh tế trên Chrome Extension cho từ `learning/young` (mặc định tắt/bật 1 click), di chuột xem nghĩa & đếm số lần gặp lại. |
| 13 | **Keyword Method (Mnemonic) cho Leech** | Gắn móc âm thanh–hình ảnh kỳ lạ cho từ cứng đầu quên mãi. | Phá vỡ bế tắc cho từ `lapses ≥ 3`. | Cồng kềnh nếu dùng đại trà. | **GIỮ RIÊNG CHO RESCUE MODE** (`lapses ≥ 3`). |
| 14 | **Rote Word-List Cramming & One-Click Auto-Flood** | Học vẹt danh sách rời / lưu 100 từ ném thẳng vào SRS không lọc. | Thành tựu giả (*Collector's Fallacy*). | Review Hell → bỏ app. | **LOẠI BỎ** — Chặn bằng Phễu Hộp Thư Chờ (Inbox) + Van tải ≤ 15 thẻ mới/ngày. |

---

### 1.2 Khảo Sát Toàn Diện 7 Nguồn API Dịch Ngữ Cảnh, Từ Điển & Phiên Âm Mỹ Miễn Phí (2026)

| # | Nguồn API | Chi phí & Hạn mức Free (2026) | Điểm mạnh nhất | Điểm yếu / Bẫy thực chiến | Vai trò trong Phễu Dịch 5 Tầng |
|---|---|---|---|---|---|
| 1 | **Vault 16.500 từ IceElse** (`lex-idx.json.gz` + `lex-shard-*.json.gz`) | **0 đồng · Không giới hạn · Offline 100%** | Có sẵn `ipaUs`, `ipaUk`, nghĩa Việt học thuật, CEFR, collocations, word family, ví dụ, audio `.mp3/.m4a`. | Chạy giải nén trên Workers Free dễ vượt trần `10 ms CPU` (`BV-13`); chưa phân giải nghĩa theo câu báo mới. | **Tầng 0 (Client-side `0 ms`)** — tra tức thì ở trình duyệt trước khi gọi mạng. |
| 2 | **Google Translate endpoint** (`translate.googleapis.com/translate_a/single?client=gtx&dt=t&dt=bd`) | **0 đồng · 0 key** (throttle theo IP ~80–100 req/giờ burst) | Trả tức thì `~150 ms` cả **bản dịch trọn câu** lẫn **bảng ĐA NGHĨA phân theo từ loại (`dt=bd`)**; tiếng Việt rất sát. | Unofficial endpoint, gọi từ shared egress IP Cloudflare dễ dính `429` nếu không đệm (`BV-16`). | **Tầng 1 Dịch Tức Thì** — Extension gọi trực tiếp bằng IP nhà Bang (không bị shared IP); Web gọi qua Pages Function có đệm `dict_cache` D1 (30 ngày). |
| 3 | **Free Dictionary API** (`api.dictionaryapi.dev`) + **Wiktionary REST** + **Merriam-Webster API** | `dictionaryapi.dev`: 0 key (`450/5p/IP`); Wiktionary: 0 key; Merriam-Webster: **1.000 req/ngày** (free key). | Lấy **US IPA**, **audio giọng Mỹ (`-us.mp3` / MW native US audio)**, định nghĩa Anh–Anh đa nghĩa theo từ loại, ví dụ. | `dictionaryapi.dev` là server cộng đồng không SLA; shared IP Cloudflare dễ `429` nếu thiếu cache; MW dùng ký hiệu respelling nên ưu tiên IPA từ Wiktionary/DictionaryAPI và audio Mỹ từ MW/DictionaryAPI. | **Tầng 1 Từ Điển & Chuẩn Mỹ** — luôn đệm kết quả theo `lemma` trong bảng `dict_cache` D1. |
| 4 | **Datamuse API** (`api.datamuse.com`) | **0 đồng · 0 key · 100.000 req/ngày** | Hạ tầng cực ổn định; xuất sắc cho `rel_syn` (đồng nghĩa) và `rel_jja`/`rel_jjb`/`rel_trg` (collocations). | Không có nghĩa Việt hay IPA. | **Tầng 1 Collocation & Đồng nghĩa** (bổ sung cho Tinkham Guard & Collocation Builder). |
| 5 | **Google Gemini API Free Tier** (AI Studio, dòng Flash / Flash-Lite hiện hành, cấu hình qua biến `GEMINI_MODEL`) | **0 đồng · Không cần thẻ** (free tier per-project, kiểm thực tế trên AI Studio Rate Limit Console; lưu ý Google có thể dùng dữ liệu free tier cải tiến mô hình → chỉ gửi câu tiếng Anh công khai). | **#1 về tiếng Việt tự nhiên & chọn đúng nghĩa theo ngữ cảnh câu nguồn**, hỗ trợ Structured JSON cực chuẩn, phân tách nhiều nghĩa rõ ràng. | Free tier bị giới hạn RPM/RPD theo đợt (legacy 2.5 bị siết 20–500 RPD; nên chọn dòng Flash/Flash-Lite mới nhất đang mở trên AI Studio). | **Tầng 2 AI Booster #1 (Tùy chọn dán `GEMINI_API_KEY` free)** — ưu tiên gọi đầu tiên khi có câu nguồn cần giải nghĩa theo context. |
| 6 | **Groq API Free Tier** (cấu hình `GROQ_MODEL`: `openai/gpt-oss-20b` hoặc dòng `qwen3.8` / `qwen3` hiện hành trên Free Plan — *không hard-code `llama-3.3-70b-versatile` vì đã rút khỏi Free Plan từ giữa 2026*) | **0 đồng · Không cần thẻ · 1.000 req/ngày · 30 RPM · 200.000 tokens/ngày** *(kiểm Console > Settings > Limits hoặc `GET /openai/v1/models`)* | Độ trễ cực thấp `< 300 ms`, phù hợp cho popup dịch nhanh `Alt+Q` khi đọc web. | Giới hạn TPM `8.000 tokens/phút` và trần theo model hay thay đổi trên Free Plan → bắt buộc cấu hình qua biến `GROQ_MODEL` + có fallback `env.AI`. | **Tầng 2 AI Booster #2 (Tùy chọn dán `GROQ_API_KEY` free)** — dự phòng siêu tốc khi Gemini hết RPD hoặc cần độ trễ thấp nhất. <!-- peer-R1 --> |
| 7 | **Cloudflare Workers AI Free** (`env.AI` — **`@cf/qwen/qwen3-30b-a3b-fp8`** + fallback `@cf/meta/llama-3.1-8b-instruct` + `@cf/black-forest-labs/flux-1-schnell`) | **0 đồng · Không cần thẻ · 10.000 Neurons/ngày** (reset 00:00 UTC, không tự trừ tiền). | **Cắm sẵn trực tiếp qua binding `env.AI` không cần quản lý API key ngoài!** Dòng **Qwen** xử lý dấu tiếng Việt, thành ngữ và sắc thái vượt trội hẳn Llama (không bị phình sub-token tiếng Việt); `flux-1-schnell` tốn chỉ `~43.2 neurons`/ảnh 512×512 4 steps. | Giới hạn 10.000 neurons/ngày dùng chung text + ảnh → phải đặt trần trong `daily_quotas` D1 (≤ 15 ảnh/ngày, ≤ 150 lượt dịch AI/ngày). | **Tầng 2 AI Mặc Định (Cắm sẵn 0 key ngoài)** + **Nguồn vẽ ảnh liên tưởng Leech/Abstract**; nếu hết sạch AI rơi về **MyMemory API** (50k ký tự/ngày với email) + Google `dt=bd`. |

*(Ghi chú về DeepL API Free: đã hỗ trợ tiếng Việt nhưng đòi xác minh thẻ/khu vực và hạn mức 500k ký tự có thể không gia hạn miễn phí vĩnh viễn trên tài khoản mới → không đưa vào luồng bắt buộc để đảm bảo 0 thẻ 100%.)*

### 1.3 Giới Hạn Nền Tảng Cứng (Đã Kiểm Chứng Code & Tài Liệu Chính Thức)
- **Cloudflare D1 Free:** 5 GB tổng (≤ 500 MB/DB), 5M rows read/ngày, 100k rows write/ngày. **R2 Free (`VAULT_BUCKET`):** 10 GB, 1M Class A + 10M Class B/tháng, 0 egress.
- **Cloudflare Workers/Pages Functions Free (`BV-13`, `BV-14`):** Trần **`10 ms` CPU/lần gọi** (thời gian chờ I/O `fetch`/D1/R2/AI không tính CPU, nhưng giải nén gzip + `JSON.parse` lớn thì có → cấm chạy Tầng 0 Vault trên server!). Không có `<canvas>`/`OffscreenCanvas` phía server → ảnh chọn từ Pexels/Wikimedia lưu nguyên bản cỡ nhỏ (`≤ 150 KB`) vào R2; ảnh dán `Ctrl+V` nén WebP `≤ 80 KB` tại client. <!-- peer-R1 -->
- **Merriam-Webster Dictionary API Audio (`BV-21`):** File audio trả về nằm trên `media.merriam-webster.com/audio/prons/en/us/mp3/<subdir>/<base>.mp3`, trong đó `<subdir>` bắt buộc giải theo luật riêng (`bix` → `bix`, `gg` → `gg`, bắt đầu bằng số/ký tự `_` → `number`, còn lại → chữ cái đầu) và đôi khi thiếu CORS nếu gọi trực tiếp từ browser → luôn tải proxy ở Pages Function lưu sang R2. *(Nguồn: dictionaryapi.com/products/json)* <!-- peer-R1 -->
- **Safari iOS PWA & Audio Walk (`BV-22`):** Trên iOS Safari PWA, `window.speechSynthesis` KHÔNG nối vào `MediaSession` lock-screen và bị hệ điều hành ngắt timers ngay khi khóa màn hình hoặc ra nền; đồng thời `AudioContext` bị treo khi tắt màn hình. Chỉ `<audio>` / `new Audio()` kết hợp `navigator.audioSession.type = 'playback'` (đã có `ensurePlaybackAudioSession()` ở `trackPlayer.ts:129`) + `navigator.mediaSession` mới phát nền ổn định; với từ thiếu MP3 buộc phải giữ màn hình sáng (`WakeLock`) hoặc thông báo rõ giới hạn nền trên iOS. *(Nguồn: developer.apple.com / WebKit AudioSession)* <!-- peer-R1 -->
- **Cloudflare Zero Trust Access (`BV-19`):** Service Token miễn phí (gói Free 50 seats), **bắt buộc dùng policy Action = `Service Auth`** riêng cho `/api/ext/*` (policy `Allow + email` sẽ trả trang login HTML 302) và server phải kiểm JWT `Cf-Access-Jwt-Assertion` + `X-IceElse-Key`. <!-- peer-R1 -->
- **Chrome MV3 (`BV-03`, `BV-17`, `BV-23`):** Service Worker ngủ sau 30s (cấm giữ queue trong RAM; dùng `chrome.storage.local` + `chrome.alarms`). `chrome.sidePanel.open()` yêu cầu Chrome ≥ 116 (`minimum_chrome_version: "116"`) và phải gọi đồng bộ ở đầu listener user gesture (không `await` trước). **Quan trọng cho Dịch Ngay:** Background SW chỉ gọi được `translate.googleapis.com` mà không dính CORS khi khai báo tường minh `"https://translate.googleapis.com/*"` trong `host_permissions` của `manifest.json` (bên cạnh `"https://iceelse.pages.dev/*"`). *(Nguồn: developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)* <!-- peer-R1 -->
- **IceElse CSP & Ngân sách PWA:** `connect-src 'self'`, `img-src 'self' data: blob:`, `media-src 'self' blob:`, `script-src 'self'` (`vite.config.ts:46-57`). Precache hiện `1312.82 / 1500 KiB` (chỉ còn dư `~187 KiB`).

---

## Kênh 2 — GitHub (`gh search`): Đối Chiếu Các Dự Án SOTA & Code Cục Bộ

Thực hiện qua `gh repo view` / `gh search repos` ngày 27/11/2026:

| Repo / Dự án | Stars | Pattern tinh hoa áp dụng | Điểm yếu / Lý do vượt qua |
|---|---:|---|---|
| **`crimx/ext-saladict`** | **13.454** | Chế độ tra/dịch nổi đa nguồn linh hoạt (phím tắt, giữ `Alt`, chuột phải, ghim panel) không làm vỡ trang gốc. | Không có FSRS-6, không đồng bộ iPhone PWA, không gắn lộ trình IELTS. |
| **`mengxi-ream/read-frog`** | **10.561** | Dịch song ngữ đẹp, Notebase FSRS (Issue `#1510`, `#644` nhấn mạnh tầm quan trọng của cache từ điển và quản lý sổ từ gọn). | Gói Free giới hạn ~10 notes & 10 MCP calls/ngày; lệ thuộc hạ tầng bên thứ 3. |
| **`yomidevs/yomitan`** | **2.965** | Tra từ điển local `0 ms` trước, bóc gốc từ (de-inflection), trích trọn câu mining. | "Config Hell" cài gói thủ công; IceElse đã có sẵn **16.500 từ Vault** cài sẵn. |
| **`killergerbah/asbplayer`** | **1.542** | Trích xuất phụ đề + mốc giây YouTube để mở lại đúng khoảnh khắc nghe thấy từ. | Nặng nếu tải cả bộ parser video; ta chỉ cần `< 30` dòng đọc `.ytp-caption-segment` + `video.currentTime`. |
| **`open-spaced-repetition/ts-fsrs`** | **895** | Lõi FSRS-6 chuẩn TypeScript đã tích hợp sẵn ở `src/core/srs/fsrsAdapter.ts`. | Dùng chung 100% lõi hiện có, không tạo SRS song song. |
| **`D:\EnglishVaultWeb` (Vocabloom cục bộ của Bang)** | *(Local)* | UX thực chiến đã kiểm chứng: không click-to-flip nhầm để copy được chữ trên thẻ; Rescue Mode; chọn ảnh lai Pexels + FLUX.1; Side Panel Chrome. | Chạy Express `localhost:3100` chỉ dùng trên PC khi bật server tay; không có iPhone PWA; không kết nối 18 mode IceElse. |

---

## Kênh 3 — Mạng Xã Hội (Reddit `r/Anki`, `r/languagelearning`, `r/IELTS`, Hacker News, Cộng Đồng Việt)

5 lý do lớn nhất khiến người học từ vựng bỏ cuộc & thuốc giải trong IceElse Vocab Studio:

1. **Collector's Fallacy / "Nghĩa địa từ vựng"** *(Reddit `r/languagelearning`, `r/Anki`, eJOY Việt)* → Lưu quá dễ nên ôm 400 từ không học → **Chặn bằng Phễu Hộp thư chờ (Inbox) + Van tải ≤ 15 thẻ mới/ngày**.
2. **Review Hell (Núi thẻ nợ đỏ)** *(Reddit `r/Anki`, MochiMochi Việt)* → Bận 4 ngày mở lại thấy 200 thẻ đỏ → **Dùng chung Vòng Phục Hồi `D-MAX-07`** (ẩn nợ đỏ, cứu thẻ `R ≈ 0.70–0.89` trước, tạm dừng thẻ mới).
3. **Context Clue Cheating (Thuộc vị trí câu chứ không thuộc từ)** *(Reddit `r/Anki`)* → Mặt trước hiện cả câu dài nên đoán theo quán tính → **Ẩn câu nguồn sau 1 chạm ở mặt trước Flashcard + luân phiên câu IELTS thứ 2 ở Cloze**.
4. **Abstract Image Trap & Mono-Sense Overwrite** *(Reddit `r/languagelearning`, `r/Anki`)* → Ảnh stock vô nghĩa cho từ trừu tượng; lưu lại từ đa nghĩa bị đè mất nghĩa trước → **Concreteness Gate** + **Hồ sơ Đa Nghĩa (Multi-Sense)** giữ trọn mọi ngữ cảnh.
5. **Xung đột popup Extension & Mỏi ngón tay trên điện thoại** *(Hacker News, `r/chrome_extensions`)* → 2 extension dịch đè nhau, thẻ trên mobile khó chạm 1 tay → **Shadow DOM + chế độ kích hoạt tùy chỉnh (`Alt+Q` / `Alt+S` / giữ `Alt` / Side Panel)** + **4 nút chấm dính vùng ngón cái dưới đáy iPhone**.

---

## Kênh 4 — Skill Design (`frontend-design` + Hệ Token `D:\English\src\design\tokens.css`)

> Ghi chú: MCP `mobbin` không nối trong phiên này; áp dụng trực tiếp `frontend-design` đồng bộ 100% hệ **Focus Arcade / Editorial Academic** đạt `9.35/10` (Cổng G7) của IceElse.

### 4.1 Token, Typography & Chống AI-Slop
- **100% CSS token hiện hành (`src/design/tokens.css`), `0` màu cứng (`qa:colors = 0`):** `--color-bg`, `--color-surface`, `--color-surface-2`, màu nhận diện `--color-vocab`, 4 màu đánh giá chuẩn AA `--color-wrong / --color-partial / --color-correct / --color-info`.
- **Typography đã khóa (`L-8`):** `--font-display` (`Baloo 2`) cho từ vựng chính, `--font-ui` (`Be Vietnam Pro`) cho UI, `--font-reading` (`Source Serif 4`, `< 72ch`, `leading 1.7`) cho câu ngữ cảnh mining, `--font-mono` (`JetBrains Mono`) cho phím tắt & số ngày ôn, `--font-ipa` cho phiên âm Mỹ `/.../`.
- **Chanel's Restraint Rule:** Màn học Flashcard **0 mascot, 0 biểu đồ thừa, 0 gradient trang trí** — chỉ thanh tiến độ mảnh + 1 thẻ trung tâm sạch + vùng hành động 1 chạm ở đáy. Màn `/vocab` đúng **1 CTA chính (`Ôn ngay · N thẻ đến hạn`)** + 1 ô **Dịch & Lưu nhanh** ở đầu trang.
- **Micro-copy tiếng Việt sạch & Nâng cấp `qa:jargon`:** Mở rộng regex `JARGON` trong `scripts/qa/internal-jargon.mjs:11-12` ở `GV0` để bắt triệt để `\bAPI\b|\bD1\b|\bR2\b|\bMCP\b|IndexedDB|\bOAuth\b|\bLeech\b|Concreteness|Service Token` và hỗ trợ quét cả `extensions/iceelse-clipper/src` (`peer-R1`). Bảng thay thế bắt buộc:
  - `Inbox` → **Hộp thư chờ** · `FSRS / SRS` → **Lịch ôn thông minh** · `Leech / Rescue` → **Từ hay quên · Giải cứu** · `Multi-Sense` → **Các nghĩa theo ngữ cảnh** · `Story Weaver` → **Ghép từ viết đoạn** · `Audio Walk` → **Nghe ôn rảnh tay** · `Service Token` → **Mã kết nối tiện ích Chrome**.

### 4.2 Khung Bố Cục (Mobile `375/390px` · Desktop `1280px` · Extension Popup/Side Panel `360px`)

```text
[MOBILE 375/390px — PHÒNG FLASHCARD]        [CHROME EXTENSION — POPUP DỊCH NGAY (Shadow DOM)]
┌──────────────────────────────────┐        ┌────────────────────────────────────┐
│ ←  12 / 20  ▓▓▓▓▓▓░░░░  🔊US  ⋯ │ 52px   │ mitigate  /ˈmɪt.ə.ɡeɪt/  🔊 Mỹ  ✕ │
├──────────────────────────────────┤        ├────────────────────────────────────┤
│   [C1 · Động từ]   [Bậc 1 · Nhớ] │        │ ★ ĐÚNG NGỮ CẢNH CÂU NÀY (Động từ)  │
│                                  │        │ Làm dịu bớt, giảm nhẹ hậu quả      │
│          mitigate                │        │ “Chính sách nhằm giảm nhẹ biến...” │
│      /ˈmɪt.ə.ɡeɪt/  🔊 Mỹ (UK)  │        │ • mitigate the adverse effects     │
│                                  │        ├────────────────────────────────────┤
│   [👁 Hiện câu ngữ cảnh gốc]     │        │ ▾ Xem thêm 2 nghĩa/ngữ cảnh khác   │
│   ── (sau khi bấm Hiện đáp án) ──│        │ [+ Lưu Hộp thư]  [★ Lưu & Học ngay]│
│   Làm dịu bớt, giảm nhẹ hậu quả  │        └────────────────────────────────────┘
│   To make less harmful or severe │
│   • mitigate the adverse effects │        [DESKTOP 1280px — SỔ TỪ /vocab]
│   “Policies to mitigate climate…”│        ┌────────┬───────────────────────────────────┐
│   [Ảnh gợi nhớ nếu có]           │        │Sidebar │ Sổ Từ Cá Nhân  [🔍 Dịch/Tra Ctrl+K]│
├──────────────────────────────────┤        │IceElse │ [Ôn ngay · 18 thẻ]  [Phòng Tập ▾] │
│ [      Hiện đáp án (Space)     ] │        │240px   ├───────────────────────────────────┤
│  hoặc sau khi mở đáp án:         │        │        │ [Cần ôn][Hộp thư 6][Kho][Cứu][Mạng]│
│ [Chưa] [Khó] [Nhớ] [Rất dễ]      │ 76px   │        ├─────────────────┬─────────────────┤
│  10p    2ng   5ng    12ng        │        │        │ Danh sách thẻ   │ Hồ sơ Đa Nghĩa  │
└──────────────────────────────────┘        │        │ (lọc độ bền/tag)│ IPA Mỹ · Audio  │
(Thẻ bôi đen copy tự do, không lật          │        │                 │ Nhiều ngữ cảnh  │
 nhầm; thanh đáy ≥48px thumb-zone)          └────────┴─────────────────┴─────────────────┘
```
