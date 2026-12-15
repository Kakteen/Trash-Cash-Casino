import Phaser from 'phaser';
import type { CasinoTierId } from '../game/types';
import type { SlotSymbolId } from '../games/slotDumpsterLogic';

const INK = 0x140f1d;

export function ensureCartoonTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('cap_particle')) {
    const g = scene.add.graphics();
    g.setVisible(false);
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

  // Glossy beveled badge behind each symbol
  g.fillStyle(0x1b132b, 0.92);
  g.lineStyle(3, 0x4c3a6e, 1);
  g.fillRoundedRect(8, 8, w - 16, h - 16, 18);
  g.strokeRoundedRect(8, 8, w - 16, h - 16, 18);
  // Subtle top highlight arc
  g.fillStyle(0xffffff, 0.06);
  g.fillRoundedRect(12, 11, w - 24, 24, 10);

  g.lineStyle(4, INK, 1);

  switch (sym) {
    case 'tin_can': {
      g.fillStyle(0x94a3b8, 1);
      g.fillRoundedRect(31, 24, 48, 62, 8);
      g.strokeRoundedRect(31, 24, 48, 62, 8);
      g.fillStyle(0x64748b, 1);
      g.fillRect(62, 26, 15, 58);

      g.fillStyle(0xef4444, 1);
      g.fillRect(32, 42, 46, 26);
      g.strokeRect(32, 42, 46, 26);

      g.fillStyle(0xe2e8f0, 1);
      g.fillEllipse(cx, 25, 46, 12);
      g.strokeEllipse(cx, 25, 46, 12);

      g.lineStyle(3, 0xf8fafc, 0.9);
      g.lineBetween(40, 32, 40, 78);
      break;
    }

    case 'fishbone': {
      g.fillStyle(0xe2e8f0, 1);
      g.fillRoundedRect(24, 50, 56, 10, 4);
      g.strokeRoundedRect(24, 50, 56, 10, 4);
      for (const rx of [40, 54, 68]) {
        g.fillRoundedRect(rx - 3, 35, 7, 40, 3);
        g.strokeRoundedRect(rx - 3, 35, 7, 40, 3);
      }
      g.fillTriangle(18, 55, 36, 36, 36, 74);
      g.strokeTriangle(18, 55, 36, 36, 36, 74);
      g.fillTriangle(76, 55, 92, 37, 92, 73);
      g.strokeTriangle(76, 55, 92, 37, 92, 73);
      g.fillStyle(INK, 1);
      g.fillCircle(29, 52, 3.5);
      break;
    }

    case 'banana': {
      g.fillStyle(0xeab308, 1);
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

      g.fillStyle(0xfef08a, 1);
      g.fillTriangle(55, 34, 67, 74, 43, 74);
      g.strokeTriangle(55, 34, 67, 74, 43, 74);

      g.fillStyle(0x78350f, 1);
      g.fillRoundedRect(50, 17, 10, 10, 3);
      g.strokeRoundedRect(50, 17, 10, 10, 3);
      break;
    }

    case 'pizza': {
      g.fillStyle(0xfde047, 1);
      g.fillTriangle(26, 34, 86, 34, 55, 88);
      g.strokeTriangle(26, 34, 86, 34, 55, 88);

      g.fillStyle(0xd97706, 1);
      g.fillRoundedRect(22, 24, 66, 14, 7);
      g.strokeRoundedRect(22, 24, 66, 14, 7);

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
      g.fillStyle(0x0284c7, 1);
      g.fillRoundedRect(26, 38, 58, 48, 22);
      g.strokeRoundedRect(26, 38, 58, 48, 22);
      g.fillStyle(0x38bdf8, 1);
      g.fillRoundedRect(29, 40, 44, 40, 18);
      g.fillTriangle(55, 42, 34, 20, 52, 24);
      g.strokeTriangle(55, 42, 34, 20, 52, 24);
      g.fillTriangle(55, 42, 76, 20, 58, 24);
      g.strokeTriangle(55, 42, 76, 20, 58, 24);
      g.fillStyle(0xfacc15, 1);
      g.fillRoundedRect(44, 34, 22, 8, 3);
      g.strokeRoundedRect(44, 34, 22, 8, 3);
      g.fillStyle(0xe0f2fe, 1);
      g.fillTriangle(55, 48, 41, 62, 69, 62);
      g.fillTriangle(55, 78, 41, 62, 69, 62);
      break;
    }

    case 'lucky_raccoon': {
      g.fillStyle(0xec4899, 1);
      g.fillCircle(cx, cy, 35);
      g.strokeCircle(cx, cy, 35);
      g.fillStyle(0xf472b6, 1);
      g.fillCircle(cx - 4, cy - 4, 26);

      g.fillStyle(0x64748b, 1);
      g.fillTriangle(24, 34, 32, 14, 46, 24);
      g.strokeTriangle(24, 34, 32, 14, 46, 24);
      g.fillTriangle(86, 34, 78, 14, 64, 24);
      g.strokeTriangle(86, 34, 78, 14, 64, 24);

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

  // Multi-band twilight alley sky
  const skyPalette =
    tierId === 'palace'
      ? [0x1a0b2e, 0x261242, 0x3b1757, 0x4c1d5e]
      : tierId === 'speakeasy'
        ? [0x120c26, 0x1a1338, 0x26194a, 0x321f59]
        : tierId === 'shack'
          ? [0x0c1324, 0x131d36, 0x1c2847, 0x243054]
          : [0x090d1a, 0x10172b, 0x172038, 0x1f2844];

  skyPalette.forEach((col, i) => {
    const y = (height * 0.7 * i) / skyPalette.length;
    const h = (height * 0.7) / skyPalette.length + 8;
    g.fillStyle(col, 1);
    g.fillRect(0, y, width, h);
  });

  // Twinkling stars
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 197 + 41) % Math.max(100, width - 80)) + 40;
    const sy = ((i * 89 + 23) % Math.max(80, Math.floor(height * 0.42))) + 18;
    const size = i % 4 === 0 ? 2.6 : 1.5;
    g.fillStyle(i % 5 === 0 ? 0xfef08a : 0xe2e8f0, 0.75);
    g.fillCircle(sx, sy, size);
  }

  // Stylized drifting night clouds
  g.fillStyle(0xffffff, 0.04);
  for (const [cx, cy, cw] of [
    [width * 0.25, height * 0.18, 170],
    [width * 0.62, height * 0.13, 210],
  ]) {
    g.fillEllipse(cx, cy, cw, 34);
    g.fillEllipse(cx - cw * 0.22, cy + 8, cw * 0.55, 24);
    g.fillEllipse(cx + cw * 0.24, cy + 6, cw * 0.5, 22);
  }

  // Glowing Crescent Moon + soft atmospheric halo
  const moonX = width * 0.83;
  const moonY = height * 0.16;
  g.fillStyle(0xfef08a, 0.08);
  g.fillCircle(moonX, moonY, 84);
  g.fillStyle(0xfef08a, 0.16);
  g.fillCircle(moonX, moonY, 52);
  g.fillStyle(0xfef9c3, 1);
  g.lineStyle(3.5, INK, 1);
  g.fillCircle(moonX, moonY, 30);
  g.strokeCircle(moonX, moonY, 30);
  g.fillStyle(skyPalette[0], 1);
  g.fillCircle(moonX + 12, moonY - 6, 25);

  // Far silhouette skyline
  const groundY = height * 0.7;
  g.fillStyle(0x0b0f1c, 0.92);
  const farCount = Math.ceil(width / 110) + 1;
  for (let i = 0; i < farCount; i++) {
    const bx = i * 110 - 20;
    const bh = 165 + ((i * 71) % 120);
    g.fillRect(bx, groundY - bh, 114, bh);
  }

  // Midground alley buildings with roofs, water tower, windows & fire escapes
  const roofCount = Math.ceil(width / 145) + 1;
  for (let i = 0; i < roofCount; i++) {
    const bx = i * 145 - 15;
    const bh = 140 + ((i * 53) % 95);
    const by = groundY - bh;
    g.fillStyle(0x111729, 1);
    g.lineStyle(3, INK, 1);
    g.fillRect(bx, by, 148, bh);
    g.strokeRect(bx, by, 148, bh);

    // Rooftop parapet trim
    g.fillStyle(0x1e293b, 1);
    g.fillRect(bx - 3, by - 8, 154, 10);
    g.strokeRect(bx - 3, by - 8, 154, 10);

    // Water tower on building #2
    if (i === 2 && width > 560) {
      g.lineStyle(3, INK, 1);
      g.lineBetween(bx + 36, by - 8, bx + 42, by - 40);
      g.lineBetween(bx + 84, by - 8, bx + 78, by - 40);
      g.fillStyle(0x78350f, 1);
      g.fillRoundedRect(bx + 34, by - 72, 52, 34, 6);
      g.strokeRoundedRect(bx + 34, by - 72, 52, 34, 6);
      g.fillStyle(0x451a03, 1);
      g.fillTriangle(bx + 30, by - 72, bx + 90, by - 72, bx + 60, by - 92);
      g.strokeTriangle(bx + 30, by - 72, bx + 90, by - 72, bx + 60, by - 92);
    }

    // Lit & dark apartment windows
    for (let wy = 0; wy < 2; wy++) {
      for (let wx = 0; wx < 2; wx++) {
        const lit = (i + wx + wy) % 3 === 0;
        const winX = bx + 22 + wx * 62;
        const winY = by + 22 + wy * 48;
        if (winY + 30 > groundY - 12) continue;
        g.fillStyle(lit ? 0xfbbf24 : 0x1e293b, lit ? 0.88 : 0.9);
        g.lineStyle(2.5, INK, 1);
        g.fillRoundedRect(winX, winY, 26, 30, 3);
        g.strokeRoundedRect(winX, winY, 26, 30, 3);
      }
    }
  }

  // Left & Right Brick Alley Walls with staggered brick pattern & posters
  const wallW = Math.max(48, Math.min(185, width * 0.14));
  const brickBase =
    tierId === 'palace'
      ? 0x581c45
      : tierId === 'speakeasy'
        ? 0x42203f
        : tierId === 'shack'
          ? 0x37273b
          : 0x2c2235;
  const brickAccent =
    tierId === 'palace' ? 0x6b2152 : tierId === 'speakeasy' ? 0x52284e : 0x382c45;

  g.fillStyle(brickBase, 1);
  g.lineStyle(4, INK, 1);
  g.fillRect(0, height * 0.1, wallW, height * 0.9);
  g.strokeRect(0, height * 0.1, wallW, height * 0.9);
  g.fillRect(width - wallW, height * 0.1, wallW, height * 0.9);
  g.strokeRect(width - wallW, height * 0.1, wallW, height * 0.9);

  // Staggered cartoon bricks
  const brickH = 28;
  const brickW = 46;
  for (let row = 0; row < 20; row++) {
    const y = height * 0.12 + row * brickH;
    if (y > height - 20) break;
    g.lineStyle(2, 0x171122, 0.7);
    g.lineBetween(0, y, wallW, y);
    g.lineBetween(width - wallW, y, width, y);

    const offset = (row % 2) * (brickW / 2);
    for (let x = offset; x < wallW; x += brickW) {
      if (row % 3 === 0 && x + 20 < wallW) {
        g.fillStyle(brickAccent, 0.55);
        g.fillRect(x + 3, y + 3, 24, brickH - 6);
      }
      g.lineStyle(2, 0x171122, 0.6);
      g.lineBetween(x, y, x, y + brickH);
      g.lineBetween(width - x, y, width - x, y + brickH);
    }
  }

  // Alley Poster & Neon Sign on left/right walls (desktop)
  if (wallW >= 95) {
    g.fillStyle(0xfef3c7, 0.92);
    g.lineStyle(3, INK, 1);
    g.fillRoundedRect(18, height * 0.28, 60, 74, 4);
    g.strokeRoundedRect(18, height * 0.28, 60, 74, 4);
    g.fillStyle(0xef4444, 1);
    g.fillRect(26, height * 0.28 + 10, 44, 12);
    g.fillStyle(0x475569, 1);
    g.fillCircle(48, height * 0.28 + 44, 14);
  }

  // Cobblestone Street + wet neon puddles
  g.fillStyle(tierId === 'palace' ? 0x3b152c : 0x1a1728, 1);
  g.lineStyle(4, INK, 1);
  g.fillRect(0, groundY, width, height - groundY);
  g.lineBetween(0, groundY, width, groundY);

  // Perspective cobblestones
  g.fillStyle(0xffffff, 0.04);
  for (let row = 0; row < 5; row++) {
    const cy = groundY + 14 + row * 34;
    if (cy > height) break;
    for (let cx = (row % 2) * 32; cx < width; cx += 68) {
      g.fillRoundedRect(cx, cy, 52, 20, 8);
    }
  }

  // Wet puddle reflecting moon/neon
  g.fillStyle(tierId === 'palace' ? 0xfacc15 : 0x38bdf8, 0.14);
  g.lineStyle(2, INK, 0.5);
  g.fillEllipse(width * 0.7, groundY + 46, 130, 22);
  g.strokeEllipse(width * 0.7, groundY + 46, 130, 22);

  // Red Carpet & Golden Columns for higher tiers
  if (tierId === 'speakeasy' || tierId === 'palace') {
    const carpetColor = tierId === 'palace' ? 0xdc2626 : 0x991b1b;
    const trimColor = tierId === 'palace' ? 0xfacc15 : 0xf59e0b;
    g.fillStyle(carpetColor, 1);
    g.lineStyle(4, INK, 1);
    g.beginPath();
    g.moveTo(width * 0.37, groundY);
    g.lineTo(width * 0.63, groundY);
    g.lineTo(width * 0.8, height);
    g.lineTo(width * 0.2, height);
    g.closePath();
    g.fillPath();
    g.strokePath();

    g.lineStyle(3.5, trimColor, 1);
    g.lineBetween(width * 0.39, groundY + 4, width * 0.22, height);
    g.lineBetween(width * 0.61, groundY + 4, width * 0.78, height);
  }

  // Tier Prop: Left Dumpster / Golden Palace Throne Dumpster
  if (width >= 480) {
    const dumpX = wallW + 16;
    const dumpY = groundY - 84;
    const dumpW = Math.min(138, width * 0.16);
    const dumpBody =
      tierId === 'palace'
        ? 0xeab308
        : tierId === 'speakeasy'
          ? 0x7c3aed
          : tierId === 'shack'
            ? 0x0d9488
            : 0x15803d;
    const dumpShade =
      tierId === 'palace'
        ? 0xca8a04
        : tierId === 'speakeasy'
          ? 0x5b21b6
          : tierId === 'shack'
            ? 0x0f766e
            : 0x166534;
    const dumpLid =
      tierId === 'palace' ? 0xfef08a : tierId === 'speakeasy' ? 0x1e1b4b : 0x1e293b;

    g.fillStyle(dumpBody, 1);
    g.lineStyle(4, INK, 1);
    g.fillRoundedRect(dumpX, dumpY, dumpW, 86, 10);
    g.fillStyle(dumpShade, 1);
    g.fillRect(dumpX + dumpW * 0.55, dumpY + 6, dumpW * 0.42, 74);
    g.strokeRoundedRect(dumpX, dumpY, dumpW, 86, 10);

    // Lid + comic crown/sign
    g.fillStyle(dumpLid, 1);
    g.fillRoundedRect(dumpX - 7, dumpY - 15, dumpW + 14, 18, 6);
    g.strokeRoundedRect(dumpX - 7, dumpY - 15, dumpW + 14, 18, 6);

    // Rib lines
    g.lineStyle(3, INK, 0.6);
    g.lineBetween(dumpX + dumpW * 0.33, dumpY + 12, dumpX + dumpW * 0.33, dumpY + 74);
    g.lineBetween(dumpX + dumpW * 0.66, dumpY + 12, dumpX + dumpW * 0.66, dumpY + 74);

    // Tier 4 Golden Crown / Tier 1 cardboard tag
    if (tierId === 'palace') {
      g.fillStyle(0xfacc15, 1);
      g.lineStyle(3, INK, 1);
      g.fillTriangle(dumpX + 30, dumpY - 15, dumpX + 44, dumpY - 40, dumpX + 58, dumpY - 15);
      g.strokeTriangle(dumpX + 30, dumpY - 15, dumpX + 44, dumpY - 40, dumpX + 58, dumpY - 15);
      g.fillTriangle(dumpX + 52, dumpY - 15, dumpX + 68, dumpY - 44, dumpX + 84, dumpY - 15);
      g.strokeTriangle(dumpX + 52, dumpY - 15, dumpX + 68, dumpY - 44, dumpX + 84, dumpY - 15);
    }
  }

  // Overhead String Lights / Palace Chandelier
  if (tierId !== 'dumpster') {
    const bulbColors =
      tierId === 'palace'
        ? [0xfacc15, 0xfef08a, 0xf59e0b]
        : [0xf472b6, 0x38bdf8, 0xfacc15, 0x4ade80];
    const yTop = height * 0.12;
    const steps = 12;
    let prevX = wallW;
    let prevY = yTop;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = wallW + (width - wallW * 2) * t;
      const sag = Math.sin(t * Math.PI) * 38;
      const y = yTop + sag;
      g.lineStyle(3, INK, 1);
      g.lineBetween(prevX, prevY, x, y);

      if (i < steps) {
        const col = bulbColors[i % bulbColors.length];
        g.fillStyle(col, 0.25);
        g.fillCircle(x, y + 8, 18);
        g.fillStyle(col, 1);
        g.lineStyle(2.5, INK, 1);
        g.fillCircle(x, y + 8, 7);
        g.strokeCircle(x, y + 8, 7);
      }
      prevX = x;
      prevY = y;
    }
  }

  // Ornate Alley Streetlamp on right with warm cone + halo
  if (width >= 440) {
    const lampX = width - wallW - 30;
    const lampTopY = groundY - 215;
    g.fillStyle(0xfef08a, 0.08);
    g.fillTriangle(lampX, lampTopY + 14, lampX - 100, groundY + 46, lampX + 88, groundY + 46);
    g.lineStyle(7, INK, 1);
    g.lineBetween(lampX, groundY, lampX, lampTopY);
    g.lineStyle(3, 0x475569, 1);
    g.lineBetween(lampX, groundY - 2, lampX, lampTopY + 10);
    // Lamp lantern cap
    g.fillStyle(0x1e293b, 1);
    g.lineStyle(3, INK, 1);
    g.fillTriangle(lampX - 16, lampTopY - 8, lampX + 16, lampTopY - 8, lampX, lampTopY - 22);
    g.strokeTriangle(lampX - 16, lampTopY - 8, lampX + 16, lampTopY - 8, lampX, lampTopY - 22);
    g.fillStyle(0xfef08a, 1);
    g.fillCircle(lampX, lampTopY + 2, 13);
    g.strokeCircle(lampX, lampTopY + 2, 13);
  }
}
