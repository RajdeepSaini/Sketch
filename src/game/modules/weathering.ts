/* Wren's Hollow — Procedural Ghibli Textures & Causal Weathering Toolkit
 *
 * Shared by all modular landmarks under src/game/modules/.
 * Only imports `three` (zero external assets, zero extra dependencies).
 * Every imperfection is deterministic (seeded) and causally placed:
 * moss at damp bottoms/weep-holes, runoff streaks under sills/awnings,
 * weeds only along seams, recessed windows/doors with real frames & sills. */
import * as THREE from 'three';

export interface ModuleResult {
  group: THREE.Group;
  /** Local-space solid AABB colliders: [minX, minZ, maxX, maxZ, maxY] */
  colliders: Array<[number, number, number, number, number]>;
}

export interface ModuleOptions {
  seed?: number;
}

/** Deterministic PRNG (Mulberry32). */
export function rng32(seed = 1): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shade(hex: string, factor: number, alpha = 1): string {
  const [r, g, b] = hexToRgb(hex);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return alpha < 1 ? `rgba(${c(r)},${c(g)},${c(b)},${alpha})` : `rgb(${c(r)},${c(g)},${c(b)})`;
}

const texCache = new Map<string, THREE.CanvasTexture>();

function cachedCanvasTex(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const fullKey = `${key}|${size}|${repeatX}|${repeatY}`;
  const hit = texCache.get(fullKey);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  texCache.set(fullKey, tex);
  return tex;
}

/* ───────────────────── Procedural Canvas Textures ───────────────────── */

export function makePlasterTexture(baseHex = '#f2e5cb', seed = 1, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  return cachedCanvasTex(`plaster:${baseHex}:${seed}`, 256, (ctx, s) => {
    const r = rng32(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    // Subtle warm/cool watercolor blotches
    for (let i = 0; i < 48; i++) {
      const x = r() * s;
      const y = r() * s;
      const rad = 18 + r() * 44;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
      const tone = r() > 0.5 ? shade(baseHex, 0.91, 0.16) : shade(baseHex, 1.05, 0.14);
      grad.addColorStop(0, tone);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    // Subtle lower damp gradient (natural capillary rise)
    const damp = ctx.createLinearGradient(0, s * 0.65, 0, s);
    damp.addColorStop(0, 'rgba(65,72,50,0)');
    damp.addColorStop(1, 'rgba(55,64,44,0.18)');
    ctx.fillStyle = damp;
    ctx.fillRect(0, s * 0.65, s, s * 0.35);

    // Fine hand-painted trowel grain & hairline cracks
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = r() > 0.5 ? shade(baseHex, 0.85, 0.08) : shade(baseHex, 1.08, 0.08);
      ctx.fillRect(r() * s, r() * s, 2 + r() * 8, 1 + r() * 2);
    }
    ctx.strokeStyle = shade(baseHex, 0.62, 0.25);
    ctx.lineWidth = 0.8;
    for (let c = 0; c < 3; c++) {
      let cx = r() * s;
      let cy = r() * s;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let k = 0; k < 5; k++) {
        cx += (r() - 0.5) * 18;
        cy += 6 + r() * 14;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }, repeatX, repeatY);
}

export function makeWoodPlankTexture(baseHex = '#9b7752', seed = 2, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  return cachedCanvasTex(`wood:${baseHex}:${seed}`, 256, (ctx, s) => {
    const r = rng32(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    const planks = 6;
    const ph = s / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      ctx.fillStyle = shade(baseHex, 0.88 + r() * 0.22);
      ctx.fillRect(0, y, s, ph);

      // Grain streaks
      for (let g = 0; g < 18; g++) {
        ctx.strokeStyle = r() > 0.45 ? shade(baseHex, 0.72, 0.22) : shade(baseHex, 1.12, 0.14);
        ctx.lineWidth = 0.8 + r() * 1.2;
        const gy = y + 2 + r() * (ph - 4);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(s * 0.33, gy + (r() - 0.5) * 5, s * 0.66, gy + (r() - 0.5) * 5, s, gy);
        ctx.stroke();
      }
      // Subtle knot
      if (r() < 0.5) {
        const kx = 24 + r() * (s - 48);
        const ky = y + ph * (0.3 + r() * 0.4);
        ctx.fillStyle = shade(baseHex, 0.58, 0.35);
        ctx.beginPath();
        ctx.ellipse(kx, ky, 6 + r() * 5, 2.5 + r() * 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Seam & nail dots
      ctx.fillStyle = shade(baseHex, 0.45, 0.65);
      ctx.fillRect(0, y, s, 2);
      for (const nx of [12, s - 12]) {
        ctx.fillStyle = 'rgba(40,36,32,0.55)';
        ctx.beginPath();
        ctx.arc(nx, y + ph * 0.3, 1.4, 0, Math.PI * 2);
        ctx.arc(nx, y + ph * 0.72, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, repeatX, repeatY);
}

export function makeRoofTileTexture(baseHex = '#b86c51', seed = 3, repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return cachedCanvasTex(`roof:${baseHex}:${seed}`, 256, (ctx, s) => {
    const r = rng32(seed);
    ctx.fillStyle = shade(baseHex, 0.76);
    ctx.fillRect(0, 0, s, s);

    const rows = 8;
    const cols = 6;
    const rh = s / rows;
    const cw = s / cols;
    for (let row = 0; row < rows; row++) {
      const y = row * rh;
      const offset = (row % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + offset;
        ctx.fillStyle = shade(baseHex, 0.84 + r() * 0.28);
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        // Bottom lip shadow
        ctx.fillStyle = shade(baseHex, 0.52, 0.55);
        ctx.fillRect(x + 1, y + rh - 4, cw - 2, 4);
        // Soft sunlit ridge highlight
        ctx.fillStyle = shade(baseHex, 1.18, 0.25);
        ctx.fillRect(x + 2, y + 2, cw - 4, 3);
        // Occasional lichen spot on older roof tiles
        if (r() < 0.16) {
          ctx.fillStyle = 'rgba(116,132,82,0.34)';
          ctx.beginPath();
          ctx.arc(x + r() * cw, y + rh * (0.55 + r() * 0.35), 3 + r() * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }, repeatX, repeatY);
}

export function makeStoneWallTexture(baseHex = '#aba396', seed = 4, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  return cachedCanvasTex(`stone:${baseHex}:${seed}`, 256, (ctx, s) => {
    const r = rng32(seed);
    ctx.fillStyle = shade(baseHex, 0.65);
    ctx.fillRect(0, 0, s, s);

    const rows = 7;
    const rh = s / rows;
    for (let row = 0; row < rows; row++) {
      let x = -(row % 2) * 18;
      const y = row * rh;
      while (x < s) {
        const w = 34 + r() * 34;
        ctx.fillStyle = shade(baseHex, 0.86 + r() * 0.24);
        ctx.fillRect(x + 2, y + 2, w - 4, rh - 4);
        // Bevel highlight
        ctx.fillStyle = shade(baseHex, 1.12, 0.22);
        ctx.fillRect(x + 2, y + 2, w - 4, 3);
        // Subtle pitting
        for (let p = 0; p < 8; p++) {
          ctx.fillStyle = shade(baseHex, 0.68, 0.25);
          ctx.fillRect(x + 4 + r() * (w - 8), y + 4 + r() * (rh - 8), 2, 2);
        }
        x += w;
      }
    }
  }, repeatX, repeatY);
}

export function makeMossyStoneTexture(baseHex = '#9a9588', seed = 5, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  return cachedCanvasTex(`mossystone:${baseHex}:${seed}`, 256, (ctx, s) => {
    const base = makeStoneWallTexture(baseHex, seed, 1, 1);
    ctx.drawImage(base.image as HTMLCanvasElement, 0, 0, s, s);
    const r = rng32(seed + 101);
    // Moss climbing from bottom and pooling in mortar joints
    const grad = ctx.createLinearGradient(0, s * 0.38, 0, s);
    grad.addColorStop(0, 'rgba(84,108,58,0)');
    grad.addColorStop(1, 'rgba(72,96,50,0.62)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, s * 0.38, s, s * 0.62);
    for (let i = 0; i < 65; i++) {
      const mx = r() * s;
      const my = s * (0.35 + r() * 0.65);
      ctx.fillStyle = r() > 0.5 ? 'rgba(86,114,56,0.45)' : 'rgba(66,92,46,0.4)';
      ctx.beginPath();
      ctx.arc(mx, my, 4 + r() * 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }, repeatX, repeatY);
}

export function makeSandTexture(seed = 6, repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  return cachedCanvasTex(`sand:${seed}`, 256, (ctx, s) => {
    const r = rng32(seed);
    ctx.fillStyle = '#e7d7b4';
    ctx.fillRect(0, 0, s, s);
    // Soft wind ripples
    for (let y = 0; y < s; y += 16) {
      ctx.strokeStyle = 'rgba(202,178,136,0.28)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(s * 0.3, y + 6, s * 0.7, y - 6, s, y);
      ctx.stroke();
    }
    // Fine speckles (tiny shells & grains)
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = r() > 0.65 ? 'rgba(255,248,232,0.55)' : 'rgba(155,134,98,0.24)';
      ctx.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 1.5);
    }
  }, repeatX, repeatY);
}

export function makeAwningStripeTexture(stripeHex = '#c96f52', creamHex = '#fbf4e6', stripes = 7): THREE.CanvasTexture {
  return cachedCanvasTex(`awning:${stripeHex}:${creamHex}:${stripes}`, 256, (ctx, s) => {
    const w = s / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? stripeHex : creamHex;
      ctx.fillRect(i * w, 0, w + 0.5, s);
    }
    // Slight sunlit wear & weathered bottom edge
    const g = ctx.createLinearGradient(0, s * 0.7, 0, s);
    g.addColorStop(0, 'rgba(60,48,36,0)');
    g.addColorStop(1, 'rgba(55,44,32,0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(0, s * 0.7, s, s * 0.3);
  });
}

/* ───────────────────── 3D Causal Detail Helpers ───────────────────── */

export function createInkEdges(
  mesh: THREE.Mesh,
  thresholdAngle = 28,
  color = '#2c251f',
  opacity = 0.62,
): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const mat = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  const lines = new THREE.LineSegments(edges, mat);
  lines.position.copy(mesh.position);
  lines.rotation.copy(mesh.rotation);
  lines.scale.copy(mesh.scale);
  return lines;
}

/** Organic moss creeping upward from y = 0 along a shaded plinth seam. */
export function createMossBand(width: number, height = 0.42, seed = 1): THREE.Group {
  const r = rng32(seed);
  const g = new THREE.Group();
  const matA = new THREE.MeshLambertMaterial({ color: '#5f7a44' });
  const matB = new THREE.MeshLambertMaterial({ color: '#4d6738' });
  const count = Math.max(4, Math.round(width * 3.4));
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = -width / 2 + t * width + (r() - 0.5) * 0.14;
    const h = height * (0.35 + r() * 0.85);
    const w = (width / count) * (0.75 + r() * 0.55);
    const patch = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045 + r() * 0.03), r() > 0.45 ? matA : matB);
    patch.position.set(x, h * 0.48, 0.02);
    patch.rotation.z = (r() - 0.5) * 0.12;
    g.add(patch);
  }
  return g;
}

/** Vertical damp runoff stain placed directly beneath sills, awnings, or weep-holes. */
export function createRunoffStreak(width = 0.28, length = 1.1, seed = 1): THREE.Mesh {
  const tex = cachedCanvasTex(`streak:${seed}`, 64, (ctx, s) => {
    const r = rng32(seed);
    ctx.clearRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) {
      const x = s * (0.2 + r() * 0.6);
      const w = s * (0.1 + r() * 0.18);
      const len = s * (0.45 + r() * 0.55);
      const grad = ctx.createLinearGradient(0, 0, 0, len);
      grad.addColorStop(0, 'rgba(56,52,40,0.42)');
      grad.addColorStop(0.5, 'rgba(68,66,46,0.22)');
      grad.addColorStop(1, 'rgba(68,66,46,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - w / 2, 0, w, len);
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
  mesh.position.set(0, -length / 2, 0.015);
  return mesh;
}

/** Weed & grass tufts sprouting ONLY along seams (wall-to-pavement, curb cracks). */
export function createSeamWeeds(length: number, seed = 1): THREE.Group {
  const r = rng32(seed);
  const g = new THREE.Group();
  const mats = [
    new THREE.MeshLambertMaterial({ color: '#6b8c48', side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ color: '#56743c', side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ color: '#849e56', side: THREE.DoubleSide }),
  ];
  const clusters = Math.max(3, Math.round(length * 1.4));
  for (let i = 0; i < clusters; i++) {
    const cx = -length / 2 + (i + 0.2 + r() * 0.6) * (length / clusters);
    const blades = 3 + Math.floor(r() * 4);
    for (let b = 0; b < blades; b++) {
      const h = 0.14 + r() * 0.22;
      const geo = new THREE.ConeGeometry(0.035, h, 3);
      const m = new THREE.Mesh(geo, mats[Math.floor(r() * mats.length)]);
      m.position.set(cx + (r() - 0.5) * 0.2, h * 0.48, (r() - 0.5) * 0.14);
      m.rotation.set((r() - 0.5) * 0.45, r() * Math.PI, (r() - 0.5) * 0.45);
      g.add(m);
    }
  }
  return g;
}

/** Gutter downspout pipe running straight to the ground drain with elbow & brackets. */
export function createDownspout(height: number, color = '#596063'): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, height, 6), mat);
  pipe.position.y = height / 2;
  pipe.castShadow = true;
  g.add(pipe);
  // Brackets anchored into wall
  const steps = Math.max(2, Math.floor(height / 1.4));
  for (let i = 1; i <= steps; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.1), mat);
    b.position.set(0, (height * i) / (steps + 1), -0.05);
    g.add(b);
  }
  // Bottom elbow spitting water outward
  const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 6), mat);
  elbow.position.set(0, 0.12, 0.08);
  elbow.rotation.x = Math.PI * 0.35;
  g.add(elbow);
  return g;
}

/** Sagging catenary power line or laundry rope between two 3D points. */
export function createCatenaryWire(
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag = 0.55,
  color = '#2e2a26',
  radius = 0.018,
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    p.y -= sag * 4 * t * (1 - t);
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, segs, radius, 4, false),
    new THREE.MeshBasicMaterial({ color }),
  );
  return mesh;
}

/** True recessed 3D window (frame, deep reveal, mullions, sill, subtle interior warm tint). */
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

  // Back glass recessed inward
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), glass);
  pane.position.z = -0.05;
  g.add(pane);

  // Outer frame (creates real 0.11m recess cavity)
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

  // Mullions
  if (opts.mullions !== false) {
    const mv = new THREE.Mesh(new THREE.BoxGeometry(0.045, h, 0.06), trim);
    mv.position.z = -0.01;
    const mh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, 0.06), trim);
    mh.position.set(0, h * 0.1, -0.01);
    g.add(mv, mh);
  }

  // Optional slightly ajar wooden shutters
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

/** True recessed 3D door with frame, panel trim, brass knob, and small overhead drip lintel. */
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

