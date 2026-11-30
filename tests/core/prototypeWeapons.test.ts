import { chooseAutoPlayerAction, chooseEnemyAction } from '../../src/core/ai';
import {
  activeUnit, applyAction, checkAction, createBattle, previewShot, salvoShots,
  type Action, type BattleEvent, type BattleOptions, type BattleState, type UnitState,
} from '../../src/core/battle';
import { archetypeOf } from '../../src/core/archetype';
import { computeBuildStats, validatePlayerBuild } from '../../src/core/build';
import { checkSell, newGame, type GameState } from '../../src/core/game';
import type { Build, Catalog, FramePart, FrameSlot, Generator, Weapon, WeaponSlot } from '../../src/core/types';
import { ENEMIES } from '../../src/content/enemies';
import { CATALOG, DEMO_BUILD } from '../../src/content/parts';

const hit = () => 0;
const END: Action = { type: 'endTurn' };
const BOOST: Action = { type: 'boost' };
const rifle = CATALOG['wpn-rivet-rifle'] as Weapon;
const made = (id: string, change: Partial<Weapon>): Weapon => ({ ...rifle, id, name: id, ammo: null, costPerShot: 0, ...change });

/** One weapon for each rule, with round numbers: what the rules do is tested apart from what the yard sells. */
const BLADE = made('wpn-t-blade', { melee: true, damage: 60, energy: 60, heat: 5 });
const REACH = made('wpn-t-reach', { melee: true, reach: true, damage: 60, energy: 60, heat: 5 });
const CHARGER = made('wpn-t-charger', { charge: true, damage: 90, energy: 100, heat: 10 });
const RAPID = made('wpn-t-rapid', { charge: true, rapid: true, damage: 90, energy: 100, heat: 10 });
const SALVO = made('wpn-t-salvo', { mount: 'shoulder', trait: 'salvo', damageType: 'explosive', damage: 20, energy: 60, heat: 5 });
const TRIDENT = made('wpn-t-trident', { mount: 'shoulder', trait: 'salvo', traitPower: 3, damageType: 'explosive', damage: 20, energy: 60, heat: 5 });
const ADAPT = made('wpn-t-adapt', { trait: 'adapt', damage: 50 });
const PLAIN = made('wpn-t-plain', { damage: 50 });
const BLAST = made('wpn-t-blast', { damage: 50, damageType: 'explosive' });
const RULES: Catalog = { ...CATALOG, ...Object.fromEntries([BLADE, REACH, CHARGER, RAPID, SALVO, TRIDENT, ADAPT, PLAIN, BLAST].map((w) => [w.id, w])) };

const fire = (weapon: WeaponSlot, target = 'enemy-0', part: FrameSlot = 'core'): Action => ({ type: 'fire', weapon, target, part });
const charge = (weapon: WeaponSlot): Action => ({ type: 'charge', weapon });
const unit = (s: BattleState, id: string): UnitState => s.units.find((u) => u.id === id)!;
const player = (s: BattleState): UnitState => unit(s, 'player');
function toPlayer(s: BattleState): BattleState {
  for (let guard = 0; activeUnit(s).id !== 'player' && s.outcome === 'ongoing' && guard < 20; guard++) s = applyAction(s, END, RULES);
  return s;
}
/** A battle with the given weapons, at the pilot's turn. */
function field(build: Partial<Build>, enemyIds: string[], opts: BattleOptions = {}): BattleState {
  const { leftHand: _l, shoulder: _s, ...bare } = DEMO_BUILD;
  return toPlayer(createBattle({ ...bare, ...build }, enemyIds.map((id) => ENEMIES[id]), RULES, 1, opts));
}
const edit = (s: BattleState, change: (draft: BattleState) => void): BattleState => {
  const copy = structuredClone(s);
  change(copy);
  return copy;
};
const act = (s: BattleState, ...actions: Action[]): BattleState => actions.reduce((state, action) => applyAction(state, action, RULES, hit), s);
const nextTurn = (s: BattleState): BattleState => toPlayer(applyAction(s, END, RULES));
const refusal = (s: BattleState, action: Action) => checkAction(s, action, RULES);
type Shot = Extract<BattleEvent, { type: 'shot' }>;
const shots = (s: BattleState, from = 0): Shot[] => s.events.slice(from).filter((e): e is Shot => e.type === 'shot');
/** Enough energy for anything, so that a test of one rule is not a test of the generator. */
const flush = (s: BattleState): BattleState => edit(s, (d) => { player(d).energy = 2000; });

describe('a blade with reach', () => {
  test('strikes in a turn that began with no boost, where any other blade asks for one', () => {
    const plain = flush(field({ rightHand: BLADE.id }, ['heavy-mech']));
    expect(refusal(plain, fire('rightHand'))).toBe('needsBoost');
    const reach = flush(field({ rightHand: REACH.id }, ['heavy-mech']));
    expect(refusal(reach, fire('rightHand'))).toBeNull();
    const struck = act(reach, fire('rightHand'));
    expect(shots(struck, reach.events.length)).toEqual([expect.objectContaining({ weapon: 'rightHand', hit: true })]);
    expect(player(struck).usedBoost).toBe(false);
    // It is fired once a turn, as any weapon is.
    expect(refusal(struck, fire('rightHand'))).toBe('alreadyFired');
  });

  test('gives up no boost: the machine that boosted still dodges after it has struck', () => {
    const plain = act(flush(field({ rightHand: BLADE.id }, ['heavy-mech'])), BOOST);
    expect(player(plain).boosted).toBe(true);
    expect(player(act(plain, fire('rightHand'))).boosted).toBe(false);
    const reach = act(flush(field({ rightHand: REACH.id }, ['heavy-mech'])), BOOST);
    expect(player(act(reach, fire('rightHand'))).boosted).toBe(true);
  });

  test('may be struck from behind a guard, which no other blade can be', () => {
    const guarded = act(flush(field({ rightHand: REACH.id }, ['heavy-mech'])), { type: 'guard' });
    expect(refusal(guarded, fire('rightHand'))).toBeNull();
    expect(player(act(guarded, fire('rightHand'))).guarding).toBe(true);
    const plain = act(flush(field({ rightHand: BLADE.id }, ['heavy-mech'])), { type: 'guard' });
    expect(refusal(plain, fire('rightHand'))).toBe('needsBoost');
  });

  test('is not one of the blades poised arms keep their boost through', () => {
    const poised = { arms: 'arms-shrike' };
    // Two ordinary blades on poised arms: the first keeps the boost, the second gives it up.
    const two = act(flush(field({ ...poised, rightHand: BLADE.id, leftHand: BLADE.id }, ['heavy-mech'])), BOOST, fire('rightHand'));
    expect(player(two).boosted).toBe(true);
    expect(player(act(two, fire('leftHand'))).boosted).toBe(false);
    // A blade with reach beside an ordinary one, in either order: the ordinary one is still the first to strike.
    const reachFirst = act(flush(field({ ...poised, rightHand: REACH.id, leftHand: BLADE.id }, ['heavy-mech'])), BOOST, fire('rightHand'), fire('leftHand'));
    expect(player(reachFirst).boosted).toBe(true);
    const reachLast = act(flush(field({ ...poised, rightHand: BLADE.id, leftHand: REACH.id }, ['heavy-mech'])), BOOST, fire('rightHand'), fire('leftHand'));
    expect(player(reachLast).boosted).toBe(true);
  });

  test('is a blade for what a machine is called', () => {
    expect(archetypeOf({ ...DEMO_BUILD, rightHand: REACH.id }, RULES)).toBe('duellist');
  });

  test('is a weapon on legs that cannot boost, where any other blade is none', () => {
    const { leftHand: _l, shoulder: _s, ...bare } = DEMO_BUILD;
    const tracked = { ...bare, legs: 'legs-crawler', generator: 'gen-tidal' };
    expect(validatePlayerBuild({ ...tracked, rightHand: BLADE.id }, RULES)).toEqual(['noWeapon']);
    expect(validatePlayerBuild({ ...tracked, rightHand: REACH.id }, RULES)).toEqual([]);
    // And it asks only for its own energy: no boost has to be paid for beside it.
    const starved: Catalog = { ...RULES, 'gen-t-small': { ...(RULES['gen-kd1'] as Generator), id: 'gen-t-small', output: 0 } };
    const drain = computeBuildStats({ ...bare, generator: 'gen-kd1', rightHand: REACH.id }, RULES).turnEnergy - (RULES['gen-kd1'] as Generator).output;
    const just = { ...starved, 'gen-t-small': { ...(starved['gen-t-small'] as Generator), output: REACH.energy - drain } };
    expect(validatePlayerBuild({ ...bare, generator: 'gen-t-small', rightHand: REACH.id }, just)).toEqual([]);
    expect(validatePlayerBuild({ ...bare, generator: 'gen-t-small', rightHand: BLADE.id }, just)).toEqual(['insufficientEnergy']);
  });

  test('is a gun for the rule that a pilot keeps one: it may be the last weapon owned', () => {
    const owning = (ids: string[]): GameState => ({ ...newGame(RULES, DEMO_BUILD), inventory: Object.fromEntries(ids.map((id) => [id, 1])) });
    // A pilot who owns a rifle and an ordinary blade may not sell the rifle: the blade is no weapon on every legs.
    // (A rifle that is not the one fitted: what is fitted is not for sale at all.)
    expect(checkSell(owning([PLAIN.id, BLADE.id]), PLAIN.id, RULES)).toBe('lastWeapon');
    // With a blade that has reach the rifle may go.
    expect(checkSell(owning([PLAIN.id, REACH.id]), PLAIN.id, RULES)).toBeNull();
    // And the blade with reach is then the one that may not.
    expect(checkSell(owning([REACH.id, BLADE.id]), REACH.id, RULES)).toBe('lastWeapon');
  });
});

describe('a rapid weapon', () => {
  test('is charged like any other: it pays, and waits a turn', () => {
    const cold = field({ rightHand: RAPID.id }, ['heavy-mech']);
    expect(refusal(cold, fire('rightHand'))).toBe('notCharged');
    const before = player(cold).energy;
    const charged = act(cold, charge('rightHand'));
    expect(player(charged).energy).toBe(before - RAPID.energy);
    expect(refusal(charged, fire('rightHand'))).toBe('alreadyFired');
    expect(refusal(charged, charge('rightHand'))).toBe('alreadyUsed');
  });

  test('may be charged again in the turn it has fired, where any other waits for the next', () => {
    const ordinary = act(nextTurn(act(field({ rightHand: CHARGER.id }, ['heavy-mech']), charge('rightHand'))), fire('rightHand'));
    expect(refusal(ordinary, charge('rightHand'))).toBe('alreadyFired');
    const rapid = act(nextTurn(act(field({ rightHand: RAPID.id }, ['heavy-mech']), charge('rightHand'))), fire('rightHand'));
    expect(refusal(rapid, charge('rightHand'))).toBeNull();
    const again = act(rapid, charge('rightHand'));
    // Charged for the next turn: it is not fired twice in this one.
    expect(player(again).charged).toEqual(['rightHand']);
    expect(refusal(again, fire('rightHand'))).toBe('alreadyFired');
    expect(refusal(again, charge('rightHand'))).toBe('alreadyUsed');
    expect(refusal(nextTurn(again), fire('rightHand'))).toBeNull();
  });

  test('so it fires every turn after its first, where another fires every other', () => {
    const turns = (weapon: Weapon): number[] => {
      let s = edit(field({ rightHand: weapon.id }, ['heavy-mech']), (d) => { unit(d, 'enemy-0').parts.core!.ap = 100000; unit(d, 'enemy-0').parts.core!.maxAp = 100000; });
      const fired: number[] = [];
      for (let turn = 1; turn <= 6; turn++) {
        s = flush(s);
        if (refusal(s, fire('rightHand')) === null) { s = act(s, fire('rightHand')); fired.push(turn); }
        if (refusal(s, charge('rightHand')) === null) s = act(s, charge('rightHand'));
        s = nextTurn(s);
      }
      return fired;
    };
    expect(turns(CHARGER)).toEqual([2, 4, 6]);
    expect(turns(RAPID)).toEqual([2, 3, 4, 5, 6]);
  });
});

describe('a salvo of three', () => {
  const targets = (s: BattleState, from: number): string[] => shots(s, from).map((shot) => `${shot.target}:${shot.part}`);

  test('is one shot at each of three enemies', () => {
    const s = flush(field({ rightHand: PLAIN.id, shoulder: TRIDENT.id }, ['heavy-mech', 'heavy-mech', 'heavy-mech']));
    expect(previewShot(s, 'player', 'shoulder', 'enemy-1', 'legs', RULES).shots).toBe(1);
    expect(targets(act(s, fire('shoulder', 'enemy-1', 'legs')), s.events.length)).toEqual(['enemy-1:legs', 'enemy-0:core', 'enemy-2:core']);
  });

  test('is two at the target and one at the other, against two', () => {
    const s = flush(field({ rightHand: PLAIN.id, shoulder: TRIDENT.id }, ['heavy-mech', 'heavy-mech']));
    expect(previewShot(s, 'player', 'shoulder', 'enemy-1', 'legs', RULES).shots).toBe(2);
    expect(targets(act(s, fire('shoulder', 'enemy-1', 'legs')), s.events.length)).toEqual(['enemy-1:legs', 'enemy-1:legs', 'enemy-0:core']);
  });

  test('is three at a machine that stands alone', () => {
    const s = flush(field({ rightHand: PLAIN.id, shoulder: TRIDENT.id }, ['heavy-mech']));
    expect(previewShot(s, 'player', 'shoulder', 'enemy-0', 'core', RULES).shots).toBe(3);
    expect(targets(act(s, fire('shoulder')), s.events.length)).toEqual(['enemy-0:core', 'enemy-0:core', 'enemy-0:core']);
    expect(salvoShots(s, player(s), TRIDENT, unit(s, 'enemy-0'))).toBe(3);
  });

  test('against four the target still takes its one: a salvo goes to every machine, however many stand', () => {
    const s = flush(field({ rightHand: PLAIN.id, shoulder: TRIDENT.id }, ['heavy-mech', 'heavy-mech', 'heavy-mech', 'heavy-mech']));
    expect(s.units.filter((u) => u.side === 'enemy' && !u.destroyed)).toHaveLength(4);
    expect(salvoShots(s, player(s), TRIDENT, unit(s, 'enemy-3'))).toBe(1);
    expect(previewShot(s, 'player', 'shoulder', 'enemy-3', 'legs', RULES).shots).toBe(1);
    expect(targets(act(s, fire('shoulder', 'enemy-3', 'legs')), s.events.length)).toEqual(['enemy-3:legs', 'enemy-0:core', 'enemy-1:core', 'enemy-2:core']);
  });

  test('counts only what still stands', () => {
    const s = edit(flush(field({ rightHand: PLAIN.id, shoulder: TRIDENT.id }, ['heavy-mech', 'heavy-mech', 'heavy-mech'])), (d) => { unit(d, 'enemy-2').destroyed = true; });
    expect(previewShot(s, 'player', 'shoulder', 'enemy-0', 'core', RULES).shots).toBe(2);
    expect(targets(act(s, fire('shoulder')), s.events.length)).toEqual(['enemy-0:core', 'enemy-0:core', 'enemy-1:core']);
  });

  test('stops firing at a target the salvo itself has destroyed', () => {
    const s = edit(flush(field({ rightHand: PLAIN.id, shoulder: TRIDENT.id }, ['heavy-mech'], { closed: true })), (d) => { unit(d, 'enemy-0').parts.core!.ap = 1; });
    const after = act(s, fire('shoulder'));
    expect(shots(after, s.events.length)).toHaveLength(1);
    expect(after.outcome).toBe('victory');
  });

  test('a salvo with no such power is the salvo there always was', () => {
    for (const enemies of [['heavy-mech'], ['heavy-mech', 'heavy-mech'], ['heavy-mech', 'heavy-mech', 'heavy-mech']]) {
      const s = flush(field({ rightHand: PLAIN.id, shoulder: SALVO.id }, enemies));
      expect(previewShot(s, 'player', 'shoulder', 'enemy-0', 'core', RULES).shots, String(enemies.length)).toBe(1);
      expect(shots(act(s, fire('shoulder')), s.events.length), String(enemies.length)).toHaveLength(enemies.length);
      expect(salvoShots(s, player(s), SALVO, unit(s, 'enemy-0'))).toBe(1);
    }
    // And a weapon that is no salvo fires what its kind fires.
    const s = flush(field({ rightHand: PLAIN.id }, ['heavy-mech']));
    expect(salvoShots(s, player(s), PLAIN, unit(s, 'enemy-0'))).toBe(1);
  });
});

describe('a weapon that adapts', () => {
  const resistOf = (s: BattleState, id: string, part: FrameSlot): FramePart['resist'] => (RULES[unit(s, id).build[part]!] as FramePart).resist;
  const damageOf = (weapon: Weapon, enemy: string, part: FrameSlot = 'core'): number => {
    const s = flush(field({ rightHand: weapon.id }, [enemy]));
    return previewShot(s, 'player', 'rightHand', 'enemy-0', part, RULES).damage;
  };

  test('is cut by the least of what the part it hits resists', () => {
    // A tank shrugs off bullets and has no answer to explosives: an adapting rifle strikes it as a blast would.
    const s = flush(field({ rightHand: ADAPT.id }, ['tank']));
    const hull = resistOf(s, 'enemy-0', 'core');
    expect(hull.kinetic).toBeGreaterThan(hull.explosive);
    const least = Math.min(hull.kinetic, hull.energy, hull.explosive);
    expect(damageOf(ADAPT, 'tank')).toBe(Math.max(1, Math.round(ADAPT.damage * (1 - least))));
    expect(damageOf(ADAPT, 'tank')).toBeGreaterThan(damageOf(PLAIN, 'tank'));
    // Exactly as a blast of the same weight would: a rifle like it that is listed as explosive does the same.
    expect(hull.explosive).toBe(least);
    expect(BLAST.damage).toBe(ADAPT.damage);
    expect(damageOf(ADAPT, 'tank')).toBe(damageOf(BLAST, 'tank'));
    expect(damageOf(BLAST, 'tank')).toBeGreaterThan(damageOf(PLAIN, 'tank'));
  });

  test('part by part: each is struck where it is weakest', () => {
    const s = flush(field({ rightHand: ADAPT.id }, ['heavy-mech']));
    for (const part of ['core', 'legs', 'arms', 'head'] as const) {
      const r = resistOf(s, 'enemy-0', part);
      const least = Math.min(r.kinetic, r.energy, r.explosive);
      // The limb penalty is on the aim, not on the damage: the damage is the weapon's, less the least resistance.
      expect(previewShot(s, 'player', 'rightHand', 'enemy-0', part, RULES).damage, part).toBe(Math.max(1, Math.round(ADAPT.damage * (1 - least))));
    }
  });

  test('is aimed as the kind it is listed as', () => {
    const tracer = { fcs: 'fcs-tracer' };
    const aim = (weapon: Weapon): number => previewShot(flush(field({ rightHand: weapon.id, ...tracer }, ['heavy-mech'])), 'player', 'rightHand', 'enemy-0', 'core', RULES).hitChance;
    // The Tracer helps kinetic weapons only: the adapting rifle is listed as one, whatever it strikes as.
    expect(aim(ADAPT)).toBe(aim(PLAIN));
  });
});

describe('the automatic player with them', () => {
  const auto = (s: BattleState): Action => chooseAutoPlayerAction(s, RULES);

  test('does not boost to close in with a blade that needs no boost', () => {
    const plain = field({ rightHand: BLADE.id }, ['heavy-mech']);
    expect(auto(plain)).toEqual(BOOST);
    const reach = field({ rightHand: REACH.id }, ['heavy-mech']);
    expect(auto(reach)).toEqual(fire('rightHand'));
  });

  test('fires a blade with reach in a battle that only has to be outlasted, where it sheathes any other', () => {
    const opts: BattleOptions = { objective: { type: 'survive', rounds: 6 } };
    const walk = (weapon: Weapon): Action[] => {
      let s = field({ rightHand: weapon.id }, ['heavy-mech'], opts);
      const done: Action[] = [];
      for (let i = 0; i < 6 && activeUnit(s).id === 'player' && s.outcome === 'ongoing'; i++) {
        const action = auto(s);
        done.push(action);
        s = applyAction(s, action, RULES, hit);
      }
      return done;
    };
    expect(walk(BLADE).some((a) => a.type === 'fire')).toBe(false);
    expect(walk(REACH).some((a) => a.type === 'fire')).toBe(true);
  });

  test('charges a rapid weapon again as soon as it has fired it', () => {
    let s = edit(field({ rightHand: RAPID.id }, ['heavy-mech']), (d) => { unit(d, 'enemy-0').parts.core!.ap = 100000; unit(d, 'enemy-0').parts.core!.maxAp = 100000; });
    const fired: number[] = [];
    for (let turn = 1; turn <= 5; turn++) {
      s = flush(s);
      for (let i = 0; i < 8 && activeUnit(s).id === 'player' && s.outcome === 'ongoing'; i++) {
        const action = auto(s);
        if (action.type === 'fire') fired.push(turn);
        s = applyAction(s, action, RULES, hit);
      }
      s = toPlayer(s);
    }
    expect(fired).toEqual([2, 3, 4, 5]);
  });

  test('an enemy flying them takes no action that is refused', () => {
    // A saved build sparred against is flown by the enemy's side of the automatic player.
    const def = { ...ENEMIES['heavy-mech'], build: { ...DEMO_BUILD, rightHand: REACH.id, leftHand: RAPID.id, shoulder: TRIDENT.id } };
    // (Against a pilot who only waits, and whose machine lasts long enough for every weapon to have its turn.)
    let s = edit(createBattle(DEMO_BUILD, [def], RULES, 3), (d) => { for (const part of Object.values(player(d).parts)) { part!.ap = 100000; part!.maxAp = 100000; } });
    for (let i = 0; i < 80 && s.outcome === 'ongoing'; i++) {
      const action = activeUnit(s).side === 'player' ? END : chooseEnemyAction(s, RULES);
      expect(checkAction(s, action, RULES), JSON.stringify(action)).toBeNull();
      s = applyAction(s, action, RULES);
    }
    // It has fired all three kinds along the way.
    const used = new Set(s.events.filter((e): e is Shot => e.type === 'shot' && e.unit === 'enemy-0').map((e) => e.weapon));
    expect([...used].sort()).toEqual(['leftHand', 'rightHand', 'shoulder']);
  });
});
