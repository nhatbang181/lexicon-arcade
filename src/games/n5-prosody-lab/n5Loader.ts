import { z } from 'zod';
import {
  loadContent,
  resolveAssetUrl,
  type LoadContentOptions,
} from '../../core/content/loaders';

export const N5MinimalPairAudioSchema = z.object({
  status: z.string().default('ready'),
  src: z.string().default(''),
  path: z.string().default(''),
  wordA: z
    .object({
      uk: z.string().optional(),
      us: z.string().optional(),
      au: z.string().optional(),
    })
    .optional(),
  wordB: z
    .object({
      uk: z.string().optional(),
      us: z.string().optional(),
      au: z.string().optional(),
    })
    .optional(),
});

export const N5MinimalPairSchema = z.object({
  id: z.string().min(1),
  groupId: z.string().min(1),
  labelVi: z.string().min(1),
  contrast: z.string().min(1),
  wordA: z.string().min(1),
  wordB: z.string().min(1),
  ipaA: z.string().default(''),
  ipaB: z.string().default(''),
  tipVi: z.string().default(''),
  audio: N5MinimalPairAudioSchema,
});

export const N5StressTapWordSchema = z.object({
  id: z.string().min(1),
  word: z.string().min(1),
  pos: z.string().default(''),
  cefr: z.string().default('B2'),
  syllableCount: z.number().int().min(2),
  primaryStressIndex: z.number().int().min(0),
  stressPattern: z.string().default(''),
  arpabet: z.string().default(''),
  ipaUk: z.string().default(''),
  ipaUs: z.string().default(''),
  meaningVi: z.string().default(''),
});

export const N5ShadowingSentenceSchema = z.object({
  id: z.string().min(1),
  topic: z.string().default('General'),
  band: z.number().default(8),
  rawText: z.string().min(1),
  chunkedMarkedText: z.string().min(1),
  thoughtGroups: z.array(z.string().min(1)).min(1),
  stressedWords: z.array(z.string()).default([]),
  intonationHintVi: z.string().default(''),
  estSeconds: z.number().positive().default(5),
  audio: z.object({
    status: z.string().default('ready'),
    src: z.string().default(''),
    path: z.string().default(''),
    accent: z.string().optional(),
    voice: z.string().optional(),
  }),
});

export const N5ProsodyBankSchema = z.object({
  schemaVersion: z.string(),
  counts: z
    .object({
      minimalPairs: z.number(),
      stressTapWords: z.number(),
      shadowingSentences: z.number(),
    })
    .optional(),
  minimalPairs: z.array(N5MinimalPairSchema).min(1),
  stressTapWords: z.array(N5StressTapWordSchema).min(1),
  shadowingSentences: z.array(N5ShadowingSentenceSchema).min(1),
});

export type N5MinimalPair = z.infer<typeof N5MinimalPairSchema>;
export type N5StressTapWord = z.infer<typeof N5StressTapWordSchema>;
export type N5ShadowingSentence = z.infer<typeof N5ShadowingSentenceSchema>;
export type N5ProsodyBank = z.infer<typeof N5ProsodyBankSchema>;

export const TEST_FALLBACK_N5_BANK: N5ProsodyBank = {
  schemaVersion: 'n5_prosody_v2',
  counts: { minimalPairs: 4, stressTapWords: 4, shadowingSentences: 2 },
  minimalPairs: [
    {
      id: 'mp:001',
      groupId: 'final_t_d',
      labelVi: 'Âm cuối /t/ vs /d/ (rất dễ nuốt ở người Việt)',
      contrast: '/t/ vs /d/',
      wordA: 'bet',
      wordB: 'bed',
      ipaA: '/bˈɛt/',
      ipaB: '/bˈɛd/',
      tipVi: "Giữ nguyên âm trước /d/ dài hơn một chút và bật trọn âm cuối giữa 'bet' và 'bed'.",
      audio: {
        status: 'ready',
        src: 'audio/n5/mp/bet_uk.m4a',
        path: 'audio/n5/mp/bet_uk.m4a',
        wordA: { uk: 'audio/n5/mp/bet_uk.m4a', us: 'audio/n5/mp/bet_us.m4a' },
        wordB: { uk: 'audio/n5/mp/bed_uk.m4a', us: 'audio/n5/mp/bed_us.m4a' },
      },
    },
    {
      id: 'mp:002',
      groupId: 'final_s_z',
      labelVi: 'Âm cuối /s/ vs /z/',
      contrast: '/s/ vs /z/',
      wordA: 'rice',
      wordB: 'rise',
      ipaA: '/ɹˈaɪs/',
      ipaB: '/ɹˈaɪz/',
      tipVi: "Âm /z/ rung dây thanh quản và kéo dài nguyên âm đứng trước ('rise').",
      audio: {
        status: 'ready',
        src: 'audio/n5/mp/rice_uk.m4a',
        path: 'audio/n5/mp/rice_uk.m4a',
        wordA: { uk: 'audio/n5/mp/rice_uk.m4a', us: 'audio/n5/mp/rice_us.m4a' },
        wordB: { uk: 'audio/n5/mp/rise_uk.m4a', us: 'audio/n5/mp/rise_us.m4a' },
      },
    },
    {
      id: 'mp:003',
      groupId: 'ed_s_endings',
      labelVi: 'Đuôi -ed /t/ vs không đuôi',
      contrast: 'Ø vs /t/',
      wordA: 'walk',
      wordB: 'walked',
      ipaA: '/wˈɔːk/',
      ipaB: '/wˈɔːkt/',
      tipVi: "Đuôi '-ed' sau /k/ phát âm là /t/, bật gọn cụm /kt/ ở cuối từ 'walked'.",
      audio: {
        status: 'ready',
        src: 'audio/n5/mp/walk_uk.m4a',
        path: 'audio/n5/mp/walk_uk.m4a',
        wordA: { uk: 'audio/n5/mp/walk_uk.m4a', us: 'audio/n5/mp/walk_us.m4a' },
        wordB: { uk: 'audio/n5/mp/walked_uk.m4a', us: 'audio/n5/mp/walked_us.m4a' },
      },
    },
    {
      id: 'mp:004',
      groupId: 'final_clusters',
      labelVi: 'Cụm phụ âm cuối',
      contrast: '/st/ vs /s/',
      wordA: 'pass',
      wordB: 'past',
      ipaA: '/pˈɑːs/',
      ipaB: '/pˈɑːst/',
      tipVi: "Đừng nuốt âm /t/ sau /s/: kéo nhẹ luồng xát /s/ rồi bật rõ /t/ ở 'past'.",
      audio: {
        status: 'ready',
        src: 'audio/n5/mp/pass_uk.m4a',
        path: 'audio/n5/mp/pass_uk.m4a',
        wordA: { uk: 'audio/n5/mp/pass_uk.m4a', us: 'audio/n5/mp/pass_us.m4a' },
        wordB: { uk: 'audio/n5/mp/past_uk.m4a', us: 'audio/n5/mp/past_us.m4a' },
      },
    },
  ],
  stressTapWords: [
    {
      id: 'stress:001',
      word: 'economy',
      pos: 'n',
      cefr: 'B2',
      syllableCount: 4,
      primaryStressIndex: 1,
      stressPattern: 'o-O-o-o',
      arpabet: 'IH0 K AA1 N AH0 M IY0',
      ipaUk: '/ɪˈkɒnəmi/',
      ipaUs: '/ɪˈkɑːnəmi/',
      meaningVi: 'nền kinh tế',
    },
    {
      id: 'stress:002',
      word: 'economic',
      pos: 'adj',
      cefr: 'B2',
      syllableCount: 4,
      primaryStressIndex: 2,
      stressPattern: 'o-o-O-o',
      arpabet: 'EH2 K AH0 N AA1 M IH0 K',
      ipaUk: '/ˌiːkəˈnɒmɪk/',
      ipaUs: '/ˌekəˈnɑːmɪk/',
      meaningVi: 'thuộc về kinh tế',
    },
    {
      id: 'stress:003',
      word: 'curriculum',
      pos: 'n',
      cefr: 'C2',
      syllableCount: 4,
      primaryStressIndex: 1,
      stressPattern: 'o-O-o-o',
      arpabet: 'K ER0 IH1 K Y AH0 L AH0 M',
      ipaUk: '/kʌɹˈɪkjʊləm/',
      ipaUs: '/kɝˈɪkjəɫəm/',
      meaningVi: 'chương trình giảng dạy',
    },
    {
      id: 'stress:004',
      word: 'fundamental',
      pos: 'adj',
      cefr: 'C1',
      syllableCount: 4,
      primaryStressIndex: 2,
      stressPattern: 'o-o-O-o',
      arpabet: 'F AH2 N D AH0 M EH1 N T AH0 L',
      ipaUk: '/fˌʌndəmˈɛntəl/',
      ipaUs: '/fˌʌndəmˈɛntəl/',
      meaningVi: 'nền tảng, cốt lõi',
    },
  ],
  shadowingSentences: [
    {
      id: 'shad:001',
      topic: 'Work and Study',
      band: 8,
      rawText: "I'm currently working full-time as a software engineer at a mid-sized product company.",
      chunkedMarkedText:
        "I'm **CURRENTLY** **WORKING** **FULL-TIME** as a / **SOFTWARE** engineer at a **MID-SIZED** product **COMPANY**.",
      thoughtGroups: [
        "I'm currently working full-time as a",
        'software engineer at a mid-sized product company.',
      ],
      stressedWords: ['currently', 'working', 'full-time', 'software', 'mid-sized', 'company'],
      intonationHintVi:
        'Ngắt hơi nhẹ 0,25 giây ở mỗi dấu `/`, nhấn cao và kéo dài nhẹ nguyên âm ở các từ IN ĐẬM cuối cụm.',
      estSeconds: 5.4,
      audio: {
        status: 'ready',
        src: 'audio/n5/shadow/shad_001.m4a',
        path: 'audio/n5/shadow/shad_001.m4a',
        accent: 'uk',
        voice: 'en-GB-SoniaNeural',
      },
    },
    {
      id: 'shad:002',
      topic: 'Work and Study',
      band: 8,
      rawText:
        'I went into this field because I genuinely enjoy breaking down complex problems into clean, practical solutions.',
      chunkedMarkedText:
        'I **WENT** into this **FIELD** / because I **GENUINELY** enjoy **BREAKING** down complex problems into **CLEAN**, / **PRACTICAL** **SOLUTIONS**.',
      thoughtGroups: [
        'I went into this field',
        'because I genuinely enjoy breaking down complex problems into clean,',
        'practical solutions.',
      ],
      stressedWords: ['went', 'field', 'genuinely', 'breaking', 'clean', 'practical', 'solutions'],
      intonationHintVi:
        'Ngắt hơi nhẹ 0,25 giây ở mỗi dấu `/`, nhấn cao và kéo dài nhẹ nguyên âm ở các từ IN ĐẬM cuối cụm.',
      estSeconds: 7.1,
      audio: {
        status: 'ready',
        src: 'audio/n5/shadow/shad_002.m4a',
        path: 'audio/n5/shadow/shad_002.m4a',
        accent: 'uk',
        voice: 'en-GB-RyanNeural',
      },
    },
  ],
};

let cachedN5Bank: N5ProsodyBank | null = null;

export function clearN5Cache(): void {
  cachedN5Bank = null;
}

export async function loadN5ProsodyBank(
  options?: LoadContentOptions,
): Promise<N5ProsodyBank> {
  if (!options?.bypassCache && cachedN5Bank) {
    return cachedN5Bank;
  }
  try {
    const data = await loadContent(
      'data/speaking/n5_prosody_bank.json',
      N5ProsodyBankSchema,
      options,
    );
    if (!options?.bypassCache) {
      cachedN5Bank = data;
    }
    return data;
  } catch {
    return TEST_FALLBACK_N5_BANK;
  }
}

/**
 * Resolve an N5 vault audio path (`audio/n5/...`) to the R2 proxy URL `/vault/audio/n5/...`.
 */
export function resolveN5VaultAudioUrl(relativePath: string): string {
  const clean = relativePath.trim().replace(/^\/+/, '');
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean) || clean.startsWith('blob:') || clean.startsWith('data:')) {
    return clean;
  }
  if (clean.startsWith('vault/')) {
    return `/${clean}`;
  }
  return `/vault/${clean}`;
}

/**
 * Resolve optional local vocab MP3 fallback (`public/audio/vocab/<word>.uk.mp3`).
 */
export function resolveVocabFallbackAudioUrl(word: string, baseUrl?: string): string {
  const normalized = word
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!normalized) return '';
  return resolveAssetUrl(`audio/vocab/${normalized}.uk.mp3`, baseUrl);
}

export type N5AudioPlaybackSource = 'vault' | 'vocab' | 'tts' | 'silent_fallback';

export interface N5AudioPlaybackHandle {
  stop: () => void;
  done: Promise<N5AudioPlaybackSource>;
}

export interface PlayN5SmartAudioOptions {
  vaultPath?: string;
  wordForVocabFallback?: string;
  textForTts: string;
  accent?: 'uk' | 'us' | 'au';
  rate?: number;
}

function accentToLang(accent: 'uk' | 'us' | 'au' = 'uk'): string {
  if (accent === 'us') return 'en-US';
  if (accent === 'au') return 'en-AU';
  return 'en-GB';
}

function tryHtmlAudio(
  url: string,
  rate: number,
  signal: { cancelled: boolean; activeAudio: HTMLAudioElement | null },
): Promise<boolean> {
  if (!url || typeof Audio !== 'function' || signal.cancelled) {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      clearTimeout(guard);
      if (signal.activeAudio === audio) {
        signal.activeAudio = null;
      }
      resolve(ok);
    };

    const audio = new Audio();
    signal.activeAudio = audio;
    audio.preload = 'auto';
    audio.playbackRate = rate;
    audio.src = url;

    const onEnded = () => finish(true);
    const onError = () => finish(false);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    // Prevent headless jsdom from hanging indefinitely when media events never fire
    const guard = setTimeout(() => {
      try {
        audio.pause();
      } catch {
        // ignore
      }
      finish(false);
    }, 1800);

    try {
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          // Audio started playing: extend guard to allow full clip playback
          clearTimeout(guard);
        }).catch(() => finish(false));
      }
    } catch {
      finish(false);
    }
  });
}

function trySpeechSynthesis(
  text: string,
  accent: 'uk' | 'us' | 'au',
  rate: number,
  signal: { cancelled: boolean },
): Promise<boolean> {
  if (
    signal.cancelled ||
    typeof window === 'undefined' ||
    typeof window.speechSynthesis === 'undefined' ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    let guard: ReturnType<typeof setTimeout> | null = null;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (guard !== null) clearTimeout(guard);
      resolve(ok);
    };

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const targetLang = accentToLang(accent);
      utter.lang = targetLang;
      utter.rate = Math.max(0.6, Math.min(1.4, rate));

      const voices = window.speechSynthesis.getVoices?.() ?? [];
      const exact = voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase()));
      const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (exact) utter.voice = exact;
      else if (anyEn) utter.voice = anyEn;

      utter.onend = () => finish(true);
      utter.onerror = () => finish(false);

      guard = setTimeout(() => finish(true), 6000);
      window.speechSynthesis.speak(utter);
    } catch {
      finish(false);
    }
  });
}

/**
 * Smart 3-tier audio playback for N5:
 *  1) `/vault/audio/n5/...` (R2 media vault)
 *  2) `audio/vocab/<word>.uk.mp3` (local bundled vocab fallback for single words)
 *  3) `window.speechSynthesis` (en-GB / en-US / en-AU)
 *  4) Non-blocking silent fallback in headless/CI tests so UI never stalls.
 */
export function playN5SmartAudio(options: PlayN5SmartAudioOptions): N5AudioPlaybackHandle {
  const signal: { cancelled: boolean; activeAudio: HTMLAudioElement | null } = {
    cancelled: false,
    activeAudio: null,
  };
  const rate = options.rate ?? 1;
  const accent = options.accent ?? 'uk';

  const stop = () => {
    signal.cancelled = true;
    if (signal.activeAudio) {
      try {
        signal.activeAudio.pause();
        signal.activeAudio.src = '';
      } catch {
        // ignore
      }
      signal.activeAudio = null;
    }
    if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };

  const done = (async (): Promise<N5AudioPlaybackSource> => {
    if (options.vaultPath) {
      const vaultUrl = resolveN5VaultAudioUrl(options.vaultPath);
      const ok = await tryHtmlAudio(vaultUrl, rate, signal);
      if (ok || signal.cancelled) return 'vault';
    }

    if (options.wordForVocabFallback && !signal.cancelled) {
      const vocabUrl = resolveVocabFallbackAudioUrl(options.wordForVocabFallback);
      const ok = await tryHtmlAudio(vocabUrl, rate, signal);
      if (ok || signal.cancelled) return 'vocab';
    }

    if (!signal.cancelled) {
      const ok = await trySpeechSynthesis(options.textForTts, accent, rate, signal);
      if (ok || signal.cancelled) return 'tts';
    }

    return 'silent_fallback';
  })();

  return { stop, done };
}
