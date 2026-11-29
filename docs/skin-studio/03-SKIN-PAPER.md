# 03 · SKIN PAPER — "Phòng thi" (làm lại hoàn toàn)

> Nguồn: `nghien-cuu/03-PAPER-VA-LOFI.md` Phần I (gọi tắt [P]), `nghien-cuu/05-CARD-FEEL-BALATRO.md` §5.7, `nghien-cuu/01-GAME-FEEL-VA-GAME-UI.md` F2.
> Id kỹ thuật: `standard`. Mặc định cho người mới. `X1 Exam Room` và `?mode=exam` dùng biến thể `examLock` của chính skin này.

## 1. Câu định vị & điểm nhớ

*"8:30 sáng, phòng thi. Trước mặt là tờ đề in serif, phiếu tô ô elip, cây bút chì 2B. Khi nộp bài, bút đỏ chấm từng dòng, rồi con dấu đập xuống: THUNK."*

- **Điểm nhớ duy nhất (luật Chanel):** **con dấu band** ở cuối phiên. Mọi thứ khác phục vụ khoảnh khắc đó: suốt phiên chỉ có mực (chì, bút đỏ), không pháo hoa.
- **Game feel kiểu Paper = "juice bằng mực"**: mỗi chạm là một hành động vật lý có tiếng (tô chì, tẩy, tick đỏ, khoanh tròn, lật trang). Khác bản cũ "trắng trơn".
- Tham chiếu: phiếu trả lời IELTS L/R thật (ô số câu 1–40, cột ✓/✗ của giám khảo), mark sheet OMR Nhật, văn hoá chấm Nhật 〇/◎/hanamaru, Papers, Please (dấu "thunk"), Inscryption (chỉ số thành vật thể), Ace Attorney (khoảnh khắc đập bàn), **Lorelei and the Laser Eyes** (chữ in biên tập sắc sảo + menu tờ rời), **Return of the Obra Dinn / Strange Horticulture** (sổ hồ sơ và ghi chú lề), **NYT Games / Knotwords** (trò chơi chữ trên giấy sạch) [P §B]. <!-- peer-R1 -->

## 2. Bảng màu (khối `:root[data-atmosphere="standard"]`) [P §A.2]

| Token dự án | Hex | Vai trò | Tương phản |
|---|---|---|---|
| `--color-bg` | `#E9E3D5` | mặt bàn | — |
| `--color-surface` | `#F7F4EC` | tờ đề | — |
| `--color-surface-2` | `#FCFBF7` | phiếu trả lời | — |
| `--color-text` | `#1F2328` | mực in | 14.37:1 trên giấy |
| `--color-text-dim` | `#4A4F57` | hướng dẫn | 7.5:1 |
| `--color-text-faint` | `#5A5E65` | số trang, chú thích (≥ 14px) | 5.09 trên mặt bàn `#E9E3D5` / 5.93 trên giấy (lead tính lại: `#62666D` của peer chỉ 4.51 trên bàn — sát ngưỡng) <!-- lead-R1 --> |
| `--color-border` | `#767B82` | viền thành phần tương tác (`contrast.mjs` yêu cầu ≥ 3.0:1 trên cả 3 nền) | 4.19:1 trên phiếu / 3.48:1 trên bàn |
| `--color-border-subtle` (`--color-rule-line`) | `#C9D3E0` | dòng kẻ xanh nhạt trang trí của giấy | trang trí |
| `--color-border-strong` | `#1F2328` | khung ô, header 2 nét | — |
| `--color-brand` | `#C8102E` | bút đỏ (chữ ≥ 16px) | 5.35:1 |
| `--color-brand-deep` = `--color-wrong` | `#A11D2B` | chữ đỏ nhỏ, điểm khoanh, nhãn sai | ≥ 6.0:1 trên cả 3 nền |
| `--color-stamp` | `#B3261E` | dấu son | 5.95:1 |
| `--color-stamp-blue` = `--color-info` | `#23428A` | dấu "ĐÃ NỘP", vòng focus, thông tin | ≥ 6.5:1 |
| `--color-partial` | `#7A4608` | gần đúng / chú thích ấm | ≥ 5.5:1 |
| `--color-on-accent` | `#FCFBF7` | chữ sáng trên nền nút mực đậm | ≥ 5.2:1 trên mọi màu nhấn |
| `--color-vocab` / `-listening` / `-reading` / `-writing` / `-speaking` / `-exam` | `#53249E` / `#13556C` / `#185C37` / `#7C3B08` / `#961938` / `#3B3D40` | mực in 6 kỹ năng (đủ ≥ 4.5:1 trên cả 3 nền, `mix16`, và với `on-accent`) | ≥ 5.2:1 |
| `--color-graphite` | `#3B3D40` | ô tô chì | 10.52:1 |
| `--color-dropout` | `#E9A3A8` | khung phiếu OMR (không chứa chữ) | trang trí |
| `--color-highlight` | `rgba(255, 228, 92, 0.6)` | bút dạ vàng | mực trên vàng ~13.8:1 |
| `--color-correct` | `#185C37` | **chỉ** nhãn chữ trợ năng "Đúng" | ≥ 5.9:1 |
| `--color-reading-bg` / `-ink` | `#F7F4EC` / `#1F2328` | vùng đọc | 14.37:1 |

*Lưu ý `qa:contrast`:* giữ `#C9D3E0` ở `--color-border-subtle` (vì `--color-border` bị `contrast.mjs` chặn ở ngưỡng ≥ 3.0:1; `#C9D3E0` trên `#FCFBF7` chỉ 1.38:1), và đủ ≥ 15 biến hex phẳng để không vướng fail-fast. Đồng bộ `ExamFrame.tsx` bỏ ép `data-theme="exam"` con để `examLock` ăn đúng giấy/mực của Paper. <!-- peer-R1 -->

**Ngữ nghĩa đúng/sai giống giám khảo thật:** cả đúng lẫn sai đều mực **đỏ**, phân biệt bằng **hình** (tick/khoanh vs gạch chéo) + chữ + âm. Tốt cho người mù màu. Màu kỹ năng (vocab/listening/…) chỉ còn ở nhãn mục lục dạng chữ in nhỏ màu, không tô mảng.

Biến thể `examLock` (X1): giữ nguyên giấy/mực, **tắt** bút đỏ trong lúc làm bài, chỉ chấm ở cuối. Không còn ép đơn sắc `#374151` (bản cũ) — giấy thật đã đủ "thi thật".

## 3. Chữ
| Vai trò | Font (đã xác minh có `vietnamese`) | Ghi chú |
|---|---|---|
| `--font-body` (đề, đoạn đọc) | **Source Serif 4** (đã có) hoặc Literata | 17–18px, line-height 1.6, ≤ 72ch |
| `--font-ui` (nhãn "SECTION 2 · QUESTIONS 11–20") | Be Vietnam Pro 600, in hoa nhỏ | chỉ cho nhãn cấu trúc thật, không làm eyebrow trang trí |
| `--font-num` (SBD, mã đề, đồng hồ) | **Cousine** hoặc IBM Plex Mono | thay Courier Prime (không có VI) |
| `--font-hand` (bút đỏ giám khảo) | **Patrick Hand** hoặc Itim | thay Caveat (không có VI) |
| `--font-deco` (con dấu) | **Black Ops One** hoặc Saira Stencil One | chỉ trong dấu |

## 4. Vật liệu, hình khối, chuyển động
- Góc 0–2px. **Không có card bo 16px.** Bóng giấy thấp và lệch: `0 1px 0 #0000000F, 0 6px 14px -8px #3A2E1A40` (khai báo trong tokens.css).
- Mỗi tờ xoay ngẫu nhiên −0.6°…+0.6° (seed theo id, ổn định); con dấu −8°…+4°; **riêng khi `[data-reduced-motion="true"]` thì bắt buộc `transform: none`** để qua `e2e/motion.spec.ts`. <!-- peer-R1 -->
- Texture: 1 PNG grain giấy 256px ≤ 20 KB, opacity 0.04–0.07, **tĩnh** (cấm feTurbulence động).
- `MotionGrammar`: `snap` damping cao (ζ≈0.9 — giấy không nảy), `tiltMax 2°`, idle = chỉ "thở" opacity bóng ±0.03, flip = **lật trang** `rotateY` quanh mép trái 520 ms + dải tối chạy qua mép, `routeStyle: 'page-turn'` (rotateY −12° + trượt 30%, 260 ms — không page-curl thật trên iPhone), `motion-scale 0.9`, shake **0** trong bài (chỉ 3px ở con dấu cuối phiên).

## 5. Bố cục theo màn
| Màn | Paper làm gì |
|---|---|
| HUD | Đầu tờ đề: mã đề (`IELTS-AC-xxx` = id phiên), "Số báo danh" (tên/biệt danh), đồng hồ giám thị (kim giây `steps(60)`) + đếm ngược số nhỏ |
| Hôm nay | **Phiếu giao bài**: danh sách nhiệm vụ có ô tô chì; nhiệm vụ chính in đậm có khung 2 nét; nút duy nhất nổi bật "Vào phòng thi" (1 CTA chính) |
| Sảnh | **Mục lục đề thi**: `Section 1 — Kho Từ & Cụm ........ trang 3 · 8–12 phút`, đánh số thật, mỗi chế độ là 1 dòng có thời lượng/số câu + nhãn nhỏ `[Ngược]` ở lề phải cho L1/R1–R3/S1; đầu tờ mục lục có khung dấu kiểm **4 Cổng Band Gate** + ghim phụ lục **"Bộ Bùa Học Tập"** & **"Sổ từ"** (chỉ 1 CTA chính "Vào nhanh" đóng khung đôi); hover = dòng được gạch chân chì <!-- peer-R1 --> |
| Chọn chế độ | Bìa đề: ô "Thời gian", "Số câu", "Hướng dẫn cho thí sinh" (3 gạch đầu dòng), 2 nút "Luyện" / "Tốc độ" |
| Màn chơi | Desktop ≥ 1024px: **tờ đề trái + phiếu trả lời phải**. Mobile (`375×667`, giữ `cardTop ≤ 80px` cho `qa:fold`): câu hỏi ở trên, các lựa chọn câu dài là từng dòng phiếu rộng hết ngang có ô elip `[A]..[D]` bên trái (chỉ thu thành dải OMR dính đáy khi đáp án là ký hiệu ngắn A/B/C/D hoặc T/F/NG) <!-- peer-R1 --> |
| Kết quả | "BÚT XUỐNG" → phiếu được thu → bút đỏ chấm từng dòng (stagger 60 ms, ≤ 2 s, chạm để bỏ qua) → tổng điểm khoanh tròn → **CON DẤU BAND** |
| Lên level | Giấy chứng nhận viền guilloche (`repeating-radial-gradient`), dấu nổi, rút từ phong bì 500 ms; lưu vào "Tập hồ sơ" |
| SkinPicker preview | Tờ đề bay vào, 1 ô được tô, 1 tick đỏ, 1 dấu nhỏ |

## 6. Ngữ pháp sự kiện (JuiceRecipe của skin) [P §E]
| Sự kiện | Hình | Âm (pool, xem §7) | Thời lượng |
|---|---|---|---|
| `session.start` | tờ đề trượt lên từ xấp giấy, kẹp góc trái; dòng "Bắt đầu làm bài" | đặt giấy + kẹp "tách" | 320 ms |
| `route.*` / câu kế | lật trang / rút tờ kế | lật trang (5 biến thể) | 260 ms |
| `session.section` | riffle 3 tờ stagger 40 ms | riffle | 200 ms |
| `card.select` | ô elip được tô chì trái→phải `scaleX 0→1 steps(4)` + 2–3 hạt bụi chì | bút chì ngắn (8 biến thể, rate 0.92–1.08) | 140 ms |
| `card.deselect` (đổi đáp án) | tẩy: ô cũ còn "vết tẩy ma" 12–15% suốt phiên | tẩy cao su | 180 ms |
| `answer.perfect/great/good` | tick đỏ hoặc khoanh số câu ở cột ✓/✗, nét vượt 3px (`stroke-dashoffset`) | quẹt bút + "chít" | 220 ms |
| `answer.near` | gạch dưới phần sai + ghi chú tay "gần đúng" | 1 nét bút ngắn | 260 ms |
| `answer.miss` | gạch chéo ✗ + **viết tay đáp án đúng** bên lề (`--font-hand`, typewriter 400 ms); tờ giấy "giật" 2px | 2 nét bút + sột soạt giấy (không buzzer) | ≤ 560 ms |
| `combo.milestone` 3 | ◎ (2 vòng stagger 80 ms) | tick + chuông bàn nhỏ | 250 ms |
| `combo.milestone` 5 | **hanamaru** (vòng xoáy + 5 cánh, path 380 ms) | "ting" cao | 380 ms |
| `combo.milestone` 10 | dấu nhỏ "★ XUẤT SẮC" bên lề (cường độ 50% dấu cuối) | dấu nhẹ | 300 ms |
| `timer.warn` | kim giây đỏ; còn 5 phút: bảng "CÒN 5 PHÚT" trượt xuống, đung đưa 2 nhịp | tíc tắc to dần 3 s cuối | — |
| `session.end` + `session.rank` | thu phiếu → chấm dòng → khoanh tổng → **con dấu**: nhấc (scale 1.6, bóng 0→.6) 120 ms → đập (0.96) 80 ms → 1.0 60 ms; **flash trắng 60 ms + rung 3px 120 ms** (1 lần/phiên); 6–10 hạt mực văng | chuỗi tick tăng tốc (rate 1.0→1.15) → im 250 ms → **THUNK** 2 lớp | ≤ 3 s, chạm để bỏ qua |
| `level.up` | giấy chứng nhận | phong bì + giấy + dấu | 1.5 s |
| `examLock` | **chỉ** tô chì + tẩy; không tick/khoanh tới khi nộp | chỉ âm chì | — |

## 7. Âm thanh (khô, gần, không reverb) [P §D.2]
- Nguồn ưu tiên: Freesound CC0 (ID cụ thể trong [P §D.2]), Kenney Interface Sounds (CC0), OpenGameArt "10 book page flips" (CC0), Sonniss GDC (dùng trong app được, không phân phối rời, không train AI).
- Bank: `pencil×8`, `eraser×3`, `pageTurn×5`, `riffle×2`, `redTick×4`, `redCross×2`, `circle×2`, `deskBell×1`, `stampLight×2`, `stampThunk×2 lớp`, `paperDown×2`, `clip×2`, `clockTick×1`. Tổng ≤ **400 KB** (m4a/ogg 64–96 kbps mono, `-22 LUFS`).
- **Tự thu âm** (khuyên): bút chì/tẩy/dấu thật bằng điện thoại trong phòng yên → sạch license, đúng chất. Quy trình ở `07-ASSET-PIPELINE` §4.
- Không BGM. Tuỳ chọn "Tiếng phòng thi" (room tone rất nhỏ + đồng hồ) và "Tiếng ồn tập trung" (brown noise 0 KB).

## 8. VFX
- Hạt: bụi chì (xám, 2–3 hạt khi tô), hạt mực (6–10 khi đóng dấu). Không confetti.
- SVG nét vẽ: tick, khoanh, gạch chéo, ◎, hanamaru — vẽ 2 path chồng lệch 0.6px để có độ dày thay đổi như tay thật.
- Con dấu: `mask-image` PNG grunge (mực không đều, lem viền, thiếu góc).

## 9. Asset cần làm (chi tiết spec ở `07-ASSET-PIPELINE`)
| Asset | Spec | Cách có |
|---|---|---|
| grain giấy | PNG 256px tile, alpha, ≤ 20 KB | tự scan/chụp giấy ngà hoặc sinh noise |
| mask vân chì | PNG 128×32 alpha | tự chụp nét tô chì |
| mask dấu grunge | PNG 512px alpha ≤ 40 KB | tự chụp dấu cao su hoặc vẽ |
| kẹp giấy, ghim | SVG | tự vẽ |
| tick/khoanh/✗/◎/hanamaru | SVG path | tự vẽ (bút đỏ, 2 lớp) |
| mặt bàn | màu `--color-bg` + grain (không ảnh) | — |
| guilloche chứng nhận | CSS `repeating-radial-gradient` | 0 KB |

## 10. Giọng chữ
- Chuẩn `ielts-vn-copy` (mentor IELTS gọn sạch, không giọng công văn hành chính): tên skin **"Phòng thi giấy"**, tiêu đề Hôm nay **"Bài luyện hôm nay"**, CTA chính **"Vào làm bài"** (giữ "Vào phòng thi" riêng cho `X1 Mock Test`), Sảnh **"Kho bài luyện"**, vùng đọc **"Bài đọc · Passage 2"**, kết quả **"Kết quả bài làm"**, nộp bài **"Đã nộp bài"**. Khen bằng ký hiệu chấm (◎, hanamaru), không chữ ồn ào hay hành chính ("Biên bản", "Phiếu giao bài", "Hội đồng khảo thí").
- Judgement: `PERFECT ◎ · GREAT ○ · GOOD △ · NEAR "gần đúng" · MISS ✗`.
- Rank hiện trong con dấu: không gắn "Band" lên huy hiệu hạng (`INV-SK-05`) — dùng chữ rank chung (**"Hạng S · Rất chắc tay"**) + dòng nhận xét cụ thể bằng số thật ("Đúng 17/18 câu. Xem lại bẫy mức độ ở câu 04.").

## 11. Calm zone & thi thật
- Đoạn Reading dài: luôn calm (0 idle/tilt/hạt; chỉ tô chì & tick ở phiếu bên cạnh, không trên chữ).
- Highlight bằng bút dạ vàng: `linear-gradient(transparent 55%, var(--color-highlight) 55%)`, mép răng cưa nhẹ; ghi chú = giấy nhớ dán lệch 1.5°.
- Nhắc thật: phiếu IELTS thật từ 01/05/2025 dùng **bút bi đen** (IDP) → Cài đặt có tuỳ chọn "Bút bi" (âm bấm bút, nét mực đen thay chì) [P §0.3]; và chú thích "cột ✓/✗ là của giám khảo, khi thi thật đừng viết vào".

## 12. Kiểm "AI slop" riêng cho Paper (reviewer phải tick)
- [ ] Không còn card bo góc đều + bóng xám mờ ở bất kỳ màn nào của skin.
- [ ] Ít nhất 1 vật thể vật lý có tiếng trên mỗi màn (tờ, phiếu, bút, dấu, kẹp).
- [ ] Không gì thẳng tuyệt đối trừ chữ (tờ/dấu có góc lệch seed).
- [ ] Không eyebrow in hoa trang trí; nhãn in hoa chỉ khi là cấu trúc đề thật (SECTION/QUESTIONS).
- [ ] Con dấu cuối phiên là khoảnh khắc mạnh nhất phiên (không có hiệu ứng nào khác to bằng).
