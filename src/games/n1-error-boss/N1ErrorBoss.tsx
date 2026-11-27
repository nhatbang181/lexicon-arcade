import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  History,
  Shield,
  Sparkles,
  Swords,
  Wand2,
  XCircle,
} from 'lucide-react';
import {
  BOSS_DEFEAT_CLEAN_STREAK,
  BOSS_DEFEAT_MASTERY_XP,
  MAX_LIVE_BOSSES,
  type DiagnosticAnswerInput,
  type ErrorBoss,
  type ErrorBossStore,
} from '../../core/boss/engine';
import {
  applyArenaDamageInDb,
  completeArenaThreeRoundsInDb,
  readBossStore,
  seedDiagnosticBossesInDb,
} from '../../core/boss/bossRepo';
import { BOSS_FAMILIES, getTaxonomyItem } from '../../core/boss/taxonomy';
import { playSfx } from '../../core/audio/sfx';
import { Button, Card, EmptyState, Pill, Skeleton } from '../../design/components';
import { emit, haptic, useFxTier } from '../../design/fx';
import type { GameProps } from '../registry';
import { BossAvatar } from './BossAvatar';
import {
  buildArenaPlan,
  computeRound2Damage,
  evaluateRound3Rewrite,
  ROUND1_HIT_DAMAGE,
  ROUND3_HIT_DAMAGE,
  tokenizeSentenceForTap,
  type ArenaPlan,
  type Round3CheckResult,
} from './engine';
import { loadN1BossBaits, type N1BossBaitsPack } from './n1Loader';

type N1Phase = 'lobby' | 'diagnostic' | 'diagnostic_done' | 'arena' | 'arena_done';

export const N1ErrorBoss: React.FC<GameProps> = ({ onExit }) => {
  const fx = useFxTier();
  const [pack, setPack] = useState<N1BossBaitsPack | null>(null);
  const [store, setStore] = useState<ErrorBossStore | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [phase, setPhase] = useState<N1Phase>('lobby');

  // Diagnostic 15 state
  const [diagIndex, setDiagIndex] = useState(0);
  const [diagAnswers, setDiagAnswers] = useState<DiagnosticAnswerInput[]>([]);
  const [diagPickedToken, setDiagPickedToken] = useState<number | null>(null);
  const [diagResult, setDiagResult] = useState<{ correct: boolean; explainVi: string; fixed: string } | null>(null);
  const [diagSpawnedCodes, setDiagSpawnedCodes] = useState<string[]>([]);

  // Lobby expand quotes
  const [openQuotesCode, setOpenQuotesCode] = useState<string | null>(null);

  // Arena 3-round state
  const [activeBoss, setActiveBoss] = useState<ErrorBoss | null>(null);
  const [arenaPlan, setArenaPlan] = useState<ArenaPlan | null>(null);
  const [arenaRound, setArenaRound] = useState<1 | 2 | 3>(1);
  const [qIdx, setQIdx] = useState(0);
  const [arenaHp, setArenaHp] = useState(100);
  const [arenaTotalDamage, setArenaTotalDamage] = useState(0);
  const [arenaCorrectCount, setArenaCorrectCount] = useState(0);
  const [arenaQuestionCount, setArenaQuestionCount] = useState(0);

  // Round 1 state
  const [r1Picked, setR1Picked] = useState<number | null>(null);
  const [r1Feedback, setR1Feedback] = useState<{ correct: boolean; explainVi: string; fixed: string } | null>(null);

  // Round 2 state
  const [r2FixIdx, setR2FixIdx] = useState<number | null>(null);
  const [r2WeaponCode, setR2WeaponCode] = useState<string | null>(null);
  const [r2Submitted, setR2Submitted] = useState<{
    fixCorrect: boolean;
    weaponCorrect: boolean;
    damage: number;
    explainVi: string;
    fixed: string;
  } | null>(null);

  // Round 3 state
  const [r3Input, setR3Input] = useState('');
  const [r3Check, setR3Check] = useState<Round3CheckResult | null>(null);

  // Arena finish summary
  const [arenaFinishBoss, setArenaFinishBoss] = useState<ErrorBoss | null>(null);

  const reloadStore = useCallback(async () => {
    const s = await readBossStore();
    setStore(s);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadN1BossBaits(), readBossStore()])
      .then(([loadedPack, loadedStore]) => {
        if (cancelled) return;
        setPack(loadedPack);
        setStore(loadedStore);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu Đấu trường Boss.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // -------------------------------------------------------------------------
  // Diagnostic 15 Handlers
  // -------------------------------------------------------------------------
  const startDiagnostic = () => {
    setDiagIndex(0);
    setDiagAnswers([]);
    setDiagPickedToken(null);
    setDiagResult(null);
    setDiagSpawnedCodes([]);
    setPhase('diagnostic');
  };

  const currentDiagItem = pack?.diagnostic15[diagIndex] ?? null;
  const currentDiagTokens = useMemo(
    () =>
      currentDiagItem
        ? tokenizeSentenceForTap(currentDiagItem.wrongSentence, currentDiagItem.errorSpan)
        : [],
    [currentDiagItem],
  );

  const handleDiagTapToken = (tokenIndex: number) => {
    if (!currentDiagItem || diagResult) return;
    const tok = currentDiagTokens[tokenIndex];
    if (!tok) return;
    const correct = tok.isErrorToken;
    setDiagPickedToken(tokenIndex);
    setDiagResult({
      correct,
      explainVi: currentDiagItem.explainVi,
      fixed: currentDiagItem.fixedSentences[0],
    });
    setDiagAnswers((prev) => [
      ...prev,
      {
        errorCode: currentDiagItem.code,
        correct,
        quote: currentDiagItem.wrongSentence,
      },
    ]);
    playSfx(correct ? 'correct' : 'wrong');
    if (correct) haptic('tap');
  };

  const handleDiagNext = async () => {
    if (!pack) return;
    if (diagIndex + 1 < pack.diagnostic15.length) {
      setDiagIndex((i) => i + 1);
      setDiagPickedToken(null);
      setDiagResult(null);
      return;
    }

    // Finish diagnostic -> seed Bosses (guarantee at least 2 seed Bosses if learner got 14-15 right by picking top 2 high-frequency VN codes if 0 missed)
    let answersToSeed = diagAnswers;
    const missedCount = answersToSeed.filter((a) => !a.correct).length;
    if (missedCount === 0 && pack.diagnostic15.length >= 2) {
      answersToSeed = pack.diagnostic15.slice(0, 2).map((d) => ({
        errorCode: d.code,
        correct: false,
        quote: d.wrongSentence,
      }));
    }
    const res = await seedDiagnosticBossesInDb(answersToSeed);
    setStore(res.store);
    setDiagSpawnedCodes(res.spawnedCodes);
    setPhase('diagnostic_done');
    playSfx('levelUp');
    if (fx.allowParticles) {
      emit('confetti', { x: 200, y: 120, count: 16 });
    }
  };

  // -------------------------------------------------------------------------
  // 3-Round Arena Handlers
  // -------------------------------------------------------------------------
  const startArenaBattle = (boss: ErrorBoss) => {
    if (!pack) return;
    const plan = buildArenaPlan(boss, pack.baits);
    setActiveBoss(boss);
    setArenaPlan(plan);
    setArenaRound(1);
    setQIdx(0);
    setArenaHp(boss.hp > 0 ? boss.hp : 100);
    setArenaTotalDamage(0);
    setArenaCorrectCount(0);
    setArenaQuestionCount(0);
    setR1Picked(null);
    setR1Feedback(null);
    setR2FixIdx(null);
    setR2WeaponCode(null);
    setR2Submitted(null);
    setR3Input(plan.round3[0]?.wrongSentence ?? '');
    setR3Check(null);
    setArenaFinishBoss(null);
    setPhase('arena');
  };

  const applyHitVisual = (dmg: number) => {
    if (dmg <= 0) return;
    setArenaHp((hp) => Math.max(0, hp - dmg));
    setArenaTotalDamage((t) => t + dmg);
  };

  const handleRound1Tap = (tokenIdx: number) => {
    if (!arenaPlan || r1Feedback) return;
    const q = arenaPlan.round1[qIdx];
    const tok = q?.tokens[tokenIdx];
    if (!q || !tok) return;
    const correct = tok.isErrorToken;
    setR1Picked(tokenIdx);
    setR1Feedback({
      correct,
      explainVi: q.explainVi,
      fixed: q.fixedSentence,
    });
    setArenaQuestionCount((c) => c + 1);
    if (correct) {
      setArenaCorrectCount((c) => c + 1);
      applyHitVisual(ROUND1_HIT_DAMAGE);
      playSfx('correct');
      haptic('tap');
    } else {
      playSfx('wrong');
    }
  };

  const handleRound2Submit = () => {
    if (!arenaPlan || r2Submitted || r2FixIdx === null || !r2WeaponCode) return;
    const q = arenaPlan.round2[qIdx];
    if (!q) return;
    const fixCorrect = r2FixIdx === q.correctChoiceIndex;
    const weaponOpt = q.weapons.find((w) => w.code === r2WeaponCode);
    const weaponCorrect = Boolean(weaponOpt?.isCorrectRule);
    const damage = computeRound2Damage(fixCorrect, weaponCorrect);
    setR2Submitted({
      fixCorrect,
      weaponCorrect,
      damage,
      explainVi: q.explainVi,
      fixed: q.fixedSentence,
    });
    setArenaQuestionCount((c) => c + 1);
    if (fixCorrect) {
      setArenaCorrectCount((c) => c + 1);
      applyHitVisual(damage);
      playSfx('correct', { rate: weaponCorrect ? 1.15 : 1.0 });
      haptic('tap');
    } else {
      playSfx('wrong');
    }
  };

  const handleRound3Submit = () => {
    if (!arenaPlan) return;
    const q = arenaPlan.round3[qIdx];
    if (!q) return;
    const result = evaluateRound3Rewrite(r3Input, q);
    setR3Check(result);
    if (!r3Check) {
      setArenaQuestionCount((c) => c + 1);
      if (result.passed) {
        setArenaCorrectCount((c) => c + 1);
        applyHitVisual(ROUND3_HIT_DAMAGE);
        playSfx('correct', { rate: 1.12 });
        haptic('tap');
      } else {
        playSfx('wrong');
      }
    } else if (result.passed && !r3Check.passed) {
      applyHitVisual(Math.round(ROUND3_HIT_DAMAGE * 0.6));
      playSfx('correct');
    }
  };

  const advanceArenaStep = async () => {
    if (!arenaPlan || !activeBoss) return;

    if (arenaRound === 1) {
      if (qIdx + 1 < arenaPlan.round1.length) {
        setQIdx((i) => i + 1);
        setR1Picked(null);
        setR1Feedback(null);
        return;
      }
      setArenaRound(2);
      setQIdx(0);
      setR1Picked(null);
      setR1Feedback(null);
      setR2FixIdx(null);
      setR2WeaponCode(null);
      setR2Submitted(null);
      return;
    }

    if (arenaRound === 2) {
      if (qIdx + 1 < arenaPlan.round2.length) {
        setQIdx((i) => i + 1);
        setR2FixIdx(null);
        setR2WeaponCode(null);
        setR2Submitted(null);
        return;
      }
      setArenaRound(3);
      setQIdx(0);
      setR2FixIdx(null);
      setR2WeaponCode(null);
      setR2Submitted(null);
      setR3Input(arenaPlan.round3[0]?.wrongSentence ?? '');
      setR3Check(null);
      return;
    }

    // Round 3 advance or finish battle
    if (qIdx + 1 < arenaPlan.round3.length) {
      const nextIdx = qIdx + 1;
      setQIdx(nextIdx);
      setR3Input(arenaPlan.round3[nextIdx]?.wrongSentence ?? '');
      setR3Check(null);
      return;
    }

    // Finished all 3 rounds! Per INV-PED-05: accuracy >= 55% or HP reduced to 0 -> stun via completeArenaThreeRoundsInDb
    const accuracy = arenaQuestionCount > 0 ? arenaCorrectCount / arenaQuestionCount : 0;
    const hitRes =
      accuracy >= 0.55 || arenaHp === 0
        ? await completeArenaThreeRoundsInDb(activeBoss.code)
        : await applyArenaDamageInDb(activeBoss.code, Math.max(15, arenaTotalDamage));

    setStore(hitRes.store);
    setArenaFinishBoss(hitRes.boss);
    setPhase('arena_done');
    playSfx('levelUp');
    if (fx.allowParticles) {
      emit('confetti', { x: 200, y: 120, count: 18 });
    }
  };

  // -------------------------------------------------------------------------
  // Render States
  // -------------------------------------------------------------------------
  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto p-4" data-testid="n1-error-state">
        <EmptyState
          title="Không tải được Đấu trường Error Boss"
          description={loadError}
          action={
            <Button variant="secondary" onClick={() => onExit()}>
              Quay lại
            </Button>
          }
        />
      </div>
    );
  }

  if (!pack || !store) {
    return (
      <div className="max-w-3xl mx-auto p-4 space-y-4" data-testid="n1-loading">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Diagnostic 15 View
  // -------------------------------------------------------------------------
  if (phase === 'diagnostic' && currentDiagItem) {
    const tax = getTaxonomyItem(currentDiagItem.code);
    const fam = BOSS_FAMILIES[currentDiagItem.bossFamily];
    return (
      <div className="max-w-2xl mx-auto p-4 space-y-4" data-testid="n1-diagnostic-screen">
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => setPhase('lobby')}
          >
            Sảnh Boss
          </Button>
          <Pill tone="writing" size="sm">
            Chẩn đoán {diagIndex + 1}/{pack.diagnostic15.length}
          </Pill>
        </div>

        <Card padding="lg" skillAccent="writing" className="space-y-4">
          <div className="flex items-center gap-3">
            <BossAvatar family={currentDiagItem.bossFamily} status="active" size={64} />
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--color-writing)' }}>
                {fam.mascotNameVi} · Chạm từ chứa lỗi ngữ pháp
              </p>
              <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                Chạm đúng từ hoặc cụm bị lỗi trong câu sau:
              </h2>
            </div>
          </div>

          <div
            className="flex flex-wrap gap-1.5 rounded-[var(--radius-md)] border p-4 leading-relaxed"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
          >
            {currentDiagTokens.map((tok) => {
              const isPicked = diagPickedToken === tok.index;
              let border = 'var(--color-border)';
              let bg = 'var(--color-surface)';
              if (diagResult) {
                if (tok.isErrorToken) {
                  border = 'var(--color-correct)';
                  bg = 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface))';
                } else if (isPicked) {
                  border = 'var(--color-wrong)';
                  bg = 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface))';
                }
              }
              return (
                <button
                  key={tok.index}
                  type="button"
                  disabled={Boolean(diagResult)}
                  onClick={() => handleDiagTapToken(tok.index)}
                  data-testid={`n1-diag-word-${tok.index}`}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-base font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: bg,
                    borderColor: border,
                    color: 'var(--color-text)',
                  }}
                >
                  {tok.text}
                </button>
              );
            })}
          </div>

          {diagResult && (
            <div
              data-testid="n1-diag-feedback"
              className="rounded-[var(--radius-md)] border p-3.5 space-y-2 text-sm"
              style={{
                backgroundColor: diagResult.correct
                  ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))'
                  : 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface))',
                borderColor: diagResult.correct ? 'var(--color-correct)' : 'var(--color-partial)',
              }}
            >
              <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--color-text)' }}>
                {diagResult.correct ? (
                  <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--color-correct)' }} />
                ) : (
                  <AlertTriangle className="w-4 h-4" style={{ color: 'var(--color-partial)' }} />
                )}
                <span>
                  {diagResult.correct
                    ? 'Bắt lỗi chuẩn xác!'
                    : `Cụm lỗi là "${currentDiagItem.errorSpan}" (${tax?.titleVi ?? currentDiagItem.code})`}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                {diagResult.explainVi}
              </p>
              <p className="text-xs font-mono" style={{ color: 'var(--color-correct)' }}>
                Câu chuẩn: {diagResult.fixed}
              </p>
              <div className="pt-1">
                <Button
                  variant="primary"
                  skill="writing"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void handleDiagNext()}
                  data-testid="n1-diag-next-btn"
                >
                  {diagIndex + 1 < pack.diagnostic15.length ? 'Câu tiếp theo' : 'Xem Boss mồi của bạn'}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Diagnostic Done View
  // -------------------------------------------------------------------------
  if (phase === 'diagnostic_done') {
    const correctCount = diagAnswers.filter((a) => a.correct).length;
    return (
      <div className="max-w-2xl mx-auto p-4 space-y-4" data-testid="n1-diagnostic-done">
        <Card padding="lg" skillAccent="writing" className="space-y-4 text-center">
          <div className="flex justify-center">
            <Swords className="w-10 h-10" style={{ color: 'var(--color-writing)' }} />
          </div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
            Hoàn tất Chẩn đoán · {correctCount}/{pack.diagnostic15.length} câu chuẩn
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            Hệ thống đã triệu hồi <strong>{diagSpawnedCodes.length || store.liveBosses.length} Boss mồi</strong> sát điểm yếu nhất của bạn để bắt đầu đấu trường ngay hôm nay!
          </p>

          <div className="flex flex-wrap justify-center gap-2">
            {diagSpawnedCodes.map((code) => {
              const tax = getTaxonomyItem(code);
              return (
                <Pill key={code} tone="writing" size="sm">
                  {code} · {tax?.titleVi ?? code}
                </Pill>
              );
            })}
          </div>

          <div className="pt-2">
            <Button
              variant="primary"
              skill="writing"
              onClick={() => {
                void reloadStore();
                setPhase('lobby');
              }}
              data-testid="n1-enter-lobby-btn"
            >
              Vào Sảnh 5 Ô Boss sống
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 3-Round Arena Battle View
  // -------------------------------------------------------------------------
  if (phase === 'arena' && activeBoss && arenaPlan) {
    const tax = getTaxonomyItem(activeBoss.code);
    const fam = BOSS_FAMILIES[activeBoss.family];
    const r1Q = arenaRound === 1 ? arenaPlan.round1[qIdx] : null;
    const r2Q = arenaRound === 2 ? arenaPlan.round2[qIdx] : null;
    const r3Q = arenaRound === 3 ? arenaPlan.round3[qIdx] : null;
    const roundTotal =
      arenaRound === 1
        ? arenaPlan.round1.length
        : arenaRound === 2
          ? arenaPlan.round2.length
          : arenaPlan.round3.length;

    return (
      <div className="max-w-2xl mx-auto p-4 space-y-4" data-testid="n1-arena-screen">
        {/* Top Boss HUD */}
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => setPhase('lobby')}
            >
              Rời trận
            </Button>
            <Pill tone="writing" size="sm" data-testid="n1-arena-round-pill">
              Hiệp {arenaRound}/3 · Câu {qIdx + 1}/{roundTotal}
            </Pill>
          </div>

          <div className="flex items-center gap-3">
            <BossAvatar
              family={activeBoss.family}
              status={arenaHp === 0 ? 'stunned' : 'active'}
              size={68}
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: 'var(--color-writing)' }}>
                    {fam.mascotNameVi} · {activeBoss.code}
                  </p>
                  <h2 className="text-sm font-bold truncate" style={{ color: 'var(--color-text)' }}>
                    {tax?.titleVi ?? activeBoss.code}
                  </h2>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums shrink-0" style={{ color: 'var(--color-wrong)' }}>
                  HP {arenaHp}/100
                </span>
              </div>
              <div
                className="w-full h-2.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--color-surface-2)' }}
                role="progressbar"
                aria-valuenow={arenaHp}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full origin-left transition-transform duration-200"
                  style={{
                    transform: `scaleX(${Math.max(0, arenaHp) / 100})`,
                    backgroundColor: arenaHp === 0 ? 'var(--color-partial)' : 'var(--color-wrong)',
                  }}
                />
              </div>
            </div>
          </div>
        </Card>

        {/* ROUND 1: Fast Spot */}
        {arenaRound === 1 && r1Q && (
          <Card padding="lg" skillAccent="writing" className="space-y-4" data-testid="n1-round1-card">
            <div>
              <Pill tone="info" size="sm">Hiệp 1 · Nhận diện nhanh</Pill>
              <h3 className="text-base font-bold mt-2" style={{ color: 'var(--color-text)' }}>
                Chạm đúng từ hoặc cụm chứa lỗi trong câu sau:
              </h3>
            </div>

            <div
              className="flex flex-wrap gap-1.5 rounded-[var(--radius-md)] border p-4"
              style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
            >
              {r1Q.tokens.map((tok) => {
                const picked = r1Picked === tok.index;
                let border = 'var(--color-border)';
                let bg = 'var(--color-surface)';
                if (r1Feedback) {
                  if (tok.isErrorToken) {
                    border = 'var(--color-correct)';
                    bg = 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface))';
                  } else if (picked) {
                    border = 'var(--color-wrong)';
                    bg = 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface))';
                  }
                }
                return (
                  <button
                    key={tok.index}
                    type="button"
                    disabled={Boolean(r1Feedback)}
                    onClick={() => handleRound1Tap(tok.index)}
                    data-testid={`n1-r1-word-${tok.index}`}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-base font-medium cursor-pointer"
                    style={{ backgroundColor: bg, borderColor: border, color: 'var(--color-text)' }}
                  >
                    {tok.text}
                  </button>
                );
              })}
            </div>

            {r1Feedback && (
              <div
                className="rounded-[var(--radius-md)] border p-3.5 space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: r1Feedback.correct ? 'var(--color-correct)' : 'var(--color-partial)',
                }}
              >
                <p className="font-bold text-sm" style={{ color: r1Feedback.correct ? 'var(--color-correct)' : 'var(--color-partial)' }}>
                  {r1Feedback.correct ? `Chuẩn! -${ROUND1_HIT_DAMAGE} HP Boss` : `Chưa trúng — cụm lỗi là "${r1Q.errorSpan}"`}
                </p>
                <p style={{ color: 'var(--color-text-dim)' }}>{r1Feedback.explainVi}</p>
                <p className="font-mono" style={{ color: 'var(--color-correct)' }}>
                  Sửa đúng: {r1Feedback.fixed}
                </p>
                <Button
                  variant="primary"
                  skill="writing"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void advanceArenaStep()}
                  data-testid="n1-arena-next-btn"
                >
                  {qIdx + 1 < arenaPlan.round1.length ? 'Câu tiếp' : 'Sang Hiệp 2 · Sửa & Vũ khí'}
                </Button>
              </div>
            )}
          </Card>
        )}

        {/* ROUND 2: Guided Fix + Rule Weapon */}
        {arenaRound === 2 && r2Q && (
          <Card padding="lg" skillAccent="writing" className="space-y-4" data-testid="n1-round2-card">
            <div className="space-y-1">
              <Pill tone="info" size="sm">Hiệp 2 · Sửa có gợi ý & Vũ khí quy tắc</Pill>
              <p className="text-base leading-relaxed pt-1" style={{ color: 'var(--color-text)' }}>
                {r2Q.wrongSentence}
              </p>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Cụm cần sửa: <strong className="font-mono" style={{ color: 'var(--color-wrong)' }}>{r2Q.errorSpan}</strong>
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold" style={{ color: 'var(--color-text-dim)' }}>
                1. Chọn phương án sửa đúng:
              </p>
              <div className="grid grid-cols-1 gap-2">
                {r2Q.choices.map((ch, idx) => {
                  const selected = r2FixIdx === idx;
                  const isRight = idx === r2Q.correctChoiceIndex;
                  let border = selected ? 'var(--color-writing)' : 'var(--color-border)';
                  if (r2Submitted) {
                    border = isRight
                      ? 'var(--color-correct)'
                      : selected
                        ? 'var(--color-wrong)'
                        : 'var(--color-border)';
                  }
                  return (
                    <button
                      key={`${ch}-${idx}`}
                      type="button"
                      disabled={Boolean(r2Submitted)}
                      onClick={() => setR2FixIdx(idx)}
                      data-testid={`n1-r2-fix-${idx}`}
                      className="min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-[var(--radius-sm)] border text-sm font-medium cursor-pointer"
                      style={{
                        backgroundColor: selected
                          ? 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))'
                          : 'var(--color-surface-2)',
                        borderColor: border,
                        color: 'var(--color-text)',
                      }}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--color-text-dim)' }}>
                <Wand2 className="w-3.5 h-3.5" style={{ color: 'var(--color-writing)' }} />
                2. Chọn Vũ khí quy tắc đúng để tăng sát thương:
              </p>
              <div className="grid grid-cols-1 gap-2">
                {r2Q.weapons.map((w, idx) => {
                  const selected = r2WeaponCode === w.code;
                  let border = selected ? 'var(--color-info)' : 'var(--color-border)';
                  if (r2Submitted) {
                    border = w.isCorrectRule
                      ? 'var(--color-correct)'
                      : selected
                        ? 'var(--color-partial)'
                        : 'var(--color-border)';
                  }
                  return (
                    <button
                      key={w.code}
                      type="button"
                      disabled={Boolean(r2Submitted)}
                      onClick={() => setR2WeaponCode(w.code)}
                      data-testid={`n1-r2-weapon-${idx}`}
                      className="min-h-[44px] w-full text-left px-3 py-2 rounded-[var(--radius-sm)] border text-xs leading-relaxed cursor-pointer"
                      style={{
                        backgroundColor: selected
                          ? 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-2))'
                          : 'var(--color-surface-2)',
                        borderColor: border,
                        color: 'var(--color-text)',
                      }}
                    >
                      {w.ruleVi}
                    </button>
                  );
                })}
              </div>
            </div>

            {!r2Submitted ? (
              <Button
                variant="primary"
                skill="writing"
                disabled={r2FixIdx === null || !r2WeaponCode}
                onClick={handleRound2Submit}
                data-testid="n1-r2-submit-btn"
              >
                Tung đòn sửa lỗi
              </Button>
            ) : (
              <div
                className="rounded-[var(--radius-md)] border p-3.5 space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: r2Submitted.fixCorrect ? 'var(--color-correct)' : 'var(--color-partial)',
                }}
              >
                <p className="text-sm font-bold" style={{ color: r2Submitted.fixCorrect ? 'var(--color-correct)' : 'var(--color-partial)' }}>
                  {r2Submitted.fixCorrect
                    ? r2Submitted.weaponCorrect
                      ? `Đòn chí mạng! Đúng sửa + đúng quy tắc (-${r2Submitted.damage} HP)`
                      : `Sửa chuẩn! (-${r2Submitted.damage} HP · Chọn đúng quy tắc sẽ cộng thêm sát thương)`
                    : 'Chưa chuẩn — xem câu sửa mẫu bên dưới.'}
                </p>
                <p style={{ color: 'var(--color-text-dim)' }}>{r2Submitted.explainVi}</p>
                <p className="font-mono" style={{ color: 'var(--color-correct)' }}>
                  Câu chuẩn: {r2Submitted.fixed}
                </p>
                <Button
                  variant="primary"
                  skill="writing"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void advanceArenaStep()}
                  data-testid="n1-arena-next-btn"
                >
                  {qIdx + 1 < arenaPlan.round2.length ? 'Câu tiếp' : 'Sang Hiệp 3 · Tự viết lại'}
                </Button>
              </div>
            )}
          </Card>
        )}

        {/* ROUND 3: Free Rewrite + surfaceLint */}
        {arenaRound === 3 && r3Q && (
          <Card padding="lg" skillAccent="writing" className="space-y-4" data-testid="n1-round3-card">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="info" size="sm">Hiệp 3 · Tự viết lại câu sai</Pill>
                {r3Q.source === 'user_quote' && (
                  <Pill tone="writing" size="sm">Câu sai thật của bạn</Pill>
                )}
              </div>
              <p className="text-xs font-semibold pt-1" style={{ color: 'var(--color-text-dim)' }}>
                Câu gốc cần sửa:
              </p>
              <p
                className="rounded-[var(--radius-sm)] border p-3 text-sm leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                {r3Q.wrongSentence}
              </p>
              {tax && (
                <p className="text-xs" style={{ color: 'var(--color-writing)' }}>
                  Gợi ý quy tắc: {tax.ruleVi}
                </p>
              )}
            </div>

            <textarea
              value={r3Input}
              onChange={(e) => setR3Input(e.target.value)}
              rows={3}
              aria-label="Viết lại câu đã sửa lỗi"
              data-testid="n1-r3-textarea"
              className="w-full rounded-[var(--radius-md)] border p-3 text-base sm:text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                skill="writing"
                onClick={handleRound3Submit}
                disabled={r3Input.trim().length < 8}
                data-testid="n1-r3-check-btn"
              >
                Kiểm tra câu viết lại
              </Button>
              {r3Check && (
                <Button
                  variant="secondary"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void advanceArenaStep()}
                  data-testid="n1-arena-next-btn"
                >
                  {qIdx + 1 < arenaPlan.round3.length ? 'Câu tiếp' : 'Kết thúc trận đấu'}
                </Button>
              )}
            </div>

            {r3Check && (
              <div
                data-testid="n1-r3-feedback"
                className="rounded-[var(--radius-md)] border p-3.5 space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: r3Check.passed ? 'var(--color-correct)' : 'var(--color-partial)',
                }}
              >
                <p
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: r3Check.passed ? 'var(--color-correct)' : 'var(--color-partial)' }}
                >
                  {r3Check.passed ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <XCircle className="w-4 h-4" />
                  )}
                  {r3Check.feedbackVi}
                </p>
                {r3Check.surfaceReport.issues.length > 0 && (
                  <ul className="space-y-1 font-mono" style={{ color: 'var(--color-wrong)' }}>
                    {r3Check.surfaceReport.issues.slice(0, 4).map((iss, i) => (
                      <li key={i}>
                        • &ldquo;{iss.found}&rdquo; → &ldquo;{iss.suggestion}&rdquo; ({iss.messageVi})
                      </li>
                    ))}
                  </ul>
                )}
                {r3Q.fixedSentences[0] && (
                  <p className="font-mono" style={{ color: 'var(--color-correct)' }}>
                    Tham khảo chuẩn: {r3Q.fixedSentences[0]}
                  </p>
                )}
              </div>
            )}
          </Card>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Arena Done View (INV-PED-05: Stunned, NEVER defeated in drill!)
  // -------------------------------------------------------------------------
  if (phase === 'arena_done' && arenaFinishBoss) {
    const fam = BOSS_FAMILIES[arenaFinishBoss.family];
    const tax = getTaxonomyItem(arenaFinishBoss.code);
    const isStunned = arenaFinishBoss.status === 'stunned';
    return (
      <div className="max-w-2xl mx-auto p-4 space-y-4" data-testid="n1-arena-recap">
        <Card padding="lg" skillAccent="writing" className="space-y-4 text-center">
          <div className="flex justify-center">
            <BossAvatar family={arenaFinishBoss.family} status={arenaFinishBoss.status} size={136} />
          </div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
            {isStunned
              ? `${fam.mascotNameVi} đã CHOÁNG!`
              : `Đã rút máu ${fam.mascotNameVi} (còn ${arenaFinishBoss.hp}/100 HP)`}
          </h2>
          <p className="text-xs font-mono" style={{ color: 'var(--color-text-dim)' }}>
            {arenaFinishBoss.code} · {tax?.titleVi ?? arenaFinishBoss.code} · Chính xác {arenaCorrectCount}/{arenaQuestionCount} câu
          </p>

          <div
            data-testid="n1-inv-ped-05-banner"
            className="rounded-[var(--radius-md)] border p-4 text-left space-y-1.5"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))',
              borderColor: 'var(--color-partial)',
            }}
          >
            <p className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
              <Shield className="w-4 h-4 shrink-0" style={{ color: 'var(--color-partial)' }} />
              Luật Mastery thật (không hạ Boss bằng drill)
            </p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text)' }}>
              Boss đã choáng! Giữ sạch lỗi này trong{' '}
              <strong>{BOSS_DEFEAT_CLEAN_STREAK} bài Viết/Nói tiếp theo</strong> (hiện tại:{' '}
              {arenaFinishBoss.cleanOutputStreak}/{BOSS_DEFEAT_CLEAN_STREAK}) để chính thức hạ gục (+
              {BOSS_DEFEAT_MASTERY_XP} XP Mastery). Nếu tái phát, Boss sẽ hồi 50% máu.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <Button
              variant="primary"
              skill="writing"
              onClick={() => setPhase('lobby')}
              data-testid="n1-back-lobby-btn"
            >
              Về Sảnh 5 Ô Boss
            </Button>
            <Button variant="secondary" onClick={() => onExit()}>
              Thoát về trang chính
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Lobby View (Day-0 Smart EmptyState OR 5 Live Boss Slots)
  // -------------------------------------------------------------------------
  const isDayZero = store.liveBosses.length === 0 && store.defeatedBosses.length === 0;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-5" data-testid="n1-boss-lobby">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] border shrink-0 lexi-idle-breathe"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))',
                borderColor: 'color-mix(in srgb, var(--color-writing) 40%, var(--color-border))',
                color: 'var(--color-writing)',
              }}
            >
              <Swords className="w-4 h-4" />
            </span>
            <Pill tone="writing" size="sm">N1 · Error Boss</Pill>
            <Pill tone="neutral" size="sm">
              {store.liveBosses.length}/{MAX_LIVE_BOSSES} Boss sống
            </Pill>
            {store.waitQueue.length > 0 && (
              <Pill tone="info" size="sm">Hàng chờ: {store.waitQueue.length}</Pill>
            )}
          </div>
          <h1 className="text-2xl font-display font-extrabold mt-1.5" style={{ color: 'var(--color-text)' }}>
            Đấu trường Diệt Lỗi Hệ Thống
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
            Đánh choáng Boss qua 3 hiệp (5–8 phút) rồi giữ sạch lỗi trong 3 bài Viết/Nói thật để hạ gục (+150 XP).
          </p>
        </div>

        {!isDayZero && store.liveBosses.length < MAX_LIVE_BOSSES && (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Sparkles className="w-4 h-4" />}
            onClick={startDiagnostic}
            data-testid="n1-rerun-diagnostic-btn"
          >
            Chẩn đoán 15 câu
          </Button>
        )}
      </div>

      {isDayZero ? (
        <Card padding="lg" skillAccent="writing" className="space-y-5" data-testid="n1-day0-empty">
          <div className="flex flex-wrap justify-center gap-3">
            {(['ART', 'TENSE_SVA', 'PREP_COL', 'MORPH', 'SYN_AWK'] as const).map((fam) => (
              <BossAvatar key={fam} family={fam} status="active" size={76} />
            ))}
          </div>
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Ngày 0 · Chưa có Boss lỗi nào trong đấu trường
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              Làm bài chẩn đoán nhanh 15 câu (3 phút) để tìm điểm yếu ngữ pháp cá nhân và triệu hồi ngay 2–3 Boss mồi, hoặc nộp 1 bài ở W1 Essay Lab để tự động sinh Boss từ lỗi thật của bạn.
            </p>
            <div className="pt-2">
              <Button
                variant="primary"
                skill="writing"
                leftIcon={<Swords className="w-4 h-4" />}
                onClick={startDiagnostic}
                data-testid="n1-start-diagnostic-btn"
              >
                Khởi động Đấu trường · Chẩn đoán 15 câu (3 phút)
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <>
          {/* 5 Live Boss Slots */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="n1-live-boss-grid">
            {store.liveBosses.map((boss, idx) => {
              const fam = BOSS_FAMILIES[boss.family];
              const tax = getTaxonomyItem(boss.code);
              const isStunned = boss.status === 'stunned';
              const quotesOpen = openQuotesCode === boss.code;
              return (
                <Card
                  key={boss.code}
                  padding="md"
                  skillAccent={isStunned ? undefined : 'writing'}
                  className="space-y-3"
                  data-testid={`n1-boss-card-${boss.code}`}
                >
                  <div className="flex items-start gap-3">
                    <BossAvatar family={boss.family} status={boss.status} size={84} />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone={isStunned ? 'partial' : 'wrong'} size="sm">
                          {isStunned ? 'Đã choáng · Chờ 3 bài sạch' : 'Đang thách đấu'}
                        </Pill>
                        <span className="text-xs font-mono" style={{ color: 'var(--color-text-faint)' }}>
                          {boss.code}
                        </span>
                      </div>
                      <h3 className="text-base font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                        {fam.mascotNameVi} · {tax?.titleVi ?? boss.code}
                      </h3>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                        {tax?.ruleVi}
                      </p>
                    </div>
                  </div>

                  {/* HP & Clean Output Streak */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span style={{ color: 'var(--color-text-dim)' }}>
                        HP: <strong style={{ color: 'var(--color-text)' }}>{boss.hp}/{boss.maxHp}</strong>
                      </span>
                      <span style={{ color: 'var(--color-correct)' }}>
                        Chuỗi sạch lỗi: <strong>{boss.cleanOutputStreak}/{BOSS_DEFEAT_CLEAN_STREAK}</strong> bài
                      </span>
                    </div>
                    <div
                      className="w-full h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--color-surface-2)' }}
                    >
                      <div
                        className="h-full rounded-full origin-left"
                        style={{
                          transform: `scaleX(${boss.hp / Math.max(1, boss.maxHp)})`,
                          backgroundColor: isStunned ? 'var(--color-partial)' : 'var(--color-wrong)',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Button
                      variant={idx === 0 ? 'primary' : 'secondary'}
                      skill="writing"
                      size="sm"
                      leftIcon={<Swords className="w-4 h-4" />}
                      onClick={() => startArenaBattle(boss)}
                      data-testid={`n1-battle-btn-${boss.code}`}
                    >
                      {isStunned ? 'Ôn củng cố 3 hiệp' : 'Đấu trường 3 hiệp (5–8′)'}
                    </Button>

                    {boss.recentQuotes.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<History className="w-3.5 h-3.5" />}
                        onClick={() => setOpenQuotesCode(quotesOpen ? null : boss.code)}
                      >
                        {quotesOpen ? 'Ẩn câu sai' : `Lịch sử (${boss.recentQuotes.length})`}
                      </Button>
                    )}
                  </div>

                  {quotesOpen && boss.recentQuotes.length > 0 && (
                    <ul
                      className="rounded-[var(--radius-sm)] border p-2.5 space-y-1.5 text-xs"
                      style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
                    >
                      {boss.recentQuotes.map((q, qi) => (
                        <li key={qi} className="leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                          • &ldquo;{q}&rdquo;
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Defeated Boss Trophies */}
          {store.defeatedBosses.length > 0 && (
            <Card padding="md" className="space-y-3" data-testid="n1-defeated-trophies">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4" style={{ color: 'var(--color-correct)' }} />
                <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Chiến tích đã hạ gục ({store.defeatedBosses.length})
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {store.defeatedBosses.map((b) => (
                  <div
                    key={b.code}
                    className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))',
                      borderColor: 'var(--color-correct)',
                      color: 'var(--color-text)',
                    }}
                  >
                    <Flame className="w-3.5 h-3.5" style={{ color: 'var(--color-correct)' }} />
                    <span>
                      {BOSS_FAMILIES[b.family].mascotNameVi} ({b.code})
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default N1ErrorBoss;
