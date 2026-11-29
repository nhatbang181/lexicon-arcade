# LEAD-R1 — Đối chiếu phản biện peer vòng 1 (Antigravity, 29/11/2026)

- Lần chạy 1: thoát mã 3 — peer bị chặn đọc file ngoài `D:\English` (lead trỏ sang `C:\Users\…`, `D:\English-wt`, `D:\Booking`). Sửa: chép ngữ cảnh vào `peer/ctx/`.
- Lần chạy 2: thoát mã 2 — **quá giờ 15 phút**, không kịp ghi `PEER-R1-REPLY.md`, nhưng đã sửa trực tiếp **~57 chỗ** gắn `<!-- peer-R1 -->` trong 14 file.
- Lead đọc toàn bộ 57 chỗ (`grep -rn "peer-R1"`) và kiểm khẳng định then chốt trên code thật:
  - `getStabilityVaultTier` có ở `src/core/srs/fsrsAdapter.ts:55` ✔ → bậc thành thạo (`13` §3) dùng được, không cần dữ liệu mới.
  - `detectInitialHardwareTier` + `deviceMemory` ở `src/design/fx/fxTier.ts:80-85` ✔ → auto-lite đặt ở đây, không ở `governor.ts`.
  - `ChoiceCard.tsx:128,138` có inline `style` ✔ → phải gỡ trong lõi.
  - `db.attempts` có ở `src/core/storage/db.ts:242,261` ✔ → "Tập hồ sơ" Paper đọc được (chỉ đọc).

| Peer sửa | Lead | Ghi chú |
|---|---|---|
| Gỡ Phonk thêm `vite.config.ts` (3 chỗ) + `AtmosphereBackdrop/Pill`, `ThemeAccentIcon`, `SettingsScreen` | **Nhận** | lead bỏ sót |
| Boss sống chuyển sang `N1 Error Boss` / Mốc Band / `Ngược`; `X1 Mock Test` giữ `examLock` (0 phản hồi, 0 BGM) | **Nhận** | chặt hơn INV-SK-13 bản lead |
| Mixer Lofi bằng WebAudio (iOS `volume` chỉ đọc), ≤ 6 MB PCM | **Nhận** | đưa vào lõi Đợt 2.5 |
| Vòng đời WebGL Safari (giới hạn context, `loseContext`, `low-power`) | **Nhận** | BA-SK-45 |
| `qa:pixel-grid` chỉ đo `[data-pixel]` + viền, không đo bbox bị tilt | **Nhận** | BA-SK-46, khớp HD-pixel |
| `motion.spec` bắt `steps()` vô hạn & nhún onboarding → tắt nhún khi reduced-motion/examLock/calm/`webdriver` | **Nhận** | |
| Tilt thẻ câu hỏi ≤ 2°, idle 0 trên thẻ câu hỏi ở cả 3 skin | **Nhận** | khớp L-01 |
| Lofi mobile chỉ hiện ≤ 3 đồ mở khoá; bỏ lớp bóng mưa trượt 20 s | **Nhận** | mát máy |
| Nguồn tải trực tiếp: Adobe Audition SFX (Foley/Weather/Ambience), BBC Sound Effects, 99Sounds Rain | **Nhận** | giảm phụ thuộc Bang tải tay |
| `licenses.mjs` không đụng (chỉ quét dependencies) — allowlist chỉ sửa trong `verify_skins_pack.py` | **Nhận** | sửa lời giải `16` #9 |
| Bỏ ảnh date-planner `*-pink`; `.ogg` chỉ làm đầu vào thô | **Nhận** | |
| **Lõi dùng chung lên Đợt 2.5 trước Đợt 3** (lead để 3.5 song song) | **Nhận** | Đợt 3 viết code thật → cần API lõi trước. Đã sửa `10`, `DIEU-PHOI-CLAUDE` |
| Đổi tên playlist "Ngủ gật chống" → "Tỉnh táo học sáng"; "Bùa hỗ trợ", "Sổ từ vựng" theo `ielts-vn-copy` | **Nhận** | |

**Bất đồng còn lại:** không có bất đồng thực chất → **không chạy vòng 2** (đúng luật skill brainstorm §7). Bang cũng đã chốt Claude thực thi, Antigravity không làm tiếp.
