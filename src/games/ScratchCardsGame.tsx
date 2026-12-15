import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getScratchOddsSummary } from './lateGamesLogic';

export function ScratchCardsGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [panels, setPanels] = useState<string[]>(['?', '?', '?']);
  const [scratched, setScratched] = useState<boolean[]>([false, false, false]);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Buy a card and scratch all 3 panels to find matching prizes!',
    tone: 'neutral',
  });
  const [active, setActive] = useState(false);

  const icons = ['🥫 Tin Can', '🦝 Raccoon', '🪙 Cap Bag'];

  const buyCard = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setActive(true);
    setScratched([false, false, false]);

    const r1 = icons[Math.floor(Math.random() * icons.length)];
    const match = Math.random() < 0.35;
    const r2 = match ? r1 : icons[Math.floor(Math.random() * icons.length)];
    const r3 = match ? r1 : icons[Math.floor(Math.random() * icons.length)];
    setPanels([r1, r2, r3]);
    setStatus({ text: 'Card purchased! Click panels to scratch them off.', tone: 'neutral' });
  };

  const scratchPanel = (idx: number) => {
    if (!active || scratched[idx]) return;
    const nextScratched = [...scratched];
    nextScratched[idx] = true;
    setScratched(nextScratched);
    soundEngine.playClick();

    if (nextScratched.every((s) => s)) {
      const [a, b, c] = panels;
      if (a === b && b === c) {
        const mult = a.includes('Cap Bag') ? 20 : a.includes('Raccoon') ? 10 : 3;
        const payout = bet * mult;
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin(mult >= 20 ? 'jackpot' : 'big');
        setStatus({ text: `Triple ${a}! You won +${payout} Caps!`, tone: mult >= 20 ? 'jackpot' : 'win' });
      } else {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: 'No match on this card. Better luck next time!', tone: 'loss' });
      }
      setActive(false);
    }
  };

  return (
    <GameShell
      title="Alley Scratchers"
      subtitle="Scratch cardboard panels for instant prizes"
      state={state}
      odds={getScratchOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={active}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-6 gap-6">
        <div className="grid grid-cols-3 gap-3">
          {panels.map((icon, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => scratchPanel(idx)}
              className={`cartoon-btn w-24 h-32 rounded-2xl flex flex-col items-center justify-center p-3 text-center font-display font-bold text-sm ${
                scratched[idx] ? 'bg-slate-800 text-amber-300 border-amber-400' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {scratched[idx] ? icon : 'SCRATCH'}
            </button>
          ))}
        </div>

        {!active && (
          <button
            type="button"
            onClick={buyCard}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold"
          >
            Buy Scratch Card ({bet} Caps)
          </button>
        )}
      </div>
    </GameShell>
  );
}
