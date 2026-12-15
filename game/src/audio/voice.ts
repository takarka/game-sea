import type { Lang } from '../content/types';
import { useGame } from '../state/store';

let current: HTMLAudioElement | null = null;

/** Stop any currently playing voice line. */
export function stopVoice(): void {
  if (!current) return;
  current.pause();
  current.currentTime = 0;
  current = null;
}

/** Play a spoken phrase from `public/voice/<lang>/<id>.mp3`. */
export function playVoice(id: string, lang: Lang): void {
  stopVoice();
  if (useGame.getState().muted || typeof Audio === 'undefined') return;
  const audio = new Audio(`${import.meta.env.BASE_URL}voice/${lang}/${id}.mp3`);
  current = audio;
  audio.addEventListener('ended', () => {
    if (current === audio) current = null;
  });
  audio.play().catch(() => {
    if (current === audio) current = null;
  });
}
