/**
 * Bộ điều phối nhường âm lượng (auto-ducking) và phiên âm thanh dùng chung.
 *
 * Thứ bậc ưu tiên cứng:
 *   exam (tắt 100%) > speaking_mic (hạ 0% <= 80ms + pause trước getUserMedia)
 *   > listening (PC <= 12%, iOS pause) > vocab_tts (PC <= 12% hồi 400ms, iOS giữ nguyên -24 LUFS).
 *
 * QUAN TRỌNG (BA-11): TUYỆT ĐỐI KHÔNG import tĩnh `bgmEngine.ts` hay `ambientSynth.ts`
 * tại đây — các engine tải lười tự đăng ký qua `registerDuckHandler(fn)`.
 */

export type AudioPriorityReason = 'exam' | 'speaking_mic' | 'listening' | 'vocab_tts';

export interface DuckState {
  /** Lý do ưu tiên cao nhất đang giữ quyền, hoặc null nếu bình thường. */
  activeReason: AudioPriorityReason | null;
  /** Danh sách toàn bộ lý do đang hoạt động (sắp từ ưu tiên cao đến thấp). */
  activeReasons: readonly AudioPriorityReason[];
  /** Hệ số nhân gain trên PC (1.0 bình thường, 0.12 ducking, 0.0 cắt hẳn). */
  pcGainMultiplier: number;
  /** Thời gian ramp gain trên PC (ms): <= 80ms cho speaking_mic, 400ms khi hồi từ vocab_tts. */
  rampMs: number;
  /** Trên PC cần pause <audio> ngay lập tức (exam / speaking_mic). */
  pcShouldPause: boolean;
  /** Trên iOS cần pause lớp nhạc BGM (exam / speaking_mic / listening / readingCap). */
  iosShouldPauseBgm: boolean;
  /** Trên iOS cần pause lớp tiếng nền ambience (exam / speaking_mic / listening). */
  iosShouldPauseAmbience: boolean;
  /** Đang ở tuyến đọc/viết dài (R1/R2/R3/W1/W2/N4) cần hạ trần BGM <= 20%. */
  readingCap: boolean;
  /** Trần âm lượng tối đa trên PC theo luật nhịp đọc/viết (0.2 khi bật, 1.0 bình thường). */
  pcCeiling: number;
}

export type DuckHandler = (state: DuckState) => void;

const PRIORITY_RANK: Readonly<Record<AudioPriorityReason, number>> = {
  exam: 4,
  speaking_mic: 3,
  listening: 2,
  vocab_tts: 1,
};

export const READING_CAP_CEILING = 0.2;
export const DUCKED_GAIN_MULTIPLIER = 0.12;
export const SPEAKING_MIC_RAMP_MS = 60;
export const VOCAB_TTS_RESTORE_RAMP_MS = 400;

let nextLockId = 1;
const activeLocks = new Map<number, AudioPriorityReason>();
const handlers = new Set<DuckHandler>();
const longFormSources = new Set<string>();
let readingCapActive = false;
let lastActiveReason: AudioPriorityReason | null = null;

function getSortedActiveReasons(): AudioPriorityReason[] {
  const unique = new Set<AudioPriorityReason>(activeLocks.values());
  return Array.from(unique).sort((a, b) => PRIORITY_RANK[b] - PRIORITY_RANK[a]);
}

function buildDuckState(prevReason: AudioPriorityReason | null): DuckState {
  const activeReasons = getSortedActiveReasons();
  const activeReason = activeReasons[0] ?? null;
  const pcCeiling = readingCapActive ? READING_CAP_CEILING : 1;

  if (activeReason === 'exam') {
    return {
      activeReason,
      activeReasons,
      pcGainMultiplier: 0,
      rampMs: 50,
      pcShouldPause: true,
      iosShouldPauseBgm: true,
      iosShouldPauseAmbience: true,
      readingCap: readingCapActive,
      pcCeiling,
    };
  }

  if (activeReason === 'speaking_mic') {
    return {
      activeReason,
      activeReasons,
      pcGainMultiplier: 0,
      rampMs: SPEAKING_MIC_RAMP_MS,
      pcShouldPause: true,
      iosShouldPauseBgm: true,
      iosShouldPauseAmbience: true,
      readingCap: readingCapActive,
      pcCeiling,
    };
  }

  if (activeReason === 'listening') {
    return {
      activeReason,
      activeReasons,
      pcGainMultiplier: DUCKED_GAIN_MULTIPLIER,
      rampMs: 120,
      pcShouldPause: false,
      iosShouldPauseBgm: true,
      iosShouldPauseAmbience: true,
      readingCap: readingCapActive,
      pcCeiling,
    };
  }

  if (activeReason === 'vocab_tts') {
    return {
      activeReason,
      activeReasons,
      pcGainMultiplier: DUCKED_GAIN_MULTIPLIER,
      rampMs: 100,
      pcShouldPause: false,
      // iOS giữ nguyên nền -24 LUFS khi nghe từng thẻ từ, trừ khi route đọc/viết đang tắt lớp nhạc
      iosShouldPauseBgm: readingCapActive,
      iosShouldPauseAmbience: false,
      readingCap: readingCapActive,
      pcCeiling,
    };
  }

  const restoreRamp =
    prevReason === 'vocab_tts' || prevReason === 'listening'
      ? VOCAB_TTS_RESTORE_RAMP_MS
      : prevReason === 'speaking_mic' || prevReason === 'exam'
      ? 250
      : 180;

  return {
    activeReason: null,
    activeReasons,
    pcGainMultiplier: 1,
    rampMs: restoreRamp,
    pcShouldPause: false,
    iosShouldPauseBgm: readingCapActive,
    iosShouldPauseAmbience: false,
    readingCap: readingCapActive,
    pcCeiling,
  };
}

function emitDuckState(): void {
  const state = buildDuckState(lastActiveReason);
  lastActiveReason = state.activeReason;
  for (const fn of handlers) {
    try {
      fn(state);
    } catch {
      // Một handler lỗi không được chặn các handler khác (đặc biệt khi speaking_mic chuẩn bị mở mic)
    }
  }
}

/**
 * Chiếm quyền ưu tiên âm thanh và trả về hàm `release()` an toàn khi gọi lặp (idempotent).
 * Phải luôn gọi `release()` ở mọi nhánh thoát (`catch`, `stop`, `cancel`, `dispose`, unmount).
 */
export function acquireAudioPriority(reason: AudioPriorityReason): () => void {
  const id = nextLockId++;
  activeLocks.set(id, reason);
  emitDuckState();

  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (activeLocks.delete(id)) {
      emitDuckState();
    }
  };
}

/**
 * Đăng ký callback nhận trạng thái ducking (dành cho `bgmEngine` & `ambientSynth` nạp lười).
 * Gọi ngay một lần với trạng thái hiện hành để engine mới nạp tôn trọng khóa sẵn có.
 */
export function registerDuckHandler(handler: DuckHandler): () => void {
  handlers.add(handler);
  try {
    handler(getCurrentDuckState());
  } catch {
    // ignore
  }
  return () => {
    handlers.delete(handler);
  };
}

export function getCurrentDuckState(): DuckState {
  return buildDuckState(lastActiveReason);
}

export function getActiveAudioPriority(): AudioPriorityReason | null {
  return getSortedActiveReasons()[0] ?? null;
}

/**
 * Bật/tắt luật nhịp Đọc/Viết (R1/R2/R3/W1/W2/N4):
 * - PC: hạ trần BGM <= 20%
 * - iOS: tạm dừng lớp nhạc, giữ nguyên lớp tiếng nền
 */
export function setReadingCap(active: boolean): void {
  const next = Boolean(active);
  if (readingCapActive === next) return;
  readingCapActive = next;
  emitDuckState();
}

export function isReadingCapActive(): boolean {
  return readingCapActive;
}

/**
 * Đánh dấu một nguồn phát dài (BGM / synth / trackPlayer) đang phát hay đã dừng
 * để `syncAudioSession()` tự quyết định `'playback'` vs `'ambient'` mà không cần import tĩnh.
 */
export function setLongFormPlaybackActive(sourceId: string, active: boolean): void {
  if (active) {
    longFormSources.add(sourceId);
  } else {
    longFormSources.delete(sourceId);
  }
}

export function hasActiveLongFormPlayback(): boolean {
  return longFormSources.size > 0;
}

interface NavigatorWithAudioSession {
  audioSession?: { type: string };
}

/**
 * Đồng bộ Safari iOS 17+ `navigator.audioSession.type`:
 * - Có phát dài (`bgm` / `ambientSynth` / `trackPlayer`) -> `'playback'`
 * - Chỉ hiệu ứng ngắn -> `'ambient'` (không cắt Spotify/nhạc ngoài của người học)
 * - TUYỆT ĐỐI CẤM `'transient'` / `'transient-solo'` (WebKit Bug 264473).
 */
export function syncAudioSession(hasLongFormPlayback?: boolean): 'ambient' | 'playback' | null {
  const wantPlayback =
    typeof hasLongFormPlayback === 'boolean' ? hasLongFormPlayback : hasActiveLongFormPlayback();
  const target: 'ambient' | 'playback' = wantPlayback ? 'playback' : 'ambient';

  if (typeof navigator === 'undefined') return null;
  try {
    const nav = navigator as unknown as NavigatorWithAudioSession;
    if (nav.audioSession) {
      if (nav.audioSession.type !== target) {
        nav.audioSession.type = target;
      }
      return target;
    }
    return null;
  } catch {
    return null;
  }
}

/** Chỉ dành cho unit test dọn sạch trạng thái singleton giữa các ca. */
export function resetDuckingCoordinatorForTests(): void {
  activeLocks.clear();
  handlers.clear();
  longFormSources.clear();
  readingCapActive = false;
  lastActiveReason = null;
  nextLockId = 1;
}
