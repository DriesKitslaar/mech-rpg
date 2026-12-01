import { validatePlayerBuild } from '../../src/core/build';
import { LOADOUT_SLOTS, nameLoadout, savedRecords, type GameState, type ServiceRecord } from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { setLanguage, type Language } from '../../src/content/language';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { CATALOG, SHOP_PARTS, STARTER_BUILD } from '../../src/content/parts';
import { SCENES } from '../../src/content/scenes';
import { STRINGS } from '../../src/content/strings';
import type { App } from '../../src/ui/app';
import { LOGICAL_W } from '../../src/ui/display';
import { LAUNCH_EXIT, LAUNCH_LAMPS, LaunchScene } from '../../src/ui/launch';
import type { SpriteStore } from '../../src/ui/sprites';
import { COLORS, LINE } from '../../src/ui/widgets';
import { JUGGERNAUT, accept, done, finishMission, inHub, press, retreat, savedGame, select, snap, strong, type Store } from '../helpers/app';
import { wearing } from '../helpers/builds';
import { collide, inkOf, record, type Drawn, type Written } from '../helpers/canvas';

afterEach(() => setLanguage('en'));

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

const drawn = (app: App): Drawn => record((ctx) => app.draw(ctx));
/** The same pilot with what the builds in places have flown. */
const flown = (builds: Record<number, Build>, given: Record<number, ServiceRecord>, extra: Partial<GameState> = {}): GameState =>
  keeping(builds, { loadoutRecords: records(given), ...extra });
/** The garage, on its page of saved builds, with the cursor on a place (from 0). */
function onBuild(saved: GameState, place: number, language: Language = 'en'): ReturnType<typeof inHub> {
  const made = inHub({ ...saved, settings: { ...saved.settings, language } });
  setLanguage(language);
  select(made.app, 'garage');
  press(made.app, 'right');
  for (let i = 0; i < place; i++) press(made.app, 'down');
  expect(snap(made.app).menu.items[snap(made.app).menu.cursor].id).toBe(String(place));
  return made;
}
type Garage = { mode: string; record: ServiceRecord | null };
const garage = (app: App): Garage => snap(app).garage as unknown as Garage;
/** The words and numbers of the record as the garage wrote them: the texts under the list, in the order they stand. */
const written = (shown: Drawn, under: number): Written[] =>
  shown.texts.filter((t) => t.left >= 162 && t.y > under && t.y < 190).sort((a, b) => a.y - b.y || a.left - b.left);

describe('the garage says what the build under the cursor has flown', () => {
  test('under the list, in two lines: sorties and wins, and kills; the words dim and the numbers to be read', () => {
    const { app } = onBuild(flown({ 2: JUGGERNAUT, 4: STARTER_BUILD }, { 2: { flown: 24, won: 19, kills: 41 } }), 2);
    expect(garage(app)).toMatchObject({ mode: 'loadouts', record: { flown: 24, won: 19, kills: 41 } });
    const shown = drawn(app);
    const last = shown.texts.find((t) => t.text.startsWith('7  '))!;
    const lines = written(shown, last.y);
    expect(lines.map((t) => t.text)).toEqual(['SORTIES', '24', 'WINS', '19', 'KILLS', '41']);
    expect(lines.map((t) => t.color)).toEqual([COLORS.dim, COLORS.text, COLORS.dim, COLORS.text, COLORS.dim, COLORS.text]);
    // Two rows, a row of the list apart, begun where the list's rows begin.
    expect(lines.map((t) => t.y - lines[0].y)).toEqual([0, 0, 0, 0, LINE, LINE]);
    expect([lines[0].left, lines[4].left]).toEqual([168, 168]);
    // A number stands a letter after its word, and the next word three letters after the number.
    const letter = (lines[0].right - lines[0].left) / 'SORTIES'.length;
    expect(lines[1].left - lines[0].right).toBeCloseTo(letter, 5);
    expect(lines[2].left - lines[1].right).toBeCloseTo(3 * letter, 5);
    expect(lines[3].left - lines[2].right).toBeCloseTo(letter, 5);
    expect(lines[5].left - lines[4].right).toBeCloseTo(letter, 5);
    // Ruled off from the list above, as the menu of a build is: a line between the last row and the record.
    const rule = shown.rects.filter((r) => r.h === 1 && r.x === 168 && r.y > last.y + LINE - 2 && r.y < lines[0].y);
    expect(rule).toHaveLength(1);
    expect(rule[0]).toMatchObject({ color: COLORS.border, w: LOGICAL_W - 162 - 12 });
    // The fifth place has flown nothing: three noughts.
    press(app, 'down', 'down');
    expect(garage(app).record).toEqual(NOTHING);
    expect(written(drawn(app), last.y).map((t) => t.text)).toEqual(['SORTIES', '0', 'WINS', '0', 'KILLS', '0']);
  });

  test('an empty place has no record, and while the menu or the grid of letters is up it makes way', () => {
    const { app } = onBuild(flown({ 2: JUGGERNAUT }, { 2: { flown: 24, won: 19, kills: 41 } }), 2);
    const said = (): string[] => drawn(app).texts.map((t) => t.text);
    expect(said()).toContain('SORTIES');
    press(app, 'down');
    expect(garage(app).record).toBeNull();
    expect(said()).not.toContain('SORTIES');
    // (And no rule under the list either: there is nothing to rule off.)
    expect(drawn(app).rects.filter((r) => r.h === 1 && r.x === 168 && r.y > 100 && r.y < 130)).toEqual([]);
    press(app, 'up', 'confirm');
    expect(garage(app)).toMatchObject({ mode: 'loadoutMenu', record: null });
    expect(said()).not.toContain('SORTIES');
    // The menu's Name, and the grid over the garage.
    press(app, 'down', 'down', 'confirm');
    expect(garage(app)).toMatchObject({ mode: 'naming', record: null });
    expect(said()).not.toContain('SORTIES');
    // Out of both, it is there again.
    press(app, 'cancel', 'cancel');
    expect(garage(app)).toMatchObject({ mode: 'loadouts', record: { flown: 24, won: 19, kills: 41 } });
    expect(said()).toContain('SORTIES');
    // And not on the garage's first page, where no saved build is under the cursor.
    press(app, 'cancel');
    expect(garage(app)).toMatchObject({ mode: 'slots', record: null });
    expect(said()).not.toContain('SORTIES');
  });

  test('the largest numbers, in both languages: inside the panel, clear of its frame and of everything else', () => {
    for (const language of ['en', 'nl'] as const) {
      const { app } = onBuild(flown({ 2: JUGGERNAUT }, { 2: { flown: 9999, won: 9999, kills: 99999 } }), 2, language);
      const G = (language === 'nl' ? STRINGS_NL : STRINGS).garage;
      const shown = drawn(app);
      const last = shown.texts.find((t) => t.text.startsWith('7  '))!;
      const lines = written(shown, last.y);
      expect(lines.map((t) => t.text), language).toEqual([G.sorties, '9999', G.wins, '9999', G.kills, '99999']);
      for (const t of lines) {
        expect(t.right, `${language} ${t.text}`).toBeLessThanOrEqual(LOGICAL_W - 6);
        expect(inkOf(t).y + inkOf(t).h, `${language} ${t.text}`).toBeLessThanOrEqual(194 - 3);
        expect(shown.texts.filter((other) => other !== t && collide(other, t)).map((other) => other.text), `${language} ${t.text}`).toEqual([]);
      }
    }
  });

  test('the Dutch words are no more than two letters longer than the English', () => {
    for (const key of ['sorties', 'wins', 'kills'] as const) expect(STRINGS_NL.garage[key].length, key).toBeLessThanOrEqual(STRINGS.garage[key].length + 2);
    expect(STRINGS_NL.catapult.sortie(25).length).toBeLessThanOrEqual(STRINGS.catapult.sortie(25).length + 2);
    expect([STRINGS.catapult.sortie(25), STRINGS_NL.catapult.sortie(25)]).toEqual(['SORTIE 25', 'VLUCHT 25']);
  });
});

describe('the launch says which sortie of the machine this is', () => {
  const named: SpriteStore = { get: (id, fallback) => ({ image: { id } as unknown as CanvasImageSource, w: fallback.w, h: fallback.h, ox: fallback.ox, oy: fallback.oy }) };
  const words = (opts: { sortie?: string }): Written[] => {
    const scene = new LaunchScene(named, JUGGERNAUT, undefined, { calm: false, rumble: () => undefined, rumbleMs: 60, callsign: 'VANTA', kind: 'BASTION', name: 'NIGHTJAR', bay: 'CATAPULT', go: 'LAUNCH', ...opts });
    for (let now = 0; now < 300; now += 16) scene.update(16);
    return record((ctx) => scene.draw(ctx)).texts;
  };

  test('under the bay\'s word, at the right: small, and on nothing else', () => {
    const texts = words({ sortie: 'SORTIE 25' });
    const by = Object.fromEntries(texts.map((t) => [t.text, t]));
    expect(by.CATAPULT).toMatchObject({ right: LOGICAL_W - 10, y: 18, size: 10 });
    expect(by['SORTIE 25']).toMatchObject({ right: LOGICAL_W - 10, y: 30, size: 10, color: COLORS.armor });
    expect(by.BASTION).toMatchObject({ size: 10, color: COLORS.armor });
    expect(texts).toHaveLength(5);
    for (const a of texts) for (const b of texts) if (a !== b) expect(collide(a, b), `"${a.text}" and "${b.text}"`).toBe(false);
    // The largest number in either language stays right of the lamps.
    for (const sortie of [STRINGS.catapult.sortie(10000), STRINGS_NL.catapult.sortie(10000)]) {
      expect(words({ sortie }).find((t) => t.text === sortie)!.left, sortie).toBeGreaterThan(LAUNCH_EXIT.x + LAUNCH_LAMPS.gap + 7);
    }
  });

  test('a machine with no sortie to say has the bay\'s word alone, as it was', () => {
    expect(words({}).map((t) => t.text)).toEqual(['VANTA', 'NIGHTJAR', 'BASTION', 'CATAPULT']);
  });

  test('flown from the hangar: the sortie that is beginning, for a machine that is kept; nothing for one that is not', () => {
    const launched = (saved: GameState): { said: string[]; sortie: number | null } => {
      const { app } = inHub({ ...saved, callsign: 'VANTA' }, 5, { fast: false });
      select(app, 'contracts');
      select(app, 'patrol');
      app.update(400);
      select(app, 'accept');
      expect((snap(app) as unknown as { launch: { stage: string } | null }).launch).toMatchObject({ stage: 'ready' });
      for (let i = 0; i < 20; i++) app.update(16);
      return { said: drawn(app).texts.map((t) => t.text), sortie: (snap(app) as unknown as { sortie: number | null }).sortie };
    };
    const veteran = launched(flown({ 2: JUGGERNAUT }, { 2: { flown: 24, won: 19, kills: 41 } }));
    expect(veteran.said).toContain('SORTIE 25');
    expect(veteran.sortie).toBe(25);
    // A machine that is kept and has flown nothing: its first.
    expect(launched(keeping({ 2: JUGGERNAUT }))).toMatchObject({ sortie: 1 });
    expect(launched(keeping({ 2: JUGGERNAUT })).said).toContain('SORTIE 1');
    // One that no place holds keeps no count.
    const loose = launched(keeping({ 4: STARTER_BUILD }));
    expect(loose.sortie).toBeNull();
    expect(loose.said.filter((text) => text.startsWith('SORTIE'))).toEqual([]);
  });

  test('a fight no machine keeps count of has no sortie: a spar on the range in a machine that is kept', () => {
    const { app } = inHub(nameLoadout(flown({ 2: JUGGERNAUT }, { 2: { flown: 24, won: 19, kills: 41 } }), 2, 'OWL'));
    select(app, 'training');
    press(app, 'next');
    select(app, 'spar-2');
    select(app, 'accept');
    // (It is the pilot's own machine, and goes by its name; what is flown in the simulator is counted for nothing.)
    expect(snap(app)).toMatchObject({ screen: 'battle', battle: { mission: 'range-spar-2' }, machine: 'OWL', sortie: null });
  });
});

