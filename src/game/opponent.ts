/**
 * Step-1 opponent: a single rival whose warband is generated fresh each round and
 * grows with the round number. Later steps replace this with real AI players that
 * run their own GameState; the combat sim only needs a list of placed units.
 */
import { CONFIG } from '../data/config';
import { TRAIT_LIST } from '../data/traits';
import { UNIT_LIST, unitTraits } from '../data/units';
import { FULL_ITEMS, MAX_ITEMS } from '../data/items';
import { COLS } from '../sim/hex';
import type { RNG } from '../sim/rng';

export interface EnemyUnit { defId: string; star: number; col: number; row: number; items: string[] } // rows 0-3, row 3 is the front line

export const RIVAL_NAME = 'The Gloam Regent';

export function generateEnemyBoard(round: number, rng: RNG): EnemyUnit[] {
  const count = Math.min(9, 2 + Math.floor(round / 3));
  const oddsLevel = Math.min(9, 2 + Math.floor(round / 3));
  const odds = CONFIG.shopOdds[oddsLevel];
  const p2 = Math.min(0.75, Math.max(0, (round - 5) * 0.04));
  const p3 = Math.min(0.35, Math.max(0, (round - 13) * 0.05));
  // The rival favours three bonds each round so they come online.
  const favoured = rng.shuffle(TRAIT_LIST.map(t => t.id)).slice(0, 3);

  const picked: { defId: string; star: number }[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    const weights = UNIT_LIST.map(u => {
      if (used.has(u.id)) return 0;
      const fav = unitTraits(u).some(t => favoured.includes(t)) ? 4 : 1;
      return odds[u.cost - 1] * fav;
    });
    const idx = rng.weighted(weights);
    if (idx < 0) break;
    const def = UNIT_LIST[idx];
    used.add(def.id);
    const roll = rng.next();
    picked.push({ defId: def.id, star: roll < p3 ? 3 : roll < p3 + p2 ? 2 : 1 });
  }

  // Melee in the front rows, ranged at the back, random columns.
  const taken = new Set<string>();
  const place = (rows: number[]): { col: number; row: number } => {
    for (const row of rows) {
      const cols = rng.shuffle(Array.from({ length: COLS }, (_, c) => c));
      for (const col of cols) if (!taken.has(`${col},${row}`)) { taken.add(`${col},${row}`); return { col, row }; }
    }
    return { col: 0, row: 0 };
  };
  const board: EnemyUnit[] = picked.map(p => {
    const def = UNIT_LIST.find(u => u.id === p.defId)!;
    return { ...p, items: [], ...place(def.range <= 1 ? [3, 2, 1, 0] : [0, 1, 2, 3]) };
  });
  // The rival keeps rough pace with the player's caches: one full item per five rounds, handed out at random.
  for (let n = Math.floor((round - 1) / 5); n > 0 && board.length; n--) {
    const open = board.filter(u => u.items.length < MAX_ITEMS);
    if (!open.length) break;
    rng.pick(open).items.push(rng.pick(FULL_ITEMS).id);
  }
  return board;
}
