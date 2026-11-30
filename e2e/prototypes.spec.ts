import { expect, test, type Page } from '@playwright/test';
import { archetypeOf, type Archetype } from '../src/core/archetype';
import { DRIVE_MAX } from '../src/core/battle';
import { generateBoard } from '../src/core/board';
import { validatePlayerBuild } from '../src/core/build';
import { completeMission } from '../src/core/campaign';
import { newGame, type GameState } from '../src/core/game';
import { MEDAL_PAY, awardMedals } from '../src/core/medals';
import { PROTOTYPE_AT, SAKER_AT } from '../src/core/prototypes';
import type { Booster, Build, Generator, Weapon } from '../src/core/types';
import { ARCHETYPE_BUILDS, STAGES, prototypeBuild } from '../src/content/archetypeBuilds';
import { BOARD_TEXT } from '../src/content/board';
import { WORLD } from '../src/content/codex';
import { MEDALS } from '../src/content/medals';
import { MESSAGES, MISSIONS } from '../src/content/missions';
import { CATALOG, PROTOTYPES, STARTER_BUILD } from '../src/content/parts';
import { REFERENCE_BUILDS } from '../src/content/referenceBuilds';
import { SCENES } from '../src/content/scenes';
import { snap, type Snap } from './helpers';

/**
 * Prototypes in a browser: what the briefing and the class page say of them, a raised contract won that releases
 * one (the notice, the shelf, the build the page proposes with it), each of the rules the parts break seen in a
 * fight on the range, and the Saker on the garage floor and from behind. The game is opened with its clock
 * stopped (?step=1) and stepped by hand, so that any moment of it can be photographed.
 */
const shot = (name: string) => `docs/screenshots/${name}.png`;

const STORY = [
  'intro-1', 'intro-2', 'hadron-1', 'hadron-2', 'lumen-1', 'lumen-2', 'undertow-1', 'undertow-2', 'rival-1',
  'choice-lumen', 'lumen-3', 'lumen-4', 'lumen-5', 'finale-lumen', 'audit-1', 'audit-2', 'audit-3', 'verdict-enforce',
];
const WINS = 40;
/** The lightest contract of this pilot's board: a single fight. */
const ROW = generateBoard(WINS, 0, BOARD_TEXT)[0];

/**
 * A pilot who has finished the story and owns and wears this build: every page read, every letter opened, every
 * lesson told, and the medals the record has earned already had, so that opening the game announces nothing.
 */
function pilot(build: Build, extra: Partial<GameState> = {}, language: 'en' | 'nl' = 'en'): GameState {
  expect(validatePlayerBuild(build, CATALOG)).toEqual([]);
  let g = newGame(CATALOG, STARTER_BUILD, 'VANTA');
  for (const id of STORY) g = completeMission(g, id, MISSIONS);
  const inventory = { ...g.inventory };
  for (const id of Object.values(build)) if (id) inventory[id] = Math.max(1, inventory[id] ?? 0);
  return awardMedals({
    ...g, build, inventory, credits: 60000, xp: 4000, perks: { marksman: 2, plating: 2, capacitor: 1, heatsinks: 1 }, arenaRank: 6, battlesWon: WINS,
    endingSeen: true, scenes: SCENES.map((scene) => scene.id), codex: WORLD.map((entry) => entry.id), read: MESSAGES.map((message) => message.id),
    lessons: ['momentum', 'rout'], settings: { ...g.settings, language }, ...extra,
  }, MEDALS).game;
}

type Proving = { counts: number; kind: Archetype; have: number; need: number; out: boolean; total: number; next: number | null };
type Seen = Omit<Snap, 'battle'> & {
  list?: string; busy?: boolean; page?: string; toast?: string | null; toasts?: string[];
  briefing?: { terms: { level: number; waiting: boolean } | null; prototypes: Proving | null };
  classes?: { flown: string; kind: string; advice: { build: Build; cost: number }; asking: boolean; prototype: { have: number; need: number; part: string | null } | null };
  shop?: { tab: string; selected: string | null };
  range?: { kind: string; count: number; limit: number } | null;
  battle?: {
    phase: string; round: number; outcome: string; message: string; enemies: string[]; shown: number; targetId: string | null; words: string[];
    weapons: { slot: string; note: string }[] | null; volley: { shots: number; shared: string[] } | null;
    own: { energy: number; heat: number }; drive: { kind: string; value: number } | null; spoken: string | null;
  };
};
const seen = async (page: Page): Promise<Seen> => (await snap(page)) as unknown as Seen;
const adv = (page: Page, ms: number): Promise<void> => page.evaluate((n) => (window as any).__game.advance(n), ms);
async function tap(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await adv(page, 48);
}
async function open(page: Page, save: GameState): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(({ kept, options }) => {
    if (!window.localStorage.getItem('ironwage-save')) {
      window.localStorage.setItem('ironwage-save', kept);
      window.localStorage.setItem('ironwage-settings', options);
    }
  }, { kept: JSON.stringify(save), options: JSON.stringify({ ...save.settings, sfx: false, music: false, fastBattles: true }) });
  await page.goto('/?seed=7&step=1');
  await page.waitForFunction(() => (window as any).__game?.snapshot().screen === 'title');
  await adv(page, 600);
  return errors;
}
const kept = (page: Page): Promise<GameState> => page.evaluate(() => JSON.parse(window.localStorage.getItem('ironwage-save')!) as GameState);
/** The medals earned between two kept games, and what they paid: beside any bill. */
const earned = (before: GameState, after: GameState): string[] => after.medals.filter((id) => !before.medals.includes(id));
const medalPay = (ids: string[]): number => ids.reduce((sum, id) => sum + MEDAL_PAY[MEDALS.find((medal) => medal.id === id)!.tier], 0);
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
async function toPage(page: Page, name: string): Promise<void> {
  for (let i = 0; i < 8 && (await seen(page)).page !== name; i++) { await tap(page, 'e'); await adv(page, 200); }
  expect((await seen(page)).page).toBe(name);
  await adv(page, 400);
}
/** From the title to the briefing of the board's lightest contract, written out, with the cursor on its terms. */
async function toTerms(page: Page): Promise<void> {
  for (let i = 0; i < 300; i++) {
    const s = await seen(page);
    if (s.screen === 'briefing') break;
    if (s.busy) await adv(page, 96);
    else if (s.screen === 'title') await pick(page, 'continue');
    else if (s.screen === 'hub' && (s.toast || s.toasts?.length)) await adv(page, 200);
    else if (s.screen === 'hub' && (!s.list || s.list === 'main')) await pick(page, 'contracts');
    else if (s.screen === 'hub') await pick(page, ROW.id);
    else { await tap(page, 'Enter'); await adv(page, 320); }
  }
  expect((await seen(page)).screen).toBe('briefing');
  await adv(page, 6000);
  await pick(page, 'terms', false);
}
/** Turns the terms to a level and lets their odds be counted: Accept waits for that. */
async function turnTo(page: Page, level: number): Promise<void> {
  for (let i = 0; i < 4 && (await seen(page)).briefing!.terms!.level !== level; i++) await tap(page, 'ArrowRight');
  expect((await seen(page)).briefing!.terms!.level).toBe(level);
  for (let i = 0; i < 400 && (await seen(page)).briefing!.terms!.waiting; i++) await adv(page, 500);
  expect((await seen(page)).briefing!.terms!.waiting).toBe(false);
  await adv(page, 400);
}
/** On the pilot's page of classes, down to a class. */
async function toClass(page: Page, kind: Archetype): Promise<void> {
  await into(page, 'pilot');
  await toPage(page, 'classes');
  await pick(page, kind, false);
  await adv(page, 400);
}
/** Into a fight on the range against so many of a machine, to the pilot's first move. */
async function toRange(page: Page, kind: string, count: number): Promise<void> {
  await into(page, 'training');
  await toPage(page, 'range');
  await pick(page, kind, false);
  for (let i = 1; i < count; i++) await tap(page, 'ArrowRight');
  expect((await seen(page)).range).toMatchObject({ kind, count });
  await tap(page, 'Enter');
  for (let i = 0; i < 100 && (await seen(page)).screen !== 'briefing'; i++) await adv(page, 160);
  await adv(page, 3000);
  await pick(page, 'accept');
  for (let i = 0; i < 100 && (await seen(page)).screen !== 'battle'; i++) await adv(page, 160);
  await toMove(page);
}
/** Lets the battle run to the pilot's next move, or to its end. */
async function toMove(page: Page): Promise<Seen> {
  for (let i = 0; i < 4000; i++) {
    const s = await seen(page);
    if (s.screen !== 'battle') return s;
    if ((s.battle!.phase === 'action' || s.battle!.phase === 'result') && !s.busy) return s;
    if (s.battle!.spoken) await tap(page, 'Enter');
    else await adv(page, 96);
  }
  throw new Error('the battle did not come to a move');
}
const part = <T>(id: string): T => CATALOG[id] as unknown as T;

test('the briefing says what a win on raised terms counts for, and the class page how far its class is', async ({ page }) => {
  test.setTimeout(300_000);
  const build = ARCHETYPE_BUILDS.lancer.late;
  expect(archetypeOf(build, CATALOG)).toBe('lancer');
  const errors = await open(page, pilot(build, { proved: { lancer: 4, bastion: 2 }, raised: [6, 0, 0] }));
  await toTerms(page);
  // As offered a win counts nothing, and nothing is said of it.
  expect((await seen(page)).briefing).toMatchObject({ terms: { level: 0 }, prototypes: null });
  await turnTo(page, 1);
  expect((await seen(page)).briefing!.prototypes).toEqual({ counts: 1, kind: 'lancer', have: 4, need: PROTOTYPE_AT, out: false, total: 6, next: SAKER_AT[0] });
  await page.screenshot({ path: shot('prototypes-briefing-hazard') });
  await turnTo(page, 3);
  expect((await seen(page)).briefing!.prototypes).toMatchObject({ counts: 3, kind: 'lancer', have: 4, total: 6 });
  await page.screenshot({ path: shot('prototypes-briefing-ruinous') });
  await back(page);
  // The page of classes: the lancer's count at the end of its title line; and a class that has counted nothing says
  // that too, as every class does from the pilot's first win on raised terms.
  await toClass(page, 'lancer');
  expect((await seen(page)).classes).toMatchObject({ flown: 'lancer', kind: 'lancer', prototype: { have: 4, need: PROTOTYPE_AT, part: null } });
  await page.screenshot({ path: shot('prototypes-class-count') });
  await pick(page, 'skirmisher', false);
  await adv(page, 300);
  expect((await seen(page)).classes!.prototype).toEqual({ have: 0, need: PROTOTYPE_AT, part: null });
  await page.screenshot({ path: shot('prototypes-class-none') });
  expect(errors).toEqual([]);
});

test('and in Dutch: the briefing\'s two lines, and a class whose prototype is out', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await open(page, pilot(ARCHETYPE_BUILDS.lancer.late, { proved: { lancer: 6, duellist: 5 }, raised: [5, 3, 0] }, 'nl'));
  await toTerms(page);
  await turnTo(page, 2);
  // The lancer's is out: the line says so, and goes on counting for the Saker.
  expect((await seen(page)).briefing!.prototypes).toEqual({ counts: 2, kind: 'lancer', have: 6, need: PROTOTYPE_AT, out: true, total: 11, next: SAKER_AT[0] });
  await page.screenshot({ path: shot('prototypes-briefing-nl') });
  await back(page);
  await toClass(page, 'lancer');
  expect((await seen(page)).classes!.prototype).toEqual({ have: 6, need: PROTOTYPE_AT, part: CATALOG[PROTOTYPES.lancer].name });
  await page.screenshot({ path: shot('prototypes-class-nl') });
  expect(errors).toEqual([]);
});

test('a raised contract won that takes a class to six: the notice, the part on the shelf, and the build the class page proposes with it', async ({ page }) => {
  test.setTimeout(420_000);
  const build = REFERENCE_BUILDS.tier6;
  const kind = archetypeOf(build, CATALOG);
  expect(kind).toBe('bastion');
  const prototype = PROTOTYPES[kind];
  const errors = await open(page, pilot(build, { proved: { [kind]: 5 }, raised: [5, 0, 0] }));
  await toTerms(page);
  await turnTo(page, 1);
  expect((await seen(page)).briefing!.prototypes).toMatchObject({ counts: 1, have: 5, out: false });
  await pick(page, 'accept');
  // Flown on Auto Turn to the bill and back to the hangar: what is said on the way.
  const said: string[] = [];
  let pictured = false;
  for (let i = 0; i < 6000; i++) {
    const s = await seen(page);
    if (s.toast && said.at(-1) !== s.toast) said.push(s.toast);
    if (s.toast === `proven:${prototype}` && !pictured) {
      await adv(page, 500);
      await page.screenshot({ path: shot('prototypes-released') });
      pictured = true;
    }
    if (s.screen === 'hub' && !s.busy && !s.toast && !s.toasts?.length) break;
    if (s.busy) await adv(page, 96);
    else if (s.screen === 'battle' && s.battle!.phase === 'action') await pick(page, 'auto');
    else if (s.screen === 'battle' && (s.battle!.phase === 'result' || s.battle!.spoken)) { await tap(page, 'Enter'); await adv(page, 160); }
    else if (s.screen === 'battle') await adv(page, 160);
    else if (s.toast || s.toasts?.length) await adv(page, 160);
    else { await tap(page, 'Enter'); await adv(page, 320); }
  }
  expect(said).toContain(`proven:${prototype}`);
  expect(pictured).toBe(true);
  const after = await kept(page);
  expect(after.proved).toEqual({ [kind]: PROTOTYPE_AT });
  expect(after.raised).toEqual([6, 0, 0]);
  expect(after.medals).toContain('proto-1');

  // The shelf: the part is on it, the dearest of its kind, with what it does under it.
  await into(page, 'shop');
  for (let tab = 0; tab < 14 && !(await seen(page)).menu.items.some((item) => item.id === prototype); tab++) { await tap(page, 'e'); await adv(page, 200); }
  await pick(page, prototype, false);
  await adv(page, 400);
  expect((await seen(page)).shop!.selected).toBe(prototype);
  await page.screenshot({ path: shot('prototypes-shop') });
  await back(page);

  // The page of classes: the part by its name, and a build of the class with it in the hand its shield was in.
  await toClass(page, kind);
  let s = await seen(page);
  expect(s.classes!.prototype).toEqual({ have: PROTOTYPE_AT, need: PROTOTYPE_AT, part: CATALOG[prototype].name });
  const proposed = s.classes!.advice.build;
  expect(Object.values(proposed)).toContain(prototype);
  // One of the builds the page proposed for the class before, with the prototype where its shield goes.
  expect(STAGES.map((stage) => prototypeBuild(kind, ARCHETYPE_BUILDS[kind][stage], CATALOG))).toContainEqual(proposed);
  expect(proposed.leftHand).toBe(prototype);
  await page.screenshot({ path: shot('prototypes-class-out') });
  // A asks, and Yes buys what is missing and fits the build.
  await tap(page, 'Enter');
  await adv(page, 200);
  s = await seen(page);
  expect(s.classes!.asking).toBe(true);
  await page.screenshot({ path: shot('prototypes-class-ask') });
  await pick(page, 'yes');
  await adv(page, 600);
  const fitted = await kept(page);
  expect(fitted.build).toEqual(proposed);
  // What it cost is off the balance; a medal the purchase earned is paid beside it.
  expect(fitted.credits).toBe(after.credits - s.classes!.advice.cost + medalPay(earned(after, fitted)));
  await back(page);
  await into(page, 'garage');
  await adv(page, 600);
  await page.screenshot({ path: shot('prototypes-fitted') });
  expect(errors).toEqual([]);
});

const ALL_OUT = { proved: Object.fromEntries(Object.keys(PROTOTYPES).map((kind) => [kind, PROTOTYPE_AT])), raised: [0, 0, 20] };
/** A Saker with the things of the artillery of the war, and its Trident: the Proof House's frame with one of its prototypes. */
const SAKER_BUILD: Build = { ...prototypeBuild('artillery', ARCHETYPE_BUILDS.artillery.war, CATALOG), head: 'head-saker', core: 'core-saker', arms: 'arms-saker', legs: 'legs-saker' };

test('the Saker with the Trident: on the garage floor, its Overdrive ready as the fight opens, and the salvo\'s two and one', async ({ page }) => {
  test.setTimeout(300_000);
  expect(SAKER_BUILD.shoulder).toBe('wpn-trident');
  const errors = await open(page, pilot(SAKER_BUILD, ALL_OUT));
  await into(page, 'garage');
  await adv(page, 600);
  await page.screenshot({ path: shot('prototypes-saker-garage') });
  await back(page);
  const before = await kept(page);

  await toRange(page, 'gun-turret', 2);
  let s = await seen(page);
  expect(s.battle).toMatchObject({ phase: 'action', round: 1, enemies: ['gun-turret', 'gun-turret'] });
  // Its core is ready: the Overdrive's meter is full before anything has been done.
  expect(s.battle!.drive).toMatchObject({ value: DRIVE_MAX });
  const first = s.battle!.own.energy;
  await adv(page, 400);
  await page.screenshot({ path: shot('prototypes-saker-battle') });

  // The weapons: the salvo says its three shots under what it costs.
  await pick(page, 'fire');
  s = await seen(page);
  const trident = part<Weapon>('wpn-trident');
  expect(s.battle!.weapons!.find((weapon) => weapon.slot === 'shoulder')).toEqual({ slot: 'shoulder', note: `EN ${trident.energy}  HEAT ${trident.heat}  ${trident.traitPower} SHOTS` });
  await page.screenshot({ path: shot('prototypes-battle-weapons') });

  // The Trident at one of two: two for the machine under the cursor, and the other is marked with its one.
  await pick(page, 'shoulder');
  await adv(page, 300);
  s = await seen(page);
  expect(s.battle).toMatchObject({ phase: 'target', targetId: 'enemy-0', volley: { shots: 2, shared: ['enemy-1'] } });
  await page.screenshot({ path: shot('prototypes-battle-trident') });
  await tap(page, 'Enter');
  s = await toMove(page);
  expect(s.battle!.own.energy).toBe(first - trident.energy);
  // Out on Auto Turn; the range books nothing.
  for (let i = 0; i < 4000; i++) {
    s = await seen(page);
    if (s.screen !== 'battle') break;
    if (s.battle!.phase === 'action' && !s.busy) await pick(page, 'auto');
    else if (s.battle!.phase === 'result' || s.battle!.spoken) { await tap(page, 'Enter'); await adv(page, 160); }
    else await adv(page, 160);
  }
  expect((await seen(page)).screen).toBe('settlement');
  expect(await kept(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('a machine carries one prototype: with two the garage says so, and the hangar offers no contract', async ({ page }) => {
  test.setTimeout(120_000);
  const two: Build = { ...prototypeBuild('lancer', ARCHETYPE_BUILDS.lancer.late, CATALOG), booster: 'bst-torch' };
  // (Not a build a pilot may fly: it is put into the kept game as it would stand after a second prototype was fitted.)
  const base = pilot(ARCHETYPE_BUILDS.lancer.late, ALL_OUT);
  const errors = await open(page, { ...base, build: two, inventory: { ...base.inventory, 'gen-breeder': 1, 'bst-torch': 1 } });
  await into(page, 'garage');
  await adv(page, 600);
  const garage = (await seen(page) as unknown as { garage: { errors: string[] } }).garage;
  expect(garage.errors).toEqual(['prototypes']);
  await page.screenshot({ path: shot('prototypes-garage-two') });
  await back(page);
  const row = (await seen(page)).menu.items.find((item) => item.id === 'contracts')!;
  expect(row.note).toBe('One prototype only');
  expect(errors).toEqual([]);
});

test('the Partisan: a blade offered and struck with though no boost was made', async ({ page }) => {
  test.setTimeout(180_000);
  const build = prototypeBuild('duellist', ARCHETYPE_BUILDS.duellist.late, CATALOG);
  expect(build.leftHand).toBe('wpn-partisan');
  const partisan = part<Weapon>('wpn-partisan');
  const errors = await open(page, pilot(build, ALL_OUT));
  await toRange(page, 'gun-turret', 1);
  await pick(page, 'fire');
  let s = await seen(page);
  expect(s.battle!.weapons!.find((weapon) => weapon.slot === 'leftHand')).toEqual({ slot: 'leftHand', note: `EN ${partisan.energy}  HEAT ${partisan.heat}` });
  expect(s.menu.items.find((item) => item.id === 'leftHand')!.enabled).toBe(true);
  await pick(page, 'leftHand');
  await adv(page, 200);
  s = await seen(page);
  expect(s.battle!.phase).toBe('target');
  await page.screenshot({ path: shot('prototypes-battle-partisan') });
  const shown = s.battle!.shown;
  const energy = s.battle!.own.energy;
  await tap(page, 'Enter');
  s = await toMove(page);
  expect(s.battle!.shown).toBeGreaterThan(shown);
  // It took what it costs and nothing for a boost.
  expect(s.battle!.own.energy).toBe(energy - partisan.energy);
  expect(errors).toEqual([]);
});

test('the Torch Jets: a boost for heat and no energy; and the Breeder Pile: more to spend every turn', async ({ page }) => {
  test.setTimeout(240_000);
  const torch = part<Booster>('bst-torch');
  const jets = prototypeBuild('skirmisher', ARCHETYPE_BUILDS.skirmisher.late, CATALOG);
  expect(jets.booster).toBe('bst-torch');
  const errors = await open(page, pilot(jets, ALL_OUT));
  await toRange(page, 'gun-turret', 1);
  let s = await seen(page);
  const before = s.battle!.own;
  await adv(page, 300);
  await page.screenshot({ path: shot('prototypes-battle-torch') });
  await pick(page, 'boost');
  s = await toMove(page);
  expect(s.battle!.own).toEqual({ energy: before.energy, heat: before.heat + torch.burn! });

  // Another pilot, in a lancer's machine with the pile: what there is to spend at the start of each turn.
  await page.evaluate((keptGame) => window.localStorage.setItem('ironwage-save', keptGame), JSON.stringify(pilot(prototypeBuild('lancer', ARCHETYPE_BUILDS.lancer.late, CATALOG), ALL_OUT)));
  await page.goto('/?seed=7&step=1');
  await page.waitForFunction(() => (window as any).__game?.snapshot().screen === 'title');
  await adv(page, 600);
  await toRange(page, 'tank', 2);
  const breeder = part<Generator>('gen-breeder');
  const turns: number[] = [];
  for (let turn = 0; turn < 3; turn++) {
    s = await seen(page);
    if (s.screen !== 'battle' || s.battle!.phase !== 'action') break;
    turns.push(s.battle!.own.energy);
    await pick(page, 'endTurn');
    s = await toMove(page);
  }
  expect(turns.length).toBe(3);
  expect(turns.map((energy) => energy - turns[0])).toEqual([0, breeder.ramp!.step, 2 * breeder.ramp!.step]);
  expect(errors).toEqual([]);
});

test('the Parry Plate: a hit on its guard throws the machine that fired off balance, and the field says so', async ({ page }) => {
  test.setTimeout(300_000);
  const build = prototypeBuild('bastion', ARCHETYPE_BUILDS.bastion.war, CATALOG);
  expect(build.leftHand).toBe('shd-parry');
  const errors = await open(page, pilot(build, { proved: { bastion: PROTOTYPE_AT }, raised: [6, 0, 0] }));
  await toRange(page, 'tank', 2);
  // Guard, and let them fire: the first hit that lands is thrown back.
  let word = false;
  for (let round = 0; round < 8 && !word; round++) {
    let s = await seen(page);
    if (s.screen !== 'battle' || s.battle!.phase !== 'action') break;
    await pick(page, 'guard');
    s = await toMove(page);
    if (s.battle!.phase === 'action' && s.menu.items.some((item) => item.id === 'endTurn')) await pick(page, 'endTurn');
    for (let i = 0; i < 2000; i++) {
      s = await seen(page);
      if (s.screen !== 'battle') break;
      if (s.battle!.words.includes('REBOUND')) { word = true; break; }
      if (s.battle!.phase === 'action' && !s.busy) break;
      if (s.battle!.spoken) await tap(page, 'Enter');
      else await adv(page, 32);
    }
  }
  expect(word).toBe(true);
  await adv(page, 64);
  await page.screenshot({ path: shot('prototypes-battle-rebound') });
  expect(errors).toEqual([]);
});

test('the Metronome: charged again in the turn it fired', async ({ page }) => {
  test.setTimeout(300_000);
  const build = prototypeBuild('marksman', ARCHETYPE_BUILDS.marksman.late, CATALOG);
  expect(build.rightHand).toBe('wpn-metronome');
  const metronome = part<Weapon>('wpn-metronome');
  const errors = await open(page, pilot(build, { proved: { marksman: PROTOTYPE_AT }, raised: [6, 0, 0] }));
  await toRange(page, 'tank', 1);
  const note = async (): Promise<string> => (await seen(page)).battle!.weapons!.find((weapon) => weapon.slot === 'rightHand')!.note;
  // The first turn it is charged, as any weapon that charges is.
  await pick(page, 'fire');
  expect(await note()).toBe(`CHARGE  EN ${metronome.energy}`);
  await pick(page, 'rightHand');
  let s = await toMove(page);
  await pick(page, 'endTurn');
  s = await toMove(page);
  expect(s.battle).toMatchObject({ phase: 'action', round: 2 });
  // The second it fires, and is offered to be charged again at once.
  await pick(page, 'fire');
  expect(await note()).toBe(`READY  HEAT ${metronome.heat}`);
  await pick(page, 'rightHand');
  await adv(page, 200);
  expect((await seen(page)).battle!.phase).toBe('target');
  await tap(page, 'Enter');
  s = await toMove(page);
  expect(s.battle!.phase).toBe('action');
  await pick(page, 'fire');
  s = await seen(page);
  expect(await note()).toBe(`CHARGE  EN ${metronome.energy}`);
  expect(s.menu.items.find((item) => item.id === 'rightHand')!.enabled).toBe(true);
  await page.screenshot({ path: shot('prototypes-battle-metronome') });
  await pick(page, 'rightHand');
  s = await toMove(page);
  // Charged, it waits for the next turn: it has fired this one.
  await pick(page, 'fire');
  s = await seen(page);
  expect(s.menu.items.find((item) => item.id === 'rightHand')!.enabled).toBe(false);
  expect(errors).toEqual([]);
});
