# 09 · Luật · Bẫy · Cổng — phần thay đổi của Remaster v3 (3 skin, mức MAX)

> Mọi luật `docs/skin-studio/08-LUAT-BAY-CONG-DO.md` (INV-SK-01..16, AP-01..13, BA-SK-01..25, GS0..GS7) **vẫn áp dụng**, trừ chỗ ghi "thay" dưới đây. Mọi chỗ nói "4 skin" trong tài liệu cũ đọc thành **3 skin** (`standard`, `lofi`, `pixel`).

## 1. Quyết định đề xuất (ghi vào `DECISIONS.md` ở Đợt 0)
| Mã | Nội dung |
|---|---|
| D-SK-12 | **Gỡ skin Phonk** (Bang 29/11). Còn 3 skin. Pref `phonk → lofi`. Beat Clock giữ, chuyển sang Pixel (tuỳ chọn). Chi tiết `03-GO-PHONK.md`. |
| D-SK-13 | **Remaster v3 mức MAX** cho Paper / Lofi / Pixel theo `04..06`; ngân sách ảnh/âm theo `08-HIEU-NANG` §2; precache không đổi trần. |
| D-SK-14 | **Chế độ asset cá nhân** (`07-ASSET-V3` §0): mọi license miễn phí được dùng, chọn theo chất lượng; thư mục `bgm-rieng\`, `art-rieng\`, `ambience-rieng\` (`personal: true`). Thay §1 allowlist của `07-ASSET-PIPELINE`. |
| D-SK-15 | **Hiệu ứng đắt nướng sẵn offline** (thớ giấy, bóng, dấu nổi, ánh sáng, palette ngày/đêm) — lúc chạy chỉ `transform`/`opacity`/canvas dùng chung. |
| D-SK-16 | **Ngưỡng chất lượng nâng**: Taste Gate ≥ **9.0** (cũ 8.5), GS7 ≥ **9.3** (cũ 9.0), 0 slop; thêm cổng `GA-ART` (chặn ngắn trước sản xuất hàng loạt nếu Bang chọn). |
| D-SK-17 | **Pixel "HD-pixel" kiểu Balatro**: sprite sắc nét bội nguyên, chuyển động thẻ/panel mượt; chỉ thứ trong thế giới pixel theo bậc (`13` §1) — thay luật DNA 4 của `06-SKIN-PIXEL`. Tái dùng bộ pixel + schema `SOURCES.json` + nền xoáy 6 bậc của date-planner (`15` §1, `13` §8). |
| D-SK-19 | **Học thắng feel**: luật khoa học học tập L-01…L-08 (`13` §10) — khung câu chưa trả lời 0 chuyển động trang trí; sai giải thích ngay & tĩnh; đúng ngắn; thưởng tua được & rút gọn khi lặp; juice theo nhịp chế độ; streak mềm có ngày nghỉ; không xếp hạng/may rủi. |
| D-SK-20 | **Thực thi bằng Claude** (`DIEU-PHOI-CLAUDE.md`) — ngoại lệ Bang chốt cho luật quota của skill `dieu-phoi`; reviewer mù = Sonnet + Fable (khác model builder). |
| D-SK-18 | **Lõi dùng chung tách riêng** (`r-v3-core`, chuyển lên **Đợt 2.5 trước Đợt 3**): slot `SkinOptions`/`SkinToys`, `skinPrefs`, nối `sfx.ts` + `execute.ts` cho `SoundKit` v3/ZzFX, bỏ inline style `ChoiceCard.tsx`, WebAudio ambience mixer, `fxTier.ts` auto-lite, `qa:pixel-grid` — các làn skin Đợt 3/4 chỉ sửa `src/skins/<id>/**`. <!-- peer-R1 --> |

## 2. Bất biến mới (vi phạm = CHẶN)
| Mã | Bất biến | Cách kiểm |
|---|---|---|
| INV-SK-17 | Ảnh minh hoạ tiền cảnh (`[data-art="fg"]`: nhân vật, mèo, đồ trên bàn, NPC, quái) **không bao giờ** giao bbox với `[data-ui="choice|passage|input"]` hay nội dung chữ câu hỏi; nền cảnh toàn màn (`[data-art="backdrop"]`, `z-index: 0` dưới nền đặc `--color-surface`/`--color-reading-bg`) và kẹp góc nhỏ (`[data-art="clip"]` ≤ 32px ở mép ngoài chữ) được tách nhãn riêng để không báo giả <!-- peer-R1 --> | `qa:calm-zone` mở rộng: đo bbox `[data-art="fg"]` không giao `[data-ui="choice|passage|input"], [data-question-body]` và 0 `[data-art]` nằm trong Calm Zone <!-- peer-R1 --> |
| INV-SK-18 | 0 animated AVIF/GIF/video trong `/vault/skins/**` | `verify_skins_pack.py --v3` |
| INV-SK-19 | File `personal: true` không vào git, không vào CREDITS công khai, không có trong video Taste Gate | verify + `git ls-files` grep `-rieng` = 0 |
| INV-SK-20 | Mỗi skin chỉ dùng asset của **1 bộ phong cách** (Pixel: Ninja Adventure; Lofi: 1 ảnh mẹ + model sheet; Paper: scan thật cùng 1 nguồn sáng) | reviewer + `check_palette.py` (Pixel) |
| INV-SK-21 | Thứ thay đổi theo giờ/thời tiết/mùa chỉ đổi **khi vào màn mới**, không bao giờ giữa câu hỏi | e2e: giả lập đổi giờ giữa phiên → DOM vùng chơi không đổi |
| INV-SK-22 | `examLock` (`X1 Mock Test` / `?mode=exam`) giữ nguyên hợp đồng `AtmosphereProvider` + `INV-SK-13` (**0 phản hồi đúng/sai, 0 hit-flash, 0 BGM trong lúc thi**); trận Boss Pixel sống (HP + hit-flash + nhạc boss) gắn ở `N1 Error Boss` / 4 Mốc Band / chế độ `Ngược`, còn `X1` chỉ diễn cảnh Boss ở `ModeIntro` và `ResultView` sau khi nộp <!-- peer-R1 --> | e2e `exam-and-planner.spec.ts` mở rộng <!-- peer-R1 --> |

## 3. Bẫy mới
| Mã | Bẫy | Cách tránh |
|---|---|---|
| BA-SK-26 | Ảnh AI nhân vật Lofi mỗi khung một khác | model sheet trước, sinh có ảnh tham chiếu |
| BA-SK-27 | Ảnh AI có chữ giả (biển hiệu hẻm, gáy sách, poster) | prompt "no text"; hậu kỳ xoá |
| BA-SK-28 | Ảnh alpha sát mép → bóng/quầng bị cắt | viền trong suốt ≥ 2px, script kiểm |
| BA-SK-29 | Tile giấy lộ đường nối | `bake_paper.py` làm liền mạch + kiểm 3×3 |
| BA-SK-30 | Thớ giấy làm giảm tương phản chữ | độ lệch sáng tile ≤ 6%; `qa:contrast` đo trên màu trung bình tile |
| BA-SK-31 | Giải mã nhiều AVIF cùng lúc → long task iPhone | tối đa 2 `decode()` song song, theo thứ tự hiển thị |
| BA-SK-32 | iOS Safari `HTMLAudioElement.volume` read-only `1.0` + thẻ `<audio>` thứ 2/3 tự cướp/dừng luồng cũ (mixer Lofi 5 lớp không chỉnh được thanh trượt nếu dùng `<audio>`) | BGM giữ 1 `<audio>` stream; ≤ 3 lớp ambience đang bật phát qua `AudioBufferSourceNode` + `GainNode` từ loop ngắn 15–22 s (`≤ 6 MB` PCM, giải phóng khi đổi skin — `08` §4) <!-- peer-R1 --> |
| BA-SK-33 | Đổi trạng thái giờ giữa phiên làm nhảy cảnh | INV-SK-21 |
| BA-SK-34 | Nhạc riêng của Bang có lời làm mất tập trung khi đọc | Calm Zone duck −12 dB + tuỳ chọn "Tắt nhạc khi đọc" |
| BA-SK-35 | Tải hàng loạt từ trang cần đăng nhập làm script treo | bảng nguồn tách cột "Tự / Bang" |
| BA-SK-36 | Canvas map Pixel vẽ lại liên tục khi rảnh → đỏ `skin-perf` | ngủ sau 4 s không thao tác |
| BA-SK-37 | Gỡ Phonk sót nhánh `Record<AtmosphereId,…>` hoặc sót `vite.config.ts` → `tsc`/build đỏ | làm theo danh sách `03-GO-PHONK` §2 (gồm `vite.config.ts`), kiểm `rg -i phonk src scripts public e2e vite.config.ts index.html` <!-- peer-R1 --> |
| BA-SK-42 | Safari nhoè `image-rendering: pixelated` trên `background-image`, `background-repeat`, và dưới cha `position: fixed` (WebKit 289023, 271774, 230222) | sprite pixel chỉ là `<img data-pixel>`/`<canvas>`; grep `skin.css` pixel không có `background-image:url(` cho sprite (`14` §3) |
| BA-SK-43 | Chữ trên thẻ xoay/scale lẻ khó đọc ở pixel (ý kiến người chơi Balatro) | thẻ đang chứa câu hỏi/đáp án dài: xoay ≤ ±2°, không idle (`13` §1) |
| BA-SK-44 | Tái dùng asset date-planner kéo theo đồ riêng tư/Sanrio (`card-*-pink.png`), đường dẫn cá nhân trong `SOURCES.json`, hoặc file `.ogg` trong `v5/sfx/` làm câm iPhone | chỉ chép theo danh sách trắng tên file cụ thể `15` §1 + lọc sạch ghi chú cá nhân khi sang `SOURCES-v3.json`; mọi `.ogg` chỉ làm đầu vào thô cho `build_sfx_v3.py` xuất `.m4a` (`0` file `.ogg` trong bản ship) <!-- peer-R1 --> |
| BA-SK-45 | Safari giới hạn 8–16 WebGL context toàn máy & thu hồi GPU ngay khi ẩn tab / bật Low Power Mode (`StageSwirl.tsx` gây `webglcontextlost` hoặc tốn pin khi mở/đóng SkinPicker nhiều lần) | gắn `webglcontextlost`/`restored`, `powerPreference: 'low-power'`, gọi `WEBGL_lose_context.loseContext()` + `canvas.width = 0` khi unmount; tự rơi về ảnh tĩnh PNG 6 bậc khi `fxTier !== 'full'` hoặc mất WebGL <!-- peer-R1 --> |
| BA-SK-46 | Luật "HD-pixel" xung đột nếu `qa:pixel-grid` đo `getBoundingClientRect()` (bị lẻ bởi tilt/scale mượt hoặc chiều cao chữ dòng gập ở 430px) | `qa:pixel-grid` chỉ kiểm: (1) `[data-pixel]` có `offsetWidth`/`offsetHeight` là bội nguyên `--px` (hoặc `naturalWidth × k`) + `imageRendering === 'pixelated'`; (2) `[data-ui]` của Pixel có `borderWidth` bội `--px` và `borderRadius === '0px'`; (3) `body` không `pixelated` <!-- peer-R1 --> |
| BA-SK-47 | `ChoiceCard.tsx` gắn inline `style` (`backgroundColor`, `borderColor`) thắng `skin.css` làm gãy `qa:skin-parity`; `execute.ts`/`sfx.ts` hiện ép mọi cue về 12 tên cũ & bỏ `variantId`/`zzfx`; `e2e/motion.spec.ts` bắt lỗi cả `steps()` vô hạn, nhún onboarding 0–2 s và thuộc tính `rotate/scale/translate` của Tailwind v4 | xử lý dứt điểm ở `r-v3-core` (Đợt 2.5): chuyển style idle của `ChoiceCard` sang class CSS, nối `SoundKit` v3 + ZzFX vào `sfx.ts`/`execute.ts`, tắt nhún onboarding + reset `transform/rotate/scale/translate/animation: none !important` khi `reduced-motion` <!-- peer-R1 --> |

## 4. Cổng v3
| Cổng | Khi | Lệnh / ngưỡng |
|---|---|---|
| **GS-GO** (mới) | sau gỡ Phonk | `rg -i phonk src scripts public e2e` chỉ còn di trú + test; `tsc = 0`; vitest xanh; `qa:*` = 0; e2e xanh; precache ghi số mới |
| **GA-ART** (mới, không chặn) | sau khi có tờ giấy Paper dựng thật + phòng Lofi ảnh mẹ + model sheet + 1 vùng Pixel động | `bao-cao/GA-ART.html`; lead ghi "Lead CHỌN …" và đi tiếp; Bang góp ý lúc nào sửa vòng 2 |
| **GS1-v3** | sau khi tải + nướng | `python -I D:\English-assets\skins\_scripts\verify_skins_pack.py --v3` exit 0 + contact sheet v3 |
| **TG-v3-<skin>** | sau sandbox v3 | rubric `10-TASTE-GATE` §3, **ngưỡng ≥ 9.0** cả 2 reviewer mù khác model, 0 slop; thêm câu bắt buộc: Paper "đặt cạnh ảnh chụp tờ giấy thật trên bàn — nhận ra giấy thật trong 3 giây?"; Lofi "đặt cạnh Lofi Girl / Coffee Talk — đẹp ngang và khác rõ?"; Pixel "đặt cạnh Stardew / Sea of Stars — cùng đẳng cấp hoàn thiện?" ("Không" → trượt). Video 60 fps có tiếng thật |
| GS5 / GS6 | như cũ | + `08-HIEU-NANG` §6 |
| GS7 | như cũ | **≥ 9.3** mỗi skin trên app thật + checklist iPhone (`10-TASTE-GATE` §5 bỏ mục Phonk, thêm: "Paper nhìn có giống giấy thật không?", "Lofi đổi giờ/thời tiết có mượt không?", "Pixel map động có mượt, có nóng máy không?") |

## 5. Anti-pattern mới
- **AP-14** Hiệu ứng "đẹp" làm bằng CSS live đắt (blur, drop-shadow, blend) thay vì nướng sẵn.
- **AP-15** Ảnh minh hoạ trong vùng học.
- **AP-16** Ghép asset nhiều tay vẽ trên 1 màn.
- **AP-17** Âm DSP "giả foley" khi đã có mẫu thật.
- **AP-18** "Max" = nhiều hiệu ứng hơn. Max ở đây = **thật hơn, chi tiết hơn, hoàn thiện hơn**; số sự kiện đồng thời vẫn ≤ 3 kênh (luật Tiết chế).
