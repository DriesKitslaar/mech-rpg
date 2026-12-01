import { expect, test, type Page } from '@playwright/test';
import { ARCHETYPES } from '../src/core/archetype';
import { generateBoard } from '../src/core/board';
import { validatePlayerBuild, weaponIn } from '../src/core/build';
import { completeMission } from '../src/core/campaign';
import { newGame, saveLoadout, type GameState } from '../src/core/game';
import { awardMedals } from '../src/core/medals';
import { WEAPON_SLOTS, type Build } from '../src/core/types';
import { ARCHETYPE_BUILDS } from '../src/content/archetypeBuilds';
import { BOARD_TEXT } from '../src/content/board';
import { WORLD } from '../src/content/codex';
import { MEDALS } from '../src/content/medals';
import { MESSAGES, MISSIONS } from '../src/content/missions';
import '../src/content/nl';
import { CATALOG, STARTER_BUILD } from '../src/content/parts';
import { SCENES } from '../src/content/scenes';
import { snap, type Snap } from './helpers';

/**
 * All weapons, in a browser: a pilot in a machine with three weapons opens the weapon list with the real buttons,
 * presses R1 (E on a keyboard), aims once and fires them all. The game is opened with its clock stopped (?step=1)
 * and stepped by hand, so that any moment of it can be photographed.
 */
const shot = (name: string) => `docs/screenshots/${name}.png`;

const STORY = [
  'intro-1', 'intro-2', 'hadron-1', 'hadron-2', 'lumen-1', 'lumen-2', 'undertow-1', 'undertow-2', 'rival-1',
  'choice-lumen', 'lumen-3', 'lumen-4', 'lumen-5', 'finale-lumen', 'audit-1', 'audit-2', 'audit-3', 'verdict-enforce',
];
const WINS = 40;
/** The contracts of this pilot's board. */
const BOARD = generateBoard(WINS, 0, BOARD_TEXT);
/** The first late build of a class that carries a weapon in each hand and one on the shoulder. */
const THREE: Build = ((): Build => {
  for (const kind of ARCHETYPES) {
    const build = ARCHETYPE_BUILDS[kind].late;
    if (WEAPON_SLOTS.every((slot) => weaponIn(build, slot, CATALOG)) && validatePlayerBuild(build, CATALOG).length === 0) return build;
  }
  throw new Error('no late build carries three weapons');
})();

/**
 * A pilot who has finished the story and wears a build with three weapons, kept in the first place. Every page
 * read, every letter opened, every lesson told, and the medals the record has earned already had.
 */
function pilot(language: 'en' | 'nl' = 'en'): GameState {
  let g = newGame(CATALOG, STARTER_BUILD, 'VANTA');
  for (const id of STORY) g = completeMission(g, id, MISSIONS);
  const inventory = { ...g.inventory };
  const need: Record<string, number> = {};
  for (const id of Object.values(THREE)) if (id) need[id] = (need[id] ?? 0) + 1;
  for (const [id, count] of Object.entries(need)) inventory[id] = Math.max(count, inventory[id] ?? 0);
  return awardMedals({
    ...saveLoadout({ ...g, build: THREE, inventory }, 0), credits: 60000, xp: 4000, perks: { marksman: 2, plating: 2, capacitor: 1, heatsinks: 1 }, arenaRank: 6,
    battlesWon: WINS, endingSeen: true, scenes: SCENES.map((scene) => scene.id), codex: WORLD.map((entry) => entry.id),
    read: MESSAGES.map((message) => message.id), lessons: ['momentum', 'rout'], settings: { ...g.settings, language },
  }, MEDALS).game;
}

type Broadside = { slots: string[]; chances: number[]; damage: number; kills: boolean; energy: number; heat: number; fork: string | null; salvo: boolean };
/** The button that fires every weapon: R1 on the device, E on a keyboard. */
const R1 = 'KeyE';
type Seen = Omit<Snap, 'battle'> & {
  list?: string; busy?: boolean; toast?: string | null; toasts?: string[];
  settings?: { language: string };
  launch?: { stage: string } | null;
  battle?: {
    phase: string; message: string; spoken: string | null; own: { energy: number; heat: number }; targetId: string | null; targetPart: string | null;
    allWeapons: { enabled: boolean; note: string } | null; broadside: Broadside | null; weapons: { slot: string; note: string }[] | null;
  };
};
const seen = async (page: Page): Promise<Seen> => (await snap(page)) as unknown as Seen;
const adv = (page: Page, ms: number): Promise<void> => page.evaluate((n) => (window as any).__game.advance(n), ms);
async function tap(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await adv(page, 48);
}
/** The game opened on a kept game, with sound off, and battles at their own pace. */
async function open(page: Page, save: GameState): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(({ kept, options }) => {
    if (!window.localStorage.getItem('ironwage-save')) {
      window.localStorage.setItem('ironwage-save', kept);
      window.localStorage.setItem('ironwage-settings', options);
    }
  }, { kept: JSON.stringify(save), options: JSON.stringify({ ...save.settings, sfx: false, music: false, fastBattles: false }) });
  await page.goto('/?seed=7&step=1');
  await page.waitForFunction(() => (window as any).__game?.snapshot().screen === 'title');
  await adv(page, 600);
  return errors;
}
/** Down the list on the screen to a row, by its id; `press` false leaves the cursor on it. */
async function pick(page: Page, id: string, press = true): Promise<void> {
  for (let i = 0; i < 80; i++) {
    const s = await seen(page);
    if (s.menu.items[s.menu.cursor]?.id === id) {
      if (press) { await tap(page, 'Enter'); await adv(page, 160); }
      return;
    }
    await tap(page, 'ArrowDown');
  }
  const s = await seen(page);
  throw new Error(`no row ${id} on ${s.screen}/${s.list}: ${s.menu.items.map((item) => item.id).join(' ')}`);
}
/** From the title into the first battle of a contract of the board, at the pilot's first turn. */
async function intoBattle(page: Page, contract: string): Promise<void> {
  for (let i = 0; i < 400; i++) {
    const s = await seen(page);
    if (s.screen === 'battle' && s.battle?.phase === 'action') { await adv(page, 200); return; }
    if (s.busy) await adv(page, 96);
    else if (s.screen === 'title') await pick(page, 'continue');
    else if (s.screen === 'hub' && (s.toast || s.toasts?.length)) await adv(page, 200);
    else if (s.screen === 'hub' && (!s.list || s.list === 'main')) await pick(page, 'contracts');
    else if (s.screen === 'hub') await pick(page, contract);
    else if (s.screen === 'briefing') { await adv(page, 6000); await pick(page, 'accept'); }
    else if (s.screen === 'battle' && s.battle?.phase === 'animating' && !s.launch) await adv(page, 160);
    else { await tap(page, 'Enter'); await adv(page, 160); }
  }
  throw new Error('never came to the pilot\'s first turn');
}
/** Lets the battle play until the pilot can choose again, or it is over. */
async function settle(page: Page): Promise<Seen> {
  for (let i = 0; i < 4000; i++) {
    const s = await seen(page);
    if (s.screen !== 'battle' || s.battle!.phase === 'action' || s.battle!.phase === 'result') return s;
    if (s.battle!.spoken) { await tap(page, 'Enter'); await adv(page, 160); } else await adv(page, 160);
  }
  throw new Error('the battle never came back to the pilot');
}

test('a machine with three weapons: R1 in the weapon list, one aim, every weapon fired, and the sum in the bar', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = await open(page, pilot());
  await intoBattle(page, BOARD[BOARD.length - 1].id);

  // The weapon list: the three weapons and nothing else, with the cursor on one of them, as it always was. Over
  // them the line that says what R1 would cost.
  await pick(page, 'fire');
  let s = await seen(page);
  expect(s.menu.items.map((item) => item.id)).toEqual([...WEAPON_SLOTS]);
  expect(s.battle!.weapons!.map((row) => row.slot)).toEqual([...WEAPON_SLOTS]);
  expect(s.battle!.allWeapons).toMatchObject({ enabled: true });
  expect(s.battle!.allWeapons!.note).toMatch(/^EN \d+  HEAT \d+$/);
  const first = s.menu.cursor;
  // Up and down go round the weapons: one press up from the first is the last, and one down is back.
  await pick(page, WEAPON_SLOTS[0], false);
  await tap(page, 'ArrowUp');
  expect((await seen(page)).menu.cursor).toBe(WEAPON_SLOTS.length - 1);
  await tap(page, 'ArrowDown');
  expect((await seen(page)).menu.cursor).toBe(0);
  await pick(page, WEAPON_SLOTS[first], false);
  await adv(page, 200);
  await page.screenshot({ path: shot('all-weapons-list') });
  const cost = (await seen(page)).battle!.allWeapons!.note;

  // R1: aimed once. What would fire, each one's chance, and what they add up to; and the cost the line gave.
  await tap(page, R1);
  await adv(page, 200);
  s = await seen(page);
  const view = s.battle!.broadside!;
  expect(view.slots.length).toBeGreaterThanOrEqual(2);
  expect(view.chances.length).toBeGreaterThanOrEqual(1);
  expect(view.chances.length).toBeLessThanOrEqual(view.slots.length);
  expect(view.damage).toBeGreaterThan(0);
  expect(`EN ${view.energy}  HEAT ${view.heat}`).toBe(cost);
  expect(s.battle!.allWeapons).toBeNull();
  expect(s.battle!.targetPart).not.toBeNull();
  await page.screenshot({ path: shot('all-weapons-aim') });

  // Fired: one weapon after another, with no menu between them. Turn after turn until a broadside leaves its
  // machine standing, so that the bar ends on what it came to (a kill's own line stands there instead, when there is one).
  let summed: string | null = null;
  for (let turn = 0; turn < 12 && summed === null; turn++) {
    const before = (await seen(page)).battle!;
    expect(before.broadside).not.toBeNull();
    const energy = before.broadside!.energy;
    await tap(page, 'Enter');
    s = await settle(page);
    if (s.screen !== 'battle' || s.battle!.phase === 'result') break;
    if (/^All weapons: /.test(s.battle!.message)) {
      summed = s.battle!.message;
      // Nothing was given back by a kill: what the line said it would cost is what it cost.
      expect(s.battle!.own.energy).toBe(before.own.energy - energy);
      break;
    }
    // The next turn: the list is the weapons again, with the cursor on one of them, and R1 aims them all.
    await pick(page, 'endTurn');
    s = await settle(page);
    if (s.screen !== 'battle' || s.battle!.phase === 'result') break;
    await pick(page, 'fire');
    s = await seen(page);
    expect(WEAPON_SLOTS as readonly string[]).toContain(s.menu.items[s.menu.cursor].id);
    if (!s.battle!.allWeapons!.enabled) break;
    await tap(page, R1);
    await adv(page, 200);
  }
  expect(summed, 'no broadside left its machine standing').toMatch(/^All weapons: (\d+|none) of \d+ hit/);
  await adv(page, 200);
  await page.screenshot({ path: shot('all-weapons-sum') });

  // And the turn after it the list opens on a weapon, as it always did: nothing is remembered of the broadside.
  await pick(page, 'endTurn');
  s = await settle(page);
  if (s.screen === 'battle' && s.battle!.phase === 'action') {
    await pick(page, 'fire');
    s = await seen(page);
    expect(s.menu.items.map((item) => item.id).every((id) => (WEAPON_SLOTS as readonly string[]).includes(id))).toBe(true);
    expect(WEAPON_SLOTS as readonly string[]).toContain(s.menu.items[s.menu.cursor].id);
  }
  expect(errors).toEqual([]);
});

test('in Dutch: the line over the list and the line of a broadside being aimed', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await open(page, pilot('nl'));
  await intoBattle(page, BOARD[BOARD.length - 1].id);
  await pick(page, 'fire');
  let s = await seen(page);
  expect(s.settings).toMatchObject({ language: 'nl' });
  expect(s.menu.items.map((item) => item.id)).toEqual([...WEAPON_SLOTS]);
  expect(s.battle!.allWeapons).toMatchObject({ enabled: true });
  expect(s.battle!.allWeapons!.note).toMatch(/^EN \d+  HITTE \d+$/);
  await tap(page, R1);
  await adv(page, 200);
  s = await seen(page);
  expect(s.battle!.broadside!.slots.length).toBeGreaterThanOrEqual(2);
  await page.screenshot({ path: shot('all-weapons-aim-nl') });
  expect(errors).toEqual([]);
});
