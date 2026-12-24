/* Wren's Hollow — Thimble & Thread Convenience/General Store (Hero Module)
 * Origin (0,0,0) = center of footprint at ground level. Front faces +Z.
 * Footprint fits inside 11m x 9m; foundation extends to y = -1.2.
 * Causal details: hip roof w/ chimney, mustard-striped awning w/ runoff stain,
 * stacked delivery crates, damp welcome mat, recessed shopfront windows,
 * warm interior glow, downspout, shaded plinth moss & curb weeds. */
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

function makeShopSignTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 104;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#385463';
    ctx.fillRect(0, 0, 512, 104);
    ctx.strokeStyle = '#efe5cf';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 84);
    ctx.fillStyle = '#f8f0dc';
    ctx.font = 'italic bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Thimble & Thread', 256, 54);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildCornershop(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 731);
  const g = new THREE.Group();
  g.name = 'module:cornershop';

  const W = 10.6;
  const D = 8.4;
  const H = 5.95;
  const roofH = 2.35;

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.56) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#2b241e', opacity));
    return mesh;
  };

  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#969086', 732, 3, 1) });
  const wallMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture('#e2c9cb', 733, 2, 2) });
  const roofMat = new THREE.MeshLambertMaterial({ map: makeRoofTileTexture('#6a6462', 734, 4, 2) });
  const awningMat = new THREE.MeshLambertMaterial({ map: makeAwningStripeTexture('#c2984e', '#fbf4e6', 8), side: THREE.DoubleSide });
  const crateMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#9c7752', 735) });
  const trimMat = new THREE.MeshLambertMaterial({ color: '#f7f1e3' });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.36, 1.66, D + 0.36), plinthMat);
  plinth.position.set(0, -0.37, 0);
  addOutlined(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.46, D), wallMat);
  body.position.set(0, 0.46 + (H - 0.46) / 2, 0);
  addOutlined(body);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, 0.16, D + 0.24), trimMat);
  belt.position.set(0, 3.15, 0);
  addOutlined(belt);

  const hipGeo = new THREE.CylinderGeometry(2.0, 6.4, roofH, 4, 1);
  hipGeo.rotateY(Math.PI / 4);
  hipGeo.scale(1.24, 1, 0.99);
  const roof = new THREE.Mesh(hipGeo, roofMat);
  roof.position.set(0, H + roofH / 2, 0);
  addOutlined(roof, 24, 0.58);

  // Small chimney
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.85, 0.76), new THREE.MeshLambertMaterial({ color: '#9c7868' }));
  ch.position.set(3.2, H + 1.5, -1.8);
  addOutlined(ch);

  // Front recessed door & large corner shopfront window
  const door = createRecessedDoor(1.12, 2.15, { doorColor: '#3b5c6e', trim: '#f7f1e3', window: true });
  door.position.set(-3.2, 0.46, D / 2 + 0.02);
  g.add(door);

  const win = createRecessedWindow(4.6, 1.75, { trim: '#f7f1e3', lit: true, mullions: true });
  win.position.set(1.5, 1.8, D / 2 + 0.02);
  g.add(win);

  const step = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.72), plinthMat);
  step.position.set(-3.2, 0.12, D / 2 + 0.38);
  addOutlined(step);

  // Mustard striped awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.06, 1.55), awningMat);
  awning.position.set(0.2, 2.94, D / 2 + 0.72);
  awning.rotation.x = 0.34;
  addOutlined(awning, 45, 0.45);
  const valance = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.2, 0.04), awningMat);
  valance.position.set(0.2, 2.6, D / 2 + 1.44);
  g.add(valance);

  // Sign board
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.8, 0.12),
    new THREE.MeshLambertMaterial({ map: makeShopSignTex() }),
  );
  sign.position.set(0.45, 3.6, D / 2 + 0.16);
  sign.rotation.z = -0.012;
  addOutlined(sign);

  // Upper floor windows
  for (const wx of [-3.0, 0, 3.0]) {
    const uw = createRecessedWindow(1.02, 1.22, { trim: '#f7f1e3', lit: r() < 0.75 });
    uw.position.set(wx, 4.5, D / 2 + 0.02);
    g.add(uw);
  }

  // Side recessed windows (prevents bare blank side walls along High Street!)
  for (const sg of [-1, 1]) {
    for (const wz of [-1.9, 1.9]) {
      const gw = createRecessedWindow(0.95, 1.18, { trim: '#f7f1e3', lit: r() < 0.55 });
      gw.position.set(sg * (W / 2 + 0.02), 1.85, wz);
      gw.rotation.y = sg * Math.PI / 2;
      g.add(gw);
      const uw = createRecessedWindow(0.9, 1.12, { trim: '#f7f1e3', lit: r() < 0.55 });
      uw.position.set(sg * (W / 2 + 0.02), 4.5, wz);
      uw.rotation.y = sg * Math.PI / 2;
      g.add(uw);
    }
  }

  // Stacked delivery crates + damp doormat
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.48), crateMat);
    c.position.set(4.15 - (i === 2 ? 0.12 : 0), 0.21 + (i === 2 ? 0.42 : 0), D / 2 + 0.6 + (i === 1 ? 0.56 : 0));
    c.rotation.y = (r() - 0.5) * 0.24;
    addOutlined(c);
  }
  const mat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.52), new THREE.MeshLambertMaterial({ color: '#6b533b' }));
  mat.position.set(-3.2, 0.015, D / 2 + 1.05);
  g.add(mat);

  // Downspout, runoff streak, shaded moss & weeds
  const ds = createDownspout(H, '#4f5557');
  ds.position.set(W / 2 + 0.08, 0, D / 2 + 0.08);
  g.add(ds);
  const st = createRunoffStreak(0.42, 1.4, 736);
  st.position.set(-4.35, 2.85, D / 2 + 0.02);
  g.add(st);
  const nm = createMossBand(W * 0.88, 0.48, 737);
  nm.position.set(0, 0, -D / 2 - 0.19);
  nm.rotation.y = Math.PI;
  g.add(nm);
  const sw = createSeamWeeds(W * 0.8, 738);
  sw.position.set(0, 0, -D / 2 - 0.25);
  g.add(sw);

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + roofH]],
  };
}

