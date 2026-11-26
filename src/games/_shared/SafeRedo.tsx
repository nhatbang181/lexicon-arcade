import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { AnswerInput, Button, Card, ChoiceButton, Pill } from '../../design/components';

export interface SafeRedoChoiceOption {
  key: string;
  label: string;
}

export interface SafeRedoItem {
  id: string;
  number?: number;
  prompt: string;
  inputKind: 'choice' | 'text';
  choices?: readonly SafeRedoChoiceOption[];
  expectedDisplay: string;
  wordLimit?: number;
  hintVi?: string;
  explanationVi?: string;
  checkAnswer: (rawAnswer: string) => { correct: boolean; feedbackVi?: string };
}

export interface SafeRedoAttempt {
  itemId: string;
  userAnswer: string;
  correct: boolean;
  feedbackVi?: string;
}

export interface SafeRedoState {
  readonly items: readonly SafeRedoItem[];
  readonly currentIndex: number;
  readonly attempts: Readonly<Record<string, SafeRedoAttempt>>;
  /** INV-PED-01/04: Safe Redo ALWAYS awards 0 XP and never mutates Elo or first-attempt score */
  readonly xpAwarded: 0;
  readonly mutatesElo: false;
  readonly completed: boolean;
}

export function createSafeRedoState(items: readonly SafeRedoItem[]): SafeRedoState {
  return {
    items,
    currentIndex: 0,
    attempts: {},
    xpAwarded: 0,
    mutatesElo: false,
    completed: items.length === 0,
  };
}

export function submitSafeRedoAnswer(
  state: SafeRedoState,
  itemId: string,
  rawAnswer: string,
): SafeRedoState {
  const item = state.items.find((it) => it.id === itemId);
  if (!item) return state;
  const trimmed = rawAnswer.trim();
  if (!trimmed) return state;
  const evalRes = item.checkAnswer(trimmed);
  const nextAttempts: Record<string, SafeRedoAttempt> = {
    ...state.attempts,
    [itemId]: {
      itemId,
      userAnswer: trimmed,
      correct: evalRes.correct,
      feedbackVi: evalRes.feedbackVi,
    },
  };
  const allDone = state.items.every((it) => Boolean(nextAttempts[it.id]));
  return {
    ...state,
    attempts: nextAttempts,
    xpAwarded: 0,
    mutatesElo: false,
    completed: allDone,
  };
}

export function advanceSafeRedoIndex(state: SafeRedoState): SafeRedoState {
  if (state.currentIndex + 1 >= state.items.length) {
    return { ...state, completed: true };
  }
  return { ...state, currentIndex: state.currentIndex + 1 };
}

export function getSafeRedoSummary(state: SafeRedoState): {
  total: number;
  answered: number;
  fixedCount: number;
  xpAwarded: 0;
  mutatesElo: false;
} {
  const attemptsList = Object.values(state.attempts);
  return {
    total: state.items.length,
    answered: attemptsList.length,
    fixedCount: attemptsList.filter((a) => a.correct).length,
    xpAwarded: 0,
    mutatesElo: false,
  };
}

export interface SafeRedoProps {
  items: readonly SafeRedoItem[];
  onClose: () => void;
  title?: string;
  className?: string;
}

export const SafeRedo: React.FC<SafeRedoProps> = ({
  items,
  onClose,
  title = 'Làm lại câu sai an toàn',
  className = '',
}) => {
  const [state, setState] = useState<SafeRedoState>(() => createSafeRedoState(items));
  const [draftText, setDraftText] = useState('');

  const summary = useMemo(() => getSafeRedoSummary(state), [state]);
  const currentItem = state.items[state.currentIndex];
  const currentAttempt = currentItem ? state.attempts[currentItem.id] : undefined;

  if (items.length === 0) {
    return (
      <Card padding="md" className={`space-y-3 ${className}`} data-testid="safe-redo-empty">
        <p className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
          Không có câu sai nào cần làm lại!
        </p>
        <Button variant="secondary" onClick={onClose}>
          Quay lại kết quả
        </Button>
      </Card>
    );
  }

  return (
    <Card padding="md" className={`space-y-4 ${className}`} data-testid="safe-redo-panel">
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <RotateCcw className="w-4 h-4 shrink-0" style={{ color: 'var(--color-info)' }} aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              {title}
            </h3>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Không bấm giờ · 0 XP · Không ghi đè điểm lần đầu hay Elo
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Pill tone="info" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
            0 XP · An toàn
          </Pill>
          <Pill tone="neutral">
            {summary.fixedCount}/{summary.total} sửa đúng
          </Pill>
        </div>
      </div>

      {state.completed && Object.keys(state.attempts).length === state.items.length ? (
        <div className="space-y-3" data-testid="safe-redo-complete">
          <div
            className="p-3.5 rounded-[var(--radius-md)] border text-sm space-y-1"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))',
              borderColor: 'color-mix(in srgb, var(--color-correct) 40%, var(--color-border))',
              color: 'var(--color-text)',
            }}
          >
            <div className="font-bold">
              Hoàn tất làm lại: sửa đúng {summary.fixedCount}/{summary.total} câu!
            </div>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Điểm lần đầu và chỉ số Elo kỹ năng con của bạn vẫn được giữ nguyên hoàn toàn.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setState(createSafeRedoState(items));
                setDraftText('');
              }}
            >
              Thử lại lần nữa
            </Button>
            <Button variant="primary" skill="reading" onClick={onClose}>
              Quay lại kết quả
            </Button>
          </div>
        </div>
      ) : currentItem ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <Pill tone="reading">
              Câu {state.currentIndex + 1}/{state.items.length}
              {currentItem.number ? ` (Đề #${currentItem.number})` : ''}
            </Pill>
            {currentItem.hintVi && (
              <span className="truncate" style={{ color: 'var(--color-text-dim)' }}>
                {currentItem.hintVi}
              </span>
            )}
          </div>

          <p className="text-sm sm:text-base font-medium leading-relaxed" style={{ color: 'var(--color-text)' }}>
            {currentItem.prompt}
          </p>

          {currentItem.inputKind === 'choice' && currentItem.choices ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {currentItem.choices.map((opt) => {
                const chosen = currentAttempt?.userAnswer === opt.key;
                const buttonState = currentAttempt
                  ? chosen
                    ? currentAttempt.correct
                      ? 'correct'
                      : 'wrong'
                    : 'idle'
                  : 'idle';
                return (
                  <ChoiceButton
                    key={opt.key}
                    indexLabel={opt.key}
                    label={opt.label}
                    state={buttonState}
                    disabled={Boolean(currentAttempt)}
                    onClick={() =>
                      setState((prev) => submitSafeRedoAnswer(prev, currentItem.id, opt.key))
                    }
                  />
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              <AnswerInput
                value={draftText}
                onChange={setDraftText}
                disabled={Boolean(currentAttempt)}
                wordLimit={currentItem.wordLimit}
                label="Nhập lại đáp án"
                onSubmit={() => {
                  if (!currentAttempt && draftText.trim()) {
                    setState((prev) => submitSafeRedoAnswer(prev, currentItem.id, draftText));
                  }
                }}
              />
              {!currentAttempt && (
                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    skill="reading"
                    disabled={!draftText.trim()}
                    onClick={() =>
                      setState((prev) => submitSafeRedoAnswer(prev, currentItem.id, draftText))
                    }
                  >
                    Kiểm tra (0 XP)
                  </Button>
                </div>
              )}
            </div>
          )}

          {currentAttempt && (
            <div
              className="p-3 rounded-[var(--radius-md)] border space-y-2"
              style={{
                backgroundColor: currentAttempt.correct
                  ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                  : 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface-2))',
                borderColor: currentAttempt.correct
                  ? 'var(--color-correct)'
                  : 'var(--color-wrong)',
              }}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                {currentAttempt.correct ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-correct)' }} />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-wrong)' }} />
                )}
                <span style={{ color: 'var(--color-text)' }}>
                  {currentAttempt.correct
                    ? 'Chính xác! Bạn đã tự sửa được câu này.'
                    : `Chưa khớp — Đáp án chuẩn: ${currentItem.expectedDisplay}`}
                </span>
              </div>
              {(currentAttempt.feedbackVi || currentItem.explanationVi) && (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  {currentAttempt.feedbackVi ?? currentItem.explanationVi}
                </p>
              )}
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  skill="reading"
                  onClick={() => {
                    setDraftText('');
                    setState((prev) => advanceSafeRedoIndex(prev));
                  }}
                >
                  {state.currentIndex + 1 >= state.items.length ? 'Xem tổng kết làm lại' : 'Câu tiếp theo'}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </Card>
  );
};
