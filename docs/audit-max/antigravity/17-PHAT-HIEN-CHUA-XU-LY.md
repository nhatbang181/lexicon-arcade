# 17 · PHÁT HIỆN CHƯA XỬ LÝ (chạy thử quy trình 25/11/2026)

> Ngày 25/11/2026, Claude Code cho 2 agent mới chạy thử trọn quy trình: một agent đóng vai điều phối giao T4-B, một agent đóng vai reviewer A của T4-A. Cả hai chỉ đọc, không chạy kiểm thật.
> Mục §1 dưới đây là những gì **đã sửa ngay** (commit `0de614a`). Mục §2 đã được phiên Kiểm định tài liệu (`Gemini 4 Carbon High`) **xác minh độc lập 100% và xử lý** tại `18-KIEM-DINH-TAI-LIEU.md`.

## 1. Đã sửa ngay (lượt 1)

| Phát hiện | Sửa ở đâu |
|---|---|
| Gói reviewer chứa nhật ký `DECISIONS` có điểm G3 cũ (9.03/9.07), làm hỏng chấm mù (neo điểm) | `goi/them.json` (`plan_files` DECISIONS chỉ cho builder/fixer); phần đầu gói reviewer cấm đọc `REVIEW-*.md`, `DECISIONS` mục D, `01-TRANG-THAI` |
| `prompt-reviewer.txt` dòng 1 bảo làm ở `D:\English`, port cứng 5199, 3 khung, xung đột với 06 §3 | Viết lại `prompt-reviewer.txt`: worktree, `<VITE>`/`<PW>`, 7 khung mặc định, thư mục ảnh soi lỗi tách khỏi thư mục chấm mù |
| Bản `prompt-reviewer.txt` trong worktree cũ hơn master | 06 §3 trỏ đường dẫn tuyệt đối `D:\English\docs\audit-max\prompt-reviewer.txt` |
| Giới hạn REVIEW ≤ 10 KB không chứa nổi mẫu 07 §4 (REVIEW G3 thật dài 23–29 KB) | REVIEW mục tiêu ≤ 20 KB; bảng chấm từng ảnh để ở `PHIEU-CHAM.md` |
| Mã trùng chép 2 lần trong gói (J1, J3, B2, B5) | Script khử trùng |
| Gói đóng dấu commit HEAD nhưng đọc file trên đĩa, master đang có tài liệu chưa commit | Dòng đầu gói ghi số file tài liệu chưa commit; 03 §4 bắt commit tài liệu trước khi tạo gói |
| T4-B "như T2-B" không có lệnh kiểm riêng trong gói | Script chép thêm dòng "Kiểm thử" của task được nhắc "như …" |
| 03 §4 không kiểm worktree đã có việc dở (T4-B thực tế đang dở) | 03 §4 thêm điều kiện vào: có việc dở → §2 và prompt 06 §4 |
| 06 §1 B2 trỏ 05 §2 mục `<TASK>` nhưng T4-B không có mục này | 06 §1 B2: không có thì bước con là các bước trong KE-HOACH |
| AGENTS.md / GEMINI.md bảo đọc BAN-GIAO, 00-SPEC, 12-MASTER-PLAN trước (Antigravity tự nạp 2 file này) | Thêm ghi chú: agent con có gói thì đọc gói, luật code AGENTS §2+ vẫn áp |

## 2. Kết quả xác minh và xử lý độc lập (25/11/2026 · xem chi tiết ở `18-KIEM-DINH-TAI-LIEU.md`)

| # | Mức (agent báo) | Phát hiện | Chỗ trích | Gợi ý | Kết quả xác minh & xử lý |
|---|---|---|---|---|---|
| 1 | NẶNG | Port reviewer `+5`/`+6` trùng giữa các task chạy song song (`T4-A` rv-B `5267` = `T4-B` rv-A `5267`) → đo nhầm code (N-01) | `03-CAC-BUOC.md` §3; `06` §3 | Cấp dải port riêng cho reviewer | **ĐÚNG (+2 lỗi port mở rộng) · ĐÃ SỬA:** đổi Reviewer A = `+40`, Reviewer B = `+70` (`03` §3, `06` §2–§3), thêm `PW_PREVIEW_PORT=<PREVIEW>`, mở rộng dải quét port treo ở `01`/`03`/`16` |
| 2 | NẶNG | Kiểm thử chung Đợt 4 bắt chạy `e2e/juice.spec.ts`, nhưng chỉ T4-A sở hữu file này; T4-B, T4-C không được sửa | `TASKS.md` Đợt 4; `05-DO-KHO-TASK.md` | Ghi rõ chủ file, hoặc chia `juice.spec` theo game | **ĐÚNG MỘT PHẦN (thực tế không task Đợt 4 nào sở hữu trong `TASKS.md`) · ĐÃ SỬA:** chốt `DECISIONS.md` + `02` + `05`: `T4-A` giữ `e2e/juice.spec.ts`, `T4-B` viết `e2e/juice-listening.spec.ts`, `T4-C` viết `e2e/juice-writing.spec.ts` |
| 3 | NẶNG | `docs/nang-cap-max/*` là bộ tài liệu song song đang sửa chưa commit. Quan hệ với `audit-max` chưa rõ | `git status` ở `D:\English` | Hỏi Bang bộ nào là nguồn; ghi vào `00-DOC-DAU-TIEN` §1 | **ĐÚNG (`nang-cap-max/00` nói chạy sau G4 nhưng `21:1,6` ghi "thắng khi lệch") · ĐÃ RÀO + HỎI BANG:** đã thêm rào không đọc `nang-cap-max/**` trong suốt `audit-max` ở `00` §1, `AGENTS.md`, `GEMINI.md`; ghi mục "Cần Bang quyết" #1 ở file `18` |
| 4 | NẶNG | Mã trùng tên khác nghĩa: `D3,D4,D5,D7,D10`, `G1–G4`, `X1`, `P1` | `LUAT.md`, `04-DATA`, `01-GAME`, `07` §2 | Đổi tiền tố hoặc gói lọc theo mảng task | **ĐÚNG · ĐÃ SỬA TRONG SCRIPT GÓI:** thêm `'X1'` vào `GAME_IDS`, thêm `'P1'` vào `bo_qua` (`them.json`), ưu tiên nguồn ngoài `04-DATA-NOI-DUNG.md` cho task không phải `T3-B` trong `goi-ngu-canh.mjs` |
| 5 | NẶNG | Mẫu REVIEW `07` §4 mục 0 nói chấm `"R1–R10"` cho từng ảnh shuffle, còn `KIEM-THU` §3.2 nói `R2, R4, R5, R6` | `07-QUY-TRINH-KIEM-CHEO.md` §4; `KIEM-THU.md` §3.2 | Sửa mẫu `07` §4 theo `KIEM-THU` | **ĐÚNG · ĐÃ SỬA:** cập nhật `07-QUY-TRINH-KIEM-CHEO.md:56` thành `R2, R4, R5, R6` khớp `KIEM-THU.md` §3.2 và `tron-anh.mjs` |
| 6 | NẶNG | `02-KE-HOACH` §3 bảng model ghi `"Vừa (high)"` cho builder, mâu thuẫn bảng `"Effort theo bước"` ngay dưới | `02-KE-HOACH.md` §3 | Sửa ô bảng | **ĐÚNG · ĐÃ SỬA:** đổi ô bảng ở `02-KE-HOACH.md` §3 thành `Vừa (KE-HOACH: high; thực thi: medium)` |
| 7 | NHẸ | `01-TRANG-THAI.md` lỗi thời (hash master, danh sách worktree, không có T4-A/T4-B) | `01-TRANG-THAI.md` §2, §3 | Điều phối cập nhật | **ĐÚNG · ĐÃ SỬA:** viết lại `01-TRANG-THAI.md` khớp thực tế (`master`, `T4-A`, `T4-B` đang dở 7 file, port mới, quota mới) |
| 8 | NHẸ | `"Lệnh kiểm chung"` trong `TASKS.md` dùng `npm run e2e` và port `5199`, trái `03` §3 | `TASKS.md`; `AGENTS.md` | Sửa/ghi chú ngay tại đó | **ĐÚNG · ĐÃ SỬA:** thêm ghi chú ưu tiên port riêng `03` §3 ngay tại `TASKS.md` mục Lệnh kiểm chung, `AGENTS.md`, `00-DOC-TRUOC.md`, `BAN-GIAO-AGENT.md` |
| 9 | NHẸ | Skill điều phối `"trình flow rồi CHỜ Bang"` vs `00-DOC-DAU-TIEN` `"không dừng ở cổng, chạy liên tục"` | skill `dieu-phoi`; `00-DOC-DAU-TIEN.md` | Ghi rõ dự án `audit-max` = "chạy luôn" | **ĐÚNG MỘT PHẦN · ĐÃ SỬA:** nối rõ quy ước `"chạy luôn"` ở cả 2 bản skill `dieu-phoi` và `00-DOC-DAU-TIEN.md` §1 |
| 10 | NHẸ | G3 gồm Recap V1 nhưng `anh-goc/` không có ảnh Recap → chấm mù không so được Recap; tên route chưa rõ | `anh-goc/`; `TASKS.md` Đợt 4 | Ghi route + Recap chấm không mù | **ĐÚNG · ĐÃ SỬA:** ghi rõ tên slug `today` / `play/<id>` và quy tắc Recap + ảnh sau tương tác chấm trực tiếp không qua `tron-anh.mjs` trong `06` §3, `prompt-reviewer.txt`, `07` §4 |
| 11 | NHẸ | Mã `UX-01..12`, `PP-19` chỉ được định nghĩa trong báo cáo nghiên cứu (`reports/`) | gói `T4-A` cảnh báo cuối | Chép định nghĩa vào `09` hoặc `12-UI-UX` | **ĐÚNG · ĐÃ SỬA:** bổ sung `PP-19` vào `09-PHUONG-PHAP-HOC.md`, bảng `UX-01..12` vào `12-UI-UX.md` §8b, hỗ trợ dấu `…` trong `goi-ngu-canh.mjs` (0 cảnh báo khi tạo gói) |
| 12 | NHẸ | Gói 80–100 KB, vượt 60–100 KB ở vài task (`T3-A` ~115 KB) | `goi-ngu-canh.mjs` | Lọc bớt phần thừa | **ĐÚNG · ĐÃ SỬA:** bỏ bảng lặp đúp & gắn nhãn `ĐÃ XỬ LÝ` trong `HANDOFF.md`, lọc mã `04-DATA` trùng tên khỏi task UI → gói Đợt 4 sạch nhiễu và nạp thêm đủ `01-GAME` §5/§6.3 + `L-1..L-12` |
| 13 | NHẸ | Thông tin `"Claude 0% tới 27/11"` trong `02` §3 và `01` có thể đã cũ | `02-KE-HOACH.md`; `01-TRANG-THAI.md` | Cập nhật theo quota thực tế | **ĐÚNG (thực tế Claude 4.6 = 100%, Gemini 4 = 98%) · ĐÃ SỬA:** cập nhật `02` §3, `16` N-35 và `01-TRANG-THAI.md` kiểm động bằng `swarm(action="models", all=true)` |
