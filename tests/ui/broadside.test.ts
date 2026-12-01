import { chooseAutoPlayerAction } from '../../src/core/ai';
import { applyAction, createBattle, previewShot, type BattleEvent, type BattleOptions, type BattleState } from '../../src/core/battle';
import { ARCHETYPES } from '../../src/core/archetype';
import { WEAPON_SLOTS, type Build, type EnemyDef, type FrameSlot, type WeaponSlot } from '../../src/core/types';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import { ENEMIES } from '../../src/content/enemies';
import { DEMO_BUILD } from '../../src/content/parts';
import { STRINGS } from '../../src/content/strings';
import { BattleFlow, type BroadsideView, type FlowOptions } from '../../src/ui/battleFlow';
import { ALL } from '../helpers/testParts';

/**
 * All weapons: in the weapon list R1 fires every weapon that can fire at one part of one machine. The demo build
 * carries three (a rifle for 60 energy and 12 heat, a pistol for 90 and 22, a mortar for 80 and 30) and has 230
 * energy a turn: exactly what the three cost. In the code the move is a broadside.
 */
const heavy = ENEMIES['heavy-mech'];
const marksman = ENEMIES.marksman;
const battle = (enemies: EnemyDef[], seed = 1, build: Build = DEMO_BUILD, opts: BattleOptions = {}): BattleState => createBattle(build, enemies, ALL, seed, opts);
const edit = (s: BattleState, fn: (d: BattleState) => void): BattleState => { const c = structuredClone(s); fn(c); return c; };
function settle(flow: BattleFlow): BattleFlow {
  let guard = 0;
  while (flow.phase === 'animating' && guard++ < 2000) flow.advance();
  return flow;
}
/** The battle as the pilot is handed their turn. */
function ready(state: BattleState, opts: FlowOptions = {}): BattleFlow {
  const flow = settle(new BattleFlow(state, ALL, { quiet: true, ...opts }));
  expect(flow.phase).toBe('action');
  return flow;
}
function pick(flow: BattleFlow, id: string): void {
  for (let i = 0; i < 12 && flow.menu.items[flow.menu.cursor]?.id !== id; i++) flow.onInput('down');
  expect(flow.menu.items[flow.menu.cursor]?.id).toBe(id);
  flow.onInput('confirm');
}
/** The weapon list, opened from the pilot's menu. */
function list(flow: BattleFlow): BattleFlow {
  pick(flow, 'fire');
  expect(flow.phase).toBe('weapon');
  return flow;
}
/** R1 in the weapon list: a broadside is being aimed. */
function aimed(flow: BattleFlow): BroadsideView {
  list(flow).onInput('next');
  expect(flow.phase).toBe('target');
  return flow.broadside!;
}
/** The part under the sights, by its name in the rules. */
function aimAt(flow: BattleFlow, part: FrameSlot): void {
  for (let i = 0; i < 6 && flow.targetPart !== part; i++) flow.onInput('down');
  expect(flow.targetPart).toBe(part);
}
type Shot = Extract<BattleEvent, { type: 'shot' }>;
const shotsOf = (state: BattleState, from = 0): Shot[] => state.events.slice(from).filter((e): e is Shot => e.type === 'shot' && e.unit === 'player');
/** The weapons that fired, in the order they did: each once, however many shots it sent. */
const firedIn = (state: BattleState, from = 0): WeaponSlot[] => shotsOf(state, from).filter((shot) => !shot.via).map((shot) => shot.weapon).filter((slot, i, all) => all.indexOf(slot) === i);
const own = (flow: BattleFlow): BattleState['units'][number] => flow.state.units[0];
const fire = (weapon: WeaponSlot, target: string, part: FrameSlot = 'core') => ({ type: 'fire' as const, weapon, target, part });
/** A machine no volley can knock off balance: nothing is then fired first for its push, and the order is by kind alone. */
const steady = (d: BattleState): void => { for (const unit of d.units.slice(1)) unit.staggerMax = 100_000; };
/** The demo machine's three at the heavy mech's core, in the order Auto Turn fires them there: the mortar, the rifle, the pistol. */
const DEMO_ORDER: WeaponSlot[] = ['shoulder', 'rightHand', 'leftHand'];

describe('the line over the weapon list', () => {
  test('the list is the weapons alone, with the cursor on the first, as it always was; over it, what R1 would cost', () => {
    const flow = ready(battle([heavy]));
    expect(flow.allWeapons).toBeNull();
    list(flow);
    expect(flow.menu.items.map((item) => item.id)).toEqual([...WEAPON_SLOTS]);
    expect(flow.menu.cursor).toBe(0);
    expect(flow.allWeapons).toEqual({ enabled: true, note: 'EN 230  HEAT 64' });
    expect(flow.broadside).toBeNull();
    // Gone with the list: while a weapon is aimed, and back on the pilot's menu.
    flow.onInput('confirm');
    expect([flow.phase, flow.allWeapons]).toEqual(['target', null]);
    flow.onInput('cancel');
    expect(flow.allWeapons).not.toBeNull();
    flow.onInput('cancel');
    expect([flow.phase, flow.allWeapons]).toEqual(['action', null]);
  });

  test('yesterday\'s presses do what they did: Up from the first weapon is the last one, and it alone fires', () => {
    const flow = list(ready(battle([heavy], 3)));
    flow.onInput('up');
    expect(flow.menu.items[flow.menu.cursor].id).toBe('shoulder');
    flow.onInput('down');
    expect(flow.menu.items[flow.menu.cursor].id).toBe('rightHand');
    // Fire, Up, A, A: the shoulder weapon, and nothing else.
    flow.onInput('up');
    flow.onInput('confirm');
    expect(flow.broadside).toBeNull();
    flow.onInput('confirm');
    settle(flow);
    expect(own(flow).fired).toEqual(['shoulder']);
    expect([own(flow).energy, own(flow).heat]).toEqual([150, 30]);
  });

  test('with one weapon to fire R1 does nothing, and the line says so', () => {
    const fired = list(ready(edit(battle([heavy]), (d) => { d.units[0].fired = ['leftHand', 'shoulder']; })));
    expect(fired.allWeapons).toEqual({ enabled: false, note: 'one ready' });
    fired.onInput('next');
    expect([fired.phase, fired.broadside]).toEqual(['weapon', null]);
    // A machine with one weapon fitted: the same.
    const { leftHand: _left, shoulder: _shoulder, ...single } = DEMO_BUILD;
    expect(list(ready(battle([heavy], 1, single))).allWeapons).toEqual({ enabled: false, note: 'one ready' });
  });

  test('where each of them could fire and the energy pays for one alone, it says that: the weapons are ready', () => {
    // 100: any one of the three, and after the mortar's 80 neither of the others.
    const flow = list(ready(edit(battle([heavy]), (d) => { d.units[0].energy = 100; })));
    expect(flow.menu.items.map((item) => item.enabled)).toEqual([true, true, true]);
    expect(flow.allWeapons).toEqual({ enabled: false, note: 'no energy' });
    flow.onInput('next');
    expect([flow.phase, flow.broadside]).toEqual(['weapon', null]);
  });

  test('its cost is of the weapons the turn\'s energy pays for, one after another in the order they fire', () => {
    const withEnergy = (energy: number): BattleFlow => list(ready(edit(battle([heavy]), (d) => { d.units[0].energy = energy; })));
    // 150: the mortar and the rifle, and 10 left for a pistol that asks 90.
    expect(withEnergy(150).allWeapons).toEqual({ enabled: true, note: 'EN 140  HEAT 42' });
    // 229: one short of all three.
    expect(withEnergy(229).allWeapons).toEqual({ enabled: true, note: 'EN 140  HEAT 42' });
    expect(withEnergy(230).allWeapons).toEqual({ enabled: true, note: 'EN 230  HEAT 64' });
  });
});

describe('aiming a broadside', () => {
  test('what would fire, in order; each weapon\'s chance, what they add up to, and what it costs', () => {
    const flow = ready(battle([heavy]));
    const state = flow.state;
    const view = aimed(flow);
    const previews = DEMO_ORDER.map((slot) => previewShot(state, 'player', slot, 'enemy-0', 'core', ALL));
    expect(view).toEqual({
      slots: DEMO_ORDER, chances: previews.map((p) => p.hitChance), damage: previews.reduce((sum, p) => sum + p.damage * p.shots, 0),
      kills: false, energy: 230, heat: 64, fork: null, salvo: false,
    });
    expect(view.chances).toEqual([62, 82, 87]);
    expect(view.damage).toBe(110);
    expect(flow.targetId).toBe('enemy-0');
    expect(flow.targetPart).toBe('core');
    // No one weapon is in hand: the single shot's own preview is not up.
    expect(flow.preview).toBeNull();
    // Another part: the chances and the damage are that part's.
    aimAt(flow, 'head');
    const head = flow.broadside!.slots.map((slot) => previewShot(state, 'player', slot, 'enemy-0', 'head', ALL));
    expect(flow.broadside).toMatchObject({ chances: head.map((p) => p.hitChance), damage: head.reduce((sum, p) => sum + p.damage * p.shots, 0) });
    expect(flow.broadside!.chances).not.toEqual(view.chances);
  });

  test('with energy for two of the three: those two, and their cost', () => {
    const view = aimed(ready(edit(battle([heavy]), (d) => { d.units[0].energy = 150; })));
    expect(view).toMatchObject({ slots: ['shoulder', 'rightHand'], energy: 140, heat: 42 });
    expect(view.chances).toHaveLength(2);
  });

  test('what pushes hardest goes first where the volley can knock the machine off balance, and not where it cannot', () => {
    // The mortar pushes hardest of the three, and together they can stagger the heavy mech: it leads.
    expect(aimed(ready(battle([heavy]))).slots).toEqual(['shoulder', 'rightHand', 'leftHand']);
    // A machine no volley staggers: as they stand in the list.
    expect(aimed(ready(edit(battle([heavy]), steady))).slots).toEqual(['rightHand', 'leftHand', 'shoulder']);
    // One that staggers already: the same.
    expect(aimed(ready(edit(battle([heavy]), (d) => { d.units[1].staggered = 1; }))).slots).toEqual(['rightHand', 'leftHand', 'shoulder']);
    // One the volley would destroy outright: the same.
    expect(aimed(ready(edit(battle([heavy]), (d) => { d.units[1].parts.core!.ap = 100; }))).slots).toEqual(['rightHand', 'leftHand', 'shoulder']);
    // It is settled for the part aimed at: arms the volley would take off are shot as the weapons come, though the
    // core of the same machine would outlast it.
    const limb = ready(edit(battle([heavy]), (d) => { d.units[1].parts.arms!.ap = 30; }));
    expect(aimed(limb).slots).toEqual(['shoulder', 'rightHand', 'leftHand']);
    aimAt(limb, 'arms');
    expect(limb.broadside!.slots).toEqual(['rightHand', 'leftHand', 'shoulder']);
    // And arms that would outlast it take the hardest push first, as the core does.
    const whole = ready(battle([heavy]));
    aimed(whole);
    aimAt(whole, 'arms');
    expect(whole.state.units[1].parts.arms!.ap).toBeGreaterThan(110);
    expect(whole.broadside!.slots).toEqual(['shoulder', 'rightHand', 'leftHand']);
  });

  test('then by kind: a blade first, a wound spool before the rest, a punish after the others, a white-hot weapon after what heats, a surge last', () => {
    // (Against a machine no volley staggers, so that nothing is fired first for its push.)
    const slotsOf = (build: Build, change: (d: BattleState) => void = () => undefined): WeaponSlot[] =>
      aimed(ready(edit(battle([heavy], 1, build), (d) => { d.units[0].energy = 400; steady(d); change(d); }))).slots;
    // A blade in the left hand, on a machine that has boosted: it strikes first.
    expect(slotsOf({ ...DEMO_BUILD, leftHand: 'wpn-arc-blade' }, (d) => { d.units[0].usedBoost = true; })).toEqual(['leftHand', 'rightHand', 'shoulder']);
    // (Without the boost a blade cannot strike, and is no part of it.)
    expect(slotsOf({ ...DEMO_BUILD, leftHand: 'wpn-arc-blade' })).toEqual(['rightHand', 'shoulder']);
    // A white-hot weapon in the right hand: after the two that heat the machine.
    expect(slotsOf({ ...DEMO_BUILD, rightHand: 'wpn-slagcaster' })).toEqual(['leftHand', 'shoulder', 'rightHand']);
    // A punish in the right hand: after the others while the machine is steady, in its place once it staggers.
    expect(slotsOf({ ...DEMO_BUILD, rightHand: 'wpn-spike-driver' })).toEqual(['leftHand', 'shoulder', 'rightHand']);
    expect(slotsOf({ ...DEMO_BUILD, rightHand: 'wpn-spike-driver' }, (d) => { d.units[1].staggered = 1; })).toEqual(['rightHand', 'leftHand', 'shoulder']);
    // A white-hot weapon and a surge: the white-hot one after what heats, and the surge after that.
    expect(slotsOf({ ...DEMO_BUILD, rightHand: 'wpn-slagcaster', shoulder: 'wpn-spillway' })).toEqual(['leftHand', 'rightHand', 'shoulder']);
    // A spool in the left hand: first once it has wound up, in its place while it has not.
    expect(slotsOf({ ...DEMO_BUILD, leftHand: 'wpn-flywheel' }, (d) => { d.units[0].spool = { leftHand: 2 }; })).toEqual(['leftHand', 'rightHand', 'shoulder']);
    expect(slotsOf({ ...DEMO_BUILD, leftHand: 'wpn-flywheel' })).toEqual(['rightHand', 'leftHand', 'shoulder']);
  });

  test('a surge weapon fires last and takes what the others leave', () => {
    // The sluice (a surge: 100 at least, and all there is) in the right hand, ahead of the pistol and the mortar in the list.
    const build: Build = { ...DEMO_BUILD, rightHand: 'wpn-sluice' };
    const rich = aimed(ready(edit(battle([heavy], 1, build), (d) => { d.units[0].energy = 300; })));
    expect(rich.slots).toHaveLength(3);
    expect(rich.slots.at(-1)).toBe('rightHand');
    expect(rich.energy).toBe(300);
    // With 230 the two before it leave 60: less than it needs. It is left out; first, it would have left them nothing.
    const poor = aimed(ready(battle([heavy], 1, build)));
    expect([...poor.slots].sort()).toEqual(['leftHand', 'shoulder']);
    expect(poor.energy).toBe(170);
  });

  test('each weapon is counted as the machine will stand when its turn comes: a white-hot one hot, a surge with what is left', () => {
    // The slagcaster hits harder the hotter its own machine is: after the pistol and the mortar it is 52 hotter.
    const hot = ready(edit(battle([heavy], 1, { ...DEMO_BUILD, rightHand: 'wpn-slagcaster' }), (d) => { d.units[0].energy = 400; steady(d); }));
    const cold = WEAPON_SLOTS.map((slot) => previewShot(hot.state, 'player', slot, 'enemy-0', 'core', ALL));
    const warm = previewShot(edit(hot.state, (d) => { d.units[0].heat = 52; }), 'player', 'rightHand', 'enemy-0', 'core', ALL);
    expect(warm.damage).toBeGreaterThan(cold[0].damage);
    expect(aimed(hot)).toMatchObject({ slots: ['leftHand', 'shoulder', 'rightHand'], damage: cold[1].damage + cold[2].damage + warm.damage });
    // The sluice takes all the energy there is: after the other two, 130 of 300.
    const lance = ready(edit(battle([heavy], 1, { ...DEMO_BUILD, rightHand: 'wpn-sluice' }), (d) => { d.units[0].energy = 300; steady(d); }));
    const full = WEAPON_SLOTS.map((slot) => previewShot(lance.state, 'player', slot, 'enemy-0', 'core', ALL));
    const left = previewShot(edit(lance.state, (d) => { d.units[0].energy = 130; }), 'player', 'rightHand', 'enemy-0', 'core', ALL);
    expect(left.damage).toBeLessThan(full[0].damage);
    expect(aimed(lance)).toMatchObject({ slots: ['leftHand', 'shoulder', 'rightHand'], damage: full[1].damage + full[2].damage + left.damage });
  });

  test('one of them alone would destroy the machine: the line says so', () => {
    // Fifty points of core: more than the rifle or the pistol does, and less than the mortar.
    const flow = ready(edit(battle([heavy]), (d) => { d.units[1].parts.core!.ap = 50; }));
    expect(WEAPON_SLOTS.map((slot) => previewShot(flow.state, 'player', slot, 'enemy-0', 'core', ALL).kills)).toEqual([false, false, true]);
    expect(aimed(flow).kills).toBe(true);
    // No one of them would: it does not say so, though all three together would.
    const all = ready(edit(battle([heavy]), (d) => { d.units[1].parts.core!.ap = 100; }));
    expect(aimed(all)).toMatchObject({ kills: false, damage: 110 });
  });

  test('every shot of a burst is counted in what they add up to', () => {
    const flow = ready(edit(battle([heavy], 1, { ...DEMO_BUILD, rightHand: 'wpn-chain-gun' }), (d) => { d.units[0].energy = 400; }));
    const shots = WEAPON_SLOTS.map((slot) => previewShot(flow.state, 'player', slot, 'enemy-0', 'core', ALL));
    expect(shots[0].shots).toBe(3);
    expect(aimed(flow).damage).toBe(shots[0].damage * 3 + shots[1].damage + shots[2].damage);
  });

  test('a weapon that has charged fires with the rest and costs nothing more; one that has not is left out', () => {
    const build: Build = { ...DEMO_BUILD, rightHand: 'wpn-coil-pistol' };
    const charged = aimed(ready(edit(battle([heavy], 1, build), (d) => { d.units[0].charged = ['rightHand']; })));
    // It was paid for when it was charged: the pistol's 90 and the mortar's 80 are all the energy this takes.
    expect([...charged.slots].sort()).toEqual(['leftHand', 'rightHand', 'shoulder']);
    expect(charged).toMatchObject({ energy: 170, heat: 74 });
    const not = aimed(ready(battle([heavy], 1, build)));
    expect([...not.slots].sort()).toEqual(['leftHand', 'shoulder']);
    expect(not).toMatchObject({ energy: 170, heat: 52 });
  });

  test('a machine hardened against one of the weapons is flagged as it is for that weapon alone', () => {
    const against = (id: string): boolean => {
      const flow = ready(edit(battle([heavy]), (d) => { d.units[1].hardened = [id]; }));
      aimed(flow);
      return flow.halved;
    };
    expect(against('wpn-arc-pistol')).toBe(true);
    // Hardened against a weapon this machine does not carry: nothing of the broadside is halved.
    expect(against('wpn-arc-blade')).toBe(false);
  });

  test('where a fork among them would leap on to, and that a salvo among them reaches the rest: as for one weapon', () => {
    const fork = ready(edit(battle([heavy, heavy], 1, { ...DEMO_BUILD, rightHand: 'wpn-forkbolt' }), (d) => { d.units[0].energy = 400; }));
    expect(previewShot(fork.state, 'player', 'rightHand', 'enemy-0', 'core', ALL).fork).toBe('enemy-1');
    expect(aimed(fork)).toMatchObject({ fork: 'enemy-1', salvo: false });
    // Round to the other machine: the fork leaps back to the first.
    fork.onInput('next');
    expect([fork.targetId, fork.broadside!.fork]).toEqual(['enemy-1', 'enemy-0']);
    const salvo = ready(edit(battle([heavy, heavy], 1, { ...DEMO_BUILD, shoulder: 'wpn-t-salvo' }), (d) => { d.units[0].energy = 400; }));
    expect(aimed(salvo)).toMatchObject({ fork: null, salvo: true });
    // Neither among them: neither is said.
    expect(aimed(ready(battle([heavy, heavy])))).toMatchObject({ fork: null, salvo: false });
    // Against one machine alone a fork has nowhere to leap.
    const alone = ready(edit(battle([heavy], 1, { ...DEMO_BUILD, rightHand: 'wpn-forkbolt' }), (d) => { d.units[0].energy = 400; }));
    expect(aimed(alone).fork).toBeNull();
  });

  test('the line counts the weapons that fire if each one hits: where the part would come off, those after it are not counted', () => {
    // Arms with eight points left: the first weapon to hit takes them off, and the broadside ends there.
    const flow = ready(edit(battle([marksman]), (d) => { d.units[1].parts.arms!.ap = 8; d.units[0].heat = 40; }));
    aimed(flow);
    aimAt(flow, 'arms');
    const view = flow.broadside!;
    const first = previewShot(flow.state, 'player', view.slots[0], 'enemy-0', 'arms', ALL);
    expect(first.damage).toBeGreaterThanOrEqual(8);
    expect(view.slots).toHaveLength(3);
    expect(view).toMatchObject({ chances: [first.hitChance], damage: first.damage * first.shots, energy: 230, heat: 64 });
    // The warning is of all that could fire: a miss lets the next one fire.
    expect([flow.overheatWarning, flow.notice]).toEqual([true, 'Warning: firing all will overheat']);
    // The core is not a part that comes off: all three are counted there.
    aimAt(flow, 'core');
    expect(flow.broadside!.chances).toHaveLength(3);
    // And a part that is gone already is aimed at on purpose: all of it passes on, and all of it is counted.
    const gone = ready(edit(battle([marksman]), (d) => { d.units[1].parts.arms!.ap = 0; }));
    aimed(gone);
    aimAt(gone, 'arms');
    expect(gone.broadside!.chances).toHaveLength(3);
  });

  test('L1 and R1 go round the machines; B goes back to the list, where the cursor is on a weapon', () => {
    const flow = ready(battle([heavy, heavy]));
    aimed(flow);
    expect([flow.targetId, flow.targetChoice]).toEqual(['enemy-0', { at: 1, of: 2 }]);
    flow.onInput('next');
    expect([flow.targetId, flow.targetChoice]).toEqual(['enemy-1', { at: 2, of: 2 }]);
    expect(flow.broadside!.slots).toHaveLength(3);
    flow.onInput('prev');
    expect(flow.targetId).toBe('enemy-0');
    flow.onInput('cancel');
    expect([flow.phase, flow.menu.items[flow.menu.cursor].id, flow.broadside]).toEqual(['weapon', 'rightHand', null]);
    expect(flow.allWeapons).toMatchObject({ enabled: true });
  });

  test('the sights open where one weapon\'s would: on the machine fired at last, else the one the contract names, else the first', () => {
    // Nothing fired yet, nothing named: the first.
    const first = ready(battle([heavy, heavy], 2));
    aimed(first);
    expect(first.targetId).toBe('enemy-0');
    // A single weapon fired at the second machine: the broadside opens on it.
    first.onInput('cancel');
    pick(first, 'rightHand');
    first.onInput('next');
    expect(first.targetId).toBe('enemy-1');
    first.onInput('confirm');
    settle(first);
    aimed(first);
    expect(first.targetId).toBe('enemy-1');
    // The contract names the second machine: the broadside opens on it.
    const named = ready(battle([heavy, heavy], 2, DEMO_BUILD, { objective: { type: 'leader', target: 1 } }));
    aimed(named);
    expect(named.targetId).toBe('enemy-1');
  });

  test('a broadside is remembered as fire at its machine: the next weapon\'s sights open there', () => {
    const flow = ready(battle([heavy, heavy], 2));
    aimed(flow);
    flow.onInput('next');
    expect(flow.targetId).toBe('enemy-1');
    flow.onInput('confirm');
    settle(flow);
    expect(flow.phase).toBe('action');
    pick(flow, 'endTurn');
    settle(flow);
    pick(list(flow), 'rightHand');
    expect(flow.targetId).toBe('enemy-1');
  });

  test('the warning is of the heat of all of it, where no one weapon would overheat', () => {
    const flow = ready(edit(battle([heavy]), (d) => { d.units[0].heat = 40; }));
    aimed(flow);
    // 40 and 64 is past 100; 40 and the mortar's 30 is not.
    expect(flow.overheatWarning).toBe(true);
    expect(flow.warned).toBe(true);
    expect(flow.notice).toBe('Warning: firing all will overheat');
    const cool = ready(edit(battle([heavy]), (d) => { d.units[0].heat = 36; }));
    aimed(cool);
    expect([cool.overheatWarning, cool.notice]).toEqual([false, STRINGS.yourTurn(1)]);
  });
});

describe('firing a broadside', () => {
  test('each weapon fires at the part chosen: exactly the shots the list would have fired, in that order', () => {
    for (const part of ['core', 'legs'] as const) {
      const flow = ready(battle([heavy], 3));
      const before = flow.state;
      aimed(flow);
      aimAt(flow, part);
      flow.onInput('confirm');
      expect(flow.phase).toBe('animating');
      settle(flow);
      const order = firedIn(flow.state);
      expect([...order].sort(), part).toEqual([...WEAPON_SLOTS].sort());
      let hand = before;
      for (const slot of order) hand = applyAction(hand, fire(slot, 'enemy-0', part), ALL);
      expect(flow.state, part).toEqual(hand);
      expect(shotsOf(flow.state).every((shot) => shot.part === part), part).toBe(true);
      expect(flow.phase, part).toBe('action');
      expect(flow.broadside, part).toBeNull();
    }
  });

  test('the machine destroyed by the first of them: the others do not fire', () => {
    // An open field of two: the first has one point of core left. The rifle is first, and whenever it hits, that is all.
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((seed) => {
      const flow = ready(edit(battle([heavy, heavy], seed), (d) => { d.units[1].parts.core!.ap = 1; }));
      expect(aimed(flow).slots[0], String(seed)).toBe('rightHand');
      flow.onInput('confirm');
      settle(flow);
      const shots = shotsOf(flow.state);
      if (!shots[0].hit) return false;
      expect(shots, String(seed)).toHaveLength(1);
      expect(flow.state.units[1].destroyed, String(seed)).toBe(true);
      // The kill readied the rifle again, and the other two were never fired: the turn is the pilot's, with all three.
      expect(own(flow).fired, String(seed)).toEqual([]);
      // What the kill gave back is what the bar says: that is what the pilot acts on.
      expect(flow.message, String(seed)).toBe(STRINGS.momentum.ready('Rivet Rifle'));
      // And the list opens on the weapon it readied.
      list(flow);
      expect(flow.menu.items[flow.menu.cursor].id, String(seed)).toBe('rightHand');
      return true;
    });
    expect(seeds.length).toBeGreaterThan(3);
  });

  test('the part aimed at comes off: nothing more is fired, and nothing passes on to the core', () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((seed) => {
      const flow = ready(edit(battle([marksman], seed), (d) => { d.units[1].parts.arms!.ap = 1; }));
      const core = flow.state.units[1].parts.core!.ap;
      aimed(flow);
      aimAt(flow, 'arms');
      flow.onInput('confirm');
      settle(flow);
      const shots = shotsOf(flow.state);
      if (!shots[0].hit) return false;
      expect(shots, String(seed)).toHaveLength(1);
      expect(flow.state.units[1].parts.arms!.ap, String(seed)).toBe(0);
      expect(flow.state.units[1].parts.core!.ap, String(seed)).toBe(core);
      expect(own(flow).fired, String(seed)).toEqual([shots[0].weapon]);
      expect(flow.phase, String(seed)).toBe('action');
      // One shot, one hit, and the one point of armour it took off.
      expect(flow.message, String(seed)).toBe(STRINGS.broadside(1, 1, 1));
      return true;
    });
    expect(seeds.length).toBeGreaterThan(3);
  });

  test('a machine the client wants in one piece: the sights open on a limb, and its core is never touched', () => {
    // Its legs and its arms have a point each: every shot that lands takes one of them off, and the broadside ends there.
    for (const seed of [4, 5, 6]) {
      const flow = ready(edit(battle([marksman], seed, DEMO_BUILD, { objective: { type: 'disable', target: 0 } }), (d) => {
        d.units[1].parts.legs!.ap = 1;
        d.units[1].parts.arms!.ap = 1;
        // (The pilot's own machine outlasts the contract.)
        for (const part of Object.values(d.units[0].parts)) if (part) { part.ap = 9000; part.maxAp = 9000; }
      }));
      const core = flow.state.units[1].parts.core!.ap;
      let broadsides = 0;
      for (let turn = 0; turn < 40 && flow.phase === 'action'; turn++) {
        // (A turn in which nothing can be fired, or one weapon alone, is ended.)
        if (!flow.menu.items.find((item) => item.id === 'fire')!.enabled) { pick(flow, 'endTurn'); settle(flow); continue; }
        list(flow);
        if (!flow.allWeapons!.enabled) { flow.onInput('cancel'); pick(flow, 'endTurn'); settle(flow); continue; }
        flow.onInput('next');
        // Never first on the core of the machine that is wanted whole: on a limb that still stands.
        expect(['legs', 'arms'], String(seed)).toContain(flow.targetPart);
        expect(flow.state.units[1].parts[flow.targetPart!]!.ap, String(seed)).toBeGreaterThan(0);
        const from = flow.state.events.length;
        flow.onInput('confirm');
        settle(flow);
        broadsides++;
        // At most one hit: the limb is off with it, and what was still to fire stays in its rack.
        expect(shotsOf(flow.state, from).filter((shot) => shot.hit).length, String(seed)).toBeLessThanOrEqual(1);
        expect(flow.state.units[1].parts.core!.ap, String(seed)).toBe(core);
      }
      expect(broadsides, String(seed)).toBeGreaterThanOrEqual(2);
      expect([flow.state.units[1].parts.legs!.ap, flow.state.units[1].parts.arms!.ap], String(seed)).toEqual([0, 0]);
      expect(flow.state.units[1].parts.core!.ap, String(seed)).toBe(core);
      expect([flow.phase, flow.state.outcome], String(seed)).toEqual(['result', 'victory']);
    }
  });

  test('a part that was gone before the broadside began is the pilot\'s own choice: all of it passes on', () => {
    const flow = ready(edit(battle([marksman], 2), (d) => { d.units[1].parts.arms!.ap = 0; }));
    aimed(flow);
    aimAt(flow, 'arms');
    flow.onInput('confirm');
    settle(flow);
    const shots = shotsOf(flow.state);
    expect(firedIn(flow.state)).toHaveLength(3);
    expect(shots.every((shot) => shot.part === 'arms')).toBe(true);
    for (const shot of shots.filter((s) => s.hit)) expect(shot.appliedTo).toBe('core');
  });

  test('they fire in the order they were aimed in: a white-hot weapon after the two that heat the machine', () => {
    const flow = ready(edit(battle([heavy], 2, { ...DEMO_BUILD, rightHand: 'wpn-slagcaster' }), (d) => { d.units[0].energy = 400; steady(d); }));
    expect(aimed(flow).slots).toEqual(['leftHand', 'shoulder', 'rightHand']);
    flow.onInput('confirm');
    settle(flow);
    expect(firedIn(flow.state)).toEqual(['leftHand', 'shoulder', 'rightHand']);
  });

  test('which fires next is asked as the battle stands: a punish that waited for the machine to stagger fires once it has', () => {
    // The heavy mech is one push from losing its balance. The spike driver (a punish, in the right hand) is aimed
    // last: it is kept until the others have pushed. The first hit staggers the machine; from then on a punish is
    // kept for nothing, and it fires in its place in the list, which is before the pistol.
    const build: Build = { ...DEMO_BUILD, rightHand: 'wpn-spike-driver' };
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((seed) => {
      const flow = ready(edit(battle([heavy], seed, build), (d) => { d.units[0].energy = 400; d.units[1].stagger = d.units[1].staggerMax - 1; }));
      const plan = aimed(flow).slots;
      expect(plan.at(-1), String(seed)).toBe('rightHand');
      flow.onInput('confirm');
      settle(flow);
      const shots = shotsOf(flow.state);
      const order = firedIn(flow.state);
      expect(order[0], String(seed)).toBe(plan[0]);
      // (A first shot that misses changes nothing: the order is as it was aimed, until one hits.)
      if (!shots[0].hit) return false;
      expect(flow.state.events.some((event) => event.type === 'stagger' && event.unit === 'enemy-0'), String(seed)).toBe(true);
      expect(order, String(seed)).toEqual([plan[0], 'rightHand', plan[1]]);
      return true;
    });
    expect(seeds.length).toBeGreaterThan(3);
  });

  test('the first shot is said at the press, and each weapon after it straight after the one before', () => {
    const flow = ready(battle([heavy], 3));
    aimed(flow);
    flow.onInput('confirm');
    // At the press the bar already says what the first of them did.
    expect(flow.message).toMatch(/^Mortar Pod (hits|misses) /);
    const said: string[] = [flow.message];
    for (let guard = 0; flow.phase === 'animating' && guard < 60; guard++) {
      flow.advance();
      if (flow.phase === 'animating') said.push(flow.message);
    }
    // No step between two weapons says nothing new: every step of time is a new line, or the menu.
    for (let i = 1; i < said.length; i++) expect(said[i], `${i}: ${said.join(' | ')}`).not.toBe(said[i - 1]);
    expect(said.filter((line) => /^(Rivet Rifle|Arc Pistol|Mortar Pod) (hits|misses) /.test(line))).toHaveLength(3);
  });

  test('a kill elsewhere on the field that gives a weapon back ends it: what it gave back is the pilot\'s to spend', () => {
    // A fork in the right hand: its hit leaps on to the next machine, which has one point of core left. On an open
    // field that kill readies the fork again and gives its energy back; a surge on the shoulder, last to fire, would
    // have taken all of it.
    const build: Build = { ...DEMO_BUILD, rightHand: 'wpn-forkbolt', shoulder: 'wpn-spillway' };
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((seed) => {
      const flow = ready(edit(battle([heavy, heavy], seed, build), (d) => { d.units[2].parts.core!.ap = 1; d.units[0].energy = 400; steady(d); }));
      expect(aimed(flow).slots, String(seed)).toEqual(['rightHand', 'leftHand', 'shoulder']);
      flow.onInput('confirm');
      settle(flow);
      if (!flow.state.units[2].destroyed) return false;
      // The fork fired, its bolt took the second machine, and nothing more was fired: the pistol and the surge are in their racks.
      expect(firedIn(flow.state), String(seed)).toEqual(['rightHand']);
      expect(own(flow).fired, String(seed)).toEqual([]);
      // All the energy is there to spend: the fork's came back with the kill.
      expect(own(flow).energy, String(seed)).toBe(400);
      expect([flow.phase, flow.message], String(seed)).toEqual(['action', STRINGS.momentum.ready('Forkbolt')]);
      // And the weapon list opens on the weapon the kill readied.
      list(flow);
      expect(flow.menu.items[flow.menu.cursor].id, String(seed)).toBe('rightHand');
      return true;
    });
    expect(seeds.length).toBeGreaterThan(3);
  });

  test('where a kill gives nothing back (a field that is not open), the broadside goes on, and its sum counts what the bolt took', () => {
    // The same fork and the same weak second machine, in a battle fought as against one machine: no weapon is readied.
    const build: Build = { ...DEMO_BUILD, rightHand: 'wpn-forkbolt' };
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((seed) => {
      const flow = ready(edit(battle([heavy, heavy], seed, build, { closed: true }), (d) => { d.units[2].parts.core!.ap = 1; d.units[0].energy = 400; steady(d); }));
      aimed(flow);
      flow.onInput('confirm');
      settle(flow);
      if (!flow.state.units[2].destroyed) return false;
      expect(firedIn(flow.state), String(seed)).toEqual(['rightHand', 'leftHand', 'shoulder']);
      const all = shotsOf(flow.state);
      const leapt = all.filter((shot) => shot.via);
      expect(leapt.map((shot) => [shot.target, shot.hit, shot.took ?? shot.damage]), String(seed)).toEqual([['enemy-1', true, 1]]);
      const damage = all.reduce((sum, shot) => sum + (shot.hit ? shot.took ?? shot.damage : 0), 0);
      // Three shots rolled for (the bolt that leapt on was not), and all the armour that came off, the bolt's point with it.
      expect(flow.message, String(seed)).toBe(STRINGS.broadside(all.filter((shot) => !shot.via && shot.hit).length, 3, damage));
      return true;
    });
    expect(seeds.length).toBeGreaterThan(3);
  });

  test('a weapon the rules refuse when its turn comes is passed over, and the next one fires', () => {
    const flow = ready(edit(battle([heavy], 4), steady));
    expect(aimed(flow).slots).toEqual(['rightHand', 'leftHand', 'shoulder']);
    // Between the aim and the press the energy went elsewhere: there is enough for the rifle and the mortar, not the pistol.
    flow.state = edit(flow.state, (d) => { d.units[0].energy = 140; });
    flow.onInput('confirm');
    settle(flow);
    expect(firedIn(flow.state)).toEqual(['rightHand', 'shoulder']);
    expect(own(flow).fired).toEqual(['rightHand', 'shoulder']);
    expect(flow.phase).toBe('action');
  });

  test('what was left out as it was aimed stays out, though it could fire alone when the next weapon is chosen', () => {
    // The pistol in the right hand and the rifle in the left, and one point of energy short of all three: the mortar
    // and the rifle are aimed, and the pistol, which asks most, is left out. Once the mortar has fired there is
    // energy for the pistol alone; and where the mortar missed, the pistol stands before the rifle in the order.
    // It does not fire: what fires is what the line said, at the cost the line gave.
    const build: Build = { ...DEMO_BUILD, rightHand: DEMO_BUILD.leftHand, leftHand: DEMO_BUILD.rightHand };
    let missed = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const flow = ready(edit(battle([heavy], seed, build), (d) => { d.units[0].energy = 229; }));
      expect(aimed(flow), String(seed)).toMatchObject({ slots: ['shoulder', 'leftHand'], energy: 140, heat: 42 });
      flow.onInput('confirm');
      settle(flow);
      expect(firedIn(flow.state), String(seed)).toEqual(['shoulder', 'leftHand']);
      expect([own(flow).energy, own(flow).fired], String(seed)).toEqual([89, ['shoulder', 'leftHand']]);
      if (!shotsOf(flow.state)[0].hit) missed++;
    }
    expect(missed).toBeGreaterThan(1);
  });

  test('a broadside of which nothing can fire when it is sent fires nothing and says no sum', () => {
    const flow = ready(battle([heavy], 4));
    aimed(flow);
    // (It cannot happen in play: the first weapon is counted on the battle as it stands. The energy is taken away here.)
    flow.state = edit(flow.state, (d) => { d.units[0].energy = 0; });
    flow.onInput('confirm');
    settle(flow);
    expect(shotsOf(flow.state)).toEqual([]);
    expect([flow.phase, flow.message]).toEqual(['action', STRINGS.yourTurn(1)]);
  });

  test('a battle the broadside ends is over: nothing more is fired at a field that is won', () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((seed) => {
      const flow = ready(edit(battle([heavy], seed), (d) => { d.units[1].parts.core!.ap = 1; }));
      aimed(flow);
      flow.onInput('confirm');
      settle(flow);
      if (!shotsOf(flow.state)[0].hit) return false;
      expect(shotsOf(flow.state), String(seed)).toHaveLength(1);
      expect([flow.phase, flow.state.outcome], String(seed)).toEqual(['result', 'victory']);
      return true;
    });
    expect(seeds.length).toBeGreaterThan(3);
  });

  test('a broadside is the pilot\'s own doing: Auto Turn is not offered again after it', () => {
    const flow = ready(battle([heavy], 6), { auto: true });
    expect(flow.flewItself).toBe(true);
    aimed(flow);
    flow.onInput('confirm');
    settle(flow);
    expect(flow.flewItself).toBe(false);
  });
});

describe('the order is the automatic player\'s', () => {
  test('whatever the build and the machine: where Auto Turn fires the same weapons at the same part, it fires them in the same order', () => {
    const builds: [string, Build][] = [['demo', DEMO_BUILD], ...ARCHETYPES.flatMap((kind) => (['early', 'war', 'late'] as const).map((stage): [string, Build] => [`${kind} ${stage}`, ARCHETYPE_BUILDS[kind][stage]]))];
    const compared: string[] = [];
    let reordered = 0;
    for (const [name, build] of builds) {
      for (const id of Object.keys(ENEMIES)) {
        const flow = settle(new BattleFlow(battle([ENEMIES[id]], 1, build), ALL, { quiet: true }));
        if (flow.phase !== 'action') continue;
        const start = flow.state;
        // What Auto Turn fires from here, for as long as it does nothing but fire.
        const auto: { weapon: WeaponSlot; target: string; part: FrameSlot }[] = [];
        for (let state = start; auto.length < 4 && state.outcome === 'ongoing';) {
          const action = chooseAutoPlayerAction(state, ALL);
          if (action.type !== 'fire') break;
          auto.push(action);
          state = applyAction(state, action, ALL);
        }
        // One weapon is no broadside. And Auto Turn settles its order for the core, and then lowers a shot to the legs
        // where its odds at the core are poor: like is compared with like where every shot of it is at the core.
        if (auto.length < 2 || !auto.every((a) => a.target === auto[0].target && a.part === 'core')) continue;
        pick(flow, 'fire');
        flow.onInput('next');
        if ((flow.phase as string) !== 'target') continue;
        aimAt(flow, auto[0].part);
        // The same weapons: Auto Turn holds back what would overheat it, and a broadside does not.
        const plan = flow.broadside!.slots;
        if (plan.length !== auto.length || !auto.every((a) => plan.includes(a.weapon))) continue;
        flow.onInput('confirm');
        settle(flow);
        // (A broadside ends where its part comes off or its machine goes down: as far as it went, it is Auto Turn's order.)
        const fired = firedIn(flow.state, start.events.length);
        expect(fired, `${name} against ${id}`).toEqual(auto.map((a) => a.weapon).slice(0, fired.length));
        compared.push(`${name} against ${id}`);
        const listed = WEAPON_SLOTS.filter((slot) => fired.includes(slot));
        if (fired.some((slot, i) => slot !== listed[i])) reordered++;
      }
    }
    // Enough of them, and among them many where the order is not the list's: the comparison is of something.
    expect(compared.length).toBeGreaterThan(300);
    expect(reordered).toBeGreaterThan(60);
  });
});

describe('what the bar says of it', () => {
  test('the shots that were rolled for, those that hit, and the armour that came off', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const flow = ready(battle([heavy], seed));
      const from = flow.state.events.length;
      const armour = (state: BattleState): number => Object.values(state.units[1].parts).reduce((sum, part) => sum + (part?.ap ?? 0), 0);
      const had = armour(flow.state);
      aimed(flow);
      flow.onInput('confirm');
      settle(flow);
      const shots = shotsOf(flow.state, from);
      const hits = shots.filter((shot) => shot.hit).length;
      expect(shots, String(seed)).toHaveLength(3);
      expect(flow.message, String(seed)).toBe(STRINGS.broadside(hits, 3, had - armour(flow.state)));
    }
  });

  test('it is said once: the turn after, the bar says the turn\'s own line; and a second broadside counts its own shots', () => {
    const flow = ready(battle([heavy], 5));
    aimed(flow);
    flow.onInput('confirm');
    settle(flow);
    expect(flow.message).toMatch(/^All weapons: /);
    pick(flow, 'endTurn');
    settle(flow);
    expect(flow.phase).toBe('action');
    expect(flow.message).toBe(STRINGS.yourTurn(flow.state.round));
    const from = flow.state.events.length;
    aimed(flow);
    flow.onInput('confirm');
    settle(flow);
    const shots = shotsOf(flow.state, from);
    expect(shots).toHaveLength(3);
    const damage = shots.reduce((sum, shot) => sum + (shot.hit ? shot.took ?? shot.damage : 0), 0);
    expect(flow.message).toBe(STRINGS.broadside(shots.filter((shot) => shot.hit).length, 3, damage));
    // (More than three have been fired in the battle: the sum is of this broadside alone.)
    expect(shotsOf(flow.state)).toHaveLength(6);
  });

  test('the words: so many of so many, and none', () => {
    expect(STRINGS.broadside(5, 7, 142)).toBe('All weapons: 5 of 7 hit, 142 damage');
    expect(STRINGS.broadside(1, 1, 1)).toBe('All weapons: 1 of 1 hit, 1 damage');
    expect(STRINGS.broadside(0, 3, 0)).toBe('All weapons: none of 3 hit');
  });
});
