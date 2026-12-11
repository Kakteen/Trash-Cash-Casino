import Phaser from 'phaser';
import { getCasinoTierForLevel } from '../game/progression';
import { casinoStore } from '../game/store';
import type { CasinoTierId, DealerMood } from '../game/types';
import { drawAlleyBackdrop, ensureCartoonTextures } from './cartoonArt';
import { RaccoonDealer } from './RaccoonDealer';

export class LobbyScene extends Phaser.Scene {
  private backdrop!: Phaser.GameObjects.Graphics;
  private dealer!: RaccoonDealer;
  private currentTierId: CasinoTierId = 'dumpster';
  private capEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private unsubscribeStore: (() => void) | null = null;
  private unsubscribeDealer: (() => void) | null = null;
  private unsubscribeAllIn: (() => void) | null = null;

  constructor() {
    super('LobbyScene');
  }

  public create(): void {
    ensureCartoonTextures(this);
    const { width, height } = this.scale;
    const state = casinoStore.getState();
    this.currentTierId = getCasinoTierForLevel(state.level).id;

    this.backdrop = this.add.graphics();
    drawAlleyBackdrop(this.backdrop, width, height, this.currentTierId);

    this.dealer = new RaccoonDealer(this, width * 0.14, height * 0.65, 1.05);
    this.dealer.showBubble('Pick a game, stack those Caps!');

    this.capEmitter = this.add.particles(0, 0, 'cap_particle', {
      x: { min: 40, max: Math.max(100, width - 40) },
      y: -20,
      lifespan: 2400,
      speedY: { min: 140, max: 280 },
      speedX: { min: -40, max: 40 },
      rotate: { min: 0, max: 360 },
      scale: { start: 0.7, end: 0.45 },
      emitting: false,
    });

    this.layout(width, height);
    this.scale.on('resize', this.handleResize, this);

    this.unsubscribeStore = casinoStore.subscribe((next) => {
      if (next.activeScreen === 'title') {
        this.scene.start('TitleScene');
        return;
      }
      if (next.activeScreen === 'slot-dumpster') {
        this.scene.start('SlotDumpsterScene');
        return;
      }
      const nextTier = getCasinoTierForLevel(next.level).id;
      if (nextTier !== this.currentTierId) {
        this.currentTierId = nextTier;
        drawAlleyBackdrop(this.backdrop, this.scale.width, this.scale.height, nextTier);
        this.capEmitter.explode(24);
        this.dealer.setMood('jackpot', 'WHOA! Look at our upgraded alley digs!');
      }
    });

    this.unsubscribeDealer = casinoStore.subscribeDealer((mood: DealerMood, line: string) => {
      if (this.dealer?.scene) {
        this.dealer.setMood(mood, line);
        if (mood === 'win' || mood === 'jackpot' || mood === 'frenzy') {
          this.capEmitter.explode(14);
        }
      }
    });

    this.unsubscribeAllIn = casinoStore.subscribeAllIn(() => {
      if (this.scene.isActive()) {
        this.cameras.main.shake(260, 0.009);
        this.capEmitter.explode(36);
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.unsubscribeStore?.();
      this.unsubscribeDealer?.();
      this.unsubscribeAllIn?.();
      this.unsubscribeStore = null;
      this.unsubscribeDealer = null;
      this.unsubscribeAllIn = null;
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(width: number, height: number): void {
    drawAlleyBackdrop(this.backdrop, width, height, this.currentTierId);
    const isPortrait = width < 768;
    if (isPortrait) {
      this.dealer.setPosition(width - 56, 128);
      this.dealer.setScale(0.56);
      this.dealer.setBubbleSide('left');
    } else {
      this.dealer.setPosition(112, height - 135);
      this.dealer.setScale(1.0);
      this.dealer.setBubbleSide('top');
    }
  }
}
