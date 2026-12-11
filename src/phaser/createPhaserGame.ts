import Phaser from 'phaser';
import { getCasinoTierForLevel } from '../game/progression';
import { casinoStore } from '../game/store';
import { LobbyScene } from './LobbyScene';
import { TitleScene } from './TitleScene';
import { SlotDumpsterScene } from '../games/SlotDumpsterScene';

export function createPhaserGame(parent: HTMLElement): Phaser.Game {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    width: parent.clientWidth || window.innerWidth,
    height: parent.clientHeight || window.innerHeight,
    backgroundColor: '#0c101d',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    antialias: true,
    scene: [TitleScene, LobbyScene, SlotDumpsterScene],
  };

  const game = new Phaser.Game(config);
  // Start appropriate scene immediately if ?autostart=1 skipped Title
  const initialScreen = casinoStore.getState().activeScreen;
  if (initialScreen === 'lobby') {
    game.scene.start('LobbyScene');
  } else if (initialScreen === 'slot-dumpster') {
    game.scene.start('SlotDumpsterScene');
  }

  // Ensure tier attribute starts synced
  const tier = getCasinoTierForLevel(casinoStore.getState().level);
  document.body.dataset.tier = tier.id;

  return game;
}
