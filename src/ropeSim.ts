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
  floorY: number; // Use Infinity for endless free-fall off the website
  topY: number;
  minX?: number;
  maxX?: number;
}

const NODE_COUNT = 30; // 0 = left knot, 29 = right knot (finer curve for silky whip waves)
const LAST = NODE_COUNT - 1;
const SUBSTEPS = 4;
const CONSTRAINT_ITERS = 16;

/**
 * Weighted Verlet clothesline rope with:
 * - Real per-node mass loading at certificate peg locations (authentic festoon sag & traveling waves)
 * - Soft 2-hop curvature constraints for graceful silky bends during whips and falls
 * - Perpendicular aerodynamic segment drag + traveling crosswind gusts
 * - Elastic stretch & recoil snap when detaching either end
 * - Endless free-fall right out the bottom of the website when both ends detach
 * - Graceful respawn drop-in when reattaching from far below
 */
export class RopeSimulation {
  public readonly nodes: RopeNode[] = [];
  public readonly nodeCount = NODE_COUNT;

  public leftHookX = 40;
  public leftHookY = 30;
  public rightHookX = 1200;
  public rightHookY = 30;
  public floorY = Infinity;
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
  private dragStartX = 0;
  private dragStartY = 0;
  private isDraggingEnd: RopeEnd | null = null;
  private snapDetachCooldown = 0;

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

  public get isDragging(): boolean {
    return this.dragIndex >= 0;
  }

  public get nearLeftHook(): boolean {
    if (this.leftAttached) return false;
    const n = this.nodes[0];
    return Math.hypot(n.x - this.leftHookX, n.y - this.leftHookY) < 82;
  }

  public get nearRightHook(): boolean {
    if (this.rightAttached) return false;
    const n = this.nodes[LAST];
    return Math.hypot(n.x - this.rightHookX, n.y - this.rightHookY) < 82;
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
    this.floorY = cfg.floorY;
    this.topY = cfg.topY;
    this.minX = cfg.minX ?? Math.max(0, cfg.leftHookX - 24);
    this.maxX = cfg.maxX ?? cfg.rightHookX + 24;

    const newSpan = Math.max(120, this.rightHookX - this.leftHookX);
    this.restSpan = newSpan;
    // Slight natural slack (~0.45%) creates lush organic festoon arcs between weighted pegs
    this.segLen = (newSpan * 1.0045) / LAST;

    if (!this.initialized) {
      this.resetNodes(0, 0);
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

  private pinNode(i: number, x: number, y: number): void {
    const n = this.nodes[i];
    n.x = x;
    n.y = y;
    n.px = x;
    n.py = y;
  }

  private resetNodes(dropOffsetY: number, dropVelY: number): void {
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
      const y = this.leftHookY + baseSag + scallop + dropOffsetY * Math.sin(t * Math.PI);
      const n = this.nodes[i];
      n.x = x;
      n.y = y;
      n.px = x;
      n.py = y - dropVelY * Math.sin(t * Math.PI);
    }
    this.pinNode(0, this.leftHookX, this.leftHookY);
    this.pinNode(LAST, this.rightHookX, this.rightHookY);
  }

  public getAverageY(): number {
    let sum = 0;
    for (let i = 0; i < NODE_COUNT; i++) sum += this.nodes[i].y;
    return sum / NODE_COUNT;
  }

  public hasFallenOut(limitY: number): boolean {
    if (!this.bothDetached) return false;
    for (let i = 0; i < NODE_COUNT; i++) {
      if (this.nodes[i].y < limitY) return false;
    }
    return true;
  }

  public startDrag(x: number, y: number, explicitEnd?: RopeEnd): number {
    if (explicitEnd === 'left') {
      this.dragIndex = 0;
      this.isDraggingEnd = 'left';
    } else if (explicitEnd === 'right') {
      this.dragIndex = LAST;
      this.isDraggingEnd = 'right';
    } else {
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
    const maxY = Number.isFinite(this.floorY) ? this.floorY : y;
    this.dragTargetX = Math.max(this.minX, Math.min(this.maxX, x));
    this.dragTargetY = Math.max(this.topY, Math.min(maxY, y));

    if (this.snapDetachCooldown > 0) return;

    // Pulling a knotted end off its hook pops it cleanly free!
    if (this.isDraggingEnd === 'left' && this.leftAttached) {
      const dist = Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY);
      if (dist > 28) {
        this.detach('left', (this.dragTargetX - this.leftHookX) * 0.16, 4.5);
      }
    } else if (this.isDraggingEnd === 'right' && this.rightAttached) {
      const dist = Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY);
      if (dist > 28) {
        this.detach('right', (this.dragTargetX - this.rightHookX) * 0.16, 4.5);
      }
    }

    // Hard tug near an end (or extreme yank on the rope middle) snaps an end loose!
    if (!this.isDraggingEnd) {
      const pullFromStart = Math.hypot(this.dragTargetX - this.dragStartX, this.dragTargetY - this.dragStartY);
      if (this.leftAttached) {
        const nearEndPull =
          this.dragIndex <= 3 &&
          Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY) > 74;
        const extremeYank =
          pullFromStart > 280 &&
          this.dragIndex <= 11 &&
          Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY) > this.restSpan * 0.42;
        if (nearEndPull || extremeYank) this.detach('left', 4.2, 6);
      }
      if (this.rightAttached) {
        const nearEndPull =
          this.dragIndex >= LAST - 3 &&
          Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY) > 74;
        const extremeYank =
          pullFromStart > 280 &&
          this.dragIndex >= LAST - 11 &&
          Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY) > this.restSpan * 0.42;
        if (nearEndPull || extremeYank) this.detach('right', -4.2, 6);
      }
    }

    // Instant magnetic snap if dragging a detached knot right back onto its hook
    if (this.isDraggingEnd === 'left' && !this.leftAttached) {
      const dist = Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY);
      if (dist < 26 && Math.hypot(this.dragTargetX - this.dragStartX, this.dragTargetY - this.dragStartY) > 36) {
        this.reattach('left');
        this.dragIndex = -1;
        this.isDraggingEnd = null;
      }
    } else if (this.isDraggingEnd === 'right' && !this.rightAttached) {
      const dist = Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY);
      if (dist < 26 && Math.hypot(this.dragTargetX - this.dragStartX, this.dragTargetY - this.dragStartY) > 36) {
        this.reattach('right');
        this.dragIndex = -1;
        this.isDraggingEnd = null;
      }
    }
  }

  public endDrag(): void {
    if (this.dragIndex < 0) return;

    if (!this.leftAttached && this.dragIndex <= 4) {
      const n = this.nodes[0];
      if (
        Math.hypot(n.x - this.leftHookX, n.y - this.leftHookY) < 92 ||
        Math.hypot(this.dragTargetX - this.leftHookX, this.dragTargetY - this.leftHookY) < 82
      ) {
        this.reattach('left');
      }
    }
    if (!this.rightAttached && this.dragIndex >= LAST - 4) {
      const n = this.nodes[LAST];
      if (
        Math.hypot(n.x - this.rightHookX, n.y - this.rightHookY) < 92 ||
        Math.hypot(this.dragTargetX - this.rightHookX, this.dragTargetY - this.rightHookY) < 82
      ) {
        this.reattach('right');
      }
    }

    this.dragIndex = -1;
    this.isDraggingEnd = null;
  }

  public detach(end: RopeEnd, impulseX = 0, impulseY = 5): void {
    if (end === 'left' && this.leftAttached) {
      this.leftAttached = false;
      this.leftHookPulse = 1;
      const n = this.nodes[0];
      // Real taut-cord recoil whip slightly inward & downward along the rope!
      const whipX = impulseX || 2.8;
      n.px = n.x - whipX;
      n.py = n.y - impulseY;
      for (let i = 1; i <= 6; i++) {
        const w = 1 - i / 7;
        this.nodes[i].px -= whipX * 0.42 * w;
        this.nodes[i].py -= impulseY * 0.55 * w;
      }
      this.snapDetachCooldown = 0.24;
    } else if (end === 'right' && this.rightAttached) {
      this.rightAttached = false;
      this.rightHookPulse = 1;
      const n = this.nodes[LAST];
      const whipX = impulseX || -2.8;
      n.px = n.x - whipX;
      n.py = n.y - impulseY;
      for (let i = LAST - 1; i >= LAST - 6; i--) {
        const w = 1 - (LAST - i) / 7;
        this.nodes[i].px -= whipX * 0.42 * w;
        this.nodes[i].py -= impulseY * 0.55 * w;
      }
      this.snapDetachCooldown = 0.24;
    }
  }

  public reattach(end: RopeEnd): void {
    const farBelow = this.getAverageY() - this.leftHookY > 560;
    if (end === 'left') {
      this.leftAttached = true;
      this.snapLeftFlash = 1;
    } else {
      this.rightAttached = true;
      this.snapRightFlash = 1;
    }

    if (farBelow && this.leftAttached && this.rightAttached) {
      this.resetNodes(-18, 2.2);
    } else {
      if (end === 'left') this.pinNode(0, this.leftHookX, this.leftHookY);
      else this.pinNode(LAST, this.rightHookX, this.rightHookY);
      for (let i = 1; i < LAST; i++) {
        const t = i / LAST;
        this.nodes[i].py += Math.sin(t * Math.PI) * 3.8;
      }
    }
    this.snapDetachCooldown = 0.22;
  }

  public reattachBoth(): void {
    const farBelow = this.getAverageY() - this.leftHookY > 420;
    this.leftAttached = true;
    this.rightAttached = true;
    this.snapLeftFlash = 1;
    this.snapRightFlash = 1;
    if (farBelow) {
      // Smooth elastic drop-in onto hooks instead of an explosive 8000px yank!
      this.resetNodes(-20, 2.6);
    } else {
      this.pinNode(0, this.leftHookX, this.leftHookY);
      this.pinNode(LAST, this.rightHookX, this.rightHookY);
      for (let i = 1; i < LAST; i++) {
        const t = i / LAST;
        this.nodes[i].py += Math.sin(t * Math.PI) * 4.5;
      }
    }
    this.snapDetachCooldown = 0.22;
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

    // Realistic gravity & air damping so falling rope feels silky, weighty, and breezes smoothly off-site
    const gravity = this.bothDetached ? 2550 : this.isDetached ? 2450 : 620;
    const airDamping = this.bothDetached ? 0.9945 : this.isDetached ? 0.9925 : 0.985;
    const stiffness = this.isDetached ? 0.96 : 0.78;
    const bendStiff = this.isDetached ? 0.14 : 0.08;
    const hasFloor = Number.isFinite(this.floorY);

    for (let s = 0; s < SUBSTEPS; s++) {
      for (let i = 0; i < NODE_COUNT; i++) {
        if ((i === 0 && this.leftAttached) || (i === LAST && this.rightAttached)) continue;
        if (i === this.dragIndex) continue;

        const n = this.nodes[i];
        let vx = (n.x - n.px) * airDamping;
        let vy = (n.y - n.py) * airDamping;

        // Real perpendicular air drag along the rope tangent slows sideways whipping organically!
        const prev = this.nodes[Math.max(0, i - 1)];
        const next = this.nodes[Math.min(LAST, i + 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const tLen = Math.hypot(tx, ty);
        if (tLen > 1e-4 && this.isDetached) {
          const nx = -ty / tLen;
          const ny = tx / tLen;
          const vDotN = vx * nx + vy * ny;
          // Light broadside air resistance mimics paper drag without stalling the fall
          const normalDrag = Math.min(0.055, Math.abs(vDotN) * 0.0042);
          vx -= nx * vDotN * normalDrag;
          vy -= ny * vDotN * normalDrag;
        }

        n.px = n.x;
        n.py = n.y;

        // Traveling outdoor wind gust sweeping across the falling ribbon so it tumbles in organic waves!
        const t = i / LAST;
        const breezeScale = this.bothDetached ? 360 : this.isDetached ? 160 : 22;
        const gustWave = Math.sin(this.time * 1.65 + t * 5.8) + 0.45 * Math.cos(this.time * 2.9 - t * 3.4);
        const breezeX = gustWave * breezeScale;
        const breezeY = Math.cos(this.time * 2.1 + t * 4.5) * breezeScale * 0.25;
        // Slight differential end tumble keeps both-ends free-fall spread wide like a floating streamer!
        const tumbleBias = this.bothDetached ? (t - 0.5) * Math.sin(this.time * 1.2) * 340 : 0;

        n.x += vx + (breezeX + tumbleBias) * h2 * (0.65 + 0.35 * n.invMass);
        n.y += vy + (gravity + breezeY) * h2 * (0.85 + 0.15 * n.invMass);
      }

      // Smooth spring-coupled drag follow feels super tactile and never breaks constraints
      if (this.dragIndex >= 0) {
        const d = this.nodes[this.dragIndex];
        const lerp = 0.62;
        d.x += (this.dragTargetX - d.x) * lerp;
        d.y += (this.dragTargetY - d.y) * lerp;
        d.px = d.x - (this.dragTargetX - d.x) * 0.14;
        d.py = d.y - (this.dragTargetY - d.y) * 0.14;
      }

      // Gentle upward elastic restoring force when both ends are attached & released
      if (!this.isDetached && this.dragIndex < 0) {
        for (let i = 1; i < LAST; i++) {
          const t = i / LAST;
          const restY = this.leftHookY + Math.sin(t * Math.PI) * Math.min(9, this.restSpan * 0.007) * (this.nodes[i].mass * 0.72);
          const n = this.nodes[i];
          n.y += (restY - n.y) * 0.008;
        }
      }

      const maxStretchSeg = this.segLen * (this.isDetached ? 1.15 : 2.15);
      const restBend = this.segLen * 1.96;

      for (let it = 0; it < CONSTRAINT_ITERS; it++) {
        if (this.leftAttached) this.pinNode(0, this.leftHookX, this.leftHookY);
        if (this.rightAttached) this.pinNode(LAST, this.rightHookX, this.rightHookY);

        // 1. Primary mass-weighted structural cord constraints
        for (let i = 0; i < LAST; i++) {
          const a = this.nodes[i];
          const b = this.nodes[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 1e-5) continue;
          if (this.isDetached && dist < this.segLen) continue;

          const effectiveStiff = dist > maxStretchSeg ? 0.96 : stiffness;
          const err = ((dist - this.segLen) / dist) * effectiveStiff;

          const pinA = (i === 0 && this.leftAttached) || i === this.dragIndex;
          const pinB = (i + 1 === LAST && this.rightAttached) || i + 1 === this.dragIndex;
          if (pinA && pinB) continue;
          if (pinA) {
            b.x -= dx * err;
            b.y -= dy * err;
          } else if (pinB) {
            a.x += dx * err;
            a.y += dy * err;
          } else {
            const wSum = a.invMass + b.invMass;
            const wa = a.invMass / wSum;
            const wb = b.invMass / wSum;
            a.x += dx * err * wa;
            a.y += dy * err * wa;
            b.x -= dx * err * wb;
            b.y -= dy * err * wb;
          }
        }

        // 2. Soft 2-hop bend constraints smooth sharp kinks & keep falling rope flowing as a wide ribbon!
        if (it % 2 === 0) {
          for (let i = 0; i < NODE_COUNT - 2; i++) {
            const a = this.nodes[i];
            const b = this.nodes[i + 2];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 1e-5 || dist >= restBend) continue;
            const err = ((restBend - dist) / dist) * bendStiff;
            const pinA = (i === 0 && this.leftAttached) || i === this.dragIndex;
            const pinB = (i + 2 === LAST && this.rightAttached) || i + 2 === this.dragIndex;
            if (pinA && pinB) continue;
            if (pinA) {
              b.x += dx * err;
              b.y += dy * err;
            } else if (pinB) {
              a.x -= dx * err;
              a.y -= dy * err;
            } else {
              const half = err * 0.5;
              a.x -= dx * half;
              a.y -= dy * half;
              b.x += dx * half;
              b.y += dy * half;
            }
          }
        }

        // 3. Bounds: ceiling + soft horizontal drift walls; NO floor when infinite free-fall is active!
        const minX = this.bothDetached ? this.minX - 180 : this.minX;
        const maxX = this.bothDetached ? this.maxX + 180 : this.maxX;
        for (let i = 0; i < NODE_COUNT; i++) {
          if ((i === 0 && this.leftAttached) || (i === LAST && this.rightAttached)) continue;
          const n = this.nodes[i];
          if (hasFloor && n.y > this.floorY) {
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
            n.px = n.x + vx * 0.35;
          } else if (n.x > maxX) {
            const vx = n.x - n.px;
            n.x = maxX;
            n.px = n.x + vx * 0.35;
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
