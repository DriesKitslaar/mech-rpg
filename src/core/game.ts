import type { Archetype } from './archetype';
import { OVERDRIVES, type OverdriveId } from './battle';
import { closesIn } from './build';
import type { Run } from './gauntlet';
import type { Grudge } from './grudge';
import type { JobKind } from './jobs';
import { BOUT_ID, MAX_BOUTS, MAX_COUNT, MAX_IDS, PLAIN_ID } from './kept';
import { TOP_STAKE } from './stakes';
import { MIX_SHAPE } from './mix';
import { NO_STATS, STAT_KEYS, type Stats } from './stats';
import type { Build, Catalog, Part } from './types';
import { LICENCE_PRICES, MAX_TUNED, benchCap, type Tuning } from './tuning';

/** How well a contract was done, best first. */
export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';
export const RANKS: Rank[] = ['S', 'A', 'B', 'C', 'D'];

export const SAVE_VERSION = 8;
/** What a pilot is called until they say otherwise, and how long a callsign may be. */
export const DEFAULT_CALLSIGN = 'PILOT';
export const CALLSIGN_MAX = 8;
/** A callsign is one to eight capital letters and digits. */
export const isCallsign = (value: unknown): value is string => typeof value === 'string' && /^[A-Z0-9]{1,8}$/.test(value);
/** How long the name of a machine may be, and what one is: what a callsign is, and entered with the same letters. */
export const BUILD_NAME_MAX = CALLSIGN_MAX;
export const isBuildName = (value: unknown): value is string => isCallsign(value);
/** What a saved build has flown: contracts taken in it, how many of them were won, and machines destroyed in them. */
export interface ServiceRecord { flown: number; won: number; kills: number }
/**
 * The most a record says of contracts flown (and so of contracts won), and of machines destroyed: what it adds up
 * to stays there. A kept game is held to the same, so the game never writes a record it would then refuse to open;
 * and the garage's two lines are measured at these.
 */
export const FLOWN_MAX = 9_999;
export const KILLS_MAX = 99_999;
export const STARTING_CREDITS = 1200;

/** Everything about a player's progress that is kept between battles and saved. */
export interface GameState {
  version: number;
  credits: number;
  /** How many copies of each part the player owns, fitted ones included. */
  inventory: Record<string, number>;
  build: Build;
  battlesWon: number;
  /** Ids of the story contracts completed, in order. */
  completed: string[];
  /** Ids of the messages read. */
  read: string[];
  /** Whether the ending has been shown; it is shown once, on the first visit to the hub after the finale. */
  endingSeen: boolean;
  /** Pilot experience; the level follows from it. */
  xp: number;
  /** Ranks bought per perk id. */
  perks: Record<string, number>;
  /** Arena opponents beaten, in order. */
  arenaRank: number;
  /** How many times the campaign has been finished and started again. */
  cycle: number;
  settings: Settings;
  /** The paint scheme of the mech: `factory`, the id of a scheme, or the name of a mix of the pilot's own (see mix.ts). */
  paint: string;
  /** The pilot's three mixes, by the names they have as paints. A game that keeps none has them as they come. */
  mixes?: string[];
  /**
   * Saved builds, one per slot; an empty slot is null. A game kept when there were fewer places has a
   * shorter list (never fewer than `LOADOUT_SLOTS_MIN`): the places it does not name are empty, and it is
   * brought to full length when it is loaded and whenever a place is written. What the pilot calls the
   * builds is kept beside this list, in `loadoutNames`.
   */
  loadouts: (Build | null)[];
  /**
   * What the pilot calls the saved builds, place for place beside `loadouts`: a name, or null for a build with
   * none. Absent until a name is given. It is read through `savedNames`, which gives a name only where a build is
   * kept, and written only by the rules that write `loadouts`.
   */
  loadoutNames?: (string | null)[];
  /**
   * What the saved builds have flown, place for place beside `loadouts`: a record, or null for a build that has
   * flown nothing. Absent until a contract is booked in a saved build. It is read through `savedRecords`.
   */
  loadoutRecords?: (ServiceRecord | null)[];
  /**
   * The machine on the floor: the place among the saved builds whose build the build on the floor last was, part
   * for part. Every rule that puts a build on the floor or writes a place keeps it: a load, a save, a part
   * changed (`equip`), a whole build fitted (`fitBuild`), a place cleared. While some place holds the build on
   * the floor it is the place that build goes by (`machineAt`); once a part has been changed it is the place the
   * build was changed from (`changedFrom`); a build that came to the floor whole and that no place holds has none.
   */
  machine?: number;
  /** The best rank earned on each story contract, by contract id. Kept across cycles. */
  ranks: Record<string, Rank>;
  /** Ids of the scenes shown in this cycle. */
  scenes: string[];
  /** The Overdrive the pilot chose to fly with; see pilot.ts for what is flown when none was chosen. */
  overdrive?: OverdriveId;
  /** How many times the pilot has set off an Overdrive. */
  overdrives?: number;
  /** Ids of the arena cups won. */
  cups?: string[];
  /** The classes whose master has been beaten in the arena, in whatever machine, in the order they were. Kept through the cycles; see masters.ts. */
  masters?: string[];
  /** The classes whose crown the pilot holds: their master beaten in a machine of that class. Kept through the cycles. */
  crowns?: string[];
  /** True once the pilot has taken the eighth seat of the arena's masters. Kept through the cycles; see seat.ts. */
  seat?: true;
  /** The run of the Gauntlet under way, if there is one. */
  gauntlet?: Run | null;
  /** The most floors of the Gauntlet cleared in one run. */
  gauntletBest?: number;
  /** Elites beaten in the Gauntlet, over every run. */
  elites?: number;
  /** The most relics held at once in a run of the Gauntlet. */
  relicsHeld?: number;
  /** Contracts won as each kind of machine, in the pilot's own build. Kept through the cycles. Absent in a game from before the kinds had names. */
  wonAs?: Partial<Record<Archetype, number>>;
  /**
   * What the contracts won on raised terms count for each kind of machine: each its level, against the kind it was
   * flown in (see prototypes.ts). Kept through the cycles. Absent until one is won so.
   */
  proved?: Partial<Record<Archetype, number>>;
  /** Jobs won, by their kind (see jobs.ts). Kept through the cycles. Absent in a game from before the board had jobs. */
  jobs?: Partial<Record<JobKind, number>>;
  /** How often each bout of the arena was won again after it had been won, by the bout's id: a rematch pays less for each (see arena.ts). Kept through the cycles. */
  rematches?: Record<string, number>;
  /**
   * The bond of the contract in the air: set as a contract on raised terms is accepted and gone when it
   * is booked. A game kept with one was closed with the contract unbooked, and the bond is taken when it
   * is opened (see stakes.ts).
   */
  atStake?: number;
  /** Contracts won on raised terms, by the terms: Hazard, Severe, Ruinous. Kept through the cycles. Absent until one is. */
  raised?: number[];
  /**
   * What earlier tellings of the story left behind: the scenes shown in one and the messages read in
   * one. A later telling shows and sends them again as it goes, and does not present them as new: a
   * scene told before can be skipped, and a letter read before is not marked. Absent in a first telling.
   */
  told?: { scenes: string[]; read: string[] };
  /** The messages that have arrived in this telling, in the order they came: the inbox shows them so. Absent in a game from before that was written down. */
  mail?: string[];
  /** What the pilot decided when the story asked, by question, in this cycle. Absent in a game from before there were questions. */
  choices?: Record<string, string>;
  /** What the pilot is called. */
  callsign: string;
  /** What the pilot has done, counted. */
  stats: Stats;
  /** Ids of the medals earned, in the order they were earned. */
  medals: string[];
  /** Kinds of enemy the pilot has met in battle. */
  met: string[];
  /** Ids of the training drills passed. */
  drills: string[];
  /** Ids of the database's entries about the world that have opened. They stay open through later cycles. */
  codex: string[];
  /** The songs the pilot has heard: the database's jukebox plays them again. */
  heard?: string[];
  /** What the pilot has been told once and is not told again: ids of lessons (see `Lesson`). Kept across cycles. */
  lessons?: string[];
  /** Bench work: the step each part stands at, by part id (see tuning.ts). Kept across cycles. */
  tuning?: Tuning;
  /** The bench's licences bought: one to three, each a step further for every part (see tuning.ts). Kept across cycles. Absent until one is. */
  bench?: number;
  /** The account that is open: a pilot who is coming back for this one (see grudge.ts). Absent where there is none. Kept across cycles. */
  grudge?: Grudge;
  /** The callsigns of the accounts closed, in the order they were. Kept across cycles. Absent until one is. */
  accounts?: string[];
}

export const FACTORY_PAINT = 'factory';
/** How many builds a pilot can keep: one for each class of machine, though no place is tied to a class. */
export const LOADOUT_SLOTS = 7;
/** How many places the first games to keep builds had: the fewest a kept game may name. */
export const LOADOUT_SLOTS_MIN = 3;

/** How tough enemies are: `story` for the tale, `veteran` for a fight. */
export type Difficulty = 'story' | 'standard' | 'veteran';
export const DIFFICULTIES: Difficulty[] = ['story', 'standard', 'veteran'];
/** What each difficulty multiplies enemy armour and damage by. */
export const DIFFICULTY_SCALE: Record<Difficulty, number> = { story: 0.8, standard: 1, veteran: 1.2 };

/**
 * `rumble` came later than the rest: a game saved without it has it on. `swapAB` is only there when
 * it is on: the pad's A and B buttons then change places, for a handheld that reports them the other way
 * round. The swap is made where the buttons are read (`InputMapper.swapFace`), to those two buttons only.
 */
export interface Settings {
  sfx: boolean; music: boolean; fastBattles: boolean; difficulty: Difficulty; rumble?: boolean; swapAB?: boolean;
  /** The language of the game's text; English when absent. */
  language?: 'en' | 'nl';
  /** How fast written text writes itself out; the ordinary speed when absent. */
  textSpeed?: TextSpeed;
  /** A calm picture: no shaking field, no flash across it, nothing large that blinks. Off when absent. */
  calm?: boolean;
  /** How much soft light is drawn. Absent, the game decides: as much as the handheld keeps up with. */
  detail?: LightDetail;
}
/** All the soft light, less of it, or none. */
export type LightDetail = 'full' | 'lean' | 'bare';
export const LIGHT_DETAILS: LightDetail[] = ['full', 'lean', 'bare'];
export type TextSpeed = 'slow' | 'normal' | 'fast' | 'instant';
export const TEXT_SPEEDS: TextSpeed[] = ['slow', 'normal', 'fast', 'instant'];
/** How many times the ordinary speed each setting writes at. Instant is not a speed: everything is there at once. */
export const TEXT_FACTOR: Record<TextSpeed, number> = { slow: 0.6, normal: 1, fast: 2.5, instant: 1 };
/** No perk has more ranks than this; a save claiming more is not a real save. */
export const MAX_PERK_RANK = 3;
export const DEFAULT_SETTINGS: Settings = { sfx: true, music: true, fastBattles: false, difficulty: 'standard', rumble: true };

export type BuildSlot = keyof Build;
export const BUILD_SLOTS: BuildSlot[] = [
  'head', 'core', 'arms', 'legs', 'generator', 'booster', 'fcs', 'module', 'rightHand', 'leftHand', 'shoulder',
];
const REQUIRED: BuildSlot[] = ['head', 'core', 'arms', 'legs', 'generator', 'booster', 'fcs'];
/** Whether two builds are the same build: the same part in every slot, and nothing where the other has nothing. */
export const sameBuild = (a: Build, b: Build): boolean => BUILD_SLOTS.every((slot) => a[slot] === b[slot]);
/** Slots that may be left empty. */
export const OPTIONAL_SLOTS: BuildSlot[] = BUILD_SLOTS.filter((slot) => !REQUIRED.includes(slot));

/** Looks a part up by id. Names every object has, such as `constructor`, are not parts. */
export function partOf(catalog: Catalog, id: string): Part | undefined {
  return Object.hasOwn(catalog, id) ? catalog[id] : undefined;
}

/** Copies of a part the player owns. */
export function ownedCount(state: GameState, partId: string): number {
  return Object.hasOwn(state.inventory, partId) ? state.inventory[partId] : 0;
}

export type TradeRefusal = 'notForSale' | 'cannotAfford' | 'notOwned' | 'equipped' | 'lastWeapon';
export type EquipRefusal = 'notOwned' | 'wrongSlot' | 'noSpare' | 'required';

/** Whether a part may go in a slot: weapons by mount, shields in the left hand, everything else by kind. */
export function fits(part: Part, slot: BuildSlot): boolean {
  if (part.kind === 'weapon') return slot === 'shoulder' ? part.mount === 'shoulder' : (slot === 'rightHand' || slot === 'leftHand') && part.mount === 'hand';
  if (part.kind === 'shield') return slot === 'leftHand';
  return part.kind === slot;
}

/** A fresh game: the starter build's parts are owned, one copy each. */
export function newGame(catalog: Catalog, starter: Build, callsign: string = DEFAULT_CALLSIGN): GameState {
  if (!isCallsign(callsign)) throw new Error(`not a callsign: ${callsign}`);
  const inventory: Record<string, number> = {};
  for (const id of Object.values(starter)) {
    if (!partOf(catalog, id)) throw new Error(`starter part missing from catalogue: ${id}`);
    inventory[id] = (inventory[id] ?? 0) + 1;
  }
  return {
    version: SAVE_VERSION, credits: STARTING_CREDITS, inventory, build: { ...starter }, battlesWon: 0, completed: [], read: [], endingSeen: false, choices: {},
    xp: 0, perks: {}, arenaRank: 0, cycle: 0, settings: { ...DEFAULT_SETTINGS },
    paint: FACTORY_PAINT, loadouts: Array.from({ length: LOADOUT_SLOTS }, () => null), ranks: {}, scenes: [],
    callsign, stats: { ...NO_STATS }, medals: [], met: [], drills: [], codex: [],
  };
}

export function setPaint(state: GameState, paint: string): GameState {
  return { ...state, paint };
}

export type LoadoutRefusal = 'unknown' | 'empty' | 'missingPart';
const isSlot = (index: number): boolean => Number.isInteger(index) && index >= 0 && index < LOADOUT_SLOTS;
/** The places for saved builds, every one of them: the build kept in each, or null. A game may have been kept with fewer. */
export const savedBuilds = (state: Pick<GameState, 'loadouts'>): (Build | null)[] => Array.from({ length: LOADOUT_SLOTS }, (_, i) => state.loadouts[i] ?? null);
/**
 * What the saved builds are called, by their places: every place, and a name only where a build is kept. (A name
 * against an empty place, which only a game written by hand could hold, is none.)
 */
export const savedNames = (state: Pick<GameState, 'loadouts' | 'loadoutNames'>): (string | null)[] =>
  savedBuilds(state).map((build, i) => (build !== null ? state.loadoutNames?.[i] ?? null : null));
/** The records as they are kept, by their places: one only where a build is kept and has flown; null everywhere else. */
const keptRecords = (state: Pick<GameState, 'loadouts' | 'loadoutRecords'>): (ServiceRecord | null)[] =>
  savedBuilds(state).map((build, i) => (build !== null ? state.loadoutRecords?.[i] ?? null : null));
/**
 * What the saved builds have flown, by their places: every place, a record where a build is kept (three noughts
 * for one that has flown nothing) and null for an empty place. (A record against an empty place, which only a
 * game written by hand could hold, is none.)
 */
export const savedRecords = (state: Pick<GameState, 'loadouts' | 'loadoutRecords'>): (ServiceRecord | null)[] =>
  savedBuilds(state).map((build, i) => (build !== null ? state.loadoutRecords?.[i] ?? { flown: 0, won: 0, kills: 0 } : null));
/**
 * The game with one place written: always the full list, whatever length it was kept at. The name and the record
 * of a place stay with it while a build is kept there (a machine tuned and saved again is the same machine), and
 * go when the place is cleared. A game that keeps no names, or no records, is not given a list of them.
 */
const withLoadout = (state: GameState, index: number, build: Build | null): GameState => ({
  ...state,
  loadouts: savedBuilds(state).map((kept, i) => (i === index ? build : kept)),
  ...(state.loadoutNames !== undefined ? { loadoutNames: savedNames(state).map((name, i) => (i === index && build === null ? null : name)) } : {}),
  ...(state.loadoutRecords !== undefined ? { loadoutRecords: keptRecords(state).map((record, i) => (i === index && build === null ? null : record)) } : {}),
});
/** The game with its word of the machine on the floor set to a place, or with no word of one. */
const withMachine = (state: GameState, machine: number | undefined): GameState => {
  const { machine: _was, ...rest } = state;
  return machine === undefined ? rest : { ...rest, machine };
};

/**
 * Keeps a copy of the current build in a slot, replacing what was there. Where some place holds the build on the
 * floor part for part it stays that place's machine: a copy kept elsewhere takes neither the name nor the record
 * from the machine the pilot is in. A build that was nobody's, or a machine that has been changed, is this place's
 * from here on.
 */
export function saveLoadout(state: GameState, index: number): GameState {
  if (!isSlot(index)) throw new Error('illegal loadout: unknown');
  const at = machineAt(state, state.build);
  return withMachine(withLoadout(state, index, { ...state.build }), at >= 0 ? at : index);
}

/**
 * Empties a slot. The place is nobody's machine any more: where another place holds the build on the floor part
 * for part that one is, and a machine whose place is cleared from under its changes is nobody's.
 */
export function clearLoadout(state: GameState, index: number): GameState {
  if (!isSlot(index)) throw new Error('illegal loadout: unknown');
  const cleared = withLoadout(state, index, null);
  const at = machineAt(cleared, cleared.build);
  return withMachine(cleared, at >= 0 ? at : state.machine === index ? undefined : state.machine);
}

/** Gives the build kept in a place a name, or with null takes its name off. A place with no build in it has nothing to name. */
export function nameLoadout(state: GameState, index: number, name: string | null): GameState {
  if (!isSlot(index)) throw new Error('illegal loadout: unknown');
  if (savedBuilds(state)[index] === null) throw new Error('illegal loadout: empty');
  if (name !== null && !isBuildName(name)) throw new Error('illegal name');
  const names = savedNames(state);
  // The name it has, given again, is no change: the game comes back as it was handed in, and one that keeps no
  // names is not given a list of them.
  if (names[index] === name) return state;
  return { ...state, loadoutNames: names.map((kept, i) => (i === index ? name : kept)) };
}

/**
 * The place among the saved builds that a build goes by, from 0; -1 where no place holds it. The place the
 * pilot last loaded or saved is the one, while it holds this very build. Otherwise (a game from before that was
 * kept, or a build put on the floor by another road) it is the first place that holds it under a name, or else
 * the first that holds it: the same parts may be kept in two places, and a name given to either is the machine's.
 */
export function machineAt(state: Pick<GameState, 'loadouts' | 'loadoutNames' | 'machine'>, build: Build): number {
  const builds = savedBuilds(state);
  const holds = (place: number): boolean => builds[place] !== null && sameBuild(builds[place], build);
  if (state.machine !== undefined && isSlot(state.machine) && holds(state.machine)) return state.machine;
  const names = savedNames(state);
  const held = builds.flatMap((_, i) => (holds(i) ? [i] : []));
  return held.find((i) => names[i] !== null) ?? held[0] ?? -1;
}

/**
 * The place whose machine the build on the floor was and no longer is, or null: it was that place's build part
 * for part (loaded from it, saved into it, or fitted by any other road), and has been changed since. Not where
 * some place holds the build on the floor part for part: that is another machine on the floor, not this one
 * changed.
 */
export function changedFrom(state: Pick<GameState, 'build' | 'loadouts' | 'loadoutNames' | 'machine'>): number | null {
  const from = state.machine;
  if (from === undefined || !isSlot(from) || savedBuilds(state)[from] === null) return null;
  return machineAt(state, state.build) >= 0 ? null : from;
}

/**
 * The game with a whole build on the floor in place of the one that stood there, by any road but the load of a
 * saved build (the class page fits one this way). It is the machine of the place that holds it part for part; and
 * where no place does it is nobody's: a build fitted whole is not the machine that stood there before, changed.
 */
export function fitBuild(state: GameState, build: Build): GameState {
  const at = machineAt(state, build);
  return withMachine({ ...state, build: { ...build } }, at >= 0 ? at : undefined);
}

/** What a build is called: the name of the place it goes by, or null where no place holds it or none that does has a name. */
export function nameOfBuild(state: Pick<GameState, 'loadouts' | 'loadoutNames' | 'machine'>, build: Build): string | null {
  const at = machineAt(state, build);
  return at < 0 ? null : savedNames(state)[at];
}

/** The counts of machines destroyed at which a saved build earns a kill mark: five of them, and no more. */
export const KILL_MARKS_AT: readonly number[] = [10, 25, 50, 100, 250];
/** How many marks a count of machines destroyed is worth: one for each of those counts it has reached. */
export const killMarksFor = (kills: number): number => KILL_MARKS_AT.filter((at) => kills >= at).length;

/**
 * The marks the saved builds have earned from the game as it was to the game as it is: for each place whose machine
 * has more marks than it had, the mark it has reached and the count that mark stands for. One for a place, the
 * highest, however many counts a contract went past. A place that was cleared has earned nothing, and neither has
 * a build saved over another: the count stays with the place, and a save adds nothing to it.
 */
export function killMarksEarned(before: Pick<GameState, 'loadouts' | 'loadoutRecords'>, after: Pick<GameState, 'loadouts' | 'loadoutRecords'>): { place: number; mark: number; at: number }[] {
  const was = savedRecords(before);
  return savedRecords(after).flatMap((record, place) => {
    const mark = killMarksFor(record?.kills ?? 0);
    return mark > killMarksFor(was[place]?.kills ?? 0) ? [{ place, mark, at: KILL_MARKS_AT[mark - 1] }] : [];
  });
}

/** What the plate by a machine says: the place of the saved build, its name where it has one, whether it has been changed, and its marks. */
export interface Plate { place: number; name: string | null; changed: boolean; killMarks: number }

/**
 * What the plate says of the build on the floor, or null for a build that is nobody's: the place it goes by, or
 * the place it was changed from, with that place's name and that place's marks. One rule for every room the
 * machine stands in.
 */
export function plateOf(state: Pick<GameState, 'build' | 'loadouts' | 'loadoutNames' | 'loadoutRecords' | 'machine'>): Plate | null {
  const from = changedFrom(state);
  const place = from ?? machineAt(state, state.build);
  if (place < 0) return null;
  return { place, name: savedNames(state)[place], changed: from !== null, killMarks: killMarksFor(savedRecords(state)[place]!.kills) };
}

/**
 * A contract flown in the build kept in a place: one more flown, one more won if it was, and what it destroyed
 * added, each as far as a record goes. A contract is never stopped by its record: for a place there is none of,
 * an empty place, or a count that is no count, the game comes back as it was handed in.
 */
export function noteFlight(state: GameState, index: number, won: boolean, kills: number): GameState {
  if (!isSlot(index) || !isWholeNonNegative(kills)) return state;
  const record = savedRecords(state)[index];
  if (record === null) return state;
  const after: ServiceRecord = {
    flown: Math.min(FLOWN_MAX, record.flown + 1), won: Math.min(FLOWN_MAX, record.won + (won ? 1 : 0)), kills: Math.min(KILLS_MAX, record.kills + kills),
  };
  return { ...state, loadoutRecords: keptRecords(state).map((kept, i) => (i === index ? after : kept)) };
}

/**
 * Whether a saved build can be fitted now. Fitting it frees every part of the current build, so
 * all that matters is that enough copies of each of its parts are still owned.
 */
export function checkLoadout(state: GameState, index: number, catalog: Catalog): { refusal: LoadoutRefusal; part?: string } | null {
  if (!isSlot(index)) return { refusal: 'unknown' };
  const build = state.loadouts[index];
  if (!build) return { refusal: 'empty' };
  const needed: Record<string, number> = {};
  for (const slot of BUILD_SLOTS) {
    const id = build[slot];
    if (id === undefined) continue;
    needed[id] = (needed[id] ?? 0) + 1;
    const part = partOf(catalog, id);
    if (!part || !fits(part, slot) || needed[id] > ownedCount(state, id)) return { refusal: 'missingPart', part: id };
  }
  return null;
}

export function loadLoadout(state: GameState, index: number, catalog: Catalog): GameState {
  const refused = checkLoadout(state, index, catalog);
  if (refused) throw new Error(`illegal loadout: ${refused.refusal}`);
  return { ...state, build: { ...state.loadouts[index]! }, machine: index };
}

/**
 * The saved builds that would be a part short if one copy of this part were sold: their places, from
 * 0. Selling is not stopped by it; whoever sells is told.
 */
export function loadoutsNeeding(state: GameState, partId: string): number[] {
  const left = ownedCount(state, partId) - 1;
  return savedBuilds(state).flatMap((build, i) => (build !== null && Object.values(build).filter((id) => id === partId).length > left ? [i] : []));
}

export function equippedCount(state: GameState, partId: string): number {
  return Object.values(state.build).filter((id) => id === partId).length;
}

/** Copies owned but not fitted. */
export function spareCount(state: GameState, partId: string): number {
  return ownedCount(state, partId) - equippedCount(state, partId);
}

export function checkBuy(state: GameState, partId: string, catalog: Catalog): TradeRefusal | null {
  const part = partOf(catalog, partId);
  if (!part || !part.vendor) return 'notForSale';
  return state.credits < part.price ? 'cannotAfford' : null;
}

export function buy(state: GameState, partId: string, catalog: Catalog): GameState {
  const refusal = checkBuy(state, partId, catalog);
  if (refusal) throw new Error(`illegal trade: ${refusal}`);
  return {
    ...state,
    credits: state.credits - catalog[partId].price,
    inventory: { ...state.inventory, [partId]: ownedCount(state, partId) + 1 },
  };
}

export function checkSell(state: GameState, partId: string, catalog: Catalog): TradeRefusal | null {
  if (!partOf(catalog, partId) || ownedCount(state, partId) <= 0) return 'notOwned';
  if (spareCount(state, partId) <= 0) return 'equipped';
  // A pilot without any gun and without the money for one could never work again.
  return isGun(partOf(catalog, partId)) && gunsOwned(state, catalog) <= 1 ? 'lastWeapon' : null;
}

/**
 * A weapon that works on any legs. A blade is swung only in a turn that began with a boost, so on
 * legs that cannot boost it is no weapon at all: it does not count towards being armed. (A blade with
 * reach asks for no boost, and does.)
 */
const isGun = (part: Part | undefined): boolean => part?.kind === 'weapon' && !closesIn(part);

/** How many guns the pilot owns in total, fitted or not. */
export function gunsOwned(state: GameState, catalog: Catalog): number {
  return Object.entries(state.inventory).reduce((sum, [id, count]) => sum + (isGun(partOf(catalog, id)) ? count : 0), 0);
}

/** Issues a pilot who owns no gun at all the given one, free. The state is returned unchanged otherwise. */
export function ensureArmed(state: GameState, catalog: Catalog, weaponId: string): GameState {
  if (gunsOwned(state, catalog) > 0 || !isGun(partOf(catalog, weaponId))) return state;
  return { ...state, inventory: { ...state.inventory, [weaponId]: ownedCount(state, weaponId) + 1 } };
}

/** Selling returns the full price, so trying parts out costs nothing. */
export function sell(state: GameState, partId: string, catalog: Catalog): GameState {
  const refusal = checkSell(state, partId, catalog);
  if (refusal) throw new Error(`illegal trade: ${refusal}`);
  const inventory = { ...state.inventory };
  if (inventory[partId] > 1) inventory[partId] -= 1;
  else delete inventory[partId];
  return { ...state, credits: state.credits + catalog[partId].price, inventory };
}

export function checkEquip(state: GameState, slot: BuildSlot, partId: string | null, catalog: Catalog): EquipRefusal | null {
  if (partId === null) return REQUIRED.includes(slot) ? 'required' : null;
  const part = partOf(catalog, partId);
  if (!part || ownedCount(state, partId) <= 0) return 'notOwned';
  if (!fits(part, slot)) return 'wrongSlot';
  if (state.build[slot] === partId) return null; // already there
  return spareCount(state, partId) <= 0 ? 'noSpare' : null;
}

export function equip(state: GameState, slot: BuildSlot, partId: string | null, catalog: Catalog): GameState {
  const refusal = checkEquip(state, slot, partId, catalog);
  if (refusal) throw new Error(`illegal equip: ${refusal}`);
  const build = { ...state.build };
  if (partId === null) delete build[slot];
  else build[slot] = partId;
  // The machine goes with the build through the change. A build that some place holds part for part is that
  // place's machine by whatever road it came to the floor (a game kept before machines were, a build fitted
  // whole from the class page): changed, it is that machine, changed. And where the change makes it, part for
  // part, another build that is kept, it is that one from here on.
  const was = machineAt(state, state.build);
  const from = was >= 0 ? { ...state, machine: was } : state;
  const now = machineAt(from, build);
  return { ...from, build, ...(now >= 0 ? { machine: now } : {}) };
}

/** Remembers what the pilot has now been told, so that it is not said again. The same game when none of it is new. */
export function learn(state: GameState, lessons: readonly string[]): GameState {
  const known = state.lessons ?? [];
  const fresh = [...new Set(lessons)].filter((id) => !known.includes(id));
  return fresh.length === 0 ? state : { ...state, lessons: [...known, ...fresh] };
}

const isWholeNonNegative = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const isTextList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
/** More copies than this of one part is not something play can produce. */
const MAX_COPIES = 999;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** An id as parts, machines and kinds of thing have them. */
const isPlainId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,64}$/.test(v);
/** A name as an account's pilot has one. */
const isName = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z][A-Za-z '-]{0,23}$/.test(v);

/**
 * Checks data read from storage before the game trusts it. Limits such as weight are not checked:
 * an overweight build is a legitimate state that the garage reports.
 */
export function isValidState(value: unknown, catalog: Catalog): value is GameState {
  if (!isRecord(value) || value.version !== SAVE_VERSION) return false;
  if (typeof value.credits !== 'number' || !Number.isSafeInteger(value.credits)) return false;
  if (!isTextList(value.completed) || !isTextList(value.read) || typeof value.endingSeen !== 'boolean') return false;
  if (!isWholeNonNegative(value.battlesWon)) return false;
  if (!isWholeNonNegative(value.xp) || !isWholeNonNegative(value.arenaRank) || !isWholeNonNegative(value.cycle)) return false;
  if (value.arenaRank > 99 || value.cycle > 99) return false;
  const { perks, settings } = value;
  if (!isRecord(perks) || !Object.values(perks).every((rank) => isWholeNonNegative(rank) && rank <= MAX_PERK_RANK)) return false;
  if (!isRecord(settings) || !['sfx', 'music', 'fastBattles'].every((key) => typeof settings[key] === 'boolean')) return false;
  if (!DIFFICULTIES.includes(settings.difficulty as Difficulty)) return false;
  if (settings.rumble !== undefined && typeof settings.rumble !== 'boolean') return false;
  if (settings.swapAB !== undefined && typeof settings.swapAB !== 'boolean') return false;
  if (settings.language !== undefined && settings.language !== 'en' && settings.language !== 'nl') return false;
  if (settings.textSpeed !== undefined && !TEXT_SPEEDS.includes(settings.textSpeed as TextSpeed)) return false;
  if (settings.calm !== undefined && typeof settings.calm !== 'boolean') return false;
  if (settings.detail !== undefined && !LIGHT_DETAILS.includes(settings.detail as LightDetail)) return false;
  const { inventory, build, paint, loadouts, ranks, scenes } = value;
  if (!isRecord(inventory) || !isRecord(build)) return false;
  if (!isRecord(ranks) || !Object.values(ranks).every((rank) => RANKS.includes(rank as Rank)) || !isTextList(scenes)) return false;
  if (value.cups !== undefined && !(isTextList(value.cups) && value.cups.length <= 16)) return false;
  // Masters beaten and crowns held: plain names of classes. One this version does not know is kept: a later one may.
  for (const classes of [value.masters, value.crowns]) {
    if (classes !== undefined && !(isTextList(classes) && classes.length <= 16 && classes.every((kind) => /^[a-z]{1,24}$/.test(kind)))) return false;
  }
  if (value.heard !== undefined && !(isTextList(value.heard) && value.heard.length <= 64)) return false;
  if (value.overdrive !== undefined && !OVERDRIVES.includes(value.overdrive as OverdriveId)) return false;
  if (value.overdrives !== undefined && !(isWholeNonNegative(value.overdrives) && value.overdrives <= 1_000_000)) return false;
  const { gauntlet, gauntletBest } = value;
  // What the run holds is checked where a game is loaded; here it only has to be a thing or nothing.
  if (gauntlet !== undefined && gauntlet !== null && !isRecord(gauntlet)) return false;
  if (gauntletBest !== undefined && !(isWholeNonNegative(gauntletBest) && gauntletBest <= 9999)) return false;
  if (value.elites !== undefined && !(isWholeNonNegative(value.elites) && value.elites <= 1_000_000)) return false;
  // More than there are relics today, so that a relic added later does not make an old best unreadable.
  if (value.relicsHeld !== undefined && !(isWholeNonNegative(value.relicsHeld) && value.relicsHeld <= 99)) return false;
  // Wins by kind of machine: whole counts against plain names. A kind this version does not know is kept: a later one may.
  // Counts by a plain short word: of machines flown, of jobs done, of raised terms flown as a kind. Which words there are is the reader's business.
  for (const counts of [value.wonAs, value.jobs, value.proved]) {
    if (counts !== undefined && (!isRecord(counts) || Object.keys(counts).length > 32
      || !Object.entries(counts).every(([kind, count]) => /^[a-z]{1,24}$/.test(kind) && isWholeNonNegative(count) && count <= 1_000_000))) return false;
  }
  // What earlier tellings left behind, and the order this one's mail came in: lists of plain ids.
  const { told, mail } = value;
  const isIds = (list: unknown): boolean => isTextList(list) && list.length <= MAX_IDS && list.every((id) => PLAIN_ID.test(id));
  if (told !== undefined && !(isRecord(told) && isIds(told.scenes) && isIds(told.read))) return false;
  if (mail !== undefined && !isIds(mail)) return false;
  // What is staked on the contract in the air: a whole amount above nothing. Wins on raised terms: a whole count for each of the terms above Standard.
  const { atStake, raised } = value;
  if (atStake !== undefined && !(isWholeNonNegative(atStake) && atStake >= 1 && atStake <= MAX_COUNT)) return false;
  if (raised !== undefined && !(Array.isArray(raised) && raised.length === TOP_STAKE && raised.every((count) => isWholeNonNegative(count) && count <= MAX_COUNT))) return false;
  // Rematches won, by the id of the bout: whole counts against plain ids. A bout this version does not know is kept.
  const { rematches } = value;
  if (rematches !== undefined && (!isRecord(rematches) || Object.keys(rematches).length > MAX_BOUTS
    || !Object.entries(rematches).every(([id, count]) => BOUT_ID.test(id) && isWholeNonNegative(count) && count <= MAX_COUNT))) return false;
  // An account: a callsign, plain ids, one of three words and small whole counts. Whether it is about a machine an
  // account can be about is the reader's business: one that is not reads as none.
  const { grudge, accounts } = value;
  if (grudge !== undefined && !(isRecord(grudge) && isName(grudge.name) && isPlainId(grudge.kind) && isPlainId(grudge.origin)
    && (grudge.knows === undefined || isPlainId(grudge.knows))
    && isWholeNonNegative(grudge.met) && grudge.met <= 2 && isWholeNonNegative(grudge.waited) && grudge.waited <= 1_000_000)) return false;
  if (accounts !== undefined && !(Array.isArray(accounts) && accounts.length <= 1000 && accounts.every(isName))) return false;
  // The bench's licences: one, two or three. Bench work: whole steps against plain ids, no further than the
  // bench goes in this telling with those licences. A part this version does not know is kept: it is simply
  // never fitted.
  const { tuning, bench } = value;
  if (bench !== undefined && !(isWholeNonNegative(bench) && bench >= 1 && bench <= LICENCE_PRICES.length)) return false;
  const furthest = benchCap({ cycle: value.cycle, bench });
  if (tuning !== undefined && (!isRecord(tuning) || Object.keys(tuning).length > MAX_TUNED
    || !Object.entries(tuning).every(([id, step]) => /^[a-z0-9-]{1,64}$/.test(id) && isWholeNonNegative(step) && step >= 1 && step <= furthest))) return false;
  // What the pilot has been told. An id this version does not know is kept: a later one may.
  if (value.lessons !== undefined && !(isTextList(value.lessons) && value.lessons.length <= 32 && value.lessons.every((id) => /^[a-z-]{1,24}$/.test(id)))) return false;
  const { choices } = value;
  if (choices !== undefined && (!isRecord(choices) || Object.keys(choices).length > 64
    || !Object.entries(choices).every(([k, v]) => /^[a-z-]{1,24}$/.test(k) && typeof v === 'string' && /^[a-z-]{1,24}$/.test(v)))) return false;
  const { callsign, stats, medals, met, drills, codex } = value;
  if (!isCallsign(callsign) || !isTextList(medals) || !isTextList(met) || !isTextList(drills) || !isTextList(codex)) return false;
  // The record holds exactly the counters there are, each a whole number that is not negative.
  if (!isRecord(stats) || Object.keys(stats).length !== STAT_KEYS.length || !STAT_KEYS.every((key) => isWholeNonNegative(stats[key]))) return false;
  // The scheme itself is the screen's business; here it only has to be a plain short word, or of the shape a mix's name has.
  if (typeof paint !== 'string' || !(/^[a-z]{1,24}$/.test(paint) || MIX_SHAPE.test(paint))) return false;
  // The mixes kept: names of that shape, no more than a game could come to hold. Whether each is a mix is the reader's business.
  if (value.mixes !== undefined && !(isTextList(value.mixes) && value.mixes.length <= 8 && value.mixes.every((name) => MIX_SHAPE.test(name)))) return false;
  // A game kept when there were fewer places for a build names fewer; one that names more is not this game's.
  if (!Array.isArray(loadouts) || loadouts.length < LOADOUT_SLOTS_MIN || loadouts.length > LOADOUT_SLOTS) return false;
  for (const saved of loadouts) {
    if (saved === null) continue;
    if (!isRecord(saved)) return false;
    // A saved build is a whole build: loading one that lacks a required part would fit a mech that cannot exist.
    if (!REQUIRED.every((slot) => typeof saved[slot] === 'string')) return false;
    // It may name parts that have since been sold (loading it is then refused),
    // but every part must be one a player can own, in a slot it fits.
    for (const [slot, id] of Object.entries(saved)) {
      if (!BUILD_SLOTS.includes(slot as BuildSlot) || typeof id !== 'string') return false;
      const part = partOf(catalog, id);
      if (!part?.vendor || !fits(part, slot as BuildSlot)) return false;
    }
  }
  // The machine on the floor is a place there is, or nothing is said of one. (Whether that place holds the build
  // on the floor, or anything, is the reader's business.)
  if (value.machine !== undefined && !(typeof value.machine === 'number' && isSlot(value.machine))) return false;
  // What the saved builds are called: no more names than there are places, each a name or nothing. (Whether a build is
  // kept where a name stands is the reader's business: a name against an empty place is read as none.)
  const { loadoutNames, loadoutRecords } = value;
  // And what they have flown: no more records than there are places, each nothing or three counts, none past what a
  // record goes to, with no more won than flown.
  const isService = (record: unknown): boolean =>
    isRecord(record) && isWholeNonNegative(record.flown) && isWholeNonNegative(record.won) && isWholeNonNegative(record.kills)
    && record.flown <= FLOWN_MAX && record.won <= record.flown && record.kills <= KILLS_MAX;
  if (loadoutRecords !== undefined && !(Array.isArray(loadoutRecords) && loadoutRecords.length <= LOADOUT_SLOTS && loadoutRecords.every((record) => record === null || isService(record)))) return false;
  if (loadoutNames !== undefined && !(Array.isArray(loadoutNames) && loadoutNames.length <= LOADOUT_SLOTS && loadoutNames.every((name) => name === null || isBuildName(name)))) return false;

  for (const [id, count] of Object.entries(inventory)) {
    if (!partOf(catalog, id)?.vendor || !isWholeNonNegative(count) || count > MAX_COPIES) return false;
  }
  const fitted: Record<string, number> = {};
  for (const [slot, id] of Object.entries(build)) {
    if (!BUILD_SLOTS.includes(slot as BuildSlot) || typeof id !== 'string') return false;
    const part = partOf(catalog, id);
    if (!part || !fits(part, slot as BuildSlot)) return false;
    fitted[id] = (fitted[id] ?? 0) + 1;
    if (fitted[id] > (Object.hasOwn(inventory, id) ? (inventory[id] as number) : 0)) return false;
  }
  return REQUIRED.every((slot) => Object.hasOwn(build, slot) && typeof build[slot] === 'string');
}
