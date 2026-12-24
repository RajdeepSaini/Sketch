/* Wren's Hollow — Blueprint v2 Module Integrator
 * Mounts all handcrafted hero landmarks, central neighborhood park, coastal
 * beach & pier, curved cliff wall + walkable ramp road, Site 9 gate,
 * Cliff Shrine, and causal street-life props with world-space colliders. */
import * as THREE from 'three';
import type { Collider } from '../build';
import { Drawing } from '../sketch';
import type { Interactable } from '../town';
import { buildBakery } from './bakery';
import { buildCafe } from './cafe';
import { buildPostOffice } from './postOffice';
import { buildLibrary } from './library';
import { buildCornershop } from './cornershop';
import { buildGreengrocer } from './greengrocer';
import { buildTobisHouse } from './tobisHouse';
import { buildBeachPier } from './beachPier';
import { buildPark } from './park';
import { buildResidentialHouse } from './residential';
import { buildSite9Gate } from './site9Gate';
import { buildSite9Compound } from './site9Compound';
import { buildCliffShrine } from './cliffShrine';
import { buildCliffBackdrop } from './cliffBackdrop';
import { buildDistantBackdrop } from './distantBackdrop';
import { buildCliffRoad, PLATEAU_Y } from './cliffRoad';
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

/** Convert raw MeshLambertMaterials inside procedural modules to Marginalia's
 *  luminous watercolor + pencil-hatch shader (`Drawing.mat`) so every building
 *  shares the exact warm Ghibli palette, fog, and time-of-day mood shift. */
function applyWatercolorShader(draw: Drawing, root: THREE.Group): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshLambertMaterial)) return;
    const hex = '#' + mat.color.getHexString();
    const hasEmissive = mat.emissiveIntensity > 0.55 && mat.emissive.getHex() !== 0;
    obj.material = draw.mat(hex, {
      map: mat.map ?? null,
      side: mat.side,
      wash: mat.map ? 0.96 : 0.9,
      emissive: hasEmissive ? '#' + mat.emissive.getHexString() : undefined,
    });
  });
}

export function mountBlueprintV2Modules(ctx: MountContext): THREE.Group {
  const heroDraw = new Drawing('wrens-hollow:blueprint-v2');
  const root = heroDraw.root;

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

  // Town Square & High Street Hero Buildings (replacing old flat boxes cleanly)
  place('hero:bakery', buildBakery({ seed: 101 }), -10, 0, -44, 0);
  place('hero:cafe', buildCafe({ seed: 505 }), 5, 0, -44, 0);
  place('hero:postOffice', buildPostOffice({ seed: 606 }), 25, 0, -30, -Math.PI / 2);
  place('hero:greengrocer', buildGreengrocer({ seed: 751 }), 25, 0, -14, -Math.PI / 2);
  place('hero:library', buildLibrary({ seed: 711 }), -36.5, 0, -24, Math.PI / 2);
  place('hero:cornershop', buildCornershop({ seed: 731 }), -36, 0, 12.5, Math.PI);

  // Neighborhood Park nestled between river and Ferry Lane hedges
  place('hero:park', buildPark({ seed: 771 }), 69, 0, -29, 0);

  // Tobi's Family House tucked cleanly near quiet east/south edge (clear of houseD & cliff wall)
  place('hero:tobisHouse', buildTobisHouse({ seed: 202 }), 76, 0, 24, -Math.PI / 2);

  // All 4 original residential houses replaced with handcrafted Ghibli variants (zero flat boxes left!)
  place('hero:houseA', buildResidentialHouse({
    seed: 9101, w: 9, d: 8, floors: 2, roof: 'gable', roofH: 2.55,
    wallHex: '#f6ead0', roofHex: '#b5654f', doorHex: '#4f6f8f', shutterHex: '#6f93a8',
    porch: true, flowers: true, balcony: true,
  }), -8, 0, 12.5, Math.PI);
  place('hero:houseB', buildResidentialHouse({
    seed: 9102, w: 10, d: 8.5, floors: 1, roof: 'hip', roofH: 2.35,
    wallHex: '#d8e3e6', roofHex: '#8a6f5c', doorHex: '#b8604a', shutterHex: '#b8604a',
    flowers: true,
  }), 8.2, 0, 13, Math.PI);
  place('hero:houseC', buildResidentialHouse({
    seed: 9103, w: 10, d: 8.5, floors: 2, roof: 'gableFront', roofH: 2.7,
    wallHex: '#efd9c0', roofHex: '#6c7f72', doorHex: '#8d5a70', shutterHex: '#7f9a7a',
    porch: true, timber: true,
  }), -50, 0, -13, 0);
  place('hero:houseD', buildResidentialHouse({
    seed: 9104, w: 9.5, d: 8, floors: 1, roof: 'gable', roofH: 2.6,
    wallHex: '#f1e6c9', roofHex: '#9c5f55', doorHex: '#5f8a6f', shutterHex: '#5f8a6f',
    porch: true, flowers: true,
  }), 72, 0, 12.5, Math.PI);

  // Extra Blueprint v2 neighborhood infill (dense town + eerie abandoned house near cliff climb!)
  place('infill:westHouse', buildResidentialHouse({
    seed: 9105, w: 8.8, d: 7.8, floors: 2, roof: 'hip', roofH: 2.25,
    wallHex: '#eadbc8', roofHex: '#7a6f6a', doorHex: '#5e7685', shutterHex: '#5e7685',
    flowers: true,
  }), -62, 0, 12.5, Math.PI);
  place('infill:southSquare', buildResidentialHouse({
    seed: 9106, w: 9.2, d: 8.0, floors: 2, roof: 'gable', roofH: 2.5,
    wallHex: '#e7e2d1', roofHex: '#9e6b54', doorHex: '#6c8564', shutterHex: '#6c8564',
    balcony: true, timber: true,
  }), -12, 0, 28, -Math.PI / 2);
  place('infill:abandoned', buildResidentialHouse({
    seed: 9107, w: 8.8, d: 7.8, floors: 2, roof: 'gableFront', roofH: 2.55,
    wallHex: '#b8b2a6', roofHex: '#4f5557', doorHex: '#3f3b38', shutterHex: '#484a48',
  }), 91, 0, -44, -Math.PI / 2);

  // Western Hangout Beach & Wooden Pier + ocean water plane (Blueprint v2)
  place('hero:beachPier', buildBeachPier({ seed: 303 }), -104, 0, 4, 0);

  // Curved Eastern Cliff Wall, Distant Coastal Headlands, Bus Stop & Walkable Ramp -> Plateau
  root.add(buildCliffBackdrop(909));
  root.add(buildDistantBackdrop(1200));
  root.add(buildCliffRoad(850));

  // Elevated Cliffside Landmarks (Site 9 Gate + Wing C Research Compound + Cliff Shrine Overlook)
  place('hero:site9Gate', buildSite9Gate({ seed: 404 }), 109, PLATEAU_Y, -32, -Math.PI / 2);
  place('hero:site9Compound', buildSite9Compound({ seed: 990 }), 121, PLATEAU_Y, -32, -Math.PI / 2);
  place('hero:cliffShrine', buildCliffShrine({ seed: 707 }), 103, PLATEAU_Y, 8, 0);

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
    vendingPos: [-42.2, 8.2, Math.PI],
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

  // Non-quest flavor interactables (quests.ts owns Granddad, Vending, Notice Board, Tuner, Site 9 Gate)
  ctx.addInteractable({
    pos: new THREE.Vector3(70.5, 1, 24),
    radius: 3.2,
    label: 'stand on Tobi’s front step',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'Home. Smells like tea and cedar.', 3.8);
    },
  });

  ctx.addInteractable({
    pos: new THREE.Vector3(69, 1, -29),
    radius: 3.6,
    label: 'listen to the park fountain',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'Cool water echoing off mossy stone. Used to spend whole afternoons on those swings.', 4.5);
    },
  });

  ctx.addInteractable({
    pos: new THREE.Vector3(-124, 0.7, 10),
    radius: 4.5,
    label: 'look out from the end of the pier',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'Salt wind, calm waves. Look back east and the cliff wall swallows half the sky.', 4.8);
    },
  });

  ctx.addInteractable({
    pos: new THREE.Vector3(16, 0.8, 4.9),
    radius: 3.2,
    label: 'check the bus timetable',
    act: () => {
      ctx.pageSound();
      ctx.say('Tobi', 'Last bus out of Wren’s Hollow leaves at 18:40. Paper’s yellowed at every corner.', 4.5);
    },
  });

  // Expose tiny local QA warp? Wait - clean lookup only when __debugTown is used
  applyWatercolorShader(heroDraw, root);
  heroDraw.setAmount(1);
  heroDraw.radius.value = 1e6;
  ctx.scene.add(root);
  return root;
}
