import type { UnitDef } from './types';

// Stat templates keep the roster easy to extend: spread one, then override.
const melee = { hp: 560, ad: 50, as: 0.65, armor: 30, mr: 20, range: 1, maxMana: 70, startMana: 0 };
const ranged = { hp: 430, ad: 46, as: 0.7, armor: 15, mr: 15, range: 4, maxMana: 70, startMana: 0 };
const caster = { hp: 430, ad: 36, as: 0.65, armor: 15, mr: 20, range: 3, maxMana: 60, startMana: 10 };

/** Starter roster: 18 heroes, each with one race and one class. Add new heroes here. */
export const UNIT_LIST: UnitDef[] = [
  // ---------- Cost 1 ----------
  { id: 'brannoc', name: 'Brannoc Ashby', cost: 1, race: 'human', class: 'fighter', ...melee,
    ability: { name: 'Shield Bash', desc: 'Slams the target for {0} magic damage and stuns it for 1.5s.',
      effects: [{ type: 'damage', target: 'current', amount: [150, 225, 340], stun: 1.5 }] } },
  { id: 'sylwen', name: 'Sylwen Thistledown', cost: 1, race: 'elf', class: 'ranger', ...ranged,
    ability: { name: 'Longshot', desc: 'Looses an arrow at the farthest enemy for {0} physical damage.',
      effects: [{ type: 'damage', target: 'farthest', amount: [190, 285, 430], dmgType: 'physical' }] } },
  { id: 'dorgar', name: 'Dorgar Flintbeard', cost: 1, race: 'dwarf', class: 'cleric', ...melee, hp: 520, ad: 42, maxMana: 60,
    ability: { name: 'Mending Word', desc: 'Heals the most wounded ally for {0}.', castAnywhere: true,
      effects: [{ type: 'heal', target: 'lowestHpAlly', amount: [220, 330, 500] }] } },
  { id: 'grusk', name: 'Grusk the Gnasher', cost: 1, race: 'orc', class: 'rogue', ...melee, hp: 500, ad: 55, as: 0.7, armor: 20, maxMana: 50,
    ability: { name: 'Gut Stab', desc: 'Stabs the target for {0} physical damage.',
      effects: [{ type: 'damage', target: 'current', amount: [200, 300, 450], dmgType: 'physical' }] } },
  { id: 'vexia', name: 'Vexia Cindermark', cost: 1, race: 'tiefling', class: 'wizard', ...caster,
    ability: { name: 'Hellfire Bolt', desc: 'Hurls a bolt at the target for {0} magic damage.',
      effects: [{ type: 'damage', target: 'current', amount: [240, 360, 540] }] } },

  // ---------- Cost 2 ----------
  { id: 'ilvaris', name: 'Ilvaris Moonwhisper', cost: 2, race: 'elf', class: 'wizard', ...caster, hp: 480, ad: 40,
    ability: { name: 'Frost Burst', desc: 'Ice erupts on the target, dealing {0} magic damage to it and adjacent enemies.',
      effects: [{ type: 'damage', target: 'aroundTarget', radius: 1, amount: [200, 300, 460] }] } },
  { id: 'hildra', name: 'Hildra Ironvow', cost: 2, race: 'dwarf', class: 'paladin', ...melee, hp: 700, ad: 50, armor: 40, mr: 30,
    ability: { name: 'Oath of Stone', desc: 'Gains a {0} health shield.', castAnywhere: true,
      effects: [{ type: 'shield', target: 'self', amount: [320, 480, 750] }] } },
  { id: 'morga', name: 'Morga Skullsplitter', cost: 2, race: 'orc', class: 'fighter', ...melee, hp: 680, ad: 60, maxMana: 60,
    ability: { name: 'Bloodrage', desc: 'Gains +{0}% attack speed for 4s.',
      effects: [{ type: 'buff', target: 'self', stat: 'as', pct: [60, 90, 140], duration: 4 }] } },
  { id: 'nyx', name: 'Nyx Emberveil', cost: 2, race: 'tiefling', class: 'rogue', ...melee, hp: 580, ad: 62, as: 0.75, armor: 25, maxMana: 55,
    ability: { name: 'Shadowstrike', desc: 'Strikes the weakest enemy from the shadows for {0} magic damage.',
      effects: [{ type: 'damage', target: 'lowestHpEnemy', amount: [260, 390, 600] }] } },

  // ---------- Cost 3 ----------
  { id: 'serah', name: 'Serah Dawnmantle', cost: 3, race: 'human', class: 'cleric', ...caster, hp: 600, ad: 42, maxMana: 80,
    ability: { name: 'Radiant Chorus', desc: 'Heals all allies for {0}.', castAnywhere: true,
      effects: [{ type: 'heal', target: 'allAllies', amount: [170, 255, 400] }] } },
  { id: 'bolgrim', name: 'Bolgrim Deepdelve', cost: 3, race: 'dwarf', class: 'fighter', ...melee, hp: 850, ad: 68, armor: 45, mr: 30, maxMana: 80,
    ability: { name: 'Hammerquake', desc: 'Smashes the ground, dealing {0} magic damage to adjacent enemies and stunning them for 1s.',
      effects: [{ type: 'damage', target: 'aroundSelf', radius: 1, amount: [220, 330, 520], stun: 1 }] } },
  { id: 'urzoth', name: 'Urzoth Bonehowl', cost: 3, race: 'orc', class: 'ranger', ...ranged, hp: 620, ad: 66,
    ability: { name: 'Barbed Volley', desc: 'Fires at 3 random enemies for {0} physical damage each.',
      effects: [{ type: 'damage', target: 'randomEnemies', count: 3, amount: [190, 285, 450], dmgType: 'physical' }] } },
  { id: 'kazrak', name: 'Kazrak Stormscale', cost: 3, race: 'dragonborn', class: 'ranger', ...ranged, hp: 640, ad: 64, range: 3, maxMana: 80,
    ability: { name: 'Lightning Breath', desc: 'Breathes lightning at the target, dealing {0} magic damage to it and adjacent enemies.',
      effects: [{ type: 'damage', target: 'aroundTarget', radius: 1, amount: [240, 360, 560] }] } },

  // ---------- Cost 4 ----------
  { id: 'caldus', name: 'Ser Caldus Brightmoor', cost: 4, race: 'human', class: 'paladin', ...melee, hp: 1050, ad: 80, as: 0.7, armor: 55, mr: 40, maxMana: 90,
    ability: { name: 'Sunblade Verdict', desc: 'Smites the target for {0} magic damage and heals himself for {1}.',
      effects: [
        { type: 'damage', target: 'current', amount: [420, 630, 1300] },
        { type: 'heal', target: 'self', amount: [250, 375, 800] },
      ] } },
  { id: 'faelin', name: 'Faelin Duskpetal', cost: 4, race: 'elf', class: 'rogue', ...melee, hp: 850, ad: 90, as: 0.85, armor: 35, mr: 30, maxMana: 70,
    ability: { name: 'Dance of Knives', desc: 'Whirls in place, dealing {0} physical damage to adjacent enemies.',
      effects: [{ type: 'damage', target: 'aroundSelf', radius: 1, amount: [380, 570, 1200], dmgType: 'physical' }] } },
  { id: 'malveth', name: 'Malveth Sorrowhymn', cost: 4, race: 'tiefling', class: 'cleric', ...caster, hp: 800, ad: 50, maxMana: 100,
    ability: { name: 'Infernal Benediction', desc: 'Heals all allies for {0} and grants them +{1}% attack speed for 4s.', castAnywhere: true,
      effects: [
        { type: 'heal', target: 'allAllies', amount: [260, 390, 800] },
        { type: 'buff', target: 'allAllies', stat: 'as', pct: [30, 45, 90], duration: 4 },
      ] } },

  // ---------- Cost 5 ----------
  { id: 'vorastrix', name: 'Vorastrix the Ashen Sage', cost: 5, race: 'dragonborn', class: 'wizard', ...caster, hp: 900, ad: 55, maxMana: 110, startMana: 30,
    ability: { name: 'Cataclysm', desc: 'Rains fire on every enemy for {0} magic damage.',
      effects: [{ type: 'damage', target: 'allEnemies', amount: [330, 500, 1800] }] } },
  { id: 'aurixar', name: 'Aurixar Goldscale', cost: 5, race: 'dragonborn', class: 'paladin', ...melee, hp: 1250, ad: 95, as: 0.75, armor: 65, mr: 50, maxMana: 100, startMana: 20,
    ability: { name: "Dragon's Aegis", desc: 'Roars, dealing {0} magic damage to enemies within 2 hexes, stunning them for 1.5s, and gains a {1} shield.',
      effects: [
        { type: 'damage', target: 'aroundSelf', radius: 2, amount: [380, 570, 1900], stun: 1.5 },
        { type: 'shield', target: 'self', amount: [400, 600, 1500] },
      ] } },
];

export const UNITS: Record<string, UnitDef> = Object.fromEntries(UNIT_LIST.map(u => [u.id, u]));

/** Per-star multipliers for health and attack damage. */
export const STAR_MULT = [1, 1.8, 3.24];
