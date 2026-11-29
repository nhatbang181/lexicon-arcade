# 25 · ART STYLE CHÍNH THỨC: "SOFT 3D PASTEL" (chốt 25/11/2026)

> **Cập nhật 29/11 (D-MAX thắng):** hệ skin `D-SK-01..11` (4 skin `standard/phonk/lofi/pixel`, Skin Engine 8 lớp) quyết màu, khối, chuyển động. "Soft 3D Pastel" giữ làm bộ icon/asset của skin `standard` và nguồn icon mode chung. Chi tiết: `23-DO-SOAT-NHAT-QUAN.md` §6.

> AD ghi `DECISIONS.md` mục D. Khi lệch với file khác về **phong cách hình**, file này thắng. Token màu, chữ, motion chi tiết: `21-UI-UX-ANIMATION-ASSET-MAX.md`.

## 1. Vì sao chọn
| Phong cách | Kho asset miễn phí | Đánh giá cho app |
|---|---|---|
| **Soft 3D: Microsoft Fluent Emoji 3D + Animated (MIT)** | Khoảng 1.500 hình **cùng một bộ, cùng nét**, có bản động (APNG); phủ vật, con vật, đồ ăn, nghề nghiệp, cảm xúc, biểu tượng (kiểm số chính xác khi tải) | **Chọn.** Rõ ở 32 px trên iPhone 3x; hợp theme tối và sáng; giấy phép thoáng; **Lexi cũng thuộc bộ này** nên nhân vật, icon và phần thưởng đồng bộ tuyệt đối; dùng được làm **hình minh hoạ từ vựng** (dual coding) |
| Pixel art | Nhiều nhất về số lượng | Loại: khó đọc ở cỡ nhỏ, lệch pastel, là phong cách legacy của V1/V2 |
| Flat vector (unDraw, Storyset…) | Nhiều nhưng mỗi bộ một kiểu | Chỉ dùng phụ cho minh hoạ lớn, **phải tô lại theo token** |
| Kenney (CC0) | Hàng chục nghìn | **Dùng cho âm thanh, hạt, texture**; không dùng cho icon/nhân vật |

## 2. Luật phong cách
1. **Một ngôn ngữ hình:** icon nội dung, huy hiệu, phần thưởng, Lexi, sticker, hình từ vựng = Fluent 3D. Cùng góc nhìn, cùng ánh sáng; không trộn với Flat/High-contrast của chính Fluent.
2. **Minh hoạ lớn (hero, empty, Band Gate):** **ghép từ hình Fluent 3D** trên nền pastel, có bóng mềm. Chỉ dùng flat vector khi không ghép được, và phải tô lại màu đúng token.
3. **Khung UI:**
   - component tự làm: bo góc 14–22 px, nền pastel, viền mờ, bóng mềm 2 lớp, highlight trên đỉnh thẻ;
   - **không** dùng glassmorphism nặng sau vùng chữ học.
4. **Glyph hệ thống** (back, close, settings…): lucide nét tròn, độ dày đồng nhất, chỉ đơn sắc theo token. **Không** đặt cạnh icon 3D trong cùng một nhóm nội dung.
5. **Bảng màu:**
   - pastel chính: hồng đào, bạc hà, lavender, vàng bơ, xanh trời;
   - mỗi kỹ năng 1 màu (giữ token kỹ năng của plan cũ, phiên bản pastel cho nền và bản đậm cho chữ/viền, đạt AA);
   - đúng = bạc hà, sai = đào nhạt (không đỏ gắt), gần đúng = vàng bơ.
6. **Âm thanh:**
   - tông mềm: marimba, kalimba, chuông nhỏ, bong bóng, gỗ;
   - cao độ tăng theo combo;
   - nguồn Kenney (CC0) + ZzFX (tự tạo) + Freesound CC0/CC BY.
7. **Hạt/VFX:** texture trắng tô màu bằng code (Kenney): sao, tim, cánh hoa, bong bóng. Hình dạng mềm, không tia lửa gắt.
8. **Chuyển động "satisfying":** snap đúng vị trí, spring vượt nhẹ ≤ 6%, không rung mạnh. Giữ luật bậc E0–E3 và hạ cấp khi lag của plan cũ.
9. **Cấm:** pixel art mới; rip asset thương mại; Sanrio/Hello Kitty (chỉ lấy cảm hứng "kawaii pastel"); AI vẽ nhân vật; hình có watermark.

## 3. Hình từ vựng (mới, phục vụ dual coding)
- Từ cụ thể (danh từ vật thể, con vật, nghề, phương tiện, đồ ăn) có emoji Fluent tương ứng → gắn `image: fluent:<tên>` trong lexicon v2 (NC1-B). Hiện trên thẻ V1 và Vườn input; **không** hiện trong vùng chữ bài đọc.
- Từ trừu tượng: không gắn hình (tránh hình sai nghĩa).
- Ước tính: 600–1.000 từ có hình phù hợp (kiểm khi map).
