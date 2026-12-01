import { ARCHETYPES, adviceFor, canFollow, type Archetype } from '../../src/core/archetype';
import { validatePlayerBuild } from '../../src/core/build';
import {
  equip, forgetMachine, loadLoadout, nameLoadout, noteFlight, saveLoadout, savedBuilds, savedNames, savedRecords, changedFrom, type GameState,
} from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import { WORLD } from '../../src/content/codex';
import { setLanguage, type Language } from '../../src/content/language';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { CATALOG } from '../../src/content/parts';
import { STRINGS } from '../../src/content/strings';
import type { App } from '../../src/ui/app';
import { GarageFlow } from '../../src/ui/garageFlow';
import { COLORS, OVER_PICTURE } from '../../src/ui/widgets';
import { accept, done, finishMission, inHub, press, savedGame, select, snap, type Store } from '../helpers/app';
import { wearing } from '../helpers/builds';
import { collide, inkOf, record, type Drawn, type Written } from '../helpers/canvas';

/**
 * A machine that has been changed since it was saved, as the player meets it in the garage: the plate by the
 * machine says which saved build is on the floor and whether it has been changed, and the door asks before a
 * named machine is flown out changed.
 */
afterEach(() => setLanguage('en'));

const drawn = (app: App): Drawn => record((ctx) => app.draw(ctx));
const late = (kind: Archetype): Build => ARCHETYPE_BUILDS[kind].late;
/** A pilot at the war with a build of every class saved, in the order of the classes, and the last of them (the all-rounder's) on the floor. */
function hangar(extra: Partial<GameState> = {}): GameState {
  let game: GameState = { ...done('intro-1', 'intro-2', 'hadron-1', 'lumen-1', 'undertow-1', 'hadron-2', 'lumen-2', 'undertow-2', 'rival-1', 'choice-lumen'), credits: 9_999_999 };
  ARCHETYPES.forEach((kind, slot) => { game = saveLoadout(wearing(game, late(kind)), slot); });
  return { ...game, credits: 5000, codex: WORLD.map((entry) => entry.id), scenes: ['act-1', 'act-2'], arenaRank: 3, lessons: ['momentum', 'rout'], met: ['tank', 'gun-turret'], ...extra };
}
/** A hand weapon of another class's build that the build on the floor can carry in its right hand and still deploy. */
function otherWeapon(game: GameState): string {
  for (const kind of ARCHETYPES) {
    const id = late(kind).rightHand;
    if (id && id !== game.build.rightHand && validatePlayerBuild({ ...game.build, rightHand: id }, CATALOG).length === 0) return id;
  }
  throw new Error('no other weapon fits');
}
type Machine = { place: number; name: string | null; changed: boolean } | null;
type Garage = { mode: string; machine: Machine };
const garage = (app: App): Garage => snap(app).garage as unknown as Garage;
/** The garage, on its first page, in a language. */
function inGarage(saved: GameState, language: Language = 'en'): ReturnType<typeof inHub> {
  const made = inHub({ ...saved, settings: { ...saved.settings, language } });
  setLanguage(language);
  select(made.app, 'garage');
  expect(garage(made.app).mode).toBe('slots');
  return made;
}
/** On the garage's first page: the right hand refitted with another weapon. */
function refit(app: App, weapon: string): void {
  select(app, 'rightHand');
  select(app, weapon);
  expect(garage(app).mode).toBe('slots');
}
/** The words of the plate by the machine, as they were written over the picture: left to right. */
const plate = (shown: Drawn): Written[] => shown.texts.filter((t) => t.y === 18 && t.left < 160 && t.color !== '#07061a').sort((a, b) => a.left - b.left);
/** Counts, from here on, how often anything is written to the device. */
function writesTo(store: Store): () => number {
  let writes = 0;
  const set = store.setItem.bind(store);
  store.setItem = (key, value) => { writes += 1; set(key, value); };
  return () => writes;
}

describe('the plate by the machine says which saved build is on the floor', () => {
  test('by its name, or by its place where it has none; and nothing for a build that no place holds', () => {
    const named = inGarage(nameLoadout(hangar(), 6, 'KESTREL')).app;
    expect(garage(named).machine).toEqual({ place: 6, name: 'KESTREL', changed: false });
    expect(plate(drawn(named)).map((t) => [t.text, t.left, t.color])).toEqual([['KESTREL', 6, COLORS.text]]);
    const plain = inGarage(hangar()).app;
    expect(garage(plain).machine).toEqual({ place: 6, name: null, changed: false });
    // (A place is written in the colour of small words over a picture: the name's colour is the name's.)
    expect(plate(drawn(plain)).map((t) => [t.text, t.left, t.color])).toEqual([['BUILD 7', 6, OVER_PICTURE]]);
    // A build on the floor that is kept nowhere: the lancer's place is cleared, and its build is on the floor.
    const base = hangar();
    const lancers = ARCHETYPES.indexOf('lancer');
    const loose = forgetMachine({ ...wearing(base, late('lancer')), loadouts: base.loadouts.map((build, i) => (i === lancers ? null : build)) });
    const nobody = inGarage(loose).app;
    expect(garage(nobody).machine).toBeNull();
    expect(plate(drawn(nobody))).toEqual([]);
  });

  test('a part changed: the plate says CHANGED after the name, on the pages where the build on the floor is worked on', () => {
    const start = nameLoadout(hangar(), 6, 'KESTREL');
    const { app, store } = inGarage(start);
    refit(app, otherWeapon(start));
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: true });
    expect(changedFrom(savedGame(store))).toBe(6);
    const words = plate(drawn(app));
    expect(words.map((t) => [t.text, t.color])).toEqual([['KESTREL', COLORS.text], ['CHANGED', COLORS.heat]]);
    expect(words[1].left - words[0].right).toBeGreaterThanOrEqual(8);
    // On the list of parts of a place too.
    press(app, 'confirm');
    expect(garage(app).mode).toBe('parts');
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL', 'CHANGED']);
    press(app, 'cancel');
    // Not on the page of saved builds: the machine shown there is the one under the cursor, and its row says which.
    press(app, 'right');
    expect(garage(app).mode).toBe('loadouts');
    expect(plate(drawn(app))).toEqual([]);
    // Nor over the menu of one of them, nor while one is being named.
    press(app, 'confirm');
    expect(garage(app).mode).toBe('loadoutMenu');
    expect(plate(drawn(app))).toEqual([]);
    select(app, 'name');
    expect(garage(app).mode).toBe('naming');
    expect(plate(drawn(app))).toEqual([]);
    press(app, 'cancel', 'cancel');
    expect(garage(app).mode).toBe('loadouts');
    // The weapon put back: it is the machine as it was saved.
    press(app, 'left');
    refit(app, start.build.rightHand!);
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL']);
  });

  test('the widest name with the word after it, in both languages: left of the list, on nothing else', () => {
    for (const language of ['en', 'nl'] as const) {
      const start = nameLoadout(hangar(), 6, 'WWWWWWWW');
      const { app } = inGarage(start, language);
      refit(app, otherWeapon(start));
      const shown = drawn(app);
      const words = plate(shown);
      expect(words.map((t) => t.text), language).toEqual(['WWWWWWWW', (language === 'nl' ? STRINGS_NL : STRINGS).garage.changed]);
      for (const word of words) {
        expect(word.right, language).toBeLessThanOrEqual(162 - 4);
        expect(shown.texts.filter((t) => t !== word && t.text !== word.text && collide(t, word)).map((t) => t.text), language).toEqual([]);
      }
    }
  });
});

describe('the door asks before a named machine is flown out changed', () => {
  /** A named machine with a record, changed in the garage: the game, the app in the garage, and the weapon it was given. */
  function changed(language: Language = 'en'): { app: App; store: Store; start: GameState; weapon: string } {
    const start = noteFlight(nameLoadout(hangar(), 6, 'KESTREL'), 6, true, 3);
    const weapon = otherWeapon(start);
    const { app, store } = inGarage(start, language);
    refit(app, weapon);
    return { app, store, start, weapon };
  }

  test('B on the first page: the question, in the list\'s panel, with Save under the cursor', () => {
    const { app } = changed();
    press(app, 'cancel');
    expect(snap(app).screen).toBe('garage');
    expect(garage(app).mode).toBe('unsaved');
    expect(snap(app).menu).toEqual({ items: [{ id: 'save', label: 'Save', enabled: true }, { id: 'leave', label: 'Not now', enabled: true }], cursor: 0 });
    const shown = drawn(app);
    const said = shown.texts.filter((t) => t.left >= 162 && t.y < 190).map((t) => t.text);
    expect(said).toEqual(expect.arrayContaining(['KESTREL was changed.', 'Save it?', 'Save', 'Not now', 'Not now: it flies unnamed.']));
    for (const t of shown.texts.filter((each) => each.left >= 162 && each.y < 190)) expect(t.right, t.text).toBeLessThanOrEqual(310 - 4);
    // What the second answer means stands under the two, ruled off from them.
    const [last, note] = ['Not now', 'Not now: it flies unnamed.'].map((text) => inkOf(shown.texts.find((t) => t.text === text)!));
    const rules = shown.rects.filter((r) => r.h === 1 && r.x === 168 && r.w === 136 && r.y > last.y + last.h && r.y < note.y);
    expect(rules).toHaveLength(1);
    // The plate still says which machine, and that it is changed.
    expect(plate(shown).map((t) => t.text)).toEqual(['KESTREL', 'CHANGED']);
  });

  test('B on the question goes back to the garage: nothing is written, and the cursor is where it was', () => {
    const { app, store } = changed();
    const before = snap(app).menu.cursor;
    const writes = writesTo(store);
    press(app, 'cancel', 'cancel');
    expect(snap(app).screen).toBe('garage');
    expect(garage(app)).toMatchObject({ mode: 'slots', machine: { place: 6, name: 'KESTREL', changed: true } });
    expect(snap(app).menu.cursor).toBe(before);
    expect(writes()).toBe(0);
    // And it is asked again at the door.
    press(app, 'cancel');
    expect(garage(app).mode).toBe('unsaved');
  });

  test('on the question the pad moves between its two answers, and no other button does anything', () => {
    const { app, store } = changed();
    const paint = savedGame(store).paint;
    const writes = writesTo(store);
    press(app, 'cancel');
    for (const button of ['left', 'right', 'prev', 'next'] as const) {
      press(app, button);
      expect([garage(app).mode, snap(app).menu.cursor], button).toEqual(['unsaved', 0]);
    }
    press(app, 'down');
    expect(snap(app).menu.cursor).toBe(1);
    press(app, 'up');
    expect(snap(app).menu.cursor).toBe(0);
    expect(writes()).toBe(0);
    expect(savedGame(store).paint).toBe(paint);
  });

  test('Save: the machine is kept as it is now, under its name and with its record, and the garage is left', () => {
    const { app, store, start, weapon } = changed();
    press(app, 'cancel', 'confirm');
    expect(snap(app).screen).toBe('hub');
    const kept = savedGame(store);
    expect(savedBuilds(kept)[6]).toEqual({ ...start.build, rightHand: weapon });
    expect(kept.build).toEqual(savedBuilds(kept)[6]);
    expect(savedNames(kept)[6]).toBe('KESTREL');
    expect(savedRecords(kept)[6]).toEqual({ flown: 1, won: 1, kills: 3 });
    expect([kept.machine, changedFrom(kept)]).toEqual([6, null]);
    // Every other place is as it was.
    expect(savedBuilds(kept).slice(0, 6)).toEqual(savedBuilds(start).slice(0, 6));
    // It flies under its name, and the flight is counted for it.
    accept(app, 'patrol');
    expect(snap(app)).toMatchObject({ machine: 'KESTREL', flight: 2 });
    finishMission(app);
    expect(savedRecords(savedGame(store))[6]).toMatchObject({ flown: 2 });
  });

  test('Not now: the saved build is as it was, the garage is left, and neither the plate nor the door comes back for those changes', () => {
    const { app, store, start, weapon } = changed();
    press(app, 'cancel', 'down', 'confirm');
    expect(snap(app).screen).toBe('hub');
    const kept = savedGame(store);
    expect(savedBuilds(kept)).toEqual(savedBuilds(start));
    expect(kept.build).toEqual({ ...start.build, rightHand: weapon });
    expect(Object.hasOwn(kept, 'machine')).toBe(false);
    expect(savedNames(kept)[6]).toBe('KESTREL');
    // Back in the garage: a build that no place holds, with no plate; and B leaves.
    select(app, 'garage');
    expect(garage(app).machine).toBeNull();
    expect(plate(drawn(app))).toEqual([]);
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    // It flies as a machine with no name, and counts for nobody.
    accept(app, 'patrol');
    expect(snap(app)).toMatchObject({ machine: null, flight: null });
  });

  test('the garage\'s own account of itself after either answer: on its first page, with the machine as the answer left it', () => {
    const start = nameLoadout(hangar(), 6, 'KESTREL');
    const worked = equip(start, 'rightHand', otherWeapon(start), CATALOG);
    const answered = (answer: 'save' | 'leave'): GarageFlow => {
      const flow = new GarageFlow(worked, CATALOG);
      expect([flow.onInput('cancel'), flow.mode]).toEqual(['stay', 'unsaved']);
      if (answer === 'leave') flow.onInput('down');
      expect(flow.question.selected?.id).toBe(answer);
      expect(flow.onInput('confirm')).toBe('answered');
      return flow;
    };
    // (Nothing is left standing on a question about a machine that is no longer changed, or no longer anybody's.)
    const saved = answered('save');
    expect([saved.mode, saved.machine]).toEqual(['slots', { place: 6, name: 'KESTREL', changed: false }]);
    const left = answered('leave');
    expect([left.mode, left.machine]).toEqual(['slots', null]);
  });

  test('a machine with no name is not asked about: the plate says it is changed, and B leaves', () => {
    const start = hangar();
    const { app, store } = inGarage(start);
    refit(app, otherWeapon(start));
    expect(garage(app).machine).toEqual({ place: 6, name: null, changed: true });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['BUILD 7', 'CHANGED']);
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    expect(savedBuilds(savedGame(store))).toEqual(savedBuilds(start));
    expect(savedGame(store).machine).toBe(6);
  });

  test('a named machine that is not changed is not asked about', () => {
    const { app } = inGarage(nameLoadout(hangar(), 6, 'KESTREL'));
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
  });

  test('in Dutch: the question and its answers, inside the panel', () => {
    const { app } = changed('nl');
    press(app, 'cancel');
    expect(snap(app).menu.items.map((item) => item.label)).toEqual(['Bewaar', 'Niet nu']);
    const shown = drawn(app);
    const inPanel = shown.texts.filter((t) => t.left >= 162 && t.y < 190);
    expect(inPanel.map((t) => t.text)).toEqual(expect.arrayContaining(['KESTREL is gewijzigd.', 'Bewaren?', 'Bewaar', 'Niet nu', 'Niet nu: vliegt zonder naam.']));
    for (const t of inPanel) expect(t.right, t.text).toBeLessThanOrEqual(310 - 4);
    expect(inPanel.flatMap((a, i) => inPanel.slice(i + 1).filter((b) => collide(a, b)).map((b) => `${a.text} | ${b.text}`))).toEqual([]);
  });

  test('the Dutch words are no more than two letters longer than the English, with the widest name', () => {
    const [G, N] = [STRINGS.garage, STRINGS_NL.garage];
    for (const key of ['changed', 'unsavedAsk', 'unsavedSave', 'unsavedLeave'] as const) expect(N[key].length, key).toBeLessThanOrEqual(G[key].length + 2);
    expect(N.unsavedWas('WWWWWWWW').length).toBeLessThanOrEqual(G.unsavedWas('WWWWWWWW').length + 2);
    expect(N.place(7).length).toBeLessThanOrEqual(G.place(7).length + 2);
  });
});

describe('the machine goes by the build on the floor, by whatever road it came there', () => {
  test('a game kept before machines were: the first part changed is a change of the named build that was on the floor', () => {
    const before = forgetMachine(nameLoadout(hangar(), 6, 'KESTREL'));
    expect(Object.hasOwn(before, 'machine')).toBe(false);
    const { app, store } = inGarage(before);
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false });
    refit(app, otherWeapon(before));
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: true });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL', 'CHANGED']);
    expect(savedGame(store).machine).toBe(6);
    press(app, 'cancel');
    expect(garage(app).mode).toBe('unsaved');
  });

  test('a build fitted from the class page that a place holds already: changed, it is that place\'s machine and not the one flown before', () => {
    const start = nameLoadout(nameLoadout(hangar(), 6, 'KESTREL'), ARCHETYPES.indexOf('lancer'), 'PIKE');
    const { app, store } = inHub(start);
    const advice = adviceFor(start, [late('lancer')], () => true, CATALOG);
    expect([advice.toBuy, canFollow(start, advice)]).toEqual([[], true]);
    expect(app.followAdvice(advice)).toBe(true);
    // It is the lancer's build on the floor now, and the game's word of a machine is still the place flown before.
    expect([savedGame(store).build, savedGame(store).machine]).toEqual([late('lancer'), 6]);
    select(app, 'garage');
    expect(garage(app).machine).toEqual({ place: ARCHETYPES.indexOf('lancer'), name: 'PIKE', changed: false });
    refit(app, otherWeapon(savedGame(store)));
    expect(garage(app).machine).toEqual({ place: ARCHETYPES.indexOf('lancer'), name: 'PIKE', changed: true });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['PIKE', 'CHANGED']);
    // And it is PIKE the door asks about, and PIKE that Save keeps.
    press(app, 'cancel');
    expect(drawn(app).texts.map((t) => t.text)).toContain('PIKE was changed.');
    press(app, 'confirm');
    const kept = savedGame(store);
    expect(savedBuilds(kept)[ARCHETYPES.indexOf('lancer')]).toEqual(kept.build);
    expect(savedBuilds(kept)[6]).toEqual(savedBuilds(start)[6]);
    expect(kept.machine).toBe(ARCHETYPES.indexOf('lancer'));
  });

  test('left unsaved and then put back by hand: it is the machine as it was saved, and a change after that is asked about', () => {
    const start = nameLoadout(hangar(), 6, 'KESTREL');
    const { app } = inGarage(start);
    refit(app, otherWeapon(start));
    press(app, 'cancel', 'down', 'confirm');
    expect(snap(app).screen).toBe('hub');
    select(app, 'garage');
    expect(garage(app).machine).toBeNull();
    refit(app, start.build.rightHand!);
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false });
    refit(app, otherWeapon(start));
    press(app, 'cancel');
    expect(garage(app).mode).toBe('unsaved');
  });
});

describe('another saved build on the floor is no change of the one that was there', () => {
  test('a part changed so that the build is, part for part, another saved build: the plate says that one, and the door does not ask', () => {
    // The second place holds the first place's build with another weapon in hand: one part apart.
    const base = nameLoadout(hangar(), 6, 'KESTREL');
    const weapon = otherWeapon(base);
    const twin = nameLoadout(saveLoadout(wearing(base, { ...base.build, rightHand: weapon }), 1), 1, 'HERON');
    const start = loadLoadout(twin, 6, CATALOG);
    const { app, store } = inGarage(start);
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false });
    refit(app, weapon);
    expect(garage(app).machine).toEqual({ place: 1, name: 'HERON', changed: false });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['HERON']);
    expect(savedGame(store).machine).toBe(1);
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    // It flies as HERON, and KESTREL is as it was saved.
    expect(savedBuilds(savedGame(store))[6]).toEqual(savedBuilds(start)[6]);
    accept(app, 'patrol');
    expect(snap(app)).toMatchObject({ machine: 'HERON' });
  });


  test('a saved build turned to at the briefing is the machine on the floor afterwards', () => {
    const { app, store } = inHub(nameLoadout(hangar(), 6, 'KESTREL'));
    expect(savedGame(store).machine).toBe(6);
    select(app, 'contracts');
    select(app, 'patrol');
    for (let i = 0; i < 8 && snap(app).menu.items[snap(app).menu.cursor]?.id !== 'build'; i++) press(app, 'down');
    press(app, 'left');
    const chosen = (snap(app).briefing as unknown as { build: { slot: number | null } }).build.slot;
    expect(chosen).toBe(5);
    select(app, 'accept');
    const kept = savedGame(store);
    expect([kept.machine, changedFrom(kept)]).toEqual([5, null]);
    expect(kept.build).toEqual(savedBuilds(kept)[5]);
  });
});
