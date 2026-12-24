/* Wren's Hollow — Post Office & Town Clock (Hero Landmark Module)
 * Origin (0,0,0) = center of footprint at ground level. Front faces +Z.
 * Footprint fits inside 11m x 9m; foundation extends down to y = -1.2.
 * Causal details: terracotta brick facade, gable town clock (story anchor!),
 * red pillar mailbox, layered wooden notice board w/ curling flyers,
 * worn entrance steps, downspout, runoff streaks, moss & seam weeds. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makeStoneWallTexture,
  makeRoofTileTexture,
  makeWoodPlankTexture,
  makeMossyStoneTexture,
  createInkEdges,
  createMossBand,
  createRunoffStreak,
  createSeamWeeds,
  createDownspout,
  createRecessedWindow,
  createRecessedDoor,
} from './weathering';

function makeClockTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8f2e2';
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#332b24';
    ctx.lineWidth = 10;
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
      ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
      ctx.lineWidth = i % 3 === 0 ? 7 : 3;
      ctx.stroke();
    }
    // Hands frozen slightly oddly near 3:12 (echoes Site 9 cessation time!)
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2b241e';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + 56, 128 + 8);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + 48, 128 - 64);
    ctx.stroke();
    ctx.fillStyle = '#8b2f28';
    ctx.beginPath();
    ctx.arc(128, 128, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeNoticeBoardTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 176;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9c7d59';
    ctx.fillRect(0, 0, 256, 176);
    const flyers: Array<[number, number, number, number, string, number]> = [
      [18, 16, 68, 84, '#f3ebd4', -0.05],
      [96, 22, 62, 72, '#e8dcc0', 0.04],
      [168, 14, 72, 92, '#d8cfb8', -0.03], // faded Site 9 relocation notice tucked in corner
      [42, 86, 76, 68, '#f0e2c6', 0.06],
      [130, 88, 66, 62, '#c8d6cc', -0.04],
    ];
    for (const [x, y, w, h, col, rot] of flyers) {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#4f463c';
      for (let ly = -h / 2 + 12; ly < h / 2 - 10; ly += 10) {
        ctx.fillRect(-w / 2 + 8, ly, w - 16, 3);
      }
      // Thumbtack
      ctx.fillStyle = '#a83c32';
      ctx.beginPath();
      ctx.arc(0, -h / 2 + 6, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildPostOffice(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 606);
  const g = new THREE.Group();
  g.name = 'module:postOffice';

  const W = 10.6;
  const D = 8.4;
  const H = 6.0;
  const roofH = 2.85;

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.58) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#2b241e', opacity));
    return mesh;
  };

  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#969084', 61, 3, 1) });
  const wallMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#c98e75', 62, 3, 2) });
  const roofMat = new THREE.MeshLambertMaterial({ map: makeRoofTileTexture('#606673', 63, 4, 2) });
  const trimMat = new THREE.MeshLambertMaterial({ color: '#f4ecdc' });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#75553b', 64) });

  // Foundation to y = -1.2
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.36, 1.66, D + 0.36), plinthMat);
  plinth.position.set(0, -0.37, 0);
  addOutlined(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.46, D), wallMat);
  body.position.set(0, 0.46 + (H - 0.46) / 2, 0);
  addOutlined(body);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.28, 0.2, D + 0.28), trimMat);
  belt.position.set(0, 3.15, 0);
  addOutlined(belt);

  // Front gable roof with town clock mounted high on center
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, 0);
  shape.lineTo(W / 2, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false });
  gableGeo.translate(0, H, -D / 2);
  addOutlined(new THREE.Mesh(gableGeo, wallMat));

  const ov = 0.6;
  const run = W / 2 + ov;
  const angle = Math.atan2(roofH, W / 2);
  const len = Math.hypot(run, run * Math.tan(angle));
  for (const sg of [1, -1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, D + 1.2), roofMat);
    slope.position.set(sg * (run / 2), H + roofH - (run * Math.tan(angle)) / 2 + 0.14, 0);
    slope.rotation.z = -sg * angle;
    addOutlined(slope);
  }

  // Iconic Gable Town Clock (hands set near 3:12!)
  const clockRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.22, 20),
    new THREE.MeshLambertMaterial({ color: '#3b322b' }),
  );
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(0, H + roofH * 0.44, D / 2 + 0.08);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.86, 20),
    new THREE.MeshBasicMaterial({ map: makeClockTex() }),
  );
  clockFace.position.set(0, H + roofH * 0.44, D / 2 + 0.2);
  g.add(clockRim, clockFace);

  // Recessed main red double door + steps
  const door = createRecessedDoor(1.22, 2.2, { doorColor: '#a63e34', trim: '#f4ecdc', window: true });
  door.position.set(0, 0.46, D / 2 + 0.02);
  g.add(door);
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 1.0), plinthMat);
  step1.position.set(0, 0.11, D / 2 + 0.55);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 0.62), plinthMat);
  step2.position.set(0, 0.34, D / 2 + 0.32);
  addOutlined(step1);
  addOutlined(step2);

  // Recessed windows (front + upper)
  for (const wx of [-3.3, 3.3]) {
    const gw = createRecessedWindow(1.15, 1.35, { trim: '#f4ecdc', lit: true });
    gw.position.set(wx, 1.85, D / 2 + 0.02);
    g.add(gw);
  }
  for (const wx of [-3.0, 0, 3.0]) {
    const uw = createRecessedWindow(1.05, 1.25, { trim: '#f4ecdc', lit: r() < 0.7 });
    uw.position.set(wx, 4.55, D / 2 + 0.02);
    g.add(uw);
  }
  for (const sg of [-1, 1]) {
    for (const wz of [-2.0, 2.0]) {
      const sw = createRecessedWindow(0.95, 1.2, { trim: '#f4ecdc', lit: r() < 0.6 });
      sw.position.set(sg * (W / 2 + 0.02), 1.85, wz);
      sw.rotation.y = sg * Math.PI / 2;
      g.add(sw);
      const usw = createRecessedWindow(0.95, 1.15, { trim: '#f4ecdc', lit: r() < 0.5 });
      usw.position.set(sg * (W / 2 + 0.02), 4.55, wz);
      usw.rotation.y = sg * Math.PI / 2;
      g.add(usw);
    }
  }

  // Story prop #1: Red pillar mailbox beside steps
  const boxMat = new THREE.MeshLambertMaterial({ color: '#b53c32' });
  const pillarBox = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 1.32, 12), boxMat);
  pillarBox.position.set(-2.05, 0.66, D / 2 + 1.22);
  pillarBox.castShadow = true;
  const boxCap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), boxMat);
  boxCap.position.set(-2.05, 1.32, D / 2 + 1.22);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: '#1f1b18' }));
  slot.position.set(-2.05, 1.15, D / 2 + 1.5);
  g.add(pillarBox, boxCap, slot);

  // Story prop #2: Wooden notice board with curling layered flyers
  const nb = new THREE.Group();
  nb.position.set(3.25, 0, D / 2 + 1.2);
  nb.rotation.y = -0.22;
  for (const px of [-0.95, 0.95]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.05, 0.11), woodMat);
    p.position.set(px, 1.0, 0);
    nb.add(p);
  }
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 1.35, 0.08),
    new THREE.MeshLambertMaterial({ map: makeNoticeBoardTex() }),
  );
  board.position.set(0, 1.38, 0.02);
  addOutlined(board);
  const nbRoof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.1, 0.42), roofMat);
  nbRoof.position.set(0, 2.12, 0.04);
  nbRoof.rotation.x = 0.25;
  nb.add(nbRoof);
  g.add(nb);

  // Downspout + runoff + moss + seam weeds
  const ds = createDownspout(H, '#51575c');
  ds.position.set(-W / 2 - 0.08, 0, D / 2 + 0.08);
  g.add(ds);
  const st = createRunoffStreak(0.38, 1.4, 65);
  st.position.set(0, H - 0.05, D / 2 + 0.02);
  g.add(st);
  const nm = createMossBand(W * 0.9, 0.46, 66);
  nm.position.set(0, 0, -D / 2 - 0.19);
  nm.rotation.y = Math.PI;
  g.add(nm);
  const sw = createSeamWeeds(W * 0.8, 67);
  sw.position.set(0, 0, -D / 2 - 0.25);
  g.add(sw);

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + roofH]],
  };
}

