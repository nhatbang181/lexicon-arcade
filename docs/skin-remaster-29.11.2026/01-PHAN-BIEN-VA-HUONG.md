# 01 · Phản biện ý gốc & chọn hướng — Skin Remaster 29.11.2026

Tầng: **L** — vì đây là redesign thẩm mỹ các skin, > 10 file, thay asset, đổi rubric cổng, khó đảo ngược.

> **Cập nhật cuối ngày 29/11 (Bang):** *"bỏ cái phonk đi, giữ lại mấy cái kia, nâng cấp lên level max"* → phạm vi còn **3 skin: Paper, Lofi, Pixel**, mỗi skin có mục "NÂNG CẤP MAX" trong `04..06`. Phonk: xem `03-GO-PHONK.md`; bản thiết kế Phonk v3 lưu ở `luu-tru-phonk/`. Các dòng nói về Phonk bên dưới giữ lại làm lịch sử lập luận.

## 1. Ý gốc của Bang (nguyên văn rút gọn)
1. UI/UX, animation, asset, SFX, VFX "chưa ổn lắm" (hoặc ổn nhưng chưa kiểm).
2. Phonk phải có vibe như ảnh/link mẫu (Heavenly Jumpstyle, Most Viral Phonk, Luz Roja slowed, Japanese Phonk collage) — bản hiện tại "không phải".
3. Brainstorm lại cả 3 skin kia cho đẹp, chất lượng; Paper = **giống giấy thật**.
4. Web phải mượt, tối ưu.
5. Tải hết SFX/asset/UI/animation/VFX về được, dùng cá nhân.
6. Lên plan cực chi tiết vào 1 thư mục mới, ghi ngày 29.11.2026.

## 2. Bảng phản biện (§3 skill brainstorm)

| Điểm trong ý gốc | Vấn đề | Bằng chứng | Hậu quả nếu làm nguyên văn | Đề xuất |
|---|---|---|---|---|
| "Phonk vibe như link" | Ảnh mẫu dùng **nhân vật anime có sẵn** (fan-art Miku, Rias…) và **bài hát có bản quyền** | `tham-chieu/phonk-ref-3-luz-roja-slowed.png`, `-4-` (Miku); Heavenly Jumpstyle phát hành trên Apple Music | Dùng nguyên ảnh/nhạc: rủi ro bản quyền ngay cả khi app private (R2 vẫn là phân phối lên cloud); reviewer chấm "chữ giả/ảnh lẫn phong cách" nếu ghép ảnh lượm | **Nhân vật gốc (OC)** sinh AI theo 1 bộ thiết kế nhân vật cố định + **thư mục "của riêng Bang"** để Bang tự thả ảnh/nhạc mình có quyền dùng; app ưu tiên đọc thư mục đó nếu có |
| "Tải hết về, dùng cá nhân" | Nhiều nguồn cần đăng nhập (Freesound, Sonniss, itch.io) hoặc cấm phân phối file rời; tải YouTube vi phạm điều khoản + bản quyền | `nghien-cuu` §1.2–1.3 | Script tải tự động sẽ hỏng ở trang đăng nhập | Script tải tự động cho nguồn mở (Kenney, OGA, ambientCG, link trực tiếp); **danh sách "Bang tải tay"** có link + tên file đích cho nguồn cần đăng nhập. **Cập nhật 29/11 theo Bang:** mở rộng tối đa nguồn (mọi license miễn phí, kể cả NC/SA/"personal use", Samplefocus, Chillhop free…) — `07` §0; chỉ còn không tự rip YouTube/Spotify và không lấy fan-art nhân vật có sẵn (Bang tự thả vào thư mục riêng) |
| Chrome lỏng + glow + blur như ảnh mẫu | Hiệu ứng thật (SVG filter, `filter: blur/drop-shadow`, `backdrop-filter`, animate `background-position`) **bị cấm** vì giật iOS | `08-LUAT` INV-SK-12, AP-10, BA-SK-08; WebKit bug 236358 | Làm "đúng vibe" bằng CSS live → rớt `skin-perf` (`over33Pct ≤ 5%`), Safari giật | **Nướng sẵn offline** (Python): chữ chrome, glow, nền mờ, thớ giấy, ánh sáng → ảnh tĩnh AVIF/WebP; lúc chạy chỉ `transform`/`opacity` |
| Paper "giống giấy thật" | Ảnh giấy chụp thật trải toàn màn = file lớn; `mix-blend-mode: multiply` để phủ thớ giấy lên màu bị cấm | INV-SK-12; ngân sách Paper ảnh ≤ 150 KB (`07` §7) | Dùng ảnh 1920px full → vượt ngân sách, LCP chậm; dùng blend → đỏ `qa:skin-contract` | Tile thớ giấy 512px **đã nướng sẵn màu** (không cần blend), bóng tiếp xúc 9-slice PNG, ánh sáng bằng `radial-gradient` tĩnh |
| "Làm lại cả 3 skin kia" | Paper vừa qua Taste Gate 9.33; làm lại hết = mất công cũ | `TASTE-GATE` Paper 2 reviewer 9.45 / 9.20 | Lặp vô ích phần đã tốt (bố cục OMR, con dấu, mực đỏ) | Paper: **giữ bố cục + ngữ pháp sự kiện**, chỉ thay **vật liệu + âm thanh**. Phonk: **làm lại hướng nghệ thuật** (giữ engine beat). Lofi, Pixel: làm mới vì gần như chưa có |
| "Animation, VFX đẹp hơn" | Thêm hiệu ứng dễ vi phạm luật Tiết chế & Calm Zone | rubric `10` §3 trục Tiết chế; INV-SK-07 | Học 45 phút mỏi mắt; Calm Zone bị hạt chồng | Mỗi skin đúng **1 điểm nhớ** mạnh nhất; VFX mới chỉ ở vỏ + sự kiện; Calm Zone giữ 0 animation |
| Rubric reviewer cũ cho 9.40 mà Bang thấy "không phải" | Rubric không so với **ảnh tham chiếu của Bang**, chỉ so với Persona 5 / Magic Tiles | `10-TASTE-GATE` §3 "So sánh cạnh tham chiếu" | Lặp lại: qua cổng nhưng Bang chê | Rubric v3: bắt buộc đặt ảnh app cạnh **ảnh tham chiếu Bang gửi** + câu hỏi "Bang có nhận ra vibe trong 3 giây không?" (trục Bản sắc) |
| "Cứ làm all xong" (chế độ chạy) vs làm lại thẩm mỹ | Nếu art direction sai từ đầu, làm hết 4 skin rồi mới chấm = sai 4 lần | Bài học Atmosphere v2.1 + Phonk v2 | Mất cả đợt | Giữ chạy liền mạch, **nhưng** chèn 1 điểm dừng rất nhẹ: Bang xem **1 trang moodboard + 3 bìa Phonk + 1 tờ giấy Paper** (≤ 5 phút) trước khi sản xuất hàng loạt asset (xem `10-PLAN` Đợt 2 cổng `GA-ART`) |

## 3. Các hướng tổng thể (§4 skill brainstorm)

Trục: **G** giá trị cho Bang ×3 · **U** UI/UX mobile 375/390 ×2 · **K** kiến trúc/dữ liệu ×2 · **H** hiệu năng/offline/bảo trì ×1 · **R** rủi ro (5 = ít) ×2. Tối đa 50.

| Hướng | Mô tả 1 câu | G | U | K | H | R | Tổng |
|---|---|---|---|---|---|---|---|
| **A. Giữ engine, thay "nguyên liệu"** | Giữ nguyên Skin Engine 8 lớp + Juice Bus + Beat Clock + cổng; làm lại **art direction + asset thật (ảnh AI có kiểm slop, foley thật, nhạc đúng thể loại) + hiệu ứng nướng sẵn** cho 4 skin | 5 | 4 | 5 | 5 | 4 | **45** |
| B. Chỉ chỉnh CSS/token | Giữ asset tổng hợp, chỉnh màu/font/bố cục cho giống ảnh mẫu | 2 | 3 | 5 | 5 | 5 | 34 |
| C. Lớp render WebGL (PixiJS/three) cho skin | Chrome lỏng, glow, mưa, giấy bằng shader sống | 5 | 3 | 2 | 1 | 1 | 30 |
| D. Rive cho nhân vật + vỏ | Nhân vật anime/mèo/NPC chuyển động bằng file .riv, runtime WASM nạp lười | 4 | 4 | 3 | 3 | 2 | 33 |

Chi tiết chấm:
- C thua H/R: shader sống trên iPhone tốn pin, vượt ngân sách JS 30 KB/skin, phá `skin-perf` Hub rảnh 0 rAF; Calm Zone phải tắt canvas riêng.
- D: đẹp cho nhân vật nhưng Rive editor là công cụ tay, model không tạo .riv được → phụ thuộc người vẽ; 78 KB WASM.
- B: rẻ nhưng không sửa đúng gốc lỗi (H1, H2, H7).

- **Chốt:** **Hướng A**, lai một chút D ở dạng rẻ: nhân vật chuyển động bằng **sprite sheet WebP 2–6 khung** (thở, nháy mắt, lật trang) thay vì Rive — vì A thắng ở G và K mà không mất H.
- **Điều làm tôi đổi ý:** nếu test iPhone cho thấy sprite sheet nhân vật > 6 khung bị nặng/xấu, hoặc Bang muốn nhân vật **nói chuyện, phản ứng nhiều trạng thái** (> 8 trạng thái), thì D (Rive nạp lười chỉ ở Lofi/Phonk) thắng.

## 4. Chốt hướng nghệ thuật từng skin (chi tiết ở `03..06`)

| Skin | v2 (đang có) | v3 (remaster) | Điểm nhớ duy nhất |
|---|---|---|---|
| Paper `standard` | Phòng thi phẳng, CSS + grain sinh | **Giấy thật**: thớ giấy scan CC0 nướng màu, bóng tiếp xúc thật, kẹp giấy/ghim ảnh thật, chì graphite scan, mực đỏ có thớ, dấu cao su scan, foley thu thật | Con dấu THUNK trên giấy thật |
| ~~Phonk `phonk`~~ | Đua xe đêm, P5, đen + chanh + đỏ | **GỠ** (Bang 29/11) — pref di trú sang `lofi`; Beat Clock chuyển sang Pixel | — |
| Lofi `lofi` | Chưa làm | **"Phòng trọ Sài Gòn mưa đêm"**: phòng anime vẽ tay, cửa sổ mưa thật (canvas), cà phê phin nhỏ giọt, mèo, đèn bàn; lớn lên theo bạn | Căn phòng phản ứng với việc học |
| Pixel `pixel` | Chưa làm | **"Phiêu lưu 16-bit"** dựng trên **1 bộ asset CC0 đồng nhất** (Ninja Adventure) thay vì ghép nhiều nguồn; bản đồ 6 vùng, hộp thoại blip | Bản đồ thế giới + hộp thoại blip |

## 5. Những gì KHÔNG đổi (giữ nguyên quyết định cũ)
- `D-SK-01..11`, Skin Engine 8 lớp, Juice Bus + Governor G1–G20, judgement theo chất lượng, Beat Clock beat-grid tĩnh, Calm Zone, `examLock`, 4 tab đáy, hash route, Dexie version, mọi `data-testid`, `qa:fold`, `ielts-vn-copy` (chữ chức năng giữ đúng bảng "Giọng riêng cho 4 Skin").
- Sửa 4 lỗi CHẶN `REVIEW-GS4.md` (độc lập thẩm mỹ) — vẫn làm trước tiên (`10-PLAN` Đợt 0).
