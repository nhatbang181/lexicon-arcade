# 17 · PHÁT HIỆN CHƯA XỬ LÝ (chạy thử quy trình 25/11/2026)

> Ngày 25/11/2026, Claude Code cho 2 agent mới chạy thử trọn quy trình: một agent đóng vai điều phối giao T4-B, một agent đóng vai reviewer A của T4-A. Cả hai chỉ đọc, không chạy kiểm thật.
> Mục §1 dưới đây là những gì **đã sửa ngay** (commit cùng file này). Mục §2 là những gì **chưa sửa**, để agent điều phối hoặc kiểm định tài liệu tự **xác minh lại** rồi mới quyết.
> **Đừng tin file này 100%.** Đây là phát hiện của agent, chưa ai kiểm chứng độc lập. Mỗi dòng có chỗ trích để mở ra kiểm lại. Xử lý xong dòng nào thì ghi kết quả vào cột cuối, hoặc xoá dòng đó và ghi `DECISIONS.md`.

## 1. Đã sửa ngay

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

## 2. Chưa sửa: cần xác minh và quyết

| # | Mức (agent báo) | Phát hiện | Chỗ trích | Gợi ý | Kết quả xác minh |
|---|---|---|---|---|---|
| 1 | NẶNG | Port reviewer `+5`/`+6` trùng giữa các task chạy song song (vd T4-A reviewer B 5267 = T4-B reviewer A 5267) → đo nhầm code (N-01) | `03-CAC-BUOC.md` §3 bảng port; §6; `06` §3 | Cấp dải port riêng cho reviewer theo task (vd base + 50/+51) | |
| 2 | NẶNG | Kiểm thử chung Đợt 4 bắt chạy `e2e/juice.spec.ts`, nhưng chỉ T4-A sở hữu file này; T4-B, T4-C phải chạy mà không được sửa | `TASKS.md` mục Đợt 4; `05-DO-KHO-TASK.md` | Ghi rõ chủ file, hoặc chia `juice.spec` theo game | |
| 3 | NẶNG | `docs/nang-cap-max/*` là một bộ tài liệu song song (có `04-LUAT-CUNG`, `05-DO-KHO-TASK` riêng), đang được phiên khác sửa, chưa commit. Quan hệ với `audit-max` chưa rõ | `git status` ở `D:\English` | Hỏi Bang bộ nào là nguồn; ghi vào thứ tự ưu tiên ở `00-DOC-DAU-TIEN` §1 | |
| 4 | NẶNG | Mã trùng tên khác nghĩa: D3, D4, D5, D7, D10 (LUAT giao diện vs 04-DATA dữ liệu), G1–G4 (lỗi trong 01-GAME vs cổng), X1 (luật production vs game Thi thử), P1 (luật vs mức ưu tiên) | `LUAT.md`, `04-DATA-NOI-DUNG.md`, `01-GAME.md`, `07` §2 | Đổi tiền tố một bên (vd 04-DATA → `DL-`), hoặc gói lọc theo mảng task; không sửa thì giữ ghi chú trong prompt reviewer | |
| 5 | NẶNG | Mẫu REVIEW 07 §4 mục 0 nói chấm "R1–R10 cho từng ảnh shuffle", còn `KIEM-THU` §3.2 nói R2, R4, R5, R6 | `07-QUY-TRINH-KIEM-CHEO.md` §4; `KIEM-THU.md` §3.2 | Sửa mẫu 07 §4 theo KIEM-THU (AD sở hữu) | |
| 6 | NẶNG | `02-KE-HOACH` §3 bảng model ghi "Vừa (high)" cho builder, mâu thuẫn bảng "Effort theo bước" ngay dưới | `02-KE-HOACH.md` §3 | Sửa ô bảng thành "Vừa (medium; KE-HOACH high)" | |
| 7 | NHẸ | `01-TRANG-THAI.md` lỗi thời (hash master, danh sách worktree, không có T4-A/T4-B) | `01-TRANG-THAI.md` §2, §3 | Điều phối cập nhật | |
| 8 | NHẸ | "Lệnh kiểm chung" trong TASKS.md dùng `npm run e2e` và port 5199, trái 03 §3 (06 §1 nay ghi 03 thắng, nhưng TASKS.md chưa sửa) | `TASKS.md` dòng "Lệnh kiểm chung"; `AGENTS.md` §lệnh | Sửa TASKS.md (AD) hoặc ghi chú ngay tại đó | |
| 9 | NHẸ | Skill điều phối "trình flow rồi CHỜ Bang" vs `00-DOC-DAU-TIEN` "không dừng ở cổng, chạy liên tục" | skill `dieu-phoi` BƯỚC 0 mục 7; `00-DOC-DAU-TIEN.md` dòng 4 | Ghi rõ: dự án audit-max = "chạy luôn" | |
| 10 | NHẸ | G3 gồm Recap V1 nhưng `anh-goc/` không có ảnh Recap → chấm mù không so được Recap; tên route chính xác của 4 màn không có trong gói | `anh-goc/`; `TASKS.md` Đợt 4 | Ghi route + cách vào Recap trong TASKS hoặc KE-HOACH; ghi rõ Recap chấm không mù | |
| 11 | NHẸ | Mã UX-01..12, PP-19 chỉ được định nghĩa trong báo cáo nghiên cứu (`reports/`) | gói T4-A, cảnh báo cuối mục "Việc plan gắn thêm" | Chép định nghĩa vào `09` hoặc `12-UI-UX` | |
| 12 | NHẸ | Gói 80–100 KB, vượt con số 60–100 KB nêu trong tài liệu ở vài task (T3-A khoảng 115 KB) | `node docs/audit-max/cong-cu/goi-ngu-canh.mjs <task> <vai>` | Lọc `16-GHI-CHU-BAY` theo mảng; cân nhắc bớt mục mặc định của T3-A | |
| 13 | NHẸ | Thông tin "Claude 0% tới 27/11" trong `02` §3 và `01` có thể đã cũ | `02-KE-HOACH.md` luật quota; `01-TRANG-THAI.md` | Cập nhật theo quota thực tế | |
