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
      ? 0.45 * luckMultiplier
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
      ? 0.45 * luckMultiplier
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
      const maxEdge = luckMultiplier > 1 ? 0.97 : 0.92;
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
  const maxEdge = luckMultiplier > 1 ? 0.97 : 0.92;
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
  if (bankrollCaps === undefined && luckMultiplier <= 1) {
    return WHEEL_WEDGES.map(() => 1);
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
  if (bankrollCaps === undefined && luckMultiplier <= 1) {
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
  if (bankrollCaps === undefined && luckMultiplier <= 1) {
    return shuffleRawDeck(rng);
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
  if (bankrollCaps === undefined && luckMultiplier <= 1) return 1;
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
      if (luckMultiplier > 1) {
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
    luckMultiplier > 1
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
  if (bankrollCaps === undefined && luckMultiplier <= 1) return 18 / 37;
  const { rtpTarget } = getCapLuckProfile(bankrollCaps ?? 500, luckMultiplier);
  const cap = luckMultiplier > 1 ? 0.95 : 0.57;
  return Math.max(0.18, Math.min(cap, rtpTarget / 2));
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
  if ((bankrollCaps === undefined && luckMultiplier <= 1) || !favoredBetKey) {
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

export function getPalaceSymbolsForCaps(
  bankrollCaps?: number,
  luckMultiplier = 1,
): PalaceSymbolDef[] {
  if (bankrollCaps === undefined && luckMultiplier <= 1) {
    return PALACE_SYMBOLS.map((s) => ({ ...s }));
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
  if (bankrollCaps === undefined && luckMultiplier <= 1) return 1;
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
// ADDITIONAL GAME ODDS SUMMARIES FOR ALL 21 GAMES
// ============================================================================
export function getHigherLowerOddsSummary(): GameOddsSummary {
  return {
    title: 'Higher or Lower',
    rtpLabel: '92.5% RTP · Alley Card Table',
    rules: [
      'Guess whether the next alley playing card drawn will be higher or lower in rank.',
      'Aces are low (1), Kings are high (13). Ties push your bet back.',
      'Chain correct calls to multiply your winnings up to 16x!',
    ],
    payoutRows: [
      { label: '1 Correct Call', odds: '50.0%', payout: '1.95x' },
      { label: '2 Correct Calls', odds: '25.0%', payout: '3.80x' },
      { label: '3 Correct Calls', odds: '12.5%', payout: '7.50x' },
      { label: '4+ Correct Calls', odds: '6.25%+', payout: '15.0x' },
    ],
  };
}

export function getScratchOddsSummary(): GameOddsSummary {
  return {
    title: 'Alley Scratchers',
    rtpLabel: '89.0% RTP · Instant Win',
    rules: [
      'Scratch off 3 cardboard panels to match icons or bottle cap bags.',
      'Match 3 Cap Bags for the 20x alley jackpot!',
    ],
    payoutRows: [
      { label: '3 Cap Bags (Jackpot)', odds: '5.0%', payout: '20.0x' },
      { label: '3 Golden Raccoons', odds: '10.0%', payout: '10.0x' },
      { label: '3 Tin Cans', odds: '25.0%', payout: '3.0x' },
    ],
  };
}

export function getDerbyOddsSummary(): GameOddsSummary {
  return {
    title: 'Back-Alley Derby',
    rtpLabel: '90.5% RTP · Horse Racing',
    rules: [
      'Pick 1 of 6 alley steeds for Win (1st) or Place (Top 2) bets.',
      'Watch live commentary as they sprint down the cobblestone track.',
    ],
    payoutRows: [
      { label: 'Favorite (Horse 1)', odds: '30.0%', payout: '2.8x' },
      { label: 'Contender (Horse 3)', odds: '16.0%', payout: '5.5x' },
      { label: 'Longshot (Horse 6)', odds: '5.0%', payout: '18.0x' },
    ],
  };
}

export function getBlackjackOddsSummary(): GameOddsSummary {
  return {
    title: 'Raccoon Blackjack',
    rtpLabel: '96.2% RTP · Card Table',
    rules: [
      'Beat Bandit Benny to 21 without going over (busting).',
      'Face cards count as 10, Aces count as 1 or 11. Natural Blackjack pays 3:2.',
    ],
    payoutRows: [
      { label: 'Natural Blackjack (21)', odds: '4.8%', payout: '2.5x' },
      { label: 'Standard Win', odds: '42.0%', payout: '2.0x' },
      { label: 'Push (Tie)', odds: '8.5%', payout: '1.0x' },
    ],
  };
}

export function getRatRaceOddsSummary(): GameOddsSummary {
  return {
    title: 'Sewer Pipe Rat Race',
    rtpLabel: '90.0% RTP · Race Track',
    rules: [
      'Four speedy alley rats race through rusted drainage pipes.',
      'Pick the fastest rat to claim your multiplier.',
    ],
    payoutRows: [
      { label: 'Sewer Speedster (Rat 1)', odds: '40.0%', payout: '2.2x' },
      { label: 'Drain Dasher (Rat 4)', odds: '12.0%', payout: '7.5x' },
    ],
  };
}

export function getCrapsOddsSummary(): GameOddsSummary {
  return {
    title: 'Alley Craps',
    rtpLabel: '93.5% RTP · Table Dice',
    rules: [
      'Roll two dice against the brick wall. Pass Line bets win on 7 or 11.',
      '2, 3, or 12 craps out on the come-out roll.',
    ],
    payoutRows: [
      { label: 'Natural Win (7 or 11)', odds: '22.2%', payout: '2.0x' },
      { label: 'Point Established & Hit', odds: '27.0%', payout: '2.5x' },
    ],
  };
}

export function getKenoOddsSummary(): GameOddsSummary {
  return {
    title: 'Gutter Keno',
    rtpLabel: '91.0% RTP · Number Match',
    rules: [
      'Pick 5 lucky numbers between 1 and 40 on a cardboard ticket.',
      '20 numbers are drawn from the rusty hopper.',
    ],
    payoutRows: [
      { label: '5 of 5 Matches', odds: '1.2%', payout: '50.0x' },
      { label: '4 of 5 Matches', odds: '8.5%', payout: '8.0x' },
      { label: '3 of 5 Matches', odds: '28.0%', payout: '2.0x' },
    ],
  };
}

export function getBaccaratOddsSummary(): GameOddsSummary {
  return {
    title: 'Cardboard Baccarat',
    rtpLabel: '95.0% RTP · Card Table',
    rules: [
      'Bet on Player hand, Banker hand, or a Tie.',
      'Hand closest to 9 wins.',
    ],
    payoutRows: [
      { label: 'Banker Win', odds: '45.8%', payout: '1.95x' },
      { label: 'Player Win', odds: '44.6%', payout: '2.0x' },
      { label: 'Tie', odds: '9.6%', payout: '8.0x' },
    ],
  };
}

export function getSicBoOddsSummary(): GameOddsSummary {
  return {
    title: 'Three-Dice Sic Bo',
    rtpLabel: '92.0% RTP · Dice Cage',
    rules: [
      'Bet on Big (total 11-17) or Small (total 4-10) sum of 3 dice.',
      'Triples lose on Big/Small bets.',
    ],
    payoutRows: [
      { label: 'Big / Small Sum', odds: '48.6%', payout: '2.0x' },
      { label: 'Specific Triple', odds: '0.5%', payout: '150.0x' },
    ],
  };
}

export function getPusherOddsSummary(): GameOddsSummary {
  return {
    title: 'Cap Pusher',
    rtpLabel: '91.5% RTP · Arcade Machine',
    rules: [
      'Drop a bottle cap onto the vibrating metal shelf.',
      'Push resting caps over the front ledge into your tray!',
    ],
    payoutRows: [
      { label: 'Cap Cascade (3+ Caps)', odds: '15.0%', payout: '5.0x' },
      { label: 'Single Cap Drop', odds: '45.0%', payout: '2.0x' },
    ],
  };
}
