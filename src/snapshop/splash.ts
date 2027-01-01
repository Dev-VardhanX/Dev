/**
 * Faithful recreation of SnapShop's SplashScreen.kt:
 * - Background: #ECEEF9 (BackgroundLight)
 * - Centered 130x130dp white clay squircle (36dp radius) with 100x100dp SnapShop logo
 * - 28dp spacer -> "SnapShop" (32sp ExtraBold, -0.5sp tracking, #1E1B4B)
 * - 8dp spacer -> "Find anything. Shop smarter." (15sp Medium, #64748B)
 * - 20dp spacer -> ClayBadge("SMART PRICE DISCOVERY", #EEF0FF bg, #4F46E5 text)
 * - Hold duration: exactly 1300ms (LaunchedEffect(Unit) { delay(1300L); onSplashFinished() })
 */
export function playSnapShopSplash(
  host: HTMLElement,
  reduced: boolean,
  onDone: () => void
): () => void {
  const existing = host.querySelector('.snapshop-splash');
  existing?.remove();

  if (reduced) {
    const t = window.setTimeout(onDone, 0);
    return () => window.clearTimeout(t);
  }

  const splash = document.createElement('div');
  splash.className = 'snapshop-splash';
  splash.setAttribute('aria-hidden', 'true');
  splash.innerHTML = `
    <div class="snapshop-splash-card">
      <img src="/projects/snapshop/logo.webp" alt="" width="100" height="100" />
    </div>
    <p class="snapshop-splash-title">SnapShop</p>
    <p class="snapshop-splash-tagline">Find anything. Shop smarter.</p>
    <span class="snapshop-splash-badge">SMART PRICE DISCOVERY</span>
  `;
  host.append(splash);

  const card = splash.querySelector<HTMLElement>('.snapshop-splash-card')!;
  const title = splash.querySelector<HTMLElement>('.snapshop-splash-title')!;
  const tag = splash.querySelector<HTMLElement>('.snapshop-splash-tagline')!;
  const badge = splash.querySelector<HTMLElement>('.snapshop-splash-badge')!;

  const anims: Animation[] = [
    card.animate(
      [
        { opacity: 0.7, transform: 'scale(0.92)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    ),
    title.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 280, delay: 90, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    ),
    tag.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 260, delay: 160, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    ),
    badge.animate(
      [
        { opacity: 0, transform: 'scale(0.94)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 260, delay: 230, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    ),
  ];

  let finished = false;
  let fadeAnim: Animation | undefined;

  // Match Android's 1300ms hold, then fade cleanly into HomeScreen
  const timer = window.setTimeout(() => {
    fadeAnim = splash.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 220,
      easing: 'ease-out',
      fill: 'forwards',
    });
    fadeAnim.onfinish = () => {
      if (finished) return;
      finished = true;
      splash.remove();
      onDone();
    };
  }, 1300);

  return () => {
    finished = true;
    window.clearTimeout(timer);
    fadeAnim?.cancel();
    for (const a of anims) a.cancel();
    splash.remove();
  };
}
