import Phaser from 'phaser';
import { getCasinoTierForLevel } from '../game/progression';
import { casinoStore } from '../game/store';
import { SlotDumpsterScene } from '../games/SlotDumpsterScene';
import { LobbyScene } from './LobbyScene';
import { TitleScene } from './TitleScene';

export interface PhaserHandle {
  game: Phaser.Game | null;
  destroy: () => void;
}

export function createPhaserGame(parent: HTMLElement): PhaserHandle {
  const getSize = () => ({
    width: Math.max(320, parent.clientWidth || window.innerWidth || 1024),
    height: Math.max(240, parent.clientHeight || window.innerHeight || 768),
  });

  const makeConfig = (renderType: number): Phaser.Types.Core.GameConfig => {
    const { width, height } = getSize();
    return {
      type: renderType,
      parent,
      width,
      height,
      backgroundColor: '#0c101d',
      audio: {
        noAudio: true,
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      render: {
        antialias: true,
        powerPreference: 'default',
      },
      scene: [TitleScene, LobbyScene, SlotDumpsterScene],
    };
  };

  let game: Phaser.Game | null = null;
  try {
    game = new Phaser.Game(makeConfig(Phaser.AUTO));
  } catch {
    try {
      parent.innerHTML = '';
      game = new Phaser.Game(makeConfig(Phaser.CANVAS));
    } catch {
      game = null;
    }
  }

  // Keep Phaser canvas synced when container or iframe resizes from 0x0
  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!game || !game.scale) return;
      const { width, height } = getSize();
      game.scale.resize(width, height);
    });
    resizeObserver.observe(parent);
  }

  const tier = getCasinoTierForLevel(casinoStore.getState().level);
  if (typeof document !== 'undefined') {
    document.body.dataset.tier = tier.id;
  }

  return {
    game,
    destroy: () => {
      resizeObserver?.disconnect();
      resizeObserver = null;
      game?.destroy(true);
      game = null;
    },
  };
}
