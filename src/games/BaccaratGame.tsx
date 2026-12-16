import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  formatAceLowRank,
  getBaccaratOddsSummary,
  playBaccaratHand,
  type BaccaratSide,
  type BlackjackCard,
  type CardSuit,
} from './lateGamesLogic';

function suitSymbol(suit: CardSuit): string {
  if (suit === 'spades') return '♠';
  if (suit === 'hearts') return '♥';
  if (suit === 'diamonds') return '♦';
  return '♣';
}

function MiniCard({ card }: { card: BlackjackCard }) {
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  return (
    <div className="w-14 h-20 sm:w-16 sm:h-24 rounded-xl border-3 border-[#140F1D] bg-slate-50 p-1.5 flex flex-col justify-between shadow-md select-none">
      <div
        className={`flex justify-between font-display text-xs font-bold leading-none ${
          isRed ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span>{formatAceLowRank(card.rank)}</span>
        <span>{suitSymbol(card.suit)}</span>
      </div>
      <div
        className={`self-center text-xl sm:text-2xl leading-none ${
          isRed ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        {suitSymbol(card.suit)}
      </div>
      <div
        className={`flex justify-between font-display text-xs font-bold leading-none rotate-180 ${
          isRed ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span>{formatAceLowRank(card.rank)}</span>
        <span>{suitSymbol(card.suit)}</span>
      </div>
    </div>
  );
}

export function BaccaratGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [choice, setChoice] = useState<BaccaratSide>('player');
  const [playing, setPlaying] = useState(false);
  const [playerCards, setPlayerCards] = useState<BlackjackCard[]>([]);
  const [bankerCards, setBankerCards] = useState<BlackjackCard[]>([]);
  const [scores, setScores] = useState<{ player: number; banker: number } | null>(null);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pick Player (2.0x), Banker (1.95x), or Tie (9.0x). Ties push Player/Banker bets!',
    tone: 'neutral',
  });

  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<{ wager: number; multiplier: number } | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        const payout =
          pending.multiplier === 1
            ? pending.wager
            : pending.multiplier > 0
              ? Math.round(pending.wager * pending.multiplier * casinoStore.getMultiplier())
              : 0;
        casinoStore.completeRound(pending.wager, payout);
      }
    };
  }, []);

  const handleDeal = () => {
    if (playing) return;
    const preBetCaps = state.caps;
    const preBetLuck = casinoStore.getLuckMultiplier();
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }
    soundEngine.playCardFlip();
    const res = playBaccaratHand(choice, Math.random, preBetCaps, preBetLuck);
    pendingRef.current = { wager: bet, multiplier: res.multiplier };

    setPlaying(true);
    setPlayerCards([]);
    setBankerCards([]);
    setScores(null);
    setStatus({ text: 'Dealing Baccarat cards across the cardboard cloth...', tone: 'neutral' });

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pendingRef.current = null;
      setPlaying(false);
      setPlayerCards(res.playerCards);
      setBankerCards(res.bankerCards);
      setScores({ player: res.playerScore, banker: res.bankerScore });

      const frenzy = casinoStore.getMultiplier();
      const payout =
        res.multiplier === 1
          ? bet
          : res.multiplier > 0
            ? Math.round(bet * res.multiplier * frenzy)
            : 0;
      casinoStore.completeRound(bet, payout);

      if (res.multiplier === 1) {
        soundEngine.playCapClink();
        casinoStore.setDealerMood('idle', `Tie at ${res.playerScore}! Push returned.`);
        setStatus({
          text: `Tie (${res.playerScore} vs ${res.bankerScore}) — Push! ${bet.toLocaleString()} Caps returned.`,
          tone: 'neutral',
        });
      } else if (payout > 0) {
        soundEngine.playWin(choice === 'tie' ? 'jackpot' : 'big');
        casinoStore.setDealerMood(
          choice === 'tie' ? 'jackpot' : 'win',
          `${res.winner.toUpperCase()} wins ${res.playerScore}-${res.bankerScore}! +${payout} Caps!`,
        );
        setStatus({
          text: `Player ${res.playerScore} vs Banker ${res.bankerScore} (${res.winner.toUpperCase()}) — Won +${payout.toLocaleString()} Caps!`,
          tone: choice === 'tie' ? 'jackpot' : 'win',
        });
      } else {
        soundEngine.playLoss();
        casinoStore.setDealerMood(
          'loss',
          `${res.winner.toUpperCase()} took it (${res.playerScore}-${res.bankerScore}).`,
        );
        setStatus({
          text: `Player ${res.playerScore} vs Banker ${res.bankerScore} (${res.winner.toUpperCase()}). Better luck next hand!`,
          tone: 'loss',
        });
      }
    }, 650);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if ((e.key === ' ' || e.key === 'Enter') && !playing) {
        e.preventDefault();
        handleDeal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const luckMult = getActiveLuckMultiplier(state, Date.now());

  return (
    <GameShell
      title="Cardboard Baccarat"
      subtitle="Authentic 2–3 card Baccarat · Mod-10 totals · Tie pushes Player/Banker"
      state={state}
      odds={getBaccaratOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={playing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center gap-4 py-1">
        {/* Player vs Banker Felt */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
          <div className="cartoon-card rounded-2xl p-3.5 bg-slate-900/95">
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2">
              <span>Player Hand</span>
              <span className="font-mono-num text-sky-300 text-sm">
                {scores ? `Total ${scores.player}` : '—'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 min-h-[84px] sm:min-h-[96px] items-center">
              <AnimatePresence>
                {playerCards.map((c, i) => (
                  <motion.div
                    key={`bp-${i}-${c.rank}-${c.suit}`}
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24, delay: i * 0.08 }}
                  >
                    <MiniCard card={c} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          <div className="cartoon-card rounded-2xl p-3.5 bg-slate-900/95">
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2">
              <span>Banker Hand (Benny)</span>
              <span className="font-mono-num text-rose-300 text-sm">
                {scores ? `Total ${scores.banker}` : '—'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 min-h-[84px] sm:min-h-[96px] items-center">
              <AnimatePresence>
                {bankerCards.map((c, i) => (
                  <motion.div
                    key={`bb-${i}-${c.rank}-${c.suit}`}
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24, delay: i * 0.08 }}
                  >
                    <MiniCard card={c} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Bet Spot Selector */}
        <div className="grid grid-cols-3 gap-2.5 w-full max-w-md">
          {(
            [
              { key: 'player', label: 'Player', mult: '2.0x' },
              { key: 'banker', label: 'Banker', mult: '1.95x' },
              { key: 'tie', label: 'Tie', mult: '9.0x' },
            ] as const
          ).map((b) => (
            <button
              key={b.key}
              type="button"
              disabled={playing}
              onClick={() => {
                soundEngine.playClick();
                setChoice(b.key);
              }}
              className={`cartoon-btn rounded-2xl py-2.5 px-3 min-h-[52px] flex flex-col items-center justify-center font-display font-bold ${
                choice === b.key
                  ? 'bg-amber-400 text-[#140F1D]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 disabled:opacity-60'
              }`}
            >
              <span className="text-sm uppercase">{b.label}</span>
              <span className="font-mono-num text-xs font-extrabold">{b.mult}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={playing}
          onClick={handleDeal}
          className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
        >
          {playing ? 'Dealing...' : `Deal Baccarat (${bet.toLocaleString()} Caps)`}
        </button>
      </div>
    </GameShell>
  );
}
