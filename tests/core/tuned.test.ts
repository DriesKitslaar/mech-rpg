import { startNewCycle } from '../../src/core/campaign';
import {
  LOADOUT_SLOTS, clearLoadout, equip, forgetMachine, isValidState, loadLoadout, machineAt, nameLoadout, nameOfBuild, newGame, noteFlight, saveLoadout,
  savedRecords, tunedFrom, type GameState,
} from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { MISSIONS } from '../../src/content/missions';
import { CATALOG, STARTER_BUILD } from '../../src/content/parts';

/**
 * The machine on the floor: which saved build the build on the floor came from, kept with the game. Where it is
 * set and forgotten, what it means for the place a build goes by, when the floor build has left it, and what a
 * kept game may say of it.
 */
const PISTOL = 'wpn-arc-pistol';
/** A new game that owns a second weapon: the starter's build with it in hand is a second machine. */
const fresh = (more: Partial<GameState> = {}): GameState => {
  const game = newGame(CATALOG, STARTER_BUILD);
  return { ...game, inventory: { ...game.inventory, [PISTOL]: 1 }, ...more };
};
const OTHER: Build = { ...STARTER_BUILD, rightHand: PISTOL };
/** The game with the pistol fitted where the rifle was: the build on the floor is OTHER. */
const rearmed = (game: GameState): GameState => equip(game, 'rightHand', PISTOL, CATALOG);

describe('which machine is on the floor', () => {
  test('a new game has none, and keeps no word of one', () => {
    const game = fresh();
    expect(Object.hasOwn(game, 'machine')).toBe(false);
    expect(tunedFrom(game)).toBeNull();
  });

  test('saving the build on the floor makes it the machine of that place, and loading a saved build does', () => {
    const saved = saveLoadout(fresh(), 2);
    expect(saved.machine).toBe(2);
    const two = saveLoadout(rearmed(saved), 5);
    expect(two.machine).toBe(5);
    expect(loadLoadout(two, 2, CATALOG).machine).toBe(2);
    expect(loadLoadout(two, 2, CATALOG).build).toEqual(STARTER_BUILD);
  });

  test('clearing that place forgets it; clearing another does not', () => {
    const two = saveLoadout(rearmed(saveLoadout(fresh(), 2)), 5);
    expect(two.machine).toBe(5);
    const cleared = clearLoadout(two, 5);
    expect(Object.hasOwn(cleared, 'machine')).toBe(false);
    expect(clearLoadout(two, 2).machine).toBe(5);
  });

  test('forgetting it: the build on the floor is nobody\'s, and a game with none comes back as it was', () => {
    const saved = saveLoadout(fresh(), 2);
    expect(Object.hasOwn(forgetMachine(saved), 'machine')).toBe(false);
    expect(forgetMachine(saved).build).toEqual(saved.build);
    const none = fresh();
    expect(forgetMachine(none)).toBe(none);
  });

  test('a later telling keeps it', () => {
    const saved = { ...saveLoadout(fresh(), 2), completed: MISSIONS.map((mission) => mission.id) };
    expect(startNewCycle(saved, MISSIONS).machine).toBe(2);
  });
});

describe('the place a build goes by, with a machine on the floor', () => {
  test('two places hold the same parts: the one that was loaded is the machine, named or not', () => {
    // The second and the fifth place hold the starter's build; the fifth was saved last.
    const two = saveLoadout(saveLoadout(fresh(), 1), 4);
    expect(two.machine).toBe(4);
    expect(machineAt(two, STARTER_BUILD)).toBe(4);
    expect(machineAt(loadLoadout(two, 1, CATALOG), STARTER_BUILD)).toBe(1);
    // A name on the other place does not take the machine from the place the pilot loaded.
    const named = nameLoadout(two, 1, 'FIRST');
    expect(machineAt(named, STARTER_BUILD)).toBe(4);
    expect(nameOfBuild(named, STARTER_BUILD)).toBeNull();
    expect(nameOfBuild(loadLoadout(named, 1, CATALOG), STARTER_BUILD)).toBe('FIRST');
    // What it flies is counted where it is.
    expect(savedRecords(noteFlight(named, machineAt(named, STARTER_BUILD), true, 2))[4]).toEqual({ flown: 1, won: 1, kills: 2 });
  });

  test('the kept place is only asked where it holds the very build: for another build the places are read as before', () => {
    const two = nameLoadout(saveLoadout(rearmed(saveLoadout(fresh(), 1)), 4), 1, 'FIRST');
    expect(two.machine).toBe(4);
    expect(machineAt(two, OTHER)).toBe(4);
    expect(machineAt(two, STARTER_BUILD)).toBe(1);
    expect(machineAt(two, { ...STARTER_BUILD, rightHand: 'wpn-rivet-rifle', leftHand: PISTOL })).toBe(-1);
    // And with no machine kept, as it was: the first place that holds it under a name, else the first that holds it.
    const none = forgetMachine(nameLoadout(saveLoadout(saveLoadout(fresh(), 1), 4), 4, 'LATER'));
    expect(machineAt(none, STARTER_BUILD)).toBe(4);
    expect(machineAt(forgetMachine(saveLoadout(saveLoadout(fresh(), 1), 4)), STARTER_BUILD)).toBe(1);
  });
});

describe('a machine that has been changed since it was saved', () => {
  test('one part changed: the build on the floor has left the place it came from', () => {
    const saved = saveLoadout(fresh(), 2);
    expect(tunedFrom(saved)).toBeNull();
    const changed = rearmed(saved);
    expect(changed.machine).toBe(2);
    expect(tunedFrom(changed)).toBe(2);
    // It goes by no place, has no name, and what it flies is counted for nobody.
    expect(machineAt(changed, changed.build)).toBe(-1);
    expect(nameOfBuild(nameLoadout(changed, 2, 'OWL'), changed.build)).toBeNull();
    // Put back as it was, it is the machine again; saved over the place, it is the machine as it is now.
    expect(tunedFrom(equip(changed, 'rightHand', STARTER_BUILD.rightHand!, CATALOG))).toBeNull();
    const kept = saveLoadout(changed, 2);
    expect(tunedFrom(kept)).toBeNull();
    expect(machineAt(kept, kept.build)).toBe(2);
  });

  test('not when some place holds the build on the floor part for part: that is another machine, not this one changed', () => {
    // The pistol's build is kept in the fifth place; the floor came from the third and now equals the fifth.
    const two = loadLoadout(saveLoadout(rearmed(saveLoadout(fresh(), 2)), 4), 2, CATALOG);
    expect(two.machine).toBe(2);
    const other = rearmed(two);
    expect(tunedFrom(other)).toBeNull();
    expect(machineAt(other, other.build)).toBe(4);
  });

  test('not when the place it came from holds nothing any more, or the game keeps no machine', () => {
    const changed = rearmed(saveLoadout(fresh(), 2));
    expect(tunedFrom(clearLoadout(changed, 2))).toBeNull();
    expect(tunedFrom(forgetMachine(changed))).toBeNull();
    // (A place written by hand to hold nothing, with the machine still pointing at it.)
    expect(tunedFrom({ ...changed, loadouts: changed.loadouts.map(() => null) })).toBeNull();
  });
});

describe('what a kept game may say of the machine on the floor', () => {
  const withMachine = (machine: unknown): unknown => ({ ...saveLoadout(fresh(), 2), machine });

  test('nothing, as every game kept before; or a place there is', () => {
    const { machine: _none, ...before } = saveLoadout(fresh(), 2);
    expect(isValidState(before, CATALOG)).toBe(true);
    for (let place = 0; place < LOADOUT_SLOTS; place++) expect(isValidState(withMachine(place), CATALOG), String(place)).toBe(true);
  });

  test('not what is no place', () => {
    for (const odd of [-1, LOADOUT_SLOTS, 1.5, NaN, '2', null, true, [2], {}]) expect(isValidState(withMachine(odd), CATALOG), JSON.stringify(odd)).toBe(false);
  });

  test('a place that holds nothing is opened, and read as no machine', () => {
    const stale = withMachine(5) as GameState;
    expect(isValidState(stale, CATALOG)).toBe(true);
    expect(tunedFrom(stale)).toBeNull();
    expect(machineAt(stale, STARTER_BUILD)).toBe(2);
    expect(tunedFrom(rearmed(stale))).toBeNull();
  });
});
