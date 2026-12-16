import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { BottleCapIcon } from '../components/CartoonIcons';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  SCRATCH_WIN_TIERS,
  generateScratchTicket,
  getScratchOddsSummary,
  type ScratchSymbolId,
} from './lateGamesLogic';

function ScratchIcon({ id, className = 'w-9 h-9' }: { id: ScratchSymbolId; className?: string }) {
  if (id === 'bag') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <path
          d="M15 8 L25 8 L23 13 L31 19 L32 33 Q20 36 8 33 L9 19 L17 13 Z"
          fill="#FACC15"
          stroke="#140F1D"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <text x="20" y="27" textAnchor="middle" fontSize="12" fontWeight="900" fill="#140F1D">
          $
        </text>
      </svg>
    );
  }
  if (id === 'raccoon') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <polygon points="8,14 14,5 18,13" fill="#94A3B8" stroke="#140F1D" strokeWidth="2.2" />
        <polygon points="32,14 26,5 22,13" fill="#94A3B8" stroke="#140F1D" strokeWidth="2.2" />
        <ellipse cx="20" cy="22" rx="13" ry="11" fill="#CBD5E1" stroke="#140F1D" strokeWidth="2.5" />
        <rect x="9" y="17" width="22" height="7" rx="3.5" fill="#1E293B" />
        <circle cx="15" cy="20.5" r="2" fill="#FACC15" />
        <circle cx="25" cy="20.5" r="2" fill="#FACC15" />
        <circle cx="20" cy="26" r="2.2" fill="#140F1D" />
      </svg>
    );
  }
  if (id === 'crown') {
    return <BottleCapIcon className={className} />;
  }
  if (id === 'can') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <rect x="11" y="9" width="18" height="24" rx="3" fill="#94A3B8" stroke="#140F1D" strokeWidth="2.5" />
        <ellipse cx="20" cy="9" rx="9" ry="3" fill="#E2E8F0" stroke="#140F1D" strokeWidth="2.2" />
        <line x1="12" y1="16" x2="28" y2="16" stroke="#334155" strokeWidth="2" />
        <line x1="12" y1="22" x2="28" y2="22" stroke="#334155" strokeWidth="2" />
        <line x1="12" y1="28" x2="28" y2="28" stroke="#334155" strokeWidth="2" />
      </svg>
    );
  }
  if (id === 'fish') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <line x1="8" y1="20" x2="28" y2="20" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M27 12 L34 20 L27 28 Z" fill="#CBD5E1" stroke="#140F1D" strokeWidth="2.2" strokeLinejoin="round" />
        <line x1="14" y1="13" x2="14" y2="27" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="20" y1="14" x2="20" y2="26" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
        <polygon points="8,20 3,15 3,25" fill="#94A3B8" stroke="#140F1D" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path
        d="M12 10 L21 10 L21 23 L32 25 L32 32 L10 32 L10 24 Z"
        fill="#78350F"
        stroke="#140F1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect x="10" y="30" width="22" height="3" fill="#451A03" />
    </svg>
  );
}

const SYMBOL_LABEL: Record<ScratchSymbolId, string> = {
  bag: 'Cap Bag',
  raccoon: 'Gold Benny',
  crown: 'Crown Cap',
  can: 'Tin Can',
  fish: 'Fishbone',
  boot: 'Old Boot',
};

export function ScratchCardsGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [panels, setPanels] = useState<ScratchSymbolId[]>([
    'bag',
    'raccoon',
    'crown',
    'can',
    'fish',
    'boot',
  ]);
  const [scratched, setScratched] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [ticketMultiplier, setTicketMultiplier] = useState(0);
  const [matchedLabel, setMatchedLabel] = useState<string | null>(null);
  const [lockedWager, setLockedWager] = useState(0);
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Buy a 6-panel cardboard ticket and match 3 identical symbols!',
    tone: 'neutral',
  });

  const pendingRef = useRef<{ wager: number; multiplier: number } | null>(null);
  pendingRef.current = active ? { wager: lockedWager, multiplier: ticketMultiplier } : null;

  useEffect(() => {
    return () => {
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        const payout = Math.round(
          pending.wager * pending.multiplier * casinoStore.getMultiplier(),
        );
        casinoStore.completeRound(pending.wager, payout);
      }
    };
  }, []);

  const settleTicket = (wager: number, mult: number, winLabel: string | null) => {
    setActive(false);
    const payout = Math.round(wager * mult * casinoStore.getMultiplier());
    casinoStore.completeRound(wager, payout);

    if (mult > 0 && winLabel) {
      soundEngine.playWin(mult >= 20 ? 'jackpot' : mult >= 8 ? 'big' : 'small');
      casinoStore.setDealerMood(
        mult >= 20 ? 'jackpot' : 'win',
        `${winLabel}! +${payout} Caps!`,
      );
      setStatus({
        text: `MATCHED ${winLabel.toUpperCase()}! Won +${payout.toLocaleString()} Caps (${mult}x)!`,
        tone: mult >= 20 ? 'jackpot' : 'win',
      });
    } else {
      soundEngine.playLoss();
      casinoStore.setDealerMood('loss', 'No 3-match on that cardboard — scratch another!');
      setStatus({
        text: 'No 3-of-a-kind on this ticket. Buy another scratcher!',
        tone: 'loss',
      });
    }
  };

  const buyCard = () => {
    if (active) return;
    const preBetCaps = state.caps;
    const preBetLuck = casinoStore.getLuckMultiplier();
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that ticket!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    const ticket = generateScratchTicket(Math.random, preBetCaps, preBetLuck);
    setPanels(ticket.panels);
    setScratched([false, false, false, false, false, false]);
    setTicketMultiplier(ticket.multiplier);
    setMatchedLabel(ticket.matchedTier?.label ?? null);
    setLockedWager(bet);
    setActive(true);
    setStatus({
      text: 'Ticket ready! Scratch each foil square or tap Scratch All.',
      tone: 'neutral',
    });
  };

  const scratchPanel = (idx: number) => {
    if (!active || scratched[idx]) return;
    const nextScratched = scratched.map((v, i) => (i === idx ? true : v));
    setScratched(nextScratched);
    soundEngine.playClick();

    // Check if 3 of winning symbol are now revealed, or all 6 revealed
    const revealedWinCount = ticketMultiplier > 0
      ? panels.filter((p, i) => nextScratched[i] && SCRATCH_WIN_TIERS.some((t) => t.id === p && t.multiplier === ticketMultiplier)).length
      : 0;

    if (revealedWinCount >= 3 || nextScratched.every(Boolean)) {
      setScratched([true, true, true, true, true, true]);
      settleTicket(lockedWager, ticketMultiplier, matchedLabel);
    }
  };

  const scratchAll = () => {
    if (!active) return;
    setScratched([true, true, true, true, true, true]);
    settleTicket(lockedWager, ticketMultiplier, matchedLabel);
  };

  const luckMult = getActiveLuckMultiplier(state, Date.now());

  return (
    <GameShell
      title="Alley Scratchers"
      subtitle="6-panel cardboard ticket · Match 3 identical prizes to win"
      state={state}
      odds={getScratchOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={active}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center justify-center py-2 gap-4">
        {/* Prize Legend */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full max-w-lg">
          {SCRATCH_WIN_TIERS.map((tier) => (
            <div
              key={tier.id}
              className="rounded-xl bg-slate-900/90 border border-[#140F1D] px-2 py-1.5 flex items-center gap-2"
            >
              <ScratchIcon id={tier.id} className="w-6 h-6 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-200 truncate">
                  {SYMBOL_LABEL[tier.id]}
                </div>
                <div className="font-mono-num text-xs font-extrabold text-amber-300">
                  3× = {tier.multiplier}x
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 6 Foil Panels */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-[390px]">
          {panels.map((sym, idx) => {
            const isRevealed = scratched[idx];
            const isWinningCell =
              !active &&
              ticketMultiplier > 0 &&
              isRevealed &&
              SCRATCH_WIN_TIERS.some((t) => t.id === sym && t.multiplier === ticketMultiplier);

            return (
              <button
                key={idx}
                type="button"
                disabled={!active || isRevealed}
                onClick={() => scratchPanel(idx)}
                aria-label={`Scratch panel ${idx + 1}`}
                className={`cartoon-btn aspect-[4/3.6] rounded-2xl flex flex-col items-center justify-center p-2 transition-colors ${
                  isWinningCell
                    ? 'bg-emerald-500/25 ring-3 ring-amber-400 text-amber-200'
                    : isRevealed
                      ? 'bg-slate-800/95 text-slate-200'
                      : active
                        ? 'bg-amber-400/20 hover:bg-amber-400/35 text-amber-200'
                        : 'bg-slate-800/70 text-slate-400'
                }`}
              >
                <AnimatePresence mode="wait">
                  {isRevealed ? (
                    <motion.div
                      key="rev"
                      initial={{ scale: 0.4, rotate: -14, opacity: 0 }}
                      animate={{ scale: 1, rotate: 0, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                      className="flex flex-col items-center gap-1"
                    >
                      <ScratchIcon id={sym} className="w-9 h-9" />
                      <span className="text-[11px] font-bold leading-none">
                        {SYMBOL_LABEL[sym]}
                      </span>
                    </motion.div>
                  ) : (
                    <span className="font-display text-sm font-bold tracking-wide">
                      {active ? 'SCRATCH' : '?'}
                    </span>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          {!active ? (
            <button
              type="button"
              onClick={buyCard}
              className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
            >
              Buy Scratch Card ({bet.toLocaleString()} Caps)
            </button>
          ) : (
            <button
              type="button"
              onClick={scratchAll}
              className="cartoon-btn bg-emerald-400 hover:bg-emerald-300 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
            >
              Scratch All Panels
            </button>
          )}
        </div>
      </div>
    </GameShell>
  );
}
