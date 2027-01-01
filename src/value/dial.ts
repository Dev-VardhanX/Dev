import { cents, digits, fractions, type Style } from './clock';

type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const white = '#fff';
const mono = '"Droid Sans Mono", monospace';
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function text(c: Pen, label: string, x: number, y: number, size: number, color = white, face = mono, spacing = 0) {
  c.font = size + 'px ' + face;
  c.letterSpacing = spacing + 'px';
  c.fillStyle = color;
  c.fillText(label, x, y);
}

function disk(c: Pen, x: number, y: number, radius: number, color = white) {
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.fillStyle = color;
  c.fill();
}

function arc(c: Pen, radius: number, width: number, progress: number, dot = false) {
  c.lineCap = 'round';
  c.lineWidth = width;
  for (const fraction of [1, progress]) {
    c.beginPath();
    c.strokeStyle = fraction === progress ? white : '#333';
    c.arc(0, 0, radius, -tau / 4, tau * (fraction - .25));
    c.stroke();
  }
  if (dot) disk(c, radius * Math.sin(tau * progress), -radius * Math.cos(tau * progress), width * 1.65);
}

// Sample the cubic bulb profile once. Invert cumulative cross-sectional
// area so the level falls faster as sand approaches the narrow neck.
const levels = [{ area: 0, y: 0 }];
for (let i = 1; i <= 240; i++) {
  const t = i / 240;
  const s = 1 - t;
  const width = .011 + .015 * 3 * s * s * t + .429 * t * t * (3 - 2 * t);
  const y = .15 * 3 * s * s * t + .65 * 3 * s * t * t + t ** 3;
  const prev = levels[i - 1];
  levels.push({ area: prev.area + width * (y - prev.y), y });
}
function sandLevel(fraction: number) {
  const target = fraction * levels[240].area;
  const i = levels.findIndex(row => row.area >= target);
  if (i <= 0) return 0;
  const a = levels[i - 1], b = levels[i];
  return a.y + (b.y - a.y) * (target - a.area) / (b.area - a.area);
}

function hourglass(c: Pen, left: number, elapsed: number, moving: boolean) {
  const glass = new Path2D('M-73 -134 H73 C73 -88 2.7 -22 1.1 -7 V7 C2.7 22 73 88 73 134 H-73 C-73 88 -2.7 22 -1.1 7 V-7 C-2.7 -22 -73 -88 -73 -134Z');
  c.save();
  c.clip(glass);
  const top = -7 - 127 * sandLevel(left);
  const bottom = 134 - 127 * sandLevel(1 - left);
  const amp = (134 - bottom) * .35 * (1 - (1 - left) ** 3);
  const peak = bottom - amp * .3;
  const edge = bottom + amp * .7;
  const dip = 3 * clamp((1 - left) / .08) * clamp(left / .15);
  c.fillStyle = white;
  c.beginPath();
  c.moveTo(-74, top);
  c.quadraticCurveTo(0, top + dip * 2, 74, top);
  c.lineTo(74, -7);
  c.lineTo(-74, -7);
  c.fill();
  c.beginPath();
  c.moveTo(-74, edge);
  c.quadraticCurveTo(0, 2 * peak - edge, 74, edge);
  c.lineTo(74, 135);
  c.lineTo(-74, 135);
  c.fill();
  for (let i = 0; i < 80; i++) {
    const x = (i * 73.81 % 144) - 72;
    const y = 7 + i * 43.39 % 127;
    if (-y >= top + dip) disk(c, x, -y, .8, '#0002');
    if (y >= edge) disk(c, x, y, .8, '#0002');
  }
  if (moving && left > 0) {
    c.fillStyle = white;
    c.fillRect(-.85, -8, 1.7, peak + 9);
    for (const phase of [0, 475]) disk(c, 0, -7 + (peak + 7) * ((elapsed + phase) % 950) / 950, 1.2);
  }
  c.restore();
  c.strokeStyle = '#333';
  c.lineWidth = 1.4;
  c.stroke(glass);
  c.fillStyle = white;
  for (const y of [-134, 134]) c.fillRect(-81, y - 1.2, 162, 2.4);
}

// Compose FastOutSlowIn, cubic-bezier(.4, 0, .2, 1).
function ease(time: number) {
  let low = 0, high = 1;
  for (let i = 0; i < 12; i++) {
    const t = (low + high) / 2;
    if (1.2 * t - 1.8 * t ** 2 + 1.6 * t ** 3 < time) low = t;
    else high = t;
  }
  return low * low * (3 - 2 * low);
}
function panels(c: Pen, ms: number, watch: boolean, flip: boolean, moving: boolean, total: number) {
  const current = digits(ms, watch, true);
  const previous = digits(Math.max(0, ms + (watch ? -1000 : 1000)), watch, true);
  const age = (watch ? ms : total - ms) % 1000;
  const progress = moving && (watch ? ms : total - ms) >= 1000 ? ease(clamp(age / (flip ? 280 : 260))) : 1;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 125;
    if (!flip) {
      c.fillStyle = '#0a0a0a';
      c.beginPath();
      c.roundRect(x - 54, -78, 108, 156, 14);
      c.fill();
      text(c, ['HRS','MIN','SEC'][i], x, -55, 12, '#aaa', 'Roboto', 1.5);
    }
    if (i < 2) text(c, ':', x + 62.5, flip ? 0 : 13, 27, '#888');
    for (let j = 0; j < 2; j++) {
      c.save();
      c.translate(x + (j - .5) * (flip ? 52 : 46), flip ? 0 : 13);
      const k = 3 * i + j;
      const p = current[k] === previous[k] ? 1 : progress;
      const w = flip ? 49 : 43;
      // Compose rotates the entire card, changing the glyph at the halfway point.
      if (flip && p < 1) c.scale(1, Math.abs(Math.cos(Math.PI * p)));
      c.beginPath();
      c.roundRect(-w / 2, -36, w, 72, 7);
      c.fillStyle = flip ? '#0f0f0f' : '#141414';
      c.fill();
      c.lineWidth = .5;
      c.strokeStyle = flip ? '#262626' : '#282828';
      c.stroke();
      c.clip();
      if (flip) {
        text(c, p < .5 ? previous[k] : current[k], 0, 1, 52);
        c.fillStyle = '#050505';
        c.fillRect(-25, -.5, 50, 1);
      } else {
        const offset = (watch ? -72 : 72) * p;
        c.globalAlpha = 1 - p;
        text(c, previous[k], 0, offset, 48);
        c.globalAlpha = p;
        text(c, current[k], 0, offset + (watch ? 72 : -72), 48);
      }
      c.restore();
    }
  }
  if (watch) text(c, cents(ms), 165, flip ? 58 : 98, 20, '#aaa');
}

export function drawDial(canvas: HTMLCanvasElement, style: Style, ms: number, total: number,
  watch: boolean, paused: boolean, reduced: boolean) {
  const c = canvas.getContext('2d')!;
  const scale = canvas.width / 380;
  c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  c.clearRect(-190, -300, 380, 600);
  if (canvas.height === 570) {
    const fit = style === 'Hourglass' || style === 'Dot Grid' ? .7 :
      style === 'Three Box' || style === 'Flip Clock' ? .96 : .76;
    c.scale(fit, fit);
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const moving = !paused && !reduced;
  const left = ms / total;
  const label = paused ? 'PAUSED' : watch ? 'STOPWATCH' : 'TOTAL ' + digits(total);
  const time = digits(ms, watch);
  const caption = (y: number) => text(c, label, 0, y, 13, paused ? white : '#606060', 'Roboto', 2);
  if (style === 'Three Box' || style === 'Flip Clock') {
    panels(c, ms, watch, style === 'Flip Clock', moving, total);
  } else if (style === 'Liquid Fill') {
    c.save();
    c.beginPath();
    c.roundRect(-155, -170, 310, 340, 32);
    c.strokeStyle = '#333';
    c.lineWidth = 1.5;
    c.stroke();
    c.clip();
    text(c, time, 0, 0, 47);
    c.beginPath();
    c.moveTo(-155, 170);
    const amplitude = moving && left > .02 && left < .98 ? 7 : 0;
    for (let x = 0; x <= 310; x += 2) {
      const phase = (x / (310 * .65) + (total - ms) / 2400) * tau;
      c.lineTo(x - 155, 170 - 340 * left + Math.sin(phase) * amplitude);
    }
    c.lineTo(155, 170);
    c.fillStyle = white;
    c.fill();
    c.clip();
    text(c, time, 0, 0, 47, '#000');
    c.restore();
  } else if (style === 'Hourglass' || style === 'Dot Grid') {
    c.save();
    c.translate(0, -51);
    if (style === 'Hourglass') hourglass(c, left, total - ms, moving);
    else for (let i = 0; i < 60; i++) {
      disk(c, (i % 10 - 4.5) * 35, (Math.floor(i / 10) - 2.5) * 38, 7.7, i < Math.ceil(left * 60) ? white : '#222');
    }
    c.restore();
    text(c, time, 0, 133, 44, white, mono, 2);
    caption(177);
  } else {
    const rings = style === 'Concentric Rings';
    if (rings) fractions(ms, total, watch).forEach((p, i) => arc(c, 176 - i * 20, 5.8, p));
    else arc(c, 166, 5, watch ? (ms % 60000) / 60000 : left, watch);
    const size = (rings ? 35 : 44) * (watch && ms >= 3600000 ? .82 : 1);
    text(c, time, watch ? -size * .4 : 0, -12, size, white, mono, 1);
    if (watch) text(c, cents(ms), (time.length * .3 + .06) * size, 1, size * .4, '#888');
    if (!rings || !watch || paused) caption(35);
  }
}
