# 00 · TỔNG HỢP & KIỂM CHẤT LƯỢNG RESEARCH (lead Claude Opus 5.5, 28/11/2026)

> Bang yêu cầu: "research xong kiểm tra chất lượng research, chấm đa hướng thêm lần nữa". File này kiểm 5 file research + kênh GitHub/design do lead tự chạy, ghi mâu thuẫn và cách chốt, ghi lỗ hổng còn mở. Kết quả chấm đa hướng vòng 2 nằm ở `../01-SPEC-SKIN-STUDIO.md` §4.

## 1. Bảng kiểm từng file

| File | Kích thước | Nguồn có link | Nhãn độ tin cậy | Điểm mạnh | Điểm yếu | Đạt? |
|---|---:|---:|---|---|---|---|
| `01-GAME-FEEL-VA-GAME-UI.md` | 61 KB | 54 | [P]/[S]/[Đ] | 20 nguyên tắc có số đo (hitstop, shake trauma², 100 ms, ±45/−125 ms A/V); nghiên cứu Kao 2020 N=3018 "juice cực đại = không juice"; bảng thư viện có kích thước; Juice Budget 13 sự kiện | 11/19 dòng game ghi "Quan sát" (không có nguồn văn bản); số gốc của talk Nijman/Jonasson chỉ qua tóm tắt; Awwwards SOTY 2025 chưa xác minh | **Đạt** |
| `02-PHONK.md` | 67 KB | ~45 | [XM]/[SL] | Đọc **code thật** `bgmEngine.ts` → phát hiện iOS không phân tích được BGM → kiến trúc beat-grid tĩnh; kiểm font qua 2 API (Bebas Neue không có VI); bảng màu tự tính tương phản; Amanote/osu!/Beatstar → judgement theo chất lượng câu trả lời | Không đọc trực tiếp Reddit (kênh MXH thứ cấp); Neon White/Ultrakill thiếu nguồn; license 8 bài phonk hiện có chưa rõ | **Đạt** |
| `03-PAPER-VA-LOFI.md` | 68 KB | 62 | [XM]/[NG]/[ĐX] | Kiểm subset ~200 họ font (Courier Prime, Caveat không có VI); phiếu IELTS thật + quy định bút bi 05/2025; Freesound ID cụ thể; license nhạc lofi (Chillhop/Lofi Girl **không** cho app); kiến trúc cảnh lofi 6 lớp có ngân sách | Freesound 429 → thiếu file mưa/quán/phím cơ/chuông gió/tẩy; OpenGameArt 403; số hiệu năng iPhone là đề xuất | **Đạt** |
| `04-SKIN-THU-4-RETRO.md` | ~70 KB | 20 (+ registry đo trực tiếp) | [P]/[S]/[Đ] | Bảng chấm 6 ứng viên có trọng số; Sweetie 16 tự tính tương phản; xác minh font pixel VI (VT323/Tiny5/Handjet/Ark/Fusion ✅; Pixelify/Silkscreen/Press Start 2P ❌); ZzFX tham số đọc từ mã nguồn; kích thước thư viện đo qua registry; bẫy NFC + `Intl.Segmenter` cho typewriter tiếng Việt | Số nguồn ít nhất (20); chưa test glyph trên file font thật; `border-image` pixelated trên Safari chưa test | **Đạt** (bù bằng test ở GS0/Taste Gate) |
| `05-CARD-FEEL-BALATRO.md` | 57 KB | ~70 | [n] | **Đọc mã nguồn `mixandjam/Balatro-Feel` (MIT)** lấy tham số thật; kiến trúc tách lớp thẻ; bẫy lật 3D Safari (WebKit 249952); Card Feel Kit 15 hành vi có RM/Calm; ánh xạ chip×mult sang học | Cult of the Lamb/Monster Train/Hand of Fate là "quan sát"; chưa đo FPS iPhone | **Đạt** |
| Kênh GitHub (lead) | — | 18 truy vấn repo | — | NES.css 21.9k★ MIT · 98.css 11.6k★ MIT · RPGUI 965★ · ZzFX 816★ MIT · jsfxr 282★ Unlicense · **mixandjam/Balatro-Feel 740★ MIT** · kaplay 1.9k★ · canvas-confetti 12.9k★ ISC · audiosprite 710★ · magenta/lofi-player 681★ · dvx/lofi 1.3k★ · dotlottie-web 964★ · rive-runtime 1.3k★ · WICG/view-transitions | `gh search issues` bị **rate-limit 403** sau ~20 truy vấn → bẫy nền tảng lấy từ WebKit/Bugzilla do các agent đọc trực tiếp | Đạt một phần |
| Kênh design | — | — | — | `frontend-design` (anti-slop, Chanel), `tuoi-teen` (giọng chữ ngắn, 0 jargon) áp vào §10 mỗi skin | `mobbin` chỉ có ở Antigravity → giao peer soi | Đạt |

**Kết luận chất lượng:** 5/5 file đạt. Tổng ~250 nguồn có link, mọi số liệu quan trọng có nhãn độ tin cậy. **Kênh yếu nhất là mạng xã hội** (Reddit/TikTok không đọc trực tiếp được; dùng nguồn thứ cấp). Bù: (1) Taste Gate bắt buộc Bang duyệt prototype trước khi tích hợp; (2) peer Antigravity soi `mobbin`.

## 2. Mâu thuẫn giữa các file và cách chốt (lead)

| # | Mâu thuẫn | File | Chốt | Lý do |
|---|---|---|---|---|
| M1 | Paper "0 juice trong lúc làm bài" vs Bang muốn mọi skin có game feel | R1 E5/F2 vs yêu cầu | **"Juice bằng mực"** khi luyện (tô chì, tick đỏ, ◎, hanamaru); **chỉ `examLock` (X1/timed) mới im tới lúc nộp** | Giữ "thi thật" mà vẫn sướng tay |
| M2 | Thưởng tốc độ: Pixel "CRIT! nếu < 3 s", Paper Mario "Nice/Great/Excellent theo thời điểm" vs Phonk "không thưởng tốc độ" | R4 G vs R2 B2 | **Không skin nào thưởng tốc độ.** CRITICAL!/PERFECT = đúng lần đầu không gợi ý | Tránh khuyến khích đoán bừa trong app học |
| M3 | Âm "đúng" random pitch ±1.5% vs giữ cố định | R1 E4 vs R5 §4.4 | **Cố định** (pitch mang thông tin combo, thang ngũ cung); random chỉ cho âm nền tương tác | Âm thông tin phải nhận ra được |
| M4 | Giảm juice theo thời gian (−10%/10 phút) vs theo số câu (sau 20 đúng → 70%) | R1 E1 vs R5 §4.4 | **Theo số câu** (G10) | Test được bằng Vitest, không phụ thuộc đồng hồ |
| M5 | Shake rank S/SS ≈ ±5 px vs trần 4 px | R1 F1 vs R2 G, R5 | **Trần 4 px, 250 ms, cooldown 20 s** (G5) | Nghiêm hơn = an toàn vestibular |
| M6 | BGM khi đọc: tắt hẳn vs −12 dB "vào hầm" | R1 E5 vs R2 F | Listening/Speaking: **dừng** (ducking sẵn có). Reading/Writing: **−12 dB** mặc định, người dùng chọn "tắt hẳn khi đọc" | Giữ D-AT-04 + cho Phonk vẫn có không khí |
| M7 | iOS haptic bằng hack `<input switch>` | R1 D | **Không dùng hack**; chỉ `navigator.vibrate` trên Android | Dễ vỡ theo bản iOS; juice không phụ thuộc haptic |
| M8 | Lofi mặc định đêm tối vs v2.1 sáng | R3 A.2 | **Theo giờ** (ngày trước 17h), người dùng ép được | Chống buồn ngủ + giữ chất đêm mưa |
| M9 | Card Feel Kit dùng spring vs Pixel cấm spring | R5 vs R4 B.1 | Pixel ghi đè `steps` + `quantizePx/Deg` | Spring tạo vị trí lẻ → nhoè pixel |
| M10 | Màu sai: đỏ (Card Kit RM) vs hổ phách (Phonk) vs đỏ cùng mực (Paper) | R5/R2/R3 | Màu sai là **token theo skin** (`--color-judge-miss`) | Mỗi skin có ngữ nghĩa riêng |
| M11 | Rive cho mascot (Duolingo/Brilliant) | R1 D | **Hoãn** (222 KB brotli, vượt ngân sách); mascot dùng sprite/CSS | Ngân sách PWA còn ~145 KiB |
| M12 | Nền swirl Balatro ở Hub | R5 §8 | **Tự viết CSS nhẹ** (gradient xoay chậm), chỉ Hub Phonk/Pixel, tắt khi `light`/`off`; **không** port shader (CC BY-NC-SA) | License + hiệu năng |

## 3. Lỗ hổng còn mở → giao cho chặng nào

| # | Lỗ hổng | Giao cho | Cổng |
|---|---|---|---|
| H1 | License 8 bài `phonk-*` + 7 `lofi-*` hiện có chưa rõ | `r-s1-asset` | GS1: thiếu nguồn → loại bài |
| H2 | SFX chưa chọn: mưa, quán, phím cơ êm, chuông gió, marimba, tẩy, xé giấy, kẹp giấy | `r-s1-asset` | GS1 |
| H3 | OpenGameArt "Animated Lofi BG" license (403) | `r-s1-asset` (mở tay) | GS1 |
| H4 | Glyph tiếng Việt trên file font thật (Ark Pixel subset, Tiny5, VT323, Handjet, Dela Gothic One, Grenze Gotisch, Patrick Hand, Cousine) | Peer-R1 ghi Ark/Fusion 12px chỉ 1/256 ở `U+1E00–1EFF` → **lead xác minh lại nguồn gốc: SAI**, thực tế **256/256 (100%)** cho cả Ark và Fusion 12px proportional (bản 2026.11.10); rủi ro thật là Latin Ext-B 127/208 (Ơ/Ư) → kiểm `cmap` bằng `fontTools` ở GS1, thiếu thì dialog Pixel dùng Handjet. `Tiny5` lấy bản v2.0+ kiểm bằng `TTFont` <!-- lead-R1 --> | GS0 + GS1 |
| H5 | `border-image` + `image-rendering: pixelated` trên iPhone Safari | Taste Gate Pixel | TG-Pixel |
| H6 | Độ trễ chạm→tiếng, FPS thật trên iPhone (không có số đo) | `r-s5-perf` + Bang quay slow-motion | GS5 |
| H7 | Beat-grid 8 bài phonk (BPM/offset/key/sections) | `r-s1-asset` (script Python) | GS1: nghe kiểm metronome |
| H8 | Kênh MXH yếu | **ĐÃ BỔ SUNG BỞI PEER-R1:** Reddit `r/duolingo` + `r/habitica` (người học ghét animation/đi bộ map chặn chuyển câu nhanh), `r/MagicTiles3` + `r/rhythmgames` (quantize tiếng chạm trên Bluetooth 150–250ms gây cảm giác trễ tay → tách L1 `0ms` khỏi đuôi nhạc), `r/CozyGamers` (*Spirit City* thắng *Virtual Cottage* nhờ mở khoá đồ decor + bật/tắt gọn bàn) + Taste Gate <!-- peer-R1 --> | Peer R1 |
| H9 | Awwwards SOTY 2025 chưa xác minh | không chặn (chỉ tham khảo) | — |

## 4. Những phát hiện làm đổi thiết kế (so với v2.1)

1. **"Theme = đổi màu" là nguyên nhân gốc** của cảm giác AI → kiến trúc 8 lớp (`02-KIEN-TRUC` §1).
2. **Phản hồi đang rải 230+ lời gọi trong game** → Juice Bus + codemod là điều kiện cần.
3. **Judgement theo chất lượng** (PERFECT/GREAT/GOOD/NEAR/MISS) lấy từ rhythm game nhưng không bắt nhịp → combo/rank/màn kết quả có nghĩa trong app học.
4. **Tham số thẻ thật từ mã nguồn Balatro-Feel** thay vì đoán.
5. **iOS không phân tích được BGM** → beat-grid tĩnh (0 CPU).
6. **Font**: 3 font "kinh điển" của mỗi phong cách (Bebas Neue, Courier Prime/Caveat, Press Start 2P/Pixelify) đều **không có tiếng Việt** → bảng font đã xác minh là bắt buộc.
7. **License nhạc lofi nổi tiếng không dùng được trong app** → HoliznaCC0/Pixabay/tự sáng tác.
8. **Juice cực đại tệ ngang không juice** (Kao 2020) → Governor có trần và giảm dần.
9. **Lần trước hỏng ở thẩm mỹ, không ở code** → Taste Gate (prototype → Bang duyệt) trước khi tích hợp.
