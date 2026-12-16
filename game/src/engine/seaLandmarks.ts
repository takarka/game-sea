import * as THREE from 'three';
import type { SeaCurrent } from '../content/types';
import { waveHeight } from './waves';

export function createVolcanoSteam() {
  const group = new THREE.Group();
  group.name = 'volcano:steam';
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const puffs = Array.from({ length: 5 }, () => {
    const material = new THREE.MeshBasicMaterial({ color: '#fff0d7', transparent: true, depthWrite: false });
    const puff = new THREE.Mesh(geometry, material);
    group.add(puff);
    return puff;
  });
  return {
    group,
    update(time: number) {
      puffs.forEach((puff, index) => {
        const phase = (time * 0.23 + index / puffs.length) % 1;
        puff.position.set(phase * 3.7, phase * 7, Math.sin(phase * 5 + index) * phase * 0.8);
        puff.scale.setScalar(0.45 + phase * 1.9);
        puff.material.opacity = Math.sin(phase * Math.PI) * 0.29;
      });
    },
  };
}

export function createLighthouse() {
  const tower = new THREE.Group();
  tower.name = 'lighthouse:tower';
  const cream = new THREE.MeshStandardMaterial({ color: '#fff3d8', roughness: 0.8 });
  const coral = new THREE.MeshStandardMaterial({ color: '#d75b48', roughness: 0.75 });
  const slate = new THREE.MeshStandardMaterial({ color: '#24445f', roughness: 0.7 });
  const lens = new THREE.MeshStandardMaterial({ color: '#789bae', emissive: '#ffca62', emissiveIntensity: 0 });

  for (let i = 0; i < 4; i++) {
    const radius = 1.85 - i * 0.17;
    const section = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.17, radius, 1.75, 12), i % 2 ? coral : cream);
    section.position.y = (i + 0.5) * 1.75;
    section.castShadow = section.receiveShadow = true;
    tower.add(section);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.55, 0.19), slate);
  door.position.set(0, 0.92, -1.63);
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.48, 0.26, 12), slate);
  gallery.position.y = 7.08;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.03, 1.62, 12), lens);
  lantern.position.y = 8;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.47, 1.34, 12), coral);
  roof.position.y = 9.45;
  tower.add(door, gallery, lantern, roof);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 3.2, 26, 18, 1, true).rotateZ(Math.PI / 2).translate(13, 0, 0),
    new THREE.MeshBasicMaterial({ color: '#ffe39a', transparent: true, opacity: 0.23, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.name = 'lighthouse:beam';
  beam.position.y = 8;
  beam.visible = false;
  tower.add(beam);

  return {
    tower,
    setLit(lit: boolean) {
      beam.visible = lit;
      lens.emissiveIntensity = lit ? 2.1 : 0;
      lens.color.set(lit ? '#ffe39a' : '#789bae');
    },
    update(time: number) { if (beam.visible) beam.rotation.y = time * 0.55; },
  };
}

export function createCurrentMarkers(current: SeaCurrent) {
  const group = new THREE.Group();
  group.name = 'sea-current';
  const [cx, cz] = current.center;
  const [vx, vz] = current.velocity;
  const angle = Math.atan2(-vz, vx);
  const speed = Math.hypot(vx, vz);
  const dx = Math.cos(angle), dz = -Math.sin(angle);
  const shape = new THREE.Shape();
  shape.moveTo(-1.15, -0.34);
  shape.lineTo(0.08, -0.34); shape.lineTo(0.08, -0.72); shape.lineTo(1.18, 0);
  shape.lineTo(0.08, 0.72); shape.lineTo(0.08, 0.34); shape.lineTo(-1.15, 0.34);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ color: '#b8fff5', transparent: true, opacity: 0.74, depthWrite: false });

  const markers = [-1, 0, 1].flatMap((row) => [-1, 0, 1].map((column) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.y = angle;
    group.add(mesh);
    return { mesh, offset: column * 3.6 + row * 0.55, cross: row * 2.7 };
  }));

  return {
    group,
    update(time: number) {
      const drift = (time * speed) % 3.6 - 1.8;
      for (const { mesh, offset, cross } of markers) {
        const x = cx + dx * (offset + drift) - dz * cross;
        const z = cz + dz * (offset + drift) + dx * cross;
        mesh.position.set(x, waveHeight(x, z, time) + 0.12, z);
      }
    },
  };
}
