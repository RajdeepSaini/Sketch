/* Wren's Hollow — layout, map queries and geometry builders (Stage 1).
 *
 * Everything here talks to the engine only through the documented API:
 * Drawing.mat / add / addSegs, B, textTex, Collider, G uniforms.
 * Mass geometry goes through `Batch`, which merges parts per colour so a chunk
 * is a handful of draw calls instead of thousands of meshes. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Drawing, G, type Pen, type LineMode } from './sketch';
import { B, textTex, type Collider } from './build';
import { cliffWalkH } from './modules/cliffRoad';

export const CHUNK = 40;
export const WORLD = { x0: -120, x1: 120, z0: -100, z1: 100 };
export const WATER_Y = -0.62;
export const GRASS = 0, ROAD = 1, PAVE = 2, COBBLE = 3;

export const PAL = {
  grass: '#b6d088', grass2: '#a5c47a', bank: '#d0c198', road: '#a8a29c', pave: '#e0d8c8', kerb: '#cbc2b0', cobble: '#d6c8ae',
  paint: '#f8f4e8', stone: '#c2baaa', stoneDark: '#a9a193', plinth: '#b3aa9b', wood: '#b08a62', woodDark: '#8a6a4c',
  iron: '#56605f', glass: '#7f97a4', lampGlass: '#ece4c6', brass: '#c9a24a',
};
export const GLOWS = ['#ffd98a', '#ffc873', '#ffe4a6'];

export function mulberry(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ───────────────────────────── layout ───────────────────────────── */

export interface Road { name: string; x0: number; x1: number; z0: number; z1: number; pave: number }
export const ROADS: Road[] = [
  { name: 'High Street', x0: -120, x1: 120, z0: -3, z1: 3, pave: 3 },
  { name: 'Mill Lane', x0: -27, x1: -21, z0: -100, z1: 100, pave: 2 },
  { name: 'Orchard Row', x0: -120, x1: 120, z0: -60, z1: -56, pave: 2 },
  { name: 'Ferry Lane', x0: 82, x1: 86, z0: -56, z1: -3, pave: 2 },
  { name: 'Heron Close', x0: -21, x1: 24, z0: 38, z1: 42, pave: 2 },
  { name: "Tanner's Row", x0: -78, x1: -74, z0: -56, z1: -3, pave: 2 },
];
export const SQUARE = { x0: -19, x1: 20, z0: -39, z1: -6 };
export const WELL = { x: 0, z: -22 };

export interface Bridge { kind: 'stone' | 'wood'; cx: number; cz: number; half: number; cutZ: number; walkZ: number; base: number; hump: number }
export const BRIDGES: Bridge[] = [
  { kind: 'stone', cx: 54.5, cz: 0, half: 10.5, cutZ: 6, walkZ: 5.45, base: 0.1, hump: 0.9 },
  { kind: 'wood', cx: 51, cz: -58, half: 9, cutZ: 4, walkZ: 2.25, base: 0.15, hump: 0 },
];

export interface Crossing { ax: 'x' | 'z'; at: number; c: number; half: number }
export const CROSSINGS: Crossing[] = [
  { ax: 'x', at: -32, c: 0, half: 3 }, { ax: 'x', at: -16, c: 0, half: 3 }, { ax: 'x', at: 12, c: 0, half: 3 },
  { ax: 'x', at: 40, c: 0, half: 3 }, { ax: 'x', at: 76, c: 0, half: 3 }, { ax: 'x', at: -2, c: -58, half: 2 },
  { ax: 'z', at: -9.5, c: -24, half: 3 }, { ax: 'z', at: 9.5, c: -24, half: 3 }, { ax: 'z', at: -12, c: 84, half: 2 },
];

export interface Hedge { x0: number; x1: number; z0: number; z1: number; h: number }
export const HEDGES: Hedge[] = [
  { x0: -13.6, x1: -9.5, z0: 6.7, z1: 7.5, h: 1.0 }, { x0: -6.5, x1: -3.0, z0: 6.7, z1: 7.5, h: 1.0 },
  { x0: 3.0, x1: 6.5, z0: 6.7, z1: 7.5, h: 1.0 }, { x0: 9.5, x1: 13.6, z0: 6.7, z1: 7.5, h: 1.0 },
  { x0: -0.4, x1: 0.4, z0: 7.5, z1: 17.5, h: 1.2 },
  { x0: -18.8, x1: -18.0, z0: -37.5, z1: -27, h: 0.9 }, { x0: -18.8, x1: -18.0, z0: -19, z1: -8.5, h: 0.9 },
  { x0: 32.2, x1: 33.0, z0: -38, z1: -22, h: 1.1 }, { x0: 32.2, x1: 33.0, z0: -18, z1: -7, h: 1.1 },
  { x0: 79.4, x1: 80.2, z0: -50, z1: -33, h: 1.0 }, { x0: 79.4, x1: 80.2, z0: -27, z1: -8, h: 1.0 },
  { x0: -30.3, x1: -29.5, z0: -33, z1: -27.6, h: 0.9 }, { x0: -30.3, x1: -29.5, z0: -20.4, z1: -15, h: 0.9 },
  { x0: -55.5, x1: -51.6, z0: -7.9, z1: -7.1, h: 1.0 }, { x0: -48.4, x1: -44.5, z0: -7.9, z1: -7.1, h: 1.0 },
  { x0: 66.5, x1: 70.4, z0: 6.7, z1: 7.5, h: 1.0 }, { x0: 73.6, x1: 77.5, z0: 6.7, z1: 7.5, h: 1.0 },
];

export interface BuildingSpec {
  id: string; x: number; z: number; w: number; d: number; face: 0 | 1 | 2 | 3; floors: 1 | 2;
  roof: 'gable' | 'gableFront' | 'hip'; roofH: number;
  wall: string; roofC: string; trim: string; door: string; shutters?: string;
  sign?: string; signBg?: string; signFg?: string; awning?: string;
  chimney?: boolean; porch?: boolean; shop?: boolean; columns?: boolean; timber?: boolean; flowers?: boolean;
}
/* face: direction the front door looks — 0:+z (south) 1:+x (east) 2:-z (north) 3:-x (west) */
export const BUILDINGS: BuildingSpec[] = [
  { id: 'bakery', x: -10, z: -44, w: 11, d: 9, face: 0, floors: 2, roof: 'gable', roofH: 2.6, wall: '#f3e3c3', roofC: '#c9785a', trim: '#fbf6ea', door: '#7b9a6b',
    sign: 'BAKERY', signBg: '#7b9a6b', signFg: '#fbf6ea', awning: '#d98d6a', chimney: true, shop: true, timber: true },
  { id: 'cafe', x: 5, z: -44, w: 12, d: 9, face: 0, floors: 2, roof: 'gableFront', roofH: 2.9, wall: '#e9d2c4', roofC: '#8f6f66', trim: '#fff8ec', door: '#5d7f96',
    sign: 'The Linnet Café', signBg: '#f6ecd6', signFg: '#3b4a57', awning: '#6d93a8', shop: true, flowers: true },
  { id: 'postoffice', x: 25, z: -30, w: 11, d: 9, face: 3, floors: 2, roof: 'gableFront', roofH: 2.5, wall: '#d9a58a', roofC: '#6f7480', trim: '#f4ecdc', door: '#b3443a',
    sign: 'POST OFFICE', signBg: '#b3443a', signFg: '#fbf3e2', chimney: true },
  { id: 'greengrocer', x: 25, z: -14, w: 10, d: 9, face: 3, floors: 2, roof: 'gable', roofH: 2.4, wall: '#dfe6c9', roofC: '#b9805a', trim: '#fbf6ea', door: '#4f7a5a',
    sign: 'Greengrocer', signBg: '#4f7a5a', signFg: '#f6f0dc', awning: '#7fae78', shop: true },
  { id: 'library', x: -36.5, z: -24, w: 16, d: 12, face: 1, floors: 2, roof: 'hip', roofH: 2.8, wall: '#e6dcc6', roofC: '#7c8a8e', trim: '#f8f3e6', door: '#6b4e3a',
    sign: "WREN'S HOLLOW LIBRARY", signBg: '#efe7d3', signFg: '#4a4037', columns: true },
  { id: 'houseA', x: -8, z: 12.5, w: 9, d: 8, face: 2, floors: 2, roof: 'gable', roofH: 2.6, wall: '#f6ead0', roofC: '#b5654f', trim: '#fffaf0', door: '#4f6f8f',
    shutters: '#6f93a8', chimney: true, porch: true, flowers: true },
  { id: 'houseB', x: 8.2, z: 13, w: 10, d: 8.5, face: 2, floors: 1, roof: 'hip', roofH: 2.4, wall: '#d8e3e6', roofC: '#8a6f5c', trim: '#fdf8ee', door: '#b8604a',
    shutters: '#b8604a', chimney: true, flowers: true },
  { id: 'houseC', x: -50, z: -13, w: 10, d: 8.5, face: 0, floors: 2, roof: 'gableFront', roofH: 2.8, wall: '#efd9c0', roofC: '#6c7f72', trim: '#fff9ee', door: '#8d5a70',
    shutters: '#7f9a7a', porch: true, timber: true },
  { id: 'cornershop', x: -36, z: 12.5, w: 11, d: 9, face: 2, floors: 2, roof: 'hip', roofH: 2.3, wall: '#e4cfd0', roofC: '#77706e', trim: '#fbf6ea', door: '#3f5f6f',
    sign: 'Thimble & Thread', signBg: '#3f5f6f', signFg: '#f6eedc', awning: '#c9a15a', shop: true, chimney: true },
  { id: 'houseD', x: 72, z: 12.5, w: 9.5, d: 8, face: 2, floors: 1, roof: 'gable', roofH: 2.7, wall: '#f1e6c9', roofC: '#9c5f55', trim: '#fffaf0', door: '#5f8a6f',
    shutters: '#5f8a6f', chimney: true, porch: true, flowers: true },
];

/* ───────────────────────────── map queries ───────────────────────────── */

export function riverX(z: number): number { return 52 + 7 * Math.sin(z * 0.045) + 3 * Math.sin(z * 0.11 + 1.3); }

export function groundH(x: number, z: number): number {
  const carve = 1 - smooth(3.2, 7.5, Math.abs(x - riverX(z)));
  // Western coastal cove carve (Blueprint v2): flattens hills west of x = -92 into beach & sea
  // Note: smooth(a, b, x) rises from a to b, so we invert it for -X west coast:
  const beachCarve = 1 - smooth(-102, -92, x);
  const sandDip = 1 - smooth(-99, -95.5, x);
  const seaDrop = 1 - smooth(-120, -108, x);
  const ex = Math.max(0, Math.abs(x) - 92), ez = Math.max(0, Math.abs(z) - 76);
  const edge = Math.min(1, Math.hypot(ex, ez) / 26);
  const hills = edge * edge * (2.4 + 1.6 * Math.sin(x * 0.07 + 1) * Math.cos(z * 0.06) + 0.8 * Math.sin(x * 0.19 + z * 0.13));
  const baseH = hills * (1 - carve) * (1 - beachCarve) - carve * 1.55 - sandDip * 0.48 - seaDrop * 1.05;
  return baseH;
}

function inBridgeCut(x: number, z: number): boolean {
  for (const b of BRIDGES) if (Math.abs(x - b.cx) < b.half && Math.abs(z - b.cz) <= b.cutZ) return true;
  return false;
}

export function surfaceAt(x: number, z: number): number {
  if (inBridgeCut(x, z)) return GRASS;
  let pave = false;
  for (const r of ROADS) {
    if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return ROAD;
    if (x > r.x0 - r.pave && x < r.x1 + r.pave && z > r.z0 - r.pave && z < r.z1 + r.pave) {
      /* pavements run alongside a road, not past its dead end */
      const alongX = r.x1 - r.x0 > r.z1 - r.z0;
      if (alongX ? x > r.x0 && x < r.x1 : z > r.z0 && z < r.z1) pave = true;
    }
  }
  if (x > SQUARE.x0 && x < SQUARE.x1 && z > SQUARE.z0 && z < SQUARE.z1) return COBBLE;
  return pave ? PAVE : GRASS;
}

export function bridgeAt(x: number, z: number): Bridge | null {
  for (const b of BRIDGES) if (Math.abs(x - b.cx) <= b.half && Math.abs(z - b.cz) <= b.walkZ) return b;
  return null;
}
export function deckY(b: Bridge, x: number): number { const t = (x - b.cx) / b.half; return b.base + b.hump * (1 - t * t); }

/** Height the player (or anything walking) stands at. */
export function walkH(x: number, z: number): number {
  const ch = cliffWalkH(x, z);
  if (ch !== null) return ch;
  // Wooden pier deck extending west over the coastal bay (world x: -124.5 .. -103.5, z: 7.8 .. 12.2)
  // Ramp connects sand at x=-99.5 (y=0.0) up to deck at x=-103.5 (y=0.7).
  if (x >= -124.5 && x <= -103.5 && z >= 7.8 && z <= 12.2) return 0.7;
  if (x > -103.5 && x <= -99.5 && z >= 7.8 && z <= 12.2) return ((-99.5 - x) / 4.0) * 0.7;
  // Wide golden sandy hangout beach (exposed cleanly above sandDip carve)
  if (x >= -111.5 && x <= -96.5 && z >= -24 && z <= 32) return -0.125;
  const b = bridgeAt(x, z);
  if (b) return deckY(b, x);
  const s = surfaceAt(x, z);
  return groundH(x, z) + (s === PAVE || s === COBBLE ? 0.1 : 0);
}

/** True where the river (or the edge of the page) stops a walker. */
export function blockedAt(x: number, z: number): boolean {
  if (cliffWalkH(x, z) !== null) return false;
  if (x >= -124.5 && x <= -99.5 && z >= 7.8 && z <= 12.2) return false;
  if (x >= -111.5 && x <= -96.5 && z >= -24 && z <= 32) return false;
  if (x < WORLD.x0 + 1.5 || x > WORLD.x1 - 1.5 || z < WORLD.z0 + 1.5 || z > WORLD.z1 - 1.5) return true;
  if (bridgeAt(x, z)) return false;
  return groundH(x, z) < -0.4;
}

export function footprint(s: BuildingSpec, pad = 0): { x0: number; x1: number; z0: number; z1: number } {
  const hw = (s.face % 2 === 0 ? s.w : s.d) / 2 + pad, hd = (s.face % 2 === 0 ? s.d : s.w) / 2 + pad;
  return { x0: s.x - hw, x1: s.x + hw, z0: s.z - hd, z1: s.z + hd };
}

export function lampList(): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  const tryAdd = (x: number, z: number) => { const s = surfaceAt(x, z); if (s === PAVE || s === COBBLE) out.push({ x, z }); };
  for (let x = -110, k = 0; x <= 110; x += 22, k++) tryAdd(x, k % 2 ? -4.7 : 4.7);
  for (let z = -91, k = 0; z <= 91; z += 26, k++) tryAdd(k % 2 ? -28 : -20, z);
  for (let x = -104, k = 0; x <= 104; x += 26, k++) tryAdd(x, k % 2 ? -61 : -55);
  for (const [x, z] of [[-15, -35.5], [16.5, -35.5], [-15, -9.5], [16.5, -9.5], [87, -44], [87, -22], [-73, -40], [-73, -18], [2, 43], [18, 37]]) tryAdd(x, z);
  return out;
}

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, cam: boolean, tag: string): Collider =>
  ({ min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1), on: true, cam, move: true, tag });

const HERO_REPLACED = new Set([
  'bakery', 'cafe', 'postoffice', 'library', 'cornershop', 'greengrocer',
  'houseA', 'houseB', 'houseC', 'houseD',
]);

/** All static town colliders, registered up front so collision never waits for a chunk to be drawn. */
export function registerTownColliders(out: Collider[]): void {
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const s of BUILDINGS) {
    if (HERO_REPLACED.has(s.id)) continue;
    const f = footprint(s);
    out.push(box(f.x0, -1, f.z0, f.x1, s.floors * 2.85 + 0.35 + s.roofH, f.z1, true, s.id));
    /* door steps / portico, in the building's own frame */
    m.makeRotationY(s.face * Math.PI / 2).setPosition(s.x, 0, s.z);
    const sw = s.columns ? 4.3 : 0.9, sd = s.columns ? 2.0 : 0.8, dx = s.shop ? -s.w / 2 + 1.5 : 0;
    const a = v.set(dx - sw, 0, s.d / 2).applyMatrix4(m).clone(), b = v.set(dx + sw, 0, s.d / 2 + sd).applyMatrix4(m).clone();
    out.push(box(Math.min(a.x, b.x), -1, Math.min(a.z, b.z), Math.max(a.x, b.x), 0.9, Math.max(a.z, b.z), false, s.id + ':steps'));
  }
  for (const b of BRIDGES) {
    const e = b.kind === 'stone' ? b.cutZ : b.walkZ + 0.25, t = b.kind === 'stone' ? 0.55 : 0.2;
    for (const sg of [-1, 1]) {
      const z0 = b.cz + sg * (e - t), z1 = b.cz + sg * e;
      out.push(box(b.cx - b.half, -2, Math.min(z0, z1), b.cx + b.half, 2.4, Math.max(z0, z1), false, 'bridge'));
    }
  }
  for (const l of lampList()) out.push(box(l.x - 0.16, -1, l.z - 0.16, l.x + 0.16, 4, l.z + 0.16, false, 'lamp'));
  for (const h of HEDGES) out.push(box(h.x0, -1, h.z0, h.x1, h.h + 0.2, h.z1, false, 'hedge'));
}

/* ───────────────────────────── Batch ───────────────────────────── */

export interface PartOpts {
  pen?: Pen; lines?: LineMode; angle?: number; hullPx?: number; cast?: boolean; receive?: boolean; emissive?: string; wash?: number;
}
interface Part { color: string; o: PartOpts; geos: THREE.BufferGeometry[] }
export interface Layers { base: Batch; detail: Batch; glow: Batch }

export class Batch {
  xf = new THREE.Matrix4();
  private parts = new Map<string, Part>();
  private segs: Record<Pen, number[]> = { walls: [], furniture: [], props: [], details: [] };
  private stack: THREE.Matrix4[] = [];
  private ident = true;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);

  push(m: THREE.Matrix4): void { this.stack.push(this.xf.clone()); this.xf.multiply(m); this.ident = false; }
  pop(): void { this.xf.copy(this.stack.pop()!); this.ident = this.stack.length === 0; }

  /** Shared temp matrix: translate + XYZ euler. Use immediately. */
  place(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
    return this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.one);
  }

  /** Takes ownership of `geo` (local space). */
  add(geo: THREE.BufferGeometry, color: string, o: PartOpts = {}, local?: THREE.Matrix4): void {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (local) g.applyMatrix4(local);
    if (!this.ident) g.applyMatrix4(this.xf);
    const key = `${color}|${o.pen}|${o.lines}|${o.angle}|${o.hullPx}|${o.cast}|${o.receive}|${o.emissive}|${o.wash}`;
    let p = this.parts.get(key);
    if (!p) { p = { color, o, geos: [] }; this.parts.set(key, p); }
    p.geos.push(g);
  }

  box(sx: number, sy: number, sz: number, x: number, y: number, z: number, color: string, o?: PartOpts, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(sx, sy, sz), color, o, this.place(x, y, z, rx, ry, rz));
  }
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, color: string, o?: PartOpts, seg = 8, rx = 0, rz = 0): void {
    this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, o, this.place(x, y, z, rx, 0, rz));
  }

  seg(pen: Pen, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    const s = this.segs[pen], v = this.v;
    v.set(ax, ay, az); if (!this.ident) v.applyMatrix4(this.xf); s.push(v.x, v.y, v.z);
    v.set(bx, by, bz); if (!this.ident) v.applyMatrix4(this.xf); s.push(v.x, v.y, v.z);
  }
  /** pts: flat xyz list */
  poly(pen: Pen, pts: number[], closed = false): void {
    const n = pts.length / 3;
    for (let i = 0; i < n - 1 + (closed ? 1 : 0); i++) {
      const a = i * 3, b = ((i + 1) % n) * 3;
      this.seg(pen, pts[a], pts[a + 1], pts[a + 2], pts[b], pts[b + 1], pts[b + 2]);
    }
  }

  /** Emit one merged mesh per colour/style into the drawing, plus the loose ink segments. */
  flush(d: Drawing): void {
    for (const p of this.parts.values()) {
      const geo = p.geos.length === 1 ? p.geos[0] : mergeGeometries(p.geos, false);
      if (!geo) continue;
      if (p.geos.length > 1) for (const g of p.geos) g.dispose();
      const mesh = new THREE.Mesh(geo, d.mat(p.color, { emissive: p.o.emissive, wash: p.o.wash }));
      d.root.add(mesh);
      d.add(mesh, {
        pen: p.o.pen ?? 'props', lines: p.o.lines ?? 'edges', angle: p.o.angle, hullPx: p.o.hullPx,
        cast: p.o.cast ?? true, receive: p.o.receive ?? true,
      });
    }
    for (const pen of ['walls', 'furniture', 'props', 'details'] as Pen[]) {
      if (this.segs[pen].length) d.addSegs(this.segs[pen], pen);
      this.segs[pen] = [];
    }
    this.parts.clear();
  }
}

/** Closed convex solid from polygon faces; winding is fixed up automatically. */
export function convexGeo(faces: number[][][]): THREE.BufferGeometry {
  const c = new THREE.Vector3(); let n = 0;
  for (const f of faces) for (const p of f) { c.x += p[0]; c.y += p[1]; c.z += p[2]; n++; }
  c.multiplyScalar(1 / n);
  const pos: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3(), nn = new THREE.Vector3();
  for (const f of faces) {
    a.fromArray(f[0]); b.fromArray(f[1]); cc.fromArray(f[2]);
    nn.subVectors(b, a).cross(cc.clone().sub(a));
    const flip = nn.dot(a.clone().sub(c)) < 0;
    for (let i = 1; i < f.length - 1; i++) {
      const p1 = f[flip ? i + 1 : i], p2 = f[flip ? i : i + 1];
      pos.push(...f[0], ...p1, ...p2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const prismGeo = (w: number, d: number, h: number) => {
  const x = w / 2, z = d / 2;
  return convexGeo([
    [[-x, 0, z], [x, 0, z], [x, h, 0], [-x, h, 0]], [[-x, 0, -z], [x, 0, -z], [x, h, 0], [-x, h, 0]],
    [[-x, 0, z], [-x, h, 0], [-x, 0, -z]], [[x, 0, z], [x, h, 0], [x, 0, -z]],
    [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]],
  ]);
};
const hipGeo = (w: number, d: number, h: number, r: number) => {
  const x = w / 2, z = d / 2;
  return convexGeo([
    [[-x, 0, z], [x, 0, z], [r, h, 0], [-r, h, 0]], [[-x, 0, -z], [x, 0, -z], [r, h, 0], [-r, h, 0]],
    [[-x, 0, z], [-r, h, 0], [-x, 0, -z]], [[x, 0, z], [r, h, 0], [x, 0, -z]],
    [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]],
  ]);
};

/* ───────────────────────────── ground ───────────────────────────── */

class Quads {
  pos: number[] = []; nor: number[] = [];
  /** four corners + per-corner normals (flat xyz arrays) */
  quad(p: number[], n: number[]): void {
    for (const i of [0, 1, 2, 0, 2, 3]) { this.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); this.nor.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); }
  }
  geo(): THREE.BufferGeometry | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    return g;
  }
}

/** Terrain, roads, pavements, kerbs and the ink that edges them, for one chunk. */
export function buildGround(L: Layers, cx: number, cz: number, rng: () => number): void {
  const N = CHUNK, W = N + 2;
  const cls = new Uint8Array(W * W);           // cells -1..N, visual class
  const lc = new Uint8Array(W * W);            // line class
  const hs = new Float32Array((N + 1) * (N + 1));
  const ns = new Float32Array((N + 1) * (N + 1) * 3);
  for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) {
    const x = cx + i + 0.5, z = cz + j + 0.5;
    const s = surfaceAt(x, z);
    let c = s;
    if (s === GRASS) {
      const dr = Math.abs(x - riverX(z));
      c = dr < 6.7 ? 5 : Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) + Math.cos(z * 0.09 + x * 0.03) > 0.55 ? 4 : 0;
    }
    cls[(j + 1) * W + i + 1] = c; lc[(j + 1) * W + i + 1] = s;
  }
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = cx + i, z = cz + j, k = j * (N + 1) + i;
    hs[k] = groundH(x, z);
    const dx = groundH(x + 0.5, z) - groundH(x - 0.5, z), dz = groundH(x, z + 0.5) - groundH(x, z - 0.5);
    const l = Math.hypot(dx, 1, dz);
    ns[k * 3] = -dx / l; ns[k * 3 + 1] = 1 / l; ns[k * 3 + 2] = -dz / l;
  }
  const C = (i: number, j: number) => cls[(j + 1) * W + i + 1];
  const LC = (i: number, j: number) => lc[(j + 1) * W + i + 1];
  const H = (i: number, j: number) => hs[j * (N + 1) + i];
  const raised = (c: number) => (c === PAVE || c === COBBLE ? 0.1 : 0);
  const bufs = [new Quads(), new Quads(), new Quads(), new Quads(), new Quads(), new Quads()];
  const kerb = new Quads();
  const colors = [PAL.grass, PAL.road, PAL.pave, PAL.cobble, PAL.grass2, PAL.bank];
  const { base, detail } = L;

  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = C(i, j), up = raised(c), x = cx + i, z = cz + j;
    const k00 = j * (N + 1) + i, k10 = k00 + 1, k01 = k00 + N + 1, k11 = k01 + 1;
    bufs[c].quad(
      [x, hs[k00] + up, z, x, hs[k01] + up, z + 1, x + 1, hs[k11] + up, z + 1, x + 1, hs[k10] + up, z],
      [ns[k00 * 3], ns[k00 * 3 + 1], ns[k00 * 3 + 2], ns[k01 * 3], ns[k01 * 3 + 1], ns[k01 * 3 + 2],
        ns[k11 * 3], ns[k11 * 3 + 1], ns[k11 * 3 + 2], ns[k10 * 3], ns[k10 * 3 + 1], ns[k10 * 3 + 2]],
    );
    if (up > 0) {
      /* kerb faces towards any lower neighbour */
      if (!raised(C(i - 1, j))) kerb.quad([x, hs[k00] + up, z, x, hs[k00], z, x, hs[k01], z + 1, x, hs[k01] + up, z + 1], [-1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0]);
      if (!raised(C(i + 1, j))) kerb.quad([x + 1, hs[k11] + up, z + 1, x + 1, hs[k11], z + 1, x + 1, hs[k10], z, x + 1, hs[k10] + up, z], [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]);
      if (!raised(C(i, j - 1))) kerb.quad([x + 1, hs[k10] + up, z, x + 1, hs[k10], z, x, hs[k00], z, x, hs[k00] + up, z], [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1]);
      if (!raised(C(i, j + 1))) kerb.quad([x, hs[k01] + up, z + 1, x, hs[k01], z + 1, x + 1, hs[k11], z + 1, x + 1, hs[k11] + up, z + 1], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
      /* paving joints and cobble scribbles (near detail only) */
      if (c === PAVE) {
        if (((x % 2) + 2) % 2 === 0 && C(i - 1, j) === PAVE) detail.seg('details', x, hs[k00] + up + 0.008, z, x, hs[k01] + up + 0.008, z + 1);
        if (((z % 2) + 2) % 2 === 0 && C(i, j - 1) === PAVE) detail.seg('details', x, hs[k00] + up + 0.008, z, x + 1, hs[k10] + up + 0.008, z);
      } else if (rng() < 0.55) {
        /* cobbles: small rounded pencil arcs */
        const px = x + 0.2 + rng() * 0.6, pz = z + 0.2 + rng() * 0.6, a = rng() * 6.28, r = 0.07 + rng() * 0.06, y = hs[k00] + up + 0.008;
        const pts: number[] = [];
        for (let q = 0; q <= 4; q++) pts.push(px + Math.cos(a + q * 0.55) * r, y, pz + Math.sin(a + q * 0.55) * r * 0.8);
        detail.poly('details', pts);
      }
    }
  }
  bufs.forEach((b, i) => { const g = b.geo(); if (g) base.add(g, colors[i], { lines: 'none', cast: false }); });
  const kg = kerb.geo();
  if (kg) base.add(kg, PAL.kerb, { lines: 'none', cast: false });

  /* ink along every change of surface; straight runs are merged into long strokes */
  const edge = (alongZ: boolean) => {
    for (let a = 0; a < N; a++) {
      let run = -1, runPair = -1, runY = 0;
      const flush = (end: number) => {
        if (run < 0) return;
        const pen: Pen = (runPair >> 4) === ROAD || (runPair & 15) === ROAD ? 'furniture' : 'props';
        if (alongZ) base.seg(pen, cx + a, runY, cz + run, cx + a, runY, cz + end);
        else base.seg(pen, cx + run, runY, cz + a, cx + end, runY, cz + a);
        run = -1;
      };
      for (let b = 0; b < N; b++) {
        const c0 = alongZ ? LC(a - 1, b) : LC(b, a - 1), c1 = alongZ ? LC(a, b) : LC(b, a);
        const h0 = alongZ ? H(a, b) : H(b, a), h1 = alongZ ? H(a, b + 1) : H(b + 1, a);
        const pair = c0 === c1 ? -1 : (c0 << 4) | c1;
        const y = h0 + Math.max(raised(c0), raised(c1)) + 0.012;
        const flat = Math.abs(h0 - h1) < 1e-4;
        if (pair < 0) { flush(b); continue; }
        if (!flat) {
          flush(b);
          const y1 = h1 + Math.max(raised(c0), raised(c1)) + 0.012, pen: Pen = c0 === ROAD || c1 === ROAD ? 'furniture' : 'props';
          if (alongZ) base.seg(pen, cx + a, y, cz + b, cx + a, y1, cz + b + 1); else base.seg(pen, cx + b, y, cz + a, cx + b + 1, y1, cz + a);
          continue;
        }
        if (run >= 0 && (pair !== runPair || Math.abs(y - runY) > 1e-4)) flush(b);
        if (run < 0) { run = b; runPair = pair; runY = y; }
      }
      flush(N);
    }
  };
  edge(true); edge(false);
}

/** Zebra crossings and centre-line dashes whose centre falls in this chunk. */
export function buildMarkings(L: Layers, cx: number, cz: number): void {
  const inChunk = (x: number, z: number) => x >= cx && x < cx + CHUNK && z >= cz && z < cz + CHUNK;
  const o: PartOpts = { pen: 'details', cast: false };
  for (const c of CROSSINGS) {
    const n = Math.floor(c.half * 2);
    for (let k = 0; k < n; k++) {
      const off = c.c - c.half + 0.5 + k;
      const x = c.ax === 'x' ? c.at : off, z = c.ax === 'x' ? off : c.at;
      if (!inChunk(x, z)) continue;
      if (c.ax === 'x') L.base.box(2.6, 0.02, 0.52, x, 0.012, z, PAL.paint, o); else L.base.box(0.52, 0.02, 2.6, x, 0.012, z, PAL.paint, o);
    }
  }
  const nearCrossing = (ax: 'x' | 'z', at: number, c: number) => CROSSINGS.some((k) => k.ax === ax && Math.abs(k.c - c) < 1 && Math.abs(k.at - at) < 3.6);
  const dash = (x: number, z: number, ax: 'x' | 'z') => {
    if (!inChunk(x, z) || Math.abs(groundH(x, z)) > 0.01) return;
    for (const d of [-1.2, 0, 1.2]) if (surfaceAt(ax === 'x' ? x + d : x, ax === 'x' ? z : z + d) !== ROAD) return;
    /* keep junction boxes clear */
    for (const d of [-4.2, 4.2]) if (surfaceAt(ax === 'x' ? x : x + d, ax === 'x' ? z + d : z) === ROAD) return;
    if (nearCrossing(ax, ax === 'x' ? x : z, ax === 'x' ? z : x)) return;
    if (ax === 'x') L.base.box(2, 0.02, 0.13, x, 0.012, z, PAL.paint, o); else L.base.box(0.13, 0.02, 2, x, 0.012, z, PAL.paint, o);
  };
  for (let x = -117; x <= 117; x += 5) dash(x, 0, 'x');
  for (let z = -97; z <= 97; z += 5) dash(-24, z, 'z');
}

/* ───────────────────────────── river ───────────────────────────── */

const WATER_VERT = /* glsl */ `
varying vec2 vUv; varying float vDist;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`;
const WATER_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uPaper; uniform vec3 uInk; uniform float uFill;
#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
#endif
varying vec2 vUv; varying float vDist;
float wH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float wN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(wH(i), wH(i + vec2(1., 0.)), f.x), mix(wH(i + vec2(0., 1.)), wH(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  vec2 p = vec2(vUv.x * 6.4, vUv.y);
  float t = uTime;
  /* watercolour pools that drift slowly downstream */
  float pool = wN(p * 0.21 + vec2(0.0, -t * 0.12)) * 0.6 + wN(p * 0.55 + vec2(4.0, -t * 0.3)) * 0.4;
  vec3 pig = mix(vec3(0.68, 0.85, 0.9), vec3(0.46, 0.68, 0.84), smoothstep(0.3, 0.72, pool));
  pig = mix(pig, pig * vec3(0.86, 0.92, 0.96), smoothstep(0.6, 0.0, abs(vUv.x)));
  vec3 col = uPaper * pig;
  float fade = 1.0 - smoothstep(24.0, 52.0, vDist);
  /* short wobbly ink ripples carried along by the current */
  vec2 q = vec2(p.x + wN(vec2(p.y * 0.3, 2.0)) * 1.6, p.y - t * 0.7);
  float band = q.y * 0.85 + wN(vec2(q.x * 0.45, q.y * 0.2)) * 1.5;
  float row = floor(band);
  float gate = smoothstep(0.56, 0.68, wN(vec2(q.x * 0.7 + row * 7.31, row * 1.73)));
  float fw = fwidth(q.y) * 0.85 + 0.001;
  float ink = (1.0 - smoothstep(0.012, 0.024 + fw * 1.5, abs(fract(band) - 0.5))) * gate * fade * (1.0 - smoothstep(0.25, 0.5, fw));
  /* bare-paper glints */
  float gl = smoothstep(0.74, 0.82, wN(vec2(p.x * 1.2 + 11.0, (p.y - t) * 0.5))) * smoothstep(0.45, 0.7, wN(p * 0.35 + 5.0));
  col = mix(col, uPaper, gl * 0.7);
  col = mix(col, uInk, ink * 0.55);
  col = mix(uPaper, col, smoothstep(0.0, 0.6, uFill));
  #ifdef USE_FOG
    col = mix(col, fogColor, smoothstep(fogNear, fogFar, vDist));
  #endif
  gl_FragColor = vec4(col, 1.0);
}`;

/** Animated river surface for z0..z1. Shares the drawing's `fill` so it washes in with its chunk. */
export function makeWater(d: Drawing, z0: number, z1: number): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const n = Math.round((z1 - z0) / 2);
  for (let k = 0; k <= n; k++) {
    const z = z0 + (z1 - z0) * (k / n), x = riverX(z);
    pos.push(x - 6.4, WATER_Y, z, x + 6.4, WATER_Y, z);
    uv.push(-1, z, 1, z);
    if (k < n) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: G.uTime, uPaper: G.uPaper, uInk: G.uInkC, uFill: d.fill,
      fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, fogDensity: { value: 0 },
    },
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, fog: true,
  });
  const m = new THREE.Mesh(g, mat);
  m.name = 'water';
  return m;
}

/** Ink along the waterline and the lip of the bank. */
export function buildBanks(L: Layers, z0: number, z1: number, rng: () => number): void {
  for (const sg of [-1, 1]) {
    let px = 0, pt = 0, first = true;
    for (let z = z0; z <= z1 + 0.01; z += 2) {
      const x = riverX(z) + sg * (5.62 + Math.sin(z * 0.9) * 0.08), xt = riverX(z) + sg * 7.2;
      if (!first) {
        L.base.seg('props', px, WATER_Y + 0.02, z - 2, x, WATER_Y + 0.02, z);
        if (rng() < 0.6) L.detail.seg('details', pt, groundH(pt, z - 2) + 0.02, z - 2, xt, groundH(xt, z) + 0.02, z);
      }
      px = x; pt = xt; first = false;
    }
  }
}

/* ───────────────────────────── bridges ───────────────────────────── */

export function buildBridge(L: Layers, b: Bridge): void {
  const { base, detail } = L;
  if (b.kind === 'stone') {
    const half = b.half, hw = b.cutZ, top = (x: number) => b.base + b.hump * (1 - (x / half) * (x / half));
    const ax = 7.4, ay = 2.2, by = -1.9, S = 16;
    const body = new THREE.Shape();
    body.moveTo(-half, by);
    for (let k = 0; k <= S; k++) { const x = -half + (2 * half * k) / S; body.lineTo(x, top(x)); }
    body.lineTo(half, by); body.lineTo(ax, by);
    for (let k = 1; k < S; k++) { const a = (k / S) * Math.PI; body.lineTo(ax * Math.cos(a), by + ay * Math.sin(a)); }
    body.lineTo(-ax, by);
    const bg = new THREE.ExtrudeGeometry(body, { depth: hw * 2, bevelEnabled: false });
    base.add(bg, PAL.stone, { pen: 'walls', angle: 32 }, base.place(b.cx, 0, b.cz - hw));
    for (const sg of [-1, 1]) {
      const wall = new THREE.Shape(), capS = new THREE.Shape();
      wall.moveTo(-half, top(-half)); capS.moveTo(-half, top(-half) + 0.9);
      for (let k = 1; k <= S; k++) { const x = -half + (2 * half * k) / S; wall.lineTo(x, top(x)); capS.lineTo(x, top(x) + 0.9); }
      for (let k = S; k >= 0; k--) { const x = -half + (2 * half * k) / S; wall.lineTo(x, top(x) + 0.9); capS.lineTo(x, top(x) + 1.02); }
      const z = b.cz + (sg > 0 ? hw - 0.5 : -hw);
      base.add(new THREE.ExtrudeGeometry(wall, { depth: 0.5, bevelEnabled: false }), '#cdc5b5', { pen: 'furniture', angle: 32 }, base.place(b.cx, 0, z));
      base.add(new THREE.ExtrudeGeometry(capS, { depth: 0.66, bevelEnabled: false }), PAL.stoneDark, { pen: 'props', angle: 32 }, base.place(b.cx, 0, z - 0.08));
      for (const ex of [-1, 1]) {
        base.box(0.85, 1.55, 0.85, b.cx + ex * (half - 0.2), b.base + 0.72, b.cz + sg * (hw - 0.25), PAL.stone, { pen: 'furniture' });
        base.box(1.0, 0.14, 1.0, b.cx + ex * (half - 0.2), b.base + 1.56, b.cz + sg * (hw - 0.25), PAL.stoneDark, { pen: 'props' });
      }
      /* arch-ring voussoirs and a few courses on each face */
      const fz = b.cz + sg * (hw + 0.012);
      for (let k = 1; k < S; k++) {
        const a = (k / S) * Math.PI;
        detail.seg('details', b.cx + ax * Math.cos(a), by + ay * Math.sin(a), fz, b.cx + (ax + 0.55) * Math.cos(a), by + (ay + 0.5) * Math.sin(a), fz);
      }
      for (const [x0, x1, y] of [[-9.6, -8.2, -0.25], [8.4, 9.9, -0.3], [-9.2, -7.9, -0.75], [-3, -1.2, 0.72], [1.6, 3.4, 0.7]]) detail.seg('details', b.cx + x0, y, fz, b.cx + x1, y, fz);
    }
  } else {
    const len = b.half * 2, w = b.walkZ + 0.25;
    base.box(len, 0.16, w * 2, b.cx, b.base - 0.08, b.cz, PAL.wood, { pen: 'furniture' });
    for (const sg of [-1, 1]) {
      base.box(len, 0.3, 0.26, b.cx, b.base - 0.3, b.cz + sg * 1.7, PAL.woodDark, { pen: 'props' });
      for (const px of [-5.4, 0, 5.4]) base.cyl(0.17, 0.19, 2.2, b.cx + px, -1.14, b.cz + sg * 1.9, PAL.woodDark, { pen: 'props' });
      for (let k = 0; k <= 8; k++) base.box(0.15, 1.2, 0.15, b.cx - b.half + 0.15 + (k * (len - 0.3)) / 8, b.base + 0.6, b.cz + sg * (w - 0.1), PAL.wood, { pen: 'props' });
      base.box(len, 0.1, 0.2, b.cx, b.base + 1.22, b.cz + sg * (w - 0.1), PAL.woodDark, { pen: 'props' });
      base.box(len, 0.08, 0.08, b.cx, b.base + 0.68, b.cz + sg * (w - 0.1), PAL.wood, { pen: 'details' });
    }
    for (const px of [-5.4, 0, 5.4]) base.box(0.14, 0.14, 4.4, b.cx + px, -0.75, b.cz, PAL.woodDark, { pen: 'details' }, 0.5);
    for (let x = -b.half + 0.45; x < b.half; x += 0.45) detail.seg('details', b.cx + x, b.base + 0.006, b.cz - w, b.cx + x, b.base + 0.006, b.cz + w);
  }
}

/* ───────────────────────────── lamp posts & well ───────────────────────────── */

export const LAMP_HEAD_Y = 3.8;
export function buildLamp(L: Layers, x: number, z: number): void {
  const y = walkH(x, z), o: PartOpts = { pen: 'props' };
  L.base.cyl(0.12, 0.16, 0.5, x, y + 0.25, z, PAL.iron, o);
  L.base.cyl(0.045, 0.06, 3.05, x, y + 2.0, z, PAL.iron, o, 6);
  L.base.cyl(0.1, 0.07, 0.1, x, y + 3.55, z, PAL.iron, o, 6);
  L.base.cyl(0.21, 0.13, 0.42, x, y + LAMP_HEAD_Y, z, PAL.lampGlass, o, 6);
  L.base.add(new THREE.ConeGeometry(0.29, 0.24, 6), PAL.iron, o, L.base.place(x, y + 4.13, z));
  L.base.box(0.05, 0.1, 0.05, x, y + 4.3, z, PAL.iron, { lines: 'none' });
  L.base.box(0.5, 0.04, 0.04, x, y + 3.3, z, PAL.iron, { lines: 'none' });
  L.glow.cyl(0.215, 0.135, 0.4, x, y + LAMP_HEAD_Y, z, GLOWS[0], { emissive: GLOWS[0], lines: 'none', cast: false, receive: false }, 6);
}

/** The well in the square: a handful of unique meshes, so it goes through `B` directly. */
export function buildWell(b: B, d: Drawing): void {
  const { x, z } = WELL, y = 0.1, p = d.root;
  b.cyl(d, p, 1.8, 1.88, 0.14, [x, y + 0.07, z], PAL.stoneDark, { pen: 'furniture', cast: false }, 18);
  const prof = [[0.8, 0.3], [0.8, 0.92], [1.2, 0.92], [1.2, 0.8], [1.12, 0.77], [1.12, 0.12]].map((q) => new THREE.Vector2(q[0], q[1]));
  b.mesh(d, p, new THREE.LatheGeometry(prof, 18), [x, y, z], PAL.stone, { pen: 'furniture', collide: 'move', tag: 'well', side: THREE.DoubleSide });
  b.cyl(d, p, 0.8, 0.8, 0.04, [x, y + 0.42, z], '#5d7b88', { lines: 'none', cast: false }, 18);
  for (const sx of [-1, 1]) b.box(d, p, [0.15, 1.75, 0.15], [x + sx * 1.0, y + 0.92 + 0.87, z], PAL.wood, { pen: 'props' });
  b.cyl(d, p, 0.075, 0.075, 2.3, [x, y + 2.3, z], PAL.woodDark, { pen: 'props', rot: [0, 0, Math.PI / 2] }, 8);
  b.box(d, p, [0.06, 0.4, 0.06], [x + 1.2, y + 2.14, z], PAL.iron, { pen: 'details' });
  b.box(d, p, [0.06, 0.06, 0.3], [x + 1.2, y + 1.96, z + 0.13], PAL.iron, { pen: 'details' });
  for (const sg of [-1, 1]) b.box(d, p, [2.9, 0.08, 1.15], [x, y + 2.92, z + sg * 0.44], '#b5654f', { pen: 'furniture', rot: [sg * 0.62, 0, 0] });
  b.box(d, p, [3.0, 0.1, 0.16], [x, y + 3.27, z], '#9a5544', { pen: 'props' });
  b.cyl(d, p, 0.014, 0.014, 0.95, [x + 0.15, y + 1.8, z], '#8a7a5c', { lines: 'none', cast: false }, 5);
  b.cyl(d, p, 0.17, 0.13, 0.27, [x + 0.15, y + 1.22, z], PAL.woodDark, { pen: 'props' }, 10);
}

/* ───────────────────────────── buildings ───────────────────────────── */

export function buildBuilding(L: Layers, s: BuildingSpec, d: Drawing, rng: () => number): void {
  if (HERO_REPLACED.has(s.id)) return;
  const { base, detail, glow } = L, all = [base, detail, glow];
  const H = s.floors * 2.85 + 0.35, hw = s.w / 2, hd = s.d / 2, y0 = 0.4;
  const root = new THREE.Matrix4().makeRotationY((s.face * Math.PI) / 2).setPosition(s.x, 0, s.z);
  const push = (m: THREE.Matrix4) => all.forEach((b) => b.push(m));
  const pop = () => all.forEach((b) => b.pop());
  const W: PartOpts = { pen: 'walls' }, P: PartOpts = { pen: 'props' }, D: PartOpts = { pen: 'details' }, NL: PartOpts = { lines: 'none', cast: false };
  push(root);

  base.box(s.w + 0.24, y0, s.d + 0.24, 0, y0 / 2, 0, PAL.plinth, W);
  base.box(s.w, H - y0, s.d, 0, y0 + (H - y0) / 2, 0, s.wall, W);
  if (s.floors === 2) base.box(s.w + 0.12, 0.14, s.d + 0.12, 0, 3.2, 0, s.trim, P);

  /* roof */
  const gable = (w: number, dd: number, rh: number) => {
    base.add(prismGeo(w, dd, rh), s.wall, W, base.place(0, H, 0));
    const ov = 0.45, a = Math.atan2(rh, dd / 2), len = (dd / 2 + ov) / Math.cos(a), th = 0.16;
    for (const sg of [1, -1]) {
      base.box(w + 0.8, th, len, 0, H + rh - (Math.tan(a) * (dd / 2 + ov)) / 2 + th / 2 / Math.cos(a), (sg * (dd / 2 + ov)) / 2, s.roofC, W, sg * a);
      for (let k = 1; k <= 5; k++) {
        const zz = (k / 6) * (dd / 2 + ov), yy = H + rh - Math.tan(a) * zz + th / Math.cos(a) + 0.012;
        detail.seg('details', -(w + 0.8) / 2, yy, sg * zz, (w + 0.8) / 2, yy, sg * zz);
        for (let t = 0; t < w; t += 1.1) { const xx = -(w / 2) + t + (k % 2) * 0.55 + rng() * 0.2; detail.seg('details', xx, yy, sg * zz, xx, yy - Math.tan(a) * 0.3, sg * (zz + 0.3)); }
      }
    }
    base.box(w + 0.9, 0.13, 0.32, 0, H + rh + th * 0.95, 0, s.roofC, P);
  };
  if (s.roof === 'gable') gable(s.w, s.d, s.roofH);
  else if (s.roof === 'gableFront') { push(new THREE.Matrix4().makeRotationY(Math.PI / 2)); gable(s.d, s.w, s.roofH); pop(); }
  else {
    const rw = s.w + 0.9, rd = s.d + 0.9, r = Math.max(0.2, (s.w - s.d) / 2 + 0.3), rh = s.roofH;
    base.box(rw, 0.14, rd, 0, H + 0.07, 0, s.trim, P);
    base.add(hipGeo(rw, rd, rh, r), s.roofC, W, base.place(0, H + 0.14, 0));
    for (let k = 1; k <= 4; k++) {
      const t = k / 5, yy = H + 0.16 + rh * t, xa = (rw / 2) * (1 - t) + r * t, za = (rd / 2) * (1 - t);
      detail.poly('details', [-xa, yy, za, xa, yy, za, xa, yy, -za, -xa, yy, -za], true);
    }
  }
  if (s.chimney) {
    const cx = hw * 0.5, cyy = H + s.roofH * 0.5 + 0.55;
    base.box(0.7, 1.7, 0.7, cx, cyy, -hd * 0.25, '#b98a72', P);
    base.box(0.88, 0.12, 0.88, cx, cyy + 0.9, -hd * 0.25, PAL.stoneDark, D);
    base.cyl(0.13, 0.15, 0.32, cx, cyy + 1.12, -hd * 0.25, '#b5654f', D);
  }

  /* windows: frame, dark pane, lit pane (glow layer), glazing bars, sill */
  const win = (x: number, y: number, Z: number, w = 1.0, h = 1.3, bars = 1, lit = rng() < 0.82) => {
    base.box(w + 0.18, h + 0.18, 0.12, x, y, Z + 0.04, s.trim, P);
    base.box(w, h, 0.06, x, y, Z + 0.085, PAL.glass, NL);
    if (lit) { const gc = GLOWS[Math.floor(rng() * GLOWS.length)]; glow.box(w - 0.02, h - 0.02, 0.02, x, y, Z + 0.125, gc, { emissive: gc, lines: 'none', cast: false, receive: false }); }
    for (let k = 1; k <= bars; k++) base.box(0.05, h, 0.05, x - w / 2 + (k * w) / (bars + 1), y, Z + 0.15, s.trim, NL);
    base.box(w, 0.05, 0.05, x, y + h * 0.14, Z + 0.15, s.trim, NL);
    base.box(w + 0.34, 0.08, 0.24, x, y - h / 2 - 0.1, Z + 0.1, s.trim, D);
  };
  const houseWin = (x: number, y: number, Z: number, front: boolean) => {
    win(x, y, Z);
    if (s.shutters) for (const sx of [-1, 1]) base.box(0.34, 1.36, 0.05, x + sx * 0.77, y, Z + 0.03, s.shutters, D);
    if (front && s.flowers && y < 3) {
      detail.box(1.2, 0.2, 0.24, x, y - 0.95, Z + 0.24, '#b9785a', D);
      for (let k = 0; k < 5; k++) {
        const g = new THREE.IcosahedronGeometry(0.09 + rng() * 0.04, 0);
        detail.add(g, ['#e98fa0', '#f3d36a', '#fbf6ea', '#8fbf7a'][Math.floor(rng() * 4)], { lines: 'none', cast: false }, detail.place(x - 0.48 + k * 0.24, y - 0.8 + rng() * 0.05, Z + 0.26));
      }
    }
  };
  const cols = (len: number, per: number) => { const n = Math.max(1, Math.round(len / per)); return Array.from({ length: n }, (_, i) => -len / 2 + ((i + 0.5) * len) / n); };
  const yG = 1.95, yU = 4.7;
  const doorX = s.shop ? -hw + 1.5 : 0;

  /* front */
  if (s.shop) {
    const x0 = doorX + 1.15, x1 = hw - 0.7, sw = x1 - x0, sx = (x0 + x1) / 2;
    base.box(sw + 0.2, 0.55, 0.16, sx, y0 + 0.3, hd + 0.06, s.trim, P);
    win(sx, y0 + 0.6 + 0.95, hd, sw, 1.9, Math.max(1, Math.round(sw / 1.3) - 1), true);
  } else {
    for (const x of cols(s.w, s.columns ? 2.7 : 2.6)) if (Math.abs(x - doorX) > 1.3) houseWin(x, yG, hd, true);
  }
  if (s.floors === 2) for (const x of cols(s.w, 2.7)) houseWin(x, yU, hd, true);
  if (s.roof === 'gableFront' && s.roofH > 2.6) win(0, H + s.roofH * 0.34, hd, 0.8, 0.8, 1);

  /* door */
  const dz = hd;
  base.box(1.3, 2.3, 0.14, doorX, y0 + 1.15, dz + 0.05, s.trim, P);
  base.box(1.0, 2.1, 0.1, doorX, y0 + 1.05, dz + 0.1, s.door, P);
  base.box(0.07, 0.07, 0.07, doorX + 0.34, y0 + 1.05, dz + 0.17, PAL.brass, NL);
  for (const [py, ph] of [[y0 + 1.5, 0.8], [y0 + 0.55, 0.7]]) detail.poly('details', [doorX - 0.32, py - ph / 2, dz + 0.156, doorX + 0.32, py - ph / 2, dz + 0.156, doorX + 0.32, py + ph / 2, dz + 0.156, doorX - 0.32, py + ph / 2, dz + 0.156], true);
  if (s.columns) {
    base.box(8.6, 0.2, 2.0, 0, 0.1, hd + 1.0, PAL.stone, P); base.box(8.2, 0.2, 1.7, 0, 0.3, hd + 0.85, PAL.stone, P);
    for (const cxx of [-3.5, -1.25, 1.25, 3.5]) {
      base.cyl(0.22, 0.25, 3.2, cxx, y0 + 1.6, hd + 1.3, s.trim, P, 10);
      base.box(0.62, 0.12, 0.62, cxx, y0 + 0.06, hd + 1.3, s.trim, D); base.box(0.62, 0.12, 0.62, cxx, y0 + 3.14, hd + 1.3, s.trim, D);
    }
    base.box(8.4, 0.34, 1.9, 0, y0 + 3.37, hd + 0.9, s.trim, P);
    base.add(prismGeo(1.9, 8.6, 1.15), s.trim, P, base.place(0, y0 + 3.54, hd + 0.9, 0, Math.PI / 2, 0));
  } else {
    base.box(1.8, 0.2, 0.8, doorX, 0.1, dz + 0.4, PAL.stone, D); base.box(1.5, 0.2, 0.45, doorX, 0.3, dz + 0.22, PAL.stone, D);
  }
  if (s.porch) {
    for (const sx of [-1, 1]) base.box(0.12, 2.25, 0.12, doorX + sx * 0.85, y0 + 1.12, dz + 0.72, s.trim, P);
    for (const sx of [-1, 1]) base.box(1.15, 0.09, 1.2, doorX + sx * 0.5, y0 + 2.6, dz + 0.5, s.roofC, P, 0, 0, -sx * 0.5);
  }
  if (s.awning) {
    const x0 = doorX - 0.75, x1 = hw - 0.5, n = Math.max(3, Math.round((x1 - x0) / 0.8)), sw = (x1 - x0) / n;
    for (let k = 0; k < n; k++) base.box(sw, 0.05, 1.35, x0 + (k + 0.5) * sw, 2.9, hd + 0.72, k % 2 ? '#fbf3e2' : s.awning, { pen: 'details', angle: 60 }, 0.34);
    base.box(x1 - x0, 0.16, 0.04, (x0 + x1) / 2, 2.6, hd + 1.36, s.awning, D);
  }

  /* sides and back */
  for (const [ry, len, Z] of [[Math.PI / 2, s.d, hw], [-Math.PI / 2, s.d, hw], [Math.PI, s.w, hd]] as [number, number, number][]) {
    push(new THREE.Matrix4().makeRotationY(ry));
    for (const x of cols(len, 3.4)) { houseWin(x, yG, Z, false); if (s.floors === 2) houseWin(x, yU, Z, false); }
    pop();
  }
  if (s.timber && s.floors === 2) {
    const n = Math.max(2, Math.round(s.w / 2.7));
    for (let i = 0; i <= n; i++) {
      base.box(0.14, H - 3.3, 0.05, Math.max(-hw + 0.08, Math.min(hw - 0.08, -hw + (i * s.w) / n)), 3.27 + (H - 3.3) / 2, hd + 0.02, '#7a5a44', D);
    }
  }
  pop();

  /* sign board: its own textured mesh (needs UVs), placed in world space */
  if (s.sign) {
    const sw = Math.min(s.columns ? 8.2 : s.w - 1.2, 0.36 * s.sign.length + 1.3), sx = s.shop ? (doorX - 0.75 + hw - 0.5) / 2 : 0;
    const tex = textTex([{ t: s.sign, font: '78px "IM Fell English", Georgia, serif', color: s.signFg ?? '#2b2620', y: 68 }],
      Math.round((128 * sw) / 0.62), 128, s.signBg ?? '#f4ecd8');
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.62, 0.1), d.mat('#ffffff', { map: tex }));
    mesh.position.set(sx, s.columns ? 4.02 : 3.42, s.columns ? hd + 1.86 : hd + 0.1).applyMatrix4(root);
    mesh.rotation.y = (s.face * Math.PI) / 2;
    d.root.add(mesh);
    mesh.updateWorldMatrix(true, false);
    d.add(mesh, { pen: 'props', lines: 'edges' });
  }
}
