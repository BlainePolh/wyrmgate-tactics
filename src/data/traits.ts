import type { StatMods, TraitDef } from './types';
import { UNITS } from './units';

/** Every unit has exactly one race trait and one class trait. Add new traits here. */
export const TRAIT_LIST: TraitDef[] = [
  // ---- Races ----
  { id: 'human', name: 'Human', kind: 'race', color: 0xd8b08c,
    description: 'Adaptable and quick to rally. Your whole warband starts battle with bonus mana.',
    tiers: [
      { count: 2, scope: 'team', mods: { startMana: 10 }, text: 'All allies start with +10 mana' },
      { count: 3, scope: 'team', mods: { startMana: 25 }, text: 'All allies start with +25 mana' },
    ] },
  { id: 'elf', name: 'Elf', kind: 'race', color: 0x7fc98a,
    description: 'Fleet-footed. Elves have a chance to dodge basic attacks.',
    tiers: [
      { count: 2, scope: 'members', mods: { dodge: 0.2 }, text: 'Elves dodge 20% of attacks' },
      { count: 3, scope: 'members', mods: { dodge: 0.35 }, text: 'Elves dodge 35% of attacks' },
    ] },
  { id: 'dwarf', name: 'Dwarf', kind: 'race', color: 0xc47a3a,
    description: 'Stone-stubborn. Dwarves gain armor and magic resistance.',
    tiers: [
      { count: 2, scope: 'members', mods: { armor: 25, mr: 15 }, text: 'Dwarves gain +25 armor, +15 resist' },
      { count: 3, scope: 'members', mods: { armor: 55, mr: 35 }, text: 'Dwarves gain +55 armor, +35 resist' },
    ] },
  { id: 'orc', name: 'Orc', kind: 'race', color: 0x7da03a,
    description: 'Relentless endurance. Orcs gain bonus health.',
    tiers: [
      { count: 2, scope: 'members', mods: { hp: 220 }, text: 'Orcs gain +220 health' },
      { count: 3, scope: 'members', mods: { hp: 500 }, text: 'Orcs gain +500 health' },
    ] },
  { id: 'tiefling', name: 'Tiefling', kind: 'race', color: 0xc2407a,
    description: 'Infernal blood. Tieflings heal for part of all damage they deal.',
    tiers: [
      { count: 2, scope: 'members', mods: { lifesteal: 0.18 }, text: 'Tieflings heal for 18% of damage dealt' },
      { count: 3, scope: 'members', mods: { lifesteal: 0.35 }, text: 'Tieflings heal for 35% of damage dealt' },
    ] },
  { id: 'dragonborn', name: 'Dragonborn', kind: 'race', color: 0xe0b030,
    description: 'Draconic might. Dragonborn hit harder with attacks and abilities.',
    tiers: [
      { count: 2, scope: 'members', mods: { adPct: 0.25, ap: 25 }, text: 'Dragonborn gain +25% attack and ability power' },
      { count: 3, scope: 'members', mods: { adPct: 0.6, ap: 60 }, text: 'Dragonborn gain +60% attack and ability power' },
    ] },
  // ---- Classes ----
  { id: 'fighter', name: 'Fighter', kind: 'class', color: 0xd96a4a,
    description: 'Drilled weapon masters. Fighters attack faster.',
    tiers: [
      { count: 2, scope: 'members', mods: { asPct: 0.25 }, text: 'Fighters gain +25% attack speed' },
      { count: 3, scope: 'members', mods: { asPct: 0.55 }, text: 'Fighters gain +55% attack speed' },
    ] },
  { id: 'ranger', name: 'Ranger', kind: 'class', color: 0x5fae6a,
    description: 'Deadly marksmen. Rangers gain attack damage.',
    tiers: [
      { count: 2, scope: 'members', mods: { adPct: 0.25 }, text: 'Rangers gain +25% attack damage' },
      { count: 3, scope: 'members', mods: { adPct: 0.55 }, text: 'Rangers gain +55% attack damage' },
    ] },
  { id: 'wizard', name: 'Wizard', kind: 'class', color: 0x6a8fe0,
    description: 'Scholars of the arcane. Your whole warband gains ability power.',
    tiers: [
      { count: 2, scope: 'team', mods: { ap: 20 }, text: 'All allies gain +20% ability power' },
      { count: 3, scope: 'team', mods: { ap: 45 }, text: 'All allies gain +45% ability power' },
    ] },
  { id: 'cleric', name: 'Cleric', kind: 'class', color: 0xf0e2a0,
    description: 'Keepers of the faith. Your whole warband regenerates health.',
    tiers: [
      { count: 2, scope: 'team', mods: { regenPct: 1.2 }, text: 'All allies regenerate 1.2% health per second' },
      { count: 3, scope: 'team', mods: { regenPct: 2.5 }, text: 'All allies regenerate 2.5% health per second' },
    ] },
  { id: 'rogue', name: 'Rogue', kind: 'class', color: 0x9a7fd0,
    description: 'Rogues leap to the enemy back line when battle begins, and strike critically.',
    tiers: [
      { count: 2, scope: 'members', mods: { leap: 1, crit: 0.25 }, text: 'Rogues leap behind the enemy, +25% crit chance' },
      { count: 3, scope: 'members', mods: { leap: 1, crit: 0.5 }, text: 'Rogues leap behind the enemy, +50% crit chance' },
    ] },
  { id: 'paladin', name: 'Paladin', kind: 'class', color: 0xf5f0e0,
    description: 'Oathsworn protectors. Paladins begin battle with a holy shield.',
    tiers: [
      { count: 2, scope: 'members', mods: { shieldPct: 0.25 }, text: 'Paladins start with a shield worth 25% of max health' },
      { count: 3, scope: 'members', mods: { shieldPct: 0.5 }, text: 'Paladins start with a shield worth 50% of max health' },
    ] },
];

export const TRAITS: Record<string, TraitDef> = Object.fromEntries(TRAIT_LIST.map(t => [t.id, t]));

/** Count traits across a set of fielded units. Duplicate copies of a hero count once. */
export function countTraits(defIds: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of new Set(defIds)) {
    const def = UNITS[id];
    counts[def.race] = (counts[def.race] ?? 0) + 1;
    counts[def.class] = (counts[def.class] ?? 0) + 1;
  }
  return counts;
}

/** Index of the highest tier reached, or -1 if the trait is inactive. */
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

/** Total trait modifiers for one unit, given the trait counts of its team. */
export function modsForUnit(defId: string, counts: Record<string, number>): StatMods {
  const def = UNITS[defId];
  const mods: StatMods = {};
  for (const [traitId, count] of Object.entries(counts)) {
    const trait = TRAITS[traitId];
    const idx = activeTierIndex(trait, count);
    if (idx < 0) continue;
    const tier = trait.tiers[idx];
    if (tier.scope === 'team' || def.race === traitId || def.class === traitId) addMods(mods, tier.mods);
  }
  return mods;
}
