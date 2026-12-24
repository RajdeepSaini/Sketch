/* Stage 4 — Thimble & Thread Convenience Counter
 * Interactive town touchpoint at the corner shop doorway: pick up a warm can
 * or a spare battery cell (ties playfully into "come empty-handed" warning!). */
import * as THREE from 'three';
import type { TownContext, TownSystem } from './town';

export class ShopSystem implements TownSystem {
  private bought = false;
  private unsubs: Array<() => void> = [];

  constructor(readonly ctx: TownContext) {}

  start(): void {
    // Thimble & Thread front door at (-36, 12.5) facing -Z -> front step near (-32.8, 7.6)
    this.unsubs.push(this.ctx.addInteractable({
      pos: new THREE.Vector3(-32.8, 1.0, 7.2),
      radius: 3.2,
      label: 'check Thimble & Thread counter',
      act: () => {
        this.ctx.sound.click();
        if (!this.bought) {
          this.bought = true;
          this.ctx.collected.push('spare batteries');
          this.ctx.ui.setHolding('spare batteries');
          this.ctx.ui.say('Shopkeeper', 'Two AA cells — last ones in the drawer. Mind the dark road up past the pines.', 4.5);
        } else {
          this.ctx.ui.say('Shopkeeper', 'Still here, Tobi? Doors lock at dusk.', 3.5);
        }
      },
    }));
  }

  update(_dt: number): void {
    /* Interaction-driven */
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
  }
}
