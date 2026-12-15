import { useState } from 'react';
import { Crown, Lock, Play } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { GAME_CATALOG, getCasinoTierForLevel } from '../game/progression';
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

export function LobbyOverlay({ state }: { state: PlayerProgressState }) {
  const [filter, setFilter] = useState<'all' | GameCategory>('all');
  const tier = getCasinoTierForLevel(state.level);
  const playableCount = GAME_CATALOG.filter((g) => g.implemented).length;

  const visibleGames =
    filter === 'all' ? GAME_CATALOG : GAME_CATALOG.filter((g) => g.category === filter);

  const handleGameClick = (game: GameDefinition) => {
    soundEngine.playClick();
    if (!game.implemented) {
      casinoStore.setDealerMood(
        'idle',
        `${game.title} opens soon! Try one of the ${playableCount} live games right now!`,
      );
      casinoStore.emitToast(
        `${game.title} — Coming Soon`,
        `Play any of the ${playableCount} live alley games to earn XP & stack Caps!`,
        'amber',
      );
      return;
    }

    if (state.level < game.unlockLevel) {
      casinoStore.setDealerMood(
        'loss',
        `Reach Level ${game.unlockLevel} to unlock ${game.title}! Play live games to level up fast.`,
      );
      casinoStore.emitToast(
        `${game.title} Locked (Lv.${game.unlockLevel})`,
        `You are Level ${state.level} — keep playing to unlock this late-game table!`,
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
        className="pointer-events-auto cartoon-panel rounded-3xl w-full max-w-[1040px] md:ml-28 max-h-[calc(100vh-88px)] flex flex-col overflow-hidden"
      >
        {/* Header & Category Tabs */}
        <div className="px-4 sm:px-6 pt-4 pb-3 border-b-2 border-[#140F1D] flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-amber-300 tracking-wide">
                {tier.name} · Lobby Map
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                {tier.subtitle} · Streak: {state.stats.currentStreak} · Best: {state.stats.bestStreak}
              </p>
            </div>

            <div className="inline-flex items-center gap-2 bg-amber-400 text-[#140F1D] border-2 border-[#140F1D] rounded-xl px-3 py-1.5 self-start sm:self-auto shrink-0">
              <Crown className="w-4 h-4 shrink-0" />
              <span className="text-xs font-extrabold uppercase tracking-wide">Jackpot</span>
              <span className="font-mono-num text-sm font-extrabold">
                {state.progressiveJackpot.toLocaleString()}
              </span>
            </div>
          </div>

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
                  className={`cartoon-btn rounded-xl px-3 py-1.5 min-h-[38px] text-xs font-bold whitespace-nowrap shrink-0 ${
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
        </div>

        {/* Scrollable Casino Floor Map */}
        <div className="alley-scroll overflow-y-auto p-3 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleGames.map((game) => {
            const unlocked = game.implemented && state.level >= game.unlockLevel;
            return (
              <button
                key={game.id}
                type="button"
                onClick={() => handleGameClick(game)}
                className={`cartoon-btn text-left rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 min-h-[116px] ${
                  unlocked
                    ? 'bg-emerald-900/90 hover:bg-emerald-800/95 ring-2 ring-amber-300/80'
                    : game.implemented
                      ? 'bg-slate-900/95 hover:bg-slate-800/95 ring-1 ring-amber-400/30'
                      : 'bg-slate-900/75 hover:bg-slate-800/80 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border-2 border-[#140F1D] flex items-center justify-center shrink-0 ${
                        unlocked ? 'bg-amber-300' : 'bg-slate-800'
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
                      <div className="text-[11px] font-semibold text-slate-300 capitalize">
                        {game.category} · Lv.{game.unlockLevel}
                      </div>
                    </div>
                  </div>

                  {unlocked ? (
                    <span className="inline-flex items-center gap-1 bg-amber-400 text-[#140F1D] text-xs font-extrabold px-2.5 py-1 rounded-lg border-2 border-[#140F1D] shrink-0">
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Play
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 bg-slate-800 text-slate-300 text-[11px] font-bold px-2 py-1 rounded-lg border-2 border-[#140F1D] shrink-0">
                      <Lock className="w-3 h-3" />
                      {game.implemented ? `Lv.${game.unlockLevel}` : `Soon · Lv.${game.unlockLevel}`}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-300 leading-snug line-clamp-2">{game.tagline}</p>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
