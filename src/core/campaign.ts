import type { Archetype } from './archetype';
import type { EnemyMark, OverdriveId } from './battle';
import type { Support } from './battle';
import type { GameState } from './game';
import { keptIds } from './kept';
import type { JobKind } from './jobs';
import { crownsHeld } from './masters';
import { isArchetype, prototypeOut, proving } from './prototypes';
import { seatHeld } from './seat';
import type { Build, Objective, Part } from './types';

export type Faction = 'hadron' | 'lumen' | 'undertow';
/**
 * Where a contract sits in the story. In order: the introductions; two contracts for each client;
 * the rival; the choice of a client; that client's path; its finale; the audit; the verdict.
 * The patrol stands outside the story.
 */
export type MissionPhase = 'patrol' | 'intro' | 'faction' | 'rival' | 'choice' | 'path' | 'finale' | 'audit' | 'verdict' | 'side';
/**
 * How the pilot ends the story: by enforcing the foreclosure, by defaulting on it, or, where the
 * story has been told before and the pilot has what it takes, by holding the meeting that can undo it.
 */
export type Verdict = 'enforce' | 'default' | 'quorum';
/** The story's phases in the order they are played. */
const STAGES: MissionPhase[] = ['intro', 'faction', 'rival', 'choice', 'path', 'finale', 'audit', 'verdict'];

/**
 * Something said over a battle: when it opens, when a round begins, when it is won; when one enemy
 * is left of several (`last`); or when the pilot's core is below half its armour (`hurt`).
 */
export interface TalkLine {
  at: 'start' | 'win' | 'last' | 'hurt' | number;
  /** Said only in a game whose cycle is at least this. Cycles count from 0: a line with 1 is kept for the second telling. */
  cycle?: number;
  who: string;
  /** Sprite id of the speaker's face, if they have one. */
  portrait?: string;
  text: string;
}

/**
 * What is explained to a pilot once, the first time it happens to them: why a kill gave a weapon
 * back (`momentum`), why a machine that was not hit is leaving (`rout`), and what it means that their
 * own machine is running hot (`heat`). In the order they are said where more than one comes at once.
 */
export const LESSONS = ['momentum', 'rout', 'heat'] as const;
export type Lesson = typeof LESSONS[number];
/** A lesson's line: who says it, and what. */
export type LessonLine = Pick<TalkLine, 'who' | 'portrait' | 'text'>;

export interface Battle {
  enemies: string[];
  /** Machines that are not on the field at the start: they come on in this order as room is made. See `BattleState.reserve`. */
  reserve?: string[];
  background: string;
  /** What the battle asks for: every enemy destroyed, when absent. */
  objective?: Objective;
  /** An ally who fires into the battle from off the field. */
  support?: Support;
  /** Rounds a good pilot needs; 3 plus 2 for each enemy when absent. Ranks are measured against it. */
  par?: number;
  talk?: TalkLine[];
  /** Elite enemies, by their place in `enemies`: which mark each one carries. */
  marks?: Partial<Record<number, EnemyMark>>;
  /** Never an open battle, whatever is in it: see `BattleOptions.closed`. */
  closed?: true;
}

export interface Mission {
  id: string;
  title: string;
  phase: MissionPhase;
  /** The client, for faction, choice, path and finale contracts. */
  faction?: Faction;
  /** A faction contract that is offered only once this other contract is done. */
  after?: string;
  /** A side contract is on offer once this has happened, and a verdict that names one only then; see `Condition`. */
  when?: Condition;
  /** Wingmen who cannot be hired for this contract, by id: it is their own trouble the pilot is flying into. */
  busy?: string[];
  /** Side contracts of one series are offered one at a time, in list order. */
  series?: string;
  /** Which ending a verdict contract leads to. */
  verdict?: Verdict;
  /** Set on a contract played again from the archive: it pays less and changes nothing in the story. */
  replay?: boolean;
  /** Who is speaking in the briefing. */
  client: string;
  /** Sprite id of the client's portrait, if they have one. */
  portrait?: string;
  /** Briefing paragraphs. */
  briefing: string[];
  /** Shown with the settlement after a win. */
  debrief: string;
  reward: number;
  /** Fought in order; damage, heat and ammunition carry from one to the next. */
  battles: Battle[];
  /** Multiplies enemy armour and damage; 1 when absent. */
  scale?: number;
  /** Set on an open contract with an elite in it: the mark the elite carries. */
  elite?: EnemyMark;
  /** The class of machine an open contract asks for: won in a build of that class it pays more. */
  asks?: Archetype;
  /** Set on the open contract that asks for something other than everything destroyed: which of the four kinds it is; see jobs.ts. */
  job?: JobKind;
  /** Set on the notice of an account: which of its meetings this is, from 1; see grudge.ts. */
  grudge?: number;
  /** What a machine of this contract goes by where that is not what its kind is called, by the id a battle fields it under. */
  names?: Record<string, string>;
  /** Set on a duel with a master of the arena: the class whose crown is fought for. Won in a build of that class, the crown is the pilot's; see masters.ts. */
  crown?: Archetype;
  /** Set on an arena fight: the rank of the opponent. */
  arenaRank?: number;
  /**
   * Set on a bout of the arena that this pilot has won before: a rematch. It is fought for a purse that
   * falls each time and for nothing else: it is no contract won or lost, the open board does not turn
   * for it, and it counts for no class. See arena.ts.
   */
  rematch?: true;
  /**
   * Set on an open contract as it is flown on raised terms: the level of the terms, and what is staked
   * on it (the bond, which is also what the terms pay on top of the fee). See stakes.ts.
   */
  stake?: { level: number; amount: number };
  /** Set on a training drill: the mech that is lent for it. See training.ts. */
  loaner?: Build;
  /** Set on a drill that teaches the Overdrive: the one it is flown with, and what its meter starts at. */
  overdrive?: { kind: OverdriveId; drive: number };
  /** What the other side offers for the same contract, in a later telling of the story. */
  other?: OtherOffer;
  /** Set on a contract flown as the other side offered it: what winning it is remembered as. */
  turned?: { question: string; answer: string; side: Faction };
}

/**
 * A contract as the other side offers it: another client, another briefing, another fight, under
 * the same contract. It is a decision inside the contract, not a second contract: winning it
 * finishes the contract, so the story goes on as it would, and it is remembered as an answer to a
 * question, like the story's other decisions (so whatever comes of it waits for `chose:question=answer`).
 */
export interface OtherOffer {
  /** When the other side makes it; see `Condition`. */
  when: Condition;
  question: string;
  answer: string;
  /** Whose offer it is: its page is read to their song. The contract stays the first client's in everything else. */
  side: Faction;
  client: string;
  portrait?: string;
  reward: number;
  briefing: string[];
  debrief: string;
  battles: Battle[];
  /** Multiplies enemy armour and damage, like a contract's own; 1 when absent. */
  scale?: number;
}

export interface Message {
  id: string;
  from: string;
  portrait?: string;
  subject: string;
  body: string[];
  /** Arrives when this has happened; see `Condition`. */
  after: Condition;
  /** Only for the pilot who chose this client. */
  faction?: Faction;
}

/**
 * Something a message, a part, a scene or a find waits for: the start, any exclusive contract
 * (`choice`), any finale, any verdict, the id of a contract, an answer to a question of the story
 * (`chose:question=answer`), an arena rank (`arena:N`), the cycle (`cycle:N`: the second telling is
 * cycle 1), an S rank on a contract (`s:contract`), a contract won at some time, in this telling of
 * the story or an earlier one (`won:contract`), the deepest floor of the Gauntlet (`floor:N`),
 * checks held (`checks:N`), crowns of the arena's masters held (`crowns:N`), or their eighth seat held
 * (`seat`). Conditions can be joined: `a&b` is both, `a|b` is either, `!a` is not;
 * `|` binds loosest, so `a|b&c` is a, or b and c.
 */
export type Condition = 'start' | 'choice' | 'finale' | 'verdict' | string;

/** What the id of a find begins with when it is a lamp check. */
export const CHECK_ID = 'check-';
/** How many lamp checks the pilot holds. They are finds, kept with the database's entries through the cycles. */
export const checksHeld = (state: GameState): number => state.codex.filter((id) => id.startsWith(CHECK_ID)).length;

/** A page of story between contracts: the opening of an act, or an ending. */
/** One thing said in a conversation. */
export interface Talk {
  /** Who says it, as it is written over the line. */
  who: string;
  /** Sprite id of their portrait; none for a voice on the radio. */
  portrait?: string;
  text: string;
}

/** A decision at the end of a conversation. It is remembered until the story starts over. */
export interface Choice {
  id: string;
  /** `pay` is what an answer puts in the pilot's account there and then. */
  options: { id: string; label: string; reply: Talk; pay?: number }[];
}

export interface Scene {
  id: string;
  /** A small line over the title, such as the act. */
  heading?: string;
  title: string;
  /** Sprite id of the picture behind the text, if there is one. */
  picture?: string;
  lines: string[];
  /** Shown once this has happened... */
  after: Condition;
  /** ...unless this has too: a pilot who is already past a scene is not told it. */
  before?: Condition;
  /** Only for the pilot who chose this client. */
  faction?: Faction;
  /** An ending of the story: seeing it is what `endingSeen` records. */
  ending?: boolean;
  /** A conversation: people talking in turn, shown instead of `lines`. */
  talk?: Talk[];
  /** What the pilot is asked when the talking is done. */
  choice?: Choice;
  /** Lines written from what the pilot decided, added after `lines`. */
  linesFor?: (choices: Record<string, string>) => string[];
}

/** What the pilot decided when asked, by the id of the question; undefined if never asked. */
export const chose = (state: GameState, choice: string): string | undefined => state.choices?.[choice];

/**
 * A game from before there were conversations: the ones whose moment had already come are counted
 * as had, so a pilot deep in the story is not told all at once about things long past. Nothing was
 * decided in them, and nothing comes of them.
 */
export function settleOldStory(state: GameState, scenes: Scene[], missions: Mission[]): GameState {
  if (state.choices !== undefined) return state;
  const past = scenes.filter((s) => s.talk && reached(state, s.after, missions) && !state.scenes.includes(s.id)).map((s) => s.id);
  return { ...state, choices: {}, scenes: [...state.scenes, ...past] };
}

/** Records a decision. The first answer stands: a question is asked once. */
export function decide(state: GameState, choice: string, option: string, pay = 0): GameState {
  if (chose(state, choice) !== undefined) return state;
  return { ...state, credits: state.credits + pay, choices: { ...(state.choices ?? {}), [choice]: option } };
}

const done = (state: GameState, missions: Mission[], phase: MissionPhase): Mission[] =>
  missions.filter((m) => m.phase === phase && state.completed.includes(m.id));
const all = (missions: Mission[], phase: MissionPhase): Mission[] => missions.filter((m) => m.phase === phase);

/** The client whose exclusive contract the pilot took, if any. */
export function chosenFaction(state: GameState, missions: Mission[]): Faction | null {
  return done(state, missions, 'choice')[0]?.faction ?? null;
}

/** The verdict the pilot gave, if any. */
export function chosenVerdict(state: GameState, missions: Mission[]): Verdict | null {
  return done(state, missions, 'verdict')[0]?.verdict ?? null;
}

/** What one phase of the story has on offer right now. */
function offeredIn(phase: MissionPhase, state: GameState, missions: Mission[]): Mission[] {
  const left = all(missions, phase).filter((m) => !state.completed.includes(m.id));
  const chosen = chosenFaction(state, missions);
  switch (phase) {
    // One at a time, in list order.
    case 'intro':
    case 'rival':
    case 'audit': return left.slice(0, 1);
    // Every client at once; a client's later contract waits for the one it names.
    case 'faction': return left.filter((m) => !m.after || state.completed.includes(m.after));
    case 'choice': return chosen ? [] : all(missions, 'choice');
    case 'path': return left.filter((m) => m.faction === chosen).slice(0, 1);
    case 'finale': return done(state, missions, 'finale').length > 0 ? [] : left.filter((m) => m.faction === chosen);
    // Every verdict at once; one that waits for something is on offer only once that has happened.
    case 'verdict': return done(state, missions, 'verdict').length > 0 ? [] : left.filter((m) => !m.when || reached(state, m.when, missions));
    case 'patrol':
    case 'side': return [];
  }
}

/**
 * The contracts on offer, in list order. The patrol is always among them, so there is always work.
 * The story is offered a phase at a time, from the furthest phase the pilot has done anything in:
 * what an earlier phase still has open is behind them. (That only matters for a pilot whose game
 * is older than part of the story: one who had already taken a side is not sent back to the others.)
 */
export function availableMissions(state: GameState, missions: Mission[]): Mission[] {
  let furthest = 0;
  STAGES.forEach((phase, i) => { if (done(state, missions, phase).length > 0) furthest = i; });
  let story: Mission[] = [];
  for (const phase of STAGES.slice(furthest)) {
    story = offeredIn(phase, state, missions);
    if (story.length > 0) break;
  }
  return [...all(missions, 'patrol'), ...story, ...sideMissions(state, missions)];
}

/**
 * Work beside the story: each contract is on offer once what it waits for has happened, until it is
 * won. Of a series (the bounties) only the first one still open is on offer. None of it has to be
 * done for the story to end, and it is all there again when the story starts over.
 */
export function sideMissions(state: GameState, missions: Mission[]): Mission[] {
  const seen = new Set<string>();
  return all(missions, 'side').filter((m) => {
    if (state.completed.includes(m.id) || !reached(state, m.when ?? 'start', missions)) return false;
    if (!m.series) return true;
    if (seen.has(m.series)) return false;
    seen.add(m.series);
    return true;
  });
}

/**
 * The patrol as a pilot flies it whose own mech cannot deploy: in a stock frame lent for it. The
 * pay is the patrol's and so is the bill for ammunition and repairs. It is what keeps a pilot in
 * work who has traded their way into a mech they cannot field and has no money left to put it right.
 */
export function lentPatrol(patrol: Mission, build: Build, note: string): Mission {
  return { ...patrol, loaner: build, briefing: [note, ...patrol.briefing.slice(-1)] };
}

/** Share of a contract's pay that playing it again from the archive earns. */
export const ARCHIVE_PAY = 0.3;

/**
 * The story contracts the pilot has done, in the order they were done, as they can be played again:
 * for a share of the pay, and marked so that winning them changes nothing in the story.
 */
export function archiveMissions(state: GameState, missions: Mission[]): Mission[] {
  return state.completed.flatMap((id) => {
    const mission = missions.find((m) => m.id === id && m.phase !== 'patrol');
    return mission ? [{ ...mission, reward: Math.round(mission.reward * ARCHIVE_PAY), replay: true }] : [];
  });
}

/** Records a won contract. The patrol repeats and is not recorded. */
export function completeMission(state: GameState, missionId: string, missions: Mission[]): GameState {
  const mission = missions.find((m) => m.id === missionId);
  if (!mission) throw new Error(`unknown mission: ${missionId}`);
  if (mission.phase === 'patrol' || state.completed.includes(missionId)) return state;
  return { ...state, completed: [...state.completed, missionId] };
}

/** One point for a client's first contract, two for their exclusive one. */
export function loyalty(state: GameState, missions: Mission[]): Record<Faction, number> {
  const points: Record<Faction, number> = { hadron: 0, lumen: 0, undertow: 0 };
  for (const m of done(state, missions, 'faction')) if (m.faction) points[m.faction] += 1;
  for (const m of done(state, missions, 'choice')) if (m.faction) points[m.faction] += 2;
  return points;
}

/** True once the introductions are behind the pilot, in this cycle or an earlier one. */
export function introductionsDone(state: GameState, missions: Mission[]): boolean {
  return state.cycle > 0 || all(missions, 'intro').every((m) => state.completed.includes(m.id));
}

export const CYCLE_SCALE = 0.25;
export const CYCLE_PAY = 0.5;
/**
 * The cycle in which a contract is as tough as it gets: what the third telling fields, every later
 * telling fields, and pays. A pilot stops growing (the level has a cap, the bench has a last step),
 * so what is fielded against them stops too: measured, a quarter more with every telling without
 * end leaves the sixth telling unwinnable with everything a pilot can have.
 */
export const CYCLE_PEAK = 2;
const counted = (cycle: number): number => Math.min(Math.max(0, cycle), CYCLE_PEAK);
/** What a cycle multiplies the enemies' strength by, and the armour of what is to be protected. */
export const cycleStrength = (cycle: number): number => 1 + CYCLE_SCALE * counted(cycle);
/** What a cycle multiplies a contract's pay by. */
export const cyclePay = (cycle: number): number => 1 + CYCLE_PAY * counted(cycle);

/**
 * A story contract as it is offered in the given cycle: tougher enemies, better pay, both up to the
 * cycle of `CYCLE_PEAK` and the same from then on. What has to be protected grows sturdier by as
 * much as the enemies grow tougher: it loses armour by the head of enemy standing, and tougher
 * enemies stand longer. The patrol never changes.
 */
export function forCycle(mission: Mission, cycle: number): Mission {
  if (cycle <= 0 || mission.phase === 'patrol') return mission;
  const tougher = cycleStrength(cycle);
  const grown = <T extends { reward: number; scale?: number; battles: Battle[] }>(terms: T): T => ({
    ...terms,
    reward: Math.round(terms.reward * cyclePay(cycle)),
    scale: Math.round((terms.scale ?? 1) * tougher * 100) / 100,
    battles: terms.battles.map((battle) =>
      (battle.objective?.type === 'protect' ? { ...battle, objective: { ...battle.objective, hp: Math.ceil(battle.objective.hp * tougher) } } : battle)),
  });
  // What the other side offers for it grows with the cycle as the contract itself does.
  return { ...grown(mission), ...(mission.other ? { other: grown(mission.other) } : {}) };
}

/**
 * The contract as the other side offers it: the same contract (its id, its place in the story)
 * with their client, briefing, pay and fight, marked with what winning it will be remembered as.
 * Null when no such offer stands: the contract has none, its time has not come, the contract is
 * done, or it is being played again from the archive (where the first offer is what was flown).
 */
export function otherOffer(state: GameState, mission: Mission, missions: Mission[]): Mission | null {
  const other = mission.other;
  if (!other || mission.replay || state.completed.includes(mission.id) || !reached(state, other.when, missions)) return null;
  const { when: _when, question, answer, side, ...terms } = other;
  const { other: _other, ...first } = mission;
  return { ...first, ...terms, scale: terms.scale ?? 1, turned: { question, answer, side } };
}

/**
 * Starts the story again. Credits, parts, pilot level, perks, arena rank and the best ranks all stay.
 * What was shown and read in the telling that ends is remembered as told before (see `GameState.told`),
 * and the inbox begins empty: its letters come again as the story reaches them.
 */
export function startNewCycle(state: GameState, missions: Mission[]): GameState {
  if (!campaignComplete(state, missions)) throw new Error('the campaign is not complete');
  // Only what a kept game may hold is remembered: a game may name anything as shown or read, and what is
  // written here is read back with more care than that.
  const also = (kept: string[] | undefined, more: string[]): string[] => keptIds([...(kept ?? []), ...more.filter((id) => !(kept ?? []).includes(id))]);
  const told = { scenes: also(state.told?.scenes, state.scenes), read: also(state.told?.read, state.read) };
  return { ...state, completed: [], read: [], scenes: [], choices: {}, endingSeen: false, cycle: state.cycle + 1, told, mail: [] };
}

/** Whether a scene was shown in an earlier telling of the story. */
export const toldBefore = (state: Pick<GameState, 'told'>, sceneId: string): boolean => Array.isArray(state.told?.scenes) && state.told.scenes.includes(sceneId);
/** Whether a message was read in an earlier telling of the story. */
export const readBefore = (state: Pick<GameState, 'told'>, messageId: string): boolean => Array.isArray(state.told?.read) && state.told.read.includes(messageId);
/**
 * Whether a scene may be skipped: one that was told before, as it was told. An ending is never
 * skipped, and neither is a page written from what the pilot decided: it may say something else now.
 */
export const skippable = (state: Pick<GameState, 'told'>, scene: Pick<Scene, 'id' | 'ending' | 'linesFor'>): boolean =>
  toldBefore(state, scene.id) && !scene.ending && scene.linesFor === undefined;

/** The story ends with a verdict. A story that has none (a short one) ends with its finale. */
export function campaignComplete(state: GameState, missions: Mission[]): boolean {
  const last: MissionPhase = all(missions, 'verdict').length > 0 ? 'verdict' : 'finale';
  return done(state, missions, last).length > 0;
}

/** True once the event a part, a message, a scene or a database entry waits for has happened. */
export function reached(state: GameState, condition: Condition, missions: Mission[]): boolean {
  if (condition.includes('|')) return condition.split('|').some((part) => reached(state, part, missions));
  if (condition.includes('&')) return condition.split('&').every((part) => reached(state, part, missions));
  if (condition.startsWith('!')) return !reached(state, condition.slice(1), missions);
  if (condition === 'start') return true;
  if (condition === 'choice') return chosenFaction(state, missions) !== null;
  if (condition === 'finale' || condition === 'verdict') return done(state, missions, condition).length > 0;
  // "chose:question=answer": the pilot gave that answer.
  if (condition.startsWith('chose:')) {
    const [question, answer] = condition.slice(6).split('=');
    return answer !== undefined && chose(state, question) === answer;
  }
  // "arena:N": the arena rank is at least N.
  if (condition.startsWith('arena:')) return state.arenaRank >= Number(condition.slice(6));
  if (condition.startsWith('cycle:')) return state.cycle >= Number(condition.slice(6));
  // "s:contract": the best rank ever earned on it is an S. Ranks are kept through the cycles.
  if (condition.startsWith('s:')) return Object.hasOwn(state.ranks, condition.slice(2)) && state.ranks[condition.slice(2)] === 'S';
  // "won:contract": it has a rank, and a rank is what a won contract leaves. Ranks are kept through the cycles.
  if (condition.startsWith('won:')) return Object.hasOwn(state.ranks, condition.slice(4));
  if (condition.startsWith('floor:')) return (state.gauntletBest ?? 0) >= Number(condition.slice(6));
  if (condition.startsWith('checks:')) return checksHeld(state) >= Number(condition.slice(7));
  // "seat": the pilot holds the eighth seat of the arena's masters.
  if (condition === 'seat') return seatHeld(state);
  // "crowns:N": the pilot holds at least N of the masters' crowns.
  if (condition.startsWith('crowns:')) return crownsHeld(state) >= Number(condition.slice(7));
  // "proved:class": that class has counted far enough on raised terms for its prototype. "proving:N": the raised
  // wins count at least N in all (see prototypes.ts).
  if (condition.startsWith('proved:')) return isArchetype(condition.slice(7)) && prototypeOut(state, condition.slice(7) as Archetype);
  if (condition.startsWith('proving:')) return proving(state) >= Number(condition.slice(8));
  return state.completed.includes(condition);
}

/**
 * What the shop sells now. `unlocks` maps a part id to the contract (or `'choice'`, or `'arena:N'`)
 * that puts it in stock. Vendors do not forget a pilot: from the second cycle on, everything a
 * contract unlocks stays in stock. Arena prizes always need the rank, what a duel won opens
 * always needs the duel won (which, once won, is won for good), the frame of the eighth seat
 * always needs the seat, and what raised terms earn always has to be earned on them. What the third act unlocks
 * stays only for a pilot who has given a verdict before: a game that reached a later cycle when the
 * story still ended with the war has never met Meridian, and is not sold its parts.
 */
export function stockFor(state: GameState, parts: Part[], unlocks: Record<string, string>, missions: Mission[]): Part[] {
  const actThree = (condition: string): boolean =>
    condition === 'verdict' || missions.some((m) => m.id === condition && (m.phase === 'audit' || m.phase === 'verdict'));
  // Every won story contract leaves a rank, and ranks are kept through the cycles.
  const judged = all(missions, 'verdict').some((m) => Object.hasOwn(state.ranks, m.id));
  const earned = (condition: string): boolean =>
    ['arena:', 'won:', 'proved:', 'proving:'].some((prefix) => condition.startsWith(prefix)) || condition === 'seat';
  const kept = (condition: string): boolean => state.cycle > 0 && !earned(condition) && (!actThree(condition) || judged);
  return parts.filter((part) => !Object.hasOwn(unlocks, part.id) || kept(unlocks[part.id]) || reached(state, unlocks[part.id], missions));
}

/**
 * Messages that have arrived, oldest first: in the order they came, as far as that was written down
 * (`GameState.mail`), and after those, in the order of the list, whatever has arrived and is not
 * written down yet: it came after everything that is. (A game from before the order was kept has
 * nothing written down, and its letters in the order of the list, as it always had them.)
 * A letter that has been read stays where it is, whatever has changed since: one that waits for
 * something not to have happened yet (a ninth check, a verdict) is not taken back out of the inbox
 * when it happens. The inbox is emptied when the story starts over.
 */
export function arrivedMessages(state: GameState, messages: Message[], missions: Mission[]): Message[] {
  const chosen = chosenFaction(state, missions);
  const arrived = messages.filter((m) => (state.read.includes(m.id) || reached(state, m.after, missions)) && (!m.faction || m.faction === chosen));
  const came = Array.isArray(state.mail) ? state.mail : [];
  const when = (m: Message): number => came.indexOf(m.id);
  // What is not written down yet came after everything that is: it is the last to come, in the order of the list.
  return [...arrived.filter((m) => when(m) >= 0).sort((a, b) => when(a) - when(b)), ...arrived.filter((m) => when(m) < 0)];
}

/**
 * Writes down the messages that have arrived and were not written down yet, after those that were:
 * several that arrive at once come in the order of the list. To be called whenever the game is kept.
 */
export function noteArrivals(state: GameState, messages: Message[], missions: Mission[]): GameState {
  const came = Array.isArray(state.mail) ? state.mail : [];
  const fresh = arrivedMessages(state, messages, missions).map((m) => m.id).filter((id) => !came.includes(id));
  // No more is written down than a kept game may hold: of too many, the last.
  return fresh.length === 0 ? state : { ...state, mail: keptIds([...came, ...fresh]) };
}

/** The scenes the pilot should be shown now, in list order: reached, not passed, not seen. */
export function dueScenes(state: GameState, scenes: Scene[], missions: Mission[]): Scene[] {
  const chosen = chosenFaction(state, missions);
  return scenes.filter((scene) =>
    !state.scenes.includes(scene.id)
    // A game that says the ending was seen is believed, whatever its list of scenes holds.
    && !(scene.ending && state.endingSeen)
    && reached(state, scene.after, missions)
    // A page written from what the pilot decided is not shown blank to one who decided nothing.
    && !(scene.linesFor !== undefined && scene.lines.length + scene.linesFor(state.choices ?? {}).length === 0)
    && !(scene.before !== undefined && reached(state, scene.before, missions))
    && (!scene.faction || scene.faction === chosen));
}

/** Records that a scene has been shown; an ending also closes the story. */
export function markSceneSeen(state: GameState, scene: Scene): GameState {
  if (state.scenes.includes(scene.id)) return state;
  return { ...state, scenes: [...state.scenes, scene.id], ...(scene.ending ? { endingSeen: true } : {}) };
}

/** Whether a message that has arrived is new to the pilot: not read in this telling, and not in one before it. */
export const isUnread = (state: Pick<GameState, 'read' | 'told'>, messageId: string): boolean => !state.read.includes(messageId) && !readBefore(state, messageId);

export function unreadMessages(state: GameState, messages: Message[], missions: Mission[]): Message[] {
  return arrivedMessages(state, messages, missions).filter((m) => isUnread(state, m.id));
}

export function markRead(state: GameState, messageId: string): GameState {
  return state.read.includes(messageId) ? state : { ...state, read: [...state.read, messageId] };
}
