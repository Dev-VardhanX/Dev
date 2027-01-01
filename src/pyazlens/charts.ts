import metricsJson from './data/verifiedMetrics.json';

export const verifiedMetrics = metricsJson;

function linePath(points: [number, number][]): string {
  if (!points.length) return '';
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

export function renderM1CurvesChart(host: HTMLElement): void {
  const epochs = verifiedMetrics.model1.epochs;
  let mode: 'map' | 'loss' = 'map';

  const draw = () => {
    const W = 620;
    const H = 250;
    const pad = { t: 20, r: 22, b: 36, l: 46 };
    const cw = W - pad.l - pad.r;
    const ch = H - pad.t - pad.b;

    const maxX = epochs.length - 1;
    const xOf = (i: number) => pad.l + (i / maxX) * cw;

    const series =
      mode === 'map'
        ? [
            { key: 'boxMap50', label: 'Box mAP@50', color: '#73C943', vals: epochs.map((e) => e.boxMap50) },
            { key: 'maskMap50', label: 'Mask mAP@50', color: '#511D50', vals: epochs.map((e) => e.maskMap50) },
            { key: 'boxMap5095', label: 'Box mAP@50–95', color: '#D49320', vals: epochs.map((e) => e.boxMap5095) },
            { key: 'maskMap5095', label: 'Mask mAP@50–95', color: '#2F7EC4', vals: epochs.map((e) => e.maskMap5095) },
          ]
        : [
            { key: 'trainBoxLoss', label: 'Train Box Loss', color: '#511D50', vals: epochs.map((e) => e.trainBoxLoss) },
            { key: 'valBoxLoss', label: 'Val Box Loss', color: '#D94A4A', vals: epochs.map((e) => e.valBoxLoss) },
            { key: 'trainSegLoss', label: 'Train Seg Loss', color: '#73C943', vals: epochs.map((e) => e.trainSegLoss) },
            { key: 'valSegLoss', label: 'Val Seg Loss', color: '#D49320', vals: epochs.map((e) => Math.min(e.valSegLoss, 5.5)) },
          ];

    const maxY = mode === 'map' ? 1.05 : 5.5;
    const minY = 0;
    const yOf = (v: number) => pad.t + ch - ((v - minY) / (maxY - minY)) * ch;

    const bestIdx = 54; // epoch 55 (0-indexed)
    const bestX = xOf(bestIdx);

    const gridTicks = mode === 'map' ? [0, 0.25, 0.5, 0.75, 1.0] : [0, 1, 2, 3, 4, 5];
    const gridSvg = gridTicks
      .map(
        (v) =>
          `<line x1="${pad.l}" y1="${yOf(v).toFixed(1)}" x2="${W - pad.r}" y2="${yOf(v).toFixed(1)}" stroke="#E9E5EA" stroke-dasharray="3 4"/>` +
          `<text x="${pad.l - 8}" y="${(yOf(v) + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#706675">${mode === 'map' ? v.toFixed(2) : v}</text>`,
      )
      .join('');

    const xTicks = [1, 15, 30, 45, 55, 75]
      .map(
        (ep) =>
          `<text x="${xOf(ep - 1).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="${ep === 55 ? '#511D50' : '#706675'}" font-weight="${ep === 55 ? '700' : '400'}">E${ep}</text>`,
      )
      .join('');

    const linesSvg = series
      .map(
        (s) =>
          `<path d="${linePath(s.vals.map((v, i) => [xOf(i), yOf(v)]))}" fill="none" stroke="${s.color}" stroke-width="${s.key === 'boxMap5095' || s.key === 'valBoxLoss' ? '2.2' : '2'}" stroke-linejoin="round" stroke-linecap="round"/>`,
      )
      .join('');

    const legendHtml = series
      .map(
        (s) => `<span class="pl-legend-item"><i style="background:${s.color}"></i>${s.label}</span>`,
      )
      .join('');

    host.innerHTML = `
      <div class="pl-chart-head">
        <div>
          <h4>YOLO11n-seg Training Curves (75 Epochs)</h4>
          <p class="pl-chart-sub">Early stopped at epoch 75 / 100 (patience 20) · 728.5 s · Source: results.csv${mode === 'loss' ? ' (val seg spike clipped at 5.5)' : ''}</p>
        </div>
        <div class="pl-seg-toggle" role="tablist" aria-label="Model 1 chart metric">
          <button type="button" data-m="map" class="${mode === 'map' ? 'is-active' : ''}">mAP</button>
          <button type="button" data-m="loss" class="${mode === 'loss' ? 'is-active' : ''}">Losses</button>
        </div>
      </div>
      <div class="pl-legend">${legendHtml}</div>
      <div class="pl-svg-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="pl-chart-svg" role="img" aria-label="YOLO11n-seg ${mode} training curves">
          ${gridSvg}
          <line x1="${bestX.toFixed(1)}" y1="${pad.t}" x2="${bestX.toFixed(1)}" y2="${H - pad.b}" stroke="#511D50" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.6"/>
          <text x="${bestX.toFixed(1)}" y="${pad.t - 5}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#511D50">Best E55</text>
          ${linesSvg}
          ${xTicks}
          <line class="pl-hover-line" x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="#511D50" stroke-width="1" opacity="0"/>
          <rect class="pl-hit-rect" x="${pad.l}" y="${pad.t}" width="${cw}" height="${ch}" fill="transparent"/>
        </svg>
        <div class="pl-chart-tip" hidden></div>
      </div>
    `;

    host.querySelectorAll<HTMLButtonElement>('.pl-seg-toggle button').forEach((btn) => {
      btn.onclick = () => {
        mode = btn.dataset.m as 'map' | 'loss';
        draw();
      };
    });

    const hit = host.querySelector<SVGRectElement>('.pl-hit-rect')!;
    const hoverLine = host.querySelector<SVGLineElement>('.pl-hover-line')!;
    const tip = host.querySelector<HTMLElement>('.pl-chart-tip')!;

    hit.addEventListener('pointermove', (ev) => {
      const box = hit.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - box.left) / box.width));
      const idx = Math.round(ratio * maxX);
      const ep = epochs[idx];
      const svgX = xOf(idx);
      hoverLine.setAttribute('x1', svgX.toFixed(1));
      hoverLine.setAttribute('x2', svgX.toFixed(1));
      hoverLine.setAttribute('opacity', '0.5');
      tip.hidden = false;
      tip.innerHTML =
        mode === 'map'
          ? `<strong>Epoch ${ep.epoch}</strong> · ${ep.timeSec.toFixed(0)}s<br>Box mAP@50: <b>${ep.boxMap50.toFixed(3)}</b> · @50–95: <b>${ep.boxMap5095.toFixed(3)}</b><br>Mask mAP@50: <b>${ep.maskMap50.toFixed(3)}</b> · @50–95: <b>${ep.maskMap5095.toFixed(3)}</b>`
          : `<strong>Epoch ${ep.epoch}</strong><br>Train Box/Seg: <b>${ep.trainBoxLoss.toFixed(3)}</b> / <b>${ep.trainSegLoss.toFixed(3)}</b><br>Val Box/Seg: <b>${ep.valBoxLoss.toFixed(3)}</b> / <b>${ep.valSegLoss.toFixed(3)}</b>`;
      const leftPct = Math.min(72, Math.max(4, ratio * 100 - 12));
      tip.style.left = `${leftPct}%`;
    });
    hit.addEventListener('pointerleave', () => {
      hoverLine.setAttribute('opacity', '0');
      tip.hidden = true;
    });
  };

  draw();
}

export function renderM1ConfusionMatrix(host: HTMLElement): void {
  const cm = verifiedMetrics.model1.confusionMatrixVal;
  const maxVal = 145;
  const rowsHtml = cm.labels
    .map((predLabel, r) => {
      const cells = cm.matrix[r]
        .map((val, c) => {
          const intensity = val === 0 ? 0 : Math.max(0.18, Math.pow(val / maxVal, 0.55));
          const bg =
            val === 0
              ? '#FAF7FB'
              : predLabel === 'onion' && cm.labels[c] === 'background'
                ? `rgba(217, 74, 74, ${Math.min(0.65, intensity + 0.12)})`
                : `rgba(81, 29, 80, ${intensity})`;
          const color = intensity > 0.45 ? '#FFFFFF' : '#2C152D';
          return `<div class="pl-cm-cell" style="background:${bg};color:${color}" title="Predicted ${predLabel} | True ${cm.labels[c]}: ${val}">${val}</div>`;
        })
        .join('');
      return `<div class="pl-cm-row-label">${predLabel}</div>${cells}`;
    })
    .join('');

  host.innerHTML = `
    <div class="pl-chart-head">
      <div>
        <h4>Validation Confusion Matrix (16 Images)</h4>
        <p class="pl-chart-sub">Unnormalized object counts · Source: confusion_matrix.png</p>
      </div>
    </div>
    <div class="pl-cm-grid">
      <div class="pl-cm-corner">Pred \\ True</div>
      ${cm.labels.map((l) => `<div class="pl-cm-col-label">${l}</div>`).join('')}
      ${rowsHtml}
    </div>
    <p class="pl-cm-note">16/16 coins and 145/145 onions detected (0 missed). <strong>5 background regions</strong> were predicted as onion — reflecting real edge cases like corner cloth/hand folds.</p>
  `;
}

export function renderM2TrainingChart(host: HTMLElement): void {
  const epochs = verifiedMetrics.model2.epochs;
  const W = 620;
  const H = 240;
  const pad = { t: 22, r: 46, b: 36, l: 46 };
  const cw = W - pad.l - pad.r;
  const ch = H - pad.t - pad.b;
  const maxX = epochs.length - 1;
  const xOf = (i: number) => pad.l + (i / maxX) * cw;
  const yLoss = (v: number) => pad.t + ch - (v / 0.6) * ch;
  const yF1 = (v: number) => pad.t + ch - (v / 1.0) * ch;

  const lossPts: [number, number][] = epochs.map((e, i) => [xOf(i), yLoss(e.trainLoss ?? 0)]);
  const f1Pts: [number, number][] = [];
  epochs.forEach((e, i) => {
    if (typeof e.valMacroF1 === 'number') f1Pts.push([xOf(i), yF1(e.valMacroF1)]);
  });

  const bestIdx = 25; // epoch 26
  const bestX = xOf(bestIdx);
  const gridTicks = [0, 0.25, 0.5, 0.75, 1.0];

  host.innerHTML = `
    <div class="pl-chart-head">
      <div>
        <h4>EfficientNet-B0 Loss & Val Macro-F1 (40 Epochs)</h4>
        <p class="pl-chart-sub">20 + 20 resumed epochs · Adam (lr=1e-4) · BCEWithLogitsLoss · Source: 01_model_train.ipynb</p>
      </div>
    </div>
    <div class="pl-legend">
      <span class="pl-legend-item"><i style="background:#511D50"></i>Train Loss (left axis)</span>
      <span class="pl-legend-item"><i style="background:#73C943"></i>Val Macro-F1 (right axis)</span>
    </div>
    <div class="pl-svg-wrap">
      <svg viewBox="0 0 ${W} ${H}" class="pl-chart-svg" role="img" aria-label="EfficientNet-B0 training loss and validation macro F1">
        ${gridTicks
          .map(
            (v) =>
              `<line x1="${pad.l}" y1="${yF1(v).toFixed(1)}" x2="${W - pad.r}" y2="${yF1(v).toFixed(1)}" stroke="#E9E5EA" stroke-dasharray="3 4"/>` +
              `<text x="${pad.l - 8}" y="${(yF1(v) + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#511D50">${(v * 0.6).toFixed(2)}</text>` +
              `<text x="${W - pad.r + 8}" y="${(yF1(v) + 4).toFixed(1)}" text-anchor="start" font-size="10.5" fill="#3D7C20">${v.toFixed(2)}</text>`,
          )
          .join('')}
        <line x1="${bestX.toFixed(1)}" y1="${pad.t}" x2="${bestX.toFixed(1)}" y2="${H - pad.b}" stroke="#73C943" stroke-width="1.5" stroke-dasharray="4 3"/>
        <text x="${bestX.toFixed(1)}" y="${pad.t - 6}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#3D7C20">Best E26 · F1 0.832</text>
        <path d="${linePath(lossPts)}" fill="none" stroke="#511D50" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="${linePath(f1Pts)}" fill="none" stroke="#73C943" stroke-width="2.4" stroke-linejoin="round"/>
        <line x1="${xOf(19).toFixed(1)}" y1="${pad.t}" x2="${xOf(19).toFixed(1)}" y2="${H - pad.b}" stroke="#9C8FA0" stroke-width="1" stroke-dasharray="2 3"/>
        <text x="${xOf(19).toFixed(1)}" y="${H - 2}" text-anchor="middle" font-size="9" fill="#8D8790">resumed</text>
        ${[1, 10, 20, 26, 30, 40]
          .map(
            (ep) =>
              `<text x="${xOf(ep - 1).toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="10.5" fill="${ep === 26 ? '#3D7C20' : '#706675'}" font-weight="${ep === 26 ? '700' : '400'}">E${ep}</text>`,
          )
          .join('')}
        <line class="pl-hover-line" x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="#511D50" stroke-width="1" opacity="0"/>
        <rect class="pl-hit-rect" x="${pad.l}" y="${pad.t}" width="${cw}" height="${ch}" fill="transparent"/>
      </svg>
      <div class="pl-chart-tip" hidden></div>
    </div>
  `;

  const hit = host.querySelector<SVGRectElement>('.pl-hit-rect')!;
  const hoverLine = host.querySelector<SVGLineElement>('.pl-hover-line')!;
  const tip = host.querySelector<HTMLElement>('.pl-chart-tip')!;

  hit.addEventListener('pointermove', (ev) => {
    const box = hit.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (ev.clientX - box.left) / box.width));
    const idx = Math.round(ratio * maxX);
    const ep = epochs[idx];
    const svgX = xOf(idx);
    hoverLine.setAttribute('x1', svgX.toFixed(1));
    hoverLine.setAttribute('x2', svgX.toFixed(1));
    hoverLine.setAttribute('opacity', '0.5');
    tip.hidden = false;
    tip.innerHTML = `<strong>Epoch ${ep.epoch}</strong>${ep.epoch === 26 ? ' (Saved Best)' : ''}<br>Train Loss: <b>${(ep.trainLoss ?? 0).toFixed(4)}</b><br>Val Macro-F1: <b>${typeof ep.valMacroF1 === 'number' ? ep.valMacroF1.toFixed(3) : '—'}</b>`;
    tip.style.left = `${Math.min(72, Math.max(4, ratio * 100 - 12))}%`;
  });
  hit.addEventListener('pointerleave', () => {
    hoverLine.setAttribute('opacity', '0');
    tip.hidden = true;
  });
}

export function renderM2TestBars(host: HTMLElement): void {
  const rows = [...verifiedMetrics.model2.testMetrics.perClass].sort((a, b) => b.f1 - a.f1);
  host.innerHTML = `
    <div class="pl-chart-head">
      <div>
        <h4>Defect scores · 147 test rows</h4>
        <p class="pl-chart-sub">55 images also appear in training. Scores may be optimistic. Macro-F1 ≈ <b>${verifiedMetrics.model2.testMetrics.macroF1Rounded.toFixed(3)}</b> · Precision / Recall / F1 per defect class</p>
      </div>
    </div>
    <div class="pl-legend">
      <span class="pl-legend-item"><i style="background:#511D50"></i>Precision</span>
      <span class="pl-legend-item"><i style="background:#9B6A9C"></i>Recall</span>
      <span class="pl-legend-item"><i style="background:#73C943"></i>F1 Score</span>
    </div>
    <div class="pl-prf-list">
      ${rows
        .map(
          (r) => `
          <div class="pl-prf-row ${r.f1 < 0.7 ? 'is-weak' : ''}">
            <div class="pl-prf-meta">
              <strong>${r.label}</strong>
              <small>n=${r.support}</small>
            </div>
            <div class="pl-prf-bars">
              <div class="pl-bar-line"><span style="width:${(r.precision * 100).toFixed(1)}%;background:#511D50"></span><b>${r.precision.toFixed(2)}</b></div>
              <div class="pl-bar-line"><span style="width:${(r.recall * 100).toFixed(1)}%;background:#9B6A9C"></span><b>${r.recall.toFixed(2)}</b></div>
              <div class="pl-bar-line"><span style="width:${(r.f1 * 100).toFixed(1)}%;background:${r.f1 < 0.7 ? '#D49320' : '#73C943'}"></span><b>${r.f1.toFixed(2)}</b></div>
            </div>
          </div>`,
        )
        .join('')}
    </div>
    <p class="pl-cm-note"><strong>Honest weak spots:</strong> <code>Sunburned</code> (F1 0.62, P 0.56) and <code>Misshapen</code> (F1 0.67, R 0.63) are the hardest classes visually on single-view crops and show higher false positives.</p>
  `;
}

export function renderM2ClassDist(host: HTMLElement): void {
  const counts = verifiedMetrics.model2.classCounts;
  const maxC = Math.max(...counts.map((c) => c.count));
  host.innerHTML = `
    <div class="pl-chart-head">
      <div>
        <h4>Defect labels · 1,041 distinct images</h4>
        <p class="pl-chart-sub">1,459 label rows (1,021 train / 291 val / 147 test) · 361 healthy · 619 multi-label (≥2 defects)</p>
      </div>
    </div>
    <div class="pl-dist-bars">
      ${counts
        .map(
          (c) => `
          <div class="pl-dist-row">
            <span>${c.label}</span>
            <div class="pl-dist-track"><i style="width:${((c.count / maxC) * 100).toFixed(1)}%"></i></div>
            <strong>${c.count}</strong>
          </div>`,
        )
        .join('')}
    </div>
  `;
}
