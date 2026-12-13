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
  color: number;
  description: string;
  tiers: TraitTier[];
}

export type TargetRule =
  | 'current' | 'farthest' | 'lowestHpEnemy' | 'randomEnemies' | 'allEnemies'
  | 'aroundTarget' | 'aroundSelf'
  | 'self' | 'lowestHpAlly' | 'allAllies';

export type DamageType = 'physical' | 'magic';

/** Values in [1-star, 2-star, 3-star] order. */
export type Scaling = [number, number, number];

export type AbilityEffect =
  | { type: 'damage'; target: TargetRule; amount: Scaling; dmgType?: DamageType; stun?: number; radius?: number; count?: number }
  | { type: 'heal'; target: TargetRule; amount: Scaling }
  | { type: 'shield'; target: TargetRule; amount: Scaling }
  | { type: 'buff'; target: TargetRule; stat: 'as'; pct: Scaling; duration: number };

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
  hp: number;
  ad: number;
  as: number;    // attacks per second
  armor: number;
  mr: number;
  range: number; // in hexes
  maxMana: number;
  startMana: number;
  ability: AbilityDef;
}
