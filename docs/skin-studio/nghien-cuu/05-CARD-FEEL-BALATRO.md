# 05 — CARD FEEL kiểu Balatro cho IceElse

> Nghiên cứu: hôm nay (28/11/2026). Phạm vi: card feel (thẻ câu hỏi, flashcard, thẻ đáp án, thẻ chế độ ở Hub, thẻ kết quả) và cách đưa nó lên web nhẹ (React 19, motion/react, howler, canvas 2D, iPhone Safari 60fps).
> Quy ước: thuật ngữ giữ tiếng Anh. Câu khẳng định nào cũng kèm link (số [n] trỏ xuống mục **Nguồn** cuối file). Dòng ghi **(quan sát)** là mô tả gameplay chưa có tài liệu của nhà phát triển, cần tự xem lại trong game trước khi dùng làm thông số.
> Không đo FPS trên máy thật trong đợt này. "Nặng/nhẹ" ở đây tính theo kích thước bundle (bundlephobia) và theo loại thuộc tính CSS mà hiệu ứng đụng tới (compositor hay paint). Quy trình đo thật nằm ở mục 7.

---

## 0. TL;DR — 10 điều rút ra

1. **Balatro không có một hiệu ứng thần kỳ nào cả. Nó chồng nhiều kênh feedback nhỏ lên mỗi sự kiện**: số nhảy, pitch tăng, thẻ "nảy", rung màn, lửa [8][10][11]. LocalThunk nói hiệu ứng lửa khi vượt điểm là thứ ông tự hào nhất [9].
2. Repo **mixandjam/Balatro-Feel** (MIT) cho số liệu thật [1][2]: follow lerp 30/s, tilt lerp 20/s, hover scale 1.15 + punch xoay 5° trong 0,15 s, select punch 20 đơn vị trong 0,15 s, xoay theo vận tốc ×20 và chặn ở ±60°, idle sin/cos tần số 1 rad/s lệch pha theo vị trí thẻ, shadow tụt 20 đơn vị khi nhấn. Mục 1.2 quy đổi các số này sang web.
3. **Kiến trúc quan trọng hơn hiệu ứng.** Phải tách *thẻ logic* (slot trong layout) khỏi *thẻ hình* (visual đuổi theo slot bằng lerp/spring). Đây chính là cách Mix and Jam làm: `Card.cs` và `CardVisual.cs` là hai lớp riêng [1][7].
4. Balatro có toggle **Reduced Motion**, tắt nền xoáy, "gyrating card motion" và phần lớn juice [12]. Screenshake là một tuỳ chọn riêng [13]. IceElse nên có đúng ba nấc: Full, Nhẹ, Tắt.
5. Trên web, chỉ animate **transform/opacity** [46][41]. Motion ghi rõ: CSS variable không được tăng tốc kể cả khi gán vào transform. `box-shadow` repaint mỗi frame. `filter` chỉ chạy trên compositor ở Chrome/Firefox [41]. Vì vậy shadow phải là một layer riêng, chỉ animate transform/opacity của nó.
6. **Lật thẻ trên Safari**: opacity < 1, filter, overflow khác visible/clip, mix-blend-mode, clip-path đặt trên phần tử `preserve-3d` đều ép nó thành flat [44]. `backdrop-filter` trên mặt thẻ làm hỏng `backface-visibility` [43a]. Có bug "dissolve" với `backface-visibility: hidden` [43b].
7. **Mobile không có hover.** Mặc định dùng idle sway (CSS keyframes) + tilt khi ngón tay đang chạm. Gyroscope trên iOS cần `DeviceOrientationEvent.requestPermission()` gọi trong click, chạy trên HTTPS [45]. Kết luận: **tắt mặc định, cho bật trong Cài đặt**, chỉ dùng cho thẻ hiếm và màn thưởng.
8. Thư viện ngoài gần như không cần. vanilla-tilt 2,6 kB gz [38b], Atropos 2,5 kB gz [39b], @use-gesture/react 8,7 kB gz [40], trong khi motion/react đã có sẵn drag, spring và useVelocity [41]. Tự viết hook khoảng 1–2 kB là đủ. **pokemon-cards-css là GPL-3.0** [36]: đọc để học, không chép code.
9. Score kiểu Balatro áp vào học tập: Chip (xanh) = điểm câu, Mult (đỏ) = chuỗi đúng [8]. Pitch leo theo thang pentatonic, chặn ở +1 quãng tám. Thời lượng đếm ≤ 0,9 s cho câu thường. Người học phải chạm được để tua (Hearthstone cho phép "play ahead of animations" [26]).
10. Mỗi skin dùng **cùng một bộ tham số** và chỉ thay token: Paper (tilt ≈ 0, lật = lật trang), Phonk (punch mạnh, bass), Lofi (spring mềm, chu kỳ chậm), Pixel (lượng tử hoá góc và vị trí, `steps()`).

---

## 1. Balatro phân tích kỹ

### 1.1 Lời nhà làm game và báo chí

| Điểm | Nội dung | Nguồn |
|---|---|---|
| Lửa vượt ngưỡng | LocalThunk coi hiệu ứng lửa khi tay bài vượt điểm yêu cầu của ante là tính năng ông tự hào nhất. Ông làm nó trong "đêm năng suất nhất đời", xong lúc 4 giờ sáng | [9] |
| Juice nhiều lớp | Một bài phân tích của bên thứ ba cho rằng feedback chính là sản phẩm. Các kênh feedback trên mỗi sự kiện ghi điểm chồng lên nhau theo kiểu nhân, giống chính công thức điểm | [8] |
| Pitch và tốc độ | Mỗi hiệu ứng Joker làm pitch và tốc độ tăng nhẹ, dồn thành crescendo. Chip có tiếng click, mult có tiếng ngân đi lên, tổng cuối leng keng như trúng jackpot. Chữ số "bốc lửa" khi điểm lớn, UI "hơi lắc lư" | [10] |
| Từng thẻ bước ra | Số đếm lên kèm SFX leo thang. Từng thẻ rồi từng joker lần lượt "bước lên" cộng điểm. Mult may mắn "bắt lửa", càng tăng càng cháy mạnh. Không cho xem trước điểm, để giữ hồi hộp | [11] |
| Reduced Motion | Patch 1.0.1 thêm toggle "Reduced Motion": bỏ nền xoáy, gyrating card motion và phần lớn juice | [12] |
| Screenshake | Settings → Game → Screenshake. Tắt nó thì màn hình hết lắc theo chuyển động con trỏ, nhưng nền vẫn chạy | [13] |
| Mobile | Engadget thấy di chuyển thẻ bằng cảm ứng "vốn đã thoả mãn" [17]. Shacknews khen haptic nhẹ khi chạm thẻ, bấm nút, nhận bài, và mua/bán bằng kéo thẻ vào vùng [18] | [17][18] |
| Engine | Balatro viết bằng Lua/LÖVE. Ai sở hữu game đều đọc được shader GLSL | [19] |

**Ý nghĩa cho IceElse:**
- "Feel" là nhiều kênh nhỏ đồng bộ với nhau: chuyển động, âm thanh, số, haptic.
- Màn screenshake của Balatro **đi theo con trỏ**, nghĩa là nó là một lớp parallax toàn cảnh chứ không chỉ là rung khi có sự kiện [13].
- Ngay cả Balatro cũng cần một công tắc tắt juice [12].

### 1.2 Mã nguồn `mixandjam/Balatro-Feel` (Unity, MIT, DOTween)

Repo [1] là tập 32 của Mix and Jam (André Cardoso). Script chính nằm ở `Assets/Scripts/`: `Card.cs`, `CardVisual.cs`, `HorizontalCardHolder.cs`, `ShaderCode.cs`, `VisualCardsHandler.cs`, `_SciptableObjects/CurveParameters.cs`. Shader viết bằng Shader Graph (`CardShaderGraph`, `BG-Shader`) [1].

#### a) Tham số serialized (CardVisual.cs) [2]

| Nhóm | Field | Giá trị |
|---|---|---|
| Follow | `followSpeed` | 30 |
| Rotation | `rotationAmount` / `rotationSpeed` | 20 / 20 |
| Tilt | `autoTiltAmount` / `manualTiltAmount` / `tiltSpeed` | 30 / 20 / 20 |
| Scale | `scaleOnHover` / `scaleOnSelect` | 1.15 / 1.25 |
| | `scaleTransition` / `scaleEase` | 0.15 s / OutBack |
| Select | `selectPunchAmount` | 20 |
| Hover | `hoverPunchAngle` / `hoverTransition` | 5° / 0.15 s |
| Swap | `swapRotationAngle` / `swapTransition` / `swapVibrato` | 30° / 0.15 s / 5 |
| Shadow | `shadowOffset` | 20 (tụt xuống khi PointerDown, trả lại khi PointerUp) |

Card.cs [3]: `moveSpeedLimit` = 50, `selectionOffset` = 50 (thẻ được chọn nhô lên 50 đơn vị). Ngưỡng phân biệt click với giữ là **0,2 s**. Khi đang kéo, tắt raycast của thẻ.
CurveParameters.cs [4]: `positioningInfluence = 0.1`, `rotationInfluence = 10`, cộng hai AnimationCurve để xếp hình quạt.

#### b) Công thức (rút từ CardVisual.cs [2])

```
SmoothFollow:   pos = Lerp(pos, target + up*(dragging?0:curveY), 30*dt)
FollowRotation: movement = pos - cardPos
                movementDelta = Lerp(movementDelta, movement, 25*dt)
                rotDelta = Lerp(rotDelta, (dragging?movementDelta:movement)*20, 20*dt)
                rotZ = Clamp(rotDelta.x, -60, 60)
CardTilt idle:  phase = time + savedIndex   (đóng băng khi kéo)
                k = hovering ? 0.2 : 1
                sine = sin(phase)*k ; cosine = cos(phase)*k
CardTilt mouse: offset = pos - mouseWorld
                tiltX = hovering ? -offset.y*20 : 0 ; tiltY = hovering ? offset.x*20 : 0
                X = LerpAngle(X, tiltX + sine*30, 20*dt)
                Y = LerpAngle(Y, tiltY + cosine*30, 20*dt)
                Z = LerpAngle(Z, dragging ? parentZ : curveRot*10*siblings, 10*dt)
Hand curve:     curveY = positioning(t)*0.1*siblings  (=0 nếu < 5 thẻ)
Select punch:   DOPunchPosition(up*20, 0.15s, vibrato 10, elasticity 1)
Hover punch:    DOPunchRotation(fwd*5, 0.15s, vibrato 20, elasticity 1)
Swap punch:     DOPunchRotation(fwd*30*dir, 0.15s, vibrato 5, elasticity 1)
```

ShaderCode.cs [5] đọc góc X/Y của thẻ (chặn ±90°), ánh xạ khoảng −20..20° thành −0,5..0,5 rồi đưa vào shader dưới tên `_Rotation`. Nhờ đó vệt holo/polychrome chạy theo góc nghiêng. Edition được chọn ngẫu nhiên: REGULAR 50%, POLYCHROME, NEGATIVE.
HorizontalCardHolder.cs [6]: khi kéo thẻ vượt qua toạ độ x của thẻ bên cạnh thì hai thẻ đổi slot, visual chạy punch "swap". Thả thẻ thì DOTween đưa nó về slot.

#### c) Năm điều quan trọng khi quy đổi sang web

1. **`Lerp(a, b, k*dt)` không độc lập frame-rate** và bị kẹp ở t ≤ 1 (khi dt > 1/30 s thì nhảy thẳng tới đích [2]). Trên web nên dùng `a += (b - a) * (1 - Math.exp(-k*dt))` với cùng giá trị k: follow k=30, tilt k=20, xoay Z k=10, làm mượt vận tốc k=25. Màn 120 Hz (ProMotion) và 60 Hz khi đó cho cùng một cảm giác.
2. **Góc idle "30" không phải 30° nhìn thấy được.** Unity xoay quanh trục X/Y của một quad nằm trong canvas có camera, nên mắt chỉ thấy thẻ co theo phối cảnh. Trên CSS với `perspective: 800px`, 30° là rất lớn. Mức hợp lý là **±2,5–4°**, giữ nguyên tần số 1 rad/s (chu kỳ ≈ 6,28 s) và giữ hệ số giảm 0,2 khi hover.
3. **Đơn vị "20" của punch/offset** là đơn vị world, không phải px. Theo tỉ lệ một thẻ cao khoảng 300 đơn vị trong demo (ước lượng), 20 tương đương ~6–7% chiều cao thẻ. Với thẻ 180 px thì là khoảng **6–12 px**.
4. **Punch của DOTween** = dao động tắt dần, vibrato là số lần lắc. Motion không có punch sẵn. Có hai cách làm tương đương: (a) `animate` keyframes kiểu `[0, 5, -3.5, 2, -1, 0]` trong 150 ms; (b) spring underdamped `stiffness 900, damping 18` (ζ ≈ 0,3, khoảng 4,8 Hz, tắt sau ~0,4 s) với vận tốc khởi đầu.
5. **Xoay theo vận tốc**: Balatro lấy *độ trễ* giữa visual và slot (`movement`), không dùng vận tốc con trỏ. Trên web: `rotateZ = clamp((visualX - targetX) * 0.25, -14°, 14°)`, hoặc lấy `useVelocity(x)` qua `useTransform([-1500, 0, 1500], [-14, 0, 14])` rồi `useSpring`.

### 1.3 Chuỗi tính điểm (chip × mult)

Theo bài phân tích [8] (CSS ở đó do tác giả minh hoạ, không phải code của game):
- Chip màu xanh `#009dff`, Mult màu đỏ `#fe5f55`. Đọc được ngay mà không cần nhãn [8].
- Chip đếm lên trước, sau đó Mult "kick in". Mỗi chữ số lăn như cuộn slot, 0,4 s cubic-bezier, lệch 50 ms mỗi chữ số. Mỗi Joker kích hoạt trái→phải bằng một pulse/bounce khoảng 300 ms, tổng chạy được cập nhật sau từng Joker [8].
- Âm thanh: mỗi thẻ được tính điểm phát một nốt cao dần (ví dụ C–D–E–F–G). Mult có lớp "ka-ching" riêng. Vượt ngưỡng thì có bass drop và loé màn [8]. Mô tả từ báo chí khớp hướng này: pitch và tốc độ tăng dần theo từng hiệu ứng [10].
- Screenshake chia theo độ lớn điểm: ≤1.000 → 0,2 s, ~2 px; >1.000 → 0,3 s, ~4 px; >10.000 → 0,5 s, tới 8 px kèm ±1° [8].
- Thẻ được tính điểm xoay ngẫu nhiên khoảng ±3° cho cảm giác "hữu cơ". Hover: `translateY(-12px) scale(1.05)` trong 0,15 s ease-out. Select: `translateY(-24px) scale(1.08)` [8].

> Bài [8] tự nói phần audio là bản phác thiết kế. Hãy coi các số trên là **điểm xuất phát để tinh chỉnh**, không phải số đo từ game.

### 1.4 Shader của Balatro và các bản clone cho web

| Hiệu ứng | Bản port / clone | Tham số mặc định | Trọng lượng / giấy phép | Dùng cho IceElse? |
|---|---|---|---|---|
| Nền xoáy (paint swirl) | Port Godot ghi "lấy từ source Balatro" [14] | `spin_rotation_speed 2`, `move_speed 7`, `contrast 3.5`, `lighting 0.4`, `spin_amount 0.25`, `pixel_filter 740`, ba màu đỏ/xanh/đen [14] | Shadertoy mặc định là **CC BY-NC-SA 3.0** [14] → **tránh** cho sản phẩm thương mại | Tự viết một swirl FBM đơn giản trên canvas 2D có sẵn, hoặc WebGL nhỏ |
| | balatroShader.js [16] | `spinAmount`, `contrast`, `pixelSizeFac` 700–1000, `maxFPS` | ~6 kB min, MIT. Tác giả khuyên mobile đặt `maxFPS` 24–30, `pixelSizeFac` 400–500, pause khi ra khỏi viewport [16] | Có thể dùng cho Hub, **không** dùng trong màn làm bài |
| Lửa điểm | Port "original flame" [15] | `amount` 0–10 (dưới 0,1 thì vô hình), 2 màu, pixel hoá lưới 60, 5 vòng warp, không dùng noise texture [15] | CC0 [15] | Dùng cho combo vượt ngưỡng. Vẽ trên một canvas nhỏ đặt sau số điểm, chỉ chạy khi đang cháy |
| Tilt phối cảnh | Godot "Balatro card tilt" [13b] | `fov 90`, `x_rot/y_rot` = offset/(size/50) → khoảng ±25° ở mép; thoát hover thì tween về 0 trong 0,1 s quad-out [13b] | Shader chạy ở vertex, rẻ | Trên web dùng CSS `perspective` + `rotateX/Y` là đủ |
| Holo/polychrome theo góc | Shader Graph trong Balatro-Feel [5] | `_Rotation` ∈ ±0,5 | MIT | Làm bằng một layer gradient, dịch bằng transform theo tilt (mục 3.1) |
| CRT | [8] mô tả: scanline 2 px trong suốt / 2 px đen 15%, vignette từ 60% ra mép ở 40% opacity | — | — | Chỉ cho Pixel skin: **một ảnh tĩnh overlay**, không animate |

**Bản web clone "balatro card css":** chưa tìm thấy CodePen nào clone đúng card feel Balatro. Kết quả tìm kiếm chỉ ra tilt chung chung và Pokémon holo [20b]. Các component "Balatro Background" (React/OGL) chỉ làm phần nền, và một số bản không ghi giấy phép [20c].

---

## 2. Các game thẻ khác: kỹ thuật đem về được

| Game | Kỹ thuật cụ thể | Áp vào IceElse |
|---|---|---|
| **Slay the Spire** | (1) Tay bài xếp hình quạt theo cung tròn/bezier tính từ index và tổng số thẻ, tween vị trí/xoay/scale [21]. (2) Mũi tên nhắm: đường bezier từ tâm thẻ tới con trỏ, cập nhật điểm cuối mỗi frame, điểm điều khiển quyết định độ cong [21b][21c]. (3) Hover thì phóng to thẻ, các thẻ bên dạt ra **(quan sát)** | Bài **nối từ–nghĩa**: kéo mũi tên bezier (SVG path, chỉ cập nhật `d` của một path) từ thẻ từ sang thẻ nghĩa. Flashcard ở chế độ "hand" xếp quạt ±3° mỗi thẻ |
| **Hearthstone** | (1) Mở gói: 5 thẻ úp, rê lên thì viền sáng theo độ hiếm (rare xanh, epic tím, legendary cam), lật từng thẻ một [23][22]. (2) Legendary có khung rồng, gem cam, và đoạn nhạc riêng khi chơi [22]. Bản Golden có minh hoạ động [24]. (3) Đội ngũ muốn người chơi **"play ahead of the animations"**, tức là xếp lệnh trước khi animation chạy xong [26]. Âm thanh thiết kế theo nhịp, có beat "cast/hit", tránh chồng tạp âm [25] | Thẻ **ôn tập** úp sẵn, viền sáng báo độ khó trước khi lật để tạo kỳ vọng. Từ đã thành thạo được "nâng cấp" thành thẻ Golden (minh hoạ động). **Không bao giờ chặn input vì juice**: chạm là tua được |
| **Marvel Snap** | (1) Nâng cấp thẻ theo bậc: frame break (art tràn khỏi khung) → 3D (parallax) → animated (khung chuyển động) [27]. (2) Infinity Split gồm Finish (rainbow, ink, gold…) và Flare (glimmer, sparkle, comic…) [28]. (3) Khoảnh khắc reveal là trục nhịp của trận [29] | **Mastery tiers cho từ vựng**: đúng N lần thì thẻ phá khung, rồi parallax 2 lớp, rồi viền động. Đây là động lực dài hạn rẻ, vì chỉ là layer và transform |
| **Inscryption** | (1) Tay bài là các tấm thẻ vật lý trong cảnh 3D, không phải overlay [32b]. (2) Bóng cứng, ánh sáng dịu mà chữ vẫn đọc được [30]. Tác giả "lo liên tục" về legibility ở độ phân giải thấp [31]. (3) Thiết kế skeuomorphic, nối xúc giác của thẻ giấy với tương tác số [32] | **Một nguồn sáng chung**: mọi shadow lệch cùng hướng, tilt chỉ đổi offset bóng. Legibility đứng trên hết, nên ở vùng đọc dài phải tắt tilt (mục 5.5). Chế độ boss: mạng = nến (canvas lửa nhỏ) |
| **Pokémon TCG Pocket** | (1) Xé gói bằng cách vuốt ngang mép trên [33c]. (2) Nghiêng thẻ thì thấy holo theo thời gian thực, một số thẻ có chiều sâu "pop out" [33]. (3) Immersive card có minh hoạ động. Mục tiêu nhà làm: "tái tạo cảm giác vật lý của thẻ" cộng biểu đạt chỉ số hoá mới có [33b] | **Gói từ vựng hằng ngày**: vuốt để xé, thẻ hiếm nghiêng theo gyroscope (opt-in). Thẻ hiếm có 2–3 lớp parallax dịch bằng translate theo tilt |
| **Cult of the Lamb** | Đầu mỗi crusade bốc tarot từ Clauneck: chọn giữa các thẻ úp rồi lật ra hiệu ứng [34c] **(quan sát** về chuyển động) | Màn "chọn buff" trước phiên học: 2–3 thẻ úp, chọn 1, lật kèm vệt sáng |
| **Card Shark** | Art làm tay bằng giấy cắt và monoprint, scan thành frame animation [34]. Gameplay là chuỗi động tác ảo thuật có nhịp [34b] | Paper skin: texture giấy in và in lệch nhẹ. Thao tác nhiều bước (sắp câu) có nhịp gõ rõ |
| **Luck be a Landlord** | Biểu tượng kích hoạt nối tiếp nhau. Người chơi xin một nhịp dừng để kịp hiểu vì sao biểu tượng biến mất hay nhân đôi [35] | Bằng chứng rằng **juice phải giải thích được kết quả**. Có nút "chậm lại / tua" khi chạy combo |
| **Monster Train / Hand of Fate** | Monster Train: đặt thẻ đơn vị lên tầng, stack nâng cấp. Hand of Fate: người chia bài đặt thẻ úp thành bản đồ, lật để gặp sự kiện [34d][34e] **(quan sát)** | Hand of Fate → "bản đồ bài học": các câu là thẻ úp xếp lưới, lật dần |

---

## 3. Kỹ thuật web

### 3.1 Holo/foil bằng CSS

- **pokemon-cards-css** (simeydotme): CSS transform, gradient, blend-mode, filter, viết trên Svelte [36]. Bài CSS-Tricks mô tả đây là tổ hợp `filter()`, `background-blend-mode`, `mix-blend-mode`, `clip-path` được chỉnh tay [36b]. **Giấy phép GPL-3.0** [36]. README chỉ sang **hover-tilt** như cách "ít công hơn" [36].
- **hover-tilt** (cùng tác giả, Svelte 5 + Web Component, MPL-2.0): `tiltFactor 1`, `scaleFactor 1`, `springOptions {stiffness 0.2, damping 0.8}` (theo ngữ nghĩa spring của Svelte), `exitDelay 200`, `blendMode "overlay"`, `glareHue 270`, `shadowBlur 12` [37]. Trang props không nhắc gì tới touch, gyroscope hay reduced-motion [37].
- **Rủi ro hiệu năng**: chồng nhiều gradient, blend-mode và filter làm tăng chi phí render, đặc biệt trên GPU mobile [36c]. Motion xác nhận filter không phải lúc nào cũng được tăng tốc, và CSS variable thì không [41].

**Công thức holo nhẹ cho IceElse** (chỉ 1 thẻ mỗi lúc):
```
.card-face { overflow:hidden; }                 /* mặt thẻ, KHÔNG phải phần tử preserve-3d */
.holo { position:absolute; inset:-50%;          /* lớp to gấp đôi */
        background: linear-gradient(115deg, transparent 35%, hsl(190 90% 70%/.55) 45%,
                    hsl(300 90% 70%/.55) 55%, transparent 65%);
        mix-blend-mode: color-dodge; opacity:0;
        transform: translate3d(var(--hx), var(--hy), 0); }  /* JS ghi thẳng transform, không qua CSS var */
```
JS (cùng vòng rAF với tilt) ghi `holo.style.transform = translate3d(${tiltY*4}%, ${tiltX*4}%, 0)` và `opacity = 0.3 + |tilt|/maxTilt*0.5`. Không animate `background-position`, vì nó gây repaint. Pixel skin thay gradient bằng dải màu cứng.

### 3.2 Tilt 3D: thư viện hay tự viết

| Lựa chọn | Kích thước | Mặc định | Ghi chú |
|---|---|---|---|
| vanilla-tilt 1.8.1 | 9,4 kB min / **2,6 kB gz** [38b] | `max 15°`, `speed 300`, `perspective 1000`, `glare false`, **`gyroscope true`**, giới hạn gyro ±45°, `gyroscopeSamples 10` [38] | MIT. Gyro bật sẵn nhưng README không nói gì về quyền trên iOS [38] |
| Atropos 2.0.2 | 6,6 kB min / **2,5 kB gz** [39b] | `rotateXMax/YMax 15`, `duration 300`, `activeOffset 50`, `shadow/highlight true` [39] | `rotateTouch: 'scroll-y'` ngừng xoay khi cử chỉ đầu tiên là cuộn dọc, tránh khoá cuộn trang [39]. Ý này nên học |
| Tự viết bằng motion/react | ~0 kB thêm | — | motion đã có sẵn trong dự án. Dùng `useMotionValue` + `useSpring` + `useTransform`. Independent transform (`x`, `rotate`) được tăng tốc như `transform` [41c] |

**Khuyến nghị**: tự viết `useCardTilt()`, gộp mọi thẻ vào **một vòng rAF chung**, ghi trực tiếp `style.transform`. Góc tối đa: thẻ có chữ (câu hỏi, đáp án) **8°**, thẻ Hub/thẻ thưởng **12–14°**. Balatro bản Godot cho ±25° ở mép [13b], quá lớn cho thẻ chứa văn bản.

### 3.3 Lật thẻ 3D trên Safari: các bẫy

1. **Grouping properties ép flat**: đặt `opacity < 1`, `filter`, `overflow` khác visible/clip, `clip-path`, `mask`, `mix-blend-mode`, `isolation: isolate`, `contain: paint` lên phần tử `preserve-3d` thì nó bị làm phẳng và mặt sau sẽ "xuyên" ra [44]. → Fade/blur **trên từng mặt** hoặc trên wrapper ngoài, không đặt lên `.flipper`.
2. **`backdrop-filter` trên mặt thẻ làm hỏng `backface-visibility: hidden`** (WebKit bug 249952) [43a]. Thẻ kiểu kính mờ không được dùng backdrop-filter ở mặt lật. Thay bằng nền bán trong suốt vẽ sẵn.
3. **Bug "dissolve"**: con cháu `backface-visibility:hidden` của một phần tử 3D bị "tan" ở vùng nằm trước mặt phẳng màn hình [43b]. → Đặt mặt sau `transform: rotateY(180deg) translateZ(0.1px)`. Một số người sửa được nhờ thêm offset Z nhỏ [43d].
4. Flicker theo cột khi lật trong grid (WebKit 245231) [43c]. → Lật từng thẻ, không lật cả lưới cùng lúc. Nếu cần lật nhiều thẻ thì stagger.
5. Thêm `-webkit-backface-visibility` để chắc ăn với Safari cũ [43e].
6. **Phương án dự phòng 2D**: `scaleX 1→0`, đổi nội dung, `0→1`, kèm một lớp tối dần (opacity). Không có bẫy 3D nào. Đây là lựa chọn **mặc định cho Pixel skin và cho chế độ reduced-motion "Nhẹ"**.

### 3.4 Kéo/vuốt có vật lý

- motion/react: `drag="x"`, `dragDirectionLock`, `dragConstraints`, `dragElastic` (mặc định 0,5 [42]), `dragMomentum` (inertia bật sẵn), `onDragEnd(info.offset, info.velocity)` [41b]. Inertia mặc định: `power 0.8`, `timeConstant 700`, `bounceStiffness 500`, `bounceDamping 10` [41].
- Docs spring của Motion ghi mặc định `stiffness 1, damping 10, mass 1, bounce 0.25` [41d]. Con số này dễ gây hiểu nhầm, nên **trong kit luôn khai báo tường minh** stiffness/damping/mass.
- @use-gesture/react nặng 8,7 kB gz [40]. Không cần, vì motion đã đủ.
- Để vẫn cuộn dọc được: `touch-action: pan-y` trên thẻ vuốt ngang, cộng `dragDirectionLock`. Học theo `rotateTouch: 'scroll-y'` của Atropos [39].

### 3.5 UX flashcard của các app học

| App | Hành vi | Nguồn | Bài học |
|---|---|---|---|
| Quizlet | Chạm bất kỳ đâu để lật, vuốt sang thẻ kế. Tuỳ chọn chia "Know / Still learning" | [52] | Chạm = lật là chuẩn ai cũng biết. Đừng bắt người học tìm nút |
| Quizlet (2020) | Swipe flashcards chỉ có trên mobile, phải = biết, trái = chưa biết | [52b] | Vuốt phân loại phải có nhãn hiện dần theo offset |
| Anki | Show Answer (Space), rồi 4 nút Again/Hard/Good/Easy (phím 1–4). Mỗi nút ghi khi nào thẻ quay lại. Good dùng 80–95% số lần | [53] | Hai nhịp: lộ đáp án → tự chấm. Feel phải phục vụ tốc độ, nên phím tắt và Space không được chờ animation |
| Duolingo | Coi milestone streak là "power-up": Duo biến hình phượng hoàng. Nhóm làm nhiều pass thô để thử nhịp, coi timing quan trọng ngang thiết kế [51] | [51] | Ăn mừng lớn **chỉ ở milestone**. Câu thường chỉ có feedback nhỏ |

### 3.6 Mobile: thay hover bằng gì?

| Phương án | Chi phí | Quyền | Khuyến nghị |
|---|---|---|---|
| Idle sway (CSS keyframes, lệch pha theo index) | Rẻ nhất, chạy trên compositor [46] | Không cần | **Mặc định** |
| Tilt theo ngón tay khi đang chạm/kéo | Rẻ, chỉ chạy khi có touch | Không cần | **Mặc định**. Dùng logic `scroll-y` để không chặn cuộn [39] |
| Gyroscope (`deviceorientation`) | Event ~60 Hz, cần low-pass và rAF throttle | iOS 13+: `DeviceOrientationEvent.requestPermission()` phải gọi **đồng bộ trong click/touchend**, trên HTTPS. Trên HTTP thì hàm này không tồn tại [45]. Gọi sau khi đi qua Worker thì bị từ chối (WebKit bug) [45b]. MDN ghi là API thử nghiệm [45] | **Tắt mặc định**. Bật bằng toggle "Thẻ nghiêng theo máy" trong Cài đặt, hoặc nút trên màn mở gói/thẻ hiếm. Không xin quyền lúc khởi động |
| Haptic | Android: `navigator.vibrate` [53c]. iOS Safari không có Vibration API. Mẹo `<input type="checkbox" switch>` + click label từ iOS 18 [53b] | Chỉ phát được từ cử chỉ người dùng. Người dùng có thể đã tắt System Haptics [53d] | Progressive enhancement: 8–12 ms cho select/correct. **Không** rung khi sai liên tục |

Lưu ý: Shacknews coi haptic là điểm sáng của Balatro mobile [18]. Một người review trên App Store than Balatro làm máy nóng và tốn pin [17b]. Đó là lý do phải có ngân sách hiệu năng (mục 5.6).

---

## 4. Score/feedback kiểu Balatro cho việc học

### 4.1 Ánh xạ

| Balatro | IceElse |
|---|---|
| Chip (xanh `#009dff`) [8] | **Điểm câu** = base theo độ khó (Band 5: 10, Band 6: 15, Band 7+: 20) + thưởng tốc độ |
| Mult (đỏ `#fe5f55`) [8] | **Chuỗi đúng**: ×1,0 rồi cộng 0,25 mỗi câu đúng liên tiếp, chặn ở ×3,0. Sai thì về ×1,0 (không âm) |
| Joker trigger (pulse trái→phải ~300 ms) [8] | **Booster của phiên** (ví dụ "từ Academic ×1,5"): thẻ booster wiggle khi kích hoạt |
| Blind/ante, lửa khi vượt [9][11] | **Mục tiêu phiên** (ví dụ 500 điểm). Lửa chỉ xuất hiện **lần đầu** vượt mục tiêu và ở các mốc ×2, ×3 |

### 4.2 Nhịp đếm số (câu thường / combo / vượt ngưỡng)

```
Câu đúng thường (≤ 900 ms tổng, chạm để tua):
  t=0     thẻ đúng punch (mục 5.3 #8) + tiếng "correct" pitch theo bậc chuỗi
  t=120   Chip đếm lên: tick mỗi 45 ms, tối đa 8 tick (dài thì nhảy bước), easeOut
  t=480   Mult "slam": scale 1→1.3→1 (spring 900/18), xoay ±5°, tiếng "ka-ching" nhẹ
  t=650   Tổng đếm 250 ms, số cuối punch 1.15
Combo (≥ 3 booster): mỗi booster cách 160 ms → 120 → 90 ms (tăng tốc như [10]), pitch +1 bậc mỗi booster
Vượt ngưỡng phiên: thêm flame canvas sau số (amount ramp 0→3 trong 600 ms [15]), shake 3 px 200 ms, bass hit
```

### 4.3 Âm thanh pitch tăng dần (howler)

- `sound.rate(r, id)`: phạm vi khoảng 0,5–4,0, 1,0 là bình thường. Truyền id thì chỉ đổi instance đó [48]. Đổi rate thì pitch và tốc độ đổi cùng nhau. Với SFX ngắn thì đây là điều mình muốn.
- **Thang pentatonic** để không bao giờ chói tai: bậc chuỗi n → bán cung `[0, 2, 4, 7, 9, 12][min(n,5)]`, `rate = 2^(semi/12)` (1,000 → 1,122 → 1,260 → 1,498 → 1,682 → 2,000). Chặn ở +12 (1 quãng tám). Chuỗi dài hơn thì giữ +12 và thêm một lớp "sparkle" thay vì leo tiếp.
- Tick đếm Chip: pitch tăng +1 bán cung mỗi tick, tối đa +7, rồi quay vòng.
- iOS: audio bị khoá tới cử chỉ đầu tiên. Howler tự unlock bằng buffer rỗng ở `touchend` đầu tiên [48]. Màn đầu tiên phải có một nút "Bắt đầu".

### 4.4 Tham số an toàn cho phiên 45 phút

Phiên 45 phút có thể có 300–600 tương tác thẻ. Lặp lại gây mệt tai. Nên đếm tần suất mỗi âm và chấm "nuisance score" [49b]. Cách sửa tiêu chuẩn: 3–4 biến thể ngẫu nhiên cộng ngẫu nhiên pitch/volume nhỏ [49b][49]. Âm **mang thông tin** thì phải giữ nhất quán để người nghe nhận ra [49b].

| Quy tắc | Giá trị |
|---|---|
| Âm nền tương tác (hover/press/deal) | 3–4 biến thể, pitch ngẫu nhiên ±3%, volume ngẫu nhiên ±15%, mức −22 đến −18 dBFS |
| Âm thông tin (correct/wrong) | **Không** ngẫu nhiên pitch (pitch đang mang thông tin về chuỗi). Volume −12 dBFS |
| Hover trên mobile | Không có âm hover (không có hover). Desktop: hover tick tối đa 1 lần / 120 ms |
| Screenshake | Chỉ ở milestone (vượt mục tiêu, boss). Mobile tối đa **4 px, 250 ms**. Không bao giờ shake khi sai |
| Ăn mừng lớn (lửa, slam, shake) | ≤ 1 lần mỗi ~5 phút, cộng các milestone streak 5/10/20/50 |
| Giảm dần do quen | Sau 20 câu đúng liên tiếp trong phiên, punch/particle của "correct" giảm còn 70%. Milestone mới thì reset |
| Không chặn input | Mọi chuỗi juice tua được bằng chạm/Space. Câu kế nhận input ngay [26][53] |
| Nhịp nghỉ | Hết mỗi phần (~10–15 phút) có một thẻ kết quả nhỏ. Chỉ thẻ kết quả cuối phiên mới có tràng đếm lớn |

---

## 5. "Card Feel Kit" cho IceElse

### 5.1 Kiến trúc lớp (bắt buộc)

```
<CardSlot>                ← logic: vị trí trong layout (grid/hand/stack), nhận focus/aria
  <CardMotion>            ← visual: x/y/rotateZ/scale đuổi theo slot (lerp k=30 / spring), drag, fly-out
    <CardTilt>            ← rotateX/rotateY theo pointer/touch/gyro (k=20), perspective đặt ở CardMotion
      <CardIdle>          ← CSS @keyframes sway (compositor), tắt bằng class
        <CardFace front/back>  ← nội dung, holo layer, glow layer (chỉ animate opacity)
  <CardShadow>            ← div riêng, nền radial-gradient đã blur sẵn; chỉ animate transform/opacity
```
- Mỗi lớp chỉ giữ **một** transform, nên không bao giờ xung đột giữa idle, tilt và drag. Đây là phiên bản web của tách Card/CardVisual [1][2].
- `will-change: transform` chỉ thêm khi bắt đầu tương tác (pointerenter/pointerdown) và gỡ sau khi đã yên ~300 ms. web.dev và Motion đều cảnh báo lạm dụng tốn bộ nhớ GPU [46][41c].
- Một **ticker rAF chung** (đã có canvas particle thì dùng chung luôn) cho tilt và follow của mọi thẻ đang "thức". Thẻ yên thì ra khỏi ticker.

### 5.2 Token chung (skin chỉ ghi đè token)

```ts
export const feel = {
  perspective: 800,                 // px, đặt trên CardMotion
  followK: 30, tiltK: 20, rotZK: 10, velSmoothK: 25,   // từ Balatro-Feel [2], dùng 1-exp(-k*dt)
  tiltMaxText: 8, tiltMaxHero: 13,  // độ
  idleAmp: 3, idlePeriod: 6.28, idleHoverFactor: 0.2,  // độ, giây (1 rad/s như [2]), hệ số khi hover
  velRotMax: 14, velRotGain: 0.25,  // độ, độ/px độ trễ
  spring: {
    snap:  { type:'spring', stiffness: 600, damping: 30, mass: 1 }, // ζ≈0.61
    punch: { type:'spring', stiffness: 900, damping: 18, mass: 1 }, // ζ≈0.30, ~0.4s
    follow:{ type:'spring', stiffness: 400, damping: 40, mass: 1 }, // ζ=1.0
    soft:  { type:'spring', stiffness: 180, damping: 22, mass: 1 }, // ζ≈0.82
  },
  dur: { hover: 150, press: 90, flip: 450, deal: 320, dealStagger: 60, flyOut: 260, wrongShake: 280 },
};
```

### 5.3 Mười lăm hành vi

Ký hiệu: **T/O** = chỉ dùng transform/opacity. **RM** = phiên bản reduced-motion (nấc "Nhẹ"; nấc "Tắt" thì chỉ đổi màu/viền tức thì và giữ âm). **Calm** = cách hành xử trong vùng đọc dài (mục 5.5).

| # | Hành vi | Thông số | Âm thanh | RM | Calm |
|---|---|---|---|---|---|
| 1 | **Idle** (sway) | `rotateX/rotateY` ±3°, chu kỳ 6,28 s, `animation-delay: -index s` (lệch pha như `savedIndex` [2]). Keyframes 4 điểm xấp xỉ sin/cos, `ease-in-out`. Hover thì biên độ ×0,2. Pause khi `document.hidden` hoặc thẻ ra khỏi viewport (IntersectionObserver) | — | Tắt | Tắt |
| 2 | **Hover/Tilt** (desktop) | tilt tối đa 8° (thẻ chữ) / 13° (Hub), lerp k=20. Scale 1,05. `translateY -6px`. Punch rotateZ 3° trong 150 ms (Balatro: 5°, 0,15 s, vibrato 20 [2]). Rời chuột: về 0 bằng `snap` (~150 ms; Godot 0,1 s quad-out [13b]). Holo/glare opacity theo |tilt| | tick nhẹ −22 dB, 3 biến thể, chặn 1 lần/120 ms | Không tilt, không punch. Chỉ đổi viền/độ sáng (opacity layer) 120 ms | Không tilt. Chỉ viền |
| 2b | **Touch-tilt** (mobile) | Khi ngón tay giữ: tilt theo vị trí chạm, tối đa 6°. Cử chỉ đầu tiên là dọc thì bỏ tilt và để cuộn (`scroll-y` [39]) | — | Tắt | Tắt |
| 3 | **Press** | Nút/thẻ đáp án: scale 0,97, shadow `translateY` −3 px và opacity +0,1 (ép xuống), 90 ms. Thẻ kéo được: **nhấc lên**, scale 1,04, shadow dời xa 10 px, opacity −0,15 (Balatro dời shadow 20 đơn vị khi nhấn [2]) | "thock" ngắn −18 dB. Haptic 8 ms (nếu có) | Giữ scale 0,98, bỏ shadow | Giữ (press là feedback cần thiết) |
| 4 | **Select** (chọn đáp án) | `translateY −12px` (Balatro offset 50 đơn vị [3]) cộng punch thêm −6 px trong 150 ms (Balatro 20 đơn vị, 0,15 s, vibrato 10 [2]), spring `snap`. Scale 1,04. Các thẻ khác opacity 0,85. Phân biệt click/giữ bằng ngưỡng 200 ms [3] | "card slide", rate theo index thẻ (1,0/1,06/1,12/1,19) | Đổi viền + nền tức thì (≤100 ms opacity) | Giữ (chỉ translate, không punch) |
| 5 | **Flip** (flashcard) | `rotateY 0→180°`, 450 ms, spring `visualDuration 0.45, bounce 0.15`. Giữa chừng (keyframe 50%) scale 1,04 và shadow scale 0,85. Tuân thủ bẫy Safari ở mục 3.3 | "flick" giấy/thẻ, ngẫu nhiên ±3% | Crossfade 2 mặt (opacity) 150 ms | Giữ, rút còn 300 ms, không scale |
| 6 | **Deal-in** | Từ vị trí bộ bài (hoặc +40 px dưới): `y` và `rotateZ` từ ±6° (ngẫu nhiên) về 0, opacity 0→1 trong 120 ms đầu. Spring `follow` hơi underdamped (`stiffness 500, damping 32`). Stagger 60 ms. Tổng ≤ 400 ms cho 4 thẻ | "deal" mỗi thẻ, rate ngẫu nhiên 0,97–1,03 | Fade 150 ms, không dịch | Fade |
| 7 | **Discard/fly-out** | `x` ra ngoài 120% theo hướng vận tốc. `rotateZ = clamp(vx*0.02, ±25°)`. Opacity → 0 ở 40% cuối. 260 ms ease-in (tăng tốc). Thẻ kế chạy deal-in **song song**, không chờ | "whoosh" ngắn | Fade + dịch 8 px, 150 ms | Fade |
| 8 | **Correct** | Punch scale 1→1,08→1 (`punch`), wiggle rotateZ ±3° (keyframes `[0,3,-2,1,0]` 300 ms). Glow layer opacity 0→1→0,6. Canvas burst 12–18 hạt từ tâm thẻ (thêm 1 hạt mỗi bậc chuỗi, tối đa 24) | "correct" pitch theo pentatonic (mục 4.3). Haptic 10 ms | Viền xanh + ✓ fade 150 ms. Không hạt | Viền + ✓, không punch |
| 9 | **Wrong** | Lắc ngang `x: [0,-8,7,-5,3,0]` 280 ms (tắt dần). Lớp xám phủ opacity 0→0,35. **Không** loé đỏ toàn màn, **không** shake màn | "thud" trầm, mềm (không buzzer), không leo pitch. Chuỗi gãy: 2 nốt đi xuống rất nhẹ | Viền đỏ + ✗, không lắc | Viền + ✗ |
| 10 | **Reveal answer** (sau khi sai, hoặc "Show answer") | Thẻ đúng: 2 nhịp pulse scale 1,03 (snap) + viền glow opacity. Thẻ khác: opacity 0,5, scale 0,98. Cách sai 350 ms để não kịp tách "mình sai" và "đáp án là" | chuông nhẹ (cùng tông với correct, thấp hơn 1 quãng tám) | Đổi opacity/viền tức thì | Giữ (thông tin cốt lõi) |
| 11 | **Combo trigger** ("joker wiggle") | Thẻ booster: punch scale 1,15 + rotateZ dao động ±6° (`punch`). Nhãn "+×0,5" bật lên `y −20px`, opacity 1→0 trong 600 ms. Lần lượt trái→phải, khoảng cách 160→120→90 ms (tăng tốc [10]) | "pop/ka-ching", +1 bán cung mỗi booster [8][10] | Nhãn fade tại chỗ, không wiggle | Hoãn tới khi rời vùng đọc |
| 12 | **Rare / Boss card** | Holo layer (mục 3.1) theo tilt. Idle biên độ ×1,5. **Entrance "slam"**: scale 1,4→1 (`punch`), opacity 0→1 trong 80 ms. Shake màn 3 px 180 ms. 8 hạt bụi. Boss: aura = ảnh blur sẵn, pulse opacity 0,4↔0,7 chu kỳ 2 s. Gyro tilt nếu người dùng đã bật | riser 400 ms + sub hit. Boss: drone thấp | Không slam/shake. Holo tĩnh (gradient cố định) | Holo tắt |
| 13 | **Drag / swipe** (flashcard Biết/Chưa) | `drag="x"`, `dragDirectionLock`, `touch-action: pan-y`. `rotateZ = x*0.06°` (chặn ±15°) cộng xoay theo vận tốc (mục 1.2c). Nhãn "Biết/Chưa" opacity = |x|/(0,3·W). Thả: `|x| > 0,3·W` **hoặc** `|vx| > 600 px/s` thì fly-out (#7), không thì về chỗ bằng `stiffness 500, damping 30`. Lúc giữ áp #3 (nhấc lên) | Vượt ngưỡng thì "tick" một lần (báo trước). Thả: deal/whoosh | Nút Biết/Chưa thay vuốt. Kéo vẫn được nhưng không xoay | Không áp dụng (flashcard không phải vùng đọc dài) |
| 14 | **Score count** (thẻ kết quả) | Mục 4.2. Chữ số lăn: mỗi digit là một cột `translateY` theo bội số chiều cao dòng (T/O), 0,4 s, lệch 50 ms mỗi digit [8] | tick đếm + ka-ching + "total" | Hiện số cuối ngay, 1 tick | — |
| 15 | **Reorder / Hub hand** | Thẻ chế độ ở Hub xếp quạt: rotateZ = (i − giữa)×3°, y = k·(i − giữa)² (tương tự `rotationInfluence` [4]). Kéo đổi chỗ: thẻ bị vượt chạy punch rotateZ 8° (Balatro 30°, vibrato 5 [2]; giảm vì thẻ to) | "card slide" | Đổi chỗ bằng fade | — |

### 5.4 Reduced motion: ba nấc

- **Nguồn tín hiệu**: `prefers-reduced-motion: reduce` (CSS C39 + JS SCR40 theo W3C [47]) **hoặc** toggle trong app (W3C cho phép "user preference" [47]). WCAG 2.3.3 yêu cầu chuyển động do tương tác phải tắt được, trừ khi nó thiết yếu [47]. Parallax được nêu là ví dụ không thiết yếu [47].
- **Full**: mọi thứ ở bảng trên.
- **Nhẹ** (mặc định khi OS bật reduce): cột RM. Không tilt, không idle, không shake, không xoay theo vận tốc, không parallax. Giữ fade/opacity ≤150 ms và đổi màu. Flip thành crossfade. Đếm số thành hiện ngay.
- **Tắt**: không chuyển động nào. Trạng thái đổi tức thì, giữ âm thanh và haptic (người dùng có thể tắt riêng).
- Tham chiếu: toggle Reduced Motion của Balatro bỏ đúng những thứ này: nền xoáy, "gyrating card motion", phần lớn juice [12]. Screenshake là tuỳ chọn riêng [13].

### 5.5 Tắt feel trong vùng đọc dài (Calm zone)

Lý do: tilt và idle làm chữ rung, hại legibility. Inscryption cũng ưu tiên đọc được trên hết [30][31].

- `data-feel="calm"` trên CardSlot. Tự gán khi:
  - nội dung thẻ > 240 ký tự,
  - thẻ thuộc passage Reading/Listening transcript,
  - đang ở **chế độ thi thử có giờ** (mặc định của Paper skin),
  - người dùng đang bôi chọn văn bản (`selectionchange`), hoặc
  - người dùng đang cuộn bên trong thẻ.
- Calm thì: tắt #1, #2, #2b, holo. Rút #5. Hoãn #11 và hạt. Giữ #3, #4, #8–#10 ở dạng viền/màu.
- Rời calm (cuộn ra, nộp bài): bật lại sau 400 ms, không "giật" về biên độ đầy đủ (lerp biên độ idle 0→1 trong 1 s).

### 5.6 Ngân sách hiệu năng cho iPhone

| Quy tắc | Lý do |
|---|---|
| Chỉ animate transform/opacity. Shadow, glow, aura là layer riêng | [46][41c] |
| Không animate `box-shadow`, `filter`, `background-position`, CSS variable | Repaint / không được tăng tốc [41c] |
| Không có `backdrop-filter` trên mặt lật. Không đặt grouping property lên `preserve-3d` | [43a][44] |
| Tối đa 1 thẻ holo, tối đa 6 thẻ idle cùng lúc, 1 flame canvas | Blend/filter tốn GPU mobile [36c] |
| `will-change` bật/tắt theo tương tác | [46] |
| Canvas: DPR ≤ 2, pool hạt (≤ 150), dừng loop khi không còn hạt | Pin/nhiệt (Balatro mobile bị than nóng máy [17b]) |
| Nền swirl (nếu dùng): `maxFPS 24–30`, pixel thấp, pause ngoài viewport, **không** chạy trong màn làm bài | [16] |
| Gyro: low-pass `α=0.15`, ghi trong rAF, gỡ listener khi rời màn | Tránh xử lý ở 60 Hz thừa |

### 5.7 Mỗi skin biến tấu cùng một kit

| Token / hành vi | **Paper** (thi thật) | **Phonk** | **Lofi** | **Pixel retro** |
|---|---|---|---|---|
| Ẩn dụ | Thẻ là tờ giấy thi, bàn gỗ | Thẻ là sticker neon trên nền tối, drift | Thẻ là polaroid hoặc ghi chú trên bàn học buổi tối | Thẻ là sprite 16-bit |
| tiltMax | 0–2° (gần như phẳng) | 13° / 16° (Hub) | 6° | 8°, **lượng tử hoá**: `round(angle/4)*4` → chỉ có 0/±4/±8° |
| Idle | Không (giấy nằm yên). Chỉ "thở" shadow opacity ±0,03 | ±4°, chu kỳ 4 s, bám nhịp BPM nhạc nếu có | ±2°, chu kỳ 9 s | `steps(4)` trên keyframes, biên độ 1 bước pixel |
| Vị trí | Mượt | Mượt + overshoot mạnh | Mượt, chậm | `Math.round(x/2)*2` px (lưới 2 px theo pixel art), có thể giới hạn ~15 fps cho phần trang trí, **input vẫn phản hồi ngay** |
| Spring | `snap` damping cao (ζ≈0,9): giấy không nảy | `punch` stiffness 1100, damping 16 | `soft` | Thay spring bằng `steps()` 3–4 khung |
| Flip | **Lật trang**: `rotateY` quanh `transform-origin: left`, 520 ms, lớp gradient tối (opacity) chạy qua mép | Lật nhanh 300 ms + motion blur giả (2 bản sao mờ dần bằng opacity) | Lật chậm 550 ms, ease mềm | 2D `scaleX` `steps(4)`, không 3D |
| Deal-in | Trượt từ chồng giấy, rotateZ ±1,5° | Lao từ ngoài màn vào kèm skid (overshoot), stagger 40 ms | Rơi nhẹ xuống bàn, stagger 90 ms | Bật lên từng khung (`steps`), stagger 80 ms |
| Correct | Dấu ✓ bút đỏ hiện bằng mask scaleX của lớp che. Không hạt | Punch mạnh, hạt neon, cowbell/808 | ✓ fade cùng một bông hoa nhỏ, tiếng Rhodes | Hạt vuông, nốt chiptune arpeggio |
| Wrong | Gạch chéo bút chì. Không lắc | Lắc 10 px, glitch 2 khung (dịch 2 bản sao) | Lắc 4 px chậm, desaturate | Lắc theo bước 2 px, tiếng "bup" square wave |
| Score | Chữ viết tay điểm bằng bút đỏ. **Không** chip × mult khi đang thi thật, chỉ hiện ở màn kết quả | Đầy đủ chip × mult, lửa, bass drop | Đếm chậm, không lửa, tiếng chuông gió | Chip/mult kiểu số 7 đoạn, CRT overlay tĩnh [8] |
| Rare/Boss | Con dấu "ĐỀ KHÓ" đập xuống (slam scale 1,3→1, không shake) | Slam + shake 4 px + bass | Ánh đèn bàn (glow opacity) | Viền nhấp nháy `steps(2)`, holo = dải màu cứng |
| Âm | Sột soạt giấy, bút chì, dập ghim | 808, cowbell, phonk vocal chop (rất ngắn) | Vinyl crackle nền rất nhỏ, Rhodes, gõ gỗ | Chiptune square/triangle, pitch theo pentatonic |
| Calm mặc định | **Luôn calm khi đang thi** | Calm ở Reading | Calm ở Reading | Calm ở Reading |

---

## 6. Gợi ý API hook (pseudo, chưa phải code của dự án)

```ts
// một ticker chung
const awake = new Set<CardRig>();
function tick(dt: number) { for (const r of awake) r.step(dt); }
const ease = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

class CardRig {
  tx=0; ty=0; rx=0; ry=0; rz=0;          // target tilt & current
  step(dt: number) {
    this.rx = ease(this.rx, this.tx, feel.tiltK, dt);
    this.ry = ease(this.ry, this.ty, feel.tiltK, dt);
    this.tiltEl.style.transform = `rotateX(${this.rx}deg) rotateY(${this.ry}deg)`;
    if (this.holo) this.holo.style.transform = `translate3d(${this.ry*4}%,${this.rx*4}%,0)`;
    if (Math.abs(this.rx-this.tx)+Math.abs(this.ry-this.ty) < 0.01) awake.delete(this); // ngủ
  }
}
// Pixel skin: lượng tử hoá trước khi ghi
const q = (deg: number, step = 4) => Math.round(deg / step) * step;
```

---

## 7. Quy trình đo thật (chưa làm trong đợt này)

1. iPhone thật (ưu tiên một máy cũ như iPhone 11/SE2) + Safari Web Inspector → Timelines (Layout & Rendering, JavaScript, Frames). Ghi 3 kịch bản: (a) 4 thẻ đáp án idle + chọn + correct; (b) vuốt 20 flashcard liên tục; (c) thẻ kết quả với flame + count.
2. Đạt khi: không frame nào > 16,7 ms ở (a) và (b). (c) cho phép tối đa 2 frame rớt. Không có "Paint" lặp lại mỗi frame trên thẻ (nếu có thì có thuộc tính đang repaint).
3. Đo nhiệt/pin: chạy phiên 45 phút giả lập. Không được nóng hơn hẳn so với khi tắt juice (cảm nhận tay + Battery Usage).
4. So từng nấc Full / Nhẹ / Tắt. Bật Settings → Accessibility → Reduce Motion để kiểm tra tự chuyển sang "Nhẹ".

---

## 8. Câu hỏi mở cho chủ dự án

- Có muốn dùng nền swirl kiểu Balatro ở Hub không? Nếu có thì **phải tự viết**, vì port nguyên bản là CC BY-NC-SA hoặc lấy từ source game [14].
- Mastery tiers kiểu Marvel Snap (frame break → parallax → animated) cho từng từ vựng: có đưa vào roadmap không? Phần này tốn công vẽ asset.
- Gyroscope: đồng ý "tắt mặc định, opt-in" chứ?

---

## Nguồn

**Balatro & Balatro-Feel**
- [1] mixandjam/Balatro-Feel (README, cây file, MIT) — https://github.com/mixandjam/Balatro-Feel · cây file: https://api.github.com/repos/mixandjam/Balatro-Feel/git/trees/main?recursive=1
- [2] CardVisual.cs — https://raw.githubusercontent.com/mixandjam/Balatro-Feel/main/Assets/Scripts/CardVisual.cs
- [3] Card.cs — https://raw.githubusercontent.com/mixandjam/Balatro-Feel/main/Assets/Scripts/Card.cs
- [4] CurveParameters.cs — https://raw.githubusercontent.com/mixandjam/Balatro-Feel/main/Assets/Scripts/_SciptableObjects/CurveParameters.cs
- [5] ShaderCode.cs — https://raw.githubusercontent.com/mixandjam/Balatro-Feel/main/Assets/Scripts/ShaderCode.cs
- [6] HorizontalCardHolder.cs — https://raw.githubusercontent.com/mixandjam/Balatro-Feel/main/Assets/Scripts/HorizontalCardHolder.cs
- [7] 80.lv, "Balatro's card movements & shaders recreated in Unity" — https://80.lv/articles/balatro-s-card-movements-shaders-recreated-in-unity
- [8] Blake Crosley, "Balatro" design guide — https://blakecrosley.com/guides/design/balatro
- [9] GamesRadar, LocalThunk và hiệu ứng lửa — https://www.gamesradar.com/games/roguelike/after-winning-big-at-the-game-awards-and-taking-hours-of-our-time-in-2024-balatro-creator-reveals-their-most-productive-night-resulted-in-one-of-the-games-most-satisfying-features
- [10] AV Club, "Balatro Hones the Art of Making Numbers Go Up" — https://www.avclub.com/balatro-hones-the-art-of-making-numbers-go-up
- [11] GMTK, "Balatro's 'Cursed' Design Problem" — https://gmtk.substack.com/p/balatros-cursed-design-problem
- [12] Press Start, patch notes (Reduced Motion) — https://press-start.com.au/news/2024/04/08/the-latest-balatro-update-has-some-massive-changes-that-should-make-winning-easier/
- [13] Steam Community, thảo luận screenshake/nền — https://steamcommunity.com/app/2379780/discussions/0/4201364375109001844
- [13b] Godot Shaders, "Balatro card tilt" — https://godotshaders.com/shader/balatro-card-tilt/
- [14] Godot Shaders, "Balatro Background Shader" — https://godotshaders.com/shader/balatro-background-shader/
- [15] Godot Shaders, "Balatro Original Fire Shader" (CC0) — https://godotshaders.com/shader/balatro-original-flame-shader/
- [16] CSSScript, balatroShader.js — https://www.cssscript.com/balatro-shader-webgl/
- [17] Engadget, "Balatro is an almost perfect mobile port" — https://www.engadget.com/gaming/balatro-is-an-almost-perfect-mobile-port-163050971.html
- [17b] App Store, Balatro (review người dùng về nhiệt/pin) — https://apps.apple.com/us/app/balatro/id6502453075
- [18] Shacknews, Balatro mobile impressions — https://shacknews.com/article/141549/balatro-mobile-impressions
- [19] Defold forum, community challenge recreate Balatro effects — https://forum.defold.com/t/community-challenge-recreate-balatro-card-effects-in-defold/76854
- [20b] CodePen, Pokemon Card Holo Effect (simeydotme) — https://codepen.io/simeydotme/pen/PrQKgo
- [20c] 21st.dev, Balatro background component (giấy phép không ghi) — https://21st.dev/@deleted_reactbits/components/balatro

**Game thẻ khác**
- [21] Godot card-game skill (fan layout) — https://skills.sh/thedivergentai/gd-agentic-skills/godot-genre-card-game · CSS card fan: https://www.wearedevelopers.com/magazine/656-creating-a-3d-card-fan-with-css-transforms
- [21b] Godot docs, Beziers, curves and paths — https://docs.godotengine.org/en/stable/tutorials/math/beziers_and_curves.html
- [21c] Godot Asset Library, TargetingArrow2D — https://godotengine.org/asset-library/asset/5219
- [22] Hearthstone Wiki, Legendary — https://hearthstone.wiki.gg/wiki/Legendary
- [23] Hearthstone Wiki, Card pack — https://hearthstone.wiki.gg/wiki/Card_pack
- [24] Hearthstone Wiki, Golden card — https://hearthstone.wiki.gg/wiki/Golden_card
- [25] Blizzard, đội âm thanh Hearthstone — https://hearthstone.blizzard.com/en-us/blog/23964694/
- [26] ScreenHub, "Making Magic: Behind the VFX… of Hearthstone" — https://www.screenhub.com.au/news/features/making-magic-behind-the-vfx-that-empowers-the-players-of-hearthstone-262603-1429647/
- [27] Upcomer, Marvel Snap card upgrades — https://upcomer.com/what-does-upgrading-cards-do-in-marvel-snap-card-upgrades-and-levels-explained/
- [28] Snap.fan, Infinity Splits and Frame Breaks — https://snap.fan/news/infinity-splits-and-frame-breaks/
- [29] GamesHub, Kent-Erik Hagman về thiết kế Marvel Snap — https://www.gameshub.com/?p=31692
- [30] Game Rant, phỏng vấn Inscryption — https://gamerant.com/inscryption-interview-horror-genre-medium-blending-world-design/
- [31] Game Developer, Inscryption – Daniel Mullins Games — https://gamedeveloper.com/design/inscryption---daniel-mullins-games
- [32] DiGRA paper về Inscryption (skeuomorphic) — https://dl.digra.org/index.php/dl/article/download/2474/2467/2503
- [32b] Edge (PressReader) về tay bài vật lý — https://www.pressreader.com/australia/edge/20201231/283944590262789
- [33] Dot Esports, Pokémon TCG Pocket hands-on — https://dotesports.com/?p=1316626
- [33b] The Pokémon Company, giới thiệu TCG Pocket — https://corporate.pokemon.co.jp/en/topics/detail/t-28/
- [33c] Inverse, Pokémon TCG Pocket collecting — https://inverse.com/gaming/pokemon-tcg-pocket-collecting-cards
- [34] Unity, Card Shark case study — https://unity.com/resources/card-shark-case-study
- [34b] PC Gamer, Best Design 2022: Card Shark — https://www.pcgamer.com/best-design-2022-card-shark
- [34c] GameSkinny, Cult of the Lamb tarot cards — https://www.gameskinny.com/tips/cult-of-the-lamb-how-to-get-tarot-cards-and-their-effects/
- [34d] Wikipedia, Monster Train — https://en.wikipedia.org/wiki/Monster_Train
- [34e] Wikipedia, Hand of Fate — https://en.wikipedia.org/wiki/Hand_of_Fate_(video_game)
- [35] itch.io, bình luận Luck be a Landlord — https://trampolinetales.itch.io/luck-be-a-landlord/comments?before=16

**Web**
- [36] simeydotme/pokemon-cards-css (GPL-3.0) — https://github.com/simeydotme/pokemon-cards-css
- [36b] CSS-Tricks, Holographic Trading Card Effect — https://css-tricks.com/holographic-trading-card-effect/
- [36c] OpenReplay, Creating holographic effects with CSS (chi phí blend/filter trên mobile) — https://blog.openreplay.com/creating-holographic-effects-css/
- [37] hover-tilt props — https://hover-tilt.simey.me/options/props/
- [38] vanilla-tilt.js — https://github.com/micku7zu/vanilla-tilt.js · [38b] https://bundlephobia.com/package/vanilla-tilt
- [39] Atropos docs — https://atroposjs.com/docs · [39b] https://bundlephobia.com/package/atropos
- [40] @use-gesture/react bundle — https://bundlephobia.com/package/@use-gesture/react
- [41] Motion transitions — https://motion.dev/docs/react-transitions · [41b] drag: https://motion.dev/docs/react-drag · [41c] performance: https://motion.dev/docs/performance · [41d] spring: https://motion.dev/docs/spring
- [42] framer-motion drag types (dragElastic mặc định 0,5) — https://unpkg.com/framer-motion@6.3.5/types/gestures/drag/types.d.ts
- [43a] WebKit bug 249952 (backdrop-filter phá backface-visibility) — https://bugs.webkit.org/show_bug.cgi?id=249952
- [43b] WebKit bug 263255 (dissolve) — https://bugs.webkit.org/show_bug.cgi?id=263255
- [43c] WebKit bug 245231 (flicker cột) — https://bugs.webkit.org/show_bug.cgi?id=245231
- [43d] Blocs forum, sửa backface bằng translateZ — https://forum.blocsapp.com/t/css-backface-visibility-issue-solved/20229
- [43e] Webflow forum, cần -webkit-backface-visibility — https://discourse.webflow.com/t/backface-hidden-not-working/125418
- [44] MDN, transform-style (grouping properties) — https://developer.mozilla.org/en-US/docs/Web/CSS/transform-style
- [45] MDN, DeviceOrientationEvent.requestPermission() — https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static · secure context: https://bugs.webkit.org/show_bug.cgi?id=203287
- [45b] WebKit bug 269706 (bị từ chối sau Worker) — https://bugs.webkit.org/show_bug.cgi?id=269706
- [46] web.dev, How to create high-performance CSS animations — https://web.dev/articles/animations-guide
- [47] W3C, Understanding SC 2.3.3 Animation from Interactions — https://w3c.github.io/wcag/understanding/animation-from-interactions.html
- [48] howler (npm) — https://npmjs.com/package/howler
- [49] Audiokinetic, Approaching UI Audio from a UI Design Perspective – Part 2 — https://www.audiokinetic.com/en/approaching-ui-audio-ui-design-perspective-2
- [49b] A Sound Effect, game audio immersion (fatigue, nuisance score) — https://asoundeffect.com/game-audio-immersion/
- [50] GDC Vault, Juice It or Lose It — https://gdcvault.com/play/1016487/Juice-It-or-Lose · Don't Juice It or Lose It — https://gdcvault.com/play/1020861/Don-t-Juice-It-or
- [51] Duolingo, streak milestone design & animation — https://blog.duolingo.com/streak-milestone-design-animation/
- [52] Quizlet Help, Studying with Flashcards — https://help.quizlet.com/hc/en-au/articles/360030988091-Studying-with-Flashcards
- [52b] Quizlet press release, swipe studying — https://prnewswire.com/news-releases/quizlet-unveils-new-swipe-studying-and-advanced-content-creation-features-300934213.html
- [53] Anki Manual, Studying — https://docs.ankiweb.net/studying.html
- [53b] Ionic issue #29942 (haptic iOS bằng checkbox switch) — https://github.com/ionic-team/ionic-framework/issues/29942
- [53c] Can I use, navigator.vibrate — https://caniuse.com/mdn-api_navigator_vibrate
- [53d] Software Mansion, Haptic feedback on the web — https://swmansion.com/blog/haptic-feedback-on-the-web-why-the-web-deliberately-refuses-to-be-as-tactile-as-native-apps
