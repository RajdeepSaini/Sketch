/* Stage 3 — Wren's Hollow Townspeople (10 named locals built on the Human rig).
 * Each NPC has a natural home spot, optional gentle patrol loop, day/dusk lines
 * that subtly shift toward Site 9 as time moves past dusk, and E-key interaction. */
import * as THREE from 'three';
import { Drawing } from './sketch';
import { Human, type HumanOpts } from './human';
import { walkH } from './townBuild';
import type { TownContext, TownSystem } from './town';

interface NpcSpec {
  id: string;
  name: string;
  home: [number, number];
  patrol?: Array<[number, number]>;
  speed?: number;
  facing: number;
  look: HumanOpts;
  dayLines: string[];
  duskLines: string[];
}

const NPCS: NpcSpec[] = [
  {
    id: 'granddad',
    name: 'Granddad',
    home: [69.5, 22.8],
    facing: -Math.PI / 2,
    look: { skin: '#8a5d41', hair: '#b8b2a8', top: '#6d7a69', pants: '#434952', shoes: '#4d3a2c', hairStyle: 'short', scale: 0.96 },
    dayLines: [
      'Morning, Tobi. Don’t forget to stretch your legs before the afternoon heat sets in.',
      'Used to walk the night shift up past the cliff pines, years ago. Boring job. Mostly locking a gate.',
      'One Tuesday they just bolted it shut and told us to stay off the ridge. Never said why.',
    ],
    duskLines: [
      'Getting late, kid. Stay away from the north ridge once the sun drops.',
      'Funny… I swear I can still hear the old generator humming up in the trees.',
    ],
  },
  {
    id: 'baker',
    name: 'Mina (Baker)',
    home: [-13.1, -38.4],
    facing: 0,
    look: { skin: '#e0b89c', hair: '#4a352a', top: '#fbf3e2', top2: '#678459', pants: '#5c534a', shoes: '#614635', hairStyle: 'bun' },
    dayLines: [
      'Melon pan just came out. Tell your grandmother I saved a warm loaf.',
      'The square well gets freezing cold after rain. Good place to cool your wrists.',
    ],
    duskLines: [
      'Lights are coming on early tonight. You feel that quiet right before dusk?',
      'A couple of researchers used to buy black coffee here before walking up the cliff road.',
    ],
  },
  {
    id: 'barista',
    name: 'Ren (Linnet Café)',
    home: [2.2, -37.2],
    facing: 0.25,
    look: { skin: '#d8b094', hair: '#2a2422', top: '#4e7188', pants: '#3b3c42', shoes: '#46382d', hairStyle: 'swept' },
    dayLines: [
      'Best seat in town is the patio table when the sea breeze reaches High Street.',
      'Our radio picks up static on the exact same dial mark every evening.',
    ],
    duskLines: [
      'If you’re walking past the vending machine on High Street, listen closely. It isn’t the fridge.',
      'Everyone remembers that cliff building being a weather station. Funny nobody remembers the weather reports.',
    ],
  },
  {
    id: 'postmaster',
    name: 'Mr. Sato',
    home: [18.8, -28.4],
    facing: -Math.PI / 2,
    look: { skin: '#cfa488', hair: '#69635d', top: '#a63e34', pants: '#3d414a', shoes: '#362e29', hairStyle: 'short', scale: 0.98 },
    dayLines: [
      'No new mail for your house today — just the old town circular.',
      'I keep meaning to fix that gable clock, though it always drifts back toward 3:12.',
    ],
    duskLines: [
      'Don’t pull the faded notice off the board. Government clerks hate it when we touch those.',
      'Letters addressed to "Wing C" stopped arriving twelve years ago.',
    ],
  },
  {
    id: 'librarian',
    name: 'Ms. Kurosawa',
    home: [-26.2, -23.5],
    facing: Math.PI / 2,
    look: { skin: '#e6c6ae', hair: '#3b3330', coat: '#635c6e', top: '#eee4d4', pants: '#453f47', shoes: '#3b312d', hairStyle: 'bun' },
    dayLines: [
      'Old maps of Wren’s Hollow used to draw a dotted road behind the pines. Newer ones cut it off.',
      'Stop by whenever you want something quiet to read.',
    ],
    duskLines: [
      'Dr. Okafor borrowed three notebooks on acoustics and never returned them.',
      'Curiosity keeps this library open — just know when to close the book, Tobi.',
    ],
  },
  {
    id: 'beach_keeper',
    name: 'Kenji',
    home: [-98.2, 2.2],
    facing: -Math.PI / 2,
    look: { skin: '#c48d68', hair: '#2e2621', top: '#5c8da0', pants: '#8f7d63', shoes: '#544234', hairStyle: 'short' },
    dayLines: [
      'Calm tide today. Pier lantern flickers right at golden hour.',
      'If you look up from the end of the pier, you can see almost the whole ridge line.',
    ],
    duskLines: [
      'Water went flat like glass five minutes ago. Happens whenever the fog sits over the pines.',
    ],
  },
  {
    id: 'stroller1',
    name: 'Haru',
    home: [-6, -15],
    patrol: [[-10, -14], [8, -14], [8, -28], [-10, -28]],
    speed: 1.15,
    facing: 0,
    look: { skin: '#e2bda2', hair: '#4a3a2f', top: '#d98a5f', pants: '#4a5568', shoes: '#5c4636', hairStyle: 'short', scale: 0.94 },
    dayLines: ['Walking off lunch around the square.'],
    duskLines: ['Streetlamps take a beat longer to wake up near the post office.'],
  },
  {
    id: 'stroller2',
    name: 'Aoi',
    home: [-24, 5],
    patrol: [[-48, 5], [20, 5], [20, -4.5], [-48, -4.5]],
    speed: 1.3,
    facing: Math.PI / 2,
    look: { skin: '#e5c4ac', hair: '#242024', coat: '#738574', top: '#f4ede0', pants: '#3e424c', shoes: '#4d3d33', hairStyle: 'bun' },
    dayLines: ['Catching the breeze down High Street.'],
    duskLines: ['Feels quieter than usual tonight.'],
  },
  {
    id: 'stroller3',
    name: 'Daiki',
    home: [44, 0],
    patrol: [[38, 0], [66, 0]],
    speed: 1.05,
    facing: Math.PI / 2,
    look: { skin: '#cc9c7c', hair: '#2f2722', top: '#c4a464', pants: '#4b5059', shoes: '#46372c', hairStyle: 'swept' },
    dayLines: ['River runs clear down from the east ridge.'],
    duskLines: ['Ever notice how cold the air gets right at the middle of the stone bridge?'],
  },
  {
    id: 'stroller4',
    name: 'Nora',
    home: [-88, -12],
    patrol: [[-88, -16], [-88, 12]],
    speed: 0.95,
    facing: Math.PI,
    look: { skin: '#deb69a', hair: '#5a4332', top: '#946d7a', pants: '#444a54', shoes: '#544036', hairStyle: 'bun', scale: 0.95 },
    dayLines: ['Nothing beats the salt air by the steps.'],
    duskLines: ['Always feels like someone is watching from up in the trees when the sun drops.'],
  },
];

interface LiveNpc {
  spec: NpcSpec;
  draw: Drawing;
  human: Human;
  pos: THREE.Vector3;
  facing: number;
  wp: number;
  lineIdx: number;
  unsub: () => void;
}

export class NpcSystem implements TownSystem {
  private npcs: LiveNpc[] = [];

  constructor(readonly ctx: TownContext) {}

  start(): void {
    for (const spec of NPCS) {
      const draw = new Drawing(`npc:${spec.id}`);
      const human = new Human(draw, spec.look);
      if (!human.root.parent) draw.root.add(human.root);
      draw.finalize();
      draw.setAmount(1);
      draw.radius.value = 1e5;

      const pos = new THREE.Vector3(spec.home[0], walkH(spec.home[0], spec.home[1]), spec.home[1]);
      human.root.position.copy(pos);
      human.root.rotation.y = spec.facing;
      this.ctx.scene.add(draw.root);

      const live: LiveNpc = {
        spec,
        draw,
        human,
        pos,
        facing: spec.facing,
        wp: 0,
        lineIdx: 0,
        unsub: () => {},
      };

      live.unsub = this.ctx.addInteractable({
        pos,
        radius: 3.1,
        label: `talk to ${spec.name}`,
        act: () => {
          const isDusk = this.ctx.timeOfDay() >= 0.72;
          const pool = isDusk && spec.duskLines.length ? spec.duskLines : spec.dayLines;
          const line = pool[live.lineIdx % pool.length];
          live.lineIdx++;
          this.ctx.sound.page();
          this.ctx.ui.say(spec.name, line, 5);
          this.ctx.notifyTalk?.(spec.id);
        },
      });

      this.npcs.push(live);
    }
  }

  update(dt: number): void {
    const playerPos = this.ctx.player.pos;
    for (const n of this.npcs) {
      const dist = Math.hypot(playerPos.x - n.pos.x, playerPos.z - n.pos.z);
      let moveSpeed = 0;

      if (dist < 3.4) {
        // Turn gently to face Tobi when nearby
        const targetYaw = Math.atan2(playerPos.x - n.pos.x, playerPos.z - n.pos.z);
        let d = targetYaw - n.facing;
        d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        n.facing += d * Math.min(1, dt * 6);
      } else if (n.spec.patrol && n.spec.patrol.length > 1) {
        const [tx, tz] = n.spec.patrol[n.wp];
        const dx = tx - n.pos.x;
        const dz = tz - n.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.45) {
          n.wp = (n.wp + 1) % n.spec.patrol.length;
        } else {
          const sp = n.spec.speed ?? 1.1;
          n.pos.x += (dx / d) * sp * dt;
          n.pos.z += (dz / d) * sp * dt;
          n.pos.y = walkH(n.pos.x, n.pos.z);
          const want = Math.atan2(dx, dz);
          let diff = want - n.facing;
          diff = ((diff + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
          n.facing += diff * Math.min(1, dt * 5);
          moveSpeed = sp;
        }
      }

      n.human.root.position.copy(n.pos);
      n.human.root.rotation.y = n.facing;
      n.draw.origin.value.copy(n.pos);
      n.human.update(dt, moveSpeed);
      n.draw.update(dt);
    }
  }

  dispose(): void {
    for (const n of this.npcs) {
      n.unsub();
      this.ctx.scene.remove(n.draw.root);
    }
    this.npcs = [];
  }
}
