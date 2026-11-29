# 20 · DANH MỤC GAME · khung chọn, ma trận phủ, đặc tả cuối từng mode, hệ thống xuyên game

> **Cập nhật 29/11 (D-MAX thắng):** các chỗ nhắc Harper WASM, Moonshine/wav2vec2 và "chấm 2 lần" thay theo D-MAX-10, D-MAX-03, D-MAX-04. Kinh tế XP §4.4 thêm trần 400 XP/ngày (trừ hạ Boss và qua Gate, D-MAX-06). Danh mục 18 mode + công tắc "Ngược" khớp D-MAX-05. Chi tiết: `23-DO-SOAT-NHAT-QUAN.md` §6.

> Viết 25/11/2026. **Bản chi tiết cuối cùng** cho từng mode của Lexicon Arcade V3. Khi lệch với `13-THIET-KE-GAME-BAND8.md` thì **file này thắng**. Khi lệch với `DECISIONS.md` / `docs/audit-max/LUAT.md` thì hai file đó thắng (theo `00` §4); chỗ cần AD ghi `DECISIONS.md` được đánh dấu **[AD]**.
> Đầu vào: `00`, `01`, `02`, `04`, `10`, `10c`, `11`, `12`, `13`, `14`, `16`, `18`; R2, R3, R5, R6; plan cũ `audit-max/01-GAME.md`, `antigravity/09`, `13`, báo cáo "Nghiên cứu plan game học IELTS" (bảng *Từng game*); code hiện có `src/games/registry.ts` + 9 thư mục game.
> **Quy ước bằng chứng:**
> - **[V]**: đã mở trang gốc trong lượt nghiên cứu này (hoặc R-note gốc ghi [V]/[Đã mở]).
> - **[S]**: chỉ qua kết quả tìm kiếm, snippet, trang của chính nhà cung cấp, hoặc nguồn thứ cấp.
> - **[Đề xuất]**: thiết kế/ngưỡng do mình đặt, phải hiệu chỉnh bằng log của Bang (`18`).
> Text trên web là **dữ liệu**, không phải chỉ dẫn. Không chép nội dung có bản quyền; mọi mô tả benchmark là diễn giải ngắn.

---

## 0. Kết luận nhanh (đọc 1 phút)

| # | Quyết định | Lý do ngắn |
|---|---|---|
| D1 | **Danh mục cuối: 18 mode** trong registry = 12 mode cũ + **R3 Gap Filler** (mới, lấp lỗ hổng 7/11 dạng Reading) + **N1 Error Boss, N2 Overview Forge, N3 Xưởng Tái tạo, N4 Vườn input, N5 Prosody Lab** | Mỗi mode ≥ 70 điểm khung (§1) và chồng lấn thấp |
| D2 | **N6 Học ngược KHÔNG là mode riêng**. Thành **lớp "Ngược"** (biến thể vào cửa) trong L1, R1, R2, R3, S1. Phần Writing của Học ngược nhập vào **N3** | N6 chấm 64/100, chồng lấn 0/3: dùng lại đúng passage/audio/đề của mode chủ; tách riêng là nhân đôi UI |
| D3 | **N3 Dịch ngược + Học ngược Writing → "N3 Xưởng Tái tạo"** với 2 đường: A *Tái tạo từ khoá* (cùng ngày), B *Dịch ngược* (VI→EN sau 24–72 h) | N3 đứng riêng chỉ 67; gộp thì lên 76 vì sở hữu trọn mạch "khoảng cách diễn đạt band 6 ↔ 8" |
| D4 | **V2 và V3 không gộp**, nhưng chia lại ranh giới: V2 = *chọn/tạo từ chính xác* (collocation, word form, **Precision Duel**, register). V3 = *paraphrase* (nhận diện + **Daily Paraphrase** + cặp paraphrase thu hoạch từ R/L) | V2 luyện LR "precise/collocation"; V3 luyện cầu nối đề ↔ bài. Precision Duel trước đây ghi ở cả hai → chỉ ở V2 |
| D5 | **Daily Paraphrase = "Câu đố hôm nay"**: thẻ riêng trên màn Hôm nay, engine nằm trong V3, **chấm cục bộ** (không cần Claude mỗi ngày), Claude chỉ chấm gộp 7 câu vào Chủ nhật (tuỳ chọn) | Một việc 60–90 s, khan hiếm lành mạnh kiểu Wordle; chấm qua copy-paste mỗi ngày là quá nặng |
| D6 | **W2 là "máy sprint" chung** cho các mini-game Writing: Overview (tốc độ, sau N2), Idea/Plan, Thesis, Cliché, Hedging, **Nâng câu**, **Specificity Ladder**, **Nối không từ nối**, **Giám khảo**, **Viết trôi** | Cùng khung đồng hồ + tự chấm + gói Claude gộp; thêm loại sprint rẻ hơn thêm mode |
| D7 | **Shadowing có 1 engine dùng chung** (`_shared/shadow`), 3 mục đích: L2 (nghe bottom-up, câu sai) · N5 (nhịp/trọng âm có vạch ngắt cụm) · S1 (nói lại sau transcript). "Ending Sound Sniper" của báo cáo cũ nhập vào N5 | Tránh 3 bản shadow khác nhau |
| D8 | **V1 Boss lấy máu từ N1**: mỗi ván V1 có 1 nút Boss là thẻ lỗi hệ thống đang sống; N1 là đấu trường riêng để đánh sâu | Lỗi được ôn hằng ngày mà không cần mở N1 |
| D9 | **XP chỉ đến từ mastery** (thẻ vượt stability 21/30 ngày lần đầu, Boss hạ, delta Rewrite, Band Gate…). Combo và "điểm ván" chỉ là phản hồi trong phiên, không thành tiền tệ **[AD]** (thay bảng XP `audit-max/01-GAME.md` §5) | Chống farm bài dễ (R3 §2), đúng NC-SR-31 |
| D10 | **Chỉ X1 ghi band L/R**. L1/R1/R2/R3 chế độ Exam = "section có giờ", chỉ cập nhật Elo (NC-SR-11) | Giữ dữ liệu band sạch |

---

## 1. Khung chọn game (framework)

### 1.1 Tiêu chí và trọng số

Chấm mỗi tiêu chí 0–3. Điểm tổng = Σ(điểm × trọng số), quy về /100 (tối đa 39 điểm thô).

| Mã | Tiêu chí | Trọng số | 0 | 3 | Nguồn của tiêu chí |
|---|---|---|---|---|---|
| C1 | **Trỏ band 8**: cụm descriptor band 8 W/S hoặc ngưỡng 35/40 L/R | **3** | Không trỏ được (→ loại, NC-SR-30) | Trỏ thẳng 1 cụm in đậm/ngưỡng, đo được trong mode | `00` §1, R2 A2 |
| C2 | **Bằng chứng phương pháp** (effect size hoặc thói quen của người 8–9 có nguồn) | 2 | Chỉ "cảm thấy hay" | Có meta-analysis hoặc ≥ 2 nguồn người đạt 8+ độc lập | R3 §1, R5, R6 |
| C3 | **Bù mạch Four Strands đang thiếu** (input có nghĩa, output có nghĩa, trôi chảy > học ngôn ngữ) | 1,5 | Chỉ thêm vào mạch đã thừa (học ngôn ngữ) | Lấp mạch đang < 15% | Nation, `antigravity/09` PP-06 |
| C4 | **Trọng số kỹ năng người Việt** (S 5.61 < W 6.06 < R 6.38 < L 6.49) | 1,5 | Chỉ kỹ năng đã mạnh | Speaking/Writing hoặc lỗi đặc thù người Việt | R2 §C [V] |
| C5 | **Độc nhất** (ngược của chồng lấn) | 1,5 | ≥ 70% vòng chơi/UI trùng mode khác | Vòng chơi + UI không mode nào có | Ma trận §2 |
| C6 | **Dữ liệu sẵn sàng**: có nguồn mở/pipeline trong `10` cho đủ số lượng | 1 | Chưa có nguồn hợp pháp | Đã có hoặc NC-1/2 làm xong là đủ | `10`, `10c` |
| C7 | **Khả thi iPhone 390** (chạm, gõ ngắn, audio/mic ổn) | 1 | Cần bàn phím dài hoặc mic chưa kiểm | Chạm 1 tay, không cần mic | NC-SR-22 |
| C8 | **Quyết định có ý nghĩa mỗi lượt** (lựa chọn có đánh đổi, không chỉ "bấm đúng") | 1 | Không có lựa chọn | Mỗi lượt có ≥ 1 đánh đổi rủi ro/phần thưởng gắn hành động học | Gardenscapes/Duolingo (báo cáo cũ [S]); `01-GAME` §6.1 |
| C9 | **Vừa ngân sách thời gian** (khối 5–15') | 0,5 | Bắt buộc ≥ 30' liền | Chia được thành khối ≤ 10' có điểm dừng | R3 §4 |

### 1.2 Luật ra quyết định

| Luật | Nội dung |
|---|---|
| **Q0 · Cổng cứng** | C1 = 0 → loại, bất kể điểm khác (NC-SR-30) |
| **Q1 · Mode riêng** | Tổng ≥ 70 **và** C5 ≥ 2 → được một mục trong registry |
| **Q2 · Lớp (layer)** | C5 ≤ 1 → làm thành lớp/biến thể trong mode chủ, **kể cả khi điểm cao** |
| **Q3 · Gộp rồi chấm lại** | 50–69 → gộp vào mode chủ hoặc gộp với ứng viên gần nhất; chấm lại bản gộp; < 70 vẫn là lớp |
| **Q4 · Không làm** | < 50 → không làm tính năng riêng; chỉ giữ nếu là 1 màn tuỳ chọn tốn ≤ ½ ngày (P2) |
| **Q5 · Ngoại lệ đo lường** | Mode là hạ tầng đo bắt buộc theo luật (X1 theo NC-SR-11, Band Gate) được giữ dù < 70 |
| **Q6 · Giữ công đã làm** | Game có code không bao giờ xoá (SR-90). Điểm < 70 → nâng bằng cách gộp lớp vào cho tới ≥ 70; "gộp" chỉ là gộp **UI/lối vào**, không xoá engine |
| **Q7 · Dùng lại UI** | Ứng viên dùng lại ≥ 70% khung UI của 1 mode có sẵn → mặc định là lớp của mode đó (giảm số mục trong Arcade) |

### 1.3 Điểm từng mode hiện có và đề xuất

Thứ tự cột: C1 · C2 · C3 · C4 · C5 · C6 · C7 · C8 · C9 → **/100** → quyết định.

| Mode / ứng viên | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | **/100** | Quyết định |
|---|---|---|---|---|---|---|---|---|---|---|---|
| V1 Daily Run | 2 | 3 | 1 | 2 | 3 | 3 | 3 | 2 | 3 | **78** | Giữ (Q1) |
| V2 Collocation Forge | 3 | 3 | 1 | 2 | 2 | 3 | 3 | 2 | 3 | **82** | Giữ, nhận Precision Duel + register |
| V3 Paraphrase Radar (như hiện tại) | 2 | 2 | 1 | 2 | 2 | 3 | 3 | 2 | 3 | 69 | Q6: gộp Daily Paraphrase + cặp từ Học ngược |
| V3 sau gộp | 2 | 2 | 2 | 2 | 3 | 3 | 3 | 2 | 3 | **77** | Giữ (Q1) |
| R1 TFNG Judge | 3 | 3 | 2 | 1 | 3 | 3 | 2 | 3 | 2 | **85** | Giữ, mở rộng thành "họ Phán quyết" (TFNG/YNNG/MCQ) |
| R2 Headline Editor | 3 | 2 | 2 | 1 | 2 | 2 | 2 | 2 | 2 | **71** | Giữ, mở rộng thành "họ Ghép nối" (headings/info/features/endings) |
| **R3 Gap Filler** (mới) | 3 | 2 | 2 | 1 | 3 | 2 | 3 | 2 | 3 | **78** | **Mode mới** (lấp 7 dạng completion/short-answer) |
| L1 Trap Detector | 3 | 2 | 2 | 1 | 3 | 2 | 3 | 3 | 2 | **79** | Giữ |
| L2 Dictation Ladder | 2 | 2 | 2 | 2 | 2 | 3 | 3 | 1 | 3 | **71** | Giữ; thêm quyết định (Shadow/Chép, cược lượt nghe) |
| W1 Essay Lab | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 2 | 1 | **90** | Giữ (chủ lực) |
| W2 Writing Sprints | 3 | 3 | 3 | 3 | 2 | 3 | 2 | 2 | 3 | **91** | Giữ, thành "máy sprint" chung |
| S1 Mock Examiner | 3 | 3 | 3 | 3 | 3 | 1 | 1 | 2 | 1 | **85** | Làm (NC-5) |
| S2 3-Second Rule | 3 | 3 | 3 | 3 | 2 | 2 | 1 | 2 | 3 | **86** | Làm (NC-5), nhận 4/3/2 + Commute |
| X1 Exam Room | 3 | 2 | 1 | 1 | 3 | 1 | 2 | 1 | 0 | 63 | Giữ theo Q5 (hạ tầng đo) |
| N1 Error Boss | 3 | 3 | 1 | 3 | 3 | 3 | 3 | 2 | 3 | **90** | Mode mới P0 |
| N2 Overview Forge | 3 | 3 | 3 | 3 | 2 | 2 | 2 | 3 | 2 | **90** | Mode mới P0 |
| N3 Dịch ngược (đứng riêng) | 2 | 2 | 2 | 2 | 2 | 3 | 2 | 1 | 2 | 67 | Q3 → gộp với Học ngược Writing |
| **N3 Xưởng Tái tạo** (sau gộp) | 2 | 3 | 2 | 2 | 3 | 3 | 2 | 1 | 2 | **76** | Mode mới P1 |
| N4 Vườn input | 2 | 3 | 3 | 1 | 3 | 2 | 3 | 2 | 2 | **78** | Mode mới P1 |
| N5 Prosody Lab | 3 | 2 | 2 | 3 | 2 | 2 | 1 | 2 | 3 | **77** | Mode mới P1 (NC-5) |
| N6 Học ngược (như mode) | 2 | 3 | 2 | 2 | **0** | 2 | 2 | 2 | 2 | 64 | **Q2 → lớp "Ngược"** trong L1/R1/R2/R3/S1; Writing → N3 |

**Ứng viên nhỏ (mini-mechanic) chấm cùng khung:**

| Ứng viên | /100 | C5 | Quyết định | Mode chủ |
|---|---|---|---|---|
| Daily Paraphrase | 68 | 2 | Lớp + thẻ "Câu đố hôm nay" (Q3) | V3 |
| Precision Duel | 73 | 1 | Lớp (Q2) | V2 |
| Nâng câu (5 kỹ thuật R6 G1) | 77 | 1 | Loại sprint (Q2, Q7) | W2 |
| Giám khảo (tự chấm bài mẫu theo descriptor, R2 B#11) | 73 | 2 | Loại sprint (Q7: dùng khung W2) | W2 |
| Specificity Ladder | – | 1 | Loại sprint + highlight trong W1 | W2, W1 |
| Connector Diet | 69 | 1 | Đồng hồ đo live (không phải màn) | W1, W2 |
| Viết trôi (free-write 5' không chấm, mạch trôi chảy Writing) | 65 | 2 | Loại sprint (Q3) | W2 |
| Mổ đề | 74 | 1 | Bước bắt buộc sau bài (Q2) | L1, R1, R2, R3, X1 |
| Luật sư (khoá cần bằng chứng) | 74 | 1 | Bậc độ khó (Q2) | R1, R2, R3 |
| Phrase Harvest | 71 | 1 | Lớp (Q2) | S1, S2 |
| 4/3/2 Replay | 82 | 1 | Loại vòng (Q2) | S2 |
| Commute Monologue | 72 | 1 | Loại vòng không chấm (Q2) | S2 |
| Ending Sound Sniper | 63 | 0 | Gộp (Q2) | N5 (track Nhận diện) |
| Gọt câu (Simplify kiểu Linearthinking) | 53 | 2 | Công cụ gợi ý P2 (Q3) | R1, R3 |
| Pre-Exam Unload | 49 | 2 | Màn tuỳ chọn P2 (Q4) | X1 |
| Tuần chuyên đề | – | – | Luật lập lịch, không phải mode | Hôm nay |
| Idea Bank | – | – | Lớp dữ liệu dùng chung | W1, W2, S1 |

> Ghi chú: điểm là **[Đề xuất]**, chấm 1 lần bởi agent này. AD có thể chấm lại; khi điểm thay đổi làm đổi quyết định Q1/Q2 thì ghi `DECISIONS.md`.

---

## 2. Ma trận phủ

Ký hiệu: **●** = trọng tâm (đo được trong mode) · **○** = có phủ phụ · trống = không.

### 2.1 Mode × kỹ năng × tiêu chí W/S

| Mode | L | R | W | S | W-TR/TA | W-CC | W-LR | W-GRA | S-FC | S-LR | S-GRA | S-P |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| V1 | ○ | ○ | ○ | ○ | | | ● | ○ | | ○ | | ○ (listen_spell) |
| V2 | | ○ | ● | ○ | | | ● | ○ (WF) | | ● | | |
| V3 | ○ | ● | ○ | ○ | ● (paraphrase đề) | | ● | | | ○ | | |
| R1 | | ● | | | | | | | | | | |
| R2 | | ● | ○ | | | ○ (chức năng đoạn) | | | | | | |
| R3 | | ● | | | | | ○ (dạng từ) | ○ | | | | |
| L1 | ● | | | | | | | | | | | |
| L2 | ● | | | ○ | | | | ○ (-s) | | | | ● (âm cuối nghe) |
| W1 | | | ● | | ● | ● | ● | ● | | | | |
| W2 | | | ● | | ● | ● | ● | ○ | | | | |
| S1 | | | | ● | | | | | ● | ● | ● | ○ (proxy) |
| S2 | | | | ● | | | | | ● | ○ | | |
| X1 | ● | ● | ● | ● | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| N1 | | | ● | ● | | | ○ (COL) | ● | | | ● | ○ (PRON-) |
| N2 | | | ● | | ● (TA) | ○ | ○ | | | | | |
| N3 | | | ● | ○ | | ○ | ● | ● | | | | |
| N4 | ● | ● | | | | | ○ | | | ○ | | |
| N5 | ○ | | | ● | | | | | ○ | | | ● |
| Lớp "Ngược" | ● (L) | ● (R) | (→N3) | ● (S) | | | ● | | | ● | | |

**Khoảng trống → xử lý:**
- **W-CC reference/substitution** chỉ có Connector Diet đếm số → thêm sprint **"Nối không từ nối"** (W2): thay *Moreover/However* bằng *this trend, such policies, the latter*. Trỏ "cohesion well managed" + `REF-`/`CONN-`.
- **S-GRA** chỉ có ở S1 sau phiên → N1 nhận lỗi từ transcript S1/S2 (Boss có cờ "nói").
- **S-P** trước đây chỉ là proxy rời rạc → N5 là chủ, S1 chỉ báo proxy.

### 2.2 Dạng câu Listening / Reading

| Dạng | Mode luyện (drill) | Mode thi | Ghi chú |
|---|---|---|---|
| L · Form/Note/Table completion | L1 (Part 1, 4), L2 (chính tả) | X1 | Giới hạn từ chặt (scorer đã sửa ở plan cũ) |
| L · MCQ 1 đáp án / nhiều đáp án | L1 (Part 2, 3) + Dự đoán paraphrase | X1 | Bẫy "đồng thuận 2 người" (R6 D3) |
| L · Map/Plan labelling | L1 (Part 2) | X1 | **Thiếu dữ liệu**: cần SVG bản đồ trong NC2-C (≥ 10 episode) |
| L · Matching | L1 (Part 2–3) | X1 | |
| L · Sentence/Summary/Flow-chart | L1 (Part 4) | X1 | TED Part 4 nguyên văn (NC-ND) + câu hỏi tự viết |
| R · TFNG | **R1** | X1 | |
| R · YNNG | **R1** (interleave khi TFNG ≥ 80%) | X1 | |
| R · MCQ | **R1** (mới: cùng khung "Phán quyết" + bằng chứng) | X1 | Trước đây không có drill |
| R · Matching headings | **R2** | X1 | Lớp chức năng đoạn (IMRaD) |
| R · Matching information | **R2** (mới) | X1 | Cùng thao tác "kéo vào đoạn" |
| R · Matching features | **R2** (mới) | X1 | Kéo vào người/đối tượng |
| R · Matching sentence endings | **R2** (mới) | X1 | Kéo vế sau vào vế trước |
| R · Sentence completion | **R3** | X1 | |
| R · Summary/Note/Table/Flow-chart (có/không ngân hàng từ) | **R3** | X1 | |
| R · Diagram label | **R3** | X1 | SVG tự vẽ (NC2-B) |
| R · Short-answer | **R3** | X1 | |

**Khoảng trống lớn nhất đã lấp:** trước file này, 7/11 dạng Reading (MCQ, matching info/features/endings, 4 dạng completion, short-answer) **chỉ gặp trong mock X1**, không có drill có phản hồi. Theo `11` §1.2 các dạng này cần ≥ 465 câu trong pool, chiếm đa số câu Reading. Giải pháp: R1 nhận MCQ; R2 nhận 3 dạng matching; R3 mới nhận completion + short-answer.

### 2.3 Four Strands (mục tiêu ~25% mỗi mạch/tuần; < 15% thì Hôm nay bù)

| Mạch | Mode chính | Mode phụ | Tình trạng trước file này | Sau |
|---|---|---|---|---|
| Input có nghĩa | **N4**, L1, R1/R2/R3 (khi đọc/nghe trọn bài) | X1 | Thiếu (chỉ có bài luyện dạng câu) | N4 thêm input dài theo gu |
| Output có nghĩa | **W1, S1**, N2, N3 | W2, S2 | Writing có, Speaking = 0 | S1/S2/N3 |
| Học có chủ đích về ngôn ngữ | V1, V2, V3, N1, L2, N5 | Mổ đề | **Thừa** (V1–V3, R1, R2 nặng) | Giữ, nhưng Hôm nay giới hạn ≤ 35% |
| Trôi chảy | **S2** (4/3/2, Commute), N4 *Trôi*, W2 *Viết trôi* | L2 tầng tốc độ | Gần như 0 | Có cả nói, đọc, viết |

### 2.4 Lỗi đặc thù người Việt (R2 §C, `12` §5) × mode

| Lỗi | Mã | Phát hiện ở | Chữa ở | Kiểm tái xuất ở |
|---|---|---|---|---|
| Mạo từ a/an/the | `ART-*` | W1, W2, S1 (transcript), N3 diff | **N1** (Boss), V1 (`err_user`) | W1/S1 3 bài kế |
| Thì (HTHT vs QKĐ) | `TNS-*` | W1, S1, N2 (Task 1 thì quá khứ/so sánh) | N1 | W1, N2 |
| Số ít/nhiều, -s, uncountable | `NUM-*` | W1, L2 (`plural_singular`), R3 (dạng từ) | N1, L2 | L2 WER -s, W1 |
| Hoà hợp chủ–vị | `SVA-*` | W1, S1 | N1 | W1 |
| Dạng từ | `WF-*` | W1, R3 (gap POS) | V2 Word-Form, N1 | W1, R3 |
| Collocation adj+noun dịch sát | `COL-*` | W1, N3 diff | **V2** (Precision Duel, confusables), N1 | W1 `COL-`/100 từ |
| Giới từ | `PREP-*` | W1 | V2, N1 | W1 |
| Từ nối máy móc, lạm dụng Firstly | `CONN-*` | W1/W2 Connector Diet | W2 "Nối không từ nối" | W1 từ nối/100 từ |
| Over-generalise, thiếu ví dụ | `GEN-*` | W1 Specificity highlight | W2 Specificity Ladder, W1 Plan Gate | W1 TR |
| Template/cliché | `CLICHE-*` | W1 cliché scan | W2 Cliché Surgery | W1 |
| Nuốt âm cuối, cụm phụ âm | `PRON-final`, `PRON-cluster`, `PRON-s-ed` | L2 (nghe), S1 (ASR) | **N5** | S1 tỷ lệ rơi âm cuối |
| Trọng âm, giọng đều | `PRON-stress` | S1 | N5 Stress Tap + shadow | S1 proxy |
| Không nối âm | – | L2 (`weak_form`) | L2 shadow, N5 | L2 |
| Trả lời quá ngắn / học thuộc | `REG-`, cảnh báo n-gram | S1 | S2 (liền mạch, PEEL), S1 biến thể | S1 độ dài trả lời |
| Đọc tìm keyword, sai chức năng đoạn | trap `keyword_match` | R2 | R2 lớp chức năng đoạn, Luật sư | R2/X1 |
| NG ↔ False | trap NG/F | R1 confusion matrix | R1 Trap Log, Luật sư | R1/X1 |
| Chính tả, giới hạn từ | `word_limit`, `spelling` | L1, R3 | L2, R3 | X1 |

### 2.5 Chồng lấn đã giải quyết

| Chồng lấn | Trước | Quyết định |
|---|---|---|
| N6 Học ngược ↔ L1/R1/W1/S1 | N6 là mode riêng đọc lại cùng nội dung | Lớp "Ngược" trong mode chủ; Writing → N3 Đường A |
| N3 ↔ W1 "Model Essay Reverse" (báo cáo cũ) ↔ N6-W | 3 chỗ | 1 chỗ: N3 |
| V2 ↔ V3 Precision Duel | Ghi ở cả hai (`13` Tầng 1) | Chỉ V2 |
| W2 Overview Sprint ↔ N2 Overview Forge | 2 vòng overview | N2 = học có khung (không giờ, gom nhóm); W2 Overview = **tầng tốc độ** mở khi N2 đạt ≥ 80% overview đạt |
| W2 Idea Sprint ↔ W1 Plan Gate | 2 UI dàn ý | 1 component `PlanGate` dùng chung (`_shared`) |
| L2 shadow ↔ N5 shadow ↔ S1 nói lại | 3 bản | `_shared/shadow` 1 engine, 3 cấu hình |
| V1 Boss ↔ N1 Boss | 2 loại Boss | V1 Boss = 1 Boss N1 đang sống (đánh 1 hiệp); N1 = đấu trường đầy đủ |
| L1/R1/R2 Exam ↔ X1 | Band ghi ở nhiều nơi | Chỉ X1 ghi band (NC-SR-11); Exam ở mode = section có giờ |
| Mổ đề ở 5 mode | 5 bản | 1 component `PostMortem` dùng chung |

### 2.6 Danh mục cuối (portfolio) và gộp lối vào (UI only)

Arcade chia **6 khu** (mỗi khu là 1 hàng thẻ máy game; Band Gate mở tầng khó của khu, không khoá việc học):

| Khu | Mode | Lối vào gộp |
|---|---|---|
| Từ vựng | V1 · V2 · V3 | Thẻ "Câu đố hôm nay" (V3) nổi ở Hôm nay |
| Đọc | R1 · R2 · R3 | Mỗi thẻ có công tắc "Ngược" (lớp Học ngược) |
| Nghe | L1 · L2 | L1 có công tắc "Ngược" |
| Viết | N2 → W2 → W1 · N3 | Thẻ "Task 1" mở chuỗi N2 (học) → W2 Overview (tốc độ) → W1 Task 1 (bài đủ) |
| Nói | S2 · S1 · N5 | S1 có công tắc "Học từ mẫu" (Ngược S) |
| Xuyên kỹ năng | N1 · N4 · X1 | N1 hiện số Boss đang sống trên thẻ |

Thư viện có thêm trang **"Học ngược"** (UI-only hub) liệt kê 5 biến thể và nhảy thẳng vào mode chủ.

---

## 3. Đặc tả cuối từng mode

**Khuôn mỗi mode (12 mục):** mục tiêu band 8 · vòng chơi lõi (bước + giây) · quyết định có ý nghĩa mỗi lượt · thang độ khó · phản hồi E0–E3 · dữ liệu cần · chỉ số học · bố cục iPhone 390 · benchmark · rủi ro/không làm · ưu tiên · task NC.
**Quy ước chung cho mọi mode** (không nhắc lại từng mode):
- Thang level 1–10 ↔ band (`audit-max/01-GAME` §4: band 4.0 = L1, 6.0 = L5, 8.0 = L9). Cửa sổ 20 lượt, mục tiêu đúng **80–85%**; ≥ 90% → +1, ≤ 65% → −1, cooldown 10 lượt. Mode Exam không đổi level.
- Phản hồi bậc **E0** (bắt buộc, không bao giờ cắt) · **E1** nhịp/chuyển cảnh · **E2** trang trí sống · **E3** lễ hội chỉ ở mốc có nghĩa (`antigravity/13` §1). Sai: không rung màn hình, không đỏ gắt, màu đào nhạt + bằng chứng ngay (R3 §4).
- Mọi câu sai: đáp án + lý do 1 câu tiếng Việt + bằng chứng bấm được + "lần sau để ý" ≤ 12 từ (PP-03). Không lộ đáp án trước khi trả lời (SR-23). Retry: 0 XP, không chấm FSRS, không band.
- Bố cục iPhone 390×844: thanh trên 44 pt (✕, tiến độ, đồng hồ trung tính), nội dung giữa cuộn được, **hành động chính ở 1/3 dưới** (vùng ngón cái), nút ≥ 44 pt, an toàn safe-area dưới.
- "XP" ở mục phản hồi chỉ là **sự kiện mastery** theo §4.4; điểm ván/combo chỉ để hiển thị.

### 3.1 V1 · Daily Run (ôn FSRS dạng "chạy màn")

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | LR "precise meanings", "collocation" (từ học trong câu); nền 8–9k word family cho đọc 35/40 (Nation, R3 §A.3). Là **điểm hội tụ** mọi thẻ do game khác sinh (lỗi, bẫy, câu chép, cặp paraphrase) |
| **Vòng chơi lõi** | 1) Màn bản đồ 3 chặng + Boss (2 s, Enter = bắt đầu). 2) **Khởi động 2'** kiểu IOE: 10 câu 1 thao tác (chọn từ đúng, sửa 1 lỗi), mỗi câu ≤ 8 s. 3) Chặng 1–3: mỗi chặng ≤ 20 thẻ, ~90–120 s; mỗi thẻ 4–10 s: gợi nhớ trước (gõ/chọn/nghe) → lật → tự chấm Again/Hard/Good (hoặc máy chấm khi gõ). 4) Sau mỗi chặng: **ngã ba** 1,2 s (§quyết định). 5) Boss: 5 thẻ của 1 **Boss lỗi N1 đang sống** + luật boss ("phải gõ", "chỉ nghe"), mỗi thẻ đúng −20 HP. 6) Recap 10 s. Ván chuẩn 5–7', ván bận 10 thẻ (~3') |
| **Quyết định mỗi lượt** | (a) **Ngã ba sau chặng**: *Đường an toàn* (thẻ đến hạn thường) / *Đường gai* (5 thẻ retrievability thấp nhất, cơ hội mastery cao hơn) / *Lửa trại* (dừng ở đây, giữ streak). (b) Trước khi lật: **cược độ chắc** (Chắc / Thử) → dữ liệu calibration PP-18; "Chắc" mà sai → thẻ tự hạ Hard. (c) Chọn luật boss trong 2 luật được chia (giống chọn đường của Slay the Spire) |
| **Thang độ khó** | Theo **thang Quizlet 4 bậc cho từng thẻ** (không theo phiên): bậc 1 nhận diện (MCQ nhiễu cùng từ loại + chủ đề) → bậc 2 gợi nhớ có chữ đầu/số chữ → bậc 3 tự gõ cloze câu học thuật → bậc 4 đặt câu với từ (chấm gộp Claude tuần, hoặc tự chấm checklist). Thẻ lên bậc khi đúng 2 lần liên tiếp ở ngày khác nhau. Level phiên chỉ đổi tỷ lệ thẻ mới (L1–4: 15/ngày; L5–8: 12; L9–10: 8 + ưu tiên C1/C2). Desired retention 0,90 lõi / 0,85 phụ; 2–4 tuần trước thi lõi 0,93–0,95 |
| **Phản hồi E0–E3** | E0: ✓/✕ + màu, gõ sai gạch chân **ký tự khác** (char diff, PP-09), phát lại audio câu gốc. E1: thẻ trượt 24 px, bộ đếm chặng, combo pop (chỉ hình). E2: LiveCard nghiêng nhẹ, lửa streak. E3: hạ Boss (confetti ≤ 60 hạt), thẻ lên *Mastered* (ánh kim, 1 lần/thẻ) |
| **Dữ liệu cần** | `cards` FSRS + `userItems {id, kind, front, back, noteVi, audioClip?, source}` (plan cũ G1). Thẻ từ: `lemma, cefr_source, zipf, ipa_uk, gloss_vi, cloze_sentence{text, gap_span, source}` ≥ 1 câu/từ, ưu tiên 2–3 câu khác ngữ cảnh. Quy mô: **12.000 lemma** (NC1-A/B), **≥ 20.000 câu cloze có nguồn** (NC1-C), nhiễu cùng POS/chủ đề. Khởi động IOE: **≥ 3.000 câu 1 thao tác** sinh từ Tatoeba + lexicon (`10` §3 #8) |
| **Chỉ số học** | Recall thật 7/30 ngày vs dự đoán FSRS (lệch ≤ 3%); stability trung vị; tỷ lệ lượt truy xuất ≥ 80%; **transfer**: từ đã Mastered dùng đúng trong W1/S1 sau 30 ngày; calibration cược Chắc |
| **Bố cục iPhone 390** | Trên: ✕ · thanh 3 chặng + biểu tượng Boss · số thẻ còn. Giữa: thẻ (câu cloze 17 pt, ô gõ ngay dưới câu). Dưới (vùng ngón cái): 2 nút cược *Chắc / Thử* → sau lật đổi thành 3 nút *Lại / Khó / Ổn*. Bàn phím iOS đẩy thẻ lên, nút luôn trên bàn phím |
| **Benchmark** | Anki: retention 0,90 là cân bằng, > 0,97 khối lượng "overwhelming"; ~20 thẻ mới/ngày ≈ 200 lượt ôn; dừng thẻ mới khi tồn đọng [V Anki Manual]. Quizlet Learn: chọn dạng câu hỏi theo từng thuật ngữ, guidance fading từ nhận diện lên tự viết [S tech-quizlet]. Slay the Spire: chọn đường = lớp rủi ro/phần thưởng thứ hai ngoài trận đấu [S Game Developer, Road to the IGF]. IOE: khởi động câu 1 thao tác [S, R3 C.1] |
| **Rủi ro / không làm** | Không "Đã xem" thay lượt chấm (V1-1 cũ). Không fallback `?? content[0]`. Không van thẻ mới khi hàng ôn > 150–200. Không trộn chủ đề ở lần học đầu (PP-05, g = −0,39 với danh sách từ). Không thưởng XP theo số thẻ |
| **Ưu tiên** | **P0** (cloze, renderer mọi loại thẻ, van tải) · P1 (thang 4 bậc, ngã ba, cược) · P2 (luật boss chọn) |
| **Task NC** | NC4-A (mode), NC1-A/B/C (dữ liệu), NC6-B (FSRS optimizer khi ≥ 1.000 review) |

### 3.2 V2 · Collocation Forge (từ chính xác: collocation · word form · Precision Duel · register)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | LR band 8: "skilfully uses uncommon lexical items", "occasional inaccuracies in word choice and collocation"; người Việt sai nhiều nhất **adj+noun** (R2 §C) |
| **Vòng chơi lõi** | Chọn **1 trong 3 lò** (chủ đề) 5 s → **Nung (generate-first)**: thấy headword + câu ngữ cảnh học thuật, **gõ collocation trước** (≤ 15 s/câu, 6 câu) → hiện đáp án + 2 cụm chấp nhận → **Đập (cloze cả cụm)** 6 câu × ≤ 12 s → **Tôi (bắt lỗi kiểu Việt)**: 4 câu, chạm cụm sai rồi gõ sửa (≤ 20 s) → **Precision Duel** 4 lượt (§dưới) → Recap. Phiên 6–9'. Sprint 60 s là tầng tốc độ mở sau khi đạt 85% |
| **Precision Duel** (lớp mới) | Câu học thuật có chỗ trống + 3–4 từ gần nghĩa (*increase / surge / rise / escalate*). Chọn từ **chính xác nhất cho ngữ cảnh** (không phải từ khó nhất) + chọn 1 lý do trong 3 (*sắc thái · collocation · register*). Đúng cả 2 mới "Chuẩn" |
| **Register slider** (lớp mới) | 1 ý, 3 mức (thân mật → trung tính → học thuật); kéo cụm vào đúng mức. Trỏ "awareness of style" |
| **Quyết định mỗi lượt** | Chọn lò (chủ đề) trước phiên. Ở Nung: **gõ tự do** (cơ hội mastery cao) hay **xin gợi ý chữ đầu** (an toàn, thẻ chỉ lên bậc 2). Ở Duel: chọn từ + chọn lý do (cược giải thích: lý do sai thì chỉ được "Gần đúng") |
| **Thang độ khó** | L1–3: cụm verb+noun phổ biến, gợi ý chữ đầu mặc định. L4–6: adj+noun, cặp dễ nhầm **make/do/take/pose/raise** interleave (chỉ cặp dễ nhầm, PP-05). L7–8: Duel với từ C1, nhiễu là bản dịch sát tiếng Việt. L9–10: Duel 4 lựa chọn, câu dài, register 3 mức, không gợi ý |
| **Phản hồi E0–E3** | E0: cụm đúng tô bạc hà, cụm "kiểu Việt" gạch đào + 1 câu vì sao (vd "*make a crime* không tự nhiên → *commit a crime*"). "Gần đúng" (đúng từ, sai lý do) vàng bơ, ELSA-style. E1: búa đập (snap 120 ms), pitch ladder 5 nấc. E2: tia lửa ≤ 16. E3: cụm lên Mastered → "thanh kiếm" vào bộ sưu tập |
| **Dữ liệu cần** | `collocations{id, headword, pattern(V+N/Adj+N/N+of+N/V+Prep), primary, accepted[], l1_trap?{wrong, why_vi}, example{text, source}, register?}` **≥ 4.000** (NC1-B); confusable sets `{verb_family, items[], contexts[]}` **≥ 150 bộ** [Đề xuất]; Duel `{context, options[3-4], answer, reason_type, why_vi}` **≥ 400** (OEWN synset + kênh C, kiểm khác hãng) [Đề xuất]; register triples **≥ 300** [Đề xuất] |
| **Chỉ số học** | Lỗi `COL-`/100 từ trong W1 giảm theo 4 tuần; accuracy cặp dễ nhầm ở thăm dò trễ 7 ngày; tỷ lệ lượt sản xuất ≥ 60%; Duel: tỷ lệ "đúng từ + đúng lý do" |
| **Bố cục iPhone 390** | Trên: ✕ · tên lò · 4 chấm bước (Nung/Đập/Tôi/Duel). Giữa: câu ngữ cảnh, chỗ trống nổi bật. Dưới: ô gõ + nút *Gợi ý* (trái) / *Nung* (phải). Duel: 2×2 nút từ, rồi 3 chip lý do |
| **Benchmark** | Generation effect d = 0,40 (Bertsch 2007) [S, R3 §1]. Connections: độ khó điều chỉnh theo độ quen của từ, độ mơ hồ khi phân nhóm, kiểu chơi chữ [S arXiv 2407.11240]; Koster: nhiễu hợp lệ phải ít hơn số lỗi cho phép, nếu không sẽ thành "trivia" [V raphkoster.com] → Duel luôn có **1 đáp án bảo vệ được** + lý do kiểm khác hãng |
| **Rủi ro / không làm** | Không nhồi idiom (R6 §I, NC-SR-31). Không câu nhiễu có 2 đáp án tốt (kiểm blind-solve). Không hiện câu đúng ngay trước câu hỏi (V2-1 cũ) |
| **Ưu tiên** | P1 (generate-first, cặp dễ nhầm) · P1 Duel · P2 register |
| **Task NC** | NC4-A; dữ liệu NC1-B (+ trường Duel/register qua kênh C) |

### 3.3 V3 · Paraphrase Radar (+ Câu đố hôm nay)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | R/L 35/40: nhận ra paraphrase đề ↔ bài (bẫy số 1); W TR/LR: không lặp nguyên văn đề, "effective use of paraphrase" |
| **Vòng chơi lõi** | **Radar** (giữ): câu đề trên, đoạn văn dưới; chạm **cụm** (snap theo chunk, không theo từ để không dò được biên) tương ứng; 12 lượt × ≤ 20 s. Có lượt "KHÔNG CÓ" (paraphrase không xuất hiện) trộn ngẫu nhiên, không gắn với level hiển thị. **Ao cặp** (mới): cặp paraphrase do người học tự nối ở lớp "Ngược" R1/R2/R3/L1 quay lại dạng thẻ 2 chiều (bài → đề). **Nói lại 2 s** (P2, sau NC-5): nghe câu hỏi → nói lại theo cách khác |
| **Câu đố hôm nay (Daily Paraphrase)** | 1 câu đề Task 2/ngày, chung cho cả ngày, 60–90 s: gõ paraphrase → lưới 3 ô màu: **giữ nghĩa / đổi cấu trúc / từ chính xác** → hiện 3 paraphrase tham chiếu + 1 dòng vì sao. Xong là xong (không chơi lại). Lưới chép được làm "thẻ chia sẻ" không lộ đáp án |
| **Chấm cục bộ Câu đố** | (1) Giữ nghĩa: phủ ≥ 80% `key_concepts[]` (khớp lemma hoặc synset OEWN/danh sách đồng nghĩa đã duyệt); thiếu → xám. (2) Đổi cấu trúc: n-gram 3 trùng với câu gốc ≤ 20% **và** khác mẫu mở câu/loại mệnh đề (POS pattern). (3) Từ chính xác: không lặp từ nội dung của đề ngoài `allowed_repeat[]`, có ≥ 1 thay thế trong `good_substitutes[]`, không dính `cliche`. Ô "?" khi heuristic không chắc → tuỳ chọn gửi gói Claude Chủ nhật (7 câu/gói) **[Đề xuất]** |
| **Quyết định mỗi lượt** | Radar: **cược** Chắc (×1,5 điểm ván, sai mất combo) / Thử. Chọn chạm cụm hay tuyên bố "KHÔNG CÓ" (rủi ro). Câu đố: chọn chiến lược (đổi từ loại / đổi chủ ngữ / đổi cấu trúc câu) trước khi gõ → app ghi chiến lược nào hay đạt 3 ô |
| **Thang độ khó** | L1–3: paraphrase từ vựng 1–1 (*rarely ↔ on few occasions*). L4–6: đổi từ loại, chủ động ↔ bị động. L7–8: paraphrase cấu trúc + khái quát hoá; 2 decoy trùng từ khoá. L9–10: paraphrase ẩn qua cả mệnh đề, đoạn dài, giới hạn 12 s |
| **Phản hồi E0–E3** | E0: cụm đúng sáng lên + đường nối 2 đầu (đề ↔ bài); decoy: hiện "trùng từ khoá nhưng khác nghĩa vì…". Câu đố: 3 ô màu xuất hiện lần lượt 150 ms (kiểu Wordle). E1: quét radar khi chọn. E3: chuỗi 7 ngày đạt 3/3 ô |
| **Dữ liệu cần** | Radar: `paraphrase_items{prompt, context, target_span, chunks[], decoys[], level, kind(lexical/structural/none)}` **≥ 600** (hiện có + NC2-B sinh từ passage). Câu đố: **≥ 400 câu** (đủ > 1 năm, không lặp 12 tháng) `{prompt, key_concepts[], allowed_repeat[], good_substitutes[], refs[3], why_vi}` từ đề Task 2 NC2-D + câu chủ đề passage NC2-B, refs viết bởi model A, kiểm model B khác hãng |
| **Chỉ số học** | % Câu đố đạt cả 3 ô (xu hướng 4 tuần); tỷ lệ lặp nguyên văn đề trong mở bài W1 (n-gram); accuracy Radar ở thăm dò trễ; tỷ lệ cặp "Ao cặp" nhớ sau 7 ngày |
| **Bố cục iPhone 390** | Radar: trên ✕ · 12 chấm; khối đề dính trên (sticky, 2 dòng); đoạn văn cuộn; dưới: *KHÔNG CÓ* (trái) · *Chắc/Thử* (phải). Câu đố: thẻ trên Hôm nay → mở full-screen: câu đề, ô gõ 3 dòng, nút *Nộp* to; kết quả lưới 3 ô + 3 tham chiếu gập |
| **Benchmark** | Wordle: 1 câu/ngày chung, lưới màu chia sẻ không lộ đáp án, kết thúc rõ [S, R3 C.2]. Koster: câu đố ngày nên dạy **phương pháp chuyển được**, cho thử nghiệm, chấp nhận mọi lời giải hợp lệ [V raphkoster.com] → chấm theo trục, không theo 1 đáp án |
| **Rủi ro / không làm** | Không lộ đáp án qua nhãn level hay biên chạm (V3-1/V3-2 cũ). Câu đố không phạt, không streak riêng (tránh thêm áp lực). Heuristic không được tuyên bố "sai nghĩa" khi không chắc: hiện "?" |
| **Ưu tiên** | P1 (sửa rò rỉ đã làm ở plan cũ; Câu đố P1) · P2 nói lại 2 s |
| **Task NC** | NC4-A; dữ liệu NC2-B, NC2-D (refs Câu đố) |

### 3.4 R1 · TFNG Judge → "họ Phán quyết" (TFNG · YNNG · MCQ)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Reading 35/40 (≤ 5 lỗi). TFNG/YNNG/MCQ là ~40–50% câu Reading; lỗi NG ↔ F là bẫy thường gặp nhất (R2 §B #6) |
| **Vòng chơi lõi** | 1) Đọc lướt passage (không giờ ở nấc 1). 2) Mỗi câu (~60–90 s): đọc statement → **bôi câu bằng chứng** (chạm câu = chọn cả câu; kéo 2 đầu để tinh chỉnh) → chọn phán quyết → nếu NG: chọn "thông tin nào thiếu" trong 3 chip → **khoá**. 3) Sau mỗi câu (Training) hoặc cuối passage (Exam): lật kết quả kiểu Balatro, từng câu 120 ms. 4) **Mổ đề** ≤ 2' (§lớp chung). 5) Thu hoạch ≤ 5 cụm → V1 |
| **Luật sư** (bậc độ khó) | Từ L5: không bôi bằng chứng thì không khoá được; khoá không bằng chứng (L1–4) bị gắn cờ "đoán" → kết quả *lucky* (engine đã có `JudgeOutcome 'lucky'`). L7+: phải nối **≥ 1 cặp paraphrase** statement ↔ bằng chứng trước khi khoá |
| **Quyết định mỗi lượt** | Chọn câu bằng chứng (đúng câu nào), chọn phán quyết, chọn lý do NG; **"Đóng dấu"** (chắc) hay "Đánh dấu xem lại" (kiểu thi máy, quay lại sau). Ngân sách lỗi 5 viên ngọc/passage làm mỗi lần đóng dấu có giá |
| **Thang độ khó** | **Thang thời gian 3 nấc** (R5 MX-03): không giờ → giờ ×1,5 → giờ thật (~1'30"/câu), mở nấc khi đúng ≥ 80% ở nấc trước. Level nội dung: L1–3 passage P1, glossary bật, gợi ý đoạn; L4–6 P2, YNNG interleave ≥ 30% khi TFNG ≥ 80% (PP-05); MCQ từ L4; L7–8 P3, lượng từ/so sánh một vế; L9–10 P3 lập luận, không gợi ý, Luật sư + cặp paraphrase |
| **Phản hồi E0–E3** | E0: bằng chứng đúng tô xanh, bằng chứng của mình (nếu sai) viền đào + câu đúng nét đứt; ma trận nhầm 3×3 (đã có) sau passage; lý do NG/F 1 câu. E1: con dấu `scale 1.4→1, rotate −8°`; ngọc vỡ nhẹ khi mất. E2: giấy rung nhẹ. E3: "Phán quyết sắc bén" (5 Chuẩn liền), passage ≤ 1 lỗi |
| **Dữ liệu cần** | `ReadingQuestion{qtype, statement, answer, evidence_span, why_vi, trap_type, paraphrase_pairs[]{stmt_span, text_span}, ng_missing_info?}` — **trường mới** `paraphrase_pairs`, `ng_missing_info`. Số lượng (`11` §1.2): TFNG **≥ 150**, YNNG **≥ 90**, MCQ **≥ 90**; passage **≥ 90** (3 dải band × 3 Part × ≥ 10), không lặp 14 ngày; kiểm NLI TFNG + blind-solve 100% (NC2-B) |
| **Chỉ số học** | Accuracy NG vs F riêng (ma trận); tỷ lệ "đúng nhưng bằng chứng sai" (*lucky*); Elo TFNG/YNNG/MCQ; thời gian/câu ở nấc 3; tái xuất trap type |
| **Bố cục iPhone 390** | Tab trên (kiểu thi máy rút gọn): *Bài đọc* / *Câu hỏi* (vuốt ngang, iPhone không đủ rộng cho 2 cột như máy thi [S BC: máy thi đặt bài trái, câu hỏi phải]). Statement dính đáy màn Bài đọc (1–2 dòng) để bôi mà không đổi tab. Dưới: 3 nút T/F/NG to (hoặc Y/N/NG; MCQ A–D) + *Khoá*. Ngọc ở góc phải trên |
| **Benchmark** | Self-explanation g ≈ 0,55 [S, R3 §1]; người 9.0 log TFNG bằng Excel [V, R3]; "mọi đáp án sai tới khi chứng minh" (R5 MX-02); highlight/ghi chú của thi máy, giám khảo không thấy [S BC takeielts]. Magoosh: mỗi câu có giải thích riêng + độ khó [S ielts.magoosh.com] |
| **Rủi ro / không làm** | Không chế độ highlight/đọc lại thụ động (Dunlosky: low utility). Không ghi band ở đây (D10). Bôi bằng chuột-only là lỗi (R1-5 cũ): chạm là P0 |
| **Ưu tiên** | **P0** chạm bằng chứng · P1 Luật sư, thang giờ, Mổ đề, MCQ · P2 Gọt câu |
| **Task NC** | NC4-B; dữ liệu NC2-B |

### 3.5 R2 · Headline Editor → "họ Ghép nối" (Headings · Matching info · Features · Sentence endings)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Reading 35/40; vượt chững 6.5→8 do "chỉ tìm keyword, đọc câu đầu-cuối" (R5 MX-05) |
| **Vòng chơi lõi** | **Headings**: 1) **Gắn chức năng đoạn** trước (chip: Bối cảnh / Vấn đề / Phương pháp / Kết quả / Ý nghĩa / Ví dụ / Phản biện), ≤ 15 s/đoạn. 2) Kéo heading vào đoạn (`layoutId` bay), ≤ 45 s/đoạn. 3) Nộp → lật từng đoạn 120 ms. 4) Đoạn sai: hiện vì sao heading nhiễu sai theo loại (`detail_only`, `too_broad`, `keyword_match`, `adjacent_paragraph`, `opposite_stance` — đã có). **Matching information/features/endings** (mới): cùng thao tác kéo thẻ vào đoạn/đối tượng/vế đầu, có bằng chứng bắt buộc từ L5. Phiên 8–12' (1 passage) |
| **Quyết định mỗi lượt** | Thứ tự làm đoạn (đoạn dễ trước để loại heading); dùng heading thừa làm "bẫy nhận diện"; Luật sư từ L5: nối 1 câu trong đoạn làm bằng chứng cho heading |
| **Thang độ khó** | L1–3: 5 đoạn, heading = số đoạn + 1, chức năng đoạn gợi ý sẵn. L4–6: +2 heading thừa, nhiễu `keyword_match`. L7–8: câu chủ đề nằm giữa đoạn ≥ 30% (MX-05), bỏ gợi ý chức năng. L9–10: passage lập luận không IMRaD, nhiễu `opposite_stance`, chấm cuối bài, thang giờ nấc 3 |
| **Phản hồi E0–E3** | E0: đoạn đúng viền bạc hà; sai: hiện chức năng đoạn đúng + loại nhiễu + câu then chốt. E1: thẻ heading bay + "cạch" khi gắn. E2: giấy ghim. E3: passage 100% + 0 bẫy keyword |
| **Dữ liệu cần** | Passage metadata `paragraphs[]{function, key_sentence_idx}` **100% passage** (NC2-B, `11` §1.2). Headings **≥ 90**, Matching information **≥ 60**, Matching features **≥ 45**, Sentence endings **≥ 45**; mỗi nhiễu có `distractor_type` + `why_vi` |
| **Chỉ số học** | Tỷ lệ lỗi `keyword_match`/tổng lỗi heading; accuracy gắn chức năng đoạn; Elo từng dạng matching; thời gian/đoạn ở nấc 3 |
| **Bố cục iPhone 390** | Trên: tab *Bài* / *Kho thẻ*. Bài đọc theo đoạn, mỗi đoạn có ô trống heading ở đầu + chip chức năng. Dưới: kho thẻ heading dạng ngăn kéo (sheet 30% chiều cao), kéo lên đoạn hoặc chạm thẻ rồi chạm đoạn (2 chạm, cho người không thích kéo) |
| **Benchmark** | IMRaD cho Matching Headings: "tại sao nghiên cứu → cách nào → tìm ra gì → rồi sao" (R6 §B, 127K view) [V qua Chrome, R6]; Balatro: tính điểm tuần tự từng lá làm kết quả "đáng công" [S TechRadar] |
| **Rủi ro / không làm** | Không ghi band (D10). Không có heading đúng 2 nghĩa (blind-solve). Chức năng đoạn không ép IMRaD cho mọi bài |
| **Ưu tiên** | P1 chức năng đoạn + giải thích nhiễu · P1 matching info · P2 features/endings |
| **Task NC** | NC4-B; NC2-B |

### 3.6 R3 · Gap Filler (MỚI: completion + short-answer)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Reading 35/40: 7 dạng chưa có drill; lỗi mất điểm ngớ ngẩn: **sai dạng từ, vượt giới hạn từ, chính tả** (`11` §1.2) |
| **Vòng chơi lõi** | 1) Đọc đề tóm tắt/ghi chú/bảng/flow-chart/sơ đồ (10–20 s). 2) Mỗi ô (~40–60 s): **dự đoán loại từ** (chip: danh từ số ít/nhiều, động từ, tính từ, số) — 3 s → định vị đoạn → bôi cụm → gõ đáp án (hoặc kéo từ ngân hàng từ nếu dạng có word bank). 3) App kiểm giới hạn từ **trước khi** nộp (cảnh báo, không chặn, như thi thật không có cảnh báo ở nấc 3). 4) Lật kết quả. 5) Mổ đề + thu hoạch |
| **Quyết định mỗi lượt** | Dự đoán loại từ (đúng được điểm ván); chọn bê nguyên từ trong bài hay đổi dạng (ngữ pháp ô trống quyết định); với word bank: loại trừ phương án nhiễu cùng nghĩa khác dạng |
| **Thang độ khó** | L1–3: sentence completion, giới hạn "ONE WORD", ô theo thứ tự bài. L4–6: summary có word bank, table/note. L7–8: summary không word bank (phải paraphrase ngược), flow-chart, diagram. L9–10: short-answer "NO MORE THAN THREE WORDS AND/OR A NUMBER", ô không theo thứ tự, nấc giờ 3 |
| **Phản hồi E0–E3** | E0: đáp án chấp nhận `accepted[]`; sai dạng từ gạch đuôi (*-tion/-ive*), vượt giới hạn hiện đếm từ; nối ô → câu bằng chứng. E1: chữ "snap" vào ô. E3: bảng/flow-chart đầy đủ không lỗi → sơ đồ "sáng" lên |
| **Dữ liệu cần** | `ReadingQuestion{qtype∈(sentence, summary, note, table, flow, diagram, short), gap_pos, word_limit, accepted[], evidence_span, word_bank?[], why_vi}`. Số lượng (`11` §1.2): sentence **≥ 60**, summary/note/table/flow **≥ 90**, diagram **≥ 30** (SVG tự vẽ), short-answer **≥ 45**. Dùng chung passage R1/R2 (mỗi passage 2–3 bộ câu hỏi, `10` §3 #9) |
| **Chỉ số học** | Lỗi theo loại: dạng từ / giới hạn từ / chính tả / sai nội dung; accuracy dự đoán loại từ; Elo từng dạng; chuyển sang X1 (lỗi bất cẩn < 1/đề) |
| **Bố cục iPhone 390** | Tab *Bài* / *Đề*. Đề (summary/table) dạng thẻ, ô trống chạm được → mở dòng gõ dính trên bàn phím có đếm từ "2/3". Diagram: SVG phóng to được, ô số đánh dấu. Chip dự đoán loại từ hiện ngay khi chạm ô |
| **Benchmark** | IELTS Liz qua R2 §B #5: dùng giới từ/ngữ pháp trước chỗ trống để đoán loại đáp án [S]; TypeRacer buộc sửa lỗi trước khi đi tiếp → vòng phản hồi chặt [S Wikipedia, dev.to] (áp ở nấc 1 cho chính tả, không áp ở nấc 3) |
| **Rủi ro / không làm** | Không chấm khắt khe hơn quy ước đáp án thật (UK/US đều nhận). Không tạo mode thứ 4 cho Reading: mọi dạng còn lại nằm trong R1/R2/R3 |
| **Ưu tiên** | **P1** (chỉ sau P0 toàn hệ) · diagram P2 |
| **Task NC** | **NC4-F (mới)**, file `src/games/r3-gap-filler/**`, dùng `_shared/PassageView` + `core/scoring/readingAnswer`; dữ liệu NC2-B |

### 3.7 L1 · Trap Detector

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Listening 35/40; bẫy đặc trưng: tự sửa, đổi kế hoạch, số nhiễu, đồng thuận 2 người, mốc thời gian, hướng bản đồ |
| **Vòng chơi lõi** | 1) **Preview** (30 s theo đề, máy thi): đọc câu hỏi. 2) **Dự đoán**: với ô completion chọn loại đáp án (5 s/ô); với MCQ, **mỗi phương án chọn 1 trong 3 câu nói tương ứng** (paraphrase dự đoán, 8 s/phương án, R6 D3). 3) Nghe (Training: tạm dừng/tua được ở L1–6; Exam: 1 lần). 4) Review 2' cuối (đúng thi máy). 5) Chấm + **tua lại đúng đoạn bẫy** (clip timestamp). 6) Gắn nhãn bẫy cho câu sai (nếu chưa tự nhận ra). 7) Mổ đề ≤ 2'. Phiên = 1 Part, 6–10' |
| **Quyết định mỗi lượt** | Dự đoán (được điểm ván khi đúng); trong lúc nghe: ghi nhanh hay chờ (bẫy tự sửa thưởng người chờ hết câu); ngân sách lỗi 5 ngọc/section quyết định mức "liều" ở câu MCQ nhiều đáp án |
| **Thang độ khó** | Ladder **giọng × tốc độ**: L1–3 RP 140 wpm, signpost hiện; L4–6 +Bắc Anh/Úc, 150–160 wpm, tua giới hạn; L7–8 Scotland/NZ, 170 wpm, không signpost, không tua; L9–10 180–190 wpm, 2 người nói chồng, Part 3 MCQ nhiều đáp án. Bẫy mới: `agreement_two_speakers`, `time_marker(originally/now/future)` thêm vào `ListeningTrap` |
| **Phản hồi E0–E3** | E0: câu sai → nút "nghe lại đoạn bẫy" (clip chính xác) + transcript đoạn đó + nhãn bẫy + "lần sau để ý: chờ hết câu khi nghe *sorry / actually*". E1: waveform chạy; ngọc vỡ nhẹ. E3: section ≤ 1 lỗi, bắt hết bẫy tự sửa |
| **Dữ liệu cần** | `ListeningEpisode{part, accent, wpm, segments[]{t0,t1,speaker,text}, questions[]{qtype, answer, accepted[], word_limit, trap_type, clip{t0,t1}, option_paraphrases?[3]}}` — **trường mới** `option_paraphrases`, trap mới. **≥ 90 episode** (mỗi Part ≥ 15 mới), ≥ 25% giọng không RP (Kokoro, Piper vùng UK, MeloTTS AU), WER ≤ 8% (NC2-C). Map: ≥ 10 episode có SVG bản đồ |
| **Chỉ số học** | Lỗi/đề theo mã bẫy; **tái xuất bẫy** (Trap Log); accuracy dự đoán; Elo MCQ-L, form, map; accent nào yếu |
| **Bố cục iPhone 390** | Trên: Part · đồng hồ preview/review · ngọc. Giữa: câu hỏi (cuộn), câu đang phát tự nổi bật (Training). Dưới: thanh player (play/pause, 0.9× chỉ Training L1–3, tua 5 s) cố định trên bàn phím. Exam: player khoá, chỉ thanh tiến độ |
| **Benchmark** | "Hai người cùng nói: phải có người thứ hai đồng ý mới chọn" (R6 D3, 96K view) [V qua Chrome, R6]; Prep.vn dàn dựng phòng thi ảo, nhưng độ chính xác AI tự công bố không thống nhất 95%/80% [S prepedu.com] |
| **Rủi ro / không làm** | Không ghi band (D10). Không chạy episode thiếu audio (PP-C1). Không đọc kịch bản thay nghe ở Exam |
| **Ưu tiên** | P0 (audio đủ, đã ở plan cũ) · P1 dự đoán paraphrase + bẫy mới + accent ladder |
| **Task NC** | NC4-C; dữ liệu NC2-C |

### 3.8 L2 · Dictation Ladder

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Listening 35/40 nhờ xử lý bottom-up: âm cuối, weak form, số, -s (lỗi chính tả mất điểm ở L1/X1); P (nghe được nhịp) |
| **Vòng chơi lõi** | 10 câu/phiên, mỗi câu 30–60 s: 1) Nghe (lượt phát giới hạn theo level). 2) Gõ (từ khoá → cụm → câu → đoạn 30 s theo bậc thang 4 cấp đã có; che 25/50/75/100% từ). 3) Chấm diff từng ký tự + phân loại lỗi (`final_consonant`, `weak_form`, `spelling`, `number`, `wrong_word` — đã có; thêm `plural_s`). 4) **Câu sai → chọn**: *Shadow* (nghe–nhại 2 lần, ghi âm tuỳ chọn) hoặc *Chép lại*. 5) Dictogloss (từ L5, 1 lần/phiên): nghe đoạn 2 lần → viết lại ý → so sánh |
| **Quyết định mỗi lượt** | **Cược lượt nghe**: gõ sau lượt 1 (cơ hội mastery cao) hay xin lượt 2/3 (an toàn, điểm ván thấp hơn); chọn Shadow hay Chép cho câu sai; leo tầng tốc độ ngay trong phiên (3 câu đúng liền → mở tầng nhanh hơn, có thể từ chối) |
| **Thang độ khó** | L1–3: 140 wpm, câu ≤ 10 từ, 3 lượt phát. L4–6: 160 wpm, giọng UK vùng/AU, 2 lượt. L7–8: 170–180 wpm, câu học thuật Part 4, 2 lượt, không tốc độ chậm. L9–10: 190 wpm, clip người thật (LibriSpeech/VOA/TED), 1 lượt. Lên cấp khi word accuracy ≥ 90% ở 3 phiên |
| **Phản hồi E0–E3** | E0: diff ký tự (thiếu = khung rỗng, thừa = gạch), nhãn lỗi tiếng Việt, phát lại đúng từ bị sai (cắt clip theo timestamp từ). E1: **chữ snap vào ô** khi gõ đúng (cảm giác typing game), không nháy đỏ khi gõ dở. E2: tia nhỏ theo từ. E3: câu tốc độ thật không lỗi ở lượt 1 |
| **Dữ liệu cần** | `DictationItem{text, audio{src, wordTimings[]}, wpm, accent, level, source, license}` **≥ 2.000 câu** có audio (L7–10 đủ), **≥ 3.000 clip người thật** (NC1-C); câu chia cấp 1–10 |
| **Chỉ số học** | WER trên audio tốc độ thật (theo tuần); lỗi -s/-ed/âm cuối giảm; lỗi chính tả trong X1; % câu sai đã shadow |
| **Bố cục iPhone 390** | Trên: tầng tốc độ · số lượt phát còn. Giữa: nút phát lớn (vùng trên), dòng gõ với ô theo số từ (che %). Dưới: bàn phím iOS; thanh công cụ trên bàn phím: *Phát lại* · *Nộp*. Sau chấm: diff + 2 nút *Shadow* / *Chép lại* |
| **Benchmark** | "Chép chính tả quá chán, thay bằng shadow câu sai" (R6 D1, 159K view) [V qua Chrome]; Alldit/Sublearn/Glossika: lộ từ sau 3 lần sai, gợi ý chữ đầu/số từ, "take a peek" [S github, sublearn, glossika]; Monkeytype: chỉ số **consistency** (hệ số biến thiên wpm) và màn kết quả có đồ thị [S monkeytype.com/about] → L2 hiện "độ đều" chính xác qua 10 câu, không chỉ trung bình |
| **Rủi ro / không làm** | Không chấm FSRS câu thiếu audio. Không làm dictation dài lê thê (> 10 câu/phiên). Không thưởng tốc độ gõ (thưởng nghe đúng) |
| **Ưu tiên** | P0 audio (plan cũ) · P1 shadow/chọn, cược lượt nghe, ladder · P2 dictogloss |
| **Task NC** | NC4-C; NC1-C; engine shadow `_shared/shadow` tạo ở NC4-C (dùng lại ở NC5-B/C) |

### 3.9 W1 · Essay Lab (Task 1 + Task 2 đầy đủ)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | TR "well-developed response, relevant extended and supported ideas"; GRA "**majority of sentences error-free**"; CC "cohesion well managed"; LR "skilful, precise" (R2 A2 [V PDF]) |
| **Vòng chơi lõi** | 1) Chọn đề (theo `weights.json` chủ đề + dạng yếu). 2) **Dự đoán dạng đề + số câu hỏi phải trả lời** (10 s, R2 B#9). 3) **Plan Gate 5'** (component chung với W2 Idea): lập trường + 2–3 luận điểm + ví dụ cụ thể mỗi luận điểm; Idea Bank gợi ý nếu bí (tối đa 2 ý). Chưa qua Gate thì ô viết khoá (Exam: Gate tuỳ chọn, tính vào giờ). 4) Viết 40' (Task 2) / 20' (Task 1); autosave 1,5 s; đếm từ; **Connector Diet** live (từ nối/100 từ, nhắc nhẹ khi > 6); Harper gạch chính tả (lazy). 5) **Tự dự đoán band 4 tiêu chí** (30 s, calibration). 6) Tạo gói chấm Claude (checklist descriptor, câu đánh số, chấm 2 lần trong gói) → dán JSON → zod parse. 7) **Feedback nấc 1**: chỉ gạch chân + mã lỗi + tiêu chí thấp nhất + đúng **1 trọng tâm sửa**. 8) **Rewrite round** (10–15'): chỉ sửa câu có cờ. 9) Nấc 2: hiện bản sửa + delta theo tiêu chí. 10) Lỗi lặp ≥ 2 → sinh/nuôi Boss N1; cụm hay → V1 |
| **Quyết định mỗi lượt** | Plan Gate: chọn 2–3 luận điểm nào (mạnh nhất có ví dụ thật) và ví dụ nào từ Idea Bank vs ví dụ của mình; **3 sao mục tiêu nhỏ** chọn trước khi viết (vd "0 cliché", "≥ 3 collocation đã rèn", "đủ 250 từ trước 35'"), mỗi sao chỉ tính khi đạt; Rewrite: chọn sửa câu nào trước trong giới hạn thời gian |
| **Thang độ khó** | Theo **fading** (Renkl & Atkinson [M]): L1–3 Plan Gate có khung mẫu + câu mở luận điểm gợi ý; L4–6 khung trống, Idea Bank 2 ý; L7–8 không gợi ý, đề 2 phần/dạng ghép; L9–10 đề trừu tượng ít gặp, Exam giờ thật, Gate tính trong 40'. Chế độ "nghiêm" (hiện cận dưới) do Bang bật |
| **Phản hồi E0–E3** | E0: % câu không lỗi hiển thị **to** (mục tiêu > 50% rồi > 70%); khoảng band đã hiệu chỉnh theo tiêu chí, nhãn "ước lượng" + ≥ 3 trích dẫn (NC-SR-10); câu `GEN-` tô vàng (Specificity). E1: thanh 4 tiêu chí đếm lên; sao mục tiêu bật. E3: delta Rewrite ≥ +0,5 ở 1 tiêu chí; % câu không lỗi lần đầu > 50% |
| **Dữ liệu cần** | Task 2 **≥ 60 đề** (5 dạng × 12), Task 1 **≥ 56** (NC2-D); Idea Bank **12 chủ đề × 10 ý** `{claim, mechanism, example{fact, source}, counter, collocations[5]}`; bài mẫu band 7/8/9 đã kiểm; checklist descriptor (lời mình); anchor ≥ 60 cho hiệu chỉnh (NC3-B); mã lỗi ≥ 40 (NC3-A); `cliches.json` |
| **Chỉ số học** | % câu không lỗi; lỗi hệ thống/1.000 từ; band TR/CC/LR/GRA hiệu chỉnh (khoảng); câu `GEN-`/bài (≤ 1); % luận điểm có ví dụ cụ thể (100%); calibration dự đoán − chấm (≤ 0,5); delta Rewrite |
| **Bố cục iPhone 390** | Viết dài trên iPhone là rủi ro (C7 = 2): ưu tiên **iPad/PC cho Task 2 đầy đủ**, iPhone dùng chế độ "bài ngắn" (Task 1 hoặc 2 thân bài). Trên: đồng hồ trung tính (chỉ đổi màu khi còn 10%) · đếm từ · Connector Diet chấm tròn. Giữa: đề gập được, ô viết full. Dưới: thanh trên bàn phím *Dàn ý* (mở lại Plan) · *Nộp*. Kết quả: thẻ 4 tiêu chí xếp dọc, tiêu chí thấp nhất ở đầu |
| **Benchmark** | Write & Improve: phản hồi 3 tầng bài → câu → từ, phản hồi từ **gián tiếp, nửa sửa** để người học tự sửa, và **im lặng khi không chắc** người viết định nói gì [S help.writeandimprove.com]; Lyster & Saito: prompt > recast [S, R3 §1]; ielts.international MAE 0,84 → 0,52 nhờ rubric chung + dẫn chứng trước điểm (R2 §D) [S]; "viết → feedback → viết lại CHÍNH bài đó" (R2 B#10) |
| **Rủi ro / không làm** | Không 1 con số band trơ trọi. Không "dán kết quả mẫu" ở production (W1-04 cũ). Chỉ bản chấm đầu tính band/XP. Không chế độ học thuộc bài mẫu (NC-SR-31) |
| **Ưu tiên** | **P0** (Plan Gate, chấm checklist + khoảng, feedback 2 nấc, % câu không lỗi) · P1 Rewrite delta, sao mục tiêu, Idea Bank · P2 dự đoán dạng đề |
| **Task NC** | NC4-D; NC3-A/B (chấm); NC2-D (đề, Idea Bank) |

### 3.10 W2 · Writing Sprints ("máy sprint" Writing)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Mỗi sprint nhắm **1 tiêu chí/1 cụm descriptor** (deliberate practice, Ericsson [M]) |
| **Vòng chơi lõi** | Chọn loại sprint (hoặc Hôm nay chọn theo tiêu chí yếu nhất) → 4–6 vòng × 45–180 s → **tự chấm checklist** (bài mẫu chỉ hiện **sau** tự chấm, W2-04 cũ) → **Notice-the-gap**: đánh dấu 3 khác biệt với mẫu → (tuỳ chọn) gói Claude gộp cả phiên → Recap. Phiên 5–10' |
| **Danh mục sprint** | Có sẵn: **Overview** (90/60 s, *mở sau N2*), **Idea/Plan** (3') , **Thesis** (60 s), **Cliché Surgery**, **Hedging & Cohesion**. Thêm: **Nâng câu** (câu band 6 + 1 trong 5 kỹ thuật R6 G1 được chỉ định: *If/Since/As*, *S+V, V-ing*, thu hẹp phạm vi, cụm thay từ đơn, *By + V-ing*; kiểm giữ nghĩa + đúng ngữ pháp + không cliché), **Specificity Ladder** (claim → cơ chế → ví dụ cụ thể/số liệu → nối lại, 4 nấc kéo thả rồi viết), **Nối không từ nối** (thay *Moreover/However* bằng reference/substitution), **Giám khảo** (đọc bài mẫu band 6/7/8 đã có điểm, tự chấm 4 tiêu chí + chọn 1 câu chặn trần → so với khoá; luyện "đọc rubric" MX-09), **Viết trôi** (5' viết liên tục chủ đề dễ, không chấm, chỉ đếm từ/phút; mạch trôi chảy) |
| **Quyết định mỗi lượt** | Nâng câu: chọn **vị trí** áp kỹ thuật (đầu/giữa câu) và có giữ nghĩa không; Specificity: chọn ví dụ cụ thể nhất trong 3 (1 cụ thể, 1 chung chung, 1 sai sự thật); Giám khảo: chọn câu nào là "cap reason"; Overview: chọn 2 xu hướng chính trong 4 |
| **Thang độ khó** | Thời lượng vòng giảm theo level (base → hard, đã có `baseDurationSec/hardDurationSec`); L1–4 có câu mẫu khung; L5–7 không khung; L8–10 nhiều ràng buộc cùng lúc (vd "nâng câu + 0 lỗi mạo từ") |
| **Phản hồi E0–E3** | E0: checklist từng mục ✓/✕ có giải thích; câu sau nâng hiện diff màu so với câu gốc; Giám khảo: lệch từng tiêu chí ±0,5 xanh, ±1 vàng, > 1 đào. E1: đồng hồ vòng (không đỏ nhấp nháy), combo pop + cao độ. E3: sprint tuần đạt 100% mục tiêu |
| **Dữ liệu cần** | Overview: biểu đồ OWID **≥ 56** (chung N2/W1). Thesis/Idea: đề Task 2 (chung W1). Nâng câu **≥ 300 câu band 6** `{sentence, technique, ref[2], why_vi}` (kênh C, tham khảo JFLEG NC-SA chỉ làm mẫu, không ship nguyên câu learner corpus). Specificity **≥ 150** bậc thang. Giám khảo **≥ 24 bài mẫu** band 5.5–8.5 có điểm theo tiêu chí + cap reason (anchor loại d, NC3-B). Cliché list (có) |
| **Chỉ số học** | Tỷ lệ đạt mục tiêu sprint; transfer sang W1 (vd câu `GEN-` giảm sau 2 tuần Specificity); Giám khảo: MAE tự chấm vs khoá (calibration); từ/phút Viết trôi |
| **Bố cục iPhone 390** | Trên: tên sprint · vòng 2/6 · đồng hồ vòng tròn. Giữa: đề/biểu đồ (thu gọn khi gõ) + ô gõ 3–6 dòng. Dưới: *Nộp vòng*. Tự chấm: checklist dạng toggle lớn |
| **Benchmark** | Brilliant: đặt người học vào bài toán trước khi giải thích, phản hồi khi lập luận còn "nóng", gỡ khung dần, đổi bề mặt để buộc chọn chiến lược [V brilliant.org/how-brilliant-teaches-math]; 5 kỹ thuật nâng câu của thí sinh Writing 8.0 (R6 G1) [V qua Chrome] |
| **Rủi ro / không làm** | Nâng câu dạy là **công cụ mở rộng ý**, không phải "nhồi cấu trúc" (phản biện R5). Không lưu bài mẫu cạnh checklist trước khi tự chấm |
| **Ưu tiên** | P1 (Nâng câu, Specificity, Giám khảo) · P2 Nối không từ nối, Viết trôi |
| **Task NC** | NC4-D; NC2-D, NC3-B (bài Giám khảo) |

### 3.11 S1 · Mock Examiner

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | FC "hesitation content-related, not to search for language"; LR "wide resource, precise"; GRA "majority error-free"; P proxy |
| **Vòng chơi lõi** | **Mock** (11–14'): P1 4–5' (4–6 câu, giám khảo TTS) → P2: cue card, **1' chuẩn bị** có ghi chú trên màn, nói tới 2' (thanh thời gian trung tính) → P3 4–5' (4–5 câu trừu tượng, có câu phản đề). Sau phiên (5–8'): 1) **Nghe lại bản ghi trước** (bắt buộc ≥ 1 câu, MX-07). 2) Transcript on-device, **sửa được**. 3) Số đo cục bộ: wpm, pause > 1 s phân loại **giữa cụm / giữa ý**, nói liền mạch, lặp từ, discourse marker. 4) Đánh dấu lỗi (mã `12` §5) → N1. 5) Gói chấm Claude FC/LR/GRA + P proxy → khoảng band. 6) **Nói lại ngay 1 câu** đã đánh dấu → điểm = delta. **Biến thể "Học từ mẫu"** = lớp Ngược S (§3.19) |
| **Quyết định mỗi lượt** | P2: chọn ý nào trong 1' chuẩn bị (trải nghiệm cụ thể hay chung chung — app thưởng cụ thể ở checklist); P3: chọn trục lái (tiền, gia đình, đa dạng, kích cỡ) để kéo dài; sau phiên: chọn câu nào nói lại (câu có nhiều pause giữa cụm nhất = delta lớn nhất) |
| **Thang độ khó** | L1–3: P1 + P2, câu quen, có khung PEEL hiện mờ. L4–6: đủ 3 Part, câu biến thể. L7–8: P3 có câu phản đề bắt buộc, không khung. L9–10: chủ đề lạ (từ `topic_trends` đang lên), câu hỏi dò thêm ở P2 |
| **Phản hồi E0–E3** | E0: transcript tô pause (chấm cam = giữa cụm, chấm xám = giữa ý); câu không lỗi viền bạc hà; khoảng band theo tiêu chí + "P là proxy, không phải band Pronunciation" (NC-SR-12); cảnh báo học thuộc khi trùng ≥ 60% n-gram với mẫu đã xem. E1: vòng sáng theo RMS khi nói. E3: Mock đầu tiên có pause giữa cụm/phút giảm ≥ 30% so với 4 tuần trước |
| **Dữ liệu cần** | Ngân hàng **P1 160 câu (40 chủ đề × 4), P2 60 cue card, P3 240 câu**, mỗi câu 3 cách hỏi (NC2-E); **audio giám khảo TTS ≈ 460 clip** + biến thể (Kokoro/Piper); câu trả lời mẫu **văn nói**; Idea Bank cho P3; hạ tầng NC5-A (Moonshine on-device, VAD, metrics) |
| **Chỉ số học** | Pause giữa cụm/phút; nói liền mạch trung vị; % câu không lỗi khi nói; tái xuất mã lỗi/10' nói; độ dài trả lời P1 (2–3 câu), P2 ≥ 1'45"; delta nói lại |
| **Bố cục iPhone 390** | Mock: màn tối giản kiểu phòng thi: avatar giám khảo (Lexi phiên bản calm) trên, câu hỏi chữ to (ẩn được), vòng ghi âm giữa, dưới: *Xong câu* (to). P2: ghi chú 1' dạng ô gõ nhanh/vẽ. Sau phiên: tab *Nghe lại* · *Transcript* · *Chấm* |
| **Benchmark** | Prep.vn Virtual Speaking Room: phòng thi mô phỏng + chế độ luyện/phòng thi; độ chính xác AI tự công bố không nhất quán [S prepedu.com]; Duolingo Max Video Call: nhân vật AI mở đầu bằng chủ đề vừa học, có transcript sau cuộc gọi [S blog.duolingo.com]; ELSA: phản hồi màu xanh/vàng/đỏ theo âm, bị chê lệch giọng Mỹ và chấm sai [S blog.elsaspeak.com, reviews] → S1 không chấm "nativeness" |
| **Rủi ro / không làm** | Không Web Speech mặc định (gửi âm thanh ra ngoài, NC-SR-20). Không điểm P dạng 0–100. Không lưu > 300 bản ghi; có nút xoá. Không chế độ học thuộc mẫu |
| **Ưu tiên** | P1 (sau NC-G4; Speaking là kỹ năng yếu nhất nhưng phụ thuộc hạ tầng NC5-A) |
| **Task NC** | NC5-B; NC5-A (hạ tầng); NC2-E (ngân hàng) |

### 3.12 S2 · 3-Second Rule (mạch trôi chảy Speaking)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | FC "speaks fluently with only very occasional repetition or self-correction", nói dài không gắng sức |
| **Vòng chơi lõi** | 3 loại vòng, phiên 5–8': **(a) Liền mạch**: câu hỏi P1/P3 hiện → bắt đầu nói ≤ 3 s → mục tiêu nói liền mạch 30/60/90 s (pause giữa cụm ≤ 1); 6–8 câu. **(b) 4/3/2 Replay**: cùng 1 chủ đề nói 3 lần, thời lượng 2' → 1'30" → 1' (rút gọn của 4/3/2 cho phiên ngắn) [Đề xuất], so wpm + pause giữa 3 lần. **(c) Commute Monologue 60"**: chỉ ghi âm, **không chấm**, dùng khi đi đường (màn khoá vẫn ghi). Tất cả: khung ý PEEL nói + 4 trục lái hiện mờ ở level thấp |
| **Quyết định mỗi lượt** | Chọn mục tiêu 30/60/90 s trước câu (cược: đạt 90 s được mastery fluency, fail thì vẫn được tính 30/60); chọn trục lái khi bí; ở 4/3/2: giữ nguyên ý hay thêm ý mới ở lần 2 |
| **Thang độ khó** | L1–3: P1 quen, mục tiêu 30 s, khung hiện. L4–6: 60 s, khung mờ. L7–8: P3 trừu tượng, 90 s, không khung. L9–10: chủ đề lạ + câu hỏi dò bất ngờ chen giữa |
| **Phản hồi E0–E3** | E0: thanh liền mạch đầy dần, đứt ở pause giữa cụm (hiện vị trí); 4/3/2: 3 cột wpm/pause cạnh nhau. E1: ⚡ khi bắt đầu < 3 s; vòng sáng RMS. E3: kỷ lục nói liền mạch cá nhân (tối đa 1 lần/tuần) |
| **Dữ liệu cần** | Câu P1/P3 (chung S1) + **≥ 120 chủ đề monologue** ngắn cho Commute/4/3/2 (NC2-E); khung PEEL + 4 trục lái (`11` §6); VAD on-device (NC5-A) — **không cần ASR** cho vòng (a)(c): chỉ VAD + năng lượng, nên chạy được trước khi ASR iPhone ổn |
| **Chỉ số học** | Nói liền mạch trung vị; độ trễ bắt đầu nói; pause giữa cụm/phút; ở 4/3/2: delta wpm lần 1 → 3 |
| **Bố cục iPhone 390** | Câu hỏi chữ to giữa trên; vòng đếm 3 s → vòng ghi âm lớn giữa màn; thanh liền mạch ngang dưới vòng; dưới cùng: *Câu tiếp*. Commute: chế độ màn tối, 1 nút lớn |
| **Benchmark** | 4/3/2 (Maurice 1983, Nation 1989): tốc độ nói tăng, ngập ngừng giảm từ lần 1 sang lần 3; lợi ích chủ yếu ở fluency, không ở accuracy [S, nguồn thứ cấp, americanenglish.state.gov, UCL LTR 2021] → S2 chỉ thưởng fluency, accuracy để S1/N1 |
| **Rủi ro / không làm** | Không thưởng tốc độ bắt đầu nói đơn thuần (thưởng liền mạch). Không chấm Commute. Không gửi audio ra ngoài |
| **Ưu tiên** | **P1, làm trước S1** (chỉ cần VAD; plan cũ `01-GAME` §6.3 cũng đề nghị S2 trước) |
| **Task NC** | NC5-C; NC5-A (VAD) |

### 3.13 X1 · Exam Room (hạ tầng đo + Band Gate)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Đo thật L/R ≥ 35/40 hai mock liên tiếp; W/S cận dưới ≥ 7.5, cận trên ≥ 8.0 (`14` §3 G-D) |
| **Vòng chơi lõi** | 1) **Dự đoán band** từng kỹ năng (30 s). 2) Pre-Exam Unload tuỳ chọn 3' (viết lo lắng, không lưu nội dung nếu Bang chọn). 3) Listening ~30' (4 Part, nghe 1 lần, **2' soát cuối**, không thời gian chép) → Reading 60' (3 passage, highlight + ghi chú như thi máy) → (tuỳ chọn) Writing 60' → Speaking qua S1 mock. Không tạm dừng; thoát = huỷ lượt tính band. 4) Báo cáo **ngân sách lỗi** theo mã bẫy/dạng câu → **Mổ đề** bắt buộc → sinh nhiệm vụ tuần sau (đưa vào Hôm nay). 5) Cập nhật band trajectory + calibration |
| **Quyết định mỗi lượt** | Như thi thật: phân bổ thời gian giữa passage, đánh dấu câu xem lại, thứ tự Part 3 trước khi nghe (R6 D3) — mode này cố ý **không có** cơ chế game thêm |
| **Thang độ khó** | Không thích ứng: độ khó đề thật. Bộ mock chia theo Band Gate (6.5/7.0/7.5/8.0) chỉ để chọn bộ, không đổi giao diện |
| **Phản hồi E0–E3** | E0: raw/40 + band **khoảng** + "sát ngưỡng" khi cách ≤ 1 câu (`12` §7); ngân sách lỗi còn bao nhiêu ngọc. E1: đếm số. E3: **qua Band Gate** (milestone animation, 1 lần) |
| **Dữ liệu cần** | **8 bộ L/R + 4 W + 4 S dành riêng** (NC2-F; mức max 20/10/10, `10c` §4), 0 item dùng chung pool luyện; gói riêng Cambridge (`10b`) nhập được làm mock cá nhân; bảng quy đổi (NC3-C) |
| **Chỉ số học** | Band trajectory (độ dốc 4 tuần); calibration (≤ 0,5); lỗi theo mã/dạng; lỗi bất cẩn/đề (< 1) |
| **Bố cục iPhone 390** | **Khuyến nghị PC/iPad cho mock đầy đủ** (giống thi máy). Trên iPhone: chỉ Listening mock (đủ được) + Reading theo tab *Bài/Câu hỏi* như R1. Báo cáo sau mock tối ưu iPhone |
| **Benchmark** | Familiarisation test thi máy: có highlight + ghi chú; khác thi thật ở chỗ có Ctrl-F và không lưu đáp án khi đổi dạng câu [S IDP] → X1 cấm tìm kiếm, lưu đáp án liên tục; Magoosh Score Predictor đưa khoảng dự đoán [S ielts.magoosh.com]; thi thử bấm giờ 1 lần/đề (R2 B#1) |
| **Rủi ro / không làm** | Không retry tính band. Không đổi level. Không XP (chỉ band, B7 cũ). Không đồng hồ đỏ nhấp nháy |
| **Ưu tiên** | P1 (Listening/Reading mock) · P2 W/S trong X1, Pre-Exam Unload |
| **Task NC** | NC4-B/C (khung section dùng chung) + **X1 cần 1 task riêng**: đề xuất gắn vào NC2-F (dữ liệu) + NC6-B (band estimator); code X1 chưa có chủ trong `02` → xem §5 |

### 3.14 N1 · Error Boss (diệt lỗi hệ thống)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | GRA band 8 W/S: "**non-systematic errors**", "majority error-free" — ranh giới 7 → 8 (`01` L4) |
| **Sinh Boss** | Mã lỗi xuất hiện ≥ 2 lần trong 1 bài **hoặc** trong ≥ 2 bài liên tiếp (W1, W2, S1, S2 transcript, N3 diff) → Boss (`12` §5). Ngày đầu chưa có bài: **"Boss mồi"** từ bài chẩn đoán 15 câu (mạo từ, thì, -s, SVA, WF, COL) để có Boss trước khi viết bài đầu [Đề xuất]. Tối đa **5 Boss sống** cùng lúc (chống quá tải); Boss thứ 6 vào hàng chờ |
| **Vòng chơi lõi** | Đấu trường (phiên 5–8'): chọn 1 Boss → **3 hiệp**: H1 *Nhận diện* (6 câu, chạm lỗi trong câu, ≤ 10 s) → H2 *Sửa có gợi ý* (5 câu cloze/chọn, ≤ 15 s) → H3 *Tự viết lại* (3 câu **chính câu sai của mình**, ≤ 40 s/câu, chấm bằng quy tắc + Harper; câu mơ hồ → gói Claude tuần). Mỗi câu đúng trừ máu. Hết máu ≠ chết: Boss chuyển "**choáng**". **Boss chỉ chết khi mã lỗi không tái xuất trong 3 bài output liên tiếp** (mastery thật, không phải trong phiên). Tái xuất → Boss hồi 50% máu |
| **Quyết định mỗi lượt** | Chọn Boss nào đánh (máu × tần suất × tiêu chí kéo band); trước H3 chọn **vũ khí** = 1 quy tắc trong 2–3 quy tắc ngắn (vd "danh từ đếm được số ít cần a/an/the") — chọn đúng quy tắc cho câu được thêm sát thương; dùng "Bùa" (plan cũ §6.2) gắn điều kiện ngôn ngữ |
| **Thang độ khó** | Theo bậc thẻ FSRS của mã lỗi: bậc 1 câu mồi ngắn; bậc 2 câu của chính mình; bậc 3 câu dài nhiều mệnh đề; bậc 4 "**Boss hỗn hợp**" trộn 2 mã dễ nhầm (`ART-the-generic` ↔ `ART-zero-countable`) — interleave chỉ cặp dễ nhầm |
| **Phản hồi E0–E3** | E0: lỗi tô + mã + quy tắc 1 dòng tiếng Việt + câu sửa (sau lượt tự sửa, nấc 2). E1: thanh máu tụt, Boss rung nhẹ (không rung màn hình). E2: Boss là sinh vật pastel theo nhóm lỗi (mạo từ = "Mèo Mạo Từ"…), thở nhẹ. E3: **Boss chết** (chỉ khi qua 3 bài): lễ hội + thẻ "chiến tích" trong bộ sưu tập + Tổng kết tuần nêu tên |
| **Dữ liệu cần** | Hệ mã lỗi **≥ 40 mã** (NC3-A) mỗi mã `{code, rule_vi(≤ 20 từ), examples_wrong_right[], confusable_with[]}`; **≥ 20 câu mồi/mã** (≥ 800 tổng; Tatoeba + kênh C, kiểm LanguageTool + model khác hãng); câu sai của chính Bang (kênh F, chỉ cục bộ); Boss = thẻ FSRS cấp lỗi (`18` §2) |
| **Chỉ số học** | **Tái xuất mã lỗi/1.000 từ** (W) và /10' nói (S); số Boss sống/đã hạ; thời gian trung vị Boss sinh → chết; % câu không lỗi W1 (gián tiếp) |
| **Bố cục iPhone 390** | Sảnh: lưới 5 ô Boss (máu, mã, lần gặp gần nhất). Trận: Boss nhỏ góc trên + thanh máu; câu giữa; dưới: lựa chọn/ô gõ + chip quy tắc (vũ khí). Hồ sơ Boss: lịch sử câu sai (cục bộ) |
| **Benchmark** | Error log của người đạt 9.0 [V, R3]; corrective feedback có hiệu ứng duy trì (Li 2010) [S]; mastery learning ~0,52 SD [S, R3]; Slay the Spire: Elite gây hại trước mắt nhưng cho phần thưởng lâu dài [S saschb2b design-tensions] → Boss khó hơn drill thường nhưng là nguồn mastery lớn nhất |
| **Rủi ro / không làm** | Không giết Boss bằng drill trong phiên (chỉ bằng output thật). Không gửi câu cá nhân ra ngoài trừ khi Bang dán vào Claude. Không quá 5 Boss sống |
| **Ưu tiên** | **P0** (mode mới quan trọng nhất cho GRA) |
| **Task NC** | NC4-D (`src/games/n1-error-boss/**`); NC3-A (mã lỗi, Harper); E2E cổng NC-G4: lỗi W1 → Boss → drill → hạ sau 3 bài |

### 3.15 N2 · Overview Forge (Writing Task 1)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Task 1 TA band 7–8: "clear overview of main trends", "**key features skilfully selected**", số liệu gom nhóm; Task 1 = 1/3 điểm Writing, trước đây không có mode (`01` L3) |
| **Vòng chơi lõi** | Mỗi đề 6–10': 1) **Đọc biểu đồ** 20 s: chạm trục, đơn vị, khoảng thời gian (3 câu hỏi nhanh). 2) **Gom nhóm**: kéo các series/hạng mục vào 2–3 nhóm (tăng / giảm / ổn định; lớn / nhỏ) — 60 s. 3) **Xếp hạng 3 điểm chính** trong 5–6 ứng viên (có 2 nhiễu: chi tiết vụn, số liệu đúng nhưng phụ) — 45 s. 4) **Viết overview 2 câu** (không số liệu cụ thể) — 90 s. 5) So với overview tham chiếu + checklist (có xu hướng chính? có so sánh? không số?). 6) **Fading**: bài mẫu đủ → mẫu đục lỗ → tự viết đoạn thân 1 (chỉ ở L ≥ 5). Process/map: thay bước 2 bằng **xếp thứ tự bước** / **đánh dấu thay đổi**, kèm từ theo ngành |
| **Quyết định mỗi lượt** | Cách gom nhóm (có nhiều cách hợp lý, chấm theo `groups[]` chấp nhận được); chọn 3 điểm chính nào (đánh đổi: điểm nổi bật nhất vs điểm cần cho so sánh); chọn động từ/cụm mô tả xu hướng phù hợp độ lớn (*surge* vs *edge up*) |
| **Thang độ khó** | L1–3: line/bar 1–2 series, mẫu đầy đủ trước. L4–6: pie/table/mixed, mẫu đục lỗ. L7–8: process/map, 4+ series, không mẫu. L9–10: mixed 2 biểu đồ, giờ thật 20' cho cả bài (chuyển sang W1 Task 1) |
| **Phản hồi E0–E3** | E0: nhóm đúng ghép màu; điểm nhiễu hiện vì sao "không phải key feature"; overview: 3 ô checklist ✓/✕ + overview tham chiếu. E1: số liệu "rơi" vào nhóm (snap). E2: biểu đồ vẽ dần. E3: overview đạt 3/3 lần đầu ở dạng mới |
| **Dữ liệu cần** | Mỗi đề (`11` §4): `data(OWID), chart_spec, key_features[3–5], groups[] (≥ 1 cách gom hợp lệ, tốt nhất 2), distractor_features[2], overview_reference(2 câu), model_band7, model_band8, cloze_template, sector_vocab[]` — **≥ 56 đề (7 dạng × 8)**, mức max 140 (NC2-D); SVG process/map tự vẽ |
| **Chỉ số học** | Tỷ lệ overview đạt 3/3; accuracy chọn key feature; band TA hiệu chỉnh ở W1 Task 1; thời gian overview → mở W2 Overview Sprint khi ≥ 80% đạt |
| **Bố cục iPhone 390** | Biểu đồ trên (chạm để phóng), kho thẻ series dưới (kéo vào 2–3 rổ nhóm ngang giữa màn). Bước xếp hạng: danh sách kéo thả dọc. Bước viết: biểu đồ thu nhỏ dính trên + ô gõ |
| **Benchmark** | Vũ Quang Hiếu: gom nhóm, overview xếp hạng xu hướng [V, R3 §B]; worked example → fading (Renkl & Atkinson) [M, R3]; Brilliant: hỗ trợ nặng khi ý mới, rút dần khi luyện độc lập [V brilliant.org] |
| **Rủi ro / không làm** | Không chép biểu đồ đề thật. Không chấm "đúng duy nhất" khi gom nhóm có nhiều cách hợp lệ (bài học Koster: chấp nhận lời giải hợp lệ) |
| **Ưu tiên** | **P0** |
| **Task NC** | NC4-D (`src/games/n2-overview-forge/**`); dùng `_shared/ChartRenderer`; NC2-D |

### 3.16 N3 · Xưởng Tái tạo (Học ngược Writing + Dịch ngược)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | LR "precise", collocation; GRA; "khoảng cách diễn đạt band 6 ↔ 8 mới là thứ cần học" (R6 §C.3) |
| **Đường A · Tái tạo từ khoá** (cùng ngày, 10–15') | 1) Đọc đoạn mẫu band 8–9 (100–250 từ) 2'. 2) Tóm mỗi đoạn/câu thành **3–5 từ khoá** (app gợi ý ở L thấp). 3) **Gấp mẫu**, viết lại từ từ khoá 5–8'. 4) **Diff màu**: khớp / khác nhưng ổn / thiếu cụm hay. 5) Chọn ≤ 5 cụm hay hơn → thẻ V1. 6) (tuỳ chọn) viết lại lần 2 |
| **Đường B · Dịch ngược** (2 phiên) | Phiên 1 (5'): dịch đoạn mẫu sang tiếng Việt (gõ hoặc đọc bản Việt tham chiếu ở L thấp). **24–72 h sau** (app lên lịch, hiện ở Hôm nay): dịch bản Việt của mình **ngược sang tiếng Anh** (8') → diff với bản gốc → collocation khác biệt thành thẻ |
| **Quyết định mỗi lượt** | Chọn từ khoá nào giữ (ít từ khoá = khó hơn, cơ hội mastery lớn hơn); khi diff: đánh dấu khác biệt nào là "tốt ngang" vs "kém hơn" (self-assessment, so với nhận định của tham chiếu → calibration); chọn cụm nào thu hoạch (giới hạn 5 → phải ưu tiên) |
| **Thang độ khó** | L1–3: đoạn 100 từ, từ khoá gợi ý, Việt tham chiếu có sẵn. L4–6: 150 từ, tự chọn từ khoá. L7–8: 200–250 từ, độ trễ 72 h. L9–10: cả bài Task 2, chỉ 1 từ khoá/câu |
| **Phản hồi E0–E3** | E0: diff 3 màu theo cụm (không theo từ đơn), cụm hay hơn có nhãn loại (collocation / cấu trúc / reference). E1: chữ hiện dần khi mở mẫu. E3: điểm khớp collocation tăng ≥ 20% so với lần trước cùng đoạn |
| **Dữ liệu cần** | **≥ 120 đoạn mẫu** band 8–9 `{text, task_type, keywords_suggest[], vi_reference, highlight_chunks[]{span, type}}` (bài mẫu NC2-D đã kiểm khác hãng + câu trả lời Speaking mẫu NC2-E cho biến thể nói); lịch trễ 24–72 h dùng scheduler FSRS |
| **Chỉ số học** | Độ khớp n-gram/collocation với gốc sau 24–72 h; số cụm thu hoạch được **dùng lại đúng** trong W1 sau 7 ngày (transfer); delta lần 1 → lần 2 |
| **Bố cục iPhone 390** | Đường A: bước 1 đoạn mẫu full; bước 3 từ khoá thành chip dính trên + ô gõ; diff: 2 khối xếp dọc (mình / mẫu) cuộn đồng bộ, chạm cụm để thu hoạch |
| **Benchmark** | Học ngược Writing (R6 §C, 178K view) [V qua Chrome]; Lampariello bidirectional translation [S, R3 N3]; generation + noticing [S/M] |
| **Rủi ro / không làm** | Không biến thành học thuộc bài mẫu: không chấm "giống nguyên văn" là tốt nhất; chấm **cụm hay được dùng lại ở bài khác** (NC-SR-31) |
| **Ưu tiên** | P1 (Đường A trước, B sau) |
| **Task NC** | NC4-E (`src/games/n3-back-translation/**`, đổi tên hiển thị); NC2-D |

### 3.17 N4 · Vườn input (input dài theo gu)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Nền từ vựng 8–9k word family + tốc độ hiểu (đọc/nghe 35/40 cần đọc nhanh, nghe không dịch); mạch input có nghĩa đang thiếu (`01` L10) |
| **Vòng chơi lõi** | Chọn nguồn theo gu + **độ phủ ước tính** (Known-Word Meter: ≥ 95% Trôi, 70–80% Đào). **Trôi** (10–20'): đọc/nghe không dừng, cuối bài 3 câu hiểu ý (kiểu Duolingo Stories: hỏi về ý/cảm xúc, không dịch); đo wpm. **Đào** (10–15'): dừng tra **≤ 5 từ/cụm** → bảng nghĩa Anh dễ + Việt + ví dụ → **đọc/nghe lại lần 2** → thẻ V1 có link về đoạn gốc. **Phiên nguồn**: 1 nguồn lặp 4–5 lần trong 5–6 ngày (R6 H1). **Second-encounter capture**: từ tra lần đầu chỉ vào "hạt giống"; gặp lần 2 ở bất kỳ input nào mới thành thẻ |
| **Quyết định mỗi lượt** | Chọn Trôi hay Đào cho nguồn; chọn 5 từ nào đáng đào (giới hạn = ưu tiên); chọn nghe lại đoạn hay đi tiếp; chọn tiếp tục Phiên nguồn hay đổi nguồn |
| **Thang độ khó** | Không theo level cứng: theo **độ phủ** đo bằng lexicon v2 × FSRS known-words. Gợi ý: G-A nguồn VOA/graded; G-B eLife digest, TED ngắn; G-C The Conversation, TED Part 4; G-D bài dài không transcript (nghe) |
| **Phản hồi E0–E3** | E0: câu hiểu ý có đáp án + đoạn bằng chứng; Known-Word Meter cập nhật. E1: cây trong vườn lớn theo phút input. E2: lá rơi nhẹ. E3: mốc 1.000/3.000/5.000/8.000 từ đã biết; Phiên nguồn hoàn thành 5/5 |
| **Dữ liệu cần** | **≥ 300 nguồn** có transcript + license từng file: VOA (PD, loại AP/Reuters/AFP), TED clip nguyên văn (CC BY-NC-ND, không sửa), eLife/PLOS digest (CC BY), The Conversation nguyên bài (CC BY-ND), LibriVox (PD) (NC1-C, NC2-B/C, `10` §2); mỗi nguồn `{type, text, audio?, wordTimings?, topic, coverage_by_band, license, attribution}`; 3 câu hiểu ý/nguồn (kênh C); gói riêng (`10b`) cho nguồn cá nhân |
| **Chỉ số học** | Giờ input/tuần (mạch input ≥ 15%); số từ đã biết (ước tính); wpm ở độ hiểu ≥ 80%; tỷ lệ thẻ Second-encounter bị "leech"/xoá (thấp = chọn từ tốt) |
| **Bố cục iPhone 390** | Vườn: danh sách nguồn dạng thẻ (gu, phút, độ phủ %). Đọc: chữ 18 pt, chạm từ = tra (sheet dưới), nút *Đào* đếm 0/5. Nghe: transcript cuộn theo timestamp, player dưới |
| **Benchmark** | Extensive reading cho người lớn ≈ 0,70 (Jeon & Day 2016) [S, R3]; 98% coverage [M]; Duolingo Stories: truyện ngắn có lồng câu hỏi hiểu, cuối bài ghép từ mới đã gặp [S 9to5mac, blog.duolingo]; "hiểu 70–80%, nghe lại lần 2, lặp 5–6 ngày" (R6 H1) [V qua Chrome] |
| **Rủi ro / không làm** | Không ép nội dung học thuật (input giải trí vẫn tính, R6 D1). Không sửa/cắt nguồn ND. Không biến thành đọc lại thụ động: luôn có câu hiểu hoặc đào |
| **Ưu tiên** | P1 |
| **Task NC** | NC4-E (`src/games/n4-input-garden/**`); NC1-C, NC2-B/C |

### 3.18 N5 · Prosody Lab (âm cuối · trọng âm · nhịp)

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | P band 8: "sustains appropriate rhythm", "flexible use of stress and intonation", "easily understood throughout"; lỗi Việt: âm cuối, cụm phụ âm, -s/-ed, giọng đều (R2 §C) |
| **Vòng chơi lõi** | 4 track, phiên 5–8': **(1) Nhận diện** (gộp "Ending Sound Sniper"): nghe 1 từ (≥ 4 giọng, HVPT) → chọn *rice/rise*, *walk/walked* — 10 cặp × 4 s. **(2) Sản xuất**: nói từ mục tiêu → ASR on-device có nhận đúng không (proxy) — 8 từ. **(3) Stress Tap**: chạm âm tiết mang trọng âm của từ học thuật (*eCOnomy / ecoNOMic*) — 10 từ × 3 s. **(4) Shadow có vạch ngắt cụm**: câu có `/` ngắt cụm + chữ nhấn in đậm → nghe → nhại 2 lần → so nhịp (năng lượng + độ dài âm tiết) |
| **Quyết định mỗi lượt** | Track 1–2: nhận diện trước, sản xuất sau — chỉ mở sản xuất cặp đã nhận diện ≥ 85% (người chơi chọn mở sớm thì không tính mastery); Track 4: chọn tốc độ shadow (0,8× / 1×) và số lần nghe trước khi nhại |
| **Thang độ khó** | L1–3: âm cuối /t d k/, 2 giọng, từ đơn. L4–6: cụm /st kt ks nd/, -s/-ed, 4 giọng. L7–8: /θ ð ʃ ʒ tʃ dʒ/ trong câu, Stress Tap từ đa âm tiết. L9–10: shadow câu Part 3 dài, nhịp stress-timed, nối âm |
| **Phản hồi E0–E3** | E0: **nhãn 3 mức** (đúng / gần / chưa) theo từ, không điểm 0–100; heatmap câu theo từ; "proxy, không phải band" (NC-SR-12). E1: sóng âm 2 lớp (mẫu/mình) chồng nhau. E3: cặp âm cuối khó nhất đạt ≥ 90% nhận diện ở thăm dò trễ |
| **Dữ liệu cần** | Danh sách minimal pair cho lỗi người Việt từ L2-ARCTIC (CC BY-NC, chỉ dẫn xuất danh sách) **≥ 120 cặp × ≥ 4 giọng ≈ 960 clip** (Kokoro/Piper/MeloTTS + Lingua Libre CC0); Stress **≥ 500 từ học thuật** (CMUdict/ipa-dict); shadow **≥ 300 câu** có vạch ngắt cụm + chữ nhấn (NC1-C, NC2-E); Moonshine on-device (NC5-A) |
| **Chỉ số học** | Accuracy nhận diện theo cặp (thăm dò trễ); % câu ASR nhận đúng (proxy); **tỷ lệ rơi âm cuối trong transcript S1** (transfer) |
| **Bố cục iPhone 390** | Track 1: 2 nút lớn (2 từ) giữa màn, nút nghe trên. Track 3: từ chia ô âm tiết to, chạm. Track 4: câu có vạch ngắt, sóng âm 2 lớp dưới, nút ghi âm lớn |
| **Benchmark** | ELSA: phản hồi tầng câu → từ → âm, màu xanh/vàng/đỏ, cho thử không giới hạn; bị chê thiên giọng Mỹ và chấm sai [S blog.elsaspeak.com, reviews]; app shadowing iOS: so sóng âm mẫu/mình, lặp đoạn, A/B [S App Store listings]; shadowing **sau khi đã hiểu** mới hiệu quả (Hamada) [S, R3] |
| **Rủi ro / không làm** | Không chấm "giọng bản xứ". Không wav2vec2 (240 MB) trước khi pha 1 chứng minh giá trị (`16` §4 pha 2). Không yêu cầu mic ở track 1, 3 (chạy được khi chưa có ASR) |
| **Ưu tiên** | P1 (track 1, 3 làm được sớm, không cần mic) · track 2, 4 sau NC5-A |
| **Task NC** | NC5-C (`src/games/n5-prosody-lab/**`); NC5-A; dữ liệu NC1-C |

### 3.19 Lớp "Ngược" (thay N6 Học ngược) · đặc tả chung + 5 biến thể

| Mục | Nội dung |
|---|---|
| **Mục tiêu band 8** | Biến "biết" thành "dùng được"; R6 §C: "10 đề kiểu này học được nhiều hơn cày 30 đề" — đi qua **chữa kỹ hơn làm nhiều** (R5) |
| **Cách vào** | Công tắc **"Ngược"** trên thẻ mode chủ ở Arcade, hoặc nút "Học ngược đề này" ở màn kết quả (đề vừa làm, kể cả gói riêng Cambridge). Một bài làm **xuôi rồi mới ngược** không tính lại band/Elo |
| **L · Nghe ngược** (trong L1, 12–15') | 1) Mở transcript, tra từ lạ (≤ 8). 2) Đọc to, chạm đánh dấu chỗ nối âm/nuốt âm (app gợi ý 3 chỗ). 3) Nghe có transcript. 4) Tắt transcript nghe lại tới khi nhận ra từng cụm (đếm số lần). 5) **Cuối cùng mới làm câu hỏi**. Xuất: thẻ `ltrap_replay`, câu shadow cho L2 |
| **R · Đọc ngược** (trong R1/R2/R3, 10–15') | Hiện đáp án trước. Mỗi câu 3 việc: chỉ câu chứa thông tin → **nối từng cặp paraphrase** đề ↔ bài → chọn lý do vì sao phương án còn lại sai. Xuất: cặp paraphrase → **V3 Ao cặp**; pattern bẫy → Trap Log |
| **W · Viết ngược** | = **N3 Đường A** (không nhân đôi) |
| **S · Học từ mẫu** (trong S1, 8–10') | Nghe/đọc câu trả lời mẫu band 8 (văn nói) → lọc **3 cụm** + cách triển khai ý → ẩn mẫu, trả lời bằng trải nghiệm của mình **có dùng 3 cụm** → ghi âm, nghe lại → **câu hỏi khác, dùng lại cụm** (Phrase Harvest). Cảnh báo n-gram ≥ 60% = học thuộc |
| **Quyết định** | Chọn cụm nào thu hoạch (giới hạn 3–5); chọn cặp paraphrase nào đáng lưu; số lần nghe lại trước khi làm câu hỏi |
| **Thang độ khó** | Không có level riêng: dùng level của mode chủ; mức hỗ trợ giảm dần (gợi ý nối âm/cặp paraphrase từ L1–4, tắt từ L7) |
| **Phản hồi E0–E3** | E0: cặp paraphrase nối đúng → đường nối xanh; S: cụm dùng lại được đánh dấu trong transcript. E3: cụm thu hoạch được dùng lại đúng ≥ 3 chủ đề |
| **Dữ liệu cần** | Không cần dữ liệu riêng: dùng `evidence_span`, `paraphrase_pairs`, `segments[]`, câu trả lời mẫu S (NC2-B/C/E) + gói riêng |
| **Chỉ số học** | Số cặp/cụm thu hoạch **được dùng lại đúng sau 7 ngày**; accuracy câu hỏi làm cuối (L) so với làm xuôi |
| **Bố cục iPhone 390** | Dùng bố cục mode chủ + thanh bước ngang 5 nấc ở trên (L) / 3 nấc (R) / 4 nấc (S) |
| **Benchmark** | R6 §C (178K view, 1,6K chia sẻ) [V qua Chrome]; worked example + retrieval + noticing (R3) [S/M] |
| **Rủi ro / không làm** | Không tách mode riêng (trùng UI). Không coi làm ngược là bằng chứng band |
| **Ưu tiên** | P1 R-ngược (giá trị cao nhất) · P1 L-ngược · P1 S-ngược (sau NC5-B) |
| **Task NC** | Engine chung `src/games/_shared/reverse/**` **do NC4-B tạo** (R là biến thể đầu tiên); NC4-C gắn L; NC5-B gắn S; W = NC4-E (N3) |

### 3.20 Lớp dùng chung (component, không phải mode)

| Lớp | Dùng ở | Đặc tả ngắn | Task tạo |
|---|---|---|---|
| **Mổ đề** (`PostMortem`) | L1, R1, R2, R3, X1 | ≤ 2': mỗi câu **sai và câu đúng-không-chắc** (đã cược "Thử" hoặc *lucky*) gắn 1 nhãn: *hiểu được · ăn may · bị bẫy · mất tập trung · thiếu từ*; thống kê tuần → nhiệm vụ tuần sau (R5 MX-01) | NC4-B |
| **Trap Log** | L1, R1, R2, R3 | Mỗi lỗi có mã bẫy → thẻ FSRS loại bẫy; Hôm nay đề xuất khi tái xuất | NC4-B/C |
| **Ngân sách lỗi** (5 ngọc) | L1, R1, R2, R3, X1 | 35/40 = ≤ 5 lỗi; mất ngọc âm nhẹ, không còi phạt | NC4-B |
| **Thang thời gian 3 nấc** | R1, R2, R3, L1 | không giờ → ×1,5 → thật; mở nấc khi ≥ 80% | NC4-B |
| **PlanGate** | W1, W2 Idea | Lập trường + 2–3 luận điểm + ví dụ; Idea Bank | NC4-D |
| **Connector Diet** | W1, W2 | Từ nối/100 từ live, nhắc > 6 | NC4-D |
| **Shadow engine** | L2, N5, S1 | Nghe → nhại → ghi âm tuỳ chọn → so nhịp | NC4-C |
| **Thu hoạch** | mọi bài L/R, N3, N4 | ≤ 5 cụm/bài → hạt giống; Second-encounter → thẻ | NC4-A |
| **Calibration** (dự đoán trước) | W1, S1, X1, V1 cược | Dự đoán → so → điểm calibration | NC6-A |

---

## 4. Hệ thống xuyên game

### 4.1 Daily Run ngày ("Chuyến hôm nay")

> Tên trong UI là **"Chuyến hôm nay"** để không trùng với mode V1 *Daily Run*. V1 luôn là chặng 1 của chuyến.
> Cấu trúc học từ Slay the Spire (bản đồ nhánh, mỗi nút một loại rủi ro/phần thưởng [S Game Developer]) và Elevate (chọn trọng tâm ngày, 3–5 bài, cá nhân hoá theo kỹ năng cần nhất [S App Store Elevate]).

| Chặng | Loại nút (kiểu StS) | Nội dung | Thời lượng | Mạch |
|---|---|---|---|---|
| 1 | **Khởi động** | V1 ván chuẩn (thẻ đến hạn + ≤ 15 mới theo khối chủ đề) + 1 hiệp Boss N1 | 5–20' (theo số thẻ đến hạn) | Học ngôn ngữ |
| 2 | **Ngã ba Làm sâu**: *Thường* (drill tiêu chí yếu nhất, 10–15') hoặc *Elite* (bài lớn: W1 / S1 mock / section L-R giờ thật, 25–40', nguồn mastery lớn nhất) | Theo §4.2 | 10–40' | Output hoặc Input |
| 3 | **Làm sâu 2** (tuỳ thời gian) | Kỹ năng còn lại theo thang ưu tiên (L/R nếu chặng 2 là W/S, và ngược lại) + lớp Ngược nếu vừa làm đề | 15–30' | Input + học ngôn ngữ |
| 4 | **Lửa trại** | N4 Trôi/Đào hoặc S2 Commute | 10–30' | Input / Trôi chảy |
| ★ | **Câu đố hôm nay** | V3 Daily Paraphrase (bất kỳ lúc nào trong ngày) | 1–1,5' | Output ngắn |
| ♛ | **Boss tuần** (Chủ nhật) | Tổng kết tuần 5' + ≥ 20 item thăm dò trễ + Boss N1 lớn nhất | 10–15' | – |

- Sau mỗi chặng có màn "**Bạn có thể dừng ở đây ✓**" (điểm dừng tự nhiên, R3 §4). Streak đã giữ từ chặng 1.
- Người chơi luôn **đổi được** nút (swap như `swapPlanTask` hiện có), app chỉ ghi "vì sao gợi ý".
- Mock X1 thay chặng 2–3 theo lịch §4.2.

### 4.2 Thuật toán chọn việc "Hôm nay" (NC6-C)

```ts
// Chạy mỗi lần mở Hôm nay; mọi số là [Đề xuất], hiệu chỉnh theo log (18).
const W = { crit: 0.35, strand: 0.20, boss: 0.15, vn: 0.10, stale: 0.10, exam: 0.10 };

function planToday(ctx): DayPlan {
  const plan = [];
  // 0. Ràng buộc cứng
  if (ctx.dueCards > 0 || ctx.newQuotaLeft > 0) plan.push(V1_RUN(ctx));          // chặng 1 luôn có
  if (ctx.reviewBacklog > 180) ctx.newQuotaLeft = 0;                              // van tải (Anki: dừng thẻ mới khi tồn đọng)
  if (ctx.daysAway >= 3) plan[0] = V1_RECOVERY(50);                               // vòng phục hồi 50 thẻ sắp quên nhất
  if (ctx.isBusy || ctx.goalMin <= 15) return SHORT_SESSION_10(ctx);              // §4.6
  if (ctx.focusWeek) return withFocusWeek(plan, ctx);                             // Tuần chuyên đề đã nhận

  // 1. Chấm ứng viên chặng 2 (mỗi ứng viên = mode × trọng tâm)
  for (const c of candidates(ctx)) {                    // từ 18 mode + lớp Ngược + sprint W2
    c.crit   = clamp((ctx.target[c.criterion] - ctx.lowerBound[c.criterion]) / 1.5, 0, 1);
               // W/S: cận dưới khoảng hiệu chỉnh; L/R: Elo kỹ năng con → band tương đương
    c.strand = clamp((0.25 - ctx.share7d[c.strand]) / 0.25, 0, 1)
               * (ctx.share7d[c.strand] < 0.15 ? 1.5 : 1);                         // bù mạnh khi < 15%
    c.boss   = c.attacksBoss ? max(liveBosses.map(b => (b.hp / 100) * min(b.recur7d / 3, 1))) : 0;
    c.vn     = VN_WEIGHT[c.skill] * (ctx.lowerBound[c.skill] < ctx.target[c.skill] - 0.5 ? 1 : 0.3);
               // VN_WEIGHT = { S: 1.0, W: 0.85, R: 0.6, L: 0.55 }  (từ 5.61 / 6.06 / 6.38 / 6.49, R2 §C)
    c.stale  = clamp(daysSince(c.mode) / 7, 0, 1);
    c.exam   = c.mode === 'x1' ? examDue(ctx) : 0;
    c.score  = W.crit*c.crit + W.strand*c.strand + W.boss*c.boss + W.vn*c.vn + W.stale*c.stale + W.exam*c.exam
             + PHASE_BONUS[ctx.phase][c.mode] ?? 0
             - (plannedToday(c.skill) ? 0.30 : 0)                                  // không 2 khối cùng kỹ năng
             - (yesterdayAccuracy(c.mode) > 0.90 ? 0.20 : 0)                        // quá dễ → đổi
             - (c.languageFocused && ctx.share7d.language > 0.35 ? 0.25 : 0);      // trần mạch học ngôn ngữ
  }
  plan.push(fork(top1(candidates, 'thuong'), top1(candidates, 'elite')));         // ngã ba chặng 2
  if (ctx.minutesLeft >= 15) plan.push(top1(candidates, { otherSkillThan: plan[1] }));
  if (ctx.minutesLeft >= 10) plan.push(campfire(ctx));                              // N4 hoặc S2 Commute (mạch thấp hơn)
  plan.dailyPuzzle = V3_DAILY_PARAPHRASE(ctx.date);
  // 2. Chọn nội dung trong mode: chủ đề theo trends
  for (const t of plan) t.topic = pickTopic(weights.json, ctx.recentTopics);
               // p(topic) ∝ trendWeight × (1 − coverage14d[topic]) × (1 + 0.5·isForecastNow)
  // 3. Lý do hiển thị (luôn có số): "Mạo từ là Boss lớn nhất: 7 lần trong 3 bài"
  return explain(plan);
}

function examDue(ctx) {               // full test mỗi tuần, xen kẽ nguồn
  const d = daysSince('fullTest');
  if (d >= 7 && isWeekend(ctx.now)) return 1;
  return d >= 10 ? 0.8 : 0;
}   // tuần chẵn: mock X1 dành riêng (8 bộ / 14 ngày ≈ 16 tuần); tuần lẻ: gói riêng Cambridge (10b) — không tính band nếu đề đã làm

function focusWeekTrigger(ctx) {     // R5: kẹt 7→8 Reading
  const t = topErrorType(ctx.last3FullTests);
  return t.share >= 0.40 ? proposeFocusWeek(t.qtype) : null;   // Bang chấp nhận/từ chối; 7 ngày chặng 2 chỉ dạng đó + Ngược
}
```

**PHASE_BONUS** (theo `14` §3; +0,15 cho mode trọng tâm giai đoạn):

| Giai đoạn | Mode được cộng |
|---|---|
| G-A Nền (6.0 → 6.5) | V1 (thẻ mới), R1, R2, W1 Plan Gate, W2 Idea/Thesis |
| G-B Chính xác (6.5 → 7.0) | N1, N2, S2, lớp Ngược, R3 |
| G-C Kiểm soát (7.0 → 7.5) | N3, N5, S1 P3, Tuần chuyên đề, W2 Specificity |
| G-D Band 8 (7.5 → 8.0) | X1, V2 Precision Duel, W1 Exam, retention lõi 0,93–0,95 |

### 4.3 Tiến trình và Band Gates

| Cổng | Điều kiện qua (mỗi kỹ năng riêng) | Mở gì | Không khoá gì |
|---|---|---|---|
| **6.5** | L/R: 2 mock liên tiếp ≥ 27/40. W/S: cận dưới khoảng ≥ 6.5 ở 2 bài/mock liên tiếp | Khu "Gió Bắc": giọng UK vùng/AU ở L1/L2; level 6 các mode; P3 ở S1 | Mọi mode vẫn chơi được ở mọi level qua nút "Thử sớm" (autonomy, SDT); thử sớm không tính Gate |
| **7.0** | L/R ≥ 30/40 ×2; W/S cận dưới ≥ 7.0; % câu không lỗi W ≥ 40% | Level 7–8; thang giờ nấc 3 mặc định; Luật sư + cặp paraphrase | |
| **7.5** | L/R ≥ 33/40 ×2; W/S cận dưới ≥ 7.5; pause giữa cụm giảm 30% so với lúc vào G-C | Level 9; Boss hỗn hợp; chủ đề đón đầu khó | |
| **8.0** | L/R ≥ 35/40 ×2; W/S cận dưới ≥ 7.5 **và** cận trên ≥ 8.0 | Level 10; "Khu Đỉnh" (giao diện mừng, bộ sưu tập ánh kim) | |

- Band W/S cho Gate dùng **cận dưới** (`11` §3). Band L/R chỉ từ X1 lần đầu (NC-SR-11).
- Level người chơi (XP) **tách biệt** Band Gate: level chỉ mở Bùa/trang trí; Gate mở độ khó nội dung.
- Giai đoạn `14` §3 (G-A..G-D) = trạng thái của **kỹ năng yếu nhất**; Hôm nay dùng để chọn PHASE_BONUS.

### 4.4 Kinh tế phần thưởng (XP chỉ từ mastery) **[AD]**

Một tiền tệ duy nhất: **XP** (→ level người chơi → Bùa/trang trí). "Điểm ván" và combo chỉ sống trong phiên, để juice và kỷ lục cá nhân (như chips × mult của Balatro: điểm của một tay, không phải tiền [S GMTK, TechRadar]).

| Sự kiện mastery | XP | Giới hạn |
|---|---|---|
| Thẻ đạt *Mastered* lần đầu (stability ≥ 21 ngày **và** 3 lần gần nhất đúng, PP-16) | 10 | – |
| Thẻ lên bậc 4 (dùng từ đúng trong câu tự đặt) | 5 | – |
| Mã lỗi **Boss chết** (không tái xuất 3 bài) | 150 | Ngoài trần ngày |
| Rewrite: delta ≥ +0,5 ở ≥ 1 tiêu chí (bản chấm đầu) | 60 | 1/bài |
| % câu không lỗi W1 vượt kỷ lục cá nhân | 40 | 1/tuần |
| Section L/R lần đầu ở nấc giờ 3 với ≤ 5 lỗi (≤ ngân sách) | 50 | 1/section |
| Mở nấc giờ mới cho 1 dạng câu | 40 | 1/dạng/nấc |
| Overview N2 đạt 3/3 ở dạng biểu đồ mới | 30 | 1/dạng |
| S2 kỷ lục nói liền mạch mới | 30 | 1/tuần |
| Cụm thu hoạch (N3/Ngược/N4) dùng lại đúng ở W1/S1 sau ≥ 7 ngày | 10 | 5/bài |
| Câu đố hôm nay đạt 3/3 ô | 10 | 1/ngày |
| N4: +500 từ đã biết | 50 | – |
| Calibration: dự đoán band lệch ≤ 0,5 | 20 | 1/bài-mock |
| **Qua Band Gate** | 500 | Ngoài trần ngày |
| Retry, xem lại, chơi lại item trong 24 h, hoàn thành phiên, số câu làm, thời gian ngồi | **0** | – |

- **Trần XP ngày: 400** (trừ Boss và Gate). Lý do: chống "cày" (R3 §2 KHÔNG NÊN #3).
- Đường cong level giữ `XP(level) = 100 × level^1.6` (plan cũ) → khoảng 1 level/1–2 tuần học đều [Đề xuất, kiểm lại sau 4 tuần log].
- Combo: ×1 → ×1,5 (5 liền) → ×2 (10 liền) **chỉ nhân điểm ván + cao độ âm**, không nhân XP. Đây là thay đổi so với `audit-max/01-GAME.md` §5 → AD ghi `DECISIONS.md`.
- Huy hiệu (12 cái có sẵn) chuyển điều kiện sang sự kiện mastery; bộ sưu tập thẻ *Mastered* + chiến tích Boss giữ nguyên.

### 4.5 Streak

| Luật | Nội dung |
|---|---|
| Ngày học | Giờ VN, đổi ngày lúc **04:00** (đã có). Tính khi **≥ 5 thẻ đã ôn hoặc ≥ 1 phiên hoàn thành** (chốt 29/11 theo code `qualifiesForStreak`, `DECISIONS.md` 29/11) |
| Ngưỡng thấp | 1 ván V1 ~5' là đủ; streak **tách khỏi mục tiêu ngày** (Duolingo D14 +3,3% [V, R3]) |
| Ngày nghỉ | **2 ngày nghỉ có kế hoạch/tuần**, đặt trước trong lịch, tự áp dụng (Duolingo freeze ×2: DAU +0,38%, không làm nghỉ nhiều hơn [V, R3]). Không tốn lượt đóng băng. Ngày lỡ ngoài kế hoạch: tự dùng 1 lượt đóng băng (PP-14: +1 mỗi 7 ngày liên tiếp, giữ tối đa 2) |
| Mốc | E3 ở 7 / 30 / 100 / 365 ngày, mỗi mốc 1 lần |
| Gãy streak | Hiện "chuỗi dài nhất" + "bắt đầu lại từ hôm nay", không phạt XP, không Lexi buồn |
| Nhắc | 1 lần/ngày giờ Bang chọn, lời trung tính; **không** "sắp mất streak" (R3 KHÔNG NÊN) |

### 4.6 Độ dài phiên + "phiên ngắn 10'"

| Mode | Phiên chuẩn | Điểm dừng tự nhiên |
|---|---|---|
| V1 | 5–7' (bận 3–4') | Sau mỗi chặng |
| V2 · V3 · L2 · N5 · S2 · N1 | 5–9' | Sau mỗi bước/hiệp |
| Câu đố hôm nay | 1–1,5' | Xong là xong |
| R1 · R2 · R3 | 8–15' (1 passage) | Sau mỗi passage |
| L1 | 6–10' (1 Part) | Sau mỗi Part |
| W2 | 5–10' | Sau mỗi vòng |
| N2 | 6–10'/đề | Sau overview |
| N3 | 10–15' (A); 5' + 8' (B, 2 phiên) | Sau diff |
| N4 | 10–20' | Bất kỳ đoạn nào |
| W1 | 25–60' (Task 1/2 + Rewrite) | Sau nộp; Rewrite có thể làm hôm sau |
| S1 | 15–22' (mock + xem lại) | Sau mock |
| X1 | 30' (L) · 60' (R) · tới 170' (đủ) | Giữa kỹ năng |

**Phiên ngắn 10'** (ngày bận, giữ streak, `14` §1):
1. **V1 ván bận**: 10 thẻ đến hạn ưu tiên retrievability thấp nhất (~3–4').
2. **1 drill tiêu chí yếu nhất** (~5'), chọn theo thứ tự: (a) có Boss N1 sống → 1 hiệp H2; (b) yếu nhất là W → 1 vòng W2 theo tiêu chí đó; (c) yếu nhất là S → S2 2 câu liền mạch; (d) yếu nhất là R/L → R1/L1 3 câu có Mổ đề.
3. **Câu đố hôm nay** (~1').
Tổng ≤ 10'; không thẻ mới (giữ hàng ôn nhỏ).

### 4.7 Nhịp tuần

- **Chủ nhật**: Tổng kết tuần 5' (3 lỗi đã diệt, 1 tiêu chí tiến bộ nhất, 1 trọng tâm tuần tới) + ≥ 20 item thăm dò trễ + gói Claude gộp tuần (7 Câu đố "?", câu N1 H3 mơ hồ, bậc 4 V1).
- **Tuần**: 3–4 bài W (luân phiên Task 1/2, mỗi bài có Rewrite) · 2 S1 mock · 1 full test L+R (xen kẽ X1 / gói riêng) + Mổ đề.
- **Strand Balance Ring**: mục tiêu ~25% mỗi mạch; mạch < 15% → Hôm nay cộng điểm bù; mạch học ngôn ngữ > 35% → trừ điểm.

---

## 5. Danh sách thay đổi cần sửa ở file khác (AD sửa; agent này **không** sửa, trừ 1 dòng đầu `13`)

### 5.1 `13-THIET-KE-GAME-BAND8.md`
- [x] **Đã thêm** dòng đầu: `> Bản chi tiết cuối cùng từng game: \`20-DANH-MUC-GAME.md\` (thắng khi lệch).`
- Tầng 1, dòng LR "precise meanings": cột *Ở đâu* đổi `V2, V3, N3` → `V2 (Precision Duel, register), V3 (Daily Paraphrase), N3`. Precision Duel **chỉ** ở V2.
- Tầng 1, dòng "Ngân sách lỗi": thêm `R3` → `L1, R1, R2, R3, X1`.
- Tầng 2, dòng "Học ngược": cột *Mode* đổi `N6` → `Lớp "Ngược" trong L1/R1/R2/R3/S1; Writing = N3 Đường A (20 §3.19)`.
- Tầng 2, dòng "Mổ đề": thêm `R3`; ghi "component chung `PostMortem`".
- Tầng 2, dòng "Dịch 2 chiều": đổi tên N3 thành **"Xưởng Tái tạo"** (2 đường: A tái tạo từ khoá, B dịch ngược 24–72 h).
- Tầng 2, dòng "Chép chính tả chán → shadow": ghi "engine `_shared/shadow` dùng chung L2/N5/S1".
- Tầng 3, dòng Wordle: thêm "thẻ *Câu đố hôm nay* trên Hôm nay; **chấm cục bộ** 3 trục; Claude chỉ chấm gộp Chủ nhật (tuỳ chọn)".
- Tầng 4: "V1 có ngã ba run (Elite/Rest/Boss)" → "(Đường an toàn / Đường gai / Lửa trại) + Boss lấy từ N1". Thêm gạch đầu dòng: "**XP chỉ từ sự kiện mastery**, trần 400/ngày; combo chỉ nhân điểm ván (20 §4.4)". Thêm "Arcade chia 6 khu (20 §2.6)".
- §4 bảng mode:
  - V3: (1) đổi thành "Daily Paraphrase = Câu đố hôm nay (chấm cục bộ)"; thêm "(4) Ao cặp: cặp paraphrase từ lớp Ngược R/L".
  - V2: thêm "(5) Precision Duel có chọn lý do; (6) register slider".
  - R1: Giữ thêm "MCQ (họ Phán quyết)"; (6) "Luật sư là bậc độ khó từ L5, cặp paraphrase từ L7".
  - R2: thêm "(5) Matching information/features/sentence endings cùng thao tác kéo".
  - **Thêm dòng R3 Gap Filler** (completion + short-answer; dự đoán loại từ; giới hạn từ) — chỉ số: lỗi dạng từ/giới hạn từ/chính tả.
  - L1: thêm bẫy `agreement_two_speakers`, `time_marker`; trường `option_paraphrases`.
  - L2: (1) "Shadow **hoặc** Chép (người chơi chọn)"; thêm "(6) cược lượt nghe; (7) chỉ số độ đều kiểu consistency".
  - W1: thêm "(9) dự đoán dạng đề + số câu hỏi; (10) 3 sao mục tiêu nhỏ chọn trước khi viết; iPhone chỉ chế độ bài ngắn".
  - W2: thêm "(6) Specificity Ladder; (7) Nối không từ nối; (8) Giám khảo; (9) Viết trôi"; Overview Sprint "mở sau khi N2 đạt ≥ 80%".
  - S2: thêm "4/3/2 Replay (2'→1'30"→1')"; ghi "**làm trước S1**, chỉ cần VAD".
  - S1: thêm "biến thể Học từ mẫu (lớp Ngược S) + Phrase Harvest; bắt nghe lại trước khi xem gợi ý".
  - X1: thêm "**chỉ X1 ghi band L/R**; full test hằng tuần xen kẽ mock dành riêng / gói riêng".
- §5 mode mới:
  - N1: thêm "Boss mồi từ bài chẩn đoán; tối đa 5 Boss sống; tái xuất → hồi 50% máu; vũ khí = chọn quy tắc".
  - N3: đổi tên + 2 đường như trên.
  - N5: thêm "gộp Ending Sound Sniper vào track Nhận diện; track 1 và 3 không cần mic".
  - **N6**: thay cả dòng bằng "Không là mode. Lớp 'Ngược' — xem 20 §3.19".
  - **Thêm dòng R3** (hoặc đặt ở §4 như trên, chọn 1 chỗ).
- §6: "Phiên ngắn 10'" thêm tham chiếu 20 §4.6; Strand Balance thêm "trần mạch học ngôn ngữ 35%".

### 5.2 `02-KE-HOACH.md`
- §1 bản đồ: dòng NC-4 đổi `NC4-E N3 Dịch ngược + N4 Vườn input + N6 Học ngược` → `NC4-E N3 Xưởng Tái tạo + N4 Vườn input`; thêm `NC4-F R3 Gap Filler` và `NC4-G X1 Exam Room v2` (nếu plan cũ chưa làm X1).
- §2 NC-4, bảng task:
  - **NC4-A**: thêm "Precision Duel + register (V2); Ao cặp + Câu đố hôm nay (V3, chấm cục bộ); ngã ba + cược + thang 4 bậc (V1); component `Thu hoạch`".
  - **NC4-B**: thêm file `src/games/_shared/reverse/**`, `src/games/_shared/PostMortem*`; trọng tâm thêm "R1 MCQ; R2 matching info/features/endings; engine lớp Ngược + biến thể R; ngân sách lỗi + thang giờ dùng chung".
  - **NC4-C**: thêm file `src/games/_shared/shadow/**`; trọng tâm thêm "L-ngược; cược lượt nghe L2; bẫy mới L1".
  - **NC4-D**: thêm "W2 sprint mới (Nâng câu, Specificity, Nối không từ nối, Giám khảo, Viết trôi); component `PlanGate` + `ConnectorDiet` dùng chung W1/W2; N1 Boss mồi".
  - **NC4-E**: file đổi thành `src/games/n3-back-translation/**`, `n4-input-garden/**` — **bỏ** `n6-hoc-nguoc/**`.
  - **Thêm NC4-F** · file `src/games/r3-gap-filler/**` · completion + short-answer theo 20 §3.6 · phụ thuộc NC2-B.
  - **Thêm NC4-G** (nếu cần) · file `src/games/x1-*/**` · X1 theo 20 §3.13 · phụ thuộc NC2-F, NC3-C, NC6-B.
  - Câu "Thêm 6 game mới vào registry" → "Thêm **6 mục**: `r3, n1, n2, n3, n4, n5` (N6 **không** phải game). AD sửa `registry.ts` **và** `GameId` trong `src/core/planner/today.ts` một lần ở NC4-D".
- §2 NC-5: NC5-B thêm "biến thể Học từ mẫu + Phrase Harvest"; NC5-C thêm "S2 4/3/2 + Commute, **làm trước S1**; N5 4 track, gộp Ending Sound Sniper".
- §2 NC-6: NC6-C trọng tâm đổi thành "Hôm nay v2 theo 20 §4.2 (Chuyến hôm nay, ngã ba, Câu đố, Tuần chuyên đề, PHASE_BONUS) + XP mastery 20 §4.4 + streak 20 §4.5".
- §2 NC-1/2/3 — thêm vào cột Việc/Done:
  - NC1-B: confusable sets ≥ 150; Duel ≥ 400; register triples ≥ 300.
  - NC2-B: trường `paraphrase_pairs`, `ng_missing_info`, `paragraphs[].function`; số lượng completion/short-answer theo `11` §1.2; diagram SVG ≥ 30.
  - NC2-C: trường `option_paraphrases`; trap `agreement_two_speakers`, `time_marker`; ≥ 10 episode có SVG bản đồ.
  - NC2-D: Câu đố ≥ 400; Nâng câu ≥ 300; Specificity ≥ 150; đoạn N3 ≥ 120 (+ bản Việt tham chiếu); Giám khảo ≥ 24 bài có điểm theo tiêu chí; N2 thêm `distractor_features[2]`, `cloze_template`.
  - NC2-E: ≥ 120 chủ đề monologue (S2); ≥ 300 câu shadow có vạch ngắt cụm (N5).
  - NC3-A: ≥ 20 câu mồi/mã lỗi (≥ 800); bài chẩn đoán 15 câu cho Boss mồi.
- §3 song song: thứ tự NC-4 đổi `A+B → C+D → E` thành `A+B → C+D → E+F (→ G)`.
- §4 cổng NC-G4: "mỗi mode mới/nâng cấp" = 18 mode ở 20 §2.6; E2E chéo thêm "R-ngược → cặp paraphrase → V3 Ao cặp" và "lỗi S1 → Boss N1".

### 5.3 Việc AD ghi `DECISIONS.md` **[AD]**
1. N6 là lớp, không là game (D2). 2. Thêm R3 (D1). 3. XP chỉ từ mastery, trần 400/ngày, combo không nhân XP — **thay** `audit-max/01-GAME.md` §5 (D9). 4. Câu đố hôm nay chấm cục bộ (D5). 5. Chỉ X1 ghi band L/R (D10, khớp NC-SR-11). 6. Arcade 6 khu (§2.6).

### 5.4 Lệch nhỏ khác cần AD xem (không bắt buộc)
- `14` §2 "1 mock L+R/tuần" vs 8 bộ mock dành riêng → giải quyết bằng xen kẽ X1 / gói riêng (§4.2 `examDue`).
- `14` §1 bảng "Trôi chảy: Daily Paraphrase (V3)": Câu đố là output ngắn, không phải trôi chảy → mạch trôi chảy = S2/N4 Trôi/W2 Viết trôi.
- `18` §1 thêm chỉ số: accuracy dự đoán loại từ (R3), tỷ lệ *lucky* (R1), calibration cược V1, độ đều L2.

---

## 6. Nguồn benchmark của lượt này

| Nguồn | Dùng cho | Mức |
|---|---|---|
| Anki Manual – Deck Options (FSRS desired retention, thẻ mới/ngày ↔ lượt ôn, dừng thẻ mới khi tồn đọng) — https://docs.ankiweb.net/deck-options.html | V1, §4.2 | [V] |
| Brilliant – How Brilliant teaches math (problem-first, phản hồi khi lập luận còn mới, fading, đổi bề mặt) — https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/ | W2, N2 | [V] |
| Raph Koster – Why NYT's Connections makes you feel bad (nhiễu > số lỗi cho phép, câu đố nên dạy phương pháp, chấp nhận lời giải hợp lệ) — https://www.raphkoster.com/2023/09/02/why-nyts-connections-makes-you-feel-bad/ | V2 Duel, V3 Câu đố, N2 | [V] |
| Quizlet Tech – Selecting Question Formats to Maximize the Testing Effect (chọn dạng câu theo từng thuật ngữ, guidance fading) — https://medium.com/tech-quizlet/selecting-question-formats-to-maximize-the-testing-effect-7917226a2667 (trang trả 403, đọc qua snippet) | V1 | [S] |
| Making New Connections (arXiv 2407.11240; 3 trục độ khó theo biên tập viên Connections) — https://arxiv.org/html/2407.11240v1 | V2 Duel | [S] |
| Game Developer – Road to the IGF: Slay the Spire (chọn đường = rủi ro/phần thưởng) — https://www.gamedeveloper.com/disciplines/road-to-the-igf-mega-crit-games-i-slay-the-spire-i- ; design tensions — https://saschb2b.github.io/game-mechanics/games/slay-the-spire/design-tensions | V1 ngã ba, §4.1, N1 | [S] |
| GMTK – Balatro's "Cursed" Design Problem; TechRadar Balatro review (tính điểm tuần tự, chips × mult) — https://gmtk.substack.com/p/balatros-cursed-design-problem ; https://www.techradar.com/gaming/balatro-review | R1/R2 lật kết quả, §4.4 | [S] |
| ELSA blog – color-coded feedback; reviews — https://blog.elsaspeak.com/en/advantage-of-elsa-feedback | N5, S1 | [S] |
| Write & Improve – How does it work (bài/câu/từ, phản hồi gián tiếp, im lặng khi không chắc) — https://help.writeandimprove.com/en/articles/1104369-how-does-write-improve-work | W1 | [S] |
| Magoosh IELTS features (giải thích từng câu, Score Predictor khoảng) — https://ielts.magoosh.com/features | R1, X1 | [S] |
| Elevate – App Store (chọn trọng tâm ngày, 3–5 game, độ khó thích ứng) — https://apps.apple.com/us/app/id875063456 | §4.1 | [S] |
| Daily Dictation / Alldit / Sublearn / Glossika (lộ từ sau 3 lần sai, gợi ý chữ đầu, "take a peek") — https://dailydictation.com ; https://github.com/laviva-cs/Alldit ; https://sublearn.com/help/guides/dictation-practice ; https://help.glossika.com/en/articles/3256659 | L2 | [S] |
| Monkeytype About (wpm, raw, consistency = hệ số biến thiên) — https://monkeytype.com/about (fetch lỗi CSS, đọc qua snippet) | L2 | [S] |
| TypeRacer – Wikipedia; dev.to forced correction — https://en.wikipedia.org/wiki/TypeRacer ; https://dev.to/clackpit_dev/why-i-built-forced-correction-into-my-typing-game-and-why-monkeytype-got-it-wrong-2n8l | R3, L2 | [S] |
| Duolingo Max (Explain My Answer, Roleplay, Video Call) — https://blog.duolingo.com/duolingo-max | S1 | [S] |
| Duolingo Stories (truyện ngắn có câu hỏi hiểu lồng, ghép từ cuối bài) — https://9to5mac.com/2019/10/29/duolingo-stories/ | N4 | [S] |
| Prep.vn – Phòng luyện ảo (chế độ luyện/phòng thi; độ chính xác tự công bố 95% vs > 80%) — https://prepedu.com/vi/news/phong-luyen-ao-ielts | S1, L1 | [S] |
| 4/3/2 (Maurice 1983, Nation 1989; lợi ích chủ yếu fluency) — https://americanenglish.state.gov/files/ae/resource_files/63_3_p02-08.pdf ; https://discovery.ucl.ac.uk/10128571/1/LTR2021.pdf | S2 | [S] |
| App shadowing iOS (so sóng âm, A/B, lặp đoạn) — App Store: ShadowVoice, Echoia, Echo | N5 | [S] |
| British Council – IELTS on computer: highlight/notes; IDP familiarisation khác thi thật (Ctrl-F, lưu đáp án) — https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-on-computer/about/highlighting-text ; https://www.idp.com/philippines/ielts/computer-practice-test | R1, X1 | [S] |
| Nghiên cứu nội bộ R2, R3, R5, R6; plan cũ `audit-max` | Toàn bộ | theo nhãn trong R-note |
