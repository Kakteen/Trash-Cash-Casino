import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  WHEEL_WEDGES,
  getWheelOddsSummary,
  spinWheelLid,
  type WheelWedge,
} from './lateGamesLogic';

interface SpinAnim {
  startAngle: number;
  targetAngle: number;
  startedAt: number;
  duration: number;
  wager: number;
  wedge: WheelWedge;
  lastTickSlice: number;
}

export function WheelFortuneGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [spinning, setSpinning] = useState(false);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Spin the painted trash can lid! Land on 3x KING for top Caps.',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0);
  const spinAnimRef = useRef<SpinAnim | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const render = (now: number) => {
      const anim = spinAnimRef.current;
      if (anim) {
        const t = Math.min(1, (now - anim.startedAt) / anim.duration);
        const eased = 1 - Math.pow(1 - t, 3.6);
        angleRef.current = anim.startAngle + (anim.targetAngle - anim.startAngle) * eased;

        const slice = Math.floor((angleRef.current / (Math.PI * 2)) * WHEEL_WEDGES.length);
        if (slice !== anim.lastTickSlice) {
          anim.lastTickSlice = slice;
          soundEngine.playReelTick(slice % 5);
        }

        if (t >= 1) {
          const done = anim;
          spinAnimRef.current = null;
          setSpinning(false);
          const frenzy = casinoStore.getMultiplier();
          const payout = Math.round(done.wager * done.wedge.multiplier * frenzy);
          casinoStore.completeRound(done.wager, payout);

          if (done.wedge.multiplier >= 3) {
            soundEngine.playWin('jackpot');
            casinoStore.setDealerMood('jackpot', `3x KING TRASH! +${payout} Bottle Caps!`);
            setStatus({
              text: `ROYAL LID HIT! ${done.wedge.label} pays +${payout} Bottle Caps!`,
              tone: 'jackpot',
            });
          } else if (payout > 0) {
            soundEngine.playWin(done.wedge.multiplier >= 1.2 ? 'big' : 'small');
            casinoStore.setDealerMood('win', `Nice spin! Landed ${done.wedge.label} (+${payout})!`);
            setStatus({
              text: `Landed ${done.wedge.label} — won +${payout} Bottle Caps!`,
              tone: 'win',
            });
          } else {
            soundEngine.playLoss();
            casinoStore.setDealerMood('loss', 'Rattled into BUST! Give that lid another whirl.');
            setStatus({
              text: 'BUST! Spin the trash lid again!',
              tone: 'loss',
            });
          }
        }
      }

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2 + 6;
      const radius = Math.min(w, h) * 0.41;

      ctx.clearRect(0, 0, w, h);

      // Galvanized lid rim shadow
      ctx.beginPath();
      ctx.arc(cx, cy + 5, radius + 16, 0, Math.PI * 2);
      ctx.fillStyle = '#0B0714';
      ctx.fill();

      // Ribbed galvanized metal outer rim
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 13, 0, Math.PI * 2);
      ctx.fillStyle = '#94A3B8';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();

      // 12 painted wedges
      const sliceAngle = (Math.PI * 2) / WHEEL_WEDGES.length;
      for (let i = 0; i < WHEEL_WEDGES.length; i++) {
        const wdg = WHEEL_WEDGES[i];
        const a0 = angleRef.current - Math.PI / 2 + i * sliceAngle - sliceAngle / 2;
        const a1 = a0 + sliceAngle;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, a0, a1);
        ctx.closePath();
        ctx.fillStyle = wdg.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();

        // Label inside wedge
        const mid = (a0 + a1) / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(mid);
        ctx.fillStyle = wdg.textColor;
        ctx.font = 'bold 13px Fredoka, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(wdg.label, radius - 14, 0);
        ctx.restore();
      }

      // Center trash lid handle hub
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();

      ctx.beginPath();
      ctx.roundRect(cx - 13, cy - 5, 26, 10, 5);
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Top pointer clacker
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - radius - 24);
      ctx.lineTo(cx + 14, cy - radius - 24);
      ctx.lineTo(cx, cy - radius + 6);
      ctx.closePath();
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      const leftover = spinAnimRef.current;
      if (leftover) {
        spinAnimRef.current = null;
        const payout = Math.round(leftover.wager * leftover.wedge.multiplier * casinoStore.getMultiplier());
        casinoStore.completeRound(leftover.wager, payout);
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
    const res = spinWheelLid(Math.random, preBetCaps, casinoStore.getLuckMultiplier());
    const sliceAngle = (Math.PI * 2) / WHEEL_WEDGES.length;
    // Align chosen wedge i to top pointer (-PI/2): angle needs -i * sliceAngle (mod 2PI)
    const desiredMod = ((-res.wedgeIndex * sliceAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const currentMod = ((angleRef.current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const delta = (desiredMod - currentMod + Math.PI * 2) % (Math.PI * 2);
    const spins = 5 * Math.PI * 2;

    setSpinning(true);
    setStatus({ text: 'Spinning the Trash Lid...', tone: 'neutral' });
    spinAnimRef.current = {
      startAngle: angleRef.current,
      targetAngle: angleRef.current + spins + delta,
      startedAt: performance.now(),
      duration: 4600,
      wager: bet,
      wedge: res.wedge,
      lastTickSlice: -1,
    };
  };

  return (
    <GameShell
      title="Trash Lid Wheel"
      subtitle="Hand-painted 12-wedge alley prize wheel"
      state={state}
      odds={getWheelOddsSummary(state.caps, getActiveLuckMultiplier(state, Date.now()))}
      bet={bet}
      onChangeBet={setBet}
      betLocked={spinning}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center gap-3">
        <canvas
          ref={canvasRef}
          width={360}
          height={330}
          className="w-full max-w-[330px] h-auto"
        />
        <button
          type="button"
          disabled={spinning}
          onClick={handleSpin}
          className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
        >
          {spinning ? 'Spinning...' : 'Spin Lid'}
        </button>
      </div>
    </GameShell>
  );
}
