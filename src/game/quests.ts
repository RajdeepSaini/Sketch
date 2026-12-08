/* Stage 4 placeholder — side quests, journal, inventory, tuning items.
 * NOT implemented in Stage 1. This file only reserves the slot in TownScene's
 * system list so later stages plug in without touching the scene loop. */
import type { TownContext, TownSystem } from './town';

export class QuestSystem implements TownSystem {
  constructor(readonly ctx: TownContext) {}
  update(_dt: number): void { /* Stage 4 */ }
  dispose(): void { /* Stage 4 */ }
}
