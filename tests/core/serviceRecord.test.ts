import { startNewCycle } from '../../src/core/campaign';
import {
  LOADOUT_SLOTS, clearLoadout, isValidState, loadLoadout, machineAt, nameLoadout, nameOfBuild, newGame, noteSortie, saveLoadout, savedBuilds, savedNames,
  savedRecords, type GameState, type ServiceRecord,
} from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { MISSIONS } from '../../src/content/missions';
import { CATALOG, STARTER_BUILD } from '../../src/content/parts';

/**
 * What a saved build has flown: contracts taken in it, contracts won and machines destroyed, kept beside the build
 * in the place the build is kept in. What a record is, what becomes of it as builds are saved and cleared, which
 * place a build on the floor is counted for, and what a kept game may say of the records.
 */
const fresh = (more: Partial<GameState> = {}): GameState => ({ ...newGame(CATALOG, STARTER_BUILD), ...more });
/** The starter's build with another weapon in its hand: a second machine, of parts the shop sells. */
const OTHER: Build = { ...STARTER_BUILD, rightHand: 'wpn-arc-pistol' };
/** A game with the starter's build kept in a place (the third, unless another is asked for). */
const kept = (place = 2): GameState => saveLoadout(fresh(), place);
const NOTHING: ServiceRecord = { flown: 0, won: 0, kills: 0 };
/** The records as they are read: null for every place but those given. */
const records = (given: Record<number, ServiceRecord>): (ServiceRecord | null)[] => Array.from({ length: LOADOUT_SLOTS }, (_, i) => given[i] ?? null);

describe('the record of a saved build', () => {
  test('a new game keeps no list of records, and every place reads as empty', () => {
    const game = fresh();
    expect(savedRecords(game)).toEqual(records({}));
    expect(Object.hasOwn(game, 'loadoutRecords')).toBe(false);
  });

  test('a build that is kept and has flown nothing reads three noughts, and no list is begun for that', () => {
    const game = kept();
    expect(savedRecords(game)).toEqual(records({ 2: NOTHING }));
    expect(game.loadoutRecords).toBeUndefined();
  });

  test('a contract won, one lost and one with nothing destroyed add up: flown, won and kills', () => {
    const game = kept();
    const once = noteSortie(game, 2, true, 3);
    expect(savedRecords(once)).toEqual(records({ 2: { flown: 1, won: 1, kills: 3 } }));
    const twice = noteSortie(once, 2, false, 1);
    expect(savedRecords(twice)).toEqual(records({ 2: { flown: 2, won: 1, kills: 4 } }));
    expect(savedRecords(noteSortie(twice, 2, true, 0))).toEqual(records({ 2: { flown: 3, won: 2, kills: 4 } }));
    // The game handed in is not written on, and the build and its name are as they were.
    expect(savedRecords(game)).toEqual(records({ 2: NOTHING }));
    expect(savedBuilds(twice)).toEqual(savedBuilds(game));
    expect(savedNames(noteSortie(nameLoadout(game, 2, 'OWL'), 2, true, 1))).toEqual(savedNames(nameLoadout(game, 2, 'OWL')));
  });

  test('each place has its own', () => {
    const two = saveLoadout({ ...kept(), build: OTHER }, 5);
    const flown = noteSortie(noteSortie(noteSortie(two, 5, true, 2), 2, false, 0), 5, true, 1);
    expect(savedRecords(flown)).toEqual(records({ 2: { flown: 1, won: 0, kills: 0 }, 5: { flown: 2, won: 2, kills: 3 } }));
    // What is kept says nothing of a place that has flown nothing.
    expect(noteSortie(two, 5, true, 2).loadoutRecords).toEqual(records({ 5: { flown: 1, won: 1, kills: 2 } }));
  });

  test('a contract is never stopped by its record: where there is nothing to count for, the game comes back as it was', () => {
    const game = noteSortie(kept(), 2, true, 1);
    for (const place of [-1, LOADOUT_SLOTS, 1.5, NaN]) expect(noteSortie(game, place, true, 1), String(place)).toBe(game);
    for (const place of [0, 1, 3, 6]) expect(noteSortie(game, place, true, 1), String(place)).toBe(game);
    for (const kills of [-1, 0.5, NaN, Infinity]) expect(noteSortie(game, 2, true, kills), String(kills)).toBe(game);
  });

  test('saving over a build that is kept leaves its record: the machine was tuned and saved again', () => {
    const flown = noteSortie(kept(), 2, true, 4);
    const tuned = saveLoadout({ ...flown, build: OTHER }, 2);
    expect(savedBuilds(tuned)[2]).toEqual(OTHER);
    expect(savedRecords(tuned)[2]).toEqual({ flown: 1, won: 1, kills: 4 });
  });

  test('clearing a place ends the record, and a build saved there afterwards begins at nothing', () => {
    const flown = noteSortie(kept(), 2, true, 4);
    const cleared = clearLoadout(flown, 2);
    expect(savedRecords(cleared)).toEqual(records({}));
    // (The list that is kept says so itself: nothing is left standing against the empty place.)
    expect(cleared.loadoutRecords).toEqual(records({}));
    expect(savedRecords(saveLoadout(cleared, 2))).toEqual(records({ 2: NOTHING }));
    // Another place's record is not touched by it.
    const two = noteSortie(saveLoadout(flown, 4), 4, false, 0);
    expect(savedRecords(clearLoadout(two, 2))).toEqual(records({ 4: { flown: 1, won: 0, kills: 0 } }));
  });

  test('loading a saved build, and naming one, change nothing of the records', () => {
    const flown = noteSortie(kept(), 2, true, 4);
    expect(savedRecords(loadLoadout({ ...flown, build: OTHER, inventory: { ...flown.inventory, 'wpn-arc-pistol': 1 } }, 2, CATALOG))).toEqual(savedRecords(flown));
    expect(savedRecords(nameLoadout(flown, 2, 'OWL'))).toEqual(savedRecords(flown));
    expect(savedRecords(nameLoadout(nameLoadout(flown, 2, 'OWL'), 2, null))).toEqual(savedRecords(flown));
  });

  test('a game with no records that saves, names and clears builds still keeps no list of them', () => {
    const game = clearLoadout(nameLoadout(saveLoadout(saveLoadout(fresh(), 1), 1), 1, 'OWL'), 1);
    expect(game.loadoutRecords).toBeUndefined();
  });

  test('a later telling keeps the records with the builds', () => {
    const flown = { ...noteSortie(kept(), 2, true, 4), completed: MISSIONS.map((mission) => mission.id) };
    const again = startNewCycle(flown, MISSIONS);
    expect(again.cycle).toBe(flown.cycle + 1);
    expect(savedRecords(again)).toEqual(savedRecords(flown));
  });
});

describe('the place a build on the floor is counted for', () => {
  test('the place that holds it; none where no place does, or it has one part changed', () => {
    const game = kept();
    expect(machineAt(game, STARTER_BUILD)).toBe(2);
    expect(machineAt(game, { ...STARTER_BUILD })).toBe(2);
    expect(machineAt(game, OTHER)).toBe(-1);
    expect(machineAt(fresh(), STARTER_BUILD)).toBe(-1);
  });

  test('held by two places: the first, unless only a later one has a name; and the name it goes by is that place\'s', () => {
    const two = saveLoadout(kept(1), 4);
    expect(machineAt(two, STARTER_BUILD)).toBe(1);
    const later = nameLoadout(two, 4, 'SECOND');
    expect(machineAt(later, STARTER_BUILD)).toBe(4);
    expect(nameOfBuild(later, STARTER_BUILD)).toBe('SECOND');
    const both = nameLoadout(later, 1, 'FIRST');
    expect(machineAt(both, STARTER_BUILD)).toBe(1);
    expect(nameOfBuild(both, STARTER_BUILD)).toBe('FIRST');
    // For every build and every such game the name is the name of that place, or none.
    for (const state of [game3(), two, later, both]) {
      for (const build of [STARTER_BUILD, OTHER]) {
        const at = machineAt(state, build);
        expect(nameOfBuild(state, build)).toBe(at < 0 ? null : savedNames(state)[at]);
      }
    }
  });
  function game3(): GameState { return kept(3); }
});

describe('what a kept game may say of the records', () => {
  const withRecords = (loadoutRecords: unknown, game: GameState = kept()): unknown => ({ ...game, loadoutRecords });
  const R = (flown: number, won: number, kills: number): ServiceRecord => ({ flown, won, kills });

  test('nothing at all, as every game kept before there were records; or a list of records and nothing', () => {
    expect(isValidState(kept(), CATALOG)).toBe(true);
    expect(isValidState(noteSortie(kept(), 2, true, 3), CATALOG)).toBe(true);
    for (const list of [[], [null], [null, null, R(3, 2, 7)], Array.from({ length: LOADOUT_SLOTS }, () => R(1, 1, 0)), [null, null, R(0, 0, 0)], [null, null, R(5, 0, 0)], [null, null, R(5, 5, 99999)]]) {
      expect(isValidState(withRecords(list), CATALOG), JSON.stringify(list)).toBe(true);
    }
  });

  test('not a list longer than the places, with anything in it that is no record, or anything that is no list', () => {
    const odd = [
      Array.from({ length: LOADOUT_SLOTS + 1 }, () => null), [R(-1, 0, 0)], [R(1, -1, 0)], [R(1, 0, -1)], [R(1.5, 1, 0)], [R(1, 0.5, 0)], [R(1, 0, 0.5)],
      [R(1, 2, 0)], [{ flown: 1, won: 1 }], [{ flown: '1', won: 0, kills: 0 }], [7], ['OWL'], [[1, 1, 1]], [undefined], 'none', {}, { 2: R(1, 1, 1) }, 7, null, true,
    ];
    for (const list of odd) expect(isValidState(withRecords(list), CATALOG), JSON.stringify(list)).toBe(false);
  });

  test('a record against an empty place is opened, read as none, and gone once a build is saved there', () => {
    const stale = withRecords([{ flown: 9, won: 9, kills: 9 }, null, { flown: 1, won: 1, kills: 2 }]) as GameState;
    expect(isValidState(stale, CATALOG)).toBe(true);
    expect(savedBuilds(stale)[0]).toBeNull();
    expect(savedRecords(stale)).toEqual(records({ 2: { flown: 1, won: 1, kills: 2 } }));
    const saved = saveLoadout({ ...stale, build: OTHER }, 0);
    expect(savedRecords(saved)).toEqual(records({ 0: NOTHING, 2: { flown: 1, won: 1, kills: 2 } }));
    expect(saved.loadoutRecords).toEqual(records({ 2: { flown: 1, won: 1, kills: 2 } }));
  });

  test('a game kept when there were three places counts for its third, and for the fifth it never had', () => {
    const old = { ...fresh(), loadouts: [null, null, { ...STARTER_BUILD }] } as GameState;
    expect(isValidState(old, CATALOG)).toBe(true);
    expect(savedRecords(old)).toEqual(records({ 2: NOTHING }));
    const third = noteSortie(old, 2, true, 2);
    expect(savedRecords(third)).toEqual(records({ 2: { flown: 1, won: 1, kills: 2 } }));
    const fifth = noteSortie(saveLoadout({ ...third, build: OTHER, inventory: { ...third.inventory, 'wpn-arc-pistol': 1 } }, 4), 4, false, 1);
    expect(savedRecords(fifth)).toEqual(records({ 2: { flown: 1, won: 1, kills: 2 }, 4: { flown: 1, won: 0, kills: 1 } }));
    expect(isValidState(fifth, CATALOG)).toBe(true);
  });
});
