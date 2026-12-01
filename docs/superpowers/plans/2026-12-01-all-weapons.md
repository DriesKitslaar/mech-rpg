# All weapons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the weapon list R1 fires every weapon that can fire at one part of one machine, shot after shot, and the bar says what it came to.

**Architecture:** A broadside is a list of ordinary `fire` actions the battle's flow sends one after another: the flow plans it (which weapons, in what order), previews it while it is aimed, sends the next action each time the events of the last have been shown, and stops it by four rules. No rule of battle is touched. The screen draws a line on the weapon list's heading line (the button, what it does, what it costs) and the broadside's line where a shot's line stands.

**Tech Stack:** TypeScript, Canvas 2D at 310 by 270, vitest, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-all-weapons-design.md`

(Tasks A1 to A3 were built first with the move on a row of the weapon list. Task A3b is the second build, after the review: the row became a button. What follows describes the round as it now stands; where a task was first built otherwise, it says so.)

## Global Constraints

- No rule of battle changes. Each shot of a broadside is the `fire` action the list would have sent, checked by `checkAction` as it is sent. In `src/core` one file is edited, `ai.ts`: the automatic player's order of fire is given names (`firingRank`, `pushFirst`, `inFiringOrder`) and exported; that player does what it did.
- In the code the move is a `broadside`. `volley` and `salvo` mean other things already (one weapon's shots in one action; a kind of weapon; the app's report has a `volley` key).
- The weapon list's items are the weapons and nothing else, with the cursor where it always opened. The move is taken with R1 (`'next'`) while the list is open; `flow.allWeapons` says whether it can be and what it costs.
- Order of fire: the automatic player's rule for the part aimed at (`inFiringOrder`): what pushes hardest first where the weapons together can stagger the machine and would not destroy the part; then blades first, a wound spool before the rest, a punish after the others while the machine is steady, a redline after what heats, a surge last; weapons that rank alike in the list's order (`WEAPON_SLOTS`). Asked again before every shot.
- Words: `R1: All weapons` / `R1: Alle wapens` (one string, in the form every line that names a button has); `one ready` / `één klaar`; `no energy` / `geen EN` (the weapon list's own reason); `All weapons: 5 of 7 hit, 142 damage` / `Alle wapens: 5 van 7 raak, 142 schade`; `Warning: firing all will overheat` / `Let op: alles vuren oververhit je`. Dutch at most two letters longer than the English, the same numbers in the same order.
- Every browser test is run once, at the end; no file under `src/` is edited while it runs. No endurance test.
- Before a file is created, it is checked that no file of that name exists. Nothing is merged without the owner's word. Before every commit the tree is scanned for the picture service's address.

## Review Focus

1. **A press that fires more than was meant**: the list is the weapons alone; Up from the first weapon is the last, and `Fire, Up, A, A` fires that one weapon; R1 with one weapon to fire does nothing. (A3b)
2. **Stopping**: the machine destroyed by the first of three (the other two do not fire, and stay unfired); the part aimed at destroyed (not the core) with weapons still to fire: none passes on to the core; a `disable` target keeps its core through a whole battle of broadsides; a kill that gives a weapon back ends it. (A1, A3b)
3. **Energy and order**: a build whose three weapons the turn's energy does not pay for fires those it pays for, in order, and the line's cost and the aim's line count only those; a surge weapon fires last and takes what is left; the order is the automatic player's, asked of that player itself. (A1, A3b)
4. **What the pilot is told**: the overheat warning for the sum of the heat when no single weapon would overheat; the line's chances in firing order, counting what fires if each hits; where a fork's or a salvo's other shots go; the sum in the bar counts rolled shots and armour actually taken, and gives way to a kill's line. (A1, A2, A3b)
5. **Room**: the line with its cost, and with its reasons, in English and Dutch inside the menu panel over three weapons; the aim's line inside the panel beside it with three chances of 100 and a damage of four digits. (A2, A3b)

---

### Task A1: the flow

**Files:**
- Modify: `src/ui/battleFlow.ts`, `src/content/strings.ts`, `src/content/nl/strings.ts`
- Test: `tests/ui/broadside.test.ts` (new; no file of that name exists)

**Interfaces** (as they stand after A3b):
- Produces, on `BattleFlow`:
  - `allWeapons: AllWeaponsLine | null`, set while the weapon list is open: `{ enabled: boolean; note: string }`; `note` is `EN <energy>  HEAT <heat>` of the broadside at the machine the sights would open on, or the reason (`one ready`, `no energy`);
  - `broadside: BroadsideView | null`, set while a broadside is aimed: `{ slots: WeaponSlot[]; chances: number[]; damage: number; kills: boolean; energy: number; heat: number; fork: string | null; salvo: boolean }`;
  - `phase` stays `'target'` while a broadside is aimed; `overheatWarning` is the sum's.
- Strings: `STRINGS.weaponMenu.allHint`, `.single`, `STRINGS.broadside(hits: number, shots: number, damage: number)`, `STRINGS.overheatWarningAll`.

- [x] **Step 1: failing tests** in `tests/ui/broadside.test.ts`, against `new BattleFlow(createBattle(DEMO_BUILD, enemies, ALL, seed), ALL, { quiet: true })` (three weapons) and builds edited for the cases: the list and the line; aiming (slots in order, a surge last, cost with energy for two of three, chances and damage from `previewShot`, `kills`, going round the machines, B back to the list); the warning for the sum of the heat; firing (the state equals the state reached by sending the same `fire` actions by hand); stopping (machine, part, battle); a refused weapon passed over; the sum from the events, and a kill's line in its place.
- [x] **Step 2: see them fail. Step 3: implement.** Plan and preview from `checkAction` and `weaponNow` on the state with the energy already spent by the weapons before; fire from `advance()`, after the checks for an ended battle and the enemy's turn and before Auto Turn; the sum through the `standing` line. **Step 4: run** the file with `tests/ui/battleFlow*.test.ts`, `tests/ui/prototypeBattle.test.ts`, `tests/scripts/monkey.test.ts`, `tests/content/dutch.test.ts`. **Commit.**

(First built with a first menu item `{ id: 'all' }`, `firedAll` and `FlowOptions.all`: all three removed in A3b.)

### Task A2: the screen, and what the game reports

**Files:**
- Modify: `src/ui/battleScreen.ts` (the line on the heading's line; the broadside's line; the hardened tag for any weapon of it; the marks of a fork and a salvo), `src/ui/app.ts` (the report's `allWeapons` and `broadside`)
- Test: `tests/ui/broadsideScreen.test.ts` (new; no file of that name exists)

- [x] **Step 1: failing tests**: the weapon list draws the line where `WEAPONS` stood and the three weapons exactly where they stand today; its cost at the right end inside the panel, in both languages, at its widest; dim with its reason; while a broadside is aimed the panel's line reads `HIT 62/82/87%  DMG 110` built from `flow.broadside`, inside the panel with `100/100/100%` and four digits in both languages, and `DESTROYS` where one alone would.
- [x] **Step 2: see them fail. Step 3: implement. Step 4: run** the file with `tests/ui/broadside.test.ts`, `tests/ui/battleFlow*.test.ts`, the battle screen's own tests (`tests/ui/draw*.test.ts`, `tests/ui/battleFx*.test.ts`) and `tests/scripts/monkey.test.ts`. **Commit.**

### Task A3: the guide, the manual, the README, the picture test

**Files:** `docs/handleiding.md`, `README.md`, `src/content/codex.ts` (a topic `all-weapons` after `aim`), `src/content/nl/reference.ts`, `tests/content/docs.test.ts`, `tests/ui/draw.test.ts` (the manual's count), `e2e/all-weapons.spec.ts` (new; no file of that name exists)

- [x] **Step 1:** the docs test holds the guide's point and the manual's topic to the words of the screen and to what the flow does; write the point, the topic (English and Dutch, the Dutch in no more lines than the English at 37 letters) and the README's item. **Step 2:** `e2e/all-weapons.spec.ts`: a pilot in a machine with three weapons opens the list with the real buttons, takes the move, aims and fires; the report's `broadside` while aiming and the bar's sum after; pictures `docs/screenshots/all-weapons-{list,aim,sum}.png` and one in Dutch. Run the one file. **Commit.**

### Task A3b: the review answered (the second build)

**Files:** `src/core/ai.ts`, `src/ui/battleFlow.ts`, `src/ui/battleScreen.ts`, `src/ui/app.ts`, `src/content/strings.ts`, `src/content/nl/strings.ts`, `src/content/codex.ts`, `src/content/nl/reference.ts`, `docs/handleiding.md`, `README.md`, the spec; tests `tests/ui/broadside.test.ts`, `tests/ui/broadsideScreen.test.ts`, `tests/content/docs.test.ts`, `e2e/all-weapons.spec.ts`; `tests/ui/battleFlow.test.ts`, `tests/ui/battleFlow2.test.ts` and `tests/ui/kinds.test.ts` back as they were before the round.

- [x] **The row becomes a button** (finding 1, 3, 9, 11): the list's items are the weapons alone; `allWeapons` is the line; `'next'` in the weapon list takes the broadside; `firedAll` and `FlowOptions.all` are removed, with the hand-over between the battles of a contract. Tests: yesterday's presses; the list in the game's report.
- [x] **The order is the automatic player's** (finding 2): `pushFirst` taken out of `chooseAutoPlayerAction` and used by `inFiringOrder`; `nextOfRun` asks the order of every weapon that can fire now and takes the first that is part of the broadside. Test: over every build of every class and every machine of the game, wherever Auto Turn fires the same weapons at the same machine's core, the broadside fires them in the same order.
- [x] **Where the other shots go** (finding 4): `BroadsideView.fork` and `.salvo`; the screen's marks read them.
- [x] **The line says only what will happen** (findings 6, 7): the reason by its cause; chances and damage of the weapons that fire if each hits.
- [x] **A kill that gives a weapon back ends it** (finding 8): a `momentum` event of the pilot's since the last weapon fired.
- [x] **Tests that were missing** (finding 5): a `disable` contract fought with nothing but broadsides; where the sights open; a broadside remembered as fire at its machine; the guide's sentences held to the flow.
- [x] **Words** (finding 10): the guide, its table of buttons, the README, the manual's topic, the browser test.

### Task A4: final check

- [x] **Deliberate faults, first build**: 62 over the new code. 59 caught; two got a test (the sum without a fork's bolt; a sum for a broadside that fired nothing), one changes nothing the game can do.
- [x] **One independent reviewer** read the first build against the spec: nothing critical, five findings to answer first and six smaller ones. All answered in A3b; the table is in the spec, with the calls that were left as they are.
- [x] **Deliberate faults, second build**: 83 over what A3b changed. 78 caught at once. Of the five that were not: one got a test (a weapon left out as the broadside was aimed could fire when the next weapon was chosen); two showed code that drew a distinction no rule makes (which machine the line's cost is counted at, and a kept list of the machines a broadside reaches), and that code was made simpler; one was written where the game never reads it (rewritten two ways, both caught); one changes nothing the game can do (the volley weighed at the core in place of the part: what a part takes is the same, and a part that is gone is weighed against nothing).
- [x] **The automatic player, before and after**: the same battles played by the code before this round and by the code after it: 3,036 battles, 73,348 decisions, 30,935 of them shots, not one different.
- [x] `npx tsc --noEmit`; the whole unit suite (248 files, 5,720 tests); every browser test, once, on the code as it is delivered (160 tests in 36 minutes). Kept of its pictures: the round's own four, the seven older ones that show a weapon list (it reads `R1: All weapons` where `WEAPONS` stood), and the three that show the manual's count of topics (61); the rest differed by where an animation stood and were put back.
- [x] The draft PR on `feat/kill-marks`; the APK from CI with the certificate checked; a short note in Dutch.
