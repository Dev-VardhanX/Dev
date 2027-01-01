/**
 * Faithful recreation of PyazLens's Android SplashScreen.kt:
 * - Background: #4B1A4B
 * - Logo: 180dp rounded (40dp) pyazlenslogo.png
 * - Title: "Pyaz" (#FFFFFF) + "Lens" (#6CC24A), 44sp Bold
 * - Subtitle: "AI-powered Onion Quality" / "Assessment" (#D0B8CF, 15sp)
 * - Footer: "• • •" (#6CC24A, 25sp) + "INITIALIZING AI ENGINE" (#B58AB2, 10sp, 2sp tracking)
 * - Exact timing: LaunchedEffect(Unit) { delay(2500); onSplashFinished() }
 */
export const PYAZLENS_SPLASH_MS = 2500;

export function playPyazLensSplash(
  host: HTMLElement,
  reduced: boolean,
  onDone: () => void,
): () => void {
  const overlay = document.createElement('div');
  overlay.className = 'pyazlens-splash';
  overlay.setAttribute('aria-label', 'PyazLens splash screen');
  overlay.innerHTML = `
    <div class="pl-splash-inner">
      <div class="pl-splash-logo-wrap">
        <img src="/projects/pyazlens/logo.webp" alt="PyazLens logo" width="180" height="180">
        <span class="pl-splash-ring" aria-hidden="true"></span>
      </div>
      <div class="pl-splash-wordmark" aria-hidden="true">
        <span class="pl-w-pyaz">Pyaz</span><span class="pl-w-lens">Lens</span>
      </div>
      <p class="pl-splash-sub">AI-powered Onion Quality<br>Assessment</p>
      <div class="pl-splash-footer">
        <div class="pl-splash-dots" aria-hidden="true">
          <span>•</span><span>•</span><span>•</span>
        </div>
        <span class="pl-splash-init">INITIALIZING AI ENGINE</span>
      </div>
    </div>
    <button type="button" class="pl-splash-skip" aria-label="Skip splash">Skip →</button>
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

  const finish = (instant = false) => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timer);
    if (reduced || instant) {
      cleanup();
      onDone();
      return;
    }
    fadeAnim = overlay.animate(
      [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.03)' }],
      { duration: 280, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
    );
    fadeAnim.onfinish = () => {
      cleanup();
      onDone();
    };
  };

  overlay.querySelector<HTMLButtonElement>('.pl-splash-skip')!.onclick = () => finish(true);

  if (reduced) {
    // Brief hold for reduced motion users without animations
    timer = window.setTimeout(() => finish(true), 220);
  } else {
    // Faithfully matches SplashScreen.kt's 2500ms hold duration
    timer = window.setTimeout(() => finish(false), PYAZLENS_SPLASH_MS);
  }

  return () => {
    finished = true;
    cleanup();
  };
}
