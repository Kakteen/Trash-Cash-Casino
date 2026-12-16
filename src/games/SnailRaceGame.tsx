import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  SNAIL_RACERS,
  evaluateSnailBet,
  getEffectiveSnailMultipliers,
  getSnailOddsSummary,
  sampleSnailRaceOrder,
} from './lateGamesLogic';

interface RaceState {
  startedAt: number;
  durationMs: number;
  finishOrder: number[];
  selectedSnailId: number;
  betType: 'win' | 'place';
  wager: number;
  bankrollCaps: number;
  luckMultiplier: number;
  commentaryStep: number;
}

export function SnailRaceGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [selectedSnail, setSelectedSnail] = useState(0);
  const [betType, setBetType] = useState<'win' | 'place'>('win');
  const [racing, setRacing] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pick a Midnight Snail & choose WIN (1st) or PLACE (Top 2), then ring the bell!',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const raceRef = useRef<RaceState | null>(null);
  const selectedSnailRef = useRef(selectedSnail);
  selectedSnailRef.current = selectedSnail;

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

      // Wet alley night track
      ctx.fillStyle = '#18112A';
      ctx.fillRect(0, 0, w, h);

      const laneHeight = h / SNAIL_RACERS.length;
      const startX = 48;
      const finishX = w - 46;

      // Checkered finish line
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
        const lead = SNAIL_RACERS.find((s) => s.id === race.finishOrder[1])!;
        setStatus({ text: `${lead.name} slides into the mid-alley lead!`, tone: 'neutral' });
      } else if (race && progressT > 0.72 && race.commentaryStep === 1) {
        race.commentaryStep = 2;
        const winner = SNAIL_RACERS.find((s) => s.id === race.finishOrder[0])!;
        setStatus({
          text: `${winner.name} hits nitro slime down the home stretch!!`,
          tone: 'neutral',
        });
      }

      // Draw lanes & snails
      for (let i = 0; i < SNAIL_RACERS.length; i++) {
        const snail = SNAIL_RACERS[i];
        const cy = i * laneHeight + laneHeight / 2;

        // Lane divider
        if (i > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(0, i * laneHeight);
          ctx.lineTo(w, i * laneHeight);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Compute snail X based on predetermined fair finish rank + dramatic wobble
        let normX = 0;
        if (race) {
          const rank = race.finishOrder.indexOf(snail.id); // 0 = winner, 4 = last
          const rankFinishFraction = 1 - rank * 0.055;
          const wobble = Math.sin(progressT * Math.PI * (2.5 + rank * 0.6) + snail.id) * 0.06 * (1 - progressT);
          normX = Math.max(0, Math.min(rankFinishFraction, Math.pow(progressT, 1.05) * rankFinishFraction + wobble));
        }
        const sx = startX + normX * (finishX - startX);

        // Glowing slime trail
        if (sx > startX + 4) {
          ctx.strokeStyle = `${snail.color}55`;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(startX - 8, cy + 8);
          ctx.lineTo(sx - 10, cy + 8);
          ctx.stroke();
        }

        // Selected lane highlight badge
        if (snail.id === selectedSnailRef.current) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
          ctx.fillRect(0, i * laneHeight + 2, w, laneHeight - 4);
        }

        // Snail body & shell
        ctx.save();
        ctx.translate(sx, cy);
        const bob = race ? Math.sin(now * 0.015 + snail.id) * 1.5 : 0;

        // Slug body
        ctx.beginPath();
        ctx.ellipse(0, 6, 17, 6, 0, 0, Math.PI * 2);
        ctx.fillStyle = snail.color;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();

        // Eye stalks
        ctx.beginPath();
        ctx.moveTo(12, 2);
        ctx.lineTo(16, -6 + bob);
        ctx.moveTo(9, 2);
        ctx.lineTo(11, -7 + bob);
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(16, -7 + bob, 2.5, 0, Math.PI * 2);
        ctx.arc(11, -8 + bob, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Spiral shell
        ctx.beginPath();
        ctx.arc(-4, -1 + bob * 0.4, 10, 0, Math.PI * 2);
        ctx.fillStyle = snail.shellColor;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-4, -1 + bob * 0.4, 4.5, 0, Math.PI * 1.6);
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Lane label
        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`#${i + 1} ${snail.name}`, 8, i * laneHeight + 14);
      }

      if (race && progressT >= 1) {
        const done = race;
        raceRef.current = null;
        setRacing(false);

        const frenzy = casinoStore.getMultiplier();
        const res = evaluateSnailBet({
          snailId: done.selectedSnailId,
          betType: done.betType,
          finishOrder: done.finishOrder,
          wager: done.wager,
          frenzyMultiplier: frenzy,
          bankrollCaps: done.bankrollCaps,
          luckMultiplier: done.luckMultiplier,
        });

        const winnerName = SNAIL_RACERS.find((s) => s.id === done.finishOrder[0])!.name;
        const secondName = SNAIL_RACERS.find((s) => s.id === done.finishOrder[1])!.name;
        casinoStore.completeRound(done.wager, res.payout);

        if (res.won) {
          soundEngine.playWin(res.multiplier >= 5 ? 'jackpot' : 'big');
          casinoStore.setDealerMood(
            res.multiplier >= 5 ? 'jackpot' : 'win',
            `PHOTO FINISH! ${winnerName} wins! +${res.payout} Caps!`,
          );
          setStatus({
            text: `1st: ${winnerName}, 2nd: ${secondName} — YOU WON +${res.payout} Caps (${res.multiplier}x)!`,
            tone: res.multiplier >= 5 ? 'jackpot' : 'win',
          });
        } else {
          soundEngine.playLoss();
          casinoStore.setDealerMood('loss', `${winnerName} took the crown! Better luck next crawl.`);
          setStatus({
            text: `1st: ${winnerName}, 2nd: ${secondName}. Pick another snail & race again!`,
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
        const res = evaluateSnailBet({
          snailId: pending.selectedSnailId,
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
    const finishOrder = sampleSnailRaceOrder(Math.random, preBetCaps, selectedSnail, raceLuck);
    setRacing(true);
    setStatus({ text: 'AND THEY’RE OFF... slowly!', tone: 'neutral' });
    raceRef.current = {
      startedAt: performance.now(),
      durationMs: 7500,
      finishOrder,
      selectedSnailId: selectedSnail,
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
      title="Midnight Snail Race"
      subtitle="Slow, dramatic neon slime sprints with Cap-scaled payouts"
      state={state}
      odds={getSnailOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={racing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <canvas
        ref={canvasRef}
        width={620}
        height={215}
        className="w-full rounded-2xl border-3 border-[#140F1D]"
      />

      {/* Snail Selector Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {SNAIL_RACERS.map((s) => {
          const active = selectedSnail === s.id;
          const eff = getEffectiveSnailMultipliers(s, state.caps, luckMult);
          return (
            <button
              key={s.id}
              type="button"
              disabled={racing}
              onClick={() => {
                soundEngine.playClick();
                setSelectedSnail(s.id);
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
                  style={{ backgroundColor: s.color }}
                />
                <span className="font-bold text-xs truncate">{s.name}</span>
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
          {racing ? 'Racing...' : 'Start Snail Race'}
        </button>
      </div>
    </GameShell>
  );
}
