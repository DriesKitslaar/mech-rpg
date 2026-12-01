import {
  activeUnit, applyAction, boostCost, bufferRoom, checkAction, coolCost, coolingOn, forkTarget, guardCost, guardFactor, mendablePart, nextTurnRound, objectiveTarget, previewShot,
  LIMITER_HEAT,
  OVERCLOCK_HEAT,
  type Action, type BattleState, type UnitState,
} from './battle';
import { boostProfile, closesIn, impactOf, moduleOf, weaponIn } from './build';
import { FRAME_SLOTS, WEAPON_SLOTS, type Catalog, type FrameSlot, type Weapon, type WeaponSlot } from './types';

type Usable = { slot: WeaponSlot; weapon: Weapon };

const can = (state: BattleState, action: Action, catalog: Catalog): boolean => checkAction(state, action, catalog) === null;

/** Weapons the active unit may fire at `targetId`'s core right now, in the given preference order. */
function usableWeapons(state: BattleState, catalog: Catalog, targetId: string, order: WeaponSlot[]): Usable[] {
  const unit = activeUnit(state);
  return order.flatMap((slot) => {
    const weapon = weaponIn(unit.build, slot, catalog);
    return weapon && can(state, { type: 'fire', weapon: slot, target: targetId, part: 'core' }, catalog) ? [{ slot, weapon }] : [];
  });
}

/** Puts blades first. A unit that boosted to close in kept energy back for the strike; a gun must not take it. */
function bladesFirst(usable: Usable[]): Usable[] {
  return [...usable.filter((u) => u.weapon.melee), ...usable.filter((u) => !u.weapon.melee)];
}

/**
 * When a weapon's kind asks to be fired, among the weapons a unit fires at one machine in a turn: the lower, the
 * sooner. A spool that has wound up goes before everything; a punish waits for whatever else there is to knock a
 * steady machine off balance, a redline for whatever else heats its own machine, and a surge, which takes all the
 * energy that is left, goes last of all. Every other weapon is nought, and those that rank alike keep their order.
 */
export function firingRank(unit: UnitState, slot: WeaponSlot, weapon: Weapon, target: UnitState): number {
  switch (weapon.trait) {
    case 'spool': return (unit.spool[slot] ?? 0) > 0 ? -1 : 0;
    case 'punish': return target.staggered === 0 ? 1 : 0;
    case 'redline': return 2;
    case 'surge': return 3;
    default: return 0;
  }
}

/**
 * The weapons a unit can fire at a part of a machine, with the hardest-pushing first where that pays: a target
 * that will outlast the volley, and that the volley can knock off balance, takes the hardest pushes first, so that
 * the rest land on a staggered machine. Small fry is shot as it comes: the weapons are handed back as they were.
 */
export function pushFirst<T extends { slot: WeaponSlot; weapon: Weapon }>(
  state: BattleState, unit: UnitState, weapons: T[], target: UnitState, part: FrameSlot, catalog: Catalog,
): T[] {
  const volley = weapons.map((w) => previewShot(state, unit.id, w.slot, target.id, part, catalog));
  const damage = volley.reduce((sum, shot) => sum + shot.damage * shot.shots, 0);
  const push = weapons.reduce((sum, w, i) => sum + impactOf(w.weapon) * volley[i].shots, 0);
  if (target.staggered !== 0 || damage >= target.parts[part]!.ap || push < target.staggerMax - target.stagger) return weapons;
  // (A sort leaves what ranks alike in the order it was in.)
  return [...weapons].sort((a, b) => impactOf(b.weapon) - impactOf(a.weapon));
}

/**
 * The order a unit's weapons are fired in at a part of a machine, where energy and heat are no object: the
 * hardest-pushing first where that staggers it (see `pushFirst`), then blades first, as ever, and then as each
 * kind asks (see `firingRank`). The automatic player fires in this order what it can pay for and stay under its
 * heat limit; a pilot who fires everything at once fires in it too.
 */
export function inFiringOrder<T extends { slot: WeaponSlot; weapon: Weapon }>(
  state: BattleState, unit: UnitState, weapons: T[], target: UnitState, part: FrameSlot, catalog: Catalog,
): T[] {
  const pushed = pushFirst(state, unit, weapons, target, part, catalog);
  return [...pushed.filter((w) => w.weapon.melee), ...pushed.filter((w) => !w.weapon.melee)]
    .sort((a, b) => firingRank(unit, a.slot, a.weapon, target) - firingRank(unit, b.slot, b.weapon, target));
}

/**
 * The order to fire in. Blades first, as ever; and where the unit carries a weapon whose kind asks for it, by what
 * that kind asks. A spool that has wound up is worth keeping wound, so it goes before everything (one that has not
 * is the least of what the unit carries, and waits its turn). A punish waits for whatever else there is to knock a
 * steady machine off balance, a redline for whatever else heats its own machine, and a surge, which takes all the
 * energy that is left, goes last of all.
 *
 * What comes later must still be paid for, and still fit under the heat limit, when its turn comes. So the weapons
 * are first gone through in the order they would otherwise be fired in (but a wound spool straight after the
 * blades), and those the energy and the heat run to are the ones fired now, in the order their kinds ask (a surge
 * among them is counted at the least it asks, and gets what the rest leave). When none fits, the old order stands,
 * and the unit vents or stops as it always did. A unit that carries none of these kinds fires as it always did.
 */
function fireOrder(state: BattleState, usable: Usable[], target: UnitState): Usable[] {
  const inOrder = bladesFirst(usable);
  const unit = activeUnit(state);
  const wound = (u: Usable): boolean => u.weapon.trait === 'spool' && (unit.spool[u.slot] ?? 0) > 0;
  const when = (u: Usable): number => firingRank(unit, u.slot, u.weapon, target);
  if (inOrder.every((u) => when(u) === 0)) return inOrder;
  // (A sort leaves what ranks alike in the order it was in.)
  const sorted = (list: Usable[], rank: (u: Usable) => number): Usable[] => [...list].sort((a, b) => rank(a) - rank(b));
  let { energy, heat } = unit;
  const fits = sorted(inOrder, (u) => (u.weapon.melee ? 0 : wound(u) ? 1 : 2)).filter((u) => {
    // A charged weapon was paid for when it was charged.
    const cost = u.weapon.charge ? 0 : u.weapon.energy;
    if (cost > energy || heat + u.weapon.heat > unit.heatLimit) return false;
    energy -= cost;
    heat += u.weapon.heat;
    return true;
  });
  return fits.length === 0 ? inOrder : sorted(fits, when);
}

/** Whether a machine has kept energy worth bracing for: at least half of what its buffer holds. */
export const saving = (unit: UnitState, catalog: Catalog): boolean => unit.kept > 0 && unit.kept * 2 >= bufferRoom(unit, catalog);

/**
 * Whether what a machine has kept is about to come down as one larger hit: it has kept a good part of a turn, it
 * carries a surge that it can still fire (a surge takes all the energy there is; any other weapon costs what it
 * costs, kept or not), and its next turn is one it takes and fires in. A machine that only spends a little less
 * than a turn gives keeps as much, turn after turn, and is nothing to brace for.
 */
export function looming(state: BattleState, unit: UnitState, catalog: Catalog): boolean {
  if (!saving(unit, catalog) || unit.overheated) return false;
  // A pilot who holds fires nothing in a round it holds: what it kept is for the round after.
  if (unit.abilities.hold !== undefined && nextTurnRound(state, unit) % unit.abilities.hold !== 0) return false;
  return WEAPON_SLOTS.some((slot) => {
    const weapon = weaponIn(unit.build, slot, catalog);
    return weapon?.trait === 'surge' && unit.ammo[slot] !== 0 && !(slot !== 'shoulder' && unit.parts.arms && unit.parts.arms.ap <= 0);
  });
}

/** Whether a unit with the habit of holding its fire is in a round it holds. */
export const holding = (state: BattleState, unit: UnitState): boolean => unit.abilities.hold !== undefined && state.round % unit.abilities.hold !== 0;

/** Shared shape of both policies: cool if a shot would overheat, else fire a safe weapon, else stop. */
function coolOrFire(
  state: BattleState, catalog: Catalog, usable: Usable[], targetId: string, part: FrameSlot,
): Action {
  const unit = activeUnit(state);
  const overheats = (u: Usable) => unit.heat + u.weapon.heat > unit.heatLimit;
  if (usable.some(overheats) && can(state, { type: 'cool' }, catalog)) return { type: 'cool' };
  const safe = usable.find((u) => !overheats(u));
  return safe ? { type: 'fire', weapon: safe.slot, target: targetId, part } : { type: 'endTurn' };
}

/**
 * Whether a boost now would take the unit past its heat limit, and cost it its next turn: only a booster that is
 * paid for in heat can. Nothing that flies itself boosts into that. (A boost that burns nothing changes nothing,
 * however hot the unit already is: a machine past its limit on ordinary jets boosts as it always did.)
 */
const scorches = (unit: UnitState, catalog: Catalog): boolean => {
  const { burn } = boostProfile(unit.build, catalog);
  return burn > 0 && unit.heat + burn > unit.heatLimit;
};
/** Whether the active unit may boost, and would not overheat by it. */
const mayBoost = (state: BattleState, catalog: Catalog): boolean => can(state, { type: 'boost' }, catalog) && !scorches(activeUnit(state), catalog);

/** A charge weapon that could be charged now, if there is one. */
function chargeable(state: BattleState, catalog: Catalog): Action | null {
  for (const slot of WEAPON_SLOTS) {
    const action: Action = { type: 'charge', weapon: slot };
    if (can(state, action, catalog)) return action;
  }
  return null;
}

/**
 * What a unit does to bring a blade to bear, when it holds one it has not swung this turn and has the energy to
 * boost in and swing it: the boost. Or, where only the heat of jets that burn stands in the way, the vent that
 * makes room for the boost and the swing after it. There is one vent a turn: where it would make room for the
 * boost and not for the swing, nothing is done for the blade (a boost no swing can follow is heat taken for
 * nothing), and the unit does with its turn what it can do without closing in. (A blade with reach is swung from
 * where the machine stands: nothing has to close in for it.)
 */
function toCloseIn(state: BattleState, catalog: Catalog): Action | null {
  const unit = activeUnit(state);
  if (unit.usedBoost || !can(state, { type: 'boost' }, catalog)) return null;
  const hot = scorches(unit, catalog);
  if (hot && !can(state, { type: 'cool' }, catalog)) return null;
  // How warm the unit would be once it had vented and boosted in: what a swing then adds has to fit under the limit.
  const vented = hot ? unit.heat - Math.min(unit.heat, coolingOn(state, unit, catalog)) + boostProfile(unit.build, catalog).burn : 0;
  const left = unit.energy - boostCost(unit, catalog) - (hot ? coolCost(unit, catalog) : 0);
  const swings = WEAPON_SLOTS.some((slot) => {
    const weapon = weaponIn(unit.build, slot, catalog);
    return closesIn(weapon) && !unit.fired.includes(slot) && unit.ammo[slot] !== 0 && left >= weapon!.energy
      && !(hot && vented + weapon!.heat > unit.heatLimit)
      && !(slot !== 'shoulder' && unit.parts.arms && unit.parts.arms.ap <= 0);
  });
  return swings ? { type: hot ? 'cool' : 'boost' } : null;
}

const armourShare = (unit: UnitState): number => {
  const parts = Object.values(unit.parts);
  return parts.reduce((sum, p) => sum + p!.ap, 0) / parts.reduce((sum, p) => sum + p!.maxAp, 0);
};

/**
 * Whether now is the moment for the active unit's module, by simple thresholds shared by enemies
 * and the automatic player. `foe` is who a painter would mark.
 */
function moduleAction(state: BattleState, catalog: Catalog, foe: UnitState): Action | null {
  const unit = activeUnit(state);
  const module = moduleOf(unit.build, catalog);
  if (!module) return null;
  const core = unit.parts.core!;
  let wanted: boolean;
  switch (module.effect) {
    // Heat is what a redline hits with: a machine that carries one keeps it until its next shot would be one too many.
    case 'coolant': {
      const carried = WEAPON_SLOTS.flatMap((slot) => weaponIn(unit.build, slot, catalog) ?? []);
      wanted = carried.some((weapon) => weapon.trait === 'redline')
        ? carried.some((weapon) => unit.heat + weapon.heat > unit.heatLimit)
        : unit.heat >= 50;
      break;
    }
    case 'barrier': wanted = core.ap < core.maxAp * 0.5; break;
    case 'chaff': wanted = core.ap < core.maxAp * 0.7; break;
    case 'nanites': wanted = armourShare(unit) < 0.6; break;
    case 'painter': wanted = foe.painted === 0; break;
    case 'limiter': wanted = unit.heat + LIMITER_HEAT <= 60 && unit.fired.length === 0; break;
    // Both heat the unit: neither is worth a lost turn.
    case 'overclock': wanted = unit.heat + OVERCLOCK_HEAT <= 70 && unit.fired.length === 0; break;
    // A pulse hits every core on the field, the one the client wants in one piece included.
    case 'shock': wanted = unit.side !== 'player' || state.objective.type !== 'disable'; break;
  }
  const action: Action = module.effect === 'painter' ? { type: 'module', target: foe.id } : { type: 'module' };
  return wanted && can(state, action, catalog) ? action : null;
}

function bruiserTarget(player: UnitState): FrameSlot {
  let best: FrameSlot = 'core';
  let bestRatio = Infinity;
  for (const slot of FRAME_SLOTS) { // core, legs, arms, head: earlier slots win ties
    const part = player.parts[slot];
    if (!part || part.ap <= 0) continue;
    const ratio = part.ap / part.maxAp;
    if (ratio < bestRatio) { bestRatio = ratio; best = slot; }
  }
  return best;
}

/** Works around the surviving parts, a different one each round, so damage spreads over the whole mech. */
function sprayerTarget(player: UnitState, round: number, offset: number): FrameSlot {
  const alive = FRAME_SLOTS.filter((slot) => (player.parts[slot]?.ap ?? 0) > 0);
  return alive.length > 0 ? alive[(round + offset) % alive.length] : 'core';
}

/** The ally a mender should see to: the one whose worst living part has lost the most. */
function mendAction(state: BattleState, catalog: Catalog): Action | null {
  const unit = activeUnit(state);
  let best: UnitState | null = null;
  let bestRatio = 1;
  for (const ally of state.units) {
    if (ally.side !== unit.side || ally.destroyed || ally.id === unit.id) continue;
    const slot = mendablePart(ally);
    if (!slot) continue;
    const ratio = ally.parts[slot]!.ap / ally.parts[slot]!.maxAp;
    if (ratio < bestRatio) { bestRatio = ratio; best = ally; }
  }
  const action: Action | null = best ? { type: 'mend', target: best.id } : null;
  return action && can(state, action, catalog) ? action : null;
}

/** Picks the next action for the active enemy from its behaviour profile. */
export function chooseEnemyAction(state: BattleState, catalog: Catalog): Action {
  const unit = activeUnit(state);
  const player = state.units.find((u) => u.side === 'player')!;

  // A pilot who holds fires nothing in a round it holds: it braces, where it can, and keeps the rest.
  if (holding(state, unit)) return can(state, { type: 'guard' }, catalog) ? { type: 'guard' } : { type: 'endTurn' };
  // A mender patches before anything else: mending is its whole turn.
  if (unit.abilities.mend !== undefined) {
    const mend = mendAction(state, catalog);
    if (mend) return mend;
  }
  const module = moduleAction(state, catalog, player);
  if (module) return module;
  // A charge weapon is charged before anything else is fired, so its energy is never spent elsewhere.
  const charge = chargeable(state, catalog);
  if (charge) return charge;
  const close = toCloseIn(state, catalog);
  if (close) return close;

  const usable = fireOrder(state, usableWeapons(state, catalog, player.id, ['shoulder', 'rightHand', 'leftHand']), player);
  const first = coolOrFire(state, catalog, usable, player.id, 'core');
  if (first.type === 'cool') return first;
  if (first.type === 'fire') {
    // A skirmisher darts in and out: it boosts every third round, which leaves openings to shoot its legs.
    if (unit.ai === 'skirmisher' && state.round % 3 === 0 && mayBoost(state, catalog)) {
      const cheapest = Math.min(...usable.map((u) => u.weapon.energy));
      if (unit.energy - boostCost(unit, catalog) >= cheapest) return { type: 'boost' };
    }
    let part: FrameSlot = 'core';
    if (unit.ai === 'skirmisher' && (player.parts.head?.ap ?? 0) > 0) part = 'head';
    if (unit.ai === 'bruiser') part = bruiserTarget(player);
    if (unit.ai === 'sprayer') part = sprayerTarget(player, state.round, state.units.indexOf(unit));
    return { ...first, part };
  }
  // Nothing left to fire: brace if the balance is going.
  if ((unit.stagger >= unit.staggerMax / 2 || unit.staggered > 0) && can(state, { type: 'guard' }, catalog)) return { type: 'guard' };
  return { type: 'endTurn' };
}

/** The chance the enemies have, on average, of hitting the unit's core with their first weapon. */
function averageThreat(state: BattleState, me: UnitState, enemies: UnitState[], catalog: Catalog): number {
  const chances = enemies.flatMap((enemy) => {
    const slot = WEAPON_SLOTS.find((s) => weaponIn(enemy.build, s, catalog));
    return slot ? [previewShot(state, enemy.id, slot, me.id, 'core', catalog).hitChance] : [];
  });
  return chances.length > 0 ? chances.reduce((a, b) => a + b, 0) / chances.length : 0;
}

/**
 * What to do with energy left over once the shooting is done: brace when the balance is going or
 * when a guard takes more off the expected damage than dodging would, otherwise boost.
 */
function stance(state: BattleState, me: UnitState, enemies: UnitState[], catalog: Catalog): Action | null {
  const boost = mayBoost(state, catalog);
  const guard = can(state, { type: 'guard' }, catalog);
  if (!boost) return guard ? { type: 'guard' } : null;
  if (guard) {
    if (me.stagger >= me.staggerMax / 2) return { type: 'guard' };
    const threat = averageThreat(state, me, enemies, catalog);
    // What a boost is worth here: on bad footing it carries less far, as the rules have it.
    const thrust = Math.max(0, boostProfile(me.build, catalog).thrust + (state.ground?.thrust ?? 0));
    const dodged = threat > 0 ? Math.max(10, threat - thrust) / threat : 1;
    if (guardFactor(me, catalog) < dodged) return { type: 'guard' };
  }
  return { type: 'boost' };
}

/** Enemies that make the others harder to beat, or that will not wait: these are shot before the rest. */
const isHelper = (unit: UnitState): boolean =>
  unit.fuse !== undefined || unit.abilities.aegis !== undefined || unit.abilities.mend !== undefined || unit.abilities.jam !== undefined;

/**
 * Who the automatic player shoots at, and at which part when the objective says so: the enemy the
 * objective names; failing that a helper, then a staggered enemy, then the weakest.
 */
function autoTarget(state: BattleState, enemies: UnitState[]): { target: UnitState; limb?: FrameSlot } {
  const weakest = (units: UnitState[]) => units.reduce((a, b) => (b.parts.core!.ap < a.parts.core!.ap ? b : a));
  const marked = objectiveTarget(state);
  const helpers = enemies.filter((e) => isHelper(e) && e !== marked);
  if (marked && !marked.destroyed) {
    // A machine wanted in one piece loses its legs, then its arms, and is never shot in the core.
    // Whatever mends or covers it goes first: limbs that grow back are never finished.
    if (state.objective.type === 'disable') {
      if (helpers.length > 0) return { target: weakest(helpers) };
      return { target: marked, limb: (['legs', 'arms'] as const).find((slot) => (marked.parts[slot]?.ap ?? 0) > 0) ?? 'legs' };
    }
    return { target: marked };
  }
  const reeling = enemies.filter((e) => e.staggered > 0);
  return { target: weakest(helpers.length > 0 ? helpers : reeling.length > 0 ? reeling : enemies) };
}

/**
 * A plain, competent player used by simulations, tests and the Auto Turn action: braces for a bomb, plays to the objective, uses its module when it helps, charges and closes
 * in when its weapons need that (but keeps its boost for dodging when the battle only has to be outlasted), cools before overheating, shoots helpers and staggered enemies
 * first and the weakest one otherwise (its legs when it is too nimble to hit), pushing with its
 * heaviest weapons first, spends leftover energy on a boost or a guard, and patches a failing core
 * last of all, because a field repair ends the turn.
 */
export function chooseAutoPlayerAction(state: BattleState, catalog: Catalog): Action {
  const me = activeUnit(state);
  const choice = autoChoice(state, catalog);
  const overdrive: Action = { type: 'overdrive' };
  if (!can(state, overdrive, catalog) || state.units.every((u) => u.side !== 'enemy' || u.destroyed)) return choice;
  // A full meter is spent where it does most: Iron Skin when the core is going, Deadeye before the
  // first shot of a turn, Second Wind once the turn has been fired empty.
  const core = me.parts.core!;
  if (me.overdrive === 'iron-skin') return core.ap < core.maxAp * 0.6 ? overdrive : choice;
  // A weapon that was only charged this turn has not been fired: it is in `fired` so that it waits a turn. (But a
  // rapid weapon is charged again in the turn it fired: charged or not, it has been fired if it has spun.)
  const shot = me.fired.some((slot) => !me.charged.includes(slot) || (!!weaponIn(me.build, slot, catalog)?.rapid && me.spun.includes(slot)));
  if (me.overdrive === 'deadeye') return choice.type === 'fire' && !shot ? overdrive : choice;
  const spent = shot && !['fire', 'charge', 'module', 'cool'].includes(choice.type);
  return spent ? overdrive : choice;
}

/** What the automatic player would do with no Overdrive to think about. */
function autoChoice(state: BattleState, catalog: Catalog): Action {
  const me = activeUnit(state);
  const enemies = state.units.filter((u) => u.side === 'enemy' && !u.destroyed);
  if (enemies.length === 0) return { type: 'endTurn' };

  if (!me.usedBoost && !me.usedGuard) {
    // A bomb that goes off before the next turn, a charged shot that is about to be fired, or a surge that is about
    // to be fired with what its machine kept on top of a turn, is braced for now, while there is energy for it.
    const incoming = enemies.some((e) => e.fuse === 1 || e.charged.length > 0 || looming(state, e, catalog));
    if (incoming && can(state, { type: 'guard' }, catalog)) return { type: 'guard' };
    // A battle that only has to be outlasted is fought from cover: stance first, shooting with what is left.
    if (state.objective.type === 'survive') {
      const braced = stance(state, me, enemies, catalog);
      if (braced) return braced;
    }
  }

  const { target, limb } = autoTarget(state, enemies);
  const part: FrameSlot = limb ?? 'core';

  const module = moduleAction(state, catalog, target);
  if (module) return module;
  const charge = chargeable(state, catalog);
  if (charge) return charge;
  const close = toCloseIn(state, catalog);
  if (close) return close;

  let usable = usableWeapons(state, catalog, target.id, ['rightHand', 'leftHand', 'shoulder']);
  // In a battle that only has to be outlasted the blade stays sheathed: a strike spends the boost,
  // and the boost is what keeps a light mech alive until the last round. (A blade with reach spends none.)
  if (state.objective.type === 'survive') usable = usable.filter((u) => !closesIn(u.weapon));
  if (limb) {
    // Once a limb is gone, the rest of a burst goes on into the core at half strength: no weapon is
    // fired whose leftover shots could finish a machine that has to survive.
    usable = usable.filter((u) => {
      const shot = previewShot(state, me.id, u.slot, target.id, limb, catalog);
      return (shot.shots - 1) * Math.ceil(shot.damage / 2) < target.parts.core!.ap;
    });
  }
  // A salvo aimed at something else also lands on the core of a machine wanted in one piece: it stays
  // in its rack when that hit could be the one that finishes the machine.
  const wanted = state.objective.type === 'disable' ? objectiveTarget(state) : undefined;
  if (wanted && !wanted.destroyed && wanted.id !== target.id) {
    // And what leaps on from a fork lands on a core as well: of the machine next along the line.
    const lands = (u: Usable): number => (u.weapon.trait === 'salvo' ? 1
      : u.weapon.trait === 'fork' && forkTarget(state, me.id, target.id)?.id === wanted.id ? (u.weapon.traitPower ?? 0) / 100 : 0);
    usable = usable.filter((u) => Math.ceil(previewShot(state, me.id, u.slot, wanted.id, 'core', catalog).damage * lands(u)) < wanted.parts.core!.ap);
  }
  // A target that will outlast this turn's volley, and that the volley can knock off balance, gets the
  // hardest-pushing weapons first, so the rest land on a staggered mech. Small fry is shot as it comes.
  usable = pushFirst(state, me, usable, target, part, catalog);
  const choice = coolOrFire(state, catalog, fireOrder(state, usable, target), target.id, part);
  // A surge leaves nothing over for a stance: the stance is taken first, where the surge still gets the least it
  // asks. (Flown without one, a machine that carries a surge is hit far more than it need be.)
  if (choice.type === 'fire' && weaponIn(me.build, choice.weapon, catalog)!.trait === 'surge') {
    const least = weaponIn(me.build, choice.weapon, catalog)!.energy;
    const boost: Action = { type: 'boost' };
    const guard: Action = { type: 'guard' };
    const leaves = (action: Action): boolean =>
      (action.type === 'boost' ? mayBoost(state, catalog) : can(state, action, catalog))
      && me.energy - (action.type === 'boost' ? boostCost(me, catalog) : guardCost(me, catalog)) >= least;
    // The stance it would take with energy to spare; failing that the other one, which is better than none. (One
    // stance a turn: a machine that has taken its own is refused both.)
    const first = stance(state, me, enemies, catalog);
    const braced = first && [first, first.type === 'boost' ? guard : boost].find(leaves);
    if (braced) return braced;
  }
  if (choice.type === 'fire' && !limb) {
    const legs = target.parts.legs;
    const odds = previewShot(state, me.id, choice.weapon, target.id, 'core', catalog).hitChance;
    return odds < 50 && legs && legs.ap > 0 ? { ...choice, part: 'legs' } : choice;
  }
  if (choice.type === 'endTurn') {
    const braced = stance(state, me, enemies, catalog);
    if (braced) return braced;
    // A field repair ends the turn, so a failing core is patched last: after everything has been fired
    // and the stance taken, in place of simply ending the turn.
    const core = me.parts.core!;
    const repair: Action = { type: 'repair', part: 'core' };
    return core.ap < core.maxAp * 0.35 && can(state, repair, catalog) ? repair : choice;
  }
  return choice;
}

/** One action of a battle: whoever's turn it is acts, the policy for the player and the profiles for enemies. */
export function stepBattle(
  state: BattleState, catalog: Catalog, playerPolicy: (s: BattleState, c: Catalog) => Action,
): BattleState {
  const choose = activeUnit(state).side === 'player' ? playerPolicy : chooseEnemyAction;
  return applyAction(state, choose(state, catalog), catalog);
}

/** Plays the battle to its outcome, action by action. */
export function runBattle(
  state: BattleState, catalog: Catalog, playerPolicy: (s: BattleState, c: Catalog) => Action,
): BattleState {
  while (state.outcome === 'ongoing') state = stepBattle(state, catalog, playerPolicy);
  return state;
}
