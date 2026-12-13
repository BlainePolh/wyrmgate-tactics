import * as Phaser from 'phaser';
import { TRAITS } from '../data/traits';
import { ITEMS } from '../data/items';
import type { ItemDef, UnitDef } from '../data/types';
import { COLOR, COST_COLOR } from './theme';

export function classAbbr(def: UnitDef): string {
  return def.monster?.abbr ?? TRAITS[def.class].abbr ?? def.class.slice(0, 3).toUpperCase();
}

/** Short name for tokens and toasts: drops titles and epithets. */
export function shortName(def: UnitDef): string {
  if (def.monster) return def.name.replace(/^The /, '').split(' ').pop()!;
  return def.name.replace(/^(Ser|Sister|Lord|High Marshal) /, '').split(/[ ,]/)[0];
}

/**
 * Placeholder art for an item: a square in its component colour; full items show
 * both of their components' colours with a brass rim.
 */
export function drawItemIcon(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, item: ItemDef): void {
  const h = size / 2, r = Math.max(2, size / 6);
  g.fillStyle(0x000000, 0.9); g.fillRoundedRect(x - h - 1, y - h - 1, size + 2, size + 2, r);
  if (item.kind === 'component') {
    g.fillStyle(item.color, 1); g.fillRoundedRect(x - h, y - h, size, size, r);
  } else {
    const [a, b] = item.recipe!;
    g.fillStyle(ITEMS[a].color, 1); g.fillRoundedRect(x - h, y - h, size, size, r);
    g.fillStyle(ITEMS[b].color, 1); g.fillRoundedRect(x, y - h, h, size, { tl: 0, bl: 0, tr: r, br: r });
    g.lineStyle(size > 20 ? 2 : 1, COLOR.brass, 1); g.strokeRoundedRect(x - h, y - h, size, size, r);
  }
}

/**
 * Placeholder art for a hero: a disc filled with the race colour, ringed by cost
 * and team colour, labelled with the class. Step 4 swaps this for sprites.
 */
export class UnitToken extends Phaser.GameObjects.Container {
  readonly radius: number;
  private bars: Phaser.GameObjects.Graphics;
  private showBars: boolean;

  constructor(scene: Phaser.Scene, x: number, y: number, readonly def: UnitDef, star: number, team: 0 | 1, showBars: boolean, items: string[] = [], radius = 25, showName = true) {
    super(scene, x, y);
    this.radius = radius;
    this.showBars = showBars;
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.35); g.fillEllipse(0, radius * 0.75, radius * 1.7, radius * 0.6);
    g.fillStyle(team === 0 ? COLOR.player : COLOR.enemy, 1); g.fillCircle(0, 0, radius);
    g.fillStyle(COST_COLOR[def.cost], 1); g.fillCircle(0, 0, radius - 3);
    const fill = def.monster?.color ?? TRAITS[def.race].color;
    g.fillStyle(fill, 1); g.fillCircle(0, 0, radius - 6);
    g.fillStyle(0x000000, 0.25); g.fillCircle(0, 0, radius - 6);
    g.fillStyle(fill, 1); g.fillCircle(0, -2, radius - 8);
    const cls = scene.add.text(0, -3, classAbbr(def), {
      fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: classAbbr(def).length > 3 ? '11px' : '13px', fontStyle: 'bold', color: '#1a1420', resolution: 2,
    }).setOrigin(0.5);
    items.forEach((id, i) => drawItemIcon(g, (i - (items.length - 1) / 2) * 13, radius - 5, 10, ITEMS[id]));
    const name = scene.add.text(0, radius + 1, shortName(def), {
      fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: '11px', color: '#e8dcc0', stroke: '#000000', strokeThickness: 3, resolution: 2,
    }).setOrigin(0.5, 0);
    const stars = scene.add.text(0, -radius - (showBars ? 17 : 6), '★'.repeat(star), {
      fontFamily: 'Arial, sans-serif', fontSize: star === 3 ? '15px' : '13px',
      color: star === 1 ? '#c9a070' : star === 2 ? '#dfe6ee' : '#ffd23f', stroke: '#000000', strokeThickness: 3, resolution: 2,
    }).setOrigin(0.5, 1);
    this.bars = scene.add.graphics();
    name.setVisible(showName);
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
