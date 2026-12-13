/** Economy and rules tuning. Everything a designer would tweak lives here. */
export const CONFIG = {
  startGold: 6,
  startLevel: 2,
  maxLevel: 9,
  startHp: 100,
  benchSize: 9,
  shopSize: 5,
  rerollCost: 2,
  xpCost: 4,
  xpPerBuy: 4,
  xpPerRound: 2,
  baseIncome: 5,
  winBonus: 1,
  interestPer: 10, // +1 gold per this much banked gold...
  interestCap: 5,  // ...up to this much
  /** XP needed to advance FROM the given level (index = level). */
  xpToLevel: [0, 2, 2, 6, 10, 18, 30, 46, 68] as number[],
  /** Shop odds in % for cost 1..5, indexed by player level. */
  shopOdds: [
    [100, 0, 0, 0, 0],
    [100, 0, 0, 0, 0],
    [80, 20, 0, 0, 0],
    [70, 27, 3, 0, 0],
    [52, 33, 15, 0, 0],
    [40, 35, 22, 3, 0],
    [28, 36, 28, 7, 1],
    [20, 30, 33, 14, 3],
    [15, 22, 32, 23, 8],
    [10, 15, 27, 30, 18],
  ] as number[][],
  /** Copies of each hero in the shared pool, by cost (index = cost). */
  poolSize: [0, 24, 18, 15, 10, 8] as number[],
  combatTimeout: 45,
  // ---- the lobby (step 3) ----
  lobbySize: 8,
  /** The first rounds are monster hunts; after that one comes round every `huntEvery` rounds. */
  openingHunts: 2,
  huntEvery: 6,
  huntOffset: 2,   // rounds 8, 14, 20, ...
  /** The Wyrmgate opens for a shared draft before battle on every round divisible by this. */
  gateEvery: 6,
  /** Gate offerings carry a full item instead of a component from this round on. */
  gateFullItemRound: 24,
  /** Rounds a pairing is remembered, so rivals rotate instead of rematching. */
  matchMemory: 3,
};

export function streakBonus(streak: number): number {
  if (streak >= 5) return 3;
  if (streak >= 4) return 2;
  if (streak >= 2) return 1;
  return 0;
}

export type RoundKind = 'hunt' | 'rival';
export function roundKind(round: number): RoundKind {
  if (round <= CONFIG.openingHunts) return 'hunt';
  return round % CONFIG.huntEvery === CONFIG.huntOffset ? 'hunt' : 'rival';
}
/** Which hunt (0-based) a hunt round is. */
export function huntIndex(round: number): number {
  return round <= CONFIG.openingHunts ? round - 1 : CONFIG.openingHunts + Math.floor((round - CONFIG.huntOffset) / CONFIG.huntEvery) - 1;
}
export function gateOpens(round: number): boolean { return round % CONFIG.gateEvery === 0; }
/** The next round after `round` (inclusive) for which `test` holds. */
export function nextRound(round: number, test: (r: number) => boolean): number {
  let r = round; while (!test(r)) r++; return r;
}
/** Health lost by the loser of a battle. */
export function lossDamage(round: number, survivorStars: number[]): number {
  return 2 + Math.floor(round / 3) + survivorStars.reduce((s, star) => s + (star === 3 ? 4 : star), 0);
}

/**
 * Rival difficulty. `skill` (0..1) limits how hard rivals dig through the tavern and how early they level;
 * `tithe` is gold each rival forfeits from its income every round. At Warlord rivals play on exactly your terms.
 */
export const DIFFICULTIES = [
  { id: 'squire', name: 'Squire', skill: 0.3, tithe: 2, text: 'Rivals earn less gold and shop lazily. A gentle first campaign.' },
  { id: 'knight', name: 'Knight', skill: 0.6, tithe: 1, text: 'Rivals earn a little less than you. The intended challenge.' },
  { id: 'warlord', name: 'Warlord', skill: 1, tithe: 0, text: 'Rivals play on exactly your terms and waste nothing.' },
] as const;
