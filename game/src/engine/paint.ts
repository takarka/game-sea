import * as THREE from 'three';

const SKIP_MAT = /sail|glass|metal|iron|brass|rope|oar|window|lantern|smoke|coal|skin|cloth|eye/i;
const SKIP_NODE = /^(Oar_|Crew|Passenger|Cargo)/i;

/**
 * Tints the boat's hull meshes with `hex`, or restores the original wood/paint
 * when `hex` is null. Clones materials once per mesh so shared GLTF cache stays intact.
 */
export function applyBoatPaint(model: THREE.Object3D, hex: string | null) {
  const walk = (obj: THREE.Object3D) => {
    if (obj.userData.skipPaint || SKIP_NODE.test(obj.name)) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const next = mats.map((raw) => {
        const mat = raw as THREE.MeshStandardMaterial;
        if (!mat || !mat.color) return raw;
        if (mat.transparent || (mat.metalness ?? 0) > 0.55 || SKIP_MAT.test(mat.name)) return raw;
        // Skip very dark trim/keel/rubber unless explicitly named hull/body
        const lum = mat.color.r * 0.3 + mat.color.g * 0.59 + mat.color.b * 0.11;
        if (lum < 0.06 && !/hull|body|boat|wood/i.test(mat.name + mesh.name)) return raw;

        let target = mat;
        if (!mat.userData.paintCloned) {
          target = mat.clone();
          target.userData.paintCloned = true;
          target.userData.origColor = mat.color.clone();
        }
        if (hex) {
          target.color.set(hex);
        } else if (target.userData.origColor) {
          target.color.copy(target.userData.origColor as THREE.Color);
        }
        return target;
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    }
    for (const c of obj.children) walk(c);
  };
  walk(model);
}
