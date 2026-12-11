import {
  ZERO_CAP_BAILOUT,
  claimDailyBonus,
  createDefaultState,
  getActiveMultiplier,
  getCasinoTierForLevel,
  isFrenzyActive,
  recordRoundOutcome,
  sanitizeLoadedState,
} from './progression';
import { soundEngine } from '../audio/soundEngine';
import type { AchievementDefinition, DealerMood, PlayerProgressState } from './types';

const STORAGE_KEY = 'trash_cash_casino_v1';

export interface ToastNotification {
  id: number;
  title: string;
  detail: string;
  tone: 'gold' | 'green' | 'pink' | 'amber';
}

type Listener = (state: PlayerProgressState) => void;
type ToastListener = (toast: ToastNotification) => void;
type DealerListener = (mood: DealerMood, line: string) => void;
type AllInListener = (amount: number) => void;

class CasinoStore {
  private state: PlayerProgressState;
  private listeners = new Set<Listener>();
  private toastListeners = new Set<ToastListener>();
  private dealerListeners = new Set<DealerListener>();
  private allInListeners = new Set<AllInListener>();
  private toastCounter = 0;
  private lastAllInAt = 0;

  constructor() {
    this.state = this.loadInitialState();
    this.syncBodyDataset();
    soundEngine.setMuted(this.state.audio.muted);
    soundEngine.setVolume(this.state.audio.volume);
  }

  private loadInitialState(): PlayerProgressState {
    let loaded = createDefaultState();
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          loaded = sanitizeLoadedState(JSON.parse(raw));
        }
      } catch {
        loaded = createDefaultState();
      }

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        loaded = { ...loaded, activeScreen: 'lobby' };
      } else if (loaded.activeScreen !== 'title' && loaded.activeScreen !== 'lobby') {
        // Boot cleanly on title or lobby depending on saved state
        loaded = { ...loaded, activeScreen: 'title' };
      } else {
        loaded = { ...loaded, activeScreen: 'title' };
      }
    }
    return loaded;
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota issues
    }
  }

  private syncBodyDataset(): void {
    if (typeof document === 'undefined') return;
    document.body.dataset.state = this.state.activeScreen === 'title' ? 'title' : 'playing';
    document.body.dataset.screen = this.state.activeScreen;
    document.body.dataset.tier = getCasinoTierForLevel(this.state.level).id;
  }

  private notify(): void {
    this.syncBodyDataset();
    this.persist();
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  public emitToast(
    title: string,
    detail: string,
    tone: ToastNotification['tone'] = 'gold',
  ): void {
    this.toastCounter += 1;
    const toast: ToastNotification = { id: this.toastCounter, title, detail, tone };
    for (const listener of this.toastListeners) {
      listener(toast);
    }
  }

  public setDealerMood(mood: DealerMood, line: string): void {
    for (const listener of this.dealerListeners) {
      listener(mood, line);
    }
  }

  public getState(): PlayerProgressState {
    return this.state;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribeToasts(listener: ToastListener): () => void {
    this.toastListeners.add(listener);
    return () => {
      this.toastListeners.delete(listener);
    };
  }

  public subscribeDealer(listener: DealerListener): () => void {
    this.dealerListeners.add(listener);
    return () => {
      this.dealerListeners.delete(listener);
    };
  }

  public subscribeAllIn(listener: AllInListener): () => void {
    this.allInListeners.add(listener);
    return () => {
      this.allInListeners.delete(listener);
    };
  }

  public triggerAllIn(amount: number): void {
    if (amount <= 0) return;
    this.lastAllInAt = Date.now();
    soundEngine.playAllIn();
    this.setDealerMood(
      'jackpot',
      `ALL IN FOR ${amount.toLocaleString()} CAPS!! LET’S RIDE!!`,
    );
    for (const listener of this.allInListeners) {
      listener(amount);
    }
  }

  public navigate(screen: string): void {
    soundEngine.unlock();
    const needsBailout = screen !== 'title' && this.state.caps <= 0;
    this.state = {
      ...this.state,
      caps: needsBailout ? ZERO_CAP_BAILOUT : this.state.caps,
      activeScreen: screen,
    };
    this.notify();
    if (needsBailout) {
      this.emitToast(
        'Dumpster Dive Bailout!',
        `Benny spotted your empty pockets and tossed +${ZERO_CAP_BAILOUT} Caps!`,
        'amber',
      );
    }
  }

  public placeBet(amount: number): boolean {
    const wager = Math.round(amount);
    if (wager <= 0 || this.state.caps < wager) return false;
    const wasAllIn = wager === this.state.caps;
    soundEngine.unlock();
    this.state = {
      ...this.state,
      caps: this.state.caps - wager,
    };
    this.notify();
    if (wasAllIn && Date.now() - this.lastAllInAt > 3500) {
      this.triggerAllIn(wager);
    }
    return true;
  }

  public completeRound(
    wager: number,
    payout: number,
    options?: { progressiveWon?: boolean; deferBailout?: boolean },
  ): {
    leveledUp: boolean;
    frenzyJustTriggered: boolean;
    bailoutTriggered: boolean;
    newlyUnlocked: AchievementDefinition[];
  } {
    const nowMs = Date.now();
    const prevTier = getCasinoTierForLevel(this.state.level);
    const result = recordRoundOutcome(this.state, {
      wager,
      payout,
      nowMs,
      progressiveWon: options?.progressiveWon,
      deferBailout: options?.deferBailout,
    });

    // If Frenzy expired, reset meter to 0 when no longer active
    let finalState = result.nextState;
    if (
      !result.frenzyJustTriggered &&
      finalState.frenzyEndsAt > 0 &&
      !isFrenzyActive(finalState, nowMs)
    ) {
      finalState = {
        ...finalState,
        frenzyMeter: 0,
        frenzyEndsAt: 0,
      };
    }

    this.state = finalState;
    this.notify();

    if (result.frenzyJustTriggered) {
      soundEngine.playFrenzyStart();
      this.emitToast('TRASH FRENZY!', '2x payout multiplier active for 20 seconds!', 'pink');
      this.setDealerMood('frenzy', 'IT’S FRENZY TIME! DOUBLE CAPS FOR 20 SECONDS!');
    }

    if (result.leveledUp) {
      soundEngine.playLevelUp();
      const newTier = getCasinoTierForLevel(this.state.level);
      if (newTier.id !== prevTier.id) {
        this.emitToast(
          `CASINO UPGRADED: ${newTier.name}!`,
          `Reached Level ${this.state.level} — ${newTier.subtitle}`,
          'gold',
        );
      } else {
        this.emitToast(
          `Level ${this.state.level} Reached!`,
          'New alley games and bigger bonuses await.',
          'green',
        );
      }
    }

    if (result.bailoutTriggered) {
      this.emitToast(
        'Dumpster Dive Bailout!',
        `Out of Bottle Caps? Benny tossed you +${ZERO_CAP_BAILOUT} free Caps!`,
        'amber',
      );
    }

    for (const ach of result.newlyUnlocked) {
      this.emitToast(
        `Achievement: ${ach.title}`,
        `${ach.description} (+${ach.rewardCaps} Caps)`,
        'gold',
      );
    }

    return result;
  }

  public claimDaily(): boolean {
    soundEngine.unlock();
    const nowMs = Date.now();
    const res = claimDailyBonus(this.state, nowMs);
    if (!res.claimed) return false;
    this.state = res.nextState;
    this.notify();
    soundEngine.playLevelUp();
    this.emitToast('Daily Bonus Claimed!', `+${res.amount} Bottle Caps added to your stash.`, 'green');
    this.setDealerMood('win', `Fresh shiny caps for my favorite alley regular! (+${res.amount})`);
    for (const ach of res.newlyUnlocked) {
      this.emitToast(
        `Achievement: ${ach.title}`,
        `${ach.description} (+${ach.rewardCaps} Caps)`,
        'gold',
      );
    }
    return true;
  }

  public getMultiplier(): number {
    return getActiveMultiplier(this.state, Date.now());
  }

  public setMuted(muted: boolean): void {
    soundEngine.unlock();
    soundEngine.setMuted(muted);
    this.state = {
      ...this.state,
      audio: { ...this.state.audio, muted },
    };
    this.notify();
  }

  public setVolume(volume: number): void {
    soundEngine.unlock();
    const clamped = Math.max(0, Math.min(1, volume));
    soundEngine.setVolume(clamped);
    this.state = {
      ...this.state,
      audio: { ...this.state.audio, volume: clamped },
    };
    this.notify();
  }

  public tickFrenzyExpiration(): void {
    const nowMs = Date.now();
    if (this.state.frenzyEndsAt > 0 && nowMs >= this.state.frenzyEndsAt) {
      this.state = {
        ...this.state,
        frenzyMeter: 0,
        frenzyEndsAt: 0,
      };
      this.notify();
    }
  }
}

export const casinoStore = new CasinoStore();
