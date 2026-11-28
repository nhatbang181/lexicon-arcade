# 09 · PLAN ĐIỀU PHỐI (`/dieu-phoi`) — Skin Studio · 8 chặng · 2 sóng skin

> Theo skill `dieu-phoi` của Bang: nhạc trưởng `gemini-4-carbon-high`; builder/fixer `gemini-4-neon-medium|high` (cấm `xhigh`, cấm `low` cho code nhiều file); kiểm cổng khác model với builder (`gemini-4-hydrogen-high` / `claude-opus-4-6-thinking` / `claude-sonnet-4-6` trong Antigravity); việc cơ học `gemini-3.8-flash-medium`. **Riêng prototype Taste Gate là việc thiết kế** → model mạnh (`claude-opus-4-6-thinking` hoặc `gemini-4-carbon-high`), không phải Neon.
> Máy: 12 luồng, 16 GB RAM → **tối đa 2 làn code nặng + 1 làn nhẹ ngoài Git** (asset/prototype).
> Chạy `swarm(action="models", all=true)` đầu phiên để lấy ID model thật (Argon gỡ 30/11/2026).
> **Atmosphere v2.1 chặng A4 (`r-a4-e2e-polish`) huỷ**, thay bằng Skin Studio. Ghi 1 dòng DECISIONS.

---

## 1. Worktree, nhánh, cổng mạng

| Làn | Đường dẫn | Nhánh | Vite | Preview/PW | Task |
|---|---|---|---:|---:|---|
| SK-A (code) | `D:\English-wt\SK-A` | `feat/skin-a` | 5460 | 4460 | r-s0a, r-s3a, r-s4-a, r-s5-paper, r-s6-lofi, r-s7 |
| SK-B (code) | `D:\English-wt\SK-B` | `feat/skin-b` | 5470 | 4470 | r-s0b, r-s3b, r-s4-b, r-s5-phonk, r-s6-pixel |
| SK-X (ngoài Git) | `D:\English-assets\skins\` | — | — | — | r-s1-asset |
| SK-T (Taste Gate) | `D:\English-wt\SK-T` | `feat/skin-taste` | 5480 | 4480 (quay video sandbox) | r-tg-paper, r-tg-phonk, r-tg-lofi, r-tg-pixel (tuần tự, mỗi lúc 1 skin) | <!-- lead-R1 -->

> Máy 16 GB: khi SK-T chạy song song SK-A + SK-B thì chỉ 1 làn được chạy Playwright tại một thời điểm (SK-T quay video xong mới tới e2e của làn khác) — nhạc trưởng xếp lịch. <!-- lead-R1 -->

- `swarm` luôn `workspace: "inherit"`, đường dẫn tuyệt đối trong brief. Worktree cũ `D:\English-wt\AT-A` (nhánh `feat/atmosphere-a` = master `5cbfe18`) có thể dùng lại làm SK-A sau khi đổi nhánh — nhạc trưởng quyết, ghi DECISIONS.
- Gộp: nhạc trưởng merge từng nhánh về `master` sau mỗi cổng; làn kia rebase trước task kế.

## 2. Cây luồng

```text
Nhạc trưởng: gemini-4-carbon-high — khoá hợp đồng, tạo GÓI NGỮ CẢNH, giữ cổng GS0..GS7 + Taste Gate, gộp nhánh

═══ CHẶNG 0 · KHOÁ HỢP ĐỒNG (bước mở khoá kiểu chung → 2 làn song song 0 đụng file) ═══
  s0-pre           Nhạc trưởng khoá trước `src/skins/_contract/types.ts` + `src/design/atmosphere/types.ts`
                   trên `master` (để 2 worktree SK-A & SK-B cùng thấy kiểu `SkinId`/`AtmosphereId` mới) <!-- peer-R1 -->
  r-s0a-contract   tokens 4 skin/di trú toàn bộ UI+provider+vite.config khỏi ocean+brainwave/
                   theme-boot/contrast/qa scripts/script gói ngữ cảnh skin     → gemini-4-neon-high
  r-s0b-core       lõi thuần: defaults, juice resolve+governor, judgement, sessionScore, rank,
                   sfxBank, beatClock + cập nhật key `AtmosphereId` ở sfx/bgmEngine (+ Vitest ≥ 90%) → gemini-4-neon-high
  rv-GS0           kiểm GS0                                                    → gemini-4-hydrogen-high
  [merge master]

═══ CHẶNG 1 · ASSET (SK-X, chạy song song từ đầu, ngoài Git) ═══
  r-s1-asset       font subset + glyph · audit license BGM cũ · beat-grid Phonk ·
                   SFX 4 skin · key art + mood board + prompt sheet · sprite Pixel ·
                   manifest + CREDITS + verify                                  → gemini-4-neon-medium
                   (art AI-gen: công cụ tạo ảnh của Antigravity; nếu không có → báo Bang gen theo PROMPTS.md)
  rv-GS1           kiểm GS1 (script + soi contact sheet + 5 kiểm slop)         → claude-sonnet-4-6

═══ CHẶNG 2 · TASTE GATE SÓNG 1 (SK-T, sau GS0, song song Chặng 3) ═══
  r-tg-paper       sandbox DEV Paper (7 khung, skin.css thật) + video 15 s có tiếng + ảnh + parity-spec → claude-opus-4-6-thinking (thiết kế)
  r-tg-phonk       sandbox DEV Phonk (7 khung, có nhạc + beat-grid thật)       → gemini-4-carbon-high (thiết kế)
                   (route `#/dev/skin-sandbox/:skin` đã được r-s0a đăng ký ở GS0; nhánh feat/skin-taste merge master sau khi Bang DUYỆT) <!-- lead-R1 -->
  rv-tg-1          2 reviewer khác model chấm rubric 10 §3 (ghi file, không đăng board) → hydrogen-high + sonnet
  ⛔ DỪNG: Bang xem video/ảnh, ghi "DUYỆT" hoặc góp ý (≤ 2 vòng sửa)

═══ CHẶNG 3 · ENGINE & SHELL (code, 2 làn) ═══
  r-s3a-shell      execute layer juice, Card Feel Kit, primitive GameCard/ChoiceCard/FlashCard/
                   HubCard/ResultCard, PlayStage, GameHud, RouteTransition, SkinPicker,
                   slot loader, skin "lite" fallback                           → gemini-4-neon-high
  r-s3b-codemod    script juice-migrate (--dry → áp) cho src/games/** + src/features/**,
                   reportAnswer ở các game có đủ dữ liệu attempt/hint, CODEMOD-TODO.md → gemini-4-neon-high
                   (bắt đầu sau khi r-s3a đã merge API juice/useSkin — hoặc chạy trên stub API đã khoá ở GS0)
  rv-GS3           kiểm GS3                                                    → claude-sonnet-4-6

═══ CHẶNG 4 · DI TRÚ BỀ MẶT NÓNG 18 GAME (2 làn, chia theo thư mục game) ═══
  r-s4-a           V1 V2 V3 R1 R2 R3 N4 + Today/Hub/Stats dùng primitive        → gemini-4-neon-medium
  r-s4-b           L1 L2 W1 W2 S1 S2 N1 N2 N3 N5 X1 + PassageView/GradingPanel → gemini-4-neon-medium
  rv-GS4           kiểm GS4                                                    → gemini-4-hydrogen-high

═══ CHẶNG 5 · TÍCH HỢP SÓNG 1 (sau khi TG Paper/Phonk có "DUYỆT") ═══
  r-s5-paper       src/skins/standard/** (tokens đã có) + slots + sound + juice theo prototype → gemini-4-neon-high
  r-s5-phonk       src/skins/phonk/** + nối beatClock vào bgmEngine (currentTrackMeta) + Cài đặt nhịp → gemini-4-neon-high
  rv-GS5           parity prototype + GS5                                       → claude-opus-4-6-thinking + hydrogen-high

═══ CHẶNG 6 · TASTE GATE + TÍCH HỢP SÓNG 2 ═══
  r-tg-lofi / r-tg-pixel   (SK-T, sandbox DEV, chạy ngay khi Chặng 5 bắt đầu)   → opus / carbon-high <!-- lead-R1 -->
  ⛔ DỪNG: Bang duyệt
  r-s6-lofi        src/skins/lofi/** + RainWindow canvas + scene lớp + chế độ ngày/đêm → gemini-4-neon-high
  r-s6-pixel       src/skins/pixel/** + ZzFX presets + typewriter dialog + world map Hub + palette phụ → gemini-4-neon-high
  rv-GS6           parity + GS6                                                 → opus + hydrogen-high

═══ CHẶNG 7 · HOÀN THIỆN ═══
  r-s7-polish      skin-perf 4 skin, a11y, reduced motion, juice level, offline/quota,
                   copy qua tuoi-teen, dọn ocean/brainwave, PROGRESS/README/CHANGELOG → gemini-4-neon-medium
  rv-GS7-A, rv-GS7-B   chấm mù khác hãng ≥ 9.0 mỗi skin                        → claude-opus-4-6-thinking + gemini-4-carbon-high
  ⛔ Bang: checklist iPhone thật (10 §5)

Song song tối đa: 2 làn code + 1 làn ngoài Git | Token ước lượng: nhiều (≈ 1.5× Atmosphere v2.1)
```

## 3. Ranh giới file từng task (0 đụng độ)

### Bước `s0-pre` (Nhạc trưởng chốt thẳng trên `master` trước khi rẽ nhánh SK-A / SK-B)
- Tạo `src/skins/_contract/types.ts` và cập nhật `AtmosphereId` + hàm `migrateAtmospherePrefs` trong `src/design/atmosphere/types.ts` (tạm giữ alias tương thích hoặc để `r-s0a` + `r-s0b` gỡ đồng bộ) để `SK-B` import được kiểu mà không cần chờ `SK-A`. <!-- peer-R1 -->

### r-s0a-contract (SK-A)
- **Được sửa/tạo:** `src/skins/_contract/{registry,validate}.ts` (+test); `src/design/atmosphere/{types.ts,index.ts,cache.ts,AtmosphereBackdrop.tsx,AmbientCanvas.tsx,AtmosphereDrawer.tsx,AtmospherePill.tsx,ThemeAccentIcon.tsx,atmosphere.test.tsx}` (gỡ `ocean`/`brainwave`, thêm khung `pixel` để `tsc` xanh), `src/app/providers/AtmosphereProvider.tsx` (di trú pref `ocean/brainwave → lofi` + dọn các nhánh điều kiện `ocean`/`brainwave`), `src/design/fx/{emit.ts,fxTier.test.ts}`, `src/features/settings/SettingsScreen.tsx` (chỉ dọn tham chiếu `ocean`/`brainwave` nếu có), `src/design/tokens.css` (4 khối màu + token vật liệu `02` §2 — Paper/Phonk/Lofi/Pixel lấy đúng bảng hex AA ở `03..06` §2 + rule `[data-reduced-motion="true"]` reset transform tĩnh), `public/theme-boot.js`, `index.html` (meta theme-color), `vite.config.ts` (thêm `LAZY_CHUNK_GLOBS`, regex `lexicon-chunks`, Workbox runtime cache `lexicon-skin-assets` + `lexicon-skin-fonts`), `scripts/qa/{contrast,hardcoded-colors,internal-jargon,size-budget}.mjs` (mở rộng), `scripts/qa/{skin-contract,font-glyph,juice-coverage,calm-zone,skin-parity}.mjs` (mới), `package.json` (scripts `qa:skin-contract`, `qa:font-glyph`, `qa:juice`, `qa:calm-zone`, `qa:skin-parity`), `docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs` (chép từ `docs/audit-max/cong-cu/goi-ngu-canh.mjs`, đổi nguồn mã sang `08-LUAT` + `02` + `03..06`, mở `GAME_IDS` đủ 18 game `V1..N5,X1`). <!-- peer-R1 --> Thêm: `src/app/routes.tsx` **chỉ** đăng ký route DEV `#/dev/skin-sandbox/:skin` theo mẫu X6 (lazy `src/skins/<id>/sandbox/index.tsx`, có stub rỗng cho 4 skin) và `src/skins/<id>/skin.css` rỗng có header. <!-- lead-R1 -->
- **Cấm:** `src/skins/_contract/defaults.ts`, `src/core/**`, `src/design/juice/**`, `src/games/**`.

### r-s0b-core (SK-B)
- **Được:** `src/skins/_contract/defaults.ts` (chủ duy nhất — 0 đụng `r-s0a`), `src/design/juice/{resolve,governor,calm}.ts` (+test), `src/design/juice/index.ts` (API + stub execute no-op), `src/core/gamification/{judgement,sessionScore,rank}.ts` (+test, export qua `index.ts`), `src/core/audio/{beatClock,sfxBank}.ts` (+test), `src/core/audio/{sfx.ts,bgmEngine.ts}` (chỉ cập nhật key `AtmosphereId` của `THEME_SYNTH_PROFILES`, `BGM_PLAYLISTS`, `AMBIENCE_TRACKS` để `tsc` xanh), `src/core/audio/{sfx.test.ts,bgmEngine.test.ts,ambientSynth.test.ts}` (bỏ `ocean`/`brainwave`). <!-- peer-R1 -->
- **Cấm:** `tokens.css`, `vite.config.ts`, `src/app/**`, `src/design/atmosphere/**`, `src/games/**`, `scripts/qa/**`.

### r-s1-asset (SK-X) — chỉ `D:\English-assets\skins\**`. Cấm mọi file `D:\English`.

### r-tg-<skin> (SK-T) — chỉ `src/skins/<id>/skin.css`, `src/skins/<id>/sandbox/**` (DEV-only), `scripts/taste/record-sandbox.mjs` (Playwright + MediaRecorder + ffmpeg; tạo ở r-tg-paper, các skin sau dùng lại không sửa), `docs/skin-studio/bao-cao/TASTE-GATE-<skin>.md` + thư mục ảnh/video `docs/skin-studio/bao-cao/taste/<skin>/` (video có thể để ngoài Git ở `D:\English-assets\skins\taste\<skin>\` nếu > 5 MB). Chuyển động demo bằng WAAPI theo tham số `02` §4/§6; xuất `parity-spec.json` + video `.mp4` có tiếng (`10-TASTE-GATE` §2). **Cấm** sửa `tokens.css` (xin nhạc trưởng nếu cần đổi hex), `src/design/**`, `src/app/**`. <!-- lead-R1 -->

### r-s3a-shell (SK-A)
- **Được:** `src/design/juice/execute.ts`, `src/design/card/**`, `src/design/shell/**`, `src/design/components/{index.ts, Button.tsx, ChoiceButton.tsx, Card.tsx, Toast.tsx, Modal.tsx, Sheet.tsx, RecapScreen.tsx, FeedbackPanel.tsx, Timer.tsx, QuestionNav.tsx, ProgressRing.tsx, AnswerInput.tsx, Mascot.tsx}` (gắn `data-ui`, chuyển phản hồi sang juice), `src/app/App.tsx`, `src/app/screens/{PlayScreen,HubScreen}.tsx` (khung + slot, bảo toàn toàn bộ `data-testid`), `src/app/routes.tsx`, `src/design/atmosphere/AtmosphereDrawer.tsx` (bỏ phần chọn không gian, link sang SkinPicker), `src/features/settings/SettingsScreen.tsx` (mục "Hiệu ứng: Đầy/Nhẹ/Tắt", "Nhịp hình ảnh", gyro opt-in), `e2e/{juice-bus,skin-perf}.spec.ts` (mới).
- **Cấm:** `src/games/**`, `src/skins/<id>/**` (trừ `_contract`), `src/core/**`.

### r-s3b-codemod (SK-B)
- **Được:** `scripts/codemod/juice-migrate.mjs`, và **chỉ các dòng lời gọi phản hồi** (`playSfx/playFoley/sfxEngine.play/emit/clearFxCanvas/haptic/numberPop/screenPunch/celebrate`) trong `src/games/**`, `src/features/**` (diff phải chỉ chứa thay lời gọi + import). `docs/skin-studio/bao-cao/CODEMOD-TODO.md`. <!-- peer-R1 -->
- **Cấm:** sửa logic game, JSX bố cục, `src/design/**`.

### r-s4-a / r-s4-b — đường dẫn tuyệt đối tách biệt 100% (0 chồng file):
- **`r-s4-a` (SK-A):** `src/games/{v1-daily-run,v2-collocation-forge,v3-paraphrase-radar,r1-tfng-judge,r2-headline-editor,r3-gap-filler,n4-input-garden}/**`, `src/games/_shared/charms/**`, `src/app/screens/{TodayScreen.tsx,HubScreen.tsx}`, `src/features/{today,stats,vocab}/**`.
- **`r-s4-b` (SK-B):** `src/games/{l1-trap-detector,l2-dictation-ladder,w1-essay-lab,w2-writing-sprints,s1-mock-examiner,s2-3-second-rule,n1-error-boss,n2-overview-forge,n3-back-translation,n5-prosody-lab,x1-exam-room}/**`, `src/games/_shared/{index.ts,vocabLoaders.ts,PassageView.tsx,ExamFrame.tsx,GradingPanel.tsx,ChartRenderer.tsx,ExplanationV2Card.tsx,HarvestSheet.tsx,PostMortem.tsx,SafeRedo.tsx,SyntacticCardList.tsx,reverse/**}`, `src/features/portfolio/**`.
- Mỗi game: thay thẻ đáp án/nút nộp/khung câu hỏi/thanh tiến độ bằng primitive (giữ nguyên `data-testid` + chiều cao fold `cardTop ≤ 80px` trên `375×667`); gắn `data-ui="passage"` cho vùng đọc dài (`PassageView` giữ 4 chế độ giấy đọc khi người học chọn tay); đồng bộ `ExamFrame` với `examLock`; xử lý hết `CODEMOD-TODO` của phạm vi mình. <!-- peer-R1 -->

### r-s5-*/r-s6-* — chỉ `src/skins/<id>/**`; ngoại lệ: `r-s5-phonk` được sửa `src/core/audio/bgmEngine.ts` (thêm `currentTrackMeta()`), `r-s6-pixel` được thêm `zzfx` (vendored ≤ 2 KB vào `src/skins/pixel/zzfx/`, ghi CREDITS + DECISIONS). Token màu đã khoá ở GS0 — muốn đổi hex phải xin nhạc trưởng (sửa tokens.css ở 1 commit riêng + chạy lại `qa:contrast`).

### r-s7-polish (SK-A, sau khi gộp hết) — mọi file, nhưng chỉ sửa theo danh sách lỗi của rv-GS6 + checklist §4.

## 4. Mỗi task: bước kiểm trước (TDD) và báo cáo
1. Đọc gói `docs/skin-studio/goi/<TASK>-<vai>.md` (do `goi-ngu-canh-skin.mjs` tạo; thiếu mã → sửa nguồn, không giao gói thiếu).
2. Viết test trước cho phần thuần (r-s0b, logic juice execute, primitive) rồi mới code.
3. Chạy đúng lệnh cổng của task ở `08` §4 trước khi báo xong.
4. Báo cáo ≤ 10 dòng (đã làm gì · file · cổng + số liệu · chỗ chưa chắc) vào `docs/skin-studio/bao-cao/BAO-CAO-<TASK>.md`; cập nhật `PROGRESS.md`.
5. Reviewer ghi `REVIEW-<TASK>-<A|B>.md` (≤ 20 KB, bảng), **không** đăng điểm lên board `swarm`, không đọc review kia.

## 5. Khi nào dừng hỏi Bang
- Taste Gate mỗi skin (bắt buộc dừng).
- Asset cần trả phí hoặc tài khoản.
- Muốn bỏ/đổi một skin, đổi phạm vi `01` §3.
- Đo iPhone thật cho thấy skin nào vượt ngân sách mà tối ưu không đủ → hỏi "cắt hiệu ứng X hay chấp nhận".
- Chi tiết nhỏ (tên biến, bố cục phụ, chọn 1 trong 2 font đã xác minh) → tự quyết, ghi DECISIONS.
