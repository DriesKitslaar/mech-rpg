# Service Record Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each saved build keeps how many contracts it has flown, how many it won and how many machines it destroyed, and the garage and the launch say so.

**Architecture:** An optional list of records kept beside the saved builds and their names (`GameState.loadoutRecords`), written by the rule that writes the saved builds. The contract's host, which already knows which saved build the briefing fitted, has one sortie noted for that place when the contract is booked. The garage draws the record of the build under the cursor under its list; the launch is told the number of the sortie.

**Tech Stack:** TypeScript, Canvas 2D at 310 by 270, vitest, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-service-record-design.md`

## Global Constraints

- No rule of battle changes. The careers are not run again.
- `GameState.loadouts` and `loadoutNames` keep their shapes; `loadoutRecords` is optional, and a game kept before the round opens as it did.
- A contract is never stopped by its record: `noteFlight` is total.
- What counts is a contract that `countsForClass` (the pilot's own machine, outside the simulator and the Gauntlet); a rematch counts.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- Nothing runs out of the garage's panel (130 wide) or over another line with four-digit numbers, in either language.
- Every browser test is run once, at the end; no file under `src/` is edited while it runs. The endurance test is not run (the spec says why).
- Nothing is merged without the owner's word. Before every commit the tree is scanned for the picture service's address.

## Review Focus

1. **A place cleared or saved over between flights**: clearing ends the record and a build saved there afterwards begins at nothing; saving a tuned machine over itself keeps the record. (S1)
2. **A kept game that says odd things of the records** (a list too long, a negative number, a fraction, more won than flown, not a list): not opened. A record standing against an empty place: opened, read as none, and gone at the next write. (S1)
3. **The same parts in two places**: a contract in the build on the floor counts once, for the place the machine goes by (the first that holds it under a name, else the first that holds it); a saved build turned to at the briefing counts for its own place. (S2)
4. **What does not count**: a drill, the range, a spar, a floor of the Gauntlet, a patrol in the lent frame; and a build on the floor that no place holds. A contract lost or walked away from is flown and not won. (S2)
5. **The largest numbers in the narrowest place**: `UITRUKKEN 9999   ZEGES 9999` and `VERNIETIGD 99999` inside the garage's panel in Dutch, clear of the list above and the frame below; `UITRUK 10000` at the launch clear of the bay's word and the lamps. (S3)

---

### Task S1: the records, kept with the game

**Files:**
- Modify: `src/core/game.ts` (beside the names)
- Test: `tests/core/serviceRecord.test.ts` (new)

**Interfaces:**
- Produces: `interface ServiceRecord { flown: number; won: number; kills: number }`; `savedRecords(state): (ServiceRecord | null)[]`; `machineAt(state, build): number`; `noteFlight(state: GameState, index: number, won: boolean, kills: number): GameState`; `GameState.loadoutRecords?: (ServiceRecord | null)[]`.

- [x] **Step 1: failing tests**: a new game keeps no list and reads seven nulls; a kept build reads `{ 0, 0, 0 }`; a sortie won with three kills, one lost with one, add up; another place is untouched; saving over keeps, clearing ends, and a build saved there afterwards begins at nothing; `noteFlight` on a place there is none of, on an empty place, and with kills that are no whole number or negative leaves the game as it was; `machineAt` is the first place that holds the build under a name, else the first that holds it, else -1; a later telling keeps the records; `isValidState` on every list of Review Focus 2; a game kept with three places.
- [x] **Step 2: run them, see them fail. Step 3: implement. Step 4: run** the file and `tests/core` (green). **Commit.**

### Task S2: a contract is booked for the machine that flew it

**Files:**
- Modify: `src/ui/app.ts` (`MissionHost`: the place beside the name; the note after `bookSettlement`; the snapshot's `records`)
- Test: `tests/ui/serviceRecord.test.ts` (new)

**Interfaces:**
- Consumes: `noteFlight`, `machineAt`, `savedRecords`, `countsForClass`.
- Produces: the snapshot's `records: (ServiceRecord | null)[] | null`.

- [x] **Step 1: failing tests**: a patrol won in a saved build on the floor adds one flown, one won and the kills of its bill to that place, and is kept on the device; one walked away from adds one flown only; a saved build turned to at the briefing is credited in its own place though another holds the same parts; the floor build of two places is credited once, where the machine goes by; a build no place holds, a drill, a spar, and a patrol in the lent frame credit nobody (Review Focus 3 and 4).
- [x] **Step 2: see them fail. Step 3: implement. Step 4: run** the file with `tests/ui/nameplate.test.ts`, `tests/ui/sortie.test.ts`, `tests/ui/range.test.ts`. **Commit.**

### Task S3: the garage and the launch say it

**Files:**
- Modify: `src/ui/garageFlow.ts` (the record of the build under the cursor), `src/ui/garageScreen.ts` (two lines under the list), `src/ui/launch.ts` (`sortie?: string` under the bay's word), `src/ui/app.ts` (the launch is told), `src/content/strings.ts`, `src/content/nl/strings.ts`
- Test: `tests/ui/serviceRecord.test.ts`

- [x] **Step 1: failing tests**: with the cursor on a kept build and no menu open, the two lines stand under the list in the words of the language, with that build's numbers; on an empty place, and while the menu or the grid is up, they are not drawn; the widest numbers in Dutch stay in the panel and on nothing else (Review Focus 5); the launch says `SORTIE 25` for a machine with 24 flown, right-aligned under the bay's word, and nothing for a machine no place holds; the Dutch words are no more than two letters longer.
- [x] **Step 2: see them fail. Step 3: implement. Step 4: run** the file with `tests/ui/hangar.test.ts`, `tests/ui/launch.test.ts`, `tests/ui/garageFlow.test.ts`. **Commit.**

### Task S4: the guide, the README, the picture test

**Files:** `docs/handleiding.md`, `README.md`, `tests/content/docs.test.ts`, `e2e/service-record.spec.ts` (new)

- [x] **Step 1:** the docs test holds the guide's words to the game's; write the point and the line. **Step 2:** `e2e/service-record.spec.ts`: a named machine with a record flies a board contract with the real buttons; the garage before, the launch, and the garage after, with pictures (`docs/screenshots/service-record-*.png`), and the kept game read back. Run the one file. **Commit.**

### Task S5: final check

- [x] `npx tsc --noEmit`; the whole unit suite; every browser test, once.
- [x] Deliberate faults over the new code: every survivor gets a test or a reason.
- [x] One independent reviewer reads the branch against the spec; findings answered.
- [x] The draft PR on `feat/nameplate`; the APK from CI with the certificate checked; a short note in Dutch.

---

## What the final check found, and what it moved

### Deliberate faults

One at a time, each run against the tests around the code it was put into. 59 in all: 56 caught at once, 3 not.

- **The first list, 45 faults over the round as it was built: 42 caught, 3 not.**
  - Two were given a test: how far a number stands from its word and the next word from the number, and the
    rule between the list and the record.
  - One showed a guard nothing could reach. The booking asked whether the contract counts for a class before
    it noted a flight; but nothing of the simulator or the Gauntlet is booked there, and a lent machine has no
    place. The guard is gone (the host still asks, for the number of the flight it shows).
- **After the review, 13 faults over what it changed: all caught**, and one more against the first fix.

### The review

One independent reviewer read `9020748..501b1c5` against the short design. It walked away from twenty kinds of
fight (each counted once, in the right place; a drill, a spar and a floor of the Gauntlet not at all), and
compared the name of a build before and after the round over every arrangement of seven places (3,294,172
states, no difference). Nothing critical. What it found:

| Finding | What was done |
| --- | --- |
| A contract on raised terms left in the air was booked for the pilot as walked away from when the game was opened again, and not counted for the machine | It is a flight of the machine on the floor: flown, not won (`continueGame`), with a test; the guide says so |
| The three counts had no end: a kept game written by hand with a count at the largest whole number was opened, and the next contract wrote one the game then refused | A record goes to `FLOWN_MAX` 9,999 flown and won and `KILLS_MAX` 99,999 destroyed: the rule stops there, a kept game is held to the same, and the garage's lines are measured at those |
| No test pinned what is said of the arena, of a rematch, or of a contract of several bouts | Tests fly a duel walked away from, a rematch won, a cup lost in its second bout, a floor of the Gauntlet, and contracts left in the air on raised and on plain terms |
| The Dutch word for a sortie was the one the Dutch screen has for a rout: `VLUCHTEN 24` beside a count of kills read as routs | A sortie is an `UITRUK` (`UITRUKKEN`), and what is destroyed is said in the word the pilot's own record has for it (`DESTROYED`, `VERNIETIGD`) |
| In the code a sortie already means a build a contract can be taken in | The rule that counts is `noteFlight`, and the host's number is its `flight` |
| The class page's "kept in" went by the first place that holds a build, the name and the record by the first that holds it under a name | `keptAt` goes by `machineAt`: one rule for where a build is |
| Weaker tests: the browser test asked only that the kills had not gone down; its Dutch half checked no word; a core test restated the rule it tested | The browser test holds what was destroyed to the pilot's own record; its Dutch half says what it is (a picture, with the language and the record checked); the core test says what it expects |
| Small things: the rule under the list was drawn by the same lines twice, a field both optional and nullable, the saved builds read again for each place | Tidied |

Left as it is, with the reason:

- Where the briefing turned to a place whose parts another place also holds, and that contract on raised terms
  was left in the air, the flight is counted for the place the build on the floor goes by, which may be the
  other of the two. Keeping the place beside the bond would be exact, and is a field in the kept game for the
  corner of a corner.
- Machines a wingman destroyed count as the machine's: the record says what the contract's tally says, as the
  pilot's own record does.
- A machine with one part changed and not saved again flies uncounted, and unnamed: a build that is not saved
  has neither, by the design.
- A contract on plain terms closed in the air is counted for nobody, as it is for the pilot.
- No number of the flight in the arena or with faster battles on: there is no launch there to say it.
- The pilot's own record has counts with no end too: from before this round.

### What was run

The long check was run once, on the code as it is delivered, after the faults and the review had been answered:
`npx tsc --noEmit` clean; 242 unit test files, 5560 tests; 154 browser tests, the round's own two among them
(`e2e/service-record.spec.ts`, four pictures). The endurance test was not run, as the design says: no rule of
battle changes.

