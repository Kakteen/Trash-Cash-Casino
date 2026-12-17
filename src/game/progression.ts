import type {
  AchievementDefinition,
  CasinoTier,
  GameDefinition,
  PlayerProgressState,
} from './types';

export const STARTING_CAPS = 500;
export const ZERO_CAP_BAILOUT = 5;
export const MAX_BAILOUTS_BEFORE_WIPE = 5;
export const PROGRESSIVE_BASE_JACKPOT = 2500;
export const FRENZY_DURATION_MS = 20_000;
export const FRENZY_MULTIPLIER = 2;
export const RACCOON_LUCK_TAP_TARGET = 20;
export const RACCOON_LUCK_TAP_WINDOW_MS = 1500;
export const RACCOON_LUCK_MULTIPLIER = 10;
export const RACCOON_LUCK_DURATION_MS = 90_000;
export const BENNY_CURSE_MULTIPLIER = -100;
export const BENNY_CURSE_LIFT_COST = 200;
export const DAILY_BONUS_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface CapLuckProfile {
  caps: number;
  /** Target payout multiplier relative to 1.00 fair game (~1.30 when low -> ~0.55 when rich, scaled by luckMultiplier) */
  rtpTarget: number;
  /** 0 = maximum player-friendly heat (low caps), 1 = maximum house squeeze (8000+ caps) */
  heat: number;
  tierLabel:
    | 'Hot Hand'
    | 'Warm Streak'
    | 'House Edge'
    | "Benny's Tax"
    | '10x Raccoon Luck'
    | "-100x Benny's Curse";
  tone: 'emerald' | 'amber' | 'orange' | 'rose';
}

export function getCapLuckProfile(caps: number, luckMultiplier = 1): CapLuckProfile {
  const safeCaps = Math.max(0, Number.isFinite(caps) ? caps : 0);
  const safeLuck =
    Number.isFinite(luckMultiplier) && (luckMultiplier > 1 || luckMultiplier < 0)
      ? luckMultiplier
      : 1;

  let baseRtpTarget: number;
  if (safeCaps <= 200) {
    baseRtpTarget = 1.3;
  } else if (safeCaps <= 750) {
    const t = (safeCaps - 200) / 550;
    baseRtpTarget = 1.3 + (1.12 - 1.3) * t;
  } else if (safeCaps <= 2000) {
    const t = (safeCaps - 750) / 1250;
    baseRtpTarget = 1.12 + (0.9 - 1.12) * t;
  } else if (safeCaps <= 5000) {
    const t = (safeCaps - 2000) / 3000;
    baseRtpTarget = 0.9 + (0.72 - 0.9) * t;
  } else if (safeCaps <= 8000) {
    const t = (safeCaps - 5000) / 3000;
    baseRtpTarget = 0.72 + (0.55 - 0.72) * t;
  } else {
    baseRtpTarget = 0.55;
  }

  if (safeLuck < 0) {
    return {
      caps: Math.round(safeCaps),
      rtpTarget: Math.max(
        0.005,
        Math.round((baseRtpTarget / Math.abs(safeLuck)) * 10000) / 10000,
      ),
      heat: 1,
      tierLabel: "-100x Benny's Curse",
      tone: 'rose',
    };
  }

  if (safeLuck > 1) {
    return {
      caps: Math.round(safeCaps),
      rtpTarget: Math.round(baseRtpTarget * safeLuck * 1000) / 1000,
      heat: 0,
      tierLabel: '10x Raccoon Luck',
      tone: 'emerald',
    };
  }

  const heat = Math.max(0, Math.min(1, (1.3 - baseRtpTarget) / (1.3 - 0.55)));

  let tierLabel: CapLuckProfile['tierLabel'];
  let tone: CapLuckProfile['tone'];
  if (baseRtpTarget >= 1.05) {
    tierLabel = 'Hot Hand';
    tone = 'emerald';
  } else if (baseRtpTarget >= 0.85) {
    tierLabel = 'Warm Streak';
    tone = 'amber';
  } else if (baseRtpTarget >= 0.65) {
    tierLabel = 'House Edge';
    tone = 'orange';
  } else {
    tierLabel = "Benny's Tax";
    tone = 'rose';
  }

  return {
    caps: Math.round(safeCaps),
    rtpTarget: Math.round(baseRtpTarget * 1000) / 1000,
    heat: Math.round(heat * 1000) / 1000,
    tierLabel,
    tone,
  };
}

export const CASINO_TIERS: readonly CasinoTier[] = [
  {
    id: 'dumpster',
    name: 'Dumpster Alley',
    minLevel: 1,
    subtitle: 'Cardboard tables behind Benny’s Bodega',
    accentColor: '#4ADE80',
  },
  {
    id: 'shack',
    name: 'Tin Can Shack',
    minLevel: 3,
    subtitle: 'Corrugated awning & string-lit milk crates',
    accentColor: '#F59E0B',
  },
  {
    id: 'speakeasy',
    name: 'Neon Speakeasy',
    minLevel: 6,
    subtitle: 'Velvet ropes & humming alley neon',
    accentColor: '#EC4899',
  },
  {
    id: 'palace',
    name: 'Golden Trash Palace',
    minLevel: 10,
    subtitle: 'Gilded trash throne & bottle-cap chandeliers',
    accentColor: '#FACC15',
  },
];

export const GAME_CATALOG: readonly GameDefinition[] = [
  {
    id: 'slot-dumpster',
    number: 11,
    title: 'Dumpster Jackpot',
    category: 'machines',
    unlockLevel: 1,
    tagline: '3-reel alley slots with 5 paylines & lucky trash symbols',
    implemented: true,
    iconKey: 'slots',
  },
  {
    id: 'coin-flip',
    number: 20,
    title: 'Double or Nothing',
    category: 'risk',
    unlockLevel: 2,
    tagline: 'Flip a bent bottle cap for instant 2x–16x win streaks',
    implemented: true,
    iconKey: 'coin',
  },
  {
    id: 'mines',
    number: 18,
    title: 'Trash Bag Mines',
    category: 'risk',
    unlockLevel: 3,
    tagline: 'Open trash bags for golden caps, dodge the stinky skunks',
    implemented: true,
    iconKey: 'mines',
  },
  {
    id: 'plinko',
    number: 12,
    title: 'Cap Plinko',
    category: 'machines',
    unlockLevel: 4,
    tagline: 'Drop bottle caps down rusty nails for big multipliers',
    implemented: true,
    iconKey: 'plinko',
  },
  {
    id: 'wheel-fortune',
    number: 13,
    title: 'Trash Lid Wheel',
    category: 'machines',
    unlockLevel: 5,
    tagline: 'Spin the painted garbage-can lid packed with wild wedges',
    implemented: true,
    iconKey: 'wheel',
  },
  {
    id: 'crash',
    number: 17,
    title: 'Pigeon Crash',
    category: 'risk',
    unlockLevel: 6,
    tagline: 'Cash out before the alley pigeon drops its bagel',
    implemented: true,
    iconKey: 'pigeon',
  },
  {
    id: 'video-poker',
    number: 5,
    title: 'Alley Video Poker',
    category: 'cards',
    unlockLevel: 7,
    tagline: 'Hold & draw 5 cards — Two Pair to Royal Flush pays',
    implemented: true,
    iconKey: 'poker',
  },
  {
    id: 'snail-race',
    number: 3,
    title: 'Midnight Snail Race',
    category: 'races',
    unlockLevel: 8,
    tagline: 'Slow, dramatic neon snails with huge underdog payouts',
    implemented: true,
    iconKey: 'snail',
  },
  {
    id: 'roulette',
    number: 8,
    title: 'Hubcap Roulette',
    category: 'table',
    unlockLevel: 9,
    tagline: 'Spin the chrome hubcap wheel for fair 2x–36x roulette bets',
    implemented: true,
    iconKey: 'roulette',
  },
  {
    id: 'slot-palace',
    number: 21,
    title: 'Golden Palace Progressive',
    category: 'machines',
    unlockLevel: 10,
    tagline: 'Late-game gilded high-roller slots with live Progressive Jackpot',
    implemented: true,
    iconKey: 'palace',
  },
  {
    id: 'claw-machine',
    number: 16,
    title: 'Dumpster Claw',
    category: 'machines',
    unlockLevel: 12,
    tagline: 'Steer the shaky crane & drop the claw on golden alley loot',
    implemented: true,
    iconKey: 'claw',
  },
  // Upcoming catalog entries
  {
    id: 'higher-lower',
    number: 6,
    title: 'Higher or Lower',
    category: 'cards',
    unlockLevel: 2,
    tagline: 'Call the next alley card to chain multipliers',
    implemented: true,
    iconKey: 'cards',
  },
  {
    id: 'scratch-cards',
    number: 14,
    title: 'Alley Scratchers',
    category: 'machines',
    unlockLevel: 3,
    tagline: 'Rub off grime with mouse or finger to reveal prizes',
    implemented: true,
    iconKey: 'scratch',
  },
  {
    id: 'horse-racing',
    number: 1,
    title: 'Back-Alley Derby',
    category: 'races',
    unlockLevel: 4,
    tagline: '6 horses, live commentary, Win & Place bets',
    implemented: true,
    iconKey: 'horse',
  },
  {
    id: 'blackjack',
    number: 4,
    title: 'Raccoon Blackjack',
    category: 'cards',
    unlockLevel: 5,
    tagline: 'Beat Bandit Benny to 21 without busting',
    implemented: true,
    iconKey: 'blackjack',
  },
  {
    id: 'rat-race',
    number: 2,
    title: 'Sewer Pipe Rat Race',
    category: 'races',
    unlockLevel: 7,
    tagline: 'Tunnel sprint through splashy storm drains',
    implemented: true,
    iconKey: 'rat',
  },
  {
    id: 'craps',
    number: 9,
    title: 'Alley Craps',
    category: 'table',
    unlockLevel: 8,
    tagline: 'Simplified pass-line & field dice roll against the wall',
    implemented: true,
    iconKey: 'dice',
  },
  {
    id: 'keno',
    number: 19,
    title: 'Gutter Keno',
    category: 'risk',
    unlockLevel: 9,
    tagline: 'Pick lucky numbers from 1–40 on cardboard tickets',
    implemented: true,
    iconKey: 'keno',
  },
  {
    id: 'baccarat',
    number: 7,
    title: 'Cardboard Baccarat',
    category: 'cards',
    unlockLevel: 11,
    tagline: 'Player, Banker, or Tie on a milk-crate velvet cloth',
    implemented: true,
    iconKey: 'baccarat',
  },
  {
    id: 'sic-bo',
    number: 10,
    title: 'Three-Dice Sic Bo',
    category: 'table',
    unlockLevel: 13,
    tagline: 'Triple-dice cage with Big, Small & Triple bets',
    implemented: true,
    iconKey: 'sicbo',
  },
  {
    id: 'coin-pusher',
    number: 15,
    title: 'Cap Pusher',
    category: 'machines',
    unlockLevel: 14,
    tagline: 'Slide caps onto the moving shelf to trigger cascades',
    implemented: true,
    iconKey: 'pusher',
  },
];

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'first-spin',
    title: 'First Pull',
    description: 'Place your very first bet in Trash Cash Casino.',
    rewardCaps: 50,
  },
  {
    id: 'first-win',
    title: 'Shiny Find',
    description: 'Win Bottle Caps on any round.',
    rewardCaps: 75,
  },
  {
    id: 'streak-3',
    title: 'Hot Paws',
    description: 'Hit a 3-win streak.',
    rewardCaps: 125,
  },
  {
    id: 'streak-5',
    title: 'Alley Legend',
    description: 'Hit a 5-win streak.',
    rewardCaps: 300,
  },
  {
    id: 'frenzy-first',
    title: 'Trash Frenzy',
    description: 'Fill the Frenzy Meter and trigger 20s bonus multipliers.',
    rewardCaps: 100,
  },
  {
    id: 'big-win-250',
    title: 'Cap Cascade',
    description: 'Win at least 250 Bottle Caps in a single play.',
    rewardCaps: 150,
  },
  {
    id: 'level-3',
    title: 'Tin Can Regular',
    description: 'Upgrade the casino to the Tin Can Shack (Level 3).',
    rewardCaps: 200,
  },
  {
    id: 'level-6',
    title: 'Neon High Roller',
    description: 'Upgrade the casino to the Neon Speakeasy (Level 6).',
    rewardCaps: 400,
  },
  {
    id: 'daily-collector',
    title: 'Early Bird Raccoon',
    description: 'Claim your Daily Bonus.',
    rewardCaps: 50,
  },
  {
    id: 'bailout-survivor',
    title: 'Dumpster Diver',
    description: 'Bounce back from 0 Bottle Caps with a free restart bonus.',
    rewardCaps: 50,
  },
];

export function xpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(400 * Math.pow(safeLevel, 1.12));
}

export function getCasinoTierForLevel(level: number): CasinoTier {
  let current = CASINO_TIERS[0];
  for (const tier of CASINO_TIERS) {
    if (level >= tier.minLevel) {
      current = tier;
    }
  }
  return current;
}

export function createDefaultState(): PlayerProgressState {
  return {
    caps: STARTING_CAPS,
    xp: 0,
    level: 1,
    progressiveJackpot: PROGRESSIVE_BASE_JACKPOT,
    frenzyMeter: 0,
    frenzyEndsAt: 0,
    luckBoostEndsAt: 0,
    luckMultiplierOverride: 1,
    lastDailyBonusAt: 0,
    unlockedAchievements: [],
    stats: {
      totalBets: 0,
      totalWins: 0,
      totalWagered: 0,
      totalWon: 0,
      biggestWin: 0,
      currentStreak: 0,
      bestStreak: 0,
      frenzyTriggers: 0,
      bailoutsClaimed: 0,
      dailyBonusesClaimed: 0,
    },
    audio: {
      muted: false,
      volume: 0.65,
    },
    activeScreen: 'title',
  };
}

export function isFrenzyActive(state: PlayerProgressState, nowMs: number): boolean {
  return state.frenzyEndsAt > nowMs;
}

export function getFrenzyRemainingMs(state: PlayerProgressState, nowMs: number): number {
  return Math.max(0, state.frenzyEndsAt - nowMs);
}

export function getActiveMultiplier(state: PlayerProgressState, nowMs: number): number {
  return isFrenzyActive(state, nowMs) ? FRENZY_MULTIPLIER : 1;
}

export function isBennyCursed(state: PlayerProgressState): boolean {
  return (state.luckMultiplierOverride ?? 1) < 0;
}

export function isRaccoonLuckActive(state: PlayerProgressState, nowMs: number): boolean {
  return !isBennyCursed(state) && (state.luckBoostEndsAt ?? 0) > nowMs;
}

export function getRaccoonLuckRemainingMs(state: PlayerProgressState, nowMs: number): number {
  return Math.max(0, (state.luckBoostEndsAt ?? 0) - nowMs);
}

export function getActiveLuckMultiplier(state: PlayerProgressState, nowMs: number): number {
  if (isBennyCursed(state)) {
    return state.luckMultiplierOverride ?? BENNY_CURSE_MULTIPLIER;
  }
  return isRaccoonLuckActive(state, nowMs) ? RACCOON_LUCK_MULTIPLIER : 1;
}

export function canClaimDailyBonus(state: PlayerProgressState, nowMs: number): boolean {
  if (state.lastDailyBonusAt <= 0) return true;
  return nowMs - state.lastDailyBonusAt >= DAILY_BONUS_COOLDOWN_MS;
}

export function getDailyBonusAmount(level: number): number {
  return 150 + Math.min(650, (Math.max(1, level) - 1) * 50);
}

export const BET_PERCENT_PRESETS = [5, 10, 25, 50, 75] as const;

export function computeAllInBet(caps: number): number {
  if (!Number.isFinite(caps) || caps <= 0) return 0;
  return Math.floor(caps);
}

export function isAllInWager(bet: number, caps: number): boolean {
  return caps > 0 && Math.floor(bet) === Math.floor(caps);
}

export function computePercentBet(percent: number, caps: number): number {
  const safeCaps = Math.floor(Math.max(0, Number.isFinite(caps) ? caps : 0));
  if (safeCaps <= 0) return 0;
  const clampedPct = Math.max(1, Math.min(100, percent));
  if (clampedPct >= 100) return safeCaps;
  return Math.max(1, Math.min(safeCaps, Math.round((safeCaps * clampedPct) / 100)));
}

export function computeBetPercent(bet: number, caps: number): number {
  const safeCaps = Math.floor(Math.max(0, Number.isFinite(caps) ? caps : 0));
  if (safeCaps <= 0 || !Number.isFinite(bet) || bet <= 0) return 0;
  if (bet >= safeCaps) return 100;
  return Math.max(1, Math.min(100, Math.round((bet / safeCaps) * 100)));
}

export function applyXpAndLevelUps(
  xp: number,
  level: number,
  gainedXp: number,
): { xp: number; level: number; leveledUp: boolean } {
  let nextXp = xp + Math.max(0, Math.round(gainedXp));
  let nextLevel = Math.max(1, level);
  let leveledUp = false;

  while (nextXp >= xpRequiredForLevel(nextLevel)) {
    nextXp -= xpRequiredForLevel(nextLevel);
    nextLevel += 1;
    leveledUp = true;
  }

  return { xp: nextXp, level: nextLevel, leveledUp };
}

export function evaluateAchievements(state: PlayerProgressState, awardCaps = true): {
  nextState: PlayerProgressState;
  newlyUnlocked: AchievementDefinition[];
} {
  const already = new Set(state.unlockedAchievements);
  const newlyUnlocked: AchievementDefinition[] = [];
  let bonusCaps = 0;

  const check = (id: string, condition: boolean) => {
    if (condition && !already.has(id)) {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) {
        already.add(id);
        newlyUnlocked.push(def);
        if (awardCaps) bonusCaps += def.rewardCaps;
      }
    }
  };

  check('first-spin', state.stats.totalBets >= 1);
  check('first-win', state.stats.totalWins >= 1);
  check('streak-3', state.stats.bestStreak >= 3);
  check('streak-5', state.stats.bestStreak >= 5);
  check('frenzy-first', state.stats.frenzyTriggers >= 1);
  check('big-win-250', state.stats.biggestWin >= 250);
  check('level-3', state.level >= 3);
  check('level-6', state.level >= 6);
  check('daily-collector', state.stats.dailyBonusesClaimed >= 1);
  check('bailout-survivor', state.stats.bailoutsClaimed >= 1);

  if (newlyUnlocked.length === 0) {
    return { nextState: state, newlyUnlocked: [] };
  }

  return {
    nextState: {
      ...state,
      caps: state.caps + bonusCaps,
      unlockedAchievements: Array.from(already),
    },
    newlyUnlocked,
  };
}

export function resolveZeroCapState(state: PlayerProgressState): {
  nextState: PlayerProgressState;
  bailoutTriggered: boolean;
  progressWiped: boolean;
  bailoutsUsed: number;
} {
  const nextBailouts = state.stats.bailoutsClaimed + 1;
  if (nextBailouts >= MAX_BAILOUTS_BEFORE_WIPE) {
    const fresh = createDefaultState();
    return {
      nextState: {
        ...fresh,
        audio: { ...state.audio },
        activeScreen: state.activeScreen === 'title' ? 'title' : 'lobby',
      },
      bailoutTriggered: false,
      progressWiped: true,
      bailoutsUsed: nextBailouts,
    };
  }

  return {
    nextState: {
      ...state,
      caps: ZERO_CAP_BAILOUT,
      stats: {
        ...state.stats,
        bailoutsClaimed: nextBailouts,
      },
    },
    bailoutTriggered: true,
    progressWiped: false,
    bailoutsUsed: nextBailouts,
  };
}

export function recordRoundOutcome(
  state: PlayerProgressState,
  params: {
    wager: number;
    payout: number;
    nowMs: number;
    progressiveWon?: boolean;
    deferBailout?: boolean;
  },
): {
  nextState: PlayerProgressState;
  leveledUp: boolean;
  frenzyJustTriggered: boolean;
  bailoutTriggered: boolean;
  progressWiped: boolean;
  bailoutsUsed: number;
  newlyUnlocked: AchievementDefinition[];
} {
  const wager = Math.max(0, Math.round(params.wager));
  const payout = Math.max(0, Math.round(params.payout));
  const nowMs = params.nowMs;
  const won = payout > 0;

  // Measured XP progression: steady climb without single-bet level skips
  const wagerBonus = wager > 0 ? Math.sqrt(wager) * 0.9 : 0;
  const gainedXp = Math.max(8, Math.min(60, Math.round(6 + wagerBonus + (won ? 10 : 3))));
  const xpResult = applyXpAndLevelUps(state.xp, state.level, gainedXp);

  // Feed progressive jackpot on every wager (reset to base when won)
  const jackpotContribution = Math.max(2, Math.round(wager * 0.1));
  const nextProgressive = params.progressiveWon
    ? PROGRESSIVE_BASE_JACKPOT
    : state.progressiveJackpot + jackpotContribution;

  let nextFrenzyMeter = state.frenzyMeter;
  let nextFrenzyEndsAt = state.frenzyEndsAt;
  let frenzyJustTriggered = false;
  let frenzyTriggers = state.stats.frenzyTriggers;

  if (!isFrenzyActive(state, nowMs)) {
    const charge = 10 + (won ? 10 : 0);
    nextFrenzyMeter = Math.min(100, state.frenzyMeter + charge);
    if (nextFrenzyMeter >= 100) {
      nextFrenzyMeter = 100;
      nextFrenzyEndsAt = nowMs + FRENZY_DURATION_MS;
      frenzyJustTriggered = true;
      frenzyTriggers += 1;
    }
  }

  const nextStreak = won ? state.stats.currentStreak + 1 : 0;
  const nextBestStreak = Math.max(state.stats.bestStreak, nextStreak);
  const nextCaps = Math.max(0, state.caps) + payout;

  const updated: PlayerProgressState = {
    ...state,
    caps: nextCaps,
    xp: xpResult.xp,
    level: xpResult.level,
    progressiveJackpot: nextProgressive,
    frenzyMeter: nextFrenzyMeter,
    frenzyEndsAt: nextFrenzyEndsAt,
    stats: {
      ...state.stats,
      totalBets: state.stats.totalBets + 1,
      totalWins: state.stats.totalWins + (won ? 1 : 0),
      totalWagered: state.stats.totalWagered + wager,
      totalWon: state.stats.totalWon + payout,
      biggestWin: Math.max(state.stats.biggestWin, payout),
      currentStreak: nextStreak,
      bestStreak: nextBestStreak,
      frenzyTriggers,
      bailoutsClaimed: state.stats.bailoutsClaimed,
    },
  };

  if (nextCaps <= 0 && !params.deferBailout) {
    const zeroRes = resolveZeroCapState(updated);
    if (zeroRes.progressWiped) {
      return {
        nextState: zeroRes.nextState,
        leveledUp: false,
        frenzyJustTriggered: false,
        bailoutTriggered: false,
        progressWiped: true,
        bailoutsUsed: zeroRes.bailoutsUsed,
        newlyUnlocked: [],
      };
    }

    const evalResult = evaluateAchievements(zeroRes.nextState, false);
    return {
      nextState: evalResult.nextState,
      leveledUp: xpResult.leveledUp,
      frenzyJustTriggered,
      bailoutTriggered: true,
      progressWiped: false,
      bailoutsUsed: zeroRes.bailoutsUsed,
      newlyUnlocked: evalResult.newlyUnlocked,
    };
  }

  const evalResult = evaluateAchievements(updated, true);
  return {
    nextState: evalResult.nextState,
    leveledUp: xpResult.leveledUp,
    frenzyJustTriggered,
    bailoutTriggered: false,
    progressWiped: false,
    bailoutsUsed: updated.stats.bailoutsClaimed,
    newlyUnlocked: evalResult.newlyUnlocked,
  };
}

export function claimDailyBonus(
  state: PlayerProgressState,
  nowMs: number,
): {
  claimed: boolean;
  amount: number;
  nextState: PlayerProgressState;
  newlyUnlocked: AchievementDefinition[];
} {
  if (!canClaimDailyBonus(state, nowMs)) {
    return { claimed: false, amount: 0, nextState: state, newlyUnlocked: [] };
  }

  const amount = getDailyBonusAmount(state.level);
  const xpResult = applyXpAndLevelUps(state.xp, state.level, 10);
  const updated: PlayerProgressState = {
    ...state,
    caps: state.caps + amount,
    xp: xpResult.xp,
    level: xpResult.level,
    lastDailyBonusAt: nowMs,
    stats: {
      ...state.stats,
      dailyBonusesClaimed: state.stats.dailyBonusesClaimed + 1,
    },
  };

  const evalResult = evaluateAchievements(updated);
  return {
    claimed: true,
    amount,
    nextState: evalResult.nextState,
    newlyUnlocked: evalResult.newlyUnlocked,
  };
}

export function sanitizeLoadedState(raw: unknown): PlayerProgressState {
  const def = createDefaultState();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const num = (v: unknown, fallback: number, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, v) : fallback;

  const rawStats =
    obj.stats && typeof obj.stats === 'object' ? (obj.stats as Record<string, unknown>) : {};
  const rawAudio =
    obj.audio && typeof obj.audio === 'object' ? (obj.audio as Record<string, unknown>) : {};

  let caps = Math.round(num(obj.caps, def.caps, 0));
  if (caps <= 0) caps = ZERO_CAP_BAILOUT;

  return {
    caps,
    xp: Math.round(num(obj.xp, def.xp, 0)),
    level: Math.max(1, Math.round(num(obj.level, def.level, 1))),
    progressiveJackpot: Math.max(
      PROGRESSIVE_BASE_JACKPOT,
      Math.round(num(obj.progressiveJackpot, PROGRESSIVE_BASE_JACKPOT, PROGRESSIVE_BASE_JACKPOT)),
    ),
    frenzyMeter: Math.min(100, Math.round(num(obj.frenzyMeter, def.frenzyMeter, 0))),
    frenzyEndsAt: num(obj.frenzyEndsAt, 0, 0),
    luckBoostEndsAt: num(obj.luckBoostEndsAt, 0, 0),
    luckMultiplierOverride:
      typeof obj.luckMultiplierOverride === 'number' && obj.luckMultiplierOverride < 0
        ? BENNY_CURSE_MULTIPLIER
        : 1,
    lastDailyBonusAt: num(obj.lastDailyBonusAt, 0, 0),
    unlockedAchievements: Array.isArray(obj.unlockedAchievements)
      ? obj.unlockedAchievements.filter((x): x is string => typeof x === 'string')
      : [],
    stats: {
      totalBets: Math.round(num(rawStats.totalBets, 0, 0)),
      totalWins: Math.round(num(rawStats.totalWins, 0, 0)),
      totalWagered: Math.round(num(rawStats.totalWagered, 0, 0)),
      totalWon: Math.round(num(rawStats.totalWon, 0, 0)),
      biggestWin: Math.round(num(rawStats.biggestWin, 0, 0)),
      currentStreak: Math.round(num(rawStats.currentStreak, 0, 0)),
      bestStreak: Math.round(num(rawStats.bestStreak, 0, 0)),
      frenzyTriggers: Math.round(num(rawStats.frenzyTriggers, 0, 0)),
      bailoutsClaimed: Math.round(num(rawStats.bailoutsClaimed, 0, 0)),
      dailyBonusesClaimed: Math.round(num(rawStats.dailyBonusesClaimed, 0, 0)),
    },
    audio: {
      muted: typeof rawAudio.muted === 'boolean' ? rawAudio.muted : def.audio.muted,
      volume: Math.min(1, num(rawAudio.volume, def.audio.volume, 0)),
    },
    activeScreen: typeof obj.activeScreen === 'string' ? obj.activeScreen : 'title',
  };
}
