export interface RopeNode {
  x: number;
  y: number;
  px: number;
  py: number;
  mass: number;
  invMass: number;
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

const NODE_COUNT = 30; // 0 = left knot, 29 = right knot (finer curve for silky whip waves)
const LAST = NODE_COUNT - 1;
const STEP = 1 / 240;
const CONSTRAINT_ITERS = 12;

// All coordinates are relative to the original hook row. The floor is the
// lowest safe peg position, allowing for the paper hanging beneath it.
const SNAP_RADIUS = 76;
export class RopeSimulation {
  public readonly nodes: RopeNode[] = [];
  public readonly nodeCount = NODE_COUNT;

  public leftHookX = 40;
  public leftHookY = 30;
  public rightHookX = 1200;
  public rightHookY = 30;
  public floorY = 150;
  public topY = -120;
  public minX = 16;
  public maxX = 1400;

  public leftAttached = true;
  public rightAttached = true;

  public segLen = 40;
  public restSpan = 1160;

  public leftHookPulse = 0;
  public rightHookPulse = 0;

  private dragIndex = -1;
  private dragTargetX = 0;
  private dragTargetY = 0;
  private pullingLine = false;
  private grabOffsetX = 0;
  private grabOffsetY = 0;
  private accumulator = 0;
  private snapLeftFlash = 0;
  private snapRightFlash = 0;

  private attachmentTs: number[] = [];
  private initialized = false;
  private time = 0;

  constructor() {
    for (let i = 0; i < NODE_COUNT; i++) {
      this.nodes.push({ x: 0, y: 0, px: 0, py: 0, mass: 1, invMass: 1 });
    }
  }

  public get isDetached(): boolean {
    return !this.leftAttached || !this.rightAttached;
  }

  public get bothDetached(): boolean {
    return !this.leftAttached && !this.rightAttached;
  }

  public get grip() {
    return this.dragIndex < 0 ? null : { index: this.dragIndex, x: this.dragTargetX, y: this.dragTargetY };
  }

  public get isDragging(): boolean {
    return this.dragIndex >= 0;
  }

  public get nearLeftHook(): boolean {
    if (this.leftAttached) return false;
    const n = this.nodes[0];
    return Math.hypot(n.x - this.leftHookX, n.y - this.leftHookY) < SNAP_RADIUS;
  }

  public get nearRightHook(): boolean {
    if (this.rightAttached) return false;
    const n = this.nodes[LAST];
    return Math.hypot(n.x - this.rightHookX, n.y - this.rightHookY) < SNAP_RADIUS;
  }

  public get leftPulse(): number {
    return Math.max(this.leftHookPulse, this.snapLeftFlash);
  }

  public get rightPulse(): number {
    return Math.max(this.rightHookPulse, this.snapRightFlash);
  }

  /**
   * Assigns heavier mass around each certificate's peg fraction so the rope forms
   * authentic scalloped festoons and realistic wave momentum.
   */
  public setAttachmentWeights(ts: number[]): void {
    this.attachmentTs = ts.slice();
    for (let i = 0; i < NODE_COUNT; i++) {
      const nt = i / LAST;
      let mass = 1.0;
      if (i === 0 || i === LAST) {
        mass = 1.35; // Knotted brass-loop ends carry a tiny bit of weight
      }
      for (const ct of ts) {
        const d = Math.abs(nt - ct);
        if (d < 0.065) {
          mass += Math.exp(-(d * d) / 0.0014) * 1.65;
        }
      }
      this.nodes[i].mass = mass;
      this.nodes[i].invMass = 1 / mass;
    }
  }

  public configure(cfg: RopeConfig): void {
    const prevLeftX = this.leftHookX;
    const prevRightX = this.rightHookX;
    const prevHookY = this.leftHookY;

    this.leftHookX = cfg.leftHookX;
    this.leftHookY = cfg.leftHookY;
    this.rightHookX = cfg.rightHookX;
    this.rightHookY = cfg.rightHookY;
    this.floorY = Number.isFinite(cfg.floorY) ? cfg.floorY : cfg.leftHookY + 120;
    this.topY = cfg.topY;
    this.minX = cfg.minX ?? Math.max(0, cfg.leftHookX - 24);
    this.maxX = cfg.maxX ?? cfg.rightHookX + 24;

    const newSpan = Math.max(120, this.rightHookX - this.leftHookX);
    this.restSpan = newSpan;
    this.segLen = (newSpan * 1.001) / LAST;

    if (!this.initialized) {
      this.resetNodes();
      this.initialized = true;
      return;
    }

    const prevSpan = Math.max(120, prevRightX - prevLeftX);
    if (Math.abs(prevSpan - newSpan) > 0.5 || Math.abs(prevHookY - this.leftHookY) > 0.5) {
      const ratio = newSpan / prevSpan;
      const dy = this.leftHookY - prevHookY;
      for (let i = 0; i < NODE_COUNT; i++) {
        const n = this.nodes[i];
        n.x = this.leftHookX + (n.x - prevLeftX) * ratio;
        n.px = this.leftHookX + (n.px - prevLeftX) * ratio;
        n.y += dy;
        n.py += dy;
        if (Number.isFinite(this.floorY)) {
          n.y = Math.min(this.floorY, n.y);
          n.py = Math.min(this.floorY, n.py);
        }
      }
      if (this.leftAttached) this.pinNode(0, this.leftHookX, this.leftHookY);
      if (this.rightAttached) this.pinNode(LAST, this.rightHookX, this.rightHookY);
    }
  }

  public setBounds(top: number, floor: number): void {
    const delta = floor - this.floorY;
    if (Math.abs(delta) > .5 || Math.abs(top - this.topY) > .5) {
      for (const n of this.nodes) {
        if (this.bothDetached && !this.isDragging && n.y >= this.floorY - 1) {
          n.y += delta;
          n.py += delta;
        }
        n.y = Math.min(floor, Math.max(top, n.y));
        n.py = Math.min(floor, Math.max(top, n.py));
      }
      this.topY = top;
      this.floorY = floor;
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
      const baseSag = Math.sin(t * Math.PI) * Math.min(11, this.restSpan * 0.0085);
      // Add subtle scalloped dip around each attached certificate
      let scallop = 0;
      for (const ct of this.attachmentTs) {
        const d = t - ct;
        scallop += Math.exp(-(d * d) / 0.008) * 1.1;
      }
      const y = this.leftHookY + baseSag + scallop;
      const n = this.nodes[i];
      n.x = x;
      n.y = y;
      n.px = x;
      n.py = y;
    }
    this.pinNode(0, this.leftHookX, this.leftHookY);
    this.pinNode(LAST, this.rightHookX, this.rightHookY);
  }

  private grab(index: number, x: number, y: number) {
    this.dragIndex = index;
    this.pullingLine = false;
    const node = this.nodes[index];
    this.grabOffsetX = node.x - x;
    this.grabOffsetY = node.y - y;
    this.dragTargetX = node.x;
    this.dragTargetY = node.y;
  }

  public startDrag(x: number, y: number, end?: RopeEnd): void {
    if (end) {
      this.grab(end === 'left' ? 0 : LAST, x, y);
      return;
    }
    // Leave a short tug elastic. A longer pull carries the whole line.
    let nearest = 1;
    let distance = Infinity;
    for (let i = 1; i < LAST; i++) {
      const n = this.nodes[i];
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < distance) { nearest = i; distance = d; }
    }
    this.grab(nearest, x, y);
    this.pullingLine = true;
  }

  public startDragAtT(t: number, x: number, y: number): void {
    this.grab(Math.max(1, Math.min(LAST - 1, Math.round(t * LAST))), x, y);
    this.pullingLine = true;
  }

  public moveDrag(x: number, y: number): void {
    const i = this.dragIndex;
    if (i < 0) return;
    this.dragTargetX = Math.max(this.minX, Math.min(this.maxX, x + this.grabOffsetX));
    this.dragTargetY = Math.max(this.topY, Math.min(this.floorY, y + this.grabOffsetY));
    const dx = this.dragTargetX - (this.leftHookX + this.restSpan * i / LAST);
    const dy = this.dragTargetY - this.leftHookY;
    if (i === 0 && this.leftAttached && Math.hypot(dx, dy) > 24) {
      this.leftAttached = false;
      this.leftHookPulse = 1;
    }
    if (i === LAST && this.rightAttached && Math.hypot(dx, dy) > 24) {
      this.rightAttached = false;
      this.rightHookPulse = 1;
    }

    const pull = Math.hypot(dx, dy);
    if (this.pullingLine && pull > Math.min(145, this.restSpan * .32)) {
      this.leftAttached = this.rightAttached = false;
    }
    // An end can swing from the other hook until the line runs out of slack.
    if (this.isDetached && !this.bothDetached) {
      const pivot = this.leftAttached ? 0 : LAST;
      const distance = Math.hypot(this.dragTargetX - this.nodes[pivot].x, this.dragTargetY - this.nodes[pivot].y);
      if (distance > this.segLen * Math.abs(pivot - i) + 95) {
        this.leftAttached = this.rightAttached = false;
      }
    }
  }

  public endDrag(): void {
    const i = this.dragIndex;
    this.dragIndex = -1;
    if (i < 0) return;
    if (i === 0 && !this.leftAttached &&
        Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY) < SNAP_RADIUS) {
      this.reattach('left');
    }
    if (i === LAST && !this.rightAttached &&
        Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY) < SNAP_RADIUS) {
      this.reattach('right');
    }
    if (this.pullingLine && this.isDetached &&
        Math.abs(this.dragTargetY - this.leftHookY) < SNAP_RADIUS &&
        Math.abs(this.dragTargetX - (this.leftHookX + this.restSpan * i / LAST)) < SNAP_RADIUS) {
      this.reattachBoth();
    }
    this.pullingLine = false;
  }

  public reattach(end: RopeEnd): void {
    // Never feed a multi-screen teleport into the constraint solver.
    const n = this.nodes[end === 'left' ? 0 : LAST];
    if (Math.abs(n.y - this.leftHookY) > this.restSpan + 100) this.resetNodes();
    if (end === 'left') {
      this.leftAttached = true;
      this.snapLeftFlash = 1;
      this.pinNode(0, this.leftHookX, this.leftHookY);
    } else {
      this.rightAttached = true;
      this.snapRightFlash = 1;
      this.pinNode(LAST, this.rightHookX, this.rightHookY);
    }
  }

  // Guide a dropped line home without feeding a multi-screen displacement
  // into Verlet velocity. Leave some sag for the solver to take up on landing.
  public beginReturn() {
    const start = this.nodes.map(n => ({ x: (n.x - this.leftHookX) / this.restSpan, y: n.y }));
    return (progress: number) => {
      const wave = Math.sin(Math.PI * progress);
      const slack = Math.min(82, this.restSpan * .12) * wave;
      for (let i = 0; i <= LAST; i++) {
        const t = i / LAST;
        const weight = i === LAST ? 0 : Math.sin(t * Math.PI);
        const x = this.leftHookX + this.restSpan * (start[i].x + (t - start[i].x) * progress);
        const hookY = this.leftHookY + (this.rightHookY - this.leftHookY) * t;
        const sag = Math.min(42, this.restSpan * .042) * progress;
        const y = start[i].y + (hookY - start[i].y) * progress + weight * (slack + sag);
        this.pinNode(i, x, y);
      }
      if (progress >= 1) {
        this.reattach('left');
        this.reattach('right');
      }
    };
  }

  public reattachBoth(): void {
    this.dragIndex = -1;
    this.resetNodes();
    this.reattach('left');
    this.reattach('right');
  }

  public step(dt: number): void {
    // Verlet velocities are distances per step. Never vary the step with frame rate.
    this.accumulator += Math.max(0, Math.min(dt, .075));
    while (this.accumulator + 1e-10 >= STEP) {
      this.integrate();
      this.accumulator -= STEP;
    }
  }

  private fixed(i: number) {
    return (i === 0 && this.leftAttached) || (i === LAST && this.rightAttached) || i === this.dragIndex;
  }

  private integrate(): void {
    this.time += STEP;
    this.leftHookPulse = Math.max(0, this.leftHookPulse - STEP * 2.8);
    this.rightHookPulse = Math.max(0, this.rightHookPulse - STEP * 2.8);
    this.snapLeftFlash = Math.max(0, this.snapLeftFlash - STEP * 2.6);
    this.snapRightFlash = Math.max(0, this.snapRightFlash - STEP * 2.6);
    const gravity = this.isDetached ? 2160 : 480;
    for (let i = 0; i <= LAST; i++) {
      if ((i === 0 && this.leftAttached) || (i === LAST && this.rightAttached)) continue;
      const n = this.nodes[i];
      const vx = (n.x - n.px) * .977;
      const vy = (n.y - n.py) * (this.bothDetached ? .994 : .984);
      n.px = n.x;
      n.py = n.y;
      if (i === this.dragIndex) {
        const dx = this.dragTargetX - n.x;
        const dy = this.dragTargetY - n.y;
        n.x += dx * .62;
        n.y += dy * .62;
        // Bound release velocity even if a pointer event skipped several frames.
        n.px = n.x - Math.max(-4, Math.min(4, dx * .15));
        n.py = n.y - Math.max(-4, Math.min(4, dy * .15));
      } else {
        const wind = this.isDetached ? 0 : 26 * Math.sin(this.time * 1.7 + i * .17);
        const t = i / LAST;
        const sag = Math.sin(Math.PI * t) * Math.min(24, this.restSpan * .02);
        const tension = this.isDetached ? 0 : (this.leftHookY + sag - n.y) * 95;
        const home = this.leftHookX + this.restSpan * t;
        const lateral = this.isDetached || this.isDragging ? 0 : (home - n.x) * 38;
        n.x += vx + lateral * STEP * STEP;
        n.y += vy + (gravity + wind + tension) * STEP * STEP;
      }
    }

    for (let pass = 0; pass < CONSTRAINT_ITERS; pass++) {
      // Alternate directions so tension travels equally well from either knot.
      for (let j = 0; j < LAST; j++) {
        const i = pass % 2 ? LAST - j - 1 : j;
        const a = this.nodes[i], b = this.nodes[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y;
        const length = Math.hypot(dx, dy);
        const wa = this.fixed(i) ? 0 : a.invMass;
        const wb = this.fixed(i + 1) ? 0 : b.invMass;
        if (wa + wb === 0 || length < 1e-6) continue;
        // Allow compression, but retain enough bending resistance to keep
        // loose segments from collapsing into a single point on impact.
        if (this.isDetached && length < this.segLen && length > this.segLen * .95) continue;
        const rest = this.isDetached && length < this.segLen ? this.segLen * .95 : this.segLen;
        const correction = .86 * (length - rest) / (length * (wa + wb));
        a.x += dx * correction * wa;
        a.y += dy * correction * wa;
        b.x -= dx * correction * wb;
        b.y -= dy * correction * wb;
      }

      for (let i = 0; i <= LAST; i++) {
        const n = this.nodes[i];
        n.x = Math.max(this.minX, Math.min(this.maxX, n.x));
        n.y = Math.max(this.topY, Math.min(this.floorY, n.y));
      }
    }

    for (const n of this.nodes) {
      if (n.y >= this.floorY) {
        const impact = n.y - n.py;
        n.py = n.y + (impact > .55 ? impact * .17 : 0);
        n.px += (n.x - n.px) * .42;
      } else if (n.y <= this.topY) n.py = n.y;
    }
  }

  public sampleAt(tRaw: number, out: RopeSample): void {
    const t = Math.max(0, Math.min(1, tRaw));
    const f = t * LAST;
    // Evaluate the same midpoint quadratics that SVG draws so that the
    // clips stay on the braid even at the apex of a sharp pull.
    const i = Math.max(1, Math.min(LAST - 1, Math.round(f)));
    const left = i === 1 ? 0 : i - .5;
    const right = i === LAST - 1 ? LAST : i + .5;
    const u = (f - left) / (right - left);
    const a = this.nodes[i - 1], b = this.nodes[i], c = this.nodes[i + 1];
    const wa = (1 - u) ** 2 * (i === 1 ? 1 : .5);
    const wc = u ** 2 * (i === LAST - 1 ? 1 : .5);
    const wb = 1 - wa - wc;
    out.x = wa * a.x + wb * b.x + wc * c.x;
    out.y = wa * a.y + wb * b.y + wc * c.y;
    out.vx = out.x - (wa * a.px + wb * b.px + wc * c.px);
    out.vy = out.y - (wa * a.py + wb * b.py + wc * c.py);
    const l = (1 - u) * (i === 1 ? 1 : .5);
    const r = u * (i === LAST - 1 ? 1 : .5);
    out.angle = Math.atan2(l * (b.y - a.y) + r * (c.y - b.y), l * (b.x - a.x) + r * (c.x - b.x));
  }

  public getSvgPath(pegs?: Set<number>): string {
    const pts = this.nodes;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < NODE_COUNT - 1; i++) {
      // The curve has to pass through the hinge at each physical clip.
      if (pegs?.has(i)) d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
      const mx = i === LAST - 1 ? pts[LAST].x : (pts[i].x + pts[i + 1].x) * .5;
      const my = i === LAST - 1 ? pts[LAST].y : (pts[i].y + pts[i + 1].y) * .5;
      d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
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
