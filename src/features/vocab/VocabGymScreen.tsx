import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import {
  ArrowLeft,
  Check,
  Copy,
  Headphones,
  Layers,
  Pause,
  PenTool,
  Play,
  SkipForward,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { Rating, scheduleCard, type SRSCard } from '../../core/srs/fsrsAdapter';
import { db, type ReviewRecord } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import { personalVocabRepo } from '../../core/storage/repos/personalVocabRepo';
import {
  buildAudioWalkPlaylist,
  buildCollocationDrill,
  buildContrastiveDuel,
  buildSpeedFluencyPool,
  buildStoryWeaverPool,
  buildWordFamilyDrill,
  evaluateStoryWeaver,
  GYM_MATURITY_STABILITY_DAYS,
  incrementVocabExposures,
  incrementVocabOutputUsage,
  pickDailyGymSuggestion,
  STORY_WEAVER_MIN_RECALLS,
  type AudioWalkTrack,
} from '../../core/vocab/gymEngines';
import type { PersonalVocabRecord, VocabGymModeId } from '../../core/vocab/types';
import { juice, reportAnswer } from '../../design/juice';

interface GymModeMeta {
  id: VocabGymModeId;
  group: 'Nghe và phản xạ' | 'Dùng cho đúng' | 'Viết ra';
  titleVi: string;
  subtitleVi: string;
  icon: React.ReactNode;
  readyCount: number;
  minRequired: number;
  missingHintVi: string;
}

function isLikelyMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

export interface VocabGymHubProps {
  records: readonly PersonalVocabRecord[];
  cards: readonly SRSCard[];
  reviews: readonly ReviewRecord[];
  onStartMode: (mode: VocabGymModeId) => void;
}

/**
 * Ngăn Phòng tập trong `/vocab` (`01-SPEC` §4.2):
 * - 1 thẻ gợi ý trên cùng (`Hợp với hôm nay`) dùng TỪ THẬT trong kho của người học.
 * - 6 hàng gom 3 mục đích (*Nghe và phản xạ* · *Dùng cho đúng* · *Viết ra*).
 * - Chế độ chưa đủ thẻ hiện cuối danh sách với `text-faint` + điều kiện thiếu rõ ràng (KHÔNG ổ khóa).
 */
export const VocabGymHub: React.FC<VocabGymHubProps> = ({
  records,
  cards,
  reviews,
  onStartMode,
}) => {
  const suggestion = useMemo(
    () =>
      pickDailyGymSuggestion({
        records,
        cards,
        reviews,
        isMobile: isLikelyMobileViewport(),
      }),
    [records, cards, reviews],
  );

  const modeList = useMemo<GymModeMeta[]>(() => {
    const audio = buildAudioWalkPlaylist(records, cards);
    const speed = buildSpeedFluencyPool(records, cards, { includeVaultCards: true });
    const coll = buildCollocationDrill(records);
    const contrast = buildContrastiveDuel(records, cards);
    const family = buildWordFamilyDrill(records, cards);
    const story = buildStoryWeaverPool(records, cards, reviews);

    return [
      {
        id: 'audio_walk',
        group: 'Nghe và phản xạ',
        titleVi: 'Nghe rảnh tay',
        subtitleVi: 'Đọc từ Mỹ → ngưng 3 giây → câu ví dụ → nghĩa Việt',
        icon: <Headphones className="w-4 h-4" />,
        readyCount: audio.tracks.length,
        minRequired: 1,
        missingHintVi: 'Cần thêm 1 từ đang học để phát danh sách nghe',
      },
      {
        id: 'speed_60s',
        group: 'Nghe và phản xạ',
        titleVi: 'Phản xạ 60 giây',
        subtitleVi: 'Bắt nghĩa siêu nhanh trong 60 giây với từ đã nhớ sâu',
        icon: <Zap className="w-4 h-4" />,
        readyCount: speed.items.length,
        minRequired: 1,
        missingHintVi: `Cần thêm 1 từ đạt độ bền ≥ ${GYM_MATURITY_STABILITY_DAYS} ngày`,
      },
      {
        id: 'collocation',
        group: 'Dùng cho đúng',
        titleVi: 'Ghép cụm từ',
        subtitleVi: 'Chọn động/tính từ đi tự nhiên với danh từ, tránh dịch sát Việt–Anh',
        icon: <Sparkles className="w-4 h-4" />,
        readyCount: coll.length,
        minRequired: 1,
        missingHintVi: 'Cần thêm 1 từ đang học có sẵn cụm đi cùng',
      },
      {
        id: 'contrastive',
        group: 'Dùng cho đúng',
        titleVi: 'Đấu cặp gần nghĩa',
        subtitleVi: 'Phân biệt sắc thái các cặp từ dễ nhầm đã vững trong câu IELTS',
        icon: <Swords className="w-4 h-4" />,
        readyCount: contrast.length,
        minRequired: 1,
        missingHintVi: `Cần thêm 1 cặp dễ nhầm đạt độ bền ≥ ${GYM_MATURITY_STABILITY_DAYS} ngày`,
      },
      {
        id: 'word_family',
        group: 'Dùng cho đúng',
        titleVi: 'Biến hình họ từ',
        subtitleVi: 'Điền đúng từ loại trong câu kèm giải nghĩa gốc Latin / Hy Lạp',
        icon: <Layers className="w-4 h-4" />,
        readyCount: family.length,
        minRequired: 1,
        missingHintVi: 'Cần thêm 1 từ có từ 2 dạng họ từ trở lên',
      },
      {
        id: 'story_weaver',
        group: 'Viết ra',
        titleVi: 'Ghép từ viết đoạn',
        subtitleVi: 'Chọn 3–5 từ viết đoạn 40–80 từ, soi lỗi tại chỗ và chép nhờ góp ý',
        icon: <PenTool className="w-4 h-4" />,
        readyCount: story.length,
        minRequired: 3,
        missingHintVi: `Cần thêm ${Math.max(1, 3 - story.length)} từ đạt ≥ ${STORY_WEAVER_MIN_RECALLS} lần nhớ đúng`,
      },
    ];
  }, [records, cards, reviews]);

  const readyModes = modeList.filter((m) => m.readyCount >= m.minRequired);
  const notReadyModes = modeList.filter((m) => m.readyCount < m.minRequired);
  const groups: Array<GymModeMeta['group']> = ['Nghe và phản xạ', 'Dùng cho đúng', 'Viết ra'];

  const suggestionReady = modeList.find((m) => m.id === suggestion.mode);
  const canStartSuggestion =
    suggestionReady !== undefined && suggestionReady.readyCount >= suggestionReady.minRequired;

  return (
    <div className="space-y-5" data-testid="vocab-gym-hub">
      {/* 1 thẻ gợi ý duy nhất theo dữ liệu thật */}
      <section
        data-testid="vocab-gym-daily-suggestion"
        className="rounded-[var(--radius-lg)] border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-vocab)',
          borderLeftWidth: '4px',
        }}
      >
        <div className="space-y-1 min-w-0">
          <span
            className="text-xs font-bold uppercase tracking-wide"
            style={{ color: 'var(--color-vocab)' }}
          >
            Hợp với hôm nay · {suggestion.titleVi}
          </span>
          <p className="text-sm sm:text-base font-semibold" style={{ color: 'var(--color-text)' }}>
            {suggestion.reasonVi}
          </p>
        </div>
        <button
          type="button"
          disabled={!canStartSuggestion}
          onClick={() => onStartMode(suggestion.mode)}
          data-testid="vocab-gym-suggestion-start"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--color-vocab)',
            color: 'var(--color-on-accent)',
          }}
        >
          <Play className="w-4 h-4" />
          <span>Vào tập ngay</span>
        </button>
      </section>

      {/* Các chế độ sẵn sàng gom theo 3 mục đích */}
      {groups.map((groupName) => {
        const items = readyModes.filter((m) => m.group === groupName);
        if (items.length === 0) return null;
        return (
          <section key={groupName} className="space-y-2.5">
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-dim)' }}>
              {groupName}
            </h3>
            <div className="space-y-2">
              {items.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  data-testid={`vocab-gym-row-${mode.id}`}
                  onClick={() => onStartMode(mode.id)}
                  className="w-full min-h-[64px] rounded-[var(--radius-md)] border px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--color-vocab) 14%, var(--color-surface-2))',
                        color: 'var(--color-vocab)',
                      }}
                    >
                      {mode.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-bold" style={{ color: 'var(--color-text)' }}>
                        {mode.titleVi}
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                        {mode.subtitleVi}
                      </p>
                    </div>
                  </div>
                  <span
                    className="text-xs font-bold px-2.5 py-1 rounded-[var(--radius-pill)] shrink-0 tabular-nums"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      backgroundColor: 'var(--color-surface-2)',
                      color: 'var(--color-vocab)',
                    }}
                  >
                    {mode.readyCount} sẵn sàng
                  </span>
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {/* Chế độ chưa đủ thẻ — đặt cuối danh sách với chữ text-faint, KHÔNG dùng ổ khóa */}
      {notReadyModes.length > 0 && (
        <section className="space-y-2 pt-2" data-testid="vocab-gym-not-ready-section">
          <h3 className="text-xs font-semibold" style={{ color: 'var(--color-text-faint)' }}>
            Chưa đủ thẻ để mở
          </h3>
          <div className="space-y-2">
            {notReadyModes.map((mode) => (
              <div
                key={mode.id}
                data-testid={`vocab-gym-row-${mode.id}`}
                className="min-h-[60px] rounded-[var(--radius-md)] border px-4 py-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border-subtle, var(--color-border))',
                  color: 'var(--color-text-faint)',
                }}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0">
                    {mode.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{mode.titleVi}</div>
                    <p className="text-xs mt-0.5">{mode.missingHintVi}</p>
                  </div>
                </div>
                <span className="text-xs shrink-0">{mode.group}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Full-screen Runner cho `/vocab/gym/:mode`
// ---------------------------------------------------------------------------

export interface VocabGymScreenProps {
  mode: string;
}

const VALID_MODES: ReadonlySet<VocabGymModeId> = new Set([
  'audio_walk',
  'speed_60s',
  'collocation',
  'contrastive',
  'word_family',
  'story_weaver',
]);

export const VocabGymScreen: React.FC<VocabGymScreenProps> = ({ mode: rawMode }) => {
  const [, navigate] = useLocation();
  const mode: VocabGymModeId = VALID_MODES.has(rawMode as VocabGymModeId)
    ? (rawMode as VocabGymModeId)
    : 'audio_walk';

  const [records, setRecords] = useState<PersonalVocabRecord[]>([]);
  const [cards, setCards] = useState<SRSCard[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Shared runner states
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);

  // Audio Walk states
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioStage, setAudioStage] = useState<'word' | 'pause' | 'meaning'>('word');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  // Speed 60s states
  const [includeVaultSpeed, setIncludeVaultSpeed] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [speedRunning, setSpeedRunning] = useState(false);
  const [speedExposureIds, setSpeedExposureIds] = useState<string[]>([]);

  // Story Weaver states
  const [selectedStoryIds, setSelectedStoryIds] = useState<string[]>([]);
  const [storyText, setStoryText] = useState('');
  const [storyCopied, setStoryCopied] = useState(false);
  const [storySubmitted, setStorySubmitted] = useState(false);
  const [storyXpNotice, setStoryXpNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [allRecs, allCards, allReviews] = await Promise.all([
        personalVocabRepo.listAll(),
        cardRepo.getAll(),
        db.reviews.toArray().catch(() => [] as ReviewRecord[]),
      ]);
      if (!active) return;
      setRecords(allRecs);
      setCards(allCards);
      setReviews(allReviews);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Derived pools
  const audioPlaylist = useMemo(() => buildAudioWalkPlaylist(records, cards), [records, cards]);
  const speedPool = useMemo(
    () => buildSpeedFluencyPool(records, cards, { includeVaultCards: includeVaultSpeed }),
    [records, cards, includeVaultSpeed],
  );
  const collItems = useMemo(() => buildCollocationDrill(records), [records]);
  const contrastItems = useMemo(() => buildContrastiveDuel(records, cards), [records, cards]);
  const familyItems = useMemo(() => buildWordFamilyDrill(records, cards), [records, cards]);
  const storyPool = useMemo(() => buildStoryWeaverPool(records, cards, reviews), [records, cards, reviews]);

  // Tự chọn 3–5 từ đầu cho Story Weaver
  useEffect(() => {
    if (mode === 'story_weaver' && selectedStoryIds.length === 0 && storyPool.length > 0) {
      setSelectedStoryIds(storyPool.slice(0, Math.min(5, Math.max(3, storyPool.length))).map((s) => s.record.id));
    }
  }, [mode, selectedStoryIds.length, storyPool]);

  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  // Screen Wake Lock cho Audio Walk: xin giữ sáng màn hình khi đang phát, tự nhả khi dừng/unmount
  useEffect(() => {
    if (mode !== 'audio_walk' || !audioPlaying || done) {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
      return;
    }
    let cancelled = false;
    const nav = typeof navigator !== 'undefined'
      ? (navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        })
      : undefined;
    if (nav?.wakeLock?.request) {
      void nav.wakeLock
        .request('screen')
        .then((sentinel) => {
          if (cancelled) {
            void sentinel.release().catch(() => undefined);
          } else {
            wakeLockRef.current = sentinel;
          }
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
    };
  }, [audioPlaying, done, mode]);

  // Cleanup audio / timers
  useEffect(() => {
    return () => {
      if (audioTimerRef.current !== null) window.clearTimeout(audioTimerRef.current);
      if (audioRef.current) audioRef.current.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Speed 60s countdown
  useEffect(() => {
    if (mode !== 'speed_60s' || !speedRunning || done) return;
    if (secondsLeft <= 0) {
      setSpeedRunning(false);
      setDone(true);
      if (speedExposureIds.length > 0) {
        void incrementVocabExposures(speedExposureIds);
      }
      return;
    }
    const t = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [done, mode, secondsLeft, speedExposureIds, speedRunning]);

  // Audio Walk step runner (chỉ tăng exposures, 0 ghi FSRS!)
  const playTrack = useCallback(
    (track: AudioWalkTrack) => {
      setAudioStage('word');
      void incrementVocabExposures([track.recordId]);

      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: track.term,
            artist: 'IceElse · Nghe rảnh tay',
            album: track.meaningVi,
          });
        } catch {
          // ignore
        }
      }

      const scheduleMeaning = () => {
        setAudioStage('pause');
        audioTimerRef.current = window.setTimeout(() => {
          setAudioStage('meaning');
          if (
            !track.hasRealAudio &&
            typeof window !== 'undefined' &&
            'speechSynthesis' in window &&
            typeof SpeechSynthesisUtterance !== 'undefined'
          ) {
            try {
              const u = new SpeechSynthesisUtterance(`${track.exampleEn ?? ''} ${track.meaningVi}`);
              u.lang = 'vi-VN';
              window.speechSynthesis.speak(u);
            } catch {
              // ignore
            }
          }
          audioTimerRef.current = window.setTimeout(() => {
            setIdx((prev) => {
              const next = prev + 1;
              if (next >= audioPlaylist.tracks.length) {
                setAudioPlaying(false);
                setDone(true);
                return prev;
              }
              return next;
            });
          }, 3200);
        }, track.pauseMs);
      };

      if (track.hasRealAudio && track.audioUsUrl && audioRef.current) {
        audioRef.current.src = track.audioUsUrl;
        audioRef.current.onended = scheduleMeaning;
        void audioRef.current.play().catch(scheduleMeaning);
      } else {
        if (
          typeof window !== 'undefined' &&
          'speechSynthesis' in window &&
          typeof SpeechSynthesisUtterance !== 'undefined'
        ) {
          try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(track.term);
            u.lang = 'en-US';
            u.onend = scheduleMeaning;
            window.speechSynthesis.speak(u);
            return;
          } catch {
            // fallback timer
          }
        }
        scheduleMeaning();
      }
    },
    [audioPlaylist.tracks.length],
  );

  useEffect(() => {
    if (mode !== 'audio_walk' || !audioPlaying || done) return;
    const track = audioPlaylist.tracks[idx];
    if (!track) return;
    playTrack(track);
    return () => {
      if (audioTimerRef.current !== null) window.clearTimeout(audioTimerRef.current);
    };
  }, [audioPlaying, audioPlaylist.tracks, done, idx, mode, playTrack]);

  // Handlers
  const handleSpeedAnswer = (choice: string) => {
    const item = speedPool.items[idx % Math.max(1, speedPool.items.length)];
    if (!item || !speedRunning) return;
    juice('ui.tap');
    if (choice === item.meaningVi) {
      setScore((s) => s + 1);
    }
    if (item.recordId) {
      setSpeedExposureIds((prev) => [...prev, item.recordId!]);
    }
    setIdx((i) => i + 1);
  };

  const handleCollocationAnswer = (choice: string) => {
    const item = collItems[idx];
    if (!item || selectedChoice !== null) return;
    setSelectedChoice(choice);
    const ok = choice.toLowerCase() === item.answerLead.toLowerCase();
    reportAnswer({ correct: ok, attempt: 1, skill: 'vocab' });
    if (ok) setScore((s) => s + 1);
    void incrementVocabExposures([item.recordId]);
  };

  const handleContrastiveAnswer = async (choice: string) => {
    const item = contrastItems[idx];
    if (!item || selectedChoice !== null) return;
    setSelectedChoice(choice);
    const ok = choice.toLowerCase() === item.targetTerm.toLowerCase();
    reportAnswer({ correct: ok, attempt: 1, skill: 'vocab' });
    if (ok) setScore((s) => s + 1);

    const card = cardById.get(item.targetCardId);
    if (card) {
      const now = new Date();
      const rating = ok ? Rating.Good : Rating.Again;
      const scheduled = scheduleCard(card, rating, now);
      await cardRepo
        .recordReview(scheduled.card, {
          cardId: scheduled.card.id,
          rating,
          correct: ok,
          hintUsed: false,
          durationMs: 2500,
          ts: now.getTime(),
          gameId: 'v1',
          prevState: scheduled.prevState,
        })
        .catch(() => undefined);
    }
  };

  const handleWordFamilyAnswer = async (choice: string) => {
    const item = familyItems[idx];
    if (!item || selectedChoice !== null) return;
    setSelectedChoice(choice);
    const ok = choice.toLowerCase() === item.targetForm.toLowerCase();
    reportAnswer({ correct: ok, attempt: 1, skill: 'vocab' });
    if (ok) setScore((s) => s + 1);

    const card = item.cardId ? cardById.get(item.cardId) : undefined;
    if (card) {
      const now = new Date();
      const rating = ok ? Rating.Good : Rating.Again;
      const scheduled = scheduleCard(card, rating, now);
      await cardRepo
        .recordReview(scheduled.card, {
          cardId: scheduled.card.id,
          rating,
          correct: ok,
          hintUsed: false,
          durationMs: 2500,
          ts: now.getTime(),
          gameId: 'v1',
          prevState: scheduled.prevState,
        })
        .catch(() => undefined);
    }
  };

  const selectedStoryRecords = useMemo(
    () =>
      storyPool
        .filter((s) => selectedStoryIds.includes(s.record.id))
        .map((s) => s.record),
    [selectedStoryIds, storyPool],
  );

  const storyEval = useMemo(
    () => evaluateStoryWeaver(storyText, selectedStoryRecords),
    [storyText, selectedStoryRecords],
  );

  const handleSubmitStory = async () => {
    if (storySubmitted || storyEval.matchedIds.length === 0) return;
    setStorySubmitted(true);
    const now = Date.now();
    await incrementVocabOutputUsage(storyEval.matchedIds, db, now);
    const bonusXp = storyEval.passed ? 15 : 5;
    await attemptRepo
      .saveSession({
        attempt: {
          gameId: 'w1',
          mode: 'training',
          startedAt: now - 120_000,
          endedAt: now,
          score: storyEval.matchedIds.length,
          total: Math.max(1, selectedStoryRecords.length),
          xp: bonusXp,
          items: storyEval.matchedIds.map((id) => ({ itemId: id, correct: true })),
        },
      })
      .catch(() => undefined);
    setStoryXpNotice(
      `Đã ghi nhận dùng ${storyEval.matchedIds.length}/${selectedStoryRecords.length} từ vào sổ (+${bonusXp} XP theo trần ngày).`,
    );
  };

  const handleCopyStoryPacket = async () => {
    try {
      await navigator.clipboard.writeText(storyEval.feedbackPromptPacket);
      setStoryCopied(true);
      window.setTimeout(() => setStoryCopied(false), 2000);
    } catch {
      setStoryCopied(false);
    }
  };

  const modeTitleMap: Record<VocabGymModeId, string> = {
    audio_walk: 'Nghe rảnh tay',
    speed_60s: 'Phản xạ 60 giây',
    collocation: 'Ghép cụm từ',
    contrastive: 'Đấu cặp gần nghĩa',
    word_family: 'Biến hình họ từ',
    story_weaver: 'Ghép từ viết đoạn',
  };

  if (!loaded) {
    return <div className="min-h-[100dvh]" aria-hidden="true" />;
  }

  return (
    <div
      className="min-h-[100dvh] flex flex-col max-w-2xl mx-auto px-3 sm:px-5 py-4 space-y-4"
      data-testid={`vocab-gym-screen-${mode}`}
    >
      {/* Thanh trên */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/vocab')}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Về Sổ từ</span>
        </button>
        <h1 className="text-base sm:text-lg font-bold truncate" style={{ color: 'var(--color-text)' }}>
          {modeTitleMap[mode]}
        </h1>
        <div className="w-16" aria-hidden="true" />
      </header>

      {/* Kết thúc phiên chung */}
      {done ? (
        <section
          className="rounded-[var(--radius-lg)] border p-6 text-center space-y-4 my-auto"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
          data-testid="vocab-gym-done"
        >
          <Sparkles className="w-8 h-8 mx-auto" style={{ color: 'var(--color-vocab)' }} />
          <h2 className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
            Xong hết rồi đó ✨
          </h2>
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            {mode === 'audio_walk'
              ? `Bạn vừa nghe trọn ${audioPlaylist.tracks.length} từ trong danh sách.`
              : `Bạn đạt ${score} câu chuẩn xác trong phiên này.`}
          </p>
          <button
            type="button"
            onClick={() => navigate('/vocab')}
            className="min-h-[48px] px-5 py-3 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-vocab)',
              color: 'var(--color-on-accent)',
            }}
          >
            Quay lại Sổ từ
          </button>
        </section>
      ) : (
        <main className="flex-1 space-y-4">
          {/* 1. NGHE RẢNH TAY */}
          {mode === 'audio_walk' && (
            <section
              className="rounded-[var(--radius-lg)] border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
              }}
            >
              <audio ref={audioRef} className="hidden" />
              {audioPlaylist.tracks.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  Chưa có từ nào đang học để phát. Duyệt vài từ từ Hộp chờ trước nha.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    <span>
                      Từ {Math.min(idx + 1, audioPlaylist.tracks.length)} / {audioPlaylist.tracks.length}
                    </span>
                    <span>
                      {audioPlaylist.realAudioCount} bản thu Mỹ · {audioPlaylist.ttsOnlyCount} giọng máy
                    </span>
                  </div>

                  {(() => {
                    const track = audioPlaylist.tracks[idx] ?? audioPlaylist.tracks[0];
                    return (
                      <div className="space-y-2 py-4 text-center">
                        <div
                          className="text-3xl font-bold"
                          style={{ fontFamily: 'var(--font-display)', color: 'var(--color-text)' }}
                        >
                          {track.term}
                        </div>
                        {track.ipaUs && (
                          <div
                            className="text-sm"
                            style={{ fontFamily: 'var(--font-ipa)', color: 'var(--color-text-dim)' }}
                          >
                            {track.ipaUs}
                          </div>
                        )}
                        <div className="min-h-[48px] flex flex-col items-center justify-center">
                          {audioStage === 'meaning' ? (
                            <>
                              <p className="text-lg font-semibold" style={{ color: 'var(--color-vocab)' }}>
                                {track.meaningVi}
                              </p>
                              {track.exampleEn && (
                                <p className="text-xs mt-1" style={{ color: 'var(--color-text-dim)' }}>
                                  {track.exampleEn}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                              {audioStage === 'pause' ? 'Ngưng 3 giây để bạn tự nhớ nghĩa...' : 'Đang đọc từ giọng Mỹ...'}
                            </p>
                          )}
                        </div>
                        {!track.hasRealAudio && (
                          <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                            Giọng máy đọc tạm · giữ sáng màn hình để nghe liền mạch nha
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setAudioPlaying((p) => !p)}
                      data-testid="audio-walk-toggle"
                      className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--color-vocab)',
                        color: 'var(--color-on-accent)',
                      }}
                    >
                      {audioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      <span>{audioPlaying ? 'Tạm dừng' : 'Phát rảnh tay'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (idx + 1 >= audioPlaylist.tracks.length) {
                          setDone(true);
                        } else {
                          setIdx((i) => i + 1);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      <SkipForward className="w-4 h-4" />
                      <span>Từ kế</span>
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          {/* 2. PHẢN XẠ 60 GIÂY */}
          {mode === 'speed_60s' && (
            <section
              className="rounded-[var(--radius-lg)] border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer" style={{ color: 'var(--color-text-dim)' }}>
                  <input
                    type="checkbox"
                    checked={includeVaultSpeed}
                    onChange={(e) => setIncludeVaultSpeed(e.target.checked)}
                    disabled={speedRunning}
                  />
                  <span>Gộp thêm từ kho học thuật đã nhớ sâu (≥ 21 ngày)</span>
                </label>
                <span
                  className="text-base font-bold tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-vocab)' }}
                >
                  {secondsLeft}s · {score} điểm
                </span>
              </div>

              {speedPool.items.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  Chưa có thẻ nào đạt độ bền ≥ {GYM_MATURITY_STABILITY_DAYS} ngày để bật chế độ Phản xạ 60 giây.
                </p>
              ) : !speedRunning ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                    Có <strong>{speedPool.items.length}</strong> thẻ đã chín sâu sẵn sàng (chỉ tăng phản xạ, không làm xáo trộn lịch ôn).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSecondsLeft(60);
                      setScore(0);
                      setIdx(0);
                      setSpeedExposureIds([]);
                      setSpeedRunning(true);
                    }}
                    data-testid="speed-60s-start"
                    className="min-h-[48px] px-6 py-3 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-vocab)',
                      color: 'var(--color-on-accent)',
                    }}
                  >
                    Bắt đầu 60 giây
                  </button>
                </div>
              ) : (
                (() => {
                  const item = speedPool.items[idx % speedPool.items.length];
                  return (
                    <div className="space-y-4">
                      <div className="text-center py-2">
                        <div
                          className="text-3xl font-bold"
                          style={{ fontFamily: 'var(--font-display)', color: 'var(--color-text)' }}
                        >
                          {item.term}
                        </div>
                        {item.ipaUs && (
                          <div className="text-xs mt-1" style={{ fontFamily: 'var(--font-ipa)', color: 'var(--color-text-dim)' }}>
                            {item.ipaUs}
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {item.choices.map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => handleSpeedAnswer(ch)}
                            className="min-h-[52px] px-4 py-3 rounded-[var(--radius-md)] border text-sm font-semibold text-left cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-surface-2)',
                              borderColor: 'var(--color-border)',
                              color: 'var(--color-text)',
                            }}
                          >
                            {ch}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()
              )}
            </section>
          )}

          {/* 3. GHÉP CỤM TỪ */}
          {mode === 'collocation' && (
            <section
              className="rounded-[var(--radius-lg)] border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
              }}
            >
              {collItems.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  Chưa có từ đang học nào kèm cụm từ. Tra thêm từ học thuật để luyện ghép cụm nha.
                </p>
              ) : (
                (() => {
                  const item = collItems[idx] ?? collItems[0];
                  return (
                    <>
                      <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                        Câu {idx + 1} / {collItems.length} · Từ gốc: {item.term} ({item.meaningVi})
                      </div>
                      <p className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                        {item.promptSentence}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {item.choices.map((ch) => {
                          const isPicked = selectedChoice === ch;
                          const isRight = ch.toLowerCase() === item.answerLead.toLowerCase();
                          return (
                            <button
                              key={ch}
                              type="button"
                              disabled={selectedChoice !== null}
                              onClick={() => handleCollocationAnswer(ch)}
                              className="min-h-[48px] px-4 py-2.5 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer"
                              style={{
                                backgroundColor: 'var(--color-surface-2)',
                                borderColor:
                                  selectedChoice !== null && isRight
                                    ? 'var(--color-correct)'
                                    : isPicked
                                    ? 'var(--color-wrong)'
                                    : 'var(--color-border)',
                                color: 'var(--color-text)',
                              }}
                            >
                              {ch}
                            </button>
                          );
                        })}
                      </div>
                      {selectedChoice !== null && (
                        <div
                          className="rounded-[var(--radius-md)] border p-3.5 space-y-1.5 text-xs"
                          style={{
                            backgroundColor: 'var(--color-surface-2)',
                            borderColor: 'var(--color-writing)',
                          }}
                        >
                          <p className="font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                            Cụm chuẩn: {item.fullCollocation}
                          </p>
                          <p style={{ color: 'var(--color-text-dim)' }}>{item.trapWarningVi}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChoice(null);
                              if (idx + 1 >= collItems.length) setDone(true);
                              else setIdx((i) => i + 1);
                            }}
                            className="mt-2 min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-vocab)',
                              color: 'var(--color-on-accent)',
                            }}
                          >
                            {idx + 1 >= collItems.length ? 'Xem kết quả' : 'Câu tiếp theo'}
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()
              )}
            </section>
          )}

          {/* 4. ĐẤU CẶP GẦN NGHĨA */}
          {mode === 'contrastive' && (
            <section
              className="rounded-[var(--radius-lg)] border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
              }}
            >
              {contrastItems.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  Cần từ đạt độ bền ≥ {GYM_MATURITY_STABILITY_DAYS} ngày kèm cặp dễ nhầm mới mở Đấu cặp gần nghĩa để tránh nhiễu trí nhớ.
                </p>
              ) : (
                (() => {
                  const item = contrastItems[idx] ?? contrastItems[0];
                  return (
                    <>
                      <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                        Cặp {idx + 1} / {contrastItems.length}
                      </div>
                      <p className="text-base sm:text-lg font-semibold leading-relaxed" style={{ color: 'var(--color-text)' }}>
                        {item.promptSentence}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {item.choices.map((ch) => {
                          const isRight = ch.toLowerCase() === item.targetTerm.toLowerCase();
                          const isPicked = selectedChoice === ch;
                          return (
                            <button
                              key={ch}
                              type="button"
                              disabled={selectedChoice !== null}
                              onClick={() => void handleContrastiveAnswer(ch)}
                              className="min-h-[52px] px-4 py-3 rounded-[var(--radius-md)] border text-base font-bold cursor-pointer"
                              style={{
                                backgroundColor: 'var(--color-surface-2)',
                                borderColor:
                                  selectedChoice !== null && isRight
                                    ? 'var(--color-correct)'
                                    : isPicked
                                    ? 'var(--color-wrong)'
                                    : 'var(--color-border)',
                                color: 'var(--color-text)',
                              }}
                            >
                              {ch}
                            </button>
                          );
                        })}
                      </div>
                      {selectedChoice !== null && (
                        <div className="space-y-2 pt-1">
                          <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
                            {item.explanationVi}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChoice(null);
                              if (idx + 1 >= contrastItems.length) setDone(true);
                              else setIdx((i) => i + 1);
                            }}
                            className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-vocab)',
                              color: 'var(--color-on-accent)',
                            }}
                          >
                            {idx + 1 >= contrastItems.length ? 'Hoàn thành' : 'Cặp tiếp theo'}
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()
              )}
            </section>
          )}

          {/* 5. BIẾN HÌNH HỌ TỪ */}
          {mode === 'word_family' && (
            <section
              className="rounded-[var(--radius-lg)] border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
              }}
            >
              {familyItems.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  Chưa có từ đang học nào có từ 2 dạng họ từ trở lên.
                </p>
              ) : (
                (() => {
                  const item = familyItems[idx] ?? familyItems[0];
                  return (
                    <>
                      <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                        Câu {idx + 1} / {familyItems.length}
                      </div>
                      <p className="text-base sm:text-lg font-semibold leading-relaxed" style={{ color: 'var(--color-text)' }}>
                        {item.promptSentence}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {item.choices.map((ch) => {
                          const isRight = ch.toLowerCase() === item.targetForm.toLowerCase();
                          const isPicked = selectedChoice === ch;
                          return (
                            <button
                              key={ch}
                              type="button"
                              disabled={selectedChoice !== null}
                              onClick={() => void handleWordFamilyAnswer(ch)}
                              className="min-h-[48px] px-3 py-2.5 rounded-[var(--radius-md)] border text-sm font-bold cursor-pointer"
                              style={{
                                backgroundColor: 'var(--color-surface-2)',
                                borderColor:
                                  selectedChoice !== null && isRight
                                    ? 'var(--color-correct)'
                                    : isPicked
                                    ? 'var(--color-wrong)'
                                    : 'var(--color-border)',
                                color: 'var(--color-text)',
                              }}
                            >
                              {ch}
                            </button>
                          );
                        })}
                      </div>
                      {selectedChoice !== null && (
                        <div
                          className="rounded-[var(--radius-md)] border p-3.5 space-y-2 text-xs"
                          style={{
                            backgroundColor: 'var(--color-surface-2)',
                            borderColor: 'var(--color-border)',
                          }}
                        >
                          <p className="font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                            Đáp án: {item.targetForm} ({item.targetPos})
                          </p>
                          {item.etymologyVi && (
                            <p style={{ color: 'var(--color-vocab)' }}>Gốc từ: {item.etymologyVi}</p>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChoice(null);
                              if (idx + 1 >= familyItems.length) setDone(true);
                              else setIdx((i) => i + 1);
                            }}
                            className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-vocab)',
                              color: 'var(--color-on-accent)',
                            }}
                          >
                            {idx + 1 >= familyItems.length ? 'Hoàn thành' : 'Câu tiếp theo'}
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()
              )}
            </section>
          )}

          {/* 6. GHÉP TỪ VIẾT ĐOẠN (STORY WEAVER) */}
          {mode === 'story_weaver' && (
            <section
              className="rounded-[var(--radius-lg)] border p-4 sm:p-5 space-y-4"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
              }}
            >
              {storyPool.length < 3 ? (
                <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  Cần ít nhất 3 từ đã nhớ đúng ≥ {STORY_WEAVER_MIN_RECALLS} lần ở bậc nhận diện mới mở Ghép từ viết đoạn nha.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                      Chọn 3–5 từ mục tiêu ({selectedStoryIds.length}/5 đã chọn):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {storyPool.slice(0, 12).map(({ record }) => {
                        const selected = selectedStoryIds.includes(record.id);
                        const matched = storyEval.matchedIds.includes(record.id);
                        return (
                          <button
                            key={record.id}
                            type="button"
                            onClick={() => {
                              setSelectedStoryIds((prev) => {
                                if (prev.includes(record.id)) {
                                  return prev.length > 3 ? prev.filter((id) => id !== record.id) : prev;
                                }
                                if (prev.length >= 5) return prev;
                                return [...prev, record.id];
                              });
                            }}
                            className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-pill)] border text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                            style={{
                              backgroundColor: matched
                                ? 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface-2))'
                                : selected
                                ? 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface-2))'
                                : 'var(--color-surface-2)',
                              borderColor: matched
                                ? 'var(--color-correct)'
                                : selected
                                ? 'var(--color-vocab)'
                                : 'var(--color-border)',
                              color: 'var(--color-text)',
                            }}
                          >
                            {matched && <Check className="w-3.5 h-3.5" style={{ color: 'var(--color-correct)' }} />}
                            <span>{record.term}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <textarea
                    rows={6}
                    value={storyText}
                    onChange={(e) => setStoryText(e.target.value)}
                    data-testid="story-weaver-textarea"
                    placeholder="Viết một đoạn ngắn 40–80 từ tiếng Anh có dùng tự nhiên các từ đã chọn ở trên..."
                    className="w-full px-3.5 py-3 rounded-[var(--radius-md)] border text-base leading-relaxed resize-y"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span style={{ color: storyEval.inIdealLengthRange ? 'var(--color-correct)' : 'var(--color-text-dim)' }}>
                      {storyEval.lengthFeedbackVi}
                    </span>
                    <span
                      className="font-bold tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-vocab)' }}
                    >
                      Đã dùng {storyEval.matchedIds.length}/{selectedStoryRecords.length} từ
                    </span>
                  </div>

                  {/* Soi lỗi bề mặt tại chỗ (`surfaceLint.ts`) */}
                  {storyEval.lintReport.issues.length > 0 && (
                    <div
                      className="rounded-[var(--radius-md)] border p-3 space-y-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: 'var(--color-writing)',
                      }}
                    >
                      <div className="font-bold" style={{ color: 'var(--color-text)' }}>
                        Soi lỗi bề mặt ({storyEval.lintReport.issues.length}):
                      </div>
                      {storyEval.lintReport.issues.slice(0, 4).map((iss, i) => (
                        <div key={`${iss.start}-${i}`} className="flex items-center justify-between gap-2">
                          <span style={{ color: 'var(--color-text-dim)' }}>
                            <span className="line-through">{iss.found}</span> →{' '}
                            <strong style={{ color: 'var(--color-correct)' }}>{iss.suggestion}</strong> ({iss.messageVi})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setStoryText((prev) => prev.slice(0, iss.start) + iss.suggestion + prev.slice(iss.end))
                            }
                            className="min-h-[44px] min-w-[44px] px-3 rounded-[var(--radius-sm)] border font-semibold shrink-0 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-surface)',
                              borderColor: 'var(--color-border)',
                              color: 'var(--color-text)',
                            }}
                          >
                            Sửa
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={storySubmitted || storyEval.matchedIds.length === 0}
                      onClick={() => void handleSubmitStory()}
                      data-testid="story-weaver-submit"
                      className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--color-vocab)',
                        color: 'var(--color-on-accent)',
                      }}
                    >
                      {storySubmitted ? 'Đã lưu đoạn viết' : 'Hoàn thành đoạn viết'}
                    </button>
                    <button
                      type="button"
                      disabled={!storyText.trim()}
                      onClick={() => void handleCopyStoryPacket()}
                      data-testid="story-weaver-copy-packet"
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      {storyCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{storyCopied ? 'Đã chép gói góp ý' : 'Chép gói nhờ góp ý'}</span>
                    </button>
                  </div>

                  {storyXpNotice && (
                    <p className="text-xs font-semibold" style={{ color: 'var(--color-correct)' }}>
                      {storyXpNotice}
                    </p>
                  )}
                </>
              )}
            </section>
          )}
        </main>
      )}
    </div>
  );
};

export default VocabGymScreen;
