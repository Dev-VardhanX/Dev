import { carryWithStage, insideStage, measureStage } from './projectMotion';
import { LOOSE_MASK, type LooseLine } from './looseLine';
import './footer.css';
import Matter from 'matter-js';
import { FOOTER_LINKS, type FooterLinkConfig } from './data/links';
import type { PencilDrawBridge } from './skillsBoardDraw';

type ToyShapeKind = 'cube' | 'beam' | 'pillar' | 'roof' | 'dome' | 'pebble' | 'hex';

interface ToyBlockConfig {
  id: string;
  shape: ToyShapeKind;
  fill: string;
  stroke: string;
  spawnX: number; // fraction of docW
  spawnY: number; // fraction of footer height
  angle?: number;
}

interface ShapeItem {
  id: string;
  isLink: boolean;
  body: Matter.Body;
  el: HTMLElement;
  contentEl: HTMLSpanElement | null;
  boxW: number;
  boxH: number;
  renderAngleOffset: number;
  fontPx: number;
  iconPx: number;
  squash: number;
  squashVel: number;
  squashAngle: number;
  ignoredSolidMask: number;
}

interface SolidEntry {
  body: Matter.Body;
  bit: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
  radius: number;
}

interface SolidSpec {
  key: string;
  groupEl: Element;
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
  radius: number;
}

import keepsakesUrl from './keepsakes.svg';

type StickerKind = 'star' | 'heart' | 'trophy' | 'pencil' | 'rocket' | 'palette' | 'letter';

interface FloatingSticker {
  id: string;
  kind: StickerKind;
  sourceEl: Element;
  isHeadingCharm: boolean;
  stickyHost: HTMLElement | null;
  localCx: number;
  localCy: number;
  el: HTMLDivElement;
  body: Matter.Body;
  width: number;
  height: number;
  angle: number;
  moved: boolean;
}

const STAR_SELECTOR = '.star, .board-star, .showcase-star';

const HEADING_CHARMS: ReadonlyArray<{ id: string; kind: StickerKind; label: string; charmPos: string }> = [
  { id: 'about-title',        kind: 'heart',   label: 'Movable heart charm',   charmPos: '0%' },
  { id: 'achievements-title', kind: 'trophy',  label: 'Movable trophy charm',  charmPos: '20%' },
  { id: 'skills-title',       kind: 'pencil',  label: 'Movable pencil charm',  charmPos: '40%' },
  { id: 'projects-title',     kind: 'rocket',  label: 'Movable rocket charm',  charmPos: '60%' },
  { id: 'wall-title',         kind: 'palette', label: 'Movable palette charm', charmPos: '80%' },
  { id: 'footer-title',       kind: 'letter',  label: 'Movable letter charm',  charmPos: '100%' },
];

// Collision categories:
// bit 0 = outer document walls (always solid)
// bit 1 = movable clay shapes (always collide with each other)
// bits 2 and 3 = loose braid and certificates
// bits 4..30 = unique bit per solid element group (independent one-way upward pass-through!)
const CAT_WALL = 0x0001;
const CAT_SHAPE = 0x0002;
const ALL_SOLIDS_MASK = 0x7ffffff0;
const MASK_ALL = CAT_WALL | CAT_SHAPE | LOOSE_MASK | ALL_SOLIDS_MASK;
const SOLID_FIRST_BIT = 4;
const MAX_SOLID_BITS = 27;

// 120 Hz fixed physics substeps for crisp stacking, true rolling, and rock-solid resting
const SUBSTEP_DT = 1000 / 120;
const MAX_SUBSTEPS = 6;
const WALL_THICKNESS = 260;
const MAX_SPEED_PER_SUBSTEP = 22;
const MAX_ANGULAR_SPEED = 0.24;
const STROKE_W = 2.6;
const STROKE_INSET = STROKE_W * 0.5;
const EDGE_SCROLL_ZONE = 96;

// Matte clay link shape base dimensions (at scale = 1)
const CIRCLE_R = 86;
const TRIANGLE_R = 114;
const TRIANGLE_CHAMFER = 8;
const SQUARE_SIZE = 158;
const SQUARE_CHAMFER = 18;
const PILL_W = 240;
const PILL_H = 96;
const PILL_CHAMFER = 34;

// Visible cards, boards, and buttons whose bounding box IS their exact visible shape
const BOX_SOLID_SELECTORS = [
  '.about-card',
  '.wall-frame',
  '.skill-board',
  '.fan-card.is-front .fan-card-surface',
  '.skills-options button',
  '.gallery-controls button',
  '.showcase-controls button',
].join(', ');

// Headings & text blocks — measured strictly via tight Range glyph rects (NEVER full-width block box!)
const TEXT_SOLID_SELECTORS = [
  'h1#title',
  '.intro',
  '#about-title',
  '#achievements-title',
  '#skills-title',
  '#wall-title',
  '#footer-title',
].join(', ');

function getRotationRad(el: Element): number {
  const tr = getComputedStyle(el).transform;
  if (!tr || tr === 'none') return 0;
  const m = new DOMMatrixReadOnly(tr);
  return Math.atan2(m.b, m.a);
}

function isVisiblyRendered(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const cs = getComputedStyle(el);
  if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.1) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width >= 8 && rect.height >= 8;
}

function collectSolidSpecs(): SolidSpec[] {
  const specs: SolidSpec[] = [];
  const sx = window.scrollX;
  const sy = window.scrollY;

  // 1. Exact visible cards, boards & buttons
  document.querySelectorAll(BOX_SOLID_SELECTORS).forEach((el, idx) => {
    if (!isVisiblyRendered(el)) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 24 || rect.height < 16) return;
    const cs = getComputedStyle(el);
    const rawStr = cs.borderTopLeftRadius.split(' ')[0] || '0';
    const rawR = rawStr.endsWith('%')
      ? (parseFloat(rawStr) / 100) * rect.width
      : parseFloat(rawStr) || 0;
    const radius = Math.min(rawR, Math.min(rect.width, rect.height) * 0.5 - 2);
    specs.push({
      key: `box:${idx}:${el.className}`,
      groupEl: el,
      cx: rect.left + sx + rect.width * 0.5,
      cy: rect.top + sy + rect.height * 0.5,
      w: rect.width,
      h: rect.height,
      angle: getRotationRad(el),
      radius,
    });
  });

  // 2. Exact tight ink-fitted rects around visible font glyphs (zero invisible sky shelves!)
  const range = document.createRange();
  document.querySelectorAll(TEXT_SOLID_SELECTORS).forEach((rootEl, rootIdx) => {
    if (!isVisiblyRendered(rootEl)) return;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    const lineBuckets: Array<{
      parent: HTMLElement;
      left: number;
      right: number;
      top: number;
      bottom: number;
      angle: number;
      isCursive: boolean;
    }> = [];

    let node = walker.nextNode();
    while (node) {
      if (node.textContent && node.textContent.trim().length > 0 && node.parentElement) {
        const parent = node.parentElement;
        if (!isVisiblyRendered(parent)) {
          node = walker.nextNode();
          continue;
        }
        const parentCs = getComputedStyle(parent);
        const angle = getRotationRad(parent);
        const isCursive = parentCs.fontFamily.includes('Caveat');
        const fontSize = parseFloat(parentCs.fontSize) || 16;

        // If rotated inline span (e.g. slanted "connect" / "mark"), use its exact unrotated box + angle!
        if (Math.abs(angle) > 0.015 && parent !== rootEl && parent.offsetWidth > 0 && parent.offsetHeight > 0) {
          const r = parent.getBoundingClientRect();
          const inkH = Math.min(parent.offsetHeight, fontSize * (isCursive ? 0.78 : 0.8));
          const yShift = isCursive ? fontSize * 0.09 : 0;
          specs.push({
            key: `txtrot:${rootIdx}:${specs.length}`,
            groupEl: rootEl,
            cx: r.left + sx + r.width * 0.5,
            cy: r.top + sy + r.height * 0.5 + yShift,
            w: parent.offsetWidth * 0.98,
            h: Math.max(12, inkH),
            angle,
            radius: Math.min(8, inkH * 0.28),
          });
          node = walker.nextNode();
          continue;
        }

        // Trim whitespace so trailing spaces don't extend the box into empty sky
        const text = node.textContent;
        const startOffset = text.search(/\S/);
        const endOffset = text.trimEnd().length;
        if (startOffset < 0 || endOffset <= startOffset) {
          node = walker.nextNode();
          continue;
        }
        range.setStart(node, startOffset);
        range.setEnd(node, endOffset);
        const rects = range.getClientRects();

        for (const r of rects) {
          if (r.width < 4 || r.height < 6) continue;
          // Merge contiguous inline words on the same line within the same parent/rotation
          const match = lineBuckets.find(
            (b) =>
              b.parent === parent &&
              Math.abs(b.top - r.top) < 6 &&
              Math.abs(b.bottom - r.bottom) < 6 &&
              r.left <= b.right + 18 &&
              r.right >= b.left - 18,
          );
          if (match) {
            match.left = Math.min(match.left, r.left);
            match.right = Math.max(match.right, r.right);
            match.top = Math.min(match.top, r.top);
            match.bottom = Math.max(match.bottom, r.bottom);
          } else {
            lineBuckets.push({
              parent,
              left: r.left,
              right: r.right,
              top: r.top,
              bottom: r.bottom,
              angle: 0,
              isCursive,
            });
          }
        }
      }
      node = walker.nextNode();
    }

    lineBuckets.forEach((b, bIdx) => {
      const rawH = b.bottom - b.top;
      const isBigDisplay = rawH > 72;
      // Tightly trim line-box ascender/descender whitespace so shapes touch visible ink top!
      const trimTop = rawH * (isBigDisplay ? 0.19 : b.isCursive ? 0.22 : 0.18);
      const trimBottom = rawH * (isBigDisplay ? 0.13 : b.isCursive ? 0.16 : 0.14);
      const h = Math.max(12, rawH - trimTop - trimBottom);
      const w = b.right - b.left;
      if (w < 8) return;
      specs.push({
        key: `txt:${rootIdx}:${bIdx}`,
        groupEl: rootEl,
        cx: b.left + sx + w * 0.5,
        cy: b.top + sy + trimTop + h * 0.5,
        w,
        h,
        angle: b.angle,
        radius: Math.min(8, h * 0.25),
      });
    });
  });

  return specs;
}

// Empty matte clay building blocks — purely for stacking, bridging & storytelling
const TOY_BLOCKS: readonly ToyBlockConfig[] = [
  { id: 'toy-cube-cream',  shape: 'cube',   fill: '#fff5d4', stroke: '#dfca93', spawnX: 0.28, spawnY: 0.68, angle: -0.05 },
  { id: 'toy-beam-sky',    shape: 'beam',   fill: '#dceeff', stroke: '#9fc5e8', spawnX: 0.50, spawnY: 0.42, angle: 0.02 },
  { id: 'toy-pillar-red',  shape: 'pillar', fill: '#ffccc6', stroke: '#e19c94', spawnX: 0.73, spawnY: 0.64, angle: 0.03 },
  { id: 'toy-roof-gold',   shape: 'roof',   fill: '#ffecb0', stroke: '#dfc270', spawnX: 0.29, spawnY: 0.46, angle: -0.03 },
  { id: 'toy-cube-peach',  shape: 'cube',   fill: '#ffd9c2', stroke: '#e0ad8e', spawnX: 0.91, spawnY: 0.66, angle: 0.06 },
  { id: 'toy-dome-lilac',  shape: 'dome',   fill: '#e6ddff', stroke: '#b8aae5', spawnX: 0.08, spawnY: 0.46, angle: 0.0 },
  { id: 'toy-pebble-mint', shape: 'pebble', fill: '#bdf2d9', stroke: '#86c8a8', spawnX: 0.64, spawnY: 0.39, angle: 0.0 },
  { id: 'toy-hex-blue',    shape: 'hex',    fill: '#d2dcff', stroke: '#9caee4', spawnX: 0.85, spawnY: 0.45, angle: 0.05 },
];

const ICONS: Record<FooterLinkConfig['id'], string> = {
  github:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.5 9.5 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.86v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2.2Z"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.9 8.9a1.85 1.85 0 1 1 0-3.7 1.85 1.85 0 0 1 0 3.7ZM5.3 10.4h3.2v8.4H5.3v-8.4Zm5.2 0h3.07v1.18h.04c.43-.8 1.48-1.5 3.04-1.5 3.25 0 3.85 2.04 3.85 4.7v4.02h-3.2v-3.56c0-.85-.02-1.94-1.24-1.94-1.24 0-1.43.92-1.43 1.88v3.62h-3.13v-8.4Z"/></svg>',
  email:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m4.5 7.5 6.4 5.1c.65.52 1.55.52 2.2 0l6.4-5.1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  resume:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 3h6.8L19 7.7V18a3 3 0 0 1-3 3H7.5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/><path d="M13.5 3v4.5a1 1 0 0 0 1 1H19M8.5 12.2h7M8.5 16h4.8" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>',
};

function computeScale(width: number): number {
  return Math.max(0.42, Math.min(1.0, width / 1180));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function buildPolygonPath(points: Array<{ x: number; y: number }>): string {
  return (
    points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ') + ' Z'
  );
}

function polygonSvgFromBody(
  body: Matter.Body,
  uprightOffset: number,
  boxSize: number,
  scale: number,
  fill: string,
  stroke: string,
): string {
  const half = boxSize * 0.5;
  const uprightAngle = body.angle + uprightOffset;
  const cos = Math.cos(-uprightAngle);
  const sin = Math.sin(-uprightAngle);
  const pts = body.vertices.map((v) => {
    const lx = (v.x - body.position.x) * 0.985;
    const ly = (v.y - body.position.y) * 0.985;
    return {
      x: half + (lx * cos - ly * sin) / scale,
      y: half + (lx * sin + ly * cos) / scale,
    };
  });
  return `<svg class="clay-shape-svg" viewBox="0 0 ${boxSize} ${boxSize}" aria-hidden="true">
    <path class="clay-poly-hit" d="${buildPolygonPath(pts)}" fill="${fill}" stroke="${stroke}" stroke-width="${STROKE_W}" stroke-linejoin="round"/>
  </svg>`;
}

function rectSvg(w: number, h: number, r: number, fill: string, stroke: string): string {
  return `<svg class="clay-shape-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true">
    <rect x="${STROKE_INSET}" y="${STROKE_INSET}" width="${w - STROKE_W}" height="${h - STROKE_W}" rx="${Math.max(2, r - STROKE_INSET)}" fill="${fill}" stroke="${stroke}" stroke-width="${STROKE_W}"/>
  </svg>`;
}

function circleSvg(r: number, fill: string, stroke: string): string {
  const size = r * 2;
  return `<svg class="clay-shape-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${r}" cy="${r}" r="${r - STROKE_INSET}" fill="${fill}" stroke="${stroke}" stroke-width="${STROKE_W}"/>
  </svg>`;
}

function createLinkPhysics(config: FooterLinkConfig, x: number, y: number, scale: number) {
  const filter = { category: CAT_SHAPE, mask: MASK_ALL };
  if (config.shape === 'circle') {
    const body = Matter.Bodies.circle(x, y, CIRCLE_R * scale, {
      collisionFilter: filter,
      restitution: 0.42,
      friction: 0.62,
      frictionStatic: 0.78,
      frictionAir: 0.0028,
      density: 0.0022,
      slop: 0.015,
    });
    const box = CIRCLE_R * 2 * scale;
    return { body, boxW: box, boxH: box, renderAngleOffset: 0, polyBox: 0, fill: '#cbc4ff', stroke: '#a69ce8', iconPx: 44, fontPx: 22 };
  }

  if (config.shape === 'triangle') {
    const body = Matter.Bodies.polygon(x, y, 3, TRIANGLE_R * scale, {
      collisionFilter: filter,
      chamfer: { radius: TRIANGLE_CHAMFER * scale },
      restitution: 0.22,
      friction: 0.78,
      frictionStatic: 0.92,
      frictionAir: 0.0032,
      density: 0.0038,
      slop: 0.015,
    });
    Matter.Body.setAngle(body, Math.PI / 2);
    const box = 256 * scale;
    return { body, boxW: box, boxH: box, renderAngleOffset: -Math.PI / 2, polyBox: 256, fill: '#a8ebc5', stroke: '#76c99b', iconPx: 36, fontPx: 20 };
  }

  if (config.shape === 'square') {
    const body = Matter.Bodies.rectangle(x, y, SQUARE_SIZE * scale, SQUARE_SIZE * scale, {
      collisionFilter: filter,
      chamfer: { radius: SQUARE_CHAMFER * scale },
      restitution: 0.26,
      friction: 0.72,
      frictionStatic: 0.86,
      frictionAir: 0.0032,
      density: 0.0026,
      slop: 0.015,
    });
    const box = SQUARE_SIZE * scale;
    return { body, boxW: box, boxH: box, renderAngleOffset: 0, polyBox: 0, fill: '#ffe188', stroke: '#e2b94e', iconPx: 42, fontPx: 22 };
  }

  const body = Matter.Bodies.rectangle(x, y, PILL_W * scale, PILL_H * scale, {
    collisionFilter: filter,
    chamfer: { radius: PILL_CHAMFER * scale },
    restitution: 0.34,
    friction: 0.65,
    frictionStatic: 0.8,
    frictionAir: 0.003,
    density: 0.0022,
    slop: 0.015,
  });
  return {
    body,
    boxW: PILL_W * scale,
    boxH: PILL_H * scale,
    renderAngleOffset: 0,
    polyBox: 0,
    fill: '#ffc0d4',
    stroke: '#e58fac',
    iconPx: 32,
    fontPx: 23,
  };
}

function createToyPhysics(config: ToyBlockConfig, x: number, y: number, scale: number) {
  const common = {
    collisionFilter: { category: CAT_SHAPE, mask: MASK_ALL },
    friction: 0.76,
    frictionStatic: 0.9,
    frictionAir: 0.003,
    slop: 0.015,
  };

  switch (config.shape) {
    case 'cube': {
      const sz = 84;
      const body = Matter.Bodies.rectangle(x, y, sz * scale, sz * scale, {
        ...common,
        chamfer: { radius: 10 * scale },
        restitution: 0.24,
        density: 0.0025,
      });
      return { body, boxW: sz * scale, boxH: sz * scale, renderAngleOffset: 0, polyBox: 0, svgKind: 'rect' as const, w: sz, h: sz, r: 10 };
    }
    case 'beam': {
      const w = 212;
      const h = 42;
      const body = Matter.Bodies.rectangle(x, y, w * scale, h * scale, {
        ...common,
        chamfer: { radius: 8 * scale },
        restitution: 0.2,
        density: 0.0028,
      });
      return { body, boxW: w * scale, boxH: h * scale, renderAngleOffset: 0, polyBox: 0, svgKind: 'rect' as const, w, h, r: 8 };
    }
    case 'pillar': {
      const w = 50;
      const h = 124;
      const body = Matter.Bodies.rectangle(x, y, w * scale, h * scale, {
        ...common,
        chamfer: { radius: 8 * scale },
        restitution: 0.22,
        density: 0.0027,
      });
      return { body, boxW: w * scale, boxH: h * scale, renderAngleOffset: 0, polyBox: 0, svgKind: 'rect' as const, w, h, r: 8 };
    }
    case 'roof': {
      const triR = 64;
      const body = Matter.Bodies.polygon(x, y, 3, triR * scale, {
        ...common,
        chamfer: { radius: 6 * scale },
        restitution: 0.24,
        density: 0.0024,
      });
      Matter.Body.setAngle(body, Math.PI / 2);
      const box = 148;
      return { body, boxW: box * scale, boxH: box * scale, renderAngleOffset: -Math.PI / 2, polyBox: box, svgKind: 'poly' as const, w: box, h: box, r: 0 };
    }
    case 'dome': {
      const R = 64 * scale;
      const steps = 14;
      const verts: Matter.Vector[] = [];
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI + (Math.PI * i) / steps;
        verts.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
      }
      const body = Matter.Bodies.fromVertices(x, y, [verts], {
        ...common,
        restitution: 0.28,
        density: 0.0024,
      }, false);
      const box = 152;
      return { body, boxW: box * scale, boxH: box * scale, renderAngleOffset: 0, polyBox: box, svgKind: 'poly' as const, w: box, h: box, r: 0 };
    }
    case 'pebble': {
      const r = 34;
      const body = Matter.Bodies.circle(x, y, r * scale, {
        ...common,
        friction: 0.58,
        restitution: 0.5,
        density: 0.002,
      });
      return { body, boxW: r * 2 * scale, boxH: r * 2 * scale, renderAngleOffset: 0, polyBox: 0, svgKind: 'circle' as const, w: r * 2, h: r * 2, r };
    }
    case 'hex': {
      const R = 52;
      const body = Matter.Bodies.polygon(x, y, 6, R * scale, {
        ...common,
        chamfer: { radius: 7 * scale },
        restitution: 0.3,
        density: 0.0024,
      });
      const box = 124;
      return { body, boxW: box * scale, boxH: box * scale, renderAngleOffset: 0, polyBox: box, svgKind: 'poly' as const, w: box, h: box, r: 0 };
    }
  }
}

export function mountFooter(footer: HTMLElement, line?: LooseLine, pencilDraw?: PencilDrawBridge): void {
  const stage = document.querySelector<HTMLElement>('.showcase-stage');
  let stagePosition = stage && measureStage(stage);
  const arena = footer.querySelector<HTMLElement>('.clay-arena')!;
  // Reparent arena to <body> so shapes can travel across the ENTIRE website!
  document.body.append(arena);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const engine = Matter.Engine.create({
    gravity: { x: 0, y: 2.1, scale: 0.001 },
    positionIterations: 12,
    velocityIterations: 10,
    constraintIterations: 4,
  });
  const world = engine.world;

  let docW = Math.max(280, document.documentElement.clientWidth);
  let docH = Math.max(600, Math.ceil(footer.offsetTop + footer.offsetHeight));
  let currentScale = computeScale(docW);
  let walls: Matter.Body[] = [];
  const solids = new Map<string, SolidEntry>();
  const groupBits = new Map<Element, number>();
  const usedSolidBits = new Set<number>();

  function getGroupBit(groupEl: Element): number {
    const existing = groupBits.get(groupEl);
    if (existing !== undefined) return existing;
    for (let i = 0; i < MAX_SOLID_BITS; i++) {
      const bit = 1 << (SOLID_FIRST_BIT + i);
      if (!usedSolidBits.has(bit)) {
        usedSolidBits.add(bit);
        groupBits.set(groupEl, bit);
        return bit;
      }
    }
    return 1 << SOLID_FIRST_BIT;
  }
  let items: ShapeItem[] = [];
  const stickers: FloatingSticker[] = [];
  let hasDroppedOnce = false;
  let rafId = 0;
  let lastNow = performance.now();
  let accumulator = 0;
  let solidsDirty = true;

  let activeItem: ShapeItem | null = null;
  let activeSticker: FloatingSticker | null = null;
  let activePointerId: number | null = null;
  let stickerGrabOffX = 0;
  let stickerGrabOffY = 0;
  let dragConstraint: Matter.Constraint | null = null;
  let dragClientX = 0;
  let dragClientY = 0;
  let downClientX = 0;
  let downClientY = 0;
  let downTime = 0;
  let movedFar = false;
  let suppressClickId: string | null = null;
  let suppressClickTimer = 0;

  function measureDocBounds(): { width: number; height: number; footerTop: number; footerH: number } {
    const fRect = footer.getBoundingClientRect();
    const footerTop = window.scrollY + fRect.top;
    const footerH = fRect.height;
    return {
      width: Math.max(280, document.documentElement.clientWidth),
      height: Math.max(600, Math.ceil(footerTop + footerH)),
      footerTop,
      footerH,
    };
  }

  function buildWalls(): void {
    arena.style.height = `${docH}px`;
    if (walls.length) Matter.Composite.remove(world, walls);
    const opts: Matter.IChamferableBodyDefinition = {
      isStatic: true,
      collisionFilter: { category: CAT_WALL, mask: MASK_ALL },
      restitution: 0.25,
      friction: 0.85,
      frictionStatic: 0.95,
      slop: 0.01,
    };
    walls = [
      Matter.Bodies.rectangle(docW * 0.5, docH + WALL_THICKNESS * 0.5, docW + WALL_THICKNESS * 2, WALL_THICKNESS, opts),
      Matter.Bodies.rectangle(docW * 0.5, -WALL_THICKNESS * 0.5, docW + WALL_THICKNESS * 2, WALL_THICKNESS, opts),
      Matter.Bodies.rectangle(-WALL_THICKNESS * 0.5, docH * 0.5, WALL_THICKNESS, docH + WALL_THICKNESS * 2, opts),
      Matter.Bodies.rectangle(docW + WALL_THICKNESS * 0.5, docH * 0.5, WALL_THICKNESS, docH + WALL_THICKNESS * 2, opts),
    ];
    Matter.Composite.add(world, walls);
  }

  // Keep immovable static Matter.js colliders tightly aligned with real visible boards, buttons & glyphs
  function syncSolids(): void {
    const specs = collectSolidSpecs();
    const seenKeys = new Set<string>();
    const activeGroups = new Set<Element>();

    for (const sp of specs) {
      seenKeys.add(sp.key);
      activeGroups.add(sp.groupEl);

      const existing = solids.get(sp.key);
      if (
        existing &&
        Math.abs(existing.w - sp.w) < 2 &&
        Math.abs(existing.h - sp.h) < 2 &&
        Math.abs(existing.radius - sp.radius) < 2
      ) {
        if (Math.abs(existing.cx - sp.cx) > 0.5 || Math.abs(existing.cy - sp.cy) > 0.5) {
          Matter.Body.setPosition(existing.body, { x: sp.cx, y: sp.cy });
          existing.cx = sp.cx;
          existing.cy = sp.cy;
        }
        if (Math.abs(existing.angle - sp.angle) > 0.005) {
          Matter.Body.setAngle(existing.body, sp.angle);
          existing.angle = sp.angle;
        }
        continue;
      }

      const bit = existing ? existing.bit : getGroupBit(sp.groupEl);
      if (existing) {
        Matter.Composite.remove(world, existing.body);
      }

      const body = Matter.Bodies.rectangle(sp.cx, sp.cy, sp.w, sp.h, {
        isStatic: true,
        angle: sp.angle,
        collisionFilter: { category: bit, mask: CAT_SHAPE },
        chamfer: sp.radius > 2 ? { radius: sp.radius } : undefined,
        restitution: 0.24,
        friction: 0.82,
        frictionStatic: 0.92,
        slop: 0.015,
      });
      Matter.Composite.add(world, body);
      solids.set(sp.key, {
        body,
        bit,
        cx: sp.cx,
        cy: sp.cy,
        w: sp.w,
        h: sp.h,
        angle: sp.angle,
        radius: sp.radius,
      });
    }

    for (const [key, entry] of solids) {
      if (!seenKeys.has(key)) {
        Matter.Composite.remove(world, entry.body);
        solids.delete(key);
      }
    }
    for (const [el, bit] of groupBits) {
      if (!activeGroups.has(el)) {
        usedSolidBits.delete(bit);
        groupBits.delete(el);
      }
    }

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__claySolids = () =>
        [...solids.entries()].map(([key, s]) => ({
          key,
          verts: s.body.vertices.map((v) => [Math.round(v.x), Math.round(v.y)]),
        }));
    }
    solidsDirty = false;
  }

  function applyShapeSize(item: ShapeItem): void {
    item.el.style.width = `${item.boxW.toFixed(1)}px`;
    item.el.style.height = `${item.boxH.toFixed(1)}px`;
    if (item.contentEl) {
      item.contentEl.style.fontSize = `${Math.max(11, Math.round(item.fontPx * currentScale))}px`;
      const iconSvg = item.contentEl.querySelector('svg');
      if (iconSvg) {
        const sz = Math.round(item.iconPx * currentScale);
        iconSvg.style.width = `${sz}px`;
        iconSvg.style.height = `${sz}px`;
      }
    }
  }

  function updateDragPoint(): void {
    if (activeSticker) {
      const halfW = activeSticker.width * 0.45;
      const halfH = activeSticker.height * 0.45;
      const nx = clamp(dragClientX + window.scrollX - stickerGrabOffX, halfW, Math.max(halfW, docW - halfW));
      const ny = clamp(dragClientY + window.scrollY - stickerGrabOffY, halfH, Math.max(halfH, docH - halfH));
      Matter.Body.setPosition(activeSticker.body, { x: nx, y: ny });
      Matter.Body.setVelocity(activeSticker.body, { x: 0, y: 0 });
      renderStickers();
      if (activeSticker.kind === 'pencil' && pencilDraw) {
        // Graphite tip (50,97) rotated 35deg CW inside keepsakes.svg cell => (-0.27*w, +0.385*h) from center
        const tipClientX = nx - window.scrollX - 0.27 * activeSticker.width;
        const tipClientY = ny - window.scrollY + 0.385 * activeSticker.height;
        const writing = pencilDraw.onMove(tipClientX, tipClientY);
        activeSticker.el.classList.toggle('is-writing', writing);
        if (writing) {
          activeSticker.el.style.setProperty('--pen-ink', pencilDraw.activeColor());
        }
      }
      return;
    }
    if (!dragConstraint) return;
    dragConstraint.pointA.x = clamp(dragClientX + window.scrollX, 8, Math.max(8, docW - 8));
    dragConstraint.pointA.y = clamp(dragClientY + window.scrollY, 8, Math.max(8, docH - 8));
  }

  function renderStickers(): void {
    for (const s of stickers) {
      if (s.stickyHost) {
        // Placed stickers share the sticky frame, even after being dragged.
        const lx = s.localCx - s.width * 0.5;
        const ly = s.localCy - s.height * 0.5;
        s.el.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0) rotate(${s.angle.toFixed(4)}rad)`;
        continue;
      }
      const tx = s.body.position.x - s.width * 0.5;
      const ty = s.body.position.y - s.height * 0.5;
      const heldScale = s === activeSticker ? ' scale(1.08)' : '';
      s.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${s.angle.toFixed(4)}rad)${heldScale}`;
    }
  }

  function syncStickyStickerBodies(): void {
    for (const s of stickers) {
      if (!s.stickyHost) continue;
      const hr = s.stickyHost.getBoundingClientRect();
      const cx = hr.left + window.scrollX + s.localCx;
      const cy = hr.top + window.scrollY + s.localCy;
      if (Math.abs(s.body.position.x - cx) > 0.5 || Math.abs(s.body.position.y - cy) > 0.5) {
        Matter.Body.setPosition(s.body, { x: cx, y: cy });
      }
    }
  }

  function measureUnrotatedSize(el: Element): { w: number; h: number; angle: number } {
    const cs = getComputedStyle(el);
    const tr = cs.transform;
    const angle = tr && tr !== 'none' ? Math.atan2(new DOMMatrixReadOnly(tr).b, new DOMMatrixReadOnly(tr).a) : 0;
    const w = parseFloat(cs.width) || el.getBoundingClientRect().width;
    const h = parseFloat(cs.height) || el.getBoundingClientRect().height;
    return { w, h, angle };
  }

  function createStickerBody(kind: StickerKind, cx: number, cy: number, w: number, h: number, angle: number): Matter.Body {
    const opts: Matter.IBodyDefinition = {
      isStatic: true,
      collisionFilter: { category: CAT_WALL, mask: CAT_SHAPE },
      restitution: 0.28,
      friction: 0.84,
      frictionStatic: 0.94,
      slop: 0.015,
    };
    const r = Math.min(w, h);
    if (kind === 'star') {
      const body = Matter.Bodies.polygon(cx, cy, 5, r * 0.45, {
        ...opts,
        chamfer: { radius: r * 0.13 },
      });
      Matter.Body.setAngle(body, angle - Math.PI * 0.1);
      return body;
    }
    if (kind === 'rocket' || kind === 'pencil') {
      const body = Matter.Bodies.rectangle(cx, cy, r * 0.46, r * 0.84, {
        ...opts,
        chamfer: { radius: r * 0.16 },
      });
      Matter.Body.setAngle(body, angle + 0.61);
      return body;
    }
    if (kind === 'letter') {
      const body = Matter.Bodies.rectangle(cx, cy, r * 0.84, r * 0.64, {
        ...opts,
        chamfer: { radius: r * 0.12 },
      });
      Matter.Body.setAngle(body, angle - 0.21);
      return body;
    }
    if (kind === 'trophy') {
      const body = Matter.Bodies.rectangle(cx, cy, r * 0.68, r * 0.82, {
        ...opts,
        chamfer: { radius: r * 0.14 },
      });
      Matter.Body.setAngle(body, angle - 0.21);
      return body;
    }
    // Heart & palette: plush rounded disc collider matching visible silhouette
    return Matter.Bodies.circle(cx, cy, r * 0.42, opts);
  }

  function measureHeadingCharm(h2: Element): { cx: number; cy: number; w: number; h: number } {
    const rect = h2.getBoundingClientRect();
    const fontSize = parseFloat(getComputedStyle(h2).fontSize) || 48;
    const size = fontSize * 1.28;
    const left = rect.left + window.scrollX - fontSize * 0.16;
    const cy = rect.top + window.scrollY + rect.height * 0.5;
    return { cx: left + size * 0.5, cy, w: size, h: size };
  }

  function bindStickerPointer(sticker: FloatingSticker): void {
    sticker.el.addEventListener('dragstart', (e) => e.preventDefault());
    sticker.el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (activePointerId !== null) return;
      e.stopPropagation();

      // If still anchored inside sticky .showcase-frame, reparent to full-page arena BEFORE pointer capture!
      if (sticker.stickyHost) {
        const liveRect = sticker.el.getBoundingClientRect();
        const docCx = liveRect.left + window.scrollX + liveRect.width * 0.5;
        const docCy = liveRect.top + window.scrollY + liveRect.height * 0.5;
        Matter.Body.setPosition(sticker.body, { x: docCx, y: docCy });
        sticker.el.classList.remove('clay-sticker--anchored');
        sticker.stickyHost = null;
        arena.append(sticker.el);
      }

      activeSticker = sticker;
      activePointerId = e.pointerId;
      dragClientX = e.clientX;
      dragClientY = e.clientY;
      downClientX = e.clientX;
      downClientY = e.clientY;
      movedFar = false;
      stickerGrabOffX = e.clientX + window.scrollX - sticker.body.position.x;
      stickerGrabOffY = e.clientY + window.scrollY - sticker.body.position.y;
      sticker.moved = true;
      sticker.el.classList.add('is-held');
      if (sticker.kind === 'pencil' && pencilDraw) {
        pencilDraw.onPickUp();
      }
      renderStickers();
      try { sticker.el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      startLoop();
    });
  }

  function initStickers(): void {
    // 1. All 5 gold 3D stars (Hero, Skills board, Projects showcase)
    document.querySelectorAll<SVGElement>(STAR_SELECTOR).forEach((src, idx) => {
      const rect = src.getBoundingClientRect();
      const { w, h, angle } = measureUnrotatedSize(src);
      if (w < 12 || h < 12) return;
      const cx = rect.left + window.scrollX + rect.width * 0.5;
      const cy = rect.top + window.scrollY + rect.height * 0.5;
      const stickyHost = src.closest<HTMLElement>('.showcase-frame');
      const hostRect = stickyHost ? stickyHost.getBoundingClientRect() : null;
      const localCx = hostRect ? rect.left + rect.width * 0.5 - hostRect.left : 0;
      const localCy = hostRect ? rect.top + rect.height * 0.5 - hostRect.top : 0;

      const holder = document.createElement('div');
      holder.className = `clay-sticker clay-sticker--star${stickyHost ? ' clay-sticker--anchored' : ''}`;
      holder.style.width = `${w.toFixed(1)}px`;
      holder.style.height = `${h.toFixed(1)}px`;
      const srcFilter = getComputedStyle(src).filter;
      if (srcFilter && srcFilter !== 'none') holder.style.filter = srcFilter;
      holder.setAttribute('aria-label', 'Movable star sticker');
      holder.setAttribute('role', 'img');

      const clone = src.cloneNode(true) as SVGElement;
      clone.removeAttribute('class');
      clone.style.cssText = 'position:static;width:100%;height:100%;transform:none;filter:none;visibility:visible;';
      clone.querySelectorAll('defs').forEach((d) => d.remove());
      holder.append(clone);

      // Keep original in DOM with visibility:hidden so layout & <defs id="star"> stay live!
      src.style.visibility = 'hidden';

      const body = createStickerBody('star', cx, cy, w, h, angle);
      Matter.Composite.add(world, body);
      const sticker: FloatingSticker = {
        id: `sticker-star-${idx}`,
        kind: 'star',
        sourceEl: src,
        isHeadingCharm: false,
        stickyHost,
        localCx,
        localCy,
        el: holder,
        body,
        width: w,
        height: h,
        angle,
        moved: false,
      };
      bindStickerPointer(sticker);
      (stickyHost ?? arena).append(holder);
      stickers.push(sticker);
    });

    // 2. All 6 section heading clay charms from src/keepsakes.svg (heart, trophy, pencil, rocket, palette, letter)
    HEADING_CHARMS.forEach((def) => {
      const h2 = document.getElementById(def.id);
      if (!h2) return;
      const { cx, cy, w, h } = measureHeadingCharm(h2);
      if (w < 12) return;
      const stickyHost = h2.closest<HTMLElement>('.showcase-frame');
      const hostRect = stickyHost ? stickyHost.getBoundingClientRect() : null;
      const localCx = hostRect ? cx - window.scrollX - hostRect.left : 0;
      const localCy = hostRect ? cy - window.scrollY - hostRect.top : 0;

      const holder = document.createElement('div');
      holder.className = `clay-sticker clay-sticker--${def.kind}${stickyHost ? ' clay-sticker--anchored' : ''}`;
      holder.style.width = `${w.toFixed(1)}px`;
      holder.style.height = `${h.toFixed(1)}px`;
      holder.style.backgroundImage = `url("${keepsakesUrl}")`;
      holder.style.backgroundRepeat = 'no-repeat';
      holder.style.backgroundSize = '600% auto';
      holder.style.backgroundPosition = `${def.charmPos} center`;
      const h2Filter = getComputedStyle(h2).filter;
      if (h2Filter && h2Filter !== 'none') holder.style.filter = h2Filter;
      if (def.kind === 'pencil') holder.title = 'Tap to draw or drag onto the skills board';
      holder.setAttribute('aria-label', def.label);
      holder.setAttribute('role', 'img');

      h2.classList.add('has-movable-charm');

      const body = createStickerBody(def.kind, cx, cy, w, h, 0);
      Matter.Composite.add(world, body);
      const sticker: FloatingSticker = {
        id: `sticker-${def.kind}`,
        kind: def.kind,
        sourceEl: h2,
        isHeadingCharm: true,
        stickyHost,
        localCx,
        localCy,
        el: holder,
        body,
        width: w,
        height: h,
        angle: 0,
        moved: false,
      };
      bindStickerPointer(sticker);
      (stickyHost ?? arena).append(holder);
      stickers.push(sticker);
    });

    renderStickers();
  }

  function syncStickersOnResize(): void {
    for (const s of stickers) {
      if (!s.moved) {
        let cx: number;
        let cy: number;
        let w: number;
        let h: number;
        let angle = 0;
        if (s.isHeadingCharm) {
          ({ cx, cy, w, h } = measureHeadingCharm(s.sourceEl));
        } else {
          const rect = s.sourceEl.getBoundingClientRect();
          ({ w, h, angle } = measureUnrotatedSize(s.sourceEl));
          cx = rect.left + window.scrollX + rect.width * 0.5;
          cy = rect.top + window.scrollY + rect.height * 0.5;
        }
        if (w < 12 || h < 12) continue;
        if (s.stickyHost) {
          const hostRect = s.stickyHost.getBoundingClientRect();
          s.localCx = cx - window.scrollX - hostRect.left;
          s.localCy = cy - window.scrollY - hostRect.top;
        }
        s.width = w;
        s.height = h;
        s.angle = angle;
        s.el.style.width = `${w.toFixed(1)}px`;
        s.el.style.height = `${h.toFixed(1)}px`;
        Matter.Composite.remove(world, s.body);
        s.body = createStickerBody(s.kind, cx, cy, w, h, angle);
        Matter.Composite.add(world, s.body);
      } else {
        const halfW = s.width * 0.45;
        const halfH = s.height * 0.45;
        if (s.stickyHost) {
          s.localCx = clamp(s.localCx, halfW, Math.max(halfW, s.stickyHost.clientWidth - halfW));
          s.localCy = clamp(s.localCy, halfH, Math.max(halfH, s.stickyHost.clientHeight - halfH));
          continue;
        }
        const nx = clamp(s.body.position.x, halfW, Math.max(halfW, docW - halfW));
        const ny = clamp(s.body.position.y, halfH, Math.max(halfH, docH - halfH));
        Matter.Body.setPosition(s.body, { x: nx, y: ny });
      }
    }
    syncStickyStickerBodies();
    renderStickers();
  }

  function attachDragHandlers(el: HTMLElement, item: ShapeItem): void {
    el.addEventListener('dragstart', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (activePointerId !== null) return;
      activeItem = item;
      activePointerId = e.pointerId;
      dragClientX = e.clientX;
      dragClientY = e.clientY;
      downClientX = e.clientX;
      downClientY = e.clientY;
      downTime = performance.now();
      movedFar = false;

      syncSolids();
      const px = clamp(e.clientX + window.scrollX, 10, Math.max(10, docW - 10));
      const py = clamp(e.clientY + window.scrollY, 10, Math.max(10, docH - 10));

      dragConstraint = Matter.Constraint.create({
        pointA: { x: px, y: py },
        bodyB: item.body,
        pointB: {
          x: px - item.body.position.x,
          y: py - item.body.position.y,
        },
        stiffness: 0.16,
        damping: 0.18,
        length: 0,
      });
      Matter.Composite.add(world, dragConstraint);

      item.el.classList.add('is-held');
      try { item.el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      startLoop();
    });

    if (item.isLink) {
      el.addEventListener('click', (e) => {
        if (suppressClickId === item.id) {
          e.preventDefault();
          e.stopPropagation();
        }
      });
    }
  }

  // Per-solid one-way upward pass-through: dragging up through one element NEVER disables others!
  function updateShapeSolidMask(item: ShapeItem): void {
    const body = item.body;
    const isHeld = item === activeItem && dragConstraint !== null;
    const pullY = isHeld && dragConstraint ? dragConstraint.pointA.y : body.position.y;
    let nextIgnored = 0;

    for (const entry of solids.values()) {
      const sb = entry.body.bounds;
      const horizOverlap = body.bounds.max.x > sb.min.x && body.bounds.min.x < sb.max.x;
      const overlapsNow =
        horizOverlap &&
        Matter.Bounds.overlaps(body.bounds, sb) &&
        Matter.Collision.collides(body, entry.body) !== null;

      if (isHeld) {
        const stillBelowTop = body.bounds.max.y > sb.min.y + 6;
        const liftingAcross =
          pullY < sb.min.y + 12 || (pullY < body.position.y - 28 && body.bounds.min.y < sb.max.y + 24);
        const alreadyIgnored = (item.ignoredSolidMask & entry.bit) !== 0;

        if ((horizOverlap && stillBelowTop && liftingAcross) || (alreadyIgnored && overlapsNow)) {
          nextIgnored |= entry.bit;
        }
      } else if ((item.ignoredSolidMask & entry.bit) !== 0 && overlapsNow) {
        // Keep ONLY this specific solid disabled until the shape exits it (never disables boards below!)
        nextIgnored |= entry.bit;
      }
    }

    item.ignoredSolidMask = nextIgnored;
    body.collisionFilter.mask = MASK_ALL & ~nextIgnored;
  }

  function clampIfEscaped(body: Matter.Body, forceClamp = false): void {
    const halfW = (body.bounds.max.x - body.bounds.min.x) * 0.5;
    const halfH = (body.bounds.max.y - body.bounds.min.y) * 0.5;
    const minX = halfW;
    const maxX = Math.max(halfW, docW - halfW);
    const minY = halfH;
    const maxY = Math.max(halfH, docH - halfH);
    const out =
      body.position.x < -8 ||
      body.position.x > docW + 8 ||
      body.position.y < -8 ||
      body.position.y > docH + 8;

    if (forceClamp || out) {
      const nx = clamp(body.position.x, minX, maxX);
      const ny = clamp(body.position.y, minY, maxY);
      if (nx !== body.position.x || ny !== body.position.y) {
        Matter.Body.setPosition(body, { x: nx, y: ny });
        if (forceClamp) {
          Matter.Body.setVelocity(body, { x: body.velocity.x * 0.5, y: body.velocity.y * 0.5 });
        }
      }
    }
  }

  function renderItems(): void {
    for (const item of items) {
      const { x, y } = item.body.position;
      const angle = item.body.angle + item.renderAngleOffset;
      const tx = x - item.boxW * 0.5;
      const ty = y - item.boxH * 0.5;
      const s = item.squash;

      if (Math.abs(s) > 0.002) {
        const local = item.squashAngle - angle;
        const scaleAlong = 1 - s;
        const scalePerp = 1 + s * 0.72;
        item.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad) rotate(${local.toFixed(3)}rad) scale(${scaleAlong.toFixed(3)}, ${scalePerp.toFixed(3)}) rotate(${(-local).toFixed(3)}rad)`;
      } else {
        item.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad)`;
      }
    }
  }

  function clearDrag(drawOnBoard = false): void {
    if (dragConstraint) {
      Matter.Composite.remove(world, dragConstraint);
      dragConstraint = null;
    }
    if (activeSticker) {
      if (activeSticker.kind === 'pencil' && pencilDraw) {
        pencilDraw.onEnd(drawOnBoard);
        if (drawOnBoard) {
          // Park the charm at its heading so it won't cover the next stroke.
          const { cx, cy } = measureHeadingCharm(activeSticker.sourceEl);
          Matter.Body.setPosition(activeSticker.body, { x: cx, y: cy });
          activeSticker.moved = false;
        }
        activeSticker.el.classList.remove('is-writing');
      }
      activeSticker.el.classList.remove('is-held');
      if (activePointerId !== null) {
        try { activeSticker.el.releasePointerCapture(activePointerId); } catch { /* ignore */ }
      }
      // Determine the host at drop time, regardless of where the charm began.
      if (stage && insideStage(measureStage(stage), activeSticker.body.position.y)) {
        const rect = stage.getBoundingClientRect();
        activeSticker.localCx = activeSticker.body.position.x - window.scrollX - rect.left;
        activeSticker.localCy = activeSticker.body.position.y - window.scrollY - rect.top;
        activeSticker.stickyHost = stage;
        activeSticker.el.classList.add('clay-sticker--anchored');
        stage.append(activeSticker.el);
      }
      activeSticker = null;
      activePointerId = null;
      renderStickers();
      return;
    }
    if (!activeItem) return;
    activeItem.el.classList.remove('is-held');
    if (activePointerId !== null) {
      try { activeItem.el.releasePointerCapture(activePointerId); } catch { /* ignore */ }
    }
    activeItem = null;
    activePointerId = null;
  }

  function createItems(resting: boolean): void {
    clearDrag();
    for (const item of items) {
      Matter.Composite.remove(world, item.body);
      item.el.remove();
    }
    items = [];

    const m = measureDocBounds();
    docW = m.width;
    docH = m.height;
    currentScale = computeScale(docW);
    buildWalls();
    syncSolids();
    syncStickersOnResize();

    const footerTop = m.footerTop;
    const footerH = m.footerH;

    // 1. Link shapes
    const linkXs: Record<FooterLinkConfig['id'], number> = {
      github: 0.16,
      linkedin: 0.39,
      email: 0.61,
      resume: 0.83,
    };
    const linkFloorH: Record<FooterLinkConfig['id'], number> = {
      github: CIRCLE_R,
      linkedin: 59.34,
      email: SQUARE_SIZE * 0.5,
      resume: PILL_H * 0.5,
    };
    const linkDropY: Record<FooterLinkConfig['id'], number> = {
      github: 0.68,
      linkedin: 0.70,
      email: 0.68,
      resume: 0.70,
    };

    for (const config of FOOTER_LINKS) {
      const pad = Math.min(88 * currentScale, docW * 0.15);
      const x = clamp(docW * linkXs[config.id], pad, docW - pad);
      const y = resting
        ? docH - linkFloorH[config.id] * currentScale
        : footerTop + Math.max(160 * currentScale, footerH * linkDropY[config.id]);

      const spec = createLinkPhysics(config, x, y, currentScale);
      const baseAngle = config.shape === 'triangle' ? Math.PI / 2 : 0;
      const spin = resting ? 0 : (Math.random() - 0.5) * (config.shape === 'triangle' ? 0.06 : 0.14);
      Matter.Body.setAngle(spec.body, baseAngle + spin);
      Matter.Composite.add(world, spec.body);

      const el = document.createElement('a');
      el.className = `clay-shape clay-link clay-shape--${config.shape}${spec.polyBox ? ' clay-shape--poly' : ''}`;
      el.dataset.id = config.id;
      el.href = config.href;
      el.draggable = false;
      el.setAttribute('aria-label', config.ariaLabel);
      if (config.external) {
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      }

      el.innerHTML = spec.polyBox
        ? polygonSvgFromBody(spec.body, spec.renderAngleOffset, spec.polyBox, currentScale, spec.fill, spec.stroke)
        : config.shape === 'circle'
          ? circleSvg(CIRCLE_R, spec.fill, spec.stroke)
          : config.shape === 'square'
            ? rectSvg(SQUARE_SIZE, SQUARE_SIZE, SQUARE_CHAMFER, spec.fill, spec.stroke)
            : rectSvg(PILL_W, PILL_H, PILL_CHAMFER, spec.fill, spec.stroke);

      const contentEl = document.createElement('span');
      contentEl.className = 'clay-shape-content';
      contentEl.innerHTML = `${ICONS[config.id]}<span>${config.label}</span>`;
      el.append(contentEl);

      const item: ShapeItem = {
        id: config.id,
        isLink: true,
        body: spec.body,
        el,
        contentEl,
        boxW: spec.boxW,
        boxH: spec.boxH,
        renderAngleOffset: spec.renderAngleOffset,
        fontPx: spec.fontPx,
        iconPx: spec.iconPx,
        squash: 0,
        squashVel: 0,
        squashAngle: Math.PI * 0.5,
        ignoredSolidMask: 0,
      };
      applyShapeSize(item);
      attachDragHandlers(el, item);
      arena.append(el);
      items.push(item);
    }

    // 2. Empty decorative clay building blocks
    const toyRestSlots = [
      { x: 0.08, yOff: 27 },
      { x: 0.28, yOff: 42 },
      { x: 0.50, yOff: 21 },
      { x: 0.72, yOff: 62 },
      { x: 0.92, yOff: 42 },
      { x: 0.28, yOff: 120 },
      { x: 0.64, yOff: 56 },
      { x: 0.84, yOff: 120 },
    ];

    TOY_BLOCKS.forEach((toy, idx) => {
      const pad = Math.min(64 * currentScale, docW * 0.12);
      const slot = toyRestSlots[idx];
      const x = clamp(docW * (resting ? slot.x : toy.spawnX), pad, docW - pad);
      const y = resting
        ? docH - slot.yOff * currentScale
        : footerTop + Math.max(150 * currentScale, footerH * toy.spawnY);

      const spec = createToyPhysics(toy, x, y, currentScale);
      const baseAngle = toy.shape === 'roof' ? Math.PI / 2 : 0;
      const spin = resting ? 0 : (toy.angle ?? 0) + (Math.random() - 0.5) * 0.08;
      Matter.Body.setAngle(spec.body, baseAngle + spin);
      Matter.Composite.add(world, spec.body);

      const el = document.createElement('div');
      el.className = `clay-shape clay-toy${spec.polyBox ? ' clay-shape--poly' : ''}`;
      el.dataset.id = toy.id;
      el.setAttribute('aria-hidden', 'true');

      el.innerHTML =
        spec.svgKind === 'poly'
          ? polygonSvgFromBody(spec.body, spec.renderAngleOffset, spec.polyBox, currentScale, toy.fill, toy.stroke)
          : spec.svgKind === 'circle'
            ? circleSvg(spec.r, toy.fill, toy.stroke)
            : rectSvg(spec.w, spec.h, spec.r, toy.fill, toy.stroke);

      const item: ShapeItem = {
        id: toy.id,
        isLink: false,
        body: spec.body,
        el,
        contentEl: null,
        boxW: spec.boxW,
        boxH: spec.boxH,
        renderAngleOffset: spec.renderAngleOffset,
        fontPx: 0,
        iconPx: 0,
        squash: 0,
        squashVel: 0,
        squashAngle: Math.PI * 0.5,
        ignoredSolidMask: 0,
      };
      applyShapeSize(item);
      attachDragHandlers(el, item);
      arena.append(el);
      items.push(item);
    });

    if (resting) {
      for (const item of items) clampIfEscaped(item.body, true);
    }
    renderItems();
  }

  function anyShapeActiveOrNearViewport(): boolean {
    if (activeItem || activeSticker || line?.active) return true;
    const viewTop = window.scrollY - 260;
    const viewBottom = window.scrollY + window.innerHeight + 260;
    for (const item of items) {
      const b = item.body.bounds;
      if (b.max.y >= viewTop && b.min.y <= viewBottom) return true;
      const spd = Math.hypot(item.body.velocity.x, item.body.velocity.y);
      if (spd > 0.12 || Math.abs(item.body.angularVelocity) > 0.008) return true;
      if (item.ignoredSolidMask !== 0) return true;
    }
    return false;
  }

  function onPointerMove(e: PointerEvent): void {
    if (activeSticker && e.pointerId === activePointerId) {
      dragClientX = e.clientX;
      dragClientY = e.clientY;
      if (Math.hypot(e.clientX - downClientX, e.clientY - downClientY) > 7) movedFar = true;
      updateDragPoint();
      return;
    }
    if (!activeItem || !dragConstraint || e.pointerId !== activePointerId) return;
    dragClientX = e.clientX;
    dragClientY = e.clientY;
    if (Math.hypot(e.clientX - downClientX, e.clientY - downClientY) > 7) {
      movedFar = true;
    }
    updateDragPoint();
  }

  function onPointerEnd(e: PointerEvent): void {
    if (activeSticker && e.pointerId === activePointerId) {
      const draw = e.type === 'pointerup' && activeSticker.kind === 'pencil'
        && (!movedFar || activeSticker.el.classList.contains('is-writing'));
      clearDrag(draw);
      return;
    }
    if (!activeItem || e.pointerId !== activePointerId) return;
    const item = activeItem;
    const elapsed = performance.now() - downTime;
    const dist = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
    const wasDrag = movedFar || dist > 7 || elapsed > 380;

    if (item.isLink && wasDrag) {
      suppressClickId = item.id;
      window.clearTimeout(suppressClickTimer);
      suppressClickTimer = window.setTimeout(() => {
        suppressClickId = null;
      }, 120);
    }
    clearDrag();
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerEnd);
  window.addEventListener('pointercancel', onPointerEnd);

  Matter.Events.on(engine, 'collisionStart', (event) => {
    if (reduced.matches) return;
    const map = new Map<number, ShapeItem>();
    for (const item of items) map.set(item.body.id, item);

    for (const pair of event.pairs) {
      const bodyA = pair.bodyA.parent;
      const bodyB = pair.bodyB.parent;
      const a = map.get(bodyA.id);
      const b = map.get(bodyB.id);
      const rvx = bodyB.velocity.x - bodyA.velocity.x;
      const rvy = bodyB.velocity.y - bodyA.velocity.y;
      const nx = pair.collision.normal.x;
      const ny = pair.collision.normal.y;
      const impact = Math.abs(rvx * nx + rvy * ny);
      if (impact < 1.1) continue;

      const impulse = Math.min(1.4, impact * 0.16);
      const angle = Math.atan2(ny, nx);
      if (a) {
        a.squashVel = clamp(a.squashVel + impulse, -2.0, 2.0);
        a.squashAngle = angle;
      }
      if (b) {
        b.squashVel = clamp(b.squashVel + impulse, -2.0, 2.0);
        b.squashAngle = angle;
      }
    }
  });

  function substep(dtSec: number): void {
    for (const item of items) {
      updateShapeSolidMask(item);
    }
    line?.beforeStep();
    Matter.Engine.update(engine, SUBSTEP_DT);
    line?.afterStep(docW, docH, engine.pairs.list, dtSec);

    for (const item of items) {
      const v = item.body.velocity;
      const speed = Math.hypot(v.x, v.y);
      if (speed > MAX_SPEED_PER_SUBSTEP) {
        const k = MAX_SPEED_PER_SUBSTEP / speed;
        Matter.Body.setVelocity(item.body, { x: v.x * k, y: v.y * k });
      }
      if (Math.abs(item.body.angularVelocity) > MAX_ANGULAR_SPEED) {
        Matter.Body.setAngularVelocity(
          item.body,
          Math.sign(item.body.angularVelocity) * MAX_ANGULAR_SPEED,
        );
      }

      clampIfEscaped(item.body, false);

      const accel = -380 * item.squash - 22 * item.squashVel;
      item.squashVel += accel * dtSec;
      item.squash = clamp(item.squash + item.squashVel * dtSec, -0.075, 0.075);
      if (Math.abs(item.squash) < 0.0008 && Math.abs(item.squashVel) < 0.004) {
        item.squash = 0;
        item.squashVel = 0;
      }
    }
  }

  function frame(now: number): void {
    rafId = 0;
    if (!anyShapeActiveOrNearViewport()) return;

    // Auto-scroll smoothly when dragging a shape or sticker near the top/bottom edge of the screen!
    if ((activeItem && dragConstraint) || activeSticker) {
      let scrollDelta = 0;
      if (dragClientY < EDGE_SCROLL_ZONE) {
        scrollDelta = -Math.ceil((EDGE_SCROLL_ZONE - dragClientY) * 0.22);
      } else if (dragClientY > window.innerHeight - EDGE_SCROLL_ZONE) {
        scrollDelta = Math.ceil((dragClientY - (window.innerHeight - EDGE_SCROLL_ZONE)) * 0.22);
      }
      if (scrollDelta !== 0) {
        window.scrollBy({ top: scrollDelta, behavior: 'instant' });
        updateDragPoint();
        solidsDirty = true;
      }
    }

    if (solidsDirty) {
      syncProjectMotion();
      syncSolids();
    }

    const rawDt = Math.min(Math.max(now - lastNow, 0), 50);
    lastNow = now;

    if (!reduced.matches) {
      accumulator += rawDt;
      let steps = 0;
      while (accumulator >= SUBSTEP_DT && steps < MAX_SUBSTEPS) {
        substep(SUBSTEP_DT * 0.001);
        accumulator -= SUBSTEP_DT;
        steps++;
      }
      if (steps === MAX_SUBSTEPS) accumulator = 0;
    } else if (activeItem && dragConstraint) {
      Matter.Body.setPosition(activeItem.body, {
        x: dragConstraint.pointA.x,
        y: dragConstraint.pointA.y,
      });
      Matter.Body.setVelocity(activeItem.body, { x: 0, y: 0 });
      clampIfEscaped(activeItem.body, true);
    }

    renderItems();
    rafId = requestAnimationFrame(frame);
  }

  function startLoop(): void {
    if (rafId) return;
    lastNow = performance.now();
    accumulator = 0;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop(): void {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function syncProjectMotion() {
    if (!stage || !stagePosition) return;
    const current = measureStage(stage);
    if (carryWithStage(stagePosition, current, items.map(item => item.body), line)) renderItems();
    stagePosition = current;
    syncStickyStickerBodies();
  }

  function handleResize(): void {
    stagePosition = stage && measureStage(stage);
    const m = measureDocBounds();
    const widthChanged = Math.abs(m.width - docW) >= 2;
    const heightChanged = Math.abs(m.height - docH) >= 2;
    if (!widthChanged && !heightChanged) {
      solidsDirty = true;
      return;
    }

    const prevScale = currentScale;
    const prevDocH = docH;
    docW = m.width;
    docH = m.height;
    currentScale = computeScale(docW);
    buildWalls();
    syncSolids();
    syncStickersOnResize();

    if (Math.abs(currentScale - prevScale) > 0.03) {
      const saved = items.map((item) => ({
        x: item.body.position.x,
        y: item.body.position.y + (docH - prevDocH),
        angle: item.body.angle,
      }));
      createItems(reduced.matches);
      saved.forEach((s, idx) => {
        const it = items[idx];
        if (!it) return;
        Matter.Body.setPosition(it.body, { x: s.x, y: s.y });
        Matter.Body.setAngle(it.body, s.angle);
        Matter.Body.setVelocity(it.body, { x: 0, y: 0 });
        clampIfEscaped(it.body, true);
      });
    } else {
      for (const item of items) {
        if (heightChanged && item.body.position.y > prevDocH - 220) {
          Matter.Body.setPosition(item.body, {
            x: item.body.position.x,
            y: item.body.position.y + (docH - prevDocH),
          });
        }
        clampIfEscaped(item.body, true);
      }
    }
    renderItems();
    if (!reduced.matches && anyShapeActiveOrNearViewport()) startLoop();
  }

  createItems(true);
  initStickers();
  if (line) {
    Matter.Composite.add(world, line.group);
    line.wake = () => {
      // Spawn once, before contact, even if the visitor hasn't scrolled here yet.
      if (!hasDroppedOnce) {
        hasDroppedOnce = true;
        createItems(false);
      }
      startLoop();
    };
  }

  window.addEventListener(
    'scroll',
    () => {
      solidsDirty = true;
      syncProjectMotion();
      if (activeItem || activeSticker) updateDragPoint();
      if (!reduced.matches && anyShapeActiveOrNearViewport()) startLoop();
    },
    { passive: true },
  );

  // Refresh dynamic colliders (active Project card, Skills tab height, etc.) after UI clicks/transitions
  window.addEventListener('click', () => {
    solidsDirty = true;
    window.setTimeout(() => { solidsDirty = true; }, 420);
  }, { passive: true });

  new ResizeObserver(handleResize).observe(document.documentElement);
  new ResizeObserver(() => {
    solidsDirty = true;
    handleResize();
  }).observe(footer);

  // Trigger playful initial drop the first time the visitor reaches the bottom footer
  new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !hasDroppedOnce && !reduced.matches) {
        hasDroppedOnce = true;
        createItems(false);
        startLoop();
      } else if (entry.isIntersecting && !reduced.matches) {
        startLoop();
      }
    },
    { threshold: 0.01, rootMargin: '120px' },
  ).observe(footer);

  reduced.addEventListener('change', () => {
    createItems(reduced.matches);
    if (reduced.matches) stopLoop();
    else if (anyShapeActiveOrNearViewport()) startLoop();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
      clearDrag();
    } else if (!reduced.matches && anyShapeActiveOrNearViewport()) {
      startLoop();
    }
  });
}
