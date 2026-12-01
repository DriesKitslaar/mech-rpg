# All weapons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One row of the weapon list fires every weapon that can fire at one part of one machine, shot after shot, and the bar says what it came to.

**Architecture:** A broadside is a list of ordinary `fire` actions the battle's flow sends one after another: the flow plans it (which weapons, in what order), previews it while it is aimed, sends the next action each time the events of the last have been shown, and stops it by three rules. No rule of battle is touched. The screen draws the row on the weapon list's heading line and the broadside's line where a shot's line stands.

**Tech Stack:** TypeScript, Canvas 2D at 310 by 270, vitest, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-all-weapons-design.md`

## Global Constraints

- No rule of battle changes. Each shot of a broadside is the `fire` action the list would have sent, checked by `checkAction` as it is sent. In `src/core` one thing is edited: the automatic player's order of fire is given a name (`firingRank`, `inFiringOrder` in `ai.ts`) and exported; it does what it did.
- In the code the move is a `broadside`. `volley` and `salvo` mean other things already (one weapon's shots in one action; a kind of weapon; the app's report has a `volley` key).
- The row's id in the weapon list is `all`; it is the first item, on the line the heading `WEAPONS` stood on. The cursor opens on it only for a pilot who fired a broadside and has not fired a single weapon since.
- Order of fire: the automatic player's (`inFiringOrder`): blades first, a wound spool before the rest, a punish after the others while the machine is steady, a redline after what heats, a surge last; weapons of no such kind in the list's order (`WEAPON_SLOTS`). (First written as "the list's order, a surge last": the manual says of a redline "fire it last".)
- Words: `All weapons` / `Alle wapens`; `one ready` / `één klaar`; `All weapons: 5 of 7 hit, 142 damage` / `Alle wapens: 5 van 7 raak, 142 schade`; `Warning: firing all will overheat` / `Let op: alles vuren oververhit je`. Dutch at most two letters longer than the English, the same numbers in the same order.
- Every browser test is run once, at the end; no file under `src/` is edited while it runs. No endurance test.
- Before a file is created, it is checked that no file of that name exists. Nothing is merged without the owner's word. Before every commit the tree is scanned for the picture service's address.

## Review Focus

1. **A press that fires more than was meant**: the list opens on a weapon, as today, for a pilot who never chose the row; after a broadside it opens on the row; after a single weapon it opens on a weapon again; a kill's readied weapon still comes first. (A1)
2. **Stopping**: the machine destroyed by the first of three (the other two do not fire, and stay unfired); the part aimed at destroyed (not the core) with weapons still to fire: none passes on to the core; a `disable` target keeps its core. (A1)
3. **Energy and order**: a build whose three weapons the turn's energy does not pay for fires those it pays for, in order, and the row's cost and the aim's line count only those; a surge weapon fires last and takes what is left. (A1)
4. **What the pilot is told**: the overheat warning for the sum of the heat when no single weapon would overheat; the line's chances in firing order; the sum in the bar counts rolled shots and armour actually taken, and gives way to a kill's line. (A1, A2)
5. **Room**: the row with its cost, and with its reason, in English and Dutch inside the menu panel beside three weapons; the aim's line inside the panel beside it with three chances of 100 and a damage of four digits. (A2)

---

### Task A1: the flow

**Files:**
- Modify: `src/ui/battleFlow.ts`, `src/content/strings.ts`, `src/content/nl/strings.ts`
- Test: `tests/ui/broadside.test.ts` (new; no file of that name exists)

**Interfaces:**
- Produces, on `BattleFlow`:
  - the weapon menu's first item `{ id: 'all', label, enabled, note }`: `note` is `EN <energy>  HEAT <heat>` of the broadside at the machine the list would aim at first, or the reason `one ready`;
  - `broadside: BroadsideView | null`, set while a broadside is aimed: `{ slots: WeaponSlot[]; chances: number[]; damage: number; kills: boolean; energy: number; heat: number }`;
  - `firedAll: boolean`, and `FlowOptions.all?: boolean` to begin a battle with it set;
  - `phase` stays `'target'` while a broadside is aimed; `overheatWarning` is the sum's.
- Strings: `STRINGS.weaponMenu.allWeapons`, `STRINGS.weaponMenu.single`, `STRINGS.broadside(hits: number, shots: number, damage: number)`, `STRINGS.overheatWarningAll`.

- [ ] **Step 1: failing tests** in `tests/ui/broadside.test.ts`, against `new BattleFlow(createBattle(DEMO_BUILD, enemies, ALL, seed), ALL, { quiet: true })` (three weapons) and builds edited for the cases:
  - the list: items are `['all', 'rightHand', 'leftHand', 'shoulder']`; the cursor is on the first weapon; `all` is enabled with three ready, disabled with the reason when one is ready, and its note is the sum of the energy and heat of those that would fire;
  - aiming: `broadside.slots` in list order, a surge weapon last; with energy for two of three, two slots and their cost; `chances` are each weapon's `previewShot(...).hitChance` in that order and `damage` their sum; `kills` where one alone would; L1/R1 go round the machines two of the weapons can reach; B goes back to the list with the cursor on the row;
  - the warning: heat of all past the limit and of none alone: `overheatWarning` true and the bar says `STRINGS.overheatWarningAll`;
  - firing: the battle's events hold one `shot` action's worth per slot, in order, at the part chosen; the state equals the state reached by sending the same three `fire` actions by hand with the same seed;
  - stopping: a machine the first weapon destroys (the others stay unfired: `player.fired` has one slot); a part (arms) the first weapon destroys: no later shot, core untouched; a battle that ends;
  - a weapon the rules refuse when its turn comes is passed over and the next fires;
  - the sum: the bar at the menu's return is `STRINGS.broadside(hits, shots, damage)` counted from the events; after a kill that readied a weapon the kill's line stands;
  - the cursor: after a broadside the next turn's list opens on `all`; after a single weapon on a weapon; a readied weapon comes before both; `FlowOptions.all` begins that way.
- [ ] **Step 2: see them fail. Step 3: implement.** Plan and preview from `checkAction` and `weaponNow` on the state with the energy already spent by the weapons before; fire from `advance()`, after the checks for an ended battle and the enemy's turn and before Auto Turn; the sum through the `standing` line. **Step 4: run** the file with `tests/ui/battleFlow*.test.ts`, `tests/ui/prototypeBattle.test.ts`, `tests/scripts/monkey.test.ts`, `tests/content/dutch.test.ts`. **Commit.**

### Task A2: the screen, and what the game reports

**Files:**
- Modify: `src/ui/battleScreen.ts` (the row on the heading's line; the broadside's line; the hardened tag for any weapon of it), `src/ui/app.ts` (the report's `broadside`; `all` handed to the next battle of a contract as `auto` is)
- Test: `tests/ui/broadsideScreen.test.ts` (new; no file of that name exists)

**Interfaces:**
- Consumes: `flow.broadside`, `flow.firedAll`, the `all` item.
- Produces: the snapshot's `battle.broadside: { slots, chances, damage, kills } | null`; the row drawn at the heading's place, the weapons under it where they were.

- [ ] **Step 1: failing tests**: the weapon list draws `All weapons` where `WEAPONS` stood and the three weapons exactly where they stand today (compare with the kept positions: first weapon's label at the list's second line); its cost at the right end inside the panel, in both languages; dim with its reason for one weapon; the cursor's light on one line for the row and on two for a weapon; while a broadside is aimed the panel's line reads `HIT 84/72/90%  DMG 142` built from `flow.broadside`, inside the panel with `100/100/100%` and four digits in both languages, and `DESTROYS` where one alone would; a contract of two battles: a broadside in the first opens the second's list on the row.
- [ ] **Step 2: see them fail. Step 3: implement. Step 4: run** the file with `tests/ui/broadside.test.ts`, `tests/ui/battleFlow*.test.ts`, the battle screen's own tests (`tests/ui/draw*.test.ts`, `tests/ui/battleFx*.test.ts`) and `tests/scripts/monkey.test.ts`. **Commit.**

### Task A3: the guide, the manual, the README, the picture test

**Files:** `docs/handleiding.md`, `README.md`, `src/content/codex.ts` (a topic `all-weapons` after `aim`), `src/content/nl/reference.ts`, `tests/content/docs.test.ts`, `tests/ui/draw.test.ts` (the manual's count), `e2e/all-weapons.spec.ts` (new; no file of that name exists)

- [ ] **Step 1:** the docs test holds the guide's point and the manual's topic to the words of the screen and to what the flow does (order, the three stops, no bonus); write the point, the topic (English and Dutch, the Dutch in no more lines than the English at 37 letters) and the README's item. **Step 2:** `e2e/all-weapons.spec.ts`: a pilot in a machine with three weapons opens the list with the real buttons, takes the row, aims and fires; the report's `broadside` while aiming and the bar's sum after; pictures `docs/screenshots/all-weapons-{list,aim,sum}.png` and one in Dutch. Run the one file. **Commit.**

### Task A4: final check

- [ ] Deliberate faults over the new code: every survivor gets a test or a reason.
- [ ] One independent reviewer reads the branch against the spec; findings answered.
- [ ] `npx tsc --noEmit`; the whole unit suite; every browser test, once, on the code as it is delivered.
- [ ] The draft PR on `feat/kill-marks`; the APK from CI with the certificate checked; a short note in Dutch.
