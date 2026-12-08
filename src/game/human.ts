/* ─────────────────────────────────────────────────────────────────────────────
 * STAND-IN — NOT THE REAL MARGINALIA ENGINE FILE.
 * Implements the documented `Human` API with a simple jointed figure.
 * This stand-in rig faces +Z and has its feet at y = 0. Replace with the real
 * `human.ts` (see TOBI_FACING in town.ts if the real rig faces the other way).
 * ──────────────────────────────────────────────────────────────────────────── */
import * as THREE from 'three';
import { Drawing, type LineMode } from './sketch';

export interface HumanOpts {
  skin: string; hair: string; top: string; top2?: string; pants: string; shoes: string;
  coat?: string; hairStyle?: 'short' | 'bun' | 'swept'; scale?: number;
}

export class Human {
  root = new THREE.Group();
  b: Record<string, THREE.Object3D> = {};
  raiseT = 0; holdT = 0; reachT = 0; lookYaw = 0; lookPitch = 0; gestureT = 0; writeT = 0;
  onStep?: () => void;
  handR: THREE.Object3D; handL: THREE.Object3D; hip: THREE.Object3D;

  private phase = 0;
  private amp = 0;
  private idle = Math.random() * 10;
  private lastSin = 0;

  constructor(d: Drawing, o: HumanOpts) {
    const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, lines: LineMode = 'hull', px = 2.2) => {
      const m = new THREE.Mesh(geo, d.mat(color, { objSpace: true }));
      m.position.set(x, y, z);
      parent.add(m);
      d.add(m, { pen: 'props', lines, anchor: parent, hullPx: px });
      return m;
    };
    const joint = (parent: THREE.Object3D, name: string, x: number, y: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      this.b[name] = g;
      return g;
    };
    const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 3, 10);
    const ball = (r: number, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 12, 9); g.scale(sx, sy, sz); return g; };

    d.root.add(this.root);
    this.root.scale.setScalar(o.scale ?? 1);
    const body = o.coat ?? o.top;
    const sleeve = o.coat ?? o.top;

    this.hip = joint(this.root, 'hip', 0, 0.93, 0);
    part(this.hip, ball(0.15, 1.12, 0.8, 0.82), o.pants, 0, 0, 0);
    const spine = joint(this.hip, 'spine', 0, 0.05, 0);
    const torso = cap(0.15, 0.26); torso.scale(1.16, 1, 0.8);
    part(spine, torso, body, 0, 0.26, 0);
    if (o.coat) {
      const hem = new THREE.CylinderGeometry(0.17, 0.2, 0.3, 10, 1, true); hem.scale(1.1, 1, 0.82);
      part(spine, hem, o.coat, 0, 0.02, 0);
      part(spine, new THREE.BoxGeometry(0.1, 0.3, 0.02), o.top, 0, 0.32, 0.118, 'none');
    } else if (o.top2) {
      const band = new THREE.CylinderGeometry(0.176, 0.178, 0.06, 10, 1, true); band.scale(1.1, 1, 0.8);
      part(spine, band, o.top2, 0, 0.08, 0, 'none');
    }
    const neck = joint(spine, 'neck', 0, 0.5, 0);
    part(neck, new THREE.CylinderGeometry(0.045, 0.05, 0.1, 8), o.skin, 0, 0.03, 0, 'none');
    const head = joint(neck, 'head', 0, 0.07, 0);
    part(head, ball(0.118, 0.95, 1.08, 1), o.skin, 0, 0.115, 0);
    const hair = new THREE.SphereGeometry(0.127, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hair.rotateX(-0.32);
    part(head, hair, o.hair, 0, 0.125, -0.004);
    if (o.hairStyle === 'bun') part(head, ball(0.055), o.hair, 0, 0.215, -0.085);
    if (o.hairStyle === 'swept') part(head, ball(0.07, 1.5, 0.5, 0.9), o.hair, 0.02, 0.215, 0.05);
    for (const sx of [-1, 1]) part(head, ball(0.013), '#1d1a18', sx * 0.042, 0.125, 0.106, 'none');

    const limbs = (sx: number, sfx: string) => {
      const arm = joint(spine, 'arm' + sfx, sx * 0.2, 0.43, 0);
      part(arm, cap(0.05, 0.2), sleeve, 0, -0.14, 0);
      const elbow = joint(arm, 'elbow' + sfx, 0, -0.28, 0);
      part(elbow, cap(0.043, 0.18), o.coat ? o.coat : o.top2 ?? o.skin, 0, -0.12, 0);
      const hand = joint(elbow, 'hand' + sfx, 0, -0.26, 0);
      part(hand, ball(0.046, 0.9, 1.1, 1), o.skin, 0, -0.01, 0);
      const leg = joint(this.hip, 'leg' + sfx, sx * 0.085, -0.03, 0);
      part(leg, cap(0.072, 0.3), o.pants, 0, -0.21, 0);
      const knee = joint(leg, 'knee' + sfx, 0, -0.43, 0);
      part(knee, cap(0.058, 0.28), o.pants, 0, -0.2, 0);
      const foot = joint(knee, 'foot' + sfx, 0, -0.42, 0);
      part(foot, ball(0.06, 1, 0.75, 2.0), o.shoes, 0, -0.01, 0.05);
      return hand;
    };
    this.handL = limbs(1, 'L');
    this.handR = limbs(-1, 'R');
  }

  update(dt: number, speed: number): void {
    const b = this.b;
    const target = Math.min(1.35, speed / 3.4);
    this.amp += (target - this.amp) * Math.min(1, dt * 9);
    this.idle += dt;
    if (speed > 0.15) this.phase += dt * (3.2 + speed * 1.75);
    const a = this.amp, s = Math.sin(this.phase), c = Math.cos(this.phase);
    if (a > 0.2 && s * this.lastSin < 0) this.onStep?.();
    this.lastSin = s;

    const breathe = Math.sin(this.idle * 1.6) * 0.008;
    this.hip.position.y = 0.93 + Math.abs(c) * 0.035 * a - 0.02 * a;
    this.hip.rotation.y = s * 0.09 * a;
    b.spine.rotation.x = 0.05 * a + breathe;
    b.spine.rotation.y = -s * 0.14 * a;
    b.legL.rotation.x = s * 0.62 * a; b.legR.rotation.x = -s * 0.62 * a;
    b.kneeL.rotation.x = Math.max(0, Math.sin(this.phase - 1.3)) * 1.05 * a;
    b.kneeR.rotation.x = Math.max(0, Math.sin(this.phase - 1.3 + Math.PI)) * 1.05 * a;
    b.footL.rotation.x = -b.legL.rotation.x * 0.4; b.footR.rotation.x = -b.legR.rotation.x * 0.4;

    const hold = this.holdT, raise = this.raiseT, reach = this.reachT, write = this.writeT, gest = this.gestureT;
    b.armL.rotation.set(-s * 0.5 * a - hold * 0.75, 0, 0.07 + breathe);
    b.armR.rotation.set(s * 0.5 * a - hold * 0.75 - raise * 1.35 - reach * 1.4 - write * 0.7 - gest * (0.7 + 0.2 * Math.sin(this.idle * 5)), 0, -0.07 - breathe);
    b.elbowL.rotation.x = -(0.12 + 0.45 * a + hold * 0.9);
    b.elbowR.rotation.x = -(0.12 + 0.45 * a + hold * 0.9 + write * 1.0 + gest * 0.8 + raise * 0.3);
    b.head.rotation.set(this.lookPitch - 0.03 * a, this.lookYaw + s * 0.05 * a, 0);
  }
}
