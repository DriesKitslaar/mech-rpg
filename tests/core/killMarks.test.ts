import {
  KILLS_MAX, LOADOUT_SLOTS, KILL_MARKS_AT, clearLoadout, equip, fitBuild, loadLoadout, killMarksEarned, killMarksFor, nameLoadout, newGame, noteFlight, plateOf, saveLoadout,
  savedRecords, type GameState, type ServiceRecord,
} from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { CATALOG, STARTER_BUILD } from '../../src/content/parts';
import { beforeMachines } from '../helpers/builds';

/**
 * Kill marks: what a saved build has destroyed, counted off at five fixed counts. Read from the record the build
 * already keeps; nothing of them is kept with the game.
 */
const PISTOL = 'wpn-arc-pistol';
const OTHER: Build = { ...STARTER_BUILD, rightHand: PISTOL };
const fresh = (): GameState => {
  const game = newGame(CATALOG, STARTER_BUILD);
  return { ...game, inventory: { ...game.inventory, [PISTOL]: 1 } };
};
/** The game with the records of its places as given: the rest of what a record says is made to fit. */
const flown = (game: GameState, kills: Record<number, number>): GameState => ({
  ...game,
  loadoutRecords: Array.from({ length: LOADOUT_SLOTS }, (_, i): ServiceRecord | null => (kills[i] === undefined ? null : { flown: 40, won: 30, kills: kills[i] })),
});

describe('the counts a mark is earned at', () => {
  test('five of them, and what they are', () => {
    expect(KILL_MARKS_AT).toEqual([10, 25, 50, 100, 250]);
  });

  test('a mark for every count reached: none short of ten, and no sixth', () => {
    const marks = (kills: number[]): number[] => kills.map(killMarksFor);
    expect(marks([0, 1, 9])).toEqual([0, 0, 0]);
    expect(marks([10, 11, 24])).toEqual([1, 1, 1]);
    expect(marks([25, 49])).toEqual([2, 2]);
    expect(marks([50, 99])).toEqual([3, 3]);
    expect(marks([100, 249])).toEqual([4, 4]);
    expect(marks([250, 251, 5000, KILLS_MAX])).toEqual([5, 5, 5, 5]);
    // What is no count is worth none.
    expect(marks([-10, Number.NaN])).toEqual([0, 0]);
  });
});

describe('the marks earned between one telling of a game and the next', () => {
  const kept = nameLoadout(saveLoadout(fresh(), 2), 2, 'OWL');

  test('a contract that takes a machine to a count: that place, the mark, and the count it stands for', () => {
    const before = flown(kept, { 2: 9 });
    const after = noteFlight(before, 2, true, 1);
    expect(savedRecords(after)[2]!.kills).toBe(10);
    expect(killMarksEarned(before, after)).toEqual([{ place: 2, mark: 1, at: 10 }]);
    // One short of the next, and at it.
    expect(killMarksEarned(flown(kept, { 2: 23 }), flown(kept, { 2: 24 }))).toEqual([]);
    expect(killMarksEarned(flown(kept, { 2: 24 }), flown(kept, { 2: 25 }))).toEqual([{ place: 2, mark: 2, at: 25 }]);
    expect(killMarksEarned(flown(kept, { 2: 249 }), flown(kept, { 2: 252 }))).toEqual([{ place: 2, mark: 5, at: 250 }]);
  });

  test('past two counts in one contract: one mark is said, the higher', () => {
    expect(killMarksEarned(flown(kept, { 2: 9 }), flown(kept, { 2: 30 }))).toEqual([{ place: 2, mark: 2, at: 25 }]);
  });

  test('nothing where no count was reached, where the game is the same, or where there are no records at all', () => {
    const before = flown(kept, { 2: 12 });
    expect(killMarksEarned(before, noteFlight(before, 2, true, 3))).toEqual([]);
    expect(killMarksEarned(before, before)).toEqual([]);
    expect(killMarksEarned(kept, kept)).toEqual([]);
    // Past the last count there is nothing more to earn.
    expect(killMarksEarned(flown(kept, { 2: 250 }), flown(kept, { 2: 9000 }))).toEqual([]);
  });

  test('each place for itself, in the order of the places', () => {
    const two = saveLoadout(equip(kept, 'rightHand', PISTOL, CATALOG), 5);
    const before = flown(two, { 2: 49, 5: 99 });
    const after = flown(two, { 2: 50, 5: 100 });
    expect(killMarksEarned(before, after)).toEqual([{ place: 2, mark: 3, at: 50 }, { place: 5, mark: 4, at: 100 }]);
    expect(killMarksEarned(before, flown(two, { 2: 49, 5: 100 }))).toEqual([{ place: 5, mark: 4, at: 100 }]);
  });

  test('a place cleared, or cleared and saved to again, has earned nothing; a build saved over keeps its count and earns nothing by it', () => {
    const before = flown(kept, { 2: 60 });
    expect(killMarksEarned(before, clearLoadout(before, 2))).toEqual([]);
    expect(killMarksEarned(before, saveLoadout(clearLoadout(before, 2), 2))).toEqual([]);
    const over = saveLoadout(equip(before, 'rightHand', PISTOL, CATALOG), 2);
    expect(savedRecords(over)[2]!.kills).toBe(60);
    expect(killMarksEarned(before, over)).toEqual([]);
    // And a record that stands against an empty place is no machine's.
    expect(killMarksEarned(kept, { ...clearLoadout(kept, 2), loadoutRecords: [null, null, { flown: 1, won: 1, kills: 300 }] })).toEqual([]);
  });
});

describe('what the plate says of the build on the floor', () => {
  test('a named machine: its place, its name, that it is as it was saved, and its marks', () => {
    const owl = flown(nameLoadout(saveLoadout(fresh(), 2), 2, 'OWL'), { 2: 60 });
    expect(plateOf(owl)).toEqual({ place: 2, name: 'OWL', changed: false, killMarks: 3 });
    expect(plateOf(flown(owl, { 2: 0 }))).toEqual({ place: 2, name: 'OWL', changed: false, killMarks: 0 });
  });

  test('a place with no name, and a machine that has flown nothing', () => {
    expect(plateOf(saveLoadout(fresh(), 4))).toEqual({ place: 4, name: null, changed: false, killMarks: 0 });
  });

  test('a machine that has been changed: still that place\'s, with its marks', () => {
    const owl = flown(nameLoadout(saveLoadout(fresh(), 2), 2, 'OWL'), { 2: 110 });
    expect(plateOf(equip(owl, 'rightHand', PISTOL, CATALOG))).toEqual({ place: 2, name: 'OWL', changed: true, killMarks: 4 });
  });

  test('a build that is nobody\'s has no plate', () => {
    expect(plateOf(fresh())).toBeNull();
    expect(plateOf(equip(fresh(), 'rightHand', PISTOL, CATALOG))).toBeNull();
    const owl = nameLoadout(saveLoadout(fresh(), 2), 2, 'OWL');
    expect(plateOf(clearLoadout(equip(owl, 'rightHand', PISTOL, CATALOG), 2))).toBeNull();
  });

  test('the same parts in two places: the one that was loaded, with its own marks', () => {
    const twins = flown(nameLoadout(nameLoadout(saveLoadout(saveLoadout(fresh(), 1), 4), 1, 'FIRST'), 4, 'LATER'), { 1: 30, 4: 260 });
    expect(plateOf(twins)).toEqual({ place: 1, name: 'FIRST', changed: false, killMarks: 2 });
    expect(plateOf(loadLoadout(twins, 4, CATALOG))).toEqual({ place: 4, name: 'LATER', changed: false, killMarks: 5 });
    // A game kept before machines were goes by the first under a name.
    expect(plateOf(beforeMachines(twins))).toEqual({ place: 1, name: 'FIRST', changed: false, killMarks: 2 });
    // Another build fitted whole, which neither holds: nobody's.
    expect(plateOf(fitBuild(twins, OTHER))).toBeNull();
  });
});
