# Nameplate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A saved build can be given a name of one to eight capitals and digits, and the game says that name wherever it shows that build.

**Architecture:** The names are an optional list kept beside the saved builds (`GameState.loadoutNames`); the rules for them live with the rules for saved builds in `src/core/game.ts`. The callsign screen's grid of letters moves into a module of its own, which the callsign screen and a new mode of the garage both use. Five screens read the name through one rule (`nameOfBuild`, `savedNames`) and say it in place of what they say today.

**Tech Stack:** TypeScript, Canvas 2D at 310 by 270, vitest, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-30-nameplate-design.md`

## Global Constraints

- No rule of battle changes. The eighteen careers (`npx tsx scripts/career.ts --all --cycles 2`) are not run again: nothing they read is touched.
- `GameState.loadouts` keeps its shape, `(Build | null)[]`.
- A name is what a callsign is: `/^[A-Z0-9]{1,8}$/`. `BUILD_NAME_MAX = CALLSIGN_MAX` (8).
- A game kept before the round opens as it did; `loadoutNames` is optional.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- Nothing runs off the screen or over another line with an eight-letter name of the widest letters, in either language.
- The long checks (every browser test, the endurance test) are run once, at the end; no file under `src/` is edited while one runs.
- Nothing is merged without the owner's word. Before every commit the tree is scanned for the picture service's address.

## Review Focus

1. **A game kept with three places for builds** (from before there were seven): opens; a name given to the build in its third place is kept; the fifth place, which the kept list does not name, can be saved into and named. (N1)
2. **A kept game that says odd things of the names** (a list longer than the places, a number in it, a small-letter word, nine letters, an empty word, not a list): not opened. One with a name against an empty place: opened, the name read as none, and still none after a build is saved into that place. (N1)
3. **Two saved builds of the same parts under two names**, with that build on the floor: the floor goes by the first. And the floor build with one part changed goes by no name: the briefing says `CURRENT BUILD`, the battle `YOUR MECH`. (N1, N4)
4. **The widest name in the widest places**: `WWWWWWWW` in Dutch, on the garage's row of the longest class, in the briefing's corner beside the longest title, at the launch, on the pilot's panel beside its count of repairs, and on the range's row: nothing over anything, nothing past the edge. (N3, N4)
5. **The grid in the garage**: up and down move the grid's cursor and not the list under it; B with nothing typed leaves and changes nothing; OK with nothing typed takes the name off; a ninth letter is not taken; and the callsign screen behaves as it did (its own tests untouched and green). (N2, N3)

---

### Task N1: the names, kept with the game

**Files:**
- Modify: `src/core/game.ts` (the type, beside `loadouts`; the rules, beside `saveLoadout`; `isValidState`, beside the check of `loadouts`)
- Test: `tests/core/nameplate.test.ts` (new)

**Interfaces:**
- Produces:
  - `GameState.loadoutNames?: (string | null)[]`
  - `BUILD_NAME_MAX: number` (8); `isBuildName(value: unknown): value is string`
  - `savedNames(state: Pick<GameState, 'loadouts' | 'loadoutNames'>): (string | null)[]` (always `LOADOUT_SLOTS` long; null wherever no build is kept)
  - `nameLoadout(state: GameState, index: number, name: string | null): GameState` (throws `illegal loadout: unknown`, `illegal loadout: empty`, `illegal name`)
  - `nameOfBuild(state: Pick<GameState, 'loadouts' | 'loadoutNames'>, build: Build): string | null`

- [x] **Step 1: failing tests** in `tests/core/nameplate.test.ts`:
  - `a name is what a callsign is`: `isBuildName` true of `A`, `NIGHTJAR`, `R2D2X9`, `12345678`; false of `''`, `nightjar`, `NIGHT JAR`, `NIGHTJARS` (nine), `Ñ`, `7`-as-number, `null`.
  - `a new game has no names`: `savedNames(newGame(...))` is seven nulls and `loadoutNames` is undefined.
  - `a saved build is given a name, another, and none again`: after `saveLoadout(g, 2)`, `nameLoadout(g, 2, 'NIGHTJAR')` gives `savedNames(...)[2] === 'NIGHTJAR'` and the other six null; a second call replaces it; `null` takes it off.
  - `what cannot be named`: an empty place, place 7 and place -1 throw `illegal loadout`; `'nightjar'` and `''` throw `illegal name`; the game is not changed by a throw.
  - `saving over a named build keeps its name; clearing takes the name with the build`.
  - `a stale name against an empty place is read as none, and is gone once the place is saved into` (Review Focus 2).
  - `the build on the floor goes by the name of the place that holds it`: `nameOfBuild` of the saved build's parts is the name; of the same build with one part changed, null; of a build held by two named places, the first's (Review Focus 3).
  - `a later telling keeps the names` (`startAgain`-style spread: whatever `campaign.ts` uses to begin a cycle).
  - `kept games`: `isValidState` true with no `loadoutNames`, with `[]`, with `[null, 'NIGHTJAR']`, with seven entries; false with eight entries, `[7]`, `['nightjar']`, `['NIGHTJARS']`, `['']`, `'NIGHTJAR'`, `{}`. And a game kept with three places (`loadouts` of length 3) names its third place and its fifth (Review Focus 1).
- [x] **Step 2: run them, see them fail** (`npx vitest run tests/core/nameplate.test.ts`).
- [x] **Step 3: implement** in `src/core/game.ts`. `saveLoadout` writes a null name only where the place held no build; `clearLoadout` writes a null name; neither creates `loadoutNames` in a game that has none and needs none.
- [x] **Step 4: run** the new file and `tests/core` (all green). **Commit.**

### Task N2: the grid of letters, in a module of its own

**Files:**
- Create: `src/ui/letterGrid.ts`
- Modify: `src/ui/callsignScreen.ts` (uses it; no change in what it does)
- Test: `tests/ui/letterGrid.test.ts` (new); the existing callsign tests are not edited

**Interfaces:**
- Produces:
  - `class LetterGrid { constructor(text: string, max: number); readonly text: string; readonly at: string; press(action: InputAction): 'ok' | 'leave' | null }` — `at` is a letter, `'del'` or `'ok'`; `press` moves the cursor, types or erases, and answers `'ok'` when A is pressed on OK and `'leave'` when B is pressed with nothing typed. It opens with the cursor on OK.
  - `drawLetterGrid(ctx, grid: LetterGrid, opts: { heading: string; hint: string; usable: boolean; note?: string }): void` — the panel, the heading, the places with what is typed, the letters, the two keys and the hint, where the callsign screen draws them today; `usable` is whether OK can be taken now (dim when not); `note` is a line under the keys.

- [x] **Step 1: failing tests**: the cursor opens on OK; left and right wrap along a row; up from the keys goes to the letters and down from the last row to the keys, each to the nearer side; A on a letter types it and a ninth is not taken; A on DEL and B both erase one; B with nothing typed answers `'leave'`; A on OK answers `'ok'` whatever is typed (whoever owns the grid decides what OK may do); what is drawn for `VANTA` has its five letters at size 32 and the heading once.
- [x] **Step 2: see them fail. Step 3: move the code**, with `CallsignScreen` keeping its own rule for OK (`isCallsign`) and for leaving (to the title). **Step 4:** the new file, and every test that names the callsign screen (`tests/ui/app.test.ts`, `app3.test.ts`, `starter.test.ts`, `soundtrack.test.ts`), green and unedited. **Commit.**

### Task N3: naming a build in the garage

**Files:**
- Modify: `src/ui/garageFlow.ts` (the item, the mode, the rows), `src/ui/garageScreen.ts` (draws the grid over the garage; what it reports), `src/content/strings.ts`, `src/content/nl/strings.ts`
- Test: `tests/ui/nameplate.test.ts` (new)

**Interfaces:**
- Consumes: N1 (`nameLoadout`, `savedNames`, `BUILD_NAME_MAX`), N2 (`LetterGrid`, `drawLetterGrid`).
- Produces: `GarageFlow.mode` gains `'naming'`; `GarageFlow.naming: LetterGrid | null`; the garage's report gains `naming: { name: string; at: string } | null`; strings `garage.name` (`Name` / `Naam`), `garage.nameHeading` (`NAME THIS MACHINE` / `NOEM DEZE MECH`), `garage.nameNone` (`OK with no letters: no name` / `OK zonder letters: geen naam`).

- [x] **Step 1: failing tests**: the menu of a saved build reads Load, Save current build, Name, Clear, Back, and Name is shut on an empty place; choosing it puts the garage in `naming` with the build's name typed (nothing, for one without); typing `NIGHTJAR` and OK names the place, is kept (the store holds it), and the list's row reads `2  NIGHTJAR` with the class as its note, where the row of an unnamed build reads as it did; OK with nothing typed takes a name off; B with nothing typed is back at the menu with nothing changed; up and down move the grid and not the list (Review Focus 5); in Dutch the heading and the note are the Dutch ones and fit the panel; the row of the longest class with `WWWWWWWW` stays inside the list in both languages (Review Focus 4).
- [x] **Step 2: see them fail. Step 3: implement.** **Step 4: run** the new file, `tests/ui/garageFlow.test.ts`, `tests/ui/hangar.test.ts`. **Commit.**

### Task N4: where the name is said

**Files:**
- Modify: `src/ui/briefingScreen.ts` (the corner), `src/ui/launch.ts` (a line for the name), `src/ui/app.ts` (hands the name to the launch and to the battle; the range's list; what the game reports), `src/ui/battleScreen.ts` (the heading of the pilot's panel), `src/ui/trainingScreen.ts` (the title of a build to spar with)
- Test: `tests/ui/nameplate.test.ts` (the same file)

**Interfaces:**
- Consumes: N1 (`nameOfBuild`, `savedNames`).
- Produces: `LaunchScene` option `name?: string`; `BattleScreen` option `name?: string`; the game's report gains `names: (string | null)[] | null` beside `loadouts`.

- [x] **Step 1: failing tests**:
  - briefing: a saved build turned to says `2  NIGHTJAR` where it said `SAVED BUILD 2`, and the floor build that is that saved build says `NIGHTJAR` where it said `CURRENT BUILD`; without a name both say what they said; the line stands clear of the title in both languages with `WWWWWWWW` (Review Focus 4).
  - launch: with a callsign and a name the words are the callsign, the name and the class on three lines, none over another; with no name, the two lines there were, where they were.
  - battle: the pilot's panel is headed by the name where it was headed `YOUR MECH`; a floor build that is saved nowhere, or changed by a part, is headed `YOUR MECH` (Review Focus 3).
  - range: a named build to spar with is listed, titled and fought under its name; an unnamed one as `Saved Build 2`.
  - the report: `names` is the seven names beside `loadouts`.
- [x] **Step 2: see them fail. Step 3: implement. Step 4: run** the new file with `tests/ui/launch.test.ts`, `tests/ui/range.test.ts`, the briefing's and the battle screen's tests. **Commit.**

### Task N5: the guide, the README, the picture test

**Files:** `docs/handleiding.md` (a point under the saved builds), `README.md` (an item), `tests/content/docs.test.ts` (holds both to the game's own words), `e2e/nameplate.spec.ts` (new)

- [x] **Step 1:** the docs test: the guide names the menu's word in both languages, the heading, and the limit of eight read from `BUILD_NAME_MAX`; the README has the item. **Step 2:** write them.
- [x] **Step 3:** `e2e/nameplate.spec.ts`: a pilot with a saved build names it with the real buttons (`NIGHTJAR`), sees the row, takes a contract in it and sees the briefing's corner, the launch's three lines and the panel's heading, with a picture of each (`docs/screenshots/nameplate-*.png`); and in Dutch the grid and the row. Run the one file. **Commit.**

### Task N6: final check

- [x] `npx tsc --noEmit`; the whole unit suite; every browser test, once; the endurance test, once.
- [x] Deliberate faults over the new code: every survivor gets a test or a reason.
- [x] One independent reviewer reads the branch against the spec; findings answered.
- [x] The draft PR on `feat/prototypes`; the APK from CI with the certificate checked; a short note in Dutch.

---

## What the final check found, and what it moved

The long checks were run once, on the code as it is delivered, after the faults and the review had been
answered: `npx tsc --noEmit` clean; 240 unit test files, 5518 tests; 152 browser tests (the round's own two
among them, with seven pictures); the endurance test with its seventeen players.

### Deliberate faults

One at a time, each run against the tests around the code it was put into. 118 in all: 105 caught at once, 13
not.

- **The first list, 84 faults over the round as it was built: 72 caught, 12 not.**
  - Two showed a fault of the round's own. A patrol flown in the stock frame Dispatch lends (to a pilot whose
    own mech cannot deploy) was headed by the name of a saved build of the same parts: only drills and runs
    were held to be lent. A machine that is lent, whatever the contract, has no name now, and a test flies that
    patrol.
  - One showed the menu of the build still drawn under the grid of letters, where its rows could be read
    through them. It is not drawn while a name is entered.
  - Eight were given a test: the kept list after a place is cleared; the mark under the next place of the
    word; the garage's figures staying under the veil; the list staying drawn while a name is entered (the test
    that should have caught it compared two places that were both "not found"); a saved build that shares its
    parts with another place; a game with no names as the app reports it; the range's title; and OK being dim
    on the callsign's screen with nothing typed.
  - One changes nothing: a fight that is not flown in a lent machine is flown in the build on the floor, so
    the name may be read from either.
- **After the review, 22 faults over what it changed: 21 caught, 1 not.** The name of the machine flown is
  read from the build on the floor since the review, so the test of the lent patrol no longer showed what
  its guard is for. The pilot's own build is kept under a name in that test now, and a drill is flown with a
  named build on the floor.
- The first list was run again over the code as the review left it: every fault that still fitted was caught,
  and the nine that no longer fitted but still meant something were written anew and caught. Three more were
  tried against the first fixes, and caught.

### The review

One independent reviewer read `f1322e8..1155e6a` against the short design, ran the rules, and pressed the
garage and the callsign screen at random (144,000 and 96,000 presses) beside the game as it was before: no
name lost, no kept game refused, the callsign screen unchanged. Nothing critical. What it found:

| Finding | What was done |
| --- | --- |
| A browser test of the hangar still expected four rows in the menu | Mended (`e2e/hangar.spec.ts`) |
| The same parts in two places: a build on the floor held by an unnamed place and a named one had no name | `nameOfBuild` takes the first place that holds the build under a name |
| The same parts in two places under two names: the briefing said the place turned to, the fight the first | The contract's host is told which saved build the briefing fitted, and flies under that place's name |
| Assertions that could not fail: nothing-on-anything in the briefing's header compared rows that are never the same; nothing-was-written compared the store with itself; three compared words with words | The header is compared by the boxes its letters fill (`collide`, `inkOf` in `tests/helpers/canvas.ts`); writes to the device are counted; the three are gone |
| No test of the widest name on the range's row | Added, in both languages |
| The line that says what is missing of a build stood five pixels lower under the menu's fifth row, its feet on the panel's frame | The menu's rows are as far apart as the list's (11), and the line is where it was (179) |
| A lent patrol was headed by a saved build's name | Already found by the deliberate faults, and fixed |
| A spar's briefing listed `Saved Build 7` between a row and a fight that said the name | The spar's contract carries the name (`sparMission`, `Mission.names`) |
| The briefing's page of the build was headed `SAVED BUILD 6` under a corner that said the name | Headed as the corner says it |
| The guide's section stood inside the list of the section before it; three lines of the guide and the in-game manual spoke as if no build had a name | Moved, and the lines and the manual's chapter on the garage say it (the docs tests hold them) |
| Leftovers: an orphaned comment, a field nothing read, the name looked up twice at each use, what is typed on the grid writable from outside, a doubled save in the browser test, an unused parameter | Tidied |
| The browser test saw the name only in its pictures; no picture of a named row in Dutch | The game reports the name at the briefing and in the fight (`briefing.named`, `machine`), and the test reads it; the Dutch picture is of the named row |
| `nameLoadout` with the name a build already has began a list of names in a game that kept none | The rule hands back the game it was given |

Left as it is, with the reason:

- The garage's foot hint (`A: load or save`) does not mention naming. It never listed everything the menu
  holds (`Clear` is not in it either); the menu itself says `Name`.
- A list of names that is no list of names (only a game written by hand could hold one) costs the whole kept
  game, as any other field that is not what it should be does: the rule the game has for every field.
- No name on the hub, in the title's list of kept games, on the bill, or in the lines that say `BUILD 2`:
  outside the design's table, by its non-goals.
- A different machine saved over a named place takes the name: the name is the place's, by design.
- Two places under one name, a name of digits, a name that is an enemy's: the pilot's own doing.
- The name gives way to the machine's state on its row of the panel, as `YOUR MECH` did.

