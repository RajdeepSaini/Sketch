/* Wren's Hollow — Greengrocer (Hero Landmark Module)
 * Origin (0,0,0) = center of footprint at ground level. Front faces +Z.
 * Footprint fits inside 10m x 9m; foundation extends down to y = -1.2.
 * Causal details: sage plaster walls, slanted wooden produce bins filled with
 * apples/oranges/greens, weathered green awning w/ drip streak, coiled garden
 * hose & dark wet patch beside hose bib, leaning broom, moss & seam weeds. */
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

function makeGrocerSignTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 104;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#476d50';
    ctx.fillRect(0, 0, 512, 104);
    ctx.strokeStyle = '#f2ead4';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 84);
    ctx.fillStyle = '#f7f1de';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Greengrocer', 256, 54);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildGreengrocer(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 751);
  const g = new THREE.Group();
  g.name = 'module:greengrocer';

  const W = 9.6;
  const D = 8.4;
  const H = 5.95;
  const roofH = 2.45;

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.56) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#2b241e', opacity));
    return mesh;
  };

  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#969184', 752, 3, 1) });
  const wallMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture('#dce3c6', 753, 2, 2) });
  const roofMat = new THREE.MeshLambertMaterial({ map: makeRoofTileTexture('#aa7653', 754, 4, 2) });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#9e7a52', 755) });
  const awningMat = new THREE.MeshLambertMaterial({ map: makeAwningStripeTexture('#689464', '#f8f2e2', 8), side: THREE.DoubleSide });
  const trimMat = new THREE.MeshLambertMaterial({ color: '#f7f1e3' });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.34, 1.66, D + 0.34), plinthMat);
  plinth.position.set(0, -0.37, 0);
  addOutlined(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.46, D), wallMat);
  body.position.set(0, 0.46 + (H - 0.46) / 2, 0);
  addOutlined(body);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, 0.16, D + 0.24), trimMat);
  belt.position.set(0, 3.15, 0);
  addOutlined(belt);

  // Side-gable roof
  const shape = new THREE.Shape();
  shape.moveTo(-D / 2, 0);
  shape.lineTo(D / 2, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  gableGeo.translate(-W / 2, H, 0);
  addOutlined(new THREE.Mesh(gableGeo, wallMat));

  const ov = 0.6;
  const run = D / 2 + ov;
  const angle = Math.atan2(roofH, D / 2);
  const len = Math.hypot(run, run * Math.tan(angle));
  for (const sg of [1, -1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.2, len), roofMat);
    slope.position.set(0, H + roofH - (run * Math.tan(angle)) / 2 + 0.14, sg * (run / 2));
    slope.rotation.x = sg * angle;
    addOutlined(slope);
  }

  // Front recessed door & display window
  const door = createRecessedDoor(1.08, 2.15, { doorColor: '#486e52', trim: '#f7f1e3', window: true });
  door.position.set(-2.9, 0.46, D / 2 + 0.02);
  g.add(door);

  const win = createRecessedWindow(4.0, 1.65, { trim: '#f7f1e3', lit: true, mullions: true });
  win.position.set(1.3, 1.8, D / 2 + 0.02);
  g.add(win);

  const step = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.24, 0.72), plinthMat);
  step.position.set(-2.9, 0.12, D / 2 + 0.38);
  addOutlined(step);

  // Weathered green awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.06, 1.6), awningMat);
  awning.position.set(0.15, 2.94, D / 2 + 0.75);
  awning.rotation.x = 0.34;
  addOutlined(awning, 45, 0.45);
  const valance = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.2, 0.04), awningMat);
  valance.position.set(0.15, 2.58, D / 2 + 1.5);
  g.add(valance);

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.78, 0.12),
    new THREE.MeshLambertMaterial({ map: makeGrocerSignTex() }),
  );
  sign.position.set(0.4, 3.6, D / 2 + 0.16);
  sign.rotation.z = 0.015;
  addOutlined(sign);

  // Upper floor windows
  for (const wx of [-2.5, 0.4, 3.0]) {
    const uw = createRecessedWindow(1.0, 1.2, { trim: '#f7f1e3', lit: r() < 0.7 });
    uw.position.set(wx, 4.5, D / 2 + 0.02);
    g.add(uw);
  }
  for (const sg of [-1, 1]) {
    for (const wz of [-1.9, 1.9]) {
      const sw = createRecessedWindow(0.92, 1.15, { trim: '#f7f1e3', lit: r() < 0.5 });
      sw.position.set(sg * (W / 2 + 0.02), 1.85, wz);
      sw.rotation.y = sg * Math.PI / 2;
      g.add(sw);
      const usw = createRecessedWindow(0.9, 1.1, { trim: '#f7f1e3', lit: r() < 0.5 });
      usw.position.set(sg * (W / 2 + 0.02), 4.5, wz);
      usw.rotation.y = sg * Math.PI / 2;
      g.add(usw);
    }
  }

  // Story prop: Slanted wooden produce bins brimming with colorful fruit & greens
  const produceColors = ['#c94c42', '#e09142', '#6fa152', '#e6c858'];
  for (let b = 0; b < 3; b++) {
    const bx = -0.2 + b * 1.45;
    const bin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.62, 0.85), woodMat);
    bin.position.set(bx, 0.34, D / 2 + 0.88);
    bin.rotation.x = 0.2;
    addOutlined(bin);
    const col = produceColors[b % produceColors.length];
    const pMat = new THREE.MeshLambertMaterial({ color: col });
    for (let k = 0; k < 6; k++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), pMat);
      f.position.set(bx - 0.36 + (k % 3) * 0.36, 0.66 - Math.floor(k / 3) * 0.08, D / 2 + 0.74 + Math.floor(k / 3) * 0.3);
      g.add(f);
    }
  }

  // Coiled hose + causal wet dark puddle right beside hose bib
  const hose = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.04, 6, 14),
    new THREE.MeshLambertMaterial({ color: '#457557' }),
  );
  hose.rotation.x = Math.PI / 2;
  hose.position.set(4.15, 0.05, D / 2 + 0.62);
  g.add(hose);
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 12),
    new THREE.MeshBasicMaterial({ color: '#4f5d5e', transparent: true, opacity: 0.45 }),
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(4.15, 0.015, D / 2 + 1.05);
  g.add(puddle);

  const ds = createDownspout(H, '#515a56');
  ds.position.set(-W / 2 - 0.08, 0, D / 2 + 0.08);
  g.add(ds);
  const st = createRunoffStreak(0.38, 1.35, 756);
  st.position.set(4.2, 2.85, D / 2 + 0.02);
  g.add(st);
  const nm = createMossBand(W * 0.9, 0.48, 757);
  nm.position.set(0, 0, -D / 2 - 0.19);
  nm.rotation.y = Math.PI;
  g.add(nm);
  const sw = createSeamWeeds(W * 0.8, 758);
  sw.position.set(0, 0, -D / 2 - 0.24);
  g.add(sw);

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + roofH]],
  };
}

