/**
 * Combat simulation. Pure logic: no rendering, no Phaser, no DOM.
 * Feed it unit placements, call step(dt) on a fixed timestep, and read
 * `units` / drain `events` to draw what happened. Deterministic per seed.
 */
import type { AbilityEffect, DamageType, StatMods, TargetRule, UnitDef } from '../data/types';
import { STAR_MULT, UNITS } from '../data/units';
import { countTraits, modsForUnit } from '../data/traits';
import { CONFIG } from '../data/config';
import { COLS, ROWS, hexDist, neighbors } from './hex';
import { RNG } from './rng';

export type Team = 0 | 1; // 0 = player (bottom), 1 = enemy (top)

export interface CombatUnitInit { defId: string; star: number; team: Team; col: number; row: number; items?: string[] }

export interface CombatUnit {
  uid: number; def: UnitDef; star: number; team: Team;
  col: number; row: number; prevCol: number; prevRow: number; moveT: number; // moveT 0..1, 1 = arrived
  hp: number; maxHp: number; shield: number; mana: number; maxMana: number;
  ad: number; as: number; armor: number; mr: number; ap: number; range: number;
  dodge: number; lifesteal: number; crit: number; regenPct: number;
  atkCd: number; stun: number; castLock: number;
  buffs: { stat: 'as' | 'ad'; pct: number; t: number }[];
  alive: boolean; targetUid: number;
  items: string[];
  /** Resolved bond + item modifiers; every key present. */
  m: Required<StatMods>;
  dots: { dps: number; t: number; tick: number; src: number; burn: boolean }[];
  vuln: number; vulnT: number;   // curse: takes +vuln damage while vulnT > 0
  ramp: number; atkCount: number; shredTaken: number; spellBlock: number;
  revived: boolean; lowShieldUsed: boolean;
}

const MOD_KEYS: (keyof StatMods)[] = ['hp', 'adPct', 'asPct', 'armor', 'mr', 'ap', 'startMana', 'dodge', 'lifesteal', 'crit', 'regenPct',
  'shieldPct', 'leap', 'manaRegen', 'revivePct', 'rampAs', 'ragePct', 'block', 'curse', 'thorns', 'burn', 'splash', 'manaOnAttack',
  'shred', 'critDmg', 'healOnKill', 'spellCrit', 'stunResist', 'healAmp', 'storm', 'giant', 'lowHpShield', 'castShield', 'auraResist',
  'spellBlock', 'range'];
function fillMods(mods: StatMods): Required<StatMods> {
  const out = {} as Required<StatMods>;
  for (const k of MOD_KEYS) out[k] = mods[k] ?? 0;
  return out;
}

export type CombatEvent =
  | { type: 'attack'; from: number; to: number; ranged: boolean; dodged: boolean }
  | { type: 'damage'; uid: number; amount: number; dmgType: DamageType; crit: boolean }
  | { type: 'heal'; uid: number; amount: number }
  | { type: 'shield'; uid: number; amount: number }
  | { type: 'cast'; uid: number; name: string }
  | { type: 'bolt'; from: number; to: number }
  | { type: 'aoe'; col: number; row: number; radius: number; team: Team }
  | { type: 'revive'; uid: number }
  | { type: 'note'; uid: number; text: string }
  | { type: 'death'; uid: number };

export const TICK = 0.05;
const MOVE_TIME = 0.32;
const MANA_PER_ATTACK = 10;
const CRIT_MULT = 1.5;
const MAX_RAMP = 10;
const MAX_SHRED = 42;
const CURSE_TIME = 5;
const BURN_TIME = 4;
const DOT_TICK = 0.5;

interface HitOpts { crit?: boolean; ability?: boolean; noProc?: boolean }

export class CombatSim {
  units: CombatUnit[] = [];
  events: CombatEvent[] = [];
  time = 0;
  winner: Team | 'draw' | null = null;
  private rng: RNG;

  constructor(inits: CombatUnitInit[], seed: number) {
    this.rng = new RNG(seed);
    let uid = 1;
    const leapers: CombatUnit[] = [];
    for (const team of [0, 1] as Team[]) {
      const members = inits.filter(i => i.team === team);
      const counts = countTraits(members.map(m => m.defId));
      for (const init of members) {
        const def = UNITS[init.defId];
        const items = init.items ?? [];
        const mods = fillMods(modsForUnit(init.defId, counts, items));
        const mult = STAR_MULT[init.star - 1];
        const maxHp = Math.round(def.hp * mult + (mods.hp ?? 0));
        const u: CombatUnit = {
          uid: uid++, def, star: init.star, team,
          col: init.col, row: init.row, prevCol: init.col, prevRow: init.row, moveT: 1,
          hp: maxHp, maxHp, shield: Math.round(maxHp * mods.shieldPct),
          mana: Math.min(def.maxMana - 1, def.startMana + mods.startMana), maxMana: def.maxMana,
          ad: def.ad * mult * (1 + mods.adPct),
          as: def.as * (1 + mods.asPct),
          armor: def.armor + mods.armor, mr: def.mr + mods.mr,
          ap: mods.ap, range: def.range + mods.range,
          dodge: Math.min(0.75, mods.dodge), lifesteal: mods.lifesteal, crit: Math.min(1, mods.crit),
          regenPct: mods.regenPct,
          atkCd: 0.2 + this.rng.next() * 0.3, stun: 0, castLock: 0, buffs: [],
          alive: true, targetUid: 0,
          items, m: mods, dots: [], vuln: 0, vulnT: 0, ramp: 0, atkCount: 0, shredTaken: 0,
          spellBlock: mods.spellBlock, revived: false, lowShieldUsed: false,
        };
        this.units.push(u);
        if (mods.leap) leapers.push(u);
      }
      // Auras read starting positions, before any rogue leaps away.
      const mine = this.units.filter(u => u.team === team);
      for (const src of mine) {
        if (!src.m.auraResist) continue;
        for (const ally of mine) if (this.dist(src, ally) <= 1) { ally.armor += src.m.auraResist; ally.mr += src.m.auraResist; }
      }
    }
    // Leap only once both warbands are on the board, so nobody lands on an occupied hex.
    for (const u of leapers) this.leap(u);
    this.checkWinner();
  }

  // ---------- queries ----------
  unit(uid: number): CombatUnit | undefined { return this.units.find(u => u.uid === uid); }
  private living(team?: Team): CombatUnit[] {
    return this.units.filter(u => u.alive && (team === undefined || u.team === team));
  }
  private occupied(col: number, row: number): boolean {
    return this.units.some(u => u.alive && u.col === col && u.row === row);
  }
  private dist(a: CombatUnit, b: CombatUnit): number { return hexDist(a.col, a.row, b.col, b.row); }

  // ---------- main loop ----------
  step(dt: number): void {
    if (this.winner !== null) return;
    this.time += dt;
    for (const u of this.units) {
      if (!u.alive) continue;
      this.tickTimers(u, dt);
      if (!u.alive) continue;
      if (u.stun > 0 || u.moveT < 1 || u.castLock > 0) continue;

      const target = this.acquireTarget(u);
      if (!target) continue;
      const inRange = this.dist(u, target) <= u.range;

      if (u.mana >= u.maxMana && (inRange || u.def.ability.castAnywhere)) { this.cast(u, target); continue; }
      if (inRange) {
        if (u.atkCd <= 0) this.attack(u, target);
      } else {
        this.moveToward(u, target);
      }
    }
    this.checkWinner();
    if (this.winner === null && this.time >= CONFIG.combatTimeout) this.winner = 'draw';
  }

  private tickTimers(u: CombatUnit, dt: number): void {
    if (u.stun > 0) u.stun = Math.max(0, u.stun - dt);
    if (u.castLock > 0) u.castLock = Math.max(0, u.castLock - dt);
    if (u.atkCd > 0 && u.stun <= 0) u.atkCd = Math.max(0, u.atkCd - dt);
    if (u.moveT < 1) u.moveT = Math.min(1, u.moveT + dt / MOVE_TIME);
    if (u.regenPct > 0 && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * u.regenPct / 100 * dt);
    if (u.m.manaRegen > 0) u.mana = Math.min(u.maxMana, u.mana + u.m.manaRegen * dt);
    if (u.vulnT > 0) { u.vulnT -= dt; if (u.vulnT <= 0) u.vuln = 0; }
    if (u.buffs.length) { for (const b of u.buffs) b.t -= dt; u.buffs = u.buffs.filter(b => b.t > 0); }
    if (u.dots.length) {
      for (const d of u.dots) {
        d.t -= dt; d.tick -= dt;
        if (d.tick > 0) continue;
        d.tick += DOT_TICK;
        const src = this.unit(d.src);
        if (src) this.dealDamage(src, u, d.dps * DOT_TICK, 'magic', { noProc: true });
        if (!u.alive) return;
      }
      u.dots = u.dots.filter(d => d.t > 0);
    }
  }

  private buffTotal(u: CombatUnit, stat: 'as' | 'ad'): number {
    let bonus = 0;
    for (const b of u.buffs) if (b.stat === stat) bonus += b.pct;
    return bonus / 100;
  }

  private attackSpeed(u: CombatUnit): number {
    return u.as * (1 + this.buffTotal(u, 'as') + u.ramp * u.m.rampAs / 100);
  }

  /** Current attack damage: base, timed buffs, and rage that grows with missing health. */
  private attackDamage(u: CombatUnit): number {
    return u.ad * (1 + this.buffTotal(u, 'ad') + u.m.ragePct * (1 - u.hp / u.maxHp));
  }

  private stunFor(t: CombatUnit, seconds: number): void {
    if (t.alive) t.stun = Math.max(t.stun, seconds * (1 - Math.min(0.8, t.m.stunResist)));
  }

  private addDot(src: CombatUnit, tgt: CombatUnit, dps: number, duration: number, burn: boolean): void {
    if (!tgt.alive) return;
    if (burn) { // burns refresh instead of stacking
      const cur = tgt.dots.find(d => d.burn);
      if (cur) { cur.t = duration; cur.dps = Math.max(cur.dps, dps); cur.src = src.uid; return; }
    }
    tgt.dots.push({ dps, t: duration, tick: DOT_TICK, src: src.uid, burn });
  }

  private acquireTarget(u: CombatUnit): CombatUnit | null {
    const cur = this.unit(u.targetUid);
    if (cur && cur.alive && this.dist(u, cur) <= u.range) return cur;
    let best: CombatUnit | null = null, bestD = Infinity;
    for (const e of this.living(u.team === 0 ? 1 : 0)) {
      const d = this.dist(u, e);
      if (d < bestD) { best = e; bestD = d; }
    }
    u.targetUid = best ? best.uid : 0;
    return best;
  }

  /** Breadth-first search to the nearest free hex within attack range of the target; take one step. */
  private moveToward(u: CombatUnit, target: CombatUnit): void {
    const key = (c: number, r: number) => r * COLS + c;
    const blocked = new Set<number>();
    for (const o of this.units) if (o.alive && o !== u) blocked.add(key(o.col, o.row));
    const first = new Map<number, { col: number; row: number }>(); // hex -> first step taken to reach it
    const queue: { col: number; row: number }[] = [];
    const seen = new Set<number>([key(u.col, u.row)]);
    for (const n of neighbors(u.col, u.row)) {
      if (blocked.has(key(n.col, n.row))) continue;
      seen.add(key(n.col, n.row)); first.set(key(n.col, n.row), n); queue.push(n);
    }
    let step: { col: number; row: number } | null = null;
    for (let i = 0; i < queue.length; i++) {
      const h = queue[i];
      if (hexDist(h.col, h.row, target.col, target.row) <= u.range) { step = first.get(key(h.col, h.row))!; break; }
      for (const n of neighbors(h.col, h.row)) {
        const k = key(n.col, n.row);
        if (seen.has(k) || blocked.has(k)) continue;
        seen.add(k); first.set(k, first.get(key(h.col, h.row))!); queue.push(n);
      }
    }
    if (!step) {
      // No route (crowded board): shuffle closer if any adjacent free hex helps.
      let bestD = this.dist(u, target);
      for (const n of neighbors(u.col, u.row)) {
        if (blocked.has(key(n.col, n.row))) continue;
        const d = hexDist(n.col, n.row, target.col, target.row);
        if (d < bestD) { bestD = d; step = n; }
      }
    }
    if (step) this.moveTo(u, step.col, step.row);
  }

  private moveTo(u: CombatUnit, col: number, row: number): void {
    u.prevCol = u.col; u.prevRow = u.row; u.col = col; u.row = row; u.moveT = 0;
  }

  /** Rogue leap: jump to the free hex nearest the enemy's back row, staying in roughly the same column. */
  private leap(u: CombatUnit): void {
    const backRow = u.team === 0 ? 0 : ROWS - 1;
    const dir = u.team === 0 ? 1 : -1;
    for (let i = 0; i < ROWS / 2; i++) {
      const row = backRow + dir * i;
      const cols = Array.from({ length: COLS }, (_, c) => c).sort((a, b) => Math.abs(a - u.col) - Math.abs(b - u.col));
      for (const col of cols) {
        if (!this.occupied(col, row)) { this.moveTo(u, col, row); u.moveT = -0.5; return; }
      }
    }
  }

  // ---------- attacking ----------
  private attack(u: CombatUnit, target: CombatUnit): void {
    u.atkCd = 1 / this.attackSpeed(u);
    const dodged = this.rng.next() < target.dodge;
    this.events.push({ type: 'attack', from: u.uid, to: target.uid, ranged: u.range > 1, dodged });
    u.mana = Math.min(u.maxMana, u.mana + MANA_PER_ATTACK + u.m.manaOnAttack);
    u.atkCount++;
    if (u.m.rampAs > 0 && u.ramp < MAX_RAMP) u.ramp++;
    if (u.m.storm > 0 && u.atkCount % 3 === 0) {
      const foes = this.rng.shuffle(this.living(u.team === 0 ? 1 : 0)).slice(0, 3);
      for (const f of foes) {
        this.events.push({ type: 'bolt', from: u.uid, to: f.uid });
        this.dealDamage(u, f, u.m.storm * (1 + u.ap / 100), 'magic', { noProc: true });
      }
    }
    if (dodged) return;
    const crit = this.rng.next() < u.crit;
    const raw = this.attackDamage(u) * (crit ? CRIT_MULT + u.m.critDmg : 1);
    if (u.m.shred > 0 && target.shredTaken < MAX_SHRED) {
      const cut = Math.min(u.m.shred, MAX_SHRED - target.shredTaken, Math.max(0, target.armor));
      target.armor -= cut; target.shredTaken += u.m.shred;
    }
    if (u.m.splash > 0) {
      for (const e of this.living(target.team)) {
        if (e !== target && this.dist(e, target) <= 1) this.dealDamage(u, e, raw * u.m.splash, 'physical', { noProc: true });
      }
    }
    this.dealDamage(u, target, raw, 'physical', { crit });
    if (target.m.thorns > 0 && u.alive) this.dealDamage(target, u, raw * target.m.thorns, 'magic', { noProc: true });
  }

  private dealDamage(src: CombatUnit, tgt: CombatUnit, raw: number, dmgType: DamageType, opts: HitOpts = {}): void {
    if (!tgt.alive) return;
    if (opts.ability && tgt.spellBlock > 0 && src.team !== tgt.team) {
      tgt.spellBlock--;
      this.events.push({ type: 'note', uid: tgt.uid, text: 'warded' });
      return;
    }
    if (tgt.vulnT > 0) raw *= 1 + tgt.vuln;
    if (src.m.giant > 0 && tgt.maxHp > src.maxHp) raw *= 1 + src.m.giant;
    const resist = Math.max(0, dmgType === 'physical' ? tgt.armor : tgt.mr);
    let dmg = raw * 100 / (100 + resist);
    // Flat block never removes more than 60% of a hit; damage-over-time ticks ignore it.
    if (tgt.m.block > 0 && !opts.noProc) dmg = Math.max(dmg * 0.4, dmg - tgt.m.block);
    const total = Math.round(dmg);
    if (tgt.shield > 0) { const absorbed = Math.min(tgt.shield, dmg); tgt.shield -= absorbed; dmg -= absorbed; }
    tgt.hp -= dmg;
    tgt.mana = Math.min(tgt.maxMana, tgt.mana + Math.min(12, total * 0.04)); // mana from being hit
    this.events.push({ type: 'damage', uid: tgt.uid, amount: total, dmgType, crit: !!opts.crit });
    if (src.lifesteal > 0 && src.alive) this.heal(src, total * src.lifesteal, false);
    if (!opts.noProc) {
      if (src.m.burn > 0) this.addDot(src, tgt, tgt.maxHp * src.m.burn, BURN_TIME, true);
      if (opts.ability && src.m.curse > 0) { tgt.vuln = Math.max(tgt.vuln, src.m.curse); tgt.vulnT = CURSE_TIME; }
    }
    if (tgt.hp > 0 && tgt.m.lowHpShield > 0 && !tgt.lowShieldUsed && tgt.hp < tgt.maxHp * 0.4) {
      tgt.lowShieldUsed = true;
      const amt = Math.round(tgt.maxHp * tgt.m.lowHpShield);
      tgt.shield += amt; this.events.push({ type: 'shield', uid: tgt.uid, amount: amt });
    }
    if (tgt.hp <= 0) {
      if (tgt.m.revivePct > 0 && !tgt.revived) {
        tgt.revived = true;
        tgt.hp = Math.round(tgt.maxHp * Math.min(1, tgt.m.revivePct));
        tgt.dots = []; tgt.stun = 0; tgt.vulnT = 0; tgt.vuln = 0;
        this.events.push({ type: 'revive', uid: tgt.uid });
      } else {
        tgt.hp = 0; tgt.alive = false; this.events.push({ type: 'death', uid: tgt.uid });
        if (src.m.healOnKill > 0 && src.alive) this.heal(src, src.maxHp * src.m.healOnKill);
      }
    }
  }

  private heal(u: CombatUnit, amount: number, announce = true): void {
    if (!u.alive) return;
    const healed = Math.min(u.maxHp - u.hp, amount);
    u.hp += healed;
    if (announce && healed >= 1) this.events.push({ type: 'heal', uid: u.uid, amount: Math.round(healed) });
  }

  // ---------- abilities ----------
  private cast(u: CombatUnit, target: CombatUnit): void {
    u.mana = 0; u.castLock = 0.4;
    this.events.push({ type: 'cast', uid: u.uid, name: u.def.ability.name });
    const power = 1 + u.ap / 100;
    const support = power * (1 + u.m.healAmp);
    if (u.m.castShield > 0) {
      const amt = Math.round(u.m.castShield * support);
      u.shield += amt; this.events.push({ type: 'shield', uid: u.uid, amount: amt });
    }
    for (const e of u.def.ability.effects) {
      const targets = this.resolveTargets(u, target, e);
      const v = e.type === 'buff' ? e.pct[u.star - 1] : e.amount[u.star - 1];
      for (const t of targets) {
        switch (e.type) {
          case 'damage': {
            if (t !== u && e.target !== 'aroundSelf' && e.target !== 'aroundTarget') this.events.push({ type: 'bolt', from: u.uid, to: t.uid });
            const crit = u.m.spellCrit > 0 && this.rng.next() < u.crit;
            const blocked = t.spellBlock > 0;
            this.dealDamage(u, t, v * power * (crit ? CRIT_MULT + u.m.critDmg : 1), e.dmgType ?? 'magic', { ability: true, crit });
            if (e.stun && !blocked) this.stunFor(t, e.stun);
            break;
          }
          case 'dot':
            if (t.spellBlock > 0) { t.spellBlock--; this.events.push({ type: 'note', uid: t.uid, text: 'warded' }); break; }
            this.addDot(u, t, v * power / e.duration, e.duration, false);
            if (u.m.curse > 0) { t.vuln = Math.max(t.vuln, u.m.curse); t.vulnT = CURSE_TIME; }
            break;
          case 'heal': this.heal(t, v * support); break;
          case 'shield': {
            const amt = Math.round(v * support);
            t.shield += amt; this.events.push({ type: 'shield', uid: t.uid, amount: amt });
            break;
          }
          case 'buff': t.buffs.push({ stat: e.stat, pct: v, t: e.duration }); break;
        }
      }
    }
  }

  private resolveTargets(u: CombatUnit, target: CombatUnit, e: AbilityEffect): CombatUnit[] {
    const enemies = this.living(u.team === 0 ? 1 : 0);
    const allies = this.living(u.team);
    const rule: TargetRule = e.target;
    const radius = 'radius' in e ? e.radius ?? 1 : 1;
    const count = 'count' in e ? e.count ?? 1 : 1;
    switch (rule) {
      case 'current': return target.alive ? [target] : [];
      case 'farthest': return enemies.length ? [enemies.reduce((a, b) => this.dist(u, b) > this.dist(u, a) ? b : a)] : [];
      case 'lowestHpEnemy': return enemies.length ? [enemies.reduce((a, b) => b.hp < a.hp ? b : a)] : [];
      case 'highestHpEnemy': return enemies.length ? [enemies.reduce((a, b) => b.hp > a.hp ? b : a)] : [];
      case 'randomEnemies': return this.rng.shuffle([...enemies]).slice(0, count);
      case 'allEnemies':
        this.events.push({ type: 'aoe', col: 3, row: u.team === 0 ? 1.5 : 5.5, radius: 4, team: u.team });
        return enemies;
      case 'aroundTarget':
        this.events.push({ type: 'bolt', from: u.uid, to: target.uid });
        this.events.push({ type: 'aoe', col: target.col, row: target.row, radius, team: u.team });
        return enemies.filter(en => this.dist(en, target) <= radius);
      case 'aroundSelf':
        this.events.push({ type: 'aoe', col: u.col, row: u.row, radius, team: u.team });
        return enemies.filter(en => this.dist(en, u) <= radius);
      case 'self': return [u];
      case 'lowestHpAlly': return [allies.reduce((a, b) => b.hp / b.maxHp < a.hp / a.maxHp ? b : a)];
      case 'alliesAround': return allies.filter(a => this.dist(a, u) <= 1);
      case 'allAllies': return allies;
    }
  }

  private checkWinner(): void {
    if (this.winner !== null) return;
    const a = this.living(0).length, b = this.living(1).length;
    if (a === 0 && b === 0) this.winner = 'draw';
    else if (b === 0) this.winner = 0;
    else if (a === 0) this.winner = 1;
  }

  /** Run to completion without rendering (tests, and later: simulating AI-vs-AI fights). */
  runToEnd(): Team | 'draw' {
    while (this.winner === null) this.step(TICK);
    this.events.length = 0;
    return this.winner;
  }
}
