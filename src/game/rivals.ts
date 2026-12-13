/**
 * The rivals: who they are (personas) and how they play (the brain).
 *
 * A rival plays by exactly the same rules as you. It owns a GameState, earns the same income,
 * shops from the same shared hero pool and only ever calls the public GameState actions.
 * What makes rivals different from each other is their persona: the bonds they chase,
 * how they handle gold and levels, the items they favour and how they line up.
 */
import { CONFIG } from '../data/config';
import { ITEMS, addItem, combineItems } from '../data/items';
import { TRAITS, activeTierIndex, countTraits } from '../data/traits';
import type { UnitDef } from '../data/types';
import { UNITS, unitTraits } from '../data/units';
import { COLS } from '../sim/hex';
import type { GameState, OwnedUnit } from './state';

/**
 * steady: balanced. greedy: banks gold for interest, spends late. tempo: spends early for a strong board now.
 * reroll: stays low level and digs for three-star cheap heroes. climb: rushes levels for costly heroes.
 */
export type Style = 'steady' | 'greedy' | 'tempo' | 'reroll' | 'climb';
export type Formation = 'center' | 'left' | 'right' | 'spread';

export interface Persona {
  id: string;
  name: string;
  /** Fits on a standings banner. */
  short: string;
  title: string;
  sigil: string;
  color: number;
  /** Bonds this rival builds around, most wanted first. */
  bonds: string[];
  style: Style;
  /** Favourite components. */
  items: string[];
  formation: Formation;
}

export const PERSONAS: Persona[] = [
  { id: 'gloam', name: 'The Gloam Regent', short: 'Regent', title: 'Keeper of the Unburied Court', sigil: 'GR', color: 0x8fa89c,
    bonds: ['undead', 'warlock', 'wizard'], style: 'climb', items: ['spellshard', 'moonvial'], formation: 'center' },
  { id: 'brakka', name: 'Thane Brakka Stonehand', short: 'Brakka', title: 'Shieldwall of the Deep Roads', sigil: 'BS', color: 0xc47a3a,
    bonds: ['dwarf', 'paladin', 'cleric'], style: 'greedy', items: ['rivet', 'wardcharm', 'heartroot'], formation: 'center' },
  { id: 'skarn', name: 'Skarn Three-Tusks', short: 'Skarn', title: 'Warchief of the Red Mire', sigil: 'ST', color: 0x8fb03a,
    bonds: ['orc', 'barbarian', 'fighter'], style: 'tempo', items: ['whetstone', 'heartroot'], formation: 'spread' },
  { id: 'vey', name: 'Lady Cinder Vey', short: 'Lady Vey', title: 'Mistress of the Quiet Knives', sigil: 'CV', color: 0xd04a86,
    bonds: ['rogue', 'tiefling', 'bard'], style: 'steady', items: ['whetstone', 'moonvial'], formation: 'left' },
  { id: 'quillon', name: 'Quillon Sparkwright', short: 'Quillon', title: 'Tinker-Sage of the Lamp Guild', sigil: 'QS', color: 0x5fc9c0,
    bonds: ['gnome', 'wizard', 'druid'], style: 'reroll', items: ['spellshard', 'moonvial'], formation: 'right' },
  { id: 'fennick', name: 'Fennick Hale', short: 'Fennick', title: 'Warden of the Greenway', sigil: 'FH', color: 0x6fbf7a,
    bonds: ['ranger', 'elf', 'druid'], style: 'tempo', items: ['quickstring', 'whetstone'], formation: 'right' },
  { id: 'ysra', name: 'Ysra Goldmantle', short: 'Ysra', title: 'Scion of the Old Flame', sigil: 'YG', color: 0xe6b830,
    bonds: ['dragonborn', 'paladin', 'wizard'], style: 'climb', items: ['spellshard', 'rivet'], formation: 'center' },
  { id: 'oswin', name: 'Prior Oswin Dray', short: 'Prior Oswin', title: 'Voice of the Long Vigil', sigil: 'OD', color: 0xf0e2a0,
    bonds: ['cleric', 'human', 'bard'], style: 'steady', items: ['heartroot', 'wardcharm', 'moonvial'], formation: 'center' },
  { id: 'marrow', name: 'Captain Hester Marrow', short: 'Cpt. Marrow', title: 'Paymaster of the Free Lances', sigil: 'HM', color: 0xd96a4a,
    bonds: ['fighter', 'human', 'ranger'], style: 'tempo', items: ['quickstring', 'rivet'], formation: 'left' },
  { id: 'bramble', name: 'Old Mother Bramble', short: 'Bramble', title: 'Who Speaks for the Pack', sigil: 'MB', color: 0xa8774f,
    bonds: ['beast', 'druid', 'barbarian'], style: 'reroll', items: ['quickstring', 'heartroot'], formation: 'spread' },
];

// ---------------------------------------------------------------------------------------------
// Valuation
// ---------------------------------------------------------------------------------------------
const COST_POWER = [0, 1, 1.6, 2.5, 3.8, 5.4];
const STAR_POWER = [0, 1, 1.9, 3.6];
const BOND_WEIGHT = [1, 0.85, 0.7];

function copies(s: GameState, defId: string): number {
  let n = 0;
  for (const u of s.units) if (u.defId === defId) n += Math.pow(3, u.star - 1);
  return n;
}

function affinity(p: Persona, def: UnitDef): number {
  let a = 0;
  for (const t of unitTraits(def)) { const i = p.bonds.indexOf(t); if (i >= 0) a += BOND_WEIGHT[i]; }
  return a;
}

/** How much this rival wants one more copy of a hero. */
function want(p: Persona, s: GameState, def: UnitDef, round: number): number {
  const c = copies(s, def.id);
  if (c >= 9) return 0;
  const aff = affinity(p, def);
  let v = COST_POWER[def.cost] + aff * 2.8;
  if (c > 0) v += 1.5 + (c % 3 === 2 ? 2.5 : 0);
  if (p.style === 'reroll' && def.cost <= 2 && aff > 0) v += 1.5;
  if (p.style === 'climb' && def.cost >= 4) v += 1;
  if (c === 0 && def.cost <= 2 && round > 12 && p.style !== 'reroll') v -= 2;
  return v;
}

function unitPower(u: OwnedUnit): number {
  const gear = u.items.reduce((n, id) => n + (ITEMS[id].kind === 'full' ? 1 : 0.5), 0);
  return COST_POWER[UNITS[u.defId].cost] * STAR_POWER[u.star] + gear * 0.7;
}

function bondScore(p: Persona, defIds: string[]): number {
  let v = 0;
  for (const [id, n] of Object.entries(countTraits(defIds))) {
    const trait = TRAITS[id];
    const idx = activeTierIndex(trait, n);
    if (idx < 0) continue;
    v += 0.5 * trait.tiers[idx].count * (1 + 0.25 * idx) * (p.bonds.includes(id) ? 1.8 : 1);
  }
  return v;
}

/** Value of a warband: hero strength, a liking for the rival's own kind, awake bonds, and enough bodies up front. */
function teamScore(p: Persona, team: OwnedUnit[], size = team.length): number {
  let v = bondScore(p, team.map(u => u.defId));
  let front = 0;
  for (const u of team) {
    const def = UNITS[u.defId];
    v += unitPower(u) + affinity(p, def) * 0.8;
    if (def.range <= 1) front++;
  }
  return v - Math.max(0, Math.ceil(size * 0.3) - front) * 1.5;
}

/** Pick the strongest warband of `size` heroes: greedy build, then one pass of swaps. */
function chooseBoard(p: Persona, s: GameState, size: number): OwnedUnit[] {
  // only the best copy of each hero can be fielded usefully
  const best = new Map<string, OwnedUnit>();
  for (const u of s.units) {
    const cur = best.get(u.defId);
    if (!cur || unitPower(u) > unitPower(cur)) best.set(u.defId, u);
  }
  const cands = [...best.values()];
  const team: OwnedUnit[] = [];
  while (team.length < size) {
    let pick: OwnedUnit | null = null, top = -Infinity;
    for (const u of cands) {
      if (team.includes(u)) continue;
      const v = teamScore(p, [...team, u], size);
      if (v > top) { top = v; pick = u; }
    }
    if (!pick) break;
    team.push(pick);
  }
  for (let i = 0; i < team.length; i++) {
    for (const u of cands) {
      if (team.includes(u)) continue;
      const trial = [...team]; trial[i] = u;
      if (teamScore(p, trial) > teamScore(p, team) + 0.01) team[i] = u;
    }
  }
  return team;
}

// ---------------------------------------------------------------------------------------------
// Economy
// ---------------------------------------------------------------------------------------------
/** Gold this rival refuses to dip below (so it keeps earning interest). */
function goldFloor(p: Persona, round: number, hp: number): number {
  if (hp < 35) return 0;
  const step = (table: [number, number][]) => { let v = 0; for (const [r, f] of table) if (round >= r) v = f; return v; };
  switch (p.style) {
    case 'tempo': return step([[6, 10], [15, 20]]);
    case 'steady': return step([[5, 10], [10, 20], [16, 30]]);
    case 'greedy': return hp < 55 ? 20 : step([[5, 10], [8, 20], [12, 30], [17, 40]]);
    case 'reroll': return hp < 50 ? 10 : step([[5, 10], [8, 20], [10, 30]]);
    case 'climb': return hp < 50 ? 10 : step([[5, 10], [9, 30], [14, 40]]);
  }
}

const LEVEL_PLAN: Record<Style, number[]> = { // round by which the rival wants level 4, 5, 6, 7, 8, 9
  tempo: [3, 5, 8, 12, 18, 28],
  steady: [3, 6, 10, 15, 21, 30],
  greedy: [4, 7, 11, 16, 22, 28],
  reroll: [4, 7, 11, 17, 24, 99],
  climb: [3, 6, 9, 13, 18, 24],
};
function targetLevel(p: Persona, round: number, hp: number): number {
  let lvl = 3;
  LEVEL_PLAN[p.style].forEach((r, i) => { if (round >= r) lvl = 4 + i; });
  return Math.min(CONFIG.maxLevel, lvl + (hp < 35 ? 1 : 0));
}

function buyPass(p: Persona, s: GameState, round: number, floor: number): void {
  for (let guard = 0; guard < 6; guard++) {
    const distinct = new Set(s.units.map(u => u.defId)).size;
    const filling = distinct < s.level + 1; // not enough bodies yet: take the best on offer
    let slot = -1, top = filling ? 0 : 3.4;
    s.shop.forEach((id, i) => {
      if (!id) return;
      const def = UNITS[id];
      const c = copies(s, id);
      const completes = c % 3 === 2;
      if (s.gold - def.cost < (completes || filling ? 0 : floor)) return;
      const v = want(p, s, def, round);
      if (v > top) { top = v; slot = i; }
    });
    if (slot < 0 || !s.buy(slot)) break;
  }
}

// ---------------------------------------------------------------------------------------------
// Bench, formation, items
// ---------------------------------------------------------------------------------------------
function sellSpares(p: Persona, s: GameState, team: OwnedUnit[], round: number): void {
  const fielded = new Set(team);
  const spare = s.units.filter(u => !fielded.has(u));
  const scored = spare.map(u => {
    const def = UNITS[u.defId];
    const c = copies(s, u.defId);
    const onBoard = team.find(t => t.defId === u.defId);
    let keep = want(p, s, def, round) - 4.4; // a prospect worth holding for a later level
    if (onBoard && onBoard.star < 3 && (def.cost <= 3 || c % 3 === 2 || p.style === 'reroll')) keep = Math.max(keep, 1 + (c % 3 === 2 ? 2 : 0));
    if (spare.filter(o => o.defId === u.defId && o.star === u.star).length >= 2) keep = Math.max(keep, 2);
    if (u.star >= 2) keep += 1;
    return { u, keep };
  }).sort((a, b) => b.keep - a.keep);
  scored.forEach((e, i) => { if (e.keep <= 0 || i >= 6) s.sell(e.u.uid); });
}

const COLUMN_ORDER: Record<Formation, number[]> = {
  center: [3, 2, 4, 1, 5, 0, 6],
  left: [1, 2, 0, 3, 4, 5, 6],
  right: [5, 4, 6, 3, 2, 1, 0],
  spread: [1, 5, 3, 0, 6, 2, 4],
};

/** Front-liners on the row facing the enemy, toughest in the middle of the formation; shooters and casters at the back. */
function arrange(p: Persona, s: GameState, team: OwnedUnit[]): void {
  const fielded = new Set(team);
  let b = 0;
  for (const u of s.units) if (!fielded.has(u)) u.loc = { zone: 'bench', idx: b++ };
  const cols = COLUMN_ORDER[p.formation];
  const tough = (u: OwnedUnit) => UNITS[u.defId].hp * STAR_POWER[u.star] + UNITS[u.defId].armor * 8;
  const front = team.filter(u => UNITS[u.defId].range <= 1).sort((x, y) => tough(y) - tough(x));
  const back = team.filter(u => UNITS[u.defId].range > 1).sort((x, y) => unitPower(y) - unitPower(x));
  front.forEach((u, i) => { u.loc = { zone: 'board', col: cols[i % COLS], row: 4 + Math.floor(i / COLS) }; });
  back.forEach((u, i) => { u.loc = { zone: 'board', col: cols[i % COLS], row: 7 - Math.floor(i / COLS) }; });
}

type Role = 'tank' | 'bruiser' | 'attack' | 'spell';
function role(def: UnitDef): Role {
  const martial = ['ranger', 'fighter', 'rogue', 'barbarian'].includes(def.class);
  if (def.range <= 1) return martial ? 'bruiser' : 'tank';
  return martial ? 'attack' : 'spell';
}
const FIT: Record<Role, Record<string, number>> = {
  tank: { rivet: 3, wardcharm: 3, heartroot: 3, moonvial: 1.5, whetstone: 0.5, quickstring: 0.5, spellshard: 0.5 },
  bruiser: { whetstone: 2.5, heartroot: 2.5, quickstring: 2, rivet: 1.5, wardcharm: 1.5, moonvial: 1, spellshard: 0.5 },
  attack: { whetstone: 3, quickstring: 3, moonvial: 1, heartroot: 1, spellshard: 0.5, rivet: 0.5, wardcharm: 0.5 },
  spell: { spellshard: 3, moonvial: 3, quickstring: 1, heartroot: 1, wardcharm: 0.5, rivet: 0.5, whetstone: 0.3 },
};
function itemFit(p: Persona, itemId: string, r: Role): number {
  const item = ITEMS[itemId];
  const one = (c: string) => FIT[r][c] * (p.items.includes(c) ? 1.3 : 1);
  return item.kind === 'full' ? one(item.recipe![0]) + one(item.recipe![1]) : one(itemId);
}

/** Hand every loose item to the fielded hero it suits best, favouring the strongest heroes and finishing half-built items. */
function equipAll(p: Persona, s: GameState, team: OwnedUnit[]): void {
  const carriers = [...team].sort((a, b) => unitPower(b) * (1 + 0.3 * affinity(p, UNITS[b.defId])) - unitPower(a) * (1 + 0.3 * affinity(p, UNITS[a.defId])));
  for (let guard = 0; guard < 30 && s.stash.length; guard++) {
    let bestI = -1, bestU: OwnedUnit | null = null, top = 0;
    s.stash.forEach((itemId, i) => {
      carriers.forEach((u, rank) => {
        if (!addItem(u.items, itemId)) return;
        const r = role(UNITS[u.defId]);
        const held = ITEMS[itemId].kind === 'component' ? u.items.find(h => ITEMS[h].kind === 'component') : undefined;
        const fit = held ? itemFit(p, combineItems(held, itemId)!, r) + 1 : itemFit(p, itemId, r);
        const v = fit + Math.max(0, 3 - rank * 0.6);
        if (v > top) { top = v; bestI = i; bestU = u; }
      });
    });
    if (!bestU || !s.equip(bestI, (bestU as OwnedUnit).uid)) break;
  }
}

// ---------------------------------------------------------------------------------------------
// The turn
// ---------------------------------------------------------------------------------------------
/**
 * One full planning phase for a rival: shop, level, reroll, pick a warband, tidy the bench, line up, hand out items.
 * `skill` (0..1) is the difficulty dial: below 1 a rival digs through fewer tavern rerolls and levels later.
 */
export function planTurn(p: Persona, s: GameState, round: number, skill = 1): void {
  const floor = goldFloor(p, round, s.hp);
  const target = targetLevel(p, round - Math.round((1 - skill) * 4), s.hp);
  const maxRolls = Math.round(25 * skill * skill);
  buyPass(p, s, round, floor);
  for (let rolls = 0; rolls < maxRolls || (rolls < 40 && target > s.level && s.gold - CONFIG.xpCost >= floor); rolls++) {
    const behind = target - s.level;
    if (behind > 0 && s.level < CONFIG.maxLevel && (s.gold - CONFIG.xpCost >= floor || (behind >= 2 && s.gold - CONFIG.xpCost >= 10))) {
      s.buyXp();
      continue;
    }
    if (rolls >= maxRolls || s.gold - CONFIG.rerollCost < floor || round < 3) break;
    // tidy first so a full bench never blocks a purchase
    if (s.benchUnits.length >= CONFIG.benchSize - 1) sellSpares(p, s, chooseBoard(p, s, s.teamSize), round);
    s.reroll();
    buyPass(p, s, round, floor);
  }
  if (s.gold > 70 && s.level < CONFIG.maxLevel) while (s.gold > 54 && s.level < CONFIG.maxLevel) s.buyXp();
  let team = chooseBoard(p, s, s.teamSize);
  sellSpares(p, s, team, round);
  buyPass(p, s, round, floor);
  team = chooseBoard(p, s, s.teamSize);
  arrange(p, s, team);
  equipAll(p, s, team);
  s.starUps.length = 0;
}

/** Which gate offering a rival takes: index into `offers`, skipping claimed ones. */
export function pickOffering(p: Persona, s: GameState, round: number, offers: { defId: string; item: string; takenBy: number | null }[]): number {
  let best = -1, top = -Infinity;
  offers.forEach((o, i) => {
    if (o.takenBy !== null) return;
    const item = ITEMS[o.item];
    const parts = item.kind === 'full' ? item.recipe! : [o.item];
    const v = want(p, s, UNITS[o.defId], round) + parts.reduce((n, c) => n + (p.items.includes(c) ? 2 : 1), 0);
    if (v > top) { top = v; best = i; }
  });
  return best;
}
