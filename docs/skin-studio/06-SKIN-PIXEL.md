# 06 · SKIN PIXEL — "Phiêu lưu Pixel" (skin thứ 4, mới)

> Nguồn: `nghien-cuu/04-SKIN-THU-4-RETRO.md` (gọi tắt [X]); `05-CARD-FEEL-BALATRO.md` §5.7; `01-GAME-FEEL` F2.
> Id: `pixel`. Chọn bằng bảng chấm 6 ứng viên [X §A]: **Pixel RPG 16-bit 4,60/5** > Game Boy 3,85 > Retro OS 3,75 > Arcade/CRT 3,50 > Y2K 3,25 > Synthwave 2,70. Lý do chính: khác biệt nhất với Paper/Phonk/Lofi, "giống chơi game" nhất (Bang thích chất pixel + hộp thoại của date planner), chữ Việt làm được với cặp font đã xác minh, asset CC0 dồi dào, khung UI 0 KB bằng CSS.

## 1. Câu định vị & điểm nhớ

*"Mỗi buổi học là một chuyến phiêu lưu: bản đồ thế giới có 6 vùng, mỗi câu hỏi là một lượt đánh, mascot nói chuyện trong hộp thoại có tiếng blip, cuối ngày là bảng tổng kết kiểu Stardew."*

- **Điểm nhớ duy nhất:** **bản đồ thế giới + hộp thoại có tiếng blip** — Sảnh là map 6 vùng (Rừng Tiếng Vọng, Thư Viện Cổ, Tháp Bút Lông, Quán Trọ Lắm Lời, Hầm Ngục Từ Vựng, Đấu Trường), đường mở ra từng chấm khi mở khoá.
- Tham chiếu: Pokémon Gen 3 (hộp thoại 2 dòng ▼, HP đổi màu, jingle), Undertale (blip theo nhân vật, chữ biết diễn), EarthBound (odometer), Dragon Quest (con trỏ ▶, chỉnh tốc độ chữ), Stardew (tổng kết cuối ngày), Super Mario World (map node, đường mở từng chấm), Fire Emblem GBA (HP tụt từng nấc có tick), Street Fighter (lớp máu trễ), Shovel Knight & **Shovel Knight Pocket Dungeon** (kỷ luật palette + UI puzzle nhanh), **Sea of Stars · Cassette Beasts · Eastward** (hộp thoại & HUD 16-bit hiện đại), Celeste (pixel nét, tuỳ chọn tắt rung), **Habitica** (to-do thành RPG — gần IceElse nhất), **8bitcn** (React+Tailwind HP/XP bar, MIT — tham khảo, đổi font) [X §C, D]. <!-- peer-R1 -->

## 2. Bảng màu — Sweetie 16 (Lospec, ghi công GrafxKid) + mở rộng chữ UI AA [X §B.2]

| Token | Hex | Vai trò |
|---|---|---|
| `--px-ink` → `--color-border-strong` / `--color-on-accent` | `#1a1c2c` | viền ngoài, chữ trên nút màu sáng, nền đêm |
| `--color-bg` | `#1a1c2c` | nền map / sân tối |
| `--color-surface` | `#242b42` | panel tối (đậm hơn `#333c57` để mọi màu nhấn đạt ≥ 4.5:1) |
| `--color-surface-2` = `--color-window` | `#29366f` | **nền hộp thoại / thẻ nổi** (chữ `#f4f4f4` 10.31:1) |
| `--color-border` | `#94b0c2` | viền khung pixel (`contrast.mjs` ≥ 3.0:1 trên cả 3 nền: ≥ 5.5:1) |
| `--color-border-subtle` | `#333c57` | vạch chia chìm trong panel |
| `--color-text` | `#f4f4f4` | chữ trên tối (15.32 trên ink) |
| `--color-text-dim` | `#b8cedc` | chữ phụ (≥ 7.2 trên `surface-2`) |
| `--color-text-faint` | `#94b0c2` | chú thích (≥ 5.5 trên `surface-2`) |
| `--color-brand` = `--color-info` = `--color-listening` | `#73eff7` | con trỏ ▶, highlight, vòng focus, Listening (≥ 9.5:1 trên nền tối & 13.09:1 với `on-accent` `#1a1c2c`) |
| `--color-correct` = `--color-reading` | `#5de68a` | chữ/chip đúng, Reading (≥ 7.4:1 trên `surface-2` & ≥ 10.5:1 với `on-accent`; mảng sprite gốc giữ `#38b764`) |
| `--color-wrong` | `#ff95a3` | chữ/chip sai AA — lead tính lại: `#ff7788` của peer chỉ **4.45:1** trên `#29366f` (trượt); `#ff95a3` = 5.44 trên `surface-2`, 6.72 trên `surface`, 8.09 với `on-accent`; mảng tim/sprite gốc giữ `#b13e53` <!-- lead-R1 --> |
| `--color-partial` = `--color-gold` = `--color-vocab` | `#ffcd75` | coin, gần đúng, Vocab (≥ 8.0:1) |
| `--color-writing` = `--color-warn` | `#ff9e6d` | lửa combo, Writing (≥ 6.0:1; sprite lửa giữ `#ef7d57`) |
| `--color-speaking` = `--color-rare` | `#d38cff` | mở khoá hiếm, Speaking (≥ 5.3:1; sprite nền hiếm giữ `#5d275d` vì `#5d275d` trên panel tối chỉ 1.09:1) |
| `--color-exam` | `#c7d5e0` | Đấu trường / Thi thử (≥ 8.0:1) |
| `--color-xp` | `#a7f070` | thanh EXP (12.31) |
| `--color-px-red` / `--px-blue` / `--px-purple` / `--px-green` / `--px-slate` | `#b13e53` / `#3b5dc9` / `#5d275d` / `#38b764` / `#566c86` | màu gốc Sweetie 16 cho sprite/tile/bevel (không dùng làm chữ nhỏ trên nền tối) |
| `--color-reading-bg` / `-ink` | `#f4f4f4` / `#1a1c2c` | **cuộn giấy đọc** (15.32) |

- Luật: **sprite/tile/cảnh giữ đúng 16 màu Sweetie 16**; riêng các token chữ/nút/chip kiểm bởi `contrast.mjs` dùng sắc sáng cùng tông (`L ≥ 0.40`) để đạt 100% WCAG AA ≥ 4.5:1 trên cả `surface-2`, `mix16` và `--color-on-accent: #1a1c2c`. <!-- peer-R1 -->
- Palette phụ (chỉ đổi token, 0 asset): **Game Boy** `#081820 #346856 #88c070 #e0f8d0` (bắt buộc kèm ✓/✗ vì 4 sắc xanh) và **Kẹo bông** (Cotton Candy) cho ai thích hồng kiểu date planner. Chọn trong SkinPicker › tuỳ chọn.

## 3. Chữ [X §E] — đã xác minh có đủ ắ ặ ỡ ự
| Vai trò | Font | Cỡ |
|---|---|---|
| `--font-display` | **Handjet** 600–700 (fallback **Tiny5** bản v2.0+ từ repo `Gissio/font_tiny5` hoặc Google CSS2 đã kiểm glyph) | 28–48px |
| `--font-num` (HUD, EXP, timer, combo) | **VT323** | 20/24/32px (chọn cỡ nét nhất trên máy thật) |
| `--font-dialog` (lời mascot/NPC ≤ 3 dòng, nhãn nút có dấu) | **Ark Pixel 12px proportional** subset Latin+Việt (`pyftsubset`, giữ ▶ U+25B6, ▼ U+25BC) ở **24px (2×), không bao giờ 12px**; dự phòng **Handjet 400–500** ở 20–22px nếu GS1 báo thiếu glyph | 24px | <!-- lead-R1 -->
| `--font-ui` | Be Vietnam Pro | 16–17px |
| `--font-body` (đoạn IELTS, câu hỏi dài) | **Source Serif 4** / Be Vietnam Pro | 18px, lh 1.6–1.7, ≤ 68ch, trong "cuộn giấy" |
| Chuỗi tiếng Anh cố định ("COMBO", "HIGH SCORE") | Silkscreen / Press Start 2P (đã có) | 16/24px — **chỉ chữ Anh** |
| **Cấm cho chữ Việt** | Fusion/Ark Pixel **8px**, Pixelify Sans, Silkscreen, Press Start 2P, Jersey, Micro 5, Workbench, DotGothic16, Zpix (license cấm subset) | — |

> **Đính chính peer-R1 (lead xác minh 28/11/2026):** peer ghi Ark Pixel 12px chỉ có 1/256 glyph ở `U+1E00–1EFF` — **sai**. Lead đọc trực tiếp `raw.githubusercontent.com/TakWolf/ark-pixel-font/master/docs/info-12px-proportional.md` (bản 2026.11.10): *Latin Extended Additional 256/256, 100%*; *Latin Extended-A 128/128*; Fusion Pixel 12px giống hệt. **Rủi ro thật còn lại:** *Latin Extended-B* chỉ 127/208 — Ơ ơ Ư ư (U+01A0–01A1, U+01AF–01B0) thuộc khối này → bắt buộc kiểm `cmap` bằng `fontTools` ở GS1; thiếu thì chuyển dialog sang Handjet. <!-- lead-R1 -->

Audit bắt buộc ở GS0: tìm mọi chỗ dự án đang dùng Press Start 2P / Silkscreen và bảo đảm chỉ chứa chuỗi tiếng Anh (`qa:font-glyph` mới, xem `08-LUAT` INV-SK-10).

## 4. Vật liệu, hình khối, chuyển động — 7 luật DNA [X §B.1]
1. **1 art pixel = `--px` = 3px CSS** (DPR 3 → 9 pixel thiết bị đều). Mọi viền/bóng/khoảng cách/sprite là **bội nguyên** của `--px`. Tile 16×16 × 3 = 48px (đủ tap target 44px).
2. **Không bo góc mềm**: góc khuyết bậc bằng box-shadow, hoặc `clip-path` bậc thang.
3. **Bóng cứng, không blur**: `box-shadow: 0 var(--px) 0 var(--color-border-strong)`. Cấm `filter: blur`, `backdrop-filter`, `text-shadow` có blur.
4. **Chuyển động theo bậc**: `steps(n)` hoặc hàm bậc; vị trí làm tròn về `--px`; **cấm spring cho node pixel** (vị trí lẻ → nhoè). Card Feel Kit dùng `quantizePx 2–3`, `quantizeDeg 4`, `steps 4`.
5. Palette giới hạn (§2).
6. **Bố cục RPG**: HUD trên (tim, EXP, coin), **hộp thoại dưới** (2–3 dòng, ▼ nhấp 2 Hz `steps(1)`), menu lệnh có con trỏ ▶.
7. Chữ pixel cho nhãn/số/nút/tiêu đề; **font thường cho đoạn văn**.

- Khung 9-slice: **cách A (mặc định) CSS box-shadow 0 KB** đổi màu theo token; cách B `border-image` PNG Kenney chỉ khi test iPhone không nhoè.
- `image-rendering: pixelated` chỉ gắn trên `[data-atmosphere="pixel"] img[data-pixel], [data-atmosphere="pixel"] canvas, [data-atmosphere="pixel"] [data-pixel-art]` (**cấm** đặt trên `body`/`html` vì làm đỏ `e2e/screenshots.spec.ts` X4, và `pixel/skin.css` phải nạp lười ngoài `entryCss` để không vướng luật rò `'pixelated'` của `size-budget.mjs`); sprite chỉ ở 32/48/64px CSS; không `scale(1.1)`, không `%`/`vw` cho sprite; `font-synthesis: none`; `text-size-adjust: 100%`. <!-- peer-R1 -->
- `routeStyle: 'iris-pixel'` — battle transition checkerboard/rèm 8 bậc 320 ms ở 12 fps → đổi route → ngược 240 ms (canvas độ phân giải thấp hoặc `clip-path: inset()` + `steps(8)`).
- **CRT tuỳ chọn, mặc định TẮT**: scanline `repeating-linear-gradient` tĩnh chu kỳ ≥ 3px, opacity ≤ .15 + vignette; tự tắt ở Reading/Writing, reduced-motion, và `devicePixelRatio % 1 !== 0` (chống moiré). Không flicker, không roll bar.

## 5. Bố cục theo màn
| Màn | Pixel làm gì |
|---|---|
| HUD | thanh HP (= năng lượng phiên, chỉ trang trí, không phạt) + EXP (lớp trễ ghost) + coin + level, tất cả VT323 |
| Hôm nay | **Bảng quest ở quán trọ**: quest chính (khung vàng, 1 CTA chính), quest phụ; NPC chủ quán nói 1 câu chào (typewriter) |
| Sảnh | **World map** 6 vùng trên lưới tile 16×16 (Kenney Tiny Town/1-Bit), node "lâu đài kỹ năng", kèm **Túi Bùa (Relic Pouch)**, **Sách Từ (Spellbook `/vocab`)**, **4 Cổng Band Gate** và cờ `Ngược` trên node L1/R1–R3/S1; **bấm node mở ngay `ModeIntro` trong ≤ 150 ms** trong khi nhân vật nhảy tới node song song (tuyệt đối không bắt chờ nhân vật đi bộ `N × 120 ms` mới mở menu — tránh bẫy chậm của Habitica/Duolingo); mở khoá → đường hiện từng chấm 60 ms + tick. Semantic vẫn là `<ol>` có thể điều hướng bàn phím; có nút "Xem dạng danh sách" <!-- peer-R1 --> |
| Chọn chế độ | hộp thoại NPC + menu lệnh ▶ "Luyện / Tốc độ / Quay lại" |
| Màn chơi | khung RPG (`cardTop ≤ 80px` trên `375×667`): câu hỏi trong panel `--color-window`, đáp án là menu lệnh ▶ (hoặc thẻ sprite), mascot góc dưới chỉ hiện khi ngoài vùng đọc/làm câu gập hoặc lồng gọn không đẩy đáp án khỏi fold; đoạn đọc dài trong **cuộn giấy** `--color-reading-bg` viền pixel |
| Kết quả | **Tổng kết kiểu Stardew**: từng dòng (Đúng, EXP, Coin, Từ mới, Thời gian) có icon, đếm lên với tick (≥ 45 ms/tick), con dấu rank đập 2 bậc + rung 1 `--px`; ô "Lưu tiến trình" như save slot; jingle thắng |
| Lên level | banner "LÊN CẤP!" (Handjet) trượt 6 bậc; hộp chỉ số thật theo phiên ("Reading +1 · Vocab +2" — cấm ghi câu mở khoá giả không có thật); particle pixel `--color-xp`/`--color-gold`; arpeggio C-E-G-C <!-- peer-R1 --> |
| Mở khoá | rương mở 3 frame, hộp thoại "Bạn nhận được: [Bộ từ Unit 5]!", đường map mở từng chấm |
| Preview | map thu nhỏ, con trỏ ▶ nhảy, 1 tiếng coin |

## 6. Ngữ pháp sự kiện [X §G]
Quy ước: mọi chuyển động `steps()`, không chặn input; `juiceLevel: light` bỏ shake/flash, chuyển cảnh cắt thẳng hoặc crossfade 150 ms, giữ âm + chữ.

| Sự kiện | Hình | Âm (ZzFX, §7) | Lời |
|---|---|---|---|
| `route.*` | battle transition 8 bậc; tên vùng hiện giữa màn 600 ms "~ Thư Viện Cổ ~" | `whoosh` | — |
| `ui.tap` / menu | nút lún 1 `--px` mất bóng (0 ms xuống, 60 ms nhả `steps(1)`); con trỏ ▶ **nhảy** (không trượt), đứng yên nhún ±1 `--px` 2 Hz | `select` / `cursor` (1320 Hz 15 ms) | — |
| `answer.perfect` | viền ô đáp án `--color-correct` (1 lần), "+N EXP" bay 8 `--px` 600 ms `steps(6)`, coin xoay 4 frame, EXP bar chính 80 ms + ghost chờ 300 ms trượt 400 ms | `coin` | "CRITICAL!" (= đúng lần đầu không gợi ý — **không** dựa tốc độ) |
| `answer.great/good` | như trên, số nhỏ hơn | `coin` thấp hơn | "HIT!" / "OK!" |
| `answer.near` | viền `--color-gold`, mascot "!" | `select` 2 nốt | "Sượt qua! Sai đúng 1 chữ" |
| `answer.miss` | 1 tim nứt (3 frame 200 ms), ô đáp án rung ±1 `--px` × 3 (180 ms), mascot nói đáp án đúng trong hộp thoại (typewriter nhanh) | `hurt` (≈ 80% âm lượng `coin`) | "Trượt rồi! Đáp án là **B** vì…" — nhẹ nhàng |
| `combo.milestone` | nhãn "COMBO ×n" (Silkscreen, chỉ chữ Anh), lửa 2 frame cạnh nhãn; ×5 viền HUD `--color-gold`; ×5/×10 particle 24 hạt vuông | `coin` +1 nửa cung mỗi bậc (trần +12); mốc: arpeggio ngắn | "Chuỗi ×5! Đang cháy!" |
| `session.end/rank` | tổng kết Stardew (§5) | tick theo số; jingle thắng (Kenney Music Jingles 8-bit hoặc arpeggio) | "Hôm nay bạn thu thập 23 từ mới!" |
| `level.up` | §5 | arpeggio C5–E5–G5–C6 (90 ms/nốt, nốt cuối 250 ms) | "Lv 7!" |
| `unlock` | §5 | `powerup` + tick theo chấm | "Con đường tới Tháp Bút Lông đã mở!" |
| `timer.warn` | timer odometer chuyển `--color-warn` rồi `--color-wrong`, **không nhấp nháy nhanh** | không beep liên tục | "Còn 30 giây!" |
| mascot gợi ý | bong bóng "?" (Kenney Emotes) nảy 2 bậc + hộp thoại | `blip` theo giọng mascot | "Để ý từ *however* ở đoạn 3 nhé…" |

**Hộp thoại typewriter:** 30–40 ký tự/giây (cài đặt: chậm 20 / vừa / nhanh 60 / tức thì); blip mỗi 2 ký tự, cách ≥ 45 ms, pitch ±5%; ngắt `,` 120 ms, `. ! ?` 250 ms, `…` 400 ms; **`text.normalize('NFC')` + `Intl.Segmenter` grapheme** (không thì dấu tiếng Việt "rơi" sau chữ); render sẵn cả câu, phần chưa hiện `color: transparent` (chống nhảy dòng); tap 1 = hiện hết, tap 2 = câu kế; `aria-live` đọc cả câu 1 lần; **không bao giờ typewriter đoạn IELTS** (chỉ câu NPC ≤ 140 ký tự).

## 7. Âm thanh & nhạc [X §F]
- **SFX 0 KB bằng ZzFX** (MIT, Micro 0.86 KB gzip): preset `blip, cursor, select, coin, hurt, powerup, whoosh` + arpeggio level-up + combo nửa cung. `buildSamples` **1 lần** lúc chọn skin, cache Float32Array. **Gán `ZZFX.audioContext = sfxEngine.getSharedAudioContext()`** (Howler ctx đã unlock) — không để ZzFX tự tạo AudioContext (iOS suspended + rò context).
- Luật âm lượng: cursor .10 < blip .12 < select .20 = whoosh .20 < hurt .28 < coin .30 = powerup .30 < jingle; tối đa 4 voice SFX.
- Jingle: Kenney Music Jingles 8-bit (CC0).
- **BGM chiptune CC0**: SubspaceAudio "4 Chiptunes (Adventure)" (map), "5 Chiptunes (Action)" (Vocab tốc độ/boss), cynicmusic "Town Theme RPG" (quán trọ), Tallbeard Music Loop Bundle, Ninja Adventure. Hoặc tự sáng tác bằng BeepBox (0 rủi ro). m4a 96–128 kbps, loop 60–90 s, lazy. Tắt khi Listening.

## 8. VFX
- Particle pixel: canvas độ phân giải 1/3 + `pixelated`, `imageSmoothingEnabled = false`, `fillRect` toạ độ nguyên, không `shadowBlur`, ≤ 24–40 hạt/sự kiện, màu từ palette.
- Số bay: pool 8 node DOM, bóng cứng 1 `--px`.
- Không flash đỏ toàn màn; ▼ nhấp 2 Hz; node mở khoá sáng 2 lần × 250 ms.

## 9. Asset cần làm (tổng ≤ 300 KB, không tính BGM) [X §F]
| Asset | Nguồn (CC0 trừ khi ghi) |
|---|---|
| tile map | Kenney Tiny Town / Tiny Dungeon / 1-Bit Pack |
| icon 5 kỹ năng | Kenney 1-Bit Pack → chuyển thành **SVG `<rect>` `crispEdges` `fill="currentColor"`** (< 1 KB/icon, đổi palette miễn phí) |
| mascot + NPC | Ninja Adventure (pixel-boy, CC0) hoặc tự vẽ bằng Piskel/Lospec editor |
| emotes (!, ?, tim) | Kenney Emotes Pack |
| rương, coin, tim nứt | Kenney / OpenGameArt "496 pixel art icons" (CC0) |
| khung hộp thoại | CSS box-shadow (0 KB); dự phòng Kenney Pixel UI Pack |
| atlas | PNG-8 indexed, ≤ 64 KB/màn |
| **Không dùng** | LPC (CC-BY-SA/GPL), Zpix, RPGUI nguyên thư mục PNG (~18 KB/ảnh), NES.css nguyên gói (34 KB gzip + Press Start 2P) |

## 10. Giọng chữ
- Chuẩn `ielts-vn-copy` (game 16-bit thân thiện, rõ việc IELTS ngay lập tức): tên skin **"Hành trình Pixel"**, tiêu đề Hôm nay **"Nhiệm vụ hôm nay"**, CTA chính **"Bắt đầu chơi"**, Sảnh **"Bản đồ luyện tập"**, vùng đọc **"Bài đọc · Passage 2"**, kết quả **"Hoàn thành màn"**, khen Hạng S **"Hạng S · Qua màn gọn"**. Tiếng Việt là chính, chữ Anh chỉ cho tem cố định: "LÊN CẤP!", "Bạn nhận được…", "Trượt rồi!", "Chuỗi ×5!".
- Judgement: CRITICAL! / HIT! / OK! / SƯỢT! / MISS.
- Tên vùng (luôn kèm tên kỹ năng IELTS rõ ràng): Rừng Tiếng Vọng (Listening), Thư Viện Cổ (Reading), Tháp Bút Lông (Writing), Quán Trọ Lắm Lời (Speaking), Hầm Ngục Từ Vựng (Vocab), Đấu Trường (Mock Test).

## 11. Calm zone
Đoạn đọc/viết: cuộn giấy sáng, font thường 18px, CRT tắt, 0 idle, mascot im (không blip). Listening: BGM + blip tắt.

## 12. Kiểm "AI slop" & kỹ thuật riêng cho Pixel
- [ ] Không có bo góc mềm, bóng blur, gradient mềm nào trong skin.
- [ ] Mọi kích thước sprite/viền là bội nguyên `--px` (script đo computed style trên 20 phần tử ngẫu nhiên).
- [ ] Chuỗi test `Ắ Ặ Ỡ Ự ắ ặ ỡ ự ẫ ậ ể ệ ổ ợ ữ ỳ ỹ Đ đ Ư ư Ơ ơ — Người ướt sũng trượt ngã ở đường.` hiển thị bằng đúng font khai báo (không rơi font) ở mọi vai trò font pixel.
- [ ] Typewriter tiếng Việt không có dấu "rơi" sau chữ.
- [ ] Ảnh chụp iPhone (DPR 3) không nhoè khung/sprite; nếu `border-image` nhoè → đã chuyển cách A.
