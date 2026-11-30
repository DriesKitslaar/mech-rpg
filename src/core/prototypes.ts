import { ARCHETYPES, type Archetype } from './archetype';
import type { GameState } from './game';
import { MAX_COUNT } from './kept';
import { TOP_STAKE, raisedAt } from './stakes';

/**
 * What raised terms are flown for. A contract won on raised terms counts its level (one on Hazard,
 * two on Severe, three on Ruinous) twice over: for the class of machine it was flown in, and in all.
 * Nothing a yard builds is sold until the Proof House has passed it, and it passes a part by seeing
 * it flown where it is dangerous: it sells a class's prototype to a pilot who has flown that class
 * to six, and its own test frame, part by part, to a pilot whose total has come far enough.
 *
 * By class the count is kept with the game (`GameState.proved`). The total is counted from the wins
 * on raised terms the game has kept since those terms were there (`GameState.raised`): a pilot who
 * raised them before anybody counted by class has lost nothing of it.
 */

/** What a class has to count before its prototype is sold: six on Hazard, three on Severe, two on Ruinous, or any mix. */
export const PROTOTYPE_AT = 6;
/** What the total has to count before each part of the Saker is sold: its head, its arms, its legs, its core. */
export const SAKER_AT: readonly number[] = [15, 30, 45, 60];

type Kept = Pick<GameState, 'proved'>;
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_COUNT;
const isClass = (kind: unknown): kind is Archetype => (ARCHETYPES as readonly unknown[]).includes(kind);

/** What a class counts: the levels of the raised contracts won in a machine of it. Read with care: what is no count is none. */
export function provedAs(game: Kept, kind: Archetype): number {
  const proved: unknown = game.proved;
  if (typeof proved !== 'object' || proved === null || Array.isArray(proved) || !isClass(kind) || !Object.hasOwn(proved, kind)) return 0;
  const count = (proved as Record<string, unknown>)[kind];
  return isCount(count) ? count : 0;
}

/** What the wins on raised terms count in all, whatever they were flown in: each its level. */
export function proving(game: Pick<GameState, 'raised'>): number {
  let total = 0;
  for (let level = 1; level <= TOP_STAKE; level++) total += level * raisedAt(game, level);
  return total;
}

/** Writes a contract won on raised terms down against the class it was flown in, for its level. Standard counts nothing. */
export function recordProved<T extends Kept>(game: T, kind: Archetype, level: number): T {
  if (!Number.isInteger(level) || level < 1 || level > TOP_STAKE || !isClass(kind)) return game;
  // What is kept of the other classes stays as it is (a plain word a later version knows among them).
  const kept: unknown = game.proved;
  const others = typeof kept === 'object' && kept !== null && !Array.isArray(kept) ? kept : {};
  return { ...game, proved: { ...others, [kind]: Math.min(MAX_COUNT, provedAs(game, kind) + level) } };
}

/** Whether a class has counted far enough for its prototype to be sold. */
export const prototypeOut = (game: Kept, kind: Archetype): boolean => provedAs(game, kind) >= PROTOTYPE_AT;
/** How many classes have. */
export const prototypesOut = (game: Kept): number => ARCHETYPES.filter((kind) => prototypeOut(game, kind)).length;
/** Whether a word is a class: for whoever reads one out of a condition. */
export const isArchetype = isClass;
