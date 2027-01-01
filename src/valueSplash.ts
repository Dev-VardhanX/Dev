// VALUE uses a 200-unit dial in a 150dp square. All timeline inputs are
// canonical milliseconds, before the Android app's 1.5x playback multiplier.
const end = 2230;
export const duration = Math.round(end / 1.5);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const out = (x: number) => 1 - (1 - clamp(x)) ** 3;
function smooth(x: number) {
  const t = clamp(x);
  return t < .5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
}

export function ringAt(ms: number) {
  const width = 1.5 + 7.5 * smooth((ms - 1000) / 550);
  return { width, radius: 70 - width / 2, sweep: 360 * out(ms / 800) };
}

export function tickAt(i: number, ms: number) {
  const age = ms - 150 - i / 60 * 650;
  const collapse = smooth((ms - 950) / 450);
  const major = i % 5 === 0;
  return {
    inner: 79 - collapse * 9,
    outer: (major ? 91 : 86) - collapse * 21,
    width: major ? 2 : 1.2,
    alpha: clamp(age / 90) * (1 - .62 * clamp((age - 90) / 350)) * (1 - collapse),
  };
}

export function letterAt(i: number, ms: number) {
  return 1.1 * (1 - out((ms - 1250 - 70 * i) / 500));
}

function draw(ctx: CanvasRenderingContext2D, ms: number) {
  const scale = ctx.canvas.width / 200;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, 200, 200);
  ctx.translate(100, 100);
  ctx.strokeStyle = '#fff';
  ctx.save();
  for (let i = 0; i < 60; i++) {
    const tick = tickAt(i, ms);
    if (tick.alpha > .001) {
      ctx.beginPath();
      ctx.globalAlpha = tick.alpha;
      ctx.lineWidth = tick.width;
      ctx.moveTo(0, -tick.inner);
      ctx.lineTo(0, -tick.outer);
      ctx.stroke();
    }
    ctx.rotate(Math.PI / 30);
  }
  ctx.restore();
  const ring = ringAt(ms);
  ctx.beginPath();
  ctx.lineWidth = ring.width;
  ctx.arc(0, 0, ring.radius, -Math.PI / 2, (ring.sweep - 90) * Math.PI / 180);
  ctx.stroke();
}

export function playValueSplash(host: HTMLElement, reduced: boolean, done: () => void) {
  const splash = document.createElement('div');
  splash.className = 'value-splash';
  splash.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.round(150 * devicePixelRatio);
  const ctx = canvas.getContext('2d')!;
  const word = document.createElement('div');
  const letters = [...'VALUE'].map(char => {
    const mask = document.createElement('span');
    const letter = document.createElement('span');
    letter.textContent = char;
    letter.style.transform = 'translateY(110%)';
    mask.append(letter);
    word.append(mask);
    return letter;
  });
  splash.append(canvas, word);
  host.append(splash);
  let start: number | undefined;
  let frame: number;
  function render(now: number) {
    start ??= now;
    const progress = clamp((now - start) / (reduced ? 200 : duration));
    const ms = reduced ? end : progress * end;
    draw(ctx, ms);
    letters.forEach((letter, i) => {
      letter.style.transform = 'translateY(' + letterAt(i, ms) * 100 + '%)';
    });
    if (progress < 1) frame = requestAnimationFrame(render);
    else {
      splash.remove();
      done();
    }
  }
  frame = requestAnimationFrame(render);
  return () => {
    cancelAnimationFrame(frame);
    splash.remove();
  };
}
