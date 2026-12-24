/* Wren's Hollow — Distant Coastal Backdrop & Street Furniture Accent
 * Layer 2 scenic depth (zero gameplay cost): low misty headlands framing
 * the north/south sea horizon + a cozy weathered coastal Bus Stop shelter
 * along High Street hinting that Wren's Hollow connects to the outside world. */
import * as THREE from 'three';
import {
  rng32,
  makeWoodPlankTexture,
  makeMossyStoneTexture,
  createInkEdges,
  createSeamWeeds,
} from './weathering';

export function buildDistantBackdrop(seed = 1200): THREE.Group {
  const r = rng32(seed);
  const g = new THREE.Group();
  g.name = 'module:distantBackdrop';

  // Soft distant coastal headland silhouettes across the far north/south bay edges
  const hillMat = new THREE.MeshLambertMaterial({ color: '#7e918b' });
  const ridges: Array<[number, number, number, number, number]> = [
    [-135, -88, 42, 16, 26],
    [-112, -102, 34, 11, 22],
    [-138, 92, 46, 14, 28],
    [-108, 108, 36, 10, 22],
  ];
  for (const [x, z, w, h, d] of ridges) {
    const geo = new THREE.ConeGeometry(w * 0.65, h, 7);
    geo.scale(1.15, 1, d / w);
    const m = new THREE.Mesh(geo, hillMat);
    m.position.set(x, h * 0.35 - 1.2, z);
    m.rotation.y = r() * Math.PI;
    g.add(m);
  }

  // Cozy weathered Bus Stop shelter on High Street (south edge, east of Main St)
  const stop = new THREE.Group();
  stop.position.set(16, 0.1, 4.9);
  const wood = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#6f5641', 1201) });
  const stone = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#969086', 1202) });
  const roofMat = new THREE.MeshLambertMaterial({ color: '#4f646e' });

  const back = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 0.16), wood);
  back.position.set(0, 1.1, 0.72);
  back.castShadow = true;
  g.add(stop);
  stop.add(back);
  stop.add(createInkEdges(back, 32, '#24201c', 0.55));
  for (const sx of [-1.75, 1.75]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.25, 0.12), wood);
    post.position.set(sx, 1.12, -0.62);
    stop.add(post);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.16, 1.95), roofMat);
  roof.position.set(0, 2.32, 0.05);
  roof.rotation.x = 0.08;
  stop.add(roof);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.44), stone);
  bench.position.set(0, 0.46, 0.38);
  stop.add(bench);

  // Classic round coastal bus-stop sign pole
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.045, 2.45, 6),
    new THREE.MeshLambertMaterial({ color: '#4b4f52' }),
  );
  pole.position.set(-2.35, 1.22, -0.55);
  const sign = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12),
    new THREE.MeshLambertMaterial({ color: '#c45b44' }),
  );
  sign.rotation.x = Math.PI / 2;
  sign.position.set(-2.35, 2.3, -0.55);
  stop.add(pole, sign);

  const weeds = createSeamWeeds(3.6, 1203);
  weeds.position.set(0, 0, 0.88);
  stop.add(weeds);

  return g;
}

