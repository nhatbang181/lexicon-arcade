# PROMPT BÀN GIAO ANTIGRAVITY — Skin Remaster v3 (3 skin, mức MAX) · 29.11.2026

> **LƯU TRỮ — KHÔNG DÙNG.** Bang chốt 29/11: Claude tự thực thi, không giao Antigravity → xem `DIEU-PHOI-CLAUDE.md`.

> **Cách dùng:** mở Antigravity trong workspace `D:\English`, dán **nguyên khối** trong ô dưới (bắt đầu bằng `/dieu-phoi`).
> Lý do bàn giao: skill `dieu-phoi` có luật quota cứng — Claude Code chỉ lo tầng `.md` + kiểm chéo; Antigravity gánh thực thi code (Neon medium/high) + test/build/review.

```text
/dieu-phoi Hoàn thiện Skin Remaster v3 cho D:\English (Lexicon Arcade V3, IELTS 6.0→8.0): 3 skin standard (Phòng thi giấy — giấy thật), lofi (Góc học mưa — phòng trọ Sài Gòn mưa đêm), pixel (Hành trình Pixel — Ninja Adventure), mức MAX về chất lượng; gỡ hẳn skin phonk. Chế độ chạy: Bang chốt "cứ làm all xong rồi chấm sau" + "chạy luôn" — không dừng chờ ký giữa các đợt (GA-ART không chặn), chỉ dừng khi cần Bang tải tay (BANG-TAI-TAY.md) hoặc phải xoá dữ liệu.

NGUỒN SỰ THẬT (đọc 00 trước): D:\English\docs\skin-remaster-29.11.2026\00-DOC-TRUOC.md → 10-PLAN-THUC-THI.md (plan Đợt 0→5, ranh giới file, cổng) → 09-LUAT-BAY-CONG-V3.md (D-SK-12..16, INV-SK-17..22, BA-SK-26..41, cổng GS-GO/GA-ART/GS1-v3/TG-v3 ≥ 9.0/GS7 ≥ 9.3) → 03..08, 11, 12 theo task. Thứ tự khi mâu thuẫn: DECISIONS.md > docs/skin-remaster-29.11.2026 (peer/LEAD-*-DOI-CHIEU.md thắng <!-- peer-R* -->) > docs/skin-studio/00..11 > AGENTS.md > code.
Copy UI bắt buộc theo skill ielts-vn-copy (C:\Users\nhatb\.gemini\config\skills\ielts-vn-copy\SKILL.md + references\glossary.md).

GÓI NGỮ CẢNH: sau T0.4, mọi worker nhận gói nguyên văn từ `node docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs <TASK> <builder|reviewer|fixer>`; không tự tóm tắt luật.

FLOW (tuần tự giữa các đợt, song song trong đợt như 10-PLAN):
Nhạc trưởng: Gemini 4 Carbon (High) – chia việc, giữ cổng, gộp
Đợt 0 (SK-A) nền móng
  r-gs4-fix     T0.1–T0.2 sửa 4 lỗi CHẶN REVIEW-GS4 + merge   → Neon high
  r-go-phonk    T0.3 gỡ Phonk (28 file, di trú phonk→lofi)     → Neon high
  r-goi-ngu-canh T0.4 cập nhật goi-ngu-canh-skin.mjs           → Neon medium
  r-perf-tools  T0.5 port perf-fps/anim-audit/profile-idle     → Neon medium
  rv-gs-go      cổng GS-GO + GS4 121/121                       → Claude Sonnet, high
Đợt 1 (D:\English-assets\skins, song song Đợt 0)
  r-v3-tai      T1.1–T1.2 nguồn + tải tự động + BANG-TAI-TAY   → Neon medium (+ Flash cho mở trang)
  r-v3-sfx      T1.5–T1.7 build_sfx_v3 / BGM / ambience / verify → Neon high
  rv-gs1-am     lead nghe kiểm SFX-NGHE-KIEM.md               → Carbon high
Đợt 2 (art + nướng, song song Đợt 0/1)
  r-v3-paper-art T2.1–T2.2                                     → Neon high
  r-v3-lofi-art  T2.3 + T2.5 (Lofi)                            → Neon high + image tool
  r-v3-pixel-art T2.4 + T2.5 (Pixel)                           → Neon high
  GA-ART (lead ghi chọn, không chặn) → rv-gs1-v3 verify_skins_pack --v3 → Carbon high
Đợt 3 (SK-T, tuần tự Paper → Lofi → Pixel; Playwright 1 worktree/lần)
  r-v3-tg-<skin>        sandbox + quay 60fps có tiếng          → Neon high
  rv-v3-tg-<skin>-A/B   2 reviewer mù khác model, ≥ 9.0, 0 slop → Claude Opus high + Gemini Hydrogen high
Đợt 4A (Paper SK-A ∥ Lofi SK-B) → rv-gs5 ; Đợt 4B (Pixel) → rv-gs6
  r-v3-s5-standard / r-v3-s5-lofi / r-v3-s6-pixel             → Neon high
  rv-gs5 / rv-gs6                                              → Claude Sonnet high
Đợt 5 polish + GS7 (2 reviewer mù ≥ 9.3 trên app thật) + dọn worktree (cmd /c rmdir node_modules TRƯỚC git worktree remove) + bàn giao
Song song tối đa: 2 làn nặng (server/browser) + 1 làn nhẹ | Token: nhiều

4 BẪY SỐNG CÒN: (1) junction node_modules; (2) precache ≤ 1.500 KiB — mọi asset v3 ở R2 /vault/skins/**, nạp lười; (3) RAM 16 GB — không chạy Playwright 2 worktree cùng lúc; (4) game/feature không import src/skins/** (qa:skin-contract = 0, qa:juice = 0), Calm Zone 0 animation, reduced-motion transform:none.

BÁO CÁO CUỐI: bảng task | model | cổng | kết quả; ảnh/video 3 skin (7 khổ); bao-cao/IPHONE-CHECK.md cho Bang; lệnh rclone sync (07-ASSET-V3 §1); ghi rõ phần chưa kiểm.
```
