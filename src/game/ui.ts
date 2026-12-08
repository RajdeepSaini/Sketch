/* ─────────────────────────────────────────────────────────────────────────────
 * STAND-IN — NOT THE REAL MARGINALIA ENGINE FILE.
 * Implements the documented `UI` API as a plain DOM overlay. Replace with the
 * real `ui.ts`.
 * ──────────────────────────────────────────────────────────────────────────── */
export class UI {
  root: HTMLDivElement;
  private hint: HTMLDivElement;
  private notes: HTMLDivElement;
  private prompt: HTMLDivElement;
  private holding: HTMLDivElement;
  private subs: HTMLDivElement;
  private banner: HTMLDivElement;
  private skip: HTMLDivElement;
  private subTimer = 0;
  private noteTimer = 0;

  constructor(container: HTMLElement) {
    const mk = (css: string) => {
      const e = document.createElement('div');
      e.style.cssText = 'position:absolute;pointer-events:none;' + css;
      this.root.appendChild(e);
      return e;
    };
    this.root = document.createElement('div');
    this.root.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;color:#2b2620;user-select:none;';
    container.appendChild(this.root);
    const ink = 'text-shadow:0 0 6px rgba(244,237,220,.95),0 0 2px rgba(244,237,220,.95);';
    this.hint = mk(`left:14px;bottom:12px;font:14px/1.5 'Special Elite',monospace;max-width:70%;padding:4px 10px;background:rgba(244,237,220,.72);border-radius:3px 8px 4px 9px;`);
    this.notes = mk(`left:20px;top:16px;font:21px/1.25 'Caveat',cursive;max-width:42%;${ink}`);
    this.prompt = mk(`left:50%;top:58%;transform:translate(-50%,-50%);font:25px 'Caveat',cursive;padding:2px 14px;background:rgba(244,237,220,.86);border:1.5px solid #2b2620;border-radius:3px 9px 4px 10px;display:none;white-space:nowrap;`);
    this.holding = mk(`right:20px;bottom:16px;font:22px 'Caveat',cursive;display:none;${ink}`);
    this.subs = mk(`left:50%;bottom:12%;transform:translateX(-50%);width:min(760px,84%);text-align:center;font:27px/1.25 'Caveat',cursive;${ink}`);
    this.banner = mk(`left:50%;top:20%;transform:translateX(-50%);text-align:center;font:italic 44px/1.15 'IM Fell English',serif;opacity:0;transition:opacity .9s;white-space:nowrap;${ink}`);
    this.skip = mk(`right:22px;top:18px;font:14px 'Special Elite',monospace;opacity:.7;display:none;${ink}`);
    this.skip.textContent = 'Space — skip';
  }

  setHint(html: string): void { this.hint.innerHTML = html; }
  setNotes(lines: string[]): void { this.notes.innerHTML = lines.map((l) => `<div>${l}</div>`).join(''); }
  showPrompt(text: string | null, x?: number, y?: number): void {
    if (text === null) { this.prompt.style.display = 'none'; return; }
    this.prompt.textContent = text;
    this.prompt.style.display = 'block';
    this.prompt.style.left = x !== undefined ? `${x}px` : '50%';
    this.prompt.style.top = y !== undefined ? `${y}px` : '58%';
  }
  setHolding(name: string | null): void {
    this.holding.style.display = name ? 'block' : 'none';
    this.holding.textContent = name ? `carrying: ${name}` : '';
  }
  say(who: string, line: string, dur = 3.5): void {
    this.subs.innerHTML = (who ? `<span style="font:15px 'Special Elite',monospace;opacity:.7">${who}</span><br>` : '') + line;
    window.clearTimeout(this.subTimer);
    this.subTimer = window.setTimeout(() => this.clearSubs(), dur * 1000);
  }
  clearSubs(): void { this.subs.innerHTML = ''; }
  note(html: string, dur = 3): void {
    this.banner.innerHTML = html;
    this.banner.style.opacity = '1';
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => { this.banner.style.opacity = '0'; }, dur * 1000);
  }
  showSkip(on: boolean): void { this.skip.style.display = on ? 'block' : 'none'; }
}
