# 02 · CƠ CHẾ HỌC, CHẤM ĐIỂM 2 GIAI ĐOẠN, UI/UX & ASSET 4 MỨC HIỆU NĂNG

> Hợp nhất các cải tiến sư phạm tốt nhất từ 26 nền tảng IELTS (`00-BAO-CAO-TONG-HOP.md`), `12-CHAM-DIEM-HIEU-CHINH.md`, `16-SPEAKING.md`, `20-DANH-MUC-GAME.md`, `21-UI-UX-ANIMATION-ASSET-MAX.md`, `25-ART-STYLE.md` và `R9-BLUEPRINT-ASSET-UI.md`.

---

## 1. Động Cơ Lặp Lại Ngắt Quãng FSRS-6 & Trải Nghiệm Ôn Không Áp Lực

1. **FSRS-6 phân tầng mục tiêu ghi nhớ (`Desired Retention — DR`):**
   - Thẻ nhận diện nghĩa đọc/nghe thông thường: **`DR = 0.88`** (tiết kiệm 30% khối lượng ôn mà vẫn giữ độ phủ 98%).
   - Thẻ sản xuất chủ động cho Writing/Speaking (cụm C1, giới từ đi kèm, Boss lỗi ngữ pháp `N1`): **`DR = 0.91`**.
   - Giai đoạn nước rút trước ngày thi (`G-D`): cho phép nâng nhóm thẻ hạt nhân lên `0.93`.
   - Tối ưu hóa tham số cá nhân chạy ngầm không làm đơ giao diện qua **`fsrs-browser`** (WASM tương thích Web Worker trình duyệt, chỉ lazy-load khi tích lũy đủ 400 lượt ôn mới và yêu cầu CSP `'wasm-unsafe-eval'`) hoặc xuất/tính qua script offline trên file sao lưu JSON của Bang (lưu ý: `@open-spaced-repetition/binding` gắn WASI/Node `>= 24`, không nhúng trực tiếp vào Worker Vite trình duyệt).
2. **4 Nâng cấp UX Cốt tử tại `src/core/srs/queue.ts` & `V1DailyRun`:**
   - **Chế độ Cứu Thẻ Sắp Rơi (`Recovery Mode`):** Khi vắng mặt `≥ 3 ngày` và `dueTotal > 50` (hoặc tồn đọng `> 80 thẻ` — thống nhất với `RECOVERY_DUE_THRESHOLD = 50` trong `queue.ts:10`), sửa `queue.ts` xếp thẻ quá hạn theo **`retrievability` GIẢM DẦN** (ưu tiên cứu các thẻ `R ≈ 0.70–0.89` trước; vẫn giữ các thẻ `Learning/Relearning` đang học dở không bị chôn cuối hàng), **ép `newCardsAllowance = 0` trong suốt chế độ Phục hồi** (và tạm dừng thẻ mới khi `dueTotal > 150` theo `L-11`), chia thành các chặng gọn **15–20 thẻ** (trần `recoverySessionLimit = 50`), tuyệt đối **ẩn bộ đếm nợ màu đỏ**.
   - **Nút Ngày 0 `"Đã thuộc · Bỏ qua"` (`muted = true`):** Với mọi từ mới lần đầu xuất hiện, có nút gạt nhanh 1 chạm để không bao giờ phải ngồi ôn những từ B2 Bang đã nắm chắc.
   - **Tha lỗi đánh máy nhỏ (`isMinorTypo` ở bậc tự gõ):** Nối `detectEndingError` (`src/core/text/align.ts`) vào `answerMatch.ts` (`isMinorTypo` hiện chưa kiểm đuôi ở `answerMatch.ts:138`): nếu khoảng cách Damerau–Levenshtein `d = 1` ở từ dài `≥ 4` ký tự do trượt phím (**và loại trừ** lỗi thiếu/thừa đuôi `-s/-es/-ed/-ing/'s` hay biến đổi ngôi động từ), `V1DailyRun` xử lý nhắc trực tiếp trước khi gọi `scheduleCard`/`autoRate` (vì `autoRate.ts:104` hiện ép `isTypo` thành `Rating.Hard`), chuyển viền ô gõ sang hổ phách *"Trượt phím nhẹ · Gõ lại lần nữa nhé"* và giữ nguyên chuỗi đúng không trừ độ bền thẻ. <!-- peer-R1 -->
   - **Sổ Tay 5 Cấp Độ Bền (`5-Tier Stability Vault`):** Hiển thị trực quan tài sản từ vựng của Bang trực tiếp từ chỉ số `card.stability` của FSRS: *Mầm mới (< 3 ngày) → Đang bén rễ (3–14 ngày) → Vững vàng (15–45 ngày) → Thuần thục (46–120 ngày) → Kho Kim Cương (> 120 ngày)*.

---

## 2. Cơ Chế Chấm Sâu 2 Giai Đoạn (`w-2.0` & `s-2.0`) — Tối Đa Hóa Độ Giữ Nhớ

### 2.1 Chuẩn Gói Chấm Writing `w-2.0` (1 Lượt Chấm Neo Rubric Có Dữ Liệu Gốc)
Khi Bang nộp bài ở `W1` (hoặc phiên gộp `W2`), app tự đóng gói chuỗi Prompt chuẩn gửi sang Claude Opus/Sonnet hoặc Gemini Pro gồm:
1. Đề bài + **Bảng số liệu gốc `groundTruthTable`** (nếu là Task 1) để AI đối chiếu chính xác từng con số và xu hướng chính.
2. Bài viết của Bang đã được **đánh số thứ tự từng câu `[S1]..[Sn]`** kèm các chỉ số đo cục bộ (tổng số từ, mật độ từ nối/100 từ, số từ sáo rỗng bắt được).
3. **Top 3 `Error Boss` đang sống** của Bang từ IndexedDB để giám khảo soi kỹ xem lỗi cũ đã sạch hay tái phát.
4. **Bộ quy tắc chống thiên kiến LLM (`Mathew 2026`, `Fan & Yun 2026`):** Cấm hội tụ điểm an toàn về 6.5; cấm trừ điểm câu phức dài nếu mệnh đề rõ nghĩa; bắt buộc trích dẫn nguyên văn câu làm bằng chứng **trước** khi chốt khoảng điểm từng tiêu chí (`TR/TA, CC, LR, GRA`); bắt buộc tách riêng **`grammar_error`** (sai ngữ pháp) và **`awkward_phrasing`** (diễn đạt thiếu tự nhiên kiểu dịch từ Việt sang Anh). Đồng bộ `src/core/grading/schemas.ts` (`GRADING_SCHEMA_REGISTRY` thêm bản v2 `WritingResultV2Schema` + `SpeakingResultV2Schema` bên cạnh bản v1 lưu trữ cũ; giữ tương thích ngược bài cũ; riêng `SpeakingResultV2Schema` nới `pronunciationConfidence` từ `z.literal('low')` ở `schemas.ts:208` sang `z.enum(['low', 'medium', 'high'])` cho chấm đa phương thức file ghi âm). Nếu bật `harper.js` kiểm lỗi bề mặt offline trong Web Worker, phải thêm `'wasm-unsafe-eval'` vào CSP `vite.config.ts` (giữ tùy chọn lazy, tự cắt nếu vượt 3 MB gz).
5. Yêu cầu sinh kèm **1 bài mẫu nâng cấp vừa tầm (`Band + 1.0` Idea-Preserving Exemplar kiểu IELTS Simon)** giữ nguyên lập luận và ví dụ của chính Bang nhưng diễn đạt lại mạch lạc, tự nhiên chuẩn Band 8.0+. <!-- peer-R1 -->

### 2.2 Giao Diện Mở Khóa Phản Hồi 2 Giai Đoạn (2-Stage Progressive Reveal)
- **Giai đoạn 1 (Ngay khi dán JSON kết quả chấm):**
  - Hiện khoảng điểm hiệu chỉnh 4 tiêu chí, **% câu hoàn toàn sạch lỗi** (chữ lớn nổi bật), kiểm tra xem lỗi Boss cũ có tái phát không, và **Top 3 điểm ưu tiên cần nâng cấp nhất**.
  - Trên bài viết gốc của Bang, các câu cần sửa chỉ hiện **ký hiệu gợi mở kiểu Cambridge Write & Improve** (`!` sai ngữ pháp · `~` diễn đạt chưa tự nhiên · `↔` thiếu liên kết · `?` ý chung chung thiếu ví dụ cụ thể) kèm nhãn loại lỗi ngắn bằng tiếng Việt — **chưa lộ câu sửa sẵn và chưa mở bài mẫu Band+1**.
- **Cổng Chuyển Tiếp — Tự Sửa Nhanh (`Draft 2 Safe Redo`, 5–8 phút):**
  - App trích riêng đúng **2–3 câu gắn cờ quan trọng nhất** vào ô sửa nhanh ngay trên màn hình.
  - Ngay khi Bang tự viết lại xong 2–3 câu đó (hoặc bấm liên kết nhỏ cuối màn *"Hôm nay đang vội · Mở xem giải chi tiết luôn"*), **Giai đoạn 2 mở khóa toàn bộ**: so sánh đối chiếu 3 cột (*Câu gốc của Bang ↔ Câu Bang tự sửa ở Draft 2 ↔ Câu gợi ý chuẩn Band 8*), mở toàn văn bài mẫu giữ nguyên ý của Bang để nhặt cụm hay vào `V1`, và tự động cập nhật máu/sinh mới Boss ở `N1`.

### 2.3 Luồng 4 Bước Zero-AI Cho Speaking (`s-2.0` trong `S1 Mock Examiner`)
1. **Bước 1 — Thi thử & Đo Nhịp Âm Học Cục Bộ:** Ghi âm mượt theo chuẩn phòng thi (Part 1 → 1 phút nháp Part 2 → nói 2 phút → Part 3 phản biện). WebAudio cục bộ vẽ dải sóng âm và đánh dấu các **khoảng ngừng > 1,0 giây giữa cụm từ** (dấu hiệu đang dịch ngầm hoặc bí từ) khác màu với khoảng ngừng tự nhiên cuối câu.
2. **Bước 2 — Cổng 30 Giây Tự Chép Nguyên Văn Đoạn Vấp (`Lynch 2007` Noticing Gate):** App tự cắt ra đoạn 25–35 giây có mật độ ngập ngừng cao nhất trong bài vừa nói, mời Bang nghe lại và gõ nguyên văn những gì mình vừa thốt ra (kể cả *"ờm"*, từ lặp, câu bỏ lửng). Bước này chỉ mất chưa tới 1 phút nhưng giúp tự phát hiện ngay ~60% lỗi ngữ pháp nói quen miệng (có nút bỏ qua khi vội).
3. **Bước 3 — Chia Sẻ 2 Chạm Chuẩn iOS Safari Sang Gemini / Claude Đa Phương Thức:**
   - Ngay khi dừng thu âm, kiểm tra `MediaRecorder.isTypeSupported('audio/mp4')` để xuất đúng vỏ và phần mở rộng thật (`speaking-s1.m4a` `audio/mp4` trên iOS Safari/Chrome hỗ trợ AAC; fallback `.webm` `audio/webm` trên trình duyệt không hỗ trợ AAC — tuyệt đối không gắn đuôi `.m4a` cho luồng WebM) kèm chuỗi Prompt `s-2.0` (chèn sẵn các mốc giây bị khựng đo được ở Bước 1) vào `useRef`.
   - Để tránh WebKit hủy token `user gesture` gây `NotAllowedError` khi gọi nối tiếp 2 API đặc quyền, tách rõ 2 nút đồng bộ ngay trên thẻ xuất: **(1) "Chép Prompt chấm"** (gọi thẳng `navigator.clipboard.writeText(...)` ngay dòng đầu click) và **(2) "Gửi file ghi âm"** (gọi thẳng `navigator.share({ files: [readyFile], text: shortPrompt })` ở iOS hoặc tải xuống trên PC) — kèm nút dự phòng nếu thiết bị không hỗ trợ `share({ files })`. <!-- peer-R1 -->
4. **Bước 4 — Nói Lại Ngay (`Take 2 Cue Card HUD`):** Từ kết quả chấm, màn hình rút gọn thành tấm thẻ nhắc ý thông minh chỉ hiện **5 từ khóa ý tưởng + 3 cụm từ C1 thay thế + 2 lời nhắc âm cuối/ngữ pháp** (ẩn kịch bản nguyên câu để chống đọc vẹt) cho Bang bấm thu lại 60–90 giây trơn tru ngay lập tức và nghe sự lột xác giữa Lần 1 và Lần 2.

---

## 3. Ngôn Ngữ Thiết Kế UI/UX: "Soft 3D Tactile Pastel + Cozy Academic Atelier"

### 3.1 Hệ Màu, Chữ & Cảm Giác Chạm (`frontend-design` + `tokens.css` + `DECISIONS.md` L-8)
- **Giữ vững hệ vỏ Dark/Light/Exam trong `src/design/tokens.css` & bổ sung 4 Chế độ Giấy Đọc (tránh mẫu "kem ấm + serif" rập khuôn cho toàn app):**
  - *Hệ vỏ mặc định (`tokens.css`):* Giữ **Dark (`#0B0F1A` / `#121829`)**, **Light (`#F7F8FB` / `#FFFFFF`)** và **Exam (`#FFFFFF`)** đã đạt `144/144` cặp WCAG AA (`contrast.mjs`) và làm mốc so sánh mù.
  - *4 Chế độ Giấy Đọc (áp dụng riêng cho khung `.reading-prose` / `Reading` / `W1` / `N4`):* **Kem ấm** (`#FAF7F2`, chữ `#1E242B`) · **Trắng chuẩn thi máy** (`#FFFFFF`, chữ `#111111`) · **Sepia dịu mắt** (`#F4ECD8`, chữ `#2B2318`) · **Đêm than ấm** (`#17191E`, chữ `#E6E2DA` — không dùng đen tuyền `#000` gây lóa chữ trắng).
  - *Màu ngữ nghĩa mềm mại, rõ nghĩa (đảm bảo tương phản ≥ 4,5:1 trên cả 2 theme):* Bạc hà ngọc (`--color-correct`) · Hổ phách ấm (`--color-partial`) · San hô trầm (`--color-wrong`) · Xanh chàm học thuật (`--color-info`).
- **Cặp phông chữ giữ nguyên theo `DECISIONS.md` L-8 & `package.json` (`≤ 24` file `.woff2` subset `vietnamese + latin`):**
  - Giao diện & Tiêu đề: **Be Vietnam Pro** + **Baloo 2** (`--font-display`, đã cài `@fontsource/*`).
  - Đoạn văn Reading / Bài luận Writing: **Source Serif 4** (`--font-reading`, có nút chuyển sang Sans chuẩn thi máy 1 chạm; cỡ chữ đọc `17–18 px`, chiều cao dòng `1.68`, độ rộng dòng ≤ `68ch`). Không thêm `Newsreader`/`Literata` để giữ nguyên ngân sách font `K6`.
  - Đồng hồ, điểm số, diff ký tự: **JetBrains Mono** (`font-variant-numeric: tabular-nums` để đồng hồ đếm không bao giờ giật ngang chữ).
- **Nút bấm Xúc giác (Tactile Keycap):** Chiều cao tối thiểu `48 px` trên mobile (≥ `44×44 px` chuẩn D3), bo góc `14 px`, cạnh đáy dày `3px` tối hơn thân nút 12%; khi ngón tay chạm xuống (`:active`), nút lún êm `translateY(2px)` trong `60 ms` đồng bộ với tiếng *click* gỗ mềm ở mức `-22 LUFS`.

### 3.2 Bố Cục Trang "Hôm Nay" Chuẩn 1 CTA Chính (iPhone `375×667` / `390×844` Không Cần Cuộn Để Bắt Đầu)
1. **Đầu màn (gọn 1 dòng):** Lời chào ngắn theo buổi + Chuỗi ngày học êm dịu + Nút gạt `secondary` **"Gói bận 10'"** (`aria-pressed`).
2. **Thẻ Trung Tâm Duy Nhất (Hero CTA — Nhiệm vụ Trọng tâm):**
   - Tiêu đề ngắn 3–5 chữ tránh tràn ở `375 px` (vd **"Cứu 18 từ · Diệt Boss"**) + 1 dòng lý do có số liệu thật (*"Mạo từ lặp 5 lần trong 2 bài gần nhất · ~7 phút"*) + đúng **1 nút `primary` duy nhất**: **"Vào chặng 1"** (không gắn ký tự `'→'` trang trí hay nhãn ALL-CAPS thừa).
3. **Dải Nhiệm vụ Cộng thêm (Bonus Quests — thu gọn bên dưới):** Ngã ba Chặng 2 (*Thường 12'* hoặc *Thử thách sâu 30'*), *Câu đố hôm nay (1,5')*, và *Lửa trại đọc/nghe thư giãn*.
4. **Thanh điều hướng đáy 4 mục cố định (hợp nhất thanh điều hướng 5 mục cũ trong `src/app/App.tsx`):** **Hôm nay** (`/`) · **Sảnh 6 Khu** (`/hub`) · **Hồ sơ & Boss** (`/stats`, gộp Thống kê + Kho bài viết `/portfolio` + Boss `N1`) · **Kho & Cài đặt** (`/settings`, gộp Kho dữ liệu/BYOD `/library` + Cài đặt + Ghi công `/credits`), vẫn giữ route alias cũ để link sâu không gãy. <!-- peer-R1 -->

---

## 4. Kho Tài Nguyên `D:\English-assets\` & Hệ 4 Mức Hiệu Năng Thích Ứng (`useFxTier`)

### 4.1 Săn & Chuẩn Hóa Asset Tối Đa Vào Khu Chờ `D:\English-assets\` (Nhóm A → L)
Mọi tài nguyên đẹp, đúng chất **Soft 3D Pastel + Cozy ASMR** được tải về khu chờ ngoài repo `D:\English-assets\` kèm trang duyệt trực quan `preview-cards.html` và `soundboard.html`:
- **Âm thanh Foley & ASMR học tập (chuẩn hóa `-20 LUFS`, đóng Audio Sprite):** Tiếng lật trang giấy dày, tiếng bút chì/highlight sột soạt nhẹ trên giấy Reading, tiếng phím cơ tactile êm khi chữ khớp ô ở `L2`, tiếng ngọc nứt khẽ khi trúng bẫy, hợp âm piano/marimba ấm theo bậc combo (`C5 → D5 → E5 → G5 → A5`, không tăng âm lượng gây chói).
- **Đồ họa 3D Pastel, Thẻ Sưu Tập, Huy Hiệu & Minh Họa Từ Vựng:** Icon nổi khối mềm cho 6 khu Arcade và 18 chế độ, 5 linh vật Boss lỗi dễ thương (*Mèo Mạo Từ, Cáo Thì Động Từ, Cú Giới Từ...*), bùa kỹ năng, và bộ **tranh minh họa từ vựng CC BY 4.0 từ `word-atlas`** nén sang `WebP/AVIF` sắc nét.

### 4.2 Hệ 4 Mức Hiệu Năng Thích Ứng & Cổng Veto Hiệu Năng Cứng (`INV-PERF-VETO` trên `src/design/fx/fxTier.ts`)

> Nâng cấp trực tiếp trên hook `useFxTier` và `reportFrameSample` đã có trong `src/design/fx/fxTier.ts` (`'exam' | 'reduced' | 'low' | 'medium' | 'full'` ↔ Tier 0..3), không tạo hook trùng thứ hai ở `src/core/fx/`.

| Mức (`FxTier` · map code) | Khi nào kích hoạt | Những gì được chạy | Những gì bị khóa cứng |
|---|---|---|---|
| **Tier 3 — Ultra Atelier** (`full`) | PC / iPad M-series (≥ 8 nhân, RAM khá, cắm điện, không bật giảm chuyển động) | Đầy đủ âm thanh Foley + ASMR nền nhẹ tùy chọn, hoạt ảnh chuyển màn mượt, hiệu ứng ánh nhũ thẻ Kim Cương (chỉ ở màn mở thưởng đơn thẻ), sóng âm 60fps. | Cấm hiệu ứng làm trễ cú bấm đáp án quá `16 ms`. |
| **Tier 2 — Smooth 60fps** (`medium`, *mặc định mobile*) | iPhone / điện thoại tiêu chuẩn | Nút lún xúc giác CSS `transform/opacity`, Audio Sprite nạp sẵn, thanh tiến độ mượt, tối đa ≤ 18 hạt nhẹ trên 1 thẻ `<canvas>` dùng chung khi qua chặng. | Tắt hoàn toàn `backdrop-filter: blur()` trên vùng cuộn, tắt `mix-blend-mode` nhũ kim loại trên danh sách thẻ, tắt hạt nền bay liên tục. |
| **Tier 1 — Deep Focus** (`low` / `reduced`) | Máy yếu, pin yếu, tự bật `prefers-reduced-motion`, hoặc **tự động hạ từ Tier 2/3 xuống khi `reportFrameSample` phát hiện ≥ 3 frame `> 28–50 ms`** | Phản hồi đổi màu/viền tức thì + âm thanh xác nhận ngắn gọn; 0 chuyển động bay nhảy. | Tắt mọi hạt, lắc thẻ, đếm số chạy dài. |
| **Tier 0 — Exam Room** (`exam`) | Tự động bật trong **`X1 Exam Room`** và mọi bài bấm giờ thi thật | Giao diện phẳng, tĩnh, nghiêm túc chuẩn máy thi IDP/BC; đồng hồ số đơn sắc chỉ đổi màu nhắc nhẹ khi còn 10% thời gian cuối. | Tắt sạch 100% linh vật, âm thanh game, combo, điểm ván, `Ctrl+F`. |

- **Luật Bất Biến Khung Hình Đầu (`Frame-1 Click Rule`):** Trong hàm xử lý sự kiện `onClick / onPointerDown / onKeyDown` của bất kỳ nút chọn đáp án nào (`V1, R1–R3, L1–L2...`), **chỉ được phép cập nhật state chọn cục bộ tối thiểu để vẽ đổi màu nút ngay trong `< 16 ms`**. Toàn bộ xử lý `submitNodeAnswer`, tính FSRS (`scheduleCard`), phát SFX lần đầu (`playSfx`), mount bảng giải thích nặng và bắn hạt **bắt buộc đẩy sang `requestAnimationFrame` + `setTimeout(..., 0)`** (còn ghi `Dexie` giữ debounce như `V1DailyRun.tsx:523`). Đây là thuốc đặc trị triệt để lỗi `V1 INP = 680 ms` của `PB`. <!-- peer-R1 -->
