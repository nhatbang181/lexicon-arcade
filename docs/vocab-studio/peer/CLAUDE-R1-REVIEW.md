# CLAUDE-R1 · Phản biện đối lập khác hãng — Vocab Studio

> Reviewer: Claude Opus 5.5 (Claude Code, 27/11/2026) · Bộ được soi: `00-DOC-TRUOC`, `01-SPEC` §4.1, §4.5, `02-LUAT`, `03-PLAN` §2, `peer/PEER-R1-REPLY` (Gemini Hydrogen 9.2/10).
> Kết luận: kiến trúc (Hướng B) đúng. Nhưng có **2 lỗ dữ liệu thật** (định danh nghĩa không ổn định, cache ngữ cảnh) và **1 lỗ thứ tự làm** (extension — thứ Bang cần nhất — đến Chặng V4 mới có). Các vá dưới đây là **ràng buộc**, nhạc trưởng áp ở `GV0`.

## Điểm: 8.4 / 10 (trước vá) → 9.3 / 10 (sau vá C-VS-01..09)

## Các vá bắt buộc

| Mã | Vấn đề | Bằng chứng | Vá |
|---|---|---|---|
| **C-VS-01** | **`senseHash6` không được định nghĩa tính từ đâu.** Nếu băm từ `senseSlug` / `meaningVi` do LLM sinh, cùng một nghĩa tra 2 lần sẽ ra chữ khác (`v_reduce_severity` vs `v_lessen_impact`) → 2 thẻ trùng nghĩa, FSRS ôn đúp, vỡ chính `INV-VS-03`. | `01-SPEC:204`, `02-LUAT:12` chỉ ghi khóa `pvocab:<lemmaSlug>_<senseHash6>`, không ghi đầu vào của hash. LLM không tất định. | Hash **chỉ** từ `lemma + pos + chỉ số nghĩa trong 1 kho nghĩa cố định` (thứ tự nghĩa của Vault nếu có, không thì thứ tự `dt=bd` của Google theo từ loại, không thì Wiktionary). LLM **chỉ được chọn** 1 nghĩa trong danh sách đó (trả `matchedSenseIndex`), không tự đặt tên nghĩa mới. Khi LLM thấy nghĩa không có trong danh sách: lưu `senseKey = ctx_<hash(câu nguồn)>` và hỏi Bang "Gộp vào nghĩa X?" lần lưu sau. Thêm unit test: tra cùng từ + cùng câu 3 lần → cùng `id`. |
| **C-VS-02** | **`dict_cache` khóa theo `lemma` — đúng cho dữ liệu từ điển, nhưng nếu worker dùng chung cho kết quả LLM theo ngữ cảnh thì câu thứ 2 sẽ nhận nghĩa của câu thứ 1.** Bộ `.md` không cấm điều này. | `01-SPEC:211` (`lemma TEXT PRIMARY KEY`). | Tách bảng `context_cache (lemma, sentence_hash, payload_json, expires_at, PRIMARY KEY(lemma, sentence_hash))`. `dict_cache` cấm chứa `disambiguation`. |
| **C-VS-03** | **Không có cổng đo độ đúng nghĩa theo ngữ cảnh** — đây là lời hứa số 1 của tính năng mà không có ngưỡng nào. | `02-LUAT` GV0..GV5: không có bộ câu chuẩn. | Thêm cổng `GV-ACC`: file `data-src/vocab-golden.json` gồm **60 câu** (30 từ đa nghĩa × 2 ngữ cảnh: *address, issue, bank, mitigate, figure, scale, sound, table, run, yield…*) có nghĩa đúng đánh tay. Ngưỡng: `matched_context` đúng `≥ 90%`; khi sai thì `confidence` phải là `low` ở `≥ 50%` số ca sai (biết mình không chắc). Chạy được với từng nhà cung cấp để chọn thứ tự xoay vòng bằng số đo, không bằng cảm giác. |
| **C-VS-04** | **Thứ tự làm chậm giá trị chính.** Bang cần "đang đọc → dịch ngay → lưu". Plan để extension ở `V4` (Mốc II), sau 6 Gym engine của `V1`. Nếu dừng giữa chừng (hết quota — đã xảy ra nhiều lần), Bang có 6 chế độ ôn nhưng không có cách lưu từ khi đọc web. | `03-PLAN:25-60`. | Đổi Mốc I thành **lát dọc dùng được ngay**: Dexie v4 `personalVocab` + `/api/vocab/lookup` (pha nhanh + 1 nhà cung cấp LLM) + extension tối thiểu (`Alt+Q` popup dịch, `Alt+S` lưu vào Inbox) + màn `/vocab` Inbox + ôn bằng flashcard FSRS sẵn có. 6 Gym, Story Weaver, Word Network, ảnh AI chuyển xuống Mốc II–III. |
| **C-VS-05** | **Quyền riêng tư của extension chưa khóa được bằng luật.** `02-LUAT §3.4` nói "chỉ gửi câu công khai", nhưng extension chạy trên mọi trang (Gmail, ngân hàng, tài liệu nội bộ) — không có cơ chế nào biết câu nào công khai. | `02-LUAT:66`. | (1) Không bao giờ tự chạy trong `input`, `textarea`, `[contenteditable]`, `type=password`; (2) danh sách chặn tên miền mặc định (`mail.google.com`, `*.bank*`, `accounts.*`, trang `chrome://`) + nút "Không dịch trên trang này"; (3) chỉ gửi **câu chứa từ** (cắt tối đa 300 ký tự), không gửi cả đoạn; (4) ghi rõ trong Cài đặt nhà cung cấp nào có thể dùng dữ liệu để huấn luyện (xem mục API bên dưới). |
| **C-VS-06** | **Van 15 thẻ mới/ngày đúng, nhưng Inbox sẽ phình vô hạn** (lưu 30 từ/ngày, học 15) → sau 1 tháng Inbox 450 từ, lại thành núi nợ ở chỗ khác. | `00-DOC` D-VS-05. | Inbox hiện số tồn, và từ ở Inbox quá 30 ngày chưa học thì tự xếp xuống "Để sau" (không xóa). Khi tra lại 1 từ đang ở Inbox, nó **tự nhảy lên đầu** — gặp lại lần 2 là tín hiệu từ đáng học nhất. |
| **C-VS-07** | **Ảnh: Pexels gợi ý 3 ảnh thật cho từ cụ thể** là phần đắt (API key, R2, UI chọn) mà lợi ích thấp với từ vựng IELTS (phần lớn là từ trừu tượng B2–C1). | `01-SPEC §4.1-C`; Concreteness effect chỉ mạnh với danh từ cụ thể. | Giữ **dán ảnh `Ctrl+V`** (giá trị cao nhất, rẻ nhất). Pexels/Wikimedia và `flux-1-schnell` dời xuống Mốc III, tùy chọn. |
| **C-VS-08** | **Merriam-Webster key là "non-commercial"** và có thể yêu cầu ghi nguồn; app riêng tư thì ổn, nhưng đừng để nó thành đường audio chính. | Điều khoản MW Developer. | Audio Mỹ: Vault → dictionaryapi.dev (`-us.mp3`) → MW (tùy chọn) → giọng máy. Giữ như spec, chỉ ghi rõ MW là tùy chọn. |
| **C-VS-09** | **Hai phân hệ cùng sửa `App.tsx`, `vite.config.ts`, `tokens.css`, `DECISIONS.md`.** | Cả hai `03-PLAN`. | Vocab chạy trước; Atmosphere chỉ chạy `r-a1-asset-hunt` (ngoài Git) song song. Xem `docs/atmosphere-studio/peer/CLAUDE-R1-REVIEW.md` C-AT-08. |

## API dịch miễn phí — kết quả kiểm chứng lại (web, 27/11/2026)

Kiểm bằng gọi thật + trang chính thức. Những gì **không xác nhận được** ghi rõ "chưa xác nhận".

| Nguồn | Sự thật hiện tại | Hệ quả cho spec |
|---|---|---|
| Google `client=gtx` `dt=t,bd,md,ex,rm` | Gọi thật từ PC này với "bank" en→vi: trả dịch câu + bảng nghĩa Việt theo từ loại (`bd`) + định nghĩa (`md`) + ví dụ (`ex`). Không công bố giới hạn; quá tay thì 429/503. Bị chặn trên IP Cloudflare: chưa xác nhận. | Giữ làm **pha nhanh**, gọi từ trình duyệt/extension (IP của Bang). `bd` cũng là **kho nghĩa cố định** cho C-VS-01. |
| **Chrome Translator API** (on-device) | Ổn định từ Chrome 138, desktop, **hỗ trợ `vi`**, miễn phí không giới hạn. Không chạy trong Web Worker; trong service worker MV3 chưa xác nhận → gọi từ content script / offscreen document. | **Thêm mới:** dự phòng của pha nhanh trong extension khi `gtx` lỗi — chạy cả khi mất mạng sau lần tải model đầu. |
| Chrome Prompt API (Gemini Nano) | Ổn định cho extension nhưng **không hỗ trợ tiếng Việt**; cần 22 GB đĩa + > 4 GB VRAM hoặc 16 GB RAM. | Không dùng để dịch. (Tùy chọn thử sau: cho Nano chọn *chỉ số nghĩa* bằng tiếng Anh — không cần tiếng Việt. Không đưa vào Mốc I.) |
| **Workers AI** | Free 10.000 neurons/ngày (đúng). `@cf/qwen/qwen3-30b-a3b-fp8` có thật: 4.625 in / 30.475 out neurons mỗi 1M token → ~6,2 neurons/lượt tra (350 in + 150 out) → **~1.600 lượt/ngày nếu tắt "thinking"** (token suy nghĩ tính như output). `llama-3.1-8b-instruct` ~490 lượt; bản `-fp8-fast` ~1.500. `flux-1-schnell` 512² 4 bước ≈ 43 neurons (spec đúng). Tất cả dùng **chung** 10k. | **Đưa Workers AI lên ưu tiên #1 của pha ngữ cảnh** (không cần key, ngay trong Worker, dung lượng lớn nhất). Bắt buộc tắt thinking. Trần 150 lượt/ngày ở spec quá chặt → nâng lên 800/ngày, chừa phần cho ảnh. |
| Groq | `openai/gpt-oss-20b` (production) và `qwen/qwen3.8-27b` (preview) có thật, cùng 30 RPM / 1K RPD / 8K TPM / 200K TPD — nhưng trang ghi đó là giới hạn "Developer plan", **mức Free chưa xác nhận**. `llama-3.3-70b-versatile` tắt cho free/dev từ 16/08/2026 (spec đã bỏ — đúng). | Fallback #2: `gpt-oss-20b` trước (production ổn định hơn preview). Kiểm giới hạn thật trong console khi dán key. |
| Gemini free | Model free hiện có dòng `gemini-3.x-flash` / `flash-lite`; `2.5-flash` ngừng từ 01/12/2026. **Dữ liệu free tier được dùng để cải tiến sản phẩm.** Việt Nam được hỗ trợ. Tài liệu chính thức không còn ghi RPM/RPD free. | Hạ xuống fallback #3, chỉ gửi câu chứa từ (C-VS-05). Không hard-code tên model (đã có `GEMINI_MODEL`). |
| MyMemory | 5k ký tự/ngày ẩn danh, 50k khi có email. Thử "river bank" → **"Sông Bờ"** (sai). | **Bỏ** khỏi phễu. Dự phòng 0-AI cuối cùng là dữ liệu `gtx`/Translator API + Vault. |
| dictionaryapi.dev | Có IPA + `-us.mp3` nhưng nhiều mục audio rỗng; có lỗi 522/502/timeout tháng 8–10/2026. | Không coi là nguồn chắc chắn: timeout 1,5s, luôn có đường thay. |
| Merriam-Webster | 1.000 lượt/ngày/key, phi thương mại; URL audio `media.merriam-webster.com/audio/prons/en/us/mp3/{subdir}/{audio}.mp3` (subdir `bix`/`gg`/`number`/chữ đầu) — khớp `BV-21`. | Khi có key, **MW đứng trước dictionaryapi.dev** cho audio Mỹ (ổn định hơn). |
| Datamuse | 100k/ngày, **từ 01/02/2027 bắt buộc API key**. | Thêm biến `DATAMUSE_API_KEY` ngay từ đầu. |
| Pexels / Wikimedia | Pexels 200/giờ, 20k/tháng, phải ghi nguồn. Wikimedia không key, cần `User-Agent` có nghĩa, gọi tuần tự. | Mốc III (C-VS-07). |
| Cookie Access trong extension | Tài liệu Chrome: request tới host trong `host_permissions` được coi là same-site → cookie `CF_Authorization` **được gửi**, trừ khi Bang chặn cookie bên thứ 3. Hết phiên Access → bị chuyển hướng đăng nhập. | Có đường đơn giản hơn Service Token: dùng cookie phiên sẵn có, phát hiện 302 → mở tab đăng nhập. **Giữ Service Token** làm đường chính vì không phụ thuộc phiên; cookie làm dự phòng. |

### Phễu dịch đã sửa (thay cho `01-SPEC §4.1-A`)
1. **Pha nhanh (< 300 ms):** Vault 16.5k (client) → Google `gtx` (IP Bang) → Chrome Translator API (extension, on-device) → `dict_cache`.
2. **Pha ngữ cảnh (< 1,5 s), LLM chỉ được chọn chỉ số nghĩa trong kho nghĩa của pha nhanh (C-VS-01):** Workers AI `qwen3-30b-a3b-fp8` (thinking off, ~1.600/ngày) → Groq `gpt-oss-20b` → Groq `qwen3.8-27b` → Gemini flash-lite (nếu có key) → hiện danh sách nghĩa pha nhanh với nhãn "Chưa lọc được theo câu".
3. **IPA + audio Mỹ:** Vault → MW (nếu có key) → dictionaryapi.dev → giọng máy en-US có nhãn.
4. Bỏ MyMemory. Cache ngữ cảnh theo `(lemma, sentence_hash)` (C-VS-02).

Dung lượng thực tế cho 1 người: pha nhanh gần như không giới hạn; pha ngữ cảnh ~1.600 lượt/ngày chỉ riêng Workers AI, dư xa nhu cầu đọc báo.

---

## Vòng sâu — research đủ 4 kênh (27/11/2026, chiều)

Nguồn: `nghien-cuu/01-CLAUDE-DOI-THU-MXH-KHOA-HOC.md` (14 đối thủ, mạng xã hội, khoa học 10 chế độ), `nghien-cuu/02-CLAUDE-GITHUB.md`, `nghien-cuu/03-CLAUDE-DESIGN.md` (frontend-design + tuoi-teen, wireframe 360/375 px). Các vá dưới **thay thế** vá cùng chủ đề ở trên.

### Định vị (thay đổi lớn nhất)
Năm 2026, chuỗi "bôi đen → dịch AI → lưu → SRS → tô lại từ" đã là hàng phổ thông (Read Frog, ReadLingo, Memdora, Gato…). **Số chế độ học không phải lợi thế.** Lợi thế của IceElse phải là: (1) **nghĩa Việt đúng câu** có lưới an toàn, (2) **collocation IELTS + đối chiếu Việt–Anh**, (3) **không bao giờ để Bang ngập nợ thẻ** — lý do số 1 người học bỏ các app này.

| Mã | Vấn đề | Bằng chứng | Vá |
|---|---|---|---|
| **C-VS-06 (thay)** | Backlog là lý do bỏ app số 1; van 15/ngày cố định chưa đủ. | HN, WaniKani, LessWrong — `01-CLAUDE-...md` §B. | **Lưu ≠ học:** Inbox có bước duyệt nhanh (vuốt Học / Để sau / Bỏ). **Van tự co:** khởi đầu 8 thẻ mới/ngày, trần 15; khi số thẻ đến hạn > 120 → tự hạ còn 3, > 200 → 0 và bật **"Chế độ trả nợ"** (chỉ ôn, không thêm). Hiện cái van bằng chữ: "Hôm nay nhận thêm N từ nữa". |
| **C-VS-10** | **3 chế độ phản tác dụng nếu dùng cho từ mới:** Contrastive Duel (học gần nghĩa cùng lúc gây nhiễu — Tinkham, Erten & Tekin), Story Weaver (bắt viết câu với từ vừa gặp làm giảm nhớ dạng từ — Barcroft 2004), Speed 60s (Nation: fluency chỉ dùng vật liệu đã biết). | `01-CLAUDE-...md` §C. | **Cổng độ chín** theo FSRS: Contrastive & Speed chỉ với thẻ `stability ≥ 21 ngày`; Story Weaver chỉ với thẻ đã nhớ đúng ≥ 2 lần ở dạng nhận diện. Thẻ chưa đủ chín không bao giờ xuất hiện ở 3 chế độ này. |
| **C-VS-11** | Audio Walk & Speed có bằng chứng yếu; nếu ghi kết quả vào FSRS sẽ làm lệch lịch (nghe thụ động ≠ nhớ lại chủ động). | Như trên. | Hai chế độ này **không ghi rating vào FSRS** (chỉ ghi `exposures`). |
| **C-VS-12** | 10 chế độ hiện như 10 nút → rối, đúng thứ người dùng chê LingQ/eJOY. | `01-...md` §B, `03-CLAUDE-DESIGN.md` phần 1. | **1 nút "Ôn ngay"** — hàng đợi tự chọn kiểu thẻ (nhận diện → cloze → nghe-chép → nhớ ra) theo độ chín. "Phòng tập" hiện **6 chế độ gom theo 3 mục đích** + 1 gợi ý theo dữ liệu; **bỏ chữ "10 phương pháp"** khỏi giao diện. Nút chấm: "Chưa nhớ · Hơi khó · Nhớ rồi · Dễ ợt" (chỉ "Nhớ rồi" nền đặc). |
| **C-VS-13** | LLM bịa tự tin với từ lóng/hiếm; không có số liệu độ chính xác EN→VI công khai. | `01-...md` §A. | Bổ sung C-VS-01/03: thẻ tra **luôn hiện song song nghĩa từ điển** (`dt=bd`/Vault) bên dưới nghĩa AI, và **sửa 1 chạm** (chọn nghĩa khác / gõ nghĩa của mình) trước khi lưu. |
| **C-VS-14** | Highlighter tô màu đậm gây xao nhãng (chính người làm Readlang chê kiểu tô của LingQ). | `01-...md` §B. | Mặc định **gạch chân chấm 1 px, opacity 0.5**, chỉ cho từ đang học (không tô từ đã thuộc); tắt theo trang 1 chạm. Một `Highlight` cho mỗi trạng thái; Highlight API không nhận sự kiện chuột → tự dò vị trí bằng `caretPositionFromPoint`; cần lemma hóa (thêm `-s/-ed/-ing` + bảng bất quy tắc). |
| **C-VS-15** | Ảnh mặc định bật cho từ cụ thể: lợi ích nhỏ và mất gần hết ở bài kiểm trễ. | `01-...md` §C. | **Ảnh mặc định tắt**; chỉ giữ dán ảnh `Ctrl+V` (đã nêu C-VS-07). Gloss tiếng Việt giữ làm chính (meta-analysis: gloss L1 > L2). |
| **C-VS-16** | **`ts-fsrs` đã lên 6.0.1 (22/11/2026) với mặc định FSRS-7** (thêm trường thẻ). `package.json:41` đang `^6.0.0` → lần `npm install` sạch kế tiếp có thể đổi thuật toán lịch ôn của **toàn bộ 893 test và thẻ cũ** mà không ai chủ ý. | `nghien-cuu/02-CLAUDE-GITHUB.md`; `node_modules/ts-fsrs` hiện 6.0.0. | `GV0`: **ghim chính xác `"ts-fsrs": "6.0.0"`**. Nâng FSRS-7 là 1 quyết định riêng (cần migrate trường thẻ + D1), không lẫn vào Vocab Studio. Tính lịch ở **client theo giờ địa phương**, không ở server UTC (issue #373 lệch `elapsedDays`). |
| **C-VS-17** | MV3 service worker chết thật; content script mất kết nối ("Extension context invalidated"). | Yomitan #922, #114. | Không giữ state trong bộ nhớ SW; content script tự phục hồi; tạo lại `chrome.alarms` mỗi lần khởi động. Popup = **iframe trang extension trong closed Shadow DOM** (cách Yomitan), dùng font hệ thống — không tải font app vào trang lạ. Cân nhắc dựng bằng **WXT**. Read Frog/Yomitan là GPL → chỉ học pattern, không chép mã. |
| **C-VS-18** | Google `gtx` khi bị 429 có app bắn ~2.000 request liên tiếp (Read Frog #1427). | `02-CLAUDE-GITHUB.md`. | Thêm `dj=1` (JSON có tên trường — bỏ được parser dò mảng), cố định `sl=en`; cache theo hash; **token bucket** (≤ 1 req/300 ms) + **ngắt mạch** 10 phút sau 2 lần 429 → chuyển Translator API on-device. |
| **C-VS-19** | Pha 2 về làm nhảy layout thẻ tra. | `03-CLAUDE-DESIGN.md` phần 1. | Thẻ tra thu gọn **cao cố định 284 px**, ô nghĩa 44 px; pha 2 chỉ xác nhận/đổi chữ tại chỗ, **bỏ thanh "Đang phân tích…"**. 1 nút chính "Lưu lại"; `Alt+S` khi pha 2 chưa về → lưu nghĩa pha 1 + tự nâng cấp khi pha 2 về. Bảng phím `↑↓ Space Enter A Esc`. Huy hiệu "Đúng ngữ cảnh" → vạch trái 3 px + nhãn "Hợp câu". |

**Thời lượng khuyến nghị:** Vocab Studio 15–20 phút trong ~90 phút học/ngày (suy từ 4 strand của Nation — không phải số liệu trực tiếp).

### Điểm sau vòng sâu: 9.4 / 10
Còn thiếu để lên 10: số đo `GV-ACC` thật (chỉ có sau khi dựng bộ 60 câu) và thử extension trên Chrome thật.
