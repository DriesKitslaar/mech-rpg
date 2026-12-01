import { createBattle, type BattleState } from '../../src/core/battle';
import type { GameState } from '../../src/core/game';
import type { EnemyDef } from '../../src/core/types';
import { ENEMIES } from '../../src/content/enemies';
import { setLanguage, type Language } from '../../src/content/language';
import { MISSIONS } from '../../src/content/missions';
import '../../src/content/nl';
import { CATALOG, DEMO_BUILD } from '../../src/content/parts';
import { SCENES } from '../../src/content/scenes';
import type { App } from '../../src/ui/app';
import { BattleFlow, type BroadsideView } from '../../src/ui/battleFlow';
import { BattleScreen } from '../../src/ui/battleScreen';
import type { SpriteStore } from '../../src/ui/sprites';
import { PANEL_Y } from '../../src/ui/stage';
import { COLORS, LINE } from '../../src/ui/widgets';
import { accept, done, inHub, press, select, snap, strong } from '../helpers/app';
import { collide, inkOf, record, type Drawn, type Written } from '../helpers/canvas';

/**
 * All weapons, as the battle's screen draws it: the row on the line the weapon list's heading stood on, the
 * weapons under it where they always were, and the one line that says what a broadside would come to.
 */
afterEach(() => setLanguage('en'));

const sprites: SpriteStore = { get: (id, fallback) => ({ image: { id } as unknown as CanvasImageSource, w: fallback.w, h: fallback.h, ox: fallback.ox, oy: fallback.oy }) };
const heavy = ENEMIES['heavy-mech'];
const edit = (s: BattleState, fn: (d: BattleState) => void): BattleState => { const c = structuredClone(s); fn(c); return c; };
/** The menu panel: from the screen's left edge to here; the panel beside it runs on to the right edge. */
const MENU_W = 154;
/** Where the list's first line is written: where its heading stood. */
const TOP = PANEL_Y + 3;

function screenOf(state: BattleState = createBattle(DEMO_BUILD, [heavy], CATALOG, 1), language: Language = 'en') {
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
  return { flow, screen, page, choose };
}
/** What is written in the menu panel, top to bottom and left to right. */
const inMenu = (shown: Drawn): Written[] => shown.texts.filter((t) => t.y >= PANEL_Y && t.left < MENU_W).sort((a, b) => a.y - b.y || a.left - b.left);
/** What is written in the panel beside it. */
const inPanel = (shown: Drawn): Written[] => shown.texts.filter((t) => t.y >= PANEL_Y && t.left >= MENU_W).sort((a, b) => a.y - b.y || a.left - b.left);
const find = (texts: Written[], text: string): Written => {
  const found = texts.find((t) => t.text === text);
  if (!found) throw new Error(`"${text}" is not written: ${texts.map((t) => t.text).join(' | ')}`);
  return found;
};

describe('the row in the weapon list', () => {
  test('on the line the heading stood on; the weapons under it, each where it always was', () => {
    const { page, choose } = screenOf();
    choose('fire');
    const menu = inMenu(page());
    const row = find(menu, 'All weapons');
    expect([row.left, row.y, row.color]).toEqual([14, TOP, COLORS.text]);
    // The heading is gone: the row says what the list is.
    expect(menu.map((t) => t.text)).not.toContain('WEAPONS');
    // The three weapons: a name and under it what it costs, two lines each, from the list's second line on.
    const names = ['Rivet Rifle x30', 'Arc Pistol', 'Mortar Pod x8'].map((name) => find(menu, name));
    expect(names.map((t) => [t.left, t.y])).toEqual([0, 1, 2].map((i) => [14, TOP + LINE + i * 2 * LINE]));
    const costs = ['EN 60  HEAT 12', 'EN 90  HEAT 22', 'EN 80  HEAT 30'].map((cost) => find(menu, cost));
    expect(costs.map((t) => t.y)).toEqual([0, 1, 2].map((i) => TOP + 2 * LINE - 1 + i * 2 * LINE));
    // The last line of the list ends inside the panel.
    expect(Math.max(...menu.map((t) => inkOf(t).y + inkOf(t).h))).toBeLessThanOrEqual(270 - 2);
  });

  test('its cost stands at the right end of its line, small and dim, clear of its name and inside the panel: in both languages', () => {
    for (const [language, name, cost] of [['en', 'All weapons', 'EN 230  HEAT 64'], ['nl', 'Alle wapens', 'EN 230  HITTE 64']] as const) {
      const { page, choose } = screenOf(undefined, language);
      choose('fire');
      const menu = inMenu(page());
      const row = find(menu, name);
      const note = find(menu, cost);
      expect([note.size, note.color], language).toEqual([10, COLORS.dim]);
      expect(note.right, language).toBeLessThanOrEqual(MENU_W - 6);
      expect(note.left - row.right, language).toBeGreaterThanOrEqual(6);
      // On the row's own line, and on no other word.
      expect(Math.abs(note.y - row.y), language).toBeLessThanOrEqual(2);
      expect(menu.filter((t) => t !== note && collide(t, note)).map((t) => t.text), language).toEqual([]);
    }
    // The widest it gets: three figures of energy and of heat.
    const wide = screenOf(edit(createBattle(DEMO_BUILD, [heavy], CATALOG, 1), (d) => { d.units[0].energy = 999; }), 'nl');
    wide.flow.menu = { ...wide.flow.menu };
    wide.choose('fire');
    wide.flow.menu.items[0] = { ...wide.flow.menu.items[0], note: 'EN 999  HITTE 199' };
    const menu = inMenu(wide.page());
    const note = find(menu, 'EN 999  HITTE 199');
    expect(note.right).toBeLessThanOrEqual(MENU_W - 6);
    expect(note.left - find(menu, 'Alle wapens').right).toBeGreaterThanOrEqual(6);
  });

  test('the cursor opens on the first weapon, and one press up is on the row', () => {
    const { flow, screen, page, choose } = screenOf();
    choose('fire');
    const marker = (): Written => find(inMenu(page()), '>');
    expect(marker().y).toBe(TOP + LINE);
    expect(find(inMenu(page()), 'Rivet Rifle x30').color).toBe(COLORS.accent);
    screen.onInput('up');
    expect(flow.menu.cursor).toBe(0);
    expect(marker().y).toBe(TOP);
    expect(find(inMenu(page()), 'All weapons').color).toBe(COLORS.accent);
    expect(find(inMenu(page()), 'Rivet Rifle x30').color).toBe(COLORS.text);
  });

  test('with one weapon ready the row is dim, and so is its reason: in both languages', () => {
    for (const [language, name, reason] of [['en', 'All weapons', 'one ready'], ['nl', 'Alle wapens', 'één klaar']] as const) {
      const { page, choose } = screenOf(edit(createBattle(DEMO_BUILD, [heavy], CATALOG, 1), (d) => { d.units[0].fired = ['leftHand', 'shoulder']; }), language);
      choose('fire');
      const menu = inMenu(page());
      expect(find(menu, name).color, language).toBe(COLORS.dim);
      const note = find(menu, reason);
      expect([note.color, note.size], language).toEqual([COLORS.dim, 10]);
      expect(note.right, language).toBeLessThanOrEqual(MENU_W - 6);
    }
  });
});

describe('the line that says what a broadside would come to', () => {
  /** The screen with a broadside aimed, and what it would come to set as given. */
  const aiming = (language: Language, view?: Partial<BroadsideView>) => {
    const made = screenOf(undefined, language);
    made.choose('fire');
    made.choose('all');
    expect(made.flow.phase).toBe('target');
    if (view) made.flow.broadside = { ...made.flow.broadside!, ...view };
    return made;
  };

  test('each weapon\'s chance in the order they fire, and what they add up to', () => {
    const { page } = aiming('en');
    const panel = inPanel(page());
    const line = find(panel, 'HIT 82/87/62%  DMG 110');
    expect(line.left).toBe(MENU_W + 5);
    expect(line.color).toBe(COLORS.text);
    // Under the machine's parts and its balance, over nothing else.
    expect(panel.filter((t) => t !== line && collide(t, line)).map((t) => t.text)).toEqual([]);
    expect(inkOf(line).y + inkOf(line).h).toBeLessThanOrEqual(270 - 2);
    // The single shot's own line is not written with it.
    expect(panel.filter((t) => /^HIT \d+%/.test(t.text))).toEqual([]);
  });

  test('in Dutch; and at its widest, in both languages, inside the panel', () => {
    expect(find(inPanel(aiming('nl').page()), 'TREF 82/87/62%  SCH. 110').left).toBe(MENU_W + 5);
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
    const made = screenOf(edit(createBattle(DEMO_BUILD, [heavy], CATALOG, 1), (d) => { d.units[0].energy = 140; }));
    made.choose('fire');
    made.choose('all');
    expect(inPanel(made.page()).map((t) => t.text)).toContain('HIT 82/62%  DMG 81');
  });
});

describe('through the game', () => {
  type Battle = { phase: string; index: number; of: number; broadside: BroadsideView | null };
  const battle = (app: App): Battle => snap(app).battle as unknown as Battle;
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
    for (let i = 0; i < 20000 && battle(app).phase === 'animating'; i++) app.update(16);
  }

  test('what the game reports of a broadside being aimed', () => {
    const app = onContract();
    settle(app);
    expect(battle(app).broadside).toBeNull();
    select(app, 'fire');
    expect(cursor(app)).not.toBe('all');
    select(app, 'all');
    const view = battle(app).broadside!;
    expect(view.slots.length).toBeGreaterThanOrEqual(2);
    expect(view.chances).toHaveLength(view.slots.length);
    expect(view.damage).toBeGreaterThan(0);
    press(app, 'confirm');
    expect(battle(app).broadside).toBeNull();
  });

  test('a pilot who fired broadsides in one battle of a contract finds the list on the row in the next', () => {
    const app = onContract();
    const first = battle(app).index;
    // The first battle, fought with nothing but broadsides: a turn in which there is none to fire is ended.
    for (let guard = 0; guard < 400 && battle(app).index === first && snap(app).screen === 'battle'; guard++) {
      settle(app);
      const phase = battle(app).phase;
      if (phase === 'result') { press(app, 'confirm'); continue; }
      if (phase !== 'action') { press(app, 'confirm'); continue; }
      if (!snap(app).menu.items[0].enabled) { select(app, 'endTurn'); continue; }
      select(app, 'fire');
      if (!snap(app).menu.items[0].enabled) { press(app, 'cancel'); select(app, 'endTurn'); continue; }
      select(app, 'all');
      press(app, 'confirm');
    }
    expect(snap(app).screen).toBe('battle');
    expect(battle(app).index).toBe(first + 1);
    settle(app);
    expect(battle(app).phase).toBe('action');
    select(app, 'fire');
    expect(cursor(app)).toBe('all');
  });
});
