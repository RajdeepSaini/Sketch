/* Wren's Hollow — Neighborhood Park (Blueprint v2)
 * Tucked between the River and Ferry Lane hedges (centered at 69, 0, -29).
 * Causal details: winding packed-dirt paths, mossy stone water basin,
 * weathered wooden A-frame swing set w/ worn dirt patches underneath seats,
 * park benches, timber notice kiosk, and seam weeds around stone edges. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makeMossyStoneTexture,
  makeWoodPlankTexture,
  createInkEdges,
  createSeamWeeds,
} from './weathering';

export function buildPark(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 771);
  const g = new THREE.Group();
  g.name = 'module:park';

  const dirtMat = new THREE.MeshLambertMaterial({ color: '#cbb996' });
  const wornMat = new THREE.MeshLambertMaterial({ color: '#b4a07e' });
  const stoneMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#9e9a8e', 772, 2, 1) });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#8c6c4e', 773) });
  const ironMat = new THREE.MeshLambertMaterial({ color: '#4c5252' });

  // Soft packed-dirt cross paths converging on central stone basin
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.05, 2.2), dirtMat);
  p1.position.set(0, 0.02, 0);
  p1.receiveShadow = true;
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 19.5), dirtMat);
  p2.position.set(0, 0.02, 0);
  p2.receiveShadow = true;
  g.add(p1, p2);

  // Hollow mossy stone garden fountain basin (open ring showing shimmering water inside!)
  const ringPts = [
    new THREE.Vector2(1.55, 0.0),
    new THREE.Vector2(2.15, 0.0),
    new THREE.Vector2(2.1, 0.48),
    new THREE.Vector2(1.75, 0.48),
    new THREE.Vector2(1.72, 0.18),
    new THREE.Vector2(0.0, 0.18),
  ];
  const rim = new THREE.Mesh(new THREE.LatheGeometry(ringPts, 18), stoneMat);
  rim.receiveShadow = true;
  rim.castShadow = true;
  g.add(rim);
  g.add(createInkEdges(rim, 32, '#28231e', 0.5));
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1.74, 18),
    new THREE.MeshLambertMaterial({ color: '#5c9aa8' }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.36, 0);
  g.add(water);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.85, 8), stoneMat);
  spout.position.set(0, 0.58, 0);
  g.add(spout);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.12, 8), stoneMat);
  cap.position.set(0, 1.02, 0);
  g.add(cap);

  // Weathered Swing Set with worn bare-earth patches directly under seats!
  const sg = new THREE.Group();
  sg.position.set(-4.2, 0, -5.2);
  sg.rotation.y = 0.2;
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 6), ironMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.y = 2.65;
  sg.add(topBar);
  for (const sx of [-1.85, 1.85]) {
    for (const sz of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.85, 6), ironMat);
      leg.position.set(sx, 1.32, sz * 0.5);
      leg.rotation.x = sz > 0 ? -0.28 : 0.28;
      sg.add(leg);
    }
  }
  for (const x of [-0.72, 0.72]) {
    for (const cx of [-0.24, 0.24]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.05, 4), ironMat);
      chain.position.set(x + cx, 1.62, 0);
      sg.add(chain);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.26), woodMat);
    seat.position.set(x, 0.58, 0);
    seat.rotation.y = (r() - 0.5) * 0.1;
    sg.add(seat);
    // Scuffed dirt hollow beneath each swing seat
    const scuff = new THREE.Mesh(new THREE.CircleGeometry(0.65, 10), wornMat);
    scuff.rotation.x = -Math.PI / 2;
    scuff.position.set(x, 0.018, 0);
    sg.add(scuff);
  }
  g.add(sg);

  // Two park benches facing the central fountain
  for (const [bx, bz, ry] of [[3.8, 2.8, -2.3], [-3.8, 2.8, 2.3]] as const) {
    const b = new THREE.Group();
    b.position.set(bx, 0, bz);
    b.rotation.y = ry;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.5), woodMat);
    seat.position.y = 0.45;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.08), woodMat);
    back.position.set(0, 0.75, -0.2);
    back.rotation.x = -0.14;
    b.add(seat, back);
    for (const lx of [-0.76, 0.76]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.46), ironMat);
      leg.position.set(lx, 0.22, 0);
      b.add(leg);
    }
    g.add(b);
  }

  // Natural seam weeds around pond edge
  const w1 = createSeamWeeds(2.4, 774);
  w1.position.set(0, 0, 2.2);
  const w2 = createSeamWeeds(2.4, 775);
  w2.position.set(0, 0, -2.2);
  g.add(w1, w2);

  return {
    group: g,
    colliders: [
      [-1.95, -1.95, 1.95, 1.95, 1.1], // stone fountain
    ],
  };
}

