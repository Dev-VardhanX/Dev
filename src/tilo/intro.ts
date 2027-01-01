// Exact Tilo geometric tile emblem animation (derived from trip_logo.xml).
// Note: Tilo's Android app has no separate custom splash screen — it opens directly into
// SetupGuideScreen (first launch) or ExploreLibrary. This quick 1250ms intro assembles the
// 4 launcher-icon tiles into the charcoal frame before revealing the interactive app.

export const TILO_INTRO_MS = 1250;

export const TILO_INTRO_BG = '#F6F5EF';
export const TILO_TILE_BG = '#191917';

export interface TileTransform {
  tx: number;
  ty: number;
  scale: number;
  rotate: number;
  opacity: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function easeOutBack(t: number): number {
  const c1 = 1.5;
  const c3 = c1 + 1;
  const u = clamp01(t) - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

const ORIGINS: ReadonlyArray<[number, number, number]> = [
  [-26, -24, -18], // coral notch circle (top-left)
  [26, -24, 16],   // acid-lime leaf (top-right)
  [-24, 24, 14],   // lavender arch (bottom-left)
  [24, 24, -14],   // cream D-ring (bottom-right)
];

export function sampleTilePose(index: number, ms: number): TileTransform {
  const [ox, oy, orot] = ORIGINS[index] ?? [0, 0, 0];
  const start = 80 + index * 95;
  const dur = 540;
  const raw = clamp01((ms - start) / dur);
  const eased = easeOutBack(raw);
  const rem = 1 - eased;
  return {
    tx: ox * rem,
    ty: oy * rem,
    scale: 0.42 + 0.58 * eased,
    rotate: orot * rem,
    opacity: clamp01(raw * 2.4),
  };
}

export function playTiloIntro(
  host: HTMLElement,
  reduced: boolean,
  done: () => void
): () => void {
  const overlay = document.createElement('div');
  overlay.className = 'tilo-intro';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <div class="tilo-intro-stage">
      <svg viewBox="0 0 108 108" width="116" height="116">
        <rect class="ti-bg" width="108" height="108" rx="26" fill="${TILO_TILE_BG}"/>
        <path class="ti-tile" fill="#FF623A" fill-rule="evenodd" d="M39 24A14 14 0 1 1 39 52A14 14 0 1 1 39 24Z M31 34L33 31L39 36L46 30L49 33L39 42Z"/>
        <path class="ti-tile" fill="#E0FA63" fill-rule="evenodd" d="M56 25H73Q83 25 83 35V52H66Q56 52 56 42Z"/>
        <path class="ti-tile" fill="#BEB6FE" fill-rule="evenodd" d="M25 83V70A13.5 13.5 0 0 1 52 70V83Z"/>
        <path class="ti-tile" fill="#FFF9EC" fill-rule="evenodd" d="M56 56H70A13.5 13.5 0 0 1 70 83H56Z M64 65H69A4.5 4.5 0 0 1 69 74H64Z"/>
      </svg>
      <div class="tilo-intro-word">Tilo</div>
      <div class="tilo-intro-sub">WIDGETS &amp; WALLPAPERS</div>
    </div>
  `;
  host.append(overlay);

  const tiles = Array.from(overlay.querySelectorAll<SVGPathElement>('.ti-tile'));
  const word = overlay.querySelector<HTMLElement>('.tilo-intro-word')!;
  const sub = overlay.querySelector<HTMLElement>('.tilo-intro-sub')!;
  tiles.forEach((t) => {
    t.style.transformOrigin = '54px 54px';
  });

  let start: number | undefined;
  let raf = 0;
  let stopped = false;
  const total = reduced ? 200 : TILO_INTRO_MS;

  const paint = (ms: number) => {
    tiles.forEach((tile, i) => {
      const p = sampleTilePose(i, ms);
      tile.style.opacity = String(p.opacity);
      tile.style.transform = `translate(${p.tx.toFixed(2)}px, ${p.ty.toFixed(2)}px) rotate(${p.rotate.toFixed(2)}deg) scale(${p.scale.toFixed(3)})`;
    });
    const textT = clamp01((ms - 440) / 360);
    const te = 1 - Math.pow(1 - textT, 3);
    word.style.opacity = String(textT);
    word.style.transform = `translateY(${((1 - te) * 14).toFixed(2)}px)`;
    const subT = clamp01((ms - 600) / 340);
    sub.style.opacity = String(subT);
  };

  const cleanup = () => {
    stopped = true;
    cancelAnimationFrame(raf);
    overlay.remove();
  };

  const tick = (now: number) => {
    if (stopped) return;
    start ??= now;
    const p = clamp01((now - start) / total);
    paint(reduced ? TILO_INTRO_MS : p * TILO_INTRO_MS);
    if (p < 1) {
      raf = requestAnimationFrame(tick);
    } else {
      cleanup();
      done();
    }
  };

  raf = requestAnimationFrame(tick);
  return cleanup;
}
