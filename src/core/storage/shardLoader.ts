import { db as defaultDb, type LexiconV3DB } from './db';
import { buildManifestLookup, versionedPath, type ManifestLookup, type VaultManifestV2 } from './vaultManifest';

/**
 * Cấu trúc chính xác của chỉ mục cột `lex-idx.json.gz` (khớp 100% `D:\English-vault\04_dist_shards\index\lex-idx.json.gz`).
 */
export interface ColumnarLexIndex {
  version: string;
  totalCount: number;
  shardSize: number;
  posLegend: string[];
  cefrLegend: string[];
  tagLegend: string[];
  ids: string[];
  headwords: string[];
  pos: number[];
  cefr: number[];
  tagsBitmask: number[];
  shardIdx: number[];
}

/**
 * Cấu trúc 1 mục từ vựng trong `lex-shard-NNN.json.gz` (250 mục/shard).
 */
export interface VaultLexItem {
  id: string;
  headword: string;
  pos: string;
  ipaUk?: string;
  ipaUs?: string;
  ipa?: { uk?: string; us?: string };
  cefr: string;
  cefrSource?: string;
  bandTarget?: number;
  definitionEn?: string;
  meaningVi: string;
  meaningViSource?: string;
  examples?: Array<{ en: string; vi?: string }>;
  collocations?: string[];
  register?: string;
  topics?: string[];
  tags?: string[];
  wordForms?: {
    plural?: string;
    family?: string[];
    [key: string]: unknown;
  };
  desiredRetention?: number;
  shardId: string;
  media?: {
    image?: string;
    thumb?: string;
    audioUk?: string;
    audioUs?: string;
  };
  freqRank?: {
    bnc?: number | null;
    frq?: number | null;
    collins?: number | null;
    oxford?: boolean;
  };
}

export interface LexIndexEntry {
  index: number;
  id: string;
  headword: string;
  pos: string;
  cefr: string;
  tagsBitmask: number;
  shardIdx: number;
  shardId: string;
}

export interface LexIndexFilterCriteria {
  cefr?: string;
  pos?: string;
  tag?: string;
  limit?: number;
}

/** Gói cục bộ `.lexpack` (BYOD) nạp trực tiếp vào `db.shardCache`. */
export interface LexPackBundle {
  version?: string;
  index?: ColumnarLexIndex;
  /** Map `shardId` (vd `lex-shard-000`, `reading-shard-001`) → payload hoặc `{ domain, payload, sha256? }`. */
  shards?: Record<string, unknown>;
}

export type FetchLike = (input: string) => Promise<{
  ok: boolean;
  status: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}>;

export interface ShardLoaderOptions {
  /** Gốc URL phục vụ vault (mặc định `'/vault'`). */
  baseUrl?: string;
  /** Số shard tối đa giữ trong bộ nhớ đệm LRU RAM (mặc định 6 = 1.500 mục, OPT-3). */
  lruCapacity?: number;
  /** Dexie DB instance (mặc định `db`). */
  database?: LexiconV3DB;
  /** Hàm fetch tùy biến (tiện inject mock trong unit test). */
  fetcher?: FetchLike;
}

export const LEX_INDEX_CACHE_ID = 'lex-idx';
// OPT-3 (`22` §2.3): giữ tối đa 6 shard trong RAM (≈ 1 500 mục), đủ cho V1 mở ≤ 3 shard.
export const DEFAULT_LRU_CAPACITY = 6;

export function formatLexShardId(shardIdx: number): string {
  return `lex-shard-${String(Math.max(0, Math.floor(shardIdx))).padStart(3, '0')}`;
}

/**
 * Kiểm tra 2 byte đầu có phải luồng nén gzip (`0x1f 0x8b`) không.
 */
export function isGzipBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/**
 * Giải nén mảng byte gzip bằng `DecompressionStream('gzip')` chuẩn Web Streams (qua `Response` native);
 * nếu dữ liệu là JSON thuần (không có header gzip) thì giải mã trực tiếp UTF-8.
 */
export async function decompressGzipToText(input: Uint8Array | ArrayBuffer): Promise<string> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!isGzipBytes(bytes)) {
    return new TextDecoder('utf-8').decode(bytes);
  }

  if (typeof DecompressionStream !== 'undefined') {
    if (typeof Response !== 'undefined' && typeof Blob !== 'undefined') {
      const stream = new Blob([bytes as unknown as BlobPart])
        .stream()
        .pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).text();
    }

    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    const writePromise = writer
      .write(bytes as unknown as BufferSource)
      .then(() => writer.close());

    const reader = ds.readable.getReader();
    const chunks: Uint8Array[] = [];
    let totalLen = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        totalLen += value.byteLength;
      }
    }
    await writePromise;

    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder('utf-8').decode(merged);
  }

  throw new Error('Môi trường không hỗ trợ DecompressionStream("gzip") để giải nén dữ liệu shard.');
}

/**
 * Giải mã payload JSON từ `string`, `Uint8Array`, hoặc `ArrayBuffer` (tự động nhận diện `.gz` vs `.json` thuần).
 */
export async function parseJsonPayload<T>(input: string | Uint8Array | ArrayBuffer): Promise<T> {
  if (typeof input === 'string') {
    return JSON.parse(input) as T;
  }
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (
    isGzipBytes(bytes) &&
    typeof DecompressionStream !== 'undefined' &&
    typeof Response !== 'undefined' &&
    typeof Blob !== 'undefined'
  ) {
    const stream = new Blob([bytes as unknown as BlobPart])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    return (await new Response(stream).json()) as T;
  }
  const text = await decompressGzipToText(bytes);
  return JSON.parse(text) as T;
}

/**
 * Góc nhìn tra cứu O(1) trên chỉ mục cột `ColumnarLexIndex` (16.500 mục).
 * Bảng băm `idToPos` và `headwordToPos` được dựng lười theo nhu cầu để nạp chỉ mục `< 15 ms` và giữ RAM nhẹ.
 */
export class LexIndexView {
  readonly raw: ColumnarLexIndex;
  readonly totalCount: number;
  readonly shardSize: number;
  private idToPos: Map<string, number> | null = null;
  private headwordToPos: Map<string, number> | null = null;
  private readonly posIndex: Map<string, number>;
  private readonly cefrIndex: Map<string, number>;
  private readonly tagBitIndex: Map<string, number>;

  constructor(raw: ColumnarLexIndex) {
    if (!raw || !Array.isArray(raw.ids) || !Array.isArray(raw.headwords) || !Array.isArray(raw.shardIdx)) {
      throw new Error('Chỉ mục cột lex-idx không hợp lệ: thiếu mảng ids/headwords/shardIdx.');
    }
    const count = raw.ids.length;
    if (
      raw.headwords.length !== count ||
      raw.pos.length !== count ||
      raw.cefr.length !== count ||
      raw.tagsBitmask.length !== count ||
      raw.shardIdx.length !== count
    ) {
      throw new Error('Chỉ mục cột lex-idx không đồng nhất độ dài các cột song song.');
    }

    this.raw = raw;
    this.totalCount = count;
    this.shardSize = raw.shardSize || 250;

    this.posIndex = new Map(raw.posLegend.map((p, i) => [p, i]));
    this.cefrIndex = new Map(raw.cefrLegend.map((c, i) => [c, i]));
    this.tagBitIndex = new Map(raw.tagLegend.map((t, i) => [t, i]));
  }

  private ensureIdMap(): Map<string, number> {
    if (!this.idToPos) {
      const map = new Map<string, number>();
      const ids = this.raw.ids;
      for (let i = 0; i < this.totalCount; i++) {
        map.set(ids[i], i);
      }
      this.idToPos = map;
    }
    return this.idToPos;
  }

  private ensureHeadwordMap(): Map<string, number> {
    if (!this.headwordToPos) {
      const map = new Map<string, number>();
      const headwords = this.raw.headwords;
      for (let i = 0; i < this.totalCount; i++) {
        const hwLow = headwords[i].toLowerCase();
        if (!map.has(hwLow)) {
          map.set(hwLow, i);
        }
      }
      this.headwordToPos = map;
    }
    return this.headwordToPos;
  }

  getEntryAt(pos: number): LexIndexEntry {
    const raw = this.raw;
    const sIdx = raw.shardIdx[pos];
    return {
      index: pos,
      id: raw.ids[pos],
      headword: raw.headwords[pos],
      pos: raw.posLegend[raw.pos[pos]] ?? '',
      cefr: raw.cefrLegend[raw.cefr[pos]] ?? '',
      tagsBitmask: raw.tagsBitmask[pos],
      shardIdx: sIdx,
      shardId: formatLexShardId(sIdx),
    };
  }

  getById(id: string): LexIndexEntry | null {
    const pos = this.ensureIdMap().get(id);
    return pos !== undefined ? this.getEntryAt(pos) : null;
  }

  getByHeadword(headword: string): LexIndexEntry | null {
    const pos = this.ensureHeadwordMap().get(headword.trim().toLowerCase());
    return pos !== undefined ? this.getEntryAt(pos) : null;
  }

  getShardIndexForId(id: string): number | null {
    const pos = this.ensureIdMap().get(id);
    return pos !== undefined ? this.raw.shardIdx[pos] : null;
  }

  hasTagAt(pos: number, tag: string): boolean {
    const bit = this.tagBitIndex.get(tag);
    if (bit === undefined) return false;
    return (this.raw.tagsBitmask[pos] & (1 << bit)) !== 0;
  }

  searchPrefix(prefix: string, limit = 25): LexIndexEntry[] {
    const q = prefix.trim().toLowerCase();
    if (!q || limit <= 0) return [];
    const results: LexIndexEntry[] = [];
    const headwords = this.raw.headwords;
    for (let i = 0; i < this.totalCount; i++) {
      if (headwords[i].toLowerCase().startsWith(q)) {
        results.push(this.getEntryAt(i));
        if (results.length >= limit) break;
      }
    }
    return results;
  }

  filterByCriteria(criteria: LexIndexFilterCriteria): LexIndexEntry[] {
    const wantCefr = criteria.cefr !== undefined ? this.cefrIndex.get(criteria.cefr) : undefined;
    if (criteria.cefr !== undefined && wantCefr === undefined) return [];

    const wantPos = criteria.pos !== undefined ? this.posIndex.get(criteria.pos) : undefined;
    if (criteria.pos !== undefined && wantPos === undefined) return [];

    let wantTagMask = 0;
    if (criteria.tag !== undefined) {
      const bit = this.tagBitIndex.get(criteria.tag);
      if (bit === undefined) return [];
      wantTagMask = 1 << bit;
    }

    const limit = criteria.limit ?? this.totalCount;
    const results: LexIndexEntry[] = [];
    const { cefr, pos, tagsBitmask } = this.raw;

    for (let i = 0; i < this.totalCount; i++) {
      if (wantCefr !== undefined && cefr[i] !== wantCefr) continue;
      if (wantPos !== undefined && pos[i] !== wantPos) continue;
      if (wantTagMask !== 0 && (tagsBitmask[i] & wantTagMask) === 0) continue;
      results.push(this.getEntryAt(i));
      if (results.length >= limit) break;
    }
    return results;
  }
}

/**
 * Bộ nhớ đệm LRU nhẹ cho các shard đã giải nén (giữ nguyên thứ tự chèn của JS Map).
 */
class LruMap<K, V> {
  private readonly map = new Map<K, V>();
  readonly capacity: number;

  constructor(capacity: number) {
    this.capacity = Math.max(1, capacity);
  }

  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const val = this.map.get(key)!;
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }

  set(key: K, value: V): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.capacity) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, value);
  }

  has(key: K): boolean {
    return this.map.has(key);
  }

  get size(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }
}

function defaultFetcher(url: string) {
  return fetch(url);
}

function inferDomainFromShardId(shardId: string): string {
  if (shardId === LEX_INDEX_CACHE_ID) return 'index';
  const prefix = shardId.split('-')[0];
  if (['lex', 'reading', 'listening', 'writing', 'speaking'].includes(prefix)) {
    return prefix;
  }
  return 'lexpack';
}

/**
 * Bộ nạp Chỉ mục cột + Shard lười 250 mục (`01 §4.3`):
 * - Giải nén `DecompressionStream('gzip')` + fallback đọc JSON thuần
 * - Đọc ưu tiên: RAM LRU → IndexedDB `db.shardCache` (gồm cả `.lexpack` BYOD) → mạng `/vault/...`
 * - Dựng `LexIndexView` 16.500 mục trong `< 30 ms`.
 */
export class ShardLoader {
  private readonly baseUrl: string;
  private readonly database: LexiconV3DB;
  private readonly fetcher: FetchLike;
  private readonly lru: LruMap<string, unknown>;
  private indexView: LexIndexView | null = null;
  private inFlight = new Map<string, Promise<unknown>>();
  private manifest: ManifestLookup | null = null;

  /** OPT-4: gắn manifest ⇒ URL có `?v=<sha12>`, bản IDB lệch sha bị bỏ qua và tải lại. */
  useManifest(manifest: VaultManifestV2 | null): void {
    this.manifest = manifest ? buildManifestLookup(manifest, LEX_INDEX_CACHE_ID) : null;
    if (manifest) {
      this.lru.clear();
      this.indexView = null;
    }
  }

  private expectedSha(id: string): string | undefined {
    return this.manifest?.shaById.get(id);
  }

  /** Bản ghi IDB dùng được: không có manifest, hoặc bản ghi không có sha (BYOD/cũ), hoặc sha khớp. */
  private isFresh(id: string, sha256?: string): boolean {
    const want = this.expectedSha(id);
    if (!want || !sha256) return true;
    return sha256.toLowerCase() === want;
  }

  private pathFor(id: string, fallback: string): string {
    const file = this.manifest?.fileById.get(id) ?? fallback;
    return versionedPath(file, this.expectedSha(id));
  }

  constructor(options: ShardLoaderOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '/vault').replace(/\/+$/, '');
    this.database = options.database ?? defaultDb;
    this.fetcher = options.fetcher ?? defaultFetcher;
    this.lru = new LruMap<string, unknown>(options.lruCapacity ?? DEFAULT_LRU_CAPACITY);
  }

  private async fetchJsonWithFallback<T>(gzRelativePath: string): Promise<T> {
    const primaryUrl = `${this.baseUrl}/${gzRelativePath.replace(/^\/+/, '')}`;
    const res = await this.fetcher(primaryUrl);
    if (res.ok) {
      const buf = await res.arrayBuffer();
      return parseJsonPayload<T>(buf);
    }

    // Fallback đọc bản `.json` chưa nén nếu máy chủ/dev chỉ phục vụ JSON thuần
    const [gzPath, query = ''] = gzRelativePath.split('?');
    if (gzPath.endsWith('.json.gz')) {
      const plainUrl = `${this.baseUrl}/${gzPath.slice(0, -3).replace(/^\/+/, '')}${query ? `?${query}` : ''}`;
      const plainRes = await this.fetcher(plainUrl);
      if (plainRes.ok) {
        const buf = await plainRes.arrayBuffer();
        return parseJsonPayload<T>(buf);
      }
      throw new Error(
        `Không tải được dữ liệu shard (${primaryUrl}: ${res.status}, fallback ${plainUrl}: ${plainRes.status}).`,
      );
    }

    throw new Error(`Không tải được dữ liệu shard (${primaryUrl}: ${res.status}).`);
  }

  async loadLexIndex(options: { forceRefresh?: boolean } = {}): Promise<LexIndexView> {
    if (!options.forceRefresh && this.indexView) {
      return this.indexView;
    }

    const inflightKey = '__lex_idx__';
    if (!options.forceRefresh && this.inFlight.has(inflightKey)) {
      return this.inFlight.get(inflightKey) as Promise<LexIndexView>;
    }

    const work = (async () => {
      if (!options.forceRefresh) {
        const cached = await this.database.shardCache.get(LEX_INDEX_CACHE_ID);
        if (cached?.payload && this.isFresh(LEX_INDEX_CACHE_ID, cached.sha256)) {
          const view = new LexIndexView(cached.payload as ColumnarLexIndex);
          this.indexView = view;
          return view;
        }
      }

      const raw = await this.fetchJsonWithFallback<ColumnarLexIndex>(
        this.pathFor(LEX_INDEX_CACHE_ID, 'index/lex-idx.json.gz'),
      );
      const view = new LexIndexView(raw);
      this.indexView = view;
      const idxSha = this.expectedSha(LEX_INDEX_CACHE_ID);
      await this.database.shardCache.put({
        id: LEX_INDEX_CACHE_ID,
        domain: 'index',
        payload: raw,
        ...(idxSha ? { sha256: idxSha } : {}),
        updatedAt: Date.now(),
      });
      return view;
    })();

    this.inFlight.set(inflightKey, work);
    try {
      return await work;
    } finally {
      this.inFlight.delete(inflightKey);
    }
  }

  async loadShard<T>(
    domain: string,
    shardId: string,
    options: { relativePath?: string; forceRefresh?: boolean } = {},
  ): Promise<T> {
    if (!options.forceRefresh) {
      const memHit = this.lru.get(shardId);
      if (memHit !== undefined) {
        return memHit as T;
      }
    }

    if (!options.forceRefresh && this.inFlight.has(shardId)) {
      return this.inFlight.get(shardId) as Promise<T>;
    }

    const work = (async () => {
      if (!options.forceRefresh) {
        const dbHit = await this.database.shardCache.get(shardId);
        if (dbHit?.payload !== undefined && this.isFresh(shardId, dbHit.sha256)) {
          this.lru.set(shardId, dbHit.payload);
          return dbHit.payload as T;
        }
      }

      const relPath = options.relativePath ?? this.pathFor(shardId, `shards/${shardId}.json.gz`);
      const payload = await this.fetchJsonWithFallback<T>(relPath);
      this.lru.set(shardId, payload);
      const sha = this.expectedSha(shardId);
      await this.database.shardCache.put({
        id: shardId,
        domain,
        payload,
        ...(sha ? { sha256: sha } : {}),
        updatedAt: Date.now(),
      });
      return payload;
    })();

    this.inFlight.set(shardId, work);
    try {
      return await work;
    } finally {
      this.inFlight.delete(shardId);
    }
  }

  async loadLexShard(
    shardIdxOrId: number | string,
    options: { forceRefresh?: boolean } = {},
  ): Promise<VaultLexItem[]> {
    const shardId =
      typeof shardIdxOrId === 'number' ? formatLexShardId(shardIdxOrId) : shardIdxOrId;
    return this.loadShard<VaultLexItem[]>('lex', shardId, options);
  }

  async getLexItem(id: string): Promise<VaultLexItem | null> {
    const idx = await this.loadLexIndex();
    const shardIdx = idx.getShardIndexForId(id);
    if (shardIdx === null) return null;
    const shardItems = await this.loadLexShard(shardIdx);
    return shardItems.find((item) => item.id === id) ?? null;
  }

  async getLexItems(ids: readonly string[]): Promise<Record<string, VaultLexItem>> {
    const uniqueIds = Array.from(new Set(ids));
    if (uniqueIds.length === 0) return {};

    const idx = await this.loadLexIndex();
    const byShard = new Map<number, string[]>();
    for (const id of uniqueIds) {
      const sIdx = idx.getShardIndexForId(id);
      if (sIdx === null) continue;
      const list = byShard.get(sIdx);
      if (list) list.push(id);
      else byShard.set(sIdx, [id]);
    }

    const out: Record<string, VaultLexItem> = {};
    await Promise.all(
      Array.from(byShard.entries()).map(async ([sIdx, wanted]) => {
        const items = await this.loadLexShard(sIdx);
        const wantedSet = new Set(wanted);
        for (const item of items) {
          if (wantedSet.has(item.id)) {
            out[item.id] = item;
          }
        }
      }),
    );
    return out;
  }

  /**
   * Nạp gói `.lexpack` (JSON hoặc JSON nén gzip) từ máy người dùng trực tiếp vào `db.shardCache` (BYOD).
   */
  async importLexPack(
    input: string | Uint8Array | ArrayBuffer | LexPackBundle,
  ): Promise<{ indexCount: number; shardsImported: number }> {
    const pack: LexPackBundle =
      typeof input === 'string' || input instanceof Uint8Array || input instanceof ArrayBuffer
        ? await parseJsonPayload<LexPackBundle>(input)
        : input;

    const now = Date.now();
    const records: Array<{
      id: string;
      domain: string;
      payload: unknown;
      sha256?: string;
      updatedAt: number;
    }> = [];

    let indexCount = 0;
    if (pack.index) {
      const view = new LexIndexView(pack.index);
      indexCount = view.totalCount;
      this.indexView = view;
      records.push({
        id: LEX_INDEX_CACHE_ID,
        domain: 'index',
        payload: pack.index,
        updatedAt: now,
      });
    }

    let shardsImported = 0;
    if (pack.shards && typeof pack.shards === 'object') {
      for (const [shardId, entry] of Object.entries(pack.shards)) {
        const isWrapped =
          entry !== null &&
          typeof entry === 'object' &&
          !Array.isArray(entry) &&
          'payload' in (entry as Record<string, unknown>);
        const wrapped = entry as { domain?: string; payload: unknown; sha256?: string };
        const payload = isWrapped ? wrapped.payload : entry;
        const domain = isWrapped && wrapped.domain ? wrapped.domain : inferDomainFromShardId(shardId);
        const sha256 = isWrapped ? wrapped.sha256 : undefined;
        records.push({
          id: shardId,
          domain,
          payload,
          sha256,
          updatedAt: now,
        });
        this.lru.set(shardId, payload);
        shardsImported++;
      }
    }

    if (records.length > 0) {
      await this.database.shardCache.bulkPut(records);
    }

    return { indexCount, shardsImported };
  }

  clearMemoryCache(): void {
    this.lru.clear();
    this.indexView = null;
  }

  getCacheStats(): { lruSize: number; lruCapacity: number; indexLoaded: boolean } {
    return {
      lruSize: this.lru.size,
      lruCapacity: this.lru.capacity,
      indexLoaded: this.indexView !== null,
    };
  }
}

export function createShardLoader(options: ShardLoaderOptions = {}): ShardLoader {
  return new ShardLoader(options);
}

export const shardLoader = new ShardLoader();
