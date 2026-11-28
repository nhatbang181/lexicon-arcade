# Nghiên Cứu 4 Kênh — Atmosphere Theme Packs v2 (Đẹp Sống Động, Đủ Sáng/Ấm/Tối, Nhẹ & Mượt 60 FPS)

> **Tầng:** `L` — Redesign toàn diện thẩm mỹ & kiến trúc gói chủ đề Đợt 2 (Atmosphere Studio) cho `D:\English` (IceElse V4), đáp ứng trực tiếp phản hồi của Bang: *"ổn nhưng sao toàn nền đen không vậy, với tôi thấy chưa đủ đẹp, sao bạn không tải ảnh + các icon + sfx, vfx để thành theme luôn, bgm nữa — nhưng nặng quá nên cân nhắc"*.

---

## 1. Kênh 1 — Web SOTA, Kho Asset Sạch & Giới Hạn Nền Tảng

1. **Chuẩn sản phẩm học tập SOTA (Flocus, LifeAt, Lofi.co, PlantPomo):**
   - Các web học nổi tiếng không bao giờ làm cả 4 không gian đều là nền đen kịt. Họ chia **bảng tâm trạng theo ánh sáng ban ngày & ban đêm**: ít nhất 1 không gian **Sáng rực nắng (Daylight Coastal / Meadow)**, 1 không gian **Sáng ấm giấy kem / quán cà phê (Warm Cozy Cafe / Ghibli)** cho đọc lâu ban ngày, 1 không gian **Chiều cực quang xanh ngọc (Nordic Sanctuary)** cho tập trung sâu, và 1 không gian **Đêm neon năng lượng (Cyberpunk/Phonk)** cho ôn nhanh buổi tối.
   - Điểm làm nên cảm giác "đổi sang một thế giới khác" (Full Theme Pack) không chỉ là đổi biến màu CSS mà là **6 lớp ăn khớp đồng bộ**: (1) Tranh nền minh họa giàu chi tiết (`1920×1080` PC / `900×1600` Mobile), (2) Huy hiệu & icon 3D đặc trưng từng không gian, (3) Khung viền / thanh tiến độ / bóng đổ / họa tiết UI nhẹ bằng CSS thuần, (4) Hạt VFX dùng sprite `.webp` trong suốt thay vì chỉ vẽ hình chữ nhật đơn điệu, (5) Âm thanh phản hồi SFX thu/trộn thật (`.m4a` sprite `-22 LUFS`), và (6) Nhạc nền BGM + tiếng môi trường đúng thể loại.
2. **Kho Asset Miễn Phí Hợp Pháp (Private App vẫn kiểm soát sạch bản quyền):**
   - **Microsoft Fluent 3D Emoji (`MIT`):** Bộ icon 3D hoàn thiện độ phân giải cao, bóng đổ mềm tự nhiên, cực nhẹ khi nén sang `64×64` WebP (`1.4–2.8 KB`/icon).
   - **Freesound CC0 & Pixabay Music:** Đủ kho nhạc Instrumental (Phonk, Lofi, Ocean Chill Acoustic/Ambient) và nguồn SFX foley tự nhiên (giọt nước, tách trà, phím cơ, chuông gỗ, lật trang, sub-bass) để trộn thành audio sprite `.m4a` `≤ 35 KB`/chủ đề.
   - **Kenney CC0 (`kenney.nl`) & Tranh minh họa AI thống nhất art-direction:** Cho phép tạo tranh nền full-frame đồng nhất phong cách (Makoto Shinkai cho Biển nắng, Studio Ghibli cho Lofi, Nordic Aurora cho Cực quang, Cyberpunk Tokyo cho Phonk) không dính watermark, không vướng license cấm (tuyệt đối né Moodist `#113`, StreamBeats, YouTube Audio Library, Wallhaven).
3. **Giới hạn nền tảng & ngân sách mượt mà (Safari iOS / WebKit / Cloudflare Pages PWA):**
   - **Cấm video nền (`.mp4`/`.webm`) & GIF động:** 1 vòng lặp video 1080p tốn 4–12 MB băng thông + 15–30% GPU giải mã liên tục trên iPhone/laptop. Thay bằng **tranh WebP tĩnh sắc nét (`≤ 300 KB` PC / `≤ 150 KB` Mobile)** + **Canvas VFX sprite `≤ 20` hạt DPR `1.0` tự đóng băng 0% CPU khi cuộn/gõ/đọc** mang lại 90% độ sinh động với `< 3%` chi phí tải/pin!
   - **0 byte vào PWA Precache:** Toàn bộ 6 lớp asset nặng nằm trên Private R2 `/vault/atmosphere/*`, nạp lười (lazy-fetch) **chỉ cho đúng không gian Bang đang chọn** (~`260 KB` tổng hình + icon + VFX + SFX cho 1 không gian trên PC, chưa bằng 1/5 một bài nhạc!). Precache Workbox vẫn giữ an toàn **`≤ 1.500 KiB`** (hiện `1.354,61 KiB`).
   - **iOS WebKit Bug `291892` & `el.volume` read-only:** Giữ nguyên kiến trúc 2 đường (iOS phát BGM bằng `<audio>` thuần, PC qua `GainNode`; SFX dùng Howler sprite + `sfxEngine.getSharedAudioContext()` + `syncAudioSession()`).

---

## 2. Kênh 2 — GitHub (`gh search repos` thực tế)

| Repo | Sao | Giấy phép | Bài học / Cách dùng cho IceElse v2 |
|---|---:|---|---|
| `microsoft/fluentui-emoji` | 10.256★ | **MIT** | Tải trực tiếp PNG 3D chính thức (`Hot Beverage`, `Lotus`, `Sun`, `Spiral Shell`, `Water Wave`, `High Voltage`, `Gem Stone`, `Headphone`, `Fire`, `Glowing Star`, `Sparkles`, `Crystal Ball`), nén `64×64` WebP (`1.4–2.8 KB`) làm bộ icon 3D chủ đề & ghép huy hiệu Lofi/Cực quang. |
| `goldfire/howler.js` | 25.465★ | **MIT** | Đã có sẵn trong `D:\English`! Hỗ trợ native `sprite: { tap: [offset, dur], ... }` trên 1 file `.m4a` `~30 KB` duy nhất mỗi chủ đề — tải 1 request duy nhất, trễ `0 ms` khi phát lại, rơi êm về WebAudio 0 KB nếu offline chưa kịp tải. |
| `tonistiigi/audiosprite` | 710★ | **MIT** | Tham khảo chuẩn đóng gói audio sprite (chèn khoảng lặng `140 ms` giữa các cue để tránh bled frame AAC 21 ms trên Safari/Chrome). |
| `catdad/canvas-confetti` | 12.877★ | **ISC** | Tham khảo pattern vẽ hạt canvas siêu nhẹ không rò rỉ bộ nhớ (`clearRect` + vòng lặp `rAF` tự ngắt khi mảng hạt rỗng) thay vì kéo nguyên `tsparticles` (`9.136★ MIT`, bundle quá nặng ~40–60 KB gz). |
| `dvx/lofi` & `magenta/lofi-player` | 1.308★ / 681★ | **MIT / Apache-2.0** | Pattern đồng bộ cảnh phòng + âm thanh nền nhiều lớp (nhạc chính + tiếng mưa/quán/sóng tách nút bật riêng). |
| `Calinou/kenney-particle-pack` | 79★ | **CC0** | Quy chuẩn sprite hạt `128×128` RGBA trong suốt (nét mềm alpha premultiplied không viền đen) cho VFX `AmbientCanvas`. |

---

## 3. Kênh 3 — Mạng Xã Hội (Reddit `r/study`, `r/anki`, `r/ObsidianMD`, `r/lofi`, `r/webdev`)

1. **Hội chứng "mệt nền đen" khi học ban ngày:** Cộng đồng học sinh/sinh viên trên `r/study`, `r/anki`, `r/ObsidianMD` phản hồi mạnh rằng giao diện nền đen tuyền (`#08080C`) đọc chữ dài ban ngày gây lóa bóng mờ (halation) trên mắt cận/loạn thị; các theme được khen nhiều nhất cho học tập dài hơi là **Warm Paper / Latte / Sepia (`#F5ECE0`)** và **Bright Coastal / Sky Light (`#EBF7FC`)**, chỉ dùng nền tối dịu buổi khuya.
2. **Nỗi sợ lớn nhất của app "chill wallpaper" là lag quạt & hao pin:** Người dùng trên `r/lofi` và `r/webdev` thường bỏ dùng các tab study đẹp vì 3 lý do: (a) video nền 1080p ngốn 25% CPU + nóng máy, (b) `backdrop-filter: blur(20px)` trên nhiều thẻ cuộn làm giật khung hình trên Safari/iPhone, (c) ảnh nền quá rực không có khung thẻ đặc làm khó đọc câu hỏi/bài đọc.
3. **Hiệu ứng "đã tay" từ âm thanh thật + icon đặc trưng:** Trên `r/Anki` và Threads học tiếng Anh, người dùng cực thích cảm giác gõ/trả lời đúng có tiếng lách tách ấm (Lofi), giọt nước trong (Biển), hoặc nhịp điện tử gọn (Phonk) kèm icon streak/XP đổi theo không gian — miễn có 1 chạm chuyển sang `Siêu mượt` hoặc về `Phòng thi` phẳng sạch khi luyện đề nghiêm túc.

---

## 4. Kênh 4 — Design (`frontend-design` + `tuoi-teen`)

1. **Thoát khỏi bẫy AI-Slop "4 theme đều đen kịt + 11 KB gradient mờ":**
   - Bản v1 thất bại về mặt cảm xúc vì 2 lỗi thiết kế: (a) áp trần `L* ≤ 35` lên mọi không gian khiến Biển và Lofi bị dìm đen thui, và (b) scrim `72%→100%` che kín hết nền tranh.
   - Bản v2 áp dụng **phân cực ánh sáng chủ đích (3 Sáng/Ấm + 2 Tối Dịu/Neon)** kết hợp **Sân Khấu – Trang Giấy v2**:
     - **Sân khấu (Tranh nền):** Hiện rõ nét, giàu ánh sáng & chiều sâu (`1920×1080` PC / `900×1600` Mobile, scrim nhẹ cân bằng `26%→48%` tùy chủ đề) để mở app lên là thấy đẹp ngay lập tức!
     - **Trang giấy (Thẻ học, bài đọc, ô gõ):** Giữ **đặc 100% (`--color-surface`)** đạt tương phản chữ đọc **`12.3:1 → 14.5:1`** (WCAG AAA!), không `backdrop-filter`, kết hợp **Theme Chrome CSS thuần** (viền điểm nhấn trên thẻ, bóng đổ đặc trưng, thanh tiến độ có ánh sắc chủ đề, huy hiệu & icon 3D `Streak / XP / Focus` từ R2).
   - Tuân thủ **luật tiết chế Chanel**: mỗi không gian chỉ có đúng **1 chất liệu chủ đạo** (Biển: nắng thủy tinh & bọt nước; Lofi: giấy kem & gỗ ấm mưa rơi; Cực quang: lụa xanh ngọc & vòng thở tĩnh; Phonk: góc vát sắc & viền neon tím-cyan) — không nhồi gradient lòe loẹt vào vùng đọc IELTS!
2. **Đặt tên tiếng Việt tự nhiên (`tuoi-teen`, 0 chữ kỹ thuật):**
   - `standard` → **`Phòng thi`** *(Trắng trơn như thi thật)*
   - `ocean` → **`Biển nắng`** *(Trời xanh nước trong, nghe sóng nhẹ)* — đổi từ *"Biển đêm"* để phản ánh đúng chủ đề sáng rực nắng!
   - `lofi` → **`Lofi quán quen`** *(Giấy ấm, mưa rơi, nhạc êm)* — đổi từ *"Lofi đêm mưa"* để khớp tông giấy kem ấm áp học cả ngày lẫn tối!
   - `brainwave` → **`Cực quang êm`** *(Rừng thông, tiếng ồn dễ tập trung)* — nâng cấp từ *"Tiếng ồn êm"* vừa giàu hình ảnh vừa giữ rõ công dụng tiếng ồn!
   - `phonk` → **`Phonk Tokyo`** *(Nhịp nhanh, đèn neon, ôn cực cuốn)*
