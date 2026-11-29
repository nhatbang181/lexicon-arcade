# 21 · UI/UX, ANIMATION, ÂM THANH, ASSET · BẢN TỐI ĐA (thắng khi lệch)

> **Cập nhật 29/11 (D-MAX thắng):** gạch chân lỗi Writing lấy từ `surfaceLint.ts`, không Harper (D-MAX-10). SFX/nhạc xuất `.mp3` (lõi) hoặc `.m4a` (vault), không webm/opus (D-MAX-11). Màu và hình khối theo 4 skin `D-SK-01..11`; Soft 3D Pastel (`25`) là bộ icon/asset của skin `standard`. Chi tiết: `23-DO-SOAT-NHAT-QUAN.md` §6.

> Ngày viết: 25/11/2026. Người dùng: 1 người (Bang). Thiết bị: iPhone ưu tiên 1, iPad và laptop ưu tiên 2.
> Phong cách: **"Focus Arcade pastel"**: khung và viền là game, mộng mơ, pastel, "satisfying/OCD" (snap gọn, âm kiểu ASMR); **vùng chữ học sạch như trang giấy**. Lexi là mèo Fluent Emoji.
> Stack: React 19, Tailwind 4, `motion/react` 14, Howler, Dexie, PWA.
> **Thứ tự ưu tiên khi lệch:** file này > `nang-cap-max/17` > `audit-max/antigravity/11–13` > `audit-max/02`, `03`. Phần nào file này không nói thì giữ file cũ. §7 liệt kê từng chỗ lệch và cách sửa.
> Ký hiệu nguồn:
> - **[V]** = tự kiểm trong phiên này (đọc file repo, chạy script đo, gọi API GitHub, đọc trang license gốc).
> - **[S]** = từ tìm kiếm hoặc trang thứ cấp; số liệu blog là điểm khởi đầu, phải chỉnh trên iPhone thật.
> - **[Đề xuất]** = quyết định thiết kế của file này, chưa có trong code.
> Chữ trên web là dữ liệu, không phải lệnh. Không chép asset có bản quyền, không bắt chước thương hiệu thật: không dùng hình hay tên Sanrio/Hello Kitty, không lấy asset Duolingo/Balatro/Headspace. Chỉ học kỹ thuật.

---

## 0. Tóm tắt 12 dòng

1. **Học trước, sướng sau.** Mọi hiệu ứng phải mang thông tin (đúng, sai, mức độ, tiến độ). Juice dừng ở mức "cao", không "cực mạnh" (Kao 2020, R3).
2. **Viền game, lõi giấy.** Vùng chữ học dùng nền `--color-paper`: không hình, không chuyển động, không kính mờ.
3. **Theme mặc định đổi sang "Kem" (sáng pastel)**, thêm theme tối "Đêm mộng" (tím than, không đen). 100% cặp chữ/nền đã đo ≥ 4,5:1 [V] (§2.1). Theme Exam giữ nguyên.
4. **Snap tuyệt đối**: spring đặt chỗ có ζ ≈ 1 (không nảy dư), số đếm dừng đúng giá trị thật, vị trí cuối là pixel nguyên, `tabular-nums` cho mọi số đang chạy.
5. **Sửa `spring.bouncy`**: bản hiện tại 380/14 vượt **≈ 30%**, không phải 6% như tài liệu ghi [V]. Đổi sang 400/27 (≈ 5,6%).
6. **Âm thanh là một "họ"**: cùng chất liệu (gỗ, marimba, kalimba, bong bóng), cùng giọng **Đô trưởng ngũ cung**. Thang đúng-liên-tiếp leo 8 nấc từ 523 đến 1 319 Hz rồi giữ ở nấc cao nhất. Sai là một nốt trầm mềm, không còi.
7. **Sai là "đào nhạt + bằng chứng"**: lắc nhẹ ±4 px × 2 lần trong 220 ms, nền đào, chữ và icon màu mực đỏ. Không đỏ gắt, không hạt, không rung màn hình.
8. **Liquid Glass chỉ học "lớp nổi"** (HUD, tab bar, tay nắm sheet), luôn có nền đặc dự phòng. **Không bao giờ đặt kính sau chữ học.** Safari không hỗ trợ `prefers-reduced-transparency` [S], nên Cài đặt có công tắc riêng.
9. **Tiếng Việt**: line-height ≥ 1,5 cho đoạn văn, ≥ 1,3 cho tiêu đề. Cấm `uppercase` cho chữ Việt. Mọi khối có `overflow:hidden` phải chừa đệm trên ≥ 0,12 em để dấu chồng (Ấ, Ỗ, Ữ) không bị cắt.
10. **Haptic trên iPhone coi như không có.** Safari không có `vibrate`, và mẹo dùng `switch` có báo bị vá từ iOS 26.5 [S]. Không thông tin nào được chỉ truyền qua rung.
11. **Asset**: Fluent Emoji 3D cho mọi icon nội dung. Cả 8 khuôn mặt mèo đều có bản Animated [V], nên Lexi có thể động mà không cần đổi bộ. Lucide chỉ cho glyph hệ thống. Bỏ Storyset và Humaaans (§5.9).
12. **QA**: 7 viewport × 3 theme, axe, `impeccable detect`, cộng 4 script mới: dấu tiếng Việt, độ "snap", loudness SFX, kính mờ. Rubric thêm 4 tiêu chí (§6.5).

---

## 1. Nguyên tắc thiết kế cấp sản phẩm

### 1.1 Mười hai nguyên tắc (xếp theo thứ tự ưu tiên khi xung đột)

| # | Nguyên tắc | Nghĩa cụ thể | Kiểm bằng |
|---|---|---|---|
| P1 | **Sư phạm không bao giờ bị che** | Không hiệu ứng, hình, Lexi hay kính mờ nào nằm trên hoặc sau vùng chữ học (câu hỏi, bài đọc, ô gõ, transcript). Lời giải thích sai luôn có đáp án + lý do + bằng chứng | `audit-ui` J3/J10; ảnh sau tương tác |
| P2 | **Mỗi hiệu ứng mang 1 thông tin** | Liệt kê được "hiệu ứng này nói gì": đúng/sai/mức độ/tiến độ/mốc. Không nói gì thì bỏ | Bảng §4 có cột "thông tin" ngầm qua sự kiện |
| P3 | **Một màn, một việc, một nút chính** | Nút chính ở vùng ngón cái, cao 56 px, dính đáy trên iPhone. Tối đa 1 nút "primary" mỗi màn | `audit-ui` đếm primary |
| P4 | **Phản hồi ≤ 100 ms, phần thưởng không bị chôn** | Màu/icon/âm phát trong cùng 1 frame sau thao tác. Hiệu ứng dài chạy *sau*, bấm để bỏ qua. Không chặn input > 400 ms (NN/g [S]) | `juice.spec` đo thời điểm |
| P5 | **Snap tuyệt đối (OCD)** | Mọi chuyển động dừng hẳn: ζ ≥ 0,85 cho phần tử có chữ, vị trí cuối làm tròn pixel, scale cuối = 1, số đếm kết thúc đúng giá trị thật, căn baseline, lưới 4 px | Script `motion-settle` (§6.4) |
| P6 | **Sai thì mềm nhưng rõ** | Đào nhạt + ✕ + chữ "Chưa đúng" + đáp án đúng nét đứt + bằng chứng. Không còi, không rung màn hình, không trừ XP, không phạt hai lần (combo vỡ thì im lặng) | Bảng §4 dòng A4, A7 |
| P7 | **Âm thanh là một họ, im lặng là một âm** | Cùng chất liệu, cùng giọng. Im lặng tuyệt đối khi audio học phát, khi ghi âm, khi đang gõ bài viết, và trong Exam | `sfx.ts` cờ chặn; script loudness |
| P8 | **Ăn mừng có liều** | E3 chỉ cho mốc có ý nghĩa (mục tiêu ngày, lên band, hạ Boss lỗi, mở Band Gate, streak 7/30/100). Mọi thứ khác dùng "hoàn thành nhẹ nhàng" kiểu Headspace: vượt nhẹ 2% rồi đứng yên [S] | Đếm E3 ≤ 2/phiên |
| P9 | **Tôn trọng người lớn** | Chữ người lớn, số thật (band ≈ 6.5 kèm khoảng), không dằn vặt, không so sánh xã hội. Lexi là huấn luyện viên, không phải em bé | `internal-jargon`; đọc copy |
| P10 | **Một nguồn sự thật cho hiệu ứng** | `useFxTier()` + `useMotionPref()` + `useSoundPref()` (mới). Reduced-motion giữ màu, icon, âm; chỉ bỏ chuyển động | `motion.spec` |
| P11 | **PWA iPhone thật** | `100dvh`, safe-area, vùng chạm ≥ 44 px, ô nhập 16 px, bàn phím ảo không che nút, iOS 26 mở mọi trang thêm vào Home Screen như web app (heise [S]) nên phải chạy tốt ở chế độ standalone | Playwright WebKit 390/375 |
| P12 | **Đo được, không cảm tính** | Mọi màu có tỷ lệ đo, mọi spring có % vượt tính được, mọi SFX có LUFS đo, mọi màn có 21 ảnh (7 viewport × 3 theme) | §6 |

### 1.2 "Satisfying" có kiểm soát: dùng đâu, giới hạn gì

| Kỹ thuật "đã" | Dùng ở | Thông số [Đề xuất] | Giới hạn sư phạm | Cấm |
|---|---|---|---|---|
| **Snap vào ô** (nam châm) | Overview Forge (dữ liệu vào nhóm), Mổ đề (nhãn), sắp xếp từ L2, Bùa | `spring.snap` 600/49 (ζ = 1,0, ≈ 160 ms) + cue `snap` 40–70 ms + viền ô sáng 120 ms | Chỉ khi thao tác là quyết định học thật | Snap "giả" cho thao tác không có nghĩa |
| **Thang cao độ** | Chuỗi đúng trong 1 phiên, đếm điểm Recap | Ngũ cung Đô trưởng, 8 nấc 523→1 319 Hz (§2.10) | Thưởng chuỗi *đúng*, không thưởng tốc độ | Đổi cao độ theo thời gian trả lời (thưởng đoán nhanh) |
| **Số lăn** (rolling digits) | XP, band, word count khi chấm xong, % câu không lỗi | Mỗi chữ số lăn 400 ms `ease.roll`, lệch 50 ms/chữ số (Balatro guide [S]); `tabular-nums` | Số cuối = số thật, không làm tròn đẹp | Lăn số trong Exam, lăn word count khi đang gõ |
| **Nét vẽ ✓** | Đúng, tick checklist W2, Plan Gate | `pathLength 0→1` 220 ms `ease.out` | – | – |
| **Lật ô kiểu Wordle** | Daily Paraphrase | 3 ô, mỗi ô 300 ms, lệch 250 ms; mẫu lật an toàn WebKit | Mỗi ô kèm icon + chữ của trục, không chỉ màu | Chia sẻ lưới ra ngoài (không có mạng xã hội) |
| **Đóng dấu** (stamp) | Mổ đề (nhãn nguyên nhân) | `scale 1.15→1` + `rotate -4°→-2°` 180 ms, `spring.snap`, cue `stamp` | Nhãn dán xong vẫn sửa được | Dấu che chữ câu hỏi |
| **Thanh đầy có vệt sáng** | Tiến độ phiên, vòng mục tiêu ngày | Vệt sáng 400 ms chạy 1 lần mỗi câu đúng | Thanh tiến độ = số câu thật | Thanh "giả" chạy khi không có tiến độ |
| **Viên ngọc** (ngân sách lỗi) | L/R/X1: 5 viên | Mất viên: viên tối dần 300 ms + cue `gem-lose` (thuỷ tinh rơi nhẹ, −10 dB) | Dạy ngưỡng 35/40 | Âm còi, rung màn hình |
| **Nút có "môi"** (lip 3D) | Nút chính | Đáy dày 4 px; nhấn thì `translateY(4px)` + môi 0 px trong 80 ms; nhả bằng `spring.snappy` | – | Môi dày trên nút trong vùng chữ |
| **Bong bóng nổ** (hạt mềm) | Đúng, combo | 8–12 hạt bong bóng/sao 4 cánh vẽ bằng code, màu pastel, sống 500 ms | Không có hạt khi sai | Hạt rơi vào vùng chữ |

### 1.3 Liều juice mỗi phiên [Đề xuất]

| Thứ | Trần |
|---|---|
| E2 (hạt, nghiêng, Lexi động) | ≤ 1 cụm cho mỗi câu; 0 khi đang đọc hoặc nghe |
| E3 (confetti, tia sáng xoay, Lottie, jingle dài) | ≤ 2 lần mỗi phiên; ≤ 4 lần mỗi ngày; không lặp lại khi mở lại màn |
| Âm chồng | ≤ 2 tiếng cùng lúc; `tick` ≤ 30 lần/s |
| Chuyển động lặp vô hạn trên màn chơi | 0 (chỉ ở màn khung, và dừng khi tab ẩn) |
| Thời gian chặn input | ≤ 400 ms mỗi sự kiện; Recap bấm/Enter để bỏ qua |

### 1.4 Chính sách Liquid Glass (iOS 26) cho PWA

- **Bối cảnh [S]:** Apple ra ngôn ngữ thiết kế Liquid Glass cho iOS 26 / iPadOS 26 / macOS 26. Không tìm thấy hướng dẫn chính thức của Apple cho web/PWA. Bản 26.1 thêm công tắc *Clear / Tinted* vì bị phàn nàn về độ đọc và mỏi mắt. CSS `backdrop-filter` chỉ làm mờ, **không khúc xạ được**. Dùng SVG filter qua `url()` thì Safari "nhận" nhưng không vẽ, và `@supports` không bắt được lỗi này.
- **Quyết định [Đề xuất]:** dùng một bản "kính nhẹ", có dự phòng:

| Chỗ dùng | Được dùng kính? | Thông số | Dự phòng |
|---|---|---|---|
| HUD màn chơi, tab bar đáy, header màn khung khi cuộn | Có | `background: color-mix(in oklab, var(--color-surface) 78%, transparent)` + `-webkit-backdrop-filter: blur(16px) saturate(1.3)` + viền trong 1 px `--glass-edge` | Cài đặt "Giảm trong suốt" (mặc định **Tắt** trên laptop, **Bật** khi pin yếu/fxTier ≤ low) → nền đặc `--color-surface` |
| Tay nắm và đầu sheet | Có (chỉ 48 px đầu) | như trên | như trên |
| Thân sheet giải thích, modal, thẻ câu hỏi, bài đọc, ô gõ | **Không** | nền đặc | – |
| Màn Exam | **Không** | – | – |
| SVG refraction (`backdrop-filter:url()`) | **Không** | lỗi im lặng trên Safari | – |

- Học từ Liquid Glass: **bo góc đồng tâm** (bán kính trong = bán kính ngoài − đệm), thanh điều khiển nổi trên nội dung, nội dung cuộn dưới HUD. Không học: chữ trên nền trong suốt.

---

## 2. Hệ token đầy đủ

Cột "Có chưa" ghi: **Có** = đã có trong `src/design/tokens.css` / `motion.ts` [V]; **Mới** = thêm; **Đổi** = sửa giá trị.

### 2.1 Màu theme Sáng "Kem" (đề xuất làm mặc định khi hệ thống ở chế độ sáng)

Vì sao đặt sáng làm mặc định: các nghiên cứu cho thấy nền sáng thường cho hiệu suất đọc tốt hơn, nhất là chữ nhỏ và ở nơi sáng. Lợi ích chống mỏi mắt của nền tối thì không nhất quán (NN/g, IEEE Access 2021 [S]). Theme vẫn theo hệ thống, và Bang chọn được 3 mức: Hệ thống / Sáng / Tối.

Tỷ lệ tương phản đo bằng công thức WCAG 2.x (script trong phiên này) [V]. Cột "trên" ghi tỷ lệ trên `bg / surface / surface-2 / paper`.

| Token | Có chưa | Giá trị | Tỷ lệ (bg/surface/s2/paper) | Dùng cho |
|---|---|---|---|---|
| `--color-bg` | Đổi (`#F7F8FB`) | `#FFF8F3` (kem sữa) | – | nền app |
| `--color-surface` | Có | `#FFFFFF` | – | thẻ |
| `--color-surface-2` | Đổi (`#F1F3F8`) | `#F8F1FB` (sương tím) | – | thẻ lồng, ô nhập |
| `--color-paper` | **Mới** | `#FFFDF8` | – | **vùng chữ học**: bài đọc, câu hỏi, editor |
| `--color-text` | Đổi (`#0F172A`) | `#2B2340` (mực mận) | 14,09 / 14,82 / 13,38 / 14,58 | chữ chính |
| `--color-text-dim` | Đổi | `#554A68` | 7,78 / 8,19 / 7,39 / 8,05 | chữ phụ |
| `--color-text-faint` | Đổi | `#6A607C` | 5,58 / 5,87 / 5,30 / 5,78 | chú thích (vẫn ≥ 4,5) |
| `--color-border` | Đổi | `#8A7FA0` | 3,55 / 3,73 / 3,37 / 3,67 | viền ô nhập, ô đáp án (≥ 3:1, SC 1.4.11) |
| `--color-border-strong` | Đổi | `#6F6488` | 5,18 / 5,45 / 4,92 / 5,36 | viền chọn, focus phụ |
| `--color-border-subtle` | Có | `#EFE6F2` | trang trí | vạch chia (không mang thông tin) |
| `--color-primary` | **Mới** | `#C23A78` (dâu đậm) | 4,79 / 5,04 / 4,55 / 4,95 | nút chính; chữ trắng trên nút = **5,04** |
| `--color-focus` | **Mới** (hiện dùng `--color-info`) | `#5B3FD0` | 6,51 / 6,85 / 6,18 / 6,74 | vòng focus 2 px, offset 2 px |
| `--color-on-accent` | Có | `#FFFFFF` | trên primary 5,04 · vocab 6,77 · correct 6,13 | chữ trên nút đặc |
| Mực kỹ năng: `--color-vocab` | Đổi (`#5B21B6`) | `#6A3FC2` | 6,44 / 6,77 / 6,11 / 6,66 | chữ, icon, viền trái thẻ |
| `--color-listening` | Đổi | `#0B6A80` | 5,90 / 6,20 / 5,60 / 6,10 | |
| `--color-reading` | Đổi | `#0E7350` | 5,57 / 5,85 / 5,29 / 5,76 | |
| `--color-writing` | Đổi | `#8F4E00` | 6,13 / 6,45 / 5,82 / 6,34 | |
| `--color-speaking` | Đổi | `#B02560` | 6,09 / 6,40 / 5,78 / 6,30 | |
| `--color-correct` | Đổi | `#17703F` | 5,83 / 6,13 / 5,54 / 6,03 | |
| `--color-wrong` | Đổi | `#B0302A` | 6,05 / 6,36 / 5,74 / 6,26 | chỉ cho chữ/icon; **nền sai dùng `--tint-peach`** |
| `--color-partial` | Đổi | `#7D5A00` | 5,99 / 6,30 / 5,69 / 6,20 | gần đúng |
| `--color-info` | Đổi | `#2F55C4` | 6,21 / 6,53 / 5,90 / 6,42 | |

**Màu pastel nền (tint): chỉ để trang trí hoặc làm nền chip.** So với trắng chỉ đạt 1,13–1,32:1, nên chip phải có chữ màu mực, và trạng thái "đã chọn" phải có thêm viền 2 px màu mực hoặc ✓ (không chỉ đổi nền) [V].

| Token mới | Sáng | Tối | Cặp chữ đã đo (sáng / tối) [V] |
|---|---|---|---|
| `--tint-pink` | `#FFD9EA` | `#3A2442` | speaking 4,99 / 7,78 · text 11,55 |
| `--tint-mint` | `#CFF3E3` | `#1E3A35` | correct 5,13 / 8,35 · reading 4,90 |
| `--tint-lilac` | `#E6DBFF` | `#2E2750` | vocab 5,14 / 7,61 · text 11,25 / 12,24 |
| `--tint-sky` | `#D3EAFF` | `#1F3048` | listening 5,01 / 8,68 · info 5,28 |
| `--tint-butter` | `#FFF1BF` | `#3A3320` | partial 5,57 / 9,66 · writing 5,71 |
| `--tint-peach` | `#FFDCCB` | `#3D2730` | wrong 4,95 / 7,37 |

**Gradient và bóng màu (mới):**
- `--grad-dream: linear-gradient(135deg, var(--tint-pink), var(--tint-lilac) 50%, var(--tint-sky))`: chỉ cho hero của màn khung, đầu Recap, thẻ Band Gate. **Không** đặt sau chữ học.
- `--shadow-tint: 0 8px 24px rgb(120 70 140 / .12)`: bóng nhuốm tím thay bóng đen (học Headspace [S]: tránh `#000`/`#808080`, dùng bóng có màu).
- `--glass-edge: inset 0 0 0 1px rgb(255 255 255 / .55)` (sáng), `rgb(255 255 255 / .10)` (tối).

### 2.2 Màu theme Tối "Đêm mộng" (thay bộ navy hiện tại)

| Token | Hiện tại | Mới | Tỷ lệ (bg/surface/s2/paper) [V] |
|---|---|---|---|
| `--color-bg` | `#0B0F1A` | `#16132A` | – |
| `--color-surface` | `#121829` | `#201C37` | – |
| `--color-surface-2` | `#1A2238` | `#2A2546` | – |
| `--color-paper` (mới) | – | `#1C1932` | – |
| `--color-text` | `#E8ECF5` | `#F4EFFF` | 16,06 / 14,53 / 12,84 / 15,10 |
| `--color-text-dim` | `#9AA5BE` | `#C9C1DE` | 10,48 / 9,49 / 8,38 / 9,86 |
| `--color-text-faint` | `#8792AB` | `#A9A0C2` | 7,32 / 6,62 / 5,85 / 6,88 |
| `--color-border` | `#606E8E` | `#7C72A3` | 4,13 / 3,74 / 3,30 / 3,88 |
| `--color-border-strong` | `#7988A8` | `#9A90BE` | 6,12 / 5,54 / 4,90 / 5,76 |
| `--color-primary` (mới) | – | `#F4A7CB`; chữ trên nút `#2A1633` = **8,91** | 9,68 / 8,76 / 7,74 / 9,10 |
| `--color-focus` (mới) | – | `#C8B6FF` | 9,99 / 9,04 / 7,99 / 9,39 |
| `--color-on-accent` | `#0B0F1A` | `#2A1633` | trên vocab 9,19 |
| vocab / listening / reading / writing | `#A78BFA` / `#06B6D4` / `#10B981` / `#F59E0B` | `#C8B6FF` / `#8BDDEE` / `#8FE3C0` / `#FFCF8A` | 9,99 / 11,78 / 11,99 / 12,53 (trên bg) |
| speaking / correct / wrong / partial / info | `#F43F5E` / `#22C55E` / `#EF4444` / `#EAB308` / `#3B82F6` | `#FFA9C8` / `#8DE8AE` / `#FFA79F` / `#FFDF8A` / `#AFC8FF` | 10,13 / 12,31 / 9,72 / 13,93 / 10,79 |

- Bộ navy cũ giữ dưới tên `[data-theme="classic"]` **1 đợt** để chụp so sánh, rồi xoá khi Bang duyệt.
- Không dùng `#000`. Theme tối không dùng `--grad-dream` sáng; thay bằng `radial-gradient(at 80% 0%, rgb(200 182 255 / .10), transparent 60%)`.

### 2.3 Theme Exam
Giữ nguyên `[data-mode="exam"]` [V]: luôn sáng, trung tính, AA, không kính, không gradient, không tint. Đây là "giao diện thi trên máy", không có juice (B7).

### 2.4 Chữ cho tiếng Việt

**Font (đã kiểm subset `vietnamese` trong `node_modules/@fontsource/*` [V]):**

| Vai trò | Font | Có chưa | Ghi chú |
|---|---|---|---|
| UI, giải thích tiếng Việt | Be Vietnam Pro 400/500/600/700 | Có | Có tinh chỉnh dấu tiếng Việt ("adaptive forms") [S] |
| Hiển thị (tiêu đề game, số điểm, band) | Baloo 2 | Có (700, file `baloo-2-vietnamese-700.woff2`) | Thêm 800 cho số Recap **chỉ sau khi** qua kiểm dấu ở 36–56 px (§6.4) |
| Bài đọc, transcript, câu hỏi tiếng Anh dài | Source Serif 4 | Có | Có subset Việt [V] (dùng khi giải thích lẫn trong bài) |
| Mã, IPA phụ | JetBrains Mono | Có | |
| Tuỳ chọn "Chữ dễ đọc" | Lexend (variable) | **Mới**, lazy | Có subset Việt [S]; chỉ tải khi bật |
| **Cấm** | Fredoka, Atkinson Hyperlegible Next | – | Không có subset Việt [S, đã kiểm gốc ở research note] |

**Luật chữ tiếng Việt [Đề xuất, dựa trên S]:**
1. Line-height tối thiểu: đoạn văn 1,5; câu hỏi 1,45; tiêu đề 1,3; số hiển thị một dòng 1,1 (chỉ khi là số, không có dấu). Dấu chồng (thanh điệu trên dấu mũ, như ấ ầ ổ ữ) cao hơn khoảng dòng thường của tiếng Anh. Giãn dòng là cái giá phải trả để dấu đọc được (Typedrawers [S]).
2. **Cấm `text-transform: uppercase`** cho chữ Việt. Chữ hoa có dấu chồng (Ấ, Ẩ, Ỗ, Ữ) là chỗ bị cắt đầu tiên [S]. Nhãn dùng sentence case; muốn nhấn mạnh thì dùng weight 600 và màu.
3. Không tracking dương > 0,02 em cho tiếng Việt. Không justify. Không nghiêng đoạn dài.
4. Khối có `overflow:hidden` hoặc `truncate`: thêm `padding-block-start: .12em` (hoặc `line-height` ≥ 1,3) để không xén dấu. Thẻ, chip và nút có chiều cao cố định thì kiểm bằng chuỗi `Ỗ Ữ Ấ Ặ Ỹ` (§6.4).
5. `text-wrap: balance` cho tiêu đề ≤ 3 dòng; `text-wrap: pretty` cho đoạn văn. Trình duyệt không hỗ trợ thì bỏ qua, không hại gì.
6. Số đang chạy (XP, timer, word count, band) dùng `font-variant-numeric: tabular-nums` để chữ số không nhảy ngang (OCD).
7. Band viết `6.5` (dấu chấm). Số khác theo kiểu Việt `1.234`, `6,5 %` (giữ quyết định của `12-UI-UX` §7).

**Thang chữ:**

| Token | Có chưa | iPhone / Laptop | Line-height | Dùng cho |
|---|---|---|---|---|
| `--text-display` | Có | 36 / 48, Baloo 2 700 | 1,1 (số) / 1,25 (chữ) | điểm Recap, band |
| `--text-score` | **Mới** | 44 / 56, Baloo 2 800, tabular | 1,0 | số lăn Recap (chỉ chữ số) |
| `--text-h1` | Có | 24 / 28 | 1,3 (đổi từ 1,25) | tiêu đề màn |
| `--text-h2` | Có | 18 / 20 | 1,35 (đổi từ 1,3) | tiêu đề khối |
| `--text-word` | **Mới** | 28 / 34, Be Vietnam Pro 700 | 1,25 | từ khoá thẻ V1/V2 |
| `--text-question` | Có | 18 / 20 | 1,45 | câu hỏi |
| `--text-reading` | Có | 17 / 18 Source Serif 4 | 1,7, ≤ 68ch | bài đọc |
| `--text-body` | Có | 15 / 16 | 1,5 | UI |
| `--text-label` | **Mới** | 13 / 14, 600 | 1,35 | nhãn chip, HUD |
| `--text-caption` | Có | 12 / 13 | 1,4 | chú thích (sàn tuyệt đối 12 px) |
| `--text-input` | Có | 16 | 1,5 | ô nhập (Safari không tự zoom) |

Cài đặt "Cỡ chữ" nhân `--text-scale` 0,9 / 1 / 1,15 / 1,3 cho mọi token chữ (trừ HUD); bố cục phải chịu được 1,3 và zoom 200%.

### 2.5 Khoảng cách và kích thước

| Token | Có chưa | Giá trị | Ghi chú |
|---|---|---|---|
| `--space-1..16` | Có | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 | lưới 4 px |
| `--space-section` | Có | `clamp(12px, 2.4vh, 24px)` | |
| `--gutter` | **Mới** | 16 (iPhone) / 24 (iPad) / 32 (laptop) | lề ngang |
| `--tap-min` | **Mới** | 44 px | sàn; WCAG 2.2 AA chỉ cần 24 px, nhưng ta theo Apple 44 pt [S] |
| `--tap-comfy` | **Mới** | 48 px | ô đáp án, chip Mổ đề |
| `--cta-h` | **Mới** | 56 px | nút chính dính đáy |
| `--hud-h` | **Mới** | 48 px (iPhone) / 56 px | HUD màn chơi (đổi từ 56 px trên iPhone để câu hỏi lên cao hơn) |
| `--tabbar-h` | **Mới** | 64 px + `env(safe-area-inset-bottom)` | ẩn ở màn chơi |
| `--sheet-max` | **Mới** | `min(55dvh, 520px)` | FeedbackPanel |
| `--measure` | **Mới** | 68ch đọc / 60ch giải thích | |

### 2.6 Bo góc

| Token | Có chưa | Giá trị | Dùng |
|---|---|---|---|
| `--radius-xs` | **Mới** | 4 | badge nhỏ, gạch chân lỗi dạng khối |
| `--radius-sm` | Có | 8 | chip nhỏ |
| `--radius-md` | Có | 14 | ô đáp án, ô nhập |
| `--radius-lg` | Có | 22 | thẻ |
| `--radius-xl` | Có | 24 | thẻ lớn |
| `--radius-2xl` | **Mới** | 28 | đầu sheet, hero |
| `--radius-pill` | Có | 999 | pill, nút tròn |
| Luật đồng tâm | **Mới** | `inner = outer − padding` (thẻ 22, đệm 8 → ô trong 14) | học Liquid Glass |

### 2.7 Độ sâu (5 mức) [Đề xuất]

| Mức | Tên | Sáng | Tối | Dùng |
|---|---|---|---|---|
| 0 | phẳng | không bóng | không bóng | vùng chữ học, Exam |
| 1 | nổi | `--shadow-tint` nhẹ (`0 2px 8px rgb(120 70 140/.08)`) | `0 2px 8px rgb(0 0 0/.35)` | thẻ, ô đáp án |
| 2 | nổi cao | `0 10px 28px rgb(120 70 140/.14)` | `0 10px 28px rgb(0 0 0/.45)` | thẻ hover/được chọn, LiveCard |
| 3 | lớp kính | kính §1.4 + `--glass-edge` | như trên | HUD, tab bar |
| 4 | phủ | `0 -8px 32px rgb(60 30 80/.16)` | `0 -8px 32px rgb(0 0 0/.55)` | sheet, modal |

Bóng là **lớp riêng** animate bằng `transform`/`opacity`, không animate `box-shadow` (giữ luật cũ). Nút chính có môi: `--lip: 0 4px 0 color-mix(in oklab, var(--color-primary) 70%, black)`.

### 2.8 Motion tokens

Tính % vượt (overshoot) bằng công thức lò xo khối lượng 1 (mặc định của motion), trong phiên này [V].

| Token | Có chưa | Giá trị | ζ / vượt / ổn định ≈ | Dùng |
|---|---|---|---|---|
| `dur.instant` | Có | 80 ms | – | nhấn |
| `dur.snap` | **Mới** | 120 ms | – | đổi trạng thái chip, ô |
| `dur.fast` | Có | 160 ms | – | đổi màu, fade |
| `dur.base` | Có | 240 ms | – | trượt câu |
| `dur.slow` | Có | 400 ms | – | highlight bằng chứng, số lăn |
| `dur.calm` | **Mới** | 560 ms | – | chuyển màn khung (Hôm nay ↔ Thống kê); Headspace dùng 400–800 ms [S] |
| `dur.celebrate` | Có | 900 ms (đếm Recap ≤ 1 500 ms) | – | |
| `spring.snappy` | Có | 500 / 32 | 0,72 / 4,0% / 0,25 s | nút, chọn đáp án |
| `spring.soft` | Có | 220 / 26 | 0,88 / 0,3% / 0,31 s | sheet, thẻ trở về |
| `spring.bouncy` | **Đổi** (380/14) | **400 / 27** | 0,68 / **5,6%** / 0,30 s | đúng, combo, Lexi. Bản cũ: 0,36 / **29,9%** / 0,57 s, sai với "≤ 6%" trong `13` §2 |
| `spring.snap` | **Mới** | 600 / 49 | 1,00 / 0% / 0,16 s | đặt vào ô, kéo thả, nhãn Mổ đề |
| `spring.settle` | **Mới** | 300 / 35 | 1,01 / 0% / 0,23 s | layout (FLIP), sắp xếp lại |
| `spring.popIcon` | **Mới** | 420 / 20 | 0,49 / 17% / 0,40 s | **chỉ icon/emoji không có chữ** (Lexi nảy, huy hiệu mới) |
| `ease.out` | Có | `(.2,.8,.2,1)` | – | vào |
| `ease.in` | Có | `(.4,0,1,1)` | – | ra |
| `ease.emph` | **Mới** | `(.05,.7,.1,1)` (M3 emphasized decelerate [S]) | – | sheet, panel lớn |
| `ease.roll` | **Mới** | `(.34,1.56,.64,1)` (Balatro guide [S]) | – | **chỉ** số lăn trong khung có `overflow:hidden` |
| `stagger.list` | **Mới** | 40 ms (tối đa 12 mục) | – | danh sách |
| `stagger.stat` | **Mới** | 60 ms | – | 3 ô thống kê Recap |
| `shake.soft` | **Mới** | `x:[0,-4,4,-2,0]` 220 ms | – | sai (thay ±6×3/300 ms) |
| `shake.boss` | **Mới** | ≤ 8 px, ≤ 300 ms, mô hình "trauma²" [S] | – | boss trúng đòn, lên band |
| `hitstop` | **Mới** | 50 ms (chỉ bậc Đầy đủ) | – | đúng câu khó, boss |

Luật snap: sau mọi animation, giá trị cuối được gán bằng tay (`x: Math.round(x)`, `scale: 1`) và gỡ `will-change`. `restDelta: 0.001`, `restSpeed: 0.01` cho mọi spring có chữ.

### 2.9 Âm thanh (sound tokens) [Đề xuất; số loudness là kinh nghiệm, S]

| Token | Giá trị | Ghi chú |
|---|---|---|
| `sound.key` | Đô trưởng ngũ cung (C D E G A) | mọi cue có cao độ đều trong giọng này, nên nghe chồng vẫn hài hoà |
| `sound.ladder` | 8 nấc: 523, 587, 659, 784, 880, 1 047, 1 175, 1 319 Hz (rate 1,000 → 2,520 nếu dùng mẫu gốc C5) [V tính] | đúng-liên-tiếp n → nấc `min(n−1, 7)`; ≥ 8 giữ nấc 8 + thêm lớp lấp lánh; vỡ combo → về nấc 1, im lặng |
| `sound.ladder.method` | Tổng hợp bằng ZzFX/WebAudio theo tần số **hoặc** 2 mẫu gốc (C5, G5) | tránh rate > 1,6 làm méo âm sắc (kiểu "chipmunk") |
| `sound.band` | Năng lượng chính 600 Hz–2 kHz; cắt < 150 Hz (loa iPhone), dịu > 6 kHz | Microsoft UX guide 600 Hz–2 kHz [S] |
| `sound.loudness` | File ≥ 1 s: −20 LUFS tích hợp. Cue ngắn < 1 s: khớp **short-term** −20 ±1,5 LU, đỉnh ≤ −3 dBTP | độ to cảm nhận phải đều cả họ [S] |
| `sound.fade` | fade-in 3 ms, fade-out 10–15 ms mọi cue | chống "tách" đầu/cuối, quan trọng cho cảm giác ASMR |
| `sound.attack` | click 1–3 ms; bong bóng/chuông 5–12 ms | thời gian tắt (release) ảnh hưởng mạnh tới cảm xúc (nghiên cứu Wiley 2025 [S]) |
| `sound.jitter` | ±3% cho `tap`, `flip`, `select`; ±0% cho `correct` (giữ đúng giọng) | chống "máy móc" |
| `sound.bus` | `ui` −6 dB, `feedback` 0 dB, `reward` −2 dB, `music` −18 dB; khi phản hồi phát, nhạc giảm thêm 8 dB trong 400 ms | âm lượng gốc mặc định 0,7 |
| `sound.voices` | ≤ 2 tiếng chồng; `tick` ≤ 30/s; `blip` ≤ 12/s | |
| `sound.silence` | Không SFX khi: audio học phát, đang ghi âm, đang gõ editor (đến khi dừng gõ 2 s), Exam (trừ `timeup`) | đã có cờ `blockedBySpeechOrTrack` [V], nối ở mọi màn |
| `sound.unlock` | Mở khoá AudioContext ở chạm đầu tiên; giải mã sẵn AudioBuffer | iOS bắt buộc [S] |

### 2.10 Khác

| Token | Có chưa | Giá trị |
|---|---|---|
| `--z-*` | Có | content 0 · hud 10 · fx 20 · sheet 30 · modal 40 · toast 50 |
| `--z-mascot` | **Mới** | 15 (trên HUD khung, dưới fx) |
| `--focus-ring` | **Mới** | `0 0 0 2px var(--color-bg), 0 0 0 4px var(--color-focus)` (vòng đôi, đọc được trên mọi nền) |
| `data-glass="off"` | **Mới** | thuộc tính `<html>` khi bật "Giảm trong suốt" |

### 2.11 Khối CSS đề xuất (dán vào `tokens.css` khi làm task UI-tokens)

```css
:root, [data-theme="light"] {
  --color-bg:#FFF8F3; --color-surface:#FFFFFF; --color-surface-2:#F8F1FB; --color-paper:#FFFDF8;
  --color-text:#2B2340; --color-text-dim:#554A68; --color-text-faint:#6A607C;
  --color-border:#8A7FA0; --color-border-strong:#6F6488; --color-border-subtle:#EFE6F2;
  --color-primary:#C23A78; --color-focus:#5B3FD0; --color-on-accent:#FFFFFF;
  --color-vocab:#6A3FC2; --color-listening:#0B6A80; --color-reading:#0E7350; --color-writing:#8F4E00;
  --color-speaking:#B02560; --color-correct:#17703F; --color-wrong:#B0302A; --color-partial:#7D5A00; --color-info:#2F55C4;
  --tint-pink:#FFD9EA; --tint-mint:#CFF3E3; --tint-lilac:#E6DBFF; --tint-sky:#D3EAFF; --tint-butter:#FFF1BF; --tint-peach:#FFDCCB;
}
[data-theme="dark"] {
  --color-bg:#16132A; --color-surface:#201C37; --color-surface-2:#2A2546; --color-paper:#1C1932;
  --color-text:#F4EFFF; --color-text-dim:#C9C1DE; --color-text-faint:#A9A0C2;
  --color-border:#7C72A3; --color-border-strong:#9A90BE; --color-border-subtle:#2F2A4D;
  --color-primary:#F4A7CB; --color-focus:#C8B6FF; --color-on-accent:#2A1633;
  --color-vocab:#C8B6FF; --color-listening:#8BDDEE; --color-reading:#8FE3C0; --color-writing:#FFCF8A;
  --color-speaking:#FFA9C8; --color-correct:#8DE8AE; --color-wrong:#FFA79F; --color-partial:#FFDF8A; --color-info:#AFC8FF;
  --tint-pink:#3A2442; --tint-mint:#1E3A35; --tint-lilac:#2E2750; --tint-sky:#1F3048; --tint-butter:#3A3320; --tint-peach:#3D2730;
}
```

---

## 3. Từng loại màn

### 3.0 Khung chung (áp cho mọi màn)

| Thành phần | iPhone 375–430 | iPad dọc 768–834 | iPad ngang 1024–1180 / laptop 1280–1440 | Laptop thấp 1366×768 |
|---|---|---|---|---|
| Shell màn khung | header 56 kính + tab đáy 64 kính + safe-area | tab đáy; nội dung `max-w-720` | sidebar 240 đặc; nội dung `max-w-1200` | như laptop; hero thấp hơn, vẫn ≥ 15% |
| Shell màn chơi | HUD 48 kính (✕ · tiến độ 8 px · combo · ngọc/XP · loa); **ẩn tab đáy**; nút chính dính đáy 56 | HUD 56; thẻ `max-w-640` | HUD 56; thẻ `max-w-720`; cột phải 280 (RunMap, ngọc, KeyHint) | HUD 48; khoảng cách `clamp()` |
| Vùng chữ học | nền `--color-paper`, đệm 16, bo 22, phẳng (mức 0) | như iPhone | như iPhone | như iPhone |
| Sheet | từ đáy, `--sheet-max`, tay nắm kéo được **và** nút "Đóng" (SC 2.5.7) | từ đáy | panel phải 400 px | panel phải |
| Lexi | chỉ ở màn khung và Recap (72–160 px) | ≤ 180 | ≤ 220 | ≤ 160 |

Trạng thái bắt buộc cho mọi thành phần tương tác (giữ `12` §5, thêm 2): `idle · hover (chỉ con trỏ) · pressed · focus-visible (--focus-ring) · selected (viền 2 px mực + ✓) · disabled (có lý do) · loading (skeleton đúng hình) · correct · wrong · partial · empty · error · offline` + **mới:** `locked` (Band Gate chưa mở: icon khoá + điều kiện mở) và `syncing/saved` (editor).

A11y chung (WCAG 2.2 [S]):
- 2.4.11 *Focus Not Obscured*: HUD/tab bar kính không được che phần tử đang focus. Dùng `scroll-padding-top: var(--hud-h)` và `scroll-padding-bottom: calc(var(--cta-h) + safe-area)`.
- 2.5.7 *Dragging Movements*: mọi kéo thả (Overview Forge, sắp xếp, sheet) phải có cách chạm/bấm thay thế.
- 2.5.8 *Target Size*: ta theo 44 px.
- `aria-live="polite"` cho đúng/sai; `role="timer"` không đọc mỗi giây (chỉ đọc mốc 5', 1', 10 s).

### 3.1 Drill (V1, V2, V3, L2, N3 bước chấm, Error Boss drill)

| Vùng (trên → dưới) | iPhone 390×844 | iPad | Laptop |
|---|---|---|---|
| HUD 48 | ✕ (44) · thanh tiến độ 8 px có vệt sáng · combo "×3" Baloo · XP · loa | + tên chặng | + tên chặng, KeyHint |
| Thẻ câu (paper) | `top` ≤ 72 px; từ khoá `--text-word`; ngữ cảnh `--text-question` | `max-w-640` giữa | `max-w-720`; RunMap cột phải |
| Đáp án | 2–4 ô cao ≥ 56, đệm 16, chữ 17; ô 1–2 trong màn đầu ở 375×667 | lưới 2×2 nếu ngắn | lưới 2×2 + phím 1–4 |
| Ô gõ (recall) | 16 px, có nút "Kiểm tra" ngay trên bàn phím (`visualViewport`) | | Enter |
| Nút chính | dính đáy 56 (Kiểm tra → Tiếp) | trong thẻ | trong thẻ + KeyHint |
| FeedbackPanel | sheet ≤ 55dvh: tiêu đề có icon (✓/✕/≈) + đáp án + lý do + bằng chứng (bấm được) + "Lần sau để ý" | sheet | panel phải 400 |

- **States:** chờ, đã chọn, đúng, sai, gần đúng (L2 chính tả), hết giờ, interstitial giữa chặng (Lexi 1,2 s), mất mạng (vẫn chơi được, dữ liệu cục bộ).
- **A11y:** phím 1–4, Enter, Esc mở hộp thoát; ✓/✕ kèm chữ; đáp án đúng có cả viền nét đứt và chữ "Đáp án đúng".
- **Asset:** icon game (Fluent), không minh hoạ, không Lexi trong câu.

### 3.2 Bài đọc / nghe kiểu đề thi (R1, R2, L1, X1, N4 Vườn input)

| Vùng | iPhone | iPad dọc | iPad ngang / laptop |
|---|---|---|---|
| Bố cục | 2 tab cố định "Bài đọc / Câu hỏi" (segmented, 44) + đánh dấu số câu đã làm | tab (< 900 px) | 2 cột 55/45, cột câu hỏi cuộn riêng |
| Bài đọc | Source Serif 17/1.7, ≤ 68ch, nền paper, **không gì động** | 18/1.7 | 18/1.7 |
| Bôi bằng chứng (Luật sư) | chạm câu để chọn (cả câu), chạm lần 2 để bỏ; thanh công cụ nổi nhỏ trên câu "Gắn câu X" | như iPhone | chọn bằng chuột hoặc phím |
| Ngân sách lỗi | 5 viên ngọc trong HUD (không trong vùng đọc) | | cột phải |
| Player (L1) | thanh dưới cố định: play/pause 56, tua ±5 s, tốc độ, sóng tĩnh | | |
| Chế độ Thi (X1) | theme Exam, timer chỉ đổi màu ở 10%, không SFX trừ `timeup` | | |

- **States:** đang đọc; đã chọn bằng chứng; khoá đáp án chưa có bằng chứng (nhãn "đoán", màu partial + icon 🎲 không dùng; dùng chữ); đang phát audio (mọi SFX tắt); audio lỗi/thiếu (EmptyState + "Đọc transcript"); hết giờ.
- **A11y:** đoạn có `id` để bằng chứng nhảy tới; VoiceOver đọc "Câu 3 của đoạn B, đã gắn làm bằng chứng cho câu hỏi 5"; tốc độ audio 0,75–1,25.

### 3.3 Writing editor (W1, W2, N2 bước viết overview, N3 dịch ngược)

| Vùng | iPhone | iPad | Laptop |
|---|---|---|---|
| Đầu | HUD tối giản: ✕ · đề (bấm mở sheet đề) · timer dạng thanh (không số nhấp nháy) · word count | + Plan Gate thu gọn | 2 cột: đề + Plan bên trái 360, editor phải |
| Plan Gate 5' | thẻ gập: lập trường, 2–3 luận điểm, ví dụ; ✓ vẽ nét khi đủ | | luôn mở bên trái |
| Editor | `textarea` nền paper, Be Vietnam Pro? **Không**: tiếng Anh dùng **Source Serif 4 17/1.6** để đọc lại dễ; con trỏ to; không animation khi gõ | 18 | 18, `max-w-72ch` |
| Thanh trên bàn phím (iOS) | word count · "Kiểm" · "Xong" (theo `visualViewport`) | | |
| Lỗi Harper | gạch chân trên lớp phủ (mirror div). Chạm → sheet gợi ý: "Áp dụng" / "Bỏ qua" / "Vì sao" | | popover cạnh từ |
| Lưu | "Đã lưu 12:03" chữ faint, không spinner | | |

**Gạch chân Harper [Đề xuất; API harper.js chưa ổn định, có `WorkerLinter` chạy trong worker [S]]:**

| Loại | Kiểu gạch (không chỉ màu, SC 1.4.1) | Màu | Hiện khi |
|---|---|---|---|
| Chính tả | lượn sóng 2 px | `--color-wrong` | dừng gõ 800 ms |
| Ngữ pháp | gạch đôi mảnh | `--color-info` | dừng gõ 800 ms |
| Văn phong / lặp từ / từ nối dày (Connector Diet) | chấm 2 px | `--color-partial` | chỉ khi bấm "Kiểm" |
| Mã lỗi hệ thống của Bang (Error Boss) | gạch liền + icon Boss nhỏ ở lề | `--color-speaking` | chỉ sau khi chấm |

- Gạch chân hiện bằng fade 160 ms, **không** nhấp nháy. Gợi ý không tự sửa. Khi gõ lại trong từ bị gạch, gạch đó ẩn ngay.
- **Word count:** đếm theo một hàm thống nhất (từ = chuỗi chữ/số, gạch nối giữ 1 từ), `tabular-nums`. Trạng thái: < 250 (Task 2) chữ faint "Còn 37 từ nữa"; 250–320 chữ correct ✓; > 320 chữ partial "Dài, coi chừng thời gian". Task 1 dùng mốc 150/200. Không lăn số khi gõ; chỉ lăn khi chấm xong.
- **States:** trống (gợi ý mở bài từ Plan), đang gõ, dừng, đang kiểm (Harper tải lần đầu: thanh tiến độ % + "Chạy trên máy, không gửi đi đâu"), lỗi tải Harper (vẫn viết được, nút "Thử lại"), đã nộp, đã chấm (band theo tiêu chí, nổi tiêu chí thấp nhất, % câu không lỗi), Rewrite round (diff màu theo **cụm**, không theo ký tự).
- **Im lặng:** không SFX khi gõ; âm `select` nhỏ chỉ khi "Áp dụng" gợi ý.

### 3.4 Speaking recorder (S1, S2, N5, V3 bản nói)

| Vùng | iPhone | iPad / laptop |
|---|---|---|
| Đầu | thẻ "Giám khảo" (icon Fluent *Speaking head*, không Lexi) + câu hỏi 18 px | trái: câu hỏi; phải: transcript |
| Đồng hồ Part 2 | vòng chuẩn bị 60 s (đếm ngược tĩnh, số tabular) → nói 2' | |
| Nút ghi | tròn 88 px ở vùng ngón cái; vòng ngoài scale theo RMS qua `MotionValue` (không re-render) | 96 px |
| Sau khi dừng | transcript có vạch pause (giữa cụm = xám, giữa ý = vàng), heatmap từ 3 mức (đúng/gần/sai, có icon); "Nói lại câu này" | |

- **States:** chưa cấp mic (hướng dẫn Cài đặt iOS → Safari → Micro), tải model ASR lần đầu (thanh % + dung lượng + "Huỷ"), sẵn sàng, đếm ngược, đang ghi, tạm dừng, đang xử lý, kết quả, lỗi mic/bộ nhớ đầy, offline (ghi được, xử lý sau).
- **Âm:** `record-start` phát xong **rồi** mới mở mic (chờ 150 ms); `record-stop` phát sau khi đóng mic. Không SFX nào trong lúc ghi.
- **A11y:** nút có nhãn "Bắt đầu ghi / Dừng ghi", phím Space; RMS chỉ là trang trí (`aria-hidden`), còn trạng thái ghi được đọc bằng chữ.

### 3.5 Recap (mọi mode)

| Thứ tự | iPhone | Laptop |
|---|---|---|
| 1 | Đầu `--grad-dream` + Lexi đúng trạng thái 120 px | 160 px |
| 2 | **Payoff trước**: độ chính xác (số lăn) + "Đúng 18 × Combo ×1.5 = 27 XP" đếm kiểu Balatro có nhãn lý do | |
| 3 | 3 ô thống kê vào lần lượt 60 ms: combo dài nhất, thời gian, từ mới thuộc | |
| 4 | Danh sách câu sai (bấm để ôn lại) | cột phải |
| 5 | Với L/R/X1: nút **"Mổ đề (2 phút)"** là nút chính | |
| 6 | "Tiếp" → `nextTask` | |

- Bấm/Enter bỏ qua đếm. Confetti pastel chỉ khi ≥ 80%. < 50%: Lexi `dong-vien` + 1 câu có số thật ("Sai nhiều nhất ở NG, 4/6 câu"), không confetti.

### 3.6 Boss (V1 boss chặng, N1 Error Boss)

| Vùng | iPhone | Laptop |
|---|---|---|
| Thẻ Boss | icon Fluent *Alien monster* (có bản Animated [V]) 96 px + tên mã lỗi bằng lời người học ("Quên mạo từ trước danh từ đếm được") + thanh máu 3 khúc (= 3 bài liên tiếp không tái xuất) | 140 px, cột trái |
| Câu sai của chính mình | chữ mờ (`--color-text-faint`) **không gạch đỏ**, ngay dưới là bản sửa rõ (paper) | 2 cột trước/sau |
| Drill | cloze → chọn → tự viết lại (giảm dần trợ giúp) | |
| Trạng thái | khoẻ / bị đánh (khúc máu vỡ) / hồi (lỗi tái xuất: khúc máu mọc lại, giọng trung tính "Lỗi này quay lại 1 lần, ta đánh tiếp") / bị hạ (sau 3 bài) | |

- Thân thiện, không xấu hổ: Boss là "con quái nhỏ của lỗi", không phải lời chê. Không dùng chữ "thất bại".

### 3.7 Hôm nay

| Vùng | iPhone 390 | iPad | Laptop |
|---|---|---|---|
| Hero (≥ 15%) | thẻ **"Việc tiếp theo"** ở `top` ≤ 120 px, nền `--grad-dream`, icon game 64, "Ôn 42 thẻ · ~9 phút", nút chính "Bắt đầu" (Enter). Lexi `co-vu` 96 px đứng trên mép thẻ + bong bóng ≤ 12 từ có số thật | 2 cột: việc tiếp + vòng mục tiêu | 3 cột |
| Nhiệm vụ | 3 thẻ như lá bài lệch 4 px / −1,5°, thẻ đầu nổi mức 2 | | |
| Vòng mục tiêu ngày | 96 px + số phút | | |
| Streak | 🔥 Fluent *Fire* (Animated [V]) + lịch 7 ô; 2 ngày nghỉ có kế hoạch hiện bằng ❄️ *Ice*/freeze | | |
| Strand Ring mini | vòng 4 màu 56 px + nhãn mạch thấp nhất "Input 9% → thử Vườn input" | | |
| Chip phụ | "Phiên 10' ngày bận", banner "Tuần chuyên đề: NG" khi có | | |

- **States:** lần đầu (chỉ 1 thẻ "Thiết lập 90 giây"), đã xong ngày (Lexi `an-mung` tĩnh + "Hẹn mai"), sau 21:00 chưa học (`ngu` + "5 phút Daily Run vẫn giữ streak"), không có thẻ đến hạn, offline.

### 3.8 Hub (bộ sưu tập máy game)

| Vùng | iPhone | iPad | Laptop |
|---|---|---|---|
| Đầu | tiêu đề + Lexi `idle` 72 + câu gợi ý theo kỹ năng xa mục tiêu nhất | | |
| Lọc | chip kỹ năng (44) cuộn ngang | | |
| Khu theo Band Gate | "Khu 6.5", "Khu 7.0"… mỗi khu là 1 hàng; khu chưa mở = thẻ khoá có điều kiện | | |
| Thẻ game | LiveCard: icon 64–96, dải màu kỹ năng 6 px, "Lần cuối: hôm qua · Band 6.5"; bấm cả thẻ → sheet chọn chế độ (Luyện/Thi/Học ngược) | lưới 2–3 cột | 3–4 cột |
| "Sắp có" | xám, cuối danh sách | | |

- LiveCard nghiêng chỉ theo con trỏ trên laptop/iPad có chuột. **iPhone: không dùng `deviceorientation`** (iOS bắt hỏi quyền, không đáng cho một hiệu ứng trang trí) [Đề xuất].

### 3.9 Thống kê / Band trajectory / Strand Ring / Tổng kết tuần

Theo skill `dataviz`: nhãn trực tiếp, không chỉ có chú giải, màu lấy từ token mực, có số, có bảng thay thế.

| Biểu đồ | iPhone 390 | iPad / laptop | Quy tắc trung thực |
|---|---|---|---|
| **Band trajectory** | **4 hàng nhỏ** (small multiples), mỗi kỹ năng 1 sparkline 64 px cao: điểm thật (chấm), xu hướng 4 tuần (đường), dự báo (dải mờ = khoảng), vạch 8.0 nét đứt, vạch ngày thi dọc; số cuối "≈ 6.5 (6.0–7.0)" bên phải | 1 biểu đồ 4 đường, nhãn ở đầu đường, bấm để tách 1 kỹ năng | Luôn hiện khoảng, không chỉ số đơn. < 3 điểm dữ liệu → "Cần thêm 2 bài để dự báo" |
| **Strand Balance Ring** | donut 120 px, 4 cung màu tint + viền mực, % ghi **ngoài** cung, mạch < 15% có icon ⚠ + chữ | 160 px | Tổng = 100%; thời gian thật |
| **Ngân sách lỗi theo đề** | hàng 5 viên ngọc mỗi đề, 10 đề gần nhất | | |
| **Mổ đề tuần** | thanh ngang 5 nhãn (icon + chữ + số) | | |
| **Tổng kết tuần** (Chủ nhật) | 3 thẻ: lỗi đã diệt (Boss), tiêu chí tiến bộ nhất, trọng tâm tuần tới | | |

- Animation: đường vẽ bằng `pathLength` 600 ms một lần khi vào màn (E1); reduced-motion → hiện ngay.
- A11y: mỗi biểu đồ có nút "Xem dạng bảng" (`<table>` thật); `aria-label` tóm tắt ("Listening đi từ 5.5 lên 6.5 trong 6 tuần").
- Empty: minh hoạ + Lexi `suy-nghi` + "Làm 1 đề Listening để có điểm đầu".

### 3.10 Nhập gói riêng / nhập kết quả đề ngoài

| Bước | iPhone | Laptop |
|---|---|---|
| 1. Chọn nguồn | 3 thẻ lớn: "Chọn file", "Dán văn bản", "Nhập điểm đề ngoài" | + vùng thả file (luôn kèm nút bấm, SC 2.5.7) |
| 2. Xem trước | bảng rút gọn 5 dòng đầu + số mục hợp lệ/lỗi | bảng đầy đủ |
| 3. Lỗi theo dòng | "Dòng 12: thiếu nghĩa" + nút sửa tại chỗ | |
| 4. Nhập | thanh tiến độ thật + "Đã thêm 240 thẻ vào gói 'Cambridge 18'" | |
| Điểm đề ngoài | form ≤ 3 phút: chọn đề, nhập số câu đúng từng section, ô dự đoán band trước (calibration) | phím Tab/Enter |

- **States:** trống, đang đọc file, xem trước, lỗi định dạng (mã ngắn + "Xem mẫu"), trùng lặp (chọn: bỏ qua/ghi đè/gộp), bộ nhớ gần đầy (hiện dung lượng), thành công (`snap` + ✓, E1, không confetti).

### 3.11 Cài đặt

Nhóm, thứ tự [Đề xuất]:
1. **Âm thanh**: âm lượng tổng; SFX bật/tắt; nhạc nền (mặc định tắt); giọng đọc/audio học (tách riêng); "Âm khi trả lời đúng" (tắt được riêng, bài học Khan Academy [S]); nút "Nghe thử" cho từng nhóm.
2. **Chuyển động**: Theo hệ thống / Giảm / Đầy đủ; Tắt hạt; Giảm trong suốt; Tắt rung (ghi chú: "iPhone không hỗ trợ rung từ web").
3. **Hiển thị**: Theme (Hệ thống/Sáng/Tối); Cỡ chữ (4 mức); Font đọc (Source Serif / Lexend).
4. **Lexi**: Hiện nhân vật; Đổi tên.
5. **Dữ liệu**: dung lượng (gói riêng, audio, model ASR) + nút xoá từng loại (có xác nhận); xuất/nhập sao lưu.
6. **Giới thiệu**: Credits (đọc từ `CREDITS.md`).
- Slider: thumb 24 px + vùng chạm 44 px; switch dùng `<input type="checkbox" switch>` thật (trên iOS có thể có haptic tự nhiên khi người dùng tự bật tắt, không phụ thuộc vào nó).
- Không Lexi, không hiệu ứng ngoài phản hồi của công tắc.

### 3.12 Màn mới khác (ngắn)

| Màn | Điểm UI chính |
|---|---|
| **Overview Forge (N2)** | Biểu đồ SVG sinh từ dữ liệu (token màu, nhãn trực tiếp) trên cùng. Dưới là "khay" các điểm dữ liệu dạng chip 48 px. **Chạm chip → chạm nhóm** (không bắt kéo); trên laptop kéo thả được. Bước xếp hạng 3 xu hướng dùng nút ↑↓ + FLIP. Viết overview 2 câu trong editor rút gọn |
| **Mổ đề** | Mỗi câu (kể cả đúng mà không chắc) có 5 chip nhãn 48 px với icon + chữ, phím 1–5. Đồng hồ ≤ 2' dạng thanh mảnh, không áp lực. Xong → thống kê nhỏ |
| **Daily Paraphrase** | Câu gốc trên paper; ô gõ; 3 ô kết quả (Giữ nghĩa / Đổi cấu trúc / Từ chính xác), mỗi ô có icon + chữ + màu; 1 lần/ngày; xong là xong |
| **Dịch ngược (N3)** | Diff **theo cụm** 2 đoạn: cụm khác nền tint (lilac = collocation, butter = cấu trúc) + gạch dưới khác kiểu; bấm cụm → "Thêm thành thẻ" |
| **Band Gate** | Thẻ cổng `--grad-dream` + icon *Door*/*Locked*; điều kiện mở dạng checklist; mở → E3 (1 lần) |

---

## 4. Bảng Animation & âm thanh

### 4.1 Quy ước
- **Bậc**: E0 phản hồi học (không bao giờ cắt) · E1 nhịp · E2 trang trí sống · E3 lễ hội (giữ `13` §1).
- **Haptic** (chỉ Android/Chrome có `vibrate`; iPhone = không có, §4.4): số ms hoặc mẫu.
- **RM** = reduced-motion hoặc bậc Thấp. Âm thanh **giữ** ở RM (trừ khi tắt SFX).
- Cue nằm trong sprite `sfx.ts`; tên mới đánh dấu *(mới)*. Thời lượng ở §5.6.
- Exam: chỉ dòng A13 (đổi màu) và A14 (`timeup`).

### 4.2 Bảng sự kiện

**A. Lõi drill (thay bảng `03` §3 cho các dòng trùng)**

| # | Sự kiện | Motion | Âm | Hạt / ánh sáng / số | Haptic | RM | Bậc |
|---|---|---|---|---|---|---|---|
| A1 | Nhấn nút/ô | `scale .97` 80 ms → `spring.snappy`; nút chính xuống môi 4 px | `tap` (3 biến thể xoay vòng, jitter ±3%) | – | 8 | đổi màu nền 80 ms | E0 |
| A2 | Chọn đáp án | ô: viền 2 px mực + nền tint 120 ms; ✓ nhỏ ở góc | `select` | gợn 240 ms opacity .2→0 (E1) | 8 | không gợn | E0 |
| A3 | **Đúng** (combo n) | hitstop 50 ms (Đầy đủ) → `scale 1→1.04→1` `spring.bouncy`; ✓ vẽ nét 220 ms; nền mint | `correct` nấc `min(n−1,7)` của thang §2.9 | 8–12 bong bóng/sao 4 cánh pastel 500 ms; `+10 XP` bay 32 px/600 ms | 15 | màu + ✓ hiện ngay, không scale/hạt | E0 + E1 (XP) + E2 (hạt) |
| A4 | **Sai** | `shake.soft` ±4 px × 2/220 ms **chỉ thẻ câu**; nền peach; ✕ + "Chưa đúng"; 200 ms sau đáp án đúng viền nét đứt mint | `wrong` (nốt A3 trầm, gỗ/nỉ, −4 dB) | **không** | 25-35-25 | đổi màu viền + icon, không lắc | E0 |
| A5 | Gần đúng (chính tả L2, ELSA-style) | ký tự sai gạch chân butter nhấp 2 lần/400 ms; ký tự đúng loé mint 30 ms/ký tự | `partial` (1 nốt E5 đơn) | – | 10 | gạch tĩnh | E0 |
| A6 | Combo lên ×3/×5/×10 | số combo `spring.popIcon` 1.3→1; HUD `scale 1.04` 120 ms | `combo-up` (arpeggio 3 nốt C-E-G, ×10 thêm nốt C cao) | lửa nhỏ quanh số (3 cỡ); ×10: 20 hạt | 20 | số đổi màu | E1 + E2 |
| A7 | Combo vỡ | số rơi `y:+8` + mờ 240 ms | **không** | không | – | mờ | E1 |
| A8 | Câu mới vào | cũ trượt trái −24/mờ 160 ms; mới `x:24→0` 240 ms | `flip` rate 0,95–1,05 (−10 dB) | vệt sáng thanh tiến độ 400 ms | – | fade 100 ms | E1 |
| A9 | Lật thẻ V1 | mẫu lật an toàn WebKit (`13` §5.1), `rotateY` 320 ms `spring.soft`, `perspective` 1000 | `flip` | specular quét khi qua 90° | – | crossfade 120 ms | E1 |
| A10 | Mở FeedbackPanel | sheet trượt `ease.emph` 320 ms; chữ giải thích hiện từng cụm 18 ms/ký tự, **trần 600 ms** rồi hiện hết | `sheet` *(mới)* (whoosh mềm −10 dB); `blip` **tắt mặc định** | quote bằng chứng highlight trái→phải 400 ms | – | hiện ngay | E1 |
| A11 | Highlight bằng chứng (R1) | nền butter 30% quét 400 ms | `highlight` | 4 lấp lánh nhỏ ở hai đầu span (E2) | – | nền hiện ngay | E1 |
| A12 | +XP gộp | các `+10` trong 1 s gộp, bay cong 500 ms về ô XP; ô XP số lăn | `coin` *(mới)* khi chạm | ô XP loé | – | số đổi ngay | E1 |
| A13 | Timer còn 10% | thanh/chữ đổi màu partial; **không** scale | `timer-tick` 10 s cuối (−14 dB) **trừ Exam** | vignette viền khung 0→8% (không ở vùng chữ) | – | chỉ màu | E0 (màu) / E1 |
| A14 | Hết giờ | khung game `shake.soft` 1 lần | `timeup` | – | 60 | chỉ màu | E0 |
| A15 | Mất 1 viên ngọc (ngân sách lỗi) | viên tối dần + thu `scale .85` 300 ms, nứt nhẹ | `gem-lose` *(mới)* (−10 dB) | 3 mảnh thuỷ tinh nhỏ rơi (E2) | 15 | viên đổi xám | E0 |

**B. Khung, Recap, mốc**

| # | Sự kiện | Motion | Âm | Hạt / số | Haptic | RM | Bậc |
|---|---|---|---|---|---|---|---|
| B1 | Mở game từ Hub/Hôm nay | `layoutId` thẻ → nền game 350 ms `spring.settle` | `whoosh` *(mới)* rate 0,9 | màu kỹ năng tràn 0→6% | – | fade 120 ms | E1 |
| B2 | Chuyển màn khung | `routeVariants` nhưng `dur.calm` 560 ms ra/vào chồng nhau | – | – | – | fade 100 ms | E1 |
| B3 | Recap vào | tiêu đề rơi `spring.bouncy`; 3 ô stagger 60 ms | – | – | – | hiện ngay | E1 |
| B4 | Recap đếm kiểu Balatro | mỗi nhịp: nhãn lý do pop + số lăn; tổng ≤ 1,5 s; bấm/Enter bỏ qua | `tick` theo **thang ngũ cung** (không tăng liên tục 1.0→1.6), kết `session-done` | ≥ 80%: confetti pastel 60 hạt (E3) | 20 | số cuối hiện ngay | E1 + E3 |
| B5 | Xong mục tiêu ngày | ProgressRing chạy tới 100% → loé → ✓ | `goal` (jingle ≤ 1,6 s) | confetti 80 hạt (cánh hoa, tim, bong bóng vẽ bằng code) | 45 | vòng đầy ngay + ✓ | E3 |
| B6 | Streak +1 / mốc 7-30-100 | lửa nảy + số lật kiểu đồng hồ cơ 300 ms | `streak`; mốc: `level-up` | ngày thường 12 tàn lửa; mốc: confetti 80 + toast | 40 | số đổi ngay | E1 / E3 |
| B7 | **Lên band** | khung "6.5 → 7.0" `scale .7→1` `spring.bouncy` (≤ 5,6% vượt), BandMeter chạy 800 ms | `level-up` | tia sáng conic xoay 8 s/vòng sau khung (dừng sau 3 vòng) + confetti 80; `shake.boss` 4 px | 60 | khung hiện + số mới | E3 |
| B8 | Item lên Mastered | thẻ nhỏ bay vào "bộ sưu tập" 500 ms | `level-up` rate 1,2 (−6 dB) | viền ánh kim 1 lần 1,2 s | – | thẻ hiện ở bộ sưu tập | E2 |
| B9 | Mở Band Gate | cổng mở (2 nửa `scaleX` 1→0 từ giữa) 700 ms | `unlock` *(mới)* | confetti 60 + Lexi `an-mung` | 45 | ảnh tĩnh cổng mở | E3 |
| B10 | Bấm Lexi | `scaleY .92→1` + đổi biểu cảm crossfade 120 ms; ≤ 1 lần/2 s | `blip` | 4 sao nhỏ | – | đổi ảnh tĩnh | E2 |
| B11 | Lexi đổi trạng thái | crossfade 120 ms + squash; bản Animated chạy **1 vòng** rồi về ảnh tĩnh | theo §4.3 | – | – | ảnh tĩnh | E2 |
| B12 | Toast | trượt từ trên 240 ms, tự tắt 3 s | `notify` *(mới)* (−8 dB) | – | – | fade | E1 |
| B13 | Lỗi hệ thống (tải, nhập) | thẻ lỗi fade-in 160 ms, không lắc | `error-soft` *(mới)* | – | – | như cũ | E0 |
| B14 | Bật/tắt công tắc | thumb `spring.snap` | `toggle-on` / `toggle-off` *(mới)* | – | (iOS switch thật có thể rung tự nhiên) | không trượt | E0 |
| B15 | Tick checklist (W2, Plan Gate) | ✓ vẽ nét 220 ms + ô `scale 1.06→1` | `snap` | 4 sao (E2) | 10 | ✓ hiện ngay | E0 |

**C. Mode mới**

| # | Sự kiện | Motion | Âm | Hạt | Haptic | RM | Bậc |
|---|---|---|---|---|---|---|---|
| C1 | **Error Boss**: vào trận | thẻ Boss trượt xuống `spring.soft`; *Alien monster* Animated chạy 1 vòng | `boss-appear` *(mới)* (−6 dB, không đe doạ) | – | – | ảnh tĩnh | E1 |
| C2 | Boss: câu sửa đúng | hitstop 50 ms → Boss lùi `x:+6` + `shake.boss` 4 px/200 ms **trên thẻ Boss** | `boss-hit` *(mới)* | 10 sao từ bản sửa bay vào Boss | 20 | Boss chớp sáng 1 lần | E0 + E2 |
| C3 | Boss: hết 1 khúc máu (1 bài sạch) | khúc máu vỡ thành 6 mảnh, thanh `spring.settle` | `boss-hit` rate 0,9 + `coin` | 6 mảnh | 30 | khúc đổi xám | E1 |
| C4 | Boss: hồi máu (lỗi tái xuất) | khúc máu mọc lại `scaleX 0→1` 400 ms, **không** rung, không đỏ | `boss-regen` *(mới)* (−8 dB, trung tính) | – | – | khúc hiện ngay | E0 |
| C5 | **Boss bị hạ** (3 bài liên tiếp sạch) | Boss `scale 1→1.1→0` + xoay 20° 700 ms; khung "Đã diệt lỗi X" `spring.bouncy` | `boss-down` *(mới)* (≤ 1,3 s) | confetti 80 + tia sáng | 60 | ảnh tĩnh "Đã diệt" | E3 |
| C6 | **Overview Forge**: chọn chip dữ liệu | chip nâng `y:-4` + bóng mức 2, `spring.snappy` | `select` | – | 8 | viền mực | E0 |
| C7 | Chip vào nhóm (chạm nhóm) | chip bay theo FLIP vào nhóm `spring.snap` (0% vượt), nhóm sáng viền 120 ms | `snap` | – | 10 | chip hiện trong nhóm | E0 |
| C8 | Nhóm đúng tiêu chí | nhóm ✓ vẽ nét; nền mint 160 ms | `correct` (nấc theo chuỗi) | 6 sao | 15 | ✓ | E0 |
| C9 | Xếp hạng 3 xu hướng (↑↓) | FLIP `spring.settle` | `tap` | – | 8 | đổi chỗ ngay | E1 |
| C10 | Nộp overview → so tham chiếu | 2 đoạn trượt vào cạnh nhau; cụm khớp loé mint lần lượt 60 ms | `highlight` | – | – | hiện ngay | E1 |
| C11 | **Mổ đề**: dán nhãn | chip nhãn "đóng dấu" lên câu: `scale 1.15→1` + `rotate −4°→−2°` 180 ms `spring.snap` | `stamp` *(mới)* | – | 10 | nhãn hiện ngay | E0 |
| C12 | Mổ đề xong mọi câu | thanh 5 nhãn mọc từ 0 (stagger 60 ms) | `session-done` rate 1,1 (−4 dB) | – | 20 | thanh hiện ngay | E1 |
| C13 | **Daily Paraphrase**: lật 3 ô | mỗi ô lật X (mẫu WebKit an toàn) 300 ms, lệch 250 ms, tổng ≤ 1,1 s; mặt sau có icon + chữ + màu (mint/butter/peach) | `flip` lần lượt theo nấc C-E-G; đủ 3 ô đạt → `combo-up` | 3/3 đạt: 12 bong bóng | 15 | crossfade 120 ms/ô | E0 (kết quả) + E1 (lật) |
| C14 | Daily Paraphrase xong ngày | ô thu gọn thành "lưới hôm nay" trong Hôm nay | – | – | – | – | E1 |
| C15 | **Speaking**: bấm ghi | nút `scale .94→1` `spring.snappy`; đổi icon ● → ■ | `record-start` **rồi** chờ 150 ms mới mở mic | – | 10 | đổi icon | E0 |
| C16 | Đang ghi | vòng ngoài scale 1→1.12 theo RMS (rAF + `MotionValue`); viền speaking | **im lặng** | hào quang theo âm lượng | – | chỉ chấm đỏ + chữ "Đang ghi 0:42" | E1 |
| C17 | Dừng ghi | vòng thu về 1, `spring.soft` | `record-stop` sau khi đóng mic | – | 10 | đổi icon | E0 |
| C18 | Transcript hiện | các từ fade-in theo thứ tự 12 ms/từ, trần 800 ms; vạch pause mọc | – | – | – | hiện ngay | E1 |
| C19 | Nói lại tốt hơn (delta) | chip "+2 cụm trôi chảy" số lăn | `correct` nấc 3 | 6 sao | 15 | số hiện ngay | E1 |
| C20 | **Writing**: gạch chân Harper xuất hiện | fade 160 ms sau khi dừng gõ 800 ms | **im lặng** | – | – | hiện ngay | E0 |
| C21 | Áp dụng gợi ý | từ cũ mờ 120 ms → từ mới `spring.snap`; gạch biến mất | `select` (−6 dB) | – | 8 | thay ngay | E0 |
| C22 | Word count vượt mốc 250 | số đổi màu correct + ✓ nhỏ (**không** lăn khi đang gõ) | **im lặng** | – | – | – | E0 |
| C23 | Chấm xong bài viết | band từng tiêu chí số lăn lần lượt 120 ms; tiêu chí thấp nhất có viền | `tick` thang + `session-done` | – | 20 | số hiện ngay | E1 |
| C24 | Nhập gói thành công | ✓ vẽ nét + số "240 thẻ" lăn | `snap` + `coin` | – | 15 | ✓ | E1 |

### 4.3 Lexi: máy trạng thái (không cần Rive)

| Trạng thái | Ảnh gốc hiện có [V CREDITS] | Bản Animated Fluent có sẵn? [V API] | Khi nào | Âm |
|---|---|---|---|---|
| `idle` | Cat face | Có | màn khung mặc định | – |
| `chao` | Grinning cat + Waving hand | Grinning cat: Có (tay vẫy là lớp prop tĩnh) | mở app lần đầu trong ngày, Onboarding | `blip` |
| `co-vu` | Grinning cat with smiling eyes | Có | Hôm nay chưa bắt đầu | – |
| `vui` | Smiling cat with heart-eyes | Có | Recap ≥ 70% | `correct` nấc 5 (−6 dB) |
| `an-mung` | Cat with tears of joy + Party popper | Có (cả Party popper cũng có bản Animated) | mốc E3 | `level-up` |
| `dong-vien` | Cat with wry smile | Có | Recap < 50%, streak gãy | – |
| `suy-nghi` | Cat face + Thinking face | Cat face: Có | đang tải, chờ chấm | – |
| `ngu` | Cat face + Zzz | Cả hai: Có | empty, sau 21:00 | – |
| `ngac-nhien` *(mới)* | **Weary cat** | Có | kỷ lục mới, Boss xuất hiện lần đầu | `blip` |
| `cam-cup` *(mới)* | Grinning cat + prop **Trophy** | Cat: Có | hạ Boss, mở Band Gate | – |
| `doc-sach` *(mới)* | Cat face + prop **Open book** | Cat: Có | Vườn input, Học ngược | – |
| `tap-trung` *(mới)* | Cat face + prop **Headphone** | Cat: Có | trước bài nghe (chỉ ở màn chờ, không trong lúc nghe) | – |

- **Hệ prop**: mèo (có thể động) + 1 sticker prop tĩnh ở góc dưới phải, cỡ 40%, lệch 6°. Ghép bằng DOM, không bake ảnh mới, nên trạng thái mới không tốn thêm file mèo.
- Bản Animated: APNG 256 → WebP động ≤ 300 KB, **tải lười**, chạy 1 vòng khi đổi trạng thái rồi đổi sang ảnh tĩnh (ít phân tán, đỡ pin).
- **Không dùng** *Crying cat* hay *Pouting cat* (cảm giác dằn vặt).
- Máy trạng thái bằng code (`useMascot(event)` đọc `mascotLines.ts`), không cần Rive. Rive chỉ đáng khi cần nhép miệng (Duolingo dùng Rive state machine cho miệng/biểu cảm [S]), mà ta thì không.

### 4.4 Haptic: chính sách

| Nền tảng | Thực tế | Làm gì |
|---|---|---|
| iPhone Safari / PWA | Không có `navigator.vibrate` (WebKit phản đối) [S]. Mẹo `<input type="checkbox" switch>` từng tạo rung từ Safari 17.4; README `ios-haptics` được trích là "chỉ chạy iOS 17.4–26.4, đã vá ở 26.5", nhưng bản README mới nhất mình đọc không ghi điều này → **chưa chắc** [S, mâu thuẫn] | `haptic.ts` giữ như hiện tại (trả `false` trên iOS) [V]. **Không** thêm thư viện mẹo switch. Công tắc switch thật trong Cài đặt vẫn có thể rung tự nhiên khi Bang tự bấm |
| Android Chrome | `vibrate` có, cần thao tác người dùng | giữ bảng mẫu hiện có: tap 8, correct 15, wrong 25-35-25, streak 20, celebrate 45, timeup 60 [V] |
| Mọi nơi | – | Không thông tin nào chỉ đi qua rung; công tắc "Tắt rung" giữ |

### 4.5 Thứ tự làm (khớp ưu tiên Bang)
E0 cho mọi màn → E1 → sửa `spring.bouncy` + thêm `spring.snap/settle` → thang âm ngũ cung → E2 → E3. Mode mới: làm E0–E1 ngay khi ra mode; E3 của Boss/Band Gate làm sau cùng.

---

## 5. Danh sách asset (bill of materials)

### 5.1 Theo màn

| Màn | Icon màu (Fluent 3D, tên thư mục trong repo, đã kiểm tồn tại [V]) | Glyph hệ thống (Lucide) | Minh hoạ | Lexi | Hạt | SFX |
|---|---|---|---|---|---|---|
| Drill | icon game (đã có) | X, Volume2, VolumeX, Check, Info, HelpCircle | – | – | bong bóng, sao4, lửa | tap×3, select, correct(thang), wrong, partial, combo-up, flip, sheet, highlight, coin, timer-tick, timeup |
| Đọc/nghe đề | Gem stone (ngọc), Mouse trap (bẫy), Light bulb | Play, Pause, RotateCcw, RotateCw, Gauge (tốc độ), BookOpen, ListChecks | – | – | mảnh thuỷ tinh | gem-lose, select, highlight, timeup |
| Writing | Writing hand, Memo, Scroll, Stopwatch | Check, Eye, EyeOff, Maximize2, Save | – | – | – | select, snap, tick, session-done |
| Speaking | Speaking head, Studio microphone, Musical notes (N5) | Mic, Square, Play, RotateCcw | `mic-denied.svg` | – | – | record-start, record-stop, correct |
| Recap | icon game, Fire, Glowing star (Animated), Bullseye, Hundred points (Animated) | ArrowRight | nền `--grad-dream` (code) + tia conic (code) | vui / an-mung / dong-vien / cam-cup | confetti pastel (code) | tick(thang), session-done, coin |
| Boss | **Alien monster** (Animated), Crossed swords, Shield, Chains | – | – | ngac-nhien, cam-cup (Recap) | sao, mảnh | boss-appear, boss-hit, boss-regen, boss-down |
| Hôm nay | icon game ×3, Fire (Animated), Ice, Bullseye, Spiral calendar, Hourglass not done (Animated) | – | `goals.svg` (có) | co-vu / chao / ngu / an-mung | tàn lửa | streak, goal |
| Hub | 18 icon mode, Door, Locked, Unlocked, Crown (khu 8.0) | Filter | – | idle | – | whoosh |
| Thống kê | Chart increasing, Crystal ball, Spiral calendar, 4 kỹ năng, 4 mạch, huy hiệu | Table (xem dạng bảng) | `empty-cards.svg` (có) | vui / dong-vien / suy-nghi | – | – |
| Mổ đề | Light bulb, Four leaf clover, Mouse trap, Shaking face, Puzzle piece | – | – | – | – | stamp, session-done |
| Overview Forge | Bar chart, Card index dividers | ArrowUp, ArrowDown | biểu đồ SVG sinh từ dữ liệu | – | sao | select, snap, correct |
| Daily Paraphrase | Counterclockwise arrows button? **Không**: dùng Crystal ball? → **Repeat button** cho mode; 3 trục: Bullseye (giữ nghĩa), Hammer and wrench (cấu trúc), Gem stone (từ chính xác) | – | – | – | bong bóng | flip, combo-up |
| Nhập gói | Inbox tray, Package, Card file box, Floppy disk | Upload, FileText, ClipboardPaste, AlertTriangle | `import-empty.svg`, `import-error.svg` (mới) | suy-nghi | – | snap, coin, error-soft |
| Cài đặt | – (chỉ glyph) | Settings, Volume2, Sparkles, Moon, Sun, Type, Trash2, HardDrive | – | – | – | toggle-on/off, nghe thử |
| Empty/lỗi/offline | 1 icon hành động | WifiOff, RefreshCw | 6 empty + 3 lỗi + 1 offline (§5.4) | ngu / suy-nghi / dong-vien | – | error-soft |

### 5.2 Icon mode và nhãn (tên = thư mục trong `microsoft/fluentui-emoji/assets/`, đã kiểm 1 595 thư mục qua GitHub API [V])

| Nhóm | Mục → tên Fluent |
|---|---|
| Mode cũ (giữ file hiện có `public/assets/icons/fluent/games/*.webp` [V]) | V1, V2, V3, R1, R2, L1, L2, W1, W2, S1, S2, X1 |
| Mode mới | N1 Error Boss → **Alien monster** · N2 Overview Forge → **Bar chart** · N3 Dịch ngược → **Counterclockwise arrows button** · N4 Vườn input → **Seedling** · N5 Prosody Lab → **Musical notes** · N6 Học ngược → **Fast reverse button** · Daily Paraphrase → **Repeat button** · Mổ đề → **Magnifying glass tilted left** |
| Nhãn Mổ đề (5) | hiểu được → **Light bulb** · ăn may → **Four leaf clover** · bị bẫy → **Mouse trap** · mất tập trung → **Shaking face** · thiếu từ → **Puzzle piece** |
| Mã lỗi (15) | mạo từ → Input latin letters · số nhiều → Busts in silhouette · thì → Alarm clock · dạng từ → Dna · giới từ → Round pushpin · collocation → Link · hoà hợp chủ-vị → Handshake · dấu câu → Black nib · chính tả → Input latin lowercase · âm cuối → End arrow · trọng âm → Drum · khái quát hoá (GEN) → Fog · từ nối → Knot · văn phong (register) → Top hat · câu dính (run-on) → Chains |
| Kỹ năng (4) | Headphone · Open book · Writing hand · Speaking head |
| 4 mạch (Four Strands) | input → Ear · output → Speech balloon · học ngôn ngữ → Books · trôi chảy → High voltage |
| Tiến bộ | streak → Fire · freeze → Ice (đang có `freeze.webp`) · mục tiêu → Bullseye · XP → Glowing star · ngọc → Gem stone · Band Gate → Door/Locked/Unlocked · band 8 → Crown · dự báo → Crystal ball · tuần → Spiral calendar · kỷ lục → Hundred points |
| Prop Lexi | Trophy · Open book · Headphone · Waving hand · Thinking face · Zzz · Party popper |

Xuất mỗi icon: PNG 256 → WebP q82 ở 96/192/288 px (iPhone 3x cần 288 cho hiển thị 96 px), ≤ 20 KB. Tên file `icon-<nhom>-<id>.webp`.

### 5.3 Lexi
- 8 file tĩnh đã có (`public/assets/mascot/lexi-*.webp`) [V].
- Thêm: `lexi-ngac-nhien.webp` (Weary cat), 4 prop tĩnh (`prop-trophy/book/headphone/…webp` 128 px), 8–9 bản động `lexi-<state>.anim.webp` (≤ 300 KB, lười) từ `microsoft/fluentui-emoji-animated` (MIT [S, đã kiểm ở research note]).

### 5.4 Minh hoạ (SVG, đổi màu theo token)

| File | Màn | Nguồn ưu tiên | Ghi chú |
|---|---|---|---|
| `welcome.svg`, `placement.svg`, `devices.svg`, `goals.svg`, `empty-cards.svg`, `offline.svg` | đã có [V] | unDraw | đổi màu sang `--color-primary`/tint |
| `onboarding-4.svg` (chọn ngày thi) | Onboarding | unDraw "calendar" | |
| `empty-essays.svg`, `empty-recordings.svg`, `empty-boss.svg` (chưa có lỗi = tin vui), `empty-imports.svg`, `empty-search.svg` | empty state | unDraw | |
| `error-load.svg`, `mic-denied.svg`, `storage-full.svg` | lỗi | unDraw | |
| Band Gate, tia Recap, nền mộng | khung | **vẽ bằng code** (SVG/CSS gradient theo token) | không phải asset tải |
| Nền hoa văn | màn khung | fffuel / Haikei (pattern sinh) | ≤ 20 KB, opacity ≤ 6%, không sau chữ học |

Mỗi minh hoạ: `viewBox` giữ, màu chuyển sang `currentColor`/`var(--…)`, ≤ 30 KB sau SVGO, `aspect-ratio` cố định, `object-fit: contain`.

### 5.5 Hạt
- Có 8 texture Kenney (`circle, flame, flare, magic, smoke, spark, star, twirl`) [V].
- **Mới, vẽ bằng code (Path2D, 0 KB)**: bong bóng (vòng tròn rỗng + điểm sáng), sao 4 cánh, tim, cánh hoa, mảnh thuỷ tinh. Màu lấy từ tint. Đây là bộ "confetti pastel" thay confetti chữ nhật mặc định của `canvas-confetti` (dùng `shapes` tuỳ biến hoặc tự vẽ trên `fxCanvas`).

### 5.6 SFX: danh sách đầy đủ (một họ, giọng C ngũ cung)

| Cue | Có? | Dài | Chất liệu / mô tả | Cao độ | Nguồn đề xuất |
|---|---|---|---|---|---|
| `tap` (×3 biến thể) | Có (20 ms, quá ngắn [V]) | **30–50 ms** | gõ gỗ mềm | ±3% | Kenney Interface Sounds (CC0) "click" |
| `select` | Mới | 60–90 ms | bong bóng "pop" mềm | G5 | ZzFX |
| `deselect` | Mới | 50–70 ms | pop trầm hơn | E5 | ZzFX |
| `toggle-on` / `toggle-off` | Mới | 60 / 60 ms | 2 nốt lên / xuống | C5→G5 / G5→C5 | ZzFX |
| `correct` | Có (260 ms) | 180–260 ms | marimba/kalimba 2 nốt (nốt chính + quãng 5 nhỏ) | thang 8 nấc | ZzFX tổng hợp theo tần số **hoặc** mẫu kalimba CC0 (Freesound lọc CC0) |
| `wrong` | Có (104 ms) | 150–220 ms | gỗ bọc nỉ "bonk", không buzz | A3 | Kenney / ZzFX |
| `partial` | Mới | 160–220 ms | 1 nốt kalimba đơn | E5 | ZzFX |
| `combo-up` | Có (`streak` 320 ms) | 220–320 ms | arpeggio C-E-G (×10 thêm C6) | thang | ZzFX |
| `flip` / `card` | Có (140 ms) | 120–180 ms | lá bài giấy "tách" | ±3% | Kenney Casino Audio |
| `snap` | Mới | 40–70 ms | "cạch" nam châm nhỏ, sạch | G5 | Kenney Interface "switch" |
| `stamp` | Mới | 120–160 ms | dấu cao su nhẹ | – | Sonniss GDC (Foley) / Freesound CC0 |
| `whoosh` | Mới | 160–220 ms | gió mềm | – | Kenney / Sonniss |
| `sheet` | Mới | 100–140 ms | whoosh nhỏ −10 dB | – | cắt từ `whoosh` |
| `tick` | Có (27 ms) | 25–40 ms | tick gỗ | thang | Kenney |
| `coin` | Mới | 90–140 ms | chuông nhỏ | C6 | Kenney Digital / RPG Audio |
| `gem-lose` | Mới | 160–200 ms | thuỷ tinh "tinh" đi xuống | E5→C5 | ZzFX |
| `highlight` | Có | 120–200 ms | lấp lánh mảnh | – | giữ |
| `session-done` | Có (490 ms) | 450–700 ms | marimba 4 nốt đi lên | C-E-G-C | Kenney Music Jingles |
| `goal` | alias | 1 200–1 600 ms | jingle chuông + marimba | C | Kenney Music Jingles |
| `level-up` | Có (412 ms) | 900–1 400 ms | fanfare mềm (bells + pad) | C | Sonniss / Kenney Jingles |
| `streak` | Có | 300–450 ms | "whoomp" ấm + chuông | G | Kenney |
| `unlock` | Mới | 800–1 100 ms | chuông cửa + lấp lánh | C | Sonniss |
| `boss-appear` | Mới | 300–400 ms | "bloop" tròn, vui, không đe doạ | A3→E4 | ZzFX |
| `boss-hit` | Mới | 120–180 ms | thump mềm + chime | – | ZzFX |
| `boss-regen` | Mới | 200–260 ms | hum đi lên, trung tính, −8 dB | – | ZzFX |
| `boss-down` | Mới | 900–1 300 ms | chuỗi chime rơi + lấp lánh | C pentatonic xuống | Sonniss |
| `record-start` / `record-stop` | Có | 100–120 ms | 2 nốt lên / xuống | C5-G5 / G5-C5 | giữ |
| `timer-tick` | alias `tick` | 30 ms | tick −14 dB | – | – |
| `timeup` | Có (120 ms) | 250–400 ms | gong mềm | C4 | Kenney |
| `notify` | Mới | 120–160 ms | ding thuỷ tinh | E6 | ZzFX |
| `error-soft` | Mới | 180–220 ms | 2 nốt xuống mềm | E4→C4 | ZzFX |
| `blip` | Mới (tắt mặc định) | 15–30 ms | blip sin rất nhỏ | ±2% | ZzFX |

- **Ngân sách sprite**: ≤ 400 KB (giữ); opus 48 kbps mono + mp3 dự phòng. Cue tổng hợp bằng ZzFX không tốn file.
- **ZzFX**: thiết kế bằng ZzFX Sound Designer, lưu tham số vào `src/core/audio/zzfxPresets.ts`. Mọi preset phải nghe thử ở âm lượng thấp và cao, 10 lần liên tiếp không khó chịu (luật `24`).

### 5.7 Nhạc nền
1–2 vòng lo-fi/ambient pastel, nhịp 70–85 BPM, giọng C hoặc A thứ (hợp họ SFX), lặp không vết nối, ≤ 1,5 MB opus 64 kbps. Nguồn: HoliznaCC0 (CC0), Pixabay Music (Pixabay Content License; có bài đăng Content ID, không ảnh hưởng app cá nhân [S]). Mặc định **tắt**; chỉ ở Hôm nay/Hub; tự tắt ở màn chơi có audio, Writing, Speaking, Exam.

### 5.8 Font
Be Vietnam Pro, Source Serif 4, JetBrains Mono (có, đều có subset Việt [V]); Baloo 2 700 (có) + 800 (mới, sau kiểm dấu); Lexend (tuỳ chọn, lười). `font-display: swap`; preload Be Vietnam Pro 400/600 subset Việt + Latin.

### 5.9 Nguồn và giấy phép

| Nguồn | Giấy phép | Ghi công? | Kết luận |
|---|---|---|---|
| Fluent Emoji + Fluent Emoji Animated | MIT [S, đã kiểm gốc ở research note] | giữ notice MIT trong CREDITS | **Dùng** (bộ chính) |
| Lucide (`lucide-react`, đang dùng) | ISC [S] | không | **Dùng** cho glyph hệ thống; không trộn bộ glyph khác |
| Phosphor | MIT [S] | không | Dự phòng; gói react ít cập nhật [S] |
| Iconoir | MIT [S] | không | Dự phòng |
| Material Symbols | Apache 2.0 (theo Google) [S] | không bắt buộc | Không cần (trùng vai) |
| Tabler Icons | MIT [S] | không | Dự phòng |
| unDraw | giấy phép riêng: thương mại được, không cần ghi công, cấm gom thành gói cạnh tranh, cấm dùng huấn luyện AI [S] | không | **Dùng** |
| Open Peeps | CC0 [S] | không | Chỉ khi unDraw thiếu: nét vẽ tay **lệch** phong cách 3D, cần AD duyệt |
| Humaaans | **mâu thuẫn**: có nguồn ghi CC BY-NC [S] | ? | **Bỏ** |
| Storyset | free **bắt buộc ghi công** Storyset/Freepik; **cấm phân phối lại** nội dung [V đọc trang terms] | có | **Bỏ** (PWA phát file ra là gần với phân phối; không đáng rủi ro) |
| Blush | free không cần ghi công; SVG chất lượng cao cần Pro [S] | không | Hạn chế |
| Kenney | CC0 [S] | không | **Dùng** |
| ZzFX | MIT [S, đã kiểm gốc ở research note] | không | **Dùng** |
| Freesound | theo từng file | CC BY phải ghi | Chỉ lọc **CC0** |
| Sonniss GameAudioGDC | royalty-free, không cần ghi công, cấm bán lại hay đăng lại file lẻ; có năm cấm huấn luyện AI; bản 2026 chưa đọc được license gốc [S] | không | Dùng, lưu PDF license của đúng năm vào `raw/` |
| Pixabay | Pixabay Content License (không phải CC0) [S] | không | Dùng cho nhạc/SFX |
| LottieFiles free | Lottie Simple License, từng file [S] | khuyến khích | Hạn chế; ưu tiên hiệu ứng bằng code để đồng bộ phong cách |
| Google Fonts / Fontsource | OFL 1.1 | không | **Dùng** |
| OpenMoji | CC BY-SA [S] | có + share-alike | **Bỏ** |

### 5.10 Ngân sách (giữ `11` §5, thêm theo màn)

| Mục | Ngưỡng |
|---|---|
| Precache toàn app | ≤ 1,5 MB (giữ). Trong đó asset ≤ 400 KB: 12 icon game 96 px, 8 Lexi tĩnh, sprite SFX, font subset |
| Icon nội dung | ≤ 20 KB/file; ~110 file × ~8 KB ≈ 0,9 MB **ngoài precache**, tải lười theo màn (runtime cache) |
| Lexi động | ≤ 300 KB/trạng thái, tối đa 3 tải trong 1 phiên |
| Minh hoạ | ≤ 30 KB/SVG; ≤ 1 minh hoạ mỗi màn |
| Mỗi màn khung (lần đầu, chưa cache) | ≤ 350 KB asset |
| Mỗi màn chơi | ≤ 120 KB asset (icon + sprite đã cache) |
| `public/assets` tổng | ≤ 10 MB (giữ) |

### 5.11 Quy trình xử lý (bổ sung `11` §2)

1. **Tải** vào khu chờ `D:\English-assets\raw\…` (prompt `24`), lưu kèm bản chụp hoặc txt trang license.
2. **Ảnh**: `sharp` → WebP q82, 96/192/288; `object-fit: contain` cho icon và Lexi.
3. **SVG**: `svgo` (giữ `viewBox`, bỏ `width/height` cứng, đổi fill sang `var(--…)`).
4. **Âm**:
   ```bash
   ffmpeg -i in.wav -af "silenceremove=start_periods=1:start_threshold=-50dB,afade=t=in:d=0.003,areverse,silenceremove=start_periods=1:start_threshold=-50dB,afade=t=in:d=0.012,areverse,highpass=f=150,lowpass=f=9000" -ac 1 -ar 48000 trimmed.wav
   ffmpeg -i trimmed.wav -af ebur128=peak=true -f null -    # đo; cue ngắn: chỉnh gain cho short-term ≈ −20 LUFS, true peak ≤ −3 dBTP
   ffmpeg -i trimmed.wav -af loudnorm=I=-20:TP=-3:LRA=7 out.wav   # chỉ cho file ≥ 1 s
   ```
   Ghép sprite (khoảng lặng 50 ms giữa cue) → `sfx.webm` (opus 48k) + `sfx.mp3` + `sfx.json`.
5. **Ghi** manifest đủ trường (giữ `11` §2) + thêm `loudness_lufs`, `true_peak`, `cao_do` cho âm.
6. **Kiểm**: `assets_credits.mjs`, contact sheet 2 nền, `soundboard.html` nghe thử.

### 5.12 Không làm
- Không asset, tên hay hình Sanrio/Hello Kitty; không rip Balatro/Duolingo/Headspace/Stardew/Celeste.
- Không AI sinh nhân vật; không tự vẽ Lexi; không trộn Fluent 3D với Fluent Flat hay icon nét trong vùng nội dung.
- Không GIF; không Lottie nặng cho thứ làm được bằng CSS/motion.
- Không confetti chữ nhật màu bão hoà (lệch pastel).
- Không âm "còi", "buzz", "sai rồi" giọng người; không giọng người trong SFX.
- Không kính mờ sau chữ; không `backdrop-filter: url()`.

---

## 6. Kiểm tra chất lượng UI

### 6.1 Checklist theo lớp

**Hình (mỗi màn × 7 viewport × 3 theme):**
- [ ] Vùng chữ học nền paper, phẳng, không gì động phía sau/trên.
- [ ] 1 nút chính; câu hỏi `top` ≤ 80 px và 2 đáp án đầu trong màn đầu ở 375×667 và 390×844.
- [ ] Không tràn ngang; không chữ < 12 px; vùng chạm ≥ 44 px.
- [ ] Pastel hài hoà: ≤ 3 tint trên 1 màn; không màu bão hoà ngoài token.
- [ ] Ảnh/icon không méo, không cắt (`11` §6).

**Tiếng Việt:**
- [ ] Chuỗi `Ỗ Ữ Ấ Ặ Ỹ ộ ữ ấ ặ ỹ` không bị cắt ở mọi nút, chip, tab, tiêu đề, `truncate`.
- [ ] 0 chỗ `uppercase` cho chữ Việt; line-height đúng sàn §2.4.

**Chuyển động:**
- [ ] Sau animation: `transform` = identity hoặc giá trị nguyên; `scale` = 1; không phần tử chữ nào vượt > 6%.
- [ ] Reduced-motion: 0 transform sau 200 ms; hạt 0; âm và màu vẫn có.
- [ ] Lật thẻ: mặt sau chữ xuôi trên WebKit.

**Âm:**
- [ ] Mọi cue nằm trong ±1,5 LU so với −20 LUFS (short-term), true peak ≤ −3 dBTP.
- [ ] Không SFX khi audio học, ghi âm, đang gõ, Exam.
- [ ] Combo 10 câu nghe hài hoà (đúng giọng C ngũ cung).

**A11y:**
- [ ] axe 0 serious/critical ở 3 theme.
- [ ] Focus không bị HUD/tab kính che (2.4.11); mọi kéo thả có cách bấm (2.5.7).
- [ ] Đúng/sai/gần đúng có icon + chữ; biểu đồ có bảng.
- [ ] Zoom 200% và cỡ chữ 1,3 không vỡ.

### 6.2 Công cụ và lệnh

| Công cụ | Lệnh | Khi nào |
|---|---|---|
| `impeccable` (Apache 2.0 [S]) | `npx impeccable detect src/` (CI, báo cáo); `/impeccable critique` + `audit` + `polish` theo từng màn | sau mỗi task UI |
| axe | `PW_PORT=<pw> PW_CHANNEL=chrome npx playwright test e2e/a11y.spec.ts` (thêm theme `exam`) | mỗi task |
| Ảnh 7 viewport | `node docs/audit-max/cong-cu/audit-ui.mjs --route <r> --vp 375x667,390x844,430x932,820x1180,1180x820,1280x800,1366x768 --theme light,dark,exam --out docs/audit-max/anh-sau/<task>` | mỗi task |
| WebKit | `npx playwright test e2e/screenshots.spec.ts --project=webkit` ở 390 và 375 | lật thẻ, kính, dấu |
| Tương phản | `node scripts/qa/contrast.mjs` **mở rộng**: đọc token 3 theme từ `tokens.css`, kiểm ma trận chữ×nền + cặp tint×mực (§2.1), viền ≥ 3:1 | mỗi đổi token |
| Có sẵn | `tap-targets.mjs`, `hardcoded-colors.mjs`, `internal-jargon.mjs`, `size-budget.mjs` [V] | mỗi task |
| Hiệu năng | `e2e/perf.spec.ts` CPU ×4 khung 390: 0 frame > 32 ms | E2/E3 |

### 6.3 Ma trận viewport
375×667 (SE), 390×844 (chuẩn), 430×932 (Pro Max), 820×1180 (iPad dọc), 1180×820 (iPad ngang), 1280×800, 1366×768 (laptop thấp). × theme `light`, `dark`, `exam` (exam chỉ cho X1 và màn có chế độ Thi). Ảnh **sau tương tác**: đúng, sai, mở sheet, bàn phím ảo mở (390), cuộn cuối, Recap, Boss bị đánh, Mổ đề đã dán nhãn.

### 6.4 Script mới [Đề xuất]

| Script | Làm gì | Ngưỡng ĐẠT |
|---|---|---|
| `scripts/qa/vi-diacritics.mjs` | Playwright chèn chuỗi kiểm vào mọi phần tử chữ có chiều cao cố định/`overflow:hidden`; so `getClientRects` của Range với hộp cha | 0 phần tử bị cắt; 0 `text-transform: uppercase` trên phần tử có chữ Việt |
| `scripts/qa/motion-settle.mjs` | sau mỗi tương tác trong `juice.spec`, đợi 600 ms rồi đọc `getComputedStyle(transform)` + `getBoundingClientRect` | ma trận identity hoặc dịch nguyên px; scale 1; không có `will-change` còn sót |
| `scripts/qa/sfx-loudness.mjs` | chạy `ffmpeg ebur128` cho từng cue cắt từ sprite theo `sfx.json` | short-term −20 ±1,5 LU; TP ≤ −3; dài trong khoảng §5.6 |
| `scripts/qa/glass-legibility.mjs` | tìm mọi phần tử có `backdrop-filter`; kiểm không chứa vùng chữ học; kiểm chữ trên nó ≥ 4,5:1 với nền đặc dự phòng | 0 vi phạm |

### 6.5 Rubric: thay đổi so với `KIEM-THU.md` §3

| Tiêu chí | Hiện tại [V] | Đổi |
|---|---|---|
| R2 Cảm giác game | mốc 10: "đặt cạnh Duolingo/Balatro không lạc quẻ" | thêm: "**và** đúng Focus Arcade pastel: tint ≤ 3/màn, bóng nhuốm màu, kính chỉ ở lớp nổi" |
| R3 Juice | ≥ 3 kênh, cao độ theo combo | thêm: "thang ngũ cung; snap 0% vượt cho đặt chỗ; ≤ 2 E3/phiên" |
| R6 Đọc & truy cập | AA 2 theme | đổi thành **3 theme**; thêm "0 dấu tiếng Việt bị cắt" (lỗi = NẶNG; ở vùng học = CHẶN) |
| **R11 Snap & settle** (mới, 5%) | – | 4: còn rung/nhoè sau animation · 7: phần lớn dừng gọn · 10: `motion-settle` 0 vi phạm, số đếm đúng, tabular |
| **R12 Âm thanh** (mới, 5%) | – | 4: to nhỏ lệch, chói · 7: đều nhưng lẫn chất liệu · 10: một họ, ±1,5 LU, im lặng đúng lúc, nghe 10 lần không mệt |
| **Cổng nhị phân "Sư phạm không bị che"** (mới) | – | 1 vi phạm J3/J10 ở vùng học = CHẶN, không chấm |
| Trọng số | R1 15, R2 15, R3 10, R4 10, R5 10, R6 10, R7 10, R8 5, R9 10, R10 5 | R2 15→12, R3 10→8; thêm R11 5, R12 5 (tổng vẫn 100) |

---

## 7. Lệch / thiếu so với `antigravity/11–13` và `nang-cap-max/17` + cách sửa

> Không sửa các file đó trong task này. Bảng là sửa đổi **đề xuất** cho task sau. Riêng `17` đã thêm 1 dòng trỏ tới file này.

| # | File · mục | Hiện ghi | File 21 quyết | Vì sao | Sửa chính xác đề xuất |
|---|---|---|---|---|---|
| L1 | `13` §2 · `spring.bouncy` | 380/14, "vượt tối đa ~6%" | 400/27 (5,6%) | Tính ra 380/14 vượt **29,9%** [V]; vi phạm luật "chữ ≤ 1,06" | Thay dòng `spring.bouncy` bằng "stiffness 400, damping 27 (vượt ≈ 5,6%)"; sửa `src/design/motion.ts` tương ứng |
| L2 | `13` §2 | thiếu token snap/settle/emph/roll/stagger/shake | thêm (§2.8) | snap 0% vượt là lõi của "satisfying/OCD" | Thêm 8 dòng token từ §2.8 vào bảng `13` §2 |
| L3 | `13` §1 E0 + §4 dòng 4; `03` §3 dòng 4 | sai: ±6–8 px × 3/300 ms, viền đỏ, `brightness .85` | `shake.soft` ±4 × 2/220 ms, nền peach, mực đỏ cho chữ/icon | R3 §4: "không rung lắc mạnh, không đỏ gắt" | `13` §1 E0: thay "rung ngang thẻ khi sai (300 ms)" → "lắc nhẹ ±4 px × 2 (220 ms), nền `--tint-peach`"; `03` dòng 4 tương tự, bỏ `brightness` |
| L4 | `13` "cập nhật 25/11" + `03` §7 | pitch +1 bán cung mỗi combo tới +12, jitter ±4%; Recap rate 1.0→1.6 liên tục | thang **ngũ cung C 8 nấc**, giữ ở đỉnh; jitter 0% cho `correct`; Recap tick theo thang | Bán cung liên tục sinh quãng nghịch tai khi chồng âm; rate 2,0 làm méo âm sắc | Thay câu SFX trong `13` bằng §2.9 `sound.ladder` |
| L5 | `12` §2 Màu | tối navy mặc định + sáng Tailwind 800 | Sáng "Kem" + Tối "Đêm mộng", đã đo (§2.1–2.2); classic giữ 1 đợt | "Focus Arcade pastel" chưa có token nào [V]; nền sáng thường đọc tốt hơn [S] | `12` §2 gạch đầu "Màu": trỏ `21` §2.1–2.2; `02` §3 ghi "thay bởi 21" |
| L6 | `12` | không nói Liquid Glass/kính | chính sách §1.4 | iOS 26; có rủi ro mất độ đọc | Thêm mục `12` §2.1 "Kính" trỏ `21` §1.4 |
| L7 | `12` §2 Chữ | thang chữ, không có luật riêng tiếng Việt | §2.4 (cấm uppercase, sàn line-height, đệm chống cắt dấu, tabular) | dấu chồng bị cắt là lỗi hay gặp [S] | Thêm 7 luật §2.4 vào `12` §2 |
| L8 | `12` §1 | header 56 + tab 64 cả màn chơi | màn chơi: HUD 48 kính, ẩn tab đáy | thêm ~72 px cho câu hỏi ở 375×667 | Bảng `12` §1 dòng iPhone: "HUD 48 px, tab đáy ẩn ở màn chơi" |
| L9 | `12` §9 | 4 viewport builder + 3 reviewer; theme dark,light | 7 viewport cho cả hai, + theme exam | lỗi ở 430 và 1180 bị bỏ sót | Thay lệnh `--vp` trong `12` §9 bằng §6.2 |
| L10 | `11` §1, `03` §9 | ~16 cue, −20 LUFS chung | 33 cue có độ dài, chất liệu, cao độ; cách đo cho cue ngắn (short-term) + fade 3/12 ms | `loudnorm` trên cue < 1 s không chính xác; `tap` 20 ms gần như không nghe [V] | `11` §1 dòng SFX: "~33 cue theo `21` §5.6"; `11` §2 bước âm thanh: thêm lệnh §5.11 |
| L11 | `11` §4, `03` §5b | Lexi 8 trạng thái; động chỉ `chao/vui/an-mung` | 12 trạng thái (8 + 4 bằng prop); **mọi** mèo đều có bản Animated [V]; chạy 1 vòng rồi tĩnh | tận dụng gói sẵn, ít phân tán | `11` §4 thêm "hệ prop" + danh sách §4.3 |
| L12 | `11` §1 minh hoạ; `24` nguồn | "Storyset/Open Peeps nếu cùng phong cách"; Humaaans | bỏ Storyset (bắt ghi công, cấm phân phối lại [V]) và Humaaans (license mâu thuẫn [S]); Open Peeps chỉ khi AD duyệt | an toàn license, đồng bộ 3D | `11` §1 dòng minh hoạ: "unDraw; Open Peeps (CC0) chỉ khi AD duyệt; không Storyset/Humaaans" |
| L13 | `13` cập nhật; `03` §3 cột rung | haptic iOS "chỉ là phần thêm"; R-note gợi ý `ios-haptics` | không dùng mẹo switch; iOS coi như không rung | báo vá từ iOS 26.5 [S]; dựa vào tác dụng phụ | Thêm 1 câu vào `13`: "iPhone: không dùng thư viện mẹo switch (`21` §4.4)" |
| L14 | `13` §5 LiveCard; `03` §5 | mobile dùng `deviceorientation` nếu được cấp quyền | tắt trên iPhone | xin quyền cảm biến cho hiệu ứng trang trí là UX tệ | `03` §5 dòng "Nghiêng": bỏ vế mobile |
| L15 | `03` §3 dòng 12 | chữ hiện 18 ms/ký tự + blip mỗi 3 ký tự | trần 600 ms; `blip` tắt mặc định | giải thích dài sẽ chậm > 2 s; blip lặp gây mệt | Sửa dòng 12 theo A10 |
| L16 | `13` §1 E3, `03` dòng 16–19 | confetti 60–120 hạt | ≤ 80 hạt, hình pastel vẽ bằng code | đúng phong cách; nhẹ máy | Thay số hạt và ghi "confetti pastel `21` §5.5" |
| L17 | `02` §6.3 | nền radial màu kỹ năng 6% + vignette 18% | `--grad-dream` (sáng) / radial lilac 10% (tối); không vignette ở theme sáng | vignette làm bẩn pastel | `02` §6 mục 3 trỏ `21` §2.1 |
| L18 | `17` §2 | 9 màn mới, 1 dòng mỗi màn; thiếu editor Writing, Cài đặt, Recap, Hôm nay | đặc tả đủ §3 | thiếu đặc tả Harper, word count, trạng thái nhập | Bảng `17` §2 thêm cột "Đặc tả: `21` §3.x" |
| L19 | `17` §4 | "Hạ Boss: E1 + E3"; Daily Paraphrase "lật ô kiểu Wordle"; Speaking "im lặng khi ghi" | đặc tả C1–C24; Boss hồi máu trung tính; record-start phát **trước** khi mở mic | tránh thu âm cue; Boss không phạt | `17` §4 thay 4 gạch đầu bằng "theo `21` §4.2 nhóm C" |
| L20 | `17` §3 | icon 6 mode mới + nhãn Mổ đề + mã lỗi (không tên) | tên thư mục Fluent cụ thể, đã kiểm tồn tại [V] (§5.2) | tránh agent đoán sai tên | `17` §3 trỏ `21` §5.2 |
| L21 | `17` §1 DESIGN.md | nội dung chung | `DESIGN.md` lấy §1.1, §2 (token), §1.2–1.3, §2.9, §5.12 | một nguồn cho Antigravity/Claude/impeccable | Ghi "DESIGN.md sinh từ `21` §1–2" |
| L22 | `KIEM-THU` §3 | 10 tiêu chí | thêm R11, R12, cổng "không che sư phạm", trọng số mới (§6.5) | đo được "satisfying" | Sửa bảng §3.1 theo §6.5 |
| L23 | `13` §3 | bậc Vừa khi pin yếu | thêm: bậc ≤ Vừa → `data-glass="off"` | blur tốn GPU | Thêm 1 cột "kính" vào bảng `13` §3 |
| L24 | `11` §5 | ngân sách tổng | thêm ngân sách mỗi màn (§5.10) | 110 icon mới không được lọt vào precache | Thêm 3 dòng §5.10 vào `11` §5 |

---

## 8. Nguồn đã tra trong phiên (25/11/2026)

**Thiết kế nền tảng, a11y**
- Apple Newsroom, Liquid Glass (06/2025): https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/
- Frontend Masters, Liquid Glass on the Web: https://frontendmasters.com/blog/liquid-glass-on-the-web/
- 9to5Mac / Engadget / MacRumors, công tắc Clear/Tinted iOS 26.1: https://9to5mac.com/2025/10/21/ios-26-1s-new-liquid-glass-setting-is-a-win-for-apple-and-users-alike/ · https://www.engadget.com/mobile/smartphones/how-to-adjust-the-liquid-glass-effect-in-ios-261-203634681.html · https://www.macrumors.com/how-to/ios-26-1-reduce-liquid-glass-effects/
- Apple Developer Forums, độ đọc iOS 26: https://developer.apple.com/forums/thread/811219
- caniuse `prefers-reduced-transparency`: https://caniuse.com/mdn-css_at-rules_media_prefers-reduced-transparency · WebKit bug 175497: https://bugs.webkit.org/show_bug.cgi?id=175497
- heise, iOS 26 web app trên Home Screen: https://heise.de/-10749652
- W3C What's New in WCAG 2.2: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ · WebAIM: https://webaim.org/standards/wcag/wcag22

**Tiếng Việt**
- Vietnamese Typography, design challenges: https://www.vietnamesetypography.com/design-challenges/
- Google Fonts guide, diacritics: https://googlefonts.github.io/gf-guide/diacritics.html
- Typedrawers, dấu tiếng Việt và khoảng dòng: https://typedrawers.com/discussion/comment/32661

**App/game tham khảo (chỉ học kỹ thuật)**
- Balatro design guide (bên thứ ba): https://blakecrosley.com/guides/design/balatro
- Headspace design guide (bên thứ ba): https://blakecrosley.com/guides/design/headspace · Figma case: https://www.figma.com/customers/building-a-design-system-that-breathes-with-headspace/
- Duolingo visemes / Rive: https://blog.duolingo.com/world-character-visemes · https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life
- Brilliant × Rive: https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations · ustwo: https://ustwo.com/work/brilliant

**Âm thanh, haptic**
- Material Design sound: https://m2.material.io/design/sound/applying-sound-to-ui.html
- Microsoft Windows UX sound: https://learn.microsoft.com/en-us/windows/win32/uxguide/vis-sound
- Violet Recording, UI sounds: https://violetrecording.com/how-to-design-ui-sounds/
- Psychoacoustics UI sound 2025 (Wiley/DOAJ): https://library.kab.ac.ug/Record/doaj-art-72eeb43095e4484a846a7d7b444a05ce/Details
- ios-haptics README: https://unpkg.com/ios-haptics/README.md · Flarum report: https://discuss.flarum.org/d/39406/17 · WebKit 285120: https://bugs.webkit.org/show_bug.cgi?id=285120

**Màu, dataviz, động lực**
- NN/g dark mode: https://www.nngroup.com/articles/dark-mode/ · https://nngroup.com/articles/dark-mode-users-issues
- Goal pursuit (stuck in the middle): https://pubmed.ncbi.nlm.nih.gov/21474842/
- NN/g error messages: https://www.nngroup.com/articles/error-message-guidelines/ · empty states: https://nngroup.com/articles/empty-state-interface-design

**Asset, license**
- Storyset terms: https://storyset.com/terms
- Open Peeps: https://openpeeps.com
- Iconify / Material Symbols: https://developers.google.com/fonts/docs/material_symbols
- Sonniss GDC 2026: https://bedroomproducersblog.com/2026/03/16/sonniss-gdc-2026-bundle/
- harper.js: https://writewithharper.com/docs/harperjs/introduction
- GitHub API, cây thư mục `microsoft/fluentui-emoji` (1 595 mục) và `microsoft/fluentui-emoji-animated` (746 mục), gọi trong phiên [V].
