import type { ReactNode } from 'react';
import type { LandmarkKind } from '../content/types';

/* Landmark glyphs for the sea chart: same family as UiIcon (viewBox 48, 3 px ink, round joins). */
const INK = '#23304d', PAPER = '#fffaf0', SUN = '#ffc23d', LEAF = '#5cc25a', CORAL = '#e0553c';
const WOOD = '#c58b52', SAND = '#f3d995', LAGOON = '#7fd8cf', ORANGE = '#f28a2e', SMOKE = '#d9dde3';

const smoke = (x: number, y: number) => <>
  <circle cx={x} cy={y} r="3.5" fill={SMOKE} /><circle cx={x + 4} cy={y - 6} r="4.5" fill={SMOKE} />
</>;

const glyphs: Record<LandmarkKind, ReactNode> = {
  flag: <>
    <path d="M9 44V27l9-8 9 8v17z" fill={SAND} />
    <path d="M6 29 18 18l12 11" stroke={INK} />
    <path d="M15 44v-8h6v8" />
    <path d="M33 44V5" />
    <path d="M33 7h11l-4 5 4 5H33z" fill={CORAL} />
  </>,
  carrot_mill: <>
    <path d="M30 18 C24 26 17 34 10 43 C18 38 27 31 35 24 C37 21 34 16 30 18Z" fill={ORANGE} />
    <path d="m21 29 3 2m-8 5 3 2" />
    <path d="M32 18c-1-5 0-9 3-12m-1 14c4-3 8-4 11-3m-12 1c3-5 6-7 10-8" stroke={LEAF} strokeWidth="4" />
    <path d="M32 18c-1-5 0-9 3-12m-1 14c4-3 8-4 11-3" strokeWidth="1.5" />
  </>,
  banana_palms: <>
    <path d="M23 45c2-9 2-19 5-27" stroke={WOOD} strokeWidth="6" />
    <path d="M23 45c2-9 2-19 5-27" strokeWidth="1.5" />
    <path d="M28 17C22 9 12 9 5 15c8-2 15-1 23 2z" fill={LEAF} />
    <path d="M28 17c3-8 11-12 18-9-7 1-13 4-18 9z" fill={LEAF} />
    <path d="M28 17c8-1 14 3 16 10-5-5-10-7-16-10z" fill={LEAF} />
    <path d="M28 17c-6 2-11 7-12 13 4-6 8-9 12-13z" fill={LEAF} />
    <path d="M30 20c2 3 2 7 0 9m4-9c2 2 2 5 1 7" stroke={SUN} strokeWidth="4" />
  </>,
  bamboo_grove: <>
    {[[11, 14], [22, 5], [33, 11]].map(([x, top]) => (
      <g key={x}>
        <rect x={x} y={top} width="6" height={44 - top} rx="2" fill={LEAF} />
        <path d={`M${x} ${top + 10}h6m-6 10h6m-6 10h6`} strokeWidth="2" />
      </g>
    ))}
    <path d="M17 18c4-3 7-3 9-1m6 7c4-3 7-3 9-1M28 13c-4-3-7-3-9-1" stroke={LEAF} strokeWidth="4" />
  </>,
  turtle_rock: <>
    <circle cx="40" cy="27" r="5" fill={LEAF} />
    <path d="M12 34l-4 6m26-6 4 6M14 20l-5-4m25 4 4-4" strokeWidth="4" />
    <path d="M6 32c0-12 8-19 18-19s18 7 18 19z" fill="#7fb34d" />
    <path d="M18 32l2-9h8l2 9M20 23l-6-4m14 4 6-4" strokeWidth="2.2" />
  </>,
  lighthouse: <>
    <path d="M17 44 19 17h10l2 27z" fill={PAPER} />
    <path d="M18.3 26h11.4l.7 9H17.6z" fill={CORAL} />
    <rect x="18" y="9" width="12" height="8" rx="1" fill={SUN} />
    <path d="M16 9 24 3l8 6z" fill={CORAL} />
    <path d="M9 13l-5-2m5 6H3m36-4 5-2m-5 6h6" stroke={SUN} strokeWidth="3.5" />
    <path d="M13 44h22" />
  </>,
  smokehouse: <>
    <path d="M10 37v8m10-8v8m8-8v8m10-8v8" strokeWidth="3.5" stroke={WOOD} />
    <path d="M10 37v8m10-8v8m8-8v8m10-8v8" strokeWidth="1.2" />
    <path d="M6 37h17V25H6z" fill={SAND} />
    <path d="M4 26l10.5-8L25 26z" fill={CORAL} />
    <path d="M25 37h17V27H25z" fill={WOOD} />
    <path d="M23 28l10.5-7L44 28z" fill={LAGOON} />
    <path d="M37 22v-6" strokeWidth="4" />
    {smoke(36, 11)}
  </>,
  volcano: <>
    <path d="M3 45 17 17h14l14 28z" fill="#9a7d64" />
    <path d="M17 17c2 2 4 3 7 3s5-1 7-3" fill="#6d6473" />
    <path d="M24 20c-2 6 1 9-1 14s1 8 0 11" stroke={ORANGE} strokeWidth="4" />
    {smoke(20, 10)}
    <circle cx="30" cy="6" r="4" fill={SMOKE} />
  </>,
  igloo: <>
    <path d="M5 44c0-17 8-27 19-27s19 10 19 27z" fill={PAPER} />
    <path d="M10 33h28M16 24h16M24 17v7m-8 9v11m16-11v11" strokeWidth="2" />
    <path d="M19 44v-8q5-6 10 0v8z" fill="#5b8fd6" />
    <path d="M40 18l6-4m-6 0 6 4" stroke={SUN} strokeWidth="3" />
  </>,
  iceberg: <>
    <path d="M3 45 14 25l6 6 8-24 10 26 4-5 4 17z" fill="#d6eef7" />
    <path d="M28 7l10 26M20 31l8-8 4 22" strokeWidth="2" stroke="#7bb6d6" />
    <path d="M3 45h42" />
  </>,
  clock_tower: <>
    <path d="M15 45V18h18v27z" fill={SAND} />
    <path d="M13 18 24 5l11 13z" fill={CORAL} />
    <circle cx="24" cy="27" r="6" fill={PAPER} />
    <path d="M24 23.5V27l2.5 1.5" strokeWidth="2" />
    <path d="M21 45v-8h6v8" />
  </>,
};

const stroke = { fill: 'none', stroke: INK, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** A landmark glyph centred on (0,0), `size` px wide (drawn inside a px-scaled group). */
export function LandmarkGlyph({ kind, size }: { kind: LandmarkKind; size: number }) {
  return (
    <g transform={`translate(${-size / 2} ${-size / 2}) scale(${size / 48})`} aria-hidden="true" {...stroke}>
      {glyphs[kind]}
    </g>
  );
}

/** Album sticker of a port island: its chart landmark standing on a little sandy island (viewBox 48). */
export function IslandSticker({ kind, label }: { kind: LandmarkKind; label?: string }) {
  return (
    <svg viewBox="0 0 48 48" className="pic" role="img" aria-label={label} aria-hidden={label ? undefined : true} {...stroke}>
      <path d="M2 41c6-3 10-3 15 0s11 3 15 0 10-3 14 0" stroke={LAGOON} strokeWidth="4" />
      <path d="M5 40c3-6 10-9 19-9s16 3 19 9z" fill={SAND} />
      <g transform="translate(7.5 1) scale(.69)" strokeWidth="4.3">{glyphs[kind]}</g>
    </svg>
  );
}
