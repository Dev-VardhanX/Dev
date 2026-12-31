import Matter from 'matter-js';

const STRIPS = 5;
export const PAPER_ROWS = 24;

// The same tangent profile drives the rendered sheet and its contact edge.
// A shallow reverse curve above the crease lets the lower lip turn forward.
export function crease(v: number) {
  const t = Math.max(0, Math.min(1, (v - .4) / .38));
  return 1.85 * t * t * (3 - 2 * t) - .38 * Math.sin(Math.PI * v);
}

export function windAngle(time: number, phase: number, u: number, v: number) {
  const gust = time * 2.5 - phase - u * .82 - v * 3.6;
  const strength = .7 + .3 * Math.sin(.98 * time - phase * .42);
  return strength * v * (.52 * Math.sin(gust) + .21 * Math.sin(2.17 * gust + u + v));
}

// A fixed mass and pivot keep the clip stable as individual strips buckle
// out of the screen. Matter only needs the projected length of each strip.
export class PaperFlex {
  readonly body: Matter.Body;
  private width: number;
  private height: number;
  private folds = new Float64Array(STRIPS + 1);
  private speeds = new Float64Array(STRIPS + 1);
  private loads = new Float64Array(STRIPS + 1);
  private lengths = new Float64Array(STRIPS + 1);

  constructor(x: number, y: number, w: number, h: number, options: Matter.IBodyDefinition) {
    this.width = w;
    this.height = h;
    const strip = w / STRIPS;
    const parts = Array.from({ length: STRIPS }, (_, i) =>
      Matter.Bodies.rectangle(x - w / 2 + (i + .5) * strip, y, strip, h));
    this.body = Matter.Body.create({ ...options, parts });
  }

  contact(part: Matter.Body, depth: number, point: Matter.Vector) {
    const index = this.body.parts.indexOf(part) - 1;
    if (index < 0) return;
    // Share pressure with neighbouring fibres, strongest at the struck edge.
    const { angle, position } = this.body;
    const localY = (point.y - position.y) * Math.cos(angle) - (point.x - position.x) * Math.sin(angle);
    const leverage = Math.max(.1, Math.min(1, .62 + localY / this.height));
    const force = leverage * Math.min(1.1, .46 + Math.max(0, depth - .35) * .14);
    for (let i = 0; i <= STRIPS; i++) {
      const d = i - index - .5;
      this.loads[i] = Math.max(this.loads[i], force * Math.exp(-.24 * d * d));
    }
  }

  foldAt(fraction: number) {
    const x = fraction * STRIPS;
    const i = Math.min(STRIPS - 1, Math.floor(x));
    return this.folds[i] + (this.folds[i + 1] - this.folds[i]) * (x - i);
  }

  step(dt: number) {
    const body = this.body;
    const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
    for (let i = 0; i <= STRIPS; i++) {
      const load = this.loads[i];
      const k = load > this.folds[i] ? 550 : 90;
      this.speeds[i] += dt * (k * (load - this.folds[i]) - 22 * this.speeds[i]);
      this.folds[i] = Math.max(0, Math.min(1.05, this.folds[i] + dt * this.speeds[i]));
      this.loads[i] *= Math.exp(-6 * dt);
      let projected = 0;
      for (let r = 0; r < PAPER_ROWS; r++) {
        projected += Math.cos(this.folds[i] * crease((r + .5) / PAPER_ROWS));
      }
      this.lengths[i] = this.height * projected / PAPER_ROWS;
    }
    // Update corners in place to preserve Matter's cached contact vertices.
    // The parent hull remains a conservative broad-phase bounding box.
    for (let i = 0; i < STRIPS; i++) {
      const part = body.parts[i + 1];
      for (let j = 0; j < 4; j++) {
        const edge = i + (j === 1 || j === 2 ? 1 : 0);
        const x = (edge / STRIPS - .5) * this.width;
        const y = (j >= 2 ? this.lengths[edge] : 0) - this.height / 2;
        part.vertices[j].x = body.position.x + x * cos - y * sin;
        part.vertices[j].y = body.position.y + x * sin + y * cos;
      }
      part.axes = Matter.Axes.fromVertices(part.vertices);
      Matter.Bounds.update(part.bounds, part.vertices, body.velocity);
    }
  }
}
