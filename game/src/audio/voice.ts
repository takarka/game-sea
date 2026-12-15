import type { Lang } from '../content/types';
import { useGame } from '../state/store';
import { soundscape } from './soundscape';

let current: HTMLAudioElement | null = null;

/** Stop any currently playing voice line. */
export function stopVoice(): void {
  if (!current) return;
  current.pause();
  current.currentTime = 0;
  current = null;
  soundscape.setDucked(false);
}

/** Play a spoken phrase from `public/voice/<lang>/<id>.mp3`. */
export function playVoice(id: string, lang: Lang): void {
  stopVoice();
  if (useGame.getState().muted || typeof Audio === 'undefined') return;
  const audio = new Audio(`${import.meta.env.BASE_URL}voice/${lang}/${id}.mp3`);
  current = audio;
  soundscape.setDucked(true);
  const done = () => {
    if (current === audio) {
      current = null;
      soundscape.setDucked(false);
    }
  };
  audio.addEventListener('ended', done);
  audio.play().catch(done);
}
