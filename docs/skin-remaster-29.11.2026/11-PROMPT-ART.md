# 11 · PROMPT ART — Lofi · Pixel · Paper

> Dùng với image tool của Antigravity (Gemini) hoặc Bang tự sinh. Mỗi lần sinh ghi vào `D:\English-assets\skins\<skin>\v3\PROMPTS-LOG.md`: ngày, prompt, seed/ảnh tham chiếu, ảnh chọn/bỏ + lý do. Sau khi sinh: hậu kỳ + 5 kiểm slop (`docs/skin-studio/07-ASSET-PIPELINE.md` §5).
> Luật chung mọi prompt: **no text, no letters, no numbers, no logos, no watermark, no signature**; không đưa tên nhân vật/series/hoạ sĩ có thật.

## 1. Paper — chỉ đồ vật (ưu tiên ảnh chụp/scan thật; AI chỉ là dự phòng)
```text
Top-down product photograph of a single [wooden HB pencil, half sharpened, with a few curled wood shavings | worn pink rubber eraser with rounded used corner | black binder clip | silver paperclip | 15 cm clear plastic ruler | analog wristwatch lying face down], isolated on pure white background, soft daylight from the upper left, gentle realistic contact shadow, true-to-life materials, high detail, no text, no letters, no numbers, no logos.
```
Hậu kỳ: tách nền → alpha, ép hướng sáng trên-trái (khớp "ánh phòng thi"), giảm bão hoà 10%, WebP ≤ 20 KB.

## 2. Lofi — ảnh mẹ phòng đêm (1 ảnh duy nhất, mọi biến thể inpaint từ đây)
**Bảng màu khoá (≤ 10):** `#2A2238` tường đêm · `#3A2F45` đồ tối · `#4B5D7A` kính đêm · `#FFC777` đèn bàn · `#F3E9DC` giấy · `#C98B5B` gỗ · `#6E8B5E` trầu bà · `#B8483A` mái tôn/đồ đỏ · `#9DB4C8` ánh ngoài cửa · `#1C1826` bóng sâu.
```text
Hand-painted anime background art, cozy small rented room on the third floor of a Saigon alley house at night during heavy rain. Wide shot, slightly elevated three-quarter view. Left half: a tall window with an old ornamental wrought-iron grille, glass wet with rain, beyond it a blurred narrow alley with warm motorbike light bokeh and dim balconies with hanging plants, no readable signs. Right half: a wooden study desk against a faded yellow wall, a clamp desk lamp casting warm amber light, an open squared Vietnamese school notebook, a stack of textbooks, a small aluminium phin coffee filter dripping into a glass cup, a pothos plant in a ceramic pot, a tear-off wall calendar, a ceiling fan above. A young woman with shoulder-length dark hair and a loose cardigan sits at the desk seen from behind at a three-quarter angle, wearing headphones, turning a page. A sleeping tabby cat curled on the book stack. Single warm light source from the desk lamp plus cool blue light from the window. Soft painterly lighting, gentle film grain, calm and peaceful mood, limited palette of about ten colors, generous quiet negative space on the wall for UI. No text, no letters, no logos.
```
- Khổ: sinh 16:9 (desktop) + 9:16 (mobile) **cùng seed/ảnh tham chiếu**; mobile đặt cửa sổ ở nửa trên (dải HUD 56px — BA-SK-23).
- **Inpaint biến thể** (không sinh mới): ngày mưa (đèn tắt, ánh trắng xám), chiều muộn (nắng cam xiên qua song sắt), bình minh, trăng sau mưa; 14 đồ mở khoá vẽ vào đúng chỗ trên kệ/bàn rồi tách lớp; 3 bộ mùa (Tết: câu đối **không chữ**, cành mai; Trung thu: đèn ông sao; Noel: dây đèn).
- **Model sheet nhân vật** (cho sprite): *"character turnaround sheet of the same young woman from behind, back three-quarter, side profile, hands holding a pencil, hands turning a page, stretching arms up; same outfit, flat neutral background, consistent proportions, anime style matching the room art, no text"* → vẽ lại/tách 12 khung (thở ×2, lật ×4, viết ×3, vươn vai ×3).
- **Mèo mướp** 5 hành vi: sinh sheet rồi tách khung; ưu tiên vẽ tay lại nếu AI lệch giữa các khung.

## 3. Pixel — banner 6 vùng (AI → pixelate → quantize về palette Ninja Adventure → sửa tay)
```text
Wide establishing background for a 16-bit top-down RPG region: [ancient stone library temple overgrown with vines | misty echo forest with a stream | tall brush-tip tower on a cliff | lively village inn street | torch-lit vocabulary dungeon cave entrance | stone colosseum arena], cohesive SNES-era style, clear readable silhouettes, limited palette, flat shading with one light direction from the upper left, no characters, no text, no UI.
```
- Hậu kỳ: thu nhỏ về 1/6 (nearest), quantize bằng `check_palette.py --fix` về palette trích từ Ninja Adventure, sửa tay ở Aseprite/Piskel các cụm điểm lẻ, phóng ×3 bằng `pixelated` khi hiển thị. **Không AI-gen sprite nhỏ** (hero/NPC/quái lấy từ Ninja Adventure).

## 4. 5 kiểm slop (tick từng ảnh trong `PROMPTS-LOG.md`)
(a) vật vô nghĩa/biến dạng (tay, ngón, chân bàn, song sắt, dây điện) · (b) nguồn sáng mâu thuẫn · (c) chữ giả (biển hiệu, gáy sách, lịch) · (d) chi tiết đều tăm tắp không có vùng nghỉ mắt · (e) bóng loáng "plastic".
