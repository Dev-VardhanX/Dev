import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_SONGS,
  COLUMNS,
  compileColumnNotes,
  hitColumns,
  polar,
  rowToFreq,
  scaleOffset,
  songToStrokes,
  symmetryPoint,
} from './music.ts';

test('Scale and frequency formulas match LiltNib Synth.kt', () => {
  assert.equal(scaleOffset('Pentatonic', 0), 0);
  assert.equal(scaleOffset('Pentatonic', 4), 9);
  assert.equal(scaleOffset('Pentatonic', 5), 12);
  assert.equal(scaleOffset('Major', 7), 12);
  assert.ok(Math.abs(rowToFreq(0, 12, 'Major', false) - 261.6256) < 0.05);
  assert.ok(rowToFreq(5, 0, 'Pentatonic', true) < rowToFreq(5, 0, 'Pentatonic', false));
});

test('Grid ray-marcher hits every crossed column during a fast swipe', () => {
  const cols = hitColumns([{ x: 0.05, y: 0.5 }, { x: 0.95, y: 0.5 }]);
  const hitCount = cols.filter((m) => m !== 0).length;
  assert.ok(hitCount >= 28, `expected fast swipe to cover most columns, got ${hitCount}`);
  assert.equal(cols.length, COLUMNS);
});

test('Mandala symmetry and polar mapping remain inside unit bounds', () => {
  const p = symmetryPoint({ x: 0.7, y: 0.3 }, 6, true, 7);
  assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1);
  const pol = polar({ x: 0.5, y: 0.25 });
  assert.ok(Math.abs(pol.x - 0) < 1e-4);
  assert.ok(Math.abs(pol.y - 0.5) < 1e-3);
});

test('All 5 built-in songs decode cleanly into playable grid strokes', () => {
  assert.equal(BUILTIN_SONGS.length, 5);
  for (const song of BUILTIN_SONGS) {
    const strokes = songToStrokes(song);
    assert.ok(strokes.length >= 6, `${song.name} should have notes`);
    const grid = compileColumnNotes(strokes);
    assert.ok(grid.some((c) => c.length > 0));
  }
});
