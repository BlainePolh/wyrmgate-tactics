/** Headless checks for the rules and combat sim. Run with: npm test */
import assert from 'node:assert/strict';
import { CONFIG, DIFFICULTIES, gateOpens, huntIndex, roundKind } from '../src/data/config';
import { ENCOUNTERS, MONSTER_LIST } from '../src/data/monsters';
import { Lobby, YOU } from '../src/game/lobby';
import { PERSONAS } from '../src/game/rivals';
import { TRAITS, countTraits } from '../src/data/traits';
import { UNIT_LIST, unitTraits } from '../src/data/units';
import { COMPONENTS, FULL_ITEMS, ITEMS, addItem, combineItems } from '../src/data/items';
import { GameState } from '../src/game/state';
import { generateEnemyBoard } from './randomBoard';
import { CombatSim, type CombatUnitInit } from '../src/sim/combat';
import { hexDist, neighbors } from '../src/sim/hex';
import { RNG } from '../src/sim/rng';

// --- data integrity ---
for (const u of UNIT_LIST) {
  assert.equal(TRAITS[u.race]?.kind, 'race', `${u.id} race`);
  assert.equal(TRAITS[u.class]?.kind, 'class', `${u.id} class`);
  if (u.extra) assert.ok(TRAITS[u.extra] && u.extra !== u.class && u.extra !== u.race, `${u.id} extra`);
  const slots = u.ability.desc.match(/\{\d\}/g) ?? [];
  for (const sl of slots) assert.ok(u.ability.effects[Number(sl[1])], `${u.id} ability text`);
}
assert.equal(new Set(UNIT_LIST.map(u => u.id)).size, UNIT_LIST.length, 'unique hero ids');
assert.equal(new Set(UNIT_LIST.map(u => u.name)).size, UNIT_LIST.length, 'unique hero names');
for (const c of [1, 2, 3, 4, 5]) assert.ok(UNIT_LIST.filter(u => u.cost === c).length >= 6, `cost ${c} has heroes`);
for (const row of CONFIG.shopOdds) assert.equal(row.reduce((a, b) => a + b, 0), 100);
for (const t of Object.values(TRAITS)) {
  const n = UNIT_LIST.filter(u => unitTraits(u).includes(t.id)).length;
  assert.ok(n >= t.tiers[t.tiers.length - 1].count, `${t.id} reachable`);
}

// --- items: every pair of components makes exactly one distinct full item ---
{
  const made = new Set<string>();
  for (const a of COMPONENTS) for (const b of COMPONENTS) {
    const id = combineItems(a.id, b.id);
    assert.ok(id && ITEMS[id].kind === 'full', `${a.id}+${b.id}`);
    assert.equal(id, combineItems(b.id, a.id));
    made.add(id!);
  }
  assert.equal(made.size, FULL_ITEMS.length);
  assert.equal(made.size, COMPONENTS.length * (COMPONENTS.length + 1) / 2);
  assert.equal(new Set(FULL_ITEMS.map(i => i.abbr)).size, FULL_ITEMS.length, 'unique item badges');
  assert.deepEqual(addItem(['whetstone'], 'rivet'), ['sunderer']);
  assert.deepEqual(addItem(['kingsfall', 'girdle', 'rivet'], 'rivet'), ['kingsfall', 'girdle', 'thornmail']);
  assert.equal(addItem(['kingsfall', 'girdle', 'thornmail'], 'rivet'), null);
}

// --- hex grid ---
assert.equal(hexDist(0, 0, 0, 0), 0);
for (const n of neighbors(3, 4)) assert.equal(hexDist(3, 4, n.col, n.row), 1);
for (const n of neighbors(3, 3)) assert.equal(hexDist(3, 3, n.col, n.row), 1);
assert.equal(neighbors(3, 3).length, 6);

// --- economy, shop, star-ups ---
{
  const g = new GameState(1);
  assert.equal(g.shop.length, 5);
  g.gold = 100;
  g.shop = ['brannoc', 'brannoc', 'brannoc', 'sylwen', 'vexia'];
  assert.ok(g.buy(0)); assert.ok(g.buy(1));
  assert.equal(g.units.length, 2);
  assert.ok(g.buy(2));
  assert.equal(g.units.length, 1, 'three copies merge');
  assert.equal(g.units[0].star, 2);
  assert.equal(g.gold, 97);
  assert.equal(g.interest, 5);
  // 9 copies -> 3-star
  for (let i = 0; i < 6; i++) { g.shop[0] = 'brannoc'; assert.ok(g.buy(0)); }
  assert.equal(g.units.length, 1); assert.equal(g.units[0].star, 3);
  // team size cap
  const uid = g.units[0].uid;
  assert.ok(g.moveUnit(uid, { zone: 'board', col: 3, row: 4 }));
  assert.ok(!g.moveUnit(uid, { zone: 'board', col: 3, row: 2 }), 'cannot place on enemy half');
  g.shop = ['sylwen', 'vexia', 'grusk', null, null];
  g.buy(0); g.buy(1); g.buy(2);
  const bench = g.benchUnits;
  assert.ok(g.moveUnit(bench[0].uid, { zone: 'board', col: 0, row: 7 }));
  assert.ok(!g.moveUnit(bench[1].uid, { zone: 'board', col: 1, row: 7 }), 'level 2 fields 2 heroes');
  assert.ok(g.moveUnit(bench[1].uid, { zone: 'board', col: 0, row: 7 }), 'swap is allowed');
  // selling returns copies to the pool
  const before = g.pool['brannoc'];
  assert.ok(g.sell(uid));
  assert.equal(g.pool['brannoc'], before + 9);
  // xp
  const lvl = g.level; g.gold = 50;
  while (g.level === lvl) assert.ok(g.buyXp());
  assert.equal(g.level, lvl + 1);
}
{ // full bench: buying is refused unless it completes a star-up
  const g = new GameState(2); g.gold = 100;
  const ids = ['brannoc', 'brannoc', 'sylwen', 'vexia', 'grusk', 'dorgar', 'sylwen', 'vexia', 'grusk'];
  for (const id of ids) { g.shop[0] = id; assert.ok(g.buy(0)); }
  g.shop[0] = 'dorgar'; assert.ok(!g.buy(0), 'bench full');
  assert.equal(g.units.length, 9);
  g.shop[0] = 'brannoc'; assert.ok(g.buy(0), 'completes a triple');
  assert.equal(g.units.length, 8);
}

{ // items: equip, fuse, merge on star-up, return on sale
  const g = new GameState(3); g.gold = 100;
  g.shop = ['brannoc', 'brannoc', 'brannoc', 'sylwen', null];
  g.buy(0); g.buy(1);
  g.stash = ['whetstone', 'rivet', 'heartroot', 'moonvial', 'spellshard'];
  const [a, b] = g.units;
  assert.ok(g.equip(0, a.uid)); assert.ok(g.equip(0, a.uid));
  assert.deepEqual(a.items, ['sunderer']);
  assert.ok(g.equip(0, b.uid));
  g.buy(2); // star-up: b's heartroot moves to the keeper
  assert.equal(g.units.length, 1);
  assert.deepEqual(g.units[0].items, ['sunderer', 'heartroot']);
  assert.ok(g.equip(0, g.units[0].uid));
  assert.deepEqual(g.units[0].items, ['sunderer', 'phoenix']);
  assert.ok(g.sell(g.units[0].uid));
  assert.deepEqual(g.stash, ['spellshard', 'sunderer', 'phoenix']);
  // a granted hero arrives with its item; with a full bench it is paid out instead
  g.grantUnit('vexia', ['rivet']);
  assert.deepEqual(g.units.map(u => [u.defId, u.items]), [['vexia', ['rivet']]]);
  for (const id of ['sylwen', 'grusk', 'dorgar', 'pim', 'tilda', 'kettra', 'zugmar', 'aenwyn']) g.grantUnit(id);
  const gold = g.gold, pool = g.pool['corwin'];
  g.grantUnit('corwin', ['moonvial']);
  assert.equal(g.units.length, 9); assert.equal(g.gold, gold + 2); assert.equal(g.pool['corwin'], pool);
  assert.ok(g.stash.includes('moonvial'));
}

// --- round schedule, monsters, rivals ---
{
  assert.deepEqual([1, 2, 3, 8, 9, 14, 20].map(roundKind), ['hunt', 'hunt', 'rival', 'hunt', 'rival', 'hunt', 'hunt']);
  assert.deepEqual([1, 2, 8, 14, 20].map(huntIndex), [0, 1, 2, 3, 4]);
  assert.ok(gateOpens(6) && gateOpens(12) && !gateOpens(8));
  assert.equal(new Set(MONSTER_LIST.map(m => m.id)).size, MONSTER_LIST.length);
  for (const e of ENCOUNTERS) {
    const hexes = new Set(e.monsters.map(m => `${m.col},${m.row}`));
    assert.equal(hexes.size, e.monsters.length, `${e.name} overlap`);
    for (const m of e.monsters) assert.ok(MONSTER_LIST.some(d => d.id === m.defId) && m.row >= 0 && m.row <= 3 && m.col >= 0 && m.col <= 6, e.name);
    assert.ok(e.monsters.some(m => m.loot && 'component' in m.loot), `${e.name} drops a component`);
  }
  assert.ok(PERSONAS.length >= CONFIG.lobbySize - 1);
  assert.equal(new Set(PERSONAS.map(p => p.sigil)).size, PERSONAS.length, 'unique sigils');
  for (const p of PERSONAS) for (const b of [...p.bonds]) assert.ok(TRAITS[b], `${p.id} bond ${b}`);
  for (const p of PERSONAS) for (const c of p.items) assert.ok(COMPONENTS.some(x => x.id === c), `${p.id} item ${c}`);
  assert.ok(!PERSONAS.some(p => UNIT_LIST.some(u => u.name === p.name)), 'rivals are not heroes');
}

// --- trait counting ---
assert.deepEqual(countTraits(['brannoc', 'brannoc', 'serah']), { human: 2, fighter: 1, cleric: 1 });
assert.deepEqual(countTraits(['aldric', 'caldus']), { human: 2, fighter: 1, paladin: 2, cleric: 1 });

// --- combat ---
{
  const a: CombatUnitInit[] = [
    { defId: 'brannoc', star: 1, team: 0, col: 3, row: 4 }, { defId: 'sylwen', star: 1, team: 0, col: 3, row: 7 },
    { defId: 'brannoc', star: 1, team: 1, col: 3, row: 3 }, { defId: 'sylwen', star: 1, team: 1, col: 3, row: 0 },
  ];
  const s1 = new CombatSim(a, 42), s2 = new CombatSim(a, 42);
  assert.equal(s1.runToEnd(), s2.runToEnd(), 'deterministic');
  assert.equal(s1.time, s2.time);
  // a 2-star beats a 1-star
  const duel = new CombatSim([{ defId: 'brannoc', star: 2, team: 0, col: 3, row: 4 }, { defId: 'brannoc', star: 1, team: 1, col: 3, row: 3 }], 7);
  assert.equal(duel.runToEnd(), 0);
  // rogues leap when the trait is active
  const leap = new CombatSim([
    { defId: 'grusk', star: 1, team: 0, col: 2, row: 6 }, { defId: 'nyx', star: 1, team: 0, col: 4, row: 6 },
    { defId: 'sylwen', star: 1, team: 1, col: 3, row: 1 },
  ], 3);
  assert.ok(leap.units.filter(u => u.team === 0).every(u => u.row === 0), 'rogues start on the enemy back row');
  // undead rise once; a phoenix feather does the same for anyone
  const rise = new CombatSim([
    { defId: 'rattlejack', star: 1, team: 0, col: 2, row: 4 }, { defId: 'mournveil', star: 1, team: 0, col: 4, row: 7 },
    { defId: 'brannoc', star: 2, team: 1, col: 3, row: 3, items: ['phoenix'] },
  ], 3);
  let revives = 0;
  while (rise.winner === null) { rise.step(0.05); revives += rise.events.filter(e => e.type === 'revive').length; rise.events.length = 0; }
  assert.ok(revives >= 1, 'something rose from death');
  assert.ok(rise.units.every(u => !u.revived || u.m.revivePct > 0));
  // items change stats; a kitted hero beats a bare copy of itself
  const kit = new CombatSim([
    { defId: 'morga', star: 1, team: 0, col: 3, row: 4, items: ['kingsfall', 'girdle', 'thornmail'] },
    { defId: 'morga', star: 1, team: 1, col: 3, row: 3 },
  ], 5);
  assert.equal(kit.units[0].maxHp, kit.units[1].maxHp + 500);
  assert.equal(kit.runToEnd(), 0);
  // every hero and every item survives a fight without breaking the sim
  for (const [i, u] of UNIT_LIST.entries()) {
    const item = FULL_ITEMS[i % FULL_ITEMS.length].id;
    const s = new CombatSim([
      { defId: u.id, star: 2, team: 0, col: 3, row: 4, items: [item] }, { defId: 'serah', star: 1, team: 0, col: 3, row: 7 },
      { defId: 'bolgrim', star: 2, team: 1, col: 3, row: 3, items: [FULL_ITEMS[(i + 9) % FULL_ITEMS.length].id] }, { defId: 'urzoth', star: 1, team: 1, col: 2, row: 0 },
    ], i);
    s.runToEnd();
    for (const cu of s.units) assert.ok(Number.isFinite(cu.hp) && Number.isFinite(cu.mana) && Number.isFinite(cu.shield), `${u.id} finite`);
  }
  // no two living units ever share a hex
  const big = new CombatSim([
    ...generateEnemyBoard(20, new RNG(5)).map(e => ({ ...e, team: 1 as const })),
    ...generateEnemyBoard(20, new RNG(6)).map(e => ({ ...e, team: 0 as const, col: 6 - e.col, row: 7 - e.row })),
  ], 9);
  while (big.winner === null) {
    big.step(0.05);
    const seen = new Set<string>();
    for (const u of big.units) if (u.alive) { const k = `${u.col},${u.row}`; assert.ok(!seen.has(k), 'overlap'); seen.add(k); }
  }
}

// --- fight lengths & a full campaign played by a naive bot ---
{
  const rng = new RNG(11); let total = 0, draws = 0; const N = 300;
  for (let i = 0; i < N; i++) {
    const round = 1 + rng.int(20);
    const sim = new CombatSim([
      ...generateEnemyBoard(round, rng).map(e => ({ ...e, team: 1 as const })),
      ...generateEnemyBoard(round, rng).map(e => ({ ...e, team: 0 as const, col: 6 - e.col, row: 7 - e.row })),
    ], i);
    if (sim.runToEnd() === 'draw') draws++;
    total += sim.time;
  }
  console.log(`avg fight ${(total / N).toFixed(1)}s, timeouts ${draws}/${N}`);
  assert.ok(draws / N < 0.05, 'few timeouts');
}
{ // a lobby of eight rivals plays itself out: rules hold every round and exactly one champion remains
  const total = UNIT_LIST.reduce((n, u) => n + CONFIG.poolSize[u.cost], 0);
  const lens: number[] = []; let deep = 0, seen = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const L = new Lobby(seed, { auto: true });
    assert.equal(L.seats.length, CONFIG.lobbySize);
    assert.equal(new Set(L.seats.map(s => s.name)).size, CONFIG.lobbySize);
    while (!L.over && L.round < 90) {
      const living = L.living;
      // the shared pool never leaks or duplicates a hero
      const held = living.reduce((n, s) => n + s.state.units.reduce((m, u) => m + Math.pow(3, u.star - 1), 0), 0);
      assert.equal(Object.values(L.pool).reduce((a, b) => a + b, 0) + held, total, `pool conserved, seed ${seed} round ${L.round}`);
      for (const s of living) {
        assert.ok(s.state.boardUnits.length <= s.state.teamSize, 'team size respected');
        assert.ok(s.state.gold >= 0, 'no debt');
        const hexes = s.state.boardUnits.map(u => u.loc.zone === 'board' ? `${u.loc.col},${u.loc.row}` : '');
        assert.equal(new Set(hexes).size, hexes.length, 'one hero per hex');
        for (const u of s.state.boardUnits) assert.ok(u.loc.zone === 'board' && u.loc.row >= 4, 'own half');
        const foe = L.foes.get(s.id)!;
        if (L.kind === 'rival') {
          assert.notEqual(foe.seatId, s.id, 'never fights itself');
          if (foe.kind === 'rival') assert.equal(L.foes.get(foe.seatId)!.seatId, s.id, 'pairings are mutual');
          else assert.equal(living.length % 2, 1, 'echoes only with an odd lobby');
        } else assert.equal(foe.kind, 'hunt');
      }
      if (L.round === 15) for (const s of living) { // by mid-game rivals have built toward their own bonds
        seen++;
        const counts = countTraits(s.state.boardUnits.map(u => u.defId));
        if (s.persona!.bonds.some(b => (counts[b] ?? 0) >= 3)) deep++;
      }
      L.resolveRound();
    }
    assert.ok(L.over, 'campaign ends');
    assert.deepEqual(L.seats.map(s => s.place).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8], 'every placing awarded once');
    lens.push(L.round);
  }
  console.log(`rival lobbies: ${Math.min(...lens)}-${Math.max(...lens)} rounds, ${deep}/${seen} rivals three-deep in a signature bond by round 15`);
  assert.ok(deep / seen > 0.5, 'rivals commit to their builds');
}
for (const { name, skill, tithe } of DIFFICULTIES) { // you against seven rivals, played by a naive bot
  const places: number[] = [];
  for (let seed = 1; seed <= 40; seed++) {
    const L = new Lobby(seed, { skill, tithe });
    const g = L.me;
    assert.equal(L.seats[YOU].persona, null);
    while (!L.over && L.round < 90) {
      while (L.draft) { // take the first unclaimed offering on our turn
        if (L.draftTurn === YOU) assert.ok(L.draftPick(L.draft.offers.findIndex(o => o.takenBy === null)));
        else L.draftAiPick();
      }
      // naive bot: keep 10+ gold when possible, buy whatever is affordable, field the priciest heroes
      for (let i = 0; i < 5; i++) { const id = g.shop[i]; if (id && g.gold - UNIT_LIST.find(u => u.id === id)!.cost >= (L.round > 4 ? 10 : 0)) g.buy(i); }
      while (g.gold >= 34 && g.level < 9) g.buyXp();
      for (const u of g.boardUnits) g.moveUnit(u.uid, { zone: 'bench', idx: [...Array(9).keys()].find(i => !g.unitAt({ zone: 'bench', idx: i })) ?? 0 });
      const best = [...g.units].sort((a, b) => b.star * 10 + UNIT_LIST.find(u => u.id === b.defId)!.cost - (a.star * 10 + UNIT_LIST.find(u => u.id === a.defId)!.cost));
      let n = 0;
      for (const u of best) {
        if (n >= g.teamSize) break;
        const def = UNIT_LIST.find(d => d.id === u.defId)!;
        const row = def.range <= 1 ? 4 : 7;
        for (let c = 0; c < 7; c++) { const col = (3 + c) % 7; if (!g.unitAt({ zone: 'board', col, row })) { if (g.moveUnit(u.uid, { zone: 'board', col, row })) n++; break; } }
      }
      // hand every loose item to the first fielded hero that can take it
      for (let i = g.stash.length - 1; i >= 0; i--) for (const u of g.boardUnits) if (g.equip(i, u.uid)) break;
      const round = L.round;
      const sim = new CombatSim(L.startCombat()!, seed * 1000 + round);
      const report = L.resolveRound({ winner: sim.runToEnd(), finalUnits: sim.units })!;
      assert.equal(report.round, round);
      if (round === 1) assert.ok(report.outcome !== 'win' || report.lootItems.length === 1, 'the first hunt drops a component');
    }
    assert.ok(L.over, 'campaign ends');
    assert.deepEqual(L.seats.map(s => s.place).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
    places.push(L.you.place);
  }
  const avg = places.reduce((a, b) => a + b, 0) / places.length;
  console.log(`naive bot vs 7 rivals on ${name}: average place ${avg.toFixed(1)} of 8, ${places.filter(p => p === 1).length}/40 wins, ${places.filter(p => p <= 4).length}/40 top four`);
}
console.log('all tests passed');
