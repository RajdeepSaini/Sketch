/* Stage 3 — Paper-style Dialogue Helper & Story Note Runner
 * Provides lightweight queued multi-line paper dialogue beats on top of UI.say()
 * so NPC conversations, Granddad's night-shift stories, and Site 9 echoes read
 * smoothly without interrupting camera/movement flow. */
import type { TownContext, TownSystem } from './town';

export interface DialogueLine {
  who: string;
  text: string;
  dur?: number;
}

export class DialogueSystem implements TownSystem {
  private queue: DialogueLine[] = [];
  private timer = 0;

  constructor(readonly ctx: TownContext) {}

  enqueue(lines: DialogueLine[]): void {
    if (!lines.length) return;
    this.queue.push(...lines);
    if (this.timer <= 0) this.advance();
  }

  private advance(): void {
    const next = this.queue.shift();
    if (!next) {
      this.timer = 0;
      return;
    }
    const dur = next.dur ?? Math.max(3.2, Math.min(6.5, next.text.length * 0.065));
    this.ctx.sound.page();
    this.ctx.ui.say(next.who, next.text, dur);
    this.timer = dur + 0.15;
  }

  update(dt: number): void {
    if (this.timer <= 0) return;
    this.timer -= dt;
    if (this.timer <= 0 && this.queue.length > 0) this.advance();
  }

  dispose(): void {
    this.queue = [];
    this.timer = 0;
  }
}
