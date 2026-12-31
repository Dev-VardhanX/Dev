export interface RopeNode {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface RopeSample {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // local rope tangent angle in radians
}

export type RopeEnd = 'left' | 'right';

export interface RopeConfig {
  leftHookX: number;
  leftHookY: number;
  rightHookX: number;
  rightHookY: number;
  floorY: number;
  topY: number;
  minX?: number;
  maxX?: number;
}

const NODE_COUNT = 28; // 0 = left knot, 27 = right knot
const LAST = NODE_COUNT - 1;
const SUBSTEPS = 3;
const CONSTRAINT_ITERS = 14;

/**
 * Elastic Verlet clothesline rope supporting:
 * - Stretching up, down, left, and right with springy wave propagation
 * - Detaching either end (left or right) so it falls and whips under gravity
 * - Detaching both ends so the entire rope drops and drapes along the floor
 * - Reattaching either end by dragging near its hook (or clicking the hook)
 */
export class RopeSimulation {
  public readonly nodes: RopeNode[] = [];
  public readonly nodeCount = NODE_COUNT;

  public leftHookX = 40;
  public leftHookY = 30;
  public rightHookX = 1200;
  public rightHookY = 30;
  public floorY = 3200;
  public topY = -120;
  public minX = 16;
  public maxX = 1400;

  public leftAttached = true;
  public rightAttached = true;

  public segLen = 40;
  public restSpan = 1160;

  // Hook snap feedback animation pulses (1 -> 0)
  public leftHookPulse = 0;
  public rightHookPulse = 0;

  // Drag state
  private dragIndex = -1;
  private dragTargetX = 0;
  private dragTargetY = 0;
  private dragStartX = 0;
  private dragStartY = 0;
  private isDraggingEnd: RopeEnd | null = null;
  private snapDetachCooldown = 0;

  // Re-attach lerp feel
  private snapLeftFlash = 0;
  private snapRightFlash = 0;

  private initialized = false;
  private time = 0;

  constructor() {
    for (let i = 0; i < NODE_COUNT; i++) {
      this.nodes.push({ x: 0, y: 0, px: 0, py: 0 });
    }
  }

  public get isDetached(): boolean {
    return !this.leftAttached || !this.rightAttached;
  }

  public get bothDetached(): boolean {
    return !this.leftAttached && !this.rightAttached;
  }

  public get nearLeftHook(): boolean {
    if (this.leftAttached) return false;
    const n = this.nodes[0];
    return Math.hypot(n.x - this.leftHookX, n.y - this.leftHookY) < 76;
  }

  public get nearRightHook(): boolean {
    if (this.rightAttached) return false;
    const n = this.nodes[LAST];
    return Math.hypot(n.x - this.rightHookX, n.y - this.rightHookY) < 76;
  }

  public get leftPulse(): number {
    return Math.max(this.leftHookPulse, this.snapLeftFlash);
  }

  public get rightPulse(): number {
    return Math.max(this.rightHookPulse, this.snapRightFlash);
  }

  public configure(cfg: RopeConfig): void {
    const prevLeftX = this.leftHookX;
    const prevRightX = this.rightHookX;
    const prevHookY = this.leftHookY;

    this.leftHookX = cfg.leftHookX;
    this.leftHookY = cfg.leftHookY;
    this.rightHookX = cfg.rightHookX;
    this.rightHookY = cfg.rightHookY;
    this.floorY = Math.max(cfg.leftHookY + 120, cfg.floorY);
    this.topY = cfg.topY;
    this.minX = cfg.minX ?? Math.max(0, cfg.leftHookX - 24);
    this.maxX = cfg.maxX ?? cfg.rightHookX + 24;

    const newSpan = Math.max(120, this.rightHookX - this.leftHookX);
    this.restSpan = newSpan;
    // Slight extra slack (~0.35%) produces a charming natural ~7px clothesline sag at rest
    this.segLen = (newSpan * 1.0035) / LAST;

    if (!this.initialized) {
      this.resetNodes();
      this.initialized = true;
      return;
    }

    // Scale node X smoothly on viewport resize without exploding physics
    const prevSpan = Math.max(120, prevRightX - prevLeftX);
    if (Math.abs(prevSpan - newSpan) > 0.5 || Math.abs(prevHookY - this.leftHookY) > 0.5) {
      const ratio = newSpan / prevSpan;
      const dy = this.leftHookY - prevHookY;
      for (let i = 0; i < NODE_COUNT; i++) {
        const n = this.nodes[i];
        n.x = this.leftHookX + (n.x - prevLeftX) * ratio;
        n.px = this.leftHookX + (n.px - prevLeftX) * ratio;
        n.y = Math.min(this.floorY, n.y + dy);
        n.py = Math.min(this.floorY, n.py + dy);
      }
      if (this.leftAttached) {
        this.pinNode(0, this.leftHookX, this.leftHookY);
      }
      if (this.rightAttached) {
        this.pinNode(LAST, this.rightHookX, this.rightHookY);
      }
    }
  }

  private pinNode(i: number, x: number, y: number): void {
    const n = this.nodes[i];
    n.x = x;
    n.y = y;
    n.px = x;
    n.py = y;
  }

  private resetNodes(): void {
    for (let i = 0; i < NODE_COUNT; i++) {
      const t = i / LAST;
      const x = this.leftHookX + (this.rightHookX - this.leftHookX) * t;
      const sag = Math.sin(t * Math.PI) * Math.min(10, this.restSpan * 0.008);
      const y = this.leftHookY + sag;
      this.pinNode(i, x, y);
    }
  }

  public startDrag(x: number, y: number, explicitEnd?: RopeEnd): number {
    if (explicitEnd === 'left') {
      this.dragIndex = 0;
      this.isDraggingEnd = 'left';
    } else if (explicitEnd === 'right') {
      this.dragIndex = LAST;
      this.isDraggingEnd = 'right';
    } else {
      // Find nearest rope node
      let bestIdx = 0;
      let bestD = Infinity;
      for (let i = 0; i < NODE_COUNT; i++) {
        const d = Math.hypot(this.nodes[i].x - x, this.nodes[i].y - y);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
      this.dragIndex = bestIdx;
      this.isDraggingEnd = bestIdx === 0 ? 'left' : bestIdx === LAST ? 'right' : null;
    }

    this.dragTargetX = x;
    this.dragTargetY = y;
    this.dragStartX = x;
    this.dragStartY = y;
    return this.dragIndex;
  }

  public startDragAtT(t: number, x: number, y: number): void {
    const clamped = Math.max(0.05, Math.min(0.95, t));
    this.dragIndex = Math.round(clamped * LAST);
    this.isDraggingEnd = null;
    this.dragTargetX = x;
    this.dragTargetY = y;
    this.dragStartX = x;
    this.dragStartY = y;
  }

  public moveDrag(x: number, y: number): void {
    if (this.dragIndex < 0) return;
    // Allow dragging anywhere across the entire page width and from Hero ceiling down to Footer floor!
    this.dragTargetX = Math.max(this.minX, Math.min(this.maxX, x));
    this.dragTargetY = Math.max(this.topY, Math.min(this.floorY, y));

    if (this.snapDetachCooldown > 0) return;

    // 1. Pulling directly on a knotted end pops it cleanly off its hook!
    if (this.isDraggingEnd === 'left' && this.leftAttached) {
      const dist = Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY);
      if (dist > 28) {
        this.detach('left', (this.dragTargetX - this.leftHookX) * 0.2, 6);
      }
    } else if (this.isDraggingEnd === 'right' && this.rightAttached) {
      const dist = Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY);
      if (dist > 28) {
        this.detach('right', (this.dragTargetX - this.rightHookX) * 0.2, 6);
      }
    }

    // 2. Pulling very hard near an end node (or yanking the middle extremely far) also snaps the end free!
    if (!this.isDraggingEnd) {
      if (this.leftAttached) {
        const pullFromStart = Math.hypot(this.dragTargetX - this.dragStartX, this.dragTargetY - this.dragStartY);
        const nearEndPull =
          this.dragIndex <= 2 &&
          Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY) > 68;
        const extremeYank =
          pullFromStart > 260 &&
          this.dragIndex <= 10 &&
          Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY) > this.restSpan * 0.42;
        if (nearEndPull || extremeYank) {
          this.detach('left', 4, 8);
        }
      }
      if (this.rightAttached) {
        const pullFromStart = Math.hypot(this.dragTargetX - this.dragStartX, this.dragTargetY - this.dragStartY);
        const nearEndPull =
          this.dragIndex >= LAST - 2 &&
          Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY) > 68;
        const extremeYank =
          pullFromStart > 260 &&
          this.dragIndex >= LAST - 10 &&
          Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY) > this.restSpan * 0.42;
        if (nearEndPull || extremeYank) {
          this.detach('right', -4, 8);
        }
      }
    }

    // Auto-snap gently right onto hook when user hovers an already-detached end right on top of it
    if (this.isDraggingEnd === 'left' && !this.leftAttached) {
      const dist = Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY);
      if (dist < 24 && Math.hypot(this.dragTargetX - this.dragStartX, this.dragTargetY - this.dragStartY) > 36) {
        this.reattach('left');
        this.dragIndex = -1;
        this.isDraggingEnd = null;
      }
    } else if (this.isDraggingEnd === 'right' && !this.rightAttached) {
      const dist = Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY);
      if (dist < 24 && Math.hypot(this.dragTargetX - this.dragStartX, this.dragTargetY - this.dragStartY) > 36) {
        this.reattach('right');
        this.dragIndex = -1;
        this.isDraggingEnd = null;
      }
    }
  }

  public endDrag(): void {
    if (this.dragIndex < 0) return;

    // Magnetic snap on drop near empty hook (works whether holding the knot OR near-end node!)
    if (!this.leftAttached && this.dragIndex <= 3) {
      const n = this.nodes[0];
      if (
        Math.hypot(n.x - this.leftHookX, n.y - this.leftHookY) < 88 ||
        Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY) < 76
      ) {
        this.reattach('left');
      }
    }
    if (!this.rightAttached && this.dragIndex >= LAST - 3) {
      const n = this.nodes[LAST];
      if (
        Math.hypot(n.x - this.rightHookX, n.y - this.rightHookY) < 88 ||
        Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY) < 76
      ) {
        this.reattach('right');
      }
    }

    this.dragIndex = -1;
    this.isDraggingEnd = null;
  }

  public detach(end: RopeEnd, impulseX = 0, impulseY = 6): void {
    if (end === 'left' && this.leftAttached) {
      this.leftAttached = false;
      this.leftHookPulse = 1;
      const n = this.nodes[0];
      n.px = n.x - impulseX;
      n.py = n.y - impulseY;
      // Ripple downward impulse along the detached half
      for (let i = 1; i <= 5; i++) {
        const w = 1 - i / 6;
        this.nodes[i].py -= impulseY * 0.45 * w;
      }
      this.snapDetachCooldown = 0.25;
    } else if (end === 'right' && this.rightAttached) {
      this.rightAttached = false;
      this.rightHookPulse = 1;
      const n = this.nodes[LAST];
      n.px = n.x - impulseX;
      n.py = n.y - impulseY;
      for (let i = LAST - 1; i >= LAST - 5; i--) {
        const w = 1 - (LAST - i) / 6;
        this.nodes[i].py -= impulseY * 0.45 * w;
      }
      this.snapDetachCooldown = 0.25;
    }
  }

  public reattach(end: RopeEnd): void {
    if (end === 'left') {
      this.leftAttached = true;
      this.snapLeftFlash = 1;
      this.pinNode(0, this.leftHookX, this.leftHookY);
    } else {
      this.rightAttached = true;
      this.snapRightFlash = 1;
      this.pinNode(LAST, this.rightHookX, this.rightHookY);
    }
    // Gentle smooth bell-curve snap wave across the whole rope (no sharp end kink!)
    for (let i = 1; i < LAST; i++) {
      const t = i / LAST;
      this.nodes[i].py += Math.sin(t * Math.PI) * 5;
    }
    this.snapDetachCooldown = 0.22;
  }

  public reattachBoth(): void {
    if (!this.leftAttached) {
      this.leftAttached = true;
      this.snapLeftFlash = 1;
      this.pinNode(0, this.leftHookX, this.leftHookY);
    }
    if (!this.rightAttached) {
      this.rightAttached = true;
      this.snapRightFlash = 1;
      this.pinNode(LAST, this.rightHookX, this.rightHookY);
    }
    for (let i = 1; i < LAST; i++) {
      const t = i / LAST;
      this.nodes[i].py += Math.sin(t * Math.PI) * 6.5;
    }
    this.snapDetachCooldown = 0.22;
  }

  public impulseAll(vx: number, vy = 0): void {
    for (let i = 1; i < LAST; i++) {
      const t = i / LAST;
      const w = Math.sin(t * Math.PI);
      this.nodes[i].px -= vx * 0.008 * w;
      this.nodes[i].py -= vy * 0.008 * w;
    }
  }

  public step(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0.004), 0.032);
    this.time += dt;
    this.snapDetachCooldown = Math.max(0, this.snapDetachCooldown - dt);
    this.leftHookPulse = Math.max(0, this.leftHookPulse - dt * 2.8);
    this.rightHookPulse = Math.max(0, this.rightHookPulse - dt * 2.8);
    this.snapLeftFlash = Math.max(0, this.snapLeftFlash - dt * 2.6);
    this.snapRightFlash = Math.max(0, this.snapRightFlash - dt * 2.6);

    const h = dt / SUBSTEPS;
    const h2 = h * h;

    const gravity = this.bothDetached ? 2150 : this.isDetached ? 2250 : 540;
    const damping = this.bothDetached ? 0.991 : this.isDetached ? 0.9915 : 0.978;
    // Slight elastic stretchiness so pulling up/down feels lush and bouncy
    const stiffness = this.isDetached ? 0.96 : 0.72;

    for (let s = 0; s < SUBSTEPS; s++) {
      for (let i = 0; i < NODE_COUNT; i++) {
        if ((i === 0 && this.leftAttached) || (i === LAST && this.rightAttached)) {
          continue;
        }
        if (i === this.dragIndex) {
          continue;
        }

        const n = this.nodes[i];
        const vx = (n.x - n.px) * damping;
        const vy = (n.y - n.py) * damping;
        n.px = n.x;
        n.py = n.y;

        // Subtle airy outdoor breeze sway on rope nodes (feels especially alive while falling!)
        const t = i / LAST;
        const breezeScale = this.bothDetached ? 180 : this.isDetached ? 90 : 18;
        const breezeX = Math.sin(this.time * 1.4 + t * 5.2) * breezeScale;
        const breezeY = Math.cos(this.time * 1.9 + t * 4.1) * breezeScale * 0.28;
        // Free knotted ends feel slightly heavier so they drop cleanly down toward the cloud floor!
        const endWeight = (i === 0 || i === LAST) && this.isDetached ? 1.55 : 1.0;

        n.x += vx + breezeX * h2;
        n.y += vy + (gravity * endWeight + breezeY) * h2;
      }

      // Gently pull dragged node straight to pointer (with slight elastic softness when still attached!)
      if (this.dragIndex >= 0) {
        const d = this.nodes[this.dragIndex];
        const lerp = 0.65;
        d.x += (this.dragTargetX - d.x) * lerp;
        d.y += (this.dragTargetY - d.y) * lerp;
        d.px = d.x - (this.dragTargetX - d.x) * 0.12;
        d.py = d.y - (this.dragTargetY - d.y) * 0.12;
      }

      // Extra upward harmonic spring only when attached & not dragging so pulling down/up twangs crisply!
      if (!this.isDetached && this.dragIndex < 0) {
        for (let i = 1; i < LAST; i++) {
          const t = i / LAST;
          const restY = this.leftHookY + Math.sin(t * Math.PI) * Math.min(8, this.restSpan * 0.006);
          const n = this.nodes[i];
          n.y += (restY - n.y) * 0.012;
        }
      }

      // Enforce distance constraints (elastic when attached, inextensible cord when falling!)
      const maxStretchSeg = this.segLen * (this.isDetached ? 1.18 : 2.15);
      for (let it = 0; it < CONSTRAINT_ITERS; it++) {
        if (this.leftAttached) this.pinNode(0, this.leftHookX, this.leftHookY);
        if (this.rightAttached) this.pinNode(LAST, this.rightHookX, this.rightHookY);

        for (let i = 0; i < LAST; i++) {
          const a = this.nodes[i];
          const b = this.nodes[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 1e-5) continue;

          // Pull together if stretched longer than segLen; ignore tiny compression while falling so rope coils naturally
          const rest = this.segLen;
          if (this.isDetached && dist < rest) continue;

          let diff = (dist - rest) / dist;
          // Slightly stronger resistance if stretched very far
          const effectiveStiff = dist > maxStretchSeg ? 0.96 : stiffness;
          diff *= effectiveStiff;

          const pinA = (i === 0 && this.leftAttached) || i === this.dragIndex;
          const pinB = (i + 1 === LAST && this.rightAttached) || i + 1 === this.dragIndex;

          if (pinA && pinB) continue;
          if (pinA) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else if (pinB) {
            a.x += dx * diff;
            a.y += dy * diff;
          } else {
            const half = diff * 0.5;
            a.x += dx * half;
            a.y += dy * half;
            b.x -= dx * half;
            b.y -= dy * half;
          }
        }

        // Soft floor, ceiling & horizontal page walls so fallen rope bounces & rests anywhere across the site
        const minX = this.minX;
        const maxX = this.maxX;
        for (let i = 0; i < NODE_COUNT; i++) {
          if ((i === 0 && this.leftAttached) || (i === LAST && this.rightAttached)) continue;
          const n = this.nodes[i];
          if (n.y > this.floorY) {
            const vx = n.x - n.px;
            const vy = n.y - n.py;
            n.y = this.floorY;
            n.px = n.x - vx * 0.72;
            n.py = n.y + vy * 0.14;
          } else if (n.y < this.topY) {
            n.y = this.topY;
            n.py = n.y;
          }
          if (n.x < minX) {
            const vx = n.x - n.px;
            n.x = minX;
            n.px = n.x + vx * 0.25;
          } else if (n.x > maxX) {
            const vx = n.x - n.px;
            n.x = maxX;
            n.px = n.x + vx * 0.25;
          }
        }
      }
    }
  }

  public sampleAt(tRaw: number, out: RopeSample): void {
    const t = Math.max(0, Math.min(1, tRaw));
    const f = t * LAST;
    const i0 = Math.min(LAST - 1, Math.floor(f));
    const i1 = i0 + 1;
    const alpha = f - i0;
    const a = this.nodes[i0];
    const b = this.nodes[i1];

    out.x = a.x + (b.x - a.x) * alpha;
    out.y = a.y + (b.y - a.y) * alpha;
    out.vx = (a.x - a.px) + ((b.x - b.px) - (a.x - a.px)) * alpha;
    out.vy = (a.y - a.py) + ((b.y - b.py) - (a.y - a.py)) * alpha;

    // Smoothed tangent over neighboring nodes to avoid spiky peg angle jitter
    const tA = this.nodes[Math.max(0, i0 - 1)];
    const tB = this.nodes[Math.min(LAST, i1 + 1)];
    out.angle = Math.atan2(tB.y - tA.y, tB.x - tA.x);
  }

  public getSvgPath(): string {
    const pts = this.nodes;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < NODE_COUNT - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    const last = pts[LAST];
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  }

  public getEndAngle(end: RopeEnd): number {
    if (end === 'left') {
      return Math.atan2(this.nodes[1].y - this.nodes[0].y, this.nodes[1].x - this.nodes[0].x);
    }
    return Math.atan2(
      this.nodes[LAST].y - this.nodes[LAST - 1].y,
      this.nodes[LAST].x - this.nodes[LAST - 1].x
    );
  }

  public getCurrentLength(): number {
    let len = 0;
    for (let i = 0; i < LAST; i++) {
      len += Math.hypot(this.nodes[i + 1].x - this.nodes[i].x, this.nodes[i + 1].y - this.nodes[i].y);
    }
    return len;
  }
}
