/* Wren's Hollow — Walkable Cliff Road & Elevated Rim Plateau (Blueprint v2)
 * Connects Orchard Row (x = 64, z = -58, y = 0) smoothly up the eastern cliff
 * to the elevated Site 9 / Cliff Shrine forest plateau (x = 96..118, y = 12.2),
 * and continues east as "ROAD OUT →" toward the outside world.
 * Causal details: rusted steel guardrail along cliff drop-off, concrete road
 * curbs, drainage seam weeds, faded painted center line, and stone retaining piers. */
import * as THREE from 'three';
import {
  rng32,
  makeMossyStoneTexture,
  makeStoneWallTexture,
  createInkEdges,
  createMossBand,
  createSeamWeeds,
} from './weathering';

export const RAMP_X0 = 64;
export const RAMP_X1 = 104;
export const RAMP_Z0 = -61.5;
export const RAMP_Z1 = -54.5;
export const PLATEAU_Y = 12.2;

/** Returns walkable height if (x, z) is on the cliff road ramp or upper rim plateau. */
export function cliffWalkH(x: number, z: number): number | null {
  // Sloped coastal road climbing East from Orchard Row
  if (x >= RAMP_X0 && x <= RAMP_X1 && z >= RAMP_Z0 && z <= RAMP_Z1) {
    const t = (x - RAMP_X0) / (RAMP_X1 - RAMP_X0);
    return t * PLATEAU_Y;
  }
  // Upper forest/rim walkway connecting ramp -> Site 9 Gate -> Cliff Shrine -> Road Out
  if (x >= 94 && x <= 119 && z >= -64 && z <= 16) {
    return PLATEAU_Y;
  }
  return null;
}

export function buildCliffRoad(seed = 850): THREE.Group {
  const r = rng32(seed);
  const g = new THREE.Group();
  g.name = 'module:cliffRoad';

  const roadMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#8a8780', 851, 8, 2) });
  const retainMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#918b7e', 852, 8, 2) });
  const railMat = new THREE.MeshLambertMaterial({ color: '#59524c' });
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#dfd6be', transparent: true, opacity: 0.72 });
  const plateauMat = new THREE.MeshLambertMaterial({ color: '#637d50' });

  const dx = RAMP_X1 - RAMP_X0;
  const dy = PLATEAU_Y;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const midX = (RAMP_X0 + RAMP_X1) / 2;
  const midY = dy / 2;
  const midZ = (RAMP_Z0 + RAMP_Z1) / 2;
  const width = RAMP_Z1 - RAMP_Z0;

  // Main sloped road deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.45, width), roadMat);
  deck.position.set(midX, midY - 0.18, midZ);
  deck.rotation.z = angle;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);
  g.add(createInkEdges(deck, 30, '#231f1c', 0.55));

  // Faded dashed centerline markings
  for (let i = 0; i < 8; i++) {
    const t = (i + 0.5) / 8;
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.18), stripeMat);
    s.position.set(RAMP_X0 + t * dx, t * dy + 0.06, midZ);
    s.rotation.z = angle;
    g.add(s);
  }

  // Heavy mossy stone retaining wall piers supporting the ramp cleanly BELOW the deck
  // (keeps flat pier tops beneath the downhill edge of the sloped road!)
  for (let i = 1; i <= 5; i++) {
    const t = i / 5.5;
    const px = RAMP_X0 + t * dx;
    const py = t * dy;
    const topY = py - 1.1;
    if (topY <= -0.2) continue;
    const pierH = topY + 1.2;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.2, pierH, width - 0.45), retainMat);
    pier.position.set(px, topY - pierH / 2, midZ);
    pier.receiveShadow = true;
    g.add(pier);
    const mb = createMossBand(4.6, 0.55, 860 + i);
    mb.position.set(px, 0.05, RAMP_Z1 - 0.2);
    g.add(mb);
  }

  // Weathered guardrails along the drop-off edge (south side, +Z)
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const px = RAMP_X0 + t * dx;
    const py = t * dy;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.12), railMat);
    post.position.set(px, py + 0.52, RAMP_Z1 - 0.18);
    post.rotation.z = (r() - 0.5) * 0.05;
    g.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.08), railMat);
  topRail.position.set(midX, midY + 0.92, RAMP_Z1 - 0.18);
  topRail.rotation.z = angle;
  g.add(topRail);

  // Upper forest plateau surface connecting ramp -> Site 9 Gate -> Wing C Compound -> Shrine -> Road Out
  const plateau = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 80), plateauMat);
  plateau.position.set(116, PLATEAU_Y - 0.7, -24);
  plateau.receiveShadow = true;
  g.add(plateau);

  // Road Out → gravel spur continuing east off the plateau edge
  const roadOut = new THREE.Mesh(new THREE.BoxGeometry(22, 0.2, 6.8), roadMat);
  roadOut.position.set(112, PLATEAU_Y + 0.03, -58);
  roadOut.receiveShadow = true;
  g.add(roadOut);

  // Gravel branch path linking road down to Site 9 Gate front apron (flush just under apron to prevent z-fighting)
  const branch = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 28), roadMat);
  branch.position.set(101.5, PLATEAU_Y - 0.03, -44);
  branch.receiveShadow = true;
  g.add(branch);

  // Seam weeds along guardrail base & plateau rim
  const sw = createSeamWeeds(10, 880);
  sw.position.set(100, PLATEAU_Y, -32);
  sw.rotation.y = Math.PI / 2;
  g.add(sw);

  // Wooden coastal signpost at the bottom of the ramp + warm beacon lantern at the crest
  const postMat = new THREE.MeshLambertMaterial({ color: '#5c4634' });
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.35, 6), postMat);
  signPost.position.set(RAMP_X0 - 1.2, 1.15, RAMP_Z1 + 0.55);
  const plank = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.34, 0.08),
    new THREE.MeshLambertMaterial({ color: '#efe5ce' }),
  );
  plank.position.set(RAMP_X0 - 1.2, 2.05, RAMP_Z1 + 0.55);
  plank.rotation.y = 0.25;
  plank.rotation.z = -0.04;
  g.add(signPost, plank);

  const crestPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), railMat);
  crestPost.position.set(RAMP_X1 - 0.5, PLATEAU_Y + 1.6, RAMP_Z1 - 0.25);
  const crestGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.42, 0.32),
    new THREE.MeshLambertMaterial({ color: '#ffd98a', emissive: '#e6a03b', emissiveIntensity: 0.78 }),
  );
  crestGlow.position.set(RAMP_X1 - 0.5, PLATEAU_Y + 3.25, RAMP_Z1 - 0.25);
  g.add(crestPost, crestGlow);

  return g;
}

