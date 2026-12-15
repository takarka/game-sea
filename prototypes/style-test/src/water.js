import * as THREE from 'three';
import { wavesGLSL } from './waves.js';
import { DEPTH_EXTENT } from './world.js';

const NOISE = /* glsl */`
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y);
}`;

export function buildWater(depthTex, P) {
  const uniforms = {
    uTime: { value: 0 }, uDepthTex: { value: depthTex }, uExtent: { value: DEPTH_EXTENT },
    uDeep: { value: new THREE.Color(P.waterDeep) }, uShallow: { value: new THREE.Color(P.waterShallow) },
    uFoam: { value: new THREE.Color(P.foam) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(P.sunColor) }, uSkyHorizon: { value: new THREE.Color(P.skyHorizon) },
    uFogColor: { value: new THREE.Color(P.fog) }, uFogNear: { value: P.fogNear }, uFogFar: { value: P.fogFar },
    uBoatPos: { value: new THREE.Vector2() }, uHull: { value: new THREE.Vector2(2.65, 1.12) }, uBoatDir: { value: new THREE.Vector2(1, 0) },
    uSealPos: { value: new THREE.Vector2(999, 999) },
    uLights: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) }, uLightCount: { value: 0 },
    uLightColor: { value: new THREE.Color('#ffb35c') }, uNight: { value: P.night ? 1 : 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uTime;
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
      uniform float uTime, uExtent, uFogNear, uFogFar, uNight;
      uniform sampler2D uDepthTex;
      uniform vec3 uDeep, uShallow, uFoam, uSunDir, uSunColor, uSkyHorizon, uFogColor, uLightColor;
      uniform vec2 uBoatPos, uBoatDir, uSealPos, uHull;
      uniform vec3 uLights[12]; uniform int uLightCount;
      varying vec3 vWorld; varying vec3 vNormal; varying float vCrest;
      ${NOISE}
      void main(){
        vec2 uv = (vWorld.xz + uExtent) / (2.0 * uExtent);
        float depth = 8.0;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) depth = texture2D(uDepthTex, uv).r * 8.0;
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorld);
        float dshade = smoothstep(0.0, 5.5, depth);
        vec3 col = mix(uShallow, uDeep, dshade);
        float ndl = max(dot(N, uSunDir), 0.0);
        col *= 0.78 + 0.3 * ndl;
        float n1 = vnoise(vWorld.xz * 0.8 + vec2(uTime * 0.3, uTime * 0.2));
        float n1b = vnoise(vWorld.xz * 1.1 - vec2(uTime * 0.25, -uTime * 0.15));
        col += uShallow * 0.22 * (1.0 - dshade) * smoothstep(0.08, 0.0, abs(n1 - n1b));
        float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        col = mix(col, uSkyHorizon, fres * 0.5);
        vec3 R = reflect(-uSunDir, N);
        float spec = pow(max(dot(R, V), 0.0), uNight > 0.5 ? 900.0 : 220.0);
        col += uSunColor * smoothstep(0.25, 0.45, spec) * (uNight > 0.5 ? 0.5 : 0.9);

        float n2 = vnoise(vWorld.xz * 1.6 + vec2(uTime * 0.25, -uTime * 0.2));
        float shore = 1.0 - smoothstep(0.0, 0.18 + n2 * 0.25, depth);
        float bands = smoothstep(0.78, 0.84, fract(depth * 1.1 - uTime * 0.3 + n2 * 0.5)) * (1.0 - smoothstep(0.2, 1.2, depth));
        float foam = max(shore, bands * (uNight > 0.5 ? 0.35 : 0.9));
        foam = max(foam, smoothstep(0.47, 0.53, vCrest + (n2 - 0.5) * 0.1) * (uNight > 0.5 ? 0.2 : 0.5));

        vec2 rel = vWorld.xz - uBoatPos;
        float u = -dot(rel, uBoatDir);
        float v = dot(rel, vec2(-uBoatDir.y, uBoatDir.x));
        float spread = 0.3 * max(u, 0.0) + uHull.y * 0.85;
        float arms = (1.0 - smoothstep(0.0, 0.28 + u * 0.025, abs(abs(v) - spread))) * step(0.0, u) * (1.0 - smoothstep(2.0, 15.0, u));
        float turb = (1.0 - smoothstep(0.0, 0.7 + u * 0.06, abs(v))) * step(0.0, u) * (1.0 - smoothstep(0.0, 11.0, u));
        turb *= smoothstep(0.35, 0.6, vnoise(vWorld.xz * 2.2 + uTime));
        float ring = 1.0 - smoothstep(0.0, 0.16, abs(length(vec2(u / uHull.x, v / uHull.y)) - 1.0));
        float wake = max(max(arms, turb), ring);
        wake *= smoothstep(0.25, 0.5, vnoise(vWorld.xz * 2.6 - uTime * 0.6) + 0.22);
        float seal = 1.0 - smoothstep(0.0, 0.18, abs(length(vWorld.xz - uSealPos) - 1.0));
                foam = max(foam, max(wake, seal * smoothstep(0.3, 0.5, n2 + 0.2)));
        col = mix(col, uFoam, clamp(foam, 0.0, 1.0));

        if (uNight > 0.5) {
          vec3 glow = vec3(0.0);
          for (int i = 0; i < 12; i++) {
            if (i >= uLightCount) break;
            vec3 L = uLights[i];
            vec2 d = vWorld.xz - L.xy;
            glow += uLightColor * L.z * (0.22 / (1.0 + dot(d, d) * 0.9));
          }
          col += glow * (0.7 + 0.3 * n2);
          col = mix(col, vec3(0.35, 0.9, 1.0), wake * 0.45);
        }
        float dist = length(cameraPosition - vWorld);
        col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 520, 320, 320).rotateX(-Math.PI / 2), material);
  mesh.frustumCulled = false;
  return mesh;
}

export function buildSky(P) {
  const uniforms = {
    uTop: { value: new THREE.Color(P.skyTop) }, uHorizon: { value: new THREE.Color(P.skyHorizon) },
    uFog: { value: new THREE.Color(P.fog) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(P.sunColor) }, uNight: { value: P.night ? 1 : 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position,1.0)).xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uFog, uSunDir, uSunColor; uniform float uNight; varying vec3 vDir;
      ${NOISE}
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.55, h), 0.75));
        col = mix(uFog, col, smoothstep(-0.02, 0.12, h));
        float s = max(dot(d, uSunDir), 0.0);
        if (uNight > 0.5) {
          col += uSunColor * (smoothstep(0.9993, 0.9996, s) * 2.5 + pow(s, 60.0) * 0.25);
          vec2 g = vec2(atan(d.z, d.x) * 90.0, asin(clamp(d.y, -1.0, 1.0)) * 90.0);
          vec2 c = floor(g); float r = h21(c);
          float star = step(0.975, r) * smoothstep(0.32, 0.0, length(fract(g) - 0.5)) * smoothstep(0.03, 0.25, h);
          col += vec3(1.0, 0.95, 0.8) * star * (0.8 + 1.5 * h21(c + 3.1));
        } else {
          col += uSunColor * (smoothstep(0.9985, 0.9992, s) * 3.0 + pow(s, 12.0) * 0.35 + pow(s, 3.0) * 0.12);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), material);
  mesh.frustumCulled = false; mesh.renderOrder = -1;
  return mesh;
}
