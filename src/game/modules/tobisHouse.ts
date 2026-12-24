/* Wren's Hollow — Tobi's Family House (Hero Landmark Module)
 * Home for Tobi (17), parents, and grandparents (incl. retired Site 9 night guard).
 * Origin (0,0,0) = center of footprint at ground level. Front faces +Z.
 * Footprint fits inside 11m x 9.5m; stone foundation extends to y = -1.2.
 * Causal details: lived-in veranda, sagging porch awning, potted herbs,
 * laundry line swaying between posts, outdoor AC unit dripping onto moss,
 * parked bicycle leaning against railing, slightly full mailbox. */
import * as THREE from 'three';
import {
  type ModuleOptions,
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
  createCatenaryWire,
  createRecessedWindow,
  createRecessedDoor,
} from './weathering';

export function buildTobisHouse(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 202);
  const g = new THREE.Group();
  g.name = 'module:tobisHouse';

  const W = 9.4;
  const D = 7.8;
  const H1 = 2.95;
  const H2 = 2.65;
  const H = H1 + H2;
  const roofH = 2.45;

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.55) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#2b241e', opacity));
    return mesh;
  };

  const plinthMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#969083', 21, 3, 1) });
  const wallMat = new THREE.MeshLambertMaterial({ map: makePlasterTexture('#efe4ce', 22, 2, 2) });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#8f6c4a', 23, 2, 1) });
  const woodDarkMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#624732', 24, 2, 1) });
  const roofMat = new THREE.MeshLambertMaterial({ map: makeRoofTileTexture('#6d7f76', 25, 4, 2) }); // muted coastal slate-green
  const fenceMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#aba393', 26, 3, 1) });
  const trimMat = new THREE.MeshLambertMaterial({ color: '#f7f1e3' });

  // Deep stone foundation (y = -1.2 .. +0.5)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, 1.7, D + 0.35), plinthMat);
  plinth.position.set(0, -0.35, 0);
  addOutlined(plinth);

  // Main body
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.5, D), wallMat);
  body.position.set(0, 0.5 + (H - 0.5) / 2, 0);
  addOutlined(body);

  // Floor trim band
  const belt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, 0.16, D + 0.24), woodDarkMat);
  belt.position.set(0, H1, 0);
  addOutlined(belt);

  // Cozy hip-gable Japanese-Ghibli roof
  const shape = new THREE.Shape();
  shape.moveTo(-D / 2, 0);
  shape.lineTo(D / 2, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  gableGeo.translate(-W / 2, H, 0);
  addOutlined(new THREE.Mesh(gableGeo, wallMat));

  const ov = 0.72;
  const run = D / 2 + ov;
  const angle = Math.atan2(roofH, D / 2);
  const len = Math.hypot(run, run * Math.tan(angle));
  for (const sg of [1, -1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(W + 1.35, 0.2, len), roofMat);
    slope.position.set(0, H + roofH - (run * Math.tan(angle)) / 2 + 0.14, sg * (run / 2));
    slope.rotation.x = sg * angle;
    addOutlined(slope);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(W + 1.45, 0.18, 0.32), new THREE.MeshLambertMaterial({ color: '#4d5c54' }));
  ridge.position.set(0, H + roofH + 0.18, 0);
  addOutlined(ridge);

  // Wooden veranda / porch across front (+Z)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 2.0), woodMat);
  deck.position.set(-0.6, 0.42, D / 2 + 0.95);
  addOutlined(deck);
  for (const px of [-3.75, 2.55]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.55, 0.16), woodDarkMat);
    post.position.set(px, 1.78, D / 2 + 1.82);
    addOutlined(post);
  }
  // Slightly sagging porch overhang
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.12, 2.35), roofMat);
  porchRoof.position.set(-0.6, 3.04, D / 2 + 1.12);
  porchRoof.rotation.set(0.24, 0, -0.012);
  addOutlined(porchRoof);
  // Wide front step
  const pStep = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.65), plinthMat);
  pStep.position.set(-1.9, 0.14, D / 2 + 2.18);
  addOutlined(pStep);

  // Recessed front door + warm ground/upper windows
  const door = createRecessedDoor(1.12, 2.12, { doorColor: '#7b5842', trim: '#f7f1e3', window: true });
  door.position.set(-1.9, 0.5, D / 2 + 0.02);
  g.add(door);

  const livingWin = createRecessedWindow(2.6, 1.45, { trim: '#f7f1e3', lit: true, shutters: '#5a7066' });
  livingWin.position.set(1.4, 1.75, D / 2 + 0.02);
  g.add(livingWin);

  for (const wx of [-2.4, 0.8, 3.1]) {
    const uw = createRecessedWindow(1.05, 1.2, { trim: '#f7f1e3', lit: r() < 0.72, shutters: '#5a7066' });
    uw.position.set(wx, 4.3, D / 2 + 0.02);
    g.add(uw);
  }
  // Upper wooden balcony on right half (Tobi's room overlooking cliff/town!)
  const balcDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.15), woodMat);
  balcDeck.position.set(2.0, 3.15, D / 2 + 0.58);
  addOutlined(balcDeck);
  const railMat = new THREE.MeshLambertMaterial({ color: '#4c4640' });
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.07, 0.07), railMat);
  topRail.position.set(2.0, 4.1, D / 2 + 1.12);
  g.add(topRail);
  for (let i = 0; i <= 8; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.05), railMat);
    bar.position.set(-0.05 + i * 0.51, 3.63, D / 2 + 1.12);
    g.add(bar);
  }

  // Laundry line strung from balcony corner to yard post with gentle sagging towels/shirts
  const postEnd = new THREE.Vector3(4.5, 2.35, D / 2 + 2.35);
  const yardPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.5, 6), woodDarkMat);
  yardPost.position.set(postEnd.x, 1.15, postEnd.z);
  g.add(yardPost);
  const ropeStart = new THREE.Vector3(3.9, 3.85, D / 2 + 1.05);
  g.add(createCatenaryWire(ropeStart, postEnd, 0.35, '#9d927e', 0.015));
  const clothColors = ['#eef0ec', '#9cb4c4', '#e8c488'];
  for (let i = 0; i < 3; i++) {
    const t = 0.28 + i * 0.24;
    const p = new THREE.Vector3().lerpVectors(ropeStart, postEnd, t);
    p.y -= 0.35 * 4 * t * (1 - t);
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.62, 0.03),
      new THREE.MeshLambertMaterial({ color: clothColors[i], side: THREE.DoubleSide }),
    );
    cloth.position.set(p.x, p.y - 0.32, p.z);
    cloth.rotation.y = 0.35 + (r() - 0.5) * 0.15;
    cloth.rotation.z = (r() - 0.5) * 0.08;
    g.add(cloth);
  }

  // Low stone garden wall + crooked mailbox at front-left corner
  const gWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.78, 0.38), fenceMat);
  gWall.position.set(-3.9, 0.35, D / 2 + 2.85);
  addOutlined(gWall);
  const mbPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.15, 0.09), woodDarkMat);
  mbPost.position.set(-2.35, 0.55, D / 2 + 2.85);
  mbPost.rotation.z = 0.03;
  const mb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.44), new THREE.MeshLambertMaterial({ color: '#b8493c' }));
  mb.position.set(-2.35, 1.16, D / 2 + 2.85);
  mb.rotation.z = 0.03;
  addOutlined(mb);
  g.add(mbPost);

  // Story cluster: Tobi's parked bicycle leaning on the veranda rail
  const bike = new THREE.Group();
  bike.position.set(2.2, 0.55, D / 2 + 2.15);
  bike.rotation.set(0.14, 0.22, 0);
  const tireMat = new THREE.MeshLambertMaterial({ color: '#2b2927' });
  const frameMat = new THREE.MeshLambertMaterial({ color: '#4f7a8a' });
  for (const wx of [-0.45, 0.45]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 14), tireMat);
    wheel.position.set(wx, 0.28, 0);
    bike.add(wheel);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.05), frameMat);
  bar.position.set(0, 0.55, 0);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.05), frameMat);
  stem.position.set(0.36, 0.65, 0);
  stem.rotation.z = 0.22;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.44), tireMat);
  handle.position.set(0.32, 0.87, 0);
  bike.add(bar, stem, handle);
  g.add(bike);

  // Story cluster: potted herbs on veranda
  for (let i = 0; i < 4; i++) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.22, 7), new THREE.MeshLambertMaterial({ color: '#b56e4d' }));
    pot.position.set(0.3 + i * 0.48, 0.64, D / 2 + 1.55 + (r() - 0.5) * 0.16);
    const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + r() * 0.05, 0), new THREE.MeshLambertMaterial({ color: '#61854a' }));
    plant.position.set(pot.position.x, 0.84, pot.position.z);
    g.add(pot, plant);
  }

  // Side outdoor AC unit dripping onto a causal moss patch + downspout
  const ac = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.85), trimMat);
  ac.position.set(W / 2 + 0.26, 0.86, -0.8);
  addOutlined(ac);
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10), railMat);
  fan.position.set(W / 2 + 0.48, 0.86, -0.88);
  fan.rotation.z = Math.PI / 2;
  g.add(fan);
  const acMoss = createMossBand(1.1, 0.32, 27);
  acMoss.position.set(W / 2 + 0.19, 0, -0.8);
  acMoss.rotation.y = Math.PI / 2;
  g.add(acMoss);
  const acStreak = createRunoffStreak(0.32, 0.9, 28);
  acStreak.position.set(W / 2 + 0.018, 0.55, -0.8);
  acStreak.rotation.y = Math.PI / 2;
  g.add(acStreak);

  const pipe = createDownspout(H, '#5c6161');
  pipe.position.set(-W / 2 - 0.08, 0, -D / 2 + 0.1);
  g.add(pipe);

  // Side & rear windows + causal moss/weeds on shaded north side
  for (const sg of [-1, 1]) {
    const sw = createRecessedWindow(0.95, 1.15, { trim: '#f7f1e3', lit: r() < 0.5 });
    sw.position.set(sg * (W / 2 + 0.02), 1.85, 1.6);
    sw.rotation.y = sg * Math.PI / 2;
    g.add(sw);
  }
  const northMoss = createMossBand(W * 0.9, 0.5, 29);
  northMoss.position.set(0, 0, -D / 2 - 0.19);
  northMoss.rotation.y = Math.PI;
  g.add(northMoss);
  const wallWeeds = createSeamWeeds(W * 0.85, 30);
  wallWeeds.position.set(0, 0, -D / 2 - 0.25);
  g.add(wallWeeds);

  return {
    group: g,
    colliders: [[-W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.2, H + roofH]],
  };
}

