import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { computeCrashPayout, getCrashOddsSummary, sampleCrashPoint } from './lateGamesLogic';

export function PigeonCrashGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [autoTarget, setAutoTarget] = useState<number>(0); // 0 = manual
  const [phase, setPhase] = useState<'idle' | 'flying' | 'crashed' | 'cashed'>('idle');
  const [liveMult, setLiveMult] = useState(1.0);
  const [history, setHistory] = useState<number[]>([2.41, 1.38, 4.75]);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Launch the alley pigeon and hit Cash Out (or Space) before it drops!',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const displayMultRef = useRef(liveMult);
  const flightRef = useRef<{
    crashPoint: number;
    startedAt: number;
    wager: number;
    autoTarget: number;
    settled: boolean;
  } | null>(null);

  const settleCashOut = (mult: number, wager: number) => {
    const frenzy = casinoStore.getMultiplier();
    const payout = computeCrashPayout(wager, mult, frenzy);
    casinoStore.completeRound(wager, payout);
    soundEngine.playWin(mult >= 5 ? 'jackpot' : mult >= 2 ? 'big' : 'small');
    casinoStore.setDealerMood(
      mult >= 4 ? 'jackpot' : 'win',
      `Sweet timing! Cashed out at ${mult.toFixed(2)}x (+${payout} Caps)!`,
    );
    setPhase('cashed');
    setStatus({
      text: `Cashed out at ${mult.toFixed(2)}x for +${payout} Bottle Caps!`,
      tone: mult >= 5 ? 'jackpot' : 'win',
    });
  };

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

      // Night sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0F0A1C');
      sky.addColorStop(1, '#251942');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Rooftop silhouettes along bottom
      ctx.fillStyle = '#140F1D';
      ctx.fillRect(0, h - 24, w, 24);
      ctx.fillRect(24, h - 42, 65, 18);
      ctx.fillRect(w - 110, h - 48, 86, 24);

      const flight = flightRef.current;
      const curPhase = phaseRef.current;
      let displayMult = displayMultRef.current;
      let crashed = curPhase === 'crashed';
      let progressSec = 0;

      if (flight && !flight.settled) {
        progressSec = Math.max(0, (now - flight.startedAt) / 1000);
        // Deliberate exponential curve: reaches 2x around 5.0s, 5x around 11.5s
        const currentMult = Math.floor(Math.exp(0.14 * progressSec) * 100) / 100;
        displayMult = Math.min(currentMult, flight.crashPoint);
        if (displayMult !== displayMultRef.current) {
          displayMultRef.current = displayMult;
          setLiveMult(displayMult);
        }

        if (flight.autoTarget > 1 && displayMult >= flight.autoTarget && flight.autoTarget <= flight.crashPoint) {
          flight.settled = true;
          const lockedMult = flight.autoTarget;
          displayMultRef.current = lockedMult;
          setLiveMult(lockedMult);
          setHistory((prev) => [flight.crashPoint, ...prev].slice(0, 6));
          settleCashOut(lockedMult, flight.wager);
        } else if (currentMult >= flight.crashPoint) {
          flight.settled = true;
          crashed = true;
          displayMultRef.current = flight.crashPoint;
          setLiveMult(flight.crashPoint);
          phaseRef.current = 'crashed';
          setPhase('crashed');
          setHistory((prev) => [flight.crashPoint, ...prev].slice(0, 6));
          soundEngine.playLoss();
          casinoStore.completeRound(flight.wager, 0);
          casinoStore.setDealerMood(
            'loss',
            `SPLASH! Pigeon dropped its bagel at ${flight.crashPoint.toFixed(2)}x!`,
          );
          setStatus({
            text: `CRASHED at ${flight.crashPoint.toFixed(2)}x! Launch again when ready.`,
            tone: 'loss',
          });
        }
      }

      // Draw multiplier curve path
      const curvePct = Math.min(1, Math.log(Math.max(1, displayMult)) / Math.log(12));
      const px = 46 + curvePct * (w - 120);
      const py = h - 48 - Math.pow(curvePct, 0.85) * (h - 108);

      ctx.beginPath();
      ctx.moveTo(46, h - 48);
      ctx.quadraticCurveTo(px * 0.55, h - 48, px, py);
      ctx.lineWidth = 5;
      ctx.strokeStyle = crashed ? '#F43F5E' : curPhase === 'cashed' ? '#4ADE80' : '#FACC15';
      ctx.stroke();

      // Draw cartoon pigeon with bagel
      ctx.save();
      ctx.translate(px, py);
      const flap = curPhase === 'flying' ? Math.sin(now * 0.025) * 8 : 0;
      if (crashed) ctx.rotate(0.65);

      // Pigeon body
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 12, -0.2, 0, Math.PI * 2);
      ctx.fillStyle = '#94A3B8';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();

      // Wing flap
      ctx.beginPath();
      ctx.ellipse(-3, -4 + flap * 0.45, 11, 6, -0.4, 0, Math.PI * 2);
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
      ctx.stroke();

      // Head & beak
      ctx.beginPath();
      ctx.arc(14, -8, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#64748B';
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(21, -9);
      ctx.lineTo(29, -6);
      ctx.lineTo(21, -3);
      ctx.closePath();
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.stroke();

      // Golden bagel carried underneath
      ctx.beginPath();
      ctx.arc(4, 14, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4, 14, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#1E1633';
      ctx.fill();
      ctx.restore();

      // Big Center Multiplier Text
      ctx.fillStyle = crashed ? '#FB7185' : curPhase === 'cashed' ? '#4ADE80' : '#FEF08A';
      ctx.strokeStyle = '#140F1D';
      ctx.lineWidth = 7;
      ctx.font = 'bold 42px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const multLabel = `${displayMult.toFixed(2)}x`;
      ctx.strokeText(multLabel, w / 2, 54);
      ctx.fillText(multLabel, w / 2, 54);

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      const leftover = flightRef.current;
      if (leftover && !leftover.settled) {
        leftover.settled = true;
        const mult = displayMultRef.current;
        const survived = mult < leftover.crashPoint;
        const payout = survived
          ? computeCrashPayout(leftover.wager, Math.max(1, mult), casinoStore.getMultiplier())
          : 0;
        casinoStore.completeRound(leftover.wager, payout);
      }
    };
  }, []);

  const handleLaunchOrCashout = () => {
    if (phase === 'flying') {
      const flight = flightRef.current;
      if (!flight || flight.settled) return;
      flight.settled = true;
      const mult = Math.max(1.0, liveMult);
      setHistory((prev) => [flight.crashPoint, ...prev].slice(0, 6));
      settleCashOut(mult, flight.wager);
      return;
    }

    const preBetCaps = state.caps;
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }

    soundEngine.playRaceBell();
    const crashPoint = sampleCrashPoint(Math.random, preBetCaps, casinoStore.getLuckMultiplier());
    displayMultRef.current = 1.0;
    setLiveMult(1.0);
    phaseRef.current = 'flying';
    setPhase('flying');
    setStatus({
      text: 'Pigeon airborne! Cash Out before it drops its bagel!',
      tone: 'neutral',
    });
    flightRef.current = {
      crashPoint,
      startedAt: performance.now(),
      wager: bet,
      autoTarget,
      settled: false,
    };
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleLaunchOrCashout();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <GameShell
      title="Pigeon Crash"
      subtitle="Soar higher with the alley pigeon — cash out before the drop"
      state={state}
      odds={getCrashOddsSummary(state.caps, getActiveLuckMultiplier(state, Date.now()))}
      bet={bet}
      onChangeBet={setBet}
      betLocked={phase === 'flying'}
      statusText={status.text}
      statusTone={status.tone}
      rightHeaderSlot={
        <div className="hidden sm:flex items-center gap-1">
          {history.slice(0, 4).map((val, i) => (
            <span
              key={`${val}-${i}`}
              className={`font-mono-num text-[11px] font-bold px-2 py-0.5 rounded-lg border border-[#140F1D] ${
                val >= 2 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {val.toFixed(2)}x
            </span>
          ))}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3">
        <canvas
          ref={canvasRef}
          width={620}
          height={235}
          className="w-full max-w-[620px] h-auto rounded-2xl border-3 border-[#140F1D]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 w-full max-w-[620px]">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-300">Auto:</span>
            {[0, 1.5, 2, 3, 5].map((target) => (
              <button
                key={target}
                type="button"
                disabled={phase === 'flying'}
                onClick={() => {
                  soundEngine.playClick();
                  setAutoTarget(target);
                }}
                className={`cartoon-btn rounded-xl px-2.5 py-1 min-h-[36px] font-mono-num text-xs font-bold ${
                  autoTarget === target
                    ? 'bg-sky-400 text-[#140F1D]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50'
                }`}
              >
                {target === 0 ? 'Manual' : `${target}x`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleLaunchOrCashout}
            className={`cartoon-btn rounded-2xl px-6 py-2.5 min-h-[46px] font-display text-lg font-bold ${
              phase === 'flying'
                ? 'bg-emerald-400 hover:bg-emerald-300 text-[#140F1D]'
                : 'bg-amber-400 hover:bg-amber-300 text-[#140F1D]'
            }`}
          >
            {phase === 'flying'
              ? `Cash Out ${Math.round(bet * liveMult * casinoStore.getMultiplier())}`
              : 'Launch Pigeon (Space)'}
          </button>
        </div>
      </div>
    </GameShell>
  );
}
