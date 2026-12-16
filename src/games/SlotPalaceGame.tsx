import { useEffect, useRef, useState } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  PALACE_SYMBOLS,
  getPalaceOddsSummary,
  spinPalaceSlots,
  type PalaceSymbolId,
} from './lateGamesLogic';

function PalaceSymbolIcon({ id }: { id: PalaceSymbolId }) {
  switch (id) {
    case 'bronze_cap':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true">
          <circle cx="24" cy="24" r="16" fill="#F59E0B" stroke="#140F1D" strokeWidth="3" />
          <circle cx="24" cy="24" r="10" fill="#FEF08A" stroke="#140F1D" strokeWidth="2.5" />
        </svg>
      );
    case 'velvet_die':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true">
          <rect x="9" y="9" width="30" height="30" rx="7" fill="#F8FAFC" stroke="#140F1D" strokeWidth="3" />
          <circle cx="17" cy="17" r="2.8" fill="#DC2626" />
          <circle cx="24" cy="24" r="2.8" fill="#DC2626" />
          <circle cx="31" cy="31" r="2.8" fill="#DC2626" />
        </svg>
      );
    case 'golden_chalice':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true">
          <path d="M13 10 H35 L31 25 C29 29 19 29 17 25 Z" fill="#FACC15" stroke="#140F1D" strokeWidth="3" strokeLinejoin="round" />
          <rect x="21" y="27" width="6" height="9" fill="#F59E0B" stroke="#140F1D" strokeWidth="2.5" />
          <rect x="15" y="36" width="18" height="5" rx="2" fill="#FACC15" stroke="#140F1D" strokeWidth="2.5" />
        </svg>
      );
    case 'emerald_ring':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true">
          <circle cx="24" cy="28" r="12" fill="none" stroke="#FACC15" strokeWidth="6" />
          <circle cx="24" cy="28" r="12" fill="none" stroke="#140F1D" strokeWidth="2" />
          <polygon points="24,8 31,15 24,22 17,15" fill="#10B981" stroke="#140F1D" strokeWidth="2.5" />
        </svg>
      );
    case 'royal_crown':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true">
          <polygon points="8,35 11,15 19,24 24,11 29,24 37,15 40,35" fill="#FACC15" stroke="#140F1D" strokeWidth="3" strokeLinejoin="round" />
          <rect x="8" y="33" width="32" height="6" rx="2" fill="#DC2626" stroke="#140F1D" strokeWidth="2.5" />
        </svg>
      );
    case 'palace_raccoon':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true">
          <circle cx="24" cy="27" r="15" fill="#FACC15" stroke="#140F1D" strokeWidth="3" />
          <polygon points="10,18 14,7 21,14" fill="#64748B" stroke="#140F1D" strokeWidth="2.5" />
          <polygon points="38,18 34,7 27,14" fill="#64748B" stroke="#140F1D" strokeWidth="2.5" />
          <rect x="13" y="21" width="22" height="8" rx="4" fill="#1E293B" />
          <circle cx="19" cy="25" r="2.2" fill="#FEF08A" />
          <circle cx="29" cy="25" r="2.2" fill="#FEF08A" />
          <polygon points="18,13 24,6 30,13" fill="#EC4899" stroke="#140F1D" strokeWidth="2" />
        </svg>
      );
  }
}

export function SlotPalaceGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(50);
  const [spinning, setSpinning] = useState(false);
  const [grid, setGrid] = useState<[PalaceSymbolId[], PalaceSymbolId[], PalaceSymbolId[]]>([
    ['royal_crown', 'palace_raccoon', 'golden_chalice'],
    ['emerald_ring', 'palace_raccoon', 'velvet_die'],
    ['royal_crown', 'palace_raccoon', 'bronze_cap'],
  ]);
  const [litCells, setLitCells] = useState<Set<string>>(() => new Set());
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Line up 3 King Bennys across the Middle Crown row to win the Progressive Jackpot!',
    tone: 'neutral',
  });

  const reelsStoppedRef = useRef([true, true, true]);
  const timersRef = useRef<number[]>([]);
  const pendingSpinRef = useRef<{
    wager: number;
    totalPayout: number;
    progressiveWon: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      const pending = pendingSpinRef.current;
      if (pending) {
        pendingSpinRef.current = null;
        casinoStore.completeRound(pending.wager, pending.totalPayout, {
          progressiveWon: pending.progressiveWon,
        });
      }
    };
  }, []);

  // Animated symbol cycle while spinning
  useEffect(() => {
    if (!spinning) return;
    const timer = window.setInterval(() => {
      soundEngine.playReelTick(Math.floor(Math.random() * 4));
      const stopped = reelsStoppedRef.current;
      setGrid((prev) => [
        stopped[0] ? prev[0] : prev[0].map(() => PALACE_SYMBOLS[Math.floor(Math.random() * PALACE_SYMBOLS.length)].id),
        stopped[1] ? prev[1] : prev[1].map(() => PALACE_SYMBOLS[Math.floor(Math.random() * PALACE_SYMBOLS.length)].id),
        stopped[2] ? prev[2] : prev[2].map(() => PALACE_SYMBOLS[Math.floor(Math.random() * PALACE_SYMBOLS.length)].id),
      ]);
    }, 110);
    return () => window.clearInterval(timer);
  }, [spinning]);

  const handleSpin = () => {
    if (spinning) return;
    const preBetCaps = state.caps;
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }

    soundEngine.playClick();
    const frenzy = casinoStore.getMultiplier();
    const result = spinPalaceSlots({
      wager: bet,
      progressiveJackpot: state.progressiveJackpot,
      frenzyMultiplier: frenzy,
      bankrollCaps: preBetCaps,
      luckMultiplier: casinoStore.getLuckMultiplier(),
    });

    const lockedWager = bet;
    setLitCells(new Set());
    setSpinning(true);
    reelsStoppedRef.current = [false, false, false];
    setStatus({ text: 'Golden Palace reels spinning...', tone: 'neutral' });
    pendingSpinRef.current = {
      wager: lockedWager,
      totalPayout: result.totalPayout,
      progressiveWon: result.progressiveWon,
    };

    const t1 = window.setTimeout(() => {
      soundEngine.playReelStop(0);
      reelsStoppedRef.current = [true, false, false];
      setGrid((prev) => [result.grid[0], prev[1], prev[2]]);
    }, 950);

    const t2 = window.setTimeout(() => {
      soundEngine.playReelStop(1);
      reelsStoppedRef.current = [true, true, false];
      setGrid((prev) => [result.grid[0], result.grid[1], prev[2]]);
    }, 1750);

    const t3 = window.setTimeout(() => {
      soundEngine.playReelStop(2);
      reelsStoppedRef.current = [true, true, true];
      setGrid(result.grid);
      setSpinning(false);

      const lit = new Set<string>();
      for (const wl of result.winningLines) {
        const lineRows = [
          [1, 1, 1],
          [0, 0, 0],
          [2, 2, 2],
          [0, 1, 2],
          [2, 1, 0],
        ][wl.lineId];
        for (let c = 0; c < wl.count; c++) {
          lit.add(`${c}-${lineRows[c]}`);
        }
      }
      setLitCells(lit);

      pendingSpinRef.current = null;
      casinoStore.completeRound(lockedWager, result.totalPayout, {
        progressiveWon: result.progressiveWon,
      });

      if (result.progressiveWon) {
        soundEngine.playWin('jackpot');
        casinoStore.setDealerMood('jackpot', `PROGRESSIVE JACKPOT!! +${result.totalPayout} CAPS!!`);
        setStatus({
          text: `PROGRESSIVE JACKPOT!! Won +${result.totalPayout.toLocaleString()} Bottle Caps!`,
          tone: 'jackpot',
        });
      } else if (result.totalPayout > 0) {
        soundEngine.playWin(result.totalPayout >= lockedWager * 5 ? 'big' : 'small');
        casinoStore.setDealerMood(
          result.totalPayout >= lockedWager * 5 ? 'jackpot' : 'win',
          `Gilded hit! +${result.totalPayout} Caps on ${result.winningLines.length} line(s)!`,
        );
        setStatus({
          text: `Royal Win! +${result.totalPayout.toLocaleString()} Bottle Caps across ${result.winningLines.length} payline(s)!`,
          tone: result.totalPayout >= lockedWager * 5 ? 'jackpot' : 'win',
        });
      } else {
        soundEngine.playLoss();
        casinoStore.setDealerMood('loss', 'The jackpot keeps growing — give the Palace another spin!');
        setStatus({
          text: 'No payline match — Progressive Jackpot grew! Spin again!',
          tone: 'loss',
        });
      }
    }, 2600);
    timersRef.current.push(t1, t2, t3);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleSpin();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <GameShell
      title="Golden Palace Progressive"
      subtitle="High-roller 5-payline gilded cabinet with live Progressive Jackpot"
      state={state}
      odds={getPalaceOddsSummary(state.caps, getActiveLuckMultiplier(state, Date.now()))}
      bet={bet}
      onChangeBet={setBet}
      betLocked={spinning}
      statusText={status.text}
      statusTone={status.tone}
      rightHeaderSlot={
        <div className="flex items-center gap-1.5 bg-amber-400 text-[#140F1D] border-2 border-[#140F1D] rounded-xl px-3 py-1 font-mono-num text-xs sm:text-sm font-extrabold">
          <Crown className="w-4 h-4 shrink-0" />
          <span>{state.progressiveJackpot.toLocaleString()}</span>
        </div>
      }
    >
      {/* Live Progressive Banner */}
      <div className="bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 border-3 border-[#140F1D] rounded-2xl py-2 px-4 flex items-center justify-between text-[#140F1D]">
        <div className="flex items-center gap-2 font-display font-bold text-sm sm:text-base">
          <Sparkles className="w-5 h-5" />
          <span>PROGRESSIVE JACKPOT</span>
        </div>
        <div className="font-mono-num font-extrabold text-lg sm:text-2xl">
          {state.progressiveJackpot.toLocaleString()} CAPS
        </div>
      </div>

      {/* 3x3 Golden Cabinet Reels */}
      <div className="bg-[#2B1B0E] border-4 border-[#FACC15] ring-4 ring-[#140F1D] rounded-3xl p-3 sm:p-4 max-w-[440px] mx-auto w-full">
        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((col) => (
            <div key={col} className="flex flex-col gap-2 bg-[#140F1D]/80 rounded-2xl p-2">
              {[0, 1, 2].map((row) => {
                const sym = grid[col][row];
                const isLit = litCells.has(`${col}-${row}`);
                const isMiddle = row === 1;
                return (
                  <div
                    key={row}
                    className={`aspect-square rounded-xl border-2 flex items-center justify-center transition-transform ${
                      isLit
                        ? 'bg-amber-300 border-white scale-105'
                        : isMiddle
                          ? 'bg-[#26193A] border-amber-400/70'
                          : 'bg-[#1D142E] border-slate-700'
                    }`}
                  >
                    <PalaceSymbolIcon id={sym} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          disabled={spinning}
          onClick={handleSpin}
          className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-10 py-3 min-h-[48px] font-display text-xl font-bold"
        >
          {spinning ? 'Spinning Palace...' : 'Spin Golden Reels (Space)'}
        </button>
      </div>
    </GameShell>
  );
}
