import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  Gauge,
  Minus,
  Pickaxe,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Sparkles,
  Sprout,
  Volume2,
  VolumeX,
  WifiOff,
  Wind,
} from 'lucide-react';
import type { GameProps } from '../registry';
import { db, type N4EncounterRecord } from '../../core/storage/db';
import { acquireAudioPriority } from '../../core/audio/duckingCoordinator';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import {
  buildSenseKey,
  computeSenseHash6,
  personalVocabRepo,
} from '../../core/storage/repos/personalVocabRepo';
import type { PersonalVocabRecord } from '../../core/vocab/types';
import { shardLoader, type LexIndexView } from '../../core/storage/shardLoader';
import type { SRSCard } from '../../core/srs/fsrsAdapter';
import {
  Button,
  Card,
  EmptyState,
  Pill,
  RecapScreen,
  Sheet,
  Skeleton,
} from '../../design/components';
import { SyntacticCardList } from '../_shared/SyntacticCardList';
import { emitProfileUpdated } from '../_shared/charms';
import {
  calculateReadingWpm,
  computeKnownWordCoverage,
  gradeComprehension,
  loadSourceLoops,
  lookupTermInArticle,
  MAX_DIG_LOOKUPS,
  normalizeEncounterLemma,
  recordN4Encounter,
  recordN4KnownWordsAndAwardXp,
  recordSourceLoopVisit,
  type KnownWordMeterResult,
  type N4ComprehensionGrade,
  type N4EncounterResult,
  type N4LookupInfo,
  type N4SourceLoopEntry,
} from './engine';
import {
  getN4TopicLabelVi,
  loadN4Articles,
  loadVaultGardenShards,
  type N4Article,
} from './n4Loader';

type N4PaperMode = 'warm_cream' | 'white' | 'sepia' | 'warm_night';
type N4ViewMode = 'library' | 'flow_read' | 'flow_quiz' | 'dig_pass1' | 'dig_pass2' | 'recap';

interface PaperSpec {
  id: N4PaperMode;
  labelVi: string;
  swatchStyle: React.CSSProperties;
  surfaceStyle: React.CSSProperties;
}

/**
 * 4 Chế độ Giấy Đọc chuẩn spec §3.17 (Kem ấm / Trắng / Sepia / Đêm than ấm) — 0 màu hex/rgb cứng.
 */
const N4_PAPER_MODES: readonly PaperSpec[] = [
  {
    id: 'warm_cream',
    labelVi: 'Kem ấm',
    swatchStyle: {
      backgroundColor: 'oklch(0.976 0.009 80)',
      borderColor: 'oklch(0.78 0.02 80)',
    },
    surfaceStyle: {
      ['--color-surface' as string]: 'oklch(0.976 0.009 80)',
      ['--color-surface-2' as string]: 'oklch(0.948 0.012 80)',
      ['--color-text' as string]: 'oklch(0.24 0.015 245)',
      ['--color-text-dim' as string]: 'oklch(0.45 0.015 245)',
      ['--color-border' as string]: 'oklch(0.84 0.018 80)',
    },
  },
  {
    id: 'white',
    labelVi: 'Trắng',
    swatchStyle: {
      backgroundColor: 'oklch(1 0 0)',
      borderColor: 'oklch(0.76 0 0)',
    },
    surfaceStyle: {
      ['--color-surface' as string]: 'oklch(1 0 0)',
      ['--color-surface-2' as string]: 'oklch(0.96 0 0)',
      ['--color-text' as string]: 'oklch(0.18 0 0)',
      ['--color-text-dim' as string]: 'oklch(0.42 0 0)',
      ['--color-border' as string]: 'oklch(0.82 0 0)',
    },
  },
  {
    id: 'sepia',
    labelVi: 'Sepia',
    swatchStyle: {
      backgroundColor: 'oklch(0.942 0.028 84)',
      borderColor: 'oklch(0.76 0.038 80)',
    },
    surfaceStyle: {
      ['--color-surface' as string]: 'oklch(0.942 0.028 84)',
      ['--color-surface-2' as string]: 'oklch(0.905 0.032 82)',
      ['--color-text' as string]: 'oklch(0.27 0.025 65)',
      ['--color-text-dim' as string]: 'oklch(0.45 0.025 65)',
      ['--color-border' as string]: 'oklch(0.81 0.035 80)',
    },
  },
  {
    id: 'warm_night',
    labelVi: 'Đêm than ấm',
    swatchStyle: {
      backgroundColor: 'oklch(0.2 0.012 72)',
      borderColor: 'oklch(0.44 0.018 72)',
    },
    surfaceStyle: {
      ['--color-surface' as string]: 'oklch(0.195 0.012 72)',
      ['--color-surface-2' as string]: 'oklch(0.24 0.014 72)',
      ['--color-text' as string]: 'oklch(0.91 0.012 80)',
      ['--color-text-dim' as string]: 'oklch(0.72 0.014 80)',
      ['--color-border' as string]: 'oklch(0.38 0.016 72)',
    },
  },
];

const SHARED_READING_PAPER_KEY = 'lexicon_reading_paper_mode_v1';
const N4_PAPER_STORAGE_KEY = 'lexicon_n4_paper_mode_v1';

function toCanonicalDataPaper(mode: N4PaperMode): 'cream' | 'white' | 'sepia' | 'night' {
  switch (mode) {
    case 'white':
      return 'white';
    case 'sepia':
      return 'sepia';
    case 'warm_night':
      return 'night';
    case 'warm_cream':
    default:
      return 'cream';
  }
}

function readInitialPaperMode(): N4PaperMode {
  if (typeof window === 'undefined') return 'warm_cream';
  try {
    const shared = window.localStorage.getItem(SHARED_READING_PAPER_KEY);
    if (shared === 'atelier' || shared === 'cream' || shared === 'warm_cream') return 'warm_cream';
    if (shared === 'exam_white' || shared === 'white') return 'white';
    if (shared === 'sepia') return 'sepia';
    if (shared === 'default' || shared === 'night' || shared === 'warm_night') return 'warm_night';
    const saved = window.localStorage.getItem(N4_PAPER_STORAGE_KEY);
    if (saved === 'warm_cream' || saved === 'white' || saved === 'sepia' || saved === 'warm_night') {
      return saved;
    }
  } catch {
    // Ignore storage restriction
  }
  return 'warm_cream';
}

export const N4InputGarden: React.FC<GameProps> = ({
  onExit,
  nextTask,
  onNextTask,
}) => {
  const [articles, setArticles] = useState<N4Article[]>([]);
  const [cards, setCards] = useState<SRSCard[]>([]);
  const [personalVocabMap, setPersonalVocabMap] = useState<Map<string, PersonalVocabRecord>>(
    () => new Map(),
  );
  const [savedToStudioTerm, setSavedToStudioTerm] = useState<string | null>(null);
  const [lexIndex, setLexIndex] = useState<LexIndexView | null>(null);
  const [userBand, setUserBand] = useState<number | null>(null);
  const [encounters, setEncounters] = useState<N4EncounterRecord[]>([]);
  const [sourceLoops, setSourceLoops] = useState<Record<string, N4SourceLoopEntry>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingVault, setLoadingVault] = useState(false);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  // Filters
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'flow' | 'dig'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Active reading session
  const [viewMode, setViewMode] = useState<N4ViewMode>('library');
  const [activeArticle, setActiveArticle] = useState<N4Article | null>(null);
  const [paperMode, setPaperMode] = useState<N4PaperMode>(readInitialPaperMode);
  const [fontSizePx, setFontSizePx] = useState(18);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speechDuckReleaseRef = useRef<(() => void) | null>(null);

  // Flow mode state
  const readStartRef = useRef<number>(Date.now());
  const [measuredWpm, setMeasuredWpm] = useState<number | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizGrade, setQuizGrade] = useState<N4ComprehensionGrade | null>(null);

  // Dig mode state
  const [dugLemmas, setDugLemmas] = useState<string[]>([]);
  const [lookupSheet, setLookupSheet] = useState<{
    open: boolean;
    info: N4LookupInfo | null;
    encounter: N4EncounterResult | null;
  }>({ open: false, info: null, encounter: null });
  const [digLimitNotice, setDigLimitNotice] = useState<string | null>(null);

  // Recap
  const [recapData, setRecapData] = useState<{
    scoreLabel: string;
    xpEarned: number;
    winStatement: string;
    accuracyPercent?: number;
    durationSec: number;
  } | null>(null);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [loadedArticles, allCards, allEncounters, loops, profile, personalVocabList] =
        await Promise.all([
          loadN4Articles(),
          cardRepo.getAll(),
          db.n4Encounters.toArray(),
          loadSourceLoops(),
          db.profile.get('me'),
          personalVocabRepo.listAll().catch(() => [] as PersonalVocabRecord[]),
        ]);
      setArticles(loadedArticles);
      setCards(allCards);
      setPersonalVocabMap(new Map(personalVocabList.map((r) => [r.id, r])));
      setEncounters(allEncounters);
      setSourceLoops(loops);
      setUserBand(profile?.estimatedBands?.R ?? profile?.estimatedBands?.overall ?? null);

      // Nạp lười lex-idx nếu đã có trong cache hoặc Vault cục bộ; rơi mượt nếu offline
      shardLoader
        .loadLexIndex()
        .then((view) => setLexIndex(view))
        .catch(() => {
          // Graceful fallback to coverageByBand
        });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu Vườn Input.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      speechDuckReleaseRef.current?.();
      speechDuckReleaseRef.current = null;
    };
  }, []);

  const handleSelectPaperMode = (next: N4PaperMode) => {
    setPaperMode(next);
    try {
      window.localStorage.setItem(N4_PAPER_STORAGE_KEY, next);
      window.localStorage.setItem(SHARED_READING_PAPER_KEY, toCanonicalDataPaper(next));
    } catch {
      // Ignore
    }
  };

  const activePaperSpec = useMemo(
    () => N4_PAPER_MODES.find((p) => p.id === paperMode) ?? N4_PAPER_MODES[0],
    [paperMode],
  );

  const meterByArticleId = useMemo(() => {
    const map = new Map<string, KnownWordMeterResult>();
    for (const article of articles) {
      map.set(
        article.id,
        computeKnownWordCoverage({
          article,
          cards,
          lexIndex,
          personalVocab: personalVocabMap,
          userBandEstimate: userBand,
        }),
      );
    }
    return map;
  }, [articles, cards, lexIndex, personalVocabMap, userBand]);

  const topics = useMemo(() => {
    const set = new Set<string>();
    for (const a of articles) set.add(a.topic);
    return Array.from(set).sort();
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((a) => {
      if (topicFilter !== 'all' && a.topic !== topicFilter) return false;
      const meter = meterByArticleId.get(a.id);
      if (modeFilter === 'flow' && meter?.recommendedMode !== 'flow') return false;
      if (modeFilter === 'dig' && meter?.recommendedMode === 'flow') return false;
      if (q && !a.title.toLowerCase().includes(q) && !a.source.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [articles, topicFilter, modeFilter, searchQuery, meterByArticleId]);

  const encounterStats = useMemo(() => {
    let seeds = 0;
    let crystallized = 0;
    for (const e of encounters) {
      if (e.harvested) crystallized += 1;
      else seeds += 1;
    }
    return { seeds, crystallized };
  }, [encounters]);

  const releaseSpeechDuck = useCallback(() => {
    speechDuckReleaseRef.current?.();
    speechDuckReleaseRef.current = null;
  }, []);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    releaseSpeechDuck();
    setIsSpeaking(false);
  }, [releaseSpeechDuck]);

  const toggleSpeech = (article: N4Article) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    const text = article.paragraphs.map((p) => p.text).join(' ');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-GB';
    utterance.rate = 0.96;
    utterance.onend = () => {
      releaseSpeechDuck();
      setIsSpeaking(false);
    };
    utterance.onerror = () => {
      releaseSpeechDuck();
      setIsSpeaking(false);
    };
    releaseSpeechDuck();
    speechDuckReleaseRef.current = acquireAudioPriority('vocab_tts');
    setIsSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const handleLoadVaultShards = async () => {
    if (loadingVault) return;
    setLoadingVault(true);
    setVaultNotice(null);
    try {
      const res = await loadVaultGardenShards({ existing: articles });
      setArticles(res.articles);
      if (res.loadedShards > 0) {
        setVaultNotice(`Đã nạp thêm ${res.loadedShards} shard từ kho Vault (${res.articles.length} bài sẵn sàng).`);
      } else {
        setVaultNotice('Hiện đang dùng bộ bài offline 60 bài chọn lọc (chưa phát hiện máy chủ Vault).');
      }
    } finally {
      setLoadingVault(false);
    }
  };

  const startArticleSession = (article: N4Article, mode: 'flow' | 'dig') => {
    stopSpeech();
    setActiveArticle(article);
    setMeasuredWpm(null);
    setQuizAnswers({});
    setQuizGrade(null);
    setDugLemmas([]);
    setDigLimitNotice(null);
    setLookupSheet({ open: false, info: null, encounter: null });
    readStartRef.current = Date.now();
    setViewMode(mode === 'flow' ? 'flow_read' : 'dig_pass1');
  };

  const handleFinishFlowReading = () => {
    if (!activeArticle) return;
    stopSpeech();
    const wpm = calculateReadingWpm(activeArticle.wordCount, Date.now() - readStartRef.current);
    setMeasuredWpm(wpm);
    setViewMode('flow_quiz');
  };

  const handleSubmitFlowQuiz = () => {
    if (!activeArticle) return;
    const grade = gradeComprehension(activeArticle.comprehensionQuestions.slice(0, 3), quizAnswers);
    setQuizGrade(grade);
  };

  const handleDigTerm = async (rawTerm: string) => {
    if (!activeArticle) return;
    const lemma = normalizeEncounterLemma(rawTerm);
    if (!lemma || lemma.length < 2) return;

    const alreadyDug = dugLemmas.includes(lemma);
    if (!alreadyDug && dugLemmas.length >= MAX_DIG_LOOKUPS) {
      setDigLimitNotice(
        `Đã chạm giới hạn ${MAX_DIG_LOOKUPS} từ/cụm cho bài Đào này để giữ mạch hiểu tự nhiên. Hãy chuyển sang đọc lại lần 2!`,
      );
      return;
    }

    setDigLimitNotice(null);
    const info = lookupTermInArticle(activeArticle, rawTerm, lexIndex);
    const normalizedLookup = info.lemma;

    const needsBudgetIncrement = !dugLemmas.includes(normalizedLookup);
    if (needsBudgetIncrement && dugLemmas.length >= MAX_DIG_LOOKUPS) {
      setDigLimitNotice(`Đã đủ ${MAX_DIG_LOOKUPS}/${MAX_DIG_LOOKUPS} lượt tra trong bài này.`);
      return;
    }

    const encounter = await recordN4Encounter({
      term: info.displayTerm,
      meaningVi: info.meaningVi,
      exampleEn: info.exampleEn,
      passageId: activeArticle.id,
    });
    const allEncounters = await db.n4Encounters.toArray();

    // Update dig budget pill and lookup sheet in the same React render batch so the pill
    // never advances ahead of the sheet opening under heavy load.
    if (needsBudgetIncrement) {
      setDugLemmas((prev) =>
        prev.includes(normalizedLookup) || prev.length >= MAX_DIG_LOOKUPS
          ? prev
          : [...prev, normalizedLookup],
      );
    }
    setEncounters(allEncounters);
    setSavedToStudioTerm(null);
    setLookupSheet({ open: true, info, encounter });
  };

  const handleSaveDugTermToPersonalVocab = async () => {
    if (!lookupSheet.info) return;
    const info = lookupSheet.info;
    const senseKey = buildSenseKey({
      senseSource: 'dict',
      lemma: info.lemma,
      pos: 'other',
      primaryTerm: info.meaningVi,
    });
    const res = await personalVocabRepo.upsertSenses({
      clientId: `n4-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      term: info.displayTerm,
      lemma: info.lemma,
      selectedSenses: [
        {
          senseKey,
          senseHash6: computeSenseHash6(senseKey),
          senseSource: 'dict',
          pos: 'other',
          meaningVi: info.meaningVi,
          contextTagVi: 'Vườn Input N4',
          definitionEn: info.meaningVi,
          exampleEn: info.exampleEn || info.displayTerm,
          concreteness: 'abstract',
        },
      ],
      sourceSentence: info.exampleEn?.slice(0, 300),
      sourceTitle: activeArticle?.title,
      captureOrigin: 'n4_garden',
      learnImmediately: false,
    });
    if (res.records.length > 0) {
      setPersonalVocabMap((prev) => {
        const next = new Map(prev);
        for (const r of res.records) next.set(r.id, r);
        return next;
      });
    }
    setSavedToStudioTerm(info.displayTerm);
  };

  const handleFinalizeN4Session = async (sessionKind: 'flow' | 'dig') => {
    if (!activeArticle) return;
    stopSpeech();
    const nowMs = Date.now();
    const durationSec = Math.max(1, Math.round((nowMs - readStartRef.current) / 1000));
    const meter = meterByArticleId.get(activeArticle.id);
    const knownInArticle = meter
      ? Math.round(activeArticle.wordCount * meter.coverageRatio)
      : Math.round(activeArticle.wordCount * 0.85);

    const [loopEntry, xpOutcome] = await Promise.all([
      recordSourceLoopVisit(activeArticle.source, activeArticle.id, nowMs),
      recordN4KnownWordsAndAwardXp({
        knownWordsInSession: knownInArticle,
        nowMs,
        persistDailyLedger: false,
      }),
    ]);
    setSourceLoops(await loadSourceLoops());

    const score = sessionKind === 'flow' ? (quizGrade?.correct ?? 0) : dugLemmas.length;
    const total =
      sessionKind === 'flow'
        ? Math.max(1, quizGrade?.total ?? activeArticle.comprehensionQuestions.slice(0, 3).length)
        : Math.max(1, Math.min(MAX_DIG_LOOKUPS, dugLemmas.length || 1));

    await attemptRepo.saveSession({
      attempt: {
        gameId: 'n4',
        mode: 'training',
        startedAt: readStartRef.current,
        endedAt: nowMs,
        score,
        total,
        xp: xpOutcome.totalAwardedXp,
        items:
          sessionKind === 'flow' && quizGrade
            ? quizGrade.items.map((it) => ({ itemId: `${activeArticle.id}:${it.qid}`, correct: it.correct }))
            : dugLemmas.map((l) => ({ itemId: `${activeArticle.id}:${l}`, correct: true })),
      },
    });
    emitProfileUpdated();

    const parts: string[] = [];
    if (sessionKind === 'flow') {
      if (measuredWpm) parts.push(`Tốc độ đọc ${measuredWpm} từ/phút`);
      if (quizGrade) parts.push(`hiểu ý ${quizGrade.correct}/${quizGrade.total} câu`);
    } else {
      parts.push(`Đào sâu ${dugLemmas.length} từ/cụm và hoàn thành đọc lại lần 2`);
    }
    parts.push(`Lặp nguồn “${loopEntry.source}”: ${loopEntry.count}/${loopEntry.target} lần`);
    if (xpOutcome.milestonesUnlockedNow > 0) {
      parts.push(`chạm mốc +500 từ đã biết (+${xpOutcome.totalAwardedXp} XP)`);
    }

    setRecapData({
      scoreLabel:
        sessionKind === 'flow'
          ? `${measuredWpm ?? 180} WPM`
          : `${dugLemmas.length}/${MAX_DIG_LOOKUPS} cụm`,
      xpEarned: xpOutcome.totalAwardedXp,
      winStatement: `${parts.join(' · ')}.`,
      accuracyPercent: sessionKind === 'flow' ? quizGrade?.accuracyPct : undefined,
      durationSec,
    });
    setViewMode('recap');
  };

  const renderPaperControls = (article: N4Article) => {
    const supportsSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="4 chế độ Giấy Đọc" data-testid="n4-paper-mode-group">
          {N4_PAPER_MODES.map((pm) => {
            const active = paperMode === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                aria-pressed={active}
                data-testid={`n4-paper-${pm.id}`}
                onClick={() => handleSelectPaperMode(pm.id)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: active
                    ? 'color-mix(in srgb, var(--color-reading) 18%, var(--color-surface))'
                    : 'var(--color-surface-2)',
                  borderColor: active ? 'var(--color-reading)' : 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full border shrink-0"
                  style={pm.swatchStyle}
                />
                <span>{pm.labelVi}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {supportsSpeech && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              onClick={() => toggleSpeech(article)}
            >
              {isSpeaking ? 'Dừng giọng trình duyệt' : 'Nghe giọng trình duyệt (dự phòng)'}
            </Button>
          )}
          <div
            className="inline-flex items-center rounded-[var(--radius-sm)] border overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setFontSizePx((s) => Math.max(16, s - 1))}
              disabled={fontSizePx <= 16}
              aria-label="Giảm cỡ chữ"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
              style={{ color: 'var(--color-text-dim)' }}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-xs font-semibold tabular-nums" style={{ color: 'var(--color-text-dim)' }}>
              {fontSizePx}
            </span>
            <button
              type="button"
              onClick={() => setFontSizePx((s) => Math.min(22, s + 1))}
              disabled={fontSizePx >= 22}
              aria-label="Tăng cỡ chữ"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
              style={{ color: 'var(--color-text-dim)' }}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  /**
   * Hiển thị văn bản tương tác cho chế độ Đào: chạm trực tiếp vào bất kỳ từ nào để mở sheet tra nghĩa.
   */
  const renderInteractiveParagraph = (text: string, allowTap: boolean) => {
    if (!allowTap) {
      const parts = text.split(/([A-Za-z]+(?:-[A-Za-z]+)?)/g);
      return parts.map((part, idx) => {
        const norm = normalizeEncounterLemma(part);
        const wasDug = norm.length >= 2 && dugLemmas.includes(norm);
        if (!wasDug) return <React.Fragment key={idx}>{part}</React.Fragment>;
        return (
          <mark
            key={idx}
            className="rounded px-0.5 font-semibold"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-reading) 22%, transparent)',
              color: 'var(--color-text)',
            }}
          >
            {part}
          </mark>
        );
      });
    }

    const seedSet = new Set(
      (activeArticle?.seedChunks ?? []).flatMap((sc) =>
        sc.span
          .toLowerCase()
          .split(/\s+/)
          .map(normalizeEncounterLemma)
          .filter((w) => w.length >= 4),
      ),
    );
    const parts = text.split(/([A-Za-z]+(?:-[A-Za-z]+)?)/g);
    return parts.map((part, idx) => {
      if (!/^[A-Za-z]/.test(part) || part.length < 3) {
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      }
      const norm = normalizeEncounterLemma(part);
      const isDug = dugLemmas.includes(norm);
      const isSeed = seedSet.has(norm);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => void handleDigTerm(part)}
          className="inline rounded px-0.5 cursor-pointer transition-colors border-b"
          style={{
            backgroundColor: isDug
              ? 'color-mix(in srgb, var(--color-vocab) 22%, transparent)'
              : 'transparent',
            borderColor: isDug
              ? 'var(--color-vocab)'
              : isSeed
                ? 'color-mix(in srgb, var(--color-reading) 60%, transparent)'
                : 'transparent',
            color: 'inherit',
          }}
        >
          {part}
        </button>
      );
    });
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 p-3 sm:p-4" data-testid="n4-loading">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto p-3 sm:p-4">
        <EmptyState
          title="Chưa nạp được kho bài Vườn Input"
          description={loadError}
          action={
            <Button
              variant="primary"
              skill="reading"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => void loadInitialData()}
            >
              Thử tải lại
            </Button>
          }
        />
      </div>
    );
  }

  if (viewMode === 'recap') {
    return (
      <div className="p-3 sm:p-4">
        <RecapScreen
          scoreLabel={recapData?.scoreLabel ?? 'Hoàn thành'}
          xpEarned={recapData?.xpEarned ?? 0}
          winStatement={
            recapData?.winStatement ?? 'Bạn vừa tích luỹ thêm input có nghĩa trong Vườn Input.'
          }
          accuracyPercent={recapData?.accuracyPercent}
          durationSec={recapData?.durationSec}
          nextTask={nextTask}
          onNextTask={onNextTask}
          onGoToday={() => onExit(recapData)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4 p-3 sm:p-4 overflow-x-hidden" data-testid="n4-game-root">
      {isOffline && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border px-3 py-2 text-xs flex items-center gap-2"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-dim)',
          }}
        >
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Đang ngoại tuyến · Đang dùng bộ {articles.length} bài đọc đệm cục bộ.</span>
        </div>
      )}

      {/* ==================== THƯ VIỆN BÀI ĐỌC & KNOWN-WORD METER ==================== */}
      {viewMode === 'library' && (
        <div className="space-y-4" data-testid="n4-library-view">
          <Card padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] border shrink-0 lexi-idle-breathe"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-reading) 14%, var(--color-surface-2))',
                      borderColor: 'color-mix(in srgb, var(--color-reading) 40%, var(--color-border))',
                      color: 'var(--color-reading)',
                    }}
                  >
                    <Sprout className="w-4 h-4" />
                  </span>
                  <Pill tone="reading">N4 · Vườn Input</Pill>
                  <Pill tone="vocab" icon={<Sprout className="w-3.5 h-3.5" />}>
                    {encounterStats.seeds} hạt giống · {encounterStats.crystallized} thẻ V1
                  </Pill>
                </div>
                <p className="text-xs pt-1" style={{ color: 'var(--color-text-dim)' }}>
                  Thước đo Known-Word Meter gợi ý <strong>≥ 95% → Trôi</strong> (tăng WPM) và <strong>70–85% → Đào</strong> (tra ≤ 5 cụm, gặp lần 2 tự kết tinh thẻ V1).
                </p>
              </div>

              <Button
                variant="secondary"
                size="sm"
                loading={loadingVault}
                leftIcon={<Download className="w-4 h-4" />}
                onClick={() => void handleLoadVaultShards()}
              >
                Mở rộng Vault
              </Button>
            </div>

            {vaultNotice && (
              <p className="text-xs" style={{ color: 'var(--color-info)' }}>
                {vaultNotice}
              </p>
            )}

            {/* Thanh tìm kiếm & lọc chế độ */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--color-text-dim)' }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm bài theo tiêu đề hoặc nguồn..."
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-[var(--radius-sm)] border"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo chế độ gợi ý">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'flow', label: 'Nên Trôi ≥ 95%' },
                    { id: 'dig', label: 'Nên Đào' },
                  ] as const
                ).map((tab) => {
                  const active = modeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setModeFilter(tab.id)}
                      className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active
                          ? 'color-mix(in srgb, var(--color-reading) 18%, var(--color-surface-2))'
                          : 'var(--color-surface-2)',
                        borderColor: active ? 'var(--color-reading)' : 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lọc chủ đề */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={topicFilter === 'all'}
                onClick={() => setTopicFilter('all')}
                className="min-h-[44px] px-3 py-1 rounded-full border text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor:
                    topicFilter === 'all'
                      ? 'color-mix(in srgb, var(--color-reading) 18%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                  borderColor: topicFilter === 'all' ? 'var(--color-reading)' : 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                Tất cả ({articles.length})
              </button>
              {topics.map((t) => {
                const active = topicFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTopicFilter(t)}
                    className="min-h-[44px] px-3 py-1 rounded-full border text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--color-reading) 18%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                      borderColor: active ? 'var(--color-reading)' : 'var(--color-border)',
                      color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                    }}
                  >
                    {getN4TopicLabelVi(t)}
                  </button>
                );
              })}
            </div>
          </Card>

          {filteredArticles.length === 0 ? (
            <EmptyState
              title="Không tìm thấy bài đọc khớp bộ lọc"
              description="Thử bỏ lọc chủ đề hoặc xoá từ khoá tìm kiếm để xem lại toàn bộ Vườn Input."
              icon={<Compass className="w-7 h-7" />}
              action={
                <Button
                  variant="primary"
                  skill="reading"
                  onClick={() => {
                    setTopicFilter('all');
                    setModeFilter('all');
                    setSearchQuery('');
                  }}
                >
                  Đặt lại bộ lọc
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredArticles.slice(0, 24).map((article) => {
                const meter = meterByArticleId.get(article.id);
                const loop = sourceLoops[article.source];
                const isFlowRec = meter?.recommendedMode === 'flow';
                const meterColor = isFlowRec ? 'var(--color-correct)' : 'var(--color-writing)';
                return (
                  <Card
                    key={article.id}
                    padding="md"
                    className="flex flex-col justify-between gap-3 cv-auto"
                    data-testid={`n4-article-card-${article.id}`}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <Pill tone="neutral">{getN4TopicLabelVi(article.topic)}</Pill>
                        <Pill tone={isFlowRec ? 'correct' : 'writing'}>
                          {isFlowRec ? 'Gợi ý Trôi' : 'Gợi ý Đào'} · {meter?.coveragePct ?? 90}%
                        </Pill>
                      </div>

                      <h3 className="text-base font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                        {article.title}
                      </h3>
                      {article.subtitle && (
                        <p className="text-xs line-clamp-2" style={{ color: 'var(--color-text-dim)' }}>
                          {article.subtitle}
                        </p>
                      )}

                      {/* Known-Word Meter progress bar */}
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-xs">
                          <span style={{ color: 'var(--color-text-dim)' }}>
                            Độ phủ từ đã biết · {article.wordCount} từ (~{article.estimatedReadMin} phút)
                          </span>
                          <span className="font-bold tabular-nums" style={{ color: meterColor }}>
                            {meter?.coveragePct ?? 90}%
                          </span>
                        </div>
                        <div
                          className="h-2 rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--color-surface-2)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, meter?.coveragePct ?? 90)}%`,
                              backgroundColor: meterColor,
                            }}
                          />
                        </div>
                      </div>

                      {loop && (
                        <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--color-info)' }}>
                          <Repeat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Phiên nguồn “{loop.source}”: {loop.count}/{loop.target} lần (5–6 ngày)
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Button
                        variant={isFlowRec ? 'primary' : 'secondary'}
                        skill="reading"
                        size="sm"
                        leftIcon={<Wind className="w-4 h-4" />}
                        onClick={() => startArticleSession(article, 'flow')}
                        data-testid={`n4-start-flow-${article.id}`}
                      >
                        Đọc Trôi
                      </Button>
                      <Button
                        variant={!isFlowRec ? 'primary' : 'secondary'}
                        skill="writing"
                        size="sm"
                        leftIcon={<Pickaxe className="w-4 h-4" />}
                        onClick={() => startArticleSession(article, 'dig')}
                        data-testid={`n4-start-dig-${article.id}`}
                      >
                        Đọc Đào
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== CHẾ ĐỘ TRÔI · ĐỌC LIỀN MẠCH ==================== */}
      {viewMode === 'flow_read' && activeArticle && (
        <div className="space-y-4" data-testid="n4-flow-read-view">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                stopSpeech();
                setViewMode('library');
              }}
            >
              Về thư viện
            </Button>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone="correct" icon={<Wind className="w-3.5 h-3.5" />}>
                Chế độ Trôi · Đọc liền mạch
              </Pill>
              <Pill tone="neutral">{activeArticle.wordCount} từ</Pill>
            </div>
          </div>

          <section
            data-paper-mode={paperMode}
            data-paper={toCanonicalDataPaper(paperMode)}
            className="rounded-[var(--radius-lg)] border p-4 sm:p-6 space-y-4 transition-colors"
            style={{
              ...activePaperSpec.surfaceStyle,
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            {renderPaperControls(activeArticle)}

            <header className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                {activeArticle.title}
              </h1>
              {activeArticle.subtitle && (
                <p className="text-sm italic" style={{ color: 'var(--color-text-dim)' }}>
                  {activeArticle.subtitle}
                </p>
              )}
            </header>

            <div className="space-y-4 reading-prose" style={{ fontSize: `${fontSizePx}px` }}>
              {activeArticle.paragraphs.map((para) => (
                <div key={para.label} className="flex items-start gap-3">
                  <span
                    className="inline-flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] border text-xs font-bold shrink-0 mt-1"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text-dim)',
                    }}
                  >
                    {para.label}
                  </span>
                  <p className="leading-relaxed min-w-0 flex-1">{para.text}</p>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
              <Button
                variant="primary"
                skill="reading"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={handleFinishFlowReading}
                data-testid="n4-flow-finish-read-btn"
              >
                Đọc xong · Làm 3 câu hiểu ý
              </Button>
            </div>
          </section>
        </div>
      )}

      {/* ==================== CHẾ ĐỘ TRÔI · 3 CÂU HIỂU Ý + WPM ==================== */}
      {viewMode === 'flow_quiz' && activeArticle && (
        <div className="space-y-4" data-testid="n4-flow-quiz-view">
          <Card padding="md" className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="w-5 h-5" style={{ color: 'var(--color-reading)' }} aria-hidden="true" />
              <div>
                <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Tốc độ đọc phiên Trôi
                </div>
                <div className="text-lg font-bold tabular-nums" data-testid="n4-wpm-readout" style={{ color: 'var(--color-text)' }}>
                  {measuredWpm ?? 180} từ/phút (WPM)
                </div>
              </div>
            </div>
            <Pill tone="reading">3 câu hiểu ý · {activeArticle.title}</Pill>
          </Card>

          <div className="space-y-3">
            {activeArticle.comprehensionQuestions.slice(0, 3).map((q, idx) => {
              const selected = quizAnswers[q.qid];
              const gradedItem = quizGrade?.items.find((i) => i.qid === q.qid);
              return (
                <Card key={q.qid} padding="md" className="space-y-3">
                  <div className="flex items-start gap-2">
                    <Pill tone="info">Câu {idx + 1}</Pill>
                    <p className="text-sm font-semibold leading-snug" style={{ color: 'var(--color-text)' }}>
                      {q.prompt}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {q.options.map((opt) => {
                      const isChosen = selected === opt.key;
                      const isCorrectOpt = quizGrade && opt.key === q.answer;
                      const isWrongChosen = quizGrade && isChosen && opt.key !== q.answer;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          disabled={Boolean(quizGrade)}
                          aria-pressed={isChosen}
                          data-testid={`n4-q-${q.qid}-opt-${opt.key}`}
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.qid]: opt.key }))}
                          className="w-full min-h-[44px] px-3 py-2.5 rounded-[var(--radius-md)] border text-left text-sm flex items-start gap-2.5 cursor-pointer disabled:cursor-default"
                          style={{
                            backgroundColor: isCorrectOpt
                              ? 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface-2))'
                              : isWrongChosen
                                ? 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface-2))'
                                : isChosen
                                  ? 'color-mix(in srgb, var(--color-reading) 14%, var(--color-surface-2))'
                                  : 'var(--color-surface-2)',
                            borderColor: isCorrectOpt
                              ? 'var(--color-correct)'
                              : isWrongChosen
                                ? 'var(--color-wrong)'
                                : isChosen
                                  ? 'var(--color-reading)'
                                  : 'var(--color-border)',
                            color: 'var(--color-text)',
                          }}
                        >
                          <span className="font-bold shrink-0">{opt.key}.</span>
                          <span className="min-w-0 flex-1">{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>

                  {quizGrade && q.evidenceSpan && (
                    <div
                      className="rounded-[var(--radius-sm)] border p-2.5 text-xs space-y-1"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: gradedItem?.correct ? 'var(--color-correct)' : 'var(--color-info)',
                        color: 'var(--color-text-dim)',
                      }}
                    >
                      <div className="font-semibold" style={{ color: 'var(--color-text)' }}>
                        Bằng chứng (Đoạn {q.evidenceSpan.paragraphId}):
                      </div>
                      <p className="italic">“{q.evidenceSpan.quote}”</p>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {!quizGrade ? (
              <Button
                variant="primary"
                skill="reading"
                disabled={
                  Object.keys(quizAnswers).length <
                  Math.min(3, activeArticle.comprehensionQuestions.length)
                }
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
                onClick={handleSubmitFlowQuiz}
                data-testid="n4-flow-submit-quiz-btn"
              >
                Kiểm tra 3 câu hiểu ý
              </Button>
            ) : (
              <Button
                variant="primary"
                skill="reading"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => void handleFinalizeN4Session('flow')}
                data-testid="n4-flow-finish-session-btn"
              >
                Hoàn thành phiên Trôi
              </Button>
            )}
          </div>
        </div>
      )}

      {/* ==================== CHẾ ĐỘ ĐÀO (LẦN 1 & ĐỌC LẠI LẦN 2) ==================== */}
      {(viewMode === 'dig_pass1' || viewMode === 'dig_pass2') && activeArticle && (
        <div className="space-y-4" data-testid={viewMode === 'dig_pass1' ? 'n4-dig-pass1' : 'n4-dig-pass2'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                stopSpeech();
                setViewMode('library');
              }}
            >
              Về thư viện
            </Button>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone={viewMode === 'dig_pass1' ? 'writing' : 'correct'}>
                {viewMode === 'dig_pass1'
                  ? 'Chế độ Đào · Lần 1 (chạm từ để tra)'
                  : 'Chế độ Đào · Đọc lại lần 2 (liền mạch)'}
              </Pill>
              <Pill
                tone={dugLemmas.length >= MAX_DIG_LOOKUPS ? 'writing' : 'vocab'}
                data-testid="n4-dig-budget-pill"
              >
                Đã tra: {dugLemmas.length}/{MAX_DIG_LOOKUPS} từ/cụm
              </Pill>
            </div>
          </div>

          {digLimitNotice && (
            <div
              role="status"
              data-testid="n4-dig-limit-notice"
              className="rounded-[var(--radius-md)] border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface))',
                borderColor: 'var(--color-writing)',
                color: 'var(--color-text)',
              }}
            >
              {digLimitNotice}
            </div>
          )}

          {/* Cụm hạt giống gợi ý trong bài (chạm nhanh để tra ở Lần 1) */}
          {viewMode === 'dig_pass1' && activeArticle.seedChunks.length > 0 && (
            <Card padding="sm" className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-vocab)' }}>
                <Sprout className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cụm hạt giống đáng chú ý (chạm để tra nghĩa & gieo hạt):</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeArticle.seedChunks.map((sc) => {
                  const norm = normalizeEncounterLemma(sc.span);
                  const isDug = dugLemmas.includes(norm);
                  const existingEncounter = encounters.find((e) => e.lemma === norm);
                  return (
                    <button
                      key={`${sc.span}-${sc.paragraphId ?? 'x'}`}
                      type="button"
                      data-testid={`n4-seed-chip-${norm}`}
                      onClick={() => void handleDigTerm(sc.span)}
                      className="min-h-[44px] px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                      style={{
                        backgroundColor: existingEncounter?.harvested
                          ? 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface-2))'
                          : isDug
                            ? 'color-mix(in srgb, var(--color-vocab) 18%, var(--color-surface-2))'
                            : 'var(--color-surface-2)',
                        borderColor: existingEncounter?.harvested
                          ? 'var(--color-correct)'
                          : isDug
                            ? 'var(--color-vocab)'
                            : 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      <span>{sc.span}</span>
                      {existingEncounter && (
                        <span style={{ color: 'var(--color-text-dim)' }}>
                          ({existingEncounter.harvested ? 'Thẻ V1' : `×${existingEncounter.count}`})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          <section
            data-paper-mode={paperMode}
            data-paper={toCanonicalDataPaper(paperMode)}
            className="rounded-[var(--radius-lg)] border p-4 sm:p-6 space-y-4 transition-colors"
            style={{
              ...activePaperSpec.surfaceStyle,
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            {renderPaperControls(activeArticle)}

            <header className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                {activeArticle.title}
              </h1>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {viewMode === 'dig_pass1'
                  ? 'Chạm vào tối đa 5 từ/cụm bạn thấy cản nghĩa. Lần đầu sẽ gieo hạt giống; gặp lại lần 2 ở bất kỳ bài nào sẽ tự kết tinh thành thẻ ôn V1.'
                  : 'Đọc lại toàn bài một mạch không dừng — các cụm bạn vừa đào đã được đánh dấu nhẹ.'}
              </p>
            </header>

            <div className="space-y-4 reading-prose" style={{ fontSize: `${fontSizePx}px` }}>
              {activeArticle.paragraphs.map((para) => (
                <div key={para.label} className="flex items-start gap-3">
                  <span
                    className="inline-flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] border text-xs font-bold shrink-0 mt-1"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text-dim)',
                    }}
                  >
                    {para.label}
                  </span>
                  <p className="leading-relaxed min-w-0 flex-1">
                    {renderInteractiveParagraph(para.text, viewMode === 'dig_pass1')}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
              {viewMode === 'dig_pass1' ? (
                <Button
                  variant="primary"
                  skill="reading"
                  rightIcon={<BookOpen className="w-4 h-4" />}
                  onClick={() => setViewMode('dig_pass2')}
                  data-testid="n4-dig-to-pass2-btn"
                >
                  Đọc lại lần 2 (liền mạch)
                </Button>
              ) : (
                <Button
                  variant="primary"
                  skill="reading"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void handleFinalizeN4Session('dig')}
                  data-testid="n4-dig-finish-session-btn"
                >
                  Hoàn thành phiên Đào
                </Button>
              )}
            </div>
          </section>

          {/* Thẻ cú pháp 3 lớp (tái sử dụng read-only SyntacticCardList) */}
          {activeArticle.syntacticCards && activeArticle.syntacticCards.length > 0 && (
            <SyntacticCardList
              cards={activeArticle.syntacticCards}
              passageId={activeArticle.id}
            />
          )}
        </div>
      )}

      {/* Sheet dưới tra nghĩa từ/cụm + Second-encounter capture */}
      <Sheet
        open={lookupSheet.open}
        onClose={() => setLookupSheet({ open: false, info: null, encounter: null })}
        side="bottom"
        title={lookupSheet.info?.displayTerm ?? 'Tra nhanh từ/cụm'}
        subtitle={
          lookupSheet.info?.cefr
            ? `Bậc tham chiếu ${lookupSheet.info.cefr} · Vườn Input N4`
            : 'Nghĩa dễ hiểu trong ngữ cảnh bài đọc'
        }
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="secondary"
              skill="vocab"
              data-testid="n4-save-to-personal-vocab"
              disabled={Boolean(savedToStudioTerm)}
              onClick={() => void handleSaveDugTermToPersonalVocab()}
            >
              {savedToStudioTerm ? `Lưu rồi nha · ${savedToStudioTerm}` : 'Lưu vào Sổ từ'}
            </Button>
            <Button
              variant="primary"
              skill="reading"
              onClick={() => setLookupSheet({ open: false, info: null, encounter: null })}
            >
              Đã hiểu, đọc tiếp
            </Button>
          </div>
        }
      >
        {lookupSheet.info && (
          <div className="space-y-3" data-testid="n4-lookup-sheet-content">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-reading)' }}>
                Nghĩa tiếng Việt
              </div>
              <p className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                {lookupSheet.info.meaningVi}
              </p>
            </div>

            {lookupSheet.info.exampleEn && (
              <div
                className="p-3 rounded-[var(--radius-md)] border text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <div className="font-semibold mb-1" style={{ color: 'var(--color-text-dim)' }}>
                  Ví dụ trong bài:
                </div>
                <p className="italic">“{lookupSheet.info.exampleEn}”</p>
              </div>
            )}

            {lookupSheet.encounter && (
              <div
                role="status"
                data-testid="n4-encounter-status"
                className="p-3 rounded-[var(--radius-md)] border text-xs leading-relaxed flex items-start gap-2"
                style={{
                  backgroundColor:
                    lookupSheet.encounter.stage === 'crystallized_to_v1'
                      ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface-2))'
                      : 'color-mix(in srgb, var(--color-vocab) 12%, var(--color-surface-2))',
                  borderColor:
                    lookupSheet.encounter.stage === 'crystallized_to_v1'
                      ? 'var(--color-correct)'
                      : 'var(--color-vocab)',
                  color: 'var(--color-text)',
                }}
              >
                {lookupSheet.encounter.stage === 'crystallized_to_v1' ? (
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-correct)' }} />
                ) : (
                  <Sprout className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-vocab)' }} />
                )}
                <div>
                  {lookupSheet.encounter.stage === 'seed_planted' && (
                    <span>
                      <strong>Đã gieo hạt giống (lần gặp 1/2):</strong> Từ này chưa đẩy ngay vào V1 để tránh quá tải. Gặp lại lần 2 ở bất kỳ bài đọc nào sẽ tự động kết tinh thành thẻ trong Sổ ôn tập thông minh!
                    </span>
                  )}
                  {lookupSheet.encounter.stage === 'crystallized_to_v1' && (
                    <span>
                      <strong>Đã gặp lần {lookupSheet.encounter.record.count} · Kết tinh thành thẻ V1!</strong> Cụm từ đã được tự động thêm vào Sổ ôn tập thông minh của bạn.
                    </span>
                  )}
                  {lookupSheet.encounter.stage === 'already_harvested' && (
                    <span>
                      <strong>Cụm từ đã có trong sổ ôn V1</strong> (bạn đã chạm mặt {lookupSheet.encounter.record.count} lần).
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
};

export default N4InputGarden;
