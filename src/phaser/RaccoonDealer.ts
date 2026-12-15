import Phaser from 'phaser';
import { soundEngine } from '../audio/soundEngine';
import { isRaccoonLuckActive } from '../game/progression';
import { casinoStore } from '../game/store';
import type { DealerMood } from '../game/types';

const INK = 0x140f1d;

export class RaccoonDealer extends Phaser.GameObjects.Container {
  private luckAura: Phaser.GameObjects.Graphics;
  private bodyGroup: Phaser.GameObjects.Container;
  private tail: Phaser.GameObjects.Graphics;
  private eyesGfx: Phaser.GameObjects.Graphics;
  private mouthGfx: Phaser.GameObjects.Graphics;
  private leftPaw: Phaser.GameObjects.Graphics;
  private rightPaw: Phaser.GameObjects.Graphics;
  private bubbleContainer: Phaser.GameObjects.Container;
  private bubbleBg: Phaser.GameObjects.Graphics;
  private bubbleText: Phaser.GameObjects.Text;
  private idleTween: Phaser.Tweens.Tween | null = null;
  private tailTween: Phaser.Tweens.Tween | null = null;
  private auraTween: Phaser.Tweens.Tween | null = null;
  private hideBubbleTimer: Phaser.Time.TimerEvent | null = null;
  private unsubscribeStore: (() => void) | null = null;
  private bubbleSide: 'top' | 'left' = 'top';

  constructor(scene: Phaser.Scene, x: number, y: number, scale = 1) {
    super(scene, x, y);
    this.setScale(scale);

    // Golden luck halo behind Benny when 10x Raccoon Luck is active
    this.luckAura = scene.add.graphics();
    this.luckAura.fillStyle(0xfacc15, 0.22);
    this.luckAura.fillCircle(0, 6, 86);
    this.luckAura.lineStyle(4, 0x4ade80, 0.75);
    this.luckAura.strokeCircle(0, 6, 86);
    this.luckAura.setVisible(false);
    this.add(this.luckAura);

    this.bodyGroup = scene.add.container(0, 0);
    this.add(this.bodyGroup);

    // Bushy ringed tail behind body
    this.tail = scene.add.graphics();
    this.drawTail();
    this.tail.setPosition(-38, 36);
    this.bodyGroup.add(this.tail);

    // Torso & Detailed Velvet Waistcoat + Gold Watch Chain
    const torso = scene.add.graphics();
    torso.fillStyle(0x64748b, 1);
    torso.lineStyle(4, INK, 1);
    torso.fillRoundedRect(-44, 0, 88, 88, 26);
    torso.strokeRoundedRect(-44, 0, 88, 88, 26);

    // Velvet waistcoat with cel shading
    torso.fillStyle(0xbe123c, 1);
    torso.fillRoundedRect(-37, 12, 74, 68, 18);
    torso.fillStyle(0x9f1239, 1);
    torso.fillRect(0, 14, 34, 64);
    torso.strokeRoundedRect(-37, 12, 74, 68, 18);

    // Gold pocket-watch chain & buttons
    torso.lineStyle(2.5, 0xfacc15, 1);
    torso.beginPath();
    torso.moveTo(-24, 52);
    torso.lineTo(-10, 62);
    torso.lineTo(4, 56);
    torso.strokePath();
    torso.fillStyle(0xfacc15, 1);
    torso.lineStyle(2, INK, 1);
    torso.fillCircle(0, 40, 3.5);
    torso.strokeCircle(0, 40, 3.5);
    torso.fillCircle(0, 56, 3.5);
    torso.strokeCircle(0, 56, 3.5);

    // Crisp shirt collar & shiny gold bowtie
    torso.fillStyle(0xf8fafc, 1);
    torso.lineStyle(3.5, INK, 1);
    torso.fillTriangle(-16, 12, 16, 12, 0, 32);
    torso.strokeTriangle(-16, 12, 16, 12, 0, 32);
    torso.fillStyle(0xfacc15, 1);
    torso.fillTriangle(0, 20, -15, 12, -15, 28);
    torso.strokeTriangle(0, 20, -15, 12, -15, 28);
    torso.fillTriangle(0, 20, 15, 12, 15, 28);
    torso.strokeTriangle(0, 20, 15, 12, 15, 28);
    torso.fillCircle(0, 20, 5);
    torso.strokeCircle(0, 20, 5);
    this.bodyGroup.add(torso);

    // Head with cel shading, ears, tufts & emerald dealer visor
    const head = scene.add.graphics();
    head.fillStyle(0x475569, 1);
    head.lineStyle(4, INK, 1);
    head.fillTriangle(-44, -40, -34, -78, -12, -52);
    head.strokeTriangle(-44, -40, -34, -78, -12, -52);
    head.fillTriangle(44, -40, 34, -78, 12, -52);
    head.strokeTriangle(44, -40, 34, -78, 12, -52);

    head.fillStyle(0xfda4af, 1);
    head.fillTriangle(-38, -44, -32, -67, -18, -51);
    head.fillTriangle(38, -44, 32, -67, 18, -51);

    head.fillStyle(0x94a3b8, 1);
    head.fillEllipse(0, -28, 98, 76);
    head.strokeEllipse(0, -28, 98, 76);
    // Soft highlight on forehead
    head.fillStyle(0xcbd5e1, 0.55);
    head.fillEllipse(-10, -48, 42, 16);

    // White fluffy cheeks
    head.fillStyle(0xf8fafc, 1);
    head.fillEllipse(-24, -12, 36, 22);
    head.fillEllipse(24, -12, 36, 22);

    // Bandit mask
    head.fillStyle(0x1e293b, 1);
    head.lineStyle(3, INK, 1);
    head.fillEllipse(-20, -30, 35, 25);
    head.strokeEllipse(-20, -30, 35, 25);
    head.fillEllipse(20, -30, 35, 25);
    head.strokeEllipse(20, -30, 35, 25);
    head.fillRect(-14, -36, 28, 12);

    // Snout & shiny nose
    head.fillStyle(0xf8fafc, 1);
    head.fillEllipse(0, -14, 31, 21);
    head.strokeEllipse(0, -14, 31, 21);
    head.fillStyle(INK, 1);
    head.fillEllipse(0, -19, 13, 9);
    head.fillStyle(0xffffff, 0.7);
    head.fillCircle(-3, -21, 2);

    // Dealer visor with golden bottle-cap pin
    head.fillStyle(0x15803d, 1);
    head.lineStyle(3.5, INK, 1);
    head.fillRoundedRect(-27, -69, 54, 16, 7);
    head.strokeRoundedRect(-27, -69, 54, 16, 7);
    head.fillStyle(0x4ade80, 0.78);
    head.fillRoundedRect(-31, -57, 62, 10, 5);
    head.strokeRoundedRect(-31, -57, 62, 10, 5);
    head.fillStyle(0xfacc15, 1);
    head.lineStyle(2, INK, 1);
    head.fillCircle(0, -61, 5);
    head.strokeCircle(0, -61, 5);
    this.bodyGroup.add(head);

    this.eyesGfx = scene.add.graphics();
    this.mouthGfx = scene.add.graphics();
    this.bodyGroup.add(this.eyesGfx);
    this.bodyGroup.add(this.mouthGfx);

    // Paws holding a shiny bottle cap
    this.leftPaw = scene.add.graphics();
    this.leftPaw.fillStyle(0x334155, 1);
    this.leftPaw.lineStyle(3.5, INK, 1);
    this.leftPaw.fillCircle(0, 0, 13);
    this.leftPaw.strokeCircle(0, 0, 13);
    this.leftPaw.setPosition(-45, 42);
    this.bodyGroup.add(this.leftPaw);

    this.rightPaw = scene.add.graphics();
    this.rightPaw.fillStyle(0x334155, 1);
    this.rightPaw.lineStyle(3.5, INK, 1);
    this.rightPaw.fillCircle(0, 0, 13);
    this.rightPaw.strokeCircle(0, 0, 13);
    this.rightPaw.fillStyle(0xf59e0b, 1);
    this.rightPaw.lineStyle(2, INK, 1);
    this.rightPaw.fillCircle(4, -8, 7);
    this.rightPaw.strokeCircle(4, -8, 7);
    this.rightPaw.setPosition(45, 42);
    this.bodyGroup.add(this.rightPaw);

    // Speech bubble
    this.bubbleContainer = scene.add.container(0, -120);
    this.bubbleBg = scene.add.graphics();
    this.bubbleText = scene.add
      .text(0, 0, '', {
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#140f1d',
        align: 'center',
        wordWrap: { width: 176 },
      })
      .setOrigin(0.5);
    this.bubbleContainer.add([this.bubbleBg, this.bubbleText]);
    this.bubbleContainer.setVisible(false);
    this.add(this.bubbleContainer);

    this.drawExpression('idle');
    this.startIdleAnimations();

    // Tap / pet Benny 20x quickly to unlock 10x Luck!
    this.setSize(128, 172);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => {
      const res = casinoStore.registerRaccoonTap();
      if (res.triggered) {
        this.triggerBennyJumpscare();
      } else {
        this.playTapReaction(res.tapCount);
      }
    });

    this.unsubscribeStore = casinoStore.subscribe((next) => {
      const luckOn = isRaccoonLuckActive(next, Date.now());
      this.setLuckAura(luckOn);
    });

    scene.add.existing(this);
  }

  private triggerBennyJumpscare(): void {
    if (!this.scene) return;
    const scene = this.scene;
    const { width, height } = scene.scale;

    soundEngine.playLoss();
    scene.cameras.main?.shake(650, 0.035);
    scene.cameras.main?.flash(280, 255, 0, 0);

    this.setMood('loss', 'Noah Du Bastard');
    this.bodyGroup.setScale(2.35);
    scene.tweens.add({
      targets: this.bodyGroup,
      scaleX: 1.9,
      scaleY: 2.5,
      angle: { from: -8, to: 8 },
      duration: 85,
      yoyo: true,
      repeat: 4,
      onComplete: () => {
        if (this.bodyGroup?.scene) {
          scene.tweens.add({
            targets: this.bodyGroup,
            scale: 1,
            angle: 0,
            duration: 220,
            ease: 'Back.easeOut',
          });
        }
      },
    });

    const flash = scene.add.rectangle(width / 2, height / 2, width, height, 0x8b0000, 0.88)
      .setScrollFactor(0)
      .setDepth(10000);
    const title = scene.add.text(width / 2, height / 2, 'NOAH DU BASTARD', {
      fontFamily: '"Fredoka", sans-serif',
      fontSize: width < 600 ? '34px' : '64px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#250000',
      strokeThickness: 10,
      align: 'center',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(10001);

    scene.tweens.add({
      targets: [flash, title],
      alpha: { from: 1, to: 0 },
      duration: 1450,
      delay: 250,
      onComplete: () => {
        flash.destroy();
        title.destroy();
      },
    });
  }

  private setLuckAura(active: boolean): void {
    if (!this.luckAura || !this.scene) return;
    this.luckAura.setVisible(active);
    if (active && !this.auraTween) {
      this.auraTween = this.scene.tweens.add({
        targets: this.luckAura,
        scaleX: 1.09,
        scaleY: 1.09,
        alpha: 0.75,
        duration: 550,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else if (!active && this.auraTween) {
      this.auraTween.stop();
      this.auraTween = null;
      this.luckAura.setScale(1);
      this.luckAura.setAlpha(1);
    }
  }

  private playTapReaction(tapCount: number): void {
    soundEngine.playReelTick(Math.min(3, Math.floor(tapCount / 5)));
    if (this.scene) {
      this.scene.tweens.add({
        targets: [this.leftPaw, this.rightPaw],
        y: 26,
        duration: 90,
        yoyo: true,
      });
      this.scene.tweens.add({
        targets: this.bodyGroup,
        angle: tapCount % 2 === 0 ? 4 : -4,
        duration: 75,
        yoyo: true,
      });
    }
    if (tapCount === 10) {
      this.showBubble('Hehe, that tickles! Keep going...!');
    } else if (tapCount === 16) {
      this.showBubble('Whoa, almost at 20!!');
    }
  }

  private drawTail(): void {
    const g = this.tail;
    g.clear();
    g.fillStyle(0x64748b, 1);
    g.lineStyle(4, INK, 1);
    g.fillEllipse(-20, -14, 58, 26);
    g.strokeEllipse(-20, -14, 58, 26);
    g.fillStyle(0x1e293b, 1);
    g.fillRect(-38, -22, 9, 16);
    g.fillRect(-18, -24, 9, 19);
    g.fillRect(-1, -21, 7, 14);
  }

  private drawExpression(mood: DealerMood): void {
    this.eyesGfx.clear();
    this.mouthGfx.clear();

    if (mood === 'win' || mood === 'jackpot' || mood === 'frenzy') {
      this.eyesGfx.fillStyle(0xfef08a, 1);
      this.eyesGfx.lineStyle(2.5, INK, 1);
      this.eyesGfx.fillCircle(-20, -30, 8.5);
      this.eyesGfx.strokeCircle(-20, -30, 8.5);
      this.eyesGfx.fillCircle(20, -30, 8.5);
      this.eyesGfx.strokeCircle(20, -30, 8.5);

      this.eyesGfx.fillStyle(INK, 1);
      this.eyesGfx.fillCircle(-19, -30, 4);
      this.eyesGfx.fillCircle(21, -30, 4);

      this.mouthGfx.fillStyle(0xf43f5e, 1);
      this.mouthGfx.lineStyle(2.5, INK, 1);
      this.mouthGfx.beginPath();
      this.mouthGfx.arc(0, -10, 10, 0, Math.PI, false);
      this.mouthGfx.closePath();
      this.mouthGfx.fillPath();
      this.mouthGfx.strokePath();
    } else if (mood === 'loss') {
      this.eyesGfx.lineStyle(3, 0xf8fafc, 1);
      this.eyesGfx.lineBetween(-26, -34, -14, -28);
      this.eyesGfx.lineBetween(-26, -26, -14, -32);
      this.eyesGfx.lineBetween(26, -34, 14, -28);
      this.eyesGfx.lineBetween(26, -26, 14, -32);

      this.mouthGfx.lineStyle(2.5, INK, 1);
      this.mouthGfx.beginPath();
      this.mouthGfx.arc(0, -3, 7, Math.PI + 0.3, -0.3, false);
      this.mouthGfx.strokePath();
    } else {
      this.eyesGfx.fillStyle(0xf8fafc, 1);
      this.eyesGfx.fillCircle(-20, -30, 7.5);
      this.eyesGfx.fillCircle(20, -30, 7.5);
      this.eyesGfx.fillStyle(INK, 1);
      this.eyesGfx.fillCircle(-18, -30, 4.2);
      this.eyesGfx.fillCircle(22, -30, 4.2);
      this.eyesGfx.fillStyle(0xffffff, 1);
      this.eyesGfx.fillCircle(-16, -32, 1.8);
      this.eyesGfx.fillCircle(24, -32, 1.8);

      this.mouthGfx.lineStyle(2.5, INK, 1);
      this.mouthGfx.beginPath();
      this.mouthGfx.arc(0, -10, 7, 0.2, Math.PI - 0.2, false);
      this.mouthGfx.strokePath();
    }
  }

  private startIdleAnimations(): void {
    this.idleTween = this.scene.tweens.add({
      targets: this.bodyGroup,
      scaleY: 1.03,
      scaleX: 0.98,
      y: -3,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.tailTween = this.scene.tweens.add({
      targets: this.tail,
      angle: 14,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  public setMood(mood: DealerMood, line?: string): void {
    this.drawExpression(mood);

    this.scene.tweens.killTweensOf(this.bodyGroup);
    if (this.idleTween) {
      this.idleTween.stop();
      this.idleTween = null;
    }

    const bounceHeight = mood === 'jackpot' || mood === 'frenzy' ? -22 : mood === 'win' ? -14 : -6;
    this.bodyGroup.setScale(1.2, 0.8);
    this.scene.tweens.add({
      targets: this.bodyGroup,
      scaleX: 0.94,
      scaleY: 1.08,
      y: bounceHeight,
      duration: 140,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!this.scene) return;
        this.scene.tweens.add({
          targets: this.bodyGroup,
          scaleX: 1,
          scaleY: 1,
          y: 0,
          duration: 180,
          ease: 'Bounce.easeOut',
          onComplete: () => {
            if (!this.scene) return;
            this.startIdleAnimations();
          },
        });
      },
    });

    this.scene.tweens.add({
      targets: [this.leftPaw, this.rightPaw],
      y: mood === 'loss' ? 50 : 22,
      duration: 160,
      yoyo: true,
      repeat: mood === 'jackpot' ? 3 : 1,
    });

    if (line) {
      this.showBubble(line);
    }
  }

  public setBubbleSide(side: 'top' | 'left'): void {
    this.bubbleSide = side;
    if (side === 'left') {
      this.bubbleContainer.setPosition(-158, -28);
    } else {
      this.bubbleContainer.setPosition(0, -120);
    }
  }

  public showBubble(text: string): void {
    this.bubbleText.setText(text);
    const bounds = this.bubbleText.getBounds();
    const bw = Math.max(116, Math.min(200, bounds.width + 26));
    const bh = Math.max(40, bounds.height + 20);

    this.bubbleBg.clear();
    this.bubbleBg.fillStyle(0xfef9c3, 1);
    this.bubbleBg.lineStyle(3.5, INK, 1);
    this.bubbleBg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 14);
    this.bubbleBg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 14);
    if (this.bubbleSide === 'left') {
      this.bubbleBg.fillTriangle(bw / 2 - 2, -8, bw / 2 - 2, 8, bw / 2 + 12, 0);
      this.bubbleBg.strokeTriangle(bw / 2 - 2, -8, bw / 2 - 2, 8, bw / 2 + 12, 0);
    } else {
      this.bubbleBg.fillTriangle(-8, bh / 2 - 2, 8, bh / 2 - 2, 0, bh / 2 + 10);
      this.bubbleBg.strokeTriangle(-8, bh / 2 - 2, 8, bh / 2 - 2, 0, bh / 2 + 10);
    }

    this.bubbleContainer.setVisible(true);
    this.bubbleContainer.setScale(0.75);
    this.scene.tweens.add({
      targets: this.bubbleContainer,
      scale: 1,
      duration: 160,
      ease: 'Back.easeOut',
    });

    if (this.hideBubbleTimer) {
      this.hideBubbleTimer.remove(false);
    }
    this.hideBubbleTimer = this.scene.time.delayedCall(3400, () => {
      if (this.bubbleContainer.scene) {
        this.bubbleContainer.setVisible(false);
      }
    });
  }

  public override destroy(fromScene?: boolean): void {
    if (this.tailTween) this.tailTween.stop();
    if (this.idleTween) this.idleTween.stop();
    if (this.auraTween) this.auraTween.stop();
    if (this.hideBubbleTimer) this.hideBubbleTimer.remove(false);
    this.unsubscribeStore?.();
    this.unsubscribeStore = null;
    super.destroy(fromScene);
  }
}
