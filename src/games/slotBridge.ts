import type { SlotSpinResult } from './slotDumpsterLogic';

export interface SlotUiSnapshot {
  bet: number;
  spinning: boolean;
  lastWin: number;
  lastSummary: string;
}

type UiListener = (snap: SlotUiSnapshot) => void;
type SpinHandler = (bet: number) => void;

class SlotBridge {
  private snapshot: SlotUiSnapshot = {
    bet: 10,
    spinning: false,
    lastWin: 0,
    lastSummary: 'Pick your bet and pull the lever!',
  };
  private uiListeners = new Set<UiListener>();
  private spinHandler: SpinHandler | null = null;

  public getSnapshot(): SlotUiSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: UiListener): () => void {
    this.uiListeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.uiListeners.delete(listener);
    };
  }

  private emit(): void {
    for (const l of this.uiListeners) {
      l(this.snapshot);
    }
  }

  public setBet(bet: number): void {
    if (this.snapshot.spinning) return;
    this.snapshot = { ...this.snapshot, bet };
    this.emit();
  }

  public registerSpinHandler(handler: SpinHandler | null): void {
    this.spinHandler = handler;
  }

  public requestSpin(): void {
    if (this.snapshot.spinning || !this.spinHandler) return;
    this.spinHandler(this.snapshot.bet);
  }

  public setSpinning(spinning: boolean): void {
    this.snapshot = { ...this.snapshot, spinning };
    this.emit();
  }

  public setOutcome(result: SlotSpinResult): void {
    let summary = 'No match this pull — try again!';
    if (result.isJackpot) {
      summary = `JACKPOT! Won ${result.totalPayout} Bottle Caps!`;
    } else if (result.totalPayout > 0) {
      const topHit = result.hits[0];
      summary = `Won ${result.totalPayout} Caps (${result.hits.length} line${result.hits.length > 1 ? 's' : ''}${topHit ? ` · ${topHit.symbol.name}` : ''})!`;
    }
    this.snapshot = {
      ...this.snapshot,
      spinning: false,
      lastWin: result.totalPayout,
      lastSummary: summary,
    };
    this.emit();
  }
}

export const slotBridge = new SlotBridge();
