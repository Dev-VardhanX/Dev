export const timerStyles = ['Circle', 'Hourglass', 'Three Box', 'Concentric Rings', 'Flip Clock', 'Liquid Fill', 'Dot Grid'] as const;
export type Style = typeof timerStyles[number];
export const watchStyles: Style[] = ['Circle', 'Concentric Rings', 'Three Box', 'Flip Clock'];
export const pad = (n: number) => String(n).padStart(2, '0');
export function digits(ms: number, watch = false, full = false) {
  const seconds = watch ? Math.floor(ms / 1000) : Math.ceil(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const short = pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60);
  if (!watch || full) return pad(hours) + ':' + short;
  return hours ? hours + ':' + short : short;
}
export const cents = (ms: number) => '.' + pad(Math.floor(ms / 10) % 100);

export class Clock {
  started: number | null = null;
  elapsed = 0;
  laps: { total: number; split: number }[] = [];

  read(now: number) {
    return Math.floor(this.elapsed + (this.started === null ? 0 : Math.max(0, now - this.started)));
  }
  toggle(now: number) {
    if (this.started === null) this.started = now;
    else {
      this.elapsed = this.read(now);
      this.started = null;
    }
  }
  lap(now: number) {
    const total = this.read(now);
    const split = total - (this.laps[0]?.total ?? 0);
    if (split <= 0 || this.laps.length >= 99) return;
    this.laps.unshift({ total, split });
  }
  reset() {
    this.started = null;
    this.elapsed = 0;
    this.laps = [];
  }
}

export function fractions(ms: number, total: number, watch: boolean) {
  const fraction = (unit: number) => watch ? ms % unit / unit : ms > 0 ? ((ms - 1) % unit + 1) / unit : 0;
  const hours = Math.floor(total / 3600000);
  return [
    watch ? fraction(43200000) : hours ? Math.min(1, ms / (hours * 3600000)) : 0,
    fraction(3600000), fraction(60000),
  ];
}
