import { readFileSync, readdirSync } from 'node:fs';
import { ARCHETYPES, archetypeOf } from '../../src/core/archetype';
import { chooseAutoPlayerAction } from '../../src/core/ai';
import { GUARD_DAMAGE, HARDENED, HEAT_LIMIT, SPOOL_BASE, SURGE_UNIT, applyAction, bufferRoom, createBattle } from '../../src/core/battle';
import { WINS_PER_TIER } from '../../src/core/board';
import { validatePlayerBuild } from '../../src/core/build';
import { GRUDGE_MEETINGS, GRUDGE_NUMBERS, GRUDGE_TIER, GRUDGE_WAIT } from '../../src/core/grudge';
import { NEAR_SCALE, ODDS_GOOD, nearnessOf } from '../../src/core/forecast';
import {
  BUILD_NAME_MAX, BUILD_SLOTS, LOADOUT_SLOTS, KILL_MARKS_AT, changedFrom, clearLoadout, equip, fitBuild, isBuildName, loadLoadout, machineAt, killMarksEarned,
  killMarksFor, nameLoadout, nameOfBuild, newGame, noteFlight, plateOf, saveLoadout, savedBuilds, savedNames, savedRecords,
} from '../../src/core/game';
import { isUnread, lentPatrol, skippable, startNewCycle } from '../../src/core/campaign';
import { enter, floorMission, startRun } from '../../src/core/gauntlet';
import { drillMission } from '../../src/core/training';
import { launches } from '../../src/core/launch';
import { DEFAULT_MIXES, MIX_KEYS, MIX_SLOTS, MIX_STEPS, mixId } from '../../src/core/mix';
import { MAX_LEVEL } from '../../src/core/pilot';
import { SEAT_PURSE, seatPurse } from '../../src/core/seat';
import { STAKES, bondFor } from '../../src/core/stakes';
import { LICENCE_PRICES, TUNE_MAX, TUNE_STEP, licencePrice, tuneCap } from '../../src/core/tuning';
import { ALL_STRIPES, MAX_STRIPE_POINTS, STRIPES_AT, STRIPES_A_POINT, countsForClass, earnsStripes, stripePoints, stripesHeld } from '../../src/core/stripes';
import type { Booster, FramePart, Weapon } from '../../src/core/types';
import { rematchPurse } from '../../src/core/arena';
import { ARENA } from '../../src/content/arena';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import { MANUAL } from '../../src/content/codex';
import { BOARD_TEXT, GRUDGE_FACES, GRUDGE_NAMES, LEDGER_LINES } from '../../src/content/board';
import { DRILLS } from '../../src/content/drills';
import { GAUNTLET_BUILD, GAUNTLET_TEXT } from '../../src/content/gauntlet';
import { ENEMIES } from '../../src/content/enemies';
import { setLanguage } from '../../src/content/language';
import { MASTERS } from '../../src/content/masters';
import { MEDALS, WEAPON_KINDS, WORKS_DUELS } from '../../src/content/medals';
import { DUELS } from '../../src/content/sidework';
import { REFERENCE_NL } from '../../src/content/nl/reference';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { CATALOG, DEMO_BUILD, PROTOTYPES, SAKER, SHOP_PARTS, SHOP_UNLOCKS, STARTER_BUILD } from '../../src/content/parts';
import { MESSAGES, MISSIONS } from '../../src/content/missions';
import { PROTOTYPE_AT, SAKER_AT } from '../../src/core/prototypes';
import { PERKS } from '../../src/content/perks';
import { KEEPER } from '../../src/content/seat';
import { SONGS } from '../../src/content/songs';
import { STARTERS } from '../../src/content/starters';
import { STRINGS } from '../../src/content/strings';
import { FAST_BATTLE_SPEED } from '../../src/ui/app';
import { BattleFlow } from '../../src/ui/battleFlow';
import { SPILL } from '../../src/ui/battleScreen';
import { TERMS_WAIT_MS } from '../../src/ui/briefingScreen';
import { UNFLOWN_MARK } from '../../src/ui/hubScreen';
import { LAMPS_AT, LAUNCH_MS } from '../../src/ui/launch';
import { CROWN_PAINTS, PAINTS, SEAT_PAINT, paintsFor, rampOf, schemeOfMix, toHsl } from '../../src/ui/paint';

/**
 * The README's list of what is in the game, held to the game: a figure written there is the count
 * of the thing it names. It went stale once (parts, medals, songs and saved builds, four rounds
 * running) because nothing read it.
 */

const README = readFileSync('README.md', 'utf8').replace(/\s+/g, ' ');
const WORDS = ['nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien'];
const word = (n: number): string => WORDS[n];
const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

describe('the README counts what is there', () => {
  test('the machine: its slots, the shop\'s parts, the paints and who earns the others, the saved builds, the starters', () => {
    expect(README).toContain(`**Mech**: ${word(BUILD_SLOTS.length)} sloten`);
    expect(README).toContain(`en ${SHOP_PARTS.length} onderdelen in de winkel`);
    // The paints anyone may wear, and those won in the arena: a master's for each crown, and the keeper's.
    const earned = CROWN_PAINTS.length + 1;
    expect(README).toContain(`${capital(word(PAINTS.length))} verfschema's, ${word(earned)} die je in de arena verdient, ${word(MIX_SLOTS)} die je zelf mengt, en ${word(LOADOUT_SLOTS)} opgeslagen builds.`);
    expect(CROWN_PAINTS).toHaveLength(MASTERS.length);
    expect(SEAT_PAINT.id).toBe(KEEPER.paint);
    expect(README).toContain(`Je begint in een van ${word(STARTERS.length)} mechs naar keuze.`);
    expect(README).toContain(`**Hangar**: ${word(LOADOUT_SLOTS)} plekken voor bewaarde builds`);
  });

  test('the classes, the masters and the seat under them', () => {
    expect(README).toContain(`**${capital(word(ARCHETYPES.length))} klassen**`);
    expect(README).toContain(`met ${word(MASTERS.length)} meesters, een per klasse`);
    expect(README).toContain(`**De achtste stoel**: onder de ${word(MASTERS.length)} meesters staat een achtste rij. Wie alle ${word(ARCHETYPES.length)} kronen heeft,`);
    expect(README).toContain(`vecht op ${word(KEEPER.phases.length + 1)} manieren`);
    // What is said of the Sovereign there is so: it is bought once the seat is taken.
    expect(README).toContain('Win je, dan mag je de Sovereign zelf kopen en is de lak van de houder van jou.');
    for (const slot of ['head', 'core', 'arms', 'legs']) expect(SHOP_UNLOCKS[`${slot}-sovereign`]).toBe('seat');
  });

  test('the rest that is counted: enemies, the arena, the drills, the pilot\'s skills and medals, the songs', () => {
    expect(README).toContain(`**Vijanden**: ${Object.keys(ENEMIES).length} soorten`);
    // The ladder is ten; the back room is who is left of the arena's list.
    expect(README).toContain(`een ladder van ${word(10)} piloten, een achterkamer met ${word(ARENA.length - 10)} voor de kampioen`);
    expect(README).toContain(`**Training**: ${word(DRILLS.length)} oefeningen`);
    expect(README).toContain(`niveaus en ${word(PERKS.length)} vaardigheden, ${MEDALS.length} medailles en een logboek`);
    expect(README).toContain(`muziek per scherm (${word(Object.keys(SONGS).length)} nummers, zonder audiobestanden)`);
  });
});

/** The guide's chapter on the eighth seat, from its heading to the next chapter's, as one line of text. */
const GUIDE_TEXT = readFileSync('docs/handleiding.md', 'utf8');
const SEAT_CHAPTER = GUIDE_TEXT.slice(GUIDE_TEXT.indexOf('### De achtste stoel'), GUIDE_TEXT.indexOf('## Vier duels na het einde')).replace(/\s+/g, ' ');
const GUIDE = GUIDE_TEXT.replace(/\s+/g, ' ');

describe('the guide\'s chapter on the eighth seat says what is so', () => {
  const weapon = (id: string): Weapon => CATALOG[id] as Weapon;
  const frame = (id: string): FramePart => CATALOG[id] as FramePart;
  const framesOf = (kind: string): FramePart[] => SHOP_PARTS.filter((part): part is FramePart => part.kind === kind);
  /** The names the guide prints in bold in the row of its table that begins with these words. */
  const named = (row: string): string[] => {
    const line = GUIDE_TEXT.split('\n').find((entry) => entry.startsWith(`| ${row}`))!;
    return [...line.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1]);
  };

  test('who is taken, for what purse, and how often', () => {
    expect(SEAT_CHAPTER).toContain(`van wie **alle ${word(ARCHETYPES.length)} kronen** heeft`);
    expect(SEAT_CHAPTER).toContain(`staat er hoeveel je er hebt (**${STRINGS.arena.seat.count(3, ARCHETYPES.length)}**)`);
    expect(SEAT_CHAPTER).toContain(`houder van de stoel: **${KEEPER.name}**`);
    expect(SEAT_CHAPTER).toContain(`De pot is ${SEAT_PURSE} de eerste keer; daarna is het een revanche.`);
    expect(seatPurse({ seat: true }) * 4).toBe(SEAT_PURSE);
    expect(SEAT_CHAPTER).toContain(`achtste rij: **${STRINGS.arena.seat.row}**`);
  });

  test('the three ways its machine fights: when each begins, and the weapons named in each are the ones it carries then', () => {
    expect(SEAT_CHAPTER).toContain(`vecht op **${word(KEEPER.phases.length + 1)} manieren**`);
    const [light, blades] = KEEPER.phases;
    // A third lost, two thirds lost: where the changes are.
    expect([light.at, blades.at]).toEqual([0.66, 0.33]);
    const carried = (refit: Record<string, string | undefined>): string[] => ['rightHand', 'leftHand', 'shoulder'].flatMap((slot) => refit[slot] ?? []);
    const first = carried(KEEPER.build as unknown as Record<string, string>);
    const second = carried({ ...KEEPER.build, ...light.refit } as Record<string, string>);
    const third = carried({ ...KEEPER.build, ...light.refit, ...blades.refit } as Record<string, string>);
    const names = (ids: string[]): string[] => ids.map((id) => weapon(id).name);
    // At range: one that charges and one that knocks a machine off balance, and it is easiest to hit now.
    expect(named('Tot hij een derde kwijt is')).toEqual(['Longbow Rail', 'Howler', 'Guard']);
    expect(names(first)).toEqual(expect.arrayContaining(['Longbow Rail', 'Howler']));
    expect(weapon('wpn-longbow').charge).toBe(true);
    expect(weapon('wpn-howler').impact).toBeGreaterThan(100);
    expect(light.evasion).toBeGreaterThan(0);
    // Light: three weapons, all energy, one of which drains; and it is harder to hit.
    expect(named('Tot hij twee derde kwijt is')).toEqual(['Null Beam']);
    expect(second).toHaveLength(3);
    expect(second.map((id) => weapon(id).damageType)).toEqual(['energy', 'energy', 'energy']);
    expect(second.filter((id) => weapon(id).trait === 'drain').map((id) => weapon(id).name)).toEqual(['Null Beam']);
    // Blades: two of them, and a tenth harder.
    expect(named('Daarna')).toEqual(['Gavel', 'Arc Blade']);
    expect(third.filter((id) => weapon(id).melee).map((id) => weapon(id).name)).toEqual(['Gavel', 'Arc Blade']);
    expect(SEAT_CHAPTER).toContain('slaat een tiende harder');
    expect(blades.damage).toBe(1.1);
  });

  test('what the seat gives: the frame at its price, the paint by its name, the words on the pilot\'s page', () => {
    const parts = ['head', 'core', 'arms', 'legs'].map((slot) => frame(`${slot}-sovereign`));
    expect(SEAT_CHAPTER).toContain(`Ze zijn de duurste die er zijn: samen ${parts.reduce((sum, part) => sum + part.price, 0)}.`);
    for (const part of parts) {
      const dearest = Math.max(...framesOf(part.kind).filter((other) => other.id !== part.id).map((other) => other.price));
      expect(part.price, part.id).toBeGreaterThan(dearest);
    }
    expect(SEAT_CHAPTER).toContain(`staat **${SEAT_PAINT.name}** achter de kleuren van de meesters`);
    expect(SEAT_CHAPTER).toContain(`staat bovenaan **${STRINGS.arena.seat.row.toUpperCase()}** in plaats van het aantal kronen`);
  });

  test('flown by the pilot: a smaller field than the Sterling\'s, the Shrike\'s balance, and legs that carry more than any but two and are quicker than both', () => {
    expect(GUIDE).toContain(`bij jou vangt het veld ${frame('core-sterling').field} schade op`);
    expect(GUIDE).toContain(`armen met **POISE** en een kern met een kleiner veld (${frame('core-sovereign').field})`);
    expect(frame('core-sovereign').field!).toBeLessThan(frame('core-sterling').field!);
    expect(frame('arms-sovereign').poise).toBe(true);
    expect(frame('arms-shrike').poise).toBe(true);
    const legs = framesOf('legs');
    const own = frame('legs-sovereign');
    const more = legs.filter((part) => part.capacity! > own.capacity!).map((part) => part.name).sort();
    expect(more).toEqual(['Colossus Legs', 'Crawler Treads']);
    expect(GUIDE).toContain('op die van de Colossus en de rupsbanden na, en zijn toch vlugger dan die twee');
    for (const part of legs.filter((entry) => entry.capacity! > own.capacity!)) expect(own.mobility!, part.id).toBeGreaterThan(part.mobility!);
  });
});

describe('what is said of the launch is so', () => {
  const controls = MANUAL.find((entry) => entry.id === 'controls')!;

  test('the manual\'s chapter on the controls says how it is cut short and how it is done without, naming the option by its name', () => {
    expect(controls.text).toMatch(/A or B cuts short the launch a contract opens with; with Fast Battles on there is none\.$/);
    expect(controls.text).toContain(STRINGS.options.fastBattles);
    const dutch = REFERENCE_NL[controls.text];
    expect(dutch).toMatch(/A of B kapt de lancering af waarmee een contract opent; met Snel vechten aan is die er niet\.$/);
    expect(dutch).toContain(STRINGS_NL.options.fastBattles);
  });

  test('the guide gives its length as it is, names the option, and says where there is none', () => {
    const chapter = GUIDE.slice(GUIDE.indexOf('## Een gevecht'), GUIDE.indexOf('## Opdrachten'));
    expect(chapter).toContain('begint met de **lancering**');
    // A second and a half.
    expect(chapter).toContain('Het duurt anderhalve seconde.');
    expect(LAUNCH_MS).toBe(1500);
    expect(chapter).toContain(`Staat **${STRINGS.options.fastBattles}** aan, dan zie je het niet.`);
    expect(chapter).toContain('In de arena, in de simulator en in de Gauntlet is er geen lancering.');
    for (const id of ['arena-3', 'cup-gold', 'arena-seat', 'drill-basics', 'range-spar-1', 'gauntlet-4']) expect(launches({ id }), id).toBe(false);
    expect(GUIDE).toContain(`**${STRINGS.options.fastBattles}** speelt gevechten tweeënhalf keer zo snel af, en slaat de lancering aan het begin van een contract over.`);
    expect(FAST_BATTLE_SPEED).toBe(2.5);
    expect(README).toContain('**Lancering**: elk contract vanuit de hangar opent met je eigen mech op de katapult: drie lampen,');
    expect(LAMPS_AT).toHaveLength(3);
  });
});

describe('what is said of stripes is so', () => {
  const chapter = MANUAL.find((entry) => entry.id === 'stripes')!;
  const medal = (id: string) => MEDALS.find((entry) => entry.id === id)!;
  /** The fewest contracts that must be won to hold so many stripes, and over how many classes that is spread. */
  function cheapest(stripes: number): { won: number; classes: number } {
    // What each stripe costs on top of the one before it in its class, cheapest first: the first of every class, then the seconds, then the thirds.
    const steps = ARCHETYPES.flatMap(() => STRIPES_AT.map((at, i) => ({ cost: at - (STRIPES_AT[i - 1] ?? 0), first: i === 0 }))).sort((a, b) => a.cost - b.cost);
    const taken = steps.slice(0, stripes);
    return { won: taken.reduce((sum, step) => sum + step.cost, 0), classes: taken.filter((step) => step.first).length };
  }

  test('the manual: when a class gives them, how many there are, what a fifth is worth and how the first point is soonest had', () => {
    expect(chapter.title).toBe('STRIPES');
    expect(chapter.text).toContain('A class gives you a stripe at 3, at 8 and at 15 contracts won flying it: three a class, twenty-one in all.');
    expect([...STRIPES_AT]).toEqual([3, 8, 15]);
    expect(ARCHETYPES.length * STRIPES_AT.length).toBe(21);
    expect(ALL_STRIPES).toBe(21);
    expect(chapter.text).toContain('Every fifth stripe you hold, of whatever classes, is a perk point: the first is soonest had by flying five kinds of machine.');
    expect(STRIPES_A_POINT).toBe(5);
    // Five stripes are cheapest as the first of five classes: each later stripe of a class costs more than a first.
    expect(STRIPES_AT[1] - STRIPES_AT[0]).toBeGreaterThan(STRIPES_AT[0]);
    expect(STRIPES_AT[2] - STRIPES_AT[1]).toBeGreaterThan(STRIPES_AT[0]);
    expect(cheapest(STRIPES_A_POINT)).toEqual({ won: 15, classes: 5 });
    expect(chapter.text).toContain(`The ${STRINGS.pilot.pages.classes} page shows them, and a briefing's ${STRINGS.briefing.build} row how near the next is.`);
    const dutch = REFERENCE_NL[chapter.text];
    expect(dutch).toContain('een streep bij 3, bij 8 en bij 15 contracten die je erin wint: drie per klasse, eenentwintig in totaal.');
    expect(dutch).toContain('Elke vijfde streep, van welke klasse ook, is een perkpunt: het eerste komt het vlugst met vijf soorten machines.');
    expect(dutch).toContain(`De pagina ${STRINGS_NL.pilot.pages.classes} toont ze, de rij ${STRINGS_NL.briefing.build} van een briefing hoe ver de volgende is.`);
    expect(REFERENCE_NL[chapter.title]).toBe('STREPEN');
  });

  test('the guide: the thresholds, the count, the points and why only stripes fill every perk', () => {
    const section = GUIDE.slice(GUIDE.indexOf('### Strepen'), GUIDE.indexOf('Alle zeven zijn doorgemeten'));
    expect(section.length).toBeGreaterThan(400);
    expect(section).toContain('een **streep** bij 3, bij 8 en bij 15 contracten die je in die klasse wint: drie per klasse, eenentwintig in totaal.');
    // What the page says, quoted as the page says it.
    expect(section).toContain(`(**${STRINGS.stripes.held(10, ALL_STRIPES)}**)`);
    expect(section).toContain(`(**${STRINGS.stripes.nextStripe(8)}**)`);
    expect(section).toContain(`(**${STRINGS.stripes.nextPoint(15)}**)`);
    expect(section).toContain(`**${STRINGS.stripes.point}** erbij als het de vijfde was`);
    expect(section).toContain('**Elke vijfde streep is een perkpunt**, van welke klassen ze ook komen: vier punten bij twintig strepen.');
    expect(MAX_STRIPE_POINTS).toBe(4);
    expect(MAX_STRIPE_POINTS * STRIPES_A_POINT).toBe(20);
    // Nineteen from the levels, twenty-three ranks to buy: the four that stripes bring are what is short.
    expect(section).toContain('Je levels geven er negentien en alle perks samen hebben drieëntwintig rangen: pas met strepen krijg je ze dus allemaal vol.');
    expect(MAX_LEVEL - 1).toBe(19);
    const ranks = PERKS.reduce((sum, perk) => sum + perk.maxRank, 0);
    expect(ranks).toBe(23);
    expect(MAX_LEVEL - 1 + MAX_STRIPE_POINTS).toBe(ranks);
    expect(section).toContain('De eerste streep van een klasse kost het minst (drie contracten), dus je eerste punt heb je het snelst door vijf soorten machines te vliegen: vijftien contracten.');
    expect(cheapest(STRIPES_A_POINT)).toEqual({ won: 15, classes: 5 });
    expect(Math.min(...STRIPES_AT)).toBe(3);
    expect(section).toContain(`het blad **${capital(STRINGS.pilot.pages.perks.toLowerCase())}** zegt hoeveel punten je strepen al hebben opgebracht`);
    expect(section).toContain(`Op het blad **${capital(STRINGS.pilot.pages.classes.toLowerCase())}** staan ze als drie streepjes`);
  });

  test('the guide: a stripe is kept through a new telling of the story, and there are two medals for them', () => {
    const section = GUIDE.slice(GUIDE.indexOf('### Strepen'), GUIDE.indexOf('Alle zeven zijn doorgemeten'));
    expect(section).toContain('Een streep raak je niet meer kwijt, ook niet als je het verhaal opnieuw begint.');
    // The record of what was won as each class is carried into the next telling whole.
    const record = { wonAs: { lancer: 15, bastion: 8, duellist: 3, marksman: 3 } };
    const told = { completed: ['the-end'], read: [], scenes: [], choices: {}, endingSeen: true, cycle: 0, ...record } as unknown as Parameters<typeof startNewCycle>[0];
    const again = startNewCycle(told, [{ id: 'the-end', phase: 'finale' }] as unknown as Parameters<typeof startNewCycle>[1]);
    expect(again.cycle).toBe(1);
    expect(again.wonAs).toEqual(record.wonAs);
    expect([stripesHeld(again), stripePoints(again)]).toEqual([7, 1]);
    expect(section).toContain('Er zijn twee medailles: voor je eerste streep en voor alle eenentwintig.');
    expect(MEDALS.filter((entry) => entry.id.startsWith('stripe')).map((entry) => entry.id)).toEqual(['stripe-1', 'stripe-all']);
    expect(medal('stripe-1').progress({ wonAs: {} } as never).need).toBe(1);
    expect(medal('stripe-all').progress({ wonAs: {} } as never).need).toBe(21);
  });

  test('the guide: the briefing\'s page of the build says how near the next stripe is, quoted as it says it, and not in the simulator', () => {
    const section = GUIDE.slice(GUIDE.indexOf('### Strepen'), GUIDE.indexOf('Alle zeven zijn doorgemeten'));
    expect(section).toContain(`Ga op de rij **${STRINGS.briefing.build}** staan: rechts van de naam van de build staan de streepjes van zijn klasse`);
    // Six of eight is on the way to a second stripe.
    expect(section).toContain(`met **${STRINGS.stripes.towards(6, 8)}** (zes van de acht contracten gewonnen)`);
    expect(STRIPES_AT[1]).toBe(8);
    expect(section).toContain(`Is dit contract het laatste dat nog ontbreekt, dan staat er **${STRINGS.stripes.thisWin}**.`);
    expect(section).toContain('In de simulator staat er niets: die telt niet mee.');
    for (const id of ['drill-basics', 'range-1-heavy-mech', 'range-spar-1']) expect(countsForClass({ id }), id).toBe(false);
    expect(countsForClass({ id: 'patrol' })).toBe(true);
    expect(README).toContain('Bij de briefing zie je per build hoe ver zijn klasse van de volgende streep is.');
  });

  test('the README says the same in a line', () => {
    expect(README).toContain('**Strepen**: een klasse geeft je een streep bij 3, 8 en 15 gewonnen contracten, en elke vijfde streep is een perkpunt.');
    expect(README).toContain('met twintig strepen heb je eindelijk elke rang van elke perk.');
    expect(MAX_STRIPE_POINTS * STRIPES_A_POINT).toBe(20);
  });
});

describe('what is said of the paint shop is so', () => {
  const M = STRINGS.garage.mixer;
  const dutchOf = (text: string): string => REFERENCE_NL[text];
  const chapter = MANUAL.find((entry) => entry.id === 'paint')!;
  const garage = MANUAL.find((entry) => entry.id === 'garage')!;
  const section = GUIDE.slice(GUIDE.indexOf('## De spuiterij: je eigen lak'), GUIDE.indexOf('## Moeilijkheid'));
  const raw = GUIDE_TEXT.slice(GUIDE_TEXT.indexOf('## De spuiterij: je eigen lak'), GUIDE_TEXT.indexOf('## Moeilijkheid'));

  test('the manual: how many paints come ready, the three that are mixed, what is set and how, and that a mix is kept', () => {
    expect(chapter.title).toBe('THE PAINT SHOP');
    expect(chapter.text).toContain("Twelve paints come ready, and a master's crown brings theirs.");
    expect(PAINTS).toHaveLength(12);
    expect(chapter.text).toContain('MIX 1, 2 and 3 are yours to mix: put one on and its five rows wake.');
    expect(MIX_SLOTS).toBe(3);
    expect(MIX_KEYS).toHaveLength(5);
    expect(chapter.text).toContain("Up and down choose a row, left and right change it: the armour's colour, how strong and how dark it is, the colour of the trim and how hard it glows.");
    expect(dutchOf(chapter.text)).toContain('Op en neer kies je een rij, links en rechts wijzig je hem:');
    expect(chapter.text).toMatch(/A mix is kept as you leave it\.$/);
    const dutch = REFERENCE_NL[chapter.text];
    expect(dutch).toContain('Twaalf lakken zijn kant en klaar; de kroon van een meester geeft de zijne.');
    expect(dutch).toContain('MIX 1, 2 en 3 meng je zelf: trek er een aan en vijf rijen ontwaken.');
    expect(dutch).toMatch(/Je mengsel blijft bewaard\.$/);
    expect(REFERENCE_NL[chapter.title]).toBe('DE SPUITERIJ');
    // The garage's own chapter says which way the paint shop and the saved builds are.
    expect(garage.text).toContain('Right opens your seven saved builds');
    expect(garage.text).toMatch(/Left opens the paint shop\.$/);
    expect(REFERENCE_NL[garage.text]).toMatch(/Rechts: je zeven bewaarde builds.*Links: de spuiterij\.$/);
  });

  test('the guide: the order of the paints, the three as they come, and the page by its name', () => {
    expect(section.length).toBeGreaterThan(600);
    expect(section).toContain('de kleuren van de fabriek, twaalf kant-en-klare lakken, de lakken die je in de arena verdient, en als laatste **Mix 1**, **Mix 2** en **Mix 3**.');
    // Factory colours, the twelve, what is won, and last the three.
    const all = paintsFor({ crowns: ['bastion'], seat: true });
    expect(all[0]).toBe('factory');
    expect(all.slice(1, 1 + PAINTS.length)).toEqual(PAINTS.map((paint) => paint.id));
    expect(all.slice(-MIX_SLOTS)).toEqual(DEFAULT_MIXES.map(mixId));
    expect(DEFAULT_MIXES.map((mix) => schemeOfMix(mix).name)).toEqual(['Mix 1', 'Mix 2', 'Mix 3']);
    // A white machine with blue lights, a black one with red, and navy with gold.
    expect(section).toContain('een witte mech met blauwe lichten, een zwarte met rode, en een marineblauwe met goud');
    const [white, black, navy] = DEFAULT_MIXES.map((mix) => schemeOfMix(mix));
    const light = (scheme: typeof white): number => toHsl(...rampOf(scheme)[3])[2];
    expect(light(white)).toBeGreaterThan(0.5);
    expect(light(black)).toBeLessThan(0.25);
    expect([white.accentHue, black.accentHue, navy.accentHue]).toEqual([195, 0, 45]);
    expect(navy.hue).toBe(210);
    expect(section).toContain(`Druk in de garage op **links**: dan sta je in de **${M.heading}**. Met **B** ga je terug naar de onderdelen.`);
    // How a row is changed: the D-pad, which goes on while it is held, the shoulder buttons, and A.
    expect(section).toContain('met **links/rechts** verander je hem: houd de knop ingedrukt en hij loopt door. **L1/R1** doen hetzelfde, en **A** gaat een stap verder.');
    expect(M.change).toBe('LEFT/RIGHT: change');
  });

  test('the guide\'s table: each row by its name, in its number of steps, with the names its steps have', () => {
    const rows = raw.split('\n').filter((line) => line.startsWith('| **'));
    expect(rows.map((line) => line.split('|')[1].trim())).toEqual(MIX_KEYS.map((key) => `**${M.rows[key]}**`));
    expect(rows.map((line) => Number(line.split('|')[2].trim()))).toEqual(MIX_KEYS.map((key) => MIX_STEPS[key]));
    expect(rows[1]).toContain(`${M.finish[0]} (bijna geen kleur), ${M.finish.slice(1).join(', ')}.`);
    expect(rows[2]).toContain(`${M.shade.join(', ')}.`);
    expect(rows[4]).toContain(`${M.glow.join(', ')}.`);
    // White and black, as the guide says they are made.
    expect(section).toContain(`**${M.finish[0]}** met **${M.shade[0]}** geeft een witte mech, **${M.finish[0]}** met **${M.shade.at(-1)}** een zwarte.`);
    expect([DEFAULT_MIXES[0].finish, DEFAULT_MIXES[0].shade]).toEqual([0, 0]);
    expect([DEFAULT_MIXES[1].finish, DEFAULT_MIXES[1].shade]).toEqual([0, MIX_STEPS.shade - 1]);
    expect(section).toContain('Het kost niets. Er is een medaille voor wie een eigen mengsel draagt.');
    expect(MEDALS.find((entry) => entry.id === 'mixed')).toMatchObject({ tier: 1 });
  });

  test('the README and the hangar\'s table in the guide say where it is', () => {
    expect(README).toContain('**Eigen lak**: in de garage meng je je eigen lak, in vijf rijen:');
    expect(README).toContain('en drie mengsels blijven bewaard.');
    expect(GUIDE).toContain('| Garage | Onderdelen wisselen, verf kiezen (L1/R1), je eigen lak mengen (links), zeven builds bewaren (rechts). |');
    expect(GUIDE).toContain('- Builds bewaar je in de **Garage**: naar rechts, een plek kiezen, **Save current build**.');
  });
});

describe('what is said of the five kinds of weapon is so', () => {
  const chapter = MANUAL.find((entry) => entry.id === 'kinds')!;
  const dutch = REFERENCE_NL[chapter.text];
  const section = GUIDE.slice(GUIDE.indexOf('## Vijf soorten wapens die iets van je vragen'), GUIDE.indexOf('## De werkbank'));
  const weapons = SHOP_PARTS.filter((part): part is Weapon => part.kind === 'weapon');
  const ofKind = (kind: string): Weapon[] => weapons.filter((weapon) => weapon.trait === kind);
  /** What the guide calls each kind, and what it says of where a weapon is carried and what puts it on the shelf. */
  const NAMES: Record<string, string> = { redline: 'witheet', surge: 'piek', punish: 'straf', fork: 'vonk', spool: 'optoeren' };
  const AFTER: Record<string, string> = {
    'undertow-1': 'je eerste contract voor de Undertow', 'lumen-1': 'je eerste contract voor Lumen', 'hadron-1': 'je eerste contract voor Hadron',
    choice: 'het exclusieve contract', verdict: 'het einde van de audit',
  };
  const after = (condition: string): string => (condition.startsWith('arena:') ? `arenarang ${condition.slice(6)}` : AFTER[condition]);

  test('the manual: five kinds, the hundred a surge counts by, the two shots a spool begins with', () => {
    expect(chapter.title).toBe('FIVE KINDS');
    expect(REFERENCE_NL[chapter.title]).toBe('VIJF SOORTEN');
    expect(chapter.text).toMatch(/^Five kinds of weapon ask something of you\./);
    expect(WEAPON_KINDS).toEqual(['redline', 'surge', 'punish', 'fork', 'spool']);
    // Each by the name its line has in the shop, in the order the lines are written in.
    const named = [...chapter.text.matchAll(/\b(REDLINE|SURGE|PUNISH|FORK|SPOOL)\b/g)].map((match) => match[1].toLowerCase());
    expect(named).toEqual(WEAPON_KINDS);
    for (const kind of WEAPON_KINDS) expect(STRINGS.partInfo.traits[kind](1), kind).toMatch(new RegExp(`^${kind.toUpperCase()}:`));
    expect(chapter.text).toContain(`SURGE takes all the energy you have left and hits for every ${SURGE_UNIT} of it.`);
    expect(chapter.text).toContain(`SPOOL fires ${SPOOL_BASE} shots, and one more for every turn in a row.`);
    expect(chapter.text).toContain('REDLINE hits harder the hotter you run: fire it last.');
    expect(chapter.text).toContain('FORK: a hit leaps to the next machine.');
    // In Dutch by the names the Dutch lines have.
    const dutchNamed = [...dutch.matchAll(/\b(WITHEET|PIEK|STRAF|VONK|OPTOEREN)\b/g)].map((match) => match[1]);
    expect(dutchNamed).toEqual(['WITHEET', 'PIEK', 'STRAF', 'VONK', 'OPTOEREN']);
    WEAPON_KINDS.forEach((kind, at) => expect(STRINGS_NL.partInfo.traits[kind](1), kind).toMatch(new RegExp(`^${dutchNamed[at]}:`)));
    expect(dutch).toContain(`PIEK neemt al je energie en telt per ${SURGE_UNIT}.`);
    expect(dutch).toContain(`OPTOEREN vuurt ${SPOOL_BASE} schoten, en elke beurt op rij een meer.`);
  });

  test('the guide: what each kind does, by the figures of the rules', () => {
    expect(section.length).toBeGreaterThan(1500);
    expect(section).toContain('Tien wapens zijn van een soort die iets van jou terugvraagt');
    expect(weapons.filter((weapon) => (WEAPON_KINDS as string[]).includes(weapon.trait ?? ''))).toHaveLength(10);
    expect(section).toContain(`| **SURGE** | PIEK | Neemt alle energie die je nog hebt. De schade die erbij staat geldt voor elke ${SURGE_UNIT} energie die het neemt. |`);
    expect(section).toContain(`| **SPOOL** | OPTOEREN | Begint met ${SPOOL_BASE} schoten en krijgt er elke beurt op rij een bij. Sla je een beurt over, dan begint het weer bij ${SPOOL_BASE}. |`);
    // Twice as much: of both the weapons that punish.
    expect(section).toContain('| **PUNISH** | STRAF | Dubbele schade tegen een mech die wankelt. Zelf duwt het nauwelijks. |');
    expect(ofKind('punish').map((weapon) => weapon.traitPower)).toEqual([100, 100]);
    expect(section).toContain(`| **REDLINE** | WITHEET | Hoe heter je eigen mech is, hoe harder het raakt: een vast percentage erbij voor elke 10 hitte, tot de hittegrens van je mech (${HEAT_LIMIT}, in een Sirocco ${(CATALOG['core-sirocco'] as FramePart).heatLimit}). |`);
    expect(STRINGS.partInfo.traits.redline(8)).toBe('REDLINE: +8% per 10 heat');
    expect(section).toContain('| **FORK** | VONK | Een treffer slaat over op de volgende vijand in de rij, voor een deel van de schade. Wat overslaat mist nooit. |');
    for (const weapon of ofKind('fork')) expect(weapon.traitPower, weapon.id).toBeLessThan(100);
    // The words the battle writes, as it writes them.
    expect(section).toContain(`**${STRINGS.meters.energy} ${STRINGS.weaponMenu.all} 230**`);
    expect(section).toContain(`**${STRINGS.weaponMenu.shots(4)}**`);
    expect(section).toContain(`**${STRINGS.fx.kinds.redline(36)}**, **${STRINGS.fx.kinds.surge('2.3')}**, **${STRINGS.fx.kinds.punish}**`);
    expect(section).toContain(`staat **${STRINGS.preview.fork}** (Nederlands **${STRINGS_NL.preview.fork}**) boven de machine waar het naartoe springt`);
  });

  test('the guide: the ten weapons, each with its kind, where it is carried and what puts it on the shelf', () => {
    const rows = weapons.filter((weapon) => (WEAPON_KINDS as string[]).includes(weapon.trait ?? ''));
    for (const weapon of rows) {
      const where = weapon.melee ? 'hand (kling)' : weapon.mount === 'hand' ? 'hand' : 'schouder';
      expect(section, weapon.id).toContain(`| ${weapon.name} | ${NAMES[weapon.trait!]} | ${where} | ${after(SHOP_UNLOCKS[weapon.id])} |`);
    }
    // And no row for a weapon that is not one of them.
    expect(section.split('| hand').length + section.split('| schouder |').length - 2).toBe(rows.length);
  });

  test('the guide: none of them changes what class a build is, and a blade is a blade', () => {
    expect(section).toContain('een Headsman is een kling en maakt je een Duellist, zoals elke kling');
    const frame = { head: 'head-scout-mk1', core: 'core-hauler', arms: 'arms-rigger', legs: 'legs-strider', generator: 'gen-kd1' };
    expect(archetypeOf({ ...frame, rightHand: 'wpn-headsman' }, CATALOG)).toBe('duellist');
    // A gun of each of the other kinds leaves the stock frame the all-rounder it is.
    for (const id of ['wpn-slagcaster', 'wpn-flywheel', 'wpn-spike-driver', 'wpn-thresher', 'wpn-thunderhead', 'wpn-crucible', 'wpn-spillway']) {
      const slot = (CATALOG[id] as Weapon).mount === 'hand' ? 'rightHand' : 'shoulder';
      expect(archetypeOf({ ...frame, rightHand: 'wpn-rivet-rifle', [slot]: id }, CATALOG), id).toBe('allrounder');
    }
  });

  test('the README: ten weapons of five kinds, and what each kind is; and the medal for owning one of each', () => {
    expect(README).toContain('- **Arsenaal**: tien wapens van vijf soorten die iets van je terugvragen.');
    expect(README).toContain('een strafwapen doet dubbele schade tegen een wankelende machine');
    expect(README).toContain(`${MEDALS.length} medailles`);
    const medal = MEDALS.find((entry) => entry.id === 'arsenal')!;
    expect(medal).toMatchObject({ name: 'Full Rack', tier: 2 });
    const fresh = { inventory: {} } as never;
    expect(medal.progress(fresh)).toEqual({ have: 0, need: 5 });
    // One of each kind, whichever of the two it is; two of a kind are one kind; and something that is no part, or is owned no more, is nothing.
    const owns = (ids: string[], count = 1) => medal.progress({ inventory: Object.fromEntries(ids.map((id) => [id, count])) } as never).have;
    expect(owns(['wpn-slagcaster', 'wpn-sluice', 'wpn-spike-driver', 'wpn-forkbolt', 'wpn-flywheel'])).toBe(5);
    expect(owns(['wpn-crucible', 'wpn-spillway', 'wpn-headsman', 'wpn-thunderhead', 'wpn-thresher'])).toBe(5);
    expect(owns(['wpn-crucible', 'wpn-slagcaster', 'wpn-rivet-rifle', 'toString'])).toBe(1);
    expect(owns(['wpn-crucible', 'wpn-spillway'], 0)).toBe(0);
  });
});

describe('what is said of the yard\'s two frames and their duels is so', () => {
  const chapter = MANUAL.find((entry) => entry.id === 'works')!;
  const dutch = REFERENCE_NL[chapter.text];
  const section = GUIDE.slice(GUIDE.indexOf('## Vier duels na het einde'), GUIDE.indexOf('## Opslaan'));
  const sirocco = CATALOG['core-sirocco'] as FramePart;
  const solstice = CATALOG['core-solstice'] as FramePart;

  test('the figures everything below is held to: a limit of 130 for the usual 100, half a turn kept, a guard at six tenths, every other round', () => {
    expect([sirocco.heatLimit, HEAT_LIMIT, solstice.buffer, GUARD_DAMAGE, ENEMIES.vesper.abilities?.hold]).toEqual([130, 100, 50, 0.6, 2]);
    expect(WORKS_DUELS.map((id) => DUELS.find((mission) => mission.id === id)!.title)).toEqual(['Hot Work', 'The Longest Day']);
  });

  test('the manual: a chapter that names each core by the line its part has, with the limit and the share the rules give', () => {
    expect(chapter.title).toBe('WORKS FRAMES');
    expect(REFERENCE_NL[chapter.title]).toBe('FRAMES VAN DE WERF');
    // It stands after the chapter on the five kinds, which it speaks of.
    expect(MANUAL[MANUAL.findIndex((entry) => entry.id === 'kinds') + 1].id).toBe('works');
    // Neither frame is given away: each part is on the shop's shelves, at a price, once its duel is won.
    expect(chapter.text).toMatch(/^Beat the coast yard's works pilots to buy their frames\. /);
    expect(dutch).toMatch(/^Versla de piloten van de kustwerf om hun frames te kopen\. /);
    for (const [name, duel] of [['sirocco', 'duel-3'], ['solstice', 'duel-4']]) {
      for (const slot of ['head', 'core', 'arms', 'legs']) {
        expect(SHOP_UNLOCKS[`${slot}-${name}`], `${slot}-${name}`).toBe(`won:${duel}`);
        expect(CATALOG[`${slot}-${name}`].price, `${slot}-${name}`).toBeGreaterThan(0);
      }
    }
    expect(chapter.text).toContain(`A SIROCCO core RUNS HOT: it overheats past ${sirocco.heatLimit}, not ${HEAT_LIMIT}`);
    expect(STRINGS.partInfo.heatLimit(130)).toMatch(/^RUNS HOT: /);
    expect(chapter.text).toContain('A SOLSTICE core has a BUFFER: energy you do not spend is kept for your next turn, up to half a turn\'s worth.');
    expect(STRINGS.partInfo.buffer).toMatch(/^BUFFER: /);
    // The two kinds of weapon it names, by the names their lines have.
    for (const kind of ['redline', 'surge'] as const) {
      expect(chapter.text).toContain(kind.toUpperCase());
      expect(STRINGS.partInfo.traits[kind](1)).toMatch(new RegExp(`^${kind.toUpperCase()}:`));
    }
    expect(dutch).toContain(`Een SIROCCO-kern is HEET: oververhit pas boven ${sirocco.heatLimit}, niet ${HEAT_LIMIT}`);
    expect(STRINGS_NL.partInfo.heatLimit(130)).toMatch(/^HEET: /);
    expect(dutch).toContain('Een SOLSTICE-kern heeft een BUFFER');
    expect(dutch).toContain('tot een halve beurt');
    expect(STRINGS_NL.partInfo.buffer).toMatch(/^BUFFER: /);
    const lines = STRINGS_NL.partInfo.traits as Record<string, (power: number) => string>;
    expect(lines.redline(1)).toMatch(/^WITHEET:/);
    expect(lines.surge(1)).toMatch(/^PIEK:/);
    expect(dutch).toContain('WITHEET klimt hoger');
    expect(dutch).toContain('Een PIEK laat niets over.');
  });

  test('the guide: four duels by their titles in the order they are fought, and what each of the last two machines does', () => {
    expect(section.length).toBeGreaterThan(3000);
    const titles = DUELS.map((mission) => section.indexOf(`**${mission.title}**`));
    expect(DUELS.map((mission) => mission.title)).toEqual(['By Appointment', 'First Sword', 'Hot Work', 'The Longest Day']);
    expect(titles.every((at) => at >= 0)).toBe(true);
    expect([...titles].sort((a, b) => a - b)).toEqual(titles);
    expect(section).toContain(`hij oververhit pas boven ${sirocco.heatLimit} hitte, waar elke andere mech dat boven ${HEAT_LIMIT} doet`);
    // A machine glows from three quarters of the way to its own limit (the screen's own test holds that): the guide says what the glow means.
    expect(section).toContain('Gloeit hij van binnenuit, dan zit hij dicht bij zijn grens en is er weinig voor nodig.');
    expect(section).toContain('bewaart hij voor zijn volgende beurt, tot een halve beurt');
    expect(section).toContain('Vesper wacht om de andere ronde (dekking, geen schot) en vuurt de ronde erna één wapen af, met anderhalve beurt energie erachter');
    // What is written over Vesper's machine once it has held: half of what a turn gives it, which is the figure the guide gives.
    const vesper = createBattle(STARTERS[0].build, [ENEMIES.vesper], CATALOG, 1).units[1];
    expect(STRINGS.fx.kept(bufferRoom(vesper, CATALOG))).toBe('+180 EN');
    expect(section).toContain(`Kijk wat er boven hem staat. Knippert daar een getal, zoals **${STRINGS.fx.kept(bufferRoom(vesper, CATALOG))}**, dan heeft hij zoveel energie bewaard en vuurt hij in zijn volgende beurt: kies dan eerst **${STRINGS.actions.guard}**.`);
    expect(section).toContain('Een opgevangen treffer doet nog zes tiende van de schade.');
    expect(section).toContain('Staat er geen getal, dan staat hij open: sla toe.');
    // Its next move is said beside its name, once it is aimed at: in the words the screen writes there.
    expect(section).toContain(`Mik je op hem, dan staat naast zijn naam wat hij gaat doen: **${STRINGS.intent.aim('').trim()}** met het onderdeel waarop hij mikt, of **${STRINGS.intent.hold}** (Nederlands **${STRINGS_NL.intent.aim('').trim()}** en **${STRINGS_NL.intent.hold}**)`);
    expect(section).toContain('Auto Turn zoekt die dekking uit zichzelf');
  });

  test('the guide: what a pilot who flies one sees, in the words the screen writes', () => {
    expect(section).toContain(`**${STRINGS.partInfo.heatLimit(130)}** (Nederlands **${STRINGS_NL.partInfo.heatLimit(130)}**)`);
    expect(section).toContain(`Je hittebalk loopt dan tot ${sirocco.heatLimit} in plaats van ${HEAT_LIMIT}`);
    expect(section).toContain('bijvoorbeeld **84/130**');
    expect(section).toContain(`**${STRINGS.partInfo.buffer}** (Nederlands **${STRINGS_NL.partInfo.buffer}**)`);
    expect(section).toContain('tot de helft van wat een beurt je geeft');
    expect(section).toContain(`bijvoorbeeld **${STRINGS.fx.kept(180)}**`);
    expect(STRINGS.fx.kept(180)).toBe('+180 EN');
    expect(section).toContain('Een piekwapen (**SURGE**) neemt altijd alle energie, dus daarmee blijft er niets over om te bewaren');
    const medal = MEDALS.find((entry) => entry.id === 'works')!;
    expect(section).toContain(`krijgt de medaille **${medal.name}**`);
  });

  test('the README: a section on the two, four duels, and the counts that grew', () => {
    expect(README).toContain('- **De werf**: twee mechs voor het eind van het spel, elk te koop zodra je in een duel de fabriekspiloot van de werf aan de kust verslaat die hem vliegt.');
    expect(README).toContain(`De Sirocco loopt heet: zijn hittegrens is ${sirocco.heatLimit} in plaats van ${HEAT_LIMIT}`);
    expect(README).toContain('De Solstice bewaart de energie die je niet gebruikt voor je volgende beurt, tot een halve beurt.');
    expect(README).toContain('de ander wacht een ronde en vuurt dan met anderhalve beurt energie. Wat hij heeft opgespaard, staat boven hem op het veld.');
    expect(README).toContain(`Na het verhaal: ${word(DUELS.length)} duels, elk om een mech die je daarna zelf mag kopen.`);
  });
});

describe('what is said of the long game is so', () => {
  test('a new cycle: what the question names, what B skips, how mail is marked, and the star on the list', () => {
    const story = GUIDE.slice(GUIDE.indexOf('## Het verhaal'), GUIDE.indexOf('## Wat je vindt'));
    // What the question says stays, and what it says starts over.
    const asked = STRINGS.hub.cycleQuestion(1).join(' ');
    expect(asked).toContain('You keep credits, parts, level, perks and arena rank.');
    expect(asked).toContain('Side work and its duels, and the Archive, start over too.');
    expect(story).toContain('je credits, onderdelen, level, perks en arenarang blijven. Bijklussen, met de vier duels die daarbij horen, en het archief beginnen opnieuw');
    // The duels that start over are the four that are side work; what was won in the arena is not among what starts over.
    expect(DUELS.map((mission) => mission.phase)).toEqual(['side', 'side', 'side', 'side']);
    expect(story).toContain('Wat je in de arena hebt bereikt, blijft allemaal: je rang, de bekers, de kronen en de stoel.');
    // A replay from the Archive is for a better rank, on the list's line as in the guide.
    expect(STRINGS.hub.kinds.replay).toBe('REPLAY: pays less, for a better rank');
    expect(STRINGS_NL.hub.kinds.replay).toBe('OPNIEUW: minder loon, voor betere rang');
    expect(GUIDE).toContain('In het archief kun je oude contracten opnieuw spelen voor een betere rang en een deel van het loon.');
    // Skipping: only what was told before, never an ending, and a question is still asked.
    expect(story).toContain(`rechtsboven staat dan **${STRINGS.scene.skip}**`);
    const seen = { told: { scenes: ['act-1', 'talk-kite', 'ending-x'], read: [] } };
    expect([skippable(seen, { id: 'act-1' }), skippable(seen, { id: 'ending-x', ending: true }), skippable({}, { id: 'act-1' })]).toEqual([true, false, false]);
    expect(story).toContain('In je eerste cyclus doet **B** op een verhaalpagina niets.');
    // Mail read before is not new; the list has what came last on top.
    expect(isUnread({ read: [], told: { scenes: [], read: ['welcome'] } }, 'welcome')).toBe(false);
    expect(isUnread({ read: [] }, 'welcome')).toBe(true);
    expect(story).toContain('Een brief die je al eens las, is niet meer als nieuw gemarkeerd. De nieuwste brief staat bovenaan.');
    // The star.
    expect(story).toContain(`staat in de lijst een sterretje (\`${UNFLOWN_MARK}\`)`);
    expect(STRINGS.hub.kinds.unflown).toContain(UNFLOWN_MARK);
  });

  test('the class page that buys and fits, the build that is short of a part, and the shop that says so', () => {
    const classes = GUIDE.slice(GUIDE.indexOf('## Zeven klassen'), GUIDE.indexOf('### Strepen'));
    const C = STRINGS.classes;
    expect(classes).toContain(`**${C.follow(26100)}** (of **${C.follow(0)}** als je alles al hebt)`);
    expect(classes).toContain(`antwoord **${C.yes}**`);
    expect(classes).toContain(`De vraag staat eerst op **${C.no}**`);
    expect(classes).toContain(`Daarna staat er **${C.flyingKept(3)}**.`);
    expect(C.toBuy(100).startsWith('Still to buy')).toBe(true);
    expect(classes).toContain(`Staat er **Still to buy**, dan heb je te weinig credits; staat er **${C.unsold}**`);
    expect(classes).toContain('wit is wat je al hebt, rood wat je nog moet kopen, grijs wat nog nergens te koop is');
    const briefing = GUIDE.slice(GUIDE.indexOf('### Je build kiezen bij de briefing'), GUIDE.indexOf('### Je winkans'));
    expect(briefing).toContain(`**${STRINGS.briefing.buildShort(2, CATALOG['wpn-arc-blade'].name)}**`);
    expect(briefing).toContain(`**${STRINGS.briefing.buildGrounded(2)}**`);
    expect(briefing).toContain(`**${STRINGS.shop.neededBy(2)}**`);
    expect(briefing).toContain(`**${STRINGS.shop.missedBy(2)}**`);
    expect(briefing).toContain(`Sta je in **${STRINGS.shop.sell}** op een onderdeel`);
    // The frames of the yard are announced, and bench work shows on the shelf.
    expect(GUIDE).toContain(`het spel meldt het met **${STRINGS.shop.shelfToast}**`);
    expect(GUIDE).toContain(`in de lijst en op het blad van het onderdeel (**${CATALOG['head-wraith'].name} +2**)`);
  });
});

describe('what is said of a rematch is so', () => {
  const section = GUIDE.slice(GUIDE.indexOf('## Arena'), GUIDE.indexOf('### De meesters: een kroon per klasse'));
  const chapter = MANUAL.find((entry) => entry.id === 'rematches')!;

  test('the guide and the manual: a quarter, then half of the one before, and no contract', () => {
    // A quarter the first time, half of that the next, and half of that after.
    expect([0, 1, 2].map((won) => rematchPurse({ rematches: { 'arena-9': won } }, 'arena-9', 8000))).toEqual([2000, 1000, 500]);
    expect(section).toContain('De eerste revanche betaalt een kwart van de pot, elke volgende de helft van de vorige, tot er niets meer te halen valt.');
    expect(chapter.text).toContain('The first rematch pays a quarter of the purse, each one after half of the one before.');
    // No contract: no count, no turn of the board, no stripe; and a first win in the arena is one.
    expect(section).toContain('**Een revanche is geen contract.** Hij komt niet op je teller van gewonnen contracten, het open bord verandert er niet door, en je verdient er geen streep mee.');
    expect(chapter.text).toContain('It is no contract: it earns no stripe, and the open board does not turn for it.');
    expect(earnsStripes({ id: 'arena-9', rematch: true })).toBe(false);
    expect(earnsStripes({ id: 'arena-9' })).toBe(true);
    expect(section).toContain('Een gevecht in de arena dat je **voor het eerst** wint, telt wel als gewonnen contract');
    expect(chapter.text).toContain('A first win there is booked as a contract won, and turns the board.');
    // The words the screen heads it with.
    expect(section).toContain('(**REMATCH**, Nederlands **REVANCHE**) en op de afrekening staat **REMATCH WON**.');
    expect(STRINGS.arena.rematchTag.startsWith('REMATCH: ')).toBe(true);
    expect(STRINGS_NL.arena.rematchTag.startsWith('REVANCHE: ')).toBe(true);
    expect(STRINGS.settlement.rematchWon).toBe('REMATCH WON');
    // What it says a rematch can be of, the arena has.
    expect(section).toContain('een rang, het spiegelgevecht, een beker, een meester');
    expect(chapter.text).toContain('a rank, the mirror, a cup, a master');
    // The masters' and the seat's chapters send the reader here and name no share of their own.
    expect(GUIDE).toContain('dan krijg je de pot: 9000 de eerste keer; daarna is het een revanche.');
    expect(GUIDE).not.toContain('daarna een kwart');
  });
});

describe('what is said of accounts is so', () => {
  const section = GUIDE.slice(GUIDE.indexOf('### Vervallen rekeningen: wie voor je terugkomt'), GUIDE.indexOf('### Het proefveld'));
  const chapter = MANUAL.find((entry) => entry.id === 'accounts')!;
  afterEach(() => setLanguage('en'));

  test('the figures everything below is held to: from the third tier, three meetings, after three contracts and then two and two, half, and a quarter more each time', () => {
    expect([GRUDGE_TIER, WINS_PER_TIER, GRUDGE_MEETINGS, HARDENED]).toEqual([3, 5, 3, 0.5]);
    expect([...GRUDGE_WAIT]).toEqual([3, 2, 2]);
    expect(GRUDGE_NUMBERS.pay).toEqual([1, 1.25, 1.5]);
    expect(GRUDGE_NUMBERS.plating[0]).toBe(0);
    expect(GRUDGE_NUMBERS.plating[1]).toBeGreaterThan(0);
    expect(GRUDGE_NUMBERS.plating[2]).toBeGreaterThan(GRUDGE_NUMBERS.plating[1]);
  });

  test('the guide: when one begins, what its notice is called in both languages, and what the contract asks', () => {
    expect(section.length).toBeGreaterThan(1500);
    expect(section).toContain(`Vanaf ${word(GRUDGE_TIER * WINS_PER_TIER)} gewonnen contracten kan een piloot die je bent tegengekomen **voor je terugkomen**`);
    expect(section).toContain('je sloopte de mech van die piloot, die sloeg voor je op de vlucht, of stond nog overeind toen jij het veld verliet');
    expect(section).toContain(`${capital(word(GRUDGE_WAIT[0]))} gewonnen contracten later staat er tussen de open contracten een bericht met een roepnaam`);
    // Whatever is counted as a contract won is one waited through: a fight in the arena won for the first time too, and no rematch.
    expect(section).toContain('Alles wat op je teller van gewonnen contracten komt telt mee, ook een gevecht in de arena dat je voor het eerst wint (een revanche niet).');
    expect(GRUDGE_NAMES).toContain('Brakk');
    const english = BOARD_TEXT.grudge.title('Brakk');
    setLanguage('nl');
    const dutch = BOARD_TEXT.grudge.title('Brakk');
    setLanguage('en');
    expect(section).toContain(`**${english}** (Nederlands **${dutch}**)`);
    expect(section).toContain(`(**${STRINGS.objectives.leader('Brakk')}**)`);
    expect(section).toContain('het blijft staan tot je het wint');
    expect(section).toContain('Verlies je of loop je weg, dan verandert er niets: het bericht blijft staan.');
  });

  test('the guide: what hardened is, in the words the screen writes', () => {
    expect(section).toContain('**De eerste keer** kent de piloot je nog niet: het is de machine zoals die is.');
    expect(section).toContain('**Vanaf de tweede keer** is de machine **gehard** tegen het ene wapen dat er de vorige keer het meeste pantser af haalde. Dat wapen doet bij die machine nog maar **de helft**');
    expect(section).toContain('bij de machines ernaast doet het wat het altijd deed');
    expect(section).toContain(`Boven de machine staat **${STRINGS.tags.hardened}** (Nederlands **${STRINGS_NL.tags.hardened}**)`);
    expect(section).toContain(`dan staat er **${STRINGS.tags.half}** (Nederlands **${STRINGS_NL.tags.half}**) naast de naam en zie je bij **${STRINGS.preview.damage}** het gehalveerde getal`);
    expect(section).toContain('blader bij de briefing op de rij **Build** naar een andere bewaarde build en kijk wat **ODDS** dan zegt');
  });

  test('the guide: the hardening wears, by what the hit did, and is said to be gone in the words of the screen', () => {
    expect(section).toContain(`**De harding slijt.** Naast de naam staat een getal, bijvoorbeeld **${STRINGS.tags.hardenedLeft(160)}** (Nederlands **${STRINGS_NL.tags.hardenedLeft(160)}**)`);
    // A point of the hardening for a point of damage: what a half keeps off is as much as it lets through.
    expect(HARDENED).toBe(0.5);
    expect(section).toContain('Elke treffer van dat wapen haalt eraf wat hij aan schade deed.');
    expect(section).toContain(`dan is de harding weg (**${STRINGS.fx.hardeningGone}**, Nederlands **${STRINGS_NL.fx.hardeningGone}**) en doet het wapen weer alles`);
    expect(GRUDGE_NUMBERS.hardening).toBeGreaterThan(0);
    expect(section).toContain('Heb je maar één wapen, dan is het je hele vuurkracht die halveert tot de harding weg is');
    // (That it takes longer and nets less a round with the weapon the machine knows is held by tests/core/balance7.test.ts.)
    expect(section).toContain('Met hetzelfde wapen kan het ook, maar het duurt langer en levert per ronde minder op.');
  });

  test('the guide: three meetings in the same machine, what each waits and pays, how one closes, and the medals', () => {
    expect(section).toContain(`De piloot komt **${word(GRUDGE_MEETINGS)} keer** terug, steeds in dezelfde mech, de tweede en derde keer iets dikker gepantserd`);
    expect(section).toContain(`Na de eerste keer duurt het ${word(GRUDGE_WAIT[1])} gewonnen contracten, na de tweede weer ${word(GRUDGE_WAIT[2])}.`);
    // In the guide, as in the game, their pilot is nobody's he or she.
    expect(section).not.toMatch(/\b(zijn mech|zijn roepnaam|zijn naam|hij komt|wacht hij|hij sloeg|hij versloeg|bij hem|boven hem|naast hem)\b/i);
    expect(section).toContain('De tweede ontmoeting betaalt een kwart meer dan de eerste, de derde de helft meer.');
    expect(section).toContain(`(**${STRINGS.settlement.accountClosed}**, Nederlands **${STRINGS_NL.settlement.accountClosed}**)`);
    expect(section).toContain('Er loopt er altijd maar één tegelijk.');
    expect(section).toContain(`staat op de pagina **${capital(STRINGS.pilot.pages.record.toLowerCase())}** van je piloot`);
    const medals = MEDALS.filter((entry) => entry.id.startsWith('account-'));
    expect(medals.map((entry) => [entry.id, entry.tier])).toEqual([['account-1', 1], ['account-closed', 2], ['account-3', 3]]);
    expect(section).toContain(`**${capital(word(medals.length))} medailles:** één voor de eerste gewonnen ontmoeting, één voor een gesloten rekening, één voor ${word(medals[2].progress({} as never).need)}.`);
    // What each asks: a meeting won, an account closed, three closed.
    const kept = (met: number, accounts: string[]) => ({ accounts, grudge: { name: 'Brakk', kind: 'stalker', origin: 'ran', met, waited: 0 } }) as never;
    expect(medals.map((entry) => entry.progress(kept(0, [])))).toEqual([{ have: 0, need: 1 }, { have: 0, need: 1 }, { have: 0, need: 3 }]);
    expect(medals.map((entry) => entry.progress(kept(1, [])).have)).toEqual([1, 0, 0]);
    expect(medals.map((entry) => entry.progress(kept(2, ['Tally'])).have)).toEqual([5, 1, 1]);
    expect(medals.map((entry) => entry.progress({ accounts: ['Tally', 'Docket', 'Lapse'] } as never).have)).toEqual([9, 3, 3]);
    expect(medals.map((entry) => entry.progress({} as never).have)).toEqual([0, 0, 0]);
  });

  test('the guide: where an account is announced, where it can be looked up, and how a meeting opens, in the words of the screen', () => {
    expect(section).toContain(`**${STRINGS.accounts.opened}** (Nederlands **${STRINGS_NL.accounts.opened}**) met de roepnaam`);
    expect(section).toContain(`bovenaan de pagina **${STRINGS.database.pages.people}** (Nederlands **${STRINGS_NL.database.pages.people}**)`);
    expect(section).toContain('De gesloten rekeningen staan eronder. Voor een rekening begint, staat er niemand.');
    expect(section).toContain(`**${STRINGS.battleIntro.overdue}** (Nederlands **${STRINGS_NL.battleIntro.overdue}**), de roepnaam en de machine van dichtbij`);
    // What the guide says the page says is what its lines are about.
    expect(Object.keys(LEDGER_LINES).sort()).toEqual(['began', 'closed', 'due', 'knows', 'met']);
    expect(GRUDGE_NAMES).toHaveLength(16);
    expect(Object.keys(GRUDGE_FACES)).toHaveLength(16);
    expect(README).toContain('Elk van de zestien piloten heeft een eigen gezicht en een pagina in de Database');
    // Both name the room as the hub's list names it, in either language.
    expect([STRINGS.hub.database, STRINGS_NL.hub.database]).toEqual(['Database', 'Database']);
    expect(section).toContain('staat in de Database**');
    expect(`${section} ${README}`).not.toMatch(/databank/i);
    // What the guide says a row says is what the row says.
    expect(section.replace(/\s+/g, ' ')).toContain(`achter een open rekening **${STRINGS.database.rowOpen}** en achter een gesloten **${STRINGS.database.rowClosed}** (Nederlands **${STRINGS_NL.database.rowClosed}**)`);
    expect(STRINGS_NL.database.rowOpen).toBe(STRINGS.database.rowOpen);
    // And what it says the page counts is what the page counts: the meetings won.
    expect(section.replace(/\s+/g, ' ')).toContain('hoeveel van de drie ontmoetingen je gewonnen hebt');
    for (const line of LEDGER_LINES.met) expect(line).toMatch(/^Meetings won: /);
  });

  test('the manual: a chapter after the one on jobs, in the words the notice and the screen use', () => {
    expect(MANUAL[MANUAL.findIndex((entry) => entry.id === 'jobs') + 1].id).toBe('accounts');
    expect(chapter.title).toBe('OVERDUE ACCOUNTS');
    expect(REFERENCE_NL[chapter.title]).toBe('VERVALLEN REKENING');
    expect(chapter.text).toContain('A pilot you wrecked, drove off or lost to may come back for you');
    expect(BOARD_TEXT.grudge.title('Brakk')).toBe('Overdue: Brakk');
    expect(chapter.text).toContain('OVERDUE and their callsign');
    expect(chapter.text).toContain(`They come ${['no', 'one', 'two', 'three'][GRUDGE_MEETINGS]} times. From the second, their machine is ${STRINGS.tags.hardened} against the weapon that hurt it most last time: that does ${STRINGS.tags.half} until the number beside ${STRINGS.tags.hardened} is shot away.`);
    expect(chapter.text).toContain('Bring another: it is only a machine.');
    const dutch = REFERENCE_NL[chapter.text];
    expect(dutch).toContain('VERVALLEN en een roepnaam');
    expect(dutch).toContain(`Dat gebeurt ${word(GRUDGE_MEETINGS)} keer. Vanaf de tweede is de machine ${STRINGS_NL.tags.hardened} tegen het wapen dat hem de vorige keer het hardst raakte: dat doet de ${STRINGS_NL.tags.half} tot het getal naast ${STRINGS_NL.tags.hardened} is weggeschoten.`);
    expect(dutch).not.toMatch(/\b(hun|hij|zij)\b/i);
  });

  test('the README: a section on accounts, and the medals counted', () => {
    expect(README).toContain('- **Rekeningen**: een piloot die je sloopte, verjoeg of van wie je verloor komt voor je terug, op een eigen bericht naast het bord, met een roepnaam. De eerste keer kent die piloot je nog niet.');
    expect(README).toContain('Daarna is de mech gehard tegen het wapen dat hem de vorige keer het hardst raakte: dat doet de helft tot de harding is weggeschoten');
    // (Won: a meeting lost or walked away from leaves the account as it was.)
    expect(README).toContain(`Na ${word(GRUDGE_MEETINGS)} gewonnen ontmoetingen is de rekening gesloten en kan er een met een ander beginnen.`);
    expect(README).toContain(`${MEDALS.length} medailles`);
    expect(MEDALS).toHaveLength(83);
  });
});

describe('what is said of terms and of the licence is so', () => {
  const chapter = (id: string) => MANUAL.find((entry) => entry.id === id)!;
  const at = (id: string): number => MANUAL.findIndex((entry) => entry.id === id);
  const dutch = (id: string): { title: string; text: string } => ({ title: REFERENCE_NL[chapter(id).title], text: REFERENCE_NL[chapter(id).text] });
  const B = STRINGS.briefing;
  const N = STRINGS_NL.briefing;
  /** A price as the guide writes it: thousands apart. */
  const thousands = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  const terms = GUIDE.slice(GUIDE.indexOf('### Verhoogde inzet: meer tegenstand voor meer loon'), GUIDE.indexOf('### Het proefveld'));
  const odds = GUIDE.slice(GUIDE.indexOf('### Je winkans'), GUIDE.indexOf('### Een contract dat een klasse zoekt'));
  const bench = GUIDE.slice(GUIDE.indexOf('## De werkbank'), GUIDE.indexOf('## De spuiterij'));

  test('the figures everything below is held to', () => {
    expect([...STAKES]).toEqual([1, 1.5, 2, 3]);
    expect([1, 2, 3].map((level) => bondFor(1000, level))).toEqual([500, 1000, 2000]);
    expect([ODDS_GOOD * 20, NEAR_SCALE]).toEqual([15, 0.9]);
    expect([nearnessOf(3, 2), nearnessOf(3, 1), nearnessOf(4, 1)]).toEqual(['narrow', 'clear', 'outmatched']);
    expect([...LICENCE_PRICES]).toEqual([50_000, 100_000, 150_000]);
    expect([tuneCap(0), TUNE_MAX]).toEqual([2, 5]);
  });

  test('the manual: raised terms, after the chapters of the open board; the four by the screen\'s names and what each multiplies', () => {
    expect(at('terms')).toBe(at('accounts') + 1);
    const { title, text } = chapter('terms');
    expect(title).toBe('RAISED TERMS');
    expect(text.length).toBeLessThanOrEqual(330);
    expect(text).toContain(`the row ${B.terms} under ${B.accept}`);
    const [, hazard, severe, ruinous] = STRINGS.stakes.names;
    expect(text).toContain(`${hazard}: opposition x${STAKES[1]}, armour and damage. ${severe}: x${STAKES[2]}. ${ruinous}: x${STAKES[3]}.`);
    // The fee grows by the factor, and what it grows by is the bond.
    expect(text).toContain('The pay grows as much, and what it adds is your bond');
    expect(text).toContain('lost if you lose, leave, or close the game in the air');
    expect(text).toContain('Freight you guard grows as sturdy.');
    expect(text).toMatch(/Accept waits for the odds\.$/);
    // Which contracts: the three kinds the open board has.
    expect(text).toMatch(/^An open contract, job or swarm can be flown on raised terms/);
    const nl = dutch('terms');
    expect(nl.title).toBe('VERHOOGDE INZET');
    expect(nl.text.length).toBeLessThanOrEqual(330);
    expect(nl.text).toContain(`de rij ${N.terms} onder ${N.accept}`);
    const [, riskant, zwaar, ruineus] = STRINGS_NL.stakes.names;
    expect(nl.text).toContain(`${riskant}: tegenstand x1,5, pantser en schade. ${zwaar}: x2. ${ruineus}: x3.`);
    expect(nl.text).toContain('wat erbij komt is je borg: weg als je verliest, vertrekt of het spel sluit');
    expect(nl.text).toContain('Vracht die je bewaakt wordt even taai.');
  });

  test('the manual: how a flight was lost, after the chapter on odds, in the words of the briefing', () => {
    expect(at('near')).toBe(at('odds') + 1);
    const { title, text } = chapter('near');
    expect(title).toBe('HOW IT WAS LOST');
    expect(text.length).toBeLessThanOrEqual(330);
    // Where it is said: on the page of the row that turns the build and of the one that turns the terms.
    expect(text).toContain(`Where the odds are under ${ODDS_GOOD * 20} in 20, the rows ${B.build} and ${B.terms} say how the lost flights went.`);
    // A tenth less: which is two steps of the bench, a twentieth each.
    expect(text).toContain('Each is flown again against a tenth less opposition, about two steps at the bench.');
    expect(1 - NEAR_SCALE).toBeCloseTo(2 * TUNE_STEP, 10);
    const said = (line: string): string => line.replace(' on Auto Turn', '');
    const capital = (line: string): string => line[0].toUpperCase() + line.slice(1);
    expect(text).toContain(`${capital(said(B.oddsNear.narrow))}: two in three are then won. ${capital(said(B.oddsNear.clear))}: one in three. ${capital(said(B.oddsNear.outmatched))}: fewer.`);
    const nl = dutch('near');
    expect(nl.title).toBe('HOE HET VERLOREN GING');
    expect(nl.text.length).toBeLessThanOrEqual(330);
    const gezegd = (line: string): string => line.replace(' op Auto-beurt', '');
    expect(nl.text).toContain(`${capital(gezegd(N.oddsNear.narrow))}: twee op de drie lukken dan. ${capital(gezegd(N.oddsNear.clear))}: een op de drie. ${capital(gezegd(N.oddsNear.outmatched))}: minder.`);
    expect(nl.text).toContain(`Is de kans onder ${ODDS_GOOD * 20} op 20, dan zeggen de rijen ${N.build} en ${N.terms} hoe de verloren vluchten gingen.`);
    expect(nl.text).toContain("Elke vlucht gaat opnieuw, tegen een tiende minder: zo'n twee stappen op de werkbank.");
  });

  test('the manual: the bench\'s licences, after the chapter on the bench, with the three prices', () => {
    expect(at('bench-licence')).toBe(at('bench') + 1);
    const { title, text } = chapter('bench-licence');
    expect(title).toBe('BENCH LICENCES');
    expect(text.length).toBeLessThanOrEqual(330);
    expect(text).toContain(`${LICENCE_PRICES[0]} c for the third, ${LICENCE_PRICES[1]} for the fourth, ${LICENCE_PRICES[2]} for the fifth`);
    expect(text).toContain('every part may then go that step, at the step\'s own price');
    expect(text).toContain('It is kept for good, and a new cycle still adds its own step on top.');
    const nl = dutch('bench-licence');
    expect(nl.title).toBe('WERKBANKLICENTIES');
    expect(nl.text.length).toBeLessThanOrEqual(330);
    expect(nl.text).toContain(`${LICENCE_PRICES[0]} c voor de derde, ${LICENCE_PRICES[1]} voor de vierde, ${LICENCE_PRICES[2]} voor de vijfde`);
    expect(nl.text).toContain('Een licentie blijft voorgoed, en een nieuwe cyclus telt er zijn eigen stap bij.');
    // The bench's own chapter still says how far it goes by itself.
    expect(chapter('bench').text).toContain('The bench goes two steps, and one further each time the story starts over, to five.');
  });

  test('the guide: the row, the four terms in a table, and what the bond is', () => {
    expect(terms).toContain(`staat in de briefing onder **${B.accept}** de rij **${B.terms}** (Nederlands **${N.terms}**)`);
    const rows = [['zoals aangeboden', 'zoals aangeboden', 'geen'], ['x1,5', 'x1,5', 'de helft van het loon'], ['x2', 'x2', 'het loon'], ['x3', 'x3', 'twee keer het loon']];
    STRINGS.stakes.names.forEach((name, level) => {
      expect(terms, name).toContain(`| **${name}** (${STRINGS_NL.stakes.names[level]}) | ${rows[level].join(' | ')} |`);
    });
    expect(terms).toContain('**Tegenstand** is pantser én schade van elke vijand. Vracht die je moet beschermen wordt evenveel taaier');
    expect(terms).toContain('**De borg** is precies wat je erbij kunt winnen. Je betaalt hem niet vooraf');
    expect(terms).toContain(`Op de afrekening staat dat als **${STRINGS.settlement.hazard('Severe')}** (gewonnen) of **${STRINGS.settlement.bond('Severe')}** (verloren).`);
    expect(terms).toContain(`**Je moet de borg kunnen betalen.** Heb je te weinig credits, dan zie je wel wat de inzet vraagt, maar waar **${B.accept}** stond, staat nu grijs **${B.noBond}** (Nederlands **${N.noBond}**).`);
  });

  test('the guide: a game closed in the air, the wait for the odds, what stays as it was, and what is kept', () => {
    expect(terms).toContain(`**Sluit je het spel midden in zo'n contract, dan ben je de borg kwijt.** Bij het openen staat er **${STRINGS.stakes.forfeit}** (Nederlands **${STRINGS_NL.stakes.forfeit}**), en in je logboek telt het als weggelopen.`);
    expect(terms).toContain(`Bij verhoogde inzet wacht **${B.accept}** tot de kans geteld is (er staat even **${B.counting}**, Nederlands **${N.counting}**), zodat je je kans ziet voor je inzet.`);
    // The wait is not for ever: as long as the screen itself waits.
    expect(TERMS_WAIT_MS).toBe(8000);
    expect(terms).toContain(`Duurt het tellen langer dan ${word(TERMS_WAIT_MS / 1000)} seconden, dan mag je toch aannemen.`);
    // The difficulty counts on raised terms as it does everywhere: a fifth off, a fifth on, for the same pay.
    expect(terms).toContain(`op **${STRINGS.options.difficulties.story}** is ook een contract met verhoogde inzet een vijfde lichter en op **${STRINGS.options.difficulties.veteran}** een vijfde zwaarder, voor hetzelfde loon`);
    expect(terms).toContain('het is een gewoon gewonnen contract, het bord schuift door, en de bonus voor een gevraagde klasse krijg je er gewoon bij');
    expect(terms).toContain('Alleen het open bord heeft inzet. Verhaalcontracten, bijklussen, de patrouille, vervallen rekeningen, de arena, de Gauntlet, de training en een geleende mech hebben er geen.');
    const medals = MEDALS.filter((entry) => entry.id.startsWith('stake-'));
    expect(medals.map((entry) => [entry.id, entry.tier])).toEqual([['stake-1', 1], ['stake-ruinous', 2], ['stake-25', 3]]);
    expect(terms).toContain(`**${capital(word(medals.length))} medailles:** één voor de eerste, één voor een contract op **${STRINGS.stakes.names[3]}**, één voor vijfentwintig.`);
    expect(medals[2].progress({} as never).need).toBe(25);
    expect(terms).toContain('Hoeveel contracten je met verhoogde inzet won, staat op de pagina **Record** van je piloot.');
  });

  test('the guide: how near a lost flight was, in the words of the screen in both languages', () => {
    const en = (line: string): string => line.replace(' on Auto Turn', '');
    const nl = (line: string): string => line.replace(' op Auto-beurt', '');
    expect(odds).toContain(`Is de kans niet goed (minder dan ${ODDS_GOOD * 20} van de 20), dan zegt de regel met **${B.odds(1, 20).split(' ')[0]}** op de rij **${B.build}** en op de rij **${B.terms}** ook **hoe** de verloren vluchten verloren gingen.`);
    expect(odds).toContain('Het spel vliegt elke verloren vlucht nog eens tegen een tiende minder tegenstand');
    expect(odds).toContain(`**${en(B.oddsNear.narrow)}** (Nederlands **${nl(N.oddsNear.narrow)}**) als dat er twee op de drie of meer zijn, **${en(B.oddsNear.clear)}** (**${nl(N.oddsNear.clear)}**) bij een op de drie of meer, en **${en(B.oddsNear.outmatched)}** (**${nl(N.oddsNear.outmatched)}**) bij minder.`);
  });

  test('the guide and the README: the licence, with its prices', () => {
    expect(bench).toContain(`(**${STRINGS.garage.licence(3)}**, Nederlands **${STRINGS_NL.garage.licence(3)}**)`);
    expect(bench).toContain(`${thousands(LICENCE_PRICES[0])} credits voor de derde stap, ${thousands(LICENCE_PRICES[1])} voor de vierde en ${thousands(LICENCE_PRICES[2])} voor de vijfde`);
    expect(bench).toContain('Een licentie geldt voor de werkbank, niet voor één onderdeel: daarna mag elk onderdeel die stap zetten, voor de gewone prijs van die stap.');
    expect(bench).toContain('Je houdt de licentie voorgoed, en een nieuwe cyclus telt er nog steeds zijn eigen stap bij op.');
    // What one costs goes by the step it opens when it is bought: the same bench comes cheaper bought early.
    expect(bench).toContain('De prijs gaat naar de stap die op dat moment opengaat: vroeg kopen is dus goedkoper dan wachten tot een latere cyclus.');
    expect([licencePrice({ cycle: 0 }), licencePrice({ cycle: 2 })]).toEqual([LICENCE_PRICES[0], LICENCE_PRICES[2]]);
    expect([tuneCap(2, 1), tuneCap(2, 0) + 1]).toEqual([TUNE_MAX, TUNE_MAX]);
    expect(README).toContain('- **Inzet**: een open contract kun je zwaarder aannemen voor meer loon: anderhalf, twee of drie keer de tegenstand en het loon, met een borg die je kwijt bent als je verliest.');
    expect(README).toContain(`Sparen kan voor een werkbanklicentie (${thousands(LICENCE_PRICES[0])}, ${thousands(LICENCE_PRICES[1])} en ${thousands(LICENCE_PRICES[2])} credits): een stap extra voor elk onderdeel, voorgoed.`);
  });
});

describe('what is said of prototypes and of the Saker is so', () => {
  const chapter = (id: string) => MANUAL.find((entry) => entry.id === id)!;
  const at = (id: string): number => MANUAL.findIndex((entry) => entry.id === id);
  const dutch = (id: string): { title: string; text: string } => ({ title: REFERENCE_NL[chapter(id).title], text: REFERENCE_NL[chapter(id).text] });
  const guide = GUIDE.slice(GUIDE.indexOf('### Prototypes: waar verhoogde inzet voor is'), GUIDE.indexOf('### Het proefveld'));
  const part = <T>(id: string): T => CATALOG[id] as unknown as T;
  const names = (Object.values(PROTOTYPES) as string[]).map((id) => CATALOG[id].name);

  test('the figures everything below is held to', () => {
    expect(PROTOTYPE_AT).toBe(6);
    expect([...SAKER_AT]).toEqual([15, 30, 45, 60]);
    expect(SAKER.map((id) => CATALOG[id].kind)).toEqual(['head', 'arms', 'legs', 'core']);
    expect(part<{ ramp: { step: number; most: number } }>('gen-breeder').ramp).toEqual({ step: 50, most: 200 });
    expect(part<{ burn: number; cost: number }>('bst-torch')).toMatchObject({ burn: 24, cost: 0 });
    expect(part<Weapon>('wpn-trident').traitPower).toBe(3);
    expect(names).toEqual(['Partisan', 'Metronome', 'Trident', 'Breeder Pile', 'Parry Plate', 'Torch Jets', 'Skeleton Key']);
  });

  test('the manual: three chapters after the one on raised terms, each within its room in both languages', () => {
    expect([at('prototypes'), at('prototype-parts'), at('saker')]).toEqual([at('terms') + 1, at('terms') + 2, at('terms') + 3]);
    expect([chapter('prototypes').title, chapter('prototype-parts').title, chapter('saker').title]).toEqual(['PROTOTYPES', 'SEVEN PROTOTYPES', 'THE SAKER']);
    expect([dutch('prototypes').title, dutch('prototype-parts').title, dutch('saker').title]).toEqual(['PROTOTYPES', 'ZEVEN PROTOTYPES', 'DE SAKER']);
    for (const id of ['prototypes', 'prototype-parts', 'saker']) {
      expect(chapter(id).text.length, id).toBeLessThanOrEqual(330);
      expect(dutch(id).text.length, id).toBeLessThanOrEqual(330);
    }
  });

  test('the manual on how they are earned: what each of the terms counts, and the six', () => {
    const { text } = chapter('prototypes');
    const [, hazard, severe, ruinous] = STRINGS.stakes.names;
    expect(text).toContain(`1 on ${hazard}, 2 on ${severe}, 3 on ${ruinous}`);
    expect(text).toContain(`At ${PROTOTYPE_AT} the Proof House sells you that class's prototype`);
    expect(text).toContain('counts for the class you flew it in');
    expect(text).toContain('The total, in any class, opens the Saker.');
    const nl = dutch('prototypes').text;
    const [, riskant, zwaar, ruineus] = STRINGS_NL.stakes.names;
    expect(nl).toContain(`1 bij ${riskant}, 2 bij ${zwaar}, 3 bij ${ruineus}`);
    expect(nl).toContain(`Bij ${PROTOTYPE_AT} verkoopt de Proefbank je het prototype van die klasse`);
  });

  test('the manual on the seven: each by its name in capitals, with what it does and its figures', () => {
    const { text } = chapter('prototype-parts');
    const nl = dutch('prototype-parts').text;
    for (const name of names) {
      expect(text, name).toContain(`${name.toUpperCase()}:`);
      expect(nl, name).toContain(`${name.toUpperCase()}:`);
    }
    const breeder = part<{ ramp: { step: number; most: number } }>('gen-breeder').ramp;
    const torch = part<{ burn: number }>('bst-torch').burn;
    expect(text).toContain(`+${breeder.step} EN a turn, up to +${breeder.most}`);
    expect(nl).toContain(`+${breeder.step} EN per beurt, tot +${breeder.most}`);
    expect(text).toContain(`Boost for ${torch} heat and no EN`);
    expect(nl).toContain(`Boost voor ${torch} hitte, geen EN`);
    expect(text).toContain(`always ${part<Weapon>('wpn-trident').traitPower} shots`);
    expect(nl).toContain(`altijd ${part<Weapon>('wpn-trident').traitPower} schoten`);
  });

  test('the manual on the Saker: the four steps, what its core does, and that the Gauntlet has none of it', () => {
    const { text } = chapter('saker');
    expect(text).toContain(`head at ${SAKER_AT[0]}, arms at ${SAKER_AT[1]}, legs at ${SAKER_AT[2]}, core at ${SAKER_AT[3]}`);
    expect(text).toContain('Its core is READY: with an Overdrive fitted, every battle opens with the meter full.');
    expect(text).toContain('No run of the Gauntlet turns its parts up.');
    const nl = dutch('saker').text;
    expect(nl).toContain(`hoofd bij ${SAKER_AT[0]}, armen bij ${SAKER_AT[1]}, benen bij ${SAKER_AT[2]}, kern bij ${SAKER_AT[3]}`);
    expect(nl).toContain('De kern is PARAAT');
    for (const id of SAKER) expect(part<FramePart>(id).bespoke, id).toBe(true);
    // The quickest legs and the sharpest head there are: as the chapter says.
    const legs = SHOP_PARTS.filter((p): p is FramePart => p.kind === 'legs');
    const heads = SHOP_PARTS.filter((p): p is FramePart => p.kind === 'head');
    expect(Math.max(...legs.map((p) => p.mobility ?? 0))).toBe(part<FramePart>('legs-saker').mobility);
    expect(Math.max(...heads.map((p) => p.aim ?? 0))).toBe(part<FramePart>('head-saker').aim);
  });

  test('the guide: a section after the one on raised terms, with the count, the six, the seven by name and class, and the Saker\'s steps', () => {
    expect(guide.length).toBeGreaterThan(500);
    expect(guide).toContain('**1** op Hazard, **2** op Severe, **3** op Ruinous');
    expect(guide).toContain(`Staat een klasse op **${PROTOTYPE_AT}**`);
    const rows: [string, string][] = [
      ['Duellist', 'Partisan'], ['Sharpshooter', 'Metronome'], ['Artillery', 'Trident'], ['Lancer', 'Breeder Pile'],
      ['Bastion', 'Parry Plate'], ['Skirmisher', 'Torch Jets'], ['All-rounder', 'Skeleton Key'],
    ];
    // The class names are the screen's own, and each row is that class's prototype.
    expect(rows.map(([kind]) => kind)).toEqual(ARCHETYPES.map((kind) => STRINGS.classes.names[kind]));
    expect(rows.map(([, name]) => name)).toEqual(ARCHETYPES.map((kind) => CATALOG[PROTOTYPES[kind]].name));
    for (const [kind, name] of rows) expect(guide, name).toContain(`| ${kind} | **${name}** (`);
    expect(guide).toContain(`Geeft elke beurt ${part<{ ramp: { step: number } }>('gen-breeder').ramp.step} EN meer, tot ${part<{ ramp: { most: number } }>('gen-breeder').ramp.most} erbij`);
    expect(guide).toContain(`Boost kost geen EN maar ${part<{ burn: number }>('bst-torch').burn} hitte`);
    expect(guide).toContain(`Het **hoofd** bij **${SAKER_AT[0]}**, de **armen** bij **${SAKER_AT[1]}**, de **benen**`);
    expect(guide).toContain(`bij **${SAKER_AT[2]}**, de **kern** bij **${SAKER_AT[3]}**`);
    // The words of the screen, as the screen writes them.
    expect(guide).toContain(`\`${STRINGS.prototypes.counts(3)}\``);
    // (The guide is read with its runs of space as one: the screen puts three between the two counts.)
    expect(guide).toContain(`\`${STRINGS.prototypes.towards(STRINGS.classes.names.lancer, 4, PROTOTYPE_AT)} ${STRINGS.prototypes.saker(23, 30)}\``);
    expect(guide).toContain(`\`${STRINGS.prototypes.page(4, PROTOTYPE_AT)}\``);
    expect(guide).toContain(`**${STRINGS.prototypes.released}**`);
    expect(guide.replace(/\s+/g, ' ')).toContain(`(Nederlands **${STRINGS_NL.prototypes.released}**)`);
    expect(guide).toContain('In de Gauntlet vind je geen prototypes');
    expect(guide).toContain('**Drie medailles:**');
    expect(MEDALS.filter((medal) => ['proto-1', 'proto-7', 'saker'].includes(medal.id))).toHaveLength(3);
  });

  test('the guide on the Trident in a battle: the words of the weapon menu, of the aiming line and over the other machines', () => {
    const flat = guide.replace(/\s+/g, ' ');
    const shots = part<Weapon>('wpn-trident').traitPower!;
    expect(flat).toContain(`in het wapenmenu staat \`${STRINGS.weaponMenu.shots(shots)}\` (Nederlands \`${STRINGS_NL.weaponMenu.shots(shots)}\`)`);
    expect(flat).toContain(`\`x${shots}\` tegen één vijand, \`x${shots - 1}\` tegen twee`);
    expect(flat).toContain(`een andere machine die er één krijgt staat dan **${SPILL}**`);
    expect(flat).toContain(`dan staat er **${STRINGS.preview.all}** (Nederlands **${STRINGS_NL.preview.all}**), zoals bij elk salvo`);
  });

  test('the guide on the Torch Jets in a battle: the words of the Boost row and of the warning, in both languages', () => {
    const flat = guide.replace(/\s+/g, ' ');
    const burn = part<Booster>('bst-torch').burn!;
    expect(flat).toContain(`op de rij **${STRINGS.actions.boost}** staat \`${STRINGS.meters.heat} +${burn}\` (Nederlands \`${STRINGS_NL.meters.heat} +${burn}\`)`);
    expect(flat).toContain(`**${STRINGS.boostWarning}** (Nederlands **${STRINGS_NL.boostWarning}**)`);
    expect(flat).toContain(`Kies dan eerst **${STRINGS.actions.cool}** (Nederlands **${STRINGS_NL.actions.cool}**)`);
    expect(flat).toContain('Auto Turn boost nooit over de grens: staat er een zwaard klaar en maakt één keer koelen genoeg ruimte voor de boost en de slag, dan koelt hij eerst.');
    // (The same rule the interface strings are held to: the Dutch no more than two letters longer.)
    expect(STRINGS_NL.boostWarning.length).toBeLessThanOrEqual(STRINGS.boostWarning.length + 2);
  });

  test('a machine carries one prototype: the manual, the guide and the README say so, in the garage\'s own words', () => {
    expect(chapter('prototypes').text).toContain('A machine carries one prototype.');
    expect(dutch('prototypes').text).toContain('Een mech draagt er één.');
    const flat = guide.replace(/\s+/g, ' ');
    expect(flat).toContain('**Eén prototype per mech.**');
    expect(flat).toContain(`zegt de garage **${STRINGS.buildErrors.prototypes}** (Nederlands **${STRINGS_NL.buildErrors.prototypes}**)`);
    expect(flat).toContain(`\`${STRINGS.partInfo.prototype}\``);
    expect(flat).toContain('De Saker zelf telt niet mee');
    expect(README.replace(/\s+/g, ' ')).toContain('Een mech draagt er één tegelijk');
    // And it is so: two of them are no build, and the Saker's parts are none of them.
    const two = { ...ARCHETYPE_BUILDS.lancer.late, generator: 'gen-breeder', booster: 'bst-torch' };
    expect(validatePlayerBuild(two, CATALOG)).toEqual(['prototypes']);
    expect(validatePlayerBuild({ ...two, booster: ARCHETYPE_BUILDS.lancer.late.booster }, CATALOG)).toEqual([]);
    for (const id of SAKER) expect('prototype' in CATALOG[id], id).toBe(false);
  });

  test('the README: an item on prototypes, and the Proof House\'s letters arrive when they should', () => {
    expect(README).toContain('- **Prototypes**:');
    expect(README).toContain(`Bij ${PROTOTYPE_AT} verkoopt de Proefbank je het prototype van die klasse`);
    const letters = MESSAGES.filter((message) => message.from === 'The Proof House');
    expect(letters.map((message) => [message.id, message.after])).toEqual([['proof-open', 'proving:1'], ['proof-saker', `proving:${SAKER_AT[0]}`]]);
    // What the first says is the count as the game keeps it.
    expect(letters[0].body.join(' ')).toContain('one on Hazard, two on Severe, three on Ruinous. At six');
    expect(letters[1].body.join(' ')).toContain('The arms follow at thirty, the legs at forty-five, the core at sixty.');
    // And each is true of whoever it reaches: the first says the rule of one a machine, and the second gives the
    // counts as counts, not as where the reader stands (a game kept from before the round may be far past fifteen).
    expect(letters[0].body.join(' ')).toContain('There are seven, one a class. A machine carries one of them.');
    expect(letters[1].body.join(' ')).toContain("At fifteen, counted in whatever you flew, its head is on the shop's list.");
    expect(letters.flatMap((message) => message.body).join(' ')).not.toMatch(/You have counted|make them twice/);
  });

  test('the guide on what is announced and what is asked: a part of the Saker is announced as the frame it is, and no prototype is said to be the dearest of all', () => {
    const flat = guide.replace(/\s+/g, ' ');
    expect(flat).toContain(`dan heet de melding **${STRINGS.prototypes.releasedFrame}** (Nederlands **${STRINGS_NL.prototypes.releasedFrame}**)`);
    expect(flat).toContain('het kost meer dan alles van zijn soort dat de winkel al verkocht');
    expect(flat).not.toContain('het duurste van zijn soort');
    // (As it is: each costs more than everything of its kind that is no prototype, and they are not all one price.)
    const hand = ['wpn-partisan', 'wpn-metronome', 'wpn-skeleton-key'].map((id) => CATALOG[id].price);
    expect(new Set(hand).size).toBe(3);
    expect(flat).toContain(`ook bij een klasse waarin je nog niets telde: \`${STRINGS.prototypes.page(0, PROTOTYPE_AT)}\``);
    expect([STRINGS_NL.prototypes.releasedFrame.length <= STRINGS.prototypes.releasedFrame.length + 2]).toEqual([true]);
  });
});

describe('what is said of naming a machine is so', () => {
  const flat = GUIDE_TEXT.replace(/\s+/g, ' ');

  test('the guide: where a build is named and how, in the words of the screen in both languages', () => {
    expect(flat).toContain('### Je mech een naam geven');
    expect(flat).toContain(`dan **${STRINGS.garage.name}** (Nederlands **${STRINGS_NL.garage.name}**)`);
    expect(flat).toContain(`**${STRINGS.garage.nameHeading}** (Nederlands **${STRINGS_NL.garage.nameHeading}**)`);
    expect(flat).toContain(`hoogstens ${BUILD_NAME_MAX} hoofdletters en cijfers`);
    expect(flat).toContain(`Met **${STRINGS.garage.clear}** (Nederlands **${STRINGS_NL.garage.clear}**) is ook de naam weg`);
    expect(flat).toContain(`**${STRINGS.headings.you}** staat, Nederlands **${STRINGS_NL.headings.you}**`);
    expect(flat).toContain(`**${STRINGS.briefing.buildOnFloor}** (Nederlands **${STRINGS_NL.briefing.buildOnFloor}**)`);
    expect(flat).toContain(`**${STRINGS.briefing.buildGrounded(2)}**`);
    // The section stands on its own: after the last point of the section before it, and begun by its own first line.
    expect(flat).toContain('is er niets te kiezen. ### Je mech een naam geven Een bewaarde build kun je een eigen naam geven.');
  });

  test('a lent machine is what the guide says it is: a drill\'s, a run\'s, and the stock frame of a patrol', () => {
    expect(flat).toContain('Een **geleende** mech heeft geen naam: die van een training, van de Gauntlet, en de mech die Dispatch je leent als je eigen mech niet mag uitrukken.');
    // Each of the three is a contract flown in a machine that is lent, and that is what the game goes by
    // (tests/ui/nameplate.test.ts flies the patrol in one, with a build of the same parts kept under a name).
    const game = newGame(CATALOG, STARTER_BUILD);
    for (const drill of DRILLS) expect(drillMission(game, drill, 'Simulator').loaner, drill.id).toEqual(drill.build);
    const run = enter(startRun(7, GAUNTLET_BUILD), 0, GAUNTLET_TEXT.backgrounds);
    expect(floorMission(run, GAUNTLET_TEXT, {}).loaner).toEqual(GAUNTLET_BUILD);
    const patrol = MISSIONS.find((mission) => mission.id === 'patrol')!;
    expect(lentPatrol(patrol, STARTER_BUILD, 'note').loaner).toEqual(STARTER_BUILD);
    expect(patrol.loaner).toBeUndefined();
  });

  test('and it is so: a name stays with its place through a save, and goes with a clear', () => {
    const kept = saveLoadout(newGame(CATALOG, STARTER_BUILD), 1);
    const named = nameLoadout(kept, 1, 'NIGHTJAR');
    expect(savedNames(saveLoadout(named, 1))[1]).toBe('NIGHTJAR');
    expect(savedNames(clearLoadout(named, 1))[1]).toBeNull();
    expect(isBuildName('NIGHTJAR')).toBe(true);
    expect(isBuildName('NIGHTJARS')).toBe(false);
  });

  test('the README has the item, with the limit as the game has it', () => {
    expect(README).toContain(`- **Naamplaat**: geef elke bewaarde build een eigen naam van hoogstens ${word(BUILD_NAME_MAX)} letters en cijfers`);
  });

  test('the Dutch words are no more than two letters longer than the English', () => {
    for (const key of ['name', 'nameHeading', 'nameNone'] as const) {
      expect(STRINGS_NL.garage[key].length, key).toBeLessThanOrEqual(STRINGS.garage[key].length + 2);
    }
  });
});

describe('what is said of a machine\'s record is so', () => {
  const flat = GUIDE_TEXT.replace(/\s+/g, ' ');
  const G = STRINGS.garage;
  const N = STRINGS_NL.garage;

  test('the guide: where the record is read, in the words of the screen in both languages', () => {
    expect(flat).toContain('### De staat van dienst van je mech Elke bewaarde build houdt bij wat hij gevlogen heeft.');
    expect(flat).toContain(`**${G.sorties}**, **${G.wins}** en **${G.kills}** (Nederlands **${N.sorties}**, **${N.wins}** en **${N.kills}**)`);
    expect(flat).toContain(`**${STRINGS.catapult.sortie(25)}** (Nederlands **${STRINGS_NL.catapult.sortie(25)}**)`);
    expect(flat).toContain(`Met **${G.clear}** (Nederlands **${N.clear}**) begint de plek weer op nul.`);
    // It stands after the section on naming, which it leans on.
    expect(flat.indexOf('### De staat van dienst van je mech')).toBeGreaterThan(flat.indexOf('### Je mech een naam geven'));
    expect(flat.indexOf('### De staat van dienst van je mech')).toBeLessThan(flat.indexOf('### Je winkans'));
  });

  test('and it is so: what counts, what does not, and what becomes of the record when the place is written', () => {
    expect(flat).toContain('elk contract dat je in je eigen mech vliegt, gewonnen of niet, ook een gevecht in de arena. De training, het proefveld, de Gauntlet en een geleende mech tellen niet.');
    // (What is booked for which of those is flown in tests/ui/serviceRecord.test.ts: an arena duel, a rematch, a cup of
    // several bouts, a floor of the Gauntlet, a drill, a spar, the lent patrol, and a contract left in the air.)
    expect(flat).toContain('Sluit je het spel midden in een contract met borg, dan telt dat als gevlogen en niet gewonnen.');
    const patrol = MISSIONS.find((mission) => mission.id === 'patrol')!;
    expect(countsForClass(patrol)).toBe(true);
    expect(countsForClass({ id: 'arena-3' })).toBe(true);
    for (const id of [DRILLS[0].id, 'range-spar-2', 'range-1-tank', 'gauntlet-3']) expect(countsForClass({ id }), id).toBe(false);
    expect(countsForClass(lentPatrol(patrol, STARTER_BUILD, 'note'))).toBe(false);
    // Flown and lost is flown; saved again it counts on; cleared it is at nothing.
    const kept = saveLoadout(newGame(CATALOG, STARTER_BUILD), 1);
    const flown = noteFlight(noteFlight(kept, 1, true, 3), 1, false, 0);
    expect(savedRecords(flown)[1]).toEqual({ flown: 2, won: 1, kills: 3 });
    expect(savedRecords(saveLoadout(flown, 1))[1]).toEqual({ flown: 2, won: 1, kills: 3 });
    expect(savedRecords(saveLoadout(clearLoadout(flown, 1), 1))[1]).toEqual({ flown: 0, won: 0, kills: 0 });
  });

  test('the README has the item', () => {
    expect(README).toContain('- **Staat van dienst**: elke bewaarde build houdt bij hoeveel contracten hij vloog');
  });
});

describe('what is said of a machine that has been changed is so', () => {
  const flat = GUIDE_TEXT.replace(/\s+/g, ' ');
  const G = STRINGS.garage;
  const N = STRINGS_NL.garage;

  test('the guide: the plate and the question at the door, in the words of the screen in both languages', () => {
    expect(flat).toContain('### Een gewijzigde mech In de garage en in het hoofdkwartier staat linksboven, bij je mech, welke bewaarde build op de vloer staat');
    expect(flat).toContain(`zijn naam, of **${G.place(2)}** als hij geen naam heeft, met zijn kerven erachter`);
    expect(N.place(2)).toBe(G.place(2));
    expect(flat).toContain(`dan komt er **${G.changed}** achter (Nederlands **${N.changed}**)`);
    expect(flat).toContain(`**${G.unsavedWas('NIGHTJAR')}** **${G.unsavedAsk}** (Nederlands **${N.unsavedWas('NIGHTJAR')}** **${N.unsavedAsk}**)`);
    expect(flat).toContain(`- **${G.unsavedSave}** (Nederlands **${N.unsavedSave}**): de plek krijgt de mech zoals hij nu is.`);
    expect(flat).toContain(`- **${G.unsavedLeave}** (Nederlands **${N.unsavedLeave}**): er verandert niets.`);
    expect(flat).toContain(`bij je mech blijft **${G.changed}** (Nederlands **${N.changed}**) staan en hij rukt uit zonder naam`);
    expect(flat).toContain(`dan **${G.save}** (Nederlands **${N.save}**)`);
    // It leans on the name and on the record, and stands after both; the section on naming points to it.
    expect(flat.indexOf('### Een gewijzigde mech')).toBeGreaterThan(flat.indexOf('### De staat van dienst van je mech'));
    expect(flat.indexOf('### Een gewijzigde mech')).toBeLessThan(flat.indexOf('### Je winkans'));
    expect(flat).toContain('De garage waarschuwt je daarvoor; zie **Een gewijzigde mech** hieronder.');
  });

  test('and it is so: changed and put back, saved with its name and its record, or left as it is', () => {
    const PISTOL = 'wpn-arc-pistol';
    const base = newGame(CATALOG, STARTER_BUILD);
    const named = noteFlight(nameLoadout(saveLoadout({ ...base, inventory: { ...base.inventory, [PISTOL]: 1 } }, 1), 1, 'NIGHTJAR'), 1, true, 3);
    expect(changedFrom(named)).toBeNull();
    // A part changed: no longer what is saved; no name, and nowhere for a flight to be counted.
    const changed = equip(named, 'rightHand', PISTOL, CATALOG);
    expect(changedFrom(changed)).toBe(1);
    expect([nameOfBuild(changed, changed.build), machineAt(changed, changed.build)]).toEqual([null, -1]);
    // The old part put back: the saved machine again.
    const back = equip(changed, 'rightHand', STARTER_BUILD.rightHand!, CATALOG);
    expect([changedFrom(back), nameOfBuild(back, back.build)]).toEqual([null, 'NIGHTJAR']);
    // Saved: the place holds the machine as it is now, and keeps its name and its record.
    const saved = saveLoadout(changed, 1);
    expect(savedBuilds(saved)[1]).toEqual(changed.build);
    expect([changedFrom(saved), nameOfBuild(saved, saved.build), savedRecords(saved)[1]]).toEqual([null, 'NIGHTJAR', { flown: 1, won: 1, kills: 3 }]);
    // (Not now writes nothing at all: tests/ui/changed.test.ts counts what is written, and asks again in a new sitting.)
  });

  test('and so is what it says of the same build in two places, and of a build fitted whole from the class page', () => {
    expect(flat).toContain('Bewaar je een kopie op een andere plek, dan blijft de mech op de vloer die van de eerste plek, met zijn naam en zijn stand. De kopie is pas je mech als je hem laadt.');
    const named = noteFlight(nameLoadout(saveLoadout(newGame(CATALOG, STARTER_BUILD), 1), 1, 'NIGHTJAR'), 1, true, 3);
    const copied = saveLoadout(named, 4);
    expect([machineAt(copied, copied.build), nameOfBuild(copied, copied.build)]).toEqual([1, 'NIGHTJAR']);
    expect(machineAt(loadLoadout(copied, 4, CATALOG), copied.build)).toBe(4);
    // A whole build that no place holds, fitted over a named machine: nobody's, and no machine changed.
    expect(flat).toContain('dan staat er geen plaatje: die build is van niemand, en niet een gewijzigde mech.');
    const whole = fitBuild(named, { ...STARTER_BUILD, leftHand: STARTER_BUILD.rightHand! });
    expect([machineAt(whole, whole.build), changedFrom(whole)]).toEqual([-1, null]);
    // (A game closed in the garage is not asked anything: the question is the garage's door's, and nothing else asks
    // it. Headquarters' plate says it: tests/ui/marks.test.ts holds that plate to the garage's.)
    expect(flat).toContain('De vraag komt alleen bij de deur van de garage.');
    expect(flat).toContain(`Het plaatje in het hoofdkwartier zegt het wel: daar staat **${G.changed}** (Nederlands **${N.changed}**) zodra je het spel weer opent.`);
    expect(STRINGS_NL.hub.heading).toBe('HOOFDKWARTIER');
  });

  test('the manual in the game says it in a topic of its own, in the screen\'s words in both languages', () => {
    const topic = MANUAL.find((entry) => entry.id === 'changed')!;
    expect(MANUAL.indexOf(topic)).toBe(MANUAL.findIndex((entry) => entry.id === 'garage') + 1);
    for (const word of [G.changed, G.unsavedSave, G.unsavedLeave]) expect(topic.text, word).toContain(word);
    const dutch = REFERENCE_NL[topic.text];
    for (const word of [N.changed, N.unsavedSave, N.unsavedLeave]) expect(dutch, word).toContain(word);
    expect(REFERENCE_NL[topic.title]).toBe('GEWIJZIGDE MECH');
  });

  test('the README has the item', () => {
    expect(README).toContain('- **Gewijzigd**: de garage zegt welke bewaarde mech op de vloer staat en wanneer je hem veranderd hebt');
  });
});

describe('what is said of kill marks is so', () => {
  const flat = GUIDE_TEXT.replace(/\s+/g, ' ');

  test('the guide: the counts as the game has them, where the marks stand, and the announcement in the words of the screen', () => {
    expect(KILL_MARKS_AT).toEqual([10, 25, 50, 100, 250]);
    expect(flat).toContain(`Een mech krijgt een kerf bij ${KILL_MARKS_AT.slice(0, -1).join(', ')} en ${KILL_MARKS_AT.at(-1)} vernietigde machines: een streepje achter zijn naam, hoogstens ${word(KILL_MARKS_AT.length)}.`);
    expect(flat).toContain(`in de garage achter **${STRINGS.garage.kills}** (Nederlands **${STRINGS_NL.garage.kills}**)`);
    expect(flat).toContain(`**${STRINGS.killMarks.earned}** (Nederlands **${STRINGS_NL.killMarks.earned}**) met de naam van je mech, of zijn plek als hij geen naam heeft, en het aantal waar de kerf voor staat, bijvoorbeeld **${STRINGS.killMarks.title('NIGHTJAR', 50)}**. Heeft hij er dan al 53 vernietigd, dan staat er toch 50.`);
    // It is a point of the section on a machine's record, which it is read from.
    const at = flat.indexOf('- **Kerven.**');
    expect(at).toBeGreaterThan(flat.indexOf('### De staat van dienst van je mech'));
    expect(at).toBeLessThan(flat.indexOf('### Een gewijzigde mech'));
  });

  test('and it is so: a mark at each count and none between, read from what the machine has destroyed', () => {
    expect(KILL_MARKS_AT.map((at) => [killMarksFor(at - 1), killMarksFor(at)])).toEqual([[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]);
    const kept = nameLoadout(saveLoadout(newGame(CATALOG, STARTER_BUILD), 1), 1, 'NIGHTJAR');
    const before = noteFlight(kept, 1, true, 49);
    // The contract that takes it to 53 is said by the count the mark stands for, as the guide's example has it.
    const after = noteFlight(before, 1, true, 4);
    expect(savedRecords(after)[1]!.kills).toBe(53);
    expect(killMarksEarned(before, after)).toEqual([{ place: 1, mark: 3, at: 50 }]);
    expect(plateOf(after)).toEqual({ place: 1, name: 'NIGHTJAR', changed: false, killMarks: 3 });
    // Earning it changes nothing of the game but the record it is read from.
    const { loadoutRecords: _with, ...one } = after;
    const { loadoutRecords: _without, ...other } = kept;
    expect(one).toEqual(other);
  });

  test('a history, and no advantage: no rule of a fight, of pay or of the shop reads a record or a mark', () => {
    // Among the rules, a machine's record and its marks are named in one file: the one that keeps the game.
    const reads = /loadoutRecords|savedRecords|killMarks|KILL_MARKS_AT|plateOf|noteFlight/;
    const rules = readdirSync('src/core').filter((name) => name.endsWith('.ts'));
    expect(rules.length).toBeGreaterThan(30);
    expect(rules).toEqual(expect.arrayContaining(['battle.ts', 'sortie.ts', 'mission.ts', 'economy.ts', 'game.ts']));
    expect(rules.filter((name) => reads.test(readFileSync(`src/core/${name}`, 'utf8')))).toEqual(['game.ts']);
    // And there the marks are counted by the two rules that say them, and by nothing else: what was earned (before
    // and after), and the plate.
    const keeping = readFileSync('src/core/game.ts', 'utf8');
    expect(keeping.match(/killMarksFor\(/g)).toHaveLength(3);
    expect(keeping.match(/KILL_MARKS_AT/g)).toHaveLength(3);
  });

  test('the README has the item, with the counts as the game has them', () => {
    expect(README).toContain(`- **Kerven**: een bewaarde mech krijgt een kerf achter zijn naam bij ${KILL_MARKS_AT.slice(0, -1).join(', ')} en ${KILL_MARKS_AT.at(-1)} vernietigde machines`);
  });
});


describe('what is said of firing all weapons at once is so', () => {
  const flat = GUIDE_TEXT.replace(/\s+/g, ' ');
  const W = STRINGS.weaponMenu;
  const N = STRINGS_NL.weaponMenu;
  /** The line over the weapons names its button and what the button does: `R1: All weapons`. */
  const [KEY, NAME] = W.allHint.split(': ');
  const [KEY_NL, NAME_NL] = N.allHint.split(': ');
  type Edit = (unit: BattleFlow['state']['units'][number]) => Partial<BattleFlow['state']['units'][number]>;
  /** A battle at the pilot's first turn, with the weapon list open: the demo machine (a rifle, a pistol and a mortar) against a heavy mech, unless told otherwise. */
  function listed(opts: { build?: typeof DEMO_BUILD; enemies?: string[]; seed?: number; own?: Edit; theirs?: Edit } = {}): BattleFlow {
    const flow = new BattleFlow(createBattle(opts.build ?? DEMO_BUILD, (opts.enemies ?? ['heavy-mech']).map((id) => ENEMIES[id]), CATALOG, opts.seed ?? 1), CATALOG, { quiet: true });
    for (let i = 0; i < 400 && flow.phase === 'animating'; i++) flow.advance();
    flow.state = { ...flow.state, units: flow.state.units.map((unit, i) => ({ ...unit, ...(i === 0 ? opts.own?.(unit) : opts.theirs?.(unit)) })) };
    // (Fire is the first row of the pilot's menu.)
    flow.onInput('confirm');
    expect(flow.phase).toBe('weapon');
    return flow;
  }
  /** The same, with R1 pressed: every weapon aimed at once. */
  const aiming = (opts: Parameters<typeof listed>[0] = {}): BattleFlow => { const flow = listed(opts); flow.onInput('next'); return flow; };
  const settle = (flow: BattleFlow): BattleFlow => { for (let i = 0; i < 2000 && flow.phase === 'animating'; i++) flow.advance(); return flow; };
  /** The weapons the pilot's machine fired, in the order it did. */
  const fired = (flow: BattleFlow, from = 0): string[] => flow.state.events.slice(from)
    .flatMap((event) => (event.type === 'shot' && event.unit === 'player' && !event.via ? [event.weapon] : []))
    .filter((slot, i, all) => all.indexOf(slot) === i);
  /** No volley knocks this machine off balance. */
  const steady: Edit = () => ({ staggerMax: 100_000 });

  test('the guide: the button, the line and its reasons, the line while aiming, the marks and the sum, in the words of the screen', () => {
    expect([KEY, KEY_NL, NAME, NAME_NL]).toEqual(['R1', 'R1', 'All weapons', 'Alle wapens']);
    expect(flat).toContain(`- **${NAME}** (Nederlands **${NAME_NL}**): druk in de wapenlijst op **${KEY}**.`);
    expect(flat).toContain(`Boven de wapens staat **${W.allHint}** (Nederlands **${N.allHint}**), met wat dat samen kost: **${STRINGS.meters.energy}** en **${STRINGS.meters.heat}** (Nederlands **${STRINGS_NL.meters.heat}**).`);
    expect(flat).toContain(`**${W.single}** (Nederlands **${N.single}**) als er maar één wapen kan vuren, **${W.reasons.noEnergy}** (Nederlands **${N.reasons.noEnergy}**) als je energie maar voor één van je wapens reikt.`);
    expect(flat).toContain(`**${STRINGS.preview.hit} 62/82/87% ${STRINGS.preview.damage} 110** (Nederlands **${STRINGS_NL.preview.hit}** en **${STRINGS_NL.preview.damage}**)`);
    expect(flat).toContain(`**${STRINGS.preview.fork}** (Nederlands **${STRINGS_NL.preview.fork}**) en **${SPILL}**`);
    expect(flat).toContain(`**${STRINGS.broadside(5, 7, 142)}** (Nederlands **${STRINGS_NL.broadside(5, 7, 142)}**)`);
    // What it is not, the order, when it stops, what the bar says, and that the list is as it was.
    expect(flat).toContain('Het zijn precies de schoten die je anders een voor een afvuurt: samen vuren levert niets extra op.');
    expect(flat).toContain('Ze vuren volgens dezelfde regel als Auto Turn. Kunnen ze de machine samen laten wankelen, dan gaat wat het hardst duwt eerst. Verder: een kling eerst, een witheet wapen na wat je mech verhit, een piekwapen als laatste.');
    expect(flat).toContain('Na elk schot wordt opnieuw gekeken welk wapen dan het best volgt. Een wapen dat eerst moet laden en nog niet geladen is, doet niet mee.');
    expect(flat).toContain('Het stopt vanzelf als de machine vernietigd is, of als het onderdeel waarop je mikte eraf is:');
    expect(flat).toContain('Het stopt ook als een kill je een wapen teruggeeft: wat je daarmee doet, beslis je zelf.');
    expect(flat).toContain('Heeft een kill iets te melden (een wapen is weer klaar), dan staat dat er in plaats van de som.');
    expect(flat).toContain('Omhoog en omlaag doen in de wapenlijst wat ze altijd deden: de regel is geen rij van de lijst, en zonder R1 vuur je nooit alles tegelijk af.');
    // It is a point of the chapter on a fight, between firing and boosting; and the table of buttons has it.
    const at = flat.indexOf(`- **${NAME}**`);
    expect(at).toBeGreaterThan(flat.indexOf('- **Fire**:'));
    expect(at).toBeLessThan(flat.indexOf('- **Boost**:'));
    expect(flat).toContain('| L1 / R1 | Bladeren: pagina\'s, tabbladen, verf in de garage, doelwit in een gevecht. In de wapenlijst van een gevecht vuurt R1 alle wapens tegelijk af. |');
  });

  test('and it is so: the list is the weapons alone, Up and Down go round them, and the line over them says the cost or the reason', () => {
    const flow = listed();
    expect(flow.menu.items.map((item) => item.label)).toEqual(['Rivet Rifle x30', 'Arc Pistol', 'Mortar Pod x8']);
    expect(flow.menu.cursor).toBe(0);
    expect(flow.allWeapons).toEqual({ enabled: true, note: `${STRINGS.meters.energy} 230  ${STRINGS.meters.heat} 64` });
    flow.onInput('up');
    expect(flow.menu.items[flow.menu.cursor].label).toBe('Mortar Pod x8');
    flow.onInput('down');
    expect(flow.menu.cursor).toBe(0);
    // One weapon left to fire; and three of which the energy pays for any one.
    expect(listed({ own: () => ({ fired: ['leftHand', 'shoulder'] }) }).allWeapons).toEqual({ enabled: false, note: W.single });
    expect(listed({ own: () => ({ energy: 100 }) }).allWeapons).toEqual({ enabled: false, note: W.reasons.noEnergy });
  });

  test('and it is so: the guide\'s example is the demo machine\'s, in the order Auto Turn fires those three', () => {
    // "HIT 62/82/87% DMG 110": the mortar, which pushes hardest, then the rifle, then the pistol.
    const flow = aiming();
    expect(flow.broadside).toMatchObject({ slots: ['shoulder', 'rightHand', 'leftHand'], chances: [62, 82, 87], damage: 110 });
    // Auto Turn, from the same battle: the same three at the same part, in that order.
    let state = flow.state;
    const auto: string[] = [];
    for (let i = 0; i < 3; i++) {
      const action = chooseAutoPlayerAction(state, CATALOG);
      expect(action).toMatchObject({ type: 'fire', target: 'enemy-0', part: 'core' });
      if (action.type !== 'fire') break;
      auto.push(action.weapon);
      state = applyAction(state, action, CATALOG);
    }
    expect(auto).toEqual(['shoulder', 'rightHand', 'leftHand']);
    // Fired: that order, shot for shot what Auto Turn's three actions come to.
    flow.onInput('confirm');
    settle(flow);
    expect(fired(flow)).toEqual(auto);
    expect(flow.state).toEqual(state);
    // And the heat of all three past the limit is warned of.
    expect(aiming({ own: () => ({ heat: 40 }) }).notice).toBe(STRINGS.overheatWarningAll);
  });

  test('and it is so: a blade first, a white-hot weapon after what heats, a surge last, and a weapon that has not charged left out', () => {
    // (Against a machine no volley staggers, so that nothing is fired first for its push.)
    const slots = (build: typeof DEMO_BUILD, own: Edit = () => ({})): string[] =>
      aiming({ build, own: (unit) => ({ energy: 400, ...own(unit) }), theirs: steady }).broadside!.slots;
    expect(slots({ ...DEMO_BUILD, leftHand: 'wpn-arc-blade' }, () => ({ usedBoost: true }))).toEqual(['leftHand', 'rightHand', 'shoulder']);
    expect(slots({ ...DEMO_BUILD, rightHand: 'wpn-slagcaster' })).toEqual(['leftHand', 'shoulder', 'rightHand']);
    expect(slots({ ...DEMO_BUILD, rightHand: 'wpn-sluice' })).toEqual(['leftHand', 'shoulder', 'rightHand']);
    expect(slots({ ...DEMO_BUILD, rightHand: 'wpn-coil-pistol' })).toEqual(['leftHand', 'shoulder']);
    // And without that: the three as they stand in the list.
    expect(slots(DEMO_BUILD)).toEqual(['rightHand', 'leftHand', 'shoulder']);
  });

  test('and it is so: it stops when the part aimed at comes off, and when a kill gives a weapon back, whose line then stands for the sum', () => {
    // The marksman's arms with a point left: the first hit takes them off, and nothing goes on to the core.
    const limb = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((seed) => {
      const flow = aiming({ enemies: ['marksman'], seed, theirs: (unit) => ({ parts: { ...unit.parts, arms: { ...unit.parts.arms!, ap: 1 } } }) });
      const core = flow.state.units[1].parts.core!.ap;
      for (let i = 0; i < 6 && flow.targetPart !== 'arms'; i++) flow.onInput('down');
      flow.onInput('confirm');
      settle(flow);
      const shots = flow.state.events.filter((event) => event.type === 'shot' && event.unit === 'player');
      if (shots[0].type !== 'shot' || !shots[0].hit) return false;
      expect(shots, String(seed)).toHaveLength(1);
      expect(flow.state.units[1].parts.core!.ap, String(seed)).toBe(core);
      expect(flow.notice, String(seed)).toBe(STRINGS.broadside(1, 1, 1));
      return true;
    });
    expect(limb.length).toBeGreaterThan(3);
    // Two heavy mechs on an open field, the first with a point of core left: the kill readies the weapon that made
    // it, the other two stay in their racks, and the bar says what the kill gave back.
    const kill = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((seed) => {
      const flow = aiming({ enemies: ['heavy-mech', 'heavy-mech'], seed, theirs: (unit) => (unit.id === 'enemy-0' ? { parts: { ...unit.parts, core: { ...unit.parts.core!, ap: 1 } } } : {}) });
      const first = flow.broadside!.slots[0];
      flow.onInput('confirm');
      settle(flow);
      const shots = flow.state.events.filter((event) => event.type === 'shot' && event.unit === 'player');
      if (shots[0].type !== 'shot' || !shots[0].hit) return false;
      expect(fired(flow), String(seed)).toEqual([first]);
      expect(flow.state.units[0].fired, String(seed)).toEqual([]);
      expect(flow.notice, String(seed)).toBe(STRINGS.momentum.ready(CATALOG[DEMO_BUILD[first as 'rightHand']!].name));
      return true;
    });
    expect(kill.length).toBeGreaterThan(3);
  });

  test('the manual in the game says it in a topic of its own, after aiming, in both languages', () => {
    const topic = MANUAL.find((entry) => entry.id === 'all-weapons')!;
    expect(MANUAL.indexOf(topic)).toBe(MANUAL.findIndex((entry) => entry.id === 'aim') + 1);
    expect(topic.title).toBe(NAME.toUpperCase());
    expect(REFERENCE_NL[topic.title]).toBe(NAME_NL.toUpperCase());
    for (const said of [KEY, 'REDLINE', 'SURGE']) expect(topic.text, said).toContain(said);
    for (const said of [KEY_NL, 'WITHEET', 'PIEK']) expect(REFERENCE_NL[topic.text], said).toContain(said);
    // And what the bar says of a broadside opens with the same name.
    expect(STRINGS.broadside(1, 2, 3).startsWith(`${NAME}: `)).toBe(true);
    expect(STRINGS_NL.broadside(1, 2, 3).startsWith(`${NAME_NL}: `)).toBe(true);
  });

  test('the README has the item', () => {
    expect(README).toContain('- **Alle wapens**: druk in de wapenlijst op R1 en elk wapen dat kan vuren, vuurt na elkaar op één onderdeel van één machine');
    expect(README).toContain('gevuurd volgens dezelfde regel als Auto Turn');
  });
});
