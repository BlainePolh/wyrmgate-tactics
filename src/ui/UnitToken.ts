import * as Phaser from 'phaser';
import { TRAITS } from '../data/traits';
import type { UnitDef } from '../data/types';
import { COLOR, COST_COLOR } from './theme';

export const CLASS_ABBR: Record<string, string> = { fighter: 'FTR', ranger: 'RNG', wizard: 'WIZ', cleric: 'CLR', rogue: 'ROG', paladin: 'PAL' };

/**
 * Placeholder art for a hero: a disc filled with the race colour, ringed by cost
 * and team colour, labelled with the class. Step 4 swaps this for sprites.
 */
export class UnitToken extends Phaser.GameObjects.Container {
  readonly radius: number;
  private bars: Phaser.GameObjects.Graphics;
  private showBars: boolean;

  constructor(scene: Phaser.Scene, x: number, y: number, readonly def: UnitDef, star: number, team: 0 | 1, showBars: boolean, radius = 25) {
    super(scene, x, y);
    this.radius = radius;
    this.showBars = showBars;
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.35); g.fillEllipse(0, radius * 0.75, radius * 1.7, radius * 0.6);
    g.fillStyle(team === 0 ? COLOR.player : COLOR.enemy, 1); g.fillCircle(0, 0, radius);
    g.fillStyle(COST_COLOR[def.cost], 1); g.fillCircle(0, 0, radius - 3);
    g.fillStyle(TRAITS[def.race].color, 1); g.fillCircle(0, 0, radius - 6);
    g.fillStyle(0x000000, 0.25); g.fillCircle(0, 0, radius - 6);
    g.fillStyle(TRAITS[def.race].color, 1); g.fillCircle(0, -2, radius - 8);
    const cls = scene.add.text(0, -3, CLASS_ABBR[def.class] ?? def.class.slice(0, 3).toUpperCase(), {
      fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#1a1420', resolution: 2,
    }).setOrigin(0.5);
    const first = def.name.replace(/^Ser /, '').split(' ')[0];
    const name = scene.add.text(0, radius + 1, first, {
      fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: '11px', color: '#e8dcc0', stroke: '#000000', strokeThickness: 3, resolution: 2,
    }).setOrigin(0.5, 0);
    const stars = scene.add.text(0, -radius - (showBars ? 17 : 6), '★'.repeat(star), {
      fontFamily: 'Arial, sans-serif', fontSize: star === 3 ? '15px' : '13px',
      color: star === 1 ? '#c9a070' : star === 2 ? '#dfe6ee' : '#ffd23f', stroke: '#000000', strokeThickness: 3, resolution: 2,
    }).setOrigin(0.5, 1);
    this.bars = scene.add.graphics();
    this.add([g, cls, name, stars, this.bars]);
    this.setSize(radius * 2, radius * 2);
    if (showBars) this.setBars(1, 0, 0, team);
    scene.add.existing(this);
  }

  setBars(hpFrac: number, shieldFrac: number, manaFrac: number, team: 0 | 1): void {
    if (!this.showBars) return;
    const w = this.radius * 2, x = -this.radius, y = -this.radius - 13;
    const b = this.bars;
    b.clear();
    b.fillStyle(0x000000, 0.8); b.fillRect(x - 1, y - 1, w + 2, 11);
    b.fillStyle(team === 0 ? COLOR.hp : COLOR.hpEnemy, 1); b.fillRect(x, y, w * Phaser.Math.Clamp(hpFrac, 0, 1), 5);
    if (shieldFrac > 0) { b.fillStyle(COLOR.shield, 0.9); b.fillRect(x, y, w * Phaser.Math.Clamp(shieldFrac, 0, 1), 2); }
    b.fillStyle(COLOR.mana, 1); b.fillRect(x, y + 6, w * Phaser.Math.Clamp(manaFrac, 0, 1), 3);
  }
}
