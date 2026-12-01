import { applyAction, createBattle, previewShot, type BattleEvent, type BattleState } from '../../src/core/battle';
import { WEAPON_SLOTS, type Build, type EnemyDef, type FrameSlot, type WeaponSlot } from '../../src/core/types';
import { ENEMIES } from '../../src/content/enemies';
import { DEMO_BUILD } from '../../src/content/parts';
import { STRINGS } from '../../src/content/strings';
import { BattleFlow, type BroadsideView, type FlowOptions } from '../../src/ui/battleFlow';
import { ALL } from '../helpers/testParts';

/**
 * All weapons: one row of the weapon list fires every weapon that can fire at one part of one machine. The demo
 * build carries three (a rifle for 60 energy and 12 heat, a pistol for 90 and 22, a mortar for 80 and 30) and has
 * 230 energy a turn: exactly what the three cost.
 */
const heavy = ENEMIES['heavy-mech'];
const marksman = ENEMIES.marksman;
const battle = (enemies: EnemyDef[], seed = 1, build: Build = DEMO_BUILD): BattleState => createBattle(build, enemies, ALL, seed);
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
/** The row taken: a broadside is being aimed. */
function aimed(flow: BattleFlow): BroadsideView {
  pick(list(flow), 'all');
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
const own = (flow: BattleFlow): BattleState['units'][number] => flow.state.units[0];
const fire = (weapon: WeaponSlot, target: string, part: FrameSlot = 'core') => ({ type: 'fire' as const, weapon, target, part });

describe('the row in the weapon list', () => {
  test('first in the list, where the heading stood; the cursor opens on a weapon, as it did', () => {
    const flow = list(ready(battle([heavy])));
    expect(flow.menu.items.map((item) => item.id)).toEqual(['all', ...WEAPON_SLOTS]);
    expect(flow.menu.cursor).toBe(1);
    expect(flow.menu.items[0]).toEqual({ id: 'all', label: 'All weapons', enabled: true, note: 'EN 230  HEAT 64' });
    expect(flow.broadside).toBeNull();
  });

  test('with one weapon ready it cannot be chosen, and says so', () => {
    const fired = list(ready(edit(battle([heavy]), (d) => { d.units[0].fired = ['leftHand', 'shoulder']; })));
    expect(fired.menu.items[0]).toEqual({ id: 'all', label: 'All weapons', enabled: false, note: 'one ready' });
    expect(fired.menu.cursor).toBe(1);
    // A press on it does nothing.
    fired.onInput('up');
    expect(fired.menu.cursor).toBe(0);
    fired.onInput('confirm');
    expect(fired.phase).toBe('weapon');
    // A machine with one weapon fitted: the same.
    const { leftHand: _left, shoulder: _shoulder, ...single } = DEMO_BUILD;
    expect(list(ready(battle([heavy], 1, single))).menu.items.map((item) => [item.id, item.enabled])).toEqual([['all', false], ['rightHand', true]]);
  });

  test('its cost is of the weapons the turn\'s energy pays for, one after another in the order of the list', () => {
    const withEnergy = (energy: number): BattleFlow => list(ready(edit(battle([heavy]), (d) => { d.units[0].energy = energy; })));
    // 150: the rifle and the pistol, and nothing left for the mortar.
    expect(withEnergy(150).menu.items[0].note).toBe('EN 150  HEAT 34');
    // 140: the rifle, not the pistol (80 left), and the mortar.
    expect(withEnergy(140).menu.items[0].note).toBe('EN 140  HEAT 42');
    // 100: the rifle alone can be paid for after itself. One is no broadside.
    expect(withEnergy(100).menu.items[0]).toMatchObject({ enabled: false, note: 'one ready' });
  });
});

describe('aiming a broadside', () => {
  test('what would fire, in order; each weapon\'s chance, what they add up to, and what it costs', () => {
    const flow = ready(battle([heavy]));
    const state = flow.state;
    const view = aimed(flow);
    const previews = WEAPON_SLOTS.map((slot) => previewShot(state, 'player', slot, 'enemy-0', 'core', ALL));
    expect(view).toEqual({
      slots: ['rightHand', 'leftHand', 'shoulder'], chances: previews.map((p) => p.hitChance),
      damage: previews.reduce((sum, p) => sum + p.damage * p.shots, 0), kills: false, energy: 230, heat: 64,
    });
    expect(view.chances).toEqual([82, 87, 62]);
    expect(view.damage).toBe(110);
    expect(flow.targetId).toBe('enemy-0');
    expect(flow.targetPart).toBe('core');
    // No one weapon is in hand: the single shot's own preview is not up.
    expect(flow.preview).toBeNull();
    // Another part: the chances and the damage are that part's.
    aimAt(flow, 'head');
    const head = WEAPON_SLOTS.map((slot) => previewShot(state, 'player', slot, 'enemy-0', 'head', ALL));
    expect(flow.broadside).toMatchObject({ chances: head.map((p) => p.hitChance), damage: head.reduce((sum, p) => sum + p.damage * p.shots, 0) });
    expect(flow.broadside!.chances).not.toEqual(view.chances);
  });

  test('with energy for two of the three: those two, and their cost', () => {
    const view = aimed(ready(edit(battle([heavy]), (d) => { d.units[0].energy = 140; })));
    expect(view).toMatchObject({ slots: ['rightHand', 'shoulder'], energy: 140, heat: 42 });
    expect(view.chances).toHaveLength(2);
  });

  test('a surge weapon fires last and takes what the others leave', () => {
    // The sluice (a surge: 100 at least, and all there is) in the right hand, ahead of the pistol and the mortar in the list.
    const build: Build = { ...DEMO_BUILD, rightHand: 'wpn-sluice' };
    const rich = aimed(ready(edit(battle([heavy], 1, build), (d) => { d.units[0].energy = 300; })));
    expect(rich).toMatchObject({ slots: ['leftHand', 'shoulder', 'rightHand'], energy: 300 });
    // With 230 the two before it leave 60: less than it needs. It is left out; first, it would have left them nothing.
    expect(aimed(ready(battle([heavy], 1, build)))).toMatchObject({ slots: ['leftHand', 'shoulder'], energy: 170 });
  });

  test('the order is the automatic player\'s: a blade first, a wound spool before the rest, a punish after what pushes, a white-hot weapon after what heats', () => {
    const slotsOf = (build: Build, change: (d: BattleState) => void = () => undefined): WeaponSlot[] =>
      aimed(ready(edit(battle([heavy], 1, build), (d) => { d.units[0].energy = 400; change(d); }))).slots;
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

  test('each weapon is counted as the machine will stand when its turn comes: a white-hot one hot, a surge with what is left', () => {
    // The slagcaster hits harder the hotter its own machine is: after the pistol and the mortar it is 52 hotter.
    const hot = ready(edit(battle([heavy], 1, { ...DEMO_BUILD, rightHand: 'wpn-slagcaster' }), (d) => { d.units[0].energy = 400; }));
    const cold = WEAPON_SLOTS.map((slot) => previewShot(hot.state, 'player', slot, 'enemy-0', 'core', ALL));
    const warm = previewShot(edit(hot.state, (d) => { d.units[0].heat = 52; }), 'player', 'rightHand', 'enemy-0', 'core', ALL);
    expect(warm.damage).toBeGreaterThan(cold[0].damage);
    expect(aimed(hot).damage).toBe(cold[1].damage + cold[2].damage + warm.damage);
    // The sluice takes all the energy there is: after the other two, 130 of 300.
    const lance = ready(edit(battle([heavy], 1, { ...DEMO_BUILD, rightHand: 'wpn-sluice' }), (d) => { d.units[0].energy = 300; }));
    const full = WEAPON_SLOTS.map((slot) => previewShot(lance.state, 'player', slot, 'enemy-0', 'core', ALL));
    const left = previewShot(edit(lance.state, (d) => { d.units[0].energy = 130; }), 'player', 'rightHand', 'enemy-0', 'core', ALL);
    expect(left.damage).toBeLessThan(full[0].damage);
    expect(aimed(lance).damage).toBe(full[1].damage + full[2].damage + left.damage);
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
    expect(charged).toMatchObject({ slots: ['rightHand', 'leftHand', 'shoulder'], energy: 170, heat: 74 });
    expect(aimed(ready(battle([heavy], 1, build)))).toMatchObject({ slots: ['leftHand', 'shoulder'], energy: 170, heat: 52 });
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

  test('L1 and R1 go round the machines; B goes back to the list, on the row', () => {
    const flow = ready(battle([heavy, heavy]));
    aimed(flow);
    expect([flow.targetId, flow.targetChoice]).toEqual(['enemy-0', { at: 1, of: 2 }]);
    flow.onInput('next');
    expect([flow.targetId, flow.targetChoice]).toEqual(['enemy-1', { at: 2, of: 2 }]);
    expect(flow.broadside!.slots).toEqual(['rightHand', 'leftHand', 'shoulder']);
    flow.onInput('prev');
    expect(flow.targetId).toBe('enemy-0');
    flow.onInput('cancel');
    expect([flow.phase, flow.menu.cursor, flow.broadside]).toEqual(['weapon', 0, null]);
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
  test('each weapon fires at the part chosen, in order: exactly the three shots the list would have fired', () => {
    for (const part of ['core', 'legs'] as const) {
      const flow = ready(battle([heavy], 3));
      const before = flow.state;
      aimed(flow);
      aimAt(flow, part);
      flow.onInput('confirm');
      expect(flow.phase).toBe('animating');
      settle(flow);
      let hand = before;
      for (const slot of WEAPON_SLOTS) hand = applyAction(hand, fire(slot, 'enemy-0', part), ALL);
      expect(flow.state, part).toEqual(hand);
      expect(shotsOf(flow.state).map((shot) => [shot.weapon, shot.part]), part).toEqual(WEAPON_SLOTS.map((slot) => [slot, part]));
      expect(own(flow).fired, part).toEqual([...WEAPON_SLOTS]);
      expect(flow.phase, part).toBe('action');
      expect(flow.broadside, part).toBeNull();
    }
  });

  test('the machine destroyed by the first of them: the others do not fire', () => {
    // An open field of two: the first has one point of core left. The rifle is first, and whenever it hits, that is all.
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8].filter((seed) => {
      const flow = ready(edit(battle([heavy, heavy], seed), (d) => { d.units[1].parts.core!.ap = 1; }));
      aimed(flow);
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
      // And the list opens on the weapon it readied, before the row.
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
      expect(own(flow).fired, String(seed)).toEqual(['rightHand']);
      expect(flow.phase, String(seed)).toBe('action');
      // One shot, one hit, and the one point of armour it took off.
      expect(flow.message, String(seed)).toBe(STRINGS.broadside(1, 1, 1));
      return true;
    });
    expect(seeds.length).toBeGreaterThan(3);
  });

  test('a part that was gone before the broadside began is the pilot\'s own choice: all of it passes on', () => {
    const flow = ready(edit(battle([marksman], 2), (d) => { d.units[1].parts.arms!.ap = 0; }));
    aimed(flow);
    aimAt(flow, 'arms');
    flow.onInput('confirm');
    settle(flow);
    const shots = shotsOf(flow.state);
    expect(shots.map((shot) => [shot.weapon, shot.part])).toEqual(WEAPON_SLOTS.map((slot) => [slot, 'arms']));
    for (const shot of shots.filter((s) => s.hit)) expect(shot.appliedTo).toBe('core');
  });

  test('they fire in the order they were aimed in: a white-hot weapon after the two that heat the machine', () => {
    const flow = ready(edit(battle([heavy], 2, { ...DEMO_BUILD, rightHand: 'wpn-slagcaster' }), (d) => { d.units[0].energy = 400; }));
    expect(aimed(flow).slots).toEqual(['leftHand', 'shoulder', 'rightHand']);
    flow.onInput('confirm');
    settle(flow);
    expect(shotsOf(flow.state).map((shot) => shot.weapon)).toEqual(['leftHand', 'shoulder', 'rightHand']);
  });

  test('the first shot is said at the press, and each weapon after it straight after the one before', () => {
    const flow = ready(battle([heavy], 3));
    aimed(flow);
    flow.onInput('confirm');
    // At the press the bar already says what the rifle did.
    expect(flow.message).toMatch(/^Rivet Rifle (hits|misses) /);
    const said: string[] = [flow.message];
    for (let guard = 0; flow.phase === 'animating' && guard < 60; guard++) {
      flow.advance();
      if (flow.phase === 'animating') said.push(flow.message);
    }
    // No step between two weapons says nothing new: every step of time is a new line, or the menu.
    for (let i = 1; i < said.length; i++) expect(said[i], `${i}: ${said.join(' | ')}`).not.toBe(said[i - 1]);
    expect(said.filter((line) => /^(Rivet Rifle|Arc Pistol|Mortar Pod) (hits|misses) /.test(line))).toHaveLength(3);
  });

  test('a kill elsewhere on the field in the middle of it is said, and the broadside goes on', () => {
    // A fork in the right hand: its hit leaps on to the next machine, which has one point of core left. The machine
    // aimed at stands, so the pistol and the mortar still fire at it.
    const build: Build = { ...DEMO_BUILD, rightHand: 'wpn-forkbolt' };
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((seed) => {
      // (With energy for all three as it is aimed: what the kill gives back cannot be planned on.)
      const flow = ready(edit(battle([heavy, heavy], seed, build), (d) => { d.units[2].parts.core!.ap = 1; d.units[0].energy = 300; }));
      expect(aimed(flow).slots, String(seed)).toEqual(['rightHand', 'leftHand', 'shoulder']);
      flow.onInput('confirm');
      const said: string[] = [flow.message];
      for (let guard = 0; flow.phase === 'animating' && guard < 80; guard++) {
        flow.advance();
        if (flow.phase === 'animating') said.push(flow.message);
      }
      if (!flow.state.units[2].destroyed) return false;
      expect(shotsOf(flow.state).filter((shot) => !shot.via).map((shot) => shot.weapon), String(seed)).toEqual(['rightHand', 'leftHand', 'shoulder']);
      // What the kill gave back is said in its turn, before the pistol speaks; the fork is not fired again by the broadside.
      const back = said.indexOf(STRINGS.momentum.ready('Forkbolt'));
      expect(back, said.join(' | ')).toBeGreaterThan(0);
      expect(said.findIndex((line) => line.startsWith('Arc Pistol')), said.join(' | ')).toBeGreaterThan(back);
      expect(own(flow).fired, String(seed)).toEqual(['leftHand', 'shoulder']);
      // The bar ends on the sum: three shots rolled for (the bolt that leapt on was not), and all the armour that
      // came off, the point the bolt took from the second machine with it.
      const all = shotsOf(flow.state);
      const leapt = all.filter((shot) => shot.via);
      expect(leapt.map((shot) => [shot.target, shot.hit, shot.took ?? shot.damage]), String(seed)).toEqual([['enemy-1', true, 1]]);
      const damage = all.reduce((sum, shot) => sum + (shot.hit ? shot.took ?? shot.damage : 0), 0);
      expect(flow.message, String(seed)).toBe(STRINGS.broadside(all.filter((shot) => !shot.via && shot.hit).length, 3, damage));
      return true;
    });
    expect(seeds.length).toBeGreaterThan(3);
  });

  test('a weapon the rules refuse when its turn comes is passed over, and the next one fires', () => {
    const flow = ready(battle([heavy], 4));
    aimed(flow);
    // Between the aim and the press the energy went elsewhere: there is enough for the rifle and the mortar, not the pistol.
    flow.state = edit(flow.state, (d) => { d.units[0].energy = 140; });
    flow.onInput('confirm');
    settle(flow);
    expect(shotsOf(flow.state).map((shot) => shot.weapon)).toEqual(['rightHand', 'shoulder']);
    expect(own(flow).fired).toEqual(['rightHand', 'shoulder']);
    expect(flow.phase).toBe('action');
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
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8].filter((seed) => {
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

describe('where the list opens', () => {
  /** The pilot's next turn, with the list open. */
  const nextList = (flow: BattleFlow): BattleFlow => {
    pick(flow, 'endTurn');
    settle(flow);
    expect(flow.phase).toBe('action');
    return list(flow);
  };

  test('on the row for a pilot who fired a broadside, until they fire a single weapon themselves', () => {
    const flow = ready(battle([heavy], 5));
    expect(flow.firedAll).toBe(false);
    aimed(flow);
    flow.onInput('confirm');
    settle(flow);
    expect(flow.firedAll).toBe(true);
    nextList(flow);
    expect(flow.menu.items[flow.menu.cursor].id).toBe('all');
    // A single weapon, from the list: the next list opens on a weapon again.
    pick(flow, 'leftHand');
    flow.onInput('confirm');
    settle(flow);
    expect(flow.firedAll).toBe(false);
    nextList(flow);
    expect(flow.menu.items[flow.menu.cursor].id).toBe('rightHand');
  });

  test('a battle that begins with it set opens on the row; with the row shut, on a weapon', () => {
    const flow = list(ready(battle([heavy]), { all: true }));
    expect(flow.firedAll).toBe(true);
    expect(flow.menu.cursor).toBe(0);
    const shut = list(ready(edit(battle([heavy]), (d) => { d.units[0].fired = ['leftHand', 'shoulder']; }), { all: true }));
    expect(shut.menu.items[shut.menu.cursor].id).toBe('rightHand');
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
