/**
 * Custom Connect 4 entrance intro:
 * Stylized 7-column neon board curtain where Red & Yellow discs drop and bounce
 * using the exact cubic-bezier acceleration and landing overshoot rhythm from style.css.
 */
export function playConnect4Intro(
  host: HTMLElement,
  reduced: boolean,
  onDone: () => void,
): () => void {
  if (reduced) {
    onDone();
    return () => {};
  }

  const overlay = document.createElement('div');
  overlay.className = 'c4-intro';
  overlay.setAttribute('aria-hidden', 'true');

  const discs = [
    { color: 'red', delay: 0 },
    { color: 'yellow', delay: 65 },
    { color: 'red', delay: 130 },
    { color: 'yellow', delay: 195 },
    { color: 'red', delay: 260 },
    { color: 'yellow', delay: 325 },
    { color: 'red', delay: 390 },
  ];

  overlay.innerHTML = `
    <div class="c4-intro-stage">
      <div class="c4-intro-wordmark">CONNECT <span class="c4-neon-red">4</span></div>
      <div class="c4-intro-rail">
        ${discs
          .map(
            (d, i) =>
              `<div class="c4-intro-slot"><span class="c4-intro-chip is-${d.color}" style="animation-delay:${d.delay}ms" data-i="${i}"></span></div>`,
          )
          .join('')}
      </div>
      <p class="c4-intro-sub">ENTERING NEON ARENA</p>
    </div>
  `;

  host.append(overlay);

  let finished = false;
  let timer = 0;
  let fadeAnim: Animation | undefined;

  const cleanup = () => {
    window.clearTimeout(timer);
    fadeAnim?.cancel();
    overlay.remove();
  };

  timer = window.setTimeout(() => {
    if (finished) return;
    finished = true;
    fadeAnim = overlay.animate(
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(1.04)' },
      ],
      { duration: 280, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
    );
    fadeAnim.onfinish = () => {
      cleanup();
      onDone();
    };
  }, 1300);

  return () => {
    finished = true;
    cleanup();
  };
}
