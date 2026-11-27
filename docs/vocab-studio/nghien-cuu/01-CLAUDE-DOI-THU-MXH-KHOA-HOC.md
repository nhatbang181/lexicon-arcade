# Vocab Studio — Nghiên cứu đối thủ, mạng xã hội, khoa học học tập

Ngày nghiên cứu: 2026-11-27. Người thực hiện: Claude (web search + fetch).

## Ghi chú phương pháp và giới hạn (đọc trước)

- **Reddit không truy cập trực tiếp được** bằng công cụ của tôi (domain chặn crawler). Các phát hiện Reddit dưới đây lấy từ đoạn tóm tắt của công cụ tìm kiếm trên các bản mirror; tôi ghi link thread gốc và đánh dấu "đọc gián tiếp".
- **Voz trả 403 khi fetch**; nội dung Voz lấy từ tóm tắt tìm kiếm (đọc gián tiếp). **Nhóm Facebook IELTS: không truy cập được** — toàn bộ mục này "chưa xác nhận".
- **Về trích dẫn nguyên văn:** do giới hạn bản quyền mà tôi phải tuân theo, tôi **diễn giải sát nghĩa bằng tiếng Việt** thay vì chép nguyên văn nhiều câu; chỉ giữ đúng 1 câu trích ngắn (mục B2). Mỗi phát hiện đều có link để mở kiểm tra câu gốc.
- Nhiều "review 2026" là bài của chính đối thủ (đặc biệt blog Trancy, Lingopie) hoặc trang affiliate → tôi ghi rõ khi nguồn thiên lệch.
- "chưa xác nhận" = tôi không mở được nguồn gốc hoặc các nguồn mâu thuẫn nhau. "theo trí nhớ" = kiến thức nền của tôi, chưa mở lại nguồn trong phiên này.

---

## A. Mổ xẻ đối thủ (trạng thái 2025–2026)

### A1. Bảng tổng hợp

| Sản phẩm | Dịch trong ngữ cảnh | Xử lý đa nghĩa | Lưu → ôn | Được khen nhất | Bị chê / lý do bỏ | Giá |
|---|---|---|---|---|---|---|
| **Language Reactor** | Từ điển popup + dịch máy phụ đề song ngữ; có chế độ đọc văn bản (theo trí nhớ). Không thấy bằng chứng dùng LLM cho từng từ (chưa xác nhận) | Hiện danh sách nghĩa từ điển, người học tự chọn (theo trí nhớ) | Lưu từ/cụm; Pro mới có lưu không giới hạn và xuất Anki kèm audio + ảnh; không có SRS mạnh nội bộ | Phụ đề song ngữ Netflix/YouTube; quy trình sentence mining → Anki "chín" nhất | Chỉ desktop; mẫu xuất Anki cứng, ít tuỳ biến; review store 2024 chê ít cập nhật, phụ đề ngừng tải | Free rộng; Pro ~5 USD/tháng (nguồn là blog đối thủ Trancy → chưa xác nhận) |
| **Migaku** | Popup từ điển + audio + **giải thích AI theo ngữ cảnh câu**; cho sửa prompt AI | Từ điển nhiều nghĩa + AI chọn nghĩa theo câu | Tạo thẻ 1 chạm (câu + audio + ảnh chụp), SRS riêng; **trạng thái từ** Unknown/Learning/Known/Ignored/Tracking hiện bằng gạch chân màu; tự tô "câu đề xuất" (câu chỉ có 1 từ lạ) | Thẻ 1 chạm chất lượng cao; theo dõi số từ đã biết | Đắt, không có gói free; Trustpilot chê chất lượng chưa xứng giá; báo lỗi trạng thái từ tự nhảy về "known" (2025); không luyện nói | ~10 USD/tháng, ~8 USD/tháng trả năm, Lifetime 499 USD (đang sale Black Friday 60%); các nguồn lệch nhau → chưa xác nhận con số chính xác |
| **Readlang** | Click từ → dịch tức thì theo ngữ cảnh (AI); nút **Explain** đọc đúng câu chứa từ | Explain gồm phần "nghĩa trong câu này"; có tab từ điển riêng; cho sửa bản dịch sai | Từ đã click tự thành flashcard kèm câu gốc; SRS nội bộ; xuất được | Ma sát cực thấp (1 click), giao diện gọn; giá rẻ | Người dùng chia rẽ về phần giải thích ngữ cảnh (có người thấy thừa/"lố", có người coi là phần quan trọng nhất); giới hạn free hết nhanh | Free: 10 giải thích/ngày, 10 cụm/ngày; Premium 6 USD/tháng hoặc 48 USD/năm; Premium Plus 15 USD/tháng (model AI tốt nhất) |
| **LingQ** | Click từ → "popular meanings" do cộng đồng nhập + từ điển ngoài; dịch câu bằng máy/AI | Người học tự chọn 1 gợi ý nghĩa; **không kiểm soát chất lượng** gợi ý | Mỗi từ lưu thành "LingQ" có mức 1–4 → Known; tô màu từ mới (xanh) / đang học (vàng) trên mọi bài; SRS có nhưng phần lớn người dùng coi việc gặp lại khi đọc là ôn | Nhập nội dung bất kỳ + đếm "known words" tạo động lực | UI rối, lỗi vặt; nghĩa gợi ý sai/vô nghĩa; tô màu gây xao nhãng; đắt; khiếu nại billing | Premium 14,99 USD/tháng hoặc 119,99 USD/năm; Premium Plus 29,99 USD/tháng; free chỉ 20 từ lưu |
| **Yomitan (+AnkiConnect)** | Từ điển offline popup khi giữ Shift/hover; **không LLM**; không dịch theo câu | Hiện **tất cả** nghĩa của mọi từ điển đã cài, xếp theo từ điển tần suất | 1 nút → tạo thẻ Anki qua AnkiConnect (từ, câu, audio, nghĩa); ôn hoàn toàn trong Anki (FSRS) | Miễn phí, mã nguồn mở, nhanh, không phụ thuộc server | Cài đặt phức tạp; hệ sinh thái chủ yếu cho tiếng Nhật; từ điển EN→VI chất lượng: chưa xác nhận | 0 đ |
| **eJOY AI Dictionary** (VN) | Click từ → định nghĩa, phát âm, đồng nghĩa, collocation, ví dụ, **ngữ cảnh video**; có "AI dictionary" + trợ lý AI giải thích idiom/câu | Hiện nhiều nghĩa kiểu từ điển; mức độ AI chọn nghĩa theo câu: chưa xác nhận | Lưu từ/cụm/đoạn → sổ từ → **10+ game ôn** (flashcard, trắc nghiệm, điền từ, sắp xếp, nói, nghe) + nhắc SRS; đồng bộ app | Học qua video; nhiều game | Free chỉ lưu ~20 từ/tháng; Pro đắt | 4,1★ / ~5K đánh giá / ~700K người dùng; Pro App Store 22,99 USD/tháng, 114,99 USD/năm |
| **Toucan (by Babbel)** | Tự thay một số từ trên trang bằng từ ngoại ngữ (dịch máy) — ngược chiều nhu cầu IceElse | Không xử lý; thay từ theo ngữ cảnh hay sai (theo trí nhớ) | Có lưu từ + quiz nhẹ | Thụ động, không tốn công | Công ty Toucan đã đóng 2023, Babbel chỉ mua công nghệ; bản cập nhật cuối thấy được: 07/2025 → nguy cơ bị bỏ rơi | Miễn phí |
| **Trancy** | Tra từ AI "theo đúng cảnh video"; phụ đề song ngữ AI; dịch trang web song ngữ | AI định nghĩa theo ngữ cảnh (Premium) | Sổ từ + flashcard trong "Learning Center"; free giới hạn 100 từ / 50 câu | AI subtitle; có luyện nói | Giá hiển thị thiếu minh bạch; ôn tập nông | Free vĩnh viễn; Premium ~26 USD/năm (nguồn là blog Trancy → chưa xác nhận); gói Advanced AI chọn model (GPT/Claude/Gemini/DeepSeek) |
| **Immersive Translate** | Dịch song ngữ cả trang + hover dịch đoạn; chọn engine (DeepL, OpenAI, Claude, Gemini, DeepSeek) | Không nhắm tới từ vựng | Không có vòng lưu → ôn đáng kể (chưa xác nhận) | Đọc song ngữ mượt, nhiều engine, tự cắm API key | Không phải công cụ học từ; model xịn bị giới hạn ở free | Freemium; giá Pro: chưa xác nhận (trang giá không đọc được) |
| **Anki** | Không có; cần Yomitan/AnkiConnect | Tự làm | Chuẩn vàng SRS; FSRS tích hợp, FSRS-6 trong các bản 2025 (bản mặc định chính xác: chưa xác nhận) | Miễn phí, tuỳ biến vô hạn, FSRS | Tạo thẻ tốn hàng giờ; backlog; UI khô; "như bị phạt" | Free (iOS 24,99 USD một lần) |
| **Mochi (mochi.cards)** | Không; có AI tạo thẻ (Pro) | — | Markdown card; FSRS tuỳ chọn từ giữa 2025 | UI đẹp, markdown | Sync + AI phải trả tiền | Pro ~5 USD/tháng |
| **Mochi Dictionary / MochiMochi** (VN) | Tra từ tại chỗ bằng từ điển Anh–Việt | Từ điển | Lưu từ → ôn theo "Thời điểm vàng" (SRS) | Quen thuộc với người học IELTS Việt | Review chê thiếu cụm từ và thiếu Anh–Anh | ~80K người dùng, 4,1★; giá: chưa xác nhận |
| **Lingvist** | Không dịch trang web; cloze trong câu có sẵn | Mỗi thẻ gắn 1 câu → 1 nghĩa | Thuật toán thích ứng; "custom decks": dán danh sách từ → tự sinh định nghĩa + câu | Nhanh, tối giản, cloze gõ đáp án | "Dạy trong chân không"; hint sai; custom deck không có ở mọi ngôn ngữ; không offline | 9,99 USD/tháng hoặc 79,99 USD/năm |
| **Vocabulary.com** | Không; từ điển Anh–Anh viết tay rất dễ hiểu | **Điểm mạnh**: câu hỏi kiểm tra từng nghĩa riêng; đáp án nhiễu là các nghĩa khác của chính từ đó | Danh sách → câu hỏi thích ứng đa dạng dạng thức | Giải thích từ sống động; câu hỏi phân biệt nghĩa | Thiên về học sinh bản ngữ; không song ngữ; free giới hạn 10 câu/ngày | Các nguồn lệch nhau (59,99 USD/năm cá nhân?) → chưa xác nhận |

Nguồn bảng: Language Reactor — [Trancy so sánh](https://www.trancy.org/blog/trancy-vs-language-reactor-which-is-better-in-2026-3179d225200580118e5adf26153345a1) (thiên lệch), [forum LLN review](https://forum.languagelearningwithnetflix.com/t/my-language-reactor-review/13008), [Chrome Web Store reviews](https://chromewebstore.google.com/detail/hoombieeljmmljlkjmnheibnpciblicm/reviews?hl=en). Migaku — [Chrome Web Store](https://chromewebstore.google.com/detail/lkhiljgmbeecmljiogckofcalncmfnfo), [blog trạng thái từ](https://migaku.com/blog/youtube/supercharge-your-language-learning-tracking-learned-words), [starter guide](https://migaku.com/starter-guide), [pricing](https://migaku.com/pricing), [Trustpilot](https://ca.trustpilot.com/review/migaku.com). Readlang — [pricing](https://readlang.com/pricing), [forum Explain](https://forum.readlang.com/t/feature-improvement-not-quite-so-context-aware-explain/2249), [sửa dịch sai](https://forum.readlang.com/t/edit-incorrect-translations/35). LingQ — [Storylearning review](https://storylearning.com/lingq-review), [forum nghĩa sai](https://forum.lingq.com/t/dictionary-translation-inaccuracy/386015), [Trustpilot](https://ie.trustpilot.com/review/lingq.com), [FluentU review](https://www.fluentu.com/blog/lingq-review/). Yomitan — [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/yomitan/), [hướng dẫn Anki](https://gsm-docs.pages.dev/docs/getting-started/yomitan-anki). eJOY — [Chrome Web Store](https://chromewebstore.google.com/detail/ejoy-ai-dictionary/amfojhdiedpdnlijjbhjnhokbnohfdfb), [App Store](https://apps.apple.com/us/app/ejoy-learn-english-with-videos/id1258329729), [Product Hunt](https://www.producthunt.com/products/ejoy-for-chrome/reviews). Toucan — [tech.eu](https://tech.eu/2023/09/19/babbel-expands-language-learning-ecosystem-with-toucan-acquisition), [Chrome Web Store](https://chromewebstore.google.com/detail/toucan-by-babbel-language/lokjgaehpcnlmkebpmjiofccpklbmoci). Trancy — [pricing](https://trancy.org/pricing). Immersive Translate — [pricing](https://immersivetranslate.com/pricing). Anki/FSRS — [fsrs4anki v6.0.0](https://newreleases.io/project/github/open-spaced-repetition/fsrs4anki/release/v6.0.0), [Anki releases](https://github.com/ankitects/anki/releases). Mochi — [pricing](https://mochi.cards/pricing/), [changelog](https://mochi.cards/changelog/). Mochi Dictionary — [Chrome Web Store](https://chromewebstore.google.com/detail/mochi-dictionary-extensio/ejmmioggcokagpjlajeilkakgphhmmbj). Lingvist — [FluentU review](https://www.fluentu.com/blog/lingvist-review/), [Trustpilot](https://ie.trustpilot.com/review/lingvist.com). Vocabulary.com — [VocabTrainer](https://www.vocabulary.com/articles/announcements/vocabulary-com-launches-vocabtrainer-for-adaptive-gamified-learning/), [iTechGuides giá](https://www.itechguides.com/products/vocabulary-com/pricing/).

### A2. Tân binh 2026 (cùng đúng ý tưởng của IceElse)

| Tên | Điểm đáng chú ý | Nguồn |
|---|---|---|
| **Read Frog** (mã nguồn mở) | Dịch AI đọc cả bài để giữ ngữ cảnh + flashcard **FSRS** | [addons.mozilla.org](https://addons.mozilla.org/addon/2915292/) |
| **ReadLingo** | Dịch từ đã chọn, câu ví dụ AI, SM-2, **tô lại từ đã lưu trên trang web**; 3 USD/tháng cho AI + xuất Anki | [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/readlingo/) |
| **Memdora** | Tô từ đã lưu ở mọi trang + tự lên lịch ôn | [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/memdora/) |
| **Gato**, **Gifokamp**, **LinguaVault** | Double-click → dịch theo ngữ cảnh → lưu kèm câu gốc → SRS (SM-2) | [Gato](https://chromewebstore.google.com/detail/nbljhkoabjlchochcncpnjjbpfakdndd), [Gifokamp](https://chromewebstore.google.com/detail/fcbecijlpajjncldjaiigbhalkgngcip), [LinguaVault](https://chromewebstore.google.com/detail/mecijbfplplbginciklioffglbgdolgd) |
| **Manabi Reader** (iOS, tiếng Nhật) | Theo dõi cục bộ mọi từ đã đọc, hiển thị từ mới / đang học qua flashcard | [HN](https://news.ycombinator.com/item?id=44049811) |

Kết luận: vòng "chọn từ → dịch AI theo ngữ cảnh → lưu câu gốc → SRS → tô lại" **đã thành hàng phổ thông trong 2026**. Khác biệt còn lại của IceElse nằm ở: EN→VI chất lượng cao, hướng IELTS (collocation, output), và kiểm soát backlog — không nằm ở số lượng chế độ học.

### A3. Tính năng đáng "chôm"

1. **Readlang: lưu = hệ quả của tra.** Click là đã có thẻ kèm câu gốc; không có bước "tạo thẻ". Kèm nút sửa bản dịch sai. ([pricing](https://readlang.com/pricing), [forum](https://forum.readlang.com/t/edit-incorrect-translations/35))
2. **Readlang Explain 3 tầng** (nghĩa chung → cách dùng → nghĩa trong câu này), nhưng tầng 3 nên **thu gọn được** vì người dùng chia rẽ. ([forum](https://forum.readlang.com/t/feature-improvement-not-quite-so-context-aware-explain/2249))
3. **Migaku: trạng thái từ + gạch chân màu mảnh** (không tô nền) và **"câu đề xuất" = câu chỉ có 1 từ lạ** (i+1) → dùng làm tiêu chí chọn câu cho thẻ cloze. ([blog](https://migaku.com/blog/youtube/supercharge-your-language-learning-tracking-learned-words), [starter guide](https://migaku.com/starter-guide))
4. **Vocabulary.com: câu hỏi phân biệt nghĩa** — đáp án nhiễu là các nghĩa khác của cùng từ. Đây là cách ôn đa nghĩa tốt nhất tìm thấy. ([nguồn](https://www.vocabulary.com/lists/56cwbgvs/act-multiple-meaning-words))
5. **Yomitan: xếp nghĩa theo tần suất + hiện đủ nghĩa từ điển** làm lưới an toàn bên cạnh nghĩa AI chọn. ([nguồn](https://github.com/MarvNC/yomitan-dictionaries))
6. **LingQ: bộ đếm "known words"** làm thước đo tiến bộ dài hạn (không phải streak). ([nguồn](https://www.fluentu.com/blog/lingq-review/))
7. **Lingvist: cloze gõ đáp án trong câu, cực nhanh** — mẫu cho chế độ cloze. ([nguồn](https://www.fluentu.com/blog/lingvist-review/))
8. **Language Reactor/Anki: lối thoát dữ liệu** (xuất Anki/CSV) — người dùng nghiêm túc đòi điều này. ([nguồn](https://forum.languagelearningwithnetflix.com/t/my-language-reactor-review/13008))

### A4. Sai lầm cần tránh

1. **Nghĩa không được kiểm chứng** (LingQ: gợi ý cộng đồng sai/vô nghĩa, không QC) → mọi nghĩa AI phải đối chiếu được với từ điển và sửa được. ([forum LingQ](https://forum.lingq.com/t/dictionary-translation-inaccuracy/386015))
2. **Tô màu gây xao nhãng** — chính người sáng lập Readlang từng nêu đây là lý do không thích LingQ. ([HN](https://news.ycombinator.com/item?id=5442090))
3. **UI rối, quá nhiều thứ** (LingQ; eJOY 10+ game). ([HN](https://news.ycombinator.com/item?id=44390543), [HN](https://news.ycombinator.com/item?id=7451128))
4. **Lưu không giới hạn → backlog → bỏ** (Anki). Xem mục B.
5. **Ôn tách rời việc đọc** (Lingvist "trong chân không"). ([FluentU](https://www.fluentu.com/blog/lingvist-review/))
6. **Phụ thuộc DOM của trang bên thứ ba rồi không bảo trì** (Language Reactor bị chê ngừng cập nhật; Toucan mồ côi). ([store reviews](https://chromewebstore.google.com/detail/hoombieeljmmljlkjmnheibnpciblicm/reviews?hl=en))
7. **Tự thay từ trên trang kiểu Toucan** — sai ngữ cảnh và phá trải nghiệm đọc (theo trí nhớ, chưa xác nhận bằng nguồn 2026).
8. **Lỗi trạng thái từ** (Migaku: từ tự nhảy về "known") phá lòng tin → trạng thái phải có nguồn sự thật duy nhất. ([community Migaku](https://migaku.com/community/c/1159310492981022740))

---

## B. Kênh mạng xã hội — người học thật nói gì

### B1. Reddit (đọc gián tiếp qua tóm tắt tìm kiếm — chưa mở trực tiếp)

| # | Phát hiện (diễn giải) | Link |
|---|---|---|
| R1 | r/languagelearning 04/2025: người học tiếng Bồ hỏi ChatGPT một từ lóng, model **bịa hẳn nghĩa**; hai từ điển cho nghĩa khác hoàn toàn. Bình luận: người mới không có cách nào biết câu nào của AI là đúng. | [thread](https://www.reddit.com/r/languagelearning/comments/1k6ymdn/dont_blindly_trust_ai_for_language_learning) |
| R2 | r/languagelearning 06/2025, thread cảnh báo "cực kỳ thận trọng với AI" — cùng chủ đề. Nội dung chi tiết: chưa xác nhận. | [thread](https://www.reddit.com/r/languagelearning/comments/1lfio88/be_extremely_cautious_with_ai_dont_do_the_same) |
| R3 | r/languagelearning 12/2024, "12 năm học ngoại ngữ với Anki": có giai đoạn nhiều năm **chỉ ôn, không thêm thẻ mới** khi đời sống thay đổi; một người khác báo ôn chỉ ~20 phút nhưng **thêm thẻ mất hàng giờ** và nghi ngờ có đáng không. | [thread](https://www.reddit.com/r/languagelearning/comments/1ho8osy/12_years_of_studying_foreign_languages_with_anki) |
| R4 | r/LearnJapanese 04/2024: một người bỏ hẳn Anki, chỉ giữ danh sách bên lề thỉnh thoảng liếc; thấy việc **không có con số ôn gây áp lực** là điểm cộng. Người khác phản biện: một số thứ phải gặp lại vài ngày liền mới "vào". | [thread](https://www.reddit.com/r/LearnJapanese/comments/1cd0yvl/tired_of_forgetting_words_try_my_ironclad_method) |
| R5 | r/LearnJapanese 01/2025: PSA cảnh giác mọi app "AI-powered"; câu trả lời của bot nghe hợp lý nhưng cần sửa. | [thread](https://www.reddit.com/r/LearnJapanese/comments/1i17zhg/psa_beware_all_aipowered_apps_especially_those) |
| R6 | r/IELTS: không lấy được thread nào (chưa xác nhận). Thay thế: bài học IELTS của Oxford Online English khuyên band 7 nên **rút 5–10 collocation từ mỗi bài đọc bằng từ đã biết**, thay vì học danh sách từ "cao cấp" rồi dùng sai. | [bài học](https://www.lingq.com/en/learn-english-online/courses/734892/ielts-writing-how-to-improve-your-voc-5508856/) |

### B2. Hacker News (đọc qua API Algolia — đã xác nhận)

| # | Phát hiện | Link |
|---|---|---|
| H1 | Lỡ **một** buổi → backlog quá tải → bỏ hẳn. Trích: "I just stopped trying to use Anki at all." (aoanla, 01/2024) | [item 39166428](https://news.ycombinator.com/item?id=39166428) |
| H2 | Có con nhỏ, không giữ nổi backlog cùng lúc học mới → **ngừng học tiếng Trung vài năm**; thấy Anki không vui. (martindbp, 2022) | [item 32394967](https://news.ycombinator.com/item?id=32394967) |
| H3 | Cách sống sót phổ biến: đưa thẻ mới về 0 trong 1–2 tuần cho tới khi hết nợ (Jtsummers, 2024); chấp nhận nợ 1.000–2.000 thẻ, không cố về 0 (rsanek, 2024, thread "Anki can feel like punishment"); ôn thẻ quá hạn nhất trước (somsak2, 2023); xoá thẻ không thật cần (klevertree, 2020). | [41915224](https://news.ycombinator.com/item?id=41915224), [40467130](https://news.ycombinator.com/item?id=40467130), [35517160](https://news.ycombinator.com/item?id=35517160), [24859247](https://news.ycombinator.com/item?id=24859247) |
| H4 | Người sáng lập Readlang (2013) về LingQ: hơi đắt, UI rối, và **tô màu từ làm xao nhãng khỏi nội dung**. | [item 5442090](https://news.ycombinator.com/item?id=5442090) |
| H5 | LingQ 2025: "công cụ tốt nhất từng thử" nhờ nhập nội dung, nhưng nhiều lỗi, cần đánh bóng UX. Một người khác (06/2026) chán trả tiền LingQ + Clozemaster nên tự làm bản self-host. | [44390543](https://news.ycombinator.com/item?id=44390543), [48517381](https://news.ycombinator.com/item?id=48517381) |
| H6 | Dùng LLM tạo câu ví dụ cho thẻ: hiệu quả nhanh hơn hẳn **nhưng** tác giả nhờ người bản ngữ kiểm và chỉ giữ câu mà nhiều LLM đồng thuận. (jbstack, 2025) | [45792615](https://news.ycombinator.com/item?id=45792615), [44977157](https://news.ycombinator.com/item?id=44977157) |
| H7 | Lời khuyên đọc: khoanh chỗ không hiểu rồi đi tiếp, chỉ tra hết khi trình độ đã đủ. (adastra22, 2022) | [item 30731928](https://news.ycombinator.com/item?id=30731928) |

### B3. Cộng đồng Việt Nam

| # | Phát hiện (diễn giải) | Link | Mức xác nhận |
|---|---|---|---|
| V1 | Voz, "Nản thật sự với việc học từ vựng": cày Anki hàng giờ chỉ được vài từ mỗi giờ → nản; thẻ chữ trơn không ảnh/âm thanh gây chán; có người chuyển sang truyện tranh, phim, podcast. | [voz](https://voz.vn/t/nan-that-su-voi-viec-hoc-tu-vung-mat-luon-cam-hung-%C4%91e-hoc.126370/page-2) | gián tiếp |
| V2 | Voz, "Cách học từ vựng tiếng Anh?": Anki tiện nhưng **làm thẻ rất ngán**; deck có sẵn quá cơ bản; thẻ tự làm nhớ lâu hơn. | [voz](https://voz.vn/t/cach-hoc-tu-vung-tieng-anh.338748/) | gián tiếp |
| V3 | Voz, "Cách học từ vựng tốt nhất": chê Anki khuyến khích học **tách khỏi ngữ cảnh** nên khó nhớ lâu. | [voz](https://voz.vn/t/cach-hoc-tung-vung-tot-nhat.59032/) | gián tiếp |
| V4 | Voz 2024–2025: dùng ChatGPT sinh nội dung thẻ rồi nhập Anki; thêm từ khi đọc/xem video; một bạn ~IELTS 2.0 tự làm thẻ từ "4000 Essential English Words" với câu ví dụ + audio do AI tạo. | [voz 1](https://voz.vn/t/ung-dung-hoc-va-on-tap-tu-vung-cho-phep-tu-tao-bo-tu-tieng-anh.1029281/), [voz 2](https://voz.vn/p/43014368/) | gián tiếp |
| V5 | Voz có thread dài giới thiệu Spaced Repetition như "bí kíp ít người Việt biết" → SRS vẫn chưa phổ cập. | [voz](https://voz.vn/p/42378097/) | chỉ thấy tiêu đề |
| V6 | Tinh tế: Anki tuỳ biến sâu nhưng giao diện khô, người mới mất thời gian làm quen, **không có nội dung sẵn cho người Việt**; thói quen được khuyên: tra phiên âm, đọc theo, tìm ảnh minh hoạ; dùng TFlat để tra + nghe phát âm. | [tinhte 1](https://tinhte.vn/thread/bat-mi-4-ung-dung-hoc-tu-vung-tieng-anh-qua-flashcards.4038303/), [tinhte 2](https://tinhte.vn/thread/chia-se-3-cach-hoc-tu-vung-tieng-anh-hieu-qua-tu-mot-dua-ga-mo-den-thanh-thao.2919055/) | gián tiếp |
| V7 | ITviec (bài cá nhân): ~30 phút Anki/ngày, vốn từ tăng rõ; **dừng hẳn sau 2 năm** khi nhu cầu học từ kiểu này hết. | [itviec](https://itviec.com/cuoc-thi-viet/minh-hoc-tieng-anh-bang-flashcard) | gián tiếp |
| V8 | Mochi Dictionary (review store): người dùng Việt chê thiếu **cụm từ** và thiếu từ điển Anh–Anh. | [Chrome Web Store](https://chromewebstore.google.com/detail/ejmmioggcokagpjlajeilkakgphhmmbj/reviews?hl=en) | gián tiếp |
| V9 | Nhóm Facebook IELTS | — | **chưa xác nhận** (không truy cập được) |

### B4. Diễn đàn chuyên ngành khác (bổ sung, đã mở trực tiếp)

| # | Phát hiện | Link |
|---|---|---|
| F1 | WaniKani 07/2026: người học nói quy trình ôn làm họ tức giận tới mức muốn bỏ tiếng Nhật; hơn 100 lượt ôn mỗi ngày; lời khuyên: giới hạn lô 30–40, lùi cấp. | [thread](https://community.wanikani.com/t/srs-is-making-me-hate-learning-japanese-it-makes-me-want-to-quit-the-language/74989) |
| F2 | Readlang forum 03/2025: một người thấy phần "nghĩa trong câu này" của Explain thường vô ích và suy diễn quá; người khác và dev coi đó là toàn bộ giá trị. | [thread](https://forum.readlang.com/t/feature-improvement-not-quite-so-context-aware-explain/2249) |
| F3 | LingQ forum 04/2024: nghĩa gợi ý đôi khi thiếu/sai/vô nghĩa, phải tra nơi khác; không có kiểm soát chất lượng. | [thread](https://forum.lingq.com/t/dictionary-translation-inaccuracy/386015) |
| F4 | Anki forum (hình ảnh): ảnh hợp với danh từ cụ thể, kém với từ trừu tượng; tốn công và dung lượng đồng bộ. Phe Fluent Forever thì cho là đáng công. | [Anki forum](https://forums.ankiweb.net/t/question-about-vocabulary-card-design/39744), [MetaFilter](https://ask.metafilter.com/335286/How-do-I-design-better-active-vocabulary-recall-question-cards) |
| F5 | LessWrong: quá nhiều thẻ và nợ ôn dồn là lý do chính khiến không ai trụ được với Anki; đề xuất trần ôn rất thấp mỗi ngày. | [bài](https://www.lesswrong.com/posts/7Q7DPSk4iGFJd8DRk) |

### B5. Tổng hợp theo 5 chủ đề

- **Lưu từ khi đọc:** chi phí *tạo thẻ* (không phải ôn) là thứ bị than nhiều nhất (R3, V2). IceElse giải quyết đúng chỗ này. Nhưng lưu dễ quá sinh "hội chứng sưu tầm": nên đánh dấu nhẹ khi đọc, **quyết định sau** từ nào đáng học ([bài phân tích](https://howwelearnlanguages.substack.com/p/which-words-should-you-actually-save)).
- **Backlog:** là lý do bỏ số 1 (H1, H2, F1, F5). Cách cộng đồng tự cứu: dừng thẻ mới, chấp nhận nợ, xoá bớt thẻ (H3).
- **LLM dịch sai:** lỗi đáng sợ nhất là **bịa tự tin** ở từ lóng/hiếm (R1); người có kinh nghiệm luôn đối chiếu chéo (H6).
- **Ảnh trên thẻ:** ý kiến chia đôi; đồng thuận là chỉ đáng với từ cụ thể (F4). Người Việt thì hay khuyên dùng ảnh (V1, V6).
- **Tô từ đã biết/đã lưu:** động lực với người thích số liệu (LingQ, Migaku) nhưng gây xao nhãng nếu đậm (H4).

---

## C. Kiểm tra khoa học học tập cho 10 chế độ

### C1. Bằng chứng nền

| Nguyên lý | Kết quả chính | Nguồn |
|---|---|---|
| Retrieval practice | Meta-analysis 272 effect size, 15.472 người: tự kiểm tra tốt hơn học lại và mọi điều kiện so sánh | [Adesope et al. 2017, RER 87(3)](https://doi.org/10.3102/0034654316689306) |
| Spacing trong L2 | 98 effect size / 48 thí nghiệm: hiệu ứng trung bình–lớn; giãn dài hơn thắng ở posttest trễ | [Kim & Webb 2022, Language Learning 72(1)](https://eld.bl.uk/catalog/100152978253_0x000001) |
| Involvement Load | Lý thuyết gốc: need + search + evaluation | [Laufer & Hulstijn 2001](https://doi.org/10.1093/applin/22.1.1) |
| ILH meta-analysis | 42 nghiên cứu, 398 effect size: **evaluation** đóng góp nhiều nhất, rồi need; **search không đóng góp**; involvement load ảnh hưởng mạnh hơn thời gian làm bài | [Yanagisawa & Webb 2021](https://zendy.io/title/10.1111/lang.12444) |
| Bốn strand của Nation | Khoá học cân bằng chia thời gian xấp xỉ đều: meaning-focused input, meaning-focused output, language-focused learning, fluency development | [Nation 2007](https://openaccess.wgtn.ac.nz/articles/journal_contribution/The_four_strands/12552167) |
| Semantic clustering | Học các từ gần nghĩa cùng lúc cần nhiều lượt hơn / nhớ chậm hơn | [Tinkham 1997](https://ideals.illinois.edu/items/19069), [Erten & Tekin 2008](https://acikerisim.comu.edu.tr/items/7a90a159-d648-49ff-aabb-94a7b47c4a5e), [Nakata & Suzuki 2019](https://www.cambridge.org/core/product/F58BA8D70385603B9C42E408BFCB8A10) |
| Gloss L1 | Meta-regression 359 effect size: **gloss L1 cho kết quả tốt hơn gloss L2**; gloss dạng trắc nghiệm hiệu quả nhất | [Yanagisawa, Webb & Uchihara 2020, SSLA](https://www.cambridge.org/core/product/38124150D59DF3039EE1FF5AE88FE922) |
| Ảnh | L1 + ảnh thắng ở test ngay (g≈0,33–0,35) nhưng lợi thế **gần như biến mất ở test trễ**; meta bậc hai: gloss đơn kênh hiệu quả hơn đa kênh | [Zhang, Sala & Gobet 2025](https://researchonline.lse.ac.uk/id/eprint/127744), [Mahdi et al. 2024](https://doaj.org/article/d4e748b431a644d080453ea22b22db8e), Boers et al. 2017, System 66 (chưa mở bản gốc) |
| Production effect | Đọc to từ L2 giúp nhớ hơn đọc thầm; hiệu ứng ở L2 còn lớn hơn L1 | [Icht & Mama 2022](https://cris.iucc.ac.il/en/publications/the-effect-of-vocal-production-on-vocabulary-learning-in-a-second/), [Brown & Roembke 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11111515/) |
| Viết câu với từ mới | Viết câu **ức chế** việc học dạng từ ở giai đoạn đầu (2 thí nghiệm, hiệu ứng âm mạnh) | [Barcroft 2004](https://profiles.wustl.edu/en/publications/effects-of-sentence-writing-in-second-language-lexical-acquisitio/) |
| Fluency 4/3/2 | Nói lại cùng nội dung dưới áp lực thời gian tăng fluency và chuyển sang chủ đề mới; chỉ 47 người, 2 tuần | [de Jong & Perfetti 2011](https://www.lrdc.pitt.edu/perfettilab/pubpdfs/de%20Jong%20Language%20Learning.pdf) |
| Shadowing | Giúp xử lý nghe bottom-up, chủ yếu ở người trình độ thấp; systematic review: lợi cho comprehensibility/fluency/prosody, âm đơn lẻ chưa rõ; mẫu nhỏ, quy trình chưa chuẩn hoá | [Hamada 2018 review](https://journals.sagepub.com/doi/10.1177/0033688218771380), [Oxford review 2024](https://ora.ox.ac.uk/objects/uuid:3104cae1-3a6b-400a-b173-de44384238d2) |
| Collocation + đối chiếu L1 | Nhóm đối chiếu + dịch thắng cả hai nhóm còn lại ở mọi bài test (từ đơn và collocation), thời gian bằng nhau | [Laufer & Girsai 2008](https://cris.haifa.ac.il/en/publications/form-focused-instruction-in-second-language-vocabulary-learning-a/); Webb & Kagimoto 2011, Applied Linguistics 32(3) (chỉ xác nhận được thư mục) |
| Word family | Người học ESL nâng cao vẫn **không tạo được nhiều dạng phái sinh**; dạy hình thái có hiệu ứng vừa (d≈0,32, trên trẻ em — ngoại suy) | [Schmitt & Zimmerman 2002 (qua trích dẫn)](https://www.benjamins.com/catalog/itl.20020.lau), [Goodwin & Ahn 2013](https://link.springer.com/article/10.1007/s10648-024-09953-3) |
| LLM và đa nghĩa | GPT-4o đạt >90% khi tự do giải thích nghĩa từ trong ngữ cảnh (tiếng Anh); ngang hệ WSD chuyên dụng. **Không có số liệu cho EN→VI** | [arXiv 2509.13905](https://arxiv.org/abs/2509.13905v1) |
| IELTS band 7 Lexical Resource | Yêu cầu dùng được từ ít phổ biến với **nhận thức về style và collocation**, còn vài lựa chọn chưa chuẩn | [IDP](https://ielts.idp.com/prepare/article-increase-your-band-score-with-precise-word-choices) (diễn đạt qua nguồn thứ cấp; nên đối chiếu PDF chính thức) |

### C2. Chấm từng chế độ

| # | Chế độ | Mức bằng chứng | Nhận định | Khuyến nghị thiết kế |
|---|---|---|---|---|
| 1 | Flashcard 4 nút (FSRS) | **Mạnh** | Retrieval + spacing là cặp có bằng chứng tốt nhất | Lõi. Mặt trước EN (kèm câu), mặt sau VI + IPA + audio. Gloss L1 là đúng hướng |
| 2 | Contextual cloze | **Mạnh** | Retrieval dạng recall, có ngữ cảnh; gloss/đáp án trắc nghiệm còn là dạng gloss hiệu quả nhất | Lõi. Dùng **câu gốc người học đã đọc**; ưu tiên câu chỉ có 1 từ lạ. Xoay vòng 2–3 câu để tránh thuộc câu |
| 3 | Listen-spell / shadowing | **Vừa** | Nghe–gõ = retrieval dạng từ qua kênh nghe (hợp IELTS Listening, nơi sai chính tả mất điểm). Shadowing: lợi cho nghe bottom-up, chủ yếu trình độ thấp | Giữ **listen-spell** như một kiểu thẻ trong hàng đợi. Shadowing ở cấp *từ đơn* gần như chỉ là production effect → làm ở cấp câu, tuỳ chọn |
| 4 | Audio Walk rảnh tay | **Yếu / chưa có nghiên cứu trực tiếp** | Không chấm điểm → FSRS không có tín hiệu; chú ý bị chia | Coi là **phơi nhiễm thêm**, không tính là ôn, không cập nhật lịch FSRS. Nếu có khoảng lặng để tự nhớ rồi mới đọc đáp án thì vẫn là retrieval nhẹ |
| 5 | Collocation builder | **Mạnh cho mục tiêu IELTS** | Band 7 đòi collocation; đối chiếu L1 + dịch thắng rõ (Laufer & Girsai) | Giữ, ưu tiên cao. Thêm bước đối chiếu Việt–Anh (chỗ người Việt hay dịch word-by-word sai). Chỉ mở cho từ đã qua giai đoạn học ban đầu |
| 6 | Contrastive duel (gần nghĩa) | **Rủi ro — có thể phản tác dụng** | Học các từ gần nghĩa *cùng lúc* gây nhiễu (Tinkham, Waring, Higa, Erten & Tekin). Nakata & Suzuki 2019: nhiều lỗi nhiễu hơn dù điểm posttest không khác; Ishii 2015 không thấy khác biệt → bằng chứng hỗn hợp nhưng **không có bằng chứng có lợi** khi cả hai còn mới | **Chỉ mở khi cả hai từ đã ổn định** (ví dụ stability FSRS ≥ ~21 ngày), hoặc khi hệ thống phát hiện người học nhầm lẫn hai từ. Không bao giờ giới thiệu 2 từ gần nghĩa mới trong cùng ngày |
| 7 | Word-family lab | **Vừa** | Người học nâng cao vẫn hổng dạng phái sinh; IELTS Writing phạt lỗi word form | Giữ ở dạng nhẹ: bài tập điền dạng đúng vào câu. Chỉ cho từ đã biết nghĩa gốc. Bằng chứng can thiệp chủ yếu từ trẻ em → ngoại suy |
| 8 | Micro-output + Story Weaver | **Mạnh nhưng phụ thuộc thời điểm** | Evaluation là thành phần mạnh nhất của ILH; thuộc strand output của Nation. **Nhưng** Barcroft 2004: viết câu với từ *vừa gặp* làm hỏng việc nhớ dạng từ | Giữ, nhưng **chỉ rút từ đã qua ≥2–3 lần ôn thành công**. 3–5 từ / 40–80 chữ là hợp lý. Phản hồi AI phải kiểm tra collocation + register, không chỉ ngữ pháp. Không nhồi từ gượng ép (band descriptor phạt dùng từ không tự nhiên) |
| 9 | Speed Fluency 60s | **Vừa–yếu, dễ thành gimmick** | Strand fluency của Nation yêu cầu *chỉ vật liệu đã biết*, áp lực tốc độ, tập trung vào nghĩa. Bằng chứng thực nghiệm (4/3/2) là ở cấp bài nói, không phải nhận diện từ đơn | Chỉ dùng từ đã mature; không cập nhật FSRS bằng kết quả tốc độ; 2–3 phút là đủ. Nếu phải cắt 1 chế độ, cắt cái này hoặc Audio Walk |
| 10 | Leech Rescue | **Hợp lý về nguyên lý, ít nghiên cứu trực tiếp** | Thẻ sai lặp lại ăn thời gian không cân xứng; Anki tự treo leech ([Anki manual](https://docs.ankiweb.net/leeches.html)) | Giữ nhưng đổi bản chất: **viết lại thẻ** (câu khác, mnemonic/keyword, ảnh nếu từ cụ thể, tách khỏi từ gây nhiễu) hoặc **cho phép bỏ**. Đây là chỗ hợp nhất để dùng ảnh/keyword |

Về **ảnh tuỳ chọn trên thẻ**: lợi ích nhỏ và phai theo thời gian; có thể kéo chú ý khỏi dạng từ. Để tuỳ chọn, mặc định tắt, gợi ý chỉ cho danh từ cụ thể và thẻ leech. Không tự sinh ảnh cho mọi thẻ.

### C3. Những điểm nghiên cứu cho là phản tác dụng (cần sửa thiết kế)

1. **Giới thiệu từ gần nghĩa cùng lúc** (chế độ 6 nếu áp dụng cho từ mới).
2. **Bắt viết câu với từ vừa lưu** (chế độ 8 nếu không có cổng thời điểm).
3. **Luyện tốc độ trên từ chưa thuộc** (chế độ 9) — sai định nghĩa fluency của Nation, dễ củng cố lỗi.
4. **Cho Audio Walk / Speed Fluency ghi điểm vào FSRS** — tín hiệu nhiễu làm hỏng lịch.
5. **10 chế độ ngang hàng** — bản thân không có nghiên cứu nào nói "nhiều chế độ hơn thì tốt hơn"; ILH cho thấy chất lượng xử lý quan trọng hơn thời gian, và UI rối là lý do bỏ app lặp lại ở mục A/B. Nên: 1 hàng đợi + hệ thống **tự chọn kiểu thẻ theo độ chín của từ**, người học không phải chọn chế độ.

### C4. Phân bổ thời gian hằng ngày đề xuất (mục tiêu band 7+)

Cơ sở: Nation — học có chủ đích (language-focused learning) chỉ nên chiếm khoảng 1/4 tổng thời gian, và từ vựng chỉ là một phần trong 1/4 đó ([Nation 2007](https://openaccess.wgtn.ac.nz/articles/journal_contribution/The_four_strands/12552167)). Con số phút dưới đây là **suy luận của tôi từ nguyên lý đó**, không phải số liệu từ một nghiên cứu cụ thể.

Giả định 90 phút tiếng Anh/ngày:

| Strand | Phút | Trong IceElse |
|---|---|---|
| Meaning-focused input (đọc/nghe, nơi bắt từ) | ~25 | Đọc web với extension; **việc gặp lại từ đã lưu ở đây là một phần của ôn** |
| Meaning-focused output (viết/nói IELTS) | ~20 | Task 1/2, Speaking; Story Weaver tính vào đây (3–4 buổi/tuần, 5–8 phút) |
| Language-focused learning | ~25 | **Vocab Studio 15–20 phút** + ngữ pháp/phát âm |
| Fluency | ~20 | Đọc nhanh bài dễ, nói lại 4/3/2; Speed Fluency ≤3 phút |

Bên trong 15–20 phút Vocab Studio:

| Khối | Phút | Chế độ |
|---|---|---|
| Hàng đợi FSRS (retrieval) | 10–12 | 1, 2, 3 trộn theo độ chín của thẻ |
| Đào sâu từ đã chín | 4–5 | 5 (ưu tiên), 7; 6 chỉ khi đủ điều kiện |
| Xử lý Inbox + leech | 2–3 | Duyệt từ mới, 10 |
| Ngoài giờ tính | — | 4 (Audio Walk) |

Về trần **15 thẻ mới/ngày**: với một người đồng thời luyện 4 kỹ năng IELTS, 15 là mức trần chứ không nên là mặc định; nên khởi đầu 8–10 và để hệ thống tự hạ khi số thẻ đến hạn vượt ngân sách phút (xem B2 — backlog là lý do bỏ số 1). Nhận định này là suy luận từ dữ liệu cộng đồng, chưa có nghiên cứu định lượng cho đúng con số.

---

## D. Tóm tắt: những điều nên THAY ĐỔI trong thiết kế

1. **Gộp 10 chế độ thành 1 hàng đợi tự chọn kiểu thẻ theo độ chín**; chỉ lộ ra 3 hoạt động riêng: Collocation, Story Weaver, Audio Walk.
2. **Cổng độ chín**: Contrastive duel, Story Weaver, Speed Fluency chỉ nhận từ đã ổn định. Không giới thiệu hai từ gần nghĩa mới cùng ngày.
3. **Audio Walk và Speed Fluency không ghi vào FSRS.**
4. **Chống backlog là tính năng hạng nhất**: Inbox phải có bước duyệt (lưu ≠ học), tự giảm thẻ mới khi nợ tăng, chế độ "trả nợ" sau khi nghỉ, cho xoá/treo thẻ dễ dàng, không hiển thị con số nợ gây áp lực.
5. **Dịch AI phải có lưới an toàn**: luôn hiện danh sách nghĩa từ điển bên cạnh nghĩa AI chọn, cho sửa 1 chạm, đánh dấu độ tin cậy thấp với từ lóng/hiếm; ôn đa nghĩa bằng câu hỏi phân biệt nghĩa.
6. **Highlighter phải rất nhẹ**: gạch chân mảnh, chỉ từ đang học, có nút tắt theo trang; mỗi lần gặp lại nên được ghi nhận như một lần phơi nhiễm.
7. **Ảnh mặc định tắt**; chỉ gợi ý cho từ cụ thể và leech.
8. **Collocation là ưu tiên IELTS số 1**, kèm đối chiếu Việt–Anh; lưu được cả cụm chứ không chỉ từ đơn (người Việt chê Mochi Dictionary đúng điểm này).
9. **Có lối xuất dữ liệu** (Anki/CSV).
