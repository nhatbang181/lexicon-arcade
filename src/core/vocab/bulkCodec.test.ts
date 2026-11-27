import { describe, expect, it } from 'vitest';
import {
  BULK_PASTE_MAX_ITEMS,
  bulkRowsToCapturePayloads,
  exportVocabToAnkiTsv,
  exportVocabToCsv,
  exportVocabToJson,
  parseBulkVocabInput,
} from './bulkCodec';
import type { PersonalVocabRecord } from './types';

function makeSampleRecords(): PersonalVocabRecord[] {
  const now = 1_700_000_000_000;
  return [
    {
      id: 'pvocab:mitigate_1a2b3c',
      term: 'mitigate',
      lemma: 'mitigate',
      senseKey: 'vault:vocab:mitigate',
      senseSource: 'vault',
      pos: ['v'],
      ipaUs: '/ˈmɪt̬.ə.ɡeɪt/',
      meaningVi: 'giảm nhẹ, làm dịu bớt "tác hại"',
      definitionEn: 'to make something less severe, harmful, or painful',
      sourceSentence: 'Governments must mitigate flood risks, especially in coastal areas.',
      collocations: ['mitigate adverse effects', 'mitigate risks'],
      tags: ['ielts', 'environment'],
      status: 'active',
      enrichStatus: 'ready',
      rescueCount: 0,
      exposures: 2,
      usedInOutputCount: 1,
      encounterCount: 1,
      captureOrigin: 'web_ctrl_k',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'pvocab:ubiquitous_4d5e6f',
      term: 'ubiquitous',
      lemma: 'ubiquitous',
      senseKey: 'dict:ubiquitous:adj:everywhere',
      senseSource: 'dict',
      pos: ['adj'],
      ipaUs: '/juːˈbɪk.wɪ.təs/',
      meaningVi: 'có mặt khắp nơi',
      definitionEn: 'seeming to be everywhere',
      sourceSentence: 'Smartphones have become ubiquitous in modern classrooms.',
      collocations: ['ubiquitous presence'],
      tags: ['technology'],
      status: 'inbox',
      enrichStatus: 'ready',
      rescueCount: 0,
      exposures: 0,
      usedInOutputCount: 0,
      encounterCount: 2,
      captureOrigin: 'extension_popup',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
  ];
}

describe('bulkCodec · CSV / Anki TSV / JSON roundtrip & manual paste 30-item cap', () => {
  it('CSV roundtrip preserves commas, quotes, and Vietnamese UTF-8 characters', () => {
    const records = makeSampleRecords();
    const csv = exportVocabToCsv(records);
    const parsed = parseBulkVocabInput(csv, 'auto');

    expect(parsed.formatDetected).toBe('csv');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].term).toBe('mitigate');
    expect(parsed.rows[0].meaningVi).toBe('giảm nhẹ, làm dịu bớt "tác hại"');
    expect(parsed.rows[0].sourceSentence).toBe(
      'Governments must mitigate flood risks, especially in coastal areas.',
    );
    expect(parsed.rows[0].collocations).toEqual(['mitigate adverse effects', 'mitigate risks']);
    expect(parsed.rows[0].tags).toEqual(['ielts', 'environment']);
    expect(parsed.rows[1].ipaUs).toBe('/juːˈbɪk.wɪ.təs/');
  });

  it('Anki TSV roundtrip handles header comments, tabs, HTML cleanup, and Vietnamese UTF-8', () => {
    const records = makeSampleRecords();
    const tsv = exportVocabToAnkiTsv(records);
    expect(tsv).toContain('#separator:tab');

    const parsed = parseBulkVocabInput(tsv, 'auto');
    expect(parsed.formatDetected).toBe('tsv');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].term).toBe('mitigate');
    expect(parsed.rows[0].meaningVi).toContain('giảm nhẹ');
    expect(parsed.rows[0].ipaUs).toBe('/ˈmɪt̬.ə.ɡeɪt/');
    expect(parsed.rows[0].tags).toEqual(['ielts', 'environment']);

    // Also handles Anki TSV containing HTML tags
    const htmlTsv = '<b>alleviate</b>\txoa dịu<br>nỗi đau\t/əˈliː.vi.eɪt/\tv\tMedicine can alleviate pain.\thealth';
    const parsedHtml = parseBulkVocabInput(htmlTsv, 'tsv');
    expect(parsedHtml.rows[0].term).toBe('alleviate');
    expect(parsedHtml.rows[0].meaningVi).toBe('xoa dịu nỗi đau');
  });

  it('JSON roundtrip preserves full PersonalVocabRecord fields and converts to CapturePayload[]', () => {
    const records = makeSampleRecords();
    const json = exportVocabToJson(records);
    const parsed = parseBulkVocabInput(json, 'auto');

    expect(parsed.formatDetected).toBe('json');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].term).toBe('mitigate');
    expect(parsed.rows[1].meaningVi).toBe('có mặt khắp nơi');

    const payloads = bulkRowsToCapturePayloads(parsed.rows, { defaultTags: ['batch1'] });
    expect(payloads).toHaveLength(2);
    expect(payloads[0].captureOrigin).toBe('bulk_import');
    expect(payloads[0].selectedSenses[0].senseHash6).toHaveLength(6);
    expect(payloads[0].tags).toContain('batch1');
  });

  it('Manual paste list caps at 30 items/batch and warns cleanly', () => {
    const lines = Array.from({ length: 35 }, (_, i) => `word${i + 1} - nghĩa thứ ${i + 1}`).join('\n');
    const parsed = parseBulkVocabInput(lines, 'lines');

    expect(parsed.formatDetected).toBe('lines');
    expect(parsed.rows).toHaveLength(BULK_PASTE_MAX_ITEMS);
    expect(parsed.truncatedByBatchLimit).toBe(true);
    expect(parsed.warnings.length).toBeGreaterThan(0);
    expect(parsed.rows[0]).toMatchObject({ term: 'word1', meaningVi: 'nghĩa thứ 1' });
    expect(parsed.rows[29]).toMatchObject({ term: 'word30', meaningVi: 'nghĩa thứ 30' });
  });
});
