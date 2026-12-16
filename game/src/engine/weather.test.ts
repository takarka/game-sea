import { describe, it, expect, afterEach } from 'vitest';
import { ZONES, zone } from '../content';
import { WEATHER_MIN_LEVEL, ZONE_WEATHER_CAP, RAINBOW_SECONDS } from '../content/weather';
import { WeatherController, parseWeatherOverride, weatherCapAt, weatherKind, weatherLook, type WeatherInput } from './weather';
import { HARBOUR_CALM, setCalmSpots, setWaveWeather, waveHeight, wavesGLSL, weatherScaleAt } from './waves';

const at = (id: string, captainLevel = 8, atSea = true): WeatherInput => {
  const z = zone(id);
  return { x: z.center[0], z: z.center[1], captainLevel, atSea, zones: ZONES };
};
const run = (c: WeatherController, input: WeatherInput, seconds: number, dt = 0.1) => {
  let out = c.update(dt, input);
  for (let s = dt; s < seconds; s += dt) out = c.update(dt, input);
  return out;
};

describe('weather', () => {
  afterEach(() => { setWaveWeather(1); setCalmSpots([]); });

  it('reads the dev override from the URL', () => {
    expect(parseWeatherOverride('?weather=storm')).toBe('storm');
    expect(parseWeatherOverride('?q=low&weather=rain')).toBe('rain');
    expect(parseWeatherOverride('?weather=tornado')).toBeNull();
    expect(parseWeatherOverride('')).toBeNull();
  });

  it('stays calm before captain level 6, however long you sail', () => {
    const c = new WeatherController();
    for (let s = 0; s < 3600; s += 0.5) {
      const w = c.update(0.5, at('open_sea', WEATHER_MIN_LEVEL - 1));
      expect(w.level).toBe(0);
      expect(w.waveBoost).toBe(1);
    }
    expect(c.kind).toBe('calm');
  });

  it('brings weather events every few minutes of sailing from level 6, mostly fair', () => {
    const c = new WeatherController(null, 3);
    let rough = 0, total = 0, events = 0, wasRough = false;
    for (let s = 0; s < 30 * 60; s += 0.5) {
      const w = c.update(0.5, at('open_sea', WEATHER_MIN_LEVEL));
      total++;
      const isRough = w.level > 0.4;
      if (isRough) rough++;
      if (isRough && !wasRough) events++;
      wasRough = isRough;
    }
    expect(events).toBeGreaterThanOrEqual(4); // ~every 3–5 min
    expect(rough / total).toBeLessThan(0.5); // mostly fair weather
  });

  it('does not start a new event while moored', () => {
    const c = new WeatherController();
    run(c, at('lagoon', 8, false), 20 * 60, 0.5);
    expect(c.phase).toBe('fair');
    expect(c.level).toBe(0);
  });

  it('caps each zone: lagoon light rain, green islands rain, open sea a gentle storm', () => {
    const storm = (id: string) => run(new WeatherController('storm'), at(id), 120);
    const lagoon = storm('lagoon'), green = storm('green_islands'), sea = storm('open_sea');
    expect(lagoon.level).toBeCloseTo(ZONE_WEATHER_CAP.lagoon, 3);
    expect(lagoon.storm).toBe(0);
    expect(lagoon.rain).toBeLessThan(0.6);
    expect(lagoon.waveBoost).toBeLessThan(1.15); // lagoon waves stay small
    expect(green.kind).toBe('rain');
    expect(green.storm).toBe(0);
    expect(sea.kind).toBe('storm');
    expect(sea.waveBoost).toBeGreaterThan(1.4);
    expect(sea.waveBoost).toBeLessThan(1.6); // a gentle storm, not a dangerous one
  });

  it('blends zone caps smoothly across zone edges (no hard steps)', () => {
    const lagoon = zone('lagoon'), sea = zone('open_sea');
    // walk from the lagoon centre to the open sea centre
    let prev = weatherCapAt(lagoon.center[0], lagoon.center[1], ZONES);
    for (let k = 1; k <= 400; k++) {
      const x = lagoon.center[0] + (sea.center[0] - lagoon.center[0]) * k / 400;
      const z = lagoon.center[1] + (sea.center[1] - lagoon.center[1]) * k / 400;
      const cap = weatherCapAt(x, z, ZONES);
      expect(Math.abs(cap - prev)).toBeLessThan(0.02);
      prev = cap;
    }
    expect(prev).toBeCloseTo(1, 5);
  });

  it('changes smoothly over ~10–20 s', () => {
    const c = new WeatherController('storm');
    const input = at('open_sea');
    let last = 0;
    for (let s = 0; s < 30; s += 0.1) {
      const w = c.update(0.1, input);
      expect(w.level - last).toBeLessThan(0.03); // no jumps per frame
      last = w.level;
      if (s < 5) expect(w.level).toBeLessThan(0.7);
    }
    expect(last).toBeGreaterThan(0.95);
  });

  it('shows a rainbow after the rain clears, once, then it fades', () => {
    const c = new WeatherController(null, 3);
    let rainbowEvents = 0, rainEvents = 0, sawRainbow = false;
    for (let s = 0; s < 12 * 60; s += 0.5) {
      const w = c.update(0.5, at('green_islands'));
      rainbowEvents += w.events.filter((e) => e === 'rainbow').length;
      rainEvents += w.events.filter((e) => e === 'rain').length;
      if (c.rainbow > 0.9) { sawRainbow = true; expect(c.level).toBeLessThan(0.2); }
    }
    expect(rainEvents).toBeGreaterThanOrEqual(1);
    expect(rainbowEvents).toBe(rainEvents);
    expect(sawRainbow).toBe(true);
    expect(c.rainbowLeft).toBeLessThanOrEqual(RAINBOW_SECONDS);
  });

  it('picks the badge picture with a little hysteresis', () => {
    expect(weatherKind(0)).toBe('calm');
    expect(weatherKind(0.3)).toBe('cloudy');
    expect(weatherKind(0.68)).toBe('rain');
    expect(weatherKind(1)).toBe('storm');
    expect(weatherKind(0.39, 'rain')).toBe('rain');
    expect(weatherKind(0.42, 'cloudy')).toBe('cloudy');
    expect(weatherLook(0).waveBoost).toBe(1);
  });

  it('scales the CPU waves by the weather, but keeps the water calm at the piers', () => {
    const pier = { x: 10, z: -40 };
    setCalmSpots([pier]);
    const far = { x: 60, z: -40 }, t = 3.7;
    const calmFar = waveHeight(far.x, far.z, t), calmPier = waveHeight(pier.x, pier.z, t);
    setWaveWeather(1.5);
    expect(waveHeight(far.x, far.z, t)).toBeCloseTo(calmFar * 1.5, 6);
    expect(waveHeight(pier.x, pier.z, t)).toBeCloseTo(calmPier, 6);
    expect(weatherScaleAt(pier.x + HARBOUR_CALM[0] * 0.9, pier.z)).toBe(1);
    expect(weatherScaleAt(pier.x + HARBOUR_CALM[1] + 1, pier.z)).toBeCloseTo(1.5, 6);
  });

  it('bakes the same weather scale into the water shader', () => {
    setCalmSpots([{ x: 10, z: -40 }]);
    const glsl = wavesGLSL();
    expect(glsl).toContain('uWeatherWave');
    expect(glsl).toContain(`smoothstep(${HARBOUR_CALM[0].toFixed(1)}, ${HARBOUR_CALM[1].toFixed(1)}, distance(p, vec2(10.00, -40.00)))`);
    // the weather factor multiplies waveScale before any Gerstner wave uses it
    expect(glsl.indexOf('waveScale *= 1.0 + (max(uWeatherWave')).toBeLessThan(glsl.indexOf('gerstner('));
  });

  describe('weather picked by hand', () => {
    it('rain at level 1 in the lagoon: ignores the level gate and the zone cap', () => {
      const c = new WeatherController(); c.setManual('rain');
      const w = run(c, at('lagoon', 1), 40);
      expect(w.kind).toBe('rain');
      expect(w.level).toBeGreaterThan(0.6);
    });
    it('storm picked by hand reaches a full storm even in the lagoon', () => {
      const c = new WeatherController(); c.setManual('storm');
      expect(run(c, at('lagoon', 1), 60).level).toBeGreaterThan(0.95);
    });
    it('the automatic cycle stands still while the weather is picked', () => {
      const c = new WeatherController(); c.setManual('calm');
      run(c, at('open_sea', 9), 600);
      expect(c.phase).toBe('fair');
      expect(c.level).toBe(0);
    });
    it('a rainbow follows a rain that is switched off, once', () => {
      const c = new WeatherController(); c.setManual('rain');
      run(c, at('lagoon', 1), 40);
      c.setManual('calm');
      const events: string[] = [];
      for (let s = 0; s < 60; s += 0.1) events.push(...c.update(0.1, at('lagoon', 1)).events);
      expect(events.filter((e) => e === 'rainbow')).toHaveLength(1);
    });
    it('giving the sky back (null) restarts the automatic cycle', () => {
      const c = new WeatherController(); c.setManual('storm'); run(c, at('open_sea', 9), 30);
      c.setManual(null);
      expect(c.manual).toBeNull();
      expect(c.phase).toBe('fair');
    });
  });
});
