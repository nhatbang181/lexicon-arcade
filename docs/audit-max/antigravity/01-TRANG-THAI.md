# 01 · TRẠNG THÁI HIỆN TẠI (cập nhật 26/11/2026 07:20 — TẠM DỪNG THEO LỆNH BANG)

> Đầu mỗi phiên, điều phối **phải tự đối chiếu lại** bằng các lệnh ở §5 trước khi tin file này.
> File `docs/audit-max/DIEU-PHOI-TRANG-THAI.md` cũ trỏ về đây. Mọi cập nhật tiến độ ghi vào **file này** (§6 nhật ký).

## 1. Tổng quan

| Hạng mục | Trạng thái |
|---|---|
| Đợt 1 (T1-A, T1-B, T1-C) | **XONG ✅ (G0 ĐẠT).** Đã merge `master`, đã push |
| Đợt 2 (T2-A, T2-B, T2-C, FX-0/FX-2) | **XONG ✅ (M-Đ2 ĐẠT, tag `milestone-dot-2`).** Đều qua review khác model/khác hãng và merge `master` |
| Đợt 3 (T3-A, T3-B, T3-C) | **XONG ✅ (M-Đ3 ĐẠT, tag `milestone-dot-3`).** T3-B ✅ (`validate:data` exit 0, audio 86,91 MB), T3-A ✅ (G1 + G2: 8.80 & 8.88), T3-C ✅ (8.90 & 8.70, 70/70 `audit-ui` 0/0/0) |
| Cổng G3 (`T4-A` Chặng 1: V1 + Recap V1 + 4 màn mẫu) | **XONG ✅ (`audit-max-G3`, commit `88bc15a` trên `origin/master`).** 2 reviewer độc lập ĐẠT (`rv-g3-a` 9.03/10, chấm mù +3.46 & `rv-g3-b` 9.07/10, chấm mù +4.82; 42/42 `audit-ui` 0/0/0; 616/616 vitest; 7/7 `e2e/juice` V1) |
| `T4-A` Chặng 2 (V2, V3, R1, R2 + hồi quy V1) | **XONG ✅ (đã merge `master` tại `cb5f372`, tổng hợp 8.70/10).** `rv4-t4-a-a` (`Carbon High` 8.78, chấm mù +4.44/+3.97) & `rv4-t4-a-b` (`Hydrogen High` 8.78, chấm mù +3.72/+3.18); 70/70 `audit-ui` 0/0/0; 22/22 E2E |
| `T4-B` (L1 Trap Detector & L2 Dictation Ladder) | **XONG ✅ (đã merge `master` tại `6f81ee1`, tổng hợp 8.74/10).** `rv7-t4-b-a` (`Carbon High` 8.89, chấm mù +4.66 & +5.56/+4.75) & `rv6-t4-b-b` (`Hydrogen High` 8.80, chấm mù +4.14); 28/28 `audit-ui` 0/0/0; 7/7 E2E |
| `T4-C` Chặng 1 (W1, W2, Portfolio, `_shared` + đóng nợ `HANDOFF`) | **ĐÃ XONG CODE + FIXER VÒNG 2 (`d342d15`) & ĐẠT 1/2 REVIEWER (`REVIEW-T4-C-B.md` = 8.78/10, `0 CHẶN · 0 NẶNG`).** `hardcoded-colors.mjs` = `0/198` file; `size-budget --strict-leaks` = `0` rò `v2v3_fixtures`; `42/42 audit-ui` = `0/0/0`; `633/633` vitest; `6/6` E2E `m4+juice-writing`. Đang tạm dừng theo lệnh Bang lúc chờ nốt phiếu Reviewer A Vòng 3 (`REVIEW-T4-C-A.md`)! |
| CI & Production | Run `45586621890` (`88bc15a`): `verify` ✅, `audit-ui` ✅, `deploy` ✅. Production: https://nhatbang181.github.io/lexicon-arcade/. Sẽ push đồng bộ sau khi chốt Cổng G4 |
| Kiểm định tài liệu & gói ngữ cảnh (Pha 1–2) | **XONG ✅ (`18-KIEM-DINH-TAI-LIEU.md`).** Đã vá gói ngữ cảnh, port reviewer (`+40/+70` + `PW_PREVIEW_PORT`), `prompt-fixer.txt`, phân quyền `e2e/juice-*.spec.ts`, rào chống lộ điểm trên `swarm` board, rào cô lập `docs/nang-cap-max/**` |
| Việc còn lại khi chạy tiếp | **(1)** Chạy nốt `Reviewer A` (`Carbon High`, port `5303/5313/4243`) cho `D:\English-wt\T4-C` (`d342d15`) → merge `T4-C` Chặng 1 vào `master` → **(2)** `T4-C` Chặng 2 (hệ Bùa `useCharms()` cho 9 game + 3 dòng `fixme` cuối `e2e/juice.spec.ts`, `SR-92`) → **(3)** **Đợt PB** (`15-PRODUCTION-BO-SUNG.md` P0/P1 & đủ 25/25 `KIEM-THU.md` §2) → **(4)** **Cổng G4 + Push Production** |
| Model & Quota hiện tại (26/11 07:20) | Tầng Mạnh = **`Gemini 4 Carbon`**. Bể **Gemini 4** chuẩn bị reset về **100%** lúc `07:27` sáng VN (`2026-11-26T00:27:21Z`); **Claude 4.6 = 0%** (reset `02/12/2026`); `0` worker chạy nền, `0` port mở |

## 2. Worktree, nhánh và bảng port hiện hành

| Worktree | Nhánh | Trạng thái git | Port Builder (`vite / PW / preview`) | Port Reviewer A (`+40`) / B (`+70`) | Ghi chú |
|---|---|---|---|---|---|
| `D:\English` | `master` | `docs/nang-cap-max/**` của phiên khác chưa commit (**KHÔNG ĐỤNG, KHÔNG COMMIT HỘ**) | – | – | Đã có `T4-A` Chặng 2 + `T4-B` + `REVIEW-T4-C-B.md` (`8.78/10`) |
| `D:\English-wt\T4-C` | `audit-max/T4-C` | `HEAD = d342d15` (`git status -s` sạch 100%, 12 commit trên nền `caee8a3`) | `5263 / 5273 / 4203` | A: `5303 / 5313 / 4243`<br>B: `5333 / 5343 / 4273` | Chặng 1 đã có `REVIEW-T4-C-B.md` **ĐẠT (`8.78/10`, 0 CHẶN, 0 NẶNG)**; khi nối lại chỉ cần chạy nốt `Reviewer A` trên `d342d15` rồi merge `master` & mở Chặng 2 Bùa |
| `D:\English-wt\PB` *(sắp mở sau `T4-C`)* | `audit-max/PB` | Chưa tạo worktree | `5264 / 5274 / 4204` | A: `5304 / 5314 / 4244`<br>B: `5334 / 5344 / 4274` | Đợt PB (`15-PRODUCTION-BO-SUNG.md` P0/P1 + đóng 25/25 `KIEM-THU` §2) |
| `C:\Users\nhatb\.gemini\antigravity\worktrees\…\swarm-r-audio-speaking-*`, `swarm-r-game-s1-*` | `swarm-*` | – | – | – | **Việc M5, CẤM ĐỤNG** (`SR-05` / `LUAT.md` A3) |

*(Tất cả worktree Đợt 1–3 và `T4-A`, `T4-B` đã merge `master` và đã dọn khỏi `D:\English-wt\`).*

## 3. Điểm nối tiếp ngay khi Bang cho chạy lại

### 3.1 Chốt nốt phiếu `REVIEW-T4-C-A.md` & Merge `T4-C` Chặng 1 (`D:\English-wt\T4-C` @ `d342d15`)
- **Hiện trạng đã lưu sạch 100%:** Builder/Fixer (`r-t4-c-s1`, `Neon XHigh`) đã hoàn tất Chặng 1 + 2 vòng Fixer tại `d342d15` (`tsc` 0, `633/633` vitest, `hardcoded-colors.mjs` = `0/198` file toàn repo, `size-budget --strict-leaks` = `0` rò `v2v3_fixtures`, `42/42 audit-ui` = `0/0/0`, `6/6` E2E `m4+juice-writing`, `2/2` `a11y play-w1` + `0` axe trên W1 đã chấm).
- **Reviewer B (`rv3-t4-c-b`, `Hydrogen High`)** đã chấm **`ĐẠT` (`8.78/10`, `0 CHẶN · 0 NẶNG · 6 NHẸ`, chấm mù `+5.25/+4.43`, `+4.15`, `+4.06`)** — biên bản đã lưu tại `D:\English\docs\audit-max\REVIEW-T4-C-B.md`.
- **Bước đầu tiên khi mở lại:** Giao 1 `Reviewer A` (`Gemini 4 Carbon High`, port `5303/5313/4243`) chấm độc lập `D:\English-wt\T4-C` (`d342d15`) → ghi `REVIEW-T4-C-A.md` → nếu `ĐẠT` thì copy sang `D:\English\docs\audit-max\REVIEW-T4-C-A.md` và merge `audit-max/T4-C` (Chặng 1) vào `master`.

### 3.2 `T4-C` Chặng 2 (Hệ Bùa `useCharms()` cho 9 game — `SR-92`)
- Ngay sau khi `T4-C` Chặng 1 merge `master` (cả 9 game V1–W2 đều đã đạt E0–E3 trên `master`): ghi `DECISIONS.md` cấp quyền Chặng 2 cho `T4-C` viết `src/games/_shared/charms/**` + `useCharms()`, gắn gọn vào 9 game + màn chọn Bùa + cờ tắt Bùa (`PB-16`), đóng 3 dòng `test.fixme` cuối của `e2e/juice.spec.ts` → 2 reviewer độc lập → merge `master`.

### 3.3 Đợt PB & Cổng G4 Toàn Sản Phẩm
- Mở `D:\English-wt\PB` đóng các mục P0/P1 của `15-PRODUCTION-BO-SUNG.md` và hoàn thiện đủ 25/25 cổng `KIEM-THU.md` §2 (`fold.mjs`, `assets_credits.mjs`, `licenses.mjs`, `A11Y_STRICT=1 PERF_STRICT=1 MOTION_STRICT=1`, `noUnusedLocals`/`noUnusedParameters`).
- Chạy Cổng G4 trên `master` (280 lượt `audit-ui` 20 route × 7 khung × 2 theme + 25/25 cổng), tổng hợp `BAO-CAO.md`, gắn tag `audit-max-G4` (+ `audit-max-G0`), push `origin/master`, xác nhận CI xanh & smoke test production.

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

- 26/11 07:21 · Antigravity (Gemini 4 Carbon High) · **TẠM DỪNG SẠCH THEO LỆNH BANG:** đã tắt toàn bộ worker & port (`0` process chạy nền). `D:\English-wt\T4-C` (`audit-max/T4-C` @ `d342d15`, working tree sạch 100%) đã hoàn tất Chặng 1 (`W1`, `W2`, `Portfolio`, `_shared`, `0/198` màu cứng, `0` rò `v2v3_fixtures`, `42/42 audit-ui` `0/0/0`, `633/633` vitest, `6/6` E2E) và đã đạt **1/2 Reviewer (`REVIEW-T4-C-B.md` = 8.78/10, 0 CHẶN, 0 NẶNG)**; khi nối lại chỉ cần chạy nốt `Reviewer A` (`Carbon High`, `5303/5313/4243`) rồi merge `T4-C` Chặng 1 → Chặng 2 Bùa (`SR-92`) → Đợt PB → Cổng G4.
- 26/11 03:26 · Antigravity (Gemini 4 Carbon High) · **HOÀN TẤT & MERGE `T4-A` CHẶNG 2 (`cb5f372`, 8.70/10) + `T4-B` (`6f81ee1`, 8.74/10) VÀO `master`:** cả 2 làn đều qua 2 reviewer độc lập khác model (`Carbon High` + `Hydrogen High`), 0 CHẶN, 98/98 lượt `audit-ui` 0/0/0, `tsc` 0 lỗi, `628/628` vitest trên `master`. Đã dọn 2 worktree `T4-A`, `T4-B` và mở ngay `D:\English-wt\T4-C` Chặng 1 (W1, W2, Portfolio, `_shared`, `e2e/juice-writing.spec.ts` + đóng nợ `HANDOFF`, port `5263/5273/4203`) → Chặng 2 Bùa `useCharms()` (`SR-92`) → Đợt PB → Cổng G4.
- 25/11 17:34 · Antigravity (Gemini 4 Carbon High) · **ĐIỂM CHUYỂN PHIÊN — Hoàn tất Pha 0–2 Kiểm định & Điều chỉnh tài liệu (`18-KIEM-DINH-TAI-LIEU.md`):** đối chiếu thực tế repo/worktree/code, test mù gói ngữ cảnh bằng `Flash` và chạy thử lại flow qua các vòng độc lập khác model (`Claude Sonnet 4.6`, `Gemini 4 Hydrogen`, `Gemini 4 Neon`, `Claude Opus 4.6`) đạt **0 CHẶN, 0 NẶNG**; đã vá `prompt-fixer.txt`, `prompt-reviewer.txt` (20 mã route ngắn + port riêng reviewer `+40/+70` + `PW_PREVIEW_PORT`), `goi-ngu-canh.mjs` + `them.json` (`01-GAME` §5/§6.3, `07` §3 `L-1..L-12`, dòng phân quyền file `SR-01`, `PP-19`, `UX-01..12`), phân quyền `e2e/juice-*.spec.ts`, rào chống lộ điểm trên `swarm` board (`workspace:"inherit"`) & cô lập `docs/nang-cap-max/**`, đồng bộ 2 bản skill `dieu-phoi`, chuyển tầng Mạnh sang `Gemini 4 Carbon`. **Phiên Pha 3 mở tại `D:\English` làm tiếp ngay:** nối `D:\English-wt\T4-B` (prompt `06` §4, port `5262/5272/4202`) song song mở `T4-A` Chặng 2 V2–R2 (`5261/5271/4201`) → `T4-C` W1/W2 → Bùa (`SR-92`) → G4 → Đợt PB.
- 25/11 16:49 · Antigravity (Gemini 4 Neon High) · **Tạm dừng theo lệnh Bang (Gemini còn 3%, reset `19:19` giờ VN):** CI **`45586621890`** (`88bc15a`, tag `audit-max-G3`) **XANH 100% & đã deploy production**. Đã dừng sạch toàn bộ worker (`r-t4-a`, `r-t4-b`), 0 port treo; `D:\English-wt\T4-B` giữ nguyên 7 file code dở (`trackPlayer.ts`, L1, L2 + tests) + `KE-HOACH-T4-B.md` + `anh-sau/T4-B/` trên đĩa để nối tiếp kiểm thử/review ngay khi mở lại (cùng `T4-A` Chặng 2 V2–R2 và `T4-C` W1/W2 → Bùa → G4 → Đợt PB).
- 25/11 16:30 · Antigravity (Gemini 4 Neon High) · **CỔNG G3 ĐẠT ✅ (`audit-max-G3`):** `T4-A` Chặng 1 (V1 + Recap V1: HUD mobile 78 px, juice High ≥ 3 kênh, Ngã ba run, 3 Luật Boss, `words.core.json`, Sảnh Khởi Chạy V1) + vá vỏ 4 màn mẫu (`RecapScreen`, `Today`, `Hub`, `vite.config.ts`) đạt **9.03/10** (`rv-g3-a` Opus→Hydrogen, chấm mù +3.46) & **9.07/10** (`rv-g3-b` Argon High, chấm mù +4.82), **42/42 `audit-ui` 0/0/0**, 616/616 vitest, 7/7 `e2e/juice` V1. Đã gộp `master`, gắn tag `audit-max-G3`, đẩy CI và mở khoá Đợt 4 (`T4-B` L1/L2, `T4-A` V2–R2, `T4-C` W1/W2 + Bùa).
- 25/11 13:07 · Antigravity (Gemini 4 Neon High) · **CI `45557617997` XANH 100% & ĐÃ DEPLOY PRODUCTION (`86929c1`, tag `milestone-dot-3`)** sau khi vá 4 test E2E (`HubScreen` bỏ `ariaLabel`, `OnboardingScreen` focus `≥768px`, `screenshots.spec.ts` tiêu đề `/dev/components`). Tạm dừng đúng cổng **Đợt 3 → Đợt 4** do bể Gemini còn **9% < 10%**.
- 25/11 12:47 · Antigravity (Gemini 4 Neon High) · **HOÀN TẤT ĐỢT 3 (M-Đ3, tag `milestone-dot-3`):** **T3-A (Cổng G2)** ĐẠT 2 reviewer độc lập (`8.80` & `8.88`) và **T3-C** ĐẠT 2 reviewer độc lập (`8.90` & `8.70`, 70/70 lượt `audit-ui` 0/0/0, 611/611 vitest).
- 25/11 09:24 · Antigravity (Gemini 4 Neon High) · **HOÀN TẤT ĐỢT 2 (M-Đ2):** đã merge **FX-0/FX-2** và **T2-C** vào `master`; chốt 12 quyết định `07-PLAN-TONG.md` §3 vào `DECISIONS.md`.
- 24/11 · Claude / Antigravity · Hoàn tất Đợt 1 (`T1-A`, `T1-B`, `T1-C`), đạt Cổng G0 (`00e6cb1`).
