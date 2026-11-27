import type { SRSCard } from '../srs/fsrsAdapter';
import { db as defaultDb, type LexiconV3DB } from '../storage/db';
import {
  applyRemoteDelta,
  buildSenseKey,
  computeSenseHash6,
} from '../storage/repos/personalVocabRepo';
import {
  shardLoader as defaultShardLoader,
  type ShardLoader,
  type VaultLexItem,
} from '../storage/shardLoader';
import type {
  ContextualLookupRequest,
  ContextualLookupResponse,
  PersonalVocabRecord,
  VocabPos,
  VocabSenseOption,
  VocabSyncCardUpsert,
  VocabSyncRequest,
  VocabSyncResponse,
} from './types';

export const VOCAB_SYNC_SEQ_KV_KEY = 'vocab_sync_seq';
export const VOCAB_LAST_PUSHED_AT_KV_KEY = 'vocab_last_pushed_at';

/**
 * Hợp nhất 2 bản `SRSCard` theo bất biến `INV-VS-07` & `BV-08`:
 * 1. Ưu tiên `reps` cao hơn;
 * 2. Nếu `reps` bằng nhau → ưu tiên `last_review` mới hơn;
 * 3. Nếu vẫn bằng nhau → ưu tiên `lapses` cao hơn, rồi `stability` cao hơn.
 * Tuyệt đối không bao giờ lùi `reps` hoặc `last_review`!
 */
export function mergeSrsCard(local: SRSCard, remote: SRSCard): SRSCard {
  const localReps = local.reps ?? 0;
  const remoteReps = remote.reps ?? 0;
  if (remoteReps !== localReps) {
    return remoteReps > localReps ? remote : local;
  }

  const localLast = local.last_review ?? 0;
  const remoteLast = remote.last_review ?? 0;
  if (remoteLast !== localLast) {
    return remoteLast > localLast ? remote : local;
  }

  const localLapses = local.lapses ?? 0;
  const remoteLapses = remote.lapses ?? 0;
  if (remoteLapses !== localLapses) {
    return remoteLapses > localLapses ? remote : local;
  }

  if ((remote.stability ?? 0) > (local.stability ?? 0)) {
    return remote;
  }
  return local;
}

function normalizePos(raw?: string): VocabPos {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'n' || v === 'noun') return 'n';
  if (v === 'v' || v === 'verb') return 'v';
  if (v === 'adj' || v === 'adjective') return 'adj';
  if (v === 'adv' || v === 'adverb') return 'adv';
  if (v === 'phr' || v === 'phrase') return 'phr';
  if (v === 'idiom') return 'idiom';
  if (v === 'prep' || v === 'preposition') return 'prep';
  return 'other';
}

function normalizeCefr(raw?: string): ContextualLookupResponse['cefr'] {
  if (raw === 'A1' || raw === 'A2' || raw === 'B1' || raw === 'B2' || raw === 'C1' || raw === 'C2') {
    return raw;
  }
  return undefined;
}

function vaultItemToSense(item: VaultLexItem): VocabSenseOption {
  const senseKey = buildSenseKey({ senseSource: 'vault', vaultEntryId: item.id });
  const ex0 = item.examples?.[0];
  const reg =
    item.register === 'formal' || item.register === 'neutral' || item.register === 'informal'
      ? item.register
      : undefined;
  return {
    senseKey,
    senseHash6: computeSenseHash6(senseKey),
    senseSource: 'vault',
    pos: normalizePos(item.pos),
    meaningVi: item.meaningVi,
    contextTagVi: item.topics?.[0] ?? 'Học thuật',
    definitionEn: item.definitionEn ?? item.meaningVi,
    exampleEn: ex0?.en ?? `${item.headword} — ${item.meaningVi}`,
    exampleVi: ex0?.vi,
    register: reg,
    collocations: item.collocations && item.collocations.length > 0 ? item.collocations : undefined,
    concreteness: 'abstract',
  };
}

/**
 * Tầng 0 phía Client (`0–20 ms`, `BV-13`): tra cứu kho Vault 16.500 từ cục bộ qua `shardLoader`
 * trước khi gọi `/api/vocab/lookup`. Không bao giờ chạy trên Cloudflare Pages Function.
 */
export async function lookupVaultTier0(
  term: string,
  loader: ShardLoader = defaultShardLoader,
): Promise<ContextualLookupResponse | null> {
  const cleaned = term.trim();
  if (!cleaned) return null;

  try {
    const idx = await loader.loadLexIndex();
    const hit = idx.getByHeadword(cleaned);
    if (!hit) return null;

    const shardItems = await loader.loadLexShard(hit.shardIdx);
    const lower = cleaned.toLowerCase();
    const matches = shardItems.filter(
      (it) => it.id === hit.id || it.headword.trim().toLowerCase() === lower,
    );
    if (matches.length === 0) return null;

    const primary = matches[0];
    const senses = matches.map(vaultItemToSense);
    const wordFamily = primary.wordForms?.family?.map((form) => ({ form, pos: primary.pos }));

    return {
      term: cleaned,
      lemma: primary.headword.trim().toLowerCase(),
      ipaUs: primary.ipaUs ?? primary.ipa?.us,
      ipaUk: primary.ipaUk ?? primary.ipa?.uk,
      audioUsUrl: primary.media?.audioUs,
      audioUkUrl: primary.media?.audioUk,
      cefr: normalizeCefr(primary.cefr),
      wordFamily: wordFamily && wordFamily.length > 0 ? wordFamily : undefined,
      disambiguation: {
        mode: senses.length === 1 ? 'no_context' : 'ambiguous_multi',
        confidence: senses.length === 1 ? 'high' : 'medium',
        matchedSenseIndex: senses.length === 1 ? 0 : null,
      },
      senses,
      providerUsed: 'vault',
    };
  } catch {
    return null;
  }
}

function buildOfflineFallbackResponse(req: ContextualLookupRequest): ContextualLookupResponse {
  const term = req.term.trim();
  const lemma = term.toLowerCase();
  const senseKey = buildSenseKey({
    senseSource: 'ctx_fallback',
    lemma,
    sourceSentence: req.sourceSentence ?? term,
  });
  return {
    term,
    lemma,
    disambiguation: {
      mode: req.sourceSentence ? 'ambiguous_multi' : 'no_context',
      confidence: 'low',
      matchedSenseIndex: null,
    },
    senses: [
      {
        senseKey,
        senseHash6: computeSenseHash6(senseKey),
        senseSource: 'ctx_fallback',
        pos: 'other',
        meaningVi: 'Chưa có nghĩa tự động, chạm để nhập nhanh',
        contextTagVi: 'Lưu tạm',
        definitionEn: term,
        exampleEn: req.sourceSentence?.trim().slice(0, 300) ?? term,
        concreteness: 'abstract',
      },
    ],
    providerUsed: 'cache',
  };
}

export interface LookupContextualOptions {
  fetchImpl?: typeof fetch;
  shardLoader?: ShardLoader;
  skipVault?: boolean;
  endpoint?: string;
}

/**
 * Phễu tra từ từ Web Client (`INV-VS-10`, `BV-13`):
 * 1. Tra Tầng 0 Vault 16.5k client (`shardLoader`). Nếu khớp và không có câu ngữ cảnh cần phân giải → trả ngay `< 20 ms`.
 * 2. Gọi `POST /api/vocab/lookup` (cùng origin `connect-src 'self'`), gửi kèm `clientSenses` từ Vault nếu có.
 * 3. Khi mất mạng / máy chủ lỗi → rơi êm về kết quả Vault hoặc bản lưu tạm (không crash).
 */
export async function lookupContextualTerm(
  req: ContextualLookupRequest,
  options: LookupContextualOptions = {},
): Promise<ContextualLookupResponse> {
  const cleanedTerm = req.term.trim();
  const trimmedSentence = req.sourceSentence?.trim().slice(0, 300) || undefined;

  const vaultHit = options.skipVault
    ? null
    : await lookupVaultTier0(cleanedTerm, options.shardLoader);

  // Không có câu nguồn cần phân giải ngữ cảnh và đã khớp Tầng 0 Vault → trả ngay
  if (vaultHit && !trimmedSentence) {
    return vaultHit;
  }

  const payload: ContextualLookupRequest = {
    ...req,
    term: cleanedTerm,
    sourceSentence: trimmedSentence,
    clientSenses: req.clientSenses ?? vaultHit?.senses,
  };

  const fetchFn = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (fetchFn) {
    try {
      const res = await fetchFn(options.endpoint ?? '/api/vocab/lookup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const ct = res.headers?.get?.('content-type') ?? '';
        if (!ct || ct.includes('application/json')) {
          const data = (await res.json()) as ContextualLookupResponse;
          if (data && Array.isArray(data.senses) && data.senses.length > 0) {
            return {
              ...data,
              ipaUs: data.ipaUs ?? vaultHit?.ipaUs,
              ipaUk: data.ipaUk ?? vaultHit?.ipaUk,
              audioUsUrl: data.audioUsUrl ?? vaultHit?.audioUsUrl,
              audioUkUrl: data.audioUkUrl ?? vaultHit?.audioUkUrl,
              cefr: data.cefr ?? vaultHit?.cefr,
            };
          }
        }
      }
    } catch {
      // Mất mạng hoặc server chưa bật → rơi xuống fallback cục bộ
    }
  }

  if (vaultHit) {
    return {
      ...vaultHit,
      disambiguation: {
        mode: trimmedSentence ? 'ambiguous_multi' : vaultHit.disambiguation.mode,
        confidence: 'low',
        matchedSenseIndex: null,
      },
    };
  }

  return buildOfflineFallbackResponse({ ...req, term: cleanedTerm, sourceSentence: trimmedSentence });
}

export interface SyncPersonalVocabOptions {
  database?: LexiconV3DB;
  fetchImpl?: typeof fetch;
  endpoint?: string;
  now?: number;
}

export interface SyncPersonalVocabResult {
  latestSeq: number;
  pushedVocab: number;
  pushedCards: number;
  pulledVocab: number;
  pulledCards: number;
  offline: boolean;
}

function toCardUpsert(card: SRSCard): VocabSyncCardUpsert {
  return {
    cardId: card.id,
    itemId: card.itemId,
    payload: card as unknown as Record<string, unknown>,
    reps: card.reps,
    lastReview: card.last_review ?? null,
    updatedAt: card.last_review ?? card.createdAt,
  };
}

function isSRSCardLike(value: unknown): value is SRSCard {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.itemId === 'string' &&
    typeof obj.face === 'string' &&
    typeof obj.reps === 'number'
  );
}

/**
 * Đồng bộ delta 2 chiều với `/api/vocab/sync` bằng `sinceSeq` đơn điệu (`INV-VS-07`, `BV-08`, `BV-15`).
 * - Giữ nguyên toàn bộ thay đổi local khi mất mạng (`offline: true`), không đẩy `sinceSeq`.
 * - Hợp nhất `PersonalVocabRecord` qua `applyRemoteDelta` (tôn trọng `deletedAt`).
 * - Hợp nhất `SRSCard` qua `mergeSrsCard` (không bao giờ lùi `reps` hoặc `last_review`).
 */
export async function syncPersonalVocab(
  options: SyncPersonalVocabOptions = {},
): Promise<SyncPersonalVocabResult> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();
  const fetchFn = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);

  const [seqRow, lastPushedRow] = await Promise.all([
    database.kv.get(VOCAB_SYNC_SEQ_KV_KEY),
    database.kv.get(VOCAB_LAST_PUSHED_AT_KV_KEY),
  ]);
  const sinceSeq =
    typeof seqRow?.value === 'number' && Number.isFinite(seqRow.value) && seqRow.value >= 0
      ? seqRow.value
      : 0;
  const lastPushedAt =
    typeof lastPushedRow?.value === 'number' && Number.isFinite(lastPushedRow.value)
      ? lastPushedRow.value
      : 0;

  if (!fetchFn) {
    return {
      latestSeq: sinceSeq,
      pushedVocab: 0,
      pushedCards: 0,
      pulledVocab: 0,
      pulledCards: 0,
      offline: true,
    };
  }

  const [allVocab, allCards] = await Promise.all([
    database.personalVocab.toArray(),
    database.cards.toArray(),
  ]);

  const vocabUpserts: PersonalVocabRecord[] = allVocab.filter((v) => v.updatedAt > lastPushedAt);
  const personalCards = allCards.filter((c) => c.itemId.startsWith('pvocab:'));
  const cardUpserts: VocabSyncCardUpsert[] = personalCards
    .filter((c) => lastPushedAt === 0 || (c.last_review ?? c.createdAt) > lastPushedAt)
    .map(toCardUpsert);

  const reqBody: VocabSyncRequest = {
    sinceSeq,
    vocabUpserts,
    cardUpserts,
  };

  let responseData: VocabSyncResponse;
  try {
    const res = await fetchFn(options.endpoint ?? '/api/vocab/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(reqBody),
    });
    if (!res.ok) {
      return {
        latestSeq: sinceSeq,
        pushedVocab: 0,
        pushedCards: 0,
        pulledVocab: 0,
        pulledCards: 0,
        offline: true,
      };
    }
    responseData = (await res.json()) as VocabSyncResponse;
  } catch {
    return {
      latestSeq: sinceSeq,
      pushedVocab: 0,
      pushedCards: 0,
      pulledVocab: 0,
      pulledCards: 0,
      offline: true,
    };
  }

  const remoteVocab = (responseData.vocabChanges ?? []).map((c) => c.record);
  const { applied: pulledVocab } = await applyRemoteDelta(remoteVocab, database);

  let pulledCards = 0;
  if (Array.isArray(responseData.cardChanges) && responseData.cardChanges.length > 0) {
    await database.transaction('rw', database.cards, async () => {
      const toPut: SRSCard[] = [];
      for (const change of responseData.cardChanges) {
        if (!isSRSCardLike(change.payload)) continue;
        const remoteCard = change.payload;
        const localCard = await database.cards.get(remoteCard.id);
        if (!localCard) {
          toPut.push(remoteCard);
          pulledCards += 1;
        } else {
          const merged = mergeSrsCard(localCard, remoteCard);
          if (merged !== localCard) {
            toPut.push(merged);
            pulledCards += 1;
          }
        }
      }
      if (toPut.length > 0) {
        await database.cards.bulkPut(toPut);
      }
    });
  }

  const nextSeq =
    typeof responseData.latestSeq === 'number' && Number.isFinite(responseData.latestSeq)
      ? Math.max(sinceSeq, responseData.latestSeq)
      : sinceSeq;

  await database.kv.bulkPut([
    { key: VOCAB_SYNC_SEQ_KV_KEY, value: nextSeq },
    { key: VOCAB_LAST_PUSHED_AT_KV_KEY, value: now },
  ]);

  return {
    latestSeq: nextSeq,
    pushedVocab: vocabUpserts.length,
    pushedCards: cardUpserts.length,
    pulledVocab,
    pulledCards,
    offline: false,
  };
}
