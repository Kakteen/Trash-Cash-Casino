import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CASINO_TIERS,
  FRENZY_DURATION_MS,
  GAME_CATALOG,
  STARTING_CAPS,
  ZERO_CAP_BAILOUT,
  claimDailyBonus,
  computeAllInBet,
  createDefaultState,
  getActiveMultiplier,
  getCasinoTierForLevel,
  isAllInWager,
  recordRoundOutcome,
  sanitizeLoadedState,
  xpRequiredForLevel,
} from './progression';

test('catalog defines at least 20 casino games with valid unlock levels and 11 playable games', () => {
  assert.ok(GAME_CATALOG.length >= 20);
  const implemented = GAME_CATALOG.filter((g) => g.implemented);
  assert.equal(implemented.length, 11);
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

  // Simulate enough wagers to level up past level 1
  const xpNeeded = xpRequiredForLevel(1);
  assert.ok(xpNeeded > 0);
  const res = recordRoundOutcome(state, {
    wager: 300,
    payout: 0,
    nowMs: 1000,
  });
  state = res.nextState;
  assert.equal(res.leveledUp, true);
  assert.ok(state.level >= 2);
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
  assert.equal(res.nextState.caps, ZERO_CAP_BAILOUT + 50 + 50); // bailout + first-spin + bailout-survivor achievement rewards
  assert.ok(res.nextState.unlockedAchievements.includes('bailout-survivor'));
});

test('frenzy meter fills to 100 and activates 20 second 2x multiplier', () => {
  let state = createDefaultState();
  state.frenzyMeter = 90;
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

test('all-in helpers compute full stack bet cleanly for any cap count', () => {
  assert.equal(computeAllInBet(537), 537);
  assert.equal(computeAllInBet(0), 0);
  assert.equal(computeAllInBet(-12), 0);
  assert.equal(isAllInWager(537, 537), true);
  assert.equal(isAllInWager(100, 537), false);
  assert.equal(isAllInWager(0, 0), false);
});
