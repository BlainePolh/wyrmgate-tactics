/** Look and layout constants for the placeholder-art UI. */
export const W = 1280;
export const H = 720;

export const COLOR = {
  bg: 0x10141c, panel: 0x1a2130, panelEdge: 0x2c3850, slot: 0x141a26,
  brass: 0xc9a55c, parchment: 0xe8dcc0, dim: 0x8b96a8,
  player: 0x4fd1c5, enemy: 0xe0664a,
  hexPlayer: 0x1d3540, hexEnemy: 0x3a2228, hexLine: 0x3c4a63,
  hp: 0x5fd35f, hpEnemy: 0xe0664a, mana: 0x4a90e2, shield: 0xe8e8f0,
  physical: '#ffb066', magic: '#c79bff', heal: '#7dea7d',
};
export const TEXT = { parchment: '#e8dcc0', dim: '#8b96a8', brass: '#c9a55c', gold: '#f2c94c', bad: '#e0664a', good: '#7dea7d' };
/** Ring colour by hero cost (index = cost). */
export const COST_COLOR = [0, 0x9aa3ad, 0x5cb85c, 0x4a90d9, 0xa35ad9, 0xe6b422];

export const HEX = 38;
export const BOARD_X0 = 396;
export const BOARD_Y0 = 112;
export const BENCH_Y = 628;
export const BENCH_X0 = 330;
export const BENCH_DX = 70;
export const LEFT_W = 210;
export const RIGHT_X = 1010;
/** Centre of the left column of the item stash, in the strip between the board and the tavern. */
export const STASH_X = 912;

export function hexXY(col: number, row: number): { x: number; y: number } {
  const odd = Math.floor(row) & 1;
  return { x: BOARD_X0 + HEX * Math.sqrt(3) * (col + 0.5 * odd), y: BOARD_Y0 + HEX * 1.5 * row };
}
export function benchXY(idx: number): { x: number; y: number } {
  return { x: BENCH_X0 + BENCH_DX * idx, y: BENCH_Y };
}
