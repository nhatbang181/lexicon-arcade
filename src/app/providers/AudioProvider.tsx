import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  CanonicalSfxCue,
  PlaySfxOptions,
  SfxName,
} from '../../core/audio/sfx';
import { db } from '../../core/storage/db';
import { profileRepo } from '../../core/storage/repos/profileRepo';

export type { CanonicalSfxCue, PlaySfxOptions, SfxName };

type SfxEngineLike = typeof import('../../core/audio/sfx').sfxEngine;
let cachedSfxEngine: SfxEngineLike | null = null;
let sfxLoadPromise: Promise<SfxEngineLike> | null = null;

function loadSfxEngine(): Promise<SfxEngineLike> {
  if (cachedSfxEngine) return Promise.resolve(cachedSfxEngine);
  if (!sfxLoadPromise) {
    sfxLoadPromise = import('../../core/audio/sfx').then((m) => {
      cachedSfxEngine = m.sfxEngine;
      return m.sfxEngine;
    });
  }
  return sfxLoadPromise;
}

export interface AudioContextValue {
  sfxVolume: number; // 0..100, default 60
  setSfxVolume: (v: number) => void;
  muted: boolean;
  setMuted: (m: boolean) => void;
  toggleMute: () => void;
  playSfx: (name: SfxName, options?: PlaySfxOptions) => void;
  lastPlayedCue: SfxName | null;
}

const LS_VOL_KEY = 'lexicon:sfxVolume';
const LS_MUTE_KEY = 'lexicon:sfxMuted';
const KV_MUTE_KEY = 'audio.muted';
const DEFAULT_VOLUME = 60;

function normalizeVolumeScale(raw: number): number {
  if (!Number.isFinite(raw)) return DEFAULT_VOLUME;
  // Tương thích ngược profile cũ dùng thang 0..1 (A9)
  const scaled = raw > 0 && raw <= 1 ? Math.round(raw * 100) : Math.round(raw);
  return Math.max(0, Math.min(100, scaled));
}

function readSavedVolume(): number {
  try {
    const raw = localStorage?.getItem(LS_VOL_KEY);
    if (raw !== null) {
      const normalized = normalizeVolumeScale(Number(raw));
      return normalized > 0 ? normalized : DEFAULT_VOLUME;
    }
  } catch {
    // ignore
  }
  return DEFAULT_VOLUME;
}

function readSavedMuted(): boolean {
  try {
    return localStorage?.getItem(LS_MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

const AudioContext = createContext<AudioContextValue>({
  sfxVolume: DEFAULT_VOLUME,
  setSfxVolume: () => undefined,
  muted: false,
  setMuted: () => undefined,
  toggleMute: () => undefined,
  playSfx: () => undefined,
  lastPlayedCue: null,
});

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sfxVolume, setSfxVolumeState] = useState<number>(readSavedVolume);
  const [muted, setMutedState] = useState<boolean>(readSavedMuted);
  const [lastPlayedCue, setLastPlayedCue] = useState<SfxName | null>(null);
  const volumeRef = useRef(sfxVolume);
  const mutedRef = useRef(muted);
  volumeRef.current = sfxVolume;
  mutedRef.current = muted;

  const syncEngine = useCallback((vol: number, isMuted: boolean, shouldInit = false) => {
    if (cachedSfxEngine) {
      cachedSfxEngine.setVolume(vol);
      cachedSfxEngine.setMuted(isMuted);
      if (shouldInit) cachedSfxEngine.init();
      return;
    }
    if (!shouldInit) return;
    void loadSfxEngine()
      .then((eng) => {
        eng.setVolume(volumeRef.current);
        eng.setMuted(mutedRef.current);
        eng.init();
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    // Khởi tạo chunk Howler/AudioContext sau paint của tương tác đầu (200ms) để không chặn LCP
    // lúc tải `#/` và không chặn INP của cú bấm đầu tiên (ví dụ bấm tab Hub).
    let unlocked = false;
    let initTimer: number | null = null;
    const initOnGesture = () => {
      if (unlocked) return;
      unlocked = true;
      window.removeEventListener('pointerdown', initOnGesture, true);
      window.removeEventListener('keydown', initOnGesture, true);
      window.removeEventListener('touchstart', initOnGesture, true);
      initTimer = window.setTimeout(() => {
        syncEngine(volumeRef.current, mutedRef.current, true);
      }, 200);
    };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pointerdown', initOnGesture, { capture: true, passive: true });
      window.addEventListener('keydown', initOnGesture, { capture: true, passive: true });
      window.addEventListener('touchstart', initOnGesture, { capture: true, passive: true });
    }

    let idbTimer: number | null = null;
    let idbRaf: number | null = null;
    const hydrateFromIdb = () => {
      if (typeof indexedDB === 'undefined') return;
      void Promise.all([
        profileRepo.get().catch(() => undefined),
        db.kv.get(KV_MUTE_KEY).catch(() => undefined),
      ])
        .then(([profile, mutedRow]) => {
          const kvMuted = typeof mutedRow?.value === 'boolean' ? mutedRow.value : null;
          let nextVol = volumeRef.current;
          let nextMuted = mutedRef.current;
          if (profile && typeof profile.sfxVolume === 'number') {
            const vol = normalizeVolumeScale(profile.sfxVolume);
            if (vol > 0) {
              // Luôn giữ sfxVolume > 0 đã lưu ngay cả khi đang muted, để unmute nghe lại đúng mức cũ.
              nextVol = vol;
              setSfxVolumeState(vol);
            } else if (kvMuted === null) {
              // Tương thích dữ liệu cũ từng ghi sfxVolume = 0 khi tắt tiếng: coi là muted nhưng giữ sfxVolume > 0.
              nextMuted = true;
              setMutedState(true);
            }
          }
          if (kvMuted !== null) {
            nextMuted = kvMuted;
            setMutedState(kvMuted);
          }
          syncEngine(nextVol, nextMuted, false);
        })
        .catch(() => undefined);
    };

    if (typeof indexedDB !== 'undefined') {
      if (typeof requestAnimationFrame === 'function') {
        idbRaf = requestAnimationFrame(() => {
          idbRaf = null;
          idbTimer = window.setTimeout(hydrateFromIdb, 0);
        });
      } else {
        hydrateFromIdb();
      }
    }

    return () => {
      if (initTimer !== null) window.clearTimeout(initTimer);
      if (idbTimer !== null) window.clearTimeout(idbTimer);
      if (idbRaf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(idbRaf);
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('pointerdown', initOnGesture, true);
        window.removeEventListener('keydown', initOnGesture, true);
        window.removeEventListener('touchstart', initOnGesture, true);
      }
    };
  }, [syncEngine]);

  const persistAudioState = useCallback((vol: number, isMuted: boolean) => {
    try {
      if (vol > 0) localStorage?.setItem(LS_VOL_KEY, String(vol));
      localStorage?.setItem(LS_MUTE_KEY, String(isMuted));
    } catch {
      // ignore
    }
    if (typeof indexedDB !== 'undefined') {
      // Không ghi đè profile.sfxVolume = 0 khi muted để reload xong vẫn giữ nguyên mức âm lượng trước đó.
      if (vol > 0) {
        void profileRepo.update({ sfxVolume: vol }).catch(() => undefined);
      }
      void db.kv.put({ key: KV_MUTE_KEY, value: isMuted }).catch(() => undefined);
    }
  }, []);

  const setSfxVolume = useCallback(
    (v: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(v)));
      const nextMuted = clamped === 0;
      const effectiveVol = clamped > 0 ? clamped : sfxVolume;
      if (clamped > 0) {
        setSfxVolumeState(clamped);
      }
      setMutedState(nextMuted);
      syncEngine(effectiveVol, nextMuted, false);
      persistAudioState(effectiveVol, nextMuted);
    },
    [sfxVolume, syncEngine, persistAudioState],
  );

  const setMuted = useCallback(
    (m: boolean) => {
      const effectiveVol = sfxVolume > 0 ? sfxVolume : DEFAULT_VOLUME;
      if (!m && sfxVolume <= 0) {
        setSfxVolumeState(effectiveVol);
      }
      setMutedState(m);
      syncEngine(effectiveVol, m, false);
      persistAudioState(effectiveVol, m);
    },
    [sfxVolume, syncEngine, persistAudioState],
  );

  const toggleMute = useCallback(() => {
    setMutedState((prev) => {
      const next = !prev;
      const effectiveVol = sfxVolume > 0 ? sfxVolume : DEFAULT_VOLUME;
      syncEngine(effectiveVol, next, false);
      persistAudioState(effectiveVol, next);
      return next;
    });
  }, [sfxVolume, syncEngine, persistAudioState]);

  const playSfx = useCallback(
    (name: SfxName, options?: PlaySfxOptions) => {
      if (muted || sfxVolume <= 0) return;
      if (cachedSfxEngine) {
        cachedSfxEngine.setVolume(sfxVolume);
        cachedSfxEngine.setMuted(false);
        cachedSfxEngine.play(name, options);
      } else {
        void loadSfxEngine()
          .then((eng) => {
            eng.setVolume(volumeRef.current);
            eng.setMuted(mutedRef.current);
            if (!mutedRef.current && volumeRef.current > 0) {
              eng.play(name, options);
            }
          })
          .catch(() => undefined);
      }
      setLastPlayedCue(name);
    },
    [muted, sfxVolume],
  );

  return (
    <AudioContext.Provider
      value={{
        sfxVolume,
        setSfxVolume,
        muted,
        setMuted,
        toggleMute,
        playSfx,
        lastPlayedCue,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
};

export function useAudio(): AudioContextValue {
  return useContext(AudioContext);
}
