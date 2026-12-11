export interface GameOddsSummary {
  title: string;
  rtpLabel: string;
  rules: string[];
  payoutRows: Array<{ label: string; odds: string; payout: string }>;
}

// ============================================================================
// 1. COIN FLIP (Double or Nothing)
// ============================================================================
export type CoinSide = 'heads' | 'tails';

export const COIN_MAX_STREAK = 5;
export const COIN_WIN_PROBABILITY = 0.2;

export function getCoinStreakMultiplier(streak: number): number {
  if (streak <= 0) return 0;
  return Math.pow(2, Math.min(COIN_MAX_STREAK, Math.floor(streak)));
}

export function flipCoin(
  pick: CoinSide,
  rng: () => number = Math.random,
): { result: CoinSide; won: boolean } {
  const won = rng() < COIN_WIN_PROBABILITY;
  const result: CoinSide = won ? pick : pick === 'heads' ? 'tails' : 'heads';
  return { result, won };
}

export const COIN_FLIP_ODDS: GameOddsSummary = {
  title: 'Double or Nothing',
  rtpLabel: '40.0% Bent-Cap RTP',
  rules: [
    'Pick Heads (Raccoon Crown) or Tails (Bottle Cap) and flip Benny’s weighted bent cap.',
    'Each correct call only lands 20% of the time, doubling your active pot (2x -> 32x).',
    'Cash Out after any win to bank Caps, or let it ride up to 32x!',
  ],
  payoutRows: [
    { label: '1 Win in a Row', odds: '20.00%', payout: '2x' },
    { label: '2 Wins in a Row', odds: '4.00%', payout: '4x' },
    { label: '3 Wins in a Row', odds: '0.80%', payout: '8x' },
    { label: '4 Wins in a Row', odds: '0.16%', payout: '16x' },
    { label: '5 Wins (Max Auto-Cash)', odds: '0.032%', payout: '32x' },
  ],
};

// ============================================================================
// 2. TRASH BAG MINES
// ============================================================================
export const MINES_GRID_SIZE = 25;
export const MINES_COUNTS = [14, 16, 18, 21] as const;
export type MinesCount = (typeof MINES_COUNTS)[number];

export function getMinesWinProbability(mineCount: number, safeReveals: number): number {
  if (safeReveals <= 0) return 1;
  if (safeReveals > MINES_GRID_SIZE - mineCount) return 0;
  let prob = 1;
  for (let i = 0; i < safeReveals; i++) {
    prob *= (MINES_GRID_SIZE - mineCount - i) / (MINES_GRID_SIZE - i);
  }
  return prob;
}

export function getMinesMultiplier(mineCount: number, safeReveals: number): number {
  if (safeReveals <= 0) return 1;
  const prob = getMinesWinProbability(mineCount, safeReveals);
  if (prob <= 0) return 0;
  return Math.max(1.01, Math.round((0.45 / prob) * 100) / 100);
}

export function generateMinesBoard(
  mineCount: number,
  rng: () => number = Math.random,
): Set<number> {
  const indices = Array.from({ length: MINES_GRID_SIZE }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  return new Set(indices.slice(0, Math.min(MINES_GRID_SIZE - 1, Math.max(1, mineCount))));
}

export function getMinesOddsSummary(mineCount: MinesCount): GameOddsSummary {
  return {
    title: 'Trash Bag Mines',
    rtpLabel: '45.00% Alley RTP',
    rules: [
      'Choose how many stinky skunks (14, 16, 18, or 21) infest the 25 trash bags.',
      'Open bags to uncover shiny golden caps and grow your multiplier.',
      'Hit Cash Out before uncovering a skunk to keep your winnings!',
    ],
    payoutRows: [1, 2, 3, 5, 8]
      .filter((k) => k <= MINES_GRID_SIZE - mineCount)
      .map((k) => ({
        label: `${k} Safe Bag${k > 1 ? 's' : ''} (${mineCount} Skunk${mineCount > 1 ? 's' : ''})`,
        odds: `${(getMinesWinProbability(mineCount, k) * 100).toFixed(2)}%`,
        payout: `${getMinesMultiplier(mineCount, k).toFixed(2)}x`,
      })),
  };
}

// ============================================================================
// 3. CAP PLINKO
// ============================================================================
export const PLINKO_ROWS = 8;
export const PLINKO_MULTIPLIERS = [6, 1.3, 0.5, 0.25, 0.15, 0.25, 0.5, 1.3, 6] as const;
export const PLINKO_WEIGHTS = [1, 8, 28, 56, 70, 56, 28, 8, 1] as const;

export function dropPlinkoBall(rng: () => number = Math.random): {
  directions: Array<-1 | 1>;
  bucketIndex: number;
  multiplier: number;
} {
  const directions: Array<-1 | 1> = [];
  let rights = 0;
  for (let r = 0; r < PLINKO_ROWS; r++) {
    const goRight = rng() >= 0.5;
    directions.push(goRight ? 1 : -1);
    if (goRight) rights += 1;
  }
  return {
    directions,
    bucketIndex: rights,
    multiplier: PLINKO_MULTIPLIERS[rights],
  };
}

export function computePlinkoRtpPercent(): number {
  const totalWeight = PLINKO_WEIGHTS.reduce((acc, w) => acc + w, 0);
  let ev = 0;
  for (let i = 0; i < PLINKO_MULTIPLIERS.length; i++) {
    ev += (PLINKO_WEIGHTS[i] / totalWeight) * PLINKO_MULTIPLIERS[i];
  }
  return ev * 100;
}

export const PLINKO_ODDS: GameOddsSummary = {
  title: 'Cap Plinko',
  rtpLabel: `${computePlinkoRtpPercent().toFixed(2)}% Alley RTP`,
  rules: [
    'Drop a Bottle Cap from the top of the 8-row rusty nail board.',
    'Every nail bounces left or right (50/50), funneling most caps into brutal center slots.',
    'Edge buckets pay up to 6x! Press Space or click Drop Cap anytime.',
  ],
  payoutRows: PLINKO_MULTIPLIERS.map((mult, idx) => ({
    label: `Slot ${idx + 1}`,
    odds: `${((PLINKO_WEIGHTS[idx] / 256) * 100).toFixed(2)}%`,
    payout: `${mult}x`,
  })),
};

// ============================================================================
// 4. TRASH LID WHEEL OF FORTUNE
// ============================================================================
export interface WheelWedge {
  id: number;
  label: string;
  multiplier: number;
  color: string;
  textColor: string;
}

export const WHEEL_WEDGES: readonly WheelWedge[] = [
  { id: 0, label: '3x KING', multiplier: 3.0, color: '#FACC15', textColor: '#140F1D' },
  { id: 1, label: 'BUST', multiplier: 0, color: '#334155', textColor: '#E2E8F0' },
  { id: 2, label: '1.2x', multiplier: 1.2, color: '#4ADE80', textColor: '#140F1D' },
  { id: 3, label: 'BUST', multiplier: 0, color: '#1E293B', textColor: '#CBD5E1' },
  { id: 4, label: 'BUST', multiplier: 0, color: '#334155', textColor: '#E2E8F0' },
  { id: 5, label: '0.5x', multiplier: 0.5, color: '#FB923C', textColor: '#140F1D' },
  { id: 6, label: 'BUST', multiplier: 0, color: '#1E293B', textColor: '#CBD5E1' },
  { id: 7, label: 'BUST', multiplier: 0, color: '#334155', textColor: '#E2E8F0' },
  { id: 8, label: '0.3x', multiplier: 0.3, color: '#F472B6', textColor: '#140F1D' },
  { id: 9, label: 'BUST', multiplier: 0, color: '#1E293B', textColor: '#CBD5E1' },
  { id: 10, label: 'BUST', multiplier: 0, color: '#334155', textColor: '#E2E8F0' },
  { id: 11, label: 'BUST', multiplier: 0, color: '#1E293B', textColor: '#CBD5E1' },
];

export function spinWheelLid(rng: () => number = Math.random): {
  wedgeIndex: number;
  wedge: WheelWedge;
} {
  const wedgeIndex = Math.floor(rng() * WHEEL_WEDGES.length);
  return { wedgeIndex, wedge: WHEEL_WEDGES[wedgeIndex] };
}

export function computeWheelRtpPercent(): number {
  const sum = WHEEL_WEDGES.reduce((acc, w) => acc + w.multiplier, 0);
  return (sum / WHEEL_WEDGES.length) * 100;
}

export const WHEEL_ODDS: GameOddsSummary = {
  title: 'Trash Lid Wheel',
  rtpLabel: `${computeWheelRtpPercent().toFixed(2)}% Alley RTP`,
  rules: [
    'Spin the 12-wedge hand-painted galvanized trash can lid.',
    '8 of the 12 wedges are pure BUST! Only 4 wedges pay, topped by 3x KING.',
    'Wait for the clacker to stop cleanly to collect your payout.',
  ],
  payoutRows: [
    { label: '3x KING (1 wedge)', odds: '8.33%', payout: '3x' },
    { label: '1.2x (1 wedge)', odds: '8.33%', payout: '1.2x' },
    { label: '0.5x (1 wedge)', odds: '8.33%', payout: '0.5x' },
    { label: '0.3x (1 wedge)', odds: '8.33%', payout: '0.3x' },
    { label: 'BUST (8 wedges)', odds: '66.67%', payout: '0x' },
  ],
};

// ============================================================================
// 5. PIGEON CRASH
// ============================================================================
export function sampleCrashPoint(rng: () => number = Math.random): number {
  const u = Math.min(0.999999, Math.max(0, rng()));
  if (u < 0.62) return 1.0;
  const raw = 0.38 / (1 - u);
  return Math.min(100, Math.max(1.0, Math.floor(raw * 100) / 100));
}

export function computeCrashPayout(wager: number, multiplier: number, frenzyMultiplier = 1): number {
  return Math.round(wager * multiplier * frenzyMultiplier);
}

export const CRASH_ODDS: GameOddsSummary = {
  title: 'Pigeon Crash',
  rtpLabel: '38.00% Alley RTP',
  rules: [
    'Place your bet and launch the terrified alley pigeon skyward.',
    '62% of flights drop their bagel immediately at 1.00x! Cash Out fast when it actually climbs.',
    'Optional Auto Cashout target lets you lock in exits automatically.',
  ],
  payoutRows: [
    { label: 'Reach 1.50x', odds: '25.33%', payout: '1.50x' },
    { label: 'Reach 2.00x', odds: '19.00%', payout: '2.00x' },
    { label: 'Reach 5.00x', odds: '7.60%', payout: '5.00x' },
    { label: 'Reach 10.00x', odds: '3.80%', payout: '10.00x' },
    { label: 'Instant Drop (1.00x)', odds: '62.00%', payout: '0x' },
  ],
};

// ============================================================================
// 6. ALLEY VIDEO POKER (Two Pair or Better)
// ============================================================================
export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export interface PlayingCard {
  rank: number; // 2..14 (14 = Ace)
  suit: CardSuit;
}

export type PokerHandName =
  | 'Royal Flush'
  | 'Straight Flush'
  | 'Four of a Kind'
  | 'Full House'
  | 'Flush'
  | 'Straight'
  | 'Three of a Kind'
  | 'Two Pair'
  | 'One Pair'
  | 'High Card';

export const VIDEO_POKER_PAYTABLE: ReadonlyArray<{ name: PokerHandName; multiplier: number }> = [
  { name: 'Royal Flush', multiplier: 80 },
  { name: 'Straight Flush', multiplier: 20 },
  { name: 'Four of a Kind', multiplier: 10 },
  { name: 'Full House', multiplier: 5 },
  { name: 'Flush', multiplier: 3 },
  { name: 'Straight', multiplier: 2 },
  { name: 'Three of a Kind', multiplier: 2 },
  { name: 'Two Pair', multiplier: 1 },
];

export function createShuffledDeck(rng: () => number = Math.random): PlayingCard[] {
  const suits: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
  const deck: PlayingCard[] = [];
  for (const suit of suits) {
    for (let rank = 2; rank <= 14; rank++) {
      deck.push({ rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function formatCardRank(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

export function evaluateVideoPokerHand(hand: readonly PlayingCard[]): {
  name: PokerHandName;
  multiplier: number;
} {
  if (hand.length !== 5) return { name: 'High Card', multiplier: 0 };

  const ranks = hand.map((c) => c.rank).sort((a, b) => a - b);
  const isFlush = hand.every((c) => c.suit === hand[0].suit);

  const uniqueRanks = Array.from(new Set(ranks));
  let isStraight = false;
  if (uniqueRanks.length === 5) {
    const standard = ranks[4] - ranks[0] === 4;
    const wheel = ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 4 && ranks[3] === 5 && ranks[4] === 14;
    isStraight = standard || wheel;
  }

  const isRoyal =
    isFlush &&
    ranks[0] === 10 &&
    ranks[1] === 11 &&
    ranks[2] === 12 &&
    ranks[3] === 13 &&
    ranks[4] === 14;

  if (isRoyal) return { name: 'Royal Flush', multiplier: 80 };
  if (isFlush && isStraight) return { name: 'Straight Flush', multiplier: 20 };

  const counts = new Map<number, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

  if (entries[0][1] === 4) return { name: 'Four of a Kind', multiplier: 10 };
  if (entries[0][1] === 3 && entries[1][1] === 2) return { name: 'Full House', multiplier: 5 };
  if (isFlush) return { name: 'Flush', multiplier: 3 };
  if (isStraight) return { name: 'Straight', multiplier: 2 };
  if (entries[0][1] === 3) return { name: 'Three of a Kind', multiplier: 2 };
  if (entries[0][1] === 2 && entries[1][1] === 2) return { name: 'Two Pair', multiplier: 1 };
  if (entries[0][1] === 2) return { name: 'One Pair', multiplier: 0 };
  return { name: 'High Card', multiplier: 0 };
}

export const VIDEO_POKER_ODDS: GameOddsSummary = {
  title: 'Alley Video Poker',
  rtpLabel: '~42.0% Cutthroat Optimal RTP',
  rules: [
    'Deal 5 cards from a standard 52-card deck.',
    'Click cards (or press keys 1–5) to toggle HOLD on cards you want to keep.',
    'Press DRAW to replace unheld cards. Single pairs pay NOTHING — Two Pair (1x) or higher wins!',
  ],
  payoutRows: [
    ...VIDEO_POKER_PAYTABLE.map((row) => ({
      label: row.name,
      odds: row.name === 'Two Pair' ? '~12.9%' : row.name === 'Three of a Kind' ? '~7.4%' : 'Standard 52-card',
      payout: `${row.multiplier}x`,
    })),
    { label: 'One Pair / High Card', odds: '~75% of hands', payout: '0x' },
  ],
};

// ============================================================================
// 7. MIDNIGHT SNAIL RACE
// ============================================================================
export interface SnailRacer {
  id: number;
  name: string;
  color: string;
  shellColor: string;
  weight: number; // out of 100
  winMultiplier: number;
  placeMultiplier: number;
  quirk: string;
}

export const SNAIL_RACERS: readonly SnailRacer[] = [
  {
    id: 0,
    name: 'Turbo Escargot',
    color: '#22D3EE',
    shellColor: '#0284C7',
    weight: 32,
    winMultiplier: 1.3,
    placeMultiplier: 0.6,
    quirk: 'Steady slime sprint',
  },
  {
    id: 1,
    name: 'Slime Shady',
    color: '#F472B6',
    shellColor: '#BE185D',
    weight: 26,
    winMultiplier: 1.5,
    placeMultiplier: 0.7,
    quirk: 'Late alley kicker',
  },
  {
    id: 2,
    name: 'Sir Shellshock',
    color: '#4ADE80',
    shellColor: '#15803D',
    weight: 20,
    winMultiplier: 2.0,
    placeMultiplier: 0.9,
    quirk: 'Cafeteria caffeine surge',
  },
  {
    id: 3,
    name: 'Mossy Express',
    color: '#FACC15',
    shellColor: '#B45309',
    weight: 14,
    winMultiplier: 2.8,
    placeMultiplier: 1.3,
    quirk: 'Wild zigzag drifter',
  },
  {
    id: 4,
    name: 'Sleepy Gary',
    color: '#C084FC',
    shellColor: '#6D28D9',
    weight: 8,
    winMultiplier: 5.0,
    placeMultiplier: 2.1,
    quirk: 'Longshot 5.0x miracle',
  },
];

export function sampleSnailRaceOrder(rng: () => number = Math.random): number[] {
  const pool = SNAIL_RACERS.map((s) => ({ id: s.id, weight: s.weight }));
  const order: number[] = [];
  while (pool.length > 0) {
    const total = pool.reduce((acc, p) => acc + p.weight, 0);
    let roll = rng() * total;
    let chosenIdx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i].weight;
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }
    order.push(pool[chosenIdx].id);
    pool.splice(chosenIdx, 1);
  }
  return order;
}

export function evaluateSnailBet(params: {
  snailId: number;
  betType: 'win' | 'place';
  finishOrder: readonly number[];
  wager: number;
  frenzyMultiplier?: number;
}): { won: boolean; multiplier: number; payout: number } {
  const snail = SNAIL_RACERS.find((s) => s.id === params.snailId);
  if (!snail) return { won: false, multiplier: 0, payout: 0 };
  const rank = params.finishOrder.indexOf(params.snailId);
  const won = params.betType === 'win' ? rank === 0 : rank >= 0 && rank <= 1;
  const mult = won
    ? params.betType === 'win'
      ? snail.winMultiplier
      : snail.placeMultiplier
    : 0;
  const payout = won ? Math.round(params.wager * mult * (params.frenzyMultiplier ?? 1)) : 0;
  return { won, multiplier: mult, payout };
}

export function computeSnailWinRtpPercent(): number {
  const sum = SNAIL_RACERS.reduce((acc, s) => acc + (s.weight / 100) * s.winMultiplier, 0);
  return (sum / SNAIL_RACERS.length) * 100;
}

export const SNAIL_RACE_ODDS: GameOddsSummary = {
  title: 'Midnight Snail Race',
  rtpLabel: `${computeSnailWinRtpPercent().toFixed(2)}% Alley Win RTP`,
  rules: [
    'Pick 1 of 5 neon alley snails and bet WIN (1st place) or PLACE (1st or 2nd).',
    'Heavy alley track rake applies — underdog Gary pays 5.0x on Win!',
  ],
  payoutRows: SNAIL_RACERS.map((s) => ({
    label: `${s.name} (${s.quirk})`,
    odds: `${s.weight}% Win`,
    payout: `${s.winMultiplier}x Win / ${s.placeMultiplier}x Place`,
  })),
};

// ============================================================================
// 8. HUBCAP ROULETTE (Magnet-Rigged 0 House Pocket)
// ============================================================================
export const ROULETTE_WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export type RouletteColor = 'green' | 'red' | 'black';

export type RouletteBetKey =
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'dozen1'
  | 'dozen2'
  | 'dozen3'
  | 'lucky7'
  | 'lucky13'
  | 'lucky21';

export const ROULETTE_BETS: ReadonlyArray<{
  key: RouletteBetKey;
  label: string;
  payoutMultiplier: number;
  matches: (n: number) => boolean;
}> = [
  { key: 'red', label: 'Red', payoutMultiplier: 2, matches: (n) => RED_NUMBERS.has(n) },
  {
    key: 'black',
    label: 'Black',
    payoutMultiplier: 2,
    matches: (n) => n !== 0 && !RED_NUMBERS.has(n),
  },
  { key: 'even', label: 'Even', payoutMultiplier: 2, matches: (n) => n !== 0 && n % 2 === 0 },
  { key: 'odd', label: 'Odd', payoutMultiplier: 2, matches: (n) => n % 2 === 1 },
  { key: 'low', label: '1–18', payoutMultiplier: 2, matches: (n) => n >= 1 && n <= 18 },
  { key: 'high', label: '19–36', payoutMultiplier: 2, matches: (n) => n >= 19 && n <= 36 },
  { key: 'dozen1', label: '1st 12', payoutMultiplier: 3, matches: (n) => n >= 1 && n <= 12 },
  { key: 'dozen2', label: '2nd 12', payoutMultiplier: 3, matches: (n) => n >= 13 && n <= 24 },
  { key: 'dozen3', label: '3rd 12', payoutMultiplier: 3, matches: (n) => n >= 25 && n <= 36 },
  { key: 'lucky7', label: 'Lucky 7', payoutMultiplier: 36, matches: (n) => n === 7 },
  { key: 'lucky13', label: 'Alley 13', payoutMultiplier: 36, matches: (n) => n === 13 },
  { key: 'lucky21', label: 'Lucky 21', payoutMultiplier: 36, matches: (n) => n === 21 },
];

export function getRouletteColor(num: number): RouletteColor {
  if (num === 0) return 'green';
  return RED_NUMBERS.has(num) ? 'red' : 'black';
}

export function spinRouletteWheel(rng: () => number = Math.random): {
  pocketIndex: number;
  number: number;
  color: RouletteColor;
} {
  const u = Math.min(0.999999, Math.max(0, rng()));
  // 60% alley magnet under Green 0 sweeps every board bet!
  if (u < 0.6) {
    return { pocketIndex: 0, number: 0, color: 'green' };
  }
  const nonZeroNorm = (u - 0.6) / 0.4;
  const pocketIndex = 1 + Math.min(35, Math.floor(nonZeroNorm * 36));
  const number = ROULETTE_WHEEL_ORDER[pocketIndex];
  return { pocketIndex, number, color: getRouletteColor(number) };
}

export function evaluateRouletteBet(
  betKey: RouletteBetKey,
  resultNumber: number,
  wager: number,
  frenzyMultiplier = 1,
): { won: boolean; payout: number; multiplier: number } {
  const def = ROULETTE_BETS.find((b) => b.key === betKey);
  if (!def) return { won: false, payout: 0, multiplier: 0 };
  const won = def.matches(resultNumber);
  return {
    won,
    multiplier: won ? def.payoutMultiplier : 0,
    payout: won ? Math.round(wager * def.payoutMultiplier * frenzyMultiplier) : 0,
  };
}

export const ROULETTE_ODDS: GameOddsSummary = {
  title: 'Hubcap Roulette',
  rtpLabel: '40.00% Magnet-Rigged RTP',
  rules: [
    '37-pocket chrome hubcap wheel (numbers 0–36) with a magnet under Green 0.',
    'Green 0 hits 60% of spins and sweeps the table; numbers 1–36 share the remaining 40%.',
    'Pick Red/Black, Even/Odd, Halves (2x), Dozens (3x), or Straight 7 / 13 / 21 (36x).',
  ],
  payoutRows: [
    { label: 'Green 0 (House Magnet)', odds: '60.00%', payout: 'House Sweeps' },
    { label: 'Red / Black / Even / Odd / Halves', odds: '20.00%', payout: '2x' },
    { label: 'Dozens (1–12, 13–24, 25–36)', odds: '13.33%', payout: '3x' },
    { label: 'Straight (Lucky 7, Alley 13, Lucky 21)', odds: '1.11%', payout: '36x' },
  ],
};

// ============================================================================
// 9. GOLDEN PALACE PROGRESSIVE SLOTS (Late-Game Lv. 10)
// ============================================================================
export type PalaceSymbolId =
  | 'bronze_cap'
  | 'velvet_die'
  | 'golden_chalice'
  | 'emerald_ring'
  | 'royal_crown'
  | 'palace_raccoon';

export interface PalaceSymbolDef {
  id: PalaceSymbolId;
  name: string;
  weight: number;
  threeMatchMult: number;
  twoMatchMult: number;
}

// Total weight = 100
export const PALACE_SYMBOLS: readonly PalaceSymbolDef[] = [
  { id: 'bronze_cap', name: 'Gilded Cap', weight: 31, threeMatchMult: 1.0, twoMatchMult: 0 },
  { id: 'velvet_die', name: 'Ivory Die', weight: 25, threeMatchMult: 1.4, twoMatchMult: 0 },
  { id: 'golden_chalice', name: 'Trash Goblet', weight: 19, threeMatchMult: 2.0, twoMatchMult: 0 },
  { id: 'emerald_ring', name: 'Alley Ring', weight: 14, threeMatchMult: 3.0, twoMatchMult: 0 },
  { id: 'royal_crown', name: 'Royal Crown', weight: 8, threeMatchMult: 6.0, twoMatchMult: 0 },
  { id: 'palace_raccoon', name: 'King Benny', weight: 3, threeMatchMult: 20, twoMatchMult: 0.5 },
];

export const PALACE_PAYLINES: ReadonlyArray<{ id: number; name: string; rows: [number, number, number] }> = [
  { id: 0, name: 'Middle Crown', rows: [1, 1, 1] },
  { id: 1, name: 'Top Tier', rows: [0, 0, 0] },
  { id: 2, name: 'Bottom Vault', rows: [2, 2, 2] },
  { id: 3, name: 'Gold Diagonal ↘', rows: [0, 1, 2] },
  { id: 4, name: 'Gold Diagonal ↗', rows: [2, 1, 0] },
];

function pickPalaceSymbol(rng: () => number): PalaceSymbolId {
  const total = PALACE_SYMBOLS.reduce((s, d) => s + d.weight, 0);
  let r = rng() * total;
  for (const sym of PALACE_SYMBOLS) {
    r -= sym.weight;
    if (r <= 0) return sym.id;
  }
  return PALACE_SYMBOLS[0].id;
}

export function spinPalaceSlots(params: {
  wager: number;
  progressiveJackpot: number;
  frenzyMultiplier?: number;
  rng?: () => number;
}): {
  grid: [PalaceSymbolId[], PalaceSymbolId[], PalaceSymbolId[]];
  winningLines: Array<{ lineId: number; lineName: string; symbol: PalaceSymbolId; count: 2 | 3; payout: number }>;
  totalPayout: number;
  progressiveWon: boolean;
} {
  const rng = params.rng ?? Math.random;
  const grid: [PalaceSymbolId[], PalaceSymbolId[], PalaceSymbolId[]] = [
    [pickPalaceSymbol(rng), pickPalaceSymbol(rng), pickPalaceSymbol(rng)],
    [pickPalaceSymbol(rng), pickPalaceSymbol(rng), pickPalaceSymbol(rng)],
    [pickPalaceSymbol(rng), pickPalaceSymbol(rng), pickPalaceSymbol(rng)],
  ];

  const frenzy = params.frenzyMultiplier ?? 1;
  const winningLines: Array<{
    lineId: number;
    lineName: string;
    symbol: PalaceSymbolId;
    count: 2 | 3;
    payout: number;
  }> = [];
  let totalPayout = 0;
  let progressiveWon = false;

  for (const line of PALACE_PAYLINES) {
    const a = grid[0][line.rows[0]];
    const b = grid[1][line.rows[1]];
    const c = grid[2][line.rows[2]];
    const def = PALACE_SYMBOLS.find((s) => s.id === a)!;

    if (a === b && b === c) {
      if (line.id === 0 && a === 'palace_raccoon') {
        progressiveWon = true;
        const payout = Math.round(params.progressiveJackpot * frenzy);
        winningLines.push({ lineId: line.id, lineName: line.name, symbol: a, count: 3, payout });
        totalPayout += payout;
      } else {
        const payout = Math.round(params.wager * def.threeMatchMult * frenzy);
        winningLines.push({ lineId: line.id, lineName: line.name, symbol: a, count: 3, payout });
        totalPayout += payout;
      }
    } else if (a === b && def.twoMatchMult > 0) {
      const payout = Math.round(params.wager * def.twoMatchMult * frenzy);
      winningLines.push({ lineId: line.id, lineName: line.name, symbol: a, count: 2, payout });
      totalPayout += payout;
    }
  }

  return { grid, winningLines, totalPayout, progressiveWon };
}

export function computePalaceBaseRtpPercent(): number {
  const totalW = PALACE_SYMBOLS.reduce((s, d) => s + d.weight, 0);
  let lineEv = 0;
  for (const sym of PALACE_SYMBOLS) {
    const p = sym.weight / totalW;
    lineEv += Math.pow(p, 3) * sym.threeMatchMult;
    if (sym.twoMatchMult > 0) {
      lineEv += p * p * (1 - p) * sym.twoMatchMult;
    }
  }
  return lineEv * PALACE_PAYLINES.length * 100;
}

export const PALACE_SLOTS_ODDS: GameOddsSummary = {
  title: 'Golden Palace Progressive',
  rtpLabel: `${computePalaceBaseRtpPercent().toFixed(1)}% Base + Progressive`,
  rules: [
    '5 active paylines on the Golden Trash Palace high-roller cabinet.',
    '10% of every bet across the casino feeds the live Progressive Jackpot!',
    'Land 3 King Bennys across the Middle Crown payline to win the ENTIRE Progressive Jackpot!',
  ],
  payoutRows: [...PALACE_SYMBOLS].reverse().map((s) => ({
    label: s.id === 'palace_raccoon' ? `${s.name} (Middle = JACKPOT)` : s.name,
    odds: `${s.weight}% / reel`,
    payout:
      s.id === 'palace_raccoon'
        ? `JACKPOT / ${s.threeMatchMult}x (2x=${s.twoMatchMult}x)`
        : `${s.threeMatchMult}x${s.twoMatchMult > 0 ? ` (2x=${s.twoMatchMult}x)` : ''}`,
  })),
};

// ============================================================================
// 10. DUMPSTER CLAW MACHINE (Late-Game Lv. 12)
// ============================================================================
export interface ClawPrize {
  id: string;
  name: string;
  xPct: number; // 12..88
  multiplier: number;
  baseGrabChance: number; // when centered
  color: string;
}

export const CLAW_PRIZES: readonly ClawPrize[] = [
  { id: 'tin', name: 'Shiny Tin Can', xPct: 16, multiplier: 1.5, baseGrabChance: 0.26, color: '#94A3B8' },
  { id: 'cap', name: 'Gold Cap Roll', xPct: 33, multiplier: 2.4, baseGrabChance: 0.16, color: '#FACC15' },
  { id: 'idol', name: 'Golden Raccoon Idol', xPct: 50, multiplier: 10.0, baseGrabChance: 0.035, color: '#F59E0B' },
  { id: 'watch', name: 'Alley Pocket Watch', xPct: 67, multiplier: 3.5, baseGrabChance: 0.11, color: '#38BDF8' },
  { id: 'diamond', name: 'Crystal Trash Bag', xPct: 84, multiplier: 5.5, baseGrabChance: 0.07, color: '#F472B6' },
];

export function resolveClawDrop(
  clawXPct: number,
  rng: () => number = Math.random,
): {
  targetPrize: ClawPrize | null;
  distancePct: number;
  grabChance: number;
  caught: boolean;
  multiplier: number;
} {
  let nearest: ClawPrize | null = null;
  let bestDist = Infinity;
  for (const prize of CLAW_PRIZES) {
    const dist = Math.abs(clawXPct - prize.xPct);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = prize;
    }
  }
  if (!nearest || bestDist > 9) {
    return { targetPrize: null, distancePct: bestDist, grabChance: 0, caught: false, multiplier: 0 };
  }

  const accuracy = Math.max(0, 1 - bestDist / 9);
  const grabChance = Math.round(nearest.baseGrabChance * (0.45 + 0.55 * accuracy) * 1000) / 1000;
  const caught = rng() < grabChance;
  return {
    targetPrize: nearest,
    distancePct: Math.round(bestDist * 10) / 10,
    grabChance,
    caught,
    multiplier: caught ? nearest.multiplier : 0,
  };
}

export const CLAW_ODDS: GameOddsSummary = {
  title: 'Dumpster Claw',
  rtpLabel: '35%–39% Rigged Arcade Crane',
  rules: [
    'Use Left/Right arrows (or on-screen buttons) to aim the shaky crane over an alley prize.',
    'Press DROP (or Space) — dead-center alignment is needed just to reach max loose-prong grip!',
    'Arcade springs are super weak: even dead-center catches slip most of the time.',
  ],
  payoutRows: CLAW_PRIZES.map((p) => ({
    label: p.name,
    odds: `Up to ${(p.baseGrabChance * 100).toFixed(1)}% grip`,
    payout: `${p.multiplier}x`,
  })),
};
