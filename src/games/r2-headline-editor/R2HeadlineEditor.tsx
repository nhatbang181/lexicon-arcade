import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ListChecks,
  Newspaper,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ReadingPassage } from '../../core/content/schemas';
import { playSfx, computeComboRate, sfxEngine } from '../../core/audio/sfx';
import { emit, haptic, numberPop, useFxTier } from '../../design/fx';
import { registerProgressSaver } from '../../core/adaptive/progressSaver';
import {
  DAILY_MASTERY_XP_CAP,
  awardMasteryXp,
  readDailyMasteryXpEarnedInDb,
} from '../../core/gamification/xp';
import type { SRSCard } from '../../core/srs/fsrsAdapter';
import { db } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import {
  Button,
  Card,
  EmptyState,
  Highlighter,
  LiveCard,
  Pill,
  RecapScreen,
  Sheet,
  Skeleton,
  formatSeconds,
  type QuestionNavItem,
  type RecapMistakeItem,
} from '../../design/components';
import {
  feedbackSlideVariants,
  reducedRouteVariants,
  spring,
  wrongShakeVariants,
} from '../../design/motion';
import { ExamFrame } from '../_shared/ExamFrame';
import {
  ExplanationV2Card,
  buildFallbackExplanationV2,
} from '../_shared/ExplanationV2Card';
import { PostMortem, type PostMortemItem } from '../_shared/PostMortem';
import {
  READING_PAPER_MODES,
  persistReadingPaperMode,
  readInitialPaperMode,
  toCanonicalDataPaper,
  type ReadingPaperMode,
} from '../_shared/PassageView';
import { SafeRedo, type SafeRedoItem } from '../_shared/SafeRedo';
import {
  SyntacticCardList,
  buildFallbackSyntacticCards,
  type SyntacticSentenceCard,
} from '../_shared/SyntacticCardList';
import { ReverseReadingFlow, buildReverseReadingItems } from '../_shared/reverse';
import { emitProfileUpdated, useCharms } from '../_shared/charms';
import type { GameProps } from '../registry';
import { createProgressSaver } from './progressSaver';
import {
  HEADING_DISTRACTOR_LABELS_VI,
  addParagraphDuration,
  advanceAfterParagraphGrade,
  assignHeadingChoice,
  buildR2ProgressSnapshot,
  buildR2WinStatement,
  canSubmitCurrentParagraph,
  canSubmitPassage,
  clearHeadingChoice,
  createHeadlineRetrySession,
  createHeadlineSession,
  getCurrentTask,
  getUsedHeadingsMap,
  keyToHeadingIndex,
  selectMainIdeaSpan,
  selectParagraphIndex,
  selectR2Passage,
  submitCurrentParagraph,
  submitEntirePassage,
  type HeadlineSessionState,
  type ParagraphGradeResult,
  type R2GradingMode,
} from './engine';
import {
  getR2Kv,
  loadHeadlineCatalog,
  loadHeadlinePassage,
  setR2Kv,
  type HeadlineCatalogItem,
} from './readingLoader';

const R2_RECENT_PASSAGES_KV_KEY = 'r2_recent_passages_v1';
const R2_RECENT_TTL_MS = 14 * 86_400_000;

interface RecentR2Passage {
  id: string;
  ts: number;
}

function isTextInputFocused(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function getHotkeyLabel(index: number): string {
  if (index >= 0 && index <= 8) return String(index + 1);
  if (index === 9) return '0';
  return '';
}

function readR2ReverseFromHash(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  const qIdx = hash.indexOf('?');
  if (qIdx < 0) return false;
  return new URLSearchParams(hash.slice(qIdx + 1)).get('reverse') === '1';
}

export const R2HeadlineEditor: React.FC<GameProps> = ({
  mode: initialModeProp,
  level: initialLevelProp,
  onExit,
  nextTask,
  onNextTask,
}) => {
  const gameMode: 'training' | 'exam' = initialModeProp === 'exam' ? 'exam' : 'training';
  const isExam = gameMode === 'exam';
  const fx = useFxTier({ examMode: isExam });
  const prefersReduced = fx.tier === 'reduced' || fx.tier === 'exam' || isExam;

  useEffect(() => {
    sfxEngine.setExamMode(isExam);
    return () => sfxEngine.setExamMode(false);
  }, [isExam]);
  const [isDesktop, setIsDesktop] = useState(
    () => (typeof window === 'undefined' ? true : window.innerWidth >= 900),
  );
  const [expandedIntroParas, setExpandedIntroParas] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsDesktop(window.innerWidth >= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [catalog, setCatalog] = useState<HeadlineCatalogItem[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>('');
  const [passage, setPassage] = useState<ReadingPassage | null>(null);
  const [loading, setLoading] = useState(true);

  const [level, setLevel] = useState<number>(() =>
    Math.max(1, Math.min(10, Math.round(initialLevelProp || 3))),
  );
  const [gradingOverride, setGradingOverride] = useState<R2GradingMode | undefined>(undefined);
  const [session, setSession] = useState<HeadlineSessionState | null>(null);
  const sessionRef = useRef<HeadlineSessionState | null>(null);
  sessionRef.current = session;
  const [clickSelectsSentence, setClickSelectsSentence] = useState(true);
  const [mobileBankOpen, setMobileBankOpen] = useState(false);
  const [passageSheetOpen, setPassageSheetOpen] = useState(false);
  const [reverseMode, setReverseMode] = useState<boolean>(readR2ReverseFromHash);
  const [safeRedoOpen, setSafeRedoOpen] = useState(false);
  const [paperMode, setPaperMode] = useState<ReadingPaperMode>(readInitialPaperMode);
  const [persistedMasteryXp, setPersistedMasteryXp] = useState(0);
  const [persistedCharmTriggers, setPersistedCharmTriggers] = useState<
    ReturnType<typeof charms.evaluateSession>['triggered']
  >([]);

  const activePaperMode: ReadingPaperMode = isExam ? 'exam_white' : paperMode;
  const activePaperSpec =
    READING_PAPER_MODES.find((m) => m.id === activePaperMode) ?? READING_PAPER_MODES[0];

  const handleSelectPaperMode = (nextMode: ReadingPaperMode) => {
    if (isExam) return;
    setPaperMode(nextMode);
    persistReadingPaperMode(nextMode);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => {
      if (window.location.hash.includes('/play/r2')) {
        setReverseMode(readR2ReverseFromHash());
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Elapsed seconds on current paragraph
  const [paraElapsedSec, setParaElapsedSec] = useState(0);
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [rejectedHeadingKey, setRejectedHeadingKey] = useState<string | null>(null);
  const [sessionSaved, setSessionSaved] = useState(false);
  // Lật nhịp Balatro: lần lượt hiện kết quả từng đoạn, cách nhau 120ms (01-GAME §6.3)
  const [revealedParaCount, setRevealedParaCount] = useState(0);

  const pendingSrsCardsRef = useRef<SRSCard[]>([]);
  const charms = useCharms({ gameId: 'r2', examMode: isExam });
  const charmsRef = useRef(charms);
  charmsRef.current = charms;
  const activeParaElRef = useRef<HTMLDivElement | null>(null);
  const prevParaLabelRef = useRef<string | undefined>(undefined);
  const prevPassageIdRef = useRef<string | undefined>(undefined);
  const saverRef = useRef(
    createProgressSaver({
      saveProgress: (payload) => attemptRepo.saveProgress(payload),
      finalize: (attemptId, payload) => attemptRepo.finalize(attemptId, payload),
    }),
  );

  const evaluateR2Charms = useCallback(
    (target: HeadlineSessionState, baseMasteryXp: number) => {
      const editableTasks = target.tasks.filter((t) => !t.isExample);
      const results = editableTasks
        .map((t) => target.results[t.paragraphLabel])
        .filter((r): r is ParagraphGradeResult => Boolean(r));
      const correctCount = results.filter((r) => r.headingCorrect).length;
      const accuracyPct =
        editableTasks.length > 0 ? Math.round((correctCount / editableTasks.length) * 100) : 0;
      const baseXp = isExam || target.isRetry ? 0 : baseMasteryXp;
      const noHintsOrSkips =
        editableTasks.length > 0 && results.length === editableTasks.length;
      return charmsRef.current.evaluateSession(
        {
          baseSessionXp: baseXp,
          hasValidCorrectWork: correctCount > 0 && baseXp > 0,
          noHintsOrSkips,
          sharpJudgeTriggers: accuracyPct >= 80 ? 1 : 0,
        },
        { isRetry: target.isRetry },
      );
    },
    [isExam],
  );

  const persistSnapshot = useCallback(
    async (target: HeadlineSessionState | null, final: boolean) => {
      if (!target) return;
      const snap = buildR2ProgressSnapshot(target, pendingSrsCardsRef.current, Date.now());
      if (!snap) return saverRef.current.persist(null, final);
      if (final) {
        const nowMs = Date.now();
        const editableTasks = target.tasks.filter((t) => !t.isExample);
        const results = editableTasks
          .map((t) => target.results[t.paragraphLabel])
          .filter((r): r is ParagraphGradeResult => Boolean(r));
        const correctCount = results.filter((r) => r.headingCorrect).length;
        const total = editableTasks.length;
        const wrongCount = Math.max(0, total - correctCount);
        const accuracyRatio = total > 0 ? correctCount / total : 0;
        const qualifiesTier3 =
          !isExam &&
          !target.isRetry &&
          target.level >= 7 &&
          total > 0 &&
          (wrongCount <= 2 || accuracyRatio >= 0.8);
        const clearedIds = await getR2Kv<string[]>('r2_tier3_clean_passages_v1', []);
        const isFirstClean = qualifiesTier3 && !clearedIds.includes(target.passageId);
        const { earned: dailyBefore } = await readDailyMasteryXpEarnedInDb(db, nowMs);
        const award = isFirstClean
          ? awardMasteryXp({ event: 'lr_section_tier3_budget', dailyXpEarnedSoFar: dailyBefore })
          : awardMasteryXp({
              event: 'session_complete',
              dailyXpEarnedSoFar: dailyBefore,
              isRetry: target.isRetry,
            });
        const baseMasteryXp = award.awardedXp;
        const charmEval = evaluateR2Charms(target, baseMasteryXp);
        const remainingAfterBase = Math.max(
          0,
          DAILY_MASTERY_XP_CAP - dailyBefore - baseMasteryXp,
        );
        const cappedCharmBonus =
          baseMasteryXp > 0 && !isExam && !target.isRetry
            ? Math.min(charmEval.bonusXp, remainingAfterBase)
            : 0;
        const finalMasteryXp = baseMasteryXp + cappedCharmBonus;
        snap.progress.attempt.xp = finalMasteryXp;
        setPersistedMasteryXp(finalMasteryXp);
        setPersistedCharmTriggers(baseMasteryXp > 0 ? charmEval.triggered : []);
        if (isFirstClean && baseMasteryXp > 0) {
          await setR2Kv(
            'r2_tier3_clean_passages_v1',
            Array.from(new Set([...clearedIds, target.passageId])),
          );
        }
      } else {
        snap.progress.attempt.xp = 0;
      }
      const before =
        snap.items.length > 0
          ? async () => {
              for (const item of snap.items) {
                await userItemRepo.upsertWithCard(item, 'head_retry', { cardSource: 'user' });
              }
            }
          : undefined;
      await saverRef.current.persist(snap.progress, final, before);
      if (final && !isExam && !target.isRetry) {
        emitProfileUpdated();
      }
    },
    [evaluateR2Charms, isExam],
  );

  // Đăng ký lưu tiến độ cho nút "Lưu và thoát" của PlayScreen (TU-02)
  useEffect(() => {
    return registerProgressSaver(() => persistSnapshot(sessionRef.current, false));
  }, [persistSnapshot]);

  // 1. Load catalog on mount & chọn bài tránh lặp 14 ngày (R2-1)
  useEffect(() => {
    let active = true;
    void (async () => {
      const now = Date.now();
      const [items, recentRaw] = await Promise.all([
        loadHeadlineCatalog(),
        getR2Kv<RecentR2Passage[]>(R2_RECENT_PASSAGES_KV_KEY, []),
      ]);
      if (!active) return;
      setCatalog(items);
      if (items.length > 0) {
        const recentIds = (Array.isArray(recentRaw) ? recentRaw : [])
          .filter((r) => now - r.ts < R2_RECENT_TTL_MS)
          .map((r) => r.id);
        const picked =
          selectR2Passage(items, {
            recentIds,
            seed: `r2:${now}:${Math.random().toString(36).slice(2, 8)}`,
          }) ?? items[0];
        setSelectedCatalogId(picked.id);
        const firstPassage = await loadHeadlinePassage(picked);
        if (!active) return;
        setPassage(firstPassage);
        const updatedRecent = [
          ...(Array.isArray(recentRaw) ? recentRaw : []).filter(
            (r) => r.id !== firstPassage.id && now - r.ts < R2_RECENT_TTL_MS,
          ),
          { id: firstPassage.id, ts: now },
        ];
        void setR2Kv(R2_RECENT_PASSAGES_KV_KEY, updatedRecent);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  // 2. Initialize / reset session whenever passage, level, or gradingOverride changes
  useEffect(() => {
    if (!passage) return;
    saverRef.current.reset();
    pendingSrsCardsRef.current = [];
    setSessionSaved(false);
    setParaElapsedSec(0);
    setRejectedHeadingKey(null);
    setMobileBankOpen(false);
    const next = createHeadlineSession(passage, {
      level,
      mode: gameMode,
      gradingModeOverride: gradingOverride,
    });
    sessionRef.current = next;
    setSession(next);
  }, [passage, level, gameMode, gradingOverride]);

  const currentTask = session ? getCurrentTask(session) : null;
  const isCurrentGraded = Boolean(
    session &&
      currentTask &&
      session.config.gradingMode === 'per_paragraph' &&
      session.results[currentTask.paragraphLabel],
  );

  // 3. Per-paragraph skimming timer (pauses when graded or completed)
  useEffect(() => {
    if (!session || session.completed || isCurrentGraded) return;
    const id = window.setInterval(() => {
      setParaElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [session, isCurrentGraded]);

  // 4. Smooth scroll active paragraph into view ONLY when user switches/advances paragraph (KHÔNG tự cuộn khi mới mount — SR-42)
  useEffect(() => {
    if (!currentTask) return;
    if (prevPassageIdRef.current !== passage?.id) {
      prevPassageIdRef.current = passage?.id;
      prevParaLabelRef.current = currentTask.paragraphLabel;
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      return;
    }
    if (prevParaLabelRef.current === undefined) {
      prevParaLabelRef.current = currentTask.paragraphLabel;
      return;
    }
    if (prevParaLabelRef.current === currentTask.paragraphLabel) return;
    prevParaLabelRef.current = currentTask.paragraphLabel;
    const el = activeParaElRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  }, [currentTask?.paragraphLabel, passage?.id, prefersReduced]);

  // 5. Finalize completed session to IndexedDB (idempotent qua progressSaver + userItems head:*)
  useEffect(() => {
    if (!session || !session.completed || sessionSaved) return;
    setSessionSaved(true);
    playSfx('sessionDone', { examMode: gameMode === 'exam' });
    void persistSnapshot(session, true);
  }, [session, sessionSaved, gameMode, persistSnapshot]);

  const handleSelectCatalogPassage = async (id: string) => {
    const item = catalog.find((c) => c.id === id);
    if (!item) return;
    setSelectedCatalogId(id);
    setLoading(true);
    const loaded = await loadHeadlinePassage(item);
    setPassage(loaded);
    const now = Date.now();
    const prevRecent = await getR2Kv<RecentR2Passage[]>(R2_RECENT_PASSAGES_KV_KEY, []);
    const nextRecent = [
      ...(Array.isArray(prevRecent) ? prevRecent : []).filter(
        (r) => r.id !== loaded.id && now - r.ts < R2_RECENT_TTL_MS,
      ),
      { id: loaded.id, ts: now },
    ];
    void setR2Kv(R2_RECENT_PASSAGES_KV_KEY, nextRecent);
    setLoading(false);
  };

  const handleFocusParagraph = useCallback(
    (index: number) => {
      if (!session || session.completed) return;
      const cur = getCurrentTask(session);
      let next = session;
      if (cur && paraElapsedSec > 0 && !session.lockedParagraphs[cur.paragraphLabel]) {
        next = addParagraphDuration(next, cur.paragraphLabel, paraElapsedSec);
      }
      setParaElapsedSec(0);
      setSession(selectParagraphIndex(next, index));
    },
    [session, paraElapsedSec],
  );

  const handleSelectHeading = useCallback(
    (headingKey: string) => {
      if (!session || session.completed || isCurrentGraded) return;
      const transition = assignHeadingChoice(session, headingKey);
      const rejected = transition.events.find((e) => e.type === 'heading_locked_rejected');
      if (rejected) {
        setRejectedHeadingKey(headingKey);
        setShakeTrigger((n) => n + 1);
        playSfx('wrong', { examMode: gameMode === 'exam' });
        window.setTimeout(() => setRejectedHeadingKey(null), 500);
        return;
      }
      playSfx('page', { examMode: gameMode === 'exam' });
      setSession(transition.state);
      setMobileBankOpen(false);
    },
    [session, isCurrentGraded, gameMode],
  );

  const handleSubmitParagraph = useCallback(() => {
    if (!session || !canSubmitCurrentParagraph(session)) return;
    const transition = submitCurrentParagraph(session, paraElapsedSec);
    sessionRef.current = transition.state;
    setSession(transition.state);
    setParaElapsedSec(0);

    const gradedEvt = transition.events.find((e) => e.type === 'paragraph_graded');
    if (gradedEvt && gradedEvt.type === 'paragraph_graded') {
      if (gradedEvt.srsCard) {
        pendingSrsCardsRef.current = [...pendingSrsCardsRef.current, gradedEvt.srsCard];
      }
      if (gradedEvt.result.headingCorrect) {
        playSfx('correct', { examMode: isExam });
        haptic('correct', { examMode: isExam });
        // Spark + numberPop '+XP' tại vùng đoạn hiện tại (03§3)
        const rect = activeParaElRef.current?.getBoundingClientRect();
        const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
        const cy = rect ? Math.max(80, rect.top + 20) : 160;
        if (fx.allowParticles) {
          emit('spark', { x: cx, y: cy, count: Math.min(fx.maxParticles, 8), examMode: isExam });
        }
        if (fx.allowE1Slide && gradedEvt.result.totalXp > 0 && !isExam) {
          numberPop(`+${gradedEvt.result.totalXp} XP`, {
            x: cx,
            y: cy,
            colorVar: '--color-correct',
            examMode: isExam,
          });
        }
      } else {
        setShakeTrigger((n) => n + 1);
        playSfx('wrong', { examMode: isExam });
        haptic('wrong', { examMode: isExam });
      }
    }
    void persistSnapshot(transition.state, false);
  }, [session, paraElapsedSec, isExam, fx.allowParticles, fx.allowE1Slide, fx.maxParticles, persistSnapshot]);

  const handleAdvanceNext = useCallback(() => {
    if (!session) return;
    playSfx('page', { examMode: isExam });
    const transition = advanceAfterParagraphGrade(session);
    setParaElapsedSec(0);
    sessionRef.current = transition.state;
    setSession(transition.state);
  }, [session, isExam]);

  const handleSubmitAllPassage = useCallback((forceSubmit = false) => {
    if (!session || (!forceSubmit && !canSubmitPassage(session))) return;
    const cur = getCurrentTask(session);
    let prepared = session;
    if (cur && paraElapsedSec > 0) {
      prepared = addParagraphDuration(prepared, cur.paragraphLabel, paraElapsedSec);
    }
    const totalSec = Math.max(1, Math.round((Date.now() - prepared.startedAt) / 1000));
    const transition = submitEntirePassage(prepared, totalSec);

    const gradedEvt = transition.events.find((e) => e.type === 'passage_graded');
    if (gradedEvt && gradedEvt.type === 'passage_graded') {
      pendingSrsCardsRef.current = [...pendingSrsCardsRef.current, ...gradedEvt.srsCards];
      // R2-4: phản hồi âm thanh khi nộp cả bài
      const anyCorrect = gradedEvt.results.some((r) => r.headingCorrect);
      playSfx(anyCorrect ? 'correct' : 'wrong', { examMode: isExam });
      haptic(anyCorrect ? 'correct' : 'wrong', { examMode: isExam });
      // Lật nhịp Balatro: lần lượt hiện kết quả từng đoạn, cách nhau 120ms theo TỔNG số đoạn của passage (01-GAME §6.3, SR-85)
      if (!isExam && fx.tier !== 'reduced' && fx.tier !== 'exam') {
        const totalDisplayParas = passage ? passage.paragraphs.length : gradedEvt.results.length;
        setRevealedParaCount(1);
        for (let i = 1; i <= totalDisplayParas; i++) {
          window.setTimeout(() => {
            setRevealedParaCount(i);
            const r = gradedEvt.results[i - 1];
            if (r) {
              playSfx(r.headingCorrect ? 'tick' : 'tap', {
                rate: computeComboRate(Math.min(i, 10)),
                examMode: isExam,
              });
            }
          }, i * 120);
        }
      } else {
        setRevealedParaCount(passage ? passage.paragraphs.length : gradedEvt.results.length);
      }
    }
    setParaElapsedSec(0);
    sessionRef.current = transition.state;
    setSession(transition.state);
  }, [session, passage, paraElapsedSec, isExam, fx.tier]);

  const handleRestart = useCallback(() => {
    if (!passage) return;
    saverRef.current.reset();
    pendingSrsCardsRef.current = [];
    setSessionSaved(false);
    setParaElapsedSec(0);
    const fresh = createHeadlineSession(passage, {
      level,
      mode: gameMode,
      gradingModeOverride: gradingOverride,
    });
    sessionRef.current = fresh;
    setSession(fresh);
  }, [passage, level, gameMode, gradingOverride]);

  const handleRetryMistakes = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur) return;
    const retry = createHeadlineRetrySession(cur, Date.now());
    if (!retry) {
      handleRestart();
      return;
    }
    saverRef.current.reset();
    pendingSrsCardsRef.current = [];
    setSessionSaved(false);
    setParaElapsedSec(0);
    sessionRef.current = retry;
    setSession(retry);
  }, [handleRestart]);

  // 6. Keyboard shortcuts: 1-9 -> i-ix, 0 -> x, Enter -> submit / next
  useEffect(() => {
    if (!session || session.completed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTextInputFocused(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const idx = keyToHeadingIndex(e.key);
      if (idx >= 0 && idx < session.headings.length && !isCurrentGraded) {
        e.preventDefault();
        handleSelectHeading(session.headings[idx].key);
        return;
      }

      if (e.key === 'Enter') {
        if (session.config.gradingMode === 'per_paragraph') {
          if (isCurrentGraded) {
            e.preventDefault();
            handleAdvanceNext();
          } else if (canSubmitCurrentParagraph(session)) {
            e.preventDefault();
            handleSubmitParagraph();
          }
        } else if (canSubmitPassage(session)) {
          e.preventDefault();
          handleSubmitAllPassage();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    session,
    isCurrentGraded,
    handleSelectHeading,
    handleAdvanceNext,
    handleSubmitParagraph,
    handleSubmitAllPassage,
  ]);

  const usedHeadingsMap = useMemo(
    () => (session ? getUsedHeadingsMap(session) : {}),
    [session],
  );

  const headingByKey = useMemo(() => {
    const map: Record<string, string> = {};
    if (session) {
      for (const h of session.headings) {
        map[h.key] = h.text;
      }
    }
    return map;
  }, [session]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4 py-8">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton lines={8} />
      </div>
    );
  }

  if (!passage || !session) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <EmptyState
          title="Chưa có bài đọc Matching Headings"
          description="Không tìm thấy passage có nhóm câu hỏi headings để khởi chạy Headline Editor."
          action={
            <Button variant="primary" skill="reading" onClick={() => onExit()}>
              Quay lại
            </Button>
          }
        />
      </div>
    );
  }

  // Reverse Reading Mode for R2
  if (reverseMode) {
    const revRaw = session.tasks
      .filter((t) => !t.isExample)
      .map((t) => ({
        qid: t.qid,
        number: t.number,
        prompt: `Chọn tiêu đề ý chính cho Đoạn ${t.paragraphLabel}`,
        correctAnswer: `${t.correctHeadingKey}. ${headingByKey[t.correctHeadingKey] ?? ''}`,
        evidence: t.mainIdeaSpan ? [t.mainIdeaSpan] : [],
        distractorReasonVi: t.distractors[0]?.whyVi ?? t.explanationVi,
      }));
    return (
      <ReverseReadingFlow
        passage={passage}
        items={buildReverseReadingItems(passage, revRaw)}
        sourceTag="r2_reverse_reading"
        onExitReverse={() => setReverseMode(false)}
      />
    );
  }

  const passageSyntacticCards: SyntacticSentenceCard[] =
    ((passage as unknown as { syntacticCards?: SyntacticSentenceCard[] }).syntacticCards?.length
      ? (passage as unknown as { syntacticCards: SyntacticSentenceCard[] }).syntacticCards
      : buildFallbackSyntacticCards(passage));

  // -------------------------------------------------------------------------
  // RECAP VIEW: Metrics + "Trang báo hoàn chỉnh" (Complete Newspaper Page)
  // -------------------------------------------------------------------------
  if (session.completed) {
    const editableTasks = session.tasks.filter((t) => !t.isExample);
    const results = editableTasks
      .map((t) => session.results[t.paragraphLabel])
      .filter((r): r is ParagraphGradeResult => Boolean(r));
    const correctCount = results.filter((r) => r.headingCorrect).length;
    const accuracyPercent =
      editableTasks.length > 0 ? Math.round((correctCount / editableTasks.length) * 100) : 0;
    const durationSec = Math.max(
      1,
      Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 1000),
    );
    const winStatement = buildR2WinStatement(session);
    const mistakes: RecapMistakeItem[] = results
      .filter((r) => !r.headingCorrect)
      .map((r) => ({
        id: r.qid,
        prompt: `Đoạn ${r.paragraphLabel}`,
        userAnswer: `${r.chosenHeadingKey} · ${headingByKey[r.chosenHeadingKey] ?? ''}`,
        correctAnswer: `${r.correctHeadingKey} · ${headingByKey[r.correctHeadingKey] ?? ''}`,
        note: r.feedbackVi,
      }));

    const totalR2Xp = isExam || session.isRetry ? 0 : persistedMasteryXp;

    const r2SafeRedoItems: SafeRedoItem[] = results
      .filter((r) => !r.headingCorrect)
      .map((r) => ({
        id: r.qid,
        prompt: `Chọn tiêu đề đúng cho Đoạn ${r.paragraphLabel}`,
        inputKind: 'choice',
        choices: session.headings.map((h) => ({ key: h.key, label: h.text })),
        expectedDisplay: `${r.correctHeadingKey} · ${headingByKey[r.correctHeadingKey] ?? ''}`,
        explanationVi: r.feedbackVi,
        checkAnswer: (raw) => ({
          correct: raw.trim().toLowerCase() === r.correctHeadingKey.trim().toLowerCase(),
          feedbackVi: r.feedbackVi,
        }),
      }));

    const r2PostMortemItems: PostMortemItem[] = results
      .filter((r) => !r.headingCorrect || !r.mainIdeaCorrect)
      .map((r) => ({
        id: r.qid,
        label: `Đoạn ${r.paragraphLabel}`,
        status: r.headingCorrect ? 'lucky' : 'wrong',
        userAnswer: r.chosenHeadingKey,
        correctAnswer: r.correctHeadingKey,
      }));

    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-12" data-testid="r2-recap">
        <RecapScreen
          scoreLabel={`${correctCount}/${editableTasks.length}`}
          xpEarned={totalR2Xp}
          baseXp={totalR2Xp}
          winStatement={winStatement}
          accuracyPercent={accuracyPercent}
          durationSec={durationSec}
          correctCount={correctCount}
          examMode={isExam}
          bonusLabel={
            !isExam && correctCount === editableTasks.length
              ? '📰 Tòa soạn hoàn hảo!'
              : undefined
          }
          charmBonuses={isExam || totalR2Xp === 0 ? [] : persistedCharmTriggers}
          mascotSay={
            accuracyPercent === 100
              ? `Tiêu đề sắc bén! Chuẩn trọn ${correctCount}/${editableTasks.length} đoạn (${accuracyPercent}%).`
              : accuracyPercent >= 80
                ? `Biên tập chắc tay! Đúng ${correctCount}/${editableTasks.length} đoạn (${accuracyPercent}%).`
                : accuracyPercent >= 60
                  ? `Đúng ${correctCount}/${editableTasks.length} đoạn — rà kỹ ý chính vài đoạn còn lại nhé.`
                  : `Mới đúng ${correctCount}/${editableTasks.length} đoạn — luyện thêm kỹ năng bắt ý chính nhé.`
          }
          mistakes={mistakes}
          onRetryMistakes={handleRetryMistakes}
          nextTask={nextTask}
          onNextTask={onNextTask}
          autoCelebrate={!isExam && accuracyPercent >= 80}
          onGoToday={() =>
            onExit({
              gameId: 'r2',
              score: correctCount,
              maxScore: editableTasks.length,
              xp: totalR2Xp,
            })
          }
          className="max-w-none"
        />

        {/* Lớp Sư Phạm: Làm lại an toàn 0 XP · Đọc ngược đề vừa làm */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {r2SafeRedoItems.length > 0 && !safeRedoOpen && (
            <Button
              variant="secondary"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => setSafeRedoOpen(true)}
              data-testid="r2-open-safe-redo"
            >
              Làm lại {r2SafeRedoItems.length} đoạn sai (An toàn · 0 XP)
            </Button>
          )}
          <Button
            variant="secondary"
            leftIcon={<ArrowRightLeft className="w-4 h-4" />}
            onClick={() => setReverseMode(true)}
            data-testid="r2-open-reverse-recap"
          >
            Học ngược đề vừa làm
          </Button>
        </div>

        {safeRedoOpen && (
          <SafeRedo
            items={r2SafeRedoItems}
            onClose={() => setSafeRedoOpen(false)}
            title="Làm lại đoạn sai R2 (An toàn · 0 XP)"
          />
        )}

        {r2PostMortemItems.length > 0 && (
          <PostMortem
            gameId="r2"
            passageId={passage.id}
            items={r2PostMortemItems}
          />
        )}

        <SyntacticCardList
          cards={passageSyntacticCards}
          passageId={passage.id}
          defaultExpanded={false}
        />

        {/* Trang báo hoàn chỉnh */}
        <Card
          padding="lg"
          skillAccent="reading"
          className="space-y-6"
          data-testid="r2-newspaper-page"
        >
          <div
            className="pb-4 border-b-2 text-center space-y-1.5"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--color-reading)' }}>
              <Newspaper className="w-4 h-4" />
              <span>Trang báo hoàn chỉnh · The Lexicon Chronicle</span>
            </div>
            <h2
              className="text-2xl sm:text-3xl font-bold leading-tight"
              style={{ fontFamily: 'var(--font-reading)', color: 'var(--color-text)' }}
            >
              {passage.title}
            </h2>
            {passage.subtitle && (
              <p className="text-sm italic" style={{ color: 'var(--color-text-dim)' }}>
                {passage.subtitle}
              </p>
            )}
          </div>

          <div className="space-y-6">
            {passage.paragraphs.map((para, paraIdx) => {
              const task = session.tasks.find((t) => t.paragraphLabel === para.label);
              const res = session.results[para.label];
              const finalKey = task?.correctHeadingKey;
              const finalHeadingText = finalKey ? headingByKey[finalKey] : undefined;
              // Lật nhịp Balatro: đoạn không có câu hỏi luôn hiện; các đoạn đều hiện khi đến lượt (SR-85)
              const isRevealed =
                isExam || !task || revealedParaCount === 0 || paraIdx < revealedParaCount;

              return (
                <motion.article
                  key={para.label}
                  initial={!isExam && revealedParaCount > 0 && !prefersReduced ? { opacity: 0, y: 12 } : { opacity: 1 }}
                  animate={{ opacity: isRevealed ? 1 : 0, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="p-4 sm:p-5 rounded-[var(--radius-md)] border space-y-3"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: res
                      ? res.headingCorrect
                        ? 'color-mix(in srgb, var(--color-correct) 45%, var(--color-border))'
                        : 'color-mix(in srgb, var(--color-wrong) 45%, var(--color-border))'
                      : 'var(--color-border)',
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="inline-flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] text-xs font-bold shrink-0"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          backgroundColor: 'var(--color-surface)',
                          color: 'var(--color-reading)',
                          border: '1px solid var(--color-border)',
                        }}
                      >
                        {para.label}
                      </span>
                      {finalKey && finalHeadingText ? (
                        <h3
                          className="text-lg sm:text-xl font-bold leading-snug"
                          style={{
                            fontFamily: 'var(--font-reading)',
                            color: 'var(--color-text)',
                          }}
                        >
                          <span
                            className="mr-2 text-sm uppercase"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              color: 'var(--color-reading)',
                            }}
                          >
                            {finalKey}.
                          </span>
                          {finalHeadingText}
                        </h3>
                      ) : (
                        <span className="text-xs italic" style={{ color: 'var(--color-text-faint)' }}>
                          Đoạn mở rộng (không có câu hỏi tít)
                        </span>
                      )}
                    </div>

                    {res && (
                      <Pill tone={res.headingCorrect ? 'correct' : 'wrong'}>
                        {res.headingCorrect
                          ? isExam
                            ? '✓ Đúng'
                            : `✓ +${res.totalXp} XP`
                          : `Bạn chọn ${res.chosenHeadingKey} → Đúng: ${res.correctHeadingKey}`}
                      </Pill>
                    )}
                  </div>

                  <Highlighter
                    paragraphLabel={para.label}
                    text={para.text}
                    mode="readonly"
                    answerSpans={task?.mainIdeaSpan ? [task.mainIdeaSpan] : []}
                    autoScrollToAnswer={false}
                  />
                </motion.article>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={handleRestart}
            >
              Chơi lại bài này
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                onExit({
                  gameId: 'r2',
                  score: correctCount,
                  maxScore: editableTasks.length,
                  xp: totalR2Xp,
                })
              }
            >
              Về trang Hôm nay
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // ACTIVE NEWSROOM WORKSPACE
  // -------------------------------------------------------------------------
  const editableTasks = session.tasks.filter((t) => !t.isExample);
  const currentEditablePosition = currentTask
    ? Math.max(
        1,
        editableTasks.findIndex((t) => t.paragraphLabel === currentTask.paragraphLabel) + 1,
      )
    : 1;
  const activeResult = currentTask ? session.results[currentTask.paragraphLabel] : undefined;
  const activeChosenKey = currentTask ? session.assignedHeadings[currentTask.paragraphLabel] : undefined;
  const activeUserSpan = currentTask ? session.userMainIdeaSpans[currentTask.paragraphLabel] : undefined;
  const targetSec = session.config.targetSecPerParagraph;
  const isOverTimeTarget = paraElapsedSec > targetSec;

  const assignedCount = editableTasks.filter((t) =>
    Boolean(session.assignedHeadings[t.paragraphLabel]),
  ).length;

  const renderHeadlineBankList = (enableLayoutId: boolean) => (
    <div className="space-y-2" data-testid="r2-heading-bank">
      {session.headings.map((h, idx) => {
        const usedByPara = usedHeadingsMap[h.key];
        const isLockedByOther = Boolean(
          usedByPara && currentTask && usedByPara !== currentTask.paragraphLabel,
        );
        const isSelectedForCurrent = Boolean(activeChosenKey === h.key);
        const isRejected = rejectedHeadingKey === h.key;
        const hotkey = getHotkeyLabel(idx);

        return (
          <motion.button
            key={h.key}
            type="button"
            disabled={isLockedByOther || isCurrentGraded}
            onClick={() => handleSelectHeading(h.key)}
            variants={prefersReduced ? undefined : wrongShakeVariants}
            animate={isRejected ? 'wrong' : 'idle'}
            data-testid={`r2-heading-${h.key}`}
            className="w-full text-left px-3.5 py-2.5 rounded-[var(--radius-md)] border transition-all flex items-start gap-3 cursor-pointer disabled:cursor-not-allowed min-h-[44px]"
            style={{
              backgroundColor: isSelectedForCurrent
                ? 'color-mix(in srgb, var(--color-reading) 16%, var(--color-surface-2))'
                : isLockedByOther
                  ? 'var(--color-surface)'
                  : 'var(--color-surface-2)',
              borderColor: isSelectedForCurrent
                ? 'var(--color-reading)'
                : isRejected
                  ? 'var(--color-wrong)'
                  : 'var(--color-border)',
              boxShadow: isSelectedForCurrent
                ? '0 2px 0 color-mix(in srgb, var(--color-reading) 45%, transparent)'
                : isLockedByOther
                  ? 'none'
                  : '0 2px 0 color-mix(in srgb, var(--color-border) 75%, transparent)',
              opacity: isLockedByOther ? 0.45 : 1,
            }}
          >
            <span
              className="inline-flex items-center justify-center min-w-[30px] h-7 px-1.5 rounded-[var(--radius-sm)] text-xs font-extrabold shrink-0"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: isSelectedForCurrent
                  ? 'var(--color-reading)'
                  : 'color-mix(in srgb, var(--color-reading) 12%, var(--color-surface))',
                color: isSelectedForCurrent ? 'var(--color-bg)' : 'var(--color-reading)',
                border: `1.5px solid ${isSelectedForCurrent ? 'var(--color-reading)' : 'color-mix(in srgb, var(--color-reading) 35%, var(--color-border))'}`,
              }}
            >
              {h.key}
            </span>

            <div className="min-w-0 flex-1 space-y-1">
              {/* layoutId cho Tít bay: chỉ gắn khi chưa gán vào đoạn (tránh mount trùng 2 nơi - SR-44) */}
              <motion.div
                layoutId={
                  enableLayoutId && !isExam && !prefersReduced && !usedByPara
                    ? `r2-heading-${h.key}`
                    : undefined
                }
                className="text-sm font-medium leading-snug break-words"
                style={{
                  color: 'var(--color-text)',
                  textDecoration: isLockedByOther ? 'line-through' : 'none',
                }}
              >
                {h.text}
              </motion.div>
              {usedByPara && (
                <div
                  className="text-xs font-semibold"
                  style={{
                    color: isSelectedForCurrent
                      ? 'var(--color-reading)'
                      : 'var(--color-text-dim)',
                  }}
                >
                  {isSelectedForCurrent
                    ? `← Đang chọn cho Đoạn ${usedByPara}`
                    : `Đã dùng cho Đoạn ${usedByPara}`}
                </div>
              )}
            </div>

            {hotkey && !isLockedByOther && (
              <span
                className="shrink-0 hidden sm:inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 text-xs font-medium rounded border select-none"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-dim)',
                }}
              >
                {hotkey}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );

  // Chỉ gộp đoạn mở đầu (paraIdx === 0) không đặt tít hoặc ví dụ vào chip đầu thanh mobile;
  // không đẩy đoạn kết (vd đoạn F cuối bài) lên đầu thanh mobile trước Đoạn A.
  const introParas = passage.paragraphs.filter((p, idx) => {
    const t = session.tasks.find((x) => x.paragraphLabel === p.label);
    return idx === 0 && (!t || t.isExample);
  });
  const anyIntroExpanded = introParas.some((p) => Boolean(expandedIntroParas[p.label]));
  const canPlaceCurrentHeading = canSubmitCurrentParagraph(session);
  const canSubmitWholePassage = canSubmitPassage(session);
  const passageNum = passage.level.replace(/^P/i, '');

  const workspaceContent = (
    <div
      className={`max-w-7xl mx-auto px-2.5 sm:px-4 pt-0 sm:pt-2.5 space-y-0.5 sm:space-y-3 ${isExam ? 'pb-4' : 'pb-24 min-[900px]:pb-4'} overflow-x-clip`}
      data-testid="r2-headline-editor"
    >
      {/* Newsroom Masthead R2 — tách 2 hàng sạch, 0 đè chữ ở 1180/1280 (REVIEW-B #6), siêu gọn trên 375×667 */}
      <div
        className="px-2 sm:px-4 py-0.5 sm:py-2.5 rounded-[var(--radius-lg)] border flex flex-col gap-0.5 sm:gap-2 min-w-0"
        style={{
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--color-reading) 12%, var(--color-surface)), var(--color-surface))',
          borderColor: 'color-mix(in srgb, var(--color-reading) 40%, var(--color-border))',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        {/* Hàng 1: Danh tính toà soạn + tiêu đề + (mobile: timer/XP; desktop: SVG bàn in) */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <style>{'@keyframes r2-press-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}'}</style>
            <img
              src={`${import.meta.env.BASE_URL}assets/icons/fluent/games/r2.webp`}
              alt=""
              aria-hidden="true"
              loading="eager"
              width={40}
              height={40}
              className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 object-contain"
              style={{
                animation: !isExam && !prefersReduced ? 'r2-press-float 2.6s ease-in-out infinite' : 'none',
              }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="hidden sm:inline-flex shrink-0">
                  <Pill tone="reading" icon={<Newspaper className="w-3.5 h-3.5" />}>
                    R2 · Headline Editor
                  </Pill>
                </span>
                {session.isRetry && <Pill tone="neutral">Ôn câu sai · 0 XP</Pill>}
                <span
                  className="text-xs font-semibold tabular-nums shrink-0 whitespace-nowrap"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                >
                  {currentTask
                    ? `Đoạn ${currentTask.paragraphLabel} (${currentEditablePosition}/${editableTasks.length})`
                    : `${editableTasks.length} đoạn`}
                </span>
              </div>
              <h1
                className="hidden sm:block text-base font-bold truncate mt-0.5"
                style={{ color: 'var(--color-text)' }}
              >
                {passage.title}
              </h1>
            </div>
          </div>

          {/* Mobile compact timer + XP trên Hàng 1 để tiết kiệm chiều cao */}
          <div className="flex sm:hidden items-center gap-1 shrink-0">
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0 rounded-[var(--radius-sm)] border text-xs font-bold tabular-nums leading-5"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: isOverTimeTarget
                  ? 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface-2))'
                  : 'var(--color-surface-2)',
                borderColor: isOverTimeTarget ? 'var(--color-partial)' : 'var(--color-border)',
                color: isOverTimeTarget ? 'var(--color-partial)' : 'var(--color-text)',
              }}
            >
              <img
                src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/clock.webp`}
                alt=""
                aria-hidden="true"
                loading="eager"
                width={18}
                height={18}
                className="w-4 h-4 shrink-0 object-contain"
              />
              <span>{formatSeconds(paraElapsedSec)}</span>
            </span>
            {!isExam && (
              <span
                className="inline-flex items-center gap-0.5 font-bold tabular-nums px-1.5 py-0 rounded-[var(--radius-sm)] text-xs leading-5"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))',
                  color: 'var(--color-correct)',
                }}
              >
                <img
                  src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/xp.webp`}
                  alt=""
                  aria-hidden="true"
                  loading="eager"
                  width={18}
                  height={18}
                  className="w-4 h-4 shrink-0 object-contain"
                />
                +{session.totalXp}
              </span>
            )}
          </div>

          {/* R2 Press SVG — Bàn In Toà Soạn (R4 minh hoạ, chỉ desktop ≥ 768px) */}
          <svg
            aria-hidden="true"
            className="hidden md:block shrink-0"
            width="130" height="54"
            viewBox="0 0 130 62"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ opacity: isExam ? 0.4 : 1 }}
          >
            {/* Cuộn giấy */}
            <rect x="8" y="18" width="34" height="38" rx="3" fill="var(--color-surface-2)" stroke="var(--color-border)" strokeWidth="1.5" />
            <line x1="14" y1="26" x2="36" y2="26" stroke="var(--color-reading)" strokeWidth="2" strokeLinecap="round" />
            <line x1="14" y1="32" x2="36" y2="32" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="14" y1="38" x2="36" y2="38" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="14" y1="44" x2="28" y2="44" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            {/* Máy in */}
            <rect x="50" y="8" width="72" height="46" rx="4" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="1.5" />
            <rect x="56" y="14" width="60" height="8" rx="2" fill="color-mix(in srgb, var(--color-reading) 25%, transparent)" stroke="var(--color-reading)" strokeWidth="1" />
            <line x1="56" y1="26" x2="80" y2="26" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="56" y1="31" x2="80" y2="31" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="84" y1="26" x2="110" y2="26" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="84" y1="31" x2="110" y2="31" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="56" y1="38" x2="110" y2="38" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="56" y1="43" x2="88" y2="43" stroke="var(--color-text-dim)" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="50" y="54" width="72" height="8" rx="2" fill="var(--color-surface-2)" stroke="var(--color-border)" strokeWidth="1" />
          </svg>
        </div>

        {/* Hàng 2: Kiểu chấm + Đổi bài + (desktop: Timer + XP) — ẩn trên mobile khi isExam (thi thử cố định bài) */}
        <div
          className={`${isExam ? 'hidden sm:flex' : 'flex'} flex-wrap items-center justify-between gap-1.5 sm:gap-2 sm:pt-2 sm:border-t min-w-0`}
          style={{ borderColor: 'color-mix(in srgb, var(--color-border) 60%, transparent)' }}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 sm:flex-none">
            {gameMode === 'training' && (
              <div
                className="inline-flex items-center gap-0.5 sm:gap-1 p-0 sm:p-0.5 rounded-[var(--radius-sm)] border text-xs shrink-0"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
                role="group"
                aria-label="Kiểu chấm bài"
              >
                <button
                  type="button"
                  onClick={() => {
                    setLevel(3);
                    setGradingOverride('per_paragraph');
                  }}
                  data-testid="r2-mode-per-paragraph"
                  className="px-2 sm:px-2.5 min-h-[44px] rounded font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor:
                      session.config.gradingMode === 'per_paragraph'
                        ? 'var(--color-surface)'
                        : 'transparent',
                    color:
                      session.config.gradingMode === 'per_paragraph'
                        ? 'var(--color-reading)'
                        : 'var(--color-text-dim)',
                  }}
                >
                  Từng đoạn
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLevel(8);
                    setGradingOverride('end_of_passage');
                  }}
                  data-testid="r2-mode-end-passage"
                  className="px-2 sm:px-2.5 min-h-[44px] rounded font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor:
                      session.config.gradingMode === 'end_of_passage'
                        ? 'var(--color-surface)'
                        : 'transparent',
                    color:
                      session.config.gradingMode === 'end_of_passage'
                        ? 'var(--color-reading)'
                        : 'var(--color-text-dim)',
                  }}
                >
                  Chấm cả bài
                </button>
              </div>
            )}

            {/* Công tắc Đọc ngược */}
            {!isExam && (
              <button
                type="button"
                onClick={() => setReverseMode(true)}
                data-testid="r2-reverse-toggle"
                className="min-h-[44px] inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-vocab) 12%, var(--color-surface-2))',
                  borderColor: 'color-mix(in srgb, var(--color-vocab) 40%, var(--color-border))',
                  color: 'var(--color-vocab)',
                }}
              >
                <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Đọc ngược</span>
                <span className="sm:hidden">Ngược</span>
              </button>
            )}

            {/* Passage picker button + Sheet (thay <select> gốc để đạt D10 & U7) */}
            {catalog.length > 1 && !isExam && (
              <>
                <button
                  type="button"
                  onClick={() => setPassageSheetOpen(true)}
                  className="min-w-0 max-w-full sm:max-w-[320px] min-h-[44px] inline-flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer ml-auto sm:ml-0"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <span className="sr-only">Chọn bài đọc: </span>
                  <span className="hidden sm:inline truncate">
                    Bài {passageNum} · {passage.title}
                  </span>
                  <span className="shrink-0 font-semibold sm:font-medium" style={{ color: 'var(--color-text)' }}>
                    Đổi bài
                  </span>
                </button>
                <Sheet
                  open={passageSheetOpen}
                  onClose={() => setPassageSheetOpen(false)}
                  title="Chọn bài đọc R2"
                  subtitle="Chọn bài đọc nối tiêu đề đoạn để luyện tập."
                >
                  <div className="space-y-2">
                    {catalog.map((c) => {
                      const active = c.id === selectedCatalogId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setPassageSheetOpen(false);
                            void handleSelectCatalogPassage(c.id);
                          }}
                          className="w-full text-left min-h-[44px] px-3.5 py-2.5 rounded-[var(--radius-md)] border cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'color-mix(in srgb, var(--color-reading) 14%, var(--color-surface-2))'
                              : 'var(--color-surface-2)',
                            borderColor: active ? 'var(--color-reading)' : 'var(--color-border)',
                            color: 'var(--color-text)',
                          }}
                        >
                          <div className="text-sm font-semibold">
                            Bài {c.level.replace(/^P/i, '')} · {c.title}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                            {c.paragraphCount} đoạn · {c.wordCount} từ
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Sheet>
              </>
            )}
          </div>

          {/* Desktop Timer + XP */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-bold tabular-nums"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: isOverTimeTarget
                  ? 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface-2))'
                  : 'var(--color-surface-2)',
                borderColor: isOverTimeTarget ? 'var(--color-partial)' : 'var(--color-border)',
                color: isOverTimeTarget ? 'var(--color-partial)' : 'var(--color-text)',
              }}
              data-testid="r2-skimming-timer"
              title={`Mục tiêu đọc lướt: ${targetSec}s/đoạn (+5 XP nếu đạt)`}
            >
              <img
                src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/clock.webp`}
                alt=""
                aria-hidden="true"
                loading="eager"
                width={32}
                height={32}
                className="w-8 h-8 -my-1.5 shrink-0 object-contain"
              />
              <span>
                {formatSeconds(paraElapsedSec)} / {formatSeconds(targetSec)}
              </span>
            </div>

            {!isExam && (
              <span
                className="inline-flex items-center gap-1.5 font-bold tabular-nums px-2 py-1 rounded-[var(--radius-sm)] text-xs"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))',
                  color: 'var(--color-correct)',
                }}
              >
                <img
                  src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/xp.webp`}
                  alt=""
                  aria-hidden="true"
                  loading="eager"
                  width={32}
                  height={32}
                  className="w-8 h-8 -my-1.5 shrink-0 object-contain"
                />
                +{session.totalXp} XP
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-column Newsroom Layout: Left Bản thảo | Right Kho tít */}
      <div className="min-[900px]:grid min-[900px]:grid-cols-12 min-[900px]:gap-5 items-start">
        {/* LEFT COLUMN: BẢN THẢO (MANUSCRIPT) */}
        <section
          aria-label="Bản thảo bài báo"
          className="min-[900px]:col-span-7 rounded-[var(--radius-lg)] border flex flex-col overflow-hidden"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {/* Manuscript Toolbar — gọn 1 hàng trên mobile, có chip mở Đoạn mở đầu (A) */}
          <div
            className="px-2 sm:px-4 py-0 sm:py-2 border-b flex items-center justify-between gap-1 sm:gap-2 flex-wrap"
            style={{
              borderColor: 'var(--color-border)',
              background:
                'linear-gradient(90deg, color-mix(in srgb, var(--color-reading) 8%, var(--color-surface)), var(--color-surface))',
            }}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <img
                src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/goal.webp`}
                alt=""
                aria-hidden="true"
                loading="eager"
                width={28}
                height={28}
                className="w-5 h-5 sm:w-8 sm:h-8 shrink-0 object-contain"
              />
              <span
                className="text-xs font-bold uppercase tracking-wider truncate"
                style={{ color: 'var(--color-text-dim)' }}
              >
                <span className="sm:hidden">Bản thảo · Bài {passageNum}</span>
                <span className="hidden sm:inline">Bản thảo · Bài {passageNum} · {passage.wordCount} từ</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 max-w-full">
              {isExam && (
                <button
                  type="button"
                  onClick={() => setMobileBankOpen(true)}
                  className="min-[900px]:hidden inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <ListChecks className="w-3.5 h-3.5 shrink-0" />
                  <span>Kho tít ({session.headings.length})</span>
                </button>
              )}
              {/* Mobile chip mở Đoạn mở đầu (A) — ẩn thẻ Đoạn A khỏi luồng dọc mặc định để Đoạn B bắt đầu ở y ≤ 190px */}
              {introParas.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !anyIntroExpanded;
                    const patch: Record<string, boolean> = {};
                    for (const p of introParas) patch[p.label] = nextVal;
                    setExpandedIntroParas((prev) => ({ ...prev, ...patch }));
                  }}
                  aria-pressed={anyIntroExpanded}
                  data-testid="r2-toggle-intro-mobile"
                  className="sm:hidden inline-flex items-center gap-1 min-h-[44px] px-2 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: anyIntroExpanded
                      ? 'color-mix(in srgb, var(--color-reading) 16%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                    borderColor: anyIntroExpanded ? 'var(--color-reading)' : 'var(--color-border)',
                    color: anyIntroExpanded ? 'var(--color-reading)' : 'var(--color-text-dim)',
                  }}
                >
                  <span>{anyIntroExpanded ? `Ẩn đoạn ${introParas[0].label}` : `Đọc đoạn ${introParas[0].label}`}</span>
                </button>
              )}

              {/* 4 Chế độ Giấy Đọc (L-05: đồng bộ R1/R3/N4, ẩn khi Exam khóa giấy trắng) */}
              {!isExam && (
                <div
                  className="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-[var(--radius-sm)] border max-w-full"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                  role="group"
                  aria-label="Chế độ giấy đọc"
                  data-testid="r2-paper-mode-group"
                >
                  {READING_PAPER_MODES.map((pm) => {
                    const active = activePaperMode === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        aria-pressed={active}
                        aria-label={`Giấy đọc: ${pm.labelVi}`}
                        title={pm.labelVi}
                        data-testid={`r2-paper-mode-${pm.id}`}
                        onClick={() => handleSelectPaperMode(pm.id)}
                        className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-2 py-1 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--color-reading) 16%, var(--color-surface))'
                            : 'transparent',
                          color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3.5 h-3.5 rounded-full border shrink-0"
                          style={pm.swatchStyle}
                        />
                        <span className="hidden lg:inline whitespace-nowrap">{pm.shortLabelVi}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {session.config.mainIdeaStep !== 'off' && (
                <button
                  type="button"
                  onClick={() => setClickSelectsSentence((v) => !v)}
                  aria-pressed={clickSelectsSentence}
                  data-testid="r2-toggle-sentence-select"
                  className="inline-flex items-center gap-1 sm:gap-1.5 min-h-[44px] px-2 sm:px-3 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: clickSelectsSentence
                      ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                    borderColor: clickSelectsSentence ? 'var(--color-info)' : 'var(--color-border)',
                    color: clickSelectsSentence ? 'var(--color-text)' : 'var(--color-text-dim)',
                  }}
                >
                  <img
                    src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/lightbulb.webp`}
                    alt=""
                    aria-hidden="true"
                    loading="eager"
                    width={24}
                    height={24}
                    className="w-5 h-5 sm:w-7 sm:h-7 -my-1 shrink-0 object-contain"
                  />
                  <span className="sm:hidden">Bôi câu</span>
                  <span className="hidden sm:inline">Chạm câu để bôi ý chính</span>
                </button>
              )}
            </div>
          </div>

          {/* Paragraph List */}
          <div
            data-paper-mode={activePaperMode}
            data-paper={activePaperMode === 'default' ? undefined : toCanonicalDataPaper(activePaperMode)}
            className="p-1 sm:p-4 space-y-2 sm:space-y-4 min-[900px]:max-h-[calc(100vh-355px)] min-[900px]:overflow-y-auto transition-colors"
            style={{
              ...activePaperSpec.surfaceStyle,
              backgroundColor: 'var(--color-surface)',
              color: 'var(--color-text)',
            }}
          >
            {passage.paragraphs.map((para, paraIdx) => {
              const taskIdx = session.tasks.findIndex((t) => t.paragraphLabel === para.label);
              const task = taskIdx >= 0 ? session.tasks[taskIdx] : null;
              const isActive = Boolean(currentTask && currentTask.paragraphLabel === para.label);
              const res = session.results[para.label];
              const assignedKey = session.assignedHeadings[para.label];
              const printedHeadingKey = res ? res.correctHeadingKey : assignedKey;
              const printedHeadingText = printedHeadingKey ? headingByKey[printedHeadingKey] : undefined;
              const userSpan = session.userMainIdeaSpans[para.label];
              const showGoldAnswer = Boolean(res && task?.mainIdeaSpan);

              // Phân biệt đoạn đang chọn bằng nền surface-2 + viền trái reading (không hạ opacity để giữ chuẩn AA ≥ 4.5:1)
              const isInteractiveSwitch =
                Boolean(task) &&
                !task?.isExample &&
                (session.config.gradingMode === 'end_of_passage' || Boolean(res));

              const isOpeningIntro = paraIdx === 0 && (!task || task.isExample);
              const isCollapsedIntro = Boolean(isOpeningIntro && !isActive && !expandedIntroParas[para.label]);

              return (
                <div
                  key={para.label}
                  ref={isActive ? activeParaElRef : undefined}
                  onClick={() => {
                    if (isInteractiveSwitch && taskIdx >= 0 && !isActive) {
                      handleFocusParagraph(taskIdx);
                    }
                  }}
                  data-testid={`r2-paragraph-${para.label}`}
                  className={`${isCollapsedIntro ? 'hidden sm:block p-2.5 sm:p-3' : 'p-3 sm:p-4'} rounded-[var(--radius-md)] border transition-colors ${
                    isInteractiveSwitch && !isActive ? 'cursor-pointer' : ''
                  }`}
                  style={{
                    backgroundColor: isActive
                      ? 'var(--color-surface-2)'
                      : 'var(--color-surface)',
                    borderColor: isActive ? 'var(--color-reading)' : 'var(--color-border)',
                    borderLeftWidth: isActive ? '4px' : '1px',
                    borderLeftColor: isActive ? 'var(--color-reading)' : 'var(--color-border)',
                  }}
                >
                  {/* Paragraph header row + Printed Serif Headline */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 sm:mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="inline-flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] border text-xs font-bold shrink-0"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          backgroundColor: isActive
                            ? 'var(--color-reading)'
                            : 'var(--color-surface-2)',
                          borderColor: isActive ? 'var(--color-reading)' : 'var(--color-border)',
                          color: isActive ? 'var(--color-on-accent)' : 'var(--color-text-dim)',
                        }}
                      >
                        {para.label}
                      </span>

                      {task?.isExample && <Pill tone="neutral">Ví dụ có sẵn</Pill>}

                      {!task && (
                        <span className="text-xs italic" style={{ color: 'var(--color-text-faint)' }}>
                          {paraIdx === 0
                            ? 'Đoạn mở đầu (không đặt tít)'
                            : 'Đoạn kết (không đặt tít)'}
                        </span>
                      )}

                      {isActive && task && !res && (
                        <span className="text-xs font-semibold" style={{ color: 'var(--color-reading)' }}>
                          Đang biên tập
                        </span>
                      )}
                    </div>

                    {isOpeningIntro && !isActive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedIntroParas((prev) => ({ ...prev, [para.label]: !prev[para.label] }));
                        }}
                        className="text-xs font-semibold px-2.5 py-1 min-h-[44px] rounded-[var(--radius-sm)] border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                          color: 'var(--color-reading)',
                        }}
                      >
                        {isCollapsedIntro ? 'Xem đoạn mở đầu' : 'Thu gọn'}
                      </button>
                    )}

                    {res && (
                      <Pill tone={res.headingCorrect ? 'correct' : 'wrong'}>
                        {res.headingCorrect
                          ? isExam
                            ? '✓ Đúng'
                            : `✓ +${res.totalXp} điểm`
                          : `Đúng: ${res.correctHeadingKey}`}
                      </Pill>
                    )}

                    {!res &&
                      assignedKey &&
                      session.config.gradingMode === 'end_of_passage' && (
                        <div className="flex items-center gap-1.5">
                          <Pill tone="reading">Đã chọn: {assignedKey}</Pill>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSession(clearHeadingChoice(session, para.label));
                            }}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded hover:opacity-80 cursor-pointer"
                            style={{ color: 'var(--color-text-dim)' }}
                            aria-label={`Bỏ chọn tít đoạn ${para.label}`}
                            title="Bỏ chọn tít"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                  </div>

                  {/* Printed Headline in Bold Serif — tắt layoutId khi đã chấm (res) để không đụng Kho tít tạo hộp đen rỗng */}
                  <AnimatePresence mode="wait">
                    {printedHeadingKey && printedHeadingText && (
                      <motion.div
                        key={`${para.label}-${printedHeadingKey}-${res ? 'graded' : 'draft'}`}
                        layoutId={!res && !isExam && !prefersReduced ? `r2-heading-${printedHeadingKey}` : undefined}
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={prefersReduced ? { duration: 0.1 } : spring.snappy}
                        className="mb-2.5 px-3 py-2 rounded-[var(--radius-sm)] border-l-2"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--color-reading) 10%, var(--color-surface))',
                          borderLeftColor: 'var(--color-reading)',
                        }}
                        data-testid={`r2-printed-heading-${para.label}`}
                      >
                        <div
                          className="text-base sm:text-lg font-bold leading-snug"
                          style={{
                            fontFamily: 'var(--font-reading)',
                            color: 'var(--color-text)',
                          }}
                        >
                          <span
                            className="mr-2 text-xs uppercase"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              color: 'var(--color-reading)',
                            }}
                          >
                            {printedHeadingKey}.
                          </span>
                          {printedHeadingText}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Inline Mobile Feedback Banner đặt ngay ĐẦU đoạn đang active (ngay dưới tiêu đề đoạn, không tuột xuống y=1535) */}
                  {isActive && res && (
                    <div
                      className="min-[900px]:hidden mb-3 p-3 rounded-[var(--radius-md)] border-2 space-y-2"
                      style={{
                        backgroundColor: res.headingCorrect
                          ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))'
                          : 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface))',
                        borderColor: res.headingCorrect
                          ? 'var(--color-correct)'
                          : 'var(--color-wrong)',
                      }}
                      data-testid="r2-mobile-inline-feedback"
                      role="region"
                      aria-live="polite"
                    >
                      <div className="flex items-center justify-between gap-2 text-sm font-bold">
                        <span style={{ color: 'var(--color-text)' }}>
                          {res.headingCorrect
                            ? 'Đặt tít chuẩn xác!'
                            : `Chưa đúng — Đáp án đúng: ${res.correctHeadingKey}`}
                        </span>
                        {!isExam && (
                          <Pill tone={res.headingCorrect ? 'correct' : 'wrong'}>
                            +{res.totalXp} điểm
                          </Pill>
                        )}
                      </div>
                      {res.distractorType && (
                        <Pill tone="wrong">
                          Bẫy: {HEADING_DISTRACTOR_LABELS_VI[res.distractorType]}
                        </Pill>
                      )}
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text)' }}>
                        {res.feedbackVi}
                      </p>
                    </div>
                  )}

                  {/* Paragraph text with Highlighter (bọc riêng hidden sm:block ngoài <p className="line-clamp-2"> để cắt dòng chuẩn trên desktop) */}
                  {isCollapsedIntro ? (
                    <div className="hidden sm:block">
                      <p
                        className="text-sm leading-snug line-clamp-2"
                        style={{ fontFamily: 'var(--font-reading)', color: 'var(--color-text-dim)' }}
                      >
                        {para.text}
                      </p>
                    </div>
                  ) : (
                    <Highlighter
                      paragraphLabel={para.label}
                      text={para.text}
                      mode={
                        isActive &&
                        !isCurrentGraded &&
                        session.config.mainIdeaStep !== 'off'
                          ? 'evidence'
                          : 'readonly'
                      }
                      clickSelectsSentence={clickSelectsSentence}
                      userSpans={userSpan ? [userSpan] : []}
                      answerSpans={showGoldAnswer && task?.mainIdeaSpan ? [task.mainIdeaSpan] : []}
                      autoScrollToAnswer={false}
                      onSelectSpan={(sp) => {
                        if (!isActive || isCurrentGraded) return;
                        playSfx('highlight', { examMode: gameMode === 'exam' });
                        const tr = selectMainIdeaSpan(session, {
                          paragraph: para.label,
                          start: sp.start,
                          end: sp.end,
                          quote: sp.quote ?? para.text.slice(sp.start, sp.end),
                        });
                        setSession(tr.state);
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT COLUMN (DESKTOP >= 900px): KHO TÍT + FEEDBACK */}
        <aside
          aria-label="Kho tiêu đề"
          className="hidden min-[900px]:flex min-[900px]:col-span-5 flex-col gap-4 min-[900px]:sticky min-[900px]:top-4"
        >
          <LiveCard skill="reading" tilt={false} breathing={false} examMode={isExam}>
          <div className="p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center gap-2">
                <motion.img
                  src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/bookmark.webp`}
                  alt=""
                  aria-hidden="true"
                  loading="eager"
                  width={32}
                  height={32}
                  className="w-8 h-8 shrink-0 object-contain"
                  animate={
                    !isExam && !prefersReduced
                      ? { y: [0, -2, 0], scale: [1, 1.05, 1] }
                      : undefined
                  }
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                />
                <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-text)' }}>
                  Kho tít ({session.headings.length})
                </h2>
              </div>
              <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Phím 1–9 chọn nhanh
              </span>
            </div>

            <div className="max-h-[calc(100vh-425px)] overflow-y-auto pr-1">
              {isDesktop ? renderHeadlineBankList(true) : null}
            </div>
          </div>
          </LiveCard>

          {/* Immediate Feedback Card (per_paragraph mode) */}
          <AnimatePresence mode="wait">
            {activeResult && (
              <motion.div
                key={`fb-${activeResult.qid}-${shakeTrigger}`}
                variants={prefersReduced ? reducedRouteVariants : feedbackSlideVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                <Card
                  padding="md"
                  className="space-y-2.5"
                  style={{
                    borderColor: activeResult.headingCorrect
                      ? 'var(--color-correct)'
                      : activeResult.mainIdeaCorrect
                        ? 'var(--color-partial)'
                        : 'var(--color-wrong)',
                  }}
                  data-testid="r2-feedback-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      {activeResult.headingCorrect ? (
                        <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--color-correct)' }} />
                      ) : activeResult.mainIdeaCorrect ? (
                        <AlertTriangle className="w-4 h-4" style={{ color: 'var(--color-partial)' }} />
                      ) : (
                        <XCircle className="w-4 h-4" style={{ color: 'var(--color-wrong)' }} />
                      )}
                      <span style={{ color: 'var(--color-text)' }}>
                        {activeResult.headingCorrect
                          ? 'Đặt tít chuẩn xác!'
                          : activeResult.mainIdeaCorrect
                            ? 'Đúng ý chính · Chưa đúng tít'
                            : 'Chưa khớp ý chính'}
                      </span>
                    </div>
                    <Pill
                      tone={
                        activeResult.headingCorrect
                          ? 'correct'
                          : activeResult.mainIdeaCorrect
                            ? 'partial'
                            : 'wrong'
                      }
                    >
                      +{activeResult.totalXp} XP
                    </Pill>
                  </div>

                  {activeResult.distractorType && (
                    <div>
                      <Pill tone="wrong">
                        Bẫy: {HEADING_DISTRACTOR_LABELS_VI[activeResult.distractorType]}
                      </Pill>
                    </div>
                  )}

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text)' }}>
                    {activeResult.feedbackVi}
                  </p>

                  {currentTask && (
                    <ExplanationV2Card
                      explanation={buildFallbackExplanationV2({
                        explanationVi: activeResult.feedbackVi,
                        evidence: currentTask.mainIdeaSpan ? [currentTask.mainIdeaSpan] : [],
                        distractors: currentTask.distractors,
                        preScanHintVi: `Đọc câu chủ đề và ý xuyên suốt Đoạn ${currentTask.paragraphLabel} thay vì bám từ khóa lẻ.`,
                      })}
                      questionId={activeResult.qid}
                      sourceTag="r2_headline_editor"
                      compact={true}
                    />
                  )}

                  {!activeResult.headingCorrect && !session.reserved && (
                    <div
                      className="text-xs flex items-center gap-1.5 pt-1"
                      style={{ color: 'var(--color-text-dim)' }}
                    >
                      <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--color-vocab)' }} />
                      <span>Đã lưu câu này vào lịch ôn tập hằng ngày.</span>
                    </div>
                  )}
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>

      {/* Sticky Bottom Action Bar (tắt fixed bottom-0 khi isExam để không đè thanh ExamFrame — REVIEW-A #3) */}
      <div
        className={
          isExam
            ? 'rounded-[var(--radius-lg)] border px-3 sm:px-4 py-2.5'
            : 'fixed bottom-0 left-0 right-0 z-30 border-t px-3 sm:px-4 py-2 sm:py-2.5 backdrop-blur-md min-[900px]:static min-[900px]:rounded-[var(--radius-lg)] min-[900px]:border'
        }
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-surface) 95%, transparent)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          {/* Step indicators */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
            {/* Biểu tượng Editor Desk R2 — ẩn hoàn toàn ở Exam (B7) */}
            {!isExam && (
              <motion.img
                src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/bookmark.webp`}
                alt=""
                aria-hidden="true"
                loading="eager"
                width={28}
                height={28}
                className="w-7 h-7 shrink-0 object-contain"
                animate={
                  !prefersReduced
                    ? { y: [0, -2, 0], scale: [1, 1.05, 1] }
                    : undefined
                }
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
            {session.config.mainIdeaStep !== 'off' && (
              <div className="inline-flex items-center gap-1.5">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: activeUserSpan
                      ? 'var(--color-correct)'
                      : 'var(--color-surface-2)',
                    color: activeUserSpan ? 'var(--color-bg)' : 'var(--color-text-dim)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  {activeUserSpan ? <Check className="w-3 h-3" /> : '1'}
                </span>
                <span style={{ color: 'var(--color-text)' }}>
                  Bôi ý chính
                  {session.config.mainIdeaStep === 'optional' && (
                    <span style={{ color: 'var(--color-text-dim)' }}> (tuỳ chọn +5 XP)</span>
                  )}
                </span>
              </div>
            )}

            <div className="inline-flex items-center gap-1.5">
              <span
                className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold"
                style={{
                  backgroundColor: activeChosenKey
                    ? 'var(--color-reading)'
                    : 'var(--color-surface-2)',
                  color: activeChosenKey ? 'var(--color-bg)' : 'var(--color-text-dim)',
                  border: '1px solid var(--color-border)',
                }}
              >
                {activeChosenKey ? <Check className="w-3 h-3" /> : '2'}
              </span>
              <span style={{ color: 'var(--color-text)' }}>
                Chọn tít:{' '}
                <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-reading)' }}>
                  {activeChosenKey ? `[ ${activeChosenKey} ]` : '[ — ]'}
                </strong>
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 ml-auto">
            {/* Narrow screen button to open Kho tít Bottom Sheet */}
            <Button
              variant="secondary"
              size="md"
              className="min-[900px]:hidden"
              leftIcon={<ListChecks className="w-4 h-4" />}
              onClick={() => setMobileBankOpen(true)}
              data-testid="r2-open-mobile-bank"
            >
              Kho tít ({session.headings.length})
            </Button>

            {session.config.gradingMode === 'per_paragraph' ? (
              isCurrentGraded ? (
                <Button
                  variant="primary"
                  skill="reading"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={handleAdvanceNext}
                  data-testid="r2-next-paragraph-btn"
                >
                  {editableTasks.every((t) => session.lockedParagraphs[t.paragraphLabel])
                    ? 'Xem trang báo hoàn chỉnh (Enter)'
                    : 'Đoạn tiếp theo (Enter)'}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  skill="reading"
                  disabled={!canPlaceCurrentHeading}
                  onClick={handleSubmitParagraph}
                  data-testid="r2-place-heading-btn"
                  style={
                    !canPlaceCurrentHeading
                      ? {
                          backgroundColor: 'var(--color-surface-2)',
                          color: 'var(--color-text-dim)',
                          borderColor: 'var(--color-border)',
                          opacity: 1,
                        }
                      : undefined
                  }
                >
                  Đặt tít (Enter)
                </Button>
              )
            ) : (
              <Button
                variant="primary"
                skill="reading"
                disabled={!canSubmitWholePassage}
                onClick={() => handleSubmitAllPassage()}
                data-testid="r2-submit-passage-btn"
                style={
                  !canSubmitWholePassage
                    ? {
                        backgroundColor: 'var(--color-surface-2)',
                        color: 'var(--color-text-dim)',
                        borderColor: 'var(--color-border)',
                        opacity: 1,
                      }
                    : undefined
                }
              >
                Nộp cả bài ({assignedCount}/{editableTasks.length})
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sheet for Kho tít (< 900px) */}
      <Sheet
        open={mobileBankOpen}
        onClose={() => setMobileBankOpen(false)}
        side="bottom"
        title={`Kho tít — Đoạn ${currentTask?.paragraphLabel ?? ''}`}
        subtitle="Mỗi tít chỉ dùng 1 lần. Chọn tít phù hợp nhất với ý chính cả đoạn."
      >
        {!isDesktop ? renderHeadlineBankList(true) : null}
      </Sheet>
    </div>
  );

  if (isExam) {
    const examNavItems: QuestionNavItem[] = editableTasks.map((t, idx) => ({
      qid: t.qid,
      number: idx + 1,
      answered: Boolean(session.assignedHeadings[t.paragraphLabel]),
      flagged: false,
    }));
    const activeQid = currentTask?.qid ?? editableTasks[0]?.qid ?? '';
    return (
      <ExamFrame
        title={`IELTS Academic Reading · ${passage.title}`}
        subtitle={`${editableTasks.length} đoạn cần đặt tiêu đề · Tự nộp khi hết 20 phút`}
        durationSec={20 * 60}
        submitted={session.completed}
        navItems={examNavItems}
        currentQid={activeQid}
        onSelectQuestion={(qid) => {
          const idx = session.tasks.findIndex((t) => t.qid === qid);
          if (idx >= 0) handleFocusParagraph(idx);
        }}
        onSubmit={() => handleSubmitAllPassage(true)}
        onExit={() => onExit()}
      >
        {workspaceContent}
      </ExamFrame>
    );
  }

  return workspaceContent;
};

export default R2HeadlineEditor;
