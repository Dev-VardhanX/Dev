// Interactive Canvas-powered tool screens for the PicEdit web recreation.
// Every free and Pro tool computes real output blobs / previews in the browser.

import {
  COLLAGE_TEMPLATES,
  CROP_RATIOS,
  DEFAULT_ADJUSTMENT,
  FILTER_PRESETS,
  RESIZE_PRESETS,
  SPLIT_PRESETS,
  buildToneLut,
  centeredRectForAspect,
  clampWatermarkText,
  computeColorMatrixArray,
  computeFitPlan,
  computeSplitTiles,
  dragCropRect,
  formatBytes,
  resizeFromPercent,
  resizeFromPixels,
  resolveAdjustment,
  tileSuffix,
  toPixelRect,
  type AdjustmentSpec,
  type CropHandle,
  type FitMode,
  type NormalizedRect,
} from './math';
import { buildPdfFromJpegs, type PdfMargin, type PdfOrientation, type PdfPageSize } from './pdf';
import { BUNDLED_SAMPLES, inspectExif, type PhotoItem, type PicEditPrefs } from './state';
import type { ToolId } from './posters';

export interface ToolResult {
  toolId: ToolId;
  title: string;
  beforeSrc: string;
  afterSrc: string;
  beforeBytes: number;
  afterBytes: number;
  beforeDims: string;
  afterDims: string;
  downloadName: string;
  mime: string;
  blob: Blob;
  note?: string;
}

export interface ToolHostContext {
  body: HTMLElement;
  footer: HTMLElement;
  photo: PhotoItem;
  queue: PhotoItem[];
  prefs: PicEditPrefs;
  loadImg: (src: string) => Promise<HTMLImageElement>;
  pickPhotos: (multiple: boolean, cb: (added: PhotoItem[]) => void) => void;
  showResult: (res: ToolResult) => void;
  toast: (msg: string) => void;
  registerCleanup: (fn: () => void) => void;
  openSamplePicker: () => void;
}

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not encode image'))),
      mime,
      quality
    );
  });
}

function makePhotoStrip(ctx: ToolHostContext, multi = false): HTMLElement {
  const strip = el('div', 'pe-photo-strip');
  const thumb = el('img');
  thumb.src = ctx.photo.src;
  thumb.alt = '';
  const meta = el('div', 'pe-photo-strip-meta');
  meta.append(
    el('div', 'pe-photo-strip-name', ctx.photo.name),
    el('div', 'pe-photo-strip-dim', `${ctx.photo.width} × ${ctx.photo.height} · ${formatBytes(ctx.photo.bytes)}`)
  );
  const btn = el('button', 'pe-link-pill', multi ? 'Add photos' : 'Change');
  btn.type = 'button';
  btn.onclick = () => {
    if (multi) {
      ctx.pickPhotos(true, (added) => {
        if (added.length) ctx.toast(`Added ${added.length} photo${added.length > 1 ? 's' : ''}`);
      });
    } else {
      ctx.openSamplePicker();
    }
  };
  strip.append(thumb, meta, btn);
  return strip;
}

function makeSliderField(
  label: string,
  min: number,
  max: number,
  value: number,
  unit: string,
  onInput: (val: number) => void,
  step = 1
): { root: HTMLElement; setVal: (v: number) => void } {
  const root = el('div', 'pe-field');
  const row = el('div', 'pe-field-row');
  const name = el('span', undefined, label);
  const valEl = el('span', undefined, `${value}${unit}`);
  row.append(name, valEl);
  const input = el('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.oninput = () => {
    const v = Number(input.value);
    valEl.textContent = `${v}${unit}`;
    onInput(v);
  };
  root.append(row, input);
  return {
    root,
    setVal: (v: number) => {
      input.value = String(v);
      valEl.textContent = `${v}${unit}`;
    },
  };
}

function makeActionBtn(label: string, onClick: () => void, primary = true): HTMLButtonElement {
  const btn = el('button', primary ? 'pe-cta-btn is-primary' : 'pe-cta-btn', label);
  btn.type = 'button';
  btn.onclick = onClick;
  return btn;
}

function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'picedit';
}

function extForMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

function createFitCanvas(img: HTMLImageElement, maxDim = 900): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export async function renderToolScreen(toolId: ToolId, ctx: ToolHostContext): Promise<void> {
  switch (toolId) {
    case 'compress': return renderCompress(ctx);
    case 'resize': return renderResize(ctx);
    case 'crop': return renderCrop(ctx);
    case 'convert': return renderConvert(ctx);
    case 'pdf': return renderPdf(ctx);
    case 'exif': return renderExif(ctx);
    case 'adjust': return renderAdjust(ctx);
    case 'bgremove': return renderBgRemove(ctx);
    case 'watermark': return renderWatermark(ctx);
    case 'markup': return renderMarkup(ctx);
    case 'stitch': return renderStitch(ctx);
    case 'split': return renderSplit(ctx);
    case 'collage': return renderCollage(ctx);
    case 'passport': return renderPassport(ctx);
  }
}

// ---------------- 1. COMPRESS ----------------
async function renderCompress(ctx: ToolHostContext) {
  const img = await ctx.loadImg(ctx.photo.src);
  const work = createFitCanvas(img, 1080);

  let mode: 'quality' | 'target' = 'quality';
  let format: 'image/jpeg' | 'image/webp' = 'image/jpeg';
  let quality = ctx.prefs.defaultQuality;
  let targetKb = Math.max(20, Math.round(ctx.photo.bytes / 1024 * 0.55));
  let latestBlob: Blob | null = null;
  let previewUrl = '';
  let timer = 0;

  ctx.registerCleanup(() => {
    clearTimeout(timer);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  });

  const stage = el('div', 'pe-stage');
  const previewImg = el('img');
  previewImg.src = ctx.photo.src;
  previewImg.alt = 'Compression preview';
  stage.append(previewImg);

  const statCard = el('div', 'pe-card');
  const statRow = el('div', 'pe-stat-row');
  const sizeText = el('span', undefined, 'Estimating…');
  const deltaText = el('span', 'pe-stat-good', '');
  statRow.append(sizeText, deltaText);
  statCard.append(statRow);

  const ctrlCard = el('div', 'pe-card');
  const modeSeg = el('div', 'pe-seg');
  const qTab = el('button', 'is-active', 'Quality');
  const tTab = el('button', undefined, 'Target size');
  modeSeg.append(qTab, tTab);

  const fmtRow = el('div', 'pe-chip-row');
  fmtRow.style.margin = '10px 0';
  const jpgChip = el('button', 'pe-chip is-active', 'JPG');
  const webpChip = el('button', 'pe-chip', 'WebP');
  fmtRow.append(jpgChip, webpChip);

  const qSlider = makeSliderField('Quality', 10, 100, quality, '%', (v) => {
    quality = v;
    schedule();
  });
  const tSlider = makeSliderField('Target', 10, 300, Math.min(300, targetKb), ' KB', (v) => {
    targetKb = v;
    schedule();
  });
  tSlider.root.hidden = true;

  ctrlCard.append(modeSeg, fmtRow, qSlider.root, tSlider.root);
  ctx.body.append(makePhotoStrip(ctx), stage, statCard, ctrlCard);

  const runEstimate = async () => {
    let blob: Blob;
    let usedQ = quality;
    if (mode === 'target') {
      const targetBytes = targetKb * 1024;
      let lo = 10;
      let hi = 95;
      blob = await canvasToBlob(work, format, 0.5);
      for (let i = 0; i < 6; i++) {
        const mid = Math.round((lo + hi) / 2);
        const test = await canvasToBlob(work, format, mid / 100);
        if (test.size <= targetBytes) {
          blob = test;
          usedQ = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
          if (i === 0) blob = test;
        }
      }
    } else {
      blob = await canvasToBlob(work, format, quality / 100);
    }
    latestBlob = blob;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    previewImg.src = previewUrl;
    const saved = Math.round((1 - blob.size / Math.max(1, ctx.photo.bytes)) * 100);
    sizeText.textContent = `${formatBytes(ctx.photo.bytes)} → ${formatBytes(blob.size)}`;
    deltaText.className = saved >= 0 ? 'pe-stat-good' : 'pe-stat-warn';
    deltaText.textContent = saved >= 0 ? `${saved}% smaller${mode === 'target' ? ` (Q${usedQ})` : ''}` : `+${Math.abs(saved)}% larger`;
  };

  const schedule = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => void runEstimate(), 80);
  };

  qTab.onclick = () => {
    mode = 'quality';
    qTab.classList.add('is-active');
    tTab.classList.remove('is-active');
    qSlider.root.hidden = false;
    tSlider.root.hidden = true;
    schedule();
  };
  tTab.onclick = () => {
    mode = 'target';
    tTab.classList.add('is-active');
    qTab.classList.remove('is-active');
    qSlider.root.hidden = true;
    tSlider.root.hidden = false;
    schedule();
  };
  jpgChip.onclick = () => {
    format = 'image/jpeg';
    jpgChip.classList.add('is-active');
    webpChip.classList.remove('is-active');
    schedule();
  };
  webpChip.onclick = () => {
    format = 'image/webp';
    webpChip.classList.add('is-active');
    jpgChip.classList.remove('is-active');
    schedule();
  };

  ctx.footer.append(
    makeActionBtn('Save compressed copy', async () => {
      await runEstimate();
      if (!latestBlob) return;
      ctx.showResult({
        toolId: 'compress',
        title: 'Compressed',
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(latestBlob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: latestBlob.size,
        beforeDims: `${ctx.photo.width} × ${ctx.photo.height}`,
        afterDims: `${work.width} × ${work.height}`,
        downloadName: `${baseName(ctx.photo.name)}_compressed.${extForMime(format)}`,
        mime: format,
        blob: latestBlob,
      });
    })
  );
  void runEstimate();
}

// ---------------- 2. RESIZE ----------------
async function renderResize(ctx: ToolHostContext) {
  const img = await ctx.loadImg(ctx.photo.src);
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;

  let mode: 'px' | 'pct' = 'px';
  let fit: FitMode = 'FIT';
  let keepAspect = true;
  let targetW = Math.min(sw, 1080);
  let targetH = resizeFromPixels(sw, sh, targetW, null, true, true).height;
  let percent = 75;

  const stage = el('div', 'pe-stage');
  const canvas = el('canvas');
  stage.append(canvas);

  const info = el('div', 'pe-card');
  const infoRow = el('div', 'pe-stat-row');
  const dimReadout = el('span', 'pe-stat-good', '');
  infoRow.append(el('span', undefined, `Original ${sw} × ${sh}`), dimReadout);
  info.append(infoRow);

  const ctrl = el('div', 'pe-card');
  const seg = el('div', 'pe-seg');
  const pxBtn = el('button', 'is-active', 'Pixels');
  const pctBtn = el('button', undefined, 'Percent');
  seg.append(pxBtn, pctBtn);

  const pxPane = el('div');
  pxPane.style.marginTop = '10px';
  const grid = el('div', 'pe-grid-2');
  const wField = el('div', 'pe-field');
  wField.append(el('span', undefined, 'Width'));
  const wInput = el('input');
  wInput.type = 'number';
  wInput.min = '16';
  wInput.max = '4096';
  wInput.value = String(targetW);
  wField.append(wInput);
  const hField = el('div', 'pe-field');
  hField.append(el('span', undefined, 'Height'));
  const hInput = el('input');
  hInput.type = 'number';
  hInput.min = '16';
  hInput.max = '4096';
  hInput.value = String(targetH);
  hField.append(hInput);
  grid.append(wField, hField);

  const lockRow = el('div', 'pe-chip-row');
  lockRow.style.marginTop = '8px';
  const lockBtn = el('button', 'pe-chip is-active', 'Lock ratio: On');
  const fitBtns: Record<FitMode, HTMLButtonElement> = {
    FIT: el('button', 'pe-chip is-active', 'Fit'),
    FILL: el('button', 'pe-chip', 'Fill'),
    STRETCH: el('button', 'pe-chip', 'Stretch'),
  };
  lockRow.append(lockBtn, fitBtns.FIT, fitBtns.FILL, fitBtns.STRETCH);
  pxPane.append(grid, lockRow);

  const pctPane = el('div');
  pctPane.style.marginTop = '10px';
  pctPane.hidden = true;
  const pctSlider = makeSliderField('Scale', 10, 100, percent, '%', (v) => {
    percent = v;
    updatePreview();
  });
  pctPane.append(pctSlider.root);

  const presetsWrap = el('div', 'pe-card');
  presetsWrap.append(el('div', 'pe-card-title', 'Presets'));
  const presetRow = el('div', 'pe-chip-scroll');
  for (const p of RESIZE_PRESETS) {
    const chip = el('button', 'pe-chip', `${p.name} (${p.width}×${p.height})`);
    chip.onclick = () => {
      mode = 'px';
      pxBtn.classList.add('is-active');
      pctBtn.classList.remove('is-active');
      pxPane.hidden = false;
      pctPane.hidden = true;
      targetW = p.width;
      targetH = p.height;
      wInput.value = String(targetW);
      hInput.value = String(targetH);
      updatePreview();
    };
    presetRow.append(chip);
  }
  presetsWrap.append(presetRow);

  ctrl.append(seg, pxPane, pctPane);
  ctx.body.append(makePhotoStrip(ctx), stage, info, ctrl, presetsWrap);

  const drawOutput = (maxSide?: number) => {
    const out = mode === 'pct'
      ? resizeFromPercent(sw, sh, percent, false)
      : { width: Math.max(16, Math.min(4096, Number(wInput.value) || sw)), height: Math.max(16, Math.min(4096, Number(hInput.value) || sh)) };
    const plan = mode === 'pct'
      ? { scaleWidth: out.width, scaleHeight: out.height, cropRect: null, outputWidth: out.width, outputHeight: out.height }
      : computeFitPlan(sw, sh, out.width, out.height, fit);

    const previewScale = maxSide ? Math.min(1, maxSide / Math.max(plan.outputWidth, plan.outputHeight)) : 1;
    const c = maxSide ? canvas : document.createElement('canvas');
    c.width = Math.max(1, Math.round(plan.outputWidth * previewScale));
    c.height = Math.max(1, Math.round(plan.outputHeight * previewScale));
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    if (plan.cropRect) {
      const r = plan.cropRect;
      g.drawImage(img, r.left * sw, r.top * sh, (r.right - r.left) * sw, (r.bottom - r.top) * sh, 0, 0, c.width, c.height);
    } else {
      g.drawImage(img, 0, 0, c.width, c.height);
    }
    return { canvas: c, plan };
  };

  const updatePreview = () => {
    const { plan } = drawOutput(420);
    dimReadout.textContent = `→ ${plan.outputWidth} × ${plan.outputHeight} px`;
  };

  wInput.oninput = () => {
    const w = Math.max(16, Math.min(4096, Number(wInput.value) || sw));
    targetW = w;
    if (keepAspect) {
      targetH = resizeFromPixels(sw, sh, w, null, true, true).height;
      hInput.value = String(targetH);
    }
    updatePreview();
  };
  hInput.oninput = () => {
    const h = Math.max(16, Math.min(4096, Number(hInput.value) || sh));
    targetH = h;
    if (keepAspect) {
      targetW = resizeFromPixels(sw, sh, null, h, true, true).width;
      wInput.value = String(targetW);
    }
    updatePreview();
  };
  lockBtn.onclick = () => {
    keepAspect = !keepAspect;
    lockBtn.textContent = `Lock ratio: ${keepAspect ? 'On' : 'Off'}`;
    lockBtn.classList.toggle('is-active', keepAspect);
  };
  (['FIT', 'FILL', 'STRETCH'] as FitMode[]).forEach((m) => {
    fitBtns[m].onclick = () => {
      fit = m;
      (['FIT', 'FILL', 'STRETCH'] as FitMode[]).forEach((k) => fitBtns[k].classList.toggle('is-active', k === m));
      updatePreview();
    };
  });
  pxBtn.onclick = () => {
    mode = 'px';
    pxBtn.classList.add('is-active');
    pctBtn.classList.remove('is-active');
    pxPane.hidden = false;
    pctPane.hidden = true;
    updatePreview();
  };
  pctBtn.onclick = () => {
    mode = 'pct';
    pctBtn.classList.add('is-active');
    pxBtn.classList.remove('is-active');
    pctPane.hidden = false;
    pxPane.hidden = true;
    updatePreview();
  };

  ctx.footer.append(
    makeActionBtn('Save resized copy', async () => {
      const { canvas: outCanvas, plan } = drawOutput();
      const blob = await canvasToBlob(outCanvas, 'image/jpeg', ctx.prefs.defaultQuality / 100);
      ctx.showResult({
        toolId: 'resize',
        title: 'Resized',
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${sw} × ${sh}`,
        afterDims: `${plan.outputWidth} × ${plan.outputHeight}`,
        downloadName: `${baseName(ctx.photo.name)}_${plan.outputWidth}x${plan.outputHeight}.jpg`,
        mime: 'image/jpeg',
        blob,
      });
    })
  );
  updatePreview();
}

// ---------------- 3. CROP & ROTATE ----------------
async function renderCrop(ctx: ToolHostContext) {
  const img = await ctx.loadImg(ctx.photo.src);
  let rotSteps = 0;
  let flipH = false;
  let flipV = false;
  let aspect: number | null = null;
  let rect: NormalizedRect = { left: 0.08, top: 0.08, right: 0.92, bottom: 0.92 };

  const stage = el('div', 'pe-stage is-tall');
  const canvas = el('canvas');
  stage.append(canvas);

  const infoCard = el('div', 'pe-card');
  const infoRow = el('div', 'pe-stat-row');
  const dimText = el('span', 'pe-stat-good', '');
  infoRow.append(el('span', undefined, 'Drag frame or corners'), dimText);
  infoCard.append(infoRow);

  const ratioCard = el('div', 'pe-card');
  ratioCard.append(el('div', 'pe-card-title', 'Aspect ratio'));
  const ratioRow = el('div', 'pe-chip-scroll');

  const xformCard = el('div', 'pe-card');
  const xformRow = el('div', 'pe-chip-row');
  const rotL = el('button', 'pe-chip', '↺ 90°');
  const rotR = el('button', 'pe-chip', '↻ 90°');
  const fhBtn = el('button', 'pe-chip', 'Flip H');
  const fvBtn = el('button', 'pe-chip', 'Flip V');
  const resetBtn = el('button', 'pe-chip', 'Reset');
  xformRow.append(rotL, rotR, fhBtn, fvBtn, resetBtn);
  xformCard.append(xformRow);

  ctx.body.append(makePhotoStrip(ctx), stage, infoCard, ratioCard, xformCard);

  const buildTransformed = (maxDim: number): HTMLCanvasElement => {
    const swap = rotSteps % 2 === 1;
    const tw = swap ? img.naturalHeight : img.naturalWidth;
    const th = swap ? img.naturalWidth : img.naturalHeight;
    const sc = Math.min(1, maxDim / Math.max(tw, th));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(tw * sc));
    c.height = Math.max(1, Math.round(th * sc));
    const g = c.getContext('2d')!;
    g.translate(c.width / 2, c.height / 2);
    g.rotate((rotSteps * Math.PI) / 2);
    g.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    const dw = img.naturalWidth * sc;
    const dh = img.naturalHeight * sc;
    g.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    return c;
  };

  let transformed = buildTransformed(420);
  const draw = () => {
    canvas.width = transformed.width;
    canvas.height = transformed.height;
    const g = canvas.getContext('2d')!;
    g.drawImage(transformed, 0, 0);

    const x = rect.left * canvas.width;
    const y = rect.top * canvas.height;
    const w = (rect.right - rect.left) * canvas.width;
    const h = (rect.bottom - rect.top) * canvas.height;

    g.fillStyle = 'rgba(0,0,0,0.52)';
    g.fillRect(0, 0, canvas.width, y);
    g.fillRect(0, y + h, canvas.width, canvas.height - (y + h));
    g.fillRect(0, y, x, h);
    g.fillRect(x + w, y, canvas.width - (x + w), h);

    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + w / 3, y); g.lineTo(x + w / 3, y + h);
    g.moveTo(x + (2 * w) / 3, y); g.lineTo(x + (2 * w) / 3, y + h);
    g.moveTo(x, y + h / 3); g.lineTo(x + w, y + h / 3);
    g.moveTo(x, y + (2 * h) / 3); g.lineTo(x + w, y + (2 * h) / 3);
    g.stroke();

    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 2.5;
    g.strokeRect(x, y, w, h);

    // Coral viewfinder corners
    const cl = Math.min(20, w * 0.25, h * 0.25);
    g.strokeStyle = '#F45F3C';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, y + cl); g.lineTo(x, y); g.lineTo(x + cl, y);
    g.moveTo(x + w - cl, y); g.lineTo(x + w, y); g.lineTo(x + w, y + cl);
    g.moveTo(x, y + h - cl); g.lineTo(x, y + h); g.lineTo(x + cl, y + h);
    g.moveTo(x + w - cl, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y + h - cl);
    g.stroke();

    const swap = rotSteps % 2 === 1;
    const pr = toPixelRect(swap ? img.naturalHeight : img.naturalWidth, swap ? img.naturalWidth : img.naturalHeight, rect);
    dimText.textContent = `${pr.width} × ${pr.height} px`;
  };

  let dragging: { handle: CropHandle; startX: number; startY: number; startRect: NormalizedRect } | null = null;
  const pickHandle = (nx: number, ny: number): CropHandle => {
    const t = 0.08;
    const nearL = Math.abs(nx - rect.left) < t;
    const nearR = Math.abs(nx - rect.right) < t;
    const nearT = Math.abs(ny - rect.top) < t;
    const nearB = Math.abs(ny - rect.bottom) < t;
    if (nearL && nearT) return 'TOP_LEFT';
    if (nearR && nearT) return 'TOP_RIGHT';
    if (nearL && nearB) return 'BOTTOM_LEFT';
    if (nearR && nearB) return 'BOTTOM_RIGHT';
    if (nearL) return 'LEFT';
    if (nearR) return 'RIGHT';
    if (nearT) return 'TOP';
    if (nearB) return 'BOTTOM';
    return 'BODY';
  };
  canvas.onpointerdown = (e) => {
    const b = canvas.getBoundingClientRect();
    const nx = (e.clientX - b.left) / b.width;
    const ny = (e.clientY - b.top) / b.height;
    dragging = { handle: pickHandle(nx, ny), startX: nx, startY: ny, startRect: { ...rect } };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!dragging) return;
    const b = canvas.getBoundingClientRect();
    const nx = (e.clientX - b.left) / b.width;
    const ny = (e.clientY - b.top) / b.height;
    rect = dragCropRect(dragging.startRect, dragging.handle, nx - dragging.startX, ny - dragging.startY, transformed.width, transformed.height, aspect);
    draw();
  };
  const endDrag = () => { dragging = null; };
  canvas.onpointerup = endDrag;
  canvas.onpointercancel = endDrag;

  const ratioChips: HTMLButtonElement[] = [];
  CROP_RATIOS.forEach((opt, idx) => {
    const chip = el('button', idx === 0 ? 'pe-chip is-active' : 'pe-chip', opt.label);
    chip.onclick = () => {
      ratioChips.forEach((c) => c.classList.toggle('is-active', c === chip));
      aspect = opt.id === 'ORIGINAL' ? transformed.width / transformed.height : opt.ratio;
      rect = centeredRectForAspect(transformed.width, transformed.height, aspect);
      draw();
    };
    ratioChips.push(chip);
    ratioRow.append(chip);
  });
  ratioCard.append(ratioRow);

  const rebuild = () => {
    transformed = buildTransformed(420);
    rect = aspect ? centeredRectForAspect(transformed.width, transformed.height, aspect) : rect;
    draw();
  };
  rotL.onclick = () => { rotSteps = (rotSteps + 3) % 4; rebuild(); };
  rotR.onclick = () => { rotSteps = (rotSteps + 1) % 4; rebuild(); };
  fhBtn.onclick = () => { flipH = !flipH; fhBtn.classList.toggle('is-active', flipH); rebuild(); };
  fvBtn.onclick = () => { flipV = !flipV; fvBtn.classList.toggle('is-active', flipV); rebuild(); };
  resetBtn.onclick = () => {
    rotSteps = 0; flipH = false; flipV = false; aspect = null;
    fhBtn.classList.remove('is-active');
    fvBtn.classList.remove('is-active');
    ratioChips.forEach((c, i) => c.classList.toggle('is-active', i === 0));
    rect = { left: 0.08, top: 0.08, right: 0.92, bottom: 0.92 };
    rebuild();
  };

  ctx.footer.append(
    makeActionBtn('Apply crop', async () => {
      const full = buildTransformed(1600);
      const pr = toPixelRect(full.width, full.height, rect);
      const out = document.createElement('canvas');
      out.width = pr.width;
      out.height = pr.height;
      out.getContext('2d')!.drawImage(full, pr.left, pr.top, pr.width, pr.height, 0, 0, pr.width, pr.height);
      const blob = await canvasToBlob(out, 'image/jpeg', ctx.prefs.defaultQuality / 100);
      ctx.showResult({
        toolId: 'crop',
        title: 'Cropped',
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${img.naturalWidth} × ${img.naturalHeight}`,
        afterDims: `${pr.width} × ${pr.height}`,
        downloadName: `${baseName(ctx.photo.name)}_cropped.jpg`,
        mime: 'image/jpeg',
        blob,
      });
    })
  );
  draw();
}

// ---------------- 4. CONVERT ----------------
async function renderConvert(ctx: ToolHostContext) {
  const img = await ctx.loadImg(ctx.photo.src);
  let targetFmt: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/png';
  let fillBg = '#FFFFFF';
  let quality = ctx.prefs.defaultQuality;

  const stage = el('div', 'pe-stage');
  const preview = el('img');
  preview.src = ctx.photo.src;
  stage.append(preview);

  const card = el('div', 'pe-card');
  card.append(el('div', 'pe-card-title', 'Output format'));
  const seg = el('div', 'pe-seg');
  const btns = {
    'image/jpeg': el('button', undefined, 'JPG'),
    'image/png': el('button', 'is-active', 'PNG'),
    'image/webp': el('button', undefined, 'WebP'),
  };
  seg.append(btns['image/jpeg'], btns['image/png'], btns['image/webp']);

  const bgWrap = el('div');
  bgWrap.style.marginTop = '10px';
  bgWrap.hidden = true;
  bgWrap.append(el('div', 'pe-card-title', 'Transparency fill'));
  const swatches = el('div', 'pe-swatch-row');
  ['#FFFFFF', '#000000', '#808080'].forEach((hex, i) => {
    const sw = el('button', i === 0 ? 'pe-swatch is-active' : 'pe-swatch');
    sw.style.background = hex;
    sw.title = hex;
    sw.onclick = () => {
      fillBg = hex;
      swatches.querySelectorAll('.pe-swatch').forEach((s) => s.classList.toggle('is-active', s === sw));
    };
    swatches.append(sw);
  });
  bgWrap.append(swatches);

  const qSlider = makeSliderField('Quality', 10, 100, quality, '%', (v) => { quality = v; });
  qSlider.root.style.marginTop = '10px';
  qSlider.root.hidden = true;

  card.append(seg, bgWrap, qSlider.root);
  ctx.body.append(makePhotoStrip(ctx), stage, card);

  (Object.keys(btns) as Array<keyof typeof btns>).forEach((fmt) => {
    btns[fmt].onclick = () => {
      targetFmt = fmt;
      (Object.keys(btns) as Array<keyof typeof btns>).forEach((k) => btns[k].classList.toggle('is-active', k === fmt));
      bgWrap.hidden = fmt !== 'image/jpeg';
      qSlider.root.hidden = fmt === 'image/png';
    };
  });

  ctx.footer.append(
    makeActionBtn('Convert photo', async () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext('2d')!;
      if (targetFmt === 'image/jpeg') {
        g.fillStyle = fillBg;
        g.fillRect(0, 0, c.width, c.height);
      }
      g.drawImage(img, 0, 0);
      const blob = await canvasToBlob(c, targetFmt, targetFmt === 'image/png' ? 1 : quality / 100);
      const ext = extForMime(targetFmt);
      ctx.showResult({
        toolId: 'convert',
        title: `Converted to ${ext.toUpperCase()}`,
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${c.width} × ${c.height}`,
        afterDims: `${ext.toUpperCase()} · ${c.width} × ${c.height}`,
        downloadName: `${baseName(ctx.photo.name)}.${ext}`,
        mime: targetFmt,
        blob,
      });
    })
  );
}

// ---------------- 5. PDF ----------------
async function renderPdf(ctx: ToolHostContext) {
  let pageSize: PdfPageSize = 'A4';
  let orientation: PdfOrientation = 'AUTO';
  let margin: PdfMargin = 'SMALL';
  const items: PhotoItem[] = [...ctx.queue];

  const queueCard = el('div', 'pe-card');
  const queueHeader = el('div', 'pe-stat-row');
  const countLabel = el('span', undefined, `${items.length} page${items.length === 1 ? '' : 's'}`);
  const addBtn = el('button', 'pe-link-pill', '+ Add photo');
  queueHeader.append(countLabel, addBtn);
  const strip = el('div', 'pe-queue-strip');
  queueCard.append(queueHeader, strip);

  const previewCard = el('div', 'pe-card');
  const pageBox = el('div');
  pageBox.style.cssText = 'background:#fff;border-radius:8px;aspect-ratio:210/297;max-height:175px;margin:4px auto 0;display:grid;place-items:center;padding:10px;box-shadow:0 4px 12px rgba(0,0,0,.25);';
  const pageImg = el('img');
  pageImg.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;border-radius:2px;';
  pageBox.append(pageImg);
  previewCard.append(el('div', 'pe-card-title', 'Page 1 preview'), pageBox);

  const opts = el('div', 'pe-card');
  const mkSeg = <T extends string>(title: string, choices: [T, string][], initial: T, onSet: (v: T) => void) => {
    opts.append(el('div', 'pe-card-title', title));
    const seg = el('div', 'pe-seg');
    seg.style.marginBottom = '10px';
    const bs = choices.map(([v, lbl]) => {
      const b = el('button', v === initial ? 'is-active' : undefined, lbl);
      b.onclick = () => {
        onSet(v);
        bs.forEach((x) => x.classList.toggle('is-active', x === b));
        refreshPreview();
      };
      seg.append(b);
      return b;
    });
    opts.append(seg);
  };
  mkSeg<PdfPageSize>('Page size', [['A4', 'A4'], ['LETTER', 'Letter'], ['FIT', 'Fit']], pageSize, (v) => { pageSize = v; });
  mkSeg<PdfOrientation>('Orientation', [['AUTO', 'Auto'], ['PORTRAIT', 'Portrait'], ['LANDSCAPE', 'Landscape']], orientation, (v) => { orientation = v; });
  mkSeg<PdfMargin>('Margin', [['NONE', 'None'], ['SMALL', 'Small'], ['NORMAL', 'Normal']], margin, (v) => { margin = v; });

  ctx.body.append(queueCard, previewCard, opts);

  const refreshPreview = () => {
    countLabel.textContent = `${items.length} page${items.length === 1 ? '' : 's'}`;
    strip.innerHTML = '';
    items.forEach((it, idx) => {
      const th = el('div', 'pe-queue-thumb');
      const im = el('img');
      im.src = it.src;
      th.append(im);
      if (items.length > 1) {
        const rm = el('button', 'pe-queue-remove', '×');
        rm.onclick = () => { items.splice(idx, 1); refreshPreview(); };
        th.append(rm);
      }
      strip.append(th);
    });
    pageImg.src = items[0]?.src ?? ctx.photo.src;
    pageBox.style.padding = margin === 'NONE' ? '0' : margin === 'SMALL' ? '8px' : '16px';
    const land = orientation === 'LANDSCAPE' || (orientation === 'AUTO' && (items[0]?.width ?? 1) > (items[0]?.height ?? 1));
    pageBox.style.aspectRatio = pageSize === 'FIT'
      ? `${items[0]?.width ?? 4}/${items[0]?.height ?? 3}`
      : pageSize === 'LETTER'
        ? (land ? '11/8.5' : '8.5/11')
        : (land ? '297/210' : '210/297');
  };

  addBtn.onclick = () => {
    ctx.pickPhotos(true, (added) => {
      items.push(...added);
      refreshPreview();
    });
  };

  ctx.footer.append(
    makeActionBtn('Create & download PDF', async () => {
      const pages = [];
      for (const item of items) {
        const im = await ctx.loadImg(item.src);
        const c = createFitCanvas(im, 1400);
        const blob = await canvasToBlob(c, 'image/jpeg', 0.88);
        pages.push({ jpegBytes: new Uint8Array(await blob.arrayBuffer()), widthPx: c.width, heightPx: c.height });
      }
      const pdfBlob = buildPdfFromJpegs(pages, pageSize, orientation, margin);
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${ctx.prefs.outputFolder || 'PicEdit'}_pages.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      ctx.toast(`Saved ${pages.length}-page PDF (${formatBytes(pdfBlob.size)})`);
    })
  );
  refreshPreview();
}

// ---------------- 6. EXIF ----------------
async function renderExif(ctx: ToolHostContext) {
  const info = inspectExif(ctx.photo);
  let mode: 'all' | 'gps' = 'all';

  const card = el('div', 'pe-card');
  card.append(el('div', 'pe-card-title', 'Detected metadata'));
  const kv = (k: string, v: string) => {
    const r = el('div', 'pe-exif-kv');
    r.append(el('span', undefined, k), el('span', undefined, v));
    return r;
  };
  card.append(
    kv('Format', info.format),
    kv('Dimensions', `${ctx.photo.width} × ${ctx.photo.height} px`),
    kv('File size', formatBytes(ctx.photo.bytes)),
    kv('EXIF header', info.hasExif ? 'Present' : 'None'),
    kv('Location (GPS)', info.hasGps ? 'GPS found' : 'No GPS'),
    kv('XMP block', info.hasXmp ? 'Present' : 'None'),
    ...(info.make || info.model ? [kv('Camera', `${info.make ?? ''} ${info.model ?? ''}`.trim())] : []),
    ...(info.dateTime ? [kv('Date taken', info.dateTime)] : []),
    ...(info.orientation ? [kv('Orientation', String(info.orientation))] : [])
  );
  if (info.note) card.append(el('p', 'pe-note', info.note));

  const optCard = el('div', 'pe-card');
  optCard.append(el('div', 'pe-card-title', 'Remove'));
  const seg = el('div', 'pe-seg');
  const allBtn = el('button', 'is-active', 'All metadata');
  const gpsBtn = el('button', undefined, 'GPS + XMP');
  seg.append(allBtn, gpsBtn);
  const note = el('p', 'pe-note', 'Originals stay unchanged. Browser re-encode writes a clean copy without EXIF headers.');
  optCard.append(seg, note);

  allBtn.onclick = () => { mode = 'all'; allBtn.classList.add('is-active'); gpsBtn.classList.remove('is-active'); };
  gpsBtn.onclick = () => { mode = 'gps'; gpsBtn.classList.add('is-active'); allBtn.classList.remove('is-active'); };

  ctx.body.append(makePhotoStrip(ctx), card, optCard);

  ctx.footer.append(
    makeActionBtn('Save clean copy', async () => {
      const im = await ctx.loadImg(ctx.photo.src);
      const c = document.createElement('canvas');
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      c.getContext('2d')!.drawImage(im, 0, 0);
      const mime = ctx.photo.mime === 'image/png' ? 'image/png' : 'image/jpeg';
      const blob = await canvasToBlob(c, mime, 0.94);
      ctx.showResult({
        toolId: 'exif',
        title: mode === 'all' ? 'Metadata removed' : 'GPS & XMP stripped',
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${c.width} × ${c.height}`,
        afterDims: 'Clean copy (no EXIF)',
        downloadName: `${baseName(ctx.photo.name)}_clean.${extForMime(mime)}`,
        mime,
        blob,
        note: mode === 'gps' ? 'Note: browser Canvas export strips all metadata blocks; Android keeps camera/date tags.' : undefined,
      });
    })
  );
}

// ---------------- 7. ADJUST (exact AdjustmentMath 4x5 matrix + 256-LUT) ----------------
async function renderAdjust(ctx: ToolHostContext) {
  const img = await ctx.loadImg(ctx.photo.src);
  const srcCanvas = createFitCanvas(img, 540);
  const srcPixels = srcCanvas.getContext('2d')!.getImageData(0, 0, srcCanvas.width, srcCanvas.height);

  let spec: AdjustmentSpec = { ...DEFAULT_ADJUSTMENT };
  let showingOriginal = false;

  const stage = el('div', 'pe-stage');
  const canvas = el('canvas');
  canvas.width = srcCanvas.width;
  canvas.height = srcCanvas.height;
  stage.append(canvas);

  const presetCard = el('div', 'pe-card');
  const pHead = el('div', 'pe-stat-row');
  pHead.append(el('div', 'pe-card-title', 'Filters'));
  const origBtn = el('button', 'pe-link-pill', 'Compare');
  pHead.append(origBtn);
  const presetRow = el('div', 'pe-chip-scroll');
  presetRow.style.marginTop = '6px';
  const presetBtns: HTMLButtonElement[] = [];

  const slidersCard = el('div', 'pe-card');
  const renderCanvas = () => {
    const g = canvas.getContext('2d')!;
    if (showingOriginal) {
      g.putImageData(srcPixels, 0, 0);
      return;
    }
    const r = resolveAdjustment(spec);
    const m = computeColorMatrixArray(r);
    const lut = buildToneLut(r.highlights, r.shadows);
    const out = new ImageData(new Uint8ClampedArray(srcPixels.data), srcPixels.width, srcPixels.height);
    const d = out.data;
    const hasTone = r.highlights !== 0 || r.shadows !== 0;

    for (let i = 0; i < d.length; i += 4) {
      const rr = d[i];
      const gg = d[i + 1];
      const bb = d[i + 2];
      let nr = m[0] * rr + m[1] * gg + m[2] * bb + m[4];
      let ng = m[5] * rr + m[6] * gg + m[7] * bb + m[9];
      let nb = m[10] * rr + m[11] * gg + m[12] * bb + m[14];
      if (hasTone) {
        nr = lut[Math.max(0, Math.min(255, Math.round(nr)))];
        ng = lut[Math.max(0, Math.min(255, Math.round(ng)))];
        nb = lut[Math.max(0, Math.min(255, Math.round(nb)))];
      }
      d[i] = nr;
      d[i + 1] = ng;
      d[i + 2] = nb;
    }
    g.putImageData(out, 0, 0);

    if (r.vignette > 0) {
      const rad = Math.hypot(canvas.width, canvas.height) * 0.55;
      const grad = g.createRadialGradient(
        canvas.width / 2, canvas.height / 2, rad * 0.35,
        canvas.width / 2, canvas.height / 2, rad
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${(r.vignette / 100) * 0.72})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
  };

  FILTER_PRESETS.forEach((p, idx) => {
    const b = el('button', idx === 0 ? 'pe-chip is-active' : 'pe-chip', p.label);
    b.onclick = () => {
      spec = { ...spec, presetId: p.id };
      presetBtns.forEach((x) => x.classList.toggle('is-active', x === b));
      renderCanvas();
    };
    presetBtns.push(b);
    presetRow.append(b);
  });
  presetCard.append(pHead, presetRow);

  const controls: Array<[keyof AdjustmentSpec, string, number, number]> = [
    ['brightness', 'Brightness', -100, 100],
    ['contrast', 'Contrast', -100, 100],
    ['saturation', 'Saturation', -100, 100],
    ['warmth', 'Warmth', -100, 100],
    ['tint', 'Tint', -100, 100],
    ['highlights', 'Highlights', -100, 100],
    ['shadows', 'Shadows', -100, 100],
    ['vignette', 'Vignette', 0, 100],
  ];
  const sliderRefs: Array<{ setVal: (v: number) => void }> = [];
  controls.forEach(([key, label, min, max]) => {
    const s = makeSliderField(label, min, max, spec[key] as number, '', (v) => {
      (spec as unknown as Record<string, number | string>)[key] = v;
      renderCanvas();
    });
    sliderRefs.push(s);
    slidersCard.append(s.root);
  });
  const reset = el('button', 'pe-chip', 'Reset all');
  reset.style.marginTop = '8px';
  reset.onclick = () => {
    spec = { ...DEFAULT_ADJUSTMENT };
    presetBtns.forEach((x, i) => x.classList.toggle('is-active', i === 0));
    sliderRefs.forEach((s) => s.setVal(0));
    renderCanvas();
  };
  slidersCard.append(reset);

  origBtn.onpointerdown = () => { showingOriginal = true; renderCanvas(); };
  origBtn.onpointerup = () => { showingOriginal = false; renderCanvas(); };
  origBtn.onpointerleave = () => { if (showingOriginal) { showingOriginal = false; renderCanvas(); } };

  ctx.body.append(makePhotoStrip(ctx), stage, presetCard, slidersCard);
  ctx.footer.append(
    makeActionBtn('Save adjusted photo', async () => {
      const blob = await canvasToBlob(canvas, 'image/jpeg', ctx.prefs.defaultQuality / 100);
      ctx.showResult({
        toolId: 'adjust',
        title: 'Adjusted',
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${ctx.photo.width} × ${ctx.photo.height}`,
        afterDims: `${canvas.width} × ${canvas.height}`,
        downloadName: `${baseName(ctx.photo.name)}_adjusted.jpg`,
        mime: 'image/jpeg',
        blob,
      });
    })
  );
  renderCanvas();
}

// ---------------- 8. BACKGROUND REMOVER (simulated cutout preview) ----------------
async function renderBgRemove(ctx: ToolHostContext) {
  let bg = 'transparent';
  const stage = el('div', 'pe-stage');
  const compare = el('div', 'pe-compare');
  compare.style.setProperty('--split', '50%');
  compare.style.height = '100%';
  const before = el('img');
  before.src = '/projects/picedit/pro_preview_bgremove_before.webp';
  const afterWrap = el('div', 'pe-compare-after');
  const afterBg = el('div');
  afterBg.style.cssText = 'position:absolute;inset:0;background:conic-gradient(#d8d8d8 25%,#f4f4f4 0 50%,#d8d8d8 0 75%,#f4f4f4 0) 0 0/16px 16px;';
  const after = el('img');
  after.src = '/projects/picedit/pro_preview_bgremove_after.webp';
  afterWrap.append(afterBg, after);
  const line = el('div', 'pe-compare-line');
  line.append(el('div', 'pe-compare-knob', '↔'));
  compare.append(before, afterWrap, line, el('span', 'pe-compare-tag is-left', 'Original'), el('span', 'pe-compare-tag is-right', 'Cutout'));
  stage.append(compare);

  const setSplit = (clientX: number) => {
    const r = compare.getBoundingClientRect();
    const pct = Math.max(4, Math.min(96, ((clientX - r.left) / r.width) * 100));
    compare.style.setProperty('--split', `${pct}%`);
  };
  let drag = false;
  compare.onpointerdown = (e) => { drag = true; compare.setPointerCapture(e.pointerId); setSplit(e.clientX); };
  compare.onpointermove = (e) => { if (drag) setSplit(e.clientX); };
  compare.onpointerup = () => { drag = false; };

  const card = el('div', 'pe-card');
  card.append(el('div', 'pe-card-title', 'Replacement background'));
  const swRow = el('div', 'pe-swatch-row');
  const choices: Array<[string, string, string]> = [
    ['transparent', 'Transparent', 'conic-gradient(#cfcfcf 25%,#f5f5f5 0 50%,#cfcfcf 0 75%,#f5f5f5 0) 0 0/10px 10px'],
    ['#FFFFFF', 'White', '#FFFFFF'],
    ['#0A0A0A', 'Obsidian', '#0A0A0A'],
    ['#F45F3C', 'Coral', '#F45F3C'],
    ['linear-gradient(135deg,#C4AEFF,#FFACCF)', 'Pastel', 'linear-gradient(135deg,#C4AEFF,#FFACCF)'],
  ];
  choices.forEach(([val, lbl, css], i) => {
    const b = el('button', i === 0 ? 'pe-swatch is-active' : 'pe-swatch');
    b.title = lbl;
    b.style.background = css;
    b.onclick = () => {
      bg = val;
      afterBg.style.background = css;
      swRow.querySelectorAll('.pe-swatch').forEach((s) => s.classList.toggle('is-active', s === b));
    };
    swRow.append(b);
  });
  card.append(swRow);
  const noteCard = el('div', 'pe-card');
  noteCard.append(
    el('div', 'pe-card-title', 'Offline ONNX note'),
    el('p', 'pe-note', 'On Android, PicEdit runs the bundled u2netp.onnx model locally with ONNX Runtime (no uploads). The model weights are omitted from this portfolio repo, so this web preview demonstrates the cutout using the app’s bundled sample sneaker asset.')
  );
  ctx.body.append(stage, card, noteCard);

  ctx.footer.append(
    makeActionBtn('Export demo cutout', async () => {
      const cutImg = await ctx.loadImg('/projects/picedit/pro_preview_bgremove_after.webp');
      const c = document.createElement('canvas');
      c.width = cutImg.naturalWidth;
      c.height = cutImg.naturalHeight;
      const g = c.getContext('2d')!;
      if (bg !== 'transparent') {
        g.fillStyle = bg.startsWith('linear') ? '#C4AEFF' : bg;
        g.fillRect(0, 0, c.width, c.height);
      }
      g.drawImage(cutImg, 0, 0);
      const blob = await canvasToBlob(c, 'image/png', 1);
      ctx.showResult({
        toolId: 'bgremove',
        title: 'Cutout demo saved',
        beforeSrc: '/projects/picedit/pro_preview_bgremove_before.webp',
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: 17426,
        afterBytes: blob.size,
        beforeDims: `${c.width} × ${c.height}`,
        afterDims: `PNG · ${c.width} × ${c.height}`,
        downloadName: 'picedit_bgremove_demo.png',
        mime: 'image/png',
        blob,
      });
    })
  );
}

// ---------------- 9. WATERMARK ----------------
async function renderWatermark(ctx: ToolHostContext) {
  const img = await ctx.loadImg(ctx.photo.src);
  let text = '© PicEdit';
  let font: 'sans' | 'serif' | 'mono' = 'sans';
  let mode: 'single' | 'tile' = 'single';
  let anchor = 'BR';
  let opacity = 75;
  let sizePct = 6;
  let rotation = 0;
  let color = '#FFFFFF';
  let outline = true;

  const stage = el('div', 'pe-stage');
  const canvas = el('canvas');
  stage.append(canvas);

  const render = (targetCanvas: HTMLCanvasElement, full = false) => {
    const sc = full ? 1 : Math.min(1, 520 / Math.max(img.naturalWidth, img.naturalHeight));
    targetCanvas.width = Math.max(1, Math.round(img.naturalWidth * sc));
    targetCanvas.height = Math.max(1, Math.round(img.naturalHeight * sc));
    const g = targetCanvas.getContext('2d')!;
    g.drawImage(img, 0, 0, targetCanvas.width, targetCanvas.height);
    if (!text.trim()) return;
    const shortSide = Math.min(targetCanvas.width, targetCanvas.height);
    const fs = Math.max(12, Math.round(shortSide * (sizePct / 100)));
    const family = font === 'serif' ? 'Georgia, serif' : font === 'mono' ? 'monospace' : 'Roboto, sans-serif';
    g.font = `700 ${fs}px ${family}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.globalAlpha = opacity / 100;
    const drawStamp = (cx: number, cy: number) => {
      g.save();
      g.translate(cx, cy);
      g.rotate((rotation * Math.PI) / 180);
      if (outline) {
        g.strokeStyle = color === '#141414' ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.68)';
        g.lineWidth = Math.max(2, fs * 0.14);
        g.lineJoin = 'round';
        g.strokeText(text, 0, 0);
      }
      g.fillStyle = color;
      g.fillText(text, 0, 0);
      g.restore();
    };
    if (mode === 'tile') {
      const stepX = Math.max(fs * 3.8, targetCanvas.width / 3);
      const stepY = Math.max(fs * 2.6, targetCanvas.height / 3);
      for (let y = stepY * 0.45; y < targetCanvas.height; y += stepY) {
        for (let x = stepX * 0.45; x < targetCanvas.width; x += stepX) drawStamp(x, y);
      }
    } else {
      const m = shortSide * 0.08 + fs * 0.5;
      const mx = targetCanvas.width - m;
      const my = targetCanvas.height - m;
      const cx = anchor.includes('L') ? m : anchor.includes('R') ? mx : targetCanvas.width / 2;
      const cy = anchor.startsWith('T') ? m : anchor.startsWith('B') ? my : targetCanvas.height / 2;
      drawStamp(cx, cy);
    }
    g.globalAlpha = 1;
  };

  const card = el('div', 'pe-card');
  const txt = el('input');
  txt.type = 'text';
  txt.value = text;
  txt.placeholder = 'Watermark text…';
  txt.oninput = () => { text = clampWatermarkText(txt.value); render(canvas); };

  const row = el('div', 'pe-grid-2');
  row.style.marginTop = '8px';
  const modeSeg = el('div', 'pe-seg');
  const sBtn = el('button', 'is-active', 'Single');
  const tBtn = el('button', undefined, 'Tile');
  modeSeg.append(sBtn, tBtn);
  sBtn.onclick = () => { mode = 'single'; sBtn.classList.add('is-active'); tBtn.classList.remove('is-active'); render(canvas); };
  tBtn.onclick = () => { mode = 'tile'; tBtn.classList.add('is-active'); sBtn.classList.remove('is-active'); render(canvas); };

  const fontSeg = el('div', 'pe-seg');
  (['sans', 'serif', 'mono'] as const).forEach((f, i) => {
    const b = el('button', i === 0 ? 'is-active' : undefined, f[0].toUpperCase() + f.slice(1));
    b.onclick = () => {
      font = f;
      fontSeg.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
      render(canvas);
    };
    fontSeg.append(b);
  });
  row.append(modeSeg, fontSeg);

  const anchorAndColors = el('div', 'pe-stat-row');
  anchorAndColors.style.marginTop = '10px';
  const anchorGrid = el('div', 'pe-anchor-grid');
  ['TL', 'TC', 'TR', 'CL', 'C', 'CR', 'BL', 'BC', 'BR'].forEach((a) => {
    const b = el('button', a === anchor ? 'pe-anchor-btn is-active' : 'pe-anchor-btn', '•');
    b.title = a;
    b.onclick = () => {
      anchor = a;
      anchorGrid.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
      render(canvas);
    };
    anchorGrid.append(b);
  });
  const swWrap = el('div', 'pe-swatch-row');
  ['#FFFFFF', '#141414', '#F45F3C', '#D4F770'].forEach((hex, i) => {
    const s = el('button', i === 0 ? 'pe-swatch is-active' : 'pe-swatch');
    s.style.background = hex;
    s.onclick = () => {
      color = hex;
      swWrap.querySelectorAll('.pe-swatch').forEach((x) => x.classList.toggle('is-active', x === s));
      render(canvas);
    };
    swWrap.append(s);
  });
  const outlineBtn = el('button', 'pe-chip is-active', 'Outline');
  outlineBtn.onclick = () => { outline = !outline; outlineBtn.classList.toggle('is-active', outline); render(canvas); };
  swWrap.append(outlineBtn);
  anchorAndColors.append(anchorGrid, swWrap);

  card.append(
    txt, row, anchorAndColors,
    makeSliderField('Size', 3, 18, sizePct, '%', (v) => { sizePct = v; render(canvas); }).root,
    makeSliderField('Opacity', 15, 100, opacity, '%', (v) => { opacity = v; render(canvas); }).root,
    makeSliderField('Rotation', -45, 45, rotation, '°', (v) => { rotation = v; render(canvas); }).root
  );
  ctx.body.append(makePhotoStrip(ctx), stage, card);

  ctx.footer.append(
    makeActionBtn('Save watermarked copy', async () => {
      const out = document.createElement('canvas');
      render(out, true);
      const blob = await canvasToBlob(out, 'image/jpeg', ctx.prefs.defaultQuality / 100);
      ctx.showResult({
        toolId: 'watermark',
        title: 'Watermarked',
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${img.naturalWidth} × ${img.naturalHeight}`,
        afterDims: `${out.width} × ${out.height}`,
        downloadName: `${baseName(ctx.photo.name)}_watermarked.jpg`,
        mime: 'image/jpeg',
        blob,
      });
    })
  );
  render(canvas);
}

// ---------------- 10. MARKUP ----------------
async function renderMarkup(ctx: ToolHostContext) {
  const img = await ctx.loadImg(ctx.photo.src);
  const base = createFitCanvas(img, 540);
  const stage = el('div', 'pe-stage is-tall');
  const canvas = el('canvas');
  canvas.width = base.width;
  canvas.height = base.height;
  stage.append(canvas);

  type Mode = 'draw' | 'highlight' | 'redact';
  let mode: Mode = 'draw';
  let color = '#F45F3C';
  const history: ImageData[] = [];
  const g = canvas.getContext('2d')!;
  g.drawImage(base, 0, 0);

  const saveSnap = () => {
    history.push(g.getImageData(0, 0, canvas.width, canvas.height));
    if (history.length > 20) history.shift();
  };

  let drawing = false;
  let lastX = 0;
  let lastY = 0;
  const pt = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  };
  canvas.onpointerdown = (e) => {
    saveSnap();
    drawing = true;
    canvas.setPointerCapture(e.pointerId);
    const p = pt(e);
    lastX = p.x;
    lastY = p.y;
  };
  canvas.onpointermove = (e) => {
    if (!drawing) return;
    const p = pt(e);
    if (mode === 'redact') {
      const sz = 28;
      const rx = Math.max(0, Math.floor(p.x - sz / 2));
      const ry = Math.max(0, Math.floor(p.y - sz / 2));
      const block = 10;
      for (let y = ry; y < Math.min(canvas.height, ry + sz); y += block) {
        for (let x = rx; x < Math.min(canvas.width, rx + sz); x += block) {
          const px = g.getImageData(x, y, 1, 1).data;
          g.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`;
          g.fillRect(x, y, block, block);
        }
      }
    } else {
      g.save();
      g.strokeStyle = color;
      g.lineWidth = mode === 'highlight' ? 18 : 5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.globalAlpha = mode === 'highlight' ? 0.36 : 1;
      g.beginPath();
      g.moveTo(lastX, lastY);
      g.lineTo(p.x, p.y);
      g.stroke();
      g.restore();
    }
    lastX = p.x;
    lastY = p.y;
  };
  canvas.onpointerup = () => { drawing = false; };
  canvas.onpointercancel = () => { drawing = false; };

  const card = el('div', 'pe-card');
  const seg = el('div', 'pe-seg');
  (['draw', 'highlight', 'redact'] as Mode[]).forEach((m, i) => {
    const label = m === 'draw' ? 'Draw' : m === 'highlight' ? 'Highlight' : 'Pixelate';
    const b = el('button', i === 0 ? 'is-active' : undefined, label);
    b.onclick = () => {
      mode = m;
      seg.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
    };
    seg.append(b);
  });
  const row = el('div', 'pe-stat-row');
  row.style.marginTop = '10px';
  const swRow = el('div', 'pe-swatch-row');
  ['#F45F3C', '#D4F770', '#97D9FF', '#FFFFFF', '#141414'].forEach((hex, i) => {
    const s = el('button', i === 0 ? 'pe-swatch is-active' : 'pe-swatch');
    s.style.background = hex;
    s.onclick = () => {
      color = hex;
      swRow.querySelectorAll('.pe-swatch').forEach((x) => x.classList.toggle('is-active', x === s));
    };
    swRow.append(s);
  });
  const actions = el('div', 'pe-chip-row');
  const undoBtn = el('button', 'pe-chip', 'Undo');
  const clearBtn = el('button', 'pe-chip', 'Clear');
  undoBtn.onclick = () => {
    const prev = history.pop();
    if (prev) g.putImageData(prev, 0, 0);
  };
  clearBtn.onclick = () => {
    saveSnap();
    g.drawImage(base, 0, 0);
  };
  actions.append(undoBtn, clearBtn);
  row.append(swRow, actions);
  card.append(seg, row);
  ctx.body.append(makePhotoStrip(ctx), stage, card);

  ctx.footer.append(
    makeActionBtn('Save markup', async () => {
      const blob = await canvasToBlob(canvas, 'image/jpeg', ctx.prefs.defaultQuality / 100);
      ctx.showResult({
        toolId: 'markup',
        title: 'Marked up',
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${ctx.photo.width} × ${ctx.photo.height}`,
        afterDims: `${canvas.width} × ${canvas.height}`,
        downloadName: `${baseName(ctx.photo.name)}_markup.jpg`,
        mime: 'image/jpeg',
        blob,
      });
    })
  );
}

// ---------------- 11. STITCH ----------------
async function renderStitch(ctx: ToolHostContext) {
  let vertical = true;
  let gap = 8;
  let bg = '#FFFFFF';
  const sources = ctx.queue.length >= 2
    ? ctx.queue.slice(0, 4).map((q) => q.src)
    : [BUNDLED_SAMPLES[0].src, BUNDLED_SAMPLES[1].src];
  const imgs = await Promise.all(sources.map(ctx.loadImg));

  const stage = el('div', 'pe-stage is-tall');
  const canvas = el('canvas');
  stage.append(canvas);

  const render = () => {
    const targetSide = 320;
    const dims = imgs.map((im) => {
      const s = vertical ? targetSide / im.naturalWidth : targetSide / im.naturalHeight;
      return { w: Math.round(im.naturalWidth * s), h: Math.round(im.naturalHeight * s) };
    });
    canvas.width = vertical
      ? targetSide + gap * 2
      : dims.reduce((a, b) => a + b.w, 0) + gap * (imgs.length + 1);
    canvas.height = vertical
      ? dims.reduce((a, b) => a + b.h, 0) + gap * (imgs.length + 1)
      : targetSide + gap * 2;
    const g = canvas.getContext('2d')!;
    g.fillStyle = bg;
    g.fillRect(0, 0, canvas.width, canvas.height);
    let pos = gap;
    imgs.forEach((im, i) => {
      if (vertical) { g.drawImage(im, gap, pos, dims[i].w, dims[i].h); pos += dims[i].h + gap; }
      else { g.drawImage(im, pos, gap, dims[i].w, dims[i].h); pos += dims[i].w + gap; }
    });
  };

  const card = el('div', 'pe-card');
  const seg = el('div', 'pe-seg');
  const vBtn = el('button', 'is-active', 'Vertical');
  const hBtn = el('button', undefined, 'Horizontal');
  seg.append(vBtn, hBtn);
  vBtn.onclick = () => { vertical = true; vBtn.classList.add('is-active'); hBtn.classList.remove('is-active'); render(); };
  hBtn.onclick = () => { vertical = false; hBtn.classList.add('is-active'); vBtn.classList.remove('is-active'); render(); };
  const gapSlider = makeSliderField('Spacing', 0, 28, gap, ' px', (v) => { gap = v; render(); });
  gapSlider.root.style.marginTop = '10px';
  const swRow = el('div', 'pe-swatch-row');
  swRow.style.marginTop = '8px';
  ['#FFFFFF', '#0A0A0A', '#F45F3C'].forEach((hex, i) => {
    const s = el('button', i === 0 ? 'pe-swatch is-active' : 'pe-swatch');
    s.style.background = hex;
    s.onclick = () => {
      bg = hex;
      swRow.querySelectorAll('.pe-swatch').forEach((x) => x.classList.toggle('is-active', x === s));
      render();
    };
    swRow.append(s);
  });
  card.append(seg, gapSlider.root, swRow);
  ctx.body.append(stage, card);
  ctx.footer.append(
    makeActionBtn('Save stitched image', async () => {
      const blob = await canvasToBlob(canvas, 'image/jpeg', ctx.prefs.defaultQuality / 100);
      ctx.showResult({
        toolId: 'stitch',
        title: 'Stitched',
        beforeSrc: sources[0],
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${imgs.length} images`,
        afterDims: `${canvas.width} × ${canvas.height}`,
        downloadName: 'picedit_stitched.jpg',
        mime: 'image/jpeg',
        blob,
      });
    })
  );
  render();
}

// ---------------- 12. SPLIT ----------------
async function renderSplit(ctx: ToolHostContext) {
  const img = await ctx.loadImg(ctx.photo.src);
  const work = createFitCanvas(img, 540);
  let rows = 2;
  let cols = 2;

  const stage = el('div', 'pe-stage is-tall');
  const canvas = el('canvas');
  stage.append(canvas);

  const render = () => {
    canvas.width = work.width;
    canvas.height = work.height;
    const g = canvas.getContext('2d')!;
    g.drawImage(work, 0, 0);
    const tiles = computeSplitTiles(work.width, work.height, rows, cols);
    tiles.forEach((t) => {
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 2;
      g.strokeRect(t.left + 1, t.top + 1, t.width - 2, t.height - 2);
      g.fillStyle = 'rgba(20,20,20,0.68)';
      g.beginPath();
      g.arc(t.left + t.width / 2, t.top + t.height / 2, 13, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#D4F770';
      g.font = '700 12px Roboto, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(t.index + 1), t.left + t.width / 2, t.top + t.height / 2);
    });
  };

  const card = el('div', 'pe-card');
  card.append(el('div', 'pe-card-title', 'Grid preset'));
  const chips = el('div', 'pe-chip-row');
  SPLIT_PRESETS.forEach((p) => {
    const b = el('button', p.rows === rows && p.cols === cols ? 'pe-chip is-active' : 'pe-chip', p.label);
    b.onclick = () => {
      rows = p.rows; cols = p.cols;
      chips.querySelectorAll('.pe-chip').forEach((x) => x.classList.toggle('is-active', x === b));
      rSlider.setVal(rows);
      cSlider.setVal(cols);
      render();
    };
    chips.append(b);
  });
  const rSlider = makeSliderField('Rows', 1, 5, rows, '', (v) => { rows = v; render(); });
  rSlider.root.style.marginTop = '10px';
  const cSlider = makeSliderField('Columns', 1, 5, cols, '', (v) => { cols = v; render(); });
  card.append(chips, rSlider.root, cSlider.root);
  ctx.body.append(makePhotoStrip(ctx), stage, card);

  ctx.footer.append(
    makeActionBtn('Download tile 01 preview', async () => {
      const tiles = computeSplitTiles(work.width, work.height, rows, cols);
      const t = tiles[0];
      const out = document.createElement('canvas');
      out.width = t.width;
      out.height = t.height;
      out.getContext('2d')!.drawImage(work, t.left, t.top, t.width, t.height, 0, 0, t.width, t.height);
      const blob = await canvasToBlob(out, 'image/jpeg', 0.92);
      ctx.showResult({
        toolId: 'split',
        title: `Split (${tiles.length} tiles)`,
        beforeSrc: ctx.photo.src,
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: ctx.photo.bytes,
        afterBytes: blob.size,
        beforeDims: `${rows} × ${cols} grid`,
        afterDims: `Tile 1: ${t.width} × ${t.height}`,
        downloadName: `${baseName(ctx.photo.name)}_${tileSuffix(0)}.jpg`,
        mime: 'image/jpeg',
        blob,
        note: `SplitMath computed ${tiles.length} exact zero-gap tiles.`,
      });
    })
  );
  render();
}

// ---------------- 13. COLLAGE ----------------
async function renderCollage(ctx: ToolHostContext) {
  const sampleUrls = BUNDLED_SAMPLES.map((s) => s.src);
  const imgs = await Promise.all(sampleUrls.map(ctx.loadImg));
  let tpl = COLLAGE_TEMPLATES[3];
  let gap = 8;
  let radius = 10;

  const stage = el('div', 'pe-stage is-tall');
  const canvas = el('canvas');
  canvas.width = 480;
  canvas.height = 480;
  stage.append(canvas);

  const render = () => {
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#141414';
    g.fillRect(0, 0, canvas.width, canvas.height);
    tpl.cells.forEach((cell, i) => {
      const im = imgs[i % imgs.length];
      const x = cell.x * canvas.width + gap / 2;
      const y = cell.y * canvas.height + gap / 2;
      const w = cell.w * canvas.width - gap;
      const h = cell.h * canvas.height - gap;
      g.save();
      g.beginPath();
      g.roundRect(x, y, Math.max(4, w), Math.max(4, h), radius);
      g.clip();
      const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      const dw = im.naturalWidth * s;
      const dh = im.naturalHeight * s;
      g.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      g.restore();
    });
  };

  const card = el('div', 'pe-card');
  card.append(el('div', 'pe-card-title', 'Layout template'));
  const row = el('div', 'pe-chip-scroll');
  COLLAGE_TEMPLATES.forEach((t) => {
    const b = el('button', t.id === tpl.id ? 'pe-chip is-active' : 'pe-chip', t.label);
    b.onclick = () => {
      tpl = t;
      row.querySelectorAll('.pe-chip').forEach((x) => x.classList.toggle('is-active', x === b));
      render();
    };
    row.append(b);
  });
  const gS = makeSliderField('Gap', 0, 24, gap, ' px', (v) => { gap = v; render(); });
  gS.root.style.marginTop = '10px';
  const rS = makeSliderField('Corners', 0, 28, radius, ' px', (v) => { radius = v; render(); });
  card.append(row, gS.root, rS.root);
  ctx.body.append(stage, card);

  ctx.footer.append(
    makeActionBtn('Save collage', async () => {
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
      ctx.showResult({
        toolId: 'collage',
        title: 'Collage ready',
        beforeSrc: '/projects/picedit/pro_preview_collage_before.webp',
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: 34524,
        afterBytes: blob.size,
        beforeDims: `${tpl.cells.length} photos`,
        afterDims: `${canvas.width} × ${canvas.height}`,
        downloadName: `picedit_collage_${tpl.id}.jpg`,
        mime: 'image/jpeg',
        blob,
      });
    })
  );
  render();
}

// ---------------- 14. PASSPORT ----------------
async function renderPassport(ctx: ToolHostContext) {
  const img = await ctx.loadImg('/projects/picedit/pro_preview_passport_after.webp');
  let sheet = true;
  let sizeLabel = '35×45 mm';
  let bg = '#FFFFFF';

  const stage = el('div', 'pe-stage is-tall');
  const canvas = el('canvas');
  canvas.width = 480;
  canvas.height = 360;
  stage.append(canvas);

  const render = () => {
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#F2F2F2';
    g.fillRect(0, 0, canvas.width, canvas.height);
    if (!sheet) {
      const h = 300;
      const w = sizeLabel === '2×2 in' ? 300 : Math.round(h * (35 / 45));
      const x = (canvas.width - w) / 2;
      const y = (canvas.height - h) / 2;
      g.fillStyle = bg;
      g.fillRect(x, y, w, h);
      g.drawImage(img, x, y, w, h);
      g.strokeStyle = '#999';
      g.setLineDash([5, 4]);
      g.strokeRect(x, y, w, h);
      g.setLineDash([]);
      return;
    }
    const cols = 4;
    const rows = 2;
    const pad = 16;
    const gap = 12;
    const cellW = (canvas.width - pad * 2 - gap * (cols - 1)) / cols;
    const cellH = (canvas.height - pad * 2 - gap * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * (cellW + gap);
        const y = pad + r * (cellH + gap);
        g.fillStyle = bg;
        g.fillRect(x, y, cellW, cellH);
        g.drawImage(img, x, y, cellW, cellH);
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.lineWidth = 1;
        g.setLineDash([4, 3]);
        g.strokeRect(x, y, cellW, cellH);
      }
    }
    g.setLineDash([]);
  };

  const card = el('div', 'pe-card');
  const szRow = el('div', 'pe-chip-row');
  ['35×45 mm', '2×2 in', '30×40 mm'].forEach((lbl, i) => {
    const b = el('button', i === 0 ? 'pe-chip is-active' : 'pe-chip', lbl);
    b.onclick = () => {
      sizeLabel = lbl;
      szRow.querySelectorAll('.pe-chip').forEach((x) => x.classList.toggle('is-active', x === b));
      render();
    };
    szRow.append(b);
  });
  const seg = el('div', 'pe-seg');
  seg.style.marginTop = '10px';
  const s1 = el('button', undefined, 'Single');
  const s2 = el('button', 'is-active', 'Print sheet (8×)');
  seg.append(s1, s2);
  s1.onclick = () => { sheet = false; s1.classList.add('is-active'); s2.classList.remove('is-active'); render(); };
  s2.onclick = () => { sheet = true; s2.classList.add('is-active'); s1.classList.remove('is-active'); render(); };

  const swRow = el('div', 'pe-swatch-row');
  swRow.style.marginTop = '10px';
  ['#FFFFFF', '#E6F0FA', '#D8E3EC'].forEach((hex, i) => {
    const s = el('button', i === 0 ? 'pe-swatch is-active' : 'pe-swatch');
    s.style.background = hex;
    s.onclick = () => {
      bg = hex;
      swRow.querySelectorAll('.pe-swatch').forEach((x) => x.classList.toggle('is-active', x === s));
      render();
    };
    swRow.append(s);
  });

  card.append(el('div', 'pe-card-title', 'Photo size'), szRow, seg, swRow);
  ctx.body.append(stage, card);

  ctx.footer.append(
    makeActionBtn('Save passport sheet', async () => {
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
      ctx.showResult({
        toolId: 'passport',
        title: sheet ? 'Print sheet ready' : 'Passport photo ready',
        beforeSrc: '/projects/picedit/pro_preview_passport_before.webp',
        afterSrc: URL.createObjectURL(blob),
        beforeBytes: 6818,
        afterBytes: blob.size,
        beforeDims: sizeLabel,
        afterDims: sheet ? '4×6 sheet (8 copies)' : sizeLabel,
        downloadName: `picedit_passport_${sheet ? 'sheet' : 'single'}.jpg`,
        mime: 'image/jpeg',
        blob,
      });
    })
  );
  render();
}
