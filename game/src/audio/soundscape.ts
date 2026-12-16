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

  // weather: synthesized with WebAudio noise (no recorded rain in public/audio)
  private ctx: AudioContext | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private weatherRain = 0;
  private weatherWind = 0;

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
    if (this.weatherRain > 0.01 || this.weatherWind > 0.01) this.ensureWeatherAudio();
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
    if (this.ctx && this.rainGain && this.windGain) {
      const on = useGame.getState().muted ? 0 : duck;
      const now = this.ctx.currentTime;
      this.rainGain.gain.setTargetAtTime(this.weatherRain * 0.11 * on, now, 0.6);
      this.windGain.gain.setTargetAtTime(this.weatherWind * 0.09 * on, now, 0.8);
    }
  }

  private noiseBuffer(ctx: AudioContext, seconds: number, brown: boolean): AudioBuffer {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * white) / 1.02; d[i] = last * 3.5; } else d[i] = white;
    }
    return buf;
  }

  /** Rain hiss (filtered white noise) and soft wind (brown noise), both looping, silent until needed. */
  private ensureWeatherAudio(): void {
    if (this.ctx || !this.unlocked) return;
    const AC = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const loop = (buffer: AudioBuffer, filters: BiquadFilterNode[], gain: GainNode) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      let node: AudioNode = src;
      for (const f of filters) { node.connect(f); node = f; }
      node.connect(gain); gain.connect(ctx.destination);
      src.start();
    };
    const filter = (type: BiquadFilterType, freq: number, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    loop(this.noiseBuffer(ctx, 2.5, false), [filter('highpass', 700), filter('lowpass', 5200)], this.rainGain);
    loop(this.noiseBuffer(ctx, 4, true), [filter('lowpass', 520)], this.windGain);
    this.applyVolumes();
  }

  /** Weather loudness 0..1 (rain hiss, wind). Cheap to call; respects mute and ducking. */
  setWeather(rain: number, wind: number): void {
    this.weatherRain = Math.max(0, Math.min(1, rain));
    this.weatherWind = Math.max(0, Math.min(1, wind));
    if (this.weatherRain > 0.01 || this.weatherWind > 0.01) this.ensureWeatherAudio();
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
    this.applyVolumes();
  }

  /** A soft, far-away thunder rumble (low brown noise, slow swell and fade — never a crack). */
  thunder(): void {
    const ctx = this.ctx;
    if (!ctx || !this.unlocked || useGame.getState().muted) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 3.5, true);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 150;
    const g = ctx.createGain();
    const now = ctx.currentTime, peak = this.ducked ? 0.12 : 0.3;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.5);
    g.gain.setTargetAtTime(0, now + 0.9, 0.8);
    src.connect(lp); lp.connect(g); g.connect(ctx.destination);
    src.start(now);
    src.stop(now + 3.5);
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
