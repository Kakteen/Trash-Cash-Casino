import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getPusherOddsSummary } from './lateGamesLogic';

export function CoinPusherGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [pushing, setPushing] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Drop a bottle cap onto the vibrating shelf to trigger a cascade!',
    tone: 'neutral',
  });

  const dropCap = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setPushing(true);
    setStatus({ text: 'Shelf sliding forward...', tone: 'neutral' });

    window.setTimeout(() => {
      const cascade = Math.random();
      if (cascade < 0.2) {
        const payout = bet * 5;
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin('jackpot');
        setStatus({ text: `Massive Cap Cascade! You pushed heaps over the ledge! +${payout} Caps!`, tone: 'jackpot' });
      } else if (cascade < 0.65) {
        const payout = bet * 2;
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin('big');
        setStatus({ text: `Solid push! Several caps dropped into your tray! +${payout} Caps!`, tone: 'win' });
      } else {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: 'Shelf slid, but no caps fell over the ledge. Lost ' + bet + ' Caps.', tone: 'loss' });
      }
      setPushing(false);
    }, 1400);
  };

  return (
    <GameShell
      title="Cap Pusher"
      subtitle="Slide caps onto the moving shelf for cascades"
      state={state}
      odds={getPusherOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={pushing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-8 gap-6">
        <div className="cartoon-card rounded-3xl w-72 h-36 bg-slate-900 border-4 border-amber-400 flex flex-col items-center justify-center p-4 shadow-xl relative overflow-hidden">
          <div className="absolute inset-x-0 bottom-3 h-3 bg-amber-400/80 rounded-full animate-pulse" />
          <div className="font-display text-xl font-bold text-amber-300">Vibrating Shelf</div>
          <div className="text-xs text-slate-400 mt-1">Stacks of gleaming bottle caps</div>
        </div>

        {!pushing && (
          <button
            type="button"
            onClick={dropCap}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold"
          >
            Drop Bottle Cap ({bet} Caps)
          </button>
        )}
      </div>
    </GameShell>
  );
}
