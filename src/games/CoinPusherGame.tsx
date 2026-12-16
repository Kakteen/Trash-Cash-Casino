import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  getPusherOddsSummary,
  sampleCoinPusherDrop,
  type PusherLane,
} from './lateGamesLogic';

interface ActiveDrop {
  startedAt: number;
  durationMs: number;
  lane: PusherLane;
  tier: 'mega' | 'double' | 'single' | 'miss';
  droppedCapsCount: number;
  multiplier: number;
  wager: number;
  settled: boolean;
}

const LANE_X_RATIO: Record<PusherLane, number> = {
  left: 0.25,
  center: 0.5,
  right: 0.75,
};

const RESTING_CAPS = [
  { rx: 0.19, ry: 0.57 },
  { rx: 0.27, ry: 0.62 },
  { rx: 0.35, ry: 0.58 },
  { rx: 0.44, ry: 0.63 },
  { rx: 0.52, ry: 0.56 },
  { rx: 0.59, ry: 0.64 },
  { rx: 0.68, ry: 0.59 },
  { rx: 0.77, ry: 0.62 },
  { rx: 0.82, ry: 0.57 },
];

export function CoinPusherGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [lane, setLane] = useState<PusherLane>('center');
  const [pushing, setPushing] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Aim Left, Center, or Right chute and drop a Bottle Cap onto the moving shelf!',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const laneRef = useRef<PusherLane>(lane);
  laneRef.current = lane;
  const activeDropRef = useRef<ActiveDrop | null>(null);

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
      bg.addColorStop(0, '#1B142C');
      bg.addColorStop(1, '#0F0B19');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 3 Drop Chutes at top
      (['left', 'center', 'right'] as const).forEach((l) => {
        const cx = w * LANE_X_RATIO[l];
        const selected = laneRef.current === l;
        ctx.fillStyle = selected ? '#FACC15' : '#334155';
        ctx.strokeStyle = '#140F1D';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(cx - 26, 10, 52, 20, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = selected ? '#140F1D' : '#CBD5E1';
        ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(l.toUpperCase(), cx, 20);
      });

      // Lower Front Ledge
      ctx.fillStyle = '#31254C';
      ctx.fillRect(42, h * 0.56, w - 84, 58);
      ctx.strokeStyle = '#140F1D';
      ctx.lineWidth = 3;
      ctx.strokeRect(42, h * 0.56, w - 84, 58);

      // Gold lip edge
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(42, h * 0.56 + 52, w - 84, 8);

      // Oscillating Metal Pusher Shelf
      const osc = (Math.sin(now * 0.0038) + 1) * 0.5;
      const pusherBottomY = h * 0.36 + osc * 34;
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(52, 46, w - 104, pusherBottomY - 46);
      ctx.strokeStyle = '#140F1D';
      ctx.lineWidth = 3;
      ctx.strokeRect(52, 46, w - 104, pusherBottomY - 46);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(55, pusherBottomY - 9, w - 110, 6);

      // Resting Bottle Caps on Ledge
      const drop = activeDropRef.current;
      const dropT = drop ? Math.min(1, (now - drop.startedAt) / drop.durationMs) : 0;

      RESTING_CAPS.forEach((cap, i) => {
        const jiggle = drop && dropT > 0.45 ? Math.sin(now * 0.03 + i) * 2.5 : 0;
        const cx = w * cap.rx;
        const cy = h * cap.ry + osc * 5 + jiggle;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 === 0 ? '#FB923C' : '#FACC15';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF08A';
        ctx.fill();
      });

      // Active Dropping Cap & Edge Cascade Animation
      if (drop) {
        const chuteX = w * LANE_X_RATIO[drop.lane];
        if (dropT < 0.45) {
          const fallP = dropT / 0.45;
          const cy = 28 + fallP * (pusherBottomY - 20);
          ctx.beginPath();
          ctx.arc(chuteX, cy, 13, 0, Math.PI * 2);
          ctx.fillStyle = '#4ADE80';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#140F1D';
          ctx.stroke();
        } else if (drop.droppedCapsCount > 0) {
          const fallT = (dropT - 0.45) / 0.55;
          for (let k = 0; k < drop.droppedCapsCount; k++) {
            const offset = (k - (drop.droppedCapsCount - 1) / 2) * 26;
            const fx = Math.max(60, Math.min(w - 60, chuteX + offset));
            const fy = h * 0.56 + 56 + fallT * 52;
            ctx.beginPath();
            ctx.arc(fx, fy, 11, 0, Math.PI * 2);
            ctx.fillStyle = drop.tier === 'mega' ? '#FACC15' : '#4ADE80';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#140F1D';
            ctx.stroke();
          }
        }

        if (dropT >= 1 && !drop.settled) {
          drop.settled = true;
          activeDropRef.current = null;
          setPushing(false);

          const frenzy = casinoStore.getMultiplier();
          const payout =
            drop.multiplier > 0 ? Math.round(drop.wager * drop.multiplier * frenzy) : 0;
          casinoStore.completeRound(drop.wager, payout);

          if (drop.tier === 'mega') {
            soundEngine.playWin('jackpot');
            casinoStore.setDealerMood('jackpot', `MEGA CASCADE! +${payout} Caps!`);
            setStatus({
              text: `MEGA CASCADE! 5 Bottle Caps spilled over the edge (+${payout.toLocaleString()} Caps · ${drop.multiplier}x)!`,
              tone: 'jackpot',
            });
          } else if (payout > 0) {
            soundEngine.playWin(drop.tier === 'double' ? 'big' : 'small');
            casinoStore.setDealerMood('win', `Clean ${drop.multiplier}x shelf tip!`);
            setStatus({
              text: `${drop.droppedCapsCount} Cap${drop.droppedCapsCount > 1 ? 's' : ''} tipped into the tray! Won +${payout.toLocaleString()} Caps (${drop.multiplier}x).`,
              tone: 'win',
            });
          } else {
            soundEngine.playLoss();
            casinoStore.setDealerMood('loss', 'Shelf nudged — almost over the ledge!');
            setStatus({
              text: 'Cap settled on the ledge without tipping any over. Drop another!',
              tone: 'loss',
            });
          }
        }
      }

      // Drop Tray at Bottom
      ctx.fillStyle = '#140F1D';
      ctx.fillRect(42, h - 22, w - 84, 16);
      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAYOUT CHUTE', w / 2, h - 14);

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      const pending = activeDropRef.current;
      if (pending && !pending.settled) {
        pending.settled = true;
        activeDropRef.current = null;
        const payout =
          pending.multiplier > 0
            ? Math.round(pending.wager * pending.multiplier * casinoStore.getMultiplier())
            : 0;
        casinoStore.completeRound(pending.wager, payout);
      }
    };
  }, []);

  const dropCap = () => {
    if (pushing) return;
    const preBetCaps = state.caps;
    const preBetLuck = casinoStore.getLuckMultiplier();
    if (!casinoStore.placeBet(bet)) {
      setStatus({ text: 'Not enough Bottle Caps for that bet!', tone: 'loss' });
      return;
    }
    soundEngine.playCapClink();
    const res = sampleCoinPusherDrop(lane, Math.random, preBetCaps, preBetLuck);
    setPushing(true);
    setStatus({
      text: `Dropped cap down the ${lane.toUpperCase()} chute — pusher sliding...`,
      tone: 'neutral',
    });
    activeDropRef.current = {
      startedAt: performance.now(),
      durationMs: 1100,
      lane: res.lane,
      tier: res.tier,
      droppedCapsCount: res.droppedCapsCount,
      multiplier: res.multiplier,
      wager: bet,
      settled: false,
    };
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if ((e.key === ' ' || e.key === 'Enter') && !pushing) {
        e.preventDefault();
        dropCap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const luckMult = getActiveLuckMultiplier(state, Date.now());

  return (
    <GameShell
      title="Cap Pusher"
      subtitle="Pick a drop chute & shove resting Bottle Caps over the gold ledge"
      state={state}
      odds={getPusherOddsSummary(state.caps, luckMult)}
      bet={bet}
      onChangeBet={setBet}
      betLocked={pushing}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center gap-3">
        <canvas
          ref={canvasRef}
          width={540}
          height={235}
          className="w-full max-w-[540px] h-auto rounded-2xl border-3 border-[#140F1D]"
        />

        {/* Chute Selector */}
        <div className="flex items-center justify-center gap-2">
          {(['left', 'center', 'right'] as const).map((l) => (
            <button
              key={l}
              type="button"
              disabled={pushing}
              onClick={() => {
                soundEngine.playClick();
                setLane(l);
              }}
              className={`cartoon-btn rounded-xl px-4 py-2 min-h-[42px] text-xs font-extrabold uppercase ${
                lane === l
                  ? 'bg-emerald-400 text-[#140F1D]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50'
              }`}
            >
              {l} Chute
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={pushing}
          onClick={dropCap}
          className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
        >
          {pushing ? 'Pushing Caps...' : `Drop Bottle Cap (${bet.toLocaleString()} Caps)`}
        </button>
      </div>
    </GameShell>
  );
}
