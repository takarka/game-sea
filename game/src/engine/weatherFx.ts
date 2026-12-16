import * as THREE from 'three';
import type { Preset } from './presets';
import type { ZoneDef } from '../content/types';
import { WeatherController, parseWeatherOverride, type WeatherKind } from './weather';
import { setWaveWeather } from './waves';
import { createRain, createRainbow } from './rain';
import { soundscape } from '../audio/soundscape';
import { useWeather } from '../state/weather';

/** Weather colours: the morning preset blends to these as clouds and storm grow (cosy grey-blue, never black). */
const RAINY = { skyTop: '#8d9db3', skyHorizon: '#cdd4dc', fog: '#bcc6d0', sun: '#e8eef6', sunIntensity: 1.2, hemi: 1.05 };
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
    const { cloud, storm, rain, wind } = w;
    setWaveWeather(w.waveBoost);
    const P = this.s.P, c = this.c, b = this.base;

    // sky, fog and light
    this.blend(c.skyTop, b.skyTop, RAINY.skyTop, STORMY.skyTop, cloud, storm);
    this.blend(c.skyHorizon, b.skyHorizon, RAINY.skyHorizon, STORMY.skyHorizon, cloud, storm);
    this.blend(c.fog, b.fog, RAINY.fog, STORMY.fog, cloud, storm);
    this.blend(c.sun, b.sun, RAINY.sun, STORMY.sun, cloud, storm);

    // lightning: storm only, soft and far, a slow glow (no strobe); thunder rumbles a moment later
    this.nextFlash -= dt;
    if (storm > 0.5 && this.nextFlash <= 0) {
      this.flashIn = 0.25; this.nextFlash = 10 + Math.random() * 12;
      this.thunderAt = t + 1.2 + Math.random() * 1.5;
    }
    if (this.flashIn > 0) { this.flashIn -= dt; this.flash = Math.min(1, this.flash + dt * 4); }
    else this.flash = Math.max(0, this.flash - dt * 0.9);
    const flash = this.flash * storm * (this.s.low ? 0.6 : 1);
    if (this.thunderAt > 0 && t >= this.thunderAt) { this.thunderAt = -1; soundscape.thunder(); }

    const sky = this.s.sky.uniforms;
    sky.uTop.value.copy(c.skyTop); sky.uHorizon.value.copy(c.skyHorizon); sky.uFog.value.copy(c.fog); sky.uSunColor.value.copy(c.sun);
    sky.uTime.value = t; sky.uCloud.value = cloud; sky.uStorm.value = storm; sky.uFlash.value = flash;

    const fogNear = P.fogNear - 25 * cloud - 10 * storm, fogFar = P.fogFar - 70 * cloud - 30 * storm;
    const wu = this.s.water.uniforms;
    wu.uWeatherWave.value = w.waveBoost;
    wu.uGloom.value = cloud * 0.75 + storm * 0.25;
    wu.uRain.value = rain;
    wu.uFogColor.value.copy(c.fog); wu.uSkyHorizon.value.copy(c.skyHorizon); wu.uSunColor.value.copy(c.sun);
    wu.uFogNear.value = fogNear; wu.uFogFar.value = fogFar;
    const fog = (at.scene as THREE.Scene | null)?.fog;
    if (fog instanceof THREE.Fog) { fog.color.copy(c.fog); fog.near = fogNear; fog.far = fogFar; }

    this.s.sun.color.copy(c.sun);
    this.s.sun.intensity = THREE.MathUtils.lerp(THREE.MathUtils.lerp(P.sunIntensity, RAINY.sunIntensity, cloud), STORMY.sunIntensity, storm);
    this.s.hemi.intensity = THREE.MathUtils.lerp(THREE.MathUtils.lerp(P.hemiIntensity, RAINY.hemi, cloud), STORMY.hemi, storm) + flash * 0.35;
    this.s.gulls.visible = wind < 0.55 && P.dark < 0.5;

    // rain falls around the boat and the camera; rainbow after the rain
    this.rainCenter.copy(at.camTarget).lerp(at.camPos, 0.4);
    this.rain.update(t, rain, this.rainCenter, wind);
    this.rainbow.update(this.controller.rainbow, at.camPos, at.camTarget);

    // sound: rain hiss and wind, only when they change noticeably
    if (Math.abs(rain - this.sound.rain) > 0.02 || Math.abs(wind - this.sound.wind) > 0.02) {
      this.sound = { rain, wind };
      soundscape.setWeather(rain, wind * (0.4 + 0.6 * storm));
    }

    // HUD: badge and Alem's lines (store writes only on change)
    const ui = useWeather.getState();
    const showRainbow = this.controller.rainbow > 0.3;
    if (w.kind !== this.hud.kind) { this.hud.kind = w.kind; ui.setKind(w.kind); }
    if (showRainbow !== this.hud.rainbow) { this.hud.rainbow = showRainbow; ui.setRainbow(showRainbow); }
    for (const e of w.events) ui.say(e);
  }
}
