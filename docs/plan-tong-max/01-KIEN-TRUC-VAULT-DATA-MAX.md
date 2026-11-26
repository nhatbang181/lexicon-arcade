# 01 · KIẾN TRÚC KHO DỮ LIỆU 4 TẦNG & HẠ TẦNG PRIVATE (`D:\English-vault\`)

> Hợp nhất từ `R8-BLUEPRINT-DATA.md` (`ielts_8_0_local_master_data_agent_blueprint`), `10-DATA-PIPELINE.md`, `10b-GOI-RIENG-LOCAL.md`, `10c-XU-HUONG-DE.md` (Mức Max), `R1`, `R7`, kết quả kiểm chứng GitHub (`word-atlas`, `hefengxian/my-ielts`, `kokoro-onnx`) và giới hạn ổ cứng thực tế của máy Bang (`D: 36,4 GB trống`).

---

## 1. Triết Lý Dữ Liệu: "Chuẩn Vàng Cambridge Làm Gốc + Kho Mở Quy Mô Cực Đại Có Lọc"

Vì ứng dụng chỉ phục vụ **một mình Bang** sau lớp khóa **Cloudflare Zero Trust Access**, ta gỡ bỏ hoàn toàn mọi giới hạn bản quyền công khai tự trói tay trước đây, nhưng dựng lên **2 hàng rào kỹ thuật nghiêm ngặt**:

1. **Phân hạng độ tin cậy rõ ràng (Provenance Tiering):**
   - **Hạng `GOLD_CAMBRIDGE` (Chuẩn Vàng):** Đề thật từ **Cambridge IELTS 10–21 (ưu tiên tuyệt đối 18–21)**, *The Official Cambridge Guide to IELTS*, *IELTS Trainer 1–2*, *IELTS Practice Tests Plus 1–3*, *Road to IELTS Academic* (đã có sẵn thư mục `D:\DownLoad\road to IELTS reading - academic` trên máy Bang) và các bộ đề chuẩn IDP/BC. **Chỉ hạng `GOLD_CAMBRIDGE` mới được cấp quyền chấm Band thật ở `X1 Exam Room` và xét mở `Band Gate` (`6.5 / 7.0 / 7.5 / 8.0`).**
   - **Hạng `VERIFIED_OPEN` (Kho Mở Đã Kiểm Định):** Dữ liệu từ các kho học thuật, từ điển, kho luyện thi Trung Quốc/quốc tế và bài báo khoa học đã vượt qua bộ lọc tự động + kiểm chéo đa model. Dùng cho luyện tập hàng ngày (`V1–V3, R1–R3, L1–L2, W1–W2, S1–S2, N1–N5`).
   - **Hạng `QUARANTINE` (Cách ly):** Mọi mẫu dữ liệu có đáp án mơ hồ, thiếu bằng chứng trong bài đọc, WER âm thanh > 8%, hoặc điểm bài luận gốc không khớp rubric đều bị đẩy vào `99_quarantine/` — tuyệt đối không xuất sang app.
2. **Ngân sách Ổ Đĩa Thông Minh (`INV-DISK-01` trên ổ `D:` còn 36,4 GB trống):**
   - Toàn bộ dữ liệu nặng nằm ở **`D:\English-vault\`** (ngoài hoàn toàn repo Git `D:\English`).
   - **Cấm giải nén thô song song các gói hàng chục GB:** Dùng Python đọc luồng trực tiếp từ `.gz` / `.parquet` / HuggingFace `streaming=True` và chuyển mã âm thanh ngay lập tức qua `ffmpeg` sang **`M4A (AAC-LC) mono 24 kHz · 48 kbps`** (tương thích giải mã phần cứng 100% trên mọi iPhone Safari + Windows, ~21 MB cho mỗi 1 giờ giọng nói; chỉ giữ `.mp3` tương thích bộ `M0–M5` cũ hoặc `.opus` cho lưu trữ phụ PC).
   - Nhờ vậy, **100 giờ âm thanh luyện Nghe + Nói + Từ vựng chỉ chiếm ~2,1 GB**, toàn bộ `D:\English-vault\` đầy ắp dữ liệu 4 kỹ năng chỉ chiếm **6,5 – 10,5 GB**, luôn giữ ổ `D:` còn trống **≥ 22–26 GB** (cầu chì cứng dừng script nếu ổ `D:` xuống dưới `8,0 GB`). Trên **iPhone PWA**, chỉ đồng bộ & giữ đệm CacheStorage phần audio hoạt động tuần hiện tại (`≤ 400 MB` LRU), các phần còn lại phát trực tiếp từ Cloudflare R2 khi có mạng hoặc tải gói theo tuần. <!-- peer-R1 -->

---

## 2. Cấu Trúc Thư Mục 4 Tầng Của `D:\English-vault\`

```text
D:\English-vault\                          # NGOÀI GIT — Kho dữ liệu chủ 100% cục bộ của Bang
├── .venv\                                 # Python 3.11+ nhẹ (CPU-only: duckdb, polars, rapidfuzz, pymupdf4llm, kokoro-onnx, httpx)
├── 00_scripts\                            # Toàn bộ script tự động tải, bóc tách, lọc mù, dịch ZH→VI, đóng gói shard
│   ├── check_disk_guard.py                # Cầu chì kiểm tra D:\ free >= 8.0 GB trước mỗi bước
│   ├── pull_open_goldmines.py             # Tải tự động toàn bộ repo GitHub / HuggingFace / Kaikki / Corpus học thuật
│   ├── ingest_cambridge_byod.py           # Parser PDF/DOCX/JSON/HTML + MP3 từ 01_raw_byod & Road to IELTS sẵn có
│   ├── build_lexicon_15k.py               # Hợp nhất ECDICT + NAWL + Word-Atlas + Hefengxian 538/179 + Kaikki EN/VI
│   ├── filter_passages_blind.py           # Lọc 1.051 bài Reading mở + tạo Giải thích 4 phần & Thẻ cú pháp 3 lớp
│   ├── build_writing_speaking_bank.py     # Gom đề W1/W2/N2/N3 + 60 bài neo điểm + 15 Master Stories & Trend Radar
│   ├── render_multi_accent_audio.py       # Sinh audio Kokoro-ONNX / Piper / MeloTTS + đóng Audio Sprite + wordTimings
│   └── export_sharded_v2.py               # Xuất chỉ mục cột lex-idx.json.gz (<=150KB gz) + shards 250 mục sang app / R2
├── 01_raw_byod\                           # TẦNG 1A: Kho đề chuẩn Bang thả vào (Cambridge 10–21 PDF+MP3, Trainer, Plus...)
│   ├── cambridge\                         # cam10..cam21 (mỗi cuốn gồm pdf/json + audio Part 1..4)
│   ├── road_to_ielts_linked\              # Liên kết tự động tới D:\DownLoad\road to IELTS reading - academic
│   └── custom_drops\                      # Đề thi thật mới / tài liệu cá nhân thả thêm bất kỳ lúc nào (chạy 1 lệnh là ăn)
├── 02_raw_open\                           # TẦNG 1B: Dữ liệu mở tải tự động (lưu dạng nén .gz/.parquet/.sqlite)
│   ├── lex_sources\                       # ECDICT, word-atlas, hefengxian/my-ielts, qwerty-learner, NGSL/NAWL, CEFR-J, kaikki
│   ├── reading_sources\                   # LuchoBazz, irfanhossainsust, The Conversation, Aeon, eLife, PLOS
│   ├── listening_audio_sources\           # VOA, TED transcripts/clips, VCTK/L2-ARCTIC minimal pairs (streamed -> 48kbps)
│   └── writing_speaking_sources\          # chillies IELTS-writing-task-2-evaluation/human_feedback, Kaggle IELTS Scored, ELLIPSE (grammar/syntax ref), Boringcodebase, OWID, Trend Radar
├── 03_canonical_db\                       # TẦNG 2 & 3: Cơ sở dữ liệu chuẩn hóa SQLite + JSONL đã qua kiểm định
│   ├── master_vault.sqlite                # Bảng chuẩn hóa toàn bộ Từ vựng, Đề, Câu hỏi, Giải thích, Cặp Paraphrase, Lỗi
│   └── 99_quarantine\                     # Mọi item trượt kiểm định tự động kèm lý do loại
└── 04_dist_shards\                        # TẦNG 4: Bản xuất tối ưu sẵn sàng copy vào public/data (bản nhẹ) hoặc đẩy lên R2
    ├── index\                             # lex-idx.json.gz (<= 150 KB), content-manifest.json, weights.json
    ├── shards\                            # Shard JSON 250 mục/file có mã băm SHA-256 trên tên file
    └── audio\                             # Sprites từ vựng/chính tả (.m4a + .json mốc giờ) & file nghe dài 48-64 kbps <!-- peer-R1 -->
```

---

## 3. Danh Mục Toàn Bộ Nguồn Dữ Liệu Tải Tự Động & Khai Thác Tối Đa

### 3.1 Từ Vựng, Collocation, Đồng Nghĩa & Chân Kinh (Đích: **≥ 15.000 mục từ/cụm FSRS chất lượng cao**)

| Nguồn | Cách lấy tự động | Giá trị khai thác cụ thể vào Lexicon Arcade V3 |
|---|---|---|
| **`skywind3000/ECDICT`** (770k mục) | Tải bản nén CSV/SQLite qua GitHub Release | Lấy trọn nhãn tần suất `tag` (`ielts`, `toefl`, `gre`, `zk/gk`, `oxford` 3000/5000, `collins` 1–5 sao), `bnc`, `frq`, phiên âm IPA Anh/Mỹ và bảng biến thái từ (`exchange`). |
| **`designfuchen/word-atlas`** (5.358 ★, CC BY 4.0) | `git clone --depth 1` / tải gói dữ liệu | **7.298 từ IELTS chọn lọc** có sẵn chia nhóm ngữ nghĩa, ví dụ chuẩn, âm thanh UK/US và **tranh minh họa trực quan** gắn trực tiếp vào thẻ từ `V1`. |
| **`hefengxian/my-ielts`** (4.430 ★) | `git clone --depth 1` | **(1) 538 cặp đồng nghĩa Reading (同义替换)** chia cấp độ quan trọng → hạt nhân cho `V3 Paraphrase Radar` & `R1 Luật sư`; **(2) 179 từ bẫy Listening** → nạp vào `L1/L2`; **(3) Từ vựng Chân Kinh 22 trường ngữ cảnh**; **(4) Bộ câu ngữ pháp & collocations viết**. Dịch nhãn giải thích tiếng Trung sang tiếng Việt tự nhiên qua pipeline kiểm chéo. |
| **`Qwerty-Learner` IELTS Dicts & Wang Lu 807** | Tải trực tiếp các file JSON từ điển IELTS/807 | Kho từ nghe bắt buộc phải gõ đúng chính tả 100% cho `L2 Dictation Ladder` và `R3 Gap Filler` (số liệu, ngày tháng, địa danh, học vụ, y sinh). |
| **`NGSL 1.2 + NAWL 1.2 + CEFR-J + Octanove C1/C2 + OEWN`** | Tải CSV/XML chính thức | Định chuẩn bậc CEFR (`B1 → C2`), gắn họ từ (`word family`) và mạng từ đồng nghĩa/gần nghĩa chuẩn xác cho `V2 Precision Duel`. |
| **`kaikki.org` (Wiktionary EN + VI)** | Đọc luồng nén `.jsonl.gz` (chỉ giữ mục khớp danh sách 25k ứng viên) | Lấy định nghĩa Anh chuẩn, nghĩa tiếng Việt sát ngữ cảnh học thuật, nhãn trang trọng (`formal / informal / academic` cho thanh trượt `V2`), giới từ đi kèm và cụm động từ. |

### 3.2 Reading & Vườn Input (Đích: **Toàn bộ đề Cambridge cá nhân + ≥ 180 bài đọc phân tầng + ≥ 300 bài Vườn Input**)

| Nguồn | Vai trò & Quy trình lọc sạch |
|---|---|
| **Cambridge 10–21 + Official Guide + Trainer 1–2 + Plus 1–3 + `Road to IELTS Academic`** | **Chuẩn Vàng (`GOLD_CAMBRIDGE`):** Script `ingest_cambridge_byod.py` tự động quét trước thư mục `D:\DownLoad\road to IELTS reading - academic` sẵn có trên máy Bang và thư mục `01_raw_byod\cambridge\`. Mỗi đề được gắn đủ **Giải thích 4 phần** (`pre_scan_hint` · `evidence_span` · `paraphrase_pair` · `distractor_notes[]`) và **Thẻ cú pháp 3 lớp** cho 5 câu phức dài nhất mỗi bài. |
| **`sallowayma-git/IELTS-practice` & `LuchoBazz/ielts-reading-practice-dataset`** | Ngân hàng đề đọc có cấu trúc JSON sạch → chạy kiểm tra khớp đoạn chứng cứ tự động, bổ sung dạng câu cho `R1, R2, R3`. |
| **`irfanhossainsust/IELTS-Reading-Comprehension-Dataset` (1.051 bài P3)** | **Phễu lọc 3 tầng nghiêm ngặt:** (1) Chỉ giữ bài dài `680–980` từ, độ khó Flesch-Kincaid bậc đại học; (2) Chạy kiểm tra suy diễn ngôn ngữ (NLI) loại bỏ câu `False` và `Not Given` nhập nhằng; (3) Chỉ nhận câu mà 2 lượt giải mù độc lập đồng thuận 100% đáp án và chỉ ra cùng 1 câu chứng cứ. Dự kiến chắt lọc lấy **120–180 bài tinh hoa nhất** cho luyện tập hàng ngày. |
| ***The Conversation, Aeon, eLife Digests, PLOS, VOA, LibriVox*** | Nạp vào **`N4 Vườn Input`**: tính sẵn độ phủ từ vựng theo từng mốc Band (`Known-Word Meter`), tạo 3 câu hỏi hiểu ý chính cuối bài và liên kết từ mới thẳng về `V1`. |

### 3.3 Listening & Prosody Đa Giọng (Đích: **Đề chuẩn Cambridge + ≥ 100 Episode luyện bẫy + ≥ 3.000 câu Nghe sâu / Nhại + 960 clip Âm cuối**)

- **Âm thanh đề thật (`01_raw_byod`):** Giữ nguyên giọng diễn viên thu âm gốc của Cambridge, chạy căn chỉnh mốc thời gian từng câu/cụm (`wordTimings` & `clip{t0, t1}`) để nút **"Nghe lại đúng đoạn bẫy"** trong `L1` nhảy chính xác tới từng giây.
- **Đa dạng hóa giọng nói chống sốc phòng thi (`render_multi_accent_audio.py`):** Kết hợp clip người thật (VOA, TED, mảnh lọc từ VCTK/Lingua Libre chuyển mã ngay sang `48 kbps`) với **`kokoro-onnx` + `Piper` vùng UK + `MeloTTS` Úc** để phủ đủ ≥ 30% giọng ngoài chuẩn Nam Anh (Bắc Anh, Scotland, Úc, Mỹ, New Zealand).
- **Kho Bắn tỉa âm cuối cho người Việt (`N5`):** Trích danh sách 120 cặp tối thiểu người Việt hay nhầm nhất từ nghiên cứu `L2-ARCTIC` (`/t/-/d/`, `/s/-/z/`, `/ʃ/-/tʃ/`, cụm phụ âm cuối `-st`, `-kt`, `-nd`, đuôi `-s/-ed`) × 4 giọng đọc khác nhau, đóng thành **Audio Sprite** tải tức thì không độ trễ.

### 3.4 Writing & Speaking Thực Chiến (Đích: **≥ 120 đề Writing + 60 bài neo điểm + ≥ 460 câu Speaking + 15 Master Stories + Trend Radar**)

- **Writing Task 1 (`N2 / W1 / W2`):** **≥ 70 đề đủ 7 dạng** (*Line, Bar, Pie, Table, Mixed, Process, Map*) dựng từ dữ liệu thật của **Our World in Data (OWID)** + sơ đồ SVG sạch. Mỗi đề bắt buộc đi kèm **bảng số liệu gốc dạng JSON (`groundTruthTable`)** để bơm vào gói chấm `w-2.0`, triệt tiêu 100% lỗi AI đọc nhầm biểu đồ.
- **Writing Task 2 & Kho Ý Tưởng (`W1 / W2 / N3`):** Lọc lấy bộ **Prompt Bank chuẩn đề thi thật** từ `chillies/IELTS-writing-task-2-evaluation` / `TraTacXiMuoi` / đề dự báo quý (bài mẫu chất lượng cao từ `Boringcodebase` rà lại theo rubric); dựng **60 bài neo điểm IELTS thật** có đủ 4 tiêu chí `TR/CC/LR/GRA` từ Kaggle *IELTS Writing Scored Essays Dataset* + `chillies/IELTS_essay_human_feedback` (đã qua kiểm chéo loại nhãn nhiễu) để kiểm chuẩn độ lệch MAE của prompt chấm `w-2.0` ≤ 0,40 band (còn `ELLIPSE` — vốn là bài viết học sinh Mỹ thang 1–5 theo 6 trục ngôn ngữ — chỉ dùng kiểm tra bổ trợ mật độ lỗi ngữ pháp/cú pháp, **không** dùng kiểm chuẩn band IELTS); xây **Idea Bank 12 đại chủ đề × 10 luận điểm sâu** (`luận điểm → cơ chế giải thích → ví dụ thực tế → 5 cụm C1`).
- **Speaking Ngân Hàng Quý & Ma Trận Ghép Truyện (`S1 / S2`):**
  - Ngân hàng **Part 1 (160 câu / 40 chủ đề) · Part 2 (60 Cue Cards) · Part 3 (240 câu hỏi xoáy & phản biện)** có cập nhật trọng số theo **Radar Xu Hướng Đề 4 Tháng (`topic_trends` / `weights.json`)** (chu kỳ đổi bộ đề tháng `1 · 5 · 9`).
  - **`story_chaining_map.json` (Kỹ thuật 串题 / Master Stories):** Xây dựng **15 khung mẫu Câu chuyện Gốc + ma trận bẻ góc 4 bước** để Bang tự điền chi tiết thật của mình trong app (*1 người truyền cảm hứng, 1 chuyến đi đáng nhớ, 1 kỹ năng khó đã học, 1 món đồ công nghệ hữu ích, 1 lần giải quyết sự cố...*), phục vụ trả lời tự nhiên hơn 50 Cue Cards Part 2 mà không học thuộc vẹt. <!-- peer-R1 -->

---

## 4. Chuẩn Cấu Trúc Dữ Liệu Nâng Cấp (Schema v2) & Phân Mảnh Siêu Tốc (Sharding)

### 4.1 Giải thích 4 phần chuẩn hóa cho mọi câu Reading & Listening
```ts
export interface RichAnswerExplanation {
  preScanHintVi: string;               // Gợi ý đoán loại từ/vị trí trước khi đọc/nghe (ZIM/Liz)
  evidenceSpan: { paragraphId: string; start: number; end: number; quote: string }; // Vị trí tô sáng chính xác
  paraphrasePair?: { questionPhrase: string; passagePhrase: string; noteVi: string }; // Nút 1 chạm lưu vào V3 Ao cặp
  distractorNotes: Array<{ optionKey: string; trapCode: string; whyWrongVi: string }>; // Giải thích bẫy phương án nhiễu
}
```

### 4.2 Thẻ Cú Pháp 3 Lớp cho câu học thuật phức (`Reading / Vườn Input`)
```ts
export interface SyntacticSentenceCard {
  fullSentence: string;
  coreSvo: string;                     // Lớp 1 (Linearthinking Simplify): Rút gọn về đúng khung S - V - O cốt lõi
  clauseBreakdownVi: string[];         // Lớp 2 (IZONE): Giải thích vai trò mệnh đề quan hệ / phân từ / đảo ngữ
  harvestChunks: Array<{ span: string; meaningVi: string; register: 'academic' | 'neutral' }>; // Lớp 3: Cụm C1 đáng nhặt
}
```

### 4.3 Chỉ mục cột siêu nhẹ + Sharding 250 mục (`src/core/storage/`)
- **Cấm nạp nguyên file JSON hàng chục MB vào RAM trình duyệt:** Khi mở app, trình duyệt chỉ nạp **`lex-idx.json.gz` (≤ 150 KB gzip)** chứa các mảng cột song song (`ids[], dueFlags[], bands[], topics[], shardIds[]`) để thuật toán **Hôm nay** và thanh tìm kiếm chạy dưới `5 ms`.
- Nội dung chi tiết (định nghĩa, ví dụ, đoạn đọc, câu hỏi, bảng số liệu) được chia thành các **Shard 250 mục (`~40–90 KB gzip/shard`)**, nạp lười đúng shard cần dùng cho ván hiện tại và lưu bền vào IndexedDB + CacheStorage.

---

## 5. Hạ Tầng Triển Khai Riêng Tư 100% (Cloudflare Pages + R2 + Access)

1. **Tách bạch Git và Tài nguyên Nặng:**
   - Repo Git `D:\English` chỉ giữ mã nguồn, bộ kiểm thử, tài liệu `.md` và bộ dữ liệu mẫu/cốt lõi nhẹ để CI chạy nhanh. File `.gitignore` chặn tuyệt đối `*.lexpack`, `public/vault-shards/**`, `public/vault-audio/**` không bao giờ đẩy nhầm lên GitHub.
2. **Kiến trúc Đám mây Cá nhân Miễn phí (Free Tier Cloudflare dư sức cho 1 người dùng):**
   - **Cloudflare Pages + Proxy cùng Origin (`/vault/*`):** Phục vụ giao diện tĩnh PWA ở gốc `/` (`vite.config.ts` chuyển `base` từ `/lexicon-arcade/` sang `process.env.VITE_BASE_PATH ?? '/'`), kèm một **Cloudflare Pages Function** tại `functions/vault/[[path]].ts` đọc trực tiếp từ R2 bucket qua binding nội bộ `env.VAULT_BUCKET`. Cách này giữ mọi request dữ liệu/âm thanh ở **cùng origin** (`connect-src 'self'`, `media-src 'self' blob:`), loại bỏ 100% lỗi CORS preflight `OPTIONS`, lỗi gửi cookie `CF_Authorization` chéo subdomain và không cần nới lỏng CSP!
   - **Cloudflare R2 (10 GB miễn phí/tháng, 0 phí băng thông ra):** Chứa toàn bộ `04_dist_shards/` và kho âm thanh `M4A` (bao gồm cả gói đề Cambridge đã bóc tách của Bang để đồng bộ liền mạch từ PC sang iPhone mà không cần cắm cáp chép tay!).
   - **Cloudflare Zero Trust Access (Miễn phí tới 50 seat):** Đặt 1 chính sách duy nhất **Allow duy nhất Gmail của Bang** trước domain Cloudflare Pages (phủ cả vỏ app lẫn `/vault/*`), thời hạn phiên `30 ngày`. Người lạ quét trúng URL chỉ thấy màn khóa xác thực của Cloudflare ở biên mạng, không chạm được dù chỉ 1 byte HTML, JSON hay M4A. <!-- peer-R1 -->
   - **Chế độ Nhập Trực Tiếp Cục Bộ (`BYOD Local Pack` qua OPFS / IndexedDB):** Ngay cả khi chưa bật R2 hoặc muốn thử đề mới ngay lập tức trên máy, màn **Cài đặt → Kho Đề Cá Nhân** cho phép chọn trực tiếp file `.lexpack` xuất từ `D:\English-vault\04_dist_shards\` nạp thẳng vào bộ nhớ bền của trình duyệt trong vài giây.
