import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import { CLAW_PRIZES, getClawOddsSummary, resolveClawDrop } from './lateGamesLogic';

export function ClawMachineGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(50);
  const [clawX, setClawX] = useState(50); // 10..90%
  const [phase, setPhase] = useState<'aim' | 'dropping' | 'rising'>('aim');
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Aim with Left/Right keys (or buttons), then hit DROP CLAW (or Space)!',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const clawXRef = useRef(50);
  const timersRef = useRef<number[]>([]);
  const pendingDropRef = useRef<{ wager: number; payout: number } | null>(null);
  const animRef = useRef<{
    phase: 'aim' | 'dropping' | 'rising';
    startedAt: number;
    caughtId: string | null;
    caughtColor: string;
  }>({ phase: 'aim', startedAt: 0, caughtId: null, caughtColor: '#FACC15' });

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      const pending = pendingDropRef.current;
      if (pending) {
        pendingDropRef.current = null;
        casinoStore.completeRound(pending.wager, pending.payout);
      }
    };
  }, []);

  const moveClaw = (delta: number) => {
    if (phase !== 'aim') return;
    soundEngine.playClick();
    const next = Math.max(10, Math.min(90, clawXRef.current + delta));
    clawXRef.current = next;
    setClawX(next);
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

      // Cabinet backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#1B1330');
      bg.addColorStop(1, '#110B1E');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Glass stripes
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(28, 0, 18, h);
      ctx.fillRect(w - 64, 0, 22, h);

      // Top gantry rail
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 18, w, 12);
      ctx.strokeStyle = '#140F1D';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 18, w, 12);

      // Alley floor
      ctx.fillStyle = '#2A1F3D';
      ctx.fillRect(0, h - 44, w, 44);
      ctx.beginPath();
      ctx.moveTo(0, h - 44);
      ctx.lineTo(w, h - 44);
      ctx.stroke();

      // Compute claw Y from animation phase
      const anim = animRef.current;
      let clawDropFrac = 0;
      let pinchClosed = false;
      if (anim.phase === 'dropping') {
        const t = Math.min(1, (now - anim.startedAt) / 1150);
        clawDropFrac = t;
        pinchClosed = t > 0.85;
      } else if (anim.phase === 'rising') {
        const t = Math.min(1, (now - anim.startedAt) / 1250);
        clawDropFrac = 1 - t;
        pinchClosed = true;
      }

      // Draw 5 prize capsules on the floor
      for (const prize of CLAW_PRIZES) {
        if (anim.phase === 'rising' && anim.caughtId === prize.id) continue;
        const px = (prize.xPct / 100) * w;
        const py = h - 54;
        ctx.beginPath();
        ctx.arc(px, py, 20, 0, Math.PI * 2);
        ctx.fillStyle = prize.color;
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();

        ctx.fillStyle = '#140F1D';
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${prize.multiplier}x`, px, py);
      }

      // Draw crane trolley & cable
      const cx = (clawXRef.current / 100) * w;
      const clawHeadY = 44 + clawDropFrac * (h - 118);

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, 28);
      ctx.lineTo(cx, clawHeadY);
      ctx.stroke();

      // Trolley carriage
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#140F1D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx - 18, 12, 36, 22, 6);
      ctx.fill();
      ctx.stroke();

      // Aim laser guide when aiming
      if (anim.phase === 'aim') {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, clawHeadY + 12);
        ctx.lineTo(cx, h - 46);
        ctx.stroke();
        ctx.restore();
      }

      // Claw prongs
      const spread = pinchClosed ? 10 : 21;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 6, clawHeadY);
      ctx.lineTo(cx - spread, clawHeadY + 18);
      ctx.lineTo(cx - spread + 7, clawHeadY + 29);
      ctx.moveTo(cx + 6, clawHeadY);
      ctx.lineTo(cx + spread, clawHeadY + 18);
      ctx.lineTo(cx + spread - 7, clawHeadY + 29);
      ctx.stroke();

      // Carried prize if rising with catch
      if (anim.phase === 'rising' && anim.caughtId) {
        ctx.beginPath();
        ctx.arc(cx, clawHeadY + 28, 18, 0, Math.PI * 2);
        ctx.fillStyle = anim.caughtColor;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleDrop = () => {
    if (phase !== 'aim') return;
    const preBetCaps = state.caps;
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }

    const lockedWager = bet;
    soundEngine.playReelTick(2);
    const res = resolveClawDrop(
      clawXRef.current,
      Math.random,
      preBetCaps,
      casinoStore.getLuckMultiplier(),
    );
    const frenzy = casinoStore.getMultiplier();
    const payout = res.caught ? Math.round(lockedWager * res.multiplier * frenzy) : 0;
    pendingDropRef.current = { wager: lockedWager, payout };

    setPhase('dropping');
    animRef.current = {
      phase: 'dropping',
      startedAt: performance.now(),
      caughtId: null,
      caughtColor: '#FACC15',
    };
    setStatus({
      text: res.targetPrize
        ? `Dropping claw onto ${res.targetPrize.name}...`
        : 'Dropping claw...',
      tone: 'neutral',
    });

    const t1 = window.setTimeout(() => {
      soundEngine.playReelStop(1);
      animRef.current = {
        phase: 'rising',
        startedAt: performance.now(),
        caughtId: res.caught && res.targetPrize ? res.targetPrize.id : null,
        caughtColor: res.targetPrize?.color ?? '#FACC15',
      };
      setPhase('rising');
    }, 1180);

    const t2 = window.setTimeout(() => {
      animRef.current = {
        phase: 'aim',
        startedAt: 0,
        caughtId: null,
        caughtColor: '#FACC15',
      };
      setPhase('aim');

      pendingDropRef.current = null;
      casinoStore.completeRound(lockedWager, payout);

      if (res.caught && res.targetPrize) {
        soundEngine.playWin(res.multiplier >= 5 ? 'jackpot' : 'big');
        casinoStore.setDealerMood(
          res.multiplier >= 5 ? 'jackpot' : 'win',
          `CLAW GRAB! ${res.targetPrize.name} pays +${payout} Caps!`,
        );
        setStatus({
          text: `CAUGHT ${res.targetPrize.name}! Won +${payout} Bottle Caps (${res.multiplier}x)!`,
          tone: res.multiplier >= 5 ? 'jackpot' : 'win',
        });
      } else {
        soundEngine.playLoss();
        casinoStore.setDealerMood(
          'loss',
          res.targetPrize
            ? `Slipped right out of the prongs! Center the claw for max grip.`
            : 'Grabbed empty alley air — steer over a glowing prize!',
        );
        setStatus({
          text: res.targetPrize
            ? `${res.targetPrize.name} slipped! Line it up tighter & drop again.`
            : 'Missed! Aim directly over a prize capsule.',
          tone: 'loss',
        });
      }
    }, 2450);
    timersRef.current.push(t1, t2);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        moveClaw(-5);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        moveClaw(5);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleDrop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <GameShell
      title="Dumpster Claw"
      subtitle="Steer the shaky crane & snare golden alley loot (Arrow/Space)"
      state={state}
      odds={getClawOddsSummary(state.caps, getActiveLuckMultiplier(state, Date.now()))}
      bet={bet}
      onChangeBet={setBet}
      betLocked={phase !== 'aim'}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center gap-3">
        <canvas
          ref={canvasRef}
          width={580}
          height={245}
          className="w-full max-w-[580px] h-auto rounded-2xl border-3 border-[#140F1D]"
        />

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={phase !== 'aim'}
            onClick={() => moveClaw(-6)}
            aria-label="Move claw left"
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 rounded-2xl px-5 py-3 min-h-[48px] flex items-center gap-1.5 font-bold"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Left</span>
          </button>

          <button
            type="button"
            disabled={phase !== 'aim'}
            onClick={handleDrop}
            className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
          >
            {phase === 'aim' ? 'Drop Claw (Space)' : 'Grabbing...'}
          </button>

          <button
            type="button"
            disabled={phase !== 'aim'}
            onClick={() => moveClaw(6)}
            aria-label="Move claw right"
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 rounded-2xl px-5 py-3 min-h-[48px] flex items-center gap-1.5 font-bold"
          >
            <span>Right</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        <div className="text-[11px] font-mono-num text-slate-400">
          Claw Position: {clawX}% · Center targets: 16%, 33%, 50% (10x Idol), 67%, 84%
        </div>
      </div>
    </GameShell>
  );
}
