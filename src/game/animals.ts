/* Stage 3 placeholder — mother cat + kittens, stray dog, birds, river fish.
 * NOT implemented in Stage 1. This file only reserves the slot in TownScene's
 * system list so later stages plug in without touching the scene loop. */
import type { TownContext, TownSystem } from './town';

export class AnimalSystem implements TownSystem {
  constructor(readonly ctx: TownContext) {}
  update(_dt: number): void { /* Stage 3 */ }
  dispose(): void { /* Stage 3 */ }
}
