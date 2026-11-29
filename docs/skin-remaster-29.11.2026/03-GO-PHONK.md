# 03 · GỠ SKIN PHONK (Bang chốt 29/11/2026)

> Bang: *"thôi bỏ cái phonk đi, giữ lại mấy cái kia, nâng cấp mấy cái kia lên level max về mọi thứ trong chất lượng"*.
> Bản thiết kế Phonk v3 "Montagem Chrome" + 4 ảnh tham chiếu được **lưu trữ** ở `luu-tru-phonk/` (không xoá) phòng khi Bang muốn bật lại sau.

## 1. Quyết định
- Skin còn lại: **`standard` (Phòng thi giấy) · `lofi` (Góc học mưa) · `pixel` (Hành trình Pixel)** — 3 skin, đều nâng lên mức tối đa (`04..06`).
- Pref cũ `phonk` → di trú sang **`lofi`** (gần nhất về cảm giác học đêm, nền tối ấm). Ghi test di trú như `ocean/brainwave → lofi` ở GS0.
- **Beat Clock giữ lại** (thuần, đã có test, nhỏ): chuyển vai trò sang **Pixel tuỳ chọn** — jingle combo/coin rơi đúng nhịp chiptune (`06-PIXEL-V3` §6). Không còn cowbell/808 synth của Phonk.
- Ngân sách precache được nhả: bỏ `phonk/skin.css` + token Phonk khỏi đường tải → dư thêm chỗ cho 3 skin còn lại.

## 2. Danh sách file có chữ `phonk` trên `master` @ `ffc0346` (28 file, 100 chỗ — đo bằng tìm kiếm 29/11)
| Nhóm | File | Việc |
|---|---|---|
| Hợp đồng skin | `src/skins/_contract/types.ts` (2), `registry.ts` (6), `validate.test.ts` (5) | bỏ `'phonk'` khỏi `SkinId`, bỏ mục registry; sửa test |
| Mã skin | `src/skins/phonk/skin.css`, `src/skins/phonk/sandbox/**` | **xoá khỏi repo** (`git rm`; lịch sử git còn giữ) — trên `SK-T` cũng xoá sau khi merge |
| Không gian cũ | `src/design/atmosphere/types.ts` (10), `AmbientCanvas.tsx` (3), `AtmosphereBackdrop.tsx`, `AtmospherePill.tsx`, `ThemeAccentIcon.tsx`, `AtmosphereDrawer.tsx` (1), `atmosphere.test.tsx` (15), `src/app/providers/AtmosphereProvider.tsx` (7), `src/features/settings/SettingsScreen.tsx` | bỏ id `phonk` khỏi `ATMOSPHERE_IDS`/`PRESETS`/mọi `Record<AtmosphereId,…>`; thêm di trú `phonk → lofi` <!-- peer-R1 --> |
| Shell | `src/design/shell/SkinPicker.tsx` (2), `shell.test.tsx` (5) | 3 thẻ skin; sửa test |
| Âm thanh | `src/core/audio/bgmEngine.ts` (10), `bgmEngine.test.ts` (3), `sfx.ts` (1), `sfx.test.ts` (3), `sfxBank.test.ts` (2), `beatClock.test.ts` (1) | bỏ playlist/synth Phonk; `beatClock.test.ts` đổi dữ liệu mẫu sang beat-grid chiptune |
| Hiệu ứng | `src/design/fx/emit.ts` (1), `fxTier.test.ts` (1), `src/design/juice/resolve.test.ts` (1) | bỏ nhánh palette Phonk |
| Token | `src/design/tokens.css` (3) | xoá khối `:root[data-atmosphere="phonk"]` |
| Route & Build | `src/app/routes.tsx` (1), **`vite.config.ts` (3 chỗ: `LAZY_CHUNK_GLOBS`, `manualChunks`, regex `lexicon-chunks`)** | sandbox DEV, chunk skin và Workbox chỉ còn 3 skin (`standard\|lofi\|pixel`) <!-- peer-R1 --> |
| Boot | `public/theme-boot.js` (2) | bỏ id + `bgMap` Phonk; id lạ → `standard` |
| QA | `scripts/qa/contrast.mjs` (3), `skin-contract.mjs` (1), `skin-parity.mjs` (1), `e2e/skin-perf.spec.ts` (2) | danh sách mặc định `dark,light,exam,standard,lofi,pixel` |

**Kiểm xong:** `rg -i phonk src scripts public e2e vite.config.ts index.html` chỉ còn chỗ di trú pref + test di trú; `tsc = 0`; `vitest` xanh; `qa:*` = 0; e2e xanh; precache giảm so với 1.446,65 KiB (ghi số mới). <!-- peer-R1 -->

## 3. Tài liệu & asset
- `docs/skin-studio/04-SKIN-PHONK.md`, `goi/r-tg-phonk-*`: thêm dòng đầu `> ĐÃ GỠ 29/11/2026 — xem docs/skin-remaster-29.11.2026/03-GO-PHONK.md` (không xoá).
- `DECISIONS.md`: thêm `D-SK-12` (bảng `09` §1).
- Skill `ielts-vn-copy` (`C:\Users\nhatb\.gemini\config\skills\ielts-vn-copy\SKILL.md` + `references\glossary.md`): bảng "Giọng riêng cho 4 Skin" → 3 skin (xoá cột Phonk). Việc này sửa file ngoài repo → làm cùng Đợt 0, ghi 1 dòng vào báo cáo.
- `D:\English-assets\skins\phonk\` → chuyển nguyên thư mục sang `D:\English-assets\skins\_luu-tru\phonk\`; bỏ khỏi `manifest.json` + `CREDITS.md`; `rclone sync` sẽ tự xoá bản trên R2 (đúng ý — app không còn dùng).
- Worktree `SK-T`: commit Phonk Vòng 2 (`ce8cbc4`) **không merge cả commit**; chỉ lấy phần Paper bằng `git -C D:\English checkout ce8cbc4 -- src/skins/standard docs/skin-studio/bao-cao/taste/standard scripts/taste/record-sandbox.mjs` trên nhánh tích hợp (gỡ cờ `--skin phonk` khỏi script).
