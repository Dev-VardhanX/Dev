// Safe Web Audio API synthesizer modeled on LiltNib's audio/Synth.kt voices.
// Lazy-initializes on first user gesture and cleans up cleanly on dispose.

import { rowToFreq, type PenId, type ScaleId } from './music';

export class LiltSynth {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.25, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  play(pen: PenId, row: number, root: number, scale: ScaleId): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = rowToFreq(row, root, scale, pen === 'Bass');

    if (pen === 'Drums') {
      const slot = row % 3;
      if (slot === 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(43, now + 0.14);
        g.gain.setValueAtTime(0.26, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      } else if (this.noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const filt = ctx.createBiquadFilter();
        filt.type = slot === 1 ? 'bandpass' : 'highpass';
        filt.frequency.value = slot === 1 ? 1600 : 5200;
        const g = ctx.createGain();
        g.gain.setValueAtTime(slot === 1 ? 0.18 : 0.1, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (slot === 1 ? 0.14 : 0.06));
        src.connect(filt).connect(g).connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.18);
      }
      return;
    }

    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const g = ctx.createGain();
    const g2 = ctx.createGain();

    let dur = 0.42;
    let vol = 0.12;
    switch (pen) {
      case 'Piano':
        osc.type = 'triangle'; harm.type = 'sine'; harm.frequency.value = freq * 2.002;
        g2.gain.value = 0.3; dur = 0.52;
        break;
      case 'Guitar':
        osc.type = 'sawtooth'; harm.type = 'triangle'; harm.frequency.value = freq * 2;
        g2.gain.value = 0.18; vol = 0.08; dur = 0.4;
        break;
      case 'Marimba':
        osc.type = 'sine'; harm.type = 'sine'; harm.frequency.value = freq * 4.01;
        g2.gain.value = 0.22; dur = 0.24; vol = 0.16;
        break;
      case 'Kalimba':
        osc.type = 'sine'; harm.type = 'sine'; harm.frequency.value = freq * 2.98;
        g2.gain.value = 0.24; dur = 0.35; vol = 0.15;
        break;
      case 'Bells':
        osc.type = 'sine'; harm.type = 'sine'; harm.frequency.value = freq * 2.71;
        g2.gain.value = 0.38; dur = 0.55; vol = 0.11;
        break;
      case 'Flute':
        osc.type = 'sine'; harm.type = 'sine'; harm.frequency.value = freq * 2;
        g2.gain.value = 0.08; dur = 0.48; vol = 0.11;
        break;
      case 'Pad':
        osc.type = 'sine'; harm.type = 'triangle'; harm.frequency.value = freq * 1.004;
        g2.gain.value = 0.4; dur = 0.65; vol = 0.09;
        break;
      case 'Bass':
        osc.type = 'triangle'; harm.type = 'sine'; harm.frequency.value = freq * 2;
        g2.gain.value = 0.22; dur = 0.38; vol = 0.18;
        break;
    }
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + (pen === 'Pad' ? 0.08 : 0.01));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(g);
    harm.connect(g2).connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    harm.start(now);
    osc.stop(now + dur + 0.02);
    harm.stop(now + dur + 0.02);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.noiseBuf = null;
    }
  }
}
