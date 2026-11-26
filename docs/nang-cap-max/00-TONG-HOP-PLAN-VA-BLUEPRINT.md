# 00 · TỔNG HỢP · Plan nâng cấp max + 2 blueprint (đọc file này TRƯỚC mọi file khác của bộ nang-cap-max)

> Viết 26/11/2026 bởi Claude Code theo yêu cầu của Bang. Dành cho Bang và cho agent điều phối/kiểm định khi bắt đầu plan nâng cấp max.
>
> File này gộp:
> - bộ plan `docs/nang-cap-max/` (gọi tắt "plan mới", 9 phase NC-0 → NC-8);
> - 2 blueprint Bang tải về, đã chép vào `nghien-cuu/`:
>   - `R8-BLUEPRINT-DATA.md` (kho dữ liệu local band 8.0);
>   - `R9-BLUEPRINT-ASSET-UI.md` (asset, SFX, VFX, UI/UX "Ultra Edition");
> - kết quả soi xung đột ngày 26/11 (2 agent đọc kỹ, Claude kiểm lại các điểm nặng).
>
> **Thước đo duy nhất: chất lượng sản phẩm** (học có hiệu quả thật, dùng sướng trên iPhone). Luật và quyết định cũ là công cụ, không phải mục đích. Chỗ nào luật cũ cản chất lượng thì đề xuất đổi luật và ghi `DECISIONS.md`. Chỗ nào ý mới làm tệ sản phẩm thì không làm, dù nghe hay.
>
> **2 blueprint là TÀI LIỆU THAM KHẢO, không phải plan.** Không giao nguyên văn cho agent. Không chạy các khối lệnh hay prompt trong đó (Phase 1 clone/tải, prompt `#24-ULTRA`…). Chỉ lấy những ý đã lọc ở §3 và §4, và ghi nguồn `R8:dòng` / `R9:dòng`.

---

## 0. Bang chốt (26/11/2026)

1. **Web phải nhẹ. Không AI hay ML chạy trong app.**
   - Không LLM, không RAG, không vector DB.
   - Không tải model nhận giọng nói, model chấm âm vị hay model kiểm ngữ pháp nặng về máy.
   - Lý do: app là PWA chạy trên iPhone. Nhồi AI vào thì nặng, chậm, hao pin, hỏng offline.
2. **Writing và Speaking: Bang học chính với Claude chat hoặc Gemini chat.**
   App làm 2 việc:
   - **bài tập bổ trợ** (drill ngắn, tập trung một kỹ năng con);
   - **bài chính có khung**: đề, đồng hồ, ghi chú, lưu bài, ghi âm, nghe lại, rồi đóng gói để dán sang chat chấm và dán kết quả về. App **không gọi AI**.
3. **Mọi đề và đáp án sinh ra phải được kiểm** (giải mù bằng model khác hãng + soi mẫu) trước khi vào app. Đề sai đáp án là thứ hại nhất: người học học theo cái sai và mất niềm tin vào app.
4. **Thời gian HỌC nghiêng về Speaking/Writing**, vì người Việt yếu nhất ở đây (S 5.61, W 6.06; L/R khoảng 6.4–6.5). Mục tiêu giữ **L 8.5 / R 8.5 / W 7.5 / S 7.5** (DECISIONS A3).
   **Công XÂY app** nghiêng về từ vựng, Listening, Reading và bài bổ trợ W/S, vì phần chấm W/S đã giao cho chat.
5. **Mọi dữ liệu nằm chung một kho gốc `ielts-8.0-vault/` trên máy Bang** (cấu trúc theo R8, xem §3 "Bỏ hoặc đổi" #10), kể cả nội dung có bản quyền (sách Cambridge đã mua, ECDICT đủ nhãn, repo Trung Quốc). Vault nằm **ngoài repo** (vd `D:\English-vault\`); build đọc vault để ra bản đầy đủ.
6. **Học cái tốt từ mọi nguồn (Bang chốt 26/11):** mọi app, web, repo đều đáng học, cả trong lẫn ngoài nước (Mochi, Study4, Youpass, DOL, Prep, ZIM, ieltsonlinetests, ELSA, British Council/IDP/Cambridge, E2, Magoosh, Duolingo, Anki…). **Phải nghiên cứu cực kỹ** từng nơi trước khi thiết kế phần liên quan:
   - dùng thử thật (bản miễn phí hoặc dùng thử), không chỉ đọc trang giới thiệu;
   - chụp màn hình luồng chính;
   - đọc phản hồi độc lập (App Store, Google Play, Voz, Threads, Reddit, Facebook group, YouTube), tách khỏi bài quảng cáo;
   - repo thì đọc code và dữ liệu, ghi giấy phép.

   Kết quả ghi vào `nghien-cuu/` (mỗi nơi một mục: cơ chế từng kỹ năng, cái được khen, cái bị chê, nên lấy gì). Mỗi khi thiết kế một mode hay một màn, xem các nơi này làm phần đó thế nào; lấy cơ chế tốt nhất, ghi nguồn cảm hứng vào file plan. Không lấy cái họ làm dở mà người học hay chê. Báo cáo nghiên cứu ngày 26/11: `D:\Booking\reports\Cách dạy 4 kỹ năng web IELTS.md` (đang viết).
7. **Chỉ một bản deploy: bản đầy đủ, có đăng nhập Gmail (Bang chốt 26/11).** Bỏ GitHub Pages công khai, vì app chỉ có 1 người dùng, không cần bản công khai.
   - **Nơi chạy: Cloudflare Pages + Cloudflare Access**, đăng nhập bằng Google (Gmail của Bang).
     - Chọn Cloudflare thay Firebase vì: không sửa code app; băng thông bản miễn phí không giới hạn (Firebase Hosting miễn phí chỉ khoảng 360 MB/ngày, app nhiều audio dễ chạm trần); Firebase Hosting luôn công khai, muốn khoá phải thêm Firebase Auth + Storage có luật, app nặng thêm SDK.
     - Miễn phí: gói Zero Trust free cho dưới 50 người dùng. Chỉ cho đúng Gmail của Bang; email điền lúc cấu hình, **không ghi vào repo**.
     - Giới hạn cần canh (theo hiểu biết, kiểm lại lúc cấu hình): mỗi lần deploy tối đa khoảng 20.000 file, mỗi file ≤ 25 MB. Audio vượt số file thì chuyển audio sang Cloudflare R2 (miễn phí 10 GB) và đặt R2 sau cùng lớp Access.
   - **Cách cấu hình (AD làm, Bang bấm duyệt):**
     1. Tạo project Cloudflare Pages. **Build và deploy từ máy Bang** (`npm run build` đọc vault → `npx wrangler pages deploy dist`), vì CI trên GitHub không đọc được vault trên máy. CI GitHub chỉ còn chạy test, không deploy.
     2. Zero Trust → Settings → Authentication → thêm Google làm Identity Provider (tạo OAuth client trên Google Cloud Console, miễn phí).
     3. Access → Applications → tạo "Self-hosted" cho domain của Pages, gồm cả `*.pages.dev` của các bản preview. Policy: Allow, Emails = Gmail của Bang.
     4. Session duration để dài nhất (1 tháng) để đỡ phải đăng nhập lại.
     5. Tắt workflow deploy GitHub Pages, gỡ site cũ. Cân nhắc để repo GitHub ở chế độ private.
   - **Phải kiểm trên iPhone thật trước khi dùng:**
     - đăng nhập Google khi mở từ biểu tượng ngoài màn hình chính (chế độ standalone);
     - service worker vẫn mở được app offline khi phiên đăng nhập hết hạn;
     - audio và dữ liệu tải được sau khi đăng nhập lại.
     Lỗi thì ghi `HANDOFF.md`; dự phòng là gói `.lexpack` nhập thủ công.
   - **Có thể làm sau, đáng giá:** đồng bộ tiến độ học giữa iPhone và PC (hiện lưu riêng từng máy trong IndexedDB, chỉ có sao lưu/xuất tay). Làm được bằng Cloudflare D1 hoặc KV + Worker, nằm sau cùng lớp đăng nhập. Là việc riêng, cần Bang chốt.

---

## 1. Hiện trạng (26/11/2026)

- **Plan cũ audit-max:** xong Đợt 1–4 (juice cả 9 game + hệ Bùa), Đợt PB đang review, còn cổng **G4**. Chạy plan mới khi G4 đạt.
- **Writing trong app (W1 Essay Lab, W2 Writing Sprints):** đã đúng hướng §0.2.
  - Chấm bằng **gói copy/dán Claude chat**: `src/core/grading/packet.ts` tạo gói, `parse.ts` + `schemas.ts` (zod) đọc kết quả dán về; tài liệu `docs/07-GRADING-WITH-CLAUDE.md`.
  - Không có API AI. Giữ nguyên, chỉ nâng cấp.
- **Speaking: chưa có trong app.**
  - M5 đang làm ở worktree Antigravity `swarm-r-game-s1-*`, chưa merge: S1 Mock Examiner, lõi speech (ghi âm, VAD, nhận giọng bằng Web Speech API), gói chấm Claude.
  - Dữ liệu ở `swarm-r-audio-speaking-*`: 30 câu Part 1, 40 đề Part 2+3, 80 cụm từ.
- **Plan mới** hiện có vài phần **trái §0.1** (xem §2): nhận giọng on-device Moonshine/Whisper (~100–150 MB), chấm âm vị wav2vec2 (~240 MB), Silero VAD trong Worker, Harper.js WASM.

---

## 2. Đọc plan mới thế nào và chỉnh gì theo §0

Thứ tự đọc của điều phối giữ như `00-DOC-DAU-TIEN.md` §3, nhưng **đọc file này trước**. Điều chỉnh theo phase:

| Phase | Giữ | Chỉnh theo §0 |
|---|---|---|
| **NC-0 Chuẩn bị** | REGISTER nguồn, môi trường Python, HANDOFF | Thêm bước: chốt §5 (các chỗ plan mới tự lệch) vào `DECISIONS.md` trước khi làm |
| **NC-1 Từ vựng** | Toàn bộ | Thêm ý từ R8 (§3 mục "Lấy") |
| **NC-2 Đề và nội dung** | Toàn bộ, **quy trình soạn đề gốc có giải mù** (`11` §2) | Không có đường tắt nào bỏ qua bước kiểm (§3 mục "Bỏ" 1, 5). Thêm 3 biến thể Task 1 và đề Listening tốc độ cao (§3) |
| **NC-3 Chấm** | Gói Claude Writing/Speaking, khoảng band, **hiệu chỉnh bằng anchor** (`12` §4), hệ mã lỗi `12` §5 | **Harper.js:** chỉ giữ nếu đo thật tải lười ≤ 1 MB và chạy mượt trên iPhone, không thì bỏ; Claude/Gemini chat làm phần ngữ pháp. Gói chấm **dùng được với cả Claude lẫn Gemini** (prompt trung tính, parse chịu được cả hai) |
| **NC-4 Game band 8** | Toàn bộ | Không có |
| **NC-5 Speaking** | S1 Mock Examiner (3 Part đúng giờ, cue card, 1' chuẩn bị), S2 3-Second Rule, N5 minimal pairs, shadowing, nói lại 2 lần và so | **Bỏ ASR on-device (Moonshine/Whisper), bỏ wav2vec2, không thêm Silero.** Thay bằng §2.1 |
| **NC-6 Đo lường** | Giữ (toán nhẹ, chạy cục bộ, không phải AI) | Không có |
| **NC-7 UI/tối ưu** | Giữ | Bỏ mục "ngân sách model ML"; thêm preset giấy đọc (§4) |
| **NC-8 MXH** | Giữ | Không có |

### 2.1 Speaking không có AI trong app (thay NC5-A)

| Bước | App làm | Chat (Claude/Gemini) làm |
|---|---|---|
| Đề | Cue card, câu hỏi Part 1–3 (ngân hàng tự soạn + nhãn chủ đề theo quý), đồng hồ 1' chuẩn bị / 2' nói, ô ghi chú | – |
| Nói | Ghi âm (recorder M5 có sẵn), đếm giờ, đo **thời gian nói liền mạch và khoảng lặng bằng năng lượng âm thanh** (phép tính đơn giản, không phải AI) | – |
| Nghe lại | Phát lại bản ghi, đánh dấu chỗ ngập ngừng theo số đo | – |
| Lấy chữ (transcript) | Lựa chọn cho Bang: (a) nhận giọng Web Speech nếu trình duyệt có (tuỳ chọn, ghi rõ âm thanh gửi đi đâu); (b) chính tả bằng bàn phím iPhone; (c) để chat làm | Gemini nhận file âm thanh trực tiếp, chép lời và nhận xét phát âm, độ trôi chảy |
| Chấm | Đóng gói: đề + transcript + số đo + **xuất file âm thanh** (chia sẻ sang app chat) | Chấm FC/LR/GRA/P theo descriptor, trả JSON theo schema |
| Học từ kết quả | Dán kết quả về, lưu sổ lỗi, **nói lại lần 2**, so delta | – |

Bài bổ trợ Speaking trong app (không cần AI):
- minimal pairs dạng **nghe chọn** (audio render sẵn, nhiều giọng);
- Stress Tap (chạm âm tiết mang trọng âm);
- shadowing (phát mẫu, ghi âm, nghe hai bản cạnh nhau);
- 3-Second Rule;
- "chuỗi ý" PEEL;
- **Kho câu chuyện:** mẫu → bóc khung ý → viết bản của mình → nói xoay góc nhiều đề (§3 "Bỏ hoặc đổi" #4);
- thẻ cụm từ nói (Phrase Harvest).

### 2.2 Writing (giữ hướng hiện tại, nâng cấp)
- **Bài chính:** W1 (Task 1/2 đủ thời gian), đếm từ, lưu nháp, đóng gói sang chat, dán kết quả về, **viết lại lần 2** rồi so.
- **Bài bổ trợ:** W2 sprint, Idea Bank theo chủ đề, Task 1 overview, collocation, câu ghép, sửa lỗi từ sổ lỗi (Error Boss), gõ nhanh đúng chính tả (§3).
- Hiệu chỉnh gói chấm bằng anchor (`12` §4) vẫn cần, để kết quả chat ổn định. Plan đã có.

---

## 3. Blueprint dữ liệu (`R8`): lấy gì, bỏ gì, làm tốt hơn thế nào

### Lấy (làm sản phẩm tốt hơn)

| Ý | Nguồn | Gắn vào | Khuyến nghị của Claude |
|---|---|---|---|
| Listening luyện ở **tốc độ 1,15–1,25×** so với đề thật | R8:18, R8:282 | NC2-C, L1/L2 | Thêm nút tốc độ trên audio đã render (đổi `playbackRate`, giữ cao độ), mặc định 1,0×. Mở 1,15× khi đúng ≥ 85% ở 1,0×. Không render thêm file |
| **Gắn thời điểm từng từ** cho audio, để "nghe lại đúng đoạn bẫy" | R8:144, R8:282 | NC2-C, L1 Debrief, gói riêng | Làm cho mọi audio tự render (đã biết lời thoại nên căn dễ). Gói riêng: căn bằng script trên PC, không trong app |
| **Gõ nhanh, đúng chính tả** như thi máy | R8:216 | W2 / L2 | Drill 60" gõ lại câu nghe được và câu Writing; tính lỗi chính tả, không tính tốc độ thuần |
| **3 biến thể Task 1**: 2 biểu đồ kết hợp, bản đồ tương lai, process có nhánh | R8:223 | NC2-D, `11` | Thêm vào đặc tả và ngân hàng đề |
| **Thư viện ngữ pháp C1/C2** (đảo ngữ, câu chẻ…) nối với mã lỗi | R8:80 | `12` §5, Error Boss | Mỗi cấu trúc có 3 câu mẫu tự soạn + bài sửa câu |
| **Trích chữ PDF có lớp text** (Docling/Marker/PyMuPDF4LLM) trước khi OCR | R8:278 | `15`, gói riêng | Chỉ chạy trên PC cho gói riêng |
| **Chỉ số từ vựng trên bài của chính Bang** (đa dạng từ TTR, tỷ lệ từ hiếm) | R8:72, R8:293 | `12`, Thống kê | Tính cục bộ bằng danh sách tần suất (không AI), vẽ theo tuần |
| Dự báo đề Speaking theo **chu kỳ tháng 1/5/9** | R8:200-210 | `10c` | Gọi đúng là "chu kỳ 4 tháng", không phải "quý". Chỉ lưu nhãn chủ đề + link, câu hỏi tự soạn |

### Bỏ hoặc đổi (làm sản phẩm tệ đi)

| # | Ý trong R8 | Vì sao tệ cho sản phẩm | Thay bằng |
|---|---|---|---|
| 1 | Cron tự sinh 13 câu Y/N/NG mỗi tuần, không kiểm (R8:284) | Đáp án sai lọt vào app | Qua quy trình soạn đề gốc có giải mù (`11` §2) |
| 2 | Dataset HuggingFace (Jackrong, chillies…) làm "giám khảo" và RAG (R8:87-101) | Điểm trong đó do AI khác chấm, chưa hiệu chỉnh, nên báo band sai | Anchor hợp lệ ở `12` §4. Jackrong chỉ dùng tham khảo định dạng nhận xét |
| 3 | "Chấm khắt hơn thật 0,5 band" (R8:292) | Con số lệch cố ý, người học không biết mình ở đâu | Khoảng band đã hiệu chỉnh; chế độ "nghiêm" là cận dưới của khoảng |
| 4 | 12–15 "Master Stories" phủ 80–90% cue card, nhồi idiom (R8:189-192) | **Giữ ý dùng mẫu, đổi cách dùng** (Bang 26/11: "có mẫu rồi mới có suy nghĩ"). Rủi ro chỉ nằm ở việc **thuộc nguyên văn**: giám khảo trừ điểm, nói thật không lên | Quy trình 4 bước, không cần AI trong app: (1) **đọc mẫu** 12–15 câu chuyện, mỗi câu có ghi chú "câu này phủ được những đề nào"; (2) app **bóc khung ý** của mẫu (bối cảnh, diễn biến, cảm xúc, bài học) và **ẩn câu chữ mẫu**; (3) Bang điền khung bằng **trải nghiệm của mình**, chat sửa; (4) nói lại **không nhìn mẫu** theo 2–3 đề khác nhau (xoay góc). Idiom chỉ dùng khi tự nhiên, không nhồi. Cảnh báo khi bản nói trùng ≥ 60% cụm từ với mẫu (đếm n-gram, không phải AI) |
| 5 | LLM tóm tắt bài báo (Aeon, BBC, The Conversation…) thành Passage 3 (R8:148-152, R8:283) | Không giải mù thì độ khó sai, câu hỏi mơ hồ | Soạn passage theo đặc tả từ nguồn mở có license, qua giải mù. Bài báo hay mà có bản quyền: đưa link "đọc thêm" (kênh E) |
| 6 | 4 "Local AI Agent", vector DB, LangGraph, phỏng vấn thời gian thật (R8:228-293) | Không chạy nổi trên iPhone; app nặng, hỏng offline | §0.1, §2.1: phần AI để Claude/Gemini chat làm |
| 7 | Whisper + Kokoro/Edge-TTS chạy live khi nói (R8:293) | Như trên | TTS **render sẵn** lúc build; ASR theo §2.1 |
| 8 | Audio Opus 32–48 kbps (R8:143, R8:281) | Safari iPhone có thể không phát hoặc vấp | Giữ **MP3 mono 48–64 kbps** (DECISIONS L-6). Chỉ đổi khi đã thử Opus trên iPhone thật |
| 9 | Phân bổ L/R 8.5–9, W 7–7.5, dồn sức L/R (R8:16-21) | Lệch khỏi chỗ yếu thật (S/W) | §0.4 |
| 10 | ~~Bỏ vault~~ → **Bang 26/11: KHÔNG bỏ, giữ `ielts-8.0-vault/`** (R8:25-56) | – | **Vault là kho gốc duy nhất trên máy Bang** (ngoài repo, vd `D:\English-vault\`), giữ đúng cấu trúc thư mục của R8, chứa **mọi thứ**: dữ liệu mở, sách đã mua, ECDICT, repo Trung Quốc, audio. Mỗi item có thêm trường **`hien_thi: cong_khai | rieng`**. Script xuất từ vault: `cong_khai` → `public/data/v2` (bản build site); **tất cả** → gói riêng `.lexpack` (Bang dùng đủ trong app trên iPhone/PC). Khi soạn và học vẫn làm trên một kho; chỉ khác ở bước xuất. Bang muốn đưa cả phần `rieng` lên site thì chốt 1 dòng `DECISIONS.md` |
| 11 | ~~ECDICT chỉ lấy tần suất~~ → **Bang 26/11: KHÔNG bỏ** | – | Xem "Lấy" bên dưới bảng: dùng đủ nhãn Collins/Oxford/IELTS |
| 12 | ~~Repo Trung Quốc~~ → **Bang 26/11: KHÔNG bỏ** | – | Xem "Lấy" bên dưới bảng: dùng đủ nội dung các repo |

**Bang 26/11 giữ lại 2 nguồn này, dùng đầy đủ** (làm thêm, không thay nguồn mở đang có):

| Nguồn | Lấy gì | Dùng thế nào | Lưu ý chất lượng |
|---|---|---|---|
| **ECDICT** (R8:72) | Nhãn Collins (số sao), Oxford 3000, nhãn IELTS/TOEFL, tần suất BNC/COCA, biến thể từ (`exchange`) | Trường phụ để **chọn và xếp thứ tự từ cần học**: ưu tiên từ có nhãn IELTS + Collins ≥ 3 sao + Oxford 3000 mà Bang chưa thuộc. Kết hợp với cấp độ NGSL/NAWL/CEFR-J đang có, không thay | Nhãn có thể cũ hoặc trộn nhiều nguồn: lệch nhiều so với NGSL/CEFR-J thì đánh dấu để soi mẫu |
| **Repo Trung Quốc**: `hefengxian/my-ielts` (538 cặp đồng nghĩa Reading, 179 từ lõi Listening, 词汇真经), `hefengxian/ielts-vocabulary`, `lilinji/English` (Vương Lục 807), `qwerty-learner` dicts (R8:68-71) | Toàn bộ danh sách từ, cặp đồng nghĩa, từ lõi Listening | 538 cặp đồng nghĩa → quiz đảo chiều hằng ngày cho V3 Paraphrase Radar và R1/R2. 179 từ lõi Listening + Vương Lục 807 → bộ thẻ chính tả cho L2 Dictation. 词汇真经 → bộ thẻ theo chủ đề cho V1 | Nghĩa trong repo là **tiếng Trung**: phải dịch sang tiếng Việt và kiểm (model khác hãng + soi mẫu). Thêm cả cặp đồng nghĩa tự rút từ đề của app |
| Nơi chứa (cập nhật: xem vault ở #10) | – | Mặc định đi qua **gói riêng** (`.lexpack`, `10b`): Bang vẫn dùng đầy đủ trong app trên iPhone/PC, chỉ không nằm trong bản build công khai (tránh site bị gỡ). Bang muốn đưa lên bản công khai thì chốt 1 dòng `DECISIONS.md` | – |

> **⚠️ LƯU Ý BẮT BUỘC khi dùng ECDICT và repo Trung Quốc (Bang 26/11):**
> 1. **Nghĩa trong các repo Trung Quốc là tiếng Trung.** Phải dịch sang tiếng Việt rồi kiểm trước khi thành thẻ: một model dịch, một model **khác hãng** kiểm chéo, cộng soi mẫu bằng mắt ≥ 10% mỗi lô. Thẻ chưa qua kiểm thì không vào app. Không làm bước này thì thẻ sẽ sai nghĩa.
> 2. **Nhãn trong ECDICT có thể cũ hoặc trộn nguồn.** So từng từ với cấp độ NGSL/NAWL/CEFR-J. Lệch nhiều (vd ECDICT gắn nhãn IELTS/Oxford 3000 mà CEFR-J xếp C2, hoặc ngược lại) thì gắn cờ `can_soi: true` để soi lại. Chưa soi thì không dùng nhãn đó để chọn từ.
>
> Hai bước này là việc của task NC1-B (làm giàu từ vựng), có trong cổng NC-G1: số thẻ dịch đã kiểm / tổng, số từ gắn cờ đã soi / tổng.

**Thông tin trong R8 có thể sai** (đừng tin nguyên văn):
- The Conversation không "miễn phí để cào và tóm tắt" (giấy phép CC BY-ND cấm sửa).
- Jackrong không phải "giám khảo kỳ cựu" (điểm do GLM-4.7 sinh).
- IELTS Simon đã đóng blog từ 09/2025.
- Các con số "95%", "80–90% cue card", "50% đề giữ lại" không có nguồn.

---

## 4. Blueprint asset/UI (`R9`): lấy gì, bỏ gì, làm tốt hơn thế nào

### Quyết định lớn: có đổi sang phong cách "Soft 3D Pastel" không?

- **Hiện trạng:** app theme tối, icon Fluent 3D, Lexi. Vừa qua chấm mù 8,7–9,0/10.
- Plan mới (`21`, `25`) muốn đổi sang Pastel (Kem / Đêm mộng), R9 muốn Cream / Matcha / Twilight. **Chưa có quyết định nào trong `DECISIONS.md`.**
- **Khuyến nghị của Claude:**
  - **Không đổi cả app ngay.** Đổi nửa vời (màn này Pastel, màn kia tối) là tệ nhất.
  - Làm thành **dự án riêng sau khi xong dữ liệu (NC-1, NC-2)**: dựng 4 màn mẫu (Hôm nay, Hub, 1 game, Recap) bằng Pastel với **bộ màu đã đo của `21` §2.11, không dùng hex của R9**.
  - Chấm mù so với bản tối hiện tại. **Chỉ đổi toàn app khi Pastel thắng rõ** (≥ +1 điểm rubric, 0 lỗi tương phản). Thua thì giữ bản tối, chỉ lấy các ý nhỏ bên dưới.

### Lấy (làm sản phẩm tốt hơn)

| Ý | Nguồn | Khuyến nghị |
|---|---|---|
| **Preset giấy đọc** (kem / matcha / sepia) cho vùng bài đọc | R9:27 | Làm ngay ở NC-7 dù có đổi Pastel hay không: token `--color-paper` + màu chữ đi kèm, mỗi preset kiểm tương phản ≥ 7:1 cho chữ bài đọc. Lợi trực tiếp cho Reading dài |
| **Bậc thẻ** cho từ Mastered / mốc band (tối đa 3 bậc) | R9:146-156 | Chỉ dùng transform/opacity, ánh kim chạy **1 lần** khi mở khoá, không lặp |
| **Phụ kiện Lexi mở khoá theo band** | R9:142 | Gắn vào hệ phụ kiện có sẵn ở `21` §4.3 |
| **Lexi chào theo giờ**, bấm Lexi ở Hub có phản hồi | R9:129-130, R9:180 | Chỉ ở màn khung (Hub, Hôm nay), không trong lúc làm bài |
| **Bộ ký hiệu trọng âm, nối âm, ngữ điệu + sơ đồ khẩu hình 6 âm** khó | R9:231-232 | Cho N5 Prosody Lab, SVG nhẹ |
| **Sóng âm dạng cột** đổi màu khi đủ âm lượng | R9:233 | Cho màn ghi âm Speaking (§2.1) |
| **Trang nghe thử SFX** (test thang cao độ, lặp 10 lần) + **trang xem thử thẻ** | R9:295-296, R9:406-407 | Đặt ở `#/dev/*`, dùng để duyệt asset trước khi đưa vào app |
| Bản đồ từ → hình (`vocab-image-map`) thêm `category`, `asset_path`, độ tin 1,0 / 0,85 / 0,70 | R9:118-119 | Bổ sung schema ở `24` |
| Script QA tự động cho khu chờ asset (ngân sách + sha256) | R9:334-344 | Thay checklist tay ở `24` |
| Chuỗi kiểm glyph thêm IPA và ngoặc kép cong | R9:53 | Thêm vào bước kiểm font |
| Tiếng nền tập trung (brown noise) khi đọc | R9:185-193 | Chỉ khi **tuỳ chọn, mặc định tắt**, sinh bằng WebAudio (0 KB), tắt ở mọi màn có audio học |

### Bỏ hoặc đổi (làm sản phẩm tệ đi)

| # | Ý trong R9 | Vì sao tệ | Thay bằng |
|---|---|---|---|
| 1 | Bảng màu Pastel của R9 (R9:27-39) | **Không đọc rõ:** chữ trắng trên nút tím nhạt 2,93:1; màu "đúng" 1,88:1; biểu đồ 1,36–2,76:1; viền 1,22:1. Ra nắng gần như không đọc được | Màu mực đã đo ở `21` §2.1–2.2; màu nhạt chỉ làm nền |
| 2 | Lexi nhảy ra **trong lúc** trả lời (vui khi đúng 3 câu, ngạc nhiên khi dính bẫy) (R9:131, R9:137-138) | Phân tâm đúng lúc cần tập trung | Chỉ ở Recap và màn giữa chặng |
| 3 | Khoảng 10,6 MB asset: 12 Lexi động, 3 bài nhạc 1,5 MB, 5 Foley, 6 Lottie (R9:139, R9:184, R9:188, R9:342) | Tải chậm, tốn bộ nhớ, hao pin | Tối đa 3 Lexi động, 1 bài nhạc, tiếng nền sinh bằng code; asset precache ≤ 400 KB |
| 4 | Thẻ Foil holo animate liên tục bằng `background-position` / `mix-blend-mode` (R9:146-156) | Giật lag, nóng máy trên iPhone | Chỉ transform/opacity, chạy 1 lần, qua thang hạ cấp `useFxTier` |
| 5 | Thang cao độ đẩy tốc phát tới 2,0 (R9:168) | Âm bị méo | Ngũ cung 8 nấc, tốc phát ≤ 1,6 (`21` §2.9) |
| 6 | Lệnh ffmpeg cắt mọi khoảng lặng ≥ 20 ms (R9:323) | Cắt nát jingle nhiều nốt | Chỉ cắt đầu và đuôi file |
| 7 | Thời lượng ZzFX (R9:330-332) | Tính sai (blip thực 45 ms, không phải ≤ 25 ms) | Đo lại bằng soundboard |
| 8 | Xuất icon 288 px từ gốc 256 px (R9:274, R9:396; **`21`:669 cũng ghi 288**) | Icon bị mờ | Trần 256 px; sửa luôn `21`:669 |
| 9 | Tiếng phím khi gõ L2/W2 (R9:181) | Ồn lúc tập trung gõ | Bỏ, hoặc tuỳ chọn mặc định tắt |
| 10 | Đổi icon và mèo cho 12 mode cũ, đổi tên file (R9:85-98, R9:131-134); N2 dùng búa trùng V2 | Mất nhất quán, có icon trùng gây nhầm | Giữ icon và Lexi hiện có; chỉ thêm cho mode mới theo `21` §5.2 |
| 11 | Bài đọc iPhone thành bottom sheet kéo 3 nấc (R9:48) | Bài 900 chữ thao tác lắt nhắt hơn 2 tab hiện có | Giữ 2 tab "Bài đọc / Câu hỏi" |
| 12 | Rung màn hình 2 px khi đánh Boss (R9:216) | Rung cả màn khi đang đọc gây khó chịu | Chỉ rung thẻ Boss |
| 13 | Dây SVG nối câu hỏi với bằng chứng, chấm sáng bay ngang bài đọc (R9:215-217) | Hiệu ứng chạy trên vùng chữ đang đọc | Highlight nền tĩnh; đường bay đi ngoài vùng chữ |
| 14 | 2 nút ngang hàng "Làm thêm" / "Đủ rồi" (R9:252) | Không rõ nên bấm gì | 1 nút chính + 1 liên kết phụ |
| 15 | Font Lexend/Nunito cho bài đọc (R9:51) | Bài đọc dài đọc tốt hơn bằng Source Serif 4 đang có | Lexend chỉ ở công tắc "Chữ dễ đọc" |
| 16 | Lấy SFX từ ~12 kho, icon trộn 3Dicons/Shapefest với Fluent (R9:67-75) | Mất nhất quán âm và hình | SFX: Kenney + ZzFX (+ Freesound CC0 bù); icon: Fluent; glyph: Lucide |
| 17 | `soundcn` (có âm WoW), `DevsDaddy/Unity-UI-Audio-Collection`, Storyset (R9:68, R9:71, R9:384) | Âm rip từ game hoặc giấy phép cấm phân phối lại → có thể bị gỡ site | Bỏ |
| 18 | Thêm runtime Rive, Lordicon, cài MCP cho agent (R9:70, R9:206) | Thêm nặng, không cần | Chép code MIT chạy trên `motion` có sẵn |
| 19 | Nhạc và Foley dạng `.opus` + `<audio loop>` (R9:184, R9:188) | Safari iPhone có thể không phát hoặc có khe ở điểm nối | MP3/M4A, hoặc sinh bằng WebAudio |
| 20 | Prompt `#24-ULTRA` "thay cho bản base", bước 0 không đọc luật (R9:350-411) | Agent sẽ thay asset đang tốt, làm lại việc đã qua cổng | Giữ `24-PROMPT-SAN-ASSET.md` làm bản gốc, chỉ vá thêm các ý "Lấy" ở trên |

**Thông tin trong R9 có thể sai:**
- Kenney Particle Pack không có tim, cánh hoa, confetti (phải vẽ bằng code).
- Hero Patterns là CC BY 4.0, không phải CC0.
- React Bits là MIT + Commons Clause.
- Lordicon bản free cần ghi công + tài khoản.
- Màn 375×667 là @2x, không phải @3x.
- "Độ trễ âm thanh 0 ms" là không thể.
- Điều khoản OtoLogic, 効果音ラボ, 魔王魂, BBC Sound Effects: phải đọc trang tải trước khi dùng.

---

## 5. Chỗ plan mới tự lệch (chốt ở NC-0, ghi `DECISIONS.md`)

1. **Đổi theme/phong cách Pastel** (`21`:19, `25`:3): chưa có quyết định; không task nào nhận việc đổi các màn cũ. Chốt theo §4.
2. **Thông số `21` trái plan cũ:**
   - icon 288 px (`21`:669) → 256;
   - lắc khi sai ±4 px × 2 / 220 ms (`21`:274, 537) và L-7 ±6 px × 3 / 280 ms → chọn một;
   - chuẩn âm TP −3 cho cue < 1 s (`21`:288) và TP −1,5 (`08`:68) → chọn một.
3. **Nguồn asset lệch ngay trong plan mới:**
   - Storyset/Humaaans còn ở `24`:55,75 nhưng `21`:750-751 đã bỏ;
   - Freesound BY/BY-NC ở `24`:76, `25`:27 nhưng `21`:755 chỉ CC0;
   - OpenMoji: `LUAT` K9 giữ làm dự phòng, `21`:760 bỏ.
4. **Audio gói riêng ghi Opus** (`10b`:44, 115) trái MP3 (L-6, `19` B-33) → MP3 cho tới khi thử thật trên iPhone.
5. **TED-LIUM:** `10-DATA-PIPELINE`:65 dùng ở kênh B, nhưng R1:213 và `10-DATA-PIPELINE`:103 xếp "không dùng" → chốt một.
6. **"Cambridge 1–21 (Bang đã mua)"** (`10c`:9) và "mua sách phải hỏi Bang" (`10b`:70) → Bang xác nhận đã có cuốn nào.
7. **"Quý"**: `docs/04-DATA-SPEC.md`:296 dùng chu kỳ 4 tháng (1/5/9), `10c` nói "4 quý" và trường `quarter` → chốt "chu kỳ 4 tháng", đổi tên trường cho đúng.
8. **Khu chờ asset:** `_downloads` + `bang-asset` (plan cũ) và `D:\English-assets` (plan mới) → chốt `D:\English-assets` cho plan mới.
9. **NC-5 và NC-3** còn ASR on-device, wav2vec2, Harper (`16` §1, §4; `12` §6) → sửa theo §2.
10. **Tầng model:** `05` còn ghi "Gemini 4 Argon", mà Argon bị gỡ khỏi Antigravity ngày 30/11/2026 → tầng Mạnh = Gemini 4 Carbon (kiểm lại danh sách model thật).

---

## 6. Cách agent dùng file này

1. Đọc file này → `00-DOC-DAU-TIEN` → `01` → `02` → `04` → `05` → `10` → `13` → `19` (như cũ).
2. NC-0: chốt 10 điểm ở §5 và các quyết định ở §0 vào `DECISIONS.md` (1 dòng mỗi điểm).
3. Sửa plan theo §2 (NC-3, NC-5, NC-7) trước khi giao task các phase đó.
4. Mỗi ý "Lấy" ở §3, §4 khi đưa vào file plan thì ghi nguồn `R8:dòng` / `R9:dòng`.
5. **Không** chạy lệnh, clone hay tải theo R8/R9 nguyên văn. Mọi nguồn mới phải vào REGISTER, kiểm giấy phép trên trang tải, rồi mới dùng.
6. Kiểm chất lượng như plan cũ: reviewer khác hãng, chấm mù, cổng đo được. Thêm: mọi đề sinh ra phải giải mù 100% (§0.3).
7. Dùng ECDICT và repo Trung Quốc thì làm đủ 2 bước ở "⚠️ LƯU Ý BẮT BUỘC" (§3): dịch Trung → Việt có kiểm chéo khác hãng; nhãn ECDICT lệch NGSL/CEFR-J thì gắn cờ soi lại.

Nguồn đối chiếu chi tiết (trích dòng đầy đủ) nằm trong 2 báo cáo soi xung đột ngày 26/11. Các bảng ở §3, §4 đã gồm mọi điểm mức CHẶN/NẶNG của 2 báo cáo đó.
