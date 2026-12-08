/* ─────────────────────────────────────────────────────────────────────────────
 * STAND-IN — NOT THE REAL MARGINALIA ENGINE FILE.
 * Implements the documented `Sound` API with a few WebAudio blips. The brief
 * did not say whether `Sound` is a singleton object or a class; this stand-in
 * exports a singleton, and town.ts accepts either shape. Replace with the real
 * `audio.ts`.
 * ──────────────────────────────────────────────────────────────────────────── */
interface BurstOpts { dur?: number; gain?: number; freq?: number; q?: number; type?: BiquadFilterType }

class SoundImpl {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  init(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.ctx = null; }
  }

  burst(o: BurstOpts = {}): void {
    if (!this.ctx || !this.master || !this.noise) return;
    const t = this.ctx.currentTime, dur = o.dur ?? 0.08;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loopStart = Math.random() * 0.5; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass'; f.frequency.value = o.freq ?? 800; f.Q.value = o.q ?? 1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(o.gain ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  osc(freq: number, dur: number, gain: number, type: OscillatorType = 'sine', when = 0, slideTo?: number): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), t + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  step(run?: boolean): void { this.burst({ dur: run ? 0.06 : 0.08, gain: run ? 0.16 : 0.1, freq: 240 + Math.random() * 160, q: 0.8, type: 'lowpass' }); }
  page(): void { this.burst({ dur: 0.22, gain: 0.08, freq: 3200, q: 0.6 }); }
  pickup(): void { this.osc(520, 0.09, 0.06, 'triangle', 0, 780); }
  putdown(): void { this.osc(420, 0.1, 0.06, 'triangle', 0, 260); }
  click(): void { this.burst({ dur: 0.03, gain: 0.14, freq: 2200, q: 2 }); }
  unlock(): void { this.click(); this.osc(660, 0.12, 0.05, 'triangle', 0.06, 880); }
  speak(dur: number, pitch = 1): void {
    const n = Math.max(1, Math.floor(dur * 7));
    for (let i = 0; i < n; i++) this.osc((150 + Math.random() * 70) * pitch, 0.07, 0.035, 'triangle', i * 0.13);
  }
  setScratch(_v: number): void { /* pencil-scratch bed lives in the real audio.ts */ }
  setRoom(_v: number): void { /* room tone lives in the real audio.ts */ }
  update(): void { /* nothing to tick in the stand-in */ }
}

export const Sound = new SoundImpl();
