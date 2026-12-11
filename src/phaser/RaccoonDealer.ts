import Phaser from 'phaser';
import type { DealerMood } from '../game/types';

const INK = 0x140f1d;

export class RaccoonDealer extends Phaser.GameObjects.Container {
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
  private hideBubbleTimer: Phaser.Time.TimerEvent | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, scale = 1) {
    super(scene, x, y);
    this.setScale(scale);

    this.bodyGroup = scene.add.container(0, 0);
    this.add(this.bodyGroup);

    // Striped tail behind body
    this.tail = scene.add.graphics();
    this.drawTail();
    this.tail.setPosition(-38, 36);
    this.bodyGroup.add(this.tail);

    // Torso & Waistcoat
    const torso = scene.add.graphics();
    // Fur body
    torso.fillStyle(0x64748b, 1);
    torso.lineStyle(4, INK, 1);
    torso.fillRoundedRect(-42, 0, 84, 86, 26);
    torso.strokeRoundedRect(-42, 0, 84, 86, 26);
    // Crimson velvet dealer waistcoat
    torso.fillStyle(0xbe123c, 1);
    torso.fillRoundedRect(-36, 12, 72, 68, 18);
    torso.strokeRoundedRect(-36, 12, 72, 68, 18);
    // Crisp shirt collar & gold bowtie
    torso.fillStyle(0xf8fafc, 1);
    torso.fillTriangle(-16, 12, 16, 12, 0, 32);
    torso.strokeTriangle(-16, 12, 16, 12, 0, 32);
    torso.fillStyle(0xfacc15, 1);
    torso.fillTriangle(0, 20, -14, 12, -14, 28);
    torso.strokeTriangle(0, 20, -14, 12, -14, 28);
    torso.fillTriangle(0, 20, 14, 12, 14, 28);
    torso.strokeTriangle(0, 20, 14, 12, 14, 28);
    torso.fillCircle(0, 20, 4.5);
    torso.strokeCircle(0, 20, 4.5);
    this.bodyGroup.add(torso);

    // Head
    const head = scene.add.graphics();
    // Ears
    head.fillStyle(0x475569, 1);
    head.lineStyle(4, INK, 1);
    head.fillTriangle(-44, -40, -34, -76, -12, -52);
    head.strokeTriangle(-44, -40, -34, -76, -12, -52);
    head.fillTriangle(44, -40, 34, -76, 12, -52);
    head.strokeTriangle(44, -40, 34, -76, 12, -52);
    // Inner ears
    head.fillStyle(0xfda4af, 1);
    head.fillTriangle(-38, -44, -32, -66, -18, -51);
    head.fillTriangle(38, -44, 32, -66, 18, -51);
    // Cheeky round head
    head.fillStyle(0x94a3b8, 1);
    head.fillEllipse(0, -28, 96, 74);
    head.strokeEllipse(0, -28, 96, 74);
    // White cheeks
    head.fillStyle(0xf1f5f9, 1);
    head.fillEllipse(-22, -12, 34, 22);
    head.fillEllipse(22, -12, 34, 22);
    // Bandit eye mask
    head.fillStyle(0x1e293b, 1);
    head.lineStyle(3, INK, 1);
    head.fillEllipse(-20, -30, 34, 24);
    head.strokeEllipse(-20, -30, 34, 24);
    head.fillEllipse(20, -30, 34, 24);
    head.strokeEllipse(20, -30, 34, 24);
    head.fillRect(-14, -36, 28, 12);
    // Snout & shiny nose
    head.fillStyle(0xf8fafc, 1);
    head.lineStyle(3, INK, 1);
    head.fillEllipse(0, -14, 30, 20);
    head.strokeEllipse(0, -14, 30, 20);
    head.fillStyle(INK, 1);
    head.fillEllipse(0, -19, 13, 9);
    // Little dealer cap/visor
    head.fillStyle(0x15803d, 1);
    head.lineStyle(3.5, INK, 1);
    head.fillRoundedRect(-26, -68, 52, 16, 7);
    head.strokeRoundedRect(-26, -68, 52, 16, 7);
    head.fillStyle(0x4ade80, 0.7);
    head.fillRoundedRect(-30, -56, 60, 10, 5);
    head.strokeRoundedRect(-30, -56, 60, 10, 5);
    this.bodyGroup.add(head);

    this.eyesGfx = scene.add.graphics();
    this.mouthGfx = scene.add.graphics();
    this.bodyGroup.add(this.eyesGfx);
    this.bodyGroup.add(this.mouthGfx);

    // Paws
    this.leftPaw = scene.add.graphics();
    this.leftPaw.fillStyle(0x334155, 1);
    this.leftPaw.lineStyle(3.5, INK, 1);
    this.leftPaw.fillCircle(0, 0, 13);
    this.leftPaw.strokeCircle(0, 0, 13);
    this.leftPaw.setPosition(-44, 42);
    this.bodyGroup.add(this.leftPaw);

    this.rightPaw = scene.add.graphics();
    this.rightPaw.fillStyle(0x334155, 1);
    this.rightPaw.lineStyle(3.5, INK, 1);
    this.rightPaw.fillCircle(0, 0, 13);
    this.rightPaw.strokeCircle(0, 0, 13);
    this.rightPaw.setPosition(44, 42);
    this.bodyGroup.add(this.rightPaw);

    // Speech bubble
    this.bubbleContainer = scene.add.container(0, -118);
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
    scene.add.existing(this);
  }

  private drawTail(): void {
    const g = this.tail;
    g.clear();
    g.fillStyle(0x64748b, 1);
    g.lineStyle(4, INK, 1);
    g.fillEllipse(-18, -14, 54, 24);
    g.strokeEllipse(-18, -14, 54, 24);
    g.fillStyle(0x1e293b, 1);
    g.fillRect(-34, -22, 9, 16);
    g.fillRect(-16, -23, 9, 18);
  }

  private drawExpression(mood: DealerMood): void {
    this.eyesGfx.clear();
    this.mouthGfx.clear();

    if (mood === 'win' || mood === 'jackpot' || mood === 'frenzy') {
      // Big golden star-struck / happy eyes
      this.eyesGfx.fillStyle(0xfef08a, 1);
      this.eyesGfx.lineStyle(2.5, INK, 1);
      this.eyesGfx.fillCircle(-20, -30, 8.5);
      this.eyesGfx.strokeCircle(-20, -30, 8.5);
      this.eyesGfx.fillCircle(20, -30, 8.5);
      this.eyesGfx.strokeCircle(20, -30, 8.5);

      this.eyesGfx.fillStyle(INK, 1);
      this.eyesGfx.fillCircle(-19, -30, 4);
      this.eyesGfx.fillCircle(21, -30, 4);

      // Big grin
      this.mouthGfx.fillStyle(0xf43f5e, 1);
      this.mouthGfx.lineStyle(2.5, INK, 1);
      this.mouthGfx.beginPath();
      this.mouthGfx.arc(0, -10, 10, 0, Math.PI, false);
      this.mouthGfx.closePath();
      this.mouthGfx.fillPath();
      this.mouthGfx.strokePath();
    } else if (mood === 'loss') {
      // Sympathetic wince eyes
      this.eyesGfx.lineStyle(3, 0xf8fafc, 1);
      this.eyesGfx.lineBetween(-26, -34, -14, -28);
      this.eyesGfx.lineBetween(-26, -26, -14, -32);
      this.eyesGfx.lineBetween(26, -34, 14, -28);
      this.eyesGfx.lineBetween(26, -26, 14, -32);

      // Little squiggly frown
      this.mouthGfx.lineStyle(2.5, INK, 1);
      this.mouthGfx.beginPath();
      this.mouthGfx.arc(0, -3, 7, Math.PI + 0.3, -0.3, false);
      this.mouthGfx.strokePath();
    } else {
      // Bright mischievous eyes
      this.eyesGfx.fillStyle(0xf8fafc, 1);
      this.eyesGfx.fillCircle(-20, -30, 7.5);
      this.eyesGfx.fillCircle(20, -30, 7.5);
      this.eyesGfx.fillStyle(INK, 1);
      this.eyesGfx.fillCircle(-18, -30, 4.2);
      this.eyesGfx.fillCircle(22, -30, 4.2);
      this.eyesGfx.fillStyle(0xffffff, 1);
      this.eyesGfx.fillCircle(-16, -32, 1.8);
      this.eyesGfx.fillCircle(24, -32, 1.8);

      // Smirk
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

    // Squash-and-stretch reaction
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

    // Paw wave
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

  private bubbleSide: 'top' | 'left' = 'top';

  public setBubbleSide(side: 'top' | 'left'): void {
    this.bubbleSide = side;
    if (side === 'left') {
      this.bubbleContainer.setPosition(-158, -28);
    } else {
      this.bubbleContainer.setPosition(0, -118);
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
    if (this.hideBubbleTimer) this.hideBubbleTimer.remove(false);
    super.destroy(fromScene);
  }
}
