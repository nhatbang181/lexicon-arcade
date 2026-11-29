# 02 · KẾ HOẠCH · 9 phase NC-0 → NC-8

> Mã task: `NCx-y`. Mỗi task chạy theo vòng đời cũ: KE-HOACH → làm → kiểm → BAO-CAO → review khác model → fixer → merge (`docs/audit-max/antigravity/03`). Worktree `D:\English-wt\NCx-y`, nhánh `nang-cap/NCx-y`.
> **Ưu tiên:** dữ liệu/đề (NC-1, NC-2) → chấm/đo (NC-3, NC-6) → game band 8 (NC-4) → Speaking (NC-5) → UI/tối ưu (NC-7). NC-8 chạy nền.
> **Cập nhật 29/11:** thẩm quyền cao nhất là `docs/plan-tong-max/04-KE-HOACH-DIEU-PHOI-TONG.md` (Chặng 0–7) + `DECISIONS.md` mục E (D-MAX-01..11). Phase NC ở file này giữ làm đặc tả chuyên đề; ánh xạ và mâu thuẫn ở `23` §6. Việc **mới** của lượt này: đợt NC-OPT ở §5 (gộp từ `22`).
> Báo cáo cho Bang mỗi phase (≤ 8 dòng), không dừng chờ duyệt (giống plan cũ). Điểm dừng hỏi Bang: `04-LUAT-CUNG.md` §9.

## 0. Điều kiện bắt đầu

| Phase | Được bắt đầu khi |
|---|---|
| NC-0, NC-1 (trừ phần app của NC1-P và NC1-Q), NC-2 (phần dữ liệu), NC-8 | **Ngay**. Chỉ đụng `scripts/data2/**`, `data-src/**`, `public/data/v2/**`, `public/audio/v2/**` (thư mục mới) và tài liệu. Không chồng file với plan cũ đang chạy. **Trước khi import nguồn kênh B (NC) hoặc build gói riêng:** AD phải ghi `DECISIONS.md` mục D (xem NC-0 bước 0), vì `DECISIONS.md` B8, `LUAT.md` C1 và SR-88 hiện cấm nội dung Cambridge và chưa cho dữ liệu NC |
| NC1-P phần app, NC1-Q | Sau khi T3-C đã merge (T3-C đang sở hữu `src/features/**`, `src/core/storage/backup.ts`) **và** AD cấp file lối vào (`src/app/routes.tsx`, mục Cài đặt), ghi `DECISIONS.md`. NC1-Q thêm điều kiện: NC6-B (Elo) và Trap Log (NC4-B) đã có API; trước đó chỉ lưu kết quả vào bảng nhập |
| NC-3 | Plan cũ đã merge T2-C (W1/W2/grading) ✅. Phần code chạy sau khi **T4-C** xong (để không chồng `src/games/w*`, `src/core/grading`); NC3-C chạy sau khi **T4-B** xong (`src/core/scoring/**` thuộc T4-B) |
| NC-4, NC-6, NC-7 | Plan cũ đạt **G4**. Lưu ý: G4 cần `KIEM-THU.md` §2 dòng 4 (`validate:data:release` 0 lỗi), hiện còn `INV-S4=841` do audio Speaking của M5 → **AD phải quyết** (miễn `INV-S4` tới khi M5 merge, ghi `DECISIONS.md`) nếu không G4 không thể đạt |
| NC-5 | G4 **và** việc M5 (S1/S2, worktree `swarm-*`) đã merge hoặc Bang cho phép tiếp quản (luật A3) |

## 1. Bản đồ phụ thuộc

```
NC-0 Chuẩn bị (license register, môi trường Python, DESIGN.md, HANDOFF)
  │
  ├─ NC-1 Dữ liệu nền từ vựng ───────────┐  (chạy ngay, song song plan cũ)
  │    NC1-A Lexicon lõi (danh sách + level + CEFR + zipf)
  │    NC1-B Định nghĩa / IPA / ví dụ / collocation / gloss Việt
  │    NC1-C Ngân hàng câu + audio người thật
  │                                       │
  ├─ NC-2 Đề & nội dung ◄────────────────┘  (cần lexicon để đo độ phủ/độ khó)
  │    NC2-A Đặc tả format 4 kỹ năng (làm TRƯỚC, nhanh)
  │    NC2-B Reading: passage + 11 dạng câu   NC2-C Listening: script 4 Part + audio đa giọng
  │    NC2-D Writing: Task 1 (7 dạng) + Task 2 + Idea Bank + bài mẫu
  │    NC2-E Speaking: ngân hàng P1/P2/P3 + khung ý + câu trả lời mẫu kiểu nói
  │    NC2-F Lắp đề Mock + nội dung Band Gates
  │
  ├─ NC-3 Chấm & hiệu chỉnh (Writing/Speaking/L-R)
  │    NC3-A Hệ mã lỗi + Harper.js + pipeline ERRANT
  │    NC3-B Gói chấm Claude + anchor + hàm hiệu chỉnh + khoảng band
  │    NC3-C Chấm L/R: bảng quy đổi có khoảng + ngân sách lỗi
  │
  ├─ NC-6 Đo lường & thích ứng (song song NC-4)
  │    NC6-A Nhật ký sự kiện + chỉ số     NC6-B Elo kỹ năng con + band estimator + FSRS optimizer
  │    NC6-C Hôm nay v2 (bù strand, việc từ lỗi) + tổng kết tuần
  │
  ├─ NC-4 Game band 8 (nâng cấp 9 game + mode mới)
  │    NC4-A V1/V2/V3   NC4-B R1/R2   NC4-C L1/L2   NC4-D W1/W2 + N1 Error Boss + N2 Overview Forge
  │    NC4-E N3 Dịch ngược + N4 Vườn input + N6 Học ngược   NC4-F X1 Exam Room (giao diện thi máy, Band Gates)
  │
  ├─ NC-5 Speaking (S1 Mock Examiner, S2 3-Second, N5 Prosody Lab, hạ tầng ghi âm/ASR on-device)
  │
  ├─ NC-7 UI/asset/animation/tối ưu cho phần mới (DESIGN.md, impeccable, ngân sách model ML)
  │
  └─ NC-8 Nền: đọc MXH định kỳ (`03`), cập nhật xu hướng chủ đề mỗi quý, video giới thiệu (tuỳ chọn)
```

**Đường găng:** NC2-A → NC2-B/C/D → NC3-B (cần bài mẫu để làm anchor) → NC4-D → cổng NC-G4.

## 2. Danh sách task (file độc quyền · việc · Done)

### NC-0 · Chuẩn bị (AD + 1 agent rẻ, ½ ngày)
- **File:** `docs/nang-cap-max/**`, `data-src/licenses/**` (mới), `scripts/data2/README.md`, `scripts/data2/requirements.txt`, `DESIGN.md` (gốc repo, mới), `docs/nang-cap-max/HANDOFF.md`, `.gitignore` (AD cấp, **chỉ thêm dòng**).
- **Việc:**
  0. **AD** ghi `DECISIONS.md` mục D: (a) dùng nguồn kênh B (NC/ND/SA) cho dữ liệu, không chỉ asset; (b) "Chế độ dùng riêng + Gói riêng" (`10b`), sửa phạm vi B8/C1/SR-88 thành "không vào repo/build/Pages/artifact"; (c) mở rộng enum `source` của `LUAT.md` C2 cho nguồn mới; (d) cách tính ngân sách audio §3b.
  1. Lập `data-src/licenses/REGISTER.md`: bảng mọi nguồn sẽ dùng (tên, URL, license, ngày kiểm, phần được ship, câu ghi công). Lấy từ `10` §2.
  2. Tạo môi trường Python cục bộ `scripts/data2/.venv` (không đụng PATH hệ thống) + `requirements.txt`: spacy, textstat, lexicalrichness, wordfreq, pandas, errant. Thêm vào `.gitignore`: `scripts/data2/.venv/`, `data-src/raw/`, `__pycache__/`, `*.lexpack`.
  3. Viết `DESIGN.md` theo `17` §1.
  4. ~~Cài `impeccable`~~ → chuyển sang NC7-A (cài npm sửa `package.json`, cần G4 + AD theo `LUAT.md` A5/SR-71). Trước đó chỉ chạy `npx impeccable` không cài.
- **Done:** 4 dòng `DECISIONS.md` ở bước 0 đã có; REGISTER đủ các dòng ở `10` §2; `python -c "import spacy, textstat, wordfreq"` chạy được trong venv; `git status` không thấy `.venv`/`data-src/raw`; DESIGN.md ≤ 200 dòng.

### NC-1 · Dữ liệu nền từ vựng (chạy ngay)
| Task | File độc quyền | Việc | Done |
|---|---|---|---|
| **NC1-A** Lexicon lõi | `scripts/data2/lexicon/**`, `data-src/lexicon/**`, `public/data/v2/lexicon/core*.json`, `scripts/validate/v2/**` (mới; ngưỡng do AD, Q4) | Ghép NGSL 1.2, NAWL 1.2, NGSL-Spoken, CEFR-J 1.6, Octanove C1/C2, wordfreq (Zipf). Lemma hoá bằng spaCy. Gán `level 1–10`, `cefr`, `cefr_source`, `zipf`, `lists[]`, `awl_like` (NAWL). Giữ ID cũ cho 2.207 từ đang có (map `vocab:<headword>`) | ≥ 12.000 lemma có level; 100% có `cefr_source` hoặc `zipf`; 0 nhãn lấy từ Oxford/EVP; 2.207 ID cũ không đổi |
| **NC1-B** Làm giàu mục từ | `scripts/data2/enrich/**`, `data-src/enrich/**`, `public/data/v2/lexicon/detail/*.json` | Từ kaikki EN lấy định nghĩa, IPA UK, ví dụ, dạng từ, nhãn register, đồng/trái nghĩa. Từ viwiktionary lấy gloss Việt (lọc nghĩa cổ). Bổ sung: ipa-dict en_UK + CMUdict (trọng âm, âm tiết), OEWN (synset), Word Atlas (collocation + audio UK, **QA bắt buộc**). LLM viết lại câu ví dụ thiếu/khuôn theo chuẩn `docs/audit-max/antigravity/10-DATA.md` §6 | 12.000 lemma có IPA UK; ≥ 95% có gloss Việt đã soát; ≥ 90% từ band ≥ 6 có ≥ 2 collocation; soi mẫu 10% lỗi < 5% |
| **NC1-C** Câu + audio thật | `scripts/data2/sentences/**`, `data-src/sentences/**`, `public/data/v2/sentences/**`, `public/audio/v2/real/**` | Tatoeba (ưu tiên CC0), VOA Learning English (loại bài AP/Reuters/AFP), Lingua Libre (CC0/CC BY-SA), LibriSpeech/VCTK clip chọn lọc. Gán CEFR câu (heuristic lexicon + CEFR-SP Wiki-Auto), độ dài, chủ đề | ≥ 20.000 câu có nguồn; ≥ 3.000 clip người thật có license từng file; phần clip trên site ≤ 60 MB (sổ ngân sách §3b), phần vượt đưa vào gói audio riêng (cần NC1-P) |

### NC-1 bổ sung (chế độ dùng riêng, `10b` §4)
- **NC1-P** Gói riêng `.lexpack`: script build ngoài repo, màn nhập/xoá gói, CI chặn file gói.
- **NC1-Q** Nhập kết quả đề làm ở web khác vào Trap Log, Elo, FSRS.
- Thứ tự: **NC1-P phần script** (`scripts/data2/private/**`, định dạng + zod schema) chạy ngay sau NC1-A. **NC1-P phần app** và **NC1-Q** chờ điều kiện ở §0 (T3-C merge, AD cấp lối vào). Chặn CI `*.lexpack` sửa `.github/**`/`scripts/validate/**` → AD làm (Q4).

### NC-2 · Đề và nội dung
- Thêm **NC2-T Xu hướng đề** (`10c` §5): chạy trước NC2-B..E để có `weights.json` (bản đầu từ forecast + MXH; thống kê Cambridge bổ sung khi Bang có gói, **không chờ**).
- Quy mô: làm đủ mục tiêu `10` §0 trước, rồi chủ đề đón đầu, rồi **mức max** (`10c` §4).

| Task | File độc quyền | Việc | Done |
|---|---|---|---|
| **NC2-A** Đặc tả | `data-src/specs/**`, `public/data/v2/specs/**` | `specs/<skill>/<type>.json` cho 11 dạng Reading, 6+ dạng Listening, 7 dạng Task 1, 5 dạng Task 2 (dữ liệu cũ có 6 `essayType`: `positive_negative` xếp vào nhóm advantages–disadvantages khi đếm, giữ ID), 3 Part Speaking: số câu, độ dài, giới hạn từ, phân bố, bẫy điển hình, giao diện máy (`11` §1) | 100% dạng có spec; spec được viết bằng lời mình, không chép đề chính thức |
| **NC2-B** Reading | `scripts/data2/reading/**`, `data-src/reading2/**`, `public/data/v2/reading/**` | Passage gốc từ sự kiện eLife/PLOS (CC BY), Wikipedia (CC BY-SA), Gutenberg (PD). Theo khung chức năng đoạn (IMRaD hoặc lịch sử/lập luận). 11 dạng câu. Blind-solve bằng model khác hãng; kiểm TFNG bằng NLI few-shot (FEVER/SNLI mẫu) | ≥ 90 passage luyện (3 dải band × 3 Part × ≥ 10) **+ 24 passage dành cho mock** (NC2-F lắp, không vào pool luyện); mỗi dạng câu ≥ 30; blind-solve khớp 100%; coverage từ theo band đạt (`10` §6) |
| **NC2-C** Listening | `scripts/data2/listening/**`, `data-src/listening2/**`, `public/data/v2/listening/**`, `public/audio/v2/listening/**`, `public/audio/v2/dictation/**` | Script 4 Part theo spec (hội thoại xã hội, độc thoại, thảo luận học thuật, bài giảng). Gắn nhãn bẫy (đổi ý, sửa số, đồng thuận 2 người, mốc thời gian, chính tả). Render đa giọng: Kokoro (bf_emma chính), Piper en_GB vctk/alba/aru/cori (giọng vùng UK), MeloTTS EN-AU (Úc). QA bằng whisper.cpp (WER ≤ 8%) | ≥ 60 episode mới cho luyện (mỗi Part ≥ 15; tổng luyện ≥ 92 kể cả 32 cũ) **+ 32 episode dành cho mock**; ≥ 1.300 câu dictation mới có MP3 (tổng ≥ 2.000, `10` §0); ≥ 25% có giọng không phải RP (Úc, Scotland, Bắc Anh); 100% có timestamp + nhãn bẫy; audio mới ≤ 200 MB (sổ ngân sách §3b) |
| **NC2-D** Writing | `scripts/data2/writing/**`, `data-src/writing2/**`, `public/data/v2/writing/**` | Task 1: dữ liệu OWID (CC BY) → 7 dạng (line, bar, pie, table, mixed, process, map), mỗi dạng ≥ 8 đề; process/map tự vẽ từ mô tả gốc. Task 2: thêm ≥ 30 đề mới (5 dạng × ≥ 6, ưu tiên dạng và chủ đề còn thiếu), gắn chủ đề. **Idea Bank** 12 chủ đề lớn. Bài mẫu band 7/8/9 (LLM viết, model khác hãng soát theo checklist band 8, cấm cliché) | Tổng (kể cả dữ liệu cũ 24 Task 1 / 60 Task 2): ≥ 56 đề Task 1, ≥ 90 đề Task 2 (khớp `INV-W4` trong `DECISIONS.md` D 21/11); Idea Bank ≥ 12 × 10 ý có dữ kiện + nguồn; bài mẫu có `review.verdict=pass` |
| **NC2-E** Speaking | `scripts/data2/speaking/**`, `data-src/speaking2/**`, `public/data/v2/speaking/**`, `public/audio/v2/speaking/**` (câu hỏi giám khảo render sẵn, ≤ 15 MB; **không** đụng `public/audio/speaking/**` của M5) | P1 ≥ 40 chủ đề × 4 câu; P2 ≥ 60 cue card; P3 ≥ 60 nhóm × 4 câu trừu tượng có `level`. `topic_trends` mỗi quý (chỉ nhãn chủ đề từ forecast). Khung ý (PEEL nói, 4 "trục lái"). Câu trả lời mẫu **văn nói** (discourse marker kiểu nói, không kiểu Writing) | Đủ số lượng; 0 câu trùng nguyên văn forecast; mẫu qua checklist "văn nói" (`11` §6) |
| **NC2-F** Mock + Band Gates | `scripts/data2/mock/**`, `public/data/v2/mock/**` | Lắp ≥ 8 bộ L+R đầy đủ (40 câu, đúng phân bố dạng, đủ giọng); 4 bộ W; 4 bộ S. Dành riêng (không dùng ở luyện tập). Nội dung 4 Band Gate (6.5/7.0/7.5/8.0) | 8 bộ L/R + 4 W + 4 S; 0 item dùng chung với pool luyện; validator xanh |

### NC-3 · Chấm và hiệu chỉnh
| Task | File độc quyền | Việc | Done |
|---|---|---|---|
| **NC3-A** Mã lỗi + Harper | `src/core/errors/**` (mới), `src/core/grading/harper/**` (mới; NC3-B không sửa thư mục này), `scripts/data2/errant/**` | Hệ mã lỗi (`12` §5) khớp ERRANT + lỗi người Việt. Tích hợp `harper.js` (Dialect.British) chạy WASM, lazy ở màn Writing. Pipeline ERRANT offline để thống kê | ≥ 40 mã lỗi; Harper gạch lỗi < 300 ms/đoạn sau khi tải; chunk Harper không vào entry |
| **NC3-B** Chấm W/S | `src/core/grading/**` **trừ** `harper/**` (sau T4-C; mở rộng `packet.ts`/`parse.ts`/`schemas.ts` đã có, không viết lại – SR-90), `data-src/anchors/**` (không ship), `scripts/data2/calib/**`. **Phụ thuộc:** anchor (a)(b) cần NC1-P (gói riêng); anchor (d) cần bài mẫu NC2-D | Gói chấm Claude theo checklist descriptor, bắt trích dẫn trước khi cho điểm, chấm 2 lần, parse zod. Anchor: ELLIPSE/PERSUADE (CC BY, xếp hạng tương đối) + bài chính chủ đã có điểm thi thật của Bang + sample chính thức chỉ dùng **cá nhân, offline** để hiệu chỉnh (không ship). Hàm hiệu chỉnh isotonic; hiển thị khoảng | Writing: MAE ≤ 0,5 trên anchor (a+b+d) (`12` §4); SD giữa các lần chấm ≤ 0,25; khoảng phủ đúng điểm thật ≥ 80% anchor; 100% kết quả có khoảng + ≥ 3 trích dẫn. Phần Speaking đo lại ở NC-G5 (cần transcript từ NC5-A) |
| **NC3-C** Chấm L/R | `src/core/band/lrRange.ts` (mới) + test. Bảng quy đổi **đã có** ở `src/core/band/tables.ts` (dùng lại, không tạo `src/core/scoring/band.ts`) | Khoảng band + "sát ngưỡng" + ngân sách lỗi theo mục tiêu, trên bảng chính thức (R2 §A3) | Unit test đúng bảng; hàm trả nhãn "7.0 · sát ngưỡng" (UI hiển thị ở NC4-B/C/F) |

### NC-4 · Game band 8 (chi tiết từng mode ở `13`)
| Task | File độc quyền | Trọng tâm |
|---|---|---|
| **NC4-A** | `src/games/v1-*/**`, `v2-*/**`, `v3-*/**` | Thẻ câu-cloze học thuật; thang Quizlet (nhận diện → gợi nhớ có gợi ý → tự viết → đặt câu); Second-encounter capture; generate-first ở V2; Daily Paraphrase (kiểu Wordle) ở V3; register slider |
| **NC4-B** | `src/games/r1-*/**`, `r2-*/**`, `src/games/_shared/PassageView.tsx` | Chế độ "Luật sư" (khoá đáp án phải có bằng chứng); Mổ đề (gắn nhãn nguyên nhân cả câu đúng-không-chắc); IMRaD/chức năng đoạn ở R2; thang thời gian 3 nấc; interleave TFNG↔YNNG; Trap Log |
| **NC4-C** | `src/games/l1-*/**`, `l2-*/**` | Dự đoán paraphrase trước khi nghe; loại bẫy mới; ngân sách lỗi 5 viên ngọc; Shadow thay vì chép; dictogloss; ladder giọng/tốc độ |
| **NC4-D** | `src/games/w1-*/**`, `w2-*/**`, `src/games/n1-error-boss/**`, `src/games/n2-overview-forge/**` | Plan Gate; feedback 2 nấc; % câu không lỗi; Connector Diet; Specificity Ladder; "Nâng câu"; Error Boss; Overview Forge (Task 1) |
| **NC4-E** | `src/games/n3-back-translation/**`, `n4-input-garden/**`, `n6-hoc-nguoc/**` | Dịch ngược 24–72h; Vườn input (Trôi/Đào, known-word meter); Học ngược 4 kỹ năng |
| **NC4-F** X1 Exam Room | `src/games/x1-*/**` (mới; plan cũ để X1 ở Đợt 5/M6 – nếu M6 đang làm ở worktree khác thì AD quyết tiếp quản như NC-5) | Giao diện thi máy, Pre-Exam Unload, dự đoán band, Band Gates, báo cáo ngân sách lỗi **sau bài** (không âm/hiệu ứng trong lúc thi, B7); đọc mock NC2-F |
Game mới vào `src/games/registry.ts`: **chỉ AD sửa file này**, gom một lần **sau khi NC4-D, NC4-E, NC4-F merge** (N1, N2, N3, N4, N6, X1); N5 đăng ký ở NC-5.
**Telemetry trước:** mọi mode NC-4 phải ghi ≥ 1 chỉ số học (`06` §E) → **NC6-A merge sớm API ghi sự kiện** (như `useCharms()` của T4-C, `antigravity/03` §7.4) trước khi NC4-* bắt đầu.

### NC-5 · Speaking (`16`)
| Task | File | Việc |
|---|---|---|
| **NC5-A** Hạ tầng | `src/core/speech/**` (mở rộng, giữ API cũ), `src/core/speech/ondevice/**` (mới) | Thêm provider ASR on-device (Moonshine qua transformers.js, chạy Web Worker) bên cạnh Web Speech hiện có; VAD bằng `@ricky0123/vad-web`; đo pause theo vị trí; lưu bản ghi cục bộ |
| **NC5-B** S1 Mock Examiner | `src/games/s1-*/**` (khi M5 xong) | 3 Part đúng thời lượng; giám khảo TTS; transcript sửa được; gói chấm FC/LR/GRA (+P proxy) |
| **NC5-C** S2 + N5 Prosody Lab | `src/games/s2-*/**`, `src/games/n5-prosody-lab/**` | Liền mạch 30/60/90 s; khung ý; Commute Monologue; minimal pairs âm cuối; shadowing chấm nhịp |

### NC-6 · Đo lường (`18`)
| Task | File | Việc |
|---|---|---|
| **NC6-A** | `src/core/telemetry/**` (mới, cục bộ) | Nhật ký sự kiện chuẩn hoá; chỉ số `18` §1 |
| **NC6-B** | `src/core/adaptive/**`, `src/core/band/**` trừ `lrRange.ts` (NC3-C; NC6-B chạy sau khi NC3-C merge) | Elo theo kỹ năng con; band estimator (khoảng, trajectory); FSRS optimizer khi ≥ 1.000 review (chạy trong Worker) |
| **NC6-C** | `src/features/today/**`, `src/features/stats/**` | Hôm nay v2: việc theo điểm yếu + bù strand; tổng kết tuần 5 phút; vòng Strand Balance |

### NC-7 · UI/asset/tối ưu (`17`)
- **NC7-A:** cài `impeccable` (dev; AD sửa `package.json`, ghi `DECISIONS.md` theo A5/SR-71) rồi soát toàn bộ màn mới bằng `impeccable` + DESIGN.md.
- **NC7-B:** ngân sách model ML/asset, LHCI.
- **NC7-C:** polish màn mới (juice theo bậc E0–E3 của plan cũ).

### NC-8 · Nền
- Đọc MXH mỗi tháng (`03`), cập nhật `topic_trends` mỗi quý.
- Tuỳ chọn: video giới thiệu bằng hyperframes (`15`).

## 3. Song song (máy 16 GB)
- **Làn dữ liệu (nhẹ, không vite):** NC1-A → NC1-B → NC2-*, chạy ngay cả khi plan cũ đang chạy 2 làn nặng.
- **Làn render audio:** NC2-C dùng CPU/GPU lâu; chạy **đêm**, một mình.
- **Làn code:** tối đa 2 làn nặng như plan cũ. NC-4 chia 6 task không chồng file → chạy 2 cùng lúc theo thứ tự A+B → C+D → E+F.

### 3a. Port cho worktree NC (bảng `antigravity/03` §3 chưa có NC)
Task code thứ k dùng **vite = 5400 + 10·k**, Playwright = +1, vite preview = +2; reviewer +5/+6/+7; fixer dùng port của builder. Task dữ liệu không cần port.
k: NC1-P 0 · NC1-Q 1 · NC3-A 2 · NC3-B 3 · NC3-C 4 · NC4-A 5 · NC4-B 6 · NC4-C 7 · NC4-D 8 · NC4-E 9 · NC4-F 10 · NC5-A 11 · NC5-B 12 · NC5-C 13 · NC6-A 14 · NC6-B 15 · NC6-C 16 · NC7-A 17 · NC7-B 18 · NC7-C 19. Kiểm port treo trong dải **5199–5600** (không chỉ 5199–5240).

### 3b. Sổ ngân sách audio site công khai (trần 400 MB, `10b` §0)
> **Đã bỏ 29/11 (D-MAX-01, D-MAX-11):** không còn trần 400 MB. Lõi M0–M5 giữ `.mp3` 48 kbps mono trong repo; kho mở rộng `.m4a` AAC-LC 48 kbps 24 kHz ở `D:\English-vault` qua `/vault/*`. Ràng buộc thay thế: cầu chì đĩa `D: ≥ 8 GB` (`plan-tong-max/01`). Bảng dưới chỉ giữ để tra lịch sử.
| Phần | Trần |
|---|---|
| Hiện có (`public/audio`, 25/11) | 87 MB |
| Dự phòng audio Speaking của M5 | 30 MB |
| NC2-C listening + dictation v2 | 200 MB |
| NC2-E câu hỏi giám khảo | 15 MB |
| NC1-C clip người thật trên site | 60 MB |
| **Tổng** | **392 MB** |

Định dạng giữ **MP3 mono 48–64 kbps** (`DECISIONS.md` L-6) cho tới khi AD đổi L-6 và kiểm opus trên iPhone thật. Mỗi lô ghi dung lượng còn lại vào `HANDOFF.md`. Phần vượt → gói audio riêng (`10b` §0). Cách chia này cần AD xác nhận (NC-0 bước 0d).

## 4. Cổng
| Cổng | Khi | Đo |
|---|---|---|
| **NC-G1 Dữ liệu nền** | Hết NC-1 | Số liệu Done của NC1-A/B/C; REGISTER đủ; `npm run validate:data:v2` exit 0 (validator v2 ở `scripts/validate/v2/**` do NC1-A viết, AD đặt ngưỡng và thêm script vào `package.json`, `18` §5); `validate:data:release` không thêm lỗi mới (ngoài `INV-S4` của M5) |
| **NC-G2 Đề** | Hết NC-2 | Số lượng ở §2; blind-solve 100%; WER audio ≤ 8%; spec phủ 100% dạng; soi mẫu đạt; sổ ngân sách §3b không vượt |
| **NC-G3 Chấm** | Hết NC-3 | Writing: MAE ≤ 0,5; SD giữa các lần chấm ≤ 0,25; khoảng phủ ≥ 80% anchor; khoảng hiển thị; Harper lazy |
| **NC-G4 Game band 8** | Hết NC-4 + NC-6 | Mỗi mode mới/nâng cấp đạt rubric ≥ 8,5 (2 reviewer chấm mù) **và** có ≥ 1 chỉ số học (`18`) chạy được; E2E chéo: lỗi ở W1 → Error Boss → V1. Mode mới không có ảnh gốc ở `anh-goc/` → chỉ áp ngưỡng tuyệt đối, bỏ điều kiện "hơn ảnh gốc ≥ 3"; mode nâng cấp tại chỗ so với ảnh chụp lúc đạt G4 |
| **NC-G5 Speaking** | Hết NC-5 | Ghi âm/ASR chạy trên iPhone thật ở chế độ cài app (**Bang tự chạy checklist `16` §5**, agent không điều khiển iPhone); pause phân loại; P chỉ là proxy, ghi rõ; MAE chấm Speaking trên anchor S |
| **NC-G6 Cuối** | Hết NC-7 | Toàn bộ `KIEM-THU.md` §2 đạt (25 dòng cũ + dòng mới AD thêm theo `18` §5); ngân sách hiệu năng giữ; báo cáo cuối cho Bang |

## 5. Đợt NC-OPT · tối ưu ở quy mô mới (gộp từ `22-TOI-UU-MAX.md`, kiểm code HEAD `b6e01d7` ngày 29/11)

> Thay §13.4 của `22`. Các dòng "Đã xong" giữ để agent không làm lại. Mỗi việc còn mở là một task code: worktree `D:\English-wt\OPT-n`, port theo §3a với k = 20 + n.

| Mã | Việc | Ưu tiên | Trạng thái 29/11 | File độc quyền · Done |
|---|---|---|---|---|
| OPT-0a | Audio stream 206 không vào cache → nạp trước nguyên file 200 | P0 | **Đã xong** | `src/core/audio/warmAudio.ts` (+ test `:91`), `vite.config.ts:451-478` (`rangeRequests` + chặn 302/HTML) |
| OPT-0b | `maxEntries` 200 đẩy shard dữ liệu khỏi cache | P0 | **Đã xong** | Tách `lexicon-data` 250 / `lexicon-vault-shards` 300 / `lexicon-audio` 1 500 / `lexicon-vocab-media` 500 |
| OPT-0c | Gọi `navigator.storage.persist()` | P0 | **Đã xong** | `src/app/App.tsx:131-140` (standalone), `src/core/storage/backup.ts:314` (nút Cài đặt) |
| OPT-0d | CSP chặn WASM + chặn tải model | — | **Huỷ** (không còn là lỗi) | D-MAX-03 + D-MAX-10: không WASM, không model trong trình duyệt; CSP giữ `script-src 'self'`, `connect-src 'self'` |
| OPT-1 | Nhập `.lexpack` theo luồng: `Blob.slice`, lô 500 hàng, bảng `importJobs` tiếp tục được, kiểm quota trước, rollback (`22` §3.6) | P0 | **Đã xong 29/11** (`7875fa5`): `lexpackStream.ts` NDJSON, lát 4 MB / gzip stream, lô 500, job `kv[byod_import_job:*]` tiếp tục được, kiểm quota, rollback; `scripts/vault/lexpack-ndjson.mjs` đổi gói cũ + tạo gói giả | `src/features/byod/**` · gói giả 300 MB nhập xong, đỉnh heap ≤ 150 MB, khoá máy giữa chừng rồi tiếp tục được |
| OPT-2 | Cờ thoát sạch + dấu tác vụ nặng → `diag` (phát hiện jetsam, `22` §11.1–2) | P0 | **Đã xong 29/11** (`34ee8c0`): `src/core/diagnostics/cleanExit.ts` + `withHeavyTask`; E2E `e2e/lexpack-import.spec.ts` (SCALE_E2E) qua | `src/core/diagnostics/**` · E2E giả kill (đóng tab khi `alive`) ghi được 1 dòng `unclean-exit` |
| OPT-3 | Chỉ mục cột lexicon + shard 250 mục + LRU 6 shard (`22` §2.2–2.3), áp cho kho từ vault | P0 | **Đã xong 29/11** (`e388116`): builder vault đã ra `lex-idx` 137 KB gz + 66 shard × 250; LRU 6; cổng `npm run qa:vault-shards`. Shard reading/listening > 150 KB chỉ cảnh báo | `scripts/data2/export*` + `src/core/data/loadShard.ts` · `lex/idx` ≤ 150 KB gz; V1 mở ≤ 3 shard; mỗi shard ≤ 150 KB gz |
| OPT-4 | Tên file dữ liệu có hash + `manifest.json` (NetworkFirst 3 s) + dọn cache theo manifest (`22` §2.1, §8) | P1 | **Đã xong 29/11** (`e12dcf2`): giữ tên file, phiên bản = `?v=<sha12>` theo manifest; manifest NetworkFirst 3 s (`lexicon-manifest`); `pruneByManifest` dọn IDB + cache; cổng kiểm sha từng shard + mồ côi | exporter + route Workbox · `validate:data:v2` kiểm hash khớp, không file mồ côi |
| OPT-5 | Tách cache audio lõi và audio vault: `lexicon-audio` (lõi) và `lexicon-vault-audio` (không dùng `ExpirationPlugin` cho gói riêng; chỉ xoá khi người dùng bấm) | P1 | **Đã xong 29/11** (`284af19`): route + cache `lexicon-vault-audio` không expiration; `warmAudio` chia theo đường dẫn; test 2 000 file vault không đẩy audio lõi | `vite.config.ts` (AD cấp) · phát 2 000 file vault không đẩy audio lõi ra khỏi cache |
| OPT-6 | Sprite audio theo shard cho vocab/dictation (1 Howl/sprite, `22` §5.3) | P2 | **Đã xong 29/11** (`622463d`): vocab 2 207 file → 9 sprite (sinh lúc `npm run build`, không commit); V1 phát clip, bỏ HEAD từng file. Dictation chưa đổi (L2 dùng trackPlayer) | `scripts/audio/**` + `src/core/audio/**` · số request V1 10 câu ≤ 3 audio |
| OPT-7 | CI quy mô mới: `size-budget` thêm ngưỡng shard, `e2e/long-session.spec.ts` (nightly), `e2e/lexpack-import.spec.ts` (`22` §10.2) | P1 | **Đã xong 29/11** (`8d7282f`): `e2e/lexpack-import.spec.ts`, `e2e/long-session.spec.ts` (chỉ chạy khi `SCALE_E2E=1`), job CI `scale` theo lịch/nhãn PR `scale`; ngưỡng shard ở `qa:vault-shards` | `scripts/qa/**`, `e2e/**` · 3 cổng mới chạy theo nhãn/lịch, verify thường ≤ 6 phút |
| OPT-8 | Thanh dung lượng theo tầng ở Cài đặt (đếm `Content-Length` lúc `put`, không duyệt `cache.keys()`), nút "Giải phóng" theo thứ tự `22` §4.3 mục 5 | P2 | **Đã xong 29/11** (`6121581`): `cacheIndex.ts` cộng size lúc `put`, `StorageTierPanel` ở Cài đặt (Đo lại / Giải phóng theo thứ tự, không đụng gói riêng + dữ liệu học) | `src/features/settings/**` · hiện đúng ±5% so với `estimate()` |

**Trạng thái 29/11 tối:** đợt NC-OPT xong 8/8 (Antigravity hết quota ⇒ Claude làm theo luật chuyển hãng của dieu-phoi). Kiểm: vitest 1 075/1 075, build + size-budget xanh, E2E V1/offline/daily-loop 18/18, E2E quy mô (gói 40 MB, unclean-exit, phiên dài 4 vòng) qua. **Chưa kiểm:** gói 300 MB trên iPhone thật, sprite trên Safari iOS.

Không làm (đã huỷ theo D-MAX): nới CSP `'wasm-unsafe-eval'`, worker ASR + vòng đời model, `codec-probe` opus (đã chốt `.mp3`/`.m4a`), phương án tự host/HF model, OPFS kho tạm.
