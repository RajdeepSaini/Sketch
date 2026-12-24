/* Wren's Hollow — TownScene (Stage 1).
 *
 *   const town = new TownScene(container);
 *   town.onEnterFacility = (items) => startFacility(items);   // Stage 5 hand-off
 *   town.start();
 *
 * By default the scene owns its renderer, Post, UI and frame loop. A host game
 * can pass its own (`TownHost`) and call `update(dt)` itself with autoLoop:false. */
import * as THREE from 'three';
import { Drawing, G } from './sketch';
import { Post } from './post';
import { Human } from './human';
import { B, type Collider } from './build';
import { UI } from './ui';
import * as AudioMod from './audio';
import {
  BRIDGES, BUILDINGS, CHUNK, HEDGES, LAMP_HEAD_Y, WATER_Y, WELL, WORLD, Batch,
  blockedAt, buildBanks, buildBridge, buildBuilding, buildGround, buildLamp, buildMarkings, buildWell,
  lampList, makeWater, mulberry, registerTownColliders, riverX, smooth, walkH, type Layers,
} from './townBuild';
import { buildHedge, buildTree, buildTufts, registerForestColliders, scatterTrees, type Tree } from './forest';
import { NpcSystem } from './npc';
import { AnimalSystem } from './animals';
import { DialogueSystem } from './dialogue';
import { QuestSystem } from './quests';
import { ShopSystem } from './shop';
import { TunerSystem } from './tuner';
import { AmbientAudioSystem } from './ambientAudio';
import { mountBlueprintV2Modules } from './modules';

/** Set to Math.PI if the real Human rig faces -Z (the stand-in faces +Z). */
const TOBI_FACING = 0;
const VIEW_KEY = 'marginalia.view';
const WALK = 3.3, HURRY = 6.1, RADIUS = 0.32, EYE = 1.62;
const R_IN = 88, R_OUT = 104, D_IN = 44, D_OUT = 56;

export interface SoundLike {
  init(): void; step(run?: boolean): void; click(): void; page(): void; update(): void;
  osc(freq: number, dur: number, gain: number, type?: OscillatorType, when?: number, slideTo?: number): void;
}
/** `audio.ts` may export `Sound` as a singleton or as a class — accept either. */
function getSound(): SoundLike {
  const S = (AudioMod as unknown as { Sound: unknown }).Sound;
  return (typeof S === 'function' ? new (S as new () => SoundLike)() : S) as SoundLike;
}

export interface TownHost { renderer?: THREE.WebGLRenderer; post?: Post; ui?: UI; autoLoop?: boolean }
export interface TownSystem { start?(): void; update(dt: number): void; dispose(): void }
export interface Interactable { pos: THREE.Vector3; radius: number; label: string; act: () => void; enabled?: boolean }
/** What later-stage systems (NPCs, animals, quests, shop, dialogue) get to work with. */
export interface TownContext {
  scene: THREE.Scene; colliders: Collider[]; build: B; ui: UI; sound: SoundLike;
  player: { pos: THREE.Vector3; human: Human };
  collected: string[];
  timeOfDay(): number;
  setTimeOfDay(t: number, instant?: boolean): void;
  addInteractable(i: Interactable): () => void;
  notifyTalk?(npcId: string): void;
  onTalk?(fn: (npcId: string) => void): () => void;
}

/* ── time of day: 0 morning → 0.4 afternoon → 0.7 golden hour → 0.86 dusk → 1 night ── */
interface Key {
  t: number; paper: string; ink: string; sun: string; sunI: number; sky: string; ground: string; hemiI: number;
  az: number; el: number; warm: number; cool: number; dark: number; glow: number;
}
const KEYS: Key[] = [
  { t: 0.0, paper: '#f4eddc', ink: '#2b2620', sun: '#fff0d6', sunI: 0.55, sky: '#e6eef4', ground: '#d9d0b8', hemiI: 0.5, az: 105, el: 30, warm: 0.12, cool: 0.14, dark: 0, glow: 0 },
  { t: 0.4, paper: '#f6efdf', ink: '#2b2620', sun: '#fffaf0', sunI: 0.58, sky: '#f2f2ea', ground: '#ddd5bd', hemiI: 0.5, az: 205, el: 56, warm: 0.2, cool: 0, dark: 0, glow: 0 },
  { t: 0.7, paper: '#f5dcb4', ink: '#2e2119', sun: '#ffb768', sunI: 0.6, sky: '#f3d6c4', ground: '#d0b090', hemiI: 0.5, az: 262, el: 16, warm: 0.6, cool: 0, dark: 0.06, glow: 0.3 },
  { t: 0.86, paper: '#bda2a8', ink: '#221b26', sun: '#ff9c7c', sunI: 0.3, sky: '#d6c4dc', ground: '#a898a6', hemiI: 0.62, az: 285, el: 7, warm: 0.3, cool: 0.3, dark: 0.22, glow: 1 },
  { t: 0.91, paper: '#8f8aa6', ink: '#191726', sun: '#ff9c7c', sunI: 0.03, sky: '#d2cce6', ground: '#a8a4bc', hemiI: 0.82, az: 285, el: 6, warm: 0.1, cool: 0.5, dark: 0.32, glow: 1 },
  { t: 0.93, paper: '#7a7fa2', ink: '#151526', sun: '#b4c4f4', sunI: 0.03, sky: '#ccd2ee', ground: '#a0a6c4', hemiI: 0.82, az: 140, el: 50, warm: 0.05, cool: 0.6, dark: 0.36, glow: 1 },
  { t: 1.0, paper: '#58678e', ink: '#0f1222', sun: '#b4c4f4', sunI: 0.42, sky: '#c4d0f0', ground: '#8e98b8', hemiI: 0.5, az: 140, el: 50, warm: 0, cool: 0.7, dark: 0.42, glow: 1 },
];
const PHASES = [{ t: 0.03, name: 'morning' }, { t: 0.4, name: 'afternoon' }, { t: 0.7, name: 'golden hour' }, { t: 0.86, name: 'dusk' }, { t: 1, name: 'night' }];

interface Chunk {
  cx: number; cz: number; dist: number; built: boolean; baseOn: boolean; detailOn: boolean; glowAmt: number;
  base: Drawing | null; detail: Drawing | null; glow: Drawing | null;
}

export class TownScene {
  /** Stage 5: called from behind Tobi as he opens the facility gate. */
  onEnterFacility: (collectedItems: string[]) => void = () => {};

  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.05, 220);
  readonly colliders: Collider[] = [];
  readonly collected: string[] = [];

  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private ownsRenderer: boolean;
  private post: Post;
  private ui: UI;
  private ownsUi: boolean;
  private autoLoop: boolean;
  private sound = getSound();
  private b = new B(this.colliders);
  private sun = new THREE.DirectionalLight('#ffffff', 0.5);
  private hemi = new THREE.HemisphereLight('#ffffff', '#cccccc', 0.5);
  private lampLights: THREE.PointLight[] = [];
  private lampSlots: number[] = [];
  private lamps = lampList();
  private trees: Tree[] = scatterTrees();
  private chunks: Chunk[] = [];
  private systems: TownSystem[] = [];
  private interactables: Interactable[] = [];
  private focus: Interactable | null = null;

  private tobiDraw = new Drawing('tobi');
  private tobi: Human;
  private pos = new THREE.Vector3(-44, 0.1, 4.6);
  private vel = new THREE.Vector2();
  private facing = Math.PI / 2;
  private yaw = -Math.PI / 2;
  private pitch = -0.16;
  private camDist = 4.2;
  private speed = 0;
  private hurry = false;
  private firstPerson = false;
  private bob = 0;

  private tod = 0.03;
  private todTarget: number | null = null;
  private todRate = 1 / 1200;
  private glow = 0;
  private label = '';

  private intro: { t: number; dur: number } | null = { t: 0, dur: 7.5 };
  private ready = false;
  private running = false;
  private disposed = false;
  private raf = 0;
  private last = 0;
  private chirp = 3;
  private keys = new Set<string>();
  private locked = false;
  private drag = false;
  private unsubs: (() => void)[] = [];

  private v1 = new THREE.Vector3(); private v2 = new THREE.Vector3(); private v3 = new THREE.Vector3();
  private q1 = new THREE.Quaternion(); private q2 = new THREE.Quaternion();
  private e1 = new THREE.Euler(0, 0, 0, 'YXZ');
  private m1 = new THREE.Matrix4();
  private cA = new THREE.Color(); private cB = new THREE.Color();

  constructor(container: HTMLElement, host: TownHost = {}) {
    this.container = container;
    THREE.ColorManagement.enabled = false;
    this.ownsRenderer = !host.renderer;
    this.renderer = host.renderer ?? new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    if (this.ownsRenderer) {
      const el = this.renderer.domElement;
      el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;outline:none;';
      container.appendChild(el);
    }
    this.post = host.post ?? new Post(2, 2);
    this.ownsUi = !host.ui;
    this.ui = host.ui ?? new UI(container);
    this.autoLoop = host.autoLoop ?? true;
    try { this.firstPerson = localStorage.getItem(VIEW_KEY) === '1'; } catch { /* storage unavailable */ }

    /* scene: the page itself is the sky */
    this.scene.background = G.uPaper.value;
    this.scene.fog = new THREE.Fog(0xffffff, 58, 108);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 150;
    this.sun.shadow.bias = -0.00035; this.sun.shadow.normalBias = 0.08;
    for (let i = 0; i < 5; i++) {
      const l = new THREE.PointLight('#ffc878', 0, 15, 2);
      this.lampLights.push(l); this.lampSlots.push(-1); this.scene.add(l);
    }

    /* colliders exist from the first frame, whatever has been drawn so far */
    registerTownColliders(this.colliders);
    registerForestColliders(this.trees, this.colliders);
    for (let cz = WORLD.z0; cz < WORLD.z1; cz += CHUNK) for (let cx = WORLD.x0; cx < WORLD.x1; cx += CHUNK) {
      this.chunks.push({ cx, cz, dist: 0, built: false, baseOn: false, detailOn: false, glowAmt: 0, base: null, detail: null, glow: null });
    }

    /* Tobi Okafor */
    this.tobi = new Human(this.tobiDraw, {
      skin: '#8d5c3e', hair: '#231b17', top: '#e2a644', top2: '#8d5c3e', pants: '#46526a', shoes: '#6f4c38', hairStyle: 'short',
    });
    if (!this.tobi.root.parent) this.tobiDraw.root.add(this.tobi.root);
    this.tobiDraw.finalize();
    this.tobiDraw.setAmount(1);
    this.tobiDraw.radius.value = 1e5;
    this.scene.add(this.tobiDraw.root);
    this.tobi.onStep = () => this.sound.step(this.hurry);
    this.pos.y = walkH(this.pos.x, this.pos.z);

    /* later stages plug in here */
    const talkListeners = new Set<(npcId: string) => void>();
    const ctx: TownContext = {
      scene: this.scene, colliders: this.colliders, build: this.b, ui: this.ui, sound: this.sound,
      player: { pos: this.pos, human: this.tobi }, collected: this.collected,
      timeOfDay: () => this.tod,
      setTimeOfDay: (t, instant) => this.setTimeOfDay(t, instant),
      addInteractable: (i) => this.addInteractable(i),
      notifyTalk: (id) => { for (const fn of talkListeners) fn(id); },
      onTalk: (fn) => { talkListeners.add(fn); return () => { talkListeners.delete(fn); }; },
    };
    this.systems.push(
      new DialogueSystem(ctx),
      new NpcSystem(ctx),
      new AnimalSystem(ctx),
      new QuestSystem(ctx, { onEnterFacility: (items) => this.onEnterFacility(items) }),
      new ShopSystem(ctx),
      new TunerSystem(ctx),
      new AmbientAudioSystem(ctx),
    );

    /* one inert interaction so the E prompt path can be tested in Stage 1 */
    this.addInteractable({
      pos: new THREE.Vector3(WELL.x, 1, WELL.z), radius: 3.0, label: 'look into the well',
      act: () => { this.sound.page(); this.ui.say('Tobi', 'Cold air. A long way down, a small round piece of sky.', 4); },
    });

    /* Blueprint v2 hero landmarks, western hangout beach/pier, cliff wall, Site 9 gate & street life */
    mountBlueprintV2Modules({
      scene: this.scene,
      colliders: this.colliders,
      walkH: (x, z) => walkH(x, z),
      addInteractable: (i) => this.addInteractable(i),
      say: (who, line, dur) => this.ui.say(who, line, dur),
      pageSound: () => this.sound.page(),
    });
    // Optional URL param ?warp=x,z,yaw for quick QA inspection of districts
    try {
      const w = new URLSearchParams(window.location.search).get('warp');
      if (w) {
        const [wx, wz, wy] = w.split(',').map(Number);
        if (Number.isFinite(wx) && Number.isFinite(wz)) {
          this.pos.set(wx, walkH(wx, wz), wz);
          if (Number.isFinite(wy)) { this.yaw = wy; this.facing = wy + Math.PI; }
          this.intro = null;
        }
      }
    } catch { /* ignore */ }
    this.applyTime();
  }

  /* ───────────── public interface ───────────── */

  start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K | string, f: (e: never) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o);
      this.unsubs.push(() => t.removeEventListener(k, f as EventListener, o));
    };
    const el = this.renderer.domElement;
    on(window, 'keydown', (e: KeyboardEvent) => this.onKey(e, true));
    on(window, 'keyup', (e: KeyboardEvent) => this.onKey(e, false));
    on(window, 'blur', () => this.keys.clear());
    on(window, 'resize', () => this.resize());
    on(el, 'mousedown', () => {
      this.sound.init();
      this.drag = true;
      if (!this.locked) { try { void (el.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* drag-look fallback */ } }
    });
    on(window, 'mouseup', () => { this.drag = false; });
    on(document, 'pointerlockchange', () => { this.locked = document.pointerLockElement === el; });
    on(document, 'mousemove', (e: MouseEvent) => {
      if (!this.locked && !this.drag) return;
      this.yaw -= e.movementX * 0.0023;
      this.pitch -= e.movementY * 0.0021;
    });
    this.resize();
    this.ui.showSkip(true);
    this.ui.setNotes([]);
    for (const s of this.systems) s.start?.();

    /* sign lettering is drawn to canvas, so wait briefly for the faces */
    const fonts = document.fonts
      ? Promise.all(['78px "IM Fell English"', '20px "Caveat"', '16px "Special Elite"'].map((f) => document.fonts.load(f).catch(() => [])))
      : Promise.resolve([]);
    void Promise.race([fonts, new Promise((r) => setTimeout(r, 1500))]).then(() => {
      this.ready = true;
      this.ui.note("Wren&rsquo;s Hollow", 5);
    });
    if (this.autoLoop) {
      this.last = performance.now();
      const loop = (now: number) => {
        if (!this.running) return;
        this.raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
        this.last = now;
        this.update(dt);
      };
      this.raf = requestAnimationFrame(loop);
    }
  }

  update(dt: number): void {
    if (this.disposed) return;
    this.simulate(dt);
    this.post.render(this.renderer, this.scene, this.camera);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.running = false;
    cancelAnimationFrame(this.raf);
    for (const u of this.unsubs) u();
    for (const s of this.systems) s.dispose();
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        const tex = (x as THREE.MeshLambertMaterial).map;
        if (tex) tex.dispose();
        x.dispose();
      }
    });
    this.ui.showPrompt(null); this.ui.showSkip(false); this.ui.setHint(''); this.ui.clearSubs();
    if (this.ownsUi) (this.ui as unknown as { root?: HTMLElement }).root?.remove();
    if (this.ownsRenderer) { this.renderer.dispose(); this.renderer.domElement.remove(); }
  }

  /** Stage 5 will call this at the facility gate. */
  enterFacility(): void { this.onEnterFacility([...this.collected]); }

  setTimeOfDay(t: number, instant = false): void {
    t = Math.min(1, Math.max(0, t));
    if (instant) { this.tod = t; this.todTarget = null; this.applyTime(); } else this.todTarget = t;
  }

  addInteractable(i: Interactable): () => void {
    this.interactables.push(i);
    return () => { const k = this.interactables.indexOf(i); if (k >= 0) this.interactables.splice(k, 1); };
  }

  /** Testing aid: put Tobi somewhere (and skip the opening). */
  debugWarp(x: number, z: number, yaw?: number): void {
    this.pos.set(x, walkH(x, z), z);
    this.vel.set(0, 0);
    if (yaw !== undefined) { this.yaw = yaw; this.facing = yaw + Math.PI; }
    this.skipIntro();
  }

  /* ───────────── frame ───────────── */

  private simulate(dt: number): void {
    G.uTime.value += dt;
    this.post.u.uTime.value = G.uTime.value;
    this.sound.update();
    if (!this.ready) { this.placeCamera(dt); return; }
    if (this.intro) {
      this.intro.t += dt;
      if (this.intro.t >= this.intro.dur) this.endIntro();
    }
    this.updateTime(dt);
    this.updatePlayer(dt);
    this.updateChunks(dt);
    this.placeCamera(dt);
    this.updateLights();
    this.updateInteract();
    for (const s of this.systems) s.update(dt);
    this.ambience(dt);
  }

  private resize(): void {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (this.ownsRenderer) { this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); }
    const bw = Math.round(w * pr), bh = Math.round(h * pr);
    this.post.setSize(bw, bh);
    G.uRes.value.set(bw, bh);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /* ───────────── input ───────────── */

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!down) { this.keys.delete(e.code); return; }
    if (e.repeat) return;
    this.keys.add(e.code);
    this.sound.init();
    switch (e.code) {
      case 'Space': if (this.intro) this.skipIntro(); break;
      case 'KeyV':
        this.firstPerson = !this.firstPerson;
        try { localStorage.setItem(VIEW_KEY, this.firstPerson ? '1' : '3'); } catch { /* ignore */ }
        this.sound.click();
        break;
      case 'KeyT': {                       // TEMP debug: step the time of day (Shift+T steps back)
        const cur = this.todTarget ?? this.tod;
        let i = PHASES.findIndex((p) => p.t > cur + 0.011);
        if (e.shiftKey) { i = -1; for (let k = PHASES.length - 1; k >= 0; k--) if (PHASES[k].t < cur - 0.011) { i = k; break; } if (i < 0) i = PHASES.length - 1; }
        else if (i < 0) i = 0;
        this.todTarget = PHASES[i].t;
        break;
      }
      case 'KeyE': if (!this.intro && this.focus) this.focus.act(); break;
    }
  }

  private skipIntro(): void {
    if (!this.intro) return;
    this.endIntro();
    for (const c of this.chunks) { c.base?.finishAnim(); c.detail?.finishAnim(); }
  }
  private endIntro(): void {
    this.intro = null;
    this.ui.showSkip(false);
    this.label = '';
  }

  /* ───────────── time of day ───────────── */

  private updateTime(dt: number): void {
    const scrub = (this.keys.has('BracketRight') ? 1 : 0) - (this.keys.has('BracketLeft') ? 1 : 0);
    if (scrub) { this.todTarget = null; this.tod = Math.min(1, Math.max(0, this.tod + scrub * dt * 0.16)); }
    else if (this.todTarget !== null) {
      const d = this.todTarget - this.tod, step = dt * 0.3;
      if (Math.abs(d) <= step) { this.tod = this.todTarget; this.todTarget = null; } else this.tod += Math.sign(d) * step;
    } else if (!this.intro) this.tod = Math.min(1, this.tod + dt * this.todRate);
    this.applyTime();
    let name = PHASES[0].name;
    for (const p of PHASES) if (this.tod >= p.t - 0.06) name = p.name;
    const mins = Math.round((7.5 + this.tod * 14.5) * 60);
    const label = `${name} ${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    if (label !== this.label && !this.intro) {
      this.label = label;
      this.ui.setHint(`WASD move &middot; Shift hurry &middot; V view &middot; E interact &middot; J notebook &middot; F tuner &middot; G drop<br>T time of day (debug) &middot; [ ] scrub &middot; <i>${label}</i>`);
    }
  }

  private applyTime(): void {
    const t = this.tod;
    let i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
    const mix = (x: number, y: number) => x + (y - x) * k;
    const col = (out: THREE.Color, x: string, y: string) => out.copy(this.cA.set(x)).lerp(this.cB.set(y), k);
    col(G.uPaper.value, a.paper, b.paper);
    col(G.uInkC.value, a.ink, b.ink);
    col(this.sun.color, a.sun, b.sun);
    col(this.hemi.color, a.sky, b.sky);
    col(this.hemi.groundColor, a.ground, b.ground);
    this.sun.intensity = mix(a.sunI, b.sunI);
    this.hemi.intensity = mix(a.hemiI, b.hemiI);
    (this.scene.fog as THREE.Fog).color.copy(G.uPaper.value);
    const u = this.post.u;
    u.uWarm.value = mix(a.warm, b.warm); u.uCool.value = mix(a.cool, b.cool); u.uDark.value = mix(a.dark, b.dark);
    this.glow = mix(a.glow, b.glow);
    /* the light follows Tobi so only nearby things cast shadows */
    const az = (mix(a.az, b.az) * Math.PI) / 180, el = (mix(a.el, b.el) * Math.PI) / 180;
    const tx = Math.round(this.pos.x), tz = Math.round(this.pos.z);
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + Math.cos(el) * Math.sin(az) * 70, Math.sin(el) * 70, tz - Math.cos(el) * Math.cos(az) * 70);
  }

  /* ───────────── player ───────────── */

  private updatePlayer(dt: number): void {
    const k = this.keys, p = this.pos;
    const look = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0), lookV = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0);
    this.yaw += look * dt * 1.9; this.pitch += lookV * dt * 1.2;
    this.pitch = this.firstPerson ? Math.min(1.35, Math.max(-1.35, this.pitch)) : Math.min(0.5, Math.max(-1.2, this.pitch));

    let mx = 0, mz = 0;
    if (!this.intro) {
      const f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0), r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      mx = -sy * f + cy * r; mz = -cy * f - sy * r;
      const l = Math.hypot(mx, mz);
      if (l > 0) { mx /= l; mz /= l; }
    }
    this.hurry = k.has('ShiftLeft') || k.has('ShiftRight');
    const top = this.hurry ? HURRY : WALK, acc = Math.min(1, dt * 11);
    this.vel.x += (mx * top - this.vel.x) * acc; this.vel.y += (mz * top - this.vel.y) * acc;

    const ox = p.x, oz = p.z;
    let nx = ox + this.vel.x * dt, nz = oz + this.vel.y * dt;
    /* river and page edge: test each axis so Tobi slides along them */
    if (blockedAt(nx, oz)) nx = ox;
    if (blockedAt(nx, nz)) nz = oz;
    /* boxes: push the circle out along the contact normal → sliding */
    for (let it = 0; it < 2; it++) for (const c of this.colliders) {
      if (!c.on || !c.move || p.y + 0.45 > c.max.y || p.y + 1.7 < c.min.y) continue;
      const qx = Math.min(c.max.x, Math.max(c.min.x, nx)), qz = Math.min(c.max.z, Math.max(c.min.z, nz));
      const dx = nx - qx, dz = nz - qz, d2 = dx * dx + dz * dz;
      if (d2 >= RADIUS * RADIUS) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); nx = qx + (dx / d) * RADIUS; nz = qz + (dz / d) * RADIUS; }
      else {
        const l = nx - c.min.x, r = c.max.x - nx, t = nz - c.min.z, b = c.max.z - nz, m = Math.min(l, r, t, b);
        if (m === l) nx = c.min.x - RADIUS; else if (m === r) nx = c.max.x + RADIUS; else if (m === t) nz = c.min.z - RADIUS; else nz = c.max.z + RADIUS;
      }
    }
    if (blockedAt(nx, nz)) { nx = ox; nz = oz; }
    p.x = nx; p.z = nz;
    p.y += (walkH(nx, nz) - p.y) * Math.min(1, dt * 14);
    this.speed = dt > 0 ? Math.hypot(nx - ox, nz - oz) / dt : 0;

    if (this.firstPerson) this.facing = this.yaw + Math.PI;
    else if (this.speed > 0.3) {
      let d = Math.atan2(this.vel.x, this.vel.y) - this.facing;
      d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      this.facing += d * Math.min(1, dt * 10);
    }
    this.bob += this.speed * dt * 1.9;
    const root = this.tobi.root;
    root.position.copy(p);
    root.rotation.y = this.facing + TOBI_FACING;
    this.tobiDraw.origin.value.copy(p);
    this.tobi.update(dt, this.speed);
    this.tobiDraw.update(dt);
  }

  /* ───────────── camera ───────────── */

  private placeCamera(dt: number): void {
    const cam = this.camera, p = this.pos, pos = this.v1, fwd = this.v2;
    this.e1.set(this.pitch, this.yaw, 0, 'YXZ');
    const q = this.q1.setFromEuler(this.e1);
    fwd.set(0, 0, -1).applyQuaternion(q);
    let hideBody = this.firstPerson;
    if (this.firstPerson) {
      pos.set(p.x, p.y + EYE + Math.sin(this.bob * 2) * 0.022 * Math.min(1, this.speed / WALK), p.z);
    } else {
      /* collision-safe orbit: cast from Tobi's head back towards the camera */
      const pivot = this.v3.set(p.x, p.y + 1.55, p.z);
      const back = fwd.clone().negate();
      const want = Math.max(0.35, this.camRay(pivot, back, 4.2 + 0.3) - 0.3);
      this.camDist += (want - this.camDist) * Math.min(1, dt * (want < this.camDist ? 30 : 4));
      if (this.camDist > want) this.camDist = want;
      pos.copy(pivot).addScaledVector(back, this.camDist);
      const floor = Math.max(walkH(pos.x, pos.z), WATER_Y) + 0.3;
      if (pos.y < floor) pos.y = floor;
      hideBody = this.camDist < 0.75;
    }
    if (this.intro) {
      /* opening: drift down from above the rooftops to Tobi's shoulder */
      const k = smooth(0.12, 1, this.intro.t / this.intro.dur);
      const from = this.v3.set(p.x - 20, p.y + 30, p.z + 20);
      this.m1.lookAt(from, fwd.set(WELL.x - 8, 0, WELL.z + 6), cam.up);
      this.q2.setFromRotationMatrix(this.m1);
      cam.position.lerpVectors(from, pos, k);
      cam.quaternion.slerpQuaternions(this.q2, q, k);
      hideBody = false;
    } else { cam.position.copy(pos); cam.quaternion.copy(q); }
    this.tobi.root.visible = !hideBody;
  }

  /** Distance along a ray to the nearest camera-blocking collider (padded), capped at max. */
  private camRay(o: THREE.Vector3, d: THREE.Vector3, max: number): number {
    let best = max;
    const pad = 0.25;
    for (const c of this.colliders) {
      if (!c.on || !c.cam) continue;
      let t0 = 0, t1 = best, hit = true;
      for (let a = 0; a < 3; a++) {
        const od = d.getComponent(a), oo = o.getComponent(a), mn = c.min.getComponent(a) - pad, mx = c.max.getComponent(a) + pad;
        if (Math.abs(od) < 1e-8) { if (oo < mn || oo > mx) { hit = false; break; } continue; }
        let x = (mn - oo) / od, y = (mx - oo) / od;
        if (x > y) { const s = x; x = y; y = s; }
        if (x > t0) t0 = x;
        if (y < t1) t1 = y;
        if (t0 > t1) { hit = false; break; }
      }
      if (hit && t0 > 0 && t0 < best) best = t0;
    }
    return best;
  }

  /* ───────────── chunk streaming ───────────── */

  private buildChunk(c: Chunk): void {
    const { cx, cz } = c, o = new THREE.Vector3(cx + CHUNK / 2, 0, cz + CHUNK / 2);
    const inC = (x: number, z: number) => x >= cx && x < cx + CHUNK && z >= cz && z < cz + CHUNK;
    const name = `town:${cx},${cz}`;
    const base = new Drawing(name, o), detail = new Drawing(name + ':detail', o), glow = new Drawing(name + ':glow', o);
    const L: Layers = { base: new Batch(), detail: new Batch(), glow: new Batch() };
    const rng = mulberry(cx * 7349 + cz * 9151 + 17);
    buildGround(L, cx, cz, rng);
    buildMarkings(L, cx, cz);
    if (inC(riverX(cz + CHUNK / 2), cz)) { base.root.add(makeWater(base, cz, cz + CHUNK)); buildBanks(L, cz, cz + CHUNK, rng); }
    for (const b of BRIDGES) if (inC(b.cx, b.cz)) buildBridge(L, b);
    for (const s of BUILDINGS) if (inC(s.x, s.z)) buildBuilding(L, s, base, rng);
    for (const l of this.lamps) if (inC(l.x, l.z)) buildLamp(L, l.x, l.z);
    for (const h of HEDGES) if (inC((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2)) buildHedge(L, h, rng);
    for (const t of this.trees) if (inC(t.x, t.z)) buildTree(L, t);
    buildTufts(L, cx, cz, rng);
    if (inC(WELL.x, WELL.z)) buildWell(this.b, base);
    L.base.flush(base); L.detail.flush(detail); L.glow.flush(glow);
    const min = new THREE.Vector3(cx, -2, cz), max = new THREE.Vector3(cx + CHUNK, 10, cz + CHUNK);
    for (const d of [base, detail, glow]) {
      d.setRoom(min, max);
      d.finalize();
      d.setAmount(0);
      d.root.visible = false;
      this.scene.add(d.root);
    }
    c.base = base; c.detail = detail; c.glow = glow; c.built = true;
  }

  private updateChunks(dt: number): void {
    const p = this.pos;
    let next: Chunk | null = null;
    for (const c of this.chunks) {
      c.dist = Math.hypot(Math.max(c.cx - p.x, 0, p.x - c.cx - CHUNK), Math.max(c.cz - p.z, 0, p.z - c.cz - CHUNK));
      if (!c.built && (!next || c.dist < next.dist)) next = c;
    }
    if (next) this.buildChunk(next);          // one chunk per frame, nearest first, until the whole town exists
    for (const c of this.chunks) {
      if (!c.built) continue;
      const base = c.base!, detail = c.detail!, glow = c.glow!;
      const wantBase = c.baseOn ? c.dist < R_OUT : c.dist < R_IN;
      if (wantBase && !c.baseOn && (!this.intro || this.intro.t > 0.3 + c.dist * 0.036)) {
        c.baseOn = true;
        this.aim(base, c);
        base.root.visible = true;
        base.sketch(this.intro ? 2.6 : 1.5);
      } else if (!wantBase && c.baseOn) {
        c.baseOn = false;
        base.erase(1.0, () => { base.root.visible = false; });
      }
      const wantDetail = c.baseOn && base.amount > 0.55 && (c.detailOn ? c.dist < D_OUT : c.dist < D_IN);
      if (wantDetail && !c.detailOn) {
        c.detailOn = true;
        this.aim(detail, c);
        detail.root.visible = true;
        detail.sketch(this.intro ? 1.6 : 1.0);
      } else if (!wantDetail && c.detailOn) {
        c.detailOn = false;
        detail.erase(0.7, () => { detail.root.visible = false; });
      }
      if (base.animating) base.update(dt);
      if (detail.animating) detail.update(dt);
      /* windows and lamps wash in through the glow drawing as dusk comes on */
      const g = c.baseOn && base.amount > 0.9 && this.glow > 0.002 ? 0.3 + 0.7 * this.glow : 0;
      if (Math.abs(g - c.glowAmt) > 0.003 || (g === 0 && c.glowAmt !== 0)) {
        c.glowAmt = g;
        glow.setAmount(g);
        glow.root.visible = g > 0;
      }
    }
  }

  /** Make a chunk's wash spread outward from where Tobi is standing. */
  private aim(d: Drawing, c: Chunk): void {
    const p = this.pos;
    d.origin.value.set(p.x, 0, p.z);
    d.radius.value = Math.hypot(Math.max(p.x - c.cx, c.cx + CHUNK - p.x), Math.max(p.z - c.cz, c.cz + CHUNK - p.z)) + 6;
  }

  /* ───────────── lamps, interaction, ambience ───────────── */

  private updateLights(): void {
    const p = this.pos, n = this.lampLights.length, lamps = this.lamps;
    const near: number[] = [];
    for (let i = 0; i < lamps.length; i++) {
      const d = (lamps[i].x - p.x) ** 2 + (lamps[i].z - p.z) ** 2;
      if (d > 30 * 30) continue;
      let k = near.length;
      while (k > 0 && (lamps[near[k - 1]].x - p.x) ** 2 + (lamps[near[k - 1]].z - p.z) ** 2 > d) k--;
      near.splice(k, 0, i);
    }
    near.length = Math.min(near.length, n);
    for (let s = 0; s < n; s++) if (!near.includes(this.lampSlots[s])) this.lampSlots[s] = -1;
    for (const i of near) if (!this.lampSlots.includes(i)) this.lampSlots[this.lampSlots.indexOf(-1)] = i;
    for (let s = 0; s < n; s++) {
      const l = this.lampLights[s], i = this.lampSlots[s];
      if (i < 0) { l.intensity = 0; continue; }
      const lp = lamps[i], d = Math.hypot(lp.x - p.x, lp.z - p.z);
      l.position.set(lp.x, walkH(lp.x, lp.z) + LAMP_HEAD_Y - 0.5, lp.z);
      l.intensity = this.glow * 16 * (1 - smooth(18, 28, d));
    }
  }

  private updateInteract(): void {
    let best: Interactable | null = null, bestD = Infinity;
    if (!this.intro) {
      const p = this.pos, a = this.firstPerson ? this.yaw + Math.PI : this.facing, fx = Math.sin(a), fz = Math.cos(a);
      for (const i of this.interactables) {
        if (i.enabled === false) continue;
        const dx = i.pos.x - p.x, dz = i.pos.z - p.z, d = Math.hypot(dx, dz);
        if (d > i.radius || d >= bestD) continue;
        if (d > 0.4 && (dx * fx + dz * fz) / d < 0.35) continue;      // must be facing it
        best = i; bestD = d;
      }
    }
    if (best !== this.focus) {
      this.focus = best;
      this.ui.showPrompt(best ? `E — ${best.label}` : null);
    }
  }

  private ambience(dt: number): void {
    this.chirp -= dt;
    if (this.chirp > 0) return;
    this.chirp = 3 + Math.random() * 7;
    if (this.tod < 0.84) {
      const f = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) this.sound.osc(f * (1 + i * 0.04), 0.08, 0.012, 'sine', i * 0.13, f * 1.25);
    } else if (this.tod > 0.9) {
      for (let i = 0; i < 4; i++) this.sound.osc(4100, 0.035, 0.006, 'sine', i * 0.07);
    }
  }
}
