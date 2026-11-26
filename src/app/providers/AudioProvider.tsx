import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CANONICAL_SFX_CUES,
  sfxEngine,
  type CanonicalSfxCue,
  type PlaySfxOptions,
  type SfxName,
} from '../../core/audio/sfx';
import { db } from '../../core/storage/db';
import { profileRepo } from '../../core/storage/repos/profileRepo';

export { CANONICAL_SFX_CUES, type CanonicalSfxCue, type PlaySfxOptions, type SfxName };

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

  useEffect(() => {
    sfxEngine.init();
    sfxEngine.setVolume(sfxVolume);
    sfxEngine.setMuted(muted);

    if (typeof indexedDB !== 'undefined') {
      void Promise.all([
        profileRepo.get().catch(() => undefined),
        db.kv.get(KV_MUTE_KEY).catch(() => undefined),
      ])
        .then(([profile, mutedRow]) => {
          const kvMuted = typeof mutedRow?.value === 'boolean' ? mutedRow.value : null;
          if (profile && typeof profile.sfxVolume === 'number') {
            const vol = normalizeVolumeScale(profile.sfxVolume);
            if (vol > 0) {
              // Luôn giữ sfxVolume > 0 đã lưu ngay cả khi đang muted, để unmute nghe lại đúng mức cũ.
              setSfxVolumeState(vol);
              sfxEngine.setVolume(vol);
            } else if (kvMuted === null) {
              // Tương thích dữ liệu cũ từng ghi sfxVolume = 0 khi tắt tiếng: coi là muted nhưng giữ sfxVolume > 0.
              setMutedState(true);
              sfxEngine.setMuted(true);
            }
          }
          if (kvMuted !== null) {
            setMutedState(kvMuted);
            sfxEngine.setMuted(kvMuted);
          }
        })
        .catch(() => undefined);
    }
  }, []);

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
      if (clamped > 0) {
        setSfxVolumeState(clamped);
        sfxEngine.setVolume(clamped);
      }
      setMutedState(nextMuted);
      sfxEngine.setMuted(nextMuted);
      persistAudioState(clamped > 0 ? clamped : sfxVolume, nextMuted);
    },
    [sfxVolume, persistAudioState],
  );

  const setMuted = useCallback(
    (m: boolean) => {
      const effectiveVol = sfxVolume > 0 ? sfxVolume : DEFAULT_VOLUME;
      if (!m && sfxVolume <= 0) {
        setSfxVolumeState(effectiveVol);
        sfxEngine.setVolume(effectiveVol);
      }
      setMutedState(m);
      sfxEngine.setMuted(m);
      persistAudioState(effectiveVol, m);
    },
    [sfxVolume, persistAudioState],
  );

  const toggleMute = useCallback(() => {
    setMutedState((prev) => {
      const next = !prev;
      const effectiveVol = sfxVolume > 0 ? sfxVolume : DEFAULT_VOLUME;
      if (!next) {
        sfxEngine.setVolume(effectiveVol);
      }
      sfxEngine.setMuted(next);
      persistAudioState(effectiveVol, next);
      return next;
    });
  }, [sfxVolume, persistAudioState]);

  const playSfx = useCallback(
    (name: SfxName, options?: PlaySfxOptions) => {
      if (muted || sfxVolume <= 0) return;
      sfxEngine.play(name, options);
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
