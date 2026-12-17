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

  // Top row (row 0) has 3 lucky_raccoon -> 35x bet
  const res = evaluateSlotGrid(jackpotGrid, 10, 1);
  assert.equal(res.isJackpot, true);
  assert.equal(res.totalPayout, 350);
  assert.equal(res.hits.length, 1);
  assert.equal(res.hits[0].lineId, 2);

  // With Frenzy 2x multiplier
  const frenzyRes = evaluateSlotGrid(jackpotGrid, 10, 2);
  assert.equal(frenzyRes.totalPayout, 700);
});

test('theoretical RTP reflects brutal alley odds and sums to 100% weight', () => {
  const report = computeSlotOddsReport();
  assert.equal(report.totalWeight, 100);
  assert.ok(
    report.theoreticalRtpPercent > 30 && report.theoreticalRtpPercent < 50,
    `Expected brutal alley casino RTP, got ${report.theoreticalRtpPercent.toFixed(2)}%`,
  );
  assert.ok(report.anyWinProbabilityPercent > 10 && report.anyWinProbabilityPercent < 50);
});

test('spinDumpsterSlots respects deterministic RNG', () => {
  const res = spinDumpsterSlots(25, 1, () => 0.999);
  // 0.999 picks the last symbol in weight order ('lucky_raccoon') on all 9 cells -> 5 paylines * 35x * 25
  assert.equal(res.isJackpot, true);
  assert.equal(res.hits.length, 5);
  assert.equal(res.totalPayout, 5 * 35 * 25);
});

test('slot machine odds are hot at low/starting caps and degrade as caps rise', () => {
  const lowCapReport = computeSlotOddsReport(50);
  const startCapReport = computeSlotOddsReport(500);
  const highCapReport = computeSlotOddsReport(9000);

  assert.ok(lowCapReport.theoreticalRtpPercent > 115, `Expected >115% low-cap RTP, got ${lowCapReport.theoreticalRtpPercent}`);
  assert.ok(startCapReport.theoreticalRtpPercent > 100 && startCapReport.theoreticalRtpPercent < lowCapReport.theoreticalRtpPercent);
  assert.ok(highCapReport.theoreticalRtpPercent >= 45 && highCapReport.theoreticalRtpPercent < 68, `Expected ~54% high-cap RTP, got ${highCapReport.theoreticalRtpPercent}`);

  const luckBoostReport = computeSlotOddsReport(500, 10);
  assert.ok(
    luckBoostReport.theoreticalRtpPercent > startCapReport.theoreticalRtpPercent * 4,
    `Expected massive 10x luck RTP boost, got ${luckBoostReport.theoreticalRtpPercent}% vs ${startCapReport.theoreticalRtpPercent}%`,
  );

  const cursedReport = computeSlotOddsReport(500, -100);
  assert.ok(
    cursedReport.theoreticalRtpPercent < 15,
    `Expected brutally low -100x cursed slot RTP (<15%), got ${cursedReport.theoreticalRtpPercent}%`,
  );
});
