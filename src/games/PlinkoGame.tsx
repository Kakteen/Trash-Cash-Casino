import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { GameShell } from '../components/GameShell';
import { getActiveLuckMultiplier } from '../game/progression';
import { casinoStore } from '../game/store';
import type { PlayerProgressState } from '../game/types';
import {
  PLINKO_MULTIPLIERS,
  PLINKO_ROWS,
  dropPlinkoBall,
  getPlinkoOddsSummary,
} from './lateGamesLogic';

interface ActiveBall {
  id: number;
  directions: Array<-1 | 1>;
  bucketIndex: number;
  multiplier: number;
  wager: number;
  startedAt: number;
  lastPingRow: number;
  color: string;
}

interface FloatingTag {
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
}

export function PlinkoGame({ state }: { state: PlayerProgressState }) {
  const [bet, setBet] = useState(25);
  const [inFlightCount, setInFlightCount] = useState(0);
  const [status, setStatus] = useState<{
    text: string;
    tone: 'neutral' | 'win' | 'loss' | 'jackpot';
  }>({
    text: 'Rapid-drop Bottle Caps anytime! Edge slots pay 6x.',
    tone: 'neutral',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeBallsRef = useRef<ActiveBall[]>([]);
  const bucketFlashAtRef = useRef<number[]>(new Array(PLINKO_MULTIPLIERS.length).fill(0));
  const floatingTagsRef = useRef<FloatingTag[]>([]);
  const ballIdRef = useRef(0);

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

      // Alley board background
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1E1633');
      grad.addColorStop(1, '#130D22');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const topY = 44;
      const bottomY = h - 54;
      const rowHeight = (bottomY - topY) / PLINKO_ROWS;
      const pegSpacingX = (w - 90) / PLINKO_ROWS;

      // Draw pegs
      for (let r = 0; r < PLINKO_ROWS; r++) {
        const count = r + 3;
        const rowWidth = (count - 1) * pegSpacingX;
        const startX = (w - rowWidth) / 2;
        const y = topY + r * rowHeight;
        for (let c = 0; c < count; c++) {
          const x = startX + c * pegSpacingX;
          ctx.beginPath();
          ctx.arc(x, y, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = '#E2E8F0';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#140F1D';
          ctx.stroke();
        }
      }

      // Draw 9 multiplier buckets along bottom
      const bucketCount = PLINKO_MULTIPLIERS.length;
      const bucketSpan = (bucketCount - 1) * pegSpacingX;
      const firstBucketX = (w - bucketSpan) / 2;
      for (let i = 0; i < bucketCount; i++) {
        const bx = firstBucketX + i * pegSpacingX;
        const mult = PLINKO_MULTIPLIERS[i];
        const flashAge = now - bucketFlashAtRef.current[i];
        const isFlashing = flashAge >= 0 && flashAge < 380;
        ctx.fillStyle =
          mult >= 6
            ? '#FACC15'
            : mult >= 1.3
              ? '#F472B6'
              : mult >= 1
                ? '#4ADE80'
                : '#475569';
        ctx.strokeStyle = isFlashing ? '#FFFFFF' : '#140F1D';
        ctx.lineWidth = isFlashing ? 4 : 2.5;
        ctx.beginPath();
        const lift = isFlashing ? Math.sin((flashAge / 380) * Math.PI) * 4 : 0;
        ctx.roundRect(bx - pegSpacingX * 0.44, h - 42 + lift, pegSpacingX * 0.88, 32, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = mult >= 1.3 ? '#140F1D' : '#F8FAFC';
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${mult}x`, bx, h - 25 + lift);
      }

      // Animate all simultaneously falling bottle caps
      const stepMs = 235;
      const surviving: ActiveBall[] = [];
      const landedThisFrame: ActiveBall[] = [];

      for (const ball of activeBallsRef.current) {
        const elapsed = now - ball.startedAt;
        const progressRows = elapsed / stepMs;
        const currentRow = Math.min(PLINKO_ROWS, Math.floor(progressRows));
        const frac = progressRows - currentRow;

        if (currentRow > ball.lastPingRow && currentRow <= PLINKO_ROWS) {
          ball.lastPingRow = currentRow;
          soundEngine.playPlinkoPing(currentRow);
        }

        let offsetSteps = 0;
        for (let r = 0; r < currentRow; r++) {
          offsetSteps += ball.directions[r];
        }
        const prevX = w / 2 + offsetSteps * (pegSpacingX * 0.5);
        const nextDir = currentRow < PLINKO_ROWS ? ball.directions[currentRow] : 0;
        const nextX = prevX + nextDir * (pegSpacingX * 0.5);

        const easeX = prevX + (nextX - prevX) * Math.min(1, frac);
        const yBase = topY - 14 + Math.min(PLINKO_ROWS, progressRows) * rowHeight;
        const bounceArc = currentRow < PLINKO_ROWS ? Math.sin(frac * Math.PI) * -9 : 0;
        const y = Math.min(h - 54, yBase + bounceArc);

        // Draw cap token
        ctx.save();
        ctx.translate(easeX, y);
        ctx.rotate(elapsed * 0.012);
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = ball.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#140F1D';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF08A';
        ctx.fill();
        ctx.restore();

        if (progressRows >= PLINKO_ROWS + 0.35) {
          landedThisFrame.push(ball);
        } else {
          surviving.push(ball);
        }
      }

      if (landedThisFrame.length > 0) {
        activeBallsRef.current = surviving;
        setInFlightCount(surviving.length);

        landedThisFrame.forEach((finished, idx) => {
          const remainingAfterThis = surviving.length + (landedThisFrame.length - 1 - idx);
          const frenzy = casinoStore.getMultiplier();
          const payout = Math.round(finished.wager * finished.multiplier * frenzy);
          casinoStore.completeRound(finished.wager, payout, {
            deferBailout: remainingAfterThis > 0,
          });
          bucketFlashAtRef.current[finished.bucketIndex] = now;
          const bx = firstBucketX + finished.bucketIndex * pegSpacingX;
          floatingTagsRef.current.push({
            x: bx,
            y: h - 56,
            text: `+${payout}`,
            color: finished.multiplier >= 1.3 ? '#FACC15' : payout >= finished.wager ? '#4ADE80' : '#CBD5E1',
            createdAt: now,
          });

          if (finished.multiplier >= 1.3) {
            soundEngine.playWin(finished.multiplier >= 6 ? 'jackpot' : 'big');
            casinoStore.setDealerMood(
              finished.multiplier >= 6 ? 'jackpot' : 'win',
              `PLINKO ${finished.multiplier}x! +${payout} Caps!`,
            );
            setStatus({
              text: `BIG BOUNCE! Landed ${finished.multiplier}x for +${payout} Bottle Caps!`,
              tone: finished.multiplier >= 6 ? 'jackpot' : 'win',
            });
          } else if (payout >= finished.wager) {
            soundEngine.playWin('small');
            casinoStore.setDealerMood('win', `Clean ${finished.multiplier}x bounce!`);
            setStatus({
              text: `Landed ${finished.multiplier}x (+${payout} Bottle Caps)!`,
              tone: 'win',
            });
          } else {
            soundEngine.playLoss();
            casinoStore.setDealerMood('loss', `Center slot ${finished.multiplier}x — drop another!`);
            setStatus({
              text: `Landed ${finished.multiplier}x (+${payout} Caps). Drop anytime!`,
              tone: 'loss',
            });
          }
        });
      }

      // Render & prune floating payout popups
      const nextTags: FloatingTag[] = [];
      for (const tag of floatingTagsRef.current) {
        const age = now - tag.createdAt;
        if (age < 750) {
          nextTags.push(tag);
          const alpha = 1 - age / 750;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = 'bold 14px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.strokeStyle = '#140F1D';
          ctx.lineWidth = 4;
          const dy = (age / 750) * 30;
          ctx.strokeText(tag.text, tag.x, tag.y - dy);
          ctx.fillStyle = tag.color;
          ctx.fillText(tag.text, tag.x, tag.y - dy);
          ctx.restore();
        }
      }
      floatingTagsRef.current = nextTags;

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      // Settle any airborne caps cleanly if player leaves mid-drop
      const leftover = activeBallsRef.current;
      activeBallsRef.current = [];
      leftover.forEach((ball, idx) => {
        const frenzy = casinoStore.getMultiplier();
        const payout = Math.round(ball.wager * ball.multiplier * frenzy);
        casinoStore.completeRound(ball.wager, payout, {
          deferBailout: idx < leftover.length - 1,
        });
      });
    };
  }, []);

  const handleDrop = () => {
    const preBetCaps = state.caps;
    const activeWager = Math.min(bet, preBetCaps);
    if (activeWager <= 0 || !casinoStore.placeBet(activeWager)) {
      setStatus({
        text: inFlightCount > 0 ? 'Waiting for airborne caps to land...' : 'Not enough Bottle Caps!',
        tone: 'loss',
      });
      return;
    }
    soundEngine.playClick();
    const res = dropPlinkoBall(Math.random, preBetCaps, casinoStore.getLuckMultiplier());
    ballIdRef.current += 1;
    const colors = ['#FACC15', '#FB923C', '#38BDF8', '#F472B6', '#4ADE80'];
    const ball: ActiveBall = {
      id: ballIdRef.current,
      directions: res.directions,
      bucketIndex: res.bucketIndex,
      multiplier: res.multiplier,
      wager: activeWager,
      startedAt: performance.now(),
      lastPingRow: -1,
      color: colors[ballIdRef.current % colors.length],
    };
    activeBallsRef.current = [...activeBallsRef.current, ball];
    setInFlightCount(activeBallsRef.current.length);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleDrop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <GameShell
      title="Cap Plinko"
      subtitle="8-row rusty nail board · Rapid multi-cap drops & 6x edges"
      state={state}
      odds={getPlinkoOddsSummary(state.caps, getActiveLuckMultiplier(state, Date.now()))}
      bet={bet}
      onChangeBet={setBet}
      betLocked={false}
      statusText={status.text}
      statusTone={status.tone}
    >
      <div className="flex flex-col items-center gap-3">
        <canvas
          ref={canvasRef}
          width={560}
          height={310}
          className="w-full max-w-[560px] h-auto rounded-2xl border-3 border-[#140F1D] bg-[#130D22]"
        />
        <button
          type="button"
          disabled={state.caps <= 0}
          onClick={handleDrop}
          className="cartoon-btn bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#140F1D] rounded-2xl px-8 py-3 min-h-[48px] font-display text-xl font-bold"
        >
          {inFlightCount > 0 ? `Drop Another Cap (${inFlightCount} Falling)` : 'Drop Cap (Space)'}
        </button>
      </div>
    </GameShell>
  );
}
