# Biên Bản Kiểm Định Độc Lập Cổng `G2` — `D:\English-vault\`

- **Người kiểm định:** `rv-g2` (độc lập, chỉ đọc dữ liệu & chạy kiểm tra, không sửa kho dữ liệu)
- **Ngày kiểm định:** `2026-11-26`
- **Căn cứ đối chiếu:** [03-LUAT-BAY-CONG-DO.md](file:///D:/English/docs/plan-tong-max/03-LUAT-BAY-CONG-DO.md) §1 (`INV-DATA-01/02`, `INV-DISK-01`) & §3 (`Cổng G2`), [01-KIEN-TRUC-VAULT-DATA-MAX.md](file:///D:/English/docs/plan-tong-max/01-KIEN-TRUC-VAULT-DATA-MAX.md) §3–§4.

---

## 1. Kết Luận Tổng Thể

> **PHÁN QUYẾT: ĐẠT CÓ ĐIỀU KIỆN (CONDITIONAL PASS — Cổng `G2` text/schema/shards ĐẠT 100%; cần bổ sung render audio `.m4a` cho các mục `tts_pending` & lọc HTML prompt ở `reading_passages_v2` trước khi đóng Chặng 4–5 / `INV-DATA-02`).**

- `validate_vault_release.py` trả mã thoát **`0`** (`100% GREEN` trên cả 3 mảng `LEX`, `LR`, `WS/BOSS`, `INV-DISK-01`, SHA-256 toàn bộ manifest/shards, `0` CJK rò vào trường tiếng Việt, `0` dòng rỗng).
- Kiểm tra ngẫu nhiên **50 mẫu độc lập** + quét chéo toàn bộ trường cấu trúc (`evidenceSpan`, `R3`, `syntacticCards`, `groundTruthTable`, `errorSpan`, `audio.status`) xác nhận dữ liệu nền vững, nhưng phát hiện **5 điểm cần lưu ý** khi nối vào Chặng 3–5 (chi tiết ở Mục 4).

---

## 2. Kết Quả Chạy `validate_vault_release.py` (Mã Thoát = `0`)

Lệnh chạy: `D:\English-vault\.venv\Scripts\python.exe D:\English-vault\00_scripts\validate_vault_release.py` → `EXIT_CODE=0`.

| Miền / Bất biến | Chỉ số đo được | Ngưỡng Cổng `G2` | Trạng thái |
|---|---|---|---|
| **`INV-DISK-01`** | Ổ `D:` trống **`32.26 GB`** | `>= 8.0 GB` | ĐẠT |
| **`LEX`** (`shard-manifest.json`) | Lexicon **`16,500`**, Paraphrase **`2,600`**, Confusables `344`, Precision Duels `874`, Register Triples `336` | `>= 15,000` / `>= 2,000` | ĐẠT |
| **`lex-idx.json.gz` & Shards** | **`137.2 KB`** (`140,500 B`), **`66/66`** shards khớp SHA-256 | `<= 150 KB`, 100% SHA-256 | ĐẠT |
| **`LR`** (`lr-manifest.json`) | Gold **`18`** (`235` câu), Reading mở **`276`** (`3,665` câu), Listening **`100`** (`83%` ngoài RP), Dictation **`3,250`**, Garden **`320`**, **`28/28`** shards SHA-256 | `>= 1` / `>= 150` / `>= 90` (`>=25%` non-RP) / `>= 3,000` / `>= 300` | ĐẠT |
| **`WS / BOSS`** (`ws-manifest.json`) | Task 1 **`84`** (`7` dạng×`12`) + Task 2 **`120`** = **`204`**, Anchors **`70`** (`24` Examiner Sprint), Idea Bank `120`, W2 Sprints (`320/160/130/420`), N3 **`130`**, Boss **`48`** mã / **`960`** mồi / `15` chẩn đoán, **`33/33`** shards SHA-256 | `>= 120` Writing / `60` Anchors / `>= 45` Boss / `>= 900` mồi | ĐẠT |
| **Speaking & Prosody** | Speaking **`513`** (P1 `42` chủ đề/`169` câu, P2 `64` thẻ, P3 `280` câu), S2 Monologue `128`, Master Stories **`15`** phủ `64/64` Cue Cards, N5 Prosody (`120` cặp tối thiểu, `560` trọng âm, `320` shadow) | `>= 460` Speaking / `15` Stories (`>= 55` thẻ) / `120`+`500`+`300` N5 | ĐẠT |
| **Vệ sinh toàn kho** | `0` CJK (`[\u4e00-\u9fff]`) lọt trường Việt; `0` dòng rỗng; `0` câu Reading thiếu `evidenceSpan` | `0` lỗi | ĐẠT |

---

## 3. Kết Quả Kiểm Định Độc Lập 50 Mẫu Ngẫu Nhiên (`seed=20261126`)

| Tập dữ liệu | Số mẫu | Kết quả kiểm tra thực tế |
|---|---|---|
| `lexicon_15k.jsonl.gz` | **10** | 10/10 đủ `headword`, `pos`, `cefr`, `ipaUk`/`ipaUs`, `examples`, `meaningVi` sạch CJK (vd: `exclusively`, `intensive`, `modernisation`, `novice`). Lưu ý toàn kho có `1,528/16,500` (`9.26%`) dùng `meaningViSource="en_fallback"`. |
| `paraphrase_pairs_2k.jsonl.gz` | **5** | 5/5 đủ `sourcePhrase`, `targetPhrase`, `tier`, `registerDiff`, `nuanceNoteVi` (`0` CJK). Phát hiện 1 mẫu (`para2k:2196` `'beak' -> 'bill'`) dịch nghĩa phụ `'bill (hoá đơn)'` thay vì `'mỏ chim'`. |
| `cambridge_gold_reading.jsonl.gz` | **5** | 5/5 bài (`road_ac_t5_p1`, `t6_p3`, `t4_p3`, `t2_p3`, `t2_p1`) khớp cấu trúc `paragraphs[].label` (`A, B, C...`). Quét toàn bộ `18` bài (`235` câu): **`235/235`** `evidenceSpan.quote` trùng khít 100% `paragraph.text[start:end]`; `90` `syntacticCards` đều rút gọn thực sự (`0` câu bị copy nguyên văn `fullSentence`). |
| `reading_passages_v2.jsonl.gz` | **10** | Lấy 7 bài có nhóm `R3` + 3 bài khác (`sal_*`, `irf_*`, `rp_*`). Quét toàn bộ `276` bài (`3,665` câu): **`3,665/3,665`** `evidenceSpan.quote` khớp chính xác 100% đoạn văn; `1,380` `syntacticCards` sạch (chỉ `6/1,380` trùng `fullSentence`). Toàn bộ `1,335` câu thuộc nhóm `R3` đều có `preScanPosHint` và `answer.acceptedAnswers[]` (có biến thể UK/US như `['fertilisers', 'fertilizers']`). Phát hiện rò HTML attribute trong `prompt` ở các bài `open:sal_*` (chi tiết Mục 4). |
| `writing_task1_70.jsonl.gz` | **5** | 5/5 mẫu (`w1:004` bar, `w1:023` map, `w1:059` mixed, `w1:044` pie, `w1:024` map) đều có `groundTruthTable` khớp đúng đề, `groups >= 2`, `keyFeatures` (4–5), `distractorFeatures` (2). Kiểm thêm `w1:019` (`process`) có bảng các bước `StageId/StageLabel` đầy đủ; `w1:044` tổng 5 nước = `100.0%` mỗi năm, chỉ câu đề hơi lặp chữ (`"relative proportional share of percentage of"`). |
| `writing_calibration_anchors_60.json` | **5** | 5/5 mẫu (`Band 6.0 → 8.0`) đủ 4 điểm tiêu chí `TR/CC/LR/GRA`, `3/3` `evidenceQuotes` khớp nguyên văn trong `essay`, và có `capReasonVi` tiếng Việt tự nhiên. |
| `error_boss_baits_900.jsonl.gz` | **5** | 5/5 mẫu (`MORPH-ADV-MOD-VERB`, `SYN-COMMA-SPLICE`, `MORPH-NOUN-VERB-CONF`, `SYN-BECAUSE-SO`, `PREP-IN-TIME-PERIOD`) có `errorSpan` nằm nguyên văn trong `wrongSentence`, có `fixedSentences[]` đúng và `explainVi` rõ ràng. |
| `story_chaining_map_15.json` & `n5_prosody_bank.json` | **2 + 3** | 2 Master Stories (`MS-07`, `MS-02`) đủ `personalizationSlotsVi`, `universalC1Chunks`, `mappedCueCards` + `pivot4Steps`. 3 mẫu N5 (`mp:107` `process/processes`, `stress:448` `irreversible` có ARPAbet + IPA, và 1 câu shadowing có `/` + `**IN ĐẬM**`) hợp lệ. |

---

## 4. Các Điểm Nhỏ Cần Lưu Ý Khi Nối Vào Chặng 3–5

1. **[QUAN TRỌNG · `INV-DATA-02`] Kho `04_dist_shards/audio/` hiện đang TRỐNG (`0` file):**
   - Trong `00_scripts/` chưa có script `render_multi_accent_audio.py`. Hiện chỉ có **`37/100`** episode Listening và **`619/3,250`** câu Dictation mang `audio.status = "ready"` (trỏ tới file `.mp3` cũ ở `D:\English\public\audio\...` — đã xác nhận tồn tại `37/37` và `619/619`).
   - Còn **`63/100` Listening, `2,631/3,250` Dictation và audio sprite của `N5`** đang gắn `status = "tts_pending"`, chưa có file `.m4a`. Ngoài ra `12,346` từ vựng trỏ `media` về `word-atlas/...` hiện nằm ở `02_raw_open\lex_sources\word-atlas\` (`22,929` file).
   - **Khuyến nghị nối Chặng 4–5:** Trước khi bật các item `tts_pending` trong `L1/L2/N5`, cần chạy pipeline render `.m4a` (`48 kbps AAC-LC`) vào `04_dist_shards/audio/`, hoặc bộ nạp Chặng 3–5 phải lọc theo `audio.status === 'ready'` / fallback TTS web để không vi phạm `INV-DATA-02` (*0 câu câm*).

2. **[NHẸ–VỪA · Chặng 4 `R1/R2/R3`] `592` câu `reading_passages_v2` dính mảnh HTML ở `prompt`:**
   - Quét toàn bộ `3,665` câu trong `reading_passages_v2.jsonl.gz` thấy **`592` câu** (thuộc **`160` bài** nguồn `open:sal_*`) còn sót chuỗi HTML attribute trong `q.prompt` (vd: `'id="q9-anchor">\n ... <div class="question-item" id="q10-anchor">'`).
   - Đồng thời mỗi câu hỏi dùng khóa `qid` và `number` (không có khóa `id`), và tên trường đoạn văn là `paragraphs[].label` (không phải `id`). Worker `r-4b` cần chuẩn hóa / strip HTML khi hiển thị hoặc làm sạch trước ở `reading_passages_v2` + `reading-shard-*.json.gz`.

3. **[NHẸ · Chặng 3–4 `R3`] Cấu trúc lồng của `acceptedAnswers` và `wordLimit`:**
   - Trường `acceptedAnswers` nằm bên trong `q.answer.acceptedAnswers` (chứ không ở cấp gốc `q.acceptedAnswers`).
   - `519/1,335` câu thuộc nhóm `R3` không có `wordLimit` (`table_completion: 280`, `summary_completion: 151`, `short_answer: 88`) — nhiều câu là chọn chữ cái `A/B/C` (vd `open:sal_p3-low-07` `table_completion` có `key: "A"`). Chặng 4 `R3 Gap Filler` cần phân biệt rõ câu điền từ tự do (`wordLimit` có giá trị) với câu chọn mã chữ cái/word-bank.

4. **[NHẸ · Chặng 3–4 `V1/V3`] `1,528` từ `en_fallback` & vài chú thích `paraphrase` đa nghĩa:**
   - `1,528/16,500` (`9.26%`) mục `lexicon_15k` dùng định nghĩa tiếng Anh tạm trong `meaningVi` (`meaningViSource = "en_fallback"`), và một số ít `nuanceNoteVi` sinh tự động bị lệch nghĩa từ đa nghĩa (vd `para2k:2196` `'beak' -> 'bill (hoá đơn)'`). Có thể lọc/bổ sung dịch Việt ở đợt làm giàu sau mà không chặn Chặng 3.

5. **[NHẸ · Chặng 5 `N5`] Dấu gạch ngang nối chữ trong `shadowingSentences`:**
   - `21/320` câu shadowing có dấu `—` nối liền 2 từ trong cặp dấu đậm (vd `**ALL—JUST**`, `**MUCH—STANDING**`). Bộ tách token ở `N5 Prosody Lab` nên tách trên `[—–]` để không ghép nhầm 2 từ thành 1 thẻ nhịp.
