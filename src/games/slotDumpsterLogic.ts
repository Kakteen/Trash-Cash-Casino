import { getCapLuckProfile } from '../game/progression';

export type SlotSymbolId =
  | 'tin_can'
  | 'fishbone'
  | 'banana'
  | 'pizza'
  | 'soda_cap'
  | 'diamond_bag'
  | 'lucky_raccoon';

export interface SlotSymbolSpec {
  id: SlotSymbolId;
  name: string;
  weight: number;
  threeOfAKindMultiplier: number; // applied to total bet when 3 match on a payline
  twoOfAKindMultiplier: number; // applied to total bet for 2 matching left-to-right on a payline (if > 0)
  color: string;
}

export const SLOT_SYMBOLS: readonly SlotSymbolSpec[] = [
  {
    id: 'tin_can',
    name: 'Rusty Tin Can',
    weight: 33,
    threeOfAKindMultiplier: 1.0,
    twoOfAKindMultiplier: 0,
    color: '#94A3B8',
  },
  {
    id: 'fishbone',
    name: 'Shiny Fishbone',
    weight: 26,
    threeOfAKindMultiplier: 1.3,
    twoOfAKindMultiplier: 0,
    color: '#CBD5E1',
  },
  {
    id: 'banana',
    name: 'Golden Banana Peel',
    weight: 18,
    threeOfAKindMultiplier: 2.0,
    twoOfAKindMultiplier: 0,
    color: '#FACC15',
  },
  {
    id: 'pizza',
    name: 'Alley Pizza Slice',
    weight: 12,
    threeOfAKindMultiplier: 3.5,
    twoOfAKindMultiplier: 0,
    color: '#FB923C',
  },
  {
    id: 'soda_cap',
    name: 'Mint Soda Cap',
    weight: 6,
    threeOfAKindMultiplier: 6.0,
    twoOfAKindMultiplier: 0,
    color: '#34D399',
  },
  {
    id: 'diamond_bag',
    name: 'Diamond Trash Bag',
    weight: 3,
    threeOfAKindMultiplier: 15,
    twoOfAKindMultiplier: 0,
    color: '#38BDF8',
  },
  {
    id: 'lucky_raccoon',
    name: 'Lucky Raccoon 7',
    weight: 2,
    threeOfAKindMultiplier: 35,
    twoOfAKindMultiplier: 0.5,
    color: '#F472B6',
  },
];

// 5 paylines across a 3 columns x 3 rows grid:
// Each entry gives [rowForCol0, rowForCol1, rowForCol2]
export const SLOT_PAYLINES: readonly { id: number; name: string; rows: readonly [number, number, number] }[] = [
  { id: 1, name: 'Middle Row', rows: [1, 1, 1] },
  { id: 2, name: 'Top Row', rows: [0, 0, 0] },
  { id: 3, name: 'Bottom Row', rows: [2, 2, 2] },
  { id: 4, name: 'Diagonal Down', rows: [0, 1, 2] },
  { id: 5, name: 'Diagonal Up', rows: [2, 1, 0] },
];

export const BET_OPTIONS = [5, 10, 25, 50, 100, 250] as const;

export interface PaylineHit {
  lineId: number;
  lineName: string;
  symbol: SlotSymbolSpec;
  matchCount: 2 | 3;
  matchStartCol?: 0 | 1;
  baseMultiplier: number;
  payout: number;
}

export interface SlotSpinResult {
  grid: [
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  ]; // grid[col][row]
  hits: PaylineHit[];
  basePayout: number;
  multiplierApplied: number;
  totalPayout: number;
  isJackpot: boolean;
  isBigWin: boolean;
}

// Hot weights & 2-match perks (~65% spin win chance & ~125-135% RTP when starting/low on caps)
const HOT_SLOT_WEIGHTS: Record<SlotSymbolId, number> = {
  tin_can: 8,
  fishbone: 13,
  banana: 22,
  pizza: 22,
  soda_cap: 16,
  diamond_bag: 10,
  lucky_raccoon: 9,
};

const COLD_SLOT_WEIGHTS: Record<SlotSymbolId, number> = {
  tin_can: 12,
  fishbone: 16,
  banana: 21,
  pizza: 20,
  soda_cap: 14,
  diamond_bag: 9,
  lucky_raccoon: 8,
};

const HOT_TWO_OF_A_KIND: Record<SlotSymbolId, number> = {
  tin_can: 0.3,
  fishbone: 0.4,
  banana: 0.55,
  pizza: 0.7,
  soda_cap: 0.95,
  diamond_bag: 1.35,
  lucky_raccoon: 1.8,
};

const MEGA_LUCK_WEIGHT_SCALE: Record<SlotSymbolId, number> = {
  tin_can: 0.25,
  fishbone: 0.35,
  banana: 0.7,
  pizza: 1.3,
  soda_cap: 2.2,
  diamond_bag: 4.2,
  lucky_raccoon: 6.5,
};

const CURSED_SLOT_WEIGHTS: Record<SlotSymbolId, number> = {
  tin_can: 35,
  fishbone: 35,
  banana: 20,
  pizza: 8,
  soda_cap: 1.5,
  diamond_bag: 0.4,
  lucky_raccoon: 0.1,
};

export function areBothSidesTwoMatchEnabled(bankrollCaps?: number, luckMultiplier = 1): boolean {
  if (luckMultiplier < 0) return false;
  if (luckMultiplier > 1) return true;
  if (bankrollCaps === undefined) return false;
  return getCapLuckProfile(bankrollCaps, luckMultiplier).heat < 0.55;
}

export function getSlotSymbolsForCaps(bankrollCaps?: number, luckMultiplier = 1): SlotSymbolSpec[] {
  if (bankrollCaps === undefined && luckMultiplier === 1) {
    return SLOT_SYMBOLS.map((s) => ({ ...s }));
  }
  if (luckMultiplier < 0) {
    return SLOT_SYMBOLS.map((s) => ({
      ...s,
      weight: CURSED_SLOT_WEIGHTS[s.id],
      threeOfAKindMultiplier: Math.max(0.1, Math.round(s.threeOfAKindMultiplier * 0.2 * 10) / 10),
      twoOfAKindMultiplier: 0,
    }));
  }
  const safeCaps = bankrollCaps ?? 500;
  const { heat } = getCapLuckProfile(safeCaps, luckMultiplier);
  const coldMix = Math.pow(heat, 1.55);
  const twoMatchScale = Math.max(0, 1 - heat * 1.1);
  const luckScale = luckMultiplier > 1 ? Math.min(10, luckMultiplier) / 10 : 0;

  return SLOT_SYMBOLS.map((s) => {
    const hot = HOT_SLOT_WEIGHTS[s.id];
    const cold = COLD_SLOT_WEIGHTS[s.id];
    let weight = hot + (cold - hot) * coldMix;
    if (luckScale > 0) {
      const megaWeight = hot * MEGA_LUCK_WEIGHT_SCALE[s.id];
      weight = weight + (megaWeight - weight) * luckScale;
    }
    weight = Math.round(weight * 100) / 100;

    const hotTwo = HOT_TWO_OF_A_KIND[s.id];
    const baseTwo = s.twoOfAKindMultiplier;
    const rawTwo = baseTwo + (hotTwo - baseTwo) * twoMatchScale;
    const twoOfAKindMultiplier =
      rawTwo >= 0.2 ? Math.round(rawTwo * 20) / 20 : baseTwo;

    return { ...s, weight, twoOfAKindMultiplier };
  });
}

export function getTotalWeight(bankrollCaps?: number, luckMultiplier = 1): number {
  return getSlotSymbolsForCaps(bankrollCaps, luckMultiplier).reduce((sum, s) => sum + s.weight, 0);
}

export function pickWeightedSymbol(
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): SlotSymbolSpec {
  const symbols = getSlotSymbolsForCaps(bankrollCaps, luckMultiplier);
  const total = symbols.reduce((sum, s) => sum + s.weight, 0);
  let roll = rng() * total;
  for (const sym of symbols) {
    roll -= sym.weight;
    if (roll < 0) return sym;
  }
  return symbols[0];
}

export function evaluateSlotGrid(
  grid: [
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  ],
  bet: number,
  activeMultiplier = 1,
  bankrollCaps?: number,
  luckMultiplier = 1,
): SlotSpinResult {
  const symbols = getSlotSymbolsForCaps(bankrollCaps, luckMultiplier);
  const hits: PaylineHit[] = [];
  let basePayout = 0;
  let isJackpot = false;

  const bothSides = areBothSidesTwoMatchEnabled(bankrollCaps, luckMultiplier);

  for (const line of SLOT_PAYLINES) {
    const s0 = grid[0][line.rows[0]];
    const s1 = grid[1][line.rows[1]];
    const s2 = grid[2][line.rows[2]];

    const spec0 = symbols.find((s) => s.id === s0)!;
    const spec1 = symbols.find((s) => s.id === s1)!;

    if (s0 === s1 && s1 === s2) {
      const win = Math.max(1, Math.round(bet * spec0.threeOfAKindMultiplier));
      basePayout += win;
      if (s0 === 'lucky_raccoon') {
        isJackpot = true;
      }
      hits.push({
        lineId: line.id,
        lineName: line.name,
        symbol: spec0,
        matchCount: 3,
        baseMultiplier: spec0.threeOfAKindMultiplier,
        payout: Math.round(win * activeMultiplier),
      });
    } else if (s0 === s1 && spec0.twoOfAKindMultiplier > 0) {
      const win = Math.max(1, Math.round(bet * spec0.twoOfAKindMultiplier));
      basePayout += win;
      hits.push({
        lineId: line.id,
        lineName: line.name,
        symbol: spec0,
        matchCount: 2,
        baseMultiplier: spec0.twoOfAKindMultiplier,
        payout: Math.round(win * activeMultiplier),
      });
    } else if (bothSides && s1 === s2 && spec1.twoOfAKindMultiplier > 0) {
      const win = Math.max(1, Math.round(bet * spec1.twoOfAKindMultiplier));
      basePayout += win;
      hits.push({
        lineId: line.id,
        lineName: line.name,
        symbol: spec1,
        matchCount: 2,
        matchStartCol: 1,
        baseMultiplier: spec1.twoOfAKindMultiplier,
        payout: Math.round(win * activeMultiplier),
      });
    }
  }

  const totalPayout = Math.round(basePayout * activeMultiplier);
  const isBigWin = isJackpot || totalPayout >= bet * 10;

  return {
    grid,
    hits,
    basePayout,
    multiplierApplied: activeMultiplier,
    totalPayout,
    isJackpot,
    isBigWin,
  };
}

export function spinDumpsterSlots(
  bet: number,
  activeMultiplier = 1,
  rng: () => number = Math.random,
  bankrollCaps?: number,
  luckMultiplier = 1,
): SlotSpinResult {
  const grid: [
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  ] = [
    [
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
    ],
    [
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
    ],
    [
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
      pickWeightedSymbol(rng, bankrollCaps, luckMultiplier).id,
    ],
  ];

  return evaluateSlotGrid(grid, bet, activeMultiplier, bankrollCaps, luckMultiplier);
}

/**
 * Computes exact mathematical Return-To-Player (RTP) and symbol odds
 * across all 5 paylines for transparent display in the Odds Viewer.
 */
export function computeSlotOddsReport(bankrollCaps?: number, luckMultiplier = 1): {
  totalWeight: number;
  theoreticalRtpPercent: number;
  anyWinProbabilityPercent: number;
  rows: Array<{
    symbol: SlotSymbolSpec;
    singleReelChancePercent: number;
    threeMatchPerLineChancePercent: number;
    expectedContributionPercent: number;
  }>;
} {
  const symbols = getSlotSymbolsForCaps(bankrollCaps, luckMultiplier);
  const bothSides = areBothSidesTwoMatchEnabled(bankrollCaps, luckMultiplier);
  const totalWeight = symbols.reduce((sum, s) => sum + s.weight, 0);
  const numLines = SLOT_PAYLINES.length;
  let rtp = 0;
  let singleLineWinProb = 0;

  const rows = symbols.map((sym) => {
    const p = sym.weight / totalWeight;
    const p3 = p * p * p;
    const twoFactor = bothSides ? 2 : 1;
    const p2 = sym.twoOfAKindMultiplier > 0 ? twoFactor * p * p * (1 - p) : 0;

    singleLineWinProb += p3 + p2;
    const contrib =
      numLines *
      (p3 * sym.threeOfAKindMultiplier + p2 * sym.twoOfAKindMultiplier) *
      100;
    rtp += contrib;

    return {
      symbol: sym,
      singleReelChancePercent: p * 100,
      threeMatchPerLineChancePercent: p3 * 100,
      expectedContributionPercent: contrib,
    };
  });

  // Approximate probability of hitting at least 1 payline across 5 independent-ish lines
  const anyWinProbabilityPercent = (1 - Math.pow(1 - singleLineWinProb, numLines)) * 100;

  return {
    totalWeight,
    theoreticalRtpPercent: rtp,
    anyWinProbabilityPercent,
    rows,
  };
}
