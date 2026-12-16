/** Simple bright pictures for task cards: a 4-year-old reads the picture, not the text. */
import type { ReactNode } from 'react';
import { portraitOf } from '../content';
import { IconSvg } from './UiIcon';

const box = (children: ReactNode, label?: string) => (
  <svg viewBox="0 0 64 64" className="pic" role="img" aria-label={label}>{children}</svg>
);

/** Shell and star counters use the same outlined glyphs as the rest of the interface. */
export const Shell = ({ className = 'icon' }: { className?: string }) => <IconSvg name="shell" className={className} />;
export const Star = ({ className = 'icon' }: { className?: string }) => <IconSvg name="star" className={className} />;

const PARCEL: Record<string, string> = { red: '#e2483a', blue: '#3b7be0', yellow: '#ffc93d', green: '#4cb050', orange: '#ff8a2a', purple: '#9a5bd6', pink: '#ff8fb8', white: '#f4f4f4' };

function island(kind: string) {
  const top = {
    carrot: <><path d="M30 14 L36 36 L42 14 Z" fill="#ff8a1f" stroke="#c45f10" strokeWidth="2" strokeLinejoin="round"/><path d="M36 14 L32 5 M36 14 L36 4 M36 14 L41 6" stroke="#4caf50" strokeWidth="3" strokeLinecap="round"/></>,
    banana: <><path d="M22 30 C30 34 42 30 46 16 C44 26 34 30 24 26 Z" fill="#ffd23f" stroke="#c9901a" strokeWidth="2" strokeLinejoin="round"/><path d="M46 16 L47 12" stroke="#7a5a2a" strokeWidth="3" strokeLinecap="round"/></>,
    home: <><path d="M22 34 V22 L32 13 L42 22 V34 Z" fill="#f4c95d" stroke="#23304d" strokeWidth="2" strokeLinejoin="round"/><path d="M19 23 L32 11 L45 23" fill="none" stroke="#c5523f" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><rect x="29" y="26" width="6" height="8" fill="#7a4a2e"/></>,
    fishing_village: <g stroke="#23304d" strokeWidth="2" strokeLinejoin="round"><path d="M18 37V26l8-6 8 6v11z" fill="#83cbd8"/><path d="M30 38V23l9-7 9 7v14z" fill="#f4c95d"/><path d="m16 26 10-8 7 5m-5 1 11-10 11 9" fill="none" stroke="#b45a45" strokeWidth="3"/></g>,
    volcanic_island: <g stroke="#23304d" strokeWidth="2" strokeLinejoin="round"><path d="m16 39 12-23h8l11 23z" fill="#88776e"/><path d="m27 18 4 5 5-5" fill="none" stroke="#efaa6d"/><path d="M34 12q7-4 2-8" fill="none" stroke="#b6b1ac" strokeLinecap="round"/></g>,
    penguin_bay: <g stroke="#23304d" strokeWidth="2" strokeLinejoin="round"><path d="M18 40c0-14 6-22 14-22s14 8 14 22z" fill="#f4f8fb"/><path d="M26 40v-6q6-6 12 0v6z" fill="#5b8fd6"/></g>,
    polar_island: <g stroke="#23304d" strokeWidth="2" strokeLinejoin="round"><path d="m16 40 9-14 5 5 7-17 8 18 3-3 3 11z" fill="#d6eef7"/></g>,
  }[kind] ?? <circle cx="32" cy="24" r="8" fill="#4caf50"/>;
  return box(<>
    <ellipse cx="32" cy="50" rx="29" ry="9" fill="#3fb7c4"/>
    <ellipse cx="32" cy="42" rx="22" ry="10" fill="#f2d08a" stroke="#c9a35a" strokeWidth="2"/>
    <ellipse cx="32" cy="38" rx="15" ry="7" fill="#6cc24a"/>
    {top}
  </>, kind);
}

const parcel = (c: string) => box(<>
  <rect x="12" y="20" width="40" height="34" rx="4" fill={PARCEL[c] ?? c} stroke="#23304d" strokeWidth="2.5"/>
  <rect x="29" y="20" width="6" height="34" fill="#fff6d8"/><rect x="12" y="33" width="40" height="6" fill="#fff6d8"/>
  <path d="M32 20 C24 10 18 16 26 20 M32 20 C40 10 46 16 38 20" fill="none" stroke="#fff6d8" strokeWidth="4" strokeLinecap="round"/>
</>, c);

const arrow = () => box(<path d="M8 26 H38 V14 L58 32 L38 50 V38 H8 Z" fill="#ffc23d" stroke="#23304d" strokeWidth="3" strokeLinejoin="round"/>, '→');
const trash = () => box(<>
  <g transform="rotate(-30 32 34)"><rect x="24" y="18" width="16" height="34" rx="6" fill="#5fbf7a" stroke="#2f7a46" strokeWidth="2.5"/><rect x="28" y="9" width="8" height="11" rx="2" fill="#5fbf7a" stroke="#2f7a46" strokeWidth="2.5"/><rect x="27" y="5" width="10" height="6" rx="2" fill="#e2483a"/></g>
  <path d="M6 56 Q16 50 26 56 T46 56 T62 56" fill="none" stroke="#3fb7c4" strokeWidth="4" strokeLinecap="round"/>
</>, 'trash');
const net = () => box(<>
  <path d="M8 10 L40 42" stroke="#9c6b3e" strokeWidth="5" strokeLinecap="round"/>
  <circle cx="44" cy="46" r="14" fill="#fff6d8" stroke="#23304d" strokeWidth="3"/>
  <path d="M34 40 L54 40 M32 47 L56 47 M36 54 L52 54 M40 33 L40 59 M48 33 L48 59" stroke="#c9a35a" strokeWidth="1.5"/>
</>, 'net');
const fish = () => box(<>
  <path d="M10 32 C20 14 44 14 50 32 C44 50 20 50 10 32 Z" fill="#ff9a3d" stroke="#c45f10" strokeWidth="2.5"/>
  <path d="M50 32 L62 20 V44 Z" fill="#ff9a3d" stroke="#c45f10" strokeWidth="2.5" strokeLinejoin="round"/>
  <circle cx="22" cy="28" r="4" fill="#23304d"/><circle cx="21" cy="27" r="1.4" fill="#fff"/>
  <path d="M18 37 Q23 42 28 37" fill="none" stroke="#23304d" strokeWidth="2.5" strokeLinecap="round"/>
</>, 'fish');
const bulb = () => box(<g stroke="#23304d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
  <path d="M25 43c0-6-10-11-10-21a17 17 0 0 1 34 0c0 10-10 15-10 21z" fill="#ffd76b"/>
  <path d="M25 43h14v10l-4 4h-6l-4-4z" fill="#a9c6d6"/>
  <path d="m27 25 5 7 5-7m-5 7v11" fill="none"/>
</g>);
const oil = () => box(<g stroke="#23304d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
  <path d="M17 27h27l7-9 5 4-9 16v12H17z" fill="#83cbd8"/>
  <path d="M17 31h-5a7 7 0 0 0 0 14h5m6-18v-7h14v7" fill="none"/>
  <path d="M31 30c4 5 6 8 6 11a6 6 0 1 1-12 0c0-3 2-6 6-11z" fill="#ffd76b"/>
</g>);
const lighthouse = () => box(<g stroke="#23304d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
  <path d="m25 24-6 31h26l-6-31z" fill="#fff6dd"/>
  <path d="m22 39-2 9h24l-2-9z" fill="#e16a52"/>
  <path d="M23 16h18v11H23z" fill="#ffd76b"/>
  <path d="m20 16 12-9 12 9z" fill="#e16a52"/>
  <path d="m13 21-7-4m45 4 7-4M28 54v-8h8v8" fill="none"/>
</g>);
const pumice = () => box(<g stroke="#23304d" strokeWidth="2.5" strokeLinejoin="round">
  <path d="m11 36 8-14 14-7 16 6 8 14-9 13-19 3-13-6z" fill="#e6c6a2" />
  <path d="m11 36 18 5 18-5 10-1-9 13-19 3-13-6z" fill="#c29a7b" />
  <ellipse cx="26" cy="30" rx="4" ry="2.6" fill="#9b7761" stroke="none" />
  <ellipse cx="38" cy="24" rx="2.7" ry="2" fill="#9b7761" stroke="none" />
  <ellipse cx="44" cy="33" rx="3.5" ry="2.4" fill="#9b7761" stroke="none" />
  <path d="M6 55q6-4 12 0t12 0" fill="none" stroke="#459fba" strokeLinecap="round" />
</g>);

/** `bare`: the drawn (SVG) portraits without their backdrop, so a locked sticker is the character's silhouette. */
export function Portrait({ id, className = 'pic', bare }: { id: string; className?: string; bare?: boolean }) {
  const src = portraitOf(id);
  if (!src) return box(<circle cx="32" cy="32" r="24" fill="#ffd8b8"/>, id);
  const url = import.meta.env.BASE_URL + src + (bare && src.endsWith('.svg') ? '#bare' : '');
  return <img src={url} alt={id} className={className + ' portrait'} draggable={false} />;
}

/** One token of MissionDef.card: 'resident:akzhan', 'island:banana', 'parcel:red', 'arrow', 'trash', 'net', 'fish:happy'. */
export function CardPic({ token }: { token: string }) {
  const [kind, arg] = token.split(':');
  switch (kind) {
    case 'resident': return <Portrait id={arg} />;
    case 'island': return island(arg);
    case 'parcel': return parcel(arg);
    case 'arrow': return arrow();
    case 'trash': return trash();
    case 'net': return net();
    case 'fish': return fish();
    case 'bulb': return bulb();
    case 'oil': return oil();
    case 'lighthouse': return lighthouse();
    case 'pumice': return pumice();
    default: return box(<text x="32" y="40" textAnchor="middle" fontSize="28">?</text>, token);
  }
}
