import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getHigherLowerOddsSummary } from './lateGamesLogic';

export function HigherLowerGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [card, setCard] = useState(7);
  const [streak, setStreak] = useState(0);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Guess if the next card drawn will be Higher or Lower!',
    tone: 'neutral',
  });
  const [playing, setPlaying] = useState(false);

  const startGame = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setPlaying(true);
    setCard(Math.floor(Math.random() * 11) + 2);
    setStreak(0);
    setStatus({ text: 'Card drawn. Will the next card be Higher or Lower?', tone: 'neutral' });
  };

  const makeGuess = (guess: 'higher' | 'lower') => {
    if (!playing) return;
    const nextCard = Math.floor(Math.random() * 11) + 2;
    soundEngine.playClick();

    const isHigher = nextCard > card;
    const isLower = nextCard < card;
    const won = (guess === 'higher' && isHigher) || (guess === 'lower' && isLower);

    if (won) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setCard(nextCard);
      soundEngine.playWin(nextStreak >= 3 ? 'big' : 'small');
      setStatus({ text: `Card was ${nextCard}! Correct! Streak: ${nextStreak}`, tone: 'win' });
    } else {
      const mult = Math.max(1, streak * 1.8);
      const payout = Math.round(bet * mult);
      if (streak > 0) {
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin('big');
        setStatus({ text: `Card was ${nextCard}. Wrong guess! Cashed out streak at ${streak} (+${payout} Caps)`, tone: 'win' });
      } else {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: `Card was ${nextCard}. Wrong guess! Lost ${bet} Caps.`, tone: 'loss' });
      }
      setPlaying(false);
    }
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
        <div className="cartoon-card rounded-3xl w-32 h-44 flex flex-col items-center justify-center p-4 bg-slate-900 border-4 border-amber-400 shadow-xl">
          <div className="font-display text-4xl font-bold text-amber-300">
            {card === 11 ? 'J' : card === 12 ? 'Q' : card === 13 ? 'K' : card === 1 ? 'A' : card}
          </div>
          <div className="text-xs text-slate-400 mt-2">Alley Card</div>
        </div>

        {!playing ? (
          <button
            type="button"
            onClick={startGame}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold"
          >
            Start Round ({bet} Caps)
          </button>
        ) : (
          <div className="flex flex-col gap-3 w-full max-w-xs">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => makeGuess('higher')}
                className="cartoon-btn bg-emerald-500 hover:bg-emerald-400 text-white rounded-2xl py-3 font-display font-bold text-base"
              >
                Higher ↑
              </button>
              <button
                type="button"
                onClick={() => makeGuess('lower')}
                className="cartoon-btn bg-rose-500 hover:bg-rose-400 text-white rounded-2xl py-3 font-display font-bold text-base"
              >
                Lower ↓
              </button>
            </div>
            {streak > 0 && (
              <button
                type="button"
                onClick={cashOut}
                className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl py-3 font-display font-bold text-base"
              >
                Cash Out Streak ({streak} wins)
              </button>
            )}
          </div>
        )}
      </div>
    </GameShell>
  );
}
