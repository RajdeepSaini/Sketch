/* Stage 4 — Tobi's Curiosity Journal, Clue Trail & Tuning Receiver
 * Mirrors the locked story spine:
 *   1. Chat with Granddad outside Tobi's House (hears about Site 9 night shift)
 *   2. Check the Post Office notice board & 12.4 Hz vending machine
 *   3. Climb the north-east cliff road past the Shrine to Site 9 Gate
 *   4. Pressing E at the Site 9 Gate hands off cleanly to onEnterFacility()!
 * Also lets the player press T to toggle the paper-note Journal overlay. */
import * as THREE from 'three';
import type { TownContext, TownSystem } from './town';

export interface QuestCallbacks {
  onEnterFacility?: (collected: string[]) => void;
}

export class QuestSystem implements TownSystem {
  private stage = 0; // 0: start, 1: heard granddad, 2: checked town clues, 3: found gate
  private journalOpen = false;
  private journalEl: HTMLDivElement | null = null;
  private onKeyBound: ((e: KeyboardEvent) => void) | null = null;
  private unsubs: Array<() => void> = [];
  private clueFound = new Set<string>();
  private onEnterFacility?: (collected: string[]) => void;

  constructor(readonly ctx: TownContext, cb: QuestCallbacks = {}) {
    this.onEnterFacility = cb.onEnterFacility;
  }

  private getObjectives(): string[] {
    const out: string[] = [];
    if (this.stage === 0) out.push('Explore Wren’s Hollow & chat with Granddad (east edge)');
    if (this.stage >= 1) {
      out.push(this.clueFound.has('notice') ? '✓ Notice board read (Site 9 relocation)' : 'Check the Post Office notice board');
      out.push(this.clueFound.has('vending') ? '✓ Vending machine hum noted (12.4 Hz)' : 'Listen to the humming vending machine');
      out.push('Follow the north-east cliff road up to Site 9');
    }
    if (this.ctx.collected.length > 0) {
      out.push(`Carrying: ${this.ctx.collected.join(', ')}`);
    }
    return out;
  }

  private refreshNotes(): void {
    const notes = this.getObjectives();
    this.ctx.ui.setNotes(notes.map((n) => `· ${n}`));
    if (this.journalEl && this.journalOpen) {
      this.journalEl.innerHTML =
        `<div style="font:italic 26px 'IM Fell English',serif;margin-bottom:8px;">Tobi’s Notebook</div>` +
        notes.map((n) => `<div style="margin:6px 0;font:21px 'Caveat',cursive;">${n}</div>`).join('') +
        `<div style="margin-top:12px;font:12px 'Special Elite',monospace;opacity:.65;">J — close notebook &nbsp;•&nbsp; E — interact</div>`;
    }
  }

  start(): void {
    // Minimal paper-note journal toggled with J
    const el = document.createElement('div');
    el.style.cssText =
      'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);' +
      'width:min(420px,86vw);padding:20px 26px;background:rgba(244,237,220,0.95);' +
      'border:1.5px solid #2b2620;border-radius:4px 12px 5px 10px;color:#2b2620;' +
      'box-shadow:0 10px 30px rgba(32,26,20,0.22);display:none;pointer-events:none;z-index:20;';
    this.ctx.ui.root.appendChild(el);
    this.journalEl = el;

    this.onKeyBound = (e: KeyboardEvent) => {
      if (e.code === 'KeyJ') {
        this.journalOpen = !this.journalOpen;
        el.style.display = this.journalOpen ? 'block' : 'none';
        this.ctx.sound.page();
        this.refreshNotes();
      }
    };
    window.addEventListener('keydown', this.onKeyBound);

    // Advance curiosity trail seamlessly when chatting with Granddad (no duplicate prompt!)
    if (this.ctx.onTalk) {
      this.unsubs.push(this.ctx.onTalk((npcId) => {
        if (npcId === 'granddad' && this.stage === 0) {
          this.stage = 1;
          this.ctx.setTimeOfDay(0.68); // drift warmly toward golden hour as curiosity wakes
          this.refreshNotes();
        }
      }));
    }

    // Recording town clues when player visits Vending Machine / Notice Board
    this.unsubs.push(this.ctx.addInteractable({
      pos: new THREE.Vector3(-42.2, 1, 8.2),
      radius: 3.1,
      label: 'press your ear to the vending machine',
      act: () => {
        this.clueFound.add('vending');
        if (!this.ctx.collected.includes('12.4 Hz note')) {
          this.ctx.collected.push('12.4 Hz note');
          this.ctx.ui.setHolding('12.4 Hz note');
        }
        this.ctx.sound.osc(124, 0.9, 0.03, 'sine');
        this.ctx.ui.say('Tobi', 'It’s not a loose fan. That steady hum is coming up through the sidewalk… 12.4 Hz?', 5.2);
        if (this.stage === 0) this.stage = 1;
        this.refreshNotes();
      },
    }));

    this.unsubs.push(this.ctx.addInteractable({
      pos: new THREE.Vector3(19.5, 1, -26.8),
      radius: 3.4,
      label: 'slip out the faded Site 9 notice',
      act: () => {
        this.clueFound.add('notice');
        if (!this.ctx.collected.includes('relocation notice')) {
          this.ctx.collected.push('relocation notice');
          this.ctx.ui.setHolding('relocation notice');
        }
        this.ctx.sound.page();
        this.ctx.ui.say('Tobi', '"SITE 9 — WING C. All personnel relocated immediately." Clock stopped at 3:12.', 5.5);
        if (this.stage === 0) this.stage = 1;
        this.refreshNotes();
      },
    }));

    // Granddad's old pocket tuner tucked on the Cliff Shrine overlook bench!
    this.unsubs.push(this.ctx.addInteractable({
      pos: new THREE.Vector3(100.5, 12.6, 8),
      radius: 3.6,
      label: 'pick up the old pocket tuner',
      act: () => {
        if (!this.ctx.collected.includes('pocket tuner')) {
          this.ctx.collected.push('pocket tuner');
          this.ctx.ui.setHolding('pocket tuner');
          this.ctx.sound.osc(582, 0.5, 0.025, 'triangle', 0, 124);
          this.ctx.ui.say('Tobi', 'An old analog dial stamped "SITE 9". The needle twitches whenever I face north.', 5.5);
          this.ctx.setTimeOfDay(0.84); // dusk descends as the signal locks in
          this.refreshNotes();
        } else {
          this.ctx.ui.say('Tobi', 'Needle’s pinned hard toward the fenced gate in the pines.', 4);
        }
      },
    }));

    // Sneak into Site 9 hand-off
    this.unsubs.push(this.ctx.addInteractable({
      pos: new THREE.Vector3(103, 12.6, -32),
      radius: 4.5,
      label: 'slip through the bent fence (Site 9)',
      act: () => {
        this.stage = 3;
        this.ctx.sound.page();
        this.ctx.ui.note('Site 9 — Wing C', 4);
        if (this.onEnterFacility) {
          this.onEnterFacility([...this.ctx.collected]);
        } else {
          const empty = this.ctx.collected.length === 0;
          this.ctx.ui.say(
            'Tobi',
            empty
              ? 'Empty-handed, just like the unsigned note asked. Stepping inside the pines…'
              : `Carrying ${this.ctx.collected.join(', ')}. The hum grows louder behind the concrete walls…`,
            6,
          );
        }
        this.refreshNotes();
      },
    }));

    this.refreshNotes();
  }

  update(_dt: number): void {
    /* Event-driven quest progression */
  }

  dispose(): void {
    if (this.onKeyBound) window.removeEventListener('keydown', this.onKeyBound);
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.journalEl?.remove();
    this.journalEl = null;
  }
}
