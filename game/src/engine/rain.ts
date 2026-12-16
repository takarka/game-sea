import * as THREE from 'three';

/**
 * Rain: thin falling lines in a box that follows the camera. All motion is in the vertex shader
 * (one draw call, no per-frame CPU work). `uAmount` 0..1 shows that share of the drops.
 */
export function createRain(count: number) {
  const seeds = new Float32Array(count * 2 * 4);
  const ends = new Float32Array(count * 2);
  const pos = new Float32Array(count * 2 * 3);
  let s = 1234567;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < count; i++) {
    const seed = [rnd(), rnd(), rnd(), rnd()];
    for (let e = 0; e < 2; e++) {
      seeds.set(seed, (i * 2 + e) * 4);
      ends[i * 2 + e] = e;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uAmount: { value: 0 }, uCenter: { value: new THREE.Vector3() },
      uWind: { value: new THREE.Vector2(0.25, 0.1) }, uColor: { value: new THREE.Color('#e4eef8') },
    },
    transparent: true, depthWrite: false, fog: false,
    vertexShader: /* glsl */`
      uniform float uTime, uAmount; uniform vec3 uCenter; uniform vec2 uWind;
      attribute vec4 aSeed; attribute float aEnd;
      varying float vA;
      const vec3 BOX = vec3(64.0, 28.0, 64.0);
      void main(){
        if (aSeed.w > uAmount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
        float speed = 15.0 + aSeed.y * 5.0;
        float y = fract(aSeed.y * 7.31 - uTime * speed / BOX.y) * BOX.y;
        vec2 xz = mod(aSeed.xz * BOX.xz - uCenter.xz + BOX.xz * 0.5, BOX.xz) - BOX.xz * 0.5 + uCenter.xz;
        vec3 p = vec3(xz.x, y - 1.0, xz.y);
        vec3 dir = normalize(vec3(uWind.x, -1.0, uWind.y));
        p.xz -= dir.xz * y; // slanted by the wind
        p -= dir * aEnd * (0.55 + aSeed.x * 0.35);
        vA = smoothstep(-1.0, 1.0, p.y) * (1.0 - smoothstep(BOX.y - 6.0, BOX.y - 1.0, y));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; varying float vA;
      void main(){ gl_FragColor = vec4(uColor, 0.42 * vA); }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 5;
  lines.visible = false;
  return {
    object: lines,
    update(t: number, amount: number, center: THREE.Vector3, wind: number) {
      lines.visible = amount > 0.01;
      if (!lines.visible) return;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uAmount.value = amount;
      mat.uniforms.uCenter.value.copy(center);
      mat.uniforms.uWind.value.set(0.15 + wind * 0.35, 0.08 + wind * 0.12);
    },
  };
}

/**
 * A soft cartoon rainbow arc far ahead of the camera. The game camera looks down at the boat and never
 * sees the sky, so the arc hangs in the upper part of the view over the distant sea (drawn over far
 * islands like a real rainbow), with its feet fading out well above the boat.
 */
export function createRainbow() {
  const geo = new THREE.RingGeometry(0.8, 1, 96, 1, 0, Math.PI);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vP;
      void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha; varying vec2 vP;
      void main(){
        float r = (length(vP) - 0.8) / 0.2; // 0 inner .. 1 outer
        vec3 bands[7];
        bands[0] = vec3(0.62, 0.42, 0.9); bands[1] = vec3(0.36, 0.5, 0.95); bands[2] = vec3(0.35, 0.78, 0.95);
        bands[3] = vec3(0.4, 0.85, 0.45); bands[4] = vec3(1.0, 0.88, 0.3); bands[5] = vec3(1.0, 0.62, 0.3); bands[6] = vec3(0.96, 0.36, 0.33);
        float f = clamp(r, 0.0, 0.999) * 7.0;
        int i = int(floor(f));
        vec3 col = bands[0];
        for (int k = 1; k < 7; k++) if (k == i) col = bands[k];
        float edge = smoothstep(0.0, 0.12, r) * smoothstep(1.0, 0.88, r);
        float ground = smoothstep(0.05, 0.5, vP.y);
        gl_FragColor = vec4(col, uAlpha * 0.55 * edge * ground);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.visible = false;
  const ahead = new THREE.Vector3();
  const DIST = 110, FOOT_DROP = Math.tan(THREE.MathUtils.degToRad(26));
  return {
    object: mesh,
    update(alpha: number, camPos: THREE.Vector3, camTarget: THREE.Vector3) {
      mesh.visible = alpha > 0.005;
      if (!mesh.visible) return;
      mat.uniforms.uAlpha.value = alpha;
      ahead.set(camTarget.x - camPos.x, 0, camTarget.z - camPos.z);
      if (ahead.lengthSq() < 1e-6) ahead.set(0, 0, -1);
      ahead.normalize();
      mesh.position.set(camPos.x + ahead.x * DIST, camPos.y - DIST * FOOT_DROP, camPos.z + ahead.z * DIST);
      mesh.scale.set(72, 36, 1);
      mesh.lookAt(camPos.x, mesh.position.y, camPos.z);
    },
  };
}
