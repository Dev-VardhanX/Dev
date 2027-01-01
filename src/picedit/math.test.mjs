import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildToneLut,
  clampQuality,
  clampWatermarkText,
  computeColorMatrixArray,
  computeFitPlan,
  computeSharpnessRadiusPx,
  computeSplitTiles,
  centeredRectForAspect,
  dragCropRect,
  resizeFromPercent,
  resizeFromPixels,
  resolveAdjustment,
  sanitizeFolderName,
  tileSuffix,
  toPixelRect,
  DEFAULT_ADJUSTMENT,
} from './math.ts';

test('AdjustmentMath matches identity matrix, presets, tone LUT, and sharpness radius', () => {
  const id = computeColorMatrixArray(resolveAdjustment(DEFAULT_ADJUSTMENT));
  assert.equal(id[0], 1);
  assert.equal(id[6], 1);
  assert.equal(id[12], 1);
  assert.equal(id[18], 1);
  assert.equal(id[4], 0);

  const mono = resolveAdjustment({ ...DEFAULT_ADJUSTMENT, presetId: 'MONO', presetIntensity: 100 });
  assert.equal(mono.saturation, -100);
  assert.equal(mono.contrast, 10);

  const halfSepia = resolveAdjustment({ ...DEFAULT_ADJUSTMENT, presetId: 'SEPIA', presetIntensity: 50 });
  assert.ok(Math.abs(halfSepia.sepiaAmount - 0.425) < 1e-4);

  const lut = buildToneLut(0, 60);
  assert.ok(lut[40] > 40, 'positive shadows lift dark values');
  assert.equal(lut[255], 255);

  assert.equal(computeSharpnessRadiusPx(1000, 0), 0);
  assert.equal(computeSharpnessRadiusPx(1000, 50), 2);
  assert.equal(computeSharpnessRadiusPx(8000, 50), 6);
});

test('CropMath preserves bounds, aspect ratio, and pixel clamping', () => {
  const sq = centeredRectForAspect(1600, 800, 1);
  assert.deepEqual(sq, { left: 0.25, top: 0, right: 0.75, bottom: 1 });
  assert.deepEqual(toPixelRect(1600, 800, sq), {
    left: 400, top: 0, right: 1200, bottom: 800, width: 800, height: 800,
  });

  const moved = dragCropRect(sq, 'BODY', 0.9, 0, 1600, 800, 1);
  assert.equal(moved.left, 0.5);
  assert.equal(moved.right, 1);
});

test('ResizeCalculator handles pixels, percent, upscale cap, and fit/fill plans', () => {
  assert.deepEqual(resizeFromPixels(2000, 1000, 1000, null, true, false), { width: 1000, height: 500 });
  assert.deepEqual(resizeFromPixels(800, 600, 2000, null, true, false), { width: 800, height: 600 });
  assert.deepEqual(resizeFromPercent(1000, 500, 50), { width: 500, height: 250 });

  const fill = computeFitPlan(1600, 800, 500, 500, 'FILL');
  assert.equal(fill.outputWidth, 500);
  assert.equal(fill.outputHeight, 500);
  assert.ok(fill.cropRect && Math.abs(fill.cropRect.left - 0.25) < 1e-4);
});

test('SplitMath partitions exact image area with zero gaps or overlaps', () => {
  const tiles = computeSplitTiles(1001, 501, 2, 3);
  assert.equal(tiles.length, 6);
  const sumArea = tiles.reduce((s, t) => s + t.width * t.height, 0);
  assert.equal(sumArea, 1001 * 501);
  assert.equal(tileSuffix(0), 'split_01');
  assert.equal(tileSuffix(5), 'split_06');
});

test('SettingsValidation and watermark clamping sanitize safely', () => {
  assert.equal(clampQuality(5), 10);
  assert.equal(clampQuality(120), 100);
  assert.equal(sanitizeFolderName('  My:/Photos*  Test  '), 'MyPhotos Test');
  assert.equal(sanitizeFolderName('///'), 'PicEdit');
  assert.equal(clampWatermarkText('a\nb\nc\nd'), 'a\nb\nc');
});
