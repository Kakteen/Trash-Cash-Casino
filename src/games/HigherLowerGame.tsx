import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getHigherLowerOddsSummary } from './lateGamesLogic';

export function HigherLowerGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [card, setCard] = useState(7);
  const [suit, setSuit] = useState<'♠' | '♥' | '♦' | '♣'>('♠');
  const [streak, setStreak] = useState(0);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Guess if the next card drawn will be Higher or Lower!',
    tone: 'neutral',
  });
  const [playing, setPlaying] = useState(false);
  const [animatingCard, setAnimatingCard] = useState(false);

  const suits: Array<'♠' | '♥' | '♦' | '♣'> = ['♠', '♥', '♦', '♣'];

  const startGame = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setPlaying(true);
    setCard(Math.floor(Math.random() * 11) + 2);
    setSuit(suits[Math.floor(Math.random() * suits.length)]);
    setStreak(0);
    setStatus({ text: 'Card drawn. Will the next card be Higher or Lower?', tone: 'neutral' });
  };

  const makeGuess = (guess: 'higher' | 'lower') => {
    if (!playing || animatingCard) return;
    setAnimatingCard(true);
    const nextCard = Math.floor(Math.random() * 11) + 2;
    const nextSuit = suits[Math.floor(Math.random() * suits.length)];
    soundEngine.playClick();

    const isHigher = nextCard > card;
    const isLower = nextCard < card;
    const won = (guess === 'higher' && isHigher) || (guess === 'lower' && isLower);

    window.setTimeout(() => {
      setAnimatingCard(false);
      if (won) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setCard(nextCard);
        setSuit(nextSuit);
        soundEngine.playWin(nextStreak >= 3 ? 'big' : 'small');
        setStatus({ text: `Card was ${cardName(nextCard)} ${nextSuit}! Correct! Streak: ${nextStreak}`, tone: 'win' });
      } else {
        const mult = Math.max(1, streak * 1.8);
        const payout = Math.round(bet * mult);
        setCard(nextCard);
        setSuit(nextSuit);
        if (streak > 0) {
          casinoStore.completeRound(bet, payout);
          soundEngine.playWin('big');
          setStatus({ text: `Card was ${cardName(nextCard)} ${nextSuit}. Wrong guess! Cashed out at ${streak} (+${payout} Caps)`, tone: 'win' });
        } else {
          casinoStore.completeRound(bet, 0);
          soundEngine.playLoss();
          setStatus({ text: `Card was ${cardName(nextCard)} ${nextSuit}. Wrong guess! Lost ${bet} Caps.`, tone: 'loss' });
        }
        setPlaying(false);
      }
    }, 350);
  };

  const cashOut = () => {
    if (!playing || streak === 0) return;
    const mult = Math.max(1.5, streak * 1.8);
    const payout = Math.round(bet * mult);
    casinoStore.completeRound(bet, payout);
    soundEngine.playWin('jackpot');
    setStatus({ text: `Cashed out streak of ${streak} for +${payout} Caps!`, tone: 'jackpot' });
    setPlaying(false);
  };

  const cardName = (c: number) => (c === 11 ? 'J' : c === 12 ? 'Q' : c === 13 ? 'K' : c === 1 ? 'A' : c);
  const isRed = suit === '♥' || suit === '♦';

  return (
    <GameShell
      title="Higher or Lower"
      subtitle="Chain correct alley card guesses"
      state={state}
      odds={getHigherLowerOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={playing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-6 gap-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${card}-${suit}-${streak}`}
            initial={{ scale: 0.8, rotateY: -90, opacity: 0 }}
            animate={{ scale: 1, rotateY: 0, opacity: 1 }}
            exit={{ scale: 0.8, rotateY: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            className="cartoon-card rounded-3xl w-36 h-52 flex flex-col justify-between p-4 bg-[#F8FAFC] border-4 border-[#140F1D] shadow-2xl relative select-none"
          >
            <div className={`flex justify-between items-start font-display font-bold text-xl ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
              <span>{cardName(card)}</span>
              <span>{suit}</span>
            </div>

            <div className={`self-center font-display text-6xl font-extrabold ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
              {suit}
            </div>

            <div className={`flex justify-between items-end font-display font-bold text-xl rotate-180 ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
              <span>{cardName(card)}</span>
              <span>{suit}</span>
            </div>
          </motion.div>
        </AnimatePresence>

        {!playing ? (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            onClick={startGame}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold"
          >
            Start Round ({bet} Caps)
          </motion.button>
        ) : (
          <div className="flex flex-col gap-3 w-full max-w-xs">
            <div className="grid grid-cols-2 gap-3">
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => makeGuess('higher')}
                className="cartoon-btn bg-emerald-500 hover:bg-emerald-400 text-white rounded-2xl py-3 font-display font-bold text-base shadow-lg"
              >
                Higher ↑
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => makeGuess('lower')}
                className="cartoon-btn bg-rose-500 hover:bg-rose-400 text-white rounded-2xl py-3 font-display font-bold text-base shadow-lg"
              >
                Lower ↓
              </motion.button>
            </div>
            {streak > 0 && (
              <motion.button
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={cashOut}
                className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl py-3 font-display font-bold text-base shadow-lg"
              >
                Cash Out Streak ({streak} wins)
              </motion.button>
            )}
          </div>
        )}
      </div>
    </GameShell>
  );
}
