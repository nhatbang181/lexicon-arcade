import React, {
  Suspense,
  createContext,
  lazy,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Play, X } from 'lucide-react';
import { db } from '../../core/storage/db';
import {
  acquireAudioPriority,
  registerDuckHandler,
  setReadingCap,
  type DuckState,
} from '../../core/audio/duckingCoordinator';
import type { BgmEngine } from '../../core/audio/bgmEngine';
import type { AmbientSynth } from '../../core/audio/ambientSynth';
import { getRuntimeFxTier, subscribeFxTier } from '../../design/fx/fxTier';
import { setJuiceLevel, setJuiceRuntimeSignals } from '../../design/juice';
import {
  ATMOSPHERE_PRESETS,
  DEFAULT_ATMOSPHERE_PREFS,
  migrateAtmosphereId,
  migrateAtmospherePrefs,
  type AtmosphereId,
  type AtmospherePrefs,
} from '../../design/atmosphere/types';
import { useTheme } from './ThemeProvider';

const LazyAtmosphereDrawer = lazy(() =>
  import('../../design/atmosphere/AtmosphereDrawer').then((m) => ({
    default: m.AtmosphereDrawer,
  })),
);

const LazySkinPicker = lazy(() =>
  import('../../design/shell/SkinPicker').then((m) => ({
    default: m.SkinPicker,
  })),
);

export const ATMOSPHERE_KV_KEY = 'atmosphere_prefs';
export const ATMOSPHERE_LS_KEY = 'lexicon:atmosphere';

const READING_WRITING_GAME_IDS = new Set(['r1', 'r2', 'r3', 'w1', 'w2', 'n4']);

export type AtmosphereAudioStatus = 'standard' | 'idle' | 'playing' | 'blocked' | 'ducked';

export interface AtmosphereNotice {
  id: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface AtmosphereContextValue {
  prefs: AtmospherePrefs;
  effectiveAtmosphere: AtmosphereId;
  examLock: boolean;
  setExamLock: (locked: boolean, source?: string) => void;
  setReadingRoute: (gameId: string | null) => void;
  isReadingRoute: boolean;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  skinPickerOpen: boolean;
  openSkinPicker: () => void;
  closeSkinPicker: () => void;
  updatePrefs: (patch: Partial<AtmospherePrefs>) => void;
  setAtmosphere: (id: AtmosphereId) => void;
  canSoftwareVolume: boolean;
  isAudioPlaying: boolean;
  isDucked: boolean;
  currentTrackTitle: string | null;
  needsGestureResume: boolean;
  audioStatus: AtmosphereAudioStatus;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  resumeFromGesture: () => void;
  notice: AtmosphereNotice | null;
  dismissNotice: () => void;
}

function detectCanSoftwareVolumeInline(): boolean {
  if (typeof Audio === 'undefined') return false;
  try {
    const probe = new Audio();
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}

function normalizePrefs(raw: unknown): AtmospherePrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ATMOSPHERE_PREFS };
  return migrateAtmospherePrefs(raw as Partial<Record<string, unknown>>);
}

function readInitialPrefs(): AtmospherePrefs {
  try {
    const saved =
      typeof localStorage !== 'undefined' ? localStorage.getItem(ATMOSPHERE_LS_KEY) : null;
    if (saved) {
      const { id, migratedFrom } = migrateAtmosphereId(saved);
      return {
        ...DEFAULT_ATMOSPHERE_PREFS,
        atmosphere: id,
        focusNoise: migratedFrom === 'brainwave' ? true : DEFAULT_ATMOSPHERE_PREFS.focusNoise,
      };
    }
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-atmosphere');
    if (attr) {
      const { id, migratedFrom } = migrateAtmosphereId(attr);
      return {
        ...DEFAULT_ATMOSPHERE_PREFS,
        atmosphere: id,
        focusNoise: migratedFrom === 'brainwave' ? true : DEFAULT_ATMOSPHERE_PREFS.focusNoise,
      };
    }
  }
  return { ...DEFAULT_ATMOSPHERE_PREFS };
}

const AtmosphereContext = createContext<AtmosphereContextValue>({
  prefs: DEFAULT_ATMOSPHERE_PREFS,
  effectiveAtmosphere: 'standard',
  examLock: false,
  setExamLock: () => undefined,
  setReadingRoute: () => undefined,
  isReadingRoute: false,
  drawerOpen: false,
  openDrawer: () => undefined,
  closeDrawer: () => undefined,
  toggleDrawer: () => undefined,
  skinPickerOpen: false,
  openSkinPicker: () => undefined,
  closeSkinPicker: () => undefined,
  updatePrefs: () => undefined,
  setAtmosphere: () => undefined,
  canSoftwareVolume: true,
  isAudioPlaying: false,
  isDucked: false,
  currentTrackTitle: null,
  needsGestureResume: false,
  audioStatus: 'standard',
  togglePlay: () => undefined,
  nextTrack: () => undefined,
  prevTrack: () => undefined,
  resumeFromGesture: () => undefined,
  notice: null,
  dismissNotice: () => undefined,
});

export const AtmosphereProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme } = useTheme();
  const [prefs, setPrefs] = useState<AtmospherePrefs>(readInitialPrefs);
  const [examLockSources, setExamLockSources] = useState<string[]>([]);
  const [isReadingRoute, setIsReadingRoute] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerEverOpened, setDrawerEverOpened] = useState(false);
  const [skinPickerOpen, setSkinPickerOpen] = useState(false);
  const [skinPickerEverOpened, setSkinPickerEverOpened] = useState(false);
  const [canSoftwareVolume] = useState<boolean>(detectCanSoftwareVolumeInline);

  // Trạng thái phát thực tế đồng bộ từ engine tải lười
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const [synthPlaying, setSynthPlaying] = useState(false);
  const [currentTrackTitle, setCurrentTrackTitle] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [synthStuck, setSynthStuck] = useState(false);
  const [bgmLoadError, setBgmLoadError] = useState(false);
  const [duckState, setDuckState] = useState<DuckState | null>(null);
  const [notice, setNotice] = useState<AtmosphereNotice | null>(null);

  const prefsRef = useRef<AtmospherePrefs>(prefs);
  prefsRef.current = prefs;
  const userMutatedRef = useRef(false);

  const bgmRef = useRef<BgmEngine | null>(null);
  const bgmUnsubRef = useRef<(() => void) | null>(null);
  const synthRef = useRef<AmbientSynth | null>(null);
  const synthStuckUnsubRef = useRef<(() => void) | null>(null);
  const sfxLoadedRef = useRef(false);

  const examPriorityReleaseRef = useRef<(() => void) | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const phonkHintShownRef = useRef(false);
  const fpsNoticeShownRef = useRef(false);
  const fallbackNoticeForSpaceRef = useRef<string | null>(null);
  const pausedByHiddenBgmRef = useRef(false);
  const pausedByHiddenSynthRef = useRef(false);

  const examLock = examLockSources.length > 0;
  const effectiveAtmosphere: AtmosphereId = examLock ? 'standard' : prefs.atmosphere;

  const showNotice = useCallback(
    (text: string, opts?: { actionLabel?: string; onAction?: () => void; durationMs?: number }) => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      setNotice({
        id: `${Date.now()}`,
        text,
        actionLabel: opts?.actionLabel,
        onAction: opts?.onAction,
      });
      noticeTimerRef.current = window.setTimeout(() => {
        noticeTimerRef.current = null;
        setNotice(null);
      }, opts?.durationMs ?? 4000);
    },
    [],
  );

  const dismissNotice = useCallback(() => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setNotice(null);
  }, []);

  // Nạp lười bgmEngine chỉ khi rời Bản 0
  const ensureBgmEngine = useCallback(async (): Promise<BgmEngine> => {
    if (bgmRef.current) return bgmRef.current;
    const mod = await import('../../core/audio/bgmEngine');
    const eng = mod.getBgmEngine();
    bgmRef.current = eng;
    if (!bgmUnsubRef.current) {
      bgmUnsubRef.current = eng.subscribe((st) => {
        setBgmPlaying(st.isPlaying);
        setCurrentTrackTitle(st.currentTrack?.title ?? null);
        setAutoplayBlocked(st.autoplayBlocked);
        setBgmLoadError(st.loadError);
      });
    }
    return eng;
  }, []);

  // Nạp lười ambientSynth chỉ khi rời Bản 0
  const ensureAmbientSynth = useCallback(async (): Promise<AmbientSynth> => {
    if (synthRef.current) return synthRef.current;
    const mod = await import('../../core/audio/ambientSynth');
    const synth = mod.getAmbientSynth();
    synthRef.current = synth;
    if (!synthStuckUnsubRef.current) {
      synthStuckUnsubRef.current = synth.onStuck(() => {
        setSynthStuck(true);
      });
    }
    return synth;
  }, []);

  // Nạp cấu hình đã lưu từ db.kv['atmosphere_prefs']
  useEffect(() => {
    let active = true;
    if (typeof indexedDB === 'undefined') return;
    void db.kv
      .get(ATMOSPHERE_KV_KEY)
      .then((row) => {
        if (!active || userMutatedRef.current || !row?.value) return;
        const hydrated = normalizePrefs(row.value);
        setPrefs(hydrated);
        try {
          localStorage?.setItem(ATMOSPHERE_LS_KEY, hydrated.atmosphere);
        } catch {
          // ignore
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Lắng nghe trạng thái nhường âm lượng (ducking)
  useEffect(() => {
    return registerDuckHandler((state) => {
      setDuckState(state);
    });
  }, []);

  // Đồng bộ thuộc tính DOM (data-atmosphere, data-exam-lock, data-mode, theme-color)
  // Cưỡng chế tạm thời khi examLock === true mà KHÔNG ghi đè db.kv / localStorage
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (examLock) {
      root.setAttribute('data-exam-lock', 'true');
    } else {
      root.removeAttribute('data-exam-lock');
    }
    if (root.getAttribute('data-atmosphere') !== effectiveAtmosphere) {
      root.setAttribute('data-atmosphere', effectiveAtmosphere);
    }
    const wantExamMode = examLock || (effectiveAtmosphere === 'standard' && theme === 'exam');
    if (wantExamMode) {
      root.setAttribute('data-mode', 'exam');
    } else {
      root.removeAttribute('data-mode');
    }

    // Cập nhật màu thanh trạng thái trình duyệt từ biến CSS của bảng màu đang áp dụng (0 màu cứng)
    try {
      const bg = getComputedStyle(root).getPropertyValue('--color-bg').trim();
      if (bg) {
        const metas = document.querySelectorAll('meta[name="theme-color"]');
        metas.forEach((m) => m.setAttribute('content', bg));
      }
    } catch {
      // ignore in jsdom without full CSS
    }
  }, [effectiveAtmosphere, examLock, theme]);

  // Đồng bộ hồ sơ hiệu ứng âm thanh theo chủ đề (nạp lười để không kéo vào gói khởi động)
  useEffect(() => {
    if (effectiveAtmosphere === 'standard' && !sfxLoadedRef.current) {
      return;
    }
    sfxLoadedRef.current = true;
    void import('../../core/audio/sfx')
      .then(({ sfxEngine }) => {
        void sfxEngine.setAtmosphereProfile(effectiveAtmosphere);
      })
      .catch(() => undefined);
  }, [effectiveAtmosphere]);

  // Khóa ưu tiên âm thanh khi examLock bật (X1 / ?mode=exam)
  const prevExamLockRef = useRef(false);
  useEffect(() => {
    if (examLock && !prevExamLockRef.current) {
      prevExamLockRef.current = true;
      examPriorityReleaseRef.current?.();
      examPriorityReleaseRef.current = acquireAudioPriority('exam');
      const cur = prefsRef.current;
      if (
        (cur.atmosphere !== 'standard' && (cur.bgmEnabled || cur.ambienceEnabled)) ||
        cur.focusNoise
      ) {
        showNotice('Vô phòng thi rồi, nhạc nghỉ xíu');
      }
    } else if (!examLock && prevExamLockRef.current) {
      prevExamLockRef.current = false;
      examPriorityReleaseRef.current?.();
      examPriorityReleaseRef.current = null;
    }
  }, [examLock, showNotice]);

  // Cleanup khi unmount toàn provider
  useEffect(() => {
    return () => {
      examPriorityReleaseRef.current?.();
      examPriorityReleaseRef.current = null;
      bgmUnsubRef.current?.();
      bgmUnsubRef.current = null;
      synthStuckUnsubRef.current?.();
      synthStuckUnsubRef.current = null;
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      setReadingCap(false);
    };
  }, []);

  const persistPrefs = useCallback((next: AtmospherePrefs) => {
    try {
      localStorage?.setItem(ATMOSPHERE_LS_KEY, next.atmosphere);
    } catch {
      // ignore
    }
    if (typeof indexedDB !== 'undefined') {
      void db.kv.put({ key: ATMOSPHERE_KV_KEY, value: next }).catch(() => undefined);
    }
  }, []);

  const updatePrefs = useCallback(
    (patch: Partial<AtmospherePrefs>) => {
      userMutatedRef.current = true;
      setPrefs((prev) => {
        const synced: Partial<AtmospherePrefs> = { ...patch };
        if (patch.juiceLevel !== undefined && patch.ultraSmooth === undefined) {
          synced.ultraSmooth = patch.juiceLevel !== 'full';
        } else if (patch.ultraSmooth !== undefined && patch.juiceLevel === undefined) {
          synced.juiceLevel = patch.ultraSmooth ? 'light' : 'full';
        }
        const next = normalizePrefs({ ...prev, ...synced });
        persistPrefs(next);
        return next;
      });
    },
    [persistPrefs],
  );

  const setAtmosphere = useCallback(
    (id: AtmosphereId) => {
      fallbackNoticeForSpaceRef.current = null;
      setBgmLoadError(false);
      setAutoplayBlocked(false);
      setSynthStuck(false);
      if (id !== 'phonk') {
        phonkHintShownRef.current = false;
      }
      updatePrefs({ atmosphere: id });
    },
    [updatePrefs],
  );

  const setExamLock = useCallback((locked: boolean, source = 'default') => {
    setExamLockSources((prev) => {
      if (locked) {
        return prev.includes(source) ? prev : [...prev, source];
      }
      if (!prev.includes(source)) return prev;
      return prev.filter((item) => item !== source);
    });
  }, []);

  const setReadingRoute = useCallback((gameId: string | null) => {
    const normalized = gameId ? gameId.toLowerCase() : '';
    const active = READING_WRITING_GAME_IDS.has(normalized);
    setIsReadingRoute(active);
    setReadingCap(active);
    if (!active) {
      phonkHintShownRef.current = false;
    }
  }, []);

  // Gợi ý nhẹ 4s khi Phonk gặp bài đọc/viết dài (R1/R2/R3/W1/W2/N4)
  useEffect(() => {
    if (isReadingRoute && effectiveAtmosphere === 'phonk' && !examLock && !phonkHintShownRef.current) {
      phonkHintShownRef.current = true;
      showNotice('Bài đọc dài nè, nhạc nhỏ lại xíu', {
        actionLabel: 'Lofi quán quen',
        onAction: () => {
          setAtmosphere('lofi');
          dismissNotice();
        },
        durationMs: 4000,
      });
    }
  }, [isReadingRoute, effectiveAtmosphere, examLock, showNotice, setAtmosphere, dismissNotice]);

  // Đồng bộ engine phát nhạc / tiếng nền / tiếng ồn tập trung (dùng chung ở mọi skin)
  useEffect(() => {
    let cancelled = false;

    if (examLock) {
      bgmRef.current?.stop();
      synthRef.current?.stop();
      setBgmPlaying(false);
      setSynthPlaying(false);
      setCurrentTrackTitle(null);
      setAutoplayBlocked(false);
      setSynthStuck(false);
      setBgmLoadError(false);
      return;
    }

    const activePreset = ATMOSPHERE_PRESETS[effectiveAtmosphere];
    const wantBgm = activePreset.hasBgmPlaylist && prefs.bgmEnabled;
    const wantAmbience = activePreset.hasAmbience && prefs.ambienceEnabled;
    const wantFocusNoise = prefs.focusNoise;

    if (!wantBgm && !wantAmbience && !wantFocusNoise) {
      bgmRef.current?.stop();
      synthRef.current?.stop();
      setBgmPlaying(false);
      setSynthPlaying(false);
      if (!activePreset.hasBgmPlaylist) {
        setCurrentTrackTitle(null);
      }
      setAutoplayBlocked(false);
      setSynthStuck(false);
      setBgmLoadError(false);
      return;
    }

    const syncAudio = async () => {
      if (wantFocusNoise) {
        const synth = await ensureAmbientSynth();
        if (cancelled) return;
        const ok = await synth.startNoise({
          noiseColor: prefs.noiseColor,
          beatMode: prefs.beatMode,
          wearingHeadphones: prefs.wearingHeadphones,
          volume: prefs.ambienceVolume,
        });
        if (!cancelled) setSynthPlaying(ok);
      } else if (synthRef.current && synthRef.current.getState().mode === 'noise') {
        synthRef.current.stop();
        setSynthPlaying(false);
      }

      if (wantBgm || wantAmbience) {
        const eng = await ensureBgmEngine();
        if (cancelled) return;
        await eng.configure({
          atmosphere: effectiveAtmosphere,
          bgmEnabled: wantBgm,
          ambienceEnabled: wantAmbience,
          bgmVolume: prefs.bgmVolume,
          ambienceVolume: prefs.ambienceVolume,
        });
      } else if (bgmRef.current) {
        bgmRef.current.stop();
        setBgmPlaying(false);
      }
    };

    void syncAudio().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [
    examLock,
    effectiveAtmosphere,
    prefs.bgmEnabled,
    prefs.ambienceEnabled,
    prefs.bgmVolume,
    prefs.ambienceVolume,
    prefs.focusNoise,
    prefs.noiseColor,
    prefs.beatMode,
    prefs.wearingHeadphones,
    ensureAmbientSynth,
    ensureBgmEngine,
  ]);

  // Rơi mượt sang tiếng nền tổng hợp 0 KB khi nhạc chưa tải được
  useEffect(() => {
    if (!bgmLoadError || examLock || effectiveAtmosphere === 'standard') return;
    if (fallbackNoticeForSpaceRef.current === effectiveAtmosphere) return;
    fallbackNoticeForSpaceRef.current = effectiveAtmosphere;
    showNotice('Nhạc chưa tải được, nghe tiếng nền đỡ nha');
    if (effectiveAtmosphere === 'lofi') {
      void ensureAmbientSynth()
        .then((synth) => synth.startFallback('rain', prefsRef.current.ambienceVolume))
        .then((ok) => setSynthPlaying(ok))
        .catch(() => undefined);
    }
  }, [bgmLoadError, examLock, effectiveAtmosphere, ensureAmbientSynth, showNotice]);

  // Tôn trọng công tắc "Qua tab khác vẫn phát" (mặc định FALSE)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => {
      const cur = prefsRef.current;
      if (document.hidden) {
        if (!cur.playInBackground) {
          if (bgmRef.current?.getState().isPlaying) {
            pausedByHiddenBgmRef.current = true;
            bgmRef.current.pause();
          }
          if (synthRef.current?.getState().isPlaying) {
            pausedByHiddenSynthRef.current = true;
            synthRef.current.stop();
            setSynthPlaying(false);
          }
        }
      } else {
        if (examLock) return;
        if (pausedByHiddenBgmRef.current) {
          pausedByHiddenBgmRef.current = false;
          void bgmRef.current?.resume().catch(() => undefined);
        }
        if (pausedByHiddenSynthRef.current) {
          pausedByHiddenSynthRef.current = false;
          if (cur.focusNoise && synthRef.current) {
            void synthRef.current
              .startNoise({
                noiseColor: cur.noiseColor,
                beatMode: cur.beatMode,
                wearingHeadphones: cur.wearingHeadphones,
                volume: cur.ambienceVolume,
              })
              .then((ok) => setSynthPlaying(ok))
              .catch(() => undefined);
          }
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [examLock]);

  // Hẹn tắt nhạc (25 / 50 phút)
  const isAudioPlaying = !examLock && (bgmPlaying || synthPlaying);

  // Đồng bộ môi trường sống của Juice Bus với AtmosphereProvider (G16/G17/G18)
  useEffect(() => {
    setJuiceLevel(prefs.juiceLevel);
    setJuiceRuntimeSignals({
      skin: effectiveAtmosphere,
      juiceLevel: prefs.juiceLevel,
      examLock,
      bgmPlaying: isAudioPlaying,
      calm: false,
    });
  }, [effectiveAtmosphere, prefs.juiceLevel, examLock, isAudioPlaying]);

  useEffect(() => {
    if (prefs.sleepTimerMin <= 0 || !isAudioPlaying) return;
    const timer = window.setTimeout(() => {
      bgmRef.current?.fadeOutAndStop();
      synthRef.current?.stop();
      setSynthPlaying(false);
      updatePrefs({ bgmEnabled: false, ambienceEnabled: false, focusNoise: false, sleepTimerMin: 0 });
    }, prefs.sleepTimerMin * 60_000);
    return () => window.clearTimeout(timer);
  }, [prefs.sleepTimerMin, isAudioPlaying, updatePrefs]);

  // Thông báo dịu nếu máy tự hạ bậc hiệu năng
  useEffect(() => {
    return subscribeFxTier(() => {
      if (
        getRuntimeFxTier() === 'low' &&
        effectiveAtmosphere !== 'standard' &&
        !prefsRef.current.ultraSmooth &&
        !fpsNoticeShownRef.current
      ) {
        fpsNoticeShownRef.current = true;
        showNotice('Máy hơi nóng, mình tắt bớt hiệu ứng nha');
      }
    });
  }, [effectiveAtmosphere, showNotice]);

  const togglePlay = useCallback(() => {
    if (examLock) return;
    const cur = prefsRef.current;
    const preset = ATMOSPHERE_PRESETS[effectiveAtmosphere];
    if (isAudioPlaying) {
      updatePrefs({ bgmEnabled: false, ambienceEnabled: false, focusNoise: false });
      return;
    }
    if (preset.hasBgmPlaylist) {
      updatePrefs({ bgmEnabled: true });
      if (cur.bgmEnabled) {
        void bgmRef.current?.resume().catch(() => undefined);
      }
    } else {
      updatePrefs({ focusNoise: true });
      if (cur.focusNoise) {
        void synthRef.current?.resumeFromGesture().catch(() => undefined);
      }
    }
  }, [examLock, effectiveAtmosphere, isAudioPlaying, updatePrefs]);

  const nextTrack = useCallback(() => {
    if (examLock || !ATMOSPHERE_PRESETS[effectiveAtmosphere].hasBgmPlaylist) {
      return;
    }
    if (!prefsRef.current.bgmEnabled) {
      updatePrefs({ bgmEnabled: true });
      return;
    }
    void ensureBgmEngine()
      .then((eng) => eng.next())
      .catch(() => undefined);
  }, [examLock, effectiveAtmosphere, ensureBgmEngine, updatePrefs]);

  const prevTrack = useCallback(() => {
    if (examLock || !ATMOSPHERE_PRESETS[effectiveAtmosphere].hasBgmPlaylist) {
      return;
    }
    if (!prefsRef.current.bgmEnabled) {
      updatePrefs({ bgmEnabled: true });
      return;
    }
    void ensureBgmEngine()
      .then((eng) => eng.prev())
      .catch(() => undefined);
  }, [examLock, effectiveAtmosphere, ensureBgmEngine, updatePrefs]);

  const resumeFromGesture = useCallback(() => {
    if (examLock) return;
    setAutoplayBlocked(false);
    setSynthStuck(false);
    void bgmRef.current?.resume().catch(() => undefined);
    void synthRef.current
      ?.resumeFromGesture()
      .then((ok) => {
        if (ok) setSynthPlaying(true);
      })
      .catch(() => undefined);
  }, [examLock]);

  const openDrawer = useCallback(() => {
    setDrawerEverOpened(true);
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const toggleDrawer = useCallback(() => {
    setDrawerEverOpened(true);
    setDrawerOpen((prev) => !prev);
  }, []);

  const openSkinPicker = useCallback(() => {
    setDrawerOpen(false);
    setSkinPickerEverOpened(true);
    setSkinPickerOpen(true);
  }, []);

  const closeSkinPicker = useCallback(() => {
    setSkinPickerOpen(false);
  }, []);

  const isDucked = Boolean(
    duckState &&
      (duckState.activeReason !== null || duckState.readingCap),
  );
  const needsGestureResume = !examLock && (autoplayBlocked || synthStuck);

  const audioStatus: AtmosphereAudioStatus = useMemo(() => {
    if (examLock) return 'standard';
    if (needsGestureResume) return 'blocked';
    if (isAudioPlaying && isDucked) return 'ducked';
    if (isAudioPlaying) return 'playing';
    if (effectiveAtmosphere === 'standard') return 'standard';
    return 'idle';
  }, [examLock, effectiveAtmosphere, needsGestureResume, isAudioPlaying, isDucked]);

  const value = useMemo<AtmosphereContextValue>(
    () => ({
      prefs,
      effectiveAtmosphere,
      examLock,
      setExamLock,
      setReadingRoute,
      isReadingRoute,
      drawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      skinPickerOpen,
      openSkinPicker,
      closeSkinPicker,
      updatePrefs,
      setAtmosphere,
      canSoftwareVolume,
      isAudioPlaying,
      isDucked,
      currentTrackTitle,
      needsGestureResume,
      audioStatus,
      togglePlay,
      nextTrack,
      prevTrack,
      resumeFromGesture,
      notice,
      dismissNotice,
    }),
    [
      prefs,
      effectiveAtmosphere,
      examLock,
      setExamLock,
      setReadingRoute,
      isReadingRoute,
      drawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      skinPickerOpen,
      openSkinPicker,
      closeSkinPicker,
      updatePrefs,
      setAtmosphere,
      canSoftwareVolume,
      isAudioPlaying,
      isDucked,
      currentTrackTitle,
      needsGestureResume,
      audioStatus,
      togglePlay,
      nextTrack,
      prevTrack,
      resumeFromGesture,
      notice,
      dismissNotice,
    ],
  );

  return (
    <AtmosphereContext.Provider value={value}>
      {children}

      {/* Chip nổi "Chạm để nghe tiếp" khi bị chặn tự phát hoặc kẹt âm thanh sau khi mở lại tab */}
      {needsGestureResume && (
        <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6" style={{ zIndex: 65 }}>
          <button
            type="button"
            onClick={resumeFromGesture}
            data-testid="atmosphere-resume-chip"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full border text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-partial)',
              color: 'var(--color-text)',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <Play className="w-4 h-4 shrink-0" style={{ color: 'var(--color-partial)' }} />
            <span>Chạm để nghe tiếp</span>
          </button>
        </div>
      )}

      {/* Gợi ý nhẹ 4s (vị trí cố định không làm nhảy bố cục) */}
      {notice && !needsGestureResume && (
        <div
          role="status"
          aria-live="polite"
          data-testid="atmosphere-notice"
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 max-w-[340px] rounded-[var(--radius-md)] border px-3.5 py-2.5 flex items-center gap-2.5"
          style={{
            zIndex: 65,
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-info)',
            color: 'var(--color-text)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <span className="text-xs sm:text-sm font-medium leading-snug flex-1">{notice.text}</span>
          {notice.actionLabel && notice.onAction && (
            <button
              type="button"
              onClick={notice.onAction}
              className="shrink-0 min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--color-info)',
                color: 'var(--color-on-accent)',
              }}
            >
              {notice.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={dismissNotice}
            aria-label="Đóng thông báo"
            className="shrink-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-sm)] cursor-pointer"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Ngăn kéo Không gian học nạp lười chỉ khi người học bấm mở lần đầu */}
      {drawerEverOpened && (
        <Suspense fallback={null}>
          <LazyAtmosphereDrawer />
        </Suspense>
      )}

      {/* Bộ chọn 4 sân chơi toàn màn hình nạp lười khi người học mở */}
      {skinPickerEverOpened && (
        <Suspense fallback={null}>
          <LazySkinPicker
            open={skinPickerOpen}
            onClose={closeSkinPicker}
            inPlaySession={
              typeof window !== 'undefined' && window.location.hash.startsWith('#/play/')
            }
          />
        </Suspense>
      )}
    </AtmosphereContext.Provider>
  );
};

export function useAtmosphere(): AtmosphereContextValue {
  return useContext(AtmosphereContext);
}
