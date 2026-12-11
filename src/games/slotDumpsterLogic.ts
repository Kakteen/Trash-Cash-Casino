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

export function getTotalWeight(): number {
  return SLOT_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
}

export function pickWeightedSymbol(rng: () => number = Math.random): SlotSymbolSpec {
  const total = getTotalWeight();
  let roll = rng() * total;
  for (const sym of SLOT_SYMBOLS) {
    roll -= sym.weight;
    if (roll < 0) return sym;
  }
  return SLOT_SYMBOLS[0];
}

export function evaluateSlotGrid(
  grid: [
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  ],
  bet: number,
  activeMultiplier = 1,
): SlotSpinResult {
  const hits: PaylineHit[] = [];
  let basePayout = 0;
  let isJackpot = false;

  for (const line of SLOT_PAYLINES) {
    const s0 = grid[0][line.rows[0]];
    const s1 = grid[1][line.rows[1]];
    const s2 = grid[2][line.rows[2]];

    const spec0 = SLOT_SYMBOLS.find((s) => s.id === s0)!;

    if (s0 === s1 && s1 === s2) {
      const win = Math.round(bet * spec0.threeOfAKindMultiplier);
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
      const win = Math.round(bet * spec0.twoOfAKindMultiplier);
      basePayout += win;
      hits.push({
        lineId: line.id,
        lineName: line.name,
        symbol: spec0,
        matchCount: 2,
        baseMultiplier: spec0.twoOfAKindMultiplier,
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
): SlotSpinResult {
  const grid: [
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
    [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  ] = [
    [
      pickWeightedSymbol(rng).id,
      pickWeightedSymbol(rng).id,
      pickWeightedSymbol(rng).id,
    ],
    [
      pickWeightedSymbol(rng).id,
      pickWeightedSymbol(rng).id,
      pickWeightedSymbol(rng).id,
    ],
    [
      pickWeightedSymbol(rng).id,
      pickWeightedSymbol(rng).id,
      pickWeightedSymbol(rng).id,
    ],
  ];

  return evaluateSlotGrid(grid, bet, activeMultiplier);
}

/**
 * Computes exact mathematical Return-To-Player (RTP) and symbol odds
 * across all 5 paylines for transparent display in the Odds Viewer.
 */
export function computeSlotOddsReport(): {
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
  const totalWeight = getTotalWeight();
  const numLines = SLOT_PAYLINES.length;
  let rtp = 0;
  let singleLineWinProb = 0;

  const rows = SLOT_SYMBOLS.map((sym) => {
    const p = sym.weight / totalWeight;
    const p3 = p * p * p;
    const p2 = sym.twoOfAKindMultiplier > 0 ? p * p * (1 - p) : 0;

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
