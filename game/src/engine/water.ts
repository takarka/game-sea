import * as THREE from 'three';
import { wavesGLSL } from './waves';
import type { Preset } from './presets';

const NOISE = /* glsl */`
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y);
}`;

export interface DepthInfo { tex: THREE.Texture; center: THREE.Vector2; extent: number }

/** Cartoon water: Gerstner waves (same as CPU buoyancy), shallow colour from baked depth, shore foam, boat wake. */
export function makeWaterMaterial(depth: DepthInfo, P: Preset) {
  const uniforms = {
    uTime: { value: 0 }, uDepthTex: { value: depth.tex }, uDepthCenter: { value: depth.center }, uExtent: { value: depth.extent },
    uDeep: { value: new THREE.Color(P.waterDeep) }, uShallow: { value: new THREE.Color(P.waterShallow) },
    uFoam: { value: new THREE.Color(P.foam) }, uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
    uSunColor: { value: new THREE.Color(P.sunColor) }, uSkyHorizon: { value: new THREE.Color(P.skyHorizon) },
    uFogColor: { value: new THREE.Color(P.fog) }, uFogNear: { value: P.fogNear }, uFogFar: { value: P.fogFar },
    uBoatPos: { value: new THREE.Vector2() }, uHull: { value: new THREE.Vector2(2.65, 1.12) }, uBoatDir: { value: new THREE.Vector2(1, 0) },
    uWake: { value: 0 }, uNight: { value: P.night ? 1 : 0 },
    // weather (engine/weather.ts): wave boost (same as CPU waveHeight), grey water, rain rings
    uWeatherWave: { value: 1 }, uGloom: { value: 0 }, uRain: { value: 0 },
  };
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uTime, uWeatherWave;
      varying vec3 vWorld; varying vec3 vNormal; varying float vCrest;
      void gerstner(vec2 p, vec2 d, float a, float k, float c, float q, float t, inout vec3 pos, inout vec3 nrm){
        float f = k * (dot(d, p) - c * t);
        float cf = cos(f), sf = sin(f);
        pos.x += q * a * d.x * cf; pos.z += q * a * d.y * cf; pos.y += a * sf;
        nrm.x -= d.x * k * a * cf; nrm.z -= d.y * k * a * cf; nrm.y -= q * k * a * sf;
      }
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec2 p = wp.xz; float t = uTime;
        vec3 pos = vec3(p.x, 0.0, p.y); vec3 nrm = vec3(0.0, 1.0, 0.0);
${wavesGLSL()}
        vCrest = pos.y; vWorld = pos; vNormal = normalize(nrm);
        gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uExtent, uFogNear, uFogFar, uNight, uWake, uGloom, uRain, uWeatherWave;
      uniform sampler2D uDepthTex;
      uniform vec3 uDeep, uShallow, uFoam, uSunDir, uSunColor, uSkyHorizon, uFogColor;
      uniform vec2 uBoatPos, uBoatDir, uHull, uDepthCenter;
      varying vec3 vWorld; varying vec3 vNormal; varying float vCrest;
      ${NOISE}
      void main(){
        vec2 uv = (vWorld.xz - uDepthCenter + uExtent) / (2.0 * uExtent);
        float depth = 8.0;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) depth = texture2D(uDepthTex, uv).r * 8.0;
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorld);
        float dshade = smoothstep(0.0, 5.5, depth);
        vec3 col = mix(uShallow, uDeep, dshade);
        col *= 0.78 + 0.3 * max(dot(N, uSunDir), 0.0);
        float n1 = vnoise(vWorld.xz * 0.8 + vec2(uTime * 0.3, uTime * 0.2));
        float n1b = vnoise(vWorld.xz * 1.1 - vec2(uTime * 0.25, -uTime * 0.15));
        col += uShallow * 0.22 * (1.0 - dshade) * smoothstep(0.08, 0.0, abs(n1 - n1b));
        float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        col = mix(col, uSkyHorizon, fres * 0.5);
        col = mix(col, col * vec3(0.74, 0.8, 0.88), uGloom);
        vec3 R = reflect(-uSunDir, N);
        float spec = pow(max(dot(R, V), 0.0), uNight > 0.5 ? 900.0 : 220.0);
        col += uSunColor * smoothstep(0.25, 0.45, spec) * (uNight > 0.5 ? 0.5 : 0.9) * (1.0 - uGloom * 0.85);

        float n2 = vnoise(vWorld.xz * 1.6 + vec2(uTime * 0.25, -uTime * 0.2));
        float shore = 1.0 - smoothstep(0.0, 0.18 + n2 * 0.25, depth);
        float bands = smoothstep(0.78, 0.84, fract(depth * 1.1 - uTime * 0.3 + n2 * 0.5)) * (1.0 - smoothstep(0.2, 1.2, depth));
        float foam = max(shore, bands * 0.9);
        // crest foam: measured against the weather boost, so storm waves get a few more caps, not big white blobs
        float crest = vCrest / (1.0 + (max(uWeatherWave, 1.0) - 1.0) * 0.85);
        foam = max(foam, smoothstep(0.47, 0.53, crest + (n2 - 0.5) * 0.1) * 0.5);
        float dist = length(cameraPosition - vWorld);
        if (uRain > 0.01) {
          // raindrop rings: one per cell, growing and fading, only near the camera
          vec2 cp = vWorld.xz * 0.7;
          vec2 id = floor(cp);
          float h = h21(id);
          float ph = fract(uTime * 0.9 + h * 7.0);
          vec2 off = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5;
          float r = length(fract(cp) - 0.5 - off * 0.5);
          float ring = (1.0 - smoothstep(0.0, 0.04, abs(r - ph * 0.38))) * (1.0 - ph) * step(h, uRain * 0.35);
          foam = max(foam, ring * 0.45 * uRain * (1.0 - smoothstep(14.0, 32.0, dist)));
        }

        // wake: V-shaped arms + churn behind the boat, scaled by speed
        vec2 rel = vWorld.xz - uBoatPos;
        float u = -dot(rel, uBoatDir);
        float v = dot(rel, vec2(-uBoatDir.y, uBoatDir.x));
        float spread = 0.3 * max(u, 0.0) + uHull.y * 0.85;
        float arms = (1.0 - smoothstep(0.0, 0.28 + u * 0.025, abs(abs(v) - spread))) * step(uHull.x * 0.6, u) * (1.0 - smoothstep(2.0, 15.0 * uWake, u));
        float turb = (1.0 - smoothstep(0.0, 0.7 + u * 0.06, abs(v))) * step(uHull.x * 0.7, u) * (1.0 - smoothstep(0.0, 11.0 * uWake, u));
        turb *= smoothstep(0.35, 0.6, vnoise(vWorld.xz * 2.2 + uTime));
        float wake = max(arms, turb) * uWake;
        wake *= smoothstep(0.25, 0.5, vnoise(vWorld.xz * 2.6 - uTime * 0.6) + 0.22);
        foam = max(foam, wake);
        col = mix(col, uFoam, clamp(foam, 0.0, 1.0));

        col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function makeSkyMaterial(P: Preset) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(P.skyTop) }, uHorizon: { value: new THREE.Color(P.skyHorizon) },
      uFog: { value: new THREE.Color(P.fog) }, uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
      uSunColor: { value: new THREE.Color(P.sunColor) },
      // weather: cloud cover 0..1, storm 0..1, soft lightning glow 0..1
      uTime: { value: 0 }, uCloud: { value: 0 }, uStorm: { value: 0 }, uFlash: { value: 0 }, uDark: { value: P.dark }, uAurora: { value: 0 }, uPuff: { value: 0.3 }, uFlashDir: { value: new THREE.Vector3(-0.6, 0.25, -0.75).normalize() },
    },
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position,1.0)).xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uFog, uSunDir, uSunColor, uFlashDir; uniform float uTime, uCloud, uStorm, uFlash, uDark, uPuff, uAurora; varying vec3 vDir;
      float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      ${NOISE}
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.55, h), 0.75));
        col = mix(uFog, col, smoothstep(-0.02, 0.12, h));
        float s = max(dot(d, uSunDir), 0.0);
        col += uSunColor * (smoothstep(0.9985, 0.9992, s) * 3.0 + pow(s, 12.0) * 0.35 + pow(s, 3.0) * 0.12) * (1.0 - uCloud * 0.9);
        // stars: only at night, above the haze, hidden behind clouds
        float starVis = smoothstep(0.35, 0.8, uDark) * smoothstep(0.04, 0.3, h) * (1.0 - min(1.0, uCloud * 1.4));
        if (starVis > 0.001) {
          vec3 sp = d * 70.0; vec3 g = floor(sp); float rr = hash3(g);
          float st = step(0.975, rr) * (1.0 - smoothstep(0.12, 0.42, length(fract(sp) - 0.5)));
          col += vec3(1.0, 0.97, 0.86) * st * starVis * (0.55 + 0.45 * sin(uTime * 1.7 + rr * 60.0));
        }
        // northern lights (Ice North, night): slow green-to-violet curtains, hidden behind clouds
        if (uAurora > 0.001) {
          float az = atan(d.x, -d.z);
          float band = vnoise(vec2(az * 2.6 + uTime * 0.04, uTime * 0.03));
          float curtain = smoothstep(0.08, 0.3, h) * (1.0 - smoothstep(0.4, 0.85, h));
          float rays = 0.5 + 0.5 * sin(az * 34.0 + band * 7.0 + uTime * 0.5);
          float v = curtain * (0.3 + 0.7 * rays) * smoothstep(0.3, 0.62, band);
          vec3 ac = mix(vec3(0.2, 1.0, 0.55), vec3(0.7, 0.35, 0.98), smoothstep(0.25, 0.7, h + band * 0.25));
          col += ac * v * uAurora * 0.8 * (1.0 - min(1.0, uCloud * 1.4));
        }
        float puff = max(uCloud, uPuff);   // a few soft clouds even in fair weather
        if (puff > 0.001) {
          // soft cartoon clouds drifting with the wind; more and greyer as the weather grows
          vec2 uv = d.xz / (max(h, 0.0) + 0.12) * 1.2 + vec2(uTime * 0.012, uTime * 0.006);
          float n = vnoise(uv) * 0.65 + vnoise(uv * 2.3 + 4.0) * 0.35;
          float cover = smoothstep(0.62 - 0.32 * puff, 0.78 - 0.22 * puff, n) * smoothstep(-0.02, 0.18, h) * puff;
          vec3 cloudCol = mix(vec3(0.98, 0.98, 1.0), vec3(0.56, 0.6, 0.68), uStorm * 0.8 + n * 0.25);
          cloudCol = mix(cloudCol, uHorizon * 1.15 + 0.06, uDark * 0.85);
          col = mix(col, cloudCol, cover * 0.9);
          float glow = pow(max(dot(d, uFlashDir), 0.0), 6.0);
          col += vec3(0.85, 0.88, 1.0) * uFlash * (0.18 + 0.5 * glow) * (0.4 + cover);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
