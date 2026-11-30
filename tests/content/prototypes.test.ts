import { ARCHETYPES, archetypeOf, type Archetype } from '../../src/core/archetype';
import { prototypesIn, validatePlayerBuild } from '../../src/core/build';
import { stockFor } from '../../src/core/campaign';
import { newGame, type GameState } from '../../src/core/game';
import { draft, startRun, type Run } from '../../src/core/gauntlet';
import { PROTOTYPE_AT, SAKER_AT } from '../../src/core/prototypes';
import type { Booster, Build, Catalog, FramePart, Generator, Part, Shield, Weapon } from '../../src/core/types';
import { ARCHETYPE_BUILDS, prototypeBuild } from '../../src/content/archetypeBuilds';
import { GAUNTLET_BUILD } from '../../src/content/gauntlet';
import { setLanguage } from '../../src/content/language';
import { MISSIONS } from '../../src/content/missions';
import '../../src/content/nl';
import { STRINGS_NL } from '../../src/content/nl/strings';
import { CATALOG, PROTOTYPES, SAKER, SHOP_PARTS, SHOP_UNLOCKS, STARTER_BUILD } from '../../src/content/parts';
import { STRINGS } from '../../src/content/strings';
import { PART_LINE_CHARS, compareParts, partLines } from '../../src/ui/partInfo';

afterEach(() => setLanguage('en'));

const fresh = (more: Partial<GameState> = {}): GameState => ({ ...newGame(CATALOG, STARTER_BUILD), ...more });
const shelf = (game: GameState): string[] => stockFor(game, SHOP_PARTS, SHOP_UNLOCKS, MISSIONS).map((part: Part) => part.id);
const SEVEN = Object.values(PROTOTYPES);
const part = <T extends Part>(id: string): T => CATALOG[id] as T;
const lines = (id: string): string[] => partLines(CATALOG[id]);

describe('the seven prototypes', () => {
  test('there is one for each class, and each is a part of its own', () => {
    expect(Object.keys(PROTOTYPES).sort()).toEqual([...ARCHETYPES].sort());
    expect(new Set(SEVEN).size).toBe(ARCHETYPES.length);
    for (const id of SEVEN) expect(CATALOG[id], id).toBeDefined();
    expect(PROTOTYPES).toEqual({
      duellist: 'wpn-partisan', marksman: 'wpn-metronome', artillery: 'wpn-trident', lancer: 'gen-breeder',
      bastion: 'shd-parry', skirmisher: 'bst-torch', allrounder: 'wpn-skeleton-key',
    });
  });

  test('each is the part for which the rule of its class does not hold', () => {
    // A blade that needs no boost.
    expect(part<Weapon>('wpn-partisan')).toMatchObject({ mount: 'hand', melee: true, reach: true, ammo: null, costPerShot: 0 });
    // A weapon that charges, and is charged again at once.
    expect(part<Weapon>('wpn-metronome')).toMatchObject({ mount: 'hand', charge: true, rapid: true });
    // A salvo that always fires three.
    expect(part<Weapon>('wpn-trident')).toMatchObject({ mount: 'shoulder', trait: 'salvo', traitPower: 3 });
    // A generator that gives more every turn.
    expect(part<Generator>('gen-breeder').ramp).toEqual({ step: 50, most: 200 });
    // A shield that pushes back the half of the push its guard turns away.
    expect(part<Shield>('shd-parry').rebound).toBe(0.5);
    // A boost that takes heat and no energy.
    expect(part<Booster>('bst-torch')).toMatchObject({ cost: 0 });
    expect(part<Booster>('bst-torch').burn).toBeGreaterThan(0);
    // A weapon that adapts.
    expect(part<Weapon>('wpn-skeleton-key')).toMatchObject({ mount: 'hand', trait: 'adapt' });
  });

  test('none has a second trick: one rule each', () => {
    const tricks = (weapon: Weapon): string[] => [weapon.trait, weapon.charge && 'charge', weapon.melee && 'melee', weapon.reach && 'reach', weapon.rapid && 'rapid']
      .filter((trick): trick is string => typeof trick === 'string');
    expect(tricks(part<Weapon>('wpn-partisan')).sort()).toEqual(['melee', 'reach']);
    expect(tricks(part<Weapon>('wpn-metronome')).sort()).toEqual(['charge', 'rapid']);
    expect(tricks(part<Weapon>('wpn-trident'))).toEqual(['salvo']);
    expect(tricks(part<Weapon>('wpn-skeleton-key'))).toEqual(['adapt']);
    // And nothing the shop sold before has any of them.
    for (const old of SHOP_PARTS.filter((p) => !SEVEN.includes(p.id) && !SAKER.includes(p.id))) {
      expect('reach' in old || 'rapid' in old || 'ramp' in old || 'rebound' in old || 'burn' in old || 'ready' in old, old.id).toBe(false);
      if (old.kind === 'weapon') expect(old.trait === 'adapt' || (old.trait === 'salvo' && old.traitPower !== undefined), old.id).toBe(false);
    }
  });

  test('a machine that carries the one for its class is of that class, where the part is what makes the class', () => {
    const fits = (build: object): Archetype => archetypeOf({ ...STARTER_BUILD, ...build }, CATALOG);
    expect(fits({ rightHand: 'wpn-partisan' })).toBe('duellist');
    expect(fits({ rightHand: 'wpn-metronome' })).toBe('marksman');
    expect(fits({ shoulder: 'wpn-trident' })).toBe('artillery');
    expect(fits({ leftHand: 'shd-parry' })).toBe('bastion');
  });

  test('each is built to order, and is the dearest part of its kind on the shelf', () => {
    const sort = (p: Part): string => (p.kind === 'weapon' ? `${p.mount} weapon` : p.kind);
    for (const id of SEVEN) {
      expect((CATALOG[id] as { bespoke?: true }).bespoke, id).toBe(true);
      expect(CATALOG[id].vendor, id).toBe('freelance');
      const others = SHOP_PARTS.filter((p) => sort(p) === sort(CATALOG[id]) && !SEVEN.includes(p.id));
      expect(others.length, id).toBeGreaterThan(0);
      expect(CATALOG[id].price, id).toBeGreaterThan(Math.max(...others.map((p) => p.price)));
    }
  });

  test('each says what it does in a line of its own, in both languages, and no line is too long', () => {
    const said: Record<string, [string, string]> = {
      'wpn-partisan': ['REACH: needs no Boost', 'BEREIK: zonder Boost'],
      'wpn-metronome': ['RAPID: charge again at once', 'SNEL: meteen weer laden'],
      'wpn-trident': ['SALVO: 3 shots, none idle', 'SALVO: 3 schoten, geen over'],
      'gen-breeder': ['BREEDS: +50/turn, max +200', 'KWEEK: +50/beurt, max +200'],
      'shd-parry': ['REBOUND: guard pushes back', 'KAATST: dekking duwt terug'],
      'bst-torch': [`TORCH: Boost for ${part<Booster>('bst-torch').burn} heat`, `VUUR: Boost kost ${part<Booster>('bst-torch').burn} hitte`],
      'wpn-skeleton-key': ['ADAPT: least resistance', 'ADAPT: minste weerstand'],
    };
    expect(Object.keys(said).sort()).toEqual([...SEVEN].sort());
    for (const [id, [english, dutch]] of Object.entries(said)) {
      setLanguage('en');
      expect(lines(id), id).toContain(english);
      for (const line of lines(id)) expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(PART_LINE_CHARS);
      setLanguage('nl');
      expect(lines(id), id).toContain(dutch);
      for (const line of lines(id)) expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(PART_LINE_CHARS);
    }
    // The blade with reach does not also say what any other blade says of the boost.
    setLanguage('en');
    expect(lines('wpn-partisan')).not.toContain('MELEE: spends your Boost');
    expect(lines('wpn-arc-blade')).toContain('MELEE: spends your Boost');
    // The Metronome charges, and says so beside what it does besides.
    expect(lines('wpn-metronome')).toContain('CHARGE: fires a turn later');
  });

  test('set beside the part it would replace, its figures compare as any part\'s do', () => {
    const chips = compareParts(CATALOG['gen-breeder'], CATALOG['gen-singularity']).flat().map((chip) => chip.text);
    expect(chips).toContain('OUTPUT -200');
    const jets = compareParts(CATALOG['bst-torch'], CATALOG['bst-phase']).flat().map((chip) => chip.text);
    expect(jets).toContain('BOOST COST -26%');
  });

  test('the Trident beside another salvo: what its three shots do is by how many machines stand, so damage and push are not set side by side', () => {
    const D = STRINGS.partInfo;
    const labels = (mine: string, theirs: string): string[] => compareParts(CATALOG[mine], CATALOG[theirs]).flat().map((chip) => chip.text.split(' ')[0]);
    const trident = part<Weapon>('wpn-trident');
    const hornet = part<Weapon>('wpn-hornet-salvo');
    // A shot of it is less than a shot of the Hornet, and three of them at one machine are more than the Hornet's one:
    // neither "less" nor "more" is the whole of it.
    expect(trident.damage).toBeLessThan(hornet.damage);
    expect(trident.damage * trident.traitPower!).toBeGreaterThan(hornet.damage);
    for (const [mine, theirs] of [['wpn-trident', 'wpn-hornet-salvo'], ['wpn-hornet-salvo', 'wpn-trident'], ['wpn-trident', 'wpn-micro-salvo']]) {
      const said = labels(mine, theirs);
      expect(said, `${mine} beside ${theirs}`).not.toContain(D.damage);
      expect(said, `${mine} beside ${theirs}`).not.toContain(D.impact);
      // What a pull costs and how well it aims are fixed figures: those are what is said, and nothing besides.
      expect(said.filter((label) => !([D.accuracy, D.energy, D.heat, D.weight] as string[]).includes(label)), `${mine} beside ${theirs}`).toEqual([]);
      expect(said.length).toBeGreaterThanOrEqual(3);
    }
    expect(labels('wpn-trident', 'wpn-hornet-salvo')).toEqual([D.energy, D.heat, D.weight]);
    // Two salvos that fire one at each are compared as they always were.
    expect(labels('wpn-hornet-salvo', 'wpn-micro-salvo')).toEqual(expect.arrayContaining([D.damage, D.impact]));
  });
});

describe('a machine carries one prototype', () => {
  /** A frame that carries anything, so that nothing but the count of prototypes is the matter. */
  const HEAVY: Catalog = { ...CATALOG, 'legs-colossus': { ...(CATALOG['legs-colossus'] as FramePart), capacity: 9000 }, 'gen-singularity': { ...(CATALOG['gen-singularity'] as Generator), output: 3000 } };
  const base: Build = { ...ARCHETYPE_BUILDS.bastion.late };
  const SLOT: Record<string, keyof Build> = {
    'wpn-partisan': 'rightHand', 'wpn-metronome': 'rightHand', 'wpn-skeleton-key': 'rightHand', 'wpn-trident': 'shoulder',
    'gen-breeder': 'generator', 'shd-parry': 'leftHand', 'bst-torch': 'booster',
  };
  const fitted = (...ids: string[]): Build => ids.reduce((build, id) => ({ ...build, [SLOT[id]]: id }), base);

  test('the seven are marked as prototypes, and nothing else the shop sells is: no part of the Saker either', () => {
    const marked = SHOP_PARTS.filter((sold) => 'prototype' in sold && sold.prototype === true).map((sold) => sold.id);
    expect(marked.sort()).toEqual([...SEVEN].sort());
    for (const id of SAKER) expect('prototype' in CATALOG[id], id).toBe(false);
    expect(Object.keys(SLOT).sort()).toEqual([...SEVEN].sort());
  });

  test('with none or with one it is a build as any other', () => {
    expect(validatePlayerBuild(base, HEAVY)).toEqual([]);
    expect(prototypesIn(base, HEAVY)).toEqual([]);
    for (const id of SEVEN) {
      expect(validatePlayerBuild(fitted(id), HEAVY), id).toEqual([]);
      expect(prototypesIn(fitted(id), HEAVY), id).toEqual([id]);
    }
  });

  test('with two, whichever two, it may not leave the garage: and that is all that is the matter with it', () => {
    let pairs = 0;
    for (const first of SEVEN) {
      for (const second of SEVEN) {
        if (first >= second || SLOT[first] === SLOT[second]) continue;
        pairs += 1;
        const build = fitted(first, second);
        expect(prototypesIn(build, HEAVY).sort(), `${first} ${second}`).toEqual([first, second].sort());
        expect(validatePlayerBuild(build, HEAVY), `${first} ${second}`).toEqual(['prototypes']);
      }
    }
    // Every pair that goes in two different places: twenty-one pairs of seven, less the three of the right hand's three.
    expect(pairs).toBe(18);
    // Three are no better than two, and what else is wrong with a build is still said.
    expect(validatePlayerBuild(fitted('wpn-partisan', 'wpn-trident', 'gen-breeder'), HEAVY)).toEqual(['prototypes']);
    const light: Build = { ...ARCHETYPE_BUILDS.duellist.late, leftHand: 'wpn-partisan', shoulder: 'wpn-trident' };
    expect(validatePlayerBuild(light, CATALOG).sort()).toEqual(['overweight', 'prototypes']);
  });

  test('the build a class is proposed carries its own and no other, and a Saker counts as none', () => {
    for (const kind of ARCHETYPES) {
      const build = prototypeBuild(kind, ARCHETYPE_BUILDS[kind].late, CATALOG);
      expect(prototypesIn(build, CATALOG), kind).toEqual([PROTOTYPES[kind]]);
      expect(validatePlayerBuild(build, CATALOG), kind).toEqual([]);
    }
    const saker: Build = { ...ARCHETYPE_BUILDS.duellist.late, head: 'head-saker', core: 'core-saker', arms: 'arms-saker', legs: 'legs-saker' };
    expect(prototypesIn(saker, CATALOG)).toEqual([]);
    expect(prototypesIn({ ...saker, leftHand: 'wpn-partisan' }, CATALOG)).toEqual(['wpn-partisan']);
    expect(validatePlayerBuild({ ...saker, leftHand: 'wpn-partisan' }, CATALOG)).toEqual([]);
  });

  test('each of the seven says so on its own card, last, in both languages; no other part does', () => {
    for (const [language, word] of [['en', 'PROTOTYPE: one a machine'], ['nl', 'PROTOTYPE: één per mech']] as const) {
      setLanguage(language);
      for (const id of SEVEN) {
        expect(lines(id).at(-1), id).toBe(word);
        // The garage shows six lines of a part: none of the seven has more.
        expect(lines(id).length, id).toBeLessThanOrEqual(6);
      }
      for (const sold of SHOP_PARTS.filter((other) => !SEVEN.includes(other.id))) expect(partLines(sold), sold.id).not.toContain(word);
    }
    setLanguage('en');
    expect(word(STRINGS.partInfo.prototype)).toBeLessThanOrEqual(PART_LINE_CHARS);
    expect(word(STRINGS_NL.partInfo.prototype)).toBeLessThanOrEqual(word(STRINGS.partInfo.prototype) + 2);
    // What the garage says of a build with two.
    expect([STRINGS.buildErrors.prototypes, STRINGS_NL.buildErrors.prototypes]).toEqual(['One prototype only', 'Maar één prototype']);
    function word(text: string): number { return text.length; }
  });
});

describe('who is sold a prototype', () => {
  test('nobody who has not flown its class on raised terms', () => {
    expect(shelf(fresh()).filter((id) => SEVEN.includes(id))).toEqual([]);
    // Not for the story's end, not for the arena's top, not for a later telling.
    const far = fresh({ cycle: 4, arenaRank: 10, completed: MISSIONS.map((m) => m.id), ranks: Object.fromEntries(MISSIONS.map((m) => [m.id, 'S'])) });
    expect(shelf(far).filter((id) => SEVEN.includes(id))).toEqual([]);
    expect(shelf(fresh({ proved: Object.fromEntries(ARCHETYPES.map((kind) => [kind, PROTOTYPE_AT - 1])) })).filter((id) => SEVEN.includes(id))).toEqual([]);
  });

  test('each class its own, at six', () => {
    for (const kind of ARCHETYPES) {
      const sold = shelf(fresh({ proved: { [kind]: PROTOTYPE_AT } })).filter((id) => SEVEN.includes(id));
      expect(sold, kind).toEqual([PROTOTYPES[kind]]);
      expect(SHOP_UNLOCKS[PROTOTYPES[kind]], kind).toBe(`proved:${kind}`);
    }
    const all = shelf(fresh({ proved: Object.fromEntries(ARCHETYPES.map((kind) => [kind, PROTOTYPE_AT])) })).filter((id) => SEVEN.includes(id));
    expect(all.sort()).toEqual([...SEVEN].sort());
  });

  test('what the shop sold before is sold as before', () => {
    const before = shelf(fresh({ arenaRank: 10, cycle: 2 }));
    const after = shelf(fresh({ arenaRank: 10, cycle: 2, proved: Object.fromEntries(ARCHETYPES.map((kind) => [kind, 9])), raised: [0, 0, 30] }));
    expect(after.filter((id) => !SEVEN.includes(id) && !SAKER.includes(id))).toEqual(before);
  });
});

describe('where none of it is come by', () => {
  const EARNED = [...SEVEN, ...SAKER];
  /** A run after a floor won deep down, where the dearest of everything is on offer. */
  const deep = (build: Build, seed = 1): Run => ({ ...startRun(seed, build), floor: 60 });
  /** The parts on offer after that floor, as the run stands and after an elite with the Quartermaster's Key. */
  const offered = (run: Run, catalog: Catalog): string[] =>
    [...draft(run, catalog), ...draft({ ...run, elite: true, relics: ['key'] }, catalog)].flatMap((offer) => (offer.kind === 'part' ? [offer.part] : []));
  /** The catalogue with one part the only thing for sale anywhere: built to order as it is, or as any part of the market. */
  const alone = (id: string, marked: boolean): Catalog => Object.fromEntries(Object.entries(CATALOG).map(([key, each]) =>
    [key, key === id ? { ...each, bespoke: marked ? true : undefined } : { ...each, vendor: undefined }])) as Catalog;
  /** What a run flies when the part is offered: the Gauntlet's own machine, or for the salvo one with the back to carry it. */
  const { shoulder: _rack, ...heavy } = ARCHETYPE_BUILDS.artillery.late;
  const flying = (id: string): Build => (id === PROTOTYPES.artillery ? heavy : GAUNTLET_BUILD);

  test('the Gauntlet offers none of the seven and no part of the Saker: on no floor of any run', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      for (const floor of [1, 6, 10, 12, 14, 16, 20, 30, 60]) {
        for (const build of [GAUNTLET_BUILD, heavy]) for (const id of offered({ ...startRun(seed, build), floor }, CATALOG)) seen.add(id);
      }
    }
    expect(EARNED.filter((id) => seen.has(id))).toEqual([]);
    // (The floors looked at are deep enough: what was dearest before them is offered down there.)
    expect([...seen].some((id) => id.endsWith('-auditor') || id.endsWith('-sterling'))).toBe(true);
    expect(seen.size).toBeGreaterThan(60);
  });

  test('and what keeps each of them out is that it is built to order: without that it would be offered', () => {
    for (const id of EARNED) {
      const sold = CATALOG[id] as Part & { bespoke?: boolean };
      expect([sold.bespoke, typeof sold.vendor], id).toEqual([true, 'string']);
      const run = deep(flying(id));
      // The only thing for sale, and listed as anything the market sells is: it is what the run is offered.
      expect(offered(run, alone(id, false)), id).toContain(id);
      // Built to order, as it is: no run is offered it, though nothing else is for sale at all.
      for (let seed = 1; seed <= 6; seed++) expect(offered(deep(flying(id), seed), alone(id, true)), `${id} ${seed}`).toEqual([]);
    }
  });
});

describe('the Saker', () => {
  const frame = (id: string): FramePart => CATALOG[id] as FramePart;

  test('is four parts, released head first and core last', () => {
    expect(SAKER).toEqual(['head-saker', 'arms-saker', 'legs-saker', 'core-saker']);
    expect(SAKER.map((id) => frame(id).kind)).toEqual(['head', 'arms', 'legs', 'core']);
    expect(SAKER.map((id) => SHOP_UNLOCKS[id])).toEqual(SAKER_AT.map((n) => `proving:${n}`));
  });

  test('is sold part by part as the raised wins add up, whatever they were flown in', () => {
    const sold = (total: number): string[] => shelf(fresh({ raised: [total, 0, 0] })).filter((id) => SAKER.includes(id));
    expect(sold(14)).toEqual([]);
    expect(sold(15)).toEqual(['head-saker']);
    expect(sold(29)).toEqual(['head-saker']);
    expect(sold(30).sort()).toEqual(['arms-saker', 'head-saker']);
    expect(sold(45).sort()).toEqual(['arms-saker', 'head-saker', 'legs-saker']);
    expect(sold(59).sort()).toEqual(['arms-saker', 'head-saker', 'legs-saker']);
    expect(sold(60).sort()).toEqual([...SAKER].sort());
    // Ruinous counts three: twenty of them are the whole machine.
    expect(shelf(fresh({ raised: [0, 0, 20] })).filter((id) => SAKER.includes(id)).sort()).toEqual([...SAKER].sort());
  });

  test('its core is ready, and no other part of it has a rule', () => {
    expect(frame('core-saker').ready).toBe(true);
    for (const id of SAKER) {
      const { field, poise, heatLimit, buffer, legType } = frame(id);
      expect([field, poise, heatLimit, buffer, legType], id).toEqual([undefined, undefined, undefined, undefined, undefined]);
      expect(frame(id).bespoke, id).toBe(true);
      if (id !== 'core-saker') expect(frame(id).ready, id).toBeUndefined();
    }
    setLanguage('en');
    expect(lines('core-saker')).toContain('READY: Overdrive from start');
    setLanguage('nl');
    expect(lines('core-saker')).toContain('PARAAT: Overdrive bij start');
    for (const line of lines('core-saker')) expect(line.length, line).toBeLessThanOrEqual(PART_LINE_CHARS);
  });

  test('part for part it costs and draws less than a Sovereign, which nothing outdoes in either', () => {
    for (const slot of ['head', 'core', 'arms', 'legs']) {
      expect(frame(`${slot}-saker`).price, slot).toBeLessThan(frame(`${slot}-sovereign`).price);
      expect(frame(`${slot}-saker`).drain, slot).toBeLessThan(frame(`${slot}-sovereign`).drain);
    }
    // And the Shrike keeps the best arms there are for a hand weapon.
    expect(frame('arms-saker').aim).toBeLessThan(frame('arms-shrike').aim!);
  });

  test('is the quickest machine sold, aims best, and is thinner than anything the yard built for a seat', () => {
    const legs = SHOP_PARTS.filter((p): p is FramePart => p.kind === 'legs');
    expect(Math.max(...legs.map((p) => p.mobility ?? 0))).toBe(frame('legs-saker').mobility);
    expect(legs.filter((p) => p.mobility === frame('legs-saker').mobility)).toHaveLength(1);
    const heads = SHOP_PARTS.filter((p): p is FramePart => p.kind === 'head');
    expect(Math.max(...heads.map((p) => p.aim ?? 0))).toBe(frame('head-saker').aim);
    expect(heads.filter((p) => p.aim === frame('head-saker').aim)).toHaveLength(1);
    const armour = (name: string): number => ['head', 'core', 'arms', 'legs'].reduce((sum, slot) => sum + frame(`${slot}-${name}`).ap, 0);
    expect(armour('saker')).toBeLessThan(armour('sovereign'));
    expect(armour('saker')).toBeLessThan(armour('auditor'));
  });

  test('flies as a whole with what a pilot at the end carries', () => {
    const whole = { head: 'head-saker', core: 'core-saker', arms: 'arms-saker', legs: 'legs-saker' };
    const catalog: Catalog = CATALOG;
    expect(validatePlayerBuild({ ...STARTER_BUILD, ...whole, generator: 'gen-tidal' }, catalog)).toEqual([]);
    expect(archetypeOf({ ...STARTER_BUILD, ...whole, generator: 'gen-tidal' }, catalog)).toBe('skirmisher');
  });
});
