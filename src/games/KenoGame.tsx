import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getKenoOddsSummary } from './lateGamesLogic';

export function KenoGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [drawnNumbers, setDrawnNumbers] = useState<number[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Pick up to 5 numbers from 1 to 40 on your cardboard ticket!',
    tone: 'neutral',
  });

  const toggleNumber = (n: number) => {
    if (drawing) return;
    soundEngine.playClick();
    if (selectedNumbers.includes(n)) {
      setSelectedNumbers(selectedNumbers.filter((x) => x !== n));
    } else {
      if (selectedNumbers.length >= 5) {
        setStatus({ text: 'You can pick up to 5 numbers max!', tone: 'loss' });
        return;
      }
      setSelectedNumbers([...selectedNumbers, n]);
    }
  };

  const drawKeno = () => {
    if (selectedNumbers.length === 0) {
      setStatus({ text: 'Pick at least 1 number before drawing!', tone: 'loss' });
      return;
    }
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setDrawing(true);
    setStatus({ text: 'Hopper drawing lucky numbers...', tone: 'neutral' });

    window.setTimeout(() => {
      const all = Array.from({ length: 40 }, (_, i) => i + 1);
      for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = all[i];
        all[i] = all[j];
        all[j] = temp;
      }
      const drawn = all.slice(0, 10);
      setDrawnNumbers(drawn);

      const matches = selectedNumbers.filter((n) => drawn.includes(n)).length;
      if (matches >= 3) {
        const mult = matches === 5 ? 50 : matches === 4 ? 8 : 2;
        const payout = bet * mult;
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin(matches === 5 ? 'jackpot' : 'big');
        setStatus({ text: `${matches} matches! You won +${payout} Caps!`, tone: matches === 5 ? 'jackpot' : 'win' });
      } else {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: `${matches} matches. Need 3+ to win. Lost ${bet} Caps.`, tone: 'loss' });
      }
      setDrawing(false);
    }, 1500);
  };

  return (
    <GameShell
      title="Gutter Keno"
      subtitle="Pick numbers 1–40 on cardboard ticket"
      state={state}
      odds={getKenoOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={drawing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-4 gap-4">
        <div className="grid grid-cols-8 gap-1.5 w-full max-w-md">
          {Array.from({ length: 40 }, (_, i) => i + 1).map((n) => {
            const isSelected = selectedNumbers.includes(n);
            const isDrawn = drawnNumbers.includes(n);
            return (
              <button
                key={n}
                type="button"
                disabled={drawing}
                onClick={() => toggleNumber(n)}
                className={`cartoon-btn h-10 rounded-xl font-mono-num font-bold text-xs flex items-center justify-center ${
                  isSelected
                    ? 'bg-amber-400 text-[#140F1D] border-amber-300 ring-2 ring-amber-300'
                    : isDrawn
                      ? 'bg-emerald-500 text-white border-emerald-400'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>

        {!drawing && (
          <button
            type="button"
            onClick={drawKeno}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold mt-2"
          >
            Draw Keno ({bet} Caps)
          </button>
        )}
      </div>
    </GameShell>
  );
}
