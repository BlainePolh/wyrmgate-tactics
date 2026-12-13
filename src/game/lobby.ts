/**
 * The lobby: eight seats (you and seven rivals) over one shared hero pool.
 * Owns the round flow: who fights whom, monster hunts, the Wyrmgate draft, damage, elimination.
 * Pure logic with no rendering; the scene shows your battle and the lobby settles the rest.
 */
import { CONFIG, gateOpens, huntIndex, lossDamage, roundKind, type RoundKind } from '../data/config';
import { COMPONENTS, FULL_ITEMS } from '../data/items';
import { ENCOUNTERS, type Encounter, type Loot } from '../data/monsters';
import { UNIT_LIST } from '../data/units';
import { CombatSim, type CombatUnit, type CombatUnitInit, type Team } from '../sim/combat';
import { mirror } from '../sim/hex';
import { RNG } from '../sim/rng';
import { PERSONAS, pickOffering, planTurn, type Persona } from './rivals';
import { GameState, type Income } from './state';

/** A unit standing in the enemy half (rows 0-3, row 3 is the front line). */
export interface FoeUnit { defId: string; star: number; col: number; row: number; items: string[]; loot?: Loot; lootItem?: string }

export type Outcome = 'win' | 'loss' | 'draw';
export interface SeatResult { round: number; outcome: Outcome; foe: string; taken: number; dealt: number }

export interface Seat {
  id: number;
  name: string;
  short: string;
  title: string;
  sigil: string;
  color: number;
  /** Null for a human player. */
  persona: Persona | null;
  state: GameState;
  alive: boolean;
  /** Final placing (1 = champion); 0 while still in the game. */
  place: number;
  /** Seats fought recently, newest last. */
  recent: number[];
  lastEcho: number;
  last: SeatResult | null;
}

/** What a seat faces this round. `seatId` is -1 for monsters. An echo is a copy of a rival's warband: beating it hurts nobody. */
export interface Foe { kind: 'rival' | 'echo' | 'hunt'; seatId: number; name: string }

export interface Offering { defId: string; item: string; takenBy: number | null }
export interface Draft { offers: Offering[]; order: number[]; turn: number }

/** What happened to you last round, for the UI. */
export interface RoundReport {
  round: number; kind: RoundKind; outcome: Outcome; foe: Foe;
  taken: number; dealt: number; income: Income | null;
  lootItems: string[]; lootGold: number;
  /** Seats knocked out this round. */
  fallen: number[];
}

interface FightResult { outcome: Outcome; taken: number; dealt: number; lootItems: string[]; lootGold: number }

export const YOU = 0;

export class Lobby {
  readonly rng: RNG;
  readonly seats: Seat[] = [];
  readonly pool: Record<string, number> = {};
  round = 1;
  kind: RoundKind = 'hunt';
  over = false;
  /** This round's hunt, if it is a hunt round. */
  encounter: Encounter | null = null;
  /** The monsters you face this round, with their loot already rolled so you can see it. */
  huntBoard: FoeUnit[] = [];
  foes = new Map<number, Foe>();
  draft: Draft | null = null;
  report: RoundReport | null = null;
  /** True when seat 0 is played by a rival brain too (headless simulations and tests). */
  readonly auto: boolean;

  /** Rival difficulty, 0..1 (see DIFFICULTIES). */
  skill: number;
  /** Gold every rival forfeits from its income each round: the blunt half of the difficulty dial. */
  tithe: number;
  /** In auto lobbies, seat 0 can play at its own skill: a stand-in for a human when tuning difficulty. */
  private readonly seat0Skill: number;

  constructor(seed = Date.now(), opts: { auto?: boolean; skill?: number; tithe?: number; seat0Skill?: number } = {}) {
    this.tithe = opts.tithe ?? 0;
    this.rng = new RNG(seed);
    this.skill = opts.skill ?? 1;
    this.seat0Skill = opts.seat0Skill ?? this.skill;
    this.auto = !!opts.auto;
    for (const u of UNIT_LIST) this.pool[u.id] = CONFIG.poolSize[u.cost];
    const cast = this.rng.shuffle([...PERSONAS]).slice(0, CONFIG.lobbySize - (this.auto ? 0 : 1));
    const seat = (p: Persona | null): Seat => ({
      id: this.seats.length, name: p ? p.name : 'You', short: p ? p.short : 'You', title: p ? p.title : 'Your warband', sigil: p ? p.sigil : 'YOU',
      color: p ? p.color : 0x4fd1c5, persona: p, state: new GameState(this.rng.int(1e9), this.pool),
      alive: true, place: 0, recent: [], lastEcho: 0, last: null,
    });
    if (!this.auto) this.seats.push(seat(null));
    for (const p of cast) this.seats.push(seat(p));
    this.beginRound();
  }

  // ---------- queries ----------
  /** Your own state (seat 0). */
  get me(): GameState { return this.seats[YOU].state; }
  get you(): Seat { return this.seats[YOU]; }
  get living(): Seat[] { return this.seats.filter(s => s.alive); }
  /** Seats ordered for the standings: living by health, then the fallen by placing. */
  get standings(): Seat[] {
    return [...this.seats].sort((a, b) => (a.place || 0) - (b.place || 0) || b.state.hp - a.state.hp || a.id - b.id);
  }
  get foe(): Foe | undefined { return this.foes.get(YOU); }

  /** A seat's fielded warband as an opponent sees it: mirrored into the enemy half. */
  boardOf(seatId: number): FoeUnit[] {
    return this.seats[seatId].state.boardUnits.map(u => {
      const loc = u.loc as { zone: 'board'; col: number; row: number };
      return { defId: u.defId, star: u.star, items: [...u.items], ...mirror(loc) };
    });
  }

  /** What stands in the enemy half against a seat this round. */
  foeBoard(seatId: number): FoeUnit[] {
    const foe = this.foes.get(seatId);
    if (!foe) return [];
    if (foe.kind === 'hunt') return seatId === YOU && !this.auto ? this.huntBoard : this.rollHunt();
    return this.boardOf(foe.seatId);
  }

  // ---------- round setup ----------
  private beginRound(): void {
    this.kind = roundKind(this.round);
    this.foes.clear();
    this.encounter = null;
    this.huntBoard = [];
    if (this.kind === 'hunt') {
      const i = huntIndex(this.round);
      this.encounter = ENCOUNTERS[Math.min(i, ENCOUNTERS.length - 1)];
      for (const s of this.living) this.foes.set(s.id, { kind: 'hunt', seatId: -1, name: this.encounter.name });
      this.huntBoard = this.rollHunt();
    } else {
      this.pair();
    }
    if (gateOpens(this.round) && this.living.length > 1) {
      this.openGate();
      if (this.auto || !this.you.alive) while (this.draft) this.draftAiPick();
    } else {
      this.planRivals();
    }
  }

  private rollHunt(): FoeUnit[] {
    const enc = this.encounter!;
    const extra = Math.max(0, huntIndex(this.round) - (ENCOUNTERS.length - 1)); // repeats of the last hunt grow tougher
    return enc.monsters.map(m => ({
      defId: m.defId, star: Math.min(3, m.star + extra), col: m.col, row: m.row, items: [], loot: m.loot,
      lootItem: m.loot && 'component' in m.loot ? this.rng.pick(COMPONENTS).id : undefined,
    }));
  }

  /** Pair the living seats, steering away from recent rematches. With an odd count, one seat fights an echo. */
  private pair(): void {
    const ids = this.living.map(s => s.id);
    const memory = Math.max(0, Math.min(CONFIG.matchMemory, ids.length - 2));
    const penalty = (a: number, b: number) => {
      const i = this.seats[a].recent.slice(-memory).lastIndexOf(b);
      return memory > 0 && i >= 0 ? 10 + i : 0;
    };
    let best: number[] = ids, bestCost = Infinity;
    for (let t = 0; t < 60; t++) {
      const order = this.rng.shuffle([...ids]);
      let cost = 0;
      for (let i = 0; i + 1 < order.length; i += 2) cost += penalty(order[i], order[i + 1]) + penalty(order[i + 1], order[i]);
      if (order.length % 2) cost += Math.max(0, 6 - (this.round - this.seats[order[order.length - 1]].lastEcho)) * 3;
      if (cost < bestCost) { bestCost = cost; best = order; }
    }
    for (let i = 0; i + 1 < best.length; i += 2) {
      const [a, b] = [this.seats[best[i]], this.seats[best[i + 1]]];
      this.foes.set(a.id, { kind: 'rival', seatId: b.id, name: b.name });
      this.foes.set(b.id, { kind: 'rival', seatId: a.id, name: a.name });
    }
    if (best.length % 2) {
      const loner = this.seats[best[best.length - 1]];
      const others = ids.filter(id => id !== loner.id);
      const fresh = others.filter(id => !loner.recent.slice(-memory).includes(id));
      const src = this.seats[this.rng.pick(fresh.length ? fresh : others)];
      this.foes.set(loner.id, { kind: 'echo', seatId: src.id, name: `Echo of ${src.name}` });
      loner.lastEcho = this.round;
    }
  }

  private planRivals(): void {
    for (const s of this.living) if (s.persona) planTurn(s.persona, s.state, this.round, s.id === YOU ? this.seat0Skill : this.skill);
  }

  // ---------- the Wyrmgate draft ----------
  private openGate(): void {
    const order = [...this.living].sort((a, b) => a.state.hp - b.state.hp || b.id - a.id).map(s => s.id);
    const r = this.round;
    const weights = r < 12 ? [3, 4, 2, 0, 0] : r < 18 ? [0, 3, 4, 2, 0] : r < 24 ? [0, 0, 3, 4, 1] : [0, 0, 1, 4, 3];
    const offers: Offering[] = [];
    const used = new Set<string>();
    for (let i = 0; i < order.length + 1; i++) {
      const idx = this.rng.weighted(UNIT_LIST.map(u => used.has(u.id) || this.pool[u.id] <= 0 ? 0 : weights[u.cost - 1]));
      if (idx < 0) break;
      used.add(UNIT_LIST[idx].id);
      const item = r >= CONFIG.gateFullItemRound ? this.rng.pick(FULL_ITEMS).id : this.rng.pick(COMPONENTS).id;
      offers.push({ defId: UNIT_LIST[idx].id, item, takenBy: null });
    }
    this.draft = { offers, order, turn: 0 };
  }

  /** The seat whose turn it is to choose at the gate. */
  get draftTurn(): number | null { return this.draft ? this.draft.order[this.draft.turn] ?? null : null; }

  private claim(seatId: number, i: number): boolean {
    const d = this.draft;
    if (!d || d.order[d.turn] !== seatId) return false;
    const offer = d.offers[i];
    if (!offer || offer.takenBy !== null) return false;
    offer.takenBy = seatId;
    this.seats[seatId].state.grantUnit(offer.defId, [offer.item]);
    d.turn++;
    return true;
  }

  /** Let the rival whose turn it is choose. Returns false if it is not a rival's turn. */
  draftAiPick(): boolean {
    const id = this.draftTurn;
    if (id === null) { this.closeGate(); return false; }
    const seat = this.seats[id];
    if (!seat.persona) return false;
    const i = pickOffering(seat.persona, seat.state, this.round, this.draft!.offers);
    if (i < 0 || !this.claim(id, i)) this.draft!.turn++;
    if (this.draftTurn === null) this.draftDone = true;
    return true;
  }

  /** Your choice at the gate. */
  draftPick(i: number): boolean {
    if (!this.claim(YOU, i)) return false;
    if (this.draftTurn === null) this.draftDone = true;
    return true;
  }

  /** True once every seat has chosen; the UI lingers on the result, then calls closeGate(). */
  draftDone = false;

  closeGate(): void {
    if (!this.draft) return;
    this.draft = null;
    this.draftDone = false;
    this.planRivals();
  }

  // ---------- battle ----------
  /** Start your battle. Returns the units for the combat sim, or null if you cannot fight yet. */
  startCombat(): CombatUnitInit[] | null {
    const me = this.me;
    if (this.over || me.phase !== 'planning' || this.draft || !this.you.alive) return null;
    me.phase = 'combat';
    return this.initsFor(YOU);
  }

  private initsFor(seatId: number): CombatUnitInit[] {
    const inits: CombatUnitInit[] = [];
    for (const u of this.seats[seatId].state.boardUnits) {
      if (u.loc.zone === 'board') inits.push({ defId: u.defId, star: u.star, team: 0, col: u.loc.col, row: u.loc.row, items: u.items });
    }
    this.lastFoeBoard = this.foeBoard(seatId);
    for (const e of this.lastFoeBoard) inits.push({ defId: e.defId, star: e.star, team: 1, col: e.col, row: e.row, items: e.items });
    return inits;
  }
  private lastFoeBoard: FoeUnit[] = [];
  private runningOut = false;

  private score(winner: Team | 'draw', finalUnits: CombatUnit[], foeBoard: FoeUnit[]): FightResult {
    const stars = (t: Team) => finalUnits.filter(u => u.alive && u.team === t).map(u => u.star);
    const outcome: Outcome = winner === 0 ? 'win' : winner === 1 ? 'loss' : 'draw';
    const res: FightResult = {
      outcome,
      taken: outcome === 'win' ? 0 : lossDamage(this.round, stars(1)),
      dealt: outcome === 'loss' ? 0 : lossDamage(this.round, stars(0)),
      lootItems: [], lootGold: 0,
    };
    // loot falls from each monster slain, win or lose
    const foes = finalUnits.filter(u => u.team === 1);
    foeBoard.forEach((m, i) => {
      if (!m.loot || foes[i]?.alive) return;
      if (m.lootItem) res.lootItems.push(m.lootItem); else if ('gold' in m.loot) res.lootGold += m.loot.gold;
    });
    return res;
  }

  private simulate(seatId: number): FightResult {
    const inits = this.initsFor(seatId);
    const board = this.lastFoeBoard;
    if (!inits.some(i => i.team === 0)) return this.score(1, [], board);
    const sim = new CombatSim(inits, this.rng.int(1e9));
    return this.score(sim.runToEnd(), sim.units, board);
  }

  /**
   * Settle the round. Pass the result of your own battle; every other battle is simulated here.
   * Then: damage, eliminations, income, and the next round is set up (rivals take their turns).
   */
  resolveRound(mine?: { winner: Team | 'draw'; finalUnits: CombatUnit[] }): RoundReport | null {
    if (this.over) return null;
    const living = this.living;
    const results = new Map<number, FightResult>();
    const flip = (r: FightResult): FightResult => ({
      outcome: r.outcome === 'win' ? 'loss' : r.outcome === 'loss' ? 'win' : 'draw', taken: r.dealt, dealt: r.taken, lootItems: [], lootGold: 0,
    });
    const myFoe = this.foes.get(YOU);
    const myBoard = this.lastFoeBoard;
    if (mine && this.you.alive) {
      const r = this.score(mine.winner, mine.finalUnits, myBoard);
      results.set(YOU, r);
      if (myFoe?.kind === 'rival') results.set(myFoe.seatId, flip(r));
    }
    for (const s of living) {
      if (results.has(s.id)) continue;
      const foe = this.foes.get(s.id)!;
      const r = this.simulate(s.id);
      results.set(s.id, r);
      if (foe.kind === 'rival') results.set(foe.seatId, flip(r));
    }

    // damage and records
    const before = new Map(living.map(s => [s.id, s.state.hp]));
    const raw = new Map<number, number>();
    for (const s of living) {
      const r = results.get(s.id)!;
      const foe = this.foes.get(s.id)!;
      raw.set(s.id, s.state.hp - r.taken);
      s.state.hp = Math.max(0, s.state.hp - r.taken);
      s.last = { round: this.round, outcome: r.outcome, foe: foe.name, taken: r.taken, dealt: r.dealt };
      if (foe.kind !== 'hunt') { s.recent.push(foe.seatId); if (s.recent.length > 8) s.recent.shift(); }
      s.state.stash.push(...r.lootItems);
      s.state.gold += r.lootGold;
    }

    // eliminations: the worst result places lowest
    const fallen = living.filter(s => s.state.hp <= 0)
      .sort((a, b) => raw.get(a.id)! - raw.get(b.id)! || before.get(a.id)! - before.get(b.id)! || b.id - a.id);
    let place = living.length;
    for (const s of fallen) { s.alive = false; s.place = place--; s.state.disband(); }

    const my = results.get(YOU);
    const report: RoundReport | null = my && mine ? {
      round: this.round, kind: this.kind, outcome: my.outcome, foe: myFoe!, taken: my.taken, dealt: my.dealt,
      income: null, lootItems: my.lootItems, lootGold: my.lootGold, fallen: fallen.map(s => s.id),
    } : null;
    if (report) this.report = report;

    const left = this.living;
    if (left.length <= 1) {
      if (left[0]) { left[0].place = 1; left[0].state.phase = 'over'; }
      this.over = true;
      return report;
    }
    for (const s of left) {
      const income = s.state.endRound(results.get(s.id)!.outcome);
      if (report && s.id === YOU) report.income = income;
      if (s.id !== YOU && this.round > 2) s.state.gold = Math.max(0, s.state.gold - this.tithe);
    }
    this.round++;
    this.beginRound();
    if (!this.auto && !this.you.alive && !this.runningOut) {
      // you are out: play the rest of the campaign instantly so the final standings are known
      this.runningOut = true;
      while (!this.over) this.resolveRound();
    }
    return report;
  }
}
