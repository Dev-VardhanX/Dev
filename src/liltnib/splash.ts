// Animated vector ink intro derived directly from LiltNib's res/drawable/ink_intro.xml.
// Android uses a system splash pre-draw hold while drafts load; this portfolio animates
// the app's exact ink ribbon & sparkle vector artwork before revealing the studio.

export const LILTNIB_INTRO_MS = 1850;

const RAINBOW = ['#FF463C', '#FFBE13', '#69BC20', '#008EED', '#FF7613', '#9742EB', '#54B927'];

export function playLiltNibSplash(
  host: HTMLElement,
  reduced: boolean,
  done: () => void
): () => void {
  const wrap = document.createElement('div');
  wrap.className = 'liltnib-splash';
  wrap.setAttribute('aria-hidden', 'true');

  const lettersHtml = [...'LiltNib']
    .map((ch, i) => `<span style="color:${RAINBOW[i]};--i:${i}">${ch}</span>`)
    .join('');

  wrap.innerHTML = `
    <div class="ln-splash-inner">
      <svg class="ln-splash-svg" viewBox="0 0 240 114" width="248" height="118">
        <path class="ln-stroke s1" fill="none" stroke="#FF805D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M16 74 C48 93 71 22 47 38 C27 52 58 103 94 61"/>
        <path class="ln-stroke s2" fill="none" stroke="#805AF6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M73 74 C97 83 147 2 117 13 C89 22 74 113 123 93 C143 85 163 46 171 52 C180 59 144 88 168 84 Q182 82 205 49"/>
        <path class="ln-stroke s3" fill="none" stroke="#13B99F" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M134 66 C152 33 159 38 158 48 Q157 59 147 70"/>
        <path class="ln-stroke s4" fill="none" stroke="#FF805D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M205 50V23Q214 32 223 30"/>
        <path class="ln-pop p1" fill="#FF805D" d="M207 49 C207 61 185 64 187 54 C188 47 200 44 207 46Z"/>
        <path class="ln-pop p2" fill="#FFBC38" d="M81 15Q82 29 95 30Q82 31 81 45Q80 31 67 30Q80 29 81 15 M207 70Q208 81 218 82Q208 83 207 94Q206 83 196 82Q206 81 207 70"/>
        <path class="ln-pop p3" fill="none" stroke="#13B99F" stroke-width="5" stroke-linecap="round" d="M25 46l0 0 M140 19l0 0 M68 96l0 0"/>
        <path class="ln-pop p4" fill="none" stroke="#805AF6" stroke-width="3" stroke-linecap="round" d="M31 27l5 4 M42 19l2 6 M182 97l6 4 M175 101l2 6"/>
      </svg>
      <div class="ln-splash-word">${lettersHtml}</div>
      <div class="ln-splash-sub">DRAW YOUR SOUND</div>
    </div>
  `;
  host.append(wrap);

  const strokes = Array.from(wrap.querySelectorAll<SVGPathElement>('.ln-stroke'));
  const pops = Array.from(wrap.querySelectorAll<SVGPathElement>('.ln-pop'));
  const letters = Array.from(wrap.querySelectorAll<HTMLElement>('.ln-splash-word span'));

  strokes.forEach((p) => {
    const len = p.getTotalLength();
    p.style.strokeDasharray = `${len}`;
    p.style.strokeDashoffset = reduced ? '0' : `${len}`;
  });
  if (reduced) {
    pops.forEach((p) => { p.style.opacity = '1'; });
    letters.forEach((l) => { l.style.opacity = '1'; l.style.transform = 'none'; });
    const t = window.setTimeout(() => { wrap.remove(); done(); }, 220);
    return () => { clearTimeout(t); wrap.remove(); };
  }

  let start: number | undefined;
  let raf = 0;
  let stopped = false;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

  const tick = (now: number) => {
    if (stopped) return;
    start ??= now;
    const ms = now - start;
    strokes.forEach((p, i) => {
      const len = p.getTotalLength();
      const t = easeOut((ms - i * 160) / 680);
      p.style.strokeDashoffset = `${len * (1 - t)}`;
    });
    pops.forEach((p, i) => {
      const t = easeOut((ms - (520 + i * 90)) / 360);
      p.style.opacity = `${t}`;
      p.style.transformOrigin = 'center';
      p.style.transform = `scale(${0.4 + 0.6 * t})`;
    });
    letters.forEach((l, i) => {
      const raw = clamp((ms - (680 + i * 55)) / 380);
      const u = raw - 1;
      const pop = 1 + u * u * (2.6 * u + 1.6);
      l.style.opacity = `${clamp(raw * 2)}`;
      l.style.transform = `translateY(${(1 - pop) * 20}px) scale(${0.75 + 0.25 * pop})`;
    });
    if (ms < LILTNIB_INTRO_MS) {
      raf = requestAnimationFrame(tick);
    } else {
      cleanup();
      done();
    }
  };

  const cleanup = () => {
    stopped = true;
    cancelAnimationFrame(raf);
    wrap.remove();
  };
  raf = requestAnimationFrame(tick);
  return cleanup;
}
