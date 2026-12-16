import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  createShuffledDeck,
  evaluateVideoPokerHand,
  formatCardRank,
  getVideoPokerOddsSummary,
  getVideoPokerPaytable,
  isJacksOrBetterEnabled,
  type CardSuit,
  type PlayingCard,
} from './lateGamesLogic';

function suitSymbol(suit: CardSuit): string {
  if (suit === 'spades') return '♠';
  if (suit === 'hearts') return '♥';
  if (suit === 'diamonds') return '♦';
  return '♣';
}

export function VideoPokerGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [phase, setPhase] = useState<'ready' | 'hold'>('ready');
  const [deck, setDeck] = useState<PlayingCard[]>([]);
  const [hand, setHand] = useState<PlayingCard[]>([
    { rank: 14, suit: 'spades' },
    { rank: 13, suit: 'spades' },
    { rank: 12, suit: 'spades' },
    { rank: 11, suit: 'spades' },
    { rank: 10, suit: 'spades' },
  ]);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [lockedWager, setLockedWager] = useState(0);
  const [roundCaps, setRoundCaps] = useState(state.caps);
  const [roundLuck, setRoundLuck] = useState(() => getActiveLuckMultiplier(state, Date.now()));
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Press DEAL to draw 5 alley cards! Low-Cap Jacks+ or Two Pair+ pays.',
    tone: 'neutral',
  });

  const luckMult = getActiveLuckMultiplier(state, Date.now());
  const activeCaps = phase === 'hold' ? roundCaps : state.caps;
  const activeLuck = phase === 'hold' ? Math.max(roundLuck, luckMult) : luckMult;
  const activePaytable = getVideoPokerPaytable(activeCaps, activeLuck);
  const jacksActive = isJacksOrBetterEnabled(activeCaps, activeLuck);

  const pendingHandRef = useRef<{
    wager: number;
    hand: PlayingCard[];
    roundCaps: number;
    luck: number;
  } | null>(null);
  pendingHandRef.current =
    phase === 'hold'
      ? {
          wager: lockedWager,
          hand,
          roundCaps,
          luck: activeLuck,
        }
      : null;

  useEffect(() => {
    return () => {
      const pending = pendingHandRef.current;
      if (pending) {
        pendingHandRef.current = null;
        const evalRes = evaluateVideoPokerHand(pending.hand, pending.roundCaps, pending.luck);
        const payout = Math.round(
          pending.wager * evalRes.multiplier * casinoStore.getMultiplier(),
        );
        casinoStore.completeRound(pending.wager, payout);
      }
    };
  }, []);

  const handleDealOrDraw = () => {
    if (phase === 'ready') {
      const preBetCaps = state.caps;
      const preBetLuck = casinoStore.getLuckMultiplier();
      if (!casinoStore.placeBet(bet)) {
        setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
        return;
      }
      soundEngine.playCardFlip();
      const freshDeck = createShuffledDeck(Math.random, preBetCaps, preBetLuck);
      const firstFive = freshDeck.slice(0, 5);
      setDeck(freshDeck.slice(5));
      setHand(firstFive);
      setHeld([false, false, false, false, false]);
      setLockedWager(bet);
      setRoundCaps(preBetCaps);
      setRoundLuck(preBetLuck);
      setPhase('hold');

      const preview = evaluateVideoPokerHand(firstFive, preBetCaps, preBetLuck);
      setStatus({
        text:
          preview.multiplier > 0
            ? `Dealt ${preview.name}! Tap cards (or 1–5) to HOLD, then press DRAW.`
            : 'Tap cards (or keys 1–5) to HOLD keepers, then press DRAW!',
        tone: 'neutral',
      });
      return;
    }

    // Draw phase
    soundEngine.playCardFlip();
    let deckCursor = 0;
    const finalHand = hand.map((card, i) => {
      if (held[i]) return card;
      const replacement = deck[deckCursor] ?? card;
      deckCursor += 1;
      return replacement;
    });

    const evalRes = evaluateVideoPokerHand(finalHand, roundCaps, activeLuck);
    const frenzy = casinoStore.getMultiplier();
    const payout = Math.round(lockedWager * evalRes.multiplier * frenzy);
    casinoStore.completeRound(lockedWager, payout);

    setHand(finalHand);
    setHeld([false, false, false, false, false]);
    setPhase('ready');

    if (evalRes.multiplier >= 10) {
      soundEngine.playWin('jackpot');
      casinoStore.setDealerMood('jackpot', `${evalRes.name.toUpperCase()}! +${payout} Caps!`);
      setStatus({
        text: `MONSTER HAND: ${evalRes.name}! Won +${payout} Bottle Caps (${evalRes.multiplier}x)!`,
        tone: 'jackpot',
      });
    } else if (payout > 0) {
      soundEngine.playWin(evalRes.multiplier >= 3 ? 'big' : 'small');
      casinoStore.setDealerMood('win', `${evalRes.name}! Clean +${payout} Bottle Caps!`);
      setStatus({
        text: `${evalRes.name}! Won +${payout} Bottle Caps (${evalRes.multiplier}x).`,
        tone: 'win',
      });
    } else {
      soundEngine.playLoss();
      casinoStore.setDealerMood('loss', 'Need Two Pair or better — deal again!');
      setStatus({
        text: `${evalRes.name} — no payout this hand. Press DEAL to play again!`,
        tone: 'loss',
      });
    }
  };

  const toggleHold = (idx: number) => {
    if (phase !== 'hold') return;
    soundEngine.playClick();
    setHeld((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        toggleHold(Number(e.key) - 1);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleDealOrDraw();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <GameShell
      title="Alley Video Poker"
      subtitle={
        jacksActive
          ? 'Jacks or Better Active · Tap cards or keys 1–5 to HOLD'
          : 'Two Pair or Better · Tap cards or keys 1–5 to HOLD'
      }
      state={state}
      odds={getVideoPokerOddsSummary(activeCaps, activeLuck)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={phase === 'hold'}
      statusText={status.text}
      statusTone={status.tone}
    >
      {/* Compact Paytable Strip */}
      <div className={`grid grid-cols-2 ${activePaytable.length > 8 ? 'sm:grid-cols-9' : 'sm:grid-cols-8'} gap-1`}>
        {activePaytable.map((row) => (
          <div
            key={row.name}
            className="rounded-lg bg-slate-900/90 border border-[#140F1D] px-1.5 py-1 text-center"
          >
            <div className="text-[10px] font-bold text-slate-300 truncate">{row.name}</div>
            <div className="font-mono-num text-xs font-extrabold text-amber-300">
              {row.multiplier}x
            </div>
          </div>
        ))}
      </div>

      {/* 5 Playing Cards */}
      <div className="grid grid-cols-5 gap-2 sm:gap-3 py-2">
        {hand.map((card, idx) => {
          const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
          const isHeld = held[idx];
          return (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'hold'}
              onClick={() => toggleHold(idx)}
              className={`cartoon-btn relative rounded-2xl bg-slate-50 p-2 sm:p-3 aspect-[2.5/3.5] flex flex-col justify-between items-center transition-transform ${
                isHeld ? '-translate-y-2 ring-4 ring-amber-400' : 'hover:-translate-y-0.5'
              }`}
            >
              {isHeld && (
                <span className="absolute -top-2.5 bg-amber-400 text-[#140F1D] text-[10px] sm:text-xs font-extrabold px-2 py-0.5 rounded-md border-2 border-[#140F1D]">
                  HOLD
                </span>
              )}
              <div
                className={`w-full text-left font-display text-sm sm:text-xl font-bold leading-none ${
                  isRed ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {formatCardRank(card.rank)}
              </div>
              <div
                className={`text-2xl sm:text-4xl leading-none ${
                  isRed ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {suitSymbol(card.suit)}
              </div>
              <div
                className={`w-full text-right font-display text-sm sm:text-xl font-bold leading-none ${
                  isRed ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {formatCardRank(card.rank)}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={handleDealOrDraw}
          className={`cartoon-btn rounded-2xl px-10 py-3 min-h-[48px] font-display text-xl font-bold ${
            phase === 'hold'
              ? 'bg-emerald-400 hover:bg-emerald-300 text-[#140F1D]'
              : 'bg-amber-400 hover:bg-amber-300 text-[#140F1D]'
          }`}
        >
          {phase === 'hold' ? 'Draw Cards (Space)' : 'Deal Hand (Space)'}
        </button>
      </div>
    </GameShell>
  );
}
