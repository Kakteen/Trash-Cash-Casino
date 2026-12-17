import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEngine } from './audio/soundEngine';
import { AllInOverlay } from './components/AllInOverlay';
import { TitleEmblemSVG } from './components/CartoonIcons';
import { LobbyOverlay } from './components/LobbyOverlay';
import { RulesOddsModal } from './components/RulesOddsModal';
import { SlotControlsOverlay } from './components/SlotControlsOverlay';
import { StatsModal } from './components/StatsModal';
import { TopHudBar } from './components/TopHudBar';
import {
  MAX_BAILOUTS_BEFORE_WIPE,
  STARTING_CAPS,
  getActiveLuckMultiplier,
} from './game/progression';
import { casinoStore, type BankruptcyWipeInfo, type ToastNotification } from './game/store';
import type { PlayerProgressState } from './game/types';
import { ClawMachineGame } from './games/ClawMachineGame';
import { CoinFlipGame } from './games/CoinFlipGame';
import { MinesGame } from './games/MinesGame';
import { PigeonCrashGame } from './games/PigeonCrashGame';
import { PlinkoGame } from './games/PlinkoGame';
import { RouletteGame } from './games/RouletteGame';
import { slotBridge } from './games/slotBridge';
import { SlotPalaceGame } from './games/SlotPalaceGame';
import { SnailRaceGame } from './games/SnailRaceGame';
import { VideoPokerGame } from './games/VideoPokerGame';
import { WheelFortuneGame } from './games/WheelFortuneGame';
import { HigherLowerGame } from './games/HigherLowerGame';
import { ScratchCardsGame } from './games/ScratchCardsGame';
import { HorseRacingGame } from './games/HorseRacingGame';
import { BlackjackGame } from './games/BlackjackGame';
import { RatRaceGame } from './games/RatRaceGame';
import { CrapsGame } from './games/CrapsGame';
import { KenoGame } from './games/KenoGame';
import { BaccaratGame } from './games/BaccaratGame';
import { SicBoGame } from './games/SicBoGame';
import { CoinPusherGame } from './games/CoinPusherGame';
import { createPhaserGame, type PhaserHandle } from './phaser/createPhaserGame';

export default function App() {
  const phaserMountRef = useRef<HTMLDivElement | null>(null);
  const phaserHandleRef = useRef<PhaserHandle | null>(null);

  const [state, setState] = useState<PlayerProgressState>(() => casinoStore.getState());
  const [statsOpen, setStatsOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [wipeInfo, setWipeInfo] = useState<BankruptcyWipeInfo | null>(null);
  const [jumpscareOpen, setJumpscareOpen] = useState(false);

  // Mount Phaser canvas once
  useEffect(() => {
    const el = phaserMountRef.current;
    if (!el || phaserHandleRef.current) return;

    const handle = createPhaserGame(el);
    phaserHandleRef.current = handle;

    return () => {
      handle.destroy();
      phaserHandleRef.current = null;
    };
  }, []);

  // Subscribe to store, toast notifications & bankruptcy wipe
  useEffect(() => {
    const toastTimers = new Set<number>();
    let scareTimer: number | null = null;
    const unsubState = casinoStore.subscribe(setState);
    const unsubToast = casinoStore.subscribeToasts((toast) => {
      setToasts((prev) => [...prev.slice(-2), toast]);
      const id = window.setTimeout(() => {
        toastTimers.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 4200);
      toastTimers.add(id);
    });
    const unsubWipe = casinoStore.subscribeWipe((info) => {
      setWipeInfo(info);
    });
    const unsubScare = casinoStore.subscribeJumpscare(() => {
      setJumpscareOpen(true);
      if (scareTimer !== null) window.clearTimeout(scareTimer);
      scareTimer = window.setTimeout(() => {
        scareTimer = null;
        setJumpscareOpen(false);
      }, 1050);
    });
    return () => {
      for (const id of toastTimers) window.clearTimeout(id);
      toastTimers.clear();
      if (scareTimer !== null) window.clearTimeout(scareTimer);
      unsubState();
      unsubToast();
      unsubWipe();
      unsubScare();
    };
  }, []);

  const handleStartGame = () => {
    soundEngine.playClick();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    casinoStore.navigate('lobby');
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toLowerCase();

      if (key === 'm') {
        e.preventDefault();
        casinoStore.setMuted(!casinoStore.getState().audio.muted);
        return;
      }

      if (key === 'escape') {
        if (rulesOpen) {
          setRulesOpen(false);
          return;
        }
        if (statsOpen) {
          setStatsOpen(false);
          return;
        }
        if (state.activeScreen !== 'title' && state.activeScreen !== 'lobby') {
          casinoStore.navigate('lobby');
        }
        return;
      }

      if (state.activeScreen === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (state.activeScreen === 'slot-dumpster' && !rulesOpen && !statsOpen) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          slotBridge.requestSpin();
        } else if (key === 'r') {
          e.preventDefault();
          setRulesOpen(true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.activeScreen, rulesOpen, statsOpen]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Isolated Phaser Canvas Stage */}
      <div
        ref={phaserMountRef}
        data-testid="phaser-stage"
        className="fixed inset-0 w-full h-full z-0"
      />

      {/* Pointer-transparent HUD / Overlay Layer */}
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col">
        {state.activeScreen === 'title' ? (
          <main className="flex-1 flex flex-col justify-end md:justify-center items-center md:items-start px-5 sm:px-12 pb-8 md:pb-0">
            <div className="pointer-events-auto flex flex-col items-center md:items-start gap-4 max-w-[500px] w-full text-center md:text-left">
              <TitleEmblemSVG />

              <div className="cartoon-panel rounded-2xl px-4 py-3 space-y-1.5">
                <p className="text-sm sm:text-base font-semibold text-slate-100 leading-snug">
                  Play-money back-alley casino run by Bandit Benny. Stack Bottle Caps,
                  trigger Trash Frenzy, and upgrade your alley from dumpster to golden palace.
                </p>
                <p className="text-xs font-bold text-amber-300">
                  21 Playable Games · 4 Casino Tiers · Bottle Caps Only (No Real Money)
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={handleStartGame}
                  className="cartoon-btn bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-8 py-3.5 min-h-[54px] font-display text-2xl font-bold tracking-wide"
                >
                  Enter the Alley
                </button>
                {state.stats.totalBets > 0 && (
                  <div className="text-left px-1">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Saved Stash
                    </div>
                    <div className="font-mono-num text-sm font-bold text-emerald-300">
                      Lv.{state.level} · {state.caps.toLocaleString()} Caps
                    </div>
                  </div>
                )}
              </div>

              <p className="text-xs font-semibold text-slate-300 tracking-wide">
                Space / Enter Start · M Mute · Care not to poke Benny too fast...
              </p>
            </div>
          </main>
        ) : (
          <>
            <TopHudBar
              state={state}
              onOpenStats={() => {
                soundEngine.playClick();
                setStatsOpen(true);
              }}
            />

            {state.activeScreen === 'lobby' && <LobbyOverlay state={state} />}
            {state.activeScreen === 'slot-dumpster' && (
              <SlotControlsOverlay
                state={state}
                onOpenRules={() => setRulesOpen(true)}
              />
            )}
            {state.activeScreen === 'coin-flip' && <CoinFlipGame state={state} />}
            {state.activeScreen === 'mines' && <MinesGame state={state} />}
            {state.activeScreen === 'plinko' && <PlinkoGame state={state} />}
            {state.activeScreen === 'wheel-fortune' && <WheelFortuneGame state={state} />}
            {state.activeScreen === 'crash' && <PigeonCrashGame state={state} />}
            {state.activeScreen === 'video-poker' && <VideoPokerGame state={state} />}
            {state.activeScreen === 'snail-race' && <SnailRaceGame state={state} />}
            {state.activeScreen === 'roulette' && <RouletteGame state={state} />}
            {state.activeScreen === 'slot-palace' && <SlotPalaceGame state={state} />}
            {state.activeScreen === 'claw-machine' && <ClawMachineGame state={state} />}
            {state.activeScreen === 'higher-lower' && <HigherLowerGame state={state} />}
            {state.activeScreen === 'scratch-cards' && <ScratchCardsGame state={state} />}
            {state.activeScreen === 'horse-racing' && <HorseRacingGame state={state} />}
            {state.activeScreen === 'blackjack' && <BlackjackGame state={state} />}
            {state.activeScreen === 'rat-race' && <RatRaceGame state={state} />}
            {state.activeScreen === 'craps' && <CrapsGame state={state} />}
            {state.activeScreen === 'keno' && <KenoGame state={state} />}
            {state.activeScreen === 'baccarat' && <BaccaratGame state={state} />}
            {state.activeScreen === 'sic-bo' && <SicBoGame state={state} />}
            {state.activeScreen === 'coin-pusher' && <CoinPusherGame state={state} />}
          </>
        )}
      </div>

      {/* Non-blocking Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed top-16 right-3 sm:right-5 z-30 flex flex-col gap-2 max-w-[320px] w-[calc(100%-24px)]"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`cartoon-panel rounded-2xl px-3.5 py-2.5 border-l-0 ${
                t.tone === 'pink'
                  ? 'ring-2 ring-pink-400'
                  : t.tone === 'green'
                    ? 'ring-2 ring-emerald-400'
                    : 'ring-2 ring-amber-400'
              }`}
            >
              <div className="font-display text-sm font-bold text-amber-300">{t.title}</div>
              <div className="text-xs text-slate-200 mt-0.5">{t.detail}</div>
            </div>
          ))}
        </div>
      )}

      {/* Special All-In Dramatic Overlay */}
      <AllInOverlay />

      {/* Accessible Modals */}
      <StatsModal open={statsOpen} state={state} onClose={() => setStatsOpen(false)} />
      <RulesOddsModal
        open={rulesOpen}
        caps={state.caps}
        luckMultiplier={getActiveLuckMultiplier(state, Date.now())}
        onClose={() => setRulesOpen(false)}
      />

      {/* Bankruptcy Progress Wipe Modal */}
      {wipeInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wipe-modal-title"
          className="pointer-events-auto fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div className="cartoon-panel rounded-3xl w-full max-w-[460px] p-6 text-center space-y-4 ring-4 ring-rose-500">
            <div className="font-display text-3xl font-bold text-rose-400" id="wipe-modal-title">
              EVICTED FROM THE ALLEY!
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              You hit <strong>0 Bottle Caps {MAX_BAILOUTS_BEFORE_WIPE} times</strong>! Bandit
              Benny cleared the chalkboard and wiped your entire progress back to Level 1.
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="cartoon-card rounded-xl p-2.5">
                <div className="text-slate-400">Lost Level</div>
                <div className="font-mono-num text-base font-bold text-rose-300 mt-0.5">
                  Lv.{wipeInfo.previousLevel}
                </div>
              </div>
              <div className="cartoon-card rounded-xl p-2.5">
                <div className="text-slate-400">Lost Plays</div>
                <div className="font-mono-num text-base font-bold text-rose-300 mt-0.5">
                  {wipeInfo.previousBets}
                </div>
              </div>
              <div className="cartoon-card rounded-xl p-2.5">
                <div className="text-slate-400">Lost Badges</div>
                <div className="font-mono-num text-base font-bold text-rose-300 mt-0.5">
                  {wipeInfo.previousAchievementsCount}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setWipeInfo(null);
              }}
              className="cartoon-btn w-full bg-amber-400 hover:bg-amber-300 text-[#140F1D] rounded-2xl px-6 py-3 min-h-[48px] font-display text-lg font-bold"
            >
              Start Fresh · Level 1 ({STARTING_CAPS} Caps)
            </button>
          </div>
        </div>
      )}
      {/* Full-Screen Benny Jumpscare Overlay */}
      <AnimatePresence>
        {jumpscareOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              backgroundColor: [
                'rgba(185, 28, 28, 0.72)',
                'rgba(10, 0, 5, 0.85)',
                'rgba(225, 29, 72, 0.78)',
                'rgba(10, 0, 5, 0.88)',
              ],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, repeat: 1 }}
            onClick={() => setJumpscareOpen(false)}
            className="pointer-events-auto fixed inset-0 z-[70] flex flex-col items-center justify-center p-4"
            aria-live="assertive"
          >
            <motion.div
              initial={{ scale: 0.25, rotate: -10 }}
              animate={{
                scale: [0.3, 1.25, 1.12, 1.22, 1.1],
                x: [0, -18, 18, -14, 14, -8, 8, 0],
                y: [0, 12, -14, 10, -10, 6, -6, 0],
                rotate: [0, -4, 4, -3, 3, 0],
              }}
              transition={{ duration: 0.85, ease: 'easeOut' }}
              className="flex flex-col items-center text-center"
            >
              <svg
                viewBox="0 0 220 200"
                className="w-64 h-64 sm:w-80 sm:h-80 drop-shadow-[0_0_32px_rgba(244,63,94,0.9)]"
                aria-hidden="true"
              >
                <polygon points="34,76 46,16 86,58" fill="#1E293B" stroke="#000" strokeWidth="6" />
                <polygon points="186,76 174,16 134,58" fill="#1E293B" stroke="#000" strokeWidth="6" />
                <ellipse cx="110" cy="100" rx="84" ry="68" fill="#334155" stroke="#000" strokeWidth="7" />
                <ellipse cx="76" cy="86" rx="30" ry="22" fill="#09060D" />
                <ellipse cx="144" cy="86" rx="30" ry="22" fill="#09060D" />
                <rect x="86" y="74" width="48" height="22" fill="#09060D" />
                <circle cx="76" cy="86" r="14" fill="#FF1E42" />
                <circle cx="144" cy="86" r="14" fill="#FF1E42" />
                <circle cx="76" cy="86" r="4.5" fill="#FFFFFF" />
                <circle cx="144" cy="86" r="4.5" fill="#FFFFFF" />
                <line x1="48" y1="62" x2="94" y2="78" stroke="#000" strokeWidth="8" strokeLinecap="round" />
                <line x1="172" y1="62" x2="126" y2="78" stroke="#000" strokeWidth="8" strokeLinecap="round" />
                <ellipse cx="110" cy="136" rx="40" ry="26" fill="#090005" stroke="#F43F5E" strokeWidth="5" />
                <polygon points="82,116 90,116 86,133" fill="#F8FAFC" />
                <polygon points="98,114 106,114 102,134" fill="#F8FAFC" />
                <polygon points="114,114 122,114 118,134" fill="#F8FAFC" />
                <polygon points="130,116 138,116 134,133" fill="#F8FAFC" />
                <polygon points="86,156 94,156 90,141" fill="#F8FAFC" />
                <polygon points="106,158 114,158 110,140" fill="#F8FAFC" />
                <polygon points="126,156 134,156 130,141" fill="#F8FAFC" />
              </svg>
              <div className="font-display text-3xl sm:text-5xl font-extrabold text-rose-400 tracking-wider drop-shadow-[0_4px_0_#000]">
                DON&apos;T POKE BENNY!!
              </div>
              <div className="mt-1 font-mono-num text-lg sm:text-2xl font-extrabold text-amber-300 drop-shadow-[0_3px_0_#000]">
                -100x BAD LUCK CURSED!
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
