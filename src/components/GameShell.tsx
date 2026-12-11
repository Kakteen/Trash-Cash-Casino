import { useEffect, useState, type ReactNode } from 'react';
import { Flame, HelpCircle, X, Zap } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { computeAllInBet, getActiveMultiplier, isAllInWager } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import type { GameOddsSummary } from '../games/lateGamesLogic';
import { BottleCapIcon } from './CartoonIcons';

export const STANDARD_BETS = [10, 25, 50, 100, 250] as const;

interface GameShellProps {
  title: string;
  subtitle: string;
  state: PlayerProgressState;
  odds: GameOddsSummary;
  bet: number;
  onChangeBet?: (nextBet: number) => void;
  betLocked?: boolean;
  betOptions?: readonly number[];
  statusText: string;
  statusTone?: 'neutral' | 'win' | 'loss' | 'jackpot';
  rightHeaderSlot?: ReactNode;
  children: ReactNode;
}

export function GameShell({
  title,
  subtitle,
  state,
  odds,
  bet,
  onChangeBet,
  betLocked = false,
  betOptions = STANDARD_BETS,
  statusText,
  statusTone = 'neutral',
  rightHeaderSlot,
  children,
}: GameShellProps) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const frenzyActive = getActiveMultiplier(state, Date.now()) > 1;
  const allInAmount = computeAllInBet(state.caps);
  const allInSelected = isAllInWager(bet, state.caps);

  // Auto-clamp stale bet downward if balance dropped (e.g. after All-In loss + bailout)
  useEffect(() => {
    if (!onChangeBet || betLocked || state.caps <= 0) return;
    if (bet > state.caps) {
      const affordable = [...betOptions].reverse().find((b) => b <= state.caps);
      onChangeBet(affordable ?? state.caps);
    }
  }, [bet, betLocked, betOptions, onChangeBet, state.caps]);

  const handleAllIn = () => {
    if (!onChangeBet || betLocked || allInAmount <= 0) return;
    onChangeBet(allInAmount);
    casinoStore.triggerAllIn(allInAmount);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const lower = e.key.toLowerCase();
      if (lower === 'r') {
        e.preventDefault();
        setRulesOpen((prev) => !prev);
      } else if (lower === 'x' && !rulesOpen && !betLocked && onChangeBet && allInAmount > 0) {
        e.preventDefault();
        onChangeBet(allInAmount);
        casinoStore.triggerAllIn(allInAmount);
      } else if (e.key === 'Escape' && rulesOpen) {
        e.stopPropagation();
        setRulesOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rulesOpen, betLocked, onChangeBet, allInAmount]);

  const statusColors =
    statusTone === 'jackpot'
      ? 'bg-amber-400 text-[#140F1D]'
      : statusTone === 'win'
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
        : statusTone === 'loss'
          ? 'bg-rose-500/20 text-rose-300 border-rose-400'
          : 'bg-slate-900/90 text-slate-100 border-[#140F1D]';

  return (
    <main className="pointer-events-none flex-1 flex flex-col justify-end md:justify-center items-center px-2.5 sm:px-6 pb-2.5 sm:pb-5 pt-1.5 overflow-hidden">
      <section
        aria-label={title}
        className="pointer-events-auto cartoon-panel rounded-3xl w-full max-w-[960px] md:ml-28 max-h-[calc(100vh-76px)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 border-b-2 border-[#140F1D] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg sm:text-2xl font-bold text-amber-300 truncate">
                {title}
              </h1>
              {frenzyActive && (
                <span className="inline-flex items-center gap-1 bg-pink-500 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-lg border-2 border-[#140F1D] shrink-0">
                  <Flame className="w-3 h-3" />
                  2X
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 truncate">{subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {rightHeaderSlot}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setRulesOpen(true);
              }}
              aria-label={`Rules and fair odds for ${title}`}
              className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl px-2.5 sm:px-3 py-1.5 min-h-[38px] flex items-center gap-1.5 text-xs font-bold whitespace-nowrap"
            >
              <HelpCircle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Rules &amp; Odds</span>
            </button>
          </div>
        </div>

        {/* Scrollable Game Content */}
        <div className="alley-scroll overflow-y-auto flex-1 p-3 sm:p-4 space-y-3">
          {/* Status Ribbon */}
          <div
            className={`rounded-2xl border-2 px-3.5 py-2 text-xs sm:text-sm font-bold text-center transition-colors ${statusColors}`}
            aria-live="polite"
          >
            {statusText}
          </div>

          {children}

          {/* Bet Selector Strip + Always-Available ALL IN */}
          {onChangeBet && (
            <div
              className={`cartoon-card rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
                allInSelected ? 'ring-2 ring-rose-400' : ''
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <BottleCapIcon className="w-4 h-4" />
                <span>Bet:</span>
                <span className="font-mono-num text-amber-300 text-sm">
                  {bet.toLocaleString()} Caps
                </span>
                {allInSelected && (
                  <span className="bg-rose-500 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border border-[#140F1D]">
                    ALL IN
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {betOptions.map((opt) => {
                  const active = bet === opt;
                  const disabled = betLocked || (state.caps < opt && !active);
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        soundEngine.playClick();
                        onChangeBet(opt);
                      }}
                      className={`cartoon-btn rounded-xl px-2.5 py-1 min-h-[36px] font-mono-num text-xs font-bold ${
                        active
                          ? 'bg-amber-400 text-[#140F1D]'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-100 disabled:opacity-45'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={betLocked || allInAmount <= 0}
                  onClick={handleAllIn}
                  aria-label={`Go All In with ${allInAmount} Bottle Caps`}
                  className={`cartoon-btn rounded-xl px-3 py-1 min-h-[36px] text-xs font-extrabold uppercase flex items-center gap-1 whitespace-nowrap ${
                    allInSelected
                      ? 'bg-gradient-to-r from-rose-500 to-amber-400 text-[#140F1D] ring-2 ring-yellow-200'
                      : 'bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-45'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>All In</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Rules & Fair Odds Modal */}
      {rulesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-odds-modal-title"
          className="pointer-events-auto fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRulesOpen(false);
          }}
        >
          <div className="cartoon-panel rounded-3xl w-full max-w-[640px] max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b-2 border-[#140F1D] flex items-center justify-between gap-4">
              <div>
                <h2 id="game-odds-modal-title" className="font-display text-xl font-bold text-amber-300">
                  {odds.title} · Rules &amp; Alley Odds
                </h2>
                <p className="text-xs font-mono-num font-bold text-emerald-400 mt-0.5">
                  {odds.rtpLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRulesOpen(false);
                }}
                aria-label="Close rules popup"
                className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl p-2 min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="alley-scroll overflow-y-auto p-5 space-y-4 text-sm">
              <ul className="space-y-1.5 text-slate-200 list-disc pl-5">
                {odds.rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-700 text-xs text-slate-400">
                      <th className="py-2 pr-3">Outcome</th>
                      <th className="py-2 px-2">Probability / Odds</th>
                      <th className="py-2 pl-2 text-right">Payout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-xs sm:text-sm">
                    {odds.payoutRows.map((row) => (
                      <tr key={row.label}>
                        <td className="py-2 pr-3 font-semibold text-slate-100">{row.label}</td>
                        <td className="py-2 px-2 font-mono-num text-slate-300">{row.odds}</td>
                        <td className="py-2 pl-2 font-mono-num font-bold text-amber-300 text-right">
                          {row.payout}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
