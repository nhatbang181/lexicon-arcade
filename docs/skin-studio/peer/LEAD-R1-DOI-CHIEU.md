# LEAD-R1 · Đối chiếu bản sửa của peer Antigravity (Gemini 4 Carbon High) với code thật

> Lead Claude Opus 5.5 · 28/11/2026. Peer sửa ~324 dòng ở 11 file (dấu `<!-- peer-R1 -->`). Lead kiểm từng khẳng định quan trọng bằng code/nguồn gốc trước khi nhận.

## 1. Khẳng định của peer — kiểm chứng
| Khẳng định | Kiểm bằng | Kết quả |
|---|---|---|
| Đổi `AtmosphereId` gãy `tsc` (Record ở bgmEngine/types…) | `grep "Record<AtmosphereId"` → `bgmEngine.ts:78,108`, `types.ts:62` | **Đúng** → nhận `s0-pre` + mở quyền file |
| `vite.config.ts` precache `**/*.{js,css,…,woff2}` | `vite.config.ts:118` | **Đúng** → nhận runtime cache `lexicon-skin-*`, font trên R2 |
| `size-budget.mjs` cấm `'pixelated'` trong entry CSS | `size-budget.mjs:66` | **Đúng** → nhận lazy `pixel/skin.css` |
| `fold.mjs` `cardTop ≤ 80px` | `fold.mjs:19` | **Đúng** → nhận Lofi lồng cảnh vào HUD 56px |
| `motion.spec.ts` bắt mọi `transform ≠ none` khi reduced-motion | `e2e/motion.spec.ts:46` | **Đúng** → nhận reset transform tĩnh |
| `contrast.mjs` kiểm viền ≥ 3.0 trên mọi surface | `contrast.mjs:69` | **Đúng** → nhận tách `--color-border-subtle` |
| Game còn gọi `emit(`, `clearFxCanvas(` | grep: 30 + 4 lời gọi | **Đúng** → nhận mở rộng `qa:juice` (`playFoley/sfxEngine.play` trong game = 0, giữ trong regex cho an toàn) |
| `e2e/juice.spec.ts` spy `sfxEngine.play` | `juice.spec.ts:127-131` | **Đúng** → nhận "execute đi qua sfxEngine" |
| Playwright `recordVideo` không có tiếng | tài liệu Playwright | **Đúng** → nhận MediaRecorder + ffmpeg |
| **Ark/Fusion Pixel 12px chỉ 1/256 glyph Việt** | lead đọc `raw.githubusercontent.com/TakWolf/{ark,fusion}-pixel-font/master/docs/info-12px-proportional.md` (2026.11.10) | **SAI** — *Latin Extended Additional 256/256 (100%)*. Rủi ro thật: *Latin Ext-B 127/208* (Ơ/Ư) → kiểm `cmap` ở GS1. Đã khôi phục Ark Pixel làm font dialog chính, Handjet dự phòng |
| Pixel `--color-wrong #ff7788` ≥ 5.0:1 trên `surface-2` | lead tính WCAG | **SAI** — 4.45:1 (trượt) → đổi `#ff95a3` (5.44) |
| Paper `--color-text-faint #62666D` ≥ 5.1:1 trên bàn | lead tính WCAG | **Lệch** — 4.51:1 (sát ngưỡng) → đổi `#5A5E65` (5.09) |
| Các cặp còn lại (Phonk border 3.47, Lofi text/s2 9.58, Pixel faint 5.00, Pixel speaking 4.84…) | lead tính WCAG | Đạt ≥ ngưỡng (số peer ghi hơi cao hơn thực tế; `qa:contrast` ở GS0 là trọng tài cuối, gồm cả chip `mix16`) |

## 2. Ba bất đồng peer nêu — lead chốt
| # | Câu hỏi | Chốt | Lý do |
|---|---|---|---|
| 1 | H2b → H2c (Taste Gate trên route DEV trong repo) | **Nhận H2c** (46 > 42) | Route DEV loại khỏi build (mẫu X6 có sẵn); `skin.css` viết 1 lần ship luôn; cấu trúc DOM sandbox thành hợp đồng slot → parity đo được. Thêm làn SK-T, route đăng ký ở GS0 |
| 2 | Dialog Pixel: Handjet hay Unifont (sau khi loại Ark) | **Ark Pixel 12px** (tiền đề "loại Ark" sai) → Handjet 400–500 dự phòng → Unifont dự phòng cuối | Nguồn gốc 256/256; kiểm Ơ/Ư bằng `cmap` |
| 3 | Lofi tách `--color-scene-bg`, `--color-bg` sáng ấm | **Nhận** | Toán tương phản đúng: không thể vừa đạt chữ tối trên nền tối vừa trên sổ sáng với cùng `--color-text` |

## 3. Vòng 2?
Không cần: các bất đồng còn lại đã được lead đóng bằng bằng chứng (code + nguồn gốc + tính lại số). Theo luật skill, chỉ mở R2 khi còn bất đồng thực chất.
