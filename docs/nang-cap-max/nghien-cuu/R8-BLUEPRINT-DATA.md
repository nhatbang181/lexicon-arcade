# IELTS 8.0+ Local Master Data & Agent Architecture Blueprint

> **Mục tiêu:** Xây dựng một kho dữ liệu local chuẩn hóa, độ phủ cao, phục vụ hệ thống AI Agent tự học & luyện đề **IELTS Academic Band 8.0+** cho cả 4 kỹ năng, tối ưu cho định dạng **Computer-Delivered IELTS** và tích hợp cơ chế **đón đầu xu hướng ra đề (Exam Trend Radar)**.
> **Cập nhật bối cảnh:** 2026 (bao gồm cấu trúc bộ đề đến Cambridge IELTS 21, tiêu chí chấm Writing/Speaking cập nhật mới nhất và chu kỳ đổi đề Speaking theo quý).

---

## 1. Chiến lược toán học cho Band 8.0+ (Target Matrix)

Để đạt Overall **8.0**, điểm trung bình cộng 4 kỹ năng cần đạt tối thiểu **7.75**:

$$\text{Overall} = \frac{L + R + W + S}{4} \ge 7.75 \implies \text{Làm tròn lên } 8.0$$

Thay vì chia đều nỗ lực (khiến bạn dễ kẹt ở Writing 7.0), bộ dữ liệu và Agent cần được phân bổ trọng số theo **cấu hình tối ưu ROI nhất cho người tự học**:

| Kỹ năng | Mục tiêu điểm | Ngưỡng yêu cầu thực tế | Vai trò của Local Data & Agent |
| :--- | :--- | :--- | :--- |
| **Listening** | **8.5 – 9.0** | $37 - 40 / 40$ câu đúng | Diệt bẫy *distractors*, luyện tốc độ $1.15\times - 1.25\times$, đa giọng (Anh, Úc, New Zealand, Scotland), chính tả 100%. |
| **Reading** | **8.5 – 9.0** | $37 - 40 / 40$ câu đúng | Master bảng **đồng nghĩa/paraphrase**, đọc báo học thuật tương đương Passage 3, triệt lỗi *T/F/NG* & *Y/N/NG*. |
| **Writing** | **7.0 – 7.5** | Không dính lỗi *memorized template*, lập luận sâu | Chấm bám sát **Band Descriptors bản cập nhật 05/2023**, RAG từ hàng ngàn bài chấm có lập luận giám khảo, nâng cấp *collocations*. |
| **Speaking** | **7.5 – 8.0** | Tự nhiên, phản xạ nhanh, *idiomatic* đúng ngữ cảnh | Cập nhật **Forecast theo quý**, áp dụng kỹ thuật **Chuỗi câu chuyện (串题 - Story Chaining)** của cộng đồng Trung Quốc, phân tích âm thanh local. |

---

## 2. Kiến trúc thư mục Local Vault (Agent-Ready Schema)

Giao cho Agent khởi tạo cấu trúc thư mục chuẩn sau trước khi chạy các tác vụ tải và xử lý (ETL):

```text
ielts-8.0-vault/
├── 00_rubrics_and_meta/          # Official Band Descriptors (PDF/JSON), quy tắc chấm điểm
├── 01_raw_byod/                  # Sách gốc bạn tự tải & bỏ vào (Cambridge 10-21, Trainer, Official Guide)
│   ├── pdf/
│   └── audio_raw/
├── 02_open_repos/                # GitHub repos clone về (Trung Quốc + Quốc tế)
├── 03_hf_datasets/               # Datasets từ HuggingFace (Parquet/JSONL) cho Writing & Speaking
├── 04_processed_kb/              # Dữ liệu sạch Agent đã parse sang Markdown/JSON cho RAG
│   ├── listening/
│   │   ├── transcripts_aligned/  # Transcript kèm timestamp (JSON)
│   │   ├── audio_compressed/     # Audio nén nhẹ (Opus/MP3 64kbps mono)
│   │   └── trap_bank.json        # Tổng hợp bẫy nhiễu (Distractor patterns)
│   ├── reading/
│   │   ├── passages_parsed/      # Đề + giải thích vị trí dẫn chứng
│   │   ├── paraphrase_matrix.csv # Ma trận đồng nghĩa (538+ cặp cốt lõi & mở rộng)
│   │   └── academic_corpus/      # Bài đọc báo học thuật cấp độ Passage 3
│   ├── writing/
│   │   ├── task1_charts_bank/    # Dữ liệu mô tả biểu đồ, map, process chuẩn Band 8-9
│   │   ├── task2_ideas_matrix/   # Ngân hàng luận điểm theo 15 chủ đề vĩ mô
│   │   └── examiner_cot_rag/     # Kho bài chấm có Chain-of-Thought giám khảo
│   └── speaking/
│       ├── forecast_quarterly/   # Đề dự đoán quý hiện tại (Jan-Apr / May-Aug / Sep-Dec)
│       ├── story_chaining_map/   # 12-15 câu chuyện lõi (串题) phủ 80% Cue Cards
│       └── pronunciation_drills/ # IPA, connected speech, shadowing clips
├── 05_vocab_and_collocations/    # Từ điển tần suất, AWL 570, Collocations, Anki decks (.apkg/.csv)
└── 06_trend_radar/               # Log cào đề thi thật gần đây & phân tích xu hướng ra đề
```

---

## 3. Kho Tài Nguyên Mở: GitHub (Đặc biệt hệ sinh thái Trung Quốc) & HuggingFace

Cộng đồng ôn thi IELTS Trung Quốc nổi tiếng thế giới nhờ tính **hệ thống hóa cao, giải mã cấu trúc ra đề (真经 - Chân Kinh), ma trận đồng nghĩa và tự động hóa từ vựng**. Dưới đây là các nguồn mở xác thực để Agent `git clone` hoặc kéo API trực tiếp.

### 3.1. Nhóm GitHub Trung Quốc (Cực mạnh về Từ vựng, Đồng nghĩa, Chính tả & Hệ thống hóa)

| Repository | Link | Nội dung cốt lõi & Giá trị ở mức Band 8.0+ | Cách Agent khai thác |
| :--- | :--- | :--- | :--- |
| **hefengxian/my-ielts** | https://github.com/hefengxian/my-ielts | Chứa **雅思词汇真经** (Từ vựng Chân kinh Lưu Hồng Ba), **听力179** (179 từ lõi Listening), **阅读538同义替换** (**538 cặp đồng nghĩa Reading kinh điển**), ngữ pháp IELTS. | Parse file bảng **538 đồng nghĩa** thành file `paraphrase_matrix.json` để làm quiz đảo chiều hàng ngày cho Reading/Listening. |
| **hefengxian/ielts-vocabulary** | https://github.com/hefengxian/ielts-vocabulary | Bảng từ vựng IELTS Chân kinh đã cấu trúc hóa theo 22 nhóm chủ đề logic (Thiên nhiên, Kinh tế, Khoa học, Tâm lý...). | Nạp vào kho từ vựng chủ đề cho Writing Task 2 & Reading. |
| **RealKai42/qwerty-learner** | https://github.com/RealKai42/qwerty-learner | Repo mã nguồn mở cực nổi tiếng luyện **nhớ từ + gõ phím cơ bắp (muscle memory)** có sẵn từ điển JSON của **IELTS, TOEFL, GRE**, kèm IPA và chế độ Dictation. | Kéo trực tiếp thư mục `public/dicts/` (JSON) để chạy chế độ **Nghe-Chép chính tả (Dictation)** — cực kỳ hợp để diệt lỗi spelling trong **Computer-Delivered IELTS**. |
| **lilinji/English** | https://github.com/lilinji/English | **English Vocabulary Vault** (960+ bộ từ điển chuẩn hóa): có sẵn *IELTS词汇词以类记* (từ theo chủ đề), **王陆807雅思词汇** (*Wang Lu 807* — huyền thoại luyện nghe chép chính tả của Trung Quốc cho Listening/Speaking/Reading/Writing) dạng `.xlsx` tương thích Anki. | Trích xuất bộ **Wang Lu 807 Listening** làm bài test phản xạ nghe-gõ tốc độ $1.2\times$ (đạt độ chính xác >95% là chắc suất Listening 8.5+). |
| **skywind3000/ECDICT** & **luori7hao/shici-memory** | https://github.com/skywind3000/ECDICT <br> https://github.com/luori7hao/shici-memory | Cơ sở dữ liệu từ điển mở (MIT) gắn nhãn chuẩn **BNC/COCA frequency, Collins stars, Oxford 3000, IELTS (5,040 từ), TOEFL, GRE, AWL 570**. | Làm xương sống (master dictionary DB) để Agent tự động tra tần suất từ, lọc từ hiếm (C1/C2) và đo độ giàu từ vựng (*Lexical Resource*) trong bài viết/nói của bạn. |
| **mcxiaoxiao/openIELTS** | https://github.com/mcxiaoxiao/openIELTS | Tổng hợp lộ trình 0 đồng, ghi chú, từ vựng tần suất cao và bộ **AI Prompt chấm Writing + Chuỗi câu chuyện Speaking (AI口语串题prompt)**. | Tham khảo cấu trúc prompt *Story Chaining* để tích hợp vào Speaking Agent local. |

### 3.2. Nhóm GitHub Quốc tế (Structured JSON, Obsidian Vault & AI Drills)

| Repository | Link | Nội dung cốt lõi | Cách Agent khai thác |
| :--- | :--- | :--- | :--- |
| **LuchoBazz/ielts-ai-dataset** | https://github.com/LuchoBazz/ielts-ai-dataset | Kho dữ liệu mở (CC BY 4.0) định dạng **JSON thuần**, chia theo **Band 7.0 / 8.0 / 9.0** (`practice-drills/` và `synthetic-official-mocks/`) kèm nguyên bản `prompts/` sinh đề cho Listening, Reading, Writing. | Dùng làm schema chuẩn JSON cho toàn bộ hệ thống test local và học cách prompt sinh bài tập nâng cấp độ khó lên Band 8.5–9.0. |
| **Boringcodebase/IELTS-Academic** | https://github.com/Boringcodebase/IELTS-Academic | Ghi chú hoàn chỉnh IELTS Academic (13 module dạng Obsidian Vault, Anki Decks, ngữ pháp nâng cao: đảo ngữ, câu chẻ, *cohesion*, *idiomatic language*). | Đưa thẳng vào Obsidian hoặc index vào Vector DB để tra cứu ngữ pháp C1/C2 khi chữa lỗi bài Writing. |
| **shah0150/awesome-IELTS** & **ucatal/awesome-ielts** | https://github.com/shah0150/awesome-IELTS <br> https://github.com/ucatal/awesome-ielts | Danh mục tổng hợp (Awesome Lists) hàng trăm link tài liệu học thuật, ngân hàng bài mẫu, kênh luyện thi chất lượng cho 4 kỹ năng. | Cho Agent crawl metadata để bổ sung nguồn tham khảo theo từng chuyên đề còn thiếu. |

### 3.3. Nhóm HuggingFace Datasets (Vũ khí tối thượng để train/RAG Local Examiner)

Đây là phần "level max" giúp AI local của bạn **chấm bài chuẩn như giám khảo thật** thay vì chấm cảm tính:

1. **`Jackrong/IELTS-writing-feedback-reasoning`**
   - **Link:** https://huggingface.co/datasets/Jackrong/IELTS-writing-feedback-reasoning
   - **Quy mô:** ~8,971 mẫu bài IELTS Writing Task 2 kèm điểm số (bước nhảy 0.5) và đặc biệt có **100% Reasoning Chain-of-Thought (~2,000 từ phân tích/bài)** đóng vai giám khảo kỳ cựu.
   - **Ứng dụng:** Nạp vào Vector DB local. Khi bạn viết một bài Task 2, Agent sẽ *retrieve* 3–5 bài cùng chủ đề ở dải Band 6.5 / 7.5 / 8.5 để làm *few-shot calibration*, đảm bảo điểm chấm cực sát thực tế.
2. **`chillies/IELTS-writing-task-2-evaluation`**
   - **Link:** https://huggingface.co/datasets/chillies/IELTS-writing-task-2-evaluation
   - **Quy mô:** Tập đánh giá quy mô lớn phân theo từng tiêu chí và band score cho Task 2.
   - **Ứng dụng:** Dùng làm ngân hàng đề (Prompt Bank) + đối chiếu cách triển khai ý từ Band 6.0 lên Band 8.0+ trên **cùng một đề bài**.
3. **`TraTacXiMuoi/Ielts_writing_task1_academic`**
   - **Link:** https://huggingface.co/datasets/TraTacXiMuoi/Ielts_writing_task1_academic
   - **Ứng dụng:** Kho dữ liệu chuyên biệt cho **Writing Task 1 Academic** (mô tả số liệu, xu hướng, so sánh).
4. **`Amanafif554/ielts-1-just-merge`**
   - **Link:** https://huggingface.co/datasets/Amanafif554/ielts-1-just-merge
   - **Ứng dụng:** Dữ liệu hội thoại mô phỏng bài thi Speaking (Examiner – Candidate) để xây dựng kịch bản *role-play* bám sát nhịp độ hỏi đáp thật (Part 1 -> Part 2 -> Part 3).

### 3.4. Tài liệu Tiêu chuẩn Gốc từ Tổ chức IELTS (Bắt buộc làm Ground Truth)

Mọi prompt chấm điểm của Agent **bắt buộc phải neo (grounding)** vào 2 văn bản pháp quy chính thức này (bản cập nhật mới nhất của IELTS.org):
- **Writing Band Descriptors (Updated May 2023):** https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf
- **Speaking Band Descriptors:** https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf
- **Scoring & Sample Tasks Hub:** https://ielts.org/organisations/ielts-for-organisations/understanding-ielts-scoring/resources-for-setting-your-ielts-scores

---

## 4. Kho Dữ Liệu Chuyên Sâu Theo 4 Kỹ Năng (Level Band 8.0+ Max)

### 4.1. Bộ Sách Chuẩn BYOD (Bring Your Own Data — Bạn tự tải/mua bản gốc nạp vào `01_raw_byod/`)

Để dữ liệu đề thi sát 100% cấu trúc thật của Cambridge Assessment English, bạn cần nạp các đầu sách cốt lõi sau (xếp theo độ ưu tiên từ mới nhất trở xuống):

1. **Bộ đề lõi (Core Authentic Tests — Bắt buộc):**
   - **Cambridge IELTS 18, 19, 20 (07/2025), và 21 (07/2026):** **Quan trọng nhất** vì phản ánh sát nhất xu hướng ra đề hiện đại (giọng nói tự nhiên hơn, ít bẫy cơ học, nhiều câu hỏi suy luận & paraphrase ngầm). Tham khảo danh mục chính hãng: https://www.cambridge.org/cambridgeenglish/catalog/cambridge-english-exams-ielts/ielts-21-practice-tests
   - **Cambridge IELTS 10 – 17:** Dùng làm nguồn luyện số lượng lớn (*volume drills*) và trích xuất kho Paraphrase. *(Bỏ qua Cam 1–9 vì format cũ, không còn phần đánh số câu/dạng bài chuẩn 2025–2026).*
   - **The Official Cambridge Guide to IELTS:** Tuyển tập 8 đề chất lượng rất cao, độ khó nhỉnh hơn đề thật một chút (rất tốt để kéo điểm lên 8.5).
2. **Bộ nâng trần độ khó (Over-training cho mục tiêu 8.5–9.0 L/R):**
   - **IELTS Trainer 1 & IELTS Trainer 2 (Cambridge):** Đề Reading/Listening khó hơn Cambridge chuẩn khoảng 0.5 band.
   - **IELTS Practice Tests Plus 1, 2, 3 (Pearson Longman):** Nổi tiếng là "lò luyện" khắc nghiệt cho ai muốn đạt 8.5–9.0 Reading & Listening.
   - **Road to IELTS (British Council) / IELTS Ready Premium:** Giao diện và độ khó sát nhất với kỳ thi **Computer-Delivered IELTS**.
3. **Bộ sách chuyên sâu Tư duy & Ngôn ngữ (Band 8.0+):**
   - **Writing:** *IELTS Advantage: Writing Skills* (Richard Brown & Lewis Richards), *Pauline Cullen — The Key to IELTS Writing Task 2* (tác giả viết đề Cambridge chính gốc — cực chuẩn tư duy giám khảo), *Simon's IELTS Writing Ideas eBook*.
   - **Vocabulary & Grammar:** *Cambridge Vocabulary for IELTS Advanced (Band 6.5+)*, *English Collocations in Use (Advanced)*, *Cambridge Grammar for IELTS*, *Oxford Learner's Dictionary of Academic English*.

---

### 4.2. Dữ Liệu Đặc Trị Cho Từng Kỹ Năng (Vượt Ngưỡng Band 7.0 -> 8.0+)

#### A. LISTENING (Target: 8.5 – 9.0)
Người thi thường kẹt ở 7.5–8.0 do 3 lý do: **sập bẫy tự sửa lời (self-correction distractors)**, **không nghe ra liên kết âm ở Part 3/Part 4**, và **lỗi chính tả/số nhiều (s/es)**.
- **Nguồn dữ liệu bổ sung ngoài đề Cam:**
  - **Wang Lu 807 & IELTS Listening Corpus** (từ repo `lilinji/English` và `hefengxian/my-ielts`).
  - **Báo nói & Podcast học thuật đa giọng (Native Speed & Multi-accent):**
    - *BBC Radio 4 — In Our Time* & *The Documentary Podcast* (giọng Anh học thuật, sát Part 4).
    - *ABC Radio National (Australia) — All In The Mind / Science Friction* (luyện tai giọng Úc dày đặc trong đề thật).
    - *TED-Ed / TED Talks* (có sẵn transcript để Agent tự căn chỉnh thời gian).
- **Xử lý tối ưu dung lượng Audio trên Local:**
  - Không lưu file `.wav` hay `.mp3` 320kbps (cả bộ Cam 10–21 có thể nặng 3–5GB).
  - Cho Agent chạy `ffmpeg` nén toàn bộ sang **Opus 32kbps–48kbps mono** (hoặc MP3 64kbps mono) -> giảm ~80% dung lượng (chỉ còn vài trăm MB cho toàn bộ kho nghe) mà giọng nói vẫn trong vắt.
  - Dùng **Faster-Whisper (local)** tạo file `.json` chứa word-level timestamps -> Agent tự động cắt đúng đoạn 15 giây chứa đáp án sai của bạn (*Micro-clipping*) để nghe lại theo chu kỳ lặp lại ngắt quãng (SRS).

#### B. READING (Target: 8.5 – 9.0)
Bí mật của Reading 8.5+ không phải đọc nhanh (*skimming/scanning* mù quáng), mà là **hiểu sâu cấu trúc lập luận học thuật** và **phản xạ nhận diện Paraphrase tầng sâu (conceptual paraphrasing)**.
- **Nguồn dữ liệu đọc nâng cấp (Passage 3 Equivalents — Miễn phí & hợp pháp để Agent cào RSS hàng tuần):**
  - **Aeon Essays** (`https://aeon.co`) — Cấp độ tư duy & từ vựng tương đương hoặc cao hơn Passage 3 khó nhất.
  - **The Conversation** (`https://theconversation.com`) — Do các giáo sư đại học viết cho công chúng, văn phong **giống 95% nguồn gốc trích xuất của Cambridge IELTS Reading**.
  - **BBC Future** (`https://www.bbc.com/future`) & **Smithsonian Magazine** (`https://www.smithsonianmag.com`) — Chủ đề khoa học, lịch sử, tâm lý, kiến trúc, sinh học (Top 5 chủ đề ra nhiều nhất).
  - **Nature News / New Scientist / Scientific American** (các bài mở/tóm tắt).
- **Bộ dữ liệu lõi bắt buộc Agent phải xây:**
  - **Paraphrase Graph:** Gộp 538 cặp đồng nghĩa từ `hefengxian/my-ielts` + tự động trích xuất thêm từ toàn bộ đề Cam 10–21 (cột: `Text in Passage` | `Text in Question` | `Paraphrase Type: Synonym / Antonym / Nominalization / Conceptual`).
  - **Error Taxonomy DB:** Phân loại mọi câu sai theo đúng dạng (*T/F/NG vs Y/N/NG*, *Matching Headings*, *Multiple Choice Passage 3*, *Summary Completion*).

#### C. WRITING (Target: 7.0 – 7.5+)
Theo **Band Descriptors cập nhật 05/2023**, lỗi chí mạng khiến người học kẹt mãi ở 6.5 là: *lạm dụng từ nối máy móc (Firstly, Furthermore, In conclusion)*, *dùng từ C2 sai ngữ cảnh*, và *ý tưởng hời hợt không trả lời hết mọi vế của đề (Task Response)*.
- **Nguồn chuẩn học thuật (Band 8.0–9.0 Benchmark):**
  - **IELTS Advantage** (`https://www.ieltsadvantage.com`) — Phân tích sâu tư duy giám khảo, *cohesion* tự nhiên bằng *referencing/substitution*.
  - **IELTS Liz** (`https://ieltsliz.com`) — Kho phân loại dạng bài & bài mẫu mạch lạc.
  - **IELTS Simon Methodology** (phong cách viết trực diện, không màu mè, cấu trúc đoạn văn rõ ràng 4–5 câu/đoạn).
  - **Academic Collocation List (ACL)** của Pearson (~2,469 cụm từ học thuật phổ biến nhất) & **Academic Phrasebank** của Đại học Manchester (`https://www.phrasebank.manchester.ac.uk/` — Kho báu cấu trúc câu học thuật chuẩn C1–C2 không mang tính "template học thuộc").
  - **Our World in Data** (`https://ourworldindata.org`) — Nguồn biểu đồ thực tế vô tận để luyện **Task 1 Academic** (Line, Bar, Mixed, Map) cho các dạng biểu đồ biến thể mới.
- **Kho Dữ Liệu 15 Chủ Đề Vĩ Mô (Task 2 Idea & Evidence Matrix):**
  Agent cần tổng hợp lập luận 2 chiều (Pros/Cons, Cause/Solution, Short-term/Long-term) + từ vựng theo chủ đề cho 15 trục kinh điển & hiện đại:
  1. *AI, Automation & Future of Work* (Xu hướng nóng 2025–2026)
  2. *Environment, Climate Policy & Energy Transition*
  3. *Urbanization, Housing & Public Transport*
  4. *Education (Higher Ed, Online Learning, Vocational vs Academic)*
  5. *Public Health, Aging Population & Lifestyle*
  6. *Technology, Privacy, Social Media & Attention Economy*
  7. *Government Spending, Taxation & Welfare*
  8. *Globalization, Cultural Preservation & Tourism*
  9. *Crime, Rehabilitation & Juvenile Justice*
  10. *Family Structure, Parenting & Gender Roles*
  11. *Consumerism, Advertising & Materialism*
  12. *Media, Journalism & Misinformation*
  13. *Arts, Museums, History & Architecture*
  14. *Sports, Mega-events & Sponsorship*
  15. *Science, Space Exploration & Bioethics*

#### D. SPEAKING (Target: 7.5 – 8.0)
Band 8.0 Speaking yêu cầu: nói trôi chảy không ngập ngừng vì tìm từ (*content-related hesitation only*), dùng được **less common & idiomatic language một cách tự nhiên**, phát âm có **nhịp điệu (rhythm), trọng âm câu (sentence stress), ngữ điệu (intonation) và nối âm (connected speech)**.
- **Nguồn học thuật & phát âm chuẩn Band 8.0–9.0:**
  - **Keith Speaking Academy** (`https://keithspeakingacademy.com`) — Chuyên sâu về *idiomatic chunks* và cách trả lời tự nhiên chuẩn giám khảo Anh.
  - **YouGlish** (`https://youglish.com`) — Dùng để kiểm tra cách người bản xứ phát âm & đặt cụm từ vào ngữ cảnh thật (lọc theo giọng UK/US/AUS).
  - **BBC Learning English (6 Minute English & The English We Speak)** — Nguồn cực giàu *phrasal verbs* và *idioms* đời thường (đúng chất IELTS Speaking hơn là dùng từ hàn lâm cứng nhắc).
- **Kỹ thuật "Đột phá" từ cộng đồng Trung Quốc: Story Chaining (串题 - Xâu chuỗi đề):**
  - Mỗi quý có khoảng 50–60 đề Part 2 (Cue Cards), nhưng thực chất chỉ xoay quanh **4 nhóm lớn: People, Places, Objects/Media, Events/Experiences**.
  - Thay vì chuẩn bị 50 bài rời rạc, Agent sẽ giúp bạn xây dựng **12–15 câu chuyện gốc (Master Stories)** cực kỳ chi tiết, giàu cảm xúc và từ vựng Band 8.5 (ví dụ: *1 câu chuyện về một người thầy lập dị*, *1 chuyến đi gặp sự cố ở vùng núi*, *1 dự án công nghệ thất bại rồi thành công*, *1 quán cà phê cổ kín đáo*).
  - Agent tạo bảng ánh xạ (`story_chaining_map.json`) chỉ cách **xoay góc nhìn (re-angle)** từ 15 câu chuyện đó để trả lời mượt mà 80–90% mọi Cue Card trong đề thi thật.

---

## 5. Hệ Thống "Đón Đầu Xu Hướng Ra Đề" (Exam Trend Radar 2025–2026+)

Để không bao giờ bị bất ngờ trong phòng thi, bạn cần hiểu **cơ chế vận hành ngân hàng đề thật** của IELTS và giao cho Agent chạy tác vụ theo dõi định kỳ:

### 5.1. Cơ chế xoay vòng Speaking theo 3 Quý (Speaking Forecast Cycle)
IELTS đổi bộ đề Speaking vào đúng 3 mốc hàng năm:
- **Quý 1:** Tháng 1 – Tháng 4 (`Jan – Apr`)
- **Quý 2:** Tháng 5 – Tháng 8 (`May – Aug`)
- **Quý 3:** Tháng 9 – Tháng 12 (`Sep – Dec`)

**Quy luật vàng:**
- Đầu mỗi quý (2 tuần đầu tháng 1, tháng 5, tháng 9), khoảng **50% đề cũ từ quý trước được giữ lại** và **50% đề mới được đưa vào**.
- Từ tuần thứ 3 của tháng đầu quý trở đi, bộ đề **ổn định hoàn toàn** trong hơn 3 tháng còn lại.
- **Nguồn Agent cần theo dõi để cập nhật Forecast:**
  - Hệ sinh thái Trung Quốc (cập nhật nhanh nhất thế giới, thường hoàn thiện 95% bộ đề mới chỉ sau 10 ngày đầu quý): Tìm kiếm từ khóa theo quý trên GitHub/Web như `"2026年9-12月雅思口语题库"` (hoặc quý tương ứng), *IELTS Bro (雅思哥)*, *XiaoZhan (小站雅思)*.
  - Hệ sinh thái quốc tế & Việt Nam: **IELTS-Blog Recent Exam Reports** (`https://www.ielts-blog.com/recent-ielts-exams/`), **IELTS Liz Recent Questions**, **IELTS Material / IELTS Practice Online** (mục *Recent Actual Tests*).

### 5.2. Xu hướng ra đề mới (2025–2026) Agent cần thiết kế bài tập đón đầu

1. **Tác động của Computer-Delivered IELTS (Thi máy 100%):**
   - **Listening:** Không còn 10 phút chuyển đáp án sang giấy cuối giờ (chỉ có 2 phút kiểm tra). Dữ liệu luyện tập phải rèn kỹ năng **gõ trực tiếp tốc độ cao, không nhìn bàn phím, chính xác 100% chính tả** (dùng `qwerty-learner`).
   - **Reading:** Màn hình chia đôi (*split-screen*) giúp *highlight* và *copy/paste* cực nhanh, nhưng dễ mỏi mắt khi đọc đoạn dài -> Agent cần sinh giao diện HTML local chia đôi màn hình mô phỏng chuẩn thi máy.
   - **Writing:** Dễ chỉnh sửa cấu trúc đoạn văn (*cut/paste/reorder*) -> Lợi thế cực lớn để kiểm tra tính mạch lạc (*Coherence*), nhưng áp lực về lỗi gõ nhầm (*typos*) cao hơn.
2. **Dịch chuyển độ khó Listening & Reading:**
   - **Listening Part 1:** Đôi khi không còn đọc chậm đánh vần từng chữ cái dễ dàng mà lồng ghép nhiều số liệu gây nhiễu hơn; **Part 3** tăng tỷ trọng câu hỏi nhận diện **thái độ/đồng thuận (attitude & agreement)** giữa 2 sinh viên.
   - **Reading:** Giảm câu hỏi dò từ khóa máy móc (*keyword matching*), tăng mạnh **suy luận ý tác giả (writer's claims/views)** và **paraphrase cấp độ ý niệm** ở Passage 2 & 3.
3. **Dịch chuyển Writing Task 1 & Task 2:**
   - **Task 1:** Tăng tần suất xuất hiện **Mixed Charts** (ví dụ: 1 biểu đồ tròn + 1 bảng số liệu), **Maps có yếu tố dự kiến tương lai**, và **Process sản xuất/tự nhiên có nhánh rẽ**.
   - **Task 2:** Xu hướng ra các đề **lai (Hybrid / Two-part questions)** và đề yêu cầu phân tích sắc thái tinh tế (*nuanced position*, tránh cực đoan một chiều) về các chủ đề đương đại: *kinh tế số, AI thay thế lao động, già hóa dân số, năng lượng tái tạo vs chi phí sinh hoạt, sức khỏe tâm thần đô thị*.

---

## 6. Kế Hoạch Thực Thi Cho Local AI Agent (Actionable Pipeline)

Bạn có thể đưa trực tiếp mục này làm **System Plan** cho Agent (Claude Code / Cursor / LangGraph / Python CLI) thực thi từng bước trên máy local.

### Phase 1: Thu thập tự động các nguồn mở (Ingestion Script)

Cho Agent chạy tập lệnh sau để kéo toàn bộ kho mở về máy:

```bash
# 1. Tạo cấu trúc thư mục gốc
mkdir -p ielts-8.0-vault/{00_rubrics_and_meta,01_raw_byod/{pdf,audio_raw},02_open_repos,03_hf_datasets,04_processed_kb/{listening/{transcripts_aligned,audio_compressed},reading/{passages_parsed,academic_corpus},writing/{task1_charts_bank,task2_ideas_matrix,examiner_cot_rag},speaking/{forecast_quarterly,story_chaining_map,pronunciation_drills}},05_vocab_and_collocations,06_trend_radar}

# 2. Tải Official Band Descriptors (Ground Truth)
curl -L "https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf" -o ielts-8.0-vault/00_rubrics_and_meta/writing_descriptors.pdf
curl -L "https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf" -o ielts-8.0-vault/00_rubrics_and_meta/speaking_descriptors.pdf

# 3. Clone các GitHub Repos cốt lõi (Trung Quốc + Quốc tế)
cd ielts-8.0-vault/02_open_repos
git clone --depth 1 https://github.com/hefengxian/my-ielts.git
git clone --depth 1 https://github.com/hefengxian/ielts-vocabulary.git
git clone --depth 1 https://github.com/RealKai42/qwerty-learner.git
git clone --depth 1 https://github.com/lilinji/English.git
git clone --depth 1 https://github.com/skywind3000/ECDICT.git
git clone --depth 1 https://github.com/LuchoBazz/ielts-ai-dataset.git
git clone --depth 1 https://github.com/Boringcodebase/IELTS-Academic.git
git clone --depth 1 https://github.com/shah0150/awesome-IELTS.git
```

**Kéo HuggingFace Datasets bằng Python (lưu dạng Parquet siêu nhẹ để query nhanh với DuckDB/Pandas):**

```python
from datasets import load_dataset
import os

out_dir = "ielts-8.0-vault/03_hf_datasets"
datasets_to_pull = [
    ("Jackrong/IELTS-writing-feedback-reasoning", "writing_t2_cot_reasoning"),
    ("chillies/IELTS-writing-task-2-evaluation", "writing_t2_eval"),
    ("TraTacXiMuoi/Ielts_writing_task1_academic", "writing_t1_academic"),
    ("Amanafif554/ielts-1-just-merge", "speaking_dialogues"),
]

for hf_id, local_name in datasets_to_pull:
    ds = load_dataset(hf_id)
    ds.save_to_disk(os.path.join(out_dir, local_name))
```

### Phase 2: Chuẩn hóa dữ liệu Local (ETL & Nén tài nguyên)

1. **PDF -> Structured JSON/Markdown (cho sách BYOD Cam 10–21):**
   - Dùng `Docling` (IBM) hoặc `Marker` / `PyMuPDF4LLM` để tách chính xác văn bản Reading, giữ nguyên bố cục đoạn văn (A, B, C, D...), bảng biểu và chú thích hình ảnh Task 1.
   - Tách riêng phần *Questions*, *Passages*, *Tapescripts*, và *Answer Keys* thành từng file JSON chuẩn hóa theo schema của `LuchoBazz/ielts-ai-dataset`.
2. **Audio Pipeline (Nhẹ ổ cứng + Chuẩn luyện tai 8.5+):**
   - Dùng `ffmpeg` chuyển đổi hàng loạt file audio sang `.opus` (`-c:a libopus -b:a 48k -ac 1`).
   - Dùng `faster-whisper` (model `medium.en` hoặc `large-v3-turbo` chạy local) sinh file transcript có timestamp từng câu để hỗ trợ tính năng: **bấm vào câu sai -> phát lại đúng 10 giây chứa bẫy nhiễu -> tăng tốc $1.2\times$ để nghe lại**.
3. **RSS Academic Scraper (Tự động cập nhật ngữ liệu Passage 3 & Idea Task 2):**
   - Cho Agent chạy cron job hàng tuần lấy bài mới từ RSS của *The Conversation*, *Aeon*, *BBC Future*, *Our World in Data* -> tóm tắt thành 3 định dạng: (a) 1 bài đọc giả lập Passage 3 kèm 13 câu hỏi *Y/N/NG + Matching*, (b) 10 *academic collocations* C1–C2, (c) 1 luận điểm cập nhật cho ngân hàng Writing Task 2.

### Phase 3: Thiết kế 4 Local AI Agents chuyên biệt (Workflow Tự Học)

| Agent | Nguồn dữ liệu nạp (RAG / Context) | Nhiệm vụ thực chiến |
| :--- | :--- | :--- |
| **1. Listening Sniper Agent** | `audio_compressed/`, `transcripts_aligned/`, `Wang Lu 807`, `qwerty-learner` JSON | Chạy bài tập Dictation $1.2\times$; phân tích mọi câu sai trong đề Cam để gắn thẻ lỗi (*Distractor / Spelling / Paraphrase / Connected Speech*); tạo danh sách bẫy hay dính nhất của riêng bạn. |
| **2. Reading Forensics Agent** | `passages_parsed/`, `538 paraphrase_matrix`, `academic_corpus/` | Bắt buộc bạn giải thích **tại sao chọn đáp án đó** trước khi mở key; tự động trích xuất cặp Paraphrase từ mọi câu bạn làm sai hoặc đoán mò để đẩy thẳng vào bộ thẻ **Anki (SRS)**. |
| **3. Strict Writing Examiner Agent** | `writing_descriptors.pdf` (05/2023), `writing_t2_cot_reasoning` (RAG), `Academic Phrasebank`, `ECDICT` | Chấm khắt khe hơn giám khảo thật **0.5 band**; bôi đỏ mọi cụm từ bị lặp, *template* sáo rỗng, lỗ hổng logic (*under-developed idea*); viết lại phiên bản **Band 8.5** nhưng **giữ nguyên ý tưởng gốc của bạn** (không đổi ý) để bạn học cách diễn đạt nâng cấp. |
| **4. Speaking Simulator & Coach Agent** | `speaking_descriptors.pdf`, `forecast_quarterly/`, `story_chaining_map/` + `Whisper` (STT) + `Kokoro/Edge-TTS` (đa giọng Anh/Úc) | Phỏng vấn thời gian thật 11–14 phút; đo **WPM (tốc độ nói)**, **tỷ lệ ngập ngừng (`uhm`, `ah`, khoảng lặng >1.5s)**, **độ đa dạng từ vựng (TTR)** và độ lệch phát âm; gợi ý ghép nối câu hỏi vào bộ 15 câu chuyện *Story Chaining*. |

---

## 7. Checklist Hoàn Thiện Kho Dữ Liệu (Master Readiness Checklist)

- [ ] **Ground Truth:** Đã tải 2 file PDF Band Descriptors chính thức từ `ielts.org`.
- [ ] **BYOD Core:** Đã nạp PDF + Audio của **Cambridge IELTS 10 – 21** (ưu tiên xử lý 18–21 trước) + **Official Guide / Trainer 2**.
- [ ] **Audio Optimization:** Đã nén toàn bộ audio sang Opus/MP3 48–64kbps mono + tạo transcript timestamp.
- [ ] **Chinese Goldmines:** Đã parse xong **538 cặp đồng nghĩa Reading**, **179 từ lõi Listening**, **Wang Lu 807**, và từ điển JSON của **Qwerty Learner**.
- [ ] **Examiner Brain:** Đã tải xong dataset `Jackrong/IELTS-writing-feedback-reasoning` và index vào Vector DB local (ChromaDB / Qdrant / LanceDB).
- [ ] **Speaking Forecast:** Đã nhập danh sách đề dự đoán của **quý hiện tại** và ánh xạ vào **12–15 Master Stories** cá nhân.
- [ ] **Trend Radar:** Đã cấu hình scraper cập nhật bài báo học thuật (*The Conversation / Aeon*) và báo cáo đề thi gần đây (*Recent Exam Reports*).