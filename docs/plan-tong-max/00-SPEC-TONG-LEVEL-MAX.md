# 00 · SPEC TỔNG LEVEL MAX — Lexicon Arcade V3 ("Từ 6.0 Lên 8.0+ Academic")

> `Tầng: L — vì hợp nhất toàn bộ 4 hệ tài liệu của cả sản phẩm (>100 file nguồn, kiến trúc kho dữ liệu 4 tầng D:\English-vault, kho tài nguyên D:\English-assets, 18 chế độ học/thi 4 kỹ năng, chấm 2 giai đoạn và hạ tầng Private Cloudflare).`
>
> **QUY TẮC THẨM QUYỀN TÀI LIỆU:** Bộ tài liệu trong `docs/plan-tong-max/` là **Bản Hợp Nhất Cao Nhất (Single Source of Truth)**. Khi có bất kỳ chi tiết nào lệch giữa Plan gốc (`docs/00..13`), Plan kiểm toán (`docs/audit-max/`), Plan nâng cấp (`docs/nang-cap-max/`) và các Blueprint rời (`R8`, `R9`), **tài liệu trong `docs/plan-tong-max/` và các quyết định `D-MAX-*` trong `DECISIONS.md` thắng tuyệt đối**.

---

## 1. Mục tiêu Sản phẩm & Chân dung Sử dụng

- **Người dùng duy nhất:** **Bang** (dùng cá nhân 100%, triển khai riêng tư sau **Cloudflare Pages + Cloudflare R2 + Cloudflare Zero Trust Access** khóa cứng theo Gmail của Bang — không công khai ra internet).
- **Đích điểm số IELTS Academic:** Từ nền ~6.0 lên **Overall 8.0+** với mục tiêu thành phần:
  - **Listening ≥ 8.5** (≥ 37–38/40; sàn an toàn cổng 8.0 là ≥ 35/40 ở 2 đề thi thử liên tiếp).
  - **Reading ≥ 8.5** (≥ 37–38/40 Academic; sàn an toàn cổng 8.0 là ≥ 35/40 ở 2 đề liên tiếp).
  - **Writing ≥ 7.5** (cận dưới khoảng band hiệu chỉnh ≥ 7.5, cận trên ≥ 8.0; > 65% câu hoàn toàn sạch lỗi ngữ pháp).
  - **Speaking ≥ 7.5** (cận dưới ≥ 7.5, cận trên ≥ 8.0; ngập ngừng giữa cụm từ giảm sâu, làm chủ Part 3 phản biện).
- **Thiết bị & Nhịp dùng thực tế:**
  - **iPhone (`390×844` / `375×667`, PWA cài lên màn hình chính):** Các chặng 5–15 phút trong ngày (Từ vựng FSRS, Luyện bẫy Nghe/Đọc theo đoạn, Speaking S2/N5, Đấu Boss lỗi N1, Câu đố Paraphrase hôm nay).
  - **PC Windows / iPad:** Viết luận Writing đầy đủ 40–60 phút (`W1`), Thi thử nguyên đề trên máy 120–170 phút (`X1`), Chữa ngược sâu và Quản trị nhập kho đề cá nhân (`BYOD`).
- **Chi phí vận hành = 0 đồng:** Không gọi API trả phí ngầm. Chấm sâu Writing & Speaking dùng **luồng Gói Chấm thông minh (Copy/Share 1 chạm sang tài khoản Claude / Gemini sẵn có của Bang → Dán JSON kết quả về app)**.

---

## 2. Giải Quyết Triệt Để Mọi Xung Đột Giữa Các Tài Liệu Cũ (`D-MAX-01` → `D-MAX-12`)

| Mã | Xung đột giữa các tài liệu cũ | Phán quyết Level Max (Ưu tiên chất lượng sản phẩm tuyệt đối) |
|---|---|---|
| **D-MAX-01** | `04-LUAT-CUNG` / `10-DATA` cấm nguồn `NC`/`ND`, cấm repo Trung Quốc, trần audio 400 MB vì giả định đăng GitHub Pages công khai ↔ Blueprint `R8` & yêu cầu Private của Bang | **Bỏ toàn bộ rào cản giấy phép công khai tự trói tay.** Triển khai Private 100% sau Cloudflare Access + R2. Mọi kho mở chất lượng cao (`ECDICT`, `hefengxian/my-ielts`, `word-atlas`, `kaikki`, `ELLIPSE`, TED/The Conversation, đề Cambridge cá nhân của Bang) đều được khai thác tối đa. **Chỉ giữ 2 cổng sắt: (1) Độ chuẩn xác đáp án/ngôn ngữ và (2) Hiệu năng chạy thật + dung lượng ổ đĩa.** |
| **D-MAX-02** | `nang-cap-max` tự sinh nhiều đề L/R bằng LLM ↔ Yêu cầu dùng đề chuẩn Cambridge làm gốc + càng nhiều data càng tốt | **Phân tầng dữ liệu rạch ròi:** **(a) Tầng Chuẩn Vàng (Cambridge 10–21, ưu tiên 18–21 + Official Guide + Trainer 1–2 + Plus 1–3 + Road to IELTS Academic)** là nguồn **duy nhất** được phép tính Band thật ở `X1` và xét mở `Band Gate`. **(b) Kho Mở Quy Mô Lớn** (đã qua phễu lọc tự động NLI + giải mù 2 model) dùng cho luyện tập hàng ngày, cày chuyên đề dạng câu, từ vựng 15.000 mục và Vườn Input. |
| **D-MAX-03** | `16-SPEAKING` / `22-TOI-UU` định nhúng Moonshine/Whisper ONNX (150 MB) và wav2vec2 (240 MB) ngay trong trình duyệt ↔ Giới hạn RAM Safari iOS & chất lượng chấm thực tế | **Lọc bỏ hoàn toàn mô hình ML ASR/Phoneme nặng trong trình duyệt.** Trong app chỉ chạy WebAudio DSP siêu nhẹ (`< 15 KB`: RMS, VAD cắt khoảng lặng, WPM, chồng sóng âm) + **Cổng 30 giây tự chép đoạn vấp** + **Xuất 2 chạm file `.m4a` sang Gemini/Claude đa phương thức** để vừa gỡ băng nguyên văn vừa chấm âm học/4 tiêu chí chuẩn xác gấp nhiều lần mà không bao giờ sập tab iPhone. |
| **D-MAX-04** | `12-CHAM-DIEM` / `20` yêu cầu gói Claude "chấm 2 lần trong 1 prompt" & mở bài mẫu sớm ↔ Nghiên cứu `Yao et al. 10/2026` & SLA `Write & Improve` | **Chấm 1 lượt chuẩn xác neo rubric (`w-2.0` / `s-2.0`)** có bơm bảng dữ liệu gốc Task 1 + Top 3 Boss lỗi cá nhân + phân tách `grammar_error` và `awkward_phrasing`. Áp dụng **Mở khóa 2 Giai đoạn**: Giai đoạn 1 giấu câu sửa sẵn và bài mẫu Band+1 giữ nguyên ý của Bang đằng sau **Cổng tự sửa Draft 2** (có link nhỏ *"Đang vội · mở luôn"* cho ngày bận). |
| **D-MAX-05** | `13-THIET-KE-GAME` cũ có `N6 Học ngược` riêng (19 mode) và chưa có `R3` ↔ `20-DANH-MUC-GAME` thêm `R3 Gap Filler` và biến `N6` thành lớp công tắc | **Chốt đúng 18 Mode chính thức trong 6 Khu Arcade** (`V1–V3, R1–R3, L1–L2, W1–W2, S1–S2, X1, N1–N5`) + **Lớp công tắc "Ngược"** tích hợp trực tiếp trong `L1, R1, R2, R3, S1` (còn Viết ngược chính là `N3 Đường A`). Bổ sung `R3 Gap Filler` để phủ trọn 11/11 dạng câu Reading thật. |
| **D-MAX-06** | `audit-max/01-GAME` cho combo nhân XP ↔ `20-DANH-MUC-GAME` §4.4 khóa XP chỉ từ sự kiện làm chủ kiến thức (mastery) | **XP chỉ sinh ra từ sự kiện làm chủ thật sự (Mastery XP, trần 400 XP/ngày trừ hạ Boss & qua Gate).** Combo `×1.5 / ×2` chỉ nhân "điểm ván" và cao độ âm thanh ngay trong phiên chơi, tuyệt đối không cho cày điểm ảo bằng bài dễ. |
| **D-MAX-07** | `src/core/srs/queue.ts:304` hiện xếp thẻ quá hạn theo `retrievability` tăng dần ↔ Benchmark FSRS khi dồn đống thẻ nợ | Trong chế độ Phục hồi (`daysAway ≥ 3` và `dueTotal > 50`, hoặc `dueTotal > 80`), **đảo chiều sang `retrievability` GIẢM DẦN** (cứu thẻ `R ≈ 0.70–0.89` trước), **ép `newCardsAllowance = 0`** trong suốt phiên phục hồi, tạm dừng thẻ mới khi `dueTotal > 150` (theo `L-11`), chia thành các chặng ngắn 15–20 thẻ (trần `recoverySessionLimit = 50`), ẩn con số nợ đỏ, thêm nút **"Đã thuộc · Bỏ qua"** ở Ngày 0 và gõ lại không phạt khi sai 1 ký tự đánh máy (`isMinorTypo`, loại trừ lỗi đuôi `-s/-ed/-ing` qua `detectEndingError`). |
| **D-MAX-08** | Blueprint `R9` đề xuất nhiều hiệu ứng 3D, hạt bay, nhũ kim loại (Foil), âm thanh ASMR ↔ `REVIEW-PB-B.md` phát hiện `V1DailyRun` bị `INP = 680 ms` | **Thu thập tối đa vào `D:\English-assets\`, nhưng xuất vào app qua `useFxTier` sẵn có ở `src/design/fx/fxTier.ts` (`Tier 0–3` ánh xạ sang `'exam' | 'reduced' | 'low' | 'medium' | 'full'`) và Cổng Veto Hiệu Năng Cứng:** Mọi cú chạm trả lời chỉ cập nhật state chọn cục bộ để vẽ xong ở Frame 1 (`< 16 ms`), đẩy `submitNodeAnswer` / FSRS / re-render bảng giải thích / âm thanh / hạt sang `rAF` + `setTimeout(0)` (Dexie đã được debounce 1,5s ở `V1DailyRun.tsx:523`); tính năng nào kéo `INP > 200 ms` (`CPU ×4`) hoặc tụt `< 55 fps` tự động bị hạ tầng hoặc cắt khỏi màn chơi. | <!-- peer-R1 -->
| **D-MAX-09** | Đang dở `audit-max` Đợt `PB` + 2 nhánh `M5` Speaking cũ chưa gộp ↔ Nhảy sang làm luôn Plan mới | **Không bỏ dở nợ kỹ thuật.** Chặng 0 của Plan Tổng sẽ sửa dứt điểm 2 lỗi CHẶN của `PB`, đóng Cổng `G4`, cứu nguyên vẹn code `src/core/speech` + `s1-mock-examiner` + `render_speaking.py` từ 2 nhánh `M5` gộp sạch vào `master` trước khi đắp tầng mới. |
| **D-MAX-10** | Blueprint `R8` gợi ý tải nguyên cục VCTK/Kaikki không nén hàng chục GB ↔ Ổ `D:` thực tế chỉ còn **36,4 GB trống** (`C:` còn 33,0 GB) | **Áp dụng Streaming ETL + Nén âm thanh `Opus/M4A 48 kbps` ngay trên đường tải:** Giữ trọn vẹn 100% số lượng từ, đề và ~100 giờ âm thanh chỉ trong **6–10 GB** ổ đĩa; đặt chốt chặn tự động dừng cảnh báo nếu ổ `D:` còn dưới **8,0 GB trống**. |

---

## 3. Bảng Phản Biện Ý Gốc (`/brainstorm` §3 — Biến Yêu Cầu Từ SÀN Thành TRẦN)

| Điểm trong ý gốc của Bang | Vấn đề / Bẫy kỹ thuật, dữ liệu, sư phạm nếu làm thô | Bằng chứng (file:dòng, số đo thật, nguồn) | Hậu quả nếu làm nguyên văn không có rào bảo vệ | Giải pháp nâng cấp trong Plan Tổng Level Max |
|---|---|---|---|---|
| **1. "Càng nhiều data càng tốt, tải hết các repo GitHub / online như trong file IELTS DATA"** | (a) Ổ `D:` trên máy hiện chỉ còn **36,4 GB trống** (`C:` 33,0 GB). Giải nén thô VCTK + Kaikki EN + PyTorch CUDA sẽ tràn sạch đĩa.<br>(b) Các kho đề cào tự động (`irfanhossainsust` 1.051 bài, `chillies` bài luận chấm điểm thô) lẫn 15–25% câu `TFNG` mơ hồ; riêng `ELLIPSE` là bài viết học sinh Mỹ (thang 1–5, 6 tiêu chí ngôn ngữ), không có điểm 4 tiêu chí IELTS `TR/CC/LR/GRA`. | Số đo `Get-PSDrive`: `D: 36.4 GB`, `C: 33.0 GB`.<br>`R8` §3 & kiểm chứng dataset (`ELLIPSE` vs `chillies/IELTS-writing-task-2-evaluation`). | Đầy cứng ổ `D:` giữa chừng làm hỏng Windows/build; học phải đáp án TFNG sai hoặc hiệu chỉnh `w-2.0` sai thang đo IELTS. | **(1) Streaming ETL + chuyển mã ngay sang `48 kbps M4A AAC-LC` + `kokoro-onnx` nhẹ** (100 giờ nghe chỉ tốn ~2,1 GB ở Vault; iPhone PWA chỉ đệm LRU `≤ 400 MB`).<br>**(2) Tách 2 kho có nhãn rõ:** Tầng A (Cambridge/Official = chuẩn chấm điểm) vs Tầng B (Kho mở phải vượt bộ lọc NLI + giải mù đồng thuận; hiệu chỉnh `w-2.0` bằng bộ bài có đủ 4 tiêu chí IELTS `TR/CC/LR/GRA` đã rà mẫu). | <!-- peer-R1 -->
| **2. "Asset, animation, UI/UX, VFX, SFX càng chuẩn càng nhiều càng đẹp càng tốt, tụt perf thì không xài"** | Ngay bản hiện tại chưa gắn thêm VFX mới mà `V1DailyRun` đã nổ lỗi **CHẶN `INP = 648–680 ms`** khi bấm chọn đáp án dưới `CPU ×4`! Hiệu ứng `mix-blend-mode` nhũ kim loại hoặc confetti DOM nếu gắn trực tiếp vào danh sách cuộn sẽ khóa luồng chính trên iPhone. | `D:\English-wt\PB\docs\audit-max\REVIEW-PB-B.md` (`V1 INP 648–680ms > 200ms`); `e2e/perf.spec.ts:148`. | Giao diện trông lung linh ở ảnh tĩnh nhưng bấm đáp án bị khựng nửa giây, nóng máy iPhone và rớt khung hình khi gõ nhanh. | Thiết lập **Luật Phản Hồi Khung Hình Đầu (`< 16 ms`)** + **Hệ 4 Mức Hiệu Năng (`Tier 0–3`)**: iPhone mặc định chạy **Tier 2 (Smooth 60fps)** dùng CSS `transform/opacity` + WebAudio synth/sprite nạp sẵn + Canvas rỗng nhẹ; nhũ Foil/Rive phức tạp chỉ bật ở màn mở thưởng đơn thẻ (Tier 3 PC) và tự hạ bậc nếu đo thấy `> 3` khung hình vượt `24 ms`. |
| **3. "Làm gần như hết mọi tính năng chất lượng kinh điển, chỉ lọc cái dở hoặc cực tốn công mà không được gì"** | Một số mục trong tài liệu cũ thuộc nhóm **cực tốn công nhưng lợi ích âm**: (a) Nhúng ASR/wav2vec2 390 MB vào trình duyệt; (b) Chấm lặp 2 lần cùng prompt; (c) Tách `N6` thành game thứ 19 trùng lặp UI với `R1/L1/S1`; (d) Bắt gõ phạt nguyên câu dài ở `L2`. | `16-SPEAKING.md`, `20-DANH-MUC-GAME.md` §2.5, `Yao et al. 2026`, `R6` D1 (159K views). | Tốn hàng chục giờ sửa lỗi tràn RAM Safari và trùng lặp giao diện, trong khi người học bị mệt vì thao tác thừa. | Cắt dứt khoát 5 gánh nặng lợi ích âm ở Mục 6 bên dưới; dồn toàn lực vào **18 Mode tinh nhuệ + Lớp Ngược + Giải thích 4 phần + Sửa bài 2 giai đoạn + Kho 15 Master Stories Speaking**. |
| **4. "Dùng riêng 1 mình (Private), không quan tâm luật bản quyền công khai"** | Dù dùng 1 mình, nếu vô tình `git add` kho đề Cambridge, âm thanh nặng hoặc thông tin cá nhân vào repo `D:\English` rồi push lên GitHub (hoặc deploy nhầm nhánh công khai không có khóa đăng nhập) sẽ lộ dữ liệu hoặc chạm giới hạn 2 GB của GitHub. | `D:\English\docs\audit-max\06-PRODUCTION.md` (X1, X15, X20). | Repo git phình hàng chục GB không clone/worktree được; lộ tài liệu cá nhân trên URL công khai. | Đặt kho dữ liệu nặng ở **`D:\English-vault\`** và kho asset thô ở **`D:\English-assets\`** (ngoài hoàn toàn cây Git); sản phẩm build ra tải gói shard qua **Cloudflare R2 + Cloudflare Access** chỉ mở cho đúng email của Bang. |
| **5. "Ôm trọn 18 chế độ + hàng chục chỉ số thống kê trên cùng 1 ứng dụng"** | Nếu đưa cả 18 chế độ, 5 Boss, vòng tròn 4 mạch, dự báo chủ đề và bộ sưu tập lên trang chủ trên màn hình dọc `390×844`, người học mở máy lúc rảnh 10 phút sẽ bị "tê liệt lựa chọn" (choice paralysis). | Quy tắc 1 CTA chính trong `frontend-design/SKILL.md` & phân tích `Prep.vn / Elevate` trong `00-BAO-CAO-TONG-HOP.md`. | Mở app phải cuộn 4 màn hình mới biết bấm vào đâu, giảm tỷ lệ bắt đầu học hàng ngày. | Tách bạch **Trang Hôm Nay = Đường Ray Tự Động 1 Nút Bấm ("Chuyến Hôm Nay" · Trọng tâm → Cộng thêm)** với **Sảnh Arcade 6 Khu** có bộ lọc rõ ràng và chế độ **"Bận 10 phút"** 1 chạm. |

---

## 4. Đa Hướng Thiết Kế → Chấm Đa Chiều → Chốt (`/brainstorm` §4)

Trục chấm (thang 1–5, 5 là tốt nhất):
- **G** (×3): Giá trị tăng điểm IELTS 6.0 → 8.0+ thực chất cho Bang
- **U** (×2): Trải nghiệm UI/UX, độ mượt cảm ứng trên iPhone `390×844` & PC
- **K** (×2): Độ vững chắc kiến trúc dữ liệu, độ chuẩn xác đáp án & khả năng mở rộng kho đề
- **H** (×1): Hiệu năng runtime, chạy offline PWA, tiết kiệm ổ đĩa `D:` & dễ bảo trì
- **R** (×2): Ít rủi ro lỗi ngầm, ít sập trình duyệt, ít đụng độ khi thực thi nhiều nhánh (5 = an toàn nhất)

| Hướng kiến trúc | Mô tả 1 câu | G (×3) | U (×2) | K (×2) | H (×1) | R (×2) | Tổng có trọng số (/50) |
|---|---|---:|---:|---:|---:|---:|---:|
| **Hướng 1 — Tinh gọn Cambridge Thuần Túy** | Chỉ giữ 12 mode gốc + nhập tay 12 cuốn Cambridge PDF/Audio, cắt bỏ kho dữ liệu mở đa nguồn, cắt bớt 6 mode chuyên sâu (`R3, N1–N5`) để hoàn thành nhanh nhất. | 3 | 4 | 3 | **5** | **5** | **38 / 50** |
| **Hướng 2 — Nhồi Tất Cả Vào Trình Duyệt (All-In-Browser Heavy)** | Làm cả 19+ mode, nhúng luôn mô hình AI Moonshine/wav2vec2/LLM nhỏ chạy WebGPU/WASM trong trình duyệt và bật toàn bộ hiệu ứng 3D/Foil/hạt bay mặc định mọi màn. | 4 | 3 | 4 | 1 | 1 | **29 / 50** |
| **Hướng 3 — Kiến Trúc Phân Tầng Level Max (Vault 4 Tầng + 18 Mode SOTA + Zero-AI In-App + 4 Mức Hiệu Năng)** | Đóng nợ `PB/M5` trước; dựng kho `D:\English-vault` kết hợp Chuẩn Vàng Cambridge với Kho Mở Tự Động đã lọc nghiêm; hoàn thiện 18 mode + lớp Ngược; chấm sâu qua Gói Claude/Gemini 2 giai đoạn; điều tiết asset bằng 4 mức hiệu năng thích ứng dưới Cổng Veto cứng. | **5** | **5** | **5** | 4 | 4 | **47 / 50** |

- **Chốt:** **Hướng 3 (Kiến Trúc Phân Tầng Level Max)** — vì đạt điểm tuyệt đối `5/5` ở cả 3 trục quyết định là **Hiệu quả tăng band thực chất (G)**, **Trải nghiệm chạm mượt iPhone/PC (U)** và **Độ dày + độ chuẩn của kho dữ liệu 4 kỹ năng (K)**, đồng thời khắc phục triệt để nguy cơ tràn RAM iOS và tràn ổ đĩa `D:` của Hướng 2.
- **Điều làm tôi đổi ý:** Nếu ổ cứng của Bang còn dưới 3 GB trống không thể chứa kho âm thanh nén, hoặc nếu Apple mở WebNN/WebGPU ổn định 100% không giới hạn bộ nhớ cho PWA dưới 50 MB model trên mọi dòng iPhone (khi đó mới xét nhúng ASR cục bộ của Hướng 2).

---

## 5. Bản Đồ Sản Phẩm Hoàn Chỉnh: 18 Chế Độ + Lớp "Ngược" + Hệ Xuyên Game

### 5.1 Danh mục 18 Chế độ chia theo 6 Khu Arcade

| Khu | Mã | Tên chế độ | Vai trò cốt lõi đưa Bang lên Band 8.0+ | Ưu tiên |
|---|---|---|---|---|
| **1. Kho Từ & Cụm** | **V1** | **Daily Run** | Ôn thẻ FSRS-6 4 bậc (nhận diện → cloze → tự gõ → đặt câu), đường nhánh *An toàn / Gai / Lửa trại*, cứu thẻ sắp quên, nút Ngày 0 *"Đã thuộc · Bỏ qua"*, 5 cấp Sổ tay Độ bền. | **P0** |
| | **V2** | **Collocation Forge** | Rèn cụm từ C1 tự nhiên, bắt lỗi dịch từng chữ Việt → Anh, chế độ **Precision Duel** (phân biệt từ gần nghĩa có chọn lý do) & thanh trượt trang trọng (*Register Slider*). | **P0** |
| | **V3** | **Paraphrase Radar** | Bắt cặp diễn đạt tương đương trong đoạn văn học thuật + **Câu đố Paraphrase Hôm nay** (1,5 phút chấm cục bộ) + **Ao cặp** thu hoạch từ đề Đọc/Nghe. | **P0** |
| **2. Phòng Đọc** | **R1** | **TFNG Judge** | Phán quyết `True / False / Not Given` (`Yes / No / NG`) & MCQ bắt buộc chỉ câu bằng chứng trước khi chốt; bậc *Luật sư* nối cặp paraphrase; Giải thích 4 phần + Thẻ cú pháp 3 lớp. | **P0** |
| | **R2** | **Headline Editor** | Kéo thả *Matching Headings / Information / Features / Sentence Endings* có phân biệt ý chính toàn đoạn với chi tiết bẫy cục bộ. | **P0** |
| | **R3** | **Gap Filler** *(Mới)* | Phủ trọn 7 dạng điền từ còn thiếu của Reading (*Summary, Note, Table, Sentence, Flow-chart, Diagram Completion & Short-answer*): bắt đoán loại từ trước khi chạm ô, kiểm chặt giới hạn số từ. | **P0** |
| **3. Phòng Nghe** | **L1** | **Trap Detector** | Luyện Part 1–4 theo thang giọng (*RP, Bắc Anh, Scotland, Úc, Mỹ, NZ*) × tốc độ; dự đoán paraphrase trước khi nghe; tua đúng timestamp câu bẫy (*tự sửa, đổi ý, đồng thuận 2 người*). | **P0** |
| | **L2** | **Dictation Ladder** | Nghe sâu 3 bước + gõ từ khóa/âm cuối dễ rớt (`-s`, `-ed`, nối âm, số); chữ tự khớp êm; câu sai được chọn **Đọc nhại (Shadowing)** thay vì bắt chép phạt dài; đo độ đều (*consistency*). | **P0** |
| **4. Xưởng Viết** | **W1** | **Essay Lab** | Viết Task 1 & Task 2 có **Cổng lập dàn ý 5 phút (PlanGate)**, đo mật độ từ nối trực tiếp (*Connector Diet*), kiểm lỗi bề mặt bằng Harper Worker, xuất gói chấm `w-2.0` và **Mở khóa 2 Giai đoạn qua Draft 2**. | **P0** |
| | **W2** | **Writing Sprints** | Luyện nhanh 5–10 phút theo đúng 1 tiêu chí yếu: *Overview, Thesis, Idea, Cliché Surgery, Hedging, Nâng câu 5 kỹ thuật, Specificity Ladder, Nối không từ nối, Tập làm Giám khảo, Viết trôi*. | **P1** |
| | **N2** | **Overview Forge** *(Mới)* | Chuyên trị Writing Task 1 (chiếm 1/3 điểm Viết): đọc trục → kéo gom nhóm số liệu → lọc 3 xu hướng chính khỏi chi tiết nhiễu → viết Overview 2 câu không dính số lẻ. | **P0** |
| | **N3** | **Xưởng Tái Tạo** *(Mới)* | Thu hẹp khoảng cách diễn đạt Band 6.0 ↔ 8.0 qua 2 đường: **Đường A** (đọc đoạn mẫu → rút 3–5 từ khóa → gấp mẫu viết lại → so diff theo cụm) và **Đường B** (dịch Việt → 24–72h sau dịch ngược sang Anh). | **P1** |
| **5. Phòng Nói** | **S2** | **3-Second Rule** | Mở miệng trong ≤ 3 giây phá thói quen dịch ngầm; 3 vòng: *Nói liền mạch 30/60/90s*, *4/3/2 Replay (2' → 1'30" → 1')* tăng tốc độ tự nhiên, và *Commute Monologue* rảnh tay. | **P0** |
| | **S1** | **Mock Examiner** | Thi thử Part 1–2–3 với giọng giám khảo đa vùng + Luồng 4 bước: *Ghi âm đo nhịp ngập ngừng → Tự chép nguyên văn 30s đoạn vấp → Chia sẻ 2 chạm `.m4a` chấm sâu → Nói lại Take 2 với Cue Card HUD* + Kho **15 Master Stories** bẻ lái đa đề. | **P0** |
| | **N5** | **Prosody Lab** *(Mới)* | Sửa tận gốc lỗi phát âm người Việt qua 4 đường: *Bắn tỉa âm cuối & nối âm đa giọng*, *Nhấn đúng trọng âm từ học thuật*, *Đọc nhại theo vạch ngắt cụm `/` có sóng âm 2 lớp*, và *Kiểm tra phát âm từ lẻ*. | **P1** |
| **6. Đấu Trường & Kho Đọc** | **N1** | **Error Boss** *(Mới)* | Biến lỗi ngữ pháp/dùng từ lặp ≥ 2 lần trong bài Viết/Nói của chính Bang thành tối đa **5 Boss sống**; đánh 3 hiệp (*Nhận diện → Sửa có gợi ý → Tự viết lại câu sai của mình*); **Boss chỉ chết hẳn khi sạch lỗi đó trong 3 bài đầu ra liên tiếp**. Dùng chung kho `bossRepo` / `userItems` để màn Boss 5 thẻ của `V1` kéo trực tiếp thẻ từ Boss N1 đang sống mà không trùng dữ liệu. <!-- peer-R1 --> | **P0** |
| | **N4** | **Vườn Input** *(Mới)* | Đọc & nghe dài theo sở thích có đo tỷ lệ từ đã biết (*Trôi ≥ 95%* để tăng tốc độ đọc/nghe; *Đào 70–85%* cho tra tối đa 5 cụm/bài); cơ chế *Gặp lần 2 mới kết tinh thành thẻ*. | **P1** |
| | **X1** | **Exam Room** | Phòng thi IELTS trên máy tính nghiêm ngặt (Listening 30'+2', Reading 60' có highlight/ghi chú, Writing 60', Speaking nối S1): không tạm dừng, không `Ctrl+F`, chỉ dùng đề Chuẩn Vàng dành riêng, xuất báo cáo Mổ đề & cập nhật Band Gate. | **P0** |

### 5.2 Lớp Công Tắc "Ngược" & 9 Thành Phần Xuyên Game
- **Công tắc "Ngược" (`_shared/reverse`):** Gắn ngay trên thẻ `L1, R1, R2, R3, S1` và nút *"Học ngược đề vừa làm"* ở màn kết quả:
  - *Đọc ngược (`R1–R3`):* Cho biết đáp án trước → bắt chỉ câu chứng cứ + nối mũi tên cặp paraphrase + giải thích vì sao phương án nhiễu sai → đẩy cặp hay thẳng vào `V3 Ao cặp`.
  - *Nghe ngược (`L1`):* Đọc kịch bản đánh dấu nối âm/nuốt âm → nghe kèm chữ → tắt chữ nghe lại tới khi bắt trọn từng cụm → làm câu hỏi cuối cùng.
  - *Nói ngược (`S1`):* Nghe mẫu nói tự nhiên Band 8 → nhặt 3 cụm đắt giá → ẩn mẫu nói lại bằng câu chuyện thật của mình → áp dụng ngay sang câu hỏi thứ 2 khác chủ đề (*Phrase Harvest*).
- **Làm lại câu sai an toàn (`Safe Redo`):** Sau mọi phiên L/R/V, cho làm lại riêng các câu sai không bấm giờ, không bao giờ ghi đè điểm lần đầu hay Elo.
- **Mổ đề 90 giây (`PostMortem`) & Sổ Bẫy (`Trap Log`):** Phân loại nhanh nguyên nhân sai và cả câu *"đúng ăn may"* để thuật toán **Hôm nay** tự lên lịch bù vào tuần kế tiếp.

---

## 6. Những Gì Cố Ý Lọc Bỏ (Cut List) & Phản-Mục-Tiêu (Anti-Goals)

### 6.1 Danh sách lọc bỏ vì lợi ích thấp / gây hại hiệu năng hoặc sư phạm
1. **Không nhúng mô hình ML ASR / Phoneme nặng (`Moonshine 150 MB`, `wav2vec2 240 MB`, `Silero WASM`) vào trình duyệt:** Quá nặng, gây sập bộ nhớ iPhone Safari, nhận diện giọng người Việt thua xa việc gửi thẳng file `.m4a` sang Gemini/Claude bằng 2 chạm.
2. **Không yêu cầu LLM "chấm lặp 2 lần trong 1 gói":** Không tăng độ chính xác (`Yao et al. 2026`), tốn gấp đôi thời gian chờ và làm cụt đầu ra JSON.
3. **Không mở toang bài luận viết lại mẫu Band 8 ngay ở màn kết quả đầu tiên:** Bắt đi qua bước tự sửa câu lỗi trọng tâm (**Draft 2**) trước để buộc não ghi nhớ sâu (trừ khi bấm nút nhỏ *"Đang vội · mở luôn"*).
4. **Không tách `N6` thành chế độ thứ 19 rời rạc:** Tích hợp làm công tắc **"Ngược"** ngay trên chế độ gốc để giữ giao diện gọn, tái sử dụng 100% bố cục bài đọc/nghe.
5. **Không dùng cơ chế game hóa độc hại:** Không có Tim/Năng lượng chặn học khi làm sai, không Bảng xếp hạng ảo, không thông báo hù dọa mất chuỗi ngày học, không đếm số thẻ nợ màu đỏ gây áp lực, không gắn hiệu ứng nhũ `mix-blend-mode` liên tục lên danh sách cuộn.

### 6.2 Phản-mục-tiêu (App chạy mượt không lỗi console vẫn coi là THẤT BẠI nếu…)
- Bang học đều 6 tuần nhưng điểm thi thử đề Cambridge mới ở `X1` không nhích lên, do câu hỏi luyện quá dễ hoặc chỉ chọn trắc nghiệm mà trốn tự gõ / tự nói / tự sửa bài.
- Có dù chỉ **1 câu trong bộ đề Chuẩn Vàng chấm sai đáp án hợp lệ** (ví dụ từ chối biến thể chính tả Anh-Mỹ chuẩn hoặc số có/không có đơn vị hợp lệ trong đề gốc).
- Bấm chọn đáp án trên iPhone hoặc dưới `CPU ×4` bị khựng quá `200 ms`, hoặc đang ghi âm Speaking Part 2 phút thứ 2 thì trình duyệt tự tải lại trang làm mất bản thu.

---

## 7. Ma Trận Đủ 8 Trạng Thái Bắt Buộc Cho Mọi Màn Hình (`/brainstorm` §6)

| Trạng thái | Hành vi giao diện & Kỹ thuật bắt buộc |
|---|---|
| **1. Trống (Empty)** | Thẻ mời hành động đầu tiên ấm áp + đúng **1 nút bấm chính** (vd Boss N1 ngày đầu chưa có bài viết → mời làm *"Bài chẩn đoán 15 câu (3 phút)"* để mở Boss mồi; Ao cặp trống → mời bật *"Đọc ngược 1 đoạn"*). |
| **2. Tải lần đầu (Cold-load)** | Vỏ ứng dụng (`App Shell` ≤ 1,5 MB precache, JS khởi động `#/` ≤ 220 KB gzip) hiện khung **Hôm nay** ngay dưới `1,5 giây`; chỉ nạp chỉ mục cột `lex/idx` (≤ 150 KB gz), chưa tải các shard đề hay âm thanh nặng. |
| **3. Đang tải (Loading)** | Khung xương (`Skeleton`) giữ đúng chiều cao thật của thẻ (`CLS = 0`), chỉ hiện sau độ trễ `150 ms` để tránh nháy trắng với chunk đã cache sẵn; khi tải gói âm thanh Part dài có thanh phần trăm rõ ràng. |
| **4. Thành công (Happy)** | Phản hồi trạng thái nút ngay ở Frame 1 (`< 16 ms`); chữ giải thích ngắn gọn phân tầng (4 phần cho L/R, 2 giai đoạn cho W/S); điểm dừng tự nhiên cuối mỗi chặng có nhãn *"Đã giữ nhịp ngày học · Nghỉ ở đây hoặc đi tiếp chặng Cộng thêm"*. |
| **5. Lỗi (Error / Paste sai)** | `ErrorBoundary` gắn theo từng route (`key={location}`), bọc chữ dài không bao giờ tràn ngang (`break-all max-w-full`); dán JSON chấm bài bị thiếu ngoặc → chỉ rõ dòng lỗi bằng tiếng Việt dễ hiểu + giữ nguyên bài viết trong IndexedDB không mất 1 chữ. |
| **6. Mất mạng (Offline)** | Cờ mạng đổi êm không bật popup chặn màn; toàn bộ **18 chế độ** đều chạy cục bộ bình thường từ IndexedDB + CacheStorage (đệm audio học đang dùng trên iPhone `≤ 400 MB` LRU); riêng bước gửi gói chấm Claude/Gemini tự lưu hàng đợi *"Chờ chấm"* để dán khi có mạng. |
| **7. Đầy bộ nhớ / Quota** | Gọi `navigator.storage.persist()` sau lần hoàn thành đầu tiên + **nhắc bắt buộc mở từ PWA Màn hình chính** (vì Safari iOS tab thường vẫn xóa DB theo ITP 7 ngày); tự động giữ tối đa 300 bản ghi âm gần nhất (cảnh báo ở mốc 80% dung lượng trình duyệt và cho xóa nhanh bản ghi âm cũ đã chấm hoặc dọn cache audio cũ mà vẫn giữ nguyên điểm & transcript). | <!-- peer-R1 -->
| **8. Mobile `375/390` & Bàn phím ảo** | Không tràn ngang dù 1px ở cả `375×667` và `390×844`; vùng chạm tối thiểu `44×44 px`; khi bàn phím ảo iOS bật lên (`visualViewport`), thanh nút *Nộp / Phát lại / Đếm số từ* tự neo gọn ngay sát mép trên bàn phím, không che khuất câu đang gõ. |

---

## 8. Tiêu Chí Hoàn Thành Cấp Sản Phẩm ("Definition of Done — Level Max")

1. **Đóng sạch nợ cũ & gộp trọn tài sản:** Nhánh `PB` và 2 nhánh `M5` được sửa hết lỗi CHẶN/NẶNG, gộp sạch vào `master`; `validate:data:release` đạt `0` lỗi (`INV-S4 = 0`).
2. **Kho dữ liệu `D:\English-vault` vận hành trọn vẹn:** Tải tự động & chuẩn hóa thành công ≥ 15.000 mục từ/cụm FSRS, ≥ 2.000 cặp paraphrase thực chiến, bộ khung nhập mượt toàn bộ đề Cambridge 10–21 cá nhân của Bang + kho đề mở đã lọc sạch, ≥ 3.000 câu nghe chép/nhại đa giọng, ≥ 120 đề Writing Task 1/2 + Idea Bank + 60 bài neo điểm, ≥ 460 câu Speaking + 15 Master Stories; dung lượng đĩa `D:` luôn dư ≥ 8 GB.
3. **Đủ 18 Chế độ + Lớp Ngược + Chấm `w-2.0/s-2.0` chạy mượt từ đầu tới cuối:** Đi trọn vòng đời `Onboarding → Chẩn đoán đầu vào → Chuyến Hôm Nay → 18 chế độ → Sửa Draft 2 / Take 2 → Hạ Boss N1 → Phòng thi X1 → Sao lưu/Khôi phục` với `0 console.error`.
4. **Qua toàn bộ Cổng Đo Kỹ Thuật & Thẩm Mỹ (`G0 → G7`):** `tsc` strict 0 lỗi, toàn bộ unit + E2E Playwright pass trên Chromium & Mobile, `INP ≤ 200 ms` dưới `CPU ×4`, `CLS = 0`, điểm kiểm mù độc lập đạt chuẩn ≥ 9.0/10, và cấu hình sẵn sàng cho **Cloudflare Pages + R2 + Access** riêng tư của Bang.
