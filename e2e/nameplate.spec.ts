import { expect, test, type Page } from '@playwright/test';
import { archetypeOf } from '../src/core/archetype';
import { generateBoard } from '../src/core/board';
import { validatePlayerBuild } from '../src/core/build';
import { completeMission } from '../src/core/campaign';
import { nameLoadout, newGame, saveLoadout, savedNames, type GameState } from '../src/core/game';
import { awardMedals } from '../src/core/medals';
import type { Build } from '../src/core/types';
import { ARCHETYPE_BUILDS } from '../src/content/archetypeBuilds';
import { BOARD_TEXT } from '../src/content/board';
import { WORLD } from '../src/content/codex';
import { MEDALS } from '../src/content/medals';
import { MESSAGES, MISSIONS } from '../src/content/missions';
import '../src/content/nl';
import { STRINGS_NL } from '../src/content/nl/strings';
import { CATALOG, STARTER_BUILD } from '../src/content/parts';
import { SCENES } from '../src/content/scenes';
import { STRINGS } from '../src/content/strings';
import { snap, type Snap } from './helpers';

/**
 * A machine with a name of its own, in a browser: a saved build named with the real buttons on the grid of
 * letters, and the name seen in the garage's list, in the briefing's corner, at the launch and over the pilot's
 * panel in the fight. The game is opened with its clock stopped (?step=1) and stepped by hand, so that any moment
 * of it can be photographed.
 */
const shot = (name: string) => `docs/screenshots/${name}.png`;

const STORY = [
  'intro-1', 'intro-2', 'hadron-1', 'hadron-2', 'lumen-1', 'lumen-2', 'undertow-1', 'undertow-2', 'rival-1',
  'choice-lumen', 'lumen-3', 'lumen-4', 'lumen-5', 'finale-lumen', 'audit-1', 'audit-2', 'audit-3', 'verdict-enforce',
];
const WINS = 40;
/** The lightest contract of this pilot's board: a single fight. */
const ROW = generateBoard(WINS, 0, BOARD_TEXT)[0];
const DUELLIST = ARCHETYPE_BUILDS.duellist.late;
const LANCER = ARCHETYPE_BUILDS.lancer.late;

/**
 * A pilot who has finished the story, wears the late duellist's build and keeps it in the first place, with the
 * late lancer's in the second: every page read, every letter opened, every lesson told, and the medals the record
 * has earned already had, so that opening the game announces nothing.
 */
function pilot(language: 'en' | 'nl' = 'en'): GameState {
  for (const build of [DUELLIST, LANCER]) expect(validatePlayerBuild(build, CATALOG)).toEqual([]);
  let g = newGame(CATALOG, STARTER_BUILD, 'VANTA');
  for (const id of STORY) g = completeMission(g, id, MISSIONS);
  const inventory = { ...g.inventory };
  const own = (build: Build): void => {
    const need: Record<string, number> = {};
    for (const id of Object.values(build)) if (id) need[id] = (need[id] ?? 0) + 1;
    for (const [id, count] of Object.entries(need)) inventory[id] = Math.max(count, inventory[id] ?? 0);
  };
  own(DUELLIST);
  own(LANCER);
  const kept = saveLoadout({ ...g, build: LANCER, inventory }, 1);
  return awardMedals({
    ...saveLoadout({ ...kept, build: DUELLIST }, 0), credits: 60000, xp: 4000, perks: { marksman: 2, plating: 2, capacitor: 1, heatsinks: 1 }, arenaRank: 6,
    battlesWon: WINS, endingSeen: true, scenes: SCENES.map((scene) => scene.id), codex: WORLD.map((entry) => entry.id),
    read: MESSAGES.map((message) => message.id), lessons: ['momentum', 'rout'], settings: { ...g.settings, language },
  }, MEDALS).game;
}

type Seen = Omit<Snap, 'battle'> & {
  list?: string; busy?: boolean; toast?: string | null; toasts?: string[];
  garage?: { mode: string; naming: { name: string; at: string } | null };
  names?: (string | null)[] | null;
  launch?: { ms: number; stage: string; lamps: number } | null;
  briefing?: { build: { slot: number | null; kind: string; choices: number }; named: string | null };
  /** What the pilot calls the machine a contract is flown in, as the game reports it while the contract is on. */
  machine?: string | null;
  battle?: { phase: string; spoken: string | null };
};
const seen = async (page: Page): Promise<Seen> => (await snap(page)) as unknown as Seen;
const adv = (page: Page, ms: number): Promise<void> => page.evaluate((n) => (window as any).__game.advance(n), ms);
async function tap(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await adv(page, 48);
}
/** The game opened on a kept game, with sound off and the launch left in (battles at their own pace). */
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
const kept = (page: Page): Promise<GameState> => page.evaluate(() => JSON.parse(window.localStorage.getItem('ironwage-save')!) as GameState);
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
/** From wherever the game is on its way in, into a room of the hub. */
async function into(page: Page, room: string): Promise<void> {
  for (let i = 0; i < 200; i++) {
    const s = await seen(page);
    if (s.screen === room) { await adv(page, 400); return; }
    if (s.busy) await adv(page, 96);
    else if (s.screen === 'title') await pick(page, 'continue');
    else if (s.screen === 'hub' && (s.toast || s.toasts?.length)) await adv(page, 200);
    else if (s.screen === 'hub' && (!s.list || s.list === 'main')) await pick(page, room);
    else { await tap(page, 'Enter'); await adv(page, 320); }
  }
  throw new Error(`never came into ${room}`);
}
async function back(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const s = await seen(page);
    if (s.screen === 'hub' && (!s.list || s.list === 'main') && !s.busy) return;
    if (s.busy) await adv(page, 96);
    else { await tap(page, 'Escape'); await adv(page, 320); }
  }
  throw new Error('never came back to the hub');
}
/** The garage's page of saved builds, with the cursor on a place (from 0). */
async function toBuilds(page: Page, place: number): Promise<void> {
  await into(page, 'garage');
  await tap(page, 'ArrowRight');
  expect((await seen(page)).garage!.mode).toBe('loadouts');
  await pick(page, String(place), false);
}
/** The menu of the build under the cursor, opened, with the cursor on one of its rows. */
async function toRow(page: Page, row: string): Promise<void> {
  await tap(page, 'Enter');
  await adv(page, 160);
  expect((await seen(page)).garage!.mode).toBe('loadoutMenu');
  await pick(page, row, false);
}
const ROWS = STRINGS.callsign.rows;
/** Types a word on the grid of letters: up into the letters and along, a letter at a time. */
async function typeName(page: Page, word: string): Promise<void> {
  for (const letter of word) {
    for (let guard = 0; guard < 200; guard++) {
      const at = (await seen(page)).garage!.naming!.at;
      if (at === letter) break;
      const row = ROWS.findIndex((letters) => letters.includes(at));
      await tap(page, row >= 0 && ROWS[row].includes(letter) ? 'ArrowRight' : 'ArrowUp');
    }
    expect((await seen(page)).garage!.naming!.at).toBe(letter);
    await tap(page, 'Enter');
  }
}
/** To OK, from wherever the cursor is on the grid, and pressed. */
async function ok(page: Page): Promise<void> {
  for (let guard = 0; guard < 12 && !['ok', 'del'].includes((await seen(page)).garage!.naming!.at); guard++) await tap(page, 'ArrowDown');
  if ((await seen(page)).garage!.naming!.at === 'del') await tap(page, 'ArrowRight');
  expect((await seen(page)).garage!.naming!.at).toBe('ok');
  await tap(page, 'Enter');
  await adv(page, 200);
}

test('a saved build is named with the real buttons, and goes by its name in the garage, the briefing, at the launch and in the fight', async ({ page }) => {
  test.setTimeout(300_000);
  expect(archetypeOf(DUELLIST, CATALOG)).toBe('duellist');
  const start = pilot();
  expect(savedNames(start)).toEqual([null, null, null, null, null, null, null]);
  const errors = await open(page, start);

  // The garage: the first place, its menu, Name.
  await toBuilds(page, 0);
  await toRow(page, 'name');
  expect((await seen(page)).menu.items.map((item) => item.id)).toEqual(['load', 'save', 'name', 'clear', 'back']);
  await tap(page, 'Enter');
  expect((await seen(page)).garage).toMatchObject({ mode: 'naming', naming: { name: '', at: 'ok' } });
  await typeName(page, 'NIGHTJAR');
  expect((await seen(page)).garage!.naming!.name).toBe('NIGHTJAR');
  await adv(page, 200);
  await page.screenshot({ path: shot('nameplate-grid') });
  await ok(page);

  // Kept, and the row says it: its place, its name, and its class beside it.
  const after = await seen(page);
  expect(after.garage).toMatchObject({ mode: 'loadouts', naming: null });
  expect(after.names).toEqual(['NIGHTJAR', null, null, null, null, null, null]);
  expect(after.menu.items.slice(0, 2).map((item) => [item.label, item.note])).toEqual([['1  NIGHTJAR', STRINGS.classes.names.duellist], [`2  ${STRINGS.classes.names.lancer}`, 'Ronin']]);
  expect(savedNames(await kept(page))).toEqual(['NIGHTJAR', null, null, null, null, null, null]);
  await page.screenshot({ path: shot('nameplate-garage') });

  // A contract from the board: the briefing says the build on the floor by its name.
  await back(page);
  await pick(page, 'contracts');
  await pick(page, ROW.id);
  for (let i = 0; i < 100 && (await seen(page)).screen !== 'briefing'; i++) await adv(page, 160);
  await adv(page, 6000);
  expect((await seen(page)).briefing).toMatchObject({ build: { slot: null, kind: 'duellist' }, named: 'NIGHTJAR' });
  await page.screenshot({ path: shot('nameplate-briefing') });

  // Accepted: the launch, with the pilot, the machine and its class written one under another.
  await pick(page, 'accept');
  for (let i = 0; i < 200 && !(await seen(page)).launch; i++) await adv(page, 96);
  expect(await seen(page)).toMatchObject({ launch: { stage: 'ready' }, machine: 'NIGHTJAR' });
  await adv(page, 320);
  await page.screenshot({ path: shot('nameplate-launch') });
  for (let i = 0; i < 400 && (await seen(page)).launch; i++) await adv(page, 96);
  expect((await seen(page)).launch).toBeNull();

  // The fight, as far as the pilot's first move: the panel is headed by the name.
  for (let i = 0; i < 4000; i++) {
    const s = await seen(page);
    if (s.screen !== 'battle' || (s.battle!.phase === 'action' && !s.busy)) break;
    if (s.battle!.spoken) await tap(page, 'Enter');
    else await adv(page, 96);
  }
  expect(await seen(page)).toMatchObject({ battle: { phase: 'action' }, machine: 'NIGHTJAR' });
  await adv(page, 400);
  await page.screenshot({ path: shot('nameplate-battle') });
  expect(errors).toEqual([]);
});

test('in Dutch: a named build on its row, the grid with its name, and the name taken off again', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await open(page, nameLoadout(pilot('nl'), 1, 'KESTREL'));
  await toBuilds(page, 1);
  // The second row is the named lancer, by its name with its class beside it.
  expect((await seen(page)).menu.items[1]).toMatchObject({ label: '2  KESTREL', note: STRINGS_NL.classes.names.lancer });
  await adv(page, 200);
  await page.screenshot({ path: shot('nameplate-garage-nl') });
  // Its menu: the word for naming is the Dutch one.
  await toRow(page, 'name');
  const rows = (await seen(page)).menu.items;
  expect(rows.map((item) => item.label)).toEqual([STRINGS_NL.garage.load, STRINGS_NL.garage.save, STRINGS_NL.garage.name, STRINGS_NL.garage.clear, STRINGS_NL.garage.backItem]);
  await tap(page, 'Enter');
  expect((await seen(page)).garage!.naming).toEqual({ name: 'KESTREL', at: 'ok' });
  await adv(page, 200);
  await page.screenshot({ path: shot('nameplate-grid-nl') });
  // B erases a letter at a time; OK with nothing typed takes the name off.
  for (let i = 0; i < 7; i++) await tap(page, 'Escape');
  expect((await seen(page)).garage!.naming!.name).toBe('');
  await ok(page);
  const after = await seen(page);
  expect(after.names).toEqual([null, null, null, null, null, null, null]);
  expect(after.menu.items[1]).toMatchObject({ label: `2  ${STRINGS_NL.classes.names.lancer}`, note: 'Ronin' });
  expect(savedNames(await kept(page))).toEqual([null, null, null, null, null, null, null]);
  expect(errors).toEqual([]);
});
