import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileText,
  Gem,
  Headphones,
  Highlighter as HighlighterIcon,
  Lock,
  PenLine,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Wind,
} from 'lucide-react';
import type { GameProps } from '../registry';
import type {
  ListeningEpisode,
  ListeningQuestionGroup,
  ReadingPassage,
  ReadingQuestionGroup,
} from '../../core/content/schemas';
import { registerProgressSaver } from '../../core/adaptive/progressSaver';
import { sfxEngine } from '../../core/audio/sfx';
import { useAtmosphere } from '../../app/providers';
import {
  TrackPlayerController,
  createIdleTrackState,
  type TrackPlayerState,
} from '../../core/audio/trackPlayer';
import { BAND_GATE_RULES } from '../../core/band/bandGate';
import {
  AnswerInput,
  Button,
  Card,
  ChoiceButton,
  MapView,
  Modal,
  Pill,
  QuestionNav,
  Skeleton,
  TrackPlayer,
  formatSeconds,
  type AssignedMapSlotInfo,
  type QuestionNavItem,
  type TextSpan,
} from '../../design/components';
import { PassageView } from '../_shared/PassageView';
import { PostMortem, type PostMortemReason } from '../_shared/PostMortem';

const LazyChartRenderer = React.lazy(() =>
  import('../_shared/ChartRenderer').then((m) => ({ default: m.ChartRenderer })),
);
import {
  loadAllExamSets,
  loadExamSetContent,
  type X1ExamSetMeta,
  type X1LoadedExamContent,
} from './x1Loader';
import {
  ERROR_BUDGET_GEMS_TOTAL,
  LISTENING_DURATION_SEC,
  LISTENING_REVIEW_DURATION_SEC,
  PRE_EXAM_UNLOAD_SEC,
  READING_DURATION_SEC,
  TARGET_BAND_OPTIONS,
  WRITING_DURATION_SEC,
  X1_SCOPE_OPTIONS,
  buildWeeklyFocusRecommendation,
  clearActiveExamSession,
  countWords,
  createInitialActiveSession,
  finalizeX1ExamSession,
  getOrderedStages,
  getQuestionTypeLabelVi,
  getScopeMeta,
  loadActiveExamSession,
  parseEmbeddedMcqPrompt,
  readAttemptedSetsMap,
  saveActiveExamSession,
  saveWeeklyFocusRecommendation,
  type X1ActiveSession,
  type X1ActiveStage,
  type X1AttemptedSetsMap,
  type X1ExamReport,
  type X1ExamScope,
  type X1WeeklyFocusRecommendation,
} from './engine';

type X1Phase = 'lobby' | 'unload' | 'exam' | 'report';

const STAGE_TOTAL_SEC: Record<X1ActiveStage, number> = {
  listening: LISTENING_DURATION_SEC,
  listening_review: LISTENING_REVIEW_DURATION_SEC,
  reading: READING_DURATION_SEC,
  writing: WRITING_DURATION_SEC,
};

function getMultiSelectedKeys(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\s,;]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    ),
  ).sort();
}

function getFirstQidForStage(
  stage: X1ActiveStage,
  content: X1LoadedExamContent,
  partIdx: number,
  passageIdx: number,
): string {
  if (stage === 'listening' || stage === 'listening_review') {
    const ep = content.listeningEpisodes[partIdx] ?? content.listeningEpisodes[0];
    return ep?.questionGroups[0]?.questions[0]?.qid ?? '';
  }
  if (stage === 'reading') {
    const p = content.readingPassages[passageIdx] ?? content.readingPassages[0];
    return p?.questionGroups[0]?.questions[0]?.qid ?? '';
  }
  return '';
}

export const X1ExamRoom: React.FC<GameProps> = ({ onExit, onExamModeChange }) => {
  const [phase, setPhase] = useState<X1Phase>('lobby');
  const [loadingSets, setLoadingSets] = useState(true);
  const [loadingExam, setLoadingExam] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [examSets, setExamSets] = useState<X1ExamSetMeta[]>([]);
  const [attemptedMap, setAttemptedMap] = useState<X1AttemptedSetsMap>({});
  const [savedSession, setSavedSession] = useState<X1ActiveSession | null>(null);

  // Lobby selections
  const [selectedSetId, setSelectedSetId] = useState<string>('');
  const [selectedScope, setSelectedScope] = useState<X1ExamScope>('full_lr');
  const [predictedBand, setPredictedBand] = useState<number>(7.0);
  const [enableUnload, setEnableUnload] = useState<boolean>(false);

  // Ephemeral Pre-Exam Unload (never saved anywhere)
  const [unloadSec, setUnloadSec] = useState<number>(PRE_EXAM_UNLOAD_SEC);
  const [unloadDraft, setUnloadDraft] = useState<string>('');

  // Active exam state
  const [activeContent, setActiveContent] = useState<X1LoadedExamContent | null>(null);
  const [session, setSession] = useState<X1ActiveSession | null>(null);
  const sessionRef = useRef<X1ActiveSession | null>(null);
  sessionRef.current = session;

  // Ctrl+F blocker notice
  const [ctrlFNotice, setCtrlFNotice] = useState<boolean>(false);
  const ctrlFTimerRef = useRef<number | null>(null);

  // Submit confirmation modal
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Listening TrackPlayer
  const playerRef = useRef<TrackPlayerController | null>(null);
  const [trackState, setTrackState] = useState<TrackPlayerState>(createIdleTrackState);

  // Report & Mandatory PostMortem
  const [report, setReport] = useState<X1ExamReport | null>(null);
  const [postMortemDone, setPostMortemDone] = useState<boolean>(false);
  const [weeklyFocus, setWeeklyFocus] = useState<X1WeeklyFocusRecommendation | null>(null);
  const [showAllReview, setShowAllReview] = useState<boolean>(false);

  const { setExamLock } = useAtmosphere();

  // Force Tier 0 exam mode on PlayScreen shell + mute non-exam SFX immediately on mount
  useEffect(() => {
    onExamModeChange?.(true);
    setExamLock(true, 'x1');
    sfxEngine.setExamMode(true);
    return () => {
      setExamLock(false, 'x1');
      sfxEngine.setExamMode(false);
    };
  }, [onExamModeChange, setExamLock]);

  // Load exam sets, attempt history, and any in-progress session on mount
  useEffect(() => {
    let active = true;
    setLoadingSets(true);
    Promise.all([loadAllExamSets(), readAttemptedSetsMap(), loadActiveExamSession()])
      .then(([sets, history, existing]) => {
        if (!active) return;
        setExamSets(sets);
        setAttemptedMap(history);
        setSavedSession(existing);
        if (sets.length > 0) {
          setSelectedSetId((prev) => prev || sets[0].id);
        }
      })
      .catch(() => {
        if (active) setLoadError('Không thể nạp danh sách đề phòng thi.');
      })
      .finally(() => {
        if (active) setLoadingSets(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Register progress saver while exam is active so PlayScreen exit saves exact progress
  useEffect(() => {
    if (phase !== 'exam') return;
    const unregister = registerProgressSaver(async () => {
      if (sessionRef.current) {
        await saveActiveExamSession(sessionRef.current);
      }
    });
    return unregister;
  }, [phase]);

  // Block Ctrl+F / Cmd+F strictly while inside the exam room
  useEffect(() => {
    if (phase !== 'exam') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        e.stopPropagation();
        setCtrlFNotice(true);
        if (ctrlFTimerRef.current !== null) {
          window.clearTimeout(ctrlFTimerRef.current);
        }
        ctrlFTimerRef.current = window.setTimeout(() => {
          setCtrlFNotice(false);
        }, 4500);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (ctrlFTimerRef.current !== null) {
        window.clearTimeout(ctrlFTimerRef.current);
      }
    };
  }, [phase]);

  // Pre-exam unload 3-minute countdown (ephemeral)
  useEffect(() => {
    if (phase !== 'unload') return;
    const id = window.setInterval(() => {
      setUnloadSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Exam stage countdown timer (no pause button; auto-advances stage or submits at 0)
  const submitExamRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    if (phase !== 'exam' || !session || submitting) return;
    const id = window.setInterval(() => {
      setSession((prev) => {
        if (!prev) return prev;
        const curStage = prev.stage;
        const curSec = prev.remainingSec[curStage] ?? 0;
        if (curSec <= 1) {
          const stages = getOrderedStages(prev.scope);
          const idx = stages.indexOf(curStage);
          if (idx >= 0 && idx < stages.length - 1) {
            const nextStage = stages[idx + 1];
            const nextSession: X1ActiveSession = {
              ...prev,
              stage: nextStage,
              remainingSec: { ...prev.remainingSec, [curStage]: 0 },
              updatedAt: Date.now(),
            };
            void saveActiveExamSession(nextSession);
            return nextSession;
          }
          // Last stage finished -> trigger finalize outside state updater
          window.setTimeout(() => {
            void submitExamRef.current();
          }, 0);
          return {
            ...prev,
            remainingSec: { ...prev.remainingSec, [curStage]: 0 },
          };
        }
        const nextSec = curSec - 1;
        const nextSession: X1ActiveSession = {
          ...prev,
          remainingSec: { ...prev.remainingSec, [curStage]: nextSec },
        };
        if (nextSec % 10 === 0) {
          void saveActiveExamSession(nextSession);
        }
        return nextSession;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, session?.stage, submitting]);

  // Manage TrackPlayerController lifecycle for Listening stage
  const currentListeningEpisode: ListeningEpisode | null = useMemo(() => {
    if (!activeContent || !session) return null;
    return activeContent.listeningEpisodes[session.currentPartIndex] ?? null;
  }, [activeContent, session?.currentPartIndex]);

  useEffect(() => {
    if (phase !== 'exam' || !session || session.stage !== 'listening' || !currentListeningEpisode) {
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
        setTrackState(createIdleTrackState());
      }
      return;
    }

    const controller = new TrackPlayerController();
    playerRef.current = controller;
    const unsub = controller.onStateChange((next) => {
      setTrackState(next);
      if (next.status === 'playing' || next.status === 'ended') {
        setSession((prev) => {
          if (!prev) return prev;
          if (prev.playedListeningParts.includes(prev.currentPartIndex)) return prev;
          const updated: X1ActiveSession = {
            ...prev,
            playedListeningParts: [...prev.playedListeningParts, prev.currentPartIndex],
            updatedAt: Date.now(),
          };
          void saveActiveExamSession(updated);
          return updated;
        });
      }
    });

    controller.load(currentListeningEpisode.audio.path, {
      durationHintSec: currentListeningEpisode.audio.durationSec,
      examLocked: true,
    });

    // Preload next part audio if available
    const nextEp = activeContent?.listeningEpisodes[session.currentPartIndex + 1];
    if (nextEp) {
      controller.preload(nextEp.audio.path);
    }

    return () => {
      unsub();
      controller.destroy();
      if (playerRef.current === controller) {
        playerRef.current = null;
      }
    };
  }, [phase, session?.stage, currentListeningEpisode?.id, activeContent]);

  // Helper to update session + autosave immediately
  const updateSession = useCallback(
    (updater: (prev: X1ActiveSession) => X1ActiveSession) => {
      setSession((prev) => {
        if (!prev) return prev;
        const next = { ...updater(prev), updatedAt: Date.now() };
        void saveActiveExamSession(next);
        return next;
      });
    },
    [],
  );

  // Start a fresh exam (or enter Pre-Exam Unload first)
  const beginExamLoad = useCallback(
    async (
      meta: X1ExamSetMeta,
      scope: X1ExamScope,
      bandPred: number,
      existing?: X1ActiveSession | null,
    ) => {
      setLoadingExam(true);
      setLoadError(null);
      try {
        const scopeMeta = getScopeMeta(scope);
        const content = await loadExamSetContent(meta, {
          includeListening: scopeMeta.includesListening,
          includeReading: scopeMeta.includesReading,
          includeWriting: scopeMeta.includesWriting,
        });
        const activeSess =
          existing ??
          createInitialActiveSession({
            setId: meta.id,
            setTitle: meta.title,
            provenanceTier: meta.provenanceTier,
            scope,
            predictedBand: bandPred,
            firstQid: getFirstQidForStage(getOrderedStages(scope)[0] ?? 'listening', content, 0, 0),
          });
        setActiveContent(content);
        setSession(activeSess);
        await saveActiveExamSession(activeSess);
        setSavedSession(activeSess);
        setUnloadDraft('');
        setPhase('exam');
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? `Không thể nạp nội dung đề thi: ${err.message}`
            : 'Không thể nạp nội dung đề thi.',
        );
      } finally {
        setLoadingExam(false);
      }
    },
    [],
  );

  const selectedSet = useMemo(
    () => examSets.find((s) => s.id === selectedSetId) ?? examSets[0] ?? null,
    [examSets, selectedSetId],
  );

  const handleStartFromLobby = async () => {
    if (!selectedSet) return;
    if (enableUnload) {
      setUnloadSec(PRE_EXAM_UNLOAD_SEC);
      setUnloadDraft('');
      setPhase('unload');
      return;
    }
    await beginExamLoad(selectedSet, selectedScope, predictedBand, null);
  };

  const handleFinishUnload = async () => {
    // Explicitly discard ephemeral unload text without storing anywhere
    setUnloadDraft('');
    if (!selectedSet) {
      setPhase('lobby');
      return;
    }
    await beginExamLoad(selectedSet, selectedScope, predictedBand, null);
  };

  const handleResumeSavedSession = async () => {
    if (!savedSession) return;
    const meta = examSets.find((s) => s.id === savedSession.setId);
    if (!meta) {
      setLoadError('Không tìm thấy gói đề của phiên đang lưu.');
      return;
    }
    await beginExamLoad(meta, savedSession.scope, savedSession.predictedBand, savedSession);
  };

  const handleDiscardSavedSession = async () => {
    await clearActiveExamSession();
    setSavedSession(null);
  };

  // Finalize & grade exam
  const handleFinalizeExam = useCallback(async () => {
    const currentSess = sessionRef.current;
    if (!currentSess || !activeContent || submitting) return;
    setSubmitting(true);
    setSubmitConfirmOpen(false);
    try {
      const res = await finalizeX1ExamSession({
        session: currentSess,
        listeningEpisodes: activeContent.listeningEpisodes,
        readingPassages: activeContent.readingPassages,
        writingTask1Id: activeContent.writingTask1?.id,
        writingTask2Id: activeContent.writingTask2?.id,
      });
      setReport(res);
      setSavedSession(null);
      setPhase('report');

      // If 0 wrong items, automatically save maintenance recommendation so exit is unlocked
      if (res.postMortemItems.length === 0) {
        const rec = buildWeeklyFocusRecommendation({ report: res, postMortemTags: {} });
        await saveWeeklyFocusRecommendation(rec);
        setWeeklyFocus(rec);
        setPostMortemDone(true);
      } else {
        setPostMortemDone(false);
        setWeeklyFocus(null);
      }

      const refreshedMap = await readAttemptedSetsMap();
      setAttemptedMap(refreshedMap);
    } finally {
      setSubmitting(false);
    }
  }, [activeContent, submitting]);

  submitExamRef.current = handleFinalizeExam;

  const handlePostMortemComplete = useCallback(
    async (tags: Record<string, PostMortemReason>) => {
      if (!report) return;
      const rec = buildWeeklyFocusRecommendation({ report, postMortemTags: tags });
      await saveWeeklyFocusRecommendation(rec);
      setWeeklyFocus(rec);
      setPostMortemDone(true);
    },
    [report],
  );

  // Stage transitions
  const handleAdvanceStage = useCallback(() => {
    if (!session || !activeContent) return;
    const stages = getOrderedStages(session.scope);
    const idx = stages.indexOf(session.stage);
    if (idx < 0 || idx >= stages.length - 1) {
      setSubmitConfirmOpen(true);
      return;
    }
    const nextStage = stages[idx + 1];
    const nextQid = getFirstQidForStage(nextStage, activeContent, 0, 0);
    updateSession((prev) => ({
      ...prev,
      stage: nextStage,
      currentPartIndex: 0,
      currentPassageIndex: 0,
      currentQid: nextQid,
    }));
  }, [session, activeContent, updateSession]);

  // Answer updates
  const setListeningAnswer = useCallback(
    (qid: string, value: string) => {
      updateSession((prev) => ({
        ...prev,
        currentQid: qid,
        listeningAnswers: { ...prev.listeningAnswers, [qid]: value },
      }));
    },
    [updateSession],
  );

  const setReadingAnswer = useCallback(
    (qid: string, value: string) => {
      updateSession((prev) => ({
        ...prev,
        currentQid: qid,
        readingAnswers: { ...prev.readingAnswers, [qid]: value },
      }));
    },
    [updateSession],
  );

  const toggleMultiChoice = useCallback(
    (
      skill: 'L' | 'R',
      groupQids: readonly string[],
      optionKey: string,
      maxSelect: number,
    ) => {
      updateSession((prev) => {
        const map = skill === 'L' ? prev.listeningAnswers : prev.readingAnswers;
        const combined = groupQids.map((id) => map[id] ?? '').join(',');
        const current = getMultiSelectedKeys(combined);
        let next: string[];
        if (current.includes(optionKey)) {
          next = current.filter((k) => k !== optionKey);
        } else if (current.length < maxSelect) {
          next = [...current, optionKey].sort();
        } else {
          next = [...current.slice(1), optionKey].sort();
        }
        const nextMap = { ...map };
        groupQids.forEach((id, idx) => {
          nextMap[id] = next[idx] ?? '';
        });
        return skill === 'L'
          ? { ...prev, currentQid: groupQids[0] ?? prev.currentQid, listeningAnswers: nextMap }
          : { ...prev, currentQid: groupQids[0] ?? prev.currentQid, readingAnswers: nextMap };
      });
    },
    [updateSession],
  );

  const toggleFlagQid = useCallback(
    (qid: string) => {
      updateSession((prev) => {
        const exists = prev.flaggedQids.includes(qid);
        return {
          ...prev,
          flaggedQids: exists
            ? prev.flaggedQids.filter((id) => id !== qid)
            : [...prev.flaggedQids, qid],
        };
      });
    },
    [updateSession],
  );

  // Reading highlight & notes callbacks (persisted continuously in x1_active_session)
  const currentPassage: ReadingPassage | null = useMemo(() => {
    if (!activeContent || !session) return null;
    return activeContent.readingPassages[session.currentPassageIndex] ?? null;
  }, [activeContent, session?.currentPassageIndex]);

  const handleAddReadingHighlight = useCallback(
    (paragraph: string, span: TextSpan) => {
      if (!currentPassage) return;
      const pid = currentPassage.id;
      updateSession((prev) => {
        const byPara = prev.readingHighlights[pid] ?? {};
        const list = byPara[paragraph] ?? [];
        const withId: TextSpan = {
          ...span,
          id: span.id ?? `hl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        };
        return {
          ...prev,
          readingHighlights: {
            ...prev.readingHighlights,
            [pid]: {
              ...byPara,
              [paragraph]: [...list, withId],
            },
          },
        };
      });
    },
    [currentPassage, updateSession],
  );

  const handleUpdateReadingNote = useCallback(
    (paragraph: string, spanId: string, note: string) => {
      if (!currentPassage) return;
      const pid = currentPassage.id;
      updateSession((prev) => {
        const byPara = prev.readingHighlights[pid] ?? {};
        const list = (byPara[paragraph] ?? []).map((sp) =>
          sp.id === spanId ? { ...sp, note } : sp,
        );
        return {
          ...prev,
          readingHighlights: {
            ...prev.readingHighlights,
            [pid]: { ...byPara, [paragraph]: list },
          },
        };
      });
    },
    [currentPassage, updateSession],
  );

  const handleRemoveReadingHighlight = useCallback(
    (paragraph: string, spanId: string) => {
      if (!currentPassage) return;
      const pid = currentPassage.id;
      updateSession((prev) => {
        const byPara = prev.readingHighlights[pid] ?? {};
        const list = (byPara[paragraph] ?? []).filter((sp) => sp.id !== spanId);
        return {
          ...prev,
          readingHighlights: {
            ...prev.readingHighlights,
            [pid]: { ...byPara, [paragraph]: list },
          },
        };
      });
    },
    [currentPassage, updateSession],
  );

  // Build QuestionNav items for current section
  const { navItems, totalAnsweredSummary } = useMemo(() => {
    if (!session || !activeContent) {
      return { navItems: [] as QuestionNavItem[], totalAnsweredSummary: { answered: 0, total: 0 } };
    }
    const flagSet = new Set(session.flaggedQids);

    if (session.stage === 'listening' || session.stage === 'listening_review') {
      let globalOffset = 0;
      let totalQ = 0;
      let answeredAll = 0;
      const items: QuestionNavItem[] = [];

      activeContent.listeningEpisodes.forEach((ep, idx) => {
        const epQuestions = ep.questionGroups.flatMap((g) => g.questions);
        for (const q of epQuestions) {
          totalQ += 1;
          const ans = (session.listeningAnswers[q.qid] ?? '').trim();
          if (ans.length > 0) answeredAll += 1;
          if (idx === session.currentPartIndex) {
            items.push({
              qid: q.qid,
              number: globalOffset + 1,
              answered: ans.length > 0,
              flagged: flagSet.has(q.qid),
            });
          }
          globalOffset += 1;
        }
      });

      return { navItems: items, totalAnsweredSummary: { answered: answeredAll, total: totalQ } };
    }

    if (session.stage === 'reading') {
      let globalOffset = 0;
      let totalQ = 0;
      let answeredAll = 0;
      const items: QuestionNavItem[] = [];

      activeContent.readingPassages.forEach((p, idx) => {
        const pQuestions = p.questionGroups.flatMap((g) => g.questions);
        for (const q of pQuestions) {
          totalQ += 1;
          const ans = (session.readingAnswers[q.qid] ?? '').trim();
          if (ans.length > 0) answeredAll += 1;
          if (idx === session.currentPassageIndex) {
            items.push({
              qid: q.qid,
              number: globalOffset + 1,
              answered: ans.length > 0,
              flagged: flagSet.has(q.qid),
            });
          }
          globalOffset += 1;
        }
      });

      return { navItems: items, totalAnsweredSummary: { answered: answeredAll, total: totalQ } };
    }

    return { navItems: [], totalAnsweredSummary: { answered: 0, total: 0 } };
  }, [session, activeContent]);

  const scrollToQuestion = useCallback(
    (qid: string) => {
      updateSession((prev) => ({ ...prev, currentQid: qid }));
      const el = document.querySelector(`[data-x1-qid="${qid}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    [updateSession],
  );

  // =========================================================================
  // RENDER: LOBBY (NOTE: ZERO "Band ≈" AND ZERO "Luyện" — e2e/shell-flow.spec.ts!)
  // =========================================================================
  if (phase === 'lobby') {
    const selectedHistory = selectedSet ? attemptedMap[selectedSet.id] : undefined;

    return (
      <div
        data-theme="exam"
        data-mode="exam"
        data-testid="x1-exam-room"
        className="min-h-[calc(100vh-56px)] px-3 sm:px-6 py-5 sm:py-7 overflow-x-hidden"
        style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text)' }}
      >
        <div className="max-w-4xl mx-auto space-y-5 min-w-0">
          {/* Exam Hall Banner */}
          <Card padding="md" className="space-y-3" data-testid="x1-lobby-header">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: 'var(--color-exam)' }} />
                <h1 className="text-lg sm:text-xl font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                  Phòng thi chính thức · Mô phỏng thi máy
                </h1>
              </div>
              <Pill tone="exam" icon={<Lock className="w-3.5 h-3.5" />}>
                Chế độ: Thi · Chuẩn máy tính IDP/BC
              </Pill>
            </div>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              Không bật gợi ý, không có phím tắt Ctrl+F, âm thanh Listening phát đúng 1 lần kèm 2 phút soát đáp án cuối, bài đọc Reading chia hai cột có highlight &amp; ghi chú và lưu đáp án liên tục từng ô.
            </p>
          </Card>

          {/* Resume interrupted session banner */}
          {savedSession && (
            <Card
              padding="md"
              className="space-y-3"
              style={{
                borderColor: 'var(--color-info)',
                backgroundColor: 'color-mix(in srgb, var(--color-info) 10%, var(--color-surface))',
              }}
              data-testid="x1-resume-banner"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                    Phiên thi đang dở · Đã lưu tự động
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                    {savedSession.setTitle} · Giai đoạn:{' '}
                    {savedSession.stage === 'listening'
                      ? 'Listening'
                      : savedSession.stage === 'listening_review'
                        ? 'Soát cuối Listening'
                        : savedSession.stage === 'reading'
                          ? 'Reading'
                          : 'Writing'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    skill="exam"
                    size="sm"
                    loading={loadingExam}
                    onClick={() => void handleResumeSavedSession()}
                    data-testid="x1-resume-btn"
                  >
                    Tiếp tục phiên thi
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => void handleDiscardSavedSession()}
                    data-testid="x1-discard-session-btn"
                  >
                    Hủy phiên cũ
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {loadError && (
            <Card
              padding="sm"
              style={{
                borderColor: 'var(--color-wrong)',
                backgroundColor: 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface))',
              }}
            >
              <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-wrong)' }}>
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{loadError}</span>
              </div>
            </Card>
          )}

          {/* Step 1A: Select Exam Set (Built-in + BYOD .lexpack) */}
          <Card padding="md" className="space-y-3" data-testid="x1-set-picker">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                1. Chọn bộ đề thi
              </h2>
              <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {loadingSets ? 'Đang tải bộ đề...' : `${examSets.length} bộ đề sẵn có`}
              </span>
            </div>

            {loadingSets ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {examSets.map((set) => {
                  const active = selectedSet?.id === set.id;
                  const hist = attemptedMap[set.id];
                  const isGold = set.provenanceTier === 'GOLD_CAMBRIDGE';
                  return (
                    <button
                      key={set.id}
                      type="button"
                      onClick={() => setSelectedSetId(set.id)}
                      aria-pressed={active}
                      data-testid={`x1-set-${set.id}`}
                      className="w-full min-h-[60px] p-3.5 rounded-[var(--radius-md)] border text-left transition-colors cursor-pointer space-y-1.5"
                      style={{
                        backgroundColor: active
                          ? 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-2))'
                          : 'var(--color-surface-2)',
                        borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-sm">{set.title}</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isGold ? (
                            <Pill tone="partial" icon={<Award className="w-3 h-3" />}>
                              Chuẩn Vàng · Tính điểm chính thức
                            </Pill>
                          ) : (
                            <Pill tone="neutral">Đề mô phỏng phòng thi</Pill>
                          )}
                          {hist && (
                            <Pill tone="neutral">Đã thi {hist.attemptsCount} lần</Pill>
                          )}
                        </div>
                      </div>
                      {set.descriptionVi && (
                        <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                          {set.descriptionVi}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {selectedSet && selectedSet.provenanceTier === 'GOLD_CAMBRIDGE' && selectedHistory && (
              <p className="text-xs" style={{ color: 'var(--color-partial)' }}>
                Bộ đề Chuẩn Vàng này đã được thi trước đó — lần làm lại sẽ không ghi thêm vào đường điểm chính thức.
              </p>
            )}
          </Card>

          {/* Step 1B: Select Exam Scope */}
          <Card padding="md" className="space-y-3" data-testid="x1-scope-picker">
            <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
              2. Chọn phạm vi kỹ năng
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {X1_SCOPE_OPTIONS.map((opt) => {
                const active = selectedScope === opt.id;
                const disabled =
                  selectedSet !== null &&
                  ((opt.includesListening && !selectedSet.hasListening) ||
                    (opt.includesReading && !selectedSet.hasReading));
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => setSelectedScope(opt.id)}
                    data-testid={`x1-scope-${opt.id}`}
                    className="min-h-[52px] px-3.5 py-2.5 rounded-[var(--radius-md)] border text-left cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    style={{
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                      borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                    }}
                  >
                    <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                      {opt.labelVi}
                    </div>
                    <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--color-text-dim)' }}>
                      {opt.durationLabelVi}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Step 1C: Target Score Prediction + Optional Pre-Exam Unload */}
          <Card padding="md" className="space-y-4" data-testid="x1-prediction-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 shrink-0" style={{ color: 'var(--color-info)' }} />
                <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  3. Điểm mục tiêu dự kiến trước giờ thi
                </h2>
              </div>
              <span
                className="text-sm font-bold tabular-nums px-2.5 py-0.5 rounded border"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
                data-testid="x1-predicted-value"
              >
                {predictedBand.toFixed(1)}
              </span>
            </div>

            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Tự ước lượng mức điểm của phiên thi này (5.0 → 9.0). Nếu độ lệch tự đánh giá ≤ 0.5 sẽ nhận thưởng +20 XP hiệu chuẩn.
            </p>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn điểm mục tiêu dự kiến">
              {TARGET_BAND_OPTIONS.map((val) => {
                const active = predictedBand === val;
                return (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPredictedBand(val)}
                    data-testid={`x1-predict-${val.toFixed(1)}`}
                    className="min-w-[48px] min-h-[44px] px-2.5 rounded-[var(--radius-sm)] border text-xs font-bold tabular-nums cursor-pointer transition-colors"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                      borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                      color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                    }}
                  >
                    {val.toFixed(1)}
                  </button>
                );
              })}
            </div>

            {/* Optional 3-min Pre-Exam Unload toggle */}
            <label
              className="flex items-start gap-3 p-3 rounded-[var(--radius-md)] border cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: enableUnload ? 'var(--color-info)' : 'var(--color-border)',
              }}
            >
              <input
                type="checkbox"
                checked={enableUnload}
                onChange={(e) => setEnableUnload(e.target.checked)}
                data-testid="x1-unload-checkbox"
                className="mt-1 w-4 h-4 shrink-0 cursor-pointer"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="text-sm font-semibold flex items-center gap-1.5" style={{ color: 'var(--color-text)' }}>
                  <Wind className="w-4 h-4 shrink-0" style={{ color: 'var(--color-text-dim)' }} />
                  <span>Xả căng thẳng trước giờ thi (3 phút · tùy chọn)</span>
                </div>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Viết nhanh mọi suy nghĩ gây áp lực trong 3 phút để nhẹ đầu trước giờ bấm giờ. Nội dung không được lưu lại.
                </p>
              </div>
            </label>
          </Card>

          {/* Primary Start Action */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button variant="secondary" onClick={() => onExit()} data-testid="x1-lobby-exit">
              Quay lại
            </Button>
            <Button
              variant="primary"
              skill="exam"
              size="lg"
              disabled={!selectedSet || loadingSets}
              loading={loadingExam}
              rightIcon={<ChevronRight className="w-4 h-4" />}
              onClick={() => void handleStartFromLobby()}
              data-testid="x1-start-exam-btn"
            >
              {enableUnload ? 'Bắt đầu 3 phút xả căng thẳng' : 'Vào phòng thi ngay'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: OPTIONAL 3-MINUTE PRE-EXAM UNLOAD (EPHEMERAL, NEVER PERSISTED)
  // =========================================================================
  if (phase === 'unload') {
    return (
      <div
        data-theme="exam"
        data-mode="exam"
        data-testid="x1-unload-screen"
        className="min-h-[calc(100vh-56px)] px-3 sm:px-6 py-6 overflow-x-hidden"
        style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text)' }}
      >
        <div className="max-w-2xl mx-auto space-y-4">
          <Card padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wind className="w-5 h-5 shrink-0" style={{ color: 'var(--color-exam)' }} />
                <h1 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                  Xả căng thẳng trước giờ thi
                </h1>
              </div>
              <span
                className="px-3 py-1 rounded-[var(--radius-sm)] border text-sm font-bold tabular-nums"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                {formatSeconds(unloadSec)}
              </span>
            </div>

            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Gõ nhanh bất cứ điều gì đang khiến bạn hồi hộp lúc này. Khi bước vào phòng thi, toàn bộ nội dung ô này sẽ bị xóa sạch và không bao giờ được lưu lại.
            </p>

            <textarea
              value={unloadDraft}
              onChange={(e) => setUnloadDraft(e.target.value)}
              rows={7}
              placeholder="Gõ tự do mọi suy nghĩ của bạn trong 3 phút..."
              data-testid="x1-unload-textarea"
              className="w-full p-3.5 rounded-[var(--radius-md)] border text-base leading-relaxed resize-y"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                variant="primary"
                skill="exam"
                loading={loadingExam}
                onClick={() => void handleFinishUnload()}
                data-testid="x1-unload-continue-btn"
              >
                Xóa nháp &amp; Vào phòng thi
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: ACTIVE EXAM ROOM (TIER 0, NO PAUSE, CTRL+F BLOCKED, AUTOSAVE)
  // =========================================================================
  if (phase === 'exam' && session && activeContent) {
    const stage = session.stage;
    const stageRemaining = session.remainingSec[stage] ?? 0;
    const stageTotal = STAGE_TOTAL_SEC[stage];
    const isFinalTenPercent = stageRemaining <= stageTotal * 0.1;
    const stages = getOrderedStages(session.scope);
    const isLastStage = stages.indexOf(stage) === stages.length - 1;

    const stageTitleVi =
      stage === 'listening'
        ? `Listening · Phần ${session.currentPartIndex + 1}/${activeContent.listeningEpisodes.length}`
        : stage === 'listening_review'
          ? 'Listening · 2 phút soát đáp án cuối'
          : stage === 'reading'
            ? `Reading · Bài đọc ${session.currentPassageIndex + 1}/${activeContent.readingPassages.length}`
            : `Writing · ${session.currentWritingTask === 'task1' ? 'Task 1' : 'Task 2'}`;

    const currentHighlightsByPara = currentPassage
      ? session.readingHighlights[currentPassage.id] ?? {}
      : {};
    const currentHighlightCount = Object.values(currentHighlightsByPara).reduce(
      (sum, arr) => sum + arr.length,
      0,
    );

    return (
      <div
        data-theme="exam"
        data-mode="exam"
        data-testid="x1-exam-active"
        className="min-h-[calc(100vh-56px)] flex flex-col overflow-x-hidden"
        style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text)' }}
      >
        {/* Neutral Computer-Delivered IELTS Header (no pause button, no flashing red) */}
        <header
          className="px-3 sm:px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider rounded border shrink-0"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                PHÒNG THI
              </span>
              <h1 className="text-sm sm:text-base font-bold truncate" style={{ color: 'var(--color-text)' }}>
                {stageTitleVi}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
              <span className="truncate">{session.setTitle}</span>
              <span aria-hidden="true">·</span>
              <span data-testid="x1-autosave-indicator">Đã lưu tự động</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Neutral tabular-nums timer: gentle warm tone in final 10%, NO flashing red, NO pause */}
            <div
              role="timer"
              aria-label={`Thời gian còn lại ${formatSeconds(stageRemaining)}`}
              data-testid="x1-exam-timer"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-[var(--radius-sm)] border text-sm sm:text-base font-bold tabular-nums"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: isFinalTenPercent
                  ? 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface))'
                  : 'var(--color-surface)',
                borderColor: isFinalTenPercent ? 'var(--color-partial)' : 'var(--color-border)',
                color: isFinalTenPercent ? 'var(--color-partial)' : 'var(--color-text)',
              }}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatSeconds(stageRemaining)}</span>
            </div>

            {!isLastStage ? (
              <Button
                variant="secondary"
                size="sm"
                rightIcon={<ChevronRight className="w-4 h-4" />}
                onClick={handleAdvanceStage}
                data-testid="x1-next-stage-btn"
              >
                {stage === 'listening'
                  ? 'Vào 2’ soát cuối'
                  : stage === 'listening_review'
                    ? 'Sang Reading'
                    : 'Sang Writing'}
              </Button>
            ) : null}

            <Button
              variant="primary"
              skill="exam"
              size="sm"
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              onClick={() => setSubmitConfirmOpen(true)}
              data-testid="x1-submit-exam-btn"
            >
              Nộp bài
              {totalAnsweredSummary.total > 0
                ? ` (${totalAnsweredSummary.answered}/${totalAnsweredSummary.total})`
                : ''}
            </Button>
          </div>
        </header>

        {/* Polite Ctrl+F Blocked Toast Banner */}
        {ctrlFNotice && (
          <div
            role="status"
            aria-live="polite"
            data-testid="x1-ctrlf-notice"
            className="px-4 py-2.5 border-b text-xs sm:text-sm font-medium flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface))',
              borderColor: 'var(--color-partial)',
              color: 'var(--color-text)',
            }}
          >
            <span>
              Phòng thi thật trên máy không có Ctrl+F — hãy dùng kỹ năng đọc lướt &amp; highlight.
            </span>
            <button
              type="button"
              onClick={() => setCtrlFNotice(false)}
              className="text-xs underline cursor-pointer shrink-0"
              style={{ color: 'var(--color-text-dim)' }}
            >
              Đóng
            </button>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 p-3 sm:p-5 max-w-[1440px] w-full mx-auto space-y-4 min-w-0">
          {/* ---------------- LISTENING & LISTENING REVIEW ---------------- */}
          {(stage === 'listening' || stage === 'listening_review') && currentListeningEpisode && (
            <div className="space-y-4 min-w-0">
              {/* Part Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Các phần Listening">
                  {activeContent.listeningEpisodes.map((ep, idx) => {
                    const active = idx === session.currentPartIndex;
                    const qList = ep.questionGroups.flatMap((g) => g.questions);
                    const done = qList.filter(
                      (q) => (session.listeningAnswers[q.qid] ?? '').trim().length > 0,
                    ).length;
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() =>
                          updateSession((prev) => ({
                            ...prev,
                            currentPartIndex: idx,
                            currentQid: ep.questionGroups[0]?.questions[0]?.qid ?? prev.currentQid,
                          }))
                        }
                        data-testid={`x1-listening-part-${idx + 1}`}
                        className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--color-listening) 16%, var(--color-surface))'
                            : 'var(--color-surface)',
                          borderColor: active ? 'var(--color-listening)' : 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      >
                        <Headphones className="w-3.5 h-3.5 shrink-0" />
                        <span>Part {idx + 1}</span>
                        <span className="tabular-nums text-xs" style={{ color: 'var(--color-text-dim)' }}>
                          ({done}/{qList.length})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {stage === 'listening' &&
                  session.currentPartIndex < activeContent.listeningEpisodes.length - 1 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      rightIcon={<ChevronRight className="w-4 h-4" />}
                      onClick={() =>
                        updateSession((prev) => {
                          const nextIdx = Math.min(
                            activeContent.listeningEpisodes.length - 1,
                            prev.currentPartIndex + 1,
                          );
                          const nextEp = activeContent.listeningEpisodes[nextIdx];
                          return {
                            ...prev,
                            currentPartIndex: nextIdx,
                            currentQid:
                              nextEp?.questionGroups[0]?.questions[0]?.qid ?? prev.currentQid,
                          };
                        })
                      }
                      data-testid="x1-listening-next-part"
                    >
                      Chuyển sang Part {session.currentPartIndex + 2}
                    </Button>
                  )}
              </div>

              {/* Single-Pass Locked Audio Player (disabled in 2-min review) */}
              {stage === 'listening' ? (
                <TrackPlayer
                  status={
                    session.playedListeningParts.includes(session.currentPartIndex) &&
                    trackState.status === 'ready'
                      ? 'ended'
                      : trackState.status
                  }
                  currentTime={trackState.currentTime}
                  duration={trackState.duration || currentListeningEpisode.audio.durationSec}
                  rate={1}
                  volume={trackState.volume}
                  muted={trackState.muted}
                  examMode={true}
                  simulatedMode={trackState.simulatedMode}
                  autoplayBlocked={trackState.autoplayBlocked}
                  onPlay={() => void playerRef.current?.play()}
                  onPause={() => playerRef.current?.pause()}
                  onVolumeChange={(v) => playerRef.current?.setVolume(v)}
                  onToggleMute={() => playerRef.current?.setMuted(!trackState.muted)}
                  onRetryLoad={() =>
                    playerRef.current?.load(currentListeningEpisode.audio.path, {
                      durationHintSec: currentListeningEpisode.audio.durationSec,
                      examLocked: true,
                    })
                  }
                />
              ) : (
                <Card
                  padding="sm"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-info) 10%, var(--color-surface))',
                    borderColor: 'var(--color-info)',
                  }}
                  data-testid="x1-listening-review-banner"
                >
                  <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                    2 phút soát đáp án cuối — Âm thanh đã khóa. Hãy kiểm tra chính tả, số nhiều (-s) và giới hạn từ ở cả 4 Part trước khi chuyển phần.
                  </p>
                </Card>
              )}

              {/* Part Context & Questions */}
              <Card padding="md" className="space-y-4">
                <div className="space-y-1 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
                  <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                    {currentListeningEpisode.title}
                  </h2>
                  <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
                    {currentListeningEpisode.contextEn}
                  </p>
                </div>

                <div className="space-y-6">
                  {renderListeningGroups(
                    currentListeningEpisode,
                    activeContent.listeningEpisodes
                      .slice(0, session.currentPartIndex)
                      .reduce(
                        (acc, ep) =>
                          acc + ep.questionGroups.reduce((s, g) => s + g.questions.length, 0),
                        0,
                      ),
                    session.listeningAnswers,
                    session.currentQid,
                    setListeningAnswer,
                    (qids, optKey, max) => toggleMultiChoice('L', qids, optKey, max),
                    (qid) => updateSession((prev) => ({ ...prev, currentQid: qid })),
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* ---------------- READING (3 PASSAGES + HIGHLIGHT & NOTES) ---------------- */}
          {stage === 'reading' && currentPassage && (
            <div className="space-y-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Các bài đọc Reading">
                  {activeContent.readingPassages.map((p, idx) => {
                    const active = idx === session.currentPassageIndex;
                    const qList = p.questionGroups.flatMap((g) => g.questions);
                    const done = qList.filter(
                      (q) => (session.readingAnswers[q.qid] ?? '').trim().length > 0,
                    ).length;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() =>
                          updateSession((prev) => ({
                            ...prev,
                            currentPassageIndex: idx,
                            currentQid: p.questionGroups[0]?.questions[0]?.qid ?? prev.currentQid,
                          }))
                        }
                        data-testid={`x1-reading-passage-${idx + 1}`}
                        className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--color-reading) 16%, var(--color-surface))'
                            : 'var(--color-surface)',
                          borderColor: active ? 'var(--color-reading)' : 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      >
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span>Passage {idx + 1}</span>
                        <span className="tabular-nums text-xs" style={{ color: 'var(--color-text-dim)' }}>
                          ({done}/{qList.length})
                        </span>
                      </button>
                    );
                  })}
                </div>

                <Pill tone="neutral" icon={<HighlighterIcon className="w-3.5 h-3.5" />}>
                  Highlight &amp; ghi chú: {currentHighlightCount}
                </Pill>
              </div>

              <PassageView
                passage={currentPassage}
                highlighterMode="exam"
                allowGlossary={false}
                examHighlightsByPara={currentHighlightsByPara}
                onAddExamHighlight={handleAddReadingHighlight}
                onUpdateExamNote={handleUpdateReadingNote}
                onRemoveExamHighlight={handleRemoveReadingHighlight}
                passageHeading={`Passage ${session.currentPassageIndex + 1} · ${currentPassage.wordCount} từ`}
                questionTabLabel="Câu hỏi"
                questionTabBadge={`${navItems.filter((n) => n.answered).length}/${navItems.length}`}
              >
                <div className="space-y-4 min-w-0">
                  {renderReadingGroups(
                    currentPassage,
                    activeContent.readingPassages
                      .slice(0, session.currentPassageIndex)
                      .reduce(
                        (acc, p) =>
                          acc + p.questionGroups.reduce((s, g) => s + g.questions.length, 0),
                        0,
                      ),
                    session.readingAnswers,
                    setReadingAnswer,
                    (qids, optKey, max) => toggleMultiChoice('R', qids, optKey, max),
                  )}
                </div>
              </PassageView>
            </div>
          )}

          {/* ---------------- OPTIONAL WRITING (TASK 1 + TASK 2) ---------------- */}
          {stage === 'writing' && (
            <div className="space-y-4 min-w-0">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Writing Tasks">
                {(['task1', 'task2'] as const).map((task) => {
                  const active = session.currentWritingTask === task;
                  const wc = countWords(
                    task === 'task1' ? session.writingTask1Text : session.writingTask2Text,
                  );
                  const minTarget = task === 'task1' ? 150 : 250;
                  return (
                    <button
                      key={task}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() =>
                        updateSession((prev) => ({ ...prev, currentWritingTask: task }))
                      }
                      data-testid={`x1-writing-${task}-tab`}
                      className="min-h-[44px] px-3.5 py-2 rounded-[var(--radius-sm)] border text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
                      style={{
                        backgroundColor: active
                          ? 'color-mix(in srgb, var(--color-writing) 16%, var(--color-surface))'
                          : 'var(--color-surface)',
                        borderColor: active ? 'var(--color-writing)' : 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      <PenLine className="w-3.5 h-3.5 shrink-0" />
                      <span>{task === 'task1' ? 'Task 1 (≥150 từ)' : 'Task 2 (≥250 từ)'}</span>
                      <span
                        className="tabular-nums text-xs"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          color: wc >= minTarget ? 'var(--color-correct)' : 'var(--color-text-dim)',
                        }}
                      >
                        {wc} từ
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <Card padding="md" className="lg:col-span-5 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                    {session.currentWritingTask === 'task1'
                      ? 'Academic Writing Task 1 · Gợi ý 20 phút'
                      : 'Academic Writing Task 2 · Gợi ý 40 phút'}
                  </div>
                  <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--color-text)' }}>
                    {session.currentWritingTask === 'task1'
                      ? activeContent.writingTask1?.prompt ??
                        'Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.'
                      : activeContent.writingTask2?.prompt ??
                        'Write an academic essay presenting a clear position with relevant reasons and examples. Write at least 250 words.'}
                  </p>
                  {session.currentWritingTask === 'task1' &&
                    activeContent.writingTask1?.task1Full && (
                      <React.Suspense fallback={<Skeleton className="h-44 w-full" />}>
                        <LazyChartRenderer
                          visual={activeContent.writingTask1.task1Full}
                          compact={true}
                        />
                      </React.Suspense>
                    )}
                </Card>

                <Card padding="md" className="lg:col-span-7 space-y-2.5">
                  <div className="flex items-center justify-between text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    <span>Khung làm bài (lưu tự động từng ký tự)</span>
                    <span className="tabular-nums font-semibold" style={{ fontFamily: 'var(--font-mono)' }}>
                      {countWords(
                        session.currentWritingTask === 'task1'
                          ? session.writingTask1Text
                          : session.writingTask2Text,
                      )}{' '}
                      từ
                    </span>
                  </div>
                  <textarea
                    data-ui="passage"
                    value={
                      session.currentWritingTask === 'task1'
                        ? session.writingTask1Text
                        : session.writingTask2Text
                    }
                    onChange={(e) => {
                      const nextText = e.target.value;
                      updateSession((prev) =>
                        prev.currentWritingTask === 'task1'
                          ? { ...prev, writingTask1Text: nextText }
                          : { ...prev, writingTask2Text: nextText },
                      );
                    }}
                    rows={14}
                    spellCheck={false}
                    placeholder="Viết bài làm của bạn tại đây..."
                    data-testid="x1-writing-editor"
                    className="w-full p-3.5 rounded-[var(--radius-md)] border text-base leading-relaxed resize-y"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  />
                </Card>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Persistent Question Navigator */}
        {navItems.length > 0 && (
          <footer
            className="px-3 sm:px-5 py-2.5 border-t sticky bottom-0 z-10 shrink-0"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="max-w-[1440px] mx-auto">
              <QuestionNav
                items={navItems}
                currentQid={session.currentQid}
                onSelect={scrollToQuestion}
                onToggleFlag={toggleFlagQid}
              />
            </div>
          </footer>
        )}

        {/* Submit Confirmation Modal */}
        <Modal
          open={submitConfirmOpen}
          onClose={() => setSubmitConfirmOpen(false)}
          title="Nộp bài và chấm điểm?"
          subtitle={
            totalAnsweredSummary.total > 0
              ? `Bạn đã điền ${totalAnsweredSummary.answered}/${totalAnsweredSummary.total} câu hỏi.`
              : 'Xác nhận kết thúc bài thi và chấm kết quả.'
          }
          maxWidthClass="max-w-md"
          footer={
            <>
              <Button variant="secondary" onClick={() => setSubmitConfirmOpen(false)}>
                Kiểm tra tiếp
              </Button>
              <Button
                variant="primary"
                skill="exam"
                loading={submitting}
                onClick={() => void handleFinalizeExam()}
                data-testid="x1-confirm-submit-btn"
              >
                Chấm bài ngay
              </Button>
            </>
          }
        >
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            Sau khi nộp bài, hệ thống sẽ chấm điểm, đánh giá Ngân sách lỗi và mở bước Mổ đề bắt buộc để lên lịch bổ sung cho tuần tới.
          </p>
        </Modal>
      </div>
    );
  }

  // =========================================================================
  // RENDER: REPORT + BAND GATE + MANDATORY POST-MORTEM
  // =========================================================================
  if (phase === 'report' && report) {
    const wrongItems = report.allGradedItems.filter((i) => !i.correct);
    const visibleReview = showAllReview ? report.allGradedItems : wrongItems;

    return (
      <div
        data-theme="exam"
        data-mode="exam"
        data-testid="x1-report-screen"
        className="min-h-[calc(100vh-56px)] px-3 sm:px-6 py-6 overflow-x-hidden"
        style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text)' }}
      >
        <div className="max-w-4xl mx-auto space-y-5 min-w-0">
          {/* Band Gate Unlock Ceremony (only when newly unlocked on GOLD_CAMBRIDGE first attempt) */}
          {report.newlyUnlockedGates.length > 0 && (
            <Card
              padding="lg"
              className="space-y-3"
              style={{
                borderColor: 'var(--color-partial)',
                backgroundColor: 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface))',
              }}
              data-testid="x1-band-gate-celebration"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 shrink-0" style={{ color: 'var(--color-partial)' }} />
                  <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                    Chúc mừng vượt Cổng Band mới!
                  </h2>
                </div>
                <Pill tone="partial" icon={<Award className="w-3.5 h-3.5" />}>
                  +{report.bandGateXpEarned} Mastery XP (ngoài trần ngày)
                </Pill>
              </div>
              <div className="space-y-1.5 text-sm">
                {report.newlyUnlockedGates.map((g) => (
                  <p key={`${g.skill}-${g.level}`} style={{ color: 'var(--color-text)' }}>
                    <strong>
                      {g.skill === 'L' ? 'Listening' : 'Reading'} · Cổng {g.level.toFixed(1)}:
                    </strong>{' '}
                    <span style={{ color: 'var(--color-text-dim)' }}>
                      {BAND_GATE_RULES[g.level].unlocksVi}
                    </span>
                  </p>
                ))}
              </div>
            </Card>
          )}

          {/* Provenance & Official Status Banner */}
          <Card padding="md" className="space-y-2" data-testid="x1-official-status-banner">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--color-text)' }}>
                Kết quả phòng thi · {report.setTitle}
              </h1>
              <Pill tone={report.isOfficialGoldRecorded ? 'correct' : 'neutral'}>
                {report.isOfficialGoldRecorded ? 'Đã ghi Band chính thức' : 'Kết quả tham khảo'}
              </Pill>
            </div>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
              {report.officialStatusMessageVi}
            </p>
          </Card>

          {/* Objective Score Cards + Error Budget (5 gems = 35/40 threshold) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {report.listeningReport && (
              <SkillReportCard
                title="Listening"
                report={report.listeningReport}
                testIdPrefix="x1-score-L"
              />
            )}
            {report.readingReport && (
              <SkillReportCard
                title="Reading"
                report={report.readingReport}
                testIdPrefix="x1-score-R"
              />
            )}
          </div>

          {/* Writing Word Count Summary (if included) */}
          {report.writingWordCounts && (
            <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--color-writing)' }} />
                <span className="text-sm font-bold">Writing đã lưu vào kho bài viết</span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                <Pill tone={report.writingWordCounts.task1 >= 150 ? 'correct' : 'partial'}>
                  Task 1: {report.writingWordCounts.task1} từ
                </Pill>
                <Pill tone={report.writingWordCounts.task2 >= 250 ? 'correct' : 'partial'}>
                  Task 2: {report.writingWordCounts.task2} từ
                </Pill>
              </div>
            </Card>
          )}

          {/* Calibration & Mastery XP Summary */}
          <Card padding="md" className="flex flex-wrap items-center justify-between gap-3" data-testid="x1-calibration-summary">
            <div className="space-y-0.5 text-sm">
              <div className="font-bold">
                Hiệu chuẩn tự đánh giá: Dự kiến {report.predictedBand.toFixed(1)}
                {report.achievedBand !== null ? ` · Thực đạt ${report.achievedBand.toFixed(1)}` : ''}
              </div>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {report.calibrationAccurate
                  ? `Độ lệch ${report.calibrationDelta?.toFixed(1)} (≤ 0.5) — tự đánh giá sát thực tế.`
                  : 'Hoàn thành phòng thi không cộng XP thường; chỉ thưởng XP khi hiệu chuẩn sát hoặc vượt Cổng Band.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {report.calibrationXpEarned > 0 && (
                <Pill tone="correct">+{report.calibrationXpEarned} XP hiệu chuẩn</Pill>
              )}
              <Pill tone="neutral" data-testid="x1-total-xp-pill">
                Tổng thưởng phiên: +{report.totalMasteryXpEarned} XP
              </Pill>
            </div>
          </Card>

          {/* Mandatory PostMortem Step */}
          <section className="space-y-3" data-testid="x1-post-mortem-section">
            {report.postMortemItems.length > 0 ? (
              <PostMortem
                gameId="x1"
                passageId={report.setId}
                items={report.postMortemItems}
                onComplete={(tags) => void handlePostMortemComplete(tags)}
              />
            ) : (
              <Card padding="md" className="flex items-center gap-2 text-sm" style={{ borderColor: 'var(--color-correct)' }}>
                <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-correct)' }} />
                <span>Không có câu sai — bước Mổ đề hoàn tất tự động.</span>
              </Card>
            )}

            {weeklyFocus && (
              <Card
                padding="md"
                className="space-y-1.5"
                style={{
                  borderColor: 'var(--color-correct)',
                  backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))',
                }}
                data-testid="x1-weekly-focus-card"
              >
                <div className="text-sm font-bold" style={{ color: 'var(--color-correct)' }}>
                  Đã tạo nhiệm vụ tuần tới cho trang Hôm nay
                </div>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text)' }}>
                  {weeklyFocus.summaryVi}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {weeklyFocus.recommendedModes.map((modeId) => (
                    <Pill key={modeId} tone="info">
                      Đề xuất: {modeId.toUpperCase()}
                    </Pill>
                  ))}
                </div>
              </Card>
            )}
          </section>

          {/* Detailed Answer Review */}
          {report.allGradedItems.length > 0 && (
            <Card padding="md" className="space-y-3" data-testid="x1-answer-review">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">
                  Đối chiếu đáp án ({wrongItems.length} câu sai / {report.allGradedItems.length} câu)
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  rightIcon={
                    showAllReview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                  }
                  onClick={() => setShowAllReview((v) => !v)}
                >
                  {showAllReview ? 'Chỉ xem câu sai' : 'Xem toàn bộ đáp án'}
                </Button>
              </div>

              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {visibleReview.map((item) => (
                  <div
                    key={item.qid}
                    className="p-3 rounded-[var(--radius-sm)] border text-xs space-y-1"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: item.correct ? 'var(--color-border)' : 'var(--color-wrong)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {item.sectionLabel} · Câu {item.globalNumber} · {getQuestionTypeLabelVi(item.qType)}
                      </span>
                      <Pill tone={item.correct ? 'correct' : 'wrong'}>
                        {item.correct
                          ? `Đúng (${item.userAnswer})`
                          : `Bạn: ${item.userAnswer || '(trống)'} → Đáp án: ${item.expectedAnswer}`}
                      </Pill>
                    </div>
                    {item.explanationVi && (
                      <p style={{ color: 'var(--color-text-dim)' }}>{item.explanationVi}</p>
                    )}
                    {item.feedbackVi && (
                      <p style={{ color: 'var(--color-partial)' }}>{item.feedbackVi}</p>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Mandatory completion gate footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {!postMortemDone && (
              <p className="text-xs font-medium" style={{ color: 'var(--color-partial)' }}>
                Hoàn thành bước Mổ đề bắt buộc ở trên để mở nút rời phòng thi và cập nhật lịch tuần tới.
              </p>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={!postMortemDone}
                onClick={() => {
                  setReport(null);
                  setSession(null);
                  setActiveContent(null);
                  setPhase('lobby');
                }}
              >
                Chọn bộ đề khác
              </Button>
              <Button
                variant="primary"
                skill="exam"
                disabled={!postMortemDone}
                onClick={() => onExit(report)}
                data-testid="x1-report-finish-btn"
              >
                Hoàn tất &amp; Rời phòng thi
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto p-6 space-y-4">
      <Skeleton className="h-10 w-1/2" />
      <Skeleton lines={4} />
    </div>
  );
};

// ===========================================================================
// Sub-components: Skill Report Card (Error Budget 5 Gems)
// ===========================================================================

const SkillReportCard: React.FC<{
  title: string;
  report: NonNullable<X1ExamReport['listeningReport']>;
  testIdPrefix: string;
}> = ({ title, report, testIdPrefix }) => (
  <Card padding="md" className="space-y-3" data-testid={testIdPrefix}>
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-base font-bold">{title}</h2>
      <Pill tone={report.passedErrorBudget ? 'correct' : 'neutral'}>
        {report.rangeDisplayVi}
      </Pill>
    </div>

    <div className="flex items-baseline justify-between gap-2">
      <div className="text-2xl font-bold tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
        {report.rawOutOf40}/40
        {report.total !== 40 && (
          <span className="text-xs font-normal ml-1.5" style={{ color: 'var(--color-text-dim)' }}>
            ({report.correct}/{report.total} câu gốc)
          </span>
        )}
      </div>
      <div className="text-sm font-semibold tabular-nums" style={{ color: 'var(--color-text-dim)' }}>
        Quy đổi: {report.band.toFixed(1)}
      </div>
    </div>

    {/* Error Budget: 5 Gems = 35/40 threshold */}
    <div
      className="p-2.5 rounded-[var(--radius-sm)] border flex flex-wrap items-center justify-between gap-2 text-xs"
      style={{
        backgroundColor: 'var(--color-surface-2)',
        borderColor: report.passedErrorBudget ? 'var(--color-correct)' : 'var(--color-border)',
      }}
      data-testid={`${testIdPrefix}-gems`}
    >
      <span className="font-medium" style={{ color: 'var(--color-text-dim)' }}>
        Ngân sách lỗi (ngưỡng 35/40):
      </span>
      <div className="inline-flex items-center gap-1" aria-label={`Còn ${report.gemsRemaining} trên 5 ngọc`}>
        {Array.from({ length: ERROR_BUDGET_GEMS_TOTAL }).map((_, i) => {
          const intact = i < report.gemsRemaining;
          return (
            <Gem
              key={i}
              className="w-4 h-4"
              style={{
                color: intact ? 'var(--color-correct)' : 'var(--color-border)',
                opacity: intact ? 1 : 0.45,
              }}
            />
          );
        })}
        <span className="ml-1 font-bold tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
          {report.gemsRemaining}/5
        </span>
      </div>
    </div>
  </Card>
);

// ===========================================================================
// Question Renderers: Listening & Reading
// ===========================================================================

function renderListeningGroups(
  episode: ListeningEpisode,
  globalOffset: number,
  answers: Readonly<Record<string, string>>,
  currentQid: string,
  onChange: (qid: string, value: string) => void,
  onToggleMulti: (groupQids: readonly string[], optKey: string, max: number) => void,
  onFocusQid: (qid: string) => void,
): React.ReactNode {
  let num = globalOffset;
  return episode.questionGroups.map((group: ListeningQuestionGroup) => {
    const startNum = num + 1;
    const endNum = num + group.questions.length;
    const qNumberById = new Map<string, number>();
    for (const q of group.questions) {
      num += 1;
      qNumberById.set(q.qid, num);
    }

    // Map Labelling with interactive MapView
    if (group.type === 'map_labelling' && group.map) {
      const focusedQ =
        group.questions.find((q) => q.qid === currentQid) ?? group.questions[0];
      const assignedSlots: Record<string, AssignedMapSlotInfo> = {};
      for (const q of group.questions) {
        const chosen = (answers[q.qid] ?? '').trim().toUpperCase();
        if (chosen) {
          assignedSlots[chosen] = {
            questionNumber: qNumberById.get(q.qid) ?? q.number,
            label: q.prompt,
          };
        }
      }
      const slotKeys = group.map.slots.map((s) => s.key);

      return (
        <div key={group.groupId} className="space-y-3">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-listening)' }}>
              Câu {startNum}–{endNum} · Gắn nhãn bản đồ
            </div>
            <p className="text-sm font-medium">{group.instructions}</p>
          </div>

          <MapView
            spec={group.map}
            selectedKey={focusedQ ? (answers[focusedQ.qid] ?? '').trim().toUpperCase() || null : null}
            assignedSlots={assignedSlots}
            onSelectSlot={(slotKey) => {
              if (focusedQ) onChange(focusedQ.qid, slotKey);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {group.questions.map((q) => {
              const qNum = qNumberById.get(q.qid) ?? q.number;
              const val = (answers[q.qid] ?? '').trim().toUpperCase();
              const isFocused = focusedQ?.qid === q.qid;
              return (
                <div
                  key={q.qid}
                  data-x1-qid={q.qid}
                  onClick={() => onFocusQid(q.qid)}
                  className="p-3 rounded-[var(--radius-sm)] border space-y-2 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: isFocused ? 'var(--color-listening)' : 'var(--color-border)',
                  }}
                >
                  <div className="text-sm font-semibold">
                    <span className="tabular-nums mr-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                      {qNum}.
                    </span>
                    {q.prompt}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {slotKeys.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onChange(q.qid, k);
                        }}
                        data-testid={`x1-q-${q.qid}-opt-${k}`}
                        className="min-w-[36px] min-h-[36px] px-2 rounded border text-xs font-bold cursor-pointer"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          backgroundColor:
                            val === k
                              ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                              : 'var(--color-surface)',
                          borderColor: val === k ? 'var(--color-info)' : 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // Form / Note / Table / Summary Template with inline blanks
    if (group.template) {
      const qById = new Map(group.questions.map((q) => [q.qid, q]));
      return (
        <div key={group.groupId} className="space-y-3">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-listening)' }}>
              Câu {startNum}–{endNum}
            </div>
            <p className="text-sm font-medium">{group.instructions}</p>
          </div>

          <div
            className="rounded-[var(--radius-md)] border overflow-hidden"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-2)' }}
          >
            <div
              className="px-4 py-2.5 border-b font-bold text-sm"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
            >
              {group.template.title}
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
              {group.template.rows.map((row, rIdx) => {
                const blankQ = row.blankQid ? qById.get(row.blankQid) : undefined;
                const qNum = blankQ ? qNumberById.get(blankQ.qid) : undefined;
                return (
                  <div
                    key={`${group.groupId}-r-${rIdx}`}
                    data-x1-qid={blankQ?.qid}
                    className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 text-sm"
                  >
                    <div className="sm:w-44 shrink-0 font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                      {row.label}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
                      {row.value && <span>{row.value}</span>}
                      {blankQ && (
                        <div className="flex items-center gap-1.5 flex-1 min-w-[160px] max-w-xs">
                          <span
                            className="text-xs font-bold tabular-nums px-1.5 py-0.5 rounded border shrink-0"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              backgroundColor: 'var(--color-surface)',
                              borderColor: 'var(--color-border)',
                            }}
                          >
                            {qNum}
                          </span>
                          <AnswerInput
                            value={answers[blankQ.qid] ?? ''}
                            onChange={(v) => onChange(blankQ.qid, v)}
                            hideWordCount={true}
                            placeholder={`Đáp án câu ${qNum}`}
                            aria-label={`Câu ${qNum}: ${row.label}`}
                            data-testid={`x1-input-${blankQ.qid}`}
                            className="flex-1 min-w-0"
                          />
                        </div>
                      )}
                      {row.suffix && <span style={{ color: 'var(--color-text-dim)' }}>{row.suffix}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    // Multi-select group (Choose TWO letters, A-E)
    if (group.type === 'mcq_multi' && group.options) {
      const qids = group.questions.map((q) => q.qid);
      const selected = getMultiSelectedKeys(qids.map((id) => answers[id] ?? '').join(','));
      const maxSelect = group.questions.length;
      return (
        <div key={group.groupId} className="space-y-3" data-x1-qid={qids[0]}>
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-listening)' }}>
              Câu {startNum}–{endNum} · Chọn {maxSelect} đáp án ({selected.length}/{maxSelect})
            </div>
            <p className="text-sm font-medium">{group.instructions}</p>
          </div>
          <div className="space-y-2">
            {group.options.map((opt) => (
              <ChoiceButton
                key={opt.key}
                indexLabel={opt.key}
                label={opt.text}
                examMode={true}
                state={selected.includes(opt.key.toUpperCase()) ? 'selected' : 'idle'}
                onClick={() => onToggleMulti(qids, opt.key.toUpperCase(), maxSelect)}
                data-testid={`x1-multi-${group.groupId}-${opt.key}`}
              />
            ))}
          </div>
        </div>
      );
    }

    // MCQ Single / Matching
    if ((group.type === 'mcq_single' || group.type === 'matching') && group.options) {
      return (
        <div key={group.groupId} className="space-y-3">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-listening)' }}>
              Câu {startNum}–{endNum}
            </div>
            <p className="text-sm font-medium">{group.instructions}</p>
          </div>

          {group.type === 'matching' && (
            <div
              className="p-3 rounded-[var(--radius-sm)] border space-y-1 text-xs"
              style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
            >
              {group.options.map((opt) => (
                <div key={opt.key}>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>{opt.key}.</strong> {opt.text}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3">
            {group.questions.map((q) => {
              const qNum = qNumberById.get(q.qid) ?? q.number;
              const currentVal = (answers[q.qid] ?? '').trim().toUpperCase();
              const parsed = parseEmbeddedMcqPrompt(q.prompt, group.options);
              return (
                <div
                  key={q.qid}
                  data-x1-qid={q.qid}
                  className="p-3.5 rounded-[var(--radius-md)] border space-y-2.5"
                  style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
                >
                  <div className="text-sm font-semibold">
                    <span className="tabular-nums mr-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                      {qNum}.
                    </span>
                    {parsed.stem}
                  </div>
                  {group.type === 'matching' ? (
                    <div className="flex flex-wrap gap-1.5">
                      {group.options!.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => onChange(q.qid, opt.key)}
                          data-testid={`x1-q-${q.qid}-opt-${opt.key}`}
                          className="min-w-[40px] min-h-[40px] px-2.5 rounded border text-xs font-bold cursor-pointer"
                          style={{
                            fontFamily: 'var(--font-mono)',
                            backgroundColor:
                              currentVal === opt.key.toUpperCase()
                                ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                                : 'var(--color-surface)',
                            borderColor:
                              currentVal === opt.key.toUpperCase()
                                ? 'var(--color-info)'
                                : 'var(--color-border)',
                            color: 'var(--color-text)',
                          }}
                        >
                          {opt.key}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {parsed.options.map((opt) => (
                        <ChoiceButton
                          key={opt.key}
                          indexLabel={opt.key}
                          label={opt.text}
                          examMode={true}
                          state={currentVal === opt.key.toUpperCase() ? 'selected' : 'idle'}
                          onClick={() => onChange(q.qid, opt.key)}
                          data-testid={`x1-q-${q.qid}-opt-${opt.key}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // Default text completion fallback
    return (
      <div key={group.groupId} className="space-y-3">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-listening)' }}>
            Câu {startNum}–{endNum}
          </div>
          <p className="text-sm font-medium">{group.instructions}</p>
        </div>
        <div className="space-y-2.5">
          {group.questions.map((q) => {
            const qNum = qNumberById.get(q.qid) ?? q.number;
            return (
              <div key={q.qid} data-x1-qid={q.qid} className="space-y-1">
                <div className="text-sm font-medium">
                  <span className="tabular-nums font-bold mr-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                    {qNum}.
                  </span>
                  {q.prompt}
                </div>
                <AnswerInput
                  value={answers[q.qid] ?? ''}
                  onChange={(v) => onChange(q.qid, v)}
                  hideWordCount={true}
                  placeholder={`Đáp án câu ${qNum}`}
                  data-testid={`x1-input-${q.qid}`}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  });
}

function renderReadingGroups(
  passage: ReadingPassage,
  globalOffset: number,
  answers: Readonly<Record<string, string>>,
  onChange: (qid: string, value: string) => void,
  onToggleMulti: (groupQids: readonly string[], optKey: string, max: number) => void,
): React.ReactNode {
  let num = globalOffset;
  return passage.questionGroups.map((group: ReadingQuestionGroup) => {
    const startNum = num + 1;
    const endNum = num + group.questions.length;
    const qNumberById = new Map<string, number>();
    for (const q of group.questions) {
      num += 1;
      qNumberById.set(q.qid, num);
    }

    return (
      <Card key={group.groupId} padding="md" className="space-y-3">
        <div className="space-y-1 border-b pb-2.5" style={{ borderColor: 'var(--color-border)' }}>
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-reading)' }}>
            Câu {startNum}–{endNum} · {getQuestionTypeLabelVi(group.type)}
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
            {group.instructions}
          </p>
        </div>

        {/* Headings List Reference */}
        {group.type === 'headings' && group.headings && (
          <div
            className="p-3 rounded-[var(--radius-sm)] border space-y-1 text-xs"
            style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
          >
            <div className="font-bold mb-1">Danh sách tiêu đề:</div>
            {group.headings.map((h) => (
              <div key={h.key}>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{h.key}.</strong> {h.text}
              </div>
            ))}
          </div>
        )}

        {/* Word Bank / Matching Options Reference */}
        {(group.type === 'summary_wordlist' ||
          group.type === 'matching_features' ||
          group.type === 'sentence_endings') &&
          group.options && (
            <div
              className="p-3 rounded-[var(--radius-sm)] border space-y-1 text-xs"
              style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
            >
              {group.options.map((o) => (
                <div key={o.key}>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>{o.key}.</strong> {o.text}
                </div>
              ))}
            </div>
          )}

        {/* Summary Text Preview */}
        {group.summaryText && (
          <div
            className="p-3 rounded-[var(--radius-sm)] border text-sm leading-relaxed"
            style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
          >
            {group.summaryText}
          </div>
        )}

        {/* Multi-select Reading MCQ */}
        {group.type === 'mcq_multi' && group.options ? (
          <div className="space-y-2" data-x1-qid={group.questions[0]?.qid}>
            {group.options.map((opt) => {
              const qids = group.questions.map((q) => q.qid);
              const selected = getMultiSelectedKeys(qids.map((id) => answers[id] ?? '').join(','));
              return (
                <ChoiceButton
                  key={opt.key}
                  indexLabel={opt.key}
                  label={opt.text}
                  examMode={true}
                  state={selected.includes(opt.key.toUpperCase()) ? 'selected' : 'idle'}
                  onClick={() => onToggleMulti(qids, opt.key.toUpperCase(), group.questions.length)}
                  data-testid={`x1-rmulti-${group.groupId}-${opt.key}`}
                />
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {group.questions.map((q) => {
              const qNum = qNumberById.get(q.qid) ?? q.number;
              const val = answers[q.qid] ?? '';

              // TFNG / YNNG
              if (group.type === 'tfng' || group.type === 'ynng') {
                const choices =
                  group.type === 'tfng'
                    ? ['TRUE', 'FALSE', 'NOT GIVEN']
                    : ['YES', 'NO', 'NOT GIVEN'];
                return (
                  <div
                    key={q.qid}
                    data-x1-qid={q.qid}
                    className="p-3 rounded-[var(--radius-sm)] border space-y-2"
                    style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
                  >
                    <p className="text-sm font-medium leading-snug">
                      <span className="tabular-nums font-bold mr-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                        {qNum}.
                      </span>
                      {q.prompt}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {choices.map((ch) => {
                        const active = val.toUpperCase() === ch;
                        return (
                          <button
                            key={ch}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChange(q.qid, ch)}
                            data-testid={`x1-q-${q.qid}-opt-${ch.replace(/\s+/g, '_')}`}
                            className="min-h-[40px] px-3 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer transition-colors"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              backgroundColor: active
                                ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                                : 'var(--color-surface)',
                              borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                              color: 'var(--color-text)',
                            }}
                          >
                            {ch}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              // Headings selector
              if (group.type === 'headings' && group.headings) {
                return (
                  <div
                    key={q.qid}
                    data-x1-qid={q.qid}
                    className="p-3 rounded-[var(--radius-sm)] border space-y-2"
                    style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
                  >
                    <div className="text-sm font-semibold">
                      <span className="tabular-nums mr-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                        {qNum}.
                      </span>
                      {q.prompt}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {group.headings.map((h) => {
                        const active = val.toLowerCase() === h.key.toLowerCase();
                        return (
                          <button
                            key={h.key}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChange(q.qid, h.key)}
                            data-testid={`x1-q-${q.qid}-opt-${h.key}`}
                            className="min-w-[40px] min-h-[40px] px-2.5 rounded border text-xs font-bold cursor-pointer"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              backgroundColor: active
                                ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                                : 'var(--color-surface)',
                              borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                              color: 'var(--color-text)',
                            }}
                          >
                            {h.key}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              // MCQ Single
              if (group.type === 'mcq_single') {
                const parsed = parseEmbeddedMcqPrompt(q.prompt, group.options);
                return (
                  <div
                    key={q.qid}
                    data-x1-qid={q.qid}
                    className="p-3 rounded-[var(--radius-sm)] border space-y-2"
                    style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
                  >
                    <p className="text-sm font-semibold leading-snug">
                      <span className="tabular-nums mr-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                        {qNum}.
                      </span>
                      {parsed.stem}
                    </p>
                    <div className="space-y-1.5">
                      {parsed.options.map((opt) => (
                        <ChoiceButton
                          key={opt.key}
                          indexLabel={opt.key}
                          label={opt.text}
                          examMode={true}
                          state={val.toUpperCase() === opt.key.toUpperCase() ? 'selected' : 'idle'}
                          onClick={() => onChange(q.qid, opt.key)}
                          data-testid={`x1-q-${q.qid}-opt-${opt.key}`}
                        />
                      ))}
                    </div>
                  </div>
                );
              }

              // Matching Info / Features / Sentence Endings / Wordlist Letter
              if (
                (group.type === 'matching_info' ||
                  group.type === 'matching_features' ||
                  group.type === 'sentence_endings' ||
                  group.type === 'summary_wordlist') &&
                group.options
              ) {
                return (
                  <div
                    key={q.qid}
                    data-x1-qid={q.qid}
                    className="p-3 rounded-[var(--radius-sm)] border space-y-2"
                    style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
                  >
                    <p className="text-sm font-medium leading-snug">
                      <span className="tabular-nums font-bold mr-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                        {qNum}.
                      </span>
                      {q.prompt}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.options.map((opt) => {
                        const active = val.toUpperCase() === opt.key.toUpperCase();
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChange(q.qid, opt.key)}
                            data-testid={`x1-q-${q.qid}-opt-${opt.key}`}
                            className="min-w-[40px] min-h-[40px] px-2.5 rounded border text-xs font-bold cursor-pointer"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              backgroundColor: active
                                ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                                : 'var(--color-surface)',
                              borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                              color: 'var(--color-text)',
                            }}
                          >
                            {opt.key}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              // Gap Fill / Completion / Short Answer
              return (
                <div
                  key={q.qid}
                  data-x1-qid={q.qid}
                  className="p-3 rounded-[var(--radius-sm)] border space-y-2"
                  style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
                >
                  <p className="text-sm font-medium leading-snug">
                    <span className="tabular-nums font-bold mr-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                      {qNum}.
                    </span>
                    {q.prompt}
                  </p>
                  <AnswerInput
                    value={val}
                    onChange={(v) => onChange(q.qid, v)}
                    hideWordCount={true}
                    placeholder={`Gõ đáp án câu ${qNum}`}
                    data-testid={`x1-input-${q.qid}`}
                  />
                </div>
              );
            })}
          </div>
        )}
      </Card>
    );
  });
}

export default X1ExamRoom;
