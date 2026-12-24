/* Wren's Hollow — Blueprint v2 Module Integrator
 * Mounts all handcrafted hero landmarks, coastal beach & pier, cliff backdrop,
 * and causal street-life props into TownScene with proper world-space colliders
 * and story-linked interactables. */
import * as THREE from 'three';
import type { Collider } from '../build';
import type { Interactable } from '../town';
import { buildBakery } from './bakery';
import { buildCafe } from './cafe';
import { buildPostOffice } from './postOffice';
import { buildTobisHouse } from './tobisHouse';
import { buildBeachPier } from './beachPier';
import { buildSite9Gate } from './site9Gate';
import { buildCliffShrine } from './cliffShrine';
import { buildCliffBackdrop } from './cliffBackdrop';
import { buildStreetLife } from './streetLife';
import type { ModuleResult } from './weathering';

export interface MountContext {
  scene: THREE.Scene;
  colliders: Collider[];
  walkH: (x: number, z: number) => number;
  addInteractable: (i: Interactable) => () => void;
  say: (who: string, line: string, dur?: number) => void;
  pageSound: () => void;
}

function registerLocalColliders(
  out: Collider[],
  local: ModuleResult['colliders'],
  pos: THREE.Vector3,
  rotY: number,
  tag: string,
): void {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  for (const [x0, z0, x1, z1, maxY] of local) {
    const corners: Array<[number, number]> = [
      [x0, z0], [x1, z0], [x1, z1], [x0, z1],
    ];
    let mnX = Infinity, mxX = -Infinity, mnZ = Infinity, mxZ = -Infinity;
    for (const [cx, cz] of corners) {
      const wx = pos.x + cx * cos + cz * sin;
      const wz = pos.z - cx * sin + cz * cos;
      if (wx < mnX) mnX = wx;
      if (wx > mxX) mxX = wx;
      if (wz < mnZ) mnZ = wz;
      if (wz > mxZ) mxZ = wz;
    }
    out.push({
      min: new THREE.Vector3(mnX, pos.y - 1.5, mnZ),
      max: new THREE.Vector3(mxX, pos.y + maxY, mxZ),
      on: true,
      cam: maxY > 1.8,
      move: true,
      tag,
    });
  }
}

export function mountBlueprintV2Modules(ctx: MountContext): THREE.Group {
  const root = new THREE.Group();
  root.name = 'wrens-hollow:blueprint-v2';

  const place = (
    name: string,
    res: ModuleResult,
    x: number,
    y: number,
    z: number,
    rotY = 0,
  ) => {
    res.group.position.set(x, y, z);
    res.group.rotation.y = rotY;
    root.add(res.group);
    registerLocalColliders(ctx.colliders, res.colliders, res.group.position, rotY, name);
  };

  // Replace flat placeholder Bakery, Café, and Post Office at exact Town Square coords
  place('hero:bakery', buildBakery({ seed: 101 }), -10, 0, -44, 0);
  place('hero:cafe', buildCafe({ seed: 505 }), 5, 0, -44, 0);
  place('hero:postOffice', buildPostOffice({ seed: 606 }), 25, 0, -30, -Math.PI / 2);

  // Tobi's Family House tucked cleanly near quiet east/south edge (clear of houseD & cliff wall)
  place('hero:tobisHouse', buildTobisHouse({ seed: 202 }), 76, 0, 24, -Math.PI / 2);

  // Western Hangout Beach & Wooden Pier (Blueprint v2)
  place('hero:beachPier', buildBeachPier({ seed: 303 }), -104, 0, 4, 0);

  // Curved Eastern Cliff Wall & Pine Forest Backdrop
  root.add(buildCliffBackdrop(909));

  // Cliffside Landmarks (Site 9 Gate + Cliff Shrine Overlook on elevated eastern rim)
  place('hero:site9Gate', buildSite9Gate({ seed: 404 }), 109, 12.2, -32, -Math.PI / 2);
  place('hero:cliffShrine', buildCliffShrine({ seed: 707 }), 103, 12.4, 8, 0);

  // Causal Street Life: Utility poles w/ sagging power lines, benches, 12.4 Hz vending machine
  const street = buildStreetLife({
    walkH: ctx.walkH,
    polePositions: [
      [-64, -4.6], [-42, -4.6], [-18, -4.6], [8, -4.6], [32, -4.6],
      [68, -4.6], [83, -4.6],
    ],
    benchPositions: [
      [-6, -22, Math.PI / 2],
      [6, -22, -Math.PI / 2],
      [-94, 16, Math.PI / 2],
    ],
    vendingPos: [-39.5, 6.2, Math.PI],
  });
  root.add(street.group);
  for (const [x0, z0, x1, z1, maxY] of street.colliders) {
    ctx.colliders.push({
      min: new THREE.Vector3(x0, -1, z0),
      max: new THREE.Vector3(x1, maxY, z1),
      on: true,
      cam: false,
      move: true,
      tag: 'street',
    });
  }

  // Story-linked interactables tying Wren's Hollow straight to Site 9 lore
  ctx.addInteractable({
    pos: new THREE.Vector3(-39.5, 1, 6.2),
    radius: 2.8,
    label: 'listen to the vending machine',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'It hums a steady low tone beneath the bulbs. Almost like a tuned station — 12.4 Hz.', 5);
    },
  });

  ctx.addInteractable({
    pos: new THREE.Vector3(19.5, 1, -26.8),
    radius: 3.4,
    label: 'read the notice board',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'Clock hands stuck near 3:12. Tucked under newer flyers: a faded "SITE 9 — RELOCATION" notice.', 5);
    },
  });

  ctx.addInteractable({
    pos: new THREE.Vector3(70.5, 1, 24),
    radius: 3.8,
    label: 'stand on the front step',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'Home. Granddad still keeps his old night-shift key ring somewhere inside.', 5);
    },
  });

  ctx.addInteractable({
    pos: new THREE.Vector3(103, 12.8, -32),
    radius: 4.5,
    label: 'inspect Site 9 gate',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'Sealed years ago… yet the left chain-link panel bends loose if someone slips through.', 5);
    },
  });

  ctx.addInteractable({
    pos: new THREE.Vector3(100, 12.8, 8),
    radius: 4.0,
    label: 'look out over Wren’s Hollow',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'Every roof, the bridge, the pier, and the sea past it. Quiet from up here.', 5);
    },
  });

  ctx.scene.add(root);
  return root;
}
