import { startNewCycle } from '../../src/core/campaign';
import {
  BUILD_NAME_MAX, CALLSIGN_MAX, LOADOUT_SLOTS, clearLoadout, isBuildName, isValidState, loadLoadout, nameLoadout, nameOfBuild, newGame, saveLoadout,
  savedBuilds, savedNames, type GameState,
} from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { MISSIONS } from '../../src/content/missions';
import { CATALOG, STARTER_BUILD } from '../../src/content/parts';
import { beforeMachines } from '../helpers/builds';

/**
 * A saved build can be given a name: a word kept beside the build, in the place the build is kept in. What a name
 * is, where one may be given, what becomes of it as builds are saved and cleared, and what a kept game may say of
 * the names.
 */
const fresh = (more: Partial<GameState> = {}): GameState => ({ ...newGame(CATALOG, STARTER_BUILD), ...more });
const NONE = Array.from({ length: LOADOUT_SLOTS }, () => null);
/** The starter's build with another weapon in its hand: a second machine, of parts the shop sells. */
const OTHER: Build = { ...STARTER_BUILD, rightHand: 'wpn-arc-pistol' };
/** A game with the starter's build kept in a place (the third, unless another is asked for). */
const kept = (place = 2): GameState => saveLoadout(fresh(), place);
const names = (change: Record<number, string | null>): (string | null)[] => NONE.map((none, i) => (i in change ? change[i] : none));

describe('what a name is', () => {
  test('what a callsign is: one to eight capitals and digits', () => {
    expect([BUILD_NAME_MAX, CALLSIGN_MAX]).toEqual([8, 8]);
    for (const name of ['A', 'NIGHTJAR', 'R2D2X9', '12345678', '7']) expect(isBuildName(name), name).toBe(true);
    for (const odd of ['', 'nightjar', 'Nightjar', 'NIGHT JAR', 'NIGHTJARS', 'Ñ', 'A-1', ' A', 7, null, undefined, ['A'], { name: 'A' }]) {
      expect(isBuildName(odd), JSON.stringify(odd)).toBe(false);
    }
  });
});

describe('the names of the saved builds', () => {
  test('a new game has none, and keeps no list of them', () => {
    const game = fresh();
    expect(savedNames(game)).toEqual(NONE);
    expect(game.loadoutNames).toBeUndefined();
    expect(Object.hasOwn(game, 'loadoutNames')).toBe(false);
  });

  test('a saved build is given a name, another, and none again', () => {
    const game = kept();
    const named = nameLoadout(game, 2, 'NIGHTJAR');
    expect(savedNames(named)).toEqual(names({ 2: 'NIGHTJAR' }));
    expect(savedNames(nameLoadout(named, 2, 'KESTREL'))).toEqual(names({ 2: 'KESTREL' }));
    expect(savedNames(nameLoadout(named, 2, null))).toEqual(NONE);
    // The game handed in is not written on, and the build is as it was.
    expect(savedNames(game)).toEqual(NONE);
    expect(savedBuilds(named)).toEqual(savedBuilds(game));
    // Each place has its own.
    const two = nameLoadout(nameLoadout(saveLoadout({ ...named, build: OTHER }, 5), 5, 'OWL'), 2, 'NIGHTJAR');
    expect(savedNames(two)).toEqual(names({ 2: 'NIGHTJAR', 5: 'OWL' }));
  });

  test('the name a build has, given again, is no change: the game handed in comes back, and no list of names is begun', () => {
    const game = kept();
    expect(nameLoadout(game, 2, null)).toBe(game);
    expect(game.loadoutNames).toBeUndefined();
    const named = nameLoadout(game, 2, 'OWL');
    expect(named).not.toBe(game);
    expect(nameLoadout(named, 2, 'OWL')).toBe(named);
    expect(nameLoadout(named, 2, 'OWLS')).not.toBe(named);
    // (What is refused is refused before that: the same word, where it is no name, is still no name.)
    expect(() => nameLoadout(game, 0, null)).toThrow('illegal loadout: empty');
  });

  test('what cannot be named: a place there is none of, an empty place; and what is no name', () => {
    const game = kept();
    for (const place of [-1, LOADOUT_SLOTS, 1.5, NaN]) expect(() => nameLoadout(game, place, 'OWL'), String(place)).toThrow('illegal loadout: unknown');
    for (const place of [0, 1, 3, 6]) expect(() => nameLoadout(game, place, 'OWL'), String(place)).toThrow('illegal loadout: empty');
    for (const odd of ['', 'owl', 'NIGHTJARS', 'A B']) expect(() => nameLoadout(game, 2, odd), odd).toThrow('illegal name');
    // (Taking the name off an empty place is refused as giving it one is: there is nothing there to be called anything.)
    expect(() => nameLoadout(game, 0, null)).toThrow('illegal loadout: empty');
  });

  test('saving over a build that is kept leaves its name: the machine was tuned and saved again', () => {
    const named = nameLoadout(kept(), 2, 'NIGHTJAR');
    const tuned = saveLoadout({ ...named, build: OTHER }, 2);
    expect(savedBuilds(tuned)[2]).toEqual(OTHER);
    expect(savedNames(tuned)[2]).toBe('NIGHTJAR');
  });

  test('clearing a place takes the name with the build, and a build saved there afterwards has none', () => {
    const named = nameLoadout(kept(), 2, 'NIGHTJAR');
    const cleared = clearLoadout(named, 2);
    expect(savedBuilds(cleared)[2]).toBeNull();
    expect(savedNames(cleared)).toEqual(NONE);
    // (The list that is kept says so itself: no name is left standing against the empty place.)
    expect(cleared.loadoutNames).toEqual(NONE);
    expect(savedNames(saveLoadout(cleared, 2))).toEqual(NONE);
    // Another place's name is not touched by it.
    const two = nameLoadout(saveLoadout(named, 4), 4, 'OWL');
    expect(savedNames(clearLoadout(two, 2))).toEqual(names({ 4: 'OWL' }));
  });

  test('loading a saved build changes nothing of the names', () => {
    const named = nameLoadout(kept(), 2, 'NIGHTJAR');
    expect(savedNames(loadLoadout({ ...named, build: OTHER, inventory: { ...named.inventory, 'wpn-arc-pistol': 1 } }, 2, CATALOG))).toEqual(savedNames(named));
  });

  test('a game with no names that saves and clears builds still keeps no list of them', () => {
    const game = clearLoadout(saveLoadout(saveLoadout(fresh(), 1), 1), 1);
    expect(game.loadoutNames).toBeUndefined();
  });

  test('a later telling keeps the names with the builds', () => {
    // (A telling is started again from the end of one: every contract of the story done.)
    const named = { ...nameLoadout(kept(), 2, 'NIGHTJAR'), completed: MISSIONS.map((mission) => mission.id) };
    const again = startNewCycle(named, MISSIONS);
    expect(again.cycle).toBe(named.cycle + 1);
    expect(savedNames(again)).toEqual(savedNames(named));
    expect(savedBuilds(again)).toEqual(savedBuilds(named));
  });
});

describe('the build on the floor', () => {
  test('goes by the name of the place that holds it', () => {
    const named = nameLoadout(kept(), 2, 'NIGHTJAR');
    expect(nameOfBuild(named, named.build)).toBe('NIGHTJAR');
    expect(nameOfBuild(named, { ...STARTER_BUILD })).toBe('NIGHTJAR');
  });

  test('with one part changed it is another machine, and has no name', () => {
    const named = nameLoadout(kept(), 2, 'NIGHTJAR');
    expect(nameOfBuild(named, OTHER)).toBeNull();
    const { rightHand: _gone, ...unarmed } = STARTER_BUILD;
    expect(nameOfBuild(named, unarmed as Build)).toBeNull();
  });

  test('held by a place with no name, or by none, it has none', () => {
    expect(nameOfBuild(kept(), STARTER_BUILD)).toBeNull();
    expect(nameOfBuild(fresh(), STARTER_BUILD)).toBeNull();
  });

  test('held by two places of which only the later has a name: by that name once it is the one loaded, or where the game does not know which it is', () => {
    const two = nameLoadout(saveLoadout(kept(1), 4), 4, 'SECOND');
    expect(savedNames(two)).toEqual(names({ 4: 'SECOND' }));
    // (A copy saved elsewhere does not move the machine: on the floor it is still the second place's, which has no name.)
    expect(nameOfBuild(two, STARTER_BUILD)).toBeNull();
    expect(nameOfBuild(loadLoadout(two, 4, CATALOG), STARTER_BUILD)).toBe('SECOND');
    expect(nameOfBuild(beforeMachines(two), STARTER_BUILD)).toBe('SECOND');
    // And by none once that name is taken off.
    expect(nameOfBuild(nameLoadout(loadLoadout(two, 4, CATALOG), 4, null), STARTER_BUILD)).toBeNull();
    expect(nameOfBuild(nameLoadout(beforeMachines(two), 4, null), STARTER_BUILD)).toBeNull();
  });

  test('held by two places under two names, it goes by the place it was loaded from', () => {
    const two = nameLoadout(nameLoadout(saveLoadout(kept(1), 4), 1, 'FIRST'), 4, 'SECOND');
    // (Kept in the second place first, and copied into the fifth: the machine on the floor is the second's.)
    expect(nameOfBuild(two, STARTER_BUILD)).toBe('FIRST');
    expect(nameOfBuild(loadLoadout(two, 4, CATALOG), STARTER_BUILD)).toBe('SECOND');
    expect(nameOfBuild(loadLoadout(loadLoadout(two, 4, CATALOG), 1, CATALOG), STARTER_BUILD)).toBe('FIRST');
    // A game that keeps no word of which it was (one kept before the game knew) goes by the first under a name.
    expect(nameOfBuild(beforeMachines(two), STARTER_BUILD)).toBe('FIRST');
    // And by the second once the first is another machine.
    expect(nameOfBuild(beforeMachines(saveLoadout({ ...two, build: OTHER }, 1)), STARTER_BUILD)).toBe('SECOND');
  });
});

describe('what a kept game may say of the names', () => {
  const withNames = (loadoutNames: unknown, game: GameState = kept()): unknown => ({ ...game, loadoutNames });

  test('nothing at all, as every game kept before there were names; or a list of names and nothing', () => {
    expect(isValidState(kept(), CATALOG)).toBe(true);
    expect(isValidState(nameLoadout(kept(), 2, 'NIGHTJAR'), CATALOG)).toBe(true);
    for (const list of [[], [null], [null, null, 'NIGHTJAR'], [...NONE], ['A', 'B', 'C', 'D', 'E', 'F', 'G']]) {
      expect(isValidState(withNames(list), CATALOG), JSON.stringify(list)).toBe(true);
    }
  });

  test('not a list with more names than there are places, with anything in it that is no name, or anything that is no list', () => {
    for (const odd of [[...NONE, null], [7], ['nightjar'], ['NIGHTJARS'], [''], [undefined], [['A']], 'NIGHTJAR', {}, { 2: 'NIGHTJAR' }, 7, null, true]) {
      expect(isValidState(withNames(odd), CATALOG), JSON.stringify(odd)).toBe(false);
    }
  });

  test('a name against an empty place is opened, read as none, and still none once a build is saved there', () => {
    const stale = withNames(['GHOST', null, 'NIGHTJAR']) as GameState;
    expect(isValidState(stale, CATALOG)).toBe(true);
    expect(savedBuilds(stale)[0]).toBeNull();
    expect(savedNames(stale)).toEqual(names({ 2: 'NIGHTJAR' }));
    expect(nameOfBuild(stale, OTHER)).toBeNull();
    const saved = saveLoadout({ ...stale, build: OTHER }, 0);
    expect(savedBuilds(saved)[0]).toEqual(OTHER);
    expect(savedNames(saved)).toEqual(names({ 2: 'NIGHTJAR' }));
    expect(nameOfBuild(saved, OTHER)).toBeNull();
  });

  test('a game kept when there were three places names its third, and the fifth it never had', () => {
    const old = { ...fresh(), loadouts: [null, null, { ...STARTER_BUILD }] } as GameState;
    expect(isValidState(old, CATALOG)).toBe(true);
    expect(savedNames(old)).toEqual(NONE);
    const third = nameLoadout(old, 2, 'NIGHTJAR');
    expect(savedNames(third)).toEqual(names({ 2: 'NIGHTJAR' }));
    const fifth = nameLoadout(saveLoadout({ ...third, build: OTHER, inventory: { ...third.inventory, 'wpn-arc-pistol': 1 } }, 4), 4, 'OWL');
    expect(savedNames(fifth)).toEqual(names({ 2: 'NIGHTJAR', 4: 'OWL' }));
    expect(savedBuilds(fifth)).toHaveLength(LOADOUT_SLOTS);
    expect(isValidState(fifth, CATALOG)).toBe(true);
  });
});
