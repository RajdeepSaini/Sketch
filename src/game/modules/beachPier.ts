/* Wren's Hollow — Beach Hangout & Wooden Pier (Hero Landmark Module)
 * Matches Blueprint v2 western shore: wide golden sandy hangout beach,
 * colorful striped umbrellas & beach mats, deck chairs, sand volleyball court,
 * striped-awning drinks kiosk, wide stone promenade steps, painted rowboats,
 * wooden pier with wet-ringed pilings, mooring bollards, and lanterns.
 * Origin (0,0,0) sits at sand/promenade midline; pier extends along -X into bay. */
import * as THREE from 'three';
import {
  type ModuleOptions,
  type ModuleResult,
  rng32,
  makeSandTexture,
  makeWoodPlankTexture,
  makeMossyStoneTexture,
  makeAwningStripeTexture,
  createInkEdges,
  createMossBand,
  createSeamWeeds,
} from './weathering';

function makeUmbrella(colorA: string, colorB: string, seed: number): THREE.Group {
  const r = rng32(seed);
  const ug = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.04, 2.3, 6),
    new THREE.MeshLambertMaterial({ color: '#8f6b48' }),
  );
  pole.position.y = 1.05;
  pole.castShadow = true;
  ug.add(pole);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.45, 0.58, 8, 1, true),
    new THREE.MeshLambertMaterial({ map: makeAwningStripeTexture(colorA, colorB, 8), side: THREE.DoubleSide }),
  );
  canopy.position.y = 2.02;
  canopy.castShadow = true;
  ug.add(canopy);
  ug.rotation.z = (r() - 0.5) * 0.18;
  ug.rotation.x = (r() - 0.5) * 0.12;
  return ug;
}

function makeRowboat(hullHex: string): THREE.Group {
  const bg = new THREE.Group();
  const hullMat = new THREE.MeshLambertMaterial({ color: hullHex });
  const trimMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#8c6a48', 55) });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.52, 1.15), hullMat);
  hull.position.y = 0.26;
  hull.castShadow = true;
  bg.add(hull);
  bg.add(createInkEdges(hull, 35, '#2b241e', 0.55));
  for (const bx of [-0.6, 0.5]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 1.1), trimMat);
    seat.position.set(bx, 0.44, 0);
    bg.add(seat);
  }
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.85, 4), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.position.set(1.9, 0.26, 0);
  bg.add(bow);
  return bg;
}

export function buildBeachPier(opts: ModuleOptions = {}): ModuleResult {
  const r = rng32(opts.seed ?? 303);
  const g = new THREE.Group();
  g.name = 'module:beachPier';

  const sandMat = new THREE.MeshLambertMaterial({ map: makeSandTexture(304, 6, 12) });
  const wetSandMat = new THREE.MeshLambertMaterial({ color: '#c4ae86' });
  const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#9a7b58', 305, 4, 1) });
  const pilingMat = new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#5c4734', 306, 1, 2) });
  const stoneMat = new THREE.MeshLambertMaterial({ map: makeMossyStoneTexture('#aaa394', 307, 6, 1) });
  const kioskAwningMat = new THREE.MeshLambertMaterial({ map: makeAwningStripeTexture('#5c8da0', '#fbf4e6', 7), side: THREE.DoubleSide });

  // Wide sweeping golden sand beach (north-south 56m x east-west 18m)
  const drySand = new THREE.Mesh(new THREE.BoxGeometry(16, 0.45, 56), sandMat);
  drySand.position.set(0, -0.35, 0);
  drySand.receiveShadow = true;
  g.add(drySand);

  // Darker damp sand strip sloping toward tide line (-X)
  const wetSand = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.22, 58), wetSandMat);
  wetSand.position.set(-10.2, -0.56, 0);
  wetSand.rotation.z = 0.04;
  wetSand.receiveShadow = true;
  g.add(wetSand);

  // Shimmering turquoise coastal bay water extending west beneath the wooden pier
  const seaMat = new THREE.MeshLambertMaterial({
    color: '#5fa0ad',
    transparent: true,
    opacity: 0.9,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(52, 130), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-34, -0.58, 0);
  sea.receiveShadow = true;
  g.add(sea);

  // Soft white surf foam ribbons along shoreline
  const foamMat = new THREE.MeshBasicMaterial({ color: '#eef4ef', transparent: true, opacity: 0.72 });
  for (let i = 0; i < 2; i++) {
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(0.55 + i * 0.25, 56), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(-10.8 - i * 1.9, -0.54 + i * 0.01, 0);
    g.add(foam);
  }

  // Seawall retaining edge & wide gentle stone steps down from promenade (+X)
  const seawall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.35, 56), stoneMat);
  seawall.position.set(8.2, -0.18, 0);
  seawall.castShadow = true;
  seawall.receiveShadow = true;
  g.add(seawall);
  g.add(createInkEdges(seawall, 32, '#2b241e', 0.5));

  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 5.6), stoneMat);
    step.position.set(7.35 - i * 0.58, 0.36 - i * 0.16, 2.5);
    step.receiveShadow = true;
    g.add(step);
  }

  // Causal moss along seawall tide base + coastal dune grass tufts ONLY at wall seam
  for (const mz of [-18, -6, 12, 22]) {
    const mb = createMossBand(7.5, 0.48, 310 + Math.abs(mz));
    mb.position.set(7.45, -0.15, mz);
    mb.rotation.y = -Math.PI / 2;
    g.add(mb);
    const dw = createSeamWeeds(6.2, 330 + Math.abs(mz));
    dw.position.set(7.2, -0.12, mz + 0.5);
    dw.rotation.y = -Math.PI / 2;
    g.add(dw);
  }

  // Wooden pier extending WEST (-X) out over the bay with wet-ringed pilings & lanterns
  const pierLen = 22;
  const pierW = 4.2;
  const pierZ = 6;
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.24, pierW), woodMat);
  pierDeck.position.set(-10.5, 0.58, pierZ);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  g.add(pierDeck);
  g.add(createInkEdges(pierDeck, 30, '#2b241e', 0.55));

  // Ramp connecting beach sand smoothly up to pier deck
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, pierW), woodMat);
  ramp.position.set(2.2, 0.22, pierZ);
  ramp.rotation.z = 0.16;
  ramp.receiveShadow = true;
  g.add(ramp);

  for (let px = -20.5; px <= -0.5; px += 4.0) {
    for (const sg of [-1, 1]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.3, 7), pilingMat);
      piling.position.set(px, -0.35, pierZ + sg * (pierW / 2 - 0.15));
      piling.castShadow = true;
      g.add(piling);
      // Wet dark ring right at water line
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.22, 0.45, 7),
        new THREE.MeshLambertMaterial({ color: '#3b372c' }),
      );
      ring.position.set(px, -0.52, piling.position.z);
      g.add(ring);
    }
  }
  // Rope rail posts + warm lantern at pier tip
  const tipMat = new THREE.MeshLambertMaterial({ color: '#454a4a' });
  const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.35, 6), tipMat);
  lPost.position.set(-20.6, 1.82, pierZ + 1.55);
  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.4, 0.32),
    new THREE.MeshLambertMaterial({ color: '#ffd98a', emissive: '#e6a23e', emissiveIntensity: 0.7 }),
  );
  lamp.position.set(-20.6, 3.05, pierZ + 1.55);
  g.add(lPost, lamp);

  // Cozy wooden Beach Kiosk / Ice Cream Shack beside the wide stone steps
  const kiosk = new THREE.Group();
  kiosk.position.set(4.5, -0.12, -2.2);
  const kBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 4.4), new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#f2e6cf', 350) }));
  kBody.position.y = 1.3;
  kBody.castShadow = true;
  kBody.receiveShadow = true;
  kiosk.add(kBody);
  kiosk.add(createInkEdges(kBody, 30, '#2b241e', 0.55));
  const kRoof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.18, 5.1), new THREE.MeshLambertMaterial({ map: makeWoodPlankTexture('#5c7e8c', 351) }));
  kRoof.position.y = 2.68;
  kRoof.rotation.z = 0.08;
  kiosk.add(kRoof);
  const kAwning = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 4.0), kioskAwningMat);
  kAwning.position.set(-2.1, 2.05, 0);
  kAwning.rotation.z = 0.32;
  kiosk.add(kAwning);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 3.4), woodMat);
  counter.position.set(-1.82, 1.15, 0);
  kiosk.add(counter);
  // Small town-side service window & wood trim so rear view from promenade looks lively
  const kWin = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.95, 2.2),
    new THREE.MeshLambertMaterial({ color: '#7ea2b0' }),
  );
  kWin.position.set(1.58, 1.55, 0);
  const kSill = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 2.45), woodMat);
  kSill.position.set(1.66, 1.04, 0);
  kiosk.add(kWin, kSill);
  g.add(kiosk);

  // Hangout Beach Umbrellas + Woven Mats (clustered naturally)
  const spots: Array<[number, number, string, string]> = [
    [-2.5, -13.5, '#d46a5c', '#fbf3e4'],
    [-1.2, -9.2, '#5a94a6', '#fbf3e4'],
    [-3.4, 13.8, '#dfb254', '#fbf3e4'],
    [-0.5, 17.5, '#6d9b72', '#fbf3e4'],
  ];
  spots.forEach(([x, z, c1, c2], i) => {
    const u = makeUmbrella(c1, c2, 400 + i);
    u.position.set(x, -0.14, z);
    g.add(u);
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.03, 1.2),
      new THREE.MeshLambertMaterial({ color: c1 }),
    );
    mat.position.set(x + (r() - 0.5) * 0.6, -0.11, z + 0.9);
    mat.rotation.y = (r() - 0.5) * 0.45;
    g.add(mat);
  });

  // Sand Volleyball Court (southern wide curve)
  const netZ = 21.5;
  const vPostMat = new THREE.MeshLambertMaterial({ color: '#78624b' });
  for (const sg of [-1, 1]) {
    const vp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.3, 6), vPostMat);
    vp.position.set(-1.8 + sg * 3.8, 0.98, netZ);
    g.add(vp);
  }
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 0.85),
    new THREE.MeshBasicMaterial({ color: '#ece6d8', transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
  );
  net.position.set(-1.8, 1.65, netZ);
  g.add(net);

  // Two painted rowboats pulled up onto northern sand
  const boat1 = makeRowboat('#5e8294');
  boat1.position.set(-2.6, -0.12, -21.5);
  boat1.rotation.y = 0.22;
  const boat2 = makeRowboat('#c46856');
  boat2.position.set(-1.2, -0.12, -18.5);
  boat2.rotation.y = -0.14;
  g.add(boat1, boat2);

  // Driftwood log near south tide line
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 3.8, 6), pilingMat);
  log.position.set(-6.4, -0.22, 16.2);
  log.rotation.set(0.05, 0.45, Math.PI / 2);
  g.add(log);

  return {
    group: g,
    colliders: [
      [2.8, -4.5, 6.2, 0.1, 2.8], // kiosk
    ],
  };
}
