import { ARCHETYPES, adviceFor, followAdvice } from '../../src/core/archetype';
import { startNewCycle } from '../../src/core/campaign';
import {
  LOADOUT_SLOTS, changedFrom, clearLoadout, equip, fitBuild, isValidState, loadLoadout, machineAt, nameLoadout, nameOfBuild, newGame, noteFlight,
  sameBuild, saveLoadout, savedBuilds, savedNames, savedRecords, type GameState,
} from '../../src/core/game';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import type { Build } from '../../src/core/types';
import { MISSIONS } from '../../src/content/missions';
import { CATALOG, STARTER_BUILD } from '../../src/content/parts';
import { beforeMachines } from '../helpers/builds';

/**
 * The machine on the floor: which saved build the build on the floor came from, kept with the game. Where it is
 * set and forgotten, what it means for the place a build goes by, when the floor build has left it, and what a
 * kept game may say of it.
 */
const PISTOL = 'wpn-arc-pistol';
const RIFLE = STARTER_BUILD.rightHand!;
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
    expect(changedFrom(game)).toBeNull();
  });

  test('saving a build that is nobody\'s makes it the machine of that place, and loading a saved build does', () => {
    const saved = saveLoadout(fresh(), 2);
    expect(saved.machine).toBe(2);
    // A machine that has been changed, saved into another place: it is that place's from there on.
    const two = saveLoadout(rearmed(saved), 5);
    expect(two.machine).toBe(5);
    expect(loadLoadout(two, 2, CATALOG).machine).toBe(2);
    expect(loadLoadout(two, 2, CATALOG).build).toEqual(STARTER_BUILD);
    // And saved over itself, changed, it is still the place it was.
    expect(saveLoadout(rearmed(saved), 2).machine).toBe(2);
  });

  test('a copy kept in another place takes nothing from the machine the pilot is in', () => {
    const owl = noteFlight(nameLoadout(saveLoadout(fresh(), 2), 2, 'OWL'), 2, true, 3);
    const copied = saveLoadout(owl, 4);
    expect(savedBuilds(copied)[4]).toEqual(STARTER_BUILD);
    // It is still OWL on the floor: by its name, and where its flights are counted.
    expect(copied.machine).toBe(2);
    expect([machineAt(copied, copied.build), nameOfBuild(copied, copied.build), changedFrom(copied)]).toEqual([2, 'OWL', null]);
    // The copy is a machine of its own once the pilot loads it.
    expect(loadLoadout(copied, 4, CATALOG).machine).toBe(4);
    expect(nameOfBuild(loadLoadout(copied, 4, CATALOG), STARTER_BUILD)).toBeNull();
    // (The first place is a place like any other: a copy of its machine does not take the machine from it.)
    expect(saveLoadout(saveLoadout(fresh(), 0), 3).machine).toBe(0);
    // A game kept before machines were, with the build of the third place on the floor: a copy does not move it either.
    expect(saveLoadout(beforeMachines(owl), 4).machine).toBe(2);
    // (And a game whose word of a machine is a place that holds another build: the place the floor build goes by.)
    const stale: GameState = { ...saveLoadout(rearmed(owl), 5), build: { ...STARTER_BUILD } };
    expect(stale.machine).toBe(5);
    expect(saveLoadout(stale, 6).machine).toBe(2);
  });

  test('clearing that place forgets it; clearing another does not', () => {
    const two = saveLoadout(rearmed(saveLoadout(fresh(), 2)), 5);
    expect(two.machine).toBe(5);
    const cleared = clearLoadout(two, 5);
    expect(Object.hasOwn(cleared, 'machine')).toBe(false);
    expect(clearLoadout(two, 2).machine).toBe(5);
    // A machine that has been changed, and its place cleared: the build on the floor is nobody's.
    const changed = equip(two, 'leftHand', RIFLE, CATALOG);
    expect(changedFrom(changed)).toBe(5);
    expect([Object.hasOwn(clearLoadout(changed, 5), 'machine'), changedFrom(clearLoadout(changed, 5))]).toEqual([false, null]);
    expect(changedFrom(clearLoadout(changed, 2))).toBe(5);
  });

  test('clearing the machine\'s place while another holds the same parts: that one is the machine', () => {
    const twins = loadLoadout(saveLoadout(saveLoadout(fresh(), 1), 4), 4, CATALOG);
    expect(twins.machine).toBe(4);
    const cleared = clearLoadout(twins, 4);
    expect([cleared.machine, machineAt(cleared, cleared.build)]).toEqual([1, 1]);
    // And a change after that is a change of it.
    expect(changedFrom(rearmed(cleared))).toBe(1);
  });

  test('a later telling keeps it', () => {
    const saved = { ...saveLoadout(fresh(), 2), completed: MISSIONS.map((mission) => mission.id) };
    expect(startNewCycle(saved, MISSIONS).machine).toBe(2);
  });
});

describe('the place a build goes by, with a machine on the floor', () => {
  test('two places hold the same parts: the one that was loaded is the machine, named or not', () => {
    // The second and the fifth place hold the starter's build, and the fifth was loaded last.
    const two = loadLoadout(saveLoadout(saveLoadout(fresh(), 1), 4), 4, CATALOG);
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
    const none = beforeMachines(nameLoadout(saveLoadout(saveLoadout(fresh(), 1), 4), 4, 'LATER'));
    expect(machineAt(none, STARTER_BUILD)).toBe(4);
    expect(machineAt(beforeMachines(saveLoadout(saveLoadout(fresh(), 1), 4)), STARTER_BUILD)).toBe(1);
  });
});

describe('a machine that has been changed since it was saved', () => {
  test('one part changed: the build on the floor has left the place it came from', () => {
    const saved = saveLoadout(fresh(), 2);
    expect(changedFrom(saved)).toBeNull();
    const changed = rearmed(saved);
    expect(changed.machine).toBe(2);
    expect(changedFrom(changed)).toBe(2);
    // It goes by no place, has no name, and what it flies is counted for nobody.
    expect(machineAt(changed, changed.build)).toBe(-1);
    expect(nameOfBuild(nameLoadout(changed, 2, 'OWL'), changed.build)).toBeNull();
    // Put back as it was, it is the machine again; saved over the place, it is the machine as it is now.
    const back = equip(changed, 'rightHand', RIFLE, CATALOG);
    expect([back.machine, changedFrom(back)]).toEqual([2, null]);
    const kept = saveLoadout(changed, 2);
    expect(changedFrom(kept)).toBeNull();
    expect(machineAt(kept, kept.build)).toBe(2);
  });

  test('not when some place holds the build on the floor part for part: that is another machine, not this one changed', () => {
    // The pistol's build is kept in the fifth place; the floor came from the third and now equals the fifth.
    const two = loadLoadout(saveLoadout(rearmed(saveLoadout(fresh(), 2)), 4), 2, CATALOG);
    expect(two.machine).toBe(2);
    const other = rearmed(two);
    expect(changedFrom(other)).toBeNull();
    expect(machineAt(other, other.build)).toBe(4);
    // And it is that machine from there on: a further change is a change of the fifth place's, not of the third's.
    expect(other.machine).toBe(4);
    const further = equip(other, 'leftHand', RIFLE, CATALOG);
    expect(machineAt(further, further.build)).toBe(-1);
    expect([further.machine, changedFrom(further)]).toEqual([4, 4]);
  });

  test('not when the place it came from holds nothing any more, or the game keeps no machine', () => {
    const changed = rearmed(saveLoadout(fresh(), 2));
    expect(changedFrom(clearLoadout(changed, 2))).toBeNull();
    expect(changedFrom(beforeMachines(changed))).toBeNull();
    // (A place written by hand to hold nothing, with the machine still pointing at it.)
    expect(changedFrom({ ...changed, loadouts: changed.loadouts.map(() => null) })).toBeNull();
  });
});

describe('a part changed takes the machine along, by whatever road the build came to the floor', () => {
  test('a game kept before machines were, with a kept build on the floor: its first change is a change of that place\'s', () => {
    const before = beforeMachines(nameLoadout(saveLoadout(fresh(), 2), 2, 'OWL'));
    expect(Object.hasOwn(before, 'machine')).toBe(false);
    const changed = rearmed(before);
    expect([changed.machine, changedFrom(changed)]).toEqual([2, 2]);
    // Nothing else of the game is touched by it.
    const { machine: _two, build: _now, ...rest } = changed;
    const { build: _was, ...same } = before;
    expect(rest).toEqual(same);
  });

  test('a whole build that came to the floor with no word of a place, which a place holds: the change is that place\'s', () => {
    // The third place holds the starter's build and the fifth the pistol's; the fifth was saved last and is the machine.
    const two = saveLoadout(rearmed(saveLoadout(fresh(), 2)), 4);
    expect(two.machine).toBe(4);
    // (A kept game written by hand, or by a rule that does not know of machines: the whole build, and the old word.)
    const fitted: GameState = { ...two, build: { ...STARTER_BUILD } };
    expect([fitted.machine, machineAt(fitted, fitted.build), changedFrom(fitted)]).toEqual([4, 2, null]);
    const changed = equip(fitted, 'leftHand', PISTOL, CATALOG);
    expect(machineAt(changed, changed.build)).toBe(-1);
    expect([changed.machine, changedFrom(changed)]).toEqual([2, 2]);
  });

  test('the same parts in two places: the change is of the one that was loaded', () => {
    const twins = saveLoadout(saveLoadout(fresh(), 1), 4);
    expect([changedFrom(rearmed(twins)), changedFrom(rearmed(loadLoadout(twins, 4, CATALOG)))]).toEqual([1, 4]);
    // With no word of a machine it is the place a build goes by: the one with a name, else the first.
    expect(changedFrom(rearmed(beforeMachines(twins)))).toBe(1);
    expect(changedFrom(rearmed(beforeMachines(nameLoadout(twins, 4, 'LATER'))))).toBe(4);
  });

  test('a build that no place holds stays nobody\'s through a change: a new pilot\'s, and one fitted whole', () => {
    const loose = rearmed(fresh());
    expect(Object.hasOwn(loose, 'machine')).toBe(false);
    expect(changedFrom(loose)).toBeNull();
    // Fitted whole in place of a saved machine: nobody's, and a further change of it is still nobody's.
    const whole = fitBuild(saveLoadout(fresh(), 2), OTHER);
    const further = equip(whole, 'leftHand', RIFLE, CATALOG);
    expect(Object.hasOwn(further, 'machine')).toBe(false);
    expect(changedFrom(further)).toBeNull();
    // Changed by hand into what a place holds, it is that machine, and a change after that is a change of it.
    const again = equip(whole, 'rightHand', RIFLE, CATALOG);
    expect([again.machine, changedFrom(again)]).toEqual([2, null]);
    expect(changedFrom(rearmed(again))).toBe(2);
  });
});

describe('a whole build put on the floor in place of the one that stood there', () => {
  test('one that a place holds is that place\'s machine: the place the game last knew, where it holds it, else the one a build goes by', () => {
    // The third place holds the starter's build and the fifth the pistol's, which is on the floor.
    const two = saveLoadout(rearmed(saveLoadout(fresh(), 2)), 4);
    const fitted = fitBuild(two, STARTER_BUILD);
    expect(fitted.build).toEqual(STARTER_BUILD);
    expect(fitted.build).not.toBe(STARTER_BUILD);
    expect([fitted.machine, changedFrom(fitted)]).toEqual([2, null]);
    // The build that is on the floor already, fitted again: nothing moves.
    expect(fitBuild(two, OTHER).machine).toBe(4);
    // The same parts in two places: the one the game last knew stays, and with no word of one it is the first with a name.
    const twins = nameLoadout(saveLoadout(loadLoadout(saveLoadout(saveLoadout(fresh(), 1), 4), 4, CATALOG), 4), 1, 'FIRST');
    expect(twins.machine).toBe(4);
    expect(fitBuild(rearmed(twins), STARTER_BUILD).machine).toBe(4);
    expect(fitBuild(beforeMachines(rearmed(twins)), STARTER_BUILD).machine).toBe(1);
  });

  test('one that no place holds is nobody\'s: it is not the machine that stood there before, changed', () => {
    const owl = nameLoadout(saveLoadout(fresh(), 2), 2, 'OWL');
    const fitted = fitBuild(owl, OTHER);
    expect(fitted.build).toEqual(OTHER);
    expect([Object.hasOwn(fitted, 'machine'), changedFrom(fitted), machineAt(fitted, fitted.build)]).toEqual([false, null, -1]);
    // Nothing else of the game is touched, and what is saved stays as it was.
    const { build: _now, ...rest } = fitted;
    const { build: _was, machine: _two, ...same } = owl;
    expect(rest).toEqual(same);
  });
});

describe('the class page\'s build, bought and fitted', () => {
  const late = (kind: (typeof ARCHETYPES)[number]) => ARCHETYPE_BUILDS[kind].late;
  /** A pilot with money for anything, the late build of each class kept in the place of its class, and one of them on the floor. */
  const hangar = (floor: (typeof ARCHETYPES)[number]): GameState => {
    let game: GameState = { ...newGame(CATALOG, STARTER_BUILD), credits: 9_000_000 };
    for (const [place, kind] of ARCHETYPES.entries()) {
      const fitted = followAdvice(game, adviceFor(game, [late(kind)], () => true, CATALOG), CATALOG)!;
      expect(sameBuild(fitted.build, late(kind))).toBe(true);
      game = saveLoadout(fitted, place);
    }
    return loadLoadout(game, ARCHETYPES.indexOf(floor), CATALOG);
  };
  const advised = (game: GameState, build: Parameters<typeof adviceFor>[1][number]) => adviceFor(game, [build], () => true, CATALOG);

  test('with every place full, a build that none of them holds is nobody\'s: the named machine it replaced is not called changed', () => {
    const kestrels = ARCHETYPES.indexOf('allrounder');
    const start = nameLoadout(hangar('allrounder'), kestrels, 'KESTREL');
    expect(start.machine).toBe(kestrels);
    expect(savedBuilds(start).every((build) => build !== null)).toBe(true);
    // The lancer's build of the middle of the war: no place holds it.
    const mid = ARCHETYPE_BUILDS.lancer.war;
    expect(machineAt(start, mid)).toBe(-1);
    const fitted = followAdvice(start, advised(start, mid), CATALOG)!;
    expect(sameBuild(fitted.build, mid)).toBe(true);
    expect([Object.hasOwn(fitted, 'machine'), changedFrom(fitted)]).toEqual([false, null]);
    // What is saved is as it was, name and all.
    expect([savedBuilds(fitted), savedNames(fitted)]).toEqual([savedBuilds(start), savedNames(start)]);
  });

  test('a build that a place holds already is that place\'s machine; and with that place cleared afterwards it is nobody\'s', () => {
    const kestrels = ARCHETYPES.indexOf('allrounder');
    const lancers = ARCHETYPES.indexOf('lancer');
    const start = nameLoadout(hangar('allrounder'), kestrels, 'KESTREL');
    const fitted = followAdvice(start, advised(start, late('lancer')), CATALOG)!;
    expect(sameBuild(fitted.build, late('lancer'))).toBe(true);
    expect([fitted.machine, changedFrom(fitted)]).toEqual([lancers, null]);
    const cleared = clearLoadout(fitted, lancers);
    expect([Object.hasOwn(cleared, 'machine'), changedFrom(cleared)]).toEqual([false, null]);
    expect(savedNames(cleared)[kestrels]).toBe('KESTREL');
  });

  test('with a place free it is saved there, and that place is its machine', () => {
    const start = nameLoadout(saveLoadout({ ...newGame(CATALOG, STARTER_BUILD), credits: 9_000_000 }, 0), 0, 'KESTREL');
    const fitted = followAdvice(start, advised(start, late('lancer')), CATALOG)!;
    expect(savedBuilds(fitted)[1]).toEqual(late('lancer'));
    expect([fitted.machine, changedFrom(fitted), savedNames(fitted)[0]]).toEqual([1, null, 'KESTREL']);
  });

  test('the first place is a place like any other', () => {
    // Kept before machines were: the starter's build in the first place, and on the floor.
    const before = beforeMachines(saveLoadout(fresh(), 0));
    const changed = rearmed(before);
    expect([changed.machine, changedFrom(changed)]).toEqual([0, 0]);
    // The pistol's build is kept in the third place and is the machine; the weapon changed back makes it the first's.
    const two = saveLoadout(rearmed(saveLoadout(fresh(), 0)), 2);
    expect(two.machine).toBe(2);
    const back = equip(two, 'rightHand', RIFLE, CATALOG);
    expect([back.machine, changedFrom(back)]).toEqual([0, null]);
    // And while the game's word is still the third place, a floor build that the first holds is not the third's, changed.
    expect(changedFrom({ ...two, build: { ...STARTER_BUILD } })).toBeNull();
  });

  test('a part taken off is a change like any other', () => {
    const armed = saveLoadout(equip(fresh(), 'leftHand', PISTOL, CATALOG), 3);
    const bare = equip(armed, 'leftHand', null, CATALOG);
    expect(bare.build).toEqual(STARTER_BUILD);
    expect([bare.machine, changedFrom(bare)]).toEqual([3, 3]);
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

  test('a place there is none of, which no kept game may say, is read as no machine and stops nothing', () => {
    const saved = saveLoadout(fresh(), 2);
    for (const odd of [-1, LOADOUT_SLOTS, 99, 2.5]) {
      const state: GameState = { ...saved, machine: odd };
      expect(isValidState(state, CATALOG), String(odd)).toBe(false);
      expect([machineAt(state, STARTER_BUILD), changedFrom(state)], String(odd)).toEqual([2, null]);
      // Changed, it is the machine of the place that did hold it; and a changed build with such a word is nobody's.
      expect(changedFrom(rearmed(state)), String(odd)).toBe(2);
      expect(changedFrom({ ...rearmed(saved), machine: odd }), String(odd)).toBeNull();
    }
  });

  test('a place that holds nothing is opened, and read as no machine', () => {
    const stale = withMachine(5) as GameState;
    expect(isValidState(stale, CATALOG)).toBe(true);
    expect(changedFrom(stale)).toBeNull();
    expect(machineAt(stale, STARTER_BUILD)).toBe(2);
    // Changed, it is the machine of the place that did hold it: the word of a place that holds nothing is not gone by.
    expect([rearmed(stale).machine, changedFrom(rearmed(stale))]).toEqual([2, 2]);
  });
});
