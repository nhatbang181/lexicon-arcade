import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Diamond,
  FileCheck2,
  PenTool,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { Span } from '../../core/content/schemas';
import { sfxEngine } from '../../core/audio/sfx';
import {
  readSubskillEloStore,
  updateSubskillElo,
  writeSubskillEloStore,
} from '../../core/adaptive/subskillElo';
import { readDailyMasteryXpEarnedInDb } from '../../core/gamification/xp';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { db } from '../../core/storage/db';
import { emitProfileUpdated } from '../_shared/charms';
import {
  Button,
  Card,
  EmptyState,
  Pill,
  QuestionNav,
  RecapScreen,
  Sheet,
  Skeleton,
  type QuestionNavItem,
  type RecapMistakeItem,
} from '../../design/components';
import { ExamFrame } from '../_shared/ExamFrame';
import { ExplanationV2Card } from '../_shared/ExplanationV2Card';
import { PassageView, type PassageMobileTab } from '../_shared/PassageView';
import { PostMortem, type PostMortemItem } from '../_shared/PostMortem';
import { SafeRedo, type SafeRedoItem } from '../_shared/SafeRedo';
import { SyntacticCardList } from '../_shared/SyntacticCardList';
import {
  ReverseReadingFlow,
  buildReverseReadingItems,
} from '../_shared/reverse';
import type { GameProps } from '../registry';
import {
  R3_EXAM_DURATION_SEC,
  R3_POS_CHIPS,
  R3_QTYPE_LABELS_VI,
  R3_TIER3_CLEAN_KV_KEY,
  buildR3AttemptPayload,
  buildR3SubskillEloUpdates,
  computeR3MasteryXpAward,
  countLiveWords,
  createR3Session,
  formatWordLimitBanner,
  getCurrentR3Entry,
  getR3SessionStats,
  nextR3Question,
  scoreR3Question,
  selectPreScanPos,
  selectR3QuestionIndex,
  setR3DraftAnswer,
  submitR3CurrentQuestion,
  submitR3ExamSession,
  type R3SessionState,
} from './engine';
import { loadR3Passages } from './loader';
import type { R3PassageV2, R3QuestionType } from './types';
import { GameCard } from '../../design/card';
import { juice, reportAnswer } from '../../design/juice';

type R3ActiveMode = 'training' | 'exam' | 'reverse';

const EMPTY_SPANS: readonly Span[] = [];

function readR3ReverseFromHash(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  const qIdx = hash.indexOf('?');
  if (qIdx < 0) return false;
  return new URLSearchParams(hash.slice(qIdx + 1)).get('reverse') === '1';
}

function scheduleTapSfx(_examMode: boolean): void {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    juice('ui.tap');
    return;
  }
  window.requestAnimationFrame(() => {
    window.setTimeout(() => {
      juice('ui.tap');
    }, 0);
  });
}

export const R3GapFiller: React.FC<GameProps> = ({
  mode: initialMode,
  level,
  onExit,
  nextTask,
  onNextTask,
  onExamModeChange,
}) => {
  const [activeMode, setActiveMode] = useState<R3ActiveMode>(() =>
    readR3ReverseFromHash() ? 'reverse' : initialMode === 'exam' ? 'exam' : 'training',
  );
  const isExam = activeMode === 'exam';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => {
      if (!window.location.hash.includes('/play/r3')) return;
      if (readR3ReverseFromHash()) {
        setActiveMode('reverse');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    sfxEngine.setExamMode(isExam);
    onExamModeChange?.(isExam);
    return () => {
      sfxEngine.setExamMode(false);
      onExamModeChange?.(false);
    };
  }, [isExam, onExamModeChange]);

  const [passages, setPassages] = useState<R3PassageV2[]>([]);
  const [selectedPassageId, setSelectedPassageId] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<R3QuestionType | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [passageSheetOpen, setPassageSheetOpen] = useState(false);

  const [session, setSession] = useState<R3SessionState | null>(null);
  const [mobileTab, setMobileTab] = useState<PassageMobileTab>('question');
  const [jumpTarget, setJumpTarget] = useState<{ label: string; nonce: number } | null>(null);
  const [safeRedoOpen, setSafeRedoOpen] = useState(false);
  const [flaggedQids, setFlaggedQids] = useState<string[]>([]);
  const [awardedMasteryXp, setAwardedMasteryXp] = useState(0);
  const savedRef = useRef(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const list = await loadR3Passages();
      if (!active) return;
      setPassages(list);
      if (list.length > 0) {
        setSelectedPassageId(list[0].id);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const currentPassage = useMemo(
    () => passages.find((p) => p.id === selectedPassageId) ?? passages[0] ?? null,
    [passages, selectedPassageId],
  );

  const filteredPassages = useMemo(() => {
    if (typeFilter === 'all') return passages;
    return passages.filter((p) => p.questionGroups.some((g) => g.type === typeFilter));
  }, [passages, typeFilter]);

  const initSession = useCallback(
    (targetPassage: R3PassageV2, nextMode: 'training' | 'exam') => {
      savedRef.current = false;
      setAwardedMasteryXp(0);
      setSafeRedoOpen(false);
      setFlaggedQids([]);
      setJumpTarget(null);
      setSession(createR3Session(targetPassage, { mode: nextMode, level }));
    },
    [level],
  );

  useEffect(() => {
    if (!currentPassage) return;
    if (activeMode === 'reverse') return;
    initSession(currentPassage, activeMode);
  }, [currentPassage, activeMode, initSession]);

  // Persist finished R3 session to attemptRepo + subskillElo + Mastery XP (INV-PED-04, never in reverse mode!)
  useEffect(() => {
    if (!session || !session.completed || savedRef.current || activeMode === 'reverse') return;
    savedRef.current = true;
    const now = session.endedAt ?? Date.now();
    void (async () => {
      let grantedXp = 0;
      try {
        const [{ earned: dailyXpEarnedSoFar }, clearedRow] = await Promise.all([
          readDailyMasteryXpEarnedInDb(db, now),
          db.kv.get(R3_TIER3_CLEAN_KV_KEY).catch(() => undefined),
        ]);
        const clearedIds = Array.isArray(clearedRow?.value)
          ? (clearedRow.value as string[])
          : [];
        const isFirstTier3Clean =
          session.mode === 'training' &&
          session.level >= 7 &&
          !clearedIds.includes(session.passage.id);

        const award = computeR3MasteryXpAward(session, {
          dailyXpEarnedSoFar,
          isFirstTier3Clean,
        });
        grantedXp = award.awardedXp;
        setAwardedMasteryXp(grantedXp);

        if (award.awardedXp > 0 && isFirstTier3Clean) {
          await db.kv
            .put({
              key: R3_TIER3_CLEAN_KV_KEY,
              value: Array.from(new Set([...clearedIds, session.passage.id])),
            })
            .catch(() => undefined);
        }

        await attemptRepo.saveSession(buildR3AttemptPayload(session, now, grantedXp));
        if (!isExam) {
          emitProfileUpdated();
        }
        const eloUpdates = buildR3SubskillEloUpdates(session, now);
        if (eloUpdates.length > 0) {
          let store = await readSubskillEloStore();
          for (const upd of eloUpdates) {
            store = updateSubskillElo(store, upd).store;
          }
          await writeSubskillEloStore(store);
        }
      } catch {
        // Ignore storage errors in constrained environments
      }
      if (!isExam) {
        juice('session.end');
      }
    })();
  }, [session, activeMode, isExam]);

  const handleJumpToEvidence = useCallback((span: Span) => {
    setMobileTab('passage');
    setJumpTarget((prev) => ({ label: span.paragraph, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const handleSubmitCurrent = useCallback(() => {
    if (!session || session.mode !== 'training') return;
    const entry = getCurrentR3Entry(session);
    if (!entry) return;
    const raw = session.draftAnswers[entry.question.qid] ?? '';
    if (!raw.trim()) return;
    const next = submitR3CurrentQuestion(session);
    setSession(next);
    const grade = next.results[entry.question.qid];
    if (grade) {
      reportAnswer({
        correct: grade.correct,
        attempt: 1,
        partial: grade.correct ? 1 : grade.pointsEarned > 0 ? 0.6 : 0,
        skill: 'reading',
      });
    }
  }, [session]);

  const reverseItems = useMemo(() => {
    if (!currentPassage) return [];
    const raw = currentPassage.questionGroups.flatMap((g) =>
      g.questions.map((q) => ({
        qid: q.qid,
        number: q.number,
        prompt: q.prompt,
        correctAnswer: q.answer.key,
        evidence: [
          {
            paragraph: q.evidenceSpan.paragraphId,
            start: q.evidenceSpan.start,
            end: q.evidenceSpan.end,
            quote: q.evidenceSpan.quote,
          },
        ],
        paraphrasePair: q.explanationV2.paraphrasePair,
        distractorReasonVi: q.explanationV2.distractorNotes[0]?.whyWrongVi,
      })),
    );
    return buildReverseReadingItems(currentPassage, raw);
  }, [currentPassage]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton lines={8} />
      </div>
    );
  }

  if (!currentPassage) {
    return (
      <div className="max-w-xl mx-auto p-6">
        <EmptyState
          title="Chưa tải được kho bài R3 Gap Filler"
          description="Không tìm thấy tệp r3_passages_v2.json trong thư mục dữ liệu."
          action={
            <Button variant="primary" skill="reading" onClick={() => onExit()}>
              Quay lại
            </Button>
          }
        />
      </div>
    );
  }

  // Reverse Reading Mode
  if (activeMode === 'reverse') {
    return (
      <ReverseReadingFlow
        passage={currentPassage}
        items={reverseItems}
        sourceTag="r3_reverse_reading"
        onExitReverse={() => setActiveMode('training')}
      />
    );
  }

  if (!session) return null;

  const stats = getR3SessionStats(session);
  const currentEntry = getCurrentR3Entry(session);
  const activeGrade = currentEntry ? session.results[currentEntry.question.qid] : undefined;

  const navItems: QuestionNavItem[] = session.entries.map(({ question }) => {
    const g = session.results[question.qid];
    const draft = (session.draftAnswers[question.qid] ?? '').trim();
    return {
      qid: question.qid,
      number: question.number,
      answered: Boolean(draft),
      flagged: flaggedQids.includes(question.qid),
      result: g ? (g.correct ? 'correct' : 'wrong') : null,
    };
  });

  // Top Control Bar (Training / Exam / Reverse + 5-gem budget + Passage picker)
  const topBar = (
    <div
      className="px-3 sm:px-6 py-2 border-b flex flex-wrap items-center justify-between gap-2"
      style={{
        background:
          'linear-gradient(135deg, color-mix(in srgb, var(--color-reading) 10%, var(--color-surface)), var(--color-surface))',
        borderColor: 'color-mix(in srgb, var(--color-reading) 30%, var(--color-border))',
      }}
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <Pill tone="reading" icon={<PenTool className="w-3.5 h-3.5" />}>
          R3 · Gap Filler
        </Pill>

        <div
          className="inline-flex items-center p-0.5 rounded-[var(--radius-md)] border gap-0.5"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
          role="tablist"
          aria-label="Chế độ R3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'training'}
            data-testid="r3-mode-training"
            onClick={() => setActiveMode('training')}
            className="min-h-[44px] px-2.5 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: activeMode === 'training' ? 'var(--color-reading)' : 'transparent',
              color: activeMode === 'training' ? 'var(--color-on-accent)' : 'var(--color-text-dim)',
            }}
          >
            Luyện
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'exam'}
            data-testid="r3-mode-exam"
            onClick={() => setActiveMode('exam')}
            className="min-h-[44px] px-2.5 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
            style={{
              backgroundColor: activeMode === 'exam' ? 'var(--color-reading)' : 'transparent',
              color: activeMode === 'exam' ? 'var(--color-on-accent)' : 'var(--color-text-dim)',
            }}
          >
            <FileCheck2 className="w-3.5 h-3.5 hidden sm:inline" />
            <span>Thi giờ</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={false}
            data-testid="r3-mode-reverse"
            onClick={() => setActiveMode('reverse')}
            className="min-h-[44px] px-2.5 rounded-[var(--radius-sm)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
            style={{
              backgroundColor: 'transparent',
              color: 'var(--color-vocab)',
            }}
          >
            <ArrowRightLeft className="w-3.5 h-3.5 hidden sm:inline" />
            <span>Đọc ngược</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setPassageSheetOpen(true)}
          data-testid="r3-passage-picker-btn"
          className="min-h-[44px] max-w-[240px] sm:max-w-[300px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-medium inline-flex items-center justify-between gap-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text)',
          }}
        >
          <span className="truncate">
            [{currentPassage.level}] {currentPassage.title}
          </span>
          <span className="shrink-0 font-semibold" style={{ color: 'var(--color-reading)' }}>
            Đổi bài
          </span>
        </button>
      </div>

      {/* 5-Gem Error Budget + Session Points */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-bold tabular-nums"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor:
              session.errorBudgetLeft <= 1 ? 'var(--color-wrong)' : 'var(--color-border)',
            color: session.errorBudgetLeft <= 1 ? 'var(--color-wrong)' : 'var(--color-reading)',
          }}
          title="Ngân sách lỗi Band 8 (≤ 5 lỗi)"
          data-testid="r3-error-budget"
        >
          {Array.from({ length: session.errorBudgetMax }).map((_, i) => (
            <Diamond
              key={i}
              className="w-3.5 h-3.5"
              style={{
                opacity: i < session.errorBudgetLeft ? 1 : 0.22,
                color: i < session.errorBudgetLeft ? 'var(--color-reading)' : 'var(--color-text-dim)',
              }}
              aria-hidden="true"
            />
          ))}
          <span className="ml-1">{session.errorBudgetLeft}/5</span>
        </div>

        {!isExam && (
          <Pill tone="info">
            <span className="tabular-nums">{session.sessionScore} điểm</span>
          </Pill>
        )}
      </div>

      <Sheet
        open={passageSheetOpen}
        onClose={() => setPassageSheetOpen(false)}
        title={`Chọn bài R3 Gap Filler (${filteredPassages.length}/${passages.length})`}
        subtitle="Phủ đủ 7 dạng điền khuyết IELTS Reading + Kho từ A–J."
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'Tất cả'],
                ['summary_completion', 'Summary'],
                ['summary_wordlist', 'Kho từ A–J'],
                ['note_completion', 'Note'],
                ['table_completion', 'Table'],
                ['sentence_completion', 'Sentence'],
                ['flowchart_completion', 'Flow-chart'],
                ['diagram_labelling', 'Diagram'],
                ['short_answer', 'Short-answer'],
              ] as const
            ).map(([k, lbl]) => {
              const active = typeFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTypeFilter(k)}
                  className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--color-reading) 18%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                    borderColor: active ? 'var(--color-reading)' : 'var(--color-border)',
                    color: active ? 'var(--color-reading)' : 'var(--color-text-dim)',
                  }}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            {filteredPassages.map((p) => {
              const active = p.id === currentPassage.id;
              const types = Array.from(new Set(p.questionGroups.map((g) => g.type)));
              const qCount = p.questionGroups.reduce((sum, g) => sum + g.questions.length, 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPassageId(p.id);
                    setPassageSheetOpen(false);
                  }}
                  className="w-full text-left min-h-[44px] px-3.5 py-2.5 rounded-[var(--radius-md)] border cursor-pointer space-y-1"
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--color-reading) 14%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: active ? 'var(--color-reading)' : 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <div className="text-sm font-semibold">
                    [{p.level}] {p.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    <span>{qCount} câu</span>
                    <span>·</span>
                    <span>{types.map((t) => R3_QTYPE_LABELS_VI[t]).join(', ')}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Sheet>
    </div>
  );

  // RECAP VIEW
  if (session.completed) {
    const durationSec = Math.max(
      1,
      Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 1000),
    );
    const mistakes: RecapMistakeItem[] = session.entries
      .map(({ question }) => ({ question, grade: session.results[question.qid] }))
      .filter((x) => x.grade && !x.grade.correct)
      .map(({ question, grade }) => ({
        id: question.qid,
        prompt: `Câu ${question.number}: ${question.prompt}`,
        userAnswer: grade.userAnswer || '(bỏ trống)',
        correctAnswer: grade.expectedAnswer,
        note: grade.feedbackVi,
      }));

    const safeRedoItems: SafeRedoItem[] = session.entries
      .filter(({ question }) => {
        const g = session.results[question.qid];
        return g && !g.correct;
      })
      .map(({ group, question }) => ({
        id: question.qid,
        number: question.number,
        prompt: question.prompt,
        inputKind: question.r3InputMode === 'word_bank_letter' ? 'choice' : 'text',
        choices: group.options?.map((o) => ({ key: o.key, label: o.text })),
        expectedDisplay: question.answer.key,
        wordLimit: group.wordLimit?.words,
        hintVi: question.explanationV2.preScanHintVi,
        explanationVi: question.explanationV2.evidenceSpan.quote,
        checkAnswer: (raw) => {
          const r = scoreR3Question(question, group, raw);
          return { correct: r.correct, feedbackVi: r.feedbackVi };
        },
      }));

    const postMortemItems: PostMortemItem[] = session.entries
      .filter(({ question }) => {
        const g = session.results[question.qid];
        return g && !g.correct;
      })
      .map(({ question }) => {
        const g = session.results[question.qid];
        return {
          id: question.qid,
          label: `Câu #${question.number} · ${R3_QTYPE_LABELS_VI[g.groupType]}`,
          status: 'wrong',
          userAnswer: g.userAnswer || '(trống)',
          correctAnswer: g.expectedAnswer,
        };
      });

    return (
      <div className="min-h-[calc(100vh-56px)] flex flex-col" data-testid="r3-recap">
        {topBar}
        <div className="max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-5">
          <RecapScreen
            scoreLabel={`${stats.correctCount}/${stats.total}`}
            xpEarned={awardedMasteryXp}
            accuracyPercent={stats.accuracyPercent}
            durationSec={durationSec}
            correctCount={stats.correctCount}
            examMode={isExam}
            winStatement={
              stats.wrongCount <= session.errorBudgetMax
                ? `Giữ vững ngân sách lỗi (${session.errorBudgetLeft}/5 ngọc) · Đoán đúng loại từ ${session.posCorrectCount} câu · Điểm ván: ${session.sessionScore}.`
                : `Sai ${stats.wrongCount} câu (lố giới hạn từ: ${stats.byDiagnostic.word_limit_exceeded}, sai dạng từ: ${stats.byDiagnostic.word_form}, chính tả: ${stats.byDiagnostic.minor_spelling}).`
            }
            mistakes={mistakes}
            onRetryMistakes={safeRedoItems.length > 0 ? () => setSafeRedoOpen(true) : undefined}
            nextTask={nextTask}
            onNextTask={onNextTask}
            onGoToday={() =>
              onExit({
                gameId: 'r3',
                mode: session.mode,
                score: stats.correctCount,
                total: stats.total,
                xp: awardedMasteryXp,
              })
            }
          />

          {/* Quick action bar: SafeRedo + Reverse Reading + Restart */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {safeRedoItems.length > 0 && !safeRedoOpen && (
              <Button
                variant="secondary"
                leftIcon={<RotateCcw className="w-4 h-4" />}
                onClick={() => setSafeRedoOpen(true)}
                data-testid="r3-open-safe-redo"
              >
                Làm lại {safeRedoItems.length} câu sai (0 XP)
              </Button>
            )}
            <Button
              variant="secondary"
              leftIcon={<ArrowRightLeft className="w-4 h-4" />}
              onClick={() => setActiveMode('reverse')}
              data-testid="r3-open-reverse-recap"
            >
              Học ngược đề vừa làm
            </Button>
            <Button
              variant="secondary"
              onClick={() => initSession(currentPassage, isExam ? 'exam' : 'training')}
            >
              Làm lại từ đầu
            </Button>
          </div>

          {safeRedoOpen && (
            <SafeRedo
              items={safeRedoItems}
              onClose={() => setSafeRedoOpen(false)}
              title="Làm lại câu sai R3 (An toàn · 0 XP)"
            />
          )}

          {postMortemItems.length > 0 && (
            <PostMortem
              gameId="r3"
              passageId={currentPassage.id}
              items={postMortemItems}
            />
          )}

          <SyntacticCardList
            cards={currentPassage.syntacticCards}
            passageId={currentPassage.id}
            defaultExpanded={false}
          />
        </div>
      </div>
    );
  }

  // ACTIVE QUESTION CARD RENDERER (shared between Training and Exam)
  const renderQuestionCard = () => {
    if (!currentEntry) return null;
    const { group, question } = currentEntry;
    const draft = session.draftAnswers[question.qid] ?? '';
    const posPredicted = session.posPredictions[question.qid];
    const wordLimitBanner = formatWordLimitBanner(group);
    const liveCount =
      question.r3InputMode === 'free_text' ? countLiveWords(draft, group.wordLimit) : null;
    const isWordBank = question.r3InputMode === 'word_bank_letter' && Boolean(group.options?.length);

    return (
      <div className="space-y-3 sm:space-y-4">
        <GameCard skill="reading" padding="md" className="space-y-3.5" examMode={isExam} data-testid="r3-question-card">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex items-center gap-1.5">
              <Pill tone="reading">
                Câu {session.currentIndex + 1}/{session.entries.length} (#{question.number})
              </Pill>
              <Pill tone="neutral">{R3_QTYPE_LABELS_VI[group.type]}</Pill>
            </div>
            <span
              className="px-2 py-1 rounded-[var(--radius-sm)] border text-xs font-bold uppercase tracking-wide"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface-2))',
                borderColor: 'color-mix(in srgb, var(--color-partial) 45%, var(--color-border))',
                color: 'var(--color-partial)',
              }}
              data-testid="r3-word-limit-banner"
            >
              {wordLimitBanner}
            </span>
          </div>

          {/* Template / Context block when available */}
          {group.templateText && (
            <div
              tabIndex={0}
              aria-label="Đoạn văn câu hỏi"
              className="p-3 rounded-[var(--radius-md)] border text-xs sm:text-sm leading-relaxed max-h-40 overflow-y-auto"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
            >
              {group.templateText}
            </div>
          )}

          {/* Question stem */}
          <p
            className="text-base font-semibold leading-relaxed"
            style={{ color: 'var(--color-text)' }}
            data-testid="r3-question-prompt"
          >
            {question.prompt}
          </p>

          {/* STEP 1: Pre-Scan POS Prediction (Training + Free text) */}
          {!isExam && !isWordBank && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                  Bước 1 · Đoán nhanh loại từ cần điền (+15 điểm ván)
                </span>
                {posPredicted && (
                  <Pill tone={posPredicted === question.preScanPosHint ? 'correct' : 'partial'}>
                    {posPredicted === question.preScanPosHint
                      ? 'Đoán chuẩn loại từ!'
                      : `Gợi ý: ${R3_POS_CHIPS.find((c) => c.id === question.preScanPosHint)?.labelVi ?? question.preScanPosHint}`}
                  </Pill>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="group" aria-label="Đoán loại từ">
                {R3_POS_CHIPS.map((chip) => {
                  const selected = posPredicted === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={Boolean(activeGrade)}
                      aria-pressed={selected}
                      data-testid={`r3-pos-${chip.id}`}
                      onClick={() => {
                        setSession((prev) =>
                          prev ? selectPreScanPos(prev, question.qid, chip.id) : prev,
                        );
                        scheduleTapSfx(false);
                      }}
                      className="min-h-[44px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                          : 'var(--color-surface-2)',
                        borderColor: selected ? 'var(--color-info)' : 'var(--color-border)',
                        color: selected ? 'var(--color-info)' : 'var(--color-text)',
                      }}
                    >
                      {chip.labelVi}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: Answer Input (Free text with live word counter OR Word Bank A-J) */}
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                {isWordBank ? 'Chọn 1 chữ cái trong kho từ' : 'Bước 2 · Điền từ nguyên văn từ bài đọc'}
              </span>
              {liveCount && (
                <span
                  data-testid="r3-live-word-counter"
                  className="px-2 py-0.5 rounded-[var(--radius-sm)] border text-xs font-bold tabular-nums"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    backgroundColor: liveCount.exceeded
                      ? 'color-mix(in srgb, var(--color-wrong) 18%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                    borderColor: liveCount.exceeded ? 'var(--color-wrong)' : 'var(--color-border)',
                    color: liveCount.exceeded ? 'var(--color-wrong)' : 'var(--color-reading)',
                  }}
                >
                  {liveCount.badgeText}
                </span>
              )}
            </div>

            {isWordBank && group.options ? (
              <div
                className="grid grid-cols-2 gap-2"
                data-testid="r3-word-bank-grid"
                role="radiogroup"
                aria-label="Kho từ A đến J"
              >
                {group.options.map((opt) => {
                  const selected = draft.toUpperCase() === opt.key.toUpperCase();
                  const isGold = activeGrade && question.answer.key.toUpperCase() === opt.key.toUpperCase();
                  const isWrongChosen = activeGrade && selected && !activeGrade.correct;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={Boolean(activeGrade)}
                      aria-pressed={selected}
                      data-ui="choice"
                      data-testid={`r3-wb-${opt.key}`}
                      onClick={() => {
                        setSession((prev) =>
                          prev ? setR3DraftAnswer(prev, question.qid, opt.key) : prev,
                        );
                        juice('ui.tap');
                      }}
                      className="min-h-[44px] px-2.5 py-2 rounded-[var(--radius-md)] border text-left flex items-center gap-2 cursor-pointer disabled:cursor-default transition-colors"
                      style={{
                        backgroundColor: isGold
                          ? 'color-mix(in srgb, var(--color-correct) 18%, var(--color-surface))'
                          : isWrongChosen
                            ? 'color-mix(in srgb, var(--color-wrong) 18%, var(--color-surface))'
                            : selected
                              ? 'color-mix(in srgb, var(--color-reading) 18%, var(--color-surface))'
                              : 'var(--color-surface-2)',
                        borderColor: isGold
                          ? 'var(--color-correct)'
                          : isWrongChosen
                            ? 'var(--color-wrong)'
                            : selected
                              ? 'var(--color-reading)'
                              : 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      <span
                        className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] text-xs font-extrabold shrink-0"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          backgroundColor: selected ? 'var(--color-reading)' : 'var(--color-surface)',
                          color: selected ? 'var(--color-on-accent)' : 'var(--color-reading)',
                        }}
                      >
                        {opt.key}
                      </span>
                      <span className="text-xs sm:text-sm font-medium truncate">{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                type="text"
                value={draft}
                disabled={Boolean(activeGrade)}
                onChange={(e) =>
                  setSession((prev) =>
                    prev ? setR3DraftAnswer(prev, question.qid, e.target.value) : prev,
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isExam && !activeGrade && draft.trim()) {
                    e.preventDefault();
                    handleSubmitCurrent();
                  }
                }}
                placeholder="Gõ đáp án từ bài đọc..."
                aria-label={`Đáp án câu ${question.number}`}
                data-testid="r3-answer-input"
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[var(--radius-md)] border text-base font-medium focus:outline-none"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: liveCount?.exceeded ? 'var(--color-wrong)' : 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            )}

            {/* Action buttons */}
            {!isExam && !activeGrade && (
              <div className="flex justify-end pt-1">
                <Button
                  variant="primary"
                  skill="reading"
                  disabled={!draft.trim()}
                  onClick={handleSubmitCurrent}
                  data-testid="r3-check-btn"
                >
                  Chấm câu #{question.number}
                </Button>
              </div>
            )}

            {isExam && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={session.currentIndex <= 0}
                  onClick={() =>
                    setSession((prev) =>
                      prev ? selectR3QuestionIndex(prev, prev.currentIndex - 1) : prev,
                    )
                  }
                >
                  Câu trước
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={session.currentIndex + 1 >= session.entries.length}
                  onClick={() =>
                    setSession((prev) =>
                      prev ? selectR3QuestionIndex(prev, prev.currentIndex + 1) : prev,
                    )
                  }
                >
                  Câu tiếp
                </Button>
              </div>
            )}
          </div>
        </GameCard>

        {/* STEP 3: Graded Feedback + ExplanationV2Card (Training mode) */}
        {!isExam && activeGrade && (
          <Card
            padding="md"
            className="space-y-3"
            data-testid="r3-feedback-card"
            style={{
              borderColor: activeGrade.correct ? 'var(--color-correct)' : 'var(--color-wrong)',
              borderTopWidth: '3px',
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                {activeGrade.correct ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--color-correct)' }} />
                ) : activeGrade.diagnostic === 'word_limit_exceeded' ||
                  activeGrade.diagnostic === 'word_form' ? (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--color-partial)' }} />
                ) : (
                  <XCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--color-wrong)' }} />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                    {activeGrade.correct
                      ? 'Chính xác!'
                      : activeGrade.diagnostic === 'word_limit_exceeded'
                        ? 'Lố giới hạn từ'
                        : activeGrade.diagnostic === 'word_form'
                          ? 'Sai dạng từ (loại từ)'
                          : activeGrade.diagnostic === 'minor_spelling'
                            ? 'Sai chính tả nhẹ'
                            : 'Chưa đúng'}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                    {activeGrade.feedbackVi}
                  </p>
                </div>
              </div>

              {activeGrade.pointsEarned > 0 && (
                <Pill tone="correct" icon={<Sparkles className="w-3.5 h-3.5" />}>
                  +{activeGrade.pointsEarned} điểm
                </Pill>
              )}
            </div>

            <ExplanationV2Card
              explanation={question.explanationV2}
              questionId={question.qid}
              sourceTag="r3_gap_filler"
              onJumpToEvidence={handleJumpToEvidence}
              compact={true}
            />

            <div className="flex justify-end">
              <Button
                variant="primary"
                skill="reading"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => {
                  setSession((prev) => (prev ? nextR3Question(prev) : prev));
                  juice('card.flip');
                }}
                data-testid="r3-next-btn"
              >
                {session.currentIndex + 1 >= session.entries.length
                  ? 'Xem tổng kết bài'
                  : 'Câu tiếp theo'}
              </Button>
            </div>
          </Card>
        )}

        {/* Compact QuestionNav */}
        {!isExam && (
          <QuestionNav
            items={navItems}
            currentQid={question.qid}
            onSelect={(qid) => {
              const idx = session.entries.findIndex((e) => e.question.qid === qid);
              if (idx >= 0) {
                setSession((prev) => (prev ? selectR3QuestionIndex(prev, idx) : prev));
              }
            }}
            onToggleFlag={(qid) =>
              setFlaggedQids((prev) =>
                prev.includes(qid) ? prev.filter((x) => x !== qid) : [...prev, qid],
              )
            }
            compact={true}
          />
        )}
      </div>
    );
  };

  // EXAM FRAME MODE
  if (isExam && currentEntry) {
    return (
      <ExamFrame
        title={`IELTS Reading R3 · ${currentPassage.title}`}
        subtitle={`Điền khuyết chuẩn thi máy · ${session.entries.length} câu`}
        durationSec={R3_EXAM_DURATION_SEC}
        submitted={session.completed}
        navItems={navItems}
        currentQid={currentEntry.question.qid}
        onSelectQuestion={(qid) => {
          const idx = session.entries.findIndex((e) => e.question.qid === qid);
          if (idx >= 0) {
            setSession((prev) => (prev ? selectR3QuestionIndex(prev, idx) : prev));
          }
        }}
        onToggleFlag={(qid) =>
          setFlaggedQids((prev) =>
            prev.includes(qid) ? prev.filter((x) => x !== qid) : [...prev, qid],
          )
        }
        onSubmit={(reason) =>
          setSession((prev) => (prev ? submitR3ExamSession(prev, reason) : prev))
        }
        onExit={() => setActiveMode('training')}
      >
        <PassageView
          passage={currentPassage}
          highlighterMode="exam"
          allowGlossary={false}
          activeMobileTab={mobileTab}
          onMobileTabChange={setMobileTab}
          passageHeading={`Thi bấm giờ · ${currentPassage.level}`}
          questionTabLabel="Điền khuyết"
          questionTabBadge={`${session.currentIndex + 1}/${session.entries.length}`}
        >
          {renderQuestionCard()}
        </PassageView>
      </ExamFrame>
    );
  }

  // TRAINING MODE
  const answerEvidence: readonly Span[] =
    activeGrade && currentEntry
      ? [
          {
            paragraph: currentEntry.question.evidenceSpan.paragraphId,
            start: currentEntry.question.evidenceSpan.start,
            end: currentEntry.question.evidenceSpan.end,
            quote: currentEntry.question.evidenceSpan.quote,
          },
        ]
      : EMPTY_SPANS;

  return (
    <div className="min-h-[calc(100vh-56px)] flex flex-col" data-testid="r3-gap-filler">
      {topBar}
      <div className="flex-1 p-3 sm:p-5 max-w-[1440px] w-full mx-auto">
        <PassageView
          passage={currentPassage}
          highlighterMode={activeGrade ? 'readonly' : 'evidence'}
          answerEvidence={answerEvidence}
          jumpToParagraph={jumpTarget}
          allowGlossary={false}
          activeMobileTab={mobileTab}
          onMobileTabChange={setMobileTab}
          passageHeading={`Bài đọc · ${currentPassage.level} (${currentPassage.wordCount} từ)`}
          questionTabLabel="Điền khuyết"
          questionTabBadge={`${session.currentIndex + 1}/${session.entries.length}`}
        >
          {renderQuestionCard()}
        </PassageView>
      </div>
    </div>
  );
};

export default R3GapFiller;
