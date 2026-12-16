import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  ROULETTE_BETS,
  ROULETTE_WHEEL_ORDER,
  evaluateRouletteBet,
  getRouletteColor,
  getRouletteOddsSummary,
  spinRouletteWheel,
  type RouletteBetKey,
} from './lateGamesLogic';

interface HubcapSpin {
  startedAt: number;
  duration: number;
  startWheelAngle: number;
  targetWheelAngle: number;
  startBallAngle: number;
  targetBallAngle: number;
  pocketIndex: number;
  resultNumber: number;
  betKey: RouletteBetKey;
  wager: number;
  lastTickStep: number;
}

export function RouletteGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [selectedBet, setSelectedBet] = useState<RouletteBetKey>('red');
  const [spinning, setSpinning] = useState(false);
  const [lastResult, setLastResult] = useState<number | null>(null);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Pick a spot on the hubcap board and spin the silver ball!',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelAngleRef = useRef(0);
  const ballAngleRef = useRef(-Math.PI / 2);
  const ballRadiusRatioRef = useRef(0.84);
  const spinRef = useRef<HubcapSpin | null>(null);
  const lastResultRef = useRef<number | null>(lastResult);
  lastResultRef.current = lastResult;
  const spinningRef = useRef(spinning);
  spinningRef.current = spinning;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const render = (now: number) => {
      const anim = spinRef.current;
      if (anim) {
        const t = Math.min(1, (now - anim.startedAt) / anim.duration);
        const eased = 1 - Math.pow(1 - t, 3.2);
        wheelAngleRef.current =
          anim.startWheelAngle + (anim.targetWheelAngle - anim.startWheelAngle) * eased;
        ballAngleRef.current =
          anim.startBallAngle + (anim.targetBallAngle - anim.startBallAngle) * eased;
        ballRadiusRatioRef.current = t < 0.55 ? 0.86 : 0.86 - ((t - 0.55) / 0.45) * 0.21;

        const tickStep = Math.floor(Math.abs(ballAngleRef.current) / 0.45);
        if (tickStep !== anim.lastTickStep) {
          anim.lastTickStep = tickStep;
          soundEngine.playReelTick(tickStep % 4);
        }

        if (t >= 1) {
          const done = anim;
          spinRef.current = null;
          setSpinning(false);
          setLastResult(done.resultNumber);

          const frenzy = casinoStore.getMultiplier();
          const evalRes = evaluateRouletteBet(done.betKey, done.resultNumber, done.wager, frenzy);
          casinoStore.completeRound(done.wager, evalRes.payout);
          const colorLabel = getRouletteColor(done.resultNumber).toUpperCase();

          if (evalRes.won) {
            soundEngine.playWin(evalRes.multiplier >= 36 ? 'jackpot' : 'big');
            casinoStore.setDealerMood(
              evalRes.multiplier >= 36 ? 'jackpot' : 'win',
              `${done.resultNumber} ${colorLabel}! Hubcap pays +${evalRes.payout} Caps!`,
            );
            setStatus({
              text: `LANDED ${done.resultNumber} (${colorLabel})! Won +${evalRes.payout} Bottle Caps (${evalRes.multiplier}x)!`,
              tone: evalRes.multiplier >= 36 ? 'jackpot' : 'win',
            });
          } else {
            soundEngine.playLoss();
            casinoStore.setDealerMood('loss', `Landed ${done.resultNumber} ${colorLabel} — spin again!`);
            setStatus({
              text: `Landed ${done.resultNumber} (${colorLabel}). Pick your next bet!`,
              tone: 'loss',
            });
          }
        }
      }

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.45;

      ctx.clearRect(0, 0, w, h);

      // Chrome outer hubcap rim
      ctx.beginPath();
      ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();

      // 37 pockets
      const slice = (Math.PI * 2) / ROULETTE_WHEEL_ORDER.length;
      for (let i = 0; i < ROULETTE_WHEEL_ORDER.length; i++) {
        const num = ROULETTE_WHEEL_ORDER[i];
        const col = getRouletteColor(num);
        const a0 = wheelAngleRef.current + i * slice - slice / 2;
        const a1 = a0 + slice;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, a0, a1);
        ctx.closePath();
        ctx.fillStyle = col === 'green' ? '#10B981' : col === 'red' ? '#EF4444' : '#1E293B';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();

        // Number near rim
        const mid = (a0 + a1) / 2;
        ctx.save();
        ctx.translate(cx + Math.cos(mid) * (r * 0.82), cy + Math.sin(mid) * (r * 0.82));
        ctx.rotate(mid + Math.PI / 2);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(num), 0, 0);
        ctx.restore();
      }

      // Chrome spinner center hub
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.44, 0, Math.PI * 2);
      ctx.fillStyle = '#94A3B8';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.stroke();

      // Result readout inside center hub
      if (lastResultRef.current !== null && !spinningRef.current) {
        ctx.fillStyle = '#140F1D';
        ctx.font = 'bold 16px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(lastResultRef.current), cx, cy);
      }

      // Silver ball
      const bx = cx + Math.cos(ballAngleRef.current) * (r * ballRadiusRatioRef.current);
      const by = cy + Math.sin(ballAngleRef.current) * (r * ballRadiusRatioRef.current);
      ctx.beginPath();
      ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      const pending = spinRef.current;
      if (pending) {
        spinRef.current = null;
        const evalRes = evaluateRouletteBet(
          pending.betKey,
          pending.resultNumber,
          pending.wager,
          casinoStore.getMultiplier(),
        );
        casinoStore.completeRound(pending.wager, evalRes.payout);
      }
    };
  }, []);

  const handleSpin = () => {
    if (spinning) return;
    const preBetCaps = state.caps;
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }
    soundEngine.playClick();
    const res = spinRouletteWheel(
      Math.random,
      preBetCaps,
      selectedBet,
      casinoStore.getLuckMultiplier(),
    );
    const slice = (Math.PI * 2) / ROULETTE_WHEEL_ORDER.length;

    const targetWheel = wheelAngleRef.current + Math.PI * 6;
    const pocketWorldAngle = targetWheel + res.pocketIndex * slice;
    // Spin ball opposite direction and land cleanly inside chosen pocket
    const turnsBack = Math.ceil((ballAngleRef.current - pocketWorldAngle) / (Math.PI * 2)) + 7;
    const targetBall = pocketWorldAngle - turnsBack * Math.PI * 2;

    setSpinning(true);
    setStatus({ text: 'Hubcap spinning... round and round it goes!', tone: 'neutral' });
    spinRef.current = {
      startedAt: performance.now(),
      duration: 4800,
      startWheelAngle: wheelAngleRef.current,
      targetWheelAngle: targetWheel,
      startBallAngle: ballAngleRef.current,
      targetBallAngle: targetBall,
      pocketIndex: res.pocketIndex,
      resultNumber: res.number,
      betKey: selectedBet,
      wager: bet,
      lastTickStep: -1,
    };
  };

  return (
    <GameShell
      title="Hubcap Roulette"
      subtitle="37-pocket hubcap wheel · Odds scale with your Cap stash"
      state={state}
      odds={getRouletteOddsSummary(state.caps, getActiveLuckMultiplier(state, Date.now()))}
      bet={bet}
      onChangeBet={setBet}
      betLocked={spinning}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        {/* Wheel */}
        <div className="flex flex-col items-center gap-2">
          <canvas
            ref={canvasRef}
            width={280}
            height={280}
            className="w-full max-w-[260px] h-auto"
          />
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-8 py-2.5 min-h-[46px] font-display text-xl font-bold"
          >
            {spinning ? 'Spinning...' : 'Spin Hubcap'}
          </button>
        </div>

        {/* Felt Bet Board */}
        <div className="grid grid-cols-3 gap-2">
          {ROULETTE_BETS.map((b) => {
            const active = selectedBet === b.key;
            const toneClass =
              b.key === 'red'
                ? 'bg-rose-600 text-white'
                : b.key === 'black'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-800 text-slate-100';
            return (
              <button
                key={b.key}
                type="button"
                disabled={spinning}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedBet(b.key);
                }}
                className={`cartoon-btn rounded-xl px-2 py-2.5 min-h-[50px] flex flex-col items-center justify-center transition-transform ${toneClass} ${
                  active ? 'ring-3 ring-amber-300 scale-[1.03]' : 'opacity-85 hover:opacity-100'
                }`}
              >
                <span className="font-bold text-xs">{b.label}</span>
                <span className="font-mono-num text-[11px] text-amber-300 font-bold">
                  {b.payoutMultiplier}x
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
