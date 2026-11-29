# 17 · UI/UX, ASSET, ANIMATION, TỐI ƯU · phần MỚI so với plan cũ

> Nền giữ nguyên: `docs/audit-max/antigravity/11`–`14` (token, iPhone ưu tiên 1, hiệu ứng bậc E0–E3, hạ cấp tự động, lật thẻ an toàn WebKit, crop ảnh, ngân sách, PWA iOS). File này chỉ thêm phần cho các màn và tính năng mới.
> Tối ưu ở quy mô mới: `22-TOI-UU-MAX.md`.

## 1. `DESIGN.md` (NC-0, gốc repo, ≤ 200 dòng)
- Mục đích: một nguồn cho cả Antigravity, Claude Code và `impeccable`.
- Nội dung:
  - tinh thần "Focus Arcade pastel" (viền game, vùng chữ sạch);
  - token màu/chữ/khoảng cách/bo góc/bóng/thời gian (trỏ `src/design/tokens.css`);
  - quy tắc màn khung và màn học;
  - quy tắc Lexi;
  - quy tắc âm thanh (cue ngắn, pitch tăng theo combo, im lặng lúc nghe/viết);
  - danh sách cấm (chữ < 12 px, hơn 1 nút chính, animate layout…).
- Học **format** từ awesome-design-md. Không chép DESIGN.md của thương hiệu thật. Không lấy hình hay tên Sanrio/Hello Kitty; chỉ lấy cảm hứng "kawaii pastel".

## 2. Màn mới cần thiết kế (iPhone 390 trước)
| Màn | Điểm khó UI | Ghi chú |
|---|---|---|
| Error Boss (N1) | Boss là **mã lỗi của chính mình**, phải thân thiện, không xấu hổ | Hình Boss là icon Fluent + máu; câu sai hiện mờ, bản sửa rõ |
| Overview Forge (N2) | Kéo dữ liệu vào nhóm trên màn hẹp | Dùng chạm chọn + nút "vào nhóm", không kéo thả bắt buộc |
| Mổ đề | 5 nhãn nguyên nhân phải chọn ≤ 2 phút | Chip lớn 44 px, phím số 1–5 trên laptop |
| Luật sư (R1/R2) | Bôi bằng chứng trên iPhone | Chạm câu để chọn (đã có bản chạm từ plan cũ) |
| Dịch ngược (N3) | Diff màu 2 đoạn văn | Diff theo cụm, không theo ký tự; theme sáng/tối đều AA |
| Vườn input (N4) | Đọc/nghe dài | Vùng chữ sạch, Source Serif 18/1.7, không hiệu ứng |
| S1/S2/N5 | Ghi âm, sóng âm, transcript sửa được | Sóng theo RMS (rAF, không re-render React); nút ghi lớn ở vùng ngón cái |
| Nhập gói riêng / nhập kết quả đề ngoài | Form nhanh | ≤ 3 phút một đề, phím tắt |
| Band trajectory, Strand Ring, Tổng kết tuần | Biểu đồ nhỏ trên iPhone | Theo skill `dataviz`: màu theo token, có số, AA |

## 3. Asset mới
- Icon cho 6 mode mới + nhãn Mổ đề + mã lỗi (Fluent Emoji 3D, cùng bộ).
- Biểu đồ Task 1: SVG tự sinh từ dữ liệu OWID (không phải asset tải).
- Process/map: SVG tự vẽ theo token.

## 4. Animation
- Hạ Boss: E1 (máu giảm) + E3 (khi chết hẳn sau 3 bài).
- Mổ đề và Luật sư: **không có hiệu ứng ở vùng chữ**.
- Daily Paraphrase: lật ô kiểu Wordle (dùng mẫu lật thẻ an toàn WebKit của plan cũ).
- Speaking: im lặng khi ghi âm; phản hồi sau khi dừng.

## 5. Tối ưu (mới) · viết lại 29/11 theo `22` + D-MAX-01/03/10/11
| Tài nguyên | Ngân sách | Cách giữ |
|---|---|---|
| ~~Model ASR / wav2vec2 trong trình duyệt~~ | 0 | **Bỏ** (D-MAX-03). Speaking = VAD RMS `< 15 KB` + chia sẻ `.m4a` sang Gemini/Claude (`plan-tong-max/02`) |
| ~~Harper WASM~~ | 0 | **Bỏ** khỏi bundle (D-MAX-10). Kiểm lỗi bề mặt: `src/core/text/surfaceLint.ts` `< 8 KB` gz, `< 1 ms`. Harper/ERRANT chỉ chạy offline trong pipeline dữ liệu |
| CSP | giữ `script-src 'self'`, `connect-src 'self'` | Không nới (D-MAX-10). `22` §6.2 huỷ |
| Dữ liệu v2 / vault | Không file nào > 150 KB gz ngoài chỉ mục; chỉ mục lexicon ≤ 150 KB gz | Chỉ mục cột + shard 250 mục + chi tiết lười, LRU 6 shard trong RAM (`22` §2; task OPT-3). Không bao giờ nạp cả kho |
| Audio | Không còn trần 400 MB (D-MAX-01) | Lõi `.mp3` 48 kbps mono; vault `.m4a` AAC-LC 48 kbps 24 kHz qua `/vault/*` (D-MAX-11). Nạp trước nguyên file 200 bằng `warmAudio` rồi SW cắt 206 từ cache (đã có). Tách cache lõi/vault (OPT-5) |
| Lưu trữ trên máy | ≤ 60% đĩa iPhone (quota WebKit) | `persist()` đã gọi khi standalone; cảnh báo ở 70% quota; thanh dung lượng theo tầng (OPT-8); không tự xoá gói riêng hay dữ liệu người học |
| Gói riêng `.lexpack` | Tuỳ Bang | Nhập theo luồng `Blob.slice`, lô 500 hàng, tiếp tục được, kiểm quota trước (OPT-1) |
- **CI:** `@lhci/cli` (mobile, 3 lần/URL) + `rollup-plugin-visualizer` + `size-budget` có ngưỡng shard; phiên dài và nhập gói 300 MB chạy theo lịch (`22` §10.2, OPT-7).
- **RUM cục bộ:** `web-vitals` ghi LCP/INP vào Dexie, đọc p75 (INP Safari có lúc cao bất thường). Cờ thoát sạch để phát hiện jetsam (OPT-2).
- **Luật khung hình đầu < 16 ms** và 4 mức hiệu năng `Tier 0–3` (D-MAX-08) thay "ba cấp thiết bị" ở `22` §1.3.
