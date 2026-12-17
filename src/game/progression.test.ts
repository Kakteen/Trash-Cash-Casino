import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BENNY_CURSE_MULTIPLIER,
  CASINO_TIERS,
  FRENZY_DURATION_MS,
  GAME_CATALOG,
  MAX_BAILOUTS_BEFORE_WIPE,
  RACCOON_LUCK_DURATION_MS,
  RACCOON_LUCK_MULTIPLIER,
  STARTING_CAPS,
  ZERO_CAP_BAILOUT,
  claimDailyBonus,
  computeAllInBet,
  computeBetPercent,
  computePercentBet,
  createDefaultState,
  getActiveLuckMultiplier,
  getActiveMultiplier,
  getCapLuckProfile,
  getCasinoTierForLevel,
  isAllInWager,
  isBennyCursed,
  isRaccoonLuckActive,
  recordRoundOutcome,
  sanitizeLoadedState,
  xpRequiredForLevel,
} from './progression';

test('catalog defines at least 20 casino games with valid unlock levels and 21 playable games', () => {
  assert.ok(GAME_CATALOG.length >= 20);
  const implemented = GAME_CATALOG.filter((g) => g.implemented);
  assert.equal(implemented.length, 21);
  const dumpsterSlot = GAME_CATALOG.find((g) => g.id === 'slot-dumpster');
  assert.ok(dumpsterSlot);
  assert.equal(dumpsterSlot.unlockLevel, 1);
  const palaceSlot = GAME_CATALOG.find((g) => g.id === 'slot-palace');
  assert.ok(palaceSlot);
  assert.equal(palaceSlot.implemented, true);
  assert.equal(palaceSlot.unlockLevel, 10);
});

test('progression levels up and upgrades casino tiers', () => {
  assert.equal(getCasinoTierForLevel(1).id, 'dumpster');
  assert.equal(getCasinoTierForLevel(3).id, 'shack');
  assert.equal(getCasinoTierForLevel(6).id, 'speakeasy');
  assert.equal(getCasinoTierForLevel(10).id, 'palace');
  assert.equal(CASINO_TIERS.length, 4);

  let state = createDefaultState();
  assert.equal(state.caps, STARTING_CAPS);

  // A single big wager should NOT skip straight to Level 2
  const xpNeeded = xpRequiredForLevel(1);
  assert.ok(xpNeeded >= 400);
  const singleRes = recordRoundOutcome(state, {
    wager: 500,
    payout: 0,
    nowMs: 1000,
  });
  state = singleRes.nextState;
  assert.equal(singleRes.leveledUp, false);
  assert.equal(state.level, 1);

  // Sustained play over many rounds reaches Level 2 and later Level 3 (Tin Can Shack)
  let rounds = 0;
  while (state.level < 3 && rounds < 250) {
    state.caps = 500;
    const step = recordRoundOutcome(state, {
      wager: 100,
      payout: rounds % 3 === 0 ? 150 : 0,
      nowMs: 2000 + rounds * 1000,
    });
    state = step.nextState;
    rounds += 1;
  }
  assert.ok(rounds >= 50, `Expected slow leveling (>= 50 rounds to Lv.3), reached in ${rounds}`);
  assert.ok(state.level >= 3);
});

test('zero caps triggers free restart bailout and unlocks achievement', () => {
  const state = createDefaultState();
  state.caps = 0;
  const res = recordRoundOutcome(state, {
    wager: 50,
    payout: 0,
    nowMs: 2000,
  });
  assert.equal(res.bailoutTriggered, true);
  assert.equal(ZERO_CAP_BAILOUT, 5);
  assert.equal(res.nextState.caps, ZERO_CAP_BAILOUT);
  assert.ok(res.nextState.unlockedAchievements.includes('bailout-survivor'));
});

test('frenzy meter fills to 100 and activates 20 second 2x multiplier', () => {
  let state = createDefaultState();
  state.frenzyMeter = 92;
  const now = 10_000;
  const res = recordRoundOutcome(state, {
    wager: 25,
    payout: 50,
    nowMs: now,
  });
  assert.equal(res.frenzyJustTriggered, true);
  assert.equal(res.nextState.frenzyMeter, 100);
  assert.equal(res.nextState.frenzyEndsAt, now + FRENZY_DURATION_MS);
  assert.equal(getActiveMultiplier(res.nextState, now + 5_000), 2);
  assert.equal(getActiveMultiplier(res.nextState, now + FRENZY_DURATION_MS + 1), 1);
});

test('daily bonus awards caps once per 24h cooldown', () => {
  const state = createDefaultState();
  const first = claimDailyBonus(state, 50_000);
  assert.equal(first.claimed, true);
  assert.ok(first.amount >= 150);

  const second = claimDailyBonus(first.nextState, 50_000 + 60_000);
  assert.equal(second.claimed, false);
});

test('sanitizeLoadedState safely handles corrupt data and 0 caps', () => {
  const clean = sanitizeLoadedState({ caps: 0, level: 'bad', stats: null });
  assert.equal(clean.caps, ZERO_CAP_BAILOUT);
  assert.equal(clean.level, 1);
});

test('all-in and percentage bet helpers compute valid wagers cleanly', () => {
  assert.equal(computeAllInBet(537), 537);
  assert.equal(computeAllInBet(0), 0);
  assert.equal(computeAllInBet(-12), 0);
  assert.equal(isAllInWager(537, 537), true);
  assert.equal(isAllInWager(100, 537), false);
  assert.equal(isAllInWager(0, 0), false);

  assert.equal(computePercentBet(10, 500), 50);
  assert.equal(computePercentBet(25, 500), 125);
  assert.equal(computePercentBet(50, 500), 250);
  assert.equal(computePercentBet(100, 500), 500);
  assert.equal(computePercentBet(5, 5), 1);
  assert.equal(computePercentBet(50, 0), 0);

  assert.equal(computeBetPercent(125, 500), 25);
  assert.equal(computeBetPercent(500, 500), 100);
  assert.equal(computeBetPercent(1, 500), 1);
  assert.equal(computeBetPercent(10, 0), 0);
});

test('cap luck profile gives hot odds at low/starting caps and worsens as caps grow', () => {
  const broke = getCapLuckProfile(5);
  const start = getCapLuckProfile(500);
  const mid = getCapLuckProfile(2000);
  const rich = getCapLuckProfile(9000);

  assert.equal(broke.tierLabel, 'Hot Hand');
  assert.equal(start.tierLabel, 'Hot Hand');
  assert.ok(broke.rtpTarget >= 1.25);
  assert.ok(start.rtpTarget >= 1.1 && start.rtpTarget < broke.rtpTarget);
  assert.ok(mid.rtpTarget < start.rtpTarget);
  assert.ok(rich.rtpTarget <= 0.6);
  assert.equal(rich.tierLabel, "Benny's Tax");

  const boostedStart = getCapLuckProfile(500, RACCOON_LUCK_MULTIPLIER);
  assert.equal(boostedStart.tierLabel, '10x Raccoon Luck');
  assert.equal(boostedStart.heat, 0);
  assert.ok(boostedStart.rtpTarget > start.rtpTarget * 9.9);

  const state = createDefaultState();
  const now = 20_000;
  assert.equal(isRaccoonLuckActive(state, now), false);
  assert.equal(getActiveLuckMultiplier(state, now), 1);

  const boostedState = { ...state, luckBoostEndsAt: now + RACCOON_LUCK_DURATION_MS };
  assert.equal(isRaccoonLuckActive(boostedState, now + 1000), true);
  assert.equal(getActiveLuckMultiplier(boostedState, now + 1000), RACCOON_LUCK_MULTIPLIER);
  assert.equal(getActiveLuckMultiplier(boostedState, now + RACCOON_LUCK_DURATION_MS + 1), 1);
});

test('hitting zero caps too many times wipes entire progress back to level 1', () => {
  assert.equal(MAX_BAILOUTS_BEFORE_WIPE, 5);

  let state = createDefaultState();
  state.level = 6;
  state.xp = 320;
  state.unlockedAchievements = ['first-spin', 'level-6'];
  state.audio = { muted: true, volume: 0.25 };
  state.activeScreen = 'coin-flip';

  // Busts #1..#4 -> +5 Caps bailout each
  for (let b = 1; b <= MAX_BAILOUTS_BEFORE_WIPE - 1; b++) {
    state = { ...state, caps: 0 };
    const bust = recordRoundOutcome(state, { wager: b === 1 ? 100 : 5, payout: 0, nowMs: b * 1000 });
    assert.equal(bust.bailoutTriggered, true);
    assert.equal(bust.progressWiped, false);
    assert.equal(bust.nextState.caps, ZERO_CAP_BAILOUT);
    assert.equal(bust.nextState.stats.bailoutsClaimed, b);
    assert.equal(bust.nextState.level, 6);
    state = bust.nextState;
  }

  // Final bust (#5) -> TOTAL PROGRESS WIPE!
  state = { ...state, caps: 0 };
  const finalBust = recordRoundOutcome(state, { wager: 5, payout: 0, nowMs: 9000 });
  assert.equal(finalBust.progressWiped, true);
  assert.equal(finalBust.bailoutTriggered, false);
  assert.equal(finalBust.nextState.level, 1);
  assert.equal(finalBust.nextState.xp, 0);
  assert.equal(finalBust.nextState.caps, STARTING_CAPS);
  assert.equal(finalBust.nextState.unlockedAchievements.length, 0);
  assert.equal(finalBust.nextState.stats.totalBets, 0);
  assert.equal(finalBust.nextState.stats.bailoutsClaimed, 0);
  // Audio prefs preserved and returned to lobby
  assert.equal(finalBust.nextState.audio.muted, true);
  assert.equal(finalBust.nextState.audio.volume, 0.25);
  assert.equal(finalBust.nextState.activeScreen, 'lobby');
});

test("Benny's Curse (-100x Bad Luck) overrides profile, persists across reload, and suppresses 10x luck", () => {
  const cursedProfile = getCapLuckProfile(500, BENNY_CURSE_MULTIPLIER);
  assert.equal(cursedProfile.tierLabel, "-100x Benny's Curse");
  assert.equal(cursedProfile.tone, 'rose');
  assert.equal(cursedProfile.heat, 1);
  assert.ok(cursedProfile.rtpTarget <= 0.02);

  const state = createDefaultState();
  const now = 50_000;
  const cursedState = {
    ...state,
    luckBoostEndsAt: now + RACCOON_LUCK_DURATION_MS,
    luckMultiplierOverride: BENNY_CURSE_MULTIPLIER,
  };
  assert.equal(isBennyCursed(cursedState), true);
  assert.equal(isRaccoonLuckActive(cursedState, now + 1000), false);
  assert.equal(getActiveLuckMultiplier(cursedState, now + 1000), BENNY_CURSE_MULTIPLIER);

  const reloaded = sanitizeLoadedState(cursedState);
  assert.equal(reloaded.luckMultiplierOverride, BENNY_CURSE_MULTIPLIER);
  assert.equal(isBennyCursed(reloaded), true);
});
