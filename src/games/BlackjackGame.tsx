import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  createBlackjackDeck,
  evaluateBlackjackHand,
  formatAceLowRank,
  getBlackjackOddsSummary,
  resolveBlackjackRound,
  type BlackjackCard,
  type CardSuit,
} from './lateGamesLogic';

function suitSymbol(suit: CardSuit): string {
  if (suit === 'spades') return '♠';
  if (suit === 'hearts') return '♥';
  if (suit === 'diamonds') return '♦';
  return '♣';
}

function CardView({
  card,
  hidden = false,
}: {
  card: BlackjackCard;
  hidden?: boolean;
}) {
  if (hidden) {
    return (
      <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl border-3 border-[#140F1D] bg-slate-800 flex items-center justify-center shadow-lg">
        <div className="w-11 h-18 sm:w-14 sm:h-22 rounded-lg border-2 border-amber-400/60 bg-[#1B1429] flex items-center justify-center font-display text-xl font-bold text-amber-300">
          ?
        </div>
      </div>
    );
  }
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  return (
    <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl border-3 border-[#140F1D] bg-slate-50 p-1.5 sm:p-2 flex flex-col justify-between shadow-lg select-none">
      <div
        className={`flex justify-between font-display text-xs sm:text-sm font-bold leading-none ${
          isRed ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span>{formatAceLowRank(card.rank)}</span>
        <span>{suitSymbol(card.suit)}</span>
      </div>
      <div
        className={`self-center text-2xl sm:text-3xl leading-none ${
          isRed ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        {suitSymbol(card.suit)}
      </div>
      <div
        className={`flex justify-between font-display text-xs sm:text-sm font-bold leading-none rotate-180 ${
          isRed ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span>{formatAceLowRank(card.rank)}</span>
        <span>{suitSymbol(card.suit)}</span>
      </div>
    </div>
  );
}

export function BlackjackGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [shoe, setShoe] = useState<BlackjackCard[]>([]);
  const [playerHand, setPlayerHand] = useState<BlackjackCard[]>([]);
  const [dealerHand, setDealerHand] = useState<BlackjackCard[]>([]);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [lockedWager, setLockedWager] = useState(0);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Beat Bandit Benny to 21! Blackjack pays 3:2 (2.5x).',
    tone: 'neutral',
  });

  const activeRoundRef = useRef<{ wager: number } | null>(null);
  activeRoundRef.current = phase === 'playing' ? { wager: lockedWager } : null;

  useEffect(() => {
    return () => {
      const pending = activeRoundRef.current;
      if (pending) {
        activeRoundRef.current = null;
        casinoStore.completeRound(pending.wager, pending.wager);
      }
    };
  }, []);

  const settleHand = (pHand: BlackjackCard[], dHand: BlackjackCard[], wager: number) => {
    const res = resolveBlackjackRound({
      playerHand: pHand,
      dealerHand: dHand,
      wager,
      frenzyMultiplier: casinoStore.getMultiplier(),
    });
    setPhase('ended');
    casinoStore.completeRound(wager, res.payout);

    if (res.outcome === 'blackjack') {
      soundEngine.playWin('jackpot');
      casinoStore.setDealerMood('jackpot', res.label);
      setStatus({ text: res.label, tone: 'jackpot' });
    } else if (res.outcome === 'win') {
      soundEngine.playWin('big');
      casinoStore.setDealerMood('win', res.label);
      setStatus({ text: res.label, tone: 'win' });
    } else if (res.outcome === 'push') {
      soundEngine.playCapClink();
      casinoStore.setDealerMood('idle', res.label);
      setStatus({ text: res.label, tone: 'neutral' });
    } else {
      soundEngine.playLoss();
      casinoStore.setDealerMood('loss', res.label);
      setStatus({ text: res.label, tone: 'loss' });
    }
  };

  const finishDealerAndSettle = (
    pHand: BlackjackCard[],
    initialDealer: BlackjackCard[],
    remainingShoe: BlackjackCard[],
    wager: number,
  ) => {
    let dHand = [...initialDealer];
    let cursor = 0;
    while (evaluateBlackjackHand(dHand).total < 17 && cursor < remainingShoe.length) {
      dHand.push(remainingShoe[cursor]);
      cursor += 1;
    }
    setDealerHand(dHand);
    setShoe(remainingShoe.slice(cursor));
    settleHand(pHand, dHand, wager);
  };

  const startHand = () => {
    if (phase === 'playing') return;
    const preBetCaps = state.caps;
    const preBetLuck = casinoStore.getLuckMultiplier();
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }
    soundEngine.playCardFlip();
    const deck = createBlackjackDeck(Math.random, preBetCaps, preBetLuck);
    const pHand = [deck[0], deck[2]];
    const dHand = [deck[1], deck[3]];
    const rest = deck.slice(4);

    setPlayerHand(pHand);
    setDealerHand(dHand);
    setShoe(rest);
    setLockedWager(bet);

    const pEval = evaluateBlackjackHand(pHand);
    const dEval = evaluateBlackjackHand(dHand);
    if (pEval.isBlackjack || dEval.isBlackjack) {
      settleHand(pHand, dHand, bet);
      return;
    }

    setPhase('playing');
    setStatus({
      text: `Your total: ${pEval.total}${pEval.soft ? ' (soft)' : ''} · Hit, Stand, or Double Down?`,
      tone: 'neutral',
    });
  };

  const hit = () => {
    if (phase !== 'playing' || shoe.length === 0) return;
    soundEngine.playCardFlip();
    const [nextCard, ...rest] = shoe;
    const nextHand = [...playerHand, nextCard];
    setPlayerHand(nextHand);
    setShoe(rest);

    const pEval = evaluateBlackjackHand(nextHand);
    if (pEval.isBust) {
      settleHand(nextHand, dealerHand, lockedWager);
    } else if (pEval.total === 21) {
      finishDealerAndSettle(nextHand, dealerHand, rest, lockedWager);
    } else {
      setStatus({
        text: `Drew ${formatAceLowRank(nextCard.rank)}${suitSymbol(nextCard.suit)} → Total ${pEval.total}${pEval.soft ? ' (soft)' : ''}`,
        tone: 'neutral',
      });
    }
  };

  const stand = () => {
    if (phase !== 'playing') return;
    soundEngine.playClick();
    finishDealerAndSettle(playerHand, dealerHand, shoe, lockedWager);
  };

  const doubleDown = () => {
    if (phase !== 'playing' || playerHand.length !== 2 || shoe.length === 0) return;
    if (!casinoStore.placeBet(lockedWager)) {
      setStatus({ text: 'Not enough Bottle Caps to Double Down!', tone: 'loss' });
      return;
    }
    soundEngine.playCardFlip();
    const doubledWager = lockedWager * 2;
    setLockedWager(doubledWager);
    const [nextCard, ...rest] = shoe;
    const nextHand = [...playerHand, nextCard];
    setPlayerHand(nextHand);
    setShoe(rest);

    const pEval = evaluateBlackjackHand(nextHand);
    if (pEval.isBust) {
      settleHand(nextHand, dealerHand, doubledWager);
    } else {
      finishDealerAndSettle(nextHand, dealerHand, rest, doubledWager);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      const key = e.key.toLowerCase();
      if (phase !== 'playing' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        startHand();
      } else if (phase === 'playing') {
        if (key === 'h') {
          e.preventDefault();
          hit();
        } else if (key === 's') {
          e.preventDefault();
          stand();
        } else if (key === 'd' && playerHand.length === 2 && state.caps >= lockedWager) {
          e.preventDefault();
          doubleDown();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const luckMult = getActiveLuckMultiplier(state, Date.now());
  const playerEval = evaluateBlackjackHand(playerHand);
  const dealerEval = evaluateBlackjackHand(dealerHand);
  const canDouble = phase === 'playing' && playerHand.length === 2 && state.caps >= lockedWager;

  return (
    <GameShell
      title="Raccoon Blackjack"
      subtitle="52-card deck · Dealer stands on 17 · Natural pays 3:2"
      state={state}
      odds={getBlackjackOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={phase === 'playing'}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-2 gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
          {/* Dealer Hand */}
          <div className="cartoon-card rounded-2xl p-3.5 bg-slate-900/95">
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2.5">
              <span>Bandit Benny</span>
              <span className="font-mono-num text-amber-300">
                {dealerHand.length === 0
                  ? '—'
                  : phase === 'playing'
                    ? `${evaluateBlackjackHand([dealerHand[1]]).total} + ?`
                    : `${dealerEval.total}${dealerEval.isBlackjack ? ' BJ' : ''}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 min-h-[96px] sm:min-h-[112px] items-center">
              <AnimatePresence>
                {dealerHand.map((card, i) => (
                  <motion.div
                    key={`d-${i}-${card.rank}-${card.suit}`}
                    initial={{ scale: 0.7, y: -12, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  >
                    <CardView card={card} hidden={i === 0 && phase === 'playing'} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Player Hand */}
          <div className="cartoon-card rounded-2xl p-3.5 bg-slate-900/95">
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2.5">
              <span>Your Hand</span>
              <span className="font-mono-num text-emerald-300">
                {playerHand.length === 0
                  ? '—'
                  : `${playerEval.total}${playerEval.soft ? ' soft' : ''}${playerEval.isBlackjack ? ' BJ' : ''}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 min-h-[96px] sm:min-h-[112px] items-center">
              <AnimatePresence>
                {playerHand.map((card, i) => (
                  <motion.div
                    key={`p-${i}-${card.rank}-${card.suit}`}
                    initial={{ scale: 0.7, y: 12, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  >
                    <CardView card={card} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {phase !== 'playing' ? (
          <button
            type="button"
            onClick={startHand}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
          >
            {phase === 'ended' ? `Deal Again (${bet.toLocaleString()} Caps)` : `Deal Hand (${bet.toLocaleString()} Caps)`}
          </button>
        ) : (
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={hit}
              className="cartoon-btn bg-emerald-400 hover:bg-emerald-300 text-[#140F1D] rounded-2xl px-6 py-3 min-h-[46px] font-display text-lg font-bold"
            >
              Hit (H)
            </button>
            <button
              type="button"
              onClick={stand}
              className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-6 py-3 min-h-[46px] font-display text-lg font-bold"
            >
              Stand (S)
            </button>
            <button
              type="button"
              disabled={!canDouble}
              onClick={doubleDown}
              className="cartoon-btn bg-sky-400 hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-5 py-3 min-h-[46px] font-display text-lg font-bold"
            >
              Double Down (D)
            </button>
          </div>
        )}
      </div>
    </GameShell>
  );
}
