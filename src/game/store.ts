import {
  BENNY_CURSE_LIFT_COST,
  BENNY_CURSE_MULTIPLIER,
  MAX_BAILOUTS_BEFORE_WIPE,
  RACCOON_LUCK_TAP_TARGET,
  RACCOON_LUCK_TAP_WINDOW_MS,
  ZERO_CAP_BAILOUT,
  claimDailyBonus,
  createDefaultState,
  getActiveLuckMultiplier,
  getActiveMultiplier,
  getCasinoTierForLevel,
  isBennyCursed,
  isFrenzyActive,
  recordRoundOutcome,
  resolveZeroCapState,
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

export interface BankruptcyWipeInfo {
  id: number;
  previousLevel: number;
  previousBets: number;
  previousBestStreak: number;
  previousAchievementsCount: number;
}

type Listener = (state: PlayerProgressState) => void;
type ToastListener = (toast: ToastNotification) => void;
type DealerListener = (mood: DealerMood, line: string) => void;
type AllInListener = (amount: number) => void;
type WipeListener = (info: BankruptcyWipeInfo) => void;
type JumpscareListener = () => void;

class CasinoStore {
  private state: PlayerProgressState;
  private listeners = new Set<Listener>();
  private toastListeners = new Set<ToastListener>();
  private dealerListeners = new Set<DealerListener>();
  private allInListeners = new Set<AllInListener>();
  private wipeListeners = new Set<WipeListener>();
  private jumpscareListeners = new Set<JumpscareListener>();
  private toastCounter = 0;
  private wipeCounter = 0;
  private lastAllInAt = 0;
  private raccoonTapCount = 0;
  private lastRaccoonTapAt = 0;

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

  public subscribeWipe(listener: WipeListener): () => void {
    this.wipeListeners.add(listener);
    return () => {
      this.wipeListeners.delete(listener);
    };
  }

  public subscribeJumpscare(listener: JumpscareListener): () => void {
    this.jumpscareListeners.add(listener);
    return () => {
      this.jumpscareListeners.delete(listener);
    };
  }

  private emitBankruptcyWipe(prevState: PlayerProgressState): void {
    this.wipeCounter += 1;
    const info: BankruptcyWipeInfo = {
      id: this.wipeCounter,
      previousLevel: prevState.level,
      previousBets: prevState.stats.totalBets,
      previousBestStreak: prevState.stats.bestStreak,
      previousAchievementsCount: prevState.unlockedAchievements.length,
    };
    soundEngine.playLoss();
    this.setDealerMood(
      'loss',
      `${MAX_BAILOUTS_BEFORE_WIPE} STRIKES! You hit 0 Caps ${MAX_BAILOUTS_BEFORE_WIPE} times — Benny evicted you back to Level 1!`,
    );
    this.emitToast(
      `PROGRESS WIPED! (${MAX_BAILOUTS_BEFORE_WIPE}/${MAX_BAILOUTS_BEFORE_WIPE} Busts)`,
      `Hit 0 Caps ${MAX_BAILOUTS_BEFORE_WIPE} times! Level, XP & Achievements reset to Level 1.`,
      'pink',
    );
    for (const listener of this.wipeListeners) {
      listener(info);
    }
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
    if (screen !== 'title' && this.state.caps <= 0) {
      const prevState = this.state;
      const zeroRes = resolveZeroCapState({ ...this.state, activeScreen: screen });
      this.state = zeroRes.nextState;
      this.notify();
      if (zeroRes.progressWiped) {
        this.emitBankruptcyWipe(prevState);
      } else {
        const remaining = MAX_BAILOUTS_BEFORE_WIPE - zeroRes.bailoutsUsed;
        this.emitToast(
          `Bailout ${zeroRes.bailoutsUsed}/${MAX_BAILOUTS_BEFORE_WIPE} (+${ZERO_CAP_BAILOUT} Caps)`,
          remaining === 1
            ? 'FINAL WARNING! One more 0-Cap bust wipes ALL progress!'
            : `Benny tossed +${ZERO_CAP_BAILOUT} Caps! ${remaining} busts left before total wipe.`,
          remaining === 1 ? 'pink' : 'amber',
        );
      }
      return;
    }

    this.state = {
      ...this.state,
      activeScreen: screen,
    };
    this.notify();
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
    progressWiped: boolean;
    bailoutsUsed: number;
    newlyUnlocked: AchievementDefinition[];
  } {
    const nowMs = Date.now();
    const prevState = this.state;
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
      !result.progressWiped &&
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

    if (result.progressWiped) {
      this.emitBankruptcyWipe(prevState);
      return result;
    }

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
      const remaining = MAX_BAILOUTS_BEFORE_WIPE - result.bailoutsUsed;
      this.emitToast(
        `Dumpster Bailout (${result.bailoutsUsed}/${MAX_BAILOUTS_BEFORE_WIPE})`,
        remaining === 1
          ? `+${ZERO_CAP_BAILOUT} Caps! FINAL WARNING: 1 more 0-Cap bust wipes ALL progress!`
          : `Out of Caps! Benny tossed +${ZERO_CAP_BAILOUT} Caps (${remaining} busts left before wipe).`,
        remaining === 1 ? 'pink' : 'amber',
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

  public buyBackBailout(): boolean {
    soundEngine.unlock();
    if (this.state.stats.bailoutsClaimed <= 0) return false;
    const cost = 250;
    if (this.state.caps < cost) {
      this.emitToast('Not Enough Caps', `Buying back a bailout costs ${cost} Caps!`, 'amber');
      return false;
    }
    this.state = {
      ...this.state,
      caps: this.state.caps - cost,
      stats: {
        ...this.state.stats,
        bailoutsClaimed: this.state.stats.bailoutsClaimed - 1,
      },
    };
    this.notify();
    soundEngine.playWin('big');
    this.emitToast(
      'Bailout Bought Back!',
      `Bandit Benny pardoned one zero-cap bust. Bailouts used: ${this.state.stats.bailoutsClaimed}/${MAX_BAILOUTS_BEFORE_WIPE}.`,
      'green',
    );
    this.setDealerMood('win', 'That heavy stack of caps cleared your alley record. Stay smart!');
    return true;
  }

  public getMultiplier(): number {
    return getActiveMultiplier(this.state, Date.now());
  }

  public getLuckMultiplier(): number {
    return getActiveLuckMultiplier(this.state, Date.now());
  }

  public registerRaccoonTap(): { tapCount: number; triggered: boolean } {
    soundEngine.unlock();
    const nowMs = Date.now();
    if (nowMs - this.lastRaccoonTapAt <= RACCOON_LUCK_TAP_WINDOW_MS) {
      this.raccoonTapCount += 1;
    } else {
      this.raccoonTapCount = 1;
    }
    this.lastRaccoonTapAt = nowMs;

    if (this.raccoonTapCount >= RACCOON_LUCK_TAP_TARGET) {
      this.raccoonTapCount = 0;
      this.state = {
        ...this.state,
        luckBoostEndsAt: 0,
        luckMultiplierOverride: BENNY_CURSE_MULTIPLIER,
      };
      this.notify();
      soundEngine.playJumpscare();
      for (const listener of this.jumpscareListeners) {
        listener();
      }
      this.setDealerMood(
        'loss',
        "DON'T POKE THE RACCOON!! -100x BAD LUCK CURSE ACTIVE!!",
      );
      this.emitToast(
        "BENNY'S CURSE! (-100x Bad Luck)",
        `You angered Bandit Benny! All game odds are cursed (-100x). Bribe ${BENNY_CURSE_LIFT_COST} Caps in HUD/Stats to lift it!`,
        'pink',
      );
      return { tapCount: RACCOON_LUCK_TAP_TARGET, triggered: true };
    }

    return { tapCount: this.raccoonTapCount, triggered: false };
  }

  public liftCurse(): boolean {
    soundEngine.unlock();
    if (!isBennyCursed(this.state)) return false;
    if (this.state.caps < BENNY_CURSE_LIFT_COST) {
      this.emitToast(
        'Not Enough Caps',
        `Benny demands ${BENNY_CURSE_LIFT_COST} Bottle Caps to lift the Bad Luck curse!`,
        'amber',
      );
      return false;
    }
    this.state = {
      ...this.state,
      caps: this.state.caps - BENNY_CURSE_LIFT_COST,
      luckMultiplierOverride: 1,
    };
    this.notify();
    soundEngine.playWin('small');
    this.emitToast(
      'Curse Lifted!',
      `Paid ${BENNY_CURSE_LIFT_COST} Caps to calm Bandit Benny. Odds are back to normal!`,
      'green',
    );
    this.setDealerMood('idle', 'Hmph. Alright, curse lifted — keep your paws to yourself!');
    return true;
  }

  public resetProgress(): void {
    soundEngine.unlock();
    const fresh = createDefaultState();
    this.state = {
      ...fresh,
      audio: { ...this.state.audio },
      activeScreen: this.state.activeScreen === 'title' ? 'title' : 'lobby',
    };
    this.notify();
    soundEngine.playClick();
    this.emitToast('Save Reset', 'Started a fresh stash of 500 Bottle Caps.', 'amber');
    this.setDealerMood('idle', 'Clean slate! Fresh Bottle Caps on the alley table.');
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
    const frenzyExpired = this.state.frenzyEndsAt > 0 && nowMs >= this.state.frenzyEndsAt;
    const luckExpired = this.state.luckBoostEndsAt > 0 && nowMs >= this.state.luckBoostEndsAt;
    if (frenzyExpired || luckExpired) {
      this.state = {
        ...this.state,
        frenzyMeter: frenzyExpired ? 0 : this.state.frenzyMeter,
        frenzyEndsAt: frenzyExpired ? 0 : this.state.frenzyEndsAt,
        luckBoostEndsAt: luckExpired ? 0 : this.state.luckBoostEndsAt,
      };
      this.notify();
    }
  }
}

export const casinoStore = new CasinoStore();
