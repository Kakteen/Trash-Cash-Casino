import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getBaccaratOddsSummary } from './lateGamesLogic';

export function BaccaratGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [choice, setChoice] = useState<'player' | 'banker' | 'tie'>('player');
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Bet on Player, Banker, or Tie on the cardboard velvet cloth!',
    tone: 'neutral',
  });

  const playBaccarat = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setPlaying(true);
    setStatus({ text: 'Dealing cardboard cards...', tone: 'neutral' });

    window.setTimeout(() => {
      const pVal = Math.floor(Math.random() * 10);
      const bVal = Math.floor(Math.random() * 10);
      const isTie = pVal === bVal;
      const bWin = !isTie && bVal > pVal;
      const pWin = !isTie && pVal > bVal;

      const won = (choice === 'player' && pWin) || (choice === 'banker' && bWin) || (choice === 'tie' && isTie);

      if (won) {
        const mult = choice === 'tie' ? 8 : 2;
        const payout = bet * mult;
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin(choice === 'tie' ? 'jackpot' : 'big');
        setStatus({ text: `Player ${pVal} vs Banker ${bVal}. You won +${payout} Caps!`, tone: choice === 'tie' ? 'jackpot' : 'win' });
      } else {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: `Player ${pVal} vs Banker ${bVal}. Lost ${bet} Caps.`, tone: 'loss' });
      }
      setPlaying(false);
    }, 1200);
  };

  return (
    <GameShell
      title="Cardboard Baccarat"
      subtitle="Player, Banker, or Tie on velvet cloth"
      state={state}
      odds={getBaccaratOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={playing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-6 gap-6">
        <div className="grid grid-cols-3 gap-3 w-full max-w-md">
          {(['player', 'banker', 'tie'] as const).map((c) => (
            <button
              key={c}
              type="button"
              disabled={playing}
              onClick={() => {
                soundEngine.playClick();
                setChoice(c);
              }}
              className={`cartoon-btn rounded-2xl py-4 font-display font-bold uppercase text-sm ${
                choice === c ? 'bg-amber-400 text-[#140F1D] border-amber-300' : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
              }`}
            >
              {c} {c === 'tie' ? '(8x)' : '(2x)'}
            </button>
          ))}
        </div>

        {!playing && (
          <button
            type="button"
            onClick={playBaccarat}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold"
          >
            Deal Baccarat ({bet} Caps)
          </button>
        )}
      </div>
    </GameShell>
  );
}
