# 03 · PHONK v3 — "Montagem Chrome" (thay hướng nghệ thuật, giữ engine)

> Id kỹ thuật giữ `phonk`. Tên hiện cho người dùng giữ **"Nhịp đêm (Phonk)"** (`ielts-vn-copy`). File này **thay** phần §1–§9 của `docs/skin-studio/04-SKIN-PHONK.md`; §6 (ngữ pháp sự kiện) chỉ đổi phần hình/âm, giữ nguyên quy ước L1/ACC/RM, Beat Clock, quantize và Calm Zone.
> Ảnh tham chiếu bắt buộc mở khi làm: `tham-chieu/phonk-ref-1..4`.

## 1. Câu định vị & điểm nhớ
*"Nửa đêm, tai nghe, playlist montagem đang chạy. Mỗi khu luyện là một bìa nhạc có nhân vật riêng. Trả lời đúng — chữ chrome đập xuống đúng phách, lấp lánh văng ra."*

- **Điểm nhớ duy nhất:** **bìa track anime + chữ chrome đập đúng phách.** Mọi thứ khác (HUD, nền, thanh tiến độ) lùi về sau để bìa và chữ chrome nổi.
- **Bỏ hẳn** khỏi v2: xe drift, vệt lốp, đèn hậu, tachometer, "VÀO SỐ", đường cao tốc, nền đen + chanh axit (dấu AI slop #2).
- Tham chiếu chính = 4 ảnh Bang gửi. Tham chiếu phụ cho chuyển động: Hi-Fi Rush (nội suy rơi đúng phách), Persona 5 (cut-in nhân vật 1 lần), Muse Dash (nhân vật anime + judgement lớn), osu! (kiai pulse).

## 2. Ba tông màu (sub-palette) — chọn trong SkinPicker
Ảnh mẫu có đúng 3 họ màu. Mỗi tông = 1 bộ bìa + 1 màu nhấn + 1 playlist. Thuộc tính: `:root[data-atmosphere="phonk"][data-phonk-tint="ice|blood|rose"]`. **Mặc định `ice`** (đúng bài Bang dẫn link: Heavenly Jumpstyle).

| Tông (nhãn UI) | `data-phonk-tint` | Cảm hứng | `--color-brand` | `--color-brand-deep` (mảng trang trí) | Nhạc |
|---|---|---|---|---|---|
| **Băng** | `ice` | Heavenly Jumpstyle | `#5FE3FF` | `#0A3A52` | jumpstyle / hardstyle-phonk 140–150 nhịp |
| **Đỏ** | `blood` | Montagem collage, Sem Controle | `#FF3352` | `#4A0611` | montagem / mandelão 125–135 nhịp |
| **Hồng** | `rose` | Luz Roja (slowed) | `#FF5CB8` | `#4A0A2E` | slowed + reverb mơ màng 80–100 (half-time) |

### 2.1 Token nền chung (không đổi theo tông)
| Token | Hex | Vai trò |
|---|---|---|
| `--color-bg` | `#06070B` | đen xanh rất sâu (không phải đen nhựa đường ấm như v2) |
| `--color-surface` | `#0E1119` | panel câu hỏi |
| `--color-surface-2` | `#151A25` | đáp án, input |
| `--color-text` | `#EEF2FA` | chữ chính |
| `--color-text-dim` | `#A7B0C4` | chữ phụ |
| `--color-text-faint` | `#8B93A8` | chú thích (**`qa:contrast` chốt** ≥ 4.5:1 trên `surface-2`; trượt thì nâng sáng) |
| `--color-border` | `#6E7891` | viền tương tác (≥ 3.0:1) |
| `--color-border-strong` = `--color-chrome` | `#D7DCE6` | viền kim loại, icon |
| `--color-border-subtle` | `#232A38` | đường chia chìm |
| `--color-on-accent` | `#06070B` | chữ trên nút màu nhấn (cả 3 tông đều sáng → chữ đen) |
| `--color-correct` = `--color-judge-perfect` | `#6CF0C2` | ngọc bạc hà — **không** dùng chanh axit |
| `--color-wrong` = `--color-judge-miss` | `#FFB020` | hổ phách (sai không đỏ — giữ v2) |
| `--color-partial` | `#FFD166` | `SUÝT` |
| `--color-info` / `-listening` | `#5FE3FF` / `#5FE3FF` | |
| `--color-vocab` / `-reading` / `-writing` / `-speaking` / `-exam` | `#C7A6FF` / `#6CF0C2` / `#FFB020` / `#FF7A9A` / `#D7DCE6` | |
| `--color-reading-bg` / `-ink` | `#10131B` / `#E7EBF3` | "vào hầm" — ≥ 12:1 (`qa:contrast` chốt) |

Ghi chú tương phản (lead tính tay, `qa:contrast` là trọng tài): `#FF3352` trên `#0E1119` ≈ **5.17:1** (đạt chữ ≥ 4.5). `#5FE3FF`, `#FF5CB8` sáng hơn → đạt. Chữ trên nền màu nhấn luôn là `--color-on-accent` đen.

**Luật màu:** 75% đen xanh / 15% trắng-bạc chrome / ≤ 10% màu tông. Màu tông xuất hiện mạnh **chỉ** trong ảnh bìa + glow đã nướng + nút chính + sự kiện. Không đỏ bão hoà `#FF0000` (INV-SK-09).

## 3. Chữ
| Vai trò | Font | Ghi chú |
|---|---|---|
| `--font-display` (chữ Việt lớn sống: tiêu đề màn, tên bài) | **Anton** (đã qua GS1, đủ dấu Việt) | nghiêng −6° chỉ ở Hôm nay/Sảnh, không ở màn chơi |
| `--font-ui` (HUD, nhãn nén, thời lượng) | **Saira Extra Condensed** 600/700 | đã có |
| `--font-body` (câu hỏi, đoạn đọc) | **Be Vietnam Pro** 17–18px | thẳng, không nghiêng |
| `--font-jp-stamp` (katakana trang trí) | Dela Gothic One subset (đã có, 2 KB) | thêm ký tự `連続完璧最高` vào subset; mờ 8–20%, không mang nghĩa |
| **Chữ chrome (ảnh nướng sẵn)** | Nướng từ Anton / Dela Gothic One / Grenze Gotisch bằng script `bake_chrome.py` | **không phải webfont** — chỉ chữ Anh cố định + 5 tem judgement + số; luôn có `aria-label`/chữ ẩn đọc được |

Chữ chrome chỉ dùng cho bộ chữ cố định (Rổ 1 `ielts-vn-copy` + tem ngắn): `VOCAB, READING, LISTENING, WRITING, SPEAKING, MOCK TEST`, `PERFECT, NGON, ỔN, SUÝT, MISS`, `D C B A S SS SSS`, `0–9 x`, `LEVEL`, `COMBO`. Tiêu đề tiếng Việt (vd. "Vào nhịp hôm nay") **luôn là chữ sống** Anton.

## 4. Vật liệu, hình khối, chuyển động
- Góc 0; khối vát `clip-path: polygon()` giữ như v2 cho nút chính; viền 1px `--color-border` cho panel; **không bóng cứng `4px 4px 0`** nữa (đó là chất P5) — thay bằng **viền sáng chrome 1px trên cạnh trên** (`border-top-color: var(--color-chrome)`) như mép kim loại.
- Nền: (1) màu `--color-bg`; (2) **bìa phóng to mờ** = ảnh `cover-<zone>-<tint>-blur.webp` 24×24 px phóng `cover` toàn khung với `image-rendering: auto` → trình duyệt tự nội suy thành nền mờ, **0 `filter: blur`**, < 1 KB; opacity .35 (Hôm nay/ModeIntro/Kết quả), .12 (Màn chơi), 0 (Calm); (3) `noise.png` tĩnh .05; (4) vignette `radial-gradient` tĩnh.
- Glow quanh bìa/chữ chrome: **nằm sẵn trong ảnh nướng** (viền phát sáng alpha). Cấm `filter: drop-shadow`, cấm animate `box-shadow`.
- `MotionGrammar`: giữ `punch {1100,16}`; `tiltMax` 10° (Hub 12°); idle bìa ±2° chu kỳ = 2 ô nhịp khi có nhạc, 6 s khi không; flip 280 ms; `routeStyle: 'cover-swap'` (bìa cũ scale .96 + fade, bìa mới trượt 24px + fade, 300 ms; điểm phủ kín rơi vào phách nếu kịp); `motion-scale 0.85`; shake ≤ 3px (chỉ cut-in x10).
- Pose-to-pose: mọi sự kiện thiết kế để vẫn đẹp ở 30 fps (Low Power Mode).
- Reduced-motion: mọi `rotate/skew` tĩnh → `transform: none` (BA-SK-22); tem chrome hiện tĩnh không slam.

## 5. Bố cục theo màn

| Màn | Phonk v3 làm gì | Phác thảo mobile 390 |
|---|---|---|
| HUD (56px) | thanh **"Đang phát"**: bìa mini 32px của khu hiện tại, tên khu (chữ sống), sóng nhạc mini 4 vạch (CSS, nhún nửa nốt khi có nhạc), level chip viền chrome, streak | `[▣ READING ▮▮▮▯ ][Lv7][🔥12]` |
| Hôm nay "Vào nhịp hôm nay" | **Bìa lớn** của khu nhiệm vụ chính (vuông, ≤ 320px mobile / 420px desktop) có nhân vật + chữ chrome tên khu; dưới bìa: tên bài (Anton), 1 dòng mô tả, **1 CTA "Bắt đầu ngay"**; nhiệm vụ phụ = 2 hàng track `02 · R1 TFNG Judge · 8 phút`; nền = bìa mờ phóng to | bìa giữa, nền mờ cùng tông, nút dưới bìa |
| Sảnh "Chọn bài luyện" | **Collage 6 bìa** (6 khu) sát nhau không khe, góc 0, mobile 2 cột × 3 hàng, desktop 3 × 2; **dải trắng ngang giữa collage** chữ đen Anton "Chọn bài luyện" (đúng ngôn ngữ ảnh mẫu 1 & 4); chạm bìa → **tracklist** của khu trượt lên (sheet): số thứ tự, tên chế độ (Rổ 1 + dòng phụ VN), thời lượng, `[Ngược]`; hàng **Mốc Band** 4 huy hiệu chrome + chip **Bộ Bùa**, **Sổ từ** ở đầu màn; **1 CTA chính "Vào nhanh"** | ▣▣ / ▣▣ ═dải trắng═ ▣▣ |
| Chọn chế độ (ModeIntro) | **bố cục "bản slowed"** (ảnh mẫu 2, 3): bìa vuông giữa + chính bìa đó mờ phóng to làm nền; tên chế độ, thời gian, số câu; 2 nút "Luyện" / "Tốc độ" | |
| Màn chơi | sân tối, bìa mờ .12 phía sau; **panel câu hỏi phẳng không nghiêng** (`cardTop ≤ 80px`); đáp án = hàng phẳng `surface-2` mép trái 3px màu tông khi chọn; **bộ đếm combo = số chrome nướng sẵn** góc phải trên; thanh tiến độ = sóng nhạc mảnh dưới HUD | |
| Kết quả "Tổng kết lượt chạy" | **thẻ "Hết bài"**: bìa lớn có nhân vật (tư thế ăn mừng), chữ hạng chrome **S** đập ở phách 1 ô nhịp kế + lấp lánh; chỉ số (độ chính xác, combo dài nhất, thời gian, XP) đếm lên, mỗi chỉ số dừng đúng 1 phách; thanh sóng nhạc chạy đầy; dòng "Hạng S · Quá mượt" + nhận xét bằng số thật; chạm để bỏ qua | |
| Lên level | **cut-in toàn màn**: nhân vật bán thân trượt vào từ phải (ảnh nướng), chữ chrome "LEVEL 7", katakana 最高 mờ, 1 lần | |
| SkinPicker preview | 3 bìa xoè quạt (3 tông), chạm tông nào nghe cowbell + 1 phách nhạc của tông đó | |

**Vì sao collage không vi phạm AP-02 (lưới card):** không bo góc, không khe, không bóng xám, không gradient wash; ảnh dẫn dắt, có dải chữ cắt ngang — đúng ngôn ngữ bìa playlist của thể loại. Reviewer vẫn phải tick mục "không giống SaaS card grid".

## 6. Ngữ pháp sự kiện (đổi hình/âm, giữ quy ước L1/ACC/RM của v2)

| Sự kiện | Hình (L1 → ACC) | Âm | Thời lượng | RM (`light`) |
|---|---|---|---|---|
| `route.*` | `cover-swap` (§4); điểm phủ kín rơi vào phách nếu kịp | whoosh ngắn + kick nhẹ ở điểm phủ (−8 dB) | 300 ms | crossfade 150 ms, im |
| `ui.tap` | `scale .96` + vòng sáng mảnh toả từ điểm chạm (giữ từ v2) | tick (Kenney Interface) −14 dB, `0 ms` | 90 ms | bỏ vòng sáng |
| `answer.perfect` | L1: viền `--color-correct` + ✓. ACC: **tem chrome "PERFECT"** (ảnh nướng theo tông) slam `scale 1.35→1`, `rotate −6°→−4°`; **12–18 lấp lánh ✦** văng từ tem (canvas FX dùng chung, sprite atlas); quầng glow nướng sẵn chớp `opacity 0→.6→0` 240 ms | L1 snap `0 ms`; ACC cowbell **mẫu thật** pitch theo bậc ngũ cung + key bài (quantize như v2) | 260 ms | ✓ + màu + âm |
| `answer.great` / `good` | tem "NGON" / "ỔN" nhỏ hơn 15% / 30%; lấp lánh 8 / 4 | cowbell bậc thấp hơn | 220 ms | |
| `answer.near` | viền `--color-partial` + tem "SUÝT" nhỏ | cowbell nốt lơ lửng | 220 ms | màu |
| `answer.miss` | viền hổ phách + ✗ + **đáp án đúng hiện bình tĩnh**; tem "MISS" bản glitch **2 khung nướng sẵn** đổi bằng `steps(2)` 120 ms. Không rung, không đỏ toàn màn | 808 trượt xuống (mẫu thật) −10 dB | 200 ms | viền + ký hiệu |
| `combo.milestone` 3 | số chrome `x3` xuất hiện, thở nửa nốt (scale 1→1.04, WAAPI) | hi-hat mẫu thật | — | số tĩnh |
| `combo.milestone` 5 | 8 **bong bóng** (sprite) nổi lên từ góc combo (canvas, 1.2 s); quầng tông thở nửa nốt opacity ≤ .18 | cowbell 2 nốt | 400 ms | bỏ bong bóng |
| `combo.milestone` 10 | **CUT-IN 1 lần/phiên**: nhân vật bán thân trượt vào cạnh phải màn (≤ 40% chiều ngang, **không che câu hỏi** — nằm trên lớp vỏ, panel câu hỏi giữ nguyên), chữ chrome "x10", katakana 連続 mờ; rung 3px 150 ms | riser 1 ô nhịp → impact + cowbell phách 1 | 900 ms | fade số, không cut-in |
| `combo.milestone` 20+ | chỉ tem nhỏ, không leo thang | cowbell octave cao | 300 ms | số |
| `combo.break` | tape-stop: số chrome co .8, chuyển bản xám (sprite xám nướng sẵn), rơi 8px | tape-stop mẫu thật −14 dB | 300 ms | fade |
| `session.end/rank` | §5 Kết quả; S+ thêm burst lấp lánh 24 hạt + nhân vật đổi sang ảnh "ăn mừng" | mỗi chỉ số 1 tick; rank = impact + cowbell + crash | 2.5–4 s theo nhịp | tĩnh, 1 tiếng |
| `level.up` | §5 cut-in | riser → drop | 1.6–2.4 s | thẻ tĩnh |
| `calm.enter` ("vào hầm") | bìa mờ về 0, tắt noise/pulse/lấp lánh, chỉ còn bìa mini 32px ở HUD tĩnh | BGM −12 dB trong 1 ô nhịp (PC thêm lowpass 600 Hz; iOS chỉ âm lượng) | 600 ms | đã tĩnh |
| `calm.exit` | bìa mờ hiện lại ở phách 1 ô nhịp kế | BGM về mức cũ | 1 ô nhịp | fade |

Luật riêng giữ từ v2: 1 sự kiện lớn mỗi lần; câu hỏi/đáp án **không bao giờ** bị che, nghiêng, glitch; cut-in chỉ ở vỏ.

## 7. Âm thanh & nhạc
- **SFX sprite thật** `phonk-sfx.m4a` ≤ 300 KB, −22 LUFS, gồm: `cowbell×5` (1 mẫu thật, 5 cao độ ngũ cung nướng sẵn để iOS không phải đổi `playbackRate`), `kick808×2`, `sub808Slide×2` (miss), `clap×2`, `hihat×3`, `riser×1` (1 ô nhịp @140), `impact×2`, `crash×1`, `tapeStop×1`, `whoosh×3`, `sparkle×3` (chuông thuỷ tinh ngắn cho ✦), `tick×4` (Kenney Interface Sounds). Synth WebAudio v2 giữ làm **dự phòng 0 KB** khi sprite chưa tải.
- Nguồn theo ưu tiên: Sonniss GDC 2026 (impact/whoosh/riser/crash), Kenney (tick), kit phonk free có license royalty-free rõ ràng (cowbell/808/clap/hat — `07-ASSET-V3` §2.2), Freesound CC0.
- **BGM theo tông** (mỗi tông 4–6 bài, m4a 64 kbps stereo, −24 LUFS, 0 lời hát có nghĩa; vocal chop ngắn không lời chấp nhận vì là chất montagem):
  - Nguồn mặc định: Pixabay (tác giả OutOfTown và các bài tag `montagem`, `brazilian phonk`, `jumpstyle`, `slowed`), Looperman (loop royalty-free → ghép loop 60–120 s).
  - **Thư mục nhạc riêng của Bang** `D:\English-assets\skins\phonk\bgm-rieng\<ice|blood|rose>\*.mp3|m4a|wav` — Bang tự bỏ bài mình có quyền nghe (mua/tải hợp lệ); script `build_bgm_and_beatgrid.py --rieng` tự chuyển m4a 64 kbps, chuẩn hoá −24 LUFS (giữ nguyên bài, không cắt), đo beat-grid, ghi `manifest` cờ `personal: true` (không bao giờ commit, không vào CREDITS công khai). App ưu tiên playlist riêng nếu có.
- Beat-grid: giữ quy trình v2 (`librosa` + nghe kiểm metronome → `METRONOME-CHECK.md`); jumpstyle hay đo nhầm ×2 → kiểm tay.
- Mức: BGM thấp hơn SFX ~18 dB; sau 30 phút gợi ý hạ nhạc.

## 8. VFX — tất cả nướng sẵn hoặc sprite
| Motif | Làm bằng | Chạy lúc |
|---|---|---|
| Chữ chrome lỏng | `bake_chrome.py`: chữ → méo sóng (displacement sin + noise) → bản đồ môi trường chrome (gradient trời/đất + vạch phản chiếu) → viền sáng → glow theo tông → WebP alpha | ảnh tĩnh, slam bằng `transform` |
| Glitch 2 khung | 2 bản chữ lệch kênh R/B ±3px nướng sẵn | `steps(2)` 120 ms |
| Lấp lánh ✦, bong bóng, chấm | 1 atlas trắng `fx-atlas.webp` (✦ 3 cỡ, bong bóng 2 cỡ, chấm); **nhuộm theo tông 1 lần lúc chọn skin** bằng `OffscreenCanvas` `source-atop` → cache | canvas FX dùng chung, ≤ 24 hạt |
| Bìa mờ nền | ảnh 24×24 px phóng to | tĩnh |
| Quầng glow | PNG radial nướng theo tông | `opacity` WAAPI |
| Sóng nhạc mini | 4 `<span>` `scaleY` WAAPI nửa nốt | ≤ 4 animation vô hạn (đếm chung PulseLayer) |
| Cut-in nhân vật | ảnh bán thân alpha nướng sẵn | `transform` 1 lần |
| **Không dùng** | video, GIF, animated AVIF, SVG filter, `filter: blur/drop-shadow`, `backdrop-filter`, `mix-blend-mode`, đầu lâu, xe drift | — |

## 9. Asset cần làm (spec chi tiết & tên file ở `07-ASSET-V3`; prompt ở `11-PROMPT-ART`)
| Asset | Số lượng | Spec |
|---|---|---|
| Nhân vật gốc (OC) | 3 (1/tông) | bảng thiết kế nhân vật (model sheet) trước, rồi mới sinh bìa |
| Bìa khu | 6 khu × 3 tông = **18** | master 1024², xuất `360` & `512` AVIF + WebP, + bản `-blur` 24², + bản `-mono` (xám, dùng cho rank C / combo break) |
| Chữ chrome tên khu | 6 × 3 tông = 18 | WebP alpha cao 96px (@2x 192) |
| Tem judgement | 5 × 3 tông (+ 2 khung glitch cho MISS) | WebP alpha |
| Chữ hạng | 7 (D…SSS) × 3 tông | WebP alpha cao 240px |
| Số combo | atlas `0–9 x` × 3 tông | 1 WebP/tông |
| Cut-in bán thân | 3 (1/tông) + 3 tư thế ăn mừng | WebP alpha 720px cao |
| FX atlas | 1 | WebP trắng alpha 256² |
| Noise / vignette | tái dùng `grain.png`, `halftone.png` v2 | — |

## 10. Giọng chữ (không đổi so với `ielts-vn-copy`)
Tên skin "Nhịp đêm (Phonk)"; Hôm nay "Vào nhịp hôm nay"; CTA "Bắt đầu ngay"; Sảnh "Chọn bài luyện"; vùng đọc "Đọc tập trung · Passage 2"; kết quả "Tổng kết lượt chạy"; Hạng S "Hạng S · Quá mượt". Tông trong SkinPicker: "Băng", "Đỏ", "Hồng". **Bỏ** chữ "VÀO SỐ", "GARAGE", "LÊN SỐ" của v2.

## 11. Calm zone & thi — giữ nguyên v2 §11
Reading/Writing "vào hầm"; Listening/Speaking BGM dừng, SFX = 0 khi audio học/mic; `examLock` tắt quantize/cut-in, chỉ L1; cài đặt "Nhịp hình ảnh: Tự động / Lệch (ms) / Tắt".

## 12. Kiểm "AI slop" riêng Phonk v3 (reviewer tick)
- [ ] Đặt ảnh khung Sảnh + Kết quả cạnh `tham-chieu/phonk-ref-1` và `-2`: **người lạ nhận ra cùng "họ" thẩm mỹ trong 3 giây** (chữ chrome, nhân vật anime, glow 1 màu).
- [ ] Không còn nền đen + 1 màu neon axit + chữ nén kiểu SaaS dark (dấu slop #2).
- [ ] 3 nhân vật **gốc**, không giống nhân vật có bản quyền (reviewer ghi tên nhân vật nếu thấy giống).
- [ ] Ảnh bìa qua 5 kiểm slop ảnh (`07-ASSET-PIPELINE` §5): tay/ngón, nguồn sáng thống nhất, **0 chữ giả trong ảnh** (chữ chrome là lớp riêng), có vùng nghỉ mắt, không bóng plastic.
- [ ] Tắt nhạc: skin vẫn "mạnh" nhờ bìa + chữ chrome.
- [ ] Bật nhạc: tem PERFECT & chữ hạng rơi đúng phách (video 60 fps, lệch ≤ 1 khung — giữ `e2e/beat-sync.spec.ts`).
- [ ] Màn chơi 45 phút không mỏi: panel câu hỏi không có hiệu ứng nào chạy liên tục.
