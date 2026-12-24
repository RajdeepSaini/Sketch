/* Wren's Hollow — The Bakery (Hero Landmark Module)
 * Origin (0,0,0) = center of footprint at ground level. Front faces +Z.
 * Footprint fits inside 11m x 9m; stone plinth extends to y = -1.2.
 * Causal details: half-timbered upper story, brick chimney w/ soot stain,
 * striped awning w/ damp runoff stain below, recessed display window + door,
 * chalk A-frame, bread crates, leaning broom, worn step dip, moss plinth. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makePlasterTexture,
  makeWoodPlankTexture,
  makeRoofTileTexture,
  makeStoneWallTexture,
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

function makeChalkboardTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2d3531';
    ctx.fillRect(0, 0, 128, 192);
    ctx.strokeStyle = 'rgba(240,234,218,0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 112, 176);
    ctx.fillStyle = '#f6efd9';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('FRESH', 64, 48);
    ctx.fillText('TODAY', 64, 72);
    ctx.strokeStyle = '#e5b869';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(26, 86);
    ctx.lineTo(102, 86);
    ctx.stroke();
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = '#eadec0';
    ctx.fillText('Milk Bread', 64, 116);
    ctx.fillText('Melon Pan', 64, 138);
    ctx.fillText('Apple Pie', 64, 160);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeSignTex(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5f7e58';
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = '#efe6ce';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 92);
    ctx.fillStyle = '#fbf5e5';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 58);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildBakery(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 101);
  const g = new THREE.Group();
  g.name = 'module:bakery';

  const W = 10.6;
  const D = 8.4;
  const H1 = 3.15;
  const H2 = 2.85;
  const H = H1 + H2; // 6.0m walls
  const roofH = 2.75;

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.55) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#2b241e', opacity));
    return mesh;
  };

  // Materials (procedural canvas textures)
  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#9f988b', 11, 3, 1) });
  const wallLowerMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture('#f1e0c0', 12, 2, 1) });
  const wallUpperMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture('#f6ecd6', 13, 2, 1) });
  const roofMat = new THREE.MeshLambertMaterial({ map: makeRoofTileTexture('#bd6c50', 14, 4, 2) });
  const woodDarkMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#6f5038', 15, 2, 1) });
  const woodCrateMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#a78056', 16, 1, 1) });
  const brickMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#9f6452', 17, 1, 2) });
  const awningMat = new THREE.MeshLambertMaterial({ map: makeAwningStripeTexture('#cf7252', '#fbf3e2', 9), side: THREE.DoubleSide });
  const stepMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#b5ad9d', 18, 1, 1) });

  // Stone foundation extending down to y = -1.2 (never floats on slopes)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.34, 1.68, D + 0.34), plinthMat);
  plinth.position.set(0, -0.36, 0); // top at +0.48, bottom at -1.2
  addOutlined(plinth, 32, 0.6);

  // Lower & upper plaster stories (slightly stepped overhang = real Ghibli silhouette)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(W, H1 - 0.48, D), wallLowerMat);
  lower.position.set(0, 0.48 + (H1 - 0.48) / 2, 0);
  addOutlined(lower);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(W + 0.28, H2, D + 0.24), wallUpperMat);
  upper.position.set(0, H1 + H2 / 2, 0.04);
  addOutlined(upper);

  // Horizontal belly beam between floors
  const belt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.46, 0.22, D + 0.42), woodDarkMat);
  belt.position.set(0, H1, 0.04);
  addOutlined(belt);

  // Half-timbering beams (upper floor, all 4 sides)
  const addBeam = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodDarkMat);
    b.position.set(x, y, z);
    b.rotation.z = rz;
    g.add(b);
  };
  for (const x of [-W / 2, -2.5, 0, 2.5, W / 2]) {
    addBeam(0.16, H2, 0.12, x, H1 + H2 / 2, D / 2 + 0.18);
    addBeam(0.16, H2, 0.12, x, H1 + H2 / 2, -D / 2 - 0.08);
  }
  // Diagonal braces on front corners
  addBeam(0.12, 2.1, 0.11, -3.9, H1 + 1.45, D / 2 + 0.18, 0.62);
  addBeam(0.12, 2.1, 0.11, 3.9, H1 + 1.45, D / 2 + 0.18, -0.62);

  // Pitched gable roof with overhanging eaves + tile ridge
  const shape = new THREE.Shape();
  shape.moveTo(-D / 2 - 0.15, 0);
  shape.lineTo(D / 2 + 0.15, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: W + 0.28, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  gableGeo.translate(-(W + 0.28) / 2, H, 0.04);
  const gable = new THREE.Mesh(gableGeo, wallUpperMat);
  addOutlined(gable);

  const overhang = 0.65;
  const slopeRun = D / 2 + 0.15 + overhang;
  const slopeAngle = Math.atan2(roofH, D / 2 + 0.15);
  const slopeLen = Math.hypot(slopeRun, slopeRun * Math.tan(slopeAngle));
  for (const sg of [1, -1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 1.25, 0.22, slopeLen), roofMat);
    const yMid = H + roofH - (slopeRun * Math.tan(slopeAngle)) / 2 + 0.14;
    slab.position.set(0, yMid, 0.04 + sg * (slopeRun / 2));
    slab.rotation.x = sg * slopeAngle;
    addOutlined(slab);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(W + 1.35, 0.2, 0.34), new THREE.MeshLambertMaterial({ color: '#9c523c' }));
  ridge.position.set(0, H + roofH + 0.19, 0.04);
  addOutlined(ridge);

  // Brick chimney with soot staining + terracotta pot
  const chX = W * 0.34;
  const chZ = -D * 0.2;
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.25, 0.92), brickMat);
  ch.position.set(chX, H + roofH * 0.58 + 0.65, chZ);
  addOutlined(ch);
  const chCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 1.12), new THREE.MeshLambertMaterial({ color: '#78716a' }));
  chCap.position.set(chX, H + roofH * 0.58 + 1.82, chZ);
  addOutlined(chCap);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.45, 8), new THREE.MeshLambertMaterial({ color: '#b56146' }));
  pot.position.set(chX, H + roofH * 0.58 + 2.1, chZ);
  addOutlined(pot);
  const soot = createRunoffStreak(0.55, 1.15, 31);
  soot.position.set(chX, H + roofH * 0.58 + 1.72, chZ + 0.47);
  g.add(soot);

  // Front recessed door & worn stone step (slightly dipped front center)
  const doorX = -3.1;
  const door = createRecessedDoor(1.1, 2.15, { doorColor: '#678459', trim: '#f8f2e4', window: true });
  door.position.set(doorX, 0.48, D / 2 + 0.02);
  g.add(door);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.95), stepMat);
  step1.position.set(doorX, 0.12, D / 2 + 0.52);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.58), stepMat);
  step2.position.set(doorX, 0.36, D / 2 + 0.32);
  addOutlined(step1);
  addOutlined(step2);

  // Damp welcome mat outside door
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.035, 0.56),
    new THREE.MeshLambertMaterial({ color: '#7a5f42' }),
  );
  matMesh.position.set(doorX + 0.04, 0.02, D / 2 + 1.24);
  matMesh.rotation.y = (r() - 0.5) * 0.08;
  g.add(matMesh);

  // Big recessed bakery display window
  const displayWin = createRecessedWindow(4.6, 1.75, { trim: '#f8f2e4', lit: true, mullions: true });
  displayWin.position.set(1.45, 1.82, D / 2 + 0.02);
  g.add(displayWin);
  // Display wooden ledge under window
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.22, 0.34), woodDarkMat);
  ledge.position.set(1.45, 0.85, D / 2 + 0.18);
  addOutlined(ledge);

  // Striped awning with slight sagging pitch + vertical rain runoff streak below
  const awning = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.06, 1.55), awningMat);
  awning.position.set(0.35, 2.95, D / 2 + 0.72);
  awning.rotation.x = 0.34;
  addOutlined(awning, 45, 0.45);
  const valance = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.2, 0.04), awningMat);
  valance.position.set(0.35, 2.61, D / 2 + 1.44);
  g.add(valance);
  // Awning wall iron brackets
  for (const bx of [-3.6, 0.35, 4.3]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.42), new THREE.MeshLambertMaterial({ color: '#454a4a' }));
    br.position.set(bx, 2.86, D / 2 + 0.68);
    br.rotation.x = 0.34;
    g.add(br);
  }
  const awningStreak = createRunoffStreak(0.45, 1.35, 32);
  awningStreak.position.set(4.6, 2.85, D / 2 + 0.018);
  g.add(awningStreak);

  // Slightly crooked wooden bakery sign above awning
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.82, 0.12),
    new THREE.MeshLambertMaterial({ map: makeSignTex('BAKERY') }),
  );
  sign.position.set(1.3, 3.62, D / 2 + 0.22);
  sign.rotation.z = -0.018; // subtle human imperfection
  addOutlined(sign);

  // Upper floor recessed windows with shutters & flower boxes
  for (const wx of [-2.9, 0.2, 3.1]) {
    const uw = createRecessedWindow(1.05, 1.25, {
      trim: '#f8f2e4',
      lit: r() < 0.75,
      shutters: '#779369',
    });
    uw.position.set(wx, 4.55, D / 2 + 0.16);
    g.add(uw);
    if (wx !== 0.2) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.22, 0.28), woodCrateMat);
      box.position.set(wx, 3.74, D / 2 + 0.28);
      addOutlined(box);
      for (let f = 0; f < 5; f++) {
        const fl = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.11 + r() * 0.04, 0),
          new THREE.MeshLambertMaterial({ color: ['#df7d8f', '#f0cf62', '#709964', '#f4ebe0'][f % 4] }),
        );
        fl.position.set(wx - 0.44 + f * 0.22, 3.92 + r() * 0.05, D / 2 + 0.28);
        g.add(fl);
      }
    }
  }

  // Side & rear windows
  for (const sg of [-1, 1]) {
    for (const wz of [-2.1, 1.8]) {
      const sw = createRecessedWindow(0.95, 1.2, { trim: '#f8f2e4', lit: r() < 0.45, shutters: '#779369' });
      sw.position.set(sg * (W / 2 + 0.02), 1.9, wz);
      sw.rotation.y = sg * Math.PI / 2;
      g.add(sw);
      const usw = createRecessedWindow(0.95, 1.15, { trim: '#f8f2e4', lit: r() < 0.6 });
      usw.position.set(sg * (W / 2 + 0.16), 4.55, wz);
      usw.rotation.y = sg * Math.PI / 2;
      g.add(usw);
    }
  }

  // Gutter downspout on shaded side corner + moss patch beneath its elbow
  const pipe = createDownspout(H + 0.05);
  pipe.position.set(-W / 2 - 0.08, 0, D / 2 + 0.08);
  pipe.rotation.y = -Math.PI / 4;
  g.add(pipe);

  // Story prop cluster #1: Bread crates + leaning broom near doorway
  for (let i = 0; i < 2; i++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.5), woodCrateMat);
    crate.position.set(-4.35 + i * 0.12, 0.22 + i * 0.44, D / 2 + 0.55);
    crate.rotation.y = (i === 0 ? 0.12 : -0.18);
    addOutlined(crate);
  }
  const broomStick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.45, 5), woodCrateMat);
  broomStick.position.set(-4.72, 0.7, D / 2 + 0.34);
  broomStick.rotation.set(-0.22, 0, -0.18);
  g.add(broomStick);
  const broomHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.1), new THREE.MeshLambertMaterial({ color: '#c4aa6e' }));
  broomHead.position.set(-4.6, 0.11, D / 2 + 0.5);
  broomHead.rotation.z = -0.18;
  g.add(broomHead);

  // Story prop cluster #2: Crooked chalkboard A-frame near display window
  const aframe = new THREE.Group();
  aframe.position.set(3.45, 0, D / 2 + 1.55);
  aframe.rotation.y = -0.28;
  const boardMat = new THREE.MeshLambertMaterial({ map: makeChalkboardTex() });
  const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.96, 0.05), boardMat);
  frontBoard.position.set(0, 0.49, 0.13);
  frontBoard.rotation.x = -0.16;
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.96, 0.05), woodCrateMat);
  backBoard.position.set(0, 0.49, -0.13);
  backBoard.rotation.x = 0.16;
  aframe.add(frontBoard, backBoard);
  g.add(aframe);

  // Causal moss along shaded north/back plinth + side seam weeds
  const northMoss = createMossBand(W * 0.92, 0.52, 41);
  northMoss.position.set(0, 0, -D / 2 - 0.19);
  northMoss.rotation.y = Math.PI;
  g.add(northMoss);

  const westMoss = createMossBand(D * 0.8, 0.42, 42);
  westMoss.position.set(-W / 2 - 0.19, 0, 0);
  westMoss.rotation.y = -Math.PI / 2;
  g.add(westMoss);

  const frontWeeds = createSeamWeeds(3.8, 43);
  frontWeeds.position.set(2.8, 0, D / 2 + 0.22);
  g.add(frontWeeds);
  const backWeeds = createSeamWeeds(W * 0.85, 44);
  backWeeds.position.set(0, 0, -D / 2 - 0.25);
  g.add(backWeeds);

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + roofH]],
  };
}
