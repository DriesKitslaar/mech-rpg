import { createBattle, type BattleState } from '../../src/core/battle';
import type { Booster, Build, Catalog, Generator, Weapon } from '../../src/core/types';
import { ENEMIES } from '../../src/content/enemies';
import { setLanguage } from '../../src/content/language';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { CATALOG, DEMO_BUILD } from '../../src/content/parts';
import { STRINGS } from '../../src/content/strings';
import { BattleFlow } from '../../src/ui/battleFlow';
import { BattleScreen, SPILL } from '../../src/ui/battleScreen';
import type { SpriteStore } from '../../src/ui/sprites';
import { COLORS } from '../../src/ui/widgets';
import { record, type Written } from '../helpers/canvas';

/**
 * A prototype in the pilot's hands, as the battle shows it before anything is fired: what the weapon
 * menu says of a salvo that always fires three, what the aiming line says comes to the machine under
 * the cursor, and where the rest of it goes.
 */

afterEach(() => setLanguage('en'));

const sprites: SpriteStore = { get: (id, fallback) => ({ image: { id } as unknown as CanvasImageSource, w: fallback.w, h: fallback.h }) };
const TRIDENT: Build = { ...DEMO_BUILD, shoulder: 'wpn-trident' };
const HORNET: Build = { ...DEMO_BUILD, shoulder: 'wpn-hornet-salvo' };
const battle = (build: Build, enemies: string[], seed = 1): BattleState => createBattle(build, enemies.map((id) => ENEMIES[id]), CATALOG, seed);

function made(state: BattleState) {
  const flow = new BattleFlow(state, CATALOG, { quiet: true });
  const screen = new BattleScreen(flow, sprites, CATALOG, { fast: true, sfx: { play: () => undefined } as never });
  const settle = (): void => {
    for (let i = 0; i < 20000 && (screen.banner || (flow.phase !== 'action' && flow.phase !== 'result')); i++) screen.update(16);
  };
  const choose = (id: string): void => {
    const at = flow.menu.items.findIndex((item) => item.id === id);
    expect(at, id).toBeGreaterThanOrEqual(0);
    for (let n = flow.menu.cursor; n < at; n++) screen.onInput('down');
    for (let n = flow.menu.cursor; n > at; n--) screen.onInput('up');
    screen.onInput('confirm');
  };
  const texts = (): Written[] => record((ctx) => screen.draw(ctx)).texts;
  /** The aiming line: the large one that starts with the word for a hit. */
  const aimLine = (): Written => {
    const lines = texts().filter((t) => t.size === 16 && (t.text.startsWith(STRINGS.preview.hit) || t.text.startsWith(STRINGS_NL.preview.hit)));
    expect(lines).toHaveLength(1);
    return lines[0];
  };
  const spills = (): Written[] => texts().filter((t) => t.text === SPILL);
  /** The middle of a machine on the field, across. */
  const middle = (id: string): number => screen.motion.at.centre(id).x;
  settle();
  return { flow, screen, choose, texts, aimLine, spills, middle };
}
/** The pilot's shoulder weapon, aimed at the first machine that stands. */
function aimed(build: Build, enemies: string[]) {
  const m = made(battle(build, enemies));
  m.choose('fire');
  m.choose('shoulder');
  expect(m.flow.phase).toBe('target');
  return m;
}

test('the mark for a shot that goes to another machine is a plus and a one', () => {
  expect(SPILL).toBe('+1');
});

describe('a salvo that always fires three, in the weapon menu', () => {
  const note = (m: ReturnType<typeof made>): string => {
    m.choose('fire');
    return m.flow.menu.items.find((item) => item.id === 'shoulder')!.note!;
  };

  test('says its three shots beside what it costs, as a spool says what it has wound up to', () => {
    const trident = CATALOG['wpn-trident'] as Weapon;
    expect(note(made(battle(TRIDENT, ['gun-turret'])))).toBe(`EN ${trident.energy}  HEAT ${trident.heat}  3 SHOTS`);
  });

  test('a salvo that fires one at each says nothing of shots, as before', () => {
    const hornet = CATALOG['wpn-hornet-salvo'] as Weapon;
    expect(note(made(battle(HORNET, ['gun-turret', 'gun-turret'])))).toBe(`EN ${hornet.energy}  HEAT ${hornet.heat}`);
  });

  test('a salvo that is said to fire one says nothing of shots either: only more than one is a figure worth the row', () => {
    const one = { ...CATALOG, 'wpn-hornet-salvo': { ...(CATALOG['wpn-hornet-salvo'] as Weapon), traitPower: 1 } };
    const flow = new BattleFlow(createBattle(HORNET, [ENEMIES['gun-turret']], one, 1), one, { quiet: true });
    const screen = new BattleScreen(flow, sprites, one, { fast: true, sfx: { play: () => undefined } as never });
    for (let i = 0; i < 20000 && (screen.banner || flow.phase !== 'action'); i++) screen.update(16);
    const at = flow.menu.items.findIndex((item) => item.id === 'fire');
    for (let n = flow.menu.cursor; n < at; n++) screen.onInput('down');
    screen.onInput('confirm');
    const hornet = CATALOG['wpn-hornet-salvo'] as Weapon;
    expect(flow.menu.items.find((item) => item.id === 'shoulder')!.note).toBe(`EN ${hornet.energy}  HEAT ${hornet.heat}`);
  });

  test('in Dutch the row stays inside the menu', () => {
    setLanguage('nl');
    const m = made(battle(TRIDENT, ['gun-turret']));
    const said = note(m);
    expect(said).toMatch(/ {2}3 SCHOTEN$/);
    const row = m.texts().find((t) => t.text === said)!;
    // The menu is the left of the panel: the parts of the machine aimed at start five past its edge.
    expect(row.right).toBeLessThanOrEqual(154);
  });
});

describe('the aiming line of a salvo that always fires three', () => {
  test('at a machine that stands alone: all three come to it', () => {
    const m = aimed(TRIDENT, ['gun-turret']);
    expect(m.flow.preview).toMatchObject({ salvo: true, shots: 3 });
    expect(m.aimLine().text).toBe(`HIT ${m.flow.preview!.hitChance}%   DMG ${m.flow.preview!.damage} x3`);
    expect(m.spills()).toEqual([]);
    expect(m.screen.shared).toEqual([]);
  });

  test('at one of two: two come to it, and the other machine is marked with the one that goes there', () => {
    const m = aimed(TRIDENT, ['gun-turret', 'gun-turret']);
    expect(m.flow.targetId).toBe('enemy-0');
    expect(m.flow.preview).toMatchObject({ salvo: true, shots: 2 });
    expect(m.aimLine().text).toBe(`HIT ${m.flow.preview!.hitChance}%   DMG ${m.flow.preview!.damage} x2`);
    const over = (): string => {
      const marks = m.spills();
      expect(marks).toHaveLength(1);
      expect(marks[0].color).toBe(COLORS.accent);
      const at = (marks[0].left + marks[0].right) / 2;
      return Math.abs(at - m.middle('enemy-0')) < Math.abs(at - m.middle('enemy-1')) ? 'enemy-0' : 'enemy-1';
    };
    expect(over()).toBe('enemy-1');
    expect(m.screen.shared).toEqual(['enemy-1']);
    // The cursor on the other: the same two there, and the one is over the first.
    m.screen.onInput('next');
    expect(m.flow.targetId).toBe('enemy-1');
    expect(m.aimLine().text).toMatch(/ x2$/);
    expect(over()).toBe('enemy-0');
    expect(m.screen.shared).toEqual(['enemy-0']);
  });

  test('a machine that has a word over it already keeps the word, and the one that comes to it is written after it', () => {
    // The other machine stands behind its guard, and says so over its head.
    const state = battle(TRIDENT, ['gun-turret', 'gun-turret']);
    state.units[2].guarding = true;
    const m = made(state);
    m.choose('fire');
    m.choose('shoulder');
    expect(m.flow.targetId).toBe('enemy-0');
    expect(m.screen.shared).toEqual(['enemy-1']);
    const words = m.texts();
    const guard = words.filter((t) => t.text === STRINGS.tags.guard && t.size === 10);
    const spill = words.filter((t) => t.text === SPILL);
    expect([guard.length, spill.length]).toEqual([1, 1]);
    // On one line, the word first and the one after it with a letter's room between, each in its own colour.
    expect(spill[0].y).toBe(guard[0].y);
    expect(spill[0].left - guard[0].right).toBeCloseTo(4, 0);
    expect([guard[0].color, spill[0].color]).toEqual([COLORS.armor, COLORS.accent]);
    // Together they are centred where the word alone would be: over the machine that guards.
    const centre = (guard[0].left + spill[0].right) / 2;
    expect(Math.abs(centre - m.middle('enemy-1'))).toBeLessThan(Math.abs(centre - m.middle('enemy-0')));
    // With the cursor on the machine that guards, its word stands alone again, and the other machine has the one.
    m.screen.onInput('next');
    const after = m.texts();
    // (Over the machine: the panel of the machine aimed at says the same word of it, lower down.)
    const alone = after.filter((t) => t.text === STRINGS.tags.guard && t.size === 10 && t.y === guard[0].y);
    expect(alone).toHaveLength(1);
    expect(after.filter((t) => t.text === SPILL)).toHaveLength(1);
    expect((alone[0].left + alone[0].right) / 2).toBeCloseTo(centre, 0);
  });

  test('at one of three: one each, which is what the line says of any salvo, and no machine is marked', () => {
    const m = aimed(TRIDENT, ['gun-turret', 'gun-turret', 'recon-drone']);
    expect(m.flow.preview).toMatchObject({ salvo: true, shots: 1 });
    expect(m.aimLine().text).toBe(`HIT ${m.flow.preview!.hitChance}%   DMG ${m.flow.preview!.damage} ALL`);
    expect(m.spills()).toEqual([]);
    expect(m.screen.shared).toEqual([]);
  });

  test('a machine that is down takes none of it: of two with one a wreck, all three come to the one that stands', () => {
    const state = battle(TRIDENT, ['gun-turret', 'gun-turret']);
    state.units[2].destroyed = true;
    state.units[2].parts.core!.ap = 0;
    const m = made(state);
    m.choose('fire');
    m.choose('shoulder');
    expect(m.flow.targetId).toBe('enemy-0');
    expect(m.aimLine().text).toMatch(/ x3$/);
    expect(m.spills()).toEqual([]);
    expect(m.screen.shared).toEqual([]);
  });

  test('the mark is gone with the aim: back in the weapon menu nothing is written over any machine', () => {
    const m = aimed(TRIDENT, ['gun-turret', 'gun-turret']);
    expect(m.spills()).toHaveLength(1);
    m.screen.onInput('cancel');
    expect(m.flow.phase).toBe('weapon');
    expect(m.spills()).toEqual([]);
    expect(m.screen.shared).toEqual([]);
  });

  test('any other salvo is said as it was: ALL, with no machine marked, however many stand', () => {
    for (const enemies of [['gun-turret'], ['gun-turret', 'gun-turret'], ['gun-turret', 'gun-turret', 'recon-drone']]) {
      const m = aimed(HORNET, enemies);
      expect(m.flow.preview).toMatchObject({ salvo: true, shots: 1 });
      expect(m.aimLine().text, String(enemies.length)).toBe(`HIT ${m.flow.preview!.hitChance}%   DMG ${m.flow.preview!.damage} ALL`);
      expect(m.spills()).toEqual([]);
      expect(m.screen.shared).toEqual([]);
    }
  });

  test('in Dutch the line stays inside the panel', () => {
    setLanguage('nl');
    for (const enemies of [['gun-turret'], ['gun-turret', 'gun-turret']]) {
      const m = aimed(TRIDENT, enemies);
      const line = m.aimLine();
      expect(line.text).toBe(`TREF ${m.flow.preview!.hitChance}%   SCH. ${m.flow.preview!.damage} x${m.flow.preview!.shots}`);
      expect(line.right).toBeLessThanOrEqual(310 - 4);
    }
  });
});

describe('a boost on jets that are paid for in heat, with the cursor on it', () => {
  const TORCH: Build = { ...DEMO_BUILD, booster: 'bst-torch' };
  const USUAL: Build = { ...DEMO_BUILD, booster: 'bst-vector' };
  type Made = ReturnType<typeof made>;
  const row = (m: Made, id: string): void => {
    const at = m.flow.menu.items.findIndex((item) => item.id === id);
    expect(at, id).toBeGreaterThanOrEqual(0);
    for (let n = m.flow.menu.cursor; n < at; n++) m.screen.onInput('down');
    for (let n = m.flow.menu.cursor; n > at; n--) m.screen.onInput('up');
    expect(m.flow.menu.items[m.flow.menu.cursor].id).toBe(id);
  };
  /** The pilot's menu with the machine at a heat and the cursor on a row. */
  const on = (build: Build, heat: number, id = 'boost', tune: (state: BattleState) => void = () => undefined, catalog = CATALOG): Made => {
    const state = createBattle(build, [ENEMIES['gun-turret']], catalog, 1);
    state.units[0].heat = heat;
    tune(state);
    const flow = new BattleFlow(state, catalog, { quiet: true });
    const screen = new BattleScreen(flow, sprites, catalog, { fast: true, sfx: { play: () => undefined } as never });
    for (let i = 0; i < 20000 && (screen.banner || flow.phase !== 'action'); i++) screen.update(16);
    const m = { flow, screen, texts: (): Written[] => record((ctx) => screen.draw(ctx)).texts } as unknown as Made;
    row(m, id);
    return m;
  };
  /** What the bar over the battle says, and in which colour. */
  const bar = (m: Made): Written => {
    const said = m.texts().filter((t) => t.text === m.flow.notice);
    expect(said).toHaveLength(1);
    return said[0];
  };
  /** The figure beside the heat bar. */
  const heatFigure = (m: Made): Written => {
    const figures = m.texts().filter((t) => t.text === String(m.flow.state.units[0].heat) && t.align === 'right');
    expect(figures.length).toBeGreaterThanOrEqual(1);
    return figures[figures.length - 1];
  };

  test('what is flown: jets that add twenty-four heat a boost, under a limit of a hundred', () => {
    expect((CATALOG['bst-torch'] as Booster).burn).toBe(24);
    expect(on(TORCH, 0).flow.state.units[0].heatLimit).toBe(100);
    expect([STRINGS.boostWarning, STRINGS_NL.boostWarning]).toEqual(['Warning: this boost will overheat', 'Let op: deze boost oververhit je']);
  });

  test('a boost that would take the machine past its limit is said in the bar, in red, before it is pressed: to the degree', () => {
    // Seventy-six and twenty-four are a hundred, which is not past it.
    const fits = on(TORCH, 76);
    expect([fits.flow.scorching, fits.flow.warned, fits.flow.notice]).toEqual([false, false, STRINGS.yourTurn(1)]);
    expect(bar(fits).color).toBe(COLORS.text);
    const past = on(TORCH, 77);
    expect([past.flow.scorching, past.flow.warned, past.flow.notice]).toEqual([true, true, STRINGS.boostWarning]);
    expect(bar(past).color).toBe(COLORS.danger);
    // What stood in the bar is not thrown away for it.
    expect(past.flow.message).toBe(STRINGS.yourTurn(1));
  });

  test('it is said of the row the cursor is on, and goes with the cursor', () => {
    const m = on(TORCH, 90);
    expect(m.flow.notice).toBe(STRINGS.boostWarning);
    for (const id of ['fire', 'guard', 'cool', 'endTurn', 'auto', 'retreat']) {
      row(m, id);
      expect([id, m.flow.scorching, m.flow.notice]).toEqual([id, false, STRINGS.yourTurn(1)]);
      expect(bar(m).color).toBe(COLORS.text);
    }
    row(m, 'boost');
    expect(m.flow.notice).toBe(STRINGS.boostWarning);
    expect(bar(m).color).toBe(COLORS.danger);
  });

  test('pressed all the same, the boost is made and the machine overheats: the warning is a warning, not a lock', () => {
    const m = on(TORCH, 90);
    m.screen.onInput('confirm');
    expect(m.flow.state.units[0].heat).toBe(114);
    expect(m.flow.state.units[0].overheated).toBe(true);
    expect(m.flow.scorching).toBe(false);
  });

  test('no boost on ordinary jets is warned of, however hot the machine: it adds no heat', () => {
    // Past its limit too (a machine that fired past it this turn still has its stance to take): the boost changes nothing of that.
    for (const heat of [0, 77, 99, 100, 101, 130]) {
      const m = on(USUAL, heat);
      expect([heat, m.flow.scorching, m.flow.warned, m.flow.notice]).toEqual([heat, false, false, STRINGS.yourTurn(1)]);
      expect(bar(m).color).toBe(COLORS.text);
    }
  });

  test('the answer to a press is not hidden by it: a Second Wind that cannot be set off yet says why, and the warning is back with the next press', () => {
    // A full Second Wind with nothing of the turn spent, and the cursor on a boost that would overheat.
    const state = createBattle(TORCH, [ENEMIES['gun-turret']], CATALOG, 1, { overdrive: 'second-wind', drive: 100 });
    state.units[0].heat = 90;
    const flow = new BattleFlow(state, CATALOG, { quiet: true });
    const screen = new BattleScreen(flow, sprites, CATALOG, { fast: true, sfx: { play: () => undefined } as never });
    for (let i = 0; i < 20000 && (screen.banner || flow.phase !== 'action'); i++) screen.update(16);
    const m = { flow, screen, texts: (): Written[] => record((ctx) => screen.draw(ctx)).texts } as unknown as Made;
    row(m, 'boost');
    expect([flow.notice, flow.warned]).toEqual([STRINGS.boostWarning, true]);
    // R1: nothing to give back yet. The bar says so, in the colour of a plain line.
    screen.onInput('next');
    expect(flow.message).toBe(STRINGS.overdrive.spendFirst);
    expect([flow.scorching, flow.notice, flow.warned]).toEqual([true, STRINGS.overdrive.spendFirst, false]);
    expect(bar(m).color).toBe(COLORS.text);
    // Any other press clears the answer; with the cursor back on the row, the warning stands again.
    screen.onInput('down');
    screen.onInput('up');
    expect(flow.menu.items[flow.menu.cursor].id).toBe('boost');
    expect([flow.notice, flow.warned]).toEqual([STRINGS.boostWarning, true]);
    expect(bar(m).color).toBe(COLORS.danger);
  });

  test('it is a thing of the pilot\'s own menu: while anything else is on the screen nothing is warned of', () => {
    const m = on(TORCH, 90);
    expect(m.flow.scorching).toBe(true);
    // (As the rules are, no other phase keeps a Boost row under the cursor. The phase is asked all the same: what
    // the bar says while a shot plays out or a line is spoken is not the menu's to change.)
    (m.flow as unknown as { phase: string }).phase = 'animating';
    expect([m.flow.scorching, m.flow.warned, m.flow.notice]).toEqual([false, false, STRINGS.yourTurn(1)]);
    (m.flow as unknown as { phase: string }).phase = 'action';
    expect(m.flow.scorching).toBe(true);
  });

  test('a boost that cannot be made is not warned of: the row says why it is shut', () => {
    const m = on(TORCH, 90, 'boost', (state) => { state.units[0].usedBoost = true; });
    expect(m.flow.menu.items.find((item) => item.id === 'boost')!.enabled).toBe(false);
    expect([m.flow.scorching, m.flow.notice]).toEqual([false, STRINGS.yourTurn(1)]);
  });

  test('the heat beside the bar is red with it, where the machine is not yet hot enough to be red of itself', () => {
    // Jets that burn forty: at sixty-one the machine is not seen to be hot (that is from three quarters of its limit).
    const hotter: Catalog = { ...CATALOG, 'bst-torch': { ...(CATALOG['bst-torch'] as Booster), burn: 40 } };
    const cool = on(TORCH, 60, 'boost', undefined, hotter);
    expect(cool.flow.scorching).toBe(false);
    expect(heatFigure(cool).color).toBe(COLORS.text);
    const past = on(TORCH, 61, 'boost', undefined, hotter);
    expect(past.flow.scorching).toBe(true);
    expect(heatFigure(past).color).toBe(COLORS.danger);
    // With the cursor elsewhere the same machine's heat is written as any heat is.
    row(past, 'guard');
    expect(heatFigure(past).color).toBe(COLORS.text);
  });

  test('in Dutch it is said in Dutch, and stays inside the bar', () => {
    setLanguage('nl');
    const m = on(TORCH, 90);
    expect(m.flow.notice).toBe('Let op: deze boost oververhit je');
    const said = bar(m);
    expect(said.color).toBe(COLORS.danger);
    expect(said.right).toBeLessThanOrEqual(310 - 5);
  });
});

describe('a generator that breeds, as the pilot sees it', () => {
  test('the energy the pilot has to spend is more each turn, up to what it breeds at most', () => {
    const m = made(battle({ ...DEMO_BUILD, generator: 'gen-breeder' }, ['gun-turret']));
    const seen: number[] = [];
    const player = () => m.flow.state.units[0];
    for (let turn = 0; turn < 6 && m.flow.phase === 'action'; turn++) {
      seen.push(player().energy);
      // What the bar under the pilot's parts says is what there is to spend.
      expect(m.texts().some((t) => t.text.includes(String(player().energy))), `turn ${turn}`).toBe(true);
      m.choose('endTurn');
      for (let i = 0; i < 20000 && (m.screen.banner || (m.flow.phase !== 'action' && m.flow.phase !== 'result')); i++) m.screen.update(16);
    }
    expect(seen.length).toBeGreaterThanOrEqual(5);
    // So much more a turn, until it has bred all it breeds: after the fourth turn it gives no more.
    const { step, most } = (CATALOG['gen-breeder'] as Generator).ramp!;
    expect([step, most]).toEqual([50, 200]);
    expect(seen.slice(0, 5).map((energy) => energy - seen[0])).toEqual([0, 1, 2, 3, 4].map((turns) => Math.min(most, turns * step)));
    if (seen.length > 5) expect(seen[5]).toBe(seen[4]);
  });
});
