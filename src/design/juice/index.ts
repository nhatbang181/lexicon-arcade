import type {
  AnswerReport,
  JuiceContext,
  JuiceEnv,
  JuiceEvent,
  JuiceLevel,
  ResolvedJuicePlan,
  SkinId,
  SkinModule,
} from '../../skins/_contract/types';
import { isSkinId } from '../../skins/_contract/types';
import type { BeatClockSnapshot } from '../../core/audio/beatClock';
import { getActiveAudioPriority } from '../../core/audio/duckingCoordinator';
import { evaluateJudgement, type JudgementResult } from '../../core/gamification/judgement';
import { resolveFxTier } from '../fx/fxTier';
import { isReducedMotionActive } from '../fx/motionPref';
import { isInCalmZone } from './calm';
import { executeJuicePlan, fastForwardActiveJuice, warmJuiceSfxEngine } from './execute';
import { createJuiceGovernor, type JuiceGovernor } from './governor';
import { resolveJuice } from './resolve';

export * from './calm';
export * from './resolve';
export * from './governor';
export * from './execute';

export type JuiceExecutor = (plan: ResolvedJuicePlan) => void;
export type JuiceEnvProvider = () => JuiceEnv;
export type JuiceSkinProvider = () => Pick<SkinModule, 'juice'> & Partial<Pick<SkinModule, 'sound'>> | null;
export type JuiceBeatSnapshotProvider = () => BeatClockSnapshot | null;

export interface JuiceRuntimeSignals {
  skin: SkinId;
  juiceLevel: JuiceLevel;
  examLock: boolean;
  bgmPlaying: boolean;
  calm?: boolean;
  outputLatencyMs?: number;
}

const noopExecutor: JuiceExecutor = () => {
  // Stub dùng trong test khi cần tách hẳn tầng thực thi DOM
};

let currentJuiceLevel: JuiceLevel = 'full';
let consecutiveCorrectCount = 0;
let runtimeSignals: JuiceRuntimeSignals | null = null;
let activeBeatProvider: JuiceBeatSnapshotProvider | null = null;
let activeEnvProvider: JuiceEnvProvider | null = null;
let activeSkinProvider: JuiceSkinProvider | null = null;
const defaultGovernor: JuiceGovernor = createJuiceGovernor();

const defaultDomExecutor: JuiceExecutor = (plan) => {
  executeJuicePlan(plan, {
    getSoundKit: () => activeSkinProvider?.()?.sound ?? null,
  });
};

let activeExecutor: JuiceExecutor = typeof document !== 'undefined' ? defaultDomExecutor : noopExecutor;

function readDomSkinId(): SkinId {
  if (typeof document !== 'undefined' && document.documentElement) {
    const attr = document.documentElement.getAttribute('data-atmosphere');
    if (isSkinId(attr)) return attr;
  }
  return 'standard';
}

function readDomExamLock(): boolean {
  if (typeof document !== 'undefined' && document.documentElement) {
    return (
      document.documentElement.getAttribute('data-exam-lock') === 'true' ||
      document.documentElement.getAttribute('data-mode') === 'exam'
    );
  }
  return false;
}

function buildLiveEnv(ctx?: JuiceContext): JuiceEnv {
  const skin = runtimeSignals?.skin ?? readDomSkinId();
  const examLock = runtimeSignals?.examLock ?? readDomExamLock();
  const reducedMotion = isReducedMotionActive();
  const fxTier = resolveFxTier({ examMode: examLock, reducedMotion });
  const priority = getActiveAudioPriority();
  const learningAudioActive =
    priority === 'listening' || priority === 'speaking_mic' || priority === 'vocab_tts' || priority === 'exam';
  const anchorTarget =
    typeof Element !== 'undefined' && ctx?.anchor instanceof Element ? ctx.anchor : null;
  const calm = isInCalmZone({
    target: anchorTarget,
    examLock: false,
    explicitCalm: runtimeSignals?.calm === true,
  });
  const beatSnap = activeBeatProvider?.();

  return {
    skin,
    juiceLevel: runtimeSignals?.juiceLevel ?? currentJuiceLevel,
    reducedMotion,
    examLock,
    calm,
    fxTier,
    bgmPlaying: runtimeSignals?.bgmPlaying ?? false,
    learningAudioActive,
    outputLatencyMs: runtimeSignals?.outputLatencyMs ?? 0,
    beatDistanceMs: beatSnap?.active ? beatSnap.distanceToNextEighthMs : undefined,
    beatEighthMs: beatSnap?.active ? beatSnap.beatEighthMs : undefined,
    consecutiveCorrect: consecutiveCorrectCount,
    tabHidden: typeof document !== 'undefined' && document.hidden === true,
  };
}

export function setJuiceLevel(level: JuiceLevel): void {
  currentJuiceLevel = level;
  if (runtimeSignals) {
    runtimeSignals = { ...runtimeSignals, juiceLevel: level };
  }
}

export function getJuiceLevel(): JuiceLevel {
  return runtimeSignals?.juiceLevel ?? currentJuiceLevel;
}

export function setJuiceRuntimeSignals(signals: JuiceRuntimeSignals | null): void {
  runtimeSignals = signals;
  if (signals) {
    currentJuiceLevel = signals.juiceLevel;
  }
}

export function setJuiceBeatProvider(fn: JuiceBeatSnapshotProvider | null): void {
  activeBeatProvider = fn;
}

export function setJuiceExecutor(fn: JuiceExecutor | null): void {
  activeExecutor = fn ?? noopExecutor;
}

export function restoreDefaultJuiceExecutor(): void {
  activeExecutor = defaultDomExecutor;
}

export function setJuiceEnvProvider(fn: JuiceEnvProvider | null): void {
  activeEnvProvider = fn;
}

export function setJuiceSkinProvider(fn: JuiceSkinProvider | null): void {
  activeSkinProvider = fn;
}

export function resetJuiceSession(): void {
  consecutiveCorrectCount = 0;
  defaultGovernor.resetSession();
}

export function juice(event: JuiceEvent, ctx?: JuiceContext): ResolvedJuicePlan {
  if (event === 'ui.tap' || event === 'card.select') {
    fastForwardActiveJuice();
    void warmJuiceSfxEngine();
  }

  const env = activeEnvProvider ? activeEnvProvider() : buildLiveEnv(ctx);
  const skinModule = activeSkinProvider ? activeSkinProvider() : null;
  const resolved = resolveJuice(event, ctx, env, skinModule);
  const admitted = defaultGovernor.admit(resolved, Date.now());

  if (event === 'answer.perfect' || event === 'answer.great' || event === 'answer.good') {
    consecutiveCorrectCount += 1;
  } else if (event === 'answer.miss' || event === 'combo.milestone') {
    consecutiveCorrectCount = 0;
  }

  if (!admitted.suppressed) {
    activeExecutor(admitted);
  }
  return admitted;
}

/** Báo đáp án qua bus; `label` (ví dụ "+5 XP") và `point` được chuyển nguyên cho bước thực thi. */
export type ReportAnswerInput = AnswerReport & Pick<JuiceContext, 'label' | 'point'>;

export function reportAnswer(report: ReportAnswerInput): JudgementResult {
  const result = evaluateJudgement(report);
  juice(result.event, {
    anchor: report.anchor,
    combo: report.combo,
    skill: report.skill,
    label: report.label,
    point: report.point,
  });
  return result;
}

export function useJuice(): typeof juice {
  return juice;
}

export function resetJuiceBusForTests(): void {
  currentJuiceLevel = 'full';
  consecutiveCorrectCount = 0;
  runtimeSignals = null;
  activeBeatProvider = null;
  activeExecutor = noopExecutor;
  activeEnvProvider = null;
  activeSkinProvider = null;
  defaultGovernor.reset();
}
