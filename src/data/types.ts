/** Stat modifiers granted by traits. All fields are additive across sources. */
export interface StatMods {
  hp?: number;        // flat max HP
  adPct?: number;     // +% attack damage (0.2 = +20%)
  asPct?: number;     // +% attack speed
  armor?: number;
  mr?: number;
  ap?: number;        // ability power, in percent points (20 = +20% ability effect)
  startMana?: number;
  dodge?: number;     // 0..1 chance to dodge basic attacks
  lifesteal?: number; // 0..1 of damage dealt returned as healing
  crit?: number;      // 0..1 crit chance (crits deal 150%)
  regenPct?: number;  // % of max HP healed per second
  shieldPct?: number; // shield at combat start, as a fraction of max HP
  leap?: number;      // >0: jump to the enemy back line at combat start
  // ---- step 2 additions (bonds and items) ----
  manaRegen?: number;    // mana per second
  revivePct?: number;    // 0..1: rise once per battle with this fraction of max HP
  rampAs?: number;       // +% attack speed per basic attack, up to 10 stacks
  ragePct?: number;      // +attack damage at zero health, scaled by missing health (0.5 = up to +50%)
  block?: number;        // flat damage removed from every hit taken
  curse?: number;        // abilities make their victims take this much more damage for 5s (0.2 = +20%)
  thorns?: number;       // fraction of an attacker's raw attack damage reflected as magic damage
  burn?: number;         // damage dealt sets the victim alight: this fraction of its max HP per second for 4s
  splash?: number;       // fraction of attack damage dealt to enemies adjacent to the target
  manaOnAttack?: number; // extra mana per basic attack
  shred?: number;        // armor removed from the target per basic attack (up to 42)
  critDmg?: number;      // added to the 150% crit multiplier (0.3 = 180%)
  healOnKill?: number;   // fraction of max HP healed on a kill
  spellCrit?: number;    // >0: abilities can crit
  stunResist?: number;   // 0..1: stuns on this unit are shortened by this fraction
  healAmp?: number;      // heals and shields this unit casts are this much stronger
  storm?: number;        // every 3rd attack arcs this much magic damage to 3 enemies
  giant?: number;        // +% damage against targets with more max HP than the attacker
  lowHpShield?: number;  // once per battle below 40% HP: shield for this fraction of max HP
  castShield?: number;   // shield gained on every cast
  auraResist?: number;   // at battle start, self and adjacent allies gain this much armor and resist
  spellBlock?: number;   // number of enemy ability hits ignored
  range?: number;        // extra attack range in hexes
}

export interface TraitTier {
  count: number;
  scope: 'members' | 'team';
  mods: StatMods;
  text: string;
}

export interface TraitDef {
  id: string;
  name: string;
  kind: 'race' | 'class';
  /** Short label for the placeholder token (classes only). */
  abbr?: string;
  color: number;
  description: string;
  tiers: TraitTier[];
}

export type TargetRule =
  | 'current' | 'farthest' | 'lowestHpEnemy' | 'highestHpEnemy' | 'randomEnemies' | 'allEnemies'
  | 'aroundTarget' | 'aroundSelf'
  | 'self' | 'lowestHpAlly' | 'alliesAround' | 'allAllies';

export type DamageType = 'physical' | 'magic';

/** Values in [1-star, 2-star, 3-star] order. */
export type Scaling = [number, number, number];

export type AbilityEffect =
  | { type: 'damage'; target: TargetRule; amount: Scaling; dmgType?: DamageType; stun?: number; radius?: number; count?: number }
  | { type: 'heal'; target: TargetRule; amount: Scaling }
  | { type: 'shield'; target: TargetRule; amount: Scaling }
  /** Damage over time: `amount` is the total dealt across `duration` seconds. */
  | { type: 'dot'; target: TargetRule; amount: Scaling; duration: number; radius?: number; count?: number }
  | { type: 'buff'; target: TargetRule; stat: 'as' | 'ad'; pct: Scaling; duration: number };

export interface AbilityDef {
  name: string;
  desc: string;
  /** If true the unit casts as soon as mana is full, even with no enemy in attack range. */
  castAnywhere?: boolean;
  effects: AbilityEffect[];
}

export interface UnitDef {
  id: string;
  name: string;
  cost: 1 | 2 | 3 | 4 | 5;
  race: string;
  class: string;
  /** Optional third bond, mostly on costly heroes. */
  extra?: string;
  hp: number;
  ad: number;
  as: number;    // attacks per second
  armor: number;
  mr: number;
  range: number; // in hexes
  maxMana: number;
  startMana: number;
  ability: AbilityDef;
  /** Set on monsters from the Wilds: they have no bonds and never appear in the tavern. */
  monster?: { color: number; abbr: string };
}

export interface ItemDef {
  id: string;
  name: string;
  /** Components combine in pairs into full items. */
  kind: 'component' | 'full';
  recipe?: [string, string];
  mods: StatMods;
  /** Stat line shown in tooltips. */
  stats: string;
  /** Passive effect text (full items). */
  text?: string;
  color: number;
  abbr: string;
}
