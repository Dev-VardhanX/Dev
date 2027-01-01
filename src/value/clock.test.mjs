import test from 'node:test';
import assert from 'node:assert/strict';
import { Clock, digits, cents, fractions } from './clock.ts';

test('countdown rounds up and stopwatch truncates at centisecond and hour boundaries', () => {
  assert.equal(digits(1), '00:00:01');
  assert.equal(digits(0), '00:00:00');
  assert.equal(digits(359999000), '99:59:59');
  assert.equal(digits(3599999, true) + cents(3599999), '59:59.99');
  assert.equal(digits(3600001, true) + cents(3600001), '1:00:00.00');
});
test('pausing and resetting one clock leaves the other clock running across skipped frames', () => {
  const timer = new Clock(), watch = new Clock();
  timer.toggle(100);
  watch.toggle(300);
  timer.toggle(1300);
  assert.equal(timer.read(6000), 1200);
  assert.equal(watch.read(6000), 5700);
  timer.toggle(6000);
  watch.reset();
  assert.equal(timer.read(7000), 2200);
  assert.equal(watch.read(7000), 0);
});
test('laps are newest first with a single paused split and a 99 lap limit', () => {
  const watch = new Clock();
  watch.toggle(0);
  watch.lap(180);
  watch.toggle(480);
  watch.lap(800);
  watch.lap(900);
  assert.deepEqual(watch.laps, [{total:480,split:300},{total:180,split:180}]);
  watch.toggle(1000);
  for (let n = 1; n <= 110; n++) watch.lap(1000 + n);
  assert.equal(watch.laps.length, 99);
  watch.reset();
  assert.equal(watch.laps.length, 0);
});
test('rings drain through whole minutes and hours and fill on stopwatch cycles', () => {
  assert.deepEqual(fractions(60000,300000,false), [0,1/60,1]);
  assert.deepEqual(fractions(3600000,7200000,false), [.5,1,1]);
  assert.deepEqual(fractions(3600000,1,true), [1/12,0,0]);
  assert.deepEqual(fractions(0,300000,false), [0,0,0]);
});
