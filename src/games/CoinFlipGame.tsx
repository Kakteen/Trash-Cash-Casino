import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  COIN_MAX_STREAK,
  flipCoin,
  getCoinFlipOddsSummary,
  getCoinStreakMultiplier,
  type CoinSide,
} from './lateGamesLogic';

export function CoinFlipGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [phase, setPhase] = useState<'ready' | 'flipping' | 'streak'>('ready');
  const [pick, setPick] = useState<CoinSide>('heads');
  const [lastSide, setLastSide] = useState<CoinSide>('heads');
  const [streak, setStreak] = useState(0);
  const [lockedWager, setLockedWager] = useState(0);
  const [roundCaps, setRoundCaps] = useState(state.caps);
  const [roundLuck, setRoundLuck] = useState(() => getActiveLuckMultiplier(state, Date.now()));
  const [flipAngle, setFlipAngle] = useState(0);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pick Heads or Tails and flip the lucky Bottle Cap!',
    tone: 'neutral',
  });

  const flipTimerRef = useRef<number | null>(null);
  const pendingFlipRef = useRef<{
    wager: number;
    won: boolean;
    nextStreakIfWin: number;
    cashoutOnExitStreak: number;
  } | null>(null);
  const streakStateRef = useRef({ streak: 0, lockedWager: 0, phase: 'ready' as 'ready' | 'flipping' | 'streak' });
  streakStateRef.current = { streak, lockedWager, phase };

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }
      const pending = pendingFlipRef.current;
      if (pending) {
        pendingFlipRef.current = null;
        const payout = pending.won
          ? Math.round(pending.wager * getCoinStreakMultiplier(pending.nextStreakIfWin) * casinoStore.getMultiplier())
          : 0;
        casinoStore.completeRound(pending.wager, payout);
      } else if (streakStateRef.current.phase === 'streak' && streakStateRef.current.streak > 0) {
        const s = streakStateRef.current;
        const payout = Math.round(
          s.lockedWager * getCoinStreakMultiplier(s.streak) * casinoStore.getMultiplier(),
        );
        casinoStore.completeRound(s.lockedWager, payout);
      }
    };
  }, []);

  useEffect(() => {
    if (phase !== 'flipping') return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1120);
      setFlipAngle(p * 1080);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const cashOut = (currentStreak: number, wagerToSettle: number) => {
    const frenzy = casinoStore.getMultiplier();
    const mult = getCoinStreakMultiplier(currentStreak);
    const payout = Math.round(wagerToSettle * mult * frenzy);
    casinoStore.completeRound(wagerToSettle, payout);
    soundEngine.playWin(mult >= 8 ? 'jackpot' : 'big');
    casinoStore.setDealerMood(
      mult >= 8 ? 'jackpot' : 'win',
      `Sweet flip! Cash out +${payout} Caps on a ${mult}x streak!`,
    );
    setPhase('ready');
    setStreak(0);
    setLockedWager(0);
    setStatus({
      text: `Cashed out +${payout} Bottle Caps (${mult}x${frenzy > 1 ? ' × 2X Frenzy' : ''})!`,
      tone: mult >= 8 ? 'jackpot' : 'win',
    });
  };

  const handleFlip = (chosenSide: CoinSide) => {
    if (phase === 'flipping') return;

    let activeWager = lockedWager;
    let activeCaps = roundCaps;
    let activeLuck = roundLuck;
    if (phase === 'ready') {
      activeCaps = state.caps;
      activeLuck = casinoStore.getLuckMultiplier();
      if (!casinoStore.placeBet(bet)) {
        setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
        return;
      }
      activeWager = bet;
      setLockedWager(bet);
      setRoundCaps(activeCaps);
      setRoundLuck(activeLuck);
    } else {
      activeLuck = Math.max(activeLuck, casinoStore.getLuckMultiplier());
    }

    const res = flipCoin(chosenSide, Math.random, activeCaps, activeLuck);
    const nextStreakIfWin = streak + 1;
    pendingFlipRef.current = {
      wager: activeWager,
      won: res.won,
      nextStreakIfWin,
      cashoutOnExitStreak: streak,
    };

    setPick(chosenSide);
    setPhase('flipping');
    soundEngine.playCapClink();
    setStatus({ text: `Flipping for ${chosenSide.toUpperCase()}...`, tone: 'neutral' });

    flipTimerRef.current = window.setTimeout(() => {
      flipTimerRef.current = null;
      pendingFlipRef.current = null;
      setLastSide(res.result);
      setFlipAngle(0);

      if (res.won) {
        setStreak(nextStreakIfWin);
        if (nextStreakIfWin >= COIN_MAX_STREAK) {
          cashOut(nextStreakIfWin, activeWager);
        } else {
          soundEngine.playWin('small');
          setPhase('streak');
          const nextMult = getCoinStreakMultiplier(nextStreakIfWin);
          casinoStore.setDealerMood('win', `${res.result.toUpperCase()}! That’s ${nextMult}x!`);
          setStatus({
            text: `WON (${res.result.toUpperCase()})! Pot is ${activeWager * nextMult} Caps (${nextMult}x). Flip again or Cash Out!`,
            tone: 'win',
          });
        }
      } else {
        soundEngine.playLoss();
        casinoStore.completeRound(activeWager, 0);
        casinoStore.setDealerMood('loss', `Ooh, ${res.result.toUpperCase()}! The cap bent the other way.`);
        setPhase('ready');
        setStreak(0);
        setLockedWager(0);
        setStatus({
          text: `Landed ${res.result.toUpperCase()} — streak busted! Ready for another flip.`,
          tone: 'loss',
        });
      }
    }, 1150);
  };

  const luckMult = getActiveLuckMultiplier(state, Date.now());
  const currentMult = getCoinStreakMultiplier(streak);
  const potentialPayout =
    streak > 0 ? Math.round(lockedWager * currentMult * casinoStore.getMultiplier()) : 0;

  return (
    <GameShell
      title="Double or Nothing"
      subtitle="Flip a shiny bent Bottle Cap for 2x–32x win streaks"
      state={state}
      odds={getCoinFlipOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={phase !== 'ready'}
      statusText={status.text}
      statusTone={status.tone}
    >
      {/* Streak Ladder */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {[1, 2, 3, 4, 5].map((step) => {
          const mult = getCoinStreakMultiplier(step);
          const reached = streak >= step;
          return (
            <div
              key={step}
              className={`rounded-xl border-2 border-[#140F1D] py-2 text-center transition-colors ${
                reached ? 'bg-amber-400 text-[#140F1D]' : 'bg-slate-900/90 text-slate-300'
              }`}
            >
              <div className="text-[10px] font-bold uppercase">Win {step}</div>
              <div className="font-display text-base sm:text-lg font-bold">{mult}x</div>
            </div>
          );
        })}
      </div>

      {/* Animated Hand-Drawn Bottle Cap Coin */}
      <div className="cartoon-card rounded-2xl py-6 flex flex-col items-center justify-center gap-4">
        <div
          style={{
            transform: `rotateX(${flipAngle}deg) scale(${phase === 'flipping' ? 1.12 : 1})`,
            transition: phase === 'flipping' ? 'none' : 'transform 200ms ease-out',
          }}
        >
          <svg viewBox="0 0 120 120" className="w-28 h-28 sm:w-32 sm:h-32" aria-label={`Coin showing ${lastSide}`}>
            <polygon
              points="60,4 72,14 88,8 92,24 108,28 104,44 116,58 104,72 108,88 92,92 88,108 72,102 60,116 48,102 32,108 28,92 12,88 16,72 4,58 16,44 12,28 28,24 32,8 48,14"
              fill={lastSide === 'heads' ? '#FACC15' : '#38BDF8'}
              stroke="#140F1D"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <circle cx="60" cy="60" r="36" fill="#FEF08A" stroke="#140F1D" strokeWidth="4" />
            {lastSide === 'heads' ? (
              <g>
                <polygon points="38,70 42,46 53,57 60,40 67,57 78,46 82,70" fill="#F59E0B" stroke="#140F1D" strokeWidth="3.5" strokeLinejoin="round" />
                <text x="60" y="86" textAnchor="middle" fill="#140F1D" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="13">
                  HEADS
                </text>
              </g>
            ) : (
              <g>
                <circle cx="60" cy="54" r="14" fill="#0284C7" stroke="#140F1D" strokeWidth="3.5" />
                <text x="60" y="59" textAnchor="middle" fill="#FFFFFF" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="14">
                  CAP
                </text>
                <text x="60" y="86" textAnchor="middle" fill="#140F1D" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="13">
                  TAILS
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 w-full px-3">
          <button
            type="button"
            disabled={phase === 'flipping'}
            onClick={() => handleFlip('heads')}
            className={`cartoon-btn rounded-2xl px-5 py-3 min-h-[48px] font-display text-lg font-bold ${
              pick === 'heads' && phase === 'flipping'
                ? 'bg-amber-300 text-[#140F1D]'
                : 'bg-amber-400 hover:bg-amber-300 text-[#140F1D]'
            }`}
          >
            {phase === 'streak' ? 'Double: Heads' : 'Flip Heads'}
          </button>

          <button
            type="button"
            disabled={phase === 'flipping'}
            onClick={() => handleFlip('tails')}
            className={`cartoon-btn rounded-2xl px-5 py-3 min-h-[48px] font-display text-lg font-bold ${
              pick === 'tails' && phase === 'flipping'
                ? 'bg-sky-300 text-[#140F1D]'
                : 'bg-sky-400 hover:bg-sky-300 text-[#140F1D]'
            }`}
          >
            {phase === 'streak' ? 'Double: Tails' : 'Flip Tails'}
          </button>

          {phase === 'streak' && streak > 0 && (
            <button
              type="button"
              onClick={() => cashOut(streak, lockedWager)}
              className="cartoon-btn bg-emerald-400 hover:bg-emerald-300 text-[#140F1D] rounded-2xl px-5 py-3 min-h-[48px] font-display text-lg font-bold"
            >
              Cash Out +{potentialPayout}
            </button>
          )}
        </div>
      </div>
    </GameShell>
  );
}
