import { createBattle, type BattleState } from '../../src/core/battle';
import type { GameState } from '../../src/core/game';
import { WEAPON_SLOTS, type Build, type EnemyDef } from '../../src/core/types';
import { ENEMIES } from '../../src/content/enemies';
import { setLanguage, type Language } from '../../src/content/language';
import { MISSIONS } from '../../src/content/missions';
import '../../src/content/nl';
import { CATALOG, DEMO_BUILD } from '../../src/content/parts';
import { SCENES } from '../../src/content/scenes';
import { STRINGS } from '../../src/content/strings';
import type { App } from '../../src/ui/app';
import { BattleFlow, type AllWeaponsLine, type BroadsideView } from '../../src/ui/battleFlow';
import { BattleScreen, SPILL } from '../../src/ui/battleScreen';
import type { SpriteStore } from '../../src/ui/sprites';
import { PANEL_Y } from '../../src/ui/stage';
import { COLORS, LINE } from '../../src/ui/widgets';
import { accept, done, inHub, press, select, snap, strong } from '../helpers/app';
import { collide, inkOf, record, type Drawn, type Written } from '../helpers/canvas';

/**
 * All weapons, as the battle's screen draws it: the line over the weapon list, on which the list's heading stood
 * (R1, what it does, and what it costs), the weapons under it where they always were, and the one line that says
 * what a broadside would come to while it is aimed.
 */
afterEach(() => setLanguage('en'));

const sprites: SpriteStore = { get: (id, fallback) => ({ image: { id } as unknown as CanvasImageSource, w: fallback.w, h: fallback.h, ox: fallback.ox, oy: fallback.oy }) };
const heavy = ENEMIES['heavy-mech'];
const edit = (s: BattleState, fn: (d: BattleState) => void): BattleState => { const c = structuredClone(s); fn(c); return c; };
const battle = (enemies: EnemyDef[] = [heavy], build: Build = DEMO_BUILD): BattleState => createBattle(build, enemies, CATALOG, 1);
/** The menu panel: from the screen's left edge to here; the panel beside it runs on to the right edge. */
const MENU_W = 154;
/** Where the list's first line is written: where its heading stood. */
const TOP = PANEL_Y + 3;

function screenOf(state: BattleState = battle(), language: Language = 'en') {
  setLanguage(language);
  const flow = new BattleFlow(state, CATALOG, { quiet: true });
  const screen = new BattleScreen(flow, sprites, CATALOG, { fast: true, background: 'bg-nowhere' });
  for (let i = 0; i < 4000 && (flow.phase !== 'action' || screen.banner); i++) screen.update(16);
  expect(flow.phase).toBe('action');
  const page = (): Drawn => record((ctx) => screen.draw(ctx));
  const choose = (id: string): void => {
    const at = flow.menu.items.findIndex((item) => item.id === id);
    expect(at, id).toBeGreaterThanOrEqual(0);
    for (let n = flow.menu.cursor; n < at; n++) screen.onInput('down');
    for (let n = flow.menu.cursor; n > at; n--) screen.onInput('up');
    screen.onInput('confirm');
  };
  /** The weapon list, and R1 in it: every weapon aimed at once. */
  const all = (): void => {
    choose('fire');
    screen.onInput('next');
    expect(flow.phase).toBe('target');
    expect(flow.broadside).not.toBeNull();
  };
  return { flow, screen, page, choose, all };
}
/** What is written in the menu panel, top to bottom and left to right. */
const inMenu = (shown: Drawn): Written[] => shown.texts.filter((t) => t.y >= PANEL_Y && t.left < MENU_W).sort((a, b) => a.y - b.y || a.left - b.left);
/** What is written in the panel beside it. */
const inPanel = (shown: Drawn): Written[] => shown.texts.filter((t) => t.y >= PANEL_Y && t.left >= MENU_W).sort((a, b) => a.y - b.y || a.left - b.left);
/** What is written over the field. */
const onField = (shown: Drawn): Written[] => shown.texts.filter((t) => t.y < PANEL_Y);
const find = (texts: Written[], text: string): Written => {
  const found = texts.find((t) => t.text === text);
  if (!found) throw new Error(`"${text}" is not written: ${texts.map((t) => t.text).join(' | ')}`);
  return found;
};

describe('the line over the weapon list', () => {
  test('on the line the heading stood on: the button, what it does; the weapons under it, each where it always was', () => {
    const { page, choose } = screenOf();
    choose('fire');
    const menu = inMenu(page());
    const key = find(menu, 'R1:');
    const name = find(menu, 'All weapons');
    // Written as every line that names a button is, and small, as what is said under each weapon is: the button in
    // the colour of something to press, and a letter's width after its colon what it does.
    expect([key.left, key.y, key.color, key.size]).toEqual([6, TOP + 1, COLORS.accent, 10]);
    expect([name.y, name.color, name.size]).toEqual([TOP + 1, COLORS.text, 10]);
    expect(name.left - key.right).toBe(4);
    expect(`${key.text} ${name.text}`).toBe(STRINGS.weaponMenu.allHint);
    // The heading is gone: the line says what the list is.
    expect(menu.map((t) => t.text)).not.toContain('WEAPONS');
    // The three weapons: a name and under it what it costs, two lines each, from the list's second line on.
    const names = ['Rivet Rifle x30', 'Arc Pistol', 'Mortar Pod x8'].map((weapon) => find(menu, weapon));
    expect(names.map((t) => [t.left, t.y])).toEqual([0, 1, 2].map((i) => [14, TOP + LINE + i * 2 * LINE]));
    const costs = ['EN 60  HEAT 12', 'EN 90  HEAT 22', 'EN 80  HEAT 30'].map((cost) => find(menu, cost));
    expect(costs.map((t) => t.y)).toEqual([0, 1, 2].map((i) => TOP + 2 * LINE - 1 + i * 2 * LINE));
    // The last line of the list ends inside the panel.
    expect(Math.max(...menu.map((t) => inkOf(t).y + inkOf(t).h))).toBeLessThanOrEqual(270 - 2);
    // Nothing of the list is written on anything else of it.
    for (const t of menu) expect(menu.filter((other) => other !== t && collide(t, other)).map((other) => other.text), t.text).toEqual([]);
  });

  test('its cost stands at the right end of the line, small and dim, clear of the words and inside the panel: in both languages', () => {
    for (const [language, words, cost] of [['en', 'All weapons', 'EN 230  HEAT 64'], ['nl', 'Alle wapens', 'EN 230  HITTE 64']] as const) {
      const { page, choose } = screenOf(undefined, language);
      choose('fire');
      const menu = inMenu(page());
      const name = find(menu, words);
      const note = find(menu, cost);
      expect([note.size, note.color], language).toEqual([10, COLORS.dim]);
      expect(note.right, language).toBeLessThanOrEqual(MENU_W - 6);
      expect(note.left - name.right, language).toBeGreaterThanOrEqual(6);
      // On the line's own row, and on no other word.
      expect(note.y, language).toBe(name.y);
      expect(menu.filter((t) => t !== note && collide(t, note)).map((t) => t.text), language).toEqual([]);
    }
    // The widest it gets: three figures of energy and of heat, in the language with the longer word for heat.
    const wide = screenOf(undefined, 'nl');
    wide.choose('fire');
    wide.flow.allWeapons = { enabled: true, note: 'EN 999  HITTE 199' };
    const menu = inMenu(wide.page());
    const note = find(menu, 'EN 999  HITTE 199');
    expect(note.right).toBeLessThanOrEqual(MENU_W - 6);
    expect(note.left - find(menu, 'Alle wapens').right).toBeGreaterThanOrEqual(6);
  });

  test('it is no row of the list: the cursor is on a weapon, goes round the weapons, and never lights the line', () => {
    const { flow, screen, page, choose } = screenOf();
    choose('fire');
    const marker = (): Written => find(inMenu(page()), '>');
    expect(marker().y).toBe(TOP + LINE);
    expect(find(inMenu(page()), 'Rivet Rifle x30').color).toBe(COLORS.accent);
    // Up from the first weapon is the last one, as it always was.
    screen.onInput('up');
    expect(flow.menu.items[flow.menu.cursor].id).toBe('shoulder');
    expect(marker().y).toBe(TOP + LINE + 2 * 2 * LINE);
    expect(find(inMenu(page()), 'Mortar Pod x8').color).toBe(COLORS.accent);
    expect(find(inMenu(page()), 'All weapons').color).toBe(COLORS.text);
    // And down from the last is the first.
    screen.onInput('down');
    expect(marker().y).toBe(TOP + LINE);
    // One marker, wherever the cursor is.
    expect(inMenu(page()).filter((t) => t.text === '>')).toHaveLength(1);
  });

  test('where it cannot be done the whole line is dim, and says why: one weapon to fire, or energy for one alone: in both languages', () => {
    const one = (d: BattleState): void => { d.units[0].fired = ['leftHand', 'shoulder']; };
    const poor = (d: BattleState): void => { d.units[0].energy = 100; };
    const cases: [Language, string, (d: BattleState) => void, string][] = [
      ['en', 'All weapons', one, 'one ready'], ['nl', 'Alle wapens', one, 'één klaar'],
      ['en', 'All weapons', poor, 'no energy'], ['nl', 'Alle wapens', poor, 'geen EN'],
    ];
    for (const [language, words, change, reason] of cases) {
      const { flow, screen, page, choose } = screenOf(edit(battle(), change), language);
      choose('fire');
      const menu = inMenu(page());
      expect([find(menu, 'R1:').color, find(menu, words).color], `${language} ${reason}`).toEqual([COLORS.dim, COLORS.dim]);
      const note = find(menu, reason);
      expect([note.color, note.size], `${language} ${reason}`).toEqual([COLORS.dim, 10]);
      expect(note.right, `${language} ${reason}`).toBeLessThanOrEqual(MENU_W - 6);
      // And R1 does nothing.
      screen.onInput('next');
      expect([flow.phase, flow.broadside], `${language} ${reason}`).toEqual(['weapon', null]);
    }
  });

  test('it is written while the weapons are listed, and at no other time', () => {
    const { page, choose, screen } = screenOf();
    const written = (): string[] => inMenu(page()).map((t) => t.text).filter((text) => text === 'All weapons' || text === 'EN 230  HEAT 64');
    expect(written()).toEqual([]);
    choose('fire');
    expect(written()).toEqual(['All weapons', 'EN 230  HEAT 64']);
    // A weapon aimed: the list of parts has its own heading there.
    screen.onInput('confirm');
    expect(written()).toEqual([]);
    screen.onInput('cancel');
    expect(written()).toEqual(['All weapons', 'EN 230  HEAT 64']);
    // All of them aimed: the same.
    screen.onInput('next');
    expect(written()).toEqual([]);
  });
});

describe('the line that says what a broadside would come to', () => {
  /** The screen with a broadside aimed, and what it would come to set as given. */
  const aiming = (language: Language, view?: Partial<BroadsideView>) => {
    const made = screenOf(undefined, language);
    made.all();
    if (view) made.flow.broadside = { ...made.flow.broadside!, ...view };
    return made;
  };

  test('each weapon\'s chance in the order they fire, and what they add up to', () => {
    const { flow, page } = aiming('en');
    // The mortar, the rifle, the pistol: what pushes hardest first.
    expect(flow.broadside!.slots).toEqual(['shoulder', 'rightHand', 'leftHand']);
    const panel = inPanel(page());
    const line = find(panel, 'HIT 62/82/87%  DMG 110');
    expect(line.left).toBe(MENU_W + 5);
    expect(line.color).toBe(COLORS.text);
    // Under the machine's parts and its balance, over nothing else.
    expect(panel.filter((t) => t !== line && collide(t, line)).map((t) => t.text)).toEqual([]);
    expect(inkOf(line).y + inkOf(line).h).toBeLessThanOrEqual(270 - 2);
    // The single shot's own line is not written with it.
    expect(panel.filter((t) => /^HIT \d+%/.test(t.text))).toEqual([]);
  });

  test('in Dutch; and at its widest, in both languages, inside the panel', () => {
    expect(find(inPanel(aiming('nl').page()), 'TREF 62/82/87%  SCH. 110').left).toBe(MENU_W + 5);
    for (const [language, text] of [['en', 'HIT 100/100/100%  DMG 9999'], ['nl', 'TREF 100/100/100%  SCH. 9999']] as const) {
      const line = find(inPanel(aiming(language, { chances: [100, 100, 100], damage: 9999 }).page()), text);
      expect(line.right, language).toBeLessThanOrEqual(310 - 6);
    }
  });

  test('one of them alone would destroy the machine: it says so, as a single shot\'s line does', () => {
    for (const [language, text] of [['en', 'HIT 100/100/100%  DESTROYS'], ['nl', 'TREF 100/100/100%  VERNIETIGT']] as const) {
      const line = find(inPanel(aiming(language, { chances: [100, 100, 100], kills: true }).page()), text);
      expect(line.color, language).toBe(COLORS.accent);
      expect(line.right, language).toBeLessThanOrEqual(310 - 6);
    }
  });

  test('two weapons: two chances', () => {
    const made = screenOf(edit(battle(), (d) => { d.units[0].energy = 150; }));
    made.all();
    expect(inPanel(made.page()).map((t) => t.text)).toContain('HIT 62/82%  DMG 81');
  });
});

describe('where the other shots of it go', () => {
  /** Two heavy mechs, and the energy to fire whatever is carried. */
  const field = (build: Build) => screenOf(edit(battle([heavy, heavy], build), (d) => { d.units[0].energy = 400; }));

  test('a fork among the weapons: the machine its hit would leap on to is marked, as while the fork alone is aimed', () => {
    const { flow, screen, page, all, choose } = field({ ...DEMO_BUILD, rightHand: 'wpn-forkbolt' });
    // The fork alone, for what the mark is and where it stands.
    choose('fire');
    choose('rightHand');
    expect(flow.preview!.fork).toBe('enemy-1');
    const alone = find(onField(page()), 'FORK');
    screen.onInput('cancel');
    expect(onField(page()).map((t) => t.text)).not.toContain('FORK');
    // All of them: the same mark over the same machine.
    screen.onInput('next');
    expect(flow.broadside).toMatchObject({ fork: 'enemy-1' });
    const marked = find(onField(page()), 'FORK');
    expect([marked.x, marked.y, marked.color, marked.size]).toEqual([alone.x, alone.y, alone.color, alone.size]);
    // Round to the other machine: the mark goes to the first.
    screen.onInput('next');
    expect(flow.broadside).toMatchObject({ fork: 'enemy-0' });
    expect(find(onField(page()), 'FORK').x).not.toBe(marked.x);
    // Without a fork among them nothing is marked so.
    const plain = field(DEMO_BUILD);
    plain.all();
    expect(onField(plain.page()).map((t) => t.text)).not.toContain('FORK');
  });

  test('a salvo among the weapons: every other machine is marked with the shot that comes to it', () => {
    const { flow, screen, page, all } = field({ ...DEMO_BUILD, shoulder: 'wpn-micro-salvo' });
    expect(screen.shared).toEqual([]);
    all();
    expect(flow.broadside).toMatchObject({ salvo: true });
    expect(screen.shared).toEqual(['enemy-1']);
    expect(onField(page()).filter((t) => t.text === SPILL)).toHaveLength(1);
    screen.onInput('next');
    expect(screen.shared).toEqual(['enemy-0']);
    // Back in the list nothing is marked; nor is it without a salvo among them.
    screen.onInput('cancel');
    expect(screen.shared).toEqual([]);
    expect(onField(page()).map((t) => t.text)).not.toContain(SPILL);
    const plain = field(DEMO_BUILD);
    plain.all();
    expect(plain.screen.shared).toEqual([]);
    expect(onField(plain.page()).map((t) => t.text)).not.toContain(SPILL);
  });
});

describe('through the game', () => {
  type Battle = {
    phase: string; index: number; of: number; fork: string | null;
    allWeapons: AllWeaponsLine | null; broadside: BroadsideView | null; weapons: { slot: string; note: string }[] | null;
  };
  const fight = (app: App): Battle => snap(app).battle as unknown as Battle;
  const cursor = (app: App): string => snap(app).menu.items[snap(app).menu.cursor]?.id;
  /** A pilot past the introductions in the juggernaut, every page read, on a contract of more than one battle. */
  function onContract(): App {
    const game: GameState = { ...strong(done('intro-1', 'intro-2')), scenes: SCENES.map((scene) => scene.id), lessons: ['momentum', 'rout'] };
    const { app } = inHub(game, 7);
    select(app, 'contracts');
    const long = snap(app).menu.items.map((item) => item.id).find((id) => (MISSIONS.find((m) => m.id === id)?.battles.length ?? 0) > 1);
    if (!long) throw new Error('no contract of two battles on offer');
    press(app, 'cancel');
    accept(app, long);
    return app;
  }
  /** Lets the battle run until the pilot can act, or it is over. */
  function settle(app: App): void {
    for (let i = 0; i < 20000 && fight(app).phase === 'animating'; i++) app.update(16);
  }

  test('what the game reports: the line while the weapons are listed, and the broadside while it is aimed', () => {
    const app = onContract();
    settle(app);
    expect([fight(app).allWeapons, fight(app).broadside, fight(app).weapons]).toEqual([null, null, null]);
    select(app, 'fire');
    // The list is the weapons, and nothing else: what is said under each is theirs alone.
    const fitted = WEAPON_SLOTS.filter((slot) => snap(app).menu.items.some((item) => item.id === slot));
    expect(snap(app).menu.items.map((item) => item.id)).toEqual(fitted);
    expect(fight(app).weapons!.map((weapon) => weapon.slot)).toEqual(fitted);
    expect(fitted).toContain(cursor(app));
    expect(fight(app).allWeapons).toMatchObject({ enabled: true, note: expect.stringMatching(/^EN \d+  HEAT \d+$/) });
    expect(fight(app).broadside).toBeNull();
    // R1: all of them aimed.
    press(app, 'next');
    const view = fight(app).broadside!;
    expect(view.slots.length).toBeGreaterThanOrEqual(2);
    expect(view.chances.length).toBeGreaterThanOrEqual(1);
    expect(view.chances.length).toBeLessThanOrEqual(view.slots.length);
    expect(view.damage).toBeGreaterThan(0);
    expect(fight(app).allWeapons).toBeNull();
    // What the line said it would cost is what the aim says.
    expect(`EN ${view.energy}  HEAT ${view.heat}`).toBe((() => { press(app, 'cancel'); const note = fight(app).allWeapons!.note; press(app, 'next'); return note; })());
    press(app, 'confirm');
    expect(fight(app).broadside).toBeNull();
  });

  test('a battle fought with nothing but R1 and A is won; in the next the list opens on a weapon, as ever', () => {
    const app = onContract();
    const first = fight(app).index;
    let broadsides = 0;
    // A turn in which there is no broadside to fire is ended.
    for (let guard = 0; guard < 400 && fight(app).index === first && snap(app).screen === 'battle'; guard++) {
      settle(app);
      if (fight(app).phase !== 'action') { press(app, 'confirm'); continue; }
      if (!snap(app).menu.items.find((item) => item.id === 'fire')!.enabled) { select(app, 'endTurn'); continue; }
      select(app, 'fire');
      if (!fight(app).allWeapons!.enabled) { press(app, 'cancel'); select(app, 'endTurn'); continue; }
      press(app, 'next');
      expect(fight(app).broadside).not.toBeNull();
      press(app, 'confirm');
      broadsides++;
    }
    expect(broadsides).toBeGreaterThan(0);
    expect(snap(app).screen).toBe('battle');
    expect(fight(app).index).toBe(first + 1);
    settle(app);
    expect(fight(app).phase).toBe('action');
    select(app, 'fire');
    expect(WEAPON_SLOTS as readonly string[]).toContain(cursor(app));
    expect(snap(app).menu.items.map((item) => item.id).every((id) => (WEAPON_SLOTS as readonly string[]).includes(id))).toBe(true);
  });
});
