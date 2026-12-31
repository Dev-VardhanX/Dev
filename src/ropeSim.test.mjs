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
  test('carry the middle anywhere, land at the footer and pick it back up at ' + width, () => {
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
    run(rope, 7);
    for (const [i, n] of rope.nodes.entries()) {
      assert.ok(Math.abs(n.y - 4800) < .1);
      if (i) assert.ok(n.x > rope.nodes[i - 1].x);
    }
    rope.setBounds(-1900, 5100);
    assert.equal(rope.nodes[0].y, 5100);
    rope.startDrag(width / 2, 5100);
    rope.moveDrag(width / 2, 75);
    run(rope, .5);
    rope.endDrag();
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
