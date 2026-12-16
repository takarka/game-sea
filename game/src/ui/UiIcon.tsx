import type { ReactNode } from 'react';

/**
 * One icon family for the whole game: viewBox 48, 3 px ink outline, round caps and joins,
 * one or two fills from the palette tokens (see style.css :root).
 */
const INK = '#23304d';
const PAPER = '#fffaf0';
const SUN = '#ffc23d';
const LEAF = '#5cc25a';
const LAGOON = '#7fd8cf';
const CORAL = '#e0553c';
const WOOD = '#c58b52';
const SAND = '#f3d995';
const SHELL = '#ffb09e';

const speaker = (fill: string) => <path d="M6 18h8l10-8v28l-10-8H6z" fill={fill} />;
const waves = <path d="M31 18a8 8 0 0 1 0 12m6-18a16 16 0 0 1 0 24" />;
const basket = <>
  <path d="M14 20a10 10 0 0 1 20 0" />
  <path d="M5 20h38l-5 22H10z" fill={WOOD} />
  <path d="m16 27 1 8m7-8v8m8-8-1 8" />
</>;

const symbols = {
  anchor: <><circle cx="24" cy="9" r="5" fill={SUN} /><path d="M24 14v28m-9-19h18M7 28a17 17 0 0 0 34 0M3 32l4-4 4 4m26 0 4-4 4 4" /></>,
  sail: <><path d="M24 5v29" /><path d="M21 8 8 29h13z" fill={PAPER} /><path d="M27 11v18h12z" fill={SUN} /><path d="M5 33h38l-6 9H11z" fill={WOOD} /></>,
  horn: <><path d="M8 19h9l20-11v32L17 29H8z" fill={SUN} /><path d="m12 29 4 11h7l-4-11m21-14 3-3m-2 12h4m-5 9 3 3" /></>,
  sound: <>{speaker(LAGOON)}{waves}</>,
  mute: <>{speaker(SAND)}<path d="m32 18 10 12m0-12L32 30" /></>,
  voice: <>{speaker(SUN)}{waves}</>,
  replay: <><path d="M10 14v10h10" /><path d="M10 24a15 15 0 1 1 4.4 10.6" /><path d="m21 17 11 7-11 7z" fill={SUN} /></>,
  back: <path d="M22 9 7 24l15 15v-8h17V17H22z" fill={SUN} />,
  close: <path d="m13 13 22 22m0-22L13 35" strokeWidth="4" />,
  check: <><path d="m10 25 9 9 19-20" strokeWidth="10" /><path d="m10 25 9 9 19-20" stroke="#fff" strokeWidth="4.5" /></>,
  lock: <><path d="M15 21v-6a9 9 0 0 1 18 0v6" /><rect x="9" y="21" width="30" height="22" rx="5" fill={SUN} /><path d="M24 29v6" /></>,
  settings: <>
    <path d="m21 4-1.5 5.5-4 2-5-2.5-4 6.5 4 3.5v4l-4 3.5 4 6.5 5-2.5 4 2L21 44h6l1.5-5.5 4-2 5 2.5 4-6.5-4-3.5v-4l4-3.5-4-6.5-5 2.5-4-2L27 4z" fill={LAGOON} />
    <circle cx="24" cy="24" r="6" fill={PAPER} />
  </>,
  helm: <>
    <path d="M24 3v42M3 24h42M9.2 9.2l29.6 29.6m0-29.6L9.2 38.8" />
    <circle cx="24" cy="24" r="13" strokeWidth="9" />
    <circle cx="24" cy="24" r="13" stroke={WOOD} strokeWidth="4" />
    <circle cx="24" cy="24" r="5" fill={SAND} />
  </>,
  map: <><path d="m5 12 12-6 14 6 12-6v30l-12 6-14-6-12 6z" fill={SAND} /><path d="M17 6v30m14-24v30" /><path d="m21 20 6 6m0-6-6 6" stroke={CORAL} /></>,
  flag: <><path d="M12 5v38" /><path d="M12 8h25l-7 8 7 8H12z" fill={CORAL} /></>,
  compass: <><circle cx="24" cy="24" r="19" fill={PAPER} /><path d="m24 8 6 16H18z" fill={CORAL} /><path d="m18 24 6 16 6-16z" fill={LAGOON} /></>,
  shell: <><path d="M24 43 8 33C5 21 11 8 24 5c13 3 19 16 16 28z" fill={SHELL} /><path d="M24 9v30m-8-26-2 21m18-21 2 21" /></>,
  star: <path d="m24 4 6 13 14 1.5-10.5 9.5 3 14L24 35l-12.5 7 3-14L4 18.5 18 17z" fill={SUN} />,
  wrench: <path d="M42 10a12 12 0 0 1-15.6 14.6L11 40.2a4 4 0 0 1-5.6-5.6L21 19.2A12 12 0 0 1 35.6 4l-6.8 7 6.2 6.2z" fill={LAGOON} />,
  hammer: <><path d="m21 21 6 6-15 16-6-6z" fill={WOOD} /><path d="m15 13 9-8 17 15-8 8-4-4-5 5-6-6 5-5z" fill={LAGOON} /></>,
  palette: <><path d="M24 5a19 19 0 1 0 0 38h3a4 4 0 0 0 3-7 3 3 0 0 1 2-5h4a7 7 0 0 0 7-7A19 19 0 0 0 24 5z" fill={SAND} /><circle cx="14" cy="22" r="3" fill={LAGOON} /><circle cx="20" cy="13" r="3" fill={CORAL} /><circle cx="30" cy="13" r="3" fill={LEAF} /></>,
  speed: <path d="M27 4 10 28h13l-3 16 18-25H25z" fill={SUN} />,
  passenger: <><circle cx="24" cy="14" r="8" fill={SAND} /><path d="M9 43v-4a15 15 0 0 1 30 0v4z" fill={LAGOON} /></>,
  cargo: <><rect x="7" y="12" width="34" height="29" rx="4" fill={WOOD} /><path d="M7 22h34M24 12v10m-5 11h10" /></>,
  board: <><path d="M14 33v11m20-11v11" /><rect x="5" y="6" width="38" height="27" rx="4" fill={WOOD} /><path d="M10 12h11v15H10zm17 0h11v15H27z" fill={PAPER} /></>,
  basket,
  shop: basket,
  fishing: <><path d="M8 43 30 7" /><path d="M30 7c8 2 11 9 11 19" /><circle cx="41" cy="30" r="4" fill={CORAL} /><circle cx="15" cy="32" r="4" fill={SUN} /><path d="M28 43q4-3 8 0t8 0" /></>,
  fuel: <><path d="M17 10V6h12v4" /><path d="M10 10h22l7 7v26H10z" fill={CORAL} /><path d="m17 22 14 12m0-12L17 34" /></>,
  oars: <><path d="m12 12 26 26M36 12 10 38" /><path d="m4 9 5-5 9 9-5 5zm40 0-5-5-9 9 5 5z" fill={WOOD} /></>,
  wood: <><rect x="5" y="12" width="38" height="24" rx="5" fill={WOOD} /><path d="M11 20h7m7 0h12M11 28h26" /></>,
  patch: <><rect x="6" y="14" width="36" height="20" rx="6" transform="rotate(-35 24 24)" fill={SAND} /><path d="m18 20 8 10m-4-12 8 10" /></>,
  splash: <><path d="M24 5c5 8 10 13 10 20a10 10 0 0 1-20 0c0-7 5-12 10-20z" fill={LAGOON} /><path d="m6 17 2 4m34-4-2 4m-2 15 4 2M10 36l-4 2" /></>,
  trash: <><path d="M10 14h28l-2 28H12z" fill={LAGOON} /><path d="M6 14h36M18 14V8h12v6m-10 8v12m8-12v12" /></>,
  // stage 7
  slow: <>
    <path d="M7 33a15 13 0 0 1 30 0z" fill={LEAF} />
    <path d="m14 24 5 9m6-14v14m6-12-3 12" />
    <path d="M37 30h3a5 5 0 0 0 0-10c-3 0-4 3-4 6" fill={SAND} />
    <path d="M12 33v6m20-6v6M5 33h34" />
  </>,
  album: <>
    <path d="M8 7h28a4 4 0 0 1 4 4v30H12a4 4 0 0 1-4-4z" fill={CORAL} />
    <path d="M12 41a4 4 0 0 1 0-8h28" fill={PAPER} />
    <path d="m24 12 3 6 6 .7-4.5 4.2 1.3 6.1-5.8-3.2-5.8 3.2 1.3-6.1-4.5-4.2 6-.7z" fill={SUN} />
  </>,
  bottle: <>
    <path d="M20 4h8v6l4 6v24a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4V16l4-6z" fill={LAGOON} />
    <path d="M20 22h8v12h-8z" fill={SAND} />
    <path d="M19 4h10" stroke={WOOD} strokeWidth="5" />
  </>,
  // weather
  cloud: <>
    <circle cx="33" cy="15" r="7" fill={SUN} />
    {cloudShape(PAPER)}
  </>,
  rain: <>
    {cloudShape('#dfe7f1', -5)}
    <path d="m15 33-3 7m12-7-3 7m12-7-3 7" stroke={LAGOON} strokeWidth="4" />
    <path d="m15 33-3 7m12-7-3 7m12-7-3 7" />
  </>,
  storm: <>
    {cloudShape('#b9c3d1', -5)}
    <path d="m26 30-6 8h6l-4 8 10-11h-6l4-5z" fill={SUN} />
    <path d="m13 33-2 5m24-5-2 5" stroke={LAGOON} strokeWidth="4" />
  </>,
  // sky panel: time of day and "the sky decides"
  morning: <><path d="M12 34a12 12 0 0 1 24 0z" fill="#ffe08a" /><path d="M24 8v6M10 17l4 4m24-4-4 4M5 34h38" /><path d="M10 41h28" stroke={LAGOON} /></>,
  day: <><circle cx="24" cy="24" r="10" fill={SUN} /><path d="M24 4v5m0 30v5M4 24h5m30 0h5M10 10l3.5 3.5m21 21L38 38M38 10l-3.5 3.5m-21 21L10 38" /></>,
  evening: <><path d="M10 36a14 14 0 0 1 28 0z" fill="#ff8a4c" /><path d="M4 36h40M12 43h10m8 0h6" /><path d="M8 16h9m14 0h9M14 23h20" stroke="#b78bd6" strokeWidth="4" /></>,
  night: <><path d="M31 5a18 18 0 1 0 12 30A15 15 0 0 1 31 5z" fill="#f6e7a6" /><path d="m36 9 1.5 3.5 3.5 1.5-3.5 1.5L36 19l-1.5-3.5L31 14l3.5-1.5z" fill={SUN} /></>,
  auto: <><path d="M9 21a15 15 0 0 1 26-8m4 4v-9h-9" /><path d="M39 27a15 15 0 0 1-26 8m-4-4v9h9" /><circle cx="24" cy="24" r="5" fill={SUN} /></>,
  fog: <>
    {cloudShape('#e3e8ee', -6)}
    <path d="M7 34h34M12 41h26" stroke={LAGOON} strokeWidth="4" />
    <path d="M7 34h34M12 41h26" />
  </>,
  // seasons
  summer: <>
    <circle cx="35" cy="12" r="7" fill={SUN} />
    <path d="M20 43c1-8 1-14 4-22" />
    <path d="M24 21c-6-6-12-3-14 1 4-2 8-1 14-1zm0 0c6-6 12-3 14 1-4-2-8-1-14-1zm0 0c-1-7 3-11 7-12-2 4-3 8-7 12zm0 0c1-7-3-11-7-12 2 4 3 8 7 12z" fill={LEAF} />
  </>,
  autumn: <>
    <path d="M24 44C10 40 6 26 8 10c14 0 28 4 32 18-2 10-8 14-16 16z" fill="#e8832f" />
    <path d="M24 44V22m0 2L14 15m10 9 10-7" />
  </>,
  winter: <>
    <path d="M24 5v38M7.5 14.5l33 19M7.5 33.5l33-19" />
    <path d="m19 9 5 5 5-5M19 39l5-5 5 5" />
    <circle cx="24" cy="24" r="5" fill="#d7ecff" />
  </>,
  spring: <>
    <path d="M24 30v14M24 38c-5-1-8-4-9-8m9 8c5-1 8-4 9-8" stroke={LEAF} strokeWidth="4" />
    {[[24, 11], [37, 20], [32, 35], [16, 35], [11, 20]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y - 2} r="6.5" fill="#ff9ec7" />)}
    <circle cx="24" cy="22" r="5.5" fill={SUN} />
  </>,
  rainbow: <>
    <path d="M5 38a19 19 0 0 1 38 0" stroke={CORAL} strokeWidth="9" />
    <path d="M11 38a13 13 0 0 1 26 0" stroke={SUN} strokeWidth="7" />
    <path d="M16 38a8 8 0 0 1 16 0" stroke={LAGOON} strokeWidth="6" />
    <path d="M1 38a23 23 0 0 1 46 0M20.5 38a3.5 3.5 0 0 1 7 0" />
  </>,
} satisfies Record<string, ReactNode>;

/** A puffy cloud for the weather icons, lifted by `dy`. */
function cloudShape(fill: string, dy = 0) {
  return <path d={`M12 ${34 + dy}a7 7 0 0 1 0-14 10 10 0 0 1 19-4 8 8 0 0 1 6 18z`} fill={fill} />;
}

export type IconName = keyof typeof symbols;

const strokeProps = {
  fill: 'none', stroke: INK, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round',
} as const;

/** The bare SVG with only the given class (used by Shell/Star counters that size themselves). */
export function IconSvg({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true" {...strokeProps}>
      {symbols[name]}
    </svg>
  );
}

export function UiIcon({ name, className }: { name: IconName; className?: string }) {
  return <IconSvg name={name} className={className ? `ui-icon ${className}` : 'ui-icon'} />;
}

/** The same glyph drawn inside another SVG (e.g. the sea chart), centred on x/y. */
export function IconGlyph({ name, x, y, size }: { name: IconName; x: number; y: number; size: number }) {
  const s = size / 48;
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${s})`} aria-hidden="true" {...strokeProps}>
      {symbols[name]}
    </g>
  );
}
