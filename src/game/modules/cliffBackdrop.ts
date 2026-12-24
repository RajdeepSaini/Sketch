/* Wren's Hollow — Curved Eastern Cliff Wall & Forest Backdrop (Blueprint v2)
 * Looms along the entire eastern (right) edge of town (+X), rising steeply
 * toward the pine forest plateau where Site 9 sits hidden above Wren's Hollow.
 * Causal details: stratified rock faces, weep-hole damp streaks, retaining base,
 * clustered pine trees crowning the rim. */
import * as THREE from 'three';
import {
  rng32,
  makeMossyStoneTexture,
  makeStoneWallTexture,
  createInkEdges,
  createMossBand,
  createRunoffStreak,
} from './weathering';

export function buildCliffBackdrop(seed = 909): THREE.Group {
  const r = rng32(seed);
  const g = new THREE.Group();
  g.name = 'module:cliffBackdrop';

  const rockMat = new THREE.MeshLambertMaterial({ map: makeStoneWallTexture('#8a8275', 910, 2, 2) });
  const topMat = new THREE.MeshLambertMaterial({ color: '#6b8455' });
  const retainMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#969083', 911, 4, 1) });
  const pineMatA = new THREE.MeshLambertMaterial({ color: '#3b573b' });
  const pineMatB = new THREE.MeshLambertMaterial({ color: '#2e4732' });
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#543f2f' });

  // Curved arc running north-to-south on the east edge (x ≈ 92..106)
  const segments = 11;
  for (let i = 0; i < segments; i++) {
    const t = i / (segments - 1);
    const z = -88 + t * 176;
    const curve = Math.sin(t * Math.PI);
    const x = 104 + (1 - curve) * 12 + (r() - 0.5) * 3.0;
    // Keep cliff crag tops flush BELOW PLATEAU_Y (12.2) across the playable plateau zone
    // so Tobi, Site 9 Gate, and Cliff Shrine never clip inside a taller rock cap!
    const onPlateau = z >= -64 && z <= 18;
    const h = onPlateau ? 11.45 : 12.2 + r() * 3.5;
    const w = 16 + r() * 6;
    const d = 20;

    // Stepped rock crag (stop below plateau cap so grass/pavement never gets buried)
    const crag = new THREE.Mesh(new THREE.BoxGeometry(w, h + 2.5, d), rockMat);
    crag.position.set(x, (h - 2.5) / 2, z);
    crag.rotation.y = onPlateau ? 0 : (r() - 0.5) * 0.28;
    crag.castShadow = true;
    crag.receiveShadow = true;
    g.add(crag);
    g.add(createInkEdges(crag, 32, '#24201c', 0.52));

    // Grassy plateau cap only outside the flat walkable plateau slab (avoids z-fighting/burial)
    if (!onPlateau) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.7, d + 1.2), topMat);
      cap.position.set(x + 0.8, h + 0.2, z);
      cap.rotation.y = crag.rotation.y;
      cap.receiveShadow = true;
      g.add(cap);
    }

    // Retaining wall strip & moss + runoff streak on town-facing (-X) base
    if (i > 1 && i < segments - 1) {
      const rw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, d * 0.9), retainMat);
      rw.position.set(x - w / 2 - 0.3, 1.0, z);
      rw.rotation.y = crag.rotation.y;
      g.add(rw);
      const mb = createMossBand(d * 0.75, 0.75, 920 + i);
      mb.position.set(x - w / 2 - 1.02, 0.1, z);
      mb.rotation.y = -Math.PI / 2;
      g.add(mb);
      const st = createRunoffStreak(0.65, 2.2, 940 + i);
      st.position.set(x - w / 2 - 1.04, 2.2, z + (r() - 0.5) * 5);
      st.rotation.y = -Math.PI / 2;
      g.add(st);
    }

    // Pine forest cluster crowning the cliff rim (keep clearings for Site 9 Gate, Shrine & Road Out!)
    const trees = 4 + Math.floor(r() * 3);
    for (let k = 0; k < trees; k++) {
      const tx = x - w * 0.15 + r() * w * 0.95;
      const tz = z + (r() - 0.5) * (d * 0.85);
      // Clearings: Site 9 Gate/branch apron, Wing C Compound, Cliff Shrine overlook, and climbing Road Out
      if (tx < 130 && tz > -47 && tz < -20) continue;
      if (tx < 110 && tz > 1 && tz < 15) continue;
      if (tz > -64 && tz < -51) continue;
      const th = 5.2 + r() * 4.2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, th * 0.45, 5), trunkMat);
      trunk.position.set(tx, h + 0.4 + th * 0.2, tz);
      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.9 + r() * 0.6, th * 0.55, 6), r() > 0.5 ? pineMatA : pineMatB);
      cone1.position.set(tx, h + 0.4 + th * 0.48, tz);
      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.35 + r() * 0.4, th * 0.48, 6), r() > 0.5 ? pineMatB : pineMatA);
      cone2.position.set(tx, h + 0.4 + th * 0.78, tz);
      g.add(trunk, cone1, cone2);
    }
  }

  return g;
}
