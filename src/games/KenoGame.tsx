import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  KENO_DRAW_COUNT,
  KENO_MAX_PICKS,
  KENO_PAYTABLES,
  KENO_POOL_SIZE,
  drawKenoNumbers,
  evaluateKenoTicket,
  getKenoOddsSummary,
} from './lateGamesLogic';

export function KenoGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([7, 14, 21, 28, 35]);
  const [drawnNumbers, setDrawnNumbers] = useState<number[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pick 1 to 5 numbers (1–40). 15 Bottle Caps are drawn from the hopper!',
    tone: 'neutral',
  });

  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<{
    wager: number;
    selected: number[];
    drawn: number[];
  } | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        const evalRes = evaluateKenoTicket({
          selectedNumbers: pending.selected,
          drawnNumbers: pending.drawn,
          wager: pending.wager,
          frenzyMultiplier: casinoStore.getMultiplier(),
        });
        casinoStore.completeRound(pending.wager, evalRes.payout);
      }
    };
  }, []);

  const toggleNumber = (n: number) => {
    if (drawing) return;
    soundEngine.playClick();
    if (selectedNumbers.includes(n)) {
      setSelectedNumbers(selectedNumbers.filter((x) => x !== n));
    } else {
      if (selectedNumbers.length >= KENO_MAX_PICKS) {
        setStatus({
          text: `Max ${KENO_MAX_PICKS} numbers per ticket — tap a gold number to swap it out.`,
          tone: 'neutral',
        });
        return;
      }
      setSelectedNumbers([...selectedNumbers, n].sort((a, b) => a - b));
    }
  };

  const quickPick = () => {
    if (drawing) return;
    soundEngine.playClick();
    const pool = Array.from({ length: KENO_POOL_SIZE }, (_, i) => i + 1);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    setSelectedNumbers(pool.slice(0, KENO_MAX_PICKS).sort((a, b) => a - b));
    setDrawnNumbers([]);
  };

  const drawKeno = () => {
    if (drawing) return;
    if (selectedNumbers.length === 0) {
      setStatus({ text: 'Pick at least 1 number before drawing!', tone: 'loss' });
      return;
    }
    const preBetCaps = state.caps;
    const preBetLuck = casinoStore.getLuckMultiplier();
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that ticket!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    const drawn = drawKenoNumbers(selectedNumbers, Math.random, preBetCaps, preBetLuck);
    const activePicks = [...selectedNumbers];
    pendingRef.current = { wager: bet, selected: activePicks, drawn };

    setDrawing(true);
    setDrawnNumbers([]);
    setStatus({
      text: `Hopper rattling out ${KENO_DRAW_COUNT} numbered bottle caps...`,
      tone: 'neutral',
    });

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pendingRef.current = null;
      setDrawnNumbers(drawn);
      setDrawing(false);

      const evalRes = evaluateKenoTicket({
        selectedNumbers: activePicks,
        drawnNumbers: drawn,
        wager: bet,
        frenzyMultiplier: casinoStore.getMultiplier(),
      });
      casinoStore.completeRound(bet, evalRes.payout);

      if (evalRes.payout > 0) {
        const isJackpot = evalRes.multiplier >= 12;
        soundEngine.playWin(isJackpot ? 'jackpot' : evalRes.multiplier >= 2 ? 'big' : 'small');
        casinoStore.setDealerMood(
          isJackpot ? 'jackpot' : 'win',
          `${evalRes.hits.length}/${activePicks.length} Keno hits! +${evalRes.payout} Caps!`,
        );
        setStatus({
          text: `${evalRes.hits.length} hits (${evalRes.hits.join(', ')})! Won +${evalRes.payout.toLocaleString()} Caps (${evalRes.multiplier}x)!`,
          tone: isJackpot ? 'jackpot' : 'win',
        });
      } else {
        soundEngine.playLoss();
        casinoStore.setDealerMood('loss', `${evalRes.hits.length} hits — draw another ticket!`);
        setStatus({
          text: `${evalRes.hits.length} of ${activePicks.length} matched (${KENO_DRAW_COUNT} drawn). Try Quick Pick or draw again!`,
          tone: 'loss',
        });
      }
    }, 850);
  };

  const luckMult = getActiveLuckMultiplier(state, Date.now());
  const paytable = KENO_PAYTABLES[selectedNumbers.length] ?? {};
  const payEntries = Object.entries(paytable);

  return (
    <GameShell
      title="Gutter Keno"
      subtitle={`Pick 1–${KENO_MAX_PICKS} numbers · ${KENO_DRAW_COUNT} of ${KENO_POOL_SIZE} drawn each round`}
      state={state}
      odds={getKenoOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={drawing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center gap-3">
        {/* Live Paytable for Current Pick Count */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="font-bold text-slate-300">
            Playing {selectedNumbers.length}/{KENO_MAX_PICKS} picks:
          </span>
          {payEntries.length === 0 ? (
            <span className="text-slate-400">Select numbers below to see payouts</span>
          ) : (
            payEntries.map(([hits, mult]) => (
              <span
                key={hits}
                className="rounded-lg bg-slate-900 border border-[#140F1D] px-2.5 py-1 font-mono-num font-bold text-amber-300"
              >
                {hits} hit{Number(hits) > 1 ? 's' : ''} = {mult}x
              </span>
            ))
          )}
        </div>

        {/* 1..40 Grid */}
        <div className="grid grid-cols-8 gap-1.5 w-full max-w-md">
          {Array.from({ length: KENO_POOL_SIZE }, (_, i) => i + 1).map((n) => {
            const isSelected = selectedNumbers.includes(n);
            const isDrawn = drawnNumbers.includes(n);
            const isHit = isSelected && isDrawn;

            return (
              <button
                key={n}
                type="button"
                disabled={drawing}
                onClick={() => toggleNumber(n)}
                className={`cartoon-btn min-h-[40px] rounded-xl font-mono-num font-bold text-xs flex items-center justify-center transition-colors ${
                  isHit
                    ? 'bg-emerald-400 text-[#140F1D] ring-2 ring-amber-300'
                    : isSelected
                      ? 'bg-amber-400 text-[#140F1D]'
                      : isDrawn
                        ? 'bg-sky-500/30 text-sky-200 border border-sky-400/50'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={drawing}
            onClick={quickPick}
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 rounded-xl px-4 py-2 min-h-[44px] text-xs font-extrabold"
          >
            Quick Pick 5
          </button>
          <button
            type="button"
            disabled={drawing || selectedNumbers.length === 0}
            onClick={() => {
              soundEngine.playClick();
              setSelectedNumbers([]);
              setDrawnNumbers([]);
            }}
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 rounded-xl px-4 py-2 min-h-[44px] text-xs font-extrabold"
          >
            Clear
          </button>
          <button
            type="button"
            disabled={drawing || selectedNumbers.length === 0}
            onClick={drawKeno}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-7 py-2.5 min-h-[46px] font-display text-lg font-bold"
          >
            {drawing ? 'Drawing 15 Caps...' : `Draw Keno (${bet.toLocaleString()} Caps)`}
          </button>
        </div>
      </div>
    </GameShell>
  );
}
