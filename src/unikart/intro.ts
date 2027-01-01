/**
 * UniKart has no separate splash screen composable in Android — MainActivity.kt
 * routes straight into Login or Home. This brief storefront brand intro uses
 * UniKart's actual mark (`mark.webp`) and awning colors (#0D0D2B + #6650A4 + #C19DE7)
 * before opening the interactive campus marketplace.
 */
export function playUniKartIntro(
  host: HTMLElement,
  reduced: boolean,
  onDone: () => void
): () => void {
  host.querySelector('.unikart-intro')?.remove();

  if (reduced) {
    const t = window.setTimeout(onDone, 0);
    return () => window.clearTimeout(t);
  }

  const el = document.createElement('div');
  el.className = 'unikart-intro';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <div class="uk-intro-awning"></div>
    <div class="uk-intro-stage">
      <div class="uk-intro-mark-wrap">
        <img src="/projects/unikart/mark.webp" alt="" width="136" height="118" />
      </div>
      <p class="uk-intro-title">UNIKART</p>
      <p class="uk-intro-sub">BUY • SELL • RENT • EXCHANGE</p>
    </div>
  `;
  host.append(el);

  const awning = el.querySelector<HTMLElement>('.uk-intro-awning')!;
  const mark = el.querySelector<HTMLElement>('.uk-intro-mark-wrap')!;
  const title = el.querySelector<HTMLElement>('.uk-intro-title')!;
  const sub = el.querySelector<HTMLElement>('.uk-intro-sub')!;

  const anims: Animation[] = [
    awning.animate(
      [
        { transform: 'translateY(-100%)' },
        { transform: 'translateY(0%)' },
      ],
      { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    ),
    mark.animate(
      [
        { opacity: 0, transform: 'translateY(26px) scale(0.88)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ],
      { duration: 420, delay: 80, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    ),
    title.animate(
      [
        { opacity: 0, letterSpacing: '0.28em' },
        { opacity: 1, letterSpacing: '0.14em' },
      ],
      { duration: 380, delay: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    ),
    sub.animate(
      [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 320, delay: 320, easing: 'ease-out', fill: 'both' }
    ),
  ];

  let finished = false;
  let fade: Animation | undefined;
  const timer = window.setTimeout(() => {
    fade = el.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 240,
      easing: 'ease-out',
      fill: 'forwards',
    });
    fade.onfinish = () => {
      if (finished) return;
      finished = true;
      el.remove();
      onDone();
    };
  }, 1150);

  return () => {
    finished = true;
    window.clearTimeout(timer);
    fade?.cancel();
    for (const a of anims) a.cancel();
    el.remove();
  };
}
