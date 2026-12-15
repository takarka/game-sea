import type { BoatId } from '../content/types';
import { useGame } from '../state/store';

export type SfxName = 'collect' | 'dock' | 'celebrate';

const base = () => `${import.meta.env.BASE_URL}audio/`;

function boatTrack(boat: BoatId): string {
  switch (boat) {
    case 'rowboat': return 'boat_rowboat.mp3';
    case 'sailboat': return 'boat_sailboat.mp3';
    case 'motorboat': return 'boat_motor.mp3';
    case 'steamer':
    case 'ship': return 'boat_steamer.mp3';
  }
}

class Soundscape {
  private unlocked = false;
  private ducked = false;
  private currentBoat: BoatId = 'rowboat';
  private speedRatio = 0;

  private music: HTMLAudioElement | null = null;
  private ocean: HTMLAudioElement | null = null;
  private boatLoop: HTMLAudioElement | null = null;
  private gullTimer: number | null = null;

  private makeLoop(file: string, volume: number): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    const el = new Audio(base() + file);
    el.loop = true;
    el.volume = volume;
    return el;
  }

  /** Call on first user interaction to start ambient loops (browser autoplay policy). */
  unlock(): void {
    if (this.unlocked || typeof Audio === 'undefined') return;
    this.unlocked = true;
    this.music = this.makeLoop('music_lagoon.mp3', 0.22);
    this.ocean = this.makeLoop('ocean_ambient.mp3', 0.24);
    this.boatLoop = this.makeLoop(boatTrack(this.currentBoat), 0);
    this.syncPlayback();
    this.scheduleGull();
  }

  /** Duck background music/ambient while a character voice line is speaking. */
  setDucked(ducked: boolean): void {
    this.ducked = ducked;
    this.applyVolumes();
  }

  /** Update boat type & speed (0..1) every frame or tick. */
  updateBoat(boat: BoatId, speedRatio: number): void {
    this.speedRatio = Math.max(0, Math.min(1, speedRatio));
    if (boat !== this.currentBoat) {
      this.currentBoat = boat;
      if (this.boatLoop) {
        this.boatLoop.pause();
        this.boatLoop = this.makeLoop(boatTrack(boat), 0);
        this.syncPlayback();
      }
    }
    this.applyVolumes();
  }

  /** Sync play/pause state with `muted` flag in store. */
  syncPlayback(): void {
    if (!this.unlocked) return;
    const muted = useGame.getState().muted;
    const loops = [this.music, this.ocean, this.boatLoop];
    for (const el of loops) {
      if (!el) continue;
      if (muted) {
        el.pause();
      } else if (el.paused) {
        el.play().catch(() => {});
      }
    }
    this.applyVolumes();
  }

  private applyVolumes(): void {
    const duck = this.ducked ? 0.35 : 1;
    if (this.music) this.music.volume = 0.22 * duck;
    if (this.ocean) this.ocean.volume = (0.20 + this.speedRatio * 0.12) * duck;
    if (this.boatLoop) this.boatLoop.volume = (this.speedRatio > 0.05 ? 0.08 + this.speedRatio * 0.34 : 0) * duck;
  }

  private scheduleGull(): void {
    if (this.gullTimer !== null || typeof window === 'undefined') return;
    const delay = 18000 + Math.random() * 18000;
    this.gullTimer = window.setTimeout(() => {
      this.gullTimer = null;
      if (this.unlocked && !useGame.getState().muted && !this.ducked) {
        this.playOne('seagulls.mp3', 0.22);
      }
      this.scheduleGull();
    }, delay);
  }

  private playOne(file: string, volume: number): void {
    if (useGame.getState().muted || typeof Audio === 'undefined') return;
    const el = new Audio(base() + file);
    el.volume = volume;
    el.play().catch(() => {});
  }

  playSfx(name: SfxName): void {
    const vol = name === 'celebrate' ? 0.45 : name === 'dock' ? 0.38 : 0.42;
    this.playOne(`sfx_${name}.mp3`, vol);
  }

  playHorn(boat: BoatId): void {
    const file = boat === 'steamer' || boat === 'ship' ? 'horn_ship.mp3' : 'horn_small.mp3';
    this.playOne(file, 0.48);
  }
}

export const soundscape = new Soundscape();
