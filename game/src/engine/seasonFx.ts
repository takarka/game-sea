import * as THREE from 'three';
import type { SeasonLook } from '../content/seasons';
import { createDrift } from './drift';

/** Particles of the season and the night: snow, leaves, petals, butterflies and fireflies. */
export class SeasonFx {
  readonly group = new THREE.Group();
  private snow;
  private leaves;
  private petals;
  private butterflies;
  private fireflies;
  private center = new THREE.Vector3();

  /** `low`: phones get fewer particles. */
  constructor(low: boolean, private dpr: number) {
    const n = (full: number) => Math.round(full * (low ? 0.5 : 1));
    this.snow = createDrift({ count: n(900), box: [56, 24, 56], size: 0.22, fall: 1.6, sway: 0.7, swayFreq: 1.1, base: -1, palette: ['#ffffff', '#eef5ff'], seed: 11 });
    this.leaves = createDrift({ count: n(160), box: [48, 18, 48], size: 0.42, fall: 1.1, sway: 2.2, swayFreq: 1.6, base: -1, palette: ['#e8832f', '#d9562b', '#e9b23a', '#b9452a'], seed: 12 });
    this.petals = createDrift({ count: n(160), box: [48, 18, 48], size: 0.34, fall: 0.9, sway: 1.8, swayFreq: 1.3, base: -1, palette: ['#ffc2dc', '#ffffff', '#ffb0cf'], seed: 13 });
    this.butterflies = createDrift({ count: n(36), box: [44, 3.4, 44], size: 0.5, fall: 0, sway: 3, swayFreq: 1.8, base: 1.2, palette: ['#ffd23f', '#ffffff', '#ff8fb8', '#8fd3ff'], seed: 14 });
    this.fireflies = createDrift({ count: n(70), box: [40, 5, 40], size: 0.34, fall: 0, sway: 2, swayFreq: 0.9, base: 0.8, palette: ['#fff3a0', '#ffe27a'], glow: true, seed: 15 });
    this.group.add(this.snow.object, this.leaves.object, this.petals.object, this.butterflies.object, this.fireflies.object);
  }

  /**
   * `rain` turns into extra snow where `look.snowy` is 1; `dark` (0..1) brings the fireflies and sends the
   * butterflies to sleep; `fog`, rain and wind thin the others out.
   */
  update(t: number, look: SeasonLook, at: { camPos: THREE.Vector3; camTarget: THREE.Vector3; rain: number; wind: number; dark: number; fov: number; height: number }) {
    this.center.copy(at.camTarget).lerp(at.camPos, 0.4);
    const scale = (at.height * this.dpr) / (2 * Math.tan((at.fov * Math.PI) / 360));
    const day = 1 - THREE.MathUtils.smoothstep(at.dark, 0.2, 0.7);
    const dry = 1 - Math.min(1, at.rain * 1.6);
    this.snow.update(t, Math.min(1, look.snowfall + look.snowy * at.rain * 0.9), this.center, scale);
    this.leaves.update(t, Math.min(1, look.leaves * (0.7 + 0.6 * at.wind)), this.center, scale);
    this.petals.update(t, look.petals * dry * day, this.center, scale);
    this.butterflies.update(t, look.butterflies * dry * day, this.center, scale);
    this.fireflies.update(t, THREE.MathUtils.smoothstep(at.dark, 0.55, 0.95) * dry, this.center, scale);
  }
}
