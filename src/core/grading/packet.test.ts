import { describe, expect, it } from 'vitest';
import {
  buildGradingPacket,
  buildPacket,
  canBuildWritingPacket,
  numberEssaySentences,
  PACKET_CLOSING_INSTRUCTION,
  PROMPT_VERSIONS,
  RAW_PROMPTS,
  sanitizePacketFilename,
} from './packet';
import {
  SPEAKING_FIXTURE_ATTEMPT,
  SPRINT_OVERVIEW_FIXTURE_ATTEMPT,
  TASK1_FIXTURE_ATTEMPT,
  TASK2_FIXTURE_ATTEMPT,
} from '../../test/fixtures/grading';

describe('grading/packet', () => {
  it('loads single-source-of-truth prompts via ?raw and parses PROMPT_VERSION (w-2.0, s-2.0, sp-1.0)', () => {
    expect(PROMPT_VERSIONS.writing).toBe('w-2.0');
    expect(PROMPT_VERSIONS.speaking).toBe('s-2.0');
    expect(PROMPT_VERSIONS.sprint).toBe('sp-1.0');
    expect(RAW_PROMPTS.writing).toContain('IELTS ACADEMIC WRITING');
    expect(RAW_PROMPTS.writing).toContain('Mathew 2026');
    expect(RAW_PROMPTS.speaking).toContain('IELTS SPEAKING');
    expect(RAW_PROMPTS.speaking).toContain('cueCardUpgradeHud');
    expect(RAW_PROMPTS.sprint).toContain('QUICK SPRINT CHECK');
  });

  it('builds a Task 2 packet with prompt w-2.0, [S1]..[Sn] numbering, attemptId, and closing instruction', () => {
    const built = buildGradingPacket(TASK2_FIXTURE_ATTEMPT);
    expect(built.promptVersion).toBe('w-2.0');
    expect(built.filename).toBe('cham_att-w2-community-001.md');
    expect(built.wordCount).toBeGreaterThanOrEqual(250);
    expect(built.markdown).toContain('PROMPT_VERSION: w-2.0');
    expect(built.markdown).toContain('## BÀI CẦN CHẤM');
    expect(built.markdown).toContain('`att-w2-community-001`');
    expect(built.markdown).toContain('`task2`');
    expect(built.markdown).toContain('`exam`');
    expect(built.markdown).toContain('[S1]');
    expect(built.markdown).toContain(TASK2_FIXTURE_ATTEMPT.promptText);
    expect(built.markdown).toContain('less likely to make a crime');
    expect(built.markdown.trim().endsWith(PACKET_CLOSING_INSTRUCTION)).toBe(true);
  });

  it('builds a Task 1 packet including groundTruthTable, Markdown data table, keyFeatures, activeErrorBosses, and localMetrics', () => {
    const md = buildPacket('task1', {
      attemptId: TASK1_FIXTURE_ATTEMPT.attemptId,
      date: TASK1_FIXTURE_ATTEMPT.date,
      mode: TASK1_FIXTURE_ATTEMPT.mode,
      durationSec: TASK1_FIXTURE_ATTEMPT.durationSec,
      promptText: TASK1_FIXTURE_ATTEMPT.promptText,
      essayText: TASK1_FIXTURE_ATTEMPT.essayText,
      task1Visual: TASK1_FIXTURE_ATTEMPT.task1Visual,
      keyFeatures: TASK1_FIXTURE_ATTEMPT.keyFeatures,
      groundTruthTable: {
        title: 'Commuter Share by Mode',
        unit: '%',
        columns: ['Year', 'Car', 'Rail'],
        rows: [
          ['2005', 54, 12],
          ['2025', 38, 28],
        ],
      },
      activeErrorBosses: [
        { code: 'TENSE-TASK1-PAST', titleVi: 'Trộn lẫn thì quá khứ Task 1', hp: 80, status: 'active' },
        { code: 'PREP-INCREASE-BY-TO', titleVi: 'Nhầm giới từ by/to', hp: 100, status: 'active' },
      ],
      localMetrics: {
        connectorsPer100Words: 7.2,
        connectorDietWarning: true,
        clichesFound: ['in this day and age'],
        surfaceErrorCount: 2,
        surfaceErrorSamples: ['goverment -> government'],
      },
    });
    expect(md).toContain('### Bảng số liệu gốc (`groundTruthTable`)');
    expect(md).toContain('| 2005 | 54 | 12 |');
    expect(md).toContain('### Dữ liệu biểu đồ (Markdown)');
    expect(md).toContain('| Danh mục | Private car | Public bus | Rail / Metro | Cycling |');
    expect(md).toContain('`kf_overall`');
    expect(md).toContain('`TENSE-TASK1-PAST`');
    expect(md).toContain('Connector Diet');
    expect(md).toContain('7.2 / 100 từ');
    expect(md).toContain('in this day and age');
    expect(md.trim().endsWith(PACKET_CLOSING_INSTRUCTION)).toBe(true);
  });

  it('includes previous issues section when building a re-grade (revision) packet', () => {
    const built = buildGradingPacket({
      ...TASK2_FIXTURE_ATTEMPT,
      attemptId: 'att-w2-community-001-rev1',
      revisionNumber: 1,
      previousIssues: [
        {
          criterion: 'LR',
          quote: 'less likely to make a crime',
          problemVi: 'Collocation sai',
          fix: 'less likely to commit a crime',
        },
      ],
    });
    expect(built.markdown).toContain('Chấm lại – Danh sách lỗi lần trước (Lần sửa #1)');
    expect(built.markdown).toContain('revision.resolvedIssueQuotes');
    expect(built.markdown).toContain('less likely to make a crime');
  });

  it('builds a Speaking s-2.0 packet with audioAttached, localMetrics pauses > 1s, activeErrorBosses, and cue card', () => {
    const built = buildGradingPacket({
      ...SPEAKING_FIXTURE_ATTEMPT,
      audioAttached: true,
      activeErrorBosses: [
        { code: 'TENSE-PAST-NARRATIVE', titleVi: 'Quên lùi thì quá khứ', hp: 50, status: 'active' },
      ],
      localMetrics: {
        pausesOver1s: 6,
        midClausePauseTimestampsSec: [12.4, 28.9, 55.1],
      },
    });
    expect(built.promptVersion).toBe('s-2.0');
    expect(built.markdown).toContain('PROMPT_VERSION: s-2.0');
    expect(built.markdown).toContain('chấm đa phương thức');
    expect(built.markdown).toContain('12.4s, 28.9s, 55.1s');
    expect(built.markdown).toContain('`TENSE-PAST-NARRATIVE`');
    expect(built.markdown).toContain('### Part 2 Cue Card');
    expect(built.markdown).toContain('### Chỉ số Fluency (đo từ audio)');
    expect(built.markdown).toContain('128 từ/phút');
    expect(built.markdown).toContain('`concentrate` (62%)');
    expect(built.markdown).toContain('#### Part 1');
    expect(built.markdown).toContain('#### Part 2');
    expect(built.markdown).toContain('#### Part 3');
  });

  it('builds a Sprint packet with all item refs and responses', () => {
    const built = buildGradingPacket(SPRINT_OVERVIEW_FIXTURE_ATTEMPT);
    expect(built.promptVersion).toBe('sp-1.0');
    expect(built.markdown).toContain('PROMPT_VERSION: sp-1.0');
    expect(built.markdown).toContain('ref: `w1:bar_001`');
    expect(built.markdown).toContain('ref: `w1:line_002`');
    expect(built.markdown).toContain('ref: `w1:pie_003`');
    expect(built.markdown.trim().endsWith(PACKET_CLOSING_INSTRUCTION)).toBe(true);
  });

  it('numbers essay sentences cleanly and validates minimum 50 words + sanitized filenames', () => {
    const numbered = numberEssaySentences('First sentence here. Second sentence follows!\n\nNew paragraph?');
    expect(numbered.sentences).toHaveLength(3);
    expect(numbered.numberedText).toContain('[S1] First sentence here.');
    expect(numbered.numberedText).toContain('[S3] New paragraph?');
    expect(canBuildWritingPacket('Too short essay here.').ok).toBe(false);
    expect(canBuildWritingPacket(TASK2_FIXTURE_ATTEMPT.essayText).ok).toBe(true);
    expect(sanitizePacketFilename('att/w2: 001')).toBe('cham_att_w2_001.md');
  });
});
