// Exact recreation of PicEdit's SplashFrame.kt, SplashScreen.kt, and SplashWordmark.kt.
// Canonical timeline runs linearly from 0 to SPLASH_MS (3100ms).

export const SPLASH_MS = 3100;

export const SPLASH_BG = '#0A0A0A';
export const SPLASH_WORD_FILL = '#F2F2F2';
export const SPLASH_ACCENT = '#F45F3C';

// Outlined Bricolage Grotesque paths (64 units, optical size 64, -2% tracking, weight 700).
// The first 'i' is intentionally dotless so the coral aperture dot lands above its stem.
// Coordinates are relative to the center of the 390 x 844 reference canvas.
export const SPLASH_LETTER_PATHS: readonly string[] = [
  'M-88.62 25.269V17.884H-79.708Q-75.24 17.884 -73.011 16.102Q-70.781 14.321 -70.781 10.207Q-70.781 6.417 -72.833 4.527Q-74.886 2.636 -79.142 2.636H-88.62V-4.72H-78.664Q-74.854 -4.72 -71.684 -3.816Q-68.515 -2.912 -66.198 -1.061Q-63.882 0.79 -62.619 3.603Q-61.356 6.416 -61.356 10.268Q-61.356 15.187 -63.578 18.53Q-65.801 21.873 -70.091 23.571Q-74.381 25.269 -80.711 25.269ZM-95.161 37.52V-4.72H-85.934V37.52Z',
  'M-58.064 37.52V3.912H-48.847V37.52Z',
  'M-28.075 38.401Q-32.44 38.401 -35.651 37.09Q-38.861 35.778 -40.951 33.415Q-43.042 31.051 -44.065 27.902Q-45.088 24.753 -45.088 21.077Q-45.088 17.312 -44.057 14.062Q-43.025 10.812 -40.952 8.309Q-38.879 5.805 -35.72 4.415Q-32.561 3.024 -28.307 3.024Q-23.54 3.024 -20.397 4.74Q-17.254 6.457 -15.691 9.288Q-14.127 12.12 -14.146 15.575L-22.386 17.089Q-22.395 14.838 -23.173 13.322Q-23.951 11.805 -25.334 11.046Q-26.717 10.286 -28.567 10.286Q-30.242 10.286 -31.572 10.923Q-32.903 11.561 -33.84 12.864Q-34.777 14.167 -35.282 16.098Q-35.787 18.029 -35.787 20.661Q-35.787 24.157 -34.885 26.571Q-33.983 28.986 -32.236 30.226Q-30.489 31.466 -27.949 31.466Q-25.423 31.466 -23.992 30.354Q-22.561 29.243 -21.965 27.515Q-21.368 25.786 -21.431 23.975L-13.08 24.956Q-13.007 27.658 -13.848 30.093Q-14.689 32.528 -16.538 34.407Q-18.387 36.286 -21.248 37.344Q-24.11 38.401 -28.075 38.401Z',
  'M-9.785 37.52V-4.72H-0.537V37.52ZM-3.272 37.52V29.856H21.11V37.52ZM-3.272 19.667V12.73H18.058V19.667ZM-3.272 2.923V-4.72H21.049V2.923Z',
  'M37.155 38.401Q33.303 38.401 30.29 36.375Q27.276 34.348 25.549 30.363Q23.823 26.377 23.823 20.508Q23.823 14.984 25.373 11.083Q26.924 7.182 29.833 5.123Q32.743 3.065 36.787 3.065Q39.927 3.065 42.199 4.33Q44.47 5.595 45.93 8.154Q47.39 10.713 48.068 14.597H48.996Q48.63 12.342 48.302 10.242Q47.975 8.142 47.798 6.25Q47.621 4.358 47.621 2.789V-7.452H56.875L56.855 23.427L56.882 37.52H48.93L49.025 27.232H48.231Q47.503 30.962 46.032 33.447Q44.561 35.932 42.357 37.167Q40.152 38.401 37.155 38.401ZM40.23 30.925Q41.975 30.925 43.36 30.131Q44.744 29.337 45.695 27.958Q46.645 26.579 47.155 24.823Q47.664 23.068 47.664 21.156V20.413Q47.664 18.885 47.314 17.451Q46.963 16.017 46.318 14.793Q45.673 13.568 44.754 12.649Q43.834 11.73 42.671 11.22Q41.508 10.709 40.169 10.709Q37.97 10.709 36.43 12.046Q34.89 13.384 34.095 15.676Q33.299 17.969 33.299 20.888Q33.299 23.781 34.123 26.059Q34.947 28.338 36.504 29.631Q38.061 30.925 40.23 30.925Z',
  'M61.94 37.52V3.912H71.157V37.52ZM66.526 0.216Q63.835 0.216 62.414 -0.923Q60.994 -2.062 60.994 -4.221Q60.994 -6.429 62.419 -7.567Q63.844 -8.704 66.523 -8.704Q69.262 -8.704 70.683 -7.551Q72.105 -6.398 72.105 -4.216Q72.105 -2.096 70.681 -0.94Q69.257 0.216 66.526 0.216Z',
  'M88.931 38.27Q83.32 38.27 80.595 35.326Q77.871 32.383 77.871 26.176V11.182H73.642L73.703 4.711H75.357Q78.272 4.447 79.554 3.071Q80.837 1.695 81.131 -1.227L81.494 -3.631H86.875V3.912H95.068V11.416H86.875V25.543Q86.875 27.927 88.019 28.988Q89.164 30.048 91.133 30.048Q92.184 30.048 93.249 29.773Q94.315 29.498 95.161 28.961V37.305Q93.266 37.896 91.715 38.083Q90.165 38.27 88.931 38.27Z',
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function ease(t: number): number {
  const u = Math.min(t, 1 - t);
  const cubic = 4 * u * u * u;
  return t < 0.5 ? cubic : 1 - cubic;
}

function progress(ms: number, start: number, duration: number): number {
  return clamp01((ms - start) / duration);
}

function pulse(ms: number, start: number, duration: number): number {
  if (ms <= start || ms >= start + duration) return 0;
  return Math.sin(Math.PI * progress(ms, start, duration));
}

export interface SplashState {
  trace: number;
  morph: number;
  tick: number;
  squash: number;
  pop: number;
  dotRadius: number;
  dotX: number;
  dotY: number;
  dotRx: number;
  dotRy: number;
  bracketArm: number;
  bracketStroke: number;
  topLeftX: number;
  topLeftY: number;
  bottomRightX: number;
  bottomRightY: number;
}

export function letterOffset(index: number, ms: number): number {
  const remaining = 1 - progress(ms, 1500 + 60 * index, 750);
  return 76.8 * 1.15 * remaining * remaining * remaining;
}

export function sampleSplashFrame(ms: number): SplashState {
  const trace = ease(progress(ms, 100, 500));
  const morph = ease(progress(ms, 1250, 1100));
  const tick = pulse(ms, 2500, 500) * 6;
  const squash = pulse(ms, 2300, 350) * 0.2;
  const pt = progress(ms, 350, 500) - 1;
  const pop = Math.max(0, 1 + pt * pt * (2.7 * pt + 1.7));

  const dotRadius = lerp(94 * 0.385, 7.68, morph) * pop;
  const dotX = lerp(2 * 0.385, -53.46, morph);
  const dotY = lerp(-4 * 0.385, -13.37, morph);

  return {
    trace,
    morph,
    tick,
    squash,
    pop,
    dotRadius,
    dotX,
    dotY,
    dotRx: dotRadius * (1 + squash),
    dotRy: dotRadius * (1 - squash),
    bracketArm: lerp(124 * 0.385, 36, morph),
    bracketStroke: lerp(54 * 0.385, 14, morph),
    topLeftX: lerp(-167 * 0.385, -124, morph) + tick,
    topLeftY: lerp(-171 * 0.385, -36.5, morph) + tick,
    bottomRightX: lerp(171 * 0.385, 124, morph) - tick,
    bottomRightY: lerp(166 * 0.385, 67.52, morph) - tick,
  };
}

function traceCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  arm: number,
  trace: number
): void {
  ctx.moveTo(x, y + arm);
  ctx.lineTo(x, y + arm * Math.max(0, 1 - 2 * trace));
  if (trace > 0.5) {
    ctx.lineTo(x + arm * (2 * trace - 1), y);
  }
}

export function playPicEditSplash(
  host: HTMLElement,
  reduced: boolean,
  done: () => void
): () => void {
  const splash = document.createElement('div');
  splash.className = 'picedit-splash';
  splash.setAttribute('aria-hidden', 'true');

  const canvas = document.createElement('canvas');
  splash.append(canvas);
  host.append(splash);

  const ctx = canvas.getContext('2d')!;
  const letterPaths = SPLASH_LETTER_PATHS.map((d) => new Path2D(d));

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, splash.clientWidth || host.clientWidth || window.innerWidth);
    const h = Math.max(1, splash.clientHeight || host.clientHeight || window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  };
  resize();
  window.addEventListener('resize', resize);

  const draw = (ms: number) => {
    const w = canvas.width;
    const h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = SPLASH_BG;
    ctx.fillRect(0, 0, w, h);

    // Match SplashScreen.kt's `size.minDimension / 390f` scaling, capped gently on huge ultrawides
    // so the wordmark looks intentional rather than oversized on 1440px+ desktop monitors.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const minCss = Math.min(w / dpr, h / dpr);
    const unitScale = (Math.min(minCss, 480) / 390) * dpr;

    ctx.translate(w / 2, h / 2);
    ctx.scale(unitScale, unitScale);

    // Clipped letter rise (76.8-unit line box starting 22 units above center -> y in [-29.68, 54.8]).
    ctx.fillStyle = SPLASH_WORD_FILL;
    for (let i = 0; i < letterPaths.length; i++) {
      const rise = letterOffset(i, ms);
      if (rise < 76.8) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-195, -29.68, 390, 84.48);
        ctx.clip();
        ctx.translate(0, rise);
        ctx.fill(letterPaths[i]);
        ctx.restore();
      }
    }

    const f = sampleSplashFrame(ms);
    if (f.trace > 0) {
      ctx.beginPath();
      traceCorner(ctx, f.topLeftX, f.topLeftY, f.bracketArm, f.trace);
      traceCorner(ctx, f.bottomRightX, f.bottomRightY, -f.bracketArm, f.trace);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = f.bracketStroke;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    if (f.dotRadius > 0) {
      ctx.beginPath();
      ctx.ellipse(f.dotX, f.dotY, f.dotRx, f.dotRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = SPLASH_ACCENT;
      ctx.fill();
    }
  };

  let start: number | undefined;
  let raf = 0;
  let disposed = false;

  const totalDuration = reduced ? 240 : SPLASH_MS;
  const tick = (now: number) => {
    if (disposed) return;
    start ??= now;
    const p = clamp01((now - start) / totalDuration);
    const ms = reduced ? SPLASH_MS : p * SPLASH_MS;
    draw(ms);
    if (p < 1) {
      raf = requestAnimationFrame(tick);
    } else {
      cleanup();
      done();
    }
  };

  const cleanup = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    splash.remove();
  };

  raf = requestAnimationFrame(tick);
  return cleanup;
}
