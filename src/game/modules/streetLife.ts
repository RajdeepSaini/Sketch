/* Wren's Hollow — Causal Street Life & Power-Line Network
 * Adds the authentic anime-town "glue": concrete utility poles strung with
 * sagging catenary power lines, a dusk-glowing vending machine (hums at 12.4 Hz),
 * slightly tilted street benches, and seam weeds along pole bases. */
import * as THREE from 'three';
import {
  rng32,
  makeWoodPlankTexture,
  createInkEdges,
  createCatenaryWire,
  createSeamWeeds,
} from './weathering';

export interface StreetLifeConfig {
  walkH: (x: number, z: number) => number;
  polePositions: Array<[number, number]>;
  benchPositions: Array<[number, number, number]>; // [x, z, rotY]
  vendingPos: [number, number, number]; // [x, z, rotY]
}

export function buildStreetLife(cfg: StreetLifeConfig): {
  group: THREE.Group;
  colliders: Array<[number, number, number, number, number]>;
} {
  const r = rng32(808);
  const g = new THREE.Group();
  g.name = 'module:streetLife';
  const colliders: Array<[number, number, number, number, number]> = [];

  const poleMat = new THREE.MeshLambertMaterial({ color: '#8f8b81' });
  const armMat = new THREE.MeshLambertMaterial({ color: '#47433e' });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#8c6c4e', 810) });

  // Concrete utility poles + cross-arms + insulators + sagging catenary wires
  const wireAnchors: THREE.Vector3[][] = [];
  for (const [px, pz] of cfg.polePositions) {
    const py = cfg.walkH(px, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.6, 7), poleMat);
    pole.position.set(px, py + 3.6, pz);
    pole.rotation.z = (r() - 0.5) * 0.025; // subtle age lean
    pole.castShadow = true;
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.85), armMat);
    arm.position.set(px, py + 6.95, pz);
    g.add(arm);

    const anchors: THREE.Vector3[] = [];
    for (const off of [-0.72, 0.0, 0.72]) {
      const ins = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 0.16, 6),
        new THREE.MeshLambertMaterial({ color: '#b8c4c2' }),
      );
      ins.position.set(px, py + 7.1, pz + off);
      g.add(ins);
      anchors.push(new THREE.Vector3(px, py + 7.12, pz + off));
    }
    wireAnchors.push(anchors);

    // Causal seam weeds growing around base of utility pole
    const pw = createSeamWeeds(0.85, Math.round(Math.abs(px * 13 + pz * 7) + 1));
    pw.position.set(px, py, pz + 0.18);
    g.add(pw);

    colliders.push([px - 0.22, pz - 0.22, px + 0.22, pz + 0.22, py + 7.6]);
  }

  for (let i = 0; i < wireAnchors.length - 1; i++) {
    for (let k = 0; k < 3; k++) {
      g.add(createCatenaryWire(wireAnchors[i][k], wireAnchors[i + 1][k], 0.65 + k * 0.08, '#2b2723', 0.018));
    }
  }

  // Street benches with worn gravel pad
  for (const [bx, bz, rotY] of cfg.benchPositions) {
    const by = cfg.walkH(bx, bz);
    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);
    bg.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.5), woodMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 0.08), woodMat);
    back.position.set(0, 0.78, -0.22);
    back.rotation.x = -0.14;
    bg.add(seat, back);
    for (const lx of [-0.78, 0.78]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.48), armMat);
      leg.position.set(lx, 0.23, 0);
      bg.add(leg);
    }
    g.add(bg);
    colliders.push([bx - 0.9, bz - 0.4, bx + 0.9, bz + 0.4, by + 1.0]);
  }

  // Iconic dusk-glowing Japanese-style Vending Machine (12.4 Hz mystery hook!)
  const [vx, vz, vrot] = cfg.vendingPos;
  const vy = cfg.walkH(vx, vz);
  const vm = new THREE.Group();
  vm.position.set(vx, vy, vz);
  vm.rotation.y = vrot;
  const vmBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.88, 0.72),
    new THREE.MeshLambertMaterial({ color: '#e6dfd1' }),
  );
  vmBody.position.y = 0.94;
  vmBody.castShadow = true;
  vm.add(vmBody);
  vm.add(createInkEdges(vmBody, 30, '#2a241f', 0.55));

  const vmPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.92, 0.06),
    new THREE.MeshLambertMaterial({ color: '#d8f0f5', emissive: '#6ca8ba', emissiveIntensity: 0.7 }),
  );
  vmPanel.position.set(0, 1.24, 0.36);
  vm.add(vmPanel);
  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.28, 0.08),
    new THREE.MeshBasicMaterial({ color: '#2b2d2e' }),
  );
  slot.position.set(0, 0.38, 0.35);
  vm.add(slot);
  const sideStripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.07, 0.24, 0.74),
    new THREE.MeshLambertMaterial({ color: '#b84b3e' }),
  );
  sideStripe.position.set(0, 0.68, 0);
  vm.add(sideStripe);
  g.add(vm);
  colliders.push([vx - 0.6, vz - 0.45, vx + 0.6, vz + 0.45, vy + 1.9]);

  return { group: g, colliders };
}

