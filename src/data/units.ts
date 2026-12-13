import type { UnitDef } from './types';
import { MONSTER_LIST } from './monsters';

// Stat templates keep the roster easy to extend: spread one, then override.
const melee = { hp: 560, ad: 50, as: 0.65, armor: 30, mr: 20, range: 1, maxMana: 70, startMana: 0 };
const ranged = { hp: 430, ad: 46, as: 0.7, armor: 15, mr: 15, range: 4, maxMana: 70, startMana: 0 };
const caster = { hp: 430, ad: 36, as: 0.65, armor: 15, mr: 20, range: 3, maxMana: 60, startMana: 10 };

/** The roster: every hero has one race and one class; a few costly heroes carry a third bond (`extra`). Add new heroes here. */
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

  { id: 'torvald', name: 'Torvald Redmane', cost: 1, race: 'human', class: 'barbarian', ...melee, hp: 540, ad: 54, armor: 25,
    ability: { name: 'Howling Cleave', desc: 'Sweeps his axe, dealing {0} physical damage to adjacent enemies.',
      effects: [{ type: 'damage', target: 'aroundSelf', radius: 1, amount: [130, 195, 300], dmgType: 'physical' }] } },
  { id: 'aenwyn', name: 'Aenwyn Mosswillow', cost: 1, race: 'elf', class: 'druid', ...caster,
    ability: { name: 'Thornlash', desc: 'Wraps the target in briars that deal {0} magic damage over 4s.',
      effects: [{ type: 'dot', target: 'current', amount: [380, 570, 860], duration: 4 }] } },
  { id: 'kettra', name: 'Kettra Boltbraid', cost: 1, race: 'dwarf', class: 'ranger', ...ranged, hp: 460, as: 0.65,
    ability: { name: 'Heavy Bolt', desc: 'Fires a crossbow bolt for {0} physical damage that stuns for 1s.',
      effects: [{ type: 'damage', target: 'current', amount: [160, 240, 360], dmgType: 'physical', stun: 1 }] } },
  { id: 'zugmar', name: 'Zugmar Hexeye', cost: 1, race: 'orc', class: 'warlock', ...caster, hp: 460,
    ability: { name: 'Withering Hex', desc: 'Hexes the weakest enemy for {0} magic damage.',
      effects: [{ type: 'damage', target: 'lowestHpEnemy', amount: [190, 285, 430] }] } },
  { id: 'pim', name: 'Pim Fizzlewick', cost: 1, race: 'gnome', class: 'wizard', ...caster, hp: 400,
    ability: { name: 'Prismatic Pop', desc: 'Flings sparks at 2 random enemies for {0} magic damage each.',
      effects: [{ type: 'damage', target: 'randomEnemies', count: 2, amount: [150, 225, 340] }] } },
  { id: 'tilda', name: 'Tilda Quickfinger', cost: 1, race: 'gnome', class: 'rogue', ...melee, hp: 470, ad: 50, as: 0.8, armor: 20, maxMana: 50,
    ability: { name: 'Dirty Trick', desc: 'Jabs the target for {0} physical damage and stuns it for 1.25s.',
      effects: [{ type: 'damage', target: 'current', amount: [120, 180, 270], dmgType: 'physical', stun: 1.25 }] } },
  { id: 'rattlejack', name: 'Rattlejack', cost: 1, race: 'undead', class: 'fighter', ...melee, hp: 520, ad: 52,
    ability: { name: 'Bone Bulwark', desc: 'Locks his ribs together, gaining a {0} health shield.',
      effects: [{ type: 'shield', target: 'self', amount: [250, 375, 560] }] } },
  { id: 'greyfang', name: 'Greyfang', cost: 1, race: 'beast', class: 'rogue', ...melee, hp: 480, ad: 52, as: 0.8, armor: 20, maxMana: 50,
    ability: { name: 'Savage Bite', desc: 'Bites the target for {0} physical damage and heals for {1}.',
      effects: [
        { type: 'damage', target: 'current', amount: [160, 240, 360], dmgType: 'physical' },
        { type: 'heal', target: 'self', amount: [110, 165, 250] },
      ] } },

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

  { id: 'corwin', name: 'Corwin Larkspur', cost: 2, race: 'human', class: 'bard', ...caster, hp: 500, ad: 40, maxMana: 70,
    ability: { name: 'Rousing Ballad', desc: 'Strikes up a tune: all allies gain +{0}% attack speed for 4s.', castAnywhere: true,
      effects: [{ type: 'buff', target: 'allAllies', stat: 'as', pct: [25, 35, 55], duration: 4 }] } },
  { id: 'ysolde', name: 'Ysolde Blackbriar', cost: 2, race: 'human', class: 'warlock', ...caster, hp: 500, ad: 40,
    ability: { name: 'Soul Siphon', desc: 'Drains the target for {0} magic damage and heals herself for {1}.',
      effects: [
        { type: 'damage', target: 'current', amount: [230, 345, 520] },
        { type: 'heal', target: 'self', amount: [130, 195, 300] },
      ] } },
  { id: 'caerwyn', name: 'Caerwyn Silverstep', cost: 2, race: 'elf', class: 'fighter', ...melee, hp: 620, ad: 56, as: 0.75, armor: 30,
    ability: { name: 'Riposte Stance', desc: 'Gains a {0} health shield and +{1}% attack damage for 4s.',
      effects: [
        { type: 'shield', target: 'self', amount: [190, 285, 430] },
        { type: 'buff', target: 'self', stat: 'ad', pct: [40, 60, 90], duration: 4 },
      ] } },
  { id: 'gorza', name: 'Gorza Mosshide', cost: 2, race: 'orc', class: 'druid', ...melee, hp: 660, ad: 48, maxMana: 80,
    ability: { name: 'Spirit Mend', desc: 'Calls on the spirits, healing herself and adjacent allies for {0}.', castAnywhere: true,
      effects: [{ type: 'heal', target: 'alliesAround', amount: [190, 285, 430] }] } },
  { id: 'rhaxen', name: 'Rhaxen Emberjaw', cost: 2, race: 'dragonborn', class: 'barbarian', ...melee, hp: 680, ad: 60, maxMana: 80,
    ability: { name: 'Flame Gout', desc: 'Breathes fire on the target, dealing {0} magic damage to it and adjacent enemies.',
      effects: [{ type: 'damage', target: 'aroundTarget', radius: 1, amount: [170, 255, 390] }] } },
  { id: 'nettie', name: 'Nettie Copperkettle', cost: 2, race: 'gnome', class: 'cleric', ...caster, hp: 480, ad: 38, maxMana: 70,
    ability: { name: 'Tonic Toss', desc: 'Lobs a tonic at the most wounded ally, healing {0} and granting +{1}% attack speed for 4s.', castAnywhere: true,
      effects: [
        { type: 'heal', target: 'lowestHpAlly', amount: [220, 330, 500] },
        { type: 'buff', target: 'lowestHpAlly', stat: 'as', pct: [30, 45, 70], duration: 4 },
      ] } },
  { id: 'bix', name: 'Bix Gearhelm', cost: 2, race: 'gnome', class: 'fighter', ...melee, hp: 620, ad: 52, armor: 40, mr: 25,
    ability: { name: 'Clockwork Wallop', desc: 'Winds up and wallops the target for {0} physical damage, stunning it for 1.5s.',
      effects: [{ type: 'damage', target: 'current', amount: [190, 285, 430], dmgType: 'physical', stun: 1.5 }] } },
  { id: 'mournveil', name: 'Sister Mournveil', cost: 2, race: 'undead', class: 'cleric', ...caster, hp: 500, ad: 38, maxMana: 70,
    ability: { name: 'Grave Blessing', desc: 'Shrouds the most wounded ally in a {0} health shield.', castAnywhere: true,
      effects: [{ type: 'shield', target: 'lowestHpAlly', amount: [280, 420, 640] }] } },
  { id: 'skitra', name: 'Skitra Webspinner', cost: 2, race: 'beast', class: 'ranger', ...ranged, hp: 540, ad: 56, range: 3,
    ability: { name: 'Web Shot', desc: 'Spits a web at the farthest enemy for {0} magic damage, stunning it for 2s.',
      effects: [{ type: 'damage', target: 'farthest', amount: [170, 255, 390], stun: 2 }] } },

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

  { id: 'elowen', name: 'Elowen Reedsong', cost: 3, race: 'elf', class: 'bard', ...caster, hp: 600, ad: 44, maxMana: 80,
    ability: { name: 'Lullaby', desc: 'Sings 2 random enemies to sleep, dealing {0} magic damage and stunning them for 1.75s.',
      effects: [{ type: 'damage', target: 'randomEnemies', count: 2, amount: [140, 210, 330], stun: 1.75 }] } },
  { id: 'vesper', name: 'Vesper Graveshade', cost: 3, race: 'undead', class: 'rogue', ...melee, hp: 700, ad: 70, as: 0.8, armor: 30, maxMana: 60,
    ability: { name: 'Numbing Claw', desc: 'Rakes the target for {0} physical damage and stuns it for 1.5s.',
      effects: [{ type: 'damage', target: 'current', amount: [280, 420, 660], dmgType: 'physical', stun: 1.5 }] } },
  { id: 'morvane', name: 'Ser Morvane the Hollow', cost: 3, race: 'undead', class: 'paladin', ...melee, hp: 880, ad: 60, armor: 50, mr: 35, maxMana: 80,
    ability: { name: 'Dread Mantle', desc: 'Chills adjacent enemies for {0} magic damage and gains a {1} health shield.',
      effects: [
        { type: 'damage', target: 'aroundSelf', radius: 1, amount: [160, 240, 380] },
        { type: 'shield', target: 'self', amount: [300, 450, 720] },
      ] } },
  { id: 'hootclaw', name: 'Hootclaw', cost: 3, race: 'beast', class: 'barbarian', ...melee, hp: 900, ad: 72, armor: 35, maxMana: 80,
    ability: { name: 'Maul', desc: 'Mauls the target for {0} physical damage, then gains +{1}% attack speed for 4s.',
      effects: [
        { type: 'damage', target: 'current', amount: [300, 450, 700], dmgType: 'physical' },
        { type: 'buff', target: 'self', stat: 'as', pct: [50, 75, 120], duration: 4 },
      ] } },
  { id: 'wizzle', name: 'Wizzle Fernwhistle', cost: 3, race: 'gnome', class: 'druid', ...caster, hp: 580, ad: 42, maxMana: 80,
    ability: { name: 'Sporecloud', desc: 'Bursts a puffball on the target: it and adjacent enemies take {0} magic damage over 4s.',
      effects: [{ type: 'dot', target: 'aroundTarget', radius: 1, amount: [380, 570, 900], duration: 4 }] } },
  { id: 'oakhorn', name: 'Oakhorn', cost: 3, race: 'beast', class: 'druid', ...melee, hp: 840, ad: 58, armor: 40, mr: 30, maxMana: 90,
    ability: { name: 'Verdant Charge', desc: 'Heals all allies for {0} and gains a {1} health shield.', castAnywhere: true,
      effects: [
        { type: 'heal', target: 'allAllies', amount: [120, 180, 290] },
        { type: 'shield', target: 'self', amount: [250, 375, 600] },
      ] } },
  { id: 'kasimir', name: 'Kasimir Duskthorn', cost: 3, race: 'tiefling', class: 'warlock', ...caster, hp: 600, ad: 44, maxMana: 70,
    ability: { name: 'Brimstone Brand', desc: 'Brands the healthiest enemy for {0} magic damage.',
      effects: [{ type: 'damage', target: 'highestHpEnemy', amount: [460, 690, 1080] }] } },
  { id: 'dagna', name: 'Dagna Wrathforge', cost: 3, race: 'dwarf', class: 'barbarian', ...melee, hp: 860, ad: 68, armor: 40, maxMana: 80,
    ability: { name: 'Whirling Axes', desc: 'Spins, dealing {0} physical damage to adjacent enemies and healing for {1}.',
      effects: [
        { type: 'damage', target: 'aroundSelf', radius: 1, amount: [200, 300, 470], dmgType: 'physical' },
        { type: 'heal', target: 'self', amount: [150, 225, 360] },
      ] } },

  // ---------- Cost 4 ----------
  { id: 'caldus', name: 'Ser Caldus Brightmoor', cost: 4, race: 'human', class: 'paladin', extra: 'cleric', ...melee, hp: 1050, ad: 80, as: 0.7, armor: 55, mr: 40, maxMana: 90,
    ability: { name: 'Sunblade Verdict', desc: 'Smites the target for {0} magic damage and heals himself for {1}.',
      effects: [
        { type: 'damage', target: 'current', amount: [420, 630, 1300] },
        { type: 'heal', target: 'self', amount: [250, 375, 800] },
      ] } },
  { id: 'faelin', name: 'Faelin Duskpetal', cost: 4, race: 'elf', class: 'rogue', ...melee, hp: 850, ad: 90, as: 0.85, armor: 35, mr: 30, maxMana: 70,
    ability: { name: 'Dance of Knives', desc: 'Whirls in place, dealing {0} physical damage to adjacent enemies.',
      effects: [{ type: 'damage', target: 'aroundSelf', radius: 1, amount: [380, 570, 1200], dmgType: 'physical' }] } },
  { id: 'malveth', name: 'Malveth Sorrowhymn', cost: 4, race: 'tiefling', class: 'cleric', extra: 'bard', ...caster, hp: 800, ad: 50, maxMana: 100,
    ability: { name: 'Infernal Benediction', desc: 'Heals all allies for {0} and grants them +{1}% attack speed for 4s.', castAnywhere: true,
      effects: [
        { type: 'heal', target: 'allAllies', amount: [260, 390, 800] },
        { type: 'buff', target: 'allAllies', stat: 'as', pct: [30, 45, 90], duration: 4 },
      ] } },

  { id: 'karguk', name: 'Karguk Ironhowl', cost: 4, race: 'orc', class: 'barbarian', ...melee, hp: 1000, ad: 88, as: 0.75, armor: 45, mr: 35, maxMana: 90,
    ability: { name: 'Warcry', desc: 'Bellows, dealing {0} physical damage to adjacent enemies; all allies gain +{1}% attack damage for 5s.',
      effects: [
        { type: 'damage', target: 'aroundSelf', radius: 1, amount: [260, 390, 850], dmgType: 'physical' },
        { type: 'buff', target: 'allAllies', stat: 'ad', pct: [30, 45, 90], duration: 5 },
      ] } },
  { id: 'odrun', name: 'Odrun Deepscribe', cost: 4, race: 'dwarf', class: 'wizard', ...caster, hp: 820, ad: 50, maxMana: 100,
    ability: { name: 'Rune of Sundering', desc: 'Detonates a rune on the target: enemies within 2 hexes take {0} magic damage and are stunned for 1s.',
      effects: [{ type: 'damage', target: 'aroundTarget', radius: 2, amount: [300, 450, 950], stun: 1 }] } },
  { id: 'zephra', name: 'Zephra Nightlark', cost: 4, race: 'tiefling', class: 'bard', ...caster, hp: 780, ad: 50, maxMana: 100,
    ability: { name: 'Dirge of Embers', desc: 'Every enemy takes {0} magic damage and all allies gain +{1}% attack speed for 4s.', castAnywhere: true,
      effects: [
        { type: 'damage', target: 'allEnemies', amount: [160, 240, 520] },
        { type: 'buff', target: 'allAllies', stat: 'as', pct: [30, 45, 90], duration: 4 },
      ] } },
  { id: 'varkas', name: 'Lord Varkas the Pale', cost: 4, race: 'undead', class: 'warlock', ...caster, hp: 820, ad: 52, maxMana: 90,
    ability: { name: 'Life Drain', desc: 'Drains 3 random enemies for {0} magic damage each and heals himself for {1}.',
      effects: [
        { type: 'damage', target: 'randomEnemies', count: 3, amount: [260, 390, 820] },
        { type: 'heal', target: 'self', amount: [300, 450, 950] },
      ] } },
  { id: 'skytalon', name: 'Skytalon', cost: 4, race: 'beast', class: 'paladin', ...melee, hp: 1000, ad: 82, as: 0.75, armor: 50, mr: 40, maxMana: 90,
    ability: { name: 'Diving Strike', desc: 'Swoops on the farthest enemy for {0} physical damage and a 1.5s stun, then gains a {1} health shield.', castAnywhere: true,
      effects: [
        { type: 'damage', target: 'farthest', amount: [400, 600, 1250], dmgType: 'physical', stun: 1.5 },
        { type: 'shield', target: 'self', amount: [300, 450, 950] },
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
  { id: 'aldric', name: 'High Marshal Aldric Vane', cost: 5, race: 'human', class: 'fighter', extra: 'paladin', ...melee, hp: 1200, ad: 100, as: 0.8, armor: 60, mr: 45, maxMana: 100, startMana: 20,
    ability: { name: "Marshal's Onslaught", desc: 'Cleaves adjacent enemies for {0} physical damage and rallies all allies: +{1}% attack speed for 5s.',
      effects: [
        { type: 'damage', target: 'aroundSelf', radius: 1, amount: [400, 600, 2000], dmgType: 'physical' },
        { type: 'buff', target: 'allAllies', stat: 'as', pct: [40, 60, 150], duration: 5 },
      ] } },
  { id: 'ysmera', name: 'Ysmera Evergrove', cost: 5, race: 'elf', class: 'ranger', extra: 'druid', ...ranged, hp: 850, ad: 92, as: 0.85, armor: 25, mr: 25, maxMana: 90, startMana: 20,
    ability: { name: 'Arrowstorm', desc: 'Looses 5 arrows at random enemies for {0} physical damage each.',
      effects: [{ type: 'damage', target: 'randomEnemies', count: 5, amount: [280, 420, 1500], dmgType: 'physical' }] } },
  { id: 'nethuramis', name: 'Nethuramis the Unburied', cost: 5, race: 'undead', class: 'wizard', extra: 'warlock', ...caster, hp: 900, ad: 55, maxMana: 110, startMana: 30,
    ability: { name: 'Withering Tide', desc: 'Rot seeps into every enemy for {0} magic damage over 4s, and the healthiest is struck for {1}.',
      effects: [
        { type: 'dot', target: 'allEnemies', amount: [320, 480, 1700], duration: 4 },
        { type: 'damage', target: 'highestHpEnemy', amount: [550, 825, 3000] },
      ] } },
  { id: 'scylleth', name: 'Scylleth, the Marsh Hydra', cost: 5, race: 'beast', class: 'barbarian', ...melee, hp: 1400, ad: 90, as: 0.8, armor: 50, mr: 40, maxMana: 100, startMana: 20,
    ability: { name: 'Many Maws', desc: 'Its heads snap at 3 random enemies for {0} physical damage each, and it regrows {1} health.', castAnywhere: true,
      effects: [
        { type: 'damage', target: 'randomEnemies', count: 3, amount: [330, 500, 1700], dmgType: 'physical' },
        { type: 'heal', target: 'self', amount: [350, 525, 1600] },
      ] } },
];

/** Lookup for everything that can stand on the board: heroes and monsters. */
export const UNITS: Record<string, UnitDef> = Object.fromEntries([...UNIT_LIST, ...MONSTER_LIST].map(u => [u.id, u]));

/** All bonds a hero counts toward. */
export function unitTraits(def: UnitDef): string[] {
  if (def.monster) return [];
  return def.extra ? [def.race, def.class, def.extra] : [def.race, def.class];
}

/** Per-star multipliers for health and attack damage. */
export const STAR_MULT = [1, 1.8, 3.24];
