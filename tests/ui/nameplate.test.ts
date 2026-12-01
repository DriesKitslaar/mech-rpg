import { ARCHETYPES, type Archetype } from '../../src/core/archetype';
import { validatePlayerBuild } from '../../src/core/build';
import { BUILD_NAME_MAX, forgetMachine, nameLoadout, saveLoadout, savedNames, type GameState } from '../../src/core/game';
import { sparMission } from '../../src/core/range';
import type { Build } from '../../src/core/types';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import { WORLD } from '../../src/content/codex';
import { CATALOG, SHOP_PARTS, STARTER_BUILD } from '../../src/content/parts';
import { setLanguage, type Language } from '../../src/content/language';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { STRINGS } from '../../src/content/strings';
import { SCENES } from '../../src/content/scenes';
import type { App } from '../../src/ui/app';
import { LOGICAL_W } from '../../src/ui/display';
import { hostiles } from '../../src/ui/briefingScreen';
import { NAMING_VEIL } from '../../src/ui/garageScreen';
import { LAUNCH_EXIT, LAUNCH_LAMPS, LaunchScene } from '../../src/ui/launch';
import type { SpriteStore } from '../../src/ui/sprites';
import { COLORS } from '../../src/ui/widgets';
import { done, inHub, press, savedGame, select, snap, type Store } from '../helpers/app';
import { wearing } from '../helpers/builds';
import { collide, inkOf, overlap, record, type Drawn, type Written } from '../helpers/canvas';

/**
 * A machine with a name of its own, as the player meets it: given in the garage on the callsign's grid of
 * letters, and said wherever the game shows that build.
 */
afterEach(() => setLanguage('en'));

const drawn = (app: App): Drawn => record((ctx) => app.draw(ctx));
const written = (shown: Drawn, text: string): Written => {
  const found = shown.texts.filter((t) => t.text === text);
  expect(found, text).toHaveLength(1);
  return found[0];
};
const late = (kind: Archetype): Build => ARCHETYPE_BUILDS[kind].late;
/** A pilot at the war with a build of every class saved, in the order of the classes, and the last of them on the floor. */
function hangar(extra: Partial<GameState> = {}): GameState {
  let game: GameState = { ...done('intro-1', 'intro-2', 'hadron-1', 'lumen-1', 'undertow-1', 'hadron-2', 'lumen-2', 'undertow-2', 'rival-1', 'choice-lumen'), credits: 9_999_999 };
  ARCHETYPES.forEach((kind, slot) => { game = saveLoadout(wearing(game, late(kind)), slot); });
  return { ...game, credits: 5000, codex: WORLD.map((entry) => entry.id), scenes: ['act-1', 'act-2'], arenaRank: 3, lessons: ['momentum', 'rout'], met: ['tank', 'gun-turret'], ...extra };
}
const inLanguage = (game: GameState, language: Language): GameState => ({ ...game, settings: { ...game.settings, language } });
/** The garage, on its page of saved builds, with the cursor on a place (from 0). */
function onBuild(saved: GameState, place: number, language: Language = 'en'): ReturnType<typeof inHub> {
  const made = inHub(inLanguage(saved, language));
  setLanguage(language);
  select(made.app, 'garage');
  press(made.app, 'right');
  for (let i = 0; i < place; i++) press(made.app, 'down');
  expect(snap(made.app).menu.items[snap(made.app).menu.cursor].id).toBe(String(place));
  return made;
}
type Garage = { mode: string; naming: { name: string; at: string } | null };
const garage = (app: App): Garage => snap(app).garage as unknown as Garage;
/** The menu of the build under the cursor, with the cursor on one of its rows. */
function onItem(app: App, id: string): void {
  press(app, 'confirm');
  expect(garage(app).mode).toBe('loadoutMenu');
  const at = snap(app).menu.items.findIndex((item) => item.id === id);
  expect(at, id).toBeGreaterThanOrEqual(0);
  for (let n = snap(app).menu.cursor; n < at; n++) press(app, 'down');
  for (let n = snap(app).menu.cursor; n > at; n--) press(app, 'up');
  expect(snap(app).menu.items[snap(app).menu.cursor].id).toBe(id);
}
const ROWS = STRINGS.callsign.rows;
/** Types a word on the grid: up into the letters and along, a letter at a time. */
function typeName(app: App, word: string): void {
  for (const letter of word) {
    for (let guard = 0; guard < 400 && garage(app).naming!.at !== letter; guard++) {
      const row = ROWS.findIndex((letters) => letters.includes(garage(app).naming!.at));
      press(app, row >= 0 && ROWS[row].includes(letter) ? 'right' : 'up');
    }
    expect(garage(app).naming!.at).toBe(letter);
    press(app, 'confirm');
  }
}
/** To OK, from wherever the cursor is, and pressed. */
function ok(app: App): void {
  for (let guard = 0; guard < 12 && !['ok', 'del'].includes(garage(app).naming!.at); guard++) press(app, 'down');
  if (garage(app).naming!.at === 'del') press(app, 'right');
  expect(garage(app).naming!.at).toBe('ok');
  press(app, 'confirm');
}
/** Counts, from here on, how often anything is written to the device. */
function writesTo(store: Store): () => number {
  let writes = 0;
  const set = store.setItem.bind(store);
  store.setItem = (key, value) => { writes += 1; set(key, value); };
  return () => writes;
}
/** Erases whatever is typed. */
function erase(app: App): void {
  for (let guard = 0; guard < 12 && garage(app).naming!.name.length > 0; guard++) press(app, 'cancel');
  expect(garage(app).naming!.name).toBe('');
}

describe('naming a saved build in the garage', () => {
  test('the menu of a saved build has Name after Save; of an empty place it is shut', () => {
    const { app } = onBuild(hangar(), 3);
    press(app, 'confirm');
    expect(snap(app).menu.items.map((item) => [item.id, item.label, item.enabled])).toEqual([
      ['load', 'Load', true], ['save', 'Save current build', true], ['name', 'Name', true], ['clear', 'Clear', true], ['back', 'Back', true],
    ]);
    const empty = onBuild({ ...hangar(), loadouts: hangar().loadouts.map((build, i) => (i === 3 ? null : build)) }, 3).app;
    press(empty, 'confirm');
    expect(snap(empty).menu.items.find((item) => item.id === 'name')).toMatchObject({ label: 'Name', enabled: false });
    // (A press on it there does nothing.)
    for (let n = snap(empty).menu.cursor; n < 2; n++) press(empty, 'down');
    press(empty, 'confirm');
    expect(garage(empty)).toMatchObject({ mode: 'loadoutMenu', naming: null });
  });

  test('Name opens the grid with what the build is called: nothing, for one with no name', () => {
    const { app } = onBuild(hangar(), 3);
    onItem(app, 'name');
    press(app, 'confirm');
    expect(garage(app)).toEqual(expect.objectContaining({ mode: 'naming', naming: { name: '', at: 'ok' } }));
    const named = onBuild(nameLoadout(hangar(), 3, 'NIGHTJAR'), 3).app;
    onItem(named, 'name');
    press(named, 'confirm');
    expect(garage(named).naming).toEqual({ name: 'NIGHTJAR', at: 'ok' });
    const shown = drawn(named);
    expect(written(shown, 'NAME THIS MACHINE')).toMatchObject({ size: 16, color: COLORS.accent });
    expect(shown.texts.filter((t) => t.size === 32).map((t) => t.text).join('')).toBe('NIGHTJAR');
    expect(shown.texts.map((t) => t.text)).toEqual(expect.arrayContaining([STRINGS.callsign.hint, 'OK with no letters: no name']));
    // The garage is put into the dark behind the grid: the whole screen, after the list and before the heading.
    const veil = shown.rects.findIndex((r) => r.color === NAMING_VEIL);
    expect(shown.rects[veil]).toMatchObject({ x: 0, y: 0, w: LOGICAL_W, h: 270 });
    const step = (kind: 'text' | 'rect', at: number): number => shown.order.findIndex((each) => each.kind === kind && each.at === at);
    const list = shown.texts.findIndex((t) => t.text === '4  NIGHTJAR');
    const heading = shown.texts.findIndex((t) => t.text === 'NAME THIS MACHINE');
    expect([veil, list, heading].every((at) => at >= 0)).toBe(true);
    expect(step('text', list)).toBeLessThan(step('rect', veil));
    expect(step('rect', veil)).toBeLessThan(step('text', heading));
    // Well into the dark: what is under it keeps a fifth of its light at most.
    expect(Number(/, ([\d.]+)\)$/.exec(NAMING_VEIL)![1])).toBeGreaterThanOrEqual(0.8);
    // Everything of the garage is under the veil, the figures of the build too: the last thing written is the grid's own last line.
    const figures = shown.texts.findIndex((t) => t.text === STRINGS.garage.weight);
    expect(figures).toBeGreaterThanOrEqual(0);
    expect(step('text', figures)).toBeLessThan(step('rect', veil));
    expect(shown.texts[shown.texts.length - 1].text).toBe('OK with no letters: no name');
    // The menu the grid was opened from is not drawn behind it: its rows would be read through the letters.
    expect(shown.texts.some((t) => t.text === 'Save current build' || t.text === 'Clear')).toBe(false);
  });

  test('typed and kept: the place is named, the game is kept with it, and the row says the name with the class beside it', () => {
    const { app, store } = onBuild(hangar(), 3);
    const before = snap(app).menu.items.map((item) => [item.label, item.note]);
    expect(before[3]).toEqual(['4  Lancer', 'Ronin']);
    onItem(app, 'name');
    press(app, 'confirm');
    typeName(app, 'NIGHTJAR');
    expect(garage(app).naming!.name).toBe('NIGHTJAR');
    ok(app);
    expect(garage(app)).toMatchObject({ mode: 'loadouts', naming: null });
    expect(savedNames(savedGame(store))).toEqual([null, null, null, 'NIGHTJAR', null, null, null]);
    const rows = snap(app).menu.items.map((item) => [item.label, item.note]);
    expect(rows[3]).toEqual(['4  NIGHTJAR', 'Lancer']);
    // The cursor is where it was, and every other row reads as it did.
    expect(snap(app).menu.cursor).toBe(3);
    expect(rows.filter((_, i) => i !== 3)).toEqual(before.filter((_, i) => i !== 3));
    const shown = drawn(app);
    expect(written(shown, '4  NIGHTJAR').y).toBe(written(shown, '3  Artillery').y + 11);
  });

  test('a ninth letter is not taken, and a name is changed by typing over it', () => {
    const { app, store } = onBuild(nameLoadout(hangar(), 3, 'NIGHTJAR'), 3);
    onItem(app, 'name');
    press(app, 'confirm');
    expect(BUILD_NAME_MAX).toBe(8);
    typeName(app, 'S');
    expect(garage(app).naming!.name).toBe('NIGHTJAR');
    erase(app);
    typeName(app, 'OWL');
    ok(app);
    expect(savedNames(savedGame(store))[3]).toBe('OWL');
    expect(snap(app).menu.items[3]).toMatchObject({ label: '4  OWL', note: 'Lancer' });
  });

  test('OK with nothing typed takes the name off: the row reads as a build with no name does', () => {
    const { app, store } = onBuild(nameLoadout(hangar(), 3, 'NIGHTJAR'), 3);
    expect(snap(app).menu.items[3]).toMatchObject({ label: '4  NIGHTJAR', note: 'Lancer' });
    onItem(app, 'name');
    press(app, 'confirm');
    erase(app);
    ok(app);
    expect(savedNames(savedGame(store))).toEqual([null, null, null, null, null, null, null]);
    expect(snap(app).menu.items[3]).toMatchObject({ label: '4  Lancer', note: 'Ronin' });
  });

  test('B with nothing typed is the way back to the menu, and nothing is changed', () => {
    const start = nameLoadout(hangar(), 3, 'OWL');
    const { app, store } = onBuild(start, 3);
    const writes = writesTo(store);
    onItem(app, 'name');
    press(app, 'confirm');
    erase(app);
    press(app, 'cancel');
    expect(garage(app)).toMatchObject({ mode: 'loadoutMenu', naming: null });
    expect(snap(app).menu.items[snap(app).menu.cursor].id).toBe('name');
    expect(writes()).toBe(0);
    expect(savedNames(savedGame(store))[3]).toBe('OWL');
    // OK with the name it has is no change either, and nothing is written for it.
    press(app, 'confirm');
    expect(garage(app).naming).toEqual({ name: 'OWL', at: 'ok' });
    ok(app);
    expect(garage(app)).toMatchObject({ mode: 'loadouts', naming: null });
    expect(writes()).toBe(0);
    // (The count is a true one: a name that is changed is written.)
    onItem(app, 'name');
    press(app, 'confirm');
    typeName(app, 'S');
    ok(app);
    expect(writes()).toBeGreaterThanOrEqual(1);
    expect(savedNames(savedGame(store))[3]).toBe('OWLS');
    // And OK on a build with no name, with nothing typed, changes nothing: no list of names is begun for it.
    const plain = onBuild(hangar(), 3);
    const none = writesTo(plain.store);
    onItem(plain.app, 'name');
    press(plain.app, 'confirm');
    ok(plain.app);
    expect(garage(plain.app)).toMatchObject({ mode: 'loadouts', naming: null });
    expect(none()).toBe(0);
    expect(savedGame(plain.store).loadoutNames).toBeUndefined();
  });

  test('while the grid is up, up and down move its cursor and not the list under it', () => {
    const { app } = onBuild(hangar(), 3);
    onItem(app, 'name');
    press(app, 'confirm');
    press(app, 'up');
    expect(ROWS[ROWS.length - 1]).toContain(garage(app).naming!.at);
    press(app, 'down', 'down');
    expect(ROWS[0]).toContain(garage(app).naming!.at);
    // What the game reports as its menu is the key under the cursor, as the callsign's screen does.
    expect(snap(app).menu).toEqual({ items: [{ id: garage(app).naming!.at, label: garage(app).naming!.at, enabled: true }], cursor: 0 });
    // Out again: the list is where it was left, on the fourth place.
    erase(app);
    press(app, 'cancel', 'cancel');
    expect(garage(app).mode).toBe('loadouts');
    expect(snap(app).menu.cursor).toBe(3);
  });

  test('the machine shown beside the grid is the build being named', () => {
    const game = hangar();
    const { app } = onBuild(game, 0);
    onItem(app, 'name');
    press(app, 'confirm');
    // The first place holds the duellist's build; the build on the floor is the last class's.
    expect((snap(app).garage as unknown as { kind: string }).kind).toBe('duellist');
  });

  test('in Dutch: the menu\'s word, the heading and the note, inside the panel', () => {
    const { app } = onBuild(hangar(), 3, 'nl');
    press(app, 'confirm');
    expect(snap(app).menu.items.map((item) => item.label)).toEqual([STRINGS_NL.garage.load, STRINGS_NL.garage.save, 'Naam', STRINGS_NL.garage.clear, STRINGS_NL.garage.backItem]);
    for (let n = snap(app).menu.cursor; n < 2; n++) press(app, 'down');
    press(app, 'confirm');
    const shown = drawn(app);
    const heading = written(shown, 'NOEM DEZE MECH');
    const note = written(shown, 'OK zonder letters: geen naam');
    for (const line of [heading, note, written(shown, STRINGS_NL.callsign.hint)]) {
      expect(line.left, line.text).toBeGreaterThanOrEqual(40 + 4);
      expect(line.right, line.text).toBeLessThanOrEqual(270 - 4);
    }
    // (How long the Dutch may be beside the English is held in tests/content/docs.test.ts, on the words themselves.)
    expect([heading.text, note.text]).toEqual([STRINGS_NL.garage.nameHeading, STRINGS_NL.garage.nameNone]);
  });

  test('the widest name on the row of the longest class stays inside the list and clear of its note, in both languages', () => {
    for (const language of ['en', 'nl'] as const) {
      // The second place holds the sharpshooter's build: the longest class word in either language.
      const { app } = onBuild(nameLoadout(hangar(), 1, 'WWWWWWWW'), 1, language);
      const S = language === 'nl' ? STRINGS_NL : STRINGS;
      const shown = drawn(app);
      const label = written(shown, '2  WWWWWWWW');
      const note = shown.texts.filter((t) => t.text === S.classes.names.marksman && t.y >= label.y && t.y <= label.y + 1);
      expect(note, language).toHaveLength(1);
      expect(label.left, language).toBeGreaterThanOrEqual(162);
      expect(note[0].right, language).toBeLessThanOrEqual(LOGICAL_W - 4);
      expect(note[0].left - label.right, language).toBeGreaterThanOrEqual(4);
      // Nothing in the list lies on anything else in it.
      const listed = shown.texts.filter((t) => t.y >= 36 && t.y < 120 && t.left >= 162);
      expect(listed.flatMap((a, i) => listed.slice(i + 1).filter((b) => overlap(a, b)).map((b) => `${a.text} | ${b.text}`)), language).toEqual([]);
    }
  });

  test('the menu of a build, with what is missing of it said under it, stays above the figures of the build', () => {
    // A build that cannot be loaded: a part of it was sold. The menu has five rows now, and the line under them.
    const game = hangar();
    const part = game.loadouts[0]!.rightHand!;
    const short = { ...game, build: game.loadouts[6]!, inventory: { ...game.inventory, [part]: 0 } };
    const { app } = onBuild(short, 0);
    press(app, 'confirm');
    expect(snap(app).menu.items[0]).toMatchObject({ id: 'load', enabled: false });
    const shown = drawn(app);
    const missing = shown.texts.filter((t) => t.text.startsWith('Missing: '));
    expect(missing).toHaveLength(1);
    // The line stands where it stood when the menu had four rows, its letters clear of the panel's frame at 193.
    expect(missing[0].y).toBe(179);
    expect(inkOf(missing[0]).y + inkOf(missing[0]).h).toBeLessThanOrEqual(193 - 2);
    // The rows are as far apart as those of the list above them, and the line is a row under the last.
    const rows = ['Load', 'Save current build', 'Name', 'Clear', 'Back'].map((label) => written(shown, label));
    const listed = [written(shown, '1  Duellist'), written(shown, '2  Sharpshooter')];
    for (let i = 1; i < rows.length; i++) expect(rows[i].y - rows[i - 1].y).toBe(listed[1].y - listed[0].y);
    expect(missing[0].y - rows[rows.length - 1].y).toBe(listed[1].y - listed[0].y);
    // Nothing of the menu lies on anything else of it.
    const menu = [...rows, missing[0]];
    expect(menu.flatMap((a, i) => menu.slice(i + 1).filter((b) => collide(a, b)).map((b) => `${a.text} | ${b.text}`))).toEqual([]);
  });
});

/** A contract's briefing with the cursor on the row of the build, turned as many builds on (to the left when the count is negative). */
function atBriefing(saved: GameState, turns = 0, language: Language = 'en'): ReturnType<typeof inHub> {
  const made = inHub(inLanguage(saved, language));
  setLanguage(language);
  select(made.app, 'contracts');
  select(made.app, 'patrol');
  for (let i = 0; i < 8 && snap(made.app).menu.items[snap(made.app).menu.cursor]?.id !== 'build'; i++) press(made.app, 'down');
  for (let i = 0; i < Math.abs(turns); i++) press(made.app, turns > 0 ? 'right' : 'left');
  return made;
}
type Chosen = { slot: number | null; kind: Archetype; choices: number };
const chosen = (app: App): Chosen => (snap(app).briefing as unknown as { build: Chosen }).build;
/** The small line in the corner of a briefing's header that says which build the contract is taken in. */
const corner = (app: App): Written => {
  const lines = drawn(app).texts.filter((t) => t.y === 9 && t.align === 'right' && t.size === 10);
  expect(lines).toHaveLength(1);
  return lines[0];
};

describe('the briefing says the name of the build a contract is taken in', () => {
  test('a saved build that is turned to says its place and its name, where it said SAVED BUILD and a number', () => {
    // The all-rounder is on the floor and kept seventh; the sixth place, the skirmisher's, has a name.
    const { app } = atBriefing(nameLoadout(hangar(), 5, 'NIGHTJAR'), -1);
    expect(chosen(app)).toMatchObject({ slot: 5, kind: 'skirmisher' });
    // (A name is written to be read; the words for a build with none are dim, as they were.)
    expect(corner(app)).toMatchObject({ text: '6  NIGHTJAR', right: LOGICAL_W - 12, color: COLORS.text });
    expect(snap(app).briefing).toMatchObject({ named: 'NIGHTJAR' });
    // The place before it has no name, and says what it said.
    press(app, 'left');
    expect(chosen(app)).toMatchObject({ slot: 4 });
    expect(corner(app)).toMatchObject({ text: 'SAVED BUILD 5', right: LOGICAL_W - 12, color: COLORS.dim });
    expect(snap(app).briefing).toMatchObject({ named: null });
  });

  test('a saved build that is turned to goes by the name of its own place, though another place holds the same parts', () => {
    // The fifth and the sixth place hold the same build, and only the sixth has a name.
    const base = hangar();
    const twins = { ...base, loadouts: base.loadouts.map((build, i) => (i === 4 ? base.loadouts[5] : build)) };
    const { app } = atBriefing(nameLoadout(twins, 5, 'OWL'), -1);
    expect(chosen(app)).toMatchObject({ slot: 5, kind: 'skirmisher' });
    expect(corner(app).text).toBe('6  OWL');
    press(app, 'left');
    expect(chosen(app)).toMatchObject({ slot: 4, kind: 'skirmisher' });
    expect(corner(app).text).toBe('SAVED BUILD 5');
  });

  test('the page of the build is headed as the corner says it, with the stripes of its class clear of the widest name', () => {
    for (const language of ['en', 'nl'] as const) {
      const { app } = atBriefing(nameLoadout(nameLoadout(hangar(), 5, 'WWWWWWWW'), 6, 'MMMMMMMM'), -1, language);
      const B = (language === 'nl' ? STRINGS_NL : STRINGS).briefing;
      const page = (text: string): Written[] => drawn(app).texts.filter((t) => t.text === text && t.size === 12);
      const shown = drawn(app);
      const heading = shown.texts.filter((t) => t.text === '6  WWWWWWWW' && t.size === 12);
      expect(heading, language).toHaveLength(1);
      expect(heading[0]).toMatchObject({ left: 12, color: COLORS.accent });
      expect(page(B.buildSaved(6)), language).toEqual([]);
      expect(shown.texts.filter((t) => t !== heading[0] && collide(t, heading[0])).map((t) => t.text), language).toEqual([]);
      // The build on the floor by its name, and one with no name as it was.
      press(app, 'right');
      expect(page('MMMMMMMM'), language).toHaveLength(1);
      expect(page(B.buildOnFloor), language).toEqual([]);
      press(app, 'left', 'left');
      expect(chosen(app)).toMatchObject({ slot: 4 });
      expect(page(B.buildSaved(5)), language).toHaveLength(1);
    }
  });

  test('the build on the floor goes by the name of the place that holds it, where it said CURRENT BUILD', () => {
    const { app } = atBriefing(nameLoadout(hangar(), 6, 'KESTREL'));
    expect(chosen(app)).toMatchObject({ slot: null, kind: 'allrounder' });
    expect(corner(app)).toMatchObject({ text: 'KESTREL', right: LOGICAL_W - 12, color: COLORS.text });
    expect(snap(app).briefing).toMatchObject({ named: 'KESTREL' });
    expect(corner(atBriefing(hangar()).app)).toMatchObject({ text: 'CURRENT BUILD', color: COLORS.dim });
    // Two places may hold it. The place it was saved into last is the machine on the floor (the seventh, here),
    // whatever the other is called; a game that keeps no word of which goes by the first that has a name.
    const base = hangar();
    expect(base.machine).toBe(6);
    const twins = { ...base, loadouts: base.loadouts.map((build, i) => (i === 0 ? base.loadouts[6] : build)) };
    expect(corner(atBriefing(nameLoadout(twins, 6, 'KESTREL')).app).text).toBe('KESTREL');
    expect(corner(atBriefing(nameLoadout(nameLoadout(twins, 6, 'KESTREL'), 0, 'ALPHA')).app).text).toBe('KESTREL');
    expect(corner(atBriefing(nameLoadout(twins, 0, 'ALPHA')).app).text).toBe('CURRENT BUILD');
    const before = forgetMachine(twins);
    expect(corner(atBriefing(nameLoadout(nameLoadout(before, 6, 'KESTREL'), 0, 'ALPHA')).app).text).toBe('ALPHA');
    expect(corner(atBriefing(nameLoadout(before, 6, 'KESTREL')).app).text).toBe('KESTREL');
  });

  test('a build on the floor that is kept nowhere has no name, whatever the kept builds are called', () => {
    // The lancer's place is cleared and the lancer's build is on the floor: no place holds it.
    const base = hangar();
    const loose = { ...wearing(base, late('lancer')), loadouts: base.loadouts.map((build, i) => (i === 3 ? null : build)) };
    const named = nameLoadout(nameLoadout(loose, 6, 'KESTREL'), 0, 'OWL');
    const { app } = atBriefing(named);
    expect(chosen(app)).toMatchObject({ slot: null, kind: 'lancer' });
    expect(corner(app).text).toBe('CURRENT BUILD');
  });

  test('the widest name, in both languages, stands in the corner clear of everything else on the header', () => {
    for (const language of ['en', 'nl'] as const) {
      const { app } = atBriefing(nameLoadout(nameLoadout(hangar(), 5, 'WWWWWWWW'), 6, 'MMMMMMMM'), -1, language);
      expect(corner(app)).toMatchObject({ text: '6  WWWWWWWW', right: LOGICAL_W - 12 });
      const shown = drawn(app);
      // (By the boxes the letters fill: the lines of the header stand on rows of their own, close under one another.)
      const header = shown.texts.filter((t) => t.y < 40);
      expect(header.length, language).toBeGreaterThanOrEqual(4);
      expect(header.flatMap((a, i) => header.slice(i + 1).filter((b) => collide(a, b)).map((b) => `${a.text} | ${b.text}`)), language).toEqual([]);
      for (const t of shown.texts) expect(t.right, t.text).toBeLessThanOrEqual(LOGICAL_W - 2);
      // And the floor build under its own name.
      press(app, 'right');
      expect(corner(app).text).toBe('MMMMMMMM');
    }
  });
});

describe('the launch says the machine by its name', () => {
  const named: SpriteStore = { get: (id, fallback) => ({ image: { id } as unknown as CanvasImageSource, w: fallback.w, h: fallback.h, ox: fallback.ox, oy: fallback.oy }) };
  const words = (opts: { callsign: string; kind: string; name?: string }): Written[] => {
    const scene = new LaunchScene(named, late('marksman'), undefined, { calm: false, rumble: () => undefined, rumbleMs: 60, bay: 'CATAPULT', go: 'LAUNCH', ...opts });
    for (let now = 0; now < 300; now += 16) scene.update(16);
    return record((ctx) => scene.draw(ctx)).texts;
  };

  test('who is going, in which machine, and what kind of machine that is: three lines, none on another', () => {
    const texts = words({ callsign: 'VANTA', name: 'NIGHTJAR', kind: 'SHARPSHOOTER' });
    const by = Object.fromEntries(texts.map((t) => [t.text, t]));
    expect(by.VANTA).toMatchObject({ left: 10, y: 18, color: COLORS.text });
    expect(by.NIGHTJAR).toMatchObject({ left: 10, y: 30, color: COLORS.accent });
    expect(by.SHARPSHOOTER).toMatchObject({ left: 10, y: 42, size: 10, color: COLORS.armor });
    expect(by.CATAPULT).toMatchObject({ right: LOGICAL_W - 10, y: 18 });
    expect(texts).toHaveLength(4);
    for (const a of texts) for (const b of texts) if (a !== b) expect(overlap(a, b), `"${a.text}" and "${b.text}"`).toBe(false);
  });

  test('a machine with no name is said as it was: the callsign and the class, where they stood', () => {
    expect(words({ callsign: 'VANTA', kind: 'SHARPSHOOTER' }).map((t) => [t.text, t.y])).toEqual([['VANTA', 18], ['SHARPSHOOTER', 30], ['CATAPULT', 18]]);
    expect(words({ callsign: '', kind: 'SHARPSHOOTER' }).map((t) => [t.text, t.y])).toEqual([['SHARPSHOOTER', 18], ['CATAPULT', 18]]);
  });

  test('a pilot with no callsign has the name where the callsign would be, and the class under it', () => {
    expect(words({ callsign: '', name: 'NIGHTJAR', kind: 'SHARPSHOOTER' }).map((t) => [t.text, t.y])).toEqual([['NIGHTJAR', 18], ['SHARPSHOOTER', 30], ['CATAPULT', 18]]);
  });

  test('the widest name and the longest class of either language stay clear of the lamps', () => {
    for (const names of [STRINGS.classes.names, STRINGS_NL.classes.names]) {
      for (const kind of Object.values(names)) {
        const texts = words({ callsign: 'WWWWWWWW', name: 'WWWWWWWW', kind: kind.toUpperCase() });
        for (const t of texts.filter((each) => each.text !== 'CATAPULT')) expect(t.right, `${kind}: ${t.text}`).toBeLessThan(LAUNCH_EXIT.x - LAUNCH_LAMPS.gap - 7);
      }
    }
  });

  test('flown from the hangar in a named machine, the launch is written with its name', () => {
    const pilot = { ...nameLoadout(hangar(), 6, 'KESTREL'), callsign: 'VANTA', scenes: SCENES.map((entry) => entry.id) };
    const { app } = inHub(pilot, 5, { fast: false });
    select(app, 'contracts');
    select(app, 'patrol');
    app.update(400);
    select(app, 'accept');
    expect((snap(app) as unknown as { launch: { stage: string } | null }).launch).toMatchObject({ stage: 'ready' });
    for (let i = 0; i < 20; i++) app.update(16);
    const texts = drawn(app).texts;
    expect(snap(app)).toMatchObject({ machine: 'KESTREL' });
    expect(texts.filter((t) => t.text === 'KESTREL').map((t) => [t.left, t.y])).toEqual([[10, 30]]);
    expect(texts.filter((t) => t.text === 'ALL-ROUNDER').map((t) => [t.left, t.y])).toEqual([[10, 42]]);
    // In a machine that has no name the two lines there were.
    const plain = inHub({ ...hangar(), callsign: 'VANTA', scenes: SCENES.map((entry) => entry.id) }, 5, { fast: false }).app;
    select(plain, 'contracts');
    select(plain, 'patrol');
    plain.update(400);
    select(plain, 'accept');
    for (let i = 0; i < 20; i++) plain.update(16);
    expect(drawn(plain).texts.filter((t) => t.text === 'ALL-ROUNDER').map((t) => [t.left, t.y])).toEqual([[10, 30]]);
  });
});

/** A battle that has begun, as far as the pilot's first move. */
function toFirstMove(app: App): void {
  expect(snap(app).screen).toBe('battle');
  for (let i = 0; i < 4000 && snap(app).battle?.phase !== 'action'; i++) {
    app.update(16);
    if (snap(app).battle?.phase !== 'action' && snap(app).battle?.phase !== 'animating') press(app, 'confirm');
  }
  expect(snap(app).battle?.phase).toBe('action');
}
/** Into the patrol from the hangar, as far as the pilot's first move. */
function fighting(saved: GameState): App {
  const { app } = inHub(saved);
  select(app, 'contracts');
  select(app, 'patrol');
  select(app, 'accept');
  toFirstMove(app);
  return app;
}

describe('in battle the pilot\'s panel is headed by the machine\'s name', () => {
  test('a named machine: its name where the panel said YOUR MECH', () => {
    const named = fighting(nameLoadout(hangar(), 6, 'KESTREL'));
    expect(snap(named)).toMatchObject({ machine: 'KESTREL' });
    const said = drawn(named).texts;
    expect(said.filter((t) => t.text === 'KESTREL')).toHaveLength(1);
    expect(said.some((t) => t.text === STRINGS.headings.you)).toBe(false);
    const unnamed = fighting(hangar());
    expect(snap(unnamed)).toMatchObject({ machine: null });
    const plain = drawn(unnamed).texts;
    const heading = plain.filter((t) => t.text === STRINGS.headings.you);
    expect(heading).toHaveLength(1);
    expect(plain.some((t) => t.text === 'KESTREL')).toBe(false);
    // In the same place, and it reads as a name, not as a label.
    const name = said.find((t) => t.text === 'KESTREL')!;
    expect([name.left, name.y]).toEqual([heading[0].left, heading[0].y]);
    expect([name.color, heading[0].color]).toEqual([COLORS.text, COLORS.dim]);
  });

  test('a machine that is kept nowhere is headed as it was, whatever the kept builds are called', () => {
    const base = hangar();
    const loose = { ...wearing(base, late('lancer')), loadouts: base.loadouts.map((build, i) => (i === 3 ? null : build)) };
    const said = drawn(fighting(nameLoadout(loose, 6, 'KESTREL'))).texts;
    expect(said.filter((t) => t.text === STRINGS.headings.you)).toHaveLength(1);
    expect(said.some((t) => t.text === 'KESTREL')).toBe(false);
  });

  test('a machine that is lent is not called by a name, though the pilot keeps a build of the very same parts under one', () => {
    // The stock frame Dispatch lends for the patrol, to a pilot whose own mech cannot deploy, is the starter's build.
    const kept = nameLoadout(saveLoadout(wearing(hangar(), STARTER_BUILD), 0), 0, 'NIGHTJAR');
    // Flown in that build as the pilot's own, it goes by its name.
    expect(drawn(fighting(kept)).texts.filter((t) => t.text === 'NIGHTJAR')).toHaveLength(1);
    // With a core on the floor that the legs cannot carry, the patrol is flown in the lent one: the same parts, and not the pilot's machine.
    const heavy = SHOP_PARTS.find((part) => part.kind === 'core' && validatePlayerBuild({ ...STARTER_BUILD, core: part.id }, CATALOG).includes('overweight'))!;
    expect(heavy).toBeDefined();
    // (The pilot's own, which cannot deploy, is kept under a name as well: that is not the machine flown either.)
    const { app } = inHub(nameLoadout(saveLoadout(wearing(kept, { ...STARTER_BUILD, core: heavy.id }), 1), 1, 'HEAVY'));
    select(app, 'contracts');
    select(app, 'patrol');
    expect(snap(app).briefing).toMatchObject({ mission: 'patrol', lent: true });
    select(app, 'accept');
    toFirstMove(app);
    expect(snap(app)).toMatchObject({ machine: null });
    const said = drawn(app).texts;
    expect(said.filter((t) => t.text === STRINGS.headings.you)).toHaveLength(1);
    expect(said.some((t) => t.text === 'NIGHTJAR' || t.text === 'HEAVY')).toBe(false);
  });

  test('a drill is flown in the simulator\'s machine: it has no name, whatever the build on the floor is called', () => {
    const { app } = inHub(nameLoadout(hangar(), 6, 'KESTREL'));
    select(app, 'training');
    select(app, 'drill-aim');
    expect(snap(app)).toMatchObject({ screen: 'briefing', briefing: { mission: 'drill-aim' } });
    select(app, 'accept');
    toFirstMove(app);
    expect(snap(app)).toMatchObject({ machine: null });
    const said = drawn(app).texts;
    expect(said.filter((t) => t.text === STRINGS.headings.you)).toHaveLength(1);
    expect(said.some((t) => t.text === 'KESTREL')).toBe(false);
  });

  test('a build kept in two places under two names: the fight says what the briefing said, whichever place was turned to', () => {
    // The fifth and the sixth place hold the skirmisher's build; the all-rounder is on the floor.
    const base = hangar();
    const twins = nameLoadout(nameLoadout({ ...base, loadouts: base.loadouts.map((build, i) => (i === 4 ? base.loadouts[5] : build)) }, 4, 'ALPHA'), 5, 'OWL');
    for (const [turns, place, name] of [[-1, 5, 'OWL'], [-2, 4, 'ALPHA']] as const) {
      const { app } = atBriefing(twins, turns);
      expect(chosen(app)).toMatchObject({ slot: place, kind: 'skirmisher' });
      expect(corner(app).text).toBe(`${place + 1}  ${name}`);
      select(app, 'accept');
      toFirstMove(app);
      expect(snap(app)).toMatchObject({ machine: name });
      const said = drawn(app).texts.map((t) => t.text);
      expect(said.filter((text) => text === name), name).toHaveLength(1);
      expect(said.filter((text) => text === 'OWL' || text === 'ALPHA'), name).toEqual([name]);
    }
    // And one of the two with no name: turned to, it is flown as a machine with none, as the briefing said it.
    const { app } = atBriefing(nameLoadout(twins, 5, null), -1);
    expect(corner(app).text).toBe('SAVED BUILD 6');
    select(app, 'accept');
    toFirstMove(app);
    expect(snap(app)).toMatchObject({ machine: null });
    expect(drawn(app).texts.filter((t) => t.text === STRINGS.headings.you)).toHaveLength(1);
  });

  test('the widest name stands clear of the count of repairs beside it, in both languages', () => {
    for (const language of ['en', 'nl'] as const) {
      setLanguage(language);
      const said = drawn(fighting(inLanguage(nameLoadout(hangar(), 6, 'WWWWWWWW'), language))).texts;
      const name = said.find((t) => t.text === 'WWWWWWWW')!;
      const S = language === 'nl' ? STRINGS_NL : STRINGS;
      const repairs = said.find((t) => t.text.startsWith(`${S.meters.repairs} `) && t.y === name.y)!;
      expect(repairs, language).toBeDefined();
      expect(repairs.left - name.right, language).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('the range lists a named build by its name', () => {
  test('the row, the page\'s title and the machine in the fight go by the name; a build with no name as it did', () => {
    const base = nameLoadout(hangar(), 2, 'NIGHTJAR');
    const { app } = inHub(wearing(base, late('lancer')));
    select(app, 'training');
    press(app, 'next');
    const rows = snap(app).menu.items.filter((item) => item.id.startsWith('spar-'));
    expect(rows.map((row) => [row.id, row.label, row.note])).toEqual(ARCHETYPES.map((kind, slot) => [`spar-${slot}`, slot === 2 ? 'NIGHTJAR' : `Saved Build ${slot + 1}`, STRINGS.classes.names[kind]]));
    press(app, 'down', 'down');
    expect(snap(app).menu.items[snap(app).menu.cursor]).toMatchObject({ id: 'spar-2', label: 'NIGHTJAR', note: 'Artillery' });
    expect((snap(app).detail as { title: string }).title).toBe('NIGHTJAR');
    // Written twice: on its row of the list, and large as the title of the page under it.
    const twice = drawn(app).texts.filter((t) => t.text === 'NIGHTJAR').sort((a, b) => a.y - b.y);
    expect(twice.map((t) => [t.y < 189, t.size])).toEqual([[true, 12], [false, 16]]);
    expect(twice[1]).toMatchObject({ y: 189, left: 12, color: COLORS.accent });
    press(app, 'confirm');
    expect(snap(app)).toMatchObject({ screen: 'briefing', briefing: { mission: 'range-spar-2' } });
    // Among what to expect it is listed by its name too, between a row and a fight that both say it.
    const expected = drawn(app).texts.map((t) => t.text);
    expect(expected).toContain('NIGHTJAR');
    expect(expected).not.toContain('Saved Build 3');
    select(app, 'accept');
    expect(snap(app).battle).toMatchObject({ mission: 'range-spar-2', enemies: ['spar-2'] });
    expect(app.enemies()['spar-2'].name).toBe('NIGHTJAR');
    expect(app.enemies()['spar-1'].name).toBe('Saved Build 2');
    // (The contract of a build with no name lists it as it did, by its place.)
    const text = { title: 'Sparring', client: 'Simulator', briefing: (slot: number) => `build ${slot}`, free: 'free', debrief: 'done' };
    expect(hostiles(sparMission(1, text))).toEqual(['Saved Build 2']);
    expect(hostiles(sparMission(2, text, 'NIGHTJAR'))).toEqual(['NIGHTJAR']);
    expect(sparMission(1, text).names).toBeUndefined();
  });

  test('the widest name on its row and as the page\'s title, in both languages: inside the page, on nothing else', () => {
    for (const language of ['en', 'nl'] as const) {
      const { app } = inHub(inLanguage(wearing(nameLoadout(hangar(), 1, 'WWWWWWWW'), late('lancer')), language));
      setLanguage(language);
      select(app, 'training');
      press(app, 'next', 'down');
      expect(snap(app).menu.items[snap(app).menu.cursor], language).toMatchObject({ id: 'spar-1', label: 'WWWWWWWW' });
      const shown = drawn(app);
      const both = shown.texts.filter((t) => t.text === 'WWWWWWWW').sort((a, b) => a.y - b.y);
      expect(both.map((t) => t.size), language).toEqual([12, 16]);
      for (const name of both) {
        expect(name.left, language).toBeGreaterThanOrEqual(4);
        expect(name.right, language).toBeLessThanOrEqual(LOGICAL_W - 4);
        expect(shown.texts.filter((t) => t !== name && collide(t, name)).map((t) => t.text), language).toEqual([]);
      }
    }
  });
});

describe('what the game reports of the names', () => {
  test('the seven names beside the seven places, and nothing before there is a game', () => {
    const { app } = inHub(nameLoadout(hangar(), 2, 'NIGHTJAR'));
    expect((snap(app) as unknown as { names: (string | null)[] }).names).toEqual([null, null, 'NIGHTJAR', null, null, null, null]);
    expect((snap(app) as unknown as { loadouts: boolean[] }).loadouts).toEqual([true, true, true, true, true, true, true]);
    // A game that keeps no names says so place by place, as one that does; and a name standing against an empty place is none.
    expect((snap(inHub(hangar()).app) as unknown as { names: (string | null)[] }).names).toEqual([null, null, null, null, null, null, null]);
    const stale = { ...hangar(), loadouts: hangar().loadouts.map((build, i) => (i === 2 ? null : build)), loadoutNames: [null, null, 'GHOST'] };
    expect((snap(inHub(stale).app) as unknown as { names: (string | null)[] }).names).toEqual([null, null, null, null, null, null, null]);
  });
});
