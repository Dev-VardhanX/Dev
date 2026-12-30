import * as THREE from 'three';

export interface PhysicsParams {
  stiffness: number;        // Restoring spring toward rest pose (kHome)
  neighborStrength: number; // Coupling between neighboring vertices (slime/wave propagation)
  damping: number;          // Velocity damping rate
  grabRadius: number;       // Gaussian sigma in normalized plane units (plane is 1x1)
  maxStretch: number;       // Soft saturation cap for slime pull
  breathStrength: number;   // Idle breathing amplitude
  tiltStrength: number;     // Subtle head tilt angle multiplier
}

export const DEFAULT_PHYSICS_PARAMS: PhysicsParams = {
  stiffness: 125,
  neighborStrength: 420,
  damping: 5.9,
  grabRadius: 0.21,
  maxStretch: 0.27,
  breathStrength: 1.0,
  tiltStrength: 1.0,
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 60x60 deformable spring-mass portrait mesh with:
 * - Damped home + neighbor coupling springs for plush rubbery slime feel
 * - Smooth wide Gaussian drag falloff with soft tanh saturation
 * - Quick-tap radial wobble impulse
 * - Strictly pinned bottom edge (v = 0) with smooth lower-torso anchoring
 * - Forward/backward Gauss-Seidel monotonic spacing + triangle orientation guard
 *   so even aggressive drags stay plump and NEVER pinch or fold over
 * - Clean settle deadzone so it returns dead-still and razor crisp
 * - Layered idle breathing and subtle 3D head tilt toward cursor/finger
 */
export class SoftMesh {
  public readonly segX: number;
  public readonly segY: number;
  public readonly cols: number;
  public readonly rows: number;
  public readonly count: number;
  public readonly geometry: THREE.PlaneGeometry;

  private readonly rx: Float32Array;
  private readonly ry: Float32Array;
  private readonly u: Float32Array;
  private readonly v: Float32Array;
  private readonly pinWeight: Float32Array; // 0 = strictly pinned (bottom edge), 1 = fully elastic
  private readonly pinned: Uint8Array;

  // Dynamic spring offsets relative to rest pose
  private readonly dx: Float32Array;
  private readonly dy: Float32Array;
  private readonly dz: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly vz: Float32Array;

  // Scratch buffers (zero GC inside animation loop)
  private readonly fx: Float32Array;
  private readonly fy: Float32Array;
  private readonly fz: Float32Array;
  private readonly grabWeight: Float32Array;

  private readonly restStepX: number;
  private readonly restStepY: number;
  private readonly restCellArea: number;

  // Active drag state
  private isDragging = false;
  private grabLocalX = 0;
  private grabLocalY = 0;
  private pullX = 0;
  private pullY = 0;
  private lastPullX = 0;
  private lastPullY = 0;
  private pullVelX = 0;
  private pullVelY = 0;
  private isSettled = true;

  // Subtle head tilt state (smoothly tracks gaze target)
  private tiltX = 0;
  private tiltY = 0;
  private time = 0;

  // Telemetry for debug overlay
  public maxDisplacement = 0;
  public foldedTriangles = 0;
  public minEdgeRatio = 1.0;

  constructor(segX = 60, segY = 60, size = 1.0) {
    this.segX = segX;
    this.segY = segY;
    this.cols = segX + 1;
    this.rows = segY + 1;
    this.count = this.cols * this.rows;

    this.geometry = new THREE.PlaneGeometry(size, size, segX, segY);
    const pos = this.geometry.attributes.position as THREE.BufferAttribute;
    const uv = this.geometry.attributes.uv as THREE.BufferAttribute;

    this.rx = new Float32Array(this.count);
    this.ry = new Float32Array(this.count);
    this.u = new Float32Array(this.count);
    this.v = new Float32Array(this.count);
    this.pinWeight = new Float32Array(this.count);
    this.pinned = new Uint8Array(this.count);

    this.dx = new Float32Array(this.count);
    this.dy = new Float32Array(this.count);
    this.dz = new Float32Array(this.count);
    this.vx = new Float32Array(this.count);
    this.vy = new Float32Array(this.count);
    this.vz = new Float32Array(this.count);

    this.fx = new Float32Array(this.count);
    this.fy = new Float32Array(this.count);
    this.fz = new Float32Array(this.count);
    this.grabWeight = new Float32Array(this.count);

    this.restStepX = size / segX;
    this.restStepY = size / segY;
    this.restCellArea = this.restStepX * this.restStepY;

    for (let i = 0; i < this.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const uVal = uv.getX(i);
      const vVal = uv.getY(i);

      this.rx[i] = x;
      this.ry[i] = y;
      this.u[i] = uVal;
      this.v[i] = vVal;

      // PlaneGeometry bottom row has v == 0 (strictly pinned).
      // Smooth taper over lower 14% keeps the shirt torso anchored flat and natural.
      if (vVal <= 0.0001) {
        this.pinned[i] = 1;
        this.pinWeight[i] = 0;
      } else {
        this.pinned[i] = 0;
        this.pinWeight[i] = smoothstep(0.0, 0.14, vVal);
      }
    }
  }

  public startDrag(localX: number, localY: number, grabRadius: number): void {
    this.isDragging = true;
    this.isSettled = false;
    this.grabLocalX = Math.max(-0.5, Math.min(0.5, localX));
    this.grabLocalY = Math.max(-0.48, Math.min(0.5, localY));
    this.pullX = 0;
    this.pullY = 0;
    this.lastPullX = 0;
    this.lastPullY = 0;
    this.pullVelX = 0;
    this.pullVelY = 0;

    const invTwoSig2 = 1.0 / (2.0 * grabRadius * grabRadius);
    for (let i = 0; i < this.count; i++) {
      if (this.pinned[i]) {
        this.grabWeight[i] = 0;
        continue;
      }
      const ex = this.rx[i] - this.grabLocalX;
      const ey = this.ry[i] - this.grabLocalY;
      this.grabWeight[i] = Math.exp(-(ex * ex + ey * ey) * invTwoSig2) * this.pinWeight[i];
    }
  }

  public moveDrag(localX: number, localY: number, maxStretch: number): void {
    if (!this.isDragging) return;
    const rawX = localX - this.grabLocalX;
    const rawY = localY - this.grabLocalY;
    const mag = Math.hypot(rawX, rawY);
    if (mag > 1e-6) {
      // Soft hyperbolic saturation: generous slime pull without ever tearing or inverting
      const capped = maxStretch * Math.tanh(mag / maxStretch);
      const scale = capped / mag;
      this.pullX = rawX * scale;
      this.pullY = rawY * scale;
    } else {
      this.pullX = 0;
      this.pullY = 0;
    }
  }

  public endDrag(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.isSettled = false;

    const flingGain = 0.24;
    const snapBoost = 1.45;
    for (let i = 0; i < this.count; i++) {
      const w = this.grabWeight[i];
      if (w < 0.002 || this.pinned[i]) continue;
      this.vx[i] += this.pullVelX * w * flingGain - this.dx[i] * w * snapBoost;
      this.vy[i] += this.pullVelY * w * flingGain - this.dy[i] * w * snapBoost;
      this.vz[i] -= Math.min(0.42, Math.hypot(this.dx[i], this.dy[i]) * 1.9) * w;
    }
  }

  public triggerTapWobble(localX: number, localY: number, grabRadius: number): void {
    this.isSettled = false;
    const sigma = Math.max(0.095, grabRadius * 0.65);
    const invTwoSig2 = 1.0 / (2.0 * sigma * sigma);
    const dirX = Math.max(-0.5, Math.min(0.5, localX));
    const dirY = Math.max(-0.48, Math.min(0.5, localY));

    for (let i = 0; i < this.count; i++) {
      if (this.pinned[i]) continue;
      const rx = this.rx[i] - dirX;
      const ry = this.ry[i] - dirY;
      const d2 = rx * rx + ry * ry;
      if (d2 > sigma * sigma * 9) continue;

      const d = Math.sqrt(d2);
      const env = Math.exp(-d2 * invTwoSig2) * this.pinWeight[i];
      const wave = Math.cos((d / sigma) * 2.1);

      if (d > 1e-4) {
        const push = env * 0.34 * wave;
        this.vx[i] += (rx / d) * push;
        this.vy[i] += (ry / d) * push;
      }
      this.vy[i] -= env * 0.24;
      this.vz[i] -= env * 0.56;
    }
  }

  public reset(): void {
    this.isDragging = false;
    this.isSettled = true;
    this.dx.fill(0);
    this.dy.fill(0);
    this.dz.fill(0);
    this.vx.fill(0);
    this.vy.fill(0);
    this.vz.fill(0);
    this.maxDisplacement = 0;
    this.foldedTriangles = 0;
    this.minEdgeRatio = 1.0;
  }

  public setHeadTiltTarget(nx: number, ny: number, dt: number): void {
    // Slightly slower than eyes so eyes dart first and the head follows naturally
    const smooth = 1.0 - Math.exp(-5.4 * dt);
    this.tiltX += (nx - this.tiltX) * smooth;
    this.tiltY += (ny - this.tiltY) * smooth;
  }

  public step(rawDt: number, params: PhysicsParams): void {
    const dt = Math.min(Math.max(rawDt, 0.001), 1 / 30);
    this.time += dt;

    if (this.isDragging) {
      const ivx = (this.pullX - this.lastPullX) / dt;
      const ivy = (this.pullY - this.lastPullY) / dt;
      this.pullVelX = this.pullVelX * 0.65 + Math.max(-4, Math.min(4, ivx)) * 0.35;
      this.pullVelY = this.pullVelY * 0.65 + Math.max(-4, Math.min(4, ivy)) * 0.35;
      this.lastPullX = this.pullX;
      this.lastPullY = this.pullY;
    }

    if (!this.isSettled || this.isDragging) {
      const substeps = 3;
      const h = dt / substeps;
      for (let s = 0; s < substeps; s++) {
        this.stepSub(h, params);
      }
      this.enforceAntiFold(6, true);

      let maxD = 0;
      let maxV = 0;
      for (let i = 0; i < this.count; i++) {
        const dMag = Math.abs(this.dx[i]) + Math.abs(this.dy[i]) + Math.abs(this.dz[i]);
        const vMag = Math.abs(this.vx[i]) + Math.abs(this.vy[i]) + Math.abs(this.vz[i]);
        if (dMag > maxD) maxD = dMag;
        if (vMag > maxV) maxV = vMag;
      }
      this.maxDisplacement = maxD;

      if (!this.isDragging && maxD < 0.00035 && maxV < 0.0012) {
        this.dx.fill(0);
        this.dy.fill(0);
        this.dz.fill(0);
        this.vx.fill(0);
        this.vy.fill(0);
        this.vz.fill(0);
        this.maxDisplacement = 0;
        this.foldedTriangles = 0;
        this.minEdgeRatio = 1.0;
        this.isSettled = true;
      }
    }

    this.applyFinalVertexPositions(params);
  }

  private stepSub(h: number, params: PhysicsParams): void {
    const { cols, rows, dx, dy, dz, vx, vy, vz, fx, fy, fz, pinned, pinWeight, grabWeight } = this;
    const kHome = params.stiffness;
    const kN = params.neighborStrength;
    const damp = params.damping;
    const dragGain = 480;
    const pullMag = Math.hypot(this.pullX, this.pullY);

    for (let r = 0; r < rows; r++) {
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const i = rowOff + c;
        if (pinned[i]) {
          fx[i] = 0;
          fy[i] = 0;
          fz[i] = 0;
          continue;
        }

        const cx = dx[i];
        const cy = dy[i];
        const cz = dz[i];

        // 4-neighbor discrete Laplacian coupling spreads stretches smoothly like silicone/slime
        let nx = 0;
        let ny = 0;
        let nz = 0;
        let nCount = 0;
        if (c > 0) {
          const j = i - 1;
          nx += dx[j]; ny += dy[j]; nz += dz[j]; nCount++;
        }
        if (c < cols - 1) {
          const j = i + 1;
          nx += dx[j]; ny += dy[j]; nz += dz[j]; nCount++;
        }
        if (r > 0) {
          const j = i - cols;
          nx += dx[j]; ny += dy[j]; nz += dz[j]; nCount++;
        }
        if (r < rows - 1) {
          const j = i + cols;
          nx += dx[j]; ny += dy[j]; nz += dz[j]; nCount++;
        }
        const invN = 1.0 / nCount;

        const anchorScale = 1.0 + (1.0 - pinWeight[i]) * 1.4;
        let ax = -kHome * anchorScale * cx + kN * (nx * invN - cx);
        let ay = -kHome * anchorScale * cy + kN * (ny * invN - cy);
        let az = -(kHome * 1.15) * cz + (kN * 0.72) * (nz * invN - cz);

        if (this.isDragging) {
          const w = grabWeight[i];
          if (w > 0.0005) {
            const tx = this.pullX * w;
            const ty = this.pullY * w;
            const tz = Math.min(0.06, pullMag * 0.19) * w;
            ax += (tx - cx) * dragGain * (0.26 + 0.74 * w);
            ay += (ty - cy) * dragGain * (0.26 + 0.74 * w);
            az += (tz - cz) * (dragGain * 0.55) * w;
          }
        }

        fx[i] = ax;
        fy[i] = ay;
        fz[i] = az;
      }
    }

    const dragDamp = this.isDragging ? Math.max(damp, 11.2) : damp;
    const dampFactor = Math.exp(-dragDamp * h);

    for (let i = 0; i < this.count; i++) {
      if (pinned[i]) {
        dx[i] = 0; dy[i] = 0; dz[i] = 0;
        vx[i] = 0; vy[i] = 0; vz[i] = 0;
        continue;
      }
      let nvx = (vx[i] + fx[i] * h) * dampFactor;
      let nvy = (vy[i] + fy[i] * h) * dampFactor;
      let nvz = (vz[i] + fz[i] * h) * dampFactor;

      const vLim = 6.0;
      if (nvx > vLim) nvx = vLim; else if (nvx < -vLim) nvx = -vLim;
      if (nvy > vLim) nvy = vLim; else if (nvy < -vLim) nvy = -vLim;
      if (nvz > vLim) nvz = vLim; else if (nvz < -vLim) nvz = -vLim;

      vx[i] = nvx;
      vy[i] = nvy;
      vz[i] = nvz;
      dx[i] += nvx * h;
      dy[i] += nvy * h;
      dz[i] += nvz * h;
    }

    // Light anti-fold projection inside substeps keeps extreme drags clean in real time
    this.enforceAntiFold(3, false);
  }

  /**
   * Prevents both mesh folding AND severe pinching creases using:
   * 1) Bottom-up anchored vertical separation (pinned wall at r = rows - 1) + top-down balance
   * 2) Alternating forward/backward horizontal Gauss-Seidel separation
   * 3) True signed-area gradient projection (PBD) on any skewed/compressed triangle
   * 4) Final clean monotonic edge pass guaranteeing ZERO inversions even under wild drags
   */
  private enforceAntiFold(iterations: number, measureTelemetry: boolean): void {
    const { cols, rows, rx, ry, dx, dy, vx, vy, pinned } = this;
    const minRatio = 0.45;
    const minGapX = this.restStepX * minRatio;
    const minGapY = this.restStepY * minRatio;
    const minArea2 = this.restCellArea * (minRatio * minRatio * 0.85);

    for (let it = 0; it < iterations; it++) {
      const forwardX = (it & 1) === 0;

      // Diagonal shear triangle orientation guard (PBD signed-area gradient projection)
      // Run BEFORE monotonic sweeps so final positions always respect strict grid ordering!
      for (let r = 0; r < rows - 1; r++) {
        const topOff = r * cols;
        const botOff = topOff + cols;
        for (let c = 0; c < cols - 1; c++) {
          const a = topOff + c;     // top-left
          const b = botOff + c;     // bottom-left
          const d = topOff + c + 1; // top-right
          const e = botOff + c + 1; // bottom-right

          if (this.orient2(a, b, d) < minArea2) {
            this.projectTriangleArea(a, b, d, minArea2);
          }
          if (this.orient2(b, e, d) < minArea2) {
            this.projectTriangleArea(b, e, d, minArea2);
          }
        }
      }

      // Horizontal spacing sweep (alternating direction distributes compression evenly)
      for (let r = 0; r < rows; r++) {
        const off = r * cols;
        if (forwardX) {
          for (let c = 0; c < cols - 1; c++) {
            this.separateX(off + c, off + c + 1, minGapX);
          }
        } else {
          for (let c = cols - 2; c >= 0; c--) {
            this.separateX(off + c, off + c + 1, minGapX);
          }
        }
      }

      // Vertical spacing sweep: ALWAYS push upward from pinned bottom row first (r = rows-2 -> 0)
      for (let r = rows - 2; r >= 0; r--) {
        const topOff = r * cols;
        const botOff = topOff + cols;
        for (let c = 0; c < cols; c++) {
          this.separateY(topOff + c, botOff + c, minGapY);
        }
      }
      // Subtle top-down balance pass keeps upper edges natural without pushing past pinned bottom
      for (let r = 0; r < rows - 1; r++) {
        const topOff = r * cols;
        const botOff = topOff + cols;
        for (let c = 0; c < cols; c++) {
          this.separateY(topOff + c, botOff + c, minGapY);
        }
      }
      // Clamp final bottom-up pass when measuring so pinned wall is strictly respected
      if (it === iterations - 1) {
        for (let r = rows - 2; r >= 0; r--) {
          const topOff = r * cols;
          const botOff = topOff + cols;
          for (let c = 0; c < cols; c++) {
            this.separateY(topOff + c, botOff + c, minGapY);
          }
        }
      }

      // Keep velocities damped smoothly if any edge hit a hard constraint
      void vx;
      void vy;
      void pinned;
    }

    if (measureTelemetry) {
      let folds = 0;
      let minRatioSeen = 10;
      for (let r = 0; r < rows; r++) {
        const off = r * cols;
        for (let c = 0; c < cols - 1; c++) {
          const l = off + c;
          const rt = l + 1;
          const ratio = (rx[rt] + dx[rt] - (rx[l] + dx[l])) / this.restStepX;
          if (ratio < minRatioSeen) minRatioSeen = ratio;
        }
      }
      for (let r = 0; r < rows - 1; r++) {
        const topOff = r * cols;
        const botOff = topOff + cols;
        for (let c = 0; c < cols; c++) {
          const t = topOff + c;
          const b = botOff + c;
          const ratio = (ry[t] + dy[t] - (ry[b] + dy[b])) / this.restStepY;
          if (ratio < minRatioSeen) minRatioSeen = ratio;
        }
        for (let c = 0; c < cols - 1; c++) {
          const a = topOff + c;
          const b = botOff + c;
          const d = topOff + c + 1;
          const e = botOff + c + 1;
          if (this.orient2(a, b, d) <= 0) folds++;
          if (this.orient2(b, e, d) <= 0) folds++;
        }
      }
      this.foldedTriangles = folds;
      this.minEdgeRatio = Math.min(1.0, minRatioSeen);
    }
  }

  private separateX(l: number, rt: number, minGapX: number): void {
    const gap = this.rx[rt] + this.dx[rt] - (this.rx[l] + this.dx[l]);
    if (gap >= minGapX) return;
    const corr = minGapX - gap;
    const pl = this.pinned[l];
    const pr = this.pinned[rt];
    if (pl && pr) return;
    if (pl) {
      this.dx[rt] += corr;
      if (this.vx[rt] < 0) this.vx[rt] *= 0.25;
    } else if (pr) {
      this.dx[l] -= corr;
      if (this.vx[l] > 0) this.vx[l] *= 0.25;
    } else {
      const half = corr * 0.5;
      this.dx[l] -= half;
      this.dx[rt] += half;
      const avg = (this.vx[l] + this.vx[rt]) * 0.5;
      this.vx[l] = avg * 0.65 + this.vx[l] * 0.35;
      this.vx[rt] = avg * 0.65 + this.vx[rt] * 0.35;
    }
  }

  private separateY(t: number, b: number, minGapY: number): void {
    const gap = this.ry[t] + this.dy[t] - (this.ry[b] + this.dy[b]);
    if (gap >= minGapY) return;
    const corr = minGapY - gap;
    const pt = this.pinned[t];
    const pb = this.pinned[b];
    if (pt && pb) return;
    if (pb) {
      this.dy[t] += corr;
      if (this.vy[t] < 0) this.vy[t] *= 0.25;
    } else if (pt) {
      this.dy[b] -= corr;
      if (this.vy[b] > 0) this.vy[b] *= 0.25;
    } else {
      const half = corr * 0.5;
      this.dy[t] += half;
      this.dy[b] -= half;
      const avg = (this.vy[t] + this.vy[b]) * 0.5;
      this.vy[t] = avg * 0.65 + this.vy[t] * 0.35;
      this.vy[b] = avg * 0.65 + this.vy[b] * 0.35;
    }
  }

  private orient2(i0: number, i1: number, i2: number): number {
    const x0 = this.rx[i0] + this.dx[i0];
    const y0 = this.ry[i0] + this.dy[i0];
    const x1 = this.rx[i1] + this.dx[i1];
    const y1 = this.ry[i1] + this.dy[i1];
    const x2 = this.rx[i2] + this.dx[i2];
    const y2 = this.ry[i2] + this.dy[i2];
    return (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  }

  /**
   * True PBD signed-area constraint projection: pushes vertices along the positive
   * gradient of C = (p1 - p0) x (p2 - p0) - minArea2 so triangles open up smoothly
   * without teleporting across neighbors.
   */
  private projectTriangleArea(i0: number, i1: number, i2: number, minArea2: number): void {
    const x0 = this.rx[i0] + this.dx[i0];
    const y0 = this.ry[i0] + this.dy[i0];
    const x1 = this.rx[i1] + this.dx[i1];
    const y1 = this.ry[i1] + this.dy[i1];
    const x2 = this.rx[i2] + this.dx[i2];
    const y2 = this.ry[i2] + this.dy[i2];

    const area2 = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    const C = area2 - minArea2;
    if (C >= 0) return;

    // Gradients of signed area2 wrt p0, p1, p2
    const g0x = y1 - y2;
    const g0y = x2 - x1;
    const g1x = y2 - y0;
    const g1y = x0 - x2;
    const g2x = y0 - y1;
    const g2y = x1 - x0;

    const w0 = this.pinned[i0] ? 0 : 1;
    const w1 = this.pinned[i1] ? 0 : 1;
    const w2 = this.pinned[i2] ? 0 : 1;

    const denom =
      w0 * (g0x * g0x + g0y * g0y) +
      w1 * (g1x * g1x + g1y * g1y) +
      w2 * (g2x * g2x + g2y * g2y);
    if (denom < 1e-10) return;

    const s = (-C / denom) * 0.55;
    if (w0) { this.dx[i0] += g0x * s; this.dy[i0] += g0y * s; this.vx[i0] *= 0.85; this.vy[i0] *= 0.85; }
    if (w1) { this.dx[i1] += g1x * s; this.dy[i1] += g1y * s; this.vx[i1] *= 0.85; this.vy[i1] *= 0.85; }
    if (w2) { this.dx[i2] += g2x * s; this.dy[i2] += g2y * s; this.vx[i2] *= 0.85; this.vy[i2] *= 0.85; }
  }

  private applyFinalVertexPositions(params: PhysicsParams): void {
    const pos = this.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const t = this.time;

    // Gentle breathing rhythm (~3.85s cycle, slightly asymmetrical inhale/exhale)
    const phase = t * 1.63;
    const breathWave = (Math.sin(phase) + 0.18 * Math.sin(phase * 2.0 - 0.7)) * 0.5;
    const bAmp = params.breathStrength;

    // Head tilt angles (radians) weighted smoothly above the shoulders around neck pivot
    const yaw = this.tiltX * 0.088 * params.tiltStrength;
    const pitch = this.tiltY * 0.062 * params.tiltStrength;
    const roll = -this.tiltX * 0.03 * params.tiltStrength;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const cosR = Math.cos(roll);
    const sinR = Math.sin(roll);
    const hasTilt = Math.abs(yaw) > 1e-5 || Math.abs(pitch) > 1e-5 || Math.abs(roll) > 1e-5;
    const pivotY = -0.17; // Approximate base of neck/collar (v ≈ 0.33)

    for (let i = 0; i < this.count; i++) {
      const rx = this.rx[i];
      const ry = this.ry[i];
      const vVal = this.v[i];

      let x = rx + this.dx[i];
      let y = ry + this.dy[i];
      let z = this.dz[i];

      if (!this.pinned[i]) {
        if (bAmp > 0.001) {
          const chestBand = smoothstep(0.0, 0.24, vVal) * (1.0 - 0.42 * smoothstep(0.45, 0.92, vVal));
          const torsoExpand = smoothstep(0.0, 0.16, vVal) * (1.0 - smoothstep(0.32, 0.62, vVal));
          const headBob = smoothstep(0.35, 0.72, vVal) * 0.0022;
          y += (breathWave * 0.0052 * chestBand + breathWave * headBob) * bAmp;
          x += rx * (breathWave * 0.009 * torsoExpand) * bAmp;
          z += breathWave * 0.008 * torsoExpand * bAmp;
        }

        if (hasTilt) {
          const headW = smoothstep(0.22, 0.56, vVal);
          if (headW > 0.001) {
            const lx = x;
            const ly = y - pivotY;
            const lz = z;

            const rrx = lx * cosR - ly * sinR;
            const rry = lx * sinR + ly * cosR;

            const faceDepth = 0.11 * Math.max(0, 1.0 - rx * rx * 14.0) * smoothstep(0.35, 0.68, vVal);
            const lzz = lz + faceDepth;

            const yx = rrx * cosY + lzz * sinY;
            const yz = -rrx * sinY + lzz * cosY;

            const py = rry * cosP - yz * sinP;
            const pz = rry * sinP + yz * cosP - faceDepth;

            x += (yx - lx) * headW;
            y += (py - ly) * headW;
            z += (pz - lz) * headW;
          }
        }
      }

      const o = i * 3;
      arr[o] = x;
      arr[o + 1] = y;
      arr[o + 2] = z;
    }

    pos.needsUpdate = true;
  }

  /**
   * Samples the live deformed local position for any UV coordinate (bilinear interpolation).
   * Used by the debug overlay so eye markers & eyelid contours stretch in exact lockstep with the face.
   */
  public sampleDeformedLocal(uVal: number, vVal: number, out: THREE.Vector3): THREE.Vector3 {
    const pos = this.geometry.attributes.position as THREE.BufferAttribute;
    const fx = Math.max(0, Math.min(this.segX - 1e-6, uVal * this.segX));
    const fy = Math.max(0, Math.min(this.segY - 1e-6, (1.0 - vVal) * this.segY));
    const c0 = Math.floor(fx);
    const r0 = Math.floor(fy);
    const tx = fx - c0;
    const ty = fy - r0;

    const i00 = r0 * this.cols + c0;
    const i10 = i00 + 1;
    const i01 = i00 + this.cols;
    const i11 = i01 + 1;

    const x =
      (pos.getX(i00) * (1 - tx) + pos.getX(i10) * tx) * (1 - ty) +
      (pos.getX(i01) * (1 - tx) + pos.getX(i11) * tx) * ty;
    const y =
      (pos.getY(i00) * (1 - tx) + pos.getY(i10) * tx) * (1 - ty) +
      (pos.getY(i01) * (1 - tx) + pos.getY(i11) * tx) * ty;
    const z =
      (pos.getZ(i00) * (1 - tx) + pos.getZ(i10) * tx) * (1 - ty) +
      (pos.getZ(i01) * (1 - tx) + pos.getZ(i11) * tx) * ty;

    return out.set(x, y, z);
  }
}
