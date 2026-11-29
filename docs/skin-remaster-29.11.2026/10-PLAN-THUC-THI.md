# 10 · PLAN THỰC THI — Skin Remaster v3, 3 skin mức MAX (29.11.2026)

> Phạm vi: **`standard` (Phòng thi giấy) · `lofi` (Góc học mưa) · `pixel` (Hành trình Pixel)**. Phonk gỡ (`03-GO-PHONK.md`).
> **Thực thi bằng Claude** (Bang 29/11) theo `DIEU-PHOI-CLAUDE.md` — phân vai Opus/Sonnet/Haiku/Fable, tuần tự từng task, chất lượng trước tốc độ. Reviewer mù luôn **khác model** với builder.
> Mọi task Taste Gate / tích hợp phải áp **`13-GAME-FEEL-MAX` §10 (luật khoa học học tập L-01…L-08)** và các ý tưởng **§11 (I-01…I-12)** của skin đó.
> Chế độ chạy: Bang chốt *"cứ làm all xong rồi chấm sau"* → chạy liền mạch; `GA-ART` **không chặn**.
> Mỗi task giao qua gói ngữ cảnh nguyên văn: `node docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs <TASK> <builder|reviewer|fixer>` (T0.4 cập nhật công cụ này trước).

## Bản đồ phụ thuộc
```
Đợt 0 (SK-A: sửa GS3+GS4 → gỡ Phonk → công cụ đo) ───────────────┐
Đợt 1 (tải nguồn + âm thật) ──┐                                   │
                              ├─ Đợt 3 (Taste Gate v3, SK-T) ─────┼─ Đợt 4A (Paper ∥ Lofi → GS5) ─ Đợt 4B (Pixel → GS6) ─ Đợt 5 (GS7)
Đợt 2 (art + nướng) ──────────┘   Paper → Lofi → Pixel            │
                                                                  └─ Đợt 4 cần Đợt 0 xong trên master
```
Đợt 0, 1, 2 chạy song song (khác worktree/thư mục). **Playwright chỉ 1 worktree tại 1 thời điểm** (RAM 16 GB). Ghi file đang giữ vào `docs/skin-studio/bao-cao/TRANG-THAI-v3.md` trước khi làm (`12` §6).

---

## Đợt 0 — Nền móng (worktree `SK-A`, nhánh `feat/skin-a`)
| Task | Việc | Xong khi |
|---|---|---|
| **T0.1** | Sửa 4 lỗi CHẶN `docs/skin-studio/bao-cao/REVIEW-GS4.md`: (1) `#/settings` tràn 14px @375×667 (`SettingsScreen.tsx` WIP — xem `git diff` trước, + `SkinPicker.tsx`); (2) L1/L2 khôi phục `popTexts` `+5 XP`/`XP` + SFX `highlight` qua `juice(...)` (`execute.ts` + L1/L2); (3) `PlayScreen.tsx:300` bỏ `calm` trên `<main>` cho W1/W2 + `PlayStage.tsx:35-44` 1 cây JSX ổn định; (4) `skin-perf` V1 `over33Pct ≤ 4.5%`, `answerLong100To150 ≤ 1` PASS 2/2 lượt liên tiếp — **không nới ngưỡng** | `npx playwright test` 121/121 (trừ spec Phonk sẽ gỡ ở T0.3 — ghi rõ); `REVIEW-GS4.md` = ĐẠT |
| **T0.2** | Merge `master` (commit luôn các file docs đang dở: `PROGRESS.md`, `docs/skin-studio/PROMPT-BAN-GIAO-CLAUDE.md`, `bao-cao/REVIEW-GS3/4.md`, `goi/*`, thư mục `docs/skin-remaster-29.11.2026/`), rebase `SK-A`, `SK-B`. **Thứ tự cứng: T0.1 → T0.2 → T0.3** | — |
| **T0.3** | **Gỡ Phonk** theo `03-GO-PHONK.md` §2 (28 file) + di trú `phonk → lofi` + test; `git rm src/skins/phonk`; asset Phonk sang `_luu-tru\phonk\`; ghi `D-SK-12..16` vào `DECISIONS.md`; dòng "ĐÃ GỠ" trên `04-SKIN-PHONK.md` và `goi/r-tg-phonk-*`; đưa `scripts/taste/record-sandbox.mjs` từ `ce8cbc4` lên `master` (bỏ nhánh phonk); merge `master` rồi **rebase `SK-T`** (Đợt 3 chạy trên nền không còn Phonk) | Cổng **GS-GO** (`09` §4) |
| **T0.4** | `goi-ngu-canh-skin.mjs`: thêm TASK `r-v3-tai`, `r-v3-art`, `r-v3-tg-{standard,lofi,pixel}`, `r-v3-s5-{standard,lofi}`, `r-v3-s6-pixel`, `r-v3-polish` — mỗi gói chép nguyên văn file skin tương ứng của thư mục này + `07`, `08`, `09`, `12`; bỏ mọi TASK Phonk | `node … r-v3-tg-lofi builder` in ra gói chứa nguyên văn `05-LOFI-V3-PHONG-TRO-MUA.md` |
| **T0.5** | Port công cụ đo date-planner (`12` §1): `scripts/qa/perf-fps.mjs`, `anim-audit.mjs`, `profile-idle.mjs`, `scripts/qa/steps/*.json`; `npm run qa:anim-audit`, `qa:perf-fps`; chạy trên app hiện tại làm mốc → `bao-cao/MOC-PERF-v3.md` | 2 lệnh chạy được, có số mốc |
| **T0.6** | `navigator.audioSession` **đã có** (`src/core/audio/duckingCoordinator.ts:235-250`: SFX-only → `ambient` tôn trọng nút im lặng theo D-AT-05; có nhạc → `playback`). **Giữ nguyên**; chỉ thêm tuỳ chọn Cài đặt "Phát âm cả khi gạt im lặng" (mặc định **Tắt**) → bật thì `syncAudioSession` đặt `playback` cả khi SFX-only; test mới cạnh test hiện có (không sửa test cũ) | vitest xanh |
| **T0.7** | Sửa skill `ielts-vn-copy` (ngoài repo): bảng "Giọng riêng" còn 3 skin — **nhạc trưởng Antigravity** hoặc Bang làm (không giao worker) | 1 dòng báo cáo |
| **T0.8** | **Vault cục bộ cho đo đạc**: `devLocalVaultSkins()` phục vụ thêm đường `/vault/skins/<id>/v3/**` và chạy cả ở `vite preview` + cấu hình Playwright mỗi worktree (PW 4460/4470/4480); helper CDP giả lập mạng (4G 9 Mbps / 170 ms) cho ca "cache lạnh"; thêm ca `offline.spec.ts`: skin chưa từng tải + offline → thẻ xám "Cần mạng để tải lần đầu", app giữ skin hiện tại | `npx playwright test e2e/offline.spec.ts` xanh; 1 ảnh v3 tải được qua preview |

---

## Đợt 1 — Tải nguồn & âm thanh thật (`D:\English-assets\skins\`, ngoài git)
| Task | Ai | Việc | File ra | Xong khi |
|---|---|---|---|---|
| T1.0 | worker | `lay_tu_date_planner.py` — chép theo **danh sách trắng** `15-ASSET-MEGA-LIST` §1 từ `D:\Booking\date-planner\app\assets\` + chuyển nguồn gốc từ `v4-pixel/SOURCES.json` sang `SOURCES-v3.json` | `_downloads-v3/date-planner/**` | 0 file thuộc `kitty*`, `sanrio`, `em`, `photos`, `bday` |
| T1.1 | worker | `_scripts/nguon-v3.json` từ `07-ASSET-V3` §2 + `15-ASSET-MEGA-LIST` §2 (P0 → P1 → P2) (mỗi dòng `id, skin, page_url, license_note, download_url|null, dest, tai:"tu"|"bang"`); **mở từng trang bằng trình duyệt**, điền link trực tiếp khi có | `nguon-v3.json` | mọi dòng có `license_note` đọc từ trang thật |
| T1.2 | worker | `tai_asset_v3.py`: tải dòng `tai=tu` vào `_downloads-v3/<id>/` (resume, sha256, bỏ qua `.exe .bat .ps1 .sh .msi .app`), sinh `BANG-TAI-TAY.md` (link + lấy gì + đặt đâu) | `_downloads-v3/**` | chạy lần 2 = 0 tải mới |
| T1.3 | **Bang** | Tải tay theo `BANG-TAI-TAY.md` (Sonniss GDC các năm, Freesound, Samplefocus, Pixabay, Chillhop/Lofi Girl free, itch.io Ninja Adventure + paper textures…) | `_downloads-v3/**` | không chặn: thiếu nguồn nào dùng dự phòng cùng dòng |
| T1.4 | **Bang** (tuỳ chọn ~30 phút) | Tự thu foley giấy + chụp scan (`07-ASSET-V3` §5) | `tu-thu/`, `tu-chup/` | — |
| T1.5 | worker | `build_sfx_v3.py`: WAV thật → cắt theo ngưỡng im lặng, chọn biến thể gần trung vị, fade 5 ms, −22 LUFS, peak ≤ −1 dBTP, m4a mono 96 kbps, sprite + JSON **giữ tên cue bank v2**; Paper 3 bộ mặt bàn; Lofi 5 nhóm chất liệu (`12` §2); nướng thang ngũ cung 6 cao độ cho cue combo | `<skin>/v3/sfx/*`, `soundboard-v3.html` | `audio_qc.py` exit 0 (LUFS ±1, peak ≤ −1 dBTP, lặng đầu ≤ 5 ms, không click/pop, noise floor ≤ −60 dBFS) → `SFX-QC.md`; **Bang nghe** soundboard ở GA-ART (model không nghe được — `16` #5) |
| T1.6 | worker | Nhạc/ambience: Lofi 3 playlist × 5–8 bài + 5 lớp ambience × 2 độ dài lệch; Pixel 6 bài vùng + boss + jingle; Paper room tone; `build_bgm_and_beatgrid.py` (+ `--rieng`) đo `bpm/key` cho Lofi & Pixel | `<skin>/v3/bgm|ambience/*`, `beatgrid.json` | metronome check bài Pixel (Beat Clock) |
| T1.7 | worker | `SOURCES-v3.json` (schema `15` §0) → sinh `CREDITS.md`; `verify_skins_pack.py --v3` + `scripts/qa/licenses.mjs`: **sửa allowlist theo `07` §0** (license chỉ ghi chép, không chặn) | | `GS1-v3` âm xanh |

---

## Đợt 2 — Art & nướng hiệu ứng
| Task | Ai | Việc | Xong khi |
|---|---|---|---|
| T2.0 | worker (spike 1 giờ) | Kiểm image tool Antigravity: (a) nhận ảnh tham chiếu, (b) inpaint theo mask, (c) xuất nền trong suốt, (d) trả file để script xử lý tiếp → `bao-cao/SPIKE-IMAGE-TOOL.md`. Thiếu (b) hoặc (d) → **giảm phạm vi Lofi**: giờ 4 → 2 (ngày/đêm), đồ 14 → 8, mùa tắt; Bang sinh tay ảnh mẹ nếu cần | có kết luận + phạm vi chốt |
| T2.1 | worker | `bake_paper.py`: scan CC0 + scan tự chụp → `paper-exam-512`, `paper-answer-512`, 3 mặt bàn, `sheet-shadow-9slice`, mask chì/bút dạ/mực đỏ/dấu 4 biến thể, nếp gấp, góc quăn, ánh phòng thi 3 giờ (`04-PAPER` §4, §6.1); kiểm đường nối 3×3 + độ lệch sáng ≤ 6% | ảnh 390 thấy P1–P5 |
| T2.2 | worker | Paper đồ trên bàn (bút chì gọt, tẩy mòn, thước, đồng hồ úp, thẻ dự thi, kẹp bướm, ghim) — ảnh thật cutout hoặc AI qua 5 kiểm slop; **nét tay giám khảo**: ghi path SVG từ nét vẽ thật (✓×6, ✗×3, ○×3, ◎, hanamaru, gạch ×3, mũi tên ×2) | contact sheet Paper |
| T2.3 | worker + image tool | Lofi: **ảnh mẹ** phòng đêm (`11-PROMPT-ART` §2) → model sheet nhân vật quay lưng + mèo mướp → tách 4 tầng parallax + lớp đồ | 5 kiểm slop |
| T2.4 | worker | Pixel theo `14-PIXEL-ART-PIPELINE`: trích palette Ninja Adventure (`extract_palette.py`), dựng map 6 vùng trong Tiled → `build_worldmap.py` (+ tile động, 3 atlas ngày/hoàng hôn/đêm), sửa NPC thiếu từ sprite gần nhất, khung thẻ pixel + mặt sau, 1 banner vùng (PixelLab/Retro Diffusion hoặc AI → quantize) → `check_palette.py` | 0 màu ngoài palette |
| T2.4b | model mạnh + model khác duyệt | `r-v3-npc-tips`: 6 NPC × 10 câu mẹo IELTS đúng chuyên môn, qua `ielts-vn-copy` → `src/skins/pixel/content/npc-tips.ts` (dữ liệu thuần) | reviewer khác model ký "đúng chuyên môn" |
| T2.4c | lead | `tham-chieu/`: ảnh press-kit chính thức (Stardew, Sea of Stars, Balatro, Unpacking, Lofi Girl, Coffee Talk) + 1 ảnh scan giấy thật CC0 — bộ cố định cho mọi reviewer | có thư mục |
| **GA-ART** | lead → **Bang** | `bao-cao/GA-ART.html`: tờ giấy Paper dựng thật cạnh ảnh giấy thật, phòng Lofi ảnh mẹ + model sheet cạnh Lofi Girl/Coffee Talk, map Pixel + thẻ pixel cạnh Stardew/Balatro, + `soundboard-v3.html`. **Chặn ngắn trước T2.5** (sản xuất hàng loạt) nếu Bang chọn vậy; nếu không: lead ghi "Lead CHỌN …" và đi tiếp | có dòng "Bang DUYỆT ART" hoặc "Lead CHỌN" |
| T2.5 | worker + image tool | Sản xuất hàng loạt: Lofi 4 trạng thái giờ ngoài cửa + phòng ngày/đêm (inpaint ảnh mẹ), sprite nhân vật 12 khung, mèo 5 hành vi, phin 4 khung, 14 đồ mở khoá, 3 bộ trang trí mùa; Paper chứng nhận dấu nổi, máy quét OMR, tay giám thị cầm biển; Pixel 8 hero, quái boss, banner 6 vùng; `bake_sprites.py`, `make_image_variants.py`, `bake_fx_atlas.py` | `GS1-v3` xanh toàn bộ + contact sheet v3 cả 3 skin |

---

## Đợt 3 — Taste Gate v3 (worktree `SK-T`, Vite 5480 / PW 4480), **tuần tự**: Paper → Lofi → Pixel
Mỗi skin: task builder `r-v3-tg-<skin>` + 2 reviewer `r-v3-tg-<skin>-A/B`. **Mỗi skin vào Đợt 3 ngay khi asset của nó qua GS1-v3** (không chờ 2 skin kia).
1. Gói ngữ cảnh → builder viết **code thật** trong `src/skins/<skin>/**` (skin.css, scene, slots, prefs, toys, sandbox) + khối token skin trong `src/design/tokens.css`; sandbox chỉ là trang DEV gọi chính các module đó (reviewer chấm đúng thứ sẽ ship — `16` #4). Không đụng `src/games/**`, `src/features/**`, file lõi của T3.5.
2. Sandbox 7 khung (`docs/skin-studio/10-TASTE-GATE.md` §1) dùng asset v3 thật `/vault/skins/<skin>/v3/**`. Phím tắt thêm: Paper `L` đổi ánh phòng thi, `D` đổi mặt bàn; Lofi `H` đổi giờ, `W` đổi thời tiết, `U` bật hết đồ mở khoá; Pixel `N` ngày/đêm, `B` cảnh boss.
3. Quay: `node scripts/taste/record-sandbox.mjs --skin <skin> --port 5480 --fps 60` → 14 PNG + `fold-375x667.png` + `parity-spec.json` + `video-390.mp4` + `video-1280.mp4` có tiếng thật; Lofi thêm `video-390-ngay.mp4`; Pixel thêm `video-390-boss.mp4`. Chụp thêm khổ 430×932, 1180×820, 1366×768 (`12` §5).
4. Chạy `qa:anim-audit` + `qa:perf-fps` trên sandbox (FPS ≥ 55, p95 ≤ 24 ms, 0 long task > 50 ms).
5. 2 reviewer mù khác model, không đọc review của nhau → `bao-cao/REVIEW-TG-v3-<skin>-{A,B}.md`: rubric `10-TASTE-GATE` §3, **≥ 9.0** cả 2, 0 slop, câu so tham chiếu (`09` §4) = Có. Trượt → fixer, tối đa 2 vòng; vòng 3 trượt → lead trình 2 phương án khác hẳn.
6. Commit `feat/skin-taste`: `feat(tg-v3-<skin>): …`.
- **Xong khi:** 3 file `bao-cao/TASTE-GATE-v3-<skin>.md` có 2 review ĐẠT.

---

## Đợt 2.5 — Lõi dùng chung `r-v3-core` (1 người giữ, `SK-A`, chạy **sau Đợt 0, song song Đợt 1–2**, phải xong **trước Đợt 3** vì Đợt 3 viết code thật dùng các API này — chốt sau peer-R1) — `16` #2, #13
> Thêm theo peer-R1 (lead đã đối chiếu code): nối `src/core/audio/sfx.ts` + `src/design/juice/execute.ts` cho `SoundKit` v3 (biến thể `variantId`, ZzFX) thay vì ép về 12 tên cũ (BA-SK-47); bỏ inline `style` màu trong `src/design/card/ChoiceCard.tsx:128,138` để `skin.css` thắng (`qa:skin-parity`); mixer ambience Lofi bằng **WebAudio** (`AudioBufferSourceNode` + `GainNode`, ≤ 3 lớp, ≤ 6 MB PCM) vì iOS `HTMLAudioElement.volume` chỉ đọc (BA-SK-32); auto-lite đặt ở **`src/design/fx/fxTier.ts` `detectInitialHardwareTier`**, **không** ở `governor.ts` (INV-SK-02 cấm DOM trong file thuần).
| File | Thêm |
|---|---|
| `src/skins/_contract/types.ts` (+ `registry.ts`, `validate.ts`, test) | slot lazy `SkinOptions` (tuỳ chọn riêng skin trong SkinPicker) + `SkinToys` (đồ chơi chạm được); `SkinModule.prefs` (kiểu do skin tự định nghĩa trong `src/skins/<id>/prefs.ts`) |
| `src/design/atmosphere/types.ts`, `src/app/providers/AtmosphereProvider.tsx` | 1 trường `skinPrefs: Partial<Record<SkinId, unknown>>` trong `atmosphere_prefs` kv sẵn có (không đổi Dexie) + kv `lofi_polaroids` (≤ 7 mục, ghi 1 lần cuối phiên) |
| `src/design/shell/SkinPicker.tsx` | render slot `SkinOptions` của skin đang xem (từ đây về sau **không ai** sửa SkinPicker ở Đợt 4) |
| `src/core/audio/bgmEngine.ts` (+ test) | ≤ 3 lớp ambience cùng lúc, playlist theo skin, nguồn `bgm-rieng` từ manifest |
| `src/core/audio/sfxBank.ts` (+ test) | bộ cue theo chất liệu/mặt bàn; chống chồng chói 40 ms |
| `src/core/audio/beatClock.ts` (+ test) | nguồn beat-grid chiptune cho Pixel |
| `scripts/qa/pixel-grid.mjs`, `scripts/qa/calm-zone.mjs` | `qa:pixel-grid` mới; `qa:calm-zone` thêm kiểm bbox `[data-art]` (INV-SK-17) |
| `src/design/fx/fxTier.ts` | đầu vào `lite` tự động (pointer coarse + màn < 720 px + `deviceMemory ≤ 4`) trong `detectInitialHardwareTier`, không ghi đè lựa chọn tay của người dùng (không sửa `governor.ts`) |
| `src/core/audio/sfx.ts`, `src/design/juice/execute.ts` (+ test) | `SoundKit` v3: `variantId`, cue theo skin, ZzFX qua `sfxEngine` dùng chung AudioContext |
| `src/design/card/ChoiceCard.tsx` | bỏ inline `style` màu nền/viền → token + `[data-ui="choice"]` trong `skin.css` |
| `scripts/qa/calm-zone.mjs` | thêm L-01 (`13` §10): khung câu chưa trả lời 0 animation trang trí |
Cổng: `tsc = 0`, vitest xanh, `qa:*` = 0, e2e cũ xanh. Sau đó rebase `SK-B`, `SK-T`.

## Đợt 4 — Tích hợp (mỗi làn **chỉ** sửa `src/skins/<id>/**` + nối route/test của skin đó)
### 4A — Paper (`SK-A`, `r-v3-s5-standard`) ∥ Lofi (`SK-B`, `r-v3-s5-lofi`) → `rv-gs5`
- Merge `skin.css` + token + `parity-spec.json` v3 từ `SK-T` lên `master` (token merge **trước**, để 2 làn không cùng sửa `tokens.css`), rebase 2 worktree.
- **Paper** (chỉ `src/skins/standard/**`): slot `HudSkin/TodayLayout/HubLayout/ModeIntro/StageFrame/ResultView/LevelUpView` theo `04-PAPER` §2–3, §6; pref mới `paperPen` (chì/bi/gel), `paperDesk`, `paperLight` (Tự động/sáng/chiều/tối) lưu trong `atmosphere_prefs` kv sẵn có — **không đổi Dexie version**; bank SFX v3 (giữ tên cue).
- **Lofi** (chỉ `src/skins/lofi/**` + `src/skins/lofi/scene/RainWindow.tsx`): cảnh 4 tầng, trạng thái giờ/thời tiết/mùa (INV-SK-21), 14 đồ mở khoá theo level (đọc level sẵn có, không ghi bảng mới), mixer ambience 5 lớp (≤ 3 phát cùng lúc), đầu đĩa 3 playlist + `bgm-rieng`, pomodoro ly phin, polaroid "rửa ảnh" 2 lớp opacity.
- Tuỳ chọn từng skin đi qua slot `SkinOptions` của chính skin (T3.5) — không làn nào sửa `SkinPicker.tsx`, `AtmosphereProvider.tsx`, `src/core/audio/**`.
- Cổng `GS5` (`docs/skin-studio/08-LUAT` §4 + `09` §4 + `08-HIEU-NANG` §6 + `qa:anim-audit` + `qa:perf-fps`). Playwright: Paper xong mới Lofi.
### 4B — Pixel (`SK-A` hoặc `SK-B` rảnh trước, `r-v3-s6-pixel`) → `rv-gs6`
- Chỉ `src/skins/pixel/**` (+ `src/skins/pixel/zzfx/**`, map canvas): map động ngủ sau 4 s, ngày/đêm 3 atlas, hero chọn được (pref `pixelHero`), NPC mẹo IELTS (copy qua `ielts-vn-copy`), Đấu Trường boss (INV-SK-22), túi đồ Bộ Bùa, Beat Clock tick combo theo chiptune, typewriter NFC, `qa:pixel-grid`, `'pixelated'` = 0 trong entry CSS.
- Cổng `GS6`.

---

## Đợt 5 — GS7 & bàn giao
- `skin-perf` + `qa:perf-fps` + `qa:anim-audit` cả 3 skin (Lofi đêm + ngày; Pixel thường + boss), `a11y`, `motion`, Đầy/Nhẹ/Tắt, offline/quota, rà copy `ielts-vn-copy`, `npm run verify:all`.
- 2 reviewer mù **≥ 9.3** mỗi skin trên **app thật** (ảnh 7 khổ).
- Bang làm checklist iPhone (`09` §4) có HUD `?perfhud=1` → `bao-cao/IPHONE-CHECK.md`.
- Cập nhật `PROGRESS.md`, `README.md`, `CHANGELOG.md`.
- Dọn worktree đúng thứ tự (junction!): `cmd /c rmdir D:\English-wt\SK-A\node_modules` (× SK-B, SK-T) **trước** `git -C D:\English worktree remove …`.
- Bàn giao: bảng điểm 3 skin, ảnh/video, lệnh `rclone sync` (`07-ASSET-V3` §1).

## Rủi ro lớn & phương án
| Rủi ro | Dấu hiệu | Phương án |
|---|---|---|
| Ảnh AI Lofi không nhất quán giữa các trạng thái | reviewer bắt lệch phối cảnh | mọi biến thể **inpaint trên ảnh mẹ**, không sinh mới; giữ 1 seed |
| Giấy trông "ảnh dán" chứ không phải vật | reviewer: "giống wallpaper" | giảm tương phản thớ, tăng bóng tiếp xúc thật, thêm cạnh sáng 1px |
| Lofi vượt ngân sách bộ nhớ ảnh (4 giờ × phòng × đồ) | đo `w×h×4` > 48 MB | chỉ giữ trạng thái giờ hiện tại + kế tiếp; đồ chưa mở khoá không tải |
| Map Pixel canvas đỏ `skin-perf` | rAF > 0 khi rảnh | ngủ 4 s (BA-SK-36) |
| Nguồn cần đăng nhập tải chậm | T1.3 kéo dài | làm tiếp với Kenney + tự thu + synth v2, thay dần |
| Gỡ Phonk vỡ e2e cũ | spec nhắc Phonk đỏ | sửa spec trong T0.3, ghi danh sách spec đã sửa |
