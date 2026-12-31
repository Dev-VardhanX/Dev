import { PaperFlex } from './paperFlex.ts';
import Matter from 'matter-js';
import type { RopeSimulation } from './ropeSim';
import type { PaperAnchor } from './paperSim';

const { Bodies, Body, Composite, Constraint } = Matter;
const LINE_CATEGORY = 0x0004;
const SHEET_CATEGORY = 0x0008;
export const LOOSE_MASK = LINE_CATEGORY | SHEET_CATEGORY;

// Once both hooks are free the footer engine owns the entire assembly.
// The braid and sheets push the toys, but can pass in front of one another.
export class LooseLine {
  readonly group = Composite.create({ label: 'Loose certificates' });
  wake?: () => void;
  private points: Matter.Body[] = [];
  private sheets: PaperFlex[] = [];
  private surfaces = new Map<Matter.Body, PaperFlex>();
  private links: Matter.Constraint[] = [];
  private clips: { node: number; radius: number }[] = [];
  readonly pegs = new Set<number>();
  private rope?: RopeSimulation;
  private origin = 0;
  private span = 0;
  private handle?: Matter.Constraint;

  get active() { return this.points.length > 0; }

  // The assembly crosses the sticky stage as a unit. Translating individual
  // links would stretch the rope across the screen at the section boundary.
  get centerY() {
    if (this.rope?.grip) return this.points[this.rope.grip.index].position.y;
    return this.sheets.reduce((sum, sheet) => sum + sheet.body.position.y, 0) / this.sheets.length;
  }

  translateY(dy: number) {
    if (!this.rope) return;
    Composite.translate(this.group, { x: 0, y: dy });
    if (this.handle) this.handle.pointA.y += dy;
    for (const n of this.rope.nodes) {
      n.y += dy;
      n.py += dy;
    }
  }

  clear() {
    Composite.clear(this.group, false);
    this.points = [];
    this.sheets = [];
    this.surfaces.clear();
    this.pegs.clear();
    this.links = [];
    this.clips = [];
    this.handle = undefined;
    this.rope = undefined;
  }

  update(rope: RopeSimulation, origin: number, anchors: PaperAnchor[], fractions: number[]) {
    if (!this.wake || !rope.bothDetached) {
      if (this.active) this.clear();
      return;
    }
    this.origin = origin;
    if (this.active && this.span === rope.restSpan) return;
    this.clear();
    this.rope = rope;
    this.span = rope.restSpan;
    const mass = anchors[0].w * anchors[0].h * .0008;
    for (const [i, n] of rope.nodes.entries()) {
      const p = Bodies.circle(n.x, origin + n.y, i === 0 || i === rope.nodeCount - 1 ? 8 : 5, {
        collisionFilter: { category: LINE_CATEGORY, mask: 3 },
        friction: .65, frictionAir: .032, restitution: .12,
      });
      Body.setMass(p, mass * .19);
      Body.setInertia(p, Infinity);
      Body.setVelocity(p, { x: (n.x - n.px) * 4, y: (n.y - n.py) * 4 });
      this.points.push(p);
      Composite.add(this.group, p);
      if (i) {
        const link = Constraint.create({
          bodyA: this.points[i - 1], bodyB: p, length: rope.segLen,
          stiffness: .95, damping: .13,
        });
        this.links.push(link);
        Composite.add(this.group, link);
      }
    }
    for (const [i, a] of anchors.entries()) {
      const index = Math.round(fractions[i] * (this.points.length - 1));
      this.pegs.add(index);
      const peg = this.points[index];
      const radius = a.pegLength + a.h / 2;
      this.clips.push({ node: index, radius });
      const angle = a.pegAngle;
      const x = radius * Math.sin(angle), y = -radius * Math.cos(angle);
      const flex = new PaperFlex(peg.position.x - x, peg.position.y - y, a.w, a.h, {
        collisionFilter: { category: SHEET_CATEGORY, mask: 3 },
        friction: .34, frictionAir: .015 + i % 3 * .002, restitution: .13,
      });
      const sheet = flex.body;
      this.surfaces.set(sheet, flex);
      Body.setMass(sheet, mass);
      Body.setInertia(sheet, sheet.inertia * 1.6);
      Body.setAngle(sheet, angle);
      Body.setVelocity(sheet, peg.velocity);
      this.sheets.push(flex);
      Composite.add(this.group, [sheet, Constraint.create({
        bodyA: peg, bodyB: sheet, pointB: { x, y }, length: 0,
        stiffness: .92, damping: .12,
      })]);
    }
    this.wake();
  }

  beforeStep() {
    if (!this.rope) return;
    // A slack span can carry no compression. Only taut links transmit a pull.
    for (const [i, link] of this.links.entries()) {
      const a = this.points[i].position, b = this.points[i + 1].position;
      const taut = Math.hypot(b.x - a.x, b.y - a.y) >= link.length;
      link.stiffness = taut ? .95 : 0;
      link.damping = taut ? .13 : 0;
    }
    for (const [i, flex] of this.sheets.entries()) {
      const sheet = flex.body;
      // Restore the hanging angle about the clip, with drag on the free edge.
      // The torque weakens at rest so a sheet can lean against a toy.
      const moving = Math.min(1, sheet.speed / 5);
      const swing = Math.sin(sheet.angle) * (.001 + .005 * moving);
      Body.setAngularVelocity(sheet, sheet.angularVelocity * .93 - swing);

      // Neighbouring pages can slide in front of each other. Light pressure
      // across their faces prevents a stack of perfectly coincident prints.
      for (let j = 0; j < i; j++) {
        const other = this.sheets[j].body;
        const dx = sheet.position.x - other.position.x;
        const dy = sheet.position.y - other.position.y;
        const distance = Math.hypot(dx, dy);
        const reach = this.clips[i].radius * 1.9;
        if (distance < .01 || distance >= reach) continue;
        const pressure = sheet.mass * .0016 * (1 - distance / reach) / distance;
        Body.applyForce(sheet, sheet.position, { x: dx * pressure, y: dy * pressure });
        Body.applyForce(other, other.position, { x: -dx * pressure, y: -dy * pressure });
      }
    }
    const grip = this.rope.grip;
    const held = grip && this.points[grip.index];
    if (this.handle && this.handle.bodyB !== held) {
      Composite.remove(this.group, this.handle);
      this.handle = undefined;
    }
    if (!held || !grip) return;
    if (!this.handle) {
      this.handle = Constraint.create({
        pointA: { ...held.position }, bodyB: held, length: 0, stiffness: .8, damping: .18,
      });
      Composite.add(this.group, this.handle);
    }
    // Limit jumps during fast scrolling so the grab cannot tunnel through a toy.
    const dx = grip.x - held.position.x, dy = grip.y + this.origin - held.position.y;
    const scale = Math.min(1, 24 / Math.max(1, Math.hypot(dx, dy)));
    this.handle.pointA.x = held.position.x + dx * scale;
    this.handle.pointA.y = held.position.y + dy * scale;
  }

  afterStep(width: number, height: number, pairs: Matter.Pair[], dt: number) {
    if (!this.rope) return;
    for (const pair of pairs) {
      if (!pair.isActive) continue;
      const { bodyA, bodyB, collision } = pair;
      this.surfaces.get(bodyA.parent)?.contact(bodyA, collision.depth, collision.supports[0]);
      this.surfaces.get(bodyB.parent)?.contact(bodyB, collision.depth, collision.supports[0]);
    }
    for (const sheet of this.sheets) sheet.step(dt);
    for (const body of this.group.bodies) {
      const speed = Math.hypot(body.velocity.x, body.velocity.y);
      if (speed > 30) Body.setVelocity(body, Matter.Vector.mult(body.velocity, 30 / speed));
      if (Math.abs(body.angularVelocity) > .18) Body.setAngularVelocity(body, Math.sign(body.angularVelocity) * .18);
      // Safety net for a resize or a grabbed joint forced through a boundary.
      // Matter's broad-phase bounds include predicted movement. Use actual
      // corners here so the boundary doesn't stop a fast fall prematurely.
      const { min, max } = Matter.Bounds.create(body.parts.length > 1
        ? body.parts.slice(1).flatMap(part => part.vertices)
        : body.vertices);
      const dx = Math.max(0, -min.x) + Math.min(0, width - max.x);
      const dy = Math.max(0, -min.y) + Math.min(0, height - max.y);
      if (dx || dy) Body.translate(body, { x: dx, y: dy });
    }
    // The contact solver can separate a hinge, especially at a wall. Project
    // the light rope point onto the sheet's clip after all collision corrections.
    for (const [i, { node, radius }] of this.clips.entries()) {
      const sheet = this.sheets[i].body;
      const x = sheet.position.x + radius * Math.sin(sheet.angle);
      const y = sheet.position.y - radius * Math.cos(sheet.angle);
      const dx = Math.max(6 - x, Math.min(0, width - 6 - x));
      const dy = Math.max(6 - y, Math.min(0, height - 6 - y));
      if (dx || dy) Body.translate(sheet, { x: dx, y: dy });
      Body.setPosition(this.points[node], { x: x + dx, y: y + dy });
    }
    for (const [i, p] of this.points.entries()) {
      const n = this.rope.nodes[i];
      n.x = p.position.x;
      n.y = p.position.y - this.origin;
      n.px = n.x - p.velocity.x / 4;
      n.py = n.y - p.velocity.y / 4;
    }
  }

  syncAnchor(a: PaperAnchor, index: number) {
    a.flex = this.sheets[index];
    const sheet = a.flex?.body;
    a.physicalAngle = sheet?.angle;
    if (!sheet || !this.rope) return;
    const clip = this.rope.nodes[this.clips[index].node];
    a.x = clip.x;
    a.y = clip.y;
  }
}
