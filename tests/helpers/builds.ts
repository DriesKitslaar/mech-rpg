import { ARCHETYPES } from '../../src/core/archetype';
import { BUILD_SLOTS, buy, equip, saveLoadout, type GameState } from '../../src/core/game';
import type { Build } from '../../src/core/types';
import { ARCHETYPE_BUILDS } from '../../src/content/archetypeBuilds';
import { WORLD } from '../../src/content/codex';
import { CATALOG } from '../../src/content/parts';
import { done } from './app';

/** The game with a build bought and fitted, whatever it costs: the pilot's money is as it was. */
export function wearing(base: GameState, build: Build): GameState {
  let game: GameState = { ...base, credits: 9_999_999 };
  const parts = Object.values(build).filter((id): id is string => id !== undefined);
  for (const id of new Set(parts)) while ((game.inventory[id] ?? 0) < parts.filter((other) => other === id).length) game = buy(game, id, CATALOG);
  // Twice over: a part may only fit once another has been changed.
  for (let pass = 0; pass < 2; pass++) {
    for (const slot of BUILD_SLOTS) {
      const id = build[slot];
      try {
        if (id === undefined && game.build[slot] !== undefined) game = equip(game, slot, null, CATALOG);
        else if (id !== undefined && game.build[slot] !== id) game = equip(game, slot, id, CATALOG);
      } catch { /* the next pass */ }
    }
  }
  expect(game.build).toEqual(build);
  return { ...game, credits: base.credits };
}

/** A game as it was kept before the game knew which machine is on the floor: the same game, with no word of one. */
export function beforeMachines(game: GameState): GameState {
  const { machine: _none, ...rest } = game;
  return rest;
}

/**
 * A pilot at the war with the late build of every class saved, in the order of the classes, and the last of them
 * (the all-rounder's) on the floor: the machine of the seventh place.
 */
export function hangar(extra: Partial<GameState> = {}): GameState {
  let game: GameState = { ...done('intro-1', 'intro-2', 'hadron-1', 'lumen-1', 'undertow-1', 'hadron-2', 'lumen-2', 'undertow-2', 'rival-1', 'choice-lumen'), credits: 9_999_999 };
  ARCHETYPES.forEach((kind, slot) => { game = saveLoadout(wearing(game, ARCHETYPE_BUILDS[kind].late), slot); });
  return { ...game, credits: 5000, codex: WORLD.map((entry) => entry.id), scenes: ['act-1', 'act-2'], arenaRank: 3, lessons: ['momentum', 'rout'], met: ['tank', 'gun-turret'], ...extra };
}
