import * as THREE from 'three';

/**
 * Things drifting through the air around the camera: snowflakes, leaves, petals, butterflies, fireflies.
 * One `THREE.Points` per kind; all motion is in the vertex shader (no per-frame CPU work, one draw call).
 * `amount` 0..1 shows that share of the particles, so a kind fades in and out smoothly.
 */
export interface DriftConfig {
  count: number;
  /** Size of the box (metres) that follows the camera; particles wrap around inside it. */
  box: [number, number, number];
  /** Particle size in metres. */
  size: number;
  /** Fall speed in m/s (0 = hover: butterflies, fireflies). */
  fall: number;
  /** Side-to-side wander in metres and its speed (rad/s). */
  sway: number; swayFreq: number;
  /** Height of the box floor above the sea. */
  base: number;
  palette: string[];
  /** Glowing (additive, pulsing) instead of solid. */
  glow?: boolean;
  seed?: number;
}

export function createDrift(cfg: DriftConfig) {
  const { count } = cfg;
  const seeds = new Float32Array(count * 4), colors = new Float32Array(count * 3), pos = new Float32Array(count * 3);
  let s = cfg.seed ?? 4321;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 4; k++) seeds[i * 4 + k] = rnd();
    c.set(cfg.palette[Math.floor(rnd() * cfg.palette.length)]).toArray(colors, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uAmount: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uScale: { value: 800 },
      uBox: { value: new THREE.Vector3(...cfg.box) }, uSize: { value: cfg.size }, uFall: { value: cfg.fall },
      uSway: { value: cfg.sway }, uFreq: { value: cfg.swayFreq }, uBase: { value: cfg.base }, uGlow: { value: cfg.glow ? 1 : 0 },
    },
    transparent: true, depthWrite: false, fog: false,
    blending: cfg.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */`
      uniform float uTime, uAmount, uScale, uSize, uFall, uSway, uFreq, uBase, uGlow; uniform vec3 uCenter, uBox;
      attribute vec4 aSeed; attribute vec3 aColor;
      varying vec3 vColor; varying float vA;
      void main(){
        if (aSeed.w > uAmount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
        float y = fract(aSeed.y - uTime * uFall / uBox.y) * uBox.y;
        vec2 xz = mod(aSeed.xz * uBox.xz - uCenter.xz + uBox.xz * 0.5, uBox.xz) - uBox.xz * 0.5 + uCenter.xz;
        float ph = aSeed.x * 40.0;
        xz += vec2(sin(uTime * uFreq + ph), cos(uTime * uFreq * 0.8 + ph * 1.3)) * uSway;
        float lift = uFall > 0.0 ? 0.0 : sin(uTime * uFreq * 0.7 + ph) * uSway * 0.4; // hovering kinds bob up and down
        vec3 p = vec3(xz.x, uBase + y + lift, xz.y);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize * uScale / max(-mv.z, 0.5), 1.0, 40.0);
        float edge = uFall > 0.0 ? smoothstep(0.0, 0.08, y / uBox.y) * (1.0 - smoothstep(0.92, 1.0, y / uBox.y)) : 1.0;
        float pulse = uGlow > 0.5 ? 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 2.2 + aSeed.z * 30.0)) : 1.0;
        vA = edge * pulse;
        vColor = aColor;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(vColor, vA * (1.0 - smoothstep(0.2, 0.5, d)));
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.visible = false;
  return {
    object: points,
    update(t: number, amount: number, center: THREE.Vector3, scale: number) {
      points.visible = amount > 0.01;
      if (!points.visible) return;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uAmount.value = amount;
      mat.uniforms.uScale.value = scale;
      mat.uniforms.uCenter.value.copy(center);
    },
  };
}
