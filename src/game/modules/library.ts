/* Wren's Hollow — Public Library (Hero Landmark Module)
 * Origin (0,0,0) = center of footprint at ground level. Front faces +Z.
 * Footprint fits inside 16m x 12m; stone foundation extends to y = -1.2.
 * Causal details: classical portico with 4 columns & triangular pediment,
 * worn central dip on wide stone steps, climbing ivy on north/shaded wall,
 * tall arched recessed reading-room windows, brass plaque, bike rack, bench. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makePlasterTexture,
  makeMossyStoneTexture,
  makeStoneWallTexture,
  makeRoofTileTexture,
  makeWoodPlankTexture,
  createInkEdges,
  createMossBand,
  createRunoffStreak,
  createSeamWeeds,
  createDownspout,
  createRecessedWindow,
  createRecessedDoor,
} from './weathering';

function makeLibSignTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ece3cc';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#4f4338';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 496, 80);
    ctx.fillStyle = '#362d26';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("WREN'S HOLLOW LIBRARY", 256, 50);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildLibrary(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 711);
  const g = new THREE.Group();
  g.name = 'module:library';

  const W = 15.2;
  const D = 10.6;
  const H = 6.4;
  const roofH = 2.9;

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.56) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#29231d', opacity));
    return mesh;
  };

  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#a39b8c', 712, 4, 1) });
  const wallMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture('#e4d9c0', 713, 3, 2) });
  const trimStoneMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#d9d0bc', 714, 2, 1) });
  const roofMat = new THREE.MeshLambertMaterial({ map: makeRoofTileTexture('#68797f', 715, 5, 3) });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#7c5e42', 716) });
  const ironMat = new THREE.MeshLambertMaterial({ color: '#454a4d' });

  // Stone foundation down to y = -1.2
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, 1.75, D + 0.44), plinthMat);
  plinth.position.set(0, -0.32, 0); // top +0.555, bottom -1.195
  addOutlined(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.55, D), wallMat);
  body.position.set(0, 0.55 + (H - 0.55) / 2, 0);
  addOutlined(body);

  // Mid cornice & upper eaves molding
  const midBelt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.2, D + 0.3), trimStoneMat);
  midBelt.position.set(0, 3.35, 0);
  addOutlined(midBelt);
  const topBelt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.55, 0.28, D + 0.55), trimStoneMat);
  topBelt.position.set(0, H, 0);
  addOutlined(topBelt);

  // Classical hip roof using low frustum cone rotated cleanly
  const hipGeo = new THREE.CylinderGeometry(3.2, 8.9, roofH, 4, 1);
  hipGeo.rotateY(Math.PI / 4);
  hipGeo.scale(1.26, 1, 0.94);
  const roof = new THREE.Mesh(hipGeo, roofMat);
  roof.position.set(0, H + 0.14 + roofH / 2, 0);
  addOutlined(roof, 24, 0.58);

  // Portico steps (+Z front)
  for (let i = 0; i < 3; i++) {
    const sw = 8.8 - i * 0.45;
    const sd = 2.6 - i * 0.48;
    const st = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.2, sd), plinthMat);
    st.position.set(0, 0.1 + i * 0.19, D / 2 + sd / 2);
    addOutlined(st);
  }

  // 4 Portico columns + architrave + triangular pediment
  for (const cx of [-3.3, -1.2, 1.2, 3.3]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.66), trimStoneMat);
    base.position.set(cx, 0.68, D / 2 + 1.35);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.35, 10), trimStoneMat);
    shaft.position.set(cx, 2.45, D / 2 + 1.35);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.66), trimStoneMat);
    cap.position.set(cx, 4.2, D / 2 + 1.35);
    addOutlined(base);
    addOutlined(shaft, 40, 0.35);
    addOutlined(cap);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.46, 2.2), trimStoneMat);
  beam.position.set(0, 4.52, D / 2 + 0.95);
  addOutlined(beam);

  const pedShape = new THREE.Shape();
  pedShape.moveTo(-4.35, 0);
  pedShape.lineTo(4.35, 0);
  pedShape.lineTo(0, 1.35);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 2.35, bevelEnabled: false });
  pedGeo.translate(0, 4.72, D / 2 - 0.15);
  addOutlined(new THREE.Mesh(pedGeo, trimStoneMat));

  // Sign board under pediment
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.72, 0.12),
    new THREE.MeshLambertMaterial({ map: makeLibSignTex() }),
  );
  sign.position.set(0, 4.46, D / 2 + 2.08);
  addOutlined(sign);

  // Recessed wooden double doors
  const door = createRecessedDoor(1.5, 2.55, { doorColor: '#664935', trim: '#efe7d4', window: true });
  door.position.set(0, 0.56, D / 2 + 0.02);
  g.add(door);

  // Small brass plaque next to door
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.28, 0.04),
    new THREE.MeshLambertMaterial({ color: '#c4a04a' }),
  );
  plaque.position.set(1.25, 1.65, D / 2 + 0.05);
  g.add(plaque);

  // Tall recessed reading-room windows on all facades
  for (const wx of [-5.4, -2.8, 2.8, 5.4]) {
    if (Math.abs(wx) > 3.5) {
      const gw = createRecessedWindow(1.25, 1.85, { trim: '#efe7d4', lit: r() < 0.78 });
      gw.position.set(wx, 2.0, D / 2 + 0.02);
      g.add(gw);
    }
    const uw = createRecessedWindow(1.2, 1.55, { trim: '#efe7d4', lit: r() < 0.65 });
    uw.position.set(wx, 4.78, D / 2 + 0.02);
    g.add(uw);
  }
  for (const sg of [-1, 1]) {
    for (const wz of [-3.2, 0, 3.2]) {
      const sw = createRecessedWindow(1.15, 1.75, { trim: '#efe7d4', lit: r() < 0.55 });
      sw.position.set(sg * (W / 2 + 0.02), 2.0, wz);
      sw.rotation.y = sg * Math.PI / 2;
      g.add(sw);
      const usw = createRecessedWindow(1.1, 1.5, { trim: '#efe7d4', lit: r() < 0.55 });
      usw.position.set(sg * (W / 2 + 0.02), 4.78, wz);
      usw.rotation.y = sg * Math.PI / 2;
      g.add(usw);
    }
  }
  for (const bx of [-5.0, -1.7, 1.7, 5.0]) {
    const bw = createRecessedWindow(1.15, 1.6, { trim: '#efe7d4', lit: r() < 0.45 });
    bw.position.set(bx, 2.0, -D / 2 - 0.02);
    bw.rotation.y = Math.PI;
    g.add(bw);
  }

  // Story prop #1: Climbing ivy overtaking the shaded north-west corner wall
  const ivyMatA = new THREE.MeshLambertMaterial({ color: '#466139' });
  const ivyMatB = new THREE.MeshLambertMaterial({ color: '#567545' });
  for (let i = 0; i < 24; i++) {
    const leaf = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24 + r() * 0.16, 0),
      i % 2 ? ivyMatA : ivyMatB,
    );
    leaf.position.set(
      -W / 2 + 0.6 + r() * 2.4,
      0.4 + r() * 4.9,
      -D / 2 - 0.12,
    );
    g.add(leaf);
  }

  // Story prop #2: Bike rack + wooden reading bench flanking the portico
  const rack = new THREE.Group();
  rack.position.set(-5.6, 0, D / 2 + 1.55);
  for (let i = 0; i < 4; i++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 5, 10, Math.PI), ironMat);
    hoop.position.set(i * 0.55 - 0.8, 0.35, 0);
    hoop.rotation.y = Math.PI / 2;
    rack.add(hoop);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.08), ironMat);
  rail.position.set(0, 0.04, 0);
  rack.add(rail);
  g.add(rack);

  const bench = new THREE.Group();
  bench.position.set(5.4, 0, D / 2 + 1.5);
  const bSeat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.48), woodMat);
  bSeat.position.y = 0.44;
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.44, 0.08), woodMat);
  bBack.position.set(0, 0.72, -0.2);
  bench.add(bSeat, bBack);
  for (const lx of [-0.78, 0.78]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.44), ironMat);
    leg.position.set(lx, 0.22, 0);
    bench.add(leg);
  }
  g.add(bench);

  // Downspouts + runoff + moss & seam weeds
  for (const sx of [-1, 1]) {
    const ds = createDownspout(H, '#4b555a');
    ds.position.set(sx * (W / 2 + 0.08), 0, D / 2 + 0.08);
    g.add(ds);
  }
  const st = createRunoffStreak(0.42, 1.8, 718);
  st.position.set(-5.4, 3.25, D / 2 + 0.02);
  g.add(st);
  const nm = createMossBand(W * 0.92, 0.56, 719);
  nm.position.set(0, 0, -D / 2 - 0.23);
  nm.rotation.y = Math.PI;
  g.add(nm);
  const sw = createSeamWeeds(W * 0.85, 720);
  sw.position.set(0, 0, -D / 2 - 0.28);
  g.add(sw);

  return {
    group: g,
    colliders: [[-W / 2 - 0.25, -D / 2 - 0.25, W / 2 + 0.25, D / 2 + 0.25, H + roofH]],
  };
}

