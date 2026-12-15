import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getRatRaceOddsSummary } from './lateGamesLogic';

export function RatRaceGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [selectedRat, setSelectedRat] = useState(0);
  const [racing, setRacing] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Pick one of 4 sewer rats and start the pipe sprint!',
    tone: 'neutral',
  });

  const rats = [
    { id: 0, name: 'Sewer Speedster', odds: 2.2 },
    { id: 1, name: 'Pipe Plungers', odds: 3.5 },
    { id: 2, name: 'Drain Dodger', odds: 5.0 },
    { id: 3, name: 'Drain Dasher', odds: 7.5 },
  ];

  const startRace = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setRacing(true);
    setStatus({ text: 'Rats scurrying through the storm drain pipes!', tone: 'neutral' });

    window.setTimeout(() => {
      const rand = Math.random();
      let cumulative = 0;
      let winner = 0;
      const weights = [0.4, 0.28, 0.2, 0.12];
      for (let i = 0; i < weights.length; i++) {
        cumulative += weights[i];
        if (rand <= cumulative) {
          winner = i;
          break;
        }
      }

      if (winner === selectedRat) {
        const mult = rats[winner].odds;
        const payout = Math.round(bet * mult);
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin('big');
        setStatus({ text: `${rats[winner].name} wins! Collected +${payout} Caps!`, tone: 'win' });
      } else {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: `${rats[winner].name} won the pipe race. Lost ${bet} Caps.`, tone: 'loss' });
      }
      setRacing(false);
    }, 1800);
  };

  return (
    <GameShell
      title="Sewer Pipe Rat Race"
      subtitle="Tunnel sprint through splashy storm drains"
      state={state}
      odds={getRatRaceOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={racing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-4 gap-4">
        <div className="grid grid-cols-2 gap-3 w-full max-w-md">
          {rats.map((r) => (
            <button
              key={r.id}
              type="button"
              disabled={racing}
              onClick={() => {
                soundEngine.playClick();
                setSelectedRat(r.id);
              }}
              className={`cartoon-btn rounded-2xl p-4 flex flex-col items-center justify-center text-center ${
                selectedRat === r.id ? 'bg-amber-400 text-[#140F1D] border-amber-300' : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
              }`}
            >
              <div className="font-display font-bold text-base">{r.name}</div>
              <div className="text-xs font-mono-num font-semibold mt-1">{r.odds}x Payout</div>
            </button>
          ))}
        </div>

        {!racing && (
          <button
            type="button"
            onClick={startRace}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold mt-2"
          >
            Start Rat Race ({bet} Caps)
          </button>
        )}
      </div>
    </GameShell>
  );
}
