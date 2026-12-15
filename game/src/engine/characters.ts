import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Animated characters from art/blender/characters.py.
 *
 * Every model shares one skeleton layout (Hips, Spine, Head, Left/Right Arm…, Left/Right UpLeg…),
 * so the same clip names work for everyone: Idle, Wave, Cheer, Walk, Talk, Sit (+ Row, Point, Look).
 * A pose is a `base` clip for the whole body plus an optional `upper` clip for the upper body only,
 * e.g. sitting in the boat and rowing: pose('Sit', 'Row').
 */

// bone names may carry a prefix (e.g. Mixamo's "mixamorig:Hips" becomes "mixamorigHips")
const LOWER = /(Left|Right)(UpLeg|Leg|Foot)\./;
const ROOT_MOVE = /Hips\.position/;

interface Template { scene: THREE.Object3D; clips: THREE.AnimationClip[]; hipsY: number; height: number }

const loader = new GLTFLoader();
const cache = new Map<string, Promise<Template>>();

function template(url: string): Promise<Template> {
  if (!cache.has(url)) {
    cache.set(url, loader.loadAsync(url).then((g) => {
      g.scene.updateMatrixWorld(true);
      let hips: THREE.Object3D | undefined;
      g.scene.traverse((o) => { if (!hips && /Hips$/.test(o.name)) hips = o; });
      const hipsY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : 0.35;
      const height = new THREE.Box3().setFromObject(g.scene).max.y;
      return { scene: g.scene, clips: g.animations, hipsY, height };
    }));
  }
  return cache.get(url)!;
}

function lowerOnly(c: THREE.AnimationClip) {
  return new THREE.AnimationClip(c.name + '@lower', c.duration, c.tracks.filter((t) => LOWER.test(t.name) || ROOT_MOVE.test(t.name)));
}
function upperOnly(c: THREE.AnimationClip) {
  return new THREE.AnimationClip(c.name + '@upper', c.duration, c.tracks.filter((t) => !LOWER.test(t.name) && !ROOT_MOVE.test(t.name)));
}

export class Actor {
  /** Put this in the scene. It faces +X (like the boats and the old placeholder figures). */
  readonly root = new THREE.Group();
  readonly model: THREE.Object3D;
  readonly hipsY: number;
  readonly height: number;
  private mixer: THREE.AnimationMixer;
  private clips = new Map<string, THREE.AnimationClip>();
  private base: THREE.AnimationAction | null = null;
  private upper: THREE.AnimationAction | null = null;
  private key = '';

  constructor(t: Template) {
    this.model = cloneSkinned(t.scene);
    this.model.rotation.y = Math.PI / 2; // glTF characters face +Z
    this.model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; }
    });
    this.root.add(this.model);
    this.hipsY = t.hipsY;
    this.height = t.height;
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const c of t.clips) {
      this.clips.set(c.name, c);
      this.clips.set(c.name + '@upper', upperOnly(c));
      this.clips.set(c.name + '@lower', lowerOnly(c));
    }
  }

  has(clip: string) { return this.clips.has(clip); }

  /** Full-body `base` (e.g. 'Idle', 'Wave') or legs `base` + `upper` body (e.g. 'Sit' + 'Row'). */
  pose(base: string, upper?: string, fade = 0.3) {
    const key = base + '|' + (upper ?? '');
    if (key === this.key) return;
    this.key = key;
    const next = (name: string | undefined, prev: THREE.AnimationAction | null) => {
      const clip = name ? this.clips.get(name) : undefined;
      if (prev && prev.getClip() === clip) return prev;
      if (prev) prev.fadeOut(fade);
      if (!clip) return null;
      const a = this.mixer.clipAction(clip);
      a.reset().setEffectiveWeight(1).fadeIn(fade).play();
      if (/^(Sit)/.test(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      return a;
    };
    this.base = next(upper ? base + '@lower' : base, this.base);
    this.upper = next(upper ? upper + '@upper' : undefined, this.upper);
  }

  /** Speed up or slow down the upper-body clip (e.g. rowing pace follows the boat). */
  upperSpeed(s: number) { if (this.upper) this.upper.timeScale = s; }

  update(dt: number) { this.mixer.update(dt); }
}

export async function loadActor(url: string): Promise<Actor> {
  return new Actor(await template(url));
}
