/* Wren's Hollow — Analog Pocket Tuner Mechanic (Core Cosmic-Horror Loop)
 * Press F to raise/hide Granddad's old analog receiver (10.0 – 65.0 Hz).
 * Use Q / C (or click the dial +/-) to sweep frequencies and listen for real
 * locked carrier stations from Site 9 lore:
 *   • 12.4 Hz — Dr. Ada Okafor ("my station")
 *   • 33.9 Hz — Subject 7 / E. Hale ("7 minutes after cessation")
 *   • 58.2 Hz — Link Session 14 ("two stations, one frequency... come empty-handed")
 * Press G to set down / drop carried items before entering Site 9! */
import { G } from './sketch';
import type { TownContext, TownSystem } from './town';

interface Station {
  freq: number;
  id: string;
  label: string;
  who: string;
  line: string;
  warpPulse: number;
}

const STATIONS: Station[] = [
  {
    freq: 12.4,
    id: 'okafor',
    label: '12.4 Hz — Carrier A',
    who: 'ECHO · DR. A. OKAFOR',
    line: '“My baseline reads 12.4 Hz. Stable. Individual. Lewin calls it my station.”',
    warpPulse: 0.08,
  },
  {
    freq: 33.9,
    id: 'hale',
    label: '33.9 Hz — Subject 7',
    who: 'ECHO · HALE / MARSH',
    line: '“+04:20 — residual activity rising. Origin: none. …It turned toward us.”',
    warpPulse: 0.16,
  },
  {
    freq: 58.2,
    id: 'link14',
    label: '58.2 Hz — Link Session 14',
    who: 'ECHO · OKAFOR / MARSH',
    line: '“Don’t hold anything when you tune us. Come empty-handed. We want to see you.”',
    warpPulse: 0.28,
  },
];

export class TunerSystem implements TownSystem {
  private open = false;
  private freq = 10.0;
  private heard = new Set<string>();
  private warpFade = 0;
  private staticTick = 0;
  private panel: HTMLDivElement | null = null;
  private freqEl: HTMLDivElement | null = null;
  private meterEl: HTMLDivElement | null = null;
  private statusEl: HTMLDivElement | null = null;
  private sliderEl: HTMLInputElement | null = null;
  private keys = new Set<string>();
  private onDown: ((e: KeyboardEvent) => void) | null = null;
  private onUp: ((e: KeyboardEvent) => void) | null = null;

  constructor(readonly ctx: TownContext) {}

  start(): void {
    const p = document.createElement('div');
    p.style.cssText =
      'position:absolute;right:20px;bottom:62px;width:246px;padding:12px 14px;' +
      'background:rgba(244,237,220,0.92);border:1.5px solid #2b2620;color:#2b2620;' +
      'border-radius:4px 10px 4px 10px;box-shadow:0 6px 20px rgba(32,26,20,0.2);' +
      'display:none;pointer-events:auto;z-index:18;font-family:"Special Elite",monospace;';

    const title = document.createElement('div');
    title.style.cssText = 'font-size:11px;letter-spacing:0.12em;opacity:0.7;margin-bottom:4px;';
    title.textContent = 'SITE 9 · POCKET TUNER';

    const freqEl = document.createElement('div');
    freqEl.style.cssText = 'font:italic 26px "IM Fell English",serif;margin-bottom:6px;';
    freqEl.textContent = '10.0 Hz';

    const barBg = document.createElement('div');
    barBg.style.cssText = 'width:100%;height:7px;background:rgba(43,38,32,0.16);border-radius:3px;overflow:hidden;margin-bottom:8px;';
    const meterEl = document.createElement('div');
    meterEl.style.cssText = 'height:100%;width:0%;background:#a83e32;transition:width 0.1s;';
    barBg.appendChild(meterEl);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '10';
    slider.max = '65';
    slider.step = '0.1';
    slider.value = '10.0';
    slider.style.cssText = 'width:100%;accent-color:#5a4636;cursor:pointer;';
    slider.addEventListener('input', () => {
      this.freq = parseFloat(slider.value);
      this.checkStations();
    });

    const statusEl = document.createElement('div');
    statusEl.style.cssText = 'font:16px "Caveat",cursive;opacity:0.85;margin-top:6px;min-height:18px;';
    statusEl.textContent = 'Q / C or drag dial · F close';

    p.append(title, freqEl, barBg, slider, statusEl);
    this.ctx.ui.root.appendChild(p);
    this.panel = p;
    this.freqEl = freqEl;
    this.meterEl = meterEl;
    this.statusEl = statusEl;
    this.sliderEl = slider;

    this.onDown = (e: KeyboardEvent) => {
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'KeyF') {
        this.open = !this.open;
        p.style.display = this.open ? 'block' : 'none';
        this.ctx.sound.click();
        if (this.open) this.checkStations();
      }
      if (e.code === 'KeyG' && this.ctx.collected.length > 0) {
        const dropped = this.ctx.collected.pop();
        this.ctx.ui.setHolding(this.ctx.collected.length ? this.ctx.collected.join(', ') : null);
        this.ctx.sound.page();
        this.ctx.ui.say(
          'Tobi',
          this.ctx.collected.length === 0
            ? `Set down the ${dropped}. Empty-handed now.`
            : `Set down the ${dropped}.`,
          3.2,
        );
      }
    };
    this.onUp = (e: KeyboardEvent) => { this.keys.delete(e.code); };
    window.addEventListener('keydown', this.onDown);
    window.addEventListener('keyup', this.onUp);
  }

  private getSignal(): { strength: number; station: Station | null } {
    let best = 0;
    let bestSt: Station | null = null;
    for (const s of STATIONS) {
      const d = Math.abs(this.freq - s.freq);
      const st = Math.max(0, 1 - d / 2.2);
      if (st > best) { best = st; bestSt = st > 0.88 ? s : null; }
    }
    return { strength: best, station: bestSt };
  }

  private checkStations(): void {
    const { strength, station } = this.getSignal();
    if (this.freqEl) this.freqEl.textContent = `${this.freq.toFixed(1)} Hz`;
    if (this.sliderEl) this.sliderEl.value = this.freq.toFixed(1);
    if (this.meterEl) {
      this.meterEl.style.width = `${Math.round(strength * 100)}%`;
      this.meterEl.style.background = station ? '#3f7856' : strength > 0.4 ? '#c47c36' : '#a83e32';
    }
    if (this.statusEl) {
      this.statusEl.textContent = station ? `LOCKED: ${station.label}` : 'static · Q / C to sweep';
    }
    if (station && !this.heard.has(station.id)) {
      this.heard.add(station.id);
      this.warpFade = station.warpPulse;
      this.ctx.sound.osc(station.freq * 6, 0.7, 0.03, 'triangle', 0, station.freq * 4);
      this.ctx.ui.say(station.who, station.line, 6.2);
      if (!this.ctx.collected.includes(`echo ${station.freq}`)) {
        this.ctx.collected.push(`echo ${station.freq}`);
      }
    }
  }

  update(dt: number): void {
    if (this.warpFade > 0) {
      this.warpFade = Math.max(0, this.warpFade - dt * 0.25);
      G.uWarp.value = this.warpFade;
    }
    if (!this.open) return;

    const dir = (this.keys.has('KeyC') ? 1 : 0) - (this.keys.has('KeyQ') ? 1 : 0);
    if (dir !== 0) {
      this.freq = Math.min(65, Math.max(10, this.freq + dir * dt * 8.5));
      this.checkStations();
    }
    // Subtle radio static tick when sweeping near a station
    const { strength } = this.getSignal();
    this.staticTick -= dt;
    if (this.staticTick <= 0 && strength > 0.35 && strength < 0.88) {
      this.staticTick = 0.28 + Math.random() * 0.2;
      this.ctx.sound.osc(180 + strength * 420, 0.04, 0.008, 'sawtooth');
    }
  }

  dispose(): void {
    if (this.onDown) window.removeEventListener('keydown', this.onDown);
    if (this.onUp) window.removeEventListener('keyup', this.onUp);
    this.panel?.remove();
    this.panel = null;
    G.uWarp.value = 0;
  }
}
