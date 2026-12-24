/**
 * Wren's Hollow — weathering.ts
 *
 * Shared procedural <canvas> textures and causal-detail builders for town
 * modules. Depends only on `three`: no images, no extra packages. All
 * randomness is seeded, so the same arguments give the same pixels and meshes.
 *
 * Conventions
 *   • 1 unit = 1 m, Y up. Wall-mounted helpers lie in the XY plane and face +Z
 *     (the module contract's front). Rotate about Y for other facades.
 *   • Textures are seamless, cached and already coloured: use them on a WHITE
 *     material. They are shared, so don't edit `.repeat` on them; scale UVs
 *     instead (`applyWorldUVs` with `texture.userData.metersPerTile`).
 *   • Colour handling follows `THREE.ColorManagement.enabled`, so both a stock
 *     three.js scene and the game's raw-sRGB pipeline show matching colours.
 *
 * In the game: draw textured walls with `d.mat('#ffffff', { map })` on their
 * own mesh (townBuild's `Batch` strips UVs), and let `d.add` do the inking.
 *
 * @example
 *   const tex = makePlasterTexture('#f3e3c3', 7);
 *   const geo = applyWorldUVs(new THREE.BoxGeometry(4, 3, 0.3), tex.userData.metersPerTile);
 *   const wall = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }));
 *   createInkEdges(wall);
 */
import * as THREE from 'three';

export type RunoffKind = 'rain' | 'rust';

const TAU = Math.PI * 2;
/** Tile textures are SIZE × SIZE pixels. */
const SIZE = 512;
const { clamp, lerp, smoothstep, euclideanModulo: mod } = THREE.MathUtils;

/* ───────────────────────────── seeded randomness ───────────────────────────── */

type Rng = () => number;
type Noise2 = (u: number, v: number) => number;

/** mulberry32. */
function createRng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a over a label, so each generator and element gets an independent stream. */
function hashSeed(...parts: (string | number)[]): number {
  const text = parts.join(':');
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const range = (rng: Rng, min: number, max: number) => min + (max - min) * rng();

/** Value noise that repeats every 1.0 in u and v: the basis of seamless tiling. */
function tileNoise(seed: number, cellsX: number, cellsY = cellsX): Noise2 {
  const rng = createRng(seed);
  const lattice = Float32Array.from({ length: cellsX * cellsY }, () => rng());
  return (u, v) => {
    const x = u * cellsX;
    const y = v * cellsY;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const tx = x - xi;
    const ty = y - yi;
    const sx = tx * tx * (3 - 2 * tx); // smoothstep between lattice points
    const sy = ty * ty * (3 - 2 * ty);
    const x0 = mod(xi, cellsX);
    const x1 = (x0 + 1) % cellsX;
    const y0 = mod(yi, cellsY) * cellsX;
    const y1 = mod(yi + 1, cellsY) * cellsX;
    const top = lattice[y0 + x0] + (lattice[y0 + x1] - lattice[y0 + x0]) * sx;
    const bottom = lattice[y1 + x0] + (lattice[y1 + x1] - lattice[y1 + x0]) * sx;
    return top + (bottom - top) * sy;
  };
}

function tileFbm(seed: number, cells: number, octaves = 4): Noise2 {
  const layers = Array.from({ length: octaves }, (_, i) => tileNoise(seed + i * 1013, cells << i));
  const norm = 2 - 2 ** (1 - octaves);
  return (u, v) => {
    let sum = 0;
    for (let i = 0, amp = 1; i < layers.length; i++, amp *= 0.5) sum += layers[i](u, v) * amp;
    return sum / norm;
  };
}

/* ───────────────────────────── colour + canvas ───────────────────────────── */

type RGB = [number, number, number];
type Pt = [number, number];

const SHADOW: RGB = [62, 46, 66]; // cool violet-brown: painted shadows are never grey
const SUNLIT: RGB = [255, 244, 214]; // warm cream highlights
const INK: RGB = [54, 41, 33];
const MOSS: RGB[] = [[60, 82, 38], [90, 116, 48], [126, 148, 60], [164, 174, 82]];

/** Authored sRGB bytes of a colour, whether colour management is on or off. */
function toRGB(color: THREE.ColorRepresentation): RGB {
  const hex = new THREE.Color(color).getHex(THREE.SRGBColorSpace);
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function mixRGB(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Painterly value shift: negative cools toward shadow, positive warms toward light. */
function tint(c: RGB, amount: number): RGB {
  return mixRGB(c, amount < 0 ? SHADOW : SUNLIT, Math.min(1, Math.abs(amount)));
}

function rgba(c: RGB, alpha = 1): string {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha.toFixed(3)})`;
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // CPU-backed: pixels are read back, and software raster is the most repeatable.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('weathering: 2D canvas is not available');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  return { canvas, ctx };
}

/** Run `draw` for every tile-wrapped copy of a shape that reaches the canvas. */
function wrapped(x: number, y: number, reach: number, draw: (x: number, y: number) => void): void {
  for (let ox = -SIZE; ox <= SIZE; ox += SIZE) {
    if (x + ox + reach < 0 || x + ox - reach > SIZE) continue;
    for (let oy = -SIZE; oy <= SIZE; oy += SIZE) {
      if (y + oy + reach < 0 || y + oy - reach > SIZE) continue;
      draw(x + ox, y + oy);
    }
  }
}

function dab(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, angle: number, style: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fillStyle = style;
  ctx.fill();
}

/** Soft round wash of colour, fading to nothing at radius `r`. */
function bloom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: RGB, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Points of a jagged hand-drawn crack that zig-zags around one heading. */
function wander(rng: Rng, x: number, y: number, heading: number, length: number, jitter: number): Pt[] {
  const pts: Pt[] = [[x, y]];
  for (let d = 0; d < length; d += 5) {
    const angle = heading + (rng() - 0.5) * jitter * 2;
    x += Math.cos(angle) * 5;
    y += Math.sin(angle) * 5;
    pts.push([x, y]);
  }
  return pts;
}

function strokePoints(ctx: CanvasRenderingContext2D, pts: Pt[], width: number, style: string | CanvasGradient) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.stroke();
}

/** Closed, soft-cornered path through the midpoints of `pts` (hand-cut look). */
function tracePebble(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  ctx.beginPath();
  ctx.moveTo(...mid(pts[n - 1], pts[0]));
  for (let i = 0; i < n; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], ...mid(pts[i], pts[(i + 1) % n]));
  ctx.closePath();
}

interface Finish {
  /** Low-frequency value variation, ± fraction. */
  mottle: number;
  /** Warm ↔ cool temperature drift, in 0–255 units. */
  drift: number;
  /** Paper tooth and pigment granulation, in 0–255 units. */
  grain: number;
  /** Extra additive shading (sand ripples). */
  relief?: Noise2;
}

/** Watercolour pass over a whole tile: pigment pooling, temperature drift, paper grain. */
function finishPaint(ctx: CanvasRenderingContext2D, seed: number, { mottle, drift, grain, relief }: Finish) {
  const image = ctx.getImageData(0, 0, SIZE, SIZE);
  const px = image.data;
  const value = tileFbm(hashSeed(seed, 'value'), 4);
  const temperature = tileFbm(hashSeed(seed, 'temperature'), 3, 3);
  const tooth = tileNoise(hashSeed(seed, 'tooth'), 170);
  const rng = createRng(hashSeed(seed, 'grain'));
  for (let y = 0, i = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++, i += 4) {
      const u = x / SIZE;
      const k = 1 + (value(u, v) - 0.5) * 2 * mottle;
      const warm = (temperature(u, v) - 0.5) * 2 * drift;
      const add = (tooth(u, v) - 0.5) * grain * 1.3 + (rng() - 0.5) * grain + (relief ? relief(u, v) : 0);
      px[i] = px[i] * k + warm + add;
      px[i + 1] = px[i + 1] * k + warm * 0.3 + add;
      px[i + 2] = px[i + 2] * k - warm + add;
    }
  }
  ctx.putImageData(image, 0, 0);
}

/* ───────────────────────────── texture cache ───────────────────────────── */

const textureCache = new Map<string, THREE.CanvasTexture>();

/** `metersPerTile` = null marks a one-off decal (clamped, not repeated). */
function cachedTexture(key: string, metersPerTile: number | null, paint: () => HTMLCanvasElement): THREE.CanvasTexture {
  // Colour-managed scenes need the sRGB tag; the game's raw pipeline must not decode.
  const colorSpace = THREE.ColorManagement.enabled ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  const id = `${key}|${colorSpace}`;
  let texture = textureCache.get(id);
  if (!texture) {
    texture = new THREE.CanvasTexture(paint());
    texture.name = key;
    texture.colorSpace = colorSpace;
    texture.anisotropy = 8;
    if (metersPerTile !== null) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.userData.metersPerTile = metersPerTile;
    }
    textureCache.set(id, texture);
  }
  return texture;
}

/* ───────────────────────────── tile textures ───────────────────────────── */

/** Lime plaster: uneven coats, trowel sweeps, pinholes and hairline age cracks. 2.4 m per tile. */
export function makePlasterTexture(baseHex: THREE.ColorRepresentation, seed: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const base = toRGB(baseHex);
  const tex = cachedTexture(`plaster|${base}|${seed}`, 2.4, () => {
    const { canvas, ctx } = createCanvas(SIZE, SIZE);
    const rng = createRng(hashSeed('plaster', seed));
    ctx.fillStyle = rgba(base);
    ctx.fillRect(0, 0, SIZE, SIZE);

    for (let i = 0; i < 26; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = range(rng, 34, 96);
      const c = tint(base, range(rng, -0.24, 0.42));
      wrapped(x, y, r, (px, py) => bloom(ctx, px, py, r, c, 0.4));
    }
    for (let i = 0; i < 170; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = range(rng, 44, 130);
      const a0 = rng() * TAU;
      const sweep = range(rng, 0.45, 0.95);
      const width = range(rng, 7, 22);
      const shade = rng() < 0.5 ? range(rng, -0.26, -0.12) : range(rng, 0.35, 0.75);
      const alpha = range(rng, 0.09, 0.2);
      const ridge = rng() < 0.3; // some sweeps leave a thin shadowed lip
      wrapped(x, y, r + width, (px, py) => {
        ctx.beginPath();
        ctx.arc(px, py, r, a0, a0 + sweep);
        ctx.lineWidth = width;
        ctx.strokeStyle = rgba(tint(base, shade), alpha);
        ctx.stroke();
        if (!ridge) return;
        ctx.beginPath();
        ctx.arc(px, py + 1.5, r + width / 2, a0, a0 + sweep);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = rgba(tint(base, -0.4), 0.16);
        ctx.stroke();
      });
    }
    for (let i = 0; i < 520; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = range(rng, 0.5, 1.7);
      const style = rgba(tint(base, rng() < 0.7 ? -0.45 : 0.6), range(rng, 0.25, 0.55));
      wrapped(x, y, r, (px, py) => dab(ctx, px, py, r, r, 0, style));
    }
    for (let i = 0; i < 2; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const angle = range(rng, 1.1, 2.0);
      const length = range(rng, 45, 105);
      wrapped(x, y, length * 1.5, (px, py) => {
        const r = createRng(hashSeed('crack', seed, i));
        const main = wander(r, px, py, angle, length, 0.9);
        const [bx, by] = main[Math.floor(main.length * 0.45)];
        strokePoints(ctx, main, 1, rgba(INK, 0.28));
        strokePoints(ctx, wander(r, bx, by, angle + 0.9, length * 0.3, 0.9), 0.7, rgba(INK, 0.22));
      });
    }

    finishPaint(ctx, hashSeed('plaster', seed), { mottle: 0.07, drift: 6, grain: 10 });
    return canvas;
  });
  return withRepeat(tex, repeatX, repeatY);
}

/** Weathered vertical boards: flowing grain, knots, butt joints, rusting nails. 1.6 m per tile. */
export function makeWoodPlankTexture(baseHex: THREE.ColorRepresentation, seed: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const base = toRGB(baseHex);
  const tex = cachedTexture(`wood|${base}|${seed}`, 1.6, () => {
    const { canvas, ctx } = createCanvas(SIZE, SIZE);
    const planks = 6;
    const pw = SIZE / planks;
    const rust: RGB = [142, 72, 36];

    /** Vertical line with a wobble that is periodic in y, so it wraps. */
    const flow = (x: number, a1: number, f1: number, p1: number, a2: number, f2: number, p2: number) => {
      ctx.beginPath();
      for (let y = -8; y <= SIZE + 8; y += 8) {
        const px = x + a1 * Math.sin((TAU * f1 * y) / SIZE + p1) + a2 * Math.sin((TAU * f2 * y) / SIZE + p2);
        if (y < 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
    };

    for (let i = 0; i < planks; i++) {
      const rng = createRng(hashSeed('plank', seed, i));
      const x0 = i * pw;
      const col = tint(base, range(rng, -0.2, 0.16));
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, pw, SIZE);
      ctx.clip();

      const g = ctx.createLinearGradient(x0, 0, x0 + pw, 0);
      g.addColorStop(0, rgba(tint(col, 0.14)));
      g.addColorStop(0.3, rgba(col));
      g.addColorStop(1, rgba(tint(col, -0.14)));
      ctx.fillStyle = g;
      ctx.fillRect(x0, 0, pw, SIZE);

      for (let k = 0; k < 12; k++) {
        const gx = x0 + range(rng, 4, pw - 4);
        ctx.strokeStyle = rgba(tint(col, rng() < 0.7 ? -0.45 : 0.45), range(rng, 0.16, 0.42));
        ctx.lineWidth = range(rng, 0.7, 2.6);
        flow(gx, range(rng, 0.8, 3.5), 1 + Math.floor(rng() * 2), rng() * TAU,
          range(rng, 0.3, 1.4), 3 + Math.floor(rng() * 4), rng() * TAU);
      }

      if (rng() < 0.6) {
        const kx = x0 + range(rng, pw * 0.3, pw * 0.7);
        const ky = rng() * SIZE;
        const rx = range(rng, 4, 8);
        const ry = rx * range(rng, 1.5, 2.3);
        for (const py of [ky - SIZE, ky, ky + SIZE]) {
          for (let ring = 3; ring >= 1; ring--) {
            ctx.beginPath();
            ctx.ellipse(kx, py, rx * (1 + ring * 0.42), ry * (1 + ring * 0.3), 0, 0, TAU);
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = rgba(tint(col, -0.45), 0.42 - ring * 0.07);
            ctx.stroke();
          }
          dab(ctx, kx, py, rx, ry, 0, rgba(tint(col, -0.52), 0.85));
          dab(ctx, kx - rx * 0.25, py - ry * 0.2, rx * 0.35, ry * 0.35, 0, rgba(tint(col, -0.2), 0.7));
        }
      }

      // Butt joint with iron nails; water on iron leaves a short rust weep below each.
      const joint = rng() * SIZE;
      for (const jy of [joint - SIZE, joint, joint + SIZE]) {
        ctx.fillStyle = rgba(INK, 0.6);
        ctx.fillRect(x0, jy - 1, pw, 2.4);
        ctx.fillStyle = rgba(SUNLIT, 0.32);
        ctx.fillRect(x0, jy + 2, pw, 1.5);
        for (const [nx, ny] of [[x0 + pw * 0.22, jy - 11], [x0 + pw * 0.78, jy + 13]]) {
          const weep = ctx.createLinearGradient(0, ny, 0, ny + 30);
          weep.addColorStop(0, rgba(rust, 0.55));
          weep.addColorStop(1, rgba(rust, 0));
          ctx.fillStyle = weep;
          ctx.fillRect(nx - 2.2, ny, 4.4, 30);
          dab(ctx, nx, ny, 3, 3, 0, rgba([72, 60, 54], 0.95));
          dab(ctx, nx - 0.8, ny - 0.8, 1.1, 1.1, 0, rgba(SUNLIT, 0.55));
        }
      }
      ctx.restore();
    }

    // Dark gaps between boards with a lit bevel.
    for (let i = 0; i <= planks; i++) {
      const rng = createRng(hashSeed('gap', seed, i % planks));
      const p1 = rng() * TAU;
      const p2 = rng() * TAU;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = rgba(INK, 0.75);
      flow(i * pw, 0.9, 3, p1, 0.6, 7, p2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = rgba(SUNLIT, 0.3);
      flow(i * pw + 2.8, 0.9, 3, p1, 0.6, 7, p2);
    }

    finishPaint(ctx, hashSeed('wood', seed), { mottle: 0.08, drift: 5, grain: 11 });
    return canvas;
  });
  return withRepeat(tex, repeatX, repeatY);
}

function paintRoofTile(ctx: CanvasRenderingContext2D, base: RGB, x: number, y: number, w: number, h: number, seed: number) {
  const rng = createRng(seed);
  const age = rng();
  let col = tint(base, range(rng, -0.13, 0.1));
  if (age < 0.07) col = tint(base, -0.3); // soot-darkened original
  else if (age > 0.93) col = mixRGB(tint(base, 0.16), [238, 184, 138], 0.4); // newer replacement

  const x0 = x + 1.4;
  const x1 = x + w - 1.4;
  const top = y - h * 0.4;
  const lip = y + h;
  const d = h * 0.42;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(x0, top);
    ctx.lineTo(x0, lip - d);
    ctx.bezierCurveTo(x0, lip + d / 3, x1, lip + d / 3, x1, lip - d);
    ctx.lineTo(x1, top);
    ctx.closePath();
  };

  // Cast shadow onto the course below.
  ctx.save();
  ctx.translate(0, 6);
  outline();
  ctx.fillStyle = rgba(SHADOW, 0.45);
  ctx.fill();
  ctx.restore();

  const down = ctx.createLinearGradient(0, top, 0, lip);
  down.addColorStop(0, rgba(tint(col, -0.4)));
  down.addColorStop(0.45, rgba(col));
  down.addColorStop(0.82, rgba(tint(col, 0.16)));
  down.addColorStop(1, rgba(tint(col, -0.05)));
  outline();
  ctx.fillStyle = down;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const across = ctx.createLinearGradient(x0, 0, x1, 0);
  across.addColorStop(0, rgba(SUNLIT, 0.18));
  across.addColorStop(0.45, rgba(SUNLIT, 0));
  across.addColorStop(1, rgba(SHADOW, 0.24));
  ctx.fillStyle = across;
  ctx.fillRect(x0, top, x1 - x0, lip - top + 8);
  for (let i = 0; i < 9; i++) {
    const style = rgba(tint(col, range(rng, -0.3, 0.3)), 0.24);
    dab(ctx, range(rng, x0, x1), range(rng, y, lip), range(rng, 1.5, 4), range(rng, 6, 18), 0, style);
  }
  ctx.restore();

  outline();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = rgba(INK, 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0 + 4, lip - d + 1);
  ctx.bezierCurveTo(x0 + 4, lip + d / 3 - 5, x1 - 4, lip + d / 3 - 5, x1 - 4, lip - d + 1);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(SUNLIT, 0.3);
  ctx.stroke();
}

/** Overlapping scalloped tiles; canvas top = ridge. 2 m per tile (8 courses × 7). */
export function makeRoofTileTexture(baseHex: THREE.ColorRepresentation, seed: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const base = toRGB(baseHex);
  const tex = cachedTexture(`roof|${base}|${seed}`, 2, () => {
    const { canvas, ctx } = createCanvas(SIZE, SIZE);
    const rows = 8; // even, so the half-tile stagger wraps
    const cols = 7;
    const w = SIZE / cols;
    const h = SIZE / rows;
    ctx.fillStyle = rgba(tint(base, -0.45));
    ctx.fillRect(0, 0, SIZE, SIZE);
    // Lowest course first, so every course laps over the one below it.
    for (let row = rows; row >= -1; row--) {
      for (let col = -1; col <= cols; col++) {
        const tileSeed = hashSeed('tile', seed, mod(row, rows), mod(col, cols));
        paintRoofTile(ctx, base, col * w + mod(row, 2) * (w / 2), row * h, w, h, tileSeed);
      }
    }
    finishPaint(ctx, hashSeed('roof', seed), { mottle: 0.08, drift: 6, grain: 11 });
    return canvas;
  });
  return withRepeat(tex, repeatX, repeatY);
}

interface Stone { x: number; y: number; w: number; h: number; seed: number }

function paintStone(ctx: CanvasRenderingContext2D, base: RGB, stone: Stone) {
  const draw = (x: number, y: number) => {
    const rng = createRng(stone.seed);
    const gap = range(rng, 3.5, 5.5);
    const hue: RGB = rng() < 0.5 ? [202, 166, 128] : [134, 150, 168]; // sandstone ↔ slate
    const col = tint(mixRGB(base, hue, range(rng, 0.08, 0.36)), range(rng, -0.18, 0.14));
    const left = x + gap;
    const top = y + gap;
    const w = stone.w - gap * 2;
    const h = stone.h - gap * 2;
    const c = Math.min(11, w * 0.2, h * 0.3);
    const corners: Pt[] = [
      [left + c, top], [left + w * 0.5, top], [left + w - c, top],
      [left + w, top + c], [left + w, top + h * 0.5], [left + w, top + h - c],
      [left + w - c, top + h], [left + w * 0.5, top + h], [left + c, top + h],
      [left, top + h - c], [left, top + h * 0.5], [left, top + c],
    ];
    const pts = corners.map(([px, py]): Pt => [px + range(rng, -3.2, 3.2), py + range(rng, -3.2, 3.2)]);

    ctx.save();
    ctx.translate(1.5, 3.5);
    tracePebble(ctx, pts);
    ctx.fillStyle = rgba(SHADOW, 0.45); // the stone sits proud of its mortar
    ctx.fill();
    ctx.restore();

    tracePebble(ctx, pts);
    ctx.fillStyle = rgba(col);
    ctx.fill();
    ctx.save();
    ctx.clip();
    const g = ctx.createLinearGradient(0, top, 0, top + h);
    g.addColorStop(0, rgba(SUNLIT, 0.45));
    g.addColorStop(0.3, rgba(SUNLIT, 0));
    g.addColorStop(0.65, rgba(SHADOW, 0));
    g.addColorStop(1, rgba(SHADOW, 0.34));
    ctx.fillStyle = g;
    ctx.fillRect(left - 6, top - 6, w + 12, h + 12);
    for (let i = 0; i < 14; i++) {
      const style = rgba(tint(col, range(rng, -0.28, 0.28)), 0.24);
      dab(ctx, left + rng() * w, top + rng() * h, range(rng, 6, 22), range(rng, 3, 9), range(rng, -0.5, 0.5), style);
    }
    for (let i = 0; i < 16; i++) {
      dab(ctx, left + rng() * w, top + rng() * h, range(rng, 0.7, 1.9), range(rng, 0.6, 1.4), 0, rgba(tint(col, -0.48), 0.5));
    }
    if (rng() < 0.2) {
      const crack = wander(rng, left + w * range(rng, 0.25, 0.75), top, range(rng, 1.1, 2), h * 0.8, 1);
      strokePoints(ctx, crack, 1.2, rgba(INK, 0.42));
    }
    ctx.restore();

    tracePebble(ctx, pts);
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = rgba(INK, 0.52);
    ctx.stroke();
  };
  const reach = Math.max(stone.w, stone.h) / 2 + 8;
  wrapped(stone.x + stone.w / 2, stone.y + stone.h / 2, reach, (cx, cy) => draw(cx - stone.w / 2, cy - stone.h / 2));
}

/** Coursed masonry: a whole number of courses, each wrapping horizontally. */
function paintMasonry(ctx: CanvasRenderingContext2D, base: RGB, seed: number) {
  const rng = createRng(hashSeed('courses', seed));
  const mortar = mixRGB(tint(base, 0.2), [212, 200, 178], 0.55);
  ctx.fillStyle = rgba(mortar);
  ctx.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rgba(tint(mortar, rng() < 0.6 ? -0.35 : 0.5), 0.5);
    ctx.fillRect(rng() * SIZE, rng() * SIZE, 1.8, 1.8);
  }

  const weights = Array.from({ length: 6 }, () => range(rng, 0.8, 1.25));
  const total = weights.reduce((sum, v) => sum + v, 0);
  const stones: Stone[] = [];
  const beds: number[] = [];
  let y = 0;
  weights.forEach((weight, row) => {
    const h = (weight / total) * SIZE;
    const start = rng() * SIZE;
    beds.push(y);
    for (let x = start, col = 0; start + SIZE - x > 1; col++) {
      let w = range(rng, 72, 158);
      if (start + SIZE - x - w < 60) w = start + SIZE - x;
      stones.push({ x: x % SIZE, y, w, h, seed: hashSeed('stone', seed, row, col) });
      x += w;
    }
    y += h;
  });
  for (const stone of stones) paintStone(ctx, base, stone);
  return { stones, beds };
}

/** Coursed, hand-cut stone with raised blocks and speckled mortar. 2 m per tile. */
export function makeStoneWallTexture(baseHex: THREE.ColorRepresentation, seed: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const base = toRGB(baseHex);
  const tex = cachedTexture(`stone|${base}|${seed}`, 2, () => {
    const { canvas, ctx } = createCanvas(SIZE, SIZE);
    paintMasonry(ctx, base, seed);
    finishPaint(ctx, hashSeed('stone', seed), { mottle: 0.08, drift: 6, grain: 13 });
    return canvas;
  });
  return withRepeat(tex, repeatX, repeatY);
}

/** A small cushion of moss: shaded underside, brighter leaflets toward the lit top. */
function paintMossCushion(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  wrapped(x, y, r * 2.2, (px, py) => {
    const rng = createRng(seed);
    dab(ctx, px, py + r * 0.35, r * 1.3, r * 0.75, 0, rgba(SHADOW, 0.35));
    for (let i = 0; i < 6; i++) {
      dab(ctx, px + range(rng, -r, r), py + range(rng, -0.4, 0.4) * r, r * range(rng, 0.4, 0.7),
        r * range(rng, 0.3, 0.5), 0, rgba(MOSS[0], 0.92));
    }
    for (let i = 0; i < 22; i++) {
      const a = rng() * TAU;
      const dist = Math.sqrt(rng()) * r;
      const ly = py + Math.sin(a) * dist * 0.65;
      const tone = ly < py - r * 0.15 ? (rng() < 0.5 ? 3 : 2) : rng() < 0.6 ? 1 : 2;
      dab(ctx, px + Math.cos(a) * dist * 1.25, ly, range(rng, 1, 2.6), range(rng, 1, 2.2), 0, rgba(MOSS[tone], 0.94));
    }
  });
}

/** Water held by a moss cushion darkens the stone in a few thin drips below it. */
function paintSeep(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, length: number, seed: number) {
  const dampness: RGB = [46, 56, 40];
  wrapped(x, y + length / 2, length, (px, py) => {
    const rng = createRng(seed);
    const top = py - length / 2;
    bloom(ctx, px, top + r, r * 1.6, dampness, 0.3);
    for (let i = 0; i < 4; i++) {
      const dx = px + range(rng, -0.8, 0.8) * r;
      const end = top + length * range(rng, 0.45, 1);
      const g = ctx.createLinearGradient(0, top, 0, end);
      g.addColorStop(0, rgba(dampness, 0.42));
      g.addColorStop(1, rgba(dampness, 0));
      strokePoints(ctx, [[dx, top], [dx + range(rng, -2, 2), (top + end) / 2], [dx + range(rng, -3, 3), end]],
        range(rng, 2, 5), g);
    }
  });
}

/** Damp masonry: moss packed into the joints, seep stains and pale lichen. 2 m per tile. */
export function makeMossyStoneTexture(baseHex: THREE.ColorRepresentation, seed: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const base = toRGB(baseHex);
  const tex = cachedTexture(`mossy|${base}|${seed}`, 2, () => {
    const { canvas, ctx } = createCanvas(SIZE, SIZE);
    const { stones, beds } = paintMasonry(ctx, base, seed);
    const rng = createRng(hashSeed('moss', seed));
    const damp = tileNoise(hashSeed('damp', seed), 5);

    for (let i = 0; i < 24; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = range(rng, 26, 70);
      wrapped(x, y, r, (px, py) => bloom(ctx, px, py, r, [58, 74, 46], 0.24));
    }
    // Water sits on ledges, so moss packs the bed joints wherever it stays damp.
    for (const bed of beds) {
      for (let x = 0; x < SIZE; x += 7) {
        const wet = damp(x / SIZE, bed / SIZE);
        if (wet < 0.36 || rng() > wet + 0.25) continue;
        const cx = x + range(rng, -4, 4);
        const cy = bed + range(rng, -1, 4);
        const r = range(rng, 5, 11) * (wet + 0.45);
        if (rng() < 0.18) paintSeep(ctx, cx, cy, r, range(rng, 26, 64), hashSeed('seep', seed, Math.round(bed), x));
        paintMossCushion(ctx, cx, cy, r, hashSeed('cushion', seed, Math.round(bed), x));
      }
    }
    // Head joints only hold moss near their foot, where drips collect.
    stones.forEach((stone, i) => {
      if (rng() > 0.4) return;
      for (let k = 0; k < 3; k++) {
        paintMossCushion(ctx, stone.x + range(rng, -3, 3), stone.y + stone.h * (1 - k * 0.17), 6.5 - k * 1.5,
          hashSeed('head', seed, i, k));
      }
    });
    for (let i = 0; i < 16; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = range(rng, 6, 17);
      const col: RGB = rng() < 0.7 ? [186, 196, 160] : [204, 176, 104];
      wrapped(x, y, r + 4, (px, py) => {
        const local = createRng(hashSeed('lichen', seed, i));
        for (let k = 0; k < 42; k++) {
          const a = local() * TAU;
          const rim = local() < 0.55;
          const dist = (rim ? range(local, 0.75, 1) : local() * 0.75) * r;
          dab(ctx, px + Math.cos(a) * dist, py + Math.sin(a) * dist, range(local, 1, 3), range(local, 1, 2.4), 0,
            rgba(col, rim ? 0.75 : 0.35));
        }
      });
    }

    finishPaint(ctx, hashSeed('mossy', seed), { mottle: 0.1, drift: 5, grain: 13 });
    return canvas;
  });
  return withRepeat(tex, repeatX, repeatY);
}

/** Dry beach sand with wind ripples, pebbles and shell chips. 3 m per tile. */
export function makeSandTexture(seed: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = cachedTexture(`sand|${seed}`, 3, () => {
    const { canvas, ctx } = createCanvas(SIZE, SIZE);
    const rng = createRng(hashSeed('sand', seed));
    const base: RGB = [229, 203, 150];
    ctx.fillStyle = rgba(base);
    ctx.fillRect(0, 0, SIZE, SIZE);

    for (let i = 0; i < 18; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = range(rng, 40, 110);
      const c: RGB = rng() < 0.5 ? [206, 172, 120] : [248, 231, 188];
      wrapped(x, y, r, (px, py) => bloom(ctx, px, py, r, c, 0.35));
    }
    for (let i = 0; i < 11000; i++) {
      const s = range(rng, 0.8, 2);
      ctx.fillStyle = rng() < 0.55 ? rgba([142, 108, 76], range(rng, 0.2, 0.5)) : rgba([255, 246, 220], range(rng, 0.35, 0.75));
      ctx.fillRect(rng() * SIZE, rng() * SIZE, s, s);
    }
    const pebbles: RGB[] = [[170, 146, 122], [146, 138, 130], [236, 220, 194], [186, 134, 100]];
    for (let i = 0; i < 34; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const rx = range(rng, 2, 6);
      const ry = rx * range(rng, 0.55, 0.85);
      const angle = rng() * TAU;
      const col = pebbles[Math.floor(rng() * pebbles.length)];
      wrapped(x, y, rx + 5, (px, py) => {
        dab(ctx, px + 2, py + 2.5, rx, ry, angle, rgba(SHADOW, 0.3));
        dab(ctx, px, py, rx, ry, angle, rgba(col));
        dab(ctx, px - rx * 0.25, py - ry * 0.3, rx * 0.4, ry * 0.3, angle, rgba(SUNLIT, 0.6));
      });
    }
    for (let i = 0; i < 7; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = range(rng, 7, 13);
      const a = rng() * TAU;
      const col: RGB = rng() < 0.5 ? [247, 228, 214] : [236, 198, 176];
      wrapped(x, y, r + 4, (px, py) => {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, r, a - 0.95, a + 0.95);
        ctx.closePath();
        ctx.fillStyle = rgba(col);
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = rgba(INK, 0.45);
        ctx.stroke();
        for (let k = -2; k <= 2; k++) {
          const ridge: Pt[] = [[px, py], [px + Math.cos(a + k * 0.36) * r * 0.92, py + Math.sin(a + k * 0.36) * r * 0.92]];
          strokePoints(ctx, ridge, 0.8, rgba([150, 108, 86], 0.55));
        }
      });
    }

    const warp = tileFbm(hashSeed('ripple', seed), 3, 3);
    const relief: Noise2 = (u, v) => {
      const s = Math.sin(TAU * (v * 13 + u * 2 + (warp(u, v) - 0.5) * 1.5));
      return s > 0 ? s * s * s * 11 : s * 5; // sharp lit crest, soft trough
    };
    finishPaint(ctx, hashSeed('sand', seed), { mottle: 0.05, drift: 7, grain: 17, relief });
    return canvas;
  });
  return withRepeat(tex, repeatX, repeatY);
}

/* ───────────────────────────── shared materials ───────────────────────────── */

const materialCache = new Map<string, THREE.Material>();

function lambert(
  color: THREE.ColorRepresentation,
  params: Omit<THREE.MeshLambertMaterialParameters, 'color'> = {},
): THREE.MeshLambertMaterial {
  const c = new THREE.Color(color);
  const managed = THREE.ColorManagement.enabled;
  const key = JSON.stringify([c.getHexString(), managed, { ...params, map: params.map?.uuid }]);
  let material = materialCache.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!material) {
    // The game turns colour management off and lights the town dimly because
    // sketch.ts multiplies irradiance by π. Plain Lambert surfaces would look
    // about 3× darker than their neighbours there, so compensate.
    material = new THREE.MeshLambertMaterial({ ...params, color: c.multiplyScalar(managed ? 1 : Math.PI) });
    materialCache.set(key, material);
  }
  return material;
}

/** Alpha-blended wall decal that doesn't z-fight with the surface behind it. */
function decalMaterial(map: THREE.Texture): THREE.MeshLambertMaterial {
  return lambert(0xffffff, {
    map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

function inkMaterial(): THREE.LineBasicMaterial {
  let material = materialCache.get('ink') as THREE.LineBasicMaterial | undefined;
  if (!material) {
    material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    materialCache.set('ink', material);
  }
  return material;
}

/* ───────────────────────────── moss band ───────────────────────────── */

/** Irregular upper edge of a damp patch: 0–1 of its height, along 0–1 of its width. */
function mossProfile(width: number, seed: number): (t: number) => number {
  const broad = tileNoise(hashSeed('profile', seed), Math.max(2, Math.round(width * 2.2)), 1);
  const fine = tileNoise(hashSeed('profile-fine', seed), Math.max(5, Math.round(width * 9)), 1);
  return (t) => {
    const ends = smoothstep(t, 0, 0.12) * smoothstep(1 - t, 0, 0.12);
    const h = clamp(0.1 + broad(t, 0) * 0.9 + (fine(t, 0) - 0.5) * 0.5, 0.1, 1);
    return h * (0.25 + 0.75 * ends);
  };
}

function mossStainTexture(width: number, height: number, seed: number): THREE.CanvasTexture {
  return cachedTexture(`damp|${width}x${height}|${seed}`, null, () => {
    const cw = clamp(Math.round(width * 170), 64, 2048);
    const ch = clamp(Math.round(height * 220), 64, 512);
    const { canvas, ctx } = createCanvas(cw, ch);
    const cells = (metres: number, perMetre: number) => Math.max(4, Math.round(metres * perMetre));
    const profile = mossProfile(width, seed);
    const soak = tileNoise(hashSeed('soak', seed), cells(width, 11), cells(height, 11));
    const speck = tileNoise(hashSeed('speck', seed), cells(width, 48), cells(height, 48));
    const image = ctx.createImageData(cw, ch);
    const px = image.data;
    for (let y = 0, i = 0; y < ch; y++) {
      const v = 1 - (y + 0.5) / ch; // 0 at the bottom edge
      for (let x = 0; x < cw; x++, i += 4) {
        const u = (x + 0.5) / cw;
        const d = v / (profile(u) * (0.65 + 0.7 * soak(u, v)));
        if (d >= 1) continue;
        const leafy = speck(u, v) > 0.58 + d * 0.2;
        const c = leafy ? MOSS[1] : [72, 80, 50];
        const edge = smoothstep(u, 0, 0.04) * smoothstep(1 - u, 0, 0.04);
        px[i] = c[0];
        px[i + 1] = c[1];
        px[i + 2] = c[2];
        px[i + 3] = 255 * edge * (leafy ? 0.92 * (1 - d) ** 0.5 : 0.7 * (1 - d) ** 1.15);
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  });
}

/** Lumpy unit blob used for every moss cushion in a band. */
function cushionGeometry(seed: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 0);
  const position = geometry.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    // Hash by corner so duplicated vertices move together and the shell stays closed.
    const corner = hashSeed(seed, Math.round(v.x * 100), Math.round(v.y * 100), Math.round(v.z * 100));
    v.multiplyScalar(0.72 + createRng(corner)() * 0.6);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Damp moss creeping upward from the bottom edge: a soft stain plus raised
 * cushions. Origin = bottom-centre on the wall face, facing +Z. Rotate by π
 * about Z to hang it below a weep-hole instead.
 */
export function createMossBand(width: number, height: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mossBand';

  const stain = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0.003),
    decalMaterial(mossStainTexture(width, height, seed)),
  );
  stain.receiveShadow = true;
  group.add(stain);

  const rng = createRng(hashSeed('cushions', seed));
  const profile = mossProfile(width, seed);
  /** x, y on the wall, z = bulge off it, r = blob radius, tone 0 (shade) → 1 (lit). */
  const spots: { x: number; y: number; z: number; r: number; tone: number }[] = [];

  // Mounded clumps crowd the damp bottom edge.
  const clumps = clamp(Math.round(width * 15), 6, 90);
  for (let i = 0; i < clumps; i++) {
    const t = (i + rng()) / clumps;
    const size = lerp(0.028, 0.068, profile(t)) * range(rng, 0.7, 1.25) * Math.min(1, height * 3.5);
    const cy = rng() ** 1.7 * profile(t) * height * 0.55;
    for (let k = 0; k < 12; k++) {
      const a = rng() * TAU;
      const d = Math.sqrt(rng());
      spots.push({
        x: clamp((t - 0.5) * width + Math.cos(a) * d * size * 1.5, -width / 2, width / 2),
        y: cy + Math.sin(a) * d * size * 0.8,
        z: Math.sqrt(1 - d * d) * size * 0.3,
        r: size * range(rng, 0.22, 0.4),
        tone: 0.4 + Math.sin(a) * d * 0.45 + range(rng, -0.2, 0.25),
      });
    }
  }
  // A thin carpet stitches the clumps to the ground.
  for (let i = Math.round(width * 70); i > 0; i--) {
    const x = range(rng, -0.48, 0.48) * width;
    spots.push({ x, y: rng() ** 2 * 0.03, z: 0, r: range(rng, 0.008, 0.018), tone: range(rng, 0, 0.4) });
  }
  // A few creeping tendrils climb past the main body.
  const tendrils = Math.max(1, Math.round(width * 1.6));
  for (let i = 0; i < tendrils; i++) {
    let x = range(rng, -0.44, 0.44) * width;
    const top = Math.min(height, (profile(x / width + 0.5) + range(rng, 0.15, 0.45)) * height);
    for (let y = 0; y < top; y += 0.022) {
      x = clamp(x + range(rng, -0.014, 0.014), -width / 2, width / 2);
      spots.push({ x, y, z: 0, r: lerp(0.017, 0.006, y / top) * range(rng, 0.8, 1.2), tone: (y / top) * 0.9 });
    }
  }

  const cushions = new THREE.InstancedMesh(cushionGeometry(seed), lambert(0xffffff), spots.length);
  const tones = ['#3d5427', '#4f6a2c', '#688233', '#849a40', '#a3ad50'];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  spots.forEach((s, i) => {
    dummy.position.set(s.x, Math.max(s.y, s.r * 0.35), s.z + s.r * 0.3 + 0.003);
    dummy.scale.set(s.r * range(rng, 1, 1.35), s.r * range(rng, 0.75, 1.05), s.r * range(rng, 0.6, 0.9));
    dummy.rotation.set(range(rng, -0.5, 0.5), range(rng, -0.5, 0.5), range(rng, -1.5, 1.5));
    dummy.updateMatrix();
    cushions.setMatrixAt(i, dummy.matrix);
    cushions.setColorAt(i, color.set(tones[clamp(Math.floor(s.tone * tones.length), 0, tones.length - 1)]));
  });
  cushions.receiveShadow = true;
  group.add(cushions);
  return group;
}

/* ───────────────────────────── runoff streak ───────────────────────────── */

const RUNOFF: Record<RunoffKind, { wash: RGB; core: RGB }> = {
  rain: { wash: [110, 96, 78], core: [78, 64, 54] },
  rust: { wash: [170, 94, 44], core: [124, 58, 28] },
};

function runoffTexture(width: number, length: number, seed: number, kind: RunoffKind): THREE.CanvasTexture {
  const cw = clamp(Math.round(width * 400), 64, 512);
  const ch = clamp(Math.round(length * 300), 64, 1024);
  return cachedTexture(`runoff|${kind}|${cw}x${ch}|${seed}`, null, () => {
    const { canvas, ctx } = createCanvas(cw, ch);
    const rng = createRng(hashSeed('runoff', kind, seed));
    const { wash, core } = RUNOFF[kind];

    const body = ctx.createLinearGradient(0, 0, 0, ch);
    body.addColorStop(0, rgba(wash, 0.36));
    body.addColorStop(0.5, rgba(wash, 0.18));
    body.addColorStop(1, rgba(wash, 0));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cw * 0.08, 0);
    ctx.lineTo(cw * 0.92, 0);
    ctx.bezierCurveTo(cw * 0.86, ch * 0.3, cw * 0.82, ch * 0.55, cw * 0.7, ch * 0.78);
    ctx.quadraticCurveTo(cw * 0.5, ch * 0.62, cw * 0.32, ch * 0.9);
    ctx.bezierCurveTo(cw * 0.2, ch * 0.6, cw * 0.14, ch * 0.3, cw * 0.08, 0);
    ctx.fill();

    const drips = 4 + Math.floor(rng() * 3) + Math.round(width * 8);
    for (let i = 0; i < drips; i++) {
      const x = cw * (0.5 + (rng() - rng()) * 0.5);
      const len = ch * (i ? range(rng, 0.25, 0.85) : 0.98);
      const w = range(rng, 0.06, 0.18) * cw;
      const sway = range(rng, -0.07, 0.07) * cw;
      const phase = rng() * TAU;
      const g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, rgba(core, range(rng, 0.26, 0.48)));
      g.addColorStop(0.65, rgba(core, 0.2));
      g.addColorStop(1, rgba(core, 0));
      const steps = 14;
      const at = (k: number) => x + (sway * k) / steps + Math.sin(k * 0.8 + phase) * cw * 0.014;
      const half = (k: number) => (w / 2) * (1 - (0.7 * k) / steps);
      ctx.beginPath();
      for (let k = 0; k <= steps; k++) ctx.lineTo(at(k) - half(k), (len * k) / steps);
      for (let k = steps; k >= 0; k--) ctx.lineTo(at(k) + half(k), (len * k) / steps);
      ctx.fillStyle = g;
      ctx.fill();
      if (rng() < 0.6) dab(ctx, at(steps * 0.85), len * 0.85, w * 0.24, w * 0.46, 0, rgba(core, 0.24));
    }
    bloom(ctx, cw / 2, 0, cw * 0.55, core, 0.32); // damp halo at the source

    // Feather the sides and the source so the quad never shows.
    ctx.globalCompositeOperation = 'destination-in';
    const sides = ctx.createLinearGradient(0, 0, cw, 0);
    sides.addColorStop(0, 'rgba(0,0,0,0)');
    sides.addColorStop(0.28, 'rgba(0,0,0,1)');
    sides.addColorStop(0.72, 'rgba(0,0,0,1)');
    sides.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sides;
    ctx.fillRect(0, 0, cw, ch);
    const source = ctx.createLinearGradient(0, 0, 0, ch);
    source.addColorStop(0, 'rgba(0,0,0,0.35)');
    source.addColorStop(0.07, 'rgba(0,0,0,1)');
    source.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = source;
    ctx.fillRect(0, 0, cw, ch);
    ctx.globalCompositeOperation = 'source-over';
    // Break the wash up with paper grain.
    const image = ctx.getImageData(0, 0, cw, ch);
    const tooth = tileNoise(hashSeed('runoff-tooth', seed), Math.ceil(cw / 5), Math.ceil(ch / 14));
    for (let i = 3, p = 0; i < image.data.length; i += 4, p++) {
      image.data[i] *= 0.74 + 0.52 * tooth((p % cw) / cw, Math.floor(p / cw) / ch);
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  });
}

/**
 * Dark rain (or rust) stain running down from a sill, awning or weep-hole.
 * Origin = top-centre (the water source) on the wall face; it runs toward −Y.
 */
export function createRunoffStreak(width: number, length: number, seed: number, kind: RunoffKind = 'rain'): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length).translate(0, -length / 2, 0.004),
    decalMaterial(runoffTexture(width, length, seed, kind)),
  );
  mesh.name = 'runoffStreak';
  mesh.receiveShadow = true;
  return mesh;
}

/* ───────────────────────────── seam weeds ───────────────────────────── */

/** [root colour, tip colour] — fresh, olive and sun-dried. */
const WEEDS: [string, string][] = [['#4c682b', '#a6c05c'], ['#587231', '#bac76a'], ['#6b6e32', '#d0bd70']];

/**
 * Clumped grass and weeds along a seam (wall/pavement joint, curb crack).
 * Origin = centre of the seam at ground level; the seam runs along X.
 */
export function createSeamWeeds(length: number, seed: number): THREE.Group {
  const rng = createRng(hashSeed('weeds', seed));
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  // Both windings with up-tilted normals, so blades light evenly from either side.
  const tri = (pts: THREE.Vector3[], cols: THREE.Color[], normal: THREE.Vector3) => {
    for (const k of [0, 1, 2, 0, 2, 1]) {
      positions.push(pts[k].x, pts[k].y, pts[k].z);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(cols[k].r, cols[k].g, cols[k].b);
    }
  };

  /** Curved, tapering ribbon; returns its tip. */
  const blade = (
    root: THREE.Vector3, angle: number, height: number, bend: number, width: number,
    from: THREE.Color, to: THREE.Color,
  ) => {
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const side = new THREE.Vector3(-out.z, 0, out.x);
    const normal = out.clone().multiplyScalar(0.35).add(up).normalize();
    const rows = [0, 0.4, 0.74, 1].map((s) => {
      const centre = root.clone()
        .addScaledVector(up, height * s * (1 - 0.18 * s * s))
        .addScaledVector(out, bend * s * s);
      const half = (width / 2) * (1 - s) ** 0.6;
      return {
        centre,
        left: centre.clone().addScaledVector(side, -half),
        right: centre.clone().addScaledVector(side, half),
        color: from.clone().lerp(to, s),
      };
    });
    for (let i = 0; i < 3; i++) {
      const a = rows[i];
      const b = rows[i + 1];
      tri([a.left, a.right, b.right], [a.color, a.color, b.color], normal);
      if (i < 2) tri([a.left, b.right, b.left], [a.color, b.color, b.color], normal);
    }
    return rows[3].centre;
  };

  const clusters = Math.max(1, Math.round(length * 2.7));
  for (let c = 0; c < clusters; c++) {
    const cx = -length / 2 + ((c + range(rng, 0.1, 0.9)) / clusters) * length;
    const vigour = rng() < 0.28 ? range(rng, 0.3, 0.55) : range(rng, 0.7, 1.3);
    const [dark, light] = WEEDS[Math.floor(rng() * WEEDS.length)];
    const from = new THREE.Color(dark);
    const to = new THREE.Color(light);
    const root = (spread: number) => new THREE.Vector3(
      clamp(cx + range(rng, -spread, spread) * vigour, -length / 2, length / 2), 0, range(rng, -0.022, 0.022),
    );

    const blades = Math.round(10 + vigour * 16);
    for (let b = 0; b < blades; b++) {
      blade(root(0.075), rng() * TAU, range(rng, 0.09, 0.27) * vigour, range(rng, 0.02, 0.13) * vigour,
        range(rng, 0.012, 0.025), from, to);
    }
    if (rng() < 0.45) { // low broad leaves
      for (let k = 0; k < 4; k++) {
        blade(root(0.05), rng() * TAU, range(rng, 0.025, 0.05), range(rng, 0.04, 0.085), range(rng, 0.03, 0.05), from, to);
      }
    }
    if (rng() < 0.25) { // the odd tiny flower
      const petal = new THREE.Color(rng() < 0.55 ? '#fbf5e4' : '#f2cc55');
      const eye = new THREE.Color('#d99a2b');
      for (let f = 0; f < 2; f++) {
        const tip = blade(root(0.05), rng() * TAU, range(rng, 0.11, 0.2), range(rng, 0.01, 0.05), 0.006, from, to);
        for (let k = 0; k < 5; k++) {
          const a0 = (k / 5) * TAU;
          const a1 = a0 + TAU / 6.5;
          const rim = (a: number) => tip.clone().add(new THREE.Vector3(Math.cos(a) * 0.022, 0.007, Math.sin(a) * 0.022));
          tri([tip, rim(a0), rim(a1)], [eye, petal, petal], up);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geometry, lambert(0xffffff, { vertexColors: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'seamWeeds';
  group.add(mesh);
  return group;
}

/* ───────────────────────────── downspout ───────────────────────────── */

/** Concatenate the positions and normals of several parts into one draw call. */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const values: number[] = [];
    for (const g of flat) for (const value of g.getAttribute(name).array) values.push(value);
    merged.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  }
  return merged;
}

/**
 * Rain downpipe with hopper head, wall brackets, swept elbow and kick-out shoe.
 * Origin = wall face at ground level below the pipe, facing +Z. The hopper's rim
 * sits at `height` (min 0.7): put it under the gutter outlet.
 */
export function createDownspout(height: number, color: THREE.ColorRepresentation = '#555b5e'): THREE.Group {
  const top = Math.max(height, 0.7);
  const r = 0.045;
  const z = r + 0.035; // the pipe stands off the wall on its brackets
  const elbowY = 0.24;
  const metal = lambert(color);
  const band = lambert(new THREE.Color(color).multiplyScalar(0.55));
  const hole = lambert('#2b2620');
  const up = new THREE.Vector3(0, 1, 0);
  const front = new THREE.Vector3(0, 0, 1);
  const turn = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(from, to);

  // Parts are collected per material, then merged: three draw calls per pipe.
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>([[metal, []], [band, []], [hole, []]]);
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, pz: number) => {
    parts.get(material)!.push(geometry.translate(x, y, pz));
  };
  /** Ring around the pipe, perpendicular to `axis`. */
  const collar = (at: THREE.Vector3, axis: THREE.Vector3) => {
    add(new THREE.TorusGeometry(r + 0.004, 0.01, 6, 18).applyQuaternion(turn(front, axis)), band, at.x, at.y, at.z);
  };

  const runTop = top - 0.12;
  add(new THREE.CylinderGeometry(r, r, runTop - elbowY, 14, 1, true), metal, 0, (runTop + elbowY) / 2, z);

  const elbow = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, elbowY, z), new THREE.Vector3(0, 0.1, z), new THREE.Vector3(0, 0.075, z + 0.13),
  );
  add(new THREE.TubeGeometry(elbow, 12, r, 14, false), metal, 0, 0, 0);
  collar(elbow.v0, up);

  const exit = elbow.getTangent(1);
  const along = (d: number) => elbow.v2.clone().addScaledVector(exit, d);
  const shoeAt = along(0.04);
  const shoe = new THREE.CylinderGeometry(r * 1.2, r, 0.08, 14, 1, true).applyQuaternion(turn(up, exit));
  add(shoe, metal, shoeAt.x, shoeAt.y, shoeAt.z);
  collar(along(0.002), exit);
  const mouthAt = along(0.072);
  add(new THREE.CircleGeometry(r * 1.1, 14).applyQuaternion(turn(front, exit)), hole, mouthAt.x, mouthAt.y, mouthAt.z);

  const funnel = new THREE.CylinderGeometry(r * 2.15, r * 1.05, 0.13, 4).toNonIndexed();
  funnel.computeVertexNormals(); // crisp flat sides
  add(funnel.rotateY(Math.PI / 4), metal, 0, top - 0.085, z);
  add(new THREE.BoxGeometry(r * 3.3, 0.024, r * 3.3), band, 0, top - 0.012, z);
  add(new THREE.PlaneGeometry(r * 2.5, r * 2.5).rotateX(-Math.PI / 2), hole, 0, top + 0.001, z);

  const brackets: number[] = [];
  for (let y = 0.48; y < top - 0.3; y += 1.1) brackets.push(y);
  if (top - 0.3 - (brackets[brackets.length - 1] ?? 0) > 0.55) brackets.push(top - 0.34);
  for (const y of brackets) {
    collar(new THREE.Vector3(0, y, z), up);
    add(new THREE.BoxGeometry(0.16, 0.05, 0.012), band, 0, y, 0.006);
    add(new THREE.BoxGeometry(0.036, 0.024, z - r + 0.012), band, 0, y, (z - r + 0.012) / 2);
    for (const x of [-0.06, 0.06]) {
      add(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 8).rotateX(Math.PI / 2), hole, x, y, 0.015);
    }
  }

  const group = new THREE.Group();
  group.name = 'downspout';
  for (const [material, geometries] of parts) {
    const mesh = new THREE.Mesh(mergeParts(geometries), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/* ───────────────────────────── catenary wire ───────────────────────────── */

/** Catenary parameter a for half-span h and mid-sag s: a·(cosh(h / a) − 1) = s. */
function solveCatenary(half: number, sag: number): number {
  const excess = (a: number) => a * (Math.cosh(half / a) - 1) - sag;
  let lo = half / 40;
  let hi = half;
  while (excess(hi) > 0) hi *= 2;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (excess(mid) > 0) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * Sagging power or laundry line. `sag` is the drop at mid-span in metres. The
 * curve is kept in `mesh.userData.curve` so washing, lanterns or birds can be
 * placed along it with `curve.getPointAt(t)`.
 */
export function createCatenaryWire(
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  color: THREE.ColorRepresentation,
  radius = 0.011,
): THREE.Mesh {
  const half = Math.hypot(end.x - start.x, end.z - start.z) / 2;
  const a = half > 1e-3 && sag > 1e-3 ? solveCatenary(half, sag) : 0;
  const points = Array.from({ length: 33 }, (_, i) => {
    const t = i / 32;
    const p = start.clone().lerp(end, t);
    if (a) p.y -= a * (Math.cosh(half / a) - Math.cosh((half * (2 * t - 1)) / a));
    return p;
  });
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, radius, 5, false), lambert(color));
  mesh.name = 'catenaryWire';
  mesh.userData.curve = curve;
  return mesh;
}

/* ───────────────────────────── ink edges ───────────────────────────── */

/**
 * Hand-drawn ink outline: a crisp, slightly wobbly stroke plus a faint second
 * pass that overshoots the corners like a pencil line. Adds itself to `mesh`
 * and returns the lines. Inside a sketch.ts `Drawing` use `d.add` instead,
 * which already inks its meshes.
 */
export function createInkEdges(
  mesh: THREE.Mesh,
  thresholdAngle = 28,
  color: THREE.ColorRepresentation = '#2b2620',
  _opacity = 0.62,
): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const source = edges.getAttribute('position');
  mesh.geometry.computeBoundingBox();
  const centre = mesh.geometry.boundingBox!.getCenter(new THREE.Vector3());
  const ink = new THREE.Color(color);
  const rng = createRng(hashSeed('ink', source.count, source.count ? source.getX(0).toFixed(3) : 0));
  const passes = [
    { wobble: 0.004, overshoot: 0.008, alpha: 0.85 },
    { wobble: 0.01, overshoot: 0.04, alpha: 0.32 },
  ];

  const positions: number[] = [];
  const colors: number[] = [];
  const [a, b, dir, u, v, p, lift] = Array.from({ length: 7 }, () => new THREE.Vector3());
  for (let i = 0; i + 1 < source.count; i += 2) {
    a.fromBufferAttribute(source, i);
    b.fromBufferAttribute(source, i + 1);
    const length = a.distanceTo(b);
    if (length < 1e-4) continue;
    dir.subVectors(b, a).divideScalar(length);
    u.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.9) u.set(1, 0, 0);
    u.cross(dir).normalize();
    v.crossVectors(dir, u);
    const steps = clamp(Math.ceil(length / 0.35), 1, 24);
    for (const pass of passes) {
      const over = Math.min(pass.overshoot, length * 0.08);
      const from = -over * rng();
      const to = length + over * rng();
      let previous: number[] | null = null;
      for (let k = 0; k <= steps; k++) {
        p.copy(a).addScaledVector(dir, from + ((to - from) * k) / steps);
        lift.copy(p).sub(centre).normalize().multiplyScalar(0.003); // clear of the surface
        p.add(lift)
          .addScaledVector(u, (rng() - 0.5) * pass.wobble)
          .addScaledVector(v, (rng() - 0.5) * pass.wobble);
        const point: number[] = [p.x, p.y, p.z];
        if (previous) {
          positions.push(...previous, ...point);
          colors.push(ink.r, ink.g, ink.b, pass.alpha, ink.r, ink.g, ink.b, pass.alpha);
        }
        previous = point;
      }
    }
  }
  edges.dispose();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const lines = new THREE.LineSegments(geometry, inkMaterial());
  lines.name = 'inkEdges';
  lines.renderOrder = 1; // draw over decals
  lines.position.copy(mesh.position);
  lines.rotation.copy(mesh.rotation);
  lines.scale.copy(mesh.scale);
  return lines;
}

/* ───────────────────────────── utilities ───────────────────────────── */

/**
 * Rewrite UVs so one texture tile spans `metersPerTile` metres. On walls and
 * pitched roofs V runs up the face. Faces tilted less than `flatAngle` degrees
 * from horizontal are projected from above instead; raise it (≈40) for dunes
 * and rolling terrain so the pattern can't swirl. Call after baking rotations
 * and translations into the geometry. Mutates and returns it. Meant for
 * flat-faced or terrain geometry: keep built-in UVs on cylinders and spheres.
 */
export function applyWorldUVs<T extends THREE.BufferGeometry>(geometry: T, metersPerTile: number, flatAngle = 15): T {
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = new Float32Array(position.count * 2);
  const flat = Math.cos(THREE.MathUtils.degToRad(flatAngle));
  const [p, n, up, right] = Array.from({ length: 4 }, () => new THREE.Vector3());
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    if (Math.abs(n.y) > flat) {
      up.set(0, 0, -1);
      right.set(1, 0, 0);
    } else {
      up.set(0, 1, 0).addScaledVector(n, -n.y).normalize(); // world up, projected onto the face
      right.crossVectors(up, n).normalize();
    }
    uv[i * 2] = p.dot(right) / metersPerTile;
    uv[i * 2 + 1] = p.dot(up) / metersPerTile;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** Free every cached texture and material (e.g. when the town scene is torn down). */
export function disposeWeatheringCache(): void {
  for (const texture of textureCache.values()) texture.dispose();
  for (const material of materialCache.values()) material.dispose();
  textureCache.clear();
  materialCache.clear();
}

/* ───────────── Wren's Hollow Module Compatibility Layer ───────────── */

function withRepeat(tex: THREE.CanvasTexture, repeatX: number, repeatY: number): THREE.CanvasTexture {
  if (repeatX === 1 && repeatY === 1) return tex;
  const clone = tex.clone();
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.repeat.set(repeatX, repeatY);
  clone.needsUpdate = true;
  return clone;
}

export interface ModuleResult {
  group: THREE.Group;
  colliders: Array<[number, number, number, number, number]>;
}

export interface ModuleOptions {
  seed?: number;
}

export function rng32(seed = 1): () => number {
  return createRng(seed);
}

const awningCache = new Map<string, THREE.CanvasTexture>();

export function makeAwningStripeTexture(stripeHex = '#c96f52', creamHex = '#fbf4e6', stripes = 7): THREE.CanvasTexture {
  const key = `${stripeHex}|${creamHex}|${stripes}`;
  const hit = awningCache.get(key);
  if (hit) return hit;
  const { canvas, ctx } = createCanvas(256, 256);
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : creamHex;
    ctx.fillRect(i * w, 0, w + 0.5, 256);
  }
  const g = ctx.createLinearGradient(0, 178, 0, 256);
  g.addColorStop(0, 'rgba(60,48,36,0)');
  g.addColorStop(1, 'rgba(55,44,32,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 178, 256, 78);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  awningCache.set(key, tex);
  return tex;
}

export function createRecessedWindow(
  w = 1.0,
  h = 1.25,
  opts: { trim?: string; glass?: string; lit?: boolean; shutters?: string; mullions?: boolean } = {},
): THREE.Group {
  const g = new THREE.Group();
  const trim = new THREE.MeshLambertMaterial({ color: opts.trim ?? '#f7f1e3' });
  const glass = new THREE.MeshLambertMaterial({
    color: opts.lit ? '#f6d28b' : opts.glass ?? '#6c8492',
    emissive: opts.lit ? new THREE.Color('#c88a38') : new THREE.Color('#000000'),
    emissiveIntensity: opts.lit ? 0.35 : 0,
  });
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), glass);
  pane.position.z = -0.05;
  g.add(pane);
  const ft = 0.09;
  const fd = 0.14;
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + ft * 2, ft, fd), trim);
  top.position.set(0, h / 2 + ft / 2, 0.01);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(w + ft * 2 + 0.16, ft * 1.15, fd + 0.12), trim);
  bot.position.set(0, -h / 2 - ft / 2, 0.06);
  const left = new THREE.Mesh(new THREE.BoxGeometry(ft, h, fd), trim);
  left.position.set(-w / 2 - ft / 2, 0, 0.01);
  const right = new THREE.Mesh(new THREE.BoxGeometry(ft, h, fd), trim);
  right.position.set(w / 2 + ft / 2, 0, 0.01);
  g.add(top, bot, left, right);
  if (opts.mullions !== false) {
    const mv = new THREE.Mesh(new THREE.BoxGeometry(0.045, h, 0.06), trim);
    mv.position.z = -0.01;
    const mh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, 0.06), trim);
    mh.position.set(0, h * 0.1, -0.01);
    g.add(mv, mh);
  }
  if (opts.shutters) {
    const sm = new THREE.MeshLambertMaterial({ color: opts.shutters });
    for (const sg of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h + 0.06, 0.045), sm);
      sh.position.set(sg * (w / 2 + ft + w * 0.17), 0, 0.07);
      sh.rotation.y = sg * -0.08;
      g.add(sh);
    }
  }
  return g;
}

export function createRecessedDoor(
  w = 1.05,
  h = 2.15,
  opts: { doorColor?: string; trim?: string; window?: boolean } = {},
): THREE.Group {
  const g = new THREE.Group();
  const trim = new THREE.MeshLambertMaterial({ color: opts.trim ?? '#f7f1e3' });
  const doorMat = new THREE.MeshLambertMaterial({ color: opts.doorColor ?? '#6c8a62' });
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), doorMat);
  leaf.position.set(0, h / 2, -0.06);
  g.add(leaf);
  if (opts.window) {
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.56, h * 0.32, 0.04),
      new THREE.MeshLambertMaterial({ color: '#f2cf84', emissive: '#a87228', emissiveIntensity: 0.25 }),
    );
    pane.position.set(0, h * 0.72, -0.03);
    g.add(pane);
  }
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 6),
    new THREE.MeshLambertMaterial({ color: '#cfa54a' }),
  );
  knob.position.set(w * 0.34, h * 0.47, -0.01);
  g.add(knob);
  const ft = 0.1;
  const fd = 0.16;
  const l = new THREE.Mesh(new THREE.BoxGeometry(ft, h + ft, fd), trim);
  l.position.set(-w / 2 - ft / 2, (h + ft) / 2, 0.01);
  const r = new THREE.Mesh(new THREE.BoxGeometry(ft, h + ft, fd), trim);
  r.position.set(w / 2 + ft / 2, (h + ft) / 2, 0.01);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + ft * 2 + 0.18, ft * 1.4, fd + 0.1), trim);
  top.position.set(0, h + ft * 0.7, 0.05);
  g.add(l, r, top);
  return g;
}
