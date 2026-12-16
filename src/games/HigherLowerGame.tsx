import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  drawRandomRankCard,
  formatAceLowRank,
  getHigherLowerOddsSummary,
  getHigherLowerStepMultiplier,
  resolveHigherLowerStep,
  type CardSuit,
  type RankPlayingCard,
} from './lateGamesLogic';

function suitSymbol(suit: CardSuit): string {
  if (suit === 'spades') return '♠';
  if (suit === 'hearts') return '♥';
  if (suit === 'diamonds') return '♦';
  return '♣';
}

export function HigherLowerGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [card, setCard] = useState<RankPlayingCard>({ rank: 7, suit: 'spades' });
  const [streak, setStreak] = useState(0);
  const [chainedMult, setChainedMult] = useState(1);
  const [lockedWager, setLockedWager] = useState(0);
  const [roundCaps, setRoundCaps] = useState(state.caps);
  const [roundLuck, setRoundLuck] = useState(() => getActiveLuckMultiplier(state, Date.now()));
  const [playing, setPlaying] = useState(false);
  const [animatingCard, setAnimatingCard] = useState(false);
  const [cardKey, setCardKey] = useState(0);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Aces low (1), Kings high (13) · Call Higher or Lower and cash out anytime!',
    tone: 'neutral',
  });

  const timerRef = useRef<number | null>(null);
  const activeRoundRef = useRef<{
    wager: number;
    streak: number;
    mult: number;
  } | null>(null);

  const luckMult = getActiveLuckMultiplier(state, Date.now());
  const activeCaps = playing ? roundCaps : state.caps;
  const activeLuck = playing ? Math.max(roundLuck, luckMult) : luckMult;
  const frenzy = casinoStore.getMultiplier();

  activeRoundRef.current = playing
    ? { wager: lockedWager, streak, mult: chainedMult }
    : null;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = activeRoundRef.current;
      if (pending) {
        activeRoundRef.current = null;
        const payout =
          pending.streak > 0
            ? Math.round(pending.wager * pending.mult * casinoStore.getMultiplier())
            : pending.wager;
        casinoStore.completeRound(pending.wager, payout);
      }
    };
  }, []);

  const higherMult = getHigherLowerStepMultiplier(card.rank, 'higher', activeCaps, activeLuck);
  const lowerMult = getHigherLowerStepMultiplier(card.rank, 'lower', activeCaps, activeLuck);

  const startGame = () => {
    if (playing) return;
    const preBetCaps = state.caps;
    const preBetLuck = casinoStore.getLuckMultiplier();
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }
    soundEngine.playCardFlip();
    const opening = drawRandomRankCard(Math.random);
    setCard(opening);
    setCardKey((k) => k + 1);
    setStreak(0);
    setChainedMult(1);
    setLockedWager(bet);
    setRoundCaps(preBetCaps);
    setRoundLuck(preBetLuck);
    setPlaying(true);
    setAnimatingCard(false);
    setStatus({
      text: `Opening card: ${formatAceLowRank(opening.rank)}${suitSymbol(opening.suit)} · Pick Higher or Lower!`,
      tone: 'neutral',
    });
  };

  const makeGuess = (guess: 'higher' | 'lower') => {
    if (!playing || animatingCard) return;
    const stepMult = guess === 'higher' ? higherMult : lowerMult;
    if (stepMult <= 0) return;

    setAnimatingCard(true);
    soundEngine.playClick();

    const stepResult = resolveHigherLowerStep({
      currentCard: card,
      guess,
      currentMultiplier: chainedMult,
      rng: Math.random,
      bankrollCaps: roundCaps,
      luckMultiplier: activeLuck,
    });

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setAnimatingCard(false);
      setCard(stepResult.nextCard);
      setCardKey((k) => k + 1);

      const label = `${formatAceLowRank(stepResult.nextCard.rank)}${suitSymbol(stepResult.nextCard.suit)}`;

      if (stepResult.outcome === 'tie') {
        soundEngine.playCapClink();
        setStatus({
          text: `Tie at ${label}! Safe push — streak (${streak}) stays alive.`,
          tone: 'neutral',
        });
        return;
      }

      if (stepResult.outcome === 'win') {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setChainedMult(stepResult.nextMultiplier);
        soundEngine.playWin(stepResult.nextMultiplier >= 5 ? 'big' : 'small');
        const cashVal = Math.round(lockedWager * stepResult.nextMultiplier * casinoStore.getMultiplier());
        casinoStore.setDealerMood(
          'win',
          `${label}! ${stepResult.nextMultiplier.toFixed(2)}x streak!`,
        );
        setStatus({
          text: `Hit ${label}! Chain at ${stepResult.nextMultiplier.toFixed(2)}x (${cashVal} Caps). Keep going or Cash Out!`,
          tone: 'win',
        });
        return;
      }

      // Bust
      setPlaying(false);
      casinoStore.completeRound(lockedWager, 0);
      soundEngine.playLoss();
      casinoStore.setDealerMood('loss', `Flipped ${label} — busted!`);
      setStatus({
        text: `Busted on ${label}! Streak wiped — hit Start Round to go again.`,
        tone: 'loss',
      });
    }, 280);
  };

  const cashOut = () => {
    if (!playing || animatingCard || streak === 0) return;
    const payout = Math.round(lockedWager * chainedMult * casinoStore.getMultiplier());
    setPlaying(false);
    casinoStore.completeRound(lockedWager, payout);
    soundEngine.playWin(chainedMult >= 5 ? 'jackpot' : 'big');
    casinoStore.setDealerMood(
      chainedMult >= 5 ? 'jackpot' : 'win',
      `Smart cashout! +${payout} Bottle Caps!`,
    );
    setStatus({
      text: `Cashed out ${streak}-card streak at ${chainedMult.toFixed(2)}x for +${payout} Caps!`,
      tone: chainedMult >= 5 ? 'jackpot' : 'win',
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      const key = e.key.toLowerCase();
      if (!playing && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        startGame();
      } else if (playing && !animatingCard) {
        if (key === 'h' || e.key === 'ArrowUp') {
          e.preventDefault();
          makeGuess('higher');
        } else if (key === 'l' || e.key === 'ArrowDown') {
          e.preventDefault();
          makeGuess('lower');
        } else if (key === 'c' && streak > 0) {
          e.preventDefault();
          cashOut();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const potentialCashout = streak > 0 ? Math.round(lockedWager * chainedMult * frenzy) : 0;

  return (
    <GameShell
      title="Higher or Lower"
      subtitle="Ace low (1) to King high (13) · Equal rank is a safe push"
      state={state}
      odds={getHigherLowerOddsSummary(activeCaps, activeLuck)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={playing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-2 gap-4">
        {/* Streak & Multiplier Summary */}
        <div className="flex items-center justify-center gap-6 rounded-2xl bg-slate-900/90 border-2 border-[#140F1D] px-5 py-2.5 text-sm">
          <div className="text-center">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Streak</div>
            <div className="font-mono-num text-lg font-extrabold text-slate-100">{streak}</div>
          </div>
          <div className="h-7 w-[2px] bg-slate-700" />
          <div className="text-center">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Chain Mult</div>
            <div className="font-mono-num text-lg font-extrabold text-amber-300">
              {playing ? `${chainedMult.toFixed(2)}x` : '1.00x'}
            </div>
          </div>
          <div className="h-7 w-[2px] bg-slate-700" />
          <div className="text-center">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Cashout</div>
            <div className="font-mono-num text-lg font-extrabold text-emerald-300">
              {playing && streak > 0 ? `+${potentialCashout}` : '—'}
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={cardKey}
            initial={{ scale: 0.85, rotateY: -75, opacity: 0 }}
            animate={{ scale: 1, rotateY: 0, opacity: 1 }}
            exit={{ scale: 0.85, rotateY: 75, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className="cartoon-card rounded-3xl w-32 h-46 sm:w-36 sm:h-52 flex flex-col justify-between p-3.5 sm:p-4 bg-[#F8FAFC] border-4 border-[#140F1D] shadow-2xl select-none"
          >
            <div
              className={`flex justify-between items-start font-display font-bold text-xl ${
                isRed ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              <span>{formatAceLowRank(card.rank)}</span>
              <span>{suitSymbol(card.suit)}</span>
            </div>

            <div
              className={`self-center font-display text-5xl sm:text-6xl font-extrabold ${
                isRed ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {suitSymbol(card.suit)}
            </div>

            <div
              className={`flex justify-between items-end font-display font-bold text-xl rotate-180 ${
                isRed ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              <span>{formatAceLowRank(card.rank)}</span>
              <span>{suitSymbol(card.suit)}</span>
            </div>
          </motion.div>
        </AnimatePresence>

        {!playing ? (
          <button
            type="button"
            onClick={startGame}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
          >
            Deal Card ({bet.toLocaleString()} Caps)
          </button>
        ) : (
          <div className="flex flex-col gap-2.5 w-full max-w-sm">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={animatingCard || higherMult <= 0}
                onClick={() => makeGuess('higher')}
                className="cartoon-btn bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl py-2.5 px-3 min-h-[48px] flex flex-col items-center justify-center font-display font-bold"
              >
                <span className="text-base leading-tight">Higher ↑</span>
                <span className="font-mono-num text-xs font-extrabold">
                  {higherMult > 0 ? `${higherMult.toFixed(2)}x step` : 'Max Rank'}
                </span>
              </button>
              <button
                type="button"
                disabled={animatingCard || lowerMult <= 0}
                onClick={() => makeGuess('lower')}
                className="cartoon-btn bg-rose-500 hover:bg-rose-400 disabled:bg-slate-700 disabled:text-slate-400 text-white rounded-2xl py-2.5 px-3 min-h-[48px] flex flex-col items-center justify-center font-display font-bold"
              >
                <span className="text-base leading-tight">Lower ↓</span>
                <span className="font-mono-num text-xs font-extrabold">
                  {lowerMult > 0 ? `${lowerMult.toFixed(2)}x step` : 'Min Rank'}
                </span>
              </button>
            </div>
            {streak > 0 && (
              <button
                type="button"
                disabled={animatingCard}
                onClick={cashOut}
                className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#140F1D] rounded-2xl py-2.5 min-h-[46px] font-display text-lg font-bold"
              >
                Cash Out +{potentialCashout.toLocaleString()} Caps
              </button>
            )}
          </div>
        )}
      </div>
    </GameShell>
  );
}
