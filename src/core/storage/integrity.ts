import { db as defaultDb, type AttemptRecord, type LexiconV3DB } from './db';
import type { SRSCard } from '../srs/fsrsAdapter';
import { recordDiagnosticError } from '../diagnostics/log';

export const INTEGRITY_LAST_RUN_KV_KEY = 'integrity.lastRunAt';
export const INTEGRITY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày (PB-18)
export const STALE_ATTEMPT_AGE_MS = 24 * 60 * 60 * 1000; // 24 giờ (PB-18)

const USER_ITEM_PREFIXES = ['err:user_', 'col:user_', 'ltrap:', 'tfng:', 'head:', 'dict:'];

export interface IntegrityCheckSummary {
  skipped: boolean;
  ranAt: number;
  suspendedInvalidDue: number;
  suspendedOrphanCards: number;
  closedStaleAttempts: number;
}

function isValidDue(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isUserItemCard(itemId: string): boolean {
  return USER_ITEM_PREFIXES.some((prefix) => itemId.startsWith(prefix));
}

/**
 * PB-18: Kiểm toàn vẹn dữ liệu học cục bộ tối đa 1 lần/tuần lúc rảnh.
 * - Thẻ thiếu nội dung hoặc `due` NaN → gắn cờ `suspended: true` an toàn (TUYỆT ĐỐI KHÔNG XOÁ dữ liệu người học).
 * - Attempt `in_progress` treo > 24h → đánh dấu `status: 'final'` an toàn.
 */
export async function runWeeklyDataIntegrityCheck(
  options: {
    now?: Date;
    force?: boolean;
    validItemIds?: ReadonlySet<string>;
  } = {},
  database: LexiconV3DB = defaultDb,
): Promise<IntegrityCheckSummary> {
  const now = options.now ?? new Date();
  const nowMs = now.getTime();

  if (!options.force) {
    const lastRow = await database.kv.get(INTEGRITY_LAST_RUN_KV_KEY);
    const lastTs = typeof lastRow?.value === 'number' ? lastRow.value : 0;
    if (lastTs > 0 && nowMs - lastTs < INTEGRITY_INTERVAL_MS) {
      return {
        skipped: true,
        ranAt: lastTs,
        suspendedInvalidDue: 0,
        suspendedOrphanCards: 0,
        closedStaleAttempts: 0,
      };
    }
  }

  const [cards, userItems, attempts] = await Promise.all([
    database.cards.toArray(),
    database.userItems.toArray(),
    database.attempts.toArray(),
  ]);

  const userItemIds = new Set(userItems.map((u) => u.id));
  const cardsToUpdate: SRSCard[] = [];
  let suspendedInvalidDue = 0;
  let suspendedOrphanCards = 0;

  for (const card of cards) {
    if (card.suspended) continue;

    const missingId = typeof card.itemId !== 'string' || card.itemId.trim() === '';
    const badDue = !isValidDue(card.due);
    const orphanUserItem =
      !missingId && isUserItemCard(card.itemId) && !userItemIds.has(card.itemId);
    const orphanCatalog =
      !missingId &&
      options.validItemIds !== undefined &&
      !options.validItemIds.has(card.itemId) &&
      !userItemIds.has(card.itemId);

    if (badDue || missingId || orphanUserItem || orphanCatalog) {
      if (badDue) suspendedInvalidDue += 1;
      else suspendedOrphanCards += 1;

      cardsToUpdate.push({
        ...card,
        suspended: true,
        due: badDue ? nowMs : card.due,
      });
    }
  }

  const attemptsToUpdate: AttemptRecord[] = [];
  for (const att of attempts) {
    if (att.status !== 'in_progress') continue;
    const lastActivity = Math.max(att.startedAt || 0, att.endedAt || 0);
    if (lastActivity > 0 && nowMs - lastActivity > STALE_ATTEMPT_AGE_MS) {
      attemptsToUpdate.push({
        ...att,
        status: 'final',
        endedAt: att.endedAt > att.startedAt ? att.endedAt : att.startedAt,
      });
    }
  }

  if (cardsToUpdate.length > 0 || attemptsToUpdate.length > 0) {
    await database.transaction('rw', [database.cards, database.attempts], async () => {
      if (cardsToUpdate.length > 0) await database.cards.bulkPut(cardsToUpdate);
      if (attemptsToUpdate.length > 0) await database.attempts.bulkPut(attemptsToUpdate);
    });

    await recordDiagnosticError(
      {
        kind: 'integrity',
        message: `Weekly integrity repair: suspendedDue=${suspendedInvalidDue}, suspendedOrphan=${suspendedOrphanCards}, closedStaleAttempts=${attemptsToUpdate.length}`,
        route: 'background:integrity',
        ts: nowMs,
      },
      database,
    );
  }

  await database.kv.put({ key: INTEGRITY_LAST_RUN_KV_KEY, value: nowMs });

  return {
    skipped: false,
    ranAt: nowMs,
    suspendedInvalidDue,
    suspendedOrphanCards,
    closedStaleAttempts: attemptsToUpdate.length,
  };
}

let idleScheduled = false;

/** Chạy kiểm toàn vẹn hằng tuần lúc trình duyệt rảnh, không làm chậm LCP khởi động (PB-18). */
export function scheduleIdleIntegrityCheck(database: LexiconV3DB = defaultDb): void {
  if (idleScheduled || typeof window === 'undefined') return;
  idleScheduled = true;

  const task = () => {
    void runWeeklyDataIntegrityCheck({}, database).catch(() => undefined);
  };

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    w.requestIdleCallback(task, { timeout: 6_000 });
  } else {
    window.setTimeout(task, 4_000);
  }
}
