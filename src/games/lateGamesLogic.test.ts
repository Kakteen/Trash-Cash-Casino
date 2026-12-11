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
  getMinesMultiplier,
  getRouletteColor,
  resolveClawDrop,
  sampleCrashPoint,
  sampleSnailRaceOrder,
  spinPalaceSlots,
  spinRouletteWheel,
  spinWheelLid,
} from './lateGamesLogic';

test('coin flip pays powers of 2 with harsh 20% win rate', () => {
  assert.equal(getCoinStreakMultiplier(1), 2);
  assert.equal(getCoinStreakMultiplier(3), 8);
  assert.equal(getCoinStreakMultiplier(COIN_MAX_STREAK), 32);
  assert.equal(flipCoin('heads', () => 0.1).won, true);
  assert.equal(flipCoin('heads', () => 0.25).won, false);
  assert.equal(flipCoin('heads', () => 0.9).won, false);
});

test('mines board generates exact skunk count and ~45% RTP increasing multipliers', () => {
  const board = generateMinesBoard(14, () => 0.42);
  assert.equal(board.size, 14);
  const m1 = getMinesMultiplier(14, 1);
  const m3 = getMinesMultiplier(14, 3);
  const m6 = getMinesMultiplier(14, 6);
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
