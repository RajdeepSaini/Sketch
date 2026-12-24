/* Wren's Hollow — Handcrafted Residential House Variants (Zero Generic Boxes!)
 * Replaces the 4 flat placeholder houses (houseA, houseB, houseC, houseD) with
 * distinct Ghibli silhouettes: recessed windows w/ shutters & flower boxes,
 * porches, balconies, downspouts, brick chimneys w/ soot, AC drip patches,
 * low garden walls, potted plants, north-side moss & seam weeds. */
import * as THREE from 'three';
import {
  type ModuleResult,
  rng32,
  makePlasterTexture,
  makeWoodPlankTexture,
  makeRoofTileTexture,
  makeMossyStoneTexture,
  makeStoneWallTexture,
  createInkEdges,
  createMossBand,
  createRunoffStreak,
  createSeamWeeds,
  createDownspout,
  createRecessedWindow,
  createRecessedDoor,
} from './weathering';

export interface HouseStyle {
  seed: number;
  w: number;
  d: number;
  floors: 1 | 2;
  roof: 'gable' | 'hip' | 'gableFront';
  roofH: number;
  wallHex: string;
  roofHex: string;
  doorHex: string;
  shutterHex: string;
  porch?: boolean;
  timber?: boolean;
  balcony?: boolean;
  flowers?: boolean;
}

export function buildResidentialHouse(s: HouseStyle): ModuleResult {
  const r = rng32(s.seed);
  const g = new THREE.Group();
  g.name = `module:house:${s.seed}`;

  const W = s.w;
  const D = s.d;
  const H = s.floors === 2 ? 5.65 : 3.2;
  const roofH = s.roofH;

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.54) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#2b241e', opacity));
    return mesh;
  };

  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#9d9689', s.seed + 1, 3, 1) });
  const wallMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture(s.wallHex, s.seed + 2, 2, s.floors) });
  const roofMat = new THREE.MeshLambertMaterial({ map: makeRoofTileTexture(s.roofHex, s.seed + 3, 4, 2) });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#7b5b41', s.seed + 4) });
  const stoneWallMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#b3ab9c', s.seed + 5, 2, 1) });
  const trimMat = new THREE.MeshLambertMaterial({ color: '#f8f2e4' });

  // Stone plinth extending down to y = -1.2
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.34, 1.66, D + 0.34), plinthMat);
  plinth.position.set(0, -0.37, 0);
  addOutlined(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.46, D), wallMat);
  body.position.set(0, 0.46 + (H - 0.46) / 2, 0);
  addOutlined(body);

  if (s.floors === 2) {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, 0.16, D + 0.24), trimMat);
    belt.position.set(0, 3.05, 0);
    addOutlined(belt);
  }

  // Distinct roof silhouette
  if (s.roof === 'gable') {
    const sh = new THREE.Shape();
    sh.moveTo(-D / 2, 0); sh.lineTo(D / 2, 0); sh.lineTo(0, roofH); sh.closePath();
    const gg = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false });
    gg.rotateY(Math.PI / 2); gg.translate(-W / 2, H, 0);
    addOutlined(new THREE.Mesh(gg, wallMat));
    const ov = 0.62, run = D / 2 + ov, ang = Math.atan2(roofH, D / 2);
    const len = Math.hypot(run, run * Math.tan(ang));
    for (const sg of [1, -1]) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(W + 1.24, 0.19, len), roofMat);
      sl.position.set(0, H + roofH - (run * Math.tan(ang)) / 2 + 0.13, sg * (run / 2));
      sl.rotation.x = sg * ang;
      addOutlined(sl);
    }
  } else if (s.roof === 'gableFront') {
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(0, roofH); sh.closePath();
    const gg = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false });
    gg.translate(0, H, -D / 2);
    addOutlined(new THREE.Mesh(gg, wallMat));
    const ov = 0.6, run = W / 2 + ov, ang = Math.atan2(roofH, W / 2);
    const len = Math.hypot(run, run * Math.tan(ang));
    for (const sg of [1, -1]) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(len, 0.19, D + 1.2), roofMat);
      sl.position.set(sg * (run / 2), H + roofH - (run * Math.tan(ang)) / 2 + 0.13, 0);
      sl.rotation.z = -sg * ang;
      addOutlined(sl);
    }
  } else {
    const hipGeo = new THREE.CylinderGeometry(1.5, Math.max(W, D) * 0.68, roofH, 4, 1);
    hipGeo.rotateY(Math.PI / 4);
    hipGeo.scale(1.18, 1, (D / W) * 1.18);
    const roof = new THREE.Mesh(hipGeo, roofMat);
    roof.position.set(0, H + roofH / 2, 0);
    addOutlined(roof, 24, 0.56);
  }

  // Timber frame accents
  if (s.timber && s.floors === 2) {
    for (const tx of [-W / 2, -W * 0.18, W * 0.18, W / 2]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, H - 3.15, 0.1), woodMat);
      b.position.set(tx, 3.12 + (H - 3.15) / 2, D / 2 + 0.04);
      g.add(b);
    }
  }

  // Brick chimney w/ soot streak
  const cx = W * 0.3;
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.9, 0.76), new THREE.MeshLambertMaterial({ color: '#9c6e5b' }));
  ch.position.set(cx, H + roofH * 0.55 + 0.55, -D * 0.22);
  addOutlined(ch);
  const soot = createRunoffStreak(0.42, 0.95, s.seed + 10);
  soot.position.set(cx, H + roofH * 0.55 + 1.4, -D * 0.22 + 0.39);
  g.add(soot);

  // Recessed front door & steps
  const door = createRecessedDoor(1.06, 2.12, { doorColor: s.doorHex, trim: '#f8f2e4', window: true });
  door.position.set(0, 0.46, D / 2 + 0.02);
  g.add(door);
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.24, 0.75), plinthMat);
  step.position.set(0, 0.12, D / 2 + 0.4);
  addOutlined(step);

  // Optional cozy front porch
  if (s.porch) {
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.28, 0.14), trimMat);
      post.position.set(sx * 1.05, 1.56, D / 2 + 0.88);
      g.add(post);
    }
    const pRoof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.3), roofMat);
    pRoof.position.set(0, 2.75, D / 2 + 0.58);
    pRoof.rotation.x = 0.28;
    addOutlined(pRoof);
  }

  // Ground windows + shutters + optional flower boxes
  for (const sg of [-1, 1]) {
    const wx = sg * (W * 0.3);
    const gw = createRecessedWindow(1.05, 1.25, { trim: '#f8f2e4', lit: r() < 0.72, shutters: s.shutterHex });
    gw.position.set(wx, 1.85, D / 2 + 0.02);
    g.add(gw);
    if (s.flowers) {
      const fbox = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.2, 0.26), woodMat);
      fbox.position.set(wx, 1.04, D / 2 + 0.2);
      g.add(fbox);
      for (let k = 0; k < 4; k++) {
        const fl = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.1, 0),
          new THREE.MeshLambertMaterial({ color: ['#e08496', '#f2cf68', '#6e9960', '#f6efe2'][(k + s.seed) % 4] }),
        );
        fl.position.set(wx - 0.36 + k * 0.24, 1.22, D / 2 + 0.2);
        g.add(fl);
      }
    }
  }

  // Upper floor windows + optional wooden balcony
  if (s.floors === 2) {
    for (const wx of [-W * 0.28, W * 0.28]) {
      const uw = createRecessedWindow(1.0, 1.18, { trim: '#f8f2e4', lit: r() < 0.65, shutters: s.shutterHex });
      uw.position.set(wx, 4.3, D / 2 + 0.02);
      g.add(uw);
    }
    if (s.balcony) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.95), woodMat);
      deck.position.set(0, 3.12, D / 2 + 0.48);
      addOutlined(deck);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.07, 0.07), new THREE.MeshLambertMaterial({ color: '#45423e' }));
      rail.position.set(0, 3.92, D / 2 + 0.92);
      g.add(rail);
    }
  }

  // Side windows
  for (const sg of [-1, 1]) {
    const sw = createRecessedWindow(0.95, 1.15, { trim: '#f8f2e4', lit: r() < 0.45 });
    sw.position.set(sg * (W / 2 + 0.02), 1.85, 0);
    sw.rotation.y = sg * Math.PI / 2;
    g.add(sw);
  }

  // Low stone garden wall wing + causal downspout, moss, seam weeds & AC drip
  const lowWall = new THREE.Mesh(new THREE.BoxGeometry(W * 0.36, 0.72, 0.34), stoneWallMat);
  lowWall.position.set(-W * 0.32, 0.32, D / 2 + 1.55);
  addOutlined(lowWall);

  const ac = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.78), trimMat);
  ac.position.set(W / 2 + 0.24, 0.8, -D * 0.22);
  addOutlined(ac);
  const acMoss = createMossBand(0.95, 0.3, s.seed + 11);
  acMoss.position.set(W / 2 + 0.18, 0, -D * 0.22);
  acMoss.rotation.y = Math.PI / 2;
  g.add(acMoss);

  const ds = createDownspout(H, '#515858');
  ds.position.set(-W / 2 - 0.08, 0, D / 2 + 0.08);
  g.add(ds);

  const nm = createMossBand(W * 0.9, 0.46, s.seed + 12);
  nm.position.set(0, 0, -D / 2 - 0.19);
  nm.rotation.y = Math.PI;
  g.add(nm);

  const nw = createSeamWeeds(W * 0.8, s.seed + 13);
  nw.position.set(0, 0, -D / 2 - 0.25);
  g.add(nw);

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + roofH]],
  };
}

