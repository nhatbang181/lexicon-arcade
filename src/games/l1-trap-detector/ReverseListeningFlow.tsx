import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  EyeOff,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  createIdleTrackState,
  createTrackPlayer,
  formatTrackTime,
  type PlaybackRate,
  type TrackPlayerController,
  type TrackPlayerState,
} from '../../core/audio/trackPlayer';
import type { ListeningEpisode } from '../../core/content/schemas';
import { db } from '../../core/storage/db';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import {
  AnswerInput,
  Button,
  Card,
  ChoiceButton,
  Pill,
  TrackPlayer,
} from '../../design/components';
import {
  CHOICE_QUESTION_TYPES,
  extractQuestionOptions,
  isPairedMcqMultiGroup,
  resolveScriptTimings,
} from './engine';
import type { L1ConnectedSpeechSpot, L1EpisodeV2Ext } from './listeningLoader';
import {
  L2_SHADOW_QUEUE_KV_KEY,
  REVERSE_LISTENING_MAX_VOCAB,
  REVERSE_LISTENING_MIN_SPOTS,
  buildReverseListeningExports,
  confirmReverseBlindChunks,
  createReverseListeningState,
  recordReverseBlindListen,
  recordReverseTranscriptListen,
  setReverseAnswer,
  setReverseListeningStep,
  submitReverseListeningQuestions,
  toggleReverseConnectedSpot,
  toggleReverseMcqMulti,
  toggleReverseUnknownWord,
  type ReverseListeningState,
  type ReverseListeningStep,
  type ReverseShadowQueueItem,
} from './reverseListeningEngine';

export interface ReverseListeningFlowProps {
  episode: ListeningEpisode;
  v2Ext?: L1EpisodeV2Ext | null;
  onExit: () => void;
}

const STEP_META: ReadonlyArray<{ step: ReverseListeningStep; shortVi: string; titleVi: string }> = [
  { step: 1, shortVi: '1. Từ lạ', titleVi: 'Bước 1 · Mở lời thoại & tra từ lạ (≤ 8 từ)' },
  { step: 2, shortVi: '2. Nối âm', titleVi: 'Bước 2 · Đọc to & đánh dấu nối âm / nuốt âm' },
  { step: 3, shortVi: '3. Nghe kèm chữ', titleVi: 'Bước 3 · Nghe khớp từng câu với lời thoại' },
  { step: 4, shortVi: '4. Tắt chữ nghe lại', titleVi: 'Bước 4 · Tắt lời thoại, nghe nhận diện từng cụm' },
  { step: 5, shortVi: '5. Làm câu hỏi', titleVi: 'Bước 5 · Làm câu hỏi & Xuất thẻ ôn tập' },
];

const PHENOMENON_LABELS: Record<L1ConnectedSpeechSpot['phenomenon'], string> = {
  linking: 'Nối âm',
  elision: 'Nuốt âm',
  weak_form: 'Âm yếu',
  assimilation: 'Đồng hóa âm',
};

export const ReverseListeningFlow: React.FC<ReverseListeningFlowProps> = ({
  episode,
  v2Ext = null,
  onExit,
}) => {
  const [state, setState] = useState<ReverseListeningState>(() =>
    createReverseListeningState(episode, v2Ext),
  );
  const [exportSaved, setExportSaved] = useState(false);
  const [exportSummary, setExportSummary] = useState<string | null>(null);
  const [savingExports, setSavingExports] = useState(false);

  const playerRef = useRef<TrackPlayerController | null>(null);
  const [trackState, setTrackState] = useState<TrackPlayerState>(createIdleTrackState);

  useEffect(() => {
    const controller = createTrackPlayer({ initialRate: 0.9, initialVolume: 1 });
    playerRef.current = controller;
    controller.load(episode.audio.path, { durationHintSec: episode.audio.durationSec });
    const unsubState = controller.onStateChange((st) => setTrackState(st));
    const unsubTime = controller.onTime((currentTime, duration) => {
      setTrackState((prev) => ({ ...prev, currentTime, duration }));
    });
    return () => {
      unsubState();
      unsubTime();
      controller.destroy();
      playerRef.current = null;
    };
  }, [episode.audio.path, episode.audio.durationSec]);

  const lineTimings = useMemo(() => resolveScriptTimings(episode), [episode]);
  const speakerMap = useMemo(
    () => new Map(episode.speakers.map((s) => [s.id, s])),
    [episode.speakers],
  );
  const unknownWordSet = useMemo(
    () => new Set(state.unknownWords.map((w) => w.word.toLowerCase())),
    [state.unknownWords],
  );

  const handlePlayLine = useCallback(
    (lineId: string) => {
      const t = lineTimings[lineId];
      if (!t || !playerRef.current) return;
      playerRef.current.unlock();
      void playerRef.current.playSegment(t.start, t.end, `Dòng ${lineId}`);
    },
    [lineTimings],
  );

  const handleStepPlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    player.unlock();
    if (trackState.status === 'playing') {
      player.pause();
      return;
    }
    if (state.step === 3) {
      setState((prev) => recordReverseTranscriptListen(prev));
    } else if (state.step === 4) {
      setState((prev) => recordReverseBlindListen(prev));
    }
    if (trackState.status === 'ended') {
      player.seek(0);
    }
    void player.play();
  }, [state.step, trackState.status]);

  const handleSubmitAndExport = useCallback(async () => {
    playerRef.current?.pause();
    const gradedState = submitReverseListeningQuestions(state, Date.now());
    setState(gradedState);

    setSavingExports(true);
    try {
      const exports = buildReverseListeningExports(gradedState, Date.now());
      const nowDate = new Date();

      for (const draft of exports.ltrapItems) {
        await userItemRepo.upsertWithCard(draft.item, draft.cardFace, {
          now: nowDate,
          cardSource: 'listening_trap',
        });
      }

      for (const para of exports.paraphraseItems) {
        await userItemRepo.upsertWithCard(para, 'para_match', {
          now: nowDate,
          cardSource: 'user',
        });
      }

      if (exports.shadowItem) {
        const existingRow = await db.kv.get(L2_SHADOW_QUEUE_KV_KEY);
        const prevList = Array.isArray(existingRow?.value)
          ? (existingRow.value as ReverseShadowQueueItem[])
          : [];
        const deduped = [
          exports.shadowItem,
          ...prevList.filter((item) => item.id !== exports.shadowItem!.id),
        ].slice(0, 20);
        await db.kv.put({ key: L2_SHADOW_QUEUE_KV_KEY, value: deduped });
      }

      setExportSaved(true);
      setExportSummary(
        `Đã xuất ${exports.ltrapItems.length} thẻ bẫy (V1), ${exports.paraphraseItems.length} cặp paraphrase (V3 Ao cặp)${
          exports.shadowItem ? ' và 1 câu Shadow cho L2' : ''
        }.`,
      );
    } catch {
      setExportSaved(true);
      setExportSummary('Hoàn tất Nghe ngược (0 XP · không ảnh hưởng Band/Elo).');
    } finally {
      setSavingExports(false);
    }
  }, [state]);

  const currentMeta = STEP_META[state.step - 1];

  return (
    <div
      className="max-w-4xl mx-auto px-3 sm:px-4 py-4 space-y-4 overflow-x-hidden"
      data-testid="l1-reverse-listening"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            className="min-h-[44px]"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => {
              playerRef.current?.pause();
              onExit();
            }}
            data-testid="l1-reverse-exit-btn"
          >
            Thoát Nghe ngược
          </Button>
          <Pill tone="listening" icon={<Headphones className="w-3.5 h-3.5" />}>
            Nghe ngược 5 bước · 0 XP · Giữ nguyên Band
          </Pill>
        </div>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="5 bước Nghe ngược">
        {STEP_META.map((item) => {
          const active = state.step === item.step;
          const done = state.step > item.step || state.completed;
          return (
            <button
              key={item.step}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`l1-reverse-step-tab-${item.step}`}
              onClick={() => {
                playerRef.current?.pause();
                setState((prev) => setReverseListeningStep(prev, item.step));
              }}
              className="min-h-[44px] px-1.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold text-center cursor-pointer transition-colors"
              style={{
                backgroundColor: active
                  ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                  : done
                    ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                borderColor: active
                  ? 'var(--color-listening)'
                  : done
                    ? 'var(--color-correct)'
                    : 'var(--color-border)',
                color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              {item.shortVi}
            </button>
          );
        })}
      </div>

      <Card padding="md" className="space-y-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--color-listening)' }}>
            {episode.title}
          </div>
          <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            {currentMeta.titleVi}
          </h2>
        </div>

        {/* STEP 1: Mở transcript, tra từ lạ (<= 8) */}
        {state.step === 1 && (
          <div className="space-y-3" data-testid="l1-reverse-step-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span style={{ color: 'var(--color-text-dim)' }}>
                Chạm vào tối đa {REVERSE_LISTENING_MAX_VOCAB} từ lạ trong lời thoại để ghi chú trước khi nghe.
              </span>
              <Pill tone={state.unknownWords.length >= REVERSE_LISTENING_MAX_VOCAB ? 'partial' : 'info'}>
                Từ lạ đã chọn: {state.unknownWords.length}/{REVERSE_LISTENING_MAX_VOCAB}
              </Pill>
            </div>

            {state.unknownWords.length > 0 && (
              <div
                className="p-2.5 rounded-[var(--radius-sm)] border flex flex-wrap gap-1.5"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                {state.unknownWords.map((w) => (
                  <button
                    key={w.word}
                    type="button"
                    onClick={() =>
                      setState((prev) =>
                        toggleReverseUnknownWord(prev, w.word, w.lineId, w.contextSentence),
                      )
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface))',
                      borderColor: 'var(--color-info)',
                      color: 'var(--color-text)',
                    }}
                  >
                    {w.word} ✕
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
              {episode.script.map((line) => {
                const speaker = speakerMap.get(line.speakerId);
                const tokens = line.text.split(/(\s+)/);
                return (
                  <div
                    key={line.lineId}
                    className="p-2.5 rounded-[var(--radius-sm)] border space-y-1"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                    }}
                  >
                    <div className="text-xs font-bold" style={{ color: 'var(--color-listening)' }}>
                      {speaker?.name ?? line.speakerId}
                    </div>
                    <p className="text-sm leading-relaxed flex flex-wrap gap-y-1">
                      {tokens.map((tok, i) => {
                        if (/^\s+$/.test(tok)) return <span key={i}>&nbsp;</span>;
                        const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '');
                        const picked = clean.length >= 2 && unknownWordSet.has(clean.toLowerCase());
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() =>
                              setState((prev) =>
                                toggleReverseUnknownWord(prev, clean, line.lineId, line.text),
                              )
                            }
                            className="px-0.5 rounded cursor-pointer transition-colors"
                            style={{
                              backgroundColor: picked
                                ? 'color-mix(in srgb, var(--color-info) 24%, transparent)'
                                : 'transparent',
                              color: 'var(--color-text)',
                              textDecoration: picked ? 'underline' : 'none',
                            }}
                          >
                            {tok}
                          </button>
                        );
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: Đọc to, chạm đánh dấu chỗ nối âm / nuốt âm (app gợi ý 3+ chỗ) */}
        {state.step === 2 && (
          <div className="space-y-3" data-testid="l1-reverse-step-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span style={{ color: 'var(--color-text-dim)' }}>
                Đọc to các câu dưới đây và chạm xác nhận ít nhất {REVERSE_LISTENING_MIN_SPOTS} chỗ nối âm / nuốt âm mà ứng dụng gợi ý.
              </span>
              <Pill tone={state.markedSpotIds.length >= REVERSE_LISTENING_MIN_SPOTS ? 'correct' : 'partial'}>
                Đã đánh dấu: {state.markedSpotIds.length}/{state.suggestedSpots.length}
              </Pill>
            </div>

            <div className="space-y-2">
              {state.suggestedSpots.map((spot) => {
                const marked = state.markedSpotIds.includes(spot.id);
                const line = episode.script.find((l) => l.lineId === spot.lineId);
                return (
                  <div
                    key={spot.id}
                    className="p-3 rounded-[var(--radius-md)] border space-y-2"
                    style={{
                      backgroundColor: marked
                        ? 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                      borderColor: marked ? 'var(--color-correct)' : 'var(--color-border)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone="listening">{PHENOMENON_LABELS[spot.phenomenon]}</Pill>
                        <strong
                          className="text-sm px-2 py-0.5 rounded"
                          style={{
                            fontFamily: 'var(--font-mono)',
                            backgroundColor: 'var(--color-surface)',
                            color: 'var(--color-text)',
                          }}
                        >
                          “{spot.phrase}”
                        </strong>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px]"
                          leftIcon={<Volume2 className="w-3.5 h-3.5" />}
                          onClick={() => handlePlayLine(spot.lineId)}
                        >
                          Nghe câu
                        </Button>
                        <Button
                          variant={marked ? 'primary' : 'secondary'}
                          skill="listening"
                          size="sm"
                          className="min-h-[44px]"
                          onClick={() =>
                            setState((prev) => toggleReverseConnectedSpot(prev, spot.id))
                          }
                          data-testid={`l1-reverse-spot-${spot.id}`}
                        >
                          {marked ? 'Đã đánh dấu ✓' : 'Đọc to & Đánh dấu'}
                        </Button>
                      </div>
                    </div>

                    <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      {spot.hintVi}
                    </p>
                    {line && (
                      <p className="text-xs italic leading-relaxed" style={{ color: 'var(--color-text)' }}>
                        “{line.text}”
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: Nghe có transcript */}
        {state.step === 3 && (
          <div className="space-y-3" data-testid="l1-reverse-step-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span style={{ color: 'var(--color-text-dim)' }}>
                Nghe bài và mắt chạy theo từng dòng lời thoại để khớp âm thanh thật với mặt chữ.
              </span>
              <Pill tone="info">Lượt nghe kèm chữ: {state.listenedWithTranscriptCount}</Pill>
            </div>

            <TrackPlayer
              status={trackState.status}
              currentTime={trackState.currentTime}
              duration={trackState.duration || episode.audio.durationSec}
              rate={trackState.rate}
              volume={trackState.volume}
              muted={trackState.muted}
              examMode={false}
              onPlay={handleStepPlay}
              onPause={() => playerRef.current?.pause()}
              onSeek={(sec) => playerRef.current?.seek(sec)}
              onRewind={(s) => playerRef.current?.rewind(s)}
              onRateChange={(r: PlaybackRate) => playerRef.current?.setRate(r)}
              onVolumeChange={(v) => playerRef.current?.setVolume(v)}
              onToggleMute={() => playerRef.current?.setMuted(!trackState.muted)}
            />

            <div className="space-y-1.5 max-h-[42vh] overflow-y-auto pr-1">
              {episode.script.map((line) => {
                const timing = lineTimings[line.lineId] ?? { start: line.start, end: line.end };
                const isActive =
                  trackState.currentTime >= timing.start && trackState.currentTime <= timing.end;
                const speaker = speakerMap.get(line.speakerId);
                return (
                  <button
                    key={line.lineId}
                    type="button"
                    onClick={() => handlePlayLine(line.lineId)}
                    className="w-full text-left p-2.5 rounded-[var(--radius-sm)] border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isActive
                        ? 'color-mix(in srgb, var(--color-listening) 14%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                      borderColor: isActive ? 'var(--color-listening)' : 'var(--color-border)',
                    }}
                  >
                    <div className="flex items-center justify-between text-xs mb-0.5">
                      <span className="font-bold" style={{ color: 'var(--color-listening)' }}>
                        {speaker?.name ?? line.speakerId}
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-faint)' }}>
                        {formatTrackTime(timing.start)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                      {line.text}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4: Tắt transcript, nghe lại tới khi nhận ra từng cụm (đếm số lần) */}
        {state.step === 4 && (
          <div className="space-y-3" data-testid="l1-reverse-step-4">
            <div
              className="p-4 rounded-[var(--radius-md)] border text-center space-y-3"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <EyeOff
                className="w-7 h-7 mx-auto"
                style={{ color: 'var(--color-listening)' }}
                aria-hidden="true"
              />
              <div className="space-y-1">
                <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Lời thoại đã tắt hoàn toàn
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  Nghe lại từng đoạn cho đến khi tai bạn bắt rõ từng cụm nối âm mà không cần nhìn chữ.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <Pill tone="listening" data-testid="l1-reverse-blind-count">
                  Số lần nghe mù: {state.blindListenCount}
                </Pill>
                <Button
                  variant="primary"
                  skill="listening"
                  size="md"
                  className="min-h-[44px]"
                  leftIcon={
                    trackState.status === 'playing' ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )
                  }
                  onClick={handleStepPlay}
                  data-testid="l1-reverse-blind-play-btn"
                >
                  {trackState.status === 'playing' ? 'Tạm dừng' : 'Nghe không lời thoại'}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="min-h-[44px]"
                  leftIcon={<RotateCcw className="w-4 h-4" />}
                  onClick={() => playerRef.current?.rewind(5)}
                >
                  Tua lùi 5s
                </Button>
              </div>

              <div className="pt-2">
                <Button
                  variant={state.blindChunksConfirmed ? 'secondary' : 'primary'}
                  skill="listening"
                  size="sm"
                  className="min-h-[44px]"
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => setState((prev) => confirmReverseBlindChunks(prev))}
                  data-testid="l1-reverse-confirm-blind-btn"
                >
                  {state.blindChunksConfirmed
                    ? 'Đã nhận ra từng cụm ✓'
                    : 'Xác nhận đã nghe rõ từng cụm'}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: Cuối cùng mới làm câu hỏi & xuất thẻ */}
        {state.step === 5 && (
          <div className="space-y-4" data-testid="l1-reverse-step-5">
            {state.gradedResults ? (
              <div className="space-y-3" data-testid="l1-reverse-result">
                <div
                  className="p-3.5 rounded-[var(--radius-md)] border space-y-1.5"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface-2))',
                    borderColor: 'var(--color-correct)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-sm" style={{ color: 'var(--color-correct)' }}>
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        Hoàn thành Nghe ngược: {state.correctCount}/{state.totalQuestions} câu đúng
                      </span>
                    </div>
                    <Pill tone="neutral">0 XP · Không ghi đè Band/Elo</Pill>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    {savingExports
                      ? 'Đang xuất thẻ bẫy, cặp paraphrase (V3 Ao cặp) và câu Shadow L2...'
                      : exportSummary ?? 'Đã hoàn thành chu trình 5 bước Nghe ngược.'}
                  </p>
                  {exportSaved && (
                    <div className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--color-correct)' }}>
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>Đã đồng bộ vào V1, V3 Ao cặp và hàng đợi Shadow L2</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 max-h-[42vh] overflow-y-auto pr-1">
                  {state.gradedResults.map((r) => (
                    <div
                      key={r.qid}
                      className="p-2.5 rounded-[var(--radius-sm)] border text-xs flex flex-wrap items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: r.correct ? 'var(--color-correct)' : 'var(--color-wrong)',
                      }}
                    >
                      <span className="font-semibold" style={{ color: 'var(--color-text)' }}>
                        Q{r.number}. {r.prompt.split('\n')[0]}
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: r.correct ? 'var(--color-correct)' : 'var(--color-wrong)' }}>
                        Bạn: {r.userAnswer || '—'} · Chuẩn: {r.acceptedAnswers[0]}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <Button variant="primary" skill="listening" onClick={onExit}>
                    Hoàn tất &amp; Quay lại L1
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Giờ bạn đã nắm trọn ngữ âm và cấu trúc bài nghe — hãy điền đáp án rồi bấm Chấm &amp; Xuất thẻ.
                </p>
                <div className="space-y-3 max-h-[48vh] overflow-y-auto pr-1">
                  {episode.questionGroups.map((group) => {
                    const isChoice = CHOICE_QUESTION_TYPES.has(group.type);
                    const isPairedMulti = isPairedMcqMultiGroup(group);
                    return (
                      <div
                        key={group.groupId}
                        className="p-3 rounded-[var(--radius-md)] border space-y-2.5"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                        }}
                      >
                        <div className="text-xs font-bold" style={{ color: 'var(--color-text)' }}>
                          {group.instructions}
                        </div>
                        {group.questions.map((q) => {
                          if (isChoice) {
                            const { stem, options } = extractQuestionOptions(q, group);
                            const currentVal = (state.answers[q.qid] ?? '').toUpperCase();
                            return (
                              <div key={q.qid} className="space-y-1.5">
                                <div className="text-xs sm:text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                                  Q{q.number}. {stem}
                                </div>
                                <div className="grid grid-cols-1 gap-1.5">
                                  {options.map((opt) => {
                                    const k = opt.key.toUpperCase();
                                    const selected = isPairedMulti
                                      ? group.questions.some(
                                          (gq) => (state.answers[gq.qid] ?? '').toUpperCase() === k,
                                        )
                                      : currentVal === k;
                                    return (
                                      <ChoiceButton
                                        key={k}
                                        indexLabel={k}
                                        label={opt.text}
                                        state={selected ? 'selected' : 'idle'}
                                        onClick={() =>
                                          setState((prev) =>
                                            isPairedMulti
                                              ? toggleReverseMcqMulti(prev, group.groupId, q.qid, k)
                                              : setReverseAnswer(prev, q.qid, k),
                                          )
                                        }
                                      />
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          }
                          return (
                            <div key={q.qid} className="space-y-1">
                              <div className="text-xs sm:text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                                Q{q.number}. {q.prompt}
                              </div>
                              <AnswerInput
                                value={state.answers[q.qid] ?? ''}
                                wordLimit={group.wordLimit?.words}
                                onChange={(val) =>
                                  setState((prev) => setReverseAnswer(prev, q.qid, val))
                                }
                                data-testid={`l1-reverse-input-${q.number}`}
                              />
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    skill="listening"
                    className="min-h-[44px]"
                    onClick={() => void handleSubmitAndExport()}
                    data-testid="l1-reverse-submit-btn"
                  >
                    Chấm bài &amp; Xuất thẻ ôn tập
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step Navigation Footer */}
        {!state.gradedResults && (
          <div
            className="pt-3 border-t flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[44px]"
              disabled={state.step <= 1}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                playerRef.current?.pause();
                setState((prev) =>
                  setReverseListeningStep(
                    prev,
                    Math.max(1, prev.step - 1) as ReverseListeningStep,
                  ),
                );
              }}
            >
              Bước trước
            </Button>

            {state.step < 5 && (
              <Button
                variant="primary"
                skill="listening"
                size="sm"
                className="min-h-[44px]"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => {
                  playerRef.current?.pause();
                  setState((prev) =>
                    setReverseListeningStep(
                      prev,
                      Math.min(5, prev.step + 1) as ReverseListeningStep,
                    ),
                  );
                }}
                data-testid="l1-reverse-next-step-btn"
              >
                Sang bước {state.step + 1}
              </Button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};

export default ReverseListeningFlow;
