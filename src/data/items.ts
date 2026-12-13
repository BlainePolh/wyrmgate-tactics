import type { ItemDef, StatMods } from './types';

/** A hero carries at most this many items. */
export const MAX_ITEMS = 3;

type C = 'whetstone' | 'quickstring' | 'spellshard' | 'rivet' | 'wardcharm' | 'heartroot' | 'moonvial';

/** The seven components. Any two combine into one full item (28 recipes). */
export const COMPONENTS: ItemDef[] = [
  { id: 'whetstone', name: 'Whetstone', kind: 'component', mods: { adPct: 0.12 }, stats: '+12% attack damage', color: 0xd96a4a, abbr: 'Wh' },
  { id: 'quickstring', name: 'Quickstring', kind: 'component', mods: { asPct: 0.12 }, stats: '+12% attack speed', color: 0xe6c84a, abbr: 'Qs' },
  { id: 'spellshard', name: 'Spellshard', kind: 'component', mods: { ap: 12 }, stats: '+12% ability power', color: 0x9a6fe0, abbr: 'Sp' },
  { id: 'rivet', name: 'Iron Rivet', kind: 'component', mods: { armor: 20 }, stats: '+20 armor', color: 0x9aa3ad, abbr: 'Ir' },
  { id: 'wardcharm', name: 'Ward Charm', kind: 'component', mods: { mr: 20 }, stats: '+20 resist', color: 0x5fc9c0, abbr: 'Wc' },
  { id: 'heartroot', name: 'Heartroot', kind: 'component', mods: { hp: 150 }, stats: '+150 health', color: 0x6fbf5f, abbr: 'Hr' },
  { id: 'moonvial', name: 'Moon Vial', kind: 'component', mods: { startMana: 15 }, stats: '+15 starting mana', color: 0x5a8fe6, abbr: 'Mv' },
];

const full = (id: string, name: string, a: C, b: C, abbr: string, mods: StatMods, stats: string, text: string): ItemDef =>
  ({ id, name, kind: 'full', recipe: [a, b], mods, stats, text, color: 0, abbr });

export const FULL_ITEMS: ItemDef[] = [
  full('kingsfall', 'Kingsfall Greatblade', 'whetstone', 'whetstone', 'KG', { adPct: 0.3, giant: 0.25 },
    '+30% attack damage', 'Deals 25% more damage to enemies with more max health than the wielder.'),
  full('windreaver', 'Windreaver Glaive', 'whetstone', 'quickstring', 'WG', { adPct: 0.15, asPct: 0.15, splash: 0.3 },
    '+15% attack damage, +15% attack speed', 'Attacks also hit enemies adjacent to the target for 30% damage.'),
  full('runedfalchion', 'Runed Falchion', 'whetstone', 'spellshard', 'RF', { adPct: 0.15, ap: 15, lifesteal: 0.2 },
    '+15% attack damage, +15% ability power', 'Heals for 20% of all damage dealt.'),
  full('sunderer', "Sunderer's Maul", 'whetstone', 'rivet', 'SM', { adPct: 0.15, armor: 20, shred: 6 },
    '+15% attack damage, +20 armor', 'Each attack strips 6 armor from the target (up to 42).'),
  full('oathkeeper', "Oathkeeper's Edge", 'whetstone', 'wardcharm', 'OE', { adPct: 0.15, mr: 20, lowHpShield: 0.3 },
    '+15% attack damage, +20 resist', 'Once per battle, falling below 40% health grants a shield worth 30% of max health.'),
  full('ogrebone', 'Ogrebone Club', 'whetstone', 'heartroot', 'OC', { adPct: 0.15, hp: 150, ragePct: 0.5 },
    '+15% attack damage, +150 health', 'Gains up to +50% attack damage as health drops.'),
  full('epee', "Duelist's Epee", 'whetstone', 'moonvial', 'DE', { adPct: 0.15, startMana: 15, crit: 0.3, critDmg: 0.3 },
    '+15% attack damage, +15 starting mana', '+30% crit chance and +30% crit damage.'),
  full('hummingbird', 'Hummingbird Bracers', 'quickstring', 'quickstring', 'HB', { asPct: 0.2, rampAs: 5 },
    '+20% attack speed', 'Each attack grants +5% attack speed, stacking up to 10 times.'),
  full('stormrod', "Stormcaller's Rod", 'quickstring', 'spellshard', 'SR', { asPct: 0.15, ap: 15, storm: 50 },
    '+15% attack speed, +15% ability power', 'Every third attack arcs lightning to 3 enemies for 50 magic damage.'),
  full('vambrace', "Skirmisher's Vambrace", 'quickstring', 'rivet', 'SV', { asPct: 0.15, armor: 20, dodge: 0.2 },
    '+15% attack speed, +20 armor', 'Dodges 20% of basic attacks.'),
  full('quicksilver', 'Quicksilver Clasp', 'quickstring', 'wardcharm', 'QC', { asPct: 0.2, mr: 20, stunResist: 0.6 },
    '+20% attack speed, +20 resist', 'Stuns on the wearer are 60% shorter.'),
  full('marauder', "Marauder's Belt", 'quickstring', 'heartroot', 'MB', { asPct: 0.15, hp: 150, healOnKill: 0.25 },
    '+15% attack speed, +150 health', 'Heals 25% of max health on every kill.'),
  full('chime', 'Chime of Echoes', 'quickstring', 'moonvial', 'CE', { asPct: 0.15, startMana: 15, manaOnAttack: 3 },
    '+15% attack speed, +15 starting mana', 'Attacks generate 3 extra mana.'),
  full('archmage', "Archmage's Focus", 'spellshard', 'spellshard', 'AF', { ap: 45 },
    '+45% ability power', 'Raw arcane might. Nothing fancy.'),
  full('spellguard', 'Spellguard Aegis', 'spellshard', 'rivet', 'SA', { ap: 15, armor: 20, castShield: 180 },
    '+15% ability power, +20 armor', 'Gains a 180 health shield on every cast (scales with ability power).'),
  full('hexweaver', "Hexweaver's Sigil", 'spellshard', 'wardcharm', 'HS', { ap: 15, mr: 20, curse: 0.25 },
    '+15% ability power, +20 resist', 'Abilities curse their victims: they take +25% damage for 5s.'),
  full('cinderheart', 'Cinderheart', 'spellshard', 'heartroot', 'Ch', { ap: 15, hp: 150, burn: 0.02 },
    '+15% ability power, +150 health', 'Damage dealt sets enemies alight for 2% of their max health per second for 4s.'),
  full('starfall', 'Starfall Orb', 'spellshard', 'moonvial', 'SO', { ap: 15, startMana: 15, spellCrit: 1, crit: 0.25 },
    '+15% ability power, +15 starting mana', '+25% crit chance, and abilities can crit.'),
  full('thornmail', 'Thornmail Hauberk', 'rivet', 'rivet', 'TH', { armor: 50, thorns: 0.3 },
    '+50 armor', 'Reflects 30% of the raw damage of attacks taken back at the attacker as magic damage.'),
  full('bulwark', 'Bulwark of the Vigil', 'rivet', 'wardcharm', 'BV', { armor: 30, mr: 30, block: 15 },
    '+30 armor, +30 resist', 'Takes 15 less damage from every hit.'),
  full('mantle', "Mountain's Mantle", 'rivet', 'heartroot', 'MM', { armor: 25, hp: 250, shieldPct: 0.2 },
    '+25 armor, +250 health', 'Starts battle with a shield worth 20% of max health.'),
  full('horn', "Sentinel's Horn", 'rivet', 'moonvial', 'SH', { armor: 20, startMana: 15, auraResist: 20 },
    '+20 armor, +15 starting mana', 'At battle start, the wearer and adjacent allies gain +20 armor and resist.'),
  full('nineward', 'Veil of Nine Wards', 'wardcharm', 'wardcharm', 'VW', { mr: 50, spellBlock: 2 },
    '+50 resist', 'Ignores the first 2 enemy ability hits on the wearer each battle.'),
  full('trollblood', 'Trollblood Phial', 'wardcharm', 'heartroot', 'TP', { mr: 20, hp: 150, regenPct: 2.5 },
    '+20 resist, +150 health', 'Regenerates 2.5% of max health per second.'),
  full('censer', 'Censer of Calm', 'wardcharm', 'moonvial', 'CC', { mr: 20, startMana: 15, healAmp: 0.4 },
    '+20 resist, +15 starting mana', "The wearer's heals and shields are 40% stronger."),
  full('girdle', "Titan's Girdle", 'heartroot', 'heartroot', 'TG', { hp: 500 },
    '+500 health', 'Simply enormous.'),
  full('phoenix', 'Phoenix Feather', 'heartroot', 'moonvial', 'PF', { hp: 150, startMana: 15, revivePct: 0.25 },
    '+150 health, +15 starting mana', 'Once per battle, rises from death with 25% health.'),
  full('chalice', 'Wellspring Chalice', 'moonvial', 'moonvial', 'WC', { startMana: 30, manaRegen: 4 },
    '+30 starting mana', 'Generates 4 mana per second.'),
];

export const ITEM_LIST: ItemDef[] = [...COMPONENTS, ...FULL_ITEMS];
export const ITEMS: Record<string, ItemDef> = Object.fromEntries(ITEM_LIST.map(i => [i.id, i]));

const key = (a: string, b: string) => a < b ? `${a}+${b}` : `${b}+${a}`;
const RECIPES: Record<string, string> = Object.fromEntries(FULL_ITEMS.map(i => [key(i.recipe![0], i.recipe![1]), i.id]));

/** The full item two components make, or null if either is not a component. */
export function combineItems(a: string, b: string): string | null {
  return RECIPES[key(a, b)] ?? null;
}

export function itemMods(items: string[]): StatMods {
  const mods: StatMods = {};
  for (const id of items) {
    const m = ITEMS[id].mods;
    for (const k of Object.keys(m) as (keyof StatMods)[]) mods[k] = (mods[k] ?? 0) + (m[k] ?? 0);
  }
  return mods;
}

/**
 * Give `item` to a hero already holding `held`. Two components fuse into a full item.
 * Returns the new item list, or null if there is no room.
 */
export function addItem(held: string[], item: string): string[] | null {
  if (ITEMS[item].kind === 'component') {
    const i = held.findIndex(h => ITEMS[h].kind === 'component');
    if (i >= 0) { const out = [...held]; out[i] = combineItems(held[i], item)!; return out; }
  }
  return held.length < MAX_ITEMS ? [...held, item] : null;
}
