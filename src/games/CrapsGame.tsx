import { useState } from 'react';
import { motion } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getCrapsOddsSummary } from './lateGamesLogic';

export function CrapsGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [dice, setDice] = useState<[number, number]>([3, 4]);
  const [rolling, setRolling] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Place your Pass Line bet and roll the alley dice against the wall!',
    tone: 'neutral',
  });

  const rollDice = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    setRolling(true);
    setStatus({ text: 'Rolling dice...', tone: 'neutral' });

    window.setTimeout(() => {
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const sum = d1 + d2;
      setDice([d1, d2]);

      if (sum === 7 || sum === 11) {
        const payout = bet * 2;
        casinoStore.completeRound(bet, payout);
        soundEngine.playWin('big');
        setStatus({ text: `Rolled ${sum}! Natural win! +${payout} Caps!`, tone: 'win' });
      } else if (sum === 2 || sum === 3 || sum === 12) {
        casinoStore.completeRound(bet, 0);
        soundEngine.playLoss();
        setStatus({ text: `Rolled ${sum}! Craps out! Lost ${bet} Caps.`, tone: 'loss' });
      } else {
        const won = Math.random() < 0.55;
        if (won) {
          const payout = Math.round(bet * 2.2);
          casinoStore.completeRound(bet, payout);
          soundEngine.playWin('big');
          setStatus({ text: `Rolled ${sum}! Point hit! Won +${payout} Caps!`, tone: 'win' });
        } else {
          casinoStore.completeRound(bet, 0);
          soundEngine.playLoss();
          setStatus({ text: `Rolled ${sum}! Sevened out before point. Lost ${bet} Caps.`, tone: 'loss' });
        }
      }
      setRolling(false);
    }, 1200);
  };

  return (
    <GameShell
      title="Alley Craps"
      subtitle="Pass line dice roll against the brick wall"
      state={state}
      odds={getCrapsOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={rolling}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-6 gap-6">
        <div className="flex gap-4">
          <motion.div
            animate={rolling ? { rotate: [0, 360, 720], scale: [1, 1.15, 1] } : { rotate: 0, scale: 1 }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
            className="cartoon-card w-24 h-24 rounded-2xl bg-slate-900 border-4 border-amber-400 flex items-center justify-center font-display text-4xl font-bold text-amber-300 shadow-xl"
          >
            {dice[0]}
          </motion.div>
          <motion.div
            animate={rolling ? { rotate: [0, -360, -720], scale: [1, 1.15, 1] } : { rotate: 0, scale: 1 }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
            className="cartoon-card w-24 h-24 rounded-2xl bg-slate-900 border-4 border-amber-400 flex items-center justify-center font-display text-4xl font-bold text-amber-300 shadow-xl"
          >
            {dice[1]}
          </motion.div>
        </div>

        {!rolling && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            onClick={rollDice}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold shadow-lg"
          >
            Roll Dice ({bet} Caps)
          </motion.button>
        )}
      </div>
    </GameShell>
  );
}
