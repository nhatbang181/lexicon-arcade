import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameId } from '../../../core/planner/today';
import {
  CHARM_BY_ID,
  CHARM_CATALOG,
  isCharmApplicableToGame,
  type CharmDefinition,
  type CharmId,
} from './catalog';
import {
  createDefaultCharmState,
  evaluateSessionCharmBonus,
  evaluateTurnCharmBonus,
  type CharmEvaluationResult,
  type CharmState,
  type SessionCharmMetrics,
  type ToggleCharmReason,
  type TurnCharmInput,
} from './engine';
import {
  CHARMS_CHANGED_EVENT,
  readCharmsEnabled,
  syncCharmUnlocks,
  toggleCharmEquipped,
  writeCharmsEnabled,
} from './storage';

export interface UseCharmsOptions {
  gameId?: GameId;
  examMode?: boolean;
}

export interface UseCharmsResult {
  loading: boolean;
  /** `true` khi cờ `PB-16` bật VÀ không ở chế độ Exam (`B7`). */
  enabled: boolean;
  /** Giá trị gốc của cờ `PB-16` trong `kv['flags'].charmsEnabled`. */
  charmsEnabledFlag: boolean;
  /** Cấp độ hiện tại của người học (từ `xpToLevel`). */
  playerLevel: number;
  /** Danh sách Bùa đang hoạt động (trống `[]` khi Exam hoặc tắt cờ `PB-16`). */
  equippedIds: CharmId[];
  /** Danh sách Bùa người học đã chọn lưu trong DB (dùng cho Hub/Cài đặt). */
  rawEquippedIds: CharmId[];
  unlockedIds: CharmId[];
  equippedCharms: CharmDefinition[];
  /** Bùa đang đeo có hiệu lực cho `gameId` hiện tại (trống khi Exam / tắt `PB-16`). */
  activeForGameCharms: CharmDefinition[];
  allCharms: readonly CharmDefinition[];
  toggleEquip: (charmId: CharmId) => Promise<{ changed: boolean; reason: ToggleCharmReason }>;
  setCharmsEnabled: (enabled: boolean) => Promise<void>;
  refresh: () => Promise<void>;
  evaluateTurn: (turn: TurnCharmInput, opts?: { isRetry?: boolean }) => CharmEvaluationResult;
  evaluateSession: (
    metrics: SessionCharmMetrics,
    opts?: { isRetry?: boolean; gameIdOverride?: GameId },
  ) => CharmEvaluationResult;
}

export function useCharms(options: UseCharmsOptions = {}): UseCharmsResult {
  const { gameId, examMode = false } = options;

  const [loading, setLoading] = useState(true);
  const [charmState, setCharmState] = useState<CharmState>(() => createDefaultCharmState());
  const [charmsEnabledFlag, setCharmsEnabledFlag] = useState(true);
  const [playerLevel, setPlayerLevel] = useState(1);

  const stateRef = useRef(charmState);
  stateRef.current = charmState;
  const flagRef = useRef(charmsEnabledFlag);
  flagRef.current = charmsEnabledFlag;

  const refresh = useCallback(async () => {
    try {
      const [flag, synced] = await Promise.all([readCharmsEnabled(), syncCharmUnlocks()]);
      setCharmsEnabledFlag(flag);
      setCharmState(synced.state);
      setPlayerLevel(synced.playerLevel);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    if (typeof window === 'undefined') return;
    const onChanged = () => {
      void refresh();
    };
    window.addEventListener(CHARMS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(CHARMS_CHANGED_EVENT, onChanged);
  }, [refresh]);

  const toggleEquip = useCallback(async (charmId: CharmId) => {
    const res = await toggleCharmEquipped(charmId);
    setCharmState(res.state);
    return { changed: res.changed, reason: res.reason };
  }, []);

  const setCharmsEnabled = useCallback(async (next: boolean) => {
    const saved = await writeCharmsEnabled(next);
    setCharmsEnabledFlag(saved);
  }, []);

  const enabled = charmsEnabledFlag && !examMode;
  const equippedIds = useMemo(
    () => (enabled ? charmState.equippedIds : []),
    [enabled, charmState.equippedIds],
  );
  const equippedCharms = useMemo(
    () => equippedIds.map((id) => CHARM_BY_ID[id]),
    [equippedIds],
  );
  const activeForGameCharms = useMemo(
    () =>
      gameId
        ? equippedCharms.filter((c) => isCharmApplicableToGame(c.id, gameId))
        : equippedCharms,
    [equippedCharms, gameId],
  );

  const evaluateTurn = useCallback(
    (turn: TurnCharmInput, opts?: { isRetry?: boolean }): CharmEvaluationResult => {
      if (!gameId) return { bonusXp: 0, triggered: [] };
      return evaluateTurnCharmBonus(
        {
          gameId,
          examMode,
          isRetry: opts?.isRetry,
          charmsEnabled: flagRef.current,
          equippedIds: stateRef.current.equippedIds,
        },
        turn,
      );
    },
    [gameId, examMode],
  );

  const evaluateSession = useCallback(
    (
      metrics: SessionCharmMetrics,
      opts?: { isRetry?: boolean; gameIdOverride?: GameId },
    ): CharmEvaluationResult => {
      const targetGame = opts?.gameIdOverride ?? gameId;
      if (!targetGame) return { bonusXp: 0, triggered: [] };
      return evaluateSessionCharmBonus(
        {
          gameId: targetGame,
          examMode,
          isRetry: opts?.isRetry,
          charmsEnabled: flagRef.current,
          equippedIds: stateRef.current.equippedIds,
        },
        metrics,
      );
    },
    [gameId, examMode],
  );

  return {
    loading,
    enabled,
    charmsEnabledFlag,
    playerLevel,
    equippedIds,
    rawEquippedIds: charmState.equippedIds,
    unlockedIds: charmState.unlockedIds,
    equippedCharms,
    activeForGameCharms,
    allCharms: CHARM_CATALOG,
    toggleEquip,
    setCharmsEnabled,
    refresh,
    evaluateTurn,
    evaluateSession,
  };
}
