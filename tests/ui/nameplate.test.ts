import { ARCHETYPES, type Archetype } from '../../src/core/archetype';
import { BUILD_NAME_MAX, nameLoadout, saveLoadout, savedNames, type GameState } from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import { WORLD } from '../../src/content/codex';
import { setLanguage, type Language } from '../../src/content/language';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { STRINGS } from '../../src/content/strings';
import type { App } from '../../src/ui/app';
import { LOGICAL_W } from '../../src/ui/display';
import { COLORS } from '../../src/ui/widgets';
import { done, inHub, press, savedGame, select, snap } from '../helpers/app';
import { wearing } from '../helpers/builds';
import { overlap, record, type Drawn, type Written } from '../helpers/canvas';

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
    const kept = store.data;
    onItem(app, 'name');
    press(app, 'confirm');
    erase(app);
    press(app, 'cancel');
    expect(garage(app)).toMatchObject({ mode: 'loadoutMenu', naming: null });
    expect(snap(app).menu.items[snap(app).menu.cursor].id).toBe('name');
    expect(store.data).toBe(kept);
    expect(savedNames(savedGame(store))[3]).toBe('OWL');
    // And OK on a build with no name, with nothing typed, changes nothing either: no list of names is begun for it.
    const plain = onBuild(hangar(), 3);
    onItem(plain.app, 'name');
    press(plain.app, 'confirm');
    ok(plain.app);
    expect(garage(plain.app)).toMatchObject({ mode: 'loadouts', naming: null });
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
    // (The same rule the interface strings are held to: the Dutch no more than two letters longer.)
    expect('NOEM DEZE MECH'.length).toBeLessThanOrEqual('NAME THIS MACHINE'.length + 2);
    expect('OK zonder letters: geen naam'.length).toBeLessThanOrEqual('OK with no letters: no name'.length + 2);
    expect('Naam'.length).toBeLessThanOrEqual('Name'.length + 2);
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
    // The figures of the build begin at 196: the line ends above them.
    expect(missing[0].y + 9).toBeLessThanOrEqual(196);
    const rows = ['Load', 'Save current build', 'Name', 'Clear', 'Back'].map((label) => written(shown, label));
    for (let i = 1; i < rows.length; i++) expect(rows[i].y - rows[i - 1].y).toBeGreaterThanOrEqual(11);
    expect(missing[0].y - rows[rows.length - 1].y).toBeGreaterThanOrEqual(11);
  });
});
