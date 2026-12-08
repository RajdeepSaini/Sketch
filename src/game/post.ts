/* ─────────────────────────────────────────────────────────────────────────────
 * STAND-IN — NOT THE REAL MARGINALIA ENGINE FILE.
 * Implements the documented `Post` API (same uniform names) so the town can
 * run without the real post-processing. Replace with the real `post.ts`.
 * ──────────────────────────────────────────────────────────────────────────── */
import * as THREE from 'three';

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime;
uniform float uWarm, uCool, uWrong, uStatic, uBlack, uWhite, uDistort, uMemory, uWarp, uDark;
varying vec2 vUv;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  vec2 uv = vUv;
  float wv = uDistort + uWarp;
  uv += wv * 0.012 * vec2(sin(uv.y * 22.0 + uTime * 1.3), cos(uv.x * 19.0 - uTime * 1.1));
  vec3 col = texture2D(tDiffuse, uv).rgb;
  if (uWrong > 0.001) {
    vec2 o = (uv - 0.5) * 0.006 * uWrong;
    col.r = mix(col.r, texture2D(tDiffuse, uv + o).r, 0.8);
    col.b = mix(col.b, texture2D(tDiffuse, uv - o).b, 0.8);
    float g = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(col, vec3(g) * vec3(0.94, 1.0, 0.95), 0.35 * uWrong);
  }
  col *= mix(vec3(1.0), vec3(1.07, 0.985, 0.86), uWarm);
  col *= mix(vec3(1.0), vec3(0.86, 0.95, 1.1), uCool);
  float gm = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, vec3(gm) * vec3(1.06, 0.98, 0.84), 0.7 * uMemory);
  /* paper: fibre grain + soft vignette */
  vec2 px = vUv * uRes;
  float grain = n2(px * 0.55) * 0.6 + n2(px * vec2(0.09, 0.9)) * 0.4;
  col *= 0.955 + 0.075 * grain;
  float vig = smoothstep(0.35, 0.95, length((vUv - 0.5) * vec2(1.0, 0.85)));
  col *= 1.0 - vig * (0.1 + 0.45 * uDark);
  col *= 1.0 - 0.22 * uDark;
  col = mix(col, vec3(h21(px + fract(uTime) * 91.7)), uStatic * 0.6);
  col = mix(col, vec3(0.0), uBlack);
  col = mix(col, vec3(1.0), uWhite);
  gl_FragColor = vec4(col, 1.0);
}`;

export class Post {
  u = {
    tDiffuse: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uWarm: { value: 0 }, uCool: { value: 0 }, uWrong: { value: 0 }, uStatic: { value: 0 },
    uBlack: { value: 0 }, uWhite: { value: 0 }, uDistort: { value: 0 }, uMemory: { value: 0 },
    uWarp: { value: 0 }, uDark: { value: 0 },
  };
  private rt: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;

  constructor(w: number, h: number) {
    this.rt = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { samples: 4, depthBuffer: true });
    this.u.tDiffuse.value = this.rt.texture;
    this.u.uRes.value.set(w, h);
    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false }),
    );
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  setSize(w: number, h: number): void {
    this.rt.setSize(Math.max(1, w), Math.max(1, h));
    this.u.uRes.value.set(w, h);
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera): void {
    r.setRenderTarget(this.rt);
    r.render(scene, cam);
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
  }
}
