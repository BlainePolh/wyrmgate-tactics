import * as Phaser from 'phaser';
import { CONFIG, DIFFICULTIES, gateOpens, nextRound, roundKind } from '../data/config';
import { TRAITS, activeTierIndex, countTraits } from '../data/traits';
import { COMPONENTS, ITEMS, combineItems } from '../data/items';
import type { ItemDef, TraitDef, UnitDef } from '../data/types';
import { STAR_MULT, UNITS, unitTraits } from '../data/units';
import { Lobby, YOU, type FoeUnit, type Seat } from '../game/lobby';
import { sellValue, type GameState, type Loc, type OwnedUnit } from '../game/state';
import { CombatSim, TICK, type CombatEvent } from '../sim/combat';
import { COLS, PLAYER_ROW_MIN, ROWS } from '../sim/hex';
import { hasSprite, preloadSprites, sceneKey, sharpenSprites, spriteKey } from './sprites';
import { UnitToken, classAbbr, drawItemIcon, itemArt, shortName } from './UnitToken';
import { BENCH_DX, BENCH_X0, BENCH_Y, COLOR, COST_COLOR, H, HEX, LEFT_W, RIGHT_X, STASH_X, TEXT, W, benchXY, hexXY } from './theme';

const FONT = 'Trebuchet MS, Verdana, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
type DropTarget = Loc | 'sell' | null;
/** Remembered between campaigns. */
let difficulty = 1;
const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 10 < 4 && (n < 11 || n > 13) ? n % 10 : 0]}`;

export class GameScene extends Phaser.Scene {
  lobby!: Lobby;
  /** Your own side of the game (seat 0 of the lobby). */
  get state(): GameState { return this.lobby.me; }
  sim: CombatSim | null = null;
  private ui!: Phaser.GameObjects.Container;
  private tokens: UnitToken[] = [];
  private tokenUids = new Map<UnitToken, number>();
  private modal!: Phaser.GameObjects.Container;
  private combatTokens = new Map<number, UnitToken>();
  private tip!: Phaser.GameObjects.Container;
  private dropHint!: Phaser.GameObjects.Graphics;
  private dirty = true;
  private dragging = false;
  private hoverUid: number | null = null;
  private acc = 0;
  private speed = 1;
  private ending = false;
  /** Seat whose warband is shown across the board during planning; null shows your next foe. */
  private scout: number | null = null;
  private foeTokens: UnitToken[] = [];
  private menu = true;
  private gateClock = 0;

  constructor() { super('game'); }

  preload(): void { preloadSprites(this); }

  create(): void {
    sharpenSprites(this);
    this.lobby = new Lobby(Date.now(), DIFFICULTIES[difficulty]);
    this.sim = null; this.tokens = []; this.foeTokens = []; this.combatTokens = new Map();
    this.scout = null; this.menu = true; this.gateClock = 0;
    this.dirty = true; this.dragging = false; this.hoverUid = null; this.acc = 0; this.ending = false; this.speed = 1;
    this.drawStatic();
    this.dropHint = this.add.graphics().setDepth(4);
    this.ui = this.add.container(0, 0).setDepth(5);
    this.modal = this.add.container(0, 0).setDepth(80);
    this.tip = this.add.container(0, 0).setDepth(100).setVisible(false);
    const kb = this.input.keyboard!;
    kb.on('keydown-R', () => this.act(() => this.state.reroll()));
    kb.on('keydown-X', () => this.act(() => this.state.buyXp()));
    kb.on('keydown-S', () => { if (this.hoverUid !== null && !this.dragging) this.act(() => this.state.sell(this.hoverUid!)); });
    kb.on('keydown-SPACE', () => this.startBattle());
    (window as unknown as { __scene: GameScene }).__scene = this; // handy for debugging in the browser console
  }

  /** Run a state-changing action and schedule a redraw. */
  private act(fn: () => unknown): void { fn(); this.dirty = true; }

  // =====================================================================
  // Static backdrop: panels, hex board, bench slots
  // =====================================================================
  private drawStatic(): void {
    const g = this.add.graphics();
    g.fillStyle(COLOR.bg, 1); g.fillRect(0, 0, W, H);
    g.fillStyle(COLOR.panel, 1); g.fillRect(0, 0, LEFT_W, H); g.fillRect(RIGHT_X, 0, W - RIGHT_X, H);
    g.fillStyle(COLOR.panelEdge, 1); g.fillRect(LEFT_W - 2, 0, 2, H); g.fillRect(RIGHT_X, 0, 2, H);
    g.fillStyle(COLOR.brass, 0.5); g.fillRect(16, 84, LEFT_W - 34, 1);
    // Baked battlefield art (tools/art/board.py); plain hexes when it is missing.
    const baked = this.textures.exists(sceneKey('board'));
    if (baked) this.add.image(356, 68, sceneKey('board')).setOrigin(0, 0);
    for (let row = 0; row < (baked ? 0 : ROWS); row++) {
      for (let col = 0; col < COLS; col++) {
        const { x, y } = hexXY(col, row);
        g.fillStyle(row >= PLAYER_ROW_MIN ? COLOR.hexPlayer : COLOR.hexEnemy, 1);
        g.lineStyle(2, COLOR.hexLine, 1);
        this.hexPath(g, x, y, HEX - 2); g.fillPath(); g.strokePath();
      }
    }
    for (let i = 0; i < CONFIG.benchSize; i++) {
      const { x, y } = benchXY(i);
      g.fillStyle(COLOR.slot, 1); g.fillRoundedRect(x - 31, y - 34, 62, 72, 8);
      g.lineStyle(1, COLOR.panelEdge, 1); g.strokeRoundedRect(x - 31, y - 34, 62, 72, 8);
    }
    this.add.text(LEFT_W / 2, 30, 'WYRMGATE', { fontFamily: SERIF, fontSize: '26px', color: TEXT.brass, fontStyle: 'bold', resolution: 2 }).setOrigin(0.5);
    this.add.text(LEFT_W / 2, 60, 'T A C T I C S', { fontFamily: SERIF, fontSize: '14px', color: TEXT.parchment, resolution: 2 }).setOrigin(0.5);
  }

  private hexPath(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number): void {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 180 * (60 * i - 30);
      const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
  }

  // =====================================================================
  // Small drawing helpers (everything created here lives in this.ui and is rebuilt on refresh)
  // =====================================================================
  private label(x: number, y: number, s: string, size = 14, color = TEXT.parchment, style: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.GameObjects.Text {
    const t = this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2, ...style });
    this.ui.add(t);
    return t;
  }

  private button(x: number, y: number, w: number, h: number, text: string, enabled: boolean, onClick: () => void, fill = 0x2a3550, size = 14): void {
    const g = this.add.graphics();
    const draw = (hover: boolean) => {
      g.clear();
      g.fillStyle(enabled ? fill : 0x202634, 1); g.fillRoundedRect(x, y, w, h, 8);
      g.lineStyle(2, hover && enabled ? COLOR.parchment : enabled ? COLOR.brass : COLOR.panelEdge, 1); g.strokeRoundedRect(x, y, w, h, 8);
    };
    draw(false);
    this.ui.add(g);
    this.label(x + w / 2, y + h / 2, text, size, enabled ? TEXT.parchment : TEXT.dim, { align: 'center', fontStyle: 'bold' }).setOrigin(0.5);
    const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: enabled });
    zone.on('pointerover', () => draw(true)); zone.on('pointerout', () => draw(false));
    if (enabled) zone.on('pointerdown', onClick);
    this.ui.add(zone);
  }

  private hoverZone(x: number, y: number, w: number, h: number, title: string, body: string, color = TEXT.brass): Phaser.GameObjects.Zone {
    const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive();
    zone.on('pointerover', (p: Phaser.Input.Pointer) => this.showTip(p.x, p.y, title, body, color));
    zone.on('pointerout', () => this.hideTip());
    this.ui.add(zone);
    return zone;
  }

  private showTip(px: number, py: number, title: string, body: string, color = TEXT.brass): void {
    if (this.dragging) return;
    this.tip.removeAll(true);
    const t1 = this.add.text(10, 8, title, { fontFamily: SERIF, fontSize: '16px', color, fontStyle: 'bold', resolution: 2, wordWrap: { width: 290 } });
    const t2 = this.add.text(10, 14 + t1.height, body, { fontFamily: FONT, fontSize: '13px', color: TEXT.parchment, lineSpacing: 3, resolution: 2, wordWrap: { width: 290 } });
    const w = Math.max(t1.width, t2.width) + 20, h = t2.y + t2.height + 10;
    const bg = this.add.graphics();
    bg.fillStyle(0x0b0e14, 0.96); bg.fillRoundedRect(0, 0, w, h, 8);
    bg.lineStyle(1, COLOR.brass, 1); bg.strokeRoundedRect(0, 0, w, h, 8);
    this.tip.add([bg, t1, t2]);
    let x = px + 18, y = py + 18;
    if (x + w > W - 6) x = px - w - 14;
    if (y + h > H - 6) y = H - h - 6;
    this.tip.setPosition(Math.max(6, x), Math.max(6, y)).setVisible(true);
  }
  private hideTip(): void { this.tip.setVisible(false); }

  private unitTip(def: UnitDef, star: number, items: string[] = [], note = ''): [string, string] {
    const m = STAR_MULT[star - 1];
    const ab = def.ability;
    const desc = ab.desc.replace(/\{(\d)\}/g, (_, i) => {
      const e = ab.effects[Number(i)];
      const vals = e.type === 'buff' ? e.pct : e.amount;
      return vals.map((v, s) => s === star - 1 ? `[${v}]` : `${v}`).join('/');
    });
    const gear = items.length ? '\n\n' + items.map(id => `◆ ${ITEMS[id].name}: ${ITEMS[id].stats}${ITEMS[id].text ? '. ' + ITEMS[id].text : ''}`).join('\n') : '';
    return [
      `${def.name}  ${'★'.repeat(star)}`,
      (def.monster ? 'Monster of the Wilds\n' : `${unitTraits(def).map(t => TRAITS[t].name).join(' · ')} · Cost ${def.cost}\n`) +
      `Health ${Math.round(def.hp * m)}   Attack ${Math.round(def.ad * m)}   Speed ${def.as.toFixed(2)}\n` +
      `Armor ${def.armor}   Resist ${def.mr}   Range ${def.range}   Mana ${def.startMana}/${def.maxMana}\n\n` +
      `${ab.name}: ${desc}${gear}${note}`,
    ];
  }

  private itemTip(item: ItemDef): [string, string] {
    if (item.kind === 'full') {
      const [a, b] = item.recipe!;
      return [item.name, `${item.stats}\n${item.text}\n\nMade from ${ITEMS[a].name} + ${ITEMS[b].name}`];
    }
    const recipes = COMPONENTS.map(c => `+ ${c.name}: ${ITEMS[combineItems(item.id, c.id)!].name}`).join('\n');
    return [`${item.name} (component)`, `${item.stats}\n\nGive two components to the same hero to forge a full item:\n${recipes}`];
  }

  /** An item icon with its badge letters, added to the given container (or the UI layer). */
  private itemIcon(x: number, y: number, size: number, item: ItemDef, into: Phaser.GameObjects.Container = this.ui): void {
    const a = itemArt(this, x, y, size, item);
    if (a) { into.add(a); return; }
    const g = this.add.graphics();
    drawItemIcon(g, x, y, size, item);
    const t = this.add.text(x, y, item.abbr, { fontFamily: FONT, fontSize: `${Math.round(size * 0.4)}px`, fontStyle: 'bold', color: '#ffffff', stroke: '#000000', strokeThickness: 3, resolution: 2 }).setOrigin(0.5);
    into.add([g, t]);
  }

  private traitTip(t: TraitDef, count: number): [string, string] {
    const idx = activeTierIndex(t, count);
    return [`${t.name} (${t.kind})`, `${t.description}\n\n` + t.tiers.map((tier, i) => `${i === idx ? '▶' : '   '} (${tier.count}) ${tier.text}`).join('\n')];
  }

  // =====================================================================
  // Rebuild the dynamic UI from state
  // =====================================================================
  private refresh(): void {
    const s = this.state;
    this.ui.removeAll(true);
    this.modal.removeAll(true);
    for (const t of this.tokens) t.destroy();
    for (const t of this.foeTokens) t.destroy();
    this.tokens = []; this.foeTokens = [];
    this.tokenUids.clear();
    this.hideTip();
    this.hoverUid = null;

    if (this.scout !== null && (s.phase !== 'planning' || !this.lobby.seats[this.scout].alive)) this.scout = null;
    this.drawTopBar();
    this.drawFoe();
    this.drawBonds();
    this.drawTavern();
    this.drawStash();

    for (const u of s.units) {
      if (s.phase === 'over') break; // the end screen covers the board
      if (u.loc.zone === 'board' && s.phase === 'combat') continue; // the sim draws fielded heroes during battle
      this.makeToken(u);
    }
    const fielded = s.boardUnits.length;
    this.label(222, 548, `Heroes ${fielded}/${s.teamSize}`, 14, fielded < s.teamSize ? TEXT.gold : TEXT.dim, { fontStyle: 'bold' });
    this.label(222, 566, 'fielded', 11, TEXT.dim);

    for (const su of s.starUps.splice(0)) {
      this.toast(`${shortName(UNITS[su.defId])} reached ${'★'.repeat(su.star)}`, '#ffd23f');
    }
    if (this.menu) this.drawMenu();
    else if (this.lobby.draft && s.phase === 'planning') this.drawGate();
    if (s.phase === 'over') this.drawGameOver();
  }

  private drawTopBar(): void {
    const L = this.lobby, s = this.state;
    this.label(222, 8, `Round ${L.over ? L.report?.round ?? L.round : L.round}`, 22, TEXT.brass, { fontFamily: SERIF, fontStyle: 'bold' });
    const kind = s.phase === 'over' ? 'Campaign over' : L.draft ? 'The Wyrmgate opens' : L.kind === 'hunt' ? 'Monster hunt' : 'Rival battle';
    this.label(222, 36, kind, 12, TEXT.dim);
    const r = L.report;
    if (r && r.income && s.phase === 'planning') {
      const word = r.outcome === 'win' ? 'Won' : r.outcome === 'loss' ? 'Lost' : 'Drew';
      const inc = r.income;
      const color = r.outcome === 'win' ? TEXT.good : r.outcome === 'loss' ? TEXT.bad : TEXT.dim;
      this.label(222, 53, `${word} · +${inc.total + r.lootGold} gold`, 12, color, { fontStyle: 'bold' });
      const parts = [`${inc.base} base`, inc.interest ? `${inc.interest} interest` : '', inc.streak ? `${inc.streak} streak` : '', inc.win ? `${inc.win} win` : '', r.lootGold ? `${r.lootGold} loot` : ''].filter(Boolean).join(', ');
      const hurt = r.taken ? `You lost ${r.taken} health.` : r.foe.kind === 'rival' && r.dealt ? `They lost ${r.dealt} health.` : '';
      const loot = r.lootItems.length ? `\nLoot: ${r.lootItems.map(id => ITEMS[id].name).join(', ')}` : '';
      this.hoverZone(218, 50, 128, 20, `Round ${r.round}: ${word.toLowerCase()} against ${r.foe.name}`, `${hurt}\nGold: +${inc.total + r.lootGold} (${parts})${loot}`.trim(), color);
    }
    // The roll of banners: every warband in the campaign, strongest first. Click one to scout it.
    const bw = 78;
    L.standings.forEach((seat, i) => this.drawBanner(seat, 352 + i * (bw + 3), 6, bw));
  }

  private drawBanner(seat: Seat, x: number, y: number, w: number): void {
    const L = this.lobby, st = seat.state;
    const me = seat.id === YOU;
    const foe = L.foe;
    const next = !!foe && foe.kind !== 'hunt' && foe.seatId === seat.id && this.state.phase !== 'over';
    const scouted = this.scout === seat.id;
    const a = seat.alive ? 1 : 0.4;
    const g = this.add.graphics().setAlpha(a);
    const draw = (hover: boolean) => {
      g.clear();
      g.fillStyle(scouted ? 0x34425e : hover ? 0x242d40 : 0x161c29, 1); g.fillRoundedRect(x, y, w, 56, 6);
      g.lineStyle(2, me ? COLOR.player : next ? COLOR.enemy : scouted ? COLOR.parchment : COLOR.panelEdge, 1); g.strokeRoundedRect(x, y, w, 56, 6);
      g.fillStyle(0x000000, 0.5); g.fillCircle(x + 17, y + 19, 13);
      g.fillStyle(seat.color, 1); g.fillCircle(x + 17, y + 19, 11);
      g.fillStyle(0x000000, 0.6); g.fillRect(x + 5, y + 48, w - 10, 4);
      g.fillStyle(me ? COLOR.player : seat.color, 1); g.fillRect(x + 5, y + 48, (w - 10) * Math.max(0, st.hp) / CONFIG.startHp, 4);
    };
    draw(false);
    this.ui.add(g);
    this.label(x + 17, y + 19, seat.sigil, seat.sigil.length > 2 ? 8 : 10, '#141018', { fontStyle: 'bold' }).setOrigin(0.5).setAlpha(a);
    this.label(x + 33, y + 6, seat.alive ? `${st.hp}` : ordinal(seat.place), seat.alive ? 18 : 15, seat.alive ? '#ffffff' : TEXT.dim, { fontStyle: 'bold' }).setAlpha(a);
    this.label(x + 5, y + 32, seat.short, 10, me ? '#7fe3d8' : next ? '#ff9c85' : TEXT.parchment).setAlpha(a);
    const last = seat.last;
    if (seat.alive && last && last.round === L.round - 1) {
      this.label(x + w - 5, y + 5, last.taken ? `-${last.taken}` : last.outcome === 'win' ? '▲' : '', 11, last.taken ? TEXT.bad : TEXT.good, { fontStyle: 'bold' }).setOrigin(1, 0);
    }
    const board = st.boardUnits.map(u => u.defId);
    const bonds = Object.entries(countTraits(board)).map(([id, n]) => ({ t: TRAITS[id], n, idx: activeTierIndex(TRAITS[id], n) }))
      .filter(e => e.idx >= 0).sort((p, q) => q.n - p.n).map(e => `${e.t.name} ${e.n}`).join(', ');
    const streak = st.winStreak >= 2 ? ` · ${st.winStreak} wins running` : st.lossStreak >= 2 ? ` · ${st.lossStreak} losses running` : '';
    const lastLine = last ? `\nRound ${last.round}: ${last.outcome === 'win' ? 'beat' : last.outcome === 'loss' ? 'lost to' : 'drew with'} ${last.foe}${last.taken ? ` (-${last.taken})` : ''}` : '';
    const body = seat.alive
      ? `${st.hp} health · level ${st.level}${streak}\nBonds: ${bonds || 'none awake'}${lastLine}` +
        (me ? '' : next ? '\n\nYour next foe.' : '') + (me || this.state.phase !== 'planning' ? '' : scouted ? '\nClick to stop scouting.' : '\nClick to scout their warband.')
      : `Fell in round ${last?.round ?? '?'}, placing ${ordinal(seat.place)}.`;
    const zone = this.hoverZone(x, y, w, 56, me ? 'Your warband' : `${seat.name}, ${seat.title}`, body, me ? '#7fe3d8' : TEXT.brass);
    zone.on('pointerover', () => draw(true)); zone.on('pointerout', () => draw(false));
    if (!me && seat.alive && this.state.phase === 'planning') {
      zone.input!.cursor = 'pointer';
      zone.on('pointerdown', () => { this.scout = scouted ? null : seat.id; this.dirty = true; });
    }
  }

  /** Who stands across the board: your next foe, or whoever you are scouting. Drawn as tokens on the far half while planning. */
  private shownFoe(): { title: string; name: string; lines: string; board: FoeUnit[] } | null {
    const L = this.lobby, s = this.state;
    if (s.phase === 'over') return null;
    if (this.scout !== null) {
      const seat = L.seats[this.scout];
      return { title: 'SCOUTING', name: seat.name, lines: `${seat.title}\nLevel ${seat.state.level} · ${seat.state.hp} health`, board: L.boardOf(seat.id) };
    }
    const foe = L.foe;
    if (!foe) return null;
    const title = s.phase === 'combat' ? 'FIGHTING' : 'NEXT FOE';
    if (foe.kind === 'hunt') return { title, name: foe.name, lines: `${L.encounter!.blurb}\n\nEach monster you slay drops what it carries.`, board: L.huntBoard };
    const seat = L.seats[foe.seatId];
    const lines = foe.kind === 'echo'
      ? `A shade of their warband. It can wound you, but beating it hurts no one.`
      : `${seat.title}\nLevel ${seat.state.level} · ${seat.state.hp} health`;
    return { title, name: foe.name, lines, board: L.boardOf(seat.id) };
  }

  private drawFoe(): void {
    const f = this.shownFoe();
    if (!f) return;
    const s = this.state;
    const head = this.label(222, 84, f.title, 11, this.scout !== null ? TEXT.parchment : TEXT.bad, { fontStyle: 'bold' });
    const name = this.label(222, head.y + 15, f.name, 14, TEXT.parchment, { fontFamily: SERIF, fontStyle: 'bold', wordWrap: { width: 128 } });
    const lines = this.label(222, name.y + name.height + 3, f.lines, 11, TEXT.dim, { wordWrap: { width: 128 }, lineSpacing: 2 });
    if (this.scout !== null) this.button(222, lines.y + lines.height + 8, 120, 24, 'Back to next foe', true, () => { this.scout = null; this.dirty = true; }, 0x222a3c, 11);
    if (s.phase !== 'planning') return; // in battle the sim draws the enemy
    for (const e of f.board) {
      const def = UNITS[e.defId];
      const { x, y } = hexXY(e.col, e.row);
      const token = new UnitToken(this, x, y, def, e.star, 1, false, e.lootItem ? [e.lootItem] : e.items).setDepth(9).setAlpha(0.92);
      token.setInteractive();
      const note = this.lootNote(e);
      token.on('pointerover', (p: Phaser.Input.Pointer) => this.showTip(p.x, p.y, ...this.unitTip(def, e.star, e.lootItem ? [] : e.items, note)));
      token.on('pointerout', () => this.hideTip());
      this.foeTokens.push(token);
    }
  }

  private lootNote(e: FoeUnit): string {
    if (!e.loot) return '';
    return e.lootItem ? `\n\nCarries: ${ITEMS[e.lootItem].name} (${ITEMS[e.lootItem].stats})` : 'gold' in e.loot ? `\n\nCarries: ${e.loot.gold} gold` : '';
  }

  private drawBonds(): void {
    const s = this.state;
    const ROW = 25;
    this.label(16, 96, 'BONDS', 13, TEXT.brass, { fontStyle: 'bold' });
    const rows = (ids: string[], y0: number, activeOnly: boolean): number => {
      const counts = countTraits(ids);
      const list = Object.entries(counts)
        .map(([id, n]) => ({ t: TRAITS[id], n, idx: activeTierIndex(TRAITS[id], n) }))
        .filter(e => !activeOnly || e.idx >= 0)
        .sort((a, b) => (Math.min(b.idx, 0) - Math.min(a.idx, 0)) || (b.idx - a.idx) || (b.n - a.n) || a.t.name.localeCompare(b.t.name));
      let y = y0;
      for (const e of list) {
        if (y + ROW > H - 6) break;
        const active = e.idx >= 0;
        const g = this.add.graphics();
        if (active) { g.fillStyle(0x2a3550, 1); g.fillRoundedRect(10, y - 1, LEFT_W - 22, ROW - 3, 5); }
        g.fillStyle(e.t.color, active ? 1 : 0.4);
        if (e.t.kind === 'race') g.fillCircle(24, y + 10, 6); else g.fillRect(18, y + 4, 12, 12);
        this.ui.add(g);
        this.label(38, y + 2, e.t.name, 13, active ? TEXT.parchment : TEXT.dim, { fontStyle: active ? 'bold' : 'normal' });
        const marks = e.t.tiers.map(tier => tier.count).join('/');
        this.label(LEFT_W - 18, y + 3, `${e.n}  ·  ${marks}`, 12, active ? TEXT.gold : TEXT.dim).setOrigin(1, 0);
        this.hoverZone(10, y - 1, LEFT_W - 22, ROW - 3, ...this.traitTip(e.t, e.n));
        y += ROW;
      }
      return y;
    };
    const fighting = s.phase === 'combat';
    let y = rows(s.boardUnits.map(u => u.defId), 118, fighting);
    if (y === 118) { this.label(16, 118, fighting ? 'No bonds awake.' : 'Field heroes that share a\nrace or class to wake\ntheir bonds.', 12, TEXT.dim, { lineSpacing: 2 }); y += fighting ? 22 : 56; }
    if (fighting) {
      if (this.lobby.kind !== 'hunt') {
        this.label(16, y + 10, 'RIVAL BONDS', 13, TEXT.bad, { fontStyle: 'bold' });
        if (rows(this.lobby.foeBoard(YOU).map(u => u.defId), y + 32, true) === y + 32) this.label(16, y + 32, 'None awake.', 12, TEXT.dim);
      }
    } else if (this.scout !== null || (this.lobby.foe && this.lobby.foe.kind !== 'hunt')) {
      const f = this.shownFoe();
      if (f) {
        this.label(16, y + 10, this.scout !== null ? 'SCOUTED BONDS' : 'FOE BONDS', 13, TEXT.bad, { fontStyle: 'bold' });
        if (rows(f.board.map(u => u.defId), y + 32, true) === y + 32) this.label(16, y + 32, 'None awake.', 12, TEXT.dim);
      }
    } else if (y < H - 150) {
      this.label(16, H - 132, [
        'Drag heroes from the bench', 'onto your half of the board.', '', 'Three copies of a hero merge', 'into a stronger star rank.', '',
        'Drop a hero on the Tavern', 'to sell it (or hover + S).',
      ].join('\n'), 12, TEXT.dim, { lineSpacing: 2 });
    }
  }

  // =====================================================================
  // Items: the stash beside the board, and the cache picker
  // =====================================================================
  private stashXY(i: number): { x: number; y: number } {
    return { x: STASH_X + (i % 2) * 58, y: 118 + Math.floor(i / 2) * 56 };
  }

  private drawStash(): void {
    const s = this.state;
    if (s.phase === 'over') return;
    this.label(STASH_X - 24, 66, 'ITEMS', 13, TEXT.brass, { fontStyle: 'bold' });
    const g = this.add.graphics();
    this.ui.add(g);
    const slots = Math.max(10, s.stash.length + (s.stash.length % 2));
    for (let i = 0; i < slots; i++) {
      const { x, y } = this.stashXY(i);
      g.fillStyle(COLOR.slot, 1); g.fillRoundedRect(x - 24, y - 24, 48, 48, 7);
      g.lineStyle(1, COLOR.panelEdge, 1); g.strokeRoundedRect(x - 24, y - 24, 48, 48, 7);
    }
    s.stash.forEach((id, i) => this.makeItemToken(i, ITEMS[id]));
    const from = this.lobby.round + (s.phase === 'planning' ? 0 : 1);
    const hunt = nextRound(from, r => roundKind(r) === 'hunt'), gate = nextRound(from, gateOpens);
    const y = this.stashXY(slots - 1).y + 36;
    this.label(STASH_X - 24, y, s.stash.length ? 'Drag an item\nonto a hero.' : 'Two components on\none hero forge an item.', 11, TEXT.dim, { lineSpacing: 2 });
    this.label(STASH_X - 24, y + 36, `Next hunt: round ${hunt}\nGate opens: round ${gate}`, 11, TEXT.dim, { lineSpacing: 2 });
  }

  private makeItemToken(idx: number, item: ItemDef): void {
    const { x, y } = this.stashXY(idx);
    const c = this.add.container(x, y).setDepth(12);
    this.itemIcon(0, 0, 38, item, c);
    c.setSize(44, 44).setInteractive({ useHandCursor: true });
    this.input.setDraggable(c);
    c.on('pointerover', (p: Phaser.Input.Pointer) => this.showTip(p.x, p.y, ...this.itemTip(item)));
    c.on('pointerout', () => this.hideTip());
    c.on('dragstart', () => {
      this.hideTip(); this.dragging = true; c.setDepth(50);
      const g = this.dropHint; g.clear();
      for (const [token, uid] of this.tokenUids) {
        g.lineStyle(3, this.state.equipBlocker(idx, uid) ? COLOR.panelEdge : COLOR.brass, 0.9);
        g.strokeCircle(token.x, token.y, token.radius + 6);
      }
    });
    c.on('drag', (_p: Phaser.Input.Pointer, dx: number, dy: number) => c.setPosition(dx, dy));
    c.on('dragend', (p: Phaser.Input.Pointer) => {
      this.dragging = false; this.dropHint.clear(); this.dirty = true;
      let hit: number | null = null, best = 40;
      for (const [token, uid] of this.tokenUids) {
        const d = Math.hypot(token.x - p.x, token.y - p.y);
        if (d < best) { best = d; hit = uid; }
      }
      if (hit === null) return;
      const why = this.state.equipBlocker(idx, hit);
      if (why) { this.toast(why, TEXT.bad); return; }
      const unit = this.state.units.find(u => u.uid === hit)!;
      const prev = [...unit.items];
      this.state.equip(idx, hit);
      const made = unit.items.find(i => !prev.includes(i));
      if (made && made !== item.id) this.toast(`Forged ${ITEMS[made].name}`, TEXT.gold);
    });
    this.ui.add(c);
  }

  /** Text placed in the modal layer. */
  private mtext(x: number, y: number, str: string, size: number, color: string, style: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.GameObjects.Text {
    const t = this.add.text(x, y, str, { fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2, ...style });
    this.modal.add(t);
    return t;
  }

  /** A clickable card in the modal layer. */
  private mcard(x: number, y: number, w: number, h: number, enabled: boolean, onClick: () => void, edge: number = COLOR.brass): Phaser.GameObjects.Zone {
    const g = this.add.graphics();
    const draw = (hover: boolean) => {
      g.clear();
      g.fillStyle(hover && enabled ? 0x2c3852 : 0x1a2130, 1); g.fillRoundedRect(x, y, w, h, 10);
      g.lineStyle(2, hover && enabled ? COLOR.parchment : edge, 1); g.strokeRoundedRect(x, y, w, h, 10);
    };
    draw(false);
    this.modal.add(g);
    const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: enabled });
    zone.on('pointerover', () => draw(true)); zone.on('pointerout', () => draw(false));
    if (enabled) zone.on('pointerdown', onClick);
    this.modal.add(zone);
    return zone;
  }

  /** Opening screen: what a campaign is, and how sharp the rivals are. */
  private drawMenu(): void {
    const m = this.modal;
    m.add(this.add.rectangle(W / 2, H / 2, W, H, 0x05070b, 0.9).setInteractive());
    this.mtext(W / 2, 92, 'WYRMGATE TACTICS', 44, TEXT.brass, { fontFamily: SERIF, fontStyle: 'bold' }).setOrigin(0.5);
    this.mtext(W / 2, 140, 'Eight warbands march on the gate. One holds it.', 16, TEXT.parchment, { fontFamily: SERIF, fontStyle: 'italic' }).setOrigin(0.5);
    const notes: [string, string][] = [
      ['Seven rivals', 'Each recruits from the same tavern supply as you, chases its own bonds and builds its own items. You meet them in turn; a warband at zero health is out.'],
      ['Monster hunts', 'Rounds 1 and 2, then every sixth round. Every monster you slay drops the component or gold it carries.'],
      ['The Wyrmgate', 'Every sixth round the gate offers heroes bearing items. Everyone takes one, and the most wounded warband chooses first.'],
      ['Scouting', 'Your next foe stands across the board while you plan. Click any banner along the top to study another warband.'],
    ];
    notes.forEach(([head, body], i) => {
      const x = 150 + (i % 2) * 500, y = 190 + Math.floor(i / 2) * 96;
      this.mtext(x, y, head, 16, TEXT.gold, { fontStyle: 'bold' });
      this.mtext(x, y + 22, body, 13, TEXT.parchment, { wordWrap: { width: 460 }, lineSpacing: 3 });
    });
    this.mtext(W / 2, 404, 'How sharp are your rivals?', 15, TEXT.dim).setOrigin(0.5);
    const cw = 300, gap = 24, x0 = W / 2 - (3 * cw + 2 * gap) / 2;
    DIFFICULTIES.forEach((d, i) => {
      const x = x0 + i * (cw + gap), y = 430;
      this.mcard(x, y, cw, 130, true, () => {
        difficulty = i;
        this.lobby = new Lobby(Date.now(), d);
        this.menu = false; this.dirty = true;
      }, i === difficulty ? COLOR.brass : COLOR.panelEdge);
      this.mtext(x + cw / 2, y + 22, d.name, 24, i === difficulty ? TEXT.gold : TEXT.parchment, { fontFamily: SERIF, fontStyle: 'bold' }).setOrigin(0.5, 0);
      this.mtext(x + cw / 2, y + 62, d.text, 13, TEXT.parchment, { align: 'center', wordWrap: { width: cw - 36 }, lineSpacing: 3 }).setOrigin(0.5, 0);
    });
    this.mtext(W / 2, 590, 'Pick one to begin.', 13, TEXT.dim).setOrigin(0.5);
  }

  /** The Wyrmgate: a shared draft. Offerings in a row, the choosing order beneath, most wounded first. */
  private drawGate(): void {
    const L = this.lobby, d = L.draft!, m = this.modal;
    m.add(this.add.rectangle(W / 2, H / 2, W, H, 0x05070b, 0.86).setInteractive());
    const turn = L.draftTurn;
    this.mtext(W / 2, 56, 'THE WYRMGATE OPENS', 36, TEXT.brass, { fontFamily: SERIF, fontStyle: 'bold' }).setOrigin(0.5);
    const sub = L.draftDone ? 'The gate closes.' : turn === YOU ? 'Your turn. Claim one offering: the hero joins your bench, carrying the item.'
      : `${L.seats[turn!].name} is choosing…`;
    this.mtext(W / 2, 98, sub, 15, turn === YOU ? TEXT.gold : TEXT.parchment, { fontStyle: turn === YOU ? 'bold' : 'normal' }).setOrigin(0.5);

    const n = d.offers.length, cw = 128, gap = 8, ch = 268;
    const x0 = W / 2 - (n * cw + (n - 1) * gap) / 2, y = 130;
    d.offers.forEach((o, i) => {
      const x = x0 + i * (cw + gap);
      const def = UNITS[o.defId], item = ITEMS[o.item];
      const open = o.takenBy === null;
      const mine = turn === YOU && open;
      const zone = this.mcard(x, y, cw, ch, mine, () => this.act(() => { L.draftPick(i); this.gateClock = 0; }), open ? COST_COLOR[def.cost] : COLOR.panelEdge);
      zone.on('pointerover', (p: Phaser.Input.Pointer) => this.showTip(p.x, p.y, ...this.unitTip(def, 1, [o.item])));
      zone.on('pointerout', () => this.hideTip());
      const a = open ? 1 : 0.3;
      const token = new UnitToken(this, x + cw / 2, y + 52, def, 1, 0, false, [], 28, false).setAlpha(a);
      m.add(token);
      this.mtext(x + cw / 2, y + 100, def.name, 12, TEXT.parchment, { fontStyle: 'bold', align: 'center', wordWrap: { width: cw - 12 } }).setOrigin(0.5, 0).setAlpha(a);
      this.mtext(x + cw / 2, y + 136, unitTraits(def).map(t => TRAITS[t].name).join('\n'), 11, TEXT.dim, { align: 'center', lineSpacing: 1 }).setOrigin(0.5, 0).setAlpha(a);
      const owned = this.state.units.filter(u => u.defId === o.defId).reduce((k, u) => k + Math.pow(3, u.star - 1), 0);
      if (owned && open) this.mtext(x + cw / 2, y + 180, `you own ×${owned}`, 11, owned % 3 === 2 ? TEXT.good : TEXT.dim).setOrigin(0.5, 0);
      const ic = this.add.container(0, 0).setAlpha(a); m.add(ic);
      this.itemIcon(x + cw / 2, y + 212, 34, item, ic);
      this.mtext(x + cw / 2, y + 234, item.name, 11, TEXT.gold, { align: 'center', wordWrap: { width: cw - 10 } }).setOrigin(0.5, 0).setAlpha(a);
      if (!open) {
        const by = L.seats[o.takenBy!];
        const g = this.add.graphics(); g.fillStyle(0x000000, 0.7); g.fillCircle(x + cw / 2, y + 52, 19); g.fillStyle(by.color, 1); g.fillCircle(x + cw / 2, y + 52, 16); m.add(g);
        this.mtext(x + cw / 2, y + 52, by.sigil, by.sigil.length > 2 ? 9 : 12, '#141018', { fontStyle: 'bold' }).setOrigin(0.5);
        this.mtext(x + cw / 2, y + 178, by.id === YOU ? 'claimed by you' : `claimed by\n${by.short}`, 11, by.id === YOU ? '#7fe3d8' : TEXT.parchment, { fontStyle: 'bold', align: 'center' }).setOrigin(0.5, 0);
      }
    });

    // choosing order
    this.mtext(W / 2, 424, 'Choosing order: lowest health first', 12, TEXT.dim).setOrigin(0.5);
    const ow = 96, ox0 = W / 2 - d.order.length * ow / 2;
    d.order.forEach((id, i) => {
      const seat = L.seats[id], x = ox0 + i * ow + ow / 2, cur = i === d.turn, done = i < d.turn;
      const g = this.add.graphics().setAlpha(done ? 0.35 : 1);
      if (cur) { g.lineStyle(3, COLOR.parchment, 1); g.strokeCircle(x, 468, 21); }
      g.fillStyle(seat.color, 1); g.fillCircle(x, 468, 16);
      m.add(g);
      this.mtext(x, 468, seat.sigil, seat.sigil.length > 2 ? 9 : 12, '#141018', { fontStyle: 'bold' }).setOrigin(0.5).setAlpha(done ? 0.35 : 1);
      this.mtext(x, 494, seat.short, 11, id === YOU ? '#7fe3d8' : cur ? TEXT.parchment : TEXT.dim, { fontStyle: cur ? 'bold' : 'normal' }).setOrigin(0.5, 0);
      this.mtext(x, 509, `${seat.state.hp} hp`, 10, TEXT.dim).setOrigin(0.5, 0);
    });
    this.mtext(W / 2, 560, 'Hover an offering for details. With a full bench the hero is paid out in gold and the item goes to your stash.', 12, TEXT.dim).setOrigin(0.5);
  }

  private drawTavern(): void {
    const s = this.state;
    const x = RIGHT_X + 12, w = W - RIGHT_X - 24;
    this.label(x, 10, 'TAVERN', 18, TEXT.brass, { fontFamily: SERIF, fontStyle: 'bold' });
    const odds = CONFIG.shopOdds[s.level];
    this.label(W - 12, 16, 'odds', 11, TEXT.dim).setOrigin(1, 0);
    odds.forEach((o, i) => {
      this.label(x + 4 + i * 50, 38, `${o}%`, 12, '#' + COST_COLOR[i + 1].toString(16).padStart(6, '0'), { fontStyle: 'bold' });
    });
    this.hoverZone(x, 8, w, 46, 'Tavern odds', `Chance for each tavern slot to offer a hero of cost 1 to 5 at your level (${s.level}). Higher levels find costlier heroes.`);

    s.shop.forEach((defId, i) => {
      const y = 60 + i * 80, h = 74;
      const g = this.add.graphics();
      this.ui.add(g);
      if (!defId) {
        g.fillStyle(COLOR.slot, 1); g.fillRoundedRect(x, y, w, h, 8);
        this.label(x + w / 2, y + h / 2, 'recruited', 12, TEXT.dim).setOrigin(0.5);
        return;
      }
      const def = UNITS[defId];
      const can = s.gold >= def.cost && s.phase !== 'over';
      const owned = s.units.filter(u => u.defId === defId).reduce((n, u) => n + Math.pow(3, u.star - 1), 0);
      const draw = (hover: boolean) => {
        g.clear();
        g.fillStyle(hover && can ? 0x2c3852 : 0x222a3c, 1); g.fillRoundedRect(x, y, w, h, 8);
        g.lineStyle(2, COST_COLOR[def.cost], can ? 1 : 0.4); g.strokeRoundedRect(x, y, w, h, 8);
        g.fillStyle(COST_COLOR[def.cost], can ? 1 : 0.4); g.fillCircle(x + 36, y + h / 2, 24);
        g.fillStyle(art ? 0x161a26 : TRAITS[def.race].color, art ? 1 : can ? 1 : 0.4); g.fillCircle(x + 36, y + h / 2, art ? 22 : 20);
      };
      const art = hasSprite(this, def.id);
      draw(false);
      const a = can ? 1 : 0.45;
      if (art) {
        const img = this.add.image(x + 36, y + h / 2 + 22, spriteKey(def.id)).setOrigin(0.5, 1).setAlpha(a);
        img.setScale(Math.min(54 / img.height, 60 / img.width));
        this.ui.add(img);
      } else this.label(x + 36, y + h / 2, classAbbr(def), 12, '#1a1420', { fontStyle: 'bold' }).setOrigin(0.5).setAlpha(a);
      this.label(x + 70, y + 9, def.name, def.name.length > 21 ? 12 : 14, TEXT.parchment, { fontStyle: 'bold' }).setAlpha(a);
      this.label(x + 70, y + 29, unitTraits(def).map(t => TRAITS[t].name).join(' · '), 12, TEXT.dim).setAlpha(a);
      this.label(x + 70, y + 48, `${def.cost} gold`, 13, TEXT.gold, { fontStyle: 'bold' }).setAlpha(a);
      if (owned > 0) this.label(x + w - 10, y + 48, `owned ×${owned}`, 12, owned % 3 === 2 ? TEXT.good : TEXT.dim).setOrigin(1, 0);
      const zone = this.hoverZone(x, y, w, h, ...this.unitTip(def, 1));
      zone.input!.cursor = can ? 'pointer' : 'default';
      zone.on('pointerover', () => draw(true)); zone.on('pointerout', () => draw(false));
      zone.on('pointerdown', () => {
        if (!this.state.buy(i) && can) this.toast('Bench is full', TEXT.bad);
        this.dirty = true;
      });
    });

    // --- purse, level, XP ---
    const y0 = 464;
    this.label(x, y0, `${s.gold}`, 30, TEXT.gold, { fontFamily: SERIF, fontStyle: 'bold' });
    this.label(x + 4 + String(s.gold).length * 18, y0 + 14, 'gold', 13, TEXT.gold);
    const streak = s.winStreak >= 2 ? `${s.winStreak} wins in a row` : s.lossStreak >= 2 ? `${s.lossStreak} losses in a row` : '';
    this.label(W - 12, y0 + 2, `interest +${s.interest}`, 12, s.interest >= CONFIG.interestCap ? TEXT.good : TEXT.dim).setOrigin(1, 0);
    this.label(W - 12, y0 + 18, streak, 12, TEXT.dim).setOrigin(1, 0);
    this.hoverZone(x, y0, w, 36, 'Income', `Each round: ${CONFIG.baseIncome} gold, +1 for a win, +1 interest per ${CONFIG.interestPer} gold banked (max ${CONFIG.interestCap}), plus a bonus for win or loss streaks of 2 or more.`);
    const max = s.level >= CONFIG.maxLevel;
    this.label(x, y0 + 42, `Level ${s.level}`, 15, TEXT.parchment, { fontStyle: 'bold' });
    this.label(W - 12, y0 + 44, max ? 'max level' : `XP ${s.xp}/${s.xpNeeded}`, 12, TEXT.dim).setOrigin(1, 0);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.6); g.fillRoundedRect(x, y0 + 64, w, 8, 3);
    g.fillStyle(COLOR.mana, 1); g.fillRoundedRect(x, y0 + 64, w * (max ? 1 : s.xp / s.xpNeeded), 8, 3);
    this.ui.add(g);

    // --- actions ---
    const live = s.phase !== 'over';
    const half = (w - 8) / 2;
    this.button(x, 546, half, 40, `Reroll  ${CONFIG.rerollCost}g  [R]`, live && s.gold >= CONFIG.rerollCost, () => this.act(() => s.reroll()), 0x2a3550, 13);
    this.button(x + half + 8, 546, half, 40, `Buy XP  ${CONFIG.xpCost}g  [X]`, live && !max && s.gold >= CONFIG.xpCost, () => this.act(() => s.buyXp()), 0x2a3550, 13);
    this.button(x, 594, half, 30, s.shopLocked ? 'Tavern locked' : 'Lock tavern', live, () => this.act(() => { s.shopLocked = !s.shopLocked; }), s.shopLocked ? 0x5a4a20 : 0x222a3c, 12);
    this.button(x + half + 8, 594, half, 30, `Speed ${this.speed}×`, true, () => { this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 4 : 1; this.dirty = true; }, 0x222a3c, 12);
    if (s.phase === 'planning') {
      this.button(x, 636, w, 68, s.boardUnits.length ? 'TO BATTLE  [Space]' : 'Field a hero first', s.boardUnits.length > 0, () => this.startBattle(), 0x7a2f22, 18);
    } else {
      this.button(x, 636, w, 68, s.phase === 'combat' ? 'Battle in progress…' : 'Campaign over', false, () => undefined, 0, 15);
    }
  }

  private drawGameOver(): void {
    const L = this.lobby;
    const place = L.you.place, won = place === 1;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.8).setInteractive();
    this.ui.add(shade);
    this.label(W / 2, 110, won ? 'THE GATE IS YOURS' : 'YOUR WARBAND FALLS', 54, won ? TEXT.gold : TEXT.bad, { fontFamily: SERIF, fontStyle: 'bold' }).setOrigin(0.5);
    const champ = L.seats.find(s => s.place === 1);
    this.label(W / 2, 166, won ? `Champion of eight after ${L.report?.round ?? L.round} rounds, on ${DIFFICULTIES[difficulty].name}.`
      : `You placed ${ordinal(place)} of ${L.seats.length}, out in round ${L.report?.round ?? L.round}. ${champ ? `${champ.name} took the gate.` : ''}`, 17).setOrigin(0.5);
    [...L.seats].sort((a, b) => a.place - b.place).forEach((seat, i) => {
      const y = 208 + i * 38, x = W / 2 - 230, me = seat.id === YOU;
      const g = this.add.graphics();
      g.fillStyle(me ? 0x1d3540 : 0x161c29, 1); g.fillRoundedRect(x, y, 460, 32, 6);
      g.fillStyle(seat.color, 1); g.fillCircle(x + 64, y + 16, 11);
      this.ui.add(g);
      this.label(x + 14, y + 7, ordinal(seat.place), 15, seat.place === 1 ? TEXT.gold : TEXT.dim, { fontStyle: 'bold' });
      this.label(x + 64, y + 16, seat.sigil, seat.sigil.length > 2 ? 8 : 10, '#141018', { fontStyle: 'bold' }).setOrigin(0.5);
      this.label(x + 86, y + 7, me ? 'You' : seat.name, 15, me ? '#7fe3d8' : TEXT.parchment, { fontStyle: 'bold' });
      this.label(x + 446, y + 9, me ? '' : seat.title, 12, TEXT.dim).setOrigin(1, 0);
    });
    this.button(W / 2 - 110, 528, 220, 54, 'New campaign', true, () => this.scene.restart(), 0x7a2f22, 18);
  }

  private toast(msg: string, color: string, delay = 0): void {
    if (delay) { this.time.delayedCall(delay, () => this.toast(msg, color)); return; }
    const t = this.add.text(610, 582, msg, { fontFamily: SERIF, fontSize: '20px', color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 4, resolution: 2 }).setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: t, y: 540, alpha: 0, duration: 1600, ease: 'Cubic.easeIn', onComplete: () => t.destroy() });
  }

  // =====================================================================
  // Planning tokens: drag and drop
  // =====================================================================
  private locXY(loc: Loc): { x: number; y: number } {
    return loc.zone === 'bench' ? benchXY(loc.idx) : hexXY(loc.col, loc.row);
  }

  private dropTargetAt(x: number, y: number): DropTarget {
    if (x > RIGHT_X) return 'sell';
    const idx = Math.round((x - BENCH_X0) / BENCH_DX);
    if (Math.abs(y - BENCH_Y) < 44 && idx >= 0 && idx < CONFIG.benchSize && Math.abs(x - benchXY(idx).x) < BENCH_DX / 2) return { zone: 'bench', idx };
    let best: Loc | null = null, bestD = HEX * 0.95;
    for (let row = PLAYER_ROW_MIN; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const p = hexXY(col, row); const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = { zone: 'board', col, row }; }
    }
    return best;
  }

  private makeToken(u: OwnedUnit): void {
    const { x, y } = this.locXY(u.loc);
    const def = UNITS[u.defId];
    const token = new UnitToken(this, x, y, def, u.star, 0, false, u.items).setDepth(10);
    this.tokenUids.set(token, u.uid);
    token.setInteractive({ useHandCursor: true });
    this.input.setDraggable(token);
    token.on('pointerover', (p: Phaser.Input.Pointer) => { this.hoverUid = u.uid; this.showTip(p.x, p.y, ...this.unitTip(def, u.star, u.items)); });
    token.on('pointerout', () => { if (this.hoverUid === u.uid) this.hoverUid = null; this.hideTip(); });
    token.on('dragstart', () => { this.hideTip(); this.dragging = true; token.setDepth(50); this.drawDropHint(u); });
    token.on('drag', (_p: Phaser.Input.Pointer, dx: number, dy: number) => token.setPosition(dx, dy));
    token.on('dragend', (p: Phaser.Input.Pointer) => {
      this.dragging = false; this.dropHint.clear(); this.dirty = true;
      const target = this.dropTargetAt(p.x, p.y);
      if (target === 'sell') { this.state.sell(u.uid); return; }
      if (!target) return;
      const s = this.state;
      if (!s.moveUnit(u.uid, target) && target.zone === 'board' && u.loc.zone === 'bench') {
        this.toast(s.phase === 'combat' ? 'Wait for the battle to end' : `Level ${s.level} fields ${s.teamSize} heroes. Buy XP to field more`, TEXT.bad);
      }
    });
    this.tokens.push(token);
  }

  private drawDropHint(u: OwnedUnit): void {
    const g = this.dropHint; g.clear();
    if (this.state.phase === 'planning') {
      g.lineStyle(2, COLOR.player, 0.7);
      for (let row = PLAYER_ROW_MIN; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
        const p = hexXY(col, row); this.hexPath(g, p.x, p.y, HEX - 5); g.strokePath();
      }
    }
    g.fillStyle(0x7a2f22, 0.35); g.fillRect(RIGHT_X + 2, 0, W - RIGHT_X - 2, H);
    g.lineStyle(3, COLOR.enemy, 0.9); g.strokeRect(RIGHT_X + 4, 3, W - RIGHT_X - 7, H - 6);
    const t = this.add.text((RIGHT_X + W) / 2, 30, `Drop to sell for ${sellValue(u.defId, u.star)} gold`, { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#7a2f22', padding: { x: 10, y: 6 }, resolution: 2 }).setOrigin(0.5).setDepth(60);
    const off = () => { t.destroy(); this.input.off('dragend', off); };
    this.input.on('dragend', off);
  }

  // =====================================================================
  // Battle: drive the sim on a fixed timestep and draw its events
  // =====================================================================
  private startBattle(): void {
    if (this.menu || this.state.phase !== 'planning' || this.dragging || !this.state.boardUnits.length || this.lobby.draft) return;
    this.scout = null;
    const inits = this.lobby.startCombat();
    if (!inits) return;
    this.sim = new CombatSim(inits, this.lobby.rng.int(1e9));
    const hunted = this.lobby.kind === 'hunt' ? this.lobby.huntBoard : [];
    let foeIdx = 0;
    this.acc = 0; this.ending = false;
    for (const u of this.sim.units) {
      const start = hexXY(u.prevCol, u.prevRow);
      const prey = u.team === 1 ? hunted[foeIdx++] : undefined; // monsters wear their loot where items would go
      const token = new UnitToken(this, start.x, start.y, u.def, u.star, u.team, true, prey?.lootItem ? [prey.lootItem] : u.items);
      token.setInteractive();
      const note = prey ? this.lootNote(prey) : '';
      token.on('pointerover', (p: Phaser.Input.Pointer) => this.showTip(p.x, p.y, ...this.unitTip(u.def, u.star, u.items, note)));
      token.on('pointerout', () => this.hideTip());
      if (u.team === 1) { token.setAlpha(0); this.tweens.add({ targets: token, alpha: 1, duration: 300 }); }
      this.combatTokens.set(u.uid, token);
    }
    this.dirty = true;
  }

  update(_time: number, delta: number): void {
    if (this.dirty && !this.dragging) { this.dirty = false; this.refresh(); }
    this.tickGate(delta);
    const sim = this.sim;
    if (!sim) return;
    this.acc += Math.min(delta, 100) / 1000 * this.speed;
    while (this.acc >= TICK && sim.winner === null) {
      this.acc -= TICK;
      sim.step(TICK);
      for (const e of sim.events.splice(0)) this.drawEvent(e);
    }
    const k = Math.min(1, delta / 1000 * 14 * this.speed);
    for (const u of sim.units) {
      const token = this.combatTokens.get(u.uid);
      if (!token || !u.alive) continue;
      const a = hexXY(u.prevCol, u.prevRow), b = hexXY(u.col, u.row), t = Phaser.Math.Clamp(u.moveT, 0, 1);
      const tx = a.x + (b.x - a.x) * t, ty = a.y + (b.y - a.y) * t;
      token.x += (tx - token.x) * k; token.y += (ty - token.y) * k;
      token.setDepth(10 + token.y / 1000);
      token.setBars(u.hp / u.maxHp, u.shield / u.maxHp, u.mana / u.maxMana, u.team);
      token.setScale(u.stun > 0 ? 0.88 : 1);
    }
    if (sim.winner !== null && !this.ending) {
      this.ending = true;
      const w = sim.winner;
      const text = w === 0 ? 'ROUND WON' : w === 1 ? 'ROUND LOST' : 'STALEMATE';
      const banner = this.add.text(610, 300, text, { fontFamily: SERIF, fontSize: '54px', fontStyle: 'bold', color: w === 0 ? TEXT.gold : w === 1 ? TEXT.bad : TEXT.parchment, stroke: '#000000', strokeThickness: 8, resolution: 2 }).setOrigin(0.5).setDepth(70).setScale(0.6);
      this.tweens.add({ targets: banner, scale: 1, duration: 300, ease: 'Back.easeOut' });
      this.time.delayedCall(1500, () => { banner.destroy(); this.finishBattle(); });
    }
  }

  /** While the Wyrmgate is open, rivals take their turns one beat at a time so you can watch the offerings go. */
  private tickGate(delta: number): void {
    const L = this.lobby;
    if (!L.draft || this.menu) { this.gateClock = 0; return; }
    if (!L.draftDone && L.draftTurn === YOU) return;
    this.gateClock += delta;
    if (this.gateClock < (L.draftDone ? 1300 : 650)) return;
    this.gateClock = 0;
    if (L.draftDone) L.closeGate(); else L.draftAiPick();
    this.dirty = true;
  }

  private finishBattle(): void {
    const sim = this.sim;
    if (!sim || sim.winner === null) return;
    const L = this.lobby;
    const r = L.resolveRound({ winner: sim.winner, finalUnits: sim.units });
    for (const t of this.combatTokens.values()) t.destroy();
    this.combatTokens.clear();
    this.sim = null;
    this.dirty = true;
    if (!r || L.over) return;
    let wait = 0;
    const say = (msg: string, color: string) => { this.toast(msg, color, wait); wait += 700; };
    if (r.taken) say(`You take ${r.taken} damage`, TEXT.bad);
    else if (r.dealt && r.foe.kind === 'rival') say(`${L.seats[r.foe.seatId].short} takes ${r.dealt} damage`, TEXT.good);
    const loot = [...r.lootItems.map(id => ITEMS[id].name), r.lootGold ? `${r.lootGold} gold` : ''].filter(Boolean);
    if (loot.length) say(`Loot: ${loot.join(', ')}`, TEXT.gold);
    for (const id of r.fallen) if (id !== YOU) say(`${L.seats[id].name} has fallen`, TEXT.parchment);
  }

  private floatText(x: number, y: number, s: string, color: string, size = 14): void {
    const t = this.add.text(x + Phaser.Math.Between(-10, 10), y, s, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#000000', strokeThickness: 3, resolution: 2 }).setOrigin(0.5).setDepth(30);
    this.tweens.add({ targets: t, y: y - 34, alpha: 0, duration: 750 / Math.sqrt(this.speed), ease: 'Quad.easeIn', onComplete: () => t.destroy() });
  }

  private projectile(from: UnitToken, to: UnitToken, color: number, r: number, ms: number): void {
    const c = this.add.circle(from.x, from.y, r, color).setDepth(25);
    this.tweens.add({ targets: c, x: to.x, y: to.y, duration: ms / this.speed, onComplete: () => c.destroy() });
  }

  private ring(x: number, y: number, radius: number, color: number, fill: boolean): void {
    const c = this.add.circle(x, y, radius, color, fill ? 0.35 : 0).setDepth(8).setScale(0.3);
    c.setStrokeStyle(3, color, 0.9);
    this.tweens.add({ targets: c, scale: 1, alpha: 0, duration: 450 / Math.sqrt(this.speed), ease: 'Quad.easeOut', onComplete: () => c.destroy() });
  }

  private drawEvent(e: CombatEvent): void {
    const tok = (uid: number) => this.combatTokens.get(uid);
    switch (e.type) {
      case 'attack': {
        const a = tok(e.from), b = tok(e.to);
        if (!a || !b) break;
        if (e.ranged) this.projectile(a, b, 0xf2e6c0, 4, 130);
        else { // melee: a quick lunge toward the target
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          a.x += dx / d * 12; a.y += dy / d * 12;
        }
        if (e.dodged) this.floatText(b.x, b.y - 30, 'dodge', '#cfd8e3', 12);
        break;
      }
      case 'damage': {
        const t = tok(e.uid);
        if (t && e.amount > 0) this.floatText(t.x, t.y - 24, `${e.amount}${e.crit ? '!' : ''}`, e.dmgType === 'magic' ? COLOR.magic : COLOR.physical, e.crit ? 18 : 13);
        break;
      }
      case 'heal': { const t = tok(e.uid); if (t) this.floatText(t.x, t.y - 24, `+${e.amount}`, COLOR.heal, 14); break; }
      case 'shield': { const t = tok(e.uid); if (t) this.ring(t.x, t.y, 36, 0xffffff, false); break; }
      case 'cast': {
        const t = tok(e.uid);
        if (!t) break;
        this.ring(t.x, t.y, 34, COLOR.brass, false);
        this.floatText(t.x, t.y - 44, e.name, TEXT.brass, 13);
        break;
      }
      case 'bolt': { const a = tok(e.from), b = tok(e.to); if (a && b) this.projectile(a, b, 0xb98cff, 7, 160); break; }
      case 'aoe': {
        const p = hexXY(e.col, e.row);
        this.ring(p.x, p.y, (e.radius + 0.5) * HEX * 1.75, e.team === 0 ? COLOR.player : COLOR.enemy, true);
        break;
      }
      case 'revive': {
        const t = tok(e.uid);
        if (!t) break;
        this.ring(t.x, t.y, 40, 0x9fe0b0, true);
        this.floatText(t.x, t.y - 44, 'rises!', '#9fe0b0', 14);
        break;
      }
      case 'note': { const t = tok(e.uid); if (t) this.floatText(t.x, t.y - 30, e.text, '#cfd8e3', 12); break; }
      case 'death': {
        const t = tok(e.uid);
        if (!t) break;
        this.combatTokens.delete(e.uid);
        t.disableInteractive();
        this.tweens.add({ targets: t, alpha: 0, scale: 0.5, duration: 350, onComplete: () => t.destroy() });
        break;
      }
    }
  }
}
