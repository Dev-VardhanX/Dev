import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  aggregateStats,
  computeCoinCalibration,
  cycleFilterState,
  evaluateOnion,
  filterHistoryRecords,
  gradeOnion,
  summarizeBatch,
} from './logic.ts';
import { getPyazStrings, translateDefect, translateGrade } from './strings.ts';

const metrics = JSON.parse(readFileSync(new URL('./data/verifiedMetrics.json', import.meta.url), 'utf8'));
const samples = JSON.parse(readFileSync(new URL('./data/verifiedSamples.json', import.meta.url), 'utf8'));

test('computeCoinCalibration matches backend main.py formula', () => {
  const cal = computeCoinCalibration(200, 220);
  assert.equal(cal.coinDiameterPx, 210);
  assert.equal(cal.mmPerPixel, 0.1286);
  assert.throws(() => computeCoinCalibration(0, 0));
});

test('gradeOnion obeys exact grading_service.py priority', () => {
  // Reject beats Grade A size & clean minor defects
  assert.deepEqual(gradeOnion(52, { Rotten: 0.50 }), { grade: 'REJECT', reason: 'Rotten' });
  assert.deepEqual(gradeOnion(52, { 'Cut/Crack': 0.72 }), { grade: 'REJECT', reason: 'Cut/Crack' });
  assert.deepEqual(gradeOnion(52, { Sprouted: 0.61 }), { grade: 'REJECT', reason: 'Sprouted' });

  // Clean 45-65mm -> Grade A
  assert.deepEqual(gradeOnion(45, { Rotten: 0.49 }), { grade: 'Grade A', reason: 'Meets all Grade A requirements' });
  assert.deepEqual(gradeOnion(65, {}), { grade: 'Grade A', reason: 'Meets all Grade A requirements' });

  // Minor defect or out-of-Grade-A size falls into Grade URS (bounds TODO 0-1000)
  assert.equal(gradeOnion(52, { 'Skin Damage': 0.55 }).grade, 'Grade URS');
  assert.equal(gradeOnion(52, { Sunburned: 0.8 }).grade, 'Grade URS');
  assert.equal(gradeOnion(52, { Misshapen: 0.9 }).grade, 'Grade URS');
  assert.equal(gradeOnion(38, {}).grade, 'Grade URS');
  assert.equal(gradeOnion(72, {}).grade, 'Grade URS');

  // Dynamic threshold override shifts grade cleanly
  assert.equal(gradeOnion(52, { 'Skin Damage': 0.55 }, {
    gradeAMinMm: 45,
    gradeAMaxMm: 65,
    ursMinMm: 0,
    ursMaxMm: 1000,
    defectThreshold: 0.70,
  }).grade, 'Grade A');
});

test('summarizeBatch matches counts, percentages, and finalGrade rule', () => {
  const mixed = samples.find((s) => s.id === 'batch-mixed-a');
  assert.ok(mixed);
  const graded = mixed.onions.map((o) => evaluateOnion(o));
  const sum = summarizeBatch(graded);
  assert.equal(sum.totalOnions, 9);
  assert.equal(sum.gradeCounts['Grade A'], 2);
  assert.equal(sum.gradeCounts['Grade URS'], 5);
  assert.equal(sum.gradeCounts.REJECT, 2);
  assert.equal(sum.finalGrade, 'Grade A');
});

test('3-state History filter cycling and search match HistoryScreen.kt', () => {
  assert.equal(cycleFilterState('NEUTRAL'), 'INCLUDE');
  assert.equal(cycleFilterState('INCLUDE'), 'EXCLUDE');
  assert.equal(cycleFilterState('EXCLUDE'), 'NEUTRAL');

  const records = samples.map((s, i) => {
    const sum = summarizeBatch(s.onions.map((o) => evaluateOnion(o)));
    return {
      id: i + 1,
      batchCode: s.batchCode,
      createdAt: '2026-10-14',
      sampleId: s.id,
      finalGrade: sum.finalGrade,
      totalOnions: sum.totalOnions,
      gradeA: sum.gradeCounts['Grade A'],
      gradeUrs: sum.gradeCounts['Grade URS'],
      rejected: sum.gradeCounts.REJECT,
      defects: sum.defectSummary,
      thumb: s.image,
      location: s.location,
    };
  });

  const onlyA = filterHistoryRecords(records, '', {
    'Grade A': 'INCLUDE',
    'Grade URS': 'NEUTRAL',
    REJECT: 'NEUTRAL',
  });
  assert.ok(onlyA.every((r) => r.gradeA > 0));

  const noRej = filterHistoryRecords(records, '', {
    'Grade A': 'NEUTRAL',
    'Grade URS': 'NEUTRAL',
    REJECT: 'EXCLUDE',
  });
  assert.ok(noRej.every((r) => r.rejected === 0));

  const byBatch = filterHistoryRecords(records, 'PYAZ-205914', {
    'Grade A': 'NEUTRAL',
    'Grade URS': 'NEUTRAL',
    REJECT: 'NEUTRAL',
  });
  assert.equal(byBatch.length, 1);

  const stats = aggregateStats(records);
  assert.equal(stats.totalInspections, 4);
  assert.equal(stats.totalOnions, 49);
});

test('bilingual strings cover English and Hindi translations', () => {
  const en = getPyazStrings('en');
  const hi = getPyazStrings('hi');
  assert.equal(Object.keys(en).length, Object.keys(hi).length);
  assert.equal(translateDefect('Rotten', hi), 'सड़ा हुआ');
  assert.equal(translateGrade('REJECT', hi), 'अस्वीकृत');
});

test('verifiedMetrics and verifiedSamples contain real checkpoint integrity', () => {
  assert.equal(metrics.model1.epochs.length, 75);
  assert.equal(metrics.model1.checkpointBytes, 5987108);
  assert.equal(metrics.model2.epochs.length, 40);
  assert.equal(metrics.model2.checkpointBytes, 16367285);
  assert.equal(metrics.model2.testMetrics.perClass.length, 6);
  assert.equal(samples.length, 4);
  assert.equal(samples.reduce((s, b) => s + b.onions.length, 0), 49);
});
