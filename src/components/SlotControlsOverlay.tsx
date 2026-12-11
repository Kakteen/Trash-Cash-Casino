import { useEffect, useState } from 'react';
import { BookOpen, Play } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import type { PlayerProgressState } from '../game/types';
import { slotBridge, type SlotUiSnapshot } from '../games/slotBridge';
import { BET_OPTIONS } from '../games/slotDumpsterLogic';
import { BottleCapIcon } from './CartoonIcons';

interface SlotControlsOverlayProps {
  state: PlayerProgressState;
  onOpenRules: () => void;
}

export function SlotControlsOverlay({ state, onOpenRules }: SlotControlsOverlayProps) {
  const [snap, setSnap] = useState<SlotUiSnapshot>(() => slotBridge.getSnapshot());

  useEffect(() => {
    return slotBridge.subscribe(setSnap);
  }, []);

  // Ensure selected bet never exceeds player's current caps when idle
  useEffect(() => {
    if (!snap.spinning && state.caps > 0 && snap.bet > state.caps) {
      const affordable = [...BET_OPTIONS].reverse().find((b) => b <= state.caps) ?? 5;
      slotBridge.setBet(Math.min(state.caps, affordable));
    }
  }, [state.caps, snap.bet, snap.spinning]);

  return (
    <div className="pointer-events-none flex-1 flex flex-col justify-end px-2 sm:px-4 pb-2.5 sm:pb-4 z-10">
      <div className="pointer-events-auto cartoon-panel rounded-2xl px-3 sm:px-5 py-2.5 sm:py-3 max-w-[920px] w-full mx-auto flex flex-col gap-2">
        {/* Status / Outcome Line */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
          <p aria-live="polite" className="font-semibold text-slate-200 truncate">
            {snap.spinning ? 'Reels spinning...' : snap.lastSummary}
          </p>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenRules();
            }}
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-xl px-2.5 py-1.5 min-h-[38px] text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            <span>Rules &amp; Odds</span>
          </button>
        </div>

        {/* Bet Selector & Spin CTA */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            <span className="text-xs font-bold text-slate-400 mr-1 shrink-0">BET</span>
            {BET_OPTIONS.map((amt) => {
              const selected = snap.bet === amt;
              const disabled = snap.spinning || state.caps < amt;
              return (
                <button
                  key={amt}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    soundEngine.playClick();
                    slotBridge.setBet(amt);
                  }}
                  className={`cartoon-btn rounded-xl px-2.5 py-1.5 min-h-[44px] min-w-[46px] text-xs sm:text-sm font-mono-num font-bold flex items-center justify-center gap-1 shrink-0 ${
                    selected
                      ? 'bg-amber-400 text-[#140F1D]'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                  }`}
                >
                  {amt}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={snap.spinning || state.caps < snap.bet}
            onClick={() => slotBridge.requestSpin()}
            className="cartoon-btn bg-emerald-400 hover:bg-emerald-300 text-[#140F1D] rounded-2xl px-6 py-2.5 min-h-[48px] font-display text-lg sm:text-xl font-bold flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
          >
            <BottleCapIcon className="w-6 h-6" />
            <span>{snap.spinning ? 'SPINNING...' : `SPIN (${snap.bet})`}</span>
            {!snap.spinning && <Play className="w-5 h-5 fill-current" />}
          </button>
        </div>
      </div>
    </div>
  );
}
