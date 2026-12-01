import { ARCHETYPES, adviceFor, canFollow, type Archetype } from '../../src/core/archetype';
import { validatePlayerBuild } from '../../src/core/build';
import {
  changedFrom, clearLoadout, equip, fits, loadLoadout, nameLoadout, noteFlight, saveLoadout, savedBuilds, savedNames, savedRecords,
  type BuildSlot, type GameState, type ServiceRecord,
} from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import { setLanguage, type Language } from '../../src/content/language';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { CATALOG } from '../../src/content/parts';
import SPRITES from '../../src/content/sprites.json';
import { STRINGS } from '../../src/content/strings';
import type { App } from '../../src/ui/app';
import { GarageFlow } from '../../src/ui/garageFlow';
import { layoutMech, type SpriteSize, type SpriteSlot } from '../../src/ui/mechLayout';
import { COLORS, OVER_PICTURE, PLATE } from '../../src/ui/widgets';
import { accept, finishMission, inHub, press, savedGame, select, snap, type Store } from '../helpers/app';
import { beforeMachines, hangar, wearing } from '../helpers/builds';
import { collide, inkOf, record, type Drawn, type Written } from '../helpers/canvas';

/**
 * A machine that has been changed since it was saved, as the player meets it in the garage: the plate by the
 * machine says which saved build is on the floor and whether it has been changed, and the door asks before a
 * named machine is flown out changed.
 */
afterEach(() => setLanguage('en'));

const drawn = (app: App): Drawn => record((ctx) => app.draw(ctx));
const late = (kind: Archetype): Build => ARCHETYPE_BUILDS[kind].late;
/** The hand weapons of the other classes' builds that the build on the floor can carry in its right hand and still deploy. */
function otherWeapons(game: GameState): string[] {
  const fitting = ARCHETYPES.map((kind) => late(kind).rightHand)
    .filter((id): id is string => !!id && id !== game.build.rightHand && validatePlayerBuild({ ...game.build, rightHand: id }, CATALOG).length === 0);
  return [...new Set(fitting)];
}
/** The first of them. */
function otherWeapon(game: GameState): string {
  const [first] = otherWeapons(game);
  if (!first) throw new Error('no other weapon fits');
  return first;
}
type Machine = { place: number; name: string | null; changed: boolean; killMarks: number } | null;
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
    expect(garage(named).machine).toEqual({ place: 6, name: 'KESTREL', changed: false, killMarks: 0 });
    expect(plate(drawn(named)).map((t) => [t.text, t.left, t.color])).toEqual([['KESTREL', 6, COLORS.text]]);
    const plain = inGarage(hangar()).app;
    expect(garage(plain).machine).toEqual({ place: 6, name: null, changed: false, killMarks: 0 });
    // (A place is written in the colour of small words over a picture: the name's colour is the name's.)
    expect(plate(drawn(plain)).map((t) => [t.text, t.left, t.color])).toEqual([['BUILD 7', 6, OVER_PICTURE]]);
    // A build on the floor that is kept nowhere: the lancer's place is cleared, and its build is on the floor.
    const base = hangar();
    const lancers = ARCHETYPES.indexOf('lancer');
    const loose = beforeMachines({ ...wearing(base, late('lancer')), loadouts: base.loadouts.map((build, i) => (i === lancers ? null : build)) });
    const nobody = inGarage(loose).app;
    expect(garage(nobody).machine).toBeNull();
    expect(plate(drawn(nobody))).toEqual([]);
  });

  test('a part changed: the plate says CHANGED after the name, on the pages where the build on the floor is worked on', () => {
    const start = nameLoadout(hangar(), 6, 'KESTREL');
    const { app, store } = inGarage(start);
    refit(app, otherWeapon(start));
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: true, killMarks: 0 });
    expect(changedFrom(savedGame(store))).toBe(6);
    const words = plate(drawn(app));
    expect(words.map((t) => [t.text, t.color])).toEqual([['KESTREL', COLORS.text], ['CHANGED', COLORS.heat]]);
    expect(words[1].left - words[0].right).toBeGreaterThanOrEqual(8);
    // On the list of parts of a place too, on the bench with one of them, and in the paint shop.
    press(app, 'confirm');
    expect(garage(app).mode).toBe('parts');
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL', 'CHANGED']);
    press(app, 'next');
    expect(garage(app).mode).toBe('bench');
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL', 'CHANGED']);
    press(app, 'cancel', 'cancel', 'left');
    expect(garage(app).mode).toBe('paint');
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL', 'CHANGED']);
    press(app, 'cancel');
    expect(garage(app).mode).toBe('slots');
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
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false, killMarks: 0 });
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
    expect(garage(app)).toMatchObject({ mode: 'slots', machine: { place: 6, name: 'KESTREL', changed: true, killMarks: 0 } });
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

  test('Not now: nothing is written, the garage is left, and the plate goes on saying that the machine is changed', () => {
    const { app, store, start, weapon } = changed();
    const before = savedGame(store);
    press(app, 'cancel', 'down');
    const writes = writesTo(store);
    press(app, 'confirm');
    expect(snap(app).screen).toBe('hub');
    expect(writes()).toBe(0);
    const kept = savedGame(store);
    expect(kept).toEqual(before);
    expect(savedBuilds(kept)).toEqual(savedBuilds(start));
    expect([kept.build, kept.machine, changedFrom(kept)]).toEqual([{ ...start.build, rightHand: weapon }, 6, 6]);
    // Back in the garage it is still KESTREL, changed: and B leaves, with nothing asked about that build again.
    select(app, 'garage');
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: true, killMarks: 0 });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL', 'CHANGED']);
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    // It flies as a machine with no name, and counts for nobody.
    accept(app, 'patrol');
    expect(snap(app)).toMatchObject({ machine: null, flight: null });
  });

  test('after Not now: the same build is not asked about, put back and changed the same way it is not, and another change is', () => {
    const { app, start, weapon } = changed();
    const [, second] = otherWeapons(start);
    expect(second).toBeDefined();
    press(app, 'cancel', 'down', 'confirm');
    expect(snap(app).screen).toBe('hub');
    // Put back as it was saved: nothing to ask about.
    select(app, 'garage');
    refit(app, start.build.rightHand!);
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false, killMarks: 0 });
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    // Changed again into the very build the pilot would not save: not asked again.
    select(app, 'garage');
    refit(app, weapon);
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    // Another change is another question; and answered not now, that build is not asked about again either.
    select(app, 'garage');
    refit(app, second);
    press(app, 'cancel');
    expect(garage(app).mode).toBe('unsaved');
    press(app, 'down', 'confirm');
    expect(snap(app).screen).toBe('hub');
    select(app, 'garage');
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    // The one before it is: only the last answer is remembered.
    select(app, 'garage');
    refit(app, weapon);
    press(app, 'cancel');
    expect(garage(app).mode).toBe('unsaved');
  });

  test('what was answered is not kept with the game: the next sitting asks once more, and so does the game left for the title', () => {
    const { app, store } = changed();
    press(app, 'cancel', 'down', 'confirm');
    expect(snap(app).screen).toBe('hub');
    // The game opened anew, as after the handheld was switched off.
    const again = inGarage(savedGame(store));
    expect(garage(again.app).machine).toEqual({ place: 6, name: 'KESTREL', changed: true, killMarks: 0 });
    press(again.app, 'cancel');
    expect(garage(again.app).mode).toBe('unsaved');
    // And in the same sitting, the game left for the title and continued.
    app.quitToTitle();
    app.go('title');
    press(app, 'confirm');
    expect(snap(app).screen).toBe('hub');
    select(app, 'garage');
    press(app, 'cancel');
    expect(garage(app).mode).toBe('unsaved');
  });

  test('the garage\'s own account of itself after either answer: on its first page, with what the answer left', () => {
    const start = nameLoadout(hangar(), 6, 'KESTREL');
    const worked = equip(start, 'rightHand', otherWeapon(start), CATALOG);
    const asked = (answer: 'save' | 'leave'): GarageFlow => {
      const flow = new GarageFlow(worked, CATALOG);
      expect([flow.left, flow.onInput('cancel'), flow.mode]).toEqual([null, 'stay', 'unsaved']);
      if (answer === 'leave') flow.onInput('down');
      expect(flow.question.selected?.id).toBe(answer);
      return flow;
    };
    // (Nothing is left standing on a question that has been answered.)
    const saved = asked('save');
    expect(saved.onInput('confirm')).toBe('saved');
    expect([saved.mode, saved.machine, saved.left]).toEqual(['slots', { place: 6, name: 'KESTREL', changed: false, killMarks: 0 }, null]);
    expect(savedBuilds(saved.game)[6]).toEqual(worked.build);
    const left = asked('leave');
    expect(left.onInput('confirm')).toBe('exit');
    expect([left.mode, left.machine, left.left]).toEqual(['slots', { place: 6, name: 'KESTREL', changed: true, killMarks: 0 }, worked.build]);
    expect(left.game).toBe(worked);
    // What is remembered is a build of its own: a later change of the game's does not change it.
    expect(left.left).not.toBe(worked.build);
    // A garage that is handed the build the pilot would not save does not ask about it; handed another, it does.
    expect(new GarageFlow(worked, CATALOG, { ...worked.build }).onInput('cancel')).toBe('exit');
    expect(new GarageFlow(worked, CATALOG, { ...start.build }).onInput('cancel')).toBe('stay');
  });

  test('a machine with no name is not asked about: the plate says it is changed, and B leaves', () => {
    const start = hangar();
    const { app, store } = inGarage(start);
    refit(app, otherWeapon(start));
    expect(garage(app).machine).toEqual({ place: 6, name: null, changed: true, killMarks: 0 });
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

  test('in Dutch: the question and its answers, inside the panel; and so with the widest name', () => {
    const { app } = changed('nl');
    press(app, 'cancel');
    expect(snap(app).menu.items.map((item) => item.label)).toEqual(['Bewaar', 'Niet nu']);
    const shown = drawn(app);
    const inPanel = shown.texts.filter((t) => t.left >= 162 && t.y < 190);
    expect(inPanel.map((t) => t.text)).toEqual(expect.arrayContaining(['KESTREL is gewijzigd.', 'Bewaren?', 'Bewaar', 'Niet nu', 'Niet nu: vliegt zonder naam.']));
    for (const t of inPanel) expect(t.right, t.text).toBeLessThanOrEqual(310 - 4);
    expect(inPanel.flatMap((a, i) => inPanel.slice(i + 1).filter((b) => collide(a, b)).map((b) => `${a.text} | ${b.text}`))).toEqual([]);
    // Eight of the widest letters.
    const wide = nameLoadout(hangar(), 6, 'WWWWWWWW');
    const widest = inGarage(wide, 'nl').app;
    refit(widest, otherWeapon(wide));
    press(widest, 'cancel');
    const lines = drawn(widest).texts.filter((t) => t.left >= 162 && t.y < 190);
    expect(lines.map((t) => t.text)).toContain('WWWWWWWW is gewijzigd.');
    for (const t of lines) expect(t.right, t.text).toBeLessThanOrEqual(310 - 4);
    expect(lines.flatMap((a, i) => lines.slice(i + 1).filter((b) => collide(a, b)).map((b) => `${a.text} | ${b.text}`))).toEqual([]);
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
    const before = beforeMachines(nameLoadout(hangar(), 6, 'KESTREL'));
    expect(Object.hasOwn(before, 'machine')).toBe(false);
    const { app, store } = inGarage(before);
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false, killMarks: 0 });
    refit(app, otherWeapon(before));
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: true, killMarks: 0 });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL', 'CHANGED']);
    expect(savedGame(store).machine).toBe(6);
    press(app, 'cancel');
    expect(garage(app).mode).toBe('unsaved');
  });

  test('a build fitted from the class page that a place holds already: it is that place\'s machine, and changed it is that one changed', () => {
    const lancers = ARCHETYPES.indexOf('lancer');
    const start = nameLoadout(nameLoadout(hangar(), 6, 'KESTREL'), lancers, 'PIKE');
    const { app, store } = inHub(start);
    const advice = adviceFor(start, [late('lancer')], () => true, CATALOG);
    expect([advice.toBuy, canFollow(start, advice)]).toEqual([[], true]);
    expect(app.followAdvice(advice)).toBe(true);
    expect([savedGame(store).build, savedGame(store).machine]).toEqual([late('lancer'), lancers]);
    select(app, 'garage');
    expect(garage(app).machine).toEqual({ place: lancers, name: 'PIKE', changed: false, killMarks: 0 });
    refit(app, otherWeapon(savedGame(store)));
    expect(garage(app).machine).toEqual({ place: lancers, name: 'PIKE', changed: true, killMarks: 0 });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['PIKE', 'CHANGED']);
    // And it is PIKE the door asks about, and PIKE that Save keeps.
    press(app, 'cancel');
    expect(drawn(app).texts.map((t) => t.text)).toContain('PIKE was changed.');
    press(app, 'confirm');
    const kept = savedGame(store);
    expect(savedBuilds(kept)[lancers]).toEqual(kept.build);
    expect(savedBuilds(kept)[6]).toEqual(savedBuilds(start)[6]);
    expect(kept.machine).toBe(lancers);
  });

  test('with every place full, a build fitted from the class page that none holds is nobody\'s: no plate, no question, and nothing written over', () => {
    const start = nameLoadout(hangar({ credits: 900_000 }), 6, 'KESTREL');
    expect(savedBuilds(start).every((build) => build !== null)).toBe(true);
    const { app, store } = inHub(start);
    // The lancer's build of the middle of the war: no place holds it.
    const advice = adviceFor(start, [ARCHETYPE_BUILDS.lancer.war], () => true, CATALOG);
    expect(canFollow(start, advice)).toBe(true);
    expect(app.followAdvice(advice)).toBe(true);
    const fitted = savedGame(store);
    expect(fitted.build).toEqual(ARCHETYPE_BUILDS.lancer.war);
    expect([Object.hasOwn(fitted, 'machine'), changedFrom(fitted)]).toEqual([false, null]);
    select(app, 'garage');
    expect(garage(app).machine).toBeNull();
    expect(plate(drawn(app))).toEqual([]);
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    expect([savedBuilds(savedGame(store)), savedNames(savedGame(store))]).toEqual([savedBuilds(start), savedNames(start)]);
    // Changed from there it is still nobody's.
    select(app, 'garage');
    refit(app, otherWeapon(savedGame(store)));
    expect(garage(app).machine).toBeNull();
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
  });

  test('fitted from the class page, and its place cleared afterwards: nobody\'s, and the machine flown before it is not called changed', () => {
    const lancers = ARCHETYPES.indexOf('lancer');
    const start = nameLoadout(hangar(), 6, 'KESTREL');
    const { app, store } = inHub(start);
    expect(app.followAdvice(adviceFor(start, [late('lancer')], () => true, CATALOG))).toBe(true);
    select(app, 'garage');
    expect(garage(app).machine).toEqual({ place: lancers, name: null, changed: false, killMarks: 0 });
    // The page of saved builds, the lancer's place, Clear; and back to the first page.
    press(app, 'right');
    for (let i = 0; i < lancers; i++) press(app, 'down');
    press(app, 'confirm');
    select(app, 'clear');
    expect(savedBuilds(savedGame(store))[lancers]).toBeNull();
    press(app, 'left');
    expect(garage(app)).toEqual(expect.objectContaining({ mode: 'slots', machine: null }));
    expect(plate(drawn(app))).toEqual([]);
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    expect(savedBuilds(savedGame(store))[6]).toEqual(savedBuilds(start)[6]);
  });

  test('a copy of a named machine saved into another place: it is still that machine on the floor, by name and by record', () => {
    const start = clearLoadout(noteFlight(nameLoadout(hangar(), 6, 'KESTREL'), 6, true, 3), 0);
    const { app, store } = inGarage(start);
    // The page of saved builds, the first place (which is empty), Save current build; and back.
    press(app, 'right', 'confirm');
    select(app, 'save');
    expect(savedBuilds(savedGame(store))[0]).toEqual(start.build);
    press(app, 'left');
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false, killMarks: 0 });
    expect(plate(drawn(app)).map((t) => t.text)).toEqual(['KESTREL']);
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
    // It flies as KESTREL, and the flight is KESTREL's second: the copy has flown nothing.
    accept(app, 'patrol');
    expect(snap(app)).toMatchObject({ machine: 'KESTREL', flight: 2 });
    finishMission(app);
    const records = savedRecords(savedGame(store));
    expect([records[6]!.flown, records[0]]).toEqual([2, { flown: 0, won: 0, kills: 0 }]);
  });
});

describe('the same parts in two places: every screen goes by the one the pilot loaded', () => {
  const FLOWN: Record<number, ServiceRecord> = { 0: { flown: 3, won: 2, kills: 5 }, 6: { flown: 24, won: 19, kills: 41 } };
  /** The all-rounder's build in the first place as FIRST and in the last as KESTREL, each with flights of its own; KESTREL was loaded. */
  function twins(extra: Partial<GameState> = {}): GameState {
    const base = hangar(extra);
    const two = nameLoadout(nameLoadout(saveLoadout(base, 0), 0, 'FIRST'), 6, 'KESTREL');
    expect([two.machine, savedBuilds(two)[0]]).toEqual([6, savedBuilds(two)[6]]);
    return { ...two, loadoutRecords: Array.from({ length: 7 }, (_, i) => FLOWN[i] ?? null) };
  }
  /** In the garage: the build of the first place loaded. */
  function loadFirst(app: App): void {
    select(app, 'garage');
    press(app, 'right', 'confirm');
    select(app, 'load');
    expect(garage(app)).toEqual(expect.objectContaining({ mode: 'slots', machine: { place: 0, name: 'FIRST', changed: false, killMarks: 0 } }));
    press(app, 'cancel');
    expect(snap(app).screen).toBe('hub');
  }
  const named = (app: App): string | null => (snap(app).briefing as unknown as { named: string | null }).named;
  /** The class page's line for the class under its cursor, where it says which saved build is flown. */
  function flying(app: App): string[] {
    select(app, 'pilot');
    for (let i = 0; i < 6 && snap(app).page !== 'classes'; i++) press(app, 'next');
    expect(snap(app).page).toBe('classes');
    const seen: string[] = [];
    for (let i = 0; i < ARCHETYPES.length; i++) {
      seen.push(...drawn(app).texts.map((t) => t.text).filter((text) => /^YOU FLY THIS/.test(text)));
      press(app, 'down');
    }
    press(app, 'cancel');
    return [...new Set(seen)];
  }

  test('the briefing, the launch, the bill\'s booking and the class page say KESTREL while it is the one loaded, and FIRST once that is', () => {
    const { app, store } = inHub(twins());
    expect(flying(app)).toEqual([STRINGS.classes.flyingKept(7)]);
    select(app, 'contracts');
    select(app, 'patrol');
    expect(named(app)).toBe('KESTREL');
    select(app, 'accept');
    expect(snap(app)).toMatchObject({ screen: 'battle', machine: 'KESTREL', flight: 25 });
    finishMission(app);
    let records = savedRecords(savedGame(store));
    expect([records[6]!.flown, records[0]]).toEqual([25, FLOWN[0]]);
    press(app, 'confirm');
    // The first place loaded: the same parts, and another machine.
    loadFirst(app);
    expect(savedGame(store).machine).toBe(0);
    expect(flying(app)).toEqual([STRINGS.classes.flyingKept(1)]);
    select(app, 'contracts');
    select(app, 'patrol');
    expect(named(app)).toBe('FIRST');
    select(app, 'accept');
    expect(snap(app)).toMatchObject({ screen: 'battle', machine: 'FIRST', flight: 4 });
    finishMission(app);
    records = savedRecords(savedGame(store));
    expect([records[0]!.flown, records[6]!.flown]).toEqual([4, 25]);
  });

  test('a contract on raised terms left in the air is a flight of the one that was loaded', () => {
    for (const [load, place] of [[false, 6], [true, 0]] as const) {
      const { app, store } = inHub(twins({ battlesWon: 33, credits: 60_000 }));
      if (load) loadFirst(app);
      const row = app.missions().filter((mission) => mission.id.startsWith('open-'))[0];
      app.startMission(row.id, false, null, false, null, 3);
      expect(snap(app)).toMatchObject({ screen: 'battle', flight: FLOWN[place].flown + 1 });
      const inAir = savedGame(store);
      expect(inAir.atStake).toBeGreaterThan(0);
      // The game is closed there, and opened again: the pilot walked away from it, and the machine flew it.
      const again = savedRecords(savedGame(inHub(inAir).store));
      expect([again[place]!.flown, again[6 - place]!.flown], String(place)).toEqual([FLOWN[place].flown + 1, FLOWN[6 - place].flown]);
    }
  });
});

describe('the plate stands clear of every machine', () => {
  const sizes = SPRITES as unknown as Record<string, SpriteSize>;
  /** How far down the garage draws a machine's box, and how far up the tallest part of an idle machine rises as it breathes. */
  const [FLOOR, BREATH] = [30, 1];
  /** The lowest row of the plate's letters, and of the dark edge under them. */
  const foot = Math.ceil(FLOOR - PLATE.above + (12 * 15) / 16) + 1;

  test('no head, core, arm or shoulder weapon of any frame a pilot can own reaches up into the plate\'s row', () => {
    const owned = Object.values(CATALOG).filter((part) => !!part.vendor);
    const of = (slot: BuildSlot) => owned.filter((part) => fits(part, slot)).map((part) => part.id);
    const base = late('allrounder');
    const reach = (build: Build): number => {
      const layers: Partial<Record<SpriteSlot, SpriteSize>> = {
        legs: sizes[build.legs!], core: sizes[build.core!], head: sizes[build.head!], armNear: sizes[`${build.arms}.near`], armFar: sizes[`${build.arms}.far`],
        ...(build.shoulder ? { shoulder: sizes[build.shoulder] } : {}),
      };
      for (const size of Object.values(layers)) expect(size, JSON.stringify(build)).toBeDefined();
      return FLOOR - BREATH + Math.min(...layoutMech(layers).map((cmd) => cmd.y));
    };
    const tops: [string, number][] = [];
    // Every head on every core, every pair of arms, and every shoulder weapon on every core.
    for (const core of of('core')) {
      for (const head of of('head')) tops.push([`${head} on ${core}`, reach({ ...base, core, head })]);
      for (const arms of of('arms')) tops.push([`${arms} on ${core}`, reach({ ...base, core, arms })]);
      for (const weapon of of('shoulder')) tops.push([`${weapon} on ${core}`, reach({ ...base, core, shoulder: weapon })]);
    }
    expect(tops.length).toBeGreaterThan(200);
    const tallest = tops.reduce((a, b) => (b[1] < a[1] ? b : a));
    expect(tallest[1], tallest[0]).toBeGreaterThanOrEqual(foot);
    // (The margin is a pixel or two: a frame taller than the tallest there is would have this to answer to.)
    expect(tallest[1] - foot).toBeLessThanOrEqual(3);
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
    expect(garage(app).machine).toEqual({ place: 6, name: 'KESTREL', changed: false, killMarks: 0 });
    refit(app, weapon);
    expect(garage(app).machine).toEqual({ place: 1, name: 'HERON', changed: false, killMarks: 0 });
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
