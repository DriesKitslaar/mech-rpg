import { expect, test, type Page } from '@playwright/test';
import { archetypeOf } from '../src/core/archetype';
import { generateBoard } from '../src/core/board';
import { validatePlayerBuild } from '../src/core/build';
import { completeMission } from '../src/core/campaign';
import { nameLoadout, newGame, saveLoadout, savedRecords, type GameState, type ServiceRecord } from '../src/core/game';
import { awardMedals } from '../src/core/medals';
import type { Build } from '../src/core/types';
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
 * What a machine has flown, in a browser: the record of a saved build under the garage's list, the number of the
 * sortie at the launch, and the record a contract longer once the contract has been flown with the real buttons.
 * The game is opened with its clock stopped (?step=1) and stepped by hand, so that any moment of it can be
 * photographed.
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

const FLOWN: ServiceRecord = { flown: 24, won: 19, kills: 41 };
/**
 * A pilot who has finished the story, wears the late duellist's build and keeps it in the first place under a
 * name, with 24 contracts flown in it; the late lancer's is in the second and has flown nothing. Every page read,
 * every letter opened, every lesson told, and the medals the record has earned already had, so that opening the
 * game announces nothing.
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
    ...nameLoadout(saveLoadout({ ...kept, build: DUELLIST }, 0), 0, 'NIGHTJAR'), loadoutRecords: [FLOWN], credits: 60000, xp: 4000, perks: { marksman: 2, plating: 2, capacitor: 1, heatsinks: 1 }, arenaRank: 6,
    battlesWon: WINS, endingSeen: true, scenes: SCENES.map((scene) => scene.id), codex: WORLD.map((entry) => entry.id),
    read: MESSAGES.map((message) => message.id), lessons: ['momentum', 'rout'], settings: { ...g.settings, language },
  }, MEDALS).game;
}

type Seen = Omit<Snap, 'battle'> & {
  list?: string; busy?: boolean; toast?: string | null; toasts?: string[];
  garage?: { mode: string; record: ServiceRecord | null };
  records?: (ServiceRecord | null)[] | null;
  settlement?: { won: boolean };
  /** Which flight of the machine the contract on screen is, as the game reports it. */
  flight?: number | null;
  settings?: { language: string };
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

test('a named machine with a record: the garage says it, the launch says which sortie this is, and the contract is counted', async ({ page }) => {
  test.setTimeout(600_000);
  expect(archetypeOf(DUELLIST, CATALOG)).toBe('duellist');
  const start = pilot();
  expect(savedRecords(start).slice(0, 3)).toEqual([FLOWN, { flown: 0, won: 0, kills: 0 }, null]);
  const errors = await open(page, start);

  // The garage: the first place, and what it has flown under the list.
  await toBuilds(page, 0);
  expect((await seen(page)).garage).toMatchObject({ mode: 'loadouts', record: FLOWN });
  await adv(page, 200);
  await page.screenshot({ path: shot('service-record-garage') });
  // The second has flown nothing; the third is empty and has no record.
  await tap(page, 'ArrowDown');
  expect((await seen(page)).garage!.record).toEqual({ flown: 0, won: 0, kills: 0 });
  await tap(page, 'ArrowDown');
  expect((await seen(page)).garage!.record).toBeNull();

  // A contract from the board, in the machine on the floor: its twenty-fifth.
  await back(page);
  await pick(page, 'contracts');
  await pick(page, ROW.id);
  for (let i = 0; i < 100 && (await seen(page)).screen !== 'briefing'; i++) await adv(page, 160);
  await adv(page, 6000);
  await pick(page, 'accept');
  for (let i = 0; i < 200 && !(await seen(page)).launch; i++) await adv(page, 96);
  expect(await seen(page)).toMatchObject({ launch: { stage: 'ready' }, flight: 25 });
  await adv(page, 320);
  await page.screenshot({ path: shot('service-record-launch') });

  // Flown on Auto Turn to the bill, and back to the hangar.
  let won: boolean | null = null;
  for (let i = 0; i < 8000; i++) {
    const s = await seen(page);
    if (s.screen === 'settlement' && s.settlement) won = s.settlement.won;
    if (s.screen === 'hub' && won !== null && !s.busy && !s.toast && !s.toasts?.length) break;
    if (s.busy) await adv(page, 96);
    else if (s.screen === 'battle' && s.battle!.phase === 'action') await pick(page, 'auto');
    else if (s.screen === 'battle' && (s.battle!.phase === 'result' || s.battle!.spoken)) { await tap(page, 'Enter'); await adv(page, 160); }
    else if (s.screen === 'battle') await adv(page, 160);
    else if (s.toast || s.toasts?.length) await adv(page, 160);
    else { await tap(page, 'Enter'); await adv(page, 320); }
  }
  expect(won).not.toBeNull();

  // Counted for the machine that flew it, and for no other: one more flown, one more won if it was, and what it
  // destroyed, which is what the pilot's own record says was destroyed in it.
  const landed = await kept(page);
  const after = savedRecords(landed);
  const destroyed = landed.stats.kills - start.stats.kills;
  expect(destroyed).toBeGreaterThan(0);
  expect(after[0]).toEqual({ flown: 25, won: 19 + (won ? 1 : 0), kills: 41 + destroyed });
  expect(after.slice(1, 3)).toEqual([{ flown: 0, won: 0, kills: 0 }, null]);
  expect((await seen(page)).records).toEqual(after);

  // And the garage says so.
  await toBuilds(page, 0);
  expect((await seen(page)).garage!.record).toEqual(after[0]);
  await adv(page, 200);
  await page.screenshot({ path: shot('service-record-garage-after') });
  expect(errors).toEqual([]);
});

test('the garage with a record, pictured in Dutch', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await open(page, pilot('nl'));
  await toBuilds(page, 0);
  // (The words themselves are held in tests/ui/serviceRecord.test.ts; here the game is in Dutch and the record is under the cursor.)
  expect(await seen(page)).toMatchObject({ settings: { language: 'nl' }, garage: { mode: 'loadouts', record: FLOWN } });
  await adv(page, 200);
  await page.screenshot({ path: shot('service-record-garage-nl') });
  expect(errors).toEqual([]);
});
