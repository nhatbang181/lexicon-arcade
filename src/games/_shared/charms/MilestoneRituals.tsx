import React, { useEffect, useRef, useState } from 'react';
import { Award, Sparkles, X } from 'lucide-react';
import { motion } from 'motion/react';
import { playSfx } from '../../../core/audio/sfx';
import type { BadgeDefinition } from '../../../core/gamification/badges';
import {
  GAMIFICATION_MILESTONES_KV_KEY,
  createBaselineCursor,
  detectMilestoneTransitions,
  parseMilestoneCursor,
} from '../../../core/gamification/milestones';
import { db } from '../../../core/storage/db';
import { celebrate, clearFxCanvas, emit, haptic, numberPop, useFxTier } from '../../../design/fx';
import { dur, spring } from '../../../design/motion';
import { CHARM_BY_ID, type CharmId } from './catalog';
import { getCharmsUnlockedBetweenLevels } from './engine';
import { syncCharmUnlocks } from './storage';

export const PROFILE_UPDATED_EVENT = 'lexicon:profile-updated';

/** Ánh xạ 12 huy hiệu (`BADGE_DEFINITIONS`) sang 12 icon màu Fluent 3D riêng biệt (`M7`). */
const BADGE_ICON_BY_ID: Readonly<Record<string, string>> = {
  first_step: 'assets/icons/fluent/badges/streak-100.webp',
  streak_7: 'assets/icons/fluent/badges/streak-7.webp',
  streak_30: 'assets/icons/fluent/badges/streak-30.webp',
  vocab_100_mature: 'assets/icons/fluent/badges/cards-100.webp',
  vocab_600_mature: 'assets/icons/fluent/badges/cards-500.webp',
  rare_hunter: 'assets/icons/fluent/badges/cards-1000.webp',
  trap_hunter: 'assets/icons/fluent/badges/first-speaking.webp',
  tfng_sharp: 'assets/icons/fluent/badges/band-65.webp',
  essay_reviser: 'assets/icons/fluent/badges/first-essay.webp',
  first_mock: 'assets/icons/fluent/badges/band-75.webp',
  band_7_0: 'assets/icons/fluent/badges/band-70.webp',
  band_8_0: 'assets/icons/fluent/badges/band-80.webp',
};

function getBadgeIconPath(badgeId: string): string {
  return BADGE_ICON_BY_ID[badgeId] ?? 'assets/icons/fluent/badges/band-80.webp';
}

function canTriggerHaptic(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } };
  return nav.userActivation?.hasBeenActive !== false;
}

export function emitProfileUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT));
  }
}

/** Ghi mốc nền `gamification.milestones` nếu chưa có (gọi khi bắt đầu vào màn chơi). */
export async function ensureMilestoneBaseline(): Promise<void> {
  try {
    const existing = await db.kv.get(GAMIFICATION_MILESTONES_KV_KEY);
    if (parseMilestoneCursor(existing?.value) !== null) return;
    const profile = await db.profile.get('me');
    if (!profile) return;
    await db.kv.put({
      key: GAMIFICATION_MILESTONES_KV_KEY,
      value: createBaselineCursor(profile),
    });
  } catch {
    // Bỏ qua trong môi trường hạn chế IndexedDB
  }
}

export interface MilestoneRitualsProps {
  examMode?: boolean;
  /** 'fresh' cho RecapScreen sau phiên học; 'profile' cho Hôm nay / Thống kê tránh bật giả khi lần đầu mở. */
  baselineWhenMissing?: 'profile' | 'fresh';
  /** Khoá đổi khi vừa có thêm XP/phiên mới để kiểm tra lại. */
  triggerKey?: string | number;
  className?: string;
}

interface LevelUpBannerState {
  from: number;
  to: number;
  unlockedCharmIds: CharmId[];
}

export const MilestoneRituals: React.FC<MilestoneRitualsProps> = ({
  examMode = false,
  baselineWhenMissing = 'fresh',
  triggerKey,
  className = '',
}) => {
  const fx = useFxTier({ examMode });
  const [levelUpBanner, setLevelUpBanner] = useState<LevelUpBannerState | null>(null);
  const [badgeBanners, setBadgeBanners] = useState<BadgeDefinition[]>([]);
  const usedConfettiRef = useRef(false);
  const checkingRef = useRef(false);

  useEffect(() => {
    if (examMode) return;
    let active = true;

    const runCheck = async () => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      try {
        const [profile, cursorRow] = await Promise.all([
          db.profile.get('me'),
          db.kv.get(GAMIFICATION_MILESTONES_KV_KEY),
        ]);
        if (!active || !profile) return;

        const cursor = parseMilestoneCursor(cursorRow?.value);
        // Khi đang ở màn tổng quan (Hôm nay / Thống kê) mà chưa có mốc nền từ phiên chơi, không ghi đè mốc sẵn
        if (baselineWhenMissing === 'profile' && cursor === null) {
          return;
        }
        const transition = detectMilestoneTransitions(profile, cursor, baselineWhenMissing);

        const cursorChanged =
          cursor === null ||
          transition.nextCursor.lastSeenLevel !== cursor.lastSeenLevel ||
          transition.nextCursor.lastSeenBadges.length !== cursor.lastSeenBadges.length;

        if (cursorChanged) {
          await db.kv.put({
            key: GAMIFICATION_MILESTONES_KV_KEY,
            value: transition.nextCursor,
          });
        }

        if (!active) return;

        const cx = typeof window !== 'undefined' ? Math.round(window.innerWidth * 0.5) : 195;

        if (transition.levelUp) {
          const unlockedCharmIds = getCharmsUnlockedBetweenLevels(
            transition.levelUp.from,
            transition.levelUp.to,
          );
          await syncCharmUnlocks({
            level: transition.levelUp.to,
            badges: profile.badges,
          });
          if (!active) return;

          setLevelUpBanner({
            from: transition.levelUp.from,
            to: transition.levelUp.to,
            unlockedCharmIds,
          });

          // ≥ 3 kênh: motion (card spring.bouncy) + SFX levelUp + particles/confetti + numberPop + haptic
          playSfx('levelUp', { examMode: false });
          emit('star', { x: cx, y: 124, count: 28, examMode: false });
          void celebrate('bandUp', { examMode: false }).then((did) => {
            if (did) usedConfettiRef.current = true;
          });
          numberPop(`Lên Cấp ${transition.levelUp.to}!`, {
            x: Math.max(24, cx - 54),
            y: 92,
            colorVar: 'var(--color-partial)',
            examMode: false,
          });
          if (canTriggerHaptic()) {
            haptic('celebrate', { examMode: false });
          }
        }

        if (transition.newBadges.length > 0) {
          setBadgeBanners((prev) => {
            const seen = new Set(prev.map((b) => b.id));
            return [...prev, ...transition.newBadges.filter((b) => !seen.has(b.id))];
          });

          // ≥ 3 kênh: motion (banner spring.snappy) + SFX + particles spark + numberPop + haptic
          playSfx(transition.levelUp ? 'streak' : 'levelUp', {
            rate: 1.15,
            examMode: false,
          });
          emit('spark', { x: cx, y: 156, count: 20, examMode: false });
          numberPop(`Huy hiệu: ${transition.newBadges[0].titleVi}`, {
            x: Math.max(24, cx - 72),
            y: 128,
            colorVar: 'var(--color-vocab)',
            examMode: false,
          });
          if (canTriggerHaptic()) {
            haptic('correct', { examMode: false });
          }
        }
      } catch {
        // Bỏ qua trong môi trường bị chặn lưu trữ
      } finally {
        checkingRef.current = false;
      }
    };

    void runCheck();
    // Kiểm tra thêm 1 nhịp sau 220 ms phòng trường hợp attemptRepo.finalize() ghi xong ngay sau khi Recap mount
    const followUpTimer = window.setTimeout(() => {
      void runCheck();
    }, 220);

    const onProfileUpdated = () => {
      void runCheck();
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);

    return () => {
      active = false;
      window.clearTimeout(followUpTimer);
      window.removeEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);
      clearFxCanvas();
      if (usedConfettiRef.current) {
        usedConfettiRef.current = false;
        void import('canvas-confetti')
          .then((mod) => {
            const c = mod.default as { reset?: () => void } | undefined;
            c?.reset?.();
          })
          .catch(() => undefined);
      }
    };
  }, [examMode, baselineWhenMissing, triggerKey]);

  if (examMode || (!levelUpBanner && badgeBanners.length === 0)) {
    return null;
  }

  const baseUrl = import.meta.env.BASE_URL;

  return (
    <div className={`space-y-3 ${className}`}>
      {levelUpBanner && (
        <motion.div
          data-testid="level-up-ritual"
          role="status"
          aria-live="polite"
          initial={fx.allowE1Slide ? { opacity: 0, scale: 0.72 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={fx.allowE1Slide ? spring.bouncy : { duration: dur.fast }}
          className="rounded-[var(--radius-lg)] border p-4 space-y-2.5"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface))',
            borderColor: 'var(--color-partial)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/xp.webp`}
                alt=""
                width={40}
                height={40}
                loading="eager"
                decoding="async"
                className="w-10 h-10 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--color-partial)' }}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Nghi thức thăng cấp</span>
                </div>
                <p
                  className="font-display text-lg sm:text-xl font-extrabold"
                  style={{ color: 'var(--color-text)' }}
                >
                  LÊN CẤP {levelUpBanner.from} → CẤP {levelUpBanner.to}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLevelUpBanner(null)}
              aria-label="Đóng thông báo lên cấp"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-[var(--radius-sm)] cursor-pointer shrink-0"
              style={{ color: 'var(--color-text-dim)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {levelUpBanner.unlockedCharmIds.length > 0 && (
            <div
              data-testid="level-up-unlocked-charms"
              className="pt-2 border-t flex flex-wrap items-center gap-2 text-xs"
              style={{ borderColor: 'color-mix(in srgb, var(--color-partial) 35%, var(--color-border))' }}
            >
              <span className="font-semibold" style={{ color: 'var(--color-text)' }}>
                Mở khoá Bùa mới:
              </span>
              {levelUpBanner.unlockedCharmIds.map((cid) => {
                const charm = CHARM_BY_ID[cid];
                return (
                  <span
                    key={cid}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: `var(--color-${charm.skill})`,
                      color: 'var(--color-text)',
                    }}
                  >
                    <img
                      src={`${baseUrl}${charm.iconPath}`}
                      alt=""
                      width={18}
                      height={18}
                      loading="eager"
                      decoding="async"
                      className="w-[18px] h-[18px] object-contain shrink-0"
                    />
                    <span>{charm.titleVi}</span>
                  </span>
                );
              })}
            </div>
          )}
        </motion.div>
      )}

      {badgeBanners.length > 0 && (
        <motion.div
          data-testid="badge-unlock-toast"
          role="status"
          aria-live="polite"
          initial={fx.allowE1Slide ? { opacity: 0, y: 12, scale: 0.96 } : false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={fx.allowE1Slide ? spring.snappy : { duration: dur.fast }}
          className="rounded-[var(--radius-lg)] border p-4 flex items-start justify-between gap-3"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-vocab) 14%, var(--color-surface))',
            borderColor: 'var(--color-vocab)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <img
              src={`${baseUrl}${getBadgeIconPath(badgeBanners[0].id)}`}
              alt=""
              width={36}
              height={36}
              loading="eager"
              decoding="async"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--color-vocab)' }}
              >
                <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Mở khoá huy hiệu mới</span>
              </div>
              <div className="space-y-1.5">
                {badgeBanners.map((b, idx) => (
                  <div key={b.id} className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-text)' }}>
                    {idx > 0 && (
                      <img
                        src={`${baseUrl}${getBadgeIconPath(b.id)}`}
                        alt=""
                        width={24}
                        height={24}
                        loading="eager"
                        decoding="async"
                        className="w-6 h-6 object-contain shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <strong>{b.titleVi}</strong> —{' '}
                      <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                        {b.descriptionVi}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBadgeBanners([])}
            aria-label="Đóng thông báo huy hiệu"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-[var(--radius-sm)] cursor-pointer shrink-0"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </div>
  );
};
