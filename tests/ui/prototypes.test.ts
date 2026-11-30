import { archetypeOf } from '../../src/core/archetype';
import type { Mission } from '../../src/core/campaign';
import type { Settlement } from '../../src/core/economy';
import type { GameState } from '../../src/core/game';
import { provedAs, proving } from '../../src/core/prototypes';
import { setLanguage } from '../../src/content/language';
import '../../src/content/nl';
import { CATALOG } from '../../src/content/parts';
import type { App } from '../../src/ui/app';
import { done, finishMission, inHub, retreat, savedGame, snap, strong } from '../helpers/app';

afterEach(() => setLanguage('en'));

/** A pilot past the introductions with a machine that wins, early enough on the board that the test pilot wins any terms. */
const pilot = (more: Partial<GameState> = {}): GameState => ({
  ...strong(done('intro-1', 'intro-2')), scenes: ['act-1', 'talk-kite'], choices: { kite: 'pass' }, battlesWon: 5, credits: 60_000, ...more,
});
const open = (app: App): Mission[] => app.missions().filter((mission) => mission.id.startsWith('open-'));
const light = (app: App): Mission => open(app)[0];
const bill = (app: App): Settlement & { won: boolean } => snap(app).settlement as unknown as Settlement;

describe('a contract won on raised terms is written down for the class it was flown in', () => {
  test('for its level, and in the total', () => {
    for (const level of [1, 2, 3]) {
      const { app, store } = inHub(pilot());
      const kind = archetypeOf(savedGame(store).build, CATALOG);
      app.startMission(light(app).id, false, null, false, null, level);
      finishMission(app);
      expect(bill(app).won, String(level)).toBe(true);
      const after = savedGame(store);
      expect(after.proved, String(level)).toEqual({ [kind]: level });
      expect(provedAs(after, kind)).toBe(level);
      expect(proving(after)).toBe(level);
    }
  });

  test('one after another they add up, each for the class of the build it was flown in', () => {
    const { app, store } = inHub(pilot({ proved: { bastion: 4 }, raised: [4, 0, 0] }));
    const kind = archetypeOf(savedGame(store).build, CATALOG);
    expect(kind).not.toBe('bastion');
    app.startMission(light(app).id, false, null, false, null, 2);
    finishMission(app);
    expect(bill(app).won).toBe(true);
    const after = savedGame(store);
    expect(after.proved).toEqual({ bastion: 4, [kind]: 2 });
    expect(proving(after)).toBe(4 + 2);
  });

  test('lost or walked away from, it counts nothing', () => {
    const { app, store } = inHub(pilot());
    app.startMission(light(app).id, false, null, false, null, 2);
    retreat(app);
    expect(bill(app).won).toBe(false);
    expect(savedGame(store).proved).toBeUndefined();
    expect(proving(savedGame(store))).toBe(0);
  });

  test('on the terms it was offered on, it counts nothing', () => {
    const { app, store } = inHub(pilot());
    app.startMission(light(app).id);
    finishMission(app);
    expect(bill(app).won).toBe(true);
    expect(savedGame(store).proved).toBeUndefined();
  });
});
