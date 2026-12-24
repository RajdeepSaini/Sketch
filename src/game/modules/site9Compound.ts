/* Wren's Hollow — Site 9 Wing C Concrete Research Compound
 * Sits directly BEHIND the Site 9 Gate on the eastern forest plateau.
 * Causal details: weathered brutalist concrete walls, dark recessed barred
 * windows, rusted steel roof dish & vents pointing skyward, heavy steel
 * entry door cracked slightly ajar, leaking downspout runoff stains,
 * peeling "WING C" stencil sign, creeping moss & overgrown concrete seams. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makeMossyStoneTexture,
  makeStoneWallTexture,
  createInkEdges,
  createMossBand,
  createRunoffStreak,
  createSeamWeeds,
  createDownspout,
  createRecessedWindow,
} from './weathering';

function makeWingCTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9b9b94';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#3b3834';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#2d2825';
    ctx.font = 'bold 54px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SITE 9 — WING C', 256, 66);
    // Rain stain & peeling rust corners
    ctx.fillStyle = 'rgba(72,62,48,0.35)';
    ctx.fillRect(42, 0, 26, 90);
    ctx.fillRect(410, 0, 38, 115);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildSite9Compound(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 990);
  const g = new THREE.Group();
  g.name = 'module:site9Compound';

  const concMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#94958e', 991, 4, 2) });
  const darkConcMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#7a7b75', 992, 4, 1) });
  const rustMat = new THREE.MeshLambertMaterial({ color: '#58493f' });
  const doorMat = new THREE.MeshLambertMaterial({ color: '#42494d' });

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.62) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#1d1b18', opacity));
    return mesh;
  };

  // Main brutalist concrete Wing C bunker (front faces +Z local -> rotated -PI/2 faces -X toward gate!)
  const W = 18;
  const D = 10.5;
  const H = 6.2;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 1.8, D + 0.5), darkConcMat);
  plinth.position.set(0, -0.45, 0);
  addOutlined(plinth);

  const main = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), concMat);
  main.position.set(0, 0.45 + H / 2, 0);
  addOutlined(main);

  // Overhanging concrete parapet roof rim
  const rim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.7, 0.55, D + 0.7), darkConcMat);
  rim.position.set(0, H + 0.7, 0);
  addOutlined(rim);

  // Recessed dark steel double entry doors (left leaf slightly cracked ajar!)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.25, 2.2), darkConcMat);
  canopy.position.set(0, 3.35, D / 2 + 1.0);
  addOutlined(canopy);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.0, 0.22), rustMat);
    post.position.set(sx * 2.15, 1.78, D / 2 + 1.85);
    g.add(post);
  }
  const dLeft = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.45, 0.12), doorMat);
  dLeft.position.set(-0.62, 1.65, D / 2 + 0.14);
  dLeft.rotation.y = 0.24; // cracked slightly ajar into darkness!
  const dRight = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.45, 0.12), doorMat);
  dRight.position.set(0.62, 1.65, D / 2 + 0.02);
  const gapDark = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 2.42, 0.08),
    new THREE.MeshBasicMaterial({ color: '#0e1114' }),
  );
  gapDark.position.set(-0.9, 1.65, D / 2 - 0.01);
  g.add(dLeft, dRight, gapDark);

  // Faded "SITE 9 — WING C" stencil placard above canopy
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.35, 0.12),
    new THREE.MeshLambertMaterial({ map: makeWingCTex() }),
  );
  sign.position.set(0, 4.68, D / 2 + 0.12);
  sign.rotation.z = -0.015;
  addOutlined(sign);

  // Dark narrow barred concrete observation windows
  for (const wx of [-6.4, -3.8, 3.8, 6.4]) {
    const wLow = createRecessedWindow(1.55, 1.0, { trim: '#4b4e4c', glass: '#1d2429', lit: false });
    wLow.position.set(wx, 2.2, D / 2 + 0.02);
    g.add(wLow);
    const wHigh = createRecessedWindow(1.55, 0.9, { trim: '#4b4e4c', glass: '#1d2429', lit: false });
    wHigh.position.set(wx, 4.85, D / 2 + 0.02);
    g.add(wHigh);
  }

  // Rooftop HVAC box + tilted rusted receiver antenna dish (foreshadows tuning mechanic!)
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.6, 2.6), darkConcMat);
  hvac.position.set(-4.8, H + 1.75, -1.2);
  addOutlined(hvac);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 4.8, 8), rustMat);
  mast.position.set(4.5, H + 3.2, -0.5);
  addOutlined(mast);
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 0.35, 0.72, 14),
    new THREE.MeshLambertMaterial({ color: '#b5b4ac', side: THREE.DoubleSide }),
  );
  dish.position.set(4.5, H + 5.3, 0.2);
  dish.rotation.x = 0.72;
  dish.rotation.z = -0.18;
  addOutlined(dish);

  // Subtle single dim red warning beacon atop antenna mast
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshLambertMaterial({ color: '#d4483c', emissive: '#b82e24', emissiveIntensity: 0.9 }),
  );
  beacon.position.set(4.5, H + 5.85, -0.5);
  g.add(beacon);

  // Heavy rain runoff streaks, downspouts, creeping wall moss & concrete seam weeds
  for (const sx of [-7.5, -2.6, 2.8, 7.6]) {
    const st = createRunoffStreak(0.65, 2.8, 995 + Math.round(Math.abs(sx)));
    st.position.set(sx, H + 0.4, D / 2 + 0.02);
    g.add(st);
  }
  const ds = createDownspout(H + 0.5, '#47433f');
  ds.position.set(-W / 2 - 0.08, 0, D / 2 + 0.08);
  g.add(ds);
  const m1 = createMossBand(W * 0.92, 0.85, 998);
  m1.position.set(0, 0.02, D / 2 + 0.26);
  g.add(m1);
  const w1 = createSeamWeeds(W * 0.88, 999);
  w1.position.set(0, 0.02, D / 2 + 0.34);
  g.add(w1);

  // Scattered overgrown vines climbing corner
  const vineMat = new THREE.MeshLambertMaterial({ color: '#3b5230' });
  for (let i = 0; i < 16; i++) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26 + r() * 0.14, 0), vineMat);
    leaf.position.set(-W / 2 + 0.2 + r() * 1.4, 0.6 + i * 0.32, D / 2 + 0.16);
    g.add(leaf);
  }

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + 2.0]],
  };
}

