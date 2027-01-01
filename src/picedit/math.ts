// Pure TypeScript ports of PicEdit's core Kotlin math modules:
// AdjustmentMath, AdjustmentSpec/FilterPresets, CropMath, ResizeCalculator,
// SplitMath, WatermarkSpec clamping, CollageTemplates, and SettingsValidation.

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

// ---------------- AdjustmentMath & FilterPresets ----------------

export type FilterPresetId =
  | 'NONE'
  | 'MONO'
  | 'NOIR'
  | 'SEPIA'
  | 'VIVID'
  | 'FADE'
  | 'MATTE'
  | 'WARM'
  | 'COOL'
  | 'DRAMATIC';

export interface AdjustmentSpec {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  tint: number;
  highlights: number;
  shadows: number;
  sharpness: number;
  vignette: number;
  presetId: FilterPresetId;
  presetIntensity: number;
}

export interface ResolvedAdjustment {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  tint: number;
  highlights: number;
  shadows: number;
  sharpness: number;
  vignette: number;
  sepiaAmount: number;
}

export const DEFAULT_ADJUSTMENT: AdjustmentSpec = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  sharpness: 0,
  vignette: 0,
  presetId: 'NONE',
  presetIntensity: 100,
};

export interface PresetDef {
  id: FilterPresetId;
  label: string;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  warmth?: number;
  tint?: number;
  highlights?: number;
  shadows?: number;
  sharpness?: number;
  vignette?: number;
  sepiaAmount?: number;
}

export const FILTER_PRESETS: readonly PresetDef[] = [
  { id: 'NONE', label: 'None' },
  { id: 'MONO', label: 'Mono', saturation: -100, contrast: 10 },
  { id: 'NOIR', label: 'Noir', saturation: -100, contrast: 45, shadows: -25, highlights: 10, vignette: 35 },
  { id: 'SEPIA', label: 'Sepia', saturation: -35, contrast: 8, warmth: 15, sepiaAmount: 0.85 },
  { id: 'VIVID', label: 'Vivid', contrast: 20, saturation: 38, sharpness: 15 },
  { id: 'FADE', label: 'Fade', brightness: 10, contrast: -22, saturation: -20, shadows: 28 },
  { id: 'MATTE', label: 'Matte', contrast: -18, shadows: 22, highlights: -20, saturation: -10 },
  { id: 'WARM', label: 'Warm', warmth: 38, contrast: 6, saturation: 10 },
  { id: 'COOL', label: 'Cool', warmth: -36, tint: -8, contrast: 8 },
  { id: 'DRAMATIC', label: 'Dramatic', contrast: 38, highlights: -30, shadows: 24, saturation: -12, vignette: 30 },
];

export function resolveAdjustment(spec: AdjustmentSpec): ResolvedAdjustment {
  const p = FILTER_PRESETS.find((x) => x.id === spec.presetId) ?? FILTER_PRESETS[0];
  const t = spec.presetId === 'NONE' ? 0 : clamp(spec.presetIntensity, 0, 100) / 100;
  const blend = (pv = 0, mv = 0, lo = -100, hi = 100) =>
    clamp(Math.round(pv * t + clamp(mv, lo, hi)), lo, hi);

  return {
    brightness: blend(p.brightness, spec.brightness),
    contrast: blend(p.contrast, spec.contrast),
    saturation: blend(p.saturation, spec.saturation),
    warmth: blend(p.warmth, spec.warmth),
    tint: blend(p.tint, spec.tint),
    highlights: blend(p.highlights, spec.highlights),
    shadows: blend(p.shadows, spec.shadows),
    sharpness: blend(p.sharpness, spec.sharpness, 0, 100),
    vignette: blend(p.vignette, spec.vignette, 0, 100),
    sepiaAmount: clamp((p.sepiaAmount ?? 0) * t, 0, 1),
  };
}

function identityMatrix(): number[] {
  return [
    1, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

function concatMatrix(a: number[], b: number[]): number[] {
  const out = new Array<number>(20).fill(0);
  for (let row = 0; row < 4; row++) {
    const r5 = row * 5;
    for (let col = 0; col < 5; col++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[r5 + k] * b[k * 5 + col];
      if (col === 4) sum += a[r5 + 4];
      out[r5 + col] = sum;
    }
  }
  return out;
}

export function computeColorMatrixArray(r: ResolvedAdjustment): number[] {
  let m = identityMatrix();
  const hasWork =
    r.brightness !== 0 ||
    r.contrast !== 0 ||
    r.saturation !== 0 ||
    r.warmth !== 0 ||
    r.tint !== 0 ||
    r.sepiaAmount > 0.001;
  if (!hasWork) return m;

  if (r.saturation !== 0) {
    const s = clamp(1 + r.saturation / 100, 0, 2);
    const inv = 1 - s;
    const lr = 0.213 * inv;
    const lg = 0.715 * inv;
    const lb = 0.072 * inv;
    m = concatMatrix([
      lr + s, lg, lb, 0, 0,
      lr, lg + s, lb, 0, 0,
      lr, lg, lb + s, 0, 0,
      0, 0, 0, 1, 0,
    ], m);
  }

  if (r.warmth !== 0 || r.tint !== 0) {
    const w = r.warmth / 100;
    const t = r.tint / 100;
    m = concatMatrix([
      1, 0, 0, 0, w * 28 - t * 10,
      0, 1, 0, 0, t * 22,
      0, 0, 1, 0, -w * 28 - t * 10,
      0, 0, 0, 1, 0,
    ], m);
  }

  if (r.sepiaAmount > 0.001) {
    const a = clamp(r.sepiaAmount, 0, 1);
    const inv = 1 - a;
    m = concatMatrix([
      inv + a * 0.393, a * 0.769, a * 0.189, 0, 0,
      a * 0.349, inv + a * 0.686, a * 0.168, 0, 0,
      a * 0.272, a * 0.534, inv + a * 0.131, 0, 0,
      0, 0, 0, 1, 0,
    ], m);
  }

  if (r.contrast !== 0 || r.brightness !== 0) {
    const c = r.contrast >= 0
      ? 1 + (r.contrast / 100) * 0.9
      : Math.max(0.25, 1 + (r.contrast / 100) * 0.7);
    const translate = 128 * (1 - c) + (r.brightness / 100) * 90;
    m = concatMatrix([
      c, 0, 0, 0, translate,
      0, c, 0, 0, translate,
      0, 0, c, 0, translate,
      0, 0, 0, 1, 0,
    ], m);
  }

  return m;
}

export function buildToneLut(highlights: number, shadows: number): Uint8Array {
  const lut = new Uint8Array(256);
  if (highlights === 0 && shadows === 0) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }
  const sh = clamp(shadows, -100, 100) / 100;
  const hi = clamp(highlights, -100, 100) / 100;
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    const sw = Math.pow(1 - x, 2.2) * (1 - Math.pow(1 - x, 4)) * 2.2;
    const hw = Math.pow(x, 2.2) * (1 - Math.pow(x, 4)) * 2.2;
    const delta = sh * 0.42 * sw + hi * 0.42 * hw;
    lut[i] = clamp(Math.round((x + delta) * 255), 0, 255);
  }
  return lut;
}

export function computeSharpnessRadiusPx(shortSide: number, sharpness: number): number {
  if (sharpness <= 0 || shortSide <= 0) return 0;
  return clamp(Math.round(shortSide * 0.0015), 1, 6);
}

// ---------------- CropMath ----------------

export interface NormalizedRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PixelRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export type CropHandle =
  | 'BODY'
  | 'TOP_LEFT'
  | 'TOP'
  | 'TOP_RIGHT'
  | 'RIGHT'
  | 'BOTTOM_RIGHT'
  | 'BOTTOM'
  | 'BOTTOM_LEFT'
  | 'LEFT';

export interface CropRatioOption {
  id: string;
  label: string;
  ratio: number | null;
}

export const CROP_RATIOS: readonly CropRatioOption[] = [
  { id: 'FREE', label: 'Free', ratio: null },
  { id: 'ORIGINAL', label: 'Original', ratio: null },
  { id: '1_1', label: '1:1', ratio: 1 },
  { id: '4_3', label: '4:3', ratio: 4 / 3 },
  { id: '3_4', label: '3:4', ratio: 3 / 4 },
  { id: '16_9', label: '16:9', ratio: 16 / 9 },
  { id: '9_16', label: '9:16', ratio: 9 / 16 },
  { id: '4_5', label: '4:5', ratio: 4 / 5 },
  { id: '3_2', label: '3:2', ratio: 3 / 2 },
  { id: '2_3', label: '2:3', ratio: 2 / 3 },
];

export function toPixelRect(imageWidth: number, imageHeight: number, n: NormalizedRect): PixelRect {
  const w = Math.max(1, imageWidth);
  const h = Math.max(1, imageHeight);
  const ln = clamp(n.left, 0, 1);
  const tn = clamp(n.top, 0, 1);
  const rn = clamp(n.right, ln, 1);
  const bn = clamp(n.bottom, tn, 1);
  let left = clamp(Math.round(ln * w), 0, w - 1);
  let top = clamp(Math.round(tn * h), 0, h - 1);
  let right = clamp(Math.round(rn * w), 0, w);
  let bottom = clamp(Math.round(bn * h), 0, h);
  if (right <= left) { right = Math.min(w, left + 1); left = Math.max(0, right - 1); }
  if (bottom <= top) { bottom = Math.min(h, top + 1); top = Math.max(0, bottom - 1); }
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export function centeredRectForAspect(imageWidth: number, imageHeight: number, aspect: number | null): NormalizedRect {
  if (!aspect || aspect <= 0) return { left: 0, top: 0, right: 1, bottom: 1 };
  const imgAspect = Math.max(1, imageWidth) / Math.max(1, imageHeight);
  if (aspect > imgAspect) {
    const nh = clamp(imgAspect / aspect, 0, 1);
    const top = (1 - nh) / 2;
    return { left: 0, top, right: 1, bottom: top + nh };
  }
  const nw = clamp(aspect / imgAspect, 0, 1);
  const left = (1 - nw) / 2;
  return { left, top: 0, right: left + nw, bottom: 1 };
}

export function dragCropRect(
  rect: NormalizedRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  imageWidth: number,
  imageHeight: number,
  aspectRatio: number | null = null
): NormalizedRect {
  const rw = rect.right - rect.left;
  const rh = rect.bottom - rect.top;
  if (handle === 'BODY') {
    const left = clamp(rect.left + dx, 0, 1 - rw);
    const top = clamp(rect.top + dy, 0, 1 - rh);
    return { left, top, right: left + rw, bottom: top + rh };
  }

  const iw = Math.max(1, imageWidth);
  const ih = Math.max(1, imageHeight);
  const minPx = Math.max(32, 0.05 * Math.min(iw, ih));
  const minW = Math.min(1, minPx / iw);
  const minH = Math.min(1, minPx / ih);

  if (!aspectRatio || aspectRatio <= 0) {
    let { left: l, top: t, right: r, bottom: b } = rect;
    if (handle.includes('LEFT')) l = clamp(l + dx, 0, r - minW);
    if (handle.includes('RIGHT')) r = clamp(r + dx, l + minW, 1);
    if (handle.includes('TOP')) t = clamp(t + dy, 0, b - minH);
    if (handle.includes('BOTTOM')) b = clamp(b + dy, t + minH, 1);
    return { left: l, top: t, right: r, bottom: b };
  }

  const normRatio = aspectRatio * (ih / iw);
  const lockedMinW = Math.min(1, Math.max(minW, minH * normRatio));
  const corner = (ax: number, ay: number, mr: boolean, mb: boolean, rawW: number, rawH: number) => {
    const availW = mr ? 1 - ax : ax;
    const availH = mb ? 1 - ay : ay;
    const maxW = Math.min(availW, availH * normRatio);
    const w = clamp(Math.abs(dx) >= Math.abs(dy) ? rawW : rawH * normRatio, Math.min(lockedMinW, maxW), maxW);
    const h = w / normRatio;
    return {
      left: mr ? ax : ax - w,
      right: mr ? ax + w : ax,
      top: mb ? ay : ay - h,
      bottom: mb ? ay + h : ay,
    };
  };

  switch (handle) {
    case 'TOP_LEFT': return corner(rect.right, rect.bottom, false, false, rw - dx, rh - dy);
    case 'TOP_RIGHT': return corner(rect.left, rect.bottom, true, false, rw + dx, rh - dy);
    case 'BOTTOM_RIGHT': return corner(rect.left, rect.top, true, true, rw + dx, rh + dy);
    case 'BOTTOM_LEFT': return corner(rect.right, rect.top, false, true, rw - dx, rh + dy);
    case 'LEFT':
    case 'RIGHT': {
      const mr = handle === 'RIGHT';
      const ax = mr ? rect.left : rect.right;
      const maxW = Math.min(mr ? 1 - ax : ax, normRatio);
      const w = clamp(mr ? rw + dx : rw - dx, Math.min(lockedMinW, maxW), maxW);
      const h = clamp(w / normRatio, 0, 1);
      const cy = (rect.top + rect.bottom) / 2;
      const t = clamp(cy - h / 2, 0, 1 - h);
      return { left: mr ? ax : ax - w, right: mr ? ax + w : ax, top: t, bottom: t + h };
    }
    default: {
      const mb = handle === 'BOTTOM';
      const ay = mb ? rect.top : rect.bottom;
      const maxH = Math.min(mb ? 1 - ay : ay, 1 / normRatio);
      const h = clamp(mb ? rh + dy : rh - dy, Math.min(lockedMinW / normRatio, maxH), maxH);
      const w = clamp(h * normRatio, 0, 1);
      const cx = (rect.left + rect.right) / 2;
      const l = clamp(cx - w / 2, 0, 1 - w);
      return { left: l, right: l + w, top: mb ? ay : ay - h, bottom: mb ? ay + h : ay };
    }
  }
}

// ---------------- ResizeCalculator ----------------

export type FitMode = 'FIT' | 'FILL' | 'STRETCH';

export interface ResizePreset {
  id: string;
  group: 'Social & web' | 'ID & documents';
  name: string;
  width: number;
  height: number;
}

export const RESIZE_PRESETS: readonly ResizePreset[] = [
  { id: 'square_post', group: 'Social & web', name: 'Square post', width: 1080, height: 1080 },
  { id: 'portrait_post', group: 'Social & web', name: 'Portrait post', width: 1080, height: 1350 },
  { id: 'story_reel', group: 'Social & web', name: 'Story / Reel', width: 1080, height: 1920 },
  { id: 'hd_16_9', group: 'Social & web', name: 'HD 16:9', width: 1280, height: 720 },
  { id: 'full_hd', group: 'Social & web', name: 'Full HD', width: 1920, height: 1080 },
  { id: 'link_preview', group: 'Social & web', name: 'Link preview', width: 1200, height: 630 },
  { id: 'profile_pic', group: 'Social & web', name: 'Profile photo', width: 500, height: 500 },
  { id: 'wide_post', group: 'Social & web', name: 'Wide post', width: 1600, height: 900 },
  { id: 'passport_35x45', group: 'ID & documents', name: 'Passport 35×45 mm', width: 413, height: 531 },
  { id: 'photo_2x2', group: 'ID & documents', name: 'ID 2×2 in', width: 600, height: 600 },
];

export function resizeFromPixels(
  origW: number,
  origH: number,
  targetW: number | null,
  targetH: number | null,
  keepAspect = true,
  allowUpscale = false
): { width: number; height: number } {
  const sw = Math.max(1, origW);
  const sh = Math.max(1, origH);
  let outW = sw;
  let outH = sh;

  if (keepAspect) {
    const aspect = sw / sh;
    if (targetW !== null && targetH !== null) {
      const s = Math.min(targetW / sw, targetH / sh);
      outW = Math.round(sw * s);
      outH = Math.round(sh * s);
    } else if (targetW !== null) {
      outW = targetW;
      outH = Math.round(targetW / aspect);
    } else if (targetH !== null) {
      outH = targetH;
      outW = Math.round(targetH * aspect);
    }
  } else {
    outW = targetW ?? sw;
    outH = targetH ?? sh;
  }

  if (!allowUpscale) {
    if (keepAspect && (outW > sw || outH > sh)) {
      outW = sw;
      outH = sh;
    } else {
      outW = Math.min(outW, sw);
      outH = Math.min(outH, sh);
    }
  }
  return { width: Math.max(1, outW), height: Math.max(1, outH) };
}

export function resizeFromPercent(origW: number, origH: number, percent: number, allowUpscale = false) {
  const eff = allowUpscale ? Math.max(1, percent) : clamp(percent, 1, 100);
  return {
    width: Math.max(1, Math.round(Math.max(1, origW) * (eff / 100))),
    height: Math.max(1, Math.round(Math.max(1, origH) * (eff / 100))),
  };
}

export function computeFitPlan(origW: number, origH: number, boxW: number, boxH: number, mode: FitMode) {
  const sw = Math.max(1, origW);
  const sh = Math.max(1, origH);
  const tw = Math.max(1, boxW);
  const th = Math.max(1, boxH);
  if (mode === 'STRETCH') {
    return { scaleWidth: tw, scaleHeight: th, cropRect: null as NormalizedRect | null, outputWidth: tw, outputHeight: th };
  }
  if (mode === 'FIT') {
    const s = Math.min(tw / sw, th / sh);
    const ow = Math.max(1, Math.round(sw * s));
    const oh = Math.max(1, Math.round(sh * s));
    return { scaleWidth: ow, scaleHeight: oh, cropRect: null as NormalizedRect | null, outputWidth: ow, outputHeight: oh };
  }
  const s = Math.max(tw / sw, th / sh);
  const scaledW = Math.max(tw, Math.round(sw * s));
  const scaledH = Math.max(th, Math.round(sh * s));
  const left = (scaledW - tw) / 2 / scaledW;
  const top = (scaledH - th) / 2 / scaledH;
  return {
    scaleWidth: scaledW,
    scaleHeight: scaledH,
    cropRect: { left, top, right: left + tw / scaledW, bottom: top + th / scaledH },
    outputWidth: tw,
    outputHeight: th,
  };
}

// ---------------- SplitMath ----------------

export interface SplitTile {
  index: number;
  row: number;
  col: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export const SPLIT_PRESETS = [
  { id: '1x2', label: '1 × 2', rows: 1, cols: 2 },
  { id: '1x3', label: '1 × 3', rows: 1, cols: 3 },
  { id: '2x1', label: '2 × 1', rows: 2, cols: 1 },
  { id: '3x1', label: '3 × 1', rows: 3, cols: 1 },
  { id: '2x2', label: '2 × 2', rows: 2, cols: 2 },
  { id: '3x3', label: '3 × 3', rows: 3, cols: 3 },
] as const;

export function computeSplitTiles(imageWidth: number, imageHeight: number, rows: number, cols: number): SplitTile[] {
  if (imageWidth <= 0 || imageHeight <= 0) return [];
  const safeRows = clamp(Math.floor(rows), 1, Math.min(5, imageHeight));
  const safeCols = clamp(Math.floor(cols), 1, Math.min(5, imageWidth));
  const xBounds = Array.from({ length: safeCols + 1 }, (_, c) => Math.floor((c * imageWidth) / safeCols));
  const yBounds = Array.from({ length: safeRows + 1 }, (_, r) => Math.floor((r * imageHeight) / safeRows));
  const tiles: SplitTile[] = [];
  let index = 0;
  for (let r = 0; r < safeRows; r++) {
    for (let c = 0; c < safeCols; c++) {
      const left = xBounds[c];
      const top = yBounds[r];
      const right = xBounds[c + 1];
      const bottom = yBounds[r + 1];
      tiles.push({ index: index++, row: r, col: c, left, top, right, bottom, width: right - left, height: bottom - top });
    }
  }
  return tiles;
}

export function tileSuffix(zeroBasedIndex: number): string {
  return `split_${String(zeroBasedIndex + 1).padStart(2, '0')}`;
}

// ---------------- Watermark & SettingsValidation ----------------

export const WATERMARK_MAX_CHARS = 100;
export const WATERMARK_MAX_LINES = 3;

export function clampWatermarkText(raw: string): string {
  return raw.split('\n').slice(0, WATERMARK_MAX_LINES).join('\n').slice(0, WATERMARK_MAX_CHARS);
}

export const MIN_QUALITY = 10;
export const MAX_QUALITY = 100;
export const DEFAULT_QUALITY = 90;
export const DEFAULT_OUTPUT_FOLDER = 'PicEdit';

export function clampQuality(quality: number): number {
  return clamp(Math.round(quality), MIN_QUALITY, MAX_QUALITY);
}

export function sanitizeFolderName(input: string): string {
  const cleaned = input
    .trim()
    .replace(/[/\\:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40)
    .trimEnd();
  return cleaned || DEFAULT_OUTPUT_FOLDER;
}

// ---------------- Collage Templates ----------------

export interface RelativeCell { x: number; y: number; w: number; h: number; }
export interface CollageTemplate { id: string; label: string; cells: RelativeCell[]; }

export const COLLAGE_TEMPLATES: readonly CollageTemplate[] = [
  { id: '2_h', label: '2 Side', cells: [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }] },
  { id: '2_v', label: '2 Stack', cells: [{ x: 0, y: 0, w: 1, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 }] },
  { id: '2_asym_h', label: '2 Hero', cells: [{ x: 0, y: 0, w: 0.65, h: 1 }, { x: 0.65, y: 0, w: 0.35, h: 1 }] },
  { id: '3_hero_left', label: '3 Left', cells: [{ x: 0, y: 0, w: 0.6, h: 1 }, { x: 0.6, y: 0, w: 0.4, h: 0.5 }, { x: 0.6, y: 0.5, w: 0.4, h: 0.5 }] },
  { id: '3_hero_top', label: '3 Top', cells: [{ x: 0, y: 0, w: 1, h: 0.6 }, { x: 0, y: 0.6, w: 0.5, h: 0.4 }, { x: 0.5, y: 0.6, w: 0.5, h: 0.4 }] },
  { id: '4_grid', label: '4 Grid', cells: [{ x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0.5, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }] },
];

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
