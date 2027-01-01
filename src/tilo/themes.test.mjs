import test from 'node:test';
import assert from 'node:assert/strict';
import { TILO_INTRO_MS, sampleTilePose } from './intro.ts';
import { TILO_PRESETS, computeYearProgress, filterWidgets, presetById } from './themes.ts';

test('Tilo intro animates all 4 geometric tiles smoothly to identity pose', () => {
  assert.equal(TILO_INTRO_MS, 1250);
  for (let i = 0; i < 4; i++) {
    const start = sampleTilePose(i, 0);
    assert.equal(start.opacity, 0);
    const end = sampleTilePose(i, TILO_INTRO_MS);
    assert.equal(end.opacity, 1);
    assert.ok(Math.abs(end.tx) < 1e-4);
    assert.ok(Math.abs(end.ty) < 1e-4);
    assert.ok(Math.abs(end.scale - 1) < 1e-4);
    assert.ok(Math.abs(end.rotate) < 1e-4);
  }
});

test('Tilo preserves 9 exact Day Trip themes (3 Free, 6 Pro)', () => {
  assert.equal(TILO_PRESETS.length, 9);
  assert.equal(TILO_PRESETS.filter((p) => !p.isPro).length, 3);
  assert.equal(TILO_PRESETS.filter((p) => p.isPro).length, 6);
  assert.equal(presetById('acid_slab').name, 'Matcha');
  assert.equal(presetById('unknown').id, 'paper_classic');
  assert.equal(presetById('ink_night').night, true);
});

test('Tilo year progress handles leap and non-leap years accurately', () => {
  const jan1 = computeYearProgress(new Date(2026, 0, 1, 12, 0));
  assert.equal(jan1.dayOfYear, 1);
  assert.equal(jan1.totalDays, 365);
  assert.equal(jan1.daysLeft, 364);

  const leapEnd = computeYearProgress(new Date(2028, 11, 31, 12, 0));
  assert.equal(leapEnd.totalDays, 366);
  assert.equal(leapEnd.dayOfYear, 366);
  assert.equal(leapEnd.daysLeft, 0);
});

test('Tilo widget filter handles category, Free, Pro, Saved, and multi-word search', () => {
  const sample = [
    { id: 'analog_clock', name: 'Analog clock', category: 'Clocks', description: 'Round ticking dial', isPro: false },
    { id: 'weather_clock', name: 'Weather clock', category: 'Weather & sky', description: 'Sky and local temp', isPro: true },
  ];
  assert.equal(filterWidgets(sample, 'Free', '', new Set()).length, 1);
  assert.equal(filterWidgets(sample, 'Pro', '', new Set()).length, 1);
  assert.equal(filterWidgets(sample, 'Saved', '', new Set(['weather_clock'])).length, 1);
  assert.equal(filterWidgets(sample, 'Home', 'round dial', new Set())[0].id, 'analog_clock');
});
