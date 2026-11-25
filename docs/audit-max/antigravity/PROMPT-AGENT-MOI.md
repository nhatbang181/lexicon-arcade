# PROMPT · Mở phiên điều phối mới trong Antigravity (kiểm định tài liệu trước, rồi mới làm)

> Bang dán khối prompt ở §2 vào một phiên **mới** trong Antigravity, mở tại `D:\English`.
> Viết ngày 25/11/2026. Tên model ghi theo `02-KE-HOACH.md` §3; kiểm lại tên đúng trong danh sách model của Antigravity trước khi chọn.

## 1. Chọn model và effort cho phiên này

| Vai | Model | Effort | Lý do |
|---|---|---|---|
| **Phiên điều phối + kiểm định (phiên này)** | **Gemini 4 Argon** | **High** | Việc phán đoán và đọc rộng: kiểm mâu thuẫn, chọn hướng, giữ cổng. Phần lớn tài liệu do Claude viết, nên một model **khác hãng** soi sẽ khách quan hơn, ít chung điểm mù. |
| Thay thế (khi bể Claude đã reset) | Claude Opus 5.5 | High | Mạnh tương đương, nhưng cùng hãng với người viết tài liệu. Hợp để điều phối hơn là để kiểm định. |
| Agent rẻ trả lời câu hỏi kiểm gói (Pha 1, tiêu chí 7) | dòng Flash | Low | Model yếu mà hiểu đúng thì gói đủ rõ. |
| Builder, reviewer, fixer Đợt 4 | theo `02-KE-HOACH.md` §3 | theo "Effort theo bước" | Thực thi theo kế hoạch: medium. Lên KE-HOACH hoặc gỡ lỗi khi kẹt: high. Reviewer: medium–high. |

Không cần chọn effort cao nhất cho cả phiên. Phiên này phần lớn là đọc và phán đoán nên High là hợp. Khi sang Pha 3 (giao việc, gộp kết quả) vẫn giữ High được, vì điều phối là việc quyết định.

## 2. Prompt (dán nguyên khối)

```
Bạn là agent ĐIỀU PHỐI kiêm KIỂM ĐỊNH TÀI LIỆU mới cho dự án D:\English: Lexicon Arcade V3, app học IELTS Academic dạng game,
1 người dùng là Bang (~6.0 → mục tiêu 8.0). Đợt nâng cấp "audit-max" đang ở Đợt 4. Dùng chế độ điều phối: skill dieu-phoi
(~/.gemini/config/skills/dieu-phoi/SKILL.md).

THÁI ĐỘ VỚI TÀI LIỆU: tài liệu do nhiều agent viết qua nhiều phiên. Coi MỌI tài liệu (luật, plan, SOP, prompt mẫu, skill,
file 17, chữ "ĐẠT" trong báo cáo, con số trong 01-TRANG-THAI) là GIẢ THUYẾT cần kiểm, không phải sự thật. Đối chiếu với thực tế:
git log/status, worktree, code, kết quả chạy lệnh. Không bắt buộc phải sửa: tài liệu đúng thì giữ nguyên; chỉ sửa khi có
bằng chứng và lợi ích rõ.

ƯU TIÊN CỦA BANG:
- Sản phẩm: 1 dữ liệu → 2 phương pháp học → 3 UI/UX → 4 tối ưu web → 5 animation. iPhone ưu tiên 1. Giữ công đã làm.
- Quy trình: chất lượng sản phẩm > hiệu năng > quota > thời gian.
- Bang muốn kết quả, không muốn bị hỏi. Chỉ dừng hỏi ở các điểm docs/audit-max/antigravity/04-LUAT-CUNG.md §9.

PHA 0 – NẮM HIỆN TRẠNG (chưa sửa gì)
- Đọc: docs/audit-max/antigravity/00-DOC-DAU-TIEN.md, 01-TRANG-THAI.md, 17-PHAT-HIEN-CHUA-XU-LY.md, skill dieu-phoi.
- Chạy: git -C D:\English log --oneline -15 ; git status ; git worktree list ; với mỗi worktree D:\English-wt\*: git status -s
  và git log master..HEAD. Kiểm có agent nào đang chạy (port đang nghe, file vừa sửa vài phút trước).
- Ghi lại: việc nào xong thật (có commit, có review), việc nào dở, ai đang làm. KHÔNG reset, xoá hay ghi đè việc dở
  (worktree T4-B có thể đang dở).

PHA 1 – KIỂM ĐỊNH TÀI LIỆU (bước cần suy nghĩ kỹ; đọc rộng, từ file lớn tới file nhỏ)
Phạm vi: docs/audit-max/** (cả antigravity/), AGENTS.md, GEMINI.md, DECISIONS.md, 2 bản skill dieu-phoi
(~/.gemini/config/skills/dieu-phoi và ~/.claude/skills/dieu-phoi), script docs/audit-max/cong-cu/goi-ngu-canh.mjs và goi/them.json.
Không thuộc phạm vi: docs/nang-cap-max/** (phiên khác đang sửa), nhưng ghi lại nếu nó mâu thuẫn với audit-max.
Chấm theo 8 tiêu chí:
 1. Đúng thực tế (so với git, code, kết quả lệnh).
 2. Mâu thuẫn giữa các file. Ghi file nào thắng theo thứ tự ưu tiên ở 00-DOC-DAU-TIEN §1, hoặc ghi là thứ tự đó cũng không phân xử được.
 3. Lỗi thời.
 4. Thiếu bước, hoặc bước không làm được trong thực tế.
 5. Trùng lặp gây lệch (một luật viết ở nhiều nơi với lời khác nhau).
 6. Cổng có đo được bằng lệnh/số không.
 7. Agent con hiểu đúng không: tạo gói `node docs/audit-max/cong-cu/goi-ngu-canh.mjs <TASK> <builder|reviewer>` cho task sắp giao;
    tự soạn 8–10 câu hỏi có đáp án lấy từ FILE GỐC; cho 1 agent model rẻ CHỈ đọc gói rồi trả lời. Sai câu nào là gói hoặc tài liệu
    thiếu chỗ đó. Kiểm thêm: gói reviewer không được chứa điểm/kết luận của lượt review trước.
 8. Hợp với Antigravity: cách bạn thật sự tạo agent con, chọn model và effort, giới hạn quota, số worker song song trên máy 16 GB RAM,
    công cụ có sẵn (xem các builtin skill của bạn). Chỗ nào quy trình viết theo kiểu Claude Code mà Antigravity làm khác thì ghi.
Xác minh từng dòng mục §2 của file 17 (đúng / sai / đúng một phần, kèm bằng chứng).
Ghi kết quả vào docs/audit-max/antigravity/18-KIEM-DINH-TAI-LIEU.md, dạng bảng:
  file:dòng | phát hiện | bằng chứng | mức CHẶN/NẶNG/NHẸ | đề xuất | quyết định (sửa / giữ / hỏi Bang) | lý do.
Thêm mục "Tốt, giữ nguyên" (những phần đã kiểm và đúng) và mục "Cần Bang quyết".

PHA 2 – ĐIỀU CHỈNH (chỉ những gì có bằng chứng; làm theo thứ tự CHẶN → NẶNG; NHẸ thì gom lại)
- ĐƯỢC sửa: plan, flow, SOP (antigravity/**), prompt mẫu (06, prompt-reviewer.txt, prompt-fixer.txt), skill dieu-phoi, script gói
  và them.json, phần hướng dẫn đọc trong AGENTS.md/GEMINI.md.
  · Sửa skill thì giữ 2 bản đồng bộ về nội dung; bản Antigravity ghi đúng cách làm của Antigravity.
  · Sửa script/them.json thì chạy `node --test docs/audit-max/cong-cu/goi-ngu-canh.test.mjs` và tạo lại gói mọi task Đợt 4
    × 3 vai; tất cả phải ra OK.
- KHÔNG được: hạ ngưỡng chất lượng, rubric, cổng, luật sư phạm/dữ liệu; đổi phạm vi task; xoá công đã làm; sửa code tính năng
  trong pha này. Thấy ngưỡng hoặc luật sai thì ghi vào mục "Cần Bang quyết" của file 18.
- Mỗi thay đổi: 1 dòng DECISIONS.md (ngày · ai · quyết định · lý do). Commit nhỏ tiếng Việt, CHỈ add đúng file bạn sửa
  (master có file của phiên khác chưa commit, vd docs/nang-cap-max/**: không đụng, không commit hộ). Không push.
- Cập nhật cột "Kết quả xác minh" của file 17, và 01-TRANG-THAI.md cho khớp thực tế.

PHA 3 – LÀM TIẾP ĐỢT 4
Theo flow đã kiểm định: skill dieu-phoi + 03-CAC-BUOC.md (giao task, review, fixer, merge). Không trình flow chờ duyệt: dự án
này chạy luôn (00-DOC-DAU-TIEN dòng 4). Trước mỗi lần giao: kiểm worktree có việc dở không, tạo gói, điền prompt 06.

BÁO BANG (ngắn, tiếng Việt, sau Pha 2 và mỗi khi qua một cổng):
- 5 phát hiện quan trọng nhất.
- Đã sửa gì (file, commit).
- Việc cần Bang quyết.
- Trạng thái từng task.
```
