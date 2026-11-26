import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  MapPin,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type { Span } from '../../../core/content/schemas';
import { userItemRepo } from '../../../core/storage/repos/userItemRepo';
import { Button, Card, ChoiceButton, Pill } from '../../../design/components';
import { PassageView, type PassageMobileTab } from '../PassageView';
import {
  advanceReverseReadingItem,
  buildReverseParaphraseUserItem,
  createReverseReadingSession,
  getCurrentReverseItem,
  markReverseParaphraseSaved,
  submitReverseDistractor,
  submitReverseEvidence,
  submitReverseParaphrase,
} from './engine';
import type { ReverseReadingItem, ReverseReadingSessionState } from './types';

export interface ReverseReadingFlowProps {
  passage: ReverseReadingSessionState['passage'];
  items: readonly ReverseReadingItem[];
  sourceTag?: string;
  onExitReverse: () => void;
}

const STEP_LABELS = [
  { step: 1 as const, label: '1. Chỉ bằng chứng' },
  { step: 2 as const, label: '2. Nối Paraphrase' },
  { step: 3 as const, label: '3. Phân tích nhiễu' },
];

export const ReverseReadingFlow: React.FC<ReverseReadingFlowProps> = ({
  passage,
  items,
  sourceTag = 'reverse_reading',
  onExitReverse,
}) => {
  const [state, setState] = useState<ReverseReadingSessionState>(() =>
    createReverseReadingSession(passage, items),
  );
  const [mobileTab, setMobileTab] = useState<PassageMobileTab>('passage');
  const [clickSelectsSentence, setClickSelectsSentence] = useState(true);
  const [stepNotice, setStepNotice] = useState<string | null>(null);

  const currentItem = getCurrentReverseItem(state);
  const currentProgress = currentItem ? state.progressByQid[currentItem.qid] : undefined;

  const savedCount = Object.values(state.progressByQid).filter(
    (p) => p.savedToParaphrasePool,
  ).length;

  const handleSelectSpan = (span: Span) => {
    if (!currentItem || state.currentStep !== 1) return;
    const res = submitReverseEvidence(state, span);
    setState(res.state);
    if (res.passed) {
      setStepNotice('Chuẩn câu bằng chứng! Chuyển sang bước 2: Nối cặp Paraphrase.');
      setMobileTab('question');
    } else {
      const targetPara = currentItem.goldEvidence[0]?.paragraph;
      setStepNotice(
        targetPara
          ? `Chưa đúng vùng chứa đáp án — thử tìm quanh đoạn ${targetPara} nhé.`
          : 'Chưa khớp câu bằng chứng — hãy chạm câu chứa đáp án trong bài.',
      );
    }
  };

  const handleSavePair = async () => {
    if (!currentItem || currentProgress?.savedToParaphrasePool) return;
    const input = buildReverseParaphraseUserItem(currentItem, sourceTag);
    if (!input) return;
    try {
      await userItemRepo.upsertWithCard(input, 'para_match', { cardSource: 'user' });
      setState((prev) => markReverseParaphraseSaved(prev, currentItem.qid));
    } catch {
      // Ignore storage error
    }
  };

  if (state.completed || !currentItem || !currentProgress) {
    return (
      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4" data-testid="reverse-reading-complete">
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Pill tone="correct" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
              Hoàn thành Đọc ngược
            </Pill>
            <Pill tone="info">Đã lưu {savedCount} cặp vào V3 Ao cặp</Pill>
          </div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
            Bạn đã mổ sâu {state.items.length} câu của “{passage.title}”
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            Chế độ Đọc ngược không thay đổi điểm Band hay Elo (0 XP) — mục tiêu là biến mỗi câu
            thành cặp Paraphrase sống trong V3 Ao cặp và nhận diện rõ bẫy đề.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => {
                setState(createReverseReadingSession(passage, items));
                setStepNotice(null);
              }}
            >
              Đọc ngược lại bài này
            </Button>
            <Button variant="primary" skill="reading" onClick={onExitReverse}>
              Quay về chế độ xuôi
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-5 max-w-[1440px] w-full mx-auto space-y-3" data-testid="reverse-reading-flow">
      {/* Horizontal 3-step bar */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="vocab" icon={<ArrowRightLeft className="w-3.5 h-3.5" />}>
            Đọc ngược · Câu {state.currentIndex + 1}/{state.items.length}
          </Pill>
          <div className="flex flex-wrap items-center gap-1.5">
            {STEP_LABELS.map((s) => {
              const active = state.currentStep === s.step;
              const done =
                (s.step === 1 && currentProgress.evidencePassed) ||
                (s.step === 2 && currentProgress.paraphraseCorrect) ||
                (s.step === 3 && currentProgress.distractorCorrect);
              return (
                <span
                  key={s.step}
                  className="px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold"
                  style={{
                    backgroundColor: done
                      ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))'
                      : active
                        ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                    borderColor: done
                      ? 'var(--color-correct)'
                      : active
                        ? 'var(--color-info)'
                        : 'var(--color-border)',
                    color: done
                      ? 'var(--color-correct)'
                      : active
                        ? 'var(--color-info)'
                        : 'var(--color-text-dim)',
                  }}
                >
                  {s.label}
                </span>
              );
            })}
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={onExitReverse}>
          Tắt Đọc ngược
        </Button>
      </Card>

      <PassageView
        passage={passage}
        highlighterMode={state.currentStep === 1 ? 'evidence' : 'readonly'}
        userEvidence={currentProgress.selectedEvidence ? [currentProgress.selectedEvidence] : []}
        answerEvidence={state.currentStep > 1 ? currentItem.goldEvidence : []}
        onSelectEvidence={handleSelectSpan}
        clickSelectsSentence={clickSelectsSentence}
        onToggleClickSelectsSentence={setClickSelectsSentence}
        activeMobileTab={mobileTab}
        onMobileTabChange={setMobileTab}
        passageHeading={`Đọc ngược · ${passage.level}`}
        questionTabLabel="3 Bước"
        questionTabBadge={`B${state.currentStep}/3`}
      >
        <Card padding="md" className="space-y-4">
          {/* Upfront Answer Banner */}
          <div
            className="p-3 rounded-[var(--radius-md)] border space-y-1.5"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))',
              borderColor: 'color-mix(in srgb, var(--color-correct) 45%, var(--color-border))',
            }}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span style={{ color: 'var(--color-correct)' }}>
                Đáp án cho sẵn (Câu #{currentItem.number})
              </span>
              <Pill tone="correct">{currentItem.correctAnswer}</Pill>
            </div>
            <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--color-text)' }}>
              {currentItem.prompt}
            </p>
          </div>

          {stepNotice && (
            <p
              className="text-xs px-3 py-2 rounded-[var(--radius-sm)] border"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
            >
              {stepNotice}
            </p>
          )}

          {/* STEP 1: Point to evidence sentence */}
          {state.currentStep === 1 && (
            <div className="space-y-3" data-testid="reverse-step-1">
              <div className="flex items-center gap-1.5 text-sm font-bold" style={{ color: 'var(--color-info)' }}>
                <MapPin className="w-4 h-4 shrink-0" />
                <span>Bước 1 · Chạm chỉ câu bằng chứng trong bài đọc</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                Chế độ &ldquo;Chọn câu&rdquo; đang bật — hãy chạm trực tiếp vào câu trong bài đọc chứa
                bằng chứng cho đáp án <strong>{currentItem.correctAnswer}</strong>.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setMobileTab('passage')}
                  className="min-[900px]:hidden"
                >
                  Mở Bài đọc để chạm câu
                </Button>
                {currentItem.goldEvidence[0] && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleSelectSpan(currentItem.goldEvidence[0])}
                  >
                    Hiện câu bằng chứng (Đoạn {currentItem.goldEvidence[0].paragraph})
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Match Paraphrase Pair */}
          {state.currentStep === 2 && (
            <div className="space-y-3" data-testid="reverse-step-2">
              <div className="flex items-center gap-1.5 text-sm font-bold" style={{ color: 'var(--color-info)' }}>
                <ArrowRightLeft className="w-4 h-4 shrink-0" />
                <span>Bước 2 · Nối cặp Paraphrase câu hỏi ↔ bài đọc</span>
              </div>
              <div className="space-y-2">
                {currentItem.paraphraseOptions.map((opt, idx) => {
                  const chosen = currentProgress.paraphraseOptionId === opt.id;
                  return (
                    <ChoiceButton
                      key={opt.id}
                      indexLabel={String.fromCharCode(65 + idx)}
                      label={`${opt.questionPhrase} ↔ ${opt.passagePhrase}`}
                      state={chosen ? (opt.isCorrect ? 'correct' : 'wrong') : 'idle'}
                      onClick={() => {
                        const res = submitReverseParaphrase(state, opt.id);
                        setState(res.state);
                        setStepNotice(opt.noteVi);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: Choose why distractor is wrong + save pair */}
          {state.currentStep === 3 && (
            <div className="space-y-3" data-testid="reverse-step-3">
              <div className="flex items-center gap-1.5 text-sm font-bold" style={{ color: 'var(--color-wrong)' }}>
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Bước 3 · Chọn lý do phương án nhiễu sai</span>
              </div>

              <div className="space-y-2">
                {currentItem.distractorChoices.map((ch, idx) => {
                  const chosen = currentProgress.distractorChoiceId === ch.id;
                  return (
                    <ChoiceButton
                      key={ch.id}
                      indexLabel={String(idx + 1)}
                      label={ch.labelVi}
                      state={chosen ? (ch.isCorrect ? 'correct' : 'wrong') : 'idle'}
                      disabled={currentProgress.distractorCorrect}
                      onClick={() => {
                        const res = submitReverseDistractor(state, ch.id);
                        setState(res.state);
                        setStepNotice(ch.explanationVi);
                      }}
                    />
                  );
                })}
              </div>

              {currentProgress.distractorCorrect && (
                <div
                  className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={currentProgress.savedToParaphrasePool}
                    leftIcon={
                      currentProgress.savedToParaphrasePool ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <BookmarkPlus className="w-4 h-4" />
                      )
                    }
                    onClick={() => void handleSavePair()}
                    data-testid="reverse-save-paraphrase-btn"
                  >
                    {currentProgress.savedToParaphrasePool
                      ? 'Đã lưu vào V3 Ao cặp'
                      : 'Lưu cặp vào V3 Ao cặp'}
                  </Button>
                  <Button
                    variant="primary"
                    skill="reading"
                    size="sm"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => {
                      setState((prev) => advanceReverseReadingItem(prev));
                      setStepNotice(null);
                    }}
                    data-testid="reverse-next-item-btn"
                  >
                    {state.currentIndex + 1 >= state.items.length ? 'Hoàn tất Đọc ngược' : 'Câu tiếp theo'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </PassageView>
    </div>
  );
};
