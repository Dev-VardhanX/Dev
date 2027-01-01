import test from 'node:test';
import assert from 'node:assert/strict';
import { SPLASH_MS, SPLASH_LETTER_PATHS, letterOffset, sampleSplashFrame } from './splash.ts';

const approx = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) <= eps, `expected ${a} ≈ ${b}`);

test('PicEdit splash preserves canonical duration and 7 outlined wordmark glyphs', () => {
  assert.equal(SPLASH_MS, 3100);
  assert.equal(SPLASH_LETTER_PATHS.length, 7);
  for (const path of SPLASH_LETTER_PATHS) {
    assert.ok(path.startsWith('M') && path.includes('Z'));
  }
});

test('PicEdit viewfinder brackets trace, morph, and shutter-tick at exact timestamps', () => {
  assert.equal(sampleSplashFrame(0).trace, 0);
  assert.equal(sampleSplashFrame(100).trace, 0);
  approx(sampleSplashFrame(350).trace, 0.5);
  assert.equal(sampleSplashFrame(600).trace, 1);

  assert.equal(sampleSplashFrame(1250).morph, 0);
  approx(sampleSplashFrame(1800).morph, 0.5);
  assert.equal(sampleSplashFrame(2350).morph, 1);

  // Peak tick occurs halfway through 2500..3000ms
  assert.equal(sampleSplashFrame(2500).tick, 0);
  approx(sampleSplashFrame(2750).tick, 6);
  assert.equal(sampleSplashFrame(3000).tick, 0);
});

test('PicEdit coral dot pops with back-out overshoot and squashes horizontally', () => {
  assert.equal(sampleSplashFrame(350).pop, 0);
  assert.ok(sampleSplashFrame(650).pop > 1.0, 'back-out overshoot exceeds 1.0');
  approx(sampleSplashFrame(850).pop, 1.0);

  const sq = sampleSplashFrame(2475);
  approx(sq.squash, 0.2);
  assert.ok(sq.dotRx > sq.dotRy);

  const end = sampleSplashFrame(SPLASH_MS);
  approx(end.dotX, -53.46);
  approx(end.dotY, -13.37);
  approx(end.dotRadius, 7.68);
});

test('PicEdit wordmark letters rise with 60ms stagger over 750ms cubic ease-out', () => {
  for (let i = 0; i < 7; i++) {
    const start = 1500 + 60 * i;
    approx(letterOffset(i, start), 76.8 * 1.15);
    approx(letterOffset(i, start + 375), 76.8 * 1.15 * 0.125);
    assert.equal(letterOffset(i, start + 750), 0);
  }
});
