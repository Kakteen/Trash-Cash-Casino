import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  RAT_RACERS,
  evaluateRatRaceBet,
  getEffectiveRatMultipliers,
  getRatRaceOddsSummary,
  sampleRatRaceOrder,
} from './lateGamesLogic';

interface RatRaceState {
  startedAt: number;
  durationMs: number;
  finishOrder: number[];
  selectedRatId: number;
  betType: 'win' | 'place';
  wager: number;
  bankrollCaps: number;
  luckMultiplier: number;
  commentaryStep: number;
}

export function RatRaceGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [selectedRat, setSelectedRat] = useState(0);
  const [betType, setBetType] = useState<'win' | 'place'>('win');
  const [racing, setRacing] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pick a sewer rat & choose WIN (1st) or PLACE (Top 2), then open the grate!',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const raceRef = useRef<RatRaceState | null>(null);
  const selectedRatRef = useRef(selectedRat);
  selectedRatRef.current = selectedRat;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Storm drain concrete & shallow water lanes
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);

      const laneH = h / RAT_RACERS.length;
      const startX = 48;
      const finishX = w - 44;

      // Finish grate bars
      for (let y = 0; y < h; y += 12) {
        ctx.fillStyle = (y / 12) % 2 === 0 ? '#F8FAFC' : '#140F1D';
        ctx.fillRect(finishX, y, 8, 12);
        ctx.fillStyle = (y / 12) % 2 === 0 ? '#140F1D' : '#F8FAFC';
        ctx.fillRect(finishX + 8, y, 8, 12);
      }

      const race = raceRef.current;
      const progressT = race ? Math.min(1, (now - race.startedAt) / race.durationMs) : 0;

      if (race && progressT > 0.35 && race.commentaryStep === 0) {
        race.commentaryStep = 1;
        const contender = RAT_RACERS.find((r) => r.id === race.finishOrder[1])!;
        setStatus({
          text: `${contender.name} splashes past the rusty pipe joint!`,
          tone: 'neutral',
        });
      } else if (race && progressT > 0.72 && race.commentaryStep === 1) {
        race.commentaryStep = 2;
        const leader = RAT_RACERS.find((r) => r.id === race.finishOrder[0])!;
        setStatus({
          text: `${leader.name} dives for the finish grate!!`,
          tone: 'neutral',
        });
      }

      for (let i = 0; i < RAT_RACERS.length; i++) {
        const rat = RAT_RACERS[i];
        const cy = i * laneH + laneH / 2;

        // Water channel background
        ctx.fillStyle = i % 2 === 0 ? '#162238' : '#121D30';
        ctx.fillRect(0, i * laneH + 2, finishX - 2, laneH - 4);

        if (rat.id === selectedRatRef.current) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
          ctx.fillRect(0, i * laneH + 2, w, laneH - 4);
        }

        let normX = 0;
        if (race) {
          const rank = race.finishOrder.indexOf(rat.id);
          const rankFinishFraction = 1 - rank * 0.06;
          const scurry =
            Math.sin(progressT * Math.PI * (3 + rank * 0.6) + rat.id) * 0.055 * (1 - progressT);
          normX = Math.max(
            0,
            Math.min(rankFinishFraction, Math.pow(progressT, 1.04) * rankFinishFraction + scurry),
          );
        }
        const rx = startX + normX * (finishX - startX);
        const bob = race ? Math.sin(now * 0.03 + rat.id * 1.7) * 1.8 : 0;

        // Wake ripple
        if (rx > startX + 6) {
          ctx.strokeStyle = `${rat.color}66`;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(Math.max(startX, rx - 34), cy + 5);
          ctx.lineTo(rx - 14, cy + 5);
          ctx.stroke();
        }

        // Sewer rat silhouette
        ctx.save();
        ctx.translate(rx, cy + bob * 0.4);

        // Pink tail
        ctx.strokeStyle = '#F9A8D4';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, 3);
        ctx.quadraticCurveTo(-24, -4 + bob, -30, 3);
        ctx.stroke();

        // Body
        ctx.beginPath();
        ctx.ellipse(0, 2, 15, 8, 0, 0, Math.PI * 2);
        ctx.fillStyle = rat.color;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();

        // Round ear + nose
        ctx.beginPath();
        ctx.arc(6, -6, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#F9A8D4';
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(15, 1, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#F43F5E';
        ctx.fill();
        ctx.restore();

        // Lane label
        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`#${i + 1} ${rat.name}`, 8, i * laneH + 6);
      }

      if (race && progressT >= 1) {
        const done = race;
        raceRef.current = null;
        setRacing(false);

        const res = evaluateRatRaceBet({
          ratId: done.selectedRatId,
          betType: done.betType,
          finishOrder: done.finishOrder,
          wager: done.wager,
          frenzyMultiplier: casinoStore.getMultiplier(),
          bankrollCaps: done.bankrollCaps,
          luckMultiplier: done.luckMultiplier,
        });

        const first = RAT_RACERS.find((r) => r.id === done.finishOrder[0])!.name;
        const second = RAT_RACERS.find((r) => r.id === done.finishOrder[1])!.name;
        casinoStore.completeRound(done.wager, res.payout);

        if (res.won) {
          soundEngine.playWin(res.multiplier >= 4 ? 'jackpot' : 'big');
          casinoStore.setDealerMood(
            res.multiplier >= 4 ? 'jackpot' : 'win',
            `${first} tore through the pipe! +${res.payout} Caps!`,
          );
          setStatus({
            text: `1st: ${first}, 2nd: ${second} — WON +${res.payout.toLocaleString()} Caps (${res.multiplier}x)!`,
            tone: res.multiplier >= 4 ? 'jackpot' : 'win',
          });
        } else {
          soundEngine.playLoss();
          casinoStore.setDealerMood('loss', `${first} beat your rat to the grate!`);
          setStatus({
            text: `1st: ${first}, 2nd: ${second}. Pick a rat & race again!`,
            tone: 'loss',
          });
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      const pending = raceRef.current;
      if (pending) {
        raceRef.current = null;
        const res = evaluateRatRaceBet({
          ratId: pending.selectedRatId,
          betType: pending.betType,
          finishOrder: pending.finishOrder,
          wager: pending.wager,
          frenzyMultiplier: casinoStore.getMultiplier(),
          bankrollCaps: pending.bankrollCaps,
          luckMultiplier: pending.luckMultiplier,
        });
        casinoStore.completeRound(pending.wager, res.payout);
      }
    };
  }, []);

  const startRace = () => {
    if (racing) return;
    const preBetCaps = state.caps;
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }
    soundEngine.playRaceBell();
    const raceLuck = casinoStore.getLuckMultiplier();
    const finishOrder = sampleRatRaceOrder(Math.random, preBetCaps, selectedRat, raceLuck);
    setRacing(true);
    setStatus({ text: 'GRATE OPEN! Rats are splashing down the storm pipes!', tone: 'neutral' });
    raceRef.current = {
      startedAt: performance.now(),
      durationMs: 4600,
      finishOrder,
      selectedRatId: selectedRat,
      betType,
      wager: bet,
      bankrollCaps: preBetCaps,
      luckMultiplier: raceLuck,
      commentaryStep: 0,
    };
  };

  const luckMult = getActiveLuckMultiplier(state, Date.now());

  return (
    <GameShell
      title="Sewer Pipe Rat Race"
      subtitle="4 speedy sewer rats · Win (1st) or Place (Top 2)"
      state={state}
      odds={getRatRaceOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={racing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <canvas
        ref={canvasRef}
        width={620}
        height={196}
        className="w-full rounded-2xl border-3 border-[#140F1D]"
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {RAT_RACERS.map((rat) => {
          const active = selectedRat === rat.id;
          const eff = getEffectiveRatMultipliers(rat, state.caps, luckMult);
          return (
            <button
              key={rat.id}
              type="button"
              disabled={racing}
              onClick={() => {
                soundEngine.playClick();
                setSelectedRat(rat.id);
              }}
              className={`cartoon-btn rounded-xl p-2 text-left transition-colors ${
                active
                  ? 'bg-amber-400 text-[#140F1D]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 disabled:opacity-60'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-full border border-[#140F1D] shrink-0"
                  style={{ backgroundColor: rat.color }}
                />
                <span className="font-bold text-xs truncate">{rat.name}</span>
              </div>
              <div className="font-mono-num text-[11px] font-bold mt-1">
                Win {eff.winMultiplier}x · Place {eff.placeMultiplier}x
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(['win', 'place'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              disabled={racing}
              onClick={() => {
                soundEngine.playClick();
                setBetType(mode);
              }}
              className={`cartoon-btn rounded-xl px-4 py-2 min-h-[40px] text-xs font-extrabold uppercase ${
                betType === mode
                  ? 'bg-emerald-400 text-[#140F1D]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50'
              }`}
            >
              {mode === 'win' ? 'Win (1st)' : 'Place (Top 2)'}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={racing}
          onClick={startRace}
          className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-7 py-2.5 min-h-[44px] font-display text-lg font-bold"
        >
          {racing ? 'Racing...' : 'Start Rat Race'}
        </button>
      </div>
    </GameShell>
  );
}
