# 05 · LOFI v3 — "Phòng trọ Sài Gòn mưa đêm"

> Id `lofi`. Tên "Góc học mưa (Lofi)". File này **thay** art direction của `docs/skin-studio/05-SKIN-LOFI.md` (§1, §6 phần hình, §9 asset); **giữ** bảng màu §2 (đã kiểm `contrast.mjs`), §3 chữ, §5 ngân sách cảnh, §7 ngữ pháp sự kiện, §10 giọng chữ, §11 Calm & chống buồn ngủ.

## 1. Câu định vị & điểm nhớ
*"9 giờ tối, mưa rào Sài Gòn. Phòng trọ tầng 3, cửa sổ sắt nhìn ra hẻm, ánh đèn xe máy loang trên kính ướt. Cà phê phin nhỏ giọt, con mèo mướp ngủ trên chồng sách IELTS. Bạn học thêm một chút."*

- **Điểm nhớ duy nhất (giữ v2):** **căn phòng sống và lớn lên theo bạn** — đúng thì mèo vẫy đuôi, combo thì đèn ấm hơn, xong phiên thì mưa tạnh, lên level thì có đồ mới.
- **Khác Lofi Girl** (tránh sao chép biểu tượng): không phải cô gái tai nghe ngồi nghiêng bên bàn gỗ nước ngoài; cảnh **Việt Nam cụ thể** (cửa sổ khung sắt hoa, quạt trần, phin cà phê, cây trầu bà, đèn bàn kẹp, lịch bloc xé), nhân vật **ngồi quay lưng 3/4**, chỉ thấy tóc + vai + tay lật sách → dễ làm sprite, ít rủi ro "tay AI".

## 2. Cảnh (key art) — tách lớp để animate (ngân sách giữ `05` §5 v2)
| Lớp | Nội dung | File | Chuyển động |
|---|---|---|---|
| L0 | ngoài cửa sổ: hẻm đêm, bokeh đèn xe máy, biển hiệu không chữ, mờ sẵn | `outside-night.webp` / `outside-day.webp` ≤ 40 KB | parallax ±8px (desktop, theo con trỏ, 30 fps lerp); mobile tĩnh |
| L1 | **mưa trên kính** | canvas 2D cắt theo khung cửa (giữ spec v2: ≤ 60 vệt, ≤ 25 giọt, 30 fps, DPR ≤ 1.5, dừng khi hidden/Calm/`juiceLevel≠full`) | `RainWindow` |
| L2 | phòng tĩnh: tường vàng cũ, cửa sổ sắt hoa, kệ sách, quạt trần, bàn | `room-night.webp` 1920×1080 ≤ 150 KB · `room-night-m.webp` 900×1600 ≤ 90 KB · bản ngày inpaint | tĩnh |
| L3 | nhân vật quay lưng 3/4 | `char-study.webp` sprite 6 khung (thở ×2, lật trang ×4) | thở `steps(2)` 4 s; lật trang khi `route.*` |
| L4 | mèo mướp trên chồng sách | `cat.webp` sprite 4×3 (thở / vẫy đuôi / ngẩng đầu) | sự kiện |
| L5 | phin cà phê | `phin.webp` sprite 4 khung giọt rơi | giọt mỗi 3 s (dừng khi Calm) |
| L6 | quầng đèn bàn | `lamp-glow.webp` radial alpha | `opacity` theo combo (+5% / mốc) |
| L7 | đồ mở khoá (≥ 8) | `unlock-*.webp` | pop 350 ms + bụi lấp lánh |
| L8 | grain ấm + vignette | `paper-grain.png` v2 + `radial-gradient` | tĩnh |

**Đồ mở khoá theo level:** bảng chốt 14 món ở §5.1 (mỗi món 1 ảnh alpha cùng art direction, âm theo chất liệu). Bật/ẩn từng món trong 1 chạm (bài học Spirit City ở v2 §1).

## 3. Bố cục màn (giữ khung v2 §6, đổi vật thể cho hợp cảnh VN)
| Màn | v3 |
|---|---|
| HUD | desktop: **lịch bloc xé** (ngày + streak), đồng hồ treo tường giờ thật, **ly phin** (giọt còn = thời gian tới giờ nghỉ), level trên **băng cassette**; **mobile < 768px (`56px` chuẩn `qa:fold`)**: thu gọn 1 hàng không tràn ngang 375px (nút Quay lại/Menu ≥ 44×44px + chip Streak/Phin + băng Level + nút Không gian/Âm thanh), lịch bloc & đồng hồ treo đưa vào đầu `TodayLayout` <!-- peer-R1 --> |
| Hôm nay "Góc học tối nay" | **cuốn tập kẻ ô li** mở trên bàn: nhiệm vụ chính = trang trái (1 CTA "Bắt đầu học"), phụ = trang phải; gạch bút chì khi xong |
| Sảnh "Chọn bài học" | desktop: **kệ sách gỗ 6 ngăn** (mỗi khu 1 ngăn, gáy sách in tên chế độ **nằm ngang** trên nhãn dán); mobile < 768px: **sổ tay có tab giấy màu** bên mép (6 tab) — cấm chữ dọc 90°. **Bùa hỗ trợ** = hộp thiếc trên bàn; **Sổ từ vựng** = sổ tay nhỏ; **Mốc Band** = 4 tem dán lịch (theo `ielts-vn-copy` glossary, không viết Title Case "Bộ Bùa Học Tập", đúng 1 `[data-ui="btn-primary"]`/màn) <!-- peer-R1 --> |
| Chọn chế độ | **lá thư / giấy note dán** trên bàn |
| Màn chơi | desktop: cảnh 40% trái + tập 60% phải; mobile: cảnh lồng vào nền HUD 56px (BA-SK-23), tập ngay bên dưới; đáp án = giấy note |
| Kết quả "Tổng kết buổi học" | mưa tạnh dần, cửa sổ hửng; **polaroid** kẹp trên dây đèn; nhận xét viết tay (Pangolin) bằng số thật |
| Lên level | món đồ mới pop vào phòng + bụi sáng |

## 4. Âm thanh & nhạc v3 (thật, không DSP)
- **SFX sprite** ≤ 700 KB (số chốt `08` §2): `thock×4` (phím cơ thật — Kenney/ Freesound CC0 hoặc tự thu), `kalimba×5` (ngũ cung C D E G A — mẫu thật CC0), `pageSoft×3`, `vinylNeedle×1`, `vinylStop×1`, `windChime×2`, `catPurr×1`, `cupClink×1`, `paperTear×1` (lịch xé), `boxOpen×1`.
- **Ambience**: mỗi lớp gồm 2 file độ dài lệch (47 s + 61 s, −28 LUFS) để không nghe ra vòng lặp; danh sách lớp và mixer ở §5.2 (5 lớp, ≤ 3 phát cùng lúc trên iOS).
- **Nhạc lofi** 70–90 nhịp: HoliznaCC0, Pixabay lofi, **Chillhop / Lofi Girl / Lofi Records bản tải miễn phí chính thức, Uppbeat, Chosic, FMA** (nay được dùng theo chế độ cá nhân `07` §0); giữ `lofi-1..7` v2 nếu nghe ổn; **thư mục nhạc riêng** `lofi\bgm-rieng\` như Phonk. Chọn theo chất lượng: 0 tiếng rè, loop mượt, 70–90 nhịp.

## 5. NÂNG CẤP MAX (Bang 29/11)
Lofi là skin "đắt tiền" nhất sau khi bỏ Phonk — dùng phần ngân sách nhả ra cho cảnh sống. Mọi thứ vẫn tuân `08-HIEU-NANG` (cảnh ≤ 1 canvas + sprite `steps()`).

### 5.1 Cảnh có chiều sâu thật
| Hạng mục | Max làm gì |
|---|---|
| Parallax 4 tầng | xa (trời + toà nhà) · gần (dây điện, ban công đối diện, cây bàng) · khung cửa sắt hoa · phòng. Desktop theo con trỏ ±4/8/12/0 px (**gộp chung vào cùng tick 30 fps của `RainWindow`**, không mở vòng rAF thứ 2, dừng khi rảnh 3 s); mobile **tĩnh** (không gyro) <!-- peer-R1 --> |
| Thời gian thật | 4 trạng thái theo giờ máy: **chiều muộn** (16–18h, nắng cam xiên), **đêm** (18–5h), **bình minh** (5–7h, xanh nhạt), **ngày** (7–16h, mưa sáng) — 4 ảnh ngoài cửa sổ + 2 ảnh phòng (ngày/đêm) inpaint từ ảnh mẹ; đổi trạng thái chỉ khi vào màn mới (crossfade 1.2 s), không giữa câu hỏi; giải phóng ảnh giờ cũ (`img.src = ''`) sau crossfade |
| Thời tiết | mưa nhỏ / mưa rào / tạnh (giọt đọng trên kính, không vệt chảy) / **trăng sau mưa** (sau 21h khi xong phiên) — cùng 1 `RainWindow`, đổi tham số. **Sấm chớp**: tắt mặc định; bật thì chớp chỉ trong khung cửa sổ, ≤ 1 lần / 90 s, ≤ 15% diện tích, ≤ 120 ms (INV-SK-09) |
| Nhân vật | sprite 12 khung: thở ×2, lật trang ×4, viết ×3, vươn vai ×3 (sau mỗi 25 phút pomodoro) — 1 atlas WebP ≤ 90 KB |
| Mèo mướp | 5 hành vi: ngủ thở, vẫy đuôi (đúng), ngẩng đầu (combo 5), **đi qua bàn** (lên level, 1 lần), liếm chân (rảnh > 60 s, mỗi 3 phút) — atlas ≤ 80 KB |
| Ánh sáng | quầng đèn bàn 3 mức theo combo (opacity), **bóng cửa sổ mưa** = lớp caustics tĩnh nhẹ (hoặc vẽ chung trong canvas `RainWindow` ở chế độ Đầy — **bỏ** lớp ảnh lớn trượt `translateY` toàn tường 20 s liên tục để giữ mát máy iPhone sau 45 phút và không vượt trần ≤ 3 animation `steps()` vô hạn; mọi `animation`/`transform`/`rotate` tĩnh về `none !important` khi `reduced-motion` cho `e2e/motion.spec.ts`) <!-- peer-R1 --> |
| Đồ mở khoá | **14 món** (bảng dưới) + **bật/ẩn từng món 1 chạm**; trên **mobile < 768px chỉ hiện tối đa 3 món tiêu biểu** trong dải cảnh (14 món đầy đủ hiện ở phòng desktop + ngăn "Góc phòng của bạn") để không rối mắt 375/390px và giữ trần ≤ 3 sprite động (`bể cá` chỉ animate khi chạm làm toy) <!-- peer-R1 --> |
| Lofi mùa | 3 bộ trang trí theo ngày thật — **Tết**: từ 7 ngày trước tới 10 ngày sau mùng 1 (bảng ngày mùng 1 Tết 2027–2031 viết cứng trong `src/skins/lofi/seasons.ts`), **Trung thu**: 7 ngày quanh rằm tháng 8 (bảng cứng), **Noel**: 15/12–31/12 — chỉ đổi đồ trên kệ, không đổi cảnh chính |

**14 đồ mở khoá (chốt):**
| Lv | Món | Chất liệu âm | Lv | Món | Chất liệu âm |
|---|---|---|---|---|---|
| 2 | đèn dây | thuỷ tinh | 12 | ấm trà sứ | gốm |
| 3 | chậu trầu bà cấp 1 | gốm | 14 | chậu trầu bà cấp 3 | gốm |
| 5 | poster bản đồ thế giới | giấy | 16 | mèo đen thứ 2 | vải (gừ) |
| 6 | khung ảnh (ảnh riêng `art-rieng` nếu có) | gỗ | 18 | gối mèo | vải |
| 8 | chậu trầu bà cấp 2 | gốm | 20 | đèn lồng giấy | giấy |
| 9 | radio cassette (đổi bài thật) | nhựa | 23 | bể cá nhỏ (cá sprite 2 khung) | thuỷ tinh |
| 11 | kệ sách đầy | gỗ | 26 | máy đĩa than | gỗ + kim loại |
(Mốc level đọc từ level sẵn có; không ghi dữ liệu mới.)

### 5.2 Âm thanh như phòng thật
- **Mixer ambience 5 lớp** (mỗi lớp thanh trượt riêng, lưu pref): mưa mái tôn, mưa kính, hẻm xa (xe máy, rao đêm rất nhỏ), quạt trần, mèo gừ. **Kiến trúc chuẩn iOS Safari (sửa bẫy `el.volume` read-only `1.0` + `<audio>` cướp luồng trên WebKit):** giữ BGM trên 1 thẻ `<audio>` stream của `bgmEngine`, còn ≤ 3 lớp ambience đang bật chạy bằng **vòng lặp mono ngắn 15–22 s (24 kHz `.m4a`, lệch độ dài ví dụ 17 s + 23 s) giải mã 1 lần vào `AudioContext` dùng chung (`AudioBufferSourceNode` + `GainNode` riêng từng lớp, tổng PCM ≤ 6 MB, giải phóng `buffer = null` khi đổi skin)** → cả 5 thanh trượt chỉnh âm lượng thật 100% trên iPhone mà không đụng lỗi WebKit 291892. <!-- peer-R1 -->
- **Máy đĩa than / cassette thật**: chọn bài trên giao diện đầu đĩa (kim đặt lên, crackle, chuyển bài có tiếng tua băng); 3 playlist (tên chuẩn `ielts-vn-copy`, bỏ cụm dịch ngược "Ngủ gật chống"): *Đêm mưa* (lo-fi hip hop 70–85), *Cà phê sáng* (jazzhop 85–95), *Tỉnh táo học sáng* (thư mục `chong-ngu-gat`, lo-fi nhịp nhanh 90–100) cho chế độ ngày. <!-- peer-R1 -->
- SFX theo vật liệu: gõ phím cơ (thock), lật vở ô li, đặt ly sứ, xé lịch, mở hộp thiếc — foley thật.
- **Hoà âm theo key**: kalimba/chuông của sự kiện đúng lấy nốt trong thang ngũ cung **đúng key bài đang phát** (beat-grid ghi `key` cho cả lofi) → luôn hoà nhạc.

### 5.3 Trải nghiệm học
- **Pomodoro sống**: ly phin cạn dần (25 phút), hết → nhân vật vươn vai, mèo đi qua, gợi ý "Nghỉ xíu, pha trà nha"; nghỉ 5 phút cảnh mờ + mưa nhỏ lại. **Nếu hết giờ khi đang làm câu**: không làm gì tới khi câu hiện tại nộp xong **và** ngoài Calm Zone (INV-SK-21). Trạng thái: `startedAt` ghi vào `skinPrefs.lofi` **1 lần** khi bắt đầu/dừng (không ghi mỗi giây); tắt app quá 30 phút → reset.
- **Polaroid kỷ niệm**: mỗi phiên xong chụp 1 polaroid của chính căn phòng lúc đó (trạng thái giờ/thời tiết/đồ đang bật) — dựng bằng DOM thu nhỏ, không chụp ảnh màn thật; lưu kv `lofi_polaroids` (≤ 7 mục, ghi 1 lần cuối phiên — tạo ở T3.5); "rửa ảnh" 2 lớp opacity (`12` §3).

## 6. Kiểm slop riêng
- [ ] Cảnh có ≥ 3 chi tiết Việt Nam nhận ra ngay (cửa sắt hoa, phin, lịch bloc, quạt trần, trầu bà) và **không** giống bố cục Lofi Girl (reviewer đặt cạnh ảnh Lofi Girl ghi 1 câu khác ở đâu).
- [ ] 0 chữ giả trên biển hiệu/sách/poster (xoá ở hậu kỳ).
- [ ] 1 nguồn sáng (đèn bàn) + ánh lạnh từ cửa sổ; không mâu thuẫn bóng.
- [ ] Phòng phản ứng ≥ 3 sự kiện học.
- [ ] Hub rảnh 10 s: rAF ≤ 160 (mưa 30 fps); tab ẩn → 0.
