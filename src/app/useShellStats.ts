import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../core/storage/db';
import { displayStreakCount } from '../core/gamification/streak';

export interface ShellStats {
  streak: number;
  freezes: number;
  xp: number;
  loaded: boolean;
}

/** Streak/XP thật của người học cho thanh điều hướng (F2, U18, LUAT D9). Tự cập nhật khi DB đổi. */
export function useShellStats(): ShellStats {
  // Nhường 1 khung paint đầu để mở IndexedDB lần đầu không tranh CPU với FCP/LCP của `#/`.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let timer: number | null = null;
    let rafId: number | null = null;
    const arm = () => {
      timer = window.setTimeout(() => setReady(true), 0);
    };
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        arm();
      });
    } else {
      arm();
    }
    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  const profile = useLiveQuery(() => (ready ? db.profile.get('me') : undefined), [ready]);
  if (!profile) return { streak: 0, freezes: 0, xp: 0, loaded: false };
  return {
    streak: displayStreakCount(profile.streak, new Date()),
    freezes: profile.streak.freezes,
    xp: profile.xp,
    loaded: true,
  };
}
