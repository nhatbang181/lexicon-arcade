# CODEMOD-TODO · Di trú Juice Bus sang `reportAnswer()` & tinh chỉnh Chặng 4 (`r-s4-*`)

> Sinh tự động bởi `scripts/codemod/juice-migrate.mjs` · Đã chuyển **296** dòng phản hồi trên **21** file (bảo toàn **6** lời gọi thuộc allowlist hệ thống `BA-SK-20`).

## 1. Hạng mục nối `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` ở Chặng 4

Codemod đã gom toàn bộ lời gọi phản hồi trực tiếp về `juice(...)` mà **không đụng logic game** để giữ diff sạch. Ở Chặng 4 (`r-s4-*`), khi di trú từng game sang bề mặt nóng (`ChoiceCard`/`GameCard`), worker nâng cấp các điểm chấm đáp án dưới đây sang `reportAnswer(...)` để kích hoạt đủ 5 bậc Judgement (`PERFECT / GREAT / GOOD / NEAR / MISS`):

- `src/games/_shared/charms/CharmsSheet.tsx:48` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/_shared/charms/CharmsSheet.tsx:55` — Chuyển `juice(res.reason === 'equipped' ? 'answer.perfect' : 'ui.tap')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/l1-trap-detector/L1TrapDetector.tsx:590` — Chuyển `juice(graded.correctCount >= Math.ceil(graded.totalQuestions * 0.7) ? 'answer.perfect' : 'card.flip')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/l1-trap-detector/L1TrapDetector.tsx:2622` — Chuyển `juice('answer.perfect', { point: { x, y } })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/l1-trap-detector/L1TrapDetector.tsx:2653` — Chuyển `juice('answer.miss', { anchor: debriefCardRefs.current[r.qid] })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/l2-dictation-ladder/L2DictationLadder.tsx:964` — Chuyển `juice('answer.perfect', { combo: next.combo, point: { x: anchorX, y: anchorY } })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/l2-dictation-ladder/L2DictationLadder.tsx:1043` — Chuyển `juice('answer.miss', { anchor: playCardRef.current })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n1-error-boss/N1ErrorBoss.tsx:161` — Chuyển `juice(correct ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n1-error-boss/N1ErrorBoss.tsx:241` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n1-error-boss/N1ErrorBoss.tsx:244` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n1-error-boss/N1ErrorBoss.tsx:267` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n1-error-boss/N1ErrorBoss.tsx:270` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n1-error-boss/N1ErrorBoss.tsx:285` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n1-error-boss/N1ErrorBoss.tsx:288` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n1-error-boss/N1ErrorBoss.tsx:292` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n2-overview-forge/N2OverviewForge.tsx:196` — Chuyển `juice(res.passed ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n2-overview-forge/N2OverviewForge.tsx:212` — Chuyển `juice(res.passed ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n2-overview-forge/N2OverviewForge.tsx:240` — Chuyển `juice(result.perfect3of3 ? 'answer.perfect' : 'ui.tap')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/n2-overview-forge/N2OverviewForge.tsx:571` — Chuyển `juice(allOk ? 'answer.perfect' : 'ui.tap')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/r1-tfng-judge/R1TfngJudge.tsx:1028` — Chuyển `juice('answer.perfect', { combo: newCount })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/r1-tfng-judge/R1TfngJudge.tsx:1065` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/r2-headline-editor/R2HeadlineEditor.tsx:475` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/r2-headline-editor/R2HeadlineEditor.tsx:499` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/r2-headline-editor/R2HeadlineEditor.tsx:518` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/r2-headline-editor/R2HeadlineEditor.tsx:549` — Chuyển `juice(anyCorrect ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/r3-gap-filler/R3GapFiller.tsx:261` — Chuyển `juice(grade.correct ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v1-daily-run/V1DailyRun.tsx:1280` — Chuyển `juice('answer.perfect', { combo: next.combo })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v1-daily-run/V1DailyRun.tsx:1340` — Chuyển `juice('answer.miss', { anchor: cardEl })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:601` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:605` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:638` — Chuyển `juice(next.combo >= 3 ? 'combo.milestone' : 'answer.perfect', { combo: next.combo })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:647` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:686` — Chuyển `juice(next.combo >= 3 ? 'combo.milestone' : 'answer.perfect', { combo: next.combo })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:690` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:714` — Chuyển `juice(next.combo >= 3 ? 'combo.milestone' : 'answer.perfect', { combo: next.combo })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:718` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:736` — Chuyển `juice(next.combo >= 3 ? 'combo.milestone' : 'answer.perfect', { combo: next.combo })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:740` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:776` — Chuyển `juice(next.combo >= 3 ? 'combo.milestone' : 'answer.perfect', { combo: next.combo })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:784` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2SubmodesPanel.tsx:401` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2SubmodesPanel.tsx:407` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2SubmodesPanel.tsx:796` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v2-collocation-forge/V2SubmodesPanel.tsx:799` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v3-paraphrase-radar/V3ParaphraseRadar.tsx:394` — Chuyển `juice(next.combo >= 3 ? 'combo.milestone' : 'answer.perfect', { combo: next.combo })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v3-paraphrase-radar/V3ParaphraseRadar.tsx:411` — Chuyển `juice('answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v3-paraphrase-radar/V3SubmodesPanel.tsx:180` — Chuyển `juice(scored.totalAxesPassed >= 6 ? 'answer.perfect' : 'answer.reveal')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v3-paraphrase-radar/V3SubmodesPanel.tsx:270` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/v3-paraphrase-radar/V3SubmodesPanel.tsx:692` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w1-essay-lab/W1EssayLab.tsx:1316` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w1-essay-lab/W1EssayLab.tsx:1330` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w1-essay-lab/W1EssayLab.tsx:1376` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w1-essay-lab/W1EssayLab.tsx:1513` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w1-essay-lab/W1EssayLab.tsx:1768` — Chuyển `juice('answer.perfect', { point: { x: rightFxX - 24, y: topFxY } })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w2-writing-sprints/V2SprintRunner.tsx:306` — Chuyển `juice(res.stars >= 2 ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w2-writing-sprints/V2SprintRunner.tsx:441` — Chuyển `juice(res.stars >= 2 ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w2-writing-sprints/V2SprintRunner.tsx:503` — Chuyển `juice(res.stars >= 2 ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w2-writing-sprints/V2SprintRunner.tsx:621` — Chuyển `juice(res.stars >= 2 ? 'answer.perfect' : 'answer.miss')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w2-writing-sprints/V2SprintRunner.tsx:737` — Chuyển `juice('answer.perfect')` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w2-writing-sprints/W2WritingSprints.tsx:499` — Chuyển `juice('answer.perfect', { combo: nextStreakState.streak })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4
- `src/games/w2-writing-sprints/W2WritingSprints.tsx:543` — Chuyển `juice('answer.miss', { anchor: questionCardRef.current })` sang `reportAnswer({ correct, attempt, hintUsed, partial, combo, anchor, skill })` khi nối Judgement 5 bậc ở Chặng 4

## 2. Helper tách rời & tinh chỉnh sự kiện ngữ nghĩa (Chặng 4)

- `src/games/v2-collocation-forge/V2CollocationForge.tsx:439` — Helper phát hạt lẻ `juice('score.tick', { combo: combo, point: { x: cx, y: cy } })` (nguyên gốc `emit('spark')`) — gom vào `reportAnswer()` tại caller ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:442` — `numberPop` lẻ chuyển tạm thành `juice('score.tick', { label: `+${xpAmount} XP`, point: { x: cx, y: cy - 20 } })` — kiểm tra nhãn +XP/mốc ở Chặng 4
- `src/games/v2-collocation-forge/V2CollocationForge.tsx:472` — Hàm helper gọi `juice('answer.miss', { anchor: target })` tách khỏi caller — ở Chặng 4 gom `anchor` trực tiếp vào `reportAnswer()` để tránh bắn đôi
- `src/games/r2-headline-editor/R2HeadlineEditor.tsx:560` — Kiểm tra `juice(r.headingCorrect ? 'timer.warn' : 'ui.tap', { combo: Math.min(i, 10) })` (nguyên gốc `playSfx('tick', { rate })` dùng cho nhịp đếm sao/đoạn — có thể tinh chỉnh sang `juice('score.tick')` ở Chặng 4)
- `src/games/w1-essay-lab/W1EssayLab.tsx:203` — Kiểm tra `juice('timer.warn')` (nguyên gốc `playSfx('tick', { rate })` dùng cho nhịp đếm sao/đoạn — có thể tinh chỉnh sang `juice('score.tick')` ở Chặng 4)
- `src/games/w2-writing-sprints/W2WritingSprints.tsx:435` — Kiểm tra `juice('timer.warn')` (nguyên gốc `playSfx('tick', { rate })` dùng cho nhịp đếm sao/đoạn — có thể tinh chỉnh sang `juice('score.tick')` ở Chặng 4)

## 3. Dọn canvas khi unmount (xác minh ở `r-s3a` / `execute.ts`)

- `src/games/_shared/charms/MilestoneRituals.tsx:211` — Đã gỡ `clearFxCanvas()` trực tiếp — đảm bảo `execute.ts` (r-s3a) dọn hạt khi đổi route/unmount
- `src/games/w1-essay-lab/W1EssayLab.tsx:634` — Đã gỡ `clearFxCanvas()` trực tiếp — đảm bảo `execute.ts` (r-s3a) dọn hạt khi đổi route/unmount
- `src/games/w2-writing-sprints/W2WritingSprints.tsx:339` — Đã gỡ `clearFxCanvas()` trực tiếp — đảm bảo `execute.ts` (r-s3a) dọn hạt khi đổi route/unmount
- `src/features/today/TodayDashboard.tsx:604` — Đã gỡ `clearFxCanvas()` trực tiếp — đảm bảo `execute.ts` (r-s3a) dọn hạt khi đổi route/unmount
