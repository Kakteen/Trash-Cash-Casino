import { useEffect, useRef, useState } from 'react';
import { casinoStore } from '../game/store';

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  kind: 'cap' | 'star';
  color: string;
  alpha: number;
}

interface AllInBurst {
  id: number;
  amount: number;
  startedAt: number;
}

const DURATION_MS = 1450;

export function AllInOverlay() {
  const [burst, setBurst] = useState<AllInBurst | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const burstRef = useRef<AllInBurst | null>(null);
  const particlesRef = useRef<BurstParticle[]>([]);

  useEffect(() => {
    let counter = 0;
    return casinoStore.subscribeAllIn((amount) => {
      counter += 1;
      const next: AllInBurst = { id: counter, amount, startedAt: performance.now() };
      burstRef.current = next;
      setBurst(next);

      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 720;
      const cx = w / 2;
      const cy = h * 0.45;
      const colors = ['#FACC15', '#FB7185', '#F59E0B', '#4ADE80', '#FEF08A'];

      const parts: BurstParticle[] = [];
      for (let i = 0; i < 48; i++) {
        const angle = (Math.PI * 2 * i) / 48 + (Math.random() - 0.5) * 0.25;
        const speed = 260 + Math.random() * 520;
        parts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 180,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 14,
          size: i % 3 === 0 ? 14 : 10 + Math.random() * 5,
          kind: i % 3 === 0 ? 'star' : 'cap',
          color: colors[i % colors.length],
          alpha: 1,
        });
      }
      particlesRef.current = parts;

      window.setTimeout(() => {
        if (burstRef.current?.id === counter) {
          burstRef.current = null;
          setBurst(null);
        }
      }, DURATION_MS);
    });
  }, []);

  useEffect(() => {
    if (!burst) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    let raf = 0;
    let lastTs = performance.now();

    const drawStar = (x: number, y: number, r: number, rot: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.44;
        const a = (i * Math.PI) / 5;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();
      ctx.restore();
    };

    const drawCap = (x: number, y: number, r: number, rot: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#140F1D';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.restore();
    };

    const render = (now: number) => {
      const active = burstRef.current;
      if (!active) return;

      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const elapsed = now - active.startedAt;
      const t = Math.min(1, elapsed / DURATION_MS);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Fiery vignette flash at start
      if (t < 0.45) {
        const flashAlpha = (1 - t / 0.45) * 0.24;
        const grad = ctx.createRadialGradient(w / 2, h * 0.45, 40, w / 2, h * 0.45, Math.max(w, h) * 0.68);
        grad.addColorStop(0, `rgba(250, 204, 21, ${flashAlpha})`);
        grad.addColorStop(0.55, `rgba(244, 63, 94, ${flashAlpha * 0.7})`);
        grad.addColorStop(1, 'rgba(20, 15, 29, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Expanding twin shockwave rings
      const cx = w / 2;
      const cy = h * 0.45;
      if (t < 0.7) {
        const ringT = t / 0.7;
        const radius = 30 + ringT * Math.min(w, h) * 0.55;
        ctx.save();
        ctx.globalAlpha = 1 - ringT;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.lineWidth = 10 * (1 - ringT * 0.6);
        ctx.strokeStyle = '#FACC15';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
        ctx.lineWidth = 6 * (1 - ringT * 0.6);
        ctx.strokeStyle = '#F43F5E';
        ctx.stroke();
        ctx.restore();
      }

      // Fountain particles
      for (const p of particlesRef.current) {
        p.vy += 880 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        p.alpha = t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1;
        if (p.alpha <= 0) continue;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        if (p.kind === 'star') {
          drawStar(p.x, p.y, p.size, p.rot, p.color);
        } else {
          drawCap(p.x, p.y, p.size, p.rot, p.color);
        }
        ctx.restore();
      }

      if (t < 1) {
        raf = requestAnimationFrame(render);
      }
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [burst]);

  if (!burst) return null;

  return (
    <div
      key={burst.id}
      aria-live="assertive"
      data-testid="allin-overlay"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full" />

      <div className="allin-stamp-anim relative flex flex-col items-center text-center px-6 py-4 rounded-3xl bg-gradient-to-br from-rose-600 via-amber-500 to-yellow-400 border-4 border-[#140F1D] shadow-[0_8px_0_#140F1D] mx-4">
        <div className="font-display text-4xl sm:text-6xl font-extrabold tracking-wider text-yellow-100 text-stroke-ink leading-none">
          ALL IN!
        </div>
        <div className="mt-1.5 font-mono-num text-sm sm:text-lg font-extrabold bg-[#140F1D] text-amber-300 px-3.5 py-1 rounded-xl">
          {burst.amount.toLocaleString()} BOTTLE CAPS ON THE LINE
        </div>
      </div>
    </div>
  );
}
