import './footer.css';
import Matter from 'matter-js';
import { FOOTER_LINKS, type FooterLinkConfig } from './data/links';

type ToyShapeKind = 'cube' | 'beam' | 'pillar' | 'roof' | 'dome' | 'pebble' | 'hex';

interface ToyBlockConfig {
  id: string;
  shape: ToyShapeKind;
  fill: string;
  stroke: string;
  spawnX: number; // fraction of arenaW
  spawnY: number; // fraction of arenaH (for dynamic drop)
  angle?: number; // upright offset radians
  restOrder?: number;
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
  // Subtle dense-clay impact wobble spring
  squash: number;
  squashVel: number;
  squashAngle: number;
}

// 120 Hz fixed physics substeps for crisp stacking, true rolling, and rock-solid resting
const SUBSTEP_DT = 1000 / 120;
const MAX_SUBSTEPS = 6;
const WALL_THICKNESS = 220;
const MAX_SPEED_PER_SUBSTEP = 22;
const MAX_ANGULAR_SPEED = 0.24;
const STROKE_W = 2.6;
const STROKE_INSET = STROKE_W * 0.5;

// Matte clay link shape base dimensions (at scale = 1)
const CIRCLE_R = 86;
const TRIANGLE_R = 114;
const TRIANGLE_CHAMFER = 8;
const SQUARE_SIZE = 158;
const SQUARE_CHAMFER = 18;
const PILL_W = 240;
const PILL_H = 96;
const PILL_CHAMFER = 34;

// Empty matte clay building blocks — designed to stack, bridge, lean, topple & tell little stories!
const TOY_BLOCKS: readonly ToyBlockConfig[] = [
  { id: 'toy-cube-cream', shape: 'cube',   fill: '#fff5d4', stroke: '#dfca93', spawnX: 0.28, spawnY: 0.68, angle: -0.05 },
  { id: 'toy-beam-sky',   shape: 'beam',   fill: '#dceeff', stroke: '#9fc5e8', spawnX: 0.50, spawnY: 0.42, angle: 0.02 },
  { id: 'toy-pillar-red', shape: 'pillar', fill: '#ffccc6', stroke: '#e19c94', spawnX: 0.73, spawnY: 0.64, angle: 0.03 },
  { id: 'toy-roof-gold',  shape: 'roof',   fill: '#ffecb0', stroke: '#dfc270', spawnX: 0.29, spawnY: 0.46, angle: -0.03 },
  { id: 'toy-cube-peach', shape: 'cube',   fill: '#ffd9c2', stroke: '#e0ad8e', spawnX: 0.91, spawnY: 0.66, angle: 0.06 },
  { id: 'toy-dome-lilac', shape: 'dome',   fill: '#e6ddff', stroke: '#b8aae5', spawnX: 0.08, spawnY: 0.46, angle: 0.0 },
  { id: 'toy-pebble-mint',shape: 'pebble', fill: '#bdf2d9', stroke: '#86c8a8', spawnX: 0.64, spawnY: 0.39, angle: 0.0 },
  { id: 'toy-hex-blue',   shape: 'hex',    fill: '#d2dcff', stroke: '#9caee4', spawnX: 0.85, spawnY: 0.45, angle: 0.05 },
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

function computeScale(arenaWidth: number): number {
  return Math.max(0.42, Math.min(1.0, arenaWidth / 1180));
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

// Compute exact SVG polygon matching Matter.js body vertices relative to centroid at angle=0 upright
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
  if (config.shape === 'circle') {
    const body = Matter.Bodies.circle(x, y, CIRCLE_R * scale, {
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
      // Smooth convex semicircle dome (flat bottom, curved top — zero concave dependency!)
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

export function mountFooter(footer: HTMLElement): void {
  const arena = footer.querySelector<HTMLElement>('.clay-arena')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const engine = Matter.Engine.create({
    gravity: { x: 0, y: 2.1, scale: 0.001 },
    positionIterations: 12,
    velocityIterations: 10,
    constraintIterations: 4,
  });
  const world = engine.world;

  let arenaW = Math.max(280, arena.clientWidth);
  let arenaH = Math.max(260, arena.clientHeight);
  let currentScale = computeScale(arenaW);
  let walls: Matter.Body[] = [];
  let items: ShapeItem[] = [];
  let visible = false;
  let hasDroppedOnce = false;
  let rafId = 0;
  let lastNow = performance.now();
  let accumulator = 0;

  let activeItem: ShapeItem | null = null;
  let activePointerId: number | null = null;
  let dragConstraint: Matter.Constraint | null = null;
  let downClientX = 0;
  let downClientY = 0;
  let downTime = 0;
  let movedFar = false;
  let suppressClickId: string | null = null;
  let suppressClickTimer = 0;

  function buildWalls(): void {
    if (walls.length) Matter.Composite.remove(world, walls);
    const opts: Matter.IChamferableBodyDefinition = {
      isStatic: true,
      restitution: 0.25,
      friction: 0.85,
      frictionStatic: 0.95,
      slop: 0.01,
    };
    walls = [
      Matter.Bodies.rectangle(arenaW * 0.5, arenaH + WALL_THICKNESS * 0.5, arenaW + WALL_THICKNESS * 2, WALL_THICKNESS, opts),
      Matter.Bodies.rectangle(arenaW * 0.5, -WALL_THICKNESS * 0.5, arenaW + WALL_THICKNESS * 2, WALL_THICKNESS, opts),
      Matter.Bodies.rectangle(-WALL_THICKNESS * 0.5, arenaH * 0.5, WALL_THICKNESS, arenaH + WALL_THICKNESS * 2, opts),
      Matter.Bodies.rectangle(arenaW + WALL_THICKNESS * 0.5, arenaH * 0.5, WALL_THICKNESS, arenaH + WALL_THICKNESS * 2, opts),
    ];
    Matter.Composite.add(world, walls);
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

  function attachDragHandlers(el: HTMLElement, item: ShapeItem): void {
    el.addEventListener('dragstart', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (activePointerId !== null) return;
      activeItem = item;
      activePointerId = e.pointerId;
      downClientX = e.clientX;
      downClientY = e.clientY;
      downTime = performance.now();
      movedFar = false;

      const rect = arena.getBoundingClientRect();
      const px = clamp(e.clientX - rect.left, 10, Math.max(10, arenaW - 10));
      const py = clamp(e.clientY - rect.top, 10, Math.max(10, arenaH - 10));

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

  function clampIfEscaped(body: Matter.Body, forceClamp = false): void {
    const halfW = (body.bounds.max.x - body.bounds.min.x) * 0.5;
    const halfH = (body.bounds.max.y - body.bounds.min.y) * 0.5;
    const minX = halfW;
    const maxX = Math.max(halfW, arenaW - halfW);
    const minY = halfH;
    const maxY = Math.max(halfH, arenaH - halfH);
    const out =
      body.position.x < -8 ||
      body.position.x > arenaW + 8 ||
      body.position.y < -8 ||
      body.position.y > arenaH + 8;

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

  function clearDrag(): void {
    if (dragConstraint) {
      Matter.Composite.remove(world, dragConstraint);
      dragConstraint = null;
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
      const pad = Math.min(88 * currentScale, arenaW * 0.15);
      const x = clamp(arenaW * linkXs[config.id], pad, arenaW - pad);
      const y = resting
        ? arenaH - linkFloorH[config.id] * currentScale
        : Math.max(96 * currentScale, arenaH * linkDropY[config.id]);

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
      };
      applyShapeSize(item);
      attachDragHandlers(el, item);
      arena.append(el);
      items.push(item);
    }

    // 2. Empty decorative clay building blocks (no links — purely for stacking & play!)
    const toyRestSlots = [
      { x: 0.08, yOff: 27 }, // dome
      { x: 0.28, yOff: 42 }, // cream cube
      { x: 0.50, yOff: 21 }, // sky beam
      { x: 0.72, yOff: 62 }, // pillar
      { x: 0.92, yOff: 42 }, // peach cube
      { x: 0.28, yOff: 120 }, // roof (above cream cube)
      { x: 0.64, yOff: 56 }, // pebble
      { x: 0.84, yOff: 120 }, // hex
    ];

    TOY_BLOCKS.forEach((toy, idx) => {
      const pad = Math.min(64 * currentScale, arenaW * 0.12);
      const slot = toyRestSlots[idx];
      const x = clamp(arenaW * (resting ? slot.x : toy.spawnX), pad, arenaW - pad);
      const y = resting
        ? arenaH - slot.yOff * currentScale
        : Math.max(58 * currentScale, arenaH * toy.spawnY);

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
      };
      applyShapeSize(item);
      attachDragHandlers(el, item);
      arena.append(el);
      items.push(item);
    });

    // Under reduced motion keep resting shapes neatly inside bounds
    if (resting) {
      for (const item of items) clampIfEscaped(item.body, true);
    }
    renderItems();
  }

  function onPointerMove(e: PointerEvent): void {
    if (!activeItem || !dragConstraint || e.pointerId !== activePointerId) return;
    if (Math.hypot(e.clientX - downClientX, e.clientY - downClientY) > 7) {
      movedFar = true;
    }
    const rect = arena.getBoundingClientRect();
    dragConstraint.pointA.x = clamp(e.clientX - rect.left, 8, Math.max(8, arenaW - 8));
    dragConstraint.pointA.y = clamp(e.clientY - rect.top, 8, Math.max(8, arenaH - 8));
  }

  function onPointerEnd(e: PointerEvent): void {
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
      const a = map.get(pair.bodyA.id);
      const b = map.get(pair.bodyB.id);
      const rvx = pair.bodyB.velocity.x - pair.bodyA.velocity.x;
      const rvy = pair.bodyB.velocity.y - pair.bodyA.velocity.y;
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
    Matter.Engine.update(engine, SUBSTEP_DT);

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
    if (!visible && !activeItem) return;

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

  function handleResize(): void {
    const nextW = Math.max(280, arena.clientWidth);
    const nextH = Math.max(260, arena.clientHeight);
    if (nextW === arenaW && nextH === arenaH) return;

    const prevScale = currentScale;
    arenaW = nextW;
    arenaH = nextH;
    currentScale = computeScale(arenaW);
    buildWalls();

    if (Math.abs(currentScale - prevScale) > 0.03) {
      const saved = items.map((item) => ({
        x: item.body.position.x,
        y: item.body.position.y,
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
      for (const item of items) clampIfEscaped(item.body, true);
    }
    renderItems();
  }

  buildWalls();
  createItems(true);

  new ResizeObserver(handleResize).observe(arena);

  reduced.addEventListener('change', () => {
    createItems(reduced.matches);
    if (reduced.matches) stopLoop();
    else if (visible) startLoop();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
      clearDrag();
    } else if (visible && !reduced.matches) {
      startLoop();
    }
  });

  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        if (!hasDroppedOnce && !reduced.matches) {
          hasDroppedOnce = true;
          createItems(false);
        }
        if (!reduced.matches) startLoop();
      } else if (!activeItem) {
        stopLoop();
      }
    },
    { threshold: 0.01, rootMargin: '80px' },
  ).observe(footer);
}
