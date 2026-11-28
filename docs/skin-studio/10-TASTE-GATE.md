# 10 · TASTE GATE — Prototype trước, Bang duyệt, rồi mới tích hợp

> Lý do tồn tại: Atmosphere v2.1 qua hết cổng kỹ thuật GA0–GA3 nhưng Bang vẫn chê "quá AI, không giống game". Cổng kỹ thuật không đo thẩm mỹ. File này là cổng thẩm mỹ.

## 1. Prototype gồm gì (mỗi skin)
**Sandbox trong repo, chỉ có ở DEV** (lead chốt sau peer-R1, hướng H2c — chống lệch "đẹp trên prototype, xấu khi vào app"): route `#/dev/skin-sandbox/:skin` đăng ký theo đúng mẫu X6 ở `src/app/routes.tsx:63-71` (`import.meta.env.DEV ? lazy(...) : null`, bản build không chứa). Sandbox dùng **chính** `src/design/tokens.css` + `src/skins/<id>/skin.css` + font/asset thật; chuyển động demo viết bằng WAAPI thuần trong `src/skins/<id>/sandbox/**` (không phụ thuộc Juice Bus/Card Kit chưa xây). **Cấu trúc DOM + `data-ui` của sandbox là hợp đồng**: slot React ở Chặng 5/6 phải giữ đúng cây này. Một trang, chuyển giữa **7 khung** bằng phím 1–7 hoặc thanh nhỏ dưới đáy (ẩn khi quay video): <!-- lead-R1 -->

| # | Khung | Phải thấy |
|---|---|---|
| 1 | Hôm nay | 1 nhiệm vụ chính (1 CTA) + 2 phụ, HUD skin |
| 2 | Sảnh | bố cục riêng của skin (mục lục / tracklist / kệ sách / world map) với 6 khu, đủ 18 chế độ tên thật từ `src/games/registry` + vị trí bản địa cho **4 Cổng Band Gate**, **Bộ Bùa Học Tập**, **Sổ từ** và nhãn **Ngược** (giữ đúng 1 CTA chính) <!-- peer-R1 --> |
| 3 | Chọn chế độ | ModeIntro của skin |
| 4 | Câu hỏi trắc nghiệm & nhập từ (V1/R1) | thanh HUD 56px trên đầu (`cardTop ≤ 80px` ở `375×667`) + 4 thẻ đáp án (có ít nhất 1 câu đáp án dài 3 dòng ~160 ký tự + trạng thái `AnswerInput` để kiểm không vỡ bố cục thật): idle → hover/touch-tilt → select → **perfect** → câu kế → **miss** + reveal → combo 3 → combo 5 → combo 10 (tự chạy kịch bản khi bấm phím `P`) <!-- peer-R1 --> |
| 5 | Đọc dài (R1) | calm zone: đoạn ~350 từ, highlight, không chuyển động |
| 6 | Kết quả | toàn bộ trình tự kết quả + rank S (và nút xem rank C) |
| 7 | SkinPicker | 4 thẻ skin (3 thẻ kia để xám "đang làm") |

- Dùng **font thật, màu thật (hex `03..06` §2), âm thật** (SFX + BGM nếu skin có), tham số chuyển động `02` §4 + skin §4/§6.
- Không cần dữ liệu thật; khung sandbox là 1 component React mỏng chỉ render DOM tĩnh + gọi script demo WAAPI. Cấm thư viện ngoài (trừ ZzFX cho Pixel). File `skin.css` viết ở đây **là file thật** sẽ ship. <!-- lead-R1 -->
- Mỗi khung 3 kích thước kiểm (**390×844**, **375×667** cho fold, và **1280×800**). <!-- peer-R1 -->

## 2. Đầu ra nộp cổng
- `video-390.mp4` + `video-1280.mp4`, mỗi cái ≤ 15 s, **có tiếng thật** — lưu ý Playwright `recordVideo` chỉ xuất `.webm` câm (0 audio), nên script quay phải thu luồng âm WebAudio/BGM trong trang qua `AudioContext.createMediaStreamDestination()` + `MediaRecorder` thành `.webm` âm thanh rồi ghép với video của Playwright bằng `ffmpeg -c:v libx264 -c:a aac -movflags +faststart` (port 4480) — đi lần lượt khung 2 → 4 (kịch bản P) → 6 → 7. <!-- peer-R1 -->
- 14 ảnh PNG (7 khung × 2 khổ 390 & 1280) + 1 ảnh `fold-375x667.png` ở khung 4, kèm `parity-spec.json` ghi computed style của 5 móc `[data-ui]` (`hud, hub-item, choice, btn-primary, result`). <!-- peer-R1 -->
- `bao-cao/TASTE-GATE-<skin>.md`: bảng rubric §3 của 2 reviewer (mỗi người 1 file riêng `REVIEW-TG-<skin>-<A|B>.md`), danh sách đã sửa, **dòng cuối do Bang ghi**: `Bang DUYỆT <ngày>` hoặc `Bang GÓP Ý: …`.
- Tối đa **2 vòng góp ý**; vòng 3 vẫn chưa duyệt → nhạc trưởng trình Bang 2 phương án khác hẳn (không sửa vụn).

## 3. Rubric (10 điểm; đạt ≥ 8.5 với cả 2 reviewer, và 0 mục "slop")

| Trục | Điểm | Câu hỏi chấm (có/không + bằng chứng khung #) |
|---|---:|---|
| Bản sắc | 2.0 | Che logo đi vẫn đoán đúng skin? Hub khác hẳn 3 skin kia? Có đúng **1 điểm nhớ** (§1 mỗi skin) và nó mạnh nhất? |
| Game feel | 2.5 | Tap có phản hồi khung đầu? Perfect/miss khác rõ về cường độ? Combo leo thang có trần? Kết quả có khoảnh khắc "đã"? Nghe âm thấy "nhạc cụ" chứ không "beep"? |
| Card feel | 1.5 | Thẻ có idle/tilt/select/deal/fly-out đúng tham số? Không giật, không nhoè (Pixel), lật không lộ mặt sau? |
| Đọc được | 1.5 | Khung 5 tĩnh hoàn toàn? Chữ Việt đúng font, không dấu "rơi"? Tương phản đạt? |
| Chống slop | 1.5 | 0 dấu hiệu AI theo `frontend-design` (card grid đều, eyebrow in hoa, gradient wash, `→` mọi nút) + 5 kiểm slop ảnh `07` §5 |
| Tiết chế | 1.0 | Không quá tay (Kao 2020): sự kiện lặp ≤ 3 kênh; không flash > 3/s; không đỏ bão hoà; có thể học 45 phút? |

**Mục "slop" (bất kỳ 1 cái → trượt dù điểm cao):** chữ giả trong ảnh; skin trông như skin khác đổi màu; lưới card bo đều ở Hub; ảnh nhiều phong cách lẫn lộn; font rơi sang font hệ thống.

**So sánh cạnh tham chiếu (bắt buộc):** reviewer đặt ảnh khung 4/6 cạnh 2 ảnh tham chiếu của skin (Paper: phiếu IELTS + Papers, Please; Phonk: Persona 5 + Magic Tiles 3; Lofi: Lofi Girl + Coffee Talk; Pixel: Pokémon Gen 3 + Stardew) và ghi 1 câu "kém hơn tham chiếu ở đâu".

## 4. Parity sau tích hợp (GS5/GS6)
1. **Cổng đo tự động `npm run qa:skin-parity`:** mở app thật ở 390×844 & 375×667, đo computed style trên 5 móc `[data-ui]` (`hud, hub-item, choice, btn-primary, result`) so với `parity-spec.json` của prototype đã duyệt (`fontFamily`, `borderRadius`, `borderWidth`, `boxShadow`, `backgroundColor`, `color`, `cardTop ≤ 80px`) → lệch token hoặc vỡ fold = FAIL ngay trước khi gọi reviewer.
2. **Reviewer thẩm mỹ:** so ảnh app thật (`npm run shots`) với ảnh prototype đã duyệt, cùng khung/khổ. Chấm lại rubric; **giảm > 1 điểm ở bất kỳ trục nào** → CHẶN, fixer sửa tới khi khớp. <!-- peer-R1 -->

## 5. Checklist iPhone thật (Bang làm ở GS7, ~15 phút)
1. Mở PWA, đổi lần lượt 4 skin trong SkinPicker — có giật khi đổi không?
2. Mỗi skin: làm 10 câu V1 (cố tình sai 3, combo ≥ 5) — tap có "ăn" ngay? âm có trễ rõ không?
3. Mỗi skin: mở 1 bài R1 dài, cuộn — có gì nhúc nhích làm khó đọc không?
4. Phonk với tai nghe Bluetooth: tem có lệch nhịp khó chịu không? chỉnh "Nhịp hình ảnh" có sửa được không?
5. Lofi để yên 5 phút trên Hub: máy có ấm lên rõ không?
6. Bật Low Power Mode: còn đẹp không?
7. Bật Giảm chuyển động (iOS): app tự sang "Nhẹ"?
8. Gạt nút im lặng: vẫn hiểu đúng/sai bằng hình?
Ghi kết quả vào `bao-cao/IPHONE-CHECK.md` (Có/Không + 1 dòng).
