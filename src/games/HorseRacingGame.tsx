import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  DERBY_HORSES,
  evaluateDerbyBet,
  getDerbyOddsSummary,
  getEffectiveDerbyMultipliers,
  sampleDerbyRaceOrder,
} from './lateGamesLogic';

interface DerbyRaceState {
  startedAt: number;
  durationMs: number;
  finishOrder: number[];
  selectedHorseId: number;
  betType: 'win' | 'place';
  wager: number;
  bankrollCaps: number;
  luckMultiplier: number;
  commentaryStep: number;
}

export function HorseRacingGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [selectedHorse, setSelectedHorse] = useState(0);
  const [betType, setBetType] = useState<'win' | 'place'>('win');
  const [racing, setRacing] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pick 1 of 6 alley steeds & choose WIN (1st) or PLACE (Top 2)!',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const raceRef = useRef<DerbyRaceState | null>(null);
  const selectedHorseRef = useRef(selectedHorse);
  selectedHorseRef.current = selectedHorse;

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

      // Dirt & cobblestone alley track
      ctx.fillStyle = '#1E152B';
      ctx.fillRect(0, 0, w, h);

      const laneH = h / DERBY_HORSES.length;
      const startX = 48;
      const finishX = w - 44;

      // Checkered finish line
      for (let y = 0; y < h; y += 12) {
        ctx.fillStyle = (y / 12) % 2 === 0 ? '#F8FAFC' : '#140F1D';
        ctx.fillRect(finishX, y, 8, 12);
        ctx.fillStyle = (y / 12) % 2 === 0 ? '#140F1D' : '#F8FAFC';
        ctx.fillRect(finishX + 8, y, 8, 12);
      }

      const race = raceRef.current;
      const progressT = race ? Math.min(1, (now - race.startedAt) / race.durationMs) : 0;

      if (race && progressT > 0.36 && race.commentaryStep === 0) {
        race.commentaryStep = 1;
        const contender = DERBY_HORSES.find((d) => d.id === race.finishOrder[1])!;
        setStatus({
          text: `${contender.name} surges past the dumpsters at the half!`,
          tone: 'neutral',
        });
      } else if (race && progressT > 0.72 && race.commentaryStep === 1) {
        race.commentaryStep = 2;
        const leader = DERBY_HORSES.find((d) => d.id === race.finishOrder[0])!;
        setStatus({
          text: `${leader.name} kicks up sparks down the cobblestone stretch!`,
          tone: 'neutral',
        });
      }

      for (let i = 0; i < DERBY_HORSES.length; i++) {
        const horse = DERBY_HORSES[i];
        const cy = i * laneH + laneH / 2;

        if (i > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.moveTo(0, i * laneH);
          ctx.lineTo(w, i * laneH);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (horse.id === selectedHorseRef.current) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
          ctx.fillRect(0, i * laneH + 2, w, laneH - 4);
        }

        let normX = 0;
        if (race) {
          const rank = race.finishOrder.indexOf(horse.id);
          const rankFinishFraction = 1 - rank * 0.05;
          const surge =
            Math.sin(progressT * Math.PI * (2.2 + rank * 0.5) + horse.id * 1.4) *
            0.055 *
            (1 - progressT);
          normX = Math.max(
            0,
            Math.min(rankFinishFraction, Math.pow(progressT, 1.06) * rankFinishFraction + surge),
          );
        }

        const hx = startX + normX * (finishX - startX);
        const gallop = race ? Math.sin(now * 0.025 + horse.id * 2) * 2.2 : 0;

        // Dust puff behind galloping steed
        if (race && progressT > 0.05 && progressT < 0.96) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
          ctx.beginPath();
          ctx.arc(hx - 20, cy + 7, 4, 0, Math.PI * 2);
          ctx.arc(hx - 27, cy + 5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stylized steed silhouette + saddle number
        ctx.save();
        ctx.translate(hx, cy + gallop * 0.5);

        // Horse body
        ctx.beginPath();
        ctx.ellipse(0, 2, 14, 7.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = horse.color;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();

        // Neck & Head
        ctx.beginPath();
        ctx.moveTo(8, -1);
        ctx.lineTo(15, -10);
        ctx.lineTo(20, -7);
        ctx.lineTo(18, -3);
        ctx.lineTo(12, 3);
        ctx.closePath();
        ctx.fillStyle = horse.color;
        ctx.fill();
        ctx.stroke();

        // Jockey silks saddle
        ctx.fillStyle = '#140F1D';
        ctx.fillRect(-5, -6, 9, 6);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), -0.5, -2.5);
        ctx.restore();

        // Lane label
        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${i + 1} ${horse.name}`, 8, cy);
      }

      if (race && progressT >= 1) {
        const done = race;
        raceRef.current = null;
        setRacing(false);

        const res = evaluateDerbyBet({
          horseId: done.selectedHorseId,
          betType: done.betType,
          finishOrder: done.finishOrder,
          wager: done.wager,
          frenzyMultiplier: casinoStore.getMultiplier(),
          bankrollCaps: done.bankrollCaps,
          luckMultiplier: done.luckMultiplier,
        });

        const first = DERBY_HORSES.find((d) => d.id === done.finishOrder[0])!.name;
        const second = DERBY_HORSES.find((d) => d.id === done.finishOrder[1])!.name;
        casinoStore.completeRound(done.wager, res.payout);

        if (res.won) {
          soundEngine.playWin(res.multiplier >= 6 ? 'jackpot' : 'big');
          casinoStore.setDealerMood(
            res.multiplier >= 6 ? 'jackpot' : 'win',
            `PHOTO FINISH! ${first} takes 1st! +${res.payout} Caps!`,
          );
          setStatus({
            text: `1st: ${first}, 2nd: ${second} — WON +${res.payout.toLocaleString()} Caps (${res.multiplier}x)!`,
            tone: res.multiplier >= 6 ? 'jackpot' : 'win',
          });
        } else {
          soundEngine.playLoss();
          casinoStore.setDealerMood('loss', `${first} nosed ahead — pick another steed!`);
          setStatus({
            text: `1st: ${first}, 2nd: ${second}. Pick your next Derby steed!`,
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
        const res = evaluateDerbyBet({
          horseId: pending.selectedHorseId,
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
    const finishOrder = sampleDerbyRaceOrder(Math.random, preBetCaps, selectedHorse, raceLuck);
    setRacing(true);
    setStatus({ text: 'AND THEY’RE OFF down the cobblestone back alley!', tone: 'neutral' });
    raceRef.current = {
      startedAt: performance.now(),
      durationMs: 5600,
      finishOrder,
      selectedHorseId: selectedHorse,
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
      title="Back-Alley Derby"
      subtitle="6 alley steeds sprint the cobbles · Win (1st) or Place (Top 2)"
      state={state}
      odds={getDerbyOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={racing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <canvas
        ref={canvasRef}
        width={620}
        height={228}
        className="w-full rounded-2xl border-3 border-[#140F1D]"
      />

      {/* 6 Steed Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {DERBY_HORSES.map((horse) => {
          const active = selectedHorse === horse.id;
          const eff = getEffectiveDerbyMultipliers(horse, state.caps, luckMult);
          return (
            <button
              key={horse.id}
              type="button"
              disabled={racing}
              onClick={() => {
                soundEngine.playClick();
                setSelectedHorse(horse.id);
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
                  style={{ backgroundColor: horse.color }}
                />
                <span className="font-bold text-xs truncate">
                  #{horse.id + 1} {horse.name}
                </span>
              </div>
              <div className="font-mono-num text-[11px] font-bold mt-1">
                Win {eff.winMultiplier}x · Place {eff.placeMultiplier}x
              </div>
            </button>
          );
        })}
      </div>

      {/* Win/Place + Start */}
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
          {racing ? 'Racing...' : 'Start Derby Race'}
        </button>
      </div>
    </GameShell>
  );
}
