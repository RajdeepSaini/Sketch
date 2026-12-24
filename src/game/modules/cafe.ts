/* Wren's Hollow — The Linnet Café (Hero Landmark Module)
 * Origin (0,0,0) = center of footprint at ground level. Front faces +Z.
 * Footprint fits inside 12m x 9.5m; stone plinth extends to y = -1.2.
 * Causal details: warm blue-trim corner café, outdoor terrace with 2 mismatched
 * round tables & chairs, hanging potted ferns, striped awning w/ rain drip stain,
 * warm pendant-lit recessed front windows, chalk menu board, north moss & weeds. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makePlasterTexture,
  makeWoodPlankTexture,
  makeRoofTileTexture,
  makeMossyStoneTexture,
  makeAwningStripeTexture,
  createInkEdges,
  createMossBand,
  createRunoffStreak,
  createSeamWeeds,
  createDownspout,
  createRecessedWindow,
  createRecessedDoor,
} from './weathering';

function makeCafeSignTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f5ecd7';
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = '#3d586b';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 92);
    ctx.fillStyle = '#2d4252';
    ctx.font = 'italic bold 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('The Linnet Café', 256, 58);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makePatioSet(seed: number): THREE.Group {
  const r = rng32(seed);
  const pg = new THREE.Group();
  const iron = new THREE.MeshLambertMaterial({ color: '#3b454b' });
  const topMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#a8845c', seed + 1) });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.06, 12), topMat);
  top.position.y = 0.72;
  top.castShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.72, 6), iron);
  leg.position.y = 0.36;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 8), iron);
  base.position.y = 0.025;
  pg.add(top, leg, base);

  // Forgotten coffee cup on table
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.045, 0.1, 8),
    new THREE.MeshLambertMaterial({ color: '#f7f1e3' }),
  );
  cup.position.set(0.18, 0.8, -0.08);
  pg.add(cup);

  // 2 mismatched chairs angled naturally
  for (const sg of [-1, 1]) {
    const ch = new THREE.Group();
    ch.position.set(sg * 0.78, 0, (r() - 0.5) * 0.2);
    ch.rotation.y = sg * Math.PI * 0.5 + (r() - 0.5) * 0.45;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), topMat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.05), iron);
    back.position.set(0, 0.68, -0.18);
    ch.add(seat, back);
    for (const lx of [-0.16, 0.16]) {
      for (const lz of [-0.16, 0.16]) {
        const cl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.04), iron);
        cl.position.set(lx, 0.22, lz);
        ch.add(cl);
      }
    }
    pg.add(ch);
  }
  return pg;
}

export function buildCafe(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 505);
  const g = new THREE.Group();
  g.name = 'module:cafe';

  const W = 11.4;
  const D = 8.4;
  const H1 = 3.15;
  const H2 = 2.9;
  const H = H1 + H2;
  const roofH = 2.9;

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.55) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#2b241e', opacity));
    return mesh;
  };

  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#9c9589', 51, 3, 1) });
  const wallMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture('#e9d3c3', 52, 2, 2) });
  const roofMat = new THREE.MeshLambertMaterial({ map: makeRoofTileTexture('#6c5858', 53, 4, 2) });
  const awningMat = new THREE.MeshLambertMaterial({ map: makeAwningStripeTexture('#5c8299', '#fbf4e6', 9), side: THREE.DoubleSide });
  const trimMat = new THREE.MeshLambertMaterial({ color: '#fdf8ec' });

  // Foundation to y = -1.2
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.36, 1.66, D + 0.36), plinthMat);
  plinth.position.set(0, -0.37, 0);
  addOutlined(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.46, D), wallMat);
  body.position.set(0, 0.46 + (H - 0.46) / 2, 0);
  addOutlined(body);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.28, 0.18, D + 0.28), trimMat);
  belt.position.set(0, H1, 0);
  addOutlined(belt);

  // Front-facing gable roof (gives distinct silhouette next to Bakery!)
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, 0);
  shape.lineTo(W / 2, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false });
  gableGeo.translate(0, H, -D / 2);
  addOutlined(new THREE.Mesh(gableGeo, wallMat));

  const ov = 0.65;
  const run = W / 2 + ov;
  const angle = Math.atan2(roofH, W / 2);
  const len = Math.hypot(run, run * Math.tan(angle));
  for (const sg of [1, -1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, D + 1.3), roofMat);
    slope.position.set(sg * (run / 2), H + roofH - (run * Math.tan(angle)) / 2 + 0.14, 0);
    slope.rotation.z = -sg * angle;
    addOutlined(slope);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, D + 1.4), new THREE.MeshLambertMaterial({ color: '#4d3e3e' }));
  ridge.position.set(0, H + roofH + 0.19, 0);
  addOutlined(ridge);

  // Cozy circular attic window on front gable
  const atticWin = createRecessedWindow(0.92, 0.92, { trim: '#fdf8ec', lit: true, mullions: true });
  atticWin.position.set(0, H + roofH * 0.4, D / 2 + 0.02);
  g.add(atticWin);

  // Recessed front door & big warm café windows
  const door = createRecessedDoor(1.12, 2.15, { doorColor: '#4e7188', trim: '#fdf8ec', window: true });
  door.position.set(-3.4, 0.46, D / 2 + 0.02);
  g.add(door);

  const bigWin = createRecessedWindow(4.8, 1.7, { trim: '#fdf8ec', lit: true, mullions: true });
  bigWin.position.set(1.5, 1.8, D / 2 + 0.02);
  g.add(bigWin);

  const step = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.24, 0.78), plinthMat);
  step.position.set(-3.4, 0.12, D / 2 + 0.42);
  addOutlined(step);

  // Striped blue awning + rain drip stain below edge
  const awning = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.06, 1.75), awningMat);
  awning.position.set(0.1, 2.98, D / 2 + 0.82);
  awning.rotation.x = 0.34;
  addOutlined(awning, 45, 0.45);
  const valance = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.2, 0.04), awningMat);
  valance.position.set(0.1, 2.6, D / 2 + 1.62);
  g.add(valance);
  const drip = createRunoffStreak(0.45, 1.3, 55);
  drip.position.set(-4.5, 2.85, D / 2 + 0.02);
  g.add(drip);

  // Hanging potted ferns under awning corners
  for (const fx of [-4.2, 4.4]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.22, 8), new THREE.MeshLambertMaterial({ color: '#b56e4d' }));
    pot.position.set(fx, 2.25, D / 2 + 1.45);
    const fern = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshLambertMaterial({ color: '#5c844a' }));
    fern.position.set(fx, 2.42, D / 2 + 1.45);
    g.add(pot, fern);
  }

  // Sign board
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.86, 0.12),
    new THREE.MeshLambertMaterial({ map: makeCafeSignTex() }),
  );
  sign.position.set(0.6, 3.62, D / 2 + 0.16);
  sign.rotation.z = 0.014;
  addOutlined(sign);

  // Upper floor windows w/ shutters
  for (const wx of [-3.2, 0, 3.2]) {
    const uw = createRecessedWindow(1.05, 1.25, { trim: '#fdf8ec', lit: r() < 0.8, shutters: '#5c8299' });
    uw.position.set(wx, 4.55, D / 2 + 0.02);
    g.add(uw);
  }
  for (const sg of [-1, 1]) {
    for (const wz of [-2.1, 2.0]) {
      const sw = createRecessedWindow(0.95, 1.2, { trim: '#fdf8ec', lit: r() < 0.6 });
      sw.position.set(sg * (W / 2 + 0.02), 1.85, wz);
      sw.rotation.y = sg * Math.PI / 2;
      g.add(sw);
      const usw = createRecessedWindow(0.95, 1.15, { trim: '#fdf8ec', lit: r() < 0.55 });
      usw.position.set(sg * (W / 2 + 0.02), 4.55, wz);
      usw.rotation.y = sg * Math.PI / 2;
      g.add(usw);
    }
  }

  // Outdoor stone patio + 2 lived-in café tables & chairs
  const patio = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.12, 2.6), plinthMat);
  patio.position.set(1.6, 0.06, D / 2 + 1.6);
  patio.receiveShadow = true;
  g.add(patio);
  const t1 = makePatioSet(60);
  t1.position.set(-0.2, 0.12, D / 2 + 1.85);
  const t2 = makePatioSet(70);
  t2.position.set(3.2, 0.12, D / 2 + 1.85);
  g.add(t1, t2);

  // Downspout + causal moss & weeds on shaded sides
  const ds = createDownspout(H, '#4e595e');
  ds.position.set(W / 2 + 0.08, 0, D / 2 + 0.08);
  g.add(ds);
  const northMoss = createMossBand(W * 0.9, 0.48, 56);
  northMoss.position.set(0, 0, -D / 2 - 0.19);
  northMoss.rotation.y = Math.PI;
  g.add(northMoss);
  const seamWeeds = createSeamWeeds(W * 0.8, 57);
  seamWeeds.position.set(0, 0, -D / 2 - 0.24);
  g.add(seamWeeds);

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + roofH]],
  };
}

