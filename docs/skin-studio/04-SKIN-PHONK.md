# 04 · SKIN PHONK — "Phonk" (làm lại hoàn toàn)

> Nguồn: `nghien-cuu/02-PHONK.md` (gọi tắt [K]), mục B2 Amanote/rhythm game; `05-CARD-FEEL-BALATRO.md` §5.7; `01-GAME-FEEL` F2.
> Id: `phonk`. Bỏ hẳn "nền tím + viền neon trên lưới card SaaS" của v2.1.

## 1. Câu định vị & điểm nhớ

*"Đêm, đường cao tốc ướt, đèn hậu đỏ. Bass 808 dội, cowbell gõ. Mỗi câu đúng là một cú vào cua — tem PERFECT đập xuống đúng phách."*

- **Điểm nhớ duy nhất:** **mọi thứ khớp nhịp** — tem judgement, bộ đếm combo, màn rank đều rơi đúng phách của bài đang phát (như Hi-Fi Rush / game nhịp **Amanotes**), nhưng **người học không bao giờ bị bắt trả lời theo nhịp**.
- Tham chiếu: Persona 5 (một màu thương hiệu, đường chéo, chữ cắt dán, All-Out Attack), Hi-Fi Rush (animation nội suy rơi đúng phách, không khoá input), Devil May Cry 5 (rank D→SSS leo trên HUD), Need for Speed Unbound (graffiti chỉ bật khi đổi trạng thái), Jet Set Radio (stencil, bóng cứng cel), **Amanotes (*Magic Tiles 3* / *Tiles Hop*: sóng xung kích toả từ điểm chạm, vạch lane phát sáng), *UNBEATABLE [white label]*, *Muse Dash*, *Vivid/Stasis*, *Neon White*, Beatstar, osu! kiai, Tetris Effect** (judgement, combo, pulse theo đoạn drop, SFX cùng key bài) [K §B, B2]. <!-- peer-R1 -->

## 2. Bảng màu (khối `:root[data-atmosphere="phonk"]`) [K A4]

| Token | Hex | Vai trò | Tương phản |
|---|---|---|---|
| `--color-bg` | `#0B0A0E` | đen nhựa đường | — |
| `--color-surface` | `#17141C` | thẻ | — |
| `--color-surface-2` | `#221E29` | nổi, input | — |
| `--color-text` | `#F2EDE4` | trắng xương | 16.93 / 15.62 / 14.01 |
| `--color-text-dim` | `#A59DAE` | chữ phụ | 7.55 |
| `--color-text-faint` | `#92899C` | chú thích phụ (≥ 4.5:1 trên `surface-2`) | ≥ 5.2 |
| `--color-border` | `#787086` | viền tương tác (`contrast.mjs` ≥ 3.0:1 trên cả 3 nền) | ≥ 3.3 |
| `--color-border-strong` = `--color-chrome` | `#C9CCD3` | viền kim loại, icon | 12.28 |
| `--color-border-subtle` | `#312B3B` | đường chia chìm | trang trí |
| `--color-brand` | `#FF2E4D` | đỏ đèn hậu: combo, đường chéo, thương hiệu | 5.40 trên bg (chữ lớn); **chữ trên nền đỏ phải là đen** (5.16) |
| `--color-brand-deep` | `#C8102E` | mảng trang trí đỏ sâu (không dùng làm `--btn-accent` chung vì `on-accent` là đen) | — |
| `--color-on-accent` | `#0B0A0E` | chữ đen nhựa đường trên mọi nút/nhãn màu sáng | ≥ 5.1 |
| `--color-judge-perfect` = `--color-correct` | `#B8FF2C` | chanh axit | 16.33 |
| `--color-judge-miss` = `--color-wrong` | `#FFB020` | hổ phách đèn natri (sai **không** đỏ) | 10.79 |
| `--color-partial` | `#FFD166` | gần đúng (`SUÝT`) | ≥ 12.0 |
| `--color-info` / `-listening` | `#4CE0FF` / `#38BDF8` | thông tin, vòng focus, Listening | ≥ 9.0 |
| `--color-vocab` / `-reading` / `-writing` / `-speaking` / `-exam` | `#C49BFF` / `#7DFF6B` / `#FFB020` / `#FF5C77` / `#C9CCD3` | 6 kỹ năng (đạt ≥ 4.5:1 trên `surface-2`, `mix16`, và với `on-accent` `#0B0A0E`) | ≥ 5.1 |
| `--color-accent-2` | `#9B6BFF` | tím đêm — chỉ điểm | 5.58 |
| `--color-reading-bg` / `-ink` | `#15131A` / `#E6E0D6` | "vào hầm" | 14.03 | <!-- peer-R1 -->

Luật màu: **70% đen / 20% trắng xương / ≤ 10% đỏ** — đỏ hiếm nên khi xuất hiện là có sự kiện (Persona 5). Không dùng màu một mình: đúng = chanh + ✓ + âm lên; sai = hổ phách + gạch chéo + âm xuống. Không bao giờ đẩy đỏ về `#FF0000` (đỏ bão hoà = rủi ro động kinh WCAG 2.3.1).

## 3. Chữ [K E1]
| Vai trò | Font (có `vietnamese`) |
|---|---|
| `--font-display` (số combo, tiêu đề, rank) | **Anton** (+ Big Shoulders Display variable để animate độ đậm theo combo) |
| `--font-ui` (HUD, nhãn nén) | **Saira Extra Condensed** / Barlow Condensed |
| `--font-body` (đọc dài, câu hỏi) | **Be Vietnam Pro** 17–18px, chữ thường, không nghiêng |
| `--font-deco` (tem chữ Nhật, rank gothic) | **Dela Gothic One** (chỉ subset `text=ドリフト全開次へ完璧連続` ~3 KB cho tem chữ Nhật `--font-jp-stamp`; **không** gán subset này cho chữ Việt) · **Grenze Gotisch** (chỉ chữ rank, nạp lười) <!-- peer-R1 --> |
| **Cấm** | Bebas Neue, Teko, Archivo Black, Staatliches, Orbitron, Russo One (không có tiếng Việt) |

Chữ Nhật (ドリフト, 全開, 次へ, 完璧, 連続) **chỉ trang trí**, mờ 8–20%, không mang nghĩa nội dung. Cắt dán ransom-note chỉ cho 1–3 từ tiêu đề/tem.

## 4. Vật liệu, hình khối, chuyển động
- Góc 0; khối vát bằng `clip-path: polygon()`; viền 2px; **bóng cứng** `4px 4px 0` (ấn → `1px 1px 0`, cảm giác "đạp phanh"). Khi `[data-reduced-motion="true"]`, mọi độ nghiêng tĩnh (`skew`/`rotate` −8°) trả về `transform: none` để qua `e2e/motion.spec.ts`. <!-- peer-R1 -->
- Texture: grain PNG 256px tĩnh (đổi `background-position` theo `steps` 8–12 fps **chỉ** ở Hub/kết quả bằng `transform: translate3d()` trên lớp phủ dư viền — không animate trực tiếp `background-position` theo AP-10), halftone PNG tile 64–128px opacity .06–.12, scanline `repeating-linear-gradient` .04. **Cấm** `feTurbulence`, `backdrop-filter`, `mix-blend-mode` vùng lớn. <!-- peer-R1 -->
- `MotionGrammar`: `punch {1100,16}`, `tiltMax 13°` (Hub 16°), idle ±4° chu kỳ 4 s (bám BPM khi có nhạc), flip 300 ms + 2 bản sao mờ (motion blur giả), deal-in lao từ ngoài vào có skid, `routeStyle: 'slash'`, `motion-scale 0.85`, shake ≤ 4 px (Governor G5).
- Thiết kế **pose-to-pose** (nhảy khung có chủ ý như P5) để vẫn đẹp ở 30 fps Low Power Mode.

## 5. Bố cục theo màn
| Màn | Phonk làm gì |
|---|---|
| HUD | Tachometer nghiêng: level + vòng XP như kim đồng hồ tốc độ; chuỗi ngày; nút nhạc hiện tên bài + "nhịp 140" nhỏ |
| Hôm nay | **"SETLIST TỐI NAY"**: nhiệm vụ chính là hàng chữ khổng lồ nghiêng −8° có duy nhất 1 CTA chính "VÀO SỐ"; nhiệm vụ phụ là track nhỏ bên dưới |
| Sảnh | **Track select kiểu rhythm game**: danh sách hàng chữ Anton lớn nghiêng, mỗi chế độ = 1 "track" (tên, độ khó ★, thời lượng, nhãn `REMIX/NGƯỢC` cho L1/R1–R3/S1); hàng đang chọn nền trắng chữ đen, viền răng cưa clip-path, vạch sóng nhạc nhỏ bên mép nhún theo nửa nốt khi nhạc chạy (1 CTA chính `VÀO SỐ`); thanh trên "GARAGE" chứa **4 Cổng Band Gate**, ngăn **Độ xe (Bộ Bùa)** và **Kho từ**. **Không card.** <!-- peer-R1 --> |
| Chọn chế độ | Slash vào, 2 thẻ chế độ (Luyện / Tốc độ) nghiêng như bìa đĩa, nút "VÀO SỐ" |
| Màn chơi | Sân khấu tối; đường chéo đỏ trang trí ở rìa (≤ 15% mỗi bên); khung câu hỏi phẳng `--color-surface` **không nghiêng** (`cardTop ≤ 80px` trên `375×667`); bộ đếm combo lớn góc phải trên; thanh tiến độ dạng vạch đường |
| Kết quả | **Màn rank rhythm game**: màn đen + slash đỏ → các chỉ số (độ chính xác %, combo dài nhất, thời gian, XP) đếm lên, mỗi chỉ số dừng đúng 1 phách → chữ rank slam ở phách 1 ô nhịp kế → 3 sao mục tiêu bật theo phách. Chạm để bỏ qua mọi bước |
| Lên level | Takeover: marquee outline "LÊN SỐ — LEVEL 7 — LÊN SỐ —" (`translateX`), số level slam, silhouette xe drift lướt 1 lần, tem 全開 |
| Preview (SkinPicker) | 3 giây: slash, tem PERFECT, cowbell 2 nốt |

## 6. Ngữ pháp sự kiện [K §F]
Quy ước: **L1** = phản hồi tức thì (< 16 ms, không quantize). **ACC** = accent, dời vào lưới 1/8 phách nếu Beat Clock đang chạy và phách kế ≤ `beatLen/8`. **RM** = bản `juiceLevel: light`.

| Sự kiện | Hình (L1 → ACC) | Âm | Thời lượng | RM |
|---|---|---|---|---|
| `route.*` | slash 2 lớp (đỏ → đen) chéo −12°; tem 次へ lóe 80 ms (.2); nội dung mới trượt 24px; điểm phủ kín rơi vào phách nếu kịp | whoosh ngược + kick 808 tổng hợp ở điểm phủ (−8 dB) | 320 ms (co 280–420) | crossfade 150 ms, im |
| `ui.tap` | `scale .96` + bóng `4px→1px` + tia vạch sáng ngắn toả từ toạ độ chạm (`pointerdown` kiểu *Magic Tiles 3*) | tick 808 hi-pass −14 dB, `0 ms` không quantize | 90 ms | giữ nguyên (bỏ tia) |
| `answer.perfect/great/good` | L1: viền chanh + ✓ + vạch xung kích ngang qua thẻ đáp án. ACC: tem "PERFECT"/"NGON"/"ỔN" slam (scale 1.4→1, rotate −6°, bóng đỏ cứng); burst halftone 12–24 hạt; 完璧 mờ 10% sau tem | L1 (`0 ms`): tiếng snap cơ học tức thì; ACC: cowbell 808 tổng hợp, pitch = bậc ngũ cung theo combo **theo key bài**, chỉ quantize lên lưới 1/16 khi `effectiveLatency ≤ 80 ms` (tránh trễ tay trên Bluetooth); −6 dB <!-- peer-R1 --> | 240 ms | ✓ + màu + âm, không hạt/xoay |
| `answer.near` | viền hổ phách nhạt + tem "SUÝT" nhỏ | cowbell nốt lơ lửng | 220 ms | màu |
| `answer.miss` | L1: viền hổ phách + gạch chéo + **đáp án đúng hiện bình tĩnh**. ACC: glitch chữ tem 2 nhịp (`text-shadow` đỏ/xanh ±2px) 120 ms. **Không rung màn, không đỏ toàn màn** | 808 "bwomp" trượt xuống quãng 4, −10 dB | 200 ms | viền + ký hiệu + âm nhẹ |
| `combo.milestone` 3 | bộ đếm `x3` xuất hiện (Anton, −8°), thở theo nửa nốt (scale 1→1.04) | + hi-hat tổng hợp | — | số tĩnh |
| `combo.milestone` 5 | vệt lốp SVG sau bộ đếm (dashoffset 400 ms); speedlines canvas 12 đường ở rìa (.15); nền sang mood `build` (hổ phách) | cowbell 2 nốt | 400 ms | bỏ speedlines |
| `combo.milestone` 10 "DRIFT MODE" | **1 lần**: dải đỏ chéo quét ngang (All-Out), "DRIFT!" + ドリフト; rung 4px 200 ms; sau đó vignette đỏ thở theo nửa nốt (opacity ≤ .18) khi combo còn giữ | riser 1 ô nhịp → kick + cowbell phách 1 | 900 ms | fade, không rung/vignette |
| `combo.milestone` 20+ | chỉ tem nhỏ + tăng `font-weight` Big Shoulders — **không leo cường độ** | cowbell octave cao | 300 ms | số |
| `combo.break` | "tape-stop": số combo co .8, desaturate, rơi 8px | tape-stop pitch-down 150 ms −14 dB | 300 ms | fade |
| `session.end/rank` | như §5 Kết quả; rank S+ thêm burst + split đỏ-đen kiểu comic panel + tagline | mỗi chỉ số 1 tick; rank = kick + cowbell + crash; S+ thêm riser | 2.5–4 s theo BPM | hiện tĩnh, 1 tiếng |
| `level.up` | như §5 | riser → drop 808 | 1.6–2.4 s | thẻ tĩnh |
| `calm.enter` ("vào hầm") | nền mờ về `--color-reading-bg`, tắt grain/halftone/pulse/speedlines, chỉ 1 chấm tachometer tĩnh ở góc | BGM −12 dB trong 1 ô nhịp (PC thêm lowpass 600 Hz "nghe từ trong xe"; iOS chỉ âm lượng) | 600 ms | đã tĩnh |
| `calm.exit` | slash nhẹ, nhịp bật lại ở phách 1 ô nhịp kế | BGM về mức cũ | 1 ô nhịp | fade |

Luật riêng: một sự kiện lớn mỗi lần (x10 trùng câu cuối → gộp vào màn rank); đáp án và câu hỏi **không bao giờ** bị che/nghiêng/glitch — hiệu ứng chỉ ở vỏ.

## 7. Âm thanh & nhạc
- **SFX tổng hợp 0 KB** trong `synthRecipes`: cowbell 808 (2 sóng vuông 800 + 540 Hz → bandpass ~800 Hz → envelope + WaveShaper nhẹ), kick/808 từ oscillator, hi-hat noise, tape-stop. Lowpass cowbell ~4 kHz (bớt chói 2–5 kHz).
- Sprite bổ sung (≤ 300 KB): whoosh, riser 1 ô nhịp, crash ngắn, scratch — Freesound CC0 (mở từng trang kiểm license; "Phonk Cowbell 1 A" #849607 đã xác nhận CC0) hoặc Sonniss.
- **BGM:** 8 bài `phonk-1..8.m4a` hiện có — **bắt buộc ghi lại nguồn + license** trước khi dùng (GS1). Bổ sung từ Pixabay Music (không cần ghi công, cấm phân phối file rời, coi chừng sample bên thứ ba) và FMA "Conceited" – Beat Mekanik (CC BY 4.0, ghi công). 0 vocal/vocal chop. 130–160 BPM, cảm giác half-time.
- **Beat-grid** mỗi bài (offline, `02-KIEN-TRUC` §7.1): `bpm, offsetSec, feel, key, sections[]`. Nghe kiểm lại bằng metronome (phonk hay bị đo nhầm ×2/÷2).
- Mức: BGM thấp hơn SFX đúng ~18 dB; sau 30 phút gợi ý "đổi số" (hạ 3 dB hoặc bài chậm hơn).

## 8. VFX
| Motif | Làm bằng |
|---|---|
| Đường chéo/slash | `clip-path: polygon()` 1–2 lớp phẳng |
| Halftone burst | canvas hiện có, sprite chấm tròn, 12–24 hạt |
| Speedlines | canvas, 12–24 đường ở rìa, chỉ khi combo ≥ 5 |
| Vệt lốp | SVG path + `stroke-dashoffset` 1 lần |
| RGB split | 2 `text-shadow` lệch ±2px, chỉ trên tem ngắn |
| Đèn hậu | 2 dải đỏ bo tròn, glow bằng `box-shadow` nhỏ tĩnh |
| Xe drift | silhouette SVG 1 màu tự vẽ, chỉ level-up/rank |
| Pulse | ≤ 4 phần tử WAAPI theo **nửa nốt**, biên độ sáng < 10% |
| **Không** dùng | đầu lâu (template TikTok, không phải gốc văn hoá), video, GIF, blur filter, blend vùng lớn |

## 9. Asset cần làm
| Asset | Spec | Cách có |
|---|---|---|
| grain + halftone + scanline | PNG tile tĩnh ≤ 15 KB mỗi cái | tự sinh (script canvas → PNG) |
| tem chữ (PERFECT/NGON/ỔN/SUÝT/MISS/DRIFT!) | render bằng font + CSS (không ảnh) | 0 KB |
| silhouette xe drift, vệt lốp, đèn hậu | SVG ≤ 6 KB | tự vẽ |
| font Nhật subset | `text=ドリフト全開次へ完璧連続` từ Google Fonts → self-host | vài KB |
| beatgrid.json | ≤ 1 KB/bài | script offline |

## 10. Giọng chữ
- Chuẩn `ielts-vn-copy` (nhịp đêm gọn sắc, rõ nghĩa IELTS — **không** ép ẩn dụ đua xe lên tên chức năng học): tên skin **"Nhịp đêm (Phonk)"**, tiêu đề Hôm nay **"Vào nhịp hôm nay"**, CTA chính **"Bắt đầu ngay"** (hoặc "Vào nhịp"), Sảnh **"Chọn bài luyện"**, vùng đọc **"Đọc tập trung · Passage 2"**, kết quả **"Tổng kết lượt chạy"**. Không dùng chữ đua xe làm mờ nghĩa ("Phiếu xuất phát chặng đêm", "Ngăn độ xe", "Khúc cua", "Xếp hạng tay lái"). Chỉ dùng tem ngắn 1–2 từ khi nổ nhịp.
- Judgement: PERFECT / NGON / ỔN / SUÝT / MISS.
- Rank: chữ hạng chung + lời khen ngắn đúng chất (**"Hạng S · Quá mượt"**; D "Khởi động", C "Vào guồng", B "Chắc nhịp", A "Sắc nét", S "Quá mượt", SS "Cực chuẩn", SSS "Đỉnh cao") — không gắn "Band" lên huy hiệu hạng (`INV-SK-05`).

## 11. Calm zone & thi
- Reading/Writing: "vào hầm" (§6). Listening/Speaking: BGM dừng (ducking sẵn có), SFX = 0 khi audio học/mic.
- `examLock`/timed: tắt quantize, tắt takeover, chỉ giữ L1.
- Cài đặt riêng: "Nhịp hình ảnh: Tự động / Lệch (ms) / Tắt" + tap-test 8 phách; nhắc Bluetooth trễ 150–250 ms.

## 12. Kiểm "AI slop" riêng cho Phonk
- [ ] Không còn nền tím + viền neon + card bo góc ở bất kỳ màn nào.
- [ ] Đỏ chiếm ≤ 10% diện tích khi rảnh (đo bằng ảnh chụp, đếm pixel).
- [ ] Sảnh là danh sách chữ khổng lồ, không phải lưới card.
- [ ] Bật nhạc: tem PERFECT và rank rơi đúng phách (quay video 60 fps, lệch ≤ 1 khung so với kick khi `latency` đã chỉnh).
- [ ] Tắt nhạc: skin vẫn "mạnh" nhờ hình (không phụ thuộc âm).
