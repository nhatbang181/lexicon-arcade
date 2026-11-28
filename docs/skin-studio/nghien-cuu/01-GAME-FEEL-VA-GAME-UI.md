# 01 — Game Feel & Game UI: nguyên tắc, số đo, tham khảo, Juice Budget

> Dự án: IceElse (React 19 · Tailwind 4 · motion/react · howler · canvas particle tự viết · PWA · iPhone Safari)
> Mục đích: biến UI từ "SaaS card + đổi bảng màu" thành thứ **bấm vào thấy sướng như chơi game**, mà vẫn học được 45 phút không mệt.
> Ngày nghiên cứu: 28/11/2026. Người làm: researcher agent. Không sửa code, không tải file.

**Ký hiệu độ tin cậy** (ghi sau mỗi con số):
- **[P]** nguồn chính (tài liệu chính thức, bài của chính tác giả, paper, tiêu chuẩn).
- **[S]** nguồn thứ cấp (blog phân tích, bản dựng lại, tóm tắt video). Dùng làm điểm xuất phát, phải tự chỉnh bằng tay.
- **[Đ]** đề xuất của researcher, suy ra từ nguồn, **chưa ai đo** trên IceElse. Cần chỉnh khi prototype.

Số trong ngoặc vuông `[n]` = mục trong danh sách nguồn cuối file.

---

## 0. Tóm tắt 10 dòng

1. Ngưỡng "tức thì" là **~100 ms** [P: 3, 12]. Mọi tap phải có phản hồi hình ảnh ngay khung hình đầu (≤16 ms) và âm thanh trong **≤50 ms** [Đ]. Âm thanh không được đến sớm hơn hình >45 ms hay trễ hơn >125 ms [P: 15].
2. UI tween: **100 ms** cho phản hồi nhỏ, **200–300 ms** cho đổi màn, **≤400 ms** mới là trần; vào lâu hơn ra [P: 12]. Emil Kowalski: UI < 300 ms, nút ấn scale **0.97** [P: 13].
3. Hitstop: nhẹ 2–4 frame (33–67 ms), vừa 5–8 (83–133 ms), nặng 8–12 (133–200 ms), >20 frame trông như lỗi [S: 8]. Celeste: dừng 4 frame mỗi lần dash [S: 10].
4. Screen shake chuẩn: mô hình **trauma 0..1, độ lắc = trauma²**, nhiễu Perlin, tự giảm dần [S: 9]. Biên độ cho UI phẳng: ±2 / ±4 / ±8 px theo cấp sự kiện [S: 18].
5. **Kao 2020 (N = 3018)**: juice "None" và "Extreme" đều làm giảm thời gian chơi, trải nghiệm, động lực và cả **hiệu suất** so với "Medium/High" [P: 6]. → Nhắm mức vừa–cao, có trần.
6. Balatro dạy: **phản hồi tỉ lệ với độ lớn** (shake/âm/flash to dần theo điểm), **pitch tăng dần** theo từng lá (C-D-E-F-G), số **lăn** từng chữ số lệch nhau 50 ms [S: 18].
7. Animation **không bao giờ chặn input**: giao diện phải "responsive, interruptible, redirectable" [S: 27]. Dùng spring giữ vận tốc khi bị ngắt (motion `visualDuration`) [P: 25].
8. iOS: **không có `navigator.vibrate`** [S: 33, 34]. Mẹo `<input type=checkbox switch>` cho haptic trên iOS 18 là hack, dễ hỏng [S: 33]. Web Audio bị tắt bởi nút gạt im lặng, trừ khi đặt `navigator.audioSession.type = "playback"` [P/S: 32].
9. GSAP **miễn phí toàn bộ plugin** từ 30/04/2025 (Webflow mua lại), trừ khi làm công cụ dựng animation kiểu visual builder [P: 21]. Không cần cho IceElse vì đã có motion.
10. Bẫy riêng của app luyện IELTS: **SFX không được chồng lên audio Listening**; skin Paper (thi thật) phải tắt juice trong lúc làm bài, chỉ "bung" ở màn kết quả [Đ].

---

## (A) 20 nguyên tắc game feel có số đo

### A1. Phản hồi trong 100 ms, hình ảnh ngay khung hình đầu
- **Số đo:** 100 ms là ngưỡng dưới cảm nhận được chuyển động, "gần như tức thì" [P: 12]. Swink mô tả chu kỳ tri giác khoảng ~100 ms; game nên phản hồi ít nhất mỗi ~100 ms [S: 3]. Tài liệu HCI: tối đa 100 ms cho phản hồi đơn giản như tiếng click sau khi nhấn nút ảo, 200 ms cho phản hồi phức tạp hơn [P: 14].
- **Web:** gắn phản hồi vào `pointerdown`, không chờ `click` (click chỉ bắn lúc nhấc tay). Đổi trạng thái `:active` bằng CSS (chạy ở compositor), không chờ React re-render. [Đ]
- **Áp dụng:** nút đáp án phải lún xuống ngay khi chạm. Chấm đúng/sai có thể chậm 0–80 ms (cố ý, xem A7), nhưng **cảm giác chạm** thì không được chậm.

### A2. Âm thanh khớp hình: cửa sổ +45 / −125 ms
- **Số đo:** ITU-R BT.1359: ngưỡng **phát hiện** lệch là âm đến sớm 45 ms hoặc trễ 125 ms; ngưỡng **chấp nhận được** là +90 / −185 ms [P: 15]. Nghiên cứu nhạc cụ số: âm thanh phản hồi lý tưởng 20–70 ms [P: 14]. Phản hồi quá sớm (<20 ms) có thể làm hỏng cảm giác đồng thời (Kaaresoja, trích lại) [S: 14].
- **Mục tiêu IceElse:** chạm → tiếng ≤ 50 ms. Muốn vậy phải dùng **Web Audio với AudioBuffer đã giải mã sẵn**. HTML5 `<audio>` trên iOS trễ hơn và mỗi node phải mở khóa riêng (howler giữ pool 10 node) [P: 31]. [Đ]
- **iOS:** `baseLatency` có từ iOS Safari 14.5, `outputLatency` từ 18.4 [P: 30]. Đọc 2 giá trị này lúc khởi động. Nếu tổng > 60 ms, dời âm "đúng" sớm lên để bù. [Đ]

### A3. Thời lượng tween theo kích thước và tần suất
| Loại | Thời lượng | Nguồn |
|---|---|---|
| Phản hồi nhỏ (toggle, checkbox, nút ấn) | ~100 ms (nút ấn 100–160 ms) | [P: 12], [S: 13] |
| Đổi màn lớn (modal, panel) | 200–300 ms | [P: 12] |
| Di chuyển rất lớn trên màn to | ≤ 400 ms; ≥ 500 ms là "lê thê" | [P: 12] |
| Ra màn | ngắn hơn lúc vào (vd. vào 300 → ra 200–250 ms) | [P: 12] |
| UI nói chung | < 300 ms. Thí nghiệm: select 180 ms nhạy hơn 400 ms | [P: 13] |
- **Quy tắc tần suất:** thứ gì càng hay thấy thì càng phải ngắn và kín đáo [P: 12]. Trong phiên 45 phút, nút đáp án bị bấm hàng trăm lần → 100–150 ms. Màn kết quả chỉ xuất hiện 1 lần → được dài 1.5–3 s. [Đ]

### A4. Easing: ease-out mặc định, overshoot cho "pop", spring cho thứ bị kéo hoặc ngắt
- **Ease-out** cho phần tử vào/ra: bắt đầu nhanh nên *cảm giác* nhanh hơn dù cùng 300 ms. Nên dùng curve tự chỉnh vì curve CSS có sẵn "quá yếu" [P: 13].
- **Overshoot cho pop:** `cubic-bezier(0.34, 1.56, 0.64, 1)` vượt nhẹ ~10% rồi về; dùng cho số lăn và huy hiệu [S: 18].
- **Spring trong motion:** `bounce` mặc định 0.25 (0 = không nảy), `duration` mặc định 0.3 s. **`visualDuration`** vừa cho kiểm soát thời gian vừa giữ vận tốc khi bị ngắt [P: 25]. Apple khuyên damping = 1 (không nảy) cho đa số UI, chỉnh bằng damping/response thay vì đặt thời lượng cứng [S: 27].
- **Bảng spring đề xuất** [Đ]:
  - UI thường: `{ type:"spring", visualDuration:0.22, bounce:0 }`
  - Nút/thẻ "nảy": `visualDuration:0.3, bounce:0.35`
  - Huy hiệu, rank: `visualDuration:0.45, bounce:0.5`
  - Skin Pixel: không dùng spring, dùng `steps(4)` hoặc `steps(6)`.

### A5. Nút ấn: scale 0.95–0.98, không bao giờ mọc ra từ scale(0)
- **Số đo:** `:active { transform: scale(0.97) }` [P: 13]; khoảng hợp lý 0.95–0.98, transition 160 ms ease-out [S: 13]. Phần tử xuất hiện nên bắt đầu từ scale ≥ 0.9 (ví dụ 0.93), **không từ 0** [P: 13]. `transform-origin` đặt tại điểm kích hoạt (popover mọc ra từ nút bấm) [P: 13].
- **Thêm cho "game":** ấn thì scaleY 0.94 / scaleX 1.03 (squash), nhả thì overshoot 1.04 rồi về 1 trong ~180 ms. Bóng đổ rút từ 4 px xuống 1 px khi lún, kiểu nút cứng 3D của Duolingo. [Đ]

### A6. Anticipation → Action → Follow-through, squash & stretch giữ thể tích
- Lấy từ 12 nguyên tắc hoạt hình Disney; Swink liệt kê "Appealing Reaction": chuyển động phải dễ chịu dù ở bất kỳ ngữ cảnh nào [P: 2]. Survey game feel xếp follow-through, trail, idle animation vào nhóm "Support" [P: 4].
- **Squash & stretch:** giữ `scaleX × scaleY ≈ 1` để vật trông có khối. Ví dụ đồng xu bay vào ví: stretch (0.85, 1.18) khi bay, squash (1.2, 0.83) lúc chạm, về (1, 1) sau ~120 ms. [Đ]
- **Nhịp 3 pha cho nút "Nộp"** [Đ]:
  - Anticipation: lún 0.96 trong 60 ms.
  - Action: thẻ câu hỏi trượt hoặc lật trong 180 ms.
  - Follow-through: thẻ vượt 6 px rồi về, bóng đổ dao động 1 lần, khoảng 120 ms.

### A7. Hitstop / "khoảnh khắc khóa" — dừng hình rất ngắn đúng lúc tác động
- **Số đo:** game hành động: nhẹ 2–4 frame, vừa 5–8, nặng/parry 8–12, boss 12–20; >20 frame trông như bị treo [S: 8]. Street Fighter V được ghi lại là 8/12/15 frame cho đòn nhẹ/vừa/mạnh [S: 8]. Celeste: khựng 4 frame mỗi lần dash [S: 10]. Hitstop là 1 trong 3 yếu tố ảnh hưởng mạnh nhất tới cảm giác "trúng", cùng với độ ăn khớp âm thanh và camera [P: 7].
- **Chuyển sang quiz** (60 fps, 1 frame = 16.7 ms) [Đ]:
  - Đúng thường: thẻ đứng yên **50–70 ms** ngay khi chấm rồi mới bung xanh/hạt.
  - Mốc combo (x5, x10): **100–130 ms**, kèm âm "bass hit" đúng frame bung.
  - Rank S ở màn kết quả: **150–200 ms** khựng trước khi đóng dấu.
  - Sai: **không hitstop**. Cái sai không nên có cảm giác "đã tay".
- **Quy tắc:** hitstop chỉ dừng *animation*, **không dừng input**. Nếu người học chạm "Tiếp" trong lúc khựng thì bỏ qua phần còn lại.

### A8. Screen shake: trauma², nhiễu mượt, nhỏ và có thể tắt
- **Mô hình Eiserloh (GDC 2016):** biến `trauma` ∈ [0, 1], sự kiện cộng thêm trauma, trauma tự giảm theo thời gian. Độ lắc = **trauma²** vì tăng tuyến tính "không đã" [S: 9]. Offset x, y, góc lấy từ **nhiễu Perlin**, không dùng random thuần [S: 9]. Survey: shake nên dựng bằng lerp/easing, và lắc có hướng thì truyền được thông tin [P: 4].
- **Biên độ cho UI phẳng** (Balatro dựng lại) [S: 18]: nhỏ ±2 px/0.2 s; vừa ±4 px/0.3 s; lớn ±8 px + ±1°/0.5 s.
- **Trần cho IceElse** [Đ]:
  - Rung **khung thẻ hoặc vùng chơi, không rung cả viewport** (đỡ say).
  - Mobile: tối đa 6 px, xoay ≤ 0.8°.
  - Tần suất: ≤ 1 lần mỗi 20 s trong phiên học.
  - Có thanh trượt 0–100% như Halo Infinite [P: 37].

### A9. Phản hồi tỉ lệ với độ lớn (magnitude scaling)
- Balatro: shake to dần theo ngưỡng điểm (≤1.000 / >1.000 / >10.000), vượt ngưỡng thì có bass drop và flash [S: 18]. Người chơi "cảm" được tay bài mạnh trước khi đọc số.
- **IceElse** [Đ]: cường độ = f(combo, độ khó câu, tốc độ trả lời). Đúng thường: tier 1. Combo x5: tier 2. Câu khó hoặc band 7+: tier 3. Hoàn thành phiên ≥ 90%: tier 4. Mỗi tier cộng thêm **một lớp** (âm → hạt → shake → flash), không chỉ to hơn cùng một lớp.

### A10. Pitch tăng dần cho chuỗi (ascending pitch)
- Balatro: mỗi lá được tính điểm phát nốt cao hơn một bậc (C, D, E, F, G) [S: 18]. Đây là "toy" âm thanh rẻ nhất: tai tự đoán được nốt tiếp theo, đúng thì thỏa mãn.
- **IceElse** [Đ]: combo n phát nốt thứ n của **thang ngũ cung** (pentatonic: không bao giờ chỏi). Hết thang thì lên quãng tám, trần 2 quãng tám. Mất combo thì về nốt gốc, phát 1 nốt thấp nhẹ, không phát "buzz" sai.

### A11. Số "lăn" và "pop"
- Balatro dựng lại: mỗi chữ số lăn như cuộn máy slot, transition 0.4 s với overshoot, các chữ số lệch nhau 50 ms [S: 18]. Joker kích hoạt lần lượt trái → phải, mỗi cái nảy một nhịp, cả chuỗi ~300 ms [S: 18].
- **IceElse** [Đ]:
  - XP/điểm đếm lên trong 400–900 ms (log theo độ lớn), ease-out, có tiếng "tick" mỗi bước, tối đa 12 tick/s.
  - Kết thúc bằng pop scale 1.0 → 1.18 → 1.0 (~200 ms).
  - Dùng `font-variant-numeric: tabular-nums` để số không nhảy ngang.

### A12. Xếp nhiều kênh phản hồi, nhưng có trần
- "Juice it or lose it" (GDC Europe 2012): giữ nguyên luật Breakout, chỉ thêm tween, màu, particle, shake, âm thanh [S: 5]. Balatro chồng nhiều kênh lên mỗi sự kiện tính điểm; không kênh nào gánh một mình [S: 18].
- **Nhưng:** Kao 2020 (N = 3018) cho thấy juice "Extreme" tệ ngang "None" [P: 6]. Survey: màn hình quá nhiều juice làm khó nhận ra thứ gì quan trọng về luật chơi [P: 4]. Infographic "juicy" chỉ tăng nhẹ engagement, còn trí nhớ ngắn hạn thì lẫn lộn [P: 20].
- **Quy tắc IceElse** [Đ]: tối đa **3 kênh đồng thời** cho sự kiện lặp lại (đúng/sai), tối đa **5 kênh** cho sự kiện hiếm (xong phiên, lên level).

### A13. Có biến thể mà vẫn dự đoán được (Novelty + Predictable Results)
- Swink: "Predictable Results" (cùng input → cùng kiểu kết quả) và "Novelty" (cùng input cho kết quả *hơi khác* để khỏi nhàm) [P: 2].
- **Âm thanh:** đổi pitch hoặc âm lượng nhẹ, hoặc xoay vòng ≥ 4 biến thể [S: 28]. Đổi pitch quá tay nghe như "chipmunk" [S: 28]. Âm cần nhận diện (đúng/sai) phải giữ bản sắc, đừng random vì random [S: 28].
- **Đề xuất** [Đ]: pitch ±3% (khoảng ±0.5 semitone) cho tap, ±1.5% cho âm đúng. 3–4 biến thể round-robin, không lặp ngay biến thể vừa phát. Particle đổi góc ±15°, số hạt ±20%.

### A14. Tha thứ cho người chơi (forgiveness / input buffering)
- Celeste: coyote time, jump buffering, corner correction, cho walljump cách tường 2 px (super walljump ~5 px) [P: 11]. Celeste giới hạn coyote time 5 frame [S: 10]. Braid buffer phím nhảy 0.23 s [P: 4].
- **Quiz** [Đ]:
  - **Buffer:** chạm trong lúc animation chuyển câu thì ghi nhận và áp ngay khi câu mới sẵn sàng. Không bao giờ nuốt tap.
  - **Undo nhanh:** ở chế độ luyện (không phải Paper), cho đổi đáp án trong 400 ms sau khi chọn nếu chưa bấm "Nộp".
  - **Hitbox nút đáp án** ≥ 44×44 pt, padding vô hình rộng hơn khung vẽ.

### A15. Near-miss: "suýt đúng" phải khác "sai"
- Wordle (Scientific Reports 2024): lần đầu gặp kết quả "đang tới gần" làm tăng động lực và cảm xúc tích cực, giảm bực bội [S: 29]. Candy Crush: near-miss kích thích hơn thua (nhịp tim cao hơn) nhưng cũng bực hơn [S: 29].
- **IceElse** [Đ]: chính tả sai 1 ký tự, đúng từ loại nhưng sai thì, chọn được 2/3 ý → trạng thái **"Gần rồi!"** màu vàng hổ phách. Highlight đúng ký tự sai, âm 2 nốt đi lên nhưng dừng lưng chừng. **Không** đếm như đúng cho combo, nhưng **không phá** combo (tùy chế độ).

### A16. Để lại dấu vết (permanence)
- Nijman ("The Art of Screenshake", Vlambeer) lần lượt thêm vào: animation và âm thanh cơ bản, bớt máu địch, nổ to hơn, "permanence" (khói, xác còn lại), "meaning" (màn game over), slow motion [S: 1].
- **IceElse** [Đ]: mỗi câu đúng để lại một "con dấu", ô vuông hoặc mực trên thanh tiến độ, và giữ nguyên tới hết phiên. Skin Paper: vết bút chì đánh dấu ✓ trên lề. Pixel: ô gạch sáng đèn. Lofi: cây trong chậu lớn thêm 1 lá. Phonk: thanh EQ cao thêm. Màn kết quả "phát lại" toàn bộ dấu vết.

### A17. Combo, streak, cửa sổ thời gian
- Anki Killstreaks: các câu trả lời cách nhau **≤ 8 s** mới nối chuỗi; huy hiệu ở mốc 25 ("Tactical Nuke") và 50 ("Perfection") câu liên tiếp [P: 41].
- **Đề xuất** [Đ]:
  - Combo đếm số câu đúng liên tiếp, **không** phụ thuộc thời gian (IELTS không nên ép tốc độ).
  - "Hot streak" (đúng và nhanh hơn trung vị của người học) là lớp thưởng phụ.
  - Mốc hiển thị: x3 (chữ nhỏ), x5 (chữ to + âm), x10 (banner + hitstop), x20 (hiếm, có VFX đầy đủ).
  - Mất combo: thanh combo "vỡ" nhẹ trong 250 ms, chữ "x7 → 0" mờ đi. Không đỏ chói.

### A18. Rank chữ D → C → B → A → S (→ SS)
- Mẫu Devil May Cry/Hi-Fi Rush: rank leo thang theo phong độ, chữ to nghiêng hiện ở góc HUD. (Quan sát trên Game UI Database [P: 38].)
- **Đề xuất** [Đ]:
  - Rank cuối phiên = f(độ chính xác, combo dài nhất, độ khó). Ngưỡng ví dụ: S ≥ 95%, A ≥ 85%, B ≥ 70%, C ≥ 55%, còn lại D.
  - Lộ dần: tổng hợp (600 ms) → khựng 150 ms → chữ rank rơi từ scale 1.6 về 1.0 với bounce 0.5, có tiếng "đóng dấu" → flash viền 1 lần (không flash toàn màn, xem E2).

### A19. "Toy": UI tự nó vui khi chạm
- Swink: chuyển động phải dễ chịu ngay cả khi không có ngữ cảnh [P: 2]. Persona 5: menu có model 3D xoay rồi dừng ở một pose; Atlus làm cả công cụ riêng cho việc này [S: 16]. Hi-Fi Rush: mọi thứ, kể cả môi trường và UI, chuyển động theo nhịp nhạc [S: 17].
- **IceElse** [Đ]:
  - Linh vật hoặc icon trên Hub có idle (thở scale 1 → 1.02, chu kỳ 3–4 s) và phản ứng khi bị chạm (giật mình, quay lại).
  - Thẻ chủ đề nghiêng theo ngón tay ±6° (tilt).
  - Kéo thả có "sức nặng": vượt nhẹ khi thả.
  - Skin Phonk: viền, icon, nền pulse đúng BPM (scale 1 → 1.015 mỗi phách).

### A20. Đọc được trước, đẹp sau
- Persona 5 dùng **một màu nhấn đỏ duy nhất**, màu phụ chỉ cho HP/MP, đường trung tâm dẫn mắt, thông tin luôn ở phía nền trắng [S: 16]. Đạo diễn Hashino thừa nhận menu P5 lúc đầu "không đọc nổi", phải chỉnh rất nhiều [S: 16]. Hades 2 thêm menu giải thích rõ ràng, trong khi Hades 1 để người chơi tự đọc [S: 42].
- **IceElse** [Đ]: chữ đề bài và đáp án **không bao giờ** nghiêng, rung hay đổi font theo hiệu ứng. Juice chỉ nằm ở khung, nền, viền, HUD và lớp hạt. Contrast chữ ≥ 4.5:1 ở mọi skin, kể cả Pixel và Phonk.

---

## (B) Game tham khảo (19 game) — học được gì

Kho tra cứu:
- **Game UI Database** (gameuidatabase.com, Edd Coates). Bản 2.0 ra 8/2024, hơn 55.500 màn hình và video. Lọc theo loại màn, điều khiển, texture, pattern, HUD, màu… Miễn phí, không quảng cáo [P/S: 38].
- **Interface In Game** (interfaceingame.com). Có **clip video** UI, lọc theo nền tảng và thể loại [S: 39]. Hợp để xem *chuyển động*, thứ ảnh tĩnh không cho thấy.

| # | Game | Xem màn nào | Học được gì (1 câu) | Hợp skin |
|---|---|---|---|---|
| 1 | **Persona 5** | Menu chính, All-Out Attack, chuyển ngày | Bố cục chéo, một màu nhấn duy nhất và chữ cắt dán biến *menu* thành *trình diễn*; cái giá là phải chỉnh rất lâu cho đọc được [16, 43]. | Phonk |
| 2 | **Balatro** | Tính điểm, cửa hàng | Phản hồi tỉ lệ với điểm, số lăn, pitch tăng dần, lá bài lắc ±3° ngẫu nhiên: cả game chạy trên cảm giác "số đi lên" [18]. | Pixel, Phonk |
| 3 | **Hades** | Chọn boon (3 lựa chọn), Giếng Charon | Mỗi menu có animation hợp chủ đề, NPC phản ứng với hành động: thế giới "trả lời" người chơi [42]. | Lofi, Phonk |
| 4 | **Celeste** | Dash, chết/hồi sinh, Assist Mode | Tha thứ vô hình (coyote time, buffer, walljump 2–5 px) cộng hitstop 4 frame: khó mà không ức [10, 11]. | Pixel |
| 5 | **Hi-Fi Rush** | HUD, rank, môi trường | Mọi thứ khóa vào nhịp nhạc; UI cũng nhún theo phách, input đúng phách được thưởng thêm [17]. | Phonk |
| 6 | **Neon White** | Màn kết quả, huy chương thời gian | Kết quả hiện cực nhanh và nút "chơi lại" ở ngay đó: vòng lặp thử lại < 2 s gây nghiện. (Quan sát [38]) | Phonk |
| 7 | **Splatoon 3** | Lobby, kết quả trận | Mực, sơn, sticker làm *chất liệu* UI; kết quả đếm % như vẽ màu dần lên. (Quan sát [38]) | Phonk, Lofi |
| 8 | **Tetris Effect** | Gameplay, chuyển giai đoạn | Âm thanh được đồng bộ với từng hành động và lớp lên nhạc nền nên vẫn "là nhạc" [44]. | Lofi |
| 9 | **Cuphead** | Màn "Knockout!", chọn level | Chữ thông báo to, chuyển màn bằng iris/khung phim: chuyển cảnh là một phần bản sắc. (Quan sát [38]) | Paper (bản vintage) |
| 10 | **Slay the Spire** | Bản đồ, phần thưởng sau trận | Bản đồ nhánh rõ ràng và phần thưởng chọn 1 trong 3: lựa chọn ngắn gọn sau mỗi "trận". (Quan sát [38]) | Paper |
| 11 | **Rhythm Heaven** | Chấm điểm cuối màn | Lời phê bằng chữ ("Superb", "OK", "Try again") cộng một câu nhận xét cụ thể: phản hồi có tính *người*. (Quan sát) | Lofi |
| 12 | **Pokémon** (Gen 3–5) | Hộp thoại, thanh EXP, lên level | Thanh EXP chạy đầy kèm âm tăng dần, lên level có jingle riêng: mẫu chuẩn của "level up". (Quan sát [38]) | Pixel |
| 13 | **Animal Crossing: NH** | NookPhone, hộp thoại | Âm "animalese", UI bo tròn, phản hồi hiền: chill mà vẫn rất xúc giác. (Quan sát [38]) | Lofi |
| 14 | **Undertale** | Hộp thoại, chiến đấu | Mỗi nhân vật có "blip" thoại riêng, chữ rung khi sợ: chữ cũng biết diễn. (Quan sát) | Pixel |
| 15 | **Inscryption** | Bàn chơi, cân điểm | Cái cân vật lý thay thanh máu: biến chỉ số thành *vật thể* trên bàn. (Quan sát) | Paper |
| 16 | **Peggle** | Cú đánh cuối "Extreme Fever" | Slow motion và zoom vào quả cuối, nhạc "Ode to Joy": khoảnh khắc chiến thắng được dàn dựng. (Kinh điển juice, quan sát) | Mọi skin, cho màn kết quả |
| 17 | **Devil May Cry 5** | Rank D→SSS | Rank chữ leo thang ngay trên HUD; hitstop chỉ dùng cho đòn nặng (DMC5) [8]. | Phonk |
| 18 | **Nuclear Throne** (Vlambeer) | Bắn, nổ, màn chết | Bài mẫu của "Art of Screenshake": shake, khói tồn tại lâu, màn game over có ý nghĩa [1]. | Pixel |
| 19 | **Monster Hunter** | Đòn trúng | Hitstop là "cảm giác trúng"; bỏ đi là người chơi phàn nàn ngay (bản Wilds) [8]. | Tham khảo nguyên lý |

> Lưu ý: dòng ghi "Quan sát" là nhận xét của researcher khi xem tư liệu, không có nguồn văn bản mô tả riêng. Hãy mở Game UI Database hoặc Interface In Game và tìm theo tên game để kiểm chứng bằng hình hoặc clip.

---

## (C) App học & website "award" có cảm giác game

### C1. App học / web luyện tập

| App | Đúng/sai | Kết quả phiên / streak / chuyển màn | Học được gì cho IceElse |
|---|---|---|---|
| **Duolingo** | Nhân vật phản ứng theo đúng/sai: nhân vật thế giới chuyển sang "trạng thái phản ứng" sau mỗi câu [S: 23]. Duo vỗ cánh khi đúng; Lily vỗ tay chậm, mỉa mai khi sai [S: 24]. | Mốc streak: chim phượng hoàng **biến hình như "power up"**; animation thử nhiều bản rough trước khi chỉnh nhịp [P: 22]. Hệ "Maker" gồm rig nhân vật và khối animation dùng lại được [S: 19]. Nhân vật làm bằng Rive [P: 19]. | Phản hồi bằng **nhân vật có cảm xúc** mạnh hơn dấu ✓; mốc lớn = biến hình; "mọi animation phải có nhịp, kể cả khi không có tiếng". |
| **Brilliant** | Ăn mừng ngay trong bài khi đúng, động viên khi đang gặp khó [S: 26]. Nhân vật Koji phản ứng khác nhau tùy bạn làm dễ dàng hay phải vật lộn [P: 26]. | Redesign 2023 chuyển từ Lottie, After Effects và code native sang Rive; designer làm state, dev chỉ cần gọi state [P: 26]. | Phản ứng theo **mức nỗ lực**, không chỉ đúng/sai: vật lộn mà đúng thì khen to hơn. |
| **Riiid (Santa TOEIC)** | Đúng: khối lập phương phản ứng sống động. Sai: **rung nhẹ** để tránh cảm xúc tiêu cực [S: 26]. | n/a | Cái sai phải **nhẹ hơn** cái đúng, cả về thời lượng lẫn biên độ. |
| **Monkeytype** | Ký tự đổi màu tại chỗ; có 4 âm báo lỗi để chọn [S: 40]. | Màn kết quả: WPM, độ chính xác, raw WPM. Caret mượt có 4 mức (off/slow/medium/fast). 400+ theme, 16 kiểu âm gõ, âm lượng 0.0–1.0 [S: 40]. | **Cho người dùng chỉnh độ juice** (caret, âm, theme). Theme của họ là *bộ token*, giống điều IceElse muốn làm với skin. |
| **Kahoot** | Nhạc đếm giờ tạo áp lực; podium top 3 cuối game, auto-play giữ 5 s [P: 35]. | Nghiên cứu NTNU: **âm nhạc** ảnh hưởng đáng kể tới không khí lớp, điểm số ít ảnh hưởng hơn [P: 35]. Giáo viên tắt âm khi cần tập trung [P: 35]. | Âm nhạc là đòn bẩy mạnh nhất, **nhưng** phải tắt được khi cần tập trung (Listening!). |
| **Quizlet Match** | Mỗi cặp nối sai **cộng 1 s** vào thời gian; mỗi ván 6 cặp [P: 36]. | Đua với đồng hồ, có bảng xếp hạng. | Phạt nhỏ, rõ ràng, quy ra thời gian, **không** dùng màn đỏ hay âm buzz. |
| **Anki add-ons** | Puppy Reinforcement hiện ảnh GIF chó con khi đúng [S: 41]. Killstreaks: chuỗi ≤ 8 s, huy hiệu theo phong cách Halo/CoD [P: 41]. | Cộng đồng chia rẽ: có người ghét pop-up lòe loẹt vì sợ phân tâm [S: 41]. | Phải có **chế độ tập trung** (skin Paper) cho người không thích juice. |
| **Wordle** | Ô vàng là "đang tới gần" [S: 29]. | Lưới màu chia sẻ được. | Hiển thị near-miss theo **từng phần** của câu trả lời. |

### C2. Website "award" có tương tác như game (11 site)

Thang nặng trên mobile: 🟢 nhẹ (CSS/DOM, < 100 KB JS thêm) · 🟡 vừa (canvas 2D hoặc WebGL nhẹ) · 🔴 nặng (three.js scene đầy đủ, vài MB, nóng máy). Đánh giá nặng/nhẹ là của researcher [Đ].

| Site | Ghi nhận | Kỹ thuật | Mobile | Bài học cho IceElse |
|---|---|---|---|---|
| **Bruno Simon portfolio** (bruno-simon.com) | Developer SOTY + Users' Choice 2019 [P: 45] | Lái xe 3D WebGL, vật lý, đẩy vật để điều hướng | 🔴 | "Điều hướng là trò chơi"; quá nặng để làm Hub nhưng ý tưởng Hub-như-bản-đồ thì hay. |
| **Igloo Inc** (abeto) | SOTY + Developer SOTY 2024 [P: 45] | WebGL, băng/hạt, chuyển cảnh theo cuộn | 🔴 | Chuyển cảnh liền mạch giữa các phần. |
| **Messenger** (messenger.abeto.co) | SOTD, 7.92/10 [P: 45] | Game three.js trên hành tinh tí hon; nhẹ nhàng, giao thư | 🟡/🔴 | **Lofi game-feel**: chill mà vẫn chơi được. Tham khảo tông cho skin Lofi. |
| **Lusion v3** | Được Awwwards Annuals liệt kê là Site of the Year (năm chưa rõ) [P: 45] | WebGL, vật lý, con trỏ tương tác | 🔴 | Con trỏ, vật thể phản ứng có quán tính. |
| **Poolsuite FM** | Awwwards 7.45/10; giao diện mô phỏng Mac OS 9 [S: 46] | UI desktop thập niên 90 trên DOM, typography và pixel chuẩn thời đó, VHS | 🟢 | **Mẫu cho skin Pixel/retro**: chân thực ở chi tiết (font bitmap, cửa sổ, âm click). |
| **Josh W. Comeau blog** | Bài và thư viện `use-sound` [P: 47] | Spring, âm thanh khi bấm (howler), easter egg | 🟢 | Âm thanh nhỏ khi bấm nút tăng chất "xúc giác"; bản fork ghi < 1 KB gzip + ~10 KB tải bất đồng bộ [S: 47]. |
| **emilkowal.ski** | Bài "7 practical animation tips" [P: 13] | Tween ngắn, origin-aware, blur 2 px che chuyển cảnh | 🟢 | Bộ số đo vi tương tác đáng tin. |
| **Xapo Bank** (Awwwards inspiration) | Cursor + page transition + WebGL mouse [P: 45] | Con trỏ hút, chuyển trang | 🟡 | Chuyển trang có "vật thể chung" (shared element). |
| **The CubeHouse** (Awwwards inspiration) | Page transition, intro animation, tương tác bằng con trỏ [P: 45] | Intro có màn mở đầu | 🟡 | Màn intro ngắn tạo cảm giác "vào game". |
| **Dave Holloway** (Awwwards inspiration) | Logo/menu tương tác, cursor riêng, GSAP, blend mode [P: 45] | `mix-blend-mode`, chuyển trang About | 🟢 | Blend mode rẻ mà nhìn rất "đã" (hợp Phonk). |
| **Wake It Up** (Isadora Agency) | "A gamified web experience", minh họa, trang đơn [P: 45] | Minh họa và animation theo cuộn | 🟡 | Biến nội dung tuyến tính thành hành trình. |

> Lưu ý Awwwards 2025: kết quả tìm kiếm có huy hiệu "Site Of The Year 2025" gần các mục *Women At Work* (Trione) và *Tandem* (Oimachi), nhưng **chưa xác minh** từ trang công bố chính thức [45].

**Kết luận C:** Site award nặng (WebGL đầy đủ) **không phù hợp** iPhone đang học 45 phút: nóng máy, tốn pin. IceElse nên lấy *ngôn ngữ chuyển động* (shared element, con trỏ có quán tính, blend mode, retro chân thực) và thực hiện bằng DOM, CSS hoặc canvas 2D. [Đ]

---

## (D) Công cụ / thư viện: kích thước & khuyến nghị

| Công cụ | Kích thước | Hỗ trợ Safari/iOS | Khuyến nghị cho IceElse |
|---|---|---|---|
| **motion/react** (đang dùng) | `motion` component ~43 KB; `m` + `LazyMotion` ~5 KB lúc render đầu; `domAnimation` +24 KB; `domMax` +38 KB; `useAnimate` mini **3.3 KB** (chỉ WAAPI), hybrid 23 KB [P: 25] | Tốt | **Giữ.** Chuyển sang `LazyMotion` + `m` để giảm bundle đầu. Spring dùng `visualDuration` để giữ vận tốc khi bị ngắt [P: 25]. |
| **WAAPI** (`element.animate`) | 0 KB | Tốt | Dùng cho micro-feedback lặp hàng trăm lần (nút ấn, rung nhẹ), tránh re-render React. |
| **CSS `@property`** | 0 KB | Safari **16.4+**; Baseline Newly Available từ 9/7/2024 [P: 49] | **Dùng** để tween màu trong gradient, `--progress` của vòng tròn, glow. Có bug Safari khi thiếu `initial-value` [P: 49], nên luôn khai báo. |
| **View Transitions API** | 0 KB | Same-document: Safari 18, **Baseline 14/10/2025** [P: 48]. Cross-document: Safari 18.2 [P: 48] | **Dùng** cho chuyển màn Hub → màn chơi (shared element thẻ chủ đề → khung câu hỏi). Có fallback: không có API thì đổi màn bình thường. |
| **Canvas 2D tự viết** (đang dùng) | 0 KB thêm | Tốt | **Giữ**, đây là lựa chọn đúng. Pool object, không cấp phát mỗi frame, giới hạn số hạt (xem E). |
| **OffscreenCanvas** | 0 KB | 2D từ Safari 16.4; WebGL-in-worker từ iOS 17 [P: 50] | Chỉ cân nhắc nếu particle làm rơi frame. Với < 200 hạt thì **không cần** (thêm độ phức tạp worker). |
| **howler.js** (đang dùng) | "7 KB gzipped"; tự mở khóa audio bằng buffer rỗng ở `touchend`; pool HTML5 mặc định 10; `rate` 0.5–4.0 [P: 31] | Tốt | **Giữ.** Ép Web Audio (không bật `html5:true` cho SFX). Dùng sprite để gom SFX vào 1 file. `rate` đổi cả pitch nên dùng được cho biến thể ±3%. |
| **ZzFX** | < 1 KB nén; 20 tham số [P: 51] | Web Audio | **Dùng** cho skin Pixel (âm 8-bit tổng hợp, khỏi tải file) và để thử âm nhanh. |
| **ZzFXM** | Player < 500 B gzip [P: 51] | Web Audio | Có thể làm nhạc chiptune cho Pixel. Ưu tiên thấp. |
| **jsfxr / sfxr** | Dùng làm *công cụ* tạo file .wav offline | — | Tạo SFX retro rồi xuất ra file; không cần nhúng runtime. |
| **GSAP** | Core ~11 KB gzip theo một bài đo bản 3.12.5 (chưa kiểm chứng) [S: 21] | Tốt | **Miễn phí toàn bộ plugin** (SplitText, MorphSVG…) theo license "no charge" từ **30/04/2025**; cấm dùng cho sản phẩm cạnh tranh kiểu visual animation builder [P: 21]. **Không cần**: trùng chức năng với motion. Chỉ cân nhắc SplitText nếu muốn chữ tung ra từng ký tự (Phonk). |
| **Rive** (`@rive-app/canvas-lite`) | **707 KB thô / 222 KB nén brotli**, phần lớn là WASM; bản lite không có Text, Layout, Audio. Bản đầy đủ 567 KB nén [P: 19b] | Tốt | **Chỉ dùng nếu** có linh vật nhiều trạng thái (Duolingo, Brilliant đều dùng [19, 26]). Tải lười (lazy) sau màn đầu, không đưa vào bundle chính. Với ngân sách PWA hiện tại: **hoãn**. |
| **dotLottie web** | Engine WASM **~500 KB nén**, tải từ CDN lần đầu [P: 52] | Tốt | **Không dùng**: nặng hơn Rive-lite mà ít tương tác hơn. Muốn Lottie thì xuất sang CSS/SVG. |
| **tsParticles slim** | 139.7 KB min (v3.0.0) [S: 53]; ~42 KB gzip (chưa kiểm chứng) | Tốt | **Không dùng**: canvas tự viết đã đủ và nhẹ hơn nhiều. |
| **PixiJS v8** | `pixi.min.js` 691 KB (v8.12, chưa gzip) [S: 54]; tree-shake được | WebGL/WebGPU | **Không dùng** cho UI. Chỉ cân nhắc nếu sau này làm mini-game sprite nặng (skin Pixel nâng cao). |
| **Haptic** | `navigator.vibrate`: **không có trên iOS Safari** [S: 33, 34]. Mẹo `<input type="checkbox" switch>` cho haptic trên iOS 18 (thư viện `ios-haptics`) [S: 33] | Android có; iOS chỉ có hack | Android: `vibrate(10–15)` cho tap, `[20,40,20]` cho đúng (đề xuất). iOS: hack switch **chỉ để bật/tắt thử**, coi như "có thì tốt". Juice **không được phụ thuộc** haptic. |
| **Web Audio trên iOS** | — | Mặc định là "ambient" nên **bị tắt bởi nút gạt im lặng**. `navigator.audioSession.type = "playback"` khắc phục (Safari 16.4/17+) [P/S: 32] | **Nên tôn trọng nút gạt im lặng** cho SFX (đúng kỳ vọng người dùng). Riêng audio bài Listening thì đặt `"playback"`, vì người học chủ động bấm nghe. Cân nhắc kỹ, xem E5. |
| **`prefers-reduced-motion`** | 0 KB | Tốt | **Bắt buộc**: WCAG 2.3.3 (AAA), kỹ thuật C39 [P: 37b]. Kèm toggle trong app vì nhiều người không biết cài đặt OS. |

**Gói đề xuất cuối cùng** [Đ]: motion (LazyMotion) + WAAPI + CSS `@property` + View Transitions (có fallback) + canvas 2D tự viết + howler (Web Audio, sprite) + ZzFX cho Pixel. **Không thêm** GSAP, Lottie, tsParticles, Pixi. Rive để dành cho giai đoạn có linh vật.

---

## (E) Bẫy & ngưỡng an toàn cho phiên học 45 phút

### E1. Mệt vì juice (juice fatigue)
- Bằng chứng: juice cực đại làm giảm cả **hiệu suất** [P: 6]. NN/g: thứ thấy càng nhiều thì càng phải ngắn [P: 12]. Infographic juicy có thể làm quá tải hoặc phân tâm [P: 20].
- **Ngưỡng đề xuất** [Đ]:
  - Phản hồi một câu (đúng/sai) xong trong **≤ 600 ms**. Nút "Tiếp" bấm được từ **≤ 150 ms**.
  - Cứ mỗi 10 phút, hạ cường độ juice của sự kiện lặp lại 10% (decay), tối thiểu còn 60%. Sự kiện hiếm thì giữ nguyên. Lý do: não quen dần, giữ juice lặp ở mức nền thì sự kiện hiếm mới còn nổi bật.
  - Tối đa **1 shake mỗi 20 s**, tối đa **1 flash toàn khung mỗi phiên** (chỉ ở màn kết quả).
  - Mỗi lần bùng tối đa 60 hạt; tổng hạt đang sống ≤ 150 trên mobile; mỗi hạt sống ≤ 900 ms.

### E2. Nhấp nháy, say chuyển động, vestibular
- **WCAG 2.3.1:** không quá **3 lần nháy/giây**. Xbox XAG 118: lo ngại khi vùng nháy ≥ ~20% màn; Game Accessibility Guidelines: ≥ 25% màn, hoặc chuỗi nháy > 5 s [P: 37]. Không bao giờ ghi "an toàn cho người động kinh" [P: 37]. Tránh nháy đỏ bão hòa [P: 37].
- **WCAG 2.3.3 (AAA):** chuyển động không thiết yếu do tương tác gây ra phải tắt được. Parallax là thủ phạm hay gặp [P: 37b].
- **Xbox XAG 117:** cho tắt camera shake, motion blur; ví dụ Halo Infinite có thanh trượt 0–100% cho screen shake, speed lines… [P: 37].
- **Ngưỡng IceElse** [Đ]:
  - Không parallax theo con quay hồi chuyển (gyro).
  - Không zoom cả viewport.
  - Không xoay nền > 1°.
  - Flash ≤ 120 ms, độ phủ ≤ 15% màn (chỉ viền hoặc thẻ), ≤ 1 lần/giây.
  - Khi `reduced-motion`: bỏ shake, parallax, tilt, bay xa; thay bằng fade/màu ≤ 150 ms. **Giữ** âm thanh và đổi màu, vì đó là phản hồi thiết yếu.

### E3. Animation không được chặn input
- Nguyên tắc "fluid interfaces": responsive, interruptible, redirectable [S: 27]. Celeste buffer input [P: 11].
- **Quy tắc IceElse** [Đ]:
  - Không đặt `pointer-events: none` lên vùng chơi trong lúc animation.
  - Không `await animation.finished` trước khi nhận tap.
  - Tap trong lúc animation thì **tua nhanh** animation hiện tại tới trạng thái cuối trong ≤ 80 ms rồi xử lý tap.
  - Màn kết quả: chạm bất kỳ đâu thì bỏ qua phần lộ dần (đếm số, rank), hiện ngay giá trị cuối.

### E4. Âm thanh lặp gây khó chịu
- Nguồn: lặp lại gây mệt dù có nhiều bản thu; đổi pitch quá tay nghe như chipmunk; xoay vòng ≥ 4 biến thể; giữ bản sắc cho âm cần nhận diện [S: 28]. Có người cho rằng chỉ đổi pitch không cứu được mọi trường hợp [S: 28].
- **Ngưỡng IceElse** [Đ]:
  - Âm tap: pitch ±3%, âm lượng ±10%, 3 biến thể round-robin.
  - Âm đúng: ±1.5%, 2–3 biến thể, kèm thang pentatonic theo combo (A10).
  - Âm sai: **1 âm duy nhất**, thấp, mềm, ngắn (≤ 250 ms), âm lượng bằng 70% âm đúng. Không dùng buzz.
  - Trên Hub không phát âm hover. Âm tap chỉ ở nút hành động, không ở mọi chạm.
  - Âm lượng mặc định SFX khoảng 50%, có thanh chỉnh riêng SFX / nhạc / giọng đọc.

### E5. Riêng app IELTS
- **Listening:** khi audio đề đang phát thì **tắt hết SFX** (hoặc giảm còn ≤ 20%) và tắt nhạc nền. Không có gì phát ra tiếng ngoài đề. [Đ]
- **Speaking/ghi âm:** tắt SFX khi mic mở (iOS còn giảm âm lượng khi thu mic [P/S: 32]). [Đ]
- **Skin Paper (thi thật):** trong bài *không* combo, không âm đúng/sai, không chấm từng câu (giống thi thật). Juice dồn hết vào màn kết quả. [Đ]
- **Kahoot cho thấy:** nhạc có tác động mạnh nhưng giáo viên vẫn tắt khi giảng [P: 35]. → Nhạc nền Lofi/Phonk mặc định **tắt** khi vào Reading/Listening, chỉ bật ở Hub và chế độ luyện từ vựng. [Đ]

### E6. Chi phí thiết kế
- Hashino: menu kiểu Persona "thực sự rất phiền" để làm và tốn kém cho đội [S: 16]. → Với 4 skin, **token hóa** chuyển động (duration, easing, shake amplitude, particle preset, SFX set) thay vì vẽ tay từng màn. Skin = bộ token + vài "hero moment" riêng. [Đ]

### E7. Hiệu năng trên iPhone
- Chỉ animate `transform`, `opacity`, `filter` (filter dùng tiết kiệm). Không animate `box-shadow` lớn hay `backdrop-filter` mỗi frame (iOS rất tốn). Canvas: DPR tối đa 2, tạm dừng khi `document.hidden`. [Đ]

---

## (F) Juice Budget đề xuất

**Quy ước cột:** Motion (chuyển động UI) · Sound (SFX) · VFX (hạt/flash/shake) · Haptic (Android; iOS dùng hack switch nếu bật) · Copy (chữ) · ⏱ (tổng thời lượng *thấy được*) · 🔓 (bấm tiếp được sau bao lâu).
Mọi số đều là **[Đ]**, suy từ A1–A20 và E1–E4; chỉnh lại khi prototype.

### F1. Ngân sách theo sự kiện

| Sự kiện | Motion | Sound | VFX | Haptic | Copy | ⏱ | 🔓 |
|---|---|---|---|---|---|---|---|
| **Tap / chạm nút** | scale 0.97 (0.95–0.98), 100–160 ms ease-out; squash nhẹ cho nút "game" | "tick" mềm 20–40 ms, pitch ±3%, 3 biến thể; chỉ nút hành động | Không | 10 ms | Không | 120 ms | 0 ms |
| **Chọn đáp án** (chưa nộp) | Thẻ nhấc 4 px + viền màu nhấn, 120 ms; thẻ khác mờ 85% | "click" 2 nốt | Không | 10 ms | Không | 150 ms | 0 ms |
| **Đúng** | Khựng 50–70 ms → thẻ nảy (spring bounce 0.35, 300 ms) → dấu ✓ vẽ nét 200 ms | Nốt pentatonic theo combo, ±1.5% | 12–24 hạt từ đáp án, sống 500–700 ms; không shake | [15, 30, 15] | 1 từ khen ngẫu nhiên trong ~12 từ ("Chuẩn!", "Ngon!") hoặc giải thích ngắn | 450–600 ms | ≤ 150 ms |
| **Sai** | Rung ngang thẻ 3 chu kỳ ±6 px trong 280 ms (kiểu "lắc đầu") → hiện đáp án đúng bằng viền xanh 200 ms | 1 âm thấp mềm ≤ 250 ms, 70% âm lượng | Không hạt, không shake, không flash đỏ | 1 nhịp 25 ms | Đáp án đúng + **1 dòng lý do** (quan trọng hơn hiệu ứng) | 400–500 ms | ≤ 150 ms (nhưng nên cho đọc giải thích) |
| **Gần đúng** (near-miss) | Highlight phần sai (nhấp nháy hổ phách 2 lần, ≤ 2 Hz) | 2 nốt đi lên, dừng lưng chừng | 4–6 hạt hổ phách | 15 ms | "Gần rồi! Sai đúng 1 chữ" | 450 ms | ≤ 150 ms |
| **Combo x3** | Số combo pop 1 → 1.15 → 1 (200 ms) | Nốt đúng + lớp "shimmer" | +6 hạt | Như đúng | "x3" | +150 ms | ≤ 150 ms |
| **Combo x5** | Thanh combo đổi màu + glow (`@property`), khựng 100 ms | + bass hit nhẹ đúng frame bung | Shake vùng chơi trauma 0.3 (≈ ±2 px), 250 ms; +12 hạt | [20, 40, 20] | "x5 · Đang cháy!" | +300 ms | ≤ 150 ms |
| **Combo x10** | Banner trượt ngang 400 ms (không che đề), khựng 120 ms | Jingle ngắn ≤ 800 ms (sprite) | Trauma 0.5 (≈ ±4 px), 350 ms; viền flash 1 lần ≤ 120 ms | [30, 50, 30] | "x10 — Không ai cản nổi" | +500 ms | ≤ 150 ms |
| **Mất combo** | Thanh combo "vỡ" (tách 3 mảnh, rơi 250 ms) | Nốt gốc thấp, nhẹ | 3–5 mảnh | Không | "x7 → 0" mờ dần | 300 ms | 0 ms |
| **Hoàn thành phiên** | Màn kết quả lộ theo thứ tự: tiêu đề (300 ms) → độ chính xác đếm lên (700 ms) → combo dài nhất (500 ms) → XP lăn (600–900 ms) → khựng 150 ms → **Rank** rơi xuống, bounce 0.5 → dấu vết của phiên phát lại (A16) | Mỗi số có "tick"; rank có âm đóng dấu theo skin; jingle kết ≤ 2 s | Confetti 40–60 hạt **một lần**; rank S/SS: shake trauma 0.6 (≈ ±5 px), flash viền 1 lần | [30, 60, 30, 60, 80] | Rank + 1 câu nhận xét **cụ thể** (vd. "Collocation cải thiện 20% so với hôm qua") | 2.5–3.5 s (tua được) | **Ngay** (chạm = tua hết) |
| **Lên level** | Thanh XP chạy đầy → nổ sáng → số level mới overshoot 1.4 → 1.0, 500 ms; mở overlay toàn màn | Jingle level-up riêng (1–1.5 s), pitch đi lên | Tia sáng xoay chậm (≤ 15°/s), 60 hạt; không shake | [40, 60, 40] | "Level 12! Mở khóa: …" | 1.5–2 s | 600 ms (sau khi số hiện) |
| **Mở khóa** (skin, chủ đề, huy hiệu) | Hộp hoặc thẻ rung nhẹ (anticipation 300 ms) → lật hoặc mở 400 ms → vật phẩm nổi lên, idle | Âm "tách" + shimmer | Hạt lấp lánh quanh vật phẩm, lặp nhẹ cho tới khi chạm | [20, 30, 60] | Tên + 1 dòng mô tả + nút "Dùng ngay" | 1.2–1.8 s | 300 ms (chạm để mở nhanh) |
| **Streak ngày** (mở app) | Ngọn lửa hoặc biểu tượng skin "biến hình" khi qua mốc 7/30/100 (theo Duolingo) | Âm theo mốc | Mốc mới có hạt | Có | "Ngày thứ 31 🔥" + chia sẻ | 1–2 s, **chỉ mốc** mới full | Ngay |

### F2. Cường độ theo skin (hệ số nhân lên bảng F1)

| Token | **Paper** (thi thật) | **Phonk** | **Lofi chill** | **Pixel retro** |
|---|---|---|---|---|
| Juice trong lúc làm bài | **0** (chỉ chọn/nộp) | 1.2× | 0.6× | 1.0× |
| Juice ở màn kết quả | 0.8× | 1.3× | 0.7× | 1.0× |
| Easing | ease-out, không nảy | Cắt cứng (snap) + overshoot mạnh; khóa theo nhịp BPM | ease-in-out dài hơn 1.3×, không nảy | `steps(4–6)`, dịch chuyển tròn pixel |
| Shake | Không | Có (trần 6 px), đúng phách | Không, thay bằng "thở" chậm | Có, bước pixel nguyên (2/4 px) |
| Hitstop | Không | 1.3× | Không | 1.0× |
| VFX | Vết bút chì, dấu mộc đỏ khi chấm | Chromatic split ≤ 2 px, vệt tốc độ, `mix-blend-mode`; flash theo trần E2 | Hạt bụi hoặc lá rơi chậm, nhiễu film nhẹ | Hạt vuông, sprite 12 fps, scanline tùy chọn |
| SFX | Tiếng bút, lật giấy, đóng dấu (cực nhẹ) | Cowbell, 808, scratch; quantize vào phách | Vinyl crackle, Rhodes, chuông gió; low-pass | ZzFX 8-bit, blip theo nhân vật (Undertale) |
| Nhạc nền | Không | Phonk 130–160 BPM (tắt trong Listening) | Lofi 70–90 BPM (tắt trong Listening) | Chiptune (ZzFXM) |
| Copy | Trung tính, kiểu giám khảo | Gắt, ngắn, kiểu meme | Ấm, động viên | Kiểu game cũ ("LEVEL UP!", "NICE!") |
| Hình mẫu | Inscryption, Slay the Spire, đề thi | Persona 5, Hi-Fi Rush, DMC | Messenger, Animal Crossing, Tetris Effect | Pokémon, Celeste, Poolsuite FM |

### F3. Mức reduced-motion và toggle "Juice"
- **3 mức trong Cài đặt** [Đ]:
  - **Đầy đủ:** theo F1 × hệ số skin.
  - **Nhẹ:** tắt shake, hitstop và flash; hạt × 0.5.
  - **Tối thiểu:** chỉ đổi màu, dấu ✓/✗, âm thanh.
- `prefers-reduced-motion: reduce` thì mặc định là **Tối thiểu**.
- Âm thanh, haptic và nhạc có toggle riêng, độc lập với motion.

---

## Nguồn (54 mục, đã truy cập 28/11/2026)

1. Nijman, "The Art of Screenshake" — tóm tắt: [Kenney – must see videos](https://kenney.nl/learn/must-see-videos-for-indie-developers), [GameJuice screen shake guide](https://gamejuice.pages.dev/articles/screen-shake-guide), [Game Developer – Vlambeer co-founder advice](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games)
2. Swink, "Principles of Virtual Sensation" — [Game Developer](https://www.gamedeveloper.com/design/principles-of-virtual-sensation)
3. Tóm tắt sách *Game Feel* (Swink) — [kirsturino blog](https://kirsturino.github.io/home/blog/gamefeel1.html), [Wikipedia: Game feel](https://www.wikipedia.org/wiki/Game_feel)
4. Pichlmair & Johansen, "Designing Game Feel: A Survey" — [arXiv 2011.09201](https://ar5iv.arxiv.org/html/2011.09201)
5. Jonasson & Purho, "Juice It or Lose It" — [GDC Vault](https://gdcvault.com/play/1016487/contactUs), [Brad Woods – Juice](https://garden.bradwoods.io/notes/design/juice)
6. Kao, "The effects of juiciness in an action RPG", *Entertainment Computing* 2020, N = 3018 — [X-MOL](https://www.x-mol.com/paper/1307980428882448384), [Imperial – juicy feedback (CHI 2024)](https://spiral.imperial.ac.uk/entities/publication/253c32f5-d124-4a23-88b5-9aaaf114608d)
7. "What Features Influence Impact Feel?" — [arXiv 2208.06155](https://arxiv.org/abs/2208.06155)
8. Hitstop: [GameJuice – hit stop frame trick](https://gamejuice.pages.dev/articles/hit-stop-frame-trick), [Jason de Heras thread (SFV, DMC5)](https://threadreaderapp.com/thread/1385104062157254660), [bugnet – hit pause](https://bugnet.io/blog/how-to-use-hit-pause-to-make-impacts-feel-powerful), [PC Gamer – Monster Hunter Wilds hitstop](https://www.pcgamer.com/games/rpg/capcom-if-youre-listening-monster-hunter-wilds-needs-its-hitstop-back)
9. Eiserloh, "Juicing Your Cameras With Math" (GDC 2016) — [GDC Vault](https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing), [Bevy 2D screen shake (trauma²)](https://bevy.org/examples/camera/2d-screen-shake/), [gist LÖVE](https://gist.github.com/drhayes/b4877057c0e289871625d08e31c3a13e)
10. Celeste game feel — [GameSpot](https://www.gamespot.com/articles/celeste-dev-explains-how-they-made-their-game-feel/1100-6474775/), [GameRant – coyote time 5 frames](https://gamerant.com/celeste-coyote-time-mechanic-platforming-impact-hidden-mechanics/), [GMTK transcript (dash freeze 4 frames)](https://huggingface.co/datasets/taesiri/GMTK-Transcripts/viewer/default/train?p=335)
11. Maddy Thorson, "Celeste & Forgiveness" — [maddymakesgames.com](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html)
12. NN/g, "Executing UX Animations: Duration and Motion" — [nngroup.com](https://www.nngroup.com/articles/animation-duration/)
13. Emil Kowalski, "7 practical animation tips" — [emilkowal.ski](https://emilkowal.ski/ui/7-practical-animation-tips); số 160 ms từ [skill STANDARDS](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md)
14. Ngưỡng độ trễ: [Springer – latency 100–200 ms](https://www.doi.org/10.1007/978-3-319-58475-1_1), [Jack et al. 2016 (audio 20–70 ms)](https://instrumentslab.org/data/andrew/jack_am2016.pdf), [U. Alberta – GI 2014 latency](https://webdocs.cs.ualberta.ca/%7Ewfb/publications/C-2014-GI-Latency.pdf)
15. ITU-R BT.1359-1 — [ITU PDF](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.1359-1-199811-I!!PDF-E.pdf), [Wikipedia A/V sync](https://en.wikipedia.org/wiki/Audio-to-video_synchronization)
16. Persona 5 UI — [Siliconera (CEDEC+KYUSHU 2017)](https://www.siliconera.com/?p=668266), [PC Gamer – Hashino "annoying"](https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design), [GamesRadar – "impossible to read at first"](https://www.gamesradar.com/games/jrpg/persona-director-and-jrpg-veteran-says-the-amazing-menus-in-metaphor-refantazio-were-really-annoying-to-make-just-as-persona-5s-were-impossible-to-read-at-first), [Sakurai Famitsu column](https://sourcegaming.info/2016/11/24/the-aims-of-ui-sakurais-famitsu-column-vol-515/)
17. Hi-Fi Rush — [GamesRadar](https://gamesradar.com/how-hi-fi-rush-came-together-to-deliver-kinectic-action-comedy-inspired-by-edgar-wright-and-shaun-of-the-dead), [Unreal Engine interview](https://www.unrealengine.com/en-US/developer-interviews/hi-fi-rush-was-inspired-by-shaun-of-the-dead-and-futurama), [Wikipedia](https://en.wikipedia.org/wiki/Hi-Fi_Rush)
18. Balatro — [Blake Crosley design guide (CSS dựng lại, không phải code gốc)](https://blakecrosley.com/guides/design/balatro), [PSU – reward design](https://www.psu.com/news/why-winning-feels-so-good-reward-design-from-arcades-to-balatro/), [AV Club](https://www.avclub.com/balatro-hones-the-art-of-making-numbers-go-up)
19. Duolingo × Rive — [Rive: creative technologists](https://rive.app/blog/creative-technologists-duolingo-s-solution-to-the-designer-to-developer-handoff), [Rive: Lily video call](https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life), [LinkedIn Inside Design Studio #5 (Maker)](https://vn.linkedin.com/in/htn2892) · 19b. [Rive runtime sizes](https://rive.app/docs/runtimes/runtime-sizes.md)
20. "Juicy or Dry?" infographics — [arXiv 2506.17011](https://arxiv.org/abs/2506.17011)
21. GSAP license — [Webflow blog: GSAP becomes free](https://webflow.com/blog/gsap-becomes-free), [GSAP standard license](https://gsap.com/community/standard-license/), [GSAP 3.13 blog](https://gsap.com/blog/3-13/); kích thước core: [DEV (3.12.5, 11.2 KB)](https://dev.to/johalputt/we-ditched-framer-motion-11-for-gsap-312-cut-animation-bundle-size-by-40-afb)
22. Duolingo streak milestone animation — [blog.duolingo.com](https://blog.duolingo.com/streak-milestone-design-animation)
23. Duolingo World Character Visemes — [blog.duolingo.com](https://blog.duolingo.com/world-character-visemes)
24. "Fun in Every Frame" (Duolingo motion) — [60fpsdesign](https://60fpsdesign.substack.com/p/fun-in-every-frame)
25. Motion docs — [Reduce bundle size](https://motion.dev/docs/react-reduce-bundle-size), [Transitions](https://motion.dev/docs/react-transitions)
26. Brilliant × Rive — [Rive blog](https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations), [Koji tutor](https://rive.app/blog/brilliant-builds-its-math-and-coding-tutor-character-with-rive), [ustwo case](https://ustwo.com/work/brilliant); Riiid: [LottieFiles case](https://lottiefiles.com/case-studies/riiid)
27. Fluid interfaces (WWDC18) — [Nathan Gitter](https://medium.com/@nathangitter/building-fluid-interfaces-ios-swift-9732bb934bf5), [Apple WWDC18 803](https://developer.apple.com/videos/play/wwdc2018/803/)
28. Âm thanh lặp và biến thể — [A Sound Effect – game audio immersion](https://www.asoundeffect.com/game-audio-immersion/), [Packt – randomizing audio](https://subscription.packtpub.com/book/game-development/9781787286450/2/02lvl1sec17/randomizing-audio), [GameSpot – PlanetSide 2 soundscape](https://gamespot.com/articles/the-state-of-the-mmo-creating-a-soundscape-part-2/1100-6405824/), [USPTO patent](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10453434)
29. Near-miss — [Larche et al. 2017 – Candy Crush (PMC)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5445157/), [Scientific Reports 2024 – Wordle (DOAJ)](https://doaj.org/article/cdde8b4e865c4a929ed8887df870cf17), [Wikipedia](https://en.wikipedia.org/wiki/Near-miss_effect)
30. Web Audio latency — [MDN baseLatency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency), [caniuse outputLatency](https://caniuse.com/mdn-api_audiocontext_outputlatency), [web.dev audio output latency](https://web.dev/articles/audio-output-latency)
31. howler.js — [GitHub README](https://github.com/goldfire/howler.js)
32. iOS audio session / nút gạt im lặng — [WebKit bug 237322](https://lists.webkit.org/pipermail/webkit-unassigned/2024-September/1186593.html), [MDN AudioSession.type](https://developer.mozilla.org/docs/Web/API/AudioSession/type), [web-features: audio session](https://web-platform-dx.github.io/web-features-explorer/features/audio-session), [WebKit bug 236219 (mic giảm âm lượng)](https://bugs.webkit.org/show_bug.cgi?id=236219)
33. Haptic iOS — [WebKit bug 285120 (switch haptic)](https://bugs.webkit.org/show_bug.cgi?id=285120), [ios-haptics README](https://unpkg.com/ios-haptics@3.1.1/README.md), [Ionic issue 29942](https://github.com/ionic-team/ionic-framework/issues/29942)
34. [Software Mansion – Haptic feedback on the web](https://swmansion.com/blog/haptic-feedback-on-the-web-why-the-web-deliberately-refuses-to-be-as-tactile-as-native-apps), [W3C Vibration implementation report](https://w3c.github.io/vibration/reports/implementation.html)
35. Kahoot — [NTNU: Effect of points and audio in Kahoot (ECGBL 2016)](https://folk.idi.ntnu.no/alfw/publications/ECGBL2016-Effect_of_points_and_audio_in_Kahoot.pdf), [Podium community post](https://support.kahoot.com/hc/en-us/community/posts/40636423376147-Podium-Celebration), [Control lesson dynamics](https://kahoot.com/blog/2020/10/06/control-lesson-dynamics-with-kahoot/)
36. Quizlet Match — [help.quizlet.com](https://help.quizlet.com/hc/en-us/articles/360031183611)
37. Nhấp nháy, shake toggle — [Xbox XAG 118](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118), [Xbox XAG 117](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/117), [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/avoid-flickering-images-and-repetitive-patterns/), [WCAG 2.3.1](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes.html) · 37b. [WCAG 2.3.3](https://w3.org/WAI/WCAG21/Understanding/animation-from-interactions), [Technique C39](https://w3.org/WAI/WCAG22/Techniques/css/C39)
38. Game UI Database — [Game Developer: relaunch 55.000+](https://gamedeveloper.com/design/game-ui-database-relaunches-with-new-features-video-support-and-over-55-000-screenshots), [Creative Bloq](https://www.creativebloq.com/3d/video-game-design/game-ui-database-20-is-the-ultimate-free-reference-tool-for-game-designers), [80.lv](https://80.lv/articles/game-ui-database-2-0-has-been-released), site: gameuidatabase.com
39. Interface In Game — [Unity blog (giới thiệu)](https://unity.com/blog/games/how-to-immerse-your-players-through-effective-ui-and-game-design), [Product Hunt](https://www.producthunt.com/products/interface-in-game/reviews?page=2), site: interfaceingame.com
40. Monkeytype — [Mintlify docs (features)](https://www.mintlify.com/monkeytypegame/monkeytype/features), [GitHub releases](https://www.github.com/monkeytypegame/monkeytype/releases?page=16)
41. Anki — [Anki Killstreaks](https://www.github.com/jac241/anki_killstreaks), [Puppy Reinforcement thread](https://forums.ankiweb.net/t/puppy-reinforcement-official-support-thread/37158), [Gamify AnkiDroid discussion](https://forums.ankiweb.net/t/gamify-ankidroid/31811), [gridfiti best add-ons](https://gridfiti.com/best-anki-add-ons)
42. Hades — [Nat Rowley: Responsive Underworld](https://medium.com/@Nat.Rowley/how-hades-creates-a-responsive-underworld-915715a7c2a), [WhatCulture details](https://whatculture.com/gaming/hades-14-awesome-details-you-totally-missed?page=5), [saschb2b – death as narrative](https://saschb2b.github.io/game-mechanics/games/hades/death-as-narrative)
43. Persona 5 All-Out Attack — [New Frame Plus transcript (Amara)](https://amara.org/videos/wIZbgZ3Jyy5D/en/3103539), [itch.io – study of Persona 5](https://itch.io/blog/533534/making-ui-come-to-life-study-of-persona-5)
44. Tetris Effect / Mizuguchi — [PC Gamer](https://www.pcgamer.com/japan-week-mizuguchi-on-the-magic-of-tetris-effect), [wccftech interview](https://wccftech.com/interview-tetsuya-mizuguchi-synesthesia-tetris-effect-rez-lumines/)
45. Awwwards — [Annual Awards 2024](https://awwwards.com/annual-awards-2024), [Developer SOTY 2024](https://awwwards.com/annual-awards-2024/developer-site-of-the-year), [Bruno Simon SOTM](https://awwwards.com/bruno-simon-portfolio-wins-site-of-the-month-november.html), [Annual 2019](https://awwwards.com/annual-awards-2019), [Messenger](https://www.awwwards.com/sites/messenger), [Hall of Fame (Lusion)](https://annuals.awwwards.com/hall-of-fame), [Xapo cursor](https://www.awwwards.com/inspiration/cursor-interaction-xapo-bank), [CubeHouse](https://www.awwwards.com/inspiration/cursor-based-interaction-the-cubehouse), [Dave Holloway](https://www.awwwards.com/inspiration/interactive-logo-and-menu-with-custom-cursor-dave-holloway), [Gamified web experience](https://www.awwwards.com/inspiration/a-gamified-web-experience), [80.lv – Messenger](https://80.lv/articles/deliver-mail-on-tiny-colorful-planet-in-this-relaxing-web-game)
46. Poolsuite FM — [Awwwards](https://Www.awwwards.com/sites/poolside-fm), [Creative Boom](https://www.creativeboom.com/work/poolside-fm-gets-a-refresh-with-a-90s-operating-system-in-your-browser-with-super-summer-music-and-vhs-visuals/), [It's Nice That](https://www.itsnicethat.com/articles/poolside-fm-digital-260719)
47. use-sound — [Josh Comeau announcement](https://joshwcomeau.com/react/announcing-use-sound-react-hook/), [fork README (<1 KB)](https://unpkg.com/@mrmartineau/use-sound@5.1.0/README.md)
48. View Transitions — [web.dev: same-document Baseline (10/2025)](https://web.dev/blog/same-document-view-transitions-are-now-baseline-newly-available), [Chrome: view transitions 2025](https://developer.chrome.com/blog/view-transitions-in-2025), [caniuse cross-document](https://caniuse.com/cross-document-view-transitions)
49. `@property` — [web.dev Baseline](https://web.dev/blog/at-property-baseline), [web-features explorer](https://web-platform-dx.github.io/web-features-explorer/features/registered-custom-properties), [WebKit bug 276223](https://bugs.webkit.org/show_bug.cgi?id=276223)
50. OffscreenCanvas — [caniuse](https://caniuse.com/offscreencanvas), [WebKit bug 183720](https://bugs.webkit.org/show_bug.cgi?id=183720), [Apple forums](https://developer.apple.com/forums/thread/704724)
51. ZzFX / ZzFXM — [npm zzfx](https://npmjs.com/package/zzfx), [Keith Clark – ZzFXM](https://keithclark.co.uk/articles/zzfxm/)
52. dotLottie — [LottieFiles core concepts (WASM ~500 KB)](https://docs.lottiefiles.com/en/runtimes/distributions/js/v0.x/core-concepts.md), [dotlottie-web GitHub](https://github.com/lottiefiles/dotlottie-web)
53. tsParticles — [Bundle guide](https://particles.js.org/guide/bundles), [SourceForge v3.0.0 sizes](https://www.sourceforge.net/projects/tsparticles.mirror/files/v3.0.0)
54. PixiJS — [SourceForge v8.12.0](https://www.sourceforge.net/projects/pixijs.mirror/files/v8.12.0), [v8 migration guide](https://pixijs.com/8.x/guides/migrations/v8)

---

### Những điểm chưa kiểm chứng được (cần đo hoặc xem trực tiếp)
- Con số chính xác trong talk của Nijman và của Jonasson/Purho: chưa xem video gốc, chỉ có tóm tắt [1, 5].
- Số Balatro (0.4 s, ±2/4/8 px, stagger 50 ms) là **CSS dựng lại** của một blog, không phải code gốc [18].
- GSAP core gzip của bản hiện hành; lottie-web gzip; tsParticles slim gzip; PixiJS tối thiểu sau tree-shake.
- Độ trễ chạm → tiếng thực tế trên iPhone: phải đo bằng quay video slow-motion 240 fps (đếm frame từ lúc ngón chạm tới khi sóng âm xuất hiện).
- Danh sách Awwwards SOTY 2025 chính thức.
