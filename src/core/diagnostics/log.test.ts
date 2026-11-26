import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from '../storage/db';
import {
  MAX_DIAG_ENTRIES,
  MAX_PERF_ENTRIES,
  buildDiagnosticsExport,
  buildFlaggedItemsExport,
  recordDiagnosticError,
  recordFlaggedItem,
  recordPerfSample,
} from './log';

describe('PB-04, PB-19, PB-23 · Nhật ký chẩn đoán, hiệu năng & báo lỗi câu hỏi cục bộ', () => {
  let testDb: LexiconV3DB;
  let dbName: string;

  beforeEach(async () => {
    dbName = `DiagTest_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    testDb = new LexiconV3DB(dbName);
    await testDb.open();
  });

  afterEach(async () => {
    testDb.close();
    await Dexie.delete(dbName);
  });

  it('ghi lỗi giả → xuất JSON chẩn đoán chứa đúng mục lỗi, phiên bản và không cần mạng', async () => {
    await recordDiagnosticError(
      {
        kind: 'boundary',
        message: 'Simulated crash in V1 card renderer',
        stack: 'Error: Simulated\n  at V1DailyRun',
        route: '#/play/v1',
        ts: 1764100000000,
      },
      testDb,
    );

    const exported = await buildDiagnosticsExport({ fxTier: 'full' }, testDb);
    expect(exported.schemaVersion).toBe(1);
    expect(exported.appVersion).toBeTruthy();
    expect(exported.fxTier).toBe('full');
    expect(exported.errorCount).toBe(1);
    expect(exported.errors[0].kind).toBe('boundary');
    expect(exported.errors[0].message).toContain('Simulated crash in V1 card renderer');
    expect(exported.errors[0].route).toBe('#/play/v1');

    // Có thể serialize JSON hoàn chỉnh
    const jsonText = JSON.stringify(exported);
    expect(jsonText).toContain('Simulated crash in V1 card renderer');
  });

  it('vòng đệm lỗi giới hạn tối đa 200 mục và mẫu LCP/INP giới hạn tối đa 20 mục', async () => {
    for (let i = 0; i < MAX_DIAG_ENTRIES + 15; i += 1) {
      await recordDiagnosticError({ kind: 'error', message: `err-${i}`, ts: 1000 + i }, testDb);
    }
    for (let i = 0; i < MAX_PERF_ENTRIES + 6; i += 1) {
      await recordPerfSample({ metric: i % 2 === 0 ? 'LCP' : 'INP', valueMs: 100 + i, ts: 2000 + i }, testDb);
    }

    const exported = await buildDiagnosticsExport({}, testDb);
    expect(exported.errors).toHaveLength(MAX_DIAG_ENTRIES);
    expect(exported.errors[0].message).toBe('err-15');
    expect(exported.errors[MAX_DIAG_ENTRIES - 1].message).toBe(`err-${MAX_DIAG_ENTRIES + 14}`);

    expect(exported.perf).toHaveLength(MAX_PERF_ENTRIES);
    expect(exported.perf[0].valueMs).toBe(106);
  });

  it('PB-19 · xuất danh sách báo lỗi câu hỏi đúng định dạng JSON gồm cả nguồn reported_items và kv.flags', async () => {
    await testDb.kv.put({
      key: 'flags',
      value: { charmsEnabled: true, reportedItems: ['vocab:legacy_flag'] },
    });
    await recordFlaggedItem(
      {
        itemId: 'r1:p01:q03',
        gameId: 'r1',
        reason: 'ambiguous_evidence',
        note: 'Đoạn C có ý gần đúng',
      },
      testDb,
    );

    const exported = await buildFlaggedItemsExport(testDb);
    expect(exported.total).toBe(2);
    expect(exported.items.map((x) => x.itemId).sort()).toEqual(['r1:p01:q03', 'vocab:legacy_flag']);
  });
});
