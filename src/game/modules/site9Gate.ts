/* Wren's Hollow — Site 9 Gate & Guard Booth (Cliffside Facility Entrance)
 * Origin (0,0,0) = center of gateway at ground level. Front faces +Z (toward town/road).
 * Footprint fits inside 14m x 10m; foundation extends down to y = -1.2.
 * Causal details: leaning rusted chain-link fence, peeling warning sign,
 * cracked concrete guard booth, ivy swallowing north pillar, hidden sneak-in gap. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makeMossyStoneTexture,
  makeStoneWallTexture,
  makeWoodPlankTexture,
  createInkEdges,
  createMossBand,
  createRunoffStreak,
  createSeamWeeds,
  createRecessedWindow,
} from './weathering';

function makeWarningSignTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d6c89d';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#6c2d25';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 144);
    ctx.fillStyle = '#752b22';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SITE 9', 128, 56);
    ctx.fillStyle = '#2d2824';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('RESTRICTED AREA', 128, 92);
    ctx.font = '14px monospace';
    ctx.fillText('NO TRESPASSING', 128, 122);
    // Rust corner stains
    ctx.fillStyle = 'rgba(110,60,36,0.45)';
    ctx.beginPath();
    ctx.arc(24, 18, 22, 0, Math.PI * 2);
    ctx.arc(232, 138, 28, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildSite9Gate(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 404);
  const g = new THREE.Group();
  g.name = 'module:site9Gate';

  const concMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#8d8d88', 41, 2, 1) });
  const boothMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#9fa099', 42, 2, 2) });
  const rustMat = new THREE.MeshLambertMaterial({ color: '#5b4c42' });
  const meshMat = new THREE.MeshBasicMaterial({
    color: '#3f4542',
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });

  const addOutlined = (mesh: THREE.Mesh, angle = 30, opacity = 0.65) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.add(createInkEdges(mesh, angle, '#1f1d1b', opacity));
    return mesh;
  };

  // Faded gravel turnaround apron (flush at y = 0 .. -1.2)
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 1.24, 9.2),
    new THREE.MeshLambertMaterial({ color: '#7f7d75' }),
  );
  apron.position.set(0, -0.58, 0);
  apron.receiveShadow = true;
  g.add(apron);

  // Two heavy concrete gate pillars (right pillar slightly tilted from age/root heave)
  for (const [px, tilt] of [[-2.6, 0.0], [2.6, -0.025]] as const) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.6, 0.95), concMat);
    pillar.position.set(px, 1.15, 0.6); // extends down to -0.65
    pillar.rotation.z = tilt;
    addOutlined(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 1.15), boothMat);
    cap.position.set(px, 3.02, 0.6);
    cap.rotation.z = tilt;
    addOutlined(cap);
  }

  // Ivy swallowing left (north/shaded) gate pillar
  const ivyMat = new THREE.MeshLambertMaterial({ color: '#455c37' });
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + r() * 0.12, 0), ivyMat);
    leaf.position.set(-2.6 + (r() - 0.5) * 0.95, 0.25 + i * 0.2, 0.6 + (r() - 0.5) * 0.95);
    g.add(leaf);
  }

  // Double chain-link gate leaves (chained shut in center — heavy rust bars)
  for (const sg of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.35), meshMat);
    panel.position.set(sg * 1.12, 1.32, 0.6);
    g.add(panel);
    for (const fy of [0.18, 2.48]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.08, 0.08), rustMat);
      rail.position.set(sg * 1.12, fy, 0.6);
      g.add(rail);
    }
  }
  // Outer leaning fence wings (left wing has subtle bent sneak-in gap at bottom corner!)
  for (const [fx, fw, tilt] of [[-5.1, 4.1, 0.04], [5.1, 4.1, -0.02]] as const) {
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(fw, 2.4), meshMat);
    wing.position.set(fx, 1.35, 0.6);
    wing.rotation.z = tilt;
    g.add(wing);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.75, 6), rustMat);
    post.position.set(fx + (fx < 0 ? -fw / 2 : fw / 2), 1.35, 0.6);
    post.rotation.z = tilt;
    g.add(post);
  }

  // Peeling crooked "SITE 9" warning sign bolted to left gate leaf
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.74, 0.05),
    new THREE.MeshLambertMaterial({ map: makeWarningSignTex() }),
  );
  sign.position.set(-1.12, 1.75, 0.66);
  sign.rotation.z = -0.09;
  addOutlined(sign);

  // Cracked concrete Guard Booth (where Granddad used to sit on night shift!)
  const bx = 4.65;
  const bz = -1.65;
  const bBase = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.5, 2.65), concMat);
  bBase.position.set(bx, -0.5, bz);
  addOutlined(bBase);
  const bWall = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.55, 2.45), boothMat);
  bWall.position.set(bx, 1.48, bz);
  addOutlined(bWall);
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.22, 3.1), new THREE.MeshLambertMaterial({ color: '#6b6f6c' }));
  bRoof.position.set(bx, 2.86, bz);
  bRoof.rotation.x = 0.06;
  addOutlined(bRoof);

  // Dark unlit booth window + wooden shutter shelf
  const bWin = createRecessedWindow(1.65, 0.92, { trim: '#4f514e', glass: '#262e33', lit: false, mullions: true });
  bWin.position.set(bx, 1.72, bz + 1.24);
  g.add(bWin);
  const shelf = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.08, 0.34),
    new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#6d5c4c', 45) }),
  );
  shelf.position.set(bx, 1.2, bz + 1.42);
  g.add(shelf);

  // Causal runoff streak under booth roof + moss & seam weeds
  const bStreak = createRunoffStreak(0.65, 1.4, 46);
  bStreak.position.set(bx - 0.8, 2.75, bz + 1.24);
  g.add(bStreak);
  const bMoss = createMossBand(2.8, 0.52, 47);
  bMoss.position.set(bx, 0, bz - 1.33);
  bMoss.rotation.y = Math.PI;
  g.add(bMoss);
  const fenceWeeds = createSeamWeeds(10.5, 48);
  fenceWeeds.position.set(0, 0.04, 0.78);
  g.add(fenceWeeds);

  return {
    group: g,
    colliders: [
      [-6.8, 0.25, -0.1, 0.95, 2.9], // left fence (leaves tiny visual sneak gap far west)
      [0.1, 0.25, 6.8, 0.95, 2.9],   // right fence
      [3.2, -3.0, 6.1, -0.3, 3.0],   // guard booth
    ],
  };
}

