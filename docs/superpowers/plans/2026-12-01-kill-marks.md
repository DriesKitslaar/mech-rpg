# Kill marks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A saved machine wears a tally of what it has destroyed, and its plate stands by it in headquarters as it does in the garage.

**Architecture:** Marks are read from the record a saved build already keeps (`loadoutRecords[i].kills`): nothing new is stored. One rule in core says what the plate says of the build on the floor (`plateOf`); one drawing in `widgets.ts` draws a plate and a tally, and the garage, headquarters and the launch call it. The announcement is made where every other one is: in `App.commit`, from the game before and after.

**Tech Stack:** TypeScript, Canvas 2D at 310 by 270, vitest, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-kill-marks-design.md`

(The round was planned as Marks, and its rule as `MARKS_AT`, `marksFor` and `marksEarned`. Those names were an
elite enemy's already; the review's first finding came of it. The plan below is written in the names the code has
now, and the section at the foot says what the final check moved.)

## Global Constraints

- No rule of battle changes. Nothing is added to the kept game; `ServiceRecord` keeps its shape.
- `KILL_MARKS_AT = [10, 25, 50, 100, 250]`, exactly.
- Headquarters and the garage say the same of the same game: one rule (`plateOf`), one drawing.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- The plate with five marks and the word after it stays left of the list (x 162 in the garage, x 150 in headquarters) with the widest name in Dutch.
- The plate is written the same height above the machine's box in both rooms (the garage draws the box at 30, headquarters at 78): by the machine, not in a corner of the room.
- Every browser test is run once, at the end; no file under `src/` is edited while it runs. No endurance test.
- Nothing is merged without the owner's word. Before every commit the tree is scanned for the picture service's address.

## Review Focus

1. **The count at the edge**: 9, 10, 24, 25, 249, 250, 99,999 destroyed; a contract that takes a machine past two marks at once (9 to 30): one announcement, of the higher. (M1, M2)
2. **Who earned it**: the machine that flew, by the place the booking went to; a place cleared or saved over between the two games earns nothing; a contract left in the air (flown, nothing destroyed) earns nothing. (M1, M2)
3. **The same plate in two rooms**: for every state the garage's plate is tested in (named, unnamed, changed, nobody's, the same parts in two places), headquarters says the same words in the same colours. (M2)
4. **Room**: `WWWWWWWW`, five bars and `GEWIJZIGD` left of headquarters' panel (x 150) and of the garage's list; the launch's name with five bars clear of the bay's word at the right. (M2)
5. **An announcement in its place**: after the stripes and before the medals, once, in Dutch too; a game that is loaded with marks announces nothing. (M2)

---

### Task M1: the marks, read from the record

**Files:**
- Modify: `src/core/game.ts` (beside `noteFlight`)
- Test: `tests/core/killMarks.test.ts` (new; first written as `tests/core/marks.test.ts`, over a file of that name: see the foot)

**Interfaces:**
- Produces: `KILL_MARKS_AT: readonly number[]`; `killMarksFor(kills: number): number`; `killMarksEarned(before: GameState, after: GameState): { place: number; mark: number; at: number }[]`; `plateOf(state): { place: number; name: string | null; changed: boolean; killMarks: number } | null`.

- [x] **Step 1: failing tests**: `killMarksFor` at every edge of Review Focus 1 and for what is no count (negative, NaN: none; a fraction is not asked about: a record's counts are whole numbers, and `isValidState` refuses a kept game in which one is not); `killMarksEarned` for one place past one mark, past two at once (one entry, the higher), for two places, for a place cleared between, for a place whose build was saved over (the record stays: nothing earned by the save), for the same game twice (nothing), for a game with no records; `plateOf` for a named machine, an unnamed place, a changed machine (the marks are the place's), a build that is nobody's, and the same parts in two places.
- [x] **Step 2: see them fail. Step 3: implement. Step 4: run** the file with `tests/core/changed.test.ts`, `tests/core/serviceRecord.test.ts`. **Commit.**

### Task M2: the plate in two rooms, the tally, the announcement

**Files:**
- Modify: `src/ui/widgets.ts` (`drawTally`, `drawPlate`, `PLATE`), `src/ui/garageScreen.ts` and `src/ui/garageFlow.ts` (the plate through `plateOf`; the marks after the count), `src/ui/hubScreen.ts` (the plate), `src/ui/launch.ts` (`killMarks?: number` after the name), `src/ui/app.ts` (the launch is told; the announcement; the snapshot's `plate`), `src/content/strings.ts`, `src/content/nl/strings.ts`
- Test: `tests/ui/killMarks.test.ts` (new)

**Interfaces:**
- Consumes: `plateOf`, `killMarksFor`, `killMarksEarned`, `savedRecords`.
- Produces: `drawTally(ctx, marks, x, y, opts?): number` (the width drawn; `opts` is its colour, how far apart the bars stand, and whether each stands on a dark edge); `drawPlate(ctx, plate, words, boxY)`; the snapshot's `plate`; `LaunchOpts.killMarks?: number` and the launch's report of it; `STRINGS.killMarks.earned`, `STRINGS.killMarks.title(name, at)`.

- [x] **Step 1: failing tests**: the garage's plate with 0, 1 and 5 marks between the name and `CHANGED`; headquarters' plate for every state of Review Focus 3, word for word and colour for colour what the garage draws; the widths of Review Focus 4 in both languages; the launch's tally after the name and none for a machine with no marks; under the garage's list the tally after the count; a contract that takes a machine from 9 to 10 announces `KILL MARK` and `NAME: 10 DESTROYED` once, after a stripe earned by the same contract, in Dutch `KERF`; from 9 to 30 one announcement of 25; a contract in another machine, a drill and a game loaded with marks announce nothing.
- [x] **Step 2: see them fail. Step 3: implement. Step 4: run** the file with `tests/ui/changed.test.ts`, `tests/ui/serviceRecord.test.ts`, `tests/ui/launch.test.ts`, `tests/ui/hangar.test.ts`, `tests/content/dutch.test.ts`. **Commit.**

### Task M3: the guide, the README, the picture test

**Files:** `docs/handleiding.md`, `README.md`, `tests/content/docs.test.ts`, `e2e/kill-marks.spec.ts` (new)

- [x] **Step 1:** the docs test holds the guide's point to the game's counts and words; write the point and the item. **Step 2:** `e2e/kill-marks.spec.ts`: a named machine one short of its third mark flies a board contract with the real buttons; headquarters before, the launch as it goes out (with the two marks it has then), the announcement where it comes up (over the bill), headquarters and the garage after, with pictures (`docs/screenshots/kill-marks-*.png`), and one in Dutch of a changed machine in headquarters; the kept game read back. Run the one file. **Commit.**

### Task M4: final check

- [ ] `npx tsc --noEmit`; the whole unit suite; every browser test, once.
- [ ] Deliberate faults over the new code: every survivor gets a test or a reason.
- [ ] One independent reviewer reads the branch against the spec; findings answered.
- [ ] The draft PR on `feat/changed`; the APK from CI with the certificate checked; a short note in Dutch.

---

## What the final check found, and what it moved

### Deliberate faults

One at a time, each run against the tests around the code it was put into. 43 over the round as it was built: 40
caught at once, 3 not. All three were about the tally inside the announcement (none drawn, a page drawn in its
place, five bars run into the title), and were given a test: the notice's bars are counted, measured against its
title, and held to the widest name in both languages.

