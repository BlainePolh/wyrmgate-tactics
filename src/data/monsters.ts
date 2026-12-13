import type { UnitDef } from './types';

/**
 * Creatures of the Wilds, fought in monster hunts. They use the same stat block as heroes
 * but have no bonds, never appear in the tavern, and drop loot when slain.
 */
const beast = { cost: 1 as const, race: 'monster', class: 'monster', armor: 15, mr: 10, range: 1, maxMana: 80, startMana: 0 };

export const MONSTER_LIST: UnitDef[] = [
  { ...beast, id: 'm_rat', name: 'Cellar Rat', hp: 300, ad: 30, as: 0.8, monster: { color: 0x8a7a66, abbr: 'RAT' },
    ability: { name: 'Gnaw', desc: 'Bites the target for {0} physical damage.',
      effects: [{ type: 'damage', target: 'current', amount: [70, 110, 170], dmgType: 'physical' }] } },
  { ...beast, id: 'm_cutpurse', name: 'Goblin Cutpurse', hp: 420, ad: 40, as: 0.8, monster: { color: 0x8fae4a, abbr: 'GOB' },
    ability: { name: 'Cheap Shot', desc: 'Stabs the target for {0} physical damage and stuns it for 1s.',
      effects: [{ type: 'damage', target: 'current', amount: [90, 140, 220], dmgType: 'physical', stun: 1 }] } },
  { ...beast, id: 'm_slinger', name: 'Goblin Slinger', hp: 320, ad: 38, as: 0.75, range: 3, monster: { color: 0xa9c45a, abbr: 'SLG' },
    ability: { name: 'Lucky Stone', desc: 'Slings a stone at the farthest enemy for {0} physical damage.',
      effects: [{ type: 'damage', target: 'farthest', amount: [110, 170, 260], dmgType: 'physical' }] } },
  { ...beast, cost: 2, id: 'm_wolf', name: 'Mirefang Wolf', hp: 780, ad: 67, as: 0.9, armor: 20, monster: { color: 0x7d8794, abbr: 'WLF' },
    ability: { name: 'Hamstring', desc: 'Tears at the target for {0} physical damage.',
      effects: [{ type: 'damage', target: 'current', amount: [150, 230, 350], dmgType: 'physical' }] } },
  { ...beast, cost: 3, id: 'm_alpha', name: 'Mirefang Alpha', hp: 1500, ad: 94, as: 0.8, armor: 30, mr: 20, monster: { color: 0x596273, abbr: 'ALP' },
    ability: { name: 'Pack Howl', desc: 'Howls: the whole pack attacks {0}% faster for 5s.', castAnywhere: true,
      effects: [{ type: 'buff', target: 'allAllies', stat: 'as', pct: [35, 50, 70], duration: 5 }] } },
  { ...beast, cost: 2, id: 'm_spider', name: 'Hollow Spinner', hp: 1100, ad: 79, as: 0.8, armor: 25, mr: 20, monster: { color: 0x6b4f7a, abbr: 'SPN' },
    ability: { name: 'Venom Bite', desc: 'Envenoms the target for {0} magic damage over 4s.',
      effects: [{ type: 'dot', target: 'current', amount: [280, 420, 640], duration: 4 }] } },
  { ...beast, cost: 4, id: 'm_broodmother', name: 'The Silk Matron', hp: 3450, ad: 136, as: 0.7, armor: 45, mr: 40, maxMana: 90, monster: { color: 0x4a3358, abbr: 'MTN' },
    ability: { name: 'Webspray', desc: 'Sprays webbing over 3 random enemies: {0} magic damage and a 1.5s stun.',
      effects: [{ type: 'damage', target: 'randomEnemies', count: 3, amount: [220, 330, 500], stun: 1.5 }] } },
  { ...beast, cost: 4, id: 'm_ogre', name: 'Ogre Tollkeeper', hp: 4500, ad: 195, as: 0.6, armor: 50, mr: 35, maxMana: 90, monster: { color: 0xb08a5a, abbr: 'OGR' },
    ability: { name: 'Toll Due', desc: 'Slams the ground: {0} physical damage to adjacent enemies, stunning them for 1.5s.',
      effects: [{ type: 'damage', target: 'aroundSelf', radius: 1, amount: [320, 480, 720], dmgType: 'physical', stun: 1.5 }] } },
  { ...beast, cost: 3, id: 'm_shaman', name: 'Hedge Shaman', hp: 1650, ad: 72, as: 0.7, range: 3, armor: 25, mr: 40, maxMana: 70, monster: { color: 0x5fae8a, abbr: 'SHM' },
    ability: { name: 'Mud Poultice', desc: 'Heals the most wounded ally for {0}.', castAnywhere: true,
      effects: [{ type: 'heal', target: 'lowestHpAlly', amount: [600, 900, 1350] }] } },
  { ...beast, cost: 4, id: 'm_golem', name: 'Watchstone Golem', hp: 5100, ad: 182, as: 0.55, armor: 110, mr: 60, maxMana: 100, monster: { color: 0x8d949c, abbr: 'GLM' },
    ability: { name: 'Grind', desc: 'Encases itself in rubble, gaining a {0} health shield.',
      effects: [{ type: 'shield', target: 'self', amount: [700, 1050, 1600] }] } },
  { ...beast, cost: 3, id: 'm_gargoyle', name: 'Eave Gargoyle', hp: 2400, ad: 156, as: 0.9, armor: 60, mr: 40, maxMana: 70, monster: { color: 0x6f7780, abbr: 'GRG' },
    ability: { name: 'Stoop', desc: 'Dives on the weakest enemy for {0} physical damage.',
      effects: [{ type: 'damage', target: 'lowestHpEnemy', amount: [420, 630, 950], dmgType: 'physical' }] } },
  { ...beast, cost: 3, id: 'm_acolyte', name: 'Gate Acolyte', hp: 2100, ad: 91, as: 0.7, range: 3, armor: 35, mr: 50, maxMana: 70, monster: { color: 0xc9772e, abbr: 'ACO' },
    ability: { name: 'Kindle', desc: 'Hurls embers at 2 random enemies for {0} magic damage each.',
      effects: [{ type: 'damage', target: 'randomEnemies', count: 2, amount: [380, 570, 860] }] } },
  { ...beast, cost: 5, id: 'm_gatewyrm', name: 'The Gatewyrm', hp: 10500, ad: 285, as: 0.7, armor: 80, mr: 70, range: 2, maxMana: 110, startMana: 40, monster: { color: 0xd9482b, abbr: 'WYRM' },
    ability: { name: 'Gatefire', desc: 'Breathes fire over every enemy for {0} magic damage.', castAnywhere: true,
      effects: [{ type: 'damage', target: 'allEnemies', amount: [420, 650, 1000] }] } },
];

export type Loot = { gold: number } | { component: true };

export interface Encounter {
  name: string;
  blurb: string;
  /** Monsters in their own half: rows 0-3, row 3 is the front line. `loot` drops when that monster dies. */
  monsters: { defId: string; star: number; col: number; row: number; loot?: Loot }[];
}

const C: Loot = { component: true };
const G = (gold: number): Loot => ({ gold });

/** Monster hunts in the order they are met. Past the end, the last hunt repeats at a higher star rank. */
export const ENCOUNTERS: Encounter[] = [
  { name: 'Rats in the Cellar', blurb: 'The tavern keeper wants them gone before the season starts.',
    monsters: [
      { defId: 'm_rat', star: 1, col: 2, row: 3, loot: C }, { defId: 'm_rat', star: 1, col: 4, row: 3, loot: G(1) },
    ] },
  { name: 'Goblin Toll', blurb: 'A light-fingered crew working the gate road.',
    monsters: [
      { defId: 'm_cutpurse', star: 1, col: 2, row: 3, loot: C }, { defId: 'm_cutpurse', star: 1, col: 4, row: 3, loot: G(2) },
      { defId: 'm_slinger', star: 1, col: 3, row: 0 },
    ] },
  { name: 'The Mirefang Pack', blurb: 'Marsh wolves, lean after a hard winter.',
    monsters: [
      { defId: 'm_wolf', star: 1, col: 1, row: 3, loot: G(2) }, { defId: 'm_wolf', star: 1, col: 3, row: 3, loot: C },
      { defId: 'm_wolf', star: 1, col: 5, row: 3, loot: G(2) }, { defId: 'm_alpha', star: 1, col: 3, row: 2, loot: C },
    ] },
  { name: 'The Webbed Hollow', blurb: 'Something large has been taking the pack mules.',
    monsters: [
      { defId: 'm_spider', star: 1, col: 1, row: 3, loot: C }, { defId: 'm_spider', star: 1, col: 5, row: 3, loot: G(3) },
      { defId: 'm_spider', star: 1, col: 2, row: 1, loot: G(2) }, { defId: 'm_spider', star: 1, col: 4, row: 1, loot: C },
      { defId: 'm_broodmother', star: 1, col: 3, row: 3, loot: C },
    ] },
  { name: 'The Ogre Toll-Gang', blurb: 'They have raised the toll again. Negotiations have failed.',
    monsters: [
      { defId: 'm_ogre', star: 1, col: 2, row: 3, loot: C }, { defId: 'm_ogre', star: 1, col: 4, row: 3, loot: C },
      { defId: 'm_shaman', star: 1, col: 3, row: 0, loot: C }, { defId: 'm_cutpurse', star: 3, col: 3, row: 2, loot: G(4) },
    ] },
  { name: 'The Stone Watch', blurb: 'The old gate wardens no longer remember who they serve.',
    monsters: [
      { defId: 'm_golem', star: 1, col: 2, row: 3, loot: C }, { defId: 'm_golem', star: 1, col: 4, row: 3, loot: C },
      { defId: 'm_gargoyle', star: 1, col: 0, row: 1, loot: G(4) }, { defId: 'm_gargoyle', star: 1, col: 6, row: 1, loot: C },
      { defId: 'm_gargoyle', star: 1, col: 3, row: 2, loot: G(4) },
    ] },
  { name: 'The Gatewyrm Wakes', blurb: 'The thing the gate was built to keep out.',
    monsters: [
      { defId: 'm_gatewyrm', star: 1, col: 3, row: 2, loot: C },
      { defId: 'm_acolyte', star: 1, col: 1, row: 0, loot: C }, { defId: 'm_acolyte', star: 1, col: 5, row: 0, loot: C },
      { defId: 'm_golem', star: 1, col: 1, row: 3, loot: G(5) }, { defId: 'm_golem', star: 1, col: 5, row: 3, loot: G(5) },
    ] },
];
