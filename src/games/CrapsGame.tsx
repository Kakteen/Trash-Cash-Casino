import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  evaluateFieldBet,
  getCrapsOddsSummary,
  rollCrapsDice,
  type CrapsBetMode,
} from './lateGamesLogic';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function PipDie({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
  return (
    <motion.div
      animate={
        rolling
          ? { rotate: [0, 180, 360], scale: [1, 1.1, 1] }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.65, ease: 'easeInOut' }}
      className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-slate-100 border-4 border-[#140F1D] shadow-xl p-1.5"
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" aria-label={`Die ${value}`}>
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="9.5" fill={value === 1 ? '#E11D48' : '#140F1D'} />
        ))}
      </svg>
    </motion.div>
  );
}

export function CrapsGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [mode, setMode] = useState<CrapsBetMode>('pass');
  const [point, setPoint] = useState<number | null>(null);
  const [lockedWager, setLockedWager] = useState(0);
  const [dice, setDice] = useState<[number, number]>([3, 4]);
  const [rolling, setRolling] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pass Line: 7/11 wins Come-Out! Other numbers (4–10) establish the Point.',
    tone: 'neutral',
  });

  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<{
    wager: number;
    rollResult?: { mode: CrapsBetMode; d1: number; d2: number; sum: number; currentPoint: number | null };
  } | null>(null);

  // Keep unmount safety updated if waiting on a point or mid-roll
  if (!rolling && point !== null) {
    pendingRef.current = { wager: lockedWager };
  } else if (!rolling && point === null) {
    pendingRef.current = null;
  }

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        if (pending.rollResult) {
          const { mode: m, sum, currentPoint } = pending.rollResult;
          const frenzy = casinoStore.getMultiplier();
          if (m === 'field') {
            const f = evaluateFieldBet(sum);
            casinoStore.completeRound(pending.wager, f.won ? Math.round(pending.wager * f.multiplier * frenzy) : 0);
          } else if (currentPoint === null) {
            if (sum === 7 || sum === 11) {
              casinoStore.completeRound(pending.wager, Math.round(pending.wager * 2 * frenzy));
            } else if (sum === 2 || sum === 3 || sum === 12) {
              casinoStore.completeRound(pending.wager, 0);
            } else {
              casinoStore.completeRound(pending.wager, pending.wager);
            }
          } else {
            if (sum === currentPoint) {
              casinoStore.completeRound(pending.wager, Math.round(pending.wager * 2 * frenzy));
            } else if (sum === 7) {
              casinoStore.completeRound(pending.wager, 0);
            } else {
              casinoStore.completeRound(pending.wager, pending.wager);
            }
          }
        } else {
          casinoStore.completeRound(pending.wager, pending.wager);
        }
      }
    };
  }, []);

  const rollDice = () => {
    if (rolling) return;

    let activeWager = lockedWager;
    if (point === null) {
      if (!casinoStore.placeBet(bet)) {
        setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
        return;
      }
      activeWager = bet;
      setLockedWager(bet);
    }

    soundEngine.playCapClink();
    const luck = casinoStore.getLuckMultiplier();
    const rolled = rollCrapsDice(Math.random, point, luck);
    pendingRef.current = {
      wager: activeWager,
      rollResult: { mode, d1: rolled.d1, d2: rolled.d2, sum: rolled.sum, currentPoint: point },
    };

    setRolling(true);
    setStatus({
      text: point === null ? 'Rolling Come-Out against the alley brick...' : `Chasing Point ${point}...`,
      tone: 'neutral',
    });

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pendingRef.current = null;
      setRolling(false);
      setDice([rolled.d1, rolled.d2]);

      const frenzy = casinoStore.getMultiplier();

      if (mode === 'field') {
        const fieldRes = evaluateFieldBet(rolled.sum);
        const payout = fieldRes.won ? Math.round(activeWager * fieldRes.multiplier * frenzy) : 0;
        casinoStore.completeRound(activeWager, payout);
        if (fieldRes.won) {
          soundEngine.playWin(fieldRes.multiplier >= 3 ? 'jackpot' : 'big');
          casinoStore.setDealerMood(
            fieldRes.multiplier >= 3 ? 'jackpot' : 'win',
            `Field ${rolled.sum}! +${payout} Caps!`,
          );
          setStatus({
            text: `Rolled ${rolled.sum}! Field pays ${fieldRes.multiplier}x (+${payout.toLocaleString()} Caps)!`,
            tone: fieldRes.multiplier >= 3 ? 'jackpot' : 'win',
          });
        } else {
          soundEngine.playLoss();
          casinoStore.setDealerMood('loss', `Rolled ${rolled.sum} — missed the Field!`);
          setStatus({
            text: `Rolled ${rolled.sum}. Field missed — roll again!`,
            tone: 'loss',
          });
        }
        return;
      }

      // Pass Line Come-Out phase
      if (point === null) {
        if (rolled.sum === 7 || rolled.sum === 11) {
          const payout = Math.round(activeWager * 2 * frenzy);
          casinoStore.completeRound(activeWager, payout);
          soundEngine.playWin('big');
          casinoStore.setDealerMood('win', `Natural ${rolled.sum}! Pass Line wins!`);
          setStatus({
            text: `Natural ${rolled.sum}! Pass Line wins +${payout.toLocaleString()} Caps!`,
            tone: 'win',
          });
        } else if (rolled.sum === 2 || rolled.sum === 3 || rolled.sum === 12) {
          casinoStore.completeRound(activeWager, 0);
          soundEngine.playLoss();
          casinoStore.setDealerMood('loss', `Craps ${rolled.sum}!`);
          setStatus({
            text: `Rolled ${rolled.sum} — Craps Out! Lost ${activeWager.toLocaleString()} Caps.`,
            tone: 'loss',
          });
        } else {
          setPoint(rolled.sum);
          soundEngine.playCapClink();
          casinoStore.setDealerMood('idle', `Point is ${rolled.sum}! Roll it before a 7!`);
          setStatus({
            text: `Point set to ${rolled.sum}! Roll ${rolled.sum} to win 2x (7 loses).`,
            tone: 'neutral',
          });
        }
        return;
      }

      // Pass Line Point chase phase
      if (rolled.sum === point) {
        const payout = Math.round(activeWager * 2 * frenzy);
        setPoint(null);
        casinoStore.completeRound(activeWager, payout);
        soundEngine.playWin('big');
        casinoStore.setDealerMood('win', `HIT THE POINT ${point}! +${payout} Caps!`);
        setStatus({
          text: `MADE THE POINT (${point})! Won +${payout.toLocaleString()} Caps!`,
          tone: 'win',
        });
      } else if (rolled.sum === 7) {
        setPoint(null);
        casinoStore.completeRound(activeWager, 0);
        soundEngine.playLoss();
        casinoStore.setDealerMood('loss', 'Seven-out! Tough break.');
        setStatus({
          text: `Rolled 7 — Seven-Out before Point ${point}. Bet cleared.`,
          tone: 'loss',
        });
      } else {
        soundEngine.playClick();
        setStatus({
          text: `Rolled ${rolled.sum} — no decision. Keep rolling for Point ${point}!`,
          tone: 'neutral',
        });
      }
    }, 680);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if ((e.key === ' ' || e.key === 'Enter') && !rolling) {
        e.preventDefault();
        rollDice();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const luckMult = getActiveLuckMultiplier(state, Date.now());
  const lockedBetControls = rolling || point !== null;

  return (
    <GameShell
      title="Alley Craps"
      subtitle="True Pass Line (Come-Out + Point) & single-roll Field bets"
      state={state}
      odds={getCrapsOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={lockedBetControls}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-2 gap-4">
        {/* Mode Switch + Point Puck */}
        <div className="flex flex-wrap items-center justify-center gap-3 w-full">
          <div className="flex items-center gap-1.5">
            {(
              [
                { key: 'pass', label: 'Pass Line (2x)' },
                { key: 'field', label: 'Field (2x–3.5x)' },
              ] as const
            ).map((m) => (
              <button
                key={m.key}
                type="button"
                disabled={lockedBetControls}
                onClick={() => {
                  soundEngine.playClick();
                  setMode(m.key);
                }}
                className={`cartoon-btn rounded-xl px-4 py-2 min-h-[42px] text-xs font-extrabold ${
                  mode === m.key
                    ? 'bg-emerald-400 text-[#140F1D]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'pass' && (
            <div className="flex items-center gap-2 rounded-xl bg-slate-900 border-2 border-[#140F1D] px-3.5 py-1.5">
              <span
                className={`w-7 h-7 rounded-full border-2 border-[#140F1D] flex items-center justify-center font-mono-num text-xs font-extrabold ${
                  point !== null
                    ? 'bg-amber-400 text-[#140F1D]'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                {point ?? 'OFF'}
              </span>
              <span className="text-xs font-bold text-slate-200">
                {point !== null ? `Point is ${point}` : 'Come-Out Roll'}
              </span>
            </div>
          )}
        </div>

        {/* Two Pip Dice */}
        <div className="flex items-center gap-5 py-2">
          <PipDie value={dice[0]} rolling={rolling} />
          <div className="text-center min-w-[46px]">
            <div className="text-[11px] font-bold uppercase text-slate-400">Sum</div>
            <div className="font-mono-num text-2xl font-extrabold text-amber-300">
              {rolling ? '?' : dice[0] + dice[1]}
            </div>
          </div>
          <PipDie value={dice[1]} rolling={rolling} />
        </div>

        <button
          type="button"
          disabled={rolling}
          onClick={rollDice}
          className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
        >
          {rolling
            ? 'Rolling...'
            : point !== null
              ? `Roll for Point ${point}`
              : `Roll Dice (${bet.toLocaleString()} Caps)`}
        </button>
      </div>
    </GameShell>
  );
}
