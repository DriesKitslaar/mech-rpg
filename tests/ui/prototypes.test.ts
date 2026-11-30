import { ARCHETYPES, archetypeOf, type Archetype } from '../../src/core/archetype';
import { DRIVE_MAX } from '../../src/core/battle';
import { validatePlayerBuild } from '../../src/core/build';
import type { Mission } from '../../src/core/campaign';
import type { Settlement } from '../../src/core/economy';
import type { GameState } from '../../src/core/game';
import { xpForLevel } from '../../src/core/pilot';
import { PROTOTYPE_AT, provedAs, proving } from '../../src/core/prototypes';
import type { Build } from '../../src/core/types';
import { ARCHETYPE_BUILDS, STAGES, prototypeBuild } from '../../src/content/archetypeBuilds';
import { setLanguage, type Language } from '../../src/content/language';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { CATALOG, PROTOTYPES } from '../../src/content/parts';
import { STRINGS } from '../../src/content/strings';
import { soundsForEvent } from '../../src/platform/audio';
import { prototypeToasts, type App } from '../../src/ui/app';
import { BRIEFING_CHARS, PROVING_ROW, type ProvingView } from '../../src/ui/briefingScreen';
import { LOGICAL_W } from '../../src/ui/display';
import { compareParts, partLines } from '../../src/ui/partInfo';
import { COLORS, LINE, STRIPE_COLOR } from '../../src/ui/widgets';
import { done, finishMission, inHub, press, retreat, savedGame, select, snap, strong } from '../helpers/app';
import { record, type Drawn, type Written } from '../helpers/canvas';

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

/* ---- Where a pilot sees it ---- */

const brief = (app: App): { terms: { level: number } | null; prototypes: ProvingView | null } => snap(app).briefing as never;
const drawn = (app: App): Drawn => record((ctx) => app.draw(ctx));
const written = (shown: Drawn, text: string): Written => {
  const found = shown.texts.filter((t) => t.text === text);
  expect(found, text).toHaveLength(1);
  return found[0];
};
const toRow = (app: App, id: string): void => {
  for (let i = 0; i < 8 && snap(app).menu.items[snap(app).menu.cursor]?.id !== id; i++) press(app, 'down');
  expect(snap(app).menu.items[snap(app).menu.cursor]?.id).toBe(id);
};
/** At the briefing of the lightest contract of the board, the cursor on its terms, turned to a level. */
function onTerms(saved: GameState, level: number, language: Language = 'en'): App {
  const { app } = inHub({ ...saved, settings: { ...saved.settings, language } });
  setLanguage(language);
  const id = light(app).id;
  select(app, 'contracts');
  select(app, id);
  expect(snap(app).screen).toBe('briefing');
  toRow(app, 'terms');
  for (let i = 0; i < level; i++) press(app, 'right');
  expect(brief(app).terms!.level).toBe(level);
  return app;
}
const kindOf = (saved: GameState): Archetype => archetypeOf(saved.build, CATALOG);
const P = STRINGS.prototypes;
const B = STRINGS.briefing;

describe('the briefing says what a win on raised terms counts', () => {
  test('on the page of raised terms: how much, for the class of the build, and how far that class and the Saker stand', () => {
    const saved = pilot({ raised: [4, 0, 0] });
    const kind = kindOf(saved);
    const app = onTerms({ ...saved, proved: { [kind]: 4 } }, 3);
    expect(brief(app).prototypes).toEqual({ counts: 3, kind, have: 4, need: PROTOTYPE_AT, out: false, total: 4, next: 15 });
    const shown = drawn(app);
    const first = written(shown, P.counts(3));
    const second = written(shown, `${P.towards(STRINGS.classes.names[kind], 4, PROTOTYPE_AT)}   ${P.saker(4, 15)}`);
    expect(first).toMatchObject({ left: 12, y: 78 + 15 + PROVING_ROW * LINE, color: COLORS.armor });
    expect(second).toMatchObject({ left: 12, y: 78 + 15 + (PROVING_ROW + 1) * LINE, color: COLORS.dim });
    // Under what the terms stake, with a row between; over what the odds are, and over the hint.
    const bond = shown.texts.find((t) => t.color === COLORS.heat && t.left === 12 && t.y === 78 + 15 + 2 * LINE)!;
    expect(bond).toBeDefined();
    expect(first.y - bond.y).toBe(2 * LINE);
    expect(written(shown, B.termsHint).y).toBeGreaterThanOrEqual(second.y + LINE);
    for (const line of [first, second]) expect(line.right, line.text).toBeLessThanOrEqual(LOGICAL_W - 12);
    // Each level counts itself.
    for (const level of [1, 2]) expect(brief(onTerms({ ...saved, proved: { [kind]: 4 } }, level)).prototypes!.counts).toBe(level);
  });

  test('on Standard nothing is counted, and nothing is said', () => {
    const app = onTerms(pilot({ raised: [4, 0, 0] }), 0);
    expect(brief(app).prototypes).toBeNull();
    expect(drawn(app).texts.some((t) => t.text.startsWith(P.counts(0).split(':')[0]))).toBe(false);
  });

  test('a class whose prototype is out says so in place of its count; the Saker is still counted', () => {
    const saved = pilot({ raised: [0, 0, 6] });
    const kind = kindOf(saved);
    const app = onTerms({ ...saved, proved: { [kind]: 9 } }, 2);
    expect(brief(app).prototypes).toMatchObject({ out: true, have: 9, total: 18, next: 30 });
    written(drawn(app), `${P.out(STRINGS.classes.names[kind])}   ${P.saker(18, 30)}`);
  });

  test('with every part of the Saker out the class alone is said; with the class out as well, nothing is', () => {
    const saved = pilot({ raised: [0, 0, 20] });
    const kind = kindOf(saved);
    const counting = onTerms({ ...saved, proved: { [kind]: 2 } }, 1);
    expect(brief(counting).prototypes).toMatchObject({ out: false, total: 60, next: null });
    written(drawn(counting), P.towards(STRINGS.classes.names[kind], 2, PROTOTYPE_AT));
    const done = onTerms({ ...saved, proved: { [kind]: 6 } }, 1);
    expect(brief(done).prototypes).toBeNull();
    expect(drawn(done).texts.some((t) => t.text === P.counts(1))).toBe(false);
  });

  test('the next part of the Saker is the first the total has not reached', () => {
    const next = (total: number): number | null => brief(onTerms(pilot({ raised: [total, 0, 0] }), 1)).prototypes?.next ?? null;
    expect([0, 14, 15, 29, 30, 44, 45, 59].map(next)).toEqual([15, 15, 30, 30, 45, 45, 60, 60]);
  });

  test('in Dutch both lines fit the page, for every class', () => {
    for (const kind of ARCHETYPES) {
      const saved = pilot({ raised: [0, 9, 0], proved: { [kindOf(pilot())]: 6 } });
      const app = onTerms(saved, 3, 'nl');
      const view = brief(app).prototypes!;
      const shown = drawn(app);
      const NL = STRINGS_NL.prototypes;
      // The longest it can be for this class, whatever the build on the floor is: the name of the class, released, and the Saker's count.
      const longest = `${NL.out(STRINGS_NL.classes.names[kind])}   ${NL.saker(59, 60)}`;
      expect(longest.length, longest).toBeLessThanOrEqual(BRIEFING_CHARS);
      for (const text of [NL.counts(view.counts)]) expect(written(shown, text).right).toBeLessThanOrEqual(LOGICAL_W - 12);
    }
    for (const kind of ARCHETYPES) {
      const longest = `${P.out(STRINGS.classes.names[kind])}   ${P.saker(59, 60)}`;
      expect(longest.length, longest).toBeLessThanOrEqual(BRIEFING_CHARS);
    }
  });
});

/** From the hub to the page of classes, the cursor on a class. */
function onClass(saved: GameState, kind: Archetype, language: Language = 'en'): App {
  const { app } = inHub({ ...saved, settings: { ...saved.settings, language } });
  setLanguage(language);
  select(app, 'pilot');
  for (let i = 0; i < 6 && snap(app).page !== 'classes'; i++) press(app, 'next');
  expect(snap(app).page).toBe('classes');
  for (let i = 0; i < ARCHETYPES.length && (snap(app).classes as { kind: Archetype }).kind !== kind; i++) press(app, 'down');
  expect((snap(app).classes as { kind: Archetype }).kind).toBe(kind);
  return app;
}
type ClassView = { kind: Archetype; flown: Archetype; prototype: { have: number; need: number; part: string | null } | null; advice: { build: Build; toBuy: string[]; cost: number; unsold: string[] } };
const classes = (app: App): ClassView => snap(app).classes as ClassView;

describe('the page of classes says how each class stands with its prototype', () => {
  test('a class that has counted something says how far it is, at the end of its title line', () => {
    const app = onClass(pilot({ proved: { bastion: 4 } }), 'bastion');
    expect(classes(app).prototype).toEqual({ have: 4, need: PROTOTYPE_AT, part: null });
    expect(written(drawn(app), P.page(4, PROTOTYPE_AT))).toMatchObject({ y: 121, right: LOGICAL_W - 12, color: COLORS.dim });
  });

  test('once it is out it says the part\'s name, lit', () => {
    const app = onClass(pilot({ proved: { bastion: 6 } }), 'bastion');
    expect(classes(app).prototype).toEqual({ have: 6, need: PROTOTYPE_AT, part: 'Parry Plate' });
    expect(written(drawn(app), P.pageOut('Parry Plate'))).toMatchObject({ y: 121, right: LOGICAL_W - 12, color: STRIPE_COLOR });
  });

  test('a class that has counted nothing says so, once the pilot has won on raised terms at all: every class is counted from then', () => {
    const app = onClass(pilot({ proved: { bastion: 4 }, raised: [4, 0, 0] }), 'artillery');
    expect(classes(app).prototype).toEqual({ have: 0, need: PROTOTYPE_AT, part: null });
    expect(written(drawn(app), P.page(0, PROTOTYPE_AT))).toMatchObject({ y: 121, right: LOGICAL_W - 12, color: COLORS.dim });
    // A game from before the round, with wins on raised terms and nothing written of the classes: every class at nothing.
    for (const kind of ARCHETYPES) expect(classes(onClass(pilot({ raised: [0, 2, 0] }), kind)).prototype, kind).toEqual({ have: 0, need: PROTOTYPE_AT, part: null });
  });

  test('a pilot who has never won on raised terms is told nothing of prototypes on any class', () => {
    for (const kind of ARCHETYPES) {
      const app = onClass(pilot(), kind);
      expect(classes(app).prototype, kind).toBeNull();
      expect(drawn(app).texts.some((t) => t.text.startsWith('PROTOTYPE')), kind).toBe(false);
    }
    // (Not for terms raised and lost either: nothing is counted of them.)
    expect(proving(pilot({ raised: [0, 0, 0] }))).toBe(0);
    expect(classes(onClass(pilot({ raised: [0, 0, 0] }), 'artillery')).prototype).toBeNull();
  });

  test('it stands clear of what says the class is the one flown, and of a crown holder\'s title, in both languages', () => {
    for (const language of ['en', 'nl'] as const) {
      for (const kind of ARCHETYPES) {
        for (const count of [4, 6]) {
          const base = pilot({ proved: { [kind]: count }, crowns: [...ARCHETYPES] as never });
          // With the pilot's own machine on the floor, and with a machine of the class on it: then the line says that too.
          const build = ARCHETYPE_BUILDS[kind].late;
          const inClass = { ...base, build, inventory: { ...base.inventory, ...Object.fromEntries(Object.values(build).map((id) => [id, Math.max(1, base.inventory[id] ?? 0)])) } };
          expect(kindOf(inClass), kind).toBe(kind);
          for (const saved of [base, inClass]) {
            const flown = kindOf(saved) === kind;
            const app = onClass(saved, kind, language);
            const S = language === 'nl' ? STRINGS_NL : STRINGS;
            const line = drawn(app).texts.filter((t) => t.y === 121).sort((a, b) => a.left - b.left);
            expect(line.length, `${language} ${kind}`).toBe(flown ? 3 : 2);
            expect(line.some((t) => t.text === S.classes.yours), `${language} ${kind}`).toBe(flown);
            for (let i = 1; i < line.length; i++) expect(line[i].left, `${language} ${kind} ${count}: ${line[i - 1].text} | ${line[i].text}`).toBeGreaterThanOrEqual(line[i - 1].right + 4);
            expect(line.at(-1)!.right).toBeLessThanOrEqual(LOGICAL_W - 12);
          }
        }
      }
    }
  });
});

describe('the build the page proposes for a class', () => {
  const stage = (kind: Archetype): Build[] => STAGES.map((s) => ARCHETYPE_BUILDS[kind][s]);
  const fitted = (kind: Archetype): Build[] => stage(kind).map((build) => prototypeBuild(kind, build, CATALOG))
    .filter((build) => validatePlayerBuild(build, CATALOG).length === 0 && archetypeOf(build, CATALOG) === kind);

  test('for every class at least one of its three builds carries its prototype, and stays of the class', () => {
    for (const kind of ARCHETYPES) {
      const builds = fitted(kind);
      expect(builds.length, kind).toBeGreaterThanOrEqual(1);
      for (const build of builds) {
        expect(Object.values(build), kind).toContain(PROTOTYPES[kind]);
        // It is the build it was, but for the one part.
        const from = stage(kind).find((was) => Object.entries(was).filter(([slot, id]) => build[slot as keyof Build] !== id).length <= 1);
        expect(from, kind).toBeDefined();
      }
    }
    // Which of them do: the measure of how heavy the prototypes are. (The Trident is a heavy salvo, and the
    // all-rounder's first machine has no room for anything.)
    expect(Object.fromEntries(ARCHETYPES.map((kind) => [kind, fitted(kind).length]))).toEqual({
      duellist: 3, marksman: 3, artillery: 1, lancer: 3, bastion: 3, skirmisher: 3, allrounder: 2,
    });
    // And the build of the late game, which is the one a pilot flies when a prototype comes out, carries it in every class.
    for (const kind of ARCHETYPES) {
      const late = prototypeBuild(kind, ARCHETYPE_BUILDS[kind].late, CATALOG);
      expect(validatePlayerBuild(late, CATALOG), kind).toEqual([]);
      expect(archetypeOf(late, CATALOG), kind).toBe(kind);
    }
  });

  test('the prototype goes where the part it answers was', () => {
    const swapped = (kind: Archetype, build: Build): string[] =>
      Object.entries(prototypeBuild(kind, build, CATALOG)).filter(([slot, id]) => build[slot as keyof Build] !== id).map(([slot]) => slot);
    // A duellist's blade, whichever hand it is in, and of two blades the lesser: the build keeps its best.
    expect(swapped('duellist', ARCHETYPE_BUILDS.duellist.early)).toEqual(['rightHand']);
    expect(swapped('duellist', ARCHETYPE_BUILDS.duellist.late)).toEqual(['leftHand']);
    const two = ARCHETYPE_BUILDS.duellist.war;
    const damage = (id: string | undefined): number => (CATALOG[id!] as { damage: number }).damage;
    expect([CATALOG[two.rightHand!], CATALOG[two.leftHand!]].every((held) => held.kind === 'weapon' && held.melee === true)).toBe(true);
    expect(damage(two.leftHand)).toBeLessThan(damage(two.rightHand));
    expect(swapped('duellist', two)).toEqual(['leftHand']);
    // The other way round, the right hand's goes; and where they hit as hard, the right hand's.
    expect(swapped('duellist', { ...two, rightHand: two.leftHand, leftHand: two.rightHand })).toEqual(['rightHand']);
    expect(swapped('duellist', { ...two, leftHand: two.rightHand })).toEqual(['rightHand']);
    // A sharpshooter's charged weapon.
    expect(swapped('marksman', ARCHETYPE_BUILDS.marksman.war)).toEqual(['rightHand']);
    expect(swapped('artillery', ARCHETYPE_BUILDS.artillery.late)).toEqual(['shoulder']);
    expect(swapped('lancer', ARCHETYPE_BUILDS.lancer.late)).toEqual(['generator']);
    expect(swapped('bastion', ARCHETYPE_BUILDS.bastion.war)).toEqual(['leftHand']);
    expect(swapped('skirmisher', ARCHETYPE_BUILDS.skirmisher.late)).toEqual(['booster']);
    expect(swapped('allrounder', ARCHETYPE_BUILDS.allrounder.late)).toEqual(['rightHand']);
  });

  test('until the prototype is on the shelf the page proposes what it always proposed', () => {
    const rich = { credits: 500_000, arenaRank: 10, cycle: 1 };
    for (const kind of ARCHETYPES) {
      const before = classes(onClass(pilot({ ...rich }), kind)).advice.build;
      expect(Object.values(before), kind).not.toContain(PROTOTYPES[kind]);
      expect(stage(kind), kind).toContainEqual(before);
      // And one point short of it changes nothing.
      expect(classes(onClass(pilot({ ...rich, proved: { [kind]: PROTOTYPE_AT - 1 } }), kind)).advice.build, kind).toEqual(before);
    }
  });

  test('once it is, and can be paid for, the page proposes a build with it, and A buys and fits it', () => {
    for (const kind of ARCHETYPES) {
      const saved = pilot({ credits: 500_000, arenaRank: 10, cycle: 1, proved: { [kind]: PROTOTYPE_AT } });
      const { app, store } = (() => {
        const made = inHub(saved);
        select(made.app, 'pilot');
        for (let i = 0; i < 6 && snap(made.app).page !== 'classes'; i++) press(made.app, 'next');
        for (let i = 0; i < ARCHETYPES.length && (snap(made.app).classes as { kind: Archetype }).kind !== kind; i++) press(made.app, 'down');
        return made;
      })();
      const advice = classes(app).advice;
      expect(Object.values(advice.build), kind).toContain(PROTOTYPES[kind]);
      expect(advice.unsold, kind).toEqual([]);
      // The dearest of those it could have proposed: the last that carries the part.
      expect(advice.build, kind).toEqual(fitted(kind).at(-1));
      press(app, 'confirm');
      press(app, 'down');
      press(app, 'confirm');
      expect(savedGame(store).build, kind).toEqual(advice.build);
      expect(savedGame(store).inventory[PROTOTYPES[kind]], kind).toBe(1);
    }
  });

  test('a build with the prototype is never proposed in place of a better build without it', () => {
    let stepped = 0;
    for (const kind of ARCHETYPES) {
      const late = ARCHETYPE_BUILDS[kind].late;
      const proven = prototypeBuild(kind, late, CATALOG);
      const fitted = Object.values(pilot().build);
      // A pilot who owns nothing of the late build but what the machine on the floor wears, with the prototype out.
      const bare = (credits: number): GameState => {
        const base = pilot({ arenaRank: 10, cycle: 1, proved: { [kind]: PROTOTYPE_AT } });
        const named = new Set([...Object.values(late), PROTOTYPES[kind]]);
        return { ...base, credits, inventory: Object.fromEntries(Object.entries(base.inventory).filter(([id]) => !named.has(id) || fitted.includes(id))) };
      };
      // What the pilot still has to pay for a build.
      const rest = (build: Build): number => Object.values(build).filter((id) => !fitted.includes(id)).reduce((sum, id) => sum + CATALOG[id].price, 0);
      expect(rest(proven), kind).toBeGreaterThan(rest(late));
      // The page of the class for a pilot with exactly so much in hand as it is looked at. (Opening the game pays for
      // the medals its record has earned: what is in hand is read from the game, not from what it was kept with.)
      const paid = snap(onClass(bare(0), kind)).credits!;
      const withInHand = (credits: number) => {
        const app = onClass(bare(credits - paid), kind);
        expect(snap(app).credits, kind).toBe(credits);
        return classes(app).advice;
      };
      // With the price of the late build in hand and not a credit more: the late build, as before the prototype came out.
      expect(withInHand(rest(late)).build, kind).toEqual(late);
      // With the prototype's price on top of it: the late build with the prototype.
      expect(withInHand(rest(proven)).build, kind).toEqual(proven);
      // One credit short of that, the late build still: not a humbler build because the prototype fits in it.
      expect(withInHand(rest(proven) - 1).build, kind).toEqual(late);
      // (For the classes whose build of the war carries the prototype too, that was the trap: it costs no more than the late build.)
      const war = prototypeBuild(kind, ARCHETYPE_BUILDS[kind].war, CATALOG);
      if (validatePlayerBuild(war, CATALOG).length === 0 && rest(war) <= rest(late)) stepped += 1;
    }
    expect(stepped).toBeGreaterThanOrEqual(4);
  });

  test('where it cannot be paid for, the page proposes what can', () => {
    const kind: Archetype = 'lancer';
    const poor = classes(onClass(pilot({ credits: 0, arenaRank: 10, cycle: 1, proved: { [kind]: PROTOTYPE_AT } }), kind)).advice;
    // Nothing is paid for with nothing: the page shows the one that takes least to complete, which is no build with a part at six thousand.
    expect(Object.values(poor.build)).not.toContain(PROTOTYPES[kind]);
  });
});

describe('a prototype coming onto the shelf is announced', () => {
  const said = (app: App): (string | null)[] => [snap(app).toast, ...snap(app).toasts];
  const before = (more: Partial<GameState> = {}): GameState => pilot(more);

  test('a win that takes a class to six says the part by its name', () => {
    const was = before({ proved: { lancer: 5 }, raised: [5, 0, 0] });
    const now = { ...was, proved: { lancer: 6 }, raised: [6, 0, 0] };
    expect(prototypeToasts(was, now)).toEqual([{ id: 'proven:gen-breeder', heading: P.released, title: 'Breeder Pile', sound: 'entry' }]);
    expect(prototypeToasts(was, was)).toEqual([]);
    expect(prototypeToasts(null, now)).toEqual([]);
  });

  test('a win that takes the total past a step of the Saker says that part', () => {
    const was = before({ raised: [14, 0, 0] });
    expect(prototypeToasts(was, { ...was, raised: [14, 1, 0] }).map((t) => t.title)).toEqual(['Saker Visor']);
    expect(prototypeToasts(before({ raised: [0, 0, 19] }), before({ raised: [0, 0, 20] })).map((t) => t.title)).toEqual(['Saker Core']);
    // Under a heading of its own: a part of the test frame is no prototype, and is not announced as one.
    expect(prototypeToasts(was, { ...was, raised: [14, 1, 0] })).toEqual([{ id: 'proven:head-saker', heading: P.releasedFrame, title: 'Saker Visor', sound: 'entry' }]);
    expect([P.released, P.releasedFrame]).toEqual(['PROTOTYPE RELEASED', 'TEST FRAME RELEASED']);
    expect([STRINGS_NL.prototypes.released, STRINGS_NL.prototypes.releasedFrame]).toEqual(['PROTOTYPE KOMT VRIJ', 'TESTFRAME KOMT VRIJ']);
  });

  test('both at once are said one after the other; more than two are counted', () => {
    const was = before({ proved: { bastion: 4 }, raised: [14, 0, 0] });
    const both = { ...was, proved: { bastion: 6 }, raised: [14, 1, 0] };
    expect(prototypeToasts(was, both).map((t) => t.title).sort()).toEqual(['Parry Plate', 'Saker Visor']);
    expect(Object.fromEntries(prototypeToasts(was, both).map((t) => [t.title, t.heading]))).toEqual({ 'Parry Plate': P.released, 'Saker Visor': P.releasedFrame });
    const many = { ...was, proved: { bastion: 6, lancer: 6 }, raised: [14, 1, 0] };
    // (No one win frees three: were it ever to happen, they are counted as what they all are, parts.)
    expect(prototypeToasts(was, many)).toEqual([expect.objectContaining({ heading: P.released, title: '3 parts' })]);
    expect([P.several(3), STRINGS_NL.prototypes.several(3)]).toEqual(['3 parts', '3 delen']);
  });

  test('flown and booked: the win that earns a prototype says so on the bill', () => {
    // Three counted already for the class of the build on the floor: one win on the top terms is the six.
    const kind = kindOf(pilot());
    const { app, store } = inHub(pilot({ proved: { [kind]: 3 }, raised: [0, 0, 1] }));
    expect(app.stock().map((part) => part.id)).not.toContain(PROTOTYPES[kind]);
    expect(said(app)).not.toContain(`proven:${PROTOTYPES[kind]}`);
    app.startMission(light(app).id, false, null, false, null, 3);
    finishMission(app);
    expect(bill(app).won).toBe(true);
    expect(provedAs(savedGame(store), kind)).toBe(6);
    // (What is waiting to be said is known by what it is of: the part.)
    expect(said(app)).toContain(`proven:${PROTOTYPES[kind]}`);
    expect(app.stock().map((part) => part.id)).toContain(PROTOTYPES[kind]);
  });

  test('a game from before the round that had already won on raised terms finds what its total earned on the shelf, and is told nothing as it opens', () => {
    const { app, store } = inHub(pilot({ raised: [20, 0, 0] }));
    expect(savedGame(store).proved).toBeUndefined();
    expect(app.stock().map((part) => part.id)).toContain('head-saker');
    expect(app.stock().map((part) => part.id)).not.toContain('arms-saker');
    expect(said(app).filter((id) => id?.startsWith('proven:'))).toEqual([]);
  });
});

describe('in the battle', () => {
  const flyIn = (build: Partial<Build>): App => {
    const base = pilot();
    const fitted = { ...base.build, ...build };
    const inventory = { ...base.inventory, ...Object.fromEntries(Object.values(fitted).map((id) => [id, Math.max(1, base.inventory[id] ?? 0)])) };
    const { app } = inHub({ ...base, build: fitted, inventory });
    app.startMission(light(app).id);
    expect(snap(app).screen).toBe('battle');
    // To the pilot's first move: the menu is not on the screen before it.
    for (let i = 0; i < 4000 && snap(app).battle?.phase !== 'action'; i++) { app.update(16); if (snap(app).battle?.phase !== 'action' && snap(app).battle?.phase !== 'animating') press(app, 'confirm'); }
    expect(snap(app).battle?.phase).toBe('action');
    return app;
  };
  const rows = (app: App): string[] => record((ctx) => app.draw(ctx)).texts.map((t) => t.text);

  test('a boost that is paid for in heat says the heat where any other says the energy', () => {
    const torch = rows(flyIn({ booster: 'bst-torch' }));
    expect(torch.some((text) => text === `${STRINGS.actions.boost}  ${STRINGS.meters.heat} +24`)).toBe(true);
    expect(torch.some((text) => text.startsWith(`${STRINGS.actions.boost}  ${STRINGS.meters.energy}`))).toBe(false);
    const usual = rows(flyIn({ booster: 'bst-vector' }));
    expect(usual.some((text) => text.startsWith(`${STRINGS.actions.boost}  ${STRINGS.meters.energy} `))).toBe(true);
    expect(usual.some((text) => text.includes(STRINGS.meters.heat) && text.startsWith(STRINGS.actions.boost))).toBe(false);
  });

  test('with the cursor on a boost that would overheat the machine, the game says so where it says everything: on the bar and in what it reports', () => {
    const app = flyIn({ booster: 'bst-torch' });
    const message = (): string => (snap(app).battle as unknown as { message: string }).message;
    const standing = message();
    expect(standing).not.toBe(STRINGS.boostWarning);
    // The machine is made hot: twenty-four more would be past its hundred.
    (app as unknown as { current: { flow: { state: { units: { heat: number }[] } } } }).current.flow.state.units[0].heat = 80;
    const at = snap(app).menu.items.findIndex((item) => item.id === 'boost');
    expect(at).toBeGreaterThanOrEqual(0);
    for (let n = snap(app).menu.cursor; n < at; n++) press(app, 'down');
    for (let n = snap(app).menu.cursor; n > at; n--) press(app, 'up');
    expect(snap(app).menu.items[snap(app).menu.cursor].id).toBe('boost');
    // (The game reports its message in two places, of the screen and of the battle: both say what the bar says.)
    const reported = (): string => (snap(app) as unknown as { message: string }).message;
    expect([message(), reported()]).toEqual([STRINGS.boostWarning, STRINGS.boostWarning]);
    expect(rows(app)).toContain(STRINGS.boostWarning);
    press(app, 'down');
    expect([message(), reported()]).toEqual([standing, standing]);
    expect(rows(app)).not.toContain(STRINGS.boostWarning);
  });

  test('a core that is ready opens the battle with the Overdrive full, for a pilot who has one', () => {
    const drive = (app: App): { kind: string; value: number } | null => {
      expect(snap(app).screen).toBe('battle');
      return (snap(app) as unknown as { battle: { drive: { kind: string; value: number } | null } }).battle.drive;
    };
    const flown = (game: GameState): App => {
      const { app } = inHub(game);
      app.startMission(light(app).id);
      return app;
    };
    const saker = (game: GameState): GameState => ({ ...game, build: { ...game.build, core: 'core-saker' }, inventory: { ...game.inventory, 'core-saker': 1 } });
    // A pilot far enough along to have an Overdrive: any other core opens with the meter empty, the Saker's with it full.
    const veteran = pilot({ xp: xpForLevel(9) });
    const usual = drive(flown(veteran));
    expect(usual).not.toBeNull();
    expect(usual!.value).toBe(0);
    expect(drive(flown(saker(veteran)))).toEqual({ kind: usual!.kind, value: DRIVE_MAX });
    // The test's own pilot has no Overdrive yet: no core gives one, and there is no meter to fill.
    expect(drive(flown(pilot()))).toBeNull();
    expect(drive(flown(saker(pilot())))).toBeNull();
  });
});

describe('a machine with two prototypes', () => {
  const lancer = prototypeBuild('lancer', ARCHETYPE_BUILDS.lancer.late, CATALOG);
  const wearing = (build: Build): GameState => {
    const base = pilot();
    return { ...base, build, inventory: { ...base.inventory, ...Object.fromEntries(Object.values(build).map((id) => [id, Math.max(1, base.inventory[id] ?? 0)])) } };
  };
  const said = (app: App): string[] => record((ctx) => app.draw(ctx)).texts.map((t) => t.text);
  const errors = (app: App): string[] => (snap(app) as unknown as { garage: { errors: string[] } }).garage.errors;

  test('may not leave the garage: the garage says why, and the hangar says it on the row of the contracts', () => {
    const { app } = inHub(wearing({ ...lancer, booster: 'bst-torch' }));
    const contracts = snap(app).menu.items.find((item) => item.id === 'contracts')!;
    expect(contracts.note).toBe(STRINGS.buildErrors.prototypes);
    select(app, 'garage');
    expect(errors(app)).toEqual(['prototypes']);
    expect(said(app)).toContain('One prototype only');
  });

  test('with one of the two taken off it is a build again, and nothing is said', () => {
    const { app } = inHub(wearing(lancer));
    expect(snap(app).menu.items.find((item) => item.id === 'contracts')!.note).toBeUndefined();
    select(app, 'garage');
    expect(errors(app)).toEqual([]);
    expect(said(app)).not.toContain('One prototype only');
  });

  test('with three things the matter at once the garage says all three on its line, and the line stays on the screen', () => {
    // A great frame on the legs and the generator of a first machine, with three prototypes: too heavy, too little
    // energy for anything it carries, and more than one prototype.
    const three: Build = {
      head: 'head-sovereign', core: 'core-sovereign', arms: 'arms-sovereign', legs: 'legs-strider', generator: 'gen-kd1', booster: 'bst-phase', fcs: 'fcs-ballista',
      rightHand: 'wpn-partisan', leftHand: 'wpn-skeleton-key', shoulder: 'wpn-trident',
    };
    expect([...validatePlayerBuild(three, CATALOG)].sort()).toEqual(['insufficientEnergy', 'overweight', 'prototypes']);
    const line = (game: GameState, language: Language): Written => {
      const { app } = inHub({ ...game, settings: { ...game.settings, language } });
      setLanguage(language);
      select(app, 'garage');
      const S = language === 'nl' ? STRINGS_NL : STRINGS;
      const written = record((ctx) => app.draw(ctx)).texts.filter((t) => t.text.includes(' - ') && t.color === COLORS.danger);
      expect(written).toHaveLength(1);
      for (const fault of errors(app)) expect(written[0].text).toContain(S.buildErrors[fault as keyof typeof S.buildErrors]);
      expect(written[0].text.split(' - ')).toHaveLength(errors(app).length);
      return written[0];
    };
    for (const language of ['en', 'nl'] as const) {
      const all = line(wearing(three), language);
      expect(all.text.split(' - ')).toHaveLength(3);
      expect(all.left, language).toBeGreaterThanOrEqual(4);
      expect(all.right, language).toBeLessThanOrEqual(LOGICAL_W - 4);
      // In the large letters it would not have fitted: it is written smaller, and whole.
      expect(all.text.length * 6.4).toBeGreaterThan(LOGICAL_W - 8);
      expect(all.size).toBeLessThan(16);
      // Two things the matter are said as they always were, in the large letters.
      const two = line(wearing({ ...three, generator: 'gen-singularity' }), language);
      expect(two.text.split(' - ')).toHaveLength(2);
      expect(two.size).toBe(16);
      expect(two.right, language).toBeLessThanOrEqual(LOGICAL_W - 4);
    }
  });

  test('in Dutch the garage says it in Dutch', () => {
    const game = wearing({ ...lancer, booster: 'bst-torch' });
    const { app } = inHub({ ...game, settings: { ...game.settings, language: 'nl' } });
    setLanguage('nl');
    select(app, 'garage');
    expect(said(app)).toContain('Maar één prototype');
  });
});

describe('a prototype on the shelf, beside what it would replace', () => {
  /** The shop with the cursor on a part: everything the screen writes. */
  const onShelf = (game: GameState, id: string): string[] => {
    const { app } = inHub(game);
    select(app, 'shop');
    // To the page of the shop that has it, and down to it.
    const listed = (): string[] => snap(app).menu.items.map((item) => item.id);
    for (let i = 0; i < 16 && !listed().includes(id); i++) press(app, 'next');
    expect(listed()).toContain(id);
    for (let i = 0; i < 80 && snap(app).menu.items[snap(app).menu.cursor]?.id !== id; i++) press(app, 'down');
    expect(snap(app).menu.items[snap(app).menu.cursor]?.id).toBe(id);
    return record((ctx) => app.draw(ctx)).texts.map((t) => t.text);
  };
  /** A pilot whose class has counted far enough for its prototype, flying a hand weapon it would replace. */
  const proven = (kind: 'marksman' | 'duellist', rightHand: string): GameState => {
    const base = pilot({ proved: { [kind]: PROTOTYPE_AT } });
    return { ...base, build: { ...base.build, rightHand }, inventory: { ...base.inventory, [rightHand]: Math.max(1, base.inventory[rightHand] ?? 0) } };
  };
  const chips = (mine: string, theirs: string): string[][] => compareParts(CATALOG[mine], CATALOG[theirs]).map((row) => row.map((chip) => chip.text));

  test('the Metronome says six things of itself, and still the first of what differs: what matters most is not left out for want of room', () => {
    expect(partLines(CATALOG['wpn-metronome'])).toHaveLength(6);
    const rows = chips('wpn-metronome', 'wpn-rivet-rifle');
    expect(rows.length).toBeGreaterThanOrEqual(2);
    const said = onShelf(proven('marksman', 'wpn-rivet-rifle'), 'wpn-metronome');
    expect(said).toContain(STRINGS.partInfo.versus(CATALOG['wpn-rivet-rifle'].name));
    // The first row is the damage: it is there. The row there is no room for is not squeezed in under the panel.
    expect(rows[0][0]).toMatch(/^DMG [+-]/);
    for (const chip of rows[0]) expect(said).toContain(chip);
    for (const chip of rows[rows.length - 1]) expect(said).not.toContain(chip);
  });

  test('a part that says five has the room for all of it', () => {
    expect(partLines(CATALOG['wpn-partisan'])).toHaveLength(5);
    const rows = chips('wpn-partisan', 'wpn-arc-blade');
    const said = onShelf(proven('duellist', 'wpn-arc-blade'), 'wpn-partisan');
    expect(said).toContain(STRINGS.partInfo.versus(CATALOG['wpn-arc-blade'].name));
    expect(rows.length).toBeGreaterThanOrEqual(1);
    for (const chip of rows.flat()) expect(said).toContain(chip);
  });
});

describe('what a rebound is said as', () => {
  test('a line for the log, by both machines, and a sound', () => {
    expect(STRINGS.rebound('You', 'Halo Guard')).toBe('You throw Halo Guard back');
    expect(STRINGS.rebound('Halo Guard', 'You')).toBe('Halo Guard throws you back');
    expect(STRINGS_NL.rebound('Je', 'Halo Guard')).toBe('Je duwt Halo Guard terug');
    expect(soundsForEvent({ type: 'rebound', unit: 'player', target: 'enemy-0', amount: 30 }, 'kinetic', 0)).toEqual([{ name: 'guard', delayMs: 0 }]);
    expect(STRINGS.fx.rebound).toBe('REBOUND');
    expect(STRINGS_NL.fx.rebound).toBe('KAATST');
  });
});
