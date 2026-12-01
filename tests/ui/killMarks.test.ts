import { validatePlayerBuild } from '../../src/core/build';
import {
  LOADOUT_SLOTS, equip, loadLoadout, nameLoadout, plateOf, saveLoadout, savedRecords, type GameState, type Plate, type ServiceRecord,
} from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { ARCHETYPES, archetypeOf } from '../../src/core/archetype';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import { setLanguage, type Language } from '../../src/content/language';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { MEDALS } from '../../src/content/medals';
import { CATALOG } from '../../src/content/parts';
import { SCENES } from '../../src/content/scenes';
import { STRINGS } from '../../src/content/strings';
import { TOAST_MS, type App } from '../../src/ui/app';
import { LOGICAL_H, LOGICAL_W } from '../../src/ui/display';
import { LaunchScene } from '../../src/ui/launch';
import type { SpriteStore } from '../../src/ui/sprites';
import { CHAR_W, COLORS, OVER_PICTURE, PLATE, TALLY, drawTally } from '../../src/ui/widgets';
import { JUGGERNAUT, accept, done, finishMission, ids, inHub, press, savedGame, select, snap, strong } from '../helpers/app';
import { beforeMachines, hangar } from '../helpers/builds';
import { collide, inkOf, record, type Drawn, type Filled, type Written } from '../helpers/canvas';

/**
 * Kill marks and the plate in headquarters, as the player meets them: the tally after a machine's name, the same
 * plate in the garage and in headquarters, the tally at the launch, and the announcement when a mark is earned.
 */
afterEach(() => setLanguage('en'));

const drawn = (app: App): Drawn => record((ctx) => app.draw(ctx));
/** Where each room draws the machine's box, and so how far down its plate stands. */
const ROOM = { garage: 30, hub: 78 } as const;
/** The game with what its places have destroyed, as given. */
const flown = (game: GameState, kills: Record<number, number>): GameState => ({
  ...game,
  loadoutRecords: Array.from({ length: LOADOUT_SLOTS }, (_, i): ServiceRecord | null => (kills[i] === undefined ? null : { flown: 40, won: 30, kills: kills[i] })),
});
/** The dark edge that what stands over a picture is drawn on. */
const EDGE = '#07061a';
/** The dark edges a tally was given: a box a pixel larger than a bar all round. */
const edges = (shown: Drawn): Filled[] => shown.rects.filter((r) => r.color === EDGE && r.w === TALLY.w + 2 && r.h === TALLY.h + 2);
/** The words of a plate as they were written over the picture, and its bars, whatever their colour: each left to right. */
function plateIn(shown: Drawn, room: keyof typeof ROOM): { words: Written[]; bars: Filled[] } {
  const y = ROOM[room] - PLATE.above;
  const words = shown.texts.filter((t) => t.y === y && t.left < 150 && t.color !== EDGE).sort((a, b) => a.left - b.left);
  const bars = shown.rects.filter((r) => r.y === y + TALLY.dy && r.w === TALLY.w && r.h === TALLY.h && r.x < 150).sort((a, b) => a.x - b.x);
  return { words, bars };
}
/** A plate as it reads, whichever room it hangs in: its words with where they begin and their colours, and its bars with where they stand and theirs. */
const reading = (shown: Drawn, room: keyof typeof ROOM) => {
  const { words, bars } = plateIn(shown, room);
  return { words: words.map((t) => [t.text, t.left, t.color]), bars: bars.map((r) => [r.x, r.color]) };
};
type Garage = { mode: string; machine: Plate | null };
const garage = (app: App): Garage => snap(app).garage as unknown as Garage;
const hubPlate = (app: App): Plate | null => (snap(app) as unknown as { plate: Plate | null }).plate;
const inLanguage = (game: GameState, language: Language): GameState => ({ ...game, settings: { ...game.settings, language } });
/** A hand weapon of another class's build that the build on the floor can carry and still deploy. */
function otherWeapon(game: GameState): string {
  const found = ARCHETYPES.map((kind) => ARCHETYPE_BUILDS[kind].late.rightHand)
    .find((id) => !!id && id !== game.build.rightHand && validatePlayerBuild({ ...game.build, rightHand: id }, CATALOG).length === 0);
  if (!found) throw new Error('no other weapon fits');
  return found;
}

describe('the tally after a machine\'s name', () => {
  /** The garage's first page for a named machine in the seventh place that has destroyed so many. */
  const garageWith = (kills: number): App => {
    const { app } = inHub(flown(nameLoadout(hangar(), 6, 'KESTREL'), { 6: kills }));
    select(app, 'garage');
    return app;
  };

  test('none short of ten destroyed, one from ten, five from two hundred and fifty: a bar a mark, after the name', () => {
    expect(plateIn(drawn(garageWith(9)), 'garage').bars).toEqual([]);
    const one = plateIn(drawn(garageWith(12)), 'garage');
    expect(one.words.map((t) => t.text)).toEqual(['KESTREL']);
    expect(one.bars).toHaveLength(1);
    expect(one.bars[0].color).toBe(COLORS.text);
    // A letter's room after the name, and as tall as its capitals.
    expect(one.bars[0].x).toBe(Math.round(PLATE.x + ('KESTREL'.length + 1) * CHAR_W));
    const letters = inkOf(one.words[0]);
    expect(one.bars[0].y).toBeGreaterThanOrEqual(Math.floor(letters.y));
    expect(one.bars[0].y + TALLY.h).toBeLessThanOrEqual(Math.ceil(letters.y + letters.h));
    const five = plateIn(drawn(garageWith(260)), 'garage');
    expect(five.bars.map((r) => r.x - five.bars[0].x)).toEqual([0, 4, 8, 12, 16]);
    expect(garage(garageWith(260)).machine).toEqual({ place: 6, name: 'KESTREL', changed: false, killMarks: 5 });
  });

  test('on a plate each bar stands on a dark edge, so that it reads over the picture', () => {
    const shown = drawn(garageWith(60));
    const { bars } = plateIn(shown, 'garage');
    expect(bars).toHaveLength(3);
    expect(edges(shown)).toHaveLength(3);
    for (const bar of bars) {
      const edge = shown.rects.find((r) => r.x === bar.x - 1 && r.y === bar.y - 1 && r.w === TALLY.w + 2 && r.h === TALLY.h + 2);
      expect(edge?.color, String(bar.x)).toBe(EDGE);
      expect(shown.rects.indexOf(edge!)).toBeLessThan(shown.rects.indexOf(bar));
    }
  });

  test('a tally is drawn on whole pixels, in the colour of text unless another is given, and on an edge only where one is asked for', () => {
    const box = (r: Filled): (number | string)[] => [r.x, r.y, r.w, r.h, r.color];
    let wide = 0;
    const plain = record((ctx) => { wide = drawTally(ctx, 2, 10.4, 20.6); });
    expect(plain.rects.map(box)).toEqual([[10, 21 + TALLY.dy, TALLY.w, TALLY.h, COLORS.text], [10 + TALLY.step, 21 + TALLY.dy, TALLY.w, TALLY.h, COLORS.text]]);
    expect(wide).toBe(TALLY.step + TALLY.w);
    const edged = record((ctx) => { drawTally(ctx, 1, 10, 20, { edge: true, color: OVER_PICTURE }); });
    expect(edged.rects.map(box)).toEqual([[9, 19 + TALLY.dy, TALLY.w + 2, TALLY.h + 2, EDGE], [10, 20 + TALLY.dy, TALLY.w, TALLY.h, OVER_PICTURE]]);
    const close = record((ctx) => { wide = drawTally(ctx, 3, 10, 20, { step: 3 }); });
    expect(close.rects.map((r) => r.x)).toEqual([10, 13, 16]);
    expect(wide).toBe(6 + TALLY.w);
    // No marks: nothing drawn, and no room taken.
    expect(record((ctx) => { wide = drawTally(ctx, 0, 10, 20, { edge: true }); }).rects).toEqual([]);
    expect(wide).toBe(0);
  });

  test('a place with no name wears its marks too, as many as it has, in the colour its label is written in', () => {
    const first = Math.round(PLATE.x + ('BUILD 7'.length + 1) * CHAR_W);
    for (const [kills, marks] of [[12, 1], [260, 5]] as const) {
      for (const room of ['hub', 'garage'] as const) {
        const { app } = inHub(flown(hangar(), { 6: kills }));
        if (room === 'garage') select(app, 'garage');
        const shown = drawn(app);
        const { words, bars } = plateIn(shown, room);
        expect(words.map((t) => [t.text, t.color]), `${room} ${kills}`).toEqual([['BUILD 7', OVER_PICTURE]]);
        expect(bars.map((r) => [r.x, r.color]), `${room} ${kills}`).toEqual(Array.from({ length: marks }, (_, i) => [first + i * TALLY.step, OVER_PICTURE]));
        expect(edges(shown), `${room} ${kills}`).toHaveLength(marks);
      }
    }
  });

  test('a machine that has been changed: the tally between its name and the word, with room on either side', () => {
    const start = flown(nameLoadout(hangar(), 6, 'KESTREL'), { 6: 110 });
    const { app } = inHub(equip(start, 'rightHand', otherWeapon(start), CATALOG));
    select(app, 'garage');
    const { words, bars } = plateIn(drawn(app), 'garage');
    expect(words.map((t) => [t.text, t.color])).toEqual([['KESTREL', COLORS.text], ['CHANGED', COLORS.heat]]);
    expect(bars).toHaveLength(4);
    expect(bars[0].x - words[0].right).toBeGreaterThanOrEqual(4);
    expect(words[1].left - (bars[3].x + TALLY.w)).toBeGreaterThanOrEqual(8);
  });

  test('under the garage\'s list the tally stands after what was destroyed, and stays in the panel with the largest count in Dutch', () => {
    const { app } = inHub(flown(nameLoadout(hangar(), 0, 'KESTREL'), { 0: 60 }));
    select(app, 'garage');
    press(app, 'right');
    const shown = drawn(app);
    const count = shown.texts.find((t) => t.text === '60' && t.left >= 162)!;
    const bars = shown.rects.filter((r) => r.w === TALLY.w && r.h === TALLY.h && r.x >= 162 && r.color === COLORS.text).sort((a, b) => a.x - b.x);
    expect(bars).toHaveLength(3);
    expect(bars.map((r) => r.y)).toEqual([count.y + TALLY.dy, count.y + TALLY.dy, count.y + TALLY.dy]);
    // Two letters on from the number.
    expect(bars[0].x).toBe(Math.round(count.right + 2 * CHAR_W));
    // In a panel, not over a picture: no dark edge under them.
    expect(edges(shown)).toEqual([]);
    // A machine with nothing to show has none; and neither has an empty place.
    press(app, 'down');
    expect(drawn(app).rects.filter((r) => r.w === TALLY.w && r.h === TALLY.h && r.x >= 162 && r.color === COLORS.text)).toEqual([]);
    // The largest count a record goes to, in Dutch.
    const dutch = inHub(inLanguage(flown(nameLoadout(hangar(), 0, 'KESTREL'), { 0: 99_999 }), 'nl')).app;
    setLanguage('nl');
    select(dutch, 'garage');
    press(dutch, 'right');
    const wide = drawn(dutch).rects.filter((r) => r.w === TALLY.w && r.h === TALLY.h && r.x >= 162 && r.color === COLORS.text);
    expect(wide).toHaveLength(5);
    expect(Math.max(...wide.map((r) => r.x + r.w))).toBeLessThanOrEqual(LOGICAL_W - 4);
  });
});

describe('headquarters hangs the same plate by the machine as the garage does', () => {
  const kestrel = nameLoadout(hangar(), 6, 'KESTREL');
  const changedFrom = (game: GameState): GameState => equip(game, 'rightHand', otherWeapon(game), CATALOG);
  const twins = nameLoadout(saveLoadout(flown(kestrel, { 6: 30 }), 0), 0, 'FIRST');
  const states: [string, GameState, Plate | null][] = [
    ['a named machine with marks', flown(kestrel, { 6: 60 }), { place: 6, name: 'KESTREL', changed: false, killMarks: 3 }],
    ['a place with no name, and one mark', flown(hangar(), { 6: 12 }), { place: 6, name: null, changed: false, killMarks: 1 }],
    ['a named machine, changed', changedFrom(flown(kestrel, { 6: 110 })), { place: 6, name: 'KESTREL', changed: true, killMarks: 4 }],
    ['a place with no name, changed, with nothing destroyed', changedFrom(hangar()), { place: 6, name: null, changed: true, killMarks: 0 }],
    ['the same parts in two places, the first of them loaded', loadLoadout({ ...twins, loadoutRecords: [{ flown: 9, won: 9, kills: 260 }, null, null, null, null, null, { flown: 40, won: 30, kills: 30 }] }, 0, CATALOG), { place: 0, name: 'FIRST', changed: false, killMarks: 5 }],
    ['a game kept before machines were', beforeMachines(flown(kestrel, { 6: 25 })), { place: 6, name: 'KESTREL', changed: false, killMarks: 2 }],
  ];

  test.each(states)('%s: the same words in the same colours, and the same bars', (_name, state, plate) => {
    expect(plateOf(state)).toEqual(plate);
    const { app } = inHub(state);
    expect(hubPlate(app)).toEqual(plate);
    const inHubRoom = reading(drawn(app), 'hub');
    expect(inHubRoom.words.length).toBeGreaterThan(0);
    select(app, 'garage');
    expect(garage(app).machine).toEqual(plate);
    expect(reading(drawn(app), 'garage')).toEqual(inHubRoom);
  });

  test('a build that is nobody\'s has no plate in either room', () => {
    const base = hangar();
    const lancers = ARCHETYPES.indexOf('lancer');
    const loose: GameState = beforeMachines({ ...base, build: { ...ARCHETYPE_BUILDS.lancer.late }, loadouts: base.loadouts.map((build, i) => (i === lancers ? null : build)) });
    expect(plateOf(loose)).toBeNull();
    const { app } = inHub(loose);
    expect(hubPlate(app)).toBeNull();
    expect(plateIn(drawn(app), 'hub')).toEqual({ words: [], bars: [] });
    select(app, 'garage');
    expect(plateIn(drawn(app), 'garage')).toEqual({ words: [], bars: [] });
  });

  test('the plate stays by the machine whatever headquarters has open: the contracts, the archive, the question about starting over', () => {
    const story = ['intro-1', 'intro-2', 'hadron-1', 'lumen-1', 'undertow-1', 'hadron-2', 'lumen-2', 'undertow-2', 'rival-1', 'choice-lumen', 'lumen-3', 'lumen-4', 'lumen-5', 'finale-lumen', 'audit-1', 'audit-2', 'audit-3', 'verdict-enforce'];
    const over = hangar({ completed: story, endingSeen: true, scenes: SCENES.map((scene) => scene.id) });
    const { app } = inHub(flown(nameLoadout(over, 6, 'KESTREL'), { 6: 60 }));
    const open = (): string => (snap(app) as unknown as { list: string }).list;
    const before = reading(drawn(app), 'hub');
    expect(before.words.map(([text]) => text)).toEqual(['KESTREL']);
    expect(before.bars).toHaveLength(3);
    select(app, 'contracts');
    expect([snap(app).screen, open()]).toEqual(['hub', 'contracts']);
    expect(reading(drawn(app), 'hub')).toEqual(before);
    select(app, 'archive');
    expect([snap(app).screen, open()]).toEqual(['hub', 'archive']);
    expect(reading(drawn(app), 'hub')).toEqual(before);
    for (let i = 0; i < 3 && open() !== 'main'; i++) press(app, 'cancel');
    select(app, 'cycle');
    expect(ids(app)).toEqual(['no', 'yes']);
    expect(reading(drawn(app), 'hub')).toEqual(before);
  });

  test('the widest name, five marks and the word after them, in both languages: left of the panel beside it, on no other word', () => {
    for (const language of ['en', 'nl'] as const) {
      const start = flown(nameLoadout(hangar(), 6, 'WWWWWWWW'), { 6: 9000 });
      const { app } = inHub(inLanguage(equip(start, 'rightHand', otherWeapon(start), CATALOG), language));
      setLanguage(language);
      for (const [room, edge] of [['hub', 150], ['garage', 162]] as const) {
        if (room === 'garage') select(app, 'garage');
        const shown = drawn(app);
        const { words, bars } = plateIn(shown, room);
        expect(words.map((t) => t.text), `${language} ${room}`).toEqual(['WWWWWWWW', (language === 'nl' ? STRINGS_NL : STRINGS).garage.changed]);
        expect(bars, `${language} ${room}`).toHaveLength(5);
        expect(words[1].right, `${language} ${room}`).toBeLessThanOrEqual(edge - 4);
        for (const word of words) {
          expect(shown.texts.filter((t) => t !== word && t.text !== word.text && collide(t, word)).map((t) => t.text), `${language} ${room}`).toEqual([]);
        }
      }
    }
  });
});

describe('the tally at the launch', () => {
  const named: SpriteStore = { get: (id, fallback) => ({ image: { id } as unknown as CanvasImageSource, w: fallback.w, h: fallback.h, ox: fallback.ox, oy: fallback.oy }) };
  const scene = (opts: { name?: string; killMarks?: number }): Drawn => {
    const launch = new LaunchScene(named, JUGGERNAUT, undefined, { calm: false, rumble: () => undefined, rumbleMs: 60, callsign: 'VANTA', kind: 'BASTION', bay: 'CATAPULT', go: 'LAUNCH', ...opts });
    for (let now = 0; now < 300; now += 16) launch.update(16);
    return record((ctx) => launch.draw(ctx));
  };
  const bars = (shown: Drawn): Filled[] => shown.rects.filter((r) => r.w === TALLY.w && r.h === TALLY.h && r.color === COLORS.accent).sort((a, b) => a.x - b.x);

  test('after the machine\'s name, in the name\'s colour, as tall as its letters; and none for a machine with no marks', () => {
    const shown = scene({ name: 'NIGHTJAR', killMarks: 3 });
    const name = shown.texts.find((t) => t.text === 'NIGHTJAR')!;
    expect(name.color).toBe(COLORS.accent);
    const tally = bars(shown);
    expect(tally).toHaveLength(3);
    expect(tally.map((r) => r.y)).toEqual([name.y + TALLY.dy, name.y + TALLY.dy, name.y + TALLY.dy]);
    expect(tally[0].x - name.right).toBeGreaterThanOrEqual(4);
    // Plain, as the name beside them is: the launch writes its words with no edge under them.
    expect(edges(shown)).toEqual([]);
    // With the widest name and five of them it is still well left of the bay's word.
    const wide = scene({ name: 'WWWWWWWW', killMarks: 5 });
    expect(Math.max(...bars(wide).map((r) => r.x + r.w))).toBeLessThan(wide.texts.find((t) => t.text === 'CATAPULT')!.left - 20);
    expect(bars(scene({ name: 'NIGHTJAR' }))).toEqual([]);
    expect(bars(scene({ name: 'NIGHTJAR', killMarks: 0 }))).toEqual([]);
    // No name, no tally: there is nothing for it to stand after.
    expect(bars(scene({ killMarks: 3 }))).toEqual([]);
    // And what the launch reports of itself is what it writes.
    const told = (opts: { name?: string; killMarks?: number }): number =>
      new LaunchScene(named, JUGGERNAUT, undefined, { calm: false, rumble: () => undefined, rumbleMs: 60, callsign: 'VANTA', kind: 'BASTION', bay: 'CATAPULT', go: 'LAUNCH', ...opts }).view().killMarks;
    expect([told({ name: 'NIGHTJAR', killMarks: 3 }), told({ name: 'NIGHTJAR' }), told({ killMarks: 3 })]).toEqual([3, 0, 0]);
  });

  test('flown from the hangar: the marks of the machine that flies, whatever another has, and none for one with no name', () => {
    const launched = (saved: GameState): number => {
      const { app } = inHub({ ...saved, callsign: 'VANTA' }, 5, { fast: false });
      select(app, 'contracts');
      select(app, 'patrol');
      app.update(400);
      select(app, 'accept');
      const launch = (snap(app) as unknown as { launch: { stage: string; killMarks: number } | null }).launch;
      expect(launch).toMatchObject({ stage: 'ready' });
      for (let i = 0; i < 20; i++) app.update(16);
      const shown = bars(drawn(app)).length;
      // What the game reports of the launch is what it draws.
      expect(launch!.killMarks).toBe(shown);
      return shown;
    };
    // (Every page of story read: a game that is not hurried shows what is due before headquarters.) KESTREL, in the
    // seventh place, is on the floor; FIRST is kept in the first, with a count of its own.
    const read = nameLoadout(nameLoadout(hangar({ scenes: SCENES.map((page) => page.id) }), 6, 'KESTREL'), 0, 'FIRST');
    expect(launched(flown(read, { 6: 60, 0: 260 }))).toBe(3);
    expect(launched(flown(read, { 6: 260, 0: 12 }))).toBe(5);
    expect(launched(flown(read, { 6: 9, 0: 260 }))).toBe(0);
    expect(launched(flown(nameLoadout(read, 6, null), { 6: 60, 0: 260 }))).toBe(0);
  });
});

describe('a mark is announced as a machine earns it', () => {
  /** A pilot who wins: the juggernaut kept in the third place under a name, with so many destroyed in it. */
  function veteran(kills: number, extra: Partial<GameState> = {}): GameState {
    const base: GameState = { ...strong(done('intro-1', 'intro-2')), scenes: SCENES.map((scene) => scene.id), lessons: ['momentum', 'rout'], ...extra };
    return flown(nameLoadout(saveLoadout(base, 2), 2, 'KESTREL'), { 2: kills });
  }
  const said = (app: App): string[] => [snap(app).toast, ...snap(app).toasts].filter((id): id is string => id !== null);
  /** Lets the notices before it have their time until this one is up. */
  function until(app: App, id: string): void {
    for (let i = 0; i < 60 && snap(app).toast !== id; i++) app.update(snap(app).toast === null ? 16 : TOAST_MS + 1);
    expect(snap(app).toast).toBe(id);
  }
  /** Where the notice stands in a hurried game: a strip 176 wide and 28 tall, two pixels off the foot of the screen. */
  const NOTICE = { x: Math.round((LOGICAL_W - 176) / 2), y: LOGICAL_H - 30, w: 176 };
  /** The bars of the notice's tally: left of its title, inside the strip. */
  const inNotice = (shown: Drawn, title: string): Filled[] => {
    const at = shown.texts.find((t) => t.text === title)!;
    return shown.rects.filter((r) => r.w === TALLY.w && r.h === TALLY.h && r.color === COLORS.text && r.y >= NOTICE.y && r.x >= NOTICE.x && r.x < at.left).sort((a, b) => a.x - b.x);
  };
  /** The patrol, won, and back in headquarters. */
  function won(saved: GameState): ReturnType<typeof inHub> {
    const made = inHub(saved, 7);
    accept(made.app, 'patrol');
    finishMission(made.app);
    expect(snap(made.app).settlement).toMatchObject({ won: true });
    press(made.app, 'confirm');
    expect(snap(made.app).screen).toBe('hub');
    return made;
  }

  test('a contract that takes a machine to ten destroyed: KILL MARK, the machine and the count, once', () => {
    const { app, store } = won(veteran(9));
    const kills = savedRecords(savedGame(store))[2]!.kills;
    expect(kills).toBeGreaterThanOrEqual(10);
    expect(kills).toBeLessThan(25);
    expect(said(app).filter((id) => id.startsWith('mark:'))).toEqual(['mark:2:1']);
    until(app, 'mark:2:1');
    const shown = drawn(app);
    expect(shown.texts.map((t) => t.text)).toEqual(expect.arrayContaining(['KILL MARK', 'KESTREL: 10 DESTROYED']));
    // The notice shows the tally the mark makes, where a medal's picture would be; and headquarters' plate behind it shows the same.
    expect(inNotice(shown, 'KESTREL: 10 DESTROYED')).toHaveLength(1);
    expect(hubPlate(app)).toMatchObject({ name: 'KESTREL', killMarks: 1 });
    // Said once: when its time is up it is gone. And the next contract takes it to no new count: nothing more is said.
    app.update(TOAST_MS + 1);
    expect(said(app).filter((id) => id.startsWith('mark:'))).toEqual([]);
    accept(app, 'patrol');
    finishMission(app);
    press(app, 'confirm');
    expect(said(app).filter((id) => id.startsWith('mark:'))).toEqual([]);
  });

  test('the fifth mark: five bars in the notice, closer together than on a plate, and short of the title beside them', () => {
    const { app } = won(veteran(249));
    until(app, 'mark:2:5');
    const shown = drawn(app);
    const title = shown.texts.find((t) => t.text === 'KESTREL: 250 DESTROYED')!;
    const tally = inNotice(shown, title.text);
    expect(tally).toHaveLength(5);
    expect(tally.map((r) => r.x - tally[0].x)).toEqual([0, 3, 6, 9, 12]);
    expect(tally[0].x).toBeGreaterThanOrEqual(NOTICE.x + 4);
    // The last one ends short of the title.
    expect(title.left - (tally[4].x + TALLY.w)).toBeGreaterThanOrEqual(2);
    // Where a stripe's picture stands in a notice: ten pixels down the strip.
    expect(tally[0].y).toBe(NOTICE.y + 10);
    // In the strip, not over a picture: no dark edge under them. (The plate behind the notice has its own.)
    expect(edges(shown).filter((r) => r.y >= NOTICE.y)).toEqual([]);
    // With the widest name in either language the title still ends inside the notice.
    for (const words of [STRINGS, STRINGS_NL]) expect(NOTICE.x + 20 + words.killMarks.title('WWWWWWWW', 250).length * CHAR_W).toBeLessThanOrEqual(NOTICE.x + NOTICE.w - 6);
  });

  test('the second mark, at twenty-five; and a machine with no name is said by its place', () => {
    const { app } = won(veteran(24));
    expect(said(app).filter((id) => id.startsWith('mark:'))).toEqual(['mark:2:2']);
    until(app, 'mark:2:2');
    expect(drawn(app).texts.map((t) => t.text)).toContain('KESTREL: 25 DESTROYED');
    const plain = won(nameLoadout(veteran(9), 2, null));
    until(plain.app, 'mark:2:1');
    expect(drawn(plain.app).texts.map((t) => t.text)).toContain('BUILD 3: 10 DESTROYED');
  });

  test('in Dutch: KERF, and the count in the word the record has for it', () => {
    const { app } = won(inLanguage(veteran(9), 'nl'));
    setLanguage('nl');
    until(app, 'mark:2:1');
    expect(drawn(app).texts.map((t) => t.text)).toEqual(expect.arrayContaining(['KERF', 'KESTREL: 10 VERNIETIGD']));
    // (How long a Dutch word may be beside its English one is held in tests/content/dutch.test.ts.)
  });

  test('it is said after a stripe that the same contract earned, and before the medals', () => {
    // Two contracts won as the class the juggernaut is: the third is that class's first stripe, and a first stripe is a medal.
    const kind = archetypeOf(JUGGERNAUT, CATALOG);
    const { app } = inHub(veteran(9, { wonAs: { [kind]: 2 } as GameState['wonAs'] }), 7);
    // (What opening the game had to say is still waiting its turn: a medal for the build that is saved.)
    const waiting = said(app);
    accept(app, 'patrol');
    finishMission(app);
    const notices = said(app).filter((id) => !waiting.includes(id));
    expect(notices.slice(0, 2)).toEqual([`stripe:${kind}:1`, 'mark:2:1']);
    const medals = notices.filter((id) => id.startsWith('medals:') || MEDALS.some((medal) => medal.id === id));
    expect(medals.length).toBeGreaterThan(0);
    for (const id of medals) expect(notices.indexOf(id), id).toBeGreaterThan(notices.indexOf('mark:2:1'));
  });

  test('nothing is said for a machine that did not fly, for a drill, or for a game that is opened with its marks', () => {
    // Opened with five marks: no notice.
    expect(said(inHub(veteran(9000)).app).filter((id) => id.startsWith('mark:'))).toEqual([]);
    // A build that no place holds flies the contract: KESTREL, one short of a mark, stays one short.
    const base = veteran(9);
    const { shoulder: _off, ...lighter } = base.build;
    const loose = inHub({ ...beforeMachines(base), loadouts: [null, null, lighter as Build] }, 7);
    expect(plateOf(savedGame(loose.store))).toBeNull();
    accept(loose.app, 'patrol');
    finishMission(loose.app);
    press(loose.app, 'confirm');
    expect(said(loose.app).filter((id) => id.startsWith('mark:'))).toEqual([]);
    expect(savedRecords(savedGame(loose.store))[2]!.kills).toBe(9);
    // A drill is flown in a lent machine: what goes down in it is nobody's, though KESTREL stands on the floor.
    const drill = inHub(base, 7);
    expect(plateOf(savedGame(drill.store))).toMatchObject({ name: 'KESTREL', killMarks: 0 });
    select(drill.app, 'training');
    select(drill.app, 'drill-aim');
    select(drill.app, 'accept');
    expect(snap(drill.app)).toMatchObject({ screen: 'battle', battle: { mission: 'drill-aim' } });
    finishMission(drill.app);
    expect(snap(drill.app).settlement).toMatchObject({ won: true });
    press(drill.app, 'confirm');
    expect(said(drill.app).filter((id) => id.startsWith('mark:'))).toEqual([]);
    expect(savedRecords(savedGame(drill.store))[2]!.kills).toBe(9);
  });
});
