import type { ListeningEpisode } from '../../core/content/schemas';
import type { UserItemInput } from '../../core/storage/repos/userItemRepo';
import {
  buildL1UserItems,
  createL1Session,
  flattenEpisodeQuestions,
  resolveScriptTimings,
  setAnswer,
  startListeningPhase,
  submitAndGrade,
  toggleMcqMultiChoice,
  type GradedListeningQuestion,
  type L1UserItemDraft,
} from './engine';
import type { L1ConnectedSpeechSpot, L1EpisodeV2Ext } from './listeningLoader';

/**
 * 5 bước Nghe ngược (20-DANH-MUC-GAME.md §3.19):
 * 1) Mở transcript, tra từ lạ (<= 8 từ).
 * 2) Đọc to, chạm đánh dấu chỗ nối âm/nuốt âm (app gợi ý 3 chỗ).
 * 3) Nghe có transcript.
 * 4) Tắt transcript nghe lại tới khi nhận ra từng cụm (đếm số lần).
 * 5) Cuối cùng mới làm câu hỏi & xuất thẻ `ltrap_replay`, câu shadow cho L2, cặp paraphrase vào V3 Ao cặp.
 *
 * INV-PED-01: Một bài làm xuôi rồi mới ngược (hoặc học ngược trực tiếp) KHÔNG tính lại Band/Elo và 0 XP.
 */
export type ReverseListeningStep = 1 | 2 | 3 | 4 | 5;

export const REVERSE_LISTENING_MAX_VOCAB = 8;
export const REVERSE_LISTENING_MIN_SPOTS = 3;
export const L2_SHADOW_QUEUE_KV_KEY = 'l2.shadowQueue';

export interface ReverseUnknownWord {
  word: string;
  lineId: string;
  contextSentence: string;
}

export interface ReverseShadowQueueItem {
  id: string;
  episodeId: string;
  lineId: string;
  text: string;
  audioPath: string;
  startSec: number;
  endSec: number;
  phenomenon: L1ConnectedSpeechSpot['phenomenon'];
  createdAt: number;
}

export interface ReverseListeningExports {
  ltrapItems: L1UserItemDraft[];
  paraphraseItems: UserItemInput[];
  shadowItem: ReverseShadowQueueItem | null;
}

export interface ReverseListeningState {
  readonly episode: ListeningEpisode;
  readonly v2Ext: L1EpisodeV2Ext | null;
  readonly step: ReverseListeningStep;
  readonly unknownWords: readonly ReverseUnknownWord[];
  readonly suggestedSpots: readonly L1ConnectedSpeechSpot[];
  readonly markedSpotIds: readonly string[];
  readonly listenedWithTranscriptCount: number;
  readonly blindListenCount: number;
  readonly blindChunksConfirmed: boolean;
  readonly answers: Readonly<Record<string, string>>;
  readonly gradedResults: readonly GradedListeningQuestion[] | null;
  readonly correctCount: number;
  readonly totalQuestions: number;
  readonly completed: boolean;
  /** INV-PED-01: Nghe ngược không bao giờ thay đổi Band/Elo và luôn 0 XP. */
  readonly xpAwarded: 0;
  readonly mutatesBandOrElo: false;
}

const FALLBACK_CONNECTED_PATTERNS: ReadonlyArray<{
  re: RegExp;
  phenomenon: L1ConnectedSpeechSpot['phenomenon'];
  hintVi: string;
}> = [
  {
    re: /\b(?:sign up|booked in|check in|set up|pick up|find out|drop off|turn on|turn off|at all|not at all|an hour|look at|talk about)\b/i,
    phenomenon: 'linking',
    hintVi: 'Nối phụ âm cuối sang nguyên âm đầu từ kế tiếp.',
  },
  {
    re: /\b(?:next week|last week|first time|most people|must be|used to|going to|want to|need to|have to|has to)\b/i,
    phenomenon: 'elision',
    hintVi: 'Giảm / nuốt nhẹ âm cuối /t/ hoặc /d/ khi đứng giữa hai phụ âm.',
  },
  {
    re: /\b(?:could you|would you|did you|do you|tell you)\b/i,
    phenomenon: 'assimilation',
    hintVi: 'Đồng hóa âm /d/+/j/ → /dʒ/ hoặc /t/+/j/ → /tʃ/.',
  },
  {
    re: /\b(?:a lot of|kind of|sort of|part of|end of|out of|of the|for the|to the|for a|in a|on a)\b/i,
    phenomenon: 'weak_form',
    hintVi: 'Từ chức năng bị lướt nhanh thành âm yếu /ə/.',
  },
];

export function detectFallbackConnectedSpeechSpots(
  episode: ListeningEpisode,
): L1ConnectedSpeechSpot[] {
  const out: L1ConnectedSpeechSpot[] = [];
  const used = new Set<string>();

  for (const line of episode.script) {
    if (out.length >= 4) break;
    for (const pat of FALLBACK_CONNECTED_PATTERNS) {
      const m = line.text.match(pat.re);
      if (!m) continue;
      const phrase = m[0];
      const key = phrase.toLowerCase();
      if (used.has(key)) continue;
      used.add(key);
      out.push({
        id: `${line.lineId}_spot_${out.length}`,
        lineId: line.lineId,
        phrase,
        phenomenon: pat.phenomenon,
        hintVi: pat.hintVi,
      });
      break;
    }
  }

  if (out.length < REVERSE_LISTENING_MIN_SPOTS) {
    for (const line of episode.script) {
      if (out.length >= REVERSE_LISTENING_MIN_SPOTS) break;
      const m = line.text.match(/\b([a-z]{2,}[bcdfghjklmnpqrstvwxyz]\s+[aeiou][a-z]{1,})\b/i);
      if (m) {
        const phrase = m[1];
        const key = phrase.toLowerCase();
        if (used.has(key)) continue;
        used.add(key);
        out.push({
          id: `${line.lineId}_cv_${out.length}`,
          lineId: line.lineId,
          phrase,
          phenomenon: 'linking',
          hintVi: 'Nối phụ âm cuối sang nguyên âm đầu từ tiếp theo.',
        });
      }
    }
  }

  // Đảm bảo tối thiểu 3 điểm gợi ý ngay cả trên fixture ngắn
  for (let i = 0; i < episode.script.length && out.length < REVERSE_LISTENING_MIN_SPOTS; i++) {
    const line = episode.script[i];
    const words = line.text.trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      const phrase = words.slice(0, 2).join(' ');
      out.push({
        id: `${line.lineId}_fb_${out.length}`,
        lineId: line.lineId,
        phrase,
        phenomenon: 'linking',
        hintVi: 'Chú ý nhịp nối liền hai từ này khi nghe ở tốc độ tự nhiên.',
      });
    }
  }

  return out;
}

export function createReverseListeningState(
  episode: ListeningEpisode,
  v2Ext: L1EpisodeV2Ext | null = null,
): ReverseListeningState {
  const suggestedSpots =
    v2Ext && v2Ext.connectedSpeechSpots.length >= REVERSE_LISTENING_MIN_SPOTS
      ? v2Ext.connectedSpeechSpots
      : detectFallbackConnectedSpeechSpots(episode);

  const totalQuestions = flattenEpisodeQuestions(episode).length;

  return {
    episode,
    v2Ext,
    step: 1,
    unknownWords: [],
    suggestedSpots,
    markedSpotIds: [],
    listenedWithTranscriptCount: 0,
    blindListenCount: 0,
    blindChunksConfirmed: false,
    answers: {},
    gradedResults: null,
    correctCount: 0,
    totalQuestions,
    completed: false,
    xpAwarded: 0,
    mutatesBandOrElo: false,
  };
}

export function toggleReverseUnknownWord(
  state: ReverseListeningState,
  word: string,
  lineId: string,
  contextSentence: string,
): ReverseListeningState {
  const cleaned = word.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '').trim();
  if (cleaned.length < 2) return state;
  const lower = cleaned.toLowerCase();

  const exists = state.unknownWords.some((w) => w.word.toLowerCase() === lower);
  if (exists) {
    return {
      ...state,
      unknownWords: state.unknownWords.filter((w) => w.word.toLowerCase() !== lower),
    };
  }
  if (state.unknownWords.length >= REVERSE_LISTENING_MAX_VOCAB) {
    return state;
  }
  return {
    ...state,
    unknownWords: [
      ...state.unknownWords,
      { word: cleaned, lineId, contextSentence: contextSentence.trim() },
    ],
  };
}

export function toggleReverseConnectedSpot(
  state: ReverseListeningState,
  spotId: string,
): ReverseListeningState {
  const exists = state.markedSpotIds.includes(spotId);
  return {
    ...state,
    markedSpotIds: exists
      ? state.markedSpotIds.filter((id) => id !== spotId)
      : [...state.markedSpotIds, spotId],
  };
}

export function recordReverseTranscriptListen(
  state: ReverseListeningState,
): ReverseListeningState {
  return {
    ...state,
    listenedWithTranscriptCount: state.listenedWithTranscriptCount + 1,
  };
}

export function recordReverseBlindListen(
  state: ReverseListeningState,
): ReverseListeningState {
  return {
    ...state,
    blindListenCount: state.blindListenCount + 1,
  };
}

export function confirmReverseBlindChunks(
  state: ReverseListeningState,
): ReverseListeningState {
  return {
    ...state,
    blindChunksConfirmed: true,
  };
}

export function setReverseListeningStep(
  state: ReverseListeningState,
  step: ReverseListeningStep,
): ReverseListeningState {
  return {
    ...state,
    step,
  };
}

export function setReverseAnswer(
  state: ReverseListeningState,
  qid: string,
  value: string,
): ReverseListeningState {
  if (state.gradedResults) return state;
  return {
    ...state,
    answers: {
      ...state.answers,
      [qid]: value,
    },
  };
}

export function toggleReverseMcqMulti(
  state: ReverseListeningState,
  groupId: string,
  qid: string,
  optionKey: string,
): ReverseListeningState {
  if (state.gradedResults) return state;
  let proxy = startListeningPhase(
    createL1Session(state.episode, { mode: 'training', v2Ext: state.v2Ext }),
  ).state;
  proxy = { ...proxy, answers: { ...state.answers } };
  proxy = toggleMcqMultiChoice(proxy, groupId, qid, optionKey);
  return {
    ...state,
    answers: { ...proxy.answers },
  };
}

/**
 * Bước 5: Chấm câu hỏi cuối cùng của bài Nghe ngược (0 XP, không ghi Band/Elo).
 */
export function submitReverseListeningQuestions(
  state: ReverseListeningState,
  nowMs = Date.now(),
): ReverseListeningState {
  let proxy = startListeningPhase(
    createL1Session(state.episode, {
      mode: 'training',
      isRetry: true,
      nowMs,
      v2Ext: state.v2Ext,
    }),
  ).state;

  for (const [qid, val] of Object.entries(state.answers)) {
    proxy = setAnswer(proxy, qid, val);
  }

  const { state: graded } = submitAndGrade(proxy, nowMs);
  return {
    ...state,
    step: 5,
    gradedResults: graded.results,
    correctCount: graded.correctCount,
    totalQuestions: graded.totalQuestions,
    completed: true,
    xpAwarded: 0,
    mutatesBandOrElo: false,
  };
}

function slugifyId(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'item'
  );
}

/**
 * Xuất đầu ra chuẩn của Nghe ngược (§3.19):
 * 1) Thẻ `ltrap_replay` cho các câu sai / bẫy của bài nghe.
 * 2) Cặp paraphrase đẩy sang `V3 Ao cặp` (`kind: 'paraphrase'`).
 * 3) Câu nối âm/nuốt âm tiêu biểu làm câu Shadow cho L2.
 */
export function buildReverseListeningExports(
  state: ReverseListeningState,
  nowMs = Date.now(),
): ReverseListeningExports {
  // 1. Thẻ ltrap_replay từ các câu sai hoặc bẫy tiêu biểu (bỏ qua reserved [INV-X1])
  let ltrapItems: L1UserItemDraft[] = [];
  if (state.episode.reserved !== true && state.gradedResults) {
    const proxy = createL1Session(state.episode, {
      mode: 'training',
      isRetry: false,
      v2Ext: state.v2Ext,
    });
    const proxyGraded = {
      ...proxy,
      phase: 'debrief' as const,
      results: [...state.gradedResults],
    };
    ltrapItems = buildL1UserItems(proxyGraded);
  }

  // 2. Cặp paraphrase từ v2Ext -> đẩy vào V3 Ao cặp
  const paraphraseItems: UserItemInput[] = [];
  const seenParaIds = new Set<string>();
  const epSlug = state.episode.id.replace(/^(?:lep|le):/, '');

  if (state.v2Ext) {
    for (const [qid, qExt] of Object.entries(state.v2Ext.questions)) {
      const pair = qExt.explanationV2?.paraphrasePair;
      if (pair && pair.questionPhrase.trim() && pair.passagePhrase.trim()) {
        const id = `para:rev_${epSlug}_${slugifyId(qid)}`;
        if (!seenParaIds.has(id)) {
          seenParaIds.add(id);
          paraphraseItems.push({
            id,
            kind: 'paraphrase',
            front: pair.questionPhrase.trim(),
            back: pair.passagePhrase.trim(),
            noteVi: pair.noteVi || 'Cặp paraphrase rút từ phiên Nghe ngược L1.',
            source: 'l1_reverse',
          });
        }
      }
      if (paraphraseItems.length >= 5) break;
    }
  }

  // Fallback paraphrase từ câu có trap synonym_paraphrase nếu v2Ext chưa có
  if (paraphraseItems.length === 0) {
    const flat = flattenEpisodeQuestions(state.episode);
    for (const { question } of flat) {
      const line = state.episode.script.find((l) => l.lineId === question.evidence.lineId);
      const ans = question.answer.accepted[0];
      if (!line || !ans) continue;
      const id = `para:rev_${epSlug}_${slugifyId(question.qid)}`;
      if (seenParaIds.has(id)) continue;
      seenParaIds.add(id);
      paraphraseItems.push({
        id,
        kind: 'paraphrase',
        front: question.prompt.split('\n')[0].slice(0, 72),
        back: line.text.slice(0, 96),
        noteVi: `Ngữ cảnh câu ${question.number} (đáp án: ${ans}) từ bài Nghe ngược.`,
        source: 'l1_reverse',
      });
      if (paraphraseItems.length >= 3) break;
    }
  }

  // 3. Câu Shadow cho L2 ưu tiên dòng chứa mốc nối âm người học vừa đánh dấu
  const timings = resolveScriptTimings(state.episode);
  const chosenSpot =
    state.suggestedSpots.find((s) => state.markedSpotIds.includes(s.id)) ??
    state.suggestedSpots[0] ??
    null;

  let shadowItem: ReverseShadowQueueItem | null = null;
  if (chosenSpot) {
    const line = state.episode.script.find((l) => l.lineId === chosenSpot.lineId);
    if (line) {
      const t = timings[line.lineId] ?? { start: line.start, end: line.end };
      shadowItem = {
        id: `shadow:${epSlug}_${line.lineId}`,
        episodeId: state.episode.id,
        lineId: line.lineId,
        text: line.text,
        audioPath: state.episode.audio.path,
        startSec: t.start,
        endSec: Math.max(t.start + 1.5, t.end),
        phenomenon: chosenSpot.phenomenon,
        createdAt: nowMs,
      };
    }
  }

  return {
    ltrapItems,
    paraphraseItems,
    shadowItem,
  };
}
