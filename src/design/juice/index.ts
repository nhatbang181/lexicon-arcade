import type {
  AnswerReport,
  JuiceContext,
  JuiceEnv,
  JuiceEvent,
  JuiceLevel,
  ResolvedJuicePlan,
  SkinModule,
} from '../../skins/_contract/types';
import { evaluateJudgement, type JudgementResult } from '../../core/gamification/judgement';
import { createJuiceGovernor, type JuiceGovernor } from './governor';
import { resolveJuice } from './resolve';

export * from './calm';
export * from './resolve';
export * from './governor';

export type JuiceExecutor = (plan: ResolvedJuicePlan) => void;
export type JuiceEnvProvider = () => JuiceEnv;
export type JuiceSkinProvider = () => Pick<SkinModule, 'juice'> | null;

const noopExecutor: JuiceExecutor = () => {
  // Stub mặc định — tầng thực thi (execute.ts) gắn vào ở chặng r-s3a
};

let currentJuiceLevel: JuiceLevel = 'full';
let activeExecutor: JuiceExecutor = noopExecutor;
let activeEnvProvider: JuiceEnvProvider | null = null;
let activeSkinProvider: JuiceSkinProvider | null = null;
const defaultGovernor: JuiceGovernor = createJuiceGovernor();

function buildDefaultEnv(): JuiceEnv {
  return {
    skin: 'standard',
    juiceLevel: currentJuiceLevel,
    reducedMotion: false,
    examLock: false,
    calm: false,
    fxTier: 'full',
    bgmPlaying: false,
    learningAudioActive: false,
    outputLatencyMs: 0,
    consecutiveCorrect: 0,
    tabHidden: false,
  };
}

export function setJuiceLevel(level: JuiceLevel): void {
  currentJuiceLevel = level;
}

export function getJuiceLevel(): JuiceLevel {
  return currentJuiceLevel;
}

export function setJuiceExecutor(fn: JuiceExecutor | null): void {
  activeExecutor = fn ?? noopExecutor;
}

export function setJuiceEnvProvider(fn: JuiceEnvProvider | null): void {
  activeEnvProvider = fn;
}

export function setJuiceSkinProvider(fn: JuiceSkinProvider | null): void {
  activeSkinProvider = fn;
}

export function juice(event: JuiceEvent, ctx?: JuiceContext): ResolvedJuicePlan {
  const env = activeEnvProvider ? activeEnvProvider() : buildDefaultEnv();
  const skinModule = activeSkinProvider ? activeSkinProvider() : null;
  const resolved = resolveJuice(event, ctx, env, skinModule);
  const admitted = defaultGovernor.admit(resolved, Date.now());
  if (!admitted.suppressed) {
    activeExecutor(admitted);
  }
  return admitted;
}

export function reportAnswer(report: AnswerReport): JudgementResult {
  const result = evaluateJudgement(report);
  juice(result.event, {
    anchor: report.anchor,
    combo: report.combo,
    skill: report.skill,
  });
  return result;
}

export function useJuice(): typeof juice {
  return juice;
}

export function resetJuiceBusForTests(): void {
  currentJuiceLevel = 'full';
  activeExecutor = noopExecutor;
  activeEnvProvider = null;
  activeSkinProvider = null;
  defaultGovernor.reset();
}
