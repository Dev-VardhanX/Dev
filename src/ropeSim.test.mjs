import { PaperFlex, windAngle } from './paperFlex.ts';
import { carryWithStage } from './projectMotion.ts';
import Matter from 'matter-js';
import { LooseLine, LOOSE_MASK } from './looseLine.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { RopeSimulation } from '../src/ropeSim.ts';

function setup(width) {
  const rope = new RopeSimulation();
  rope.setAttachmentWeights([.14, .32, .5, .68, .86]);
  rope.configure({
    leftHookX: 20, leftHookY: 30, rightHookX: width - 20, rightHookY: 30,
    topY: 6, floorY: width < 600 ? 118 : 174,
  });
  return rope;
}

test('Projects carries falling shapes and the whole clothesline without adding momentum', () => {
  const rope = setup(1000);
  rope.setBounds(-1200, 5000);
  rope.startDrag(500, 35);
  rope.moveDrag(600, 360);
  rope.endDrag();
  assert.ok(rope.bothDetached);
  const line = new LooseLine();
  line.wake = () => {};
  const ts = [.14, .32, .5, .68, .86];
  line.update(rope, 1000, ts.map(() => ({ w: 145, h: 105, pegLength: 14, pegAngle: 0 })), ts);
  const engine = Matter.Engine.create();
  const toy = Matter.Bodies.circle(20, 1300, 12);
  const outside = Matter.Bodies.circle(20, 2500, 12);
  Matter.Composite.add(engine.world, [toy, line.group]);
  Matter.Engine.update(engine, 1000 / 120);
  const before = { top: 1000, height: 712, offset: 0 };
  const after = { ...before, top: 1324, offset: 324 };
  const bodies = Matter.Composite.allBodies(engine.world);
  const positions = bodies.map(b => b.position.y);
  const speeds = bodies.map(b => b.velocity.y);
  const nodes = rope.nodes.map(n => n.y);
  const check = delta => {
    bodies.forEach((b, i) => {
      assert.ok(Math.abs(b.position.y - positions[i] - delta) < 1e-6);
      assert.equal(b.velocity.y, speeds[i]);
    });
    rope.nodes.forEach((n, i) => assert.ok(Math.abs(n.y - nodes[i] - delta) < 1e-6));
    assert.equal(outside.position.y, 2500);
  };
  carryWithStage(before, after, [toy, outside], line);
  check(324);
  carryWithStage(after, before, [toy, outside], line);
  check(0);
  Matter.Engine.update(engine, 1000 / 120);
  assert.ok(toy.velocity.y > speeds[bodies.indexOf(toy)]);
  Matter.Body.setPosition(toy, { x: 20, y: 900 });
  carryWithStage(before, after, [toy]);
  assert.equal(toy.position.y, 900);
});

function run(rope, seconds, fps = 60) {
  for (let i = 0; i < seconds * fps; i++) {
    rope.step(1 / fps);
    for (const n of rope.nodes) {
      assert.ok(n.y >= rope.topY && n.y <= rope.floorY);
      assert.ok(n.x >= rope.minX && n.x <= rope.maxX);
    }
  }
}

for (const width of [320, 1440]) {
  test('loose knots settle and can be reattached at width ' + width, () => {
    const rope = setup(width);
    for (const end of ['left', 'right']) {
      const x = end === 'left' ? 20 : width - 20;
      rope.startDrag(x, 30, end);
      rope.moveDrag(x, 800);
      run(rope, .5);
      rope.endDrag();
      run(rope, 1);
      assert.equal(rope[end + 'Attached'], false);
    }
    run(rope, 5);
    for (const n of rope.nodes) {
      assert.ok(Math.abs(n.y - rope.floorY) < .1);
      assert.ok(Math.hypot(n.px - n.x, n.py - n.y) < .01);
    }
    rope.reattachBoth();
    run(rope, 2);
    assert.equal(rope.isDetached, false);
    assert.equal(rope.nodes[0].y, 30);
    assert.equal(rope.nodes.at(-1).y, 30);
    assert.ok(rope.nodes.every(n => n.y < 70));
  });
}

test('grabbing an outer sheet preserves pointer offset during a short tug', () => {
  const rope = setup(1280);
  const node = rope.nodes[3];
  const y = node.y;
  rope.startDragAtT(.1, 180, 190);
  rope.moveDrag(180, 196);
  run(rope, .5);
  assert.ok(Math.abs(node.y - y - 6) < .1);
  rope.endDrag();
  run(rope, 2);
  assert.equal(rope.isDetached, false);
});

test('rope motion is independent of display refresh rate', () => {
  const positions = [30, 60, 144].map(fps => {
    const rope = setup(1280);
    rope.startDragAtT(.5, 640, 100);
    rope.moveDrag(661, 175);
    run(rope, .5, fps);
    rope.endDrag();
    run(rope, .5, fps);
    return rope.nodes.map(n => [n.x, n.y]);
  });
  assert.deepEqual(positions[0], positions[1]);
  assert.deepEqual(positions[0], positions[2]);
});

for (const width of [375, 1280]) {
  test('carry the line, collide with footer toys and reattach at width ' + width, () => {
    const rope = setup(width);
    rope.setBounds(-1900, 4800);
    rope.startDrag(width / 2, 38);
    rope.moveDrag(width - 55, -1350);
    run(rope, .4);
    assert.ok(rope.bothDetached);
    assert.ok(rope.nodes.some(n => Math.abs(n.x - width + 55) < 25 && n.y < -1300));
    rope.moveDrag(65, 480);
    run(rope, .4);
    rope.endDrag();
    const line = new LooseLine();
    const engine = Matter.Engine.create({
      gravity: { x: 0, y: 2.1, scale: .001 }, constraintIterations: 4,
      positionIterations: 12, velocityIterations: 10,
    });
    const height = 3200;
    const floor = Matter.Bodies.rectangle(width / 2, height + 50, width, 100, { isStatic: true });
    const radius = width * .056;
    const balls = [.14, .32, .5, .68, .86].map(f =>
      Matter.Bodies.circle(f * width, height - radius, radius, {
        collisionFilter: { category: 2, mask: 3 | LOOSE_MASK }, density: .002,
      }));
    Matter.Composite.add(engine.world, [floor, ...balls, line.group]);
    line.wake = () => {};
    const ts = [.14, .32, .5, .68, .86];
    const anchors = ts.map(() => ({ w: width * .15, h: width * .105, pegLength: 12, pegAngle: 0 }));
    line.update(rope, 300, anchors, ts);
    let sheetHit = false, ropeHit = false, moved = false;
    Matter.Events.on(engine, 'collisionStart', ({ pairs }) => {
      for (const { bodyA, bodyB } of pairs) {
        const other = balls.includes(bodyA) ? bodyB.parent : balls.includes(bodyB) ? bodyA.parent : null;
        if (line.group.bodies.includes(other)) {
          if (other.circleRadius) ropeHit = true;
          else sheetHit = true;
        }
      }
    });
    for (let step = 0; step < 720; step++) {
      // Throw a toy at the exposed knot. The sheets can cushion a drop so
      // the rope need not touch the ground on its own.
      if (step === 600) {
        const knot = rope.nodes[0];
        Matter.Body.setPosition(balls[0], { x: knot.x, y: knot.y + 300 - radius - 14 });
        Matter.Body.setVelocity(balls[0], { x: 0, y: 12 });
      }
      line.beforeStep();
      Matter.Engine.update(engine, 1000 / 120);
      line.afterStep(width, height, engine.pairs.list, 1 / 120);
      for (const [i, a] of anchors.entries()) {
        line.syncAnchor(a, i);
        const n = rope.nodes[Math.round(ts[i] * (rope.nodeCount - 1))];
        const radius = a.h / 2 + a.pegLength;
        assert.equal(a.x, n.x);
        assert.equal(a.y, n.y);
        assert.ok(Math.abs(a.flex.body.position.x + radius * Math.sin(a.physicalAngle) - n.x) < .01);
        assert.ok(Math.abs(a.flex.body.position.y - radius * Math.cos(a.physicalAngle) - n.y - 300) < .01);
      }
      if (step < 600 && balls.some((b, i) => Math.abs(b.position.x - width * ts[i]) > 3)) moved = true;
      for (const b of line.group.bodies) {
        for (const part of b.parts.length > 1 ? b.parts.slice(1) : b.parts) {
          assert.ok(part.vertices.every(v => v.y <= height + .01));
        }
      }
    }
    assert.ok(sheetHit, 'certificate makes contact');
    assert.ok(ropeHit, 'rope makes contact');
    assert.ok(moved, 'contact transfers momentum');
    const ys = rope.nodes.map(n => n.y);
    assert.ok(Math.max(...ys) - Math.min(...ys) > 15, 'line drapes at different heights');
    const middle = rope.nodes[15];
    rope.startDrag(middle.x, middle.y);
    rope.moveDrag(20 + rope.restSpan * 15 / 29, 75);
    rope.endDrag();
    line.update(rope, 300, anchors, ts);
    assert.equal(line.group.bodies.length, 0);
    assert.equal(line.group.constraints.length, 0);
    assert.equal(rope.isDetached, false);
    assert.ok(rope.nodes.every(n => n.y < 70));
  });
}

test('a loose knot snaps back when released near its hook', () => {
  const rope = setup(1280);
  rope.setBounds(-1500, 4600);
  rope.startDrag(20, 30, 'left');
  rope.moveDrag(230, 280);
  run(rope, .5);
  assert.equal(rope.leftAttached, false);
  assert.equal(rope.rightAttached, true);
  rope.moveDrag(65, 55);
  rope.endDrag();
  assert.equal(rope.isDetached, false);
  assert.equal(rope.nodes[0].x, 20);
  assert.equal(rope.nodes[0].y, 30);
});

test('a corner folds locally on impact, then relaxes when released', () => {
  const paper = new PaperFlex(100, 70, 200, 140, {});
  const corner = paper.body.parts[1];
  paper.contact(corner, 6, { x: 5, y: 140 });
  for (let i = 0; i < 14; i++) paper.step(1 / 120);
  assert.ok(paper.foldAt(0) > .6);
  assert.ok(paper.foldAt(1) < .05);
  assert.ok(corner.vertices[3].y < 125);
  assert.ok(Math.abs(corner.vertices[0].y) < .01);
  for (let i = 0; i < 240; i++) paper.step(1 / 120);
  assert.ok(paper.foldAt(0) < .01);
  assert.ok(Math.abs(corner.vertices[3].y - 140) < .01);
});

test('a gust travels across hanging sheets while the clip stays fixed', () => {
  const samples = Array.from({ length: 60 }, (_, i) => i / 15);
  assert.ok(samples.every(t => windAngle(t, .3, 0, 0) === 0));
  const edge = samples.map(t => windAngle(t, .3, 1, 1));
  assert.ok(Math.max(...edge) - Math.min(...edge) > .65);
  assert.ok(samples.some(t => Math.abs(windAngle(t, .3, 1, 1) - windAngle(t, 1.77, 1, 1)) > .4));
});

test('button return lifts the fallen braid continuously and settles without launch velocity', () => {
  for (const width of [375, 1440]) {
    const rope = setup(width);
    rope.setBounds(-1500, 6000);
    rope.leftAttached = rope.rightAttached = false;
    rope.nodes.forEach((node, i) => {
      node.y = 4800 + i;
      node.x = width / 2 + i;
    });
    const lift = rope.beginReturn();
    lift(0);
    assert.equal(rope.nodes[0].y, 4800);
    lift(.5);
    assert.ok(rope.bothDetached);
    assert.equal(rope.nodes[0].y, 2415);
    assert.ok(rope.nodes[15].y > rope.nodes.at(-1).y);
    lift(1);
    assert.equal(rope.isDetached, false);
    assert.equal(rope.nodes[0].x, 20);
    assert.equal(rope.nodes.at(-1).x, width - 20);
    for (let i = 0; i < 60; i++) {
      rope.step(1 / 60);
      assert.ok(rope.nodes.every(n => n.y > 0 && n.y < 100));
    }
  }
});

test('returning one end keeps the attached knot fixed', () => {
  const rope = setup(900);
  rope.leftAttached = false;
  rope.nodes[0].y = 400;
  const lift = rope.beginReturn();
  for (const progress of [0, .2, .6, .9, 1]) {
    lift(progress);
    assert.equal(rope.nodes.at(-1).y, rope.rightHookY);
    assert.equal(rope.nodes.at(-1).x, rope.rightHookX);
  }
});
