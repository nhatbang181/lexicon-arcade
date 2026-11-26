import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  CheckCircle2,
  EyeOff,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  EXPORT_AUDIO_MIME_CANDIDATES,
  createAudioRecorder,
  isAudioRecordingSupported,
  stopMediaStream,
  type AudioRecorder,
  type MediaStreamLike,
} from '../../core/speech';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import { Button, Card, Pill } from '../../design/components';
import { HarvestSheet, type HarvestCandidate } from '../_shared/HarvestSheet';
import { ShadowPlayer } from '../_shared/shadow';
import {
  advanceReverseSpeakingStep,
  awardS1MasteryXp,
  buildReverseSpeakingLessons,
  createReverseSpeakingState,
  evaluateReverseSpeakingAnswer,
  toggleReverseChunkSelection,
  type ReverseSpeakingState,
  type ReverseSpeakingStep,
} from './engine';
import { resolveSpeakingAudioUrl, type SpeakingContentBundle } from './speakingLoader';

export interface ReverseSpeakingFlowProps {
  content: SpeakingContentBundle;
  onExitReverse: () => void;
}

const STEP_META: ReadonlyArray<{ step: ReverseSpeakingStep; label: string }> = [
  { step: 'listen_model', label: '1. Nghe/Đọc mẫu B8' },
  { step: 'harvest_3_chunks', label: '2. Lọc 3 cụm + khung ý' },
  { step: 'speak_personal', label: '3. Ẩn mẫu · Kể thật' },
  { step: 'transfer_new_question', label: '4. Câu mới · Dùng lại cụm' },
];

/**
 * `Ngược-S · Học từ mẫu` & Phrase Harvest (`20-DANH-MUC-GAME.md` §3.19):
 * 1. Nghe/đọc câu trả lời mẫu Band 8 (văn nói) + tuỳ chọn nhại nhịp `ShadowPlayer`
 * 2. Lọc 3 cụm C1 + chọn cách triển khai ý
 * 3. Ẩn mẫu → trả lời bằng trải nghiệm thật có dùng 3 cụm (kiểm tra overlap ≥ 60%) → ghi âm & nghe lại
 * 4. Câu hỏi khác dùng lại 3 cụm → Phrase Harvest lưu cụm đắt giá vào V1 (`userItemRepo` + `cardRepo`)
 */
export const ReverseSpeakingFlow: React.FC<ReverseSpeakingFlowProps> = ({
  content,
  onExitReverse,
}) => {
  const lessons = useMemo(
    () => buildReverseSpeakingLessons(content.part2Cards, content.phrases, content.part3Sets),
    [content.part2Cards, content.phrases, content.part3Sets],
  );

  const [lessonIdx, setLessonIdx] = useState(0);
  const currentLesson = lessons[lessonIdx] ?? lessons[0];
  const [state, setState] = useState<ReverseSpeakingState>(() =>
    createReverseSpeakingState(currentLesson),
  );

  // Sync when switching lessons
  useEffect(() => {
    if (currentLesson) {
      setState(createReverseSpeakingState(currentLesson));
      setPersonalAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setTransferAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    }
  }, [currentLesson?.id]);

  // Lightweight local recording for Step 3 & Step 4 (Zero-AI, clean cleanup)
  const [isRecording, setIsRecording] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [personalAudioUrl, setPersonalAudioUrl] = useState<string | null>(null);
  const [transferAudioUrl, setTransferAudioUrl] = useState<string | null>(null);
  const [harvestOpen, setHarvestOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const streamRef = useRef<MediaStreamLike | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);

  const stopRecordingHardware = useCallback(() => {
    if (recorderRef.current) {
      try {
        recorderRef.current.cancel();
      } catch {
        // ignore
      }
      recorderRef.current = null;
    }
    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }
    setIsRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      stopRecordingHardware();
      if (personalAudioUrl) URL.revokeObjectURL(personalAudioUrl);
      if (transferAudioUrl) URL.revokeObjectURL(transferAudioUrl);
    };
  }, [stopRecordingHardware, personalAudioUrl, transferAudioUrl]);

  const handleToggleRecord = async (target: 'personal' | 'transfer') => {
    setMicNote(null);
    if (isRecording) {
      if (recorderRef.current) {
        try {
          const res = await recorderRef.current.stop();
          if (res.blob.size > 0 && typeof URL.createObjectURL === 'function') {
            const url = URL.createObjectURL(res.blob);
            if (target === 'personal') {
              if (personalAudioUrl) URL.revokeObjectURL(personalAudioUrl);
              setPersonalAudioUrl(url);
              setState((prev) => ({ ...prev, hasPersonalRecording: true }));
            } else {
              if (transferAudioUrl) URL.revokeObjectURL(transferAudioUrl);
              setTransferAudioUrl(url);
              setState((prev) => ({ ...prev, hasTransferRecording: true }));
            }
          }
        } catch {
          // ignore
        }
        recorderRef.current = null;
      }
      if (streamRef.current) {
        stopMediaStream(streamRef.current);
        streamRef.current = null;
      }
      setIsRecording(false);
      return;
    }

    if (!isAudioRecordingSupported() || !navigator.mediaDevices?.getUserMedia) {
      setMicNote('Trình duyệt không có micro — bạn vẫn có thể gõ câu trả lời tiếng Anh để kiểm tra 3 cụm.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = createAudioRecorder({
        stopStreamOnStop: false,
        preferredMimeTypes: EXPORT_AUDIO_MIME_CANDIDATES,
      });
      recorderRef.current = rec;
      await rec.start(stream);
      setIsRecording(true);
    } catch {
      setMicNote('Chưa bật được micro — hãy gõ câu trả lời tiếng Anh bên dưới để hoàn thành bước này.');
    }
  };

  const chosenChunks = useMemo(
    () =>
      state.lesson.chunkOptions.filter((c) => state.selectedChunkIds.includes(c.id)),
    [state.lesson.chunkOptions, state.selectedChunkIds],
  );

  const personalEval = useMemo(
    () =>
      evaluateReverseSpeakingAnswer(
        state.personalTranscript,
        chosenChunks,
        state.lesson.modelAnswerEn,
      ),
    [state.personalTranscript, chosenChunks, state.lesson.modelAnswerEn],
  );

  const transferEval = useMemo(
    () =>
      evaluateReverseSpeakingAnswer(
        state.transferTranscript,
        chosenChunks,
        state.lesson.modelAnswerEn,
      ),
    [state.transferTranscript, chosenChunks, state.lesson.modelAnswerEn],
  );

  const harvestCandidates: HarvestCandidate[] = useMemo(
    () =>
      chosenChunks.map((c) => ({
        id: `col:s1_rev_${c.id.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}`,
        kind: 'collocation',
        cardFace: 'col_gap',
        front: c.band6Equivalent || c.usageVi,
        back: c.phrase,
        noteVi: c.usageVi,
        contextHint: c.example,
        source: 's1_reverse_harvest',
      })),
    [chosenChunks],
  );

  const handleQuickHarvestSave = async () => {
    const saved: string[] = [];
    for (const cand of harvestCandidates) {
      const id = cand.id ?? `col:s1_rev_${Date.now().toString(36)}`;
      await userItemRepo.upsertWithCard(
        {
          id,
          kind: 'collocation',
          front: cand.front,
          back: cand.back,
          noteVi: cand.noteVi,
          source: 's1_reverse_harvest',
        },
        'col_gap',
        { cardSource: 'speaking_feedback', unlocked: true },
      );
      saved.push(id);
    }
    setState((prev) => ({ ...prev, harvestedIds: saved }));
    if (transferEval.usedCount >= 2) {
      await awardS1MasteryXp('harvested_chunk_used');
    }
    setSavedNotice(`Đã thu hoạch ${saved.length} cụm C1 vào Sổ ôn tập V1!`);
  };

  if (!currentLesson) return null;

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-5 min-w-0 max-w-full" data-testid="s1-reverse-flow">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => {
              stopRecordingHardware();
              onExitReverse();
            }}
            data-testid="s1-reverse-exit-btn"
          >
            Về S1 Thi thử
          </Button>
          <Pill tone="speaking" size="sm" icon={<Sparkles className="w-3.5 h-3.5" />}>
            Ngược-S · Học từ mẫu &amp; Phrase Harvest
          </Pill>
        </div>

        <select
          value={lessonIdx}
          onChange={(e) => {
            stopRecordingHardware();
            setLessonIdx(Number(e.target.value));
          }}
          aria-label="Chọn bài mẫu Ngược-S"
          className="rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs max-w-full"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text)',
          }}
        >
          {lessons.map((l, idx) => (
            <option key={l.id} value={idx}>
              Mẫu #{idx + 1}: {l.sourcePrompt.slice(0, 48)}…
            </option>
          ))}
        </select>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {STEP_META.map((item, idx) => {
          const stepOrder: ReverseSpeakingStep[] = [
            'listen_model',
            'harvest_3_chunks',
            'speak_personal',
            'transfer_new_question',
            'completed',
          ];
          const curIdx = stepOrder.indexOf(state.step);
          const isDone = curIdx > idx;
          const isActive = curIdx === idx;
          return (
            <div
              key={item.step}
              className="rounded-[var(--radius-sm)] border px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: isDone
                  ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))'
                  : isActive
                    ? 'color-mix(in srgb, var(--color-speaking) 14%, var(--color-surface))'
                    : 'var(--color-surface-2)',
                borderColor: isDone
                  ? 'var(--color-correct)'
                  : isActive
                    ? 'var(--color-speaking)'
                    : 'var(--color-border)',
                color: isDone
                  ? 'var(--color-correct)'
                  : isActive
                    ? 'var(--color-speaking)'
                    : 'var(--color-text-dim)',
              }}
            >
              {item.label}
            </div>
          );
        })}
      </div>

      {/* STEP 1: Listen / Read Band 8 Spoken Model + Optional Shadowing */}
      {state.step === 'listen_model' && (
        <Card padding="lg" skillAccent="speaking" className="space-y-4" data-testid="s1-reverse-step-1">
          <div className="space-y-1">
            <Pill tone="speaking" size="sm">Bước 1/4 · Nghe &amp; Đọc câu trả lời mẫu Band 8</Pill>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              {state.lesson.sourcePrompt}
            </h2>
          </div>

          <div
            className="rounded-[var(--radius-md)] border p-4 text-sm leading-relaxed"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            {state.lesson.modelAnswerEn}
          </div>

          {state.lesson.modelAudioPath && (
            <ShadowPlayer
              preset="s1-retell"
              audioUrl={resolveSpeakingAudioUrl(state.lesson.modelAudioPath)}
              referenceText={state.lesson.modelAnswerEn.slice(0, 220)}
              compact
            />
          )}

          <div className="flex justify-end">
            <Button
              variant="primary"
              skill="speaking"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => setState((prev) => advanceReverseSpeakingStep(prev))}
              data-testid="s1-reverse-next-btn"
            >
              Sang Bước 2: Lọc 3 cụm đắt giá
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2: Harvest 3 C1 Chunks + Structure Arc */}
      {state.step === 'harvest_3_chunks' && (
        <Card padding="lg" skillAccent="speaking" className="space-y-4" data-testid="s1-reverse-step-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <Pill tone="speaking" size="sm">Bước 2/4 · Lọc đúng 3 cụm C1 &amp; khung triển khai ý</Pill>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Chọn 3 cụm bạn muốn cài ngay vào câu chuyện của mình
              </h2>
            </div>
            <Pill tone={state.selectedChunkIds.length === 3 ? 'correct' : 'partial'} size="sm">
              Đã chọn {state.selectedChunkIds.length}/3 cụm
            </Pill>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {state.lesson.chunkOptions.map((chunk) => {
              const selected = state.selectedChunkIds.includes(chunk.id);
              const disabled = !selected && state.selectedChunkIds.length >= 3;
              return (
                <button
                  key={chunk.id}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    setState((prev) => toggleReverseChunkSelection(prev, chunk.id, 3))
                  }
                  data-testid={`s1-reverse-chunk-${chunk.id}`}
                  className="text-left rounded-[var(--radius-md)] border p-3 space-y-1 cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: selected
                      ? 'color-mix(in srgb, var(--color-speaking) 14%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: selected ? 'var(--color-speaking)' : 'var(--color-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                      {chunk.phrase}
                    </span>
                    {selected && (
                      <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--color-speaking)' }} />
                    )}
                  </div>
                  <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    {chunk.usageVi}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Structure Arc selection */}
          <div
            className="rounded-[var(--radius-md)] border p-3 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
          >
            <p className="font-bold" style={{ color: 'var(--color-text)' }}>
              Khung triển khai ý rút từ bài mẫu:
            </p>
            <ul className="space-y-1 list-disc pl-4" style={{ color: 'var(--color-text-dim)' }}>
              {state.lesson.structureNotesVi.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>

          <div className="flex justify-end">
            <Button
              variant="primary"
              skill="speaking"
              disabled={state.selectedChunkIds.length < 3}
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => setState((prev) => advanceReverseSpeakingStep(prev))}
              data-testid="s1-reverse-next-btn"
            >
              Ẩn mẫu &amp; Nói bằng trải nghiệm thật
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3: Hide Model -> Answer with Own Experience Using 3 Chunks + Record/Replay */}
      {state.step === 'speak_personal' && (
        <Card padding="lg" skillAccent="speaking" className="space-y-4" data-testid="s1-reverse-step-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="speaking" size="sm" icon={<EyeOff className="w-3.5 h-3.5" />}>
                Bước 3/4 · Đã ẩn bài mẫu
              </Pill>
              <Pill tone={personalEval.usedCount >= 3 ? 'correct' : 'partial'} size="sm">
                Dùng {personalEval.usedCount}/{personalEval.totalTarget} cụm đã chọn
              </Pill>
            </div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              {state.lesson.sourcePrompt}
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Kể bằng trải nghiệm thật của chính bạn và cài khéo 3 cụm bên dưới vào lời nói:
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {chosenChunks.map((c) => {
              const used = personalEval.usedChunks.includes(c.phrase);
              return (
                <Pill key={c.id} tone={used ? 'correct' : 'neutral'} size="sm">
                  {used ? '✓ ' : ''}
                  {c.phrase}
                </Pill>
              );
            })}
          </div>

          {/* Record & Replay */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              onClick={() => void handleToggleRecord('personal')}
              data-testid="s1-reverse-record-btn"
            >
              {isRecording ? 'Dừng ghi âm' : 'Ghi âm & Nghe lại'}
            </Button>
            {micNote && (
              <span className="text-xs" style={{ color: 'var(--color-partial)' }}>
                {micNote}
              </span>
            )}
          </div>

          {personalAudioUrl && (
            <audio controls src={personalAudioUrl} className="w-full h-9" />
          )}

          <textarea
            value={state.personalTranscript}
            onChange={(e) =>
              setState((prev) => ({ ...prev, personalTranscript: e.target.value }))
            }
            rows={4}
            placeholder="Gõ nhanh câu trả lời bằng trải nghiệm thật của bạn (có chứa 3 cụm vừa chọn)..."
            data-testid="s1-reverse-personal-input"
            className="w-full rounded-[var(--radius-md)] border p-3 text-sm leading-relaxed"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />

          {personalEval.memorization.isMemorizedWarning && personalEval.memorization.warningVi && (
            <div
              role="alert"
              className="rounded-[var(--radius-md)] border p-3 flex items-start gap-2 text-xs"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))',
                borderColor: 'var(--color-partial)',
                color: 'var(--color-text)',
              }}
              data-testid="s1-reverse-memorization-warning"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-partial)' }} />
              <span>{personalEval.memorization.warningVi}</span>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="primary"
              skill="speaking"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => {
                stopRecordingHardware();
                setState((prev) => advanceReverseSpeakingStep(prev));
              }}
              data-testid="s1-reverse-next-btn"
            >
              Sang Bước 4: Câu hỏi mới dùng lại 3 cụm
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 4: Transfer to New Question + Phrase Harvest into V1 */}
      {state.step === 'transfer_new_question' && (
        <Card padding="lg" skillAccent="speaking" className="space-y-4" data-testid="s1-reverse-step-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="speaking" size="sm">Bước 4/4 · Câu hỏi mới · Phrase Harvest</Pill>
              <Pill tone={transferEval.usedCount >= 2 ? 'correct' : 'partial'} size="sm">
                Chuyển giao {transferEval.usedCount}/{transferEval.totalTarget} cụm
              </Pill>
            </div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              {state.lesson.transferQuestion}
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              {state.lesson.transferHintVi}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {chosenChunks.map((c) => {
              const used = transferEval.usedChunks.includes(c.phrase);
              return (
                <Pill key={c.id} tone={used ? 'correct' : 'neutral'} size="sm">
                  {used ? '✓ ' : ''}
                  {c.phrase}
                </Pill>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              onClick={() => void handleToggleRecord('transfer')}
            >
              {isRecording ? 'Dừng ghi âm' : 'Ghi âm câu chuyển giao'}
            </Button>
          </div>

          {transferAudioUrl && (
            <audio controls src={transferAudioUrl} className="w-full h-9" />
          )}

          <textarea
            value={state.transferTranscript}
            onChange={(e) =>
              setState((prev) => ({ ...prev, transferTranscript: e.target.value }))
            }
            rows={4}
            placeholder="Trả lời câu hỏi mới trên và tái sử dụng lại 3 cụm vừa lọc..."
            data-testid="s1-reverse-transfer-input"
            className="w-full rounded-[var(--radius-md)] border p-3 text-sm leading-relaxed"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />

          {savedNotice && (
            <div
              role="status"
              className="rounded-[var(--radius-sm)] border p-3 text-xs font-semibold flex items-center gap-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface-2))',
                borderColor: 'var(--color-correct)',
                color: 'var(--color-correct)',
              }}
              data-testid="s1-reverse-harvest-status"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={
                  state.harvestedIds.length > 0 ? (
                    <BookmarkCheck className="w-4 h-4" />
                  ) : (
                    <BookmarkPlus className="w-4 h-4" />
                  )
                }
                disabled={state.harvestedIds.length > 0}
                onClick={() => void handleQuickHarvestSave()}
                data-testid="s1-reverse-harvest-btn"
              >
                {state.harvestedIds.length > 0
                  ? `Đã lưu ${state.harvestedIds.length} cụm vào V1`
                  : 'Thu hoạch 3 cụm vào V1'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setHarvestOpen(true)}
              >
                Mở bảng chọn Phrase Harvest
              </Button>
            </div>

            <Button
              variant="primary"
              skill="speaking"
              onClick={() => {
                stopRecordingHardware();
                setState((prev) => advanceReverseSpeakingStep(prev));
              }}
              data-testid="s1-reverse-finish-btn"
            >
              Hoàn tất Ngược-S
            </Button>
          </div>
        </Card>
      )}

      {/* COMPLETED */}
      {state.step === 'completed' && (
        <Card padding="lg" skillAccent="speaking" className="space-y-4" data-testid="s1-reverse-complete">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="correct" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
              Hoàn tất Ngược-S · Học từ mẫu
            </Pill>
            <Pill tone="info">
              Đã thu hoạch {state.harvestedIds.length} cụm vào Sổ ôn tập V1
            </Pill>
          </div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
            Bạn đã biến 3 cụm từ bài mẫu thành vốn nói chủ động của riêng mình!
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            Các cụm đã thu hoạch sẽ tự hiện trong V1 để nhắc lại đúng nhịp FSRS và thưởng Mastery XP khi bạn dùng lại trong bài S1/W1 sau 7 ngày.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => setState(createReverseSpeakingState(currentLesson))}
            >
              Luyện lại mẫu này
            </Button>
            <Button variant="primary" skill="speaking" onClick={onExitReverse}>
              Quay về S1 · Mock Examiner
            </Button>
          </div>
        </Card>
      )}

      <HarvestSheet
        open={harvestOpen}
        onClose={() => setHarvestOpen(false)}
        candidates={harvestCandidates}
        defaultSource="s1_reverse_harvest"
        title="Thu hoạch cụm nói Band 8 vào V1"
        subtitle="Chọn các cụm C1 đắt giá nhất vừa luyện trong Ngược-S để đưa vào lịch ôn FSRS."
        onHarvested={(count, ids) => {
          setState((prev) => ({ ...prev, harvestedIds: ids }));
          setSavedNotice(`Đã thu hoạch ${count} cụm C1 vào Sổ ôn tập V1!`);
        }}
      />
    </div>
  );
};

export default ReverseSpeakingFlow;
