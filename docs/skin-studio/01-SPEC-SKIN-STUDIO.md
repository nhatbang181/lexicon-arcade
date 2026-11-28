# 01 · SPEC — IceElse Skin Studio (Paper làm lại + Phonk + Lofi + Pixel)

> `Tầng: L — vì redesign toàn bộ UI/UX/motion/âm/VFX + bố cục 4 skin, chạm shell, 18 game (bề mặt nóng), audio, tokens, > 40 file, khó đảo ngược về thẩm mỹ.`
> Thay thế phần "không gian" của `docs/atmosphere-studio/` (bản v2.1 đã chạy tới GA3). Hạ tầng âm thanh/Governor/R2 của v2.1 **giữ lại**.
> Người viết: lead Claude Opus 5.5 (28/11/2026). Research: `nghien-cuu/00..05` (~250 nguồn).

---

## 1. Mục tiêu & lý do

**Bang nói (28/11/2026):** UI hiện tại "quá đơn giản, quá AI, không sinh động, không giống chơi game"; Antigravity "làm không đẹp"; muốn 1 skin **Paper thi thật** (làm lại) + **Phonk** (mạnh, nhịp, bass — tham khảo game nhạc Amanote) + **Lofi chill** + **1 skin do lead chọn**; phải "thật chất lượng", học game thật (Balatro card feel…), cái gì lag thì bỏ/tối ưu/thay.

**Mục tiêu đo được:**
1. Mỗi skin là **một thế giới khác** (bố cục Hub/Today/Play/Result khác nhau), không phải đổi màu — đo bằng Taste Gate (Bang duyệt prototype) + rubric `10-TASTE-GATE` ≥ 8.5/10 mỗi skin.
2. Mọi câu trả lời có phản hồi **game feel** qua Juice Bus (judgement, combo, rank, card feel), phản hồi hình trong khung đầu, tổng ≤ 600 ms, không chặn input.
3. Đọc dài vẫn dễ: vùng đọc ≥ 12:1, 0 chuyển động trong calm zone.
4. Mượt trên iPhone: INP ≤ 200 ms (CPU×4), 0 long task > 100 ms do juice, precache ≤ 1.500 KiB, mỗi skin ≤ 450 KB asset first-load.

## 2. Người dùng & thiết bị
- 1 người dùng chính (Bang), học IELTS 6.0 → 8.0, phiên 25–45 phút/ngày, app private (Cloudflare Access).
- Ưu tiên: **iPhone Safari PWA 390×844 / 375×667** và **laptop 1280×800**. Tablet 820×1180 phụ.
- Dùng tai nghe (đôi khi Bluetooth → trễ 150–250 ms), đôi khi Low Power Mode.

## 3. Phạm vi

**Làm:**
- 4 skin: `standard` (Paper "Phòng thi"), `phonk`, `lofi`, `pixel` — đặc tả ở `03..06-SKIN-*.md`.
- Skin Engine 8 lớp, Juice Bus + Governor, Card Feel Kit, Judgement/Score/Rank, Beat Clock, Game Shell (HUD, Today, Hub, PlayStage, Result, LevelUp, SkinPicker, RouteTransition) — `02-KIEN-TRUC`.
- Di trú bề mặt nóng của 18 game sang primitive (thẻ đáp án, nút nộp, khung câu hỏi, thanh tiến độ) + codemod lời gọi phản hồi.
- Bộ asset thật theo `07-ASSET-PIPELINE` (font, SFX, BGM + beat-grid, art, sprite) — **phi thương mại, private nên được tải thoải mái**, nhưng vẫn ghi CREDITS và tránh license cấm nhúng app.

**Không làm (đợt này):**
- Không đổi logic học (SRS/FSRS, band, adaptive, data) — điểm phiên/rank **chỉ trình diễn**.
- Không WebGL/three.js/Pixi/Rive/Lottie/tsParticles; không video/GIF nền.
- Không mastery tiers kiểu Marvel Snap cho từng từ (để đợt sau, `11-MO-RONG-SAU.md`).
- Không đổi 4 tab đáy và hash route.

**Phản-mục-tiêu — code chạy vẫn coi là HỎNG nếu:**
- Một skin chỉ khác skin khác ở màu/viền (Hub vẫn là lưới card giống nhau).
- Bất kỳ animation nào chặn input hoặc bắt người học trả lời theo nhịp nhạc.
- Chữ tiếng Việt rơi sang font khác ở bất kỳ vai trò font nào của skin.
- Vùng đọc dài có chuyển động/hạt/nhịp, hoặc tương phản < 12:1.
- Có flash > 3 lần/giây, flash đỏ bão hoà, hoặc shake khi trả lời sai.
- `X1`/`?mode=exam` hiện phản hồi đúng/sai trước khi nộp.
- Ảnh AI có dấu hiệu slop (chữ giả, vật vô nghĩa, nguồn sáng mâu thuẫn) lọt vào skin.
- Precache PWA > 1.500 KiB hoặc skin tải > 450 KB trước khi tương tác được.
- Prototype chưa qua Taste Gate mà đã tích hợp vào app.

---

## 4. Phản biện ý gốc (bắt buộc)

| Điểm trong ý gốc | Vấn đề | Bằng chứng | Hậu quả nếu làm nguyên văn | Đề xuất |
|---|---|---|---|---|
| "Cho tôi nhiều loại theme" | Nhiều theme kiểu v2.1 = nhiều bảng màu trên cùng layout → đúng thứ Bang chê | v2.1 có 5 không gian, chỉ khác khối `tokens.css:191-340`; ảnh chụp Phonk/Lofi Hub 28/11 cùng lưới card | Thêm theme mà vẫn "AI" | **4 skin sâu** (8 lớp), không thêm số lượng |
| Giữ 5 không gian cũ + thêm mới | Ocean/Brainwave là v2.1 nông; giữ thì phải làm lại 6–7 skin | Bang: "làm 3 cái phong cách mới thôi", "paper + 3 theme" | Gấp đôi công, chất lượng loãng | **Gỡ** ocean/brainwave, di trú pref sang Lofi; giữ noise synth thành "Tiếng ồn tập trung" dùng chung |
| "Paper kiểu thi thật" | Thi thật = im lặng, không feedback → mâu thuẫn với "giống game" | R1 E5 đề xuất 0 juice; Bang muốn game feel | Paper thành skin chán, Bang lại chê | **Juice bằng mực** khi luyện; im chỉ ở `examLock` |
| "Phonk nhạc mạnh, nhịp, bass" | Bắt theo nhịp = phạt người học; nhịp nhanh sát ngưỡng nhấp nháy; mệt tai; trên Reddit (`r/rhythmgames`, `r/MagicTiles3`), người chơi Amanotes phàn nàn nhiều nhất việc quantize tiếng chạm qua tai nghe Bluetooth (trễ 150–250 ms) làm ngón tay và tiếng tách rời | WCAG 2.3.1; 160 BPM mỗi phách = 2.67 Hz; WHO 80 dB/40h; Reddit `r/MagicTiles3` | Mệt, rủi ro sức khoẻ, cảm giác trễ tay, sai mục đích học | Judgement theo **chất lượng câu trả lời**; tiếng chạm L1 phát tức thì `0 ms` (không bao giờ quantize), chỉ âm đuôi/tem hình ảnh mới bắt lưới 1/8 phách khi `outputLatency ≤ 80 ms`; pulse nửa nốt biên độ < 10%, BGM −18 dB so SFX <!-- peer-R1 --> |
| "Xem Amanotes, feel theo nhạc mạnh" | Amanotes (*Magic Tiles 3*, *Tiles Hop*) không công bố thiết kế; iOS không phân tích được BGM | R2 B2.1; `bgmEngine.ts` cấm `createMediaElementSource` trên iOS | Làm AnalyserNode → chỉ chạy PC, lệch trải nghiệm | **Beat-grid tĩnh** đo offline (0 CPU, chạy cả iOS) + sóng xung kích tại toạ độ chạm (`pointerdown`) kiểu *Magic Tiles 3* <!-- peer-R1 --> |
| "Giống Balatro feel cho card" | Shader nền Balatro là CC BY-NC-SA/lấy từ game; tilt/holo nặng nếu làm sai | R5 §1.4, §5.6 | Rủi ro license + tụt FPS | Lấy **tham số** từ `mixandjam/Balatro-Feel` (MIT), kiến trúc tách lớp, ≤ 1 holo, ≤ 6 idle |
| "Download asset thoải mái" | Nhiều nguồn "free" cấm nhúng app (Chillhop, Lofi Girl), share-alike (LPC), cấm subset (Zpix), sample bên thứ ba (Pixabay phonk) | R3 D.3, R4 F/H, R2 E2 | Vướng license, phải gỡ sau | Allowlist mới + CREDITS bắt buộc (`07` §1) |
| "Ảnh đẹp" (ngầm: AI gen) | AI gen dễ ra slop, mỗi ảnh một kiểu | R3 D.4 | Đúng thứ Bang chê "AI" | 1 ảnh mẹ + inpaint + palette khoá + 5 kiểm slop + Bang duyệt |
| "Antigravity làm cho tới chất lượng cực cao" | Lần trước Antigravity qua mọi cổng kỹ thuật (GA0–GA3 PASS) nhưng vẫn xấu → cổng kỹ thuật không đo thẩm mỹ | PROGRESS GA3 PASS; Bang chê 28/11 | Lặp lại thất bại | **Taste Gate** prototype-first + rubric game feel + so sánh cạnh tham chiếu + reviewer khác model |
| "Không lag" | Ngân sách precache còn ~145 KiB; 4 skin font + asset có thể phình | `size-budget.mjs`: 1.354,61/1.500 KiB | Vượt trần, PWA hỏng offline | Skin lazy (JS/font/asset), chỉ token + CSS chrome trong bundle chính (≤ 14 KB gzip) |
| Pixel font cho tiếng Việt | Font pixel nổi tiếng không có VI | R4 E.2 | Chữ "ráp" font | Cặp đã xác minh + `qa:font-glyph` |

---

## 5. Đa hướng → chấm → chốt (vòng 1 trước research, vòng 2 sau research)

Trục: **G** giá trị cốt lõi ×3 · **U** UI/UX & mobile ×2 · **K** dữ liệu/kiến trúc ×2 · **H** hiệu năng/offline/bảo trì ×1 · **R** rủi ro (5 = ít) ×2.

### 5.1 Vòng 1 (trước research)
| Hướng | Mô tả | G | U | K | H | R | Tổng |
|---|---|---|---|---|---|---|---|
| H1 Re-skin token | Giữ layout, làm token + asset đẹp hơn (v2.1 nâng cấp) | 2 | 3 | 4 | 5 | 4 | 33 |
| H2 Skin Engine | 8 lớp + Juice Bus + layout slot theo skin + di trú bề mặt nóng | 5 | 4 | 4 | 3 | 3 | **40** |
| H3 Game world canvas | Viết lại cả app thành thế giới canvas/Pixi (map điều hướng mọi nơi) | 4 | 2 | 2 | 1 | 1 | 23 |
| H4 Một skin sâu | Chỉ làm Paper + 1 skin cực sâu, hoãn 2 skin | 3 | 4 | 4 | 4 | 4 | 37 |

### 5.2 Vòng 2 (sau research + kiểm chất lượng) — Bang yêu cầu chấm lại
Research đổi 3 dữ kiện: (a) lần trước hỏng ở **thẩm mỹ**, cổng kỹ thuật không bắt được → rủi ro chính là "đẹp hay không", không phải "chạy hay không"; (b) tham số card feel và beat-sync đã có số thật → K tăng; (c) font/license là bẫy lớn → R của hướng "làm nhanh" giảm.

| Hướng | Mô tả | G | U | K | H | R | Tổng |
|---|---|---|---|---|---|---|---|
| H2a Engine, 4 skin song song ngay | như H2, tích hợp thẳng không prototype | 5 | 4 | 4 | 3 | 2 | 38 |
| **H2b Engine + Taste Gate + 2 sóng** | như H2; **mỗi skin làm prototype tĩnh → Bang duyệt → mới tích hợp**; sóng 1 Paper + Phonk, sóng 2 Lofi + Pixel; engine/shell dùng chung xây trước | 5 | 5 | 4 | 3 | 4 | **44** |
| H4' 2 skin sâu | Paper + Pixel, bỏ Phonk/Lofi | 3 | 4 | 4 | 4 | 4 | 37 (trái yêu cầu "paper + 3") |
| H3' Stage canvas + Rive mascot | màn chơi vẽ canvas/Pixi + mascot Rive nhiều trạng thái | 4 | 3 | 3 | 2 | 2 | 30 |

### 5.3 Vòng 3 (sau peer Antigravity R1 — lead đối chiếu code)
Peer đề xuất **H2c**: Taste Gate làm trên **route DEV trong repo** (`#/dev/skin-sandbox/:skin`, mẫu X6 `import.meta.env.DEV` đã có ở `src/app/routes.tsx:63`) dùng chính `tokens.css` + `src/skins/<id>/skin.css`, thay vì HTML vanilla ngoài Git (dễ lệch khi Neon viết lại sang TSX). Lead kiểm: route DEV bị loại khỏi build thật → đúng; `skin.css` viết 1 lần, ship luôn → giảm lệch parity; chi phí: sandbox chỉ chạy được sau GS0 (cần token) → Taste Gate sóng 1 lùi ~1 chặng nhưng vẫn song song Chặng 3.

| Hướng | G | U | K | H | R | Tổng |
|---|---|---|---|---|---|---|
| H2b (prototype vanilla ngoài Git) | 5 | 5 | 4 | 3 | 3 | 42 (R hạ 1 vì rủi ro lệch khi chuyển sang TSX — lead đồng ý với peer) |
| **H2c (sandbox DEV trong repo, skin.css thật)** | 5 | 5 | 5 | 3 | 4 | **46** |

- **Chốt cuối:** **H2c** — H2b + Taste Gate trên sandbox DEV dùng `skin.css` thật; cấu trúc DOM của sandbox là hợp đồng cho slot React. <!-- lead-R1 -->
- **Chốt vòng 2 (giữ để tra lịch sử):** **H2b** — vì thắng ở G (thế giới khác nhau thật) và U, đồng thời kéo R từ 2 lên 4 nhờ Taste Gate chặn đúng điểm đã thất bại lần trước; chia 2 sóng giữ được nhịp quota và cho bài học sóng 1 sửa sóng 2.
- **Điều làm tôi đổi ý:** nếu prototype sóng 1 cho thấy Bang duyệt được skin **chỉ với token + CSS chrome + Juice Bus** (không cần `HubLayout` riêng), thì cắt slot layout riêng cho sóng 2 (tiết kiệm ~30% công). Nếu đo iPhone thấy ticker thẻ > 4 ms/frame, chuyển tilt sang CSS thuần (bỏ rAF follow).

---

## 6. Brainstorm: 12 đòn bẩy làm app "cực kỳ giống game" (đã xếp theo tác động/chi phí)

| # | Đòn bẩy | Học từ | Có ở skin | Chi phí | Ghi chú |
|---|---|---|---|---|---|
| 1 | **Judgement + combo + rank + màn kết quả** | Amanote, osu!, Beatstar, DMC5 | cả 4 (mỗi skin đặt tên riêng) | thấp (core thuần) | Biến mỗi câu thành "hit", mỗi phiên thành "màn" |
| 2 | **Card Feel Kit** (tilt, sway, punch, deal, flip, fly-out) | Balatro-Feel, Slay the Spire, Hearthstone | cả 4 (biến tấu) | vừa | Thẻ là thứ chạm nhiều nhất |
| 3 | **Điều hướng là trò chơi** (Hub = mục lục đề / tracklist / kệ sách / world map) | Super Mario World, Persona 5, rhythm game song select | cả 4 | vừa–cao | Khác biệt lớn nhất giữa skin |
| 4 | **Âm thanh là nhạc cụ** (ngũ cung theo combo, cùng key bài, beat-sync) | Tetris Effect, Endel, Hi-Fi Rush | Phonk mạnh, Lofi/Pixel nhẹ | thấp | |
| 5 | **Nhân vật phản ứng** (giám thị, mèo, mascot NPC, tem) | Duolingo, Brilliant, Undertale | Lofi mèo, Pixel NPC, Paper giám thị (chữ), Phonk tem | vừa | Lexi hiện có → pose theo skin |
| 6 | **Chuyển cảnh là bản sắc** (lật trang / slash / dissolve / iris pixel) | Persona 5, Pokémon, Cuphead | cả 4 | thấp | View Transitions + fallback |
| 7 | **Tiến trình hữu hình dài hạn** (tập hồ sơ, garage tem, phòng lớn dần, map mở dần) | Kind Words, Unpacking, SMW | cả 4 | vừa | Lý do quay lại mỗi ngày |
| 8 | **Hitstop + anticipation + magnitude scaling** | Celeste, Vlambeer, Balatro | cả 4 (Paper 0 trong bài) | thấp | Governor có trần |
| 9 | **Khoảnh khắc "đã" duy nhất mỗi phiên** (con dấu / rank slam / mưa tạnh / victory) | Peggle Extreme Fever, Ace Attorney | cả 4 | thấp | Luật Chanel |
| 10 | **SkinPicker như chọn deck** (thẻ lớn tilt, preview 3 s có âm) | Balatro deck select | chung | thấp | Đổi skin cũng là một trải nghiệm |
| 11 | **UI là đồ chơi** (nút có tiếng, con trỏ nhún, thẻ sway khi rảnh) | Brad Woods "toys", Animal Crossing | cả 4 | thấp | Chỉ ngoài calm zone |
| 12 | **Boss/Rare card** (N1 Error Boss đã có) slam + aura | Hearthstone legendary, Marvel Snap | cả 4 | thấp | |

## 7. Cái gì gây lag → bỏ / tối ưu / thay (Bang yêu cầu cân nhắc)

| Ý tưởng hấp dẫn | Vì sao nặng | Quyết định |
|---|---|---|
| Video/GIF nền | 4–12 MB, giải mã liên tục; Low Power chặn autoplay | **Bỏ** → ảnh tĩnh + 1 canvas nhỏ + CSS loop |
| Mưa khúc xạ WebGL | shader full-screen | **Thay** canvas 2D giả 2 lớp cắt theo khung cửa sổ, 30 fps |
| Shader nền xoáy Balatro | license + GPU | **Thay** gradient CSS xoay chậm, chỉ Hub Phonk/Pixel, tắt ở `light/off` |
| Rive mascot | 222 KB brotli WASM | **Hoãn**; sprite `steps()` |
| Lottie/dotLottie | ~500 KB WASM | **Bỏ** |
| tsParticles / Pixi | 40–700 KB | **Bỏ** → canvas tự viết (`fxCanvas.ts`) |
| `backdrop-filter` / `mix-blend-mode` vùng lớn / SVG filter live | vẽ lại cả trang khi cuộn, bug WebKit | **Cấm**; grain PNG tĩnh, glow box-shadow nhỏ, RGB split bằng text-shadow |
| AnalyserNode theo nhạc | iOS không có tín hiệu | **Thay** beat-grid tĩnh |
| Gyroscope tilt | xin quyền, pin | **Opt-in**, mặc định tắt |
| Page curl thật | nặng, thư viện | **Thay** rotateY + dải tối |
| NES.css/RPGUI nguyên gói | 34 KB gzip / 40 PNG × 18 KB | **Chép kỹ thuật** box-shadow 1–2 KB |
| Font CJK đầy đủ cho tem Phonk | MB | **Subset** `text=` vài KB |
| Biến `--beat` ghi lên `:root` mỗi frame | tính lại style cả cây | **Thay** WAAPI trên ≤ 4 phần tử |

## 8. Đủ trạng thái UI (mỗi skin phải có)

| Trạng thái | Hành vi chung | Biến tấu skin |
|---|---|---|
| Trống (chưa có thẻ, chưa có lịch) | 1 lời mời + 1 nút | Paper: phiếu trắng "Chưa có bài nào được giao"; Phonk: "Setlist trống — VÀO SỐ"; Lofi: sổ tay trang trắng + mèo ngủ; Pixel: bảng quest trống + NPC |
| Tải lần đầu (chưa có font/asset skin) | Hiện ngay bằng token + CSS chrome + font fallback metric; asset đến thì `img.decode()` rồi fade 200 ms (CLS 0) | — |
| Đang tải (chunk game) | Skeleton trễ 150 ms (giữ `DelayedPlayFallback`) theo hình skin | giấy trắng kẻ dòng / vạch đường / trang sổ / ô gạch pixel |
| Thành công | Juice theo `02` §5 | §6 mỗi skin |
| Lỗi (chunk/asset hỏng) | `ScreenErrorState` + nút thử lại; skin rơi về "lite" (token + chrome + SFX synth) | lời lỗi giọng skin, ≤ 12 chữ, không mã lỗi |
| Offline | Skin đã chọn trước đó chạy từ cache runtime; skin chưa tải → SkinPicker gắn nhãn "Cần mạng để tải lần đầu" | — |
| Đầy bộ nhớ/quota | banner quota sẵn có + nút "Dọn đồ skin không dùng" (xoá cache `lexicon-skin-*` của skin khác) | — |
| Màn gập mobile 375×667 | CTA chính + câu hỏi trong màn đầu (`qa:fold`: `cardTop ≤ 80px`, ≥ 2 lựa chọn trong màn đầu); cảnh cửa sổ mưa + mèo của Lofi lồng vào dải nền HUD 56px trên đầu (tuyệt đối **không** chèn khối 120px riêng đẩy `cardTop > 80px`) <!-- peer-R1 --> | — |
| Reduced motion / juice light/off | Governor G18–G19; khi `prefers-reduced-motion: reduce` (`[data-reduced-motion="true"]`) mọi `transform` tĩnh trang trí (xoay tờ giấy, nghiêng chữ Phonk, xoay sticky Lofi) trả về `none` để qua `e2e/motion.spec.ts` <!-- peer-R1 --> | — |
| Âm thanh tắt / nút gạt im lặng iOS | mọi phản hồi vẫn hiểu được bằng hình + chữ | — |

## 9. Quyết định ghi vào `DECISIONS.md` sau khi Bang duyệt (`D-SK-01..10`)

1. **D-SK-01** Thay "không gian" v2.1 bằng **4 skin**: `standard` (Paper), `phonk`, `lofi`, `pixel`; gỡ `ocean`, `brainwave` (di trú pref → lofi; noise synth thành "Tiếng ồn tập trung" chung).
2. **D-SK-02** Kiến trúc **Skin Engine 8 lớp** (`02-KIEN-TRUC` §1); game không import skin; chỉ ⑦ là React lazy.
3. **D-SK-03** **Juice Bus + Governor G1–G20** là đường duy nhất cho phản hồi; `qa:juice = 0` lời gọi trực tiếp trong game.
4. **D-SK-04** **Judgement theo chất lượng câu trả lời** (PERFECT/GREAT/GOOD/NEAR/MISS), **không thưởng tốc độ**, điểm phiên/rank chỉ trình diễn (không chạm SRS/band/XP).
5. **D-SK-05** **Card Feel Kit** theo tham số `mixandjam/Balatro-Feel` (MIT), tách lớp, gyro opt-in.
6. **D-SK-06** **Beat Clock** chỉ dùng beat-grid tĩnh đo offline; không AnalyserNode; nhịp không bao giờ chấm điểm.
7. **D-SK-07** Paper = "juice bằng mực"; `examLock` (X1/timed) im tới khi nộp; bỏ ép đơn sắc `#374151`.
8. **D-SK-08** **Taste Gate**: mỗi skin phải có sandbox DEV (`#/dev/skin-sandbox/:skin`, `skin.css` thật) + video 15 s có tiếng được Bang duyệt trước khi tích hợp slot/juice (`10-TASTE-GATE`). <!-- lead-R1 -->
9. **D-SK-09** Allowlist asset mới (`07` §1) cho app private phi thương mại; CREDITS bắt buộc; cấm Chillhop/Lofi Girl/LPC/Zpix/Moodist/StreamBeats/YouTube Audio Library.
10. **D-SK-10** Ngân sách: chỉ token màu/hình khối phẳng 4 skin + `standard/skin.css` nằm trong CSS khởi động (`≤ 6 KB` gzip), còn `skin.css` của `phonk/lofi/pixel` nạp lười cùng `src/skins/<id>/index.ts` (tổng 4 `skin.css` ≤ 14 KB gzip, giữ CSS chính xa trần 130 KB và tránh rò chuỗi `'pixelated'` vào `entryCss` của `size-budget.mjs`), JS skin ≤ 30 KB gzip/skin (lazy), font ≤ 160 KB/skin (lazy trên R2 `/vault/skins/<id>/fonts/`, không precache), asset first-load ≤ 450 KB/skin, precache ≤ 1.500 KiB không đổi. <!-- peer-R1 -->
