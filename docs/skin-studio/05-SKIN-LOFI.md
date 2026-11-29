# 05 · SKIN LOFI — "Lofi" (làm lại hoàn toàn)

> Nguồn: `nghien-cuu/03-PAPER-VA-LOFI.md` Phần II (gọi tắt [L]); `05-CARD-FEEL-BALATRO.md` §5.7; `01-GAME-FEEL` F2.
> Id: `lofi`. Thay bản v2.1 "nền kem + viền nâu".

## 1. Câu định vị & điểm nhớ

*"9 giờ tối, mưa ngoài cửa sổ. Đèn bàn vàng, đĩa than quay, cốc trà bốc hơi, con mèo ngủ trên bậu cửa. Bạn học thêm một chút nữa — không vội, nhưng không buồn ngủ."*

- **Điểm nhớ duy nhất:** **căn phòng sống và lớn lên theo bạn** — mèo vẫy đuôi khi đúng, đèn sáng hơn khi combo, mưa tạnh khi xong phiên, lên level thì **mở khoá đồ vật mới trong phòng** (Kind Words / Unpacking).
- Tham chiếu: Lofi Girl (1 khung cảnh + vài vòng lặp nhỏ), **Spirit City: Lofi Sessions · Virtual Cottage · gogh: Focus with Your Avatar** (3 app bạn đồng hành học tập viral 2024–2026 trên Steam/Reddit `r/CozyGamers`: kết hợp to-do + đồng hồ + mở khoá đồ decor/thú cưng + mixer âm mưa/crackle độc lập), Coffee Talk (trong ấm / ngoài mưa lạnh, 1 mood board), Kind Words (câu hỏi như lá thư), Animal Crossing (UI mềm, âm hiền), Unpacking (âm theo vật liệu), Endel (SFX theo thang ngũ cung luôn hoà nhạc), Rainy Mood (mưa ngẫu nhiên hoá không nghe ra vòng lặp), Messenger của abeto (chill mà vẫn "chơi") [L §B, R1 C2].
- Bài học thất bại & lời người dùng thật (`r/CozyGamers`): lofi.co đóng cửa 05/2024 và *Virtual Cottage* bị bỏ sau 2 tuần nếu phòng đứng yên không có tiến trình mở khoá; ngược lại ở *Spirit City*, người học đòi **xem trước & bật/tắt được đồ vật đã mở khoá** để bàn học không rối mắt khi cần tập trung → phòng phải **phản ứng với việc học** và cho ẩn/hiện đồ decor trong 1 chạm. <!-- peer-R1 -->

## 2. Bảng màu — 2 chế độ (khối `:root[data-atmosphere="lofi"]`, biến thể `[data-lofi-time="day"]`) [L §A.2]

**Đêm mưa (mặc định sau 17h)** — cảnh tường đêm nằm ở `--color-scene-*` (`[data-on-scene]`), còn **bộ biến nền UI (`--color-bg/surface/surface-2`) giữ cùng cực giấy/mặt bàn ấm** (tránh mâu thuẫn toán học `contrast.mjs` khi kiểm `text`/accent trên cả `bg` lẫn `surface`, và giữ các màn ngoài sổ như `Stats`/`Settings` đọc rõ > 10:1):

| Token | Hex | Vai trò | Tương phản |
|---|---|---|---|
| `--color-scene-bg` | `#2A2238` | tường phòng tím than ấm (chỉ trong `Backdrop` / dải cửa sổ `[data-on-scene]`) | — |
| `--color-scene-1` | `#3A2F45` | đồ vật tối, khung cửa sổ | chữ kem 10.46 |
| `--color-scene-2` | `#4B5D7A` | kính cửa sổ đêm | trang trí |
| `--color-scene-lamp` | `#FFC777` | ánh đèn bàn trên cảnh tối | 9.89 trên `scene-bg` |
| `--color-text-on-scene` | `#F3E9DC` | chữ trên cảnh tối | 12.64 |
| `--color-text-dim-on-scene` | `#C9BBD0` | chữ phụ trên cảnh tối | 8.31 |
| `--color-bg` | `#EFE2D0` | mặt bàn gỗ/lót bàn ấm (nền chung cho mọi màn) | — |
| `--color-surface` | `#F6EBDD` | giấy sổ tay (nơi học) | — |
| `--color-surface-2` | `#E6D6C1` | thẻ phụ, gáy tab sổ | — |
| `--color-text` | `#3B2A22` | chữ mực nâu trên bàn/sổ | ≥ 10.2 trên cả 3 nền |
| `--color-text-dim` | `#5D4538` | chữ phụ trên bàn/sổ | ≥ 5.8 |
| `--color-text-faint` | `#6B5142` | chú thích (≥ 4.5:1 trên `surface-2`) | ≥ 4.7 |
| `--color-border` | `#7A6352` | viền thành phần (`contrast.mjs` ≥ 3.0:1 trên cả 3 nền) | ≥ 3.4 |
| `--color-border-strong` | `#564134` | gáy sổ, viền đậm | ≥ 6.4 |
| `--color-border-subtle` | `#DAC8B2` | đường kẻ chấm trong sổ | trang trí |
| `--color-brand` = `--color-writing` | `#8A3B16` | mực cam đất đậm (chữ/nút AA) | ≥ 5.5 |
| `--color-on-accent` | `#FFFDF9` | chữ kem sáng trên nút màu | ≥ 5.1 |
| `--color-correct` = `--color-reading` | `#245E43` | đúng (trên sổ/bàn) | ≥ 5.6 |
| `--color-wrong` = `--color-speaking` | `#992931` | sai mềm (trên sổ/bàn) | ≥ 5.5 |
| `--color-partial` | `#754300` | gần đúng | ≥ 5.5 |
| `--color-info` / `-listening` / `-vocab` / `-exam` | `#1D566E` / `#165864` / `#5B289E` / `#564134` | các màu kỹ năng AA trên giấy ấm & với `on-accent` | ≥ 5.3 |
| `--color-reading-bg` / `-ink` | `#F6EBDD` / `#2E2019` | vùng đọc dài (≥ 12:1) | 12.68:1 |
| `--color-judge-*-on-scene` | sage `#9DB49A` / rose `#E7A9A0` | đúng/sai khi hiện trên cảnh tối | 6.81 / 7.64 | <!-- peer-R1 -->

**Ngày (trước 17h, chống buồn ngủ):** `--color-scene-bg` chuyển sang `#D8E2DC` (cửa sổ mưa ban ngày, đèn tắt), giữ sổ ấm `#FFFDF9` / `#F5ECE0`. Người dùng ép được "Luôn đêm / Luôn ngày / Theo giờ".

## 3. Chữ [L §D.1]
| Vai trò | Font (có `vietnamese`) |
|---|---|
| `--font-body` (thẻ học) | **Nunito** (hoặc **Lexend** cho đoạn đọc dài) 17–18px |
| `--font-display` (điểm số, tiêu đề) | **Baloo 2** (ưu tiên — đã có sẵn woff2 trong dự án, tránh rơi vào tổ hợp kem + serif + terracotta của AI-slop #1 trong `frontend-design`) <!-- peer-R1 --> |
| `--font-ui` | Be Vietnam Pro / Quicksand (chỉ nhãn ngắn) |
| `--font-hand` (ghi chú, sticky note) | **Pangolin** / Mali / Itim |
| **Cấm** | Caveat, Fredoka, Sniglet, Zen Maru Gothic, Comic Neue (không có tiếng Việt) |

## 4. Vật liệu, hình khối, chuyển động
- Giấy kem bo 6–10px, gáy lò xo / lưới chấm mờ, băng keo washi dán góc, bóng mềm ấm. Nút như **phím cơ êm**: lún 2px, bóng co. Khi `[data-reduced-motion="true"]`, độ xoay sticky `±1.5°` trả về `transform: none` (`e2e/motion.spec.ts`). <!-- peer-R1 -->
- `MotionGrammar`: `soft {180,22}`, `tiltMax 6°`, idle ±2° chu kỳ 9 s, flip 550 ms ease mềm, deal-in "rơi nhẹ xuống bàn" stagger 90 ms, `routeStyle: 'dissolve'` (sticky note mới trượt + rotate ±1.5°, 420 ms, camera pan 8px), `motion-scale 1.3`, **shake 0** (thay bằng "thở" chậm).
- Phản hồi tap vẫn ≤ 100 ms (chậm ≠ lờ đờ).

## 5. Cảnh sống (Scene) — ngân sách hiệu năng [L §A.3]
| # | Lớp | Công nghệ | Chi phí |
|---|---|---|---|
| 1 | phòng tĩnh (tường, bàn, kệ) | 1 WebP ≤ 150 KB (mobile ≤ 90 KB) | ~0/frame |
| 2 | ngoài cửa sổ (thành phố đêm, blur sẵn) | WebP ≤ 40 KB, parallax ±8px theo con trỏ (desktop), lerp, 30 fps; **không gyro** | rất thấp |
| 3 | **mưa trên kính** | **1 canvas 2D cắt theo khung cửa sổ** (không toàn màn), DPR ≤ 1.5, 30 fps, ≤ 60 vệt + ≤ 25 giọt sprite pre-render, thỉnh thoảng 1 giọt trượt | thấp–vừa |
| 4 | đèn, hơi nước, mèo, đĩa than | DOM + CSS transform/opacity, sprite PNG `steps()` | rất thấp |
| 5 | sổ tay (UI học) | DOM | — |
| 6 | grain + vignette | PNG tĩnh + `radial-gradient` | 0 |

- Mưa tự dừng khi `document.hidden`, khi `juiceLevel ≠ full` (thay ảnh tĩnh có giọt vẽ sẵn), khi frame trung bình > 20 ms trong 2 s (hạ 15 fps → tĩnh).
- **Cấm video nền** (Low Power Mode chặn autoplay; video không phản ứng được sự kiện).
- Mobile `/play/*`: cảnh mưa + tai mèo lồng gọn vào **nền dải HUD 56px trên đầu** (`[data-on-scene]`), sổ tay bắt đầu ngay bên dưới để giữ `cardTop ≤ 80px` và ≥ 2 đáp án nằm trọn trong màn `375×667` (`qa:fold` xanh 100%, tuyệt đối không chèn khối 120px riêng đẩy câu hỏi xuống sâu). <!-- peer-R1 -->

## 6. Bố cục theo màn
| Màn | Lofi làm gì |
|---|---|
| HUD | Kệ gỗ nhỏ: đồng hồ treo (giờ thật), cốc trà (hơi nước = thời gian còn tới giờ nghỉ), chậu cây (lớn theo streak), level trên nhãn đĩa than |
| Hôm nay | Sổ tay to-do trên bàn: nhiệm vụ chính = trang đầu (1 CTA chính), gạch bằng bút chì khi xong |
| Sảnh | **Kệ sách / bàn học**: desktop là các ngăn kệ gỗ; mobile `< 768px` hiển thị dạng **nhãn kẹp ngang / thẻ mục lục sổ tay** (cấm xoay chữ tiếng Việt dọc 90° trên gáy sách hẹp gây mù chữ trên màn 390px); trên mặt bàn đặt **Hộp Bùa**, **Sổ từ**, dải **4 huy hiệu Cổng Band** và kẹp giấy `Ngược` (giữ 1 CTA chính "Vào nhanh"); chạm → mở thẻ chế độ <!-- peer-R1 --> |
| Chọn chế độ | Lá thư mở trên bàn (Kind Words): tiêu đề, thời lượng, 2 nút |
| Màn chơi | Desktop: cảnh phòng 40% trái + sổ tay 60% phải. Mobile: dải cửa sổ + sổ tay. Câu hỏi = trang sổ; đáp án = sticky note/thẻ giấy |
| Kết quả | Kim đĩa nhấc lên, **mưa tạnh dần**, cửa sổ hửng sáng; tổng kết = **polaroid** kẹp lên dây đèn (ảnh = khoảnh khắc phòng lúc xong), số đếm chậm |
| Lên level | **Mở khoá đồ vật trong phòng** (đèn mới, poster, mèo thứ 2, cây lớn): đồ vật pop vào chỗ 350 ms + bụi lấp lánh |
| Preview | Đèn bật, mưa bắt đầu, mèo ngẩng đầu, 1 nốt kalimba |

## 7. Ngữ pháp sự kiện [L §E]
| Sự kiện | Hình | Âm | Thời lượng |
|---|---|---|---|
| `session.start` | đặt kim đĩa than, đèn bật | kim chạm đĩa + crackle fade-in 1.5 s + nhạc vào | 600 ms |
| `route.*` / câu kế | sticky note/lá thư mới trượt từ chồng giấy, rotate ±1.5° | lật giấy mềm (low-pass) | 420 ms |
| `ui.tap` | phím cơ lún 2px | "thock" trầm (4 biến thể, ±6%) | 60/120 ms |
| `answer.perfect/great/good` | 5–8 đốm sáng ấm bay lên từ thẻ, **mèo vẫy đuôi** (sprite 1 lần), đèn +5% | **kalimba 1 nốt** ngũ cung (C–D–E–G–A) theo combo | 700 ms |
| `answer.near` | thẻ nghiêng đầu nhẹ + note vàng "gần rồi" | kalimba nốt lơ lửng | 400 ms |
| `answer.miss` | thẻ "thở dài" (scale .98 → 1), đáp án đúng hiện trên **sticky note vàng** | 1 nốt thấp mềm (kalimba C2), không buzzer | 300 ms |
| `combo.milestone` 3/5/10 | chuông gió rung / cây nảy 1 lá / hơi nước dày hơn | nốt leo dần; x10 = hợp âm chuông gió | 400–700 ms |
| `combo.break` | đèn dịu lại 3% | không âm | 300 ms |
| pomodoro nghỉ | cốc hết hơi → "đi pha trà": cảnh mờ, mưa nhỏ lại | BGM −6 dB | — |
| `session.end` | như §6 Kết quả | **vinyl stop**: `rate` 1→0.5 trong 600 ms rồi fade; crackle còn 2 s | ≤ 3 s |
| `level.up` | mở khoá đồ vật | hộp mở + chuông | 1.2–1.8 s |
| `streak.day` | lịch treo tường xé 1 tờ | xé giấy | 800 ms |

## 8. Âm thanh & nhạc [L §D.2, D.3]
- SFX "êm": low-pass 4–6 kHz, attack 8–15 ms, 1 convolver reverb phòng nhỏ chung, thang **ngũ cung**.
- Nguồn: Freesound CC0 (vinyl crackle #531438, #398817, #532159, #266786; kalimba #536550, #691805, #441143, #537519, #177480 — mở từng trang kiểm lại), Kenney Interface Sounds (CC0), Sonniss GDC (mưa/quán). Mưa, quán, phím cơ, chuông gió, marimba: **chọn tay** (Freesound đã rate-limit khi research).
- Ambience mưa: 2 lớp lặp độ dài lệch (47 s + 61 s) để không nghe ra vòng lặp.
- **Nhạc:** giữ `lofi-1..7.m4a` nếu license rõ; bổ sung **HoliznaCC0** (CC0). Pixabay được (ghép vào app). **Cấm** Chillhop, Lofi Girl/Lofi Records (license cho creator video, không cho app), FMA "ND" (cấm cắt loop). 70–90 BPM, tránh < 65.
- Mức: mưa + crackle ≤ −18 LUFS tương đối SFX; crackle mặc định nhỏ; mỗi lớp có nút tắt riêng. Tổng SFX ≤ 600 KB.

## 9. Asset cần làm (art direction ở `07-ASSET-PIPELINE` §5)
| Asset | Spec | Cách có |
|---|---|---|
| **key art phòng** (tường, bàn, kệ, cửa sổ) | 1920×1080 + 900×1600, tách lớp PSD/PNG: phòng, cửa sổ, đèn, cốc, mèo, đĩa, cây | **tự vẽ vector/flat (khuyên)** hoặc AI-gen theo quy trình "1 ảnh mẹ + inpaint + palette khoá" |
| ngoài cửa sổ đêm + ngày | 2 WebP ≤ 40 KB, blur sẵn | cùng nguồn key art |
| mèo | sprite sheet 4 frame × 3 hàng (thở / vẫy đuôi / ngẩng đầu) | tự vẽ |
| hơi nước | 3 PNG sợi khói blur sẵn | tự vẽ |
| giọt mưa | 1 sprite pre-render (highlight + viền tối) | canvas sinh lúc chạy |
| đồ vật mở khoá | ≥ 8 PNG (đèn, poster, cây ×3 cấp, mèo 2, đèn dây, kệ) | cùng art direction |
| polaroid khung | CSS + 1 PNG băng keo | tự làm |

## 10. Giọng chữ
- Chuẩn `ielts-vn-copy` (ấm, gọn, nhẹ nhàng): tên skin **"Góc học mưa (Lofi)"**, tiêu đề Hôm nay **"Góc học tối nay"**, CTA chính **"Bắt đầu học"**, Sảnh **"Chọn bài học"**, vùng đọc **"Bài đọc · Passage 2"**, kết quả **"Tổng kết buổi học"**. Câu gợi nhẹ (≤ 1 trợ từ, không dấu chấm cuối nút/toast): "Ổn áp nè", "Thêm một câu nữa nha", "Nghỉ xíu, pha trà nha". Không chữ "CORRECT!" to. <!-- peer-R1 -->
- Judgement: Tuyệt / Ổn áp / Được nè / Gần rồi / Chưa đúng.
- Rank: chữ hạng chung (**"Hạng S · Rất đều tay"**) + 1 câu nhận xét cụ thể bằng số thật ghi tay trên polaroid.

## 11. Calm zone & chống buồn ngủ
- Đoạn đọc dài luôn trên giấy kem (`--color-text` 11.59:1), không đặt trên cảnh tối. Calm: mưa vẫn chạy (ở khung cửa sổ, ngoài vùng chữ), tắt hạt/idle trên thẻ.
- Chống buồn ngủ: chế độ ngày tự bật trước 17h; phiên 25 phút + nghỉ 5; nhắc đứng dậy sau 2 pomodoro; accent đèn bàn đủ bão hoà.

## 12. Kiểm "AI slop" riêng cho Lofi
- [ ] Không còn "nền kem + viền nâu + card bo đều"; nội dung nằm trên **đồ vật** (sổ tay, sticky, lá thư, polaroid).
- [ ] Phòng phản ứng ít nhất 3 sự kiện học (đúng → mèo, combo → đèn/cây, xong → mưa tạnh).
- [ ] Key art qua kiểm 5 dấu hiệu slop (vật vô nghĩa, nguồn sáng mâu thuẫn, chữ giả, chi tiết đều tăm tắp, bóng loáng plastic).
- [ ] Mọi ảnh cùng 1 palette khoá (≤ 8 màu chủ đạo) và 1 nguồn sáng (đèn bàn).
