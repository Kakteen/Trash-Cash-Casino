import { useState } from 'react';
import { CheckCircle2, RotateCcw, Skull, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  ACHIEVEMENTS,
  BENNY_CURSE_LIFT_COST,
  CASINO_TIERS,
  MAX_BAILOUTS_BEFORE_WIPE,
  getActiveLuckMultiplier,
  getCapLuckProfile,
  getCasinoTierForLevel,
  isBennyCursed,
  xpRequiredForLevel,
} from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';

interface StatsModalProps {
  open: boolean;
  state: PlayerProgressState;
  onClose: () => void;
}

export function StatsModal({ open, state, onClose }: StatsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const { stats } = state;
  const currentTier = getCasinoTierForLevel(state.level);
  const luck = getCapLuckProfile(state.caps, getActiveLuckMultiplier(state, Date.now()));
  const netProfit = stats.totalWon - stats.totalWagered;
  const winRate =
    stats.totalBets > 0 ? ((stats.totalWins / stats.totalBets) * 100).toFixed(1) : '0.0';
  const xpNeeded = xpRequiredForLevel(state.level);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-modal-title"
      className="pointer-events-auto fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setConfirmReset(false);
          onClose();
        }
      }}
    >
      <div className="cartoon-panel rounded-3xl w-full max-w-[780px] max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b-2 border-[#140F1D] flex items-center justify-between gap-4">
          <div>
            <h2 id="stats-modal-title" className="font-display text-2xl font-bold text-amber-300">
              Alley Ledger &amp; Achievements
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Level {state.level} · {currentTier.name} ·{' '}
              <span className="font-mono-num">
                {state.xp}/{xpNeeded} XP
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setConfirmReset(false);
              onClose();
            }}
            aria-label="Close Stats and Achievements"
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl p-2 min-h-[42px] min-w-[42px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="alley-scroll overflow-y-auto p-5 space-y-6">
          {/* Audio Volume Controls */}
          <section className="cartoon-card rounded-2xl p-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => casinoStore.setMuted(!state.audio.muted)}
                aria-label={state.audio.muted ? 'Unmute sound' : 'Mute sound'}
                className="cartoon-btn bg-slate-800 rounded-xl p-2 min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                {state.audio.muted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                )}
              </button>
              <span className="text-sm font-bold text-slate-100">Sound Volume</span>
            </div>
            <div className="flex items-center gap-3 flex-1 max-w-[220px]">
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(state.audio.volume * 100)}
                onChange={(e) => casinoStore.setVolume(Number(e.target.value) / 100)}
                aria-label="Audio volume slider"
                className="w-full accent-amber-400 cursor-pointer"
              />
              <span className="font-mono-num text-xs font-bold text-slate-300 w-9 text-right">
                {state.audio.muted ? '0%' : `${Math.round(state.audio.volume * 100)}%`}
              </span>
            </div>
          </section>

          {/* Key Stats Grid */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Plays', value: stats.totalBets.toLocaleString() },
              { label: 'Wins / Rate', value: `${stats.totalWins} (${winRate}%)` },
              { label: 'Biggest Win', value: `${stats.biggestWin.toLocaleString()} Caps` },
              {
                label: 'Net Profit',
                value: `${netProfit >= 0 ? '+' : ''}${netProfit.toLocaleString()} Caps`,
              },
              { label: 'Total Wagered', value: `${stats.totalWagered.toLocaleString()}` },
              { label: 'Total Won', value: `${stats.totalWon.toLocaleString()}` },
              { label: 'Win Streak', value: `${stats.currentStreak} (Best ${stats.bestStreak})` },
              { label: 'Jackpot Pool', value: `${state.progressiveJackpot.toLocaleString()} Caps` },
              {
                label: 'Zero-Cap Busts',
                value: `${stats.bailoutsClaimed}/${MAX_BAILOUTS_BEFORE_WIPE}`,
              },
              {
                label: 'Alley Odds Tier',
                value: `${luck.tierLabel} (${Math.round(luck.rtpTarget * 100)}%)`,
              },
            ].map((item) => (
              <div key={item.label} className="cartoon-card rounded-2xl p-3">
                <div className="text-[11px] font-bold text-slate-400">{item.label}</div>
                <div className="font-mono-num text-base font-bold text-slate-50 mt-1">
                  {item.value}
                </div>
              </div>
            ))}
          </section>

          {isBennyCursed(state) && (
            <section className="cartoon-card rounded-2xl p-4 bg-rose-950/55 border-rose-500/70 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Skull className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display text-base font-bold text-rose-300">
                    Benny&apos;s Curse Active (-100x Bad Luck)
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    You poked Bandit Benny too fast! Pay {BENNY_CURSE_LIFT_COST} Caps to lift the Bad Luck curse.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => casinoStore.liftCurse()}
                disabled={state.caps < BENNY_CURSE_LIFT_COST}
                className="cartoon-btn bg-rose-500 hover:bg-rose-400 disabled:bg-slate-700 disabled:text-slate-400 text-white rounded-xl px-4 py-2.5 min-h-[40px] text-xs font-bold whitespace-nowrap shrink-0"
              >
                Lift Curse (-{BENNY_CURSE_LIFT_COST} Caps)
              </button>
            </section>
          )}

          {stats.bailoutsClaimed > 0 && (
            <section className="cartoon-card rounded-2xl p-4 bg-amber-950/40 border-amber-500/50 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <div className="font-display text-base font-bold text-amber-300">
                  Alley Record: {stats.bailoutsClaimed}/{MAX_BAILOUTS_BEFORE_WIPE} Busts Used
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Pay 250 Caps to clear 1 bailout warning from Bandit Benny’s ledger.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  casinoStore.buyBackBailout();
                }}
                disabled={state.caps < 250}
                className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-xl px-4 py-2.5 min-h-[40px] text-xs font-bold whitespace-nowrap shrink-0"
              >
                Buy Back Bailout (-250 Caps)
              </button>
            </section>
          )}

          {/* Casino Upgrade Tiers */}
          <section className="space-y-2.5">
            <h3 className="font-display text-lg font-bold text-slate-100">
              Casino Upgrade Roadmap
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CASINO_TIERS.map((tier) => {
                const reached = state.level >= tier.minLevel;
                return (
                  <div
                    key={tier.id}
                    className={`cartoon-card rounded-2xl p-3 flex items-center justify-between gap-3 ${
                      reached ? 'ring-2 ring-amber-400/70' : 'opacity-65'
                    }`}
                  >
                    <div>
                      <div className="font-display text-base font-bold text-amber-300">
                        {tier.name}
                      </div>
                      <div className="text-xs text-slate-300">{tier.subtitle}</div>
                    </div>
                    <span
                      className={`font-mono-num text-xs font-bold shrink-0 ${
                        reached ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {reached ? 'Unlocked' : `Lv.${tier.minLevel}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Achievements */}
          <section className="space-y-2.5">
            <h3 className="font-display text-lg font-bold text-slate-100 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-300" />
              <span>
                Achievements ({state.unlockedAchievements.length}/{ACHIEVEMENTS.length})
              </span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = state.unlockedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`cartoon-card rounded-2xl p-3 flex items-start justify-between gap-3 ${
                      unlocked ? 'bg-emerald-950/80 ring-2 ring-emerald-400/70' : 'opacity-70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-50 flex items-center gap-1.5">
                        {unlocked && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                        <span className="truncate">{ach.title}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">{ach.description}</p>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                      +{ach.rewardCaps}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Save Reset */}
          <section className="pt-2 border-t-2 border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              Want a fresh run from Level 1 (500 Bottle Caps)?
            </div>
            {confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    casinoStore.resetProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="cartoon-btn bg-rose-500 hover:bg-rose-400 text-white rounded-xl px-3.5 py-2 min-h-[40px] text-xs font-bold"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setConfirmReset(false);
                  }}
                  className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl px-3.5 py-2 min-h-[40px] text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmReset(true);
                }}
                className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-rose-300 rounded-xl px-3.5 py-2 min-h-[40px] text-xs font-bold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Save</span>
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
