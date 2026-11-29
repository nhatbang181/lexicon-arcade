# 03 · CÁC BƯỚC (SOP cho điều phối)

> Làm đúng thứ tự. Mỗi bước có **điều kiện vào** và **điều kiện ra** đo được. Lệnh viết cho Git Bash trên Windows (`/d/English`), chỗ nào cần PowerShell sẽ ghi rõ.

## 1. Mở phiên điều phối

1. Đọc `00-DOC-DAU-TIEN.md`, `01-TRANG-THAI.md`, `04-LUAT-CUNG.md`.
2. Chạy lệnh đối chiếu ở `01-TRANG-THAI.md` §5. Nếu thực tế lệch file → **thực tế thắng**: sửa `01-TRANG-THAI.md` trước khi làm gì khác.
3. Kiểm máy:
   - Không còn process cũ giữ port dev/preview/E2E (`4180..4240`, `5173`, `5199..5310`, `6200..6310` — lệnh ở `01` §5). Còn thì tắt (§10).
   - Đĩa trống ≥ 10 GB. Mỗi worktree có `node_modules` khoảng 600 MB.
   - Quota từng hãng model (trong Antigravity: chạy `swarm(action="models", all=true)` để lấy danh sách ID model và % quota thật). Áp luật quota ở `02-KE-HOACH.md` §3.
4. Chọn bước kế tiếp trong `02-KE-HOACH.md` §2. Ghi 1 dòng vào nhật ký `01` §6: "Mở phiên, chạy bước Sx".

## 2. Nối lại việc dở (worktree có commit/file chưa commit)

Áp dụng cho T2-A, T2-B, T3-B lúc bàn giao, và mọi lần agent bị dừng giữa chừng.

1. **Không** `git reset`, `git checkout -- .`, `git clean`, `git stash` hay xoá file. Phần dở là công đã làm.
2. Ghi lại hiện trạng vào brief:
   ```bash
   cd /d/English-wt/<task>
   git log --oneline master..HEAD
   git status -s
   git diff --stat
   ```
3. Giao agent mới bằng prompt "Nối lại việc dở" (`06-PROMPT-MAU.md` §4). Agent đó phải:
   1. đọc diff;
   2. chạy `tsc` và test của phần đang dở;
   3. sửa hoặc hoàn thiện, rồi commit thành các commit nhỏ;
   4. sau đó mới làm tiếp phần chưa làm.
4. Nếu diff dở hỏng nặng (không biên dịch được, không rõ mục đích): agent vẫn **không xoá**. Agent commit diff đó vào nhánh phụ `audit-max/<task>-dang-do` (tạo từ HEAD hiện tại) để giữ lại, quay nhánh chính về HEAD đã commit, rồi làm lại phần đó. Ghi vào BAO-CAO.

## 3. Tạo worktree và cấp port cho task mới

```bash
cd /d/English && git fetch -q && git status -sb       # master phải sạch và = origin/master
git worktree add -b audit-max/<task> ../English-wt/<task> master
cd /d/English-wt/<task> && npm ci
```

**Bảng port cố định** (mỗi task một cặp, không dùng lại cho task khác đang chạy):

| Task | vite (audit-ui) | Playwright (`PW_PORT`) | vite preview (perf/offline) |
|---|---|---|---|
| T2-A | 5221 | 5231 | 4181 |
| T2-B | 5222 | 5232 | 4182 |
| T2-C | 5223 | 5233 | 4183 |
| FX-0 | 5224 | 5234 | 4184 |
| T3-A | 5241 | 5251 | 4191 |
| T3-B | – | – | – |
| T3-C | 5243 | 5253 | 4193 |
| T4-A | 5261 | 5271 | 4201 |
| T4-B | 5262 | 5272 | 4202 |
| T4-C | 5263 | 5273 | 4203 |
| Reviewer A của task X | vite của X + 40 | PW của X + 40 | preview của X + 40 |
| Reviewer B của task X | vite của X + 70 | PW của X + 70 | preview của X + 70 |
| Fixer task X | dùng port của builder X | | |

*(Ví dụ Đợt 4: `T4-A` rv-A `5301/5311/4241`, rv-B `5331/5341/4271`; `T4-B` rv-A `5302/5312/4242`, rv-B `5332/5342/4272`; `T4-C` rv-A `5303/5313/4243`, rv-B `5333/5343/4273` — tách biệt hoàn toàn giữa các task song song và không đụng dải `5400+`).*

**Cách dùng port (ghi nguyên văn vào brief):**
- audit-ui: `npx vite --port <vite> --strictPort` (chạy nền), sau đó `BASE_URL=http://localhost:<vite> node docs/audit-max/cong-cu/audit-ui.mjs --route <today,play/l1,...> …` (tên route gốc là `today`, game là `play/<id>` không có `/` đầu).
- E2E: `PW_PORT=<pw> PW_PREVIEW_PORT=<preview> PW_CHANNEL=chrome npx playwright test <spec>`. (`PW_PREVIEW_PORT` dùng cho `e2e/juice.spec.ts`; `perf.spec.ts` và `offline.spec.ts` tự lấy `PW_PORT + 1000`). `PW_CHANNEL=chrome` dùng Chrome cài sẵn trên máy; CI không đặt biến này.
- Không chạy `npm run e2e` trần (mặc định port 5173) hay `--port 5199`: nó có thể dùng lại server của worktree khác (`reuseExistingServer`) và đo nhầm code. **Bẫy này đã xảy ra thật** (`16-GHI-CHU-BAY.md` N-01).

## 4. Giao một task (builder)

**Điều kiện vào:**
- Task kế tiếp theo `02` §2.
- File độc quyền không chồng với task nào đang chạy. Kiểm bằng tay theo `TASKS.md` và ghi kết quả kiểm vào nhật ký.
- Worktree đã tạo, `npm ci` xong.
- **Kiểm worktree có việc dở chưa** (`git -C D:\English-wt\<task> status -s` và `git log master..HEAD`). Có commit riêng, file sửa, hoặc `KE-HOACH-<task>.md` → không phải task mới: dùng §2 và prompt `06` §4 (nối lại), **không** dùng §1. Không chắc có agent khác đang chạy ở đó → kiểm port của task (`netstat`) và hỏi lại nhật ký `01` §6 trước khi giao.
- Gói ngữ cảnh tạo từ master **đã commit sạch** tài liệu (`git status -- docs/audit-max DECISIONS.md AGENTS.md` rỗng). Gói ghi "file tài liệu chưa commit" ở dòng đầu → commit tài liệu trước rồi tạo lại.

**Các bước:**
1. Chọn model theo `05-DO-KHO-TASK.md`, effort theo bước (`02` §3 "Effort theo bước").
2. **Tạo gói ngữ cảnh** ở `D:\English` (master mới nhất):
   `node docs/audit-max/cong-cu/goi-ngu-canh.mjs <TASK> builder`
   - Lệnh báo `LỖI` (mã được trích không tìm thấy) → sửa tài liệu gốc, hoặc thêm vào `docs/audit-max/goi/them.json` mục `bo_qua` kèm lý do. **Không giao task khi gói lỗi.**
   - Task cần thêm luật mà script không tự dò ra → thêm mã vào `them.json` (`theo_task`), hoặc thêm `--them-ma A1,B2`.
   - Gói nằm ở `D:\English\docs\audit-max\goi\<TASK>-builder.md`. Gói không commit; tạo lại mỗi khi master đổi luật hoặc tài liệu.
3. Lấy prompt Builder ở `06-PROMPT-MAU.md` §1 (hoặc §4 nếu nối việc dở). Điền: mã task, worktree, port, **đường dẫn tuyệt đối tới gói**, việc chen thêm (`02` §4).
4. Giao worker:
   - Trong Antigravity: dùng `swarm(action="add", name="r-<task>", model="<id-model>", workspace="inherit", brief="...")` — **bắt buộc `workspace:"inherit"`** vì dự án quản lý worktree cố định tại `D:\English-wt\<task>` (không dùng `share`/`branch` để tránh đẻ worktree thừa). Khi đổi effort từ bước lập `KE-HOACH` (`-high`) sang bước thực thi (`-medium`), dùng `swarm(action="model", name="r-<task>", model="...-medium")` lúc worker đang `waiting`.
   - Ghi nhật ký `01` §6: "Giao <task> cho <model>, port …, gói <commit>".

**Trong lúc chờ:** không đọc transcript của agent con; chỉ nhận báo cáo cuối. Có thể chuẩn bị worktree và brief cho task kế tiếp.

## 5. Nhận báo cáo builder (AD tự kiểm, không tin suông)

Chỉ tốn khoảng 5 phút, không đọc lại toàn bộ code.

```bash
cd /d/English-wt/<task>
git status -s                                  # phải sạch (trừ file local đã biết)
git log --oneline master..HEAD
git diff --name-only $(git merge-base master HEAD)..HEAD   # mọi file phải nằm trong danh sách độc quyền
git diff --stat $(git merge-base master HEAD)..HEAD -- docs/audit-max/cong-cu docs/audit-max/LUAT.md docs/audit-max/KIEM-THU.md   # phải rỗng
grep -rn "test.skip\|it.skip\|describe.skip\|data-audit-ignore" $(git diff --name-only $(git merge-base master HEAD)..HEAD | grep -E '\.(ts|tsx|mjs)$') 2>/dev/null   # phải rỗng
npx tsc --noEmit -p . && npx vitest run 2>&1 | grep -E "Test Files|Tests "
```

- Có file ngoài danh sách độc quyền → **trả về builder** (A1, CHẶN), trừ khi đó là file AD đã cấp thêm và đã ghi `DECISIONS.md`.
- Báo cáo nói "xong" mà `git status` còn file dở hoặc test đỏ → trả về builder, không tốn lượt reviewer.

## 6. Review

**Đợt 2:** 1 reviewer, kiểm test + diff + logic + bấm thử chức năng. Prompt `06-PROMPT-MAU.md` §2.
**Đợt 3–4:** 2 reviewer **song song, độc lập**, khác model với builder; nếu được thì A và B cũng khác hãng nhau. Bắt buộc chấm mù trước. Prompt `06-PROMPT-MAU.md` §3.
- **Luật bảo mật bảng tin `swarm` trong Antigravity:** bảng tin của `swarm` là công khai cho mọi worker. Vì vậy trong brief bắt buộc dặn Reviewer A & B: **chỉ ghi điểm, bảng lỗi và phán quyết vào file `REVIEW-<TASK>-<X>.md` + `PHIEU-CHAM.md`; trên board chỉ được báo đúng 1 câu `"Đã ghi xong REVIEW-<TASK>-<X>.md"` — cấm đăng điểm số, chênh lệch chấm mù hay danh sách lỗi lên board, và cấm đọc tin nhắn của `rv-*` khác**.
**Trước khi giao:** `node docs/audit-max/cong-cu/goi-ngu-canh.mjs <TASK> reviewer`. Hai reviewer dùng **cùng một gói**, và gói được tạo từ tài liệu gốc, không từ BAO-CAO của builder. Gói reviewer có đủ rubric (`KIEM-THU` §3) và checklist soi ảnh (§4) nguyên văn.

**Tổng hợp:**
- Lấy **điểm thấp hơn** của 2 reviewer cho từng tiêu chí rubric.
- Gộp danh sách lỗi. Lỗi trùng thì lấy mức nặng hơn.
- Review không hợp lệ thì giao reviewer khác làm lại. Không hợp lệ khi: ít hơn 5 lỗi cụ thể, điểm không dẫn tên ảnh, không tự chạy lại công cụ, không chấm mù.

**Phán quyết:**
- ĐẠT: 0 CHẶN, ≤ 2 NẶNG mỗi màn, đạt ngưỡng rubric của đợt → bước 7 merge.
- TRẢ VỀ → bước 6.1.

### 6.1 Fixer
- Prompt `06-PROMPT-MAU.md` §5. Fixer là builder cũ, hoặc agent mới cùng model với builder. Agent mới thì tạo gói trước: `node docs/audit-max/cong-cu/goi-ngu-canh.mjs <TASK> fixer`.
- Thứ tự sửa: CHẶN → NẶNG → NHẸ.
- Sau fixer, AD tự chạy cổng của task (bước 5).
- **Qua cổng là dừng, không review vòng hai**. Ngoại lệ: task đợt 3–4 có đổi giao diện, hoặc lỗi gốc là CHẶN. Hai trường hợp này cần 1 reviewer xác nhận lại các lỗi đã sửa (review hẹp, chỉ kiểm danh sách lỗi cũ).
- Tối đa 3 vòng. Vòng 3 vẫn trượt → AD đổi hướng: tách task, nâng model lên tầng Mạnh, hoặc tự sửa phần nhỏ. Ghi `HANDOFF.md` "Tranh chấp" nếu cần.
- Một worker sai 2 lần cùng một việc → nâng model (luật `/dieu-phoi`).

## 7. Merge vào master

### 7.1 Trước khi merge
- Nhánh task phải chứa master mới nhất:
  ```bash
  cd /d/English-wt/<task> && git merge --no-edit master
  ```
- Xung đột thường gặp và cách giải:
  - `docs/audit-max/HANDOFF.md` (mọi task đều ghi vào): **ghép cả hai**, giữ mọi mục, thêm tiêu đề `## Từ <task>`. Không bỏ dòng nào.
  - `docs/audit-max/BAO-CAO.md` (không tạo; báo cáo cuối: `docs/plan-tong-max/REVIEW-G7-LOCK-A.md`): ghép cả hai.
  - File code: **không được xung đột** nếu luật file độc quyền được giữ. Nếu có, nghĩa là đã có người vi phạm A1 → dừng lại, tìm nguyên nhân, ghi nhật ký.
- Sau merge: `npx tsc --noEmit -p .` + `npx vitest run` + spec E2E của task, chạy **trong worktree task**.

### 7.2 Merge
```bash
cd /d/English && git merge --no-ff audit-max/<task> -m "merge: <task> <mô tả ngắn> (đợt N audit-max)"
npx tsc --noEmit -p . && npx vitest run 2>&1 | grep -E "Test Files|Tests "
```
Commit message của điều phối kết thúc bằng dòng ghi công của model đang chạy, theo quy ước của Antigravity. Nếu repo đã có dòng `Co-Authored-By` thì giữ đúng định dạng đó.

### 7.3 Sau merge
- Gộp mục "Quyết định" trong `BAO-CAO-<task>.md` vào `DECISIONS.md`, mỗi quyết định 1 dòng: `- YYYY-MM-DD · <task> (audit-max Đợt N) · <quyết định>`.
- Commit `docs(audit-max): …`.
- Ghi nhật ký `01` §6.
- Cập nhật bảng worktree ở `01` §2.

### 7.4 Merge giữa task (chỉ T3-A, T4-C)
T3-A merge sớm `fx/`, `LiveCard`, `Mascot` để T3-C gắn hiệu ứng. T4-C merge sớm API `useCharms()`.
Điều kiện merge sớm:
- phần đó có test;
- `tsc` + `vitest` xanh;
- 1 reviewer soi diff phần đó (review hẹp).

Merge xong, nhánh T3-A hoặc T4-C tiếp tục làm phần còn lại.

## 8. Push và kiểm production

Push sau mỗi mốc ở `02` §5, hoặc sau mỗi 2 task merge. Không để master lệch `origin/master` quá 1 ngày (P2).
```bash
cd /d/English && git push origin master
gh run watch $(gh run list -L 1 --json databaseId -q '.[0].databaseId') --exit-status
curl -s https://nhatbang181.github.io/lexicon-arcade/ | grep -o '<title>[^<]*'
git rev-list --left-right --count origin/master...master     # 0 0
```
- CI đỏ → **không** push thêm. Đọc log (`gh run view <id> --log-failed`), giao fixer cho task gây lỗi, ưu tiên cao nhất.
- Sau deploy, mở production ở khung iPhone 390 (Playwright hoặc trình duyệt). Vào Hôm nay → mở 1 game → trả lời 1 câu → kiểm 0 lỗi console. Đây là smoke test production; ghi kết quả vào nhật ký.

## 9. Đóng một đợt / một cổng

1. Mọi task của đợt đã merge, master đã push, CI xanh.
2. Chạy toàn bộ trên master:
   - `KIEM-THU.md` §2 (ở Cổng G4 đặt `A11Y_STRICT=1 PERF_STRICT=1 MOTION_STRICT=1` cho E2E; với mục #4 `validate:data:release`, theo `DECISIONS.md` mục D ngày 25/11 chỉ còn ngoại lệ `INV-S4` của Speaking M5 bị khoá bởi `SR-05`);
   - `audit-ui.mjs` mọi route × 7 khung (`02` §0) × 2 theme → `docs/audit-max/anh-sau/dot-<N>/`.
3. Cập nhật `docs/audit-max/BAO-CAO.md` (không tạo; báo cáo cuối: `docs/plan-tong-max/REVIEW-G7-LOCK-A.md`) theo mẫu `KIEM-THU.md` §6.
4. Cập nhật `PROGRESS.md`. Chỉ ghi ✅ khi cổng đã đạt theo số đo (Q1).
5. Ghi một dòng cho Bang (≤ 8 dòng, tiếng Việt) vào nhật ký `01` §6. Nếu đang có kênh báo cho Bang thì gửi luôn. **Không dừng chờ duyệt**; chạy tiếp đợt sau.
6. Xoá các worktree đã merge và không còn dùng: `git worktree remove ../English-wt/<task>`. Giữ nhánh để tra lịch sử.

## 10. Xử lý sự cố

| Sự cố | Làm gì |
|---|---|
| Agent con chết/bị dừng giữa chừng | Bước 2 (nối lại). Tắt process còn treo (dưới) |
| Process treo port | PowerShell: `Get-CimInstance Win32_Process \| ? { $_.CommandLine -match 'English-wt\\<task>' } \| % { Stop-Process -Id $_.ProcessId -Force }` |
| Máy khởi động lại | Kiểm `git worktree list`, `git status` từng worktree; nối lại theo bước 2 |
| Hết quota một hãng | Áp luật `02` §3. Dừng ở cổng gần nhất, ghi nhật ký |
| CI đỏ sau push | Bước 8. Không deploy đè; nếu production hỏng nặng thì rollback theo `15-PRODUCTION-BO-SUNG.md` PB-02 |
| `validate:data:release` vẫn đỏ sau T3-B | Không bật `RELEASE_GATE`. Ghi lỗi còn lại theo nhóm, giao fixer T3-B |
| Audio vượt 400 MB | **DỪNG phần đó, hỏi Bang** (`04` §9) |
| Reviewer và builder bất đồng | `HANDOFF.md` "Tranh chấp". AD quyết theo `LUAT.md` + số đo, ghi `DECISIONS.md` |
| Phát hiện agent lách công cụ (Q5) | Trả về, ghi tên agent + model vào `HANDOFF.md`. Task đó lần sau dùng model khác |

## 11. Tạm dừng theo lệnh Bang

1. Dừng mọi agent con.
2. Tắt mọi process theo bảng §10: vite, playwright, python render, ffmpeg.
3. **Không commit thay agent** và không reset.
4. Ghi vào `01-TRANG-THAI.md`: mỗi worktree có bao nhiêu commit và bao nhiêu file dở, agent đang làm gì lúc dừng, việc tiếp theo khi nối lại.
