export type GameCategory = 'races' | 'cards' | 'table' | 'machines' | 'risk';

export type CasinoTierId = 'dumpster' | 'shack' | 'speakeasy' | 'palace';

export interface CasinoTier {
  id: CasinoTierId;
  name: string;
  minLevel: number;
  subtitle: string;
  accentColor: string;
}

export interface GameDefinition {
  id: string;
  number: number;
  title: string;
  category: GameCategory;
  unlockLevel: number;
  tagline: string;
  implemented: boolean;
  iconKey: string;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  rewardCaps: number;
}

export interface PlayerStats {
  totalBets: number;
  totalWins: number;
  totalWagered: number;
  totalWon: number;
  biggestWin: number;
  currentStreak: number;
  bestStreak: number;
  frenzyTriggers: number;
  bailoutsClaimed: number;
  dailyBonusesClaimed: number;
}

export interface AudioSettings {
  muted: boolean;
  volume: number; // 0 to 1
}

export interface PlayerProgressState {
  caps: number;
  xp: number;
  level: number;
  progressiveJackpot: number;
  frenzyMeter: number; // 0 to 100
  frenzyEndsAt: number; // epoch ms, 0 if inactive
  luckBoostEndsAt: number; // epoch ms, 0 if inactive
  luckMultiplierOverride?: number; // optional permanent challenge modifier
  lastDailyBonusAt: number; // epoch ms, 0 if never claimed
  unlockedAchievements: string[];
  stats: PlayerStats;
  audio: AudioSettings;
  activeScreen: 'title' | 'lobby' | string; // 'title' | 'lobby' | gameId
}

export type DealerMood = 'idle' | 'excited' | 'win' | 'jackpot' | 'loss' | 'frenzy';
