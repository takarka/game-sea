import * as THREE from 'three';
import type { SeaCurrent } from '../content/types';
import { waveHeight } from './waves';

export function createVolcanoSteam() {
  const group = new THREE.Group();
  group.name = 'volcano:steam';
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  // a tall soft column, visible from across the open sea
  const puffs = Array.from({ length: 7 }, () => {
    const material = new THREE.MeshBasicMaterial({ color: '#f3ece2', transparent: true, depthWrite: false });
    const puff = new THREE.Mesh(geometry, material);
    group.add(puff);
    return puff;
  });
  return {
    group,
    update(time: number) {
      puffs.forEach((puff, index) => {
        const phase = (time * 0.13 + index / puffs.length) % 1;
        puff.position.set(phase * 5.5, 0.6 + phase * 13, Math.sin(phase * 5 + index) * phase * 1.2);
        puff.scale.setScalar(0.9 + phase * 3.4);
        puff.material.opacity = Math.sin(phase * Math.PI) * 0.42;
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

  // five red-and-white bands, ~14 m with the lantern: the landmark of the Green Islands
  const SECTIONS = 5, SECTION = 2.1;
  for (let i = 0; i < SECTIONS; i++) {
    const radius = 2.0 - i * 0.16;
    const section = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.16, radius, SECTION, 12), i % 2 ? coral : cream);
    section.position.y = (i + 0.5) * SECTION;
    section.castShadow = section.receiveShadow = true;
    tower.add(section);
  }
  const top = SECTIONS * SECTION;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.55, 0.19), slate);
  door.position.set(0, 0.92, -1.86);
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.55, 0.28, 12), slate);
  gallery.position.y = top + 0.1;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.7, 12), lens);
  lantern.position.y = top + 1.1;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.45, 12), coral);
  roof.position.y = top + 2.65;
  tower.add(door, gallery, lantern, roof);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 3.2, 26, 18, 1, true).rotateZ(Math.PI / 2).translate(13, 0, 0),
    new THREE.MeshBasicMaterial({ color: '#ffe39a', transparent: true, opacity: 0.23, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.name = 'lighthouse:beam';
  beam.position.y = top + 1.1;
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
