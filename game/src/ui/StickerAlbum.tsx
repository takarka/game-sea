import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { island, resident } from '../content';
import { ISLAND_STICKERS, RESIDENT_STICKERS, SEA_STICKERS, type SeaCreature } from '../content/stickers';
import { tx } from '../i18n';
import { useGame } from '../state/store';
import { GameDialog } from './GameDialog';
import { CardPic, Portrait, Shell } from './icons';
import { Medal } from './kit';
import { IslandSticker } from './mapArt';
import { UiIcon } from './UiIcon';
import './depth.css';

const svg = (children: ReactNode) => (
  <svg viewBox="0 0 64 64" className="pic" aria-hidden="true" stroke="#23304d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">{children}</svg>
);

/** Sea creatures from bottles, drawn in the same outlined style as the task pictures. */
const SEA_PICS: Record<SeaCreature, ReactNode> = {
  starfish: svg(<>
    <path d="m32 6 7 16 17 2-13 11 4 17-15-9-15 9 4-17L8 24l17-2z" fill="#ff9a5c" />
    <circle cx="28" cy="28" r="2" fill="#23304d" stroke="none" /><circle cx="36" cy="28" r="2" fill="#23304d" stroke="none" />
    <path d="M28 35q4 3 8 0" fill="none" />
  </>),
  crab: svg(<>
    <path d="M10 22 6 12l8 4M54 22l4-10-8 4" fill="none" />
    <path d="M8 22a6 6 0 0 0 10 4M56 22a6 6 0 0 1-10 4" fill="#e2483a" />
    <ellipse cx="32" cy="38" rx="18" ry="12" fill="#e2483a" />
    <path d="M16 44 8 52m12-4-6 9m30-13 8 8m-12-4 6 9" fill="none" />
    <path d="M26 26v-6m12 6v-6" /><circle cx="26" cy="18" r="3" fill="#fff" /><circle cx="38" cy="18" r="3" fill="#fff" />
    <path d="M27 41q5 4 10 0" fill="none" />
  </>),
  octopus: svg(<>
    <path d="M14 34a18 18 0 0 1 36 0v6H14z" fill="#9a5bd6" />
    <path d="M16 40q-4 10 2 14m6-14q-2 10 4 14m8-14q2 10-4 14m10-14q4 10-2 14" fill="none" stroke="#9a5bd6" strokeWidth="6" />
    <path d="M16 40q-4 10 2 14m6-14q-2 10 4 14m8-14q2 10-4 14m10-14q4 10-2 14" fill="none" />
    <circle cx="26" cy="30" r="3" fill="#fff" /><circle cx="38" cy="30" r="3" fill="#fff" />
    <path d="M29 36q3 2 6 0" fill="none" />
  </>),
  dolphin: svg(<>
    <path d="M6 40C14 22 34 14 50 22l8-6-2 10c2 4 0 8-4 9-8 2-14-2-22 2l-6 10-2-8c-6 2-12 3-16 1z" fill="#6fa8dc" />
    <path d="M30 18l4-8 6 9" fill="#6fa8dc" />
    <circle cx="48" cy="27" r="2" fill="#23304d" stroke="none" />
    <path d="M4 56q8-6 16 0t16 0 16 0 12 0" fill="none" stroke="#7fd8cf" strokeWidth="4" />
  </>),
  whale: svg(<>
    <path d="M6 36c0-12 12-18 26-18 14 0 22 8 22 18 0 6-6 10-14 10H18C10 46 6 42 6 36z" fill="#3b7be0" />
    <path d="M54 36c4-2 6-8 4-12-4 2-6 4-6 8" fill="#3b7be0" />
    <path d="M10 40c8 4 30 4 40 0" fill="none" stroke="#dff4ee" strokeWidth="3" />
    <circle cx="18" cy="32" r="2" fill="#23304d" stroke="none" />
    <path d="M26 16q-2-8-8-8m8 8q2-8 8-9m-8 9v-10" fill="none" stroke="#7fd8cf" strokeWidth="3" />
  </>),
};

/** The picture of one sticker. `locked`: drawn as a silhouette, so the backdrop is left out. */
export function StickerPic({ id, locked }: { id: string; locked?: boolean }) {
  const [kind, arg] = id.split(':');
  if (kind === 'resident') return <Portrait id={arg} bare={locked} />;
  if (kind === 'island') {
    const lm = island(arg).landmark;
    return lm ? <IslandSticker kind={lm.kind} /> : <CardPic token={`island:${arg}`} />;
  }
  return <>{SEA_PICS[arg as SeaCreature] ?? null}</>;
}

function stickerName(id: string, lang: 'kk' | 'ru', t: (k: string) => string): string {
  const [kind, arg] = id.split(':');
  if (kind === 'resident') return tx(resident(arg).name, lang);
  if (kind === 'island') return tx(island(arg).name, lang);
  return t(`sea${arg[0].toUpperCase()}${arg.slice(1)}`);
}

/** The album: three pages of stickers; the ones not found yet are dark silhouettes. */
export function StickerAlbum({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const stickers = useGame((s) => s.stickers);
  const lang = useGame((s) => s.lang);
  const have = new Set(stickers);
  const pages: [string, string[], 'passenger' | 'map' | 'bottle'][] = [
    [t('albumResidents'), RESIDENT_STICKERS, 'passenger'],
    [t('albumIslands'), ISLAND_STICKERS, 'map'],
    [t('albumSea'), SEA_STICKERS, 'bottle'],
  ];
  return (
    <GameDialog titleId="album-title" className="album-dialog" onDismiss={onClose}>
      <div className="board-head album-head">
        <h2 id="album-title"><UiIcon name="album" />{t('album')}</h2>
        <Medal small icon="back" label={t('close')} onClick={onClose} />
      </div>
      <div className="album-pages">
        {pages.map(([title, ids, icon]) => (
          <section key={title} className="album-page" aria-label={title}>
            <h3><UiIcon name={icon} /><span>{title}</span><b>{t('albumCount', { have: ids.filter((id) => have.has(id)).length, total: ids.length })}</b></h3>
            <ul className="album-grid">
              {ids.map((id) => {
                const got = have.has(id);
                return (
                  <li key={id} className={got ? 'album-sticker' : 'album-sticker is-locked'} aria-label={got ? stickerName(id, lang, t) : t('albumLocked')}>
                    <span className="album-art"><StickerPic id={id} locked={!got} /></span>
                    {!got && <span className="album-lock" aria-hidden="true"><UiIcon name="lock" /></span>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </GameDialog>
  );
}

/** A new sticker (or shells from a bottle) pops up for a few seconds; it never blocks the game. */
export function StickerToast() {
  const { t } = useTranslation();
  const toast = useGame((s) => s.toast);
  const blocked = useGame((s) => !!s.celebration || !!s.offer || !s.onboarded);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!toast || blocked) return;
    setShown(toast.key);
    const id = setTimeout(() => setShown(null), 3200);
    return () => clearTimeout(id);
  }, [toast, blocked]);
  if (!toast || shown !== toast.key) return null;
  return (
    <div className="toast" key={toast.key} role="status">
      <span className="toast-art">{toast.sticker ? <StickerPic id={toast.sticker} /> : <UiIcon name="bottle" />}</span>
      <span className="toast-text">
        {toast.sticker ? t('stickerNew') : <>{t('bottleShells')} <b>+{toast.shells}<Shell className="toast-shell" /></b></>}
      </span>
    </div>
  );
}
