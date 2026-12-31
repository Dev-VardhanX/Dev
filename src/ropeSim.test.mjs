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

test('grabbing an outer sheet preserves pointer offset and cannot detach either knot', () => {
  const rope = setup(1280);
  const node = rope.nodes[3];
  const y = node.y;
  rope.startDragAtT(.1, 180, 190);
  rope.moveDrag(180, 196);
  run(rope, .5);
  assert.ok(Math.abs(node.y - y - 6) < .1);
  rope.moveDrag(-500, 800);
  run(rope, .5);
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
