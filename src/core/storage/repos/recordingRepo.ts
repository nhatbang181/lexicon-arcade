import { db as defaultDb, type LexiconV3DB, type RecordingRecord } from '../db';

export const AUDIO_STORAGE_WARNING_BYTES = 300 * 1024 * 1024; // 300 MB (docs/03 §4)
export const MAX_RETAINED_AUDIO_RECORDINGS = 300; // 00-SPEC §7 #7: giữ tối đa 300 bản thu mới nhất

export const recordingRepo = {
  async save(
    recording: Omit<RecordingRecord, 'id'>,
    database: LexiconV3DB = defaultDb,
  ): Promise<number> {
    const id = (await database.recordings.add(recording)) ?? 0;
    if (recording.audioBlob != null) {
      await recordingRepo.pruneExcessAudioBlobs(MAX_RETAINED_AUDIO_RECORDINGS, database);
    }
    return id;
  },

  async get(id: number, database: LexiconV3DB = defaultDb): Promise<RecordingRecord | undefined> {
    return database.recordings.get(id);
  },

  async update(
    id: number,
    patch: Partial<Omit<RecordingRecord, 'id'>>,
    database: LexiconV3DB = defaultDb,
  ): Promise<void> {
    await database.recordings.update(id, patch);
  },

  async list(
    filter: { part?: 1 | 2 | 3 | 'full'; promptId?: string } = {},
    database: LexiconV3DB = defaultDb,
  ): Promise<RecordingRecord[]> {
    let rows = await database.recordings.toArray();
    if (filter.part !== undefined) {
      rows = rows.filter((r) => r.part === filter.part);
    }
    if (filter.promptId !== undefined) {
      rows = rows.filter((r) => r.promptId === filter.promptId);
    }
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },

  async getTotalAudioBytes(database: LexiconV3DB = defaultDb): Promise<number> {
    const rows = await database.recordings.toArray();
    return rows.reduce((sum, r) => sum + (r.audioBlob ? r.audioBytes : 0), 0);
  },

  /**
   * Remove audio blobs older than `olderThanDays` while preserving transcripts & scores (docs/03 §4).
   */
  async pruneOldAudioBlobs(
    olderThanDays = 60,
    nowMs = Date.now(),
    database: LexiconV3DB = defaultDb,
  ): Promise<{ prunedCount: number; freedBytes: number }> {
    const cutoff = nowMs - olderThanDays * 86_400_000;
    let prunedCount = 0;
    let freedBytes = 0;

    await database.transaction('rw', database.recordings, async () => {
      const old = await database.recordings.where('createdAt').below(cutoff).toArray();
      for (const rec of old) {
        if (rec.id !== undefined && rec.audioBlob) {
          freedBytes += rec.audioBytes;
          prunedCount++;
          await database.recordings.update(rec.id, {
            audioBlob: null,
            audioBytes: 0,
          });
        }
      }
    });

    return { prunedCount, freedBytes };
  },

  /**
   * Keep at most `maxAudioRecordings` (default 300) most recent recordings with `audioBlob`;
   * strips older audio blobs while preserving transcripts, metrics, and grading results (`00-SPEC §7 #7`).
   */
  async pruneExcessAudioBlobs(
    maxAudioRecordings = MAX_RETAINED_AUDIO_RECORDINGS,
    database: LexiconV3DB = defaultDb,
  ): Promise<{ prunedCount: number; freedBytes: number }> {
    const safeCap = Math.max(1, Math.floor(maxAudioRecordings));
    let prunedCount = 0;
    let freedBytes = 0;

    await database.transaction('rw', database.recordings, async () => {
      const all = await database.recordings.toArray();
      const withAudio = all
        .filter((r) => r.id !== undefined && r.audioBlob != null)
        .sort((a, b) => b.createdAt - a.createdAt || (b.id ?? 0) - (a.id ?? 0));

      if (withAudio.length <= safeCap) return;

      const toPrune = withAudio.slice(safeCap);
      for (const rec of toPrune) {
        if (rec.id === undefined) continue;
        freedBytes += rec.audioBytes;
        prunedCount += 1;
        await database.recordings.update(rec.id, {
          audioBlob: null,
          audioBytes: 0,
        });
      }
    });

    return { prunedCount, freedBytes };
  },
};

/** Alias for Speaking persistence (Dexie `recordings` table). */
export const speakingRepo = recordingRepo;
