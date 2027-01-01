import './showcase.css';
import samplesJson from './data/verifiedSamples.json';
import type { VerifiedSample } from './logic';
import { renderOverviewTab } from './tabs/overview';
import { renderAiMlTab } from './tabs/aiml';
import { renderBackendTab } from './tabs/backend';
import { renderPortalTab } from './tabs/portal';
import { mountPyazLensPhone } from './phone';
import { plIcons } from './icons';

export type PyazTabId = 'overview' | 'mobile' | 'ai' | 'backend' | 'portal';

const TABS: { id: PyazTabId; label: string; short: string }[] = [
  { id: 'overview', label: 'Overview', short: 'Overview' },
  { id: 'mobile', label: 'Mobile App', short: 'Mobile' },
  { id: 'ai', label: 'AI / ML', short: 'AI / ML' },
  { id: 'backend', label: 'Backend', short: 'Backend' },
  { id: 'portal', label: 'Web Portal', short: 'Portal' },
];

const SAMPLES = samplesJson as unknown as VerifiedSample[];

export function mountPyazLensShowcase(
  container: HTMLElement,
  opts: { onClose: () => void; onReplaySplash: () => void },
): () => void {
  let activeTab: PyazTabId = 'overview';
  let disposeTab: (() => void) | undefined;

  container.innerHTML = `
    <div class="pl-root">
      <div class="pl-topbar" role="navigation" aria-label="PyazLens showcase navigation">
        <div class="pl-tb-left">
          <button type="button" class="pl-tb-back" autofocus>← Portfolio</button>
          <div class="pl-tb-brand">
            <img src="/projects/pyazlens/icon.webp" alt="" width="28" height="28">
            <span><b>Pyaz</b><b class="is-green">Lens</b></span>
            <small class="pl-tb-badge">SIH26031</small>
          </div>
        </div>
        <div class="pl-tab-bar" role="tablist" aria-label="Project sections">
          ${TABS.map(
            (t) => `<button type="button" role="tab" aria-selected="${t.id === activeTab}" class="pl-tab-btn ${t.id === activeTab ? 'is-active' : ''}" data-tab="${t.id}"><span class="pl-tab-long">${t.label}</span><span class="pl-tab-short">${t.short}</span></button>`,
          ).join('')}
        </div>
        <div class="pl-tb-right">
          <button type="button" class="pl-tb-replay">Replay intro ↻</button>
        </div>
      </div>
      <div class="pl-stage" role="tabpanel"></div>
    </div>
  `;

  const stage = container.querySelector<HTMLElement>('.pl-stage')!;
  const tabButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-tab]'));

  const goTab = (next: PyazTabId) => {
    disposeTab?.();
    disposeTab = undefined;
    activeTab = next;
    stage.scrollTop = 0;

    tabButtons.forEach((b) => {
      const sel = b.dataset.tab === next;
      b.classList.toggle('is-active', sel);
      b.setAttribute('aria-selected', String(sel));
    });

    if (next === 'overview') {
      renderOverviewTab(stage, (target) => goTab(target as PyazTabId));
    } else if (next === 'ai') {
      renderAiMlTab(stage, SAMPLES);
    } else if (next === 'backend') {
      disposeTab = renderBackendTab(stage, SAMPLES);
    } else if (next === 'portal') {
      renderPortalTab(stage);
    } else {
      stage.innerHTML = `
        <div class="pl-mobile-layout">
          <div class="pl-mobile-phone-col">
            <div class="pl-device-frame"></div>
            <p class="pl-phone-cap">Interactive demo · English &amp; हिंदी</p>
          </div>
          <aside class="pl-mobile-info-col">
            <section class="pl-surface-card">
              <h3>Try an onion inspection</h3>
              <p class="pl-lead-dark">Start a scan with a sample photo. Tap an onion in the result to see its size and check for defects.</p>
              <div class="pl-quick-jumps">
                <button type="button" class="pl-btn pl-btn--plum" data-jump="language">Onboarding Flow</button>
                <button type="button" class="pl-btn pl-btn--outline-plum" data-jump="scan">CameraX Scan</button>
                <button type="button" class="pl-btn pl-btn--outline-plum" data-jump="result">Result Masks</button>
                <button type="button" class="pl-btn pl-btn--outline-plum" data-jump="history">History Filters</button>
                <button type="button" class="pl-btn pl-btn--outline-plum" data-jump="insights">Insights</button>
                <button type="button" class="pl-btn pl-btn--outline-plum" data-jump="settings">Settings / हिंदी</button>
              </div>
            </section>
            <section class="pl-surface-card">
              <h4>About this demo</h4>
              <p class="pl-lead-dark">The demo uses sample batches and saved model results. Any six digits work for sign-in. Your history stays in this browser.</p>
              <div class="pl-ext-links is-dark">
                <a href="https://github.com/Dev-VardhanX/PyazLens" target="_blank" rel="noopener noreferrer">
                  Android Repo on GitHub ${plIcons.external}
                </a>
              </div>
            </section>
          </aside>
        </div>
      `;
      const device = stage.querySelector<HTMLElement>('.pl-device-frame')!;
      disposeTab = mountPyazLensPhone(device, SAMPLES, { initialRoute: 'home' });

      stage.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((btn) => {
        btn.onclick = () => {
          disposeTab?.();
          disposeTab = mountPyazLensPhone(device, SAMPLES, {
            initialRoute: btn.dataset.jump as
              | 'language'
              | 'scan'
              | 'result'
              | 'history'
              | 'insights'
              | 'settings',
          });
        };
      });
    }
  };

  container.querySelector<HTMLButtonElement>('.pl-tb-back')!.onclick = opts.onClose;
  container.querySelector<HTMLButtonElement>('.pl-tb-replay')!.onclick = opts.onReplaySplash;
  tabButtons.forEach((b) => {
    b.onclick = () => goTab(b.dataset.tab as PyazTabId);
  });

  goTab('overview');

  return () => {
    disposeTab?.();
  };
}
