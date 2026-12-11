import Phaser from 'phaser';
import type { CasinoTierId } from '../game/types';
import type { SlotSymbolId } from '../games/slotDumpsterLogic';

const INK = 0x140f1d;

export function ensureCartoonTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('cap_particle')) {
    const g = scene.add.graphics();
    g.setVisible(false);
    // Crimped bottle cap
    g.fillStyle(0xf59e0b, 1);
    g.lineStyle(3, INK, 1);
    const cx = 20;
    const cy = 20;
    const teeth = 12;
    g.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const angle = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? 16 : 13;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillPath();
    g.strokePath();

    g.fillStyle(0xfef08a, 1);
    g.lineStyle(2, INK, 1);
    g.fillCircle(cx, cy, 9);
    g.strokeCircle(cx, cy, 9);

    g.fillStyle(0xd97706, 1);
    g.fillCircle(cx - 2, cy - 2, 2.5);
    g.generateTexture('cap_particle', 40, 40);
    g.destroy();
  }

  if (!scene.textures.exists('spark_particle')) {
    const g = scene.add.graphics();
    g.setVisible(false);
    g.fillStyle(0xfef08a, 1);
    g.lineStyle(2, INK, 1);
    g.beginPath();
    const cx = 14;
    const cy = 14;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 12 : 4.5;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillPath();
    g.strokePath();
    g.generateTexture('spark_particle', 28, 28);
    g.destroy();
  }

  const symbols: SlotSymbolId[] = [
    'tin_can',
    'fishbone',
    'banana',
    'pizza',
    'soda_cap',
    'diamond_bag',
    'lucky_raccoon',
  ];

  for (const sym of symbols) {
    const key = `sym_${sym}`;
    if (scene.textures.exists(key)) continue;
    drawSlotSymbolTexture(scene, sym, key);
  }
}

function drawSlotSymbolTexture(scene: Phaser.Scene, sym: SlotSymbolId, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  const w = 110;
  const h = 110;
  const cx = w / 2;
  const cy = h / 2;

  // Soft badge disc behind each symbol
  g.fillStyle(0x231a33, 0.75);
  g.lineStyle(3, 0x3b2c54, 1);
  g.fillRoundedRect(8, 8, w - 16, h - 16, 18);
  g.strokeRoundedRect(8, 8, w - 16, h - 16, 18);

  g.lineStyle(4, INK, 1);

  switch (sym) {
    case 'tin_can': {
      // Crushed cartoon tin can with label stripe
      g.fillStyle(0x94a3b8, 1);
      g.fillRoundedRect(31, 24, 48, 62, 8);
      g.strokeRoundedRect(31, 24, 48, 62, 8);

      g.fillStyle(0xef4444, 1);
      g.fillRect(32, 42, 46, 26);
      g.strokeRect(32, 42, 46, 26);

      g.fillStyle(0xe2e8f0, 1);
      g.fillEllipse(cx, 25, 46, 12);
      g.strokeEllipse(cx, 25, 46, 12);

      // Shine highlight
      g.lineStyle(3, 0xf8fafc, 0.85);
      g.lineBetween(40, 32, 40, 78);
      break;
    }

    case 'fishbone': {
      // Cartoon fishbone
      g.fillStyle(0xe2e8f0, 1);
      // Spine
      g.fillRoundedRect(24, 50, 56, 10, 4);
      g.strokeRoundedRect(24, 50, 56, 10, 4);
      // Ribs
      for (const rx of [40, 54, 68]) {
        g.fillRoundedRect(rx - 3, 35, 7, 40, 3);
        g.strokeRoundedRect(rx - 3, 35, 7, 40, 3);
      }
      // Head
      g.fillTriangle(18, 55, 36, 36, 36, 74);
      g.strokeTriangle(18, 55, 36, 36, 36, 74);
      // Tail
      g.fillTriangle(76, 55, 92, 37, 92, 73);
      g.strokeTriangle(76, 55, 92, 37, 92, 73);
      // Eye
      g.fillStyle(INK, 1);
      g.fillCircle(29, 52, 3.5);
      break;
    }

    case 'banana': {
      // Bright golden banana peel
      g.fillStyle(0xfacc15, 1);
      g.beginPath();
      g.moveTo(55, 22);
      g.lineTo(63, 28);
      g.lineTo(86, 74);
      g.lineTo(68, 82);
      g.lineTo(55, 56);
      g.lineTo(42, 84);
      g.lineTo(24, 72);
      g.lineTo(47, 28);
      g.closePath();
      g.fillPath();
      g.strokePath();

      // Middle peel flap
      g.fillStyle(0xfef08a, 1);
      g.fillTriangle(55, 34, 67, 74, 43, 74);
      g.strokeTriangle(55, 34, 67, 74, 43, 74);

      // Stem tip
      g.fillStyle(0x78350f, 1);
      g.fillRoundedRect(50, 17, 10, 10, 3);
      g.strokeRoundedRect(50, 17, 10, 10, 3);
      break;
    }

    case 'pizza': {
      // Cheesy alley pizza slice
      g.fillStyle(0xfde047, 1);
      g.fillTriangle(26, 34, 86, 34, 55, 88);
      g.strokeTriangle(26, 34, 86, 34, 55, 88);

      // Crust
      g.fillStyle(0xd97706, 1);
      g.fillRoundedRect(22, 24, 66, 14, 7);
      g.strokeRoundedRect(22, 24, 66, 14, 7);

      // Pepperoni
      g.fillStyle(0xef4444, 1);
      g.fillCircle(46, 48, 7);
      g.strokeCircle(46, 48, 7);
      g.fillCircle(64, 50, 6.5);
      g.strokeCircle(64, 50, 6.5);
      g.fillCircle(55, 67, 6);
      g.strokeCircle(55, 67, 6);
      break;
    }

    case 'soda_cap': {
      // Mint green crimped bottle cap
      g.fillStyle(0x10b981, 1);
      const teeth = 14;
      g.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const angle = (i * Math.PI) / teeth;
        const r = i % 2 === 0 ? 34 : 28;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.fillPath();
      g.strokePath();

      g.fillStyle(0x6ee7b7, 1);
      g.fillCircle(cx, cy, 20);
      g.strokeCircle(cx, cy, 20);

      g.fillStyle(0x047857, 1);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? 13 : 5.5;
        const sx = cx + Math.cos(a) * r;
        const sy = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(sx, sy);
        else g.lineTo(sx, sy);
      }
      g.closePath();
      g.fillPath();
      break;
    }

    case 'diamond_bag': {
      // Sparkling diamond trash bag
      g.fillStyle(0x38bdf8, 1);
      g.fillRoundedRect(26, 38, 58, 48, 22);
      g.strokeRoundedRect(26, 38, 58, 48, 22);
      // Tied top ears
      g.fillTriangle(55, 42, 34, 20, 52, 24);
      g.strokeTriangle(55, 42, 34, 20, 52, 24);
      g.fillTriangle(55, 42, 76, 20, 58, 24);
      g.strokeTriangle(55, 42, 76, 20, 58, 24);
      // Tie band
      g.fillStyle(0xfacc15, 1);
      g.fillRoundedRect(44, 34, 22, 8, 3);
      g.strokeRoundedRect(44, 34, 22, 8, 3);
      // Diamond facets inside bag
      g.fillStyle(0xe0f2fe, 1);
      g.fillTriangle(55, 48, 41, 62, 69, 62);
      g.fillTriangle(55, 78, 41, 62, 69, 62);
      break;
    }

    case 'lucky_raccoon': {
      // Golden Lucky 7 with Raccoon Mask & Ears!
      g.fillStyle(0xf472b6, 1);
      g.fillCircle(cx, cy, 35);
      g.strokeCircle(cx, cy, 35);

      // Cute ears
      g.fillStyle(0x64748b, 1);
      g.fillTriangle(24, 34, 32, 14, 46, 24);
      g.strokeTriangle(24, 34, 32, 14, 46, 24);
      g.fillTriangle(86, 34, 78, 14, 64, 24);
      g.strokeTriangle(86, 34, 78, 14, 64, 24);

      // Bold golden 7 shape
      g.fillStyle(0xfacc15, 1);
      g.beginPath();
      g.moveTo(35, 32);
      g.lineTo(77, 32);
      g.lineTo(77, 45);
      g.lineTo(54, 84);
      g.lineTo(40, 84);
      g.lineTo(61, 45);
      g.lineTo(35, 45);
      g.closePath();
      g.fillPath();
      g.strokePath();
      break;
    }
  }

  g.generateTexture(key, w, h);
  g.destroy();
}

export function drawAlleyBackdrop(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  tierId: CasinoTierId,
): void {
  g.clear();

  // Night sky gradient bands (no flat boring fill)
  const skyColors =
    tierId === 'palace'
      ? [0x1a0f2e, 0x261540, 0x351c4d]
      : tierId === 'speakeasy'
        ? [0x120e24, 0x1b1536, 0x251b47]
        : [0x0c101d, 0x13192b, 0x1b233a];

  g.fillStyle(skyColors[0], 1);
  g.fillRect(0, 0, width, height * 0.4);
  g.fillStyle(skyColors[1], 1);
  g.fillRect(0, height * 0.35, width, height * 0.35);
  g.fillStyle(skyColors[2], 1);
  g.fillRect(0, height * 0.65, width, height * 0.35);

  // Crescent Moon
  const moonX = width * 0.82;
  const moonY = height * 0.16;
  g.fillStyle(0xfef08a, 0.15);
  g.fillCircle(moonX, moonY, 56);
  g.fillStyle(0xfef9c3, 1);
  g.lineStyle(3, INK, 1);
  g.fillCircle(moonX, moonY, 30);
  g.strokeCircle(moonX, moonY, 30);
  g.fillStyle(skyColors[0], 1);
  g.fillCircle(moonX + 12, moonY - 6, 25);

  // Distant alley rooftops & silhouettes
  g.fillStyle(0x090d16, 1);
  g.lineStyle(3, INK, 1);
  const roofCount = Math.ceil(width / 130) + 1;
  for (let i = 0; i < roofCount; i++) {
    const bx = i * 130 - 15;
    const bh = 150 + ((i * 53) % 95);
    const by = height * 0.64 - bh;
    g.fillRect(bx, by, 134, bh + 60);
    g.strokeRect(bx, by, 134, bh + 60);

    // Warm apartment windows
    g.fillStyle(i % 3 === 0 ? 0xfbbf24 : 0x1e293b, 0.85);
    g.fillRect(bx + 22, by + 28, 22, 28);
    g.fillStyle(i % 2 === 0 ? 0x1e293b : 0xf59e0b, 0.7);
    g.fillRect(bx + 76, by + 56, 22, 28);
    g.fillStyle(0x090d16, 1);
  }

  // Left & Right Brick Alley Walls
  const wallW = Math.max(54, Math.min(180, width * 0.14));
  const brickColor =
    tierId === 'palace' ? 0x4a253a : tierId === 'speakeasy' ? 0x3b2339 : 0x2d2438;
  g.fillStyle(brickColor, 1);
  g.lineStyle(4, INK, 1);
  g.fillRect(0, height * 0.12, wallW, height * 0.88);
  g.strokeRect(0, height * 0.12, wallW, height * 0.88);
  g.fillRect(width - wallW, height * 0.12, wallW, height * 0.88);
  g.strokeRect(width - wallW, height * 0.12, wallW, height * 0.88);

  // Brick lines
  g.lineStyle(2, 0x1b1426, 0.8);
  for (let row = 0; row < 12; row++) {
    const y = height * 0.16 + row * 48;
    if (y > height * 0.85) break;
    g.lineBetween(0, y, wallW, y);
    g.lineBetween(width - wallW, y, width, y);
  }

  // Alley Cobblestone Ground
  const groundY = height * 0.68;
  g.fillStyle(tierId === 'palace' ? 0x3a182b : 0x1c192b, 1);
  g.lineStyle(4, INK, 1);
  g.fillRect(0, groundY, width, height - groundY);
  g.lineBetween(0, groundY, width, groundY);

  // Red carpet runner for Speakeasy / Golden Palace!
  if (tierId === 'speakeasy' || tierId === 'palace') {
    const carpetColor = tierId === 'palace' ? 0xdc2626 : 0x991b1b;
    const trimColor = tierId === 'palace' ? 0xfacc15 : 0xf59e0b;
    g.fillStyle(carpetColor, 1);
    g.lineStyle(4, INK, 1);
    g.beginPath();
    g.moveTo(width * 0.38, groundY);
    g.lineTo(width * 0.62, groundY);
    g.lineTo(width * 0.78, height);
    g.lineTo(width * 0.22, height);
    g.closePath();
    g.fillPath();
    g.strokePath();

    g.lineStyle(3, trimColor, 1);
    g.lineBetween(width * 0.39, groundY + 4, width * 0.24, height);
    g.lineBetween(width * 0.61, groundY + 4, width * 0.76, height);
  }

  // Tier Prop: Left Dumpster / Golden Throne Dumpster
  const dumpX = wallW + 14;
  const dumpY = groundY - 78;
  const dumpW = Math.min(130, width * 0.18);
  const dumpBodyColor =
    tierId === 'palace'
      ? 0xeab308
      : tierId === 'speakeasy'
        ? 0x7c3aed
        : tierId === 'shack'
          ? 0x0d9488
          : 0x15803d;
  const dumpLidColor =
    tierId === 'palace' ? 0xfef08a : tierId === 'speakeasy' ? 0x1e1b4b : 0x1e293b;

  if (width >= 480) {
    g.fillStyle(dumpBodyColor, 1);
    g.lineStyle(4, INK, 1);
    g.fillRoundedRect(dumpX, dumpY, dumpW, 82, 8);
    g.strokeRoundedRect(dumpX, dumpY, dumpW, 82, 8);
    // Lid
    g.fillStyle(dumpLidColor, 1);
    g.fillRoundedRect(dumpX - 6, dumpY - 14, dumpW + 12, 18, 6);
    g.strokeRoundedRect(dumpX - 6, dumpY - 14, dumpW + 12, 18, 6);
    // Rib lines
    g.lineStyle(3, INK, 0.55);
    g.lineBetween(dumpX + dumpW * 0.33, dumpY + 12, dumpX + dumpW * 0.33, dumpY + 72);
    g.lineBetween(dumpX + dumpW * 0.66, dumpY + 12, dumpX + dumpW * 0.66, dumpY + 72);
  }

  // Overhead String Lights for Tin Can Shack / Speakeasy / Palace
  if (tierId !== 'dumpster') {
    const bulbColors =
      tierId === 'palace'
        ? [0xfacc15, 0xfef08a, 0xf59e0b]
        : [0xf472b6, 0x38bdf8, 0xfacc15, 0x4ade80];
    g.lineStyle(3, INK, 1);
    const yTop = height * 0.14;
    const steps = 10;
    let prevX = wallW;
    let prevY = yTop;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = wallW + (width - wallW * 2) * t;
      const sag = Math.sin(t * Math.PI) * 34;
      const y = yTop + sag;
      g.lineStyle(3, INK, 1);
      g.lineBetween(prevX, prevY, x, y);

      if (i < steps) {
        const col = bulbColors[i % bulbColors.length];
        g.fillStyle(col, 0.25);
        g.fillCircle(x, y + 8, 16);
        g.fillStyle(col, 1);
        g.lineStyle(2.5, INK, 1);
        g.fillCircle(x, y + 8, 6.5);
        g.strokeCircle(x, y + 8, 6.5);
      }
      prevX = x;
      prevY = y;
    }
  }

  // Streetlamp light cone on right
  const lampX = width - wallW - 26;
  const lampTopY = groundY - 210;
  if (width >= 440) {
    g.fillStyle(0xfef08a, 0.09);
    g.fillTriangle(lampX, lampTopY + 16, lampX - 85, groundY + 40, lampX + 75, groundY + 40);
    g.lineStyle(6, INK, 1);
    g.lineBetween(lampX, groundY, lampX, lampTopY);
    g.fillStyle(0xfef08a, 1);
    g.lineStyle(3.5, INK, 1);
    g.fillCircle(lampX, lampTopY, 13);
    g.strokeCircle(lampX, lampTopY, 13);
  }
}
