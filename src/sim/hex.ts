/** Pointy-top hex grid in "odd-r" offset coordinates (odd rows shifted right). */
export const COLS = 7;
export const ROWS = 8;         // rows 0-3 belong to the enemy, rows 4-7 to the player
export const PLAYER_ROW_MIN = 4;

export interface Hex { col: number; row: number }

const EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
const ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];

export function inBounds(col: number, row: number): boolean {
  return col >= 0 && col < COLS && row >= 0 && row < ROWS;
}

export function neighbors(col: number, row: number): Hex[] {
  const out: Hex[] = [];
  for (const [dc, dr] of (row & 1) ? ODD : EVEN) {
    if (inBounds(col + dc, row + dr)) out.push({ col: col + dc, row: row + dr });
  }
  return out;
}

export function hexDist(c1: number, r1: number, c2: number, r2: number): number {
  const x1 = c1 - (r1 - (r1 & 1)) / 2, x2 = c2 - (r2 - (r2 & 1)) / 2;
  const dx = x1 - x2, dz = r1 - r2;
  return Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dx + dz));
}

/** Mirror a hex through the board centre (used to place the enemy facing the player). */
export function mirror(h: Hex): Hex {
  return { col: COLS - 1 - h.col, row: ROWS - 1 - h.row };
}
