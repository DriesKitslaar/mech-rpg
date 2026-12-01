import { expect, test, type Page } from '@playwright/test';
import { generateBoard } from '../src/core/board';
import { validatePlayerBuild } from '../src/core/build';
import { completeMission } from '../src/core/campaign';
import { BUILD_SLOTS, changedFrom, equip, killMarksFor, nameLoadout, newGame, plateOf, saveLoadout, savedRecords, type BuildSlot, type GameState, type Plate, type ServiceRecord } from '../src/core/game';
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
 * Kill marks and the plate in headquarters, in a browser: a named machine one short of its third mark flies a
 * contract with the real buttons; headquarters before and after, the launch, the announcement, and the garage. The
 * game is opened with its clock stopped (?step=1) and stepped by hand, so that any moment of it can be photographed.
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
/** One short of fifty destroyed: two marks, and the third with the next machine that goes down. */
const FLOWN: ServiceRecord = { flown: 24, won: 19, kills: 49 };

/** One part of the lancer's build that the duellist's can wear in the same place and still deploy. */
const CHANGE = ((): { slot: BuildSlot; part: string } => {
  for (const slot of ['rightHand', 'leftHand', 'shoulder', ...BUILD_SLOTS] as BuildSlot[]) {
    const part = LANCER[slot];
    if (part && part !== DUELLIST[slot] && validatePlayerBuild({ ...DUELLIST, [slot]: part }, CATALOG).length === 0) return { slot, part };
  }
  throw new Error('no part of the lancer fits the duellist');
})();

/**
 * A pilot who has finished the story, wears the late duellist's build and keeps it in the first place under a
 * name, with 49 machines destroyed in it; the late lancer's is in the second. Every page read, every letter
 * opened, every lesson told, and the medals the record has earned already had. (What opening the game still has to
 * say is let pass before headquarters is photographed: see `quiet`.)
 */
function pilot(language: 'en' | 'nl' = 'en', record: ServiceRecord = FLOWN): GameState {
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
    ...nameLoadout(saveLoadout({ ...kept, build: DUELLIST }, 0), 0, 'NIGHTJAR'), loadoutRecords: [record], credits: 60000, xp: 4000, perks: { marksman: 2, plating: 2, capacitor: 1, heatsinks: 1 }, arenaRank: 6,
    battlesWon: WINS, endingSeen: true, scenes: SCENES.map((scene) => scene.id), codex: WORLD.map((entry) => entry.id),
    read: MESSAGES.map((message) => message.id), lessons: ['momentum', 'rout'], settings: { ...g.settings, language },
  }, MEDALS).game;
}

type Seen = Omit<Snap, 'battle'> & {
  list?: string; busy?: boolean; toast?: string | null; toasts?: string[];
  garage?: { mode: string; machine: Plate | null; record: ServiceRecord | null };
  /** What the plate by the machine says in headquarters. */
  plate?: Plate | null;
  settings?: { language: string };
  launch?: { ms: number; stage: string; lamps: number; killMarks: number } | null;
  briefing?: { build: { slot: number | null; kind: string; choices: number }; named: string | null };
  /** What the pilot calls the machine a contract is flown in, and which flight of it this is, as the game reports them. */
  machine?: string | null;
  flight?: number | null;
  settlement?: { won: boolean };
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

/** Lets whatever the game has to say have its time, until nothing stands over the foot of the screen. */
async function quiet(page: Page): Promise<void> {
  for (let i = 0; i < 400; i++) {
    const s = await seen(page);
    if (!s.toast && !s.toasts?.length) { await adv(page, 400); return; }
    await adv(page, 200);
  }
  throw new Error('the notices never ended');
}

test('a named machine one short of its third mark: the plate in headquarters, the launch, the announcement, and the garage after', async ({ page }) => {
  test.setTimeout(600_000);
  const start = pilot();
  expect(plateOf(start)).toEqual({ place: 0, name: 'NIGHTJAR', changed: false, killMarks: 2 });
  const errors = await open(page, start);

  // Headquarters, the first screen: the plate by the machine, with its two marks. Nothing the game opened with said
  // a word of a mark: the machine had its two already.
  await into(page, 'hub');
  const opening = await seen(page);
  expect([opening.toast, ...(opening.toasts ?? [])].filter((id) => id?.startsWith('mark:'))).toEqual([]);
  expect(opening.plate).toEqual({ place: 0, name: 'NIGHTJAR', changed: false, killMarks: 2 });
  await quiet(page);
  await page.screenshot({ path: shot('kill-marks-hub') });

  // A contract from the board: the launch writes the marks after the name, the two it has as it goes out.
  await pick(page, 'contracts');
  await pick(page, ROW.id);
  for (let i = 0; i < 100 && (await seen(page)).screen !== 'briefing'; i++) await adv(page, 160);
  await adv(page, 6000);
  await pick(page, 'accept');
  for (let i = 0; i < 200 && !(await seen(page)).launch; i++) await adv(page, 96);
  expect(await seen(page)).toMatchObject({ launch: { stage: 'ready', killMarks: 2 }, machine: 'NIGHTJAR', flight: 25 });
  await adv(page, 320);
  await page.screenshot({ path: shot('kill-marks-launch') });

  // Flown on Auto Turn to the bill, and back to headquarters: the notice of the third mark comes up over the bill.
  let pictured = false;
  let over = false;
  /** What was up as the game went back to headquarters, each change once: said if the notice is missed. */
  const trace: string[] = [];
  for (let i = 0; i < 8000; i++) {
    const s = await seen(page);
    if (s.screen === 'settlement') over = true;
    const now = `${s.screen}:${s.toast ?? '-'}`;
    if (over && trace.at(-1) !== now) trace.push(now);
    if (over && s.toast?.startsWith('mark:') && !pictured) {
      await adv(page, 900);
      expect((await seen(page)).toast).toBe('mark:0:3');
      await page.screenshot({ path: shot('kill-marks-notice') });
      pictured = true;
    }
    if (s.screen === 'hub' && over && !s.busy && !s.toast && !s.toasts?.length) break;
    if (s.busy) await adv(page, 96);
    else if (s.screen === 'battle' && s.battle!.phase === 'action') await pick(page, 'auto');
    else if (s.screen === 'battle' && (s.battle!.phase === 'result' || s.battle!.spoken)) { await tap(page, 'Enter'); await adv(page, 160); }
    else if (s.screen === 'battle') await adv(page, 160);
    else if (s.toast || s.toasts?.length) await adv(page, 160);
    else { await tap(page, 'Enter'); await adv(page, 320); }
  }
  expect(over).toBe(true);

  // The machine destroyed at least one more: fifty or more, three marks, said once and kept with its record.
  const landed = await kept(page);
  const record = savedRecords(landed)[0]!;
  expect(record.flown).toBe(25);
  expect(record.kills).toBeGreaterThanOrEqual(50);
  expect(record.kills).toBeLessThan(100);
  expect(pictured, trace.join(' > ')).toBe(true);
  expect((await seen(page)).plate).toEqual({ place: 0, name: 'NIGHTJAR', changed: false, killMarks: 3 });
  await adv(page, 200);
  await page.screenshot({ path: shot('kill-marks-hub-after') });

  // The garage says the same by the machine, and after the count under its list.
  await pick(page, 'garage');
  for (let i = 0; i < 40 && (await seen(page)).screen !== 'garage'; i++) await adv(page, 96);
  expect((await seen(page)).garage!.machine).toEqual({ place: 0, name: 'NIGHTJAR', changed: false, killMarks: 3 });
  await tap(page, 'ArrowRight');
  expect((await seen(page)).garage).toMatchObject({ mode: 'loadouts', record });
  expect(killMarksFor(record.kills)).toBe(3);
  await adv(page, 200);
  await page.screenshot({ path: shot('kill-marks-garage') });
  expect(errors).toEqual([]);
});

test('in Dutch: a machine changed and not saved, as headquarters shows it when the game is opened', async ({ page }) => {
  test.setTimeout(300_000);
  // The game was closed with a part of NIGHTJAR changed: nothing was asked, and headquarters is the first screen.
  const start = equip(pilot('nl', { flown: 60, won: 51, kills: 132 }), CHANGE.slot, CHANGE.part, CATALOG);
  expect(changedFrom(start)).toBe(0);
  const errors = await open(page, start);
  await into(page, 'hub');
  // (The words themselves are held in tests/ui/killMarks.test.ts; here the game is in Dutch and the plate is up.)
  expect(await seen(page)).toMatchObject({ settings: { language: 'nl' }, plate: { place: 0, name: 'NIGHTJAR', changed: true, killMarks: 4 } });
  await quiet(page);
  await page.screenshot({ path: shot('kill-marks-hub-nl') });
  // The garage says the same, and its door still has its question.
  await pick(page, 'garage');
  for (let i = 0; i < 40 && (await seen(page)).screen !== 'garage'; i++) await adv(page, 96);
  expect((await seen(page)).garage!.machine).toEqual({ place: 0, name: 'NIGHTJAR', changed: true, killMarks: 4 });
  await tap(page, 'Escape');
  expect((await seen(page)).garage!.mode).toBe('unsaved');
  expect(errors).toEqual([]);
});
