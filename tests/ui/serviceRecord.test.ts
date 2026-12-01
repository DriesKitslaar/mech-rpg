import { validatePlayerBuild } from '../../src/core/build';
import { LOADOUT_SLOTS, nameLoadout, savedRecords, type GameState, type ServiceRecord } from '../../src/core/game';
import type { Build } from '../../src/core/types';
import '../../src/content/nl';
import { CATALOG, SHOP_PARTS, STARTER_BUILD } from '../../src/content/parts';
import { SCENES } from '../../src/content/scenes';
import type { App } from '../../src/ui/app';
import { JUGGERNAUT, accept, done, finishMission, inHub, press, retreat, savedGame, select, snap, strong, type Store } from '../helpers/app';
import { wearing } from '../helpers/builds';

/**
 * What a saved build has flown, as the game keeps it: a contract booked in the pilot's own machine is counted for
 * the place that machine is kept in, and for no other.
 */
const NOTHING: ServiceRecord = { flown: 0, won: 0, kills: 0 };
const records = (given: Record<number, ServiceRecord>): (ServiceRecord | null)[] => Array.from({ length: LOADOUT_SLOTS }, (_, i) => given[i] ?? null);
/** A pilot past the introductions, every page of story read, in the juggernaut with nothing saved. */
function pilot(extra: Partial<GameState> = {}): GameState {
  return { ...strong(done('intro-1', 'intro-2')), scenes: SCENES.map((scene) => scene.id), lessons: ['momentum', 'rout'], ...extra };
}
/** The same pilot with builds in places, as given: the juggernaut is on the floor. */
const keeping = (builds: Record<number, Build>, extra: Partial<GameState> = {}): GameState =>
  pilot({ loadouts: Array.from({ length: LOADOUT_SLOTS }, (_, i) => builds[i] ?? null), ...extra });
const kept = (store: Store): (ServiceRecord | null)[] => savedRecords(savedGame(store));
const reported = (app: App): (ServiceRecord | null)[] | null => (snap(app) as unknown as { records: (ServiceRecord | null)[] | null }).records;
type Chosen = { slot: number | null };
const chosen = (app: App): Chosen => (snap(app).briefing as unknown as { build: Chosen }).build;
/** The patrol's briefing, with the build of a saved place turned to. */
function turnedTo(app: App, place: number): void {
  select(app, 'contracts');
  select(app, 'patrol');
  for (let i = 0; i < 8 && snap(app).menu.items[snap(app).menu.cursor]?.id !== 'build'; i++) press(app, 'down');
  for (let i = 0; i < LOADOUT_SLOTS + 1 && chosen(app).slot !== place; i++) press(app, 'right');
  expect(chosen(app).slot).toBe(place);
}

describe('a contract is counted for the machine that flew it', () => {
  test('a patrol won in a saved build on the floor: one flown, one won and what it destroyed, kept on the device', () => {
    const { app, store } = inHub(keeping({ 2: JUGGERNAUT }));
    expect(reported(app)).toEqual(records({ 2: NOTHING }));
    const before = savedGame(store).stats.kills;
    accept(app, 'patrol');
    finishMission(app);
    expect(snap(app).settlement).toMatchObject({ won: true });
    const kills = savedGame(store).stats.kills - before;
    expect(kills).toBeGreaterThan(0);
    expect(kept(store)).toEqual(records({ 2: { flown: 1, won: 1, kills } }));
    expect(reported(app)).toEqual(kept(store));
    // And the next one adds to it.
    press(app, 'confirm');
    accept(app, 'patrol');
    finishMission(app);
    expect(kept(store)[2]).toEqual({ flown: 2, won: 2, kills: savedGame(store).stats.kills - before });
  });

  test('a contract walked away from is flown and not won', () => {
    const { app, store } = inHub(keeping({ 2: JUGGERNAUT }));
    accept(app, 'patrol');
    retreat(app);
    expect(snap(app).settlement).toMatchObject({ won: false });
    expect(kept(store)).toEqual(records({ 2: { flown: 1, won: 0, kills: savedGame(store).stats.kills } }));
  });

  test('a saved build turned to at the briefing is counted in its own place, though another place holds the same parts', () => {
    // The fifth and the sixth place hold the starter's build; the juggernaut on the floor is kept in the third.
    const { app, store } = inHub(keeping({ 2: JUGGERNAUT, 4: STARTER_BUILD, 5: STARTER_BUILD }));
    turnedTo(app, 5);
    select(app, 'accept');
    retreat(app);
    expect(kept(store)).toEqual(records({ 2: NOTHING, 4: NOTHING, 5: { flown: 1, won: 0, kills: savedGame(store).stats.kills } }));
    expect(savedGame(store).build).toEqual(STARTER_BUILD);
  });

  test('a build on the floor that two places hold is counted once: where the machine goes by', () => {
    const twice = keeping({ 1: JUGGERNAUT, 2: JUGGERNAUT });
    const first = inHub(twice);
    accept(first.app, 'patrol');
    retreat(first.app);
    expect(kept(first.store).map((record) => record?.flown ?? null)).toEqual([null, 1, 0, null, null, null, null]);
    // The later place has a name: the machine goes by it, and its flights are counted there.
    const named = inHub(nameLoadout(twice, 2, 'OWL'));
    accept(named.app, 'patrol');
    retreat(named.app);
    expect(kept(named.store).map((record) => record?.flown ?? null)).toEqual([null, 0, 1, null, null, null, null]);
  });

  test('a build that no place holds is counted nowhere, and no list of records is begun', () => {
    const { app, store } = inHub(keeping({ 4: STARTER_BUILD }));
    accept(app, 'patrol');
    finishMission(app);
    expect(kept(store)).toEqual(records({ 4: NOTHING }));
    expect(savedGame(store).loadoutRecords).toBeUndefined();
  });
});

describe('what is not a contract flown in the machine', () => {
  test('a drill, and a spar on the range, count for nobody', () => {
    const drill = inHub(keeping({ 2: JUGGERNAUT }));
    select(drill.app, 'training');
    select(drill.app, 'drill-aim');
    select(drill.app, 'accept');
    expect(snap(drill.app)).toMatchObject({ screen: 'battle', battle: { mission: 'drill-aim' } });
    retreat(drill.app);
    expect(kept(drill.store)).toEqual(records({ 2: NOTHING }));
    expect(savedGame(drill.store).loadoutRecords).toBeUndefined();
    // The range: the juggernaut on the floor against its own saved copy.
    const range = inHub(keeping({ 2: JUGGERNAUT }));
    select(range.app, 'training');
    press(range.app, 'next');
    select(range.app, 'spar-2');
    select(range.app, 'accept');
    expect(snap(range.app)).toMatchObject({ screen: 'battle', battle: { mission: 'range-spar-2' } });
    retreat(range.app);
    expect(kept(range.store)).toEqual(records({ 2: NOTHING }));
    expect(savedGame(range.store).loadoutRecords).toBeUndefined();
  });

  test('a patrol in the lent frame counts for nobody: not for the build on the floor, not for a saved build of the lent parts', () => {
    const heavy = SHOP_PARTS.find((part) => part.kind === 'core' && validatePlayerBuild({ ...STARTER_BUILD, core: part.id }, CATALOG).includes('overweight'))!;
    const grounded: Build = { ...STARTER_BUILD, core: heavy.id };
    // The pilot's own, which cannot deploy, is kept in the first place; a build of the lent frame's parts in the second.
    const { app, store } = inHub({ ...wearing(pilot(), grounded), loadouts: [grounded, STARTER_BUILD, null, null, null, null, null] });
    select(app, 'contracts');
    select(app, 'patrol');
    expect(snap(app).briefing).toMatchObject({ mission: 'patrol', lent: true });
    select(app, 'accept');
    retreat(app);
    expect(kept(store)).toEqual(records({ 0: NOTHING, 1: NOTHING }));
    expect(savedGame(store).loadoutRecords).toBeUndefined();
  });
});
