/** Headless checks for the rules and combat sim. Run with: npm test */
import assert from 'node:assert/strict';
import { CONFIG } from '../src/data/config';
import { TRAITS, countTraits } from '../src/data/traits';
import { UNIT_LIST } from '../src/data/units';
import { GameState } from '../src/game/state';
import { generateEnemyBoard } from '../src/game/opponent';
import { CombatSim, type CombatUnitInit } from '../src/sim/combat';
import { hexDist, neighbors } from '../src/sim/hex';
import { RNG } from '../src/sim/rng';

// --- data integrity ---
for (const u of UNIT_LIST) {
  assert.equal(TRAITS[u.race]?.kind, 'race', `${u.id} race`);
  assert.equal(TRAITS[u.class]?.kind, 'class', `${u.id} class`);
}
for (const row of CONFIG.shopOdds) assert.equal(row.reduce((a, b) => a + b, 0), 100);
for (const t of Object.values(TRAITS)) {
  const n = UNIT_LIST.filter(u => u.race === t.id || u.class === t.id).length;
  assert.ok(n >= t.tiers[t.tiers.length - 1].count, `${t.id} reachable`);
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

// --- trait counting ---
assert.deepEqual(countTraits(['brannoc', 'brannoc', 'serah']), { human: 2, fighter: 1, cleric: 1 });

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
{
  let wins = 0; const rounds: number[] = [];
  for (let seed = 1; seed <= 40; seed++) {
    const g = new GameState(seed);
    while (g.phase !== 'over' && g.round < 80) {
      // naive bot: keep 10+ gold when possible, buy whatever is affordable, field the priciest heroes
      for (let i = 0; i < 5; i++) { const id = g.shop[i]; if (id && g.gold - UNIT_LIST.find(u => u.id === id)!.cost >= (g.round > 4 ? 10 : 0)) g.buy(i); }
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
      const sim = new CombatSim(g.startCombat()!, seed * 1000 + g.round);
      g.resolveCombat(sim.runToEnd(), sim.units);
    }
    assert.equal(g.phase, 'over');
    if (g.victory) wins++; rounds.push(g.round);
  }
  console.log(`naive bot: ${wins}/40 wins, campaign length ${Math.min(...rounds)}-${Math.max(...rounds)} rounds`);
}
console.log('all tests passed');
