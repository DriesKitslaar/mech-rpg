import { chooseAutoPlayerAction, chooseEnemyAction } from '../../src/core/ai';
import {
  DRIVE_MAX, GUARD_IMPACT, STAGGER_ENERGY, activeUnit, applyAction, boostCost, carryFrom, checkAction, coolingOn, createBattle, guardCost, turnEnergyOf,
  type Action, type BattleEvent, type BattleOptions, type BattleState, type UnitState,
} from '../../src/core/battle';
import { boostProfile, impactOf } from '../../src/core/build';
import type { Booster, Build, Catalog, FramePart, FrameSlot, Generator, Shield, Weapon, WeaponSlot } from '../../src/core/types';
import { ENEMIES } from '../../src/content/enemies';
import { CATALOG, DEMO_BUILD } from '../../src/content/parts';

const hit = () => 0;
const END: Action = { type: 'endTurn' };
const BOOST: Action = { type: 'boost' };
const GUARD: Action = { type: 'guard' };
const rifle = CATALOG['wpn-rivet-rifle'] as Weapon;
const made = (id: string, change: Partial<Weapon>): Weapon => ({ ...rifle, id, name: id, ammo: null, costPerShot: 0, ...change });

/** A part for each rule, with round numbers. */
const BREEDER: Generator = { ...(CATALOG['gen-tidal'] as Generator), id: 'gen-t-breeder', name: 'gen-t-breeder', output: 520, ramp: { step: 100, most: 400 } };
const STEADY: Generator = { ...BREEDER, id: 'gen-t-steady', name: 'gen-t-steady', ramp: undefined };
const ANVIL: Shield = { ...(CATALOG['shd-riot'] as Shield), id: 'shd-t-anvil', name: 'shd-t-anvil', rebound: 1 };
const HALF: Shield = { ...ANVIL, id: 'shd-t-half', name: 'shd-t-half', rebound: 0.5 };
const TORCH: Booster = { ...(CATALOG['bst-vector'] as Booster), id: 'bst-t-torch', name: 'bst-t-torch', cost: 0, burn: 24 };
const HAMMER = made('wpn-t-hammer', { damage: 10, energy: 40, heat: 5, impact: 60 });
const TAP = made('wpn-t-tap', { damage: 10, energy: 40, heat: 5, impact: 10 });
const READY_CORE: FramePart = { ...(CATALOG['core-sterling'] as FramePart), id: 'core-t-ready', name: 'core-t-ready', field: undefined, ready: true };
const PARTS: Catalog = { ...CATALOG, ...Object.fromEntries([BREEDER, STEADY, ANVIL, HALF, TORCH, HAMMER, TAP, READY_CORE].map((p) => [p.id, p])) };

const fire = (weapon: WeaponSlot, target = 'enemy-0', part: FrameSlot = 'core'): Action => ({ type: 'fire', weapon, target, part });
const unit = (s: BattleState, id: string): UnitState => s.units.find((u) => u.id === id)!;
const player = (s: BattleState): UnitState => unit(s, 'player');
function toPlayer(s: BattleState): BattleState {
  for (let guard = 0; activeUnit(s).id !== 'player' && s.outcome === 'ongoing' && guard < 20; guard++) s = applyAction(s, END, PARTS);
  return s;
}
const { leftHand: _l, shoulder: _s, ...BARE } = DEMO_BUILD;
function field(build: Partial<Build>, enemies: (string | { id: string; build: Build })[], opts: BattleOptions = {}): BattleState {
  const defs = enemies.map((e) => (typeof e === 'string' ? ENEMIES[e] : { ...ENEMIES[e.id], build: e.build }));
  return toPlayer(createBattle({ ...BARE, ...build }, defs, PARTS, 1, opts));
}
const edit = (s: BattleState, change: (draft: BattleState) => void): BattleState => {
  const copy = structuredClone(s);
  change(copy);
  return copy;
};
const act = (s: BattleState, ...actions: Action[]): BattleState => actions.reduce((state, action) => applyAction(state, action, PARTS, hit), s);
const nextTurn = (s: BattleState): BattleState => toPlayer(applyAction(s, END, PARTS));
const events = <T extends BattleEvent['type']>(s: BattleState, type: T, from = 0): Extract<BattleEvent, { type: T }>[] =>
  s.events.slice(from).filter((e): e is Extract<BattleEvent, { type: T }> => e.type === type);
/** An enemy that cannot be destroyed in the time a test takes, and does nothing to the pilot that matters. */
const lasting = (s: BattleState): BattleState => edit(s, (d) => {
  for (const u of d.units) for (const part of Object.values(u.parts)) { part!.ap = 100000; part!.maxAp = 100000; }
});

describe('a generator that gives more every turn', () => {
  const base = (): number => turnEnergyOf(player(field({ generator: STEADY.id }, ['heavy-mech'])), PARTS);

  test('gives what it is sold at in its first turn, and a step more for every turn its machine has taken, as far as it goes', () => {
    let s = lasting(field({ generator: BREEDER.id }, ['heavy-mech']));
    const got: number[] = [];
    for (let turn = 1; turn <= 7; turn++) {
      got.push(player(s).energy);
      expect(turnEnergyOf(player(s), PARTS), String(turn)).toBe(player(s).energy);
      s = nextTurn(s);
    }
    const first = base();
    expect(got).toEqual([first, first + 100, first + 200, first + 300, first + 400, first + 400, first + 400]);
    expect(player(s).ramp).toBe(400);
  });

  test('a generator without it gives the same every turn', () => {
    let s = lasting(field({ generator: STEADY.id }, ['heavy-mech']));
    for (let turn = 1; turn <= 4; turn++) {
      expect(player(s).energy).toBe(base());
      expect(player(s).ramp).toBe(0);
      s = nextTurn(s);
    }
  });

  test('what it has gained is part of a turn for whatever is a share of one', () => {
    const cold = lasting(field({ generator: BREEDER.id }, ['heavy-mech']));
    const warm = nextTurn(nextTurn(cold));
    expect(turnEnergyOf(player(warm), PARTS)).toBe(turnEnergyOf(player(cold), PARTS) + 200);
    expect(boostCost(player(warm), PARTS)).toBeGreaterThan(boostCost(player(cold), PARTS));
    expect(guardCost(player(warm), PARTS)).toBe(Math.ceil(0.2 * turnEnergyOf(player(warm), PARTS)));
  });

  test('a turn lost to heat is not a turn taken', () => {
    const cold = lasting(field({ generator: BREEDER.id }, ['heavy-mech']));
    // Overheated in its first turn: the second is lost, and the third is the second it takes.
    const hot = edit(cold, (d) => { player(d).overheated = true; });
    const third = nextTurn(hot);
    expect(events(third, 'turnSkipped', hot.events.length).some((e) => e.unit === 'player')).toBe(true);
    expect(player(third).energy).toBe(base() + 100);
  });

  test('every battle begins from cold', () => {
    const warm = nextTurn(nextTurn(lasting(field({ generator: BREEDER.id }, ['heavy-mech']))));
    expect(player(warm).ramp).toBe(200);
    const next = field({ generator: BREEDER.id }, ['heavy-mech'], { carry: carryFrom(warm) });
    expect(player(next).ramp).toBe(0);
    expect(player(next).energy).toBe(base());
  });
});

describe('a shield that pushes back', () => {
  const guarding = (shield: Shield | null, weapon: Weapon = HAMMER): BattleState => {
    const enemy = { id: 'heavy-mech', build: { ...ENEMIES['heavy-mech'].build, ...(shield ? { leftHand: shield.id } : {}) } };
    return edit(lasting(field({ rightHand: weapon.id, leftHand: TAP.id }, [enemy])), (d) => {
      unit(d, 'enemy-0').guarding = true;
      // Room on both bars for what the test pushes them by.
      for (const u of d.units) { u.staggerMax = 1000; u.stagger = 0; }
    });
  };

  test('a hit on it while it guards pushes whoever fired as hard as the hit pushes, not the half a guard lets through', () => {
    const s = guarding(ANVIL);
    const after = act(s, fire('rightHand'));
    expect(impactOf(HAMMER)).toBe(60);
    expect(unit(after, 'enemy-0').stagger).toBe(Math.round(60 * GUARD_IMPACT));
    expect(player(after).stagger).toBe(60);
    expect(events(after, 'rebound', s.events.length)).toEqual([{ type: 'rebound', unit: 'enemy-0', target: 'player', amount: 60 }]);
  });

  test('by the share the shield is sold with', () => {
    const after = act(guarding(HALF), fire('rightHand'));
    expect(player(after).stagger).toBe(30);
    expect(events(after, 'rebound')).toEqual([{ type: 'rebound', unit: 'enemy-0', target: 'player', amount: 30 }]);
  });

  test('by the size of whoever fired: a machine the terms made tougher is pushed as far along its longer bar', () => {
    // Opposition three times as tough stands on a bar three times as long, and what it lands pushes no harder for it.
    const at = (scale: number): { amount: number; bar: number } => {
      let s = lasting(field({ rightHand: TAP.id, leftHand: ANVIL.id }, ['heavy-mech'], { enemyScale: scale }));
      const bar = unit(s, 'enemy-0').staggerMax;
      s = edit(s, (d) => { for (const u of d.units) { u.staggerMax = 100000; u.stagger = 0; } });
      s = applyAction(act(s, GUARD), END, PARTS);
      const from = s.events.length;
      for (let i = 0; i < 12 && activeUnit(s).id !== 'player' && s.outcome === 'ongoing'; i++) s = applyAction(s, chooseEnemyAction(s, PARTS), PARTS, hit);
      return { amount: events(s, 'rebound', from)[0].amount, bar };
    };
    const plain = at(1);
    const ruinous = at(3);
    expect(ruinous.bar).toBe(plain.bar * 3);
    expect(ruinous.amount).toBe(plain.amount * 3);
    // The pilot's own machine is as it was made: what it fires at an enemy's guard comes back as it went.
    expect(player(lasting(field({}, ['heavy-mech'], { enemyScale: 3 }))).mods.toughness).toBe(1);
  });

  test('not when it does not guard, not from a shield without it, and not from a shot that missed', () => {
    const open = edit(guarding(ANVIL), (d) => { unit(d, 'enemy-0').guarding = false; });
    expect(player(act(open, fire('rightHand'))).stagger).toBe(0);
    const plain = guarding(CATALOG['shd-riot'] as Shield);
    expect(player(act(plain, fire('rightHand'))).stagger).toBe(0);
    expect(events(act(plain, fire('rightHand')), 'rebound')).toEqual([]);
    const none = guarding(null);
    expect(player(act(none, fire('rightHand'))).stagger).toBe(0);
    const missed = applyAction(guarding(ANVIL), fire('rightHand'), PARTS, () => 0.999);
    expect(player(missed).stagger).toBe(0);
    expect(events(missed, 'rebound')).toEqual([]);
  });

  test('a machine the hit destroys throws nothing back: a kill is not parried', () => {
    // Its core at the last point of its armour: whatever of the hammer's ten its guard lets through is the end of it.
    const dying = edit(guarding(ANVIL), (d) => { unit(d, 'enemy-0').parts.core!.ap = 1; });
    const after = act(dying, fire('rightHand'));
    expect(unit(after, 'enemy-0').destroyed).toBe(true);
    expect(events(after, 'rebound', dying.events.length)).toEqual([]);
    expect(player(after).stagger).toBe(0);
    // With a point more than the hit takes it stands, and throws the hit back as ever.
    const standing = edit(guarding(ANVIL), (d) => { unit(d, 'enemy-0').parts.core!.ap = HAMMER.damage + 1; });
    const hit = act(standing, fire('rightHand'));
    expect(unit(hit, 'enemy-0').destroyed).toBe(false);
    expect(events(hit, 'rebound', standing.events.length)).toHaveLength(1);
    expect(player(hit).stagger).toBe(60);
  });

  test('a push that fills the firer\'s bar staggers it in its own turn: it fires on, stands staggered, has a weak turn, and recovers', () => {
    const s = edit(guarding(ANVIL), (d) => { player(d).staggerMax = 60; });
    const struck = act(s, fire('rightHand'));
    const said = struck.events.slice(s.events.length).map((e) => e.type);
    // The push is said, and then what it did.
    expect(said.indexOf('rebound')).toBeGreaterThanOrEqual(0);
    expect(said.indexOf('stagger')).toBeGreaterThan(said.indexOf('rebound'));
    expect(player(struck).staggered).toBe(2);
    // It is still the pilot's turn, and what else it carries can still be fired.
    expect(activeUnit(struck).id).toBe('player');
    expect(checkAction(struck, fire('leftHand'), PARTS)).toBeNull();
    // Staggered, it is pushed no further: a second hit on the guard says nothing.
    const again = act(struck, fire('leftHand'));
    expect(events(again, 'rebound', struck.events.length)).toEqual([]);
    expect(events(again, 'stagger', struck.events.length)).toEqual([]);
    // Its next turn is the weak one, and the one after it has recovered.
    const weak = nextTurn(again);
    expect(player(weak).staggered).toBe(1);
    expect(player(weak).energy).toBe(Math.floor(turnEnergyOf(player(weak), PARTS) * STAGGER_ENERGY));
    const steady = nextTurn(weak);
    expect(player(steady).staggered).toBe(0);
    expect(events(steady, 'recover', weak.events.length).some((e) => e.unit === 'player')).toBe(true);
  });

  test('a firer under Iron Skin is not pushed, and nothing is said of it', () => {
    const s = edit(guarding(ANVIL), (d) => { player(d).ironSkin = true; });
    const after = act(s, fire('rightHand'));
    expect(player(after).stagger).toBe(0);
    expect(events(after, 'rebound')).toEqual([]);
  });

  test('it takes no armour off anybody', () => {
    const s = guarding(ANVIL);
    const armour = (state: BattleState): number => Object.values(player(state).parts).reduce((sum, part) => sum + part!.ap, 0);
    expect(armour(act(s, fire('rightHand')))).toBe(armour(s));
  });

  test('an enemy that fires on the pilot\'s guard is pushed by its own shot', () => {
    // The pilot guards behind the shield and ends the turn: whatever the enemy lands comes back at it.
    let s = edit(lasting(field({ rightHand: TAP.id, leftHand: ANVIL.id }, ['heavy-mech'])), (d) => { for (const u of d.units) { u.staggerMax = 100000; u.stagger = 0; } });
    s = applyAction(act(s, GUARD), END, PARTS);
    const from = s.events.length;
    for (let i = 0; i < 12 && activeUnit(s).id !== 'player' && s.outcome === 'ongoing'; i++) s = applyAction(s, chooseEnemyAction(s, PARTS), PARTS, hit);
    const pushes = events(s, 'rebound', from);
    expect(pushes.length).toBeGreaterThan(0);
    expect(pushes.every((e) => e.unit === 'player' && e.target === 'enemy-0' && e.amount > 0)).toBe(true);
    expect(unit(s, 'enemy-0').stagger).toBeGreaterThan(0);
  });
});

describe('a boost paid for in heat', () => {
  test('takes no energy and adds its heat', () => {
    const s = field({ booster: TORCH.id }, ['heavy-mech']);
    expect(boostProfile(player(s).build, PARTS).burn).toBe(24);
    expect(boostProfile({ ...player(s).build, booster: 'bst-vector' }, PARTS).burn).toBe(0);
    expect(boostCost(player(s), PARTS)).toBe(0);
    const after = act(s, BOOST);
    expect(player(after).energy).toBe(player(s).energy);
    expect(player(after).heat).toBe(player(s).heat + 24);
    expect(player(after).boosted).toBe(true);
  });

  test('is there for a machine with no energy left at all', () => {
    const empty = edit(field({ booster: TORCH.id }, ['heavy-mech']), (d) => { player(d).energy = 0; });
    expect(checkAction(empty, BOOST, PARTS)).toBeNull();
    const usual = edit(field({ booster: 'bst-vector' }, ['heavy-mech']), (d) => { player(d).energy = 0; });
    expect(checkAction(usual, BOOST, PARTS)).toBe('noEnergy');
  });

  test('overheats a machine it takes past its limit, as a shot would', () => {
    const hot = edit(field({ booster: TORCH.id }, ['heavy-mech']), (d) => { player(d).heat = 80; });
    const after = act(hot, BOOST);
    expect(player(after).heat).toBe(104);
    expect(player(after).overheated).toBe(true);
    expect(events(after, 'overheat', hot.events.length)).toEqual([{ type: 'overheat', unit: 'player' }]);
    // At the limit itself it is not past it.
    const edge = act(edit(hot, (d) => { player(d).heat = 76; }), BOOST);
    expect(player(edge).overheated).toBe(false);
  });

  test('a booster without it heats nothing', () => {
    const s = field({ booster: 'bst-vector' }, ['heavy-mech']);
    expect(player(act(s, BOOST)).heat).toBe(player(s).heat);
  });

  test('the automatic player does not boost into an overheat', () => {
    const turn = (heat: number): Action['type'][] => {
      let s = edit(lasting(field({ booster: TORCH.id, rightHand: TAP.id }, ['heavy-mech'])), (d) => { player(d).heat = heat; });
      const done: Action['type'][] = [];
      for (let i = 0; i < 8 && activeUnit(s).id === 'player' && s.outcome === 'ongoing'; i++) {
        const action = chooseAutoPlayerAction(s, PARTS);
        done.push(action.type);
        s = applyAction(s, action, PARTS, hit);
      }
      expect(player(s).overheated, String(heat)).toBe(false);
      return done;
    };
    // With room for it, the boost is taken; near the limit it is left (the heat of the rifle is counted before it).
    expect(turn(0)).toContain('boost');
    expect(turn(90)).not.toContain('boost');
    // To the degree: a boost that brings the machine to its limit and not past it is still made (the rifle's five and
    // the jets' twenty-four on seventy-one are a hundred), and one degree warmer it is not.
    expect(player(field({ booster: TORCH.id }, ['heavy-mech'])).heatLimit).toBe(100);
    expect(TAP.heat + TORCH.burn!).toBe(29);
    expect(turn(71)).toContain('boost');
    expect(turn(72)).not.toContain('boost');
  });

  test('an enemy that darts in and out does not boost into one either', () => {
    // A light machine that darts, on the jets, with one cool weapon: at whatever heat it is held, it can always fire.
    const light = ENEMIES['light-mech'];
    expect(light.ai).toBe('skirmisher');
    const { leftHand: _left, shoulder: _shoulder, ...frame } = light.build;
    const def = { ...light, build: { ...frame, booster: TORCH.id, rightHand: TAP.id } };
    /** What it does over nine rounds, held at a heat as each of its choices is made. */
    const darts = (held: number): Action['type'][] => {
      let s = lasting(createBattle(BARE, [def], PARTS, 1));
      const done: Action['type'][] = [];
      for (let i = 0; i < 300 && s.outcome === 'ongoing' && s.round <= 9; i++) {
        if (activeUnit(s).side === 'player') { s = applyAction(s, END, PARTS); continue; }
        s = edit(s, (d) => { unit(d, 'enemy-0').heat = held; unit(d, 'enemy-0').overheated = false; });
        const action = chooseEnemyAction(s, PARTS);
        done.push(action.type);
        s = applyAction(s, action, PARTS, hit);
        expect(unit(s, 'enemy-0').overheated, `at ${held}, round ${s.round}`).toBe(false);
      }
      return done;
    };
    // With room for the jets' twenty-four it darts, as it would on any jets.
    expect(darts(60)).toContain('boost');
    // Near its limit it still fires (the rifle's five fit), and does not dart: the boost would take it past.
    const hot = darts(90);
    expect(hot).toContain('fire');
    expect(hot).not.toContain('boost');
  });

  describe('a machine with a blade that has to close in', () => {
    // A light machine with one ordinary blade (fourteen heat a swing), and the pilot's own machine with one.
    const light = ENEMIES['light-mech'];
    const { leftHand: _left, shoulder: _shoulder, ...frame } = light.build;
    const edge = CATALOG['wpn-enemy-edge'] as Weapon;
    const arc = CATALOG['wpn-arc-blade'] as Weapon;
    type Tune = (u: UnitState) => void;
    /** What the enemy does with a turn it begins at a heat. */
    const enemyTurn = (booster: string | undefined, heat: number, tune: Tune = () => undefined): Action['type'][] => {
      const def = { ...light, build: { ...frame, rightHand: edge.id, ...(booster ? { booster } : {}) } };
      let s = lasting(createBattle(BARE, [def], PARTS, 1));
      for (let i = 0; i < 20 && activeUnit(s).side === 'player'; i++) s = applyAction(s, END, PARTS);
      s = edit(s, (d) => { unit(d, 'enemy-0').heat = heat; tune(unit(d, 'enemy-0')); });
      const done: Action['type'][] = [];
      for (let i = 0; i < 8 && activeUnit(s).id === 'enemy-0' && s.outcome === 'ongoing'; i++) {
        const action = chooseEnemyAction(s, PARTS);
        done.push(action.type);
        s = applyAction(s, action, PARTS, hit);
      }
      expect(unit(s, 'enemy-0').overheated, `${booster} at ${heat}`).toBe(false);
      return done;
    };
    /** What the game's own pilot does with one: alone in its hands, or with something else in the other. */
    const autoTurn = (booster: string, heat: number, tune: Tune = () => undefined, leftHand?: string): Action['type'][] => {
      let s = edit(lasting(field({ booster, rightHand: arc.id, ...(leftHand ? { leftHand } : {}) }, ['heavy-mech'])), (d) => { player(d).heat = heat; tune(player(d)); });
      const done: Action['type'][] = [];
      for (let i = 0; i < 8 && activeUnit(s).id === 'player' && s.outcome === 'ongoing'; i++) {
        const action = chooseAutoPlayerAction(s, PARTS);
        done.push(action.type);
        s = applyAction(s, action, PARTS, hit);
      }
      expect(player(s).overheated, `${booster} at ${heat}`).toBe(false);
      return done;
    };

    test('what is flown: a blade that closes in, fourteen heat a swing, under a limit of a hundred', () => {
      expect([edge.melee, edge.reach, edge.heat]).toEqual([true, undefined, 14]);
      expect([arc.melee, arc.reach, arc.heat]).toEqual([true, undefined, 14]);
      expect(player(field({ booster: TORCH.id, rightHand: arc.id }, ['heavy-mech'])).heatLimit).toBe(100);
    });

    test('on the jets that burn it boosts in while the boost fits under its limit: to the degree', () => {
      for (const turn of [enemyTurn, autoTurn]) {
        // Cold: in, and the swing.
        expect(turn(TORCH.id, 0).slice(0, 2)).toEqual(['boost', 'fire']);
        // The jets' twenty-four on seventy-six are a hundred, which is not past it: in, a vent for the swing, the swing.
        expect(turn(TORCH.id, 76).slice(0, 3)).toEqual(['boost', 'cool', 'fire']);
      }
    });

    test('a degree warmer it vents first, and then closes in and swings: the turn is not wasted', () => {
      for (const turn of [enemyTurn, autoTurn]) expect(turn(TORCH.id, 77).slice(0, 3)).toEqual(['cool', 'boost', 'fire']);
    });

    test('it vents for the blade only where the vent makes room for the boost and the swing both: to the degree', () => {
      // Both machines vent twenty-five. Eighty-seven less that, the jets' twenty-four and the swing's fourteen are a hundred.
      const cooled = (s: BattleState, id: string): number => coolingOn(s, unit(s, id), PARTS);
      expect(cooled(field({ booster: TORCH.id, rightHand: arc.id }, ['heavy-mech']), 'player')).toBe(25);
      expect(cooled(createBattle(BARE, [{ ...light, build: { ...frame, rightHand: edge.id, booster: TORCH.id } }], PARTS, 1), 'enemy-0')).toBe(25);
      for (const turn of [enemyTurn, autoTurn]) {
        expect(turn(TORCH.id, 87).slice(0, 3)).toEqual(['cool', 'boost', 'fire']);
        // A degree more and the swing would not fit after the one vent: the vent is not spent on jets no swing can
        // follow, and no heat is taken for a boost that brings the blade nowhere.
        for (const heat of [88, 100, 130]) {
          const done = turn(TORCH.id, heat);
          expect(done, String(heat)).not.toContain('cool');
          expect(done, String(heat)).not.toContain('boost');
          expect(done, String(heat)).not.toContain('fire');
        }
      }
    });

    test('too hot to close in, a machine that carries something else fires that, as it did before there was a vent for the blade', () => {
      // A blade and a rifle of five heat, at eighty-eight: the rifle fits, and nothing of the turn is spent on the blade.
      const done = autoTurn(TORCH.id, 88, undefined, TAP.id);
      expect(done[0]).toBe('fire');
      expect(done).not.toContain('cool');
      expect(done).not.toContain('boost');
      // (And where the vent does make the room it is the blade's turn: the vent, the boost, the swing.)
      expect(autoTurn(TORCH.id, 87, undefined, TAP.id).slice(0, 3)).toEqual(['cool', 'boost', 'fire']);
    });

    test('with its vent already spent it does not boost into an overheat, and does not swing from where it stands', () => {
      for (const turn of [enemyTurn, autoTurn]) {
        const done = turn(TORCH.id, 77, (u) => { u.usedCool = true; });
        expect(done).not.toContain('boost');
        expect(done).not.toContain('fire');
        expect(done).not.toContain('cool');
      }
    });

    test('with no energy for the vent and the swing both, it does not vent for a swing it could not make', () => {
      // The pilot's machine with exactly the blade's energy: enough to swing, not enough to vent first.
      const short: Tune = (u) => { u.energy = arc.energy; };
      // (Where the boost and the swing fit under the limit with no vent at all, that energy is enough.)
      expect(autoTurn(TORCH.id, 62, short).slice(0, 2)).toEqual(['boost', 'fire']);
      expect(autoTurn(TORCH.id, 77, short)).not.toContain('cool');
      expect(autoTurn(TORCH.id, 77, short)).not.toContain('boost');
    });

    test('on ordinary jets nothing is changed, however hot the machine is: it boosts in as it always did', () => {
      expect(enemyTurn(undefined, 0).slice(0, 2)).toEqual(['boost', 'fire']);
      expect(enemyTurn(undefined, 77).slice(0, 2)).toEqual(['boost', 'fire']);
      expect(enemyTurn(undefined, 130).slice(0, 2)).toEqual(['boost', 'cool']);
      expect(autoTurn('bst-vector', 0).slice(0, 2)).toEqual(['boost', 'fire']);
      expect(autoTurn('bst-vector', 77).slice(0, 2)).toEqual(['boost', 'fire']);
      expect(autoTurn('bst-vector', 130).slice(0, 2)).toEqual(['boost', 'cool']);
    });
  });

  test('a machine on ordinary jets takes the stance it always took, however hot it is', () => {
    // The pilot fired past the limit by hand, has vented once, and leaves the rest of the turn to the game: what is
    // left to choose is the stance.
    const stance = (booster: string, heat: number): Action['type'] => chooseAutoPlayerAction(edit(lasting(field({ booster, rightHand: TAP.id }, ['heavy-mech'])), (d) => {
      const me = player(d);
      me.heat = heat;
      me.overheated = heat > me.heatLimit;
      me.usedCool = true;
      me.fired = ['rightHand'];
    }), PARTS).type;
    for (const heat of [0, 76, 77, 100, 101, 130]) expect(stance('bst-vector', heat), String(heat)).toBe('boost');
    // On the jets that burn the same turn ends with a boost only where the boost fits.
    expect([0, 76, 77, 130].map((heat) => stance(TORCH.id, heat))).toEqual(['boost', 'boost', 'guard', 'guard']);
  });
});

describe('a core that is ready', () => {
  const ready = { core: READY_CORE.id };

  test('opens every battle with the Overdrive ready, for a pilot who has one', () => {
    for (const overdrive of ['iron-skin', 'deadeye', 'second-wind'] as const) {
      const s = field(ready, ['heavy-mech'], { overdrive });
      expect(player(s).drive, overdrive).toBe(DRIVE_MAX);
    }
    const s = field(ready, ['heavy-mech'], { overdrive: 'iron-skin' });
    expect(checkAction(s, { type: 'overdrive' }, PARTS)).toBeNull();
    // Second Wind gives a turn back: there has to be something of the turn spent.
    const wind = field(ready, ['heavy-mech'], { overdrive: 'second-wind' });
    expect(checkAction(wind, { type: 'overdrive' }, PARTS)).toBe('nothingSpent');
  });

  test('gives nothing to a pilot who has no Overdrive', () => {
    expect(player(field(ready, ['heavy-mech'])).drive).toBe(0);
  });

  test('is full again as the next battle of a contract opens, whatever was carried', () => {
    const first = field(ready, ['heavy-mech'], { overdrive: 'iron-skin' });
    const spent = act(first, { type: 'overdrive' });
    expect(player(spent).drive).toBe(0);
    const second = field(ready, ['heavy-mech'], { overdrive: 'iron-skin', carry: carryFrom(spent) });
    expect(player(second).drive).toBe(DRIVE_MAX);
  });

  test('any other core opens as it always did', () => {
    expect(player(field({}, ['heavy-mech'], { overdrive: 'iron-skin' })).drive).toBe(0);
    expect(player(field({}, ['heavy-mech'], { overdrive: 'iron-skin', drive: 40 })).drive).toBe(40);
  });
});
