import * as THREE from 'three';
import type { SeasonLook } from '../content/seasons';

/**
 * Season look on the land. The island material and the tree materials read these shared uniforms,
 * so one `applySeasonLook` call recolours the whole world (no geometry is rebuilt).
 */
export const seasonUniforms = {
  uGrassTint: { value: new THREE.Color() }, uGrassAmt: { value: 0 },
  uSandTint: { value: new THREE.Color() }, uSandAmt: { value: 0 },
  uRockSnow: { value: 0 }, uFlowers: { value: 0 },
};

/** Per-triangle land kind written into the island mesh (attribute `aSeason`.x). */
export const LAND = { grass: 0, sand: 1, rock: 2, other: 3 } as const;

/** Adds the season recolouring to a vertex-coloured island material (needs the `aSeason` attribute: kind, up-facing, random). */
export function seasonedMaterial(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, seasonUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSeason; varying vec3 vSeason;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeason = aSeason;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSeason;
        uniform vec3 uGrassTint, uSandTint; uniform float uGrassAmt, uSandAmt, uRockSnow, uFlowers;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float grass = 1.0 - step(0.5, vSeason.x);
          float sand = step(0.5, vSeason.x) * (1.0 - step(1.5, vSeason.x));
          float rock = step(1.5, vSeason.x) * (1.0 - step(2.5, vSeason.x));
          diffuseColor.rgb = mix(diffuseColor.rgb, uGrassTint * (0.55 + 0.9 * lum), uGrassAmt * grass);
          diffuseColor.rgb = mix(diffuseColor.rgb, uSandTint * (0.75 + 0.5 * lum), uSandAmt * sand);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.97, 1.0), uRockSnow * rock * smoothstep(0.55, 0.85, vSeason.y));
          // meadow flowers: a few triangles of grass turn pink, yellow or white
          vec3 fc = vSeason.z > 0.95 ? vec3(1.0, 0.86, 0.25) : (vSeason.z > 0.9 ? vec3(1.0, 0.6, 0.78) : vec3(1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, fc, uFlowers * grass * step(0.86, vSeason.z));
        }`);
  };
  return mat;
}

/** The tree materials by name (set when the flora is built), so a season can recolour them. */
export const floraMaterials: Partial<Record<'crown' | 'crown2' | 'pine' | 'palmLeaves', THREE.MeshStandardMaterial>> = {};

/** Pushes a (blended) season look into the shared uniforms and the tree materials. */
export function applySeasonLook(look: SeasonLook) {
  const u = seasonUniforms;
  u.uGrassTint.value.set(look.grassTint); u.uGrassAmt.value = look.grassAmt;
  u.uSandTint.value.set(look.sandTint); u.uSandAmt.value = look.sandAmt;
  u.uRockSnow.value = look.rockSnow; u.uFlowers.value = look.flowers;
  floraMaterials.crown?.color.set(look.crown);
  floraMaterials.crown2?.color.set(look.crown2);
  floraMaterials.pine?.color.set(look.pine);
  floraMaterials.palmLeaves?.color.set(look.palm);
}
