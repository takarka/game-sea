/**
 * Weather controller (pure, no three.js): calm → cloudy/wind → rain → gentle storm → clearing + rainbow.
 * A slow global cycle picks what the sky wants; each zone caps how far it may go (lagoon: light rain only),
 * the caps blend smoothly across zone edges, and the level at the boat eases towards the target over ~15 s.
 * Runtime only: nothing here is saved.
 */
import {
  DEFAULT_WEATHER_CAP, RAINBOW_SECONDS, WEATHER_BLEND_TAU, WEATHER_CYCLE, WEATHER_MIN_LEVEL, WEATHER_PEAK,
  WEATHER_ZONE_BLEND, ZONE_WEATHER_CAP, type ZoneLike,
} from '../content/weather';
import { mulberry, smoothstep } from './noise';

export type WeatherKind = 'calm' | 'cloudy' | 'rain' | 'storm';
export type WeatherOverride = WeatherKind | 'rainbow';
/** What the child can pick by hand: the four weathers plus fog (fog has no level of its own). */
export type ManualWeather = WeatherKind | 'fog';
export type WeatherPhase = 'fair' | 'building' | 'event' | 'clearing';
export type WeatherEvent = 'rain' | 'rainbow';

const OVERRIDES: readonly WeatherOverride[] = ['calm', 'cloudy', 'rain', 'storm', 'rainbow'];

/** Dev/test override from the URL: `?weather=calm|cloudy|rain|storm|rainbow`. */
export function parseWeatherOverride(search: string): WeatherOverride | null {
  const v = new URLSearchParams(search).get('weather');
  return v && (OVERRIDES as readonly string[]).includes(v) ? v as WeatherOverride : null;
}

/** How far the weather may go at a point: zone caps blended over WEATHER_ZONE_BLEND metres at zone edges. */
export function weatherCapAt(x: number, z: number, zones: readonly ZoneLike[]): number {
  let sum = 0, weight = 0, nearest = DEFAULT_WEATHER_CAP, best = -Infinity;
  for (const zone of zones) {
    const cap = ZONE_WEATHER_CAP[zone.id] ?? DEFAULT_WEATHER_CAP;
    const inset = zone.radius - Math.hypot(x - zone.center[0], z - zone.center[1]);
    const w = smoothstep(-WEATHER_ZONE_BLEND, WEATHER_ZONE_BLEND, inset);
    sum += w * cap; weight += w;
    if (inset > best) { best = inset; nearest = cap; }
  }
  return weight > 1e-4 ? sum / weight : nearest;
}

/** Everything the world needs to draw a weather level. */
export interface WeatherLook {
  level: number;
  /** 0..1 grey sky, dimmer sun. */
  cloud: number;
  /** 0..1 rain drops. */
  rain: number;
  /** 0..1 storm: darker sky, bigger waves, distant lightning. */
  storm: number;
  /** 0..1 wind (gulls hide, sound). */
  wind: number;
  /** Multiplier of the Gerstner amplitudes (applied the same on CPU and GPU, calm near piers). */
  waveBoost: number;
}

export function weatherLook(level: number): WeatherLook {
  const rain = smoothstep(0.3, 0.75, level), storm = smoothstep(0.75, 1, level);
  return {
    level,
    cloud: smoothstep(0.05, 0.4, level),
    rain,
    storm,
    wind: smoothstep(0.15, 0.5, level),
    waveBoost: 1 + 0.25 * rain + 0.3 * storm,
  };
}

const KIND_FROM: [WeatherKind, number][] = [['storm', 0.85], ['rain', 0.4], ['cloudy', 0.12]];
/** The picture for a level, with a little hysteresis so the badge does not flicker at a threshold. */
export function weatherKind(level: number, previous: WeatherKind = 'calm'): WeatherKind {
  const rank = (k: WeatherKind) => ['calm', 'cloudy', 'rain', 'storm'].indexOf(k);
  for (const [kind, at] of KIND_FROM) {
    const margin = rank(previous) >= rank(kind) ? -0.04 : 0.04;
    if (level >= at + margin) return kind;
  }
  return 'calm';
}

export interface WeatherInput {
  x: number;
  z: number;
  captainLevel: number;
  /** The cycle clock runs while sailing; an event that already started finishes even in port. */
  atSea: boolean;
  zones: readonly ZoneLike[];
}

export class WeatherController {
  phase: WeatherPhase = 'fair';
  phaseLeft: number;
  /** Peak of the current event (rain or storm). */
  peak: number = WEATHER_PEAK.rain;
  /** Smoothed weather level at the boat. */
  level = 0;
  kind: WeatherKind = 'calm';
  /** Seconds of rainbow left. */
  rainbowLeft = 0;
  /** The child's choice from the sky panel (null = the sky decides). Ignores level and zone caps. */
  manual: WeatherKind | null = null;
  /** Fog picked by hand (a soft white-out, no rain). Eases in and out. */
  fogWanted = false;
  fog = 0;
  private eventMax = 0;
  private rainSaid = false;
  private rainbowGiven = false;
  private rnd: () => number;

  constructor(readonly override: WeatherOverride | null = null, seed = 7) {
    this.rnd = mulberry(seed);
    this.phaseLeft = this.span(WEATHER_CYCLE.fair);
  }

  /** Picks the weather by hand (or `null` to give it back to the sky). A rainbow follows a rain that is switched off. */
  setManual(choice: ManualWeather | null) {
    this.fogWanted = choice === 'fog';
    const kind: WeatherKind | null = choice === 'fog' ? 'calm' : choice;
    if (kind === this.manual) return;
    this.manual = kind;
    if (kind === 'rain' || kind === 'storm') { this.rainbowGiven = false; this.eventMax = 0; this.rainSaid = false; }
    if (kind === null) { this.phase = 'fair'; this.phaseLeft = this.span(WEATHER_CYCLE.fair); }
  }

  private span([a, b]: readonly [number, number]) { return a + (b - a) * this.rnd(); }

  /** What the sky wants right now, before the zone cap. */
  globalTarget(captainLevel: number): number {
    if (!this.override && this.manual) return this.manual === 'calm' ? 0 : WEATHER_PEAK[this.manual];
    switch (this.override) {
      case 'calm': case 'rainbow': return 0;
      case 'cloudy': return WEATHER_PEAK.cloudy;
      case 'rain': return WEATHER_PEAK.rain;
      case 'storm': return WEATHER_PEAK.storm;
    }
    if (captainLevel < WEATHER_MIN_LEVEL) return 0;
    if (this.phase === 'building') return WEATHER_PEAK.cloudy;
    if (this.phase === 'event') return this.peak;
    return 0;
  }

  private advance(dt: number, input: WeatherInput) {
    if (this.override || this.manual) return;
    if (input.captainLevel < WEATHER_MIN_LEVEL) {
      // below level 6 the sea is always calm; the first event comes a while after the level is reached
      if (this.phase !== 'fair') { this.phase = 'fair'; this.phaseLeft = this.span(WEATHER_CYCLE.fair); }
      return;
    }
    if (!input.atSea && this.phase === 'fair') return;
    this.phaseLeft -= dt;
    if (this.phaseLeft > 0) return;
    switch (this.phase) {
      case 'fair':
        this.phase = 'building'; this.phaseLeft = WEATHER_CYCLE.building;
        this.peak = this.rnd() < 0.5 ? WEATHER_PEAK.rain : WEATHER_PEAK.storm;
        this.eventMax = 0; this.rainSaid = false; this.rainbowGiven = false;
        break;
      case 'building': this.phase = 'event'; this.phaseLeft = this.span(WEATHER_CYCLE.event); break;
      case 'event': this.phase = 'clearing'; this.phaseLeft = WEATHER_CYCLE.clearing; break;
      case 'clearing': this.phase = 'fair'; this.phaseLeft = this.span(WEATHER_CYCLE.fair); break;
    }
  }

  /** Steps the weather; returns the look at the boat plus one-off events (Alem's lines). */
  update(dt: number, input: WeatherInput): WeatherLook & { kind: WeatherKind; events: WeatherEvent[]; fog: number } {
    this.fog += ((this.fogWanted ? 1 : 0) - this.fog) * (1 - Math.exp(-dt / 2));
    if (Math.abs(this.fog - (this.fogWanted ? 1 : 0)) < 1e-3) this.fog = this.fogWanted ? 1 : 0;
    this.advance(dt, input);
    const wanted = this.globalTarget(input.captainLevel);
    const target = !this.override && this.manual ? wanted : Math.min(wanted, weatherCapAt(input.x, input.z, input.zones));
    this.level += (target - this.level) * (1 - Math.exp(-dt / WEATHER_BLEND_TAU));
    if (Math.abs(this.level - target) < 1e-4) this.level = target;
    this.eventMax = Math.max(this.eventMax, this.level);

    const events: WeatherEvent[] = [];
    const previous = this.kind;
    this.kind = weatherKind(this.level, previous);
    if ((this.kind === 'rain' || this.kind === 'storm') && !this.rainSaid) { this.rainSaid = true; events.push('rain'); }

    this.rainbowLeft = Math.max(0, this.rainbowLeft - dt);
    const clearing = this.override === 'rainbow' || (!this.override && (this.manual === 'calm' || (!this.manual && (this.phase === 'clearing' || this.phase === 'fair'))));
    const hadRain = this.override === 'rainbow' || this.eventMax >= 0.4;
    if (clearing && hadRain && !this.rainbowGiven && this.level < 0.2) {
      this.rainbowGiven = true;
      this.rainbowLeft = RAINBOW_SECONDS;
      events.push('rainbow');
    }
    // `?weather=rainbow`: the rainbow stays up (for screenshots)
    if (this.override === 'rainbow' && this.rainbowGiven && this.rainbowLeft < RAINBOW_SECONDS / 2) this.rainbowLeft = RAINBOW_SECONDS / 2;
    return { ...weatherLook(this.level), kind: this.kind, events, fog: this.fog };
  }

  /** 0..1 strength of the rainbow (fades in over 3 s, out over the last 6 s). */
  get rainbow(): number {
    if (this.rainbowLeft <= 0) return 0;
    return Math.min(1, (RAINBOW_SECONDS - this.rainbowLeft) / 3, this.rainbowLeft / 6);
  }
}
