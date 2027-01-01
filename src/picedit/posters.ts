// Exact Print-Shop catalog, colors, spans, and 140x100 vector poster illustrations
// transcribed directly from ToolCatalog.kt, HomeFilter.kt, and HomePosters.kt.

import type { IconName } from './icons';

export const POSTER_INK = '#141414';
export const POSTER_LIME = '#D4F770';

export type ToolId =
  | 'compress' | 'resize' | 'crop' | 'convert' | 'pdf' | 'exif'
  | 'bgremove' | 'watermark' | 'adjust' | 'markup' | 'stitch' | 'split' | 'collage' | 'passport';

export interface ToolDef {
  id: ToolId;
  name: string;
  homeTitle: string;
  subtitle: string;
  icon: IconName;
  isPro: boolean;
  paper: string;
  span: number;
}

export function posterPaper(id: ToolId): string {
  switch (id) {
    case 'compress':
    case 'markup': return '#FF7045';
    case 'resize':
    case 'bgremove':
    case 'passport': return '#C4AEFF';
    case 'crop':
    case 'watermark':
    case 'collage': return POSTER_LIME;
    case 'convert':
    case 'stitch': return '#FFACCF';
    case 'pdf':
    case 'split': return '#FFDB78';
    default: return '#97D9FF';
  }
}

export function posterSpan(id: ToolId): number {
  if (id === 'compress' || id === 'convert' || id === 'pdf' || id === 'markup' || id === 'stitch') return 7;
  if (id === 'resize' || id === 'crop' || id === 'exif' || id === 'adjust' || id === 'split') return 5;
  return 6;
}

const RAW_TOOLS: ReadonlyArray<{ id: ToolId; name: string; homeTitle?: string; subtitle: string; isPro: boolean }> = [
  { id: 'compress', name: 'Compress', subtitle: 'Smaller files or a target size', isPro: false },
  { id: 'resize', name: 'Resize', subtitle: 'Exact pixels or a percentage', isPro: false },
  { id: 'crop', name: 'Crop', subtitle: 'Free, square or fixed ratios', isPro: false },
  { id: 'convert', name: 'Convert', subtitle: 'Switch between JPG, PNG and WebP', isPro: false },
  { id: 'pdf', name: 'PDF', homeTitle: 'Images to PDF', subtitle: 'Turn photos into one PDF', isPro: false },
  { id: 'exif', name: 'EXIF', subtitle: 'See or remove hidden photo info', isPro: false },
  { id: 'bgremove', name: 'Background remover', subtitle: 'Remove the background, offline', isPro: true },
  { id: 'watermark', name: 'Watermark', subtitle: 'Stamp your text or logo', isPro: true },
  { id: 'adjust', name: 'Adjust', subtitle: 'Filters, brightness and color', isPro: true },
  { id: 'markup', name: 'Markup', subtitle: 'Draw, write, blur or hide areas', isPro: true },
  { id: 'stitch', name: 'Stitch', subtitle: 'Join photos into one long image', isPro: true },
  { id: 'split', name: 'Split', subtitle: 'Cut a photo into grid tiles', isPro: true },
  { id: 'collage', name: 'Collage', subtitle: 'Combine photos in a layout', isPro: true },
  { id: 'passport', name: 'Passport photo', subtitle: 'Passport-size photos, ready to print', isPro: true },
];

export const TOOL_CATALOG: readonly ToolDef[] = RAW_TOOLS.map((t) => ({
  id: t.id,
  name: t.name,
  homeTitle: t.homeTitle ?? t.name,
  subtitle: t.subtitle,
  icon: t.id,
  isPro: t.isPro,
  paper: posterPaper(t.id),
  span: posterSpan(t.id),
}));

export const PRO_TOOLS: readonly ToolDef[] = TOOL_CATALOG.filter((t) => t.isPro);
export const findTool = (id: string) => TOOL_CATALOG.find((t) => t.id === id);

export function renderPosterArtSvg(id: ToolId): string {
  const ink = POSTER_INK;
  const paper = posterPaper(id);
  let inner = '';

  switch (id) {
    case 'compress': {
      for (let i = 0; i < 16; i++) {
        const cx = 29 + i * 5.5;
        const cy = 51 - 12 * Math.sin(i * 0.32);
        const rot = -18 + i * 2;
        inner += `<g transform="rotate(${rot} ${cx} 50)"><ellipse cx="${cx}" cy="${cy}" rx="20" ry="33" fill="none" stroke="${ink}" stroke-width="3"/></g>`;
      }
      break;
    }
    case 'resize': {
      for (let i = 0; i < 5; i++) {
        const x = 10 + i * 14;
        const y = 81 - i * 17;
        const s = 12 + i * 11;
        inner += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${paper}" stroke="${ink}" stroke-width="4"/>`;
      }
      inner += `<path d="M61 71l47-47m-28 0h28v28" fill="none" stroke="${ink}" stroke-width="6"/>`;
      break;
    }
    case 'crop': {
      for (let i = 0; i < 12; i++) {
        inner += `<g transform="rotate(${i * 30} 70 50)"><ellipse cx="70" cy="27" rx="11" ry="22" fill="${ink}"/></g>`;
      }
      inner += `<circle cx="70" cy="50" r="13" fill="${paper}"/>`;
      inner += `<path d="M18 34V8h26m52 84h26V66" fill="none" stroke="${ink}" stroke-width="5"/>`;
      break;
    }
    case 'convert': {
      for (let i = 0; i < 13; i++) {
        inner += `<g transform="rotate(${i * 9} 70 50)"><rect x="28" y="23" width="84" height="54" rx="27" fill="${paper}" stroke="${ink}" stroke-width="2.8"/></g>`;
      }
      break;
    }
    case 'pdf': {
      for (let i = 0; i < 6; i++) {
        const dy = 10 - i * 8;
        inner += `<path d="M11 66l56-20 59 18-56 23z" transform="translate(0 ${dy})" fill="${i === 5 ? ink : paper}" stroke="${ink}" stroke-width="3"/>`;
      }
      inner += `<path d="M43 36l25-9m-13 14 25-9" fill="none" stroke="${paper}" stroke-width="3"/>`;
      break;
    }
    case 'exif': {
      inner += `<circle cx="70" cy="50" r="41" fill="${ink}"/>`;
      let meridians = '';
      for (let i = 0; i < 9; i++) {
        const rx = i * 5 + 1;
        meridians += `<ellipse cx="70" cy="50" rx="${rx}" ry="41" fill="none" stroke="${paper}" stroke-width="1.8"/>`;
      }
      inner += `<g transform="rotate(-32 70 50)">${meridians}</g>`;
      inner += `<line x1="18" y1="79" x2="122" y2="21" stroke="${ink}" stroke-width="5"/>`;
      break;
    }
    case 'bgremove': {
      for (let x = 0; x < 8; x++) {
        for (let y = 0; y < 6; y++) {
          if ((x + y) % 2 === 0) {
            inner += `<rect x="${18 + x * 13}" y="${11 + y * 13}" width="13" height="13" fill="${ink}"/>`;
          }
        }
      }
      inner += `<circle cx="70" cy="50" r="30" fill="${ink}" stroke="${paper}" stroke-width="4"/>`;
      break;
    }
    case 'watermark': {
      for (let i = 0; i < 5; i++) {
        const s = 1 - i * 0.17;
        inner += `<g transform="translate(70 55) scale(${s}) translate(-70 -55)"><path d="M70 5Q4 88 70 94Q136 88 70 5Z" fill="${i % 2 === 0 ? ink : paper}"/></g>`;
      }
      break;
    }
    case 'adjust': {
      for (let i = 0; i < 9; i++) {
        const h = 44 + 34 * Math.cos(i * 0.78);
        inner += `<rect x="${14 + i * 13}" y="${90 - h}" width="8" height="${h}" rx="4" fill="${ink}"/>`;
      }
      break;
    }
    case 'markup': {
      inner += `<path d="M9 71Q80 -26 54 39T87 50T112 69L131 48" fill="none" stroke="${ink}" stroke-width="11" stroke-linecap="round"/>`;
      break;
    }
    case 'stitch': {
      for (let i = 0; i < 8; i++) {
        const x = 13 + i * 13;
        inner += `<g transform="rotate(-22 ${x + 12} 50)"><rect x="${x}" y="21" width="25" height="58" rx="12" fill="${paper}" stroke="${ink}" stroke-width="3"/></g>`;
      }
      break;
    }
    case 'split': {
      inner += `<path d="M65 6a40 40 0 0 0 0 80zm10 8a40 40 0 0 1 0 80z" fill="${ink}"/>`;
      break;
    }
    case 'collage': {
      inner += `<path d="M22 9h44v54H22zM72 9h46v24H72zM22 69h44v22H22zM72 39h46v52H72z" fill="${ink}"/>`;
      inner += `<circle cx="44" cy="36" r="17" fill="${paper}"/>`;
      break;
    }
    case 'passport': {
      inner += `<rect x="37" y="6" width="66" height="88" rx="8" fill="${ink}"/>`;
      inner += `<circle cx="70" cy="40" r="19" fill="${paper}"/>`;
      inner += `<path d="M47 80q23-35 46 0z" fill="${paper}"/>`;
      break;
    }
  }

  return `<svg viewBox="0 0 140 100" class="pe-poster-art" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${inner}</svg>`;
}
