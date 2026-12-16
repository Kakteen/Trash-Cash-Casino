import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  getSicBoOddsSummary,
  rollSicBo,
  type SicBoBetChoice,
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

function CageDie({ value, rolling, idx }: { value: number; rolling: boolean; idx: number }) {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
  return (
    <motion.div
      animate={
        rolling
          ? {
              y: [0, -10, 4, 0],
              rotate: [0, idx % 2 === 0 ? 180 : -180, 0],
            }
          : { y: 0, rotate: 0 }
      }
      transition={{ duration: 0.7, ease: 'easeInOut' }}
      className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-slate-100 border-4 border-[#140F1D] shadow-xl p-1.5"
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" aria-label={`Die ${value}`}>
        {pips.map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="9.5" fill={value === 1 ? '#E11D48' : '#140F1D'} />
        ))}
      </svg>
    </motion.div>
  );
}

const SIC_BO_OPTIONS: ReadonlyArray<{
  key: SicBoBetChoice;
  label: string;
  desc: string;
  mult: string;
}> = [
  { key: 'small', label: 'Small', desc: 'Sum 4–10', mult: '2.0x' },
  { key: 'big', label: 'Big', desc: 'Sum 11–17', mult: '2.0x' },
  { key: 'odd', label: 'Odd', desc: 'Odd Sum', mult: '2.0x' },
  { key: 'even', label: 'Even', desc: 'Even Sum', mult: '2.0x' },
  { key: 'any-triple', label: 'Any Triple', desc: 'All 3 Match', mult: '32x' },
];

export function SicBoGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [choice, setChoice] = useState<SicBoBetChoice>('big');
  const [dice, setDice] = useState<[number, number, number]>([3, 4, 5]);
  const [rolling, setRolling] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pick Small, Big, Odd, Even (2x) or Any Triple (32x) and shake the cage!',
    tone: 'neutral',
  });

  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<{ wager: number; won: boolean; multiplier: number } | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        const payout = pending.won
          ? Math.round(pending.wager * pending.multiplier * casinoStore.getMultiplier())
          : 0;
        casinoStore.completeRound(pending.wager, payout);
      }
    };
  }, []);

  const handleRoll = () => {
    if (rolling) return;
    const preBetCaps = state.caps;
    const preBetLuck = casinoStore.getLuckMultiplier();
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    const res = rollSicBo(choice, Math.random, preBetCaps, preBetLuck);
    pendingRef.current = { wager: bet, won: res.won, multiplier: res.multiplier };

    setRolling(true);
    setStatus({ text: 'Rattling 3 dice inside the wire cage...', tone: 'neutral' });

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pendingRef.current = null;
      setRolling(false);
      setDice(res.dice);

      const frenzy = casinoStore.getMultiplier();
      const payout = res.won ? Math.round(bet * res.multiplier * frenzy) : 0;
      casinoStore.completeRound(bet, payout);

      if (res.won) {
        soundEngine.playWin(res.multiplier >= 32 ? 'jackpot' : 'big');
        casinoStore.setDealerMood(
          res.multiplier >= 32 ? 'jackpot' : 'win',
          res.isTriple
            ? `TRIPLE ${res.dice[0]}s!! +${payout} Caps!`
            : `Sum ${res.sum}! +${payout} Caps!`,
        );
        setStatus({
          text: `${res.dice.join(' · ')} (Sum ${res.sum}${res.isTriple ? ' TRIPLE!' : ''}) — Won +${payout.toLocaleString()} Caps (${res.multiplier}x)!`,
          tone: res.multiplier >= 32 ? 'jackpot' : 'win',
        });
      } else {
        soundEngine.playLoss();
        casinoStore.setDealerMood(
          'loss',
          res.isTriple ? 'Triples swept the board!' : `Rolled sum ${res.sum}.`,
        );
        setStatus({
          text: `${res.dice.join(' · ')} (Sum ${res.sum}${res.isTriple ? ' — Triple sweeps Small/Big/Odd/Even!' : ''}). Roll again!`,
          tone: 'loss',
        });
      }
    }, 720);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if ((e.key === ' ' || e.key === 'Enter') && !rolling) {
        e.preventDefault();
        handleRoll();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const luckMult = getActiveLuckMultiplier(state, Date.now());
  const diceSum = dice[0] + dice[1] + dice[2];

  return (
    <GameShell
      title="Three-Dice Sic Bo"
      subtitle="Wire cage dice · Small, Big, Odd, Even & 32x Any Triple"
      state={state}
      odds={getSicBoOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={rolling}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center gap-4 py-1">
        {/* 3 Dice + Sum */}
        <div className="flex items-center gap-3 sm:gap-4 py-1">
          {dice.map((d, i) => (
            <CageDie key={i} value={d} rolling={rolling} idx={i} />
          ))}
          <div className="rounded-2xl bg-slate-900 border-2 border-[#140F1D] px-3.5 py-2 text-center">
            <div className="text-[11px] font-bold uppercase text-slate-400">Total</div>
            <div className="font-mono-num text-2xl font-extrabold text-amber-300">
              {rolling ? '?' : diceSum}
            </div>
          </div>
        </div>

        {/* Bet Felt */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 w-full max-w-xl">
          {SIC_BO_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              disabled={rolling}
              onClick={() => {
                soundEngine.playClick();
                setChoice(opt.key);
              }}
              className={`cartoon-btn rounded-xl px-2.5 py-2.5 min-h-[54px] flex flex-col items-center justify-center ${
                choice === opt.key
                  ? 'bg-amber-400 text-[#140F1D]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 disabled:opacity-60'
              } ${opt.key === 'any-triple' ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <span className="font-display font-bold text-sm leading-tight">{opt.label}</span>
              <span className="text-[11px] font-semibold opacity-85">{opt.desc}</span>
              <span className="font-mono-num text-xs font-extrabold">{opt.mult}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={rolling}
          onClick={handleRoll}
          className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
        >
          {rolling ? 'Shaking Cage...' : `Roll Cage (${bet.toLocaleString()} Caps)`}
        </button>
      </div>
    </GameShell>
  );
}
