# 01 · TRẠNG THÁI HIỆN TẠI (cập nhật 26/11/2026 16:08 — TẠM DỪNG & BÀN GIAO THEO LỆNH BANG)

> **Lưu trữ 29/11/2026:** plan audit-max đã đóng (G4 qua theo `DECISIONS.md` D-MAX-09). Không "nối lại" task nào trong file này. Trạng thái hiện tại: `docs/00-MUC-LUC-TONG.md`.

> Đầu mỗi phiên, điều phối **phải tự đối chiếu lại** bằng các lệnh ở §5 trước khi tin file này.
> File `docs/audit-max/DIEU-PHOI-TRANG-THAI.md` cũ trỏ về đây. Mọi cập nhật tiến độ ghi vào **file này** (§6 nhật ký).

## 1. Tổng quan toàn đợt `audit-max`

| Hạng mục | Trạng thái |
|---|---|
| Đợt 1 (`T1-A`, `T1-B`, `T1-C`) | **XONG ✅ (`G0` ĐẠT @ `00e6cb1`).** Đã merge `master`, đã push |
| Đợt 2 (`T2-A`, `T2-B`, `T2-C`, `FX-0/FX-2`) | **XONG ✅ (`M-Đ2` ĐẠT, tag `milestone-dot-2`).** Đều qua review khác model/khác hãng và merge `master` |
| Đợt 3 (`T3-A`, `T3-B`, `T3-C`) | **XONG ✅ (`M-Đ3` ĐẠT, tag `milestone-dot-3`).** `T3-B` ✅ (`validate:data` exit 0, audio 86,91 MB), `T3-A` ✅ (`G1` + `G2`: 8.80 & 8.88), `T3-C` ✅ (8.90 & 8.70, 70/70 `audit-ui` 0/0/0) |
| Cổng G3 (`T4-A` Chặng 1: V1 + Recap V1 + 4 màn mẫu) | **XONG ✅ (`audit-max-G3`, commit `88bc15a` trên `origin/master`).** 2 reviewer độc lập ĐẠT (`rv-g3-a` 9.03/10 & `rv-g3-b` 9.07/10) |
| `T4-A` Chặng 2 (V2, V3, R1, R2 + hồi quy V1) | **XONG ✅ (đã merge `master` tại `cb5f372`, tổng hợp `8.70/10`).** `rv4-t4-a-a` (`Carbon High` 8.78) & `rv4-t4-a-b` (`Hydrogen High` 8.78); 70/70 `audit-ui` 0/0/0; 22/22 E2E |
| `T4-B` (L1 Trap Detector & L2 Dictation Ladder) | **XONG ✅ (đã merge `master` tại `6f81ee1`, tổng hợp `8.74/10`).** `rv7-t4-b-a` (`Carbon High` 8.89) & `rv6-t4-b-b` (`Hydrogen High` 8.80); 28/28 `audit-ui` 0/0/0; 7/7 E2E |
| `T4-C` Chặng 1 (W1, W2, Portfolio, `_shared` + đóng nợ `HANDOFF`) | **XONG ✅ (đã merge `master` tại `7b326c3`, tổng hợp `8.65/10`).** `rv3-t4-c-a3` (`Carbon High` 8.65) & `rv3-t4-c-b` (`Hydrogen High` 8.78); `0/198` màu cứng; `0` rò `v2v3_fixtures`; 42/42 `audit-ui` 0/0/0; 6/6 E2E |
| `T4-C` Chặng 2 (Hệ Bùa `useCharms()` cho 9 game + đóng 3 `test.fixme` cuối `e2e/juice.spec.ts`) | **XONG ✅ (đã merge `master` tại `1345748` / docs `8206ddf`, tổng hợp `8.71/10`).** `rv-t4-c2-a` (`Carbon High` 8.84, chấm mù +4.89) & `rv-t4-c2-b` (`Hydrogen High` 8.74, chấm mù +3.84); 9/9 game đạt Rubric con §3.3; 112/112 `audit-ui` 0/0/0; 58/58 E2E |
| **Đợt PB (`D:\English-wt\PB`, nhánh `audit-max/PB`)** | **ĐANG TẠM DỪNG Ở BƯỚC REVIEW VÒNG 1 (`HEAD = 03b8cf9`, 13 commit xong code, 0 process chạy nền):** Builder `r-pb` đã hoàn tất 13 commit (`543eac9..03b8cf9`). Reviewer B (`rv-pb-b`, `Hydrogen High`) vừa nộp `REVIEW-PB-B.md` phát hiện **2 lỗi CHẶN + 1 lỗi NẶNG + 4 lỗi NHẸ**; Reviewer A (`rv-pb-a`) bị dừng giữa chừng theo lệnh tạm dừng của Bang |
| **Cổng G4 Toàn sản phẩm + Push Production** | **CHƯA CHẠY (Bước cuối ngay sau khi merge `PB`):** Chạy 25/25 cổng + `audit-ui` 280 lượt (20 route × 7 khung × 2 theme) trên `master`, cập nhật `BAO-CAO.md`/`PROGRESS.md`, gắn tag `audit-max-G0` & `audit-max-G4`, `git push origin master`, kiểm CI xanh & smoke production |
| Model & Quota lúc tạm dừng (26/11 16:08) | Tầng Mạnh = **`Gemini 4 Carbon`**. Bể **Gemini 4 ~95%+** (reset tiếp `18:58` tối VN); bể **Claude = 0%** (reset `02/12/2026`). Toàn bộ worker & port đã tắt sạch (`0` process) |

---

## 2. Trạng thái chi tiết từng Worktree lúc tạm dừng (`03-CAC-BUOC.md` §11)

| Worktree | Nhánh & HEAD | Số commit chưa merge `master` | File dở / untracked | Agent lúc dừng | Port (`vite / PW / preview`) |
|---|---|---:|---|---|---|
| `D:\English` | `master` (`8206ddf` + commit bàn giao này) | `0` (đã có trọn Đợt 1→4: `T4-A`, `T4-B`, `T4-C` Chặng 1 & 2; lệch `origin/master` các commit sau `88bc15a`, chờ push ở G4) | **28 file (`17 M` + `11 ??`) thuộc `docs/nang-cap-max/**` & `docs/00-MUC-LUC-TONG.md` của phiên khác — CẤM ĐỤNG, CẤM STAGE, CẤM XOÁ** | `0` (đã dừng sạch) | `0` port mở |
| `D:\English-wt\PB` | `audit-max/PB` (`03b8cf9`) | **13 commit** trên nền `8206ddf` (`543eac9..03b8cf9`) | `0` file tracked sửa dở; **1 file untracked:** `docs/audit-max/REVIEW-PB-B.md` (biên bản vòng 1 của Reviewer B — giữ nguyên để Fixer đọc) + `dist-e2e/` & `out/` (gitignored) | `r-pb` (xong 13 commit), `rv-pb-b` (xong `REVIEW-PB-B.md`), `rv-pb-a` (đang chạy dở vòng 1 thì kill theo lệnh Bang) — **cả 3 đã `killed`** | Builder: `5264 / 5274 / 4204`<br>Rv A: `5304 / 5314 / 4244`<br>Rv B: `5334 / 5344 / 4274`<br>*(Hiện `0` port mở)* |
| `C:\Users\nhatb\.gemini\antigravity\worktrees\…\swarm-r-audio-speaking-4accd102`, `swarm-r-game-s1-816489fc` | `swarm-*` | Ngoài `audit-max` | – | Việc Speaking M5 (**CẤM ĐỤNG** — `SR-05` / `LUAT.md` A3) | – |

*(Tất cả worktree Đợt 1–3 và `T4-A`, `T4-B`, `T4-C` đã merge `master` và đã dọn khỏi `D:\English-wt\`).*

---

## 3. Bàn giao chi tiết các Task chưa làm (để phiên kế tiếp chạy một mạch tới đích)

### Task còn lại #1 — Vá 2 lỗi CHẶN + 1 lỗi NẶNG của Đợt PB (`D:\English-wt\PB` @ `03b8cf9`)
- **Những gì Đợt PB đã làm xong trong 13 commit (`543eac9..03b8cf9`):**
  - Phần A: `scripts/qa/fold.mjs` (`12/12` PASS), nâng cấp `scripts/validate/assets_credits.mjs` (`153/153` SHA-256 + 3 PWA icons), bật `noUnusedLocals` & `noUnusedParameters` (`X18`, `tsc` 0 lỗi), gỡ sạch `KNOWN_DEBT` trong `e2e/a11y.spec.ts` (`24/24` strict 0) & `e2e/motion.spec.ts` (`10/10` strict 0), hoàn tất 7 điểm tinh chỉnh từ `REVIEW-T4-C2-A/B`.
  - Phần B: `PB-01` (`v3.4.0` + `CHANGELOG.md` + bấm 5 lần mở Chẩn đoán), `PB-02` (Rollback trong `BAO-CAO-PB.md`), `PB-03/08/09/20` (`deploy.yml` cron `0 1 * * *` chạy `smoke` + `npm audit` + cache PW + kiểm MP3 Range `206`, iOS PWA meta, CSP `worker-src 'self' blob:`), `PB-04/19/23` (`log.ts` 200 lỗi + 20 mẫu LCP/INP + báo lỗi `0` gửi mạng `SR-72`), `PB-05/06/18` (`db-v1.json`, `migrateV1.test.ts`, snapshot + nút `"Khôi phục bản trước nâng cấp"` + E2E xuất→xoá 2 bước→nhập khớp 100%, `integrity.ts`), `PB-07/12/13/17/21` (`offlinePack.ts` tải trước 9 game + JSON con + audio 7 ngày, E2E `offline.spec.ts` 6/6 mở đủ 9/9 game lần đầu lúc tắt mạng, `#/credits` 5 nhóm + 19 gói runtime, `quota.ts`, `README.md` + `docs/ARCHITECTURE.md`), tách bundle `#/` từ `226,45` xuống **`147,58 KB` gzip** (`precache = 1363,99 KiB`).
- **Các lỗi Reviewer B (`D:\English-wt\PB\docs\audit-max\REVIEW-PB-B.md`) đã bắt được — cần giao Fixer PB (dùng model thông minh ở effort `medium`, vd `gemini-4-neon-medium` hoặc `gemini-4-carbon-medium` — CẤM dùng `xhigh` cho implement theo luật Bang chốt, port `5264/5274/4204`) sửa ngay khi nối lại:**
  1. **`[CHẶN · P5 / KIEM-THU §2.2 #13]` `INP khi chọn đáp án V1` vượt `200 ms` khi bật `PERF_STRICT=1` (`e2e/perf.spec.ts:146-226`):**
     - Lần click đáp án đầu tiên trong `V1DailyRun` dưới `CPU ×4 + Fast 4G` mất `648–680 ms > 200 ms` (và `e2e/perf.spec.ts:148` đang để mặc định `600 ms` khi không truyền `PERF_STRICT=1` thay vì mặc định `200 ms` như `a11y`/`motion` đã bật strict).
     - **Việc cần làm:** Hồ sơ hoá & tách tác vụ đồng bộ nặng khỏi event handler click/keydown chọn đáp án của `V1DailyRun` (ví dụ: ghi Dexie/FSRS, khởi tạo Howler/SFX/confetti, hoặc re-render toàn cây sang `requestAnimationFrame` / `setTimeout(0)` sau khi vẽ phản hồi chọn đáp án ngay ở frame đầu), đặt mặc định ngưỡng `200 ms` trong `e2e/perf.spec.ts`, và chạy `PERF_STRICT=1 npx playwright test e2e/perf.spec.ts --project=chromium` trên `vite preview` đạt **3/3 PASS ổn định (3 lần liên tiếp)**.
  2. **`[CHẶN · D5]` `ErrorBoundary` tràn ngang `134 px` ở `390×844` khi chuỗi lỗi chứa URL dài (`src/app/ErrorBoundary.tsx:60-70`):**
     - Thêm `break-all overflow-x-auto max-w-full` vào khối hiển thị mã lỗi trong `src/app/ErrorBoundary.tsx`.
  3. **`[NẶNG · X3]` `vite.config.ts` thiếu `server.watch.ignored` cho `out/**` và `test-results/**`:**
     - Thêm `watch: { ignored: ['**/out/**', '**/test-results/**', '**/dist-e2e/**'] }` vào `server` trong `vite.config.ts` để tệp tạm `.crdownload` khi Playwright tải sao lưu không làm Vite dev server văng `EBUSY` trên Windows.
  4. **`[NHẸ — gom sửa luôn trong cùng lượt Fixer]`:**
     - `src/features/portfolio/PortfolioScreen.tsx:632-634`: bỏ `truncate` làm cắt chữ `"Chưa có bài chấm"` thành `"Chưa có bài ch..."` ở KPI 3 khung `390×844`.
     - `src/features/onboarding/OnboardingScreen.tsx:882`: đổi `"Làm Placement từ vựng (3 phút)"` → `"Làm bài định vị từ vựng (3 phút)"` (`D7`).
     - `src/games/w2-writing-sprints/W2WritingSprints.tsx:1341`: truyền prop `examMode` cho `<Mascot>` và kiểm lại `data-mascot-ok` đúng luật `J10`.
     - `vite.config.ts:88` & `index.html:6`: bỏ trùng `favicon.ico` trong `precacheAndRoute` và kiểm `apple-touch-icon` 180×180 (`PB-09`).

### Task còn lại #2 — Kiểm chéo Vòng 2 Đợt PB (2 Reviewer độc lập) & Merge `audit-max/PB` vào `master`
- Sau khi Fixer PB commit xong và tự kiểm xanh:
  1. Xoá `REVIEW-PB-B.md` vòng 1 cũ (hoặc lưu riêng) và build lại `npx vite build --outDir dist-e2e` trước khi mở song song 2 Reviewer để không đụng `dist-e2e/`.
  2. Chạy song song **Reviewer A** (`gemini-4-carbon-high`, port `5304 / 5314 / 4244`, `--output out/pw-pb-a`, `--dist out/dist-rv-pb-a`) và **Reviewer B** (`gemini-4-hydrogen-high`, port `5334 / 5344 / 4274`, `--output out/pw-pb-b`, `--dist out/dist-rv-pb-b`). *Lưu ý: truyền đúng mã route có dấu `/` cho `audit-ui.mjs`: `--route today,hub,settings,play/v1`.*
  3. Khi cả 2 phán quyết **`ĐẠT`** (`0 CHẶN`, Rubric `≥ 8.5` mọi màn & `≥ 8.7` TB, chấm mù `Δ ≥ +3.0`):
     - Copy `REVIEW-PB-A.md` & `REVIEW-PB-B.md` sang `D:\English\docs\audit-max\`.
     - Dọn sạch file tạm untracked trong `D:\English-wt\PB` (`git status -s` rỗng).
     - Merge vào `D:\English` (`master`): `git -C D:\English merge --no-ff audit-max/PB -m "merge(audit-max): Đợt PB hoàn thiện production v3.4.0 & đóng đủ 25/25 cổng KIEM-THU"`.
     - Xoá worktree `PB`: `git -C D:\English worktree remove ../English-wt/PB`.

### Task còn lại #3 — Đóng Cổng G4 Toàn Sản Phẩm, Tag, Push `origin/master`, Kiểm CI & Smoke Production (`03-CAC-BUOC.md` §8–§9)
1. **Chạy trọn bộ Cổng G4 trên `D:\English` (`master`):**
   - `npx tsc --noEmit -p .` (`0` lỗi), `npm test` (`100%` PASS), `npm run validate:data` (PASS; kiểm `validate:data:release` xác nhận chỉ còn ngoại lệ `INV-S4=841` Speaking M5 theo `DECISIONS.md`).
   - `hardcoded-colors.mjs` (`0`), `contrast.mjs` (`144/144`), `assets_credits.mjs` (`153/153` SHA-256), `licenses.mjs` (`19` gói), `npm run build && node scripts/qa/size-budget.mjs --strict-leaks`.
   - Mở server sạch (vd `5199`): chạy `fold.mjs` (`12/12`) và **`audit-ui.mjs` TOÀN BỘ 20 ROUTE × 7 KHUNG (`390x844,375x667,430x932,820x1180,1180x820,1280x800,1366x768`) × 2 THEME (`dark,light`) = 280 LƯỢT** → xác nhận **`0 CHẶN`** và **`≤ 2 NẶNG/màn`**!
   - Chạy `PERF_STRICT=1 A11Y_STRICT=1 MOTION_STRICT=1 npx playwright test --project=chromium` trên `D:\English` xanh 100%.
2. **Cập nhật hồ sơ chốt G4 & Commit an toàn:**
   - Cập nhật `docs/audit-max/BAO-CAO.md` (đủ 25/25 mục Trước `23/11` → Sau `G4`, điểm Rubric lấy `min(A, B)` từng làn, mục Rollback `PB-02`), `DECISIONS.md`, `PROGRESS.md`, `HANDOFF.md`, và `01-TRANG-THAI.md`.
   - Dọn `dist/`, `dist-e2e/`, `out/`, `test-results/`.
   - **CỰC KỲ QUAN TRỌNG:** Chỉ `git add` đích danh các file thuộc `audit-max`/code — **TUYỆT ĐỐI KHÔNG `git add .` / `git add -A` để không chạm 28 file `docs/nang-cap-max/**` & `docs/00-MUC-LUC-TONG.md` của phiên khác!**
3. **Tag, Push, Theo dõi GitHub Actions & Smoke Production:**
   - Gắn bù tag `audit-max-G0` tại `00e6cb1` (nếu chưa có) và gắn tag `audit-max-G4` tại `HEAD` của `master`.
   - `git push origin master` và `git push origin audit-max-G0 audit-max-G4`.
   - Theo dõi `gh run watch` cho tới khi cả `verify` → `deploy` → `smoke` đều **XANH 100%**.
   - Smoke test trực tiếp `https://nhatbang181.github.io/lexicon-arcade/` ở khung iPhone `390×844` (`<title>` V3, phiên bản `3.4.0` + SHA khớp ở `#/settings`, mở Hôm nay / Hub / V1 / `#/credits`, `0` lỗi console) và kiểm `git rev-list --left-right --count origin/master...master` = **`0 0`**.

---

## 4. Các mục ngoài phạm vi / Chờ Bang quyết (ghi rõ khi báo cáo cuối)
- **Speaking M5 (`[INV-S4]` 841 audio & `RELEASE_GATE=1`):** Nằm ở 2 worktree Speaking M5, khoá theo `SR-05`.
- **Dọn file legacy gốc (`X15/X16` — `.bat`, `LEXICON ARCADE.lnk`, `scripts/*.js` cũ) & `PB-10` (tải WebKit ~100 MB) & `PB-24` (branch protection GitHub):** Giữ nguyên chờ Bang quyết (`04-LUAT-CUNG.md` §9).
- **Tài liệu `docs/nang-cap-max/**` (28 file trên `D:\English`):** Giữ nguyên vẹn 100% cho giai đoạn sau G4.

---

## 5. Lệnh đối chiếu đầu phiên khi nối lại

PowerShell:
```powershell
git -C D:\English status -sb
git -C D:\English log --oneline -5
git -C D:\English rev-list --left-right --count origin/master...master
git -C D:\English worktree list
git -C D:\English-wt\PB status -sb
git -C D:\English-wt\PB log 8206ddf..HEAD --oneline
# Kiểm không còn process giữ port dev / E2E / preview:
Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { $_.LocalPort -in (@(5173) + (4180..4280) + (5199..5350) + (6200..6350)) } |
  Select-Object LocalPort, OwningProcess
```

---

## 6. Nhật ký điều phối (mới nhất ở trên; mỗi dòng ≤ 2 câu)

- 26/11 16:08 · Antigravity (Gemini 4 Carbon High) · **TẠM DỪNG & BÀN GIAO THEO LỆNH BANG:** Đã dừng sạch toàn bộ swarm worker (`r-pb`, `rv-pb-a`, `rv-pb-b` đều `killed`) và tắt sạch mọi port (`0` process). Trước đó đã merge xong **`T4-C` Chặng 2 (`1345748`/`8206ddf`, 8.71/10)** vào `master` và chạy xong 13 commit **Đợt PB** trên `D:\English-wt\PB` (`03b8cf9`: JS `#/` giảm còn `147,58 KB` gz, precache `1363,99 KiB`, `PB-07` offline 9/9 game, `PB-05` khôi phục snapshot + E2E 100%); Reviewer B đã nộp `D:\English-wt\PB\docs\audit-max\REVIEW-PB-B.md` chỉ rõ **2 lỗi CHẶN (`INP V1 = 648ms` dưới `PERF_STRICT=1`, `ErrorBoundary` tràn ngang `D5` 134px) + 1 lỗi NẶNG (`vite.config.ts` `watch.ignored` `out/**`)** — khi nối lại chỉ cần chạy Fixer PB → 2 Reviewer PB vòng 2 → Merge `PB` → Đóng Cổng G4 & Push Production.
- 26/11 10:58 · Antigravity (Gemini 4 Carbon High) · **HOÀN TẤT & MERGE `T4-C` CHẶNG 2 (`1345748`, 8.71/10) + CHẶNG 1 (`7b326c3`, 8.65/10) VÀO `master`:** Hệ Bùa `useCharms()` cho 9 game + đóng sạch 3 `test.fixme` cuối `e2e/juice.spec.ts` đạt ngay vòng 1 qua 2 reviewer độc lập (`rv-t4-c2-a` Carbon 8.84 & `rv-t4-c2-b` Hydrogen 8.74, 112/112 `audit-ui` 0/0/0, 58/58 E2E). Đã xoá worktree `T4-C` và mở `D:\English-wt\PB` triển khai Đợt PB.
- 26/11 07:21 · Antigravity (Gemini 4 Carbon High) · **TẠM DỪNG SẠCH THEO LỆNH BANG:** đã tắt toàn bộ worker & port (`0` process chạy nền). `D:\English-wt\T4-C` (`audit-max/T4-C` @ `d342d15`) hoàn tất Chặng 1 và đạt 1/2 Reviewer (`REVIEW-T4-C-B.md` = 8.78/10).
- 26/11 03:26 · Antigravity (Gemini 4 Carbon High) · **HOÀN TẤT & MERGE `T4-A` CHẶNG 2 (`cb5f372`, 8.70/10) + `T4-B` (`6f81ee1`, 8.74/10) VÀO `master`:** cả 2 làn đều qua 2 reviewer độc lập khác model (`Carbon High` + `Hydrogen High`), 0 CHẶN, 98/98 lượt `audit-ui` 0/0/0.
- 25/11 17:34 · Antigravity (Gemini 4 Carbon High) · **ĐIỂM CHUYỂN PHIÊN — Hoàn tất Pha 0–2 Kiểm định & Điều chỉnh tài liệu (`18-KIEM-DINH-TAI-LIEU.md`):** đối chiếu thực tế repo/worktree/code, test mù gói ngữ cảnh bằng `Flash` và chạy thử lại flow đạt **0 CHẶN, 0 NẶNG**.
- 25/11 16:30 · Antigravity (Gemini 4 Neon High) · **CỔNG G3 ĐẠT ✅ (`audit-max-G3` @ `88bc15a`):** `T4-A` Chặng 1 đạt **9.03/10** & **9.07/10**, đã push `origin/master` và CI xanh 100%.
- 25/11 12:47 · Antigravity (Gemini 4 Neon High) · **HOÀN TẤT ĐỢT 3 (M-Đ3, tag `milestone-dot-3`):** `T3-A` (`8.80` & `8.88`), `T3-B`, `T3-C` (`8.90` & `8.70`).
- 25/11 09:24 · Antigravity (Gemini 4 Neon High) · **HOÀN TẤT ĐỢT 2 (M-Đ2, tag `milestone-dot-2`)** & 24/11 **HOÀN TẤT ĐỢT 1 (`G0` @ `00e6cb1`)**.
