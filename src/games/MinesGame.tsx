import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { BottleCapIcon } from '../components/CartoonIcons';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  MINES_COUNTS,
  MINES_GRID_SIZE,
  generateMinesBoard,
  getMinesCountForBet,
  getMinesMultiplier,
  getMinesOddsSummary,
  type MinesCount,
} from './lateGamesLogic';

export function MinesGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [autoMines, setAutoMines] = useState(true);
  const [mineCount, setMineCount] = useState<MinesCount>(() => getMinesCountForBet(25));
  const [phase, setPhase] = useState<'idle' | 'playing' | 'ended'>('idle');
  const [mines, setMines] = useState<Set<number>>(() => new Set());
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());
  const [hitMineIndex, setHitMineIndex] = useState<number | null>(null);
  const [lockedWager, setLockedWager] = useState(0);
  const [roundCaps, setRoundCaps] = useState(state.caps);
  const [roundLuck, setRoundLuck] = useState(() => getActiveLuckMultiplier(state, Date.now()));
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: `Skunks auto-set by bet (${getMinesCountForBet(25)} skunks for 25 Caps) — press Open Bags!`,
    tone: 'neutral',
  });

  const handleChangeBet = (nextBet: number) => {
    setBet(nextBet);
    if (autoMines) {
      const nextMines = getMinesCountForBet(nextBet);
      setMineCount(nextMines);
      if (phase !== 'playing') {
        setStatus({
          text: `Auto-set to ${nextMines} skunks for ${nextBet.toLocaleString()} Caps bet — press Open Bags!`,
          tone: 'neutral',
        });
      }
    }
  };

  const luckMult = getActiveLuckMultiplier(state, Date.now());
  const activeCaps = phase === 'playing' ? roundCaps : state.caps;
  const activeLuck = phase === 'playing' ? Math.max(roundLuck, luckMult) : luckMult;
  const safeCount = revealed.size;
  const currentMult = getMinesMultiplier(mineCount, safeCount, activeCaps, activeLuck);
  const nextMult = getMinesMultiplier(mineCount, safeCount + 1, activeCaps, activeLuck);
  const frenzy = casinoStore.getMultiplier();
  const currentPayout =
    safeCount > 0 ? Math.round(lockedWager * currentMult * frenzy) : 0;

  const activeRoundRef = useRef<{ wager: number; safeCount: number; payout: number } | null>(null);
  activeRoundRef.current =
    phase === 'playing'
      ? {
          wager: lockedWager,
          safeCount,
          payout: safeCount > 0 ? currentPayout : lockedWager,
        }
      : null;

  useEffect(() => {
    return () => {
      const pending = activeRoundRef.current;
      if (pending) {
        activeRoundRef.current = null;
        casinoStore.completeRound(pending.wager, pending.payout);
      }
    };
  }, []);

  const startRound = () => {
    const preBetCaps = state.caps;
    const preBetLuck = casinoStore.getLuckMultiplier();
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }
    soundEngine.playClick();
    setMines(generateMinesBoard(mineCount));
    setRevealed(new Set());
    setHitMineIndex(null);
    setLockedWager(bet);
    setRoundCaps(preBetCaps);
    setRoundLuck(preBetLuck);
    setPhase('playing');
    setStatus({
      text: `${mineCount} skunks hidden! Click trash bags for shiny caps or Cash Out anytime.`,
      tone: 'neutral',
    });
  };

  const handleBagClick = (idx: number) => {
    if (phase !== 'playing' || revealed.has(idx)) return;

    if (mines.has(idx)) {
      soundEngine.playLoss();
      setHitMineIndex(idx);
      setPhase('ended');
      casinoStore.completeRound(lockedWager, 0);
      casinoStore.setDealerMood('loss', 'PEW! You poked a grumpy alley skunk!');
      setStatus({
        text: 'SKUNKED! Watch your paws out there — hit New Round to try again.',
        tone: 'loss',
      });
      return;
    }

    const nextRevealed = new Set(revealed);
    nextRevealed.add(idx);
    setRevealed(nextRevealed);
    soundEngine.playCapClink();

    const newMult = getMinesMultiplier(mineCount, nextRevealed.size, roundCaps, activeLuck);
    const maxSafe = MINES_GRID_SIZE - mineCount;
    if (nextRevealed.size >= maxSafe) {
      const payout = Math.round(lockedWager * newMult * casinoStore.getMultiplier());
      setPhase('ended');
      casinoStore.completeRound(lockedWager, payout);
      soundEngine.playWin('jackpot');
      casinoStore.setDealerMood('jackpot', `EVERY BAG CLEARED! +${payout} Caps!`);
      setStatus({
        text: `ALL CLEAR! Massive +${payout} Bottle Caps (${newMult.toFixed(2)}x)!`,
        tone: 'jackpot',
      });
    } else {
      setStatus({
        text: `Shiny bag! Current cashout: ${Math.round(lockedWager * newMult * casinoStore.getMultiplier())} Caps (${newMult.toFixed(2)}x).`,
        tone: 'win',
      });
    }
  };

  const handleCashOut = () => {
    if (phase !== 'playing' || safeCount === 0) return;
    const payout = currentPayout;
    setPhase('ended');
    casinoStore.completeRound(lockedWager, payout);
    soundEngine.playWin(currentMult >= 3 ? 'big' : 'small');
    casinoStore.setDealerMood(
      currentMult >= 3 ? 'jackpot' : 'win',
      `Smart cashout! +${payout} Caps before any skunks woke up!`,
    );
    setStatus({
      text: `Cashed out +${payout} Bottle Caps at ${currentMult.toFixed(2)}x!`,
      tone: currentMult >= 3 ? 'jackpot' : 'win',
    });
  };

  return (
    <GameShell
      title="Trash Bag Mines"
      subtitle="Uncover Bottle Caps in 25 alley bags & dodge the skunks"
      state={state}
      odds={getMinesOddsSummary(mineCount, activeCaps, activeLuck)}
      bet={bet}
      onChangeBet={handleChangeBet}
      betLocked={phase === 'playing'}
      statusText={status.text}
      statusTone={status.tone}
    >
      {/* Top Controls: Auto/Manual Skunk Count + Start/Cashout */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-300">Skunks:</span>
          <button
            type="button"
            disabled={phase === 'playing'}
            aria-pressed={autoMines}
            aria-label={`Auto-set skunks by bet (${autoMines ? 'On' : 'Off'})`}
            onClick={() => {
              soundEngine.playClick();
              const nextAuto = !autoMines;
              setAutoMines(nextAuto);
              if (nextAuto) {
                const autoCount = getMinesCountForBet(bet);
                setMineCount(autoCount);
                if (phase !== 'playing') {
                  setStatus({
                    text: `Auto-set to ${autoCount} skunks for ${bet.toLocaleString()} Caps bet!`,
                    tone: 'neutral',
                  });
                }
              }
            }}
            className={`cartoon-btn rounded-xl px-2.5 py-1 min-h-[40px] text-xs font-extrabold ${
              autoMines
                ? 'bg-emerald-400 text-[#140F1D]'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50'
            }`}
          >
            Auto
          </button>
          {MINES_COUNTS.map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={phase === 'playing'}
              aria-pressed={mineCount === cnt}
              aria-label={`${cnt} skunks`}
              onClick={() => {
                soundEngine.playClick();
                setAutoMines(false);
                setMineCount(cnt);
              }}
              className={`cartoon-btn rounded-xl px-2.5 py-1 min-h-[40px] font-mono-num text-xs font-bold ${
                mineCount === cnt
                  ? 'bg-pink-400 text-[#140F1D]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 disabled:opacity-50'
              }`}
            >
              {cnt}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {phase === 'playing' ? (
            <button
              type="button"
              disabled={safeCount === 0}
              onClick={handleCashOut}
              className="cartoon-btn bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-xl px-4 py-2 min-h-[42px] font-display text-base font-bold"
            >
              Cash Out {safeCount > 0 ? `+${currentPayout}` : `(Next ${nextMult.toFixed(2)}x)`}
            </button>
          ) : (
            <button
              type="button"
              onClick={startRound}
              className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-xl px-5 py-2 min-h-[42px] font-display text-base font-bold"
            >
              {phase === 'ended' ? 'New Round' : 'Open Bags'}
            </button>
          )}
        </div>
      </div>

      {/* 5x5 Trash Bag Grid */}
      <div className="grid grid-cols-5 gap-2 max-w-[440px] mx-auto w-full">
        {Array.from({ length: MINES_GRID_SIZE }, (_, idx) => {
          const isSafeRevealed = revealed.has(idx);
          const isMine = mines.has(idx);
          const showMine = phase === 'ended' && isMine;
          const exploded = hitMineIndex === idx;

          return (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'playing' || isSafeRevealed}
              onClick={() => handleBagClick(idx)}
              aria-label={`Trash bag ${idx + 1}`}
              className={`cartoon-btn aspect-square rounded-2xl flex items-center justify-center p-1.5 transition-colors ${
                exploded
                  ? 'bg-rose-500 ring-2 ring-rose-200'
                  : showMine
                    ? 'bg-slate-800/90 opacity-85'
                    : isSafeRevealed
                      ? 'bg-emerald-500/25 ring-2 ring-emerald-400'
                      : 'bg-slate-800 hover:bg-slate-700'
              }`}
            >
              {showMine ? (
                <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
                  <circle cx="20" cy="22" r="12" fill="#1E293B" stroke="#140F1D" strokeWidth="2.5" />
                  <path d="M20 10 L23 30 M17 11 L15 29" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" />
                  <circle cx="15" cy="19" r="2" fill="#F43F5E" />
                  <circle cx="25" cy="19" r="2" fill="#F43F5E" />
                </svg>
              ) : isSafeRevealed ? (
                <BottleCapIcon className="w-8 h-8" />
              ) : (
                <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
                  <path
                    d="M15 9 L25 9 L23 13 L30 19 L32 32 Q20 35 8 32 L10 19 L17 13 Z"
                    fill="#475569"
                    stroke="#140F1D"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <line x1="14" y1="13" x2="26" y2="13" stroke="#FACC15" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}
