import test from 'node:test';
import assert from 'node:assert/strict';
import { duration, letterAt, ringAt, tickAt } from './valueSplash.ts';

test('VALUE keeps the Android playback duration and ring geometry', () => {
  assert.equal(duration, 1487);
  assert.deepEqual([0, 400, 800].map(ms => ringAt(ms).sweep), [0, 315, 360]);
  for (const ms of [0, 800, 1000, 1275, 1550]) {
    const { radius, width } = ringAt(ms);
    assert.equal(radius + width / 2, 70);
  }
  assert.equal(ringAt(1550).width, 9);
});

test('VALUE ticks rise, fade and collapse in sequence', () => {
  assert.deepEqual([150, 240, 590, 1400].map(ms => tickAt(0, ms).alpha), [0, 1, .38, 0]);
  assert.equal(tickAt(1, 150).outer, 86);
  assert.equal(tickAt(5, 150).outer, 91);
  assert.equal(tickAt(59, 1400).alpha, 0);
});

test('VALUE reveals the masked letters at 70ms intervals before the final hold', () => {
  for (let i = 0; i < 5; i++) {
    const start = 1250 + 70 * i;
    assert.equal(letterAt(i, start), 1.1);
    assert.equal(letterAt(i, start + 250), .1375);
    assert.equal(letterAt(i, start + 500), 0);
  }
});
