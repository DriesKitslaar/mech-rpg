export type DamageType = 'kinetic' | 'energy' | 'explosive';
export type FrameSlot = 'head' | 'core' | 'arms' | 'legs';
/** How a pair of legs moves. Each type but the plain biped changes a rule; see `LEG_TYPES` in build.ts. */
export type LegType = 'biped' | 'reverse' | 'quad' | 'tank' | 'hover';
export type WeaponSlot = 'rightHand' | 'leftHand' | 'shoulder';
/** Fraction of damage ignored per damage type, 0..0.6. */
export type Resist = Record<DamageType, number>;

/** Who sells a part. Enemy-only parts have no vendor and cannot be bought. */
export type Vendor = 'undertow' | 'lumen' | 'hadron' | 'freelance';

export interface FramePart {
  id: string;
  name: string;
  kind: FrameSlot;
  /** Armour points. */
  ap: number;
  resist: Resist;
  weight: number;
  /** Energy taken from the generator's output every turn. */
  drain: number;
  price: number;
  /** Hit-chance bonus: head for all weapons, arms for hand weapons. */
  aim?: number;
  /** Legs only: the weight the build may total. */
  capacity?: number;
  /** Legs only. */
  mobility?: number;
  /** Legs only; a plain biped when absent. */
  legType?: LegType;
  /**
   * A core only: the field it raises. A barrier of this much stands when a battle opens and takes the first of
   * whatever lands. While any of it stands at the unit's own turn it is whole again; a field that was broken
   * stays down for a round, and is whole the turn after that.
   */
  field?: number;
  /**
   * A core only: the heat its machine may carry before it overheats, where that is not the usual hundred. Whatever
   * asks where a machine's limit is asks the machine: a shot that would overheat it, a redline's heat, the bar.
   */
  heatLimit?: number;
  /**
   * A core only: the share of a turn's energy, in a hundred, that its machine can keep. What is left when the
   * machine's turn ends is kept, as far as that goes, and is there on top of its next turn's energy.
   */
  buffer?: number;
  /**
   * Arms only: the first blade to strike in a turn does not give up the boost that carried the mech in. A second
   * blade after it does, as any blade does from other arms.
   */
  poise?: true;
  /**
   * A core only: its machine opens every battle with the Overdrive's meter full, where its pilot has an Overdrive.
   */
  ready?: true;
  /**
   * Built to order for one pilot: its yard sells it to whoever has earned it, and it is never come by any other
   * way. The Gauntlet, which offers what the market sells, does not offer it.
   */
  bespoke?: true;
  vendor?: Vendor;
}

/** Thrusters: how well and how cheaply a mech dodges. */
export interface Booster {
  id: string;
  name: string;
  kind: 'booster';
  /** Evasion gained while boosted. */
  thrust: number;
  /** Share of a turn's energy a boost costs, 0..1. */
  cost: number;
  /** Heat a boost adds to its own machine: of a booster that is paid for in heat. A boost that takes it past its limit overheats it. */
  burn?: number;
  weight: number;
  drain: number;
  price: number;
  /** Built to order: see `FramePart.bespoke`. */
  bespoke?: true;
  /** One of the Proof House's prototypes: a machine may carry one of them, whichever it is. */
  prototype?: true;
  vendor?: Vendor;
}

/** Fire control: hit chance per kind of weapon, and help with aiming at limbs. */
export interface Fcs {
  id: string;
  name: string;
  kind: 'fcs';
  aim: Record<DamageType, number>;
  /** Share of the penalty for aiming at a part other than the core that is removed, 0..1. */
  focus: number;
  weight: number;
  drain: number;
  price: number;
  vendor?: Vendor;
}

export type ModuleEffect = 'coolant' | 'barrier' | 'overclock' | 'painter' | 'nanites' | 'shock' | 'chaff' | 'limiter';

/** One piece of equipment with a button: used a few times a battle, at no energy cost. */
export interface Module {
  id: string;
  name: string;
  kind: 'module';
  effect: ModuleEffect;
  power: number;
  /** Activations per battle. */
  uses: number;
  weight: number;
  drain: number;
  price: number;
  vendor?: Vendor;
}

/** Carried in the left hand instead of a weapon: makes guarding stronger. */
export interface Shield {
  id: string;
  name: string;
  kind: 'shield';
  /** Share of the damage that still gets through while guarding. */
  guard: number;
  /**
   * The share of a hit's push that goes back at whoever fired it, while the machine that carries the shield
   * guards: the whole push of the hit, not the half a guard lets through. It takes no armour off anybody.
   */
  rebound?: number;
  weight: number;
  price: number;
  /** Built to order: see `FramePart.bespoke`. */
  bespoke?: true;
  /** One of the Proof House's prototypes: a machine may carry one of them, whichever it is. */
  prototype?: true;
  vendor?: Vendor;
}

export interface Generator {
  id: string;
  name: string;
  kind: 'generator';
  output: number;
  /** Heat removed at the end of every turn. */
  cooling: number;
  /**
   * A generator that gives more the longer it runs: `step` more at the end of every turn its machine takes, from
   * then on, until it gives `most` more than it is sold at. Every battle begins from cold.
   */
  ramp?: { step: number; most: number };
  weight: number;
  price: number;
  /** Built to order: see `FramePart.bespoke`. */
  bespoke?: true;
  /** One of the Proof House's prototypes: a machine may carry one of them, whichever it is. */
  prototype?: true;
  vendor?: Vendor;
}

export interface Weapon {
  id: string;
  name: string;
  kind: 'weapon';
  mount: 'hand' | 'shoulder';
  damageType: DamageType;
  damage: number;
  accuracy: number;
  /** Energy per shot. */
  energy: number;
  /** Heat per shot. */
  heat: number;
  /** Shots per mission; null means unlimited. */
  ammo: number | null;
  costPerShot: number;
  weight: number;
  price: number;
  vendor?: Vendor;
  /**
   * The kind of weapon it is. `pierce` halves the target's resistance; `thermal` adds `traitPower` heat on a hit;
   * `drain` takes `traitPower` from the target's next turn of energy on a hit; `twin` fires two shots and
   * `burst` fires `traitPower` shots; `salvo` fires one shot at every enemy.
   *
   * Five kinds ask something of the machine that carries them. `redline` does `traitPower` in a thousand more
   * for every point of heat its own machine carries as it fires, up to the limit. `surge` asks `energy` at the
   * least and takes all there is: its damage and its push are what it is listed at for every hundred it took.
   * `punish` does `traitPower` in a hundred more to a staggered machine, on top of what every weapon does to
   * one. A hit of a `fork` goes on to the next enemy along the line, at its core, for `traitPower` in a hundred
   * of the damage and the push, and is not rolled for. `spool` fires two shots, and one more for every turn in a
   * row it has been fired, up to `traitPower` more.
   *
   * A `salvo` with a `traitPower` above one fires that many shots whatever stands against it: one at every enemy
   * but the target, and all the rest at the target. An `adapt` weapon is cut by the least of the three
   * resistances the part it hits has; for everything else it is of the kind it is listed as.
   */
  trait?: 'pierce' | 'thermal' | 'drain' | 'twin' | 'burst' | 'salvo' | 'redline' | 'surge' | 'punish' | 'fork' | 'spool' | 'adapt';
  traitPower?: number;
  /** How hard a hit pushes the target off balance; derived from damage and type when absent. */
  impact?: number;
  /** Must be charged in one turn before it can be fired in a later one. */
  charge?: boolean;
  /** A blade or a ram: usable only in a turn in which the mech has boosted. */
  melee?: boolean;
  /** A blade only: it strikes from where its machine stands. It asks for no boost, and striking with it gives none up. */
  reach?: true;
  /** A weapon that charges only: it may be charged again in the turn it has been fired, where any other waits for the next. */
  rapid?: true;
  /** Built to order: see `FramePart.bespoke`. */
  bespoke?: true;
  /** One of the Proof House's prototypes: a machine may carry one of them, whichever it is. */
  prototype?: true;
}

export type Part = FramePart | Generator | Weapon | Booster | Fcs | Module | Shield;
export type Catalog = Record<string, Part>;

/** Part ids per slot. Player builds need every frame slot; enemies may leave head, arms or legs out. */
export interface Build {
  core: string;
  generator: string;
  head?: string;
  arms?: string;
  legs?: string;
  /** Players must fit a booster and an FCS; enemies without them use the stock values. */
  booster?: string;
  fcs?: string;
  module?: string;
  rightHand?: string;
  /** A hand weapon or a shield. */
  leftHand?: string;
  shoulder?: string;
}

export interface BuildStats {
  weight: number;
  capacity: number;
  /** weight / capacity. */
  load: number;
  mobility: number;
  /** Energy available each turn. */
  turnEnergy: number;
  /** How much impact the mech takes before it staggers. */
  stability: number;
}

export type BuildError = 'missingSlot' | 'overweight' | 'insufficientEnergy' | 'wrongMount' | 'unknownPart' | 'noWeapon' | 'prototypes';
export type AiProfile = 'gunner' | 'skirmisher' | 'bruiser' | 'sprayer';

/** What a battle asks of the player. A `target` is a position in the battle's list of enemies. */
export type Objective =
  /** Destroy every enemy. */
  | { type: 'destroy' }
  /** Still be standing when the given number of rounds is over. */
  | { type: 'survive'; rounds: number }
  /**
   * Destroy every enemy before they wear the named asset down: it loses 1 for each living enemy at every new round.
   * `sprite` is the picture of it that stands on the field, where it has one.
   */
  | { type: 'protect'; name: string; hp: number; sprite?: string }
  /** Destroy one enemy; the rest give up. */
  | { type: 'leader'; target: number }
  /** Destroy one enemy's legs and arms and leave its core standing. */
  | { type: 'disable'; target: number }
  /** Bring one enemy's core down to a share of its armour. */
  | { type: 'driveOff'; target: number; share: number };

/** Things an enemy does beyond shooting. */
export interface Abilities {
  /** Share of the damage the other enemies still take while this one lives. */
  aegis?: number;
  /** Hit chance the player loses while this one lives. */
  jam?: number;
  /** Share of a part's armour it restores on an ally, as its turn. */
  mend?: number;
  /** Blows up on the player at the start of its `fuse`th turn, for `damage`. */
  bomb?: { fuse: number; damage: number };
  /** Launches a `unit` every `every` of its turns while fewer than three enemies stand. */
  carrier?: { unit: EnemyDef; every: number };
  /** Raises a field of this much, whatever the core it flies is sold with: a house machine tuned past what its yard sells. See `FramePart.field`. */
  field?: number;
  /**
   * Fires only in rounds that divide by this. In every other round it holds: it braces if it can, fires nothing and
   * ends its turn, and what it is about to do reads as holding. A pilot's habit, not a machine's: with a core that
   * keeps what is not spent, the round it fires in has more than a turn's energy behind it.
   */
  hold?: number;
}

/** A change a boss goes through when its core has taken enough. */
export interface BossPhase {
  /** Begins when the core is at or below this share of its armour. */
  at: number;
  ai?: AiProfile;
  /** Multiplies the damage it deals from here on. */
  damage?: number;
  /** Added to its evasion, its aim and its energy per turn from here on. */
  evasion?: number;
  aim?: number;
  energy?: number;
  /** Weapons and a module that replace what it carried. */
  refit?: Partial<Pick<Build, WeaponSlot | 'module'>>;
  /** What it says when the phase begins. */
  line?: string;
}

export interface EnemyDef {
  id: string;
  name: string;
  build: Build;
  ai: AiProfile;
  /** The single image used when the enemy is one of several. */
  sprite: string;
  /** A mech that, when it fights alone, is drawn full size from the sprites of its parts. */
  composed?: boolean;
  /** Paint scheme the enemy is drawn in; its own colours when absent. */
  paint?: string;
  abilities?: Abilities;
  /** In the order they begin: each `at` lower than the one before. */
  phases?: BossPhase[];
  /** What its parts are called on screen: a machine has a hull and tracks, not a core and legs. */
  partNames?: Partial<Record<FrameSlot, string>>;
  /** Sprite id of the face shown when it talks. */
  portrait?: string;
  /**
   * True of a machine that commands the ones beside it without being a boss or having a name: a
   * fight it is in is fought as a fight against a boss is (see `BattleState.open`).
   */
  leader?: true;
  /** Bench work it comes with, by part id: the copy of the pilot's mech that a mirror match fields is tuned as the pilot's is. */
  tune?: Record<string, number>;
  /**
   * Armour it has beyond what its parts give it, as a share of them: 1 is twice the armour. A frame plated to
   * last a duel takes longer to bring down and hits no harder for it, which a contract's scale would make it do.
   */
  plating?: number;
  /**
   * Weapons it is hardened against, by their ids: each of them does half to it (see `HARDENED`). A machine that
   * comes back for a pilot is hardened against what that pilot hit it hardest with; see grudge.ts.
   */
  hardened?: string[];
  /**
   * How much its hardening takes before it is gone, as a share of the armour its core stands in: what those
   * weapons do to the machine comes off it, point for point. Absent of a hardening that does not wear.
   */
  hardening?: number;
}

export const FRAME_SLOTS: FrameSlot[] = ['core', 'legs', 'arms', 'head'];
export const WEAPON_SLOTS: WeaponSlot[] = ['rightHand', 'leftHand', 'shoulder'];
