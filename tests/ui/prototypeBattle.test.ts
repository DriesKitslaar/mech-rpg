import { createBattle, type BattleState } from '../../src/core/battle';
import type { Build, Generator, Weapon } from '../../src/core/types';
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
