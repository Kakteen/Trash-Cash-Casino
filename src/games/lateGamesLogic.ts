import { getCapLuckProfile } from '../game/progression';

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
export const COIN_WIN_PROBABILITY = 0.48;

export function getCoinWinProbability(bankrollCaps?: number, luckMultiplier = 1): number {
  if (luckMultiplier < 0) return 0.02;

  let baseProb: number;
  if (bankrollCaps === undefined) {
    baseProb = COIN_WIN_PROBABILITY;
  } else {
    const { heat } = getCapLuckProfile(bankrollCaps);
    // Realistic coin flip: 53.0% when low on caps -> ~50% mid-stack -> 47.0% when stacked
    baseProb = 0.53 - 0.06 * heat;
  }

  if (luckMultiplier > 1) {
    const lossProb = (1 - baseProb) / luckMultiplier;
    return Math.round(Math.min(0.98, 1 - lossProb) * 1000) / 1000;
  }

  return Math.round(baseProb * 1000) / 1000;
}

export function getCoinStreakMultiplier(streak: number): number {
  if (streak <= 0) return 0;
  return Math.pow(2, Math.min(COIN_MAX_STREAK, Math.floor(streak)));
}

export function flipCoin(
  pick: CoinSide,
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): { result: CoinSide; won: boolean } {
  const winProb = getCoinWinProbability(bankrollCaps, luckMultiplier);
  const won = rng() < winProb;
  const result: CoinSide = won ? pick : pick === 'heads' ? 'tails' : 'heads';
  return { result, won };
}

export function getCoinFlipOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const p = getCoinWinProbability(bankrollCaps, luckMultiplier);
  const rtp = p * 2 * 100;
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Double or Nothing',
    rtpLabel: `${rtp.toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Pick Heads (Raccoon Crown) or Tails (Bottle Cap) and flip Benny’s slightly bent alley cap.',
      `Current call win rate: ${(p * 100).toFixed(1)}% per flip (realistic ~47%–53% coin odds, or boosted by Raccoon Luck).`,
      'Cash Out after any win to bank Caps, or let it ride up to 32x!',
    ],
    payoutRows: [1, 2, 3, 4, 5].map((step) => ({
      label: step === 5 ? '5 Wins (Max Auto-Cash)' : `${step} Win${step > 1 ? 's' : ''} in a Row`,
      odds: `${(Math.pow(p, step) * 100).toFixed(step >= 4 ? 3 : 2)}%`,
      payout: `${Math.pow(2, step)}x`,
    })),
  };
}

export const COIN_FLIP_ODDS: GameOddsSummary = getCoinFlipOddsSummary();

// ============================================================================
// 2. TRASH BAG MINES
// ============================================================================
export const MINES_GRID_SIZE = 25;
export const MINES_COUNTS = [2, 3, 5, 7, 10, 12] as const;
export type MinesCount = (typeof MINES_COUNTS)[number];

export function getMinesCountForBet(bet: number): MinesCount {
  const safeBet = Math.max(0, Number.isFinite(bet) ? bet : 0);
  if (safeBet <= 5) return 2;
  if (safeBet <= 15) return 3;
  if (safeBet <= 35) return 5;
  if (safeBet <= 75) return 7;
  if (safeBet <= 150) return 10;
  return 12;
}

export function getMinesWinProbability(mineCount: number, safeReveals: number): number {
  if (safeReveals <= 0) return 1;
  if (safeReveals > MINES_GRID_SIZE - mineCount) return 0;
  let prob = 1;
  for (let i = 0; i < safeReveals; i++) {
    prob *= (MINES_GRID_SIZE - mineCount - i) / (MINES_GRID_SIZE - i);
  }
  return prob;
}

export function getMinesMultiplier(
  mineCount: number,
  safeReveals: number,
  bankrollCaps?: number,
  luckMultiplier = 1,
): number {
  if (safeReveals <= 0) return 1;
  const prob = getMinesWinProbability(mineCount, safeReveals);
  if (prob <= 0) return 0;
  const houseRtp =
    bankrollCaps === undefined
      ? luckMultiplier < 0
        ? 0.01
        : 0.45 * luckMultiplier
      : getCapLuckProfile(bankrollCaps, luckMultiplier).rtpTarget;
  return Math.max(1.01, Math.round((houseRtp / prob) * 100) / 100);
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

export function getMinesOddsSummary(
  mineCount: MinesCount,
  bankrollCaps?: number,
  luckMultiplier = 1,
): GameOddsSummary {
  const houseRtp =
    bankrollCaps === undefined
      ? luckMultiplier < 0
        ? 0.01
        : 0.45 * luckMultiplier
      : getCapLuckProfile(bankrollCaps, luckMultiplier).rtpTarget;
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Trash Bag Mines',
    rtpLabel: `${(houseRtp * 100).toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Skunk count (2, 3, 5, 7, 10, or 12) automatically scales with your bet amount (or switch off Auto to pick manually).',
      'Open bags to uncover shiny golden caps; payout multipliers scale with your current Cap stash and skunk count.',
      'Hit Cash Out before uncovering a skunk to keep your winnings!',
    ],
    payoutRows: [1, 2, 3, 5, 8]
      .filter((k) => k <= MINES_GRID_SIZE - mineCount)
      .map((k) => ({
        label: `${k} Safe Bag${k > 1 ? 's' : ''} (${mineCount} Skunk${mineCount > 1 ? 's' : ''})`,
        odds: `${(getMinesWinProbability(mineCount, k) * 100).toFixed(2)}%`,
        payout: `${getMinesMultiplier(mineCount, k, bankrollCaps, luckMultiplier).toFixed(2)}x`,
      })),
  };
}

// ============================================================================
// 3. CAP PLINKO
// ============================================================================
export const PLINKO_ROWS = 8;
export const PLINKO_MULTIPLIERS = [6, 1.3, 0.5, 0.25, 0.15, 0.25, 0.5, 1.3, 6] as const;
export const PLINKO_WEIGHTS = [1, 8, 28, 56, 70, 56, 28, 8, 1] as const;

export function getPlinkoOutwardBias(bankrollCaps?: number, luckMultiplier = 1): number {
  if (luckMultiplier < 0) return -0.46;
  if (luckMultiplier > 1) {
    return Math.round(Math.min(0.47, 0.29 + 0.02 * (luckMultiplier - 1)) * 1000) / 1000;
  }
  if (bankrollCaps === undefined) return 0;
  const { heat } = getCapLuckProfile(bankrollCaps);
  // +0.29 outward push at heat=0 (~140% RTP) -> +0.25 at 500 Caps (~120% RTP) -> +0.06 at heat=1 (~52% RTP)
  return Math.round((0.29 * (1 - heat) + 0.06 * heat) * 1000) / 1000;
}

export function getPlinkoBucketProbabilities(bankrollCaps?: number, luckMultiplier = 1): number[] {
  const bias = getPlinkoOutwardBias(bankrollCaps, luckMultiplier);
  let dist = [1];
  for (let r = 0; r < PLINKO_ROWS; r++) {
    const next = new Array<number>(r + 2).fill(0);
    for (let c = 0; c <= r; c++) {
      const p = dist[c];
      if (p <= 0) continue;
      let pRight = 0.5;
      if (c * 2 < r) pRight = 0.5 - bias;
      else if (c * 2 > r) pRight = 0.5 + bias;
      const maxEdge = luckMultiplier > 1 ? 0.97 : luckMultiplier < 0 ? 0.96 : 0.92;
      pRight = Math.max(1 - maxEdge, Math.min(maxEdge, pRight));
      next[c] += p * (1 - pRight);
      next[c + 1] += p * pRight;
    }
    dist = next;
  }
  return dist;
}

export function dropPlinkoBall(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): {
  directions: Array<-1 | 1>;
  bucketIndex: number;
  multiplier: number;
} {
  const bias = getPlinkoOutwardBias(bankrollCaps, luckMultiplier);
  const maxEdge = luckMultiplier > 1 ? 0.97 : luckMultiplier < 0 ? 0.96 : 0.92;
  const directions: Array<-1 | 1> = [];
  let rights = 0;
  for (let r = 0; r < PLINKO_ROWS; r++) {
    let pRight = 0.5;
    if (rights * 2 < r) pRight = 0.5 - bias;
    else if (rights * 2 > r) pRight = 0.5 + bias;
    pRight = Math.max(1 - maxEdge, Math.min(maxEdge, pRight));

    const goRight = rng() >= 1 - pRight;
    directions.push(goRight ? 1 : -1);
    if (goRight) rights += 1;
  }
  return {
    directions,
    bucketIndex: rights,
    multiplier: PLINKO_MULTIPLIERS[rights],
  };
}

export function computePlinkoRtpPercent(bankrollCaps?: number, luckMultiplier = 1): number {
  const probs = getPlinkoBucketProbabilities(bankrollCaps, luckMultiplier);
  let ev = 0;
  for (let i = 0; i < PLINKO_MULTIPLIERS.length; i++) {
    ev += probs[i] * PLINKO_MULTIPLIERS[i];
  }
  return ev * 100;
}

export function getPlinkoOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const probs = getPlinkoBucketProbabilities(bankrollCaps, luckMultiplier);
  const rtp = computePlinkoRtpPercent(bankrollCaps, luckMultiplier);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Cap Plinko',
    rtpLabel: `${rtp.toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Drop a Bottle Cap from the top of the 8-row rusty nail board anytime.',
      'When your Caps are low, bent edge nails kick toward 6x slots; when rich, center magnets drag caps inward.',
      'Press Space or click Drop Cap to launch multiple caps at once!',
    ],
    payoutRows: PLINKO_MULTIPLIERS.map((mult, idx) => ({
      label: `Slot ${idx + 1}`,
      odds: `${(probs[idx] * 100).toFixed(2)}%`,
      payout: `${mult}x`,
    })),
  };
}

export const PLINKO_ODDS: GameOddsSummary = getPlinkoOddsSummary();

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

export function getWheelWedgeWeights(bankrollCaps?: number, luckMultiplier = 1): number[] {
  if (bankrollCaps === undefined && luckMultiplier === 1) {
    return WHEEL_WEDGES.map(() => 1);
  }
  if (luckMultiplier < 0) {
    return WHEEL_WEDGES.map((w) => (w.multiplier === 0 ? 28 : 0.15));
  }
  const safeCaps = bankrollCaps ?? 500;
  const { heat } = getCapLuckProfile(safeCaps, luckMultiplier);
  const payingWeight = (1.45 + 14.0 * Math.pow(1 - heat, 1.8)) * Math.max(1, luckMultiplier);
  const bustWeight = luckMultiplier > 1 ? 0.02 : 1.05 - 0.45 * (1 - heat);
  return WHEEL_WEDGES.map((w) => {
    if (w.multiplier === 0) return bustWeight;
    if (luckMultiplier > 1) {
      return w.multiplier >= 3 ? payingWeight * Math.max(12, luckMultiplier * 2) : payingWeight;
    }
    return payingWeight;
  });
}

export function spinWheelLid(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): {
  wedgeIndex: number;
  wedge: WheelWedge;
} {
  if (bankrollCaps === undefined && luckMultiplier === 1) {
    const wedgeIndex = Math.floor(rng() * WHEEL_WEDGES.length);
    return { wedgeIndex, wedge: WHEEL_WEDGES[wedgeIndex] };
  }
  const weights = getWheelWedgeWeights(bankrollCaps, luckMultiplier);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < WHEEL_WEDGES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return { wedgeIndex: i, wedge: WHEEL_WEDGES[i] };
    }
  }
  return { wedgeIndex: WHEEL_WEDGES.length - 1, wedge: WHEEL_WEDGES[WHEEL_WEDGES.length - 1] };
}

export function computeWheelRtpPercent(bankrollCaps?: number, luckMultiplier = 1): number {
  const weights = getWheelWedgeWeights(bankrollCaps, luckMultiplier);
  const total = weights.reduce((a, b) => a + b, 0);
  let ev = 0;
  for (let i = 0; i < WHEEL_WEDGES.length; i++) {
    ev += (weights[i] / total) * WHEEL_WEDGES[i].multiplier;
  }
  return ev * 100;
}

export function getWheelOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const weights = getWheelWedgeWeights(bankrollCaps, luckMultiplier);
  const total = weights.reduce((a, b) => a + b, 0);
  const rtp = computeWheelRtpPercent(bankrollCaps, luckMultiplier);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  const bustProb = WHEEL_WEDGES.reduce(
    (sum, w, i) => (w.multiplier === 0 ? sum + weights[i] / total : sum),
    0,
  );
  const paying = WHEEL_WEDGES.map((w, i) => ({ w, prob: weights[i] / total })).filter(
    (entry) => entry.w.multiplier > 0,
  );

  return {
    title: 'Trash Lid Wheel',
    rtpLabel: `${rtp.toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Spin the 12-wedge hand-painted galvanized trash can lid.',
      '4 wedges pay (up to 3x KING) while 8 wedges are BUST. Low-Cap runs magnetize paying wedges!',
      'Wait for the clacker to stop cleanly to collect your payout.',
    ],
    payoutRows: [
      ...paying.map(({ w, prob }) => ({
        label: `${w.label} (1 wedge)`,
        odds: `${(prob * 100).toFixed(2)}%`,
        payout: `${w.multiplier}x`,
      })),
      {
        label: 'BUST (8 wedges)',
        odds: `${(bustProb * 100).toFixed(2)}%`,
        payout: '0x',
      },
    ],
  };
}

export const WHEEL_ODDS: GameOddsSummary = getWheelOddsSummary();

// ============================================================================
// 5. PIGEON CRASH
// ============================================================================
export function getCrashInstantDropProb(bankrollCaps?: number, luckMultiplier = 1): number {
  if (luckMultiplier < 0) return 0.92;
  const base =
    bankrollCaps === undefined
      ? 0.62
      : 0.05 + 0.4 * getCapLuckProfile(bankrollCaps, luckMultiplier).heat;
  const scaled = luckMultiplier > 1 ? base / luckMultiplier : base;
  return Math.round(scaled * 1000) / 1000;
}

export function sampleCrashPoint(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): number {
  const u = Math.min(0.999999, Math.max(0, rng()));
  const instantDrop = getCrashInstantDropProb(bankrollCaps, luckMultiplier);
  if (u < instantDrop) return 1.0;
  const tailScale = 1 - instantDrop;
  const luckScale = luckMultiplier > 1 ? 1 + (luckMultiplier - 1) * 0.35 : 1;
  const raw = (tailScale / (1 - u)) * luckScale;
  return Math.min(100, Math.max(1.0, Math.floor(raw * 100) / 100));
}

export function computeCrashPayout(wager: number, multiplier: number, frenzyMultiplier = 1): number {
  return Math.round(wager * multiplier * frenzyMultiplier);
}

export function getCrashOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const instantDrop = getCrashInstantDropProb(bankrollCaps, luckMultiplier);
  const tail = 1 - instantDrop;
  const luckScale = luckMultiplier > 1 ? 1 + (luckMultiplier - 1) * 0.35 : 1;
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Pigeon Crash',
    rtpLabel: `${(tail * luckScale * 100).toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Place your bet and launch the terrified alley pigeon skyward.',
      `${(instantDrop * 100).toFixed(1)}% of flights drop their bagel at 1.00x right now — much steadier when low on Caps!`,
      'Optional Auto Cashout target lets you lock in exits automatically.',
    ],
    payoutRows: [
      { label: 'Reach 1.50x', odds: `${Math.min(99.5, ((tail * luckScale) / 1.5) * 100).toFixed(2)}%`, payout: '1.50x' },
      { label: 'Reach 2.00x', odds: `${Math.min(99.5, ((tail * luckScale) / 2.0) * 100).toFixed(2)}%`, payout: '2.00x' },
      { label: 'Reach 5.00x', odds: `${Math.min(99.5, ((tail * luckScale) / 5.0) * 100).toFixed(2)}%`, payout: '5.00x' },
      { label: 'Reach 10.00x', odds: `${Math.min(99.5, ((tail * luckScale) / 10.0) * 100).toFixed(2)}%`, payout: '10.00x' },
      { label: 'Instant Drop (1.00x)', odds: `${(instantDrop * 100).toFixed(2)}%`, payout: '0x' },
    ],
  };
}

export const CRASH_ODDS: GameOddsSummary = getCrashOddsSummary();

// ============================================================================
// 6. ALLEY VIDEO POKER (Cap-adaptive Jacks+ / Two Pair+)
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
  | 'Jacks or Better'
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

export function isJacksOrBetterEnabled(bankrollCaps?: number, luckMultiplier = 1): boolean {
  if (luckMultiplier < 0) return false;
  if (luckMultiplier > 1) return true;
  if (bankrollCaps === undefined) return false;
  return getCapLuckProfile(bankrollCaps, luckMultiplier).heat < 0.72;
}

export function getVideoPokerPaytable(
  bankrollCaps?: number,
  luckMultiplier = 1,
): ReadonlyArray<{ name: PokerHandName; multiplier: number }> {
  if (!isJacksOrBetterEnabled(bankrollCaps, luckMultiplier)) {
    return VIDEO_POKER_PAYTABLE;
  }
  return [...VIDEO_POKER_PAYTABLE, { name: 'Jacks or Better', multiplier: 1 }];
}

function shuffleRawDeck(rng: () => number): PlayingCard[] {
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

function scoreDeckPotential(deck: readonly PlayingCard[]): number {
  const first5 = deck.slice(0, 5);
  const ev = evaluateVideoPokerHand(first5, 0).multiplier;
  const ranks = new Map<number, number>();
  const suits = new Map<CardSuit, number>();
  for (const c of deck.slice(0, 8)) {
    ranks.set(c.rank, (ranks.get(c.rank) ?? 0) + 1);
    suits.set(c.suit, (suits.get(c.suit) ?? 0) + 1);
  }
  let pairCluster = 0;
  for (const [rank, count] of ranks) {
    if (count >= 2) pairCluster += count * (rank >= 11 ? 2 : 1);
  }
  const maxSuit = Math.max(...Array.from(suits.values()));
  return ev * 5 + pairCluster + (maxSuit >= 4 ? 3 : 0);
}

export function createShuffledDeck(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): PlayingCard[] {
  if (bankrollCaps === undefined && luckMultiplier === 1) {
    return shuffleRawDeck(rng);
  }
  if (luckMultiplier < 0) {
    const candidates = Array.from({ length: 6 }, () => shuffleRawDeck(rng));
    candidates.sort((a, b) => scoreDeckPotential(a) - scoreDeckPotential(b));
    return candidates[0];
  }
  const safeCaps = bankrollCaps ?? 500;
  const { heat } = getCapLuckProfile(safeCaps, luckMultiplier);
  const candidateCount = luckMultiplier > 1 ? Math.min(20, 2 * Math.round(luckMultiplier)) : 3;
  const candidates = Array.from({ length: candidateCount }, () => shuffleRawDeck(rng));
  candidates.sort((a, b) => scoreDeckPotential(b) - scoreDeckPotential(a));

  if (luckMultiplier > 1 || heat < 0.45) return candidates[0];
  if (heat < 0.8) return candidates[1];
  return candidates[2];
}

export function formatCardRank(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

export function evaluateVideoPokerHand(
  hand: readonly PlayingCard[],
  bankrollCaps?: number,
  luckMultiplier = 1,
): {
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
  if (entries[0][1] === 2) {
    if (entries[0][0] >= 11 && isJacksOrBetterEnabled(bankrollCaps, luckMultiplier)) {
      return { name: 'Jacks or Better', multiplier: 1 };
    }
    return { name: 'One Pair', multiplier: 0 };
  }
  return { name: 'High Card', multiplier: 0 };
}

export function getVideoPokerOddsSummary(
  bankrollCaps?: number,
  luckMultiplier = 1,
): GameOddsSummary {
  const jacksActive = isJacksOrBetterEnabled(bankrollCaps, luckMultiplier);
  const paytable = getVideoPokerPaytable(bankrollCaps, luckMultiplier);
  const profile =
    bankrollCaps !== undefined ? getCapLuckProfile(bankrollCaps, luckMultiplier) : null;
  const rtpText =
    profile === null
      ? '~42.0% Cutthroat Optimal RTP'
      : `~${(profile.rtpTarget * 96).toFixed(1)}% Current RTP · ${profile.tierLabel}`;

  return {
    title: 'Alley Video Poker',
    rtpLabel: rtpText,
    rules: [
      'Deal 5 cards from a 52-card alley deck.',
      'Click cards (or press keys 1–5) to toggle HOLD on cards you want to keep.',
      jacksActive
        ? 'Low-Cap Perk Active: Jacks or Better (J, Q, K, A pair) pays 1x! Above ~4,400 Caps, Two Pair+ is required.'
        : 'High-Cap Squeeze: Single pairs pay NOTHING — Two Pair (1x) or higher wins!',
    ],
    payoutRows: [
      ...paytable.map((row) => ({
        label: row.name,
        odds:
          row.name === 'Jacks or Better'
            ? '~21% (Low-Cap Active)'
            : row.name === 'Two Pair'
              ? '~12.9%'
              : row.name === 'Three of a Kind'
                ? '~7.4%'
                : '52-card draw',
        payout: `${row.multiplier}x`,
      })),
      {
        label: jacksActive ? 'Low Pair (2–10) / High Card' : 'One Pair / High Card',
        odds: jacksActive ? '~55% of hands' : '~75% of hands',
        payout: '0x',
      },
    ],
  };
}

export const VIDEO_POKER_ODDS: GameOddsSummary = getVideoPokerOddsSummary();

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

export function getSnailPayoutScale(bankrollCaps?: number, luckMultiplier = 1): number {
  if (bankrollCaps === undefined && luckMultiplier === 1) return 1;
  if (luckMultiplier < 0) return 0.35;
  const safeCaps = bankrollCaps ?? 500;
  const { heat } = getCapLuckProfile(safeCaps, luckMultiplier);
  const baseScale = 2.05 - 0.85 * heat;
  const luckBoost = luckMultiplier > 1 ? 1 + (luckMultiplier - 1) * 0.25 : 1;
  return Math.round(baseScale * luckBoost * 100) / 100;
}

export function getEffectiveSnailMultipliers(
  snail: SnailRacer,
  bankrollCaps?: number,
  luckMultiplier = 1,
): { winMultiplier: number; placeMultiplier: number } {
  const scale = getSnailPayoutScale(bankrollCaps, luckMultiplier);
  return {
    winMultiplier: Math.round(snail.winMultiplier * scale * 10) / 10,
    placeMultiplier: Math.round(snail.placeMultiplier * scale * 10) / 10,
  };
}

export function sampleSnailRaceOrder(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  favoredSnailId?: number,
  luckMultiplier = 1,
): number[] {
  const heat =
    bankrollCaps !== undefined ? getCapLuckProfile(bankrollCaps, luckMultiplier).heat : null;
  const pool = SNAIL_RACERS.map((s) => {
    let w = s.weight;
    if (favoredSnailId !== undefined && s.id === favoredSnailId) {
      if (luckMultiplier < 0) {
        w *= 0.08;
      } else if (luckMultiplier > 1) {
        w *= 2.15 * luckMultiplier;
      } else if (heat !== null) {
        const biasFactor = heat <= 0.5 ? 2.15 - heat : Math.max(0.95, 1.0 - (heat - 0.5) * 0.1);
        w *= biasFactor;
      }
    }
    return { id: s.id, weight: w };
  });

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
  bankrollCaps?: number;
  luckMultiplier?: number;
}): { won: boolean; multiplier: number; payout: number } {
  const snail = SNAIL_RACERS.find((s) => s.id === params.snailId);
  if (!snail) return { won: false, multiplier: 0, payout: 0 };
  const rank = params.finishOrder.indexOf(params.snailId);
  const won = params.betType === 'win' ? rank === 0 : rank >= 0 && rank <= 1;
  const eff = getEffectiveSnailMultipliers(snail, params.bankrollCaps, params.luckMultiplier ?? 1);
  const mult = won
    ? params.betType === 'win'
      ? eff.winMultiplier
      : eff.placeMultiplier
    : 0;
  const payout = won ? Math.round(params.wager * mult * (params.frenzyMultiplier ?? 1)) : 0;
  return { won, multiplier: mult, payout };
}

export function computeSnailWinRtpPercent(bankrollCaps?: number, luckMultiplier = 1): number {
  const scale = getSnailPayoutScale(bankrollCaps, luckMultiplier);
  const heat =
    bankrollCaps !== undefined ? getCapLuckProfile(bankrollCaps, luckMultiplier).heat : null;
  const biasFactor =
    luckMultiplier < 0
      ? 0.08
      : luckMultiplier > 1
        ? 2.15 * luckMultiplier
        : heat === null
          ? 1
          : heat <= 0.5
            ? 2.15 - heat
            : Math.max(0.95, 1.0 - (heat - 0.5) * 0.1);
  const sum = SNAIL_RACERS.reduce((acc, s) => {
    const adjWeight = s.weight * biasFactor;
    const normTotal = 100 - s.weight + adjWeight;
    return acc + (adjWeight / normTotal) * s.winMultiplier * scale;
  }, 0);
  return (sum / SNAIL_RACERS.length) * 100;
}

export function getSnailOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const rtp = computeSnailWinRtpPercent(bankrollCaps, luckMultiplier);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Midnight Snail Race',
    rtpLabel: `${rtp.toFixed(1)}% Current Win RTP${tier}`,
    rules: [
      'Pick 1 of 5 neon alley snails and bet WIN (1st place) or PLACE (1st or 2nd).',
      'Track odds and payouts boost your underdog when low on Caps, while Benny’s track rake squeezes high-Cap players.',
    ],
    payoutRows: SNAIL_RACERS.map((s) => {
      const eff = getEffectiveSnailMultipliers(s, bankrollCaps, luckMultiplier);
      return {
        label: `${s.name} (${s.quirk})`,
        odds: `${s.weight}% Base Win`,
        payout: `${eff.winMultiplier}x Win / ${eff.placeMultiplier}x Place`,
      };
    }),
  };
}

export const SNAIL_RACE_ODDS: GameOddsSummary = getSnailOddsSummary();

// ============================================================================
// 8. HUBCAP ROULETTE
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

export function getRouletteEvenBetWinProb(bankrollCaps?: number, luckMultiplier = 1): number {
  if (bankrollCaps === undefined && luckMultiplier === 1) return 18 / 37;
  const { rtpTarget } = getCapLuckProfile(bankrollCaps ?? 500, luckMultiplier);
  const cap = luckMultiplier > 1 ? 0.95 : 0.57;
  const floor = luckMultiplier < 0 ? 0.01 : 0.18;
  return Math.max(floor, Math.min(cap, rtpTarget / 2));
}

export function spinRouletteWheel(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  favoredBetKey?: RouletteBetKey,
  luckMultiplier = 1,
): {
  pocketIndex: number;
  number: number;
  color: RouletteColor;
} {
  if ((bankrollCaps === undefined && luckMultiplier === 1) || !favoredBetKey) {
    const u = Math.min(0.999999, Math.max(0, rng()));
    const pocketIndex = Math.floor(u * ROULETTE_WHEEL_ORDER.length);
    const number = ROULETTE_WHEEL_ORDER[pocketIndex];
    return { pocketIndex, number, color: getRouletteColor(number) };
  }

  const betDef = ROULETTE_BETS.find((b) => b.key === favoredBetKey);
  if (!betDef) {
    return spinRouletteWheel(rng);
  }

  const { rtpTarget } = getCapLuckProfile(bankrollCaps ?? 500, luckMultiplier);
  const winCount = ROULETTE_WHEEL_ORDER.filter((n) => betDef.matches(n)).length;
  const lossCount = ROULETTE_WHEEL_ORDER.length - winCount;

  // Target exact win probability = rtpTarget / payoutMultiplier (clamped cleanly)
  const maxProb = luckMultiplier > 1 ? 0.95 : 0.72;
  const targetWinProb = Math.min(
    maxProb,
    Math.max(0.008, rtpTarget / betDef.payoutMultiplier),
  );
  const winPocketWeight = targetWinProb / winCount;
  const lossPocketWeight = (1 - targetWinProb) / lossCount;

  const weights = ROULETTE_WHEEL_ORDER.map((n) => {
    if (betDef.matches(n)) return winPocketWeight;
    if (n === 0) return lossPocketWeight * (rtpTarget < 0.7 ? 2.4 : 0.45);
    return lossPocketWeight;
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < ROULETTE_WHEEL_ORDER.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      const number = ROULETTE_WHEEL_ORDER[i];
      return { pocketIndex: i, number, color: getRouletteColor(number) };
    }
  }
  const lastIdx = ROULETTE_WHEEL_ORDER.length - 1;
  return {
    pocketIndex: lastIdx,
    number: ROULETTE_WHEEL_ORDER[lastIdx],
    color: getRouletteColor(ROULETTE_WHEEL_ORDER[lastIdx]),
  };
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

export function getRouletteOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const profile =
    bankrollCaps !== undefined ? getCapLuckProfile(bankrollCaps, luckMultiplier) : null;
  const rtpPct = profile === null ? 97.3 : profile.rtpTarget * 100;
  const maxProbPct = luckMultiplier > 1 ? 95 : 72;
  const evenPct = Math.min(maxProbPct, rtpPct / 2).toFixed(2);
  const dozenPct = Math.min(maxProbPct, rtpPct / 3).toFixed(2);
  const straightPct = Math.min(maxProbPct, rtpPct / 36).toFixed(2);
  const tier = profile !== null ? ` · ${profile.tierLabel}` : '';

  return {
    title: 'Hubcap Roulette',
    rtpLabel: `${rtpPct.toFixed(1)}% Current RTP${tier}`,
    rules: [
      '37-pocket chrome hubcap wheel (numbers 0–36) with one green pocket.',
      'Benny’s magnetic hubcap spins hotter when low on Caps and leans harder toward the house as your stash grows.',
      'Pick Red/Black, Even/Odd, Halves (2x), Dozens (3x), or Straight 7 / 13 / 21 (36x).',
    ],
    payoutRows: [
      { label: 'Red / Black / Even / Odd / Halves', odds: `${evenPct}%`, payout: '2x' },
      { label: 'Dozens (1–12, 13–24, 25–36)', odds: `${dozenPct}%`, payout: '3x' },
      { label: 'Straight (Lucky 7, Alley 13, Lucky 21)', odds: `${straightPct}%`, payout: '36x' },
    ],
  };
}

export const ROULETTE_ODDS: GameOddsSummary = getRouletteOddsSummary();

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

const PALACE_HOT_WEIGHTS: Record<PalaceSymbolId, number> = {
  bronze_cap: 7,
  velvet_die: 10,
  golden_chalice: 15,
  emerald_ring: 21,
  royal_crown: 25,
  palace_raccoon: 22,
};

const PALACE_COLD_WEIGHTS: Record<PalaceSymbolId, number> = {
  bronze_cap: 15,
  velvet_die: 18,
  golden_chalice: 20,
  emerald_ring: 19,
  royal_crown: 17,
  palace_raccoon: 11,
};

const PALACE_MEGA_LUCK_SCALE: Record<PalaceSymbolId, number> = {
  bronze_cap: 0.2,
  velvet_die: 0.3,
  golden_chalice: 0.8,
  emerald_ring: 2.2,
  royal_crown: 4.0,
  palace_raccoon: 6.5,
};

const PALACE_CURSED_WEIGHTS: Record<PalaceSymbolId, number> = {
  bronze_cap: 36,
  velvet_die: 34,
  golden_chalice: 20,
  emerald_ring: 7,
  royal_crown: 2.5,
  palace_raccoon: 0.5,
};

export function getPalaceSymbolsForCaps(
  bankrollCaps?: number,
  luckMultiplier = 1,
): PalaceSymbolDef[] {
  if (bankrollCaps === undefined && luckMultiplier === 1) {
    return PALACE_SYMBOLS.map((s) => ({ ...s }));
  }
  if (luckMultiplier < 0) {
    return PALACE_SYMBOLS.map((s) => ({
      ...s,
      weight: PALACE_CURSED_WEIGHTS[s.id],
      threeMatchMult: Math.max(0.1, Math.round(s.threeMatchMult * 0.18 * 10) / 10),
      twoMatchMult: 0,
    }));
  }
  const { heat } = getCapLuckProfile(bankrollCaps ?? 500, luckMultiplier);
  const coldMix = Math.pow(heat, 1.55);
  const luckScale = luckMultiplier > 1 ? Math.min(10, luckMultiplier) / 10 : 0;
  return PALACE_SYMBOLS.map((s) => {
    const hot = PALACE_HOT_WEIGHTS[s.id];
    const cold = PALACE_COLD_WEIGHTS[s.id];
    let weight = hot + (cold - hot) * coldMix;
    if (luckScale > 0) {
      const megaWeight = hot * PALACE_MEGA_LUCK_SCALE[s.id];
      weight = weight + (megaWeight - weight) * luckScale;
    }
    return { ...s, weight: Math.round(weight * 100) / 100 };
  });
}

export const PALACE_PAYLINES: ReadonlyArray<{ id: number; name: string; rows: [number, number, number] }> = [
  { id: 0, name: 'Middle Crown', rows: [1, 1, 1] },
  { id: 1, name: 'Top Tier', rows: [0, 0, 0] },
  { id: 2, name: 'Bottom Vault', rows: [2, 2, 2] },
  { id: 3, name: 'Gold Diagonal ↘', rows: [0, 1, 2] },
  { id: 4, name: 'Gold Diagonal ↗', rows: [2, 1, 0] },
];

function pickPalaceSymbol(rng: () => number, symbols: readonly PalaceSymbolDef[]): PalaceSymbolId {
  const total = symbols.reduce((s, d) => s + d.weight, 0);
  let r = rng() * total;
  for (const sym of symbols) {
    r -= sym.weight;
    if (r <= 0) return sym.id;
  }
  return symbols[symbols.length - 1].id;
}

export function spinPalaceSlots(params: {
  wager: number;
  progressiveJackpot: number;
  frenzyMultiplier?: number;
  rng?: () => number;
  bankrollCaps?: number;
  luckMultiplier?: number;
}): {
  grid: [PalaceSymbolId[], PalaceSymbolId[], PalaceSymbolId[]];
  winningLines: Array<{ lineId: number; lineName: string; symbol: PalaceSymbolId; count: 2 | 3; payout: number }>;
  totalPayout: number;
  progressiveWon: boolean;
} {
  const rng = params.rng ?? Math.random;
  const symbols = getPalaceSymbolsForCaps(params.bankrollCaps, params.luckMultiplier ?? 1);
  const grid: [PalaceSymbolId[], PalaceSymbolId[], PalaceSymbolId[]] = [
    [pickPalaceSymbol(rng, symbols), pickPalaceSymbol(rng, symbols), pickPalaceSymbol(rng, symbols)],
    [pickPalaceSymbol(rng, symbols), pickPalaceSymbol(rng, symbols), pickPalaceSymbol(rng, symbols)],
    [pickPalaceSymbol(rng, symbols), pickPalaceSymbol(rng, symbols), pickPalaceSymbol(rng, symbols)],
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
    const def = symbols.find((s) => s.id === a)!;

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

export function computePalaceBaseRtpPercent(bankrollCaps?: number, luckMultiplier = 1): number {
  const symbols = getPalaceSymbolsForCaps(bankrollCaps, luckMultiplier);
  const totalW = symbols.reduce((s, d) => s + d.weight, 0);
  let lineEv = 0;
  for (const sym of symbols) {
    const p = sym.weight / totalW;
    lineEv += Math.pow(p, 3) * sym.threeMatchMult;
    if (sym.twoMatchMult > 0) {
      lineEv += p * p * (1 - p) * sym.twoMatchMult;
    }
  }
  return lineEv * PALACE_PAYLINES.length * 100;
}

export function getPalaceOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const symbols = getPalaceSymbolsForCaps(bankrollCaps, luckMultiplier);
  const totalW = symbols.reduce((s, d) => s + d.weight, 0);
  const baseRtp = computePalaceBaseRtpPercent(bankrollCaps, luckMultiplier);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Golden Palace Progressive',
    rtpLabel: `${baseRtp.toFixed(1)}% Base + Progressive${tier}`,
    rules: [
      '5 active paylines on the Golden Trash Palace high-roller cabinet.',
      '10% of every bet across the casino feeds the live Progressive Jackpot!',
      'Land 3 King Bennys across the Middle Crown payline to win the ENTIRE Progressive Jackpot!',
    ],
    payoutRows: [...symbols].reverse().map((s) => ({
      label: s.id === 'palace_raccoon' ? `${s.name} (Middle = JACKPOT)` : s.name,
      odds: `${((s.weight / totalW) * 100).toFixed(1)}% / reel`,
      payout:
        s.id === 'palace_raccoon'
          ? `JACKPOT / ${s.threeMatchMult}x (2x=${s.twoMatchMult}x)`
          : `${s.threeMatchMult}x${s.twoMatchMult > 0 ? ` (2x=${s.twoMatchMult}x)` : ''}`,
    })),
  };
}

export const PALACE_SLOTS_ODDS: GameOddsSummary = getPalaceOddsSummary();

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

export function getClawGripScale(bankrollCaps?: number, luckMultiplier = 1): number {
  if (bankrollCaps === undefined && luckMultiplier === 1) return 1;
  if (luckMultiplier < 0) return 0.05;
  const { heat } = getCapLuckProfile(bankrollCaps ?? 500, luckMultiplier);
  const baseScale = 3.5 * (1 - heat) + 1.45 * heat;
  return Math.round(baseScale * Math.max(1, luckMultiplier) * 100) / 100;
}

export function resolveClawDrop(
  clawXPct: number,
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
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
  const gripScale = getClawGripScale(bankrollCaps, luckMultiplier);
  const rawGrab = nearest.baseGrabChance * gripScale * (0.45 + 0.55 * accuracy);
  const maxGrab = luckMultiplier > 1 ? 0.98 : 0.92;
  const grabChance = Math.min(maxGrab, Math.round(rawGrab * 1000) / 1000);
  const caught = rng() < grabChance;
  return {
    targetPrize: nearest,
    distancePct: Math.round(bestDist * 10) / 10,
    grabChance,
    caught,
    multiplier: caught ? nearest.multiplier : 0,
  };
}

export function getClawOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const gripScale = getClawGripScale(bankrollCaps, luckMultiplier);
  const avgRtp = Math.round(37 * gripScale);
  const maxGrab = luckMultiplier > 1 ? 0.98 : 0.92;
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Dumpster Claw',
    rtpLabel: `~${avgRtp}% Current Crane RTP${tier}`,
    rules: [
      'Use Left/Right arrows (or on-screen buttons) to aim the shaky crane over an alley prize.',
      'Press DROP (or Space) — dead-center alignment maximizes claw grip!',
      'Prong tension adjusts with your Cap stash: sticky grip when low, slippery springs when stacked.',
    ],
    payoutRows: CLAW_PRIZES.map((p) => ({
      label: p.name,
      odds: `Up to ${(Math.min(maxGrab, p.baseGrabChance * gripScale) * 100).toFixed(1)}% grip`,
      payout: `${p.multiplier}x`,
    })),
  };
}

export const CLAW_ODDS: GameOddsSummary = getClawOddsSummary();

// ============================================================================
// 11. HIGHER OR LOWER (Full 1..13 Deck, Tie Push, Dynamic Rank Multipliers)
// ============================================================================
export interface RankPlayingCard {
  rank: number; // 1 (Ace) .. 13 (King)
  suit: CardSuit;
}

const ALL_SUITS: readonly CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export function formatAceLowRank(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export function getHigherLowerEdgeFactor(bankrollCaps?: number, luckMultiplier = 1): number {
  if (luckMultiplier < 0) return 0.35;
  if (luckMultiplier > 1) {
    return Math.round(Math.min(1.5, 1.06 + 0.035 * (luckMultiplier - 1)) * 1000) / 1000;
  }
  if (bankrollCaps === undefined) return 0.94;
  const { heat } = getCapLuckProfile(bankrollCaps);
  // 1.06 at low caps -> ~0.95 mid -> 0.80 high caps
  return Math.round((1.06 - 0.26 * heat) * 1000) / 1000;
}

export function getHigherLowerStepMultiplier(
  currentRank: number,
  guess: 'higher' | 'lower',
  bankrollCaps?: number,
  luckMultiplier = 1,
): number {
  const safeRank = Math.max(1, Math.min(13, Math.floor(currentRank)));
  const winCount = guess === 'higher' ? 13 - safeRank : safeRank - 1;
  if (winCount <= 0) return 0;
  const edge = getHigherLowerEdgeFactor(bankrollCaps, luckMultiplier);
  // Conditional win probability given non-tie = winCount / 12
  return Math.max(1.05, Math.round((12 / winCount) * edge * 100) / 100);
}

export function drawRandomRankCard(rng: () => number = Math.random): RankPlayingCard {
  const rank = Math.min(13, Math.max(1, Math.floor(rng() * 13) + 1));
  const suit = ALL_SUITS[Math.min(3, Math.max(0, Math.floor(rng() * 4)))];
  return { rank, suit };
}

export function resolveHigherLowerStep(params: {
  currentCard: RankPlayingCard;
  guess: 'higher' | 'lower';
  currentMultiplier: number;
  rng?: () => number;
  bankrollCaps?: number;
  luckMultiplier?: number;
}): {
  nextCard: RankPlayingCard;
  outcome: 'win' | 'tie' | 'bust';
  stepMultiplier: number;
  nextMultiplier: number;
} {
  const rng = params.rng ?? Math.random;
  const luck = params.luckMultiplier ?? 1;
  const stepMultiplier = getHigherLowerStepMultiplier(
    params.currentCard.rank,
    params.guess,
    params.bankrollCaps,
    luck,
  );
  if (stepMultiplier <= 0) {
    return {
      nextCard: params.currentCard,
      outcome: 'tie',
      stepMultiplier: 0,
      nextMultiplier: params.currentMultiplier,
    };
  }

  let nextCard = drawRandomRankCard(rng);
  const isWin = (c: RankPlayingCard) =>
    params.guess === 'higher'
      ? c.rank > params.currentCard.rank
      : c.rank < params.currentCard.rank;

  // 10x Raccoon Luck grants a lucky redraw; Benny's Curse forces up to 2 cursed redraws on wins
  if (luck > 1 && nextCard.rank !== params.currentCard.rank && !isWin(nextCard)) {
    nextCard = drawRandomRankCard(rng);
  } else if (luck < 0) {
    for (let c = 0; c < 2; c++) {
      if (isWin(nextCard)) {
        nextCard = drawRandomRankCard(rng);
      }
    }
  }

  if (nextCard.rank === params.currentCard.rank) {
    return {
      nextCard,
      outcome: 'tie',
      stepMultiplier,
      nextMultiplier: params.currentMultiplier,
    };
  }

  if (isWin(nextCard)) {
    const base = params.currentMultiplier > 0 ? params.currentMultiplier : 1;
    const nextMultiplier = Math.min(50, Math.round(base * stepMultiplier * 100) / 100);
    return {
      nextCard,
      outcome: 'win',
      stepMultiplier,
      nextMultiplier,
    };
  }

  return {
    nextCard,
    outcome: 'bust',
    stepMultiplier,
    nextMultiplier: 0,
  };
}

export function getHigherLowerOddsSummary(
  bankrollCaps?: number,
  luckMultiplier = 1,
): GameOddsSummary {
  const edge = getHigherLowerEdgeFactor(bankrollCaps, luckMultiplier);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Higher or Lower',
    rtpLabel: `${(edge * 100).toFixed(1)}% Step RTP${tier}`,
    rules: [
      'Aces are low (1), Kings are high (13). Equal ranks count as a Tie (Push) and deal a fresh card safely.',
      'Step multipliers scale with real deck odds: risky calls (e.g. Higher on a 10) pay bigger jumps!',
      'Cash Out anytime after a correct call, or keep chaining up to 50x — a wrong call busts your bet.',
    ],
    payoutRows: [
      { label: 'Call from 7 (6/12 non-tie)', odds: '46.2% win', payout: `${getHigherLowerStepMultiplier(7, 'higher', bankrollCaps, luckMultiplier).toFixed(2)}x` },
      { label: 'Call from 4 / 10 (9/12 or 3/12)', odds: '69.2% / 23.1%', payout: `${getHigherLowerStepMultiplier(4, 'higher', bankrollCaps, luckMultiplier).toFixed(2)}x / ${getHigherLowerStepMultiplier(10, 'higher', bankrollCaps, luckMultiplier).toFixed(2)}x` },
      { label: 'Longshot from Q / 2 (1/12)', odds: '7.7% win', payout: `${getHigherLowerStepMultiplier(12, 'higher', bankrollCaps, luckMultiplier).toFixed(2)}x` },
      { label: 'Equal Rank (Tie)', odds: '7.7%', payout: 'Push (Safe)' },
    ],
  };
}

// ============================================================================
// 12. ALLEY SCRATCHERS (6-Panel Match-3 Ticket, ~92% Balanced Base RTP)
// ============================================================================
export type ScratchSymbolId = 'bag' | 'raccoon' | 'crown' | 'can' | 'fish' | 'boot';

export interface ScratchTier {
  id: ScratchSymbolId;
  label: string;
  multiplier: number;
  baseProb: number;
}

// Base EV: 0.015*20 + 0.035*8 + 0.055*4 + 0.08*1.5 = 0.30 + 0.28 + 0.22 + 0.12 = 0.92 (92.0% RTP)
export const SCRATCH_WIN_TIERS: readonly ScratchTier[] = [
  { id: 'bag', label: '3 Cap Bags', multiplier: 20, baseProb: 0.015 },
  { id: 'raccoon', label: '3 Golden Raccoons', multiplier: 8, baseProb: 0.035 },
  { id: 'crown', label: '3 Crown Caps', multiplier: 4, baseProb: 0.055 },
  { id: 'can', label: '3 Tin Cans', multiplier: 1.5, baseProb: 0.08 },
];

const SCRATCH_DECOYS: readonly ScratchSymbolId[] = ['fish', 'boot', 'can', 'crown', 'raccoon', 'bag'];

export function getScratchScaleFactor(bankrollCaps?: number, luckMultiplier = 1): number {
  if (luckMultiplier < 0) return 0.05;
  if (luckMultiplier > 1) return Math.min(4.8, 1 + 0.42 * (luckMultiplier - 1));
  if (bankrollCaps === undefined) return 1;
  const { heat } = getCapLuckProfile(bankrollCaps);
  // 1.22x at heat=0 (~112% RTP) -> ~1.03 at 500 caps (~95%) -> 0.78 at heat=1 (~72%)
  return Math.round((1.22 - 0.44 * heat) * 1000) / 1000;
}

export function getScratchTierProbabilities(
  bankrollCaps?: number,
  luckMultiplier = 1,
): Array<ScratchTier & { prob: number }> {
  const scale = getScratchScaleFactor(bankrollCaps, luckMultiplier);
  const raw = SCRATCH_WIN_TIERS.map((t) => ({ ...t, prob: t.baseProb * scale }));
  const total = raw.reduce((s, r) => s + r.prob, 0);
  const cap = 0.9;
  if (total > cap) {
    const norm = cap / total;
    return raw.map((r) => ({ ...r, prob: r.prob * norm }));
  }
  return raw;
}

export function computeScratchRtpPercent(bankrollCaps?: number, luckMultiplier = 1): number {
  const tiers = getScratchTierProbabilities(bankrollCaps, luckMultiplier);
  return tiers.reduce((sum, t) => sum + t.prob * t.multiplier, 0) * 100;
}

export function generateScratchTicket(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): {
  panels: ScratchSymbolId[];
  matchedTier: ScratchTier | null;
  multiplier: number;
} {
  const tiers = getScratchTierProbabilities(bankrollCaps, luckMultiplier);
  let roll = rng();
  let matchedTier: ScratchTier | null = null;
  for (const tier of tiers) {
    roll -= tier.prob;
    if (roll <= 0) {
      matchedTier = tier;
      break;
    }
  }

  const panels: ScratchSymbolId[] = [];
  if (matchedTier) {
    panels.push(matchedTier.id, matchedTier.id, matchedTier.id);
    const others = SCRATCH_DECOYS.filter((d) => d !== matchedTier!.id);
    for (let i = 0; i < 3; i++) {
      const pick = others[Math.floor(rng() * others.length)];
      panels.push(pick);
    }
  } else {
    // Ensure at most 2 of any symbol so card genuinely shows no 3-match
    const counts = new Map<ScratchSymbolId, number>();
    for (let i = 0; i < 6; i++) {
      const available = SCRATCH_DECOYS.filter((d) => (counts.get(d) ?? 0) < 2);
      const sym = available[Math.floor(rng() * available.length) % available.length];
      counts.set(sym, (counts.get(sym) ?? 0) + 1);
      panels.push(sym);
    }
  }

  for (let i = panels.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = panels[i];
    panels[i] = panels[j];
    panels[j] = tmp;
  }

  return {
    panels,
    matchedTier,
    multiplier: matchedTier ? matchedTier.multiplier : 0,
  };
}

export function getScratchOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const tiers = getScratchTierProbabilities(bankrollCaps, luckMultiplier);
  const rtp = computeScratchRtpPercent(bankrollCaps, luckMultiplier);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Alley Scratchers',
    rtpLabel: `${rtp.toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Scratch all 6 foil panels on your cardboard ticket (or hit Scratch All).',
      'Match 3 identical prize symbols anywhere on the ticket to cash out!',
    ],
    payoutRows: tiers.map((t) => ({
      label: t.label,
      odds: `${(t.prob * 100).toFixed(2)}%`,
      payout: `${t.multiplier}x`,
    })),
  };
}

// ============================================================================
// 13. BACK-ALLEY DERBY (6 Horses, Balanced ~92% Base RTP, Win & Place Bets)
// ============================================================================
export interface DerbyHorse {
  id: number;
  name: string;
  color: string;
  weight: number; // out of 100
  winMultiplier: number;
  placeMultiplier: number;
}

// Balanced ~92.2% base Win EV across all 6 horses
export const DERBY_HORSES: readonly DerbyHorse[] = [
  { id: 0, name: 'Trash Thunderbolt', color: '#FACC15', weight: 30, winMultiplier: 3.1, placeMultiplier: 1.6 },
  { id: 1, name: 'Midnight Nag', color: '#38BDF8', weight: 23, winMultiplier: 4.0, placeMultiplier: 1.9 },
  { id: 2, name: 'Tin Can Trotter', color: '#4ADE80', weight: 18, winMultiplier: 5.1, placeMultiplier: 2.3 },
  { id: 3, name: 'Cardboard Colt', color: '#F472B6', weight: 13, winMultiplier: 7.1, placeMultiplier: 3.0 },
  { id: 4, name: 'Alley Mustang', color: '#FB923C', weight: 10, winMultiplier: 9.2, placeMultiplier: 3.8 },
  { id: 5, name: 'Dumpster Biscuit', color: '#C084FC', weight: 6, winMultiplier: 15.5, placeMultiplier: 5.8 },
];

export function getDerbyPayoutScale(bankrollCaps?: number, luckMultiplier = 1): number {
  if (bankrollCaps === undefined && luckMultiplier === 1) return 1;
  if (luckMultiplier < 0) return 0.35;
  const { heat } = getCapLuckProfile(bankrollCaps ?? 500, luckMultiplier);
  const base = 1.12 - 0.28 * heat;
  const luckBoost = luckMultiplier > 1 ? 1 + (luckMultiplier - 1) * 0.12 : 1;
  return Math.round(base * luckBoost * 100) / 100;
}

export function getEffectiveDerbyMultipliers(
  horse: DerbyHorse,
  bankrollCaps?: number,
  luckMultiplier = 1,
): { winMultiplier: number; placeMultiplier: number } {
  const scale = getDerbyPayoutScale(bankrollCaps, luckMultiplier);
  return {
    winMultiplier: Math.round(horse.winMultiplier * scale * 10) / 10,
    placeMultiplier: Math.round(horse.placeMultiplier * scale * 10) / 10,
  };
}

export function sampleDerbyRaceOrder(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  favoredHorseId?: number,
  luckMultiplier = 1,
): number[] {
  const heat =
    bankrollCaps !== undefined ? getCapLuckProfile(bankrollCaps, luckMultiplier).heat : null;
  const pool = DERBY_HORSES.map((h) => {
    let w = h.weight;
    if (favoredHorseId !== undefined && h.id === favoredHorseId) {
      if (luckMultiplier < 0) {
        w *= 0.08;
      } else if (luckMultiplier > 1) {
        w *= 1.8 * luckMultiplier;
      } else if (heat !== null) {
        const bias = 1.15 - 0.3 * heat;
        w *= bias;
      }
    }
    return { id: h.id, weight: w };
  });

  const order: number[] = [];
  while (pool.length > 0) {
    const total = pool.reduce((s, p) => s + p.weight, 0);
    let roll = rng() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i].weight;
      if (roll <= 0) {
        idx = i;
        break;
      }
    }
    order.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return order;
}

export function evaluateDerbyBet(params: {
  horseId: number;
  betType: 'win' | 'place';
  finishOrder: readonly number[];
  wager: number;
  frenzyMultiplier?: number;
  bankrollCaps?: number;
  luckMultiplier?: number;
}): { won: boolean; multiplier: number; payout: number } {
  const horse = DERBY_HORSES.find((h) => h.id === params.horseId);
  if (!horse) return { won: false, multiplier: 0, payout: 0 };
  const rank = params.finishOrder.indexOf(params.horseId);
  const won = params.betType === 'win' ? rank === 0 : rank >= 0 && rank <= 1;
  const eff = getEffectiveDerbyMultipliers(horse, params.bankrollCaps, params.luckMultiplier ?? 1);
  const mult = won ? (params.betType === 'win' ? eff.winMultiplier : eff.placeMultiplier) : 0;
  return {
    won,
    multiplier: mult,
    payout: won ? Math.round(params.wager * mult * (params.frenzyMultiplier ?? 1)) : 0,
  };
}

export function getDerbyOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const scale = getDerbyPayoutScale(bankrollCaps, luckMultiplier);
  const avgRtp = 92.2 * scale * (luckMultiplier > 1 ? 1.5 : luckMultiplier < 0 ? 0.15 : 1);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Back-Alley Derby',
    rtpLabel: `~${Math.min(400, avgRtp).toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Pick 1 of 6 alley steeds for Win (1st) or Place (Top 2) bets.',
      'All 6 horses offer balanced payout odds from favorite to longshot!',
    ],
    payoutRows: DERBY_HORSES.map((h) => {
      const eff = getEffectiveDerbyMultipliers(h, bankrollCaps, luckMultiplier);
      return {
        label: `#${h.id + 1} ${h.name}`,
        odds: `${h.weight}% Base Win`,
        payout: `${eff.winMultiplier}x Win / ${eff.placeMultiplier}x Place`,
      };
    }),
  };
}

// ============================================================================
// 14. RACCOON BLACKJACK (Full Deck with Suits, Double Down, Natural 21 Push)
// ============================================================================
export interface BlackjackCard {
  rank: number; // 1 (Ace)..13 (King)
  suit: CardSuit;
}

export function createBlackjackDeck(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): BlackjackCard[] {
  const build = () => {
    const deck: BlackjackCard[] = [];
    for (const suit of ALL_SUITS) {
      for (let rank = 1; rank <= 13; rank++) {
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
  };

  if (luckMultiplier < 0) {
    // Pick the deck with the most painful opening player hand (closest to stiff 15, worst dealer odds)
    let worst = build();
    let worstPenalty = Math.abs(evaluateBlackjackHand([worst[0], worst[2]]).total - 15);
    for (let k = 0; k < 6; k++) {
      const cand = build();
      const s = evaluateBlackjackHand([cand[0], cand[2]]).total;
      const pen = Math.abs(s - 15) + (s === 21 ? 10 : 0);
      if (pen < worstPenalty) {
        worst = cand;
        worstPenalty = pen;
      }
    }
    return worst;
  }

  if (luckMultiplier > 1) {
    // Pick the deck with the strongest player opening two cards (deck indices 0 & 2)
    let best = build();
    let bestScore = evaluateBlackjackHand([best[0], best[2]]).total;
    for (let k = 0; k < 6; k++) {
      const cand = build();
      const s = evaluateBlackjackHand([cand[0], cand[2]]).total;
      if (s > bestScore) {
        best = cand;
        bestScore = s;
      }
    }
    return best;
  }

  if (bankrollCaps !== undefined && getCapLuckProfile(bankrollCaps).heat < 0.2) {
    const a = build();
    const b = build();
    return evaluateBlackjackHand([a[0], a[2]]).total >= evaluateBlackjackHand([b[0], b[2]]).total
      ? a
      : b;
  }

  return build();
}

export function evaluateBlackjackHand(cards: readonly BlackjackCard[]): {
  total: number;
  soft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
} {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    if (card.rank === 1) {
      aces += 1;
      total += 11;
    } else if (card.rank >= 10) {
      total += 10;
    } else {
      total += card.rank;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return {
    total,
    soft: aces > 0,
    isBlackjack: cards.length === 2 && total === 21,
    isBust: total > 21,
  };
}

export function resolveBlackjackRound(params: {
  playerHand: readonly BlackjackCard[];
  dealerHand: readonly BlackjackCard[];
  wager: number;
  frenzyMultiplier?: number;
}): {
  outcome: 'blackjack' | 'win' | 'push' | 'lose';
  multiplier: number;
  payout: number;
  label: string;
} {
  const p = evaluateBlackjackHand(params.playerHand);
  const d = evaluateBlackjackHand(params.dealerHand);
  const frenzy = params.frenzyMultiplier ?? 1;

  if (p.isBust) {
    return { outcome: 'lose', multiplier: 0, payout: 0, label: `Bust (${p.total})! Benny takes the pot.` };
  }
  if (p.isBlackjack && d.isBlackjack) {
    return { outcome: 'push', multiplier: 1, payout: Math.round(params.wager), label: 'Double Blackjack — Push! Wager returned.' };
  }
  if (p.isBlackjack) {
    const payout = Math.round(params.wager * 2.5 * frenzy);
    return { outcome: 'blackjack', multiplier: 2.5, payout, label: `BLACKJACK! 3:2 Payout (+${payout} Caps)!` };
  }
  if (d.isBlackjack) {
    return { outcome: 'lose', multiplier: 0, payout: 0, label: 'Benny hits Natural Blackjack!' };
  }
  if (d.isBust) {
    const payout = Math.round(params.wager * 2 * frenzy);
    return { outcome: 'win', multiplier: 2, payout, label: `Benny busts with ${d.total}! Won ${payout} Caps!` };
  }
  if (p.total > d.total) {
    const payout = Math.round(params.wager * 2 * frenzy);
    return { outcome: 'win', multiplier: 2, payout, label: `You beat Benny (${p.total} vs ${d.total})! Won ${payout} Caps!` };
  }
  if (p.total === d.total) {
    return { outcome: 'push', multiplier: 1, payout: Math.round(params.wager), label: `Push at ${p.total}! Wager returned.` };
  }
  return { outcome: 'lose', multiplier: 0, payout: 0, label: `Benny wins (${d.total} vs ${p.total}).` };
}

export function getBlackjackOddsSummary(
  bankrollCaps?: number,
  luckMultiplier = 1,
): GameOddsSummary {
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Raccoon Blackjack',
    rtpLabel: `${luckMultiplier > 1 ? '115.0% Boosted' : luckMultiplier < 0 ? '~42.0% Cursed' : '98.5% Classic'} RTP${tier}`,
    rules: [
      'Beat Bandit Benny to 21 using a real shuffled 52-card deck. Dealer draws to 17.',
      'Natural Blackjack pays 3:2 (2.5x) unless Benny also has Blackjack (Push).',
      'Use Double Down on your first 2 cards to double your bet and draw 1 final card.',
    ],
    payoutRows: [
      { label: 'Natural Blackjack (21)', odds: '4.8%', payout: '2.5x (3:2)' },
      { label: 'Standard Win / Dealer Bust', odds: '42.4%', payout: '2.0x' },
      { label: 'Push (Tie)', odds: '8.5%', payout: '1.0x (Returned)' },
    ],
  };
}

// ============================================================================
// 15. SEWER PIPE RAT RACE (4 Rats, Balanced ~92% RTP, Win & Place)
// ============================================================================
export interface RatRacer {
  id: number;
  name: string;
  color: string;
  weight: number;
  winMultiplier: number;
  placeMultiplier: number;
}

// Balanced ~92.2% base Win EV across all 4 rats
export const RAT_RACERS: readonly RatRacer[] = [
  { id: 0, name: 'Splinter Jr.', color: '#22D3EE', weight: 40, winMultiplier: 2.3, placeMultiplier: 1.3 },
  { id: 1, name: 'Cheddar Chaser', color: '#FACC15', weight: 28, winMultiplier: 3.3, placeMultiplier: 1.7 },
  { id: 2, name: 'Gutter Bolt', color: '#F472B6', weight: 20, winMultiplier: 4.6, placeMultiplier: 2.2 },
  { id: 3, name: 'Drain Dasher', color: '#4ADE80', weight: 12, winMultiplier: 7.7, placeMultiplier: 3.3 },
];

export function getRatPayoutScale(bankrollCaps?: number, luckMultiplier = 1): number {
  if (bankrollCaps === undefined && luckMultiplier === 1) return 1;
  if (luckMultiplier < 0) return 0.35;
  const { heat } = getCapLuckProfile(bankrollCaps ?? 500, luckMultiplier);
  const base = 1.12 - 0.28 * heat;
  const luckBoost = luckMultiplier > 1 ? 1 + (luckMultiplier - 1) * 0.12 : 1;
  return Math.round(base * luckBoost * 100) / 100;
}

export function getEffectiveRatMultipliers(
  rat: RatRacer,
  bankrollCaps?: number,
  luckMultiplier = 1,
): { winMultiplier: number; placeMultiplier: number } {
  const scale = getRatPayoutScale(bankrollCaps, luckMultiplier);
  return {
    winMultiplier: Math.round(rat.winMultiplier * scale * 10) / 10,
    placeMultiplier: Math.round(rat.placeMultiplier * scale * 10) / 10,
  };
}

export function sampleRatRaceOrder(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  favoredRatId?: number,
  luckMultiplier = 1,
): number[] {
  const heat =
    bankrollCaps !== undefined ? getCapLuckProfile(bankrollCaps, luckMultiplier).heat : null;
  const pool = RAT_RACERS.map((r) => {
    let w = r.weight;
    if (favoredRatId !== undefined && r.id === favoredRatId) {
      if (luckMultiplier < 0) w *= 0.08;
      else if (luckMultiplier > 1) w *= 1.8 * luckMultiplier;
      else if (heat !== null) w *= 1.15 - 0.3 * heat;
    }
    return { id: r.id, weight: w };
  });

  const order: number[] = [];
  while (pool.length > 0) {
    const total = pool.reduce((s, p) => s + p.weight, 0);
    let roll = rng() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i].weight;
      if (roll <= 0) {
        idx = i;
        break;
      }
    }
    order.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return order;
}

export function evaluateRatRaceBet(params: {
  ratId: number;
  betType: 'win' | 'place';
  finishOrder: readonly number[];
  wager: number;
  frenzyMultiplier?: number;
  bankrollCaps?: number;
  luckMultiplier?: number;
}): { won: boolean; multiplier: number; payout: number } {
  const rat = RAT_RACERS.find((r) => r.id === params.ratId);
  if (!rat) return { won: false, multiplier: 0, payout: 0 };
  const rank = params.finishOrder.indexOf(params.ratId);
  const won = params.betType === 'win' ? rank === 0 : rank >= 0 && rank <= 1;
  const eff = getEffectiveRatMultipliers(rat, params.bankrollCaps, params.luckMultiplier ?? 1);
  const mult = won ? (params.betType === 'win' ? eff.winMultiplier : eff.placeMultiplier) : 0;
  return {
    won,
    multiplier: mult,
    payout: won ? Math.round(params.wager * mult * (params.frenzyMultiplier ?? 1)) : 0,
  };
}

export function getRatRaceOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const scale = getRatPayoutScale(bankrollCaps, luckMultiplier);
  const avgRtp = 92.2 * scale * (luckMultiplier > 1 ? 1.5 : luckMultiplier < 0 ? 0.15 : 1);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Sewer Pipe Rat Race',
    rtpLabel: `~${Math.min(400, avgRtp).toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Four speedy sewer rats dash through flooded alley storm pipes.',
      'Bet WIN (1st place) or PLACE (Top 2) and watch the splashy finish!',
    ],
    payoutRows: RAT_RACERS.map((r) => {
      const eff = getEffectiveRatMultipliers(r, bankrollCaps, luckMultiplier);
      return {
        label: r.name,
        odds: `${r.weight}% Base Win`,
        payout: `${eff.winMultiplier}x Win / ${eff.placeMultiplier}x Place`,
      };
    }),
  };
}

// ============================================================================
// 16. ALLEY CRAPS (Genuine Multi-Roll Pass Line + Single-Roll Field Bet)
// ============================================================================
export type CrapsBetMode = 'pass' | 'field';

export function rollCrapsDice(
  rng: () => number = Math.random,
  point: number | null = null,
  luckMultiplier = 1,
): { d1: number; d2: number; sum: number } {
  const rollOne = () => Math.min(6, Math.max(1, Math.floor(rng() * 6) + 1));
  let d1 = rollOne();
  let d2 = rollOne();
  let sum = d1 + d2;

  if (luckMultiplier > 1) {
    const badComeOut = point === null && (sum === 2 || sum === 3 || sum === 12);
    const badPoint = point !== null && sum === 7;
    if (badComeOut || badPoint) {
      d1 = rollOne();
      d2 = rollOne();
      sum = d1 + d2;
    }
  } else if (luckMultiplier < 0) {
    for (let c = 0; c < 2; c++) {
      const goodComeOut = point === null && (sum === 7 || sum === 11);
      const goodPoint = point !== null && sum === point;
      if (goodComeOut || goodPoint) {
        d1 = rollOne();
        d2 = rollOne();
        sum = d1 + d2;
      }
    }
  }
  return { d1, d2, sum };
}

export function evaluateFieldBet(sum: number): { won: boolean; multiplier: number } {
  if (sum === 2) return { won: true, multiplier: 3 };
  if (sum === 12) return { won: true, multiplier: 3.5 };
  if (sum === 3 || sum === 4 || sum === 9 || sum === 10 || sum === 11) {
    return { won: true, multiplier: 2 };
  }
  return { won: false, multiplier: 0 };
}

export function getCrapsOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Alley Craps',
    rtpLabel: `${luckMultiplier > 1 ? '115.0% Boosted' : luckMultiplier < 0 ? '~28.0% Cursed' : '98.6% Pass / 94.4% Field'} RTP${tier}`,
    rules: [
      'Pass Line: Roll 7 or 11 on Come-Out to win 2x! 2, 3, or 12 craps out.',
      'Any other number (4, 5, 6, 8, 9, 10) sets the POINT — keep rolling until you hit the Point (2x) or Seven-Out (0x)!',
      'Field Bet (single roll): Win 2x on 3, 4, 9, 10, 11; 3x on 2; 3.5x on 12.',
    ],
    payoutRows: [
      { label: 'Pass Line Come-Out (7 or 11)', odds: '22.2%', payout: '2.0x' },
      { label: 'Pass Line Point Hit', odds: '27.1%', payout: '2.0x' },
      { label: 'Field 2 (Snake Eyes) / 12 (Boxcars)', odds: '2.8% each', payout: '3.0x / 3.5x' },
      { label: 'Field 3, 4, 9, 10, 11', odds: '38.9%', payout: '2.0x' },
    ],
  };
}

// ============================================================================
// 17. GUTTER KENO (1–5 Picks, 15 of 40 Drawn, ~91–92% Balanced RTP)
// ============================================================================
export const KENO_POOL_SIZE = 40;
export const KENO_DRAW_COUNT = 15;
export const KENO_MAX_PICKS = 5;

export const KENO_PAYTABLES: Record<number, Record<number, number>> = {
  1: { 1: 2.45 },
  2: { 1: 0.65, 2: 4.5 },
  3: { 2: 1.3, 3: 12.0 },
  4: { 2: 0.5, 3: 2.6, 4: 25.0 },
  5: { 3: 1.3, 4: 6.5, 5: 50.0 },
};

export function drawKenoNumbers(
  selectedNumbers: readonly number[],
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): number[] {
  const pool = Array.from({ length: KENO_POOL_SIZE }, (_, i) => i + 1);
  const selectedSet = new Set(selectedNumbers);

  const sampleDraw = () => {
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy.slice(0, KENO_DRAW_COUNT);
  };

  if (luckMultiplier < 0) {
    let worst = sampleDraw();
    let worstHits = worst.filter((n) => selectedSet.has(n)).length;
    for (let i = 0; i < 6; i++) {
      const cand = sampleDraw();
      const hits = cand.filter((n) => selectedSet.has(n)).length;
      if (hits < worstHits) {
        worst = cand;
        worstHits = hits;
      }
    }
    return worst;
  }

  if (luckMultiplier > 1) {
    let best = sampleDraw();
    let bestHits = best.filter((n) => selectedSet.has(n)).length;
    for (let i = 0; i < 6; i++) {
      const cand = sampleDraw();
      const hits = cand.filter((n) => selectedSet.has(n)).length;
      if (hits > bestHits) {
        best = cand;
        bestHits = hits;
      }
    }
    return best;
  }

  if (bankrollCaps !== undefined) {
    const { heat } = getCapLuckProfile(bankrollCaps);
    if (heat < 0.25) {
      const a = sampleDraw();
      const b = sampleDraw();
      return a.filter((n) => selectedSet.has(n)).length >= b.filter((n) => selectedSet.has(n)).length
        ? a
        : b;
    }
  }

  return sampleDraw();
}

export function evaluateKenoTicket(params: {
  selectedNumbers: readonly number[];
  drawnNumbers: readonly number[];
  wager: number;
  frenzyMultiplier?: number;
}): {
  hits: number[];
  multiplier: number;
  payout: number;
} {
  const drawnSet = new Set(params.drawnNumbers);
  const hits = params.selectedNumbers.filter((n) => drawnSet.has(n));
  const table = KENO_PAYTABLES[params.selectedNumbers.length] ?? {};
  const multiplier = table[hits.length] ?? 0;
  return {
    hits,
    multiplier,
    payout: multiplier > 0 ? Math.round(params.wager * multiplier * (params.frenzyMultiplier ?? 1)) : 0,
  };
}

export function getKenoOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Gutter Keno',
    rtpLabel: `${luckMultiplier > 1 ? '140%+ Boosted' : luckMultiplier < 0 ? '~12.0% Cursed' : '~91.5% Balanced'} RTP${tier}`,
    rules: [
      'Pick 1 to 5 numbers on the 1–40 cardboard ticket (or hit Quick Pick 5).',
      '15 numbered bottle caps are drawn from the rusty hopper each round.',
      'Paytable adapts to how many numbers you play — every ticket size pays fairly!',
    ],
    payoutRows: [
      { label: '5 Picks: 5 / 4 / 3 Hits', odds: '0.46% / 5.7% / 23.4%', payout: '50x / 6.5x / 1.3x' },
      { label: '4 Picks: 4 / 3 / 2 Hits', odds: '1.49% / 13.5% / 38.1%', payout: '25x / 2.6x / 0.5x' },
      { label: '3 Picks: 3 / 2 Hits', odds: '4.60% / 28.8%', payout: '12x / 1.3x' },
      { label: '2 Picks: 2 / 1 Hits', odds: '13.5% / 48.1%', payout: '4.5x / 0.65x' },
      { label: '1 Pick: 1 Hit', odds: '37.5%', payout: '2.45x' },
    ],
  };
}

// ============================================================================
// 18. CARDBOARD BACCARAT (Authentic 2–3 Card Baccarat Rules)
// ============================================================================
export type BaccaratSide = 'player' | 'banker' | 'tie';

function baccaratCardValue(rank: number): number {
  if (rank >= 10) return 0;
  return rank;
}

export function computeBaccaratScore(cards: readonly BlackjackCard[]): number {
  return cards.reduce((s, c) => s + baccaratCardValue(c.rank), 0) % 10;
}

export function playBaccaratHand(
  betChoice: BaccaratSide,
  rng: () => number = Math.random,
  _bankrollCaps?: number,
  luckMultiplier = 1,
): {
  playerCards: BlackjackCard[];
  bankerCards: BlackjackCard[];
  playerScore: number;
  bankerScore: number;
  winner: BaccaratSide;
  multiplier: number;
} {
  const dealOnce = () => {
    const deck = createBlackjackDeck(rng, undefined, 1);
    let idx = 0;
    const draw = () => deck[idx++];
    const playerCards = [draw(), draw()];
    const bankerCards = [draw(), draw()];

    let pScore = computeBaccaratScore(playerCards);
    let bScore = computeBaccaratScore(bankerCards);

    // Natural 8 or 9 ends drawing immediately
    if (pScore < 8 && bScore < 8) {
      let playerThird: BlackjackCard | null = null;
      if (pScore <= 5) {
        playerThird = draw();
        playerCards.push(playerThird);
        pScore = computeBaccaratScore(playerCards);
      }

      if (!playerThird) {
        if (bScore <= 5) {
          bankerCards.push(draw());
        }
      } else {
        const p3Val = baccaratCardValue(playerThird.rank);
        const shouldBankerDraw =
          bScore <= 2 ||
          (bScore === 3 && p3Val !== 8) ||
          (bScore === 4 && p3Val >= 2 && p3Val <= 7) ||
          (bScore === 5 && p3Val >= 4 && p3Val <= 7) ||
          (bScore === 6 && (p3Val === 6 || p3Val === 7));
        if (shouldBankerDraw) {
          bankerCards.push(draw());
        }
      }
      bScore = computeBaccaratScore(bankerCards);
    }

    const winner: BaccaratSide =
      pScore > bScore ? 'player' : bScore > pScore ? 'banker' : 'tie';
    return { playerCards, bankerCards, playerScore: pScore, bankerScore: bScore, winner };
  };

  let res = dealOnce();
  if (luckMultiplier > 1 && res.winner !== betChoice) {
    res = dealOnce();
  } else if (luckMultiplier < 0) {
    for (let c = 0; c < 2; c++) {
      if (res.winner === betChoice) {
        res = dealOnce();
      }
    }
  }

  let multiplier = 0;
  if (res.winner === betChoice) {
    multiplier = betChoice === 'tie' ? 9.0 : betChoice === 'banker' ? 1.95 : 2.0;
  } else if (res.winner === 'tie' && (betChoice === 'player' || betChoice === 'banker')) {
    multiplier = 1.0; // Push on Tie
  }

  return { ...res, multiplier };
}

export function getBaccaratOddsSummary(
  bankrollCaps?: number,
  luckMultiplier = 1,
): GameOddsSummary {
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Cardboard Baccarat',
    rtpLabel: `${luckMultiplier > 1 ? '125%+ Boosted' : luckMultiplier < 0 ? '~24.0% Cursed' : '98.8% Classic'} RTP${tier}`,
    rules: [
      'Real 2–3 card Baccarat rules! Tens & face cards count as 0; totals wrap mod 10.',
      'Natural 8 or 9 stands. Ties refund Player & Banker bets (Push = 1.0x)!',
    ],
    payoutRows: [
      { label: 'Banker Win', odds: '45.86%', payout: '1.95x' },
      { label: 'Player Win', odds: '44.62%', payout: '2.0x' },
      { label: 'Tie Bet', odds: '9.52%', payout: '9.0x' },
    ],
  };
}

// ============================================================================
// 19. THREE-DICE SIC BO (Small, Big, Odd, Even, Any Triple)
// ============================================================================
export type SicBoBetChoice = 'small' | 'big' | 'odd' | 'even' | 'any-triple';

export function rollSicBo(
  betChoice: SicBoBetChoice,
  rng: () => number = Math.random,
  _bankrollCaps?: number,
  luckMultiplier = 1,
): {
  dice: [number, number, number];
  sum: number;
  isTriple: boolean;
  won: boolean;
  multiplier: number;
} {
  const rollSet = (): [number, number, number] => [
    Math.min(6, Math.max(1, Math.floor(rng() * 6) + 1)),
    Math.min(6, Math.max(1, Math.floor(rng() * 6) + 1)),
    Math.min(6, Math.max(1, Math.floor(rng() * 6) + 1)),
  ];

  const evalSet = (dice: [number, number, number]) => {
    const sum = dice[0] + dice[1] + dice[2];
    const isTriple = dice[0] === dice[1] && dice[1] === dice[2];
    let won = false;
    let multiplier = 0;
    if (betChoice === 'any-triple') {
      won = isTriple;
      multiplier = won ? 32 : 0;
    } else if (!isTriple) {
      if (betChoice === 'small') won = sum >= 4 && sum <= 10;
      else if (betChoice === 'big') won = sum >= 11 && sum <= 17;
      else if (betChoice === 'odd') won = sum % 2 === 1;
      else if (betChoice === 'even') won = sum % 2 === 0;
      multiplier = won ? 2 : 0;
    }
    return { dice, sum, isTriple, won, multiplier };
  };

  let res = evalSet(rollSet());
  if (luckMultiplier > 1 && !res.won) {
    res = evalSet(rollSet());
  } else if (luckMultiplier < 0) {
    for (let c = 0; c < 2; c++) {
      if (res.won) {
        res = evalSet(rollSet());
      }
    }
  }
  return res;
}

export function getSicBoOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Three-Dice Sic Bo',
    rtpLabel: `${luckMultiplier > 1 ? '125%+ Boosted' : luckMultiplier < 0 ? '~22.0% Cursed' : '97.2% Even-Bet / 88.9% Triple'} RTP${tier}`,
    rules: [
      'Roll 3 dice in the rattling alley cage.',
      'Small (4–10), Big (11–17), Odd, and Even pay 2x (Triples lose on those bets).',
      'Any Triple pays a massive 32x!',
    ],
    payoutRows: [
      { label: 'Small (4–10) / Big (11–17)', odds: '48.61%', payout: '2.0x' },
      { label: 'Odd / Even (Non-Triple)', odds: '48.61%', payout: '2.0x' },
      { label: 'Any Triple (1-1-1 to 6-6-6)', odds: '2.78%', payout: '32.0x' },
    ],
  };
}

// ============================================================================
// 20. CAP PUSHER (Balanced ~92% Base RTP + Cap-Luck Scaling + Drop Lanes)
// ============================================================================
export type PusherLane = 'left' | 'center' | 'right';

export interface PusherDropTable {
  megaProb: number; // 5.0x (5 caps)
  doubleProb: number; // 2.5x (2-3 caps)
  singleProb: number; // 1.5x (1 cap)
}

export function getCoinPusherProbabilities(
  bankrollCaps?: number,
  luckMultiplier = 1,
): PusherDropTable {
  // Base EV: 0.045*5 + 0.14*2.5 + 0.23*1.5 = 0.225 + 0.35 + 0.345 = 0.920 (92.0% RTP)
  let scale = 1;
  if (luckMultiplier < 0) {
    scale = 0.06;
  } else if (luckMultiplier > 1) {
    scale = Math.min(2.2, 1 + 0.18 * (luckMultiplier - 1));
  } else if (bankrollCaps !== undefined) {
    const { heat } = getCapLuckProfile(bankrollCaps);
    scale = 1.2 - 0.4 * heat;
  }

  const megaProb = Math.min(0.4, 0.045 * scale);
  const doubleProb = Math.min(0.35, 0.14 * scale);
  const singleProb = Math.min(0.45, Math.max(luckMultiplier < 0 ? 0.01 : 0.05, 0.23 * scale));
  const sum = megaProb + doubleProb + singleProb;
  if (sum > 0.92) {
    const norm = 0.92 / sum;
    return {
      megaProb: megaProb * norm,
      doubleProb: doubleProb * norm,
      singleProb: singleProb * norm,
    };
  }
  return { megaProb, doubleProb, singleProb };
}

export function computeCoinPusherRtpPercent(bankrollCaps?: number, luckMultiplier = 1): number {
  const p = getCoinPusherProbabilities(bankrollCaps, luckMultiplier);
  return (p.megaProb * 5 + p.doubleProb * 2.5 + p.singleProb * 1.5) * 100;
}

export function sampleCoinPusherDrop(
  lane: PusherLane,
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): {
  lane: PusherLane;
  tier: 'mega' | 'double' | 'single' | 'miss';
  droppedCapsCount: number;
  multiplier: number;
} {
  const probs = getCoinPusherProbabilities(bankrollCaps, luckMultiplier);
  const u = rng();
  if (u < probs.megaProb) {
    return { lane, tier: 'mega', droppedCapsCount: 5, multiplier: 5.0 };
  }
  if (u < probs.megaProb + probs.doubleProb) {
    return { lane, tier: 'double', droppedCapsCount: 2, multiplier: 2.5 };
  }
  if (u < probs.megaProb + probs.doubleProb + probs.singleProb) {
    return { lane, tier: 'single', droppedCapsCount: 1, multiplier: 1.5 };
  }
  return { lane, tier: 'miss', droppedCapsCount: 0, multiplier: 0 };
}

export function getPusherOddsSummary(bankrollCaps?: number, luckMultiplier = 1): GameOddsSummary {
  const p = getCoinPusherProbabilities(bankrollCaps, luckMultiplier);
  const rtp = computeCoinPusherRtpPercent(bankrollCaps, luckMultiplier);
  const tier =
    bankrollCaps !== undefined
      ? ` · ${getCapLuckProfile(bankrollCaps, luckMultiplier).tierLabel}`
      : '';
  return {
    title: 'Cap Pusher',
    rtpLabel: `${rtp.toFixed(1)}% Current RTP${tier}`,
    rules: [
      'Pick Left, Center, or Right chute and drop your Bottle Cap onto the moving pusher shelf.',
      'Knock resting caps over the front edge to score 1.5x, 2.5x, or a 5x Cap Cascade!',
    ],
    payoutRows: [
      { label: 'Mega Cascade (5 Caps)', odds: `${(p.megaProb * 100).toFixed(1)}%`, payout: '5.0x' },
      { label: 'Double Drop (2 Caps)', odds: `${(p.doubleProb * 100).toFixed(1)}%`, payout: '2.5x' },
      { label: 'Edge Tip (1 Cap)', odds: `${(p.singleProb * 100).toFixed(1)}%`, payout: '1.5x' },
    ],
  };
}
