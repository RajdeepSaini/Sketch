/* ─────────────────────────────────────────────────────────────────────────────
 * STAND-IN — NOT THE REAL MARGINALIA ENGINE FILE.
 *
 * The real `sketch.ts` was not present in the workspace the town was built in.
 * This file implements the exact public API that was documented (G, GLSL_NOISE,
 * Pen, LineMode, AddOpts, MatOpts, Drawing, canvasTex, makeDust) so that the
 * town code can compile and run. The look is an approximation written from the
 * description (ink outlines with wobble, hatching, paper grain, watercolour
 * wash under ink). REPLACE THIS FILE WITH THE REAL ONE; nothing in the town
 * code reaches past the documented API.
 * ──────────────────────────────────────────────────────────────────────────── */
import * as THREE from 'three';

export const G = {
  uTime: { value: 0 },
  uBoil: { value: 1 },
  uRes: { value: new THREE.Vector2(1280, 720) },
  uWarp: { value: 0 },
  uPaper: { value: new THREE.Color('#f4eddc') },
  uInkC: { value: new THREE.Color('#2b2620') },
  uNear: { value: 0 },
};

export const GLSL_NOISE = /* glsl */ `
float skHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float skNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(skHash(i), skHash(i + vec2(1., 0.)), f.x), mix(skHash(i + vec2(0., 1.)), skHash(i + vec2(1., 1.)), f.x), f.y); }
float skFbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++){ s += a * skNoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

export type Pen = 'walls' | 'furniture' | 'props' | 'details';
export type LineMode = 'edges' | 'hull' | 'both' | 'none';
export interface AddOpts {
  pen?: Pen; lines?: LineMode; angle?: number; anchor?: THREE.Object3D; hullPx?: number; cast?: boolean; receive?: boolean;
}
export interface MatOpts {
  objSpace?: boolean; emissive?: string | number; map?: THREE.Texture | null; ao?: boolean; side?: THREE.Side; wash?: number;
}

const PENS: Record<Pen, { px: number; phase: number; alpha: number }> = {
  walls: { px: 2.5, phase: 0.0, alpha: 0.95 },
  furniture: { px: 2.0, phase: 0.1, alpha: 0.92 },
  props: { px: 1.6, phase: 0.2, alpha: 0.88 },
  details: { px: 1.1, phase: 0.3, alpha: 0.72 },
};

const fogUniforms = () => ({
  fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, fogDensity: { value: 0 },
});

/* ── ink strokes: screen-space ribbons with wobble, pressure and draw-in ── */
const STROKE_VERT = /* glsl */ `
attribute vec3 aDir; attribute vec4 aPrm; attribute float aLen;
uniform vec2 uRes; uniform float uTime; uniform float uBoil; uniform float uPx; uniform float uAmt;
#ifdef USE_FOG
uniform float fogNear; uniform float fogFar;
#endif
varying float vU; varying float vEdge; varying float vHalf; varying float vProg; varying float vFade; varying float vSeed; varying float vAlong;
${GLSL_NOISE}
void main(){
  float side = aPrm.x; float u = aPrm.y; float seed = aPrm.z;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec4 mv2 = modelViewMatrix * vec4(position + aDir * 0.05, 1.0);
  float dist = max(-mv.z, 0.001);
  mv.xyz *= 0.994; mv2.xyz *= 0.994;
  vec4 c1 = projectionMatrix * mv; vec4 c2 = projectionMatrix * mv2;
  vec2 d = (c2.xy * c1.w - c1.xy * c2.w) * uRes;
  float dl = length(d);
  d = dl > 1e-7 ? d / dl : vec2(1.0, 0.0);
  vec2 nrm = vec2(-d.y, d.x);
  float along = u * aLen;
  float boil = floor(uTime * 6.0) * uBoil;
  float far = clamp(16.0 / dist, 0.42, 1.0);
  float sc = uRes.y / 820.0;
  float wob = (skNoise(vec2(along * 1.3 + seed * 37.0, seed * 91.0 + boil * 0.37)) - 0.5) * 2.8
            + (skNoise(vec2(along * 4.5 + seed * 11.0, boil * 0.73 + 3.0)) - 0.5) * 1.0;
  float press = 0.7 + 0.6 * skNoise(vec2(along * 0.8 + seed * 53.0, 7.0));
  float taper = mix(0.4, 1.0, smoothstep(0.0, 0.1, along) * smoothstep(0.0, 0.1, aLen - along));
  float px = max(uPx * press * taper * far * sc, 0.7);
  vHalf = px * 0.5;
  vEdge = side * (vHalf + 1.0);
  vec2 off = nrm * (vEdge + wob * far * sc);
  c1.xy += off * 2.0 / uRes * c1.w;
  gl_Position = c1;
  vU = u; vSeed = seed; vAlong = along;
  vProg = (uAmt - aPrm.w) / 0.14;
  vFade = 1.0;
  #ifdef USE_FOG
    vFade = 1.0 - smoothstep(fogNear, fogFar, dist);
  #endif
}`;

const STROKE_FRAG = /* glsl */ `
uniform vec3 uInk; uniform float uAlpha;
varying float vU; varying float vEdge; varying float vHalf; varying float vProg; varying float vFade; varying float vSeed; varying float vAlong;
${GLSL_NOISE}
void main(){
  if (vU > vProg) discard;
  float a = clamp(vHalf + 0.5 - abs(vEdge), 0.0, 1.0);
  float dry = skNoise(vec2(vAlong * 9.0 + vSeed * 17.0, vEdge * 0.8 + vSeed * 5.0));
  a *= uAlpha * (0.78 + 0.3 * dry) * vFade;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uInk, a);
}`;

/* ── inverted-hull silhouette ── */
const HULL_VERT = /* glsl */ `
uniform vec2 uRes; uniform float uPx; uniform float uAmt; uniform float uTime; uniform float uBoil;
#ifdef USE_FOG
uniform float fogNear; uniform float fogFar;
#endif
varying float vFade;
${GLSL_NOISE}
void main(){
  vec3 p = position; vec3 n = normal;
  #ifdef USE_INSTANCING
    p = (instanceMatrix * vec4(p, 1.0)).xyz; n = mat3(instanceMatrix) * n;
  #endif
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 vn = normalMatrix * n;
  vec4 c = projectionMatrix * mv;
  float dist = max(-mv.z, 0.001);
  vec2 dir = vn.xy; float l = length(dir); dir = l > 1e-5 ? dir / l : vec2(0.0);
  float far = clamp(16.0 / dist, 0.42, 1.0);
  float wob = 0.65 + 0.7 * skNoise(position.xy * 2.3 + position.z * 1.7 + floor(uTime * 6.0) * uBoil * 0.31);
  float px = uPx * far * wob * (uRes.y / 820.0) * smoothstep(0.1, 0.55, uAmt);
  c.xy += dir * px * 2.0 / uRes * c.w;
  gl_Position = c;
  vFade = 1.0;
  #ifdef USE_FOG
    vFade = 1.0 - smoothstep(fogNear, fogFar, dist);
  #endif
}`;

const HULL_FRAG = /* glsl */ `
uniform vec3 uInk;
#ifdef USE_FOG
uniform vec3 fogColor;
#endif
varying float vFade;
void main(){
  vec3 c = uInk;
  #ifdef USE_FOG
    c = mix(fogColor, uInk, vFade);
  #endif
  gl_FragColor = vec4(c, 1.0);
}`;

/* ── watercolour fill, injected into MeshLambert so lights/shadows/fog/maps work ── */
const FILL_PARS_VERT = /* glsl */ `
varying vec3 vSkW; varying vec3 vSkO; varying vec3 vSkN;
`;
const FILL_MAIN_VERT = /* glsl */ `
vSkO = position;
vec4 skWp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  skWp = instanceMatrix * skWp;
#endif
skWp = modelMatrix * skWp;
vSkW = skWp.xyz;
vSkN = normalize(mat3(modelMatrix) * objectNormal);
`;
const FILL_PARS_FRAG = /* glsl */ `
uniform float skFill; uniform vec3 skOrigin; uniform float skRadius; uniform float skWash; uniform float skObj; uniform vec4 skEmis;
uniform vec3 uPaper; uniform vec3 uInkC;
varying vec3 vSkW; varying vec3 vSkO; varying vec3 vSkN;
${GLSL_NOISE}
`;
const FILL_MAIN_FRAG = /* glsl */ `
vec3 skL = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * PI;
float skTone = dot(skL, vec3(0.299, 0.587, 0.114));
vec3 skP = skObj > 0.5 ? vSkO : vSkW;
vec3 skA = abs(normalize(vSkN));
vec2 skUv = skA.y > 0.55 ? skP.xz : (skA.x > skA.z ? skP.zy : skP.xy);
float skDist = length(vViewPosition);
float skPool = skFbm(skUv * 0.3 + 3.7);
float skGran = skNoise(skUv * 7.0);
float skWw = clamp(skWash * (0.84 + 0.4 * (skPool - 0.5)), 0.0, 1.0);
vec3 skPig = skAlb * (0.95 + 0.1 * skGran);
vec3 col = uPaper * mix(vec3(1.0), skPig * 1.06, skWw);
/* two-tone watercolour shadow glaze */
float skS = smoothstep(0.47, 0.6, skTone + (skPool - 0.5) * 0.06);
col *= mix(vec3(0.7, 0.73, 0.85), vec3(1.0), skS);
float skMx = max(max(skL.r, skL.g), max(skL.b, 1e-3));
col *= mix(vec3(1.0), skL / skMx, 0.75);
col *= 0.9 + 0.12 * clamp(skTone, 0.0, 1.2);
/* pencil hatching, fixed to the surface */
float skW1 = skNoise(skUv * 0.7) * 0.9;
float skC1 = (skUv.x + skUv.y) * 8.5 + skW1;
float skC2 = (skUv.x - skUv.y * 0.8) * 7.5 + skW1 * 1.4;
float skF1 = fwidth(skC1); float skF2 = fwidth(skC2);
float skPr = 0.6 + 0.4 * skNoise(skUv * 2.1 + 4.0);
float skH1 = 1.0 - smoothstep(0.05, 0.075 + skF1 * 1.2, abs(fract(skC1) - 0.5));
skH1 *= smoothstep(0.3, 0.55, skNoise(skUv * 0.55 + 9.0) + 0.22) * skPr;
float skH2 = (1.0 - smoothstep(0.05, 0.075 + skF2 * 1.2, abs(fract(skC2) - 0.5))) * (1.0 - smoothstep(0.3, 0.42, skTone)) * skPr;
float skHf = (1.0 - smoothstep(14.0, 30.0, skDist)) * (1.0 - smoothstep(0.2, 0.45, max(skF1, skF2)));
col = mix(col, uInkC, max(skH1, skH2) * (1.0 - skS) * skHf * 0.3);
/* wash floods in from the drawing origin */
float skRd = distance(vSkW, skOrigin) / max(skRadius, 0.001);
float skM = smoothstep(0.0, 0.22, skFill * 1.75 - skRd * 0.7 - skPool * 0.6);
if (skEmis.a > 0.5) {
  if (skM < 0.5) discard;
  col = skEmis.rgb * (0.93 + 0.1 * skGran);
} else {
  col = mix(uPaper, col, skM);
}
gl_FragColor = vec4(col, 1.0);
`;

function strokeGeo(segs: ArrayLike<number>, t0: (x: number, y: number, z: number) => number): THREE.BufferGeometry | null {
  const n = Math.floor(segs.length / 6);
  const cuts = new Uint8Array(n);
  let nv = 0, nq = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 6;
    const L = Math.hypot(segs[o + 3] - segs[o], segs[o + 4] - segs[o + 1], segs[o + 5] - segs[o + 2]);
    const c = L < 1e-5 ? 0 : Math.min(12, Math.max(1, Math.ceil(L / 0.8)));
    cuts[i] = c;
    if (c) { nv += (c + 1) * 2; nq += c; }
  }
  if (!nv) return null;
  const pos = new Float32Array(nv * 3), dir = new Float32Array(nv * 3), prm = new Float32Array(nv * 4), len = new Float32Array(nv);
  const idx = nv > 65535 ? new Uint32Array(nq * 6) : new Uint16Array(nq * 6);
  let v = 0, q = 0, s = 1234567;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n; i++) {
    const c = cuts[i];
    if (!c) continue;
    const o = i * 6;
    let ax = segs[o], ay = segs[o + 1], az = segs[o + 2], bx = segs[o + 3], by = segs[o + 4], bz = segs[o + 5];
    const L = Math.hypot(bx - ax, by - ay, bz - az);
    const dx = (bx - ax) / L, dy = (by - ay) / L, dz = (bz - az) / L;
    const o1 = Math.min(0.05, L * 0.06) * (0.3 + rnd()), o2 = Math.min(0.05, L * 0.06) * (0.3 + rnd());
    ax -= dx * o1; ay -= dy * o1; az -= dz * o1; bx += dx * o2; by += dy * o2; bz += dz * o2;
    const L2 = L + o1 + o2, seed = rnd();
    const t = t0((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    const v0 = v;
    for (let k = 0; k <= c; k++) {
      const f = k / c;
      const px = ax + (bx - ax) * f, py = ay + (by - ay) * f, pz = az + (bz - az) * f;
      for (let sd = -1; sd <= 1; sd += 2) {
        pos[v * 3] = px; pos[v * 3 + 1] = py; pos[v * 3 + 2] = pz;
        dir[v * 3] = dx; dir[v * 3 + 1] = dy; dir[v * 3 + 2] = dz;
        prm[v * 4] = sd; prm[v * 4 + 1] = f; prm[v * 4 + 2] = seed; prm[v * 4 + 3] = t;
        len[v] = L2; v++;
      }
    }
    for (let k = 0; k < c; k++) {
      const b = v0 + k * 2;
      idx[q++] = b; idx[q++] = b + 1; idx[q++] = b + 2; idx[q++] = b + 1; idx[q++] = b + 3; idx[q++] = b + 2;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('aPrm', new THREE.BufferAttribute(prm, 4));
  g.setAttribute('aLen', new THREE.BufferAttribute(len, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

interface SegBucket { pen: Pen; anchor: THREE.Object3D | null; data: number[] }
interface Anim { from: number; to: number; t: number; dur: number; done?: () => void }

export class Drawing {
  root = new THREE.Group();
  fill = { value: 0 };
  origin = { value: new THREE.Vector3() };
  radius = { value: 0 };
  amount = 0;
  inkOverride: Partial<Record<Pen, string>> = {};
  name: string;

  private uAmt = { value: 0 };
  private mats = new Map<string, THREE.Material>();
  private hulls = new Map<number, THREE.ShaderMaterial>();
  private buckets = new Map<string, SegBucket>();
  private lineMeshes: THREE.Mesh[] = [];
  private anim: Anim | null = null;
  private originSet: boolean;
  private tmpM = new THREE.Matrix4();
  private tmpV = new THREE.Vector3();

  constructor(name: string, origin?: THREE.Vector3) {
    this.name = name;
    this.root.name = name;
    this.originSet = !!origin;
    if (origin) this.origin.value.copy(origin);
    this.root.visible = false;
  }

  get animating(): boolean { return this.anim !== null; }

  setRoom(min: THREE.Vector3, max: THREE.Vector3): void {
    if (!this.originSet) { this.origin.value.addVectors(min, max).multiplyScalar(0.5); this.originSet = true; }
    const o = this.origin.value;
    let r = 0;
    for (let i = 0; i < 8; i++) {
      this.tmpV.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z);
      r = Math.max(r, this.tmpV.distanceTo(o));
    }
    this.radius.value = r;
  }

  mat(color: string | number, o: MatOpts = {}): THREE.Material {
    const key = `${color}|${o.objSpace ? 1 : 0}|${o.emissive ?? ''}|${o.map ? o.map.uuid : ''}|${o.side ?? 0}|${o.wash ?? ''}`;
    const hit = this.mats.get(key);
    if (hit) return hit;
    const m = new THREE.MeshLambertMaterial({ color, map: o.map ?? null, side: o.side ?? THREE.FrontSide });
    const e = new THREE.Color(o.emissive ?? 0);
    const u = {
      skFill: this.fill, skOrigin: this.origin, skRadius: this.radius,
      skWash: { value: o.wash ?? 0.9 }, skObj: { value: o.objSpace ? 1 : 0 },
      skEmis: { value: new THREE.Vector4(e.r, e.g, e.b, o.emissive !== undefined ? 1 : 0) },
      uPaper: G.uPaper, uInkC: G.uInkC,
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + FILL_PARS_VERT)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FILL_MAIN_VERT);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FILL_PARS_FRAG)
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 skAlb = diffuseColor.rgb; diffuseColor.rgb = vec3(1.0);')
        .replace('#include <opaque_fragment>', FILL_MAIN_FRAG);
    };
    m.customProgramCacheKey = () => 'sk-fill';
    this.mats.set(key, m);
    return m;
  }

  hullMat(px: number): THREE.ShaderMaterial {
    const hit = this.hulls.get(px);
    if (hit) return hit;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...fogUniforms(), uRes: G.uRes, uPx: { value: px }, uAmt: this.uAmt, uTime: G.uTime, uBoil: G.uBoil, uInk: G.uInkC },
      vertexShader: HULL_VERT, fragmentShader: HULL_FRAG, side: THREE.BackSide, fog: true,
    });
    this.hulls.set(px, m);
    return m;
  }

  add(mesh: THREE.Mesh, o: AddOpts = {}): THREE.Mesh {
    const pen = o.pen ?? 'props';
    const lines = o.lines ?? 'edges';
    if (!mesh.parent) this.root.add(mesh);
    mesh.castShadow = o.cast ?? true;
    mesh.receiveShadow = o.receive ?? true;
    if (lines === 'edges' || lines === 'both') {
      const eg = new THREE.EdgesGeometry(mesh.geometry, o.angle ?? 28);
      this.pushSegs(eg.attributes.position.array, pen, o.anchor ?? null, mesh);
      eg.dispose();
    }
    if (lines === 'hull' || lines === 'both') {
      const h = new THREE.Mesh(mesh.geometry, this.hullMat(o.hullPx ?? PENS[pen].px * 1.3));
      h.castShadow = false; h.receiveShadow = false;
      mesh.add(h);
    }
    return mesh;
  }

  /** pts: flat [ax,ay,az, bx,by,bz, …] in `ref` local space (or drawing space when no ref). */
  addSegs(pts: number[], pen: Pen, anchor?: THREE.Object3D | null, ref?: THREE.Object3D): void {
    this.pushSegs(pts, pen, anchor ?? null, ref);
  }

  addPolyline(points: THREE.Vector3[], pen: Pen, anchor?: THREE.Object3D | null, closed?: boolean): void {
    const out: number[] = [];
    const n = points.length;
    for (let i = 0; i < n - 1 + (closed ? 1 : 0); i++) {
      const a = points[i], b = points[(i + 1) % n];
      out.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    this.pushSegs(out, pen, anchor ?? null);
  }

  private pushSegs(pts: ArrayLike<number>, pen: Pen, anchor: THREE.Object3D | null, ref?: THREE.Object3D): void {
    const key = pen + '|' + (anchor ? anchor.uuid : '');
    let b = this.buckets.get(key);
    if (!b) { b = { pen, anchor, data: [] }; this.buckets.set(key, b); }
    const target = anchor ?? this.root;
    const src = ref ?? this.root;
    let m: THREE.Matrix4 | null = null;
    if (src !== target) {
      src.updateWorldMatrix(true, false); target.updateWorldMatrix(true, false);
      m = this.tmpM.copy(target.matrixWorld).invert().multiply(src.matrixWorld);
    }
    const v = this.tmpV, d = b.data;
    for (let i = 0; i + 2 < pts.length; i += 3) {
      v.set(pts[i], pts[i + 1], pts[i + 2]);
      if (m) v.applyMatrix4(m);
      d.push(v.x, v.y, v.z);
    }
  }

  finalize(): void {
    if (!this.originSet || this.radius.value <= 0) {
      this.root.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(this.root);
      if (!box.isEmpty()) this.setRoom(box.min, box.max);
      else if (this.radius.value <= 0) this.radius.value = 1;
    }
    const o = this.origin.value, r = Math.max(this.radius.value, 0.001);
    let s = 99;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (const b of this.buckets.values()) {
      const pen = PENS[b.pen];
      const geo = strokeGeo(b.data, b.anchor
        ? () => pen.phase + rnd() * 0.3
        : (x, y, z) => pen.phase + 0.25 * Math.min(1, Math.hypot(x - o.x, y - o.y, z - o.z) / r) + rnd() * 0.05);
      if (!geo) continue;
      const ov = this.inkOverride[b.pen];
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          ...fogUniforms(), uRes: G.uRes, uTime: G.uTime, uBoil: G.uBoil, uPx: { value: pen.px }, uAmt: this.uAmt,
          uInk: ov ? { value: new THREE.Color(ov) } : G.uInkC, uAlpha: { value: pen.alpha },
        },
        vertexShader: STROKE_VERT, fragmentShader: STROKE_FRAG, transparent: true, depthWrite: false, fog: true,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = false; mesh.receiveShadow = false;
      (b.anchor ?? this.root).add(mesh);
      this.lineMeshes.push(mesh);
    }
    this.buckets.clear();
    this.setAmount(this.amount);
  }

  setAmount(a: number): void {
    a = Math.min(1, Math.max(0, a));
    this.amount = a;
    this.uAmt.value = a;
    const f = Math.min(1, Math.max(0, (a - 0.3) / 0.7));
    this.fill.value = f * f * (3 - 2 * f);
    this.root.visible = a > 0.002;
  }

  sketch(dur: number, done?: () => void, from?: number): void {
    if (from !== undefined) this.setAmount(from);
    this.anim = { from: this.amount, to: 1, t: 0, dur: Math.max(dur, 0.001), done };
    this.root.visible = true;
  }

  erase(dur: number, done?: () => void): void {
    this.anim = { from: this.amount, to: 0, t: 0, dur: Math.max(dur, 0.001), done };
  }

  finishAnim(): void {
    const a = this.anim;
    if (!a) return;
    this.anim = null;
    this.setAmount(a.to);
    a.done?.();
  }

  update(dt: number): void {
    const a = this.anim;
    if (!a) return;
    a.t += dt / a.dur;
    if (a.t >= 1) { this.finishAnim(); return; }
    this.setAmount(a.from + (a.to - a.from) * a.t);
  }
}

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

export function makeDust(min: THREE.Vector3, max: THREE.Vector3, count: number, color = '#8a8172'): THREE.Points {
  const p = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    p[i * 3] = min.x + Math.random() * (max.x - min.x);
    p[i * 3 + 1] = min.y + Math.random() * (max.y - min.y);
    p[i * 3 + 2] = min.z + Math.random() * (max.z - min.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.035, transparent: true, opacity: 0.6, depthWrite: false }));
}
