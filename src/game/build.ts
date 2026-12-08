/* ─────────────────────────────────────────────────────────────────────────────
 * STAND-IN — NOT THE REAL MARGINALIA ENGINE FILE.
 * Implements the documented `build.ts` API (V3, Collider, BOpts, rand, rr, B,
 * textTex). Replace with the real `build.ts`.
 * ──────────────────────────────────────────────────────────────────────────── */
import * as THREE from 'three';
import { Drawing, canvasTex, type Pen, type LineMode } from './sketch';

export type V3 = [number, number, number];
export interface Collider { min: THREE.Vector3; max: THREE.Vector3; on: boolean; cam: boolean; move: boolean; tag?: string; }
export interface BOpts {
  rot?: V3; pen?: Pen; lines?: LineMode; anchor?: THREE.Object3D; collide?: boolean | 'cam' | 'move';
  map?: THREE.Texture; emissive?: string; emissiveMap?: boolean; cast?: boolean; receive?: boolean;
  hullPx?: number; tag?: string; side?: THREE.Side; wash?: number;
}

let seed = 1337;
export function rand(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function rr(a: number, b: number): number { return a + (b - a) * rand(); }

export class B {
  colliders: Collider[];
  constructor(colliders: Collider[]) { this.colliders = colliders; }

  mesh(d: Drawing, parent: THREE.Object3D, geo: THREE.BufferGeometry, pos: V3, color: string, o: BOpts = {}): THREE.Mesh {
    const mat = d.mat(color, { map: o.map ?? null, emissive: o.emissive, side: o.side, wash: o.wash });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    parent.add(m);
    m.updateWorldMatrix(true, false);
    d.add(m, { pen: o.pen, lines: o.lines, anchor: o.anchor, hullPx: o.hullPx, cast: o.cast, receive: o.receive });
    if (o.collide) this.collide(m, o.collide === true ? 'both' : o.collide, o.tag);
    return m;
  }

  collide(o: THREE.Object3D, kind: 'both' | 'cam' | 'move' = 'both', tag?: string, pad = 0): Collider {
    o.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(o).expandByScalar(pad);
    const c: Collider = { min: box.min, max: box.max, on: true, cam: kind !== 'move', move: kind !== 'cam', tag };
    this.colliders.push(c);
    return c;
  }

  box(d: Drawing, parent: THREE.Object3D, size: V3, pos: V3, color: string, o?: BOpts): THREE.Mesh {
    return this.mesh(d, parent, new THREE.BoxGeometry(size[0], size[1], size[2]), pos, color, o);
  }

  cyl(d: Drawing, parent: THREE.Object3D, rt: number, rb: number, h: number, pos: V3, color: string, o?: BOpts, seg = 12): THREE.Mesh {
    return this.mesh(d, parent, new THREE.CylinderGeometry(rt, rb, h, seg), pos, color, o);
  }

  sphere(d: Drawing, parent: THREE.Object3D, r: number, pos: V3, color: string, o?: BOpts, scale?: V3): THREE.Mesh {
    const g = new THREE.SphereGeometry(r, 12, 9);
    if (scale) g.scale(scale[0], scale[1], scale[2]);
    return this.mesh(d, parent, g, pos, color, { lines: 'hull', ...o });
  }

  tube(d: Drawing, parent: THREE.Object3D, pts: V3[], r: number, color: string, o?: BOpts): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    return this.mesh(d, parent, new THREE.TubeGeometry(curve, Math.max(4, pts.length * 4), r, 6, false), [0, 0, 0], color, { lines: 'hull', ...o });
  }

  wall(d: Drawing, parent: THREE.Object3D, axis: 'x' | 'z', fixed: number, from: number, to: number, h: number, color: string,
    openings: { c: number; w: number; y0?: number; y1: number }[] = [], inner: 1 | -1 = 1, trim?: string, wains?: string, t = 0.15): void {
    const piece = (a: number, b: number, y0: number, y1: number, col: string, thick = t, pen: Pen = 'walls') => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const len = b - a, mid = (a + b) / 2, off = thick === t ? 0 : inner * (t / 2 + (thick - t) / 2 + 0.005);
      const size: V3 = axis === 'x' ? [len, y1 - y0, thick] : [thick, y1 - y0, len];
      const pos: V3 = axis === 'x' ? [mid, (y0 + y1) / 2, fixed + off] : [fixed + off, (y0 + y1) / 2, mid];
      this.box(d, parent, size, pos, col, { pen, collide: thick === t });
    };
    const ops = [...openings].sort((p, q) => p.c - q.c);
    let cur = from;
    for (const op of ops) {
      const a = op.c - op.w / 2, b = op.c + op.w / 2;
      piece(cur, a, 0, h, color);
      piece(a, b, op.y1, h, color);
      if (op.y0 && op.y0 > 0) piece(a, b, 0, op.y0, color);
      cur = b;
    }
    piece(cur, to, 0, h, color);
    if (wains) piece(from, to, 0.1, 0.95, wains, t + 0.03, 'furniture');
    if (trim) piece(from, to, 0, 0.1, trim, t + 0.05, 'furniture');
  }

  floor(d: Drawing, parent: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, color: string,
    style: 'planks' | 'tiles' | 'concrete', y = 0): void {
    this.box(d, parent, [x1 - x0, 0.1, z1 - z0], [(x0 + x1) / 2, y - 0.05, (z0 + z1) / 2], color, { pen: 'walls', cast: false });
    const segs: number[] = [];
    if (style === 'planks') for (let z = z0 + 0.3; z < z1; z += 0.3) segs.push(x0, y + 0.002, z, x1, y + 0.002, z);
    if (style === 'tiles') {
      for (let z = z0 + 0.6; z < z1; z += 0.6) segs.push(x0, y + 0.002, z, x1, y + 0.002, z);
      for (let x = x0 + 0.6; x < x1; x += 0.6) segs.push(x, y + 0.002, z0, x, y + 0.002, z1);
    }
    if (segs.length) d.addSegs(segs, 'details', null, parent);
  }

  ceiling(d: Drawing, parent: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, h: number, color: string, tiles?: boolean): void {
    this.box(d, parent, [x1 - x0, 0.1, z1 - z0], [(x0 + x1) / 2, h + 0.05, (z0 + z1) / 2], color, { pen: 'walls', cast: false });
    if (!tiles) return;
    const segs: number[] = [];
    for (let z = z0 + 0.6; z < z1; z += 0.6) segs.push(x0, h - 0.002, z, x1, h - 0.002, z);
    for (let x = x0 + 0.6; x < x1; x += 0.6) segs.push(x, h - 0.002, z0, x, h - 0.002, z1);
    d.addSegs(segs, 'details', null, parent);
  }
}

export function textTex(
  lines: { t: string; font: string; color?: string; x?: number; y: number; align?: CanvasTextAlign }[],
  w = 512, h = 128, bg?: string,
): THREE.CanvasTexture {
  return canvasTex(w, h, (c) => {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
    c.textBaseline = 'middle';
    for (const l of lines) {
      c.font = l.font;
      c.fillStyle = l.color ?? '#2b2620';
      c.textAlign = l.align ?? 'center';
      c.fillText(l.t, l.x ?? w / 2, l.y);
    }
  });
}
