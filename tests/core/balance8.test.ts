import { chooseAutoPlayerAction, runBattle } from '../../src/core/ai';
import { ARCHETYPES, archetypeOf, type Archetype } from '../../src/core/archetype';
import { arenaMission } from '../../src/core/arena';
import type { OverdriveId } from '../../src/core/battle';
import { generateBoard, swarmContract } from '../../src/core/board';
import { prototypesIn, validatePlayerBuild } from '../../src/core/build';
import type { Mission } from '../../src/core/campaign';
import { newGame } from '../../src/core/game';
import { playMission } from '../../src/core/mission';
import { perkEffects } from '../../src/core/pilot';
import type { Build } from '../../src/core/types';
import { ALL_ENEMIES, ARENA } from '../../src/content/arena';
import { ARCHETYPE_BUILDS, prototypeBuild } from '../../src/content/archetypeBuilds';
import { BOARD_TEXT } from '../../src/content/board';
import { MISSIONS } from '../../src/content/missions';
import { CATALOG, PROTOTYPES, STARTER_BUILD } from '../../src/content/parts';
import { PERKS } from '../../src/content/perks';

/**
 * The seven prototypes and the Saker, flown by the game's own pilot. Each prototype in the late build the game
 * proposes for its class, against the same build with the ordinary part in its place, on contracts that tell
 * builds apart: three ranks of the arena, two contracts of the story's end, four of the late board and two swarms,
 * as they are offered and on Severe terms (twice the opposition).
 *
 * What is held is what the round's plan says was measured over a hundred flights a contract, with room for the
 * eight a contract a test has time for: a prototype costs its class nothing on the terms a contract is offered
 * on; on Severe terms the seven together win clearly more, and the three whose rule weighs most (the blade that
 * needs no boost, the weapon charged again at once, the salvo that always fires three) each do; no contract
 * goes from a long shot to a sure thing; and for every prototype there is a fight the ordinary part still
 * flies at least as well (for the Trident: a swarm, which is what a salvo is for). And of the Saker: with the same things fitted it is not the machine a Sovereign is, and what
 * its ready core is worth is an Overdrive in every battle.
 */
const { aim, evasion, energy, cooling, repairs, armour } = perkEffects({ marksman: 2, plating: 2, capacitor: 1, heatsinks: 1 }, PERKS);
const VETERAN = { aim, evasion, energy, cooling, repairs, armour };
const seedOf = (flight: number): number => (flight % 2 ? flight * 7919 : flight * 104729 + 13);
const FLIGHTS = 8;
const game = newGame(CATALOG, STARTER_BUILD);
const text = { client: '', win: '' };
const CONTRACTS: [string, Mission][] = [
  ...[6, 8, 9].map((rank): [string, Mission] => [`arena ${rank}`, arenaMission(game, ARENA[rank - 1], text)]),
  ...['hadron-5', 'finale-hadron'].map((id): [string, Mission] => [id, MISSIONS.find((mission) => mission.id === id)!]),
  ['board 40.0', generateBoard(40, 0, BOARD_TEXT)[0]],
  ...generateBoard(47, 0, BOARD_TEXT).map((mission, i): [string, Mission] => [`board 47.${i}`, mission]),
  ['swarm 40', swarmContract(40, 0, BOARD_TEXT)],
  // A swarm of the later board: where a salvo that goes to every machine is at its best.
  ['swarm 64', swarmContract(64, 0, BOARD_TEXT)],
];
const SCALES = [1, 2];
/** The ordinary part a prototype is set against, where the build the game proposes has nothing of its kind in that place. */
const ORDINARY: Partial<Record<Archetype, Partial<Build>>> = { bastion: { leftHand: 'shd-barrier' } };

function wins(build: Build, mission: Mission, factor: number, overdrive?: OverdriveId): number {
  let won = 0;
  for (let flight = 1; flight <= FLIGHTS; flight++) {
    const end = playMission(build, mission, ALL_ENEMIES, CATALOG, seedOf(flight), (s) => runBattle(s, CATALOG, chooseAutoPlayerAction), {
      mods: VETERAN, enemyScale: (mission.scale ?? 1) * factor, ...(overdrive ? { overdrive } : {}),
    });
    if (end.outcome === 'victory') won += 1;
  }
  return won;
}
const share = (won: number, flown: number): number => Math.round((1000 * won) / flown) / 10;

/** By class and scale: the wins of the ordinary build and of the one with the prototype, contract by contract. */
interface Cell { usual: number[]; proto: number[] }
const cells = new Map<string, Cell>();
const at = (kind: Archetype, factor: number): Cell => cells.get(`${kind}|${factor}`)!;
const total = (counts: number[]): number => counts.reduce((sum, n) => sum + n, 0);
const FLOWN = FLIGHTS * CONTRACTS.length;

beforeAll(() => {
  for (const kind of ARCHETYPES) {
    const usual = { ...ARCHETYPE_BUILDS[kind].late, ...ORDINARY[kind] } as Build;
    const proto = prototypeBuild(kind, ARCHETYPE_BUILDS[kind].late, CATALOG);
    for (const factor of SCALES) {
      cells.set(`${kind}|${factor}`, {
        usual: CONTRACTS.map(([, mission]) => wins(usual, mission, factor)),
        proto: CONTRACTS.map(([, mission]) => wins(proto, mission, factor)),
      });
    }
  }
}, 240_000);

describe('what is flown', () => {
  test('the late build of each class, and the same build with its prototype and no other: both are builds a pilot may fly, of the class', () => {
    for (const kind of ARCHETYPES) {
      const usual = { ...ARCHETYPE_BUILDS[kind].late, ...ORDINARY[kind] } as Build;
      const proto = prototypeBuild(kind, ARCHETYPE_BUILDS[kind].late, CATALOG);
      expect(validatePlayerBuild(usual, CATALOG), kind).toEqual([]);
      expect(validatePlayerBuild(proto, CATALOG), kind).toEqual([]);
      expect([archetypeOf(usual, CATALOG), archetypeOf(proto, CATALOG)], kind).toEqual([kind, kind]);
      expect(prototypesIn(usual, CATALOG), kind).toEqual([]);
      expect(prototypesIn(proto, CATALOG), kind).toEqual([PROTOTYPES[kind]]);
    }
    expect(CONTRACTS).toHaveLength(11);
  });
});

describe('a prototype in the late build of its class', () => {
  test('costs the class nothing on the terms a contract is offered on', () => {
    for (const kind of ARCHETYPES) {
      const { usual, proto } = at(kind, 1);
      // (Measured over a hundred flights: every class wins as often or a little more. Here: within six in a hundred.)
      expect(share(total(proto), FLOWN), kind).toBeGreaterThanOrEqual(share(total(usual), FLOWN) - 6);
    }
    const all = ARCHETYPES.reduce((sum, kind) => ({ usual: sum.usual + total(at(kind, 1).usual), proto: sum.proto + total(at(kind, 1).proto) }), { usual: 0, proto: 0 });
    expect(all.proto).toBeGreaterThanOrEqual(all.usual);
  });

  test('on Severe terms the seven together win clearly more, and none clearly less', () => {
    const all = ARCHETYPES.reduce((sum, kind) => ({ usual: sum.usual + total(at(kind, 2).usual), proto: sum.proto + total(at(kind, 2).proto) }), { usual: 0, proto: 0 });
    const flown = FLOWN * ARCHETYPES.length;
    // (Measured: 32 in a hundred without, 42 with.)
    expect(share(all.proto, flown) - share(all.usual, flown)).toBeGreaterThanOrEqual(5);
    expect(share(all.proto, flown) - share(all.usual, flown)).toBeLessThanOrEqual(20);
    for (const kind of ARCHETYPES) {
      const { usual, proto } = at(kind, 2);
      expect(share(total(proto), FLOWN), kind).toBeGreaterThanOrEqual(share(total(usual), FLOWN) - 8);
    }
  });

  test('the three whose rule weighs most each win more on Severe terms: the Partisan, the Metronome, the Trident', () => {
    for (const kind of ['duellist', 'marksman', 'artillery'] as const) {
      const { usual, proto } = at(kind, 2);
      // (Measured: twelve to fifteen in a hundred more.)
      expect(total(proto), kind).toBeGreaterThan(total(usual));
    }
  });

  test('no contract goes from a long shot to a sure thing', () => {
    for (const kind of ARCHETYPES) {
      for (const factor of SCALES) {
        const { usual, proto } = at(kind, factor);
        CONTRACTS.forEach(([name], i) => {
          // One flight in eight or none, to every flight won.
          expect(usual[i] <= 1 && proto[i] === FLIGHTS, `${kind} x${factor} ${name}: ${usual[i]} -> ${proto[i]} of ${FLIGHTS}`).toBe(false);
        });
      }
    }
  });

  test('and for each of them there is a fight the ordinary part still flies at least as well', () => {
    for (const kind of ARCHETYPES) {
      const held = SCALES.some((factor) => {
        const { usual, proto } = at(kind, factor);
        // (Not a fight both always win or both always lose: one that is a fight.)
        return CONTRACTS.some((_, i) => usual[i] >= proto[i] && usual[i] > 0 && proto[i] < FLIGHTS);
      });
      expect(held, kind).toBe(true);
    }
  });

  test('and for most of them one it flies better outright: a prototype is another build, not the same build with more of everything', () => {
    // (A tie is not counted here. Over these eight flights a contract: five of the seven. Over a hundred, as the
    // round's plan has it: six, and of the Partisan none was found.)
    const outright = ARCHETYPES.filter((kind) => SCALES.some((factor) => {
      const { usual, proto } = at(kind, factor);
      return CONTRACTS.some((_, i) => usual[i] > proto[i]);
    }));
    expect(outright.length).toBeGreaterThanOrEqual(4);
    // The salvo that fires three is one of them, and where it is outdone is a swarm: what a salvo at every machine is for.
    const { usual, proto } = at('artillery', 2);
    const swarms = CONTRACTS.map(([name], i) => (name.startsWith('swarm') ? usual[i] - proto[i] : 0));
    expect(Math.max(...swarms)).toBeGreaterThan(0);
  });
});

describe('the Saker, with the things of the late duellist fitted to it', () => {
  const things = ARCHETYPE_BUILDS.duellist.late;
  const on = (frame: string): Build => ({ ...things, head: `head-${frame}`, core: `core-${frame}`, arms: `arms-${frame}`, legs: `legs-${frame}` });
  const flown = (frame: string, overdrive?: OverdriveId): number => total(CONTRACTS.map(([, mission]) => wins(on(frame), mission, 2, overdrive)));
  let saker = 0;
  let ready = 0;
  let sovereign = 0;
  beforeAll(() => {
    saker = flown('saker');
    ready = flown('saker', 'second-wind');
    sovereign = flown('sovereign');
  }, 240_000);

  test('both frames carry them', () => {
    for (const frame of ['saker', 'sovereign']) expect(validatePlayerBuild(on(frame), CATALOG), frame).toEqual([]);
  });

  test('on Severe terms it is not the machine a Sovereign is', () => {
    // (Measured over five hundred flights: the Saker 52 in a hundred, the Sovereign 70.)
    expect(sovereign).toBeGreaterThan(saker);
  });

  test('its ready core is worth an Overdrive in every battle: it wins more with one than without', () => {
    // (Measured: 52 in a hundred without an Overdrive, 73 with Second Wind.)
    expect(ready).toBeGreaterThan(saker);
  });
});
