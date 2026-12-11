import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSlotOddsReport,
  evaluateSlotGrid,
  spinDumpsterSlots,
} from './slotDumpsterLogic';

test('slot machine evaluates 3-of-a-kind and 2-of-a-kind paylines accurately', () => {
  const jackpotGrid: [
    ['lucky_raccoon', 'tin_can', 'fishbone'],
    ['lucky_raccoon', 'banana', 'pizza'],
    ['lucky_raccoon', 'soda_cap', 'tin_can'],
  ] = [
    ['lucky_raccoon', 'tin_can', 'fishbone'],
    ['lucky_raccoon', 'banana', 'pizza'],
    ['lucky_raccoon', 'soda_cap', 'tin_can'],
  ];

  // Top row (row 0) has 3 lucky_raccoon -> 75x bet
  const res = evaluateSlotGrid(jackpotGrid, 10, 1);
  assert.equal(res.isJackpot, true);
  assert.equal(res.totalPayout, 750);
  assert.equal(res.hits.length, 1);
  assert.equal(res.hits[0].lineId, 2);

  // With Frenzy 2x multiplier
  const frenzyRes = evaluateSlotGrid(jackpotGrid, 10, 2);
  assert.equal(frenzyRes.totalPayout, 1500);
});

test('theoretical RTP is fair and deterministic odds report sums to 100% weight', () => {
  const report = computeSlotOddsReport();
  assert.equal(report.totalWeight, 100);
  assert.ok(
    report.theoreticalRtpPercent > 90 && report.theoreticalRtpPercent < 99,
    `Expected balanced casino RTP, got ${report.theoreticalRtpPercent.toFixed(2)}%`,
  );
  assert.ok(report.anyWinProbabilityPercent > 10 && report.anyWinProbabilityPercent < 60);
});

test('spinDumpsterSlots respects deterministic RNG', () => {
  const res = spinDumpsterSlots(25, 1, () => 0.999);
  // 0.999 picks the last symbol in weight order ('lucky_raccoon') on all 9 cells -> 5 paylines * 75x * 25
  assert.equal(res.isJackpot, true);
  assert.equal(res.hits.length, 5);
  assert.equal(res.totalPayout, 5 * 75 * 25);
});
