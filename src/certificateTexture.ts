import * as THREE from 'three';
import type { AchievementRecord } from './data/achievements';

export interface CertPalette {
  ink: string;
  tint: string;
  ribbon: string;
  layout: 'waves' | 'classic' | 'sun';
}

const TEX_W = 1024;
const TEX_H = Math.round(TEX_W / 1.42); // 721 px — matches CSS aspect-ratio: 1.42

let grainPatternCanvas: HTMLCanvasElement | null = null;
function getGrainCanvas(): HTMLCanvasElement {
  if (grainPatternCanvas) return grainPatternCanvas;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(128, 128);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 235 + Math.floor((rand() - 0.5) * 26);
    img.data[i] = v;
    img.data[i + 1] = v - 2;
    img.data[i + 2] = v - 6;
    img.data[i + 3] = 16;
  }
  ctx.putImageData(img, 0, 0);
  grainPatternCanvas = c;
  return c;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rTopLeft: number,
  rTopRight = rTopLeft,
  rBottomRight = rTopLeft,
  rBottomLeft = rTopLeft
): void {
  ctx.beginPath();
  ctx.moveTo(x + rTopLeft, y);
  ctx.lineTo(x + w - rTopRight, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rTopRight);
  ctx.lineTo(x + w, y + h - rBottomRight);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rBottomRight, y + h);
  ctx.lineTo(x + rBottomLeft, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rBottomLeft);
  ctx.lineTo(x, y + rTopLeft);
  ctx.quadraticCurveTo(x, y, x + rTopLeft, y);
  ctx.closePath();
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  spacingPx: number
): void {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacingPx * Math.max(0, chars.length - 1);
  let x = cx - total * 0.5;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x, y);
    x += widths[i] + spacingPx;
  }
  ctx.textAlign = 'center';
}

function paintCertificateCanvas(
  canvas: HTMLCanvasElement,
  record: AchievementRecord,
  palette: CertPalette,
  loadedImg?: HTMLImageElement | null
): void {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  const cqw = W / 100;

  ctx.clearRect(0, 0, W, H);

  // Subtle rounded stock silhouette matching border-radius: 3px
  ctx.save();
  drawRoundedRect(ctx, 0, 0, W, H, 10);
  ctx.clip();

  // Warm cotton paper base (#fffcf5)
  ctx.fillStyle = '#fffcf5';
  ctx.fillRect(0, 0, W, H);

  if (record.imageUrl && loadedImg && loadedImg.naturalWidth > 0) {
    const scale = Math.min(W / loadedImg.naturalWidth, H / loadedImg.naturalHeight);
    const dw = loadedImg.naturalWidth * scale;
    const dh = loadedImg.naturalHeight * scale;
    ctx.drawImage(loadedImg, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    if (record.isSample) {
      ctx.fillStyle = '#334c69';
      ctx.font = `600 ${3 * cqw}px Fredoka, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('Sample', W * 0.945, H * 0.09);
    }
    ctx.restore();
    return;
  }

  const { ink, tint, ribbon, layout } = palette;

  // --- Decorative background & engraving matching achievements.css ---
  if (layout === 'waves') {
    // Upper-right soft radial tint
    const gUR = ctx.createRadialGradient(W, 0, 0, W, 0, W * 0.44);
    gUR.addColorStop(0, tint);
    gUR.addColorStop(1, 'rgba(255,252,245,0)');
    ctx.fillStyle = gUR;
    ctx.fillRect(0, 0, W, H);

    // Top-left double wave arc (matches achievements.css radial-gradient 21% / 27%)
    ctx.save();
    ctx.translate(-W * 0.1, -H * 0.1);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.34, H * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.265, H * 0.265, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bottom-right double wave arc
    ctx.save();
    ctx.translate(W * 1.1, H * 1.1);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.34, H * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.265, H * 0.265, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Delicate inner frame
    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 0.35 * cqw;
    ctx.strokeRect(3 * cqw, 3 * cqw, W - 6 * cqw, H - 6 * cqw);
    ctx.restore();
  } else if (layout === 'classic') {
    // Soft radial vignette tint
    const g = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.14, W * 0.5, H * 0.5, W * 0.58);
    g.addColorStop(0, 'rgba(255,252,245,0)');
    g.addColorStop(1, tint);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Outer solid border + inset tint band + inner thin frame
    const b1 = 1.6 * cqw;
    const b2 = 2.0 * cqw;
    const b3 = 0.35 * cqw;
    ctx.strokeStyle = ink;
    ctx.lineWidth = b1;
    ctx.strokeRect(b1 * 0.5, b1 * 0.5, W - b1, H - b1);

    ctx.strokeStyle = tint;
    ctx.lineWidth = b2;
    ctx.strokeRect(b1 + b2 * 0.5, b1 + b2 * 0.5, W - 2 * (b1 + b2 * 0.5), H - 2 * (b1 + b2 * 0.5));

    ctx.strokeStyle = ink;
    ctx.lineWidth = b3;
    const off3 = b1 + b2 + b3 * 0.5;
    ctx.strokeRect(off3, off3, W - 2 * off3, H - 2 * off3);

    // Inner double hairline border
    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.strokeStyle = ink;
    const iOff = 3.2 * cqw;
    ctx.lineWidth = 0.28 * cqw;
    ctx.strokeRect(iOff, iOff, W - 2 * iOff, H - 2 * iOff);
    ctx.strokeRect(iOff + 0.55 * cqw, iOff + 0.55 * cqw, W - 2 * (iOff + 0.55 * cqw), H - 2 * (iOff + 0.55 * cqw));
    ctx.restore();
  } else {
    // Sunburst layout
    ctx.fillStyle = '#fff8ee';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    const maxR = Math.hypot(W, H) * 0.6;
    ctx.fillStyle = tint;
    for (let deg = 0; deg < 360; deg += 5) {
      const a0 = (deg * Math.PI) / 180;
      const a1 = ((deg + 2) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, maxR, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const gc = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.16, W * 0.5, H * 0.5, W * 0.46);
    gc.addColorStop(0, '#fffdf6');
    gc.addColorStop(0.5, 'rgba(255,253,246,0.92)');
    gc.addColorStop(1, 'rgba(255,253,246,0)');
    ctx.fillStyle = gc;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 0.35 * cqw;
    drawRoundedRect(ctx, 3 * cqw, 3 * cqw, W - 6 * cqw, H - 6 * cqw, 12 * cqw, 2 * cqw, 12 * cqw, 2 * cqw);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle cotton paper grain overlay so curved light hits tactile stock
  const pat = ctx.createPattern(getGrainCanvas(), 'repeat');
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W, H);
  }

  // --- Sample badge ---
  if (record.isSample) {
    ctx.fillStyle = '#334c69';
    ctx.font = `600 ${3 * cqw}px Fredoka, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('Sample', W * 0.945, H * 0.09);
  }

  // --- Typography ---
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = ink;

  // Imprint / issuer
  ctx.font = `600 ${3.4 * cqw}px Fredoka, sans-serif`;
  ctx.fillText(record.issuer, W * 0.5, H * 0.13);

  // Event title (unified in Fredoka across all certificate layouts)
  if (layout === 'classic') {
    ctx.font = `700 ${8 * cqw}px Fredoka, sans-serif`;
    ctx.fillText(record.title, W * 0.5, H * 0.25);
  } else if (layout === 'sun') {
    ctx.font = `700 ${8.4 * cqw}px Fredoka, sans-serif`;
    ctx.fillText(record.title, W * 0.5, H * 0.245);
  } else {
    ctx.font = `700 ${8.2 * cqw}px Fredoka, sans-serif`;
    ctx.fillText(record.title, W * 0.5, H * 0.245);
  }

  // Outcome uppercase tracked
  ctx.font = `600 ${3.1 * cqw}px Fredoka, sans-serif`;
  drawSpacedText(ctx, record.outcome.toUpperCase(), W * 0.5, H * 0.43, 0.36 * cqw);

  // Recipient
  ctx.fillStyle = '#273d60';
  ctx.font = `600 ${6.4 * cqw}px Fredoka, sans-serif`;
  ctx.fillText('Dev Vardhan', W * 0.5, H * 0.53);

  // Signature + line
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.25 * cqw;
  const sigY = H * 0.83;
  ctx.beginPath();
  ctx.moveTo(W * 0.14, sigY);
  ctx.lineTo(W * 0.36, sigY);
  ctx.stroke();
  ctx.textBaseline = 'bottom';
  ctx.font = `500 ${3.6 * cqw}px Fredoka, sans-serif`;
  ctx.fillText(record.issuer.split(' ')[0], W * 0.25, sigY - 0.8 * cqw);

  // Issued date + line
  ctx.beginPath();
  ctx.moveTo(W * 0.64, sigY);
  ctx.lineTo(W * 0.86, sigY);
  ctx.stroke();
  ctx.font = `500 ${3 * cqw}px Fredoka, sans-serif`;
  ctx.fillText(record.date, W * 0.75, sigY - 0.8 * cqw);

  // --- Gold Foil Seal + Ribbon ---
  const sealR = W * 0.06;
  const sealCx = W * 0.5;
  const sealCy = H * 0.69 + sealR;

  // Ribbon tails
  ctx.fillStyle = ribbon;
  const ribL = sealCx - sealR * 0.8;
  const ribR = sealCx + sealR * 0.8;
  const ribTop = sealCy + sealR * 0.14;
  const ribBot = sealCy + sealR * 1.64;
  ctx.beginPath();
  ctx.moveTo(ribL + (ribR - ribL) * 0.18, ribTop);
  ctx.lineTo(ribR - (ribR - ribL) * 0.18, ribTop);
  ctx.lineTo(ribR, ribBot);
  ctx.lineTo(sealCx, ribTop + (ribBot - ribTop) * 0.72);
  ctx.lineTo(ribL, ribBot);
  ctx.closePath();
  ctx.fill();

  // Soft shadow beneath seal
  ctx.save();
  ctx.fillStyle = 'rgba(84, 49, 0, 0.24)';
  ctx.beginPath();
  ctx.arc(sealCx, sealCy + 0.45 * cqw, sealR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Scalloped sunburst rim
  ctx.save();
  ctx.translate(sealCx, sealCy);
  for (let deg = 0; deg < 360; deg += 6) {
    ctx.fillStyle = (deg / 6) % 2 === 0 ? '#e39a24' : '#ffdf72';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, sealR, (deg * Math.PI) / 180, ((deg + 6.4) * Math.PI) / 180);
    ctx.closePath();
    ctx.fill();
  }
  // Inner gold disc
  const sg = ctx.createLinearGradient(-sealR * 0.8, -sealR * 0.8, sealR * 0.8, sealR * 0.8);
  sg.addColorStop(0, '#ffeb8d');
  sg.addColorStop(1, '#ed9e24');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, sealR * 0.8, 0, Math.PI * 2);
  ctx.fill();

  // Star glyph
  ctx.fillStyle = '#fff9d9';
  ctx.font = `400 ${6 * cqw}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, sealR * 0.05);
  ctx.restore();

  ctx.restore();
}

export interface CertificateTextureHandle {
  texture: THREE.CanvasTexture;
  redraw: () => void;
  dispose: () => void;
}

export function createCertificateTexture(
  record: AchievementRecord,
  palette: CertPalette,
  maxAnisotropy: number
): CertificateTextureHandle {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;

  let loadedImg: HTMLImageElement | null = null;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;

  const redraw = () => {
    paintCertificateCanvas(canvas, record, palette, loadedImg);
    texture.needsUpdate = true;
  };

  redraw();

  if (record.imageUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImg = img;
      redraw();
    };
    img.src = record.imageUrl;
  }

  return {
    texture,
    redraw,
    dispose: () => {
      texture.dispose();
    },
  };
}
