import { useEffect, useRef, useState } from 'react';
import { BarChart3, ChevronLeft, Flame, Gift, ShieldAlert, Skull, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  BENNY_CURSE_LIFT_COST,
  MAX_BAILOUTS_BEFORE_WIPE,
  canClaimDailyBonus,
  getActiveLuckMultiplier,
  getCapLuckProfile,
  getCasinoTierForLevel,
  getDailyBonusAmount,
  getFrenzyRemainingMs,
  getRaccoonLuckRemainingMs,
  isBennyCursed,
  isFrenzyActive,
  isRaccoonLuckActive,
  xpRequiredForLevel,
} from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { BottleCapIcon } from './CartoonIcons';

interface TopHudBarProps {
  state: PlayerProgressState;
  onOpenStats: () => void;
}

export function TopHudBar({ state, onOpenStats }: TopHudBarProps) {
  const [displayCaps, setDisplayCaps] = useState(state.caps);
  const displayCapsRef = useRef(state.caps);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const startVal = displayCapsRef.current;
    const targetVal = state.caps;
    if (startVal === targetVal) return;

    let rafId = 0;
    const duration = 360;
    const startTime = performance.now();

    const step = (ts: number) => {
      const t = Math.min(1, (ts - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (targetVal - startVal) * eased);
      displayCapsRef.current = next;
      setDisplayCaps(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [state.caps]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      casinoStore.tickFrenzyExpiration();
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  const tier = getCasinoTierForLevel(state.level);
  const xpNeeded = xpRequiredForLevel(state.level);
  const xpPct = Math.min(100, Math.round((state.xp / xpNeeded) * 100));
  const frenzyActive = isFrenzyActive(state, nowMs);
  const frenzySecs = Math.ceil(getFrenzyRemainingMs(state, nowMs) / 1000);
  const frenzyPct = frenzyActive ? Math.round((frenzySecs / 20) * 100) : state.frenzyMeter;
  const luckActive = isRaccoonLuckActive(state, nowMs);
  const cursed = isBennyCursed(state);
  const luckSecs = Math.ceil(getRaccoonLuckRemainingMs(state, nowMs) / 1000);
  const luckMult = getActiveLuckMultiplier(state, nowMs);
  const dailyReady = canClaimDailyBonus(state, nowMs);
  const dailyAmount = getDailyBonusAmount(state.level);
  const inGame = state.activeScreen !== 'lobby' && state.activeScreen !== 'title';
  const bustsUsed = state.stats.bailoutsClaimed;
  const luck = getCapLuckProfile(state.caps, luckMult);
  const luckTextClass =
    luck.tone === 'emerald'
      ? 'text-emerald-400'
      : luck.tone === 'amber'
        ? 'text-amber-300'
        : luck.tone === 'orange'
          ? 'text-orange-400'
          : 'text-rose-400';

  return (
    <header className="pointer-events-auto w-full px-2 sm:px-4 pt-2 z-20">
      <div className="cartoon-panel rounded-2xl px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2 sm:gap-3 max-w-[1380px] mx-auto">
        {/* Left: Back or Level + Tier XP */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          {inGame ? (
            <button
              type="button"
              onClick={() => casinoStore.navigate('lobby')}
              aria-label="Back to Lobby"
              className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl px-2.5 sm:px-3 py-1.5 min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Lobby</span>
            </button>
          ) : (
            <div className="flex flex-col min-w-0 pr-1">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap">
                <span className="font-display text-amber-300">Lv.{state.level}</span>
                <span className="text-slate-500 hidden sm:inline">·</span>
                <span className="text-slate-100 truncate max-w-[120px] sm:max-w-[175px] hidden sm:inline">
                  {tier.name}
                </span>
              </div>
              <div
                className="w-14 sm:w-32 h-2 bg-slate-900 rounded-full border border-[#140F1D] overflow-hidden mt-0.5"
                title={`${state.xp}/${xpNeeded} XP`}
              >
                <div
                  className="h-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Center: Bottle Caps, Frenzy Progress, Raccoon Luck, Bailout Watch */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <div
            className="flex items-center gap-1.5 sm:gap-2 px-1.5 py-0.5"
            aria-label={`Balance ${displayCaps} Bottle Caps`}
          >
            <BottleCapIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
            <span className="font-mono-num text-sm sm:text-xl font-bold text-amber-300">
              {displayCaps.toLocaleString()}
            </span>
            <span className="text-[11px] font-bold text-amber-200/75 hidden md:inline tracking-wide">
              CAPS
            </span>
          </div>

          <div className="h-6 w-[2px] bg-slate-800 hidden sm:block" aria-hidden="true" />

          <div
            className="flex items-center gap-1.5"
            aria-label={
              frenzyActive
                ? `Frenzy 2x active for ${frenzySecs} seconds`
                : `Frenzy meter ${frenzyPct} percent`
            }
          >
            <Flame
              className={`w-4 h-4 shrink-0 ${frenzyActive ? 'text-pink-400' : 'text-orange-400'}`}
            />
            <div className="flex flex-col">
              <span className="text-[10px] sm:text-xs font-bold leading-none whitespace-nowrap">
                {frenzyActive ? (
                  <span className="text-pink-300 font-mono-num">2X FRENZY · {frenzySecs}s</span>
                ) : (
                  <span className="text-slate-300 font-mono-num">Frenzy {frenzyPct}%</span>
                )}
              </span>
              <div className="w-12 sm:w-24 h-1.5 bg-slate-900 rounded-full border border-[#140F1D] overflow-hidden mt-1">
                <div
                  className={`h-full transition-all duration-300 ${
                    frenzyActive ? 'bg-pink-400' : 'bg-orange-400'
                  }`}
                  style={{ width: `${frenzyPct}%` }}
                />
              </div>
            </div>
          </div>

          {luckActive && (
            <>
              <div className="h-6 w-[2px] bg-slate-800 hidden sm:block" aria-hidden="true" />
              <div
                className="flex items-center gap-1.5 text-emerald-300"
                aria-label={`10x Raccoon Luck active for ${luckSecs} seconds`}
              >
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-[11px] sm:text-xs font-extrabold font-mono-num whitespace-nowrap">
                  10X LUCK · {luckSecs}s
                </span>
              </div>
            </>
          )}

          {cursed && (
            <>
              <div className="h-6 w-[2px] bg-slate-800 hidden sm:block" aria-hidden="true" />
              <button
                type="button"
                onClick={() => casinoStore.liftCurse()}
                title={`Benny's Curse (-100x Bad Luck)! Click to bribe ${BENNY_CURSE_LIFT_COST} Caps to lift.`}
                aria-label={`Benny's Curse active (-100x Bad Luck). Click to pay ${BENNY_CURSE_LIFT_COST} Caps to lift.`}
                className="cartoon-btn bg-rose-600 hover:bg-rose-500 text-white rounded-xl px-2.5 py-1 min-h-[40px] flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold font-mono-num whitespace-nowrap"
              >
                <Skull className="w-4 h-4 shrink-0" />
                <span>-100X CURSE</span>
              </button>
            </>
          )}

          <div
            title={`Zero-Cap Busts (${bustsUsed}/${MAX_BAILOUTS_BEFORE_WIPE} wipes ALL progress) · Alley Odds: ${luck.tierLabel}`}
            aria-label={`Zero-Cap Busts ${bustsUsed} of ${MAX_BAILOUTS_BEFORE_WIPE}. Odds: ${luck.tierLabel}`}
            className="hidden md:flex items-center gap-2 pl-2 border-l-2 border-slate-800"
          >
            <ShieldAlert
              className={`w-4 h-4 shrink-0 ${
                bustsUsed >= MAX_BAILOUTS_BEFORE_WIPE - 1
                  ? 'text-rose-400'
                  : bustsUsed > 0
                    ? 'text-amber-400'
                    : 'text-slate-400'
              }`}
            />
            <div className="flex flex-col leading-none">
              <span
                className={`font-mono-num text-[11px] font-bold whitespace-nowrap ${
                  bustsUsed >= MAX_BAILOUTS_BEFORE_WIPE - 1 ? 'text-rose-300' : 'text-slate-200'
                }`}
              >
                Busts {bustsUsed}/{MAX_BAILOUTS_BEFORE_WIPE}
              </span>
              <span className={`text-[11px] font-bold whitespace-nowrap mt-0.5 ${luckTextClass}`}>
                {luck.tierLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Daily Bonus, Stats, Mute & Volume */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            disabled={!dailyReady}
            onClick={() => casinoStore.claimDaily()}
            aria-label={
              dailyReady ? `Claim Daily Bonus of ${dailyAmount} Caps` : 'Daily Bonus already claimed'
            }
            className={`cartoon-btn rounded-xl px-2.5 sm:px-3 py-1.5 min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 text-xs font-bold whitespace-nowrap ${
              dailyReady
                ? 'bg-emerald-500 hover:bg-emerald-400 text-[#140F1D]'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline font-mono-num">
              {dailyReady ? `+${dailyAmount}` : 'Claimed'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            aria-label="Stats and Achievements"
            className="cartoon-btn bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl px-2.5 sm:px-3 py-1.5 min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 text-xs font-bold whitespace-nowrap"
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Stats</span>
          </button>

          <button
            type="button"
            onClick={() => casinoStore.setMuted(!state.audio.muted)}
            aria-label={state.audio.muted ? 'Unmute audio' : 'Mute audio'}
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl p-2 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            {state.audio.muted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>

          <label className="hidden xl:flex items-center gap-1.5 px-1">
            <span className="sr-only">Master Volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(state.audio.volume * 100)}
              onChange={(e) => casinoStore.setVolume(Number(e.target.value) / 100)}
              aria-label="Master Volume"
              className="w-16 accent-amber-400 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </header>
  );
}
