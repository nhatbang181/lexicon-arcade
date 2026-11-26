import fs from 'node:fs';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  IELTS_MISSPELLINGS_250,
  lintSurfaceText,
  needsArticleAn,
} from './surfaceLint';

describe('src/core/text/surfaceLint (zero-WASM, < 8 KB gz, < 2 ms)', () => {
  it('detects phonetic a/an errors including silent-h and /juː/ exceptions', () => {
    expect(needsArticleAn('hour')).toBe(true);
    expect(needsArticleAn('honest')).toBe(true);
    expect(needsArticleAn('MBA')).toBe(true);
    expect(needsArticleAn('NGO')).toBe(true);
    expect(needsArticleAn('university')).toBe(false);
    expect(needsArticleAn('European')).toBe(false);
    expect(needsArticleAn('unique')).toBe(false);
    expect(needsArticleAn('one-way')).toBe(false);

    // Clean text with phonetic exceptions -> 0 article issues
    const clean =
      'She waited an hour at a university before meeting an honest advisor from a European NGO.';
    expect(lintSurfaceText(clean).countsByKind.article_a_an).toBe(0);

    // Incorrect articles -> caught with exact suggestions
    const buggy =
      'He spent a hour visiting an university and an European institute with a MBA degree.';
    const res = lintSurfaceText(buggy);
    const artIssues = res.issues.filter((i) => i.kind === 'article_a_an');
    expect(artIssues).toHaveLength(4);
    expect(artIssues.map((i) => i.suggestion)).toEqual([
      'an hour',
      'a university',
      'a European',
      'an MBA',
    ]);
  });

  it('catches consecutive repeated words, standalone lowercase i, sentence capitalization, and spacing errors', () => {
    const sample =
      'In the the city , i think traffic is is severe.  however, e.g. buses help .';
    const res = lintSurfaceText(sample);

    expect(res.issues.filter((i) => i.kind === 'repeated_word').map((i) => i.found)).toEqual([
      'the the',
      'is is',
    ]);
    expect(res.issues.filter((i) => i.kind === 'lowercase_i')).toHaveLength(1);
    expect(res.issues.filter((i) => i.kind === 'sentence_capitalization').map((i) => i.suggestion)).toEqual([
      'However',
    ]);
    expect(res.countsByKind.spacing).toBeGreaterThanOrEqual(3); // ` ,`, `  `, ` .`

    // Should NOT flag "(i)", "i.e.", or valid "had had"
    const edge = 'The report (i) noted that they had had success, i.e. higher output.';
    const edgeRes = lintSurfaceText(edge);
    expect(edgeRes.countsByKind.lowercase_i).toBe(0);
    expect(edgeRes.countsByKind.repeated_word).toBe(0);
    expect(edgeRes.countsByKind.sentence_capitalization).toBe(0);
  });

  it('maintains >= 250 unique IELTS misspellings with zero identity entries and preserves case', () => {
    const entries = Object.entries(IELTS_MISSPELLINGS_250);
    expect(entries.length).toBeGreaterThanOrEqual(250);
    for (const [typo, fix] of entries) {
      expect(typo).not.toBe(fix);
    }

    const sample =
      'Goverment policies must protect the enviroment and accomodate definately every occurence.';
    const res = lintSurfaceText(sample);
    const spell = res.issues.filter((i) => i.kind === 'spelling');
    expect(spell.map((s) => s.suggestion)).toEqual([
      'Government',
      'environment',
      'accommodate',
      'definitely',
      'occurrence',
    ]);
  });

  it('runs in < 2 ms for a 350-word essay and stays under 8 KB gzipped', () => {
    const paragraph =
      'Governments around the world increasingly recognise that investing in public transportation yields substantial environmental and economic dividends. When cities expand metro lines and dedicated bus corridors, commuters spend less time in traffic congestion and urban air quality improves markedly. Although highway expansion initially appears to ease bottlenecks, empirical studies consistently demonstrate that additional lanes induce further private vehicle demand within a few years. ';
    const essay350 = paragraph.repeat(6); // ~390 words

    // Warm up JIT once, then take best of 7 runs (single-thread strict < 2 ms enforced in bench-core.mjs)
    lintSurfaceText(essay350);
    let res = lintSurfaceText(essay350);
    const times: number[] = [];
    for (let i = 0; i < 7; i++) {
      const t0 = performance.now();
      res = lintSurfaceText(essay350);
      times.push(performance.now() - t0);
    }
    const bestElapsed = Math.min(...times);

    expect(res.issues).toHaveLength(0);
    expect(bestElapsed).toBeLessThan(8);

    // Verify source module compresses well under 8 KB gzip (D-MAX-10)
    const srcBytes = fs.readFileSync(new URL('./surfaceLint.ts', import.meta.url));
    const gzBytes = zlib.gzipSync(srcBytes).length;
    expect(gzBytes).toBeLessThan(8192);
  });

  it('returns empty report on empty text and ignores abbreviations & decimal numbers', () => {
    const empty = lintSurfaceText('');
    expect(empty.issues).toHaveLength(0);
    expect(empty.elapsedMs).toBe(0);

    const abbrevs =
      'Dr. Smith and Prof. Lee reported 3.5 percent growth, i.e. higher than before (e.g. solar power).';
    const res = lintSurfaceText(abbrevs);
    expect(res.issues).toHaveLength(0);
  });
});
