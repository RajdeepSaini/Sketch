/* Wren's Hollow — vegetation: trees, hedges, grass tufts, reeds.
 *
 * Stage 1 uses this for the town's greenery. The same generators are meant to
 * be reused for the night forest road in Stage 5 (not built yet). */
import * as THREE from 'three';
import type { Collider } from './build';
import {
  BRIDGES, BUILDINGS, CHUNK, COBBLE, GRASS, HEDGES, PAL, WORLD,
  footprint, groundH, mulberry, riverX, surfaceAt, walkH,
  type Hedge, type Layers, type PartOpts,
} from './townBuild';

export type TreeKind = 'round' | 'blossom' | 'pine' | 'poplar' | 'bush';
export interface Tree { x: number; z: number; s: number; kind: TreeKind; seed: number }

const GREENS = ['#93c26c', '#84b562', '#a2cc78'];
const PINKS = ['#f4b8c6', '#f8cdd6', '#eea2b6'];
const PINES = ['#6a9a6e', '#5d8d68'];
const TRUNK = '#9a7c60';

/** Deterministic tree placement for the whole town. */
export function scatterTrees(): Tree[] {
  const rng = mulberry(4242);
  const out: Tree[] = [
    { x: -12, z: -14, s: 1.15, kind: 'blossom', seed: 11 }, { x: 13, z: -14.5, s: 1.05, kind: 'blossom', seed: 12 },
    { x: -12, z: -31, s: 1.1, kind: 'round', seed: 13 }, { x: 13, z: -31, s: 1.0, kind: 'round', seed: 14 },
  ];
  const clear = (x: number, z: number, r: number, minD: number) => {
    if (x < WORLD.x0 + 3 || x > WORLD.x1 - 3 || z < WORLD.z0 + 3 || z > WORLD.z1 - 3) return false;
    for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (surfaceAt(x + dx, z + dz) !== GRASS) return false;
    if (Math.abs(x - riverX(z)) < 9) return false;
    for (const b of BRIDGES) if (Math.abs(x - b.cx) < b.half + 2 && Math.abs(z - b.cz) < b.cutZ + 2) return false;
    for (const b of BUILDINGS) { const f = footprint(b, 3.2); if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return false; }
    for (const h of HEDGES) if (x > h.x0 - 1.6 && x < h.x1 + 1.6 && z > h.z0 - 1.6 && z < h.z1 + 1.6) return false;
    // Keep hero Park center, Tobi's House yard, Cliff Road, eastern plateau (Site 9/Shrine), and Beach clear
    if (x > 60 && x < 78 && z > -39 && z < -19) return false;
    if (x > 61 && x < 86 && z > 15 && z < 32) return false;
    if (x > -69 && x < -55 && z > 6 && z < 19) return false;
    if (x > -19 && x < -5 && z > 22 && z < 35) return false;
    if (x > 85 && x < 98 && z > -50 && z < -37) return false;
    if (x > 62 && x < 120 && z > -65 && z < -52) return false;
    if (x > 92) return false; // eastern cliff plateau & Site 9 owned by cliffBackdrop pines
    if (x < -90) return false; // wide open sandy beach & bay!
    // Clearances for dense neighborhood expansion lots (apartments + 10 infill houses)
    const denseLots: Array<[number, number, number, number]> = [
      [10, 27, 7, 5.5], [28, 27, 6, 7], [-60, -34, 6.5, 5.5], [-44, -46, 6, 5.5],
      [-60, -47, 6, 5.5], [22, -48, 6, 5.5], [2, -70, 6.5, 5.5], [-86, -24, 6, 6],
      [-86, -38, 6, 6], [-86, 26, 6, 6], [-6, 51, 6.5, 5.5], [10, 51, 6.5, 5.5],
    ];
    for (const [lx, lz, hw, hd] of denseLots) if (Math.abs(x - lx) < hw && Math.abs(z - lz) < hd) return false;
    for (const o of out) if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < minD * minD) return false;
    return true;
  };
  for (let i = 0; i < 3800; i++) {
    const x = WORLD.x0 + rng() * (WORLD.x1 - WORLD.x0), z = WORLD.z0 + rng() * (WORLD.z1 - WORLD.z0);
    const edge = Math.min(1, Math.max(0, Math.max((Math.abs(x) - 84) / 28, (Math.abs(z) - 66) / 28)));
    const dr = Math.abs(x - riverX(z));
    const park = x > riverX(z) + 9 && x < 80 && z > -54 && z < -8;
    const dens = Math.max(0.09, edge * 0.95, park ? 0.5 : 0, dr > 9 && dr < 16 ? 0.42 : 0);
    const k = rng(), sc = 0.8 + rng() * 0.6, seed = Math.floor(rng() * 1e6);
    if (rng() > dens) continue;
    let kind: TreeKind;
    if (edge > 0.25) kind = k < 0.45 ? 'pine' : k < 0.85 ? 'round' : 'poplar';
    else if (park) kind = k < 0.32 ? 'blossom' : k < 0.85 ? 'round' : 'bush';
    else kind = k < 0.55 ? 'round' : k < 0.75 ? 'bush' : k < 0.87 ? 'blossom' : 'poplar';
    if (clear(x, z, kind === 'bush' ? 1.2 : 1.9, kind === 'bush' ? 2.6 : 3.8)) out.push({ x, z, s: sc, kind, seed });
  }
  return out;
}

export function registerForestColliders(trees: Tree[], out: Collider[]): void {
  for (const t of trees) {
    const r = surfaceAt(t.x, t.z) === COBBLE ? 1.2 : t.kind === 'bush' ? 0.55 * t.s : 0.3 * t.s;
    out.push({ min: new THREE.Vector3(t.x - r, -2, t.z - r), max: new THREE.Vector3(t.x + r, 3, t.z + r), on: true, cam: false, move: true, tag: 'tree' });
  }
}

export function buildTree(L: Layers, t: Tree): void {
  const rng = mulberry(t.seed), { base, detail } = L, s = t.s;
  const planter = surfaceAt(t.x, t.z) === COBBLE;
  const y = walkH(t.x, t.z) - 0.05 + (planter ? 0.35 : 0);
  /* canopies shade by their own form; receiving the shadow map on such coarse masses only bands */
  const hull: PartOpts = { pen: 'props', lines: 'hull', hullPx: 2.4, receive: false };
  const trunkO: PartOpts = { pen: 'props', lines: 'hull', hullPx: 2 };
  if (planter) {
    base.cyl(1.15, 1.2, 0.5, t.x, y - 0.12, t.z, PAL.stone, { pen: 'furniture', angle: 40 }, 14);
    base.cyl(1.0, 1.0, 0.06, t.x, y + 0.13, t.z, '#9c8468', { lines: 'none', cast: false }, 14);
  }
  const blob = (r: number, x: number, yy: number, z: number, sy: number, color: string) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(1, sy, 1);
    base.add(g, color, hull, base.place(x, yy, z, rng() * 3, rng() * 3, 0));
    /* a couple of leaf scribbles on the outside of each mass (near detail only) */
    for (let k = 0; k < 2; k++) {
      const th = rng() * 6.28, ph = 0.3 + rng() * 0.9;
      const d = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
      const u = new THREE.Vector3(-Math.sin(th), 0, Math.cos(th)), v = new THREE.Vector3().crossVectors(d, u);
      const pts: number[] = [];
      for (let a = 0; a <= 4; a++) {
        const an = -1.2 + a * 0.6, p = d.clone().addScaledVector(u, Math.sin(an) * 0.34).addScaledVector(v, Math.cos(an) * 0.2 - 0.2).normalize().multiplyScalar(r * 1.03);
        pts.push(x + p.x, yy + p.y * sy, z + p.z);
      }
      detail.poly('details', pts);
    }
  };
  if (t.kind === 'round' || t.kind === 'blossom') {
    const pal = t.kind === 'round' ? GREENS : PINKS, h = (2.3 + rng() * 0.9) * s;
    base.cyl(0.13 * s, 0.22 * s, h + 0.6, t.x, y + (h + 0.6) / 2, t.z, TRUNK, trunkO, 7, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.08);
    const n = 3 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + rng(), rad = i === 0 ? 0 : (0.75 + rng() * 0.4) * s, r = (i === 0 ? 1.65 : 1.15 + rng() * 0.35) * s;
      blob(r, t.x + Math.cos(a) * rad, y + h + (i === 0 ? 0.9 * s : (0.2 + rng() * 0.7) * s), t.z + Math.sin(a) * rad, 0.86, pal[Math.floor(rng() * pal.length)]);
    }
  } else if (t.kind === 'pine') {
    base.cyl(0.1 * s, 0.17 * s, 1.5 * s, t.x, y + 0.75 * s, t.z, TRUNK, trunkO, 6);
    const tiers = [[1.55, 2.1, 1.1], [1.2, 1.9, 2.3], [0.8, 1.7, 3.5]];
    for (const [r, hh, yy] of tiers) {
      const g = new THREE.ConeGeometry(r * s, hh * s, 8, 1, false);
      base.add(g, PINES[Math.floor(rng() * 2)], hull, base.place(t.x, y + (yy + hh / 2) * s, t.z, 0, rng() * 3, 0));
    }
  } else if (t.kind === 'poplar') {
    base.cyl(0.11 * s, 0.17 * s, 1.6 * s, t.x, y + 0.8 * s, t.z, TRUNK, trunkO, 6);
    blob(0.95 * s, t.x, y + 3.5 * s, t.z, 2.7, GREENS[Math.floor(rng() * 3)]);
  } else {
    const n = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.28, rad = i === 0 ? 0 : 0.5 * s;
      blob((0.6 + rng() * 0.3) * s, t.x + Math.cos(a) * rad, y + 0.45 * s, t.z + Math.sin(a) * rad, 0.8, GREENS[Math.floor(rng() * 3)]);
    }
  }
}

export function buildHedge(L: Layers, h: Hedge, rng: () => number): void {
  const sx = h.x1 - h.x0, sz = h.z1 - h.z0, cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, y0 = walkH(cx, cz) - 0.04;
  const g = new THREE.BoxGeometry(sx, h.h, sz, Math.max(1, Math.round(sx / 0.7)), 2, Math.max(1, Math.round(sz / 0.7)));
  const p = g.attributes.position as THREE.BufferAttribute;
  const f = (x: number, y: number, z: number, k: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 11.1) * 43758.5453; return v - Math.floor(v) - 0.5; };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < -h.h / 2 + 0.01) continue;
    p.setXYZ(i, x + f(x, y, z, 1) * 0.16, y + f(x, y, z, 2) * 0.16 + (y > 0.01 ? 0.03 : 0), z + f(x, y, z, 3) * 0.16);
  }
  g.computeVertexNormals();
  L.base.add(g, rng() < 0.5 ? '#8ab26c' : '#7fa965', { pen: 'props', lines: 'edges', angle: 38 }, L.base.place(cx, y0 + h.h / 2, cz));
  const len = Math.max(sx, sz), alongX = sx > sz;
  for (let k = 0; k < len * 1.2; k++) {
    const t = (rng() - 0.5) * len, side = rng() < 0.5 ? -1 : 1, yy = y0 + 0.25 + rng() * (h.h - 0.4), w = Math.min(sx, sz) / 2 + 0.1;
    const pts: number[] = [];
    for (let a = 0; a < 3; a++) {
      const u = t + a * 0.12, v = yy + (a === 1 ? 0.1 : 0);
      if (alongX) pts.push(cx + u, v, cz + side * w); else pts.push(cx + side * w, v, cz + u);
    }
    L.detail.poly('details', pts);
  }
}

/** Grass tufts, reeds at the waterline and a few flowers — true 3D blades, near-detail layer only. */
export function buildTufts(L: Layers, cx: number, cz: number, rng: () => number): void {
  const grass: number[] = [], reeds: number[] = [];
  const blade = (out: number[], bx: number, by: number, bz: number, tx: number, ty: number, tz: number, r: number) => {
    for (let k = 0; k < 3; k++) {
      const a0 = k * 2.094, a1 = a0 + 2.094;
      out.push(bx + Math.cos(a0) * r, by, bz + Math.sin(a0) * r, tx, ty, tz, bx + Math.cos(a1) * r, by, bz + Math.sin(a1) * r);
    }
    L.detail.seg('details', bx + r, by, bz, tx, ty, tz);
  };
  const flowerC = ['#fbf6ea', '#f3d36a', '#e98fa0', '#b9a3e0'];
  for (let i = 0; i < 300; i++) {
    const x = cx + rng() * CHUNK, z = cz + rng() * CHUNK;
    if (surfaceAt(x, z) !== GRASS) continue;
    const y = groundH(x, z);
    if (y < -0.48) continue;
    let inside = false;
    for (const b of BUILDINGS) { const f = footprint(b, 0.3); if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) { inside = true; break; } }
    if (inside) continue;
    const dr = Math.abs(x - riverX(z)), reed = dr < 6.8;
    if (dr < 9 && !reed && rng() < 0.5) continue;
    const n = reed ? 4 : 3 + Math.floor(rng() * 2), hh = reed ? 0.7 + rng() * 0.5 : 0.2 + rng() * 0.22;
    for (let k = 0; k < n; k++) {
      const a = rng() * 6.28, sp = (reed ? 0.12 : 0.1) + rng() * 0.12, ox = (rng() - 0.5) * 0.12, oz = (rng() - 0.5) * 0.12;
      blade(reed ? reeds : grass, x + ox, y - 0.02, z + oz, x + ox + Math.cos(a) * sp, y + hh * (0.7 + rng() * 0.5), z + oz + Math.sin(a) * sp, reed ? 0.028 : 0.032);
    }
    if (!reed && rng() < 0.16) {
      const fx = x + (rng() - 0.5) * 0.3, fz = z + (rng() - 0.5) * 0.3, fh = 0.22 + rng() * 0.16;
      L.detail.seg('details', fx, y, fz, fx + 0.02, y + fh, fz);
      L.detail.add(new THREE.IcosahedronGeometry(0.055, 0), flowerC[Math.floor(rng() * flowerC.length)], { lines: 'none', cast: false }, L.detail.place(fx + 0.02, y + fh, fz));
    }
  }
  const mk = (arr: number[], color: string) => {
    if (!arr.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    L.detail.add(g, color, { lines: 'none', cast: false });
  };
  mk(grass, '#8fb766'); mk(reeds, '#a3a862');
}
