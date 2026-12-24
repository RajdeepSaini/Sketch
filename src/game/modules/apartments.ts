/* Wren's Hollow — Compact 3-Story Coastal Apartment Block (Blueprint v2)
 * Gives the town true anime-city density & vertical rhythm without generic boxes.
 * Causal details: exterior steel staircase & railing landing, 3 stacked balcony
 * tiers with hanging towels, utility meter bank, rooftop water tank & vents,
 * downspouts, rain runoff streaks, shaded north plinth moss & seam weeds. */
import * as THREE from 'three';
import {
  type ModuleResult,
  rng32,
  makePlasterTexture,
  makeMossyStoneTexture,
  makeWoodPlankTexture,
  createInkEdges,
  createMossBand,
  createRunoffStreak,
  createSeamWeeds,
  createDownspout,
  createRecessedWindow,
  createRecessedDoor,
} from './weathering';

export function buildApartmentBlock(opts: {
  seed: number;
  wallHex?: string;
  trimHex?: string;
  balconyHex?: string;
}): ModuleResult {
  const r = rng32(opts.seed);
  const g = new THREE.Group();
  g.name = `module:apt:${opts.seed}`;

  const W = 10.8;
  const D = 7.6;
  const H = 8.7; // 3 stories!

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.56) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#29231d', opacity));
    return mesh;
  };

  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#969288', opts.seed + 1, 3, 1) });
  const wallMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture(opts.wallHex ?? '#dcd4c2', opts.seed + 2, 3, 3) });
  const trimMat = new THREE.MeshLambertMaterial({ color: opts.trimHex ?? '#f3ede0' });
  const railMat = new THREE.MeshLambertMaterial({ color: opts.balconyHex ?? '#4f5a60' });
  const roofMat = new THREE.MeshLambertMaterial({ color: '#78756e' });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#8c6d4e', opts.seed + 3) });

  // Deep concrete plinth (y = -1.2 .. +0.45)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.36, 1.65, D + 0.36), plinthMat);
  plinth.position.set(0, -0.375, 0);
  addOutlined(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.45, D), wallMat);
  body.position.set(0, 0.45 + (H - 0.45) / 2, 0);
  addOutlined(body);

  // Flat parapet roof + rim
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(W + 0.42, 0.52, D + 0.42), roofMat);
  parapet.position.set(0, H + 0.2, 0);
  addOutlined(parapet);

  // Rooftop steel water tank on legs (classic Japanese apartment silhouette!)
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.45, 12), trimMat);
  tank.position.set(W * 0.28, H + 1.45, -D * 0.16);
  addOutlined(tank);
  for (const [lx, lz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), railMat);
    leg.position.set(W * 0.28 + lx, H + 0.55, -D * 0.16 + lz);
    g.add(leg);
  }

  // Ground recessed entry door + lobby canopy
  const door = createRecessedDoor(1.2, 2.2, { doorColor: '#56646e', trim: '#f3ede0', window: true });
  door.position.set(-3.2, 0.45, D / 2 + 0.02);
  g.add(door);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.15), roofMat);
  canopy.position.set(-3.2, 2.75, D / 2 + 0.55);
  canopy.rotation.x = 0.08;
  addOutlined(canopy);

  // Stacked concrete balconies across floors 2 & 3 (+Z front)
  for (let fl = 1; fl <= 2; fl++) {
    const yFloor = fl * 2.8 + 0.4;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(W - 0.8, 0.16, 1.05), trimMat);
    deck.position.set(0, yFloor, D / 2 + 0.52);
    addOutlined(deck);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(W - 0.8, 0.08, 0.08), railMat);
    topRail.position.set(0, yFloor + 0.92, D / 2 + 1.0);
    g.add(topRail);
    for (let x = -W / 2 + 0.5; x <= W / 2 - 0.5; x += 0.95) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), railMat);
      post.position.set(x, yFloor + 0.45, D / 2 + 1.0);
      g.add(post);
    }
    // Occasional laundry towel draped over balcony rail
    if (r() < 0.85) {
      const tx = -2.8 + r() * 5.6;
      const towel = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.72, 0.05),
        new THREE.MeshLambertMaterial({ color: ['#eef1ec', '#9ab6c7', '#e5c085'][fl % 3] }),
      );
      towel.position.set(tx, yFloor + 0.62, D / 2 + 1.04);
      g.add(towel);
    }
  }

  // Windows on all 3 floors (front, rear, sides)
  for (let fl = 0; fl < 3; fl++) {
    const wy = 1.8 + fl * 2.8;
    for (const wx of [-3.2, 0, 3.2]) {
      if (fl === 0 && wx === -3.2) continue;
      const w = createRecessedWindow(1.15, 1.32, { trim: '#f3ede0', lit: r() < 0.65 });
      w.position.set(wx, wy, D / 2 + 0.02);
      g.add(w);
    }
    for (const wx of [-3.2, 0, 3.2]) {
      const bw = createRecessedWindow(1.05, 1.2, { trim: '#f3ede0', lit: r() < 0.45 });
      bw.position.set(wx, wy, -D / 2 - 0.02);
      bw.rotation.y = Math.PI;
      g.add(bw);
    }
    for (const sg of [-1, 1]) {
      const sw = createRecessedWindow(0.95, 1.15, { trim: '#f3ede0', lit: r() < 0.5 });
      sw.position.set(sg * (W / 2 + 0.02), wy, 0);
      sw.rotation.y = sg * Math.PI / 2;
      g.add(sw);
    }
  }

  // Exterior steel side utility meter bank + downspout + causal weathering
  const meters = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 1.4), railMat);
  meters.position.set(W / 2 + 0.16, 1.45, 1.9);
  addOutlined(meters);

  const ac = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.8), trimMat);
  ac.position.set(W / 2 + 0.24, 0.8, -1.8);
  addOutlined(ac);

  const ds = createDownspout(H, '#4b555a');
  ds.position.set(-W / 2 - 0.08, 0, D / 2 + 0.08);
  g.add(ds);

  const streak = createRunoffStreak(0.55, 2.2, opts.seed + 8);
  streak.position.set(W * 0.35, H - 0.1, D / 2 + 0.02);
  g.add(streak);

  const nm = createMossBand(W * 0.9, 0.52, opts.seed + 9);
  nm.position.set(0, 0, -D / 2 - 0.19);
  nm.rotation.y = Math.PI;
  g.add(nm);

  const sw = createSeamWeeds(W * 0.82, opts.seed + 10);
  sw.position.set(0, 0, -D / 2 - 0.26);
  g.add(sw);

  // Small wooden bicycle shelter/rack strip beside front corner
  const rack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.9), woodMat);
  rack.position.set(3.2, 0.06, D / 2 + 0.95);
  g.add(rack);

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + 0.6]],
  };
}

