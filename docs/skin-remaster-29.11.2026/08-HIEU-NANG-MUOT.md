# 08 · Hiệu năng — "đẹp mức max mà vẫn mượt"

> Bổ sung `docs/skin-studio/02-KIEN-TRUC` §11 và `08-LUAT` §5 (`skin-perf`). Phạm vi: **3 skin** `standard` · `lofi` · `pixel` (Phonk đã gỡ — `03-GO-PHONK.md`).
> Nguyên tắc gốc: **đắt thì nướng sẵn lúc build, rẻ thì chạy lúc dùng.**

## 1. Bảng "hiệu ứng → cách làm rẻ"
| Hiệu ứng muốn có | Cách đắt (cấm) | Cách v3 | Chi phí lúc chạy |
|---|---|---|---|
| Thớ giấy + ánh sáng (Paper) | `mix-blend-mode: multiply`, nhiều lớp blend | tile nướng sẵn màu + ảnh ánh phòng thi alpha + `radial-gradient` tĩnh | 0 |
| Bóng giấy thật (Paper) | `box-shadow` nhiều lớp lớn | ảnh 9-slice `border-image` trên `::before` | 0 (raster 1 lần) |
| Dấu nổi, nếp gấp (Paper) | SVG lighting filter | normal map → nướng sáng/tối thành ảnh | 0 |
| Nền mờ ngoài cửa sổ (Lofi) | `filter: blur`, `backdrop-filter` | ảnh đã mờ sẵn | 0 |
| Quầng đèn, bóng mưa trên tường (Lofi) | animate `box-shadow`/`filter` | ảnh alpha, đổi `opacity`/`transform` | composite |
| Mưa (Lofi) | video, CSS hạt toàn màn | 1 canvas cắt theo khung cửa, 30 fps, tự dừng | ≤ 160 rAF / 5 s |
| Parallax (Lofi desktop) | cuộn liên tục, gyro | `transform` theo con trỏ, lerp 30 fps, ngủ sau 3 s rảnh | ~0 khi rảnh |
| Nhân vật / mèo / phin động | GIF, video, Lottie | sprite atlas WebP `steps()` | composite |
| Map động (Pixel) | DOM tile, CSS anim từng tile | 1 canvas ×1 vẽ lại tile động 6 fps, ngủ sau 4 s rảnh | 0 khi rảnh |
| Ngày/đêm (Pixel) | lọc màu lúc chạy | 3 atlas palette nướng sẵn | 0 |
| Hạt (bụi chì, bụi sáng, hạt pixel) | DOM node mỗi hạt | **1 canvas FX dùng chung** (`fxCanvas` có sẵn), atlas, pool ≤ 24–40 hạt, rAF tự tắt khi hết hạt | chỉ khi có hạt |

## 2. Ngân sách tải (đề xuất `D-SK-13`, thay `07-ASSET-PIPELINE` §7)
| Skin | Ảnh first-load (trước khi tương tác) | Ảnh tải sau (idle) | SFX | Ambience/BGM | Font | JS skin gzip |
|---|---:|---:|---:|---:|---:|---:|
| Paper | ≤ 200 KB | ≤ 300 KB (đồ trên bàn, dấu 3 lớp, chứng nhận, máy quét) | ≤ 600 KB (3 bộ vật liệu bàn) | room tone tuỳ chọn, stream | ≤ 160 KB | ≤ 35 KB |
| Lofi | ≤ 420 KB (mobile ≤ 280 KB) | ≤ 900 KB (4 trạng thái giờ, 14 đồ, sprite) | ≤ 700 KB | 5 lớp ambience + 3 playlist, stream | ≤ 160 KB | ≤ 40 KB |
| Pixel | ≤ 320 KB | ≤ 300 KB (3 atlas ngày/đêm, quái, hero) | ≤ 200 KB | 6 bài vùng + boss, stream | ≤ 160 KB | ≤ 35 KB |
- **Precache PWA: không đổi trần** — 0 byte asset v3 vào `dist/`; mọi thứ ở R2 `/vault/skins/**`, Workbox runtime cache `lexicon-skin-assets` / `lexicon-skin-fonts`. `size-budget --strict-leaks` ≤ 1.500 KiB (gỡ Phonk sẽ nhả thêm chỗ — ghi số mới).
- Ảnh "tải sau" chỉ tải khi cần thật: trạng thái giờ kế tiếp, đồ đã mở khoá, màn đang mở.
- Khi quota đầy: `clearAtmosphereCache()` xoá asset skin không dùng trước, rồi trạng thái giờ/mùa không dùng.

## 3. Kỹ thuật tải ảnh (bắt buộc)
- `<picture>` AVIF + WebP + `srcset`/`sizes`; ảnh đầu màn `loading="eager" fetchpriority="high"` (1 ảnh/màn), còn lại `lazy`.
- `img.decode()` xong mới hiện (fade 120 ms); tối đa 2 `decode()` song song (BA-SK-31).
- Ảnh nền đầu tiên có bản 24² inline base64 trong manifest skin → hiện ngay, ảnh thật mượt dần lên.
- `content-visibility: auto` cho danh sách dài; `contain: layout paint` cho lớp trang trí.
- Không `background-attachment: fixed`.

## 4. Âm thanh
- Sprite SFX giải mã khi chọn skin (idle); synth/ZzFX dự phòng trong lúc chờ.
- BGM stream qua `bgmEngine` (2 đường PC vs iOS 1 `<audio>` thuần — BA-SK-01); tải bài kế khi bài hiện tại còn 20 s.
- **Lofi mixer 5 lớp trên iOS Safari (sửa bẫy `el.volume` read-only `1.0` & `<audio>` cướp luồng):** không phát nhiều thẻ `<audio>` cho ambience trên iOS; tối đa **3 lớp ambience đang bật** giải mã từ vòng lặp mono ngắn 15–22 s (24 kHz `.m4a`) vào `AudioContext` dùng chung (`AudioBufferSourceNode` + `GainNode` riêng từng lớp, tổng PCM ≤ 6 MB, giải phóng khi đổi skin; lớp thứ 4–5 thay lớp có thanh trượt nhỏ nhất) để 5 thanh trượt chỉnh âm lượng thật trên iPhone. <!-- peer-R1 -->

**Bảng loudness chốt (mọi skin):**
| Loại | Mức | Ghi chú |
|---|---|---|
| SFX sprite | −22 LUFS, peak ≤ −1 dBTP | cue `answer.*` đỉnh ~−12 dBFS, tương tác nền −22…−18 dBFS |
| BGM / nhạc riêng | −24 LUFS | thấp hơn SFX ~18 dB lúc phát (gain runtime) |
| Ambience (mưa, quạt, hẻm, room tone) | −28 LUFS | Lofi; Paper room tone −28, tiếng ho/ghế xa −34 |
| Ducking khoảnh khắc lớn | BGM −40%, hồi 400 ms | `13` §4 |
| Calm Zone ("vào hầm") | BGM −12 dB | giữ v2 |

## 5. Vòng lặp chạy liên tục khi rảnh (giữ `skin-perf`)
| Skin | Được chạy khi rảnh | Ngưỡng Hub rảnh 10 s (rAF trong 5 s cuối) |
|---|---|---|
| Paper | không gì | 0 |
| Lofi | mưa canvas 30 fps + ≤ 3 sprite `steps()` (nhân vật thở, phin, mèo thở) | ≤ 160 |
| Pixel | ▼ nhấp 2 Hz + con trỏ nhún (CSS `steps`); map ngủ sau 4 s | 0 |
Mọi vòng lặp dừng khi `document.hidden`, ngoài viewport, Calm Zone, `juiceLevel ≠ full`, Governor hạ `fxTier`.

## 6. Cổng đo mới (thêm vào `skin-perf` và GS5/GS6)
| Đo | Cách | Ngưỡng |
|---|---|---|
| Đổi skin → Hub dùng được (cache ấm) | Playwright, từ chạm "Chọn" tới ảnh nền đầu `decode()` xong | ≤ 600 ms |
| Đổi skin lần đầu (cache lạnh, giả lập 4G 9 Mbps / 170 ms RTT) | như trên | ≤ 2.5 s; UI chạm được ≤ 1 s |
| Khung > 33 ms khi dấu THUNK / mở khoá đồ / chuyển cảnh pixel | rAF sampling | ≤ 5% |
| Long task khi giải mã atlas | PerformanceObserver | 0 task > 150 ms |
| Heap sau 20 câu | CDP | ≤ 5 MB |
| Bộ nhớ ảnh + canvas giải mã của skin | `AssetRegistry` DEV-only (đặt ở `src/design/atmosphere/` hoặc `slots/`, tránh vi phạm `INV-SK-02` trong `src/skins/*.ts`) cộng `naturalWidth×naturalHeight×4` mọi ảnh/atlas đang giữ **+ `canvas.width×canvas.height×4` mọi `<canvas>` của skin** → `window.__skinImageBytes` cho Playwright đọc; khi dỡ ảnh giờ/đồ phải gán `img.src = ''`, khi unmount `<canvas>` phải gán `canvas.width = 0; canvas.height = 0` để tránh rò compositor/Jetsam WebKit <!-- peer-R1 --> | ≤ 48 MB |

**Hai thước đo, hai ngưỡng (không trộn):**
| Công cụ | Đo gì | Ngưỡng long task | Ngưỡng khung |
|---|---|---|---|
| `e2e/skin-perf.spec.ts` (giữ) | **cả phiên** 20 câu, CPU ×4 | 0 task > 150 ms, ≤ 1 task 100–150 ms khi trả lời | `over33Pct ≤ 5%` (riêng T0.1 sửa V1 phải ≤ 4.5% để có biên an toàn) |
| `qa:perf-fps` (mới, port date-planner) | **đoạn hiệu ứng** (chọn ×10, combo 5/10, kết quả, đổi giờ Lofi, map Pixel) | 0 task > 50 ms | FPS ≥ 55, p95 ≤ 24 ms |
| Pin/nhiệt Lofi (iPhone thật, GS7) | Hub để yên 5 phút | không ấm rõ (checklist iPhone mục 5) |
- Chạy đủ 3 skin; Lofi chạy cả trạng thái đêm + ngày. Không bao giờ 2 worktree chạy Playwright cùng lúc (RAM 16 GB).
