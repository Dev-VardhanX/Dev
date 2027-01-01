import { plIcons } from '../icons';

export function renderPortalTab(host: HTMLElement): void {
  host.innerHTML = `
    <div class="pl-portal-grid">
      <section class="pl-surface-card pl-portal-hero">
        <div>
          <span class="pl-owner-tag is-team">Built by Khushi</span>
          <h3>PyazLens Web Portal</h3>
          <p class="pl-lead-dark">
            Khushi connected the portal to the same backend as the Android app. You can upload photos, review grades and explore batch results in your browser.
          </p>
          <div class="pl-portal-actions">
            <a href="https://pyazlens.vercel.app" target="_blank" rel="noopener noreferrer" class="pl-btn pl-btn--plum">
              Open Live Web Portal ${plIcons.external}
            </a>
            <a href="https://github.com/Dev-VardhanX/PyazLens" target="_blank" rel="noopener noreferrer" class="pl-btn pl-btn--outline-plum">
              View Android &amp; Project Repo ${plIcons.external}
            </a>
          </div>
        </div>
      </section>

      <section class="pl-portal-shots" aria-label="Web portal screenshots">
        ${[
          ['hero', 'Home', 'PyazLens landing page and the three steps of an inspection'],
          ['scanner', 'Insights', 'Batch quality chart and defect counts before the first upload'],
          ['mobile', 'Mobile', 'PyazLens landing page on a phone'],
        ].map(([id, title, alt]) => `
          <a class="pl-shot-card pl-shot-${id}" href="/projects/pyazlens/portal-${id}.webp" target="_blank" rel="noopener noreferrer" aria-label="Open full-size ${title} screenshot in a new tab">
            <span class="pl-browser-bar">${title} ${plIcons.external}</span>
            <img src="/projects/pyazlens/portal-${id}.webp" alt="${alt}" width="${id === 'mobile' ? 390 : 1080}" height="${id === 'mobile' ? 844 : 675}">
          </a>
        `).join('')}
      </section>

      <details class="pl-surface-card pl-architecture">
        <summary>Compare the Android app and web portal</summary>
        <div class="pl-compare-box">
          <table class="pl-compare-table">
            <thead>
              <tr><th>Capability</th><th>Android (Mine)</th><th>Web Portal (Khushi)</th></tr>
            </thead>
            <tbody>
              <tr><td>Capture flow</td><td>CameraX + Gallery</td><td>File input / <code>capture</code></td></tr>
              <tr><td>Auth</td><td>Phone OTP / Anonymous</td><td>Anonymous Firebase SDK</td></tr>
              <tr><td>Languages</td><td>English &amp; Hindi</td><td>English</td></tr>
              <tr><td>Overlay viewer</td><td>Tappable SVG masks</td><td>Canvas draw + cards</td></tr>
              <tr><td>PDF report</td><td>Native <code>PdfDocument</code></td><td>Browser print dialog</td></tr>
              <tr><td>Backend API</td><td>Direct Retrofit client</td><td><code>/api/backend/*</code> rewrite</td></tr>
            </tbody>
          </table>
        </div>
        <p class="pl-lead-dark">The portal uses HTML, CSS and JavaScript. Vercel forwards API requests to the same FastAPI backend as the Android app.</p>
      </details>
    </div>
  `;
}
