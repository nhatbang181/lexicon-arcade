import type { Judgement, JuiceEvent, Rank, SkinId, SkinModule } from './types';
import { CORE_JUICE_EVENTS, isSkinId } from './types';

export const REQUIRED_COLOR_TOKENS: readonly string[] = [
  '--color-bg',
  '--color-surface',
  '--color-surface-2',
  '--color-text',
  '--color-text-dim',
  '--color-text-faint',
  '--color-border',
  '--color-border-strong',
  '--color-correct',
  '--color-wrong',
  '--color-partial',
  '--color-info',
  '--color-on-accent',
  '--color-vocab',
  '--color-listening',
  '--color-reading',
  '--color-writing',
  '--color-speaking',
  '--color-brand',
  '--color-reading-bg',
  '--color-reading-ink',
  '--color-judge-perfect',
  '--color-judge-great',
  '--color-judge-good',
  '--color-judge-miss',
] as const;

export const REQUIRED_LOFI_SCENE_TOKENS: readonly string[] = [
  '--color-scene-bg',
  '--color-scene-1',
  '--color-text-on-scene',
  '--color-judge-perfect-on-scene',
  '--color-judge-miss-on-scene',
] as const;

export const REQUIRED_MATERIAL_TOKENS: readonly string[] = [
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--border-w',
  '--shadow-card',
  '--shadow-press',
  '--tilt-max',
  '--motion-scale',
] as const;

export const REQUIRED_SKIN_TOKENS: readonly string[] = [
  ...REQUIRED_COLOR_TOKENS,
  ...REQUIRED_MATERIAL_TOKENS,
] as const;

const REQUIRED_JUDGEMENTS: readonly Judgement[] = ['PERFECT', 'GREAT', 'GOOD', 'NEAR', 'MISS'];
const REQUIRED_RANKS: readonly Rank[] = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D'];

const RAW_HEX_RE = /(?<![\w&#/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/;
const RAW_COLOR_FN_RE = /\b(?:rgba?|hsla?)\(\s*\d[^)]*\)/i;

export interface RawColorFinding {
  path: string;
  value: string;
  match: string;
}

export interface TokenValidationResult {
  ok: boolean;
  missing: string[];
}

export interface CoreEventsCheckResult {
  ok: boolean;
  present: JuiceEvent[];
  missing: JuiceEvent[];
}

export interface SkinValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  missingCoreEvents: JuiceEvent[];
  missingTokens: string[];
  rawColors: RawColorFinding[];
}

/**
 * Kiểm tra tập token CSS đã trích xuất có đủ mọi token màu & vật liệu bắt buộc của skin hay không.
 */
export function validateSkinTokens(
  tokens: Readonly<Record<string, string | undefined>>,
  skinId?: SkinId,
): TokenValidationResult {
  const required =
    skinId === 'lofi'
      ? [...REQUIRED_SKIN_TOKENS, ...REQUIRED_LOFI_SCENE_TOKENS]
      : [...REQUIRED_SKIN_TOKENS];

  const missing: string[] = [];
  for (const token of required) {
    const val = tokens[token];
    if (typeof val !== 'string' || val.trim().length === 0) {
      missing.push(token);
    }
  }
  return { ok: missing.length === 0, missing };
}

/**
 * Kiểm tra bản đồ phản hồi của skin có khai báo đủ 7 sự kiện lõi (`CORE_JUICE_EVENTS`).
 */
export function checkCoreJuiceEvents(
  juiceMap: Partial<Record<JuiceEvent, unknown>> | null | undefined,
): CoreEventsCheckResult {
  const present: JuiceEvent[] = [];
  const missing: JuiceEvent[] = [];
  for (const ev of CORE_JUICE_EVENTS) {
    if (juiceMap && juiceMap[ev] != null) {
      present.push(ev);
    } else {
      missing.push(ev);
    }
  }
  return { ok: missing.length === 0, present, missing };
}

/**
 * Quét đệ quy dữ liệu thuần của skin để chặn mọi mã màu cứng (hex/rgb/rgba/hsl/hsla).
 * Bỏ qua nhánh `slots` vì đó là các component nạp lười.
 */
export function findRawColorsInData(
  value: unknown,
  currentPath = 'skin',
  seen = new WeakSet<object>(),
): RawColorFinding[] {
  const findings: RawColorFinding[] = [];

  if (typeof value === 'string') {
    const hexMatch = RAW_HEX_RE.exec(value);
    if (hexMatch) {
      findings.push({ path: currentPath, value, match: hexMatch[0] });
    }
    const fnMatch = RAW_COLOR_FN_RE.exec(value);
    if (fnMatch) {
      findings.push({ path: currentPath, value, match: fnMatch[0] });
    }
    return findings;
  }

  if (!value || typeof value !== 'object') {
    return findings;
  }

  if (seen.has(value)) return findings;
  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      findings.push(...findRawColorsInData(item, `${currentPath}[${idx}]`, seen));
    });
    return findings;
  }

  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (key === 'slots') continue;
    if (typeof entry === 'function') continue;
    findings.push(...findRawColorsInData(entry, `${currentPath}.${key}`, seen));
  }

  return findings;
}

/**
 * Xác thực trọn gói hợp đồng một `SkinModule` (và tuỳ chọn bảng token CSS đi kèm).
 */
export function validateSkinModule(
  mod: SkinModule,
  tokens?: Readonly<Record<string, string | undefined>>,
): SkinValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isSkinId(mod.id)) {
    errors.push(`Mã skin không hợp lệ: ${String(mod.id)}`);
  }

  // 1. Giọng chữ (voice)
  if (!mod.voice?.name?.trim()) {
    errors.push('Thiếu tên hiển thị trong voice.name');
  }
  if (!mod.voice?.tagline?.trim()) {
    errors.push('Thiếu mô tả ngắn trong voice.tagline');
  }
  for (const j of REQUIRED_JUDGEMENTS) {
    if (!mod.voice?.judgement?.[j]?.trim()) {
      errors.push(`Thiếu nhãn kết quả cho ${j}`);
    }
  }
  for (const r of REQUIRED_RANKS) {
    if (!mod.voice?.rankLabel?.[r]?.trim()) {
      errors.push(`Thiếu nhãn hạng cho ${r}`);
    }
  }

  // 2. Trần rung màn hình trong motion (G5 / INV-SK-09)
  if (mod.motion?.shake) {
    if (mod.motion.shake.maxPx > 4) {
      errors.push(`Biên độ rung motion.shake.maxPx=${mod.motion.shake.maxPx} vượt trần 4px`);
    }
    if (mod.motion.shake.maxMs > 250) {
      errors.push(`Thời lượng rung motion.shake.maxMs=${mod.motion.shake.maxMs} vượt trần 250ms`);
    }
  } else {
    errors.push('Thiếu cấu hình trần rung motion.shake');
  }

  // 3. Font bắt buộc
  if (!mod.fonts?.display?.trim() || !mod.fonts?.ui?.trim() || !mod.fonts?.body?.trim() || !mod.fonts?.num?.trim()) {
    errors.push('Thiếu một trong bốn vai trò chữ bắt buộc (display/ui/body/num)');
  }

  // 4. Đủ 7 sự kiện lõi (CORE_JUICE_EVENTS)
  const coreCheck = checkCoreJuiceEvents(mod.juice);
  if (!coreCheck.ok) {
    const msg = `Thiếu sự kiện phản hồi lõi (${coreCheck.missing.length}/7): ${coreCheck.missing.join(', ')}`;
    if (coreCheck.missing.length > 5) {
      errors.push(msg);
    } else {
      errors.push(msg);
    }
  }

  // 5. Chặn mã màu cứng trong dữ liệu TS (INV-SK-04)
  const rawColors = findRawColorsInData(mod, mod.id || 'skin');
  for (const finding of rawColors) {
    errors.push(`Phát hiện mã màu cứng "${finding.match}" tại ${finding.path}`);
  }

  // 6. Token CSS bắt buộc (nếu được truyền vào)
  let missingTokens: string[] = [];
  if (tokens) {
    const tokenRes = validateSkinTokens(tokens, isSkinId(mod.id) ? mod.id : undefined);
    missingTokens = tokenRes.missing;
    if (!tokenRes.ok) {
      errors.push(`Thiếu ${missingTokens.length} token CSS bắt buộc: ${missingTokens.join(', ')}`);
    }
  }

  // Cảnh báo nếu thiếu đường dẫn tài nguyên cơ sở
  if (!mod.assets?.basePath?.trim()) {
    warnings.push('Chưa khai báo assets.basePath');
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    missingCoreEvents: coreCheck.missing,
    missingTokens,
    rawColors,
  };
}
