# Lexicon Arcade V3 — Master Asset, SFX, VFX, UI/UX & Game-Feel Blueprint (Ultra Edition)

> **Dự án:** Lexicon Arcade V3 (React PWA học IELTS Academic Band $6.0 \to 8.0+$, cá nhân, phi lợi nhuận).
> **Thiết bị ưu tiên:** iPhone màn hình `@3x` ($390 \times 844\text{ pt}$ và $375 \times 667\text{ pt}$), hỗ trợ đầy đủ Dark & Light Theme (+ 3 preset giấy đọc), kế tiếp là iPad/Desktop.
> **Phong cách cốt lõi:** **Focus Arcade Pastel** kết hợp **Soft 3D Pastel** — rõ ràng & thân thiện (Duolingo), thẻ bài sống động & đếm điểm đã tai (Balatro), ấm áp thủ công (Stardew Valley), tôn trọng người học & nhịp thở (Celeste). **Tuyệt đối chỉ học cảm giác/nguyên lý, không lấy asset thương mại.**
> **Khu vực làm việc của Agent:** Chỉ ghi vào khu chờ `D:\English-assets\`. Không sửa trực tiếp code hay `D:\English\public\assets\`.

---

## 1. Triết lý UI/UX & Kiến trúc "Hai Vùng Sinh Thái" (Two-Zone Architecture)

Một app luyện thi IELTS 8.0 rất dễ thất bại nếu làm quá khô khan (nhanh chán) hoặc quá màu mè (mất tập trung khi đọc Reading 900 chữ). Lexicon Arcade V3 giải quyết triệt để bằng cách chia cứng giao diện thành **2 vùng sinh thái** và **3 chế độ giấy đọc**:

### 1.1. Hai vùng bất khả xâm phạm

1. **Vùng Arcade Chrome (Hub, Hôm nay, Band Gate, Boss Bar, Streak, Huy hiệu, Recap, Onboarding):**
   - Thỏa sức áp dụng **Soft 3D Pastel**: icon Fluent 3D nổi mềm, nút bấm 3D kiểu "tactile squishy" (viền đáy dày $3\text{--}4\text{ px}$ đậm hơn bề mặt $15\%$, khi chạm lún xuống đúng $3\text{ px}$), nền SVG blob/mesh pastel siêu nhẹ ($\le 20\text{ KB}$) phủ lớp *paper grain* mờ $2.5\%$, hạt VFX mềm (sao, tim, cánh hoa, bong bóng) và hiệu ứng thẻ Foil Pastel cho các mốc Band cao.
2. **Vùng Sacred Study Canvas (Bài đọc Reading, Đề Listening, Ô gõ Dictation/Writing, Câu hỏi TFNG/Headings):**
   - **Sạch $100\%$**: Nền phẳng dịu mắt, **0 hoa văn, 0 hình nền, 0 hạt bay, 0 hoạt ảnh lặp ngầm**.
   - Độ tương phản chữ đạt chuẩn WCAG AAA ($\ge 7:1$). Chiều rộng dòng văn bản tối ưu đọc học thuật ($58\text{--}72$ ký tự/dòng trên iPad/Desktop; đệm mép $16\text{--}20\text{ px}$ trên iPhone).
   - Mọi phản hồi đúng/sai đều khoanh vùng trong thẻ đáp án hoặc thanh tiến độ đỉnh màn hình, thời lượng $< 450\text{ ms}$, cam kết **Zero Cumulative Layout Shift** (dòng chữ đang đọc không bao giờ bị giật nhảy).

### 1.2. Hệ thống Design Tokens (Light, Matcha Reading & Dark Twilight)

Agent bắt buộc kiểm thử mọi asset trên nền Sáng và Tối chuẩn dưới đây khi dựng `contact-sheet`:

| Token | Light ("Cream Paper") | Reading Preset ("Matcha Mist") | Dark ("Twilight Lavender") | Vai trò UI |
| ----- | ----- | ----- | ----- | ----- |
| `--bg-canvas` | `#FAF8F5` | `#F3F7F2` | `#161822` | Nền vùng chữ học (Sacred Canvas) |
| `--bg-surface` | `#FFFFFF` | `#FAFCF9` | `#1F2233` | Thẻ bài, card chế độ, bottom sheet |
| `--bg-arcade-tint` | `#F2ECFF` | `#EAF4EC` | `#242038` | Nền khu vực Hub/Arcade Chrome |
| `--border-soft` | `#E6E2DA` | `#DCE6DC` | `#2E334B` | Viền thẻ mềm $1.5\text{ px}$ |
| `--text-primary` | `#1E2230` | `#1D2922` | `#F3F4F9` | Chữ chính (đọc bài dài không mỏi mắt) |
| `--text-muted` | `#636A80` | `#5C6F63` | `#9CA3BA` | Nhãn phụ, metadata, phiên âm IPA |
| `--accent-mint` | `#58CC9C` (đáy `#3AA67A`) | `#4FBF90` (đáy `#35996F`) | `#6EE7B7` (đáy `#34D399`) | Đúng (Correct), Band progress, hoàn thành |
| `--accent-peach` | `#FF9E7D` (đáy `#E07A58`) | `#FF9E7D` (đáy `#E07A58`) | `#FDA481` (đáy `#F47C54`) | Streak, Combo, cảnh báo nhẹ |
| `--accent-lavender` | `#9B87F5` (đáy `#7963D9`) | `#8E7CE8` (đáy `#6D5AC9`) | `#B4A5FF` (đáy `#8B78E6`) | CTA chính, Band Gate, XP, Paraphrase |
| `--accent-rose` | `#F47C98` (đáy `#D45B78`) | `#ED7490` (đáy `#CC5672`) | `#FB8DA7` (đáy `#E15D7D`) | Sai (Wrong — mềm, cấm dùng đỏ gắt `#FF0000`) |
| `--accent-butter` | `#FFD166` (đáy `#E5B13E`) | `#F5C758` (đáy `#D9A736`) | `#FFE082` (đáy `#F5C242`) | Huy hiệu, Ăn may, từ vựng Band 8.0+ |

### 1.3. Luật Công Thái Học iPhone PWA (`@3x`, Thumb Zone & Bàn Phím Ảo)

Phần này bổ sung những "điểm mù UX" rất hay gặp khi dùng app học tiếng Anh trên iPhone:

- **Độ phân giải `@3x` bắt buộc:** Icon hiển thị $32\text{ pt}$ phải dùng nguồn gốc $\ge 96\text{ px}$ (chuẩn Fluent $256\text{ px} \to$ xuất `96 / 192 / 288 px`). Không bao giờ phóng raster quá $1.0\times$ cỡ gốc.
- **Vùng ngón cái (Thumb Zone) & Safe Area:** Toàn bộ nút hành động chính (Submit, Next, Mic Record, 5 chip Mổ đề) đặt ở $35\%$ dưới cùng màn hình, áp dụng `padding-bottom: max(16px, env(safe-area-inset-bottom))`. Mọi vùng chạm $\ge 44 \times 44\text{ pt}$ (khuyến nghị $48\text{ pt}$), khoảng hở tối thiểu $8\text{ pt}$.
- **Xử lý khi bàn phím iOS bật lên (`L2 Dictation`, `W1/W2`, `N3 Dịch ngược`):** Lắng nghe `window.visualViewport` để co gọn thanh Header, ẩn tạm Lexi và dính thanh công cụ gợi ý/Submit ngay sát mép trên bàn phím, đảm bảo đề bài/audio player không bao giờ bị che khuất.
- **Reading Split-Sheet trên màn nhỏ ($390 \times 844$):** Bài đọc nằm ở nửa trên có nút Highlight 1 chạm (vàng/mint/hồng pastel); câu hỏi nằm trong **Draggable Bottom Sheet** 3 nấc ($30\%$ / $55\%$ / $85\%$) trượt mượt bằng lò xo để vừa đọc passage vừa chọn TFNG/Headings không cần cuộn lên xuống chóng mặt.
- **Typography tiếng Việt chuẩn chỉnh:**
  - **Display / Arcade / Số điểm:** `Baloo 2` (đang dùng) với `font-variant-numeric: tabular-nums` cho mọi đồng hồ, XP, combo.
  - **Reading / Writing Body:** `Lexend` (tối ưu khả năng phân tách chữ cái khi đọc nhanh) hoặc `Be Vietnam Pro` / `Nunito` / `Quicksand`. **Cấm tuyệt đối `Fredoka`** (thiếu dấu tiếng Việt).
  - **Chuỗi test glyph bắt buộc cho Nhóm H:**
    `ẠẢÃÀÁÂẦẤẬẨẪĂẰẮẶẲẴĐÊỀẾỆỂỄÔỒỐỘỔỖƠỜỚỢỞỠƯỪỨỰỬỮỲÝỴỶỸ ạảãàáâầấậẩẫăằắặẳẵđêềếệểễôồốộổỗơờớợởỡưừứựửữỳýỵỷỹ 0123456789 /ɪˈɛlts/ — “”`

---

## 2. Bản Đồ Tài Nguyên Toàn Diện (Mở Rộng từ Nhóm A–H lên Nhóm A–L)

Ngoài 8 nhóm nền tảng (**A–H**) bạn đã đặt ra, kiến trúc này mở rộng thêm **4 nhóm nâng cao (I–L)** để đạt độ hoàn thiện tương đương game indie top đầu kết hợp công cụ luyện thi IELTS 8.0 chuyên sâu.

### 2.1. Kho Nguồn Mở Đã Xác Thực (Quốc tế + Nhật Bản + Game Dev Indie)

| Hạng mục | Nguồn / Repository | Link trực tiếp | Giấy phép | Chiến lược khai thác tối ưu cho Agent |
| ----- | ----- | ----- | ----- | ----- |
| **Icon 3D cốt lõi (Nhóm A)** | `microsoft/fluentui-emoji` | https://github.com/microsoft/fluentui-emoji | **MIT** | Clone sparse chỉ lấy thư mục `3D/` và `metadata.json`. Nguồn chính cho 18 mode, huy hiệu, nhãn và `vocab-image-map.json`. |
| **Lexi & Emoji Động (Nhóm B — Tải nhanh)** | `Tarikul-Islam-Anik/Animated-Fluent-Emojis` (mirror gọn) & `microsoft/fluentui-emoji-animated` (gốc) | https://github.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis · https://github.com/microsoft/fluentui-emoji-animated | **MIT** | Repo gốc Microsoft dùng Git LFS nặng $\approx 5\text{--}10\text{ GB}$ $\implies$ dùng `GIT_LFS_SKIP_SMUDGE=1` + `git lfs pull --include=...` hoặc kéo trực tiếp từng file APNG/WebP từ mirror gọn. |
| **3D Clay Phụ Trợ (Mở rộng Nhóm A/C/I)** | **3Dicons.co** (`realvjy/3dicons`) & **Shapefest** (free) | https://3dicons.co · https://github.com/realvjy/3dicons | **CC0** | Phong cách Soft 3D Clay gần nhất với Fluent 3D! Dùng bổ sung cho các đồ vật trừu tượng/học thuật (cúp đặc biệt, sách mở, huy hiệu cổng Band Gate) mà bộ emoji không có góc đẹp. |
| **Minh hoạ Vector (Nhóm C)** | unDraw · Storyset · Open Peeps · Humaaans · Blush · DrawKit (free) · CocoMaterial | https://undraw.co · https://storyset.com · https://www.openpeeps.com · https://cocomaterial.com | MIT / CC0 / Free (ghi công) | Ưu tiên **ghép cảnh Soft 3D** (Fluent 3D + nền pastel SVG); vector flat chỉ dùng cho Onboarding/Empty/Task 1 và phải đổi màu theo bảng Token mục 1.2. |
| **Nền Pastel & Noise (Nhóm D & K)** | fffuel · Haikei · Hero Patterns · SVG Backgrounds | https://www.fffuel.co · https://haikei.app · https://heropatterns.com | CC0 / Free | Xuất 4–6 nền SVG pastel ($\le 20\text{ KB}$) + 1 tileable paper grain texture siêu nhẹ ($\le 5\text{ KB}$) cho cảm giác giấy ấm. |
| **VFX & Particles (Nhóm E)** | Kenney Particle Pack · LottieFiles Free · Rive Community · Lordicon (free JSON) | https://kenney.nl/assets/particle-pack · https://lottiefiles.com · https://rive.app/community | CC0 / MIT / Free | 7–10 hạt texture trắng ($\le 64\text{ px}$ PNG) + 4–6 `.lottie` ($\le 150\text{ KB}$) cho các mốc lớn. |
| **UI SFX Chuẩn Game (Nhóm F)** | Kenney (`Calinou/kenney-interface-sounds`, `kenney-ui-audio`, `kenney-impact-sounds`) · `kapishdima/soundcn` · `DevsDaddy/Unity-UI-Audio-Collection` · **React Bits Sound Lab** | https://github.com/Calinou/kenney-interface-sounds · https://github.com/kapishdima/soundcn · https://reactbits.dev | CC0 / MIT | **Lưu ý bắt buộc:** Trong `soundcn`, **LỌC BỎ hoàn toàn** thư mục âm thanh World of Warcraft! |
| **SFX Cozy Kiểu Nhật (Mở rộng Nhóm F)** | **Koukaon Lab (効果音ラボ)** · **OtoLogic** · **MaouDamashii** | https://soundeffect-lab.info · https://otologic.jp · https://maou.audio | Free (cá nhân & phi thương mại, ghi công) | Kho âm thanh UI/game Nhật Bản huyền thoại: tiếng nút bấm gỗ, bong bóng, chuông thủy tinh, lật trang, lên cấp cực mềm chuẩn phong cách Nintendo/Cozy. |
| **ASMR Foley & Ambient Mixer (Nhóm G & J)** | Freesound (CC0/CC BY/BY-NC) · Pixabay Sounds/Music · Mixkit · Sonniss GDC · **BBC Sound Effects** (cá nhân phi lợi nhuận) | https://freesound.org · https://pixabay.com · https://mixkit.co · https://sound-effects.bbcrewind.co.uk | CC0 / CC BY / BY-NC / Free personal | Lấy tiếng marimba, kalimba, gỗ, bong bóng, 2–3 bài lo-fi pastel ($\le 1.5\text{ MB}$), và **5 loop Foley nền** (mưa nhẹ, thư viện, bút chì, cafe, gió) để trộn khi học. |
| **Procedural SFX Synth (Nhóm F)** | **ZzFX** (`KilledByAPixel/ZzFX`) · jsfxr | https://github.com/KilledByAPixel/ZzFX | **MIT** | Tự sinh tiếng `text-blip` ($\le 30\text{ ms}$), `score-tick`, `keystroke-thock` siêu nhẹ, không tốn dung lượng tải. |
| **Glyph Hệ thống & Font (Nhóm H)** | Lucide · Phosphor · Tabler · Google Fonts / Fontsource | https://lucide.dev · https://phosphoricons.com · https://fonts.google.com | MIT / OFL-1.1 | Icon nét tròn mềm (`strokeWidth: 2`, `strokeLinecap: round`) cho nút điều hướng; Font `woff2` subset `vietnamese + latin`. |

---

### 2.2. Nhóm A — Bill of Materials Chuẩn Soft 3D & Auto Vocab Map

#### A1. Ánh xạ 18 Mode học (Mỗi mode 1 Fluent Emoji 3D riêng biệt, đọc rõ ở $32\text{ px}$)

| Mã Mode | Tên Mode | Ứng viên #1 (Fluent 3D) | Ứng viên #2 / #3 để so sánh | File đầu ra (`picked/icons/`) |
| ----- | ----- | ----- | ----- | ----- |
| **V1** | Daily Run | `Running shoe` | `Comet` / `High voltage` | `icon-mode-v1.webp` |
| **V2** | Collocation | `Puzzle piece` | `Link` / `Magnet` | `icon-mode-v2.webp` |
| **V3** | Paraphrase | `Magic wand` | `Repeat button` / `Sparkles` | `icon-mode-v3.webp` |
| **R1** | TFNG | `Balance scale` | `Check mark button` / `Magnifying glass tilted left` | `icon-mode-r1.webp` |
| **R2** | Headings | `Bookmark tabs` | `Label` / `Card index dividers` | `icon-mode-r2.webp` |
| **L1** | Trap | `Mouse trap` | `Bomb` / `Spider web` | `icon-mode-l1.webp` |
| **L2** | Dictation | `Headphone` | `Keyboard` / `Studio microphone` | `icon-mode-l2.webp` |
| **W1** | Essay | `Fountain pen` | `Scroll` / `Memo` | `icon-mode-w1.webp` |
| **W2** | Sprints | `Stopwatch` | `Hourglass not done` / `Fire` | `icon-mode-w2.webp` |
| **S1** | Mock Examiner | `Microphone` | `Speaking head` / `Speech balloon` | `icon-mode-s1.webp` |
| **S2** | 3-Second | `Alarm clock` | `Rocket` / `High voltage` | `icon-mode-s2.webp` |
| **X1** | Exam Room | `Classical building` | `Graduation cap` / `Clipboard` | `icon-mode-x1.webp` |
| **N1** | Error Boss | `Alien monster` | `Japanese ogre` / `Dragon` | `icon-mode-n1.webp` |
| **N2** | Overview Forge | `Hammer` | `Bar chart` / `Compass` | `icon-mode-n2.webp` |
| **N3** | Dịch ngược | `Counterclockwise arrows button` | `Left-right arrow` / `Globe showing Asia-Australia` | `icon-mode-n3.webp` |
| **N4** | Vườn input | `Seedling` | `Potted plant` / `Blossom` | `icon-mode-n4.webp` |
| **N5** | Prosody Lab | `Musical notes` | `Test tube` / `Control knobs` | `icon-mode-n5.webp` |
| **N6** | Học ngược | `Telescope` | `Compass` / `Brain` | `icon-mode-n6.webp` |

#### A2. Nhãn Mổ đề (5), Mã lỗi ($\approx 15$), Kỹ năng (4), Four Strands (4), Band Gate (4) & Huy hiệu ($\approx 20$)

- **5 Nhãn Mổ đề (Post-Mortem):** Hiểu được (`Light bulb`), Ăn may (`Four leaf clover`), Bị bẫy (`Hook`), Mất tập trung (`Cloud`), Thiếu từ (`Open book`).
- **4 Kỹ năng:** Listening (`Headphone`), Reading (`Books`), Writing (`Memo`), Speaking (`Studio microphone`).
- **4 Mạch học (Four Strands):** Meaning Input (`Ear`), Meaning Output (`Megaphone`), Language-Focused (`Microscope`), Fluency (`Dashing away` / `Wind face`).
- **4 Band Gate (6.5 / 7.0 / 7.5 / 8.0):** `3rd place medal` $\to$ `2nd place medal` $\to$ `1st place medal` $\to$ `Crown` (kèm biểu tượng cổng: `Door`, `Key`, `Castle`, `Gem stone`).
- **Gamification cốt lõi:** Streak (`Fire` + biến thể màu xanh/tím ở mốc 30/100 ngày bằng CSS filter nhẹ), Freeze (`Snowflake`), Mục tiêu ngày (`Bullseye`), XP (`Glowing star`), Combo (`Comet`), Boss (`Alien monster` / `Crossed swords`).
- **15 Mã lỗi Ngữ pháp & Phát âm:** Mạo từ (`Input latin letters`), Số nhiều (`Input numbers`), Thì (`Mantelpiece clock`), Dạng từ (`Wrench`), Giới từ (`Compass`), Collocation (`Puzzle piece`), Âm cuối (`Speaker high volume`), Trọng âm (`Musical score`), Chính tả (`Pencil`), Dấu câu (`Exclamation question mark`), Liên từ (`Chains`), Câu phức (`Yarn`), Ngữ điệu (`Chart increasing`), Mạch lạc (`Straight ruler`), Lặp từ (`Recycling symbol`).
- **20 Huy hiệu thành tích:** `Trophy`, `Military medal`, `Gem stone`, `Crystal ball`, `Rocket`, `Owl`, `Brain`, `Flexed biceps`, `Hundred points`, `Party popper`, `Reminder ribbon`, `Shield`, `Key`, `Wrapped gift`, `Star-struck`, `Sparkling heart`, `Sun`, `Crescent moon`, `Rainbow`, `Graduation cap`.

#### A3. Pipeline Tự Động Tạo `vocab-image-map.json` ($600\text{--}1{,}000$ Danh từ cụ thể)

Agent chạy script quét toàn bộ `assets/*/metadata.json` của `microsoft/fluentui-emoji`:
1. Lọc nhóm **Concrete Nouns** (Animals, Nature, Weather, Food, Objects, Science, Architecture, Transport, Body, Clothing, Instruments, Tools), loại bỏ cảm xúc trừu tượng và cờ.
2. Ghép với danh sách danh từ phổ biến IELTS Academic + CEFR A2–C1, gán `confidence` ($1.0$ = khớp chính xác tên `cldr`, $0.85$ = khớp `keywords` đầu tiên, $0.70$ = khớp đồng nghĩa gần nhất).
3. Xuất `D:\English-assets\vocab-image-map.json` gồm các trường: `headword`, `fluent_name`, `category`, `asset_path`, `confidence`.

---

### 2.3. Nhóm B — Nâng cấp Hệ Sinh Thái Mascot "Lexi" (Living Companion System)

Không chỉ dừng ở 8 ảnh tĩnh hay APNG lặp đơn điệu, Lexi được thiết kế thành **bạn đồng hành có cảm xúc và tiến hoá theo Band**, đảm bảo $100\%$ đồng nhất nét vẽ Fluent 3D (không dùng AI sinh, không trộn nét):

| Trạng thái Lexi | Nguồn Fluent Emoji Animated (APNG $\to$ Animated WebP $\le 300\text{ KB}$) | Phụ kiện ghép Soft 3D (từ cùng bộ Fluent 3D) | Ngữ cảnh xuất hiện & Micro-interaction |
| ----- | ----- | ----- | ----- |
| `idle` | `Cat face` | — | Nhịp thở CSS (`scaleY: 1.0 → 1.025`, $3.2\text{ s}$); **Easter Egg:** chạm tay vào Lexi ở màn Hub sẽ nảy nhẹ + phát tiếng *purr* ASMR + bắn 3 hạt tim pastel! |
| `chao` | `Grinning cat` | `Waving hand` nhỏ góc dưới | Mở app lần đầu trong ngày, chào theo khung giờ (Sáng/Chiều/Đêm). |
| `vui` | `Grinning cat with smiling eyes` | `Sparkles` | Trả lời đúng chuỗi 3+ câu hoặc đạt chuẩn tốc độ. |
| `an-mung` | `Cat with tears of joy` / `Smiling cat with heart-eyes` | `Party popper` + `Confetti ball` | Đạt mục tiêu ngày, hạ Error Boss, qua Band Gate. |
| `co-vu` | `Smiling cat with heart-eyes` | `Megaphone` / `Clapping hands` | Trước khi vào `X1 Exam Room` hoặc `S1 Mock Examiner`. |
| `dong-vien` | `Crying cat` (nhẹ) | `Teacup without handle` (đưa trà ấm) | Sai 2–3 câu liên tiếp: không phán xét, nhắc thở sâu kiểu Celeste. |
| `ngu` | `Cat face` (mắt dịu / overlay `Zzz`) | `Zzz` + `Crescent moon` | Học quá 23:30 đêm hoặc đang bật chế độ nghỉ giữ streak. |
| `suy-nghi` | `Cat face` | `Thought balloon` + `Magnifying glass` | Khi phân tích bài Writing/Speaking hoặc chờ chấm AI. |
| `tap-trung` *(Mới)* | `Cat face` | `Glasses` / `Headphone` | Ở góc nhỏ của màn chuẩn bị `L2 Dictation` / `W2 Sprint`. |
| `ngac-nhien` *(Mới)* | `Weary cat` / `Cat with wry smile` | `Exclamation mark` | Khi bị dính bẫy trong `L1 Trap` hoặc `R1 TFNG`. |
| `cam-cup` *(Mới)* | `Grinning cat` | `Trophy` | Màn Recap đạt điểm kỷ lục mới (New Personal Best). |
| `doc-sach` *(Mới)* | `Cat face` | `Open book` + `Fountain pen` | Màn Hub của Reading/Writing và `N4 Vườn input`. |

> **Hệ thống Phụ Kiện Mở Khóa theo Band Gate (Cosmetic Progression):** Khi Bang vượt qua từng cổng Band, Lexi tự mở khóa phụ kiện Fluent 3D nhỏ đeo/đặt bên cạnh: **Band 6.5** (`Glasses`), **Band 7.0** (`Headphone`), **Band 7.5** (`Graduation cap`), **Band 8.0** (`Crown`). Không tốn thêm bản vẽ nào vì đều lấy từ chính Fluent 3D!

---

### 2.4. Nhóm I *(Mở Rộng)* — Hệ Thống Thẻ Bài, Rarity Tiers & Hiệu Ứng Foil Kiểu Balatro

Để mang linh hồn "lá bài sống" của Balatro vào app IELTS mà vẫn giữ thẩm mỹ **Focus Arcade Pastel**, mọi thẻ Huy hiệu, thẻ Band Gate và thẻ Từ vựng Mastered đều có **5 bậc hiển thị (Rarity Visual Tiers)** bằng CSS + 1 texture noise/holo siêu nhẹ ($\le 8\text{ KB}$):

| Bậc (Tier) | Áp dụng cho | Viền & Bề mặt Pastel | Hiệu ứng ánh sáng (CSS/SVG, chạy mượt 60fps trên iPhone) |
| ----- | ----- | ----- | ----- |
| **Tier 1 — Cream** | Từ mới / Chế độ thường | Nền `--bg-surface`, viền $1.5\text{ px}$ `--border-soft` | Bóng mềm phẳng, lún nhẹ khi nhấn. |
| **Tier 2 — Mint** | Đã nhớ / Band 6.5 | Viền `--accent-mint`, nền gradient pastel $6\%$ | Ánh quét chéo nhẹ (`shimmer`) 1 lần khi mở khóa. |
| **Tier 3 — Lavender** | Thành thạo / Band 7.0 | Viền `--accent-lavender`, góc bo ánh ngọc | Nghiêng 3D nhẹ (`tilt` $\pm 6^\circ$ theo thao tác chạm) kèm phản chiếu mềm. |
| **Tier 4 — Peach Glow** | Streak 30 / Band 7.5 | Viền gradient Peach–Rose, bóng ngoài pastel | Hiệu ứng **Border Beam** (vệt sáng pastel chạy quanh viền thẻ). |
| **Tier 5 — Pastel Holo (Foil)** | Band 8.0+ / Mastered Boss / Huy hiệu hiếm | Gradient ngũ sắc pastel (`#FFD6E8`, `#D8F3DC`, `#E0C3FC`, `#FFF1C1`) | Hiệu ứng **Holographic Foil** (dùng `mix-blend-mode: color-dodge` + lớp vân chéo SVG $64\text{ px}$ di chuyển theo góc nghiêng thẻ/con trỏ — cực sang, cực đã mắt). |

---

### 2.5. Nhóm F, G & J *(Mở Rộng)* — Kiến Trúc Âm Thanh 3 Tầng (ASMR SFX + Pitch Ladder + Focus Foley Mixer)

Toàn bộ âm thanh được thiết kế theo chuẩn **ASMR Mềm (Gỗ, Marimba, Kalimba, Chuông thủy tinh, Bong bóng, Giấy)**, chuẩn hóa độ lớn **$-20\text{ LUFS}$** (`TP = -1.5 dB`), cắt im lặng đầu/cuối $\le 20\text{ ms}$, Mono $48\text{ kHz}$.

#### Tầng 1: 22 Sự kiện SFX cốt lõi (Gói vào 1 Audio Sprite $\le 400\text{ KB}$: `.webm` Opus + `.mp3` + `.json`)

Ngoài 19 âm cơ bản, bổ sung thêm **3 âm Micro-ASMR** giúp nâng tầm cảm giác sử dụng:
1. `tap-1`, `tap-2`, `tap-3`: 3 biến thể gõ gỗ/bong bóng ($25\text{--}45\text{ ms}$), phát ngẫu nhiên tránh nhàm chán.
2. `correct-base`: 1 nốt **Marimba/Kalimba C5** cực sạch để chạy **Balatro Pentatonic Pitch Ladder** (C5 $1.000 \to$ D5 $1.122 \to$ E5 $1.260 \to$ G5 $1.498 \to$ A5 $1.682 \to$ C6 $2.000$).
3. `wrong-soft`: 2 nốt mộc cầm trầm đi xuống (lọc low-pass $< 2.5\text{ kHz}$), không gây giật mình hay căng thẳng.
4. `almost-partial`: Tiếng rung nhẹ hai nốt gần nhau (đúng ý nhưng sai dạng từ/chính tả).
5. `combo-up` & `combo-break`: Arpeggio kalimba 3 nốt lên tông / tiếng xì bong bóng cực nhẹ ($-4\text{ dB}$).
6. `card-flip` & `whoosh-soft`: Tiếng lật trang giấy mượt ($90\text{ ms}$) / luồng gió lụa chuyển màn ($150\text{ ms}$).
7. `coin-xp` & `score-tick`: Tiếng hạt thủy tinh mềm / tick gỗ gọn ($18\text{ ms}$) cho bộ đếm cuộn Recap.
8. `level-up` & `daily-goal-jingle`: Hợp âm tươi sáng ($\approx 0.9\text{ s}$) / giai điệu hoàn thành mục tiêu ngày ($\le 1.6\text{ s}$).
9. `boss-hit` & `boss-defeated`: Tiếng nảy gỗ dày + ánh sáng / chuỗi chuông pha lê vỡ pastel ($\approx 1.2\text{ s}$).
10. `record-start` & `record-stop`: Bíp tròn lên tông / xuống tông cho Speaking `S1/S2`.
11. `timer-tick` & `time-up`: Gõ nhịp đồng hồ cát khẽ (10 giây cuối) / chuông bàn trà êm dịu ($\approx 0.6\text{ s}$).
12. `text-blip` & `notify-soft`: Hạt âm $\le 30\text{ ms}$ khi hiện thoại Lexi (ZzFX) / tiếng giọt nước mở huy hiệu.
13. *(Mới)* `highlight-swipe`: Tiếng bút dạ quang quét nhẹ trên giấy ($110\text{ ms}$) khi tô từ khóa Reading!
14. *(Mới)* `lexi-purr`: Tiếng mèo gừ ngắn ấm áp ($350\text{ ms}$) khi chạm vào Lexi ở Hub.
15. *(Mới)* `key-thock`: Tiếng phím cơ "creamy/thock" cực nhỏ ($20\text{ ms}$, tùy chọn tắt/bật) cho `L2 Dictation` và `W2 Sprints`.

#### Tầng 2: Nhạc nền Lo-fi Pastel (Nhóm G — mặc định TẮT)
- 2–3 track lo-fi / ambient piano–kalimba lặp mượt không nghe điểm nối (seamless loop), mã hóa `.opus` $64\text{--}96\text{ kbps}$, mỗi bài $\le 1.5\text{ MB}$.
- **Kỹ thuật Adaptive Low-Pass Filter (kiểu Celeste/Nintendo):** Khi mở màn hình Pause, Modal cài đặt hoặc bắt đầu nghe Audio Listening/ghi âm Speaking, Web Audio API tự động hạ tần số cắt (low-pass $600\text{ Hz}$) hoặc giảm mượt âm lượng xuống $0$ trong $300\text{ ms}$ (ducking), tuyệt đối không đè lên tiếng đề thi IELTS.

#### Tầng 3: Focus Foley Mixer *(Nhóm J Mở rộng — Tùy chọn ASMR khi học Reading/Writing)*
Agent săn thêm **5 file loop ngắn siêu nhẹ** ($15\text{--}30\text{ s}$ seamless loop, `.opus` $48\text{ kbps}$ $\implies$ chỉ $\approx 120\text{--}200\text{ KB}$/file) để Bang tự kéo thanh trộn âm thanh học tập:
1. `foley-rain-window.opus`: Mưa nhẹ rơi ngoài cửa sổ kính.
2. `foley-library-page.opus`: Không gian thư viện yên tĩnh, thi thoảng có tiếng lật trang rất khẽ.
3. `foley-pencil-paper.opus`: Tiếng bút chì viết nhẹ đều nhịp.
4. `foley-cozy-cafe.opus`: Tiếng quán cafe ấm, không có lời nói rõ gây phân tâm.
5. `foley-brown-noise.opus`: Tiếng ồn nâu mềm (soft brown noise) giúp khóa tập trung sâu cho Reading Passage 3.

> **Kỹ thuật sống còn cho iOS Safari PWA:** Giải mã sẵn Audio Sprite vào RAM (`AudioBuffer`), gọi `audioCtx.resume()` ở sự kiện `pointerdown` đầu tiên để độ trễ âm thanh $= 0\text{ ms}$. Với các loop dài (BGM/Foley), dùng thẻ `<audio>` hoặc MediaElementSource để tiết kiệm RAM trên iPhone.

---

### 2.6. Nhóm E & K *(Mở Rộng)* — VFX, Thư Viện React Motion & Game-Feel Specs

#### Thư viện khuyến nghị cho giai đoạn tích hợp (T3-A / NC7)
- **Motion Core:** `motion` (Framer Motion) cho Spring Physics, Shared Layout (`layoutId` trượt tab) và Bottom Sheet kéo thả.
- **Balatro Number Tally:** `@number-flow/react` cho cuộn từng chữ số XP, Band Score, Streak đồng bộ với `score-tick`.
- **Particles & Confetti:** `canvas-confetti` (tối ưu OffscreenCanvas) kết hợp 7–10 texture hạt trắng PNG $\le 64\text{ px}$ từ Kenney Particle Pack (tô màu pastel theo theme).
- **Mốc lớn:** `@lottiefiles/dotlottie-react` cho 4–6 file `.lottie` ($\le 150\text{ KB}$/file).
- **UI Primitives có sẵn MCP cho Agent:** **React Bits** (`DavidHDev/react-bits`), **Magic UI** (`magicuidesign/magicui`), **Motion Primitives** (`ibelick/motion-primitives`) — chỉ trích xuất có chọn lọc cho vùng Arcade Chrome (Tilt Card, Border Beam, Shimmer, Animated Progress).

#### Bảng Công Thức "Juice" (Chỉ animate `transform` & `opacity` để khóa 60fps)

| Sự kiện | Chuyển động (Physics) | VFX + Texture | SFX & Pseudo-Haptics iPhone |
| ----- | ----- | ----- | ----- |
| **Chạm nút 3D** | `translateY(+3px)` ($60\text{ ms}$) $\to$ spring `stiffness: 500, damping: 25` | Sóng sáng nhẹ trong bề mặt nút | `tap-1..3` (tạo ảo giác rung Taptic trên iOS Safari) |
| **Trả lời Đúng** | Nút nảy `scale: 1 → 1.04 → 1` ($220\text{ ms}$); viền sáng `--accent-mint` | 8–12 hạt `star / spark / petal` màu pastel | `correct-base` chạy Pitch Ladder theo Combo |
| **Trả lời Sai** | Lắc ngang nhẹ `x: [0, -6, 6, -4, 4, 0]` ($280\text{ ms}$), chỉ lắc thẻ đáp án | Viền chuyển mềm `--accent-rose` | `wrong-soft` |
| **Mổ đề $\to$ Error Boss** | Chọn 1 chip lỗi $\implies$ 1 chấm sáng bay theo đường cong Bézier vào biểu tượng `N1 Error Boss` | Vệt sáng mờ $300\text{ ms}$ | `coin-xp` (tông trầm nhẹ) |
| **Đánh Boss (`N1`)** | **Hitstop** $40\text{ ms}$ $\to$ thanh máu trắng tụt trễ $250\text{ ms}$ sau thanh máu hồng | 12 hạt `spark` + màn hình rung siêu nhẹ $2\text{ px}$ | `boss-hit` (khi hạ Boss: `boss-defeated` + `.lottie`) |
| **Review Paraphrase (`V3`/`R1`)** | Dây nối SVG nét đứt vẽ mượt (`pathLength: 0 → 1`, $350\text{ ms}$) nối câu hỏi với dẫn chứng | Quét highlight vàng/mint pastel lên cụm dẫn chứng | `highlight-swipe` |
| **Recap Cuối Phiên** | Thứ tự nhịp nhàng: Base XP $\to$ Combo $\times$ $\to$ Bonus $\to$ Thanh Band đầy lên | `@number-flow/react` + 1 đợt `canvas-confetti` pastel | `score-tick` $\to$ `daily-goal-jingle` |

> **Accessibility & Pin iPhone:** Khi phát hiện `prefers-reduced-motion: reduce` hoặc người dùng bật "Chế độ Tiết Kiệm / Tập Trung Tuyệt Đối", toàn bộ hạt VFX, rung nhẹ và chuyển động bay tự động chuyển thành `opacity` fade $150\text{ ms}$.

---

### 2.7. Nhóm L *(Mở Rộng)* — Bộ Visual Chuyên Biệt Cho IELTS 8.0+

Những tài nguyên nhỏ gọn dạng SVG/JSON mà các app game đại trà không có, nhưng cực kỳ giá trị cho người học mục tiêu 8.0:

1. **Bộ Khung Biểu Đồ & Sơ Đồ Task 1 (`N2 Overview Forge` & `W1`):**
   - 4–6 mẫu SVG sạch (tối ưu `svgo`, đổi màu theo theme Light/Dark) minh họa **Process Diagram** (vòng tuần hoàn/quy trình sản xuất) và **Map Before–After** (thay đổi đô thị/khuôn viên) để làm mẫu luyện viết Overview & chọn ngôn ngữ mô tả xu hướng.
   - Bộ bảng màu 5 nhánh chuẩn pastel tương phản rõ cho biểu đồ Line/Bar/Pie (đảm bảo phân biệt được ngay cả khi mù màu nhẹ: Mint `#58CC9C`, Lavender `#9B87F5`, Peach `#FF9E7D`, Sky `#5BB8FF`, Butter `#FFD166`).
2. **Bộ Biểu Tượng Phát Âm & Ngữ Điệu (`N5 Prosody Lab` & `S1/S2`):**
   - Bộ ký hiệu SVG tối giản cho **Trọng âm từ** (chấm lớn `●` / chấm nhỏ `•`), **Nối âm** (vòng cung `‿`), **Ngữ điệu câu** (mũi tên cong `↗`, `↘`, `↘↗`) và sơ đồ vị trí lưỡi/môi tối giản cho 6 cụm âm người Việt hay mất điểm ở Band 7.0–8.0 (`/θ/`, `/ð/`, `/ʃ/`, `/ʒ/`, `/tʃ/`, `/dʒ/` và ending sounds).
   - Thiết kế Canvas Waveform khi ghi âm Speaking: dạng cột bo tròn mềm (pill bars) màu `--accent-lavender` chuyển sang `--accent-mint` khi âm lượng đạt chuẩn rõ ràng, tránh hiện tượng đường sóng gai góc gây hồi hộp.

---

## 3. Luồng UX Toàn Trình (End-to-End Flow & Micro-Loops)

Bản đồ luồng dưới đây giúp khớp nối chặt chẽ giữa **Asset – SFX – VFX – Hành vi học tập** để không có màn hình nào bị "lạc quẻ":

1. **Vào App (Zero-Friction $< 3\text{ giây}$):**
   - Màn **Hôm nay (Today)** mở lên: Lexi chào theo giờ, hiển thị **1 nút CTA 3D duy nhất** ("Tiếp tục Daily Run — 5 phút") ngay trong Thumb Zone, phía trên là thanh Mục tiêu ngày & Streak pill gọn gàng.
2. **Chuẩn bị (Pre-Session $1\text{ giây}$):**
   - Chọn chế độ từ **Hub 18 Mode** $\implies$ mỗi mode mang 1 sắc thái pastel chủ đạo (Vocab: Lavender, Reading: Matcha/Mint, Listening: Sky, Writing: Peach, Speaking: Rose, Boss/Exam: Butter/Holo).
3. **Trong Phiên Học (Sacred Study Canvas):**
   - Chuyển sang nền giấy phẳng sạch, tự động tắt hoa văn nền, giữ thanh tiến độ mỏng $6\text{ px}$ trên đỉnh.
   - Đúng/sai phản hồi tức thì bằng âm thanh ASMR + viền màu; nếu mở `X1 Exam Room` sẽ tắt luôn SFX đúng/sai và hiệu ứng combo để mô phỏng 100% phòng thi thật trên máy tính!
4. **Mổ Đề 1-Chạm (Post-Mortem Loop):**
   - Sau câu sai hoặc câu đánh dấu nghi ngờ, hiện 5 chip Mổ đề kèm icon 3D (`Hiểu được`, `Ăn may`, `Bị bẫy`, `Mất tập trung`, `Thiếu từ`). Chạm 1 chip $\implies$ thẻ tự động phân loại vào **N1 Error Boss** hoặc bộ ôn lặp lại ngắt quãng (SRS).
5. **Recap & Nghỉ Ngơi Tôn Trọng Người Học (Celeste Philosophy):**
   - Cuộn điểm kiểu Balatro $\implies$ nâng thanh tiến độ Band Gate $\implies$ Lexi ăn mừng.
   - Khi đã xong Mục tiêu ngày, hiện 2 lựa chọn ngang hàng: **"Làm thêm 1 chặng ngắn"** hoặc **"Đủ rồi, nghỉ ngơi cho não nạp bài"** (tránh gây nghiện độc hại/burnout).

---

## 4. Pipeline Xử Lý Tự Động & Kiểm Duyệt (`D:\English-assets\`)

### 4.1. Cấu Trúc Thư Mục Staging Mở Rộng

```
D:\English-assets\
├── raw\                         # File gốc nguyên bản + LICENSE gốc / ảnh chụp trang tải
│   ├── icons\                   # Fluent static + 3Dicons fallback
│   ├── mascot\                  # Fluent animated APNG
│   ├── illustrations\           # unDraw / Storyset / Open Peeps / Blush
│   ├── backgrounds\             # fffuel / Haikei + paper grain
│   ├── vfx\                     # Kenney particles + LottieFiles
│   ├── sfx\                     # Kenney + soundcn (đã lọc WoW) + Nhật Cozy + Freesound
│   ├── music\                   # Lo-fi pastel tracks
│   ├── foley\                   # 5 loop âm nền Focus Mixer (Nhóm J)
│   ├── ielts-kits\              # Task 1 SVG mẫu + IPA symbols (Nhóm L)
│   └── fonts\                   # WOFF2 tiếng Việt
├── picked\                      # File ĐÃ CHỌN và ĐÃ XỬ LÝ theo chuẩn đặt tên
│   ├── icons\                   # icon-mode-v1@1x.webp (96), @2x (192), @3x (288)
│   ├── mascot\                  # lexi-chao.webp (animated <= 300KB)...
│   ├── illustrations\           # illus-hero-today.svg / .webp
│   ├── backgrounds\             # bg-pastel-hub.svg (<= 20KB), tex-paper-grain.png (<= 5KB)
│   ├── ui-chrome\               # tex-foil-holo.svg (<= 8KB), badges/frames (Nhóm I)
│   ├── vfx\                     # particle-star.png (<= 64px), lottie-band-up.lottie (<= 150KB)
│   ├── sfx\                     # sfx-sprite.webm, sfx-sprite.mp3, sfx-sprite.json (<= 400KB)
│   ├── music\                   # bgm-pastel-lofi-1.opus (<= 1.5MB)
│   ├── foley\                   # foley-rain-window.opus (<= 250KB)...
│   ├── ielts-kits\              # t1-process-sample.svg, ipa-stress-marks.svg
│   └── fonts\                   # baloo2-vn.woff2, lexend-vn.woff2
├── contact-sheet\               # Ảnh ghép kiểm duyệt ở cỡ thật (32/48/96px) cho TẤT CẢ nhóm
│   ├── group-a-icons-light.png & dark.png
│   ├── group-b-mascot-light.png & dark.png
│   ├── group-c-d-illus-bg-light.png & dark.png
│   ├── group-e-vfx-particles-light.png & dark.png
│   ├── group-h-fonts-vietnamese.png
│   └── group-i-l-cards-ielts-light.png & dark.png
├── vocab-image-map.json         # 600–1.000 danh từ cụ thể -> Fluent Emoji 3D
├── manifest.json                # 100% file kèm 14 trường + sha256 khớp tuyệt đối
├── CREDITS-draft.md             # 1 dòng mỗi file theo mẫu D:\English\public\assets\CREDITS.md
├── soundboard.html              # Trình nghe thử local: mọi SFX + Pitch Ladder 1..6 + Test lặp 10x + Focus Foley Mixer!
├── preview-cards.html           # Trang local xem thử 5 bậc thẻ Pastel/Holo Foil + Lexi trên nền Sáng/Matcha/Tối
└── BAO-CAO.md                   # Tổng kết, đối chiếu asset cũ, danh sách link Bang cần tự tải (nếu có login)
```

### 4.2. Các Lệnh Tối Ưu Hóa & Công Thức ZzFX Cho Agent

1. **Kéo chọn lọc Fluent Emoji (không tải nặng ổ cứng):**
```bash
# 1. Static 3D + metadata.json
git clone --filter=blob:none --no-checkout https://github.com/microsoft/fluentui-emoji.git D:\English-assets\raw\fluent-static
cd D:\English-assets\raw\fluent-static
git sparse-checkout init --cone
git sparse-checkout set assets
git checkout

# 2. Animated APNG (bỏ qua toàn bộ LFS nặng 10GB, chỉ kéo đúng các thư mục cần dùng)
GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/microsoft/fluentui-emoji-animated.git D:\English-assets\raw\fluent-animated
cd D:\English-assets\raw\fluent-animated
git lfs pull --include="assets/Cat face/*,assets/Grinning cat/*,assets/Grinning cat with smiling eyes/*,assets/Smiling cat with heart-eyes/*,assets/Cat with tears of joy/*,assets/Crying cat/*,assets/Weary cat/*,assets/Fire/*,assets/Trophy/*,assets/Party popper/*"
```

2. **Chuyển đổi & Chuẩn hóa Hàng Loạt (`sharp`, `oxipng`, `svgo`, `ffmpeg`):**
```bash
# Lexi APNG -> Animated WebP (<= 300 KB)
ffmpeg -i input_apng.png -vcodec libwebp -lossless 0 -q:v 82 -compression_level 6 -loop 0 -an -vsync 0 output_lexi.webp

# Chuẩn hóa từng SFX về -20 LUFS, cắt im lặng <= 20ms, Mono 48kHz
ffmpeg -i raw.wav -af "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB:stop_duration=0.02,loudnorm=I=-20:TP=-1.5:LRA=11" -ac 1 -ar 48000 clean.wav

# Nén Foley Loop siêu nhẹ (<= 250 KB cho 20s) + crossfade mượt
ffmpeg -i raw_rain.wav -c:a libopus -b:a 48k -ac 1 -ar 48000 foley-rain-window.opus
```

3. **Công thức ZzFX tham khảo (dự phòng cho `text-blip`, `score-tick`, `key-thock`):**
- `text-blip` ($\le 25\text{ ms}$, mềm như giọt gỗ): `[0.4,,520,.005,.01,.02,0,1.2,,,,,.01,,,,,.6,.01]`
- `score-tick` ($\le 20\text{ ms}$, sắc gọn kiểu Balatro): `[0.5,0,880,.002,.008,.015,0,1.0,,,,,,,,,,.8,.005]`
- `key-thock` ($\le 22\text{ ms}$, trầm ấm kiểu phím cơ): `[0.35,.05,190,.002,.01,.018,0,1.5,-10,,,,,,,,,.7,.008]`

### 4.3. Cổng Kiểm Duyệt Tự Động (QA Gate)

Script kiểm định chạy cuối cùng bắt buộc đạt $100\%$:
- [ ] **Manifest & SHA-256:** $100\%$ file trong `picked/` có đủ 14 trường trong `manifest.json` và khớp `sha256`.
- [ ] **Ngân sách dung lượng:**
  - Icon 3D tĩnh: $\le 20\text{ KB}$ (bản 96/192px) | Ảnh minh họa raster: $\le 200\text{ KB}$
  - SVG minh họa: $\le 30\text{ KB}$ | SVG nền pastel: $\le 20\text{ KB}$ | Texture grain/foil: $\le 8\text{ KB}$
  - dotLottie: $\le 150\text{ KB}$/file | Lexi động: $\le 300\text{ KB}$/trạng thái
  - Tổng Audio Sprite SFX: $\le 400\text{ KB}$ | Foley loop: $\le 250\text{ KB}$/file | Nhạc nền Lo-fi: $\le 1.5\text{ MB}$/bài
- [ ] **An toàn & Bản quyền:** $0$ asset rip từ game thương mại, $0$ file WoW từ `soundcn`, $0$ watermark, $0$ nhân vật AI sinh, $0$ file thực thi tải về, không tự đăng ký tài khoản.
- [ ] **Đủ bộ công cụ duyệt trực quan cho Bang:** Đủ Contact Sheet Dark & Light (nhóm A–L), `vocab-image-map.json` ($\ge 600$ từ), `soundboard.html` (có bộ trộn Foley + test lặp 10x + Balatro Pitch Ladder) và `preview-cards.html`.

---

## 5. Prompt Thực Thi Nâng Cấp (`#24-ULTRA` — Dán cho Antigravity / Claude Code)

> Dùng khối lệnh dưới đây thay cho bản base để Agent săn trọn gói **A–L**, xử lý sạch, dựng sẵn trang nghe thử & trang xem thử thẻ bài trước khi Bang duyệt.

```
BẠN LÀ "ASSET HUNTER & PIPELINE ENGINEER" CHO LEXICON ARCADE V3 (PHIÊN BẢN ULTRA).
MỤC TIÊU: Săn, tuyển chọn, xử lý tối ưu và dàn dựng trọn bộ asset + SFX + VFX + UI Chrome chất lượng MAX, đồng bộ 100% phong cách "Soft 3D Pastel / Focus Arcade Pastel" vào khu chờ `D:\English-assets\`.
TUYỆT ĐỐI KHÔNG sửa code hay thư mục `D:\English\public\assets\`.

== BƯỚC 0: ĐỌC NGỮ CẢNH BẮT BUỘC ==
Đọc trước khi tải bất kỳ file nào:
- `D:\English\public\assets\CREDITS.md` (không tải trùng nếu bản mới không đẹp hơn rõ rệt)
- `D:\English\docs\nang-cap-max\25-ART-STYLE.md`
- `D:\English\docs\audit-max\antigravity\11-ASSET.md`, `12-UI-UX.md`, `13-ANIMATION.md`
- `D:\English\docs\nang-cap-max\17-UI-ASSET-TOI-UU.md`, `13-THIET-KE-GAME-BAND8.md` (và `21-UI-UX-ANIMATION-ASSET-MAX.md` nếu có).

== BƯỚC 1: SĂN & KÉO NGUỒN MỞ THEO 12 NHÓM (A–L) ==
Ưu tiên kéo qua Git sparse / CLI từ nguồn xác thực (MIT, CC0, CC BY, CC BY-NC, OFL, Free personal):
1. Nhóm A (Icons Soft 3D + Vocab Map):
   - Sparse clone `https://github.com/microsoft/fluentui-emoji` (MIT) lấy 3D PNG 256px + `metadata.json`. Dự phòng bổ trợ Soft 3D Clay: `https://github.com/realvjy/3dicons` (CC0) nếu thiếu hình học thuật.
   - Đủ: 18 mode (V1–N6), 5 nhãn Mổ đề, ~15 mã lỗi, ~20 huy hiệu, 4 Band Gate, streak/freeze/goal/XP/combo/boss, 4 kỹ năng, 4 mạch học (Four Strands), 4 phụ kiện mở khóa cho Lexi (`Glasses`, `Headphone`, `Graduation cap`, `Crown`).
   - Chạy script parse `metadata.json` xuất `D:\English-assets\vocab-image-map.json` map 600–1.000 danh từ cụ thể (`headword`, `fluent_name`, `category`, `asset_path`, `confidence`).
2. Nhóm B (Mascot Lexi Động):
   - Kéo chọn lọc từ `microsoft/fluentui-emoji-animated` (dùng `GIT_LFS_SKIP_SMUDGE=1` + `git lfs pull --include=...` tránh tải 10GB) hoặc mirror `Tarikul-Islam-Anik/Animated-Fluent-Emojis` (MIT).
   - Chuyển APNG -> Animated WebP (<= 300 KB/trạng thái) cho các trạng thái mèo cốt lõi (`idle`, `chao`, `vui`, `an-mung`, `co-vu`, `dong-vien`, `ngac-nhien`).
   - Với `tap-trung`, `suy-nghi`, `doc-sach`, `cam-cup`, `ngu`: dùng mặt mèo Fluent + phụ kiện Fluent 3D đồng bộ (sách, cúp, kính lúp, Zzz, tách trà). Cấm AI sinh, cấm trộn nét vẽ.
3. Nhóm C & D (Minh hoạ & Nền Pastel):
   - Ưu tiên Soft 3D Collage (Fluent 3D trên nền SVG pastel từ fffuel/Haikei <= 20 KB).
   - Minh hoạ SVG (Hero Hôm nay/Hub/Thống kê/Onboarding 4 bước/Recap, >= 6 Empty/Error/Offline, 4 Band Gate) từ unDraw / Storyset / Open Peeps / Blush / CocoMaterial, chạy `svgo` (<= 30 KB), đổi màu hợp nền Sáng `#FAF8F5`, Matcha `#F3F7F2` và Tối `#161822`.
4. Nhóm E & K (VFX & Texture Tinh Chỉnh):
   - 7–10 texture hạt mềm (`spark`, `star`, `circle`, `smoke`, `confetti`, `heart`, `petal`) từ Kenney Particle Pack (CC0), PNG trắng nền trong <= 64px tối ưu `oxipng -o 4`.
   - 4–6 hoạt ảnh mốc lớn (mục tiêu ngày, lên band, streak, hạ boss, mở Band Gate) từ LottieFiles Free -> xuất `.lottie` (dotLottie) <= 150 KB/file.
   - 1 texture *paper grain* tileable siêu nhẹ (<= 5 KB) cho cảm giác giấy ấm.
5. Nhóm I (UI Chrome & Pastel Foil Cards):
   - 1 texture vân Holographic Foil SVG/PNG siêu nhẹ (<= 8 KB) + CSS token cho 5 bậc thẻ (Cream -> Mint -> Lavender -> Peach Glow -> Pastel Holo) kiểu Balatro nhưng tông pastel dịu.
6. Nhóm F, G & J (SFX ASMR + Lo-fi + Focus Foley Mixer):
   - Nguồn SFX: `Calinou/kenney-interface-sounds`, `Calinou/kenney-ui-audio`, `Calinou/kenney-impact-sounds`, `kapishdima/soundcn` (BẮT BUỘC LỌC BỎ thư mục World of Warcraft!), `DevsDaddy/Unity-UI-Audio-Collection`, `KilledByAPixel/ZzFX`, kho Nhật Cozy (`soundeffect-lab.info`, `otologic.jp`), Freesound (CC0/CC BY/BY-NC), Pixabay, Mixkit.
   - Đủ 22 sự kiện SFX: 19 âm cơ bản + 3 âm Micro-ASMR (`highlight-swipe`, `lexi-purr`, `key-thock`).
   - Xử lý `ffmpeg`: cắt im lặng <= 20ms, chuẩn hóa `-20 LUFS`, Mono 48kHz -> ghép 1 Audio Sprite (`sfx-sprite.webm` opus + `sfx-sprite.mp3` + `sfx-sprite.json`, tổng <= 400 KB).
   - Nhóm G: 2–3 bài lo-fi pastel lặp mượt (<= 1.5 MB/bài `.opus`).
   - Nhóm J: 5 loop ngắn Focus Foley Mixer (mưa cửa sổ, thư viện, bút chì, cafe ấm, brown noise; mỗi loop 15–30s seamless, `.opus` <= 250 KB).
7. Nhóm H (Font tiếng Việt):
   - Kiểm tra đầy đủ chuỗi dấu tiếng Việt cho `Baloo 2`, `Lexend`, `Nunito`, `Quicksand`, `Be Vietnam Pro` (CẤM Fredoka). Tải `woff2` subset `vietnamese + latin`.
8. Nhóm L (IELTS 8.0 Visual Kit):
   - 4–6 SVG tham khảo sạch cho Task 1 Process & Map (Before/After) đổi màu được theo theme; bộ ký hiệu SVG nhỏ cho trọng âm/nối âm/ngữ điệu (`N5 Prosody Lab`).

== BƯỚC 2: TUYỂN CHỌN CHẤT LƯỢNG MAX & LUẬT AN TOÀN ==
- Mỗi hạng mục tải >= 3 ứng viên vào `D:\English-assets\raw\`, so cạnh nhau trên nền SÁNG (`#FAF8F5`) và TỐI (`#161822`) ở cỡ thật iPhone (32/48/96 px), chọn 1 bản đẹp nhất đưa vào `picked\`.
- Icon 3D xuất WebP (`q82–85`) 3 cỡ 96/192/288 px (<= 20 KB cho 96/192 px). Không phóng raster quá cỡ gốc.
- CẤM: rip từ game/app thương mại (Balatro, Duolingo, Stardew, Celeste, Sanrio...), hàng crack/lậu, watermark, AI sinh nhân vật, tự tạo tài khoản/nhập thông tin cá nhân, chạy file thực thi tải về. Gói đẹp cần login -> ghi link vào `BAO-CAO.md` cho Bang tự tải.

== BƯỚC 3: XUẤT ĐẦU RA & CÔNG CỤ DUYỆT TRONG D:\English-assets\ ==
1. `raw\<nhóm>\<gói>\` (file gốc + file/ảnh chụp license)
2. `picked\<nhóm>\` (tên chuẩn hoá, tối ưu ngân sách dung lượng)
3. `vocab-image-map.json` (600–1.000 từ)
4. `manifest.json` (100% file đủ 14 trường + `sha256` khớp tuyệt đối)
5. `CREDITS-draft.md` (1 dòng/file theo mẫu `public/assets/CREDITS.md`)
6. `contact-sheet\<nhóm>-light.png` & `<nhóm>-dark.png` cho toàn bộ nhóm A–L ở cỡ thật
7. `soundboard.html` (nghe thử mọi SFX, thanh chỉnh âm lượng, nút Test lặp 10x, nút Test Balatro Combo Pitch Ladder 1..6, và bảng trộn 5 thanh trượt Focus Foley Mixer!)
8. `preview-cards.html` (xem thử trực quan 5 bậc thẻ Pastel/Holo Foil + Lexi + bảng màu Sáng/Matcha/Tối trên khung iPhone 390x844)
9. `BAO-CAO.md` (chi tiết thay thế asset cũ, lý do, phần thiếu, link cần Bang tự tải)

Chạy script kiểm tra tự động 100% ngân sách dung lượng và khớp `sha256` trước khi kết thúc.
Báo lại <= 10 dòng: số file theo nhóm, tổng dung lượng, nguồn & license chính, thứ thay thế asset cũ, việc cần Bang làm.
```