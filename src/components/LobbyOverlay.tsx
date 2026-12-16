import { useMemo, useState } from 'react';
import { ArrowRight, Crown, Lock, Search } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  CASINO_TIERS,
  GAME_CATALOG,
  getCasinoTierForLevel,
  xpRequiredForLevel,
} from '../game/progression';
import { casinoStore } from '../game/store';
import type { GameCategory, GameDefinition, PlayerProgressState } from '../game/types';
import { CategoryIconSVG, SlotSymbolSVG } from './CartoonIcons';

const CATEGORY_TABS: Array<{ id: 'all' | GameCategory; label: string }> = [
  { id: 'all', label: `All (${GAME_CATALOG.length})` },
  { id: 'machines', label: 'Machines' },
  { id: 'races', label: 'Races' },
  { id: 'cards', label: 'Cards' },
  { id: 'table', label: 'Table' },
  { id: 'risk', label: 'Risk' },
];

const CATEGORY_ACCENT: Record<GameCategory, { card: string; iconBg: string; label: string }> = {
  machines: {
    card: 'bg-emerald-950/90 hover:bg-emerald-900/95 ring-1 ring-emerald-400/50',
    iconBg: 'bg-amber-300',
    label: 'text-emerald-300',
  },
  races: {
    card: 'bg-sky-950/90 hover:bg-sky-900/95 ring-1 ring-sky-400/50',
    iconBg: 'bg-sky-300',
    label: 'text-sky-300',
  },
  cards: {
    card: 'bg-rose-950/90 hover:bg-rose-900/95 ring-1 ring-rose-400/50',
    iconBg: 'bg-rose-300',
    label: 'text-rose-300',
  },
  table: {
    card: 'bg-indigo-950/90 hover:bg-indigo-900/95 ring-1 ring-indigo-400/50',
    iconBg: 'bg-indigo-300',
    label: 'text-indigo-300',
  },
  risk: {
    card: 'bg-amber-950/90 hover:bg-amber-900/95 ring-1 ring-amber-400/50',
    iconBg: 'bg-orange-300',
    label: 'text-amber-300',
  },
};

export function LobbyOverlay({ state }: { state: PlayerProgressState }) {
  const [filter, setFilter] = useState<'all' | GameCategory>('all');
  const [unlockedOnly, setUnlockedOnly] = useState(false);
  const [search, setSearch] = useState('');

  const tier = getCasinoTierForLevel(state.level);
  const nextTier = CASINO_TIERS.find((t) => t.minLevel > state.level);
  const xpNeeded = xpRequiredForLevel(state.level);
  const unlockedCount = GAME_CATALOG.filter((g) => g.implemented && state.level >= g.unlockLevel).length;

  const visibleGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...GAME_CATALOG]
      .sort((a, b) => {
        const aUnlocked = a.implemented && state.level >= a.unlockLevel;
        const bUnlocked = b.implemented && state.level >= b.unlockLevel;
        if (aUnlocked !== bUnlocked) return aUnlocked ? -1 : 1;
        return a.unlockLevel - b.unlockLevel || a.number - b.number;
      })
      .filter((g) => (filter === 'all' ? true : g.category === filter))
      .filter((g) => (unlockedOnly ? g.implemented && state.level >= g.unlockLevel : true))
      .filter((g) =>
        q.length === 0
          ? true
          : g.title.toLowerCase().includes(q) || g.tagline.toLowerCase().includes(q),
      );
  }, [filter, unlockedOnly, search, state.level]);

  const handleGameClick = (game: GameDefinition) => {
    soundEngine.playClick();
    if (state.level < game.unlockLevel) {
      casinoStore.setDealerMood(
        'loss',
        `Reach Level ${game.unlockLevel} to unlock ${game.title}! Play live games to earn XP.`,
      );
      casinoStore.emitToast(
        `${game.title} Locked (Lv.${game.unlockLevel})`,
        `You are Level ${state.level} — ${Math.max(0, xpNeeded - state.xp)} XP to Lv.${state.level + 1}.`,
        'amber',
      );
      return;
    }

    casinoStore.navigate(game.id);
  };

  return (
    <main className="pointer-events-none flex-1 flex flex-col justify-end md:justify-center items-center px-3 sm:px-6 pb-3 sm:pb-6 pt-2 overflow-hidden">
      <section
        aria-label="Casino Lobby Map"
        className="pointer-events-auto cartoon-panel rounded-3xl w-full max-w-[1060px] lg:ml-28 max-h-[calc(100vh-88px)] flex flex-col overflow-hidden"
      >
        {/* Header & Category Tabs */}
        <div className="px-4 sm:px-6 pt-4 pb-3 border-b-2 border-[#140F1D] flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-amber-300 tracking-wide">
                {tier.name} · Floor Map
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                {unlockedCount}/{GAME_CATALOG.length} Tables Open · Streak:{' '}
                <span className="font-mono-num font-bold text-slate-100">{state.stats.currentStreak}</span>
                {nextTier ? ` · Next Venue: ${nextTier.name} (Lv.${nextTier.minLevel})` : ' · Max Venue Tier'}
              </p>
            </div>

            <div className="inline-flex items-center gap-2 bg-amber-400 text-[#140F1D] border-2 border-[#140F1D] rounded-xl px-3.5 py-1.5 self-start sm:self-auto shrink-0">
              <Crown className="w-4 h-4 shrink-0" />
              <span className="text-xs font-extrabold uppercase tracking-wide">Jackpot</span>
              <span className="font-mono-num text-sm sm:text-base font-extrabold">
                {state.progressiveJackpot.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {CATEGORY_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setFilter(tab.id);
                    }}
                    className={`cartoon-btn rounded-xl px-3 py-1.5 min-h-[40px] text-xs font-bold whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-amber-400 text-[#140F1D]'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label className="flex items-center gap-1.5 bg-slate-900 border-2 border-[#140F1D] rounded-xl px-2.5 py-1 min-h-[40px] focus-within:ring-2 focus-within:ring-amber-400">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find game..."
                  aria-label="Filter casino games"
                  className="w-28 sm:w-36 bg-transparent text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setUnlockedOnly((prev) => !prev);
                }}
                aria-pressed={unlockedOnly}
                className={`cartoon-btn rounded-xl px-3 py-1.5 min-h-[40px] text-xs font-bold whitespace-nowrap ${
                  unlockedOnly
                    ? 'bg-emerald-400 text-[#140F1D]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                {unlockedOnly ? 'Unlocked Only' : 'Show All'}
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Casino Floor Map */}
        <div className="alley-scroll overflow-y-auto p-3 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleGames.length === 0 ? (
            <div className="col-span-full text-center py-8 text-sm text-slate-400">
              No matching alley games found. Clear your search or toggle Show All.
            </div>
          ) : (
            visibleGames.map((game) => {
              const unlocked = game.implemented && state.level >= game.unlockLevel;
              const style = CATEGORY_ACCENT[game.category];
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => handleGameClick(game)}
                  className={`cartoon-btn text-left rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 min-h-[112px] ${
                    unlocked ? style.card : 'bg-slate-900/90 hover:bg-slate-800/95 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl border-2 border-[#140F1D] flex items-center justify-center shrink-0 ${
                          unlocked ? style.iconBg : 'bg-slate-800'
                        }`}
                      >
                        {game.id === 'slot-dumpster' || game.id === 'slot-palace' ? (
                          <SlotSymbolSVG id="lucky_raccoon" className="w-8 h-8" />
                        ) : (
                          <CategoryIconSVG category={game.category} className="w-6 h-6" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-base font-bold text-slate-50 truncate">
                          {game.title}
                        </div>
                        <div className={`text-[11px] font-bold capitalize ${unlocked ? style.label : 'text-slate-400'}`}>
                          {game.category} · Lv.{game.unlockLevel}
                        </div>
                      </div>
                    </div>

                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-amber-300 text-xs font-extrabold shrink-0 pt-0.5">
                        <span>Play</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400 text-[11px] font-bold font-mono-num shrink-0 pt-0.5">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Lv.{game.unlockLevel}</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-300 leading-snug line-clamp-2">{game.tagline}</p>
                </button>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}
