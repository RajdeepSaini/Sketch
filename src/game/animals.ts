/* Stage 3 — Wren's Hollow Wildlife & Ambient Creatures
 * Mother cat + 2 kittens curled near the Bakery warm step, a friendly stray dog
 * trotting along High Street, 6 coastal gulls circling over the beach & pier,
 * and subtle dark river fish gliding beneath the stone bridge. */
import * as THREE from 'three';
import { Drawing } from './sketch';
import { walkH, WATER_Y, riverX } from './townBuild';
import type { TownContext, TownSystem } from './town';

function makeCat(color: string, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.24), mat);
  body.position.y = 0.16;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), mat);
  head.position.set(0.24, 0.28, 0);
  for (const ez of [-0.07, 0.07]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 3), mat);
    ear.position.set(0.26, 0.42, ez);
    g.add(ear);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.34, 5), mat);
  tail.position.set(-0.28, 0.24, 0);
  tail.rotation.z = 0.85;
  g.add(body, head, tail);
  g.scale.setScalar(scale);
  return g;
}

function makeDog(): { group: THREE.Group; tail: THREE.Mesh } {
  const g = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: '#c48f56' });
  const dark = new THREE.MeshLambertMaterial({ color: '#6e4e32' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.34), fur);
  body.position.y = 0.38;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.28), fur);
  head.position.set(0.42, 0.54, 0);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), dark);
  snout.position.set(0.6, 0.48, 0);
  for (const [lx, lz] of [[-0.26, -0.11], [-0.26, 0.11], [0.24, -0.11], [0.24, 0.11]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), dark);
    leg.position.set(lx, 0.14, lz);
    g.add(leg);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.32, 5), fur);
  tail.position.set(-0.44, 0.52, 0);
  tail.rotation.z = 0.7;
  g.add(body, head, snout, tail);
  return { group: g, tail };
}

function makeGull(): { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh } {
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: '#f5f2ea', side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.48, 5), white);
  body.rotation.x = Math.PI / 2;
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.03, 0.18), white);
  wingL.position.set(-0.32, 0, 0);
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.03, 0.18), white);
  wingR.position.set(0.32, 0, 0);
  g.add(body, wingL, wingR);
  return { group: g, wingL, wingR };
}

export class AnimalSystem implements TownSystem {
  private root = new THREE.Group();
  private gulls: Array<{ g: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; cx: number; cz: number; rad: number; alt: number; sp: number; ph: number }> = [];
  private fish: Array<{ m: THREE.Mesh; zBase: number; phase: number; sp: number }> = [];
  private dog: { group: THREE.Group; tail: THREE.Mesh } | null = null;
  private dogT = 0;
  private t = 0;
  private unsubs: Array<() => void> = [];

  constructor(readonly ctx: TownContext) {}

  start(): void {
    this.root.name = 'town:animals';

    // Mother cat + 2 kittens curled near Bakery front wall
    const catBase = new THREE.Vector3(-15.5, walkH(-15.5, -39.2), -39.2);
    const mom = makeCat('#4f4640', 1.0);
    mom.position.copy(catBase);
    mom.rotation.y = 0.4;
    const k1 = makeCat('#d49a62', 0.62);
    k1.position.set(catBase.x + 0.52, catBase.y, catBase.z + 0.28);
    k1.rotation.y = 1.1;
    const k2 = makeCat('#e8e2d5', 0.58);
    k2.position.set(catBase.x + 0.25, catBase.y, catBase.z - 0.35);
    k2.rotation.y = -0.6;
    this.root.add(mom, k1, k2);

    this.unsubs.push(this.ctx.addInteractable({
      pos: catBase,
      radius: 2.8,
      label: 'pet the cats',
      act: () => {
        this.ctx.sound.osc(440, 0.14, 0.02, 'triangle', 0, 520);
        this.ctx.ui.say('Tobi', 'Warm fur. The kittens barely open an eye.', 3.5);
      },
    }));

    // Friendly stray dog trotting along High Street
    this.dog = makeDog();
    this.dog.group.position.set(-28, walkH(-28, 3.8), 3.8);
    this.root.add(this.dog.group);
    this.unsubs.push(this.ctx.addInteractable({
      pos: this.dog.group.position,
      radius: 2.8,
      label: 'greet the stray dog',
      act: () => {
        this.ctx.sound.osc(320, 0.12, 0.025, 'sine', 0, 480);
        this.ctx.ui.say('Tobi', 'Good boy. Still sniffing around the bakery scraps.', 3.5);
      },
    }));

    // 6 coastal gulls gliding in slow arcs over the beach & pier
    for (let i = 0; i < 6; i++) {
      const bird = makeGull();
      this.root.add(bird.group);
      this.gulls.push({
        g: bird.group,
        wingL: bird.wingL,
        wingR: bird.wingR,
        cx: -112 + (i % 3) * 14,
        cz: -12 + Math.floor(i / 3) * 26,
        rad: 9 + (i % 3) * 4,
        alt: 9 + (i % 4) * 2.2,
        sp: 0.24 + (i % 3) * 0.07,
        ph: i * 1.15,
      });
    }

    // Subtle dark fish drifting beneath the river surface
    const fishMat = new THREE.MeshBasicMaterial({ color: '#334d54', transparent: true, opacity: 0.7 });
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.42), fishMat);
      const zBase = -26 + i * 12;
      m.position.set(riverX(zBase), WATER_Y - 0.14, zBase);
      this.root.add(m);
      this.fish.push({ m, zBase, phase: i * 1.4, sp: 0.55 + (i % 2) * 0.2 });
    }

    const draw = new Drawing('town:animals');
    this.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (!(obj.material instanceof THREE.MeshLambertMaterial)) return;
      obj.material = draw.mat('#' + obj.material.color.getHexString(), { side: obj.material.side, wash: 0.92 });
    });
    draw.setAmount(1);
    draw.radius.value = 1e6;
    draw.root.add(this.root);
    this.ctx.scene.add(draw.root);
  }

  update(dt: number): void {
    this.t += dt;

    // Gentle dog patrol along High Street sidewalk
    if (this.dog) {
      this.dogT += dt * 0.18;
      const x = -28 + Math.sin(this.dogT) * 18;
      const z = 3.8;
      this.dog.group.position.set(x, walkH(x, z), z);
      this.dog.group.rotation.y = Math.cos(this.dogT) >= 0 ? 0 : Math.PI;
      this.dog.tail.rotation.x = Math.sin(this.t * 9) * 0.35;
    }

    // Coastal gulls
    for (const b of this.gulls) {
      const a = this.t * b.sp + b.ph;
      const x = b.cx + Math.cos(a) * b.rad;
      const z = b.cz + Math.sin(a) * b.rad * 0.75;
      b.g.position.set(x, b.alt + Math.sin(this.t * 1.3 + b.ph) * 0.65, z);
      b.g.rotation.y = -a;
      const flap = Math.sin(this.t * 4.5 + b.ph) * 0.32;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // River fish
    for (const f of this.fish) {
      const z = f.zBase + Math.sin(this.t * f.sp + f.phase) * 3.8;
      const x = riverX(z) + Math.cos(this.t * 0.4 + f.phase) * 0.75;
      f.m.position.set(x, WATER_Y - 0.14, z);
      f.m.rotation.y = Math.cos(this.t * f.sp + f.phase) >= 0 ? 0 : Math.PI;
    }
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    const container = this.root.parent ?? this.root;
    this.ctx.scene.remove(container);
  }
}
