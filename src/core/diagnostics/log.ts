import { db as defaultDb, type LexiconV3DB } from './db-ref';
import { isQuotaExceededError } from '../storage/quota';

export const DIAG_KV_KEY = 'diag';
export const PERF_KV_KEY = 'perf';
export const FLAGGED_ITEMS_KV_KEY = 'reported_items';
export const MAX_DIAG_ENTRIES = 200;
export const MAX_PERF_ENTRIES = 20;

export type DiagnosticKind =
  | 'error'
  | 'unhandledrejection'
  | 'boundary'
  | 'db'
  | 'audio'
  | 'chunk'
  | 'quota'
  | 'integrity'
  | 'unclean-exit';

export interface DiagnosticEntry {
  ts: number;
  kind: DiagnosticKind;
  message: string;
  stack?: string;
  route: string;
  version: string;
}

export interface PerfSample {
  ts: number;
  metric: 'LCP' | 'INP';
  valueMs: number;
  route: string;
  version: string;
}

export interface FlaggedItemReport {
  itemId: string;
  gameId: string;
  reason: string;
  note?: string;
  flaggedAt: string;
}

export interface BuildInfo {
  version: string;
  gitSha: string;
  buildDate: string;
}

export function getBuildInfo(): BuildInfo {
  const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '3.4.0';
  const gitSha = typeof __GIT_SHA__ !== 'undefined' ? __GIT_SHA__ : 'dev';
  const buildDate = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '26/11/2026';
  return { version, gitSha, buildDate };
}

function currentRoute(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.hash || window.location.pathname || '/';
}

export function notifyQuotaExceeded(context: string): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('lexicon:quota-exceeded', { detail: { context } }));
  }
}

export async function getDiagnosticErrors(
  database: LexiconV3DB = defaultDb,
): Promise<DiagnosticEntry[]> {
  try {
    const row = await database.kv.get(DIAG_KV_KEY);
    return Array.isArray(row?.value) ? (row.value as DiagnosticEntry[]) : [];
  } catch {
    return [];
  }
}

export async function recordDiagnosticError(
  input: {
    kind: DiagnosticKind;
    message: string;
    stack?: string;
    route?: string;
    ts?: number;
  },
  database: LexiconV3DB = defaultDb,
): Promise<DiagnosticEntry> {
  const { version } = getBuildInfo();
  const entry: DiagnosticEntry = {
    ts: input.ts ?? Date.now(),
    kind: input.kind,
    message: String(input.message || 'Unknown error').slice(0, 500),
    ...(input.stack ? { stack: String(input.stack).slice(0, 1200) } : {}),
    route: input.route ?? currentRoute(),
    version,
  };

  try {
    const prev = await getDiagnosticErrors(database);
    const next = [...prev, entry].slice(-MAX_DIAG_ENTRIES);
    await database.kv.put({ key: DIAG_KV_KEY, value: next });
  } catch (err) {
    if (isQuotaExceededError(err)) {
      notifyQuotaExceeded('diagnostics_log');
    }
  }
  return entry;
}

export async function getPerfSamples(
  database: LexiconV3DB = defaultDb,
): Promise<PerfSample[]> {
  try {
    const row = await database.kv.get(PERF_KV_KEY);
    return Array.isArray(row?.value) ? (row.value as PerfSample[]) : [];
  } catch {
    return [];
  }
}

export async function recordPerfSample(
  input: {
    metric: 'LCP' | 'INP';
    valueMs: number;
    route?: string;
    ts?: number;
  },
  database: LexiconV3DB = defaultDb,
): Promise<PerfSample | null> {
  if (!Number.isFinite(input.valueMs) || input.valueMs < 0) return null;
  const { version } = getBuildInfo();
  const sample: PerfSample = {
    ts: input.ts ?? Date.now(),
    metric: input.metric,
    valueMs: Math.round(input.valueMs),
    route: input.route ?? currentRoute(),
    version,
  };

  try {
    const prev = await getPerfSamples(database);
    const next = [...prev, sample].slice(-MAX_PERF_ENTRIES);
    await database.kv.put({ key: PERF_KV_KEY, value: next });
  } catch (err) {
    if (isQuotaExceededError(err)) {
      notifyQuotaExceeded('perf_log');
    }
  }
  return sample;
}

export async function getFlaggedItems(
  database: LexiconV3DB = defaultDb,
): Promise<FlaggedItemReport[]> {
  try {
    const [reportedRow, flagsRow] = await Promise.all([
      database.kv.get(FLAGGED_ITEMS_KV_KEY),
      database.kv.get('flags'),
    ]);
    const list: FlaggedItemReport[] = [];
    const seen = new Set<string>();

    const pushUnique = (item: FlaggedItemReport) => {
      if (!item || typeof item.itemId !== 'string' || !item.itemId.trim()) return;
      if (seen.has(item.itemId)) return;
      seen.add(item.itemId);
      list.push(item);
    };

    if (Array.isArray(reportedRow?.value)) {
      for (const raw of reportedRow.value as Partial<FlaggedItemReport>[]) {
        if (raw && typeof raw.itemId === 'string') {
          pushUnique({
            itemId: raw.itemId,
            gameId: typeof raw.gameId === 'string' ? raw.gameId : 'unknown',
            reason: typeof raw.reason === 'string' ? raw.reason : 'user_reported',
            ...(typeof raw.note === 'string' && raw.note.trim() ? { note: raw.note.trim() } : {}),
            flaggedAt: typeof raw.flaggedAt === 'string' ? raw.flaggedAt : new Date().toISOString(),
          });
        }
      }
    }

    const legacyFlags = flagsRow?.value as { reportedItems?: unknown } | undefined;
    if (legacyFlags && Array.isArray(legacyFlags.reportedItems)) {
      for (const raw of legacyFlags.reportedItems as Array<string | Partial<FlaggedItemReport>>) {
        if (typeof raw === 'string') {
          pushUnique({
            itemId: raw,
            gameId: 'unknown',
            reason: 'user_reported',
            flaggedAt: new Date().toISOString(),
          });
        } else if (raw && typeof raw.itemId === 'string') {
          pushUnique({
            itemId: raw.itemId,
            gameId: typeof raw.gameId === 'string' ? raw.gameId : 'unknown',
            reason: typeof raw.reason === 'string' ? raw.reason : 'user_reported',
            ...(typeof raw.note === 'string' && raw.note.trim() ? { note: raw.note.trim() } : {}),
            flaggedAt: typeof raw.flaggedAt === 'string' ? raw.flaggedAt : new Date().toISOString(),
          });
        }
      }
    }

    return list;
  } catch {
    return [];
  }
}

export async function recordFlaggedItem(
  input: { itemId: string; gameId: string; reason?: string; note?: string },
  database: LexiconV3DB = defaultDb,
): Promise<FlaggedItemReport> {
  const report: FlaggedItemReport = {
    itemId: input.itemId,
    gameId: input.gameId,
    reason: input.reason ?? 'user_reported',
    ...(input.note ? { note: input.note } : {}),
    flaggedAt: new Date().toISOString(),
  };

  try {
    const prev = await getFlaggedItems(database);
    const deduped = prev.filter((it) => it.itemId !== report.itemId);
    await database.kv.put({ key: FLAGGED_ITEMS_KV_KEY, value: [...deduped, report] });
  } catch (err) {
    if (isQuotaExceededError(err)) {
      notifyQuotaExceeded('flagged_items');
    }
  }
  return report;
}

export interface FlaggedItemsExportEnvelope {
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  total: number;
  items: FlaggedItemReport[];
}

export async function buildFlaggedItemsExport(
  database: LexiconV3DB = defaultDb,
): Promise<FlaggedItemsExportEnvelope> {
  const items = await getFlaggedItems(database);
  return {
    schemaVersion: 1,
    appVersion: getBuildInfo().version,
    exportedAt: new Date().toISOString(),
    total: items.length,
    items,
  };
}

export interface DiagnosticsExportEnvelope {
  schemaVersion: 1;
  appVersion: string;
  gitSha: string;
  buildDate: string;
  exportedAt: string;
  userAgent: string;
  viewport: { width: number; height: number } | null;
  storage: { usageBytes: number | null; quotaBytes: number | null; persisted: boolean | null };
  fxTier: string;
  errorCount: number;
  errors: DiagnosticEntry[];
  perfCount: number;
  perf: PerfSample[];
}

/** Tạo tệp JSON chẩn đoán hoàn toàn cục bộ (PB-04, PB-23, SR-72 — không gửi mạng). */
export async function buildDiagnosticsExport(
  options: {
    fxTier?: string;
    storage?: { usageBytes: number | null; quotaBytes: number | null; persisted: boolean | null };
  } = {},
  database: LexiconV3DB = defaultDb,
): Promise<DiagnosticsExportEnvelope> {
  const info = getBuildInfo();
  const [errors, perf] = await Promise.all([
    getDiagnosticErrors(database),
    getPerfSamples(database),
  ]);

  let storage = options.storage ?? { usageBytes: null, quotaBytes: null, persisted: null };
  if (!options.storage && typeof navigator !== 'undefined' && navigator.storage) {
    try {
      const [est, persisted] = await Promise.all([
        navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(undefined),
        navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(null),
      ]);
      storage = {
        usageBytes: typeof est?.usage === 'number' ? est.usage : null,
        quotaBytes: typeof est?.quota === 'number' ? est.quota : null,
        persisted: typeof persisted === 'boolean' ? persisted : null,
      };
    } catch {
      // Bỏ qua trong môi trường hạn chế
    }
  }

  return {
    schemaVersion: 1,
    appVersion: info.version,
    gitSha: info.gitSha,
    buildDate: info.buildDate,
    exportedAt: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'node',
    viewport:
      typeof window !== 'undefined'
        ? { width: window.innerWidth, height: window.innerHeight }
        : null,
    storage,
    fxTier: options.fxTier ?? 'unknown',
    errorCount: errors.length,
    errors,
    perfCount: perf.length,
    perf,
  };
}

let installed = false;

/** Gắn lắng nghe lỗi toàn cục & đo LCP/INP cục bộ 1 lần duy nhất lúc khởi động (PB-04, PB-23). */
export function installGlobalDiagnostics(database: LexiconV3DB = defaultDb): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener('error', (event: ErrorEvent) => {
    const err = event.error as Error | undefined;
    const msg = event.message || err?.message || 'Unhandled window error';
    void recordDiagnosticError(
      {
        kind: isQuotaExceededError(err) ? 'quota' : 'error',
        message: msg,
        stack: err?.stack,
      },
      database,
    );
  });

  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';
    const stack = reason instanceof Error ? reason.stack : undefined;
    const isQuota = isQuotaExceededError(reason);
    if (isQuota) notifyQuotaExceeded('unhandledrejection');
    void recordDiagnosticError(
      {
        kind: isQuota ? 'quota' : 'unhandledrejection',
        message: msg,
        stack,
      },
      database,
    );
  });

  // PB-23: Đo LCP & INP cục bộ (tối đa 20 mẫu gần nhất trong kv['perf'], 0 gửi mạng).
  if (typeof PerformanceObserver !== 'undefined') {
    let latestLcpMs: number | null = null;
    let worstInpMs = 0;

    try {
      const lcpObs = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last && Number.isFinite(last.startTime)) {
          latestLcpMs = last.startTime;
        }
      });
      lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // Trình duyệt không hỗ trợ loại entry này
    }

    try {
      const inpObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const dur = (entry as PerformanceEntry & { duration?: number }).duration;
          if (typeof dur === 'number' && Number.isFinite(dur) && dur > worstInpMs) {
            worstInpMs = dur;
          }
        }
      });
      inpObs.observe({ type: 'event', buffered: true } as PerformanceObserverInit);
    } catch {
      // Trình duyệt không hỗ trợ event timing
    }

    let flushed = false;
    const flushPerf = () => {
      if (flushed) return;
      flushed = true;
      if (latestLcpMs !== null) {
        void recordPerfSample({ metric: 'LCP', valueMs: latestLcpMs }, database);
      }
      if (worstInpMs > 0) {
        void recordPerfSample({ metric: 'INP', valueMs: worstInpMs }, database);
      }
    };

    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.visibilityState === 'hidden') flushPerf();
      },
      { passive: true },
    );
    window.addEventListener('pagehide', flushPerf, { once: true });
  }
}
