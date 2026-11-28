# 03 — NGHIÊN CỨU 2 SKIN: PAPER "THI THẬT" & LOFI CHILL

> Ngày: 28/11/2026 · Người làm: researcher (Claude) · Phạm vi: chỉ nghiên cứu, không sửa code, không tải file, không chạy npm.
> Bối cảnh dự án: IceElse (D:\English) — React 19, Tailwind 4, motion/react, howler, canvas particle tự viết, PWA, iPhone Safari phải mượt. Font hiện có qua `@fontsource`: Be Vietnam Pro, Source Serif 4, JetBrains Mono. Token skin nằm ở `src/design/tokens.css` (đã có `[data-atmosphere="lofi"]` nền `#F5ECE0`, `[data-theme="exam"]` nền trắng) và có `scripts/qa/contrast.mjs` để kiểm tương phản.
> Vấn đề chủ dự án nêu: skin hiện tại "quá AI, không sinh động, không giống game". "Phòng thi" = trang trắng + card bo góc kiểu SaaS; "Lofi" = chỉ đổi nền kem + viền nâu.

**Cách đọc nhãn độ tin cậy**
- **[XM]** = đã xác minh trong đợt này (đã fetch trang hoặc gọi API, có link).
- **[NG]** = có nguồn (kết quả tìm kiếm/bài báo) nhưng chưa đọc toàn văn.
- **[ĐX]** = đề xuất / suy luận của researcher, chưa có nguồn trực tiếp. Cần thử trên iPhone thật.

---

## 0. TÓM TẮT ĐIỀU QUAN TRỌNG NHẤT (đọc 1 phút)

1. **Lý do UI "quá AI"**: card trắng bo góc đều, bóng mờ, màu phẳng, không có *vật thể*. Cả 2 skin phải chuyển từ "giao diện" sang **"đồ vật trên bàn"**: tờ đề, phiếu tô, bút đỏ, con dấu (Paper) / đèn bàn, đĩa than, cửa sổ mưa, mèo (Lofi). Mỗi tương tác = một hành động vật lý có âm thanh foley.
2. **Bẫy font lớn đã xác minh**: **Courier Prime KHÔNG có subset vietnamese**, **Caveat KHÔNG có vietnamese**, Special Elite, Kalam, Indie Flower, Permanent Marker, Gloria Hallelujah, Architects Daughter, Fredoka, Sniglet, Zen Maru Gothic đều **không** có vietnamese. Thay bằng: **Cousine** (đo chữ giống Courier New, có VI), **IBM Plex Mono**, **Xanh Mono**; chữ tay: **Patrick Hand, Itim, Mali, Pangolin, Sriracha, Shantell Sans, Playpen Sans, Mynerve**, và **Playwrite VN / Playwrite VN Guides** (chữ tay học sinh Việt, bản Guides có sẵn dòng kẻ ô li).
3. **Sự thật phòng thi 2025+**: IDP thông báo từ 01/05/2025 thí sinh thi IELTS giấy phải dùng **bút bi đen** cho phiếu trả lời (trước đây là bút chì) **[NG]**. Game vẫn nên dùng "tô bút chì" vì cảm giác sướng hơn và người Việt quen phiếu trắc nghiệm tô chì 2B, nhưng có thể thêm tuỳ chọn "bút bi bấm tách".
4. **Âm thanh**: Freesound CC0 có đủ bút chì, lật trang, con dấu, vinyl crackle, kalimba (ID cụ thể ở mục D). Kenney Interface Sounds CC0. Sonniss GDC Bundle: được dùng trong game/app, không cần ghi công, **cấm phân phối lại dạng SFX rời và cấm train AI** (license v2.0) **[XM]**. **Không** nhúng nhạc Chillhop / Lofi Girl vào app: license của họ dành cho người làm video/stream, không phải ứng dụng. Nhạc lofi an toàn: **HoliznaCC0** (CC0) **[NG]**.
5. **Hiệu năng**: grain dùng **PNG tile tĩnh**, không dùng feTurbulence động (gây giật, thậm chí crash tab trên iOS) **[NG]**. Không đặt `mix-blend-mode` lên lớp `fixed/sticky` (WebKit có bug mất blend) **[NG]**. Lofi = **ảnh tĩnh + 3–5 lớp chuyển động nhỏ**, không dùng video nền (iOS Low Power Mode chặn autoplay → NotAllowedError) **[NG]**.

---

# PHẦN I — SKIN A: PAPER "THI THẬT"

## A. DNA thị giác

**Câu định vị**: *"Bạn đang ngồi phòng thi lúc 8:30 sáng. Trước mặt là tờ đề in serif, phiếu tô OMR, cây bút chì 2B, cục tẩy. Đồng hồ giám thị treo trên tường. Khi nộp bài, bút đỏ chấm từng dòng, rồi con dấu đập xuống: THUNK."*

### A.1 Vật liệu và quy tắc tạo hình

| Vật thể | Nguyên mẫu thật | Cách dựng trên web (rẻ) |
|---|---|---|
| **Tờ đề (question booklet)** | Giấy in hơi ngà, header có logo/mã đề, đánh số câu đậm, serif, lề rộng, số trang chân trang "Page 3 of 12" | `background: #F7F4EC` + PNG grain 256px opacity 0.05; header kẻ 2 đường (0.5px + 2px); số câu đặt trong ô vuông đen chữ trắng; serif Source Serif 4 hoặc Literata |
| **Phiếu trả lời (answer sheet)** | IELTS L/R: lưới số báo danh 6 chữ số tô ô, ngày thi tô ô, chọn module tô ô, câu đánh số 1–40, có cột ✓/✗ dành cho giám khảo (thí sinh không được viết vào) **[NG]** | Nền trắng ngà hơn `#FCFBF7`, mực khung màu "dropout" hồng/đỏ nhạt (máy OMR thường in khung bằng màu máy đọc bỏ qua) **[ĐX]**; cột ✓/✗ bên phải mỗi dòng là chỗ bút đỏ chấm → **chính là chỗ hiện feedback đúng/sai** |
| **Ô tô OMR (mark sheet Nhật)** | Ô hình elip, tô bằng chì HB; chì cứng hơn (2H) làm giảm độ nhận dạng **[NG]** | Elip 22×12px viền 1px; khi chọn: lớp graphite (PNG mask có vân bút chì) scale-x 0→1 từ trái sang, 140ms, `steps(4)` để thấy "nét tô" |
| **Bút chì / tẩy** | Vết chì có ánh kim xám, tẩy để lại bóng mờ | Đổi đáp án: ô cũ mờ còn 12–15% ("vết tẩy ma"), giống thật, tạo cảm giác lịch sử |
| **Bút đỏ giám khảo** | Tick, gạch chéo, khoanh tròn điểm, ghi chú bên lề | SVG path vẽ bằng `stroke-dashoffset`, nét có độ dày thay đổi (vẽ 2 path chồng nhau lệch 0.6px); chữ tay Patrick Hand / Itim màu đỏ |
| **Văn hoá chấm Nhật** | Maru 〇 = đúng, batsu × = sai, double circle ◎ = rất tốt, **hanamaru** (vòng xoáy có cánh hoa) = đỉnh cao, khen nỗ lực **[NG]** | Combo 3 = ◎, combo 5+ = hanamaru vẽ bằng SVG path xoáy + 5 cánh |
| **Con dấu** | Dấu cao su: mực không đều, viền lem, xoay lệch, đôi khi in thiếu góc | `mask-image` PNG grunge có trong suốt + `rotate(-6deg)` **[NG]**; font stencil Black Ops One / Saira Stencil One (có VI) |
| **Đồng hồ giám thị** | Đồng hồ treo tường kim giây nhảy từng tick | SVG kim giây `steps(60)`; IELTS trên máy có đồng hồ on-screen **[NG]**, ta giữ cả 2: đồng hồ tường (cảm xúc) + đếm ngược nhỏ (chính xác) |
| **Kẹp giấy / ghim / giấy kẻ ô** | Kẹp kim loại góc trái, ghim xuyên 2 tờ, giấy ô li | Kẹp = 1 SVG nhỏ có gradient kim loại tĩnh; giấy kẻ = `repeating-linear-gradient` (0 KB ảnh) |
| **Highlight (thi máy)** | IELTS on computer: highlight/underline văn bản, ghi chú mở thành cửa sổ tách bên phải **[NG]** | Highlight bút dạ vàng: `background: linear-gradient(transparent 55%, #FFE45C99 55%)` + mép răng cưa nhẹ; notes = tờ giấy nhớ dán lệch 1.5° |

**Nguyên tắc vàng**
1. **Không có card bo góc 16px.** Giấy có góc vuông (radius 0–2px). Chiều sâu = bóng giấy *thấp và lệch* (`0 1px 0 #0000000F, 0 6px 14px -8px #3A2E1A40`) chứ không phải bóng mờ đều.
2. **Không có gì thẳng tuyệt đối.** Mỗi tờ xoay ngẫu nhiên −0.6°…+0.6° (seed theo id câu để ổn định), con dấu −8°…+4°.
3. **Mực có tầng**: mực in (đen xám, sắc), chì (xám ánh, mờ), bút đỏ (đỏ tươi, đậm ở đầu nét), dấu (đỏ son/tím xanh, lem).
4. **Typography đề thi**: serif cho nội dung, sans đậm nhỏ in hoa cho nhãn ("SECTION 2 · QUESTIONS 11–20"), mono cho số báo danh / mã đề / đồng hồ.

### A.2 Bảng màu đề xuất (đã tính tương phản WCAG)

| Token | Hex | Vai trò | Tương phản (trên `#F7F4EC`) |
|---|---|---|---|
| `--paper` | `#F7F4EC` | Giấy đề in | — |
| `--paper-sheet` | `#FCFBF7` | Phiếu trả lời | — |
| `--desk` | `#E9E3D5` | Mặt bàn / nền ngoài tờ | mực trên bàn 12.35:1 |
| `--ink` | `#1F2328` | Chữ in chính (không dùng #000) | **14.37:1** (AAA) |
| `--ink-2` | `#4A4F57` | Chữ phụ, hướng dẫn | **7.5:1** (AAA) |
| `--ink-3` | `#6B6F76` | Chú thích nhỏ, số trang | 4.59:1 (AA, chỉ dùng ≥14px) |
| `--graphite` | `#3B3D40` | Ô tô bút chì | 10.52:1 trên phiếu |
| `--rule` | `#C9D3E0` | Dòng kẻ xanh nhạt | trang trí |
| `--dropout` | `#E9A3A8` | Khung phiếu OMR | trang trí, không chứa chữ |
| `--redpen` | `#C8102E` | Bút đỏ chấm, chữ tay | **5.35:1** (AA) |
| `--redpen-deep` | `#A11D2B` | Điểm khoanh tròn, chữ nhỏ đỏ | **7.01:1** |
| `--stamp-red` | `#B3261E` | Con dấu đỏ son | 5.95:1 |
| `--stamp-blue` | `#2B4C9B` | Dấu tím xanh "RECEIVED/ĐÃ NỘP" | 7.32:1 |
| `--highlight` | `#FFE45C` (60%) | Bút dạ vàng | mực trên vàng ~13.8:1 |
| `--correct-label` | `#1D6B3A` | Nhãn chữ "Đúng" khi cần màu ngữ nghĩa | 5.94:1 |

> Ghi chú ngữ nghĩa: giám khảo thật chấm cả đúng lẫn sai bằng **cùng màu đỏ**, phân biệt bằng **hình** (tick/khoanh vs gạch chéo). Game nên giữ điều này (thật hơn, và tốt cho người mù màu vì dựa vào hình dạng), chỉ dùng xanh `#1D6B3A` cho nhãn chữ trợ năng.

---

## B. Game / tác phẩm tham khảo + kỹ thuật làm được bằng CSS/canvas

| Tác phẩm | Vì sao liên quan | Kỹ thuật lấy về (2–3 cái) | Nguồn |
|---|---|---|---|
| **Papers, Please** (Lucas Pope) | Chuẩn mực "giấy tờ + con dấu = gameplay". Giao diện là bàn làm việc, tác giả cố ý làm UI "vụng" (clunky) để tạo xúc giác; tiếng đóng dấu và tiếng giấy trên khay là chủ lực của cảm giác **[NG]** | ① Dấu = 2 pha: *nhấc* (bóng to, mờ) → *đập* (scale 1.15→0.97→1 trong 120ms + âm thunk tầng trầm). ② Giấy có thể **kéo** trên bàn, thả xuống có tiếng "sột" theo vật liệu. ③ "Citation printer": lỗi in ra một mẩu giấy kèm tiếng máy in kim — dùng cho "sổ lỗi sai" | [Game Developer – Road to IGF](https://gamedeveloper.com/design/road-to-the-igf-lucas-pope-s-i-papers-please-i-) · [First Person Scholar](https://www.firstpersonscholar.com/?p=3918) · [CMU Press chapter](https://press.etc.cmu.edu/file/download/832/efe92887-a02b-4efa-be32-0a1e046baac8) |
| **Return of the Obra Dinn** | Thẩm mỹ 1-bit "bản khắc in", sổ ghi chép là UI chính | ① Ảnh minh hoạ **dither 1-bit** (blue-noise) làm sẵn thành PNG 2 màu, đổi màu bằng CSS (`background-color` + PNG alpha) → nhẹ, đúng chất "in". ② Dither cố định không nhấp nháy (Pope phải map dither lên mặt cầu để khỏi flicker khi camera chạy) → **đừng animate dither** trên web. ③ Sổ "fate" điền chỗ trống = mô hình cho bài điền từ | [Alan Zucconi](https://www.alanzucconi.com/?p=10365) **[XM]** · [Game Developer – dither-punk](https://www.gamedeveloper.com/design/lucas-pope-and-the-rise-of-the-1-bit-dither-punk-aesthetic) |
| **Inscryption** | Mọi UI là vật thể trên bàn (lá bài, cân, nến); tác giả nói "tay bài là bộ bài thật, không phải overlay" **[NG]** | ① Render hình chi tiết rồi **thu nhỏ** (Mullins hạ về canvas 960×540 để che khuyết điểm) → minh hoạ vẽ to, xuất nhỏ, `image-rendering: auto`. ② Đơn vị đo điểm = **cân đĩa** (vật lý) thay vì thanh progress. ③ Ánh nến = 1 lớp `radial-gradient` tĩnh, đổi opacity rất chậm | [Game Developer – Daniel Mullins](https://gamedeveloper.com/design/inscryption---daniel-mullins-games) · [DiGRA "From Paper to Pixels"](https://dl.digra.org/index.php/dl/article/view/2474) |
| **Ace Attorney** | "OBJECTION!" = bong bóng chữ + rung màn + chớp trắng; Takumi làm vậy vì game không có lồng tiếng, cần thể hiện độ nhấn **[NG]** | ① Khoảnh khắc lớn (công bố band score) = **flash trắng 60ms + rung 3–4px 120ms + chữ nghiêng to**. ② Bản port mới cho tắt rung → ta gắn vào `prefers-reduced-motion`. ③ Dùng *hiếm* (1 lần/phiên) mới giữ được sức nặng | [Game Developer – Shu Takumi Q&A](https://www.gamedeveloper.com/game-platforms/q-a-i-ghost-trick-i-s-shu-takumi-on-crafting-mysteries-and-strong-characters) · [MoeGamer](https://moegamer.net/2024/02/18/how-ace-attorney-does-so-much-with-so-little/) |
| **Heaven's Vault** (inkle) | Dịch chữ cổ: đoán nghĩa từ ngữ cảnh, sổ từ vựng lớn dần — rất gần học từ vựng IELTS | ① Ô đoán từ dạng "mảnh chữ" kéo vào chỗ trống. ② Bài học ngược: Slant chê UI dịch thuật rối khi câu dài; Game Developer đề nghị sổ tay nên là một phần diegetic có từ điển → **sổ từ vựng của ta nên là cuốn sổ thật** (bìa, gáy, tab) | [Game Developer – Boldly she rode](https://gamedeveloper.com/design/boldly-she-rode-how-i-heaven-s-vault-i-reinvents-adventure-games) · [HyperX interview](https://blog.hyperx.com/article/6472/heavens-vault-interview-creating-a-believable-ancient-language) |
| **Paper Mario** | Nhân vật giấy mỏng trong thế giới 3D; cú lật lộ độ mỏng giấy là gag thị giác **[NG]** | ① Lật thẻ từ vựng = `rotateY(180deg)` và **ở 90° hiện 1px cạnh giấy** (pseudo-element màu `#D8D0BE`) → "cảm giác giấy". ② Lật nhanh 180–220ms, ease-out-back nhẹ | [Kinephanos – Fold, Flip, Stick](https://www.kinephanos.ca/2015/fold-flip-stick/) · [Mario Wiki – Flip](https://www.mariowiki.com/Flip) |
| **Tearaway** (Media Molecule) | Thế giới làm hoàn toàn bằng giấy; giấy nhăn, uốn, rách như thật | ① **Nếp gấp** = 1 `linear-gradient` sáng-tối mảnh ngang tờ đề (tĩnh) → giấy từng gấp đôi trong phong bì. ② Rách = `clip-path: polygon()` răng cưa cho mẩu giấy "xé từ sổ" (ghi chú lỗi sai) | [Game Informer](https://gameinformer.com/b/news/archive/2013/03/28/media-molecule-talks-about-crafting-the-world-of-tearaway.aspx) · [PocketGamer.biz](https://www.pocketgamer.biz/unfolding-story-the-making-of-tearaway/) |
| **Doki Doki Literature Club** (minigame làm thơ) **[ĐX]** | Chọn từ trên trang giấy kẻ dòng → hợp ôn từ vựng | Từ hiện trên giấy kẻ, chọn từ có nhân vật chibi nhảy; *chưa nghiên cứu nguồn trong đợt này* | — |
| *Her Story, Grim Fandango* | Ít liên quan (Her Story là UI máy tính CRT; Grim Fandango là art-deco 3D). **Bỏ qua.** | — | — |

---

## C. Website phong cách giấy / editorial / in ấn + kỹ thuật + độ nặng

> Các site 3–10 lấy từ bộ sưu tập [Design Details – 20 Best Editorial Websites](https://designdetails.io/collections/editorial-websites) **[XM]** (mô tả kỹ thuật là của Design Details; tên miền suy từ slug, cần mở kiểm lại).

| # | Site | Kỹ thuật đáng học | Áp vào IceElse | Nặng/nhẹ |
|---|---|---|---|---|
| 1 | **Paper Shaders – PaperTexture** ([shaders.paper.design/paper-texture](https://shaders.paper.design/paper-texture)) | Shader WebGL giả giấy bằng nhiều lớp noise (gói `@paper-design/shaders-react`, hỗ trợ React 19, Apache-2.0 theo 21st.dev) **[NG]** | **Chỉ dùng để render 1 lần** ra PNG tile (offline), không chạy WebGL liên tục | Nặng nếu chạy live; 0 nếu xuất PNG |
| 2 | **Codrops – Designing in Paper…** ([tympanus.net/codrops/?p=124140](https://tympanus.net/codrops/?p=124140)) | Mép giấy xé bằng warp shader | Tham khảo hình dạng mép; ta làm bằng SVG path tĩnh | Nặng (WebGL) → thay bằng SVG |
| 3 | **Applied Imagination** | Tiêu đề serif khổng lồ trên nền trời **halftone**, cột đọc hẹp, cắt dán collage, pull-quote to | Màn kết quả: band score serif to + nền halftone chấm (radial-gradient lặp) | Nhẹ |
| 4 | **Pear** (pear.no) | Tiêu đề serif + nhãn mono nhỏ + **đường chữ thập mờ** (như dấu canh in – registration mark) | Đặt dấu ⊕ ở 4 góc tờ đề → chất "bản in" | Rất nhẹ |
| 5 | **Rectangles** (rectangles.fm) | Collage bìa đĩa, **giấy xé, nhãn mã vạch**, tiêu đề xếp chồng | Nhãn mã vạch trên phiếu (mã đề), cũng dùng được cho Lofi (bìa đĩa) | Nhẹ |
| 6 | **Amperos** | Mẩu giấy xé màu oải hương như **ghi chú bên lề** | Ghi chú giải thích đáp án = mẩu giấy xé dán lề | Nhẹ |
| 7 | **Menkind** | Cột 3 bước **kẻ dòng** trên nền kem, serif mảnh so le, nhãn mono | Bố cục "Section 1/2/3" của đề | Nhẹ |
| 8 | **Granola** (granola.ai) | Serif kiểu **máy đánh chữ** cạnh cửa sổ ghi chú | Màn Writing: đề serif + khung notes | Nhẹ |
| 9 | **Jose Ocando** | Tên bằng serif máy chữ, nhãn mono trên xám ấm | Header hồ sơ thí sinh | Nhẹ |
| 10 | **Chande Bootcamp** | **Đánh số ngày**, sticker kiểu scrapbook | Lộ trình học theo ngày (Day 1…30) với sticker | Nhẹ |
| 11 | **Craft** (qua [Tabnav 2026](https://tabnav.com/blog/best-website-design-examples)) | Hero có lớp **giấy có vân** và hình **xé tay** | Màn chào skin Paper | Trung bình (ảnh) |
| 12 | **Stripe Press** (press.stripe.com, [Framer tái tạo hiệu ứng](https://framer.university/resources/3d-shiny-book-interaction-in-framer)) | Sách 3D bóng khi hover bằng transform 3D | Chọn "bộ đề" như rút cuốn sách | Trung bình |
| 13 | **Jonathan Stephens – Riso techniques** ([jonathanstephens.us/play/riso](https://jonathanstephens.us/play/riso/)) | Lớp `multiply` chồng màu, duotone, chấm lặp; misregistration bằng pseudo-element lệch | Tiêu đề in 2 màu lệch 1px (đỏ + xanh) cho màn kết quả | Nhẹ nếu tĩnh; **tránh blend trên lớp fixed** |
| 14 | **web.dev – 20 Things I Learned page flip** ([web.dev/20things-pageflip](https://web.dev/20things-pageflip)) | Case study lật trang canvas | Chỉ học nguyên lý; ta dùng lật nhẹ bằng CSS | Canvas = trung bình |

### C.1 Thư viện kỹ thuật "chất in" (chọn bản rẻ)

| Hiệu ứng | Bản rẻ (khuyên dùng) | Bản đắt (tránh trên iPhone) |
|---|---|---|
| **Paper grain** | PNG 256×256 grain xám-trong suốt, `opacity .04–.07`, `background-repeat`, đặt trên `body::before` **không blend** | SVG `feTurbulence` live (GreenSock forum: chậm, có khi reload/crash tab iOS; Mozilla bug: càng nhiều `numOctaves` càng chậm) |
| **Deckled / torn edge** | SVG path tĩnh làm `mask-image` hoặc `clip-path: polygon()` (công cụ [bushe.co torn edge generator](https://bushe.co/tools/svg-torn-paper-edge-generator/)) | Filter `feDisplacementMap` live |
| **Page curl / lật trang** | CSS `rotateY(-12deg)` + gradient bóng trượt, 260ms; StPageFlip chỉ cho "sổ tay" nếu thật cần (thư viện có hỗ trợ mobile **[NG]**) | turn.js (jQuery, có vấn đề ở iPhone dọc) |
| **Ink bleed** | Chữ con dấu: `text-shadow: 0 0 .6px currentColor` + mask grunge PNG | `filter: blur()` động, `feMorphology` |
| **Typewriter reveal** | Text thật nằm sẵn trong DOM (screen reader đọc được), animate `width` với `steps(N)`; tắt khi `prefers-reduced-motion` **[NG]** | Chèn từng ký tự bằng JS mỗi frame |
| **Misregistration** | 2 lớp chữ lệch `translate(1px,.5px)`, lớp dưới đỏ 70% opacity (không cần blend) | `mix-blend-mode: multiply` trên vùng lớn |
| **Halftone** | `radial-gradient` lặp, kích thước 4–6px | Canvas tính halftone theo ảnh |
| **Dither 1-bit** | Xuất sẵn PNG 2 màu offline | Shader dither real-time |

---

## D. Asset — Font — Âm thanh (có link, license, subset VI đã xác minh)

### D.1 Font — xác minh bằng Google Fonts CSS2 API ngày 28/11/2026 **[XM]**

Phương pháp: gọi `https://fonts.googleapis.com/css2?family=<Tên>` với User-Agent trình duyệt, đọc các comment `/* vietnamese */`. Dự án dùng `@fontsource` (tự host, hợp PWA) → khi cài, import đúng file `vietnamese-*.css`.

**Serif cho đề thi**

| Font | Vietnamese | Ghi chú dùng |
|---|---|---|
| **Source Serif 4** (đã có) | ✅ | Thân đề, optical size tốt cho chữ nhỏ |
| **Literata** | ✅ | Thiết kế để đọc dài trên màn hình (Google Play Books) |
| **Newsreader** | ✅ | Chất báo in, có optical size |
| **Fraunces** | ✅ | Tiêu đề; có trục SOFT/WONK — dùng chung được cho Lofi (SOFT cao) |
| **EB Garamond** | ✅ | Cổ điển, hợp chứng chỉ/giấy khen |
| Crimson Pro, Spectral, Lora, Petrona, Vollkorn, Playfair Display, Brygada 1918, Gentium Book Plus, IBM Plex Serif, Merriweather, Noto Serif | ✅ | Gentium nổi tiếng phủ ký tự IPA rộng → ứng viên cho phiên âm (cần kiểm glyph IPA riêng) |
| Instrument Serif, Young Serif, Libre Baskerville | ❌ | Không có vietnamese |

**Mono (mã đề, số báo danh, đồng hồ, "máy đánh chữ")**

| Font | Vietnamese | Ghi chú |
|---|---|---|
| **Courier Prime** | ❌ **BẪY** | Chỉ latin + latin-ext |
| **Special Elite** (máy chữ cũ) | ❌ | |
| **Cousine** | ✅ | Đo chữ tương thích Courier New → thay thế Courier Prime cho chất máy chữ |
| **IBM Plex Mono** | ✅ | Gọn, đọc tốt |
| **Xanh Mono** | ✅ | Mono có nét serif, tên tiếng Việt |
| JetBrains Mono (đã có), Space Mono, Victor Mono, Roboto Mono, Source Code Pro, Noto Sans Mono, Overpass Mono, Inconsolata | ✅ | |
| DM Mono, Fira Code, Anonymous Pro, Cutive Mono | ❌ | |

**Stencil / con dấu**

| Font | Vietnamese |
|---|---|
| **Black Ops One**, **Saira Stencil One**, **Big Shoulders Stencil**, Bungee, Bungee Shade, Anton | ✅ |
| Stardos Stencil, Rubik Dirt, Rubik Distressed | ❌ |

**Chữ tay bút đỏ giám khảo**

| Font | Vietnamese | Cảm giác |
|---|---|---|
| **Caveat** | ❌ **BẪY** | (phổ biến nhất nhưng không dùng được) |
| Kalam, Gochi Hand, Shadows Into Light, Indie Flower, Permanent Marker, Gloria Hallelujah, Architects Daughter, Reenie Beanie, Rock Salt, Handlee, Coming Soon, Nanum Pen Script, Gaegu, Short Stack | ❌ | |
| **Patrick Hand** (+ Patrick Hand SC) | ✅ | Chữ in tay của giáo viên, rõ — **lựa chọn số 1 cho bút đỏ** |
| **Itim** | ✅ | Tròn, thân thiện |
| **Mali** | ✅ | Chữ học sinh |
| **Sriracha** | ✅ | Nghiêng, nhanh — hợp "ghi chú gấp" |
| **Mynerve** | ✅ | Viết tay thanh mảnh |
| **Shantell Sans** | ✅ | Có trục "bounce/informal" |
| **Playpen Sans** | ✅ | Bút dạ |
| **Sedgwick Ave** | ✅ | Bút dạ đậm, phóng khoáng (dùng cho chữ ký) |
| **Playwrite VN** / **Playwrite VN Guides** | ✅ (file đầy đủ, API trả `/* fallback */` không tách subset) | Chữ viết tay trường học Việt Nam; bản *Guides* vẽ sẵn dòng kẻ → **"vở ô li"** cho bài Writing/chép từ |
| Dancing Script, Charm | ✅ | Chữ ký trên giấy khen |

### D.2 Âm thanh foley giấy (CC0 trước, xác minh qua bộ lọc license Freesound) **[XM]**

| Sự kiện | File (Freesound, bộ lọc CC0) | Ghi chú cắt |
|---|---|---|
| Tô bút chì | [moai15 – Writing_Pencil_01 (60s)](https://freesound.org/people/moai15/sounds/336381/) · [Anthousai – writing pencil wide 03 (19s)](https://freesound.org/people/Anthousai/sounds/337091/) · [rui_aires – writing_pencil_2 (30s)](https://freesound.org/people/rui_aires/sounds/365891/) · [stevielematt – WRITING_PENCIL_01 (4s)](https://freesound.org/people/stevielematt/sounds/538073/) | Cắt 6–10 mẩu 80–180ms, fade 5ms 2 đầu |
| Lật trang | [Mateusz_Chenc – Turning pages (12s)](https://freesound.org/people/Mateusz_Chenc/sounds/519102/) · [esperri – Book Turn Page 2/3](https://freesound.org/people/esperri/sounds/119128/) · [SpaceJoe – Quiet Page Turn 8](https://freesound.org/people/SpaceJoe/sounds/484968/) · [Hephaestus – Pages turning & riffling](https://freesound.org/people/Hephaestus/sounds/232167/) | 3–5 biến thể; "riffling" cho chuyển section |
| Con dấu | [eddies2000 – es-stamp](https://freesound.org/people/eddies2000/sounds/448474/) · [I.fekry – traditional stamp](https://freesound.org/people/I.fekry/sounds/470710/) · [KristynaHaupt – stamp rubber plastic](https://freesound.org/people/15FPanska_KristynaHaupt/sounds/461888/) · [mpuffenbarger – Thump](https://freesound.org/people/mpuffenbarger/sounds/683031/) | **Ghép 2 lớp**: dấu (click cao) + thump (trầm 60–120Hz) = "THUNK" |
| Lật trang (gói) | [OpenGameArt – 10 book page flips (CC0)](https://opengameart.org/content/10-book-page-flips) | Có sẵn 10 biến thể |
| UI click/snap | [Kenney – Interface Sounds (CC0, 100 file OGG)](https://kenney.nl/assets/interface-sounds) | Kẹp giấy, bấm bút bi |
| Tẩy, xé giấy, kẹp | Freesound từ khoá "eraser", "paper tear", "paper clip" + bộ lọc CC0 (bị rate-limit 429 khi tra đợt này — **cần chọn tay**) | |
| Kho lớn | [Sonniss #GameAudioGDC – license v2.0](https://sonniss.com/gdc-bundle-license) **[XM]**: dùng cho dự án cá nhân & thương mại, **không cần ghi công**, **cấm** phân phối lại dạng SFX/gói âm thanh, **cấm** train AI | Hợp lệ khi nhúng trong app; đừng để thư mục âm thanh thành "gói tải về" |
| Tránh | Mixkit (license riêng, không CC0), Artlist (trả phí) | |

**Cách tạo biến thể (chống "máy móc")**
- Mỗi sự kiện có **pool 3–8 mẩu**, không phát lại mẩu vừa phát (giống AudioStreamRandomizer của Godot) **[NG]**.
- Mỗi lần phát: howler `rate` ngẫu nhiên **0.92–1.08** (chuẩn ngành ±10% pitch **[NG]**), `volume` ±2 dB. Lưu ý: `rate` đổi cả pitch lẫn tốc độ — với mẩu <200ms không đáng kể.
- **Tách âm theo vật liệu** như Unpacking: họ giảm 75K file dự kiến xuống ~14K bằng cách tách "âm đặt vật" + "âm bản thân vật" (ví dụ heo đất = gốm + tiếng xu) và dùng âm chung cho bề mặt mềm **[NG]** ([Audiokinetic](https://www.audiokinetic.com/en/blog/unpacking-the-fun-behind-the-foley)). Áp dụng: con dấu = *va chạm* + *mực dính giấy*; lật trang = *giấy* + *gió nhẹ*.
- Tăng dần theo combo: bút đỏ tick ở combo cao dùng mẩu "nhanh và mạnh" hơn (chọn pool khác), không chỉ tăng volume.

### D.3 Ảnh / texture cho Paper
- **Tự làm** là tốt nhất (đơn giản, nhất quán): scan 1 tờ giấy ngà thật + 1 mẩu tô chì + 1 dấu cao su thật bằng điện thoại → xử lý thành PNG grayscale có alpha. Không vướng license.
- Texture mặt bàn: 1 ảnh gỗ/laminate mờ 1024px WebP ≤60KB, hoặc chỉ màu `--desk` + grain.

---

## E. "Grammar" sự kiện — PAPER

> Quy ước thời lượng: Paper = **nhanh, dứt khoát, "cơ học"** (ink lands). Tất cả animation chỉ dùng `transform` + `opacity` (4 thứ trình duyệt animate rẻ: position, scale, rotation, opacity **[NG]**).

| Sự kiện | Hình (visual) | Chuyển động | Âm thanh | Ghi chú |
|---|---|---|---|---|
| **Vào phiên** | Tờ đề trượt lên từ xấp giấy trên bàn, kẹp giấy góc trái | translateY 24px→0 + rotate 1.2°→0.3°, 320ms ease-out | Giấy đặt xuống bàn (thump nhẹ) + kẹp giấy "tách" | Giám thị: "You may now begin" (chữ in) |
| **Chuyển câu/màn** | Lật trang đề hoặc rút tờ kế | rotateY(0→-12°) + dịch trái 30%, bóng trượt, 260ms; trang mới hiện dưới | Lật trang (pool 5) | Không dùng page-curl thật trên iPhone |
| **Chuyển section** | Riffling: 3 tờ lướt nhanh | 3 lớp stagger 40ms | "riffle" | |
| **Tap chọn đáp án** | Ô elip được tô chì từ trái sang | scaleX 0→1 `steps(4)` 140ms; hạt bụi chì 2–3 hạt | Bút chì ngắn (pool 8, rate 0.92–1.08) | Có rung thị giác 0; iOS Safari không có `navigator.vibrate` → bù bằng âm |
| **Đổi đáp án** | Tẩy: ô cũ còn bóng 12–15% | scaleX đảo 1→0 với opacity 1→.15, 180ms | Tẩy cao su | "Vết tẩy ma" giữ trong phiên |
| **Đúng** | Bút đỏ **khoanh tròn** số câu hoặc **tick** ở cột ✓/✗ | stroke-dashoffset 220ms, nét vượt điểm cuối 3px (tay thật) | Quẹt bút dạ ngắn + tick "chít" | |
| **Sai** | Gạch chéo ✗ đỏ + **viết tay đáp án đúng** bên lề (Patrick Hand đỏ) | ✗ 160ms, chữ tay hiện kiểu typewriter 400ms | Quẹt bút 2 nét + tiếng "hừm" giấy nhẹ (không buzzer) | Tờ giấy "giật" 2px; KHÔNG rung màn |
| **Combo 3** | ◎ double circle | vẽ 2 vòng stagger 80ms | tick + chuông nhỏ bàn giám khảo | |
| **Combo 5** | **Hanamaru** (vòng xoáy + 5 cánh) | path xoáy 380ms | tick + "ting" cao | Văn hoá chấm Nhật |
| **Combo 10** | Con dấu nhỏ "★ EXCELLENT" bên lề | dấu nhỏ đập (xem dưới, cường độ 50%) | Dấu nhẹ | |
| **Hết giờ sắp tới** | Đồng hồ tường: kim giây đỏ; còn 5 phút giám thị giơ bảng "5 MINUTES" | Bảng trượt từ trên, đung đưa 2 nhịp | Tiếng tíc tắc to dần 3 giây cuối | |
| **Kết thúc phiên** | "PENCILS DOWN" → phiếu được thu → bút đỏ chấm lần lượt từng dòng → tổng điểm khoanh tròn → **CON DẤU BAND** | Chấm stagger 60ms/dòng (tối đa 2s, tap để bỏ qua); dấu: nhấc (scale 1.6, opacity .0→.6 bóng) 120ms → đập (scale 0.96) 80ms → 1.0 60ms; **flash trắng 60ms + rung 3px 120ms** (Ace Attorney); 6–10 hạt mực văng | Chuỗi tick nhanh (rate tăng dần 1.0→1.15) → im 250ms → **THUNK** (2 lớp) | Khoảnh khắc "đã" duy nhất của phiên |
| **Lên level** | Giấy chứng nhận: viền guilloche (`repeating-radial-gradient`), dấu nổi, chữ ký Sedgwick Ave | Giấy trượt ra từ phong bì 500ms | Phong bì mở + giấy + dấu | Lưu lại được trong "tập hồ sơ" |
| **Mở khoá** | Nhãn dán / huy hiệu dập nổi trên bìa hồ sơ | | | |

---

## F. Bẫy + ngưỡng — PAPER

| Bẫy | Ngưỡng / cách tránh |
|---|---|
| Grain bằng feTurbulence động | **Cấm**. PNG tile ≤20KB, opacity 0.04–0.07, tĩnh. Nếu muốn "sống": đổi `background-position` ngẫu nhiên 8fps **chỉ trên màn intro**, không trong bài. |
| `mix-blend-mode` trên iOS | Không đặt trên phần tử `position: fixed/sticky` (WebKit: blend mất ở viewport rộng ~1800–2048px; lỗi trong transition khi trang dài hơn viewport) **[NG]**. Grain = PNG đã có alpha, **không cần blend**. |
| Chữ đọc dài trên giấy ngà | Thân bài ≥ **7:1** (`--ink` trên `--paper` = 14.37:1 ✓). Tránh đen tuyệt đối trên trắng tuyệt đối (Harvard khuyên nền off-white; tương phản quá cao gây khó cho người dyslexia **[NG]**). Grain không vượt 0.07 opacity trên vùng chữ. |
| Bút đỏ cho chữ nhỏ | `#C8102E` = 5.35:1 → chỉ ≥16px; chữ đỏ nhỏ dùng `--redpen-deep` 7.01:1. |
| Font tay không có VI | Dùng bảng D.1. Đặc biệt **Caveat, Courier Prime** không dùng được. |
| Quá nhiều "skeuo" làm chậm đọc | Đề thi phải **đọc nhanh như đề thật**: trang trí chỉ ở viền/lề/khoảnh khắc chấm; vùng đọc sạch. |
| Con dấu/flash lạm dụng | Flash + rung **≤1 lần/phiên**; tắt khi `prefers-reduced-motion`. |
| Lật trang thật (page curl) | Chỉ CSS 3D nhẹ; thư viện curl chỉ ở sổ tay, tự động chuyển sang slide trên máy yếu. |
| Âm thanh lặp | Pool ≥3 + rate ±8% + không lặp mẩu liền kề. Tổng SFX Paper ≤ **400KB** (OGG/M4A 64–96kbps mono). |
| Bút bi vs bút chì | Ghi chú cho người chơi biết đề thật từ 05/2025 dùng bút bi (IDP) → tuỳ chọn "bút bi" để luyện đúng thói quen. |
| Cột ✓/✗ trên phiếu thật là của giám khảo | Trong game cho bút đỏ chấm vào đó — nhưng hướng dẫn rõ người học *không viết vào cột này khi thi thật*. |

---

# PHẦN II — SKIN B: LOFI CHILL

## A. DNA thị giác

**Câu định vị**: *"9 giờ tối, mưa ngoài cửa sổ. Đèn bàn vàng, đĩa than quay, cốc trà bốc hơi, con mèo ngủ trên bậu cửa. Bạn học thêm một chút nữa — không vội, nhưng không buồn ngủ."*

### A.1 Thành phần cảnh và vai trò game

| Vật thể | Vai trò trong game | Chuyển động (rẻ) |
|---|---|---|
| **Cửa sổ mưa** | Nhịp nền; mưa nặng/nhẹ theo độ tập trung, tạnh khi kết thúc phiên | Canvas 2D 30fps, ≤60 vệt + 15–25 giọt đọng (mục A.3) |
| **Đèn bàn** | "Năng lượng": sáng hơn khi combo, dịu khi nghỉ | 1 lớp `radial-gradient` cố định, opacity 0.92↔1.0 mỗi 4–9s ngẫu nhiên |
| **Đĩa than / cassette** | Nhạc + đồng hồ phiên (1 mặt đĩa = 1 phiên pomodoro) | `rotate` 33⅓ vòng/phút = 1 vòng/1.8s, chỉ khi đang phát |
| **Cốc trà/cà phê** | Thời gian nghỉ (hơi nước hết = đến giờ nghỉ) | 2–3 sprite PNG mờ sẵn, translateY + opacity lặp 4–6s, không `filter: blur()` động |
| **Mèo** | Linh vật phản hồi: thở khi chờ, vẫy đuôi khi đúng, ngẩng đầu khi combo | Sprite 2–4 frame `steps()` hoặc `scaleY(1→1.02)` 3.5s |
| **Cây trong chậu** | Tiến trình dài hạn (lớn theo streak) | Đổi ảnh theo cấp |
| **Sổ tay / sticky note** | Nơi hiện câu hỏi, giải thích | Giấy kem bo nhẹ 6–10px, dán băng keo washi |
| **Polaroid / bưu thiếp** | Tổng kết phiên | |

**Tham chiếu**: Lofi Girl (phòng, cửa sổ, mèo; hoạ sĩ Juan Pablo Machado **[NG]**), Coffee Talk (quán đêm mưa: tông nâu-xanh ấm bên trong tương phản đêm mưa ngoài cửa; mưa là yếu tố môi trường đầu tiên được thêm, ánh sáng lấy từ biển neon và đèn xe **[NG]**), Kind Words (phòng ngủ + nhạc lofi + viết thư), Poolsuite (hoài niệm có chủ đích, "vượt qua hoài niệm đơn thuần").

### A.2 Bảng màu đề xuất — 2 chế độ (đã tính tương phản)

**Đêm mưa (mặc định)**

| Token | Hex | Vai trò | Tương phản |
|---|---|---|---|
| `--room` | `#2A2238` | Tường phòng tím than ấm | — |
| `--room-2` | `#3A2F45` | Đồ vật tối, khung | chữ kem trên đây 10.46:1 |
| `--window` | `#4B5D7A` | Kính cửa sổ đêm | trang trí |
| `--lamp` | `#FFC777` | Ánh đèn, accent chính | 9.89:1 trên `--room` |
| `--text-on-dark` | `#F3E9DC` | Chữ trên nền tối | **12.64:1** |
| `--text-muted-dark` | `#C9BBD0` | Chữ phụ trên tối | 8.31:1 |
| `--sage` | `#9DB49A` | Đúng (trên nền tối) | 6.81:1 |
| `--rose` | `#E7A9A0` | Sai mềm (trên nền tối) | 7.64:1 |
| `--terracotta` | `#D9825B` | Accent phụ trên tối | 5.27:1 |
| `--vinyl` | `#1B1A1E` | Đĩa than | — |

**Thẻ học (sổ tay kem) — nơi đọc chữ chính**

| Token | Hex | Vai trò | Tương phản (trên `#F6EBDD`) |
|---|---|---|---|
| `--note` | `#F6EBDD` | Giấy sổ tay | — |
| `--note-ink` | `#3B2A22` | Chữ nâu đậm | **11.59:1** |
| `--note-ink-2` | `#6E5446` | Chữ phụ | 5.91:1 |
| `--note-accent` | `#9C4521` | Terracotta đậm cho chữ | 5.43:1 (bản `#B4532A` chỉ 4.24 → **chỉ dùng trang trí**) |
| `--note-correct` | `#2F6B4F` | Đúng | 5.35:1 |
| `--note-wrong` | `#A3343A` | Sai | 5.74:1 |

> Chế độ ngày có sẵn trong token hiện tại (`#F5ECE0`) — giữ làm "Lofi buổi sáng" để chống buồn ngủ (mục F).

### A.3 Cách làm "cảnh sống" nhẹ — ngân sách hiệu năng

**Kiến trúc lớp (từ sau ra trước)**

| # | Lớp | Công nghệ | Chi phí ước tính **[ĐX]** |
|---|---|---|---|
| 1 | Cảnh phòng tĩnh (tường, bàn, kệ) | 1 ảnh WebP/AVIF ≤150KB, `background-size: cover` | ~0 mỗi frame |
| 2 | Cảnh ngoài cửa sổ (thành phố đêm, mờ sẵn) | 1 ảnh đã blur offline ≤40KB, parallax ±8px theo `deviceorientation`/con trỏ (lerp, 30fps) | rất thấp |
| 3 | Mưa trên kính | **1 canvas 2D**, cắt theo khung cửa sổ (không toàn màn), DPR ≤1.5, 30fps | thấp-vừa |
| 4 | Đèn, hơi nước, mèo, đĩa | DOM + CSS transform/opacity, sprite PNG | rất thấp (compositor) |
| 5 | UI học (sổ tay) | DOM | — |
| 6 | Grain/vignette | PNG tĩnh + `radial-gradient` | 0 |

**Mưa trên kính — phiên bản nhẹ**
- Bản "thật" của Codrops dùng WebGL/GLSL khúc xạ nền **[NG]** ([Codrops Rain & Water](https://tympanus.net/codrops/2015/11/04/rain-water-effect-experiments/)); `raindrop-fx` (WebGL2) báo ~2–3ms/frame với 600 giọt ở 1920×1080 trên desktop, ~6ms với 2000 giọt **[NG]** ([npm raindrop-fx](https://www.npmjs.com/package/raindrop-fx)); `rainyday.js` dùng canvas 2D có tuỳ chọn blur và fps **[NG]** ([GitHub](https://github.com/Shijir/rainyday.js)).
- **Đề xuất cho iPhone [ĐX]**: không khúc xạ thật. Dùng *2 lớp giả*:
  1. **Vệt mưa rơi** (streaks) phía sau kính: 40–60 đường mảnh `lineTo` alpha 0.15–0.3, vận tốc khác nhau, vẽ trên canvas 30fps.
  2. **Giọt đọng trên kính**: 15–25 giọt, mỗi giọt `drawImage` 1 sprite pre-render (giọt có highlight trắng góc trên + viền tối dưới — mô phỏng khúc xạ), thỉnh thoảng 1 giọt "trượt" xuống để lại vệt (đường alpha giảm dần). Sprite vẽ 1 lần vào offscreen canvas.
  3. Dừng hẳn khi `document.hidden`, khi `prefers-reduced-motion` (thay bằng ảnh tĩnh có giọt vẽ sẵn), và khi đo thấy frame time trung bình >20ms trong 2s (tự hạ xuống 15fps rồi về tĩnh).
- Nếu sau này muốn khúc xạ thật: WebGL 1 shader full-quad cắt trong khung cửa sổ nhỏ (≤40% màn), chỉ bật trên máy mạnh. Không làm ở bước đầu.

**Tại sao KHÔNG dùng video nền**
1. iOS **Low Power Mode chặn autoplay** video → `NotAllowedError` (WebKit bug 216887) **[NG]** ([WebKit](https://bugs.webkit.org/show_bug.cgi?id=216887)) → cảnh chết đúng lúc người dùng pin yếu.
2. Video không **phản ứng sự kiện** (mèo vẫy khi đúng, đèn sáng khi combo, mưa tạnh khi xong) — mất chính phần "game".
3. Nặng cho cache PWA (1 vòng lặp 1080p 10–20s đã vài MB) và có đường nối khi lặp.
4. Không đổi được bảng màu/ngày-đêm theo token.

**Hơi nước, đèn, mèo — công thức**
- Hơi nước: 3 PNG sợi khói mờ (vẽ sẵn blur), mỗi cái `translateY(0→-30px)` + `opacity(0→.5→0)` + `scaleX` lệch, 5s, delay lệch nhau. Không `filter`.
- Đèn: overlay `radial-gradient(circle at 30% 20%, #FFC77733, transparent 60%)`; JS đặt timer ngẫu nhiên 4–9s đổi opacity 0.92↔1 trong 1.2s (nhấp rất nhẹ, không nhấp nháy kiểu hỏng).
- Mèo: sprite sheet 4 frame, `animation: breathe 3.6s steps(4) infinite` (dùng `jump-none` để frame đầu/cuối đều đủ thời lượng **[NG]** — [Josh Comeau – sprites](https://www.joshwcomeau.com/animation/sprites/)); sự kiện "đúng" đổi sang hàng sprite "vẫy đuôi" 1 lần.
- Đĩa than: `rotate` liên tục chỉ khi nhạc chạy; dừng = ease-out 800ms (quán tính).
- Parallax: tối đa 8–16px, lerp 0.08, tắt với reduced-motion.

---

## B. Game / tác phẩm tham khảo + kỹ thuật

| Tác phẩm | Kỹ thuật lấy về | Nguồn |
|---|---|---|
| **Lofi Girl** (stream) | Cảnh 1 khung hình + vài vòng lặp nhỏ (bút viết, mèo đuôi, mưa); có bản 8 khung giờ ngày→đêm của một artwork khác **[NG]** → ta làm 3 trạng thái giờ (chiều/tối/khuya) đổi theo giờ máy | [Wikipedia – Lofi Girl](https://en.wikipedia.org/wiki/Lofi_Girl) · [Wikipedia – Juan Pablo Machado](https://en.wikipedia.org/wiki/Juan_Pablo_Machado) |
| **lofi.co** | Mixer cảnh + âm; **đã đóng cửa 22/05/2024** **[NG]** — bài học: ứng dụng "chỉ có không khí" khó giữ người dùng; ta có lợi thế vì có gameplay học | [Gridfiti – lofi.co alternatives](https://gridfiti.com/lofi-co-alternatives) |
| **LifeAt / Flocus** | Cảnh "thế giới" chọn được + pomodoro + trộn âm tự chọn | [Flocus – Soundscapes](https://flocus.com/features/soundscapes) |
| **Poolsuite** | Hoài niệm Mac OS 9 có kỷ luật (typography + pixel chính xác), "vượt qua hoài niệm đơn thuần" | [The Next Web](https://thenextweb.com/news/retro-os-mac-windows-music-poolside) · [It's Nice That](https://www.itsnicethat.com/articles/poolside-fm-digital-260719) |
| **Coffee Talk** | Mood board thống nhất toàn bộ art; trong ấm (nâu-xanh) / ngoài lạnh (đêm mưa); mưa lấy ánh sáng từ neon & đèn xe | [Game Developer – Devlog #1](https://www.gamedeveloper.com/design/coffee-talk-devlog-1-how-the-game-came-to-be---the-seed-the-anxiety-and-the-belief-of-design-by-subtraction) · [RPGFan](https://www.rpgfan.com/review/coffee-talk/) |
| **Kind Words** | Phòng ngủ + viết thư + nhạc lofi; bản 2 làm lại UI "dễ tiếp cận hơn nhiều" → ta: câu hỏi hiện như **lá thư** trên bàn | [Wikipedia – Kind Words](https://www.wikipedia.org/wiki/Kind_Words_(video_game)) · [Engadget](https://www.engadget.com/gaming/pc/kind-words-2-takes-cozy-letter-writing-to-the-city-on-october-7-215127953.html) |
| **Unpacking** | Âm thanh đổi theo bề mặt; ~14K file; tách âm vật liệu + nội dung | [Audiokinetic](https://www.audiokinetic.com/en/blog/unpacking-the-fun-behind-the-foley) · [Game Developer](https://www.gamedeveloper.com/marketing/auditory-tales-from-the-making-of-zen-puzzler-unpacking) |
| **Spiritfarer** | Vẽ tay "đơn giản nhưng không quá", hoạt hoạ nhân vật mượt tạo cá tính | [Game Developer](https://gamedeveloper.com/design/inside-the-thoughtful-design-of-thunder-lotus-i-spiritfarer-i-) |
| **Animal Crossing NH** | UI dựa trên biểu tượng ai cũng hiểu (bóng đèn = ý tưởng); âm thanh mưa thay đổi soundscape; âm định vị tốt tới mức người mù chơi được | [UX Collective](https://uxdesign.cc/animal-crossing-delight-by-design-e2c0a1a4d462) · [Audiokinetic – ACNH](https://www.audiokinetic.com/en/blog/animal-crossing-is-playable-by-the-totally-blind) |
| **Stardew Valley** (đêm mưa) | Overlay màu theo thời tiết là cách đơn giản nhất nhưng kém đẹp; trời tối dần theo giờ → ta: tint overlay rất nhẹ + đổi ảnh cửa sổ theo giờ | [Blake Crosley – Pixel-art light](https://blakecrosley.com/zh-Hant/blog/pixel-art-light-weather-time) |
| **Chicory** | Đen trắng, đổ bóng bằng dither thay vì xám; giới hạn 4 màu mỗi vùng; tác giả nói UI là phần khó nhất khi làm đen trắng → **khoá palette** chặt | [Game Developer – Chicory](https://gamedeveloper.com/game-platforms/bringing-out-players-creativity-in-the-wondrous-i-chicory-a-colorful-tale-i-) · [Sportskeeda interview](https://sportskeeda.com/esports/news-something-personal-meaningful-greg-lobanov-talks-creativity-imagination-chicory-a-colorful-tale) |
| **A Short Hike** | Low-res, upscale nearest-neighbor; nguồn chính là GDC talk (chưa đọc) **[NG]** | — |
| **Rainy Mood** | Một vòng mưa từ 2009; bản ghi được **ngẫu nhiên hoá thuật toán** để không lặp | [TechRadar](https://www.techradar.com/reviews/rainy-mood) |
| **I Miss My Cafe** | Ambience quán do nhà thiết kế âm thanh làm, có lớp tiếng người + máy pha | [Genbeta](https://www.genbeta.com/web/echas-ambiente-cafeterias-esta-tu-web-sonidos-para-trabajar-estudiar-relajarte) |
| **Endel / Calm** | Endel: soundscape thích ứng theo giờ mặt trời, dùng **thang ngũ cung** (công ty tuyên bố) → SFX đúng của ta đi theo ngũ cung để luôn hoà âm với nhạc nền | [Basic Apple Guy – Endel](https://basicappleguy.com/basicappleblog/endel) |

---

## C. Website / app tham khảo cho Lofi + kỹ thuật + nặng/nhẹ

| Site | Kỹ thuật | Nặng/nhẹ |
|---|---|---|
| Poolsuite (poolsuite.net) | Cửa sổ OS 9, pixel-perfect, nhạc là trung tâm | Nhẹ |
| Flocus (flocus.com) | Nền "thế giới" + timer + trộn âm theo lớp | Trung bình (video nền — **không** học phần này) |
| Rainy Mood (rainymood.com) | 1 vòng mưa ngẫu nhiên hoá, UI tối giản | Rất nhẹ |
| I Miss My Cafe (imissmycafe.com) | Mixer lớp âm quán, minh hoạ tĩnh | Nhẹ |
| myNoise – Rainy Days ([mynoise.net](https://mynoise.net/NoiseMachines/magicRainyDaysGenerator.php)) | Bộ sinh mưa nhiều kênh chỉnh từng dải | Nhẹ (audio) |
| Rectangles (rectangles.fm) | Collage bìa đĩa + giấy xé + nhãn mã vạch | Nhẹ |
| Design Details – Casa | Ảnh ấm mờ + collage mẩu màu sơn và ghi chú | Nhẹ |
| Design Details – Weave | Linh vật cuộn len + icon gỗ như đồ chơi (đồ vật mềm, xúc giác) | Trung bình |

---

## D. Asset — Font — Âm thanh — Nhạc — Ảnh

### D.1 Font tròn ấm (xác minh Google Fonts API 28/11/2026) **[XM]**

| Font | Vietnamese | Gợi ý dùng |
|---|---|---|
| **Be Vietnam Pro** (đã có) | ✅ | UI chung, giữ |
| **Nunito** | ✅ | Thân thẻ học Lofi — tròn, đọc tốt |
| **Quicksand** | ✅ | Nhãn, nút (mảnh — tránh cho đoạn dài) |
| **Baloo 2** | ✅ | Số điểm, tiêu đề to bầu bĩnh |
| **Lexend** | ✅ | Đoạn đọc dài (thiết kế giảm căng thẳng đọc) |
| Comfortaa, Varela Round, M PLUS Rounded 1c, Grandstander, Mulish, Andika, Nunito Sans | ✅ | Andika: thiết kế cho người mới đọc, rất rõ |
| **Fraunces** (SOFT=100) | ✅ | Tiêu đề serif mềm ấm (dùng chung 2 skin) |
| Fredoka, Sniglet, Zen Maru Gothic, Sour Gummy, Comic Neue | ❌ | Không có VI |

**Chữ tay ấm**: Pangolin ✅, Mali ✅, Itim ✅, Patrick Hand ✅, Shantell Sans ✅, Playpen Sans ✅. (Caveat ❌.)

### D.2 Âm thanh môi trường & SFX "êm"

| Loại | Nguồn | License |
|---|---|---|
| **Vinyl crackle** | [DefySolipsis – CRACKLE (6) 45s](https://freesound.org/people/DefySolipsis/sounds/531438/) · [Anthousai – vinyl out 05 47s](https://freesound.org/people/Anthousai/sounds/398817/) · [JSilverSound – Vinyl Crackle 19s](https://freesound.org/people/JSilverSound/sounds/532159/) · [snap crackle pop redux 79s](https://freesound.org/people/deleted_user_2906614/sounds/266786/) | CC0 **[XM qua bộ lọc]** |
| **Kalimba** (nốt đơn cho đúng/combo) | [dvdfu – Kalimba C2](https://freesound.org/people/dvdfu/sounds/536550/) · [hollandm – G4 soft](https://freesound.org/people/hollandm/sounds/691805/) · [nemaavla – Kalimba G5](https://freesound.org/people/nemaavla/sounds/441143/) · [A_Curious_coder – Kalimba Scale Descending](https://freesound.org/people/A_Curious_coder/sounds/537519/) · [MirkoMeter84 – Kalimba](https://freesound.org/people/MirkoMeter84/sounds/177480/) | CC0 |
| **Lật trang** | Dùng chung danh sách Paper (mục I.D.2) | CC0 |
| **Mưa, quán cà phê, gõ phím cơ êm, chuông gió, marimba** | Freesound + bộ lọc "Creative Commons 0" (bị rate-limit khi tra — **chọn tay**), hoặc Sonniss GDC bundle (có ambience mưa/quán chất lượng cao; license v2.0 như trên) | CC0 / Sonniss |
| UI mềm | [Kenney Interface Sounds](https://kenney.nl/assets/interface-sounds) (chọn các tiếng "pop", "drop" thấp) | CC0 |

**Kỹ thuật làm "êm"**: low-pass ~4–6 kHz cho mọi SFX Lofi (bớt chói), attack mềm 8–15ms, reverb phòng nhỏ chung (1 convolver/bus của howler nếu dùng Web Audio), SFX đúng chơi theo **ngũ cung C–D–E–G–A**, combo leo nốt. Âm nền mưa: 2 lớp lặp độ dài lệch nhau (ví dụ 47s và 61s) để không nghe ra vòng lặp — cùng ý tưởng "ngẫu nhiên hoá" của Rainy Mood.

### D.3 Nhạc lofi — license (quan trọng)

| Nguồn | Được nhúng trong app IceElse (private, phi thương mại)? | Lý do |
|---|---|---|
| **HoliznaCC0** ([FMA – Winter Lofi](https://freemusicarchive.org/music/holiznacc0/winter-lofi), [Spring at last (LOFI TAPE)](https://freemusicarchive.org/music/holiznacc0/spring-at-last-lofi-tape), [Bandcamp](https://holiznacc0.bandcamp.com/track/lighter-than-air)) | ✅ **Khuyên dùng** | CC0, tác giả nói không cần ghi công **[NG]**; cũng có trên OpenGameArt ([Happy Lo-Fi](https://opengameart.org/content/happy-lo-fi-lofi-collection), [Chill Beats](https://opengameart.org/content/chill-beats-collection)). Vẫn kiểm license từng track. |
| **Pixabay Music** ([License](https://pixabay.com/en/service/license/)) | ✅ có điều kiện | Cho dùng thương mại/phi thương mại, không cần ghi công, **cấm dùng "standalone"** (phân phối nguyên dạng); ghép vào tác phẩm mới thì được; chỉ nội dung trước 09/01/2019 là CC0 **[NG]**. App học có nhạc nền = tác phẩm kết hợp → hợp lý. |
| **Free Music Archive** | Tuỳ track | Nhiều track lofi là **CC BY-NC-ND** (ví dụ Lowtone Music) — phi thương mại OK nhưng **cấm chỉnh sửa** (không cắt loop!) và phải ghi công **[NG]**. |
| **Chillhop – Creators** ([chillhop.com/creators](https://chillhop.com/creators)) | ❌ | Dành cho cá nhân làm nội dung online (YouTube/Twitch…), phải ghi credit, cấm stream 24/7, nhạc "không phải copyright-free" **[NG]**. Không phải license cho ứng dụng. (Sample pack mua của Chillhop thì dùng tự do — nhưng là nguyên liệu, không phải bài hoàn chỉnh.) |
| **Lofi Girl / Lofi Records** | ❌ | Miễn phí cho *creator* trên YouTube/Twitch/Instagram/TikTok/Facebook theo usage policy; thương mại cần form license; chính sách AI (11/2025) cấm dùng nhạc để train AI **[NG]** ([lofigirl.com/ai](https://www.lofigirl.com/ai), [NPR 2022](https://www.npr.org/2022/07/15/1111771297/lofi-girl-disappeared-reigniting-debate-on-youtubes-copyright-policy)). Không bao gồm nhúng vào app. |

### D.4 Ảnh minh hoạ phòng lofi

| Hướng | Ưu | Rủi ro |
|---|---|---|
| **Pack itch.io / OpenGameArt** | Nhanh | Hiếm pack đúng "phòng + cửa sổ mưa"; license đa dạng: [Bitglow Pixel Interior](https://bitglow.itch.io/pixelinterior-bedroom) (free, cho thương mại, cấm phân phối lại), [Toffeecraft Pixel Rooms](https://toffeecraft.itch.io/pixel-rooms) (chỉ personal use), [OpenGameArt Animated Lofi BG 320×180](https://opengameart.org/content/animated-lofi-pixel-art-background-320x180) (CC0 theo kết quả tìm kiếm; trang chặn fetch 403 — cần mở tay) **[NG]**. Pixel art 16×16 lệch tông với UI chữ Việt mềm. |
| **Tự vẽ vector/flat** (khuyên dùng) | Toàn quyền, khớp token màu, tách lớp sẵn cho animation | Tốn công ban đầu |
| **AI-gen theo art direction** | Nhanh có cảnh đẹp | "AI slop": chi tiết vô nghĩa, ánh sáng sai logic, mỗi ảnh một kiểu, chữ méo trên sách/poster |

**Quy trình chống "AI slop" (nếu dùng AI)** — các hướng dẫn thống nhất: viết style guide ngắn, **khoá palette ~5 màu**, **khoá seed/ảnh tham chiếu**, ghi log seed, rà soát lệch phong cách định kỳ, không dùng AI cho bản cuối mà tinh chỉnh tay **[NG]** ([Jeff Bullas forum](https://www.jeffbullas.com/thread/can-ai-help-create-consistent-character-designs-for-an-indie-game/), [Playgama – palette](https://playgama.com/blog/business-faqs/how-to-enforce-a-unified-color-palette-across-ai-generated-g/)). Bổ sung **[ĐX]**:
1. **Một ảnh "mẹ"** (key art phòng) → mọi biến thể (giờ, mùa, đồ vật mở khoá) là *inpaint* trên ảnh mẹ, không sinh mới.
2. **Hậu kỳ bắt buộc**: giảm màu về palette khoá (indexed), xoá chữ giả trên sách/poster, sửa phối cảnh, thêm grain chung.
3. **Tách lớp thủ công**: cửa sổ, đèn, cốc, mèo, đĩa thành PNG riêng (để animate), nếu không thì cảnh "chết".
4. **Kiểm 5 dấu hiệu slop** trước khi nhận: (a) vật vô nghĩa/biến dạng, (b) nguồn sáng mâu thuẫn, (c) chữ giả, (d) độ chi tiết đều tăm tắp mọi chỗ (không có vùng nghỉ mắt), (e) bóng loáng "plastic".
5. Dùng **Coffee Talk làm mẫu kỷ luật**: một mood board cho toàn bộ art.

---

## E. "Grammar" sự kiện — LOFI

> Quy ước: Lofi = **chậm hơn Paper ~1.5×, cong mềm, không màu gắt**, nhưng vẫn **có phản hồi rõ** trong ≤100ms (để không "lờ đờ").

| Sự kiện | Hình | Chuyển động | Âm thanh | Ghi chú |
|---|---|---|---|---|
| **Vào phiên** | Đặt kim đĩa than, đèn bàn bật | Tay kim hạ 600ms, đèn opacity 0→1 400ms | Tiếng kim chạm đĩa + crackle fade-in 1.5s + nhạc vào | "Mặt A" = 1 phiên 25 phút |
| **Chuyển câu/màn** | Lá thư/sticky note mới trượt từ chồng giấy | translate + rotate ±1.5°, 420ms spring mềm (damping cao) | Lật giấy mềm (low-pass) | Camera pan nhẹ 8px |
| **Tap** | Nút như **phím cơ êm**: lún 2px, bóng co | 60ms xuống / 120ms lên | "thock" trầm nhỏ (pool 4, rate ±6%) | Phản hồi ≤100ms |
| **Đúng** | Đốm sáng ấm bay lên từ thẻ, mèo vẫy đuôi, đèn sáng +5% | 5–8 hạt, 700ms | Kalimba 1 nốt ngũ cung | Không chữ "CORRECT!" to |
| **Sai** | Thẻ "thở dài" scale .98 → 1; đáp án đúng hiện trên sticky note vàng | 300ms | 1 nốt thấp mềm (kalimba C2), không buzzer | Không đỏ gắt: dùng `--rose`/`--note-wrong` |
| **Combo 3/5/10** | Chuông gió rung; cây nảy 1 lá; hơi nước dày hơn | — | Nốt leo dần (C→D→E→G→A→C'), combo 10: chuông gió hợp âm | Âm luôn hoà với nhạc nền (ngũ cung) |
| **Nghỉ (pomodoro)** | Cốc hết hơi → "đi pha trà": cảnh mờ, mưa nhỏ lại | | Nhạc ducking −6dB | |
| **Kết thúc phiên** | Kim đĩa nhấc lên, **mưa tạnh dần**, cửa sổ hửng sáng; tổng kết = polaroid kẹp lên dây đèn | Đĩa giảm tốc 800ms | **Vinyl stop**: howler `rate` 1→0.5 trong 600ms rồi fade; crackle còn 2s | Cảm giác "xong việc, nhẹ nhõm" |
| **Lên level** | **Mở khoá đồ vật trong phòng** (đèn mới, poster, chậu cây, mèo thứ 2) — kiểu Kind Words/Unpacking | Đồ vật "pop" vào chỗ 350ms + bụi lấp lánh | Hộp mở + chuông | Phòng là tiến trình dài hạn hữu hình |
| **Streak ngày** | Lịch treo tường xé 1 tờ | | Xé giấy | |

---

## F. Bẫy + ngưỡng — LOFI

| Bẫy | Ngưỡng / cách tránh |
|---|---|
| **"Buồn ngủ"** | Nhạc 70–90 BPM, tránh <65; UI accent `--lamp` bão hoà đủ; phản hồi tap ≤100ms; phiên 25 phút + nghỉ 5; có **chế độ ngày** (nền `#F5ECE0`) tự bật trước 17h; câu hỏi "khó" xen nhịp nhanh hơn; nhắc đứng dậy sau 2 pomodoro. |
| Video nền | **Cấm** (Low Power Mode chặn autoplay; không phản ứng được sự kiện). |
| Canvas mưa nặng | 1 canvas cắt theo khung cửa sổ; 30fps; DPR ≤1.5; ≤60 vệt + ≤25 giọt; dừng khi `document.hidden`; reduced-motion → ảnh tĩnh; tự hạ cấp khi frame >20ms. |
| `filter: blur()` động | **Cấm** trên hơi nước/ánh đèn; blur sẵn trong PNG. `backdrop-filter` chỉ cho 1 panel nhỏ, không trên vùng cuộn. |
| `mix-blend-mode` | Không dùng cho ánh đèn/grain trên lớp fixed (bug WebKit). Ánh đèn = gradient có alpha. |
| Chữ trên nền tối lâu | Nội dung học đặt trên **giấy kem** (`--note-ink` 11.59:1), không đặt đoạn dài trực tiếp trên `--room`. Chữ trên tối ≥ `#C9BBD0` (8.31:1). |
| Âm nền gây mệt | Mưa + crackle ≤ −18 LUFS tương đối so với SFX; nút tắt từng lớp; crackle mặc định nhỏ (crackle liên tục gây khó chịu sau 20 phút). |
| Nhạc vi phạm license | Chỉ CC0 (HoliznaCC0) / Pixabay (kết hợp) / track CC BY có ghi công; **không** Chillhop, Lofi Girl, FMA "ND" nếu cần cắt loop. |
| Ảnh AI lệch tông | Quy trình D.4; một key art mẹ; palette khoá. |
| Pin | Tổng animation liên tục: 1 canvas + ≤4 CSS loop. Mục tiêu: không vượt ~10% CPU trên iPhone khi nhàn rỗi **[ĐX]**, đo bằng Safari Web Inspector Timeline. |

---

# PHẦN III — DÙNG CHUNG CHO 2 SKIN

## 1. Kiến trúc âm thanh đề xuất **[ĐX]**
- `sfxBank[skin][event] = { files: [...], rate: [0.92,1.08], vol: [-2,0] dB, noRepeat: true }`.
- Paper: khô, gần, không reverb. Lofi: low-pass + reverb phòng nhỏ.
- Cùng 1 grammar sự kiện (`tap / correct / wrong / combo(n) / transition / sessionEnd / levelUp`), mỗi skin cung cấp "từ vựng" riêng → đổi skin không đổi logic game.

## 2. Ngân sách tài nguyên mỗi skin **[ĐX]**
| Hạng mục | Paper | Lofi |
|---|---|---|
| Ảnh | ≤150KB (grain, mask dấu, mask chì, kẹp) | ≤400KB (phòng, cửa sổ, sprite mèo/hơi/đĩa) |
| Font thêm | 1 serif + 1 tay + 1 stencil, chỉ subset latin + vietnamese, 1–2 weight | 1 tròn + 1 tay |
| SFX | ≤400KB | ≤600KB (ambience lặp dài hơn) |
| Nhạc | không | stream/lazy-load, không precache cả album |

## 3. Trợ năng
- `prefers-reduced-motion`: tắt rung/flash/parallax/mưa động; giữ âm và đổi màu.
- Đúng/sai phân biệt bằng **hình + âm + chữ**, không chỉ màu.
- Mọi chữ "viết tay" quan trọng (đáp án đúng) có bản text thường cho screen reader.

---

## NGUỒN (đã dùng; nhóm theo chủ đề)

**IELTS / phòng thi thật**
1. [IELTS Listening & Reading Answer Sheet (PDF mẫu)](https://languageadvisor.net/wp-content/uploads/2024/06/IELTS-Listening-Reading-Answer-Sheet.pdf)
2. [IDP Canada – Paper-based IELTS (bút bi đen từ 01/05/2025)](https://ielts.idp.com/canada/about/which-test-do-i-take/paper-based-ielts)
3. [British Council – IELTS on paper](https://takeielts.britishcouncil.org/what-is-ielts/how-it-works/test-modes/ielts-on-paper)
4. [British Council – IELTS on computer: how it works (timer, notes, highlight)](https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-on-computer/how-it-works)
5. [British Council blog – IELTS on computer updates (notes cửa sổ bên phải)](https://takeielts.britishcouncil.org/blog/ielts-on-computer-changes-updates)
6. [IDP – Key features of IELTS on computer](https://ielts.idp.com/mauritius/about/news-and-articles/article-key-features-of-ielts-on-computer)
7. [Wikipedia – Optical mark recognition](https://en.wikipedia.org/wiki/Optical_mark_recognition)
8. [Nippon.com – Maru và batsu](https://www.nippon.com/en/guide-to-japan/cs00032/maru-and-batsu-circles-and-crosses-for-saying-yes-and-no.html)
9. [Mama Lisa – cách giáo viên chấm đúng/sai khắp thế giới](https://www.mamalisa.com/blog/how-teachers-mark-correct-and-incorrect-answers-around-the-world)

**Game / tác phẩm**
10. [Game Developer – Road to IGF: Papers, Please](https://gamedeveloper.com/design/road-to-the-igf-lucas-pope-s-i-papers-please-i-)
11. [First Person Scholar – Strategic Ambiguity (Papers, Please interface)](https://www.firstpersonscholar.com/?p=3918)
12. [Alan Zucconi – Shader Showcase: Obra Dinn](https://www.alanzucconi.com/?p=10365)
13. [Game Developer – Lucas Pope & dither-punk](https://www.gamedeveloper.com/design/lucas-pope-and-the-rise-of-the-1-bit-dither-punk-aesthetic)
14. [Game Developer – Inscryption / Daniel Mullins](https://gamedeveloper.com/design/inscryption---daniel-mullins-games)
15. [DiGRA – From Paper to Pixels: Horrific Remediation in Inscryption](https://dl.digra.org/index.php/dl/article/view/2474)
16. [Game Developer – Shu Takumi Q&A (rung màn/flash)](https://www.gamedeveloper.com/game-platforms/q-a-i-ghost-trick-i-s-shu-takumi-on-crafting-mysteries-and-strong-characters)
17. [MoeGamer – How Ace Attorney does so much with so little](https://moegamer.net/2024/02/18/how-ace-attorney-does-so-much-with-so-little/)
18. [Game Developer – Heaven's Vault reinvents adventure games](https://gamedeveloper.com/design/boldly-she-rode-how-i-heaven-s-vault-i-reinvents-adventure-games)
19. [Kinephanos – Fold, Flip, Stick: Paper Mario](https://www.kinephanos.ca/2015/fold-flip-stick/)
20. [Game Informer – Crafting the world of Tearaway](https://gameinformer.com/b/news/archive/2013/03/28/media-molecule-talks-about-crafting-the-world-of-tearaway.aspx)
21. [Audiokinetic – Unpacking the Fun Behind the Foley](https://www.audiokinetic.com/en/blog/unpacking-the-fun-behind-the-foley)
22. [Game Developer – Coffee Talk Devlog #1](https://www.gamedeveloper.com/design/coffee-talk-devlog-1-how-the-game-came-to-be---the-seed-the-anxiety-and-the-belief-of-design-by-subtraction)
23. [Wikipedia – Kind Words](https://www.wikipedia.org/wiki/Kind_Words_(video_game))
24. [Game Developer – Spiritfarer design](https://gamedeveloper.com/design/inside-the-thoughtful-design-of-thunder-lotus-i-spiritfarer-i-)
25. [UX Collective – Animal Crossing: delight by design](https://uxdesign.cc/animal-crossing-delight-by-design-e2c0a1a4d462)
26. [Audiokinetic – ACNH playable by the totally blind](https://www.audiokinetic.com/en/blog/animal-crossing-is-playable-by-the-totally-blind)
27. [Game Developer – Chicory](https://gamedeveloper.com/game-platforms/bringing-out-players-creativity-in-the-wondrous-i-chicory-a-colorful-tale-i-)
28. [Wikipedia – Lofi Girl](https://en.wikipedia.org/wiki/Lofi_Girl)
29. [The Next Web – Poolside FM](https://thenextweb.com/news/retro-os-mac-windows-music-poolside)
30. [TechRadar – Rainy Mood](https://www.techradar.com/reviews/rainy-mood)
31. [Genbeta – I Miss My Cafe](https://www.genbeta.com/web/echas-ambiente-cafeterias-esta-tu-web-sonidos-para-trabajar-estudiar-relajarte)
32. [Basic Apple Guy – Endel](https://basicappleguy.com/basicappleblog/endel)
33. [Gridfiti – lofi.co đóng cửa & lựa chọn thay thế](https://gridfiti.com/lofi-co-alternatives)
34. [Flocus – Soundscapes](https://flocus.com/features/soundscapes)

**Web / kỹ thuật / hiệu năng**
35. [Design Details – 20 Best Editorial Websites (2026)](https://designdetails.io/collections/editorial-websites)
36. [Paper Shaders – Paper Texture](https://shaders.paper.design/paper-texture) · [npm @paper-design/shaders-react](https://npmjs.com/package/@paper-design/shaders-react)
37. [Codrops – Designing in Paper as a Developer](https://tympanus.net/codrops/?p=124140)
38. [Codrops – Rain & Water Effect Experiments](https://tympanus.net/codrops/2015/11/04/rain-water-effect-experiments/)
39. [npm – raindrop-fx](https://www.npmjs.com/package/raindrop-fx) · [GitHub – rainyday.js](https://github.com/Shijir/rainyday.js)
40. [Jonathan Stephens – Advanced Risograph Techniques](https://jonathanstephens.us/play/riso/)
41. [MDN – mix-blend-mode](https://developer.mozilla.org/en-US/docs/Web/CSS/mix-blend-mode)
42. [GreenSock forum – feTurbulence mobile performance](https://greensock.com/forums/topic/33075-gsap-and-feturbulence-mobile-performance/)
43. [WebKit bug 291190 (grain filter Safari)](https://bugs.webkit.org/show_bug.cgi?id=291190) · [WebKit bug 258007 (blend mode trong transition)](https://auto-bugs.webkit.org/show_bug.cgi?id=258007)
44. [WebKit bug 216887 – autoplay bị chặn ở Low Power Mode](https://bugs.webkit.org/show_bug.cgi?id=216887)
45. [Chrome Developers – Visually texture content (mask-image)](https://developer.chrome.com/docs/modern-web-guidance/guides/visual-design/visually-texture-content)
46. [GitHub – StPageFlip](https://github.com/Nodlik/StPageFlip) · [web.dev – 20 Things page flip](https://web.dev/20things-pageflip)
47. [Alvaro Montoro – Typewriter effect with CSS](https://alvaromontoro.com/blog/67987/typewriter-effect-with-css)
48. [Josh Comeau – Sprites](https://www.joshwcomeau.com/animation/sprites/) · [Telerik – Animating performantly in CSS](https://www.telerik.com/blogs/animating-performantly-in-css)
49. [Harvard – Use sufficient color contrast](https://accessibility.huit.harvard.edu/use-sufficient-color-contrast.md) · [W3C – SC 1.4.6 Contrast Enhanced](https://www.w3.org/WAI/WCAG21/Understanding/contrast-enhanced)
50. [bushe.co – SVG torn paper edge generator](https://bushe.co/tools/svg-torn-paper-edge-generator/)

**Âm thanh / nhạc / asset / license**
51. [Kenney – Interface Sounds (CC0)](https://kenney.nl/assets/interface-sounds) · [Kenney – RPG Audio (CC0)](https://kenney.nl/assets/rpg-audio)
52. [Sonniss – GDC Bundle License v2.0](https://sonniss.com/gdc-bundle-license)
53. [OpenGameArt – 10 book page flips (CC0)](https://opengameart.org/content/10-book-page-flips)
54. Freesound CC0 (từng file liệt kê ở mục I.D.2 và II.D.2)
55. [Babel (Uppsala) – Pitch variation for audio budget](https://babel.speldesign.uu.se/2018/03/01/2018-03-01-maximizing-your-audio-budget-using-pitch-variation/) · [Godot – AudioStreamRandomizer](https://docs.godotengine.org/en/latest/classes/class_audiostreamrandomizer.html)
56. [FMA – HoliznaCC0 Winter Lofi](https://freemusicarchive.org/music/holiznacc0/winter-lofi) · [HoliznaCC0 Bandcamp](https://holiznacc0.bandcamp.com/track/lighter-than-air)
57. [Pixabay – Content License](https://pixabay.com/en/service/license/)
58. [Chillhop – Creators](https://chillhop.com/creators) · [Chillhop – Creator ToS](https://chillhop.com/about/creator-terms-of-service/)
59. [Lofi Girl – AI policy](https://www.lofigirl.com/ai) · [NPR – Lofi Girl & copyright 2022](https://www.npr.org/2022/07/15/1111771297/lofi-girl-disappeared-reigniting-debate-on-youtubes-copyright-policy)
60. [Bitglow – Pixel Interior Bedroom](https://bitglow.itch.io/pixelinterior-bedroom) · [Toffeecraft – Pixel Rooms](https://toffeecraft.itch.io/pixel-rooms) · [OpenGameArt – Animated Lofi BG](https://opengameart.org/content/animated-lofi-pixel-art-background-320x180)
61. [Playgama – unified palette for AI-generated art](https://playgama.com/blog/business-faqs/how-to-enforce-a-unified-color-palette-across-ai-generated-g/)
62. Google Fonts CSS2 API (`fonts.googleapis.com/css2?family=…`) — tra trực tiếp ~200 họ font, 28/11/2026.

---

## VIỆC CÒN MỞ (cho bước sau)
1. Chọn tay file Freesound cho: mưa, quán cà phê, gõ phím cơ êm, chuông gió, marimba, tẩy, xé giấy, kẹp giấy (bị rate-limit trong đợt này); nghe thử và ghi ID + license vào `11-ASSETS.md`.
2. Mở tay trang OpenGameArt "Animated Lofi BG" (403 với bot) để xác nhận CC0 và nội dung.
3. Kiểm `@fontsource` có gói cho: Patrick Hand, Itim, Cousine, Xanh Mono, Black Ops One, Nunito, Playwrite VN (và có file `vietnamese-*`).
4. Prototype 1 màn mỗi skin (Paper: tô ô + chấm bút đỏ + con dấu; Lofi: cửa sổ mưa canvas + mèo + kalimba) và **đo trên iPhone thật** (Safari Timeline, Low Power Mode bật/tắt).
5. Xem GDC talk A Short Hike và Inscryption post-mortem nếu cần chi tiết render.
