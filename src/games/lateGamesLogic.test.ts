import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLAW_PRIZES,
  COIN_MAX_STREAK,
  PLINKO_MULTIPLIERS,
  ROULETTE_WHEEL_ORDER,
  SNAIL_RACERS,
  computePalaceBaseRtpPercent,
  computePlinkoRtpPercent,
  computeSnailWinRtpPercent,
  computeWheelRtpPercent,
  createShuffledDeck,
  dropPlinkoBall,
  evaluateRouletteBet,
  evaluateSnailBet,
  evaluateVideoPokerHand,
  flipCoin,
  generateMinesBoard,
  getCoinStreakMultiplier,
  getCoinWinProbability,
  getCrashInstantDropProb,
  getMinesCountForBet,
  getMinesMultiplier,
  getRouletteColor,
  getRouletteOddsSummary,
  isJacksOrBetterEnabled,
  resolveClawDrop,
  sampleCrashPoint,
  sampleSnailRaceOrder,
  spinPalaceSlots,
  spinRouletteWheel,
  spinWheelLid,
} from './lateGamesLogic';

test('coin flip pays powers of 2 with realistic ~48% baseline win rate', () => {
  assert.equal(getCoinStreakMultiplier(1), 2);
  assert.equal(getCoinStreakMultiplier(3), 8);
  assert.equal(getCoinStreakMultiplier(COIN_MAX_STREAK), 32);
  assert.equal(flipCoin('heads', () => 0.1).won, true);
  assert.equal(flipCoin('heads', () => 0.45).won, true);
  assert.equal(flipCoin('heads', () => 0.55).won, false);
  assert.equal(flipCoin('heads', () => 0.9).won, false);
});

test('mines board generates exact skunk count, auto-scales by bet, and increases multipliers', () => {
  assert.equal(getMinesCountForBet(5), 2);
  assert.equal(getMinesCountForBet(10), 3);
  assert.equal(getMinesCountForBet(25), 5);
  assert.equal(getMinesCountForBet(50), 7);
  assert.equal(getMinesCountForBet(100), 10);
  assert.equal(getMinesCountForBet(250), 12);
  assert.equal(getMinesCountForBet(500), 12);

  const board = generateMinesBoard(12, () => 0.42);
  assert.equal(board.size, 12);
  const m1 = getMinesMultiplier(12, 1, 500);
  const m3 = getMinesMultiplier(12, 3, 500);
  const m6 = getMinesMultiplier(12, 6, 500);
  assert.ok(m1 >= 1.01 && m3 > m1 && m6 > m3);
});

test('plinko has brutal ~38-40% alley RTP and maps 8 bounces to 9 valid buckets', () => {
  const rtp = computePlinkoRtpPercent();
  assert.ok(rtp > 30 && rtp < 50, `Expected brutal alley RTP, got ${rtp}`);
  const leftDrop = dropPlinkoBall(() => 0.1);
  assert.equal(leftDrop.bucketIndex, 0);
  assert.equal(leftDrop.multiplier, PLINKO_MULTIPLIERS[0]);
  const rightDrop = dropPlinkoBall(() => 0.9);
  assert.equal(rightDrop.bucketIndex, 8);
});

test('trash lid wheel has brutal ~41.7% alley RTP and picks valid wedges', () => {
  const rtp = computeWheelRtpPercent();
  assert.ok(rtp > 30 && rtp < 50, `Expected brutal wheel RTP, got ${rtp}`);
  const spin = spinWheelLid(() => 0.0);
  assert.equal(spin.wedgeIndex, 0);
  assert.equal(spin.wedge.multiplier, 3);
});

test('pigeon crash handles 62% instant drop (<0.62) and 38% tail scaling', () => {
  assert.equal(sampleCrashPoint(() => 0.01), 1.0);
  assert.equal(sampleCrashPoint(() => 0.55), 1.0);
  const high = sampleCrashPoint(() => 0.9);
  assert.ok(high >= 3.5 && high <= 100);
});

test('video poker accurately evaluates cutthroat Two Pair+ paytable', () => {
  assert.equal(createShuffledDeck(() => 0.5).length, 52);

  assert.equal(
    evaluateVideoPokerHand([
      { rank: 10, suit: 'spades' },
      { rank: 11, suit: 'spades' },
      { rank: 12, suit: 'spades' },
      { rank: 13, suit: 'spades' },
      { rank: 14, suit: 'spades' },
    ]).multiplier,
    80,
  );

  assert.equal(
    evaluateVideoPokerHand([
      { rank: 9, suit: 'hearts' },
      { rank: 9, suit: 'spades' },
      { rank: 9, suit: 'clubs' },
      { rank: 4, suit: 'diamonds' },
      { rank: 4, suit: 'hearts' },
    ]).multiplier,
    5,
  );

  assert.equal(
    evaluateVideoPokerHand([
      { rank: 11, suit: 'hearts' },
      { rank: 11, suit: 'clubs' },
      { rank: 3, suit: 'spades' },
      { rank: 7, suit: 'diamonds' },
      { rank: 9, suit: 'hearts' },
    ]).multiplier,
    0,
  );

  assert.equal(
    evaluateVideoPokerHand([
      { rank: 8, suit: 'hearts' },
      { rank: 8, suit: 'clubs' },
      { rank: 3, suit: 'spades' },
      { rank: 3, suit: 'diamonds' },
      { rank: 9, suit: 'hearts' },
    ]).multiplier,
    1,
  );
});

test('snail race computes ~40% alley win RTP and evaluates win/place bets', () => {
  const rtp = computeSnailWinRtpPercent();
  assert.ok(rtp > 30 && rtp < 50, `Expected brutal snail RTP, got ${rtp}`);
  const order = sampleSnailRaceOrder(() => 0.2);
  assert.equal(order.length, SNAIL_RACERS.length);
  assert.equal(new Set(order).size, SNAIL_RACERS.length);

  const winRes = evaluateSnailBet({
    snailId: order[0],
    betType: 'win',
    finishOrder: order,
    wager: 10,
  });
  assert.equal(winRes.won, true);
  assert.ok(winRes.payout >= 13);

  const placeRes = evaluateSnailBet({
    snailId: order[1],
    betType: 'place',
    finishOrder: order,
    wager: 10,
    frenzyMultiplier: 2,
  });
  assert.equal(placeRes.won, true);
  assert.ok(placeRes.payout >= 12);
});

test('hubcap roulette selects every pocket evenly and pays 2x/3x/36x on hits', () => {
  assert.equal(ROULETTE_WHEEL_ORDER.length, 37);
  assert.equal(getRouletteColor(0), 'green');
  assert.equal(getRouletteColor(7), 'red');
  assert.equal(getRouletteColor(2), 'black');

  for (let pocketIndex = 0; pocketIndex < ROULETTE_WHEEL_ORDER.length; pocketIndex++) {
    const result = spinRouletteWheel(() => (pocketIndex + 0.5) / ROULETTE_WHEEL_ORDER.length);
    assert.equal(result.pocketIndex, pocketIndex);
    assert.equal(result.number, ROULETTE_WHEEL_ORDER[pocketIndex]);
  }
  assert.equal(spinRouletteWheel(() => 0).number, 0);
  assert.equal(spinRouletteWheel(() => 1).number, ROULETTE_WHEEL_ORDER[36]);
  assert.equal(evaluateRouletteBet('red', 0, 10).won, false);
  assert.equal(evaluateRouletteBet('lucky21', 21, 10).payout, 360);
  assert.equal(evaluateRouletteBet('red', 7, 10, 2).payout, 40);
});

test('golden palace slots keeps ~38% base RTP and triggers progressive jackpot', () => {
  const baseRtp = computePalaceBaseRtpPercent();
  assert.ok(baseRtp > 30 && baseRtp < 48, `Expected brutal Base RTP, got ${baseRtp}`);

  // RNG 0.99 selects palace_raccoon (last weight bucket) on all 9 cells
  const res = spinPalaceSlots({
    wager: 25,
    progressiveJackpot: 4200,
    frenzyMultiplier: 1,
    rng: () => 0.99,
  });
  assert.equal(res.progressiveWon, true);
  assert.ok(res.totalPayout >= 4200);
});

test('dumpster claw checks proximity and awards low-grip prize multiplier on grab', () => {
  const missFar = resolveClawDrop(2, () => 0.0);
  assert.equal(missFar.caught, false);

  const idol = CLAW_PRIZES.find((p) => p.id === 'idol')!;
  const slipIdol = resolveClawDrop(idol.xPct, () => 0.05);
  assert.equal(slipIdol.caught, false);

  const hitCenter = resolveClawDrop(idol.xPct, () => 0.01);
  assert.equal(hitCenter.caught, true);
  assert.equal(hitCenter.multiplier, idol.multiplier);
});

test('all late games offer realistic coin odds and better odds at low caps', () => {
  // Coin flip (realistic ~47%–53%)
  const lowCoin = getCoinWinProbability(50);
  const highCoin = getCoinWinProbability(9000);
  assert.ok(lowCoin >= 0.52 && lowCoin <= 0.55, `Expected ~53% low-cap coin prob, got ${lowCoin}`);
  assert.ok(highCoin >= 0.46 && highCoin <= 0.49, `Expected ~47% high-cap coin prob, got ${highCoin}`);
  assert.ok(lowCoin > highCoin);

  // Mines
  assert.ok(getMinesMultiplier(5, 2, 50) > getMinesMultiplier(5, 2, 9000));

  // Plinko
  assert.ok(computePlinkoRtpPercent(50) > 120);
  assert.ok(computePlinkoRtpPercent(9000) < 62);

  // Wheel
  assert.ok(computeWheelRtpPercent(50) > 105);
  assert.ok(computeWheelRtpPercent(9000) < 62);

  // Crash
  assert.ok(getCrashInstantDropProb(50) < 0.1);
  assert.ok(getCrashInstantDropProb(9000) > 0.4);

  // Video Poker
  assert.equal(isJacksOrBetterEnabled(50), true);
  assert.equal(isJacksOrBetterEnabled(9000), false);

  // Snail Race
  assert.ok(computeSnailWinRtpPercent(50) > 120);
  assert.ok(computeSnailWinRtpPercent(9000) < 68);

  // Roulette
  assert.ok(getRouletteOddsSummary(50).rtpLabel.includes('130.0%'));
  assert.ok(getRouletteOddsSummary(9000).rtpLabel.includes('55.0%'));

  // Golden Palace Slots
  assert.ok(computePalaceBaseRtpPercent(50) > 115);
  assert.ok(computePalaceBaseRtpPercent(9000) < 70);

  // Claw Machine
  const lowClaw = resolveClawDrop(50, () => 0.5, 50);
  const highClaw = resolveClawDrop(50, () => 0.5, 9000);
  assert.ok(lowClaw.grabChance > highClaw.grabChance * 2);
});

test('10x Raccoon Luck boosts odds across coin flip and late games', () => {
  assert.ok(getCoinWinProbability(500, 10) >= 0.94);
  assert.ok(getMinesMultiplier(5, 2, 500, 10) > getMinesMultiplier(5, 2, 500, 1) * 5);
  assert.ok(computePlinkoRtpPercent(500, 10) > computePlinkoRtpPercent(500, 1) * 2);
  assert.ok(computeWheelRtpPercent(500, 10) > computeWheelRtpPercent(500, 1) * 2);
  assert.ok(getCrashInstantDropProb(500, 10) < getCrashInstantDropProb(500, 1));
  assert.ok(computeSnailWinRtpPercent(500, 10) > computeSnailWinRtpPercent(500, 1) * 2);
  assert.ok(computePalaceBaseRtpPercent(500, 10) > computePalaceBaseRtpPercent(500, 1) * 3);
  assert.ok(getRouletteOddsSummary(500, 10).rtpLabel.includes('10x Raccoon Luck'));
  const normalClaw = resolveClawDrop(50, () => 0.5, 500, 1);
  const luckyClaw = resolveClawDrop(50, () => 0.5, 500, 10);
  assert.ok(luckyClaw.grabChance > normalClaw.grabChance * 5);
});
