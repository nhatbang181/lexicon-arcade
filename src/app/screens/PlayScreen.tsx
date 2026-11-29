import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { X, Volume2, VolumeX } from 'lucide-react';
import { getGameById } from '../../games/registry';
import { Button, Modal, Skeleton, EmptyState } from '../../design/components';
import { GameHud } from '../../design/shell/GameHud';
import { PlayStage } from '../../design/shell/PlayStage';
import { resetJuiceSession } from '../../design/juice';
import { useAtmosphere, useAudio } from '../providers';
import { useAppHashSearch } from '../hashRouter';
import { findNextTask, type NextTaskInfo } from '../playTask';
import { applySessionLevel, readSkillLevel } from '../../core/adaptive/applySessionLevel';
import {
  clampLevel,
  parsePlayMode,
  playChipLabel,
} from '../../core/adaptive/sessionLevel';
import { hasProgressSavers, runProgressSavers } from '../../core/adaptive/progressSaver';
import type { GameId } from '../../core/planner/today';
import { CharmHudStrip, ensureMilestoneBaseline } from '../../games/_shared/charms';

export interface PlayScreenProps {
  gameId: string;
}

const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
const lastKnownLevelCache = new Map<string, number>();

/** B7: trễ 150ms trước khi hiện Skeleton trong màn chơi để không loé khi chunk tải nhanh. */
const DelayedPlayFallback: React.FC<{ delayMs?: number }> = ({ delayMs = 150 }) => {
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSkeleton(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!showSkeleton) {
    return <div className="min-h-[65vh]" aria-hidden="true" />;
  }

  return (
    <div className="max-w-xl mx-auto p-8 space-y-4" role="status" aria-label="Đang tải chế độ luyện">
      <Skeleton className="h-10 w-1/2" />
      <Skeleton lines={4} />
    </div>
  );
};

/** Chỉ Esc "rảnh" mới mở hộp thoát: bỏ qua ô nhập, IME, và hộp thoại đang mở (F1). */
function isEscapeForExit(e: KeyboardEvent): boolean {
  if (e.key !== 'Escape' || e.isComposing || e.repeat) return false;
  const target = e.target;
  if (target instanceof Element && target.closest(EDITABLE_SELECTOR)) return false;
  // Hộp thoại khác (của game, Sheet...) tự xử lý Esc; hộp thoát của PlayScreen đang đóng dần thì bỏ qua.
  const otherDialog = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some(
    (d) => !d.querySelector('[data-testid^="play-exit"]'),
  );
  return !otherDialog;
}

export const PlayScreen: React.FC<PlayScreenProps> = ({ gameId }) => {
  const [, navigate] = useLocation();
  const search = useAppHashSearch();
  const { muted, toggleMute } = useAudio();
  const { effectiveAtmosphere, isReadingRoute, setExamLock, setReadingRoute } = useAtmosphere();
  const game = getGameById(gameId);
  // W1/W2: Calm Zone chỉ khoá ô viết + vùng đọc ([data-ui="passage"], textarea, input); không khoá cả sân chơi để hạt chúc mừng khi nộp bài vẫn bay.
  const isWritingSprintRoute = game?.id === 'w1' || game?.id === 'w2';

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const fromToday = params.get('from') === 'today';
  const taskId = params.get('task');
  const returnPath = fromToday ? '/' : '/hub';
  const mode = game ? parsePlayMode(params.get('mode'), game.modes) : 'training';

  const [level, setLevel] = useState<number>(() =>
    game ? (lastKnownLevelCache.get(game.id) ?? 1) : 1,
  );
  const [calibrated, setCalibrated] = useState(false);
  const [gameExamOverride, setGameExamOverride] = useState<boolean | null>(null);
  const [nextTask, setNextTask] = useState<NextTaskInfo | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  const [exiting, setExiting] = useState(false);
  const exitOpenRef = useRef(false);
  exitOpenRef.current = exitOpen;
  const savable = exitOpen ? hasProgressSavers() : false;

  const LazyGame = useMemo(() => {
    if (!game) return null;
    return React.lazy(game.load);
  }, [game]);

  // Đặt lại trạng thái ghi đè Exam & nhịp Juice phiên khi đổi game hoặc query mode trên URL
  useEffect(() => {
    setGameExamOverride(null);
    resetJuiceSession();
  }, [gameId, mode]);

  // Độ khó thích ứng (F6/G2): giữ level đồng bộ sẵn ngay lần mở đầu (không chặn bởi Skeleton),
  // rồi cập nhật mượt ngay khi applySessionLevel trả về từ IndexedDB.
  useEffect(() => {
    if (!game) return;
    void ensureMilestoneBaseline();
    let active = true;
    setLevel(lastKnownLevelCache.get(game.id) ?? 1);
    setCalibrated(false);
    void applySessionLevel(game.id as GameId)
      .then((res) => {
        if (!active) return;
        const clamped = clampLevel(res.level);
        lastKnownLevelCache.set(game.id, clamped);
        setCalibrated(res.calibrated);
        setLevel(clamped);
      })
      .catch(() =>
        readSkillLevel(game.id as GameId)
          .then((lv) => {
            if (!active) return;
            const clamped = clampLevel(lv);
            lastKnownLevelCache.set(game.id, clamped);
            setLevel(clamped);
          })
          .catch(() => active && setLevel(1)),
      );
    return () => {
      active = false;
    };
  }, [game]);

  // Việc kế tiếp trong Hôm nay (F5) cho màn Recap.
  useEffect(() => {
    if (!game || !fromToday) {
      setNextTask(null);
      return;
    }
    let active = true;
    void findNextTask(taskId, game.id)
      .then((n) => active && setNextTask(n))
      .catch(() => active && setNextTask(null));
    return () => {
      active = false;
    };
  }, [game, fromToday, taskId]);

  const requestExit = useCallback(() => setExitOpen(true), []);

  // Esc: không thoát ngay. Chạy ở pha capture để thấy trạng thái hộp thoại trước khi chúng đóng,
  // rồi đợi hết lượt phát sự kiện để tôn trọng `defaultPrevented` của game (V3 bỏ chọn span...).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (exitOpenRef.current || !isEscapeForExit(e)) return;
      window.setTimeout(() => {
        if (!e.defaultPrevented && !exitOpenRef.current) setExitOpen(true);
      }, 0);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const leaveGame = useCallback(() => {
    if (game) void applySessionLevel(game.id as GameId).catch(() => undefined);
    navigate(returnPath);
  }, [game, navigate, returnPath]);

  const confirmExit = useCallback(async () => {
    setExiting(true);
    try {
      await runProgressSavers();
    } finally {
      setExiting(false);
      setExitOpen(false);
      leaveGame();
    }
  }, [leaveGame]);

  const goNextTask = useCallback(() => {
    if (nextTask) navigate(nextTask.path);
  }, [navigate, nextTask]);

  const effectiveExam = gameExamOverride ?? mode === 'exam';
  const effectiveMode = effectiveExam ? 'exam' : mode;

  // Khóa phòng thi tạm thời khi vào X1 hoặc ?mode=exam (không ghi đè lựa chọn không gian đã lưu)
  useEffect(() => {
    setExamLock(effectiveExam, 'play');
    return () => setExamLock(false, 'play');
  }, [effectiveExam, setExamLock]);

  // Báo tuyến đọc/viết (R1/R2/R3/W1/W2/N4) cho luật nhịp âm thanh
  useEffect(() => {
    setReadingRoute(game?.id ?? null);
    return () => setReadingRoute(null);
  }, [game?.id, setReadingRoute]);

  if (!game || !LazyGame) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <EmptyState
          title={`Không tìm thấy chế độ "${gameId}"`}
          description="Mã chế độ không tồn tại trong bảng 18 chế độ chuẩn."
          action={
            <Button variant="primary" onClick={() => navigate('/hub')}>
              Quay lại Hub 18 chế độ
            </Button>
          }
        />
      </div>
    );
  }

  // Prop mở rộng cho game/Recap (F5/B7); game chưa nhận thì bỏ qua.
  const extraProps = {
    from: fromToday ? 'today' : undefined,
    nextTask,
    onNextTask: goNextTask,
    calibrated,
    onExamModeChange: setGameExamOverride,
  };
  const GameComponent = LazyGame as React.ComponentType<
    { mode: string; level: number; onExit: (result?: unknown) => void } & typeof extraProps
  >;

  const transparentBg = effectiveAtmosphere !== 'standard' && !effectiveExam;

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: transparentBg ? 'transparent' : 'var(--color-bg)' }}
    >
      {/* Thanh trên 56px chuẩn 08 §4 & 09 §6 — đặt dải Bùa gọn cùng hàng (không đổi cardTop 375×667) */}
      <GameHud
        slotMeta={{ gameCode: game.code, gameTitle: game.title, skill: game.skill, examMode: effectiveExam }}
        left={
          <>
            <button
              type="button"
              onClick={requestExit}
              className="inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-[var(--radius-sm)] border cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
              aria-label="Thoát phiên (Esc)"
              title="Thoát (Esc)"
              data-testid="play-exit"
            >
              <X className="w-4 h-4" />
            </button>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: `var(--color-${game.skill})` }}
            />
            <span
              className="font-bold text-sm sm:text-base min-w-0 truncate"
              style={{ color: 'var(--color-text)' }}
            >
              <span className="sm:hidden">{game.code}</span>
              <span className="hidden sm:inline">
                {game.code} · {game.title}
              </span>
            </span>
          </>
        }
        right={
          <>
            <CharmHudStrip gameId={game.id as GameId} examMode={effectiveExam} />

            <span
              className="text-xs font-semibold tabular-nums px-2 sm:px-2.5 py-1 rounded border whitespace-nowrap"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
              data-testid="play-level-chip"
            >
              {playChipLabel({ mode: effectiveMode, level, calibrated })}
            </span>

            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-[var(--radius-sm)] border cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </>
        }
      />

      <PlayStage
        examMode={effectiveExam}
        calm={isReadingRoute && !isWritingSprintRoute}
        slotMeta={{ gameId: game.id, skill: game.skill }}
      >
        <Suspense fallback={<DelayedPlayFallback delayMs={150} />}>
          <GameComponent
            mode={mode}
            level={level}
            onExit={leaveGame}
            from={extraProps.from}
            nextTask={nextTask}
            onNextTask={goNextTask}
            calibrated={calibrated}
            onExamModeChange={setGameExamOverride}
          />
        </Suspense>
      </PlayStage>

      <Modal
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        title="Thoát phiên này?"
        subtitle={
          savable
            ? 'Tiến độ đang chơi sẽ được lưu trước khi thoát.'
            : 'Phiên chưa kết thúc nên tiến độ dở dang chưa được lưu.'
        }
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => void confirmExit()}
              loading={exiting}
              data-testid="play-exit-confirm"
            >
              {savable ? 'Lưu và thoát' : 'Thoát'}
            </Button>
            <Button
              variant="primary"
              autoFocus
              onClick={() => setExitOpen(false)}
              data-testid="play-exit-continue"
            >
              Chơi tiếp
            </Button>
          </>
        }
      >
        <p style={{ color: 'var(--color-text-dim)' }}>
          {savable
            ? 'Bạn có thể quay lại và chơi tiếp bất cứ lúc nào.'
            : 'Hoàn thành phiên để điểm và thẻ ôn được ghi nhận.'}
        </p>
      </Modal>
    </div>
  );
};
