/* Wren's Hollow — Micro-Storytelling Causal Props (Batch 8)
 * Adds the small human touches that bring an anime coastal town to life:
 *   • Sagging festoon string lights draped between Bakery & The Linnet Café
 *   • 2 cozy wooden morning market stalls beside the Town Square well
 *   • Corner curb storm-drain grates along High Street intersections
 *   • Red coastal fire hydrant & utility bollards
 *   • Smooth tide-line boulders & wooden beach deck chairs under umbrellas */
import * as THREE from 'three';
import {
  rng32,
  makeWoodPlankTexture,
  makeAwningStripeTexture,
  makeMossyStoneTexture,
  createInkEdges,
  createCatenaryWire,
} from './weathering';

export function buildTownDetails(seed = 1400): THREE.Group {
  const r = rng32(seed);
  const g = new THREE.Group();
  g.name = 'module:townDetails';

  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#8c6b4d', 1401) });
  const ironMat = new THREE.MeshLambertMaterial({ color: '#3b3e40' });
  const boulderMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#8f8b80', 1402, 2, 1) });
  const bulbMat = new THREE.MeshLambertMaterial({
    color: '#ffe099',
    emissive: '#f2b14b',
    emissiveIntensity: 0.78,
  });

  // 1. Sagging festoon string lights across Town Square (between Bakery & Linnet Café corners!)
  const wireA = new THREE.Vector3(-4.5, 4.3, -39.6);
  const wireB = new THREE.Vector3(-0.6, 4.4, -39.6);
  g.add(createCatenaryWire(wireA, wireB, 0.55, '#2b251f', 0.02));
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const p = new THREE.Vector3().lerpVectors(wireA, wireB, t);
    p.y -= 0.55 * 4 * t * (1 - t) + 0.08;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 5), bulbMat);
    bulb.position.copy(p);
    g.add(bulb);
  }
  // Longer diagonal festoon greeting visitors entering Town Square from south
  const fA = new THREE.Vector3(-9.5, 4.1, -33.0);
  const fB = new THREE.Vector3(9.5, 4.1, -33.0);
  g.add(createCatenaryWire(fA, fB, 1.05, '#2b251f', 0.02));
  for (let i = 1; i <= 9; i++) {
    const t = i / 10;
    const p = new THREE.Vector3().lerpVectors(fA, fB, t);
    p.y -= 1.05 * 4 * t * (1 - t) + 0.09;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 5), bulbMat);
    bulb.position.copy(p);
    g.add(bulb);
  }

  // 2. Two cozy morning market stalls framing Town Square beside the Well
  const stalls: Array<[number, number, number, string]> = [
    [-11.5, -28.5, 0.12, '#c86e54'],
    [11.8, -28.0, -0.14, '#5a8a78'],
  ];
  for (const [sx, sz, ry, stripeHex] of stalls) {
    const st = new THREE.Group();
    st.position.set(sx, 0.1, sz);
    st.rotation.y = ry;
    const canopyMat = new THREE.MeshLambertMaterial({
      map: makeAwningStripeTexture(stripeHex, '#fbf3e2', 7),
      side: THREE.DoubleSide,
    });
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.25), woodMat);
    table.position.y = 0.42;
    table.castShadow = true;
    table.receiveShadow = true;
    st.add(table);
    st.add(createInkEdges(table, 32, '#28231e', 0.52));
    for (const px of [-1.22, 1.22]) {
      for (const pz of [-0.56, 0.56]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.35, 0.08), woodMat);
        post.position.set(px, 1.18, pz);
        st.add(post);
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.07, 1.7), canopyMat);
    roof.position.set(0, 2.4, 0.08);
    roof.rotation.x = 0.18;
    st.add(roof);
    // Goods crates sitting naturally atop stall
    for (let k = 0; k < 3; k++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.24, 0.44),
        new THREE.MeshLambertMaterial({ color: ['#df9a52', '#c85a4c', '#7fa162'][(k + Math.round(Math.abs(sx))) % 3] }),
      );
      box.position.set(-0.7 + k * 0.7, 0.96, (r() - 0.5) * 0.2);
      box.rotation.y = (r() - 0.5) * 0.18;
      st.add(box);
    }
    g.add(st);
  }

  // 3. Curb storm-drain grates along High Street corners (causal rain drainage!)
  const drains: Array<[number, number]> = [
    [-31, 2.8], [-20, -2.8], [-15, 2.8], [13, -2.8], [38, 2.8], [76, -2.8],
  ];
  for (const [dx, dz] of drains) {
    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, 0.52), ironMat);
    grate.position.set(dx, 0.018, dz);
    g.add(grate);
  }

  // 4. Classic red corner fire hydrants on High Street & Square edge
  const hydMat = new THREE.MeshLambertMaterial({ color: '#b53c32' });
  for (const [hx, hz] of [[-18.2, 3.6], [20.5, -6.8]]) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.68, 8), hydMat);
    body.position.set(hx, 0.44, hz);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), hydMat);
    cap.position.set(hx, 0.78, hz);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 6), hydMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(hx, 0.6, hz);
    g.add(body, cap, arm);
  }

  // 5. Smooth rounded coastal boulders framing the sandy beach north & south edges
  const boulders: Array<[number, number, number]> = [
    [-112, -16, 1.35], [-110.5, -18.5, 0.85], [-111.5, 25, 1.45], [-109.5, 27.5, 0.95],
  ];
  for (const [bx, bz, rad] of boulders) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), boulderMat);
    m.scale.set(1.25, 0.62, 1.0);
    m.position.set(bx, -0.32 + rad * 0.2, bz);
    m.rotation.set(r() * 0.3, r() * Math.PI, r() * 0.3);
    g.add(m);
    g.add(createInkEdges(m, 34, '#29231d', 0.45));
  }

  // 6. Wooden beach deck chairs tucked beside umbrellas
  const chairSpots: Array<[number, number, number]> = [
    [-106.5, -9.2, -1.35],
    [-107.6, -5.0, -1.72],
    [-105.0, 21.8, -1.2],
  ];
  for (const [cx, cz, ry] of chairSpots) {
    const ch = new THREE.Group();
    ch.position.set(cx, -0.11, cz);
    ch.rotation.y = ry;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 1.15), woodMat);
    seat.position.set(0, 0.32, 0);
    seat.rotation.x = -0.12;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.72), woodMat);
    back.position.set(0, 0.6, -0.62);
    back.rotation.x = 0.82;
    ch.add(seat, back);
    g.add(ch);
  }

  return g;
}

