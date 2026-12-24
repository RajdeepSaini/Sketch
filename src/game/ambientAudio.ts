/* Wren's Hollow — Distance-Reactive Spatial Ambience
 * Synthesizes three gentle Web Audio beds purely in-browser (no MP3 assets):
 *   • Beach / Pier (x < -80): slow rolling filtered surf waves
 *   • River / Bridges (near riverX): soft babbling water shimmer
 *   • Cliffside / Site 9 (x > 92, y > 10): eerie low 12.4 Hz-inspired harmonic hum
 * Safely unlocks only after first user click/key gesture. */
import { riverX } from './townBuild';
import type { TownContext, TownSystem } from './town';

export class AmbientAudioSystem implements TownSystem {
  private ac: AudioContext | null = null;
  private seaGain: GainNode | null = null;
  private riverGain: GainNode | null = null;
  private humGain: GainNode | null = null;
  private lfoPhase = 0;
  private started = false;
  private unlockBound: (() => void) | null = null;

  constructor(readonly ctx: TownContext) {}

  start(): void {
    const unlock = () => {
      if (this.started) return;
      this.started = true;
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ac = new AC();
        this.ac = ac;

        // Shared 2-second pink-ish noise buffer for waves & river
        const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < data.length; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.95 * b2 + w * 0.048;
          data[i] = (b0 + b1 + b2 + w * 0.02) * 0.85;
        }

        // Beach surf bed (lowpass)
        const seaSrc = ac.createBufferSource();
        seaSrc.buffer = buf; seaSrc.loop = true;
        const seaFilter = ac.createBiquadFilter();
        seaFilter.type = 'lowpass'; seaFilter.frequency.value = 340;
        const seaGain = ac.createGain(); seaGain.gain.value = 0;
        seaSrc.connect(seaFilter).connect(seaGain).connect(ac.destination);
        seaSrc.start();
        this.seaGain = seaGain;

        // River bed (bandpass)
        const rivSrc = ac.createBufferSource();
        rivSrc.buffer = buf; rivSrc.loop = true;
        const rivFilter = ac.createBiquadFilter();
        rivFilter.type = 'bandpass'; rivFilter.frequency.value = 980; rivFilter.Q.value = 1.4;
        const rivGain = ac.createGain(); rivGain.gain.value = 0;
        rivSrc.connect(rivFilter).connect(rivGain).connect(ac.destination);
        rivSrc.start();
        this.riverGain = rivGain;

        // Eerie Site 9 harmonic hum (62 Hz + 74.4 Hz = 12.4 Hz binaural beat!)
        const o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.value = 62.0;
        const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = 74.4;
        const humGain = ac.createGain(); humGain.gain.value = 0;
        o1.connect(humGain); o2.connect(humGain); humGain.connect(ac.destination);
        o1.start(); o2.start();
        this.humGain = humGain;
      } catch { /* audio unavailable */ }
    };
    this.unlockBound = unlock;
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }

  update(dt: number): void {
    if (!this.ac || this.ac.state !== 'running') return;
    this.lfoPhase += dt * 0.6;
    const p = this.ctx.player.pos;
    const wave = 0.65 + 0.35 * Math.sin(this.lfoPhase);

    const seaProx = Math.max(0, Math.min(1, (-74 - p.x) / 28));
    const rivProx = Math.max(0, Math.min(1, 1 - Math.abs(p.x - riverX(p.z)) / 18));
    const humProx = p.y > 4 ? Math.max(0, Math.min(1, (p.x - 84) / 24)) : 0;

    const now = this.ac.currentTime;
    this.seaGain?.gain.setTargetAtTime(seaProx * wave * 0.14, now, 0.25);
    this.riverGain?.gain.setTargetAtTime(rivProx * 0.055, now, 0.25);
    this.humGain?.gain.setTargetAtTime(humProx * 0.032, now, 0.4);
  }

  dispose(): void {
    if (this.unlockBound) {
      window.removeEventListener('pointerdown', this.unlockBound);
      window.removeEventListener('keydown', this.unlockBound);
    }
    try { void this.ac?.close(); } catch { /* ignore */ }
    this.ac = null;
  }
}

