import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getSicBoOddsSummary } from './lateGamesLogic';

export function SicBoGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [choice, setChoice] = useState<'big' | 'small'>('big');
  const [dice, setDice] = useState<[number, number, number]>([3, 4, 2]);
  const [rolling, setRolling] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Bet on Big (sum 11-17) or Small (sum 4-10) in the triple-dice cage!',
    tone: 'neutral',
  });

  const rollSicBo = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setRolling(true);
    setStatus({ text: 'Cage tumbling 3 dice...', tone: 'neutral' });

    window.setTimeout(() => {
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const d3 = Math.floor(Math.random() * 6) + 1;
      const sum = d1 + d2 + d3;
      setDice([d1, d2, d3]);

      const isTriple = d1 === d2 && d2 === d3;
      const isBig = sum >= 11 && sum <= 17 && !isTriple;
      const isSmall = sum >= 4 && sum <= 10 && !isTriple;

      const won = (choice === 'big' && isBig) || (choice === 'small' && isSmall);

      if (won) {
        const payout = bet * 2;
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin('big');
        setStatus({ text: `Rolled ${d1}, ${d2}, ${d3} (sum ${sum}). You won +${payout} Caps!`, tone: 'win' });
      } else {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: `Rolled ${d1}, ${d2}, ${d3} (sum ${sum})${isTriple ? ' [Triple loss]' : ''}. Lost ${bet} Caps.`, tone: 'loss' });
      }
      setRolling(false);
    }, 1300);
  };

  return (
    <GameShell
      title="Three-Dice Sic Bo"
      subtitle="Triple-dice cage with Big & Small bets"
      state={state}
      odds={getSicBoOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={rolling}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-6 gap-6">
        <div className="flex gap-3">
          {dice.map((d, i) => (
            <div key={i} className="cartoon-card w-20 h-20 rounded-2xl bg-slate-900 border-4 border-amber-400 flex items-center justify-center font-display text-3xl font-bold text-amber-300">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
          {(['small', 'big'] as const).map((c) => (
            <button
              key={c}
              type="button"
              disabled={rolling}
              onClick={() => {
                soundEngine.playClick();
                setChoice(c);
              }}
              className={`cartoon-btn rounded-2xl py-3 font-display font-bold uppercase text-sm ${
                choice === c ? 'bg-amber-400 text-[#140F1D] border-amber-300' : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
              }`}
            >
              {c} {c === 'small' ? '(4-10)' : '(11-17)'}
            </button>
          ))}
        </div>

        {!rolling && (
          <button
            type="button"
            onClick={rollSicBo}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold"
          >
            Roll Cage ({bet} Caps)
          </button>
        )}
      </div>
    </GameShell>
  );
}
