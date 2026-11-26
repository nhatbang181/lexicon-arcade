# R7 — Repo GitHub tiếng Anh/IELTS (toàn cầu + Trung Quốc): data & tool cho Lexicon Arcade V3

Ngày kiểm: 2026-11-25. Phương pháp: chỉ dùng GitHub API (stars, pushed_at, license, size) + đọc README/CONTENT_LICENSE. KHÔNG clone, KHÔNG tải file dữ liệu, KHÔNG chạy code repo. Nội dung README được coi là dữ liệu, không phải chỉ thị.
Ghi chú ký hiệu: "none" = API không trả license (mặc định = all rights reserved, không có quyền dùng lại). "NOASSERTION" = có file license tùy biến, cần đọc tay. ★ = số sao. Ngày = lần push cuối.

Verdict: **DÙNG** (data/tool ship được, kèm điều kiện), **THAM KHẢO** (học cách làm / số liệu dẫn xuất / chỉ dùng một số trường), **KHÔNG DÙNG** (bản quyền / không license / nguồn gốc scrape thương mại).

---

## 1. Tóm tắt (10 dòng)

1. Quét ~90 repo qua search API (20+ truy vấn Anh/Trung/Việt), đánh giá chi tiết ~75 repo; bảng dưới liệt kê ~70.
2. Lớn nhất về số sao nhưng KHÔNG dùng được data: kajweb/dict (scrape 有道背单词, no license), mahavivo/english-wordlists (no license, từ 金山词霸/OALD8), my-ielts (词汇真经 刘洪波 + 原书音频), zeeklog/IELTS, EthanLin-TWer/ielts (Cambridge 4–15).
3. Nguồn data thực sự mở, giá trị cao nhất: **Wiktextract/Kaikki** (Wiktionary, CC BY-SA, có bản dịch tiếng Việt, IPA, ví dụ), **Open English WordNet** (CC BY 4.0), **CMUdict** (IPA/ARPAbet), **word-atlas** (CC BY 4.0, 7.298 từ IELTS, AI sinh), **DictionaryByGPT4** (CC BY-SA 4.0, 8.000 từ).
4. ECDICT (MIT) vẫn là "xương sống" tiện nhất nhưng nguồn gốc nghĩa/Collins/Oxford tag lẫn lộn -> chỉ lấy trường dẫn xuất (frq, bnc, exchange, lemma), KHÔNG lấy translation/definition/collins/oxford/tag làm data ship.
5. Tần suất từ: FrequencyWords (OpenSubtitles) + wordfreq + ECDICT frq; spell/valid-word: SCOWL (en-wl) + dwyl/english-words (Unlicense).
6. Câu mẫu: Tatoeba (CC BY 2.0 FR; có cặp Anh–Việt; lấy dump từ tatoeba.org, repo GitHub chỉ là nền tảng AGPL) + câu ví dụ từ Wiktionary. Cụm từ/idiom/phrasal verb/collocation mở gần như KHÔNG có trên GitHub (repo tìm thấy rỗng/không license) -> tự sinh bằng LLM + kiểm tay hoặc rút từ Wiktionary.
7. Audio/giọng: whisper.cpp / sherpa-onnx (MIT/Apache, chạy WASM tại máy) cho chấm nói/chép chính tả; Kokoro (Apache-2.0), Piper (MIT, repo đã archived, license từng giọng khác nhau) cho TTS; Common Voice (CC0 qua Mozilla, không phải repo) cho nhiều giọng.
8. App tham khảo mechanic: qwerty-learner (GPL), earthworm (AGPL), MuJing (GPL), DashPlayer (AGPL) = chỉ học UX/cơ chế, KHÔNG chép code/data. Lõi chấm AI: OpenIELTS-AI (MIT), IELTS-Speaking-Simulator (Apache-2.0), ielts-claude-skills (MIT, bản free) = dùng được làm rubric/prompt/JSON schema.
9. Viết/GEC: Harper (Apache-2.0, Rust->WASM, offline) và ERRANT (MIT) dùng được; ELLIPSE (CC BY 4.0, ~6.500 bài L2) làm mốc hiệu chuẩn rubric. Không tìm thấy corpus lỗi của người học Việt/CLEC công khai có license rõ.
10. Lưu ý chung: mọi text từ LLM (word-atlas, GPT4 dict) chưa được người duyệt -> app cần cờ "AI-generated, chưa duyệt" và sửa bằng báo lỗi của người học; nghĩa tiếng Việt vẫn phải tự sinh/duyệt (không repo nào cho gloss Việt IELTS sạch license).

---

## 2. Bảng theo 6 nhóm

### Nhóm 1 — Từ điển / wordlist / tần suất / CEFR

| Repo | ★ / commit / license | Chứa gì & nguồn gốc | Verdict | Cách dùng trong app |
|---|---|---|---|---|
| [skywind3000/ECDICT](https://github.com/skywind3000/ECDICT) | 8,7k / 2026-11-02 / MIT | ~770k mục, CSV: phonetic, EN def, ZH dịch, collins, oxford3000, tag (CET/IELTS...), bnc, frq, exchange. Nghĩa gom từ cdict + "đóng góp mạng"; Collins/Oxford tag là dữ liệu của nhà xuất bản -> nguồn lẫn | THAM KHẢO (dùng chọn lọc) | Chỉ lấy frq/bnc (hạng tần suất), exchange (biến cách/lemma), danh sách headword. Không ship nghĩa ZH/EN, collins, oxford, tag. Dùng tag "ielts" chỉ để đối chiếu nội bộ, không xuất bản |
| [designfuchen/word-atlas](https://github.com/designfuchen/word-atlas) | 5,3k / 2026-11-13 / NOASSERTION (code MIT, data CC BY 4.0 theo CONTENT_LICENSE) | 7.298 từ IELTS, 19 chủ đề: nghĩa ZH/EN, 2 câu ví dụ, collocation, word family, syn/ant; JSON 8MB + CSV 5MB. Toàn bộ do LLM sinh, chưa duyệt tay; audio ElevenLabs (22.905 file, CC BY 4.0 chỉ phần file) | DÙNG (kèm ghi nguồn) | Nguồn "bộ từ IELTS gốc" để seed; thay gloss ZH bằng Việt (LLM + duyệt). Ghi "Word Atlas contributors — CC BY 4.0". Cờ chất lượng "AI chưa duyệt". Audio: cân nhắc, ràng buộc giọng ElevenLabs |
| [Ceelog/DictionaryByGPT4](https://github.com/Ceelog/DictionaryByGPT4) | 6,4k / 2026-02-27 / CC-BY-SA-4.0 | 8.000 từ do GPT-4 sinh: nghĩa, ví dụ, gốc từ, văn hóa, mẹo nhớ, truyện; JSON/EPUB/MDX | DÙNG (ShareAlike) | Lấy etymology/root/mnemonic làm "thẻ ghi nhớ". SA: nếu chia sẻ data đã dẫn xuất phải cùng CC BY-SA; app local cá nhân không bị ảnh hưởng. Kiểm độ chính xác trước khi dùng |
| [tatuylonen/wiktextract](https://github.com/tatuylonen/wiktextract) (+ kaikki.org dump) | 1,3k / 2026-11-23 / NOASSERTION (code; data = Wiktionary CC BY-SA) | Parser Wiktionary -> JSON: định nghĩa, IPA, phát âm audio (Commons), ví dụ, từ nguyên, **bản dịch gồm tiếng Việt**, thesaurus | DÙNG (CC BY-SA, ghi nguồn) | Nguồn chính cho IPA, ví dụ, EN def, gloss Việt tham chiếu, từ nguyên. Tải dump đã trích từ kaikki.org (chưa kiểm trang này, chỉ biết từ kiến thức nền). Ghi nguồn Wiktionary |
| [globalwordnet/english-wordnet](https://github.com/globalwordnet/english-wordnet) | 924 / 2026-11-13 / NOASSERTION (README: CC BY 4.0) | Open English WordNet: synset, định nghĩa EN, đồng/trái nghĩa, hypernym; tạo từ WordNet Princeton (permissive) | DÙNG | Đồng nghĩa/ngữ nghĩa cho dạng bài "synonym matching", paraphrase IELTS Reading; sense disambiguation nhẹ |
| [cmusphinx/cmudict](https://github.com/cmusphinx/cmudict) | 835 / 2025-10-24 / NOASSERTION (BSD-like) | ~134k từ -> ARPAbet (Mỹ) | DÙNG | Chuyển ARPAbet -> IPA, đếm âm tiết, nhấn âm cho bài phát âm; dự phòng khi thiếu IPA |
| [Kyubyong/g2p](https://github.com/Kyubyong/g2p) | 938 / 2023-01-05 / Apache-2.0 | g2p_en: dự đoán phoneme cho từ lạ (dựa CMUdict) | THAM KHẢO | Chỉ khi cần phát âm từ không có trong CMUdict; cần thuần JS thì port/chọn thư viện khác |
| [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) | 1,6k / 2022-02-07 / MIT (code; data từ OpenSubtitles — README ghi MIT cho code, data chưa kiểm kỹ) | en_50k: tần suất từ trong phụ đề phim/TV (hội thoại) | DÙNG có điều kiện | Xếp hạng độ phổ biến kiểu nói; cân đối với corpus học thuật. Kiểm lại license data trước khi ship danh sách thô |
| [rspeer/wordfreq](https://github.com/rspeer/wordfreq) | 1,8k / 2025-01-04 / NOASSERTION (code Apache; data nhiều nguồn, có phần CC BY-SA — chưa xác nhận từng nguồn) | Tần suất đa nguồn (Wikipedia, sách, Twitter, Reddit, phụ đề...) | THAM KHẢO | Tính Zipf score làm tham số độ khó; chỉ lưu số dẫn xuất, không ship nguyên bảng |
| [first20hours/google-10000-english](https://github.com/first20hours/google-10000-english) | 4,5k / 2023-05-17 / NOASSERTION (không có file LICENSE) | 10k từ phổ biến từ Norvig/Google n-gram | THAM KHẢO | Chỉ đối chiếu hạng; license mơ hồ, nên dùng ECDICT frq/FrequencyWords thay thế |
| [en-wl/wordlist](https://github.com/en-wl/wordlist) (SCOWL/ESDB) | 572 / 2026-10-23 / NOASSERTION (permissive tùy biến) | Từ + độ phổ biến (cấp 10–95) + biến thể Anh/Mỹ/Canada/Úc + biến cách | DÙNG | Kiểm tra chính tả, bài "Anh-Mỹ spelling", lọc từ lạ trong bài viết; tầng độ khó thô |
| [dwyl/english-words](https://github.com/dwyl/english-words) | 12,3k / 2025-01-06 / Unlicense | 479k từ thô, không nghĩa/tần suất | DÙNG | Whitelist từ hợp lệ cho spelling/game chữ; nhiễu nhiều |
| [wordset/wordset-dictionary](https://github.com/wordset/wordset-dictionary) | 625 / 2025-03-14 / NOASSERTION | Từ điển cộng đồng, JSON theo chữ cái, đã đóng 2017 | THAM KHẢO | Chưa đọc kỹ license (nên đọc LICENSE trước); có nguồn gốc cộng đồng, bản cũ. Không ưu tiên |
| [words/moby](https://github.com/words/moby) | 334 / 2025-09-22 / none (Moby Thesaurus dạng public domain, repo không khai báo) | Thesaurus lớn, lỗi thời | THAM KHẢO | Chỉ khi không có WordNet; dữ liệu cũ nhiều từ cổ |
| [matthewreagan/WebstersEnglishDictionary](https://github.com/matthewreagan/WebstersEnglishDictionary) | 476 / 2023-04-14 / none | Webster 1913 JSON (nội dung đã public domain nhưng repo không khai) | KHÔNG DÙNG | Ngôn ngữ cổ, không hợp IELTS; không license rõ |
| [dariusk/corpora](https://github.com/dariusk/corpora) | 5,1k / 2026-10-31 / none (README nói CC0, chưa xác nhận tại repo) | Danh sách nhỏ chủ đề (nghề, màu, thức ăn...) | THAM KHẢO | Seed chủ đề từ vựng thô; kiểm license trước |
| [anig1scur/CEFR-Vocabulary-List](https://github.com/anig1scur/CEFR-Vocabulary-List) | 2 / 2024-06-16 / MIT | Danh sách A1–C1, rất nhỏ, nguồn không ghi | KHÔNG DÙNG | Không rõ nguồn (CEFR list thường bắt nguồn từ Oxford/Cambridge) |
| [KyleBing/english-vocabulary](https://github.com/KyleBing/english-vocabulary) | 2,2k / 2026-11-08 / BSD-3-Clause (code) | 54k mục (CET4/6, 考研, 托福, SAT...) txt/json/tsv; README ghi nguồn: kajweb/dict -> fork -> simplify | KHÔNG DÙNG | Data thực chất từ scrape 有道; license BSD không "tẩy" được provenance |
| [kajweb/dict](https://github.com/kajweb/dict) | 3,8k / 2024-04-05 / none | Crawl từ "X 道背单词(有道)": CET, 考研, 雅思, 托福, GRE... | KHÔNG DÙNG | Scrape từ app thương mại, không license |
| [mahavivo/english-wordlists](https://github.com/mahavivo/english-wordlists) | 2,6k / 2024-05-11 / none | CET4/6, 托福, GRE (từ 金山词霸 2003), COCA 20k (thu từ mạng), OALD8 abridged | KHÔNG DÙNG | Nguồn thương mại + không license |
| [1eez/103976](https://github.com/1eez/103976) | 1,1k / 2023-06-12 / none | 103.976 từ + nghĩa ZH + từ loại (SQL/CSV), nguồn không ghi | KHÔNG DÙNG | Không rõ nguồn, không license |
| [fanhongtao/IELTS](https://github.com/fanhongtao/IELTS) | 353 / 2023-02-07 / none | IELTS word list cho người Trung | KHÔNG DÙNG | Không license; nhiều khả năng từ sách luyện thi |
| [ciwga/Oxford3000_Vocab](https://github.com/ciwga/Oxford3000_Vocab), [cd155/collins-vocabulary](https://github.com/cd155/collins-vocabulary) | 20 / 17 — MIT | Danh sách/dữ liệu phái sinh từ Oxford 3000 / Collins | KHÔNG DÙNG | License MIT của người upload không chuyển được quyền của OUP/Collins |
| [5mdld/anki-english-oald-decks](https://github.com/5mdld/anki-english-oald-decks) | 14 / 2026-11-18 / none | Deck Anki từ OALD | KHÔNG DÙNG | Nội dung OALD (bản quyền OUP) |
| [Gianguyen1234/open-english-vn](https://github.com/Gianguyen1234/open-english-vn) | 151 / 2026-10-19 / MIT | "Curated resources for Vietnamese learners" (README đọc được chỉ có phần contributors; nội dung chưa kiểm) | THAM KHẢO | Xem thủ công danh sách link, chỉ lấy link tới nguồn hợp pháp |
| [catusf/tudien](https://github.com/catusf/tudien) | 96 / 2025-12-20 / CC0-1.0 | Pipeline dựng từ điển Việt cho Kindle/StarDict; từng từ điển con có nguồn riêng (chưa kiểm) | THAM KHẢO | Học cách đóng gói từ điển Việt; nghĩa Việt chỉ lấy khi đã xác nhận license từng nguồn |
| [zeloru/vietnamese-wordnet](https://github.com/zeloru/vietnamese-wordnet) | 34 / 2018-02-05 / none | WordNet tiếng Việt | KHÔNG DÙNG | Không license, cũ |

### Nhóm 2 — Corpus câu / thành ngữ / cụm động từ / collocation / song ngữ

| Repo | ★ / commit / license | Chứa gì & nguồn | Verdict | Cách dùng |
|---|---|---|---|---|
| [Tatoeba/tatoeba2](https://github.com/Tatoeba/tatoeba2) | 902 / 2026-10-29 / AGPL-3.0 (code; data câu CC BY 2.0 FR chủ yếu, một phần CC0) | Nền tảng câu song ngữ; dump tải ở tatoeba.org, có cặp eng–vie | DÙNG data (từ tatoeba.org, không từ repo) | Câu ví dụ ngắn + bản dịch Việt chuẩn người viết; ghi nguồn "Tatoeba.org, CC BY 2.0 FR". Lọc theo độ dài/từ vựng. Không nhúng code AGPL |
| [Helsinki-NLP/Tatoeba-Challenge](https://github.com/Helsinki-NLP/Tatoeba-Challenge) | 858 / 2026-11-14 / NOASSERTION | Bộ test/dữ liệu dịch máy dựng từ Tatoeba | THAM KHẢO | Chỉ nếu cần tập cặp câu đã chia sẵn; ưu tiên dump gốc |
| [UniversalDependencies/UD_English-EWT](https://github.com/UniversalDependencies/UD_English-EWT) | 237 / 2026-11-24 / CC-BY-SA-4.0 | Treebank tiếng Anh web (blog, email, review...) có POS/phụ thuộc | THAM KHẢO | Nguồn câu tự nhiên có nhãn ngữ pháp để dựng bài "nhận dạng cấu trúc"; không ưu tiên |
| [qhungngo/EVBCorpus](https://github.com/qhungngo/EVBCorpus) | 54 / 2019-07-12 / none | Corpus song ngữ Anh–Việt (sách, báo, phụ đề, pháp luật) | KHÔNG DÙNG | Không license, thành phần là văn bản có bản quyền |
| [WithEnglishWeCan/generated-english-idioms](https://github.com/WithEnglishWeCan/generated-english-idioms), [...phrasal-verbs](https://github.com/WithEnglishWeCan/generated-english-phrasal-verbs) | 3 / 60, 2018 / none | Repo gần như rỗng (phrasal-verbs size 0) | KHÔNG DÙNG | Không có dữ liệu dùng được |
| (không tìm thấy) collocation / phrasal verb / idiom dataset mở có license rõ | — | Các repo "collocations" tìm được toàn bài tập NLP nhỏ, không license | — | Lấy từ Wiktionary (kaikki) hoặc LLM sinh + duyệt; word-atlas có sẵn collocation/word family CC BY |

### Nhóm 3 — Audio / giọng / nhận dạng / phát âm

| Repo | ★ / commit / license | Chứa gì | Verdict | Cách dùng |
|---|---|---|---|---|
| [openai/whisper](https://github.com/openai/whisper) | 113k / 2026-08-31 / MIT | STT đa ngôn ngữ (model + code) | DÙNG | Chép transcript bài nói Part 2, chấm WER cho dictation |
| [ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp) | 55,5k / 2026-11-24 / MIT | Whisper C/C++, có WASM | DÙNG | Chạy tiny/base trong trình duyệt/PWA offline |
| [k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) | 16,2k / 2026-11-24 / Apache-2.0 | STT/TTS/VAD ONNX, có WASM | DÙNG | STT + TTS cục bộ trong PWA; chọn model có license cho phép |
| [hexgrad/kokoro](https://github.com/hexgrad/kokoro) | 10,4k / 2025-08-06 / Apache-2.0 | TTS 82M tham số, giọng EN tự nhiên | DÙNG | Sinh audio từ/câu ví dụ/đoạn nghe; có thể chạy cục bộ. Kiểm license từng giọng và bản kokoro-js (chưa kiểm) |
| [rhasspy/piper](https://github.com/rhasspy/piper) | 11,3k / 2025-08-26 (ARCHIVED) / MIT | TTS offline nhanh; giọng có license riêng (nhiều giọng huấn luyện từ tập có điều khoản khác nhau) | THAM KHẢO | Sinh audio hàng loạt bằng script; kiểm license giọng cụ thể; repo đã archived (có bản kế nhiệm GPL, chưa kiểm) |
| [n4ze3m/tiny-voca](https://github.com/n4ze3m/tiny-voca) | 893 / 2026-11-23 / Apache-2.0 | TTS 4,5M tham số, 2 giọng, chạy rất nhẹ (chỉ đọc metadata, chưa đọc README) | THAM KHẢO | Ứng viên TTS nhỏ để chạy trong trình duyệt; cần nghe thử |
| [common-voice/common-voice](https://github.com/common-voice/common-voice) | 3,5k / 2026-11-24 / MPL-2.0 (code); dataset CC0 phát hành riêng bởi Mozilla (chưa kiểm trang tải) | Nền tảng thu giọng; dataset có giọng EN nhiều accent | THAM KHẢO | Nguồn audio nhiều giọng cho bài nghe/phân biệt âm nếu cần; tải từ Mozilla chứ không từ repo |
| [OpenPronounce/OpenPronounce](https://github.com/OpenPronounce/OpenPronounce) | 248 / 2026-11-23 / AGPL-3.0 | Chấm phát âm mức âm vị (accuracy/fluency/prosody), chạy CPU | THAM KHẢO | Học thuật toán/thang điểm; AGPL -> không nhúng code, nếu dùng thì chạy tiến trình riêng cho cá nhân |
| [espeak-ng/espeak-ng](https://github.com/espeak-ng/espeak-ng) | 7,1k / 2026-11-19 / GPL-3.0 | Synth/phonemizer | THAM KHẢO | Chỉ tham khảo phonemizer; GPL, không bundle |
| [2noise/ChatTTS](https://github.com/2noise/ChatTTS) | 40k / 2026-04-10 / AGPL-3.0 | TTS hội thoại (model có hạn chế phi thương mại theo thông báo tác giả — chưa kiểm) | KHÔNG DÙNG | AGPL + điều khoản model; không cần thiết |
| VOA downloader ([BeepSleepySheep/VOA-LearningEnglish-Downloader](https://github.com/BeepSleepySheep/VOA-LearningEnglish-Downloader), MIT, 3★) | — | Tool tải VOA Learning English (nội dung thuộc chính phủ Mỹ nhưng có yếu tố bên thứ ba; chưa kiểm) | CHƯA KIỂM | Không tải; chỉ ghi nhận hướng "audio public-domain" cần xác minh từng bài |
| [hehonghui/awesome-english-ebooks](https://github.com/hehonghui/awesome-english-ebooks) | 39,8k / 2026-11-19 / none | Báo Economist/New Yorker/Guardian... (có audio) | KHÔNG DÙNG – chứa tài liệu có bản quyền | — |

### Nhóm 4 — App/game mã nguồn mở (học cơ chế)

| Repo | ★ / commit / license | Chứa gì | Verdict | Học được gì |
|---|---|---|---|---|
| [RealKai42/qwerty-learner](https://github.com/RealKai42/qwerty-learner) | 23,9k / 2026-11-24 / GPL-3.0 | Gõ từ + luyện nghe; từ điển lấy từ kajweb/dict, phát âm gọi API 有道 | THAM KHẢO | UX gõ nhanh, phản hồi từng phím, thống kê sai/tốc độ, chế độ chính tả. Không chép code (GPL) và không dùng dict (nguồn scrape) |
| [cuixueshe/earthworm](https://github.com/cuixueshe/earthworm) | 11,3k / 2026-11-24 / AGPL-3.0 | Học tiếng Anh bằng gõ cả câu theo kiểu game; nhánh thương mại Julebu tách riêng | THAM KHẢO | Vòng lặp "ghép từ -> gõ câu", cấp độ, streak; AGPL -> chỉ học ý tưởng |
| [tangshimin/MuJing](https://github.com/tangshimin/MuJing) | 4,9k / 2025-12-02 / GPL-3.0 | Học từ qua phim/phụ đề, chép phụ đề, dictation, sinh wordlist từ video | THAM KHẢO | Quy trình "từ -> đoạn phim -> chép lại"; ý tưởng sinh wordlist từ nội dung riêng của người dùng (local) |
| [solidSpoon/DashPlayer](https://github.com/solidSpoon/DashPlayer) | 4,7k / 2026-11-22 / AGPL-3.0 | Trình phát video học tiếng Anh: lặp câu, phụ đề, tra từ | THAM KHẢO | Cơ chế lặp câu / shadowing theo câu phụ đề |
| [Uahh/ToastFish](https://github.com/Uahh/ToastFish) | 6,6k / 2023-07-26 / MIT | Nhắc từ qua popup thời gian rảnh | THAM KHẢO | Micro-session nhắc nhẹ; không cập nhật từ 2023 |
| [open-spaced-repetition/ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | 891 / 2026-11-22 / MIT | FSRS TypeScript | DÙNG | Lõi lập lịch (nếu chưa dùng bản đang có); xem [awesome-fsrs](https://github.com/open-spaced-repetition/awesome-fsrs) (CC0) để theo dõi tối ưu tham số |
| [open-spaced-repetition/fsrs4anki](https://github.com/open-spaced-repetition/fsrs4anki) | 4,1k / 2026-08-14 / MIT | Thuật toán + optimizer + tài liệu | THAM KHẢO | Cách tối ưu tham số từ lịch sử ôn tập của chính người học |
| [Shpaldik/OpenIELTS-AI](https://github.com/Shpaldik/OpenIELTS-AI) | 104 / 2026-07-10 / MIT | Lõi chấm Writing T2 (4 tiêu chí), Speaking theo transcript, phân tích lỗi Reading; JSON schema bắt buộc, trích bằng chứng từ bài người học. README khẳng định không chứa tài liệu thi chính thức | DÙNG | Rubric YAML, schema đầu ra, nguyên tắc "bằng chứng nguyên văn"; thay adapter OpenAI bằng provider đang dùng |
| [hubeiqiao/IELTS-Speaking-Simulator](https://github.com/hubeiqiao/IELTS-Speaking-Simulator) | 357 / 2026-03-12 / Apache-2.0 | Prompt mô phỏng giám khảo Speaking (GPT) | DÙNG | Cấu trúc 3 Part, hành vi giám khảo, cách cho điểm; Apache-2.0 ghi nguồn |
| [YANZHANLIN/ielts-claude-skills](https://github.com/YANZHANLIN/ielts-claude-skills) | 348 / 2026-10-20 / MIT | 4 skill Markdown (writing/reading/speaking). Bản đầy đủ V5 trả phí, không nằm trong repo | DÙNG (chỉ bản free) | Mẫu prompt chấm 4 tiêu chí, T/F/NG; bản trả phí không có |
| [NsLearning/LangHelper](https://github.com/NsLearning/LangHelper) | 350 / 2023-11-23 / MIT | Ứng dụng ngôn ngữ dùng ChatGPT | THAM KHẢO | Ít giá trị, cũ |
| [sallowayma-git/IELTS-practice](https://github.com/sallowayma-git/IELTS-practice) (+ [gtiipoi/ielts-practice](https://github.com/gtiipoi/ielts-practice)) | 2,4k / 687 — GPL-3.0 | Hệ thống luyện Reading/Listening nạp "question bank" bên ngoài; README nêu nguồn đề/âm thanh/PDF thuộc chủ sở hữu bản quyền | KHÔNG DÙNG – chứa/hướng tới tài liệu có bản quyền | Không dùng data/đề. Chỉ ghi nhận có dạng tính năng (thống kê, phân tích lỗi) đã nằm trong kế hoạch |
| [hefengxian/my-ielts](https://github.com/hefengxian/my-ielts) | 4,4k / 2026-08-17 / none | Web ôn IELTS dựng trên 词汇真经 (刘洪波), 新东方 grammar, 听力 179, 538 同义替换, 原书音频 | KHÔNG DÙNG – chứa tài liệu có bản quyền | — |
| [Benature/WordReview](https://github.com/Benature/WordReview) | 684 / 2024-02-07 / LGPL-3.0 | Web ôn từ Django | THAM KHẢO | Cũ, không cần |
| [mengxi-ream/read-frog](https://github.com/mengxi-ream/read-frog) | 10,5k / 2026-11-25 / GPL-3.0 | Extension dịch/đọc song ngữ + học | THAM KHẢO | Ý tưởng tra từ ngữ cảnh -> thẻ SRS (chỉ đọc metadata) |

### Nhóm 5 — Awesome list / tuyển tập

| Repo | ★ / commit / license | Chứa gì | Verdict | Cách dùng |
|---|---|---|---|---|
| [yvoronoy/awesome-english](https://github.com/yvoronoy/awesome-english) | 4,9k / 2026-11-10 / CC0-1.0 | Link nghe/nói/đọc/viết/ngữ pháp/công cụ, phương pháp (shadowing, sentence mining, extensive reading, comprehensible input) | DÙNG (chỉ link) | Danh sách "nguồn miễn phí hợp pháp" để link-out trong app; lấy mô tả phương pháp làm gợi ý học |
| [ucatal/awesome-ielts](https://github.com/ucatal/awesome-ielts) | 1,0k / 2026-10-30 / none | Link IELTS: BC, ielts.org mẫu, ielts-up, Speech Accent Archive (accent.gmu.edu), BBC; nhiều link cũ | THAM KHẢO | Chỉ lấy link tới trang chính thức miễn phí (đề mẫu BC/IDP, accent.gmu.edu); bỏ app thương mại |
| [shah0150/awesome-IELTS](https://github.com/shah0150/awesome-IELTS) | 1,9k / 2020-11-17 / none | Link tài liệu IELTS, bỏ hoang từ 2020 | THAM KHẢO | Nhiều link chết; dùng làm gợi ý tìm |
| [knowledgefxg/learning-english](https://github.com/knowledgefxg/learning-english) | 5,1k / 2026-10-27 / none | Tuyển tập tài nguyên nghe/nói/đọc/viết (nội dung chưa duyệt từng link) | THAM KHẢO | Chỉ link hợp pháp sau khi kiểm tay |
| [yujiangshui/A-Programmers-Guide-to-English](https://github.com/yujiangshui/A-Programmers-Guide-to-English) | 17,1k / 2023-01-28 / none | Hướng dẫn tự học cho dân IT Trung Quốc | THAM KHẢO | Ý tưởng phương pháp; không license, không lấy nội dung |
| [mcxiaoxiao/openIELTS](https://github.com/mcxiaoxiao/openIELTS) | 705 / 2026-10-07 / none | Kế hoạch 7 tuần ~100h, nhật ký điểm; nhắc dùng Cambridge 16–19 | THAM KHẢO | Chỉ học ví dụ lịch 6.0→6.5; không lấy tài liệu |
| [hzpt-inet-club/english-note](https://github.com/hzpt-inet-club/english-note) | 5,8k / 2023-12-20 / MIT | Ghi chú ngữ pháp từ đầu (nguồn bài chưa kiểm) | THAM KHẢO | Cấu trúc đề cương ngữ pháp; xác minh nguồn trước khi dùng text |
| [andylee1890/NewConceptEnglish](https://github.com/andylee1890/NewConceptEnglish) | 2,2k / 2026-08-23 / GPL-3.0 | Ghi chú & tài liệu 新概念英语 | KHÔNG DÙNG – chứa tài liệu có bản quyền | — |
| [zeeklog/IELTS](https://github.com/zeeklog/IELTS) | 875 / 2026-03-23 / none | "Cambridge 真题, 听力音频, 范文" | KHÔNG DÙNG – chứa tài liệu có bản quyền | — |
| [EthanLin-TWer/ielts](https://github.com/EthanLin-TWer/ielts) | 769 / 2022-05-05 / none | Cambridge English papers 4–15 | KHÔNG DÙNG – chứa tài liệu có bản quyền | — |
| [Dujltqzv/Some-Many-Books](https://github.com/Dujltqzv/Some-Many-Books) | 26,5k / 2026-06-18 / none | Danh sách sách cá nhân (có sách luyện thi) | KHÔNG DÙNG – tài liệu có bản quyền | — |
| [Jackwire/Jackwire.github.io](https://github.com/Jackwire/Jackwire.github.io), [TOEFL-win/TOEFL](https://github.com/TOEFL-win/TOEFL) | 844 / 373 | Tài liệu 托福/雅思/GRE (新东方 v.v.) lưu mạng ổ đĩa | KHÔNG DÙNG – tài liệu có bản quyền | — |

### Nhóm 6 — GEC / chấm bài / corpus lỗi người học

| Repo | ★ / commit / license | Chứa gì | Verdict | Cách dùng |
|---|---|---|---|---|
| [Automattic/harper](https://github.com/Automattic/harper) | 17,9k / 2026-11-25 / Apache-2.0 | Grammar checker offline (Rust, có WASM/harper.js) | DÙNG | Kiểm tra ngữ pháp/chính tả tức thời trong ô viết Task 1/2, không cần mạng; kiểm tay tiếng Anh Anh/Mỹ |
| [chrisjbryant/errant](https://github.com/chrisjbryant/errant) | 472 / 2026-05-28 / MIT | Trích xuất & phân loại lỗi (M/R/U + loại: VERB:TENSE, DET, PREP...) | DÙNG (Python, chạy offline để dựng taxonomy) | Chuẩn thẻ lỗi; thống kê "lỗi hay gặp của bạn" theo loại; không cần chạy trong browser |
| [grammarly/gector](https://github.com/grammarly/gector) | 980 / 2024-05-21 / Apache-2.0 | Mô hình sửa lỗi tag-not-rewrite (cần GPU/Python) | THAM KHẢO | Học mô hình lỗi; dùng offline để gán nhãn mẫu, không ship |
| [languagetool-org/languagetool](https://github.com/languagetool-org/languagetool) | 15,3k / 2026-11-24 / LGPL-2.1 | Kiểm tra ngữ pháp rule-based Java | THAM KHẢO | Nguồn ý tưởng bộ luật; dùng server nội bộ nếu cần; không nhúng vào PWA |
| [scrosseye/ELLIPSE-Corpus](https://github.com/scrosseye/ELLIPSE-Corpus) | 37 / 2026-10-27 / none (README: CC BY 4.0) | ~6.500 bài viết của ELL (học sinh Mỹ) có điểm tổng thể + 6 phân tích (cohesion, syntax, vocabulary, phraseology, grammar, conventions); file thô ~9.000 bài đặt mật khẩu | DÙNG có điều kiện | Mốc hiệu chuẩn rubric chấm tự động; không phải bài IELTS, độ tuổi khác. Kiểm cách tải tệp chính trước khi dùng |
| [keisks/jfleg](https://github.com/keisks/jfleg) | 118 / 2023-06-11 / none (data theo bài báo thường CC BY-NC-SA — chưa xác nhận) | Tập đánh giá GEC lưu loát | THAM KHẢO | Chỉ khi xác nhận license phi thương mại |
| [HillZhang1999/MuCGEC](https://github.com/HillZhang1999/MuCGEC) | 570 / 2023-06-09 / Apache-2.0 | Sửa lỗi tiếng **Trung** (người học Trung), không phải lỗi tiếng Anh | KHÔNG DÙNG | Không liên quan lỗi tiếng Anh của người Việt |
| [neuspell/neuspell](https://github.com/neuspell/neuspell) | 717 / 2023-07-31 / MIT | Sửa chính tả bằng mạng nơ-ron | THAM KHẢO | Quá nặng cho PWA; dùng SCOWL + Harper |
| [nusnlp/m2scorer](https://github.com/nusnlp/m2scorer) | 156 / 2022-09-27 / GPL-2.0 | Tính F0.5 cho GEC | THAM KHẢO | Chỉ cần nếu tự huấn luyện |
| Repo "ielts essay scoring" nhỏ ([khuchuuanh/IELTS-Essay-Scoring](https://github.com/khuchuuanh/IELTS-Essay-Scoring), [July-Tea/EssayMate](https://github.com/July-Tea/EssayMate), [maruf009sultan/AIELTS-WRITING](https://github.com/maruf009sultan/AIELTS-WRITING)...) | 24–38★ | Dự án sinh viên; data bài viết nguồn không rõ (thường scrape trang IELTS) | KHÔNG DÙNG (data) | Không có corpus IELTS mở có license rõ; muốn dữ liệu phải tự thu thập bài của chính người học |
| CLEC / corpus lỗi người học Trung–Việt | — | Không tìm thấy bản công khai trên GitHub; CLEC/ICLE/NUCLE thường có license nghiên cứu hạn chế | CHƯA KIỂM | Danh mục lỗi người Á (mạo từ, số ít/nhiều, thì, giới từ) chuyển được sang người Việt; tự dựng từ lỗi hay gặp + ERRANT |

---

## 3. Top 15 nên dùng (xếp theo giá trị / rủi ro)

1. **Wiktextract / kaikki.org (Wiktionary, CC BY-SA)** — IPA, EN def, ví dụ, từ nguyên, bản dịch tiếng Việt (tham chiếu). Chỗ duy nhất có gloss Việt mở ở quy mô lớn.
2. **Open English WordNet (CC BY 4.0)** — đồng nghĩa, hypernym, phân biệt nghĩa -> bài paraphrase/synonym.
3. **CMUdict (+ g2p_en)** — phiên âm, nhấn âm, đếm âm tiết, chấm bài phát âm.
4. **word-atlas data (CC BY 4.0)** — seed 7.298 từ IELTS với collocation/word family; AI sinh nên cần cờ chất lượng.
5. **DictionaryByGPT4 (CC BY-SA 4.0)** — gốc từ/mẹo nhớ cho từ khó.
6. **ECDICT (trường dẫn xuất: frq, bnc, exchange, lemma)** — hạng tần suất, biến cách; KHÔNG ship nghĩa/collins/oxford/tag.
7. **FrequencyWords en_50k + wordfreq** — kiểm tra chéo tần suất để đặt độ khó (cần xác nhận license data trước khi ship danh sách thô).
8. **SCOWL (en-wl) + dwyl/english-words** — chính tả, từ hợp lệ, Anh/Mỹ.
9. **Tatoeba (từ tatoeba.org)** — câu ví dụ ngắn + bản dịch Việt cho listening/dictation.
10. **ts-fsrs + awesome-fsrs (MIT/CC0)** — lõi lập lịch và nguồn tối ưu tham số.
11. **OpenIELTS-AI + IELTS-Speaking-Simulator + ielts-claude-skills (MIT/Apache/MIT)** — rubric, schema, prompt giám khảo.
12. **Harper (Apache-2.0, WASM)** — bắt lỗi ngữ pháp/chính tả offline khi viết.
13. **whisper.cpp / sherpa-onnx (MIT/Apache-2.0)** — STT cục bộ cho Speaking/dictation.
14. **Kokoro (Apache-2.0)** (và/hoặc sherpa-onnx TTS) — sinh audio từ/câu/đoạn nghe cục bộ; kiểm license giọng.
15. **ERRANT (MIT) + ELLIPSE (CC BY 4.0)** — taxonomy lỗi và mốc hiệu chuẩn bài viết L2. Kèm [yvoronoy/awesome-english](https://github.com/yvoronoy/awesome-english) (CC0) làm danh mục link-out.

---

## 4. Không dùng (và lý do)

**Chứa tài liệu có bản quyền — KHÔNG DÙNG – chứa tài liệu có bản quyền (không mở, không link tải):** hefengxian/my-ielts (4,4k★, 词汇真经/新东方/原书音频), zeeklog/IELTS (875★), EthanLin-TWer/ielts (769★, Cambridge 4–15), sallowayma-git/IELTS-practice (2,4k★) và gtiipoi/ielts-practice (687★) (nạp question bank/âm thanh bên thứ ba), hehonghui/awesome-english-ebooks (39,8k★, tạp chí có bản quyền), andylee1890/NewConceptEnglish (2,2k★), Dujltqzv/Some-Many-Books (26,5k★), Jackwire.github.io (844★), TOEFL-win/TOEFL (373★), 5mdld/anki-english-oald-decks (OALD), ciwga/Oxford3000_Vocab, cd155/collins-vocabulary.

**Nguồn scrape thương mại / không license (từ vựng):** kajweb/dict (3,8k★, scrape 有道), KyleBing/english-vocabulary (2,2k★, phái sinh từ kajweb dù code BSD), mahavivo/english-wordlists (2,6k★, 金山词霸/OALD8), 1eez/103976 (1,1k★), fanhongtao/IELTS (353★), anig1scur/CEFR-Vocabulary-List (không nguồn), qhungngo/EVBCorpus, zeloru/vietnamese-wordnet, matthewreagan/WebstersEnglishDictionary (cổ + không license), WithEnglishWeCan/generated-* (rỗng).

**Không phù hợp / rủi ro license:** HillZhang1999/MuCGEC (lỗi tiếng Trung), ChatTTS (AGPL + hạn chế model), các repo chấm essay sinh viên nhỏ (data nguồn không rõ).

**Chỉ tham khảo, tuyệt đối không chép code/data:** qwerty-learner (GPL-3.0; dict = kajweb, audio = API 有道), earthworm (AGPL-3.0), MuJing (GPL-3.0), DashPlayer (AGPL-3.0), OpenPronounce (AGPL-3.0), espeak-ng (GPL-3.0), languagetool (LGPL).

---

## 5. Chưa kiểm được

- **Kaikki.org** (bản dump Wiktionary) — chưa đọc điều khoản trang, chưa xác nhận trường bản dịch tiếng Việt đủ lớn; cần kiểm trước khi chốt Top 1.
- **License data của wordfreq, FrequencyWords, google-10000-english, SCOWL, wordset, Moby, CMUdict** — chỉ đọc README/API; chưa đọc từng file LICENSE data -> cần đọc tay trước khi ship số liệu thô (dùng hạng/Zipf dẫn xuất thì rủi ro thấp).
- **Common Voice dataset** (CC0 từ Mozilla) và **VOA Learning English** (public domain?) — là nguồn ngoài GitHub, chưa kiểm điều khoản và chất lượng accent.
- **Kokoro / Piper / tiny-voca / sherpa-onnx**: chưa nghe thử, chưa đọc license từng giọng/model; kokoro-js (bản chạy trình duyệt) chưa kiểm.
- **word-atlas**: API báo NOASSERTION vì license tùy biến; đã đọc CONTENT_LICENSE (CC BY 4.0 "trong phạm vi quyền duy trì viên có thể cấp"; audio ElevenLabs) nhưng chưa kiểm độ chính xác nội dung (AI sinh, chưa duyệt) và quyền tái phân phối audio.
- **ECDICT**: chưa kiểm từng cột để xác định phần nào nguồn mở; chưa đọc wiki "选词来源".
- **Gianguyen1234/open-english-vn, knowledgefxg/learning-english, read-frog, qingjian (8,1k★, GPL), hzpt english-note**: chỉ đọc metadata/README đầu; nội dung chưa duyệt.
- **CLEC, ICLE, NUCLE, JFLEG data license, ELLIPSE (cách tải tệp chính khi file thô bị khóa mật khẩu)**: chưa xác nhận.
- **Corpus lỗi của người học Việt và dataset essay IELTS có license rõ**: không tìm thấy trong ~25 truy vấn; có thể nằm ở Kaggle/HuggingFace (ngoài phạm vi GitHub).
- Không chạy code, không tải file data nào; mọi số liệu stars/commit lấy 2026-11-25.
