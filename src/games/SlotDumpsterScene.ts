import Phaser from 'phaser';
import { soundEngine } from '../audio/soundEngine';
import { getCasinoTierForLevel, isFrenzyActive } from '../game/progression';
import { casinoStore } from '../game/store';
import { drawAlleyBackdrop, ensureCartoonTextures } from '../phaser/cartoonArt';
import { RaccoonDealer } from '../phaser/RaccoonDealer';
import { slotBridge } from './slotBridge';
import {
  SLOT_PAYLINES,
  SLOT_SYMBOLS,
  spinDumpsterSlots,
  type SlotSpinResult,
  type SlotSymbolId,
} from './slotDumpsterLogic';

const INK = 0x140f1d;
const CELL_SIZE = 104;
const REEL_GAP = 14;
const REEL_COLS = 3;
const REEL_ROWS = 3;

interface ReelColumnState {
  container: Phaser.GameObjects.Container;
  sprites: Phaser.GameObjects.Image[];
  spinning: boolean;
  speed: number;
  targetSymbols: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  tickAccumulator: number;
}

export class SlotDumpsterScene extends Phaser.Scene {
  private backdrop!: Phaser.GameObjects.Graphics;
  private cabinetRoot!: Phaser.GameObjects.Container;
  private cabinetBg!: Phaser.GameObjects.Graphics;
  private leverHandle!: Phaser.GameObjects.Container;
  private marqueeText!: Phaser.GameObjects.Text;
  private frenzyBadgeText!: Phaser.GameObjects.Text;
  private reelsContainer!: Phaser.GameObjects.Container;
  private paylinesGfx!: Phaser.GameObjects.Graphics;
  private winBannerContainer!: Phaser.GameObjects.Container;
  private winBannerBg!: Phaser.GameObjects.Graphics;
  private winBannerText!: Phaser.GameObjects.Text;
  private dealer!: RaccoonDealer;
  private capEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;

  private reels: ReelColumnState[] = [];
  private isSpinning = false;
  private activeBet = 25;
  private spinStartedAt = 0;
  private reelsStoppedCount = 0;
  private spinTimers: number[] = [];
  private currentResult: SlotSpinResult | null = null;
  private unsubscribeStore: (() => void) | null = null;
  private unsubscribeAllIn: (() => void) | null = null;
  private winTween: Phaser.Tweens.Tween | null = null;

  constructor() {
    super('SlotDumpsterScene');
  }

  public create(): void {
    ensureCartoonTextures(this);
    const { width, height } = this.scale;

    this.backdrop = this.add.graphics();
    const tier = getCasinoTierForLevel(casinoStore.getState().level);
    drawAlleyBackdrop(this.backdrop, width, height, tier.id);

    this.cabinetRoot = this.add.container(width / 2, height / 2);
    this.cabinetBg = this.add.graphics();
    this.cabinetRoot.add(this.cabinetBg);

    // Pull lever on right side of cabinet
    this.leverHandle = this.add.container(210, -24);
    const leverStick = this.add.graphics();
    leverStick.lineStyle(10, INK, 1);
    leverStick.lineBetween(0, 48, 0, -58);
    leverStick.lineStyle(5, 0xcbd5e1, 1);
    leverStick.lineBetween(0, 46, 0, -56);
    const leverKnob = this.add.graphics();
    leverKnob.fillStyle(0xef4444, 1);
    leverKnob.lineStyle(4, INK, 1);
    leverKnob.fillCircle(0, -64, 18);
    leverKnob.strokeCircle(0, -64, 18);
    leverKnob.fillStyle(0xfca5a5, 0.9);
    leverKnob.fillCircle(-5, -69, 5);
    this.leverHandle.add([leverStick, leverKnob]);
    this.leverHandle.setSize(52, 140);
    this.leverHandle.setInteractive({ useHandCursor: true });
    this.leverHandle.on('pointerdown', () => {
      slotBridge.requestSpin();
    });
    this.cabinetRoot.add(this.leverHandle);

    // Draw cabinet body
    this.drawCabinetGeometry();

    // Marquee title
    this.marqueeText = this.add
      .text(0, -214, 'DUMPSTER JACKPOT', {
        fontFamily: '"Fredoka", sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#FEF08A',
        stroke: '#140F1D',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.cabinetRoot.add(this.marqueeText);

    this.frenzyBadgeText = this.add
      .text(0, -182, '5 PAYLINES · ALLEY ODDS', {
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#4ADE80',
      })
      .setOrigin(0.5);
    this.cabinetRoot.add(this.frenzyBadgeText);

    // Reels container (clipped via per-sprite crop/visibility)
    this.reelsContainer = this.add.container(0, 4);
    this.cabinetRoot.add(this.reelsContainer);

    this.buildReels();

    // Paylines overlay
    this.paylinesGfx = this.add.graphics();
    this.cabinetRoot.add(this.paylinesGfx);

    // Counting-up Win Banner
    this.winBannerContainer = this.add.container(0, 198);
    this.winBannerBg = this.add.graphics();
    this.winBannerText = this.add
      .text(0, 0, '', {
        fontFamily: '"Fredoka", sans-serif',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#FEF08A',
        stroke: '#140F1D',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.winBannerContainer.add([this.winBannerBg, this.winBannerText]);
    this.winBannerContainer.setVisible(false);
    this.cabinetRoot.add(this.winBannerContainer);

    // Raccoon Dealer
    this.dealer = new RaccoonDealer(this, width * 0.16, height * 0.6, 1.05);
    this.dealer.showBubble('Pull the lever! Watch for Lucky 7s!');

    // Particles
    this.capEmitter = this.add.particles(0, 0, 'cap_particle', {
      x: { min: 40, max: Math.max(100, width - 40) },
      y: -30,
      lifespan: 2200,
      speedY: { min: 190, max: 390 },
      speedX: { min: -90, max: 90 },
      gravityY: 220,
      rotate: { min: 0, max: 360 },
      scale: { start: 0.85, end: 0.5 },
      emitting: false,
    });

    this.sparkEmitter = this.add.particles(0, 0, 'spark_particle', {
      speed: { min: 80, max: 260 },
      angle: { min: 0, max: 360 },
      lifespan: 900,
      scale: { start: 0.9, end: 0 },
      emitting: false,
    });

    this.layout(width, height);
    this.scale.on('resize', this.handleResize, this);

    slotBridge.registerSpinHandler((bet) => {
      this.startSpin(bet);
    });

    this.unsubscribeStore = casinoStore.subscribe((next) => {
      if (next.activeScreen === 'title') {
        this.scene.start('TitleScene');
      } else if (next.activeScreen === 'lobby') {
        this.scene.start('LobbyScene');
      } else {
        const activeFrenzy = isFrenzyActive(next, Date.now());
        this.frenzyBadgeText.setText(
          activeFrenzy ? 'TRASH FRENZY ACTIVE · 2X PAYOUTS!' : '5 PAYLINES · ALLEY ODDS',
        );
        this.frenzyBadgeText.setColor(activeFrenzy ? '#F472B6' : '#4ADE80');
      }
    });

    this.unsubscribeAllIn = casinoStore.subscribeAllIn((amount) => {
      if (this.scene.isActive()) {
        this.cameras.main.shake(260, 0.01);
        this.capEmitter.explode(36);
        this.sparkEmitter.explode(24, this.cabinetRoot.x, this.cabinetRoot.y);
        this.dealer.setMood('jackpot', `ALL IN FOR ${amount.toLocaleString()} CAPS!!`);
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.clearSpinTimers();
      if (this.isSpinning && this.currentResult) {
        casinoStore.completeRound(this.activeBet, this.currentResult.totalPayout);
        this.currentResult = null;
        this.isSpinning = false;
      }
      this.scale.off('resize', this.handleResize, this);
      slotBridge.registerSpinHandler(null);
      slotBridge.setSpinning(false);
      this.unsubscribeStore?.();
      this.unsubscribeAllIn?.();
      this.unsubscribeStore = null;
      this.unsubscribeAllIn = null;
      this.reels = [];
    });
  }

  private drawCabinetGeometry(): void {
    const g = this.cabinetBg;
    g.clear();

    // 3D beveled drop shadow & cabinet depth rim
    g.fillStyle(0x0b3b1e, 1);
    g.lineStyle(5, INK, 1);
    g.fillRoundedRect(-190, -238, 400, 452, 26);
    g.strokeRoundedRect(-190, -238, 400, 452, 26);

    // Outer cartoon dumpster-slot chassis
    g.fillStyle(0x16a34a, 1);
    g.lineStyle(5, INK, 1);
    g.fillRoundedRect(-196, -246, 392, 446, 24);
    g.fillStyle(0x15803d, 1);
    g.fillRoundedRect(-188, -238, 376, 430, 20);
    g.strokeRoundedRect(-196, -246, 392, 446, 24);

    // Top marquee box with neon trim
    g.fillStyle(0x311042, 1);
    g.fillRoundedRect(-176, -234, 352, 68, 16);
    g.lineStyle(3, 0xfacc15, 0.9);
    g.strokeRoundedRect(-170, -228, 340, 56, 12);
    g.lineStyle(4, INK, 1);
    g.strokeRoundedRect(-176, -234, 352, 68, 16);

    // Marquee bulbs
    const bulbPositions: Array<[number, number]> = [];
    for (let x = -156; x <= 156; x += 26) {
      bulbPositions.push([x, -230]);
      bulbPositions.push([x, -170]);
    }
    bulbPositions.forEach(([bx, by], idx) => {
      g.fillStyle(idx % 2 === 0 ? 0xfef08a : 0xf472b6, 1);
      g.lineStyle(2, INK, 1);
      g.fillCircle(bx, by, 4);
      g.strokeCircle(bx, by, 4);
    });

    // Inner dark reel bay
    g.fillStyle(0x0d0917, 1);
    g.lineStyle(5, INK, 1);
    g.fillRoundedRect(-176, -158, 352, 336, 16);
    g.strokeRoundedRect(-176, -158, 352, 336, 16);

    // 3 individual reel column wells with glossy highlight
    const totalW = REEL_COLS * CELL_SIZE + (REEL_COLS - 1) * REEL_GAP;
    const startX = -totalW / 2;
    for (let c = 0; c < REEL_COLS; c++) {
      const rx = startX + c * (CELL_SIZE + REEL_GAP);
      g.fillStyle(0x1e1633, 1);
      g.lineStyle(3, 0x4c3a6e, 1);
      g.fillRoundedRect(rx, -148, CELL_SIZE, 316, 12);
      g.strokeRoundedRect(rx, -148, CELL_SIZE, 316, 12);
      g.fillStyle(0xffffff, 0.04);
      g.fillRoundedRect(rx + 4, -144, CELL_SIZE - 8, 42, 8);
    }

    // Metallic corner rivets
    for (const [rx, ry] of [
      [-182, -152],
      [182, -152],
      [-182, 184],
      [182, 184],
    ]) {
      g.fillStyle(0xcbd5e1, 1);
      g.lineStyle(2.5, INK, 1);
      g.fillCircle(rx, ry, 5);
      g.strokeCircle(rx, ry, 5);
    }

    // Lever mount socket
    g.fillStyle(0x64748b, 1);
    g.lineStyle(4, INK, 1);
    g.fillRoundedRect(190, 0, 36, 54, 10);
    g.strokeRoundedRect(190, 0, 36, 54, 10);
  }

  private buildReels(): void {
    const totalW = REEL_COLS * CELL_SIZE + (REEL_COLS - 1) * REEL_GAP;
    const startX = -totalW / 2 + CELL_SIZE / 2;
    const initialSymbols: SlotSymbolId[] = ['banana', 'lucky_raccoon', 'pizza'];

    for (let c = 0; c < REEL_COLS; c++) {
      const colX = startX + c * (CELL_SIZE + REEL_GAP);
      const colContainer = this.add.container(colX, 0);
      const sprites: Phaser.GameObjects.Image[] = [];

      // 4 symbols stacked vertically for seamless wrap scrolling; 4th hidden while idle
      for (let r = 0; r < 4; r++) {
        const symId = SLOT_SYMBOLS[(c * 2 + r) % SLOT_SYMBOLS.length].id;
        const img = this.add.image(0, (r - 1) * CELL_SIZE, `sym_${symId}`).setScale(0.88);
        if (r === 3) img.setVisible(false);
        colContainer.add(img);
        sprites.push(img);
      }

      this.reelsContainer.add(colContainer);
      this.reels.push({
        container: colContainer,
        sprites,
        spinning: false,
        speed: 0,
        targetSymbols: [
          initialSymbols[c],
          initialSymbols[(c + 1) % 3],
          initialSymbols[(c + 2) % 3],
        ],
        tickAccumulator: 0,
      });
    }
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(width: number, height: number): void {
    const tier = getCasinoTierForLevel(casinoStore.getState().level);
    drawAlleyBackdrop(this.backdrop, width, height, tier.id);

    const isPortrait = width < 768;
    const topHudReserve = 64;
    const bottomDockReserve = isPortrait ? 174 : 136;
    const availH = Math.max(280, height - topHudReserve - bottomDockReserve);
    const availW = Math.max(280, width - 24);

    if (isPortrait) {
      const cabScale = Math.min(availW / 455, availH / 520, 0.9);
      this.cabinetRoot.setScale(cabScale);
      this.cabinetRoot.setPosition(width / 2, topHudReserve + availH * 0.58);

      // Tucked cute raccoon peeking top-right above machine on portrait phone
      this.dealer.setScale(0.54);
      this.dealer.setPosition(width - 54, topHudReserve + 66);
      this.dealer.setBubbleSide('left');
    } else {
      const cabScale = Math.min((availW * 0.62) / 460, availH / 490, 1.06);
      this.cabinetRoot.setScale(cabScale);
      this.cabinetRoot.setPosition(width * 0.58, topHudReserve + availH * 0.5);

      this.dealer.setScale(1.1);
      this.dealer.setPosition(Math.max(120, width * 0.2), height * 0.57);
      this.dealer.setBubbleSide('top');
    }
  }

  private startSpin(bet: number): void {
    if (this.isSpinning) return;
    const preBetCaps = casinoStore.getState().caps;
    if (!casinoStore.placeBet(bet)) {
      soundEngine.playLoss();
      this.dealer.setMood('loss', 'Not enough Bottle Caps for that bet!');
      return;
    }

    this.clearSpinTimers();
    this.isSpinning = true;
    this.activeBet = bet;
    this.spinStartedAt = performance.now();
    this.reelsStoppedCount = 0;
    slotBridge.setSpinning(true);
    this.paylinesGfx.clear();
    this.winBannerContainer.setVisible(false);
    if (this.winTween) {
      this.winTween.stop();
      this.winTween = null;
    }

    soundEngine.playClick();
    this.dealer.setMood('excited', 'Spinning! Good luck, pal!');

    // Pull lever animation
    this.tweens.add({
      targets: this.leverHandle,
      scaleY: -0.75,
      y: 26,
      duration: 160,
      yoyo: true,
      ease: 'Back.easeOut',
    });

    // Determine Cap-scaled outcome up front using active multiplier (including Frenzy & Raccoon Luck)
    const mult = casinoStore.getMultiplier();
    const luckMult = casinoStore.getLuckMultiplier();
    const result = spinDumpsterSlots(bet, mult, Math.random, preBetCaps, luckMult);
    this.currentResult = result;

    // Spin all 3 reels
    this.reels.forEach((reel, idx) => {
      reel.spinning = true;
      reel.speed = 980 + idx * 120;
      reel.targetSymbols = result.grid[idx];
      reel.tickAccumulator = 0;
      reel.sprites.forEach((sp) => sp.setVisible(true));
    });

    // Wall-clock timers guarantee spins always stop & settle cleanly regardless of frame throttling
    const stopDelays = [520, 900, 1280];
    stopDelays.forEach((ms, idx) => {
      const id = window.setTimeout(() => {
        if (this.scene.isActive() && this.isSpinning) {
          this.stopReel(idx);
        }
      }, ms);
      this.spinTimers.push(id);
    });
  }

  private clearSpinTimers(): void {
    for (const id of this.spinTimers) {
      window.clearTimeout(id);
    }
    this.spinTimers = [];
  }

  private stopReel(idx: number): void {
    const reel = this.reels[idx];
    if (!reel || !reel.spinning) return;
    reel.spinning = false;
    this.reelsStoppedCount = Math.max(this.reelsStoppedCount, idx + 1);
    soundEngine.playReelStop(idx);

    // Snap sprites to exact target symbols for rows 0, 1, 2 (and hide buffer sprite 3)
    for (let r = 0; r < REEL_ROWS; r++) {
      const sym = reel.targetSymbols[r];
      reel.sprites[r].setTexture(`sym_${sym}`);
      reel.sprites[r].setCrop();
      reel.sprites[r].setVisible(true);
      reel.sprites[r].y = (r - 1) * CELL_SIZE;
    }
    reel.sprites[3].setVisible(false);
    reel.sprites[3].setCrop();
    reel.sprites[3].y = -2 * CELL_SIZE;

    // Overshoot bounce squash-and-stretch on reel stop
    reel.container.y = 14;
    this.tweens.add({
      targets: reel.container,
      y: 0,
      duration: 210,
      ease: 'Back.easeOut',
    });

    if (idx === REEL_COLS - 1) {
      const id = window.setTimeout(() => {
        if (this.scene.isActive() && this.isSpinning) {
          this.finalizeSpin();
        }
      }, 180);
      this.spinTimers.push(id);
    }
  }

  private finalizeSpin(): void {
    const result = this.currentResult;
    if (!result) {
      this.isSpinning = false;
      slotBridge.setSpinning(false);
      return;
    }

    const wager = this.activeBet;
    casinoStore.completeRound(wager, result.totalPayout);
    slotBridge.setOutcome(result);

    if (result.totalPayout > 0) {
      this.drawWinningPaylines(result);
      this.showWinCelebration(result);
    } else {
      soundEngine.playLoss();
      const quips = [
        'Oof, dumpster dust! Try another pull!',
        'So close! Next spin smells like caps!',
        'House takes that one. Shake it off!',
      ];
      this.dealer.setMood('loss', quips[Math.floor(Math.random() * quips.length)]);
    }

    this.isSpinning = false;
  }

  private drawWinningPaylines(result: SlotSpinResult): void {
    const g = this.paylinesGfx;
    g.clear();
    const totalW = REEL_COLS * CELL_SIZE + (REEL_COLS - 1) * REEL_GAP;
    const colXs = [
      -totalW / 2 + CELL_SIZE / 2,
      0,
      totalW / 2 - CELL_SIZE / 2,
    ];
    const rowYs = [-CELL_SIZE + 4, 4, CELL_SIZE + 4];
    const lineColors = [0xfacc15, 0x4ade80, 0x38bdf8, 0xf472b6, 0xfb923c];

    result.hits.forEach((hit, idx) => {
      const spec = SLOT_PAYLINES.find((p) => p.id === hit.lineId);
      if (!spec) return;
      const startCol = hit.matchCount === 3 ? 0 : (hit.matchStartCol ?? 0);
      const endCol = startCol + hit.matchCount - 1;
      const color = lineColors[(hit.lineId - 1) % lineColors.length];

      g.lineStyle(7, INK, 0.85);
      g.beginPath();
      g.moveTo(colXs[startCol], rowYs[spec.rows[startCol]]);
      for (let c = startCol + 1; c <= endCol; c++) {
        g.lineTo(colXs[c], rowYs[spec.rows[c]]);
      }
      g.strokePath();

      g.lineStyle(3.5, color, 1);
      g.beginPath();
      g.moveTo(colXs[startCol], rowYs[spec.rows[startCol]]);
      for (let c = startCol + 1; c <= endCol; c++) {
        g.lineTo(colXs[c], rowYs[spec.rows[c]]);
      }
      g.strokePath();

      // Bounce matching symbols
      for (let c = startCol; c <= endCol; c++) {
        const sp = this.reels[c]?.sprites[spec.rows[c]];
        if (sp) {
          this.tweens.add({
            targets: sp,
            scale: 1.04,
            duration: 180,
            delay: idx * 40,
            yoyo: true,
            repeat: 2,
          });
        }
      }
    });
  }

  private showWinCelebration(result: SlotSpinResult): void {
    const { totalPayout, isJackpot, isBigWin } = result;

    if (isJackpot) {
      soundEngine.playWin('jackpot');
      this.cameras.main.shake(380, 0.014);
      this.capEmitter.explode(48);
      this.sparkEmitter.explode(32, this.cabinetRoot.x, this.cabinetRoot.y);
      this.dealer.setMood('jackpot', `JACKPOT!! +${totalPayout} BOTTLE CAPS!!`);
    } else if (isBigWin) {
      soundEngine.playWin('big');
      this.cameras.main.shake(220, 0.008);
      this.capEmitter.explode(26);
      this.sparkEmitter.explode(18, this.cabinetRoot.x, this.cabinetRoot.y);
      this.dealer.setMood('jackpot', `BIG ALLEY HAUL! +${totalPayout} Caps!`);
    } else {
      soundEngine.playWin('small');
      this.capEmitter.explode(10);
      this.dealer.setMood('win', `Nice! +${totalPayout} shiny Bottle Caps!`);
    }

    // Counting-up banner
    this.winBannerContainer.setVisible(true);
    this.winBannerContainer.setScale(0.6);
    this.tweens.add({
      targets: this.winBannerContainer,
      scale: 1,
      duration: 200,
      ease: 'Back.easeOut',
    });

    const prefix = isJackpot ? 'JACKPOT! +' : '+';
    const counter = { val: 0 };
    this.winTween = this.tweens.add({
      targets: counter,
      val: totalPayout,
      duration: isJackpot ? 950 : 520,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        const current = Math.round(counter.val);
        const label = `${prefix}${current} CAPS!`;
        this.winBannerText.setText(label);
        const bw = Math.max(210, this.winBannerText.width + 44);
        this.winBannerBg.clear();
        this.winBannerBg.fillStyle(isJackpot ? 0xdb2777 : 0x15803d, 1);
        this.winBannerBg.lineStyle(4, INK, 1);
        this.winBannerBg.fillRoundedRect(-bw / 2, -26, bw, 52, 14);
        this.winBannerBg.strokeRoundedRect(-bw / 2, -26, bw, 52, 14);
      },
      onComplete: () => {
        soundEngine.playCapClink();
      },
    });
  }

  public override update(_time: number, delta: number): void {
    const dtMs = Math.min(delta, 50);
    const dt = dtMs / 1000;

    if (this.isSpinning) {
      const elapsed = performance.now() - this.spinStartedAt;
      const thresholds = [520, 900, 1280];
      while (
        this.reelsStoppedCount < REEL_COLS &&
        elapsed >= thresholds[this.reelsStoppedCount]
      ) {
        const stopIdx = this.reelsStoppedCount;
        this.stopReel(stopIdx);
      }
    }

    const windowHalfH = 152;
    const texSize = 110;
    const scale = 0.88;

    for (let i = 0; i < this.reels.length; i++) {
      const reel = this.reels[i];
      if (!reel.spinning) continue;

      const dy = reel.speed * dt;
      reel.tickAccumulator += dy;
      if (reel.tickAccumulator >= CELL_SIZE) {
        reel.tickAccumulator -= CELL_SIZE;
        if (i === 0) {
          soundEngine.playReelTick(Math.floor(Math.random() * 4));
        }
      }

      for (const sp of reel.sprites) {
        sp.y += dy;
        if (sp.y > 2 * CELL_SIZE) {
          sp.y -= 4 * CELL_SIZE;
          const randSym = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)].id;
          sp.setTexture(`sym_${randSym}`);
        }

        // Crisp WebGL-safe crop inside the reel window [-windowHalfH, +windowHalfH]
        const halfDraw = (texSize * scale) / 2;
        const topEdge = sp.y - halfDraw;
        const bottomEdge = sp.y + halfDraw;
        if (bottomEdge <= -windowHalfH || topEdge >= windowHalfH) {
          sp.setVisible(false);
        } else {
          sp.setVisible(true);
          const clipTopPx = Math.max(0, (-windowHalfH - topEdge) / scale);
          const clipBottomPx = Math.max(0, (bottomEdge - windowHalfH) / scale);
          const cropH = Math.max(1, texSize - clipTopPx - clipBottomPx);
          sp.setCrop(0, clipTopPx, texSize, cropH);
        }
      }
    }
  }
}
