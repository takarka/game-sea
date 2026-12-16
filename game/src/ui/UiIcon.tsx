import type { ReactNode } from 'react';

const symbols = {
  anchor: <><circle cx="12" cy="5" r="2.5" fill="#ffd76b" /><path d="M12 8v12m-4-9h8M4 14a8 8 0 0 0 16 0M2 16l2-2 2 2m12 0 2-2 2 2" /></>,
  sail: <><path d="M11 3 4 13h7z" fill="#ffd76b" /><path d="M14 5v8h5z" fill="#77d7c5" /><path d="M3 16h18l-3 4H6z" fill="#77d7c5" /><path d="M7 22h10" /></>,
  horn: <><path d="M5 10h4l9-5v14l-9-5H5z" fill="#ffd76b" /><path d="m8 15 2 5h3l-2-5m10-7 1-1m-1 5h2m-2 4 1 1" /></>,
  sound: <><path d="M3 9h4l5-4v14l-5-4H3z" fill="#77d7c5" /><path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" /></>,
  mute: <><path d="M3 9h4l5-4v14l-5-4H3z" fill="#d6dedc" /><path d="m16 9 5 6m0-6-5 6" /></>,
  replay: <><path d="M4 7v5h5M4 12a8 8 0 1 1 2.3 5.7" /><path d="m11 9 5 3-5 3z" fill="#ffd76b" /></>,
  settings: <><path d="m10 3-.5 2.5-2 .9-2.2-1.1-2 3.4 1.9 1.5v2.6l-1.9 1.5 2 3.4 2.2-1.1 2 .9.5 2.5h4l.5-2.5 2-.9 2.2 1.1 2-3.4-1.9-1.5v-2.6l1.9-1.5-2-3.4-2.2 1.1-2-.9L14 3z" fill="#dff4ee" /><circle cx="12" cy="11.5" r="2.8" /></>,
  wrench: <path d="M21 5a6 6 0 0 1-7.8 7.3l-7.7 7.8a2 2 0 0 1-2.8-2.8l7.8-7.7A6 6 0 0 1 17.8 2l-3.4 3.5 3.1 3.1z" fill="#77d7c5" />,
  hammer: <><path d="m10 10 3 3-7 8-3-3z" fill="#eeb679" /><path d="M8 6l4-4 8 7-4 4-2-2-2 2-3-3 2-2z" fill="#a9c6d6" /></>,
  check: <path d="m5 12 4 4L19 6" strokeWidth="2.6" />,
  close: <path d="m6 6 12 12M18 6 6 18" strokeWidth="2.4" />,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2.5" fill="#ffd76b" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1.4-3.4 1.5 1.5 0 0 1 1.1-2.6H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9Z" fill="#f7dda8" /><circle cx="7" cy="11" r="1.25" fill="#77d7c5" /><circle cx="10" cy="7" r="1.25" fill="#ef927f" /><circle cx="15" cy="7" r="1.25" fill="#9ab9ef" /></>,
  speed: <path d="m13 2-8 12h6l-1 8 9-12h-6z" fill="#ffd76b" />,
  passenger: <><circle cx="12" cy="7" r="3.5" fill="#ffd2ad" /><path d="M5 21v-2a7 7 0 0 1 14 0v2z" fill="#77d7c5" /></>,
  cargo: <><rect x="4" y="6" width="16" height="14" rx="2" fill="#f5c68c" /><path d="M4 11h16m-8-5v5m-2 5h4" /></>,
  wood: <><rect x="3" y="6" width="18" height="12" rx="2.5" fill="#f5c68c" /><path d="M6 10h3m4 0h5M6 14h12m-7-4 2 4" /></>,
  patch: <><rect x="3" y="7" width="18" height="10" rx="3" transform="rotate(-35 12 12)" fill="#f5c68c" /><path d="m9 10 4 5m-2-6 4 5" /></>,
  splash: <><path d="M12 3c2.5 4 5 6.7 5 10a5 5 0 0 1-10 0c0-3.3 2.5-6 5-10Z" fill="#83d8f1" /><path d="m3 9 1 2m16-2-1 2m-1 7 2 1m-14-1-2 1" /></>,
  fishing: <><path d="M4 21 12 5a5 5 0 0 1 9 2v5M3 18l4 2" /><path d="M21 12v4a2 2 0 1 1-4 0" /><path d="M3 23h8" stroke="#528eab" /></>,
  shop: <><path d="M5 9h14l-2 11H7z" fill="#ffd76b" /><path d="m8 9 4-5 4 5M3 9h18m-12 4 1 4m5-4-1 4" /></>,
  fuel: <><path d="M8 4h8l4 4v12H4V8z" fill="#ffd76b" /><path d="M8 4V2h7m1 2 2-2 4 3-3 2M8 11l8 6m0-6-8 6" /></>,
  oars: <><path d="m6 5 14 14M18 5 4 19" /><path d="m3 3-1 3 4 4 3-3-4-4zm18 0 1 3-4 4-3-3 4-4z" fill="#ffd76b" /></>,
  trash: <><path d="M5 7h14l-1 14H6z" fill="#a9c6d6" /><path d="M3 7h18M9 7V4h6v3m-5 4v6m4-6v6" /></>,
  map: <><path d="M3 6 9 3l6 3 6-3v15l-6 3-6-3-6 3z" fill="#f7dda8" /><path d="M9 3v15m6-12v15" /><circle cx="15.5" cy="10.5" r="1.5" fill="#ef927f" /></>,
} satisfies Record<string, ReactNode>;

export function UiIcon({ name, className }: { name: keyof typeof symbols; className?: string }) {
  return (
    <svg className={className ? `ui-icon ${className}` : 'ui-icon'} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {symbols[name]}
    </svg>
  );
}
