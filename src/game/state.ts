/**
 * One player's side of the game: gold, interest, XP, tavern, bench/board, star-ups, items.
 * Pure logic with no rendering. The Lobby runs one GameState per seat (you and each rival)
 * over a shared hero pool, and owns the round flow.
 */
import { CONFIG, streakBonus } from '../data/config';
import { UNIT_LIST, UNITS } from '../data/units';
import { addItem } from '../data/items';
import { COLS, PLAYER_ROW_MIN, ROWS } from '../sim/hex';
import { RNG } from '../sim/rng';

export type Loc = { zone: 'bench'; idx: number } | { zone: 'board'; col: number; row: number };
export interface OwnedUnit { uid: number; defId: string; star: number; loc: Loc; items: string[] }
export type Phase = 'planning' | 'combat' | 'over';

export interface Income { base: number; interest: number; streak: number; win: number; total: number }

export function sameLoc(a: Loc, b: Loc): boolean {
  if (a.zone === 'bench' && b.zone === 'bench') return a.idx === b.idx;
  if (a.zone === 'board' && b.zone === 'board') return a.col === b.col && a.row === b.row;
  return false;
}

export function sellValue(defId: string, star: number): number {
  const cost = UNITS[defId].cost;
  const v = cost * Math.pow(3, star - 1);
  return star > 1 && cost > 1 ? v - 1 : v;
}

export class GameState {
  gold = CONFIG.startGold;
  level = CONFIG.startLevel;
  xp = 0;
  hp = CONFIG.startHp;
  phase: Phase = 'planning';
  winStreak = 0;
  lossStreak = 0;
  units: OwnedUnit[] = [];
  shop: (string | null)[] = [];
  shopLocked = false;
  pool: Record<string, number> = {};
  /** Names of heroes that starred up since the UI last looked (for feedback). */
  starUps: { defId: string; star: number }[] = [];
  /** Loose items not yet given to a hero. */
  stash: string[] = [];
  readonly rng: RNG;
  private nextUid = 1;

  /** Pass the lobby's shared pool so every player draws heroes from the same supply. */
  constructor(seed = Date.now(), pool?: Record<string, number>) {
    this.rng = new RNG(seed);
    if (pool) this.pool = pool;
    else for (const u of UNIT_LIST) this.pool[u.id] = CONFIG.poolSize[u.cost];
    this.rollShop();
  }

  // ---------- queries ----------
  get boardUnits(): OwnedUnit[] { return this.units.filter(u => u.loc.zone === 'board'); }
  get benchUnits(): OwnedUnit[] { return this.units.filter(u => u.loc.zone === 'bench'); }
  get teamSize(): number { return this.level; }
  get xpNeeded(): number { return this.level >= CONFIG.maxLevel ? 0 : CONFIG.xpToLevel[this.level]; }
  get interest(): number { return Math.min(CONFIG.interestCap, Math.floor(this.gold / CONFIG.interestPer)); }
  unitAt(loc: Loc): OwnedUnit | undefined { return this.units.find(u => sameLoc(u.loc, loc)); }
  private freeBenchIdx(): number {
    for (let i = 0; i < CONFIG.benchSize; i++) if (!this.unitAt({ zone: 'bench', idx: i })) return i;
    return -1;
  }

  // ---------- shop ----------
  rollShop(): void {
    const odds = CONFIG.shopOdds[this.level];
    this.shop = [];
    for (let i = 0; i < CONFIG.shopSize; i++) {
      let cost = this.rng.weighted(odds) + 1;
      let pick: string | null = null;
      for (; cost >= 1 && !pick; cost--) {
        const candidates = UNIT_LIST.filter(u => u.cost === cost);
        const idx = this.rng.weighted(candidates.map(u => this.pool[u.id]));
        if (idx >= 0) pick = candidates[idx].id;
      }
      this.shop.push(pick);
    }
  }

  reroll(): boolean {
    if (this.phase === 'over' || this.gold < CONFIG.rerollCost) return false;
    this.gold -= CONFIG.rerollCost;
    this.rollShop();
    return true;
  }

  buyXp(): boolean {
    if (this.phase === 'over' || this.gold < CONFIG.xpCost || this.level >= CONFIG.maxLevel) return false;
    this.gold -= CONFIG.xpCost;
    this.addXp(CONFIG.xpPerBuy);
    return true;
  }

  addXp(n: number): void {
    if (this.level >= CONFIG.maxLevel) return;
    this.xp += n;
    while (this.level < CONFIG.maxLevel && this.xp >= CONFIG.xpToLevel[this.level]) {
      this.xp -= CONFIG.xpToLevel[this.level];
      this.level++;
    }
    if (this.level >= CONFIG.maxLevel) this.xp = 0;
  }

  /** Buy the hero in a shop slot. With a full bench it still works if the purchase completes a star-up. */
  buy(slot: number): boolean {
    const defId = this.shop[slot];
    if (!defId || this.phase === 'over') return false;
    const cost = UNITS[defId].cost;
    if (this.gold < cost) return false;
    const idx = this.freeBenchIdx();
    const unit: OwnedUnit = { uid: this.nextUid++, defId, star: 1, loc: { zone: 'bench', idx }, items: [] };
    this.units.push(unit);
    this.combine();
    if (idx < 0 && this.units.includes(unit)) { // no room and no star-up: undo
      this.units = this.units.filter(u => u !== unit);
      return false;
    }
    this.gold -= cost;
    this.pool[defId]--;
    this.shop[slot] = null;
    return true;
  }

  sell(uid: number): boolean {
    const unit = this.units.find(u => u.uid === uid);
    if (!unit || this.phase === 'over') return false;
    if (this.phase === 'combat' && unit.loc.zone === 'board') return false;
    this.units = this.units.filter(u => u !== unit);
    this.gold += sellValue(unit.defId, unit.star);
    this.pool[unit.defId] += Math.pow(3, unit.star - 1);
    this.stash.push(...unit.items);
    return true;
  }

  // ---------- items ----------
  /** Why a stash item cannot go on a hero right now, or null if it can. */
  equipBlocker(stashIdx: number, uid: number): string | null {
    const unit = this.units.find(u => u.uid === uid);
    const item = this.stash[stashIdx];
    if (!unit || !item || this.phase === 'over') return 'Nothing to equip';
    if (this.phase === 'combat' && unit.loc.zone === 'board') return 'Wait for the battle to end';
    if (!addItem(unit.items, item)) return `${UNITS[unit.defId].name.split(',')[0]} is carrying all they can`;
    return null;
  }

  /** Give a stash item to a hero. Two components on one hero fuse into a full item. Items stay until the hero is sold. */
  equip(stashIdx: number, uid: number): boolean {
    if (this.equipBlocker(stashIdx, uid)) return false;
    const unit = this.units.find(u => u.uid === uid)!;
    unit.items = addItem(unit.items, this.stash[stashIdx])!;
    this.stash.splice(stashIdx, 1);
    return true;
  }

  // ---------- star-ups ----------
  /** Merge every set of 3 identical heroes into one of the next star. During combat only bench heroes merge. */
  combine(): void {
    for (let changed = true; changed;) {
      changed = false;
      const groups = new Map<string, OwnedUnit[]>();
      for (const u of this.units) {
        if (u.star >= 3) continue;
        if (this.phase === 'combat' && u.loc.zone === 'board') continue;
        const k = `${u.defId}:${u.star}`;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k)!.push(u);
      }
      for (const group of groups.values()) {
        if (group.length < 3) continue;
        // Keep the fielded copy if there is one, otherwise the left-most bench copy.
        const rank = (u: OwnedUnit) => u.loc.zone === 'board' ? -1 : u.loc.idx < 0 ? 99 : u.loc.idx;
        group.sort((a, b) => rank(a) - rank(b));
        const [keeper, a, b] = group;
        this.units = this.units.filter(u => u !== a && u !== b);
        // The merged copies hand their items to the keeper; whatever does not fit goes back to the stash.
        for (const item of [...a.items, ...b.items]) {
          const next = addItem(keeper.items, item);
          if (next) keeper.items = next; else this.stash.push(item);
        }
        keeper.star++;
        this.starUps.push({ defId: keeper.defId, star: keeper.star });
        changed = true;
        break;
      }
    }
  }

  // ---------- positioning ----------
  moveUnit(uid: number, dest: Loc): boolean {
    const unit = this.units.find(u => u.uid === uid);
    if (!unit || this.phase === 'over') return false;
    const src = unit.loc;
    if (sameLoc(src, dest)) return false;
    if (this.phase === 'combat' && (src.zone === 'board' || dest.zone === 'board')) return false;
    if (dest.zone === 'board' && (dest.row < PLAYER_ROW_MIN || dest.row >= ROWS || dest.col < 0 || dest.col >= COLS)) return false;
    if (dest.zone === 'bench' && (dest.idx < 0 || dest.idx >= CONFIG.benchSize)) return false;
    const occupant = this.unitAt(dest);
    if (occupant) { occupant.loc = src; unit.loc = dest; return true; }
    if (dest.zone === 'board' && src.zone === 'bench' && this.boardUnits.length >= this.teamSize) return false;
    unit.loc = dest;
    return true;
  }

  // ---------- round flow (driven by the Lobby) ----------
  /** A free hero, e.g. from the Wyrmgate. With no bench room it is paid out in gold and its items go to the stash. */
  grantUnit(defId: string, items: string[] = []): void {
    this.pool[defId]--;
    const idx = this.freeBenchIdx();
    const unit: OwnedUnit = { uid: this.nextUid++, defId, star: 1, loc: { zone: 'bench', idx }, items: [...items] };
    this.units.push(unit);
    this.combine();
    if (idx < 0 && this.units.includes(unit)) {
      this.units = this.units.filter(u => u !== unit);
      this.pool[defId]++;
      this.gold += UNITS[defId].cost;
      this.stash.push(...items);
    }
  }

  /** Record a battle result, pay income and XP, and refresh the tavern for the next round. */
  endRound(outcome: 'win' | 'loss' | 'draw'): Income {
    if (outcome === 'win') { this.winStreak++; this.lossStreak = 0; }
    else if (outcome === 'loss') { this.lossStreak++; this.winStreak = 0; }
    else { this.winStreak = 0; this.lossStreak = 0; }
    const income: Income = {
      base: CONFIG.baseIncome, interest: this.interest,
      streak: streakBonus(Math.max(this.winStreak, this.lossStreak)),
      win: outcome === 'win' ? CONFIG.winBonus : 0, total: 0,
    };
    income.total = income.base + income.interest + income.streak + income.win;
    this.gold += income.total;
    this.addXp(CONFIG.xpPerRound);
    if (!this.shopLocked) this.rollShop();
    this.phase = 'planning';
    this.combine();
    return income;
  }

  /** Eliminated: every hero goes back to the shared pool. */
  disband(): void {
    for (const u of this.units) this.pool[u.defId] += Math.pow(3, u.star - 1);
    this.units = [];
    this.phase = 'over';
  }
}
