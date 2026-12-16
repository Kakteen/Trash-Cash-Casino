import { useEffect, useState } from 'react';
import { BookOpen, Play } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  computeAllInBet,
  computePercentBet,
  getActiveLuckMultiplier,
  getCapLuckProfile,
  isAllInWager,
} from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { slotBridge, type SlotUiSnapshot } from '../games/slotBridge';
import { BetSelector } from './BetSelector';
import { BottleCapIcon } from './CartoonIcons';

interface SlotControlsOverlayProps {
  state: PlayerProgressState;
  onOpenRules: () => void;
}

export function SlotControlsOverlay({ state, onOpenRules }: SlotControlsOverlayProps) {
  const [snap, setSnap] = useState<SlotUiSnapshot>(() => slotBridge.getSnapshot());
  const allInAmount = computeAllInBet(state.caps);
  const allInSelected = isAllInWager(snap.bet, state.caps);
  const luck = getCapLuckProfile(state.caps, getActiveLuckMultiplier(state, Date.now()));

  useEffect(() => {
    return slotBridge.subscribe(setSnap);
  }, []);

  // Ensure selected bet never exceeds player's current caps when idle
  useEffect(() => {
    if (!snap.spinning && state.caps > 0 && snap.bet > state.caps) {
      slotBridge.setBet(computePercentBet(20, state.caps));
    }
  }, [state.caps, snap.bet, snap.spinning]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'x' && !snap.spinning && allInAmount > 0) {
        e.preventDefault();
        slotBridge.setBet(allInAmount);
        casinoStore.triggerAllIn(allInAmount);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap.spinning, allInAmount]);

  return (
    <div className="pointer-events-none flex-1 flex flex-col justify-end px-2 sm:px-4 pb-2.5 sm:pb-4 z-10">
      <div
        className={`pointer-events-auto cartoon-panel rounded-2xl px-3 sm:px-5 py-2.5 sm:py-3 max-w-[920px] w-full mx-auto flex flex-col gap-2 ${
          allInSelected ? 'ring-2 ring-rose-400' : ''
        }`}
      >
        {/* Status / Outcome Line */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-extrabold text-amber-300 shrink-0">
              {luck.tierLabel}
            </span>
            <span className="text-slate-500 shrink-0">·</span>
            <p aria-live="polite" className="font-semibold text-slate-200 truncate">
              {snap.spinning ? 'Reels spinning...' : snap.lastSummary}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenRules();
            }}
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-xl px-3 py-1.5 min-h-[40px] text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            <span>Rules &amp; Odds</span>
          </button>
        </div>

        {/* Percentage Bet Selector + Slider + Caps Input + ALL IN + Spin CTA */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex-1 min-w-0">
            <BetSelector
              compact
              caps={state.caps}
              bet={snap.bet}
              onChangeBet={(nextBet) => slotBridge.setBet(nextBet)}
              disabled={snap.spinning}
            />
          </div>

          <button
            type="button"
            disabled={snap.spinning || state.caps < snap.bet || snap.bet <= 0}
            onClick={() => slotBridge.requestSpin()}
            className={`cartoon-btn rounded-2xl px-6 py-2.5 min-h-[54px] font-display text-lg sm:text-xl font-bold flex items-center justify-center gap-2 shrink-0 whitespace-nowrap ${
              allInSelected
                ? 'bg-gradient-to-r from-amber-400 to-rose-400 hover:brightness-105 text-[#140F1D]'
                : 'bg-emerald-400 hover:bg-emerald-300 text-[#140F1D]'
            }`}
          >
            <BottleCapIcon className="w-6 h-6" />
            <span>
              {snap.spinning
                ? 'SPINNING...'
                : allInSelected
                  ? `ALL IN (${snap.bet.toLocaleString()})`
                  : `SPIN (${snap.bet.toLocaleString()})`}
            </span>
            {!snap.spinning && <Play className="w-5 h-5 fill-current" />}
          </button>
        </div>
      </div>
    </div>
  );
}
