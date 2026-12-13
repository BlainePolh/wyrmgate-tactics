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
  /** Interim item source until PvE rounds exist: a cache of components to choose from at the start of these rounds. */
  cacheFirstRound: 2,
  cacheEvery: 2,
  cacheChoices: 3,
};

export function streakBonus(streak: number): number {
  if (streak >= 5) return 3;
  if (streak >= 4) return 2;
  if (streak >= 2) return 1;
  return 0;
}
