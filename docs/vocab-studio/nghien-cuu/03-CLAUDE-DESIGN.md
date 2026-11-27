# 03 · Kênh thiết kế (Claude) — Vocab Studio

> Ngày 27/11/2026. Đã đọc: `src/design/tokens.css`, `docs/08`, `docs/10`, `src/app/App.tsx`, `src/design/fx/*`, `src/core/audio/sfx.ts`, `01-SPEC-VOCAB-STUDIO.md` (§4.1-C, §4.2, §4.3, §5), `peer/CLAUDE-R1-REVIEW.md`. Không sửa code.
> File này là phê bình + hướng thiết kế có số đo. Chỗ nào đề nghị **đổi spec** được đánh dấu **[ĐỔI SPEC]**.
> Chữ giao diện theo luật `tuoi-teen`, có chỉnh cho hợp app học một người dùng: app nói như bạn học cùng, không xưng hô "bạn/quý khách", tối đa 1 trợ từ mỗi câu, nút 2–4 chữ.

## 0. Ý chính (đọc phần này là đủ để quyết)

1. **Thẻ tra từ không được "chèn thêm khối" khi pha 2 về.** Pha 1 đã có đủ khung: câu dịch + nghĩa phổ biến nhất ở trạng thái "tạm". Pha 2 chỉ được làm một trong hai việc *tại chỗ*: xác nhận nghĩa đó, hoặc đổi chữ trong đúng ô đó. Chiều cao thẻ khi thu gọn là cố định 284 px.
2. **Một nút chính duy nhất trên thẻ:** `Lưu lại`. "Lưu & Học ngay" hạ xuống nút phụ dạng chữ. Hai nút đặc cạnh nhau làm người dùng dừng lại chọn, trong khi mục tiêu là lưu trong 300 ms rồi đọc tiếp.
3. **Dấu nhận diện của tính năng là "vạch tím bên trái"** (3 px, `--color-vocab`) trên đúng nghĩa hợp câu. Nó tái dùng quy ước "viền trái theo màu kỹ năng" của `docs/08 §2`, nên vạch có nghĩa chứ không trang trí. Bỏ huy hiệu chữ dài "Đúng ngữ cảnh câu này".
4. **Phòng tập chỉ hiện 6 chế độ, không phải 10.** Bốn chế độ còn lại (thẻ lật, điền chỗ trống, nghe chép, viết câu) là các bậc của nút `Ôn ngay`, người dùng không cần chọn. Trong 6 chế độ, app gợi ý sẵn 1 cái theo tình trạng kho từ.
5. **Hộp chờ phải cho thấy cái van.** Dòng "Hôm nay nhận thêm 9 từ nữa" đặt ngay trên danh sách, thay cho việc âm thầm chặn ở 15.

---

## 1. Thiết kế chi tiết

### 1.1 Thẻ tra từ trong tiện ích (rộng 360 px, Shadow DOM)

**Kích thước và chất liệu**

| Thuộc tính | Giá trị | Lý do |
|---|---|---|
| Rộng | 360 px cố định; màn hẹp hơn 392 px thì `calc(100vw - 32px)` | Cùng bề rộng với Side Panel, một bộ CSS |
| Cao khi thu gọn | 284 px cố định | Pha 2 về không đổi chiều cao |
| Cao tối đa khi mở nghĩa khác | 440 px, phần danh sách cuộn bên trong | Không che quá nửa màn 800 px |
| Đệm trong | 16 px; khoảng cách khối 12 px | Lưới 4 px của `tokens.css` |
| Bo góc | 14 px (`--radius-md`); nút 8 px | Thẻ nổi trên trang lạ nên bo vừa, không 22 px |
| Nền / viền / bóng | `#121829` / 1 px `#606E8E` / `0 16px 40px rgba(0,0,0,.45)` | Chép thẳng `surface`, `border`, `shadow-lg` theme tối |
| Bản sáng | `#FFFFFF` / 1 px `#7B8598` / `0 12px 32px rgba(15,23,42,.12)` | Theo `prefers-color-scheme` của máy, không theo màu trang web |
| Font | `"Segoe UI", system-ui, sans-serif` cho cả chữ và IPA | Không tải Be Vietnam Pro vào trang lạ: nhẹ, không chớp font, Segoe UI đủ dấu tiếng Việt và ký hiệu IPA |
| Lớp | `z-index: 2147483647`, `all: initial` ở host | Không dính CSS trang |

**Thang chữ trong thẻ:** từ chính 22/28 px đậm 700 · IPA 15/20 px · nghĩa hợp câu 16/22 px đậm 600 · câu dịch 13/18 px màu `text-dim` · nghĩa khác 14/20 px · nhãn phím 11 px mono.

**Wireframe — trạng thái hợp câu (pha 2 đã về)**

```
┌──────────────────────────────── 360 ────────────────────────────────┐
│  mitigate                                   v.            [ ✕ ]     │  hàng 1 · 28
│  /ˈmɪt̬.ə.ɡeɪt/   [▶ Mỹ]  [Anh]                                      │  hàng 2 · 32 (nút 32×32, vùng chạm 40)
│                                                                     │
│ ┃ Làm dịu bớt, giảm nhẹ                                  ✓ Hợp câu  │  ô NGHĨA · cao cố định 44 (tối đa 2 dòng)
│ ┃ Chính sách / hậu quả                                              │  nhãn ngữ cảnh · 18
│                                                                     │
│  "…chính sách mới nhằm **giảm nhẹ** tác động của…"                  │  ô CÂU DỊCH · cố định 36 (2 dòng, cắt …)
│                                                                     │
│  ▸ 2 nghĩa khác                                                     │  hàng mở rộng · 36
│ ─────────────────────────────────────────────────────────────────── │
│  [   Lưu lại   Alt S   ]              Học luôn         Esc để đóng  │  thanh hành động · 44 + đệm
└─────────────────────────────────────────────────────────────────────┘
   ┃ = vạch 3 px màu --color-vocab (#A78BFA tối / #5B21B6 sáng)
```

**Khung giữ chỗ 2 nhịp (không nhảy bố cục)**

| Mốc | Hàng 1–2 (từ, IPA, loa) | Ô NGHĨA (44 px) | Ô CÂU DỊCH (36 px) | Hàng nghĩa khác |
|---|---|---|---|---|
| 0 ms (mở thẻ) | Từ đang bôi đen hiện ngay (đã có sẵn). IPA: thanh xám 96×14 | 2 thanh xám 70% và 40% bề rộng | 2 thanh xám | Thanh xám 88 px |
| ≤ 300 ms (pha 1) | IPA + loa sáng | Nghĩa phổ biến nhất, màu `text-dim`, **chưa có vạch**; góc phải là chấm 6 px nhấp nhô + chữ "Đang dò theo câu" | Câu dịch thật | "▸ N nghĩa khác" thật |
| ≤ 1500 ms (pha 2, cùng nghĩa) | — | Chữ chuyển sang `text` (opacity 120 ms); vạch tím vẽ từ trên xuống 160 ms; chấm → "✓ Hợp câu" | Từ khoá trong câu dịch đậm lên | — |
| ≤ 1500 ms (pha 2, khác nghĩa) | — | Chữ cũ mờ ra 80 ms, chữ mới mờ vào 160 ms **trong cùng ô 44 px**; rồi vạch + "✓ Hợp câu" | như trên | Nghĩa cũ rơi xuống danh sách (danh sách đang đóng nên không thấy dịch chuyển) |
| Pha 2 không chắc / hết lượt | — | Bỏ chấm; chữ "Chưa dò được theo câu" thay "Đang dò…"; **không** vạch | — | Tự mở danh sách (xem dưới) |

Quy tắc cứng: ô NGHĨA kẹp 2 dòng (`-webkit-line-clamp: 2`), `min-height: 44px`; ô CÂU DỊCH kẹp 2 dòng, `min-height: 36px`. Chấm "đang dò" là chuyển động lặp duy nhất trong thẻ: `opacity .4↔1`, chu kỳ 900 ms, tắt hẳn khi `prefers-reduced-motion`.

**[ĐỔI SPEC] §5 hàng 3:** thay "thanh phụ *Đang phân tích đúng ngữ cảnh câu...*" bằng chấm + nhãn nằm *trong* ô NGHĨA. Một thanh phụ chèn rồi gỡ chính là thứ gây nhảy bố cục mà spec muốn tránh.

**Trạng thái chưa lọc được / tra từ đơn không có câu** (`ambiguous_multi`, `no_context`): thẻ mở sẵn danh sách, cao lên tối đa 440 px. Thẻ luôn neo ở mép gần vùng bôi đen (mở xuống thì neo đỉnh, lật lên thì neo đáy) nên phần đầu thẻ không dịch chuyển.

```
┌──────────────────────────────── 360 ────────────────────────────────┐
│  sanction                                  n. · v.        [ ✕ ]     │
│  /ˈsæŋk.ʃən/   [▶ Mỹ]  [Anh]                                        │
│  Chưa dò được theo câu, chọn giúp nha                               │  13 px text-dim
│ ┌─────────────────────────────────────────────────────────────────┐ │
│ │ [✓] n. Lệnh trừng phạt        Kinh tế / pháp lý                  │ │  mỗi hàng ≥ 44, cả hàng là vùng chạm
│ │ [ ] v. Phê chuẩn, cho phép    Hành chính                         │ │
│ │ [ ] n. Sự chấp thuận          Trang trọng                        │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│  [   Lưu 1 nghĩa   Alt S   ]          Học luôn         Esc để đóng  │
└─────────────────────────────────────────────────────────────────────┘
```

Hàng đầu được đánh dấu sẵn (nghĩa phổ biến nhất) để `Alt+S` luôn có thứ để lưu. Nút đếm theo số ô đã chọn: "Lưu 1 nghĩa", "Lưu 2 nghĩa".

**Nút lưu — 6 trạng thái**

| Trạng thái | Nhãn | Hình | Thời gian |
|---|---|---|---|
| Sẵn sàng | `Lưu lại` + nhãn phím `Alt S` | Nền `--color-vocab`, chữ `--color-on-accent`, cao 44 | — |
| Vừa bấm | `Lưu lại` | Lún 2 px (60 ms). Lưu lạc quan: ghi hàng chờ trước, không quay vòng | ≤ 100 ms tới trạng thái sau |
| Đã lưu | `Lưu rồi` + ✓ | Nền chuyển `surface-2`, viền `--color-correct`, ✓ vẽ nét 180 ms; bên phải hiện chữ `Hoàn tác` trong 4 giây | Thẻ **không** tự đóng; `Esc` hoặc bấm ra ngoài mới đóng |
| Đã có trong sổ (cùng nghĩa) | `Có trong sổ rồi` | Nút viền, không nền; dòng phụ 12 px: "Gặp lại lần 3" | — |
| Đã có từ, khác nghĩa | `Lưu thêm nghĩa này` | Như Sẵn sàng | — |
| Mất mạng | `Lưu tạm` | Viền `--color-partial`; dòng phụ "Mất mạng rồi, có mạng mình gửi sau nha" | — |

Lỗi phiên đăng nhập / mã kết nối không hiện trong nút. Hiện 1 dòng 13 px phía trên thanh hành động, kèm đúng 1 liên kết sửa (xem bảng chữ, mục 4).

**Luồng bàn phím**

| Phím | Ở đâu | Việc xảy ra |
|---|---|---|
| `Alt+Q` | Trang web, đang bôi đen | Mở thẻ cạnh vùng chọn; focus vào thẻ (`role="dialog"`, không khoá trang), vùng bôi đen giữ nguyên |
| `Alt+Q` lần nữa | Thẻ đang mở | Đóng thẻ (bật/tắt bằng cùng một phím) |
| `Alt+S` | Thẻ đang mở | Lưu các nghĩa đang đánh dấu. Pha 2 chưa về thì lưu nghĩa tạm; khi pha 2 về và chọn nghĩa khác, bản ghi được cập nhật và toast báo "Đổi sang nghĩa hợp câu hơn · Hoàn tác" |
| `Alt+S` | Không mở thẻ | Lưu nhanh + toast 2 giây góc phải dưới (giữ như spec) |
| `↓` / `↑` | Thẻ | Mở danh sách nghĩa khác và di chuyển từng hàng |
| `Space` | Trên một hàng nghĩa | Đánh dấu / bỏ đánh dấu |
| `Enter` | Thẻ | Giống `Alt+S` |
| `A` | Thẻ | Phát giọng Mỹ; `Shift+A` giọng Anh |
| `Tab` | Thẻ | Loa → nghĩa khác → Lưu lại → Học luôn → đóng; quay vòng trong thẻ |
| `Esc` | Thẻ | Đóng, trả focus về trang, vùng bôi đen còn nguyên để `Ctrl+C` |

Thẻ không bao giờ tự mở trong `input`, `textarea`, `[contenteditable]`, ô mật khẩu (khớp C-VS-05). Phím một chữ (`A`, `Space`) chỉ có hiệu lực khi focus đang ở trong thẻ.

**Chuyển động của thẻ:** vào bằng `opacity 0→1` + `translateY(6px→0)` trong 140 ms `cubic-bezier(0.2,0.8,0.2,1)`; ra 90 ms chỉ mờ. Không nảy, không phóng to: đây là công cụ đọc, không phải phần thưởng. Không có âm thanh nào trong tiện ích ngoài tiếng đọc từ.

**Toast lưu nhanh:** 320×48 px, góc phải dưới cách mép 16 px, nền `#121829`, vạch tím 3 px bên trái, chữ "Lưu rồi nha · mitigate", kèm `Hoàn tác`. Tự tắt sau 2 giây; đang rê chuột thì giữ.

### 1.2 `/vocab` — Hộp chờ (375 px)

Màn này có một việc chính: ôn. Hộp chờ đứng thứ hai. Vì vậy nút `Ôn ngay` nằm trên cùng và là khối duy nhất dùng màu nhấn đặc.

```
┌──────────────── 375 ────────────────┐
│ [▣] IceElse           [◐]  🔥12 ★3,4k│  header 56 · [◐] = nút Không gian 44×44
├─────────────────────────────────────┤
│  Sổ từ                               │  H1 24/30
│ ┌─────────────────────────────────┐ │
│ │  Ôn ngay · 12 thẻ                │ │  nút chính, cao 56, nền --color-vocab
│ └─────────────────────────────────┘ │
│  Khoảng 6 phút                       │  13 px text-dim
│                                      │
│ ┌ 🔍 Tra một từ hoặc dán cả câu ───┐ │  ô tra, cao 48, chữ 16 px
│ └─────────────────────────────────┘ │
│                                      │
│  Hộp chờ · 23          Nhận 9 từ đầu │  H2 18 + nút chữ 44
│  Hôm nay nhận thêm 9 từ nữa          │  13 px — cái van 15 từ/ngày, nói bằng lời
│ ┌─────────────────────────────────┐ │
│ │┃ mitigate  v.               [▶] │ │  hàng 72 px
│ │┃ Làm dịu bớt, giảm nhẹ          │ │
│ │┃ bbc.com · hôm qua    Học  Để sau│ │  2 nút chữ, mỗi nút vùng chạm 44×44
│ ├─────────────────────────────────┤ │
│ │┃ sanction  n.   2 nghĩa     [▶] │ │
│ │┃ Lệnh trừng phạt                │ │
│ │┃ YouTube · 12:04      Học  Để sau│ │
│ ├─────────────────────────────────┤ │
│ │  …                               │ │
│ └─────────────────────────────────┘ │
│  Phòng tập                    Xem ▸ │  1 hàng 56 px dẫn sang 1.4
│  Để sau · 41                  Xem ▸ │  từ quá 30 ngày tự rơi về đây (C-VS-06)
├─────────────────────────────────────┤
│  Hôm nay   Luyện tập  Hồ sơ  Cài đặt │  4 tab đáy giữ nguyên
└─────────────────────────────────────┘
```

Quyết định:

- **Danh sách là hàng, không phải lưới thẻ.** 23 từ là dữ liệu để quét dọc; mỗi hàng 72 px cho thấy 6–7 từ một màn. Một khối nền `surface`, hàng ngăn bằng đường 1 px `border-subtle`, không bo từng hàng.
- **Vạch trái 3 px** chỉ có ở từ đã lọc được nghĩa theo câu. Từ chưa lọc: không vạch, chữ nghĩa màu `text-dim`, thêm nhãn "Chọn nghĩa". Vạch mang thông tin trạng thái.
- **Hai hành động mỗi hàng:** `Học` (nhận vào lịch ôn) và `Để sau`. Không có `Xoá` ở hàng; xoá nằm trong màn chi tiết. Vuốt trái = Để sau, vuốt phải = Học là phụ trợ, nút vẫn luôn hiện.
- **Hết lượt nhận trong ngày:** nút `Học` mờ đi, dòng van đổi thành "Hôm nay đủ 15 từ rồi, mai nhận tiếp nha". Không ẩn nút, không báo lỗi.
- **Desktop 1280:** hai cột. Trái 720 px (Ôn ngay + ô tra + Hộp chờ), phải 400 px dính trên (hồ sơ từ đang chọn). Không kéo danh sách ra 1200 px.

**Trạng thái trống:** thay cả khối Hộp chờ bằng một dòng "Chưa có từ nào hết trơn. Tra thử một từ nha", ô tra được focus sẵn, bên dưới là 3 bước cài tiện ích dạng danh sách đánh số (đây là trình tự thật nên dùng số).

### 1.3 Màn `Ôn ngay` (375 px)

```
 Mặt trước                               Mặt sau
┌──────────────── 375 ────────────────┐ ┌──────────────── 375 ────────────────┐
│ [✕]   ▓▓▓▓▓▓░░░░░░░░░░  4 / 12      │ │ [✕]   ▓▓▓▓▓▓░░░░░░░░░░  4 / 12      │  thanh trên 48
│                                      │ │  mitigate   v.            [▶]       │
│                                      │ │  /ˈmɪt̬.ə.ɡeɪt/                       │
│                                      │ │ ┃ Làm dịu bớt, giảm nhẹ             │  20/28 đậm 600
│            mitigate                  │ │   to make something less severe     │  15 text-dim
│               v.                     │ │                                      │
│             [ ▶ ]                    │ │  "New policies aim to mitigate the  │  Source Serif 17/1.7
│                                      │ │   impact of rising sea levels."      │
│        Xem câu gốc                   │ │  bbc.com ↗                           │
│                                      │ │  mitigate + risk · effects · damage  │  cụm đi kèm, 1 dòng cuộn ngang
│                                      │ │                                      │
├──────────────────────────────────────┤ ├──────────────────────────────────────┤
│ ┌──────────────────────────────────┐ │ │┌───────┐┌───────┐┌───────┐┌───────┐ │
│ │          Hiện đáp án             │ │ ││Chưa   ││Hơi khó││Nhớ rồi││Dễ ợt  │ │  4 nút, mỗi nút 79×56
│ └──────────────────────────────────┘ │ ││nhớ    ││       ││       ││       │ │
│            Space                     │ ││10 phút││2 ngày ││5 ngày ││12 ngày│ │  12 px mono
│                                      │ │└───────┘└───────┘└───────┘└───────┘ │
└──────── safe-area-inset-bottom ──────┘ └──────── safe-area-inset-bottom ─────┘
```

Thông số:

- **Từ ở mặt trước:** `--font-display` (Baloo 2) 36/40 px, canh giữa theo chiều dọc vùng còn lại. Đây là chỗ duy nhất trên màn dùng font hiển thị.
- **Vùng chữ không nhận chạm để lật** (đúng phản-mục-tiêu 4). Chỉ nút `Hiện đáp án` và phím `Space` lật thẻ. Nút cao 56 px, rộng toàn màn trừ lề 16 px, nằm trong vùng ngón cái.
- **`Xem câu gốc`** là nút chữ 44 px dưới loa; bấm thì câu hiện ngay tại chỗ đó bằng mờ vào 160 ms. Ô chứa câu có `min-height: 72px` giữ sẵn nên từ không nhảy lên.
- **Bốn nút chấm:** `(375 − 32 − 3×8) ÷ 4 = 79 px` mỗi nút, cao 56 px. Chỉ **`Nhớ rồi`** có nền đặc (`--color-vocab`). `Chưa nhớ` viền `--color-wrong`. Hai nút còn lại viền `--color-border`. Bốn màu cho bốn nút biến thanh chấm thành cầu vồng và làm mất nút mặc định; ở đây 1 nền đặc + 1 viền đỏ là đủ để phân biệt "đường thường đi" và "đường quên".
- **Phím:** `Space` lật; `1 2 3 4` chấm; `A` nghe lại; `Esc` thoát (hỏi lại nếu đã chấm ≥ 1 thẻ).
- **Chuyển thẻ:** thẻ cũ mờ + dịch trái 14 px trong 120 ms, thẻ mới dùng `lexi-card-in` 180 ms có sẵn. Không lật 3D: lật 3D đẹp 5 lần đầu, chậm ở lần thứ 500. Tổng thời gian từ bấm chấm tới thẻ kế tiếp đọc được ≤ 300 ms.
- **Âm:** `flip` khi hiện đáp án, `tap` khi chấm. Không có `correct`/`wrong` vì người dùng tự chấm; phát âm đúng/sai ở đây là app phán xét thay người học.
- **Hạt:** 0 trong lúc ôn. Chỉ ở màn tổng kết: `celebrate` một lần, tối đa 18 hạt (tier `medium`).
- **Thẻ "từ cứng đầu"** (quên ≥ 3 lần): sau khi chấm `Chưa nhớ`, một tấm trượt lên từ đáy (cao tối đa 60dvh) với 4 lựa chọn neo. Tấm này có nút `Để lần sau` — không ép chọn.

**[ĐỔI SPEC] §4.2 tầng 2:** nhãn 4 nút đổi từ "Chưa nhớ · Khó nhớ · Đã nhớ · Rất dễ" sang **"Chưa nhớ · Hơi khó · Nhớ rồi · Dễ ợt"** (xem bảng chữ). Quy định thêm: chỉ nút thứ 3 có nền đặc.

### 1.4 Phòng tập — chọn chế độ mà không ngợp (375 px)

Spec nói "10 phương pháp" nhưng người dùng chỉ thực sự phải chọn 6; bốn cái kia nằm trong `Ôn ngay`. Màn này vì vậy có 1 gợi ý + 6 hàng chia theo 3 mục đích. Tên chế độ bằng tiếng Việt, không có tên tiếng Anh trong ngoặc.

```
┌──────────────── 375 ────────────────┐
│ [‹]  Phòng tập                       │
│                                      │
│  Hợp với hôm nay                     │  13 px text-dim (nhãn thường, không in hoa)
│ ┌─────────────────────────────────┐ │
│ │ Đấu cặp gần nghĩa                │ │  thẻ gợi ý: cao 132, vạch trái 3 px
│ │ mitigate hay alleviate? Có 4 cặp │ │  mô tả dùng TỪ THẬT trong kho
│ │ đang dễ lẫn nè                   │ │
│ │ [  Chơi 5 phút  ]                │ │  nút chính duy nhất của màn
│ └─────────────────────────────────┘ │
│                                      │
│  Nghe và phản xạ                     │
│  ▸ Nghe rảnh tay        18 thẻ sẵn  │  hàng 56
│  ▸ Phản xạ 60 giây      31 từ vững  │
│                                      │
│  Dùng cho đúng                       │
│  ▸ Ghép cụm từ          22 cụm      │
│  ▸ Đấu cặp gần nghĩa    4 cặp       │
│  ▸ Biến hình họ từ      9 họ từ     │
│                                      │
│  Viết ra                             │
│  ▸ Ghép từ viết đoạn    chọn 3–5 từ │
│                                      │
│  ◌ Phản xạ 60 giây  cần 10 từ vững, │  hàng chưa mở: chữ text-faint,
│                      đang có 6       │  nói rõ còn thiếu gì, không ổ khoá
└─────────────────────────────────────┘
```

Quy tắc:

1. **Gợi ý theo dữ liệu, thứ tự ưu tiên cố định:** có ≥ 3 cặp dễ lẫn đã vững → *Đấu cặp gần nghĩa*; có ≥ 5 từ chưa từng dùng trong bài viết → *Ghép từ viết đoạn*; có ≥ 10 thẻ đến hạn và đang dùng iPhone → *Nghe rảnh tay*; còn lại → *Ghép cụm từ*. Một gợi ý, không băng chuyền.
2. **Mô tả của gợi ý luôn chứa từ thật của người dùng** ("mitigate hay alleviate?"). Đây là thứ phân biệt màn này với một menu chế độ chung chung.
3. **Cột phải mỗi hàng là số lượng dùng được ngay**, không phải mô tả tính năng. Người dùng chọn theo "có gì để tập", không phải theo tên phương pháp.
4. **Chế độ chưa đủ điều kiện vẫn hiện**, nằm cuối, ghi rõ còn thiếu gì. Không ẩn (ẩn làm mất cảm giác có thứ để mở), không dùng ổ khoá.
5. **Desktop 1280:** thẻ gợi ý bên trái 480 px, 6 hàng bên phải trong một cột 520 px. Không biến 6 hàng thành lưới 3×2 thẻ bằng nhau.

**[ĐỔI SPEC] §4.2 và §4.3:** đổi tên hiển thị "Phòng Tập Chuyên Sâu" → **"Phòng tập"**; quy định màn chọn chỉ có 6 chế độ + 1 gợi ý; bỏ cụm "10 phương pháp" khỏi mọi chuỗi giao diện (con số đó là của tài liệu, không phải của người dùng).

### 1.5 Phiên âm, loa, ảnh (§4.1-C)

- **IPA Mỹ** đứng ngay dưới từ, 15 px, `.ipa`. Spec ghi "to, rõ"; đề nghị không to hơn 15–16 px: IPA là thông tin tra cứu, từ mới là nhân vật chính. Giọng Anh là nút chữ nhỏ `Anh` cạnh loa, không hiện IPA Anh trừ khi bấm.
- **Nút loa:** 32 px hình, vùng chạm 40 px trong thẻ tiện ích (Side Panel spec cho ≥ 40), 44 px trên web. Đang phát: 3 vạch cao thấp thay biểu tượng loa, không đổi kích thước.
- **Giọng máy:** nhãn 11 px "Giọng máy đọc tạm" dưới nút loa, chỉ hiện khi đang dùng giọng máy.
- **Ảnh:** theo C-VS-07, chỉ giữ dán ảnh `Ctrl+V` ở Mốc đầu. Vùng ảnh trong hồ sơ từ là ô 16:10 nét đứt với dòng "Dán ảnh vô đây (Ctrl V)". Không có ô ảnh trống trên thẻ ôn: thẻ không ảnh thì không có khung ảnh.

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

## 4. Bảng chữ giao diện — Vocab (24 chuỗi)

Luật áp dụng: nút 2–4 chữ, không dấu chấm cuối; toast/lỗi ≤ 12 chữ; tối đa 1 trợ từ mỗi câu; không emoji trong nút; lỗi tự nhận và chỉ cách sửa. Cột "Chữ bị thay" là chữ đang có trong spec.

| # | Chỗ | Chữ bị thay (trong spec) | Chữ mới |
|---|---|---|---|
| 1 | Nhãn nghĩa hợp câu | Đúng ngữ cảnh câu này | Hợp câu này |
| 2 | Đang chờ pha 2 | Đang phân tích đúng ngữ cảnh câu... | Đang dò theo câu |
| 3 | Pha 2 không chắc / hết lượt | Dịch từ điển nhanh · Chưa lọc được theo câu | Chưa dò được theo câu, chọn giúp nha |
| 4 | Hàng mở rộng | Xem thêm N nghĩa ở ngữ cảnh khác | 2 nghĩa khác |
| 5 | Nút chính thẻ tra | Lưu Hộp thư | Lưu lại |
| 6 | Nút phụ thẻ tra | Lưu & Học ngay | Học luôn |
| 7 | Toast lưu xong | Đã lưu: mitigate · Làm dịu bớt | Lưu rồi nha · mitigate |
| 8 | Từ đã có, cùng nghĩa | — | Có trong sổ rồi |
| 9 | Mất mạng khi tra | Đang ngoại tuyến — bấm Lưu tạm để tự dịch khi có mạng | Mất mạng rồi, lưu tạm trước nha |
| 10 | Hết phiên đăng nhập (302/403) | Kiểm tra Mã Service Token | Hết phiên rồi, mở IceElse đăng nhập lại nha |
| 11 | Sai mã (401) | Sai mã bí mật cá nhân | Mã kết nối chưa khớp, dán lại nha |
| 12 | Hàng chờ gửi đầy (500 mục) | Giới hạn hàng chờ offline 500 mục | Từ chờ gửi nhiều quá, mở mạng giúp mình nha |
| 13 | Tên khu | Hộp thư chờ (Inbox) | Hộp chờ |
| 14 | Van 15 từ/ngày | ≤ 15 thẻ mới/ngày | Hôm nay nhận thêm 9 từ nữa |
| 15 | Hết lượt nhận | — | Hôm nay đủ 15 từ rồi, mai nhận tiếp nha |
| 16 | Nút ôn | Ôn ngay · N thẻ đến hạn | Ôn ngay · 12 thẻ |
| 17 | Bốn nút chấm | Chưa nhớ · Khó nhớ · Đã nhớ · Rất dễ | Chưa nhớ · Hơi khó · Nhớ rồi · Dễ ợt |
| 18 | Bỏ qua từ đã biết | Đã thuộc · Bỏ qua | Biết rồi, bỏ qua |
| 19 | Từ quên ≥ 3 lần | Giải cứu Leech · Rescue Sheet | Từ này cứng đầu ghê (tiêu đề) · Thêm mẹo nhớ (nút) |
| 20 | Vẽ ảnh | Vẽ ảnh liên tưởng (15/15) | Vẽ ảnh gợi nhớ · còn 15 lượt |
| 21 | Hết lượt vẽ | Đã dùng hết lượt vẽ ảnh hôm nay (đặt lại 7:00 sáng) — bạn vẫn chọn được ảnh thật hoặc dán Ctrl+V | Hết lượt vẽ hôm nay rồi, dán ảnh vô cũng được nha |
| 22 | Giọng tổng hợp | Giọng máy dự phòng | Giọng máy đọc tạm |
| 23 | Hộp chờ trống | Dịch & Lưu từ đầu tiên | Chưa có từ nào hết trơn. Tra thử một từ nha |
| 24 | Ôn xong | lời khen gọn | Xong hết rồi đó ✨ |

Từ kỹ thuật và chữ thay thế dùng thống nhất: API/quota → "lượt"; D1/R2/sync → không nhắc, chỉ nói "gửi", "lưu"; Leech → "từ cứng đầu"; FSRS/stability → "lịch ôn", "từ vững"; Concreteness → không hiện; Service Token → "mã kết nối"; Inbox → "Hộp chờ"; Cloze → "Điền chỗ trống"; Micro-Output → "Viết một câu".

Tên 6 chế độ Phòng tập: Nghe rảnh tay · Phản xạ 60 giây · Ghép cụm từ · Đấu cặp gần nghĩa · Biến hình họ từ · Ghép từ viết đoạn.

## 5. Tóm tắt các chỗ đề nghị đổi spec

| Chỗ trong spec | Hiện ghi | Đề nghị |
|---|---|---|
| §5 hàng 3 | Thanh phụ "Đang phân tích…" rồi cập nhật pha 2 | Ô NGHĨA cố định 44 px; pha 2 xác nhận hoặc đổi chữ tại chỗ; thẻ thu gọn cao cố định 284 px |
| §4.1-B hành vi `matched_context` | Huy hiệu "Đúng ngữ cảnh câu này" | Vạch trái 3 px `--color-vocab` + nhãn ngắn "Hợp câu" |
| §4.4 mục 1 | Hai nút `Lưu Hộp thư` và `Lưu & Học ngay` ngang hàng | 1 nút chính `Lưu lại`; `Học luôn` là nút chữ |
| §4.4 mục 1 | Chưa có bảng phím trong thẻ | Thêm `↑↓ Space Enter A Esc`, `Alt+Q` bật/tắt, quy tắc `Alt+S` khi pha 2 chưa về |
| §4.1-C | `ipaUs` "to, rõ" | IPA 15 px; từ chính 22 px (thẻ) / 36 px (mặt trước thẻ ôn) |
| §4.2 tầng 2 | 4 nút chấm, không nói thứ bậc thị giác | Chỉ `Nhớ rồi` nền đặc; `Chưa nhớ` viền đỏ; 2 nút còn lại viền thường; không âm đúng/sai |
| §4.2 lớp 2, §4.3 | "Phòng Tập Chuyên Sâu", 10 phương pháp | "Phòng tập": 1 gợi ý theo dữ liệu + 6 hàng theo 3 mục đích; chế độ chưa mở vẫn hiện kèm điều kiện |
| §5 hàng 1, §4.2 tầng 0 | Van 15 từ/ngày chạy ngầm | Hiện dòng "Hôm nay nhận thêm N từ nữa"; hàng "Để sau" cho từ quá 30 ngày |
| §4.4 (font) | Không nói | Thẻ tiện ích dùng font hệ thống, không tải font app vào trang lạ |
