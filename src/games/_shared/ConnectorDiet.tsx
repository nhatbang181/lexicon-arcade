import React, { useMemo } from 'react';
import { Activity, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { countIeltsWords } from '../../core/text/tokenize';

// ---------------------------------------------------------------------------
// Connector Diet (20-DANH-MUC-GAME.md §3.9 & §3.20)
// Counts mechanical linking devices per 100 words; warns gently above 6 / 100w.
// ---------------------------------------------------------------------------

export const CONNECTOR_DIET_WARN_THRESHOLD = 6;
export const CONNECTOR_DIET_MIN_WORDS = 40;

export const MECHANICAL_CONNECTORS: readonly string[] = [
  'moreover',
  'furthermore',
  'however',
  'nevertheless',
  'nonetheless',
  'in addition',
  'additionally',
  'besides',
  'consequently',
  'therefore',
  'thus',
  'hence',
  'firstly',
  'secondly',
  'thirdly',
  'lastly',
  'finally',
  'in conclusion',
  'to conclude',
  'to sum up',
  'all in all',
  'on the other hand',
  'in contrast',
  'as a result',
  'for example',
  'for instance',
  'what is more',
  'apart from that',
  'besides that',
  'last but not least',
];

const CONNECTOR_PATTERNS: ReadonlyArray<{ connector: string; regex: RegExp }> =
  MECHANICAL_CONNECTORS.map((connector) => ({
    connector,
    regex: new RegExp(`\\b${connector.replace(/\s+/g, '\\s+')}\\b`, 'gi'),
  }));

export interface ConnectorHit {
  connector: string;
  count: number;
}

export interface ConnectorDietReport {
  wordCount: number;
  totalConnectors: number;
  connectorsPer100Words: number;
  warning: boolean;
  status: 'quiet' | 'healthy' | 'heavy';
  hits: ConnectorHit[];
}

export function analyzeConnectorDiet(text: string): ConnectorDietReport {
  const wordCount = countIeltsWords(text);
  if (wordCount === 0) {
    return {
      wordCount: 0,
      totalConnectors: 0,
      connectorsPer100Words: 0,
      warning: false,
      status: 'quiet',
      hits: [],
    };
  }

  const hits: ConnectorHit[] = [];
  let totalConnectors = 0;

  for (const { connector, regex } of CONNECTOR_PATTERNS) {
    regex.lastIndex = 0;
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      totalConnectors += matches.length;
      hits.push({ connector, count: matches.length });
    }
  }

  hits.sort((a, b) => b.count - a.count || a.connector.localeCompare(b.connector));
  const connectorsPer100Words = Number(((totalConnectors / wordCount) * 100).toFixed(1));
  const warning =
    wordCount >= CONNECTOR_DIET_MIN_WORDS && connectorsPer100Words > CONNECTOR_DIET_WARN_THRESHOLD;
  const status: ConnectorDietReport['status'] =
    wordCount < CONNECTOR_DIET_MIN_WORDS ? 'quiet' : warning ? 'heavy' : 'healthy';

  return {
    wordCount,
    totalConnectors,
    connectorsPer100Words,
    warning,
    status,
    hits,
  };
}

export interface ConnectorDietProps {
  text: string;
  compact?: boolean;
  className?: string;
}

export const ConnectorDiet: React.FC<ConnectorDietProps> = ({
  text,
  compact = false,
  className = '',
}) => {
  const report = useMemo(() => analyzeConnectorDiet(text), [text]);

  const accentColor =
    report.status === 'heavy'
      ? 'var(--color-partial)'
      : report.status === 'healthy'
        ? 'var(--color-correct)'
        : 'var(--color-text-dim)';

  if (compact) {
    return (
      <div
        data-testid="connector-diet-pill"
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-mono tabular-nums ${className}`}
        style={{
          backgroundColor:
            report.status === 'heavy'
              ? 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface))'
              : 'var(--color-surface-2)',
          borderColor:
            report.status === 'heavy' ? 'var(--color-partial)' : 'var(--color-border)',
          color: accentColor,
        }}
        title={
          report.warning
            ? 'Mật độ từ nối cơ học đang > 6/100 từ — thử nối câu bằng đại từ chỉ định (this/such + danh từ) thay vì Moreover/However.'
            : 'Mật độ từ nối cơ học / 100 từ (mục tiêu ≤ 6)'
        }
      >
        {report.status === 'heavy' ? (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : report.status === 'healthy' ? (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>Từ nối {report.connectorsPer100Words.toFixed(1)}/100w</span>
      </div>
    );
  }

  return (
    <div
      data-testid="connector-diet-card"
      className={`rounded-[var(--radius-md)] border p-3 text-xs space-y-2 ${className}`}
      style={{
        backgroundColor:
          report.status === 'heavy'
            ? 'color-mix(in srgb, var(--color-partial) 10%, var(--color-surface))'
            : 'var(--color-surface-2)',
        borderColor: report.status === 'heavy' ? 'var(--color-partial)' : 'var(--color-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold" style={{ color: accentColor }}>
          {report.status === 'heavy' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Activity className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>Connector Diet · Mật độ từ nối</span>
        </div>
        <span className="font-mono font-bold tabular-nums" style={{ color: accentColor }}>
          {report.connectorsPer100Words.toFixed(1)} / 100 từ ({report.totalConnectors} cụm)
        </span>
      </div>

      {report.warning ? (
        <p className="leading-relaxed" style={{ color: 'var(--color-text)' }}>
          Đang vượt ngưỡng 6 từ nối/100 từ — giám khảo Band 8 ưu tiên nối ý ngầm bằng đại từ chỉ định
          (<em>this trend, such measures</em>) thay vì lạm dụng <em>Moreover / However / Furthermore</em>.
        </p>
      ) : (
        <p className="leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
          {report.wordCount < CONNECTOR_DIET_MIN_WORDS
            ? 'Sẽ tự đánh giá mật độ từ nối khi bài đạt từ 40 từ trở lên (mục tiêu ≤ 6/100 từ).'
            : 'Mạch liên kết đang rất tự nhiên (≤ 6 từ nối cơ học / 100 từ).'}
        </p>
      )}

      {report.hits.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {report.hits.slice(0, 6).map((h) => (
            <span
              key={h.connector}
              className="rounded-full border px-2 py-0.5 font-mono text-[11px]"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
            >
              {h.connector} ×{h.count}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default ConnectorDiet;
