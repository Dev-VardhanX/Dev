// Persistent preferences, sample demo photos, EXIF binary parser,
// and exact Open Source Licenses metadata from PicEdit's Android source.

import { DEFAULT_OUTPUT_FOLDER, DEFAULT_QUALITY, clampQuality, sanitizeFolderName } from './math';

export type ThemeMode = 'system' | 'light' | 'dark' | 'amoled';

export interface PicEditPrefs {
  themeMode: ThemeMode;
  defaultQuality: number;
  outputFolder: string;
  demoProUnlocked: boolean;
}

export interface PhotoItem {
  id: string;
  name: string;
  src: string;
  bytes: number;
  mime: string;
  width: number;
  height: number;
  isBundled?: boolean;
  rawBuffer?: ArrayBuffer;
}

export interface ExifSummary {
  format: string;
  hasExif: boolean;
  hasGps: boolean;
  hasXmp: boolean;
  make?: string;
  model?: string;
  dateTime?: string;
  orientation?: number;
  note?: string;
}

export const OPEN_SOURCE_LIBRARIES = [
  { name: 'Kotlin Standard Library', license: 'Apache License 2.0', version: '2.2.10' },
  { name: 'AndroidX Core KTX', license: 'Apache License 2.0', version: '1.19.1' },
  { name: 'AndroidX Activity Compose', license: 'Apache License 2.0', version: '1.13.0' },
  { name: 'AndroidX Lifecycle Runtime & ViewModel Compose', license: 'Apache License 2.0', version: '2.11.1' },
  { name: 'AndroidX Navigation Compose', license: 'Apache License 2.0', version: '2.10.2' },
  { name: 'Jetpack Compose BOM (UI, Graphics, Material 3)', license: 'Apache License 2.0', version: '2026.09.00' },
  { name: 'AndroidX DataStore Preferences', license: 'Apache License 2.0', version: '1.3.0' },
  { name: 'AndroidX ExifInterface', license: 'Apache License 2.0', version: '1.4.2' },
  { name: 'Coil Compose (coil-compose)', license: 'Apache License 2.0', version: '3.2.0' },
  { name: 'Google Play Billing Library KTX', license: 'Apache License 2.0', version: '9.1.0' },
  { name: 'ONNX Runtime Android', license: 'MIT License', version: '1.32.0' },
  { name: 'U-2-Net (u2netp)', license: 'Apache License 2.0', version: '1.0' },
] as const;

export const BUNDLED_SAMPLES = [
  { id: 'sample-coast', name: 'coastal-sunset.webp', src: '/projects/picedit/pro_preview_adjust_before.webp' },
  { id: 'sample-sneaker', name: 'studio-sneaker.webp', src: '/projects/picedit/pro_preview_bgremove_before.webp' },
  { id: 'sample-watermark', name: 'field-note.webp', src: '/projects/picedit/pro_preview_watermark_before.webp' },
  { id: 'sample-passport', name: 'portrait-sample.webp', src: '/projects/picedit/pro_preview_passport_before.webp' },
] as const;

export const PRO_PREVIEW_IMAGES: Record<string, { before: string; after: string; caption: string }> = {
  bgremove: {
    before: '/projects/picedit/pro_preview_bgremove_before.webp',
    after: '/projects/picedit/pro_preview_bgremove_after.webp',
    caption: 'On Android, runs bundled u2netp.onnx offline on-device. This web demo previews the cutout.',
  },
  watermark: {
    before: '/projects/picedit/pro_preview_watermark_before.webp',
    after: '/projects/picedit/pro_preview_watermark_after.webp',
    caption: 'Text or logo stamps, single or tiled, anchored to any corner.',
  },
  adjust: {
    before: '/projects/picedit/pro_preview_adjust_before.webp',
    after: '/projects/picedit/pro_preview_adjust_after.webp',
    caption: '4×5 color matrix, 256-entry tone LUT, and 10 presets.',
  },
  markup: {
    before: '/projects/picedit/pro_preview_markup_before.webp',
    after: '/projects/picedit/pro_preview_markup_after.webp',
    caption: 'Draw, highlight, arrows, shapes, text, and blur or pixelate redaction.',
  },
  stitch: {
    before: '/projects/picedit/pro_preview_stitch_before.webp',
    after: '/projects/picedit/pro_preview_stitch_after.webp',
    caption: 'Join screenshots or photos into one clean vertical or horizontal strip.',
  },
  split: {
    before: '/projects/picedit/pro_preview_split_before.webp',
    after: '/projects/picedit/pro_preview_split_after.webp',
    caption: 'Cut one photo into exact gap-free grid tiles (1×2 up to 5×5).',
  },
  collage: {
    before: '/projects/picedit/pro_preview_collage_before.webp',
    after: '/projects/picedit/pro_preview_collage_after.webp',
    caption: '21 built-in layouts for 2 to 9 photos with spacing and corner radius.',
  },
  passport: {
    before: '/projects/picedit/pro_preview_passport_before.webp',
    after: '/projects/picedit/pro_preview_passport_after.webp',
    caption: 'ID sizes, background swap, and printable sheet tiling.',
  },
};

const STORAGE_KEY = 'picedit.portfolio.v1';

const DEFAULT_PREFS: PicEditPrefs = {
  themeMode: 'dark',
  defaultQuality: DEFAULT_QUALITY,
  outputFolder: DEFAULT_OUTPUT_FOLDER,
  demoProUnlocked: false,
};

export function loadPrefs(): PicEditPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const p = JSON.parse(raw) as Partial<PicEditPrefs>;
    const themeMode: ThemeMode =
      p.themeMode === 'system' || p.themeMode === 'light' || p.themeMode === 'dark' || p.themeMode === 'amoled'
        ? p.themeMode
        : DEFAULT_PREFS.themeMode;
    return {
      themeMode,
      defaultQuality: typeof p.defaultQuality === 'number' ? clampQuality(p.defaultQuality) : DEFAULT_QUALITY,
      outputFolder: typeof p.outputFolder === 'string' ? sanitizeFolderName(p.outputFolder) : DEFAULT_OUTPUT_FOLDER,
      demoProUnlocked: Boolean(p.demoProUnlocked),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: PicEditPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function effectiveTheme(mode: ThemeMode): 'light' | 'dark' | 'amoled' {
  if (mode === 'system') {
    return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return mode;
}

// Lightweight JPEG APP1 (EXIF & XMP) scanner using DataView so uploaded JPEGs display real tags.
export function inspectExif(photo: PhotoItem): ExifSummary {
  const format = photo.mime.includes('png')
    ? 'PNG'
    : photo.mime.includes('webp')
      ? 'WebP'
      : photo.mime.includes('jpeg') || photo.mime.includes('jpg')
        ? 'JPEG'
        : 'Image';

  if (!photo.rawBuffer || format !== 'JPEG') {
    return {
      format,
      hasExif: Boolean(photo.isBundled),
      hasGps: false,
      hasXmp: false,
      orientation: 1,
      note: photo.isBundled
        ? 'Bundled sample preview. Upload a JPEG photo from your device to inspect real EXIF/GPS headers.'
        : 'No JPEG APP1 EXIF block detected in this file format.',
    };
  }

  const view = new DataView(photo.rawBuffer);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) {
    return { format, hasExif: false, hasGps: false, hasXmp: false };
  }

  let offset = 2;
  let hasExif = false;
  let hasGps = false;
  let hasXmp = false;
  let make: string | undefined;
  let model: string | undefined;
  let dateTime: string | undefined;
  let orientation: number | undefined;

  const readAscii = (start: number, len: number) => {
    let out = '';
    const end = Math.min(view.byteLength, start + len);
    for (let i = start; i < end; i++) {
      const ch = view.getUint8(i);
      if (ch === 0) break;
      out += String.fromCharCode(ch);
    }
    return out.trim();
  };

  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset);
    offset += 2;
    if (marker === 0xffda || marker === 0xffd9) break;
    const size = view.getUint16(offset);
    if (size < 2 || offset + size > view.byteLength) break;

    if (marker === 0xffe1 && size > 8) {
      const sig = readAscii(offset + 2, 6);
      if (sig === 'Exif') {
        hasExif = true;
        const tiff = offset + 8;
        if (tiff + 8 < view.byteLength) {
          const le = view.getUint16(tiff) === 0x4949;
          const ifdOffset = tiff + view.getUint32(tiff + 4, le);
          if (ifdOffset + 2 < view.byteLength) {
            const entries = view.getUint16(ifdOffset, le);
            for (let i = 0; i < entries; i++) {
              const e = ifdOffset + 2 + i * 12;
              if (e + 12 > view.byteLength) break;
              const tag = view.getUint16(e, le);
              const count = view.getUint32(e + 4, le);
              const valOff = count <= 4 ? e + 8 : tiff + view.getUint32(e + 8, le);
              if (tag === 0x010f) make = readAscii(valOff, count);
              if (tag === 0x0110) model = readAscii(valOff, count);
              if (tag === 0x0132) dateTime = readAscii(valOff, count);
              if (tag === 0x0112) orientation = view.getUint16(e + 8, le);
              if (tag === 0x8825) hasGps = true;
            }
          }
        }
      } else if (readAscii(offset + 2, 28).startsWith('http://ns.adobe.com/xap')) {
        hasXmp = true;
      }
    }
    offset += size;
  }

  return { format, hasExif, hasGps, hasXmp, make, model, dateTime, orientation };
}
