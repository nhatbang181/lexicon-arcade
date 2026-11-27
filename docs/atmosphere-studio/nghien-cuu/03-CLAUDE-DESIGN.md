# 03 · Kênh thiết kế (Claude) — Atmosphere Studio

> Ngày 27/11/2026. Đã đọc: `src/design/tokens.css`, `docs/08`, `docs/10`, `src/app/App.tsx`, `src/design/fx/*`, `src/core/audio/sfx.ts`, `01-SPEC-ATMOSPHERE-STUDIO.md` (§4.1, §4.3, §5), `peer/CLAUDE-R1-REVIEW.md`. Không sửa code.
> Chỗ nào đề nghị **đổi spec** được đánh dấu **[ĐỔI SPEC]**. Các tỷ lệ tương phản trong file này tôi đã tính bằng công thức WCAG 2.x (cùng công thức với `contrast.mjs`); `contrast.mjs` vẫn là cổng chốt.
> Chữ giao diện theo luật `tuoi-teen`, chỉnh cho app học một người dùng: không xưng "bạn/quý khách", tối đa 1 trợ từ mỗi câu, nút 2–4 chữ.

## 0. Ý chính (đọc phần này là đủ để quyết)

1. **Bốn bảng màu hiện gộp thành hai.** `phonk` (#0B0914) và `lofi` (#12101B) cùng là đen ánh tím; `brainwave` (#091117) và `ocean` (#07131C) cùng là đen ánh lam. Màu nhấn của ba bảng sau gần như trùng nhau (`#C4B5FD`, `#FDA4AF`, `#FCD34D`, `#4ADE80` lặp lại) và đều là dải 300 mặc định của Tailwind. Đạt tương phản nhưng không có tâm trạng riêng. Đề nghị tách 4 họ sắc: tím-đen (phonk), nâu ấm (lofi), than chì gần như không màu (brainwave), xanh biển sâu (ocean). Bảng màu thay thế ở mục 2.4.
2. **Bỏ thẻ đục 94%, dùng thẻ đặc 100%.** Scrim 78% × thẻ 94% chỉ cho ~1,3% ảnh nền lọt qua thẻ: không nhìn thấy, vẫn tốn hoà alpha khi cuộn. Không gian được cảm nhận ở **lề và dải trên**, nơi scrim mỏng hơn, không phải qua thẻ.
3. **Cá tính chuyển động chỉ áp cho "vỏ"** (đổi màn, drawer, hover). Phản hồi học (đúng/sai/lật thẻ) giữ một bộ số duy nhất ở mọi không gian, vì đó là tín hiệu học chứ không phải trang trí.
4. **Bản 0 hằng ngày = giấy trắng phẳng, vẫn có màu kỹ năng** (khớp C-AT-03). Giao diện đơn sắc giống máy thi chỉ ép trong `X1`. Ở Bản 0, thứ tạo cảm giác "web thi" là góc vuông, không bóng, chữ không chân, thanh câu hỏi ở đáy — không phải việc bỏ hết màu.
5. **Drawer trên PC là tấm bên phải 360 px, không phải hộp giữa màn**, để đổi không gian là thấy ngay nền đổi phía sau.

---

## 2. Thiết kế chi tiết

### 2.1 Nút Không gian 44 px

**Mobile (header, < 1024 px).** Header hiện có logo bên trái và cụm chuỗi ngày/điểm bên phải. Thêm 1 nút 44×44 ở ngoài cùng bên phải; cụm số lùi vào trái nó, cách 8 px.

```
┌──────────────── 375 ────────────────┐
│ [▣] IceElse          🔥12  ★3,4k [◐]│   header 56 px; [◐] 44×44, hình 20 px
└─────────────────────────────────────┘
```

| Trạng thái | Hình trong nút | Ghi chú |
|---|---|---|
| Phòng thi (Bản 0) | Hình vuông rỗng nét 1,5 px | Không chấm, không nhấp nháy |
| Có không gian, không phát nhạc | Biểu tượng riêng của không gian (xem dưới), màu `text-dim` | — |
| Đang phát | 3 vạch đứng rộng 3 px, cao 6/12/8 px, màu `--color-info`, `scaleY` lệch pha, chu kỳ 900 ms | Chỉ `transform`. Reduced-motion: 3 vạch đứng yên |
| Bị chặn tự phát | Biểu tượng ▶ + chấm 6 px `--color-partial` ở góc | Chạm = phát tiếp, không mở drawer |
| Đang hạ tiếng nhường bài nghe | 3 vạch thấp bằng nhau 4 px, opacity 0,5 | Cho thấy nhạc đang nhường chứ không hỏng |

Biểu tượng riêng (nét 1,5 px, cùng lưới 20 px): Phonk = 2 vạch chéo song song; Lofi = cửa sổ 4 ô; Tiếng ồn êm = 3 sóng ngang; Biển đêm = nửa vầng trăng trên 1 đường sóng. Không dùng biểu tượng nốt nhạc chung.

**Desktop (sidebar).** Một hàng cao 44 px ngay trên thẻ chuỗi ngày/điểm: `[biểu tượng] Lofi đêm mưa …… [⏸]`. Bấm vào tên mở drawer; nút ⏸ 32×32 (vùng chạm 44) dừng/phát tại chỗ. Ở Bản 0 hàng ghi "Phòng thi", không có nút phát.

### 2.2 Drawer Không gian

**Mobile 375 px — tấm đáy, cao tối đa 78dvh, cuộn bên trong**

```
┌──────────────── 375 ────────────────┐
│               ▬▬▬                    │  tay nắm 36×4
│  Không gian học                 [✕] │  H2 18 · nút đóng 44
│ ┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐
│ │      ││ ▓▓▓▓ ││ ▒▒▒▒ ││ ░░░░ ││ ▓▒░  │  5 ô, mỗi ô 62×72 (ảnh 62×48 + tên 12 px)
│ │Phòng ││Phonk ││ Lofi ││Tiếng ││ Biển │  ô đang chọn: viền 2 px --color-info
│ │ thi  ││      ││      ││ồn êm ││ đêm  │
│ └──────┘└──────┘└──────┘└──────┘└──────┘
│                                      │
│  Mưa trên mái tôn             2 / 4 │  tên bài 15 đậm · vị trí 13 mono
│        [⏮]     [ ▶ ]     [⏭]        │  3 nút 44×44, nút giữa 52×52
│                                      │
│  Nhạc         ━━━━━━━━●──────  30   │  hàng 48; rãnh 4 px, núm 20 px (vùng chạm 44)
│  Tiếng nền    ━━━━●──────────  18   │
│  Đang đeo tai nghe            [ ○ ] │  chỉ hiện ở "Tiếng ồn êm"
│                                      │
│  Hẹn tắt nhạc                        │
│  [Không hẹn] [25 phút] [50 phút]    │  3 chip cao 44
│                                      │
│  Ảnh nền   [▓][▒][░][Không ảnh]     │  3 ô 56×56 + 1 ô chữ
│ ──────────────────────────────────── │
│  Siêu mượt                    [ ○ ] │  hàng 56
│  Tắt hiệu ứng động cho nhẹ máy       │  13 px text-dim
└──────── safe-area-inset-bottom ──────┘
```

**Desktop 1280 px:** tấm bên phải rộng 360 px, cao toàn màn, cùng thứ tự khối. Không có lớp phủ tối toàn màn (dùng viền trái 1 px + `--shadow-lg`), để nền đổi là thấy ngay. `Esc` hoặc bấm ra ngoài để đóng.

Quyết định thứ tự: **đổi không gian → điều khiển bài → âm lượng → hẹn giờ → ảnh nền → Siêu mượt.** Xếp theo tần suất dùng. Siêu mượt nằm cuối vì máy tự bật khi tụt khung hình; người dùng hiếm khi phải tự tìm.

Thông số tương tác:

| Thành phần | Quy định |
|---|---|
| 5 ô không gian | `(375 − 32 − 4×8) ÷ 5 = 62 px`. Mỗi ô gắn `data-atmosphere` của chính nó nên tự lấy màu, không viết màu trong code. Ô là `role="radio"` trong `radiogroup`; phím `←→` đổi, đổi là áp dụng ngay |
| Đổi không gian | Màu đổi trong 1 khung hình. Ảnh nền giải mã xong mới mờ vào 320 ms. Nhạc chuyển chéo 1,2 giây. Drawer **không đóng** |
| Thanh trượt | Bước 2 khi kéo, `←→` bước 5. Số bên phải dùng `tabular-nums` rộng cố định 28 px để không rung chữ. Kéo về 0 = tắt lớp đó, không cần công tắc riêng |
| Chuyển bài | ⏮ ⏭ chuyển chéo 600 ms (nhanh hơn 1,2 giây của tự chuyển, vì người dùng đang chờ). Ở "Tiếng ồn êm" hàng điều khiển bài được thay bằng 3 chip: `Nâu · Hồng · Trắng` |
| Hẹn giờ | Chọn chip là chạy. Chip đang chạy hiện thời gian còn lại ("còn 18 phút"). Hết giờ: nhạc nhỏ dần 3 giây, không âm báo |
| Siêu mượt | Bật = tắt canvas môi trường + hạt + vòng thở; giữ màu, ảnh nền tĩnh, nhạc. Máy tự bật thì công tắc ở trạng thái bật kèm dòng "Máy hơi nóng, mình tắt bớt hiệu ứng nha" |
| Mở/đóng drawer | Mobile: `translateY(100%→0)` 240 ms `--ease-out`; đóng 160 ms `--ease-in`. Desktop: `translateX(24px→0)` + mờ, 200 ms. Reduced-motion: chỉ mờ 100 ms |

**Luật nhịp theo hoạt động (C-AT-02) cần một chỗ trên giao diện:** khi đang ở Phonk mà mở bài đọc dài hoặc màn viết, nhạc tự chuyển sang chỉ còn lớp tiếng nền, và một dòng 13 px hiện 4 giây dưới header: "Bài đọc dài nè, nhạc nhỏ lại xíu". Không hỏi, không hộp thoại.

### 2.3 Ảnh nền + scrim + thẻ: để đọc 900 chữ vẫn dễ chịu

**Phê bình con số trong spec.** Spec ghi scrim đều 78% + thẻ đục 94%. Tính ra:

- Qua thẻ: `22% × 6% ≈ 1,3%` ảnh nền. Mắt không phân biệt được với thẻ đặc. Lợi ích thẩm mỹ bằng 0, chi phí là một lớp bán trong suốt lớn phải hoà lại mỗi khung hình khi cuộn.
- Ngoài thẻ: 22% ảnh nền trên nền gần đen là một vệt mờ đều khắp. Không đủ để "thấy không gian", nhưng đủ để nền bài đọc không còn phẳng.

**[ĐỔI SPEC] §4.1 ghi chú kỹ thuật 2 và §2 hàng 1.** Thay bằng mô hình "sân khấu và trang giấy":

| Vùng | Nền | Scrim (độ đặc của `--color-bg` phủ lên ảnh) |
|---|---|---|
| Thẻ, bài đọc, câu hỏi, ô gõ, drawer | `--color-surface` **đặc 100%** | — |
| Dải trên của màn (0–200 px dưới header) | ảnh nền | 62% tại 0 px → 82% tại 96 px → 100% tại 200 px |
| Lề hai bên cột nội dung (desktop ≥ 1024) | ảnh nền | 60% ở mép ngoài → 90% sát cột |
| Dưới cột nội dung khi cuộn (mobile) | `--color-bg` đặc | 100% |
| Màn luyện toàn màn (`/play/*`) mobile | `--color-bg` đặc | 100% — không ảnh nền |
| Màn luyện toàn màn desktop | ảnh nền chỉ ở lề ngoài cột 68ch | 85% đều |
| `X1`, `/exam` | trắng đặc | không ảnh |

Kiểm tương phản trường hợp xấu nhất: điểm ảnh trắng tuyệt đối dưới scrim 62% của phonk cho nền hiệu dụng khoảng `#686670`; chữ `#F3EFFA` trên đó đạt **4,98:1**. Vì vậy tiêu đề lớn đặt trên dải trên vẫn đạt AA ngay cả với ảnh tệ nhất. Chữ thường (≤ 16 px) không bao giờ đặt trực tiếp lên ảnh.

Quy định cho ảnh nền (bổ sung cho bảng phong cách C-AT-06):

1. Độ sáng trung bình của ảnh ≤ 35 (thang L* 0–100); vùng sáng nhất (đèn, trăng, biển hiệu) nằm trong **1/3 trên** của ảnh, vì đó là phần duy nhất lộ ra trên mobile.
2. 2/3 dưới của ảnh gần như một màu, tiệm cận `--color-bg` của không gian, để chỗ scrim kết thúc không có đường ranh.
3. Không có chữ, mặt người, hoặc chi tiết nét mảnh tương phản cao trong ảnh.
4. Scrim là một `linear-gradient` tĩnh trên một lớp `position: fixed`; không `backdrop-filter`, không `mix-blend-mode`.

**Bài đọc 900 chữ.** Giữ `.reading-prose` hiện có (Source Serif 4, 17–18 px, dòng 1,7, tối đa 68ch). Thêm cho 4 không gian:

- Nền bài đọc là `--color-surface` đặc; chữ bài đọc dùng `--color-text` giảm nhẹ độ chói: đề nghị thêm token `--color-text-reading` (phonk `#E4DFEE`, lofi `#E9E2D6`, brainwave `#D9E0E4`, ocean `#DCE8EE`), tất cả 13,4–14,3:1 trên `surface` (đã tính). Chữ trắng 15–16:1 trên nền gần đen gây loá khi đọc lâu; 13–14:1 dễ chịu hơn mà vẫn vượt xa AA.
- Trong lúc đọc: canvas môi trường đứng yên (spec đã có), vòng thở tắt, không có gì chuyển động trong tầm 68ch + 48 px mỗi bên.
- Bốn chế độ giấy đọc (`cream/white/sepia/night`) vẫn thắng màu không gian trong phạm vi `.reading-prose`. Nếu người dùng đã chọn giấy kem thì bài đọc là giấy kem giữa một không gian tối; đó là chủ ý, không sửa.

### 2.4 Đánh giá 4 bảng màu theo tâm trạng, và bản đề nghị

| Không gian | Bảng trong spec | Nhận xét về tâm trạng | Đề nghị |
|---|---|---|---|
| `phonk` | Nền tím-đen `#0B0914`, nhấn `info #60A5FA` (xanh dương Tailwind) | Nền đúng. Nhưng màu nhấn chính là xanh dương mặc định, không có gì của "đêm cao tốc". `speaking` và `wrong` cùng là `#FB7185`: nút kỹ năng Nói trông như báo sai | Giữ nền. `info` → xanh đèn hậu `#6FE3FF`; `speaking` → hồng neon `#FF8AD1`; `wrong` → đỏ `#FF6B81`. Đỏ thẫm (crimson) chỉ dùng trong ảnh nền và hạt, không làm màu nút, để không lẫn với "sai" |
| `lofi` | Nền `#12101B` (lại tím-đen), chữ ấm `#F5EFE6` | Chữ ấm trên nền lạnh: lệch nhau. Đặt cạnh phonk gần như không phân biệt được. "Đèn bàn, gỗ, mưa" cần nền ấm | Đổi cả nền sang nâu-đen ấm; màu nhấn chính là cam đèn bàn `#F0A868` |
| `brainwave` | Nền `#091117`, đủ 6 màu kỹ năng pastel | Không gian để não nghỉ lại có nhiều màu ngang các không gian khác. Gần trùng `ocean` | Than chì gần như không màu; các màu kỹ năng giảm bão hoà khoảng 30%; một màu nhấn duy nhất là lục cực quang `#8FE3C0` |
| `ocean` | Nền `#07131C`, nhấn pastel | Nền tốt nhất trong bốn bảng. Chỉ có màu nhấn là chung chung | Giữ nền. `info` → xanh ngọc `#5FD4E0`; `writing` → vàng trăng `#F6D58A`; `speaking` → san hô `#FFA9A0` |

**[ĐỔI SPEC] §4.1 bảng token.** Bảng thay thế (chỉ ghi dòng thay đổi; dòng không ghi giữ như spec). Số trong ngoặc là tương phản trên `surface-2`, tức nền tối kém nhất của bảng đó.

| Token | `phonk` | `lofi` | `brainwave` | `ocean` |
|---|---|---|---|---|
| `--color-bg` | giữ `#0B0914` | `#15110E` | `#0C0F12` | giữ `#07131C` |
| `--color-surface` | giữ `#141024` | `#1E1915` | `#14181C` | giữ `#0D1E2C` |
| `--color-surface-2` | giữ `#1E1834` | `#29221C` | `#1D2329` | giữ `#142B3E` |
| `--color-border` | giữ `#746B96` (3,47) | `#8A7B6C` (3,83) | `#6F7C86` (3,70) | giữ |
| `--color-border-strong` | giữ | `#A39483` (5,31) | `#8A98A2` (5,36) | giữ |
| `--color-border-subtle` | giữ | `#332A22` | `#252C33` | giữ |
| `--color-text` | giữ | giữ `#F5EFE6` (13,71) | `#E6ECEF` (13,29) | giữ |
| `--color-text-dim` | giữ | `#C2B6A8` (7,87) | `#A9B4BB` (7,50) | giữ |
| `--color-text-faint` | giữ | `#A89C8E` (5,83) | `#929EA6` (5,79) | giữ |
| `--color-info` | `#6FE3FF` (11,42) | `#F0A868` (7,84) | `#8FE3C0` (10,51) | `#5FD4E0` (8,29) |
| `--color-vocab` | giữ `#C084FC` (6,43) | `#C9B8F5` (8,70) | `#B4B9E8` (8,34) | giữ |
| `--color-listening` | giữ | `#8FD3C8` (9,19) | `#8CCFDA` (9,10) | giữ |
| `--color-reading` | giữ | `#9AD9A0` (9,56) | `#9AD4B4` (9,40) | giữ |
| `--color-writing` | giữ | giữ `#FCD34D` (10,87) | `#E3D38A` (10,53) | `#F6D58A` (10,25) |
| `--color-speaking` | `#FF8AD1` (7,94) | `#F2A0A8` (7,74) | `#E5A9B4` (8,05) | `#FFA9A0` (7,91) |
| `--color-correct` | giữ | `#7BD88F` (9,00) | `#7BD88F` (9,11) | giữ |
| `--color-wrong` | `#FF6B81` (6,21) | `#F59B8E` (7,43) | `#F0A0A0` (7,73) | giữ |
| `--color-on-accent` | = `bg` | `#15110E` | `#0C0F12` | = `bg` |
| `--color-boss-dim` | giữ | `#0C0A08` | `#07090B` | giữ |
| `--color-backdrop` | giữ | `rgba(12,10,8,.72)` | `rgba(7,9,11,.72)` | giữ |

Mọi màu nhấn mới đạt ≥ 6,2:1 trên cả `bg`, `surface`, `surface-2`; chữ `on-accent` trên nút màu nhấn đạt ≥ 7,2:1; viền đạt ≥ 3,47:1 trên `surface-2`. Cần chạy lại `contrast.mjs` sau khi chép vào `tokens.css`.

Lưu ý còn mở: `lofi` có `info` cam và `writing` vàng nằm gần nhau trên vòng màu. Chúng không đứng cạnh nhau ở vai trò giống nhau (một bên là màu nhấn vỏ app, một bên là màu kỹ năng Viết), nhưng nên nhìn thử trên Hub trước khi chốt; phương án lùi là `info` → xanh mưa `#8FD3C8` và `listening` → `#9CC7E8`.

### 2.5 Cá tính chuyển động và âm theo không gian

**Nguyên tắc tách lớp.** Có hai loại chuyển động:

- **Phản hồi học** (đúng 220 ms, sai rung 300 ms, lật thẻ 180 ms, lún nút 60 ms): **giống nhau ở cả 5 không gian.** Đây là tín hiệu; đổi nhịp theo không gian làm người học phải học lại tín hiệu.
- **Vỏ** (đổi màn, drawer, tấm trượt, hover, toast, ảnh nền, hạt mừng): đổi theo không gian bằng cách ghi đè `--dur-fast/base/slow` và `--ease-out` trong khối `:root[data-atmosphere="…"]`. Không cần JavaScript.

| | Phòng thi | Phonk | Lofi | Tiếng ồn êm | Biển đêm |
|---|---|---|---|---|---|
| Tính cách | Tức thì, phẳng | Gắt, dứt khoát | Mềm, hơi trễ | Chậm nhất, không nảy | Trôi, nhún nhẹ |
| `--dur-fast` | 100 ms | 120 ms | 180 ms | 200 ms | 180 ms |
| `--dur-base` | 140 ms | 180 ms | 280 ms | 320 ms | 300 ms |
| `--dur-slow` | 200 ms | 300 ms | 480 ms | 560 ms | 520 ms |
| `--ease-out` | `cubic-bezier(0.2,0,0,1)` | `cubic-bezier(0.2,0.9,0.1,1)` | `cubic-bezier(0.3,0.7,0.2,1)` | `cubic-bezier(0.4,0,0.2,1)` | `cubic-bezier(0.25,0.6,0.3,1)` |
| Độ vọt khi vào | 0 | 0 | 1,02 | 0 | 1,01 |
| Khoảng dịch khi vào | 0 px (chỉ mờ) | 12 px | 8 px | 6 px | 8 px, theo trục dọc |
| Hạt môi trường (tier đầy / vừa) | 0 / 0 | 12 / 8 vệt sáng | 20 / 12 hạt mưa | 0 / 0 (chỉ vòng thở CSS) | 14 / 8 đốm sáng |
| Nhịp canvas | — | 30 / 24 fps | 30 / 24 fps | — | 30 / 24 fps |
| Chuyển động hạt môi trường | — | Vệt ngang 40–90 px, 320 px/s, alpha 0,18, chỉ ở 12% mép trên và dưới | Rơi nghiêng 12°, 220 px/s, dài 10–16 px, alpha 0,25 | Vòng thở: opacity 0,05↔0,12, chu kỳ 8 giây (4 vào, 4 ra) | Đốm 3–6 px nhấp nháy chu kỳ 2,4–4 giây, lệch pha, chỉ ở 15% mép trên |
| Hạt mừng (mỗi lần, tối đa) | 0 | 10 hạt, sống 380 ms, bắn thẳng, không xoay | 8 hạt, sống 600 ms, rơi chậm (trọng lực 160) | 6 hạt, sống 700 ms, không trọng lực, chỉ mờ dần | 8 hạt, sống 650 ms, trôi lên (trọng lực −20) |
| Màu hạt mừng | — | `info` + `speaking` | `info` + `writing` | `info` | `info` + `listening` |
| Pháo giấy mốc lớn (tier đầy) | 0 | 40 | 32 | 16 | 32 |

Trần hạt chung vẫn do `fxTier` quyết: tier đầy `maxParticles = 18`, `maxConfetti = 40`; tier thấp/giảm chuyển động/thi = 0. Các số trên luôn ≤ trần đó.

**[ĐỔI SPEC] §4.1 cột VFX và §4.3 mục 3:** thêm bảng thời lượng/easing ở trên; ghi rõ "phản hồi học không đổi theo không gian"; số hạt môi trường tách theo tier (đầy/vừa) thay vì một con số.

**Hồ sơ âm (tổng hợp, không thêm file).** Mức chung: Foley −22 LUFS như hiện có; không âm nào dài quá 140 ms trừ âm mốc lớn.

| Âm | Phòng thi | Phonk | Lofi | Tiếng ồn êm | Biển đêm |
|---|---|---|---|---|---|
| Chạm nút | tắt | Tiếng tách 2,2 kHz, 18 ms, sóng vuông qua lọc thông cao 1,5 kHz | Gõ gỗ: tam giác 660 Hz, 60 ms, lọc thông thấp 1,8 kHz | tắt | Sine 900 Hz, 40 ms, rất nhẹ |
| Đúng | tắt | Hai nốt lên quãng 5, mỗi nốt 45 ms, sóng vuông mềm | Marimba hai nốt quãng 3, mỗi nốt 70 ms | Một tiếng chuông sine 880 Hz, tắt dần 120 ms | Giọt nước: sine trượt 1200→600 Hz trong 90 ms |
| Sai | tắt | Một nốt trầm 110 Hz, 80 ms | Gõ gỗ trầm 220 Hz, 80 ms | Sine 330 Hz, 100 ms | Sine 300 Hz, 100 ms |
| Chuỗi đúng ≥ 3 | tắt | Thêm tiếng trầm 55 Hz, 90 ms, −20 LUFS | Cao độ theo thang ngũ cung có sẵn | không thêm gì | Cao độ theo thang ngũ cung |
| Lật thẻ / lật trang | tắt | Tiếng tách | Tiếng giấy (`pageTurn` có sẵn) | tắt | Tiếng giấy, nhỏ hơn 3 dB |
| Hết giờ | giữ | giữ | giữ | giữ | giữ |

Ba quy tắc giữ nguyên từ `docs/10`: đang phát bài nghe hoặc đang ghi âm thì chặn mọi SFX; chế độ thi chỉ còn âm hết giờ; âm sai không bao giờ chói.

### 2.6 Bản 0 — để giống giao diện thi IELTS trên máy tính

Mô tả dưới đây dựa trên hiểu biết của tôi về giao diện thi trên máy (thanh trên, thanh số câu ở đáy, hai cột có thanh chia). Trước khi chốt số đo, nên đối chiếu một lần với bản làm quen chính thức của IDP/British Council.

**Hai mức, đừng trộn:**

| | Bản 0 hằng ngày (`standard` + `light`) | Trong `X1` / `?mode=exam` |
|---|---|---|
| Nền | Trắng `#FFFFFF`, vùng phụ `#F1F3F8` | Trắng `#FFFFFF`, vùng phụ `#F3F4F6` |
| Màu kỹ năng | Giữ, chỉ ở vạch trái 3 px và biểu tượng | Bỏ hết (xám `#374151`) |
| Bo góc | 4 px cho thẻ và nút, 2 px cho ô số câu | 0–2 px |
| Bóng | Không; phân tách bằng viền 1 px `#E2E6EF` | Không; viền 1 px `#C9CED6` |
| Font tiêu đề | Be Vietnam Pro 700 (không dùng Baloo 2) | Arial/Helvetica đậm |
| Font bài đọc | Không chân: `Arial, "Helvetica Neue", sans-serif` 16 px, dòng 1,5 | như bên trái |
| Chuyển động | Chỉ mờ 100–140 ms; không trượt, không nảy | Không có gì ngoài đổi trạng thái tức thì |
| Âm | SFX cơ bản nếu người dùng bật | Chỉ âm hết giờ |
| Linh vật, hạt, chuỗi lửa | Ẩn linh vật; chuỗi ngày chỉ còn con số | Ẩn hết |

**Bố cục màn làm bài ở Bản 0 (desktop 1280):**

```
┌──────────────────────────────────────── 1280 ───────────────────────────────────────┐
│ IceElse · Reading                    38 phút còn lại                    [Aa] [☰]    │ thanh trên 48, nền trắng, viền dưới 1 px
├──────────────────────────────────────────┬──────────────────────────────────────────┤
│  Part 1                                  │  Questions 1–6                           │ dải phần 40, nền #F1F3F8
│  Read the text and answer questions 1–13 │  Choose TRUE, FALSE or NOT GIVEN         │
├──────────────────────────────────────────┼──────────────────────────────────────────┤
│  (bài đọc, Arial 16/24, cuộn riêng)      ║  (câu hỏi, cuộn riêng)                   │ ║ = thanh chia kéo được, rộng 8 px
│                                          ║   1  ○ TRUE  ○ FALSE  ○ NOT GIVEN        │
│                                          ║   2  ○ TRUE  ○ FALSE  ○ NOT GIVEN        │
├──────────────────────────────────────────┴──────────────────────────────────────────┤
│ Part 1 [1][2][3][4][5][6][7]…[13]   Part 2  0/13   Part 3  0/14          [ ‹ ][ › ] │ thanh đáy 56
└───────────────────────────────────────────────────────────────────────────────────────┘
```

Chi tiết tạo cảm giác "đúng là web thi":

1. **Thanh số câu ở đáy** (`QuestionNav.tsx` đã có): ô 32×32, viền 1 px. Câu đang làm: viền 2 px đen. Câu đã trả lời: gạch chân 2 px. Câu đánh dấu xem lại: ô tròn thay vì vuông. Mobile: ô 44×44, cuộn ngang, phần đang làm luôn ở giữa.
2. **Đồng hồ là chữ, không phải vòng:** "38 phút còn lại", 16 px, canh giữa thanh trên. Còn 10 phút và 5 phút: chữ đổi sang `--color-wrong`, không đập, không âm (ở chế độ luyện có `tick` nếu bật).
3. **Hai cột cuộn độc lập** với thanh chia kéo được. Dưới 900 px chuyển thành 2 tab "Bài đọc / Câu hỏi" như `docs/08 §1` đã định.
4. **Tô sáng và ghi chú bằng chuột phải** (hoặc nhấn giữ trên iPhone) → menu 2 mục. `Highlighter.tsx` đã có; ở Bản 0 màu tô là vàng `#FFF59D` duy nhất.
5. **Nút cỡ chữ `[Aa]`:** 3 mức (16 / 18 / 20 px). Đây là tuỳ chọn duy nhất hiện trên thanh trên.
6. **Nút điều hướng `‹ ›` vuông 40×40 nền đen chữ trắng** ở góc phải thanh đáy: chi tiết nhỏ nhưng là thứ dễ nhận ra nhất của giao diện thi.

**[ĐỔI SPEC] §4.1 hàng `standard` và §5 hàng 1:** ghi rõ hai mức ở trên; Bản 0 hằng ngày dùng bộ token `light` cộng 3 ghi đè (`--radius-lg: 4px`, `--radius-md: 4px`, `--shadow-card: none`) và font bài đọc không chân; nút Không gian ở Bản 0 là hình vuông rỗng, không có vạch nhạc.

## 3. Danh sách nâng cấp UI/UX/animation toàn app (xếp theo tác động ÷ chi phí)

Bảng này giống nhau ở cả hai file `03-CLAUDE-DESIGN.md` (Vocab và Atmosphere). Chi phí: S = dưới nửa ngày, M = 1 ngày, L = hơn 1 ngày.

| # | Việc | Vì sao đáng | File chạm | Chi phí | Phép đo đạt/không đạt |
|---|---|---|---|---|---|
| 1 | **Một nguồn thông số chuyển động.** `docs/10` ghi 150/220/350 ms + ease `[0.16,1,0.3,1]`, còn `tokens.css` ghi 160/240/400 ms + `cubic-bezier(0.2,0.8,0.2,1)`. Chọn bộ trong `tokens.css`, cho `motion.ts` xuất đúng số đó. | Hai bộ số khiến màn dùng CSS và màn dùng `motion/react` lệch nhịp nhau; 4 không gian sắp thêm bộ số thứ 3. | `src/design/motion.ts`, `src/design/tokens.css`, `docs/10-MOTION-AND-SOUND.md` | S | Unit test: `dur.fast*1000 === 160`, `dur.base*1000 === 240`, `dur.slow*1000 === 400`; grep `0.16, 1, 0.3` trong `src/` = 0 |
| 2 | **Khởi động không chớp màu.** Script đồng bộ trong `<head>` đọc `lexicon:theme` + `lexicon:atmosphere` và gắn thuộc tính trước lần vẽ đầu. | `ThemeProvider` chưa lưu `localStorage`; F5 là mất theme, và sẽ chớp từ sáng sang tối khi có không gian. | `index.html`, `src/app/providers/ThemeProvider.tsx` | S | Playwright: tải lại 10 lần với `atmosphere=lofi`, ảnh chụp ở `DOMContentLoaded` có màu nền = `--color-bg` của lofi 10/10; CLS = 0 |
| 3 | **Ô hành động 44×44 ở header mobile.** Thêm đúng 1 ô bên phải cụm chuỗi ngày/điểm; dùng cho nút Không gian, sau này dùng chung cho tra từ nhanh. | Header hiện không có chỗ cho hành động nào; không sửa 4 tab đáy. | `src/app/App.tsx` (khối `<header>` dòng ~262) | S | `qa:tap-targets` ≥ 44×44; tràn ngang = 0 px ở 360/375/390 |
| 4 | **Mở rộng bộ lọc chữ kỹ thuật.** Thêm `API, D1, R2, Leech, FSRS, Concreteness, Service Token, quota, cache, offline, sync, enrich, Binaural, Isochronic, VFX, FPS`. | Hai spec đang dùng các chữ này ngay trong chuỗi UI mẫu. | `scripts/qa/internal-jargon.mjs` | S | `qa:jargon` = 0 trên `src/` và `extensions/` |
| 5 | **Bề mặt đọc đặc 100%, bỏ thẻ 94%.** Scrim 78% × thẻ 94% chỉ để lọt ~1,3% ảnh nền qua thẻ: mắt không thấy, nhưng trình duyệt vẫn phải hoà alpha cho lớp lớn khi cuộn. Cảm giác không gian lấy từ lề, không lấy từ độ trong của thẻ. | Rẻ hơn, và `contrast.mjs` đo đúng 100% vì nền chữ là `#hex` thật. | `src/design/tokens.css`, `src/design/components/Card.tsx` | S | `getComputedStyle(card).backgroundColor` có alpha = 1; axe AA = 0 lỗi ở 7 bảng màu |
| 6 | **Khung giữ chỗ theo ô cố định** cho nội dung đến 2 nhịp (tra từ, làm giàu từ, ảnh nền). Mỗi ô có `min-height` bằng nội dung thật, không dùng shimmer chung chung. | Lời hứa "kết quả theo câu đến mà không nhảy bố cục" phụ thuộc hoàn toàn vào việc này. | `src/design/components/Skeleton.tsx`, màn tra từ mới | M | Playwright: chiều cao thẻ trước/sau pha 2 lệch 0 px ở trường hợp `matched_context`; CLS = 0,00 |
| 7 | **Thanh chấm điểm vùng ngón cái dùng chung** (dính đáy, cao 56 px, `safe-area-inset-bottom`, phím `1–4`/`Space`). V1 và Sổ từ dùng cùng một component. | Hai màn ôn thẻ mà hai kiểu nút là thứ người dùng nhận ra ngay. | component mới trong `src/design/components/`, `src/games/v1-daily-run/V1DailyRun.tsx` | M | Mép dưới nút ≥ `safe-area`; INP ≤ 200 ms (CPU ×4); phím `1–4` qua E2E |
| 8 | **Vòng focus theo bảng màu + lối bàn phím.** `*:focus-visible` đang cứng `--color-info`; giữ, nhưng kiểm ≥ 3:1 trên `surface-2` ở cả 7 bảng và thêm E2E đi Tab qua drawer và thẻ tra từ. | Cả hai tính năng mới đều sống bằng bàn phím trên PC. | `src/design/tokens.css`, `scripts/qa/contrast.mjs`, `e2e/a11y.spec.ts` | S | Tỷ lệ vòng focus ≥ 3:1 ở 7 bảng; thứ tự Tab đúng wireframe |
| 9 | **Chuyển màn ở vỏ app: mờ + dịch 8 px, 160 ms**, chỉ `opacity/transform`, tắt trong `/play/*` và `/exam`. | Hiện đổi tab là cắt cứng; đây là chỗ "mượt" được cảm thấy nhiều nhất mỗi ngày. | `src/app/App.tsx` (`<main>`), `src/design/tokens.css` | S | FPS ≥ 55 khi đổi tab; `e2e/motion.spec.ts` vẫn xanh (reduced-motion: 0 transform) |
| 10 | **Viết lại các chuỗi vỏ app đang giọng máy.** Ví dụ banner đầy bộ nhớ ở `App.tsx` dài 120+ ký tự, có "(≥ 80%)". | Cùng lúc làm với bảng chữ ở mục 4 của file này. | `src/app/App.tsx`, `src/design/components/EmptyState.tsx` | S | Mọi toast/lỗi ≤ 12 chữ, mô tả ≤ 70 ký tự; `qa:jargon` = 0 |
| 11 | **Hồ sơ âm theo không gian có trần chung.** `playFoley` nối thẳng `ctx.destination`; thêm 1 `GainNode` tổng cho SFX để hồ sơ âm và việc hạ tiếng dùng chung một chỗ. | Không có nút tổng thì "SFX không bao giờ đè bài nghe" chỉ là lời hứa. | `src/core/audio/sfx.ts` | M | Đỉnh SFX ≤ −1 dBFS ở cả 5 hồ sơ; đếm `AudioContext` = 1 |
| 12 | **Hạt ăn theo màu không gian.** `defaultColorsFor` trong `emit.ts` đọc token lúc gọi là đúng; thêm `--color-listening` và cho `celebrate.ts` dùng cùng hàm. | Không gian nào cũng nổ cùng bộ xanh-tím-vàng thì "cá tính" chỉ còn ở ảnh nền. | `src/design/fx/emit.ts`, `src/design/fx/celebrate.ts` | S | Unit test: đổi `data-atmosphere` thì `defaultColorsFor('confetti')` đổi theo; số hạt ≤ `maxParticles` của tier |

## 4. Bảng chữ giao diện — Atmosphere (22 chuỗi)

Luật áp dụng: nút 2–4 chữ, không dấu chấm cuối; toast/lỗi ≤ 12 chữ; tối đa 1 trợ từ mỗi câu; không emoji trong nút. Cột "Chữ bị thay" là chữ đang có trong spec.

| # | Chỗ | Chữ bị thay (trong spec) | Chữ mới |
|---|---|---|---|
| 1 | Tiêu đề drawer, nhãn đọc màn hình của nút 44 px | Atmosphere Studio | Không gian học |
| 2 | Tên Bản 0 | Bản 0 · Chuẩn phòng thi | Phòng thi |
| 3 | Mô tả Bản 0 | — | Trắng trơn như thi thật |
| 4 | Tên Phonk | Phonk Tập Trung | Phonk |
| 5 | Mô tả Phonk | — | Ôn nhanh, bấm lẹ |
| 6 | Tên Lofi | Chill Lofi Đêm Mưa | Lofi đêm mưa |
| 7 | Tên không gian 3 | Sóng Não & Tiếng Ồn | Tiếng ồn êm |
| 8 | Lớp 40 Hz / 10 Hz | 40 Hz Gamma (tập trung sâu) / 10 Hz Alpha | Nhịp rì rì · đang thử |
| 9 | Ba loại tiếng ồn | Brown Noise · Pink Noise · White Noise | Nâu · Hồng · Trắng |
| 10 | Tên Biển | Biển & Gió Đêm | Biển đêm |
| 11 | Hai thanh trượt | BGM · Tiếng môi trường/Sóng não | Nhạc · Tiếng nền |
| 12 | Công tắc tai nghe | Tai nghe Stereo (Binaural) ↔ Loa ngoài (Isochronic) | Đang đeo tai nghe |
| 13 | Hẹn giờ | Hẹn giờ tắt nhạc 25/50p (Sleep / Pomodoro Fade-out) | Hẹn tắt nhạc · Không hẹn · 25 phút · 50 phút |
| 14 | Công tắc hiệu năng | Siêu mượt · Tắt VFX | Siêu mượt (mô tả: Tắt hiệu ứng động cho nhẹ máy) |
| 15 | Máy tự hạ bậc | Đã bật chế độ siêu mượt để giữ khung hình ổn định | Máy hơi nóng, mình tắt bớt hiệu ứng nha |
| 16 | Nhạc không tải được | Chưa tải được nhạc nền — đang chuyển sang tiếng mưa/sóng não ngoại tuyến | Nhạc chưa tải được, nghe mưa đỡ nha |
| 17 | Bị chặn tự phát | Chạm để tiếp tục phát nhạc | Chạm để nghe tiếp |
| 18 | Dọn bộ nhớ | Xóa bộ nhớ đệm hình & nhạc nền | Dọn ảnh với nhạc đã tải |
| 19 | Giữ nhạc khi đổi tab | Giữ nhạc khi chuyển tab | Qua tab khác vẫn phát |
| 20 | Vào phòng thi, nhạc tắt | — | Vô phòng thi rồi, nhạc nghỉ xíu |
| 21 | Phonk gặp bài đọc dài | — | Bài đọc dài nè, nhạc nhỏ lại xíu |
| 22 | Ô ảnh nền cuối | tắt ảnh | Không ảnh |

Từ kỹ thuật không được hiện trên giao diện và chữ thay: BGM → "nhạc"; VFX/Ambient Canvas → "hiệu ứng động"; FPS/khung hình → "nhẹ máy", "mượt"; cache/bộ nhớ đệm → "đã tải"; offline → "mất mạng"; Binaural/Isochronic → "đang đeo tai nghe"; Gamma/Alpha/Hz → "nhịp rì rì"; Auto-Duck → không nhắc, chỉ thể hiện bằng 3 vạch thấp trên nút; R2 → không nhắc.

Theo C-AT-04, chuỗi số 8 cố ý không hứa tác dụng ("tập trung sâu"); chữ "đang thử" nói đúng mức bằng chứng.

## 5. Tóm tắt các chỗ đề nghị đổi spec

| Chỗ trong spec | Hiện ghi | Đề nghị |
|---|---|---|
| §4.1 ghi chú kỹ thuật 2; §2 hàng 1 | Scrim đều 78%, thẻ đục 92–96% | Thẻ và mọi bề mặt đọc đặc 100%; scrim theo vùng (dải trên 62→100%, lề desktop 60→90%); mobile màn luyện không ảnh nền |
| §4.1 bảng token | 4 bảng nền tối gần nhau, nhấn pastel dùng chung | Tách 4 họ sắc; thay toàn bộ nền + nhấn của `lofi` và `brainwave`; đổi `info/speaking/wrong` của `phonk`, `info/writing/speaking` của `ocean` (bảng ở 2.4) |
| §4.1 (mới) | Không có | Thêm token `--color-text-reading` cho 4 không gian (13,4–14,3:1) |
| §4.1 cột VFX; §4.3 mục 3 | Một con số hạt mỗi không gian; "160 ms ease-out" chung | Bảng thời lượng/easing theo không gian cho vỏ; số hạt theo tier; phản hồi học không đổi theo không gian |
| §4.1 cột SFX | Mô tả chất âm | Bảng thông số tổng hợp (tần số, thời lượng) ở 2.5; Phòng thi và Tiếng ồn êm tắt âm chạm |
| §4.1 hàng `standard`; §5 hàng 1 | "`exam` sáng trung tính hoặc `dark` sạch mắt" | Hai mức: hằng ngày = `light` + góc 4 px + không bóng + bài đọc không chân, giữ màu kỹ năng; đơn sắc chỉ trong `X1` |
| §4.3 mục 3 | "Atmosphere Pill"; drawer chung chung | Nút 44×44 với 5 trạng thái hình; desktop là tấm phải 360 px không lớp phủ; thứ tự khối cố định; đổi không gian không đóng drawer |
| §4.3 mục 3 | Tên hiển thị 5 không gian dài | Phòng thi · Phonk · Lofi đêm mưa · Tiếng ồn êm · Biển đêm |
| §5 hàng 5, 7 | Chuỗi lỗi dài, có chữ kỹ thuật | Dùng chuỗi 15, 16, 17 trong bảng chữ |
