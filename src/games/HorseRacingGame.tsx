import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getDerbyOddsSummary } from './lateGamesLogic';

export function HorseRacingGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [selectedHorse, setSelectedHorse] = useState(0);
  const [racing, setRacing] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Select one of 6 alley steeds and start the Derby race!',
    tone: 'neutral',
  });

  const horses = [
    { id: 0, name: 'Rusty Speed', odds: 2.8 },
    { id: 1, name: 'Trash Trotter', odds: 3.5 },
    { id: 2, name: 'Cardboard Comet', odds: 4.5 },
    { id: 3, name: 'Alley Dash', odds: 6.0 },
    { id: 4, name: 'Gutter Galloper', odds: 10.0 },
    { id: 5, name: 'Benny’s Hope', odds: 18.0 },
  ];

  const startRace = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setRacing(true);
    setStatus({ text: 'Horses are sprinting down the cobblestone track!', tone: 'neutral' });

    window.setTimeout(() => {
      const rand = Math.random();
      let cumulative = 0;
      let winner = 0;
      const weights = [0.3, 0.22, 0.18, 0.12, 0.1, 0.08];
      for (let i = 0; i < weights.length; i++) {
        cumulative += weights[i];
        if (rand <= cumulative) {
          winner = i;
          break;
        }
      }

      if (winner === selectedHorse) {
        const mult = horses[winner].odds;
        const payout = Math.round(bet * mult);
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin(mult >= 10 ? 'jackpot' : 'big');
        setStatus({ text: `${horses[winner].name} wins! You collected +${payout} Caps!`, tone: mult >= 10 ? 'jackpot' : 'win' });
      } else {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: `${horses[winner].name} crossed first. Better luck next Derby!`, tone: 'loss' });
      }
      setRacing(false);
    }, 2000);
  };

  return (
    <GameShell
      title="Back-Alley Derby"
      subtitle="6 horses sprint in the cobblestone alley"
      state={state}
      odds={getDerbyOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={racing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-4 gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full max-w-lg">
          {horses.map((h) => (
            <button
              key={h.id}
              type="button"
              disabled={racing}
              onClick={() => {
                soundEngine.playClick();
                setSelectedHorse(h.id);
              }}
              className={`cartoon-btn rounded-2xl p-3 flex flex-col items-center justify-center text-center ${
                selectedHorse === h.id ? 'bg-amber-400 text-[#140F1D] border-amber-300' : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
              }`}
            >
              <div className="font-display font-bold text-sm">{h.name}</div>
              <div className="text-xs font-mono-num font-semibold mt-1">{h.odds}x Payout</div>
            </button>
          ))}
        </div>

        {!racing && (
          <button
            type="button"
            onClick={startRace}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold mt-2"
          >
            Start Derby ({bet} Caps)
          </button>
        )}
      </div>
    </GameShell>
  );
}
