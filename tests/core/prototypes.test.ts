import { ARCHETYPES } from '../../src/core/archetype';
import { reached, stockFor } from '../../src/core/campaign';
import { isValidState, newGame, type GameState } from '../../src/core/game';
import { MAX_COUNT } from '../../src/core/kept';
import { PROTOTYPE_AT, SAKER_AT, prototypeOut, prototypesOut, provedAs, proving, recordProved } from '../../src/core/prototypes';
import type { Part } from '../../src/core/types';
import { MISSIONS } from '../../src/content/missions';
import { CATALOG, STARTER_BUILD } from '../../src/content/parts';

const fresh = (more: Partial<GameState> = {}): GameState => ({ ...newGame(CATALOG, STARTER_BUILD), ...more });

describe('what a raised win counts for', () => {
  test('the figures: six for a class, and the four steps of the Saker', () => {
    expect(PROTOTYPE_AT).toBe(6);
    expect(SAKER_AT).toEqual([15, 30, 45, 60]);
  });

  test('a raised win counts its level for the class it was flown in', () => {
    const one = recordProved(fresh(), 'lancer', 3);
    expect(provedAs(one, 'lancer')).toBe(3);
    for (const kind of ARCHETYPES.filter((k) => k !== 'lancer')) expect(provedAs(one, kind), kind).toBe(0);
    const three = recordProved(recordProved(one, 'lancer', 1), 'lancer', 2);
    expect(provedAs(three, 'lancer')).toBe(6);
    // Another class is counted beside it and takes nothing from it.
    const both = recordProved(three, 'bastion', 2);
    expect([provedAs(both, 'lancer'), provedAs(both, 'bastion')]).toEqual([6, 2]);
    // The game handed in is not written on.
    expect(one.proved).toEqual({ lancer: 3 });
  });

  test('Standard, and a level there is none of, count nothing', () => {
    const game = recordProved(fresh(), 'lancer', 2);
    for (const level of [0, 4, -1, 1.5, Number.NaN]) expect(recordProved(game, 'lancer', level), String(level)).toBe(game);
  });

  test('a count stops where a kept count may stand', () => {
    const game = fresh({ proved: { lancer: MAX_COUNT - 1 } });
    expect(provedAs(recordProved(game, 'lancer', 3), 'lancer')).toBe(MAX_COUNT);
  });

  test('a count that is no count is read as nothing', () => {
    for (const odd of [1.5, -1, MAX_COUNT + 1, Number.NaN, '6', null]) {
      expect(provedAs({ proved: { lancer: odd } } as unknown as GameState, 'lancer'), String(odd)).toBe(0);
    }
    expect(provedAs({ proved: [6] } as unknown as GameState, 'lancer')).toBe(0);
    expect(provedAs({}, 'lancer')).toBe(0);
    // A class that is no class of this game's has no count, whatever is written against it.
    expect(provedAs({ proved: { toString: 6 } } as unknown as GameState, 'toString' as never)).toBe(0);
  });

  test('the total is counted from the raised wins: one for Hazard, two for Severe, three for Ruinous', () => {
    expect(proving(fresh({ raised: [4, 3, 2] }))).toBe(4 + 6 + 6);
    expect(proving(fresh({ raised: [1, 0, 0] }))).toBe(1);
    expect(proving(fresh({ raised: [0, 0, 20] }))).toBe(60);
    expect(proving(fresh())).toBe(0);
    // Counts that cannot be read are none at all, as the record has them.
    expect(proving({ raised: [4, 3] })).toBe(0);
    expect(proving({ raised: [4, 3, 2.5] })).toBe(0);
  });

  test('a prototype is out at six for its class', () => {
    expect(prototypeOut(fresh({ proved: { lancer: PROTOTYPE_AT - 1 } }), 'lancer')).toBe(false);
    expect(prototypeOut(fresh({ proved: { lancer: PROTOTYPE_AT } }), 'lancer')).toBe(true);
    expect(prototypeOut(fresh({ proved: { lancer: PROTOTYPE_AT + 1 } }), 'lancer')).toBe(true);
    expect(prototypeOut(fresh({ proved: { lancer: PROTOTYPE_AT } }), 'bastion')).toBe(false);
    expect(prototypesOut(fresh())).toBe(0);
    expect(prototypesOut(fresh({ proved: { lancer: 6, bastion: 9, duellist: 5 } }))).toBe(2);
    expect(prototypesOut(fresh({ proved: Object.fromEntries(ARCHETYPES.map((kind) => [kind, 6])) }))).toBe(ARCHETYPES.length);
  });
});

describe('the two conditions', () => {
  test('proved:<class> is so once that class has its six', () => {
    expect(reached(fresh({ proved: { lancer: 5 } }), 'proved:lancer', MISSIONS)).toBe(false);
    expect(reached(fresh({ proved: { lancer: 6 } }), 'proved:lancer', MISSIONS)).toBe(true);
    expect(reached(fresh({ proved: { lancer: 6 } }), 'proved:bastion', MISSIONS)).toBe(false);
    // A class there is none of is never proved, whatever a kept game says of it.
    expect(reached(fresh({ proved: { nobody: 9 } as never }), 'proved:nobody', MISSIONS)).toBe(false);
    expect(reached(fresh({ proved: { lancer: 6 } }), 'proved:', MISSIONS)).toBe(false);
  });

  test('proving:<n> is so once the total is at least n', () => {
    expect(reached(fresh({ raised: [14, 0, 0] }), 'proving:15', MISSIONS)).toBe(false);
    expect(reached(fresh({ raised: [15, 0, 0] }), 'proving:15', MISSIONS)).toBe(true);
    expect(reached(fresh({ raised: [0, 8, 0] }), 'proving:15', MISSIONS)).toBe(true);
    expect(reached(fresh(), 'proving:1', MISSIONS)).toBe(false);
    expect(reached(fresh({ raised: [1, 0, 0] }), 'proving:1', MISSIONS)).toBe(true);
    // A number that is no number is never reached.
    expect(reached(fresh({ raised: [9, 9, 9] }), 'proving:x', MISSIONS)).toBe(false);
  });

  test('they join the others as any condition does', () => {
    const game = fresh({ proved: { lancer: 6 }, raised: [6, 0, 0] });
    expect(reached(game, 'proved:lancer&proving:6', MISSIONS)).toBe(true);
    expect(reached(game, 'proved:lancer&proving:7', MISSIONS)).toBe(false);
    expect(reached(game, 'proved:bastion|proving:6', MISSIONS)).toBe(true);
    expect(reached(game, '!proved:bastion', MISSIONS)).toBe(true);
  });
});

describe('the shelf', () => {
  const part = (id: string): Part => ({ ...CATALOG['bst-sprint'], id } as Part);
  const parts = [part('plain'), part('for-lancers'), part('for-the-total')];
  const unlocks = { 'for-lancers': 'proved:lancer', 'for-the-total': 'proving:15' };
  const shelf = (game: GameState): string[] => stockFor(game, parts, unlocks, MISSIONS).map((p) => p.id);

  test('what is earned on raised terms is sold to whoever earned it', () => {
    expect(shelf(fresh())).toEqual(['plain']);
    expect(shelf(fresh({ proved: { lancer: 6 } }))).toEqual(['plain', 'for-lancers']);
    expect(shelf(fresh({ raised: [15, 0, 0] }))).toEqual(['plain', 'for-the-total']);
    expect(shelf(fresh({ proved: { lancer: 6 }, raised: [0, 0, 5] }))).toEqual(['plain', 'for-lancers', 'for-the-total']);
  });

  test('a later telling hands none of it out', () => {
    expect(shelf(fresh({ cycle: 3 }))).toEqual(['plain']);
    expect(shelf(fresh({ cycle: 3, proved: { lancer: 5 }, raised: [14, 0, 0] }))).toEqual(['plain']);
    // And what was earned stays earned through it.
    expect(shelf(fresh({ cycle: 3, proved: { lancer: 6 } }))).toEqual(['plain', 'for-lancers']);
  });
});

describe('a kept game', () => {
  test('one from before the round is the game it was', () => {
    const old = fresh({ raised: [3, 2, 1] });
    expect(isValidState(old, CATALOG)).toBe(true);
    expect('proved' in old).toBe(false);
    expect(proving(old)).toBe(10);
    for (const kind of ARCHETYPES) expect(provedAs(old, kind)).toBe(0);
  });

  test('what may be written of the classes, and what may not', () => {
    for (const proved of [{}, { lancer: 6 }, { lancer: 0, bastion: 12 }, Object.fromEntries(ARCHETYPES.map((kind) => [kind, 9]))]) {
      expect(isValidState(fresh({ proved }), CATALOG), JSON.stringify(proved)).toBe(true);
    }
    // A plain word this version does not know is kept, as it is of the wins by class: a later one may know it.
    expect(isValidState(fresh({ proved: { hauler: 2 } as never }), CATALOG)).toBe(true);
    for (const odd of [{ lancer: 1.5 }, { lancer: -1 }, { lancer: '6' }, { lancer: null }, { 'not a word': 1 }, { lancer: 1_000_001 }, [], [6], 'x', 6, null]) {
      expect(isValidState({ ...fresh(), proved: odd } as unknown, CATALOG), JSON.stringify(odd)).toBe(false);
    }
  });
});
