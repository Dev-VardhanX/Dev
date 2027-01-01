// Short browser alarm signals. No system volume, notifications or background permissions.
export const signals = ['Default', 'Blast', 'Flow', 'Piece', 'Who', 'Wind'];
export class Alarm {
  private context?: AudioContext;
  private signal?: OscillatorNode;
  private audio?: HTMLAudioElement;
  private url?: string;
  private fade?: number;
  private timeout?: number;
  custom = '';

  unlock() {
    if (!window.AudioContext) return;
    this.context ??= new AudioContext();
    void this.context.resume().catch(() => {});
  }
  choose(file: File) {
    this.stop();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(file);
    this.custom = file.name;
  }
  play(index: number, gradual: boolean, preview = false) {
    this.stop();
    if (index === signals.length && this.url) {
      const audio = this.audio = new Audio(this.url);
      audio.loop = true;
      audio.volume = gradual ? .05 : .45;
      if (gradual) this.fade = window.setInterval(() => {
        audio.volume = Math.min(.45, audio.volume + .01);
      }, 250);
      void audio.play().catch(() => {
        if (this.audio === audio) this.play(0, gradual, preview);
      });
    } else if (this.context) {
      const ctx = this.context;
      const osc = this.signal = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = index === 1 ? 'triangle' : 'sine';
      osc.frequency.value = [880, 640, 528, 1046, 440, 760][index] ?? 880;
      osc.connect(gain).connect(ctx.destination);
      const now = ctx.currentTime;
      gain.gain.value = 0;
      for (let i = 0; i < 30; i++) {
        const t = now + i;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(gradual ? Math.min(.08, .008 * (1 + i)) : .08, t + .03);
        gain.gain.exponentialRampToValueAtTime(.0001, t + .55);
      }
      osc.start();
    }
    this.timeout = window.setTimeout(() => this.stop(), preview ? 2000 : 30000);
  }
  stop() {
    clearTimeout(this.timeout);
    clearInterval(this.fade);
    this.audio?.pause();
    this.audio = undefined;
    this.signal?.stop();
    this.signal = undefined;
  }
  dispose() {
    this.stop();
    if (this.url) URL.revokeObjectURL(this.url);
    void this.context?.close();
  }
}
