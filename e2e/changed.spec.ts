import { expect, test, type Page } from '@playwright/test';
import { generateBoard } from '../src/core/board';
import { validatePlayerBuild } from '../src/core/build';
import { completeMission } from '../src/core/campaign';
import { BUILD_SLOTS, changedFrom, nameLoadout, newGame, saveLoadout, savedBuilds, savedNames, savedRecords, type BuildSlot, type GameState, type ServiceRecord } from '../src/core/game';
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
 * A machine changed since it was saved, in a browser: one part of a named machine is changed with the real
 * buttons, the plate by the machine says so, the door asks, and the answer is read back from the kept game. The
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
const FLOWN: ServiceRecord = { flown: 24, won: 19, kills: 41 };

/** One part of the lancer's build that the duellist's can wear in the same place and still deploy: the change made here. */
const CHANGE = ((): { slot: BuildSlot; part: string } => {
  for (const slot of ['rightHand', 'leftHand', 'shoulder', ...BUILD_SLOTS] as BuildSlot[]) {
    const part = LANCER[slot];
    if (part && part !== DUELLIST[slot] && validatePlayerBuild({ ...DUELLIST, [slot]: part }, CATALOG).length === 0) return { slot, part };
  }
  throw new Error('no part of the lancer fits the duellist');
})();
const CHANGED: Build = { ...DUELLIST, [CHANGE.slot]: CHANGE.part };

/**
 * A pilot who has finished the story, wears the late duellist's build and keeps it in the first place under a
 * name, with 24 contracts flown in it; the late lancer's is in the second. Every page read, every letter opened,
 * every lesson told, and the medals the record has earned already had, so that opening the game announces nothing.
 */
function pilot(language: 'en' | 'nl' = 'en'): GameState {
  for (const build of [DUELLIST, LANCER, CHANGED]) expect(validatePlayerBuild(build, CATALOG)).toEqual([]);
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

type Machine = { place: number; name: string | null; changed: boolean; killMarks: number } | null;
type Seen = Omit<Snap, 'battle'> & {
  list?: string; busy?: boolean; toast?: string | null; toasts?: string[];
  garage?: { mode: string; machine: Machine };
  settings?: { language: string };
  launch?: { ms: number; stage: string; lamps: number } | null;
  briefing?: { build: { slot: number | null; kind: string; choices: number }; named: string | null };
  /** What the pilot calls the machine a contract is flown in, and which flight of it this is, as the game reports them. */
  machine?: string | null;
  flight?: number | null;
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
/** In the garage, on its first page: the part of CHANGE fitted in its place, with the real buttons. */
async function refit(page: Page): Promise<void> {
  await pick(page, CHANGE.slot);
  expect((await seen(page)).garage!.mode).toBe('parts');
  await pick(page, CHANGE.part);
  expect((await seen(page)).garage!.mode).toBe('slots');
}
/** Out of the garage and settled in the hub. */
async function inHub(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const s = await seen(page);
    if (s.screen === 'hub' && !s.busy) return;
    await adv(page, 96);
  }
  throw new Error('never came back to the hub');
}

test('a named machine changed in the garage: the plate says so, the door asks, and Save keeps it under its name', async ({ page }) => {
  test.setTimeout(600_000);
  const start = pilot();
  expect([start.machine, changedFrom(start), savedNames(start)[0]]).toEqual([0, null, 'NIGHTJAR']);
  const errors = await open(page, start);

  // The garage: the plate says which machine is on the floor.
  await into(page, 'garage');
  expect((await seen(page)).garage).toMatchObject({ mode: 'slots', machine: { place: 0, name: 'NIGHTJAR', changed: false } });
  await adv(page, 200);
  await page.screenshot({ path: shot('changed-plate') });

  // One part changed: the plate says so, and the kept game knows which machine it was.
  await refit(page);
  expect((await seen(page)).garage!.machine).toEqual({ place: 0, name: 'NIGHTJAR', changed: true, killMarks: 2 });
  expect(changedFrom(await kept(page))).toBe(0);
  await adv(page, 200);
  await page.screenshot({ path: shot('changed-word') });

  // B: the door asks. B again: back in the garage, and nothing is kept differently.
  const before = JSON.stringify(await kept(page));
  await tap(page, 'Escape');
  expect(await seen(page)).toMatchObject({ screen: 'garage', garage: { mode: 'unsaved' }, menu: { cursor: 0 } });
  expect((await seen(page)).menu.items.map((item) => item.id)).toEqual(['save', 'leave']);
  await adv(page, 200);
  await page.screenshot({ path: shot('changed-question') });
  await tap(page, 'Escape');
  expect(await seen(page)).toMatchObject({ screen: 'garage', garage: { mode: 'slots', machine: { changed: true } } });
  expect(JSON.stringify(await kept(page))).toBe(before);

  // B and Save: the place holds the machine as it is now, under its name and with its record, and the garage is left.
  await tap(page, 'Escape');
  await tap(page, 'Enter');
  await inHub(page);
  const saved = await kept(page);
  expect(savedBuilds(saved)[0]).toEqual(CHANGED);
  expect(saved.build).toEqual(CHANGED);
  expect([savedNames(saved)[0], savedRecords(saved)[0], saved.machine, changedFrom(saved)]).toEqual(['NIGHTJAR', FLOWN, 0, null]);
  expect(savedBuilds(saved)[1]).toEqual(LANCER);

  // It flies under its name, and this is its twenty-fifth sortie.
  await pick(page, 'contracts');
  await pick(page, ROW.id);
  for (let i = 0; i < 100 && (await seen(page)).screen !== 'briefing'; i++) await adv(page, 160);
  expect((await seen(page)).briefing).toMatchObject({ build: { slot: null }, named: 'NIGHTJAR' });
  await adv(page, 6000);
  await pick(page, 'accept');
  for (let i = 0; i < 200 && !(await seen(page)).launch; i++) await adv(page, 96);
  expect(await seen(page)).toMatchObject({ launch: { stage: 'ready' }, machine: 'NIGHTJAR', flight: 25 });
  expect(errors).toEqual([]);
});

test('in Dutch, and Not now: nothing is written, the plate goes on saying the machine is changed, and the door does not ask about it again', async ({ page }) => {
  test.setTimeout(300_000);
  const start = pilot('nl');
  const errors = await open(page, start);
  await into(page, 'garage');
  await refit(page);
  const before = JSON.stringify(await kept(page));
  await tap(page, 'Escape');
  // (The words themselves are held in tests/ui/changed.test.ts; here the game is in Dutch and the question is up.)
  expect(await seen(page)).toMatchObject({ settings: { language: 'nl' }, garage: { mode: 'unsaved', machine: { place: 0, name: 'NIGHTJAR', changed: true } } });
  expect((await seen(page)).menu.items.map((item) => item.label)).toEqual(['Bewaar', 'Niet nu']);
  await adv(page, 200);
  await page.screenshot({ path: shot('changed-question-nl') });

  await tap(page, 'ArrowDown');
  await tap(page, 'Enter');
  await inHub(page);
  // Nothing was written: the saved builds, the changed build on the floor, and the game's word of which machine it was.
  expect(JSON.stringify(await kept(page))).toBe(before);
  const left = await kept(page);
  expect(savedBuilds(left).slice(0, 2)).toEqual([DUELLIST, LANCER]);
  expect([left.build, left.machine, changedFrom(left), savedNames(left)[0], savedRecords(left)[0]]).toEqual([CHANGED, 0, 0, 'NIGHTJAR', FLOWN]);

  // Back in the garage it is still NIGHTJAR, changed; and B leaves without a question.
  await into(page, 'garage');
  expect((await seen(page)).garage).toMatchObject({ mode: 'slots', machine: { place: 0, name: 'NIGHTJAR', changed: true } });
  await adv(page, 200);
  await page.screenshot({ path: shot('changed-left-nl') });
  await tap(page, 'Escape');
  await inHub(page);

  // It flies with no name: the briefing says so, and the saved NIGHTJAR is there to turn to.
  await pick(page, 'contracts');
  await pick(page, ROW.id);
  for (let i = 0; i < 100 && (await seen(page)).screen !== 'briefing'; i++) await adv(page, 160);
  expect((await seen(page)).briefing).toMatchObject({ build: { slot: null, choices: 3 }, named: null });
  expect(errors).toEqual([]);
});
