import {
  BACKEND_DEFAULT_GRADING,
  DEFECT_CLASSES,
  REJECT_DEFECTS,
  evaluateOnion,
  summarizeBatch,
  type GradingConfig,
  type VerifiedSample,
} from '../logic';
import {
  renderM1ConfusionMatrix,
  renderM1CurvesChart,
  renderM2ClassDist,
  renderM2TestBars,
  renderM2TrainingChart,
  verifiedMetrics,
} from '../charts';
import { plIcons } from '../icons';

const GRADE_COLOR = {
  'Grade A': { stroke: '#73C943', fill: 'rgba(115, 201, 67, 0.28)', badgeBg: '#EAF7E5', badgeInk: '#2E7217' },
  'Grade URS': { stroke: '#F0A82E', fill: 'rgba(240, 168, 46, 0.28)', badgeBg: '#FFF4D9', badgeInk: '#8A5600' },
  REJECT: { stroke: '#EF5350', fill: 'rgba(239, 83, 80, 0.30)', badgeBg: '#FFE3E3', badgeInk: '#A32323' },
} as const;

export function renderAiMlTab(host: HTMLElement, samples: VerifiedSample[]): void {
  let sampleIdx = 0;
  let selectedOnionId = samples[0].onions[0]?.id ?? 1;
  let showMasks = true;
  let showBoxes = false;
  let showCaliper = true;
  let showCoin = true;
  const config: GradingConfig = { ...BACKEND_DEFAULT_GRADING };

  const mountCharts = () => {
    const m1c = host.querySelector<HTMLElement>('#pl-chart-m1');
    const m1cm = host.querySelector<HTMLElement>('#pl-chart-m1-cm');
    const m2c = host.querySelector<HTMLElement>('#pl-chart-m2');
    const m2d = host.querySelector<HTMLElement>('#pl-chart-m2-dist');
    const m2t = host.querySelector<HTMLElement>('#pl-chart-m2-test');
    if (m1c) renderM1CurvesChart(m1c);
    if (m1cm) renderM1ConfusionMatrix(m1cm);
    if (m2c) renderM2TrainingChart(m2c);
    if (m2d) renderM2ClassDist(m2d);
    if (m2t) renderM2TestBars(m2t);
  };

  const renderViewerAndSide = () => {
    const sample = samples[sampleIdx];
    const gradedList = sample.onions.map((o) => evaluateOnion(o, config));
    const summary = summarizeBatch(gradedList, config.defectThreshold);
    const active = gradedList.find((g) => g.onion.id === selectedOnionId) ?? gradedList[0];
    selectedOnionId = active.onion.id;

    const viewerHost = host.querySelector<HTMLElement>('#pl-ai-viewer')!;
    const sideHost = host.querySelector<HTMLElement>('#pl-ai-side')!;
    const barHost = host.querySelector<HTMLElement>('#pl-ai-summary-bar')!;
    const noteHost = host.querySelector<HTMLElement>('#pl-ai-sample-note')!;

    noteHost.textContent = sample.note;

    // Donut SVG
    const total = Math.max(1, summary.totalOnions);
    const r = 24;
    const circ = 2 * Math.PI * r;
    const aLen = (summary.gradeCounts['Grade A'] / total) * circ;
    const uLen = (summary.gradeCounts['Grade URS'] / total) * circ;
    const rLen = (summary.gradeCounts.REJECT / total) * circ;

    barHost.innerHTML = `
      <div class="pl-mini-donut">
        <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
          <circle cx="32" cy="32" r="${r}" fill="none" stroke="#EFEAF1" stroke-width="8"/>
          <circle cx="32" cy="32" r="${r}" fill="none" stroke="#55A83A" stroke-width="8" stroke-dasharray="${aLen.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 32 32)"/>
          <circle cx="32" cy="32" r="${r}" fill="none" stroke="#D49320" stroke-width="8" stroke-dasharray="${uLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-aLen).toFixed(1)}" transform="rotate(-90 32 32)"/>
          <circle cx="32" cy="32" r="${r}" fill="none" stroke="#D94A4A" stroke-width="8" stroke-dasharray="${rLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-(aLen + uLen)).toFixed(1)}" transform="rotate(-90 32 32)"/>
          <text x="32" y="36" text-anchor="middle" font-size="13" font-weight="800" fill="#3B123A">${summary.totalOnions}</text>
        </svg>
      </div>
      <div class="pl-kpi-chip is-a"><strong>${summary.gradeCounts['Grade A']}</strong><span>Grade A (${summary.gradePercentages['Grade A']}%)</span></div>
      <div class="pl-kpi-chip is-u"><strong>${summary.gradeCounts['Grade URS']}</strong><span>Grade URS (${summary.gradePercentages['Grade URS']}%)</span></div>
      <div class="pl-kpi-chip is-r"><strong>${summary.gradeCounts.REJECT}</strong><span>REJECT (${summary.gradePercentages.REJECT}%)</span></div>
      <div class="pl-kpi-chip"><strong>${sample.coin.mmPerPixel.toFixed(4)}</strong><span>mm/px (coin ${sample.coin.confidence.toFixed(2)})</span></div>
      <div class="pl-kpi-chip"><strong>${summary.avgDiameterMm} mm</strong><span>Avg Diameter</span></div>
    `;

    const coinPoly = sample.coin.polygon.map((p) => `${p[0]},${p[1]}`).join(' ');
    const coinCx = (sample.coin.bbox[0] + sample.coin.bbox[2]) / 2;
    const coinLabelY = Math.max(20, sample.coin.bbox[1] - 10);

    const onionsSvg = gradedList
      .map((g) => {
        const st = GRADE_COLOR[g.grade];
        const isSel = g.onion.id === selectedOnionId;
        const polyPts = g.onion.polygon.map((p) => `${p[0]},${p[1]}`).join(' ');
        const [x1, y1, x2, y2] = g.onion.bbox;
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;
        const [[mx1, my1], [mx2, my2]] = g.onion.maxPair;
        return `
          <g class="pl-svg-onion ${isSel ? 'is-selected' : ''}" data-oid="${g.onion.id}" role="button" tabindex="0" aria-label="Onion #${g.onion.id}, ${g.grade}, ${g.onion.diameterMm} mm">
            ${
              showMasks
                ? `<polygon points="${polyPts}" fill="${st.fill}" stroke="${isSel ? '#FFFFFF' : st.stroke}" stroke-width="${isSel ? 4.5 : 2.6}" stroke-linejoin="round"/>`
                : `<polygon points="${polyPts}" fill="rgba(255,255,255,0.01)" stroke="transparent" stroke-width="2"/>`
            }
            ${
              showBoxes
                ? `<rect x="${x1}" y="${y1}" width="${(x2 - x1).toFixed(1)}" height="${(y2 - y1).toFixed(1)}" fill="none" stroke="${st.stroke}" stroke-width="2" stroke-dasharray="6 4"/>`
                : ''
            }
            ${
              showCaliper && isSel
                ? `<line x1="${mx1}" y1="${my1}" x2="${mx2}" y2="${my2}" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"/><line x1="${mx1}" y1="${my1}" x2="${mx2}" y2="${my2}" stroke="#3B123A" stroke-width="1.4" stroke-dasharray="5 3"/><circle cx="${mx1}" cy="${my1}" r="4.5" fill="#73C943" stroke="#fff" stroke-width="1.5"/><circle cx="${mx2}" cy="${my2}" r="4.5" fill="#73C943" stroke="#fff" stroke-width="1.5"/>`
                : ''
            }
            <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${isSel ? 16 : 13}" fill="${isSel ? '#3B123A' : 'rgba(59,18,58,0.82)'}" stroke="${st.stroke}" stroke-width="2.2"/>
            <text x="${cx.toFixed(1)}" y="${(cy + 4.5).toFixed(1)}" text-anchor="middle" font-size="${isSel ? 12 : 10.5}" font-weight="800" fill="#FFFFFF">#${g.onion.id}</text>
          </g>
        `;
      })
      .join('');

    const coinSvg = showCoin
      ? `
        <g class="pl-svg-coin">
          <polygon points="${coinPoly}" fill="rgba(115, 201, 67, 0.24)" stroke="#FFE066" stroke-width="3"/>
          <rect x="${(coinCx - 58).toFixed(1)}" y="${(coinLabelY - 14).toFixed(1)}" width="116" height="20" rx="10" fill="#3B123A" stroke="#FFE066" stroke-width="1.5"/>
          <text x="${coinCx.toFixed(1)}" y="${(coinLabelY - 0.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFE066">₹10 · 27.0 mm</text>
        </g>`
      : '';

    viewerHost.innerHTML = `
      <div class="pl-canvas-frame ${sample.height > sample.width ? 'is-portrait' : ''}" style="aspect-ratio:${sample.width}/${sample.height}">
        <img src="${sample.image}" alt="${sample.label} — verified test image" width="${sample.width}" height="${sample.height}">
        <svg viewBox="0 0 ${sample.width} ${sample.height}" class="pl-overlay-svg" aria-label="Interactive segmentation overlay">
          ${coinSvg}
          ${onionsSvg}
        </svg>
      </div>
      <div class="pl-onion-strip" role="list" aria-label="Select onion">
        ${gradedList
          .map(
            (g) => `<button type="button" class="pl-onion-pill ${g.onion.id === selectedOnionId ? 'is-selected' : ''}" data-oid="${g.onion.id}" style="--pill-dot:${GRADE_COLOR[g.grade].stroke}"><i></i>#${g.onion.id}</button>`,
          )
          .join('')}
      </div>
    `;

    viewerHost.querySelectorAll<HTMLElement>('[data-oid]').forEach((el) => {
      const pick = () => {
        selectedOnionId = Number(el.dataset.oid);
        renderViewerAndSide();
      };
      el.addEventListener('click', pick);
      el.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          pick();
        }
      });
    });

    const actStyle = GRADE_COLOR[active.grade];
    const pctThreshold = Math.round(config.defectThreshold * 100);
    sideHost.innerHTML = `
      <div class="pl-sel-head">
        ${active.onion.cropImage ? `<img src="${active.onion.cropImage}" alt="Padded crop of onion #${active.onion.id}" class="pl-sel-crop">` : ''}
        <div>
          <span class="pl-grade-pill" style="background:${actStyle.badgeBg};color:${actStyle.badgeInk}">${active.grade}</span>
          <h4>Onion #${active.onion.id}</h4>
          <p class="pl-sel-reason">${active.reason}</p>
        </div>
      </div>
      <div class="pl-dim-grid">
        <div><small>Diameter (Hull)</small><strong>${active.onion.diameterMm} mm</strong></div>
        <div><small>Width (Box)</small><strong>${active.onion.widthMm} mm</strong></div>
        <div><small>Height (Box)</small><strong>${active.onion.heightMm} mm</strong></div>
        <div><small>Model 1 Conf</small><strong>${(active.onion.detectionConfidence * 100).toFixed(1)}%</strong></div>
      </div>
      <div class="pl-prob-block">
        <div class="pl-prob-head">
          <strong>EfficientNet-B0 Sigmoid Probabilities</strong>
          <small>Threshold: ${config.defectThreshold.toFixed(2)}</small>
        </div>
        ${DEFECT_CLASSES.map((cls) => {
          const val = active.onion.probabilities[cls];
          const activeFlag = val >= config.defectThreshold;
          const isSevere = (REJECT_DEFECTS as readonly string[]).includes(cls);
          const barColor = !activeFlag ? '#CBD2DC' : isSevere ? '#D94A4A' : '#D49320';
          return `
            <div class="pl-prob-row ${activeFlag ? 'is-flagged' : ''}">
              <div class="pl-prob-label">
                <span>${cls}</span>
                <small class="${isSevere ? 'is-rej-tag' : 'is-min-tag'}">${isSevere ? 'Reject' : 'URS'}</small>
              </div>
              <div class="pl-prob-track">
                <span class="pl-prob-fill" style="width:${(val * 100).toFixed(1)}%;background:${barColor}"></span>
                <i class="pl-prob-cutoff" style="left:${pctThreshold}%"></i>
              </div>
              <strong class="pl-prob-val">${val.toFixed(3)}</strong>
            </div>`;
        }).join('')}
      </div>
      <div class="pl-cal-formula">
        <strong>Coin Calibration Formula</strong>
        <code>mm/px = 27.0 / ((${sample.coin.widthPx} + ${sample.coin.heightPx}) / 2) = ${sample.coin.mmPerPixel.toFixed(4)}</code>
        <small>Note: real bounding-box crop includes +10px padding before 224×224 EfficientNet-B0 inference.</small>
      </div>
    `;
  };

  host.innerHTML = `
    <div class="pl-ai-grid">
      <section class="pl-surface-card pl-ai-hero">
        <div class="pl-section-head">
          <div>
            <span class="pl-owner-tag is-mine">Trained by me · Option A · Verified Checkpoint Outputs</span>
            <h3>Interactive Two-Stage AI Inspector</h3>
            <p>Generated offline from the real <code>YOLO11n-seg</code> (5.71 MiB) and <code>EfficientNet-B0</code> (15.61 MiB) checkpoints on held-out test images. Trained weights stay protected off this public site.</p>
          </div>
          <div class="pl-shield-note">${plIcons.shield} Weights protected</div>
        </div>

        <div class="pl-batch-tabs" role="tablist" aria-label="Verified sample batches">
          ${samples
            .map(
              (s, i) => `
              <button type="button" class="pl-batch-tab ${i === sampleIdx ? 'is-active' : ''}" data-batch="${i}">
                <strong>${s.label}</strong>
                <small>${s.shortTitle}</small>
              </button>`,
            )
            .join('')}
        </div>

        <div class="pl-ai-toolbar">
          <div class="pl-toggle-group">
            <button type="button" class="pl-toggle-chip is-on" data-layer="masks">Masks</button>
            <button type="button" class="pl-toggle-chip" data-layer="boxes">BBoxes</button>
            <button type="button" class="pl-toggle-chip is-on" data-layer="caliper">Hull Caliper</button>
            <button type="button" class="pl-toggle-chip is-on" data-layer="coin">₹10 Coin</button>
          </div>
          <div class="pl-slider-group">
            <label>Defect Threshold <b id="pl-lbl-thr">${config.defectThreshold.toFixed(2)}</b>
              <input type="range" id="pl-sl-thr" min="0.20" max="0.90" step="0.01" value="${config.defectThreshold}">
            </label>
            <label>Grade A Min <b id="pl-lbl-min">${config.gradeAMinMm}mm</b>
              <input type="range" id="pl-sl-min" min="35" max="55" step="1" value="${config.gradeAMinMm}">
            </label>
            <label>Grade A Max <b id="pl-lbl-max">${config.gradeAMaxMm}mm</b>
              <input type="range" id="pl-sl-max" min="55" max="80" step="1" value="${config.gradeAMaxMm}">
            </label>
            <button type="button" class="pl-mini-btn" id="pl-ai-reset">Reset defaults</button>
          </div>
        </div>

        <div class="pl-kpi-bar" id="pl-ai-summary-bar"></div>

        <div class="pl-ai-lab-body">
          <div class="pl-ai-viewer-col" id="pl-ai-viewer"></div>
          <aside class="pl-ai-side-col" id="pl-ai-side"></aside>
        </div>

        <p class="pl-sample-footnote" id="pl-ai-sample-note"></p>
      </section>

      <section class="pl-surface-card">
        <div class="pl-section-head">
          <div>
            <h3>Two-Stage Pipeline Architecture</h3>
            <p>Both models use transfer learning from pretrained weights (<code>yolo11n-seg.pt</code> &amp; ImageNet <code>EfficientNet_B0_Weights.DEFAULT</code>), fine-tuned end-to-end on onion data.</p>
          </div>
        </div>
        <div class="pl-two-stage">
          <div class="pl-stage-card">
            <span class="pl-stage-kicker">STAGE 1 · SEGMENTATION &amp; SIZING</span>
            <h4>YOLO11n-seg · 5.71 MiB</h4>
            <dl>
              <div><dt>Dataset</dt><dd>84 images (58 train / 16 val / 10 test)</dd></div>
              <div><dt>Classes</dt><dd>2 (<code>coin</code>, <code>onion</code>)</dd></div>
              <div><dt>Input / Batch</dt><dd>640 px · batch 4 · AMP enabled</dd></div>
              <div><dt>Epochs</dt><dd>75 / 100 (early stop, patience 20)</dd></div>
              <div><dt>Logged Time</dt><dd>728.5 s (~12.1 min)</dd></div>
              <div><dt>Best Epoch 55</dt><dd>Box mAP@50 <b>0.994</b> · Mask mAP@50–95 <b>0.904</b></dd></div>
              <div><dt>Peak Box mAP@50–95</dt><dd><b>0.947</b> (epoch 69)</dd></div>
            </dl>
          </div>
          <div class="pl-stage-arrow" aria-hidden="true">+10 px crop<br>→</div>
          <div class="pl-stage-card">
            <span class="pl-stage-kicker">STAGE 2 · MULTI-LABEL DEFECTS</span>
            <h4>EfficientNet-B0 · 15.61 MiB</h4>
            <dl>
              <div><dt>Dataset</dt><dd>1,459 images (1,021 / 291 / 147 split)</dd></div>
              <div><dt>Classes</dt><dd>6 sigmoid labels (${verifiedMetrics.model2.multiLabelImages} multi-label)</dd></div>
              <div><dt>Input / Batch</dt><dd>224×224 · ImageNet norm · batch 16</dd></div>
              <div><dt>Loss / Optim</dt><dd>BCEWithLogitsLoss · Adam (lr=1e-4)</dd></div>
              <div><dt>Epochs</dt><dd>40 run (20 + 20 resumed)</dd></div>
              <div><dt>Best Epoch 26</dt><dd>Val Macro-F1 <b>0.832</b></dd></div>
              <div><dt>Test Set (147)</dt><dd>Rounded Macro-F1 ≈ <b>${verifiedMetrics.model2.testMetrics.macroF1Rounded.toFixed(3)}</b></dd></div>
            </dl>
          </div>
        </div>
      </section>

      <section class="pl-charts-grid">
        <div class="pl-surface-card" id="pl-chart-m1"></div>
        <div class="pl-surface-card" id="pl-chart-m1-cm"></div>
        <div class="pl-surface-card" id="pl-chart-m2"></div>
        <div class="pl-surface-card" id="pl-chart-m2-test"></div>
      </section>

      <section class="pl-surface-card pl-ai-bottom">
        <div id="pl-chart-m2-dist"></div>
        <div class="pl-limitations-box">
          <h4>Verified Scope &amp; Limitations</h4>
          <ul>
            <li><strong>Dataset provenance &amp; GPU name:</strong> Not recorded inside the training scripts/notebooks; omitted rather than guessed.</li>
            <li><strong>URS size bounds:</strong> <code>grading_service.py</code> still marks <code>URS_MIN_MM = 0.0</code> and <code>URS_MAX_MM = 1000.0</code> with a <code># TODO</code> comment.</li>
            <li><strong>Single-angle visibility:</strong> Defects on the underside of an onion cannot be seen from one overhead photograph.</li>
            <li><strong>False positives kept visible:</strong> Batch #4 includes corner region #24 (cloth/hand edge) and Model 1 val confusion matrix shows 5 background→onion false positives.</li>
          </ul>
        </div>
      </section>
    </div>
  `;

  host.querySelectorAll<HTMLButtonElement>('[data-batch]').forEach((btn) => {
    btn.onclick = () => {
      sampleIdx = Number(btn.dataset.batch);
      selectedOnionId = samples[sampleIdx].onions[0]?.id ?? 1;
      host.querySelectorAll('.pl-batch-tab').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      renderViewerAndSide();
    };
  });

  host.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((btn) => {
    btn.onclick = () => {
      const layer = btn.dataset.layer!;
      if (layer === 'masks') showMasks = !showMasks;
      else if (layer === 'boxes') showBoxes = !showBoxes;
      else if (layer === 'caliper') showCaliper = !showCaliper;
      else if (layer === 'coin') showCoin = !showCoin;
      btn.classList.toggle('is-on');
      renderViewerAndSide();
    };
  });

  const slThr = host.querySelector<HTMLInputElement>('#pl-sl-thr')!;
  const slMin = host.querySelector<HTMLInputElement>('#pl-sl-min')!;
  const slMax = host.querySelector<HTMLInputElement>('#pl-sl-max')!;
  const lThr = host.querySelector<HTMLElement>('#pl-lbl-thr')!;
  const lMin = host.querySelector<HTMLElement>('#pl-lbl-min')!;
  const lMax = host.querySelector<HTMLElement>('#pl-lbl-max')!;

  slThr.oninput = () => {
    config.defectThreshold = Number(slThr.value);
    lThr.textContent = config.defectThreshold.toFixed(2);
    renderViewerAndSide();
  };
  slMin.oninput = () => {
    config.gradeAMinMm = Math.min(Number(slMin.value), config.gradeAMaxMm - 1);
    lMin.textContent = `${config.gradeAMinMm}mm`;
    renderViewerAndSide();
  };
  slMax.oninput = () => {
    config.gradeAMaxMm = Math.max(Number(slMax.value), config.gradeAMinMm + 1);
    lMax.textContent = `${config.gradeAMaxMm}mm`;
    renderViewerAndSide();
  };
  host.querySelector<HTMLButtonElement>('#pl-ai-reset')!.onclick = () => {
    Object.assign(config, BACKEND_DEFAULT_GRADING);
    slThr.value = String(config.defectThreshold);
    slMin.value = String(config.gradeAMinMm);
    slMax.value = String(config.gradeAMaxMm);
    lThr.textContent = config.defectThreshold.toFixed(2);
    lMin.textContent = `${config.gradeAMinMm}mm`;
    lMax.textContent = `${config.gradeAMaxMm}mm`;
    renderViewerAndSide();
  };

  renderViewerAndSide();
  mountCharts();
}
