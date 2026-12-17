import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLAW_PRIZES,
  COIN_MAX_STREAK,
  DERBY_HORSES,
  KENO_DRAW_COUNT,
  KENO_PAYTABLES,
  KENO_POOL_SIZE,
  PLINKO_MULTIPLIERS,
  RAT_RACERS,
  ROULETTE_WHEEL_ORDER,
  SCRATCH_WIN_TIERS,
  SNAIL_RACERS,
  computeCoinPusherRtpPercent,
  computePalaceBaseRtpPercent,
  computePlinkoRtpPercent,
  computeScratchRtpPercent,
  computeSnailWinRtpPercent,
  computeWheelRtpPercent,
  createBlackjackDeck,
  createShuffledDeck,
  drawKenoNumbers,
  dropPlinkoBall,
  evaluateBlackjackHand,
  evaluateDerbyBet,
  evaluateFieldBet,
  evaluateKenoTicket,
  evaluateRatRaceBet,
  evaluateRouletteBet,
  evaluateSnailBet,
  evaluateVideoPokerHand,
  flipCoin,
  formatAceLowRank,
  generateMinesBoard,
  generateScratchTicket,
  getCoinStreakMultiplier,
  getCoinWinProbability,
  getCrashInstantDropProb,
  getEffectiveDerbyMultipliers,
  getEffectiveRatMultipliers,
  getHigherLowerStepMultiplier,
  getMinesCountForBet,
  getMinesMultiplier,
  getRouletteColor,
  getRouletteOddsSummary,
  isJacksOrBetterEnabled,
  playBaccaratHand,
  resolveBlackjackRound,
  resolveClawDrop,
  resolveHigherLowerStep,
  rollCrapsDice,
  rollSicBo,
  sampleCoinPusherDrop,
  sampleCrashPoint,
  sampleDerbyRaceOrder,
  sampleRatRaceOrder,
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

test("-100x Benny's Curse brutally nerfs odds across all late games", () => {
  assert.ok(getCoinWinProbability(500, -100) <= 0.05);
  assert.ok(computePlinkoRtpPercent(500, -100) < 25);
  assert.ok(computeWheelRtpPercent(500, -100) < 10);
  assert.ok(getCrashInstantDropProb(500, -100) >= 0.9);
  assert.equal(isJacksOrBetterEnabled(500, -100), false);
  assert.ok(computeSnailWinRtpPercent(500, -100) < 15);
  assert.ok(computePalaceBaseRtpPercent(500, -100) < 15);
  assert.ok(getRouletteOddsSummary(500, -100).rtpLabel.includes("-100x Benny's Curse"));
  assert.ok(computeScratchRtpPercent(500, -100) < 10);
  assert.ok(computeCoinPusherRtpPercent(500, -100) < 10);
  assert.ok(getEffectiveDerbyMultipliers(DERBY_HORSES[0], 500, -100).winMultiplier < DERBY_HORSES[0].winMultiplier);
  assert.ok(getEffectiveRatMultipliers(RAT_RACERS[0], 500, -100).winMultiplier < RAT_RACERS[0].winMultiplier);
  const cursedClaw = resolveClawDrop(50, () => 0.5, 500, -100);
  assert.ok(cursedClaw.grabChance < 0.01);
});

test('higher or lower handles full 1..13 deck, tie push, bust zeroing, and dynamic step odds', () => {
  assert.equal(formatAceLowRank(1), 'A');
  assert.equal(formatAceLowRank(13), 'K');
  // Higher from 10 (only J/Q/K = 3/12) pays much more than Higher from 4 (9/12)
  const risky = getHigherLowerStepMultiplier(10, 'higher', 500);
  const safe = getHigherLowerStepMultiplier(4, 'higher', 500);
  assert.ok(risky > safe * 2);

  // Equal rank = tie push preserving multiplier
  const tie = resolveHigherLowerStep({
    currentCard: { rank: 7, suit: 'spades' },
    guess: 'higher',
    currentMultiplier: 2.4,
    rng: () => 0.48, // floor(0.48*13)+1 = 7
  });
  assert.equal(tie.outcome, 'tie');
  assert.equal(tie.nextMultiplier, 2.4);

  // Wrong guess = bust with 0 multiplier
  const bust = resolveHigherLowerStep({
    currentCard: { rank: 7, suit: 'spades' },
    guess: 'higher',
    currentMultiplier: 3.0,
    rng: () => 0.1, // rank 2
  });
  assert.equal(bust.outcome, 'bust');
  assert.equal(bust.nextMultiplier, 0);
});

test('alley scratchers keeps balanced ~92% base RTP and valid 6-panel tickets', () => {
  const baseRtp = computeScratchRtpPercent();
  assert.ok(baseRtp > 88 && baseRtp < 96, `Expected ~92% scratch RTP, got ${baseRtp}`);
  assert.ok(computeScratchRtpPercent(50) > computeScratchRtpPercent(9000));
  assert.ok(computeScratchRtpPercent(500, 10) > computeScratchRtpPercent(500, 1) * 2);

  const winTicket = generateScratchTicket(() => 0.0);
  assert.equal(winTicket.panels.length, 6);
  assert.ok(winTicket.matchedTier !== null);
  assert.equal(winTicket.multiplier, SCRATCH_WIN_TIERS[0].multiplier);

  const loseTicket = generateScratchTicket(() => 0.99);
  assert.equal(loseTicket.panels.length, 6);
  assert.equal(loseTicket.matchedTier, null);
  assert.equal(loseTicket.multiplier, 0);
});

test('back-alley derby & sewer rat race have balanced ~92% base EV and evaluate Win/Place', () => {
  for (const h of DERBY_HORSES) {
    const ev = (h.weight / 100) * h.winMultiplier;
    assert.ok(ev > 0.88 && ev < 0.97, `Expected ~92% EV for ${h.name}, got ${ev}`);
  }
  for (const r of RAT_RACERS) {
    const ev = (r.weight / 100) * r.winMultiplier;
    assert.ok(ev > 0.88 && ev < 0.97, `Expected ~92% EV for ${r.name}, got ${ev}`);
  }

  const horseOrder = sampleDerbyRaceOrder(() => 0.25, 500);
  assert.equal(new Set(horseOrder).size, DERBY_HORSES.length);
  const horseWin = evaluateDerbyBet({
    horseId: horseOrder[0],
    betType: 'win',
    finishOrder: horseOrder,
    wager: 20,
    bankrollCaps: 500,
  });
  assert.equal(horseWin.won, true);
  assert.ok(horseWin.payout > 20);
  assert.ok(
    getEffectiveDerbyMultipliers(DERBY_HORSES[0], 50).winMultiplier >=
      getEffectiveDerbyMultipliers(DERBY_HORSES[0], 9000).winMultiplier,
  );

  const ratOrder = sampleRatRaceOrder(() => 0.25, 500);
  assert.equal(new Set(ratOrder).size, RAT_RACERS.length);
  const ratPlace = evaluateRatRaceBet({
    ratId: ratOrder[1],
    betType: 'place',
    finishOrder: ratOrder,
    wager: 20,
    frenzyMultiplier: 2,
    bankrollCaps: 500,
  });
  assert.equal(ratPlace.won, true);
  assert.ok(ratPlace.payout >= 40);
  assert.ok(
    getEffectiveRatMultipliers(RAT_RACERS[0], 50).winMultiplier >=
      getEffectiveRatMultipliers(RAT_RACERS[0], 9000).winMultiplier,
  );
});

test('raccoon blackjack evaluates soft aces, natural blackjack ties, and 3:2 payouts', () => {
  const deck = createBlackjackDeck(() => 0.42);
  assert.equal(deck.length, 52);

  const soft18 = evaluateBlackjackHand([
    { rank: 1, suit: 'spades' },
    { rank: 7, suit: 'hearts' },
  ]);
  assert.equal(soft18.total, 18);
  assert.equal(soft18.soft, true);

  const naturalPush = resolveBlackjackRound({
    playerHand: [
      { rank: 1, suit: 'spades' },
      { rank: 13, suit: 'spades' },
    ],
    dealerHand: [
      { rank: 1, suit: 'hearts' },
      { rank: 12, suit: 'hearts' },
    ],
    wager: 50,
  });
  assert.equal(naturalPush.outcome, 'push');
  assert.equal(naturalPush.payout, 50);

  const naturalWin = resolveBlackjackRound({
    playerHand: [
      { rank: 1, suit: 'spades' },
      { rank: 13, suit: 'spades' },
    ],
    dealerHand: [
      { rank: 10, suit: 'hearts' },
      { rank: 9, suit: 'hearts' },
    ],
    wager: 50,
  });
  assert.equal(naturalWin.outcome, 'blackjack');
  assert.equal(naturalWin.payout, 125);
});

test('craps, keno, baccarat, sic bo, and coin pusher enforce balanced math and rules', () => {
  const rolled = rollCrapsDice(() => 0.5);
  assert.ok(rolled.d1 >= 1 && rolled.d1 <= 6 && rolled.d2 >= 1 && rolled.d2 <= 6);
  assert.equal(evaluateFieldBet(2).multiplier, 3);
  assert.equal(evaluateFieldBet(12).multiplier, 3.5);
  assert.equal(evaluateFieldBet(7).won, false);

  const drawn = drawKenoNumbers([1, 2, 3, 4, 5], () => 0.35);
  assert.equal(drawn.length, KENO_DRAW_COUNT);
  assert.equal(new Set(drawn).size, KENO_DRAW_COUNT);
  assert.ok(drawn.every((n) => n >= 1 && n <= KENO_POOL_SIZE));
  const kenoRes = evaluateKenoTicket({
    selectedNumbers: [1, 2, 3, 4, 5],
    drawnNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    wager: 10,
  });
  assert.equal(kenoRes.multiplier, KENO_PAYTABLES[5][5]);
  assert.equal(kenoRes.payout, 500);

  const bacc = playBaccaratHand('player', () => 0.41);
  assert.ok(bacc.playerCards.length >= 2 && bacc.playerCards.length <= 3);
  assert.ok(bacc.bankerCards.length >= 2 && bacc.bankerCards.length <= 3);
  if (bacc.winner === 'tie') assert.equal(bacc.multiplier, 1);

  const sbTriple = rollSicBo('any-triple', () => 0.0);
  assert.equal(sbTriple.isTriple, true);
  assert.equal(sbTriple.won, true);
  assert.equal(sbTriple.multiplier, 32);

  const sbEvenLossOnTriple = rollSicBo('small', () => 0.0);
  assert.equal(sbEvenLossOnTriple.isTriple, true);
  assert.equal(sbEvenLossOnTriple.won, false);

  const pusherBaseRtp = computeCoinPusherRtpPercent();
  assert.ok(pusherBaseRtp > 88 && pusherBaseRtp < 96, `Expected ~92% pusher RTP, got ${pusherBaseRtp}`);
  assert.ok(computeCoinPusherRtpPercent(500, 10) > computeCoinPusherRtpPercent(500, 1));
  const megaDrop = sampleCoinPusherDrop('center', () => 0.0);
  assert.equal(megaDrop.tier, 'mega');
  assert.equal(megaDrop.multiplier, 5);
});

