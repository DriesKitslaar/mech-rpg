# Prototypes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A contract won on raised terms counts for the class it was flown in; six of a class put that class's prototype on the shelf (seven parts that each break one rule), and the total puts the Saker frame there part by part, its core opening every battle with the Overdrive ready.

**Architecture:** A core module (`src/core/prototypes.ts`) holds the counting (a new optional `GameState.proved` by class; the total from `raised`) and two new conditions for `reached` (`proved:<class>`, `proving:<n>`), so the shop's shelf, the mail and the toasts follow as they do for every other condition. Each prototype's rule is one optional field on a part (`types.ts`) read in one place of `battle.ts`, with the automatic player (`ai.ts`) told only what it has to know. The parts, the proposed builds, the words and the pictures are content.

**Tech Stack:** TypeScript, Canvas 2D at 310x270, vitest, Playwright; the art scripts (`scripts/art`) for the pictures; `scripts/career.ts`, `scripts/stakes.ts` and a new measuring test for the figures.

**Spec:** `docs/superpowers/specs/2026-11-30-prototypes-design.md`

## Global Constraints

- A raised win counts its level: Hazard 1, Severe 2, Ruinous 3. By class in `proved`; in total from `raised` (so a game from the Stakes round keeps what it won).
- `PROTOTYPE_AT = 6`; `SAKER_AT = [15, 30, 45, 60]` for head, arms, legs, core.
- Conditions: `proved:<class>` and `proving:<n>`. Both are earned: `stockFor` never hands them out for a later cycle.
- A fight with no prototype fitted is the fight it was: no new roll, no changed decision. The eighteen careers (`npx tsx scripts/career.ts --all --cycles 2`) come out the same to the credit as `career-before.out`.
- A kept game from before the round loads and stays valid; `proved` is optional. A kept game may hold counts there by any plain short word, whole and from 0 to 1,000,000, exactly as it may of the wins by class (`wonAs`): a word this version does not know is kept for a later one that may, and is read as nothing. What the game reads back it reads with care: `provedAs` answers for the seven classes only, and a count that is no count is none.
- Every prototype and every part of the Saker is `bespoke`: the Gauntlet offers none.
- The seller is the Proof House (Dutch: de Proefbank), new to the story and outside it: nothing said of the coast yard changes.
- A rebound goes by the firer's size: the push times the firer's `mods.toughness` (the builder check, point 2).
- A blade with reach is a weapon wherever a blade is none for want of a boost (`validatePlayerBuild`, `checkSell`).
- Prices: each prototype is the dearest part of its kind on the shelf; the Saker costs and draws less than the Sovereign, part for part; the Shrike keeps the best arms for a hand weapon.
- The stacked machine (a Saker with every prototype it can carry) is measured too: Ruinous stays a bet for it (`scripts/stakes.ts --top`), and no master is a certainty.
- A part's line is at most 27 characters; a manual chapter at most 330 letters and no more lines in Dutch than in English at 37; Dutch interface strings at most two letters longer than the English with the same numbers in order.
- Pictures: `low` quality, through `scripts/art/generate.ts` only, `ART_PROXY_URL` from the environment and never in a file; the ledger's ceiling ($14) stands. Words for weapons are tool words (the service refuses weapon words).
- Nothing is merged without the owner's word. Before every commit the tree is scanned for the proxy's address.

## Review Focus

1. **A game from before the round that already won on raised terms**: loads; `proving` counts those wins; every class stands at 0 of 6; Saker parts its total has reached are on the shelf at once. Nothing is announced as the game opens (an announcement is of what a win put on the shelf), and the Proof House's two letters arrive and give the counts. (P1, P7; as first written this said such parts were announced once as the game opened: nothing is, and the test `a game from before the round ... is told nothing as it opens` holds that.)
2. **A raised win in a machine that is no class** (none today: every raised contract is flown in the pilot's own build; the code path must still be safe): counts in the total, for no class, and nothing throws. And a raised win that crosses 6 for a class and a Saker threshold together says both. (P1, P7)
3. **A prototype in the hands of the automatic player, as an enemy**: a saved build sparred against that carries a Partisan, a Metronome, Torch Jets or a Parry Plate is flown without an illegal action, without boosting into an overheat, and the Metronome is charged again the turn it fired. (P2, P3)
4. **Rebound on the firer's own turn**: a machine staggered by its own shot keeps firing what it may this turn, stands staggered through the round, has its weak turn next and recovers after; a kill by the same volley, a fork's leapt bolt, Iron Skin on the firer and a firer already staggered all behave (no double stagger, no push on a wreck). (P3)
5. **A kept game that says odd things of `proved`** (a fraction, a negative, a count that is text, more than a count may be, a key that is no plain word, an array): not opened; one with an empty object or some classes missing: opened, missing classes read as 0; one with a plain word that is no class of this version (`hauler: 2`): opened and kept, as the wins by class are (a later version may know the word), and read as nothing by everything that counts. (P1; as first written this said such a game was not opened: the code keeps the word on purpose, and the plan was wrong.)

---

### Task P1: counting, conditions, the shelf

**Files:**
- Create: `src/core/prototypes.ts`, `tests/core/prototypes.test.ts`
- Modify: `src/core/game.ts` (`proved`, validation), `src/core/campaign.ts` (`reached`, `stockFor`), `src/ui/app.ts` (`bookSettlement`), `tests/core/conditions.test.ts` or the new test for the grammar

**Interfaces:**
- Consumes: `Archetype`, `ARCHETYPES` (`archetype.ts`), `raisedAt`, `TOP_STAKE` (`stakes.ts`), `MAX_COUNT` (`kept.ts`).
- Produces:
  - `GameState.proved?: Partial<Record<Archetype, number>>`
  - `export const PROTOTYPE_AT = 6; export const SAKER_AT: readonly number[] = [15, 30, 45, 60];`
  - `provedAs(game: Pick<GameState, 'proved'>, kind: Archetype): number` (0 for anything but a whole count within `MAX_COUNT`)
  - `proving(game: Pick<GameState, 'raised'>): number` (sum over levels of level x `raisedAt`)
  - `recordProved<T extends Pick<GameState, 'proved'>>(game: T, kind: Archetype, level: number): T` (adds the level; itself for a level that is not 1..`TOP_STAKE`; never past `MAX_COUNT`)
  - `prototypeOut(game, kind): boolean` (`provedAs >= PROTOTYPE_AT`), `prototypesOut(game): number`
  - `reached`: `proved:<class>` is `prototypeOut` for a class there is, false otherwise; `proving:<n>` is `proving(state) >= n`.
  - `stockFor`: `earned` also covers both prefixes.

- [x] **Step 1: failing tests** (`tests/core/prototypes.test.ts`)
  - `a raised win counts its level for the class it was flown in`: from nothing, `recordProved(g, 'lancer', 3)` gives `provedAs` 3 for lancer and 0 for the other six; twice more at 1 and 2 gives 6; levels 0, 4, 1.5, -1 change nothing (same object); at `MAX_COUNT - 1` plus 3 it stops at `MAX_COUNT`.
  - `the total is counted from the raised wins`: `raised: [4, 3, 2]` is 4 + 6 + 6 = 16; no `raised` is 0; `raised` of the wrong length is 0.
  - `a prototype is out at six`: 5 is not, 6 and 7 are; `prototypesOut` counts classes.
  - `the two conditions`: `reached(state, 'proved:lancer', MISSIONS)` false at 5, true at 6; `'proved:nobody'` false; `'proving:15'` false at 14, true at 15 and 16; combined with `|` and `!` as any condition.
  - `the shelf`: with a fixture of parts `[a (no unlock), b: 'proved:lancer', c: 'proving:15']`: a new game sells only a; at cycle 3 with nothing proved still only a (earned, not kept); with lancer at 6, b; with `raised: [15, 0, 0]`, c.
  - `kept games`: `isValidState` accepts no `proved`, `{}`, `{ lancer: 6 }`, and a plain word it does not know (`{ hauler: 2 }`: kept, read as nothing); refuses `{ lancer: 1.5 }`, `{ lancer: -1 }`, `{ lancer: '6' }`, `{ 'not a word': 1 }`, `{ lancer: 1_000_001 }`, `[]`, `'x'`.
- [x] **Step 2: run them, see them fail** (`npx vitest run tests/core/prototypes.test.ts`)
- [x] **Step 3: implement** `prototypes.ts`, the field and its validation (beside the check of `wonAs`), the two branches in `reached`, the prefixes in `stockFor`.
- [x] **Step 4: booking** (`tests/ui/prototypes.test.ts`, new): a raised open contract won in a lancer build at level 2 leaves `proved.lancer === 2` and `raised[1] === 1`; lost, nothing; a Standard win, nothing; a rematch, a story contract and a lent mech never count (they take no terms: assert `proved` stays absent). In `bookSettlement`, after `recordRaised`: `if (settlement.won && mission.stake && kind) next = recordProved(next, kind, mission.stake.level);`
- [x] **Step 5: run** the new tests, `tests/core/stakes.test.ts`, `tests/ui/stakes.test.ts`, `tests/core/campaign.test.ts`, `npx tsc --noEmit`. Commit.

### Task P2: the four weapon rules

**Files:**
- Modify: `src/core/types.ts`, `src/core/battle.ts`, `src/core/ai.ts`
- Test: `tests/core/prototypeWeapons.test.ts` (new), `tests/core/kindsAi.test.ts` style for the automatic player

**Interfaces:**
- Produces (types): `Weapon.trait` gains `'adapt'`; `Weapon.reach?: true` (a blade only); `Weapon.rapid?: true` (a weapon that charges only); `Weapon.bespoke?: true`.
- Produces (battle): `salvoShots(state: BattleState, attacker: UnitState, weapon: Weapon, target: UnitState): number` exported: 1 for anything but a salvo with `traitPower > 1`; for one, `max(1, traitPower - others)` where `others` are the units of the other side still standing that are not the target. `ShotPreview.shots` is that for a salvo.
- Rules:
  - reach: `checkAction` refuses `needsBoost` only for a blade without reach; `resolveFire` gives up the boost only for a blade without reach; `bladesSpent` counts blades without reach.
  - rapid: `checkAction` of `charge` does not refuse `alreadyFired` for a rapid weapon (it still refuses `alreadyUsed` when charged); nothing else changes: charging puts it in `fired`, so it is not fired twice in a turn.
  - salvo of N: in `resolveFire` each aim has its own count of pulls; the target's is `salvoShots`.
  - adapt: in `shotOn` the resistance is the least of the part's three.
- AI: `shouldCloseIn` counts only blades without reach; the `survive` filter keeps a reach blade; in `chooseAutoPlayerAction`, `shot` is also true for a rapid weapon that is in `spun` (it was fired, then charged again).

- [x] **Step 1: failing tests**, with a test catalogue that adds four weapons to `CATALOG` (`reach` blade, `rapid` charger, salvo with `traitPower: 3`, `adapt` rifle) and fixed rolls (`applyAction(state, action, catalog, () => 0)` hits):
  - `a blade with reach strikes without a boost and spends none`: fire refused `needsBoost` for the Arc Blade, null for the reach blade; after boost + reach strike `boosted` is still true; after boost + Arc Blade strike it is false; on poised arms (Shrike), boost, reach strike, Arc Blade strike: `boosted` true (the reach blade was not one spent), then a second ordinary blade is not available, so assert `bladesSpent` through behaviour: Arc Blade then reach blade keeps the boost too.
  - `a rapid weapon is charged again the turn it fires`: turn 1 charge (in `fired`, fire refused `alreadyFired`); turn 2 fire, then charge is null where an ordinary charger's is `alreadyFired`; then fire refused `alreadyFired`; turn 3 fire is null. Charging twice in a turn refused `alreadyUsed`.
  - `a salvo of three`: against three enemies one shot each (events: three `shot`, three targets, the others at `core`); against two, two at the target (at the part aimed at) and one at the other; against one, three at it; `previewShot(...).shots` is 1, 2, 3; a plain salvo (no power) is 1 each as before; the first shot destroying the target stops the rest at it (`!target.destroyed`).
  - `adapt takes the least resistance`: on a part with `r(0.5, 0.2, 0)` the damage equals the same weapon's listed as explosive; on `r(0.1, 0.3, 0.3)` as kinetic; fire control's aim is still its listed kind's (`fcs.aim.kinetic`).
  - `no prototype, no difference`: for the story's first contract and arena rank 5, `runBattle` with seeds 1..5 gives event lists equal to those recorded before the change (snapshot the outcome, round and player's armour in the test as literals taken before implementing).
  - AI: a unit with a reach blade and a gun does not boost to close in (`chooseAutoPlayerAction` is not `boost` when a stance would be `guard`); with an ordinary blade it does. A unit whose only weapon is rapid: over six turns it fires on turns 2..6 (count `shot` events) where an ordinary charger fires on 2, 4, 6. In a `survive` battle the reach blade is fired and the ordinary blade is not.
- [x] **Step 2: run, see them fail.**
- [x] **Step 3: implement.**
- [x] **Step 4: run** the new tests and `tests/core/battle.test.ts tests/core/ai.test.ts tests/core/ai2.test.ts tests/core/kinds.test.ts tests/core/kindsAi.test.ts tests/core/momentum.test.ts tests/core/frameRules.test.ts`, `npx tsc --noEmit`. Commit.

### Task P3: the generator, the shield, the booster

**Files:**
- Modify: `src/core/types.ts`, `src/core/build.ts` (`boostProfile`), `src/core/battle.ts`, `src/core/ai.ts`
- Test: `tests/core/prototypeParts.test.ts` (new)

**Interfaces:**
- Produces (types): `Generator.ramp?: { step: number; most: number }`, `Generator.bespoke?: true`; `Shield.rebound?: number`, `Shield.bespoke?: true`; `Booster.burn?: number`, `Booster.bespoke?: true`.
- Produces (battle): `UnitState.ramp: number` (0 as a battle opens); `turnEnergyOf` includes it; `finishTurn` adds the generator's `step` up to `most`; `BattleEvent` `{ type: 'rebound'; unit: string; target: string; amount: number }` (`unit` guards, `target` fired and is pushed); `boostProfile(...).burn: number` (0 without); the `boost` action adds it as heat through `heatUp`.
- Rule (rebound): in `resolveFire`, after the hit's own `addImpact` on the target: when the target is guarding and its shield has `rebound`, the firer takes `Math.round(push * rebound)` (the whole push, not the guarded half) through `addImpact`; the `rebound` event is written first and only when the push is taken (firer standing, not staggered, no Iron Skin, amount above 0).
- AI: no boost that would take the unit past its heat limit (`stance`, `shouldCloseIn`, the enemy skirmisher's dart): only a booster with `burn` can.

- [x] **Step 1: failing tests**
  - `a generator that gives more every turn`: with `ramp { step: 100, most: 400 }` and output 520 (no drains in the test build beyond its own): the player's `energy` at its turns 1..7 is base, +100, +200, +300, +400, +400, +400; `boostCost` in turn 3 is the share of that turn's energy; a turn lost to heat adds nothing (overheat on turn 2: turn 4 has +100... assert by value); a new battle of the same contract (`carry`) begins from base.
  - `a guarded hit pushes its firer`: enemy with impact-heavy weapon fires at the guarding player with a rebound shield (roll 0): the enemy's `stagger` rises by the weapon's whole push while the player's rises by half; with rebound 0.5, half of the push; not guarding: nothing; a shield without rebound: nothing; a push that fills the enemy's bar staggers it (`stagger` event after the `rebound` event) and it still has its turn (the battle's active unit is still the enemy; a second weapon may be fired); next round its energy is `STAGGER_ENERGY` of a turn; the round after it has recovered. Firer under Iron Skin or already staggered: no `rebound` event.
  - `a boost paid for in heat`: with `burn: 24`, cost 0: `boostCost` is 0, boosting leaves energy untouched and adds 24 heat; at heat 80 of 100 it overheats (`overheat` event, next turn skipped); with zero energy a boost is still allowed.
  - AI: at heat 80 with burn 24 the automatic player's stance is not `boost` (it guards or ends); at heat 40 it may be; an enemy skirmisher on round 3 the same.
- [x] **Step 2: run, see them fail.** **Step 3: implement.**
- [x] **Step 4: run** the new tests with those of P2, `tests/core/works.test.ts`, `tests/core/overdrive*.test.ts`, `npx tsc --noEmit`. Commit.

### Task P4: the seven parts

**Files:**
- Modify: `src/content/parts.ts` (helpers take the new fields; `SHOP_PARTS`; `SHOP_UNLOCKS`; `export const PROTOTYPES: Record<Archetype, string>`), `src/ui/partInfo.ts`, `src/content/strings.ts`, `src/content/nl/strings.ts`, `src/core/gauntlet.ts` (nothing if `'bespoke' in part` already covers it: test it), `scripts/art/jobs.ts`, `src/content/sprites.json` (by the art scripts), `public/sprites/*`
- Test: `tests/content/prototypes.test.ts` (new)

**Interfaces:**
- `PROTOTYPES = { duellist: 'wpn-partisan', marksman: 'wpn-metronome', artillery: 'wpn-trident', lancer: 'gen-breeder', bastion: 'shd-parry', skirmisher: 'bst-torch', allrounder: 'wpn-skeleton-key' }`; each unlocks at `proved:<its class>`.
- Figures to start from (the spec's table). Vendor `'freelance'`. All `bespoke`.
- Part lines (`STRINGS.partInfo`): `reach: 'REACH: needs no boost'`, `rapid: 'RAPID: charge again at once'`, `traits.salvo(power)` gives `'SALVO: 3 shots, none idle'` for a power above 1 and the old line otherwise, `traits.adapt: 'ADAPT: least resistance'`, `ramp(step, most): 'BREEDS: +100 EN/turn to 400'`, `rebound: 'REBOUND: guarded push back'`, `burn(heat): 'TORCH: boost for 24 heat'`. Dutch within the rule.

- [x] **Step 1: failing tests**: the seven ids exist with the fields that make them what they are; each is the class's own kind where that can be said (`archetypeOf` of a build carrying the Partisan is duellist, the Metronome marksman, the Trident artillery); each line is in `partLines` and no line is longer than `PART_LINE_CHARS` in either language; `stockFor` sells none to a new game, each to a game with its class at 6, none for a later cycle alone; the Gauntlet's offers never include one at any floor (walk floors 1..40 over a few seeds); `compareParts` of the Breeder against Singularity gives the output chip.
- [x] **Step 2: implement** the parts and the lines.
- [x] **Step 3: pictures**: five `item(...)` jobs (Partisan `handWeapon`, Metronome `handWeapon`, Trident `shoulderWeapon`, Skeleton Key `handWeapon`, Parry Plate `shield`), styled from the Sterling family, described as tools; generate with `--only` and `--max 5`, process, look at each at 4x beside its neighbours, regenerate a bad one once.
- [x] **Step 4: run** the content tests (`tests/content/*.test.ts`), the sprite tests, `npx tsc --noEmit`; fix the pins that count parts or sprites. Commit.

### Task P5: the Saker's rule and parts

**Files:**
- Modify: `src/core/types.ts` (`FramePart.ready?: true`), `src/core/battle.ts` (`createBattle`), `src/content/parts.ts` (four parts, `export const SAKER: string[]` in release order, unlocks `proving:15|30|45|60`), `src/ui/partInfo.ts`, strings both languages
- Test: `tests/core/prototypeParts.test.ts`, `tests/content/prototypes.test.ts`

- [x] **Step 1: failing tests**: a player with an Overdrive and a ready core opens with `drive === DRIVE_MAX` and may fire it on the first turn (Iron Skin and Deadeye: null; Second Wind: `nothingSpent` until something is spent); without an Overdrive `drive` is 0; the second battle of a contract opens full whatever was carried; a core that is not ready opens as before (0, or what `opts.drive` and `carry` say). Content: the four parts, `ready` on the core only, `bespoke` all, shelf by the total (14: none; 15: head; 30: head and arms; 45: three; 60: four), line `READY: Overdrive from start`.
- [x] **Step 2: implement.** In `createBattle` after `applyCarry`: a player unit with an Overdrive whose core is ready has the meter at `DRIVE_MAX`.
- [x] **Step 3: run**, commit.

### Task P6: the Saker's pictures

**Files:** `scripts/art/jobs.ts` (`DESIGNS.saker`, `family('saker', 'ronin', ...)`, `layersOf`, `backFamily`, `backLayersOf`, the `*_FROM_BEHIND`/`*_FROM_FRONT` words where a cut needs them, `OWN_COLOURS.saker`), `art/raw/*`, `public/sprites/*`, `src/content/sprites.json`, `art/proof/*`

- [x] **Step 1:** write the design in words: an unpainted test machine: bare pale brushed metal over dark carbon composite, long digitigrade-looking but two-jointed legs, a narrow swept-back head with one long sensor boom, small swept wings of thrust vanes behind the shoulders, thin orange-and-white checker test markings on one shoulder and one shin, small white reference dots. No likeness to any existing machine of any game: checked against the five the yard already has (white crest fin: Sterling; fin mane: Sirocco; capacitor blades: Solstice; pauldrons and tabard: Sovereign).
- [x] **Step 2:** generate the family (front), look at it at 4x; one retry allowed; then the five front layers, then the back family and its five layers (`--max` at each call, `--only` by id).
- [x] **Step 3:** process; run the proofs (`scripts/art/proof.ts`, `paintproof.ts`) and look: the machine assembled from front and from behind, in two paints, beside a Shrike and a Sovereign; nothing floats, nothing is doubled (a head with a backpack under it, arms with the torso in them are the known failures: fix by the words for that cut and regenerate that layer only).
- [x] **Step 4:** the sprite tests and `tests/ui/mech*.test.ts` pass; ledger total written in the plan. Commit (with `art/raw`, the proofs and the ledger).

### Task P7: where a pilot sees it

**Files:** `src/ui/briefingScreen.ts`, `src/ui/pilotScreen.ts`, `src/ui/app.ts` (toasts), `src/content/archetypeBuilds.ts` (`prototypeBuild(kind, build): Build`: a build of the class with that class's prototype in the place of the part it is the answer to; the page proposes the three stage builds and then the same three so fitted), strings both languages
- Test: `tests/ui/prototypes.test.ts`, `tests/content/archetypeBuilds.test.ts`

**Interfaces:**
- `STRINGS.prototypes`: `counts(n)` 'PROTOTYPES: a win here counts 3.'; `towards(className, have, need)` 'Lancer 4/6'; `out(className, partName)`; `saker(have, need)` 'Saker 23/30'; `page(have, need)` 'PROTOTYPE 4/6'; `released` 'PROTOTYPE RELEASED'; (Dutch within the rule).
- Briefing view gains `prototypes: { counts: number; kind: Archetype; have: number; out: boolean; total: number; next: number | null } | null`: null at Standard, on a contract that takes no terms, or where the win counts for no class.
- Pilot view's `classes` gains `prototype: { have: number; need: number; part: string | null }` for the class under the cursor.
- `prototypeToasts(before: GameState | null, after: GameState): Toast[]`: one toast for the class prototypes that came on the shelf (their names, or a count when they do not fit the title), one for the Saker's parts; none on a game just loaded with nothing new (`before` null gives none).

- [x] **Step 1: failing tests**
  - Briefing: on the terms row at Hazard in a lancer build with `proved.lancer = 4`, `raised [4,0,0]`: the two lines are drawn (texts, in order, under the bond line and over the odds line, not over each other: use the drawn rects); at Standard: not drawn; lancer at 6: the part's name stands in place of the count; total 60 or more: no Saker part of the line; Dutch: fits the panel.
  - Classes page: `PROTOTYPE 4/6` on the title line for lancer, the part's name once out; does not run into `YOURS` or a crown holder's title (drawn rects do not overlap) in either language for every class.
  - Proposed build: for every class and stage `prototypeBuild(kind, ARCHETYPE_BUILDS[kind][stage])` is a valid player build of that kind and contains `PROTOTYPES[kind]` (where a stage build cannot take the part, for weight or energy, the test names it and the page skips it); with the prototype not out the page proposes what it proposed before (compare with the page of a game without the round's fields); once out and affordable it proposes the prototype build and A buys and fits it.
  - Toasts: booking a win that takes lancer from 5 to 6 pushes one toast with the Breeder's name; one that takes the total from 14 to 16 pushes one for the Saker's head; both at once: two toasts; loading an old game with `raised: [20, 0, 0]`: no toast at load (nothing changed between two keepings), and the head is on the shelf.
- [x] **Step 2: implement.** **Step 3: run** with `tests/ui/stakes.test.ts`, `tests/ui/stripes*.test.ts`, `tests/ui/pilot*.test.ts`, `tests/ui/draw.test.ts`, the Dutch test. Commit.

### Task P8: in battle

**Files:** `src/ui/battleFlow.ts` (log line for `rebound`), `src/ui/battleFx.ts` (a word over the pushed machine), `src/ui/battleScreen.ts` (weapon line: a salvo of N says its shots; tags where the screen lists what a unit has), strings both languages
- Test: `tests/ui/battle*.test.ts` additions

- [x] **Step 1: failing tests**: a `rebound` event gives a log line naming both machines and an fx word (`REBOUND`) at the firer; the weapon line of the Trident says the shots it would fire at the target under the cursor; the turn-start of a Breeder machine shows this turn's energy (already does: assert the number grows). Nothing else changes for a battle without them (the fx `kinds()` list is equal for a recorded battle).
- [x] **Step 2: implement, run, commit.**

### Task P9: the words

**Files:** `src/content/codex.ts` (MANUAL: `prototypes` after `terms`; `prototype-parts` after it; the yard's chapter gains the Saker; WORLD: the yard keeps a pattern room), `src/content/missions.ts` (two letters: `proof-open` after `proving:1`, `proof-saker` after `proving:15`: when the Saker's first part is out, not its last, since what the frame is and at what counts the rest follows is worth knowing from the head on. It gives the counts as counts, so it is true of a pilot who reads it far past fifteen.), `src/content/medals.ts` (three), `src/content/nl/*`, `docs/handleiding.md`, `README.md`
- Test: `tests/content/docs.test.ts`, `tests/ui/draw.test.ts` (chapter count), the Dutch tests, `tests/core/medals.test.ts`

- [x] **Step 1: failing tests**: what the manual says of prototypes is so (the numbers 1, 2, 3, 6 and 15/30/45/60 are read from the constants; each of the seven is named with its class); medals `proto-1` (tier 1: a prototype released), `proto-7` (tier 3: all seven), `saker` (tier 3: the total at 60); the two letters arrive when their conditions are reached and not before; counts pinned (medals 83, chapters 59).
- [x] **Step 2: write them, in both languages, run, commit.**

### Task P10: in the browser

**Files:** `e2e/prototypes.spec.ts` (new), `docs/screenshots/*`

- [x] From kept games: the briefing's two lines at Hazard and Ruinous (EN and NL); a win that releases a prototype (toast, then the shop's row and the part's lines); the classes page before and after; the prototype build bought and fitted; a battle with each of the seven (one shot of each rule visible: the Partisan struck without a boost, the Trident's three at one target, the rebound word, the Torch's heat); the Saker on the garage floor, in battle from behind, and its Overdrive ready at the first turn. Pictures committed.

### Task P11: measured

**Files:** `tests/core/balance8.test.ts` (new), scratch measuring scripts (not committed), this plan (figures)

- [x] The careers: identical to `career-before.out`.
- [x] Each prototype in a late build of its class against the same build with the best ordinary part in its place, a hundred flights a contract on contracts that tell them apart (arena ranks 6 to 10, late story contracts, a late swarm, and the same on Severe scale x2): wins and rounds. Figures moved until: with the prototype the build wins more or sooner; no contract goes from under 30% to over 90%; and for each prototype one fight is named where the ordinary part is still the better (the anti-goal).
- [x] The Saker against the Shrike, Sterling and Sovereign with the same weapons, with and without an Overdrive.
- [x] The long game (`scripts/stakes.ts`): how many contracts to the first prototype, to all the pilot's classes, to the Saker's core.
- [x] `balance8.test.ts` holds what was measured with room, at eight flights a contract (it has to fit in the suite).

#### What was measured (P11), and what it moved

Flown by the game's own Auto Turn with a veteran's perks (marksman 2, plating 2, capacitor 1, heatsinks 1), a hundred
flights a contract on seventeen contracts (arena ranks 6 to 10; `hadron-5`, `lumen-5`, `undertow-5`, `finale-hadron`,
`audit-3`; the boards of 40 and 47 wins; the swarm of 40), as offered (x1) and on Severe terms (x2). The scratch
scripts are not in the repository; `scripts/stakes.ts` and `tests/core/balance8.test.ts` are.

**The careers.** All eighteen, two cycles: the same to the credit as before the round (no line differs).

**Each prototype in the late build of its class, against the same build with the ordinary part** (wins in a hundred,
all seventeen contracts together):

| Class | In place of | x1 without | x1 with | x2 without | x2 with |
| --- | --- | --- | --- | --- | --- |
| Duellist | Arc Blade (left hand) | 91 | 98 | 34 | 46 |
| Sharpshooter | Longbow Rail | 98 | 99 | 33 | 48 |
| Artillery | Hornet Salvo | 96 | 97 | 32 | 44 |
| Lancer | Tidal Core | 99 | 99 | 27 | 34 |
| Bastion | Barrier Emitter (the best shield it can carry) | 99 | 99 | 46 | 52 |
| Skirmisher | Phase Jets | 92 | 95 | 25 | 30 |
| All-rounder | Rail Lance | 93 | 96 | 29 | 35 |

No contract goes from under 30 in a hundred to over 90. Where the ordinary part is still the better: the Longbow
against `lumen-5` on Severe terms (99 against 92) and against the sharpshooters' own master (67 against 25); the
Hornet Salvo against the swarms of the later board on Severe terms (the swarm of 56 wins: 38 against 25; of 72: 93
against 77); the Tidal Core in a short fight (arena rank 6 on Severe: 77 against 53); the Phase Jets at arena rank 7
(95 against 91) and `hadron-5` on Severe (67 against 62); the Rail Lance at arena rank 9 (87 against 83) and against
the keeper of the seat (44 against 19); the Barrier Emitter against the sharpshooters' master (95 against 73). For
the Partisan no contract was found that the Arc Blade wins clearly more of: where both win, the Arc Blade's build
wins in fewer rounds (`hadron-5` on Severe: 5.6 against 6.8; the second contract of the board of 47: 11.7 against
17.2). It hits harder; the Partisan's machine is the one that still stands.

**What the first figures did, and what was done.**

- *Metronome* (first: EN 140, heat 30): the class won less with it (98 to 93 as offered, 33 to 30 on Severe). It
  fires every turn but ties up 140 EN every turn, and its machine could no longer guard. Now EN 110, heat 26.
- *Skeleton Key* (first: DMG 66): no better than the Rail Lance (29 to 26 on Severe). Now DMG 80.
- *Trident* (first: DMG 42 a shot): 32 to 60 on Severe, and better than the Hornet Salvo against anything. Now DMG 30:
  ninety at a machine alone, where the Hornet has 44; thirty each at three, where the Hornet has 44 each.
- *Breeder Pile* (first: +100 a turn to +400): its own master from 45 to 100. Now +50 to +200: it reaches a
  Singularity Cell's output on the fifth turn, lighter and cooler than one, and starts every battle behind a Tidal Core.
- *Parry Plate* (first: the whole push back): against a master it staggered the master with its own blows every turn.
  Now the half its guard turns away. (Most of what a shield does for a bastion against the masters any shield does:
  the late bastion wins 51 in a hundred against the eight of them without one, 83 with a Barrier Emitter, 87 with the
  plate.)
- *Partisan* (first: DMG 84, EN 120, weight 120, in place of the first blade found): in the build with two blades it
  changed nothing, because that build boosts for its other blade anyway. It now takes the place of the lesser of two
  blades, and in a build with one blade and a gun it is what it was meant to be: the boost no longer has to be made,
  so the machine has energy left to guard or to boost away after it has struck. That, not its damage, is what it
  is worth: with DMG 70 it wins as much. DMG 80, EN 130, weight 70.
- *Weights*: Partisan 70, Parry Plate 55, Torch Jets 50, so that the late build of every class carries its own
  prototype (18 of the 21 builds the page proposes do; before, 14).

**A machine carries one prototype.** A Saker carried five at once (Partisan, Parry Plate, Trident, Breeder Pile, Torch
Jets), and with every licence and every part at the bench's last step it won Ruinous terms at 18 of 20 or better on 33
of 36 contracts, and every master and the keeper every time, with a veteran's perks and no Overdrive. That is not a
figure to be trimmed: the rules multiply. One to a machine (`validatePlayerBuild`: `prototypes`).

**The masters** (a veteran's perks, no Overdrive, a hundred flights; each class's late build against its own master,
without and with its prototype): duellist 61 and 99, sharpshooter 67 and 25, artillery 54 and 67, lancer 45 and 91,
bastion 53 and 83, skirmisher 49 and 54, all-rounder 50 and 48. Against all eight together: duellist 23 and 56,
sharpshooter 64 and 75, artillery 60 and 80, lancer 29 and 45, bastion 51 and 87, skirmisher 21 and 29, all-rounder 48
and 46. Two pairings are all but sure with the prototype (the duellists' master, the lancers'); pairings as sure as
that there were before the round (artillery against the duellists' master, most classes against the lancers').

**The Saker** with the same things fitted as the other late frames (thirty flights a contract, the same seventeen;
wins in a hundred on Severe terms without an Overdrive, and with Second Wind):

| Things of | Saker | Shrike | Sterling | Wraith | Solstice | Sovereign |
| --- | --- | --- | --- | --- | --- | --- |
| the late skirmisher | 27, 35 | 25, 30 | 29, 37 | 25, 31 | 38, 45 | 49, 53 |
| the war's duellist | 52, 73 | 36, 44 | 46, 53 | 37, 44 | 44, 54 | 70, 76 |

With guns it is one light frame among the others; with blades and an Overdrive it is the best of them, and under a
Sovereign either way.

**Ruinous terms for the best machine** (`scripts/stakes.ts --top`: the briefing's own count on 36 contracts of
twelve boards; contracts at 18 of 20 or better, 12 to 17, 5 to 11, fewer):

| Machine | Bench as the story ends | Every licence, every part at +5 |
| --- | --- | --- |
| The career's own (a late bastion) | 5 / 3 / 2 / 26 | 11 / 5 / 5 / 15 |
| The late duellist | 6 / 0 / 3 / 27 | 8 / 6 / 5 / 17 |
| The late duellist with the Partisan | 4 / 6 / 10 / 16 | 19 / 8 / 3 / 6 |
| A Saker with the late duellist's things | - | 13 / 13 / 5 / 5 |
| A Saker with the Partisan | 6 / 7 / 8 / 15 | 26 / 4 / 5 / 1 |
| A Saker with the Metronome | 11 / 8 / 7 / 10 | 19 / 11 / 2 / 4 |
| A Saker with the Trident (at DMG 32, before its last trim) | - | 8 / 8 / 7 / 13 |
| A Saker with the Breeder Pile | - | 18 / 7 / 7 / 4 |

With the bench as the story leaves it Ruinous is a bet for all of them, and Severe terms become the routine (26 to 32
of 36 at 18 or better with a prototype). With every licence bought and every part at the last step, which the long
game below reaches after some hundred contracts, a Saker with the Partisan has good odds on 26 of 36: at the very end
of everything there is to earn the top terms are the favourite's game for one build, a bet on half for two more, and
a bet for the rest. (Neither the Partisan's damage nor the Saker's armour moves that: with DMG 70 it is 23, with a
Saker a seventh thinner 23.) That is where the long game ends, and it is let stand.

**The long game** (`scripts/stakes.ts`: a finished career, then the open board by a pilot who raises the terms while
the counted odds are 18 of 20 or better; the prototype counts are the game's own):

| Difficulty | First prototype | Saker's head, arms, legs, core | Counted in all |
| --- | --- | --- | --- |
| Standard, 120 contracts | after 4 | after 11, 18, 26, 33 | 237 |
| Veteran, 60 contracts | after 5 | after 9, 22, 34, 42 | 89 |

### Task P12: final check

- [x] `npx tsc --noEmit`; the whole unit suite (237 files, 5452 tests); every browser test (150); the soak with seventeen players, one that raises terms and is held to the count and two that fly a prototype; careers once more (the same to the credit as before the round).
- [x] Deliberate faults over the new code (the mutation runner): every survivor gets a test or a reason. A hundred and ten in three rounds (sixty over the round, forty over the review's changes, ten over the second review's): 102 caught at once, 6 given a test, 2 that change nothing (nothing destroys a machine during its own volley; a check that is only reached where the unit has vented).
- [x] An independent reviewer reads the branch against the spec and plays it; findings answered (below), and a second reads the answers.
- [x] Guide and README; the APK from CI with the certificate checked; the PR's text; a short note in Dutch.

#### What the review found, and what it moved

An independent reviewer read the branch against the design and this plan, ran the game's rules against what both
say, and reported nothing critical, five things to settle before delivery and a row of small ones. All of them
were taken up.

To settle first:

1. **The page of classes proposed a weaker build once a prototype was out.** The builds with a prototype were set
   after all the builds without, and the page proposes the last it can pay for: a pilot with the war build's
   prototype version in reach was shown that in place of the late build. Each stage's build is now followed at
   once by the same build with the prototype, so a later stage always outranks an earlier one with a prototype.
2. **Four tests asserted nothing, and one check was missing.** The ready core was tried with a pilot who has no
   Overdrive (now: a pilot at level 9, the meter empty on any other core and full on the Saker's); the darting
   enemy never reached the branch that darts (now: a weapon cool enough to fire at any heat, darting at sixty and
   not at ninety); the Skeleton Key was compared with itself (now: with a blast of the same weight, by its own
   id); and nothing walked the Gauntlet's offers for the new parts. That walk is there now, and is two-sided: no
   floor of any run offers a prototype or a part of the Saker, and each of them is offered at once in a catalogue
   where it is not marked as built to order.
3. **Auto Turn changed in a fight with no prototype.** A machine past its heat limit was held back from boosting
   whatever its jets were: with ordinary jets a boost adds no heat, and the machine now boosts and takes its
   stance as it always did. (The careers were the same to the credit before and after: the case needs a machine
   past its limit with its turn not yet over, which the game's own pilot never flies itself into.)
4. **A boost on the Torch Jets that would overheat the machine was not warned of.** The row acts at the press. With
   the cursor on it, the bar over the battle now says so in red, and the heat beside its bar is red with it, in
   both languages; the guide says it.
5. **This plan said a kept game with an unknown word among its counts by class is not opened.** The code keeps
   such a word on purpose, as it does of the wins by class (a later version may know it), and reads it as
   nothing. The plan was wrong, and says so above.

Smaller:

- A machine destroyed by the hit it guarded against threw the hit back. It throws nothing back now.
- The `+1` over a machine that takes a shot of the Trident was the last thing written of it, and so was not
  written of a machine that guards, boosts, staggers or is an elite. It is written after whatever else is said.
- The shop set the Trident's one shot beside another weapon's, and said it did less. What three shots do is by
  how many machines stand: damage and push are no longer compared for it; cost, heat, aim and weight are.
- The Metronome says six things of itself, which left no room for what differs from the fitted weapon. The panel
  now shows as many rows of that as fit, the first first.
- Three faults of a build at once ran off the garage's line. They are written smaller where the large letters do
  not fit, and all are said.
- An ordinary blade on the Torch Jets, hot, neither closed in nor cooled. Where one vent makes room for the boost
  and the swing both, it vents first now, and then closes in and swings.
- Texts: the Proof House's second letter told a pilot far past fifteen that fifteen had been counted (it gives
  the counts as counts now); the first said the prototypes are not made twice, though the shelf sells them again
  (it says a machine carries one); a part of the Saker was announced as a prototype (it has its own heading); the
  guide called every prototype the dearest of its kind (three of them are hand weapons at three prices); a class
  that had counted nothing showed no count (from the first raised win every class shows it); a comment named the
  wrong seller; this plan said 58 chapters for 59, and the design described a Saker in bare metal.
- Tests: a line that chose between a game and itself, and a claim that a tie satisfied, each say what they mean.

A second reviewer then read only the changes above, with the game's own pilot run over 38,000 decisions of
fights without a prototype (and three times as many with the heat, the vent and the energy pushed about): no
decision differs from the game before the round. It found nothing to settle first, and four small things, taken up:

- The vent before a close-in was spent on the jets without counting the swing: at eighty-eight and over, a machine
  vented, boosted in and could not swing, and one with a rifle beside its blade no longer fired the rifle. The
  vent is made for the blade only where it makes room for the boost and the swing both; otherwise the turn is
  flown as it was before there was such a vent.
- With the cursor on a boost that would overheat, the bar kept the warning over the answer to a press (a Second
  Wind that cannot be set off yet says why). The answer is shown; the next press, which clears it, brings the
  warning back.
- Three tests could not fail for what they named: the dart on ordinary jets (a dart needs a shot that fits, so the
  machine is never past its limit: removed, the stance and the blade hold that mending), a list compared with
  itself, and a count of fights won outright by one flight in eight, which chance passes (removed: that is a
  thing of a hundred flights, and is in P11).
- Three parts released at once were called three prototypes whatever they were. No win can release three; they
  would be counted as parts.

Measured again after these: the careers the same to the credit; the unit suite, the browser tests and the
endurance test green. (Of the endurance test's seventeen players one flies a contract fewer than the rest: the
Saker with the Trident, the thinnest frame with the weapons of the war, loses the job that wants a machine taken
in one piece, and a job lost is not offered again as another kind. Its own floor of contracts is four.) The
figures of P11 stand: of all the changes above only the vent before a close-in moves a
fight with a prototype in it, and only for a blade on the Torch Jets, which no build the game proposes carries.
