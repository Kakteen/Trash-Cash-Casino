import Phaser from 'phaser';
import { getCasinoTierForLevel } from '../game/progression';
import { casinoStore } from '../game/store';
import { drawAlleyBackdrop, ensureCartoonTextures } from './cartoonArt';
import { RaccoonDealer } from './RaccoonDealer';

export class TitleScene extends Phaser.Scene {
  private backdrop!: Phaser.GameObjects.Graphics;
  private dealer!: RaccoonDealer;
  private fireflies: Array<{ sprite: Phaser.GameObjects.Image; phase: number; speed: number }> = [];
  private unsubscribeStore: (() => void) | null = null;

  constructor() {
    super('TitleScene');
  }

  public create(): void {
    ensureCartoonTextures(this);
    const { width, height } = this.scale;

    this.backdrop = this.add.graphics();
    const tier = getCasinoTierForLevel(casinoStore.getState().level);
    drawAlleyBackdrop(this.backdrop, width, height, tier.id);

    // Ambient floating fireflies / golden bottle-cap glints
    for (let i = 0; i < 14; i++) {
      const sp = this.add
        .image(
          Phaser.Math.Between(40, Math.max(80, width - 40)),
          Phaser.Math.Between(40, Math.max(80, height - 120)),
          i % 3 === 0 ? 'cap_particle' : 'spark_particle',
        )
        .setScale(i % 3 === 0 ? 0.55 : 0.45)
        .setAlpha(0.55);
      this.fireflies.push({
        sprite: sp,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.1,
      });
    }

    this.dealer = new RaccoonDealer(this, width * 0.68, height * 0.62, 1.35);
    this.dealer.showBubble('Welcome to the alley! Caps only, kid.');
    this.layout(width, height);

    this.scale.on('resize', this.handleResize, this);

    this.unsubscribeStore = casinoStore.subscribe((state) => {
      if (state.activeScreen === 'lobby') {
        this.scene.start('LobbyScene');
      } else if (state.activeScreen === 'slot-dumpster') {
        this.scene.start('SlotDumpsterScene');
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.unsubscribeStore?.();
      this.unsubscribeStore = null;
      this.fireflies = [];
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(width: number, height: number): void {
    const tier = getCasinoTierForLevel(casinoStore.getState().level);
    drawAlleyBackdrop(this.backdrop, width, height, tier.id);
    const isPortrait = width < 768;
    if (isPortrait) {
      this.dealer.setPosition(width * 0.5, height * 0.34);
      this.dealer.setScale(0.95);
    } else {
      this.dealer.setPosition(width * 0.72, height * 0.6);
      this.dealer.setScale(1.38);
    }
  }

  public override update(time: number): void {
    const t = time * 0.001;
    for (const f of this.fireflies) {
      f.sprite.y += Math.sin(t * f.speed + f.phase) * 0.25;
      f.sprite.alpha = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2 + f.phase));
      f.sprite.rotation += 0.006;
    }
  }
}
