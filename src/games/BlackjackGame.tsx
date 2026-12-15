import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { getBlackjackOddsSummary } from './lateGamesLogic';

export function BlackjackGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [playerHand, setPlayerHand] = useState<number[]>([]);
  const [dealerHand, setDealerHand] = useState<number[]>([]);
  const [inRound, setInRound] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'neutral' | 'win' | 'loss' | 'jackpot' }>({
    text: 'Beat Bandit Benny to 21 without busting!',
    tone: 'neutral',
  });

  const sumHand = (hand: number[]) => {
    let total = 0;
    let aces = 0;
    for (const c of hand) {
      if (c === 1) {
        aces += 1;
        total += 11;
      } else {
        total += Math.min(10, c);
      }
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces -= 1;
    }
    return total;
  };

  const dealCard = () => Math.floor(Math.random() * 13) + 1;

  const startHand = () => {
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    const p1 = dealCard();
    const p2 = dealCard();
    const d1 = dealCard();
    const d2 = dealCard();

    setPlayerHand([p1, p2]);
    setDealerHand([d1, d2]);
    setInRound(true);
    setStatus({ text: 'Cards dealt. Hit or Stand?', tone: 'neutral' });

    const pSum = sumHand([p1, p2]);
    if (pSum === 21) {
      const payout = Math.round(bet * 2.5);
      casinoStore.completeRound(bet, payout);
      soundEngine.playWin('jackpot');
      setStatus({ text: `Natural Blackjack! You won +${payout} Caps!`, tone: 'jackpot' });
      setInRound(false);
    }
  };

  const hit = () => {
    if (!inRound) return;
    soundEngine.playClick();
    const nextCard = dealCard();
    const nextHand = [...playerHand, nextCard];
    setPlayerHand(nextHand);
    const pSum = sumHand(nextHand);

    if (pSum > 21) {
      casinoStore.completeRound(bet, 0);
      soundEngine.playLoss();
      setStatus({ text: `Busted with ${pSum}! Benny takes your ${bet} Caps.`, tone: 'loss' });
      setInRound(false);
    } else if (pSum === 21) {
      stand(nextHand);
    }
  };

  const stand = (currentHand = playerHand) => {
    if (!inRound) return;
    soundEngine.playClick();
    let dSum = sumHand(dealerHand);
    let dHand = [...dealerHand];
    while (dSum < 17) {
      dHand.push(dealCard());
      dSum = sumHand(dHand);
    }
    setDealerHand(dHand);

    const pSum = sumHand(currentHand);
    if (dSum > 21 || pSum > dSum) {
      const payout = bet * 2;
      casinoStore.completeRound(bet, payout);
      soundEngine.playWin('big');
      setStatus({ text: `You beat Benny (${pSum} vs ${dSum})! Won +${payout} Caps!`, tone: 'win' });
    } else if (pSum === dSum) {
      casinoStore.completeRound(bet, bet);
      soundEngine.playClick();
      setStatus({ text: `Push! Tie at ${pSum}. Bet returned.`, tone: 'neutral' });
    } else {
      casinoStore.completeRound(bet, 0);
      soundEngine.playLoss();
      setStatus({ text: `Benny wins (${dSum} vs ${pSum}). Lost ${bet} Caps.`, tone: 'loss' });
    }
    setInRound(false);
  };

  const cardName = (c: number) => (c === 1 ? 'A' : c === 11 ? 'J' : c === 12 ? 'Q' : c === 13 ? 'K' : c);

  return (
    <GameShell
      title="Raccoon Blackjack"
      subtitle="Beat Bandit Benny to 21 without busting"
      state={state}
      odds={getBlackjackOddsSummary()}
      bet={bet}
      onChangeBet={setBet}
      betLocked={inRound}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-4 gap-6">
        <div className="flex flex-col gap-4 w-full max-w-md">
          <div className="cartoon-card rounded-2xl p-4 bg-slate-900 border-2 border-slate-700 shadow-lg">
            <div className="text-xs text-slate-400 font-bold mb-2">Bandit Benny's Hand</div>
            <div className="flex gap-2 font-display text-xl font-bold text-amber-300">
              <AnimatePresence>
                {dealerHand.map((c, i) => (
                  <motion.div
                    key={i}
                    initial={{ scale: 0, y: -20, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 350, damping: 22, delay: i * 0.1 }}
                    className="bg-slate-800 px-3.5 py-2.5 rounded-xl border border-slate-700 shadow-md"
                  >
                    {i === 0 && inRound ? '🂠' : cardName(c)}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          <div className="cartoon-card rounded-2xl p-4 bg-slate-900 border-2 border-slate-700 shadow-lg">
            <div className="text-xs text-slate-400 font-bold mb-2">Your Hand ({playerHand.length > 0 ? sumHand(playerHand) : 0})</div>
            <div className="flex gap-2 font-display text-xl font-bold text-emerald-300">
              <AnimatePresence>
                {playerHand.map((c, i) => (
                  <motion.div
                    key={i}
                    initial={{ scale: 0, y: 20, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 350, damping: 22, delay: i * 0.1 }}
                    className="bg-slate-800 px-3.5 py-2.5 rounded-xl border border-slate-700 shadow-md"
                  >
                    {cardName(c)}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {!inRound ? (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            onClick={startHand}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 font-display text-lg font-bold shadow-lg"
          >
            Deal Hand ({bet} Caps)
          </motion.button>
        ) : (
          <div className="flex gap-3">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={hit}
              className="cartoon-btn bg-emerald-500 hover:bg-emerald-400 text-white rounded-2xl px-6 py-3 font-display font-bold shadow-lg"
            >
              Hit
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => stand()}
              className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-6 py-3 font-display font-bold shadow-lg"
            >
              Stand
            </motion.button>
          </div>
        )}
      </div>
    </GameShell>
  );
}
