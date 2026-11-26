import React, { useId } from 'react';
import type { BossFamilyId } from '../../core/boss/taxonomy';
import type { BossStatus } from '../../core/boss/engine';

export interface BossAvatarProps {
  family: BossFamilyId;
  status: BossStatus;
  size?: number;
  className?: string;
}

const FAMILY_LABELS: Record<BossFamilyId, { name: string; tag: string }> = {
  ART: { name: 'Mèo Mạo Từ', tag: 'ART · a/an/the' },
  TENSE_SVA: { name: 'Cáo Thì Động Từ', tag: 'TENSE · SVA' },
  PREP_COL: { name: 'Cú Giới Từ', tag: 'PREP · COL' },
  MORPH: { name: 'Nhím Số Nhiều', tag: 'MORPH · -s/-ed' },
  SYN_AWK: { name: 'Rùa Mệnh Đề', tag: 'SYN · Clause' },
};

const FAMILY_PALETTE: Record<
  BossFamilyId,
  {
    auraA: string;
    auraB: string;
    clayHi: string;
    clayMid: string;
    clayLo: string;
    accentHi: string;
    accentLo: string;
    pillBorder: string;
  }
> = {
  ART: {
    auraA: 'oklch(0.92 0.06 48)',
    auraB: 'oklch(0.90 0.07 355)',
    clayHi: 'oklch(0.94 0.05 55)',
    clayMid: 'oklch(0.86 0.09 50)',
    clayLo: 'oklch(0.76 0.11 45)',
    accentHi: 'oklch(0.85 0.09 292)',
    accentLo: 'oklch(0.67 0.14 290)',
    pillBorder: 'oklch(0.91 0.06 48)',
  },
  TENSE_SVA: {
    auraA: 'oklch(0.91 0.07 48)',
    auraB: 'oklch(0.94 0.08 86)',
    clayHi: 'oklch(0.88 0.08 46)',
    clayMid: 'oklch(0.78 0.14 40)',
    clayLo: 'oklch(0.66 0.15 35)',
    accentHi: 'oklch(0.92 0.10 88)',
    accentLo: 'oklch(0.75 0.13 72)',
    pillBorder: 'oklch(0.89 0.07 48)',
  },
  PREP_COL: {
    auraA: 'oklch(0.89 0.07 290)',
    auraB: 'oklch(0.91 0.06 245)',
    clayHi: 'oklch(0.90 0.06 290)',
    clayMid: 'oklch(0.76 0.12 288)',
    clayLo: 'oklch(0.60 0.14 285)',
    accentHi: 'oklch(0.82 0.13 72)',
    accentLo: 'oklch(0.71 0.14 66)',
    pillBorder: 'oklch(0.88 0.07 290)',
  },
  MORPH: {
    auraA: 'oklch(0.92 0.08 162)',
    auraB: 'oklch(0.95 0.06 125)',
    clayHi: 'oklch(0.90 0.09 162)',
    clayMid: 'oklch(0.78 0.11 162)',
    clayLo: 'oklch(0.65 0.11 162)',
    accentHi: 'oklch(0.97 0.02 75)',
    accentLo: 'oklch(0.90 0.04 72)',
    pillBorder: 'oklch(0.90 0.08 162)',
  },
  SYN_AWK: {
    auraA: 'oklch(0.91 0.06 235)',
    auraB: 'oklch(0.95 0.07 95)',
    clayHi: 'oklch(0.89 0.07 235)',
    clayMid: 'oklch(0.77 0.11 238)',
    clayLo: 'oklch(0.63 0.12 242)',
    accentHi: 'oklch(0.95 0.08 95)',
    accentLo: 'oklch(0.77 0.12 86)',
    pillBorder: 'oklch(0.90 0.06 235)',
  },
};

const INK = 'oklch(0.28 0.04 300)';
const WHITE = 'oklch(0.99 0.005 90)';
const CREAM = 'oklch(0.97 0.015 78)';
const CHEEK = 'oklch(0.78 0.12 12)';
const MINT_HALO = 'oklch(0.80 0.12 162)';
const MINT_BADGE = 'oklch(0.74 0.13 162)';
const STUN_GOLD = 'oklch(0.85 0.13 85)';
const STUN_STROKE = 'oklch(0.74 0.14 78)';
const STUN_LAV = 'oklch(0.80 0.10 292)';

const BossEyes: React.FC<{ status: BossStatus; y: number; dx?: number }> = ({
  status,
  y,
  dx = 24,
}) => {
  const lx = 120 - dx;
  const rx = 120 + dx;
  if (status === 'stunned') {
    return (
      <g>
        <circle cx={lx} cy={y} r="10.5" fill={CREAM} stroke={INK} strokeWidth="2.4" />
        <circle cx={rx} cy={y} r="10.5" fill={CREAM} stroke={INK} strokeWidth="2.4" />
        <path
          d={`M ${lx - 5} ${y} C ${lx - 5} ${y - 6}, ${lx + 5} ${y - 6}, ${lx + 5} ${y} C ${lx + 5} ${y + 4}, ${lx - 2} ${y + 4}, ${lx - 2} ${y}`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={`M ${rx - 5} ${y} C ${rx - 5} ${y - 6}, ${rx + 5} ${y - 6}, ${rx + 5} ${y} C ${rx + 5} ${y + 4}, ${rx - 2} ${y + 4}, ${rx - 2} ${y}`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    );
  }
  if (status === 'defeated') {
    return (
      <g>
        <path
          d={`M ${lx - 10} ${y + 2} Q ${lx} ${y - 10} ${lx + 10} ${y + 2}`}
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={`M ${rx - 10} ${y + 2} Q ${rx} ${y - 10} ${rx + 10} ${y + 2}`}
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx={lx} cy={y} rx="9" ry="10.5" fill={INK} />
      <ellipse cx={rx} cy={y} rx="9" ry="10.5" fill={INK} />
      <circle cx={lx - 3} cy={y - 4} r="3.4" fill={WHITE} />
      <circle cx={rx - 3} cy={y - 4} r="3.4" fill={WHITE} />
      <circle cx={lx + 3} cy={y + 3} r="1.7" fill={WHITE} opacity="0.75" />
      <circle cx={rx + 3} cy={y + 3} r="1.7" fill={WHITE} opacity="0.75" />
      <path
        d={`M ${lx - 12} ${y - 15} Q ${lx} ${y - 10} ${lx + 10} ${y - 12}`}
        stroke={INK}
        strokeWidth="3.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.8"
      />
      <path
        d={`M ${rx - 10} ${y - 12} Q ${rx} ${y - 10} ${rx + 12} ${y - 15}`}
        stroke={INK}
        strokeWidth="3.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.8"
      />
    </g>
  );
};

export const BossAvatar: React.FC<BossAvatarProps> = ({
  family,
  status,
  size = 112,
  className = '',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const meta = FAMILY_LABELS[family];
  const pal = FAMILY_PALETTE[family];
  const bodyTransform =
    status === 'stunned'
      ? 'rotate(-6 120 130)'
      : status === 'defeated'
        ? 'translate(0 5) scale(0.95)'
        : undefined;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 240"
      width={size}
      height={size}
      role="img"
      aria-label={`${meta.name} (${status})`}
      className={`shrink-0 select-none ${className}`}
      data-testid={`boss-avatar-${family.toLowerCase()}`}
    >
      <defs>
        <radialGradient id={`${uid}-aura`} cx="50%" cy="45%" r="52%">
          <stop offset="0%" stopColor={pal.auraA} stopOpacity="0.92" />
          <stop offset="100%" stopColor={pal.auraB} stopOpacity="0.18" />
        </radialGradient>
        <radialGradient id={`${uid}-clay`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor={pal.clayHi} />
          <stop offset="58%" stopColor={pal.clayMid} />
          <stop offset="100%" stopColor={pal.clayLo} />
        </radialGradient>
        <radialGradient id={`${uid}-accent`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor={pal.accentHi} />
          <stop offset="100%" stopColor={pal.accentLo} />
        </radialGradient>
      </defs>

      <circle cx="120" cy="124" r="96" fill={`url(#${uid}-aura)`} />
      <ellipse cx="120" cy="202" rx="60" ry="12" fill={INK} opacity="0.12" />

      <g transform={bodyTransform} opacity={status === 'defeated' ? 0.94 : 1}>
        {family === 'ART' && (
          <>
            <path
              d="M 168 176 C 202 174, 206 134, 184 128"
              stroke={pal.clayMid}
              strokeWidth="15"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M 68 96 L 62 56 Q 62 46 72 52 L 102 74 Z" fill={`url(#${uid}-clay)`} />
            <path d="M 73 86 L 70 63 L 91 76 Z" fill={CHEEK} opacity="0.65" />
            <path d="M 172 96 L 178 56 Q 178 46 168 52 L 138 74 Z" fill={`url(#${uid}-clay)`} />
            <path d="M 167 86 L 170 63 L 149 76 Z" fill={CHEEK} opacity="0.65" />
            <rect x="58" y="72" width="124" height="120" rx="58" fill={`url(#${uid}-clay)`} />
            <ellipse cx="94" cy="92" rx="26" ry="12" fill={WHITE} opacity="0.4" transform="rotate(-14 94 92)" />
            <ellipse cx="120" cy="166" rx="34" ry="22" fill={CREAM} opacity="0.85" />
            <ellipse cx="128" cy="68" rx="40" ry="14" fill={`url(#${uid}-accent)`} transform="rotate(8 128 68)" />
            <circle cx="132" cy="53" r="6" fill={pal.accentLo} />
            <ellipse cx="78" cy="136" rx="10" ry="6.5" fill={CHEEK} opacity="0.55" />
            <ellipse cx="162" cy="136" rx="10" ry="6.5" fill={CHEEK} opacity="0.55" />
            <BossEyes status={status} y={122} dx={24} />
            <polygon points="116,131 124,131 120,136" fill={CHEEK} />
            <path d="M 111 141 Q 115.5 147 120 141 Q 124.5 147 129 141" stroke={INK} strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <g transform="translate(46, 94)">
              <rect x="-18" y="-12" width="36" height="22" rx="11" fill={WHITE} stroke={pal.accentLo} strokeWidth="2" />
              <text x="0" y="3" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>the?</text>
            </g>
          </>
        )}

        {family === 'TENSE_SVA' && (
          <>
            <path d="M 164 176 C 210 172, 212 118, 178 122 C 166 124, 162 152, 164 176 Z" fill={`url(#${uid}-clay)`} />
            <path d="M 192 128 C 202 126, 204 144, 188 146 Z" fill={CREAM} />
            <path d="M 66 96 L 56 46 Q 56 38 66 44 L 106 72 Z" fill={`url(#${uid}-clay)`} />
            <path d="M 72 84 L 66 56 L 94 74 Z" fill={CREAM} />
            <path d="M 174 96 L 184 46 Q 184 38 174 44 L 134 72 Z" fill={`url(#${uid}-clay)`} />
            <path d="M 168 84 L 174 56 L 146 74 Z" fill={CREAM} />
            <path d="M 60 124 C 60 76, 180 76, 180 124 C 180 174, 156 194, 120 194 C 84 194, 60 174, 60 124 Z" fill={`url(#${uid}-clay)`} />
            <path d="M 64 136 Q 90 132 120 156 Q 150 132 176 136 C 174 174, 150 193, 120 193 C 90 193, 66 174, 64 136 Z" fill={CREAM} />
            <ellipse cx="98" cy="92" rx="24" ry="10" fill={WHITE} opacity="0.38" transform="rotate(-12 98 92)" />
            <ellipse cx="78" cy="140" rx="10" ry="6" fill={CHEEK} opacity="0.5" />
            <ellipse cx="162" cy="140" rx="10" ry="6" fill={CHEEK} opacity="0.5" />
            <BossEyes status={status} y={122} dx={24} />
            <ellipse cx="120" cy="134" rx="5.5" ry="4" fill={INK} />
            <path d="M 113 142 Q 120 148 127 142" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <g transform="translate(176, 166)">
              <circle cx="0" cy="0" r="17" fill={`url(#${uid}-accent)`} stroke={pal.accentLo} strokeWidth="2.2" />
              <circle cx="0" cy="0" r="12" fill={WHITE} />
              <line x1="0" y1="0" x2="0" y2="-7" stroke={pal.clayLo} strokeWidth="2.2" strokeLinecap="round" />
              <line x1="0" y1="0" x2="6" y2="3" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            </g>
          </>
        )}

        {family === 'PREP_COL' && (
          <>
            <ellipse cx="56" cy="140" rx="17" ry="29" fill={pal.clayLo} transform="rotate(14 56 140)" />
            <ellipse cx="184" cy="140" rx="17" ry="29" fill={pal.clayLo} transform="rotate(-14 184 140)" />
            <path d="M 74 78 L 68 50 L 94 68 Z" fill={pal.clayLo} />
            <path d="M 166 78 L 172 50 L 146 68 Z" fill={pal.clayLo} />
            <ellipse cx="120" cy="130" rx="64" ry="64" fill={`url(#${uid}-clay)`} />
            <ellipse cx="96" cy="86" rx="26" ry="11" fill={WHITE} opacity="0.4" transform="rotate(-15 96 86)" />
            <ellipse cx="120" cy="162" rx="38" ry="25" fill={CREAM} />
            <circle cx="96" cy="118" r="22" fill={WHITE} opacity="0.92" />
            <circle cx="144" cy="118" r="22" fill={WHITE} opacity="0.92" />
            <circle cx="96" cy="118" r="22" fill="none" stroke={INK} strokeWidth="3" />
            <circle cx="144" cy="118" r="22" fill="none" stroke={INK} strokeWidth="3" />
            <line x1="118" y1="118" x2="122" y2="118" stroke={INK} strokeWidth="3" />
            <BossEyes status={status} y={118} dx={24} />
            <polygon points="113,128 127,128 120,139" fill={`url(#${uid}-accent)`} />
            <g transform="translate(52, 86)">
              <rect x="-22" y="-11" width="44" height="22" rx="11" fill={WHITE} stroke={pal.clayLo} strokeWidth="2" />
              <text x="0" y="4" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={INK}>in / on</text>
            </g>
          </>
        )}

        {family === 'MORPH' && (
          <>
            <g fill={`url(#${uid}-clay)`}>
              <circle cx="72" cy="96" r="22" />
              <circle cx="94" cy="72" r="24" />
              <circle cx="122" cy="64" r="24" />
              <circle cx="150" cy="74" r="24" />
              <circle cx="170" cy="98" r="22" />
              <circle cx="64" cy="128" r="20" />
              <circle cx="176" cy="128" r="20" />
              <ellipse cx="120" cy="134" rx="68" ry="58" />
            </g>
            <ellipse cx="104" cy="72" rx="22" ry="9" fill={WHITE} opacity="0.38" transform="rotate(-12 104 72)" />
            <ellipse cx="120" cy="144" rx="52" ry="46" fill={`url(#${uid}-accent)`} />
            <circle cx="76" cy="112" r="11" fill={pal.accentLo} />
            <circle cx="164" cy="112" r="11" fill={pal.accentLo} />
            <ellipse cx="82" cy="148" rx="10" ry="6" fill={CHEEK} opacity="0.5" />
            <ellipse cx="158" cy="148" rx="10" ry="6" fill={CHEEK} opacity="0.5" />
            <BossEyes status={status} y={134} dx={22} />
            <ellipse cx="120" cy="146" rx="6" ry="4.5" fill={INK} />
            <path d="M 112 154 Q 120 160 128 154" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <g transform="translate(64, 72) rotate(-14)">
              <rect x="-15" y="-11" width="30" height="21" rx="10" fill={WHITE} stroke={pal.clayLo} strokeWidth="2" />
              <text x="0" y="3.5" textAnchor="middle" fontSize="11" fontWeight="800" fill={INK}>-s</text>
            </g>
            <g transform="translate(178, 76) rotate(12)">
              <rect x="-17" y="-11" width="34" height="21" rx="10" fill={WHITE} stroke={pal.clayLo} strokeWidth="2" />
              <text x="0" y="3.5" textAnchor="middle" fontSize="11" fontWeight="800" fill={INK}>-ed</text>
            </g>
          </>
        )}

        {family === 'SYN_AWK' && (
          <>
            <path d="M 52 152 C 52 72, 188 72, 188 152 Z" fill={`url(#${uid}-clay)`} />
            <rect x="46" y="144" width="148" height="18" rx="9" fill={CREAM} stroke={pal.clayMid} strokeWidth="2" />
            <ellipse cx="96" cy="96" rx="28" ry="11" fill={WHITE} opacity="0.4" transform="rotate(-18 96 96)" />
            <text x="120" y="114" textAnchor="middle" fontSize="24" fontWeight="800" fill={WHITE} opacity="0.9">;</text>
            <ellipse cx="68" cy="176" rx="18" ry="11" fill={`url(#${uid}-accent)`} transform="rotate(-14 68 176)" />
            <ellipse cx="172" cy="176" rx="18" ry="11" fill={`url(#${uid}-accent)`} transform="rotate(14 172 176)" />
            <ellipse cx="120" cy="148" rx="48" ry="42" fill={`url(#${uid}-accent)`} />
            <ellipse cx="86" cy="154" rx="9.5" ry="6" fill={CHEEK} opacity="0.5" />
            <ellipse cx="154" cy="154" rx="9.5" ry="6" fill={CHEEK} opacity="0.5" />
            <BossEyes status={status} y={142} dx={20} />
            <path d="M 112 160 Q 120 167 128 160" stroke={INK} strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <g transform="translate(178, 92)">
              <rect x="-20" y="-11" width="40" height="22" rx="11" fill={WHITE} stroke={pal.clayLo} strokeWidth="2" />
              <text x="0" y="3.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={INK}>which</text>
            </g>
          </>
        )}
      </g>

      {status === 'stunned' && (
        <g>
          <ellipse cx="120" cy="46" rx="52" ry="12" fill="none" stroke={STUN_GOLD} strokeWidth="2.8" strokeDasharray="7 6" />
          <path d="M 74 44 L 77 36 L 80 44 L 88 47 L 80 50 L 77 58 L 74 50 L 66 47 Z" fill={STUN_GOLD} stroke={STUN_STROKE} strokeWidth="1.2" />
          <path d="M 162 40 L 164.5 33 L 167 40 L 174 42.5 L 167 45 L 164.5 52 L 162 45 L 155 42.5 Z" fill={STUN_LAV} />
        </g>
      )}

      {status === 'defeated' && (
        <g>
          <ellipse cx="120" cy="36" rx="34" ry="9" fill="none" stroke={MINT_HALO} strokeWidth="4.2" />
          <g transform="translate(174, 166)">
            <circle cx="0" cy="0" r="21" fill={MINT_BADGE} />
            <path d="M -9 1 L -2 8 L 11 -7" stroke={WHITE} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        </g>
      )}

      <g transform="translate(120, 218)">
        <rect x="-50" y="-13" width="100" height="24" rx="12" fill={WHITE} fillOpacity="0.92" stroke={pal.pillBorder} strokeWidth="2" />
        <text x="0" y="4" textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>
          {meta.tag}
        </text>
      </g>
    </svg>
  );
};

export default BossAvatar;
