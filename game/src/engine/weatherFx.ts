import * as THREE from 'three';
import type { Preset } from './presets';
import type { ZoneDef } from '../content/types';
import { WeatherController, parseWeatherOverride, type WeatherKind } from './weather';
import { setWaveWeather } from './waves';
import { createRain, createRainbow } from './rain';
import { soundscape } from '../audio/soundscape';
import { useWeather } from '../state/weather';
import { useSky } from '../state/sky';

/** Weather colours: the morning preset blends to these as clouds and storm grow (cosy grey-blue, never black). */
const RAINY = { skyTop: '#8d9db3', skyHorizon: '#cdd4dc', fog: '#bcc6d0', sun: '#e8eef6', sunIntensity: 1.2, hemi: 1.05 };
/** Fog: a soft milky white-out. */
const FOGGY = { sky: '#dfe5ea', fog: '#dfe5ea', sun: '#f4f6f8', sunIntensity: 1.3, hemi: 1.1 };
const STORMY = { skyTop: '#66778f', skyHorizon: '#a6b2bf', fog: '#9aa7b5', sun: '#dfe6f0', sunIntensity: 0.8, hemi: 0.9 };

export interface WeatherScene {
  P: Preset;
  low: boolean;
  sky: THREE.ShaderMaterial;
  water: THREE.ShaderMaterial;
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  gulls: THREE.Object3D;
}

/** Applies the weather controller to the 3D world: sky, fog, light, waves, rain, rainbow, lightning, sound, HUD. */
export class WeatherFx {
  readonly controller = new WeatherController(typeof location !== 'undefined' ? parseWeatherOverride(location.search) : null);
  readonly group = new THREE.Group();
  private rain;
  private rainbow = createRainbow();
  private base: { skyTop: THREE.Color; skyHorizon: THREE.Color; fog: THREE.Color; sun: THREE.Color };
  private c = { skyTop: new THREE.Color(), skyHorizon: new THREE.Color(), fog: new THREE.Color(), sun: new THREE.Color() };
  private tmp = new THREE.Color();
  private rainCenter = new THREE.Vector3();
  private flash = 0;
  private flashIn = 0;
  private nextFlash = 8;
  private thunderAt = -1;
  private hud: { kind: WeatherKind; rainbow: boolean } = { kind: 'calm', rainbow: false };
  private sound = { rain: -1, wind: -1 };
  /** 0..1, set by the game from the season: rain falls as snow (and sounds softer). */
  snowy = 0;
  /** The rain amount of the last frame (the season particles add snow when it is snowy). */
  rainNow = 0;
  windNow = 0;
  private hudFog = false;

  constructor(private s: WeatherScene) {
    this.rain = createRain(s.low ? 1100 : 2800);
    this.group.add(this.rain.object, this.rainbow.object);
    const P = s.P;
    this.base = { skyTop: new THREE.Color(P.skyTop), skyHorizon: new THREE.Color(P.skyHorizon), fog: new THREE.Color(P.fog), sun: new THREE.Color(P.sunColor) };
  }

  /** A new time of day: the base colours the weather blends from. Called every frame while the sky changes. */
  setPreset(P: Preset) {
    this.s.P = P;
    const b = this.base;
    b.skyTop.set(P.skyTop); b.skyHorizon.set(P.skyHorizon); b.fog.set(P.fog); b.sun.set(P.sunColor);
    this.s.hemi.color.set(P.hemiSky); this.s.hemi.groundColor.set(P.hemiGround);
  }

  private blend(out: THREE.Color, base: THREE.Color, rainy: string, stormy: string, cloud: number, storm: number) {
    out.copy(base).lerp(this.tmp.set(rainy), cloud).lerp(this.tmp.set(stormy), storm);
  }

  /** Call at the start of the frame so the CPU buoyancy and the water shader share this frame's wave boost. */
  update(dt: number, t: number, at: { x: number; z: number; captainLevel: number; atSea: boolean; zones: readonly ZoneDef[]; scene: THREE.Object3D | null; camPos: THREE.Vector3; camTarget: THREE.Vector3 }) {
    const w = this.controller.update(dt, at);
    const { cloud, storm, rain, wind, fog: mist } = w;
    this.rainNow = rain; this.windNow = wind;
    setWaveWeather(w.waveBoost);
    const P = this.s.P, c = this.c, b = this.base;

    // sky, fog and light
    this.blend(c.skyTop, b.skyTop, RAINY.skyTop, STORMY.skyTop, cloud, storm);
    this.blend(c.skyHorizon, b.skyHorizon, RAINY.skyHorizon, STORMY.skyHorizon, cloud, storm);
    this.blend(c.fog, b.fog, RAINY.fog, STORMY.fog, cloud, storm);
    this.blend(c.sun, b.sun, RAINY.sun, STORMY.sun, cloud, storm);

    if (mist > 0.001) for (const [col, to] of [[c.skyTop, FOGGY.sky], [c.skyHorizon, FOGGY.sky], [c.fog, FOGGY.fog], [c.sun, FOGGY.sun]] as const) col.lerp(this.tmp.set(to), mist * 0.85);

    // lightning: storm only, soft and far, a slow glow (no strobe); thunder rumbles a moment later
    this.nextFlash -= dt;
    if (storm > 0.5 && this.nextFlash <= 0 && !useSky.getState().quietStorm) {
      this.flashIn = 0.25; this.nextFlash = 10 + Math.random() * 12;
      this.thunderAt = t + 1.2 + Math.random() * 1.5;
    }
    if (this.flashIn > 0) { this.flashIn -= dt; this.flash = Math.min(1, this.flash + dt * 4); }
    else this.flash = Math.max(0, this.flash - dt * 0.9);
    // parents can switch the flashes and the thunder off (Parents Corner)
    const quiet = useSky.getState().quietStorm;
    if (quiet) { this.flashIn = 0; this.flash = 0; this.thunderAt = -1; }
    const flash = this.flash * storm * (this.s.low ? 0.6 : 1);
    if (this.thunderAt > 0 && t >= this.thunderAt) { this.thunderAt = -1; soundscape.thunder(); }

    const sky = this.s.sky.uniforms;
    sky.uTop.value.copy(c.skyTop); sky.uHorizon.value.copy(c.skyHorizon); sky.uFog.value.copy(c.fog); sky.uSunColor.value.copy(c.sun);
    sky.uTime.value = t; sky.uCloud.value = Math.max(cloud, mist * 0.5); sky.uStorm.value = storm; sky.uFlash.value = flash; sky.uDark.value = P.dark;

    const fogNear = Math.max(6, P.fogNear - 25 * cloud - 10 * storm - 70 * mist);
    const fogFar = Math.max(fogNear + 30, P.fogFar - 70 * cloud - 30 * storm - 215 * mist);
    const wu = this.s.water.uniforms;
    wu.uWeatherWave.value = w.waveBoost;
    wu.uGloom.value = Math.min(1, cloud * 0.75 + storm * 0.25 + mist * 0.5);
    wu.uRain.value = rain;
    wu.uFogColor.value.copy(c.fog); wu.uSkyHorizon.value.copy(c.skyHorizon); wu.uSunColor.value.copy(c.sun);
    wu.uFogNear.value = fogNear; wu.uFogFar.value = fogFar;
    const fog = (at.scene as THREE.Scene | null)?.fog;
    if (fog instanceof THREE.Fog) { fog.color.copy(c.fog); fog.near = fogNear; fog.far = fogFar; }

    this.s.sun.color.copy(c.sun);
    this.s.sun.intensity = THREE.MathUtils.lerp(THREE.MathUtils.lerp(P.sunIntensity, RAINY.sunIntensity, cloud), STORMY.sunIntensity, storm);
    this.s.hemi.intensity = THREE.MathUtils.lerp(THREE.MathUtils.lerp(P.hemiIntensity, RAINY.hemi, cloud), STORMY.hemi, storm) + flash * 0.35;
    this.s.gulls.visible = wind < 0.55 && P.dark < 0.5 && mist < 0.5;

    // rain falls around the boat and the camera; rainbow after the rain
    this.rainCenter.copy(at.camTarget).lerp(at.camPos, 0.4);
    this.rain.update(t, rain * (1 - this.snowy), this.rainCenter, wind);
    this.rainbow.update(this.controller.rainbow, at.camPos, at.camTarget);

    // sound: rain hiss and wind, only when they change noticeably
    const hiss = rain * (1 - 0.75 * this.snowy);
    if (Math.abs(hiss - this.sound.rain) > 0.02 || Math.abs(wind - this.sound.wind) > 0.02) {
      this.sound = { rain: hiss, wind };
      soundscape.setWeather(hiss, wind * (0.4 + 0.6 * storm));
    }

    // HUD: badge and Alem's lines (store writes only on change)
    const ui = useWeather.getState();
    const showRainbow = this.controller.rainbow > 0.3;
    if (w.kind !== this.hud.kind) { this.hud.kind = w.kind; ui.setKind(w.kind); }
    if (showRainbow !== this.hud.rainbow) { this.hud.rainbow = showRainbow; ui.setRainbow(showRainbow); }
    const showFog = mist > 0.5;
    if (showFog !== this.hudFog) { this.hudFog = showFog; ui.setFog(showFog); }
    for (const e of w.events) ui.say(e);
  }
}
