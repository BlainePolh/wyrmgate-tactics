import type { StatMods, TraitDef } from './types';
import { UNITS, unitTraits } from './units';
import { itemMods } from './items';

const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Every hero has one race bond and one class bond; some have a third. Add new bonds here. */
export const TRAIT_LIST: TraitDef[] = [
  // ---- Races ----
  { id: 'human', name: 'Human', kind: 'race', color: 0xd8b08c,
    description: 'Adaptable and quick to rally. Your whole warband starts battle with bonus mana.',
    tiers: [8, 18, 30].map((v, i) => ({ count: 2 + i * 2, scope: 'team' as const, mods: { startMana: v }, text: `All allies start with +${v} mana` })) },
  { id: 'elf', name: 'Elf', kind: 'race', color: 0x7fc98a,
    description: 'Fleet-footed. Elves have a chance to dodge basic attacks.',
    tiers: [0.15, 0.3, 0.45].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { dodge: v }, text: `Elves dodge ${pct(v)} of attacks` })) },
  { id: 'dwarf', name: 'Dwarf', kind: 'race', color: 0xc47a3a,
    description: 'Stone-stubborn. Dwarves gain armor and magic resistance.',
    tiers: [[20, 15], [45, 30], [80, 55]].map(([a, m], i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { armor: a, mr: m }, text: `Dwarves gain +${a} armor, +${m} resist` })) },
  { id: 'orc', name: 'Orc', kind: 'race', color: 0x7da03a,
    description: 'Relentless endurance. Orcs gain bonus health.',
    tiers: [180, 400, 700].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { hp: v }, text: `Orcs gain +${v} health` })) },
  { id: 'tiefling', name: 'Tiefling', kind: 'race', color: 0xc2407a,
    description: 'Infernal blood. Tieflings heal for part of all damage they deal.',
    tiers: [0.18, 0.36].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { lifesteal: v }, text: `Tieflings heal for ${pct(v)} of damage dealt` })) },
  { id: 'dragonborn', name: 'Dragonborn', kind: 'race', color: 0xe0b030,
    description: 'Draconic might. Dragonborn hit harder with attacks and abilities.',
    tiers: [0.2, 0.4, 0.7].map((v, i) => ({ count: 2 + i, scope: 'members' as const, mods: { adPct: v, ap: v * 100 }, text: `Dragonborn gain +${pct(v)} attack and ability power` })) },
  { id: 'gnome', name: 'Gnome', kind: 'race', color: 0x5fc9c0,
    description: 'Restless tinkerers. Gnomes steadily generate mana on their own.',
    tiers: [4, 9].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { manaRegen: v }, text: `Gnomes gain ${v} mana per second` })) },
  { id: 'undead', name: 'Undead', kind: 'race', color: 0x9fb0a8,
    description: 'Death is an inconvenience. Each undead rises once per battle after falling.',
    tiers: [0.2, 0.45, 0.75].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { revivePct: v }, text: `Undead rise once with ${pct(v)} health` })) },
  { id: 'beast', name: 'Beast', kind: 'race', color: 0xa8774f,
    description: 'Blood in the air. Beasts attack faster with every strike, stacking up to 10 times.',
    tiers: [4, 8, 13].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { rampAs: v }, text: `Beasts gain +${v}% attack speed per attack` })) },
  // ---- Classes ----
  { id: 'fighter', name: 'Fighter', kind: 'class', color: 0xd96a4a, abbr: 'FTR',
    description: 'Drilled weapon masters. Fighters attack faster.',
    tiers: [0.2, 0.45, 0.8].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { asPct: v }, text: `Fighters gain +${pct(v)} attack speed` })) },
  { id: 'ranger', name: 'Ranger', kind: 'class', color: 0x5fae6a, abbr: 'RNG',
    description: 'Deadly marksmen. Rangers gain attack damage.',
    tiers: [0.2, 0.45, 0.8].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { adPct: v }, text: `Rangers gain +${pct(v)} attack damage` })) },
  { id: 'wizard', name: 'Wizard', kind: 'class', color: 0x6a8fe0, abbr: 'WIZ',
    description: 'Scholars of the arcane. Your whole warband gains ability power.',
    tiers: [15, 35, 65].map((v, i) => ({ count: 2 + i * 2, scope: 'team' as const, mods: { ap: v }, text: `All allies gain +${v}% ability power` })) },
  { id: 'cleric', name: 'Cleric', kind: 'class', color: 0xf0e2a0, abbr: 'CLR',
    description: 'Keepers of the faith. Your whole warband regenerates health.',
    tiers: [1, 2, 4].map((v, i) => ({ count: 2 + i * 2, scope: 'team' as const, mods: { regenPct: v }, text: `All allies regenerate ${v}% health per second` })) },
  { id: 'rogue', name: 'Rogue', kind: 'class', color: 0x9a7fd0, abbr: 'ROG',
    description: 'Rogues leap to the enemy back line when battle begins, and strike critically.',
    tiers: [[0.2, 0], [0.4, 0.2], [0.6, 0.5]].map(([c, d], i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { leap: 1, crit: c, critDmg: d },
      text: `Rogues leap behind the enemy, +${pct(c)} crit chance${d ? `, +${pct(d)} crit damage` : ''}` })) },
  { id: 'paladin', name: 'Paladin', kind: 'class', color: 0xf5f0e0, abbr: 'PAL',
    description: 'Oathsworn protectors. Paladins begin battle with a holy shield.',
    tiers: [0.2, 0.4, 0.65].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { shieldPct: v }, text: `Paladins start with a shield worth ${pct(v)} of max health` })) },
  { id: 'barbarian', name: 'Barbarian', kind: 'class', color: 0xc2452d, abbr: 'BRB',
    description: 'Pain is fuel. Barbarians gain attack damage as their health drops.',
    tiers: [0.5, 1, 1.7].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { ragePct: v }, text: `Barbarians gain up to +${pct(v)} attack damage as they lose health` })) },
  { id: 'druid', name: 'Druid', kind: 'class', color: 0x4f9a52, abbr: 'DRD',
    description: 'Bark and bramble. Your whole warband shrugs off part of every hit.',
    tiers: [6, 15].map((v, i) => ({ count: 2 + i * 2, scope: 'team' as const, mods: { block: v }, text: `All allies take ${v} less damage from every hit` })) },
  { id: 'bard', name: 'Bard', kind: 'class', color: 0xe08fc0, abbr: 'BRD',
    description: 'A good tune quickens the blood. Your whole warband attacks faster.',
    tiers: [0.05, 0.12, 0.22].map((v, i) => ({ count: 1 + i, scope: 'team' as const, mods: { asPct: v }, text: `All allies gain +${pct(v)} attack speed` })) },
  { id: 'warlock', name: 'Warlock', kind: 'class', color: 0x7a4fb0, abbr: 'WLK',
    description: 'Pact-bound cursers. Enemies struck by a Warlock ability take more damage from everything for 5s.',
    tiers: [0.15, 0.35].map((v, i) => ({ count: 2 + i * 2, scope: 'members' as const, mods: { curse: v }, text: `Warlock abilities curse: victims take +${pct(v)} damage` })) },
];

export const TRAITS: Record<string, TraitDef> = Object.fromEntries(TRAIT_LIST.map(t => [t.id, t]));

/** Count bonds across a set of fielded heroes. Duplicate copies of a hero count once. */
export function countTraits(defIds: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of new Set(defIds)) {
    for (const t of unitTraits(UNITS[id])) counts[t] = (counts[t] ?? 0) + 1;
  }
  return counts;
}

/** Index of the highest tier reached, or -1 if the bond is inactive. */
export function activeTierIndex(trait: TraitDef, count: number): number {
  let idx = -1;
  trait.tiers.forEach((t, i) => { if (count >= t.count) idx = i; });
  return idx;
}

export function addMods(into: StatMods, from: StatMods): void {
  for (const k of Object.keys(from) as (keyof StatMods)[]) {
    into[k] = (into[k] ?? 0) + (from[k] ?? 0);
  }
}

/** Total bond and item modifiers for one hero, given the bond counts of its team. */
export function modsForUnit(defId: string, counts: Record<string, number>, items: string[] = []): StatMods {
  const mine = unitTraits(UNITS[defId]);
  const mods: StatMods = {};
  for (const [traitId, count] of Object.entries(counts)) {
    const trait = TRAITS[traitId];
    const idx = activeTierIndex(trait, count);
    if (idx < 0) continue;
    const tier = trait.tiers[idx];
    if (tier.scope === 'team' || mine.includes(traitId)) addMods(mods, tier.mods);
  }
  addMods(mods, itemMods(items));
  return mods;
}
