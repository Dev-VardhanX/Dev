import { plIcons } from '../icons';

export function renderPortalTab(host: HTMLElement): void {
  host.innerHTML = `
    <div class="pl-portal-grid">
      <section class="pl-surface-card pl-portal-hero">
        <div>
          <span class="pl-owner-tag is-team">Built by teammates · Connects to my FastAPI backend</span>
          <h3>PyazLens Web Portal</h3>
          <p class="pl-lead-dark">
            While I built the Android application, both AI/ML models, and the FastAPI + Supabase backend,
            my teammates developed the companion browser portal deployed on Vercel so users without the Android APK
            can upload photos, review grading breakdowns, and inspect batch insights directly in a browser.
          </p>
          <div class="pl-portal-actions">
            <a href="https://pyazlens.vercel.app" target="_blank" rel="noopener noreferrer" class="pl-btn pl-btn--plum">
              Open Live Web Portal ${plIcons.external}
            </a>
            <a href="https://github.com/Dev-VardhanX/PyazLens" target="_blank" rel="noopener noreferrer" class="pl-btn pl-btn--outline-plum">
              View Android &amp; Project Repo ${plIcons.external}
            </a>
          </div>
          <p class="pl-portal-note">
            <strong>Architecture note:</strong> The portal runs vanilla HTML/CSS/JS with Firebase Anonymous Auth
            and forwards requests through a server-side Vercel rewrite (<code>/api/backend/*</code>), keeping backend host details off the client.
          </p>
        </div>
        <div class="pl-portal-metrics">
          <div><strong>Single Role</strong><span>Web scanner flow (no multi-role admin/buyer split)</span></div>
          <div><strong>Vercel Proxy</strong><span>Server-side rewrite forwarding to FastAPI</span></div>
          <div><strong>Shared Engine</strong><span>Reuses exact /analyze grading &amp; Insights math</span></div>
        </div>
      </section>

      <section class="pl-portal-shots">
        <figure class="pl-shot-card pl-shot-wide">
          <div class="pl-browser-bar"><span></span><span></span><span></span><small>pyazlens.vercel.app</small></div>
          <img src="/projects/pyazlens/portal-hero.webp" alt="Live screenshot of the PyazLens Web Portal hero section" loading="lazy">
          <figcaption>Landing hero &amp; 3-step “How It Works” overview (captured from the live Vercel deployment).</figcaption>
        </figure>
        <figure class="pl-shot-card pl-shot-phone">
          <div class="pl-mobile-cap">Mobile Web</div>
          <img src="/projects/pyazlens/portal-mobile.webp" alt="Mobile responsive view of the PyazLens Web Portal" loading="lazy">
          <figcaption>Responsive 390×844 layout for mobile browsers.</figcaption>
        </figure>
      </section>

      <section class="pl-surface-card pl-portal-lower">
        <figure class="pl-shot-card pl-shot-insights">
          <div class="pl-browser-bar"><span></span><span></span><span></span><small>pyazlens.vercel.app · Insights</small></div>
          <img src="/projects/pyazlens/portal-scanner.webp" alt="Live screenshot of PyazLens Web Portal Insights dashboard" loading="lazy">
          <figcaption>Insights dashboard mirroring the Android quality distribution donut &amp; defect counts (empty state prior to uploading a batch).</figcaption>
        </figure>

        <div class="pl-compare-box">
          <h4>Android App vs. Web Portal</h4>
          <table class="pl-compare-table">
            <thead>
              <tr><th>Capability</th><th>Android (Mine)</th><th>Web Portal (Team)</th></tr>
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
      </section>
    </div>
  `;
}
