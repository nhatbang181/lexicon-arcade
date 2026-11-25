# 01 · TRẠNG THÁI HIỆN TẠI (cập nhật 25/11/2026)

> Đầu mỗi phiên, điều phối **phải tự đối chiếu lại** bằng các lệnh ở §5 trước khi tin file này.
> File `docs/audit-max/DIEU-PHOI-TRANG-THAI.md` cũ trỏ về đây. Mọi cập nhật tiến độ ghi vào **file này** (§6 nhật ký).

## 1. Tổng quan

| Hạng mục | Trạng thái |
|---|---|
| Đợt 1 (T1-A, T1-B, T1-C) | **XONG ✅ (G0 ĐẠT).** Đã merge `master`, đã push |
| Đợt 2 (T2-A, T2-B, T2-C, FX-0/FX-2) | **XONG ✅ (M-Đ2 ĐẠT, tag `milestone-dot-2`).** Đều qua review khác model/khác hãng và merge `master` |
| Đợt 3 (T3-A, T3-B, T3-C) | **XONG ✅ (M-Đ3 ĐẠT, tag `milestone-dot-3`).** T3-B ✅ (`validate:data` exit 0, audio 86,91 MB), T3-A ✅ (G1 + G2: 8.80 & 8.88), T3-C ✅ (8.90 & 8.70, 70/70 `audit-ui` 0/0/0) |
| Cổng G3 (`T4-A` Chặng 1: V1 + Recap V1 + 4 màn mẫu) | **XONG ✅ (`audit-max-G3`, commit `88bc15a` trên `origin/master`).** 2 reviewer độc lập ĐẠT (`rv-g3-a` 9.03/10, chấm mù +3.46 & `rv-g3-b` 9.07/10, chấm mù +4.82; 42/42 `audit-ui` 0/0/0; 616/616 vitest; 7/7 `e2e/juice` V1) |
| CI & Production | Run `45586621890` (`88bc15a`): `verify` ✅, `audit-ui` ✅, `deploy` ✅. Production: https://nhatbang181.github.io/lexicon-arcade/ (`<title>Lexicon Arcade V3 · Lộ trình IELTS 8.0</title>`). `master` local đang **ahead `origin/master` các commit docs kiểm định Pha 2** (chưa push theo lệnh Pha 2) |
| Kiểm định tài liệu & gói ngữ cảnh (Pha 1–2) | **XONG ✅ (`18-KIEM-DINH-TAI-LIEU.md`).** Đã vá gói ngữ cảnh, port reviewer (`+40/+70` + `PW_PREVIEW_PORT`), `prompt-fixer.txt`, phân quyền `e2e/juice-*.spec.ts`, rào chống lộ điểm trên `swarm` board, rào cô lập `docs/nang-cap-max/**`, đồng bộ 2 bản skill `dieu-phoi` |
| Đợt 4 còn lại → Cổng G4 → Đợt PB | **ĐANG CHẠY ĐỢT 4:** (1) Nối dứt điểm `T4-B` (L1, L2 — đang dở 7 file code) → (2) `T4-A` Chặng 2 (V2, V3, R1, R2) song song → (3) `T4-C` Chặng 1 (W1, W2 juice) → (4) sau khi 9 game đạt E0–E1 và `T4-A`/`T4-B` đã merge: `T4-C` Chặng 2 (`useCharms()` + gắn Bùa vào 9 game, `SR-92`) → **Cổng G4** → **Đợt PB** |
| Model & Quota hiện tại (25/11 17:20) | Tầng Mạnh = **`Gemini 4 Carbon`** (`Argon` gỡ 30/11/2026) + **`Claude Opus 4.6`**. Quota thật (`swarm models`): **Claude 4.6 = 100%**, **Gemini 4 = 98%**; RAM `15.9 GB`, ổ `D:` trống `37.4 GB` |

## 2. Worktree, nhánh và bảng port hiện hành

| Worktree | Nhánh | Trạng thái git | Port Builder (`vite / PW / preview`) | Port Reviewer A (`+40`) / B (`+70`) | Ghi chú |
|---|---|---|---|---|---|
| `D:\English` | `master` | `docs/nang-cap-max/**` của phiên khác chưa commit (**KHÔNG ĐỤNG, KHÔNG COMMIT HỘ**) | – | – | Chỉ điều phối merge/sửa tài liệu điều phối ở đây |
| `D:\English-wt\T4-A` | `audit-max/T4-A` | `HEAD = c2f0b65` (đã merge vào `master` ở `aed2ed4`); untracked `REVIEW-G3-A.md`, `REVIEW-G3-B.md` (đã có trên `master`) | `5261 / 5271 / 4201` | A: `5301 / 5311 / 4241`<br>B: `5331 / 5341 / 4271` | Chặng 1 (V1 + G3) đã xong. Dùng tiếp cho **Chặng 2 (V2, V3, R1, R2 + `e2e/juice.spec.ts`)** sau khi `git merge master` |
| `D:\English-wt\T4-B` | `audit-max/T4-B` | `HEAD = 88bc15a` (0 commit riêng); **7 file code đang sửa dở** + untracked `KE-HOACH-T4-B.md`, `anh-sau/T4-B/` | `5262 / 5272 / 4202` | A: `5302 / 5312 / 4242`<br>B: `5332 / 5342 / 4272` | **ĐANG DỞ — CẤM RESET/XOÁ.** Nối lại bằng prompt `06` §4 + gói `T4-B-builder.md` (thêm `e2e/juice-listening.spec.ts`) |
| `D:\English-wt\T4-C` *(chưa tạo)* | `audit-max/T4-C` | Chưa tạo worktree | `5263 / 5273 / 4203` | A: `5303 / 5313 / 4243`<br>B: `5333 / 5343 / 4273` | Tạo từ `master` khi mở `T4-C` Chặng 1 (W1, W2 juice + `e2e/juice-writing.spec.ts`; Bùa làm ở Chặng 2 sau khi 9 game đạt E0–E1) |
| `C:\Users\nhatb\.gemini\antigravity\worktrees\…\swarm-r-audio-speaking-*`, `swarm-r-game-s1-*` | `swarm-*` | – | – | – | **Việc M5, CẤM ĐỤNG** (`SR-05` / `LUAT.md` A3) |

*(Tất cả worktree Đợt 1–3 `T1-A..C`, `T2-A..C`, `FX-0`, `T3-A..C` đã merge `master` và đã dọn khỏi `D:\English-wt\`).*

## 3. Việc dở cụ thể để nối ngay ở Pha 3 (Đợt 4)

### 3.1 `T4-B` (L1 Trap Detector & L2 Dictation Ladder — **ưu tiên nối đầu tiên**)
- **Hiện trạng trên đĩa (`D:\English-wt\T4-B`, 0 commit riêng từ `88bc15a`):**
  - Đã có `docs/audit-max/KE-HOACH-T4-B.md`.
  - Đã sửa 7 file (+1.000 / −79 dòng): `src/core/audio/trackPlayer.ts`, `src/games/l1-trap-detector/{L1TrapDetector.tsx,engine.ts,engine.test.ts}`, `src/games/l2-dictation-ladder/{L2DictationLadder.tsx,engine.ts,engine.test.ts}`.
  - Đã chụp một phần ảnh trong `docs/audit-max/anh-sau/T4-B/` (tới khung `1280x800`, thiếu `1366x768`, chưa có `BAO-CAO-T4-B.md`, còn `dist/` và `test-results/` local không được commit theo `SR-07`).
- **Việc cần làm khi nối lại (`06-PROMPT-MAU.md` §4 + `D:\English\docs\audit-max\goi\T4-B-builder.md`):**
  1. Kiểm `git diff`, merge `master` mới nhất (nếu vướng file dở thì commit WIP trên nhánh `audit-max/T4-B` trước rồi merge), chạy `npx tsc --noEmit -p .` + unit test L1/L2/audio/scoring.
  2. Đối chiếu đủ yêu cầu gói `T4-B`: L1-07 (+2 XP dự đoán đúng, Debrief ✓/✗), thang leo L2 (đúng 3 câu liền mở tầng nhanh hơn, `01` §6.3), kinh tế XP trần ×2 (`01` §5), sai lắc `±6 px` 0 hạt (`L-7`), im lặng tuyệt đối khi phát audio (`J3, J7, J10`), viết E2E juice cho L1/L2 vào `e2e/juice-listening.spec.ts`.
  3. Chạy đủ `e2e/m3.spec.ts`, `e2e/juice-listening.spec.ts`, `audit-ui.mjs` 7 khung × 2 theme (`play/l1,play/l2`), chụp ảnh sau tương tác + video 3–5 s, ghi `BAO-CAO-T4-B.md`, dọn sạch untracked build/test artifacts (không commit rác `SR-07`), rồi giao 2 reviewer độc lập (`Claude` + `Gemini` khác dòng).

### 3.2 `T4-A` Chặng 2 (V2, V3, R1, R2 — chạy song song cùng `T4-B`, tối đa 2 làn nặng)
- **Hiện trạng (`D:\English-wt\T4-A`):** Chặng 1 (V1 + Recap V1) đã merge `master` và đạt G3 (`9.03` & `9.07`). Còn 2 file untracked `REVIEW-G3-A.md`, `REVIEW-G3-B.md` trùng bản trên `master` → sau khi `git merge master` sẽ khớp sạch.
- **Việc cần làm:** Bổ sung kế hoạch Chặng 2 vào `KE-HOACH-T4-A.md`; làm tuần tự V2 → V3 (đặt cược Chắc/Thử) → R1 (con dấu Chuẩn) → R2 (tít bay `layoutId` + lật kết quả 120 ms), đổi hex cứng trong 4 game sang token, mở rộng `e2e/juice.spec.ts` cho V2–R2, đo 7 khung × 2 theme → giao 2 reviewer độc lập.

### 3.3 `T4-C` (Chặng 1: W1, W2 juice → Chặng 2: hệ Bùa `useCharms()`)
- Mở ngay khi 1 trong 2 làn nặng (`T4-B` hoặc `T4-A`) trống: tạo worktree `D:\English-wt\T4-C` từ `master`, làm Chặng 1 (W1 Δ band + confetti ≥ +0,5 + 3 mục tiêu nhỏ; W2 combo; đóng nợ HANDOFF `#0f172a` ở W1/Portfolio và `v2v3_fixtures` ở `_shared/vocabLoaders.ts`; viết `e2e/juice-writing.spec.ts`).
- Chặng 2 (`src/games/_shared/charms/**` + gắn `useCharms()` vào 9 game): **chỉ làm sau khi cả 9 game đạt E0–E1 và `T4-A`, `T4-B` đã merge vào `master`** (`SR-92`).

## 4. Nợ còn mở cho Cổng G4 & Đợt PB (tổng hợp từ `HANDOFF.md` & `18-KIEM-DINH-TAI-LIEU.md`)

| Nợ | Chủ xử lý | Thời điểm |
|---|---|---|
| `v2v3_fixtures` kéo qua `src/games/_shared/vocabLoaders.ts` + hex fallback `#0f172a` ở W1/Portfolio | `T4-C` | Đợt 4 (Chặng 1 `T4-C`) |
| Viết `scripts/qa/fold.mjs` (`KIEM-THU` §2.2 #7) + nâng cấp `scripts/validate/assets_credits.mjs` (kiểm `assets.manifest.json`, `sha256`, trần K6) | Điều phối / Đợt PB | Đợt PB (trước khi chốt G4 cuối) |
| Bật mặc định `A11Y_STRICT=1`, `PERF_STRICT=1`, `MOTION_STRICT=1` và bật `noUnusedLocals`/`noUnusedParameters` (X18) | Đợt PB | Đợt PB |
| Các mục P0/P1 còn lại của `15-PRODUCTION-BO-SUNG.md` (`PB-01..04`, `PB-07`, `PB-08`, `PB-13` `#/credits`, `PB-17..19`, `PB-21`) | Đợt PB | Sau khi `T4-A/B/C` merge |
| 4 mục "Cần Bang quyết" (`nang-cap-max`, `INV-S4` ở G4, ngưỡng `over32` CPU ×4, số passage `L-10` / `PP-16`) + X15/X16 dọn `.bat`/`scripts/*.js` legacy | **Hỏi Bang** (`18-KIEM-DINH-TAI-LIEU.md` §6) | Chờ Bang quyết (không chặn Đợt 4) |

## 5. Lệnh đối chiếu đầu phiên

PowerShell:
```powershell
git -C D:\English status -sb
git -C D:\English log --oneline -5
git -C D:\English rev-list --left-right --count origin/master...master
git -C D:\English worktree list
Get-ChildItem D:\English-wt -Directory | ForEach-Object {
  Write-Host "=== $($_.Name) ==="
  git -C $_.FullName status -s
  git -C $_.FullName log master..HEAD --oneline
}
# Kiểm không còn process giữ port dev / E2E / preview của Đợt 2–4:
Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { $_.LocalPort -in (@(5173) + (4180..4280) + (5199..5350) + (6200..6350)) } |
  Select-Object LocalPort, OwningProcess
```

## 6. Nhật ký điều phối (mới nhất ở trên; mỗi dòng ≤ 2 câu)

- 25/11 17:34 · Antigravity (Gemini 4 Carbon High) · **ĐIỂM CHUYỂN PHIÊN — Hoàn tất Pha 0–2 Kiểm định & Điều chỉnh tài liệu (`18-KIEM-DINH-TAI-LIEU.md`):** đối chiếu thực tế repo/worktree/code, test mù gói ngữ cảnh bằng `Flash` và chạy thử lại flow qua các vòng độc lập khác model (`Claude Sonnet 4.6`, `Gemini 4 Hydrogen`, `Gemini 4 Neon`, `Claude Opus 4.6`) đạt **0 CHẶN, 0 NẶNG**; đã vá `prompt-fixer.txt`, `prompt-reviewer.txt` (20 mã route ngắn + port riêng reviewer `+40/+70` + `PW_PREVIEW_PORT`), `goi-ngu-canh.mjs` + `them.json` (`01-GAME` §5/§6.3, `07` §3 `L-1..L-12`, dòng phân quyền file `SR-01`, `PP-19`, `UX-01..12`), phân quyền `e2e/juice-*.spec.ts`, rào chống lộ điểm trên `swarm` board (`workspace:"inherit"`) & cô lập `docs/nang-cap-max/**`, đồng bộ 2 bản skill `dieu-phoi`, chuyển tầng Mạnh sang `Gemini 4 Carbon`. **Phiên Pha 3 mở tại `D:\English` làm tiếp ngay:** nối `D:\English-wt\T4-B` (prompt `06` §4, port `5262/5272/4202`) song song mở `T4-A` Chặng 2 V2–R2 (`5261/5271/4201`) → `T4-C` W1/W2 → Bùa (`SR-92`) → G4 → Đợt PB.
- 25/11 16:49 · Antigravity (Gemini 4 Neon High) · **Tạm dừng theo lệnh Bang (Gemini còn 3%, reset `19:19` giờ VN):** CI **`45586621890`** (`88bc15a`, tag `audit-max-G3`) **XANH 100% & đã deploy production**. Đã dừng sạch toàn bộ worker (`r-t4-a`, `r-t4-b`), 0 port treo; `D:\English-wt\T4-B` giữ nguyên 7 file code dở (`trackPlayer.ts`, L1, L2 + tests) + `KE-HOACH-T4-B.md` + `anh-sau/T4-B/` trên đĩa để nối tiếp kiểm thử/review ngay khi mở lại (cùng `T4-A` Chặng 2 V2–R2 và `T4-C` W1/W2 → Bùa → G4 → Đợt PB).
- 25/11 16:30 · Antigravity (Gemini 4 Neon High) · **CỔNG G3 ĐẠT ✅ (`audit-max-G3`):** `T4-A` Chặng 1 (V1 + Recap V1: HUD mobile 78 px, juice High ≥ 3 kênh, Ngã ba run, 3 Luật Boss, `words.core.json`, Sảnh Khởi Chạy V1) + vá vỏ 4 màn mẫu (`RecapScreen`, `Today`, `Hub`, `vite.config.ts`) đạt **9.03/10** (`rv-g3-a` Opus→Hydrogen, chấm mù +3.46) & **9.07/10** (`rv-g3-b` Argon High, chấm mù +4.82), **42/42 `audit-ui` 0/0/0**, 616/616 vitest, 7/7 `e2e/juice` V1. Đã gộp `master`, gắn tag `audit-max-G3`, đẩy CI và mở khoá Đợt 4 (`T4-B` L1/L2, `T4-A` V2–R2, `T4-C` W1/W2 + Bùa).
- 25/11 13:07 · Antigravity (Gemini 4 Neon High) · **CI `45557617997` XANH 100% & ĐÃ DEPLOY PRODUCTION (`86929c1`, tag `milestone-dot-3`)** sau khi vá 4 test E2E (`HubScreen` bỏ `ariaLabel`, `OnboardingScreen` focus `≥768px`, `screenshots.spec.ts` tiêu đề `/dev/components`). Tạm dừng đúng cổng **Đợt 3 → Đợt 4** do bể Gemini còn **9% < 10%**.
- 25/11 12:47 · Antigravity (Gemini 4 Neon High) · **HOÀN TẤT ĐỢT 3 (M-Đ3, tag `milestone-dot-3`):** **T3-A (Cổng G2)** ĐẠT 2 reviewer độc lập (`8.80` & `8.88`) và **T3-C** ĐẠT 2 reviewer độc lập (`8.90` & `8.70`, 70/70 lượt `audit-ui` 0/0/0, 611/611 vitest).
- 25/11 09:24 · Antigravity (Gemini 4 Neon High) · **HOÀN TẤT ĐỢT 2 (M-Đ2):** đã merge **FX-0/FX-2** và **T2-C** vào `master`; chốt 12 quyết định `07-PLAN-TONG.md` §3 vào `DECISIONS.md`.
- 24/11 · Claude / Antigravity · Hoàn tất Đợt 1 (`T1-A`, `T1-B`, `T1-C`), đạt Cổng G0 (`00e6cb1`).
