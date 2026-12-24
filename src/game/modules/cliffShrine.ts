/* Wren's Hollow — Cliffside Shrine & Overlook (Hero Landmark Module)
 * Origin (0,0,0) = center at cliff rim ground level. Front faces -X (overlooking town & sea).
 * Causal details: weathered vermilion torii gate, mossy stone lanterns,
 * wooden overlook bench facing the sunset horizon, stone retaining base to y = -1.5,
 * small wooden ema wish-tag rack, pine-needle seam weeds. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makeMossyStoneTexture,
  makeWoodPlankTexture,
  createInkEdges,
  createMossBand,
  createSeamWeeds,
} from './weathering';

function makeStoneLantern(seed: number): THREE.Group {
  const lg = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#9d9b90', seed, 1, 1) });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.26, 6), stone);
  base.position.y = 0.13;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.82, 6), stone);
  shaft.position.y = 0.65;
  const chamber = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), stone);
  chamber.position.y = 1.24;
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, 0.44),
    new THREE.MeshLambertMaterial({ color: '#ffd98a', emissive: '#e6a03b', emissiveIntensity: 0.7 }),
  );
  glow.position.y = 1.24;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.28, 6), stone);
  roof.position.y = 1.56;
  lg.add(base, shaft, chamber, glow, roof);
  return lg;
}

export function buildCliffShrine(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 707);
  const g = new THREE.Group();
  g.name = 'module:cliffShrine';

  const stoneMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#939186', 71, 2, 1) });
  const toriiMat = new THREE.MeshLambertMaterial({ color: '#b44838' });
  const darkMat = new THREE.MeshLambertMaterial({ color: '#3b3530' });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#8c6d4e', 72) });

  // Stone platform anchoring deep into cliff edge
  const plat = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.65, 7.2), stoneMat);
  plat.position.set(0, -0.78, 0);
  plat.receiveShadow = true;
  g.add(plat);
  g.add(createInkEdges(plat, 30, '#231f1b', 0.55));

  // Weathered vermilion Torii gate facing the sea (-X)
  for (const sz of [-1.55, 1.55]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.85, 8), toriiMat);
    col.position.set(0.8, 1.92, sz);
    col.castShadow = true;
    col.rotation.x = sz < 0 ? 0.025 : -0.025;
    g.add(col);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.48, 8), darkMat);
    foot.position.set(0.8, 0.24, sz);
    g.add(foot);
  }
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 4.4), toriiMat);
  nuki.position.set(0.8, 3.18, 0);
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 5.1), toriiMat);
  kasagi.position.set(0.8, 3.88, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 5.3), darkMat);
  cap.position.set(0.8, 4.08, 0);
  g.add(nuki, kasagi, cap);

  // Two mossy stone lanterns framing the path
  for (const [lz, seed] of [[-2.4, 73], [2.4, 74]] as const) {
    const l = makeStoneLantern(seed);
    l.position.set(-1.35, 0.05, lz);
    l.rotation.y = r() * 0.4;
    g.add(l);
  }

  // Wooden overlook bench facing the sunset ocean & town rooftops (-X)
  const bench = new THREE.Group();
  bench.position.set(-2.45, 0.05, 0);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 2.2), woodMat);
  seat.position.set(0, 0.46, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 2.2), woodMat);
  back.position.set(0.24, 0.78, 0);
  back.rotation.z = -0.14;
  bench.add(seat, back);
  for (const lz of [-0.88, 0.88]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.1), darkMat);
    leg.position.set(0, 0.23, lz);
    bench.add(leg);
  }
  g.add(bench);

  // Wooden wish-tag (ema) rack with slightly fluttering tags
  const rack = new THREE.Group();
  rack.position.set(2.35, 0.05, 1.9);
  rack.rotation.y = -0.35;
  for (const px of [-0.85, 0.85]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.75, 0.1), woodMat);
    post.position.set(px, 0.88, 0);
    rack.add(post);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.08), woodMat);
  rail.position.set(0, 1.55, 0);
  rack.add(rail);
  for (let i = 0; i < 6; i++) {
    const tag = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.02),
      new THREE.MeshLambertMaterial({ color: '#e6d6b5' }),
    );
    tag.position.set(-0.65 + i * 0.26, 1.32 - (i % 2) * 0.12, 0.03);
    tag.rotation.z = (r() - 0.5) * 0.22;
    rack.add(tag);
  }
  g.add(rack);

  // Causal moss along shaded edge + seam weeds
  const mb = createMossBand(7.0, 0.42, 75);
  mb.position.set(3.62, -0.35, 0);
  mb.rotation.y = Math.PI / 2;
  g.add(mb);
  const sw = createSeamWeeds(6.2, 76);
  sw.position.set(3.68, 0.04, 0);
  sw.rotation.y = Math.PI / 2;
  g.add(sw);

  return {
    group: g,
    colliders: [
      [0.5, -1.85, 1.1, -1.25, 4.1],
      [0.5, 1.25, 1.1, 1.85, 4.1],
    ],
  };
}

